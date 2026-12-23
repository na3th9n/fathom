import "./style.css";
import * as maplibregl from "maplibre-gl";
import { loadData, labelPoint, type Data, type Deck, type Item } from "./data";
import { createChart, OK_COLORS, type Chart } from "./chart";
import { pick, pickRegion, nearestCity, km, distToItem } from "./hit";
import { sound, primeAudio } from "./audio";
import { compassRose, ship, serpent, icons, xMark } from "./art";
import { drawThumb } from "./thumbs";

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const app = $("app"), atlas = $("atlas"), hud = $("hud"), promptEl = $("prompt"), actions = $("actions");
const coarse = matchMedia("(pointer: coarse)").matches;

type Mode = "learn" | "master";
interface Run {
  deck: Deck; mode: Mode; queue: Item[]; total: number; done: number; misses: number; hints: number; lives: number;
  t0: number; ms: number; streak: number; bestStreak: number; cur: Item | null; curMiss: number;
  missed: Set<string>; requeued: Set<string>; over: boolean; locked: boolean; hinted: boolean; first: number;
}
interface Best { score: number; ms: number; misses: number; rank: string }

let data: Data, chart: Chart, map: maplibregl.Map;
let mode: Mode = localStorage.getItem("fathom2.mode") === "master" ? "master" : "learn";
let run: Run | null = null;
let labels: maplibregl.Marker[] = [];
let hoverId: string | null = null;
let clockTimer = 0;

const shuffle = <T,>(a: T[]) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const sample = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
const fmtTime = (ms: number) => { const s = ms / 1000; return `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, "0")}`; };
const bestKey = (d: Deck, m: Mode) => `fathom2.best.${d.id}.${m}`;
const getBest = (d: Deck, m: Mode): Best | null => { try { const b = JSON.parse(localStorage.getItem(bestKey(d, m)) || "null"); return Number.isFinite(b?.score) && Number.isFinite(b?.ms) ? b : null; } catch { return null; } };
const KIND_WORD: Record<string, string> = { ocean: "ocean", sea: "sea", bay: "bay", gulf: "gulf", strait: "strait", channel: "channel", sound: "sound", fjord: "fjord", lagoon: "lagoon", reef: "reef", inlet: "inlet", lake: "lake", reservoir: "reservoir", river: "river", province: "province", city: "city" };

/** Escape text before it goes into innerHTML. Use it for every value that isn't fixed markup. */
const esc = (t: string) => t.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/* ───────────── boot ───────────── */
async function boot() {
  $("loadRose").innerHTML = compassRose(110);
  $("rose").innerHTML = compassRose(118);
  document.querySelector(".title-rose")!.innerHTML = compassRose(210);
  data = await loadData((p) => { $("loadBar").style.width = `${p * 85}%`; });
  chart = createChart($("map"), data);
  map = chart.map;
  await chart.ready;
  chart.registerIds(data.regions.map((r) => r.id), "regions");
  chart.registerIds(data.cities.map((c) => c.id), "cities");
  $("loadBar").style.width = "100%";
  addDecorations();
  buildAtlas();
  wireUi();
  map.on("mousemove", onMove);
  map.on("mouseout", () => setHover(null));
  map.on("click", onClick);
  map.on("zoom", () => document.querySelectorAll(".deco").forEach((e) => e.classList.toggle("hide", map.getZoom() > 4.3)));
  showWorld(false);
  setTimeout(() => $("loading").classList.add("done"), 250);
  setTimeout(() => $("loading").remove(), 1000);
}

function showWorld(animate = true) {
  const wide = innerWidth > 820;
  map.fitBounds([[-180, -58], [180, 78]], { padding: { top: 70, bottom: wide ? 60 : innerHeight * 0.58, left: 40, right: wide ? 450 : 40 }, duration: animate ? 1400 : 0, maxZoom: 3 });
}

function addDecorations() {
  const mk = (html: string, lng: number, lat: number, cls = "deco") => {
    const el = document.createElement("div"); el.className = cls; el.innerHTML = html;
    new maplibregl.Marker({ element: el, rotationAlignment: "viewport", pitchAlignment: "viewport" }).setLngLat([lng, lat]).addTo(map);
  };
  mk(ship, -42, 33); mk(ship, 78, -22); mk(ship, 158, -34);
  mk(serpent, -150, -22); mk(serpent, -22, -34); mk(serpent, -100, -46);
  mk(`<div class="deco-text">Here be dragons</div>`, 62, -45, "deco");
  mk(`<div class="deco-text">Mare Incognitum</div>`, -138, 8, "deco");
}

