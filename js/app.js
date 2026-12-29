// ?v=3 makes browsers fetch these files again instead of mixing an old saved copy with new code. Raise it when their exports change.
import { CATEGORIES, PRODUCTS } from './catalog.js';
import { CONFIG } from './config.js?v=3';
import { PAGES, LEARN, LEGAL } from './pages.js';
import * as store from './store.js';
import { $, $$, esc, usd, usdShort, totalsHtml, codeHtml, icon, photo, httpsUrl, mailto, postJson } from './util.js?v=3';
import { checkout, received, forgetDraft } from './checkout.js';
import * as auth from './auth.js';
import { countVisit } from './visits.js';
import { account, openAuth, openWelcome, closeAuth, keepOpen } from './account.js';

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const cat = id => CATEGORIES.find(c => c.id === id);
const firstInStock = p => p.sizes.find(s => s.stock);
const canOrder = p => p.forSale && Boolean(firstInStock(p));
const mark = (light = '') => `<img src="img/logo${light}.svg" width="403" height="104" alt="">`;
const calm = matchMedia('(prefers-reduced-motion: reduce)');

const view = $('#view');
const catalog = { q: '', sort: 'featured', page: 1 };   // survives moving between pages
const PER_PAGE = 12;                                     // products shown at a time
let wantedSize = null;                                     // set when a size chip is clicked

const say = text => {
  $('#live').textContent = ''; setTimeout(() => { $('#live').textContent = text; }, 30);
  const t = $('#toast'); t.textContent = text; t.classList.add('on'); clearTimeout(say.t); say.t = setTimeout(() => t.classList.remove('on'), 2400);
};

/* ---------- product cards ---------- */
function card(p, i = 9) {
  const c = cat(p.cat), low = Math.min(...p.sizes.map(s => s.price)), open = canOrder(p) && firstInStock(p);
  return `<li class="card" style="--c:${c.color};--t:${c.tint}">
    <a class="photo" href="#${p.slug}" tabindex="-1" aria-hidden="true"><img src="${photo(p)}" width="800" height="900" alt="" ${i < 4 ? '' : 'loading="lazy"'}></a>
    ${p.pick ? '<span class="tag"><i></i>Our pick</span>' : ''}
    <button type="button" class="save" data-save="${p.slug}" aria-pressed="${store.isSaved(p.slug)}" aria-label="Save ${esc(p.name)}">${icon('heart')}</button>
    <span class="price">${p.sizes.length > 1 ? '<small>from</small> ' : ''}${usd(low)}</span>
    <div class="info">
      <h3><a href="#${p.slug}">${p.name}</a></h3>
      ${p.parts ? `<p class="parts">${p.parts}</p>` : ''}
      <p class="type"><i></i>${p.type}</p>
      <div class="sizes">${p.sizes.map(s => s.stock || !p.forSale ? `<a href="#${p.slug}" data-size="${s.label}" aria-label="${esc(p.name)}, ${s.label}">${s.label}</a>` : `<s aria-label="${s.label}, sold out">${s.label}</s>`).join('')}</div>
    </div>
    <div class="act">${open ? `<button type="button" class="btn" data-add="${p.slug}" data-label="${open.label}" aria-label="Add to cart: ${esc(p.name)}, ${open.label}">${icon('bag')}Add to cart</button>` : `<button type="button" class="btn" disabled>${p.forSale ? 'Sold out' : 'Placeholder'}</button>`}
      <a class="quick" href="#${p.slug}" aria-label="View ${esc(p.name)}" title="View details">${icon('file')}</a></div>
  </li>`;
}
const grid = list => `<ul class="grid">${list.map(card).join('')}</ul>`;

function filtered() {
  const words = catalog.q.toLowerCase().split(/\s+/).filter(Boolean);
  const list = PRODUCTS.filter(p => words.every(w => `${p.name} ${p.type} ${p.parts ?? ''} ${cat(p.cat).name} ${p.about}`.toLowerCase().includes(w)));
  const low = p => Math.min(...p.sizes.map(s => s.price));
  const by = { name: (a, b) => a.name.localeCompare(b.name), up: (a, b) => low(a) - low(b), down: (a, b) => low(b) - low(a) }[catalog.sort];
  return by ? [...list].sort(by) : list;
}

