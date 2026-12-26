# Ramelli portfolio assets

December 2026.

- `phone/*-{light,dark}.webp`, `ipad/compare-{light,dark}.webp`: the iPhone and iPad app.
  These are **rendered from the app's own Swift code on Linux**, with a stand-in for UIKit
  (`preview/render` in the local `ramelli-linux` tools). They are not captures from a
  device, so system materials such as Liquid Glass are approximate. Replace them with
  simulator captures when a Mac is at hand. The conversations are the app's samples.
- `web/home-{light,dark}.webp`: the live site, https://ramelli.chat/chat, as a guest,
  captured December 26, 2026.
- `icon-{light,dark}.png`: the app icon, resized.
- `social.jpg`: 1200 × 630 share card, laid out for the portfolio from the assets above.

The dots in "While it works" are drawn live from `lib/ramelli-globe.ts`, copied from
Ramelli's own `globe.ts`. Model makers' marks come from LobeHub Icons (MIT).