/* ───────────── atlas ───────────── */
function buildAtlas() {
  const list = $("deckList"); list.innerHTML = "";
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { const c = e.target as HTMLCanvasElement; io.unobserve(c); const deck = data.decks.find((d) => d.id === c.dataset.deck)!; requestAnimationFrame(() => drawThumb(c, data, deck)); } }), { root: document.querySelector(".atlas-inner"), rootMargin: "200px" });

  for (const g of data.groups) {
    const decks = data.decks.filter((d) => d.group === g.id);
    const sec = document.createElement("section");
    sec.innerHTML = `<div class="group-title"><h2>${esc(g.title)}</h2></div><p class="group-blurb">${esc(g.blurb)}</p>`;
    const subs = [...new Set(decks.map((d) => d.sub))];
    for (const sub of subs) {
      if (sub) { const t = document.createElement("div"); t.className = "sub-title"; t.textContent = sub; sec.append(t); }
      const grid = document.createElement("div"); grid.className = "grid";
      const ds = decks.filter((d) => d.sub === sub);
      ds.forEach((d, i) => {
        const wide = !sub && (ds.length % 2 === 1 && i === 0);
        const card = document.createElement("button"); card.className = "card" + (wide ? " wide" : ""); card.dataset.deck = d.id;
        if (wide) card.style.gridColumn = "1 / -1";
        card.innerHTML = `<canvas data-deck="${esc(d.id)}"></canvas><span class="count">${d.items.length}</span><span class="best" hidden></span>
          <div class="meta"><h3>${esc(sub ? d.title.replace(sub + " · ", "") : d.title)}</h3><p>${esc(d.blurb)}</p></div><span class="ico">${icons[d.icon] || ""}</span>`;
        card.onclick = () => startRun(d);
        grid.append(card); io.observe(card.querySelector("canvas")!);
      });
      sec.append(grid);
    }
    list.append(sec);
  }
  refreshBest();
}
function refreshBest() {
  document.querySelectorAll<HTMLElement>(".card").forEach((c) => {
    const d = data.decks.find((x) => x.id === c.dataset.deck)!, b = getBest(d, mode), el = c.querySelector<HTMLElement>(".best")!;
    el.hidden = !b; if (b) el.textContent = `★ ${fmtTime(b.ms)}`;
  });
  $("modeLearn").setAttribute("aria-selected", String(mode === "learn"));
  $("modeMaster").setAttribute("aria-selected", String(mode === "master"));
}

/* ───────────── a run ───────────── */
function startRun(deck: Deck) {
  endRunUi();
  const seq = buildSequence(deck);
  run = { deck, mode, queue: seq, total: seq.length, done: 0, misses: 0, hints: 0, lives: 3, t0: 0, ms: 0, streak: 0, bestStreak: 0, cur: null, curMiss: 0, missed: new Set(), requeued: new Set(), over: false, locked: true, hinted: false, first: seq.length };
  chart.clearSt(); clearLabels(); hoverId = null;
  deckSet = new Set(deck.items.flatMap(idsOf)); gone = new Set(); found = new Map(); foundIds = new Set();
  chart.setDeck([...deckSet]);
  chart.setActive(true);
  seaMaskOn = true; chart.setSeaMask(true);   // every deck: water it does not ask for is hatched
  chart.showOceanLines(deck.id === "five-oceans");
  chart.showRegions(deck.region ?? null, [...deckSet].filter((id) => data.cityById.has(id)));
  chart.setBorders(mode === "learn");
  atlas.classList.add("away"); app.classList.add("playing");
  hud.hidden = false; promptEl.hidden = false; actions.hidden = mode !== "learn";
  $("deckName").textContent = deck.title; $("modeName").textContent = mode === "learn" ? "Learn" : "Master";
  const lives = $("lives"); lives.hidden = mode !== "master"; lives.innerHTML = Array.from({ length: 3 }, () => icons.heart).join("");
  $("clock").textContent = "0:00.0"; $("combo").hidden = true;
  const wide = innerWidth > 820;
  legend.hidden = false; legend.classList.toggle("collapsed", !wide); renderLegend();
  map.fitBounds([[deck.bounds[0], deck.bounds[1]], [deck.bounds[2], deck.bounds[3]]], { padding: { top: 190, bottom: wide ? 100 : legend.offsetHeight + 40, left: 50, right: wide ? legend.offsetWidth + 50 : 30 }, duration: FAST ? 0 : 1500, maxZoom: 9 });
  clearInterval(clockTimer);
  clockTimer = window.setInterval(() => { if (run && run.t0 && !run.over) { run.ms = performance.now() - run.t0; $("clock").textContent = fmtTime(run.ms); } }, 100);
  updateProgress(); nextItem(true);
}