/* ---------- shop ---------- */
function shop() {
  const live = store.offerLive();
  view.innerHTML = `
  <section class="hero" aria-labelledby="heroTitle">
    <picture><source media="(max-width:760px)" srcset="img/hero-mobile.webp"><img src="img/hero.webp" width="1980" height="720" alt="Three CerulixLabs vials on stone blocks, with soft leaf shadows on the wall behind them" fetchpriority="high"></picture>
    ${live ? '<a class="badge" href="#offer"><span>Buy 1,<br>Get 1<br>FREE</span></a>' : ''}
    <div class="copy"><h1 id="heroTitle"><span>${CONFIG.slogan[0]}</span> ${CONFIG.slogan[1]}</h1>
      <div class="sub"><p class="lead">Cerulix Hydrating Barrier Serum, 30 ml.</p>
      ${live ? `<p class="fine">Same product, same size. Through ${store.offerEndsText()}.</p>` : ''}
      <p class="fine">For external use only</p></div></div>
  </section>
  <section class="shop" aria-labelledby="shopTitle">
    <div class="shophead">
      <div><p class="over">Full catalog</p><h2 id="shopTitle">The collection</h2></div>
      <a class="whole" href="#about">About CerulixLabs →</a>
      <button class="round filterBtn" type="button" id="filterBtn" aria-expanded="false" aria-controls="bar" aria-label="Search and sort">${icon('sliders')}</button>
      <div class="bar" id="bar"><label class="find">${icon('search')}<span class="sr">Search products</span><input id="q" type="search" placeholder="Search by name or type" autocomplete="off"></label>
        <label class="sort"><span class="sr">Sort products</span><select id="sort"><option value="featured">Featured</option><option value="name">Name: A to Z</option><option value="up">Price: low to high</option><option value="down">Price: high to low</option></select>${icon('down')}</label></div>
    </div>
    <div class="tabs"><div class="scroll"><button type="button" id="allTab" style="--c:var(--accent)"><i></i>All (${PRODUCTS.length})</button></div><output id="count"></output></div>
    <div id="results" tabindex="-1"></div>
  </section>`;
  $('#q').value = catalog.q; $('#sort').value = catalog.sort;
  $('#q').oninput = e => { catalog.q = e.target.value; results(); };
  $('#sort').onchange = e => { catalog.sort = e.target.value; results(); };
  $('#filterBtn').onclick = e => { const on = $('#bar').classList.toggle('open'); e.currentTarget.setAttribute('aria-expanded', on); if (on) $('#q').focus(); };
  if (catalog.q || catalog.sort !== 'featured') $('#bar').classList.add('open');
  results(catalog.page);
}
function pager(pages) {
  if (pages < 2) return '';
  const now = catalog.page, arrow = (to, label, cls) => `<button type="button" class="${cls}" data-page="${to}" aria-label="${label}" ${to < 1 || to > pages ? 'disabled' : ''}>${icon('right')}</button>`;
  return `<nav class="pager" aria-label="Product pages">${arrow(now - 1, 'Previous page', 'prev')}${Array.from({ length: pages }, (_, i) => i + 1).map(n =>
    `<button type="button" data-page="${n}" aria-label="Page ${n}" ${n === now ? 'aria-current="page"' : ''}>${n}</button>`).join('')}${arrow(now + 1, 'Next page', 'next')}</nav>`;
}
function results(page = 1) {   // a new search or sort starts again at page 1
  const list = filtered(), pages = Math.max(1, Math.ceil(list.length / PER_PAGE));
  catalog.page = Math.min(Math.max(1, page), pages);
  const from = (catalog.page - 1) * PER_PAGE, shown = list.slice(from, from + PER_PAGE);
  $('#allTab').setAttribute('aria-pressed', !catalog.q.trim());
  $('#count').textContent = pages > 1 ? `${from + 1} to ${from + shown.length} of ${list.length} products` : plural(list.length, 'product');
  $('#results').innerHTML = list.length ? grid(shown) + pager(pages) : `<div class="empty"><h3>No match for that</h3><p>Try a name such as “Cerulix”, or a cap color such as “sage”.</p><button type="button" class="btn slim" data-clear>Show all products</button></div>`;
}

