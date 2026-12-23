import type { BBox, City, Data, Water } from "./data";

export interface Pick { land: boolean; cands: Water[] }

/**
 * The narrowest box holding all of `boxes`, going either way round the globe. A box that crosses the edge of the map
 * (the Pacific) comes back with its east side past 180, which MapLibre reads as "carry on eastwards".
 */
export function coverBox(boxes: BBox[]): BBox {
  const y0 = Math.min(...boxes.map((b) => b[1])), y1 = Math.max(...boxes.map((b) => b[3]));
  // Start just after the widest stretch of longitude that no box covers.
  const byWest = [...boxes].sort((a, b) => a[0] - b[0]);
  let reach = byWest[0][2], gap = 0, west = byWest[0][0], east = 0;
  for (const b of byWest.slice(1)) {
    if (b[0] - reach > gap) { gap = b[0] - reach; west = b[0]; east = reach + 360; }
    reach = Math.max(reach, b[2]);
  }
  // the stretch over the map's edge, from the last box round to the first
  if (byWest[0][0] + 360 - reach >= gap) { west = byWest[0][0]; east = reach; }
  return [west, y0, east, y1];
}

function pipRing(r: number[][], x: number, y: number): boolean {
  let c = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const xi = r[i][0], yi = r[i][1], xj = r[j][0], yj = r[j][1];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}
function inPoly(p: number[][][], x: number, y: number): boolean {
  if (!pipRing(p[0], x, y)) return false;
  for (let i = 1; i < p.length; i++) if (pipRing(p[i], x, y)) return false;
  return true;
}
const inBox = (b: BBox, x: number, y: number, pad = 0) => x >= b[0] - pad && x <= b[2] + pad && y >= b[1] - pad && y <= b[3] + pad;

function inWater(w: Water, x: number, y: number): boolean {
  if (!inBox(w.b, x, y)) return false;
  const polys = w.polys!, pbs = w.pbs!;
  for (let i = 0; i < polys.length; i++) if (inBox(pbs[i], x, y) && inPoly(polys[i], x, y)) return true;
  return false;
}

/** distance in screen pixels from (x,y) to the polyline, bailing out early when beyond `max`. */
function distToPath(path: number[][], x: number, y: number, kx: number, ky: number, max: number): number {
  let best = Infinity;
  for (let i = 1; i < path.length; i++) {
    const ax = path[i - 1][0], ay = path[i - 1][1];
    const dx = (path[i][0] - ax) * kx, dy = (path[i][1] - ay) * ky;
    const px = (x - ax) * kx, py = (y - ay) * ky;
    const l2 = dx * dx + dy * dy;
    const t = l2 ? Math.max(0, Math.min(1, (px * dx + py * dy) / l2)) : 0;
    const d = Math.hypot(px - t * dx, py - t * dy);
    if (d < best) { best = d; if (best < 1) break; }
  }
  return best > max ? Infinity : best;
}

function nearLines(w: Water, x: number, y: number, kx: number, ky: number, tolLng: number, tolLat: number, tolPx: number): number {
  if (!inBox(w.b, x, y, Math.max(tolLng, tolLat))) return Infinity;
  let best = Infinity;
  const lines = w.lines!, lbs = w.lbs!;
  for (let i = 0; i < lines.length; i++) {
    if (!(x >= lbs[i][0] - tolLng && x <= lbs[i][2] + tolLng && y >= lbs[i][1] - tolLat && y <= lbs[i][3] + tolLat)) continue;
    const d = distToPath(lines[i], x, y, kx, ky, tolPx);
    if (d < best) best = d;
  }
  return best;
}
function nearPolyEdge(w: Water, x: number, y: number, kx: number, ky: number, tolLng: number, tolLat: number, tolPx: number): boolean {
  if (!inBox(w.b, x, y, Math.max(tolLng, tolLat))) return false;
  const polys = w.polys!, pbs = w.pbs!;
  for (let i = 0; i < polys.length; i++) {
    const b = pbs[i];
    if (!(x >= b[0] - tolLng && x <= b[2] + tolLng && y >= b[1] - tolLat && y <= b[3] + tolLat)) continue;
    if (inPoly(polys[i], x, y)) return true;
    if (distToPath(polys[i][0], x, y, kx, ky, tolPx) <= tolPx) return true;
  }
  return false;
}

function onLand(d: Data, x: number, y: number): boolean {
  const L = d.landPolys, B = d.landBoxes;
  for (let i = 0; i < L.length; i++) {
    const b = B[i];
    if (x < b[0] || x > b[2] || y < b[1] || y > b[3]) continue;
    if (inPoly(L[i], x, y)) return true;
  }
  return false;
}

/**
 * What water is under this point? Order of `cands` is the order we'd highlight:
 * rivers (nearest first), then lakes, then narrow straits, then seas — smallest first.
 */