/** `?fast` in the URL skips animations and shortens delays so automated playthroughs (tests/play-all.js) run quickly. */
const FAST = new URLSearchParams(location.search).has("fast");
const wait = (ms: number) => (FAST ? 1 : ms);
/** game-flow timer; in fast mode it is a microtask so a background tab cannot throttle it */
const later = (fn: () => void, ms: number) => (FAST ? queueMicrotask(fn) : void setTimeout(fn, ms));
let found = new Map<string, { text: string; col: string }>();
let foundIds = new Set<string>();
let deckSet = new Set<string>();
let seaMaskOn = false;   // open water outside the deck is hatched, so tapping it is a free no-op
let gone = new Set<string>();
const idsOf = (it: Item): string[] => (it.pair ? [...it.ids, ...it.pair.ids] : it.ids);
function ungray() { if (gone.size) chart.setSt([...gone], null); gone = new Set(); }

function buildSequence(deck: Deck): Item[] {
  let pool = shuffle(deck.items);
  if (deck.sample) pool = pool.slice(0, deck.sample);
  return pool.flatMap((it) => (it.pair ? [it, it.pair] : [it]));
}

function promptWords(it: Item): [string, string] {
  if (it.type === "province") return [`Find the ${it.noun || "province"}`, it.label];
  if (it.type === "city") return [it.reveal ? "Now find its capital" : it.of ? `Capital of ${it.of}` : "Find the city", it.label];
  return [`Find the ${KIND_WORD[it.type] || "water"}`, it.label];
}

function nextItem(first = false) {
  if (!run) return;
  const r = run, it = run.queue.shift();
  if (!it) { finish(true); return; }
  run.cur = it; run.curMiss = 0; run.hinted = false;
  const rb = promptEl.querySelector(".ribbon")!;
  const [kind, big] = promptWords(it);
  $("promptKind").textContent = kind; $("promptName").textContent = big;
  rb.classList.remove("pop"); void (rb as HTMLElement).offsetWidth; rb.classList.add("pop");
  later(() => { r.locked = false; }, first ? 900 : 0);
}

const legend = document.getElementById("legend")!;
const clampN = (v: number, a: number, b: number) => Number.isFinite(v) ? Math.max(a, Math.min(b, v)) : a;
function applyLegendSize(w?: number, h?: number) {
  let saved: { w?: number; h?: number } = {};
  try { saved = JSON.parse(localStorage.getItem("fathom.legend") || "null") || {}; } catch { /* corrupt value: use the default size */ }
  const W = clampN(w ?? saved.w ?? 300, 230, Math.min(620, innerWidth * 0.55)), H = clampN(h ?? saved.h ?? innerHeight * 0.52, 190, innerHeight - 200);
  legend.style.setProperty("--lw", W + "px"); legend.style.setProperty("--lh", H + "px"); return { w: W, h: H };
}
function wireLegendResize() {
  const grip = document.getElementById("legendGrip")!;
  applyLegendSize();
  grip.onpointerdown = (e) => {
    e.preventDefault(); grip.setPointerCapture(e.pointerId);
    const sx = e.clientX, sy = e.clientY, w0 = legend.offsetWidth, h0 = legend.offsetHeight; let last = { w: w0, h: h0 };
    grip.onpointermove = (ev) => { last = applyLegendSize(w0 + (sx - ev.clientX), h0 + (sy - ev.clientY)); };
    grip.onpointerup = grip.onpointercancel = () => { grip.onpointermove = grip.onpointerup = grip.onpointercancel = null; localStorage.setItem("fathom.legend", JSON.stringify(last)); };
  };
  addEventListener("resize", () => applyLegendSize());
}
function renderLegend() {
  if (!run) return;
  const left = new Map<string, Item>();
  for (const it of [...(run.cur ? [run.cur] : []), ...run.queue]) if (!found.has(it.label) && !left.has(it.label)) left.set(it.label, it);
  $("legFound").innerHTML = [...found.values()].map((f) => `<span style="--c:${f.col}">${esc(f.text)}</span>`).join("") || `<em style="opacity:.55;font-size:13px">Nothing charted yet…</em>`;
  const names = [...left.values()].sort((a, b) => a.label.localeCompare(b.label));
  $("legLeft").innerHTML = names.map((it) => `<span${run!.cur && it.label === run!.cur.label ? ' class="cur"' : ""}>${esc(it.label)}</span>`).join("");
  $("legendCount").textContent = `${found.size} of ${found.size + left.size} charted`;
  document.documentElement.style.setProperty("--leg-h", legend.hidden ? "0px" : legend.offsetHeight + "px");
}

