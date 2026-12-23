import * as maplibregl from "maplibre-gl";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?url";
import "maplibre-gl/dist/maplibre-gl.css";
import type { Data } from "./data";
import { oceanLines } from "./oceans";

maplibregl.setWorkerUrl(workerUrl);

export const PAL = {
  sea: "#b3cbc3", seaDeep: "#8fb0aa", land: "#f1e3bd", ink: "#4a3220", river: "#2f6a82",
  hover: "#d9a02e", ok: "#4d8a4a", bad: "#b3261e", hint: "#e6b030",
};
export type St = "hover" | "ok" | "bad" | "hint" | "gone";
/** one colour per correct answer, cycled */
export const OK_COLORS = ["#ff8fa6", "#ffb35c", "#ffd84d", "#8fdc85", "#4fd0c4", "#6db4ff", "#a58cff", "#e98ade", "#b5d94a", "#ff9d7c", "#6fd9a0", "#7cc3ee"];
/** darker twin of a pastel, for thin things (rivers, city dots) that would vanish in the soft colour */
export function strong(hex: string): string {
  const n = parseInt(hex.slice(1), 16), r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  let h = 0; if (d) h = mx === r ? ((g - b) / d + (g < b ? 6 : 0)) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  const sat = d ? d / (1 - Math.abs(2 * l - 1)) : 0, L = l * 0.55, S = Math.min(1, sat * 1.05), a = S * Math.min(L, 1 - L);
  const f = (n: number) => { const k = (n + h * 2) % 12; const v = L - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); return Math.round(v * 255).toString(16).padStart(2, "0"); };
  return `#${f(0)}${f(8)}${f(4)}`;
}
const GRAY = "#8f8a78", GRAY_LAKE = "#bdb7a2";
const OKC: any = ["coalesce", ["feature-state", "col"], PAL.ok];
const OKS: any = ["coalesce", ["feature-state", "colS"], PAL.ok];
const COLORS = { hover: PAL.hover, ok: OKC, bad: PAL.bad, hint: PAL.hint, gone: GRAY };
const COLORS_S = { ...COLORS, ok: OKS };   // for lines and dots

const stMatch = (_key: string, vals: Record<St, unknown>, dflt: unknown): any => [
  "match", ["coalesce", ["feature-state", "st"], ""], "hover", vals.hover, "ok", vals.ok, "bad", vals.bad, "hint", vals.hint, "gone", vals.gone, dflt,
];

function waveTile(base?: string): { width: number; height: number; data: Uint8Array } {
  const S = 160, c = document.createElement("canvas"); c.width = c.height = S * 2;
  const g = c.getContext("2d")!; g.scale(2, 2);
  if (base) { g.fillStyle = base; g.fillRect(0, 0, S, S); g.globalAlpha = 0.55; }   // baked copy of "sea colour + waves at 55%"
  g.strokeStyle = "rgba(74,50,32,0.30)"; g.lineWidth = 1.1; g.lineCap = "round";
  const spots = [[18, 22], [92, 14], [132, 66], [52, 74], [14, 120], [96, 112], [140, 142], [60, 150]];
  for (const [x, y] of spots) {
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 4, y - 4, x + 8, y); g.quadraticCurveTo(x + 12, y + 4, x + 16, y);
    g.moveTo(x + 5, y + 6); g.quadraticCurveTo(x + 9, y + 2, x + 13, y + 6); g.stroke();
  }
  g.fillStyle = "rgba(74,50,32,0.16)";
  for (let i = 0; i < 26; i++) { g.beginPath(); g.arc((i * 53) % S, (i * 91 + 17) % S, 0.8, 0, 7); g.fill(); }
  return { width: S * 2, height: S * 2, data: new Uint8Array(g.getImageData(0, 0, S * 2, S * 2).data.buffer) };
}

