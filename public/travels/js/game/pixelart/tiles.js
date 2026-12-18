// ═══════════════════════════════════════════════
// PIXELART TILES — All 48 G.* ground tiles at 32×32
// Style A (Emerald / HeartGold crisp DS Pokémon).
//
// Pure integer-grid pixel art ONLY — zero ctx.arc,
// bezierCurveTo, linear/radial gradients, or blur.
// ═══════════════════════════════════════════════

import { G } from '../tiles.js';
import { tileHash } from '../world.js';
import { makeCanvas } from '../sprites.js';
import { HI_TILE, painter, disc, dither, pxLine, hiTint, loTint } from './primitives.js';

// ── Shared Style A grass helpers ──
const GRASS_PAL = ['#74c250', '#86d260', '#5eaa40', '#a2e478', '#4a9032'];
const DARK_PAL = ['#468c4a', '#589e58', '#37763d', '#6db46a', '#295e30'];
const DRY_PAL = ['#c8be6e', '#dad084', '#b0a658', '#e8e09c', '#948a44'];

function grassTuft(p, x, y, dark, mid, tip) {
  // Authentic GBA/DS 5×4 grass blade cluster
  p.P(x, y + 2, dark); p.P(x + 2, y + 2, dark); p.P(x + 4, y + 2, dark);
  p.P(x + 1, y + 1, mid); p.P(x + 2, y + 1, mid); p.P(x + 3, y + 1, mid);
  p.P(x, y + 1, tip); p.P(x + 2, y, tip); p.P(x + 4, y + 1, tip);
  p.R(x + 1, y + 2, 3, 1, dark);
}

function drawGrass32(p, pal, seed, dense = false) {
  // pal = [base, light, shade, highlight, deep]
  p.R(0, 0, 32, 32, pal[0]);
  // Soft organic meadow patches (integer pixel clusters, never boxy checkerboard)
  for (let i = 0; i < 4; i++) {
    const rx = Math.floor(tileHash(seed, i, 11) * 24) + 2;
    const ry = Math.floor(tileHash(seed, i, 12) * 24) + 2;
    const w = Math.min(32 - rx, 4 + Math.floor(tileHash(seed, i, 13) * 6));
    const h = Math.min(32 - ry, 3 + Math.floor(tileHash(seed, i, 14) * 4));
    dither(p, rx, ry, w, h, i % 2 === 0 ? pal[1] : pal[2], 1);
  }
  // Crisp grass tufts
  const n = dense ? 4 : 3;
  for (let i = 0; i < n; i++) {
    const gx = 2 + Math.floor(tileHash(seed, i, 21) * 24);
    const gy = 3 + Math.floor(tileHash(seed, i, 22) * 24);
    grassTuft(p, gx, gy, pal[4], pal[2], pal[3]);
  }
  // Tiny sunlit blade flecks
  for (let i = 0; i < 5; i++) {
    const sx = Math.floor(tileHash(seed, i, 31) * 30) + 1;
    const sy = Math.floor(tileHash(seed, i, 32) * 30) + 1;
    p.P(sx, sy, i % 2 ? pal[3] : pal[1]);
  }
  // Rare clover / wildflower dot
  if (!dense && tileHash(seed, 9, 41) > 0.78) {
    const fx = 6 + Math.floor(tileHash(seed, 9, 42) * 20);
    const fy = 6 + Math.floor(tileHash(seed, 9, 43) * 20);
    p.P(fx, fy, '#fff6d0'); p.P(fx + 1, fy, '#f6d858'); p.P(fx, fy + 1, pal[4]);
  }
}

// Helper for wrapping vertical streaks cleanly inside 0..31 (for waterfall)
function wrapVBar(p, x, y, w, h, c) {
  const y0 = ((y % 32) + 32) % 32;
  if (y0 + h <= 32) {
    p.R(x, y0, w, h, c);
  } else {
    p.R(x, y0, w, 32 - y0, c);
    p.R(x, 0, w, y0 + h - 32, c);
  }
}

// Helper for horizontal wood boards (FLOOR & DOORMAT)
function drawInteriorFloor(p, seed) {
  p.R(0, 0, 32, 32, '#c89a64');
  for (let r = 0; r < 4; r++) {
    const y = r * 8;
    const tone = (tileHash(seed, r, 80) > 0.5) ? '#cc9e68' : '#c4945e';
    p.R(0, y, 32, 7, tone);
    p.R(0, y, 32, 1, '#d8ae78');        // sunlit plank edge
    p.R(0, y + 7, 32, 1, '#986c3c');    // dark plank groove
    // Staggered vertical end joint
    const jx = 2 + Math.floor(tileHash(seed, r, 81) * 26);
    p.R(jx, y, 1, 7, '#986c3c');
    p.P(jx + 1, y + 1, '#e2ba86');
    // Subtle grain streak & brass nail pips
    const gx = (jx + 6) % 24;
    p.R(gx, y + 3, 6, 1, '#d8ae78');
    p.R((gx + 11) % 26, y + 5, 4, 1, '#b68650');
    p.P((jx + 2) % 30, y + 2, '#7c542c');
    p.P((jx + 2) % 30, y + 5, '#7c542c');
  }
}

// ═══════════════════════════════════════════════
// 1. ALL 48 GROUND TILES (32×32)
// ═══════════════════════════════════════════════

