/* The sign-in window and the My account page. */
import * as auth from './auth.js';
import { FIELDS, input, checkField, forgetDraft } from './checkout.js';
import { $, $$, esc, usd, icon } from './util.js?v=3';

const dialog = $('#auth'), DEMO = auth.mode === 'demo';
const VIEWS = {
  in: { title: 'Sign in', lead: 'See your orders and check out faster.', fields: ['email', 'password'], go: 'Sign in' },
  up: { title: 'Create your account', lead: 'Save your shipping address and keep track of your orders.', fields: ['name', 'email', 'password'], go: 'Create account' },
  forgot: { title: 'Reset your password', lead: 'Enter your email and we will send you a link to choose a new password.', fields: ['email'], go: 'Send reset link' },
  reset: { title: 'Choose a new password', lead: '', fields: ['password'], go: 'Save password' },
};
let current = null, typedEmail = '', done = () => {};
export const keepOpen = () => dialog.open && (current === 'reset' || current === 'welcome');   // both open from an email link, which also changes the address
export const closeAuth = () => { if (dialog.open) dialog.close(); };

const top = title => `<div class="top"><h2 id="authTitle" tabindex="-1">${title}</h2><button type="button" class="round" data-close aria-label="Close">${icon('x')}</button></div>`;
function field(id) {
  if (id !== 'password') return input(FIELDS.find(f => f[0] === id), 'au');
  const old = current === 'in';
  return `<div class="f"><label for="au-password">${current === 'reset' ? 'New password' : 'Password'}</label><input id="au-password" name="password" type="password" maxlength="72" autocomplete="${old ? 'current' : 'new'}-password" aria-describedby="au-e-password${old ? '' : ' au-hint'}">
    ${old ? '' : '<p class="fine" id="au-hint">At least 8 characters.</p>'}<p class="err" id="au-e-password"></p><label class="show"><input type="checkbox" id="au-show"><span>Show password</span></label></div>`;
}
/* `after` runs once the customer is signed in. */
export function openAuth(view = 'in', { note = '', after } = {}) {
  current = view; if (after) done = after;
  const v = VIEWS[view], link = (to, label) => `<button type="button" class="link" data-to="${to}">${label}</button>`;
  dialog.innerHTML = `${top(v.title)}<form id="authForm" novalidate>${v.lead ? `<p>${v.lead}</p>` : ''}
    ${DEMO ? '<p class="draft"><b>Demo mode.</b> Accounts stay in this browser and no email is sent. Use a made-up password.</p>' : ''}${note ? `<p class="draft">${note}</p>` : ''}
    ${v.fields.map(field).join('')}<p class="err" id="authErr" role="alert"></p><button class="btn big">${v.go}</button>
    ${view === 'up' ? '<p class="fine">By creating an account you agree to our <a href="#terms" target="_blank">terms and conditions</a> and <a href="#privacy" target="_blank">privacy policy</a>.</p>' : ''}
    ${view === 'reset' ? '' : `<p class="links">${view === 'in' ? link('forgot', 'Forgot your password?') + link('up', 'Create an account') : view === 'up' ? `<span>Already have an account?</span>${link('in', 'Sign in')}` : link('in', 'Back to sign in')}</p>`}</form>`;
  const form = $('#authForm'), button = $('.btn', form), error = $('#authErr'), e = form.elements;
  if (e.email) { e.email.value = typedEmail; e.email.oninput = () => { typedEmail = e.email.value; }; }
  if ($('#au-show')) $('#au-show').onchange = ev => { e.password.type = ev.target.checked ? 'text' : 'password'; };
  $$('[data-to]', form).forEach(b => { b.onclick = () => openAuth(b.dataset.to); });
  form.onsubmit = async ev => {
    ev.preventDefault(); if (button.disabled) return;
    const d = Object.fromEntries(v.fields.map(id => [id, id === 'password' ? e.password.value : e[id].value.trim()]));
    const bad = v.fields.filter(id => {
      const ok = id !== 'password' ? checkField(id, d[id]) : !d.password ? 'Enter your password.' : view === 'in' || d.password.length >= 8 || 'Use at least 8 characters.';
      $('#au-e-' + id).textContent = ok === true ? '' : ok; e[id].setAttribute('aria-invalid', ok !== true); return ok !== true;
    });
    error.textContent = ''; if (bad.length) { e[bad[0]].focus(); return; }
    button.disabled = true; button.textContent = 'One moment…';
    try {
      if (view === 'in') { await auth.signIn(d); finish('Signed in'); }
      else if (view === 'up') { if (await auth.signUp(d) === 'in') finish('Welcome! Your account is ready'); else message('Check your email', `We sent a link to <b>${esc(d.email)}</b>. Open it to finish creating your account.`); }
      else if (view === 'forgot') {
        await auth.sendReset(d.email);
        if (DEMO) message('Your reset link', 'In the live store this arrives by email. In the demo, open it here.', { label: 'Open reset link', run: auth.followDemoLink });
        else message('Check your email', `If there is an account for <b>${esc(d.email)}</b>, a reset link is on its way.`);
      } else { await auth.setPassword(d.password); finish('Password saved'); }
    } catch (err) {
      if (!(err instanceof auth.AuthError)) console.error(err);
      if (!form.isConnected) return;
      button.disabled = false; button.textContent = v.go; error.textContent = err instanceof auth.AuthError ? err.message : 'That did not work. Please try again.';
      if (err.code === 'email_not_confirmed') { const b = document.createElement('button'); b.type = 'button'; b.className = 'link'; b.textContent = 'Send the link again'; b.onclick = () => auth.resend(d.email).then(() => message('Check your email', `We sent a new link to <b>${esc(d.email)}</b>.`), x => { error.textContent = x.message; }); error.append(' ', b); }
    }
  };
  if (!dialog.open) dialog.showModal();
  (v.fields.map(id => e[id]).find(x => !x.value) ?? button).focus();
}
export const openWelcome = () => { if (!dialog.open) dialog.showModal(); message('Welcome to the team', `Thank you for signing up${auth.user()?.name ? ', ' + esc(auth.user().name.split(/\s+/)[0]) : ''}. Your account is ready.`); current = 'welcome'; };
function message(title, html, action) {
  current = 'message';
  dialog.innerHTML = `${top(title)}<div class="said"><p>${html}</p><button type="button" class="btn big">${action?.label ?? 'Close'}</button></div>`;
  $('.said .btn', dialog).onclick = action?.run ?? closeAuth; $('#authTitle').focus();
}
function finish(text) { closeAuth(); const run = done; done = () => {}; run(text); }
dialog.addEventListener('close', () => { if (!dialog.open) dialog.innerHTML = ''; });   // do not keep a typed password in the page

