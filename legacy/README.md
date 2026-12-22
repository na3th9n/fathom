# Fathom

A daily water-geography game, inspired by Farflung but for oceans, seas, lakes and rivers.
Five prompts a day — drop a pin on a body of water. The rarer the answer, the deeper you dive.

- **Daily expedition**: same five prompts for everyone, seeded by local date. Progress and stats live in `localStorage`.
- **Practice round** and **Learn waters** (tap-the-name, timed).
- **Hard mode**: hide the name under your pin (+10%), hide borders (+20%), 60 s clock (+5%).

## Run

Static files, no dependencies:

    python3 -m http.server 8137   # then open http://localhost:8137

## Editing prompts

Prompts live in `prompts.js`. Each lists water-body names (as in Natural Earth) in five rarity tiers
(C, U, R, E, F = Abyssal gem). After editing run:

    node tools/build.mjs

which regenerates `data.js` from `tools/src/*.geojson` and fails if any name doesn't resolve to a real
feature or a prompt has no gem.

Map data: Natural Earth (public domain).
