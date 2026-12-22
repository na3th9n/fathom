import type { Data, Deck } from "./data";
import { PAL } from "./chart";

const merc = (lat: number) => (Math.log(Math.tan(Math.PI / 4 + (Math.max(-82, Math.min(82, lat)) * Math.PI) / 360)) * 180) / Math.PI;

/** Paint a little inked map of a deck's region, with its waters traced on top. */
export function drawThumb(canvas: HTMLCanvasElement, d: Data, deck: Deck) {
  const w = canvas.clientWidth || 300, h = canvas.clientHeight || 120, r = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = w * r; canvas.height = h * r;
  const g = canvas.getContext("2d")!; g.scale(r, r);
  const [x0, y0, x1, y1] = deck.bounds;
  const my0 = merc(y0), my1 = merc(y1);
  // fit bounds into the box, keeping aspect
  const sx = w / (x1 - x0), sy = h / (my1 - my0), s = Math.min(sx, sy) * 0.96;
  const ox = (w - (x1 - x0) * s) / 2, oy = (h - (my1 - my0) * s) / 2;
  const X = (lon: number) => ox + (lon - x0) * s, Y = (lat: number) => oy + (my1 - merc(lat)) * s;

  g.fillStyle = PAL.sea; g.fillRect(0, 0, w, h);
  g.fillStyle = PAL.land; g.strokeStyle = PAL.ink; g.lineWidth = 0.8; g.lineJoin = "round";
  g.beginPath();
  for (let i = 0; i < d.landPolys.length; i++) {
    const b = d.landBoxes[i];
    if (b[2] < x0 || b[0] > x1 || b[3] < y0 || b[1] > y1) continue;
    if ((b[2] - b[0]) * s < 0.8 && (b[3] - b[1]) * s < 0.8) continue;
    for (const ring of d.landPolys[i]) {
      const step = ring.length > 400 && s < 3 ? Math.ceil(ring.length / 400) : 1;
      for (let k = 0; k < ring.length; k += step) { const px = X(ring[k][0]), py = Y(ring[k][1]); k === 0 ? g.moveTo(px, py) : g.lineTo(px, py); }
      g.closePath();
    }
  }
  g.fill("evenodd"); g.stroke();

  // trace the deck's own waters
  const ids = new Set(deck.items.flatMap((i) => i.ids));
  g.lineCap = "round";
  for (const id of ids) {
    const city = d.cityById.get(id);
    if (city) { g.fillStyle = PAL.ink; g.strokeStyle = PAL.land; g.lineWidth = 1.2; g.beginPath(); g.arc(X(city.lng), Y(city.lat), 3, 0, 7); g.fill(); g.stroke(); continue; }
    const wtr = d.byId.get(id); if (!wtr) continue;
    if (wtr.lines) {
      g.strokeStyle = PAL.river; g.lineWidth = 1.5; g.beginPath();
      for (const l of wtr.lines) { const step = Math.max(1, Math.floor(l.length / 80)); for (let k = 0; k < l.length; k += step) { const px = X(l[k][0]), py = Y(l[k][1]); k === 0 ? g.moveTo(px, py) : g.lineTo(px, py); } }
      g.stroke();
    } else if (wtr.polys && wtr.area < 2.5e6) {
      g.fillStyle = "rgba(47,106,130,.5)"; g.strokeStyle = PAL.ink; g.lineWidth = 0.6; g.beginPath();
      for (const p of wtr.polys) { const ring = p[0]; const step = Math.max(1, Math.floor(ring.length / 120)); for (let k = 0; k < ring.length; k += step) { const px = X(ring[k][0]), py = Y(ring[k][1]); k === 0 ? g.moveTo(px, py) : g.lineTo(px, py); } g.closePath(); }
      g.fill(); g.stroke();
    }
  }
}
