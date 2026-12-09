# Querno portfolio assets

Sourced from the local Querno project (https://querno.vercel.app), October 2026:

- `icon.svg`: `site/public/favicon.svg`, the entangled block Q.
- `editor-{light,dark}.webp`, `library-{light,dark}.webp`: `site/public/shots/*.jpg`, captured from the real app at 2×, resized to 2000 px wide and encoded as WebP.

Fonts in `app/fonts/`, under the GUST Font License:

- `latin-modern/lmroman*.woff2`: the OpenType files from Querno's `site/public/fonts/`, converted to WOFF2 with fontTools, keeping every mapped character except the Private Use Area (hinting, kerning and ligatures kept).
- `latinmodern-math-subset.woff2`: Latin Modern Math 1.959 from GUST (https://www.gust.org.pl/projects/e-foundry/lm-math), subset with fontTools to Latin letters, digits, math italics, π, ∑, ∞ and basic operators, keeping its MATH table.