export function drawGroundHi(ctx, g, px, py, seed, frame = 0) {
  const p = painter(ctx, px, py);

  switch (g) {
    case G.GRASS:
      drawGrass32(p, GRASS_PAL, seed, false);
      return true;

    case G.GRASS_DARK:
      drawGrass32(p, DARK_PAL, seed, true);
      return true;

    case G.DRY:
      drawGrass32(p, DRY_PAL, seed, false);
      return true;

    case G.SNOW: {
      // Crisp walkable alpine snow: bright blue-white drifts + crystal glints
      p.R(0, 0, 32, 32, '#e6eef8');
      // Soft stepped snowdrift curves
      for (let i = 0; i < 3; i++) {
        const dx = 1 + Math.floor(tileHash(seed, i, 15) * 18);
        const dy = 3 + i * 9 + Math.floor(tileHash(seed, i, 16) * 3);
        const dw = 8 + Math.floor(tileHash(seed, i, 17) * 5);
        p.R(dx, dy, dw, 1, '#ffffff');
        p.R(dx + 1, dy + 1, dw - 2, 1, '#f4f8ff');
        p.R(dx + 2, dy + 2, dw - 2, 1, '#cedcec');
        dither(p, dx + 1, dy + 3, dw - 2, 2, '#d8e4f4', 1);
      }
      // Subtle powder hollows & frost sparkles
      for (let i = 0; i < 6; i++) {
        const sx = 1 + Math.floor(tileHash(seed, i, 18) * 30);
        const sy = 1 + Math.floor(tileHash(seed, i, 19) * 30);
        p.P(sx, sy, i % 2 === 0 ? '#ffffff' : '#bfd0e6');
      }
      if (tileHash(seed, 7, 19) > 0.72) {
        const kx = 6 + Math.floor(tileHash(seed, 8, 19) * 20);
        const ky = 6 + Math.floor(tileHash(seed, 9, 19) * 20);
        p.P(kx, ky, '#ffffff'); p.P(kx - 1, ky, '#f4f8ff'); p.P(kx + 1, ky, '#f4f8ff');
        p.P(kx, ky - 1, '#f4f8ff'); p.P(kx, ky + 1, '#c4d6ec');
      }
      return true;
    }

    case G.DESERT: {
      // Moroccan sand plains: warm wind-sculpted dune ripples
      p.R(0, 0, 32, 32, '#e2c080');
      for (let i = 0; i < 3; i++) {
        const y0 = 4 + i * 10 + Math.floor(tileHash(seed, i, 25) * 3);
        const x0 = 1 + Math.floor(tileHash(seed, i, 26) * 12);
        const w = 10 + Math.floor(tileHash(seed, i, 27) * 8);
        const w1 = Math.min(31 - x0, w);
        p.R(x0, y0, w1, 1, '#f6e2b4');         // sunlit dune crest
        p.R(x0 + 1, y0 + 1, Math.max(1, w1 - 1), 1, '#efd49c');
        p.R(x0 + 1, y0 + 2, Math.max(1, w1 - 1), 1, '#cba462'); // leeward trough
        if (y0 + 3 < 32) dither(p, x0 + 2, y0 + 3, Math.max(1, w1 - 3), 1, '#c09856', 1);
      }
      // Fine desert sand flecks
      for (let i = 0; i < 7; i++) {
        const sx = Math.floor(tileHash(seed, i, 28) * 31);
        const sy = Math.floor(tileHash(seed, i, 29) * 31);
        p.P(sx, sy, i % 2 === 0 ? '#f6e4ba' : '#c69e5c');
      }
      if (tileHash(seed, 9, 29) > 0.84) {
        const px0 = 6 + Math.floor(tileHash(seed, 10, 29) * 18);
        const py0 = 6 + Math.floor(tileHash(seed, 11, 29) * 18);
        p.R(px0, py0, 3, 2, '#b89050'); p.R(px0, py0, 2, 1, '#d4ae6c');
      }
      return true;
    }

    case G.SAND: {
      const base = '#edd89e', hi = '#fcf2cc', lo = '#d8be82';
      p.R(0, 0, 32, 32, base);
      for (let i = 0; i < 3; i++) {
        const rx = 2 + Math.floor(tileHash(seed, i, 71) * 18);
        const ry = 4 + i * 9 + Math.floor(tileHash(seed, i, 72) * 3);
        const rw = 6 + Math.floor(tileHash(seed, i, 73) * 6);
        p.R(rx, ry, rw, 1, hi);
        p.R(rx + 1, ry + 1, rw - 1, 1, lo);
      }
      for (let i = 0; i < 6; i++) {
        const sx = Math.floor(tileHash(seed, i, 75) * 31);
        const sy = Math.floor(tileHash(seed, i, 76) * 31);
        p.P(sx, sy, i % 2 ? hi : lo);
      }
      if (tileHash(seed, 9, 79) > 0.86) {
        p.R(12, 18, 4, 2, '#faf2e6'); p.R(13, 17, 2, 1, '#f0a8a4'); p.R(12, 20, 4, 1, lo);
      }
      return true;
    }

    case G.FLOWERS: {
      drawGrass32(p, GRASS_PAL, seed, false);
      const cols = [
        ['#e84c52', '#ff8888'],
        ['#f6d64a', '#fff4a0'],
        ['#ffffff', '#dceeff'],
        ['#ec82be', '#ffc0e4'],
      ];
      const sway = frame ? 1 : 0;
      for (let i = 0; i < 4; i++) {
        const fx = 4 + ((i * 8 + Math.floor(tileHash(seed, i, 51) * 4)) % 24);
        const fy = 5 + Math.floor(tileHash(seed, i, 52) * 21);
        const [c, hi] = cols[(i + (seed & 3)) & 3];
        // stem + leaf
        p.R(fx, fy + 2, 1, 3, '#3c8430');
        p.P(fx - 1, fy + 3, '#4da03c'); p.P(fx + 1, fy + 4, '#2e6a26');
        // 5×5 blossom
        p.R(fx - 1 + sway, fy - 2, 3, 1, hi);
        p.R(fx - 2 + sway, fy - 1, 5, 3, c);
        p.R(fx - 1 + sway, fy + 2, 3, 1, c);
        p.P(fx - 1 + sway, fy - 1, hi);
        p.R(fx + sway, fy, 1, 1, '#f8cc30');
      }
      return true;
    }

    case G.TULIPS: {
      // Dutch tulip rows: tidy green foliage beds + vivid goblet blooms
      p.R(0, 0, 32, 32, '#54a044');
      dither(p, 0, 0, 32, 32, '#488e3a', 2);
      const ramps = [
        ['#e63848', '#ff7680', '#b42030'], // scarlet
        ['#f6c430', '#ffea80', '#c89216'], // golden yellow
        ['#ee6eb2', '#ffaad8', '#b84080'], // Dutch pink
        ['#f68228', '#ffb668', '#c05612'], // bright orange
      ];
      const [mid, hi, sh] = ramps[Math.abs(seed) % 4];
      for (let row = 0; row < 3; row++) {
        const ty = 4 + row * 10;
        p.R(0, ty + 5, 32, 2, '#3a7830'); // shaded soil furrow
        for (let col = 0; col < 4; col++) {
          const tx = 2 + col * 8;
          // Stem & twin upright tulip leaves
          p.R(tx + 2, ty + 2, 1, 4, '#266626');
          p.R(tx, ty + 3, 2, 2, '#3c8c36');
          p.R(tx + 3, ty + 3, 2, 2, '#347c2e');
          p.P(tx, ty + 2, '#68bc54');
          p.P(tx + 4, ty + 2, '#58aa46');
          // 5×4 tulip goblet cup
          p.R(tx, ty, 5, 2, mid);
          p.R(tx + 1, ty + 2, 3, 1, sh);
          p.P(tx, ty - 1, hi); p.P(tx + 2, ty - 1, hi); p.P(tx + 4, ty - 1, mid);
          p.P(tx + 1, ty, hi); p.P(tx + 3, ty + 1, sh);
        }
      }
      return true;
    }

    case G.TALL: {
      // Classic Pokémon HeartGold/BW tall wild grass (32×32, 2-frame breeze sway)
      p.R(0, 0, 32, 32, '#509e3a');
      dither(p, 0, 0, 32, 32, '#448c32', 2);
      const s = frame ? 1 : 0;
      const wR = (x, y, w, h, c) => {
        const x0 = ((x % 32) + 32) % 32;
        if (x0 + w <= 32) p.R(x0, y, w, h, c);
        else { p.R(x0, y, 32 - x0, h, c); p.R(0, y, x0 + w - 32, h, c); }
      };
      for (let row = 0; row < 4; row++) {
        const by = 3 + row * 8;
        const off = (row & 1) * 4;
        for (let col = 0; col < 4; col++) {
          const bx = (off + col * 8) & 31;
          // dark ground pocket
          wR(bx, by + 3, 6, 2, '#286022');
          // left blade
          wR(bx, by + 1, 2, 3, '#387e2c');
          p.P((bx + s) & 31, by, '#6ec44e');
          p.P((bx - 1 + s + 32) & 31, by - 1, '#98e26c');
          // center tall blade
          wR(bx + 2, by, 2, 4, '#2e6e24');
          wR(bx + 2 + s, by - 2, 2, 2, '#62b644');
          p.P((bx + 2 + s) & 31, by - 3, '#a4ec74');
          // right blade
          wR(bx + 4, by + 1, 2, 3, '#387e2c');
          p.P((bx + 5 + s) & 31, by, '#7ad058');
        }
      }
      return true;
    }

    case G.PATH: {
      const base = '#dab87a', hi = '#e6c88e', lo = '#c8a466';
      p.R(0, 0, 32, 32, base);
      for (let i = 0; i < 4; i++) {
        const rx = Math.floor(tileHash(seed, i, 61) * 24) + 2;
        const ry = Math.floor(tileHash(seed, i, 62) * 24) + 2;
        dither(p, rx, ry, 6, 4, i % 2 ? hi : lo, 1);
      }
      for (let i = 0; i < 6; i++) {
        const sx = 2 + Math.floor(tileHash(seed, i, 65) * 27);
        const sy = 2 + Math.floor(tileHash(seed, i, 66) * 27);
        p.R(sx, sy, 2, 1, i % 3 === 0 ? lo : hi);
        if (i % 3 === 0) p.P(sx, sy - 1, '#f4e2b4');
      }
      return true;
    }

    case G.COBBLE: {
      // Cool neutral DS flagstones
      p.R(0, 0, 32, 32, '#827a72');
      const tones = ['#bab2a8', '#b0a89e', '#c2bab0', '#a8a29a'];
      const rows = [
        [0, 10, 22],
        [4, 15, 25],
        [0, 12, 21],
        [6, 17, 27],
      ];
      for (let r = 0; r < 4; r++) {
        const y = r * 8;
        const cuts = rows[r];
        for (let k = 0; k < cuts.length; k++) {
          const x0 = cuts[k];
          const x1 = k + 1 < cuts.length ? cuts[k + 1] : 32 + cuts[0];
          const w = x1 - x0;
          const drawStone = (sx, sw) => {
            if (sw <= 1) return;
            const h = tileHash(seed, r * 7 + k, sx);
            const base = tones[Math.floor(h * tones.length)];
            const hi = hiTint(base, 0.22);
            const sh = loTint(base, 0.14);
            p.R(sx, y, sw - 1, 7, base);
            p.R(sx, y, sw - 2, 1, hi);        // crisp top bevel
            p.R(sx, y, 1, 6, hi);             // crisp left bevel
            p.R(sx + 1, y + 6, sw - 2, 1, sh); // bottom shade
            if (h > 0.72 && sw > 5) p.R(sx + 2, y + 3, 2, 1, sh);
          };
          if (x1 <= 32) {
            drawStone(x0, w);
          } else {
            drawStone(x0, 32 - x0);
            drawStone(0, x1 - 32);
          }
        }
      }
      return true;
    }

    case G.PLAZA: {
      // Warm Mediterranean 2×2 terracotta square pavers
      p.R(0, 0, 32, 32, '#a46036'); // warm grout
      const tones = ['#e09860', '#d88e56', '#e6a06a', '#dc925c'];
      for (let gy = 0; gy < 2; gy++) {
        for (let gx = 0; gx < 2; gx++) {
          const x = gx * 16, y = gy * 16;
          const h = tileHash(seed, gy * 3 + gx, 44);
          const base = tones[Math.floor(h * tones.length)];
          p.R(x, y, 15, 15, base);
          p.R(x, y, 14, 1, '#f4be8e');        // sunlit top bevel
          p.R(x, y, 1, 14, '#f0b682');        // sunlit left bevel
          p.P(x, y, '#fce0be');               // corner specular
          p.R(x + 1, y + 14, 14, 1, '#c07642'); // bottom bevel
          p.R(x + 14, y + 1, 1, 14, '#c07642'); // right bevel
          // Subtle baked-clay dither
          dither(p, x + 3, y + 3, 8, 6, (gx + gy) & 1 ? '#eca872' : '#d2864e', 2);
          if (h > 0.65) p.R(x + 4, y + 9, 4, 1, '#c87c48');
        }
      }
      return true;
    }

    case G.PIER:
    case G.BRIDGE_H: {
      if (g === G.PIER) p.R(0, 0, 32, 32, '#3282cf');
      p.R(0, 2, 32, 28, '#b67a3c');
      for (let x = 0; x < 32; x += 8) {
        p.R(x, 2, 1, 28, '#6e4620');
        p.R(x + 1, 3, 6, 2, '#d29856');
        p.R(x + 2, 14, 4, 1, '#9c662e');
        p.P(x + 2, 5, '#4c2e14'); p.P(x + 2, 26, '#4c2e14'); // nail heads
      }
      p.R(0, 2, 32, 2, '#643e1c'); p.R(0, 28, 32, 2, '#643e1c');
      if (g === G.PIER) { p.R(2, 30, 4, 2, '#4a2e14'); p.R(26, 30, 4, 2, '#4a2e14'); }
      return true;
    }

    case G.BRIDGE_V: {
      // North-south wooden plank bridge with side timber rails
      p.R(2, 0, 28, 32, '#b67a3c');
      for (let y = 0; y < 32; y += 8) {
        p.R(2, y, 28, 1, '#6e4620');         // plank seam
        p.R(4, y + 1, 24, 2, '#d29856');     // sunlit plank bevel
        p.R(12, y + 4, 8, 1, '#9c662e');     // subtle wood grain
        p.P(6, y + 2, '#4c2e14');            // left iron nail
        p.P(25, y + 2, '#4c2e14');           // right iron nail
      }
      // Left & right side guard rails
      p.R(2, 0, 2, 32, '#643e1c'); p.R(2, 0, 1, 32, '#8c5a28');
      p.R(28, 0, 2, 32, '#643e1c'); p.R(28, 0, 1, 32, '#8c5a28');
      return true;
    }

    case G.MOUNTAIN: {
      // Rocky mountainside: terraced limestone & granite facets
      p.R(0, 0, 32, 32, '#a68866');
      dither(p, 0, 0, 32, 32, '#9a7c5c', 2);
      for (let i = 0; i < 4; i++) {
        const rx = Math.floor(tileHash(seed, i, 61) * 20) + 1;
        const ry = Math.floor(tileHash(seed, i, 62) * 22) + 2;
        const rw = 6 + Math.floor(tileHash(seed, i, 63) * 6);
        const w = Math.min(31 - rx, rw);
        p.R(rx, ry, w, 1, '#d2b894');        // sunlit crest
        p.R(rx, ry + 1, w, 3, '#bfa380');    // upper rock face
        p.R(rx + 1, ry + 4, Math.max(1, w - 1), 2, '#84684c'); // ledge shade
        if (ry + 6 < 32) p.R(rx + 2, ry + 6, Math.max(1, w - 3), 1, '#685038');
      }
      // Sharp crag crevices
      const cx = 3 + Math.floor(tileHash(seed, 4, 64) * 22);
      const cy = 4 + Math.floor(tileHash(seed, 5, 64) * 20);
      p.R(cx, cy, 4, 1, '#685038'); p.R(cx + 2, cy + 1, 3, 1, '#685038');
      return true;
    }

    case G.PEAK: {
      // Snowy alpine peak: slate rock ledges blanketed in bright snowdrifts
      p.R(0, 0, 32, 32, '#969eb4');
      dither(p, 0, 0, 32, 32, '#8890a6', 2);
      for (let i = 0; i < 4; i++) {
        const sx = Math.floor(tileHash(seed, i, 71) * 18) + 1;
        const sy = Math.floor(tileHash(seed, i, 72) * 22) + 1;
        const sw = Math.min(31 - sx, 8 + Math.floor(tileHash(seed, i, 73) * 8));
        p.R(sx, sy, sw, 2, '#ffffff');       // bright snow crest
        p.R(sx, sy + 2, sw, 3, '#f0f6ff');   // snow blanket
        p.R(sx + 1, sy + 5, Math.max(1, sw - 2), 2, '#d4e0f2'); // cool snow shadow
        if (sy + 7 < 32) p.R(sx + 2, sy + 7, Math.max(1, sw - 4), 1, '#788098');
      }
      // Exposed dark alpine rock notch
      const rx = 2 + Math.floor(tileHash(seed, 6, 74) * 22);
      const ry = 4 + Math.floor(tileHash(seed, 7, 74) * 22);
      p.R(rx, ry, 6, 2, '#788098'); p.R(rx + 1, ry + 2, 4, 1, '#5e667e');
      return true;
    }

    case G.CLIFF: {
      // Sheer coastal cliff face with vertical striations & grassy overhang
      p.R(0, 0, 32, 32, '#a68262');
      for (let x = 2; x < 32; x += 6) {
        p.R(x, 4, 2, 28, '#846448');         // vertical rock groove
        p.R(x - 1, 5, 1, 27, '#be9a78');     // sunlit vertical rib
        if (x + 2 < 32) p.R(x + 1, 8 + ((x * 3) % 10), 1, 12, '#6a4e36');
      }
      // Subtle horizontal rock fractures
      p.R(0, 14, 14, 1, '#7a5c42'); p.R(16, 23, 16, 1, '#7a5c42');
      // Grassy cliff-top rim & cast shadow underneath
      p.R(0, 0, 32, 3, '#78b652');
      p.R(0, 0, 32, 1, '#94cf6a');
      for (let x = 1; x < 31; x += 5) {
        p.R(x, 3, 3, 1, '#529038');
        p.R(x + 1, 4, 2, 1, '#4c3826');      // shadow under grass overhang
      }
      p.R(0, 4, 32, 1, '#5c4430');
      return true;
    }

    case G.REDROCK: {
      // Hopewell red sandstone: warm stratified layers + mossy headland lip
      p.R(0, 0, 32, 32, '#c45c3a');
      // Horizontal sedimentary strata seams
      p.R(0, 10, 32, 2, '#9c4026'); p.R(0, 12, 32, 1, '#7e2e1c');
      p.R(0, 22, 32, 2, '#9c4026'); p.R(0, 24, 32, 1, '#7e2e1c');
      // Sunlit eroded sandstone blocks
      p.R(4, 4, 9, 4, '#dc7a54'); p.R(4, 4, 8, 1, '#ee966e');
      p.R(18, 5, 8, 3, '#d4704a'); p.R(18, 5, 7, 1, '#e88e66');
      p.R(14, 14, 11, 5, '#dc7a54'); p.R(14, 14, 10, 1, '#ee966e');
      p.R(2, 15, 7, 4, '#b64e30');
      p.R(5, 26, 10, 4, '#dc7a54'); p.R(5, 26, 9, 1, '#ee966e');
      p.R(21, 27, 8, 3, '#a8462a');
      // Vertical erosion cracks
      p.R(13, 3, 1, 7, '#842e1c'); p.R(26, 13, 1, 9, '#842e1c'); p.R(17, 25, 1, 7, '#842e1c');
      // Mossy headland green cap at very top
      p.R(0, 0, 32, 2, '#6aa848'); p.R(0, 0, 32, 1, '#84c25e');
      p.R(0, 2, 32, 1, '#4e8434');
      return true;
    }

    case G.WALL: {
      // Sun-baked medina / kasbah adobe masonry wall
      p.R(0, 0, 32, 32, '#d6a86a');
      // Parapet sunlit top cap
      p.R(0, 0, 32, 4, '#e8c088');
      p.R(0, 0, 32, 1, '#f6d8a8');
      p.R(0, 4, 32, 1, '#b88a50');
      // Horizontal masonry courses + staggered vertical mortar joints
      for (let r = 1; r < 4; r++) {
        const y = r * 8;
        p.R(0, y - 1, 32, 1, '#b88a50');
        p.R(0, y, 32, 1, '#9a6e3c');
        p.R(0, y + 1, 32, 1, '#e2b67c');
        const off = (r & 1) ? 8 : 0;
        for (let x = off; x < 32; x += 16) {
          p.R(x, y + 1, 1, 6, '#b0824a');
        }
      }
      // Subtle sun-baked plaster speckle
      dither(p, 2, 6, 28, 24, '#cca062', 2);
      return true;
    }

    case G.CARPET: {
      // Cannes royal crimson red carpet with gold-braid borders
      p.R(0, 0, 32, 32, '#c42838');
      dither(p, 4, 0, 24, 32, '#d43646', 2); // plush velvet sheen
      // Gold braided side trim
      p.R(0, 0, 3, 32, '#f0c040'); p.R(0, 0, 1, 32, '#ffe484'); p.R(3, 0, 1, 32, '#9a1826');
      p.R(29, 0, 3, 32, '#f0c040'); p.R(31, 0, 1, 32, '#c49020'); p.R(28, 0, 1, 32, '#9a1826');
      // Subtle woven horizontal runner bars & gold corner pips
      p.R(5, 6, 22, 2, '#a01c2a'); p.R(5, 22, 22, 2, '#a01c2a');
      p.P(5, 14, '#e8b838'); p.P(26, 14, '#e8b838');
      p.P(5, 30, '#e8b838'); p.P(26, 30, '#e8b838');
      return true;
    }

    case G.WATERFALL: {
      // Nerja's Maro waterfall — 4 crisp animated cascade frames
      const f = frame & 3;
      p.R(0, 0, 32, 32, '#6ec0f8');
      // Deep vertical water channels
      for (let x = 2; x < 32; x += 8) p.R(x, 0, 2, 32, '#4a9ee4');
      // Mid bright water sheets
      for (let x = 0; x < 32; x += 6) {
        const y0 = f * 8 + ((x * 5) % 32);
        wrapVBar(p, x, y0, Math.min(3, 32 - x), 14, '#9ad8ff');
      }
      // Fast-falling white foam ribbons
      for (let x = 0; x < 32; x += 5) {
        const y0 = f * 8 + ((x * 7) % 32);
        const rx = (x + 2) & 31;
        wrapVBar(p, x, y0, Math.min(2, 32 - x), 10, '#ffffff');
        wrapVBar(p, rx, y0 + 16, Math.min(2, 32 - rx), 8, '#daf4ff');
      }
      // Sparkling spray droplets
      for (let i = 0; i < 6; i++) {
        const dx = (i * 5 + 3) % 30;
        const dy = (f * 8 + i * 11) % 30;
        p.R(dx, dy, 2, 2, i & 1 ? '#ffffff' : '#d8f2ff');
      }
      return true;
    }

    case G.FLOOR:
      drawInteriorFloor(p, seed);
      return true;

    case G.INWALL: {
      // Classic Pokémon interior wall: plaster + crown molding + wood baseboard
      p.R(0, 0, 32, 32, '#e8dcc4');
      // Crown molding at top
      p.R(0, 0, 32, 2, '#c8bca4'); p.R(0, 2, 32, 1, '#f4ecda');
      // Subtle vertical wallpaper stripe
      p.R(8, 3, 1, 20, '#dfd2b8'); p.R(24, 3, 1, 20, '#dfd2b8');
      // Wood wainscoting / baseboard along bottom
      p.R(0, 23, 32, 9, '#9a7048');
      p.R(0, 23, 32, 2, '#c0925e');       // top rail bevel
      p.R(0, 25, 32, 1, '#7c5634');       // rail shadow
      p.R(0, 30, 32, 2, '#785230');       // floor shadow
      // Optional framed picture / window
      if (tileHash(seed, 2, 82) > 0.8) {
        p.R(9, 5, 14, 12, '#6c4c2e');     // wood frame
        p.R(10, 6, 12, 10, '#8a6440');    // inner bevel
        p.R(11, 7, 10, 8, '#8ac8e8');     // sky
        p.R(11, 12, 10, 3, '#64ae52');    // tiny landscape hills
        p.R(12, 8, 2, 2, '#ffffff');      // glass glint
      }
      return true;
    }

    case G.LADDER: {
      // Via-ferrata steel rungs bolted into a rock cliff (Clip-In)
      p.R(0, 0, 32, 32, '#a68262');
      for (let x = 2; x < 32; x += 6) {
        p.R(x, 0, 2, 32, '#846448');
        p.R(x - 1, 0, 1, 32, '#bc9876');
      }
      // Steel vertical side cables/rails
      p.R(8, 0, 2, 32, '#5a606e'); p.P(8, 0, '#8890a0');
      p.R(22, 0, 2, 32, '#5a606e');
      p.R(8, 0, 1, 32, '#8890a0'); p.R(22, 0, 1, 32, '#8890a0');
      p.R(10, 0, 1, 32, '#4a3828'); p.R(24, 0, 1, 32, '#4a3828'); // rail cast shadow
      // 4 bolted steel rungs
      for (let y = 4; y < 32; y += 8) {
        p.R(8, y + 3, 16, 1, '#543e2c');  // rock drop shadow
        p.R(8, y, 16, 2, '#d4d8e2');      // bright rung top
        p.R(8, y + 2, 16, 1, '#646a78');  // rung underside
        p.R(7, y, 2, 3, '#484e5a');       // left rock bolt
        p.R(23, y, 2, 3, '#484e5a');      // right rock bolt
      }
      // Yellow safety Clip-In guide cable down center
      p.R(15, 0, 2, 32, 'rgba(240,200,56,0.72)');
      p.R(15, 0, 1, 32, 'rgba(255,234,130,0.65)');
      return true;
    }

    case G.RUG: {
      // Ornate interior woven rug
      p.R(0, 0, 32, 32, '#345494');       // royal blue border
      p.R(0, 0, 32, 1, '#243c70'); p.R(0, 31, 32, 1, '#243c70');
      p.R(0, 0, 1, 32, '#243c70'); p.R(31, 0, 1, 32, '#243c70');
      p.R(2, 2, 28, 28, '#c84646');       // crimson outer field
      p.R(3, 3, 26, 26, '#d65252');
      p.R(5, 5, 22, 22, '#e8c058');       // gold woven frame
      p.R(6, 6, 20, 20, '#f6d87c');
      p.R(8, 8, 16, 16, '#c44040');       // inner crimson medallion
      p.R(10, 10, 12, 12, '#a83030');
      // Center cream diamond star
      disc(p, 15.5, 15.5, 3, 3, '#f8f0d8');
      p.R(15, 15, 2, 2, '#ffffff');
      // Corner gold tassels
      p.R(3, 3, 2, 2, '#f6d87c'); p.R(27, 3, 2, 2, '#f6d87c');
      p.R(3, 27, 2, 2, '#f6d87c'); p.R(27, 27, 2, 2, '#f6d87c');
      return true;
    }

    case G.DOORMAT: {
      // Interior exit mat resting on wood floorboards
      drawInteriorFloor(p, seed);
      p.R(4, 26, 24, 2, '#7c5634');       // mat drop shadow
      p.R(4, 7, 24, 19, '#52702c');       // dark woven outer border
      p.R(5, 8, 22, 17, '#6c8e3c');       // mid border
      p.R(6, 9, 20, 15, '#88aa4c');       // coir mat center
      p.R(6, 9, 20, 1, '#a0c260');        // sunlit top edge
      // Vertical ribbed coir weave
      for (let x = 8; x < 24; x += 4) p.R(x, 11, 2, 11, '#6e903c');
      // Tiny side fringe pips
      for (let y = 9; y < 24; y += 3) {
        p.P(3, y, '#88aa4c'); p.P(28, y, '#88aa4c');
      }
      return true;
    }

    case G.GLASS: {
      // CN Tower glass floor: Toronto's streets 342 m below through a steel-framed pane
      p.R(0, 0, 32, 32, '#242e48');
      const sx = 4 + Math.floor(tileHash(seed, 1, 85) * 20);
      const sy = 4 + Math.floor(tileHash(seed, 2, 85) * 20);
      // City avenue grid far below
      p.R(sx, 0, 4, 32, '#3a445e'); p.R(sx + 1, 0, 2, 32, '#44506c');
      p.R(0, sy, 32, 4, '#3a445e'); p.R(0, sy + 1, 32, 2, '#44506c');
      // Miniature cars & streetlamps
      p.R(sx + 1, (sy + 10) % 28 + 2, 1, 2, '#f8f0d8');
      p.R(sx + 2, (sy + 21) % 28 + 2, 1, 2, '#e84848');
      p.R((sx + 12) % 28 + 2, sy + 2, 2, 1, '#f8d878');
      // Tiny downtown rooftops
      for (let i = 0; i < 4; i++) {
        const bx = 2 + Math.floor(tileHash(seed, i, 86) * 23);
        const by = 2 + Math.floor(tileHash(seed, i, 87) * 22);
        if (Math.abs(bx - sx) < 6 || Math.abs(by - sy) < 6) continue;
        const bw = 4 + (i & 1) * 2;
        const roof = i % 3 ? '#586480' : '#727e9a';
        p.R(bx, by, bw, 4, roof);
        p.R(bx, by + 4, bw, 2, '#182034');
        if (tileHash(seed, i, 88) > 0.4) p.P(bx + 1 + (i & 1), by + 1, '#f8d878');
      }
      // Glass pane tint + crisp diagonal specular reflections
      p.R(0, 0, 32, 32, 'rgba(154,212,250,0.16)');
      pxLine(p, 5, 8, 9, 4, 'rgba(255,255,255,0.52)');
      pxLine(p, 7, 10, 10, 7, 'rgba(255,255,255,0.32)');
      pxLine(p, 19, 25, 25, 19, 'rgba(255,255,255,0.38)');
      // Bolted heavy steel frame
      p.R(0, 0, 32, 2, '#c8d0dc'); p.R(0, 0, 2, 32, '#c8d0dc');
      p.R(0, 30, 32, 2, '#727c8e'); p.R(30, 0, 2, 32, '#727c8e');
      p.R(2, 2, 28, 1, '#eef4fa'); p.R(2, 2, 1, 28, '#eef4fa');
      // Corner rivets
      p.P(1, 1, '#ffffff'); p.P(30, 1, '#505868');
      p.P(1, 30, '#505868'); p.P(30, 30, '#464e5e');
      return true;
    }

    case G.SEABED: {
      // Bay of Fundy ocean floor at low tide: wet red-brown tidal mud ripples
      p.R(0, 0, 32, 32, '#946048');
      const sh = Math.floor(tileHash(seed, 1, 91) * 5);
      for (let r = 0; r < 4; r++) {
        const y0 = 2 + r * 8 + sh;
        for (let x = 0; x < 32; x++) {
          const y = (y0 + ((x >> 3) & 1) * 2 + ((x >> 2) & 1)) & 31;
          p.P(x, y, '#74463a');           // mud trough
          p.P(x, (y + 31) & 31, '#b07a5c'); // sunlit crest
          if ((x + r * 5 + seed) % 7 === 0) p.P(x, (y + 1) & 31, 'rgba(190,224,242,0.52)');
        }
      }
      const k = tileHash(seed, 2, 92);
      if (k > 0.82) {
        // Shimmering tidal pool with a pink anemone
        const tx = 8 + Math.floor(tileHash(seed, 3, 92) * 14);
        const ty = 9 + Math.floor(tileHash(seed, 4, 92) * 13);
        disc(p, tx, ty, 6, 4, '#5a3a30');
        disc(p, tx, ty, 5, 3, '#4a7a9a');
        p.R(tx - 3, ty - 2, 4, 1, '#8ac0de');
        p.P(tx - 2, ty - 2, '#d8f2ff');
        p.R(tx + 1, ty, 2, 2, '#e8969e'); p.P(tx + 1, ty, '#ffc2c8');
      } else if (k > 0.66) {
        // Periwinkle shell + seaweed strand
        const sx = 5 + Math.floor(tileHash(seed, 5, 92) * 20);
        const sy = 5 + Math.floor(tileHash(seed, 6, 92) * 20);
        p.R(sx, sy, 3, 3, '#383844'); p.P(sx, sy, '#9090a2'); p.P(sx + 1, sy + 1, '#585868');
        const wx = (sx + 10) % 24 + 2, wy = (sy + 12) % 24 + 2;
        p.R(wx, wy, 5, 2, '#5a6e2c'); p.R(wx + 2, wy - 1, 3, 1, '#728838');
      }
      return true;
    }

    case G.CAVE: {
      // Dark cavern stone floor: cool grey-brown worn slabs, cracks & pebbles
      p.R(0, 0, 32, 32, '#4e4944');
      for (let i = 0; i < 3; i++) {
        const x = 1 + Math.floor(tileHash(seed, i, 93) * 18);
        const y = 1 + Math.floor(tileHash(seed, i, 94) * 20);
        const w = 8 + (i & 1) * 4;
        p.R(x, y, w, 6, '#5c5650');
        p.R(x, y, w, 1, '#6a645c');
        p.R(x + 1, y + 6, w - 1, 1, '#3e3a36');
      }
      // Hairline rock crack
      const cx = 4 + Math.floor(tileHash(seed, 5, 95) * 14);
      const cy = 4 + Math.floor(tileHash(seed, 6, 95) * 14);
      pxLine(p, cx, cy, cx + 9, cy + 6, '#302c28');
      pxLine(p, cx + 4, cy + 2, cx + 7, cy - 1, '#302c28');
      p.P(cx + 1, cy, '#645e56');
      // Shaded cave pebbles
      for (let i = 0; i < 3; i++) {
        const x = 2 + Math.floor(tileHash(seed, i, 96) * 26);
        const y = 2 + Math.floor(tileHash(seed, i, 97) * 26);
        p.R(x, y, 3, 2, '#6e675e'); p.P(x, y, '#8e887e'); p.R(x, y + 2, 3, 1, '#302c28');
      }
      return true;
    }

    case G.ASPHALT: {
      // Magnetic Hill tarmac road with dashed yellow center line
      p.R(0, 0, 32, 32, '#585a62');
      // Subtle vertical tire-track wear bands
      dither(p, 4, 0, 6, 32, '#4e5058', 2);
      dither(p, 22, 0, 6, 32, '#4e5058', 2);
      // Tarmac aggregate speckles
      for (let i = 0; i < 14; i++) {
        const sx = Math.floor(tileHash(seed, i, 97) * 31);
        const sy = Math.floor(tileHash(seed, i, 98) * 31);
        p.P(sx, sy, i % 2 === 0 ? '#6a6d76' : '#464850');
      }
      // Dashed yellow N-S center line
      p.R(14, 5, 4, 17, '#e8b830');
      p.R(14, 5, 1, 17, '#f8d464');
      p.R(17, 5, 1, 17, '#c4921e');
      // Occasional patched road crack
      if (tileHash(seed, 2, 98) > 0.8) {
        const cx = 3 + Math.floor(tileHash(seed, 3, 98) * 6);
        pxLine(p, cx, 23, cx + 6, 25, '#3a3c44');
      }
      return true;
    }

    case G.GRAVEL: {
      // Loose gravel shoulder (Magnetic Hill rollback terrain)
      p.R(0, 0, 32, 32, '#b4a88e');
      dither(p, 0, 0, 32, 32, '#a4987e', 2);
      const stones = ['#8e8472', '#d4cab2', '#a09478', '#c6bca4'];
      for (let i = 0; i < 22; i++) {
        const x = Math.floor(tileHash(seed, i, 99) * 29);
        const y = Math.floor(tileHash(seed, i, 100) * 29);
        const c = stones[i & 3];
        if (i % 3 === 0) {
          p.R(x, y, 3, 2, c);
          p.P(x, y, '#e4dcc8');
          p.R(x, y + 2, 3, 1, '#766c5a');
        } else {
          p.R(x, y, 2, 1, c);
          p.R(x, y + 1, 2, 1, '#766c5a');
        }
      }
      return true;
    }

    case G.POOL: {
      // Black tide pool in cave floor (Caves of Hercules hazard)
      p.R(0, 0, 32, 32, '#4e4944');
      dither(p, 0, 0, 32, 32, '#5a544e', 2);
      // Wet darkened stone rim
      disc(p, 15.5, 15.5, 14, 13, '#302c28');
      disc(p, 15.5, 15.5, 13, 12, '#1a3846');
      // Deep still black-teal water
      disc(p, 15.5, 16, 12, 10, '#102b38');
      disc(p, 15.5, 17, 9, 7, '#0a1e28');
      // Subtle surface wavelets + animated bright glint
      const r = Math.floor(tileHash(seed, 1, 101) * 8);
      p.R(6 + r, 12, 7, 1, '#285c70');
      p.R(16 - r, 20, 6, 1, '#285c70');
      const gx = 9 + (frame ? 2 : 0);
      p.R(gx, 8, 3, 1, '#7ac4dc'); p.P(gx + 1, 7, '#ccf2ff');
      return true;
    }

    case G.GORGE: {
      // Drop below Caminito planks: deep limestone chasm receding into misty blue air
      p.R(0, 0, 32, 32, '#28283a');
      const k = Math.floor(tileHash(seed, 1, 102) * 32);
      wrapVBar(p, 0, k + 6, 32, 2, '#34344a');
      wrapVBar(p, 0, k + 18, 32, 2, '#202030');
      const dy = (k + 8) & 31;
      dither(p, 0, dy, 32, Math.min(2, 32 - dy), '#2e3044', 1);
      p.R((k * 3) % 24, (k + 12) % 28, 7, 2, '#3e4058');
      // Rare distant bird silhouette far below
      if (tileHash(seed, 2, 102) > 0.85) {
        const bx = 4 + ((k * 7) % 22), by = 4 + ((k * 5) % 22);
        p.P(bx, by, '#627496'); p.P(bx + 1, by + 1, '#7a8eb2'); p.P(bx + 2, by, '#627496');
      }
      return true;
    }

    case G.WHITEWASH: {
      // Sun-bleached Andalusian lime-white cobbled lane
      p.R(0, 0, 32, 32, '#f4f0e6');
      for (let r = 0; r < 4; r++) {
        const y = r * 8;
        const off = Math.floor(tileHash(seed, r, 103) * 10);
        p.R(0, y, 32, 1, '#ffffff');       // bright lime highlight
        p.R(0, y + 7, 32, 1, '#d8d0c0');   // mortar seam
        p.R(off, y + 1, 1, 6, '#e0d8c8');
        p.R((off + 16) & 31, y + 1, 1, 6, '#e0d8c8');
      }
      if (tileHash(seed, 3, 103) > 0.88) {
        // Cobalt-blue painted Andalusian step lip
        p.R(0, 28, 32, 4, '#3878ce');
        p.R(0, 28, 32, 1, '#5c9eea');
        p.R(0, 31, 32, 1, '#26569a');
      } else if (tileHash(seed, 4, 103) > 0.9) {
        // Terracotta geranium pot tucked in corner
        p.R(22, 5, 6, 5, '#c8642a'); p.R(21, 4, 8, 2, '#dc783c');
        p.R(22, 2, 6, 2, '#48a648'); p.P(23, 2, '#ee4652'); p.P(26, 1, '#ee4652');
      }
      return true;
    }

    case G.HARDWOOD: {
      // Arena maple basketball court: long varnished boards
      p.R(0, 0, 32, 32, '#d8a868');
      for (let r = 0; r < 4; r++) {
        const y = r * 8;
        const tone = tileHash(seed, r, 109) > 0.5 ? '#dca868' : '#d2a060';
        p.R(0, y, 32, 7, tone);
        p.R(0, y, 32, 1, '#e6bc82');
        p.R(0, y + 7, 32, 1, '#bc884a');
        const off = 2 + Math.floor(tileHash(seed, r, 110) * 24);
        p.R(off, y, 1, 7, '#bc884a');
        p.R((off + 6) % 24, y + 3, 6, 1, '#ecc48c');
      }
      if (tileHash(seed, 1, 111) > 0.68) {
        p.R(4, 2, 12, 2, 'rgba(255,252,240,0.24)');
        p.R(6, 4, 8, 1, 'rgba(255,252,240,0.16)');
      }
      return true;
    }

    case G.PAINT: {
      // Painted arena key / center circle: deep blue over maple planks
      p.R(0, 0, 32, 32, '#2a4a9a');
      for (let r = 0; r < 4; r++) {
        const y = r * 8;
        p.R(0, y + 7, 32, 1, '#203c84');
        p.R(0, y, 32, 1, '#3254a8');
      }
      const hx = Math.floor(tileHash(seed, 2, 112) * 20);
      p.R(hx, 2, 8, 2, '#3c60b8');
      if (tileHash(seed, 3, 112) > 0.72) p.R(10, 18, 10, 1, 'rgba(255,255,255,0.18)');
      return true;
    }

    case G.CONCRETE: {
      // Service tunnels & concourse concrete floor
      p.R(0, 0, 32, 32, '#6a6e76');
      dither(p, 1, 1, 30, 30, '#62666e', 2);
      for (let i = 0; i < 12; i++) {
        const sx = 1 + Math.floor(tileHash(seed, i, 112) * 29);
        const sy = 1 + Math.floor(tileHash(seed, i, 113) * 29);
        p.P(sx, sy, i % 2 ? '#7c8088' : '#585c64');
      }
      if (tileHash(seed, 3, 113) > 0.92) {
        // Subtle service floor oil stain
        disc(p, 12, 20, 5, 3, '#585c64');
        disc(p, 12, 20, 3, 2, '#4c5058');
      }
      // Concrete slab expansion joints
      p.R(0, 0, 32, 1, '#767a82'); p.R(0, 0, 1, 32, '#767a82');
      p.R(0, 31, 32, 1, '#545860'); p.R(31, 0, 1, 32, '#545860');
      return true;
    }

    case G.GRATE: {
      // Catwalk steel grating: crisp metal lattice over dark drop
      p.R(0, 0, 32, 32, '#12141a');
      // Subtle dark abyss depth flecks through the holes
      dither(p, 2, 2, 28, 28, '#1a1d26', 2);
      // Repeating 8×8 steel lattice bars
      for (let i = 0; i < 32; i += 8) {
        p.R(i, 0, 2, 32, '#5c626e'); p.R(i, 0, 1, 32, '#7c8492');
        p.R(0, i, 32, 2, '#5c626e'); p.R(0, i, 32, 1, '#7c8492');
      }
      // Heavy steel outer catwalk frame
      p.R(0, 0, 32, 2, '#929aa8'); p.R(0, 0, 2, 32, '#929aa8');
      p.R(0, 30, 32, 2, '#444a56'); p.R(30, 0, 2, 32, '#444a56');
      return true;
    }

    case G.VOID: {
      // Drop below the catwalk: dark abyss with distant court shimmer far below
      p.R(0, 0, 32, 32, '#0a0a12');
      const k = tileHash(seed, 1, 114);
      if (k > 0.6) {
        const vx = Math.floor(k * 22);
        const vy = Math.floor(tileHash(seed, 2, 114) * 22);
        p.R(vx, vy, 6, 4, '#342618');
        p.R(vx + 1, vy + 1, 4, 2, '#443220');
      }
      if (k > 0.9) {
        const lx = 2 + Math.floor(k * 26);
        p.R(lx, 6, 2, 2, '#c8a060');
        p.P(lx, 6, '#f0d090');
      }
      return true;
    }

    case G.STANDS: {
      // Arena bowl concrete stepped tiers & aisles (2 risers per tile)
      p.R(0, 0, 32, 32, '#3a3a46');
      for (const y of [0, 16]) {
        p.R(0, y, 32, 2, '#5e5e6c');       // bright concrete step lip
        p.R(0, y, 32, 1, '#6e6e7e');
        p.R(0, y + 14, 32, 2, '#262632');  // dark riser shadow
      }
      dither(p, 0, 3, 32, 10, '#424250', 2);
      dither(p, 0, 19, 32, 10, '#424250', 2);
      if (tileHash(seed, 1, 115) > 0.85) {
        // Dropped golden ticket stub
        p.R(12, 6, 6, 4, '#f2c23e'); p.R(13, 7, 4, 1, '#fff098'); p.R(12, 10, 6, 1, '#242430');
      }
      return true;
    }

    case G.ICE: {
      // Jungfraujoch glacier ice: glossy pale-blue Pokémon Ice Path tile
      p.R(0, 0, 32, 32, '#bce4f4');
      // Subtle icy slab bevel
      p.R(0, 0, 32, 1, '#daf4ff'); p.R(0, 0, 1, 32, '#daf4ff');
      p.R(0, 31, 32, 1, '#98cce2'); p.R(31, 0, 1, 32, '#98cce2');
      // Soft frozen interior shading
      dither(p, 18, 18, 12, 12, '#acdcf0', 2);
      // Iconic diagonal specular shine
      const k = Math.floor(tileHash(seed, 1, 120) * 10);
      pxLine(p, 4 + k, 22, 14 + k, 12, '#f8feff');
      pxLine(p, 5 + k, 22, 15 + k, 12, '#ffffff');
      pxLine(p, 8 + k, 24, 15 + k, 17, '#e2f6fc');
      // Occasional internal glacier hairline crack
      if (tileHash(seed, 2, 120) > 0.65) {
        const cy = 6 + (k % 8);
        pxLine(p, 17, cy, 24, cy + 2, '#86bed8');
        pxLine(p, 24, cy + 2, 27, cy + 5, '#86bed8');
        p.P(18, cy - 1, '#eefaff');
      }
      return true;
    }

    case G.MARBLE: {
      // White Carrara marble roof slabs (Duomo & Sacré-Cœur)
      p.R(0, 0, 32, 32, '#ece8e0');
      // Crisp slab joints + top/left polish bevel
      p.R(0, 0, 32, 2, '#f8f6f2'); p.R(0, 0, 1, 32, '#f8f6f2');
      p.R(0, 31, 32, 1, '#cfc8be'); p.R(31, 0, 1, 32, '#cfc8be');
      p.R(15, 0, 1, 32, '#dad4ca'); p.R(16, 1, 1, 30, '#f6f3ee');
      // Faint diagonal grey-taupe marble vein
      const v = Math.floor(tileHash(seed, 1, 121) * 10);
      const vx = 3 + (v % 8), vy = 6 + (v % 12);
      pxLine(p, vx, vy, vx + 6, vy + 4, '#cac4ba');
      pxLine(p, vx + 3, vy + 3, vx + 8, vy + 5, '#d8d2c8');
      if (tileHash(seed, 3, 121) > 0.82) {
        p.R(19, 17, 7, 4, '#e2ddd4');
        p.R(20, 18, 5, 2, '#f4f1eb');
      }
      return true;
    }

    case G.CLOUDS: {
      // Sea of cloud far below the Jungfraujoch plateau (solid)
      p.R(0, 0, 32, 32, '#d6e4f4');
      const k = tileHash(seed, 1, 122);
      const x1 = 4 + Math.floor(k * 14);
      const x2 = 4 + (Math.floor(k * 23) % 16);
      // Lower shadow cloud bank
      p.R(0, 28, 32, 4, '#c2d4ea');
      dither(p, 0, 26, 32, 2, '#c8d8ec', 1);
      // Upper sunlit cumulus puff
      disc(p, x1 + 5, 10, 9, 4, '#f4f8fc');
      disc(p, x1 + 4, 8, 6, 3, '#ffffff');
      p.R(x1, 13, 12, 1, '#c8d8ec');
      // Secondary lower cloud billow
      disc(p, x2 + 4, 22, 8, 4, '#f8fbfe');
      disc(p, x2 + 3, 20, 5, 2, '#ffffff');
      if (k > 0.78) p.R(24, 14, 3, 2, '#b8cce4');
      return true;
    }

    case G.STEPS: {
      // Pale limestone / travertine steps (Sacré-Cœur's five flights)
      p.R(0, 0, 32, 32, '#d8d0c2');
      for (const y of [0, 16]) {
        p.R(0, y, 32, 3, '#eee8dc');       // bright sunlit nosing
        p.R(0, y, 32, 1, '#faf6ee');       // crisp top rim
        p.R(0, y + 13, 32, 3, '#b4aa9a');  // shaded riser
        p.R(0, y + 15, 32, 1, '#9c9282');  // deepest step seam
        // Foot-worn central limestone tread
        p.R(9, y + 5, 14, 6, '#cec5b4');
        dither(p, 8, y + 4, 16, 8, '#d4cbb8', 2);
      }
      if (tileHash(seed, 1, 123) > 0.84) {
        const wx = 3 + Math.floor(tileHash(seed, 2, 123) * 24);
        p.R(wx, 9, 2, 2, '#a69e8e');
      }
      return true;
    }

    case G.SERVICE: {
      // Underground tunnel wall with low metallic conduit (solid)
      p.R(0, 0, 32, 32, '#34354b');
      // Upper painted concrete wall panel
      p.R(0, 0, 30, 16, '#42465c');
      p.R(0, 0, 30, 2, '#50556e');
      p.R(30, 0, 2, 16, '#2a2c40');        // panel seam
      p.R(0, 16, 32, 2, '#282a3e');        // horizontal ledge shadow
      // Low horizontal steel conduit pipe
      p.R(0, 20, 32, 8, '#1a1c33');        // recessed shadow
      p.R(0, 20, 32, 5, '#777f92');        // pipe body
      p.R(0, 20, 32, 2, '#9ea8b8');        // metallic top sheen
      p.R(0, 24, 32, 1, '#50586a');        // pipe lower curve
      if (tileHash(seed, 2, 82) > 0.75) {
        // Bolted pipe clamp bracket
        p.R(12, 18, 8, 11, '#25273d');
        p.R(13, 18, 6, 9, '#9ba4af');
        p.R(14, 19, 4, 2, '#c2cad4');
        p.P(14, 25, '#4c5264'); p.P(17, 25, '#4c5264');
      }
      return true;
    }

    case G.WATER:
    case G.DEEP: {
      const deep = g === G.DEEP;
      const base = deep ? '#2c6ec4' : '#429ae6';
      const hi = deep ? '#3c82d8' : '#64b8f6';
      const lo = deep ? '#2258a8' : '#3282cf';
      p.R(0, 0, 32, 32, base);
      // Horizontal pixel wavelets
      for (let i = 0; i < 3; i++) {
        const wx = Math.floor(tileHash(seed, i, 81) * 20);
        const wy = 4 + i * 10 + Math.floor(tileHash(seed, i, 82) * 3);
        const ww = 6 + Math.floor(tileHash(seed, i, 83) * 6);
        p.R(wx, wy, ww, 1, lo);
        p.R(wx + 1, wy + 1, ww - 2, 1, hi);
      }
      return true;
    }

    default:
      return false;
  }
}

