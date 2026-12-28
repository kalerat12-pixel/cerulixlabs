// Emails the store's contact forms, wholesale forms and orders to the store's own inbox, through Resend.
// It never emails anyone else. Every order, guests included, is first saved to the database for the owner's dashboard
// (private.store_orders). Limits are in supabase/store-mail.sql.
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

const ADDRESS = ["name", "email", "phone", "address1", "address2", "city", "state", "zip", "country"];
const count = (v: unknown) => typeof v === "number" && Number.isFinite(v) && v >= 0 && v < 1e6 ? v : 0;
/* Only the fields the checkout sends, so nothing else ends up in the database. */
function orderRow(d: Record<string, unknown>, id: string, c: Record<string, unknown>) {
  const items = (Array.isArray(d.items) ? d.items : []).filter((i) => i && typeof i === "object").slice(0, 50).map((i) => ({
    slug: line(i.slug, 60), name: line(i.name), size: line(i.size, 40), unitPrice: count(i.unitPrice), quantity: count(i.quantity), freeQuantity: count(i.freeQuantity),
    lineTotal: i.slug ? count(i.lineTotal) : 0 - count(-i.lineTotal),   // a line without a slug is a discount, so it is below zero
  }));
  return { p_id: id, p_customer: Object.fromEntries(ADDRESS.map((k) => [k, line(c[k])])), p_items: items, p_total: d.total };
}

function compose(d: Record<string, unknown>) {
  if (d.form === "contact" || d.form === "wholesale") {
    const name = line(d.name), email = line(d.email), message = block(d.message, 3000);
    if (!name || !EMAIL.test(email) || !message) return null;
    const extra = d.form === "wholesale" ? ["Business", line(d.business)] : ["Order number", line(d.order)];
    return {
      kind: "form", email, message: { p_kind: d.form, p_name: name, p_email: email, p_about: extra[1], p_body: message }, subject: `${d.form === "wholesale" ? "Wholesale" : "Contact"} form: ${name}`,
      text: [`Name: ${name}`, `Email: ${email}`, ...(extra[1] ? [`${extra[0]}: ${extra[1]}`] : []), "", message].join("\n"),
    };
  }
  const id = line(d.id, 40), c = (d.customer ?? {}) as Record<string, unknown>, email = line(c.email), text = block(d.text, 8000);
  if (!/^CX-[0-9A-F]{10}$/.test(id) || !EMAIL.test(email) || !text || typeof d.total !== "number" || !(d.total >= 0 && d.total < 1e7)) return null;
  return {
    kind: "order", email, order: orderRow(d, id, c), subject: `New order ${id}: $${d.total.toFixed(2)}, ${line(c.name, 80)}`,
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

  const key = env("SUPABASE_SERVICE_ROLE_KEY"), from = req.headers.get("cf-connecting-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "";
  const db = async (name: string, args: unknown) => {
    const r = await fetch(`${env("SUPABASE_URL")}/rest/v1/rpc/${name}`, {
      method: "POST", headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" }, body: JSON.stringify(args),
    });
    const text = await r.text();
    if (!r.ok) throw new Error(`${name}: ${r.status} ${text.match(/"code":\s*"(\w+)"/)?.[1] ?? ""}`);   // the full message could hold a customer's details
    return text ? JSON.parse(text) : null;
  };
  const p_sender = (await sha(key + from)).slice(0, 32), allowed = (p_kind: string) => db("allow_store_mail", { p_kind, p_sender });

  // Save the order before emailing it. Once it is saved, a problem with the email does not stop the customer.
  let saved = false;
  if (mail.order) {
    try { if (await allowed("save") === true) { await db("save_store_order", mail.order); saved = true; } } catch (e) { console.error("order not saved", e); }
  }
  const failed = (status: number, message: string) => saved ? reply(200, "Saved") : reply(status, message);
  if (!env("RESEND_API_KEY")) return failed(503, "RESEND_API_KEY is not set");
  try { if (await allowed(mail.kind) !== true) return failed(429, "Too many messages"); }
  catch (e) { console.error("limit check failed", e); return failed(500, "Could not send"); }
  // Messages from the forms are saved for the owner's dashboard. Once saved, a problem with the email does not matter either.
  if (mail.message) {
    try { await db("save_message", mail.message); saved = true; } catch (e) { console.error("message not saved", e); }
  }

  const copies = env("STORE_COPY_TO").split(",").map((s) => s.trim()).filter((s) => EMAIL.test(s));
  const sent = await fetch("https://api.resend.com/emails", {
    method: "POST",
    // The same message sent twice within a day arrives once.
    headers: { Authorization: `Bearer ${env("RESEND_API_KEY")}`, "Content-Type": "application/json", "Idempotency-Key": `store-${await sha(mail.subject + mail.email + mail.text.replace(/^Placed .*$/m, ""))}` },
    body: JSON.stringify({ from: "CerulixLabs store <store@cerulixlabs.com>", to: [INBOX, ...copies], reply_to: mail.email, subject: mail.subject, text: mail.text }),
  }).catch((e) => { console.error("Resend unreachable", e); return null; });
  // 409: the same order again with only its time changed. The first email already has it.
  if (!sent?.ok && sent?.status !== 409) { if (sent) console.error("Resend said", sent.status, await sent.text()); return failed(502, "The email was not accepted"); }
  if (saved && mail.order) await db("mark_store_order_emailed", { p_id: mail.order.p_id }).catch((e) => console.error("order not marked as emailed", e));
  return reply(200, "Sent");
});
