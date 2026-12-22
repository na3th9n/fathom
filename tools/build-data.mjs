// Builds public/data/*.json from Natural Earth GeoJSON in tools/src and resolves decks.
//   node tools/build-data.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { DECKS, GROUPS } from "./decks.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const out = path.join(here, "..", "public", "data");
fs.mkdirSync(out, { recursive: true });
const load = (f) => JSON.parse(fs.readFileSync(path.join(here, "src", f + ".geojson"), "utf8"));
const norm = (n) => (n || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[’‘`]/g, "'").replace(/\s+/g, " ").trim();
const slug = (n) => norm(n).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const rnd = (x, d) => { const p = 10 ** d; return Math.round(x * p) / p; };

function dp(pts, tol) {
  if (pts.length < 3 || tol === 0) return pts;
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
  const st = [[0, pts.length - 1]], t2 = tol * tol;
  while (st.length) {
    const [a, b] = st.pop(); let max = 0, idx = -1;
    const [ax, ay] = pts[a], [bx, by] = pts[b], dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
    for (let i = a + 1; i < b; i++) {
      const [px, py] = pts[i];
      const t = l2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2)) : 0;
      const d2 = (px - ax - t * dx) ** 2 + (py - ay - t * dy) ** 2;
      if (d2 > max) { max = d2; idx = i; }
    }
    if (max > t2) { keep[idx] = 1; st.push([a, idx], [idx, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}
const simpLine = (l, tol, d) => dp(l, tol).map(([x, y]) => [rnd(x, d), rnd(y, d)]);
const simpRing = (r, tol, d) => { const s = simpLine(r, r.length <= 12 ? 0 : tol, d); return s.length >= 4 ? s : null; };
function simpPoly(poly, tol, d) {
  const o = poly[0] && simpRing(poly[0], tol, d); if (!o) return null;
  return [o, ...poly.slice(1).map((r) => simpRing(r, tol, d)).filter(Boolean)];
}
const polysOf = (g) => (g.type === "Polygon" ? [g.coordinates] : g.type === "MultiPolygon" ? g.coordinates : []);
const linesOf = (g) => (g.type === "LineString" ? [g.coordinates] : g.type === "MultiLineString" ? g.coordinates : []);
function ringArea(r) { let a = 0; for (let i = 0; i < r.length - 1; i++) a += ((r[i + 1][0] - r[i][0]) * Math.PI / 180) * (2 + Math.sin(r[i][1] * Math.PI / 180) + Math.sin(r[i + 1][1] * Math.PI / 180)); return Math.abs(a * 6371 * 6371 / 2); }
const polysArea = (polys) => polys.reduce((s, p) => s + ringArea(p[0]) - p.slice(1).reduce((q, h) => q + ringArea(h), 0), 0);
function bboxOf(coords) { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; const walk = (c) => { if (typeof c[0] === "number") { x0 = Math.min(x0, c[0]); x1 = Math.max(x1, c[0]); y0 = Math.min(y0, c[1]); y1 = Math.max(y1, c[1]); } else c.forEach(walk); }; walk(coords); return [x0, y0, x1, y1]; }

/* ── land & borders ── */
const landFeatures = load("ne_10m_land").features.flatMap((f) => polysOf(f.geometry).map((p) => simpPoly(p, 0.008, 3)).filter(Boolean));
// drop specks smaller than ~2 km² to keep the file lean
const land = landFeatures.filter((p) => ringArea(p[0]) > 3 || p[0].length > 30);
fs.writeFileSync(path.join(out, "land.json"), JSON.stringify({ type: "Feature", properties: {}, geometry: { type: "MultiPolygon", coordinates: land } }));

const borders = [];
for (const f of load("ne_10m_admin_0_boundary_lines_land").features) for (const l of linesOf(f.geometry)) { const s = simpLine(l, 0.01, 3); if (s.length > 1) borders.push(s); }
fs.writeFileSync(path.join(out, "borders.json"), JSON.stringify({ type: "Feature", properties: {}, geometry: { type: "MultiLineString", coordinates: borders } }));

/* ── water: group same-named parts that sit near each other ── */
function cluster(items, pad) {
  const parent = items.map((_, i) => i);
  const find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) {
    const a = items[i].b, b = items[j].b;
    if (a[0] - pad <= b[2] && b[0] - pad <= a[2] && a[1] - pad <= b[3] && b[1] - pad <= a[3]) parent[find(i)] = find(j);
  }
  const groups = new Map();
  items.forEach((it, i) => { const r = find(i); if (!groups.has(r)) groups.set(r, []); groups.get(r).push(it); });
  return [...groups.values()];
}

const parts = []; // {name, kind, geom: 'poly'|'line', coords, b, area}
for (const f of load("ne_10m_lakes").features) {
  const name = f.properties.name; if (!name) continue;
  const polys = polysOf(f.geometry).map((p) => simpPoly(p, 0.004, 3)).filter(Boolean); if (!polys.length) continue;
  const kind = f.properties.featurecla === "Reservoir" ? "reservoir" : "lake";
  parts.push({ name, kind, geom: "poly", coords: polys, b: bboxOf(polys), area: polysArea(polys) });
}
for (const f of load("ne_10m_geography_marine_polys").features) {
  const p = f.properties; if (!p.name || p.featurecla === "generic") continue;
  if (p.featurecla === "ocean") continue; // replaced by the tiling below
  const polys = polysOf(f.geometry).map((q) => simpPoly(q, 0.01, 2)).filter(Boolean); if (!polys.length) continue;
  const name = p.name === p.name.toUpperCase() && p.name.length > 3 ? p.name.replace(/\w\S*/g, (w) => w[0] + w.slice(1).toLowerCase()) : p.name;
  parts.push({ name, kind: p.featurecla, geom: "poly", coords: polys, b: bboxOf(polys), area: polysArea(polys) });
}
// The five oceans as a tiling of the globe. Smaller named seas always win a click, and land hides the overlap.
const ring = (pts) => [[...pts, pts[0]]];
const OCEANS = {
  "Arctic Ocean": [ring([[-180, 66], [180, 66], [180, 85], [-180, 85]])],
  "Southern Ocean": [ring([[-180, -85], [180, -85], [180, -60], [-180, -60]])],
  "Atlantic Ocean": [ring([[20, 66], [20, -60], [-67, -60], [-67, -56], [-77, 8], [-83, 9], [-83, 15], [-90, 18], [-98, 20], [-98, 66]])],
  "Indian Ocean": [ring([[20, -60], [147, -60], [147, -12], [120, -12], [105, -6], [100, 6], [97, 25], [20, 25]])],
  "Pacific Ocean": [ring([[147, -60], [180, -60], [180, 66], [100, 66], [100, 6], [105, -6], [120, -12], [147, -12]]),
                    ring([[-180, -60], [-67, -60], [-67, -56], [-77, 8], [-83, 9], [-83, 15], [-90, 18], [-98, 20], [-98, 66], [-180, 66]])],
};
for (const [name, polys] of Object.entries(OCEANS)) parts.push({ name, kind: "ocean", geom: "poly", coords: polys, b: bboxOf(polys), area: polysArea(polys) });

for (const f of load("ne_10m_rivers_lake_centerlines").features) {
  const name = f.properties.name; if (!name || f.properties.featurecla === "Lake Centerline") continue;
  const lines = linesOf(f.geometry).map((l) => simpLine(l, 0.004, 3)).filter((l) => l.length > 1); if (!lines.length) continue;
  parts.push({ name, kind: "river", geom: "line", coords: lines, b: bboxOf(lines), area: 0, rank: f.properties.scalerank });
}

// 50m fallbacks for names the 10m files lack
{
  const have = new Set(parts.map((p) => norm(p.name) + "|" + (p.geom === "line" ? "river" : "x")));
  const haveLake = new Set(parts.filter((p) => p.geom === "poly").map((p) => norm(p.name)));
  for (const f of load("ne_50m_lakes").features) {
    const name = f.properties.name; if (!name || haveLake.has(norm(name))) continue;
    const polys = polysOf(f.geometry).map((p) => simpPoly(p, 0.004, 3)).filter(Boolean); if (!polys.length) continue;
    parts.push({ name, kind: f.properties.featurecla === "Reservoir" ? "reservoir" : "lake", geom: "poly", coords: polys, b: bboxOf(polys), area: polysArea(polys) });
  }
  for (const f of load("ne_50m_rivers_lake_centerlines").features) {
    const name = f.properties.name; if (!name || f.properties.featurecla === "Lake Centerline" || have.has(norm(name) + "|river")) continue;
    const lines = linesOf(f.geometry).map((l) => simpLine(l, 0.004, 3)).filter((l) => l.length > 1); if (!lines.length) continue;
    parts.push({ name, kind: "river", geom: "line", coords: lines, b: bboxOf(lines), area: 0, rank: f.properties.scalerank });
  }
}
const byName = new Map();
for (const p of parts) { const k = norm(p.name) + "|" + p.kind; if (!byName.has(k)) byName.set(k, []); byName.get(k).push(p); }

const features = [], index = new Map(); // norm name -> [{id, b, kind}]
const usedIds = new Set();
for (const [, list] of byName) {
  const groups = cluster(list, list[0].geom === "line" ? 2 : 0.6);
  groups.forEach((g) => {
    const name = g[0].name, kind = g[0].kind;
    let id = slug(name) + (kind === "river" ? "-river" : ""); let n = 2; const base = id;
    while (usedIds.has(id)) id = base + "-" + n++;
    usedIds.add(id);
    const area = g.reduce((s, p) => s + p.area, 0);
    const b = bboxOf(g.map((p) => [[p.b[0], p.b[1]], [p.b[2], p.b[3]]]));
    const geometry = g[0].geom === "poly"
      ? { type: "MultiPolygon", coordinates: g.flatMap((p) => p.coords) }
      : { type: "MultiLineString", coordinates: g.flatMap((p) => p.coords) };
    features.push({ type: "Feature", properties: { id, name: name.replace(/\s+/g, " "), kind, area: Math.round(area), rank: g[0].rank ?? 0 }, geometry });
    const k = norm(name); if (!index.has(k)) index.set(k, []);
    index.get(k).push({ id, b, kind, name });
  });
}
// sort so large seas draw first and small lakes on top
features.sort((a, b) => b.properties.area - a.properties.area);
fs.writeFileSync(path.join(out, "water.json"), JSON.stringify({ type: "FeatureCollection", features }));

/* ── provinces & cities (Japan, China) ── */
const asciiName = (n) => n.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const COUNTRIES = {
  Japan: { code: "jp", title: "Japan", noun: "prefecture", nouns: "Prefectures", bounds: [125, 26, 147, 46], cities: 30, sample: 12, fix: {}, blurb: "All 47, from Hokkaido to Okinawa." },
  China: { code: "cn", title: "China", noun: "province", nouns: "Provinces", bounds: [73, 18, 135.5, 54], cities: 36, sample: 12, fix: { "Inner Mongol": "Inner Mongolia", Xizang: "Tibet" }, blurb: "Provinces, regions and municipalities of China." },
};
const regionFeatures = [], cityFeatures = [], regionDecks = [];
{
  const a1 = load("a1_jpcn").features, places = load("places").features;
  const inRing = (r, x, y) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, yi] = r[i], [xj, yj] = r[j]; if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c; } return c; };
  const inPoly = (p, x, y) => inRing(p[0], x, y) && !p.slice(1).some((h) => inRing(h, x, y));
  for (const [admin, C] of Object.entries(COUNTRIES)) {
    const provs = [];
    for (const f of a1) {
      if (f.properties.admin !== admin || !f.properties.type_en) continue;
      const raw = f.properties.name, name = C.fix[raw] || asciiName(raw);
      const polys = polysOf(f.geometry).map((q) => simpPoly(q, 0.004, 3)).filter(Boolean);
      const id = `${C.code}-${slug(name)}`;
      const area = Math.round(polysArea(polys));
      regionFeatures.push({ type: "Feature", properties: { id, name, kind: "province", country: C.code, area }, geometry: { type: "MultiPolygon", coordinates: polys } });
      provs.push({ id, name, polys, b: bboxOf(polys) });
    }
    provs.sort((a, b) => a.name.localeCompare(b.name));
    const provAt = (x, y) => provs.find((p) => x >= p.b[0] && x <= p.b[2] && y >= p.b[1] && y <= p.b[3] && p.polys.some((q) => inPoly(q, x, y)));
    const places_ = places.filter((f) => f.properties.adm0name === admin).map((f) => ({ f, prov: provAt(f.properties.longitude, f.properties.latitude) })).filter((x) => x.prov);
    const capRank = (c) => (/Admin-1 (region )?capital/.test(c) ? 2 : /Admin-0 capital/.test(c) ? 1 : 0);
    const used = new Set(), cityOf = new Map();
    const addCity = (pl) => {
      const nm = ({ Shenyeng: "Shenyang" })[pl.f.properties.nameascii] || pl.f.properties.nameascii; let id = `${C.code}-city-${slug(nm)}`;
      if (cityOf.has(id)) return cityOf.get(id);
      const c = { id, name: nm, prov: pl.prov.id, pop: pl.f.properties.pop_max, cap: capRank(pl.f.properties.featurecla) > 0, lng: Math.round(pl.f.properties.longitude * 1000) / 1000, lat: Math.round(pl.f.properties.latitude * 1000) / 1000 };
      cityOf.set(id, c); cityFeatures.push({ type: "Feature", properties: { id: c.id, name: c.name, prov: c.prov, pop: c.pop, country: C.code }, geometry: { type: "Point", coordinates: [c.lng, c.lat] } });
      return c;
    };
    // provincial capitals (Natural Earth misses or mislabels a few, so those are listed by hand)
    const CAP_FIX = { Saitama: ["Saitama", 35.8617, 139.6455], Yamaguchi: ["Yamaguchi", 34.1861, 131.4706], Chiba: ["Chiba", 35.6073, 140.1063], Nara: ["Nara", 34.6851, 135.8049], Saga: ["Saga", 33.2494, 130.2988] };
    const caps = new Map();
    for (const p of provs) {
      if (C.code === "jp" && CAP_FIX[p.name]) {
        const [nm, la, lo] = CAP_FIX[p.name], id = `jp-city-${slug(nm)}`;
        if (!cityOf.has(id)) { const c = { id, name: nm, prov: p.id, pop: 0, cap: true, lng: lo, lat: la }; cityOf.set(id, c); cityFeatures.push({ type: "Feature", properties: { id, name: nm, prov: p.id, pop: 0, country: "jp" }, geometry: { type: "Point", coordinates: [lo, la] } }); }
        caps.set(p.id, cityOf.get(id)); continue;
      }
      const here = places_.filter((x) => x.prov.id === p.id).sort((a, b) => capRank(b.f.properties.featurecla) - capRank(a.f.properties.featurecla) || b.f.properties.pop_max - a.f.properties.pop_max);
      if (here.length) caps.set(p.id, addCity(here[0]));
    }
    // major cities by population (unique names)
    const majors = [...places_].sort((a, b) => b.f.properties.pop_max - a.f.properties.pop_max).slice(0, C.cities).map(addCity);
    const sub = C.title, base = { group: "countries", sub, bounds: C.bounds, region: C.code };
    const provItem = (p) => ({ label: p.name, ids: [p.id], type: "province", noun: C.noun });
    regionDecks.push({ ...base, id: `${C.code}-provinces`, title: `${sub} · ${C.nouns}`, blurb: C.blurb, icon: "region", items: provs.map(provItem) });
    regionDecks.push({ ...base, id: `${C.code}-cities`, title: `${sub} · Major Cities`, blurb: `The ${C.cities} biggest cities. Tap close to the spot.`, icon: "city", items: majors.map((c) => ({ label: c.name, ids: [c.id], type: "city" })) });
    regionDecks.push({ ...base, id: `${C.code}-capitals`, title: `${sub} · Capitals`, blurb: `Where each ${C.noun}'s capital sits.`, icon: "city", items: provs.filter((p) => caps.has(p.id)).map((p) => ({ label: caps.get(p.id).name, ids: [caps.get(p.id).id], type: "city", of: p.name })) });
    regionDecks.push({ ...base, id: `${C.code}-pairs`, title: `${sub} · ${C.noun[0].toUpperCase() + C.noun.slice(1)} & Capital`, blurb: `Find the ${C.noun}, then its capital city. ${C.sample} each voyage.`, icon: "flag", sample: C.sample,
      items: provs.filter((p) => caps.has(p.id)).map((p) => ({ ...provItem(p), pair: { label: `Capital of ${p.name}`, reveal: caps.get(p.id).name, ids: [caps.get(p.id).id], type: "city", of: p.name } })) });
  }
  fs.writeFileSync(path.join(out, "regions.json"), JSON.stringify({ type: "FeatureCollection", features: regionFeatures }));
  fs.writeFileSync(path.join(out, "cities.json"), JSON.stringify({ type: "FeatureCollection", features: cityFeatures }));
}