// ═══════════════════════════════════════════════
// 2. 32×32 ANIMATED PIXEL WATER GLINTS (4 frames)
// ═══════════════════════════════════════════════

export function makeWaterGlintsHi() {
  const frames = [];
  for (let f = 0; f < 4; f++) {
    const [c, ctx] = makeCanvas(32, 32);
    const p = painter(ctx);
    const s = f * 2;
    p.R(4 + s, 8, 6, 1, 'rgba(255,255,255,0.65)');
    p.R(6 + s, 7, 2, 1, 'rgba(255,255,255,0.45)');
    p.R((16 + s * 2) % 24, 22, 7, 1, 'rgba(255,255,255,0.5)');
    p.R((18 + s * 2) % 24, 21, 3, 1, 'rgba(220,246,255,0.35)');
    frames.push(c);
  }
  return frames;
}

// ═══════════════════════════════════════════════
// 3. 32×32 CRISP STEPPED PIXEL EDGES
//    Shore foam, deep-water transition, path curbs,
//    mountain ridges/cliffs, basketball court lines,
//    wet sand, and cobblestone curbs.
// ═══════════════════════════════════════════════

export function drawEdgesHi(ctx, world, x, y) {
  const g = world.groundAt(x, y);
  const px = x * HI_TILE, py = y * HI_TILE;
  const p = painter(ctx, px, py);
  const isW = (gg) => gg === G.WATER || gg === G.DEEP;
  const isLandish = (gg) => !isW(gg) && gg !== G.WATERFALL;
  const N = world.groundAt(x, y - 1), S = world.groundAt(x, y + 1);
  const W = world.groundAt(x - 1, y), E = world.groundAt(x + 1, y);

  if (isW(g)) {
    const foam = '#eefaff', foamSoft = '#a6dcfa', bankShadow = 'rgba(24,58,108,0.28)';
    if (isLandish(N) && N !== G.PIER) {
      p.R(0, 0, 32, 2, bankShadow);
      p.R(0, 2, 32, 2, foam);
      dither(p, 0, 4, 32, 2, foamSoft, 1);
    }
    if (isLandish(S) && S !== G.PIER) {
      p.R(0, 29, 32, 3, foam);
      dither(p, 0, 27, 32, 2, foamSoft, 1);
    }
    if (isLandish(W) && W !== G.PIER) {
      p.R(0, 0, 3, 32, foam);
      dither(p, 3, 0, 2, 32, foamSoft, 1);
    }
    if (isLandish(E) && E !== G.PIER) {
      p.R(29, 0, 3, 32, foam);
      dither(p, 27, 0, 2, 32, foamSoft, 1);
    }
    if (g === G.WATER && N === G.DEEP) dither(p, 0, 0, 32, 4, '#2c6ec4', 1);
    if (g === G.WATER && S === G.DEEP) dither(p, 0, 28, 32, 4, '#2c6ec4', 1);
    if (g === G.WATER && W === G.DEEP) dither(p, 0, 0, 4, 32, '#2c6ec4', 1);
    if (g === G.WATER && E === G.DEEP) dither(p, 28, 0, 4, 32, '#2c6ec4', 1);
    return true;
  }

  if (g === G.PATH) {
    const edge = '#b48c52', hi = '#ebd4a2';
    const soft = (gg) => gg !== G.PATH && gg !== G.COBBLE && gg !== G.PLAZA && gg !== G.BRIDGE_H && gg !== G.BRIDGE_V && gg !== G.PIER && gg !== G.CARPET;
    if (soft(N)) { p.R(0, 0, 32, 2, edge); dither(p, 0, 2, 32, 1, hi, 1); }
    if (soft(S)) { p.R(0, 30, 32, 2, edge); dither(p, 0, 29, 32, 1, edge, 1); }
    if (soft(W)) { p.R(0, 0, 2, 32, edge); dither(p, 2, 0, 1, 32, hi, 1); }
    if (soft(E)) { p.R(30, 0, 2, 32, edge); dither(p, 29, 0, 1, 32, edge, 1); }
    return true;
  }

  if (g === G.MOUNTAIN || g === G.PEAK) {
    const isPeak = g === G.PEAK;
    if (N !== G.MOUNTAIN && N !== G.PEAK) {
      // Sunlit ridge crest along top edge
      p.R(0, 0, 32, 3, isPeak ? '#ffffff' : '#d2b894');
      p.R(0, 3, 32, 2, isPeak ? '#dde6f4' : '#b89a76');
      dither(p, 0, 5, 32, 2, isPeak ? '#c8d6ec' : '#a88a68', 1);
    }
    if (isPeak && N === G.MOUNTAIN) {
      p.R(0, 0, 32, 2, '#b8bccc');
      dither(p, 0, 2, 32, 1, '#9ea4b8', 1);
    }
    if (S !== G.MOUNTAIN && S !== G.PEAK) {
      // Steep rocky cliff face drop along bottom edge
      p.R(0, 22, 32, 10, '#6c543c');
      p.R(0, 22, 32, 2, '#866a4e');
      p.R(0, 22, 32, 1, '#9a7e60');
      for (let i = 2; i < 32; i += 6) {
        p.R(i, 24, 2, 8, '#544030');
        p.R(i + 1, 26, 1, 6, '#3e2f22');
      }
      p.R(0, 30, 32, 2, '#463426');
    }
    return true;
  }

  if (g === G.HARDWOOD || g === G.PAINT) {
    // Crisp basketball court lines where hardwood meets stands/border or paint meets hardwood
    const court = (gg) => gg === G.HARDWOOD || gg === G.PAINT;
    const line = '#f4f0e8', hi = '#ffffff';
    const isLine = (gg) => (g === G.PAINT ? gg === G.HARDWOOD : !court(gg));
    if (isLine(N)) { p.R(0, 0, 32, 4, line); p.R(0, 1, 32, 1, hi); }
    if (isLine(S)) { p.R(0, 28, 32, 4, line); p.R(0, 29, 32, 1, hi); }
    if (isLine(W)) { p.R(0, 0, 4, 32, line); p.R(1, 0, 1, 32, hi); }
    if (isLine(E)) { p.R(28, 0, 4, 32, line); p.R(29, 0, 1, 32, hi); }
    if (world.midcourt && x === world.midcourt) {
      p.R(14, 0, 4, 32, line);
      p.R(15, 0, 2, 32, hi);
    }
    return true;
  }

  if (g === G.SAND) {
    // Wet darker sand band along any water edge
    if (isW(S)) { p.R(0, 26, 32, 6, '#d4ba7e'); dither(p, 0, 24, 32, 2, '#d4ba7e', 1); }
    if (isW(W)) { p.R(0, 0, 5, 32, '#d4ba7e'); dither(p, 5, 0, 2, 32, '#d4ba7e', 1); }
    if (isW(E)) { p.R(27, 0, 5, 32, '#d4ba7e'); dither(p, 25, 0, 2, 32, '#d4ba7e', 1); }
    if (isW(N)) { p.R(0, 0, 32, 5, '#d4ba7e'); dither(p, 0, 5, 32, 2, '#d4ba7e', 1); }
    return true;
  }

  if (g === G.COBBLE) {
    // Clean stone curb where cobble meets grass
    const grass = (gg) => gg === G.GRASS || gg === G.GRASS_DARK || gg === G.DRY;
    if (grass(N)) p.R(0, 0, 32, 2, '#6a645c');
    if (grass(S)) p.R(0, 30, 32, 2, '#6a645c');
    if (grass(W)) p.R(0, 0, 2, 32, '#6a645c');
    if (grass(E)) p.R(30, 0, 2, 32, '#6a645c');
    return true;
  }

  return true;
}
