/* Customer accounts. Uses Supabase when js/config.js has a project URL and public key, otherwise a demo that
   keeps accounts in this browser only. Pages use the functions exported here and never talk to either directly. */
import { CONFIG } from './config.js?v=3';
import { httpsUrl } from './util.js?v=3';

const C = CONFIG.accounts, PROFILE = ['name', 'phone', 'address1', 'address2', 'city', 'state', 'zip'];
const pick = o => Object.fromEntries(PROFILE.map(k => [k, String(o?.[k] ?? '')]));

/* A secret key in a public file would let anyone read every customer, so it is refused. */
const isSecret = k => { if (/^sb_secret_/.test(k)) return true; try { return JSON.parse(atob(k.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).role === 'service_role'; } catch { return false; } };
const secret = isSecret(C.supabaseAnonKey), configured = Boolean(httpsUrl(C.supabaseUrl)) && C.supabaseAnonKey && !/^YOUR_/.test(C.supabaseAnonKey);
if (secret) console.error('js/config.js holds a SECRET Supabase key. Accounts are off. Replace it with the anon or publishable key, and revoke the secret key in Supabase now.');
export const mode = secret ? 'off' : configured ? 'supabase' : C.demo ? 'demo' : 'off';

export class AuthError extends Error { constructor(message, code) { super(message); this.code = code; } }

let me = null; const listeners = new Set();
export const user = () => me;
export const subscribe = fn => listeners.add(fn);          // fn(event): 'user', 'recovery', 'badlink' or 'welcome'
const tell = event => listeners.forEach(fn => fn(event));
const setUser = u => { const changed = u?.id !== me?.id; me = u; if (changed) tell('user'); };

/* ---------- Supabase ---------- */
const MESSAGES = {
  invalid_credentials: 'That email and password do not match.',
  email_not_confirmed: 'Confirm your email first. We sent you a link when you signed up.',
  user_already_exists: 'There is already an account with that email. Try signing in.',
  email_exists: 'There is already an account with that email. Try signing in.',
  weak_password: 'That password is too easy to guess. Try a longer one.',
  same_password: 'That is already your password. Choose a new one.',
  over_email_send_rate_limit: 'Too many emails were sent just now. Wait a while and try again.',
  over_request_rate_limit: 'Too many tries. Wait a few minutes and try again.',
  email_address_not_authorized: 'We cannot send email to that address yet. You can still check out as a guest.',
  email_address_invalid: 'That email address does not look right. Check it and try again.',
  signup_disabled: 'New accounts are closed at the moment.',
};
function supabaseBackend() {
  let db, linkError = null; const back = location.origin + location.pathname;
  const must = ({ data, error }) => {
    if (!error) return data;
    console.error('Supabase:', error);
    throw new AuthError(MESSAGES[error.code] ?? (error.status >= 500 ? 'The account service had a problem. Please try again in a few minutes. You can still check out as a guest.' : error.name === 'AuthRetryableFetchError' ? 'We could not reach the account service. Check your connection and try again.' : 'That did not work. Please try again.'), error.code);
  };
  const need = () => { if (!db) throw new AuthError('We could not load the account service. Reload the page and try again.'); return db; };
  const tidy = u => u && { id: u.id, email: u.email, name: u.user_metadata?.full_name ?? '' };
  return {
    async start() {
      const hash = new URLSearchParams(location.hash.slice(1));
      const confirmed = hash.get('type') === 'signup' && hash.has('access_token');
      if (hash.get('error_code')) { linkError = hash.get('error_code'); history.replaceState(null, '', back); }
      await new Promise((ok, fail) => { const s = document.createElement('script'); s.src = new URL('./vendor/supabase-2.121.0.js', import.meta.url); s.onload = ok; s.onerror = () => fail(new Error('Supabase library did not load')); document.head.append(s); });
      // The implicit flow lets a customer open the email link on another device than the one they asked from.
      const client = window.supabase.createClient(httpsUrl(C.supabaseUrl), C.supabaseAnonKey, { auth: { flowType: 'implicit' } });
      client.auth.onAuthStateChange((event, session) => { setUser(tidy(session?.user) ?? null); if (event === 'PASSWORD_RECOVERY') setTimeout(tell, 0, 'recovery'); });
      db = client; must(await db.auth.getSession());
      if (linkError) tell('badlink'); else if (confirmed && me) tell('welcome');
    },
    async signUp({ name, email, password }) { return must(await need().auth.signUp({ email, password, options: { data: { full_name: name }, emailRedirectTo: back } })).session ? 'in' : 'confirm'; },
    async signIn({ email, password }) { must(await need().auth.signInWithPassword({ email, password })); },
    async signOut() { const { error } = await need().auth.signOut({ scope: 'local' }); if (error) console.error('Supabase:', error); setUser(null); },
    async resend(email) { must(await need().auth.resend({ type: 'signup', email, options: { emailRedirectTo: back } })); },
    async sendReset(email) { must(await need().auth.resetPasswordForEmail(email, { redirectTo: back })); },
    async setPassword(password) { must(await need().auth.updateUser({ password })); await db.auth.signOut({ scope: 'others' }).catch(() => {}); },
    async getProfile() { const row = must(await need().from('profiles').select(PROFILE.join()).eq('id', me.id).maybeSingle()); return row ? pick(row) : pick({ name: me.name }); },
    async saveProfile(p) { must(await need().from('profiles').upsert({ id: me.id, ...pick(p), updated_at: new Date().toISOString() })); },
    async listOrders() { return must(await need().from('orders').select('id,placed_at,items,ship_to,total,status').order('placed_at', { ascending: false }).limit(100)).map(o => ({ ...o, total: Number(o.total) })); },
    async addOrder(o) { must(await need().from('orders').upsert({ user_id: me.id, id: o.id, items: o.items, ship_to: o.ship_to, total: o.total, status: o.status }, { onConflict: 'user_id,id', ignoreDuplicates: true })); },
  };
}

/* ---------- demo: this browser only ---------- */
function demoBackend() {
  const USERS = 'cerulix.demo.accounts', SESSION = 'cerulix.demo.session'; let asked = null;
  const read = () => { try { const v = JSON.parse(localStorage.getItem(USERS)); return Array.isArray(v) ? v : []; } catch { return []; } };
  const write = list => { try { localStorage.setItem(USERS, JSON.stringify(list)); } catch { throw new AuthError('This browser is blocking storage, so the demo cannot keep an account.'); } };
  const find = email => read().find(a => a.email === email.toLowerCase());
  const change = fn => { const list = read(), a = list.find(x => x.id === me?.id); if (!a) throw new AuthError('Sign in again to do that.'); fn(a); write(list); };
  const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
  const hash = async (password, salt) => {   // never store what was typed, even in a demo
    if (!crypto.subtle) throw new AuthError('The demo needs https:// or localhost.');
    const text = new TextEncoder(), key = await crypto.subtle.importKey('raw', text.encode(password), 'PBKDF2', false, ['deriveBits']);
    return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: text.encode(salt), iterations: 210000 }, key, 256));
  };
  const enter = a => { try { localStorage.setItem(SESSION, a.id); } catch { /* stays signed in until reload */ } setUser({ id: a.id, email: a.email }); };
  return {
    async start() { let id = null; try { id = localStorage.getItem(SESSION); } catch { /* storage off */ } const a = id && read().find(x => x.id === id); if (a) setUser({ id: a.id, email: a.email }); },
    async signUp({ name, email, password }) {
      if (find(email)) throw new AuthError(MESSAGES.user_already_exists);
      const salt = hex(crypto.getRandomValues(new Uint8Array(16))), a = { id: hex(crypto.getRandomValues(new Uint8Array(8))), email: email.toLowerCase(), salt, hash: await hash(password, salt), profile: pick({ name }), orders: [] };
      write([...read(), a]); enter(a); return 'in';
    },
    async signIn({ email, password }) { const a = find(email); if (!a || await hash(password, a.salt) !== a.hash) throw new AuthError(MESSAGES.invalid_credentials); enter(a); },
    async signOut() { try { localStorage.removeItem(SESSION); } catch { /* storage off */ } setUser(null); },
    async resend() {},
    async sendReset(email) { asked = find(email); if (!asked) throw new AuthError('There is no demo account with that email in this browser.'); },
    followDemoLink() { if (asked) { enter(asked); tell('recovery'); } },
    async setPassword(password) { const salt = hex(crypto.getRandomValues(new Uint8Array(16))), h = await hash(password, salt); change(a => { a.salt = salt; a.hash = h; }); },
    async getProfile() { return pick(read().find(a => a.id === me?.id)?.profile); },
    async saveProfile(p) { change(a => { a.profile = pick(p); }); },
    async listOrders() { return read().find(a => a.id === me?.id)?.orders ?? []; },
    async addOrder(o) { change(a => { if (!a.orders.some(x => x.id === o.id)) a.orders.unshift({ ...o, placed_at: new Date().toISOString() }); }); },
  };
}

const backend = mode === 'supabase' ? supabaseBackend() : mode === 'demo' ? demoBackend() : { start: async () => {} };
export const { signUp, signIn, signOut, resend, sendReset, followDemoLink, setPassword, getProfile, saveProfile, listOrders, addOrder } = backend;
let started; export const start = () => started ??= backend.start().catch(err => console.error('Accounts did not start:', err));
