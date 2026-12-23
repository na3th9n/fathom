# AGENTS.md — guide for AI agents working on Fathom

Fathom is a pirate-sea-chart "learn the map" game (inspired by farflung.game): the player picks a **deck**, a prompt names
a feature (ocean, sea, strait, lake, river, Japanese prefecture, Chinese province, city), and the player taps it on the map.
Static site, no backend. The name "Fathom" was chosen by the AI; the user was offered a rename and has not picked one.

## Stack
Vite + TypeScript + MapLibre GL JS (v6, `import * as maplibregl`). Fonts: Pirata One, IM Fell English (@fontsource).
Commands: `npm run dev` (port 5173, or `npx vite --port N`), `npm run build` (tsc + vite), `npm run fetch:data` (download
Natural Earth into gitignored `tools/src`), `npm run build:data` (regenerate `public/data/*.json`).
`public/data` is committed, so the game runs without re-fetching.

## Layout
- `tools/decks.mjs` — water decks (`GROUPS`, `DECKS`). Items: `"Name"`, `["Label","NameA|NameB"]`, `["Label","Name",{near:[lon,lat]}]`.
- `tools/build-data.mjs` — merges/simplifies Natural Earth into `public/data/{land,borders,water,regions,cities,decks}.json`.
  Also builds Japan/China decks (`jp-*`, `cn-*`): provinces, cities, capitals, province+capital "pairs" (12 sampled per run).
  Hand-fixed: five oceans are a hard-coded tiling (`OCEANS`), Japan capitals missing from NE (`CAP_FIX`), `Shenyeng→Shenyang`.
  Build prints unresolved deck item names; fix names in decks.mjs until it reports none.
- `src/data.ts` — loads JSON, indexes (`byId`, rivers/lakes/seas/narrow, regions, cities). Types `Water`, `Item`, `Deck`, `City`.
- `src/hit.ts` — **own hit-testing** (point-in-polygon, line pixel-distance), not `queryRenderedFeatures`. `pick` (water),
  `pickRegion` (province), `nearestCity`, `km`. Pick order: rivers → lakes → narrow straits → seas (smallest first).
- `src/chart.ts` — MapLibre style/layers (sea, wave pattern, land, borders, water, `regions`, `cities`) and feature-state
  (`st`: hover/ok/bad/hint, `deck`). Ids are routed to the right source via `registerIds`; `showRegions(country)` filters layers.
- `src/main.ts` — UI + game loop: atlas, `startRun`, `buildSequence`, `evaluate` (verdict per item type), `onCorrect/onWrong`,
  hints (Spyglass; auto after 2 misses), results. Debug handle (dev only): `window.__fathom`.
- `src/audio.ts` WebAudio synth sounds (untested by ear); `art.ts` SVG art/icons; `thumbs.ts` canvas deck thumbnails; `style.css`.
- `legacy/` — first prototype (daily 5-prompt game), kept for reference only.

## Game rules
Learn mode: hints, no penalty. Every item is asked exactly once (no requeue): wrong taps count as misses but the run ends when each item has been found once. Tapping an already-found item is a free no-op ("Already charted"). Master: 3 lives, no hints. Score = ms + 5000×misses + 4000×hints
(lower better); rank by accuracy. Bests in localStorage `fathom2.best.<deck>.<mode>`; mute in `fathom.muted`.
Item types: water kinds, `province`, `city`. Pair decks: an item with `pair` is followed by its capital prompt.

## Adding things
- Water deck: add to `tools/decks.mjs`, run `npm run build:data`, check no unresolved names.
- Country province/city decks: extend `COUNTRIES` in `build-data.mjs` (needs admin-1 in `tools/src/a1_*.geojson` and the
  fetch script) and add the country to `fetch-sources.mjs`.
- Chart colors live in `PAL` in `chart.ts`; keep the parchment/ink palette so it stays on-theme.

## Play-feel rules (user requests)
- Only the current deck's items are hoverable/clickable (`deckSet` in main.ts); everything else is grayed (`chart.setActive`).
- A wrong tap flashes red, then stays gray (`gone`) until the next correct answer; re-tapping a gray item costs nothing.
- Each correct answer gets the next pastel in `OK_COLORS` (Farflung-style; `strong()` makes a darker twin for rivers, city dots and the outline of found provinces) (feature-state `col`) plus a small gold-coin burst.
- Five Oceans draws faint dashed boundary lines (`src/oceans.ts`, mirror of `OCEANS` in build-data.mjs). The ocean
  tiling is crude rectangles — a better shape-following split would be a good improvement.
- Audio is primed on the first pointerdown and routed through a master gain + compressor.

## Process (follow it: `docs/PROCESS.md`)
- Bugs start with a failing test. Commit through the pre-commit hook, never `--no-verify`.
- Before pushing, run `npm run review` (independent Opus review; allow 10 minutes), fix every 🟥, then push. The pre-push hook enforces it.
- CI must be green before anything merges to `main`.

