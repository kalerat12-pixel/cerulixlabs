/* Counts page visits for the owner's dashboard. Visitors get no cookies, and nothing is kept in their browser.
   It must never get in the way of the store, so every problem is ignored. */
import { CONFIG } from './config.js?v=3';

// The owner's dashboard marks the owner's browsers with a cookie. The mark is copied here because some browsers drop the cookie after a week.
const mine = (() => {
  try { if (/(^|; )cerulix_mine=1(;|$)/.test(document.cookie)) localStorage.setItem('cerulix.mine', '1'); return localStorage.getItem('cerulix.mine') === '1'; } catch { return false; }
})();
const on = !mine && CONFIG.visitsUrl && /^(www\.)?cerulixlabs\.com$/.test(location.hostname) && !navigator.globalPrivacyControl && !navigator.webdriver;
const source = () => {
  const tagged = new URLSearchParams(location.search).get('utm_source'); if (tagged) return tagged;
  try { const host = new URL(document.referrer).hostname; return /(^|\.)cerulixlabs\.com$/.test(host) ? '' : host; } catch { return ''; }
};
const seen = new Set();   // each page once per load; the database counts people, not clicks

/* `page` is a page of the store, or '+cart' when something is added to the cart. */
export function countVisit(page) {
  if (!on || seen.has(page)) return; seen.add(page);
  const send = () => fetch(CONFIG.visitsUrl, { method: 'POST', body: JSON.stringify({ page, source: source() }), keepalive: true, credentials: 'omit' }).catch(() => { /* not counted */ });
  // A tab opened in the background counts only if someone looks at it.
  if (document.visibilityState === 'visible') send(); else document.addEventListener('visibilitychange', send, { once: true });
}
