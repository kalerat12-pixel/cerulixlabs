// Counts visits to the store for the owner's dashboard, without cookies. The network address is scrambled here and
// again with a salt that changes every day in the database (count_visit). It is never stored or logged by this code.
const ORIGINS = ["https://cerulixlabs.com", "https://www.cerulixlabs.com"];
const BOTS = /(?<!cu)bot|crawl|spider|slurp|headless|lighthouse|preview|facebookexternalhit|embedly|monitor|curl|wget|python|axios|node|^$/i;
const env = (k: string) => Deno.env.get(k) ?? "";
const sha = async (s: string) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, "0")).join("");
const word = (v: unknown) => typeof v === "string" ? v.slice(0, 80) : "";

Deno.serve(async (req) => {
  const origin = req.headers.get("origin") ?? "", known = ORIGINS.includes(origin);
  const headers: Record<string, string> = { Vary: "Origin", ...(known && { "Access-Control-Allow-Origin": origin, "Access-Control-Allow-Headers": "content-type", "Access-Control-Allow-Methods": "POST" }) };
  const done = (status: number) => new Response(null, { status, headers });
  if (req.method === "OPTIONS") return done(204);
  if (req.method !== "POST") return done(405);
  if (!known) return done(403);
  const agent = req.headers.get("user-agent") ?? "";
  if (BOTS.test(agent) || req.headers.get("sec-gpc") === "1") return done(204);

  const raw = await req.text();
  if (raw.length > 1000) return done(413);
  let d; try { d = JSON.parse(raw); } catch { return done(400); }
  if (!d || typeof d !== "object" || !/^\+?[a-z0-9-]{1,60}$/.test(word(d.page))) return done(400);

  const key = env("SUPABASE_SERVICE_ROLE_KEY"), from = req.headers.get("cf-connecting-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "";
  const r = await fetch(`${env("SUPABASE_URL")}/rest/v1/rpc/count_visit`, {
    method: "POST", headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ p_net: await sha(key + from), p_agent: agent.slice(0, 300), p_page: d.page, p_source: word(d.source).toLowerCase().replace(/^www\./, "").replace(/[^a-z0-9.-]+/g, "-").replace(/^[.-]+/, "") }),
  }).catch((e) => { console.error("database unreachable", e); return null; });
  if (!r?.ok) { if (r) console.error("not counted", r.status, await r.text()); return done(500); }
  return done(204);
});
