// Sends the welcome email through Resend. Called by the database when a customer confirms their address.
// Secrets, set in Supabase under Edge Functions > Secrets:
//   RESEND_API_KEY  required
//   WELCOME_FROM    for example  CerulixLabs <hello@cerulixlabs.com>  (the domain must be verified in Resend)
//   SITE_URL        the store's address, ending in /
const env = (k: string) => Deno.env.get(k) ?? "";
const reply = (status: number, message: string) => Response.json({ message }, { status });
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const rpc = (name: string, token: string) =>
  fetch(`${env("SUPABASE_URL")}/rest/v1/rpc/${name}`, {
    method: "POST",
    headers: {
      apikey: env("SUPABASE_SERVICE_ROLE_KEY"),
      Authorization: `Bearer ${env("SUPABASE_SERVICE_ROLE_KEY")}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ p_token: token }),
  });

function email(name: string) {
  const site = env("SITE_URL") || "https://kalerat12-pixel.github.io/cerulixlabs/";
  const first = name.trim().split(/\s+/)[0].slice(0, 40), hi = first ? `Hi ${first},` : "Hi,";
  const text = `${hi}

Thank you for signing up, and welcome to the team! Your CerulixLabs account is ready.

You can now save your shipping address, check out faster and see your past orders.

My account: ${site}#account

If you did not create this account, you can ignore this email.

CerulixLabs`;
  const html = `<!doctype html><html lang="en"><body style="margin:0;background:#f6f5f2;color:#26221f;font:16px/1.55 Helvetica,Arial,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border:1px solid #e2ded7;border-radius:18px"><tr><td style="padding:32px 28px">
<p style="margin:0 0 24px;font:italic 26px Georgia,serif;color:#1d4a4e">CerulixLabs</p>
<h1 style="margin:0 0 16px;font-size:26px;line-height:1.2">Welcome to the team</h1>
<p style="margin:0 0 14px">${esc(hi)}</p>
<p style="margin:0 0 14px">Thank you for signing up. Your account is ready.</p>
<p style="margin:0 0 24px">You can now save your shipping address, check out faster and see your past orders.</p>
<p style="margin:0 0 28px"><a href="${esc(site)}#account" style="display:inline-block;background:#26221f;color:#ffffff;text-decoration:none;font-weight:bold;padding:14px 24px;border-radius:12px">Go to my account</a></p>
<p style="margin:0;font-size:13px;color:#6b645d">If you did not create this account, you can ignore this email.</p>
</td></tr></table></td></tr></table></body></html>`;
  return { subject: "Welcome to CerulixLabs. Your account is ready", text, html };
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return reply(405, "POST only");
  const { token } = await req.json().catch(() => ({}));
  if (typeof token !== "string" || !/^[0-9a-f-]{36}$/.test(token)) return reply(400, "Bad request");
  if (!env("RESEND_API_KEY")) return reply(503, "RESEND_API_KEY is not set");

  const claim = await rpc("claim_welcome_email", token);
  if (!claim.ok) { console.error("claim failed", claim.status, await claim.text()); return reply(500, "Could not look up the customer"); }
  const [to] = await claim.json();
  if (!to) return reply(404, "Nothing to send");   // unknown token, or already sent

  const sent = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${env("RESEND_API_KEY")}`, "Content-Type": "application/json", "Idempotency-Key": `welcome-${token}` },
    // Resend's own test sender delivers only to the email on your Resend account, until WELCOME_FROM is set.
    body: JSON.stringify({ from: env("WELCOME_FROM") || "CerulixLabs <onboarding@resend.dev>", to: [to.email], ...email(to.name) }),
  }).catch((e) => { console.error("Resend unreachable", e); return null; });
  if (!sent?.ok) {
    if (sent) console.error("Resend said", sent.status, await sent.text());
    await rpc("release_welcome_email", token);
    return reply(502, "The email was not accepted");
  }
  return reply(200, "Sent");
});
