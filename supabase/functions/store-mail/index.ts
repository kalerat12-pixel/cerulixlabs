// Emails the store's contact forms, wholesale forms and orders to the store's own inbox, through Resend.
// It never emails anyone else. Limits are in supabase/store-mail.sql.
// Secrets, set in Supabase under Edge Functions > Secrets:
//   RESEND_API_KEY  required
//   STORE_COPY_TO   optional, other addresses that should get a copy, separated by commas
const INBOX = "hello@cerulixlabs.com";
const ORIGINS = ["https://cerulixlabs.com", "https://www.cerulixlabs.com"];
const env = (k: string) => Deno.env.get(k) ?? "";
const EMAIL = /^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;"]{2,}$/;
const line = (v: unknown, max = 200) => typeof v === "string" ? v.replace(/[\r\n\t]+/g, " ").trim().slice(0, max) : "";
const block = (v: unknown, max: number) => typeof v === "string" ? v.trim().slice(0, max) : "";
const sha = async (s: string) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, "0")).join("");

function compose(d: Record<string, unknown>) {
  if (d.form === "contact" || d.form === "wholesale") {
    const name = line(d.name), email = line(d.email), message = block(d.message, 3000);
    if (!name || !EMAIL.test(email) || !message) return null;
    const extra = d.form === "wholesale" ? ["Business", line(d.business)] : ["Order number", line(d.order)];
    return {
      kind: "form", email, subject: `${d.form === "wholesale" ? "Wholesale" : "Contact"} form: ${name}`,
      text: [`Name: ${name}`, `Email: ${email}`, ...(extra[1] ? [`${extra[0]}: ${extra[1]}`] : []), "", message].join("\n"),
    };
  }
  const id = line(d.id, 40), c = (d.customer ?? {}) as Record<string, unknown>, email = line(c.email), text = block(d.text, 8000);
  if (!/^CX-[0-9A-F]{10}$/.test(id) || !EMAIL.test(email) || !text || typeof d.total !== "number") return null;
  return {
    kind: "order", email, subject: `New order ${id}: $${d.total.toFixed(2)}, ${line(c.name, 80)}`,
    text: `${text}\n\nThis order was sent before payment. Check that it was paid, and that the amount matches, before you ship.`,
  };
}

Deno.serve(async (req) => {
  const origin = req.headers.get("origin") ?? "", known = ORIGINS.includes(origin);
  const headers: Record<string, string> = { Vary: "Origin", ...(known && { "Access-Control-Allow-Origin": origin, "Access-Control-Allow-Headers": "content-type, accept", "Access-Control-Allow-Methods": "POST" }) };
  const reply = (status: number, message: string) => Response.json({ message }, { status, headers });
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers });
  if (req.method !== "POST") return reply(405, "POST only");
  if (!known) return reply(403, "Not allowed from here");

  const raw = await req.text();
  if (raw.length > 30000) return reply(413, "Too long");
  let data; try { data = JSON.parse(raw); } catch { /* handled below */ }
  const mail = data && typeof data === "object" ? compose(data) : null;
  if (!mail) return reply(400, "Some details are missing");
  if (!env("RESEND_API_KEY")) return reply(503, "RESEND_API_KEY is not set");

  const key = env("SUPABASE_SERVICE_ROLE_KEY"), from = req.headers.get("cf-connecting-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "";
  const ok = await fetch(`${env("SUPABASE_URL")}/rest/v1/rpc/allow_store_mail`, {
    method: "POST", headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ p_kind: mail.kind, p_sender: (await sha(key + from)).slice(0, 32) }),
  });
  if (!ok.ok) { console.error("limit check failed", ok.status, await ok.text()); return reply(500, "Could not send"); }
  if (await ok.json() !== true) return reply(429, "Too many messages");

  const copies = env("STORE_COPY_TO").split(",").map((s) => s.trim()).filter((s) => EMAIL.test(s));
  const sent = await fetch("https://api.resend.com/emails", {
    method: "POST",
    // The same message sent twice within a day arrives once.
    headers: { Authorization: `Bearer ${env("RESEND_API_KEY")}`, "Content-Type": "application/json", "Idempotency-Key": `store-${await sha(mail.subject + mail.email + mail.text.replace(/^Placed .*$/m, ""))}` },
    body: JSON.stringify({ from: "CerulixLabs store <store@cerulixlabs.com>", to: [INBOX, ...copies], reply_to: mail.email, subject: mail.subject, text: mail.text }),
  }).catch((e) => { console.error("Resend unreachable", e); return null; });
  // 409: the same order again with only its time changed. The first email already has it.
  if (!sent?.ok && sent?.status !== 409) { if (sent) console.error("Resend said", sent.status, await sent.text()); return reply(502, "The email was not accepted"); }
  return reply(200, "Sent");
});