function updateProgress() {
  if (!run) return;
  renderLegend();
  const pct = (run.done / run.total) * 100;
  $("progBar").style.width = `${pct}%`; $("progText").textContent = `${run.done} of ${run.total}`;
}

const tolCity = () => (coarse ? 44 : 30);
interface Verdict { neutral?: boolean; title?: string; right: boolean; flash?: string; text: string; head?: string }

function evaluate(item: Item, lng: number, lat: number): Verdict {
  const z = map.getZoom(), country = run!.deck.region;
  if (item.type === "city") {
    const pool = data.cities.filter((c) => c.country === country && deckSet.has(c.id)), n = nearestCity(pool, lng, lat, z);
    const target = data.cityById.get(item.ids[0])!;
    if (n && n.city.id === target.id && n.px <= tolCity()) return { right: true, text: "" };
    if (n && n.px <= tolCity()) return { right: false, flash: n.city.id, text: `That's ${n.city.name}.` };
    if (!pickRegion(data, lng, lat, country!)) return { right: false, neutral: true, title: "Hatched ground", text: "Nothing charted here. Not part of this voyage." };
    const d = km([lng, lat], [target.lng, target.lat]);
    const brg = (Math.atan2(target.lng - lng, target.lat - lat) * 180) / Math.PI;
    const dir = ["north", "north-east", "east", "south-east", "south", "south-west", "west", "north-west"][Math.round(((brg + 360) % 360) / 45) % 8];
    return { right: false, head: sample(["Not here!", "Cold, matey!", "Wrong tack!"]), text: `Sail ${dir} — about ${Math.round(d / 10) * 10 || 5} km.` };
  }
  if (item.type === "province") {
    const r = pickRegion(data, lng, lat, country!);
    if (r && deckSet.has(r.id)) return { right: item.ids.includes(r.id), flash: r.id, text: `That's ${r.name}.` };
    if (!r) return { right: false, neutral: true, title: "Hatched ground", text: "Nothing charted here. Not part of this voyage." };
    return { right: false, text: `${r.name} isn't one of these.` };
  }
  const p = pick(data, lng, lat, z, coarse ? 13 : 7), cands = p.cands.filter((c) => deckSet.has(c.id)), top = cands[0];
  const offDeck = p.cands.find((c) => !deckSet.has(c.id) && (c.kind === "lake" || c.kind === "reservoir" || c.kind === "river"));
  if (!top && offDeck) return { right: false, neutral: true, text: `${offDeck.name} is hatched: not part of this voyage.` };
  const dry = p.land || p.cands.some((c) => c.kind === "lake" || c.kind === "reservoir" || c.kind === "river");
  return { right: cands.some((c) => item.ids.includes(c.id)), flash: top?.id, text: top ? `That's ${top.name}.` : dry ? "That's dry land." : "Nothing to find in these waters." , neutral: !top && !dry && seaMaskOn };
}

function onClick(e: maplibregl.MapMouseEvent) {
  if (!run || run.over || run.locked || !run.cur) return;
  if (!run.t0) run.t0 = performance.now();
  const item = run.cur;
  setHover(null);
  const v = evaluate(item, e.lngLat.lng, e.lngLat.lat);
  if (!v.right && v.flash && foundIds.has(v.flash)) { toast("good", "Already charted", "That one is done. Find the next."); return; }
  if (v.neutral) { toast("bad", v.title ?? "Hatched waters", seaMaskOn && !v.text.includes("is hatched") ? "Nothing charted here. Not part of this voyage." : v.text); return; }
  if (!v.right && v.flash && gone.has(v.flash)) { toast("bad", "Already ruled out", "Try somewhere else."); return; }
  if (v.right) onCorrect(item, e.point.x, e.point.y); else onWrong(item, v, e.point.x, e.point.y, e.lngLat);
}

