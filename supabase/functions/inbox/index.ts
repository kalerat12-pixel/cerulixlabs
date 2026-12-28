// Resend calls this when an email arrives at the store's inbox, or a reply is sent from it, so the owner's dashboard can
// list what is unanswered. It gets the sender and subject only, never the text of the email. Every call must carry
// Resend's signature, made with RESEND_WEBHOOK_SECRET. Webhook events to choose: inbox.email.received, inbox.email.sent.
const INBOX = "hello@cerulixlabs.com", STORE = "store@cerulixlabs.com";
const env = (k: string) => Deno.env.get(k) ?? "";
const EMAIL = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/;
const done = (status: number) => new Response(null, { status });
/* "Name <a@b.com>" or "a@b.com" */
function person(v: unknown) {
  const s = (Array.isArray(v) ? v[0] : v), text = typeof s === "string" ? s.slice(0, 400) : "", m = text.match(/^(.*?)<([^<>]+)>\s*$/);
  const email = (m ? m[2] : text).trim().toLowerCase();
  return { name: m ? m[1].replace(/"/g, "").trim() : "", email: EMAIL.test(email) ? email : "" };
}
async function signed(req: Request, raw: string) {
  const id = req.headers.get("svix-id") ?? "", at = req.headers.get("svix-timestamp") ?? "", secret = env("RESEND_WEBHOOK_SECRET").trim().replace(/^whsec_/, "");
  if (!id || !secret || !(Math.abs(Date.now() / 1000 - Number(at)) < 300)) return false;
  const key = await crypto.subtle.importKey("raw", Uint8Array.from(atob(secret), (c) => c.charCodeAt(0)), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
  for (const part of (req.headers.get("svix-signature") ?? "").split(" ").slice(0, 5)) {
    const [version, sig] = part.split(",");
    try { if (version === "v1" && await crypto.subtle.verify("HMAC", key, Uint8Array.from(atob(sig), (c) => c.charCodeAt(0)), new TextEncoder().encode(`${id}.${at}.${raw}`))) return true; } catch { /* not base64 */ }
  }
  return false;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return done(405);
  const raw = await req.text();
  if (raw.length > 500000) return done(413);
  let ok = false; try { ok = await signed(req, raw); } catch (e) { console.error("signature check failed", (e as Error).name); }
  if (!ok) return done(401);
  let d; try { d = JSON.parse(raw); } catch { return done(400); }
  const sent = d?.type === "inbox.email.sent", mail = d?.data?.email ?? d?.data;
  if ((!sent && d?.type !== "inbox.email.received") || !mail || typeof mail !== "object") return done(200);

  const list = (v: unknown) => (Array.isArray(v) ? v : [v]).map((x) => person(x).email).filter(Boolean).slice(0, 50), from = person(mail.from), to = list(mail.to), all = [...to, ...list(mail.cc), ...list(mail.bcc)];
  // Other inboxes on the account are none of this store's business. Mail from store@ is a form or an order, saved already.
  if (sent ? from.email !== INBOX : from.email === STORE || from.email === INBOX || !all.includes(INBOX)) return done(200);
  const at = Date.parse(mail.received_at ?? d.created_at ?? ""), key = env("SUPABASE_SERVICE_ROLE_KEY");
  const r = await fetch(`${env("SUPABASE_URL")}/rest/v1/rpc/inbox_event`, {
    method: "POST", headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ p_sent: sent, p_id: String(mail.id ?? d.data.email_id ?? req.headers.get("svix-id")).slice(0, 100), p_name: from.name, p_email: from.email, p_to: all, p_about: typeof mail.subject === "string" ? mail.subject.slice(0, 300) : "", p_at: new Date(at || Date.now()).toISOString() }),
  }).catch(() => null);
  if (!r?.ok) { console.error("not saved", r?.status ?? "database unreachable"); return done(500); }   // Resend tries again later
  return done(200);
});