/** diagonal black-and-gray stripes: "this cannot be chosen" */
function hatchTile(): { width: number; height: number; data: Uint8Array } {
  const S = 14, c = document.createElement("canvas"); c.width = c.height = S * 2;
  const g = c.getContext("2d")!; g.scale(2, 2);
  g.fillStyle = "#a9a38f"; g.fillRect(0, 0, S, S);
  g.strokeStyle = "#2f2a22"; g.lineWidth = 3; g.lineCap = "butt";
  for (const o of [-S, 0, S]) { g.beginPath(); g.moveTo(o, S + 2); g.lineTo(o + S + 2, -2); g.stroke(); }
  return { width: S * 2, height: S * 2, data: new Uint8Array(g.getImageData(0, 0, S * 2, S * 2).data.buffer) };
}

export interface Chart {
  map: maplibregl.Map;
  setSt(ids: string[], st: St | null): void;
  clearSt(): void;
  getSt(id: string): St | null;
  setDeck(ids: string[]): void;
  setActive(on: boolean): void;
  /** hatch all open water that the current deck does not ask for */
  setSeaMask(on: boolean): void;
  showOceanLines(on: boolean): void;
  setOk(ids: string[], col: string): void;
  registerIds(ids: string[], source: string): void;
  showRegions(country: string | null, cityIds?: string[]): void;
  setBorders(on: boolean): void;
  ready: Promise<void>;
}