function onCorrect(item: Item, x: number, y: number) {
  const r = run!; r.locked = true; stopGlow?.();
  const firstTime = !found.has(item.label), col = OK_COLORS[found.size % OK_COLORS.length];
  ungray(); chart.setOk(item.ids, col); addLabel(item);
  item.ids.forEach((id) => foundIds.add(id));
  if (firstTime) { found.set(item.label, { text: item.reveal ?? item.label, col }); r.done++; }   // progress counts distinct items only
  r.streak++; r.bestStreak = Math.max(r.bestStreak, r.streak);
  sound.good(r.streak - 1); celebrate(x, y, r.streak); ripple(x, y); toast("good", sample(["Aye!", "Spot on!", "Shipshape!", "Well charted!", "Yo ho!"]), item.label);
  const combo = $("combo"); if (r.streak >= 3) { combo.hidden = false; combo.textContent = `${r.streak} in a row!`; combo.style.animation = "none"; void combo.offsetWidth; combo.style.animation = ""; } else combo.hidden = true;
  updateProgress();
  later(() => { if (run !== r || r.over) return; if (!r.queue.length) finish(true); else nextItem(); }, 750);
}

function onWrong(_item: Item, v: Verdict, x: number, y: number, ll: { lng: number; lat: number }) {
  const r = run!, item = _item;
  r.misses++; r.curMiss++; r.streak = 0; r.missed.add(item.label); $("combo").hidden = true;
  if (v.flash && chart.getSt(v.flash) !== "ok") {
    const id = v.flash; gone.add(id); chart.setSt([id], "bad");
    setTimeout(() => { if (run === r && gone.has(id)) chart.setSt([id], "gone"); }, 650);
  }
  stampX(x, y); showAim(item, x, y, ll); sound.bad(); navigator.vibrate?.(60);
  const rb = promptEl.querySelector(".ribbon")!; rb.classList.remove("shake"); void (rb as HTMLElement).offsetWidth; rb.classList.add("shake");
  toast("bad", v.head || sample(["Arr, not quite!", "Blimey!", "Shiver me timbers!", "Avast!", "Wrong tack!"]), v.text);
  if (r.mode === "master") {
    r.lives--; const hearts = $("lives").querySelectorAll("svg"); hearts[r.lives]?.classList.add("lost");
    if (r.lives <= 0) { r.locked = true; later(() => { if (run === r) finish(false); }, 700); return; }
  } else if (r.curMiss >= 2 && !r.hinted) { setTimeout(() => { if (run === r && r.cur === item && !r.locked) hint(true); }, 500); }
}

/** Ends the Spyglass glow, if one is running. Called before anything else changes the glowing item's state. */
let stopGlow: (() => void) | null = null;
function hint(auto = false) {
  if (!run || run.over || run.locked || !run.cur || run.mode !== "learn" || stopGlow) return;
  const item = run.cur;
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const id of item.ids) {
    const w = data.byId.get(id), c = data.cityById.get(id);
    const b = w ? w.b : c ? [c.lng - 0.8, c.lat - 0.8, c.lng + 0.8, c.lat + 0.8] : null;
    if (!b) continue; x0 = Math.min(x0, b[0]); y0 = Math.min(y0, b[1]); x1 = Math.max(x1, b[2]); y1 = Math.max(y1, b[3]);
  }
  if (x0 > x1) return;   // nothing to point at
  run.hints++; run.hinted = true; sound.hint();
  const span = Math.max(x1 - x0, y1 - y0);
  map.fitBounds([[x0, y0], [x1, y1]], { padding: { top: 200, bottom: 120, left: 80, right: 80 }, duration: 900, maxZoom: Math.max(map.getZoom(), span < 8 ? 5.5 : 4) });
  const ids = item.ids, rest = found.has(item.label) ? "ok" : null;   // a requeued item goes back to its charted colour
  chart.setSt(ids, "hint");
  let on = true; const blink = setInterval(() => { on = !on; chart.setSt(ids, on ? "hint" : rest); }, 380);
  const end = setTimeout(() => stopGlow?.(), 2600);
  stopGlow = () => { clearInterval(blink); clearTimeout(end); stopGlow = null; chart.setSt(ids, rest); };
  if (auto) toast("good", "A little help…", "Watch the glow.");
}

