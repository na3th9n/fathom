// Downloads the Natural Earth source GeoJSON into tools/src (gitignored, ~50 MB), then derives a1_jpcn.
// Usage: node tools/fetch-sources.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const here = path.dirname(fileURLToPath(import.meta.url)), dir = path.join(here, "src");
fs.mkdirSync(dir, { recursive: true });
const B = "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/";
const FILES = {
  ne_10m_land: "ne_10m_land", ne_10m_lakes: "ne_10m_lakes", ne_10m_rivers_lake_centerlines: "ne_10m_rivers_lake_centerlines",
  ne_10m_geography_marine_polys: "ne_10m_geography_marine_polys", ne_10m_admin_0_boundary_lines_land: "ne_10m_admin_0_boundary_lines_land",
  ne_50m_lakes: "ne_50m_lakes", ne_50m_rivers_lake_centerlines: "ne_50m_rivers_lake_centerlines",
  places: "ne_10m_populated_places_simple",
};
const get = async (n) => { const r = await fetch(B + n + ".geojson"); if (!r.ok) throw new Error(n + " " + r.status); return r.text(); };
for (const [out, remote] of Object.entries(FILES)) {
  const f = path.join(dir, out + ".geojson");
  if (fs.existsSync(f)) continue;
  console.log("fetching", remote); fs.writeFileSync(f, await get(remote));
}
const a1f = path.join(dir, "a1_jpcn.geojson");
if (!fs.existsSync(a1f)) {
  console.log("fetching admin-1 (40 MB), keeping Japan + China only");
  const a = JSON.parse(await get("ne_10m_admin_1_states_provinces"));
  const keep = a.features.filter((f) => ["Japan", "China"].includes(f.properties.admin)).map((f) => {
    const p = f.properties;
    return { type: "Feature", properties: { name: p.name, name_en: p.name_en, admin: p.admin, type_en: p.type_en, iso: p.iso_3166_2, adm0_a3: p.adm0_a3 }, geometry: f.geometry };
  });
  fs.writeFileSync(a1f, JSON.stringify({ type: "FeatureCollection", features: keep }));
}
console.log("done");