export function createChart(container: HTMLElement, data: Data): Chart {
  const map = new maplibregl.Map({
    container,
    style: { version: 8, sources: {}, layers: [{ id: "sea", type: "background", paint: { "background-color": PAL.sea } }] },
    center: [10, 25], zoom: 1.6, minZoom: 1, maxZoom: 11,
    attributionControl: false, dragRotate: false, pitchWithRotate: false, doubleClickZoom: true,
    renderWorldCopies: true, fadeDuration: 0, cooperativeGestures: false,
  });
  map.touchZoomRotate.disableRotation();
  map.keyboard.disableRotation();

  const states = new Map<string, St>();
  let deckIds: string[] = [];
  const srcOf = new Map<string, string>();
  const src = (id: string) => srcOf.get(id) ?? "water";
  let resolveReady!: () => void;
  const ready = new Promise<void>((r) => (resolveReady = r));

  map.on("load", () => {
    map.addImage("waves", waveTile(), { pixelRatio: 2 });
    map.addImage("hatch", hatchTile(), { pixelRatio: 2 });
    map.addImage("seatile", waveTile(PAL.sea), { pixelRatio: 2 });
    map.addLayer({ id: "waves", type: "background", paint: { "background-pattern": "waves", "background-opacity": 0.55 } });

    map.addSource("water", { type: "geojson", data: data.waterGeo as any, promoteId: "id", tolerance: 0.2, buffer: 64, maxzoom: 9 });
    map.addSource("land", { type: "geojson", data: data.landGeo as any, tolerance: 0.2, buffer: 64, maxzoom: 9 });
    map.addSource("borders", { type: "geojson", data: data.bordersGeo as any, tolerance: 0.4, maxzoom: 8 });

    const isSea = ["!", ["in", ["get", "kind"], ["literal", ["lake", "reservoir", "river"]]]];
    const polyRiver = ["all", ["==", ["get", "kind"], "river"], ["==", ["geometry-type"], "Polygon"]];
    const isLake = ["any", ["in", ["get", "kind"], ["literal", ["lake", "reservoir"]]], polyRiver];

    // open water the deck does not ask for is hatched; the deck's own seas are painted back over the hatch
    map.addSource("world", { type: "geojson", data: { type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [[[-180, -85.05], [180, -85.05], [180, 85.05], [-180, 85.05], [-180, -85.05]]] } } as any });
    map.addLayer({ id: "sea-hatch", type: "fill", source: "world", paint: { "fill-pattern": "hatch", "fill-opacity": 0 } });
    map.addLayer({
      id: "sea-restore", type: "fill", source: "water", filter: isSea as any,
      paint: { "fill-pattern": "seatile", "fill-opacity": 0 },
    });
    // highlighted seas sit under the land so overlap with coasts is hidden
    map.addLayer({
      id: "sea-area", type: "fill", source: "water", filter: isSea as any,
      paint: {
        "fill-color": stMatch("st", COLORS, PAL.sea),
        "fill-opacity": stMatch("st", { hover: 0.5, ok: 0.82, bad: 0.55, hint: 0.65, gone: 0.6 }, 0),
        "fill-opacity-transition": { duration: 160 }, "fill-color-transition": { duration: 160 },
      },
    });
    // faint outline of every choosable sea/bay/strait of the deck (under the land, so only open-water stretches show)
    map.addLayer({
      id: "deck-outline-sea", type: "line", source: "water", filter: ["all", isSea, ["!=", ["get", "kind"], "ocean"]] as any,
      layout: { "line-join": "round" },
      paint: { "line-color": PAL.ink, "line-dasharray": [4, 3], "line-width": ["interpolate", ["linear"], ["zoom"], 1, 1, 6, 1.8], "line-opacity": ["case", ["boolean", ["feature-state", "deck"], false], 0.42, 0] as any },
    });
    // the ripple of the coast: three soft bands drawn under the land
    for (const [w, o, b] of [[24, 0.07, 14], [12, 0.10, 8], [4, 0.20, 2]] as const) {
      map.addLayer({ id: `ripple-${w}`, type: "line", source: "land", layout: { "line-join": "round" }, paint: { "line-color": "#6f948f", "line-width": w, "line-opacity": o, "line-blur": b } });
    }
    map.addSource("oceanlines", { type: "geojson", data: oceanLines() });
    map.addLayer({
      id: "ocean-lines", type: "line", source: "oceanlines", layout: { visibility: "none", "line-cap": "round" },
      paint: { "line-color": PAL.ink, "line-opacity": 0.32, "line-width": ["interpolate", ["linear"], ["zoom"], 1, 1.1, 5, 2], "line-dasharray": [4, 3] },
    });
    map.addLayer({ id: "land", type: "fill", source: "land", paint: { "fill-color": PAL.land, "fill-antialias": true } });
    // province/city decks: land outside the deck's country cannot be chosen, so it is hatched; the country is painted back over it
    map.addSource("regions", { type: "geojson", data: data.regionsGeo as any, promoteId: "id", tolerance: 0.2, buffer: 64 });
    map.addLayer({ id: "land-hatch", type: "fill", source: "land", paint: { "fill-pattern": "hatch", "fill-opacity": 0 } });
    map.addLayer({ id: "region-base", type: "fill", source: "regions", filter: ["==", ["get", "country"], "none"] as any, paint: { "fill-color": PAL.land, "fill-opacity": 1, "fill-antialias": false } });
    map.addLayer({
      id: "land-edge", type: "line", source: "land", layout: { "line-join": "round" },
      paint: { "line-color": PAL.ink, "line-width": ["interpolate", ["linear"], ["zoom"], 1, 0.7, 6, 1.4, 10, 2], "line-opacity": 0.9 },
    });
    map.addLayer({
      id: "borders", type: "line", source: "borders",
      paint: { "line-color": "#8a6a45", "line-width": ["interpolate", ["linear"], ["zoom"], 1, 0.6, 7, 1.4], "line-dasharray": [3, 2.5], "line-opacity": 0.75 },
    });
    // provinces & cities (Japan, China) — only drawn while a deck asks for them
    map.addSource("cities", { type: "geojson", data: data.citiesGeo as any, promoteId: "id" });
    const none: any = ["==", ["get", "country"], "none"];
    map.addLayer({
      id: "region-fill", type: "fill", source: "regions", filter: none,
      paint: {
        "fill-color": stMatch("st", COLORS, PAL.land),
        "fill-opacity": stMatch("st", { hover: 0.55, ok: 0.95, bad: 0.6, hint: 0.7, gone: 0.65 }, 0),
        "fill-opacity-transition": { duration: 160 }, "fill-color-transition": { duration: 160 },
      },
    });
    map.addLayer({
      id: "region-line", type: "line", source: "regions", filter: none, layout: { "line-join": "round" },
      paint: { "line-color": "#7a5a3a", "line-width": ["interpolate", ["linear"], ["zoom"], 3, 0.8, 8, 1.8], "line-opacity": 0.85, "line-dasharray": [5, 2] },
    });
    map.addLayer({
      id: "region-ok-line", type: "line", source: "regions", filter: none, layout: { "line-join": "round" },
      paint: { "line-color": stMatch("st", COLORS_S, PAL.ink) as any, "line-width": ["interpolate", ["linear"], ["zoom"], 3, 1.6, 8, 3] as any, "line-opacity": ["case", ["==", ["coalesce", ["feature-state", "st"], ""], "ok"], 1, 0] as any },
    });
    map.addLayer({
      id: "lake-area", type: "fill", source: "water", filter: isLake as any,
      paint: {
        "fill-color": stMatch("st", COLORS, PAL.seaDeep),
        "fill-opacity": stMatch("st", { hover: 0.85, ok: 0.95, bad: 0.85, hint: 0.9, gone: 1 }, 1),
        "fill-color-transition": { duration: 160 },
      },
    });
    map.addLayer({
      id: "lake-hatch", type: "fill", source: "water", filter: isLake as any,
      paint: { "fill-pattern": "hatch", "fill-opacity": 0 },
    });
    map.addLayer({
      id: "lake-edge", type: "line", source: "water", filter: isLake as any,
      paint: { "line-color": PAL.ink, "line-width": ["interpolate", ["linear"], ["zoom"], 1, 0.5, 7, 1.2], "line-opacity": 0.85 },
    });
    map.addLayer({
      id: "deck-outline-lake", type: "line", source: "water", filter: isLake as any, layout: { "line-join": "round" },
      paint: { "line-color": "#2a1d10", "line-dasharray": [3, 2], "line-width": ["interpolate", ["linear"], ["zoom"], 1, 1, 5, 1.8, 9, 2.6], "line-opacity": ["case", ["boolean", ["feature-state", "deck"], false], 0.95, 0] as any },
    });
    map.addLayer({
      id: "city-ring", type: "circle", source: "cities", filter: none,
      paint: {
        "circle-radius": stMatch("st", { hover: 13, ok: 0, bad: 16, hint: 22, gone: 0 }, 0) as any, "circle-color": "rgba(0,0,0,0)",
        "circle-stroke-width": 2.5, "circle-stroke-color": stMatch("st", COLORS_S, PAL.ink) as any,
        "circle-radius-transition": { duration: 200 },
      },
    });
    map.addLayer({
      id: "city-dot", type: "circle", source: "cities", filter: none,
      paint: {
        "circle-radius": stMatch("st", { hover: 6, ok: 7, bad: 6, hint: 7, gone: 5 }, 0) as any, "circle-color": stMatch("st", COLORS_S, PAL.ink) as any,
        "circle-stroke-width": 2, "circle-stroke-color": "#f1e3bd", "circle-radius-transition": { duration: 200 },
      },
    });
    const plain: any = ["==", ["coalesce", ["feature-state", "st"], ""], ""];
    const keep: any = ["any", ["!", plain], ["boolean", ["feature-state", "deck"], false]];
    const vis = (n: number): any => ["case", keep, 1, ["<=", ["get", "rank"], n], 0.9, 0];
    map.addLayer({
      id: "river", type: "line", source: "water", filter: ["all", ["==", ["get", "kind"], "river"], ["==", ["geometry-type"], "LineString"]] as any,
      layout: { "line-cap": "round", "line-join": "round" },
      paint: {
        "line-color": stMatch("st", COLORS_S, PAL.river),
        "line-width": ["interpolate", ["linear"], ["zoom"], 1, ["case", plain, 0.9, 2.6], 5, ["case", plain, 1.5, 4], 9, ["case", plain, 3, 6.5]] as any,
        "line-opacity": ["interpolate", ["linear"], ["zoom"], 1, vis(2), 3, vis(4), 4.5, vis(6), 6, vis(8), 7.5, vis(99)] as any,
        "line-color-transition": { duration: 160 },
      },
    });
    resolveReady();
  });

  const lakeColor = (active: boolean) => stMatch("st", COLORS, active ? ["case", ["boolean", ["feature-state", "deck"], false], PAL.seaDeep, GRAY_LAKE] : PAL.seaDeep);
  const riverColor = (active: boolean) => stMatch("st", COLORS_S, active ? ["case", ["boolean", ["feature-state", "deck"], false], PAL.river, GRAY] : PAL.river);
  const plainE: any = ["==", ["coalesce", ["feature-state", "st"], ""], ""];
  const keepE: any = ["any", ["!", plainE], ["boolean", ["feature-state", "deck"], false]];
  const riverOpacity = (active: boolean): any => {
    const v = (n: number): any => (active ? ["case", keepE, 1, ["<=", ["get", "rank"], n], 0.28, 0] : ["case", keepE, 1, ["<=", ["get", "rank"], n], 0.9, 0]);
    return ["interpolate", ["linear"], ["zoom"], 1, v(2), 3, v(4), 4.5, v(6), 6, v(8), 7.5, v(99)];
  };
  return {
    map, ready,
    setActive(on) {
      map.setPaintProperty("lake-area", "fill-color", lakeColor(on));
      map.setPaintProperty("lake-hatch", "fill-opacity", on ? ["case", ["boolean", ["feature-state", "deck"], false], 0, 0.92] : 0);
      map.setPaintProperty("lake-edge", "line-color", on ? ["case", ["boolean", ["feature-state", "deck"], false], PAL.ink, "#2f2a22"] : PAL.ink);
      map.setPaintProperty("river", "line-color", riverColor(on));
      map.setPaintProperty("river", "line-opacity", riverOpacity(on));
    },
    setSeaMask(on) {
      map.setPaintProperty("sea-hatch", "fill-opacity", on ? 0.5 : 0);
      map.setPaintProperty("sea-restore", "fill-opacity", on ? ["case", ["boolean", ["feature-state", "deck"], false], 1, 0] : 0);
    },
    showOceanLines(on) { map.setLayoutProperty("ocean-lines", "visibility", on ? "visible" : "none"); },
    setOk(ids, col) { for (const id of ids) map.setFeatureState({ source: src(id), id }, { st: "ok", col, colS: strong(col) }); for (const id of ids) states.set(id, "ok"); },
    setSt(ids, st) {
      for (const id of ids) {
        if (st) { states.set(id, st); map.setFeatureState({ source: src(id), id }, { st }); }
        else { states.delete(id); map.removeFeatureState({ source: src(id), id }, "st"); }
      }
    },
    clearSt() { for (const id of [...states.keys()]) map.removeFeatureState({ source: src(id), id }, "st"); states.clear(); },
    getSt: (id) => states.get(id) ?? null,
    registerIds(ids, source) { for (const id of ids) srcOf.set(id, source); },
    showRegions(country, cityIds) {
      const f: any = ["==", ["get", "country"], country ?? "none"];
      const cf: any = country && cityIds ? ["in", ["get", "id"], ["literal", cityIds]] : f;
      map.setPaintProperty("land-hatch", "fill-opacity", country ? 0.92 : 0);
      for (const l of ["region-base", "region-fill", "region-line", "region-ok-line"]) if (map.getLayer(l)) map.setFilter(l, f);
      for (const l of ["city-dot", "city-ring"]) if (map.getLayer(l)) map.setFilter(l, cf);
    },
    setDeck(ids) {
      ids = ids.filter((id) => src(id) === "water");
      for (const id of deckIds) map.removeFeatureState({ source: "water", id }, "deck");
      deckIds = ids;
      for (const id of ids) map.setFeatureState({ source: "water", id }, { deck: true });
    },
    setBorders(on) { if (map.getLayer("borders")) map.setLayoutProperty("borders", "visibility", on ? "visible" : "none"); },
  };
}
