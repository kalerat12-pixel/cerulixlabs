/* Checkout: collect the order, save it (webhook, or email as the fallback), then go to the hosted payment page.
   Card details are never typed into this site.                                                               */
import { CONFIG } from './config.js?v=3';
import * as store from './store.js';
import * as auth from './auth.js';
import { $, $$, esc, usd, totalsHtml, codeHtml, photo, httpsUrl, mailto, postJson } from './util.js?v=3';

const DRAFT = 'cerulix.checkout', PENDING = 'cerulix.order';
const STATES = 'AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY'.split(' ');
const session = {
  get: k => { try { return JSON.parse(sessionStorage.getItem(k)); } catch { return null; } },
  set: (k, v) => { try { sessionStorage.setItem(k, JSON.stringify(v)); } catch { /* storage off */ } },
  drop: k => { try { sessionStorage.removeItem(k); } catch { /* storage off */ } },
};

/* What still has to be done before orders are real. An empty list means the checkout is live. */
export function todo(lines) {
  const c = CONFIG.checkout, list = [];
  if (!httpsUrl(c.paymentUrl)) list.push('Set checkout.paymentUrl in js/config.js');
  if (!httpsUrl(c.webhookUrl) && !c.orderEmail) list.push('Set checkout.webhookUrl or checkout.orderEmail in js/config.js');
  lines.filter(l => l.product.sample).forEach(l => list.push(`Give ${l.product.name} its final details in js/catalog.js and remove sample: true`));
  return list;
}

export const forgetDraft = () => { session.drop(DRAFT); session.drop(PENDING); };
export const FIELDS = [
  ['name', 'Full name', 'text', 'name', v => v.length > 1 || 'Enter your full name.'],
  ['email', 'Email', 'email', 'email', v => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) || 'Enter an email address like name@example.com.'],
  ['phone', 'Phone', 'tel', 'tel', v => /^1?\d{10}$/.test(v.replace(/[\s().+-]/g, '')) || 'Enter a 10-digit US phone number.'],
  ['address1', 'Street address', 'text', 'shipping address-line1', v => v.length > 3 || 'Enter your street address.'],
  ['address2', 'Apartment or suite (optional)', 'text', 'shipping address-line2', () => true],
  ['city', 'City', 'text', 'shipping address-level2', v => v.length > 1 || 'Enter your city.'],
  ['state', 'State', 'select', 'shipping address-level1', v => STATES.includes(v) || 'Choose your state.'],
  ['zip', 'ZIP code', 'text', 'shipping postal-code', v => /^\d{5}(-\d{4})?$/.test(v) || 'Enter a 5-digit ZIP code.'],
];
export const checkField = (id, v) => FIELDS.find(f => f[0] === id)[4](v);
/* `p` keeps ids apart when a form in a window sits on top of a page. */
export const input = ([id, label, type, auto], p = 'co') => `<div class="f f-${id}"><label for="${p}-${id}">${label}</label>${type === 'select'
  ? `<select id="${p}-${id}" name="${id}" autocomplete="${auto}" aria-describedby="${p}-e-${id}"><option value="">Choose</option>${STATES.map(s => `<option>${s}</option>`).join('')}</select>`
  : `<input id="${p}-${id}" name="${id}" type="${type}" autocomplete="${auto}" maxlength="200" aria-describedby="${p}-e-${id}" ${id === 'zip' ? 'inputmode="numeric"' : ''}>`}<p class="err" id="${p}-e-${id}"></p></div>`;

const summaryHtml = ({ lines, ...sums }) => `<ul class="lines">${lines.map(l => `<li><img src="${photo(l.product)}" alt="" width="800" height="900"><div><h3>${l.product.name}</h3><p>${l.size} · ${usd(l.price)} × ${l.qty}</p>${l.free ? `<p class="gift"><b>+${l.free} free</b> to match</p>` : ''}</div><b>${usd(l.total)}</b></li>`).join('')}</ul>
  <div class="sum">${codeHtml(sums, 'co')}${totalsHtml(sums, CONFIG.shipping.freeOver)}<p class="fine">Any sales tax is shown on the payment page.</p></div>`;

