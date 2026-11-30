// POST/GET /api/hit?v=ENS-B: count a page view (sent by /imoveis/ on load with navigator.sendBeacon).
// v = the video or building code from the visitor's link (?v=), or PAGE when they came without one.
const { lookup, count, isBot } = require("./_lib");

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  const raw = String((req.query && req.query.v) || "").toUpperCase();
  if (!isBot(req)) {
    try {
      const hit = raw === "PAGE" ? { b: { code: null }, code: "PAGE" } : await lookup(raw);
      if (hit) await count("view", hit.b.code, hit.code);
    } catch (e) { console.error("count failed:", e.message); }
  }
  res.statusCode = 204;
  res.end();
};
