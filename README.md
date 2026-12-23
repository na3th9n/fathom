# Fathom — a pirate's atlas of seas, lakes & rivers

**Play it: <https://fathom-seven-pi.vercel.app>**

A learn-the-map game on an old sea chart. Pick a voyage, then tap the named ocean, sea, strait, lake, river,
Japanese prefecture, Chinese province or city. Learn mode gives hints; Master mode gives 3 lives.

```
npm install
npm run dev          # play locally
npm run build        # production build
npm run fetch:data && npm run build:data   # optional: regenerate map data from Natural Earth
```

Map data: [Natural Earth](https://www.naturalearthdata.com/) (public domain). AI agents: read [AGENTS.md](AGENTS.md).
Licensed MIT.
