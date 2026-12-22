// Paste into the browser console of a running dev server (npm run dev). Plays Five Oceans with a wrong tap on every
// item and asserts the progress counter never changes its total. Returns a list of problems (empty = pass).
(async () => {
  const f = window.__fathom, m = f.map, cv = m.getCanvas(), sleep = (t) => new Promise((r) => setTimeout(r, t));
  const click = (lng, lat) => { const p = m.project([lng, lat]), b = cv.getBoundingClientRect(), o = { clientX: b.left + p.x, clientY: b.top + p.y, bubbles: true }; for (const t of ["mousedown", "mouseup", "click"]) cv.dispatchEvent(new MouseEvent(t, o)); };
  const spots = { "Pacific Ocean": [-150, 10], "Atlantic Ocean": [-35, 20], "Indian Ocean": [75, -20], "Arctic Ocean": [60, 76], "Southern Ocean": [0, -62] };
  const problems = [], totals = new Set();
  f.startRun(f.data.decks.find((x) => x.id === "five-oceans")); await sleep(2200);
  for (let i = 0; i < 14 && f.run && !f.run.over; i++) {
    const cur = f.run.cur.label, wrong = Object.keys(spots).find((k) => k !== cur);
    if (i < 5) { click(...spots[wrong]); await sleep(150); }
    click(...spots[cur]); await sleep(900);
    totals.add(document.getElementById("progText").textContent.split(" of ")[1]);
  }
  if (totals.size !== 1 || [...totals][0] !== "5") problems.push("progress total changed or is not 5: " + [...totals]);
  if (document.getElementById("legendCount").textContent !== "5 of 5 charted" && !f.run?.over) problems.push("legend: " + document.getElementById("legendCount").textContent);
  return problems.length ? problems : "PASS";
})();
