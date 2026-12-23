// Plays EVERY deck to the end in the real page and reports problems. Open the dev server with ?fast
// (e.g. http://localhost:5173/?fast), paste this into the console. Optional: window.PLAY_ONLY = ["great-lakes"].
// Per deck it checks: each item can actually be hit by a click, the run ends exactly when the last item is solved,
// progress total never changes, the legend/found count matches, and a Master run with no mistakes wins.
(async () => {
  while (!window.__fathom) await new Promise((r) => setTimeout(r, 100));
  const f = window.__fathom, m = f.map, cv = m.getCanvas(), sleep = () => new Promise((r) => { const c = new MessageChannel(); c.port1.onmessage = () => r(); c.port2.postMessage(0); }); // not throttled in background tabs
  const click = (lng, lat) => { const p = m.project([lng, lat]), b = cv.getBoundingClientRect(), o = { clientX: b.left + p.x, clientY: b.top + p.y, bubbles: true }; for (const t of ["mousedown", "mouseup", "click"]) cv.dispatchEvent(new MouseEvent(t, o)); };
  const waitFor = async (fn, ms = 4000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (fn()) return true; await sleep(5); } return false; };
  const inView = (lng, lat) => { const p = m.project([lng, lat]), b = cv.getBoundingClientRect(); return p.x > 20 && p.y > 20 && p.x < b.width - 20 && p.y < b.height - 20; };

  function candidates(item) {
    const pts = [];
    const addPath = (path, step) => { for (let i = 0; i < path.length; i += step) pts.push(path[i]); };
    const ids = item.ids;
    for (const id of ids) {
      const c = f.data.cityById.get(id); if (c) { pts.push([c.lng, c.lat]); continue; }
      const w = f.data.byId.get(id); if (!w) continue;
      if (w.polys) for (const poly of w.polys) {
        const [x0, y0, x1, y1] = poly.reduce((b, ring, i) => i ? b : ring.reduce((bb, p) => [Math.min(bb[0], p[0]), Math.min(bb[1], p[1]), Math.max(bb[2], p[0]), Math.max(bb[3], p[1])], b), [1e9, 1e9, -1e9, -1e9]);
        for (let i = 1; i <= 9; i++) for (let j = 1; j <= 9; j++) pts.push([x0 + ((x1 - x0) * i) / 10, y0 + ((y1 - y0) * j) / 10]);
        addPath(poly[0], Math.max(1, Math.floor(poly[0].length / 40)));
      }
      if (w.lines) for (const l of w.lines) addPath(l, Math.max(1, Math.floor(l.length / 60)));
    }
    return pts;
  }
  // A point only counts if it is still correct when the click lands up to ~4px off (checks a 13-point pattern) (a real player is not that exact).
  const sturdy = (item, p) => { const px = m.project(p); return [[0, 0], [4, 0], [-4, 0], [0, 4], [0, -4], [3, 3], [-3, 3], [3, -3], [-3, -3], [1.5, 0], [-1.5, 0], [0, 1.5], [0, -1.5]].every(([dx, dy]) => { const ll = m.unproject([px.x + dx, px.y + dy]); return f.evaluate(item, ll.lng, ll.lat).right; }); };
  const subsample = (arr, n) => (arr.length <= n ? arr : Array.from({ length: n }, (_, i) => arr[Math.floor((i * arr.length) / n)]));
  // Finds a click for the item at the deck's starting view, or else zooms in like a player would. Returns {p, zoomIn}.
  function solvePoint(item, deck) {
    const fit = () => m.fitBounds([[deck.bounds[0], deck.bounds[1]], [deck.bounds[2], deck.bounds[3]]], { padding: { top: 190, bottom: 100, left: 50, right: 350 }, duration: 0, maxZoom: 9 });
    fit(); const base = m.getZoom(), all = candidates(item);
    for (const p of all.filter((q) => inView(q[0], q[1]))) if (f.evaluate(item, p[0], p[1]).right && sturdy(item, p)) return { p, zoomIn: 0 };
    const sample = subsample(all, 90);
    for (const dz of [1.5, 3, 4.5, 6, 7.5]) for (const q of sample) {
      m.jumpTo({ center: q, zoom: Math.min(11, base + dz) });
      if (f.evaluate(item, q[0], q[1]).right && sturdy(item, q)) return { p: q, zoomIn: dz };
    }
    fit(); return null;
  }
  // a tap that is a real miss: not correct, and not on hatched ground (those taps are free no-ops)
  function wrongPoint(item) {
    const b = cv.getBoundingClientRect();
    for (let gy = 1; gy < 12; gy++) for (let gx = 1; gx < 12; gx++) {
      const ll = m.unproject([(b.width * gx) / 12, (b.height * gy) / 12]), v = f.evaluate(item, ll.lng, ll.lat);
      if (!v.right && !v.neutral) return [ll.lng, ll.lat];
    }
    return null;
  }

  const warnings = [];
  async function play(deck, mode, withMisses) {
    const problems = [], tag = `${deck.id} [${mode}${withMisses ? "+misses" : ""}]`;
    f.setMode(mode); f.startRun(deck);
    if (!(await waitFor(() => f.run && f.run.cur && !f.run.locked))) return [`${tag}: run never became playable`];
    const first = f.run.first, totals = new Set(), solved = new Set(); let guard = 0, i = 0, last = null;
    while (f.run && !f.run.over && guard++ < first * 4 + 10) {
      if (!(await waitFor(() => !f.run || f.run.over || (f.run.cur && !f.run.locked)))) { problems.push(`${tag}: stuck locked`); break; }
      if (!f.run || f.run.over) break;
      const it = f.run.cur, sol = solvePoint(it, deck), sp = sol && sol.p;
      if (sol && sol.zoomIn >= 4.5) warnings.push(`${tag}: "${it.label}" needs +${sol.zoomIn} zoom levels to hit`);
      if (!sp) { problems.push(`${tag}: cannot hit "${it.label}" (no click evaluates as correct)`); break; }
      if (withMisses && i++ % 3 === 0) { const wp = wrongPoint(it); if (wp) { click(...wp); await sleep(15); } }
      if (!f.run || f.run.over) break;
      const doneBefore = f.run.done, zBefore = m.getZoom(); click(...sp); await sleep(15);
      last = { label: it.label, p: sp.map((v) => +v.toFixed(3)), zoomIn: sol.zoomIn, z: +zBefore.toFixed(2), doneBefore, doneAfter: f.run && f.run.done, toast: document.getElementById("toast").innerText.replace(/\n/g, " ") };
      solved.add(it.label); totals.add(document.getElementById("progText").textContent.split(" of ")[1]);
    }
    await sleep(30);
    const r = f.run;
    if (!r || !r.over) problems.push(`${tag}: never finished (cur=${r && r.cur && r.cur.label}, queue=${r && r.queue.length}) last=${JSON.stringify(last)}`);
    else {
      if (r.lives <= 0) problems.push(`${tag}: lost`);
      if (solved.size !== first) problems.push(`${tag}: solved ${solved.size} distinct but deck has ${first}`);
      if (f.found.size !== first) problems.push(`${tag}: legend found ${f.found.size} != ${first}`);
      if (r.done !== first) problems.push(`${tag}: progress done ${r.done} != ${first}`);
    }
    if (totals.size > 1 || (totals.size === 1 && [...totals][0] !== String(first))) problems.push(`${tag}: progress total changed: ${[...totals]} vs ${first}`);
    document.getElementById("results").hidden = true;
    return problems;
  }

  const only = window.PLAY_ONLY, decks = f.data.decks.filter((d) => !only || only.includes(d.id)), report = [], t0 = Date.now();
  for (const d of decks) {
    report.push(...await play(d, "learn", true));
    report.push(...await play(d, "master", false));
  }
  f.setMode("learn");
  return { decks: decks.length, seconds: Math.round((Date.now() - t0) / 1000), problems: report.length ? report : "PASS", tinyItems: [...new Set(warnings.map((w) => w.replace(/ \[.*?\]/, "")))] };
})();
