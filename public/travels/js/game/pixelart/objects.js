// ═══════════════════════════════════════════════
// PIXELART OBJECTS — Style A (Classic DS Pokémon: HGSS / BW)
// All 57 O.* object sprites (56 unique + BONFIRE) plus
// makeSignHi(), makeBonfireFramesHi(), makeCapsuleHi(kind), makeFerryHi().
// Every sprite is drawn at exact 2× logical dimensions on a pure integer grid.
// ═══════════════════════════════════════════════

import { O } from '../tiles.js';
import { makeCanvas } from '../sprites.js';
import {
  OUT_DARK, OUT_TREE, OUT_WOOD, OUT_FIRE,
  painter, disc, dither, pxLine, ring, outline, spriteHi,
} from './primitives.js';

// Wooden signpost (32×32)
export function makeSignHi() {
  return spriteHi(32, 32, (p) => {
    // Post
    p.R(13, 18, 6, 12, '#6c4220'); p.R(14, 18, 2, 12, '#8e5a30'); p.R(18, 19, 1, 11, '#4c2c14');
    // Planks board
    p.R(3, 5, 26, 15, '#b87c3c');
    p.R(3, 5, 26, 2, '#d89e5a');
    p.R(3, 18, 26, 2, '#845424');
    p.R(4, 11, 24, 1, '#9a642c'); // plank seam
    // Painted pixel text lines + nails
    p.R(7, 8, 16, 2, '#4e2e14'); p.R(7, 13, 12, 2, '#4e2e14'); p.R(7, 16, 18, 1, '#5e3a1a');
    p.P(5, 7, '#4c4e5c'); p.P(26, 7, '#4c4e5c'); p.P(5, 17, '#4c4e5c'); p.P(26, 17, '#4c4e5c');
  }, OUT_WOOD);
}

// Tofino beach bonfire (32×40, 4 animated pixel flame frames!)
export function makeBonfireFramesHi() {
  const frames = [];
  for (let f = 0; f < 4; f++) {
    const [c, ctx] = makeCanvas(32, 40);
    const p = painter(ctx);
    // Stone ring (pixel stones with sunlit inner edges)
    const stones = [[3, 30, 6, 5], [9, 32, 7, 5], [16, 32, 7, 5], [23, 30, 6, 5], [6, 28, 5, 4], [21, 28, 5, 4]];
    for (const [sx, sy, sw, sh] of stones) {
      p.R(sx, sy, sw, sh, '#7e7e88');
      p.R(sx + 1, sy, sw - 2, 2, '#b0b0ba');
      p.R(sx, sy + sh - 1, sw, 1, '#585862');
    }
    // Crossed driftwood logs + glowing ember core
    p.R(7, 27, 18, 4, '#6e4220'); p.R(8, 27, 16, 1, '#986034');
    p.R(9, 25, 14, 3, '#543018');
    p.R(10, 27, 12, 3, '#c83418'); p.R(12, 28, 8, 2, '#ff7828');
    // Leaping pixel flames
    const shift = [0, 1, 0, -1][f];
    const tall = [0, -2, -1, -3][f];
    disc(p, 16, 23, 7, 6, '#e03e22');
    p.R(11 + shift, 14 + tall, 4, 9 - tall, '#e03e22');
    p.R(15, 9 + tall, 4, 14 - tall, '#e84824');
    p.R(18 - shift, 15, 4, 9, '#e03e22');
    p.P(16 + shift, 7 + tall, '#f87828'); p.P(12 + shift, 12 + tall, '#f87828');
    // Orange mid flame
    disc(p, 16, 24, 5, 4, '#f88c28');
    p.R(14, 14 + Math.floor(tall / 2), 4, 10, '#f88c28');
    p.R(12 + shift, 18, 3, 6, '#f88c28');
    // Bright yellow & white-hot core
    disc(p, 16, 25, 3, 3, '#ffd844');
    p.R(15, 19, 2, 6, '#ffd844');
    p.R(15, 24, 2, 3, '#fff8c8');
    outline(c, OUT_FIRE);
    // Floating pixel sparks (un-outlined so they shimmer cleanly)
    const sparks = [
      [[8, 9], [24, 6], [19, 3]],
      [[10, 6], [22, 3], [14, 2]],
      [[7, 11], [25, 8], [17, 1]],
      [[12, 5], [21, 9], [15, 3]],
    ][f];
    p.P(sparks[0][0], sparks[0][1], '#ffd844');
    p.P(sparks[1][0], sparks[1][1], '#f88c28');
    p.P(sparks[2][0], sparks[2][1], '#fff8c8');
    frames.push(c);
  }
  return frames;
}

// Sticker capsule (32×32, exact 2× of 16×16 in sprites.js; gold = visited, cyan = planned)
export function makeCapsuleHi(kind) {
  const top = kind === 'planned'
    ? ['#3cc6dc', '#88eef8', '#2292aa']
    : ['#efb830', '#ffe484', '#be8416'];
  return spriteHi(32, 32, (p) => {
    const cx = 16, cy = 16, r = 12;
    // Pixel sphere split into coloured dome (top) and warm cream shell (bottom)
    for (let dy = -r; dy <= r; dy++) {
      const half = Math.floor(Math.sqrt(r * r - dy * dy) + 0.35);
      p.R(cx - half, cy + dy, half * 2, 1, dy < 0 ? top[0] : '#f8f2e4');
    }
    // Lower shell crescent shading + upper dome rim shading
    for (let dy = 2; dy <= r; dy++) {
      const half = Math.floor(Math.sqrt(r * r - dy * dy) + 0.35);
      if (dy >= 7) p.R(cx - half + 1, cy + dy, Math.max(1, half * 2 - 2), 1, '#dfd6c2');
      if (dy >= 10) p.R(cx - half + 2, cy + dy, Math.max(1, half * 2 - 4), 1, '#c4b9a2');
      p.R(cx + half - 2, cy + dy, 2, 1, '#d6ccb8');
    }
    for (let dy = -r; dy < 0; dy++) {
      const half = Math.floor(Math.sqrt(r * r - dy * dy) + 0.35);
      p.R(cx + half - 3, cy + dy, 3, 1, top[2]);
    }
    // Sunlit specular highlight on upper-left dome
    p.R(7, 8, 6, 4, top[1]);
    p.R(8, 7, 5, 2, top[1]);
    p.R(8, 7, 3, 2, '#ffffff');
    p.P(7, 9, '#ffffff');
    // Dark equator band
    p.R(4, 15, 24, 3, '#262838');
    p.R(5, 15, 22, 1, '#3c3e52');
    // Center emblem medallion + crisp pixel star
    disc(p, 16, 16, 5, 5, '#262838');
    disc(p, 16, 16, 4, 4, '#3c3e52');
    p.R(15, 12, 2, 8, '#ffffff');
    p.R(12, 15, 8, 2, '#ffffff');
    p.R(14, 14, 4, 4, '#fff4c4');
    p.P(13, 18, '#ffffff'); p.P(18, 18, '#ffffff');
    p.P(15, 15, '#ffffff');
  }, OUT_DARK);
}

// Coastal passenger ferry (68×48, exact 2× of 34×24 in sprites.js)
export function makeFerryHi() {
  return spriteHi(68, 48, (p) => {
    // Smokestack funnel + radar mast
    p.R(40, 4, 8, 13, '#c83838');
    p.R(41, 5, 2, 11, '#e85858');
    p.R(46, 5, 2, 11, '#962222');
    p.R(40, 4, 8, 3, '#26283a');
    p.R(40, 7, 8, 1, '#f2c23e');
    p.R(20, 6, 2, 10, '#5a6070');
    p.R(17, 9, 8, 1, '#8c94a4');
    p.P(21, 5, '#e83c3c');
    // Upper passenger deck + bridge cabin
    p.R(12, 16, 40, 12, '#f6f8fc');
    p.R(12, 16, 40, 2, '#ffffff');
    p.R(12, 26, 40, 2, '#cfd6e2');
    p.R(14, 19, 36, 5, '#305ea0');
    for (let x = 16; x < 48; x += 6) {
      p.R(x, 20, 4, 3, '#9ad6ff');
      p.P(x, 20, '#e8f8ff');
    }
    // Bridge rail & lifeboats
    for (let x = 12; x < 52; x += 4) p.P(x, 15, '#96a0b0');
    p.R(12, 14, 40, 1, '#c8d0dc');
    p.R(52, 22, 6, 4, '#f07828'); p.R(53, 22, 4, 1, '#ffa858');
    // Main white hull + navy sheer stripe + red waterline
    p.R(4, 28, 60, 12, '#f2f5fa');
    p.R(5, 30, 58, 2, '#ffffff');
    p.R(6, 37, 56, 3, '#cfd6e4');
    p.R(4, 28, 60, 2, '#26488a');
    p.R(6, 28, 56, 1, '#3e68b4');
    // Brass portholes along hull
    for (let x = 12; x < 58; x += 8) {
      p.R(x, 33, 3, 2, '#2a4a7a');
      p.P(x, 33, '#9ad6ff');
    }
    // Red keel hull below waterline
    p.R(8, 40, 52, 4, '#c43838');
    p.R(10, 42, 48, 2, '#922222');
    // Crisp white wake foam
    p.R(2, 44, 64, 2, 'rgba(255,255,255,0.82)');
    for (let x = 4; x < 64; x += 6) p.R(x, 45, 3, 1, '#d8eefc');
  }, OUT_DARK);
}

// Helper for shared fridge body (FRIDGE + FRIDGE_BARE)
function drawFridgeBody(p) {
  p.R(4, 2, 24, 47, '#eaf0f6');
  p.R(4, 2, 24, 2, '#ffffff');
  p.R(5, 4, 4, 43, '#ffffff');
  p.R(25, 4, 3, 43, '#c8d2de');
  p.R(4, 46, 24, 3, '#9ea8b6');
  // Freezer door seam
  p.R(4, 20, 24, 2, '#a2acb8');
  p.R(4, 22, 24, 1, '#ffffff');
  // Brushed chrome door handles
  p.R(23, 8, 2, 9, '#7e8694'); p.R(23, 8, 1, 9, '#b8c0cc');
  p.R(23, 25, 2, 13, '#7e8694'); p.R(23, 25, 1, 13, '#b8c0cc');
}

