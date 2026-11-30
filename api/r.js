// GET /api/r?v=ENS-B (or ?v=ENS): count the click, then send the visitor to the advertiser's WhatsApp.
// The destination comes from Supabase (published buildings only), never from the link (no open redirect).
// If the store is down or the building isn't published, the visitor goes back to /imoveis/.
const { lookup, whatsappUrl, count, isBot } = require("./_lib");

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Robots-Tag", "noindex");
  let hit = null;
  try { hit = await lookup(req.query && req.query.v); } catch (e) { console.error("lookup failed:", e.message); }
  if (!hit) {
    res.statusCode = 302;
    res.setHeader("Location", "/imoveis/");
    return res.end();
  }
  if (!isBot(req)) {
    try { await count("click", hit.b.code, hit.code); } catch (e) { console.error("count failed:", e.message); }
  }
  res.statusCode = 302;
  res.setHeader("Location", whatsappUrl(hit.b, hit.code));
  res.end();
};