/* ── decks ── */
const dist = (b, p) => { const cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2; const dx = Math.max(b[0] - p[0], 0, p[0] - b[2]), dy = Math.max(b[1] - p[1], 0, p[1] - b[3]); return Math.hypot(dx, dy) + 0.001 * Math.hypot(cx - p[0], cy - p[1]); };
let bad = 0;
const decks = DECKS.map((d) => {
  const seen = new Set(), items = [];
  for (const it of d.items) {
    const [label, names, opts] = typeof it === "string" ? [it, it, {}] : [it[0], it[1] || it[0], it[2] || {}];
    if (seen.has(label)) continue; seen.add(label);
    const ids = [];
    for (const n of names.split("|")) {
      let cands = index.get(norm(n));
      if (!cands) continue;
      if (cands.length > 1) {
        // prefer rivers when the label looks like one; honour `near`
        if (opts.near) cands = [cands.slice().sort((a, b) => dist(a.b, opts.near) - dist(b.b, opts.near))[0]];
        else if (d.id.endsWith("rivers")) cands = cands.filter((c) => c.kind === "river").length ? cands.filter((c) => c.kind === "river") : cands;
        else cands = cands.filter((c) => c.kind !== "river").length ? cands.filter((c) => c.kind !== "river") : cands;
      }
      for (const c of cands) ids.push(c.id);
    }
    if (!ids.length) { console.error(`deck ${d.id}: cannot find "${label}" (${names})`); bad++; continue; }
    const kinds = new Set(ids.map((id) => features.find((f) => f.properties.id === id).properties.kind));
    items.push({ label, ids: [...new Set(ids)], type: [...kinds][0] });
  }
  return { id: d.id, group: d.group, sub: d.sub || null, title: d.title, blurb: d.blurb, bounds: d.bounds, icon: d.icon, items };
});
// slot the Japan/China decks in after the other country decks
const lastCountry = decks.map((d) => d.group).lastIndexOf("countries");
decks.splice(lastCountry + 1, 0, ...regionDecks);
fs.writeFileSync(path.join(out, "decks.json"), JSON.stringify({ groups: GROUPS, decks }));

const sz = (f) => (fs.statSync(path.join(out, f)).size / 1e6).toFixed(2) + " MB";
console.log(`land ${sz("land.json")}  borders ${sz("borders.json")}  water ${sz("water.json")} (${features.length} features)  decks ${decks.length} / ${decks.reduce((s, d) => s + d.items.length, 0)} items`);
if (bad) console.error(`${bad} unresolved item(s)`);
