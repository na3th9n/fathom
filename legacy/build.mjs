// Builds ../data.js from Natural Earth GeoJSON in ./src, and checks that every
// answer in ../prompts.js resolves to a real water feature.
//   node tools/build.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, "..");
const load = (f) => JSON.parse(fs.readFileSync(path.join(here, "src", f), "utf8"));
const PROMPTS = createRequire(import.meta.url)(path.join(root, "prompts.js"));

const r2 = (x) => Math.round(x * 100) / 100;
const norm = (n) => n.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[’‘`]/g, "'").replace(/\s+/g, " ").trim();

// Douglas–Peucker on an open polyline of [x,y].
function dp(pts, tol) {
  if (pts.length < 3) return pts;
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  const t2 = tol * tol;
  while (stack.length) {
    const [a, b] = stack.pop();
    let max = 0, idx = -1;
    const [ax, ay] = pts[a], [bx, by] = pts[b];
    const dx = bx - ax, dy = by - ay, len2 = dx * dx + dy * dy;
    for (let i = a + 1; i < b; i++) {
      const [px, py] = pts[i];
      let d2;
      if (len2 === 0) d2 = (px - ax) ** 2 + (py - ay) ** 2;
      else {
        const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2));
        d2 = (px - (ax + t * dx)) ** 2 + (py - (ay + t * dy)) ** 2;
      }
      if (d2 > max) { max = d2; idx = i; }
    }
    if (max > t2) { keep[idx] = 1; stack.push([a, idx], [idx, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}

function ring(r, tol) {
  const s = dp(r.map(([x, y]) => [x, y]), r.length <= 12 ? 0 : tol).map(([x, y]) => [r2(x), r2(y)]);
  return s;
}

function polysOf(geom, tol, minPts = 3) {
  const polys = geom.type === "Polygon" ? [geom.coordinates] : geom.coordinates;
  const out = [];
  for (const p of polys) {
    const rings = p.map((r) => ring(r, tol)).filter((r) => r.length >= minPts);
    if (rings.length && rings[0].length >= minPts) out.push(rings);
  }
  return out;
}

function bboxOfPolys(polys) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const p of polys) for (const [x, y] of p[0]) {
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  return [x0, y0, x1, y1];
}

// Area in km² of a ring on a sphere (equirectangular approximation, fine for facts).
function ringArea(r) {
  const R = 6371;
  let a = 0;
  for (let i = 0; i < r.length - 1; i++) {
    const [x1, y1] = r[i], [x2, y2] = r[i + 1];
    a += ((x2 - x1) * Math.PI / 180) * (2 + Math.sin(y1 * Math.PI / 180) + Math.sin(y2 * Math.PI / 180));
  }
  return Math.abs(a * R * R / 2);
}
function polysArea(polys) {
  let a = 0;
  for (const p of polys) {
    a += ringArea(p[0]);
    for (let i = 1; i < p.length; i++) a -= ringArea(p[i]);
  }
  return a;
}

// ---- land + borders (drawing & land test)
const land = load("ne_50m_land.geojson").features.flatMap((f) => polysOf(f.geometry, 0.02));
const landBoxes = land.map((p) => bboxOfPolys([p]).map(r2));

const bounds = [];
for (const f of load("bounds.geojson").features) {
  const lines = f.geometry.type === "LineString" ? [f.geometry.coordinates] : f.geometry.coordinates;
  for (const l of lines) {
    const s = dp(l, 0.03).map(([x, y]) => [r2(x), r2(y)]);
    if (s.length > 1) bounds.push(s);
  }
}

// ---- lakes
const lakes = [];
for (const f of load("ne_50m_lakes.geojson").features) {
  const polys = polysOf(f.geometry, 0.01);
  if (!polys.length) continue;
  lakes.push({
    n: f.properties.name || "",
    k: f.properties.featurecla === "Reservoir" ? "reservoir" : "lake",
    p: polys,
    b: bboxOfPolys(polys).map(r2),
    a: polysArea(polys),
  });
}

// ---- rivers
const rivers = [];
for (const f of load("ne_50m_rivers_lake_centerlines.geojson").features) {
  if (f.properties.featurecla === "Lake Centerline") continue;
  const geom = f.geometry;
  const lines = geom.type === "LineString" ? [geom.coordinates] : geom.coordinates;
  const ls = lines.map((l) => dp(l, 0.01).map(([x, y]) => [r2(x), r2(y)])).filter((l) => l.length > 1);
  if (!ls.length) continue;
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const l of ls) for (const [x, y] of l) {
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  rivers.push({ n: f.properties.name || "", w: f.properties.scalerank ?? 5, l: ls, b: [x0, y0, x1, y1].map(r2) });
}

// ---- marine (named seas, gulfs, straits...)
const marine = [];
for (const f of load("ne_10m_geography_marine_polys.geojson").features) {
  const p = f.properties;
  if (!p.name || p.featurecla === "generic") continue;
  const polys = polysOf(f.geometry, 0.03);
  if (!polys.length) continue;
  marine.push({
    n: p.name,
    k: p.featurecla,
    p: polys,
    b: bboxOfPolys(polys).map(r2),
    a: polysArea(polys),
  });
}

// ---- prompt validation
const names = new Set();
for (const s of [lakes, rivers, marine]) for (const f of s) if (f.n) names.add(norm(f.n));
let bad = 0;
const TIERS = ["C", "U", "R", "E", "F"];
for (const pr of PROMPTS) {
  if (!pr.F || !pr.F.length) { console.error(`prompt ${pr.id}: no gem (F)`); bad++; }
  const seen = new Map();
  for (const t of TIERS) for (const n of pr[t] || []) {
    if (!names.has(norm(n))) { console.error(`prompt ${pr.id}: unknown name "${n}" in ${t}`); bad++; }
    if (seen.has(norm(n)) && seen.get(norm(n)) !== t) {
      console.error(`prompt ${pr.id}: "${n}" listed as both ${seen.get(norm(n))} and ${t}`); bad++;
    }
    seen.set(norm(n), t);
  }
}

// ---- facts: total area per name for lakes/seas (km²), used on the results screen
const facts = {};
for (const f of [...lakes, ...marine]) {
  if (!f.n) continue;
  const key = norm(f.n);
  const prev = facts[key];
  facts[key] = { k: f.k, a: (prev && prev.k === f.k ? prev.a : 0) + f.a };
}
for (const r of rivers) if (r.n && !facts[norm(r.n)]) facts[norm(r.n)] = { k: "river" };
for (const k in facts) if (facts[k].a !== undefined) facts[k].a = Math.round(facts[k].a);

const out = { land, landBoxes, bounds, lakes: lakes.map(({ a, ...x }) => x), rivers, marine: marine.map((x) => ({ ...x, a: Math.round(x.a) })), facts };
const json = JSON.stringify(out);
fs.writeFileSync(path.join(root, "data.js"), "window.FATHOM_DATA=" + json + ";\n");
console.log(`data.js: ${(json.length / 1e6).toFixed(2)} MB  land ${land.length} lakes ${lakes.length} rivers ${rivers.length} marine ${marine.length}`);
const sample = ["lake superior", "lake victoria", "mediterranean sea", "black sea", "caspian sea", "indian ocean", "gulf of mexico", "lake baikal", "dead sea", "baltic sea", "great barrier reef"];
for (const s of sample) console.log(s, facts[s]);
if (bad) { console.error(`${bad} prompt problem(s)`); process.exit(1); }
console.log(`${PROMPTS.length} prompts OK`);