const newId = () => 'CX-' + [...crypto.getRandomValues(new Uint8Array(5))].map(b => b.toString(16).padStart(2, '0')).join('').toUpperCase();
function buildOrder(d, test) {
  const { lines, discount, percent, code, shipping, total, savings } = store.summary();
  const items = lines.map(l => ({ slug: l.slug, name: l.product.name, size: l.size, unitPrice: l.price, quantity: l.qty, freeQuantity: l.free, lineTotal: l.total }));
  // The discount is saved as a line of its own, with no slug and no quantity, so it is never counted as a product.
  if (discount) items.push({ name: `Discount code ${code} (${percent}% off)`, quantity: 0, lineTotal: -discount });
  // The same cart and details keep the same order number, so a second try is not a second order.
  const key = JSON.stringify([items, d]), before = session.get(PENDING);
  const id = before?.key === key ? before.id : newId();
  session.set(PENDING, { id, key, test });
  const { terms, ...customer } = d;
  return { id, placedAt: new Date().toISOString(), currency: 'USD', items, freeItemsValue: savings, shipping, total, customer: { ...customer, country: 'US' }, termsAccepted: terms, termsVersion: CONFIG.legal.updated, status: 'awaiting payment' };
}
const asText = o => [`Order ${o.id}`, `Placed ${o.placedAt}`, '', ...o.items.map(i => !i.quantity ? `${i.name}: ${usd(i.lineTotal)}` : `${i.quantity} x ${i.name}, ${i.size}, ${usd(i.lineTotal)}${i.freeQuantity ? ` (+${i.freeQuantity} free)` : ''}`), '', `Shipping: ${o.shipping ? usd(o.shipping) : 'free'}`, `Total: ${usd(o.total)}`, '',
  ...[o.customer.name, o.customer.email, o.customer.phone, o.customer.address1, o.customer.address2, `${o.customer.city}, ${o.customer.state} ${o.customer.zip}`].filter(Boolean), '', 'Accepted the terms and conditions: yes'].join('\n');
const payLink = o => httpsUrl(CONFIG.checkout.paymentUrl.replace(/\{(order|total|cents|email)\}/g, (_, k) =>
  encodeURIComponent({ order: o.id, total: o.total.toFixed(2), cents: Math.round(o.total * 100), email: o.customer.email }[k])));

/* Adds the order to the customer's history. Never holds up payment for long, and never blocks it. */
const ADDRESS = ['address1', 'address2', 'city', 'state', 'zip'];
async function keepInAccount(order, status, remember) {
  if (!auth.user()) return false;
  const { email, country, ...ship_to } = order.customer;
  const jobs = [auth.addOrder({ id: order.id, items: order.items, ship_to, total: order.total, status })];
  if (remember) jobs.push(auth.saveProfile(ship_to));
  const done = await Promise.race([Promise.allSettled(jobs), new Promise(r => setTimeout(r, 6000, [{ status: 'late', reason: 'timed out' }]))]);
  done.filter(r => r.status !== 'fulfilled').forEach(r => console.error('Not saved to the account:', r.reason));
  return done[0].status === 'fulfilled';
}