## Tests
- `npm test` (vitest, `tests/data.test.ts`): every deck item resolves to real data, Five Oceans has exactly 5, Japan 47 / China 31,
  hit-testing and km-distance sanity. Run after any change to `tools/` or `src/hit.ts`/`src/data.ts`.
- `tests/play-all.js` — **plays every deck to the end** (Learn with wrong taps, then Master with none) in the real page, using
  the game's own click path. Open `npm run dev` at `/?fast` (fast mode: no animations, microtask timers, no records saved),
  bring the browser pane to the front (hidden panes throttle timers), run the script (it takes ~50 s; start it without awaiting
  and poll `window.__playReport`; don't edit files meanwhile or Vite will reload the page). Expect `problems: "PASS"`.
  It also lists "tinyItems" that need ≥4.5 extra zoom levels to hit (informational). Run it after ANY change to decks, data,
  hit-testing or the game loop. It has already caught: polygon rivers crashing hit-testing, provinces overlapping
  (Ningxia inside Inner Mongolia), and a mislabelled deck.
- `npm run test:browser` (Playwright, `tests/browser/`): timing bugs (Spyglass, last life, leaving a run), corrupt
  localStorage, and `tests/play-all.js` headless. Starts its own dev server on port 5299. Run after any game-loop change.
- `tests/smoke-browser.js`: paste into the console of `npm run dev` to play a whole deck with misses; asserts the progress
  total never changes (regression for the "1 of 6" bug — requeued misses must not bump `total`) and returns "PASS".
- Always check phone width too (resize to 375x812): top bar, ribbon, toast, collapsed legend bar, Spyglass above it.

## Non-choosable things and outlines
- Lakes/rivers that are not in the current deck are hatched (diagonal black/gray, `lake-hatch` layer + `hatch` image) or grayed
  (rivers); tapping a hatched lake is a free no-op toast ("Hatched waters"). Everything choosable gets a faint outline:
  `deck-outline-lake` (dashed, above land) and `deck-outline-sea` (under land); Five Oceans also has `ocean-lines`.
- Every deck hatches the open water it does not define (`sea-hatch` world layer + `sea-restore`, which paints the deck's own
  seas back with a baked sea+waves tile; `chart.setSeaMask(true)` in `startRun`). Tapping hatched water is a free no-op
  ("Hatched waters"). Province/city decks (Japan, China) also hatch all land outside the country (`land-hatch`, with
  `region-base` painting the country back); tapping it is a free no-op ("Hatched ground", `neutral` verdict in `evaluate`).
- Decks must list exactly what the card says: "The Five Great Lakes" has 5 items; bays/rivers are in "Great Lakes Bays & Rivers".
- `pickRegion` returns the smallest containing region (provinces overlap after simplification).

## Legend, wrong-tap arrow, coins, streaks
- `#legend` (index.html, `renderLegend` in main.ts) sits bottom-right on desktop; drag its top-left grip to resize (size saved in
  localStorage `fathom.legend`); on phones it is a bottom bar. Top half = charted (coloured dot per answer), bottom half = still to find
  (alphabetical, current prompt highlighted). `--leg-h` only positions the Spyglass button on phones; on desktop Spyglass stays bottom-centre.
- Wrong tap: `showAim` draws an arrow toward the nearest point of the target and "N km" (`distToItem` in hit.ts).
- Coins are an SVG `<symbol id="coinFace">` in index.html, spun with CSS `scaleX`. `coinBurst` (every hit; bigger at streak ≥3),
  `coinStorm` (full-screen shower at streak 5, 10, … and a huge one on finishing). Sounds: `good(streak)` climbs a pentatonic
  ladder, `streak(3|5)` arpeggios, `jackpot()` on finish (audio.ts).

## Gotchas
- Values going into `innerHTML` must pass through `esc` (top of main.ts), even ones from our own JSON.
- Delayed callbacks in the game loop must check `run === r` (the run they started in): the player can leave or restart at any time.
- The Spyglass glow owns its item's state until `stopGlow()` is called; call that before setting the item's state yourself.
- `window.__fathom` exists only in dev builds. `npm run dev` is local only; use `npm run dev:lan` to test from a phone.
- `CLAUDE.md` is a symlink to `AGENTS.md`: edit `AGENTS.md`. `docs/private/` is gitignored: never commit or quote it.
- MapLibre worker must be loaded via `?url` import + `setWorkerUrl` (see top of `chart.ts`); `optimizeDeps.exclude` in vite config.
- Zoom `interpolate` must be top-level in MapLibre expressions (river width).
- When testing by script, wait for `fitBounds` animations (≈1.5 s) before clicking, or coordinates are off.
- Sea polygons overlap land; highlighted seas draw under the land layer on purpose.

## Known gaps / ideas
Master mode, mobile layout for the new decks and sounds are not thoroughly tested. `water.json` is ~4 MB. Border lines can
clutter province decks. More countries (admin-1) would reuse the Japan/China pipeline.
Data: Natural Earth (public domain). Code license: MIT.
