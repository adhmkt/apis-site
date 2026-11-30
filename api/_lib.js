// ReelState click counter and redirect: shared helpers for /api/r, /api/hit and /api/stats.
// Data: Supabase (tables real_buildings, real_videos, real_events; view real_event_daily), via the REST API
// with the service-role key (server-side only). Env vars on Vercel: NEXT_PUBLIC_SUPABASE_URL (or SUPABASE_URL),
// SUPABASE_SERVICE_ROLE_KEY, STATS_KEY. Privacy: only counters per code and day; no IP, no user agent.

const BOT = /bot|crawl|spider|preview|facebookexternalhit|whatsapp|telegram|slack|discord|skype|curl|wget|python|headless/i;
const CODE = /^[A-Z]{3}(-[A-Z])?$/;

function cfg() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("supabase not configured");
  return { url: url.replace(/\/$/, ""), key };
}

/** Supabase REST call; gives up after `ms` so a slow store never blocks a visitor for long. */
async function rest(path, { method = "GET", body, ms = 2500 } = {}) {
  const { url, key } = cfg();
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(`${url}/rest/v1/${path}`, {
      method,
      headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json", Prefer: "return=minimal" },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: ctl.signal,
    });
    if (!r.ok) throw new Error(`supabase ${r.status}`);
    const t = await r.text();
    return t ? JSON.parse(t) : null;
  } finally {
    clearTimeout(timer);
  }
}

/** Building (published only) for a building or video code. Returns { b, code } or null.
 *  A video code that isn't posted falls back to its building's code. */
async function lookup(raw) {
  const ref = String(raw || "").toUpperCase().trim();
  if (!CODE.test(ref)) return null;
  const bcode = ref.slice(0, 3);
  const rows = await rest(`real_buildings?code=eq.${bcode}&published=eq.true&select=code,name,neighbourhood,city,contact_whatsapp,real_videos(code,status)`);
  const b = rows && rows[0];
  if (!b || !b.contact_whatsapp) return null;
  const video = ref.length > 3 && (b.real_videos || []).find((v) => v.code === ref && v.status === "posted");
  return { b, code: video ? ref : bcode };
}

/** WhatsApp link to the advertiser, with a message that says the lead came from ReelState. */
function whatsappUrl(b, code) {
  const msg = `Oi! Vi o ${b.name} (${b.neighbourhood}, ${b.city}) num vídeo da ReelState e gostaria de mais informações. Ref: ${code}`;
  return `https://wa.me/${String(b.contact_whatsapp).replace(/\D/g, "")}?text=${encodeURIComponent(msg)}`;
}

/** Count one event: kind "click" or "view"; code is a video or building code, or "PAGE". */
function count(kind, building, code) {
  return rest("real_events", { method: "POST", body: [{ kind, code, building_code: building || null }], ms: 1500 });
}

const isBot = (req) => BOT.test(String((req.headers && req.headers["user-agent"]) || ""));

module.exports = { lookup, whatsappUrl, count, rest, isBot };
