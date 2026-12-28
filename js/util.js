/* Small helpers shared by app.js and checkout.js. */
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
export const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const usd = n => '$' + n.toFixed(2);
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
export const totalsHtml = ({ subtotal, shipping, total, savings }, freeOver) => `${savings ? `<p><span>Free items</span><span>worth ${usd(savings)}</span></p>` : ''}${shipping ? `<p><span>Subtotal</span><span>${usd(subtotal)}</span></p>` : ''}<p><span>Shipping</span><span>${shipping ? usd(shipping) : 'Free'}</span></p><p class="tot"><span>Total</span><span>${usd(total)}</span></p>${shipping ? `<p class="fine">Orders over ${usdShort(freeOver)} ship free.</p>` : ''}`;