export function checkout(view) {
  const sum = store.summary();
  if (!sum.lines.length) { view.innerHTML = `<section class="shop solo"><div class="empty"><h1>Your cart is empty</h1><p>Add something before you check out.</p><a class="btn slim" href="#shop">Browse the collection</a></div></section>`; return; }
  const left = todo(sum.lines), test = left.length > 0, u = auth.user();
  const ticked = ['terms', 'remember'].filter(n => $('#coForm')?.elements[n]?.checked);   // kept when the cart changes on this page
  if (test) console.info('Checkout is in test mode. Still to do:\n- ' + left.join('\n- '));
  view.innerHTML = `<section class="checkout"><div class="cohead"><h1>Checkout</h1>${test ? `<p class="draft" id="testNote"><b>We are not taking orders yet.</b> This checkout is in test mode. ${u ? 'No order is placed and no card is charged. A test order is added to your account history.' : 'Nothing you enter is sent, and no card is charged.'}</p>` : ''}
      ${u ? `<p class="who" id="coWho"><span>Signed in as <b>${esc(u.email)}</b></span><a href="#account">My account</a></p>` : auth.mode === 'off' ? '' : '<p class="who"><span>Have an account?</span><button type="button" class="link" data-auth="in">Sign in</button><button type="button" class="link" data-auth="up">Create an account</button><span>or carry on as a guest.</span></p>'}</div>
    <form id="coForm" novalidate><fieldset><legend>Your details</legend>${FIELDS.slice(0, 3).map(f => input(f)).join('')}</fieldset>
      <fieldset><legend>Shipping address</legend><p class="fine">We ship within the United States.</p>${FIELDS.slice(3).map(f => input(f)).join('')}${u ? '<div class="f agree"><label><input type="checkbox" name="remember" id="co-remember"><span>Save this as my default address</span></label></div>' : ''}</fieldset>
      <div class="f agree"><label><input type="checkbox" name="terms" id="co-terms" aria-describedby="co-e-terms"><span>I agree to the <a href="#terms">terms and conditions</a> and have read the <a href="#refunds">refund policy</a> and <a href="#privacy">privacy policy</a>.</span></label><p class="err" id="co-e-terms"></p></div>
      <button class="btn big" id="coPay">Proceed to card payment</button><p class="fine">You enter your card on our payment provider’s secure page, not here.</p><div id="coMsg" role="alert"></div></form>
    <aside aria-labelledby="coSum"><h2 id="coSum">Order summary</h2>${summaryHtml(sum)}<p class="fine"><a href="#shop">Keep shopping</a></p></aside></section>`;

  const form = $('#coForm'), draft = session.get(DRAFT) ?? {}, msg = $('#coMsg'), button = $('#coPay');
  ticked.forEach(n => { if (form.elements[n]) form.elements[n].checked = true; });
  FIELDS.forEach(([id]) => { if (typeof draft[id] === 'string') form.elements[id].value = draft[id]; });
  if (u) auth.getProfile().then(p => {
    if (!form.isConnected) return; const el = form.elements;
    if (!el.email.value) el.email.value = u.email;
    ['name', 'phone'].forEach(id => { if (!el[id].value) el[id].value = p[id]; });
    if (p.address1 && ADDRESS.every(id => !el[id].value)) {   // all or nothing, so two addresses never mix
      ADDRESS.forEach(id => { el[id].value = p[id]; }); $('#coWho span').insertAdjacentHTML('beforeend', '. We filled in your saved address.');
    }
  }).catch(err => console.error('Saved address not loaded:', err));
  const values = () => Object.fromEntries([...FIELDS.map(([id]) => [id, form.elements[id].value.trim()]), ['terms', form.elements.terms.checked]]);
  const check = (id, v) => {
    const ok = id === 'terms' ? v || 'Tick the box to accept the terms and conditions.' : checkField(id, v);
    $('#co-e-' + id).textContent = ok === true ? '' : ok; form.elements[id].setAttribute('aria-invalid', ok !== true); return ok === true;
  };
  form.oninput = e => { const { terms, ...keep } = values(); session.set(DRAFT, keep); if (form.elements[e.target.name]?.getAttribute('aria-invalid') === 'true') check(e.target.name, values()[e.target.name]); };
  const lock = on => { button.disabled = on; button.textContent = on ? 'Saving your order…' : 'Proceed to card payment'; };

  form.onsubmit = async e => {
    e.preventDefault(); if (button.disabled) return;
    const d = values(), bad = [...FIELDS.map(f => f[0]), 'terms'].filter(id => !check(id, d[id]));
    msg.innerHTML = ''; if (bad.length) { form.elements[bad[0]].focus(); return; }
    const order = buildOrder(d, test), remember = form.elements.remember?.checked;
    if (test) {
      lock(true); const kept = await keepInAccount(order, 'test', remember); lock(false);
      msg.innerHTML = `<div class="box"><h3>The checkout works</h3><p>This was a test, so no order was placed and nothing was charged. This is the order that would be saved before payment.</p>${kept ? '<p>It is in your <a href="#account">order history</a> as a test order.</p>' : u ? '<p>We could not add it to your order history.</p>' : ''}<pre></pre></div>`;
      $('pre', msg).textContent = asText(order); return;
    }
    const pay = payLink(order), { webhookUrl, orderEmail } = CONFIG.checkout;
    if (httpsUrl(webhookUrl)) {
      lock(true);
      try { await postJson(webhookUrl, { ...order, accountId: u?.id ?? null, text: asText(order) }); await keepInAccount(order, 'submitted', remember); location.assign(pay); return; }
      catch (err) { console.error('Order webhook failed:', err); lock(false); }
      if (!orderEmail) { msg.innerHTML = '<div class="box"><h3>We could not save your order</h3><p>You have not been charged. Check your connection and try again.</p></div>'; return; }
    }
    msg.innerHTML = `<div class="box"><h3>One more step</h3><p>Send us your order by email first, so we know where to ship it. Then go on to payment.</p><a class="btn slim" id="coMail" href="${esc(mailto(orderEmail, 'Order ' + order.id, asText(order)))}">Email my order</a><p>No email app? Copy this and send it to <b>${esc(orderEmail)}</b>.</p><pre></pre><a class="btn slim" id="coGo" href="${esc(pay)}" hidden>I sent it, go to payment</a></div>`;
    $('pre', msg).textContent = asText(order);
    const ready = () => { $('#coGo').hidden = false; keepInAccount(order, 'submitted', remember); };
    $('#coMail').onclick = ready; $('pre', msg).oncopy = ready;
  };
}

/* The payment page should send customers back to  https://your-domain/#order-received  */
export function received(view) {
  const last = session.get(PENDING), id = last && !last.test ? last.id : null;
  if (id) { store.clearBag(); session.drop(PENDING); session.drop(DRAFT); }
  view.innerHTML = `<section class="text"><h1>${id ? 'Thank you' : 'No recent order here'}</h1><p class="lead">${id ? 'Your payment provider will email you a receipt if the payment went through.' : 'We could not find a recent order in this browser.'}</p>${id ? `<p>Your order number is <b>${esc(id)}</b>. Keep it in case you need to contact us.${auth.user() ? ' It is also in <a href="#account">your account</a>.' : ''}</p>` : ''}<p><a class="btn slim" href="#shop">Back to the shop</a></p></section>`;
}