function finish(win: boolean) {
  if (!run || run.over) return;
  const r = run; r.over = true; r.locked = true; clearInterval(clockTimer);
  if (!r.t0) r.t0 = performance.now(); r.ms = performance.now() - r.t0;
  chart.setBorders(true); legend.hidden = true; document.documentElement.style.setProperty("--leg-h", "0px");
  const base = r.first, acc = base / (base + r.misses + r.hints);
  const rank = !win ? "Landlubber" : acc >= 0.97 ? "Admiral of the Seven Seas" : acc >= 0.88 ? "Captain" : acc >= 0.75 ? "First Mate" : acc >= 0.55 ? "Deckhand" : "Landlubber";
  let record = false;
  const score = r.ms + r.misses * 5000 + r.hints * 4000;
  if (win) {
    const b = getBest(r.deck, r.mode);
    if (!FAST && (!b || score < b.score)) { record = true; localStorage.setItem(bestKey(r.deck, r.mode), JSON.stringify({ score, ms: r.ms, misses: r.misses, rank } satisfies Best)); }
    sound.win(); sound.jackpot(); coins();
  } else sound.lose();
  const missedList = [...r.missed];
  setTimeout(() => {
    if (run !== r) return;   // the player already left or started another run
    const el = $("results"); el.hidden = false;
    el.innerHTML = `<div class="scroll">
      <div class="kicker">${win ? (r.mode === "master" ? "Master voyage complete" : "Voyage complete") : "Ye've run aground!"}</div>
      <h2>${rank}</h2>
      <p class="sub">${esc(r.deck.title)}${win ? "" : ` — ${r.done} of ${r.first} charted before the hull gave way`}</p>
      ${record ? `<div class="record">New record!</div>` : ""}
      <div class="facts"><div><b>${fmtTime(r.ms)}</b><small>Time</small></div><div><b>${r.misses}</b><small>Wrong taps</small></div><div><b>${r.bestStreak}</b><small>Best streak</small></div></div>
      ${missedList.length ? `<div class="missed"><h3>Waters that tripped ye</h3><div class="chips">${missedList.map((m) => `<span>${esc(m)}</span>`).join("")}</div></div>` : `<p class="sub">Not a single wrong tap. The sea bows to ye.</p>`}
      <div class="row-btns"><button class="btn" id="rAgain">Sail again</button><button class="btn alt" id="rBack">Back to atlas</button></div></div>`;
    $("rAgain").onclick = () => { const d = r.deck; startRun(d); };
    $("rBack").onclick = backToAtlas;
  }, win ? wait(1100) : wait(500));
}

function endRunUi() {
  $("results").hidden = true; $("results").innerHTML = "";
  clearInterval(clockTimer); stopGlow?.(); setHover(null);
}
function backToAtlas() {
  endRunUi(); run = null; legend.hidden = true; document.documentElement.style.setProperty("--leg-h", "0px");
  chart.clearSt(); clearLabels(); chart.setBorders(true); chart.setDeck([]); chart.setActive(false); seaMaskOn = false; chart.setSeaMask(false); chart.showOceanLines(false); chart.showRegions(null); gone = new Set();
  hud.hidden = true; promptEl.hidden = true; actions.hidden = true;
  atlas.classList.remove("away"); app.classList.remove("playing");
  refreshBest(); showWorld();
}

/* ───────────── hover ───────────── */
let moveQueued = false, lastMove: maplibregl.MapMouseEvent | null = null;
function onMove(e: maplibregl.MapMouseEvent) {
  if (!run || run.over || run.locked || coarse || run.cur?.type === "city") return;
  lastMove = e; if (moveQueued) return; moveQueued = true;
  requestAnimationFrame(() => {
    moveQueued = false; if (!lastMove || !run || run.over || !run.cur) return;
    const { lng, lat } = lastMove.lngLat;
    if (run.cur.type === "province") { const r = pickRegion(data, lng, lat, run.deck.region!); setHover(r && deckSet.has(r.id) ? r.id : null); return; }
    setHover(pick(data, lng, lat, map.getZoom(), 7).cands.find((c) => deckSet.has(c.id))?.id ?? null);
  });
}
function setHover(id: string | null) {
  if (id === hoverId) return;
  if (hoverId && chart.getSt(hoverId) === "hover") chart.setSt([hoverId], null);
  hoverId = id;
  if (id && chart.getSt(id) === null) chart.setSt([id], "hover"); else if (id) hoverId = null;
}

