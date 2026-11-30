// GET /api/stats (header "x-stats-key: <STATS_KEY>"): visits and clicks, for /imoveis/painel/.
// Same response shape as before: totals, per code and per building, and the last 60 days.
const crypto = require("crypto");
const { rest } = require("./_lib");

const same = (a, b) => {
  const x = Buffer.from(String(a)), y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Robots-Tag", "noindex");
  const key = process.env.STATS_KEY;
  const given = (req.headers && req.headers["x-stats-key"]) || "";
  if (!key || !same(given, key)) {
    res.statusCode = 401;
    return res.json({ error: "unauthorized" });
  }
  try {
    const [rows, buildings] = await Promise.all([
      rest("real_event_daily?select=day,kind,code,building_code,n&order=day.asc", { ms: 6000 }),
      rest("real_buildings?select=code,name,city,published,real_videos(code,title,status)&order=published_at.desc.nullslast", { ms: 6000 }),
    ]);
    const total = {}, click = { code: {}, building: {} }, view = { code: {}, building: {} }, days = {};
    for (const r of rows || []) {
      total[r.kind] = (total[r.kind] || 0) + r.n;
      const t = r.kind === "click" ? click : view;
      t.code[r.code] = (t.code[r.code] || 0) + r.n;
      const bc = r.building_code || "PAGE";
      t.building[bc] = (t.building[bc] || 0) + r.n;
      (days[r.day] ||= {})[`${r.kind}:${r.code}`] = ((days[r.day] || {})[`${r.kind}:${r.code}`] || 0) + r.n;
    }
    const last = Object.keys(days).sort().slice(-60);
    res.statusCode = 200;
    res.json({
      buildings: (buildings || []).map((b) => ({ code: b.code, name: b.name, city: b.city, published: b.published, videos: (b.real_videos || []).map((v) => ({ code: v.code, title: v.title, status: v.status })) })),
      total, click, view,
      days: last.map((d) => ({ day: d, counts: days[d] })),
    });
  } catch (e) {
    res.statusCode = 503;
    res.json({ error: e.message });
  }
};
