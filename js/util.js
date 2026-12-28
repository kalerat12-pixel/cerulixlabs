/* Small helpers shared by app.js and checkout.js. */
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
export const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const usd = n => (n < 0 ? '−$' : '$') + Math.abs(n).toFixed(2);
export const usdShort = n => usd(n).replace('.00', '');   // $150, but $7.95
export const icon = id => `<svg aria-hidden="true"><use href="#i-${id}"/></svg>`;
export const photo = p => `img/products/${p.slug}.webp`;

export const httpsUrl = s => { try { const u = new URL(s); return u.protocol === 'https:' ? u.href : ''; } catch { return ''; } };
export const mailto = (to, subject, body) => `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

/* Sends JSON and resolves only when the other end says it was accepted. */
export async function postJson(url, data) {
  const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(data), signal: AbortSignal.timeout(12000) });
  if (!res.ok) throw new Error('HTTP ' + res.status);
}
/* The rows under the products, in the cart and at checkout. */
export const totalsHtml = ({ subtotal, discount, percent, code, shipping, total, savings }, freeOver) => `${savings ? `<p><span>Free items</span><span>worth ${usd(savings)}</span></p>` : ''}${shipping || discount ? `<p><span>Subtotal</span><span>${usd(subtotal)}</span></p>` : ''}${discount ? `<p class="off"><span>${esc(code)}, ${percent}% off <button type="button" class="link" data-code-off aria-label="Remove code ${esc(code)}">Remove</button></span><span>${usd(-discount)}</span></p>` : ''}<p><span>Shipping</span><span>${shipping ? usd(shipping) : 'Free'}</span></p><p class="tot"><span>Total</span><span>${usd(total)}</span></p>${shipping ? `<p class="fine">Orders over ${usdShort(freeOver)} ship free.</p>` : ''}`;
/* `p` keeps ids apart, because the cart can be open on top of the checkout. */
export const codeHtml = ({ code }, p) => code ? '' : `<form class="code" data-code novalidate><label for="${p}-code">Discount code</label><input id="${p}-code" name="code" maxlength="40" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-describedby="${p}-e-code"><button class="btn slim">Apply</button><p class="err" id="${p}-e-code" role="alert"></p></form>`;