/* ───────────── little effects ───────────── */
function addLabel(item: Item) {
  const text = item.reveal ?? item.label;
  let at: [number, number] | null = null, best: import("./data").Water | undefined;
  for (const id of item.ids) {
    const c = data.cityById.get(id); if (c) { at = [c.lng, c.lat]; break; }
    const w = data.byId.get(id); if (w && (!best || w.area >= best.area)) best = w;
  }
  if (!at && best) at = labelPoint(best);
  if (!at) return;
  const el = document.createElement("div"); el.className = "ribbon-label" + (data.cityById.has(item.ids[0]) ? " city" : ""); el.textContent = text;
  labels.push(new maplibregl.Marker({ element: el, anchor: data.cityById.has(item.ids[0]) ? "bottom" : "center", offset: data.cityById.has(item.ids[0]) ? [0, -10] : [0, 0] }).setLngLat(at).addTo(map));
}
function clearLabels() { labels.forEach((m) => m.remove()); labels = []; }

let toastT = 0;
function toast(kind: "good" | "bad", head: string, body: string) {
  const t = $("toast"); t.className = kind; t.innerHTML = `<b>${esc(head)}</b><span>${esc(body)}</span>`; t.hidden = false;
  t.style.animation = "none"; void t.offsetWidth; t.style.animation = "";
  clearTimeout(toastT); toastT = window.setTimeout(() => (t.hidden = true), kind === "bad" ? 1900 : 1100);
}
function stampX(x: number, y: number) {
  const d = document.createElement("div"); d.className = "stamp-x"; d.style.left = x + "px"; d.style.top = y + "px"; d.innerHTML = xMark;
  $("fx").append(d); setTimeout(() => d.remove(), 1400);
}
function ripple(x: number, y: number) {
  for (const c of ["", "r2", "r3"]) { const d = document.createElement("div"); d.className = "ripple " + c; d.style.left = x + "px"; d.style.top = y + "px"; $("fx").append(d); setTimeout(() => d.remove(), 1500); }
}
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
function makeCoin(size: number, shade: boolean): HTMLElement {
  const c = document.createElement("div"); c.className = "coin" + (shade ? " shade" : ""); c.style.width = c.style.height = size + "px";
  c.style.setProperty("--fl", rnd(0.45, 0.95).toFixed(2) + "s"); c.style.setProperty("--fd", (-rnd(0, 1)).toFixed(2) + "s");
  c.innerHTML = '<svg viewBox="0 0 64 64"><use href="#coinFace"/></svg>'; $("fx").append(c); return c;
}
/** coins fly out of a point */
function coinBurst(x: number, y: number, n: number, min: number, max: number) {
  for (let i = 0; i < n; i++) {
    const size = rnd(min, max), c = makeCoin(size, true), h = size / 2;
    const a = rnd(0, Math.PI * 2), v = rnd(70, 190), dx = Math.cos(a) * v, dy = Math.sin(a) * v - rnd(60, 130);
    c.animate([
      { transform: `translate(${x - h}px, ${y - h}px) scale(.4)`, opacity: 1 },
      { transform: `translate(${x - h + dx}px, ${y - h + dy}px) scale(1)`, opacity: 1, offset: 0.4 },
      { transform: `translate(${x - h + dx * 1.2}px, ${y - h + dy + 220}px) scale(.85)`, opacity: 0 },
    ], { duration: rnd(1000, 1700), easing: "cubic-bezier(.2,.7,.4,1)", fill: "forwards" }).onfinish = () => c.remove();
  }
}
/** a downpour of big coins over the whole screen */
function coinStorm(n: number, min: number, max: number, spread = 1800) {
  const W = innerWidth, H = innerHeight;
  const f = document.createElement("div"); f.className = "gold-flash"; $("fx").append(f); setTimeout(() => f.remove(), 1200);
  for (let i = 0; i < n; i++) {
    const size = rnd(min, max), c = makeCoin(size, false), x = rnd(-size / 2, W - size / 2), drift = rnd(-120, 120), rot = rnd(-25, 25);
    c.animate([
      { transform: `translate(${x}px, ${-size - 20}px) rotate(${rot}deg)` },
      { transform: `translate(${x + drift}px, ${H + 40}px) rotate(${-rot}deg)` },
    ], { duration: rnd(1700, 3400), delay: rnd(0, spread), easing: "cubic-bezier(.35,.1,.7,.95)", fill: "both" }).onfinish = () => c.remove();
  }
}
function celebrate(x: number, y: number, streak: number) {
  if (FAST) return;
  const big = innerWidth > 820 ? 1 : 0.7;
  if (streak >= 5 && streak % 5 === 0) { coinBurst(x, y, 24, 40 * big, 70 * big); coinStorm(70, 60 * big, 110 * big, 1200); sound.streak(5); sound.coin(26); }
  else if (streak >= 3) { coinBurst(x, y, 12 + Math.min(streak, 4) * 5, 34 * big, 62 * big); sound.streak(3); sound.coin(12); }
  else { coinBurst(x, y, 12, 28 * big, 46 * big); sound.coin(5); }
}
function coins() { if (FAST) return; sound.coin(40); coinStorm(innerWidth > 820 ? 200 : 110, 70, 140, 2200); }

