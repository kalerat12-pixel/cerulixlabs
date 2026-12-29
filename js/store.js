import { PRODUCTS } from './catalog.js';
import { CONFIG } from './config.js?v=3';

export const MAX_QTY = 10;
export const bySlug = new Map(PRODUCTS.map(p => [p.slug, p]));

const read = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } };
const write = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* private mode: keep going in memory */ } };

/* ---- offer ---- */
export function offerEnd() {
  const [y, m, d] = CONFIG.offer.ends.split('-').map(Number);
  return new Date(y, m - 1, d, 23, 59, 59);
}
export const offerLive = (now = new Date()) => CONFIG.offer.active && now <= offerEnd();
export const offerEndsText = () => offerEnd().toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
export const hasBogo = p => offerLive() && p.bogo && p.forSale;

/* ---- shipping ---- */
const { fee = 0, freeOver = 0 } = CONFIG.shipping ?? {};
export const shippingFor = subtotal => subtotal > 0 && subtotal <= freeOver ? fee : 0;

/* ---- bag: only slug, size and quantity are stored; prices always come from the catalog ---- */
const clampQty = n => Math.min(MAX_QTY, Math.max(1, Math.floor(Number(n)) || 1));
const sizeOf = (slug, label) => bySlug.get(slug)?.sizes.find(s => s.label === label);
const canBuy = (slug, label) => bySlug.get(slug)?.forSale && sizeOf(slug, label)?.stock;
const savedBag = read('cerulix.bag', []);
let bag = (Array.isArray(savedBag) ? savedBag : [])
  .filter(l => l && canBuy(l.slug, l.size))
  .map(l => ({ slug: l.slug, size: l.size, qty: clampQty(l.qty) }));
const savedList = read('cerulix.saved', []);
let saved = (Array.isArray(savedList) ? savedList : []).filter(s => bySlug.has(s));

/* ---- discount code: the browser keeps the code that was typed, the percent always comes from config.js ---- */
const savedCode = read('cerulix.code', null);
let entered = typeof savedCode?.code === 'string' && typeof savedCode.key === 'string' ? savedCode : null;
const percentFor = key => Object.hasOwn(CONFIG.codes ?? {}, key) ? CONFIG.codes[key] : 0;
export async function applyCode(text) {
  const code = text.trim().toUpperCase().slice(0, 40), bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('cerulix:' + code));
  const key = [...new Uint8Array(bytes)].map(b => b.toString(16).padStart(2, '0')).join('');
  if (!percentFor(key)) return false;
  entered = { code, key }; changed(); return true;
}
export function removeCode() { entered = null; changed(); }

const listeners = new Set();
export const subscribe = fn => listeners.add(fn);
const changed = () => { write('cerulix.bag', bag); write('cerulix.saved', saved); write('cerulix.code', entered); listeners.forEach(fn => fn()); };

export function add(slug, size, qty = 1) {
  if (!canBuy(slug, size)) return false;
  const line = bag.find(l => l.slug === slug && l.size === size);
  if (line) line.qty = clampQty(line.qty + clampQty(qty)); else bag.push({ slug, size, qty: clampQty(qty) });
  changed(); return true;
}
export function setQty(slug, size, qty) {
  if (qty < 1) bag = bag.filter(l => !(l.slug === slug && l.size === size));
  else { const line = bag.find(l => l.slug === slug && l.size === size); if (line) line.qty = clampQty(qty); }
  changed();
}
export function clearBag() { bag = []; entered = null; changed(); }
export const isSaved = slug => saved.includes(slug);
export const savedItems = () => saved.map(s => bySlug.get(s));
export function toggleSaved(slug) { saved = isSaved(slug) ? saved.filter(s => s !== slug) : [...saved, slug]; changed(); return isSaved(slug); }

export function summary() {
  const lines = bag.map(l => {
    const product = bySlug.get(l.slug), price = sizeOf(l.slug, l.size).price, free = hasBogo(product) ? l.qty : 0;
    return { ...l, product, price, free, total: price * l.qty, value: price * free };
  });
  const sum = key => lines.reduce((n, l) => n + l[key], 0);
  const cents = n => Math.round(n * 100) / 100;
  const subtotal = sum('total'), percent = entered ? percentFor(entered.key) : 0, discount = cents(subtotal * percent / 100);
  const shipping = shippingFor(subtotal);   // decided before the discount, so a code never takes free shipping away
  return { lines, bottles: sum('qty') + sum('free'), subtotal, discount, percent, code: percent ? entered.code : '', shipping, total: cents(subtotal - discount + shipping), savings: sum('value') };
}

export const isOfAge = () => read('cerulix.age', 0) >= CONFIG.ageGate.minimum && read('cerulix.external', false) === true;   // old enough, and ticked the external use box
export const confirmAge = () => { write('cerulix.age', CONFIG.ageGate.minimum); write('cerulix.external', true); };
export const seenNotice = () => read('cerulix.notice', false);
export const dismissNotice = () => write('cerulix.notice', true);