/* ---------- product page ---------- */
function product(p) {
  const c = cat(p.cat); let size = p.sizes.find(s => s.label === wantedSize && s.stock) ?? firstInStock(p) ?? p.sizes[0], qty = 1; wantedSize = null;
  const soldOut = !canOrder(p), bogo = store.hasBogo(p);
  const mates = PRODUCTS.filter(o => o !== p && o.cat === p.cat).slice(0, 4);
  view.innerHTML = `
  <article class="pdp" style="--c:${c.color};--t:${c.tint}">
    <nav class="crumbs" aria-label="Breadcrumb"><a href="#shop">All products</a><span>/</span><b aria-current="page">${p.name}</b></nav>
    <div class="stage"><img src="${photo(p)}" width="800" height="900" alt="${p.forSale ? 'Placeholder picture for ' + esc(p.name) : esc(p.name) + ' placeholder vial'}">${!p.forSale || p.sample ? '<span class="stand">Placeholder photo</span>' : ''}${bogo ? '<span class="ribbon">Buy one, get one</span>' : ''}
      <button type="button" class="save" data-save="${p.slug}" aria-pressed="${store.isSaved(p.slug)}" aria-label="Save ${esc(p.name)}">${icon('heart')}</button></div>
    <div class="buy">
      <p class="type"><i></i>${p.type}</p><h1>${p.name}</h1>${p.parts ? `<p class="kind">${p.parts}</p>` : ''}<p class="desc">${p.about}</p>
      <fieldset><legend>Size</legend><div class="opts">${p.sizes.map(s => `<label><input type="radio" name="size" value="${s.label}" ${s === size ? 'checked' : ''} ${s.stock ? '' : 'disabled'}><span>${s.label}<small>${s.stock ? usd(s.price) : 'Sold out'}</small></span></label>`).join('')}</div></fieldset>
      ${soldOut ? `<p class="gift">${p.forSale ? 'Sold out for now. Save it with the heart to find it again later.' : 'This is a placeholder listing with an invented name and price. It is not for sale.'}</p>` : `
      <div class="row"><div class="step"><button type="button" data-d="-1" aria-label="One fewer">${icon('minus')}</button><output id="qty" aria-label="Quantity">1</output><button type="button" data-d="1" aria-label="One more">${icon('plus')}</button></div><p class="total" id="total"></p></div>
      ${bogo ? '<p class="gift" id="gift"></p>' : ''}
      <button type="button" class="btn big" id="addBtn"></button>`}
      ${p.forSale ? '<p class="fine">For external use only.</p>' : ''}
      ${p.forSale ? `<details open><summary>How to use</summary><p>${esc(p.directions)} Try a small area first, and stop if your skin gets irritated.</p></details>
      <details open><summary>Ingredients</summary><p>${esc(p.ingredients)}</p>${p.sample ? '<p class="fine">Sample list. The final ingredients will match the printed label.</p>' : ''}</details>
      <details><summary>Shipping and returns</summary><p>Shipping is ${usdShort(CONFIG.shipping.fee)}, or free on orders over ${usdShort(CONFIG.shipping.freeOver)}. See our <a href="#shipping">shipping policy</a> and <a href="#refunds">refund policy</a>.</p></details>`
    : `<details open><summary>About this placeholder</summary><p>${p.glass === 'amber' ? 'Amber' : 'Clear'} glass with ${c.name === 'Oat' ? 'an' : 'a'} ${c.name.toLowerCase()} cap.</p></details>`}
    </div>
  </article>
  <section class="more"><h2>You may also like</h2>${grid(mates)}</section>`;
  if (soldOut) return;
  const paint = () => {
    $('#qty').textContent = qty; const t = size.price * qty;
    $('#total').innerHTML = `<b>${usd(t)}</b>${bogo ? `<small>${usd(size.price / 2)} each</small>` : ''}`;
    if (bogo) $('#gift').innerHTML = `<b>+${qty} free.</b> ${qty === 1 ? `A matching ${size.label} bottle is` : `${qty} matching ${size.label} bottles are`} added for you, worth ${usd(t)}.`;
    $('#addBtn').innerHTML = `${icon('bag')}Add to cart${bogo ? ` · ${qty} + ${qty} free` : ''}`;
  };
  $$('input[name=size]').forEach(r => { r.onchange = () => { size = p.sizes.find(s => s.label === r.value); paint(); }; });
  $$('.step button').forEach(b => { b.onclick = () => { qty = Math.min(store.MAX_QTY, Math.max(1, qty + Number(b.dataset.d))); paint(); }; });
  $('#addBtn').onclick = () => { if (store.add(p.slug, size.label, qty)) { countVisit('+cart'); openBag(); } };
  paint();
}

