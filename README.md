# Fathom — a pirate's atlas of seas, lakes & rivers


"I have been addicted to <https://farflung.game/> so I decided I wanted to build my own game too. You can have fun trying to memorize all the different bodies of water in the world!! However, it isn't as fun as naming countries LOL. I decided since I now have the infrastructure to be able to game-ify the process learning any area in the world, I can add other games like naming the different provinces in China (which is in the game contrary to the nature of the game). I love travelling so it would be a fun way to try and learn all the different places that I am going to go to through this concept. If you visit here again and it is no longer a water naming game... you'll know why." - Nathan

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