export function pick(d: Data, lng: number, lat: number, zoom: number, tolPx = 7): Pick {
  lng = ((((lng + 180) % 360) + 360) % 360) - 180;
  const degPerPx = 360 / (512 * 2 ** zoom);
  const cosLat = Math.max(Math.cos((lat * Math.PI) / 180), 0.08);
  const kx = 1 / degPerPx, ky = 1 / (degPerPx * cosLat);
  const tolLng = tolPx * degPerPx, tolLat = tolLng * cosLat;

  const cands: Water[] = [];
  const rs: [number, Water][] = [];
  for (const r of d.rivers) { const dist = nearLines(r, lng, lat, kx, ky, tolLng, tolLat, tolPx); if (dist <= tolPx) rs.push([dist, r]); }
  rs.sort((a, b) => a[0] - b[0]);
  for (const [, r] of rs) cands.push(r);
  for (const l of d.lakes) if (inWater(l, lng, lat) || (l.area < 400 && nearPolyEdge(l, lng, lat, kx, ky, tolLng, tolLat, tolPx))) cands.push(l);
  for (const n of d.narrow) if (nearPolyEdge(n, lng, lat, kx, ky, tolLng, tolLat, tolPx)) cands.push(n);
  if (!cands.length && onLand(d, lng, lat)) return { land: true, cands };
  for (const s of d.seas) if (!cands.includes(s) && inWater(s, lng, lat)) cands.push(s);
  return { land: false, cands };
}

/** The province/prefecture under a point, if any. */
export function pickRegion(d: Data, lng: number, lat: number, country: string): Water | null {
  lng = ((((lng + 180) % 360) + 360) % 360) - 180;
  // simplified provinces can overlap (Ningxia sits inside Inner Mongolia), so the smallest region containing the point wins
  let best: Water | null = null;
  for (const r of d.regions) if (r.id.startsWith(country + "-") && inWater(r, lng, lat) && (!best || r.area < best.area)) best = r;
  return best;
}

const R = 6371;
export function km(a: [number, number], b: [number, number]): number {
  const p = Math.PI / 180, dLat = (b[1] - a[1]) * p, dLng = (b[0] - a[0]) * p;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[1] * p) * Math.cos(b[1] * p) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
/** Nearest city from `pool` to a click, with its distance on screen (px) and on the ground (km). */
export function nearestCity(pool: City[], lng: number, lat: number, zoom: number): { city: City; px: number; km: number } | null {
  const degPerPx = 360 / (512 * 2 ** zoom), cosLat = Math.max(Math.cos((lat * Math.PI) / 180), 0.08);
  let best: { city: City; px: number; km: number } | null = null;
  for (const c of pool) {
    let dx = c.lng - lng; dx = ((dx + 540) % 360) - 180;
    const px = Math.hypot(dx / degPerPx, (c.lat - lat) / (degPerPx * cosLat));
    if (!best || px < best.px) best = { city: c, px, km: 0 };
  }
  if (best) best.km = km([lng, lat], [best.city.lng, best.city.lat]);
  return best;
}

/** Ground distance (km) from a click to the nearest part of an item, plus that nearest point. 0 if the click is inside it. */
export function distToItem(d: Data, ids: string[], lng: number, lat: number): { km: number; to: [number, number] } {
  const cosL = Math.max(Math.cos((lat * Math.PI) / 180), 0.05), K = 111.32;
  const wrap = (v: number) => ((((v + 180) % 360) + 360) % 360) - 180;
  let best = { km: Infinity, to: [lng, lat] as [number, number] };
  const path = (pts: number[][]) => {
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i];
      const ax = wrap(a[0] - lng) * cosL * K, ay = (a[1] - lat) * K;
      const dx = wrap(b[0] - a[0]) * cosL * K, dy = (b[1] - a[1]) * K, l2 = dx * dx + dy * dy;
      const t = l2 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / l2)) : 0;
      const dist = Math.hypot(ax + t * dx, ay + t * dy);
      if (dist < best.km) best = { km: dist, to: [a[0] + t * wrap(b[0] - a[0]), a[1] + t * (b[1] - a[1])] };
    }
  };
  for (const id of ids) {
    const c = d.cityById.get(id);
    if (c) { const k = km([lng, lat], [c.lng, c.lat]); if (k < best.km) best = { km: k, to: [c.lng, c.lat] }; continue; }
    const w = d.byId.get(id); if (!w) continue;
    if (w.polys) {
      if (inWater(w, wrap(lng), lat)) return { km: 0, to: [lng, lat] };
      for (const poly of w.polys) for (const ring of poly) path(ring);
    } else if (w.lines) for (const l of w.lines) path(l);
  }
  return best;
}
