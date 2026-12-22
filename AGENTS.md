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
  hints (Spyglass; auto after 2 misses), results. Debug handle: `window.__fathom`.
- `src/audio.ts` WebAudio synth sounds (untested by ear); `art.ts` SVG art/icons; `thumbs.ts` canvas deck thumbnails; `style.css`.
- `legacy/` — first prototype (daily 5-prompt game), kept for reference only.

## Game rules
Learn mode: hints, no penalty, missed items requeued once. Master: 3 lives, no hints. Score = ms + 5000×misses + 4000×hints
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
- Each correct answer gets the next colour in `OK_COLORS` (feature-state `col`) plus a small gold-coin burst.
- Five Oceans draws faint dashed boundary lines (`src/oceans.ts`, mirror of `OCEANS` in build-data.mjs). The ocean
  tiling is crude rectangles — a better shape-following split would be a good improvement.
- Audio is primed on the first pointerdown and routed through a master gain + compressor.

## Gotchas
- MapLibre worker must be loaded via `?url` import + `setWorkerUrl` (see top of `chart.ts`); `optimizeDeps.exclude` in vite config.
- Zoom `interpolate` must be top-level in MapLibre expressions (river width).
- When testing by script, wait for `fitBounds` animations (≈1.5 s) before clicking, or coordinates are off.
- Sea polygons overlap land; highlighted seas draw under the land layer on purpose.

## Known gaps / ideas
Master mode, mobile layout for the new decks and sounds are not thoroughly tested. `water.json` is ~4 MB. Border lines can
clutter province decks. More countries (admin-1) would reuse the Japan/China pipeline.
Data: Natural Earth (public domain). Code license: MIT.
