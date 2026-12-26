# Gallery Glow portfolio assets

From the local Gallery Glow project (version 1.1), December 2026.

- `live/<id>.webp`, `<id>-thumb.webp`: paintings from `Gallery Glow/Artworks`. All are
  public domain or CC0; sources and rights are in `Tools/Art/SOURCES.md`.
- `live/<id>-flow.webp`: the app's motion maps, `Flow<id>.png`. They are data, not
  pictures: each channel tells the shader what is sky, water or wind-blown. 720 × 408,
  WebP quality 88; much lower and block edges will show up as motion.
- `home.webp`: `docs/assets/gallery-home-1600.webp`.
- `artist.webp`: cropped from `app-store-assets/release-1.1-9/03-the-artists.png`.
- `icon.png`: the `FiveOClock` app icon, resized. `icon-{back,middle,front}.webp` are
  the layers of the tvOS image stack, so the page can shift them apart.
- `social.jpg`: 1200 × 630 share card, laid out for the portfolio from the assets above.

The moving painting and the ambient scenes are WebGL ports of the app's Metal
shaders: `components/projects/living-gallery-shader.ts` and `ambient-scene.tsx`.
