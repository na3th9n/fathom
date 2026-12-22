/* Fathom — a daily water-geography game. No dependencies. */
(() => {
"use strict";
const D = window.FATHOM_DATA;
const PROMPTS = FATHOM_PROMPTS;
const $ = (id) => document.getElementById(id);

/* ───────────── helpers ───────────── */
const norm = (n) => (n || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
  .replace(/[’‘`]/g, "'").replace(/\s+/g, " ").trim();
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const wrapLon = (l) => ((((l + 180) % 360) + 360) % 360) - 180;
const fmt = (n) => Math.round(n).toLocaleString("en-US");
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
function store(key, val) {
  try {
    if (val === undefined) { const v = localStorage.getItem(key); return v ? JSON.parse(v) : null; }
    localStorage.setItem(key, JSON.stringify(val));
  } catch (e) { return null; }
}
// deterministic RNG for the daily expedition
function xmur3(str) { let h = 1779033703 ^ str.length; for (let i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); } return () => { h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return (h ^= h >>> 16) >>> 0; }; }
function mulberry32(a) { return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const seeded = (s) => mulberry32(xmur3(s)());
function shuffle(arr, rnd) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

/* ───────────── tiers ───────────── */
const TKEYS = ["C", "U", "R", "E", "F"];
const TNAME = ["Common", "Uncommon", "Rare", "Elusive", "Abyssal"];
const TDEPTH = [50, 125, 250, 375, 500];
const TSQ = ["⬜", "🟩", "🟦", "🟪", "🟨"];
const MOD = { names: 0.10, borders: 0.20, clock: 0.05 };

/* ───────────── data prep ───────────── */
for (const f of D.lakes) f.nn = norm(f.n);
for (const f of D.rivers) f.nn = norm(f.n);
for (const f of D.marine) f.nn = norm(f.n);
const byName = new Map();
for (const set of [D.lakes, D.rivers, D.marine]) for (const f of set) {
  if (!f.nn) continue;
  if (!byName.has(f.nn)) byName.set(f.nn, []);
  byName.get(f.nn).push(f);
}
const TYPE_LABEL = { ocean: "Ocean", sea: "Sea", bay: "Bay", gulf: "Gulf", strait: "Strait", channel: "Channel", sound: "Sound",
  fjord: "Fjord", lagoon: "Lagoon", reef: "Reef", inlet: "Inlet", river: "River", lake: "Lake", reservoir: "Reservoir" };

for (const p of PROMPTS) {
  p.ans = new Map();
  p.display = {};
  TKEYS.forEach((k, t) => (p[k] || []).forEach((n) => { p.ans.set(norm(n), t); p.display[norm(n)] = n; }));
}

/* ───────────── camera & canvas ───────────── */
const canvas = $("map"), ctx = canvas.getContext("2d");
let W = 0, H = 0, dpr = 1;
const cam = { lon: 10, lat: 20, s: 3 };
let hl = null;            // highlighted features
let pin = null;           // {lon,lat}
let needsDraw = true;

const minScale = () => Math.min(W / 360, H / 180);
const startScale = () => (W > H ? Math.max(minScale(), H / 175) : Math.max(minScale(), W / 210));
function clampCam() {
  cam.s = clamp(cam.s, minScale(), 260);
  cam.lon = wrapLon(cam.lon);
  const half = H / (2 * cam.s);
  cam.lat = half >= 90 ? 0 : clamp(cam.lat, -90 + half, 90 - half);
}
function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  W = canvas.clientWidth; H = canvas.clientHeight;
  canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
  clampCam(); needsDraw = true;
}
const screenToLL = (x, y) => ({ lon: wrapLon(cam.lon + (x - W / 2) / cam.s), lat: cam.lat - (y - H / 2) / cam.s });
function llToScreen(lon, lat) {
  let dx = wrapLon(lon - cam.lon);
  return { x: dx * cam.s + W / 2, y: (cam.lat - lat) * cam.s + H / 2 };
}
function zoomAt(px, py, factor) {
  const before = screenToLL(px, py);
  const ns = clamp(cam.s * factor, minScale(), 260);
  cam.s = ns;
  cam.lon = before.lon - (px - W / 2) / ns;
  cam.lat = before.lat + (py - H / 2) / ns;
  clampCam(); needsDraw = true;
}
let tween = null;
function flyTo(t, ms = 650) {
  const from = { lon: cam.lon, lat: cam.lat, ls: Math.log(cam.s) };
  let dl = wrapLon(t.lon - from.lon);
  const to = { dl, lat: t.lat, ls: Math.log(clamp(t.s, minScale(), 260)) };
  const t0 = performance.now();
  tween = (now) => {
    const k = clamp((now - t0) / ms, 0, 1), e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
    cam.lon = from.lon + to.dl * e; cam.lat = from.lat + (to.lat - from.lat) * e;
    cam.s = Math.exp(from.ls + (to.ls - from.ls) * e);
    clampCam(); needsDraw = true;
    if (k >= 1) tween = null;
  };
}
function fitFeatures(feats, pad = 0.55) {
  if (!feats || !feats.length) return;
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const f of feats) { x0 = Math.min(x0, f.b[0]); y0 = Math.min(y0, f.b[1]); x1 = Math.max(x1, f.b[2]); y1 = Math.max(y1, f.b[3]); }
  const bw = Math.max(x1 - x0, 0.4), bh = Math.max(y1 - y0, 0.4);
  const s = Math.min((W * pad * 1.4) / bw, (H * pad * 0.85) / bh, 60);
  const lat = (y0 + y1) / 2 - (H * 0.12) / Math.max(s, minScale());
  flyTo({ lon: (x0 + x1) / 2, lat, s: Math.max(s, minScale()) });
}

/* ───────────── drawing ───────────── */
const COL = { sea: "#0c3550", land: "#e3d8bb", border: "rgba(120,104,70,.45)", lakeStroke: "#0a2b43", river: "#2a8dc4", gold: "#ffcc4d" };
function pathPolys(polys, ox, minPx) {
  const s = cam.s, cx = cam.lon, hw = W / 2, hh = H / 2, cy = cam.lat;
  for (const poly of polys) {
    for (const ring of poly) {
      let first = true;
      for (let i = 0; i < ring.length; i++) {
        const x = (ring[i][0] + ox - cx) * s + hw, y = (cy - ring[i][1]) * s + hh;
        if (first) { ctx.moveTo(x, y); first = false; } else ctx.lineTo(x, y);
      }
      ctx.closePath();
    }
  }
}
function visible(b, ox, pad = 0) {
  const s = cam.s;
  const x0 = (b[0] + ox - cam.lon) * s + W / 2, x1 = (b[2] + ox - cam.lon) * s + W / 2;
  const y0 = (cam.lat - b[3]) * s + H / 2, y1 = (cam.lat - b[1]) * s + H / 2;
  return x1 >= -pad && x0 <= W + pad && y1 >= -pad && y0 <= H + pad && (x1 - x0 > 0.6 || y1 - y0 > 0.6);
}
function draw() {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, "#0e3a57"); g.addColorStop(1, "#09283e");
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const s = cam.s;
  const k0 = Math.floor((cam.lon - W / (2 * s) + 180) / 360), k1 = Math.floor((cam.lon + W / (2 * s) + 180) / 360);
  const settings = activeSettings();
  for (let k = k0; k <= k1; k++) {
    const ox = k * 360;
    // highlighted seas sit under the land so overlap with coasts is hidden
    if (hl) for (const f of hl) {
      if (!f.p || f.k === "lake" || f.k === "reservoir" || !visible(f.b, ox, 10)) continue;
      ctx.beginPath(); pathPolys(f.p, ox);
      ctx.fillStyle = "rgba(255,204,77,.30)"; ctx.fill("evenodd");
      ctx.lineWidth = 2.2; ctx.strokeStyle = COL.gold; ctx.stroke();
    }
    // land
    ctx.beginPath();
    for (let i = 0; i < D.land.length; i++) if (visible(D.landBoxes[i], ox)) pathPolys([D.land[i]], ox);
    ctx.fillStyle = COL.land; ctx.fill("evenodd");
    // lakes
    ctx.beginPath();
    for (const f of D.lakes) if (visible(f.b, ox)) pathPolys(f.p, ox);
    ctx.fillStyle = "#0f4263"; ctx.fill("evenodd");
    ctx.lineWidth = 1; ctx.strokeStyle = "rgba(10,43,67,.8)"; ctx.stroke();
    // borders
    if (settings.borders) {
      ctx.beginPath();
      for (const l of D.bounds) {
        for (let i = 0; i < l.length; i++) {
          const x = (l[i][0] + ox - cam.lon) * s + W / 2, y = (cam.lat - l[i][1]) * s + H / 2;
          if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
      }
      ctx.lineWidth = 0.8; ctx.strokeStyle = COL.border; ctx.stroke();
    }
    // rivers
    const zf = Math.min(1 + Math.log2(Math.max(s / 3, 1)) * 0.35, 3);
    for (const f of D.rivers) {
      if (!visible(f.b, ox, 4)) continue;
      ctx.beginPath();
      for (const l of f.l) for (let i = 0; i < l.length; i++) {
        const x = (l[i][0] + ox - cam.lon) * s + W / 2, y = (cam.lat - l[i][1]) * s + H / 2;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.lineWidth = clamp(1.7 - f.w * 0.14, 0.7, 1.7) * zf;
      ctx.strokeStyle = COL.river; ctx.lineJoin = "round"; ctx.stroke();
    }
    // highlight
    if (hl) {
      for (const f of hl) {
        if (!visible(f.b, ox, 10) || (f.p && f.k !== "lake" && f.k !== "reservoir")) continue;
        ctx.beginPath();
        if (f.p) {
          pathPolys(f.p, ox);
          ctx.fillStyle = "rgba(255,204,77,.28)"; ctx.fill("evenodd");
          ctx.lineWidth = 2.2; ctx.strokeStyle = COL.gold; ctx.stroke();
        } else {
          for (const l of f.l) for (let i = 0; i < l.length; i++) {
            const x = (l[i][0] + ox - cam.lon) * s + W / 2, y = (cam.lat - l[i][1]) * s + H / 2;
            if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
          }
          ctx.lineWidth = 3.5; ctx.strokeStyle = COL.gold; ctx.stroke();
        }
      }
    }
  }
  if (pin) drawPin();
}
function drawPin() {
  const p = llToScreen(pin.lon, pin.lat);
  if (p.x < -30 || p.x > W + 30 || p.y < -40 || p.y > H + 30) return;
  const dropped = S.phase === "result";
  const col = dropped ? (S.lastTier == null ? "#8aa0ad" : ["#9fb4c2", "#5fd08a", "#5aa9ff", "#b07cff", "#ffcc4d"][S.lastTier]) : "#ff5a6e";
  ctx.save(); ctx.translate(p.x, p.y);
  ctx.beginPath(); ctx.ellipse(0, 1, 9, 3.5, 0, 0, 7); ctx.fillStyle = "rgba(0,0,0,.35)"; ctx.fill();
  ctx.beginPath(); ctx.moveTo(0, 0);
  ctx.bezierCurveTo(-4, -10, -13, -15, -13, -25); ctx.arc(0, -25, 13, Math.PI, 0); ctx.bezierCurveTo(13, -15, 4, -10, 0, 0);
  ctx.fillStyle = col; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = "#fff"; ctx.stroke();
  ctx.beginPath(); ctx.arc(0, -25, 4.5, 0, 7); ctx.fillStyle = "#fff"; ctx.fill();
  ctx.restore();
}
function frame(now) {
  if (tween) tween(now);
  if (needsDraw) { needsDraw = false; draw(); }
  requestAnimationFrame(frame);
}

/* ───────────── hit testing ───────────── */
function pip(ring, x, y) {
  let c = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0], yi = ring[i][1], xj = ring[j][0], yj = ring[j][1];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}
function inPoly(poly, x, y) {
  if (!pip(poly[0], x, y)) return false;
  for (let i = 1; i < poly.length; i++) if (pip(poly[i], x, y)) return false;
  return true;
}
function inFeature(f, x, y) {
  const b = f.b;
  if (y < b[1] || y > b[3] || x < b[0] || x > b[2]) return false;
  for (const p of f.p) if (inPoly(p, x, y)) return true;
  return false;
}
function inLand(x, y) {
  for (let i = 0; i < D.land.length; i++) {
    const b = D.landBoxes[i];
    if (x < b[0] || x > b[2] || y < b[1] || y > b[3]) continue;
    if (inPoly(D.land[i], x, y)) return true;
  }
  return false;
}
function nearRivers(x, y, tol) {
  const kx = Math.max(Math.cos(y * Math.PI / 180), 0.15), found = new Map();
  const tl = tol / kx;
  for (const r of D.rivers) {
    const b = r.b;
    if (x < b[0] - tl || x > b[2] + tl || y < b[1] - tol || y > b[3] + tol) continue;
    let best = 1e9;
    for (const l of r.l) for (let i = 1; i < l.length; i++) {
      const ax = l[i - 1][0], ay = l[i - 1][1], bx = l[i][0], by = l[i][1];
      const dx = (bx - ax) * kx, dy = by - ay, px = (x - ax) * kx, py = y - ay, len2 = dx * dx + dy * dy;
      const t = len2 ? clamp((px * dx + py * dy) / len2, 0, 1) : 0;
      const d = Math.hypot(px - t * dx, py - t * dy);
      if (d < best) best = d;
    }
    if (best <= tol && r.nn) { const prev = found.get(r.nn); if (prev === undefined || best < prev.d) found.set(r.nn, { d: best, r }); }
  }
  return [...found.values()].sort((a, b) => a.d - b.d).map((v) => v.r);
}
/* What water (if any) is at this point? */
function probe(lon, lat) {
  const lakes = [], seas = [];
  for (const f of D.lakes) if (inFeature(f, lon, lat)) lakes.push(f);
  const rivers = nearRivers(lon, lat, Math.min(7 / cam.s, 1.2));
  if (!lakes.length && !rivers.length && inLand(lon, lat)) return { land: true };
  for (const f of D.marine) if (inFeature(f, lon, lat)) seas.push(f);
  seas.sort((a, b) => a.a - b.a);
  const cands = [];
  const seen = new Set();
  for (const f of [...lakes, ...rivers, ...seas]) if (f.nn && !seen.has(f.nn)) { seen.add(f.nn); cands.push(f); }
  let top = lakes.find((f) => f.nn) || rivers[0] || seas[0] || null;
  let label, type;
  if (top) { label = top.n.replace(/\s+/g, " "); type = TYPE_LABEL[top.k || "river"] || "Water"; if (top.l && !top.p) type = "River"; if (top.p && top.k === undefined) type = "Water"; }
  else if (lakes.length) { label = "Unnamed lake"; type = "Lake"; }
  else { label = "Open water"; type = ""; }
  if (label === label.toUpperCase() && label.length > 3) label = label.replace(/\w\S*/g, (w) => w[0] + w.slice(1).toLowerCase());
  return { land: false, label, type, cands, top };
}
const featsFor = (nn) => byName.get(nn) || [];

/* ───────────── game state ───────────── */
const EPOCH = Date.UTC(2026, 11, 22);
function today() {
  const d = new Date();
  const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const num = Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - EPOCH) / 864e5);
  return { key, num: Math.max(num, 0) + 1, idx: Math.max(num, 0), date: d };
}
function dailyPrompts(idx) {
  const per = 5, rounds = Math.floor(PROMPTS.length / per);
  const round = Math.floor(idx / rounds), slot = idx % rounds;
  const order = shuffle(PROMPTS.map((_, i) => i), seeded("fathom-round-" + round));
  return order.slice(slot * per, slot * per + per).map((i) => PROMPTS[i]);
}
const defaultSettings = { names: true, borders: true, clock: false };
let settings = Object.assign({}, defaultSettings, store("fathom.settings") || {});
const S = { mode: null, prompts: [], idx: 0, answers: [], phase: "idle", run: null, lastTier: null, timer: null, timeLeft: 60 };
const activeSettings = () => (S.run && S.mode === "daily" && S.run.settings) || settings;

function modPercent(st) { return (st.names ? 0 : MOD.names) + (st.borders ? 0 : MOD.borders) + (st.clock ? MOD.clock : 0); }

/* ───────────── UI plumbing ───────────── */
const show = (el, on = true) => { el.hidden = !on; };
function toast(msg, kind) {
  const t = $("toast"); t.textContent = msg; t.className = kind || ""; t.hidden = false;
  clearTimeout(toast.h); toast.h = setTimeout(() => (t.hidden = true), 2200);
}
function renderDots() {
  const dots = $("dots");
  if (S.mode === "learn") { dots.innerHTML = ""; return; }
  const n = S.mode === "daily" ? 5 : 1;
  let h = "";
  for (let i = 0; i < n; i++) {
    const a = S.answers[i];
    let c = "";
    if (a) c = a.tier == null ? "tx" : "t" + a.tier; else if (i === S.idx) c = "cur";
    h += `<i class="${c}"></i>`;
  }
  dots.innerHTML = h;
}
function totalDepth() { return S.answers.reduce((s, a) => s + (a ? a.depth : 0), 0); }
function renderTotal() {
  $("totalNum").textContent = S.mode === "learn" ? String(S.learn.mistakes) : fmt(totalDepth());
  $("total").querySelector("small").textContent = S.mode === "learn" ? " wrong" : " m";
}

function setPin(lon, lat) {
  if (S.phase !== "placing") return;
  pin = { lon, lat };
  S.probe = probe(lon, lat);
  const lab = $("pinLabel"), btn = $("btnDrop");
  const pr = S.probe;
  if (pr.land) { lab.className = "chip land"; lab.textContent = "That's land — move your pin onto water"; btn.disabled = true; }
  else {
    lab.className = "chip";
    const st = activeSettings();
    lab.innerHTML = st.names ? `<span><b>${esc(pr.label)}</b>${pr.type ? ` <span style="color:var(--muted)">· ${pr.type}</span>` : ""}</span>` : "Pin placed";
    btn.disabled = false;
  }
  needsDraw = true;
}

/* ───────────── prompt flow ───────────── */
function beginPrompt() {
  S.phase = "placing"; pin = null; hl = null; S.lastTier = null; S.probe = null;
  show($("resultCard"), false); show($("bottomBar")); show($("promptCard"));
  const p = S.prompts[S.idx];
  $("pinNo").textContent = S.mode === "daily" ? `Pin ${S.idx + 1} of 5` : "Practice";
  $("promptText").textContent = p.text;
  $("pinLabel").className = "chip"; $("pinLabel").textContent = "Tap the map to place your pin"; $("btnDrop").disabled = true;
  renderDots(); renderTotal(); startTimer();
  needsDraw = true; $("map").focus({ preventScroll: true });
}
function startTimer() {
  stopTimer();
  const st = activeSettings();
  const el = $("timer");
  if (!st.clock) { show(el, false); return; }
  S.timeLeft = 60; show(el); el.classList.remove("low"); el.textContent = "⏱ 60s";
  S.timer = setInterval(() => {
    S.timeLeft--; el.textContent = `⏱ ${Math.max(S.timeLeft, 0)}s`;
    if (S.timeLeft <= 10) el.classList.add("low");
    if (S.timeLeft <= 0) { stopTimer(); if (S.phase === "placing") dropPin(true); }
  }, 1000);
}
function stopTimer() { clearInterval(S.timer); S.timer = null; }

function dropPin(auto) {
  if (S.phase !== "placing") return;
  stopTimer();
  const p = S.prompts[S.idx], st = activeSettings();
  let ans = { lon: pin ? pin.lon : null, lat: pin ? pin.lat : null, tier: null, depth: 0, label: "", match: "" };
  const pr = S.probe;
  if (pin && pr && !pr.land) {
    ans.label = pr.label;
    let best = -1, bf = null;
    for (const f of pr.cands) { const t = p.ans.get(f.nn); if (t !== undefined && t > best) { best = t; bf = f; } }
    if (best >= 0) {
      ans.tier = best; ans.match = bf.n.replace(/\s+/g, " ");
      ans.depth = Math.round(TDEPTH[best] * (1 + modPercent(st)));
      ans.mnn = bf.nn;
    }
  } else if (auto) ans.label = "";
  S.answers[S.idx] = ans; S.lastTier = ans.tier; S.phase = "result";
  const nearPin = (nn) => featsFor(nn).filter((f) => pin && pin.lat >= f.b[1] - 25 && pin.lat <= f.b[3] + 25 &&
    Math.abs(wrapLon(pin.lon - (f.b[0] + f.b[2]) / 2)) <= (f.b[2] - f.b[0]) / 2 + 25);
  hl = ans.mnn ? nearPin(ans.mnn) : (pr && pr.top ? nearPin(pr.top.nn) : null);
  if (hl && hl.length && ans.tier != null) fitFeatures(hl);
  persist(); showResult(ans, p, auto);
  renderDots(); renderTotal(); needsDraw = true;
}
function gemNames(p, n = 3) {
  const rnd = seeded("gems-" + p.id + S.idx + (S.run ? S.run.day : ""));
  return shuffle(p.F, rnd).slice(0, n);
}
function factFor(ans) {
  const key = norm(ans.match || ans.label), f = D.facts[key];
  if (!f) return "";
  if ((f.k === "lake" || f.k === "reservoir") && f.a > 0) return `${TYPE_LABEL[f.k]} · about ${fmt(f.a >= 1000 ? Math.round(f.a / 100) * 100 : f.a)} km²`;
  return TYPE_LABEL[f.k] || "";
}
function showResult(ans, p, auto) {
  const c = $("resultCard"); show(c); show($("bottomBar"), false);
  const last = S.mode === "daily" ? S.idx === 4 : false;
  const gems = gemNames(p).map(esc).join(", ");
  let top;
  if (ans.tier != null) {
    const mp = modPercent(activeSettings());
    top = `<span class="badge b${ans.tier}">${TNAME[ans.tier]}</span><span class="rc-name">${esc(ans.match)}</span>
      <span class="rc-depth">+${fmt(ans.depth)} m</span>`;
    var note = `${esc(factFor(ans))}${mp ? ` · <b>+${Math.round(mp * 100)}% hard-mode bonus</b>` : ""}<br>${ans.tier === 4 ? "<b>An abyssal find!</b> Few would think of that one." : `Abyssal answers here include <b>${gems}</b>.`}`;
  } else {
    const where = !pin ? "Time ran out before you placed a pin." : ans.label ? `That was <b>${esc(ans.label)}</b>, which doesn't fit this prompt.` : "That's open water, not a named body of water.";
    top = `<span class="badge bx">No match</span><span class="rc-name">${esc(ans.label || "—")}</span><span class="rc-depth zero">+0 m</span>`;
    var note = `${where}<br>A few that would have worked: <b>${esc(sampleAnswers(p))}</b>.`;
  }
  c.innerHTML = `<div class="rc-top">${top}</div><p class="rc-note">${note}</p>
    <div class="rc-actions"><button class="primary" id="btnNext">${S.mode === "daily" ? (last ? "On to camp" : "Next prompt") : "Another round"}</button></div>`;
  if (ans.tier === 4) c.classList.add("gemfx"); else c.classList.remove("gemfx");
  $("btnNext").onclick = nextPrompt; $("btnNext").focus({ preventScroll: true });
}
function sampleAnswers(p) {
  const rnd = seeded("ex-" + p.id + S.idx);
  const pool = [...p.C, ...p.U];
  return shuffle(pool, rnd).slice(0, 2).join(", ");
}
function nextPrompt() {
  if (S.mode === "practice") { startPractice(true); return; }
  if (S.idx >= 4) { finishDaily(); return; }
  S.idx++; persist(); flyTo({ lon: 10, lat: 20, s: startScale() }, 500); beginPrompt();
}

/* ───────────── daily / practice ───────────── */
function persist() {
  if (S.mode !== "daily" || !S.run) return;
  S.run.answers = S.answers; S.run.idx = S.idx;
  store("fathom.daily." + S.run.day, S.run);
}
function startDaily() {
  const t = today();
  let run = store("fathom.daily." + t.key);
  const prompts = dailyPrompts(t.idx);
  if (!run) run = { day: t.key, num: t.num, idx: 0, answers: [], done: false, settings: Object.assign({}, settings) };
  S.mode = "daily"; S.prompts = prompts; S.run = run; S.answers = run.answers || []; S.idx = run.idx || 0;
  show($("home"), false); show($("camp"), false); show($("modal"), false);
  $("expInfo").textContent = `Expedition #${t.num}`;
  if (run.done) { openCamp(); return; }
  // a pin that was never dropped belongs to a fresh prompt
  S.answers = S.answers.slice(0, S.idx);
  run.settings = run.settings || Object.assign({}, settings);
  persist();
  resetView(); beginPrompt();
}
function startPractice(again) {
  S.mode = "practice"; S.run = null; S.answers = []; S.idx = 0;
  S.prompts = [PROMPTS[Math.floor(Math.random() * PROMPTS.length)]];
  show($("home"), false); show($("camp"), false); show($("modal"), false);
  $("expInfo").textContent = "Practice round";
  resetView(); beginPrompt();
}
function resetView() { cam.s = startScale(); cam.lon = 10; cam.lat = 20; clampCam(); needsDraw = true; tween = null; }

function finishDaily() {
  const run = S.run; run.done = true; run.answers = S.answers; store("fathom.daily." + run.day, run);
  const st = store("fathom.stats") || { played: 0, streak: 0, last: null, best: 0, gems: 0 };
  if (st.last !== run.day) {
    const y = new Date(); y.setDate(y.getDate() - 1);
    const yk = `${y.getFullYear()}-${String(y.getMonth() + 1).padStart(2, "0")}-${String(y.getDate()).padStart(2, "0")}`;
    st.streak = st.last === yk ? st.streak + 1 : 1;
    st.played++; st.last = run.day; st.best = Math.max(st.best, totalDepth());
    st.gems += S.answers.filter((a) => a && a.tier === 4).length;
    store("fathom.stats", st);
  }
  openCamp();
}
function dateLabel(key) {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" });
}
function openCamp() {
  hideGameUI();
  const run = S.run, total = totalDepth();
  $("campTitle").textContent = `Camp · Expedition #${run.num}`;
  $("campTotal").innerHTML = `${fmt(total)} <small>metres deep</small>`;
  const m = modPercent(run.settings || defaultSettings);
  const tags = [];
  if (run.settings) { if (!run.settings.names) tags.push("names off"); if (!run.settings.borders) tags.push("borders off"); if (run.settings.clock) tags.push("60s clock"); }
  $("campSub").textContent = dateLabel(run.day) + (m ? ` · hard mode +${Math.round(m * 100)}% (${tags.join(", ")})` : "");
  $("campList").innerHTML = S.prompts.map((p, i) => {
    const a = S.answers[i] || { tier: null, depth: 0, label: "", match: "" };
    const badge = a.tier != null ? `<span class="badge b${a.tier}">${TNAME[a.tier]}</span>` : `<span class="badge bx">No match</span>`;
    const name = a.tier != null ? a.match : a.label || "No pin";
    const fact = a.tier != null ? factFor(a) : "";
    const gems = p.F.length ? `Abyssal answers: <em>${esc(shuffle(p.F, seeded("camp-" + p.id + run.day)).slice(0, 3).join(", "))}</em>` : "";
    return `<li><div class="q">${i + 1}. ${esc(p.text)}</div><div class="a">${badge}<b>${esc(name)}</b><span class="d">+${fmt(a.depth)} m</span></div>
      <div class="f">${fact ? esc(fact) + " · " : ""}${gems}</div></li>`;
  }).join("");
  show($("camp"));
  tickNext();
}
function tickNext() {
  clearInterval(tickNext.h);
  const upd = () => {
    const n = new Date(); const m = new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1);
    let s = Math.max(0, Math.round((m - n) / 1000));
    const pad = (x) => String(x).padStart(2, "0");
    $("campNext").textContent = `Next expedition in ${pad(Math.floor(s / 3600))}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`;
    if (s === 0) location.reload();
  };
  upd(); tickNext.h = setInterval(upd, 1000);
}
function shareText() {
  const run = S.run;
  const sq = S.answers.map((a) => (a && a.tier != null ? TSQ[a.tier] : "⬛")).join("");
  return `Fathom #${run.num} 🌊\n${sq}\n${fmt(totalDepth())} m deep`;
}

/* ───────────── learn waters ───────────── */
const LEARN = [
  ["Pacific Ocean", ["North Pacific Ocean", "South Pacific Ocean"]], ["Atlantic Ocean", ["North Atlantic Ocean", "South Atlantic Ocean"]],
  ["Indian Ocean", ["Indian Ocean"]], ["Arctic Ocean", ["Arctic Ocean"]], ["Southern Ocean", ["Southern Ocean"]],
  ["Mediterranean Sea", ["Mediterranean Sea"]], ["Black Sea", ["Black Sea"]], ["Caspian Sea", ["Caspian Sea"]], ["Red Sea", ["Red Sea"]],
  ["Baltic Sea", ["Baltic Sea"]], ["North Sea", ["North Sea"]], ["Caribbean Sea", ["Caribbean Sea"]], ["South China Sea", ["South China Sea"]],
  ["Arabian Sea", ["Arabian Sea"]], ["Sea of Japan", ["Sea of Japan"]], ["Tasman Sea", ["Tasman Sea"]], ["Bering Sea", ["Bering Sea"]],
  ["Gulf of Mexico", ["Gulf of Mexico"]], ["Hudson Bay", ["Hudson Bay"]], ["Persian Gulf", ["Persian Gulf"]], ["Bay of Bengal", ["Bay of Bengal"]],
  ["Strait of Gibraltar", ["Strait of Gibraltar"]], ["English Channel", ["English Channel"]], ["Mozambique Channel", ["Mozambique Channel"]],
  ["Lake Superior", ["Lake Superior"]], ["Lake Victoria", ["Lake Victoria"]], ["Lake Baikal", ["Lake Baikal"]], ["Lake Titicaca", ["Lago Titicaca"]],
  ["Great Salt Lake", ["Great Salt Lake"]], ["Dead Sea", ["Dead Sea"]], ["Lake Tanganyika", ["Lake Tanganyika"]], ["Lake Michigan", ["Lake Michigan"]],
  ["Lake Geneva", ["Lake Geneva"]], ["Lake Ladoga", ["Lake Ladoga"]], ["Lake Malawi", ["Lake Malawi"]], ["Great Bear Lake", ["Great Bear Lake"]],
  ["Nile", ["Nile"]], ["Amazon River", ["Amazonas", "Amazon River"]], ["Mississippi River", ["Mississippi"]], ["Yangtze", ["Chang Jiang", "Yangtze", "Yangtze River"]],
  ["Danube", ["Danube", "Donau"]], ["Ganges", ["Ganges"]], ["Congo River", ["Congo"]], ["Volga", ["Volga"]], ["Rhine", ["Rhine", "Rhein", "Rhin"]],
  ["Mekong", ["Mekong", "Lancang"]], ["Murray River", ["Murray"]], ["Zambezi", ["Zambezi"]], ["Yenisey", ["Yenisey"]], ["Mackenzie River", ["Mackenzie"]],
  ["Orinoco", ["Orinoco"]], ["Indus", ["Indus"]],
];
function startLearn() {
  S.mode = "learn"; S.run = null; S.answers = [];
  const rnd = Math.random;
  S.learn = { list: shuffle(LEARN, rnd).slice(0, 15), i: 0, mistakes: 0, t0: null, ms: 0 };
  show($("home"), false); show($("camp"), false); show($("modal"), false);
  $("expInfo").textContent = "Learn waters";
  S.phase = "learn"; pin = null; hl = null; resetView();
  show($("bottomBar"), false); show($("resultCard"), false); show($("promptCard")); show($("timer"));
  renderDots(); learnPrompt();
  clearInterval(S.timer); S.timer = setInterval(() => { if (S.learn.t0) { S.learn.ms = Date.now() - S.learn.t0; $("timer").textContent = "⏱ " + (S.learn.ms / 1000).toFixed(1) + "s"; } }, 100);
  $("timer").textContent = "⏱ 0.0s"; $("timer").classList.remove("low");
}
function learnPrompt() {
  const L = S.learn;
  $("pinNo").textContent = `Find ${L.i + 1} of ${L.list.length}`;
  $("promptText").textContent = L.list[L.i][0];
  renderTotal();
  needsDraw = true;
}
function learnTap(lon, lat) {
  const L = S.learn; if (!L.t0) L.t0 = Date.now();
  const pr = probe(lon, lat), target = L.list[L.i];
  const acc = target[1].map(norm);
  const hit = !pr.land && pr.cands.some((f) => acc.includes(f.nn));
  if (hit) {
    toast(`✓ ${target[0]}`, "good");
    hl = acc.flatMap(featsFor); needsDraw = true; setTimeout(() => { if (S.mode === "learn") { hl = null; needsDraw = true; } }, 900);
    L.i++;
    if (L.i >= L.list.length) { learnDone(); return; }
    learnPrompt();
  } else {
    L.mistakes++; renderTotal();
    toast(pr.land ? "That's land." : `Not quite — that's ${pr.label}.`, "bad");
  }
}
function learnDone() {
  clearInterval(S.timer); const L = S.learn; L.ms = Date.now() - L.t0;
  const best = store("fathom.learnBest") || null, score = L.ms + L.mistakes * 5000;
  const isBest = !best || score < best.score;
  if (isBest) store("fathom.learnBest", { score, ms: L.ms, mistakes: L.mistakes });
  hideGameUI();
  $("campTitle").textContent = "Learn waters · done";
  $("campTotal").innerHTML = `${(L.ms / 1000).toFixed(1)} <small>seconds</small>`;
  $("campSub").textContent = `${L.mistakes} wrong tap${L.mistakes === 1 ? "" : "s"} (+5s each)${isBest ? " · new best!" : best ? ` · best ${(best.ms / 1000).toFixed(1)}s with ${best.mistakes} wrong` : ""}`;
  $("campList").innerHTML = L.list.map((t) => `<li><div class="a"><b>${esc(t[0])}</b></div></li>`).join("");
  $("campNext").textContent = ""; clearInterval(tickNext.h);
  $("btnShare").dataset.learn = `Fathom · Learn waters 🌊\n${(L.ms / 1000).toFixed(1)}s, ${L.mistakes} wrong taps`;
  show($("camp"));
}

/* ───────────── screens & modals ───────────── */
function hideGameUI() {
  stopTimer(); clearInterval(S.timer);
  show($("promptCard"), false); show($("bottomBar"), false); show($("resultCard"), false); show($("timer"), false);
}
function openHome() {
  stopTimer();
  const t = today(), run = store("fathom.daily." + t.key);
  $("homeExp").textContent = `Expedition #${t.num} · ${t.date.toLocaleDateString(undefined, { day: "numeric", month: "long" })}`;
  $("btnDaily").textContent = run && run.done ? "See today's camp" : run && run.answers && run.answers.length ? "Continue daily expedition" : "Play daily expedition";
  const st = store("fathom.stats");
  $("statsLine").textContent = st ? `🔥 ${st.streak}-day streak · ${st.played} expedition${st.played === 1 ? "" : "s"} · best ${fmt(st.best)} m` : "";
  show($("camp"), false); show($("modal"), false); show($("home"));
  $("btnDaily").focus({ preventScroll: true });
}
function openModal(html) {
  $("modalBody").innerHTML = html + `<div class="closeRow"><button class="secondary" id="mClose">Close</button></div>`;
  show($("modal")); $("mClose").onclick = () => show($("modal"), false); $("mClose").focus();
}
function howTo() {
  openModal(`<h2>How to play Fathom</h2>
  <p>Each day is an <b>expedition</b> of five prompts. Answer each one by dropping a pin on a body of water — an ocean, sea, gulf, strait, lake or river. Everyone gets the same five prompts on the same day.</p>
  <ul><li>Tap the map to place a pin, tap again to move it. Drag to pan, scroll or pinch to zoom.</li>
  <li>Press <b>Drop pin</b> to lock it in. One answer per prompt.</li>
  <li>Several answers fit every prompt. The <b>less obvious</b> the water body, the <b>deeper</b> you dive.</li></ul>
  <h3>How deep an answer takes you</h3>
  <div class="rar">
    <span class="badge b0">Common</span><span>The one everybody thinks of first</span><b>50 m</b>
    <span class="badge b1">Uncommon</span><span></span><b>125 m</b>
    <span class="badge b2">Rare</span><span></span><b>250 m</b>
    <span class="badge b3">Elusive</span><span></span><b>375 m</b>
    <span class="badge b4">Abyssal</span><span>The gem. Every prompt has at least one</span><b>500 m</b>
  </div>
  <p>A wrong answer adds no depth. Rivers count when your pin is on or right beside the line; lakes, seas and straits count anywhere inside them. Pins on land can't be dropped.</p>
  <h3>Harder?</h3>
  <p>Open <b>Difficulty</b> to hide the name under your pin (+10%), hide country borders (+20%) or play against a 60-second clock (+5%). The bonus applies when the whole expedition is played that way.</p>
  <h3>Other modes</h3>
  <p><b>Practice round</b> — one prompt, no score kept. <b>Learn waters</b> — a name appears, you tap it as fast as you can.</p>`);
}
function settingsModal() {
  const locked = S.run && S.mode === "daily" && !S.run.done && S.answers.length > 0;
  const row = (key, title, sub) => `<div class="opt"><div>${title}<small>${sub}</small></div>
    <button class="switch" role="switch" data-k="${key}" aria-checked="${settings[key]}" ${locked ? "disabled" : ""}></button></div>`;
  openModal(`<h2>Difficulty</h2>
  <p>Harder settings carry you deeper. The bonus counts only if you play the whole expedition that way.</p>
  ${row("names", "Show name under pin", "Turn off for +10% depth")}
  ${row("borders", "Show country borders", "Turn off for +20% depth")}
  <div class="opt"><div>60-second clock<small>Turn on for +5% depth. Your pin drops itself when time runs out.</small></div>
    <button class="switch" role="switch" data-k="clock" aria-checked="${settings.clock}" ${locked ? "disabled" : ""}></button></div>
  ${locked ? "<p class='sub'>Locked while today's expedition is in progress.</p>" : ""}`);
  document.querySelectorAll("#modalBody .switch").forEach((b) => b.addEventListener("click", () => {
    const k = b.dataset.k; settings[k] = !settings[k]; b.setAttribute("aria-checked", settings[k]); store("fathom.settings", settings); needsDraw = true;
    if (S.run && S.mode === "daily" && !S.run.done && S.answers.length === 0) S.run.settings = Object.assign({}, settings);
  }));
}

/* ───────────── input ───────────── */
const ptrs = new Map();
let drag = null, pinch = null;
canvas.addEventListener("pointerdown", (e) => {
  canvas.setPointerCapture(e.pointerId);
  ptrs.set(e.pointerId, { x: e.offsetX, y: e.offsetY });
  tween = null;
  if (ptrs.size === 1) drag = { x: e.offsetX, y: e.offsetY, lon: cam.lon, lat: cam.lat, moved: false };
  else if (ptrs.size === 2) { drag.moved = true; const [a, b] = [...ptrs.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) }; }
});
canvas.addEventListener("pointermove", (e) => {
  if (!ptrs.has(e.pointerId)) return;
  ptrs.set(e.pointerId, { x: e.offsetX, y: e.offsetY });
  if (ptrs.size === 2 && pinch) {
    const [a, b] = [...ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
    zoomAt((a.x + b.x) / 2, (a.y + b.y) / 2, d / pinch.d); pinch.d = d; return;
  }
  if (drag && ptrs.size === 1) {
    const dx = e.offsetX - drag.x, dy = e.offsetY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) > 5) drag.moved = true;
    if (drag.moved) { cam.lon = drag.lon - dx / cam.s; cam.lat = drag.lat + dy / cam.s; clampCam(); needsDraw = true; }
  }
});
function endPtr(e) {
  const wasTap = drag && !drag.moved && ptrs.size === 1 && e.type === "pointerup";
  ptrs.delete(e.pointerId);
  if (ptrs.size < 2) pinch = null;
  if (wasTap) onTap(e.offsetX, e.offsetY);
  if (ptrs.size === 0) drag = null;
}
canvas.addEventListener("pointerup", endPtr);
canvas.addEventListener("pointercancel", endPtr);
canvas.addEventListener("wheel", (e) => { e.preventDefault(); zoomAt(e.offsetX, e.offsetY, Math.exp(-e.deltaY * (e.ctrlKey ? 0.012 : 0.0018))); }, { passive: false });
function onTap(x, y) {
  const ll = screenToLL(x, y);
  if (Math.abs(ll.lat) > 90) return;
  if (S.mode === "learn" && S.phase === "learn") learnTap(ll.lon, ll.lat);
  else if (S.phase === "placing") setPin(ll.lon, ll.lat);
}
canvas.addEventListener("keydown", (e) => {
  const step = 60 / cam.s;
  const k = e.key;
  if (k === "ArrowLeft") cam.lon -= step; else if (k === "ArrowRight") cam.lon += step;
  else if (k === "ArrowUp") cam.lat += step; else if (k === "ArrowDown") cam.lat -= step;
  else if (k === "+" || k === "=") zoomAt(W / 2, H / 2, 1.4); else if (k === "-" || k === "_") zoomAt(W / 2, H / 2, 1 / 1.4);
  else if (k === "Enter" || k === " ") {
    if (S.phase === "placing") { if (pin && !$("btnDrop").disabled) dropPin(); else if (!pin) setPin(cam.lon, cam.lat); }
    else if (S.phase === "learn") learnTap(cam.lon, cam.lat);
  } else return;
  e.preventDefault(); clampCam(); needsDraw = true;
});
$("zoomIn").onclick = () => zoomAt(W / 2, H / 2, 1.6);
$("zoomOut").onclick = () => zoomAt(W / 2, H / 2, 1 / 1.6);
$("zoomReset").onclick = () => flyTo({ lon: 10, lat: 20, s: startScale() }, 500);
$("btnDrop").onclick = () => dropPin();
$("btnMenu").onclick = () => { if (S.mode === "learn" && S.phase === "learn") clearInterval(S.timer); openHome(); };
$("btnDaily").onclick = startDaily;
$("btnPractice").onclick = () => startPractice();
$("btnLearn").onclick = startLearn;
$("btnHow").onclick = howTo;
$("btnSettings").onclick = settingsModal;
$("btnCampPractice").onclick = () => startPractice();
$("btnCampHome").onclick = openHome;
$("btnCampMap").onclick = () => { show($("camp"), false); };
$("btnShare").onclick = async () => {
  const txt = S.mode === "learn" ? $("btnShare").dataset.learn : shareText();
  try { await navigator.clipboard.writeText(txt); toast("Result copied", "good"); }
  catch (e) { openModal(`<h2>Your result</h2><pre style="white-space:pre-wrap;font:inherit">${esc(txt)}</pre>`); }
};
window.addEventListener("keydown", (e) => { if (e.key === "Escape") show($("modal"), false); });
window.addEventListener("resize", resize);

/* ───────────── boot ───────────── */
resize(); resetView();
requestAnimationFrame(frame);
openHome();
if (!store("fathom.seen")) { store("fathom.seen", 1); setTimeout(howTo, 250); }
window.__fathom = { cam, probe, S, PROMPTS, dailyPrompts, today, startDaily, startPractice, setPin, dropPin }; // handy for debugging
})();
