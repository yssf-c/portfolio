# Mugshot portfolio assets

From the local Mugshot project (version 3), December 2026.

- `drinks/*.webp`: the app's own shelf of cut-out drinks, `app/assets/shelf/`. The
  photographs are from Unsplash and CC0 sources; credits are in the app's
  `app/assets/sample/ATTRIBUTION.md`. `shelf.webp` is all 22 in one strip, for the picker.
- `app/{sheet,sheet-dark,camera,poster}.webp`: app screens from `site/assets/`.
- `app/{day,caffeine}.webp`: cropped from the store pictures
  `store/pictures/iphone/{4-day,6-caffeine}.png`.
- `icon.png`: the app icon, `AppIcon-1024`, resized.
- `social.jpg`: 1200 × 630 share card, laid out for the portfolio from the assets above.

The prints on the page are not images. `lib/halftone.ts` is a port of the app's
`Halftone.c`, and makes them in the browser from the drinks. A photo a visitor
picks is read locally and never uploaded.

`privacy.html` and `support.html` are linked from the store listing. Keep them.
