export type BBox = [number, number, number, number];
export interface Water {
  id: string; name: string; kind: string; area: number; b: BBox;
  polys?: number[][][][]; pbs?: BBox[];
  lines?: number[][][]; lbs?: BBox[];
}
export interface Item { label: string; ids: string[]; type: string; noun?: string; of?: string; reveal?: string; pair?: Item }
export interface City { id: string; name: string; prov: string; country: string; lng: number; lat: number }
export interface Deck {
  id: string; group: string; sub: string | null; title: string; blurb: string;
  bounds: BBox; icon: string; items: Item[]; region?: string; sample?: number;
}
export interface Group { id: string; title: string; blurb: string }
export interface Data {
  landGeo: unknown; bordersGeo: unknown; waterGeo: unknown;
  landPolys: number[][][][]; landBoxes: BBox[];
  water: Water[]; byId: Map<string, Water>;
  rivers: Water[]; lakes: Water[]; seas: Water[]; narrow: Water[];
  regions: Water[]; cities: City[]; cityById: Map<string, City>; regionsGeo: unknown; citiesGeo: unknown;
  groups: Group[]; decks: Deck[];
}

const NARROW = new Set(["strait", "channel", "sound", "inlet", "fjord"]);

function boxOf(ring: number[][]): BBox {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const [x, y] of ring) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return [x0, y0, x1, y1];
}

export async function loadData(onProgress?: (p: number) => void): Promise<Data> {
  const base = import.meta.env.BASE_URL + "data/";
  let done = 0;
  const get = async (f: string) => { const r = await fetch(base + f); const j = await r.json(); onProgress?.(++done / 6); return j; };
  const [decksJson, landGeo, bordersGeo, waterGeo, regionsGeo, citiesGeo] = await Promise.all([get("decks.json"), get("land.json"), get("borders.json"), get("water.json"), get("regions.json"), get("cities.json")]);
  return indexData({ decksJson, landGeo, bordersGeo, waterGeo, regionsGeo, citiesGeo });
}

/** Builds the lookup structures from the raw JSON files (pure, so tests can call it without a browser). */
export function indexData(raw: { decksJson: any; landGeo: any; bordersGeo: any; waterGeo: any; regionsGeo: any; citiesGeo: any }): Data {
  const { decksJson, landGeo, bordersGeo, waterGeo, regionsGeo, citiesGeo } = raw;

  const landPolys: number[][][][] = landGeo.geometry.coordinates;
  const landBoxes = landPolys.map((p) => boxOf(p[0]));

  const water: Water[] = [];
  const byId = new Map<string, Water>();
  for (const f of waterGeo.features) {
    const p = f.properties;
    const w: Water = { id: p.id, name: p.name, kind: p.kind, area: p.area, b: [0, 0, 0, 0] };
    if (f.geometry.type === "MultiPolygon") { w.polys = f.geometry.coordinates; w.pbs = w.polys!.map((q) => boxOf(q[0])); }
    else { w.lines = f.geometry.coordinates; w.lbs = w.lines!.map((l) => boxOf(l)); }
    const boxes = (w.pbs || w.lbs)!;
    w.b = [Math.min(...boxes.map((b) => b[0])), Math.min(...boxes.map((b) => b[1])), Math.max(...boxes.map((b) => b[2])), Math.max(...boxes.map((b) => b[3]))];
    water.push(w); byId.set(w.id, w);
  }
  const regions: Water[] = [];
  for (const f of regionsGeo.features) {
    const p = f.properties, polys: number[][][][] = f.geometry.coordinates, pbs = polys.map((q) => boxOf(q[0]));
    const w: Water = { id: p.id, name: p.name, kind: "province", area: p.area, polys, pbs, b: [Math.min(...pbs.map((b) => b[0])), Math.min(...pbs.map((b) => b[1])), Math.max(...pbs.map((b) => b[2])), Math.max(...pbs.map((b) => b[3]))] };
    regions.push(w); byId.set(w.id, w);
  }
  const cities: City[] = citiesGeo.features.map((f: any) => ({ id: f.properties.id, name: f.properties.name, prov: f.properties.prov, country: f.properties.country, lng: f.geometry.coordinates[0], lat: f.geometry.coordinates[1] }));
  const cityById = new Map(cities.map((c) => [c.id, c]));
  const rivers = water.filter((w) => w.kind === "river" && w.lines);   // a few wide rivers (Amazon, Yangtze, Columbia) are polygons: they act as lakes
  const lakes = water.filter((w) => w.kind === "lake" || w.kind === "reservoir" || (w.kind === "river" && w.polys)).sort((a, b) => a.area - b.area);
  const seas = water.filter((w) => w.polys && w.kind !== "lake" && w.kind !== "reservoir").sort((a, b) => a.area - b.area);
  const narrow = seas.filter((w) => NARROW.has(w.kind));
  return { landGeo, bordersGeo, waterGeo, regionsGeo, citiesGeo, regions, cities, cityById, landPolys, landBoxes, water, byId, rivers, lakes, seas, narrow, groups: decksJson.groups, decks: decksJson.decks };
}

/** A good point to hang a label on. */
export function labelPoint(w: Water): [number, number] {
  if (w.polys) {
    let bi = 0, ba = -1;
    w.pbs!.forEach((b, i) => { const a = (b[2] - b[0]) * (b[3] - b[1]); if (a > ba) { ba = a; bi = i; } });
    const b = w.pbs![bi];
    return [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2];
  }
  let best = w.lines![0], len = -1;
  for (const l of w.lines!) { if (l.length > len) { len = l.length; best = l; } }
  const m = best[Math.floor(best.length / 2)];
  return [m[0], m[1]];
}

/** True when the deck asks for seas/bays/straits/oceans (so open water that is not in the deck gets hatched). */
export function deckHasSeas(d: Data, deck: Deck): boolean {
  return deck.items.some((it) => it.ids.some((id) => { const w = d.byId.get(id); return !!w && !!w.polys && w.kind !== "lake" && w.kind !== "reservoir" && w.kind !== "river" && w.kind !== "province"; }));
}