/* ---------- offer ---------- */
function offer() {
  const live = store.offerLive(), list = PRODUCTS.filter(p => store.hasBogo(p) && canOrder(p));
  view.innerHTML = live ? `
  <section class="offer"><div><h1>Buy one.<br>The second is on us.</h1><p class="lead">Pick any eligible product and a matching one, same size, goes in your cart free.</p>
    <ul class="how"><li><b>Yours</b>The one you choose, at its usual price.</li><li><b>On us</b>Its twin, added automatically. No code.</li><li><b>Again</b>It repeats on every pair, with no minimum.</li></ul>
    <p class="fine">Through ${store.offerEndsText()}. Placeholder items are not for sale.</p></div><img src="img/pair.webp" width="1200" height="1000" alt="Two matching placeholder vials side by side on a stone block"></section>
  <section class="shop"><div class="shophead"><h2>${plural(list.length, 'eligible product')}</h2></div><ul class="deals">${list.map(p => { const s = firstInStock(p); return `
    <li style="--c:${cat(p.cat).color};--t:${cat(p.cat).tint}"><a href="#${p.slug}" tabindex="-1" aria-hidden="true"><img src="${photo(p)}" width="800" height="900" alt="" loading="lazy"></a><div><h3><a href="#${p.slug}">${p.name}</a></h3><p>2 × ${s.label} for ${usd(s.price)}</p></div><p class="each"><b>${usd(s.price / 2)}</b> each</p><button type="button" class="btn slim" data-add="${p.slug}" data-label="${s.label}" aria-label="Add two ${esc(p.name)} ${s.label} to cart">Add pair</button></li>`; }).join('')}</ul></section>`
  : `<section class="text"><h1>This offer has ended</h1><p class="lead">Buy one, get one is not running at the moment.</p><p><a class="btn slim" href="#shop">See the collection</a></p></section>`;
}