export function makeObjectSpritesHi() {
  const s = {};

  // Shared approved Style A foliage ramp
  const pMid = '#2c743a';
  const pHi = '#42964a';
  const pTop = '#5cb45a';
  const pSh = '#225e2e';
  const pTip = '#72c868';

  // ── TREES & NATURE ──

  // Layered GBA/DS Pokémon pine tree (32×52) — approved Style A
  s[O.PINE] = spriteHi(32, 52, (p) => {
    p.R(12, 39, 8, 10, '#6e4222');
    p.R(13, 39, 2, 10, '#8e5a32');
    p.R(18, 40, 2, 9, '#4c2c16');
    p.R(11, 48, 10, 2, '#5a341a');
    const tiers = [
      [4, 29, 24, 12],
      [6, 20, 20, 11],
      [9, 12, 14, 10],
      [12, 5, 8, 9],
    ];
    for (const [x, y, w, h] of tiers) {
      p.R(x + 2, y, w - 4, h, pMid);
      p.R(x + 1, y + 2, w - 2, h - 3, pMid);
      p.R(x, y + h - 4, w, 3, pSh);
      for (let tx = x + 1; tx < x + w - 1; tx += 3) p.R(tx, y + h - 1, 2, 1, '#184422');
      p.R(x + 3, y + 1, Math.floor(w * 0.45), Math.max(2, h - 5), pHi);
      p.R(x + 4, y + 1, Math.floor(w * 0.28), 3, pTop);
      p.R(x + w - Math.floor(w * 0.34), y + 3, Math.floor(w * 0.28), h - 5, pSh);
      p.P(x + 3, y + 3, pTip); p.P(x + Math.floor(w * 0.45), y + 2, pTip);
    }
    p.R(14, 2, 4, 4, pHi); p.R(15, 1, 2, 2, pTop);
  }, OUT_TREE);

  // Alpine snow-capped spruce (32×52)
  s[O.SNOWPINE] = spriteHi(32, 52, (p) => {
    p.R(12, 39, 8, 10, '#6a4022');
    p.R(13, 39, 2, 10, '#885630');
    p.R(18, 40, 2, 9, '#4a2a16');
    p.R(10, 48, 12, 2, '#dce8f6');
    const tiers = [
      [4, 29, 24, 12],
      [6, 20, 20, 11],
      [9, 12, 14, 10],
      [12, 5, 8, 9],
    ];
    for (const [x, y, w, h] of tiers) {
      p.R(x + 2, y, w - 4, h, '#286448');
      p.R(x + 1, y + 2, w - 2, h - 3, '#286448');
      p.R(x, y + h - 4, w, 3, '#1a4834');
      for (let tx = x + 1; tx < x + w - 1; tx += 3) p.R(tx, y + h - 1, 2, 1, '#123426');
      p.R(x + 3, y + 3, Math.floor(w * 0.4), h - 6, '#387e5c');
      // Sculpted snowdrift cap overhanging each tier
      p.R(x + 2, y, w - 4, 4, '#edf5ff');
      p.R(x + 1, y + 2, w - 2, 2, '#edf5ff');
      p.R(x + 3, y, Math.floor(w * 0.5), 2, '#ffffff');
      p.R(x + 2, y + 4, w - 4, 1, '#c2d8f0');
      for (let sx = x + 2; sx < x + w - 2; sx += 4) p.R(sx, y + 4, 2, 2, '#dceafb');
    }
    p.R(14, 2, 4, 4, '#edf5ff'); p.R(15, 1, 2, 2, '#ffffff');
  }, OUT_TREE);

  // Lush Pokémon deciduous oak (32×48) — approved Style A
  s[O.OAK] = spriteHi(32, 48, (p) => {
    p.R(12, 29, 8, 16, '#764824');
    p.R(13, 29, 3, 15, '#966032');
    p.R(18, 30, 2, 14, '#543218');
    p.R(10, 43, 12, 3, '#643c1e'); p.R(11, 43, 4, 2, '#86542c');
    disc(p, 16, 20, 13, 11, pMid);
    disc(p, 10, 21, 7, 7, pMid);
    disc(p, 22, 21, 7, 7, pMid);
    disc(p, 16, 12, 9, 8, pHi);
    disc(p, 16, 26, 11, 4, pSh);
    p.R(6, 27, 20, 2, pSh);
    disc(p, 11, 13, 6, 5, pTop);
    disc(p, 18, 10, 5, 4, pTop);
    disc(p, 22, 16, 4, 3, pHi);
    disc(p, 9, 19, 4, 3, pHi);
    disc(p, 11, 10, 3, 2, pTip);
    disc(p, 18, 8, 2, 2, pTip);
    dither(p, 7, 17, 18, 8, pMid, 2);
    p.P(9, 9, '#b4f288'); p.P(17, 7, '#b4f288'); p.P(21, 14, pTip);
  }, OUT_TREE);

  // Mediterranean gnarled olive tree (32×40)
  s[O.OLIVE] = spriteHi(32, 40, (p) => {
    // Gnarled twisted trunk + roots
    p.R(13, 23, 6, 14, '#7e6246');
    p.R(14, 23, 2, 13, '#9e8262');
    p.R(18, 24, 2, 13, '#5c4632');
    p.R(11, 34, 4, 4, '#7e6246'); p.R(12, 34, 2, 3, '#9e8262');
    p.R(17, 35, 4, 3, '#5c4632');
    p.R(11, 21, 3, 4, '#7e6246'); p.R(18, 20, 3, 4, '#5c4632');
    // Airy silvery-sage canopy clusters
    disc(p, 16, 15, 13, 8, '#7d9456');
    disc(p, 9, 16, 6, 5, '#7d9456');
    disc(p, 23, 16, 6, 5, '#7d9456');
    disc(p, 16, 9, 8, 5, '#9ab26e');
    disc(p, 16, 20, 11, 3, '#5a723c');
    disc(p, 11, 10, 5, 4, '#b2c886');
    disc(p, 19, 9, 4, 3, '#b2c886');
    disc(p, 22, 14, 4, 3, '#9ab26e');
    dither(p, 7, 12, 18, 7, '#7d9456', 2);
    p.R(9, 8, 3, 2, '#cadc9e'); p.R(18, 7, 3, 2, '#cadc9e');
    // Tiny dark olives nestled in foliage
    p.P(11, 16, '#362e42'); p.P(20, 14, '#362e42'); p.P(15, 18, '#362e42'); p.P(24, 17, '#362e42');
  }, OUT_TREE);

  // Tropical curved palm tree (36×56)
  s[O.PALM] = spriteHi(36, 56, (p) => {
    // Segmented curving trunk with notched bark rings
    for (let y = 16; y < 53; y++) {
      const cx = 17 + Math.round(Math.sin((y - 14) / 10) * 3);
      const w = y > 46 ? 6 : 4;
      const ringRow = y % 4 === 0;
      p.R(cx - Math.floor(w / 2), y, w, 1, ringRow ? '#7c5228' : '#a8743c');
      p.P(cx - Math.floor(w / 2), y, ringRow ? '#946634' : '#c69054');
      p.P(cx + Math.ceil(w / 2) - 1, y, '#68421e');
    }
    p.R(12, 51, 10, 3, '#8c5e30'); p.R(13, 51, 4, 2, '#b07c44');
    // Coconuts tucked under the crown
    disc(p, 16, 17, 2, 2, '#6a3e20'); p.P(15, 16, '#965c34');
    disc(p, 20, 17, 2, 2, '#5c341a'); p.P(19, 16, '#84502c');
    // Six arching serrated palm fronds
    const fr = '#369240', fl = '#58b854', fhi = '#7ed46c', fsh = '#22662e';
    // Upper crown fronds
    p.R(12, 4, 12, 5, fr); p.R(14, 3, 8, 2, fl); p.R(15, 3, 5, 1, fhi);
    // Left sweeping frond
    p.R(4, 11, 14, 4, fr); p.R(2, 14, 6, 4, fr); p.R(2, 18, 3, 3, fsh);
    p.R(5, 11, 10, 2, fl); p.R(7, 11, 5, 1, fhi);
    for (let x = 4; x < 15; x += 3) p.R(x, 15, 2, 2, fsh);
    // Right sweeping frond
    p.R(19, 9, 14, 4, fr); p.R(29, 12, 5, 5, fr); p.R(31, 17, 3, 3, fsh);
    p.R(20, 9, 10, 2, fl); p.R(22, 9, 5, 1, fhi);
    for (let x = 21; x < 31; x += 3) p.R(x, 13, 2, 2, fsh);
    // Lower drooping foreground fronds
    p.R(8, 17, 7, 4, fr); p.R(6, 20, 4, 4, fsh); p.R(9, 17, 4, 1, fl);
    p.R(21, 16, 7, 4, fr); p.R(26, 19, 4, 4, fsh); p.R(22, 16, 4, 1, fl);
    // Upper-left & upper-right crests
    p.R(7, 6, 8, 4, fr); p.R(8, 6, 5, 2, fl);
    p.R(21, 5, 8, 4, fr); p.R(22, 5, 5, 2, fl);
  }, OUT_TREE);

  // Towering Pacific Old-Growth Cedar (64×92) — approved Style A
  s[O.CEDAR] = spriteHi(64, 92, (p) => {
    p.R(24, 58, 16, 30, '#6a3e24');
    p.R(26, 58, 5, 29, '#865232');
    p.R(36, 60, 4, 28, '#4a2a18');
    p.R(18, 83, 28, 6, '#5c341e');
    p.R(20, 81, 24, 3, '#724428');
    p.R(16, 87, 32, 3, '#462614');
    for (let y = 62; y < 86; y += 5) { p.R(28, y, 1, 3, '#4c2c18'); p.R(33, y + 2, 1, 3, '#4c2c18'); }
    p.R(22, 82, 4, 3, '#3c7a3e'); p.R(38, 84, 5, 2, '#3c7a3e');
    const boughs = [
      [6, 52, 52, 14, '#215432', '#2e6e3e', '#448a4e'],
      [8, 39, 48, 15, '#235a34', '#317442', '#499254'],
      [12, 27, 40, 14, '#276238', '#387e48', '#529c5c'],
      [17, 16, 30, 13, '#2b6a3c', '#3e884e', '#5ca864'],
      [23, 7, 18, 11, '#317442', '#469456', '#66b46e'],
    ];
    for (let bi = 0; bi < boughs.length; bi++) {
      const [bx, by, bw, bh, dark, mid, hi] = boughs[bi];
      p.R(bx + 4, by, bw - 8, bh - 2, mid);
      p.R(bx + 1, by + 3, bw - 2, bh - 5, mid);
      for (let x = bx; x < bx + bw - 2; x += 4) {
        const drop = ((x * 7 + bi * 13) % 5);
        p.R(x, by + bh - 4, 3, 3 + drop, dark);
        p.P(x + 1, by + bh - 2 + drop, '#183e26');
      }
      p.R(bx + 5, by + 1, Math.floor(bw * 0.45), Math.floor(bh * 0.48), hi);
      dither(p, bx + 6, by + 4, Math.floor(bw * 0.5), 4, mid, 1);
      p.R(bx + Math.floor(bw * 0.64), by + 4, Math.floor(bw * 0.3), bh - 6, dark);
      for (let x = bx + 6; x < bx + Math.floor(bw * 0.65); x += 6) p.R(x, by + 2, 2, 1, '#78c47a');
    }
    p.R(29, 2, 6, 7, '#469456'); p.R(30, 1, 3, 3, '#66b46e');
  }, OUT_TREE);

  // October sugar maple in autumn red → orange → gold (32×50)
  s[O.MAPLE] = spriteHi(32, 50, (p) => {
    // Furrowed trunk + roots + forked branches
    p.R(13, 30, 6, 16, '#6a3e22');
    p.R(14, 30, 2, 15, '#8a5430');
    p.R(18, 31, 1, 15, '#482814');
    p.R(11, 44, 10, 3, '#5e361c'); p.R(12, 44, 3, 2, '#7e4c2a');
    p.R(11, 29, 3, 4, '#6a3e22'); p.R(18, 28, 3, 4, '#5a321a');
    // Multi-lobed crimson canopy
    const red = '#c43628', redD = '#882020', orange = '#e66c28', gold = '#f4b436', goldL = '#ffde6e';
    disc(p, 16, 18, 13, 10, red);
    disc(p, 8, 21, 6, 6, red);
    disc(p, 24, 21, 6, 6, red);
    disc(p, 16, 9, 8, 7, red);
    disc(p, 10, 26, 5, 4, red);
    disc(p, 22, 26, 5, 4, red);
    // Shaded undersides
    disc(p, 9, 27, 4, 2, redD); disc(p, 23, 27, 4, 2, redD);
    p.R(4, 22, 9, 2, redD); p.R(19, 22, 9, 2, redD);
    // Sunlit orange & golden autumn crown clusters
    disc(p, 12, 13, 6, 5, orange);
    disc(p, 21, 14, 5, 4, orange);
    disc(p, 15, 7, 5, 4, orange);
    disc(p, 8, 19, 4, 3, orange);
    disc(p, 11, 11, 4, 3, gold);
    disc(p, 16, 6, 3, 2, gold);
    disc(p, 21, 13, 3, 2, gold);
    dither(p, 6, 14, 20, 10, red, 2);
    p.R(10, 9, 2, 2, goldL); p.R(15, 5, 2, 1, goldL); p.P(20, 12, goldL);
    // Falling autumn leaves + leaf litter on ground
    p.R(3, 35, 2, 1, gold); p.R(26, 38, 2, 1, orange); p.P(28, 33, red);
    p.R(7, 46, 5, 2, orange); p.R(21, 46, 4, 2, red); p.P(23, 46, gold);
  }, OUT_WOOD);

  // Berry bush (32×32) — approved Style A
  s[O.BUSH] = spriteHi(32, 32, (p) => {
    disc(p, 16, 19, 12, 9, '#2e7e38');
    disc(p, 10, 20, 6, 6, '#2e7e38');
    disc(p, 22, 20, 6, 6, '#2e7e38');
    disc(p, 16, 25, 11, 3, '#205e28');
    disc(p, 12, 14, 6, 4, '#4ca64e');
    disc(p, 20, 15, 4, 3, '#4ca64e');
    disc(p, 11, 12, 3, 2, '#70c466');
    for (const [bx, by] of [[10, 19], [19, 16], [16, 22], [22, 21]]) {
      p.R(bx, by, 2, 2, '#d83838'); p.P(bx, by, '#ff8880');
    }
  }, OUT_TREE);

  // Faceted boulder (32×32) — approved Style A
  s[O.ROCK] = spriteHi(32, 32, (p) => {
    disc(p, 16, 20, 11, 8, '#8a8a90');
    p.R(7, 13, 16, 7, '#9e9ea6');
    p.R(9, 11, 11, 4, '#b8b8c0');
    p.R(10, 11, 7, 2, '#d4d4dc');
    p.R(6, 24, 20, 4, '#6a6a72');
    p.R(19, 17, 7, 8, '#72727a');
    pxLine(p, 17, 13, 20, 22, '#5a5a64');
  }, OUT_DARK);

  // Hopewell red sandstone flowerpot sea stack (32×52)
  s[O.SEASTACK] = spriteHi(32, 52, (p) => {
    // Narrow wave-carved pedestal + overhanging sandstone head
    p.R(10, 25, 12, 22, '#b04e30');
    p.R(11, 25, 4, 21, '#cc6844');
    p.R(19, 25, 3, 21, '#823420');
    p.R(6, 12, 20, 15, '#c45c38');
    p.R(8, 8, 16, 5, '#c45c38');
    p.R(7, 12, 7, 13, '#de7c52');
    p.R(22, 13, 4, 13, '#8e3822');
    // Horizontal red-sandstone strata lines
    for (const y of [16, 21, 26, 32, 38]) {
      const w = y < 26 ? 18 : 10;
      const x0 = y < 26 ? 7 : 11;
      p.R(x0, y, w, 1, '#8c3620');
      p.R(x0, y + 1, Math.floor(w * 0.6), 1, '#e68c60');
    }
    // Spruce & grass tuft perched on top
    disc(p, 16, 8, 9, 4, '#36843c');
    disc(p, 13, 6, 5, 3, '#52aa4e');
    p.R(11, 2, 4, 5, '#36843c'); p.R(12, 1, 2, 2, '#6ec464');
    p.R(18, 3, 4, 4, '#2c7234'); p.R(19, 2, 2, 2, '#52aa4e');
    // Sea-foam collar lapping the base
    p.R(8, 45, 16, 4, '#e8f4fc');
    p.R(9, 45, 14, 2, '#ffffff');
    p.R(10, 48, 12, 1, '#b8dcf4');
  }, OUT_DARK);

  // Bleached coastal driftwood / firewood pile (32×28)
  s[O.DRIFTWOOD] = spriteHi(32, 28, (p) => {
    const w0 = '#c4b89e', w1 = '#e2d8c4', w2 = '#94866e', end = '#b49e80', ringC = '#76644e';
    // Upright leaning branch
    p.R(12, 4, 4, 17, '#a89a7e'); p.R(12, 4, 2, 15, w1); p.R(15, 5, 1, 14, w2);
    p.R(13, 2, 2, 3, w2);
    // Diagonal crossed log
    for (let i = 0; i < 11; i++) {
      p.R(6 + i * 2, 8 + i, 5, 4, i % 2 ? '#b8aa90' : w0);
      p.R(6 + i * 2, 8 + i, 4, 1, w1);
      p.P(10 + i * 2, 11 + i, w2);
    }
    // Main foreground bleached log
    p.R(2, 18, 25, 6, w0);
    p.R(3, 18, 23, 2, w1);
    p.R(2, 22, 25, 2, w2);
    p.R(26, 18, 4, 6, end); p.R(27, 20, 2, 2, ringC);
    // Smaller front split log + knots
    p.R(1, 23, 14, 4, w2); p.R(2, 23, 12, 2, w0); p.R(1, 23, 2, 3, end);
    p.R(8, 20, 2, 1, ringC); p.R(18, 20, 3, 1, ringC); p.P(21, 13, ringC);
  }, OUT_WOOD);

  // ── MARINE & HARBOUR ──

  // Small harbour sailboat (32×32)
  s[O.BOAT] = spriteHi(32, 32, (p) => {
    // Mast + pennant
    p.R(14, 3, 2, 19, '#6e4a28'); p.R(14, 3, 1, 19, '#94683c');
    p.R(11, 3, 3, 2, '#e44242');
    // Billowed cream mainsail + jib
    for (let y = 5; y < 20; y++) {
      const w = Math.min(11, 2 + Math.floor((y - 4) * 0.75));
      p.R(16, y, w, 1, '#f8f4ea');
      p.R(16, y, 2, 1, '#dad0be');
      if (w > 4) p.R(18, y, Math.floor(w * 0.45), 1, '#ffffff');
    }
    for (let y = 9; y < 19; y++) {
      const w = Math.min(6, 1 + Math.floor((y - 8) * 0.55));
      p.R(14 - w, y, w, 1, '#eee8da');
      p.P(14 - w, y, '#ffffff');
    }
    // Wooden cobalt hull + white gunwale + red stripe + wake
    p.R(2, 22, 28, 2, '#f4f6fa');
    p.R(3, 24, 26, 4, '#2a5eb4');
    p.R(4, 24, 16, 2, '#4078d0');
    p.R(6, 28, 20, 2, '#1e4282');
    p.R(4, 27, 24, 1, '#d84242');
    p.R(4, 30, 24, 1, '#d8eefc');
  }, OUT_DARK);

  // Monaco luxury yacht (40×32)
  s[O.YACHT] = spriteHi(40, 32, (p) => {
    // Radar mast & flybridge
    p.R(20, 2, 2, 4, '#8c94a4'); p.R(17, 4, 8, 1, '#cfd6e2');
    p.R(15, 6, 12, 5, '#ffffff'); p.R(16, 8, 10, 2, '#4c72a8'); p.P(17, 8, '#a8e0ff');
    // Main superstructure cabin with tinted wrap-around glass
    p.R(10, 11, 21, 7, '#f4f6fa');
    p.R(10, 11, 21, 1, '#ffffff');
    p.R(12, 13, 17, 4, '#3a5e92');
    p.R(13, 13, 6, 2, '#78b4e4'); p.P(14, 13, '#dcf4ff');
    p.R(22, 13, 5, 2, '#5a88c0');
    // Sleek flared white hull + navy sheer line + brass portholes
    p.R(2, 18, 36, 8, '#ffffff');
    p.R(4, 24, 32, 2, '#dce2ec');
    p.R(6, 26, 28, 2, '#bcc6d6');
    p.R(2, 21, 36, 2, '#244274');
    p.R(3, 21, 30, 1, '#3a609c');
    for (let x = 10; x <= 28; x += 6) p.R(x, 24, 2, 1, '#f2c23e');
    // Crisp waterline wake
    p.R(4, 28, 32, 2, '#e4f4ff');
  }, OUT_DARK);

  // Victoria harbour whale (40×28)
  s[O.WHALE] = spriteHi(40, 28, (p) => {
    // Tiny misty spray spout
    p.P(13, 4, '#e4f6ff'); p.P(15, 3, '#ffffff'); p.P(17, 4, '#e4f6ff'); p.P(15, 6, '#bfe4fc');
    // Sleek breaching whale body + dorsal fin + tail fluke
    disc(p, 18, 17, 14, 6, '#304264');
    p.R(8, 10, 17, 5, '#304264');
    p.R(10, 10, 12, 2, '#4a608a'); // wet sunlit sheen
    p.R(22, 6, 3, 5, '#263654'); p.P(23, 5, '#4a608a'); // dorsal fin
    // Curved tail fluke on right
    p.R(30, 12, 6, 6, '#304264');
    p.R(32, 9, 6, 4, '#263654'); p.R(33, 9, 3, 1, '#4a608a');
    // Cream-white belly + glossy eye + patch
    p.R(10, 18, 16, 4, '#e8eef8');
    p.R(12, 18, 12, 2, '#ffffff');
    p.R(12, 13, 3, 2, '#ffffff');
    p.P(10, 15, '#141824'); p.P(11, 14, '#ffffff');
    // Lively sea-foam wake along the waterline
    p.R(2, 22, 36, 3, 'rgba(255,255,255,0.82)');
    for (let x = 4; x < 36; x += 5) p.R(x, 24, 3, 1, '#c8e8fc');
  }, OUT_DARK);

  // ── STREET, PARK & OUTDOORS ──

  // Heritage cast-iron street lamp (32×60) — approved Style A
  s[O.LAMP] = spriteHi(32, 60, (p) => {
    p.R(10, 52, 12, 5, '#343644'); p.R(11, 52, 4, 4, '#4e5266');
    p.R(12, 48, 8, 4, '#3e4254'); p.R(13, 48, 2, 4, '#5a5e74');
    p.R(14, 18, 4, 30, '#363848'); p.R(14, 18, 1, 30, '#5a5e74'); p.R(17, 18, 1, 30, '#222432');
    p.R(11, 20, 10, 2, '#363848'); p.R(12, 20, 8, 1, '#5a5e74');
    p.R(15, 2, 2, 3, '#363848');
    p.R(11, 5, 10, 2, '#363848'); p.R(12, 5, 5, 1, '#5a5e74');
    p.R(9, 7, 14, 2, '#2a2c3a');
    p.R(10, 9, 12, 9, '#ffde78');
    p.R(11, 10, 10, 7, '#fff2b0');
    p.R(13, 11, 6, 4, '#ffffff');
    p.R(10, 9, 1, 9, '#343644'); p.R(21, 9, 1, 9, '#343644'); p.R(15, 9, 2, 9, '#484a5c');
    p.R(10, 18, 12, 2, '#2a2c3a');
  }, OUT_DARK);

  // Seamless wooden split-rail fence (32×32)
  s[O.FENCE] = spriteHi(32, 32, (p) => {
    // Horizontal rails spanning 0..32 for seamless tiling
    for (const ry of [12, 20]) {
      p.R(0, ry, 32, 4, '#c48e4c');
      p.R(0, ry, 32, 1, '#e0ac68');
      p.R(0, ry + 3, 32, 1, '#8c5c2a');
    }
    // Two vertical posts with beveled caps and nail heads
    for (const px of [4, 23]) {
      p.R(px, 8, 5, 21, '#a47034');
      p.R(px, 8, 2, 20, '#c69050');
      p.R(px + 4, 9, 1, 20, '#74481e');
      p.R(px - 1, 7, 7, 2, '#d8a260');
      p.P(px + 2, 13, '#4c4e5c'); p.P(px + 2, 21, '#4c4e5c');
    }
  }, OUT_WOOD);

  // Upright wooden surfboard in sand (20×44) — approved Style A
  s[O.SURFBOARD] = spriteHi(20, 44, (p) => {
    p.R(8, 2, 4, 3, '#f8eed8');
    p.R(6, 5, 8, 5, '#f8eed8');
    p.R(5, 10, 10, 26, '#f8eed8');
    p.R(6, 36, 8, 4, '#f8eed8');
    p.R(6, 6, 2, 30, '#ffffff');
    p.R(13, 10, 2, 26, '#dcd0b4');
    p.R(9, 4, 2, 35, '#e8583c'); p.R(9, 4, 1, 35, '#ff7e60');
    p.R(6, 16, 8, 2, '#2a8ab8');
    p.R(3, 37, 14, 5, '#d8be80'); p.R(5, 36, 10, 2, '#edd89e');
  }, OUT_DARK);

  // Slatted wooden park bench (32×32) — approved Style A
  s[O.BENCH] = spriteHi(32, 32, (p) => {
    p.R(4, 12, 3, 17, '#343644'); p.R(25, 12, 3, 17, '#343644');
    p.R(3, 16, 4, 2, '#4c5064'); p.R(25, 16, 4, 2, '#4c5064');
    p.R(3, 9, 26, 4, '#b87c3c'); p.R(3, 9, 26, 1, '#d69c5a'); p.R(3, 12, 26, 1, '#845424');
    p.R(3, 14, 26, 3, '#a86e32'); p.R(3, 14, 26, 1, '#c68a48');
    p.R(2, 18, 28, 5, '#c48642'); p.R(2, 18, 28, 1, '#e0a662'); p.R(2, 21, 28, 1, '#8c5a28'); p.R(2, 22, 28, 1, '#6c421c');
    p.P(6, 10, '#4c5064'); p.P(25, 10, '#4c5064'); p.P(6, 19, '#4c5064'); p.P(25, 19, '#4c5064');
  }, OUT_DARK);

  // Oak cooper's barrel with iron hoops (32×32)
  s[O.BARREL] = spriteHi(32, 32, (p) => {
    // Bowed wooden stave body
    p.R(9, 6, 14, 22, '#a87038');
    p.R(7, 9, 18, 16, '#a87038');
    // Sunlit left staves + shaded right staves + stave seams
    p.R(9, 7, 5, 20, '#c88e4c');
    p.R(10, 8, 2, 18, '#dca462');
    p.R(21, 8, 3, 18, '#7c4e24');
    for (const sx of [12, 16, 20]) p.R(sx, 8, 1, 19, '#764a22');
    // Recessed barrel top rim
    p.R(9, 6, 14, 3, '#8c5c2c'); p.R(10, 6, 12, 1, '#d49a56');
    p.R(9, 27, 14, 1, '#643c1a');
    // Riveted iron hoops
    for (const hy of [11, 21]) {
      p.R(7, hy, 18, 3, '#484c5a');
      p.R(8, hy, 8, 1, '#707688');
      p.R(7, hy + 2, 18, 1, '#2a2c38');
      p.P(10, hy + 1, '#8e94a4'); p.P(21, hy + 1, '#2a2c38');
    }
  }, OUT_WOOD);

  // Braced wooden shipping crate (32×32)
  s[O.CRATE] = spriteHi(32, 32, (p) => {
    p.R(6, 8, 20, 20, '#b88442');
    // Recessed inner planks
    p.R(9, 11, 14, 14, '#a47236');
    for (const py of [15, 20]) p.R(9, py, 14, 1, '#7c5224');
    // Diagonal timber brace
    pxLine(p, 10, 23, 21, 12, '#c89450');
    pxLine(p, 10, 24, 22, 12, '#b4803e');
    pxLine(p, 11, 24, 22, 13, '#845828');
    // Outer beveled frame planks
    p.R(6, 8, 20, 3, '#d49e58'); p.R(6, 8, 20, 1, '#e8b874');
    p.R(6, 25, 20, 3, '#8e5e2c');
    p.R(6, 11, 3, 14, '#c8924e'); p.R(23, 11, 3, 14, '#926230');
    // Corner iron nails
    for (const [nx, ny] of [[7, 9], [24, 9], [7, 26], [24, 26]]) p.P(nx, ny, '#484a58');
  }, OUT_WOOD);

  // Terracotta planter box with blooms (32×32) — approved Style A
  s[O.FLOWERPOT] = spriteHi(32, 32, (p) => {
    p.R(6, 16, 20, 4, '#cc6a42'); p.R(6, 16, 20, 1, '#e88a60'); p.R(6, 19, 20, 1, '#98482a');
    p.R(8, 20, 16, 9, '#b85a36'); p.R(9, 20, 4, 9, '#d07048'); p.R(20, 20, 4, 9, '#8c4024');
    disc(p, 16, 13, 8, 5, '#3a8c40');
    disc(p, 13, 11, 4, 3, '#58b252');
    for (const [fx, fy, c] of [[11, 10, '#f25464'], [16, 8, '#f8dc4a'], [20, 11, '#f278b8'], [14, 13, '#ffffff']]) {
      p.R(fx, fy, 3, 2, c); p.P(fx + 1, fy, '#fff6c8');
    }
  }, OUT_DARK);

  // Striped beach umbrella (36×52) — approved Style A
  s[O.UMBRELLA] = spriteHi(36, 52, (p) => {
    p.R(17, 20, 2, 30, '#a87840'); p.R(17, 20, 1, 30, '#d29e5e');
    for (let y = 4; y < 21; y++) {
      const half = Math.min(16, Math.round(Math.sqrt(Math.max(0, 1 - Math.pow((20 - y) / 17, 2))) * 16));
      for (let x = 18 - half; x < 18 + half; x++) {
        const band = Math.floor((x - (18 - half)) / Math.max(2, Math.floor((half * 2) / 5)));
        const red = (band & 1) === 0;
        const topHi = y < 9;
        p.P(x, y, red ? (topHi ? '#f06458' : '#d63e38') : (topHi ? '#ffffff' : '#f0e6d2'));
      }
    }
    for (let x = 2; x < 34; x += 4) p.R(x, 21, 3, 2, ((x / 4) & 1) ? '#d63e38' : '#e6dac4');
    p.R(17, 2, 2, 2, '#f2c23e');
  }, OUT_DARK);

  // Tofino beach bonfire static frame (32×40)
  s[O.BONFIRE] = makeBonfireFramesHi()[0];

  // Amsterdam canal omafiets bicycle with tulip basket (32×28)
  s[O.BIKE] = spriteHi(32, 28, (p) => {
    const tire = '#24242e', rim = '#cfd4dc', spoke = '#8c929e', frame = '#1d6858', frameHi = '#328c78';
    // Rear & front spoked wheels
    for (const cx of [7, 24]) {
      ring(p, cx, 20, 6, tire);
      ring(p, cx, 20, 5, rim);
      pxLine(p, cx - 4, 20, cx + 4, 20, spoke);
      pxLine(p, cx, 16, cx, 24, spoke);
      pxLine(p, cx - 3, 17, cx + 3, 23, spoke);
      pxLine(p, cx - 3, 23, cx + 3, 17, spoke);
      p.R(cx - 1, 19, 2, 2, tire);
    }
    // Dutch emerald step-through frame
    pxLine(p, 7, 20, 14, 19, frame); // chainstay
    pxLine(p, 7, 20, 11, 12, frame); // seatstay
    pxLine(p, 11, 11, 14, 19, frame); // seat tube
    pxLine(p, 11, 12, 21, 12, frame); p.R(12, 11, 8, 1, frameHi); // top tube
    pxLine(p, 14, 19, 21, 13, frame); // down tube
    pxLine(p, 21, 11, 24, 20, frame); p.P(21, 13, frameHi); // front fork
    // Chainring & crank
    disc(p, 14, 19, 2, 2, '#969ca8'); p.P(14, 19, '#24242e');
    // Leather saddle + handlebars
    p.R(8, 8, 6, 2, '#6c4022'); p.R(9, 8, 4, 1, '#985e34');
    p.R(20, 6, 2, 6, '#cfd4dc'); p.R(17, 6, 4, 2, tire);
    // Wicker front basket overflowing with Dutch tulips
    p.R(23, 8, 8, 6, '#c89c58');
    p.R(23, 8, 8, 1, '#e2b874');
    p.R(23, 10, 8, 1, '#9e7436');
    p.R(23, 12, 8, 1, '#9e7436');
    p.R(24, 5, 2, 3, '#389642'); p.R(27, 5, 2, 3, '#389642');
    p.R(23, 5, 2, 2, '#e83c48'); p.R(26, 4, 2, 2, '#f8c838'); p.R(29, 5, 2, 2, '#f070b0');
  }, OUT_DARK);

  // Moroccan hammered-brass mint tea table (32×32)
  s[O.TEATABLE] = spriteHi(32, 32, (p) => {
    // Carved wooden folding legs
    p.R(8, 22, 4, 8, '#7a4c24'); p.R(9, 22, 1, 8, '#9e6836');
    p.R(20, 22, 4, 8, '#7a4c24'); p.R(21, 22, 1, 8, '#9e6836');
    p.R(10, 26, 12, 2, '#5e3818');
    // Hammered brass tray (siniya) with zellige mosaic dots
    p.R(4, 18, 24, 5, '#d8a436');
    p.R(2, 19, 28, 3, '#d8a436');
    p.R(5, 18, 22, 2, '#f6d672');
    p.R(4, 22, 24, 1, '#9e701c');
    p.R(9, 20, 2, 1, '#369a8a'); p.R(21, 20, 2, 1, '#369a8a'); p.R(15, 21, 2, 1, '#c83838');
    // Silver Moroccan teapot (berrad)
    p.R(12, 10, 8, 8, '#c6ccd4');
    p.R(13, 10, 3, 7, '#eef2f6'); p.P(14, 11, '#ffffff');
    p.R(12, 17, 8, 1, '#8c929e');
    p.R(14, 8, 4, 2, '#cfd4dc'); p.R(15, 6, 2, 2, '#eef2f6'); // domed lid + finial
    pxLine(p, 20, 14, 24, 10, '#b4bac4'); pxLine(p, 20, 15, 24, 11, '#8c929e'); // spout
    p.R(10, 11, 2, 5, '#969ca8'); p.P(11, 11, '#cfd4dc'); // handle
    // Two ornate mint tea glasses with fresh green nana sprigs
    for (const gx of [5, 23]) {
      p.R(gx, 14, 4, 5, '#d09e3e');
      p.R(gx, 14, 2, 4, '#f4d270');
      p.R(gx, 16, 4, 1, '#9e6e1e');
      p.R(gx + 1, 11, 2, 3, '#3ea848'); p.P(gx + 2, 11, '#78dc6e');
    }
  }, OUT_WOOD);

  // Parisian bistro marble table with chess, espresso & croissant (32×36)
  s[O.CAFE_TABLE] = spriteHi(32, 36, (p) => {
    // Cast-iron bistro pedestal + scrolled base
    p.R(14, 20, 4, 12, '#2a2c36'); p.R(14, 20, 1, 12, '#4a4e5e');
    p.R(10, 30, 12, 2, '#2a2c36');
    p.R(7, 32, 18, 2, '#3a3c4a'); p.R(8, 32, 16, 1, '#525668');
    // Round white Carrara marble tabletop
    p.R(4, 14, 24, 6, '#f0ece4');
    p.R(2, 16, 28, 3, '#f0ece4');
    p.R(5, 14, 22, 2, '#ffffff');
    p.R(4, 19, 24, 2, '#c8c0b4');
    // Chessboard + white king & black queen
    for (let x = 10; x < 22; x += 2) for (let y = 14; y < 18; y += 2) {
      p.R(x, y, 2, 2, ((x + y) / 2) % 2 ? '#5a3a24' : '#f4e0b0');
    }
    p.R(12, 10, 2, 4, '#ffffff'); p.R(12, 8, 2, 2, '#e4e8f0'); // white king
    p.R(18, 10, 2, 4, '#1a1a26'); p.P(18, 9, '#3e4254'); p.P(19, 9, '#1a1a26'); // black queen
    // Espresso cup on right + golden croissant on left
    p.R(24, 12, 4, 4, '#ffffff'); p.R(28, 13, 1, 2, '#dce2ec'); p.R(25, 12, 2, 1, '#5a3418');
    p.R(4, 14, 5, 2, '#e09c38'); p.R(5, 13, 3, 2, '#f6c864');
  }, OUT_DARK);

  // Red-tape cordon gate (Min-Cut) (32×32)
  s[O.REDTAPE] = spriteHi(32, 32, (p) => {
    // Weighted stanchion posts
    for (const px of [2, 26]) {
      p.R(px, 8, 4, 21, '#3a3c4a'); p.R(px, 8, 1, 20, '#62667a');
      p.R(px + 1, 6, 2, 2, '#c8ced8'); // chrome finial
      p.R(px - 1, 28, 6, 2, '#2a2c38');
    }
    // Red-and-cream hazard-striped ribbon
    for (let x = 6; x < 26; x++) {
      for (let dy = 0; dy < 6; dy++) {
        const stripe = ((x + dy) >> 2) & 1;
        const col = stripe ? (dy === 0 ? '#ffffff' : '#f6eee0') : (dy === 0 ? '#ff6a6a' : dy === 5 ? '#a82226' : '#e43838');
        p.P(x, 12 + dy, col);
      }
    }
    // Hanging "DENIED" official tag
    p.R(10, 18, 12, 7, '#f8f0e0');
    p.R(10, 24, 12, 1, '#d2c6b0');
    p.R(12, 20, 8, 2, '#c83434');
    p.R(13, 23, 6, 1, '#8c7e6a');
  }, OUT_DARK);

  // Driveway basketball hoop (32×60) — approved Style A
  s[O.HOOP] = spriteHi(32, 60, (p) => {
    p.R(9, 51, 14, 7, '#2a2c38'); p.R(10, 51, 12, 2, '#484c5e');
    p.R(14, 18, 4, 34, '#444858'); p.R(14, 18, 1, 34, '#6e7488');
    p.R(4, 3, 24, 16, '#f4f6fa');
    p.R(4, 3, 24, 2, '#d2d8e4'); p.R(4, 17, 24, 2, '#bcc4d4');
    p.R(5, 4, 22, 1, '#d8383c'); p.R(5, 17, 22, 1, '#d8383c');
    p.R(5, 4, 1, 14, '#d8383c'); p.R(26, 4, 1, 14, '#d8383c');
    p.R(11, 9, 10, 7, '#d8383c'); p.R(12, 10, 8, 5, '#f4f6fa');
    p.R(10, 17, 12, 2, '#e86420'); p.R(11, 17, 10, 1, '#ff8a40');
    for (let y = 19; y < 26; y++) {
      const inset = Math.floor((y - 19) / 3);
      for (let x = 11 + inset; x <= 20 - inset; x++) {
        if (((x + y) & 1) === 0) p.P(x, y, '#f4f0e8');
      }
    }
  }, OUT_DARK);

  // Orange traffic cone with white reflective collar (32×32)
  s[O.CONE] = spriteHi(32, 32, (p) => {
    // Weighted base
    p.R(5, 25, 22, 5, '#c64c18');
    p.R(6, 25, 20, 2, '#ea6c28');
    p.R(5, 29, 22, 1, '#8c3210');
    // Tapered safety-orange body
    for (let y = 5; y < 25; y++) {
      const half = 2 + Math.floor((y - 5) / 2.2);
      p.R(16 - half, y, half * 2, 1, '#f07424');
      p.R(16 - half, y, 2, 1, '#ffa252');
      p.R(14 + half, y, 2, 1, '#c05210');
    }
    p.R(14, 4, 4, 2, '#f07424'); p.R(14, 4, 2, 1, '#ffa252');
    // Reflective white collar band
    p.R(11, 13, 10, 4, '#f2f4f8');
    p.R(11, 13, 4, 4, '#ffffff');
    p.R(19, 13, 2, 4, '#c4cad4');
  }, OUT_DARK);

  // Stacked stolen suitcases, passport & DSLR camera (32×32)
  s[O.LUGGAGE] = spriteHi(32, 32, (p) => {
    // Large navy hard-shell suitcase
    p.R(2, 18, 26, 12, '#2c4878');
    p.R(2, 18, 26, 2, '#4a6ca4');
    p.R(2, 28, 26, 2, '#1c3054');
    p.R(12, 16, 6, 2, '#1a1a26'); // handle
    p.R(8, 21, 2, 6, '#cfd4dc'); p.R(20, 21, 2, 6, '#cfd4dc'); // silver clasps
    p.R(11, 23, 8, 1, '#3c5a90'); p.R(11, 25, 8, 1, '#3c5a90');
    // Vintage crimson suitcase on top
    p.R(6, 8, 18, 10, '#c8363c');
    p.R(6, 8, 18, 2, '#ea5a5c');
    p.R(6, 16, 18, 2, '#8c2026');
    p.R(12, 6, 6, 2, '#3a2a20');
    p.R(6, 12, 18, 2, '#f2c23e'); p.R(14, 12, 3, 2, '#fff0a0'); // gold strap + buckle
    // Tan canvas duffel tucked right
    p.R(22, 10, 8, 6, '#c8a060'); p.R(22, 10, 8, 2, '#e2be7e'); p.R(28, 14, 2, 2, '#8a6838');
    // Burgundy passport poking left
    p.R(2, 12, 4, 6, '#6e1e32'); p.R(3, 13, 2, 1, '#f2c23e'); p.R(3, 15, 2, 2, '#a8384a');
    // Compact DSLR camera + strap on front-right
    pxLine(p, 26, 18, 29, 23, '#1c1c26');
    p.R(23, 23, 8, 6, '#2a2c36'); p.R(24, 23, 6, 1, '#4a4e5e');
    p.R(25, 24, 4, 4, '#5a6e86'); p.R(26, 25, 2, 2, '#c8ecff'); p.P(29, 24, '#e83c3c');
  }, OUT_DARK);

  // Wreckers' false ship-lantern on a weathered timber post (32×60)
  s[O.LANTERN] = spriteHi(32, 60, (p) => {
    // Weathered wooden post + stone collar base
    p.R(6, 4, 4, 52, '#6a4424');
    p.R(6, 4, 2, 51, '#8e6036');
    p.R(9, 5, 1, 50, '#4a2c16');
    p.R(2, 53, 12, 5, '#5a5a66'); p.R(3, 53, 6, 2, '#80808e'); p.R(2, 57, 12, 1, '#3a3a46');
    // Crossarm + diagonal timber brace
    p.R(6, 4, 20, 4, '#6a4424'); p.R(7, 4, 18, 2, '#8e6036');
    pxLine(p, 10, 14, 15, 8, '#6a4424'); pxLine(p, 10, 13, 14, 8, '#8e6036');
    // Iron chain & hook
    p.R(22, 8, 2, 5, '#3a3c4a');
    // Hanging brass/iron hurricane ship's lantern
    p.R(19, 13, 8, 2, '#3a3c4a'); p.R(21, 11, 4, 2, '#565a6c');
    p.R(18, 15, 10, 13, '#3a3c4a');
    p.R(20, 16, 6, 10, '#ffd43e');
    p.R(21, 17, 4, 8, '#fff2a4');
    p.R(22, 19, 2, 4, '#ffffff');
    p.R(20, 20, 6, 1, '#4c4e5c'); // lantern cage ring
    p.R(18, 28, 10, 2, '#3a3c4a'); p.R(20, 30, 6, 2, '#2a2c38');
  }, OUT_WOOD);

  // Roadside Canadian moose statue on granite plinth (32×52)
  s[O.MOOSE] = spriteHi(32, 52, (p) => {
    const fur = '#6a4024', furL = '#8c5834', furD = '#482816', ant = '#dcd0a8', antD = '#a8966e';
    // Granite plinth + riveted brass plaque
    p.R(2, 42, 28, 8, '#9898a2'); p.R(2, 42, 28, 2, '#c4c4ce'); p.R(2, 48, 28, 2, '#70707a');
    p.R(10, 44, 12, 3, '#f2c23e'); p.R(11, 44, 10, 1, '#fff0a0');
    // Long moose legs (near & far) with pale stockings
    p.R(11, 30, 4, 12, fur); p.R(15, 30, 2, 10, furD);
    p.R(23, 30, 4, 12, fur); p.R(27, 30, 2, 10, furD);
    p.R(11, 38, 4, 4, '#a88a6a'); p.R(23, 38, 4, 4, '#a88a6a');
    p.R(11, 41, 4, 1, '#2a2420'); p.R(23, 41, 4, 1, '#2a2420'); // hooves
    // Muscular body + distinctive high front shoulder hump
    p.R(11, 18, 18, 12, fur);
    p.R(11, 15, 10, 3, fur); p.R(13, 13, 6, 2, furL);
    p.R(14, 15, 10, 3, furL);
    p.R(11, 28, 18, 2, furD); p.R(29, 20, 2, 4, furD); // tail
    // Neck, drooping head facing left, bulbous muzzle & throat bell
    p.R(7, 16, 6, 8, fur);
    p.R(4, 12, 8, 8, fur);
    p.R(1, 16, 6, 7, furL); p.R(1, 21, 5, 2, furD); p.P(2, 18, '#1a1a24'); // nostril
    p.P(8, 14, '#1a1a24'); p.P(9, 14, '#ffffff'); // eye
    p.R(6, 20, 4, 7, furD); p.R(7, 27, 2, 2, furD); // dewlap bell
    p.R(10, 10, 2, 4, furD); // ear
    // Broad sweeping palmate antlers fanning up and back
    p.R(3, 6, 8, 4, ant); p.R(2, 4, 2, 2, ant); p.R(5, 4, 2, 2, ant); p.R(9, 4, 2, 2, ant);
    p.R(8, 9, 2, 3, antD); p.R(3, 8, 3, 2, antD);
    p.R(10, 6, 10, 4, ant); p.R(12, 4, 2, 2, ant); p.R(16, 4, 2, 2, ant); p.R(19, 4, 2, 2, ant);
    p.R(10, 8, 2, 4, antD); p.R(14, 8, 4, 2, antD); p.R(19, 8, 2, 2, antD);
    p.R(4, 6, 5, 1, '#f4ecd4'); p.R(12, 6, 6, 1, '#f4ecd4');
  }, OUT_WOOD);

  // ── INTERIORS & FURNITURE ──

  // Youssef's Stickerdex fridge full of magnets (32×52)
  s[O.FRIDGE] = spriteHi(32, 52, (p) => {
    drawFridgeBody(p);
    // Pinned postcard + mini magnet on freezer door
    p.R(7, 6, 7, 6, '#f8e6a2'); p.R(8, 7, 5, 2, '#58a8e0'); p.R(8, 9, 5, 2, '#4ea654');
    p.R(16, 8, 4, 4, '#e83c48'); p.P(17, 9, '#ff949a');
    // Six colourful souvenir magnets on main door
    const mags = ['#e83c48', '#f8c838', '#3c8ce8', '#3fa848', '#f070b0', '#f88830'];
    for (let i = 0; i < 6; i++) {
      const mx = 7 + (i % 3) * 5;
      const my = 26 + Math.floor(i / 3) * 8;
      p.R(mx, my, 4, 4, mags[i]);
      p.P(mx, my, '#ffffff');
      p.R(mx, my + 4, 4, 1, '#c8d2de');
    }
  }, OUT_DARK);

  // Bare fridge after the Collector's theft + single grey feather (32×52)
  s[O.FRIDGE_BARE] = spriteHi(32, 52, (p) => {
    drawFridgeBody(p);
    // Faint pale ghost rectangles where magnets hung
    p.R(7, 6, 7, 6, '#f8fbfd'); p.R(16, 8, 4, 4, '#f8fbfd');
    for (let i = 0; i < 6; i++) {
      p.R(7 + (i % 3) * 5, 26 + Math.floor(i / 3) * 8, 4, 4, '#f8fbfd');
    }
    // Single grey feather resting near the bottom
    pxLine(p, 11, 43, 20, 38, '#7a808c');
    pxLine(p, 12, 42, 19, 38, '#9ea4b2');
    p.R(15, 39, 4, 2, '#b8bec8');
    p.P(20, 38, '#dce0e8');
  }, OUT_DARK);

  // Rest-stop cozy bed (32×32)
  s[O.BED] = spriteHi(32, 32, (p) => {
    // Oak headboard + frame + corner feet
    p.R(2, 3, 28, 24, '#784824');
    p.R(2, 3, 28, 3, '#9a6034');
    p.R(2, 26, 4, 4, '#583216'); p.R(26, 26, 4, 4, '#583216');
    // Mattress + plump white pillows
    p.R(4, 6, 24, 20, '#f4f0e8');
    p.R(5, 6, 10, 6, '#ffffff'); p.R(17, 6, 10, 6, '#ffffff');
    p.R(5, 11, 10, 1, '#d4dce6'); p.R(17, 11, 10, 1, '#d4dce6');
    // Quilted cobalt duvet + turned-down lip
    p.R(4, 14, 24, 12, '#3a6ac0');
    p.R(4, 14, 24, 2, '#5c8cdc');
    p.R(4, 24, 24, 2, '#284c92');
    for (let x = 8; x < 26; x += 6) p.R(x, 17, 1, 7, '#2d56a2');
  }, OUT_WOOD);

  // Desk with glowing laptop & coffee mug (32×36)
  s[O.DESK] = spriteHi(32, 36, (p) => {
    // Wooden desk surface + legs + drawer apron
    p.R(2, 16, 28, 6, '#a87038');
    p.R(2, 16, 28, 2, '#cc9252');
    p.R(2, 21, 28, 1, '#7a4a24');
    p.R(4, 22, 4, 12, '#7a4a24'); p.R(5, 22, 1, 12, '#986032');
    p.R(24, 22, 4, 12, '#7a4a24'); p.R(25, 22, 1, 12, '#986032');
    p.R(10, 19, 12, 2, '#8c5a2c'); p.R(15, 19, 2, 1, '#d8c088');
    // Open laptop with glowing cyan display
    p.R(8, 4, 16, 11, '#262834');
    p.R(10, 6, 12, 7, '#46cee0');
    p.R(10, 6, 12, 2, '#2b8ea8');
    p.R(11, 9, 7, 1, '#b8f8ff'); p.R(11, 11, 5, 1, '#8cf0fa');
    p.R(6, 15, 20, 2, '#949aa6'); p.R(8, 15, 16, 1, '#c8ced8');
    // Warm coffee mug on right
    p.R(24, 12, 4, 4, '#f6efe0'); p.R(28, 13, 1, 2, '#dcd2be'); p.R(25, 12, 2, 1, '#643a1c');
  }, OUT_WOOD);

  // Tall packed wooden bookshelf (32×52)
  s[O.SHELF] = spriteHi(32, 52, (p) => {
    p.R(2, 2, 28, 48, '#8a5a2c');
    p.R(2, 2, 28, 2, '#b47c44');
    p.R(4, 4, 24, 44, '#563218');
    const books = ['#c84646', '#3a6ac0', '#e8be56', '#4a9852', '#e86ca8', '#7c56b8'];
    for (let r = 0; r < 4; r++) {
      const sy = 14 + r * 10;
      p.R(4, sy, 24, 2, '#a87038');
      p.R(4, sy, 24, 1, '#cc9252');
      let bx = 5;
      for (let b = 0; b < 6 && bx < 26; b++) {
        const bw = 3 + ((b + r) % 2);
        const bh = 7 + ((b * 3 + r) % 2);
        const col = books[(b + r * 2) % books.length];
        p.R(bx, sy - bh, bw, bh, col);
        p.R(bx, sy - bh, 1, bh, 'rgba(255,255,255,0.22)');
        p.R(bx, sy - bh + 2, bw, 1, 'rgba(255,255,255,0.28)');
        bx += bw + 1;
      }
    }
  }, OUT_WOOD);

  // Seamless kitchen counter (32×32)
  s[O.COUNTER] = spriteHi(32, 32, (p) => {
    // Marble countertop
    p.R(0, 8, 32, 5, '#f6f2ea');
    p.R(0, 8, 32, 2, '#ffffff');
    p.R(0, 12, 32, 1, '#d2c8b4');
    // Cabinetry + two recessed doors + knobs
    p.R(0, 13, 32, 17, '#d4c2a2');
    p.R(0, 28, 32, 2, '#9e8c6e');
    for (const dx of [5, 18]) {
      p.R(dx, 16, 9, 10, '#c2b08e');
      p.R(dx, 16, 9, 1, '#e6d6b8');
      p.R(dx, 25, 9, 1, '#a29070');
    }
    p.R(12, 20, 2, 2, '#686e7c'); p.R(19, 20, 2, 2, '#686e7c');
  }, OUT_WOOD);

  // Dining table with plates & meal (32×32)
  s[O.TABLE] = spriteHi(32, 32, (p) => {
    p.R(2, 8, 28, 14, '#a87038');
    p.R(2, 8, 28, 2, '#cc9252');
    p.R(2, 20, 28, 2, '#7e4e24');
    p.R(4, 22, 4, 8, '#764822'); p.R(5, 22, 1, 8, '#965e30');
    p.R(24, 22, 4, 8, '#764822'); p.R(25, 22, 1, 8, '#965e30');
    // Ceramic plates + meal
    p.R(7, 11, 7, 5, '#f4f0e8'); p.R(8, 12, 5, 3, '#ffffff'); p.R(7, 15, 7, 1, '#d0c6b4');
    p.R(18, 12, 7, 5, '#f4f0e8'); p.R(19, 13, 5, 3, '#e8a23e'); p.R(20, 13, 2, 1, '#ffd470');
  }, OUT_WOOD);

  // Plush teal sofa with mustard throw pillow (32×32)
  s[O.COUCH] = spriteHi(32, 32, (p) => {
    // Backrest + seat cushions
    p.R(1, 6, 30, 11, '#388676');
    p.R(2, 6, 28, 2, '#52a694');
    p.R(2, 16, 28, 10, '#48a48e');
    p.R(3, 16, 26, 2, '#66bfa8');
    p.R(15, 16, 2, 9, '#2c685a'); // cushion split
    p.R(2, 24, 28, 2, '#2a6456');
    // Rolled armrests
    p.R(0, 10, 4, 17, '#2c6a5a'); p.R(1, 10, 2, 15, '#3e8a78');
    p.R(28, 10, 4, 17, '#2c6a5a'); p.R(29, 10, 2, 15, '#3e8a78');
    // Mustard throw pillow + dark wood feet
    p.R(7, 10, 7, 6, '#e8be54'); p.R(8, 10, 5, 2, '#ffe088'); p.R(7, 15, 7, 1, '#be9432');
    p.R(3, 27, 4, 3, '#5a3418'); p.R(25, 27, 4, 3, '#5a3418');
  }, OUT_DARK);

  // ── AIRPORT, TOWER & TRANSIT ──

  // Ferry-pass steel turnstile gate (32×36)
  s[O.TURNSTILE] = spriteHi(32, 36, (p) => {
    p.R(6, 8, 20, 24, '#585e6c');
    p.R(6, 8, 20, 2, '#848a9a');
    p.R(6, 30, 20, 2, '#383c48');
    // Card-reader console + glowing cyan display + red lock LED
    p.R(8, 10, 16, 8, '#262834');
    p.R(10, 12, 10, 4, '#48d0e4'); p.R(11, 12, 4, 1, '#a4f4ff');
    p.R(21, 12, 2, 2, '#ee3a3a'); p.P(21, 12, '#ff9898');
    // Stainless steel barrier bar across full tile width
    p.R(0, 20, 32, 4, '#c8ced8');
    p.R(0, 20, 32, 1, '#ffffff');
    p.R(0, 23, 32, 1, '#848a98');
    p.R(14, 24, 4, 8, '#383c48');
    p.R(4, 32, 24, 2, '#343644');
  }, OUT_DARK);

  // Seamless airport baggage carousel belt segment (32×26)
  s[O.CAROUSEL] = spriteHi(32, 26, (p) => {
    // Steel top lip
    p.R(0, 2, 32, 2, '#d4d8e0'); p.R(0, 2, 32, 1, '#eef2f6');
    p.R(0, 4, 32, 2, '#969ca8');
    // Rubber slat conveyor belt
    p.R(0, 6, 32, 10, '#282a34');
    for (let x = 0; x < 32; x += 8) {
      p.R(x, 6, 2, 10, '#16161e');
      p.R(x + 2, 6, 4, 2, '#444654');
    }
    // Rubber apron flaps + riveted steel skirt with hazard dashes
    p.R(0, 16, 32, 2, '#181820');
    for (let x = 2; x < 32; x += 4) p.R(x, 18, 2, 1, '#181820');
    p.R(0, 18, 32, 6, '#666a78');
    p.R(0, 18, 32, 1, '#808494');
    p.R(0, 23, 32, 1, '#464a56');
    for (let x = 2; x < 30; x += 8) {
      p.R(x, 20, 3, 2, '#f2c23e'); p.R(x + 3, 20, 2, 2, '#1a1a24');
    }
  }, OUT_DARK);

  // Departures board on steel legs (32×60) — approved Style A
  s[O.SCREEN] = spriteHi(32, 60, (p) => {
    p.R(6, 40, 4, 16, '#585c6a'); p.R(22, 40, 4, 16, '#585c6a');
    p.R(6, 40, 1, 16, '#848898'); p.R(22, 40, 1, 16, '#848898');
    p.R(4, 55, 8, 3, '#343644'); p.R(20, 55, 8, 3, '#343644');
    p.R(1, 4, 30, 36, '#282a36'); p.R(1, 4, 30, 2, '#4a4e60');
    p.R(3, 8, 26, 29, '#0c101e');
    p.R(5, 10, 16, 2, '#f8b434'); p.R(23, 10, 4, 2, '#ffe8a0');
    for (let r = 0; r < 6; r++) {
      const y = 15 + r * 4;
      p.R(5, y, 5, 2, '#e69c24'); p.R(12, y, 8 + (r % 2) * 2, 2, '#f8be40');
      p.R(23, y, 4, 2, r === 2 ? '#f04242' : '#58d874');
    }
  }, OUT_DARK);

  // Seamless CN Tower glass safety railing (32×36)
  s[O.RAILING] = spriteHi(32, 36, (p) => {
    // Translucent tempered glass panel + diagonal sky reflections
    p.R(0, 8, 32, 22, 'rgba(148,206,246,0.5)');
    pxLine(p, 6, 14, 10, 10, 'rgba(255,255,255,0.82)');
    pxLine(p, 7, 14, 11, 10, 'rgba(255,255,255,0.45)');
    pxLine(p, 18, 24, 26, 16, 'rgba(255,255,255,0.62)');
    pxLine(p, 19, 24, 27, 16, 'rgba(255,255,255,0.32)');
    // Brushed aluminum top handrail
    p.R(0, 4, 32, 4, '#b8c0cc'); p.R(0, 4, 32, 2, '#eef2f8'); p.R(0, 7, 32, 1, '#7e8694');
    // Vertical steel post on left edge + glass clamps
    p.R(0, 4, 4, 28, '#88909e'); p.R(0, 4, 2, 28, '#cfd4de');
    p.R(4, 12, 2, 3, '#5a606e'); p.R(4, 24, 2, 3, '#5a606e');
    // Heavy steel floor sill
    p.R(0, 30, 32, 4, '#585c68'); p.R(0, 30, 32, 1, '#7e8494');
  }, OUT_DARK);

  // ── MONACO CASINO & COLLECTOR'S VAULT ──

  // Casino green-felt card table (32×32)
  s[O.FELT] = spriteHi(32, 32, (p) => {
    // Mahogany frame + brass trim + legs
    p.R(0, 8, 32, 18, '#885622');
    p.R(0, 8, 32, 2, '#e8b84a');
    p.R(0, 24, 32, 2, '#623a14');
    p.R(4, 26, 4, 5, '#4a2a10'); p.R(24, 26, 4, 5, '#4a2a10');
    // Emerald baize felt surface
    p.R(2, 10, 28, 14, '#1c7a48');
    p.R(2, 10, 28, 2, '#2a9c5e');
    p.R(2, 22, 28, 2, '#145c34');
    p.R(4, 20, 24, 1, '#d8b048'); // subtle gold betting line
    // Fanned playing cards
    p.R(6, 13, 6, 5, '#f6f6f6'); p.R(8, 14, 2, 3, '#cc283c');
    p.R(11, 14, 5, 4, '#eaeef4'); p.P(13, 15, '#1a1a24');
    // Stacks of red & blue casino chips
    p.R(20, 12, 4, 8, '#e83c3c'); p.R(20, 12, 4, 2, '#ff8a8a'); p.R(20, 15, 4, 1, '#ffffff');
    p.R(25, 14, 4, 6, '#2a6ab8'); p.R(25, 14, 4, 2, '#6ea8ec'); p.R(25, 17, 4, 1, '#ffffff');
  }, OUT_WOOD);

  // Monaco casino slot machine (32×44)
  s[O.SLOT] = spriteHi(32, 44, (p) => {
    // Ruby-crimson chrome cabinet
    p.R(4, 5, 22, 37, '#8c1e2e');
    p.R(4, 5, 22, 2, '#cc3242');
    p.R(5, 7, 3, 33, '#b0283a');
    p.R(4, 40, 22, 2, '#4a0e18');
    // Illuminated gold marquee topper
    p.R(6, 1, 18, 5, '#f2c23e');
    p.R(8, 2, 14, 2, '#fff0a0');
    for (let x = 8; x <= 20; x += 4) p.P(x, 3, '#ffffff');
    // Three-reel display window
    p.R(6, 12, 18, 10, '#f4f6fa');
    p.R(6, 12, 18, 2, '#c8ced8');
    p.R(12, 12, 1, 10, '#aeb6c4'); p.R(18, 12, 1, 10, '#aeb6c4');
    // Reel symbols (cherry 7, gold bell, blue diamond)
    p.R(8, 15, 3, 5, '#e83c3c'); p.P(8, 15, '#ff8e8e');
    p.R(14, 15, 3, 5, '#f2c23e'); p.P(15, 15, '#fff4a8');
    p.R(20, 15, 3, 5, '#3a8ad0'); p.P(21, 15, '#9ad8ff');
    // Button deck + payout coin tray
    p.R(7, 25, 16, 4, '#282a34');
    p.R(9, 26, 3, 2, '#8ef0fa'); p.R(14, 26, 3, 2, '#f2c23e'); p.R(19, 26, 2, 2, '#e83c3c');
    p.R(8, 33, 14, 5, '#262834'); p.R(9, 36, 12, 2, '#8a909e');
    // Chrome lever arm + glossy red knob
    p.R(26, 10, 2, 14, '#cfd4dc'); p.R(26, 10, 1, 14, '#ffffff');
    disc(p, 27, 8, 2, 2, '#e83c3c'); p.P(26, 7, '#ffa0a0');
  }, OUT_DARK);

  // Collector's glass vault case packed with magnets (32×44)
  s[O.VAULT] = spriteHi(32, 44, (p) => {
    p.R(2, 2, 28, 40, '#c6ccd6');
    p.R(2, 2, 28, 2, '#eef2f6');
    p.R(2, 40, 28, 2, '#808694');
    // Glass interior
    p.R(4, 4, 24, 35, '#bce2f4');
    p.R(4, 4, 24, 4, '#d6f0fc');
    const cols = ['#e85a5a', '#5ab0e8', '#f2c23e', '#5ad06a', '#e88a3a', '#b86ae8'];
    for (let r = 0; r < 4; r++) {
      const sy = 12 + r * 8;
      p.R(4, sy, 24, 2, '#82a4b6');
      for (let k = 0; k < 4; k++) {
        const mx = 6 + k * 6;
        p.R(mx, sy - 5, 4, 4, cols[(r * 4 + k) % cols.length]);
        p.P(mx, sy - 5, '#ffffff');
      }
    }
    // Glass glare streak + brass cabinet lock
    p.R(6, 5, 2, 32, 'rgba(255,255,255,0.52)');
    p.R(24, 20, 2, 4, '#f2c23e'); p.P(24, 21, '#1a1a24');
  }, OUT_DARK);

  // ── ARENA, NEW YORK & EUROPE ──

  // Arena stadium seat (32×28, NO outline matching sprites.js!)
  s[O.SEAT] = spriteHi(32, 28, (p) => {
    // Molded crimson backrest + seat number
    p.R(4, 4, 24, 14, '#a82838');
    p.R(4, 4, 24, 2, '#d44c5c');
    p.R(6, 16, 20, 2, '#78182a');
    p.R(13, 8, 6, 2, '#f2c23e'); p.R(14, 8, 4, 1, '#fff0a0');
    // Fold-down seat cushion
    p.R(4, 18, 24, 6, '#8a1e2e');
    p.R(4, 18, 24, 2, '#c23a4a');
    p.R(5, 23, 22, 1, '#5c121e');
    // Charcoal polymer armrests
    p.R(2, 6, 2, 18, '#3a3a48'); p.R(2, 6, 1, 18, '#585a6a');
    p.R(28, 6, 2, 18, '#3a3a48'); p.R(28, 6, 1, 18, '#585a6a');
  }, false);

  // Centre-hung Arena scoreboard (96×88)
  // Exact 2× panel coordinates for renderer.js drawBoard overlay:
  //   big screen: (16,24) 64×24 · scores: (18,50) & (54,50) 24×10 · shot clock: (44,50) 8×10
  s[O.SCOREBOARD] = spriteHi(96, 88, (p) => {
    // Suspension truss cable
    p.R(45, 0, 6, 12, '#585e6a'); p.R(46, 0, 2, 12, '#848a98'); p.R(50, 0, 1, 12, '#343844');
    // Upper arena light ring
    p.R(8, 12, 80, 8, '#282a34');
    p.R(8, 12, 80, 2, '#f2c23e'); p.R(10, 12, 76, 1, '#fff2a4');
    for (let x = 12; x < 88; x += 8) p.R(x, 16, 2, 2, '#fff6c8');
    // Main matte display housing
    p.R(12, 20, 72, 44, '#16161e');
    p.R(12, 20, 72, 2, '#3a3c4a');
    p.R(12, 22, 2, 42, '#2a2c38'); p.R(82, 22, 2, 42, '#0e0e16');
    // Big LED screen at EXACT (16, 24) 64×24
    p.R(16, 24, 64, 24, '#0a0a12');
    p.R(20, 28, 56, 16, '#1a264c');
    p.R(24, 32, 12, 8, '#3a5cb0'); p.R(40, 30, 32, 4, '#5c80d8');
    p.R(40, 37, 24, 3, '#3a5cb0');
    // Score panels at EXACT (18, 50) 24×10 and (54, 50) 24×10
    p.R(18, 50, 24, 10, '#0a0a12');
    p.R(54, 50, 24, 10, '#0a0a12');
    for (const dx of [22, 30, 58, 66]) {
      p.R(dx, 52, 6, 6, '#ff5a3c'); p.R(dx + 2, 54, 2, 2, '#0a0a12'); p.R(dx, 52, 6, 1, '#ff987a');
    }
    // Shot clock panel at EXACT (44, 50) 8×10
    p.R(44, 50, 8, 10, '#0a0a12');
    p.R(46, 52, 4, 6, '#f2c23e'); p.R(46, 52, 4, 1, '#fff2a4');
    // Lower Arena skirt + crimson LED ribbon + bottom pod
    p.R(16, 64, 64, 8, '#282a34');
    p.R(16, 70, 64, 2, '#cc283c'); p.R(18, 70, 60, 1, '#f05262');
    p.R(28, 72, 40, 5, '#1a1a22');
    for (let x = 32; x < 64; x += 6) p.R(x, 74, 3, 1, '#343644');
  }, OUT_DARK);

  // Arena basketball stanchion (32×68)
  s[O.STANCHION] = spriteHi(32, 68, (p) => {
    // Padded navy vinyl base
    p.R(6, 48, 20, 18, '#1e2c5c');
    p.R(6, 48, 20, 3, '#3a4e8e');
    p.R(8, 62, 16, 4, '#121a3a');
    p.R(6, 55, 20, 2, '#f4f6fa');
    // Steel boom arm + angled support strut
    p.R(14, 16, 4, 32, '#5a5e6c'); p.R(14, 16, 1, 32, '#848a9a'); p.R(17, 16, 1, 32, '#383c48');
    pxLine(p, 11, 48, 14, 38, '#464a58'); pxLine(p, 20, 48, 17, 38, '#464a58');
    // Tempered-glass backboard + chrome frame + white shooter's box
    p.R(2, 2, 28, 18, 'rgba(200,232,252,0.74)');
    p.R(2, 2, 28, 2, '#f4f6fa'); p.R(2, 18, 28, 2, '#cfd6e2');
    p.R(2, 2, 2, 18, '#f4f6fa'); p.R(28, 2, 2, 18, '#cfd6e2');
    pxLine(p, 5, 13, 11, 7, 'rgba(255,255,255,0.65)');
    p.R(10, 8, 12, 2, '#ffffff'); p.R(10, 8, 2, 8, '#ffffff'); p.R(20, 8, 2, 8, '#ffffff');
    // Breakaway orange rim + woven pixel net
    p.R(8, 20, 16, 2, '#e86c24'); p.R(9, 20, 14, 1, '#ff984c');
    for (let y = 22; y < 29; y++) {
      const inset = Math.floor((y - 22) / 3);
      for (let x = 10 + inset; x <= 21 - inset; x++) {
        if (((x + y) & 1) === 0) p.P(x, y, '#f4f0e8');
      }
    }
  }, OUT_DARK);

  // Broadcast booth desk of faders & dual monitors (32×36)
  s[O.CONSOLE] = spriteHi(32, 36, (p) => {
    // Desk housing spanning 0..32
    p.R(0, 20, 32, 14, '#282a34');
    p.R(0, 20, 32, 2, '#4c5062');
    p.R(0, 32, 32, 2, '#181a22');
    // Channel fader tracks + staggered silver slider caps + tally LEDs
    for (let x = 4; x < 29; x += 5) {
      p.R(x, 24, 2, 7, '#14161e');
      p.R(x - 1, 25 + ((x * 3) % 4), 4, 2, '#cfd4dc');
    }
    p.R(2, 22, 2, 1, '#ff5a3c'); p.R(28, 22, 2, 1, '#5fe07a'); p.R(25, 22, 2, 1, '#f2c23e');
    // Dual studio monitors on stands
    p.R(6, 16, 4, 4, '#3a3c4a'); p.R(22, 16, 4, 4, '#3a3c4a');
    p.R(2, 4, 12, 12, '#1c1e28'); p.R(4, 6, 8, 8, '#385caa'); p.R(5, 8, 6, 2, '#78a8f0');
    p.R(18, 4, 12, 12, '#1c1e28'); p.R(20, 6, 8, 8, '#c8283c'); p.R(21, 8, 5, 2, '#ff8088');
  }, OUT_DARK);

  // New York souvenir cart with striped umbrella & magnet board (32×56)
  s[O.CART] = spriteHi(32, 56, (p) => {
    // Striped blue & white vendor umbrella
    for (let x = 0; x < 32; x += 8) {
      p.R(x, 4, 4, 10, '#f4f6fa');
      p.R(x + 4, 4, 4, 10, '#2a6ab8');
    }
    p.R(2, 2, 28, 2, '#2a6ab8'); p.R(4, 2, 24, 1, '#4e8ee0');
    p.R(14, 14, 4, 12, '#8a909e'); p.R(14, 14, 1, 12, '#cfd4de');
    // Stainless steel cart body + magnet display board
    p.R(2, 26, 28, 20, '#c8ced8');
    p.R(2, 26, 28, 2, '#ffffff');
    p.R(2, 44, 28, 2, '#848a98');
    p.R(4, 28, 24, 14, '#1e2c5c');
    const cols = ['#e85a5a', '#f2c23e', '#5ab0e8', '#5ad06a', '#f4f4f4', '#e88a3a'];
    for (let i = 0; i < 6; i++) {
      const mx = 6 + (i % 3) * 8;
      const my = 30 + Math.floor(i / 3) * 6;
      p.R(mx, my, 4, 4, cols[i]); p.P(mx, my, '#ffffff');
    }
    // Two spoked rubber wheels
    for (const cx of [7, 25]) {
      disc(p, cx, 49, 3, 3, '#282a34');
      p.R(cx - 1, 48, 2, 2, '#949aa8');
    }
  }, OUT_DARK);

  // NYC subway entrance with railings & glowing green globe lamps (32×52)
  s[O.SUBWAY] = spriteHi(32, 52, (p) => {
    // Heritage MTA green cast-iron lamp posts
    for (const px of [2, 26]) {
      p.R(px, 8, 4, 36, '#265838');
      p.R(px, 8, 1, 35, '#428458');
      p.R(px + 3, 9, 1, 35, '#183c26');
    }
    // Twin glowing green glass globe lamps
    for (const cx of [4, 28]) {
      disc(p, cx, 5, 3, 3, '#4ecc62');
      p.R(cx - 2, 3, 3, 2, '#a8f6a8');
      p.P(cx - 1, 3, '#ffffff');
    }
    // Descending subway stairwell
    p.R(6, 40, 20, 10, '#181822');
    p.R(6, 42, 20, 2, '#5a5e6c'); p.R(6, 42, 20, 1, '#848a98');
    p.R(6, 46, 20, 2, '#4a4e5c'); p.R(6, 46, 20, 1, '#6e7484');
    // Ornate green iron railings & balusters
    p.R(2, 28, 28, 2, '#265838'); p.R(2, 28, 28, 1, '#428458');
    p.R(2, 36, 28, 2, '#265838');
    for (let x = 6; x < 26; x += 5) p.R(x, 28, 2, 16, '#265838');
  }, OUT_DARK);

  // NYC $1 pizza-by-the-slice counter (32×32)
  s[O.PIZZA] = spriteHi(32, 32, (p) => {
    // Pizzeria red counter + "$1" white sign stripe
    p.R(0, 12, 32, 18, '#c8283c');
    p.R(0, 12, 32, 2, '#eb5464');
    p.R(0, 28, 32, 2, '#8a1828');
    p.R(5, 17, 22, 6, '#f6f2ea');
    p.R(7, 19, 18, 2, '#c8283c');
    // Glass display sneeze-guard case
    p.R(2, 4, 28, 9, 'rgba(196,230,252,0.72)');
    p.R(2, 4, 28, 2, '#f6f8fa');
    pxLine(p, 4, 11, 9, 6, 'rgba(255,255,255,0.65)');
    // Two bubbling cheese & pepperoni New York pies
    for (const px of [4, 18]) {
      p.R(px, 8, 10, 5, '#e8b03c');
      p.R(px, 11, 10, 2, '#c88828');
      p.R(px + 1, 8, 8, 2, '#f8d66c');
      p.R(px + 2, 9, 2, 2, '#cc283c'); p.R(px + 6, 10, 2, 2, '#cc283c');
      p.P(px + 5, 9, '#489844');
    }
  }, OUT_DARK);

  // Master electrical lever switch box (32×40)
  s[O.SWITCH] = spriteHi(32, 40, (p) => {
    // Riveted steel enclosure
    p.R(4, 4, 24, 32, '#8a909e');
    p.R(4, 4, 24, 2, '#cfd4de');
    p.R(4, 34, 24, 2, '#5a606e');
    p.R(6, 6, 20, 28, '#585e6c');
    for (const [bx, by] of [[5, 5], [26, 5], [5, 34], [26, 34]]) p.P(bx, by, '#383c48');
    // Lever slot + hefty crimson handle (UP position)
    p.R(14, 10, 4, 16, '#242630');
    p.R(10, 8, 12, 6, '#cc283c');
    p.R(10, 8, 12, 2, '#f05868');
    p.R(10, 13, 12, 1, '#8a1826');
    // Brass key slot + indicator LEDs
    p.R(12, 28, 8, 4, '#f2c23e'); p.R(12, 28, 8, 1, '#fff2a4');
    p.R(15, 29, 2, 2, '#1a1a22');
    p.R(8, 29, 2, 2, '#5fe07a'); p.R(22, 29, 2, 2, '#ff5a3c');
  }, OUT_DARK);

  // Milan Duomo white marble spire (32×32)
  s[O.SPIRE] = spriteHi(32, 32, (p) => {
    // Stepped shaded marble plinth
    p.R(4, 22, 24, 9, '#b8b0a4');
    p.R(4, 22, 24, 2, '#ded8ce');
    p.R(4, 29, 24, 2, '#8e867a');
    p.R(7, 25, 18, 3, '#a49c90');
    // Fluted gothic marble shaft + carved crockets
    p.R(10, 10, 12, 12, '#f0ece4');
    p.R(10, 10, 2, 12, '#ffffff');
    p.R(20, 10, 2, 12, '#d2ccc0');
    for (const cy of [13, 17]) {
      p.R(8, cy, 2, 2, '#e2ddd4'); p.R(22, cy, 2, 2, '#cfc8bc');
    }
    // Recessed gothic lancet niche
    p.R(13, 13, 6, 7, '#d4cec4');
    p.R(14, 14, 4, 6, '#b8b0a4');
    p.R(15, 12, 2, 2, '#d4cec4');
    // Carved saint statue perched atop pinnacle
    p.R(12, 5, 8, 5, '#f0ece4');
    p.R(14, 1, 4, 4, '#ece8e0');
    p.R(14, 1, 2, 4, '#ffffff');
    p.R(12, 6, 2, 4, '#d2ccc0');
  }, OUT_DARK);

  // Cinque Terre gelato stand with striped awning & 5 flavour tubs (32×48)
  s[O.GELATO] = spriteHi(32, 48, (p) => {
    // Pistachio & cream striped awning
    for (let x = 0; x < 32; x += 8) {
      p.R(x, 4, 4, 8, '#f6f4ee');
      p.R(x + 4, 4, 4, 8, '#58b058');
    }
    p.R(0, 2, 32, 2, '#38863a'); p.R(2, 2, 28, 1, '#58b058');
    for (let x = 0; x < 32; x += 4) p.R(x, 12, 3, 2, ((x / 4) & 1) ? '#449846' : '#e0dcd2');
    // Chrome awning supports
    p.R(2, 14, 2, 10, '#8a909e'); p.R(2, 14, 1, 10, '#cfd4de');
    p.R(28, 14, 2, 10, '#8a909e'); p.R(28, 14, 1, 10, '#cfd4de');
    // Cream stucco counter + pistachio decorative band
    p.R(0, 24, 32, 21, '#f4ead8');
    p.R(0, 24, 32, 2, '#ffffff');
    p.R(0, 43, 32, 2, '#c8bca4');
    p.R(6, 36, 20, 4, '#58b058'); p.R(8, 36, 16, 2, '#9ad06a');
    // Glass display case + 5 colourful gelato tubs
    p.R(2, 26, 28, 8, 'rgba(196,230,252,0.75)');
    const cols = ['#9ad06a', '#f6e29c', '#ea5878', '#6c3c1c', '#f6cc3e'];
    for (let i = 0; i < 5; i++) {
      const tx = 4 + i * 5;
      p.R(tx, 29, 4, 4, cols[i]);
      p.P(tx + 1, 29, '#ffffff');
    }
    pxLine(p, 4, 32, 9, 27, 'rgba(255,255,255,0.65)');
  }, OUT_DARK);

  return s;
}