/* ---------- My account ---------- */
const STATUS = { submitted: 'Submitted', test: 'Test order' };
const label = s => STATUS[s] ?? String(s).charAt(0).toUpperCase() + String(s).slice(1);
const day = d => new Date(d).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
function orderHtml(o, i) {
  const s = o.ship_to ?? {}, shipping = Number(o.total) - o.items.reduce((n, l) => n + Number(l.lineTotal), 0);
  return `<details class="order" ${i ? '' : 'open'}><summary><span><b>${day(o.placed_at)}</b><small>${esc(o.id)}</small></span><span><b>${usd(Number(o.total))}</b><small>${esc(label(o.status))}</small></span></summary>
    <ul>${o.items.map(l => `<li><span>${esc(l.name)}${Number(l.quantity) ? `, ${esc(l.size)} × ${Number(l.quantity)}` : ''}${Number(l.freeQuantity) ? ` <em>+${Number(l.freeQuantity)} free</em>` : ''}</span><span>${usd(Number(l.lineTotal))}</span></li>`).join('')}${shipping > 0.004 ? `<li><span>Shipping</span><span>${usd(shipping)}</span></li>` : ''}</ul>
    <p>Ship to ${[s.name, s.address1, s.address2, s.city, `${s.state ?? ''} ${s.zip ?? ''}`.trim()].filter(Boolean).map(esc).join(', ')}</p></details>`;
}
export async function account(view, say) {
  if (auth.mode === 'off') { view.innerHTML = '<section class="shop solo"><div class="empty"><h1>Accounts are not available yet</h1><p>You can still check out without one.</p><a class="btn slim" href="#shop">Browse the collection</a></div></section>'; return; }
  view.innerHTML = '<section class="shop solo" id="acctWait"><div class="empty"><p>Loading your account…</p></div></section>';
  await auth.start(); if (!$('#acctWait')) return;
  const u = auth.user();
  if (!u) { view.innerHTML = '<section class="shop solo"><div class="empty"><h1>My account</h1><p>Sign in to see your orders and your saved address.</p><button type="button" class="btn slim" data-auth="in">Sign in</button><button type="button" class="link" data-auth="up">Create an account</button></div></section>'; return; }
  let profile, orders;
  try { [profile, orders] = await Promise.all([auth.getProfile(), auth.listOrders()]); }
  catch (err) { console.error(err); if ($('#acctWait')) { view.innerHTML = '<section class="shop solo"><div class="empty"><h1>My account</h1><p>We could not load your account. Check your connection and try again.</p><button type="button" class="btn slim" id="acctRetry">Try again</button></div></section>'; $('#acctRetry').onclick = () => account(view, say); } return; }
  if (!$('#acctWait') || auth.user()?.id !== u.id) return;
  const fields = FIELDS.filter(f => f[0] !== 'email');
  view.innerHTML = `<section class="checkout account"><div class="cohead"><h1>My account</h1>${DEMO ? '<p class="draft"><b>Demo mode.</b> This account and its orders exist only in this browser.</p>' : ''}
      <div class="who"><p>Signed in as <b>${esc(u.email)}</b></p><button type="button" class="link" id="acctReset">Reset password</button><button type="button" class="link" id="acctOut">Sign out</button></div></div>
    <form id="acctForm" novalidate><fieldset><legend>Default shipping address</legend><p class="fine">We fill this in for you at checkout.</p>${fields.map(f => input(f, 'ac')).join('')}</fieldset>
      <button class="btn big">Save address</button><p class="err" id="acctErr" role="alert"></p></form>
    <aside aria-labelledby="acctOrders"><h2 id="acctOrders">Order history</h2>${orders.length ? orders.map(orderHtml).join('') + '<p class="fine">These are the orders you submitted. The receipt from our payment provider confirms payment.</p>' : '<div class="none"><p>No orders yet. They will show up here after you check out.</p><a class="btn slim" href="#shop">Browse the collection</a></div>'}</aside></section>`;
  const form = $('#acctForm'), button = $('.btn', form);
  fields.forEach(([id]) => { form.elements[id].value = profile[id]; });
  form.onsubmit = async e => {
    e.preventDefault(); if (button.disabled) return;
    const d = Object.fromEntries(fields.map(([id]) => [id, form.elements[id].value.trim()]));
    const bad = fields.map(f => f[0]).filter(id => { const ok = checkField(id, d[id]); $('#ac-e-' + id).textContent = ok === true ? '' : ok; form.elements[id].setAttribute('aria-invalid', ok !== true); return ok !== true; });
    $('#acctErr').textContent = ''; if (bad.length) { form.elements[bad[0]].focus(); return; }
    button.disabled = true;
    try { await auth.saveProfile(d); forgetDraft(); say('Address saved'); } catch (err) { console.error(err); if (form.isConnected) $('#acctErr').textContent = 'We could not save your address. Please try again.'; }
    button.disabled = false;
  };
  $('#acctOut').onclick = async () => { await auth.signOut(); say('Signed out'); };
  $('#acctReset').onclick = () => { typedEmail = u.email; openAuth('forgot'); };
}