/* ---------- saved, forms, text ---------- */
function saved() {
  const list = store.savedItems();
  view.innerHTML = `<section class="shop solo"><div class="shophead"><h1>Saved</h1></div>${list.length ? grid(list) : `<div class="empty"><h3>Nothing saved yet</h3><p>Tap the heart on any product to keep it here.</p><a class="btn slim" href="#shop">Browse the collection</a></div>`}</section>`;
}
const field = (id, label, type = 'text', extra = '') => `<label for="${id}">${label}${type === 'area' ? `<textarea id="${id}" name="${id}" rows="5" required maxlength="3000" ${extra}></textarea>` : `<input id="${id}" name="${id}" type="${type}" maxlength="200" ${extra}>`}</label>`;
function form(kind) {
  const trade = kind === 'wholesale';
  view.innerHTML = `<section class="formpage"><div><h1>${trade ? 'Stock CerulixLabs' : 'Talk to us'}</h1><p class="lead">${trade ? 'Tell us about your business and what you would like to stock.' : 'Questions about a product or an order? Write to us.'}</p>
    <img src="img/${trade ? 'pair' : 'hero-mobile'}.webp" alt="" loading="lazy"></div>
    <form id="form" novalidate>${field('name', 'Your name', 'text', 'required autocomplete="name"')}${field('email', 'Email', 'email', 'required autocomplete="email"')}
    ${trade ? field('business', 'Business name', 'text', 'required autocomplete="organization"') : field('order', 'Order number (optional)')}${field('message', trade ? 'What would you like to stock?' : 'Message', 'area')}
    <p class="err" role="alert" id="err"></p><button class="btn big">Send message</button><div id="sent"></div></form></section>`;
  const f = $('#form'), key = 'cerulix.draft.' + kind;
  try { Object.entries(JSON.parse(sessionStorage.getItem(key)) ?? {}).forEach(([k, v]) => { if (f.elements[k]) f.elements[k].value = v; }); } catch { /* no draft */ }
  f.oninput = () => { try { sessionStorage.setItem(key, JSON.stringify(Object.fromEntries(new FormData(f)))); } catch { /* storage off */ } };
  f.onsubmit = async e => {
    e.preventDefault(); const bad = [...f.elements].find(x => x.willValidate && !x.checkValidity());
    $$('[aria-invalid]', f).forEach(x => x.removeAttribute('aria-invalid'));
    if (bad) { bad.setAttribute('aria-invalid', 'true'); bad.focus(); $('#err').textContent = bad.type === 'email' && bad.value ? 'That email address does not look complete.' : `Please fill in “${bad.labels[0].firstChild.textContent.trim()}”.`; return; }
    $('#err').textContent = ''; const data = Object.fromEntries(new FormData(f)), box = $('#sent');
    const { webhookUrl, email } = CONFIG.forms, send = $('.btn.big', f);
    const text = Object.entries(data).filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`).join('\n');
    if (httpsUrl(webhookUrl)) {
      send.disabled = true;
      try { await postJson(webhookUrl, { form: kind, ...data }); sessionStorage.removeItem(key); f.reset(); box.innerHTML = '<div class="box" role="status"><h3>Message sent</h3><p>We will reply by email.</p></div>'; return; }
      catch (err) { console.error('Form webhook failed:', err); }
      finally { send.disabled = false; }
    }
    box.innerHTML = `<div class="box" role="status"><h3>Your message has not been sent yet</h3><p>${email ? `Email it to <b>${esc(email)}</b> instead.` : 'This form is not connected yet. Here is what you wrote.'}</p><pre></pre>${email ? `<a class="btn slim" href="${esc(mailto(email, kind === 'wholesale' ? 'Wholesale' : 'Contact', text))}">Open in email</a>` : ''}<button type="button" class="btn slim">Copy message</button></div>`;
    $('pre', box).textContent = text;
    $('button', box).onclick = () => navigator.clipboard.writeText(text).then(() => say('Copied'), () => say('Select the text to copy it'));
  };
}
function text(id) {
  const pg = PAGES[id], learn = LEARN.includes(id);
  let body = pg.body ?? '';
  if (pg.faq) body = pg.faq.map(([q, a], i) => `<details ${i ? '' : 'open'}><summary>${q}</summary><p>${a}</p></details>`).join('');
  if (id === 'index-az') body = `<dl class="index">${[...PRODUCTS].sort((a, b) => a.name.localeCompare(b.name)).map(p => `<div><dt><a href="#${p.slug}">${p.name}</a></dt><dd><span style="--c:${cat(p.cat).color}"><i></i>${p.type}</span></dd></div>`).join('')}</dl>`;
  view.innerHTML = `<section class="text ${learn ? 'learn' : ''}">${learn ? `<nav class="side" aria-label="Guides">${LEARN.map(l => `<a href="#${l}" ${l === id ? 'aria-current="page"' : ''}>${PAGES[l].nav}</a>`).join('')}</nav>` : ''}
    <div><h1>${pg.title}</h1><p class="lead">${pg.lead}</p>${LEGAL.includes(id) ? `${CONFIG.legal.draft ? '<p class="draft"><b>Draft.</b> This page is still being reviewed.</p>' : ''}<p class="fine">Last updated ${CONFIG.legal.updated}</p>` : ''}${pg.pic ? `<img src="img/${pg.pic}.webp" width="1200" height="1000" alt="Two placeholder vials on a stone block">` : ''}${body}</div></section>`;
}

/* ---------- bag ---------- */
const bagEl = $('#bag');
function paintBag() {
  const { lines, bottles, ...sums } = store.summary();
  $('#bagCount').textContent = bottles; $('#bagCount').hidden = !bottles;
  $('#bagBtn').setAttribute('aria-label', bottles ? `Open cart, ${plural(bottles, 'item')}` : 'Open cart');
  const n = store.savedItems().length; $('#savedCount').textContent = n; $('#savedCount').hidden = !n;
  $$('[data-save]').forEach(b => b.setAttribute('aria-pressed', store.isSaved(b.dataset.save)));
  const focus = bagEl.contains(document.activeElement) ? document.activeElement.dataset.k : null;
  bagEl.innerHTML = `<div class="top"><h2 id="bagTitle">Your cart</h2><button type="button" class="round" data-close aria-label="Close cart">${icon('x')}</button></div>
  ${lines.length ? `<ul class="lines">${lines.map(l => `<li style="--t:${cat(l.product.cat).tint}"><img src="${photo(l.product)}" alt="" width="800" height="900"><div><h3><a href="#${l.slug}">${l.product.name}</a></h3><p>${l.size} · ${usd(l.price)}</p>
      <div class="step"><button type="button" data-k="m-${l.slug}-${l.size}" data-line="${l.slug}" data-label="${l.size}" data-qty="${l.qty - 1}" aria-label="${l.qty === 1 ? 'Remove' : 'One fewer'} ${esc(l.product.name)}">${icon(l.qty === 1 ? 'x' : 'minus')}</button><output>${l.qty}</output><button type="button" data-k="p-${l.slug}-${l.size}" data-line="${l.slug}" data-label="${l.size}" data-qty="${l.qty + 1}" ${l.qty >= store.MAX_QTY ? 'disabled' : ''} aria-label="One more ${esc(l.product.name)}">${icon('plus')}</button></div>
      ${l.free ? `<p class="gift"><b>+${l.free} free</b> to match</p>` : ''}</div><b>${usd(l.total)}</b></li>`).join('')}</ul>
    <div class="sum">${codeHtml(sums, 'bag')}${totalsHtml(sums, CONFIG.shipping.freeOver)}<a class="btn big" id="pay" data-k="pay" href="#checkout">Check out</a></div>`
  : `<div class="empty"><h3>Your cart is empty</h3><p>${store.offerLive() ? 'Add an eligible product and its twin comes free.' : 'Everything you add will wait for you here.'}</p><button type="button" class="btn slim" data-close>Keep browsing</button></div>`}`;
  if (focus) ($(`[data-k="${CSS.escape(focus)}"]:not(:disabled)`, bagEl) ?? $('[data-close]', bagEl)).focus();
}
function openBag() { paintBag(); if (!bagEl.open) bagEl.showModal(); }
/* ---------- finder ---------- */
const finder = $('#finder');
function paintFinder(goal) {
  const picks = goal && PRODUCTS.filter(p => p.cat === goal).slice(0, 3);
  finder.innerHTML = `<div class="top"><h2 id="finderTitle">Find a product</h2><button type="button" class="round" data-close aria-label="Close">${icon('x')}</button></div>
  <p>Which cap color do you like?</p><div class="opts">${CATEGORIES.map(c => `<button type="button" data-goal="${c.id}" aria-pressed="${c.id === goal}" style="--c:${c.color}"><i></i>${c.name}</button>`).join('')}</div>
  ${goal ? `<ul class="mini">${picks.map(p => `<li style="--t:${cat(p.cat).tint}"><img src="${photo(p)}" alt="" width="800" height="900"><div><a href="#${p.slug}">${p.name}</a><p>${p.type}</p></div><span>${canOrder(p) ? usd(firstInStock(p).price) : 'Placeholder'}</span></li>`).join('')}</ul>` : ''}
  <p class="fine">New here? Read <a href="#about">about us</a>.</p>`;
  $$('[data-goal]', finder).forEach(b => { b.onclick = () => { paintFinder(b.dataset.goal); $(`[data-goal=${b.dataset.goal}]`, finder).focus(); }; });
}

/* ---------- page frame ---------- */
function frame() {
  $('[data-mark]').innerHTML = mark(); $('#announcement').textContent = CONFIG.announcement;
  const live = store.offerLive();
  if (live) {
    const row = `<span class="chip dark"><i></i>BOGO is live</span><span>A free twin for your serum</span><a class="chip" href="#offer">Buy <b>1</b> get <b>1</b> free →</a>${['No minimum order', 'Same product, same size', 'Repeats on every pair', 'No code needed'].map(t => `<span>${t}</span>`).join('')}`;
    $('#marquee').innerHTML = `<div>${row}</div><div aria-hidden="true" inert>${row}</div>`;
  } else $('#marquee').hidden = true;
  $('#learnMenu').innerHTML = LEARN.map(l => `<a href="#${l}">${PAGES[l].nav}</a>`).join('');
  const col = (title, links) => `<div><h2>${title}</h2>${links.map(([h, t]) => `<a href="#${h}">${t}</a>`).join('')}</div>`, nav = ids => ids.map(i => [i, PAGES[i].nav]);
  $('#footer').innerHTML = `<div class="cols"><div class="id"><a class="logo" href="#shop" aria-label="CerulixLabs home">${mark('-light')}</a><p class="slogan">${CONFIG.slogan.join(' ')}</p><div class="use"><h2>${icon('info')}For your skin only</h2><p>Our products are cosmetics for external use. Do not swallow or inject them. Items marked “Placeholder” have invented names and prices and are not for sale.</p></div></div>
    ${col('Products', [['shop', 'All products'], ...(live ? [['offer', 'Buy one, get one']] : []), ['wholesale', 'Wholesale']])}${col('Company', [['contact', 'Contact'], ['saved', 'Saved items'], ...(auth.mode === 'off' ? [] : [['account', 'My account']])])}${col('Learn', nav(LEARN))}${col('Support', nav(['faq']))}${col('Legal', nav(LEGAL))}</div>
    <div class="base"><p class="pay">${CONFIG.payments.map(p => `<span>${p}</span>`).join('')}</p><p>${icon('info')}Card payments happen on our payment provider’s page</p></div>
    <p class="legal">© ${new Date().getFullYear()} ${CONFIG.legal.business || CONFIG.brand}.</p>`;
  $('#storage').hidden = store.seenNotice();
}

/* ---------- routing: #slug opens a product, #page opens a page ---------- */
const routes = { shop, offer, saved, wholesale: () => form('wholesale'), contact: () => form('contact'), checkout: () => checkout(view), account: () => account(view, say), 'order-received': () => received(view) };
let current = null; const scrolls = {};
function render(id) {
  const p = store.bySlug.get(id);
  if (p) product(p); else if (routes[id]) routes[id](); else text(id);
  document.title = `${p?.name ?? PAGES[id]?.nav ?? { offer: 'Buy one, get one', saved: 'Saved', wholesale: 'Wholesale', contact: 'Contact', checkout: 'Checkout', account: 'My account', 'order-received': 'Order received' }[id] ?? 'Shop'} | ${CONFIG.brand}`;
  $$('header nav a').forEach(a => a.getAttribute('href') === '#' + id ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
}
function route() {
  let id = decodeURIComponentSafe(location.hash.slice(1)) || 'shop';
  if (!store.bySlug.has(id) && !Object.hasOwn(routes, id) && !Object.hasOwn(PAGES, id)) id = 'shop';
  if (id === 'offer' && !store.offerLive()) id = 'shop';
  bagEl.close(); finder.close(); closeMenu(); if (!keepOpen()) closeAuth();
  if (id === current) { scrollTo(0, 0); return; }
  const first = current === null; if (!first) scrolls[current] = route.y ?? 0;
  const back = route.back; route.back = false; current = id; countVisit(id);
  const go = () => { render(id); if (!first) { scrollTo({ top: back ? scrolls[id] ?? 0 : 0, behavior: 'instant' }); view.focus({ preventScroll: true }); } };
  if (!first && document.startViewTransition && !calm.matches) document.startViewTransition(go).ready.catch(() => { /* skipped by a faster click */ }); else go();
}
const decodeURIComponentSafe = s => { try { return decodeURIComponent(s); } catch { return ''; } };
history.scrollRestoration = 'manual';
addEventListener('scroll', () => { clearTimeout(route.t); route.t = setTimeout(() => { route.y = scrollY; }, 60); }, { passive: true });
addEventListener('popstate', () => { route.back = !route.clicked; route.clicked = false; });
addEventListener('hashchange', route);

/* ---------- events ---------- */
const closeMenu = () => { $('#learnMenu').hidden = true; $('#learnBtn').setAttribute('aria-expanded', 'false'); };
document.addEventListener('click', e => {
  const t = e.target.closest('a,button'); if (!e.target.closest('.menu')) closeMenu();
  if (!t) { if (e.target === bagEl || e.target === finder) e.target.close(); return; }
  if (t.dataset.auth) openAuth(t.dataset.auth, { after: say });
  if (t.matches('a[href^="#"]:not([target])')) {
    route.clicked = t.getAttribute('href') !== location.hash; route.y = scrollY;
    if (t.dataset.size) wantedSize = t.dataset.size;
    if (!route.clicked) route();
  }
  if (t.dataset.save) say(store.toggleSaved(t.dataset.save) ? 'Saved' : 'Removed from saved');
  if (t.dataset.add && store.add(t.dataset.add, t.dataset.label)) { countVisit('+cart'); openBag(); }
  if (t.dataset.page) {
    results(Number(t.dataset.page)); $('#results').focus({ preventScroll: true });
    $('.shop').scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth' });
  }
  if (t.id === 'allTab') { catalog.q = ''; $('#q').value = ''; results(); }
  if ('clear' in t.dataset) { catalog.q = ''; $('#q').value = ''; results(); $('#q').focus(); }
  if (t.dataset.line) store.setQty(t.dataset.line, t.dataset.label, Number(t.dataset.qty));
  if ('codeOff' in t.dataset) { const root = t.closest('dialog, main'); store.removeCode(); $('[data-code] input', root)?.focus(); }
  if ('close' in t.dataset) t.closest('dialog').close();
  if (t.id === 'pay') bagEl.close();
});
document.addEventListener('submit', async e => {
  const f = e.target; if (!f.matches('[data-code]')) return;
  e.preventDefault(); const root = f.closest('dialog, main'), box = f.elements.code, text = box.value.trim();
  if (text && await store.applyCode(text)) { say('Discount added'); $('[data-code-off]', root)?.focus(); return; }
  $('.err', f).textContent = text ? 'That code is not valid. Check it and try again.' : 'Enter a code first.'; box.setAttribute('aria-invalid', 'true'); box.focus();
});
$('#bagBtn').onclick = openBag;
$('#finderBtn').onclick = () => { paintFinder(); finder.showModal(); };
$('#learnBtn').onclick = e => { const m = $('#learnMenu'); m.hidden = !m.hidden; e.currentTarget.setAttribute('aria-expanded', !m.hidden); };
$('.menu').addEventListener('keydown', e => { if (e.key === 'Escape') { closeMenu(); $('#learnBtn').focus(); } });
$('#searchBtn').onclick = () => {
  if (current !== 'shop') { route.clicked = true; route.y = scrollY; history.pushState(null, '', '#shop'); current = 'shop'; countVisit('shop'); render('shop'); }
  $('#bar').classList.add('open'); $('#q').focus({ preventScroll: true }); $('.shop').scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth' });
};
$('#storageOk').onclick = () => { store.dismissNotice(); $('#storage').hidden = true; };
store.subscribe(() => { paintBag(); if (current === 'saved') saved(); if (current === 'checkout') checkout(view); });

/* ---------- account ---------- */
const acctBtn = $('#acctBtn');
function paintAccount() {
  const u = auth.user(); acctBtn.hidden = auth.mode === 'off'; acctBtn.classList.toggle('in', Boolean(u));
  acctBtn.setAttribute('aria-label', u ? 'My account' : 'Sign in'); $('span', acctBtn).textContent = u ? 'Account' : 'Sign in';
}
acctBtn.onclick = () => { if (!auth.user()) openAuth('in', { after: say }); else if (current === 'account') scrollTo(0, 0); else { route.clicked = true; route.y = scrollY; location.hash = '#account'; } };
const afterGate = fn => { const gate = $('#gate'); if (!gate.open) fn(); else gate.addEventListener('close', () => { if (store.isOfAge()) fn(); }); };
auth.subscribe(event => {
  if (event === 'recovery') { afterGate(() => openAuth('reset', { after: say })); return; }
  if (event === 'welcome') { afterGate(openWelcome); return; }
  if (event === 'badlink') { afterGate(() => openAuth('in', { after: say, note: 'That email link has expired or was already used. Sign in, or ask for a new one.' })); return; }
  if (!auth.user()) forgetDraft();   // a shared computer should not show the last customer's address
  paintAccount(); if (current === 'account') account(view, say); if (current === 'checkout') checkout(view);
});

/* ---------- age check ---------- */
function ageGate() {
  const { active, minimum } = CONFIG.ageGate, gate = $('#gate'); if (!active || store.isOfAge()) return;
  gate.innerHTML = `<div class="logo">${mark()}</div><h2 id="gateTitle">Are you ${minimum} or older?</h2><p>You must be at least ${minimum} to use this site.</p><div class="agree"><label><input type="checkbox" id="gateUse" aria-describedby="gateErr"><span>I understand these products are for external use only and are not to be swallowed or injected.</span></label><p class="err" id="gateErr" role="alert"></p></div><div class="yn"><button type="button" class="btn" id="gateYes">Yes, I am ${minimum} or older</button><button type="button" class="btn quiet" id="gateNo">No</button></div>`;
  let passed = false;
  gate.oncancel = e => e.preventDefault();
  gate.onclose = () => { if (!passed) gate.showModal(); };   // Escape cannot skip the question
  $('#gateUse').onchange = e => { if (e.target.checked) { e.target.removeAttribute('aria-invalid'); $('#gateErr').textContent = ''; } };
  $('#gateYes').onclick = () => {
    const use = $('#gateUse'); if (!use.checked) { use.setAttribute('aria-invalid', 'true'); $('#gateErr').textContent = 'Tick the box to come in.'; use.focus(); return; }
    passed = true; store.confirmAge(); gate.close();
  };
  $('#gateNo').onclick = () => { gate.innerHTML = `<div class="logo">${mark()}</div><h2 id="gateTitle" tabindex="-1">Sorry, you cannot come in</h2><p>This site is only for people aged ${minimum} or older. You can close this page.</p>`; $('#gateTitle').focus(); };
  gate.showModal();
}

frame(); paintBag(); paintAccount(); route(); ageGate(); auth.start();