/** wrong tap: an arrow towards the real thing and how far away it is */
function fmtKm(k: number): string {
  const r = k < 10 ? Math.max(1, Math.round(k)) : k < 100 ? Math.round(k / 5) * 5 : k < 1000 ? Math.round(k / 10) * 10 : Math.round(k / 50) * 50;
  return r.toLocaleString("en-US");
}
function showAim(item: Item, x: number, y: number, ll: { lng: number; lat: number }) {
  const d = distToItem(data, item.ids, ll.lng, ll.lat);
  if (!isFinite(d.km)) return;
  const p = map.project(d.to), ang = Math.atan2(p.y - y, p.x - x);
  const dir = document.createElement("div"); dir.className = "aim-dir"; dir.style.left = x + "px"; dir.style.top = y + "px"; dir.style.transform = `rotate(${ang}rad)`;
  dir.innerHTML = '<svg viewBox="0 0 92 28"><path d="M2 14H80M64 3 84 14 64 25" fill="none" stroke="#4a3220" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/><path d="M2 14H80M64 3 84 14 64 25" fill="none" stroke="#e6b030" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const W = innerWidth, H = innerHeight, tx = Math.max(70, Math.min(W - 70, x + Math.cos(ang) * 140)), ty = Math.max(150, Math.min(H - 190, y + Math.sin(ang) * 140));
  const lab = document.createElement("div"); lab.className = "aim-km"; lab.style.left = tx + "px"; lab.style.top = ty + "px";
  lab.innerHTML = d.km < 1 ? "So close!" : `${fmtKm(d.km)} km<small>${d.km < 150 ? "Warm — almost!" : "that way"}</small>`;
  $("fx").append(dir, lab); setTimeout(() => { dir.remove(); lab.remove(); }, 3400);
}

/* ───────────── ui wiring ───────────── */
function wireUi() {
  $("btnBack").innerHTML = icons.back; $("btnSound").innerHTML = sound.muted ? icons.mute : icons.sound;
  (document.querySelector("#btnHint .ico") as HTMLElement).innerHTML = icons.spy;
  addEventListener("pointerdown", () => primeAudio(), { once: true });
  wireLegendResize();
  $("legendToggle").onclick = () => { const c = legend.classList.toggle("collapsed"); $("legendToggle").setAttribute("aria-expanded", String(!c)); document.documentElement.style.setProperty("--leg-h", legend.offsetHeight + "px"); };
  $("btnBack").onclick = backToAtlas;
  $("btnSound").onclick = () => { $("btnSound").innerHTML = sound.toggle() ? icons.mute : icons.sound; };
  $("btnHint").onclick = () => hint(false);
  const setMode = (m: Mode) => { mode = m; localStorage.setItem("fathom2.mode", m); refreshBest(); };
  $("modeLearn").onclick = () => setMode("learn"); $("modeMaster").onclick = () => setMode("master");
  $("atlasToggle").onclick = () => atlas.classList.toggle("collapsed");
  addEventListener("keydown", (e) => { if (e.key === "Escape" && run && $("results").hidden) backToAtlas(); });
  if (import.meta.env.DEV) (window as any).__fathom = { get run() { return run; }, get found() { return found; }, evaluate: (it: Item, lng: number, lat: number) => evaluate(it, lng, lat), setMode: (m: Mode) => { mode = m; }, data, map, chart, pick: (lng: number, lat: number) => pick(data, lng, lat, map.getZoom()), startRun, decks: data.decks };
}

boot().catch((err) => { console.error(err); $("loading").innerHTML = `<p>Something went wrong unrolling the charts.</p><p style="font-size:16px">${esc(String(err))}</p>`; });
