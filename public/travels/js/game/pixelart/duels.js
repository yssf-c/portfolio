// ═══════════════════════════════════════════════
// PIXELART DUELS — Style A (Emerald / HeartGold Crisp)
// All 64×64 GBA/DS Pokémon duel battle sprites, Rival Fate,
// 64×64 overworld-driven trainer battle sprites, and all
// regional 240×150 pure integer-grid pixel battle arenas.
//
// Strict Style A rules:
//  - Integer pixel grid ONLY (R, P, disc, dither, pxLine, ring).
//  - ZERO ctx.arc / bezierCurveTo / smooth gradients / blur.
//  - Crisp 1px tinted dark outlines via spriteHi.
// ═══════════════════════════════════════════════

import { makeCanvas, LOOKS } from '../sprites.js';
import {
  painter,
  disc,
  dither,
  pxLine,
  ring,
  spriteHi,
  hiTint,
  loTint,
  OUT_DARK,
} from './primitives.js';

// ── Shared pixel-art helpers ──

function bolt(p, pts, c, core = null) {
  for (let i = 0; i + 1 < pts.length; i++) {
    pxLine(p, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], c);
    pxLine(p, pts[i][0] + 1, pts[i][1], pts[i + 1][0] + 1, pts[i + 1][1], c);
    if (core) pxLine(p, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], core);
  }
}

// Expressive 64×64 DS Pokémon Gym Leader head block
function drawHead64(p, x, y, skin, skinD, opts = {}) {
  const w = opts.w || 14;
  const h = opts.h || 12;
  const skinH = opts.skinH || hiTint(skin, 0.16);
  const eye = opts.eye || '#141a2a';
  const brow = opts.brow || loTint(skinD, 0.48);

  // Ears
  p.R(x - 1, y + 4, 2, 4, skinD);
  p.R(x + w - 1, y + 4, 2, 4, skinD);
  // Face block + sunlit cheek + chin shadow
  p.R(x, y, w, h, skin);
  p.R(x + 1, y + 1, Math.max(4, w - 5), h - 4, skinH);
  p.R(x, y + h - 2, w, 2, skinD);
  // Subtle nose bridge pixel
  p.P(x + Math.floor(w / 2), y + Math.floor(h * 0.56), skinD);

  if (!opts.noEyes) {
    const exL = x + 3;
    const exR = x + w - 5;
    const ey = y + 4;
    // Eyebrows
    p.R(exL - 1, ey - 1, 3, 1, brow);
    p.R(exR, ey - 1, 3, 1, brow);
    if (opts.halfLidded) {
      p.R(exL, ey, 3, 1, skinD);
      p.R(exR - 1, ey, 3, 1, skinD);
      p.R(exL, ey + 1, 3, 1, eye);
      p.R(exR - 1, ey + 1, 3, 1, eye);
      p.P(exL, ey + 1, '#ffffff');
      p.P(exR - 1, ey + 1, '#ffffff');
    } else {
      p.R(exL, ey, 2, 3, eye);
      p.R(exR, ey, 2, 3, eye);
      p.P(exL, ey, '#ffffff');
      p.P(exR, ey, '#ffffff');
    }
  }

  // Mouth
  const mx = x + Math.floor(w / 2) - 2;
  const my = y + h - 3;
  const mouthC = opts.mouthColor || loTint(skinD, 0.25);
  if (opts.mouth === 'grin') {
    p.R(mx, my, 5, 1, mouthC);
    p.P(mx + 4, my - 1, mouthC);
    p.R(mx + 1, my, 3, 1, '#f8f2e8');
  } else if (opts.mouth === 'stern') {
    p.R(mx, my, 5, 1, mouthC);
  } else if (opts.mouth === 'lip') {
    p.R(mx + 1, my, 3, 1, '#b8545c');
  } else if (opts.mouth !== 'none') {
    p.R(mx, my, 4, 1, mouthC);
  }
}

// ═══════════════════════════════════════════════
// 1. YOUSSEF 64×64 GBA/DS TRAINER BACK-SPRITE (Approved Style A)
// ═══════════════════════════════════════════════

export function makeYoussefBackSpriteHi() {
  return spriteHi(64, 64, (p) => {
    const cap = '#2f62b8', capH = '#568ae4', capL = '#80b2ff', capD = '#1c3e7c';
    const hair = '#261b17', hairH = '#3f2e26', skin = '#d9a070', skinD = '#b47a4e';
    const vest = '#ba945a', vestH = '#d6b276', vestD = '#8a6838', vestDD = '#644a26';
    const shirt = '#f2ece0', shirtD = '#d4ccb8';
    const strap = '#242838', strapH = '#444a62', gold = '#f2c23e', goldH = '#fff0a0';
    const pants = '#2a3452', pantsD = '#1c243a';

    // ── Wide athletic shoulders & vest back (3/4 over-the-shoulder GBA trainer silhouette) ──
    for (let y = 30; y <= 62; y++) {
      const spread = Math.min(18, Math.floor((y - 30) * 0.35));
      const lx = Math.max(9, 17 - spread);
      const rx = Math.min(54, 46 + Math.floor(spread * 0.7));
      p.R(lx, y, rx - lx, 1, vest);
    }
    // Left sunlit shoulder & upper back highlight
    p.R(14, 31, 14, 10, vestH);
    p.R(12, 34, 8, 16, vestH);
    dither(p, 24, 33, 6, 16, vestH, 1);
    // Right shaded side & vertical vest seam
    p.R(40, 32, 11, 28, vestD);
    p.R(47, 36, 6, 24, vestDD);
    p.R(31, 35, 2, 24, vestD); // center back seam
    // Vest shoulder yoke & stitched hem
    p.R(13, 38, 36, 2, vestD);
    p.R(14, 37, 22, 1, '#e4c68c');
    // Left raised forearm / sleeve fold (ready to throw/call move!)
    p.R(7, 38, 9, 20, shirt); p.R(8, 39, 4, 16, '#ffffff'); p.R(13, 40, 3, 18, shirtD);
    p.R(8, 56, 8, 6, vestD); // cuff shadow
    // Right sleeve tucked
    p.R(49, 40, 6, 18, shirtD); p.R(49, 40, 2, 16, shirt);
    // Shirt collar poking out under neck
    p.R(22, 28, 19, 6, shirt); p.R(23, 29, 10, 3, '#ffffff'); p.R(22, 33, 19, 2, shirtD);
    // Sony A7III black camera strap sweeping diagonally across back!
    for (let i = 0; i < 28; i++) {
      const sx = 20 + Math.floor(i * 1.05);
      const sy = 31 + i;
      if (sy < 62 && sx < 52) {
        p.R(sx, sy, 5, 2, strap);
        p.R(sx + 1, sy, 2, 1, strapH);
      }
    }
    // Gold strap buckle + lower back jeans strip
    p.R(33, 44, 5, 4, gold); p.R(34, 45, 2, 2, goldH);
    p.R(12, 58, 40, 5, pants); p.R(12, 58, 40, 2, '#4e321e'); // belt line
    p.R(36, 60, 16, 3, pantsD);

    // ── Neck & ear edge (classic 3/4 profile hint) ──
    p.R(25, 24, 13, 6, skin); p.R(33, 24, 5, 6, skinD);
    p.R(42, 19, 4, 6, skin); p.R(43, 21, 2, 3, skinD); // right ear peeking

    // ── Dark hair under the cap nape ──
    disc(p, 32, 21, 12, 9, hair);
    p.R(21, 20, 6, 7, hairH);
    p.R(24, 25, 3, 4, hair); p.R(30, 26, 4, 3, hair); p.R(36, 25, 4, 4, hair);

    // ── Iconic royal-blue baseball cap (seen from 3/4 behind, curved brim angled right!) ──
    disc(p, 31, 14, 14, 10, cap);
    disc(p, 27, 10, 9, 5, capH);
    p.R(22, 7, 8, 3, capL);
    // Right shade panel & cap stitching
    p.R(37, 9, 8, 11, capD);
    pxLine(p, 31, 4, 31, 20, capD);
    p.R(30, 4, 3, 2, gold); // top button
    // Snapback cutout & strap on back-left
    p.R(25, 19, 10, 4, capD);
    p.R(27, 20, 6, 2, hair);
    p.R(26, 21, 8, 2, '#182a54');
    // Curved visor sweeping out to the right (authentic Pokémon trainer angle!)
    p.R(37, 14, 15, 4, capD);
    p.R(39, 13, 12, 3, cap);
    p.R(42, 13, 7, 1, capH);
    p.R(46, 16, 7, 2, '#122854');
    // Tiny gold crest peeking on the front-right side of crown
    p.R(41, 10, 3, 3, gold); p.P(42, 10, goldH);
  }, [20, 22, 36]);
}

// ═══════════════════════════════════════════════
// 2. RIVAL FATE (2026 Hooded Spectre) & FATE '27 (Unhooded Summit)
// ═══════════════════════════════════════════════

export function makeRivalSpriteHi(frame = 0) {
  return spriteHi(64, 64, (p) => {
    const f = frame ? 1 : 0;
    const cloak = '#2a2236', cloakH = '#45395e', cloakL = '#605082', cloakD = '#18121f', voidC = '#0b0712';
    const crim = '#c8283c', crimH = '#e84c5e', crimD = '#841626';
    const gold = '#f2c23e', goldL = '#fff0a4', goldD = '#ba881c';

    // ── Jagged golden & crimson aura lightning bolts ──
    bolt(p, f ? [[6, 7], [12, 16], [6, 23], [12, 33]] : [[9, 9], [4, 18], [10, 25], [4, 35]], gold, goldL);
    bolt(p, f ? [[56, 11], [50, 21], [57, 28], [51, 38]] : [[53, 8], [58, 17], [51, 25], [57, 34]], gold, goldL);
    bolt(p, f ? [[3, 39], [8, 47], [4, 54]] : [[6, 41], [2, 48], [6, 56]], crim, crimH);
    bolt(p, f ? [[59, 41], [54, 49], [58, 56]] : [[56, 43], [60, 50], [56, 57]], crim, crimH);

    // ── Torn Summer '26 calendar shards drifting in the aura ──
    const calShard = (x, y) => {
      p.R(x, y, 8, 8, '#f4f0e6');
      p.R(x, y, 8, 2, crim);
      p.R(x + 1, y, 6, 1, crimH);
      p.R(x + 1, y + 3, 2, 1, '#54586a'); p.R(x + 4, y + 3, 3, 1, '#54586a');
      p.R(x + 1, y + 5, 3, 1, '#54586a'); p.R(x + 5, y + 5, 2, 1, crim);
      p.R(x, y + 7, 8, 1, '#cfc8b8');
    };
    calShard(f ? 11 : 13, f ? 2 : 4);
    calShard(f ? 44 : 42, f ? 4 : 2);
    calShard(f ? 49 : 51, 50 - f * 2);
    calShard(f ? 4 : 6, 52 + f);

    // ── Sweeping tattered cloak silhouette ──
    for (let y = 22; y <= 60; y++) {
      const half = Math.min(22, 8 + Math.floor((y - 22) * 0.42));
      p.R(32 - half, y, half * 2, 1, cloak);
      p.R(32 - half, y, 4, 1, cloakH);
      p.R(32 - half, y, 1, 1, cloakL);
      p.R(32 + half - 5, y, 5, 1, cloakD);
    }
    // Deep vertical cloth folds + dithered shadow texture
    p.R(29, 30, 5, 28, cloakD);
    p.R(20, 36, 3, 22, cloakD);
    p.R(39, 34, 4, 24, cloakD);
    dither(p, 16, 32, 6, 24, cloakH, 2);
    dither(p, 38, 34, 8, 24, cloakD, 1);
    // Ragged animated tattered cloak hem
    for (let x = 11; x < 53; x += 5) {
      const drop = 1 + ((x + f * 2) % 3);
      p.R(x, 60, 3, drop, cloakD);
      p.P(x + 1, 60 + drop - 1, voidC);
    }

    // ── Deep draped hood with a pure void face cavity ──
    disc(p, 32, 16, 13, 11, cloak);
    p.R(20, 12, 4, 13, cloakH);
    p.R(22, 7, 6, 4, cloakH);
    p.R(24, 6, 4, 2, cloakL);
    p.R(39, 10, 5, 14, cloakD);
    // Void cavity inside hood
    disc(p, 32, 17, 8, 7, voidC);
    p.R(24, 15, 16, 8, voidC);

    // ── Burning crimson-and-gold eyes glaring from the void ──
    p.R(25, 15, 6, 4, crimD); p.R(33, 15, 6, 4, crimD);
    p.R(26, 16, 4, 2, crim); p.R(34, 16, 4, 2, crim);
    p.R(27, 16, 2, 2, f ? goldL : gold);
    p.R(35, 16, 2, 2, f ? goldL : gold);
    p.P(27, 16, '#ffffff'); p.P(35, 16, '#ffffff');
    if (f) {
      p.P(24, 15, crimH); p.P(39, 15, crimH);
    }

    // ── Crimson-gold scarf wrapped around collar + whipping right tail ──
    p.R(18, 24, 28, 6, crim);
    p.R(18, 24, 28, 2, crimH);
    p.R(18, 26, 28, 2, gold);
    p.R(18, 29, 28, 1, crimD);
    // Vertical hanging front sash tail
    p.R(29, 30, 7, 13, crim);
    p.R(31, 30, 3, 13, gold);
    p.R(29, 41, 7, 2, crimD);
    p.P(30, 43, gold); p.P(34, 43, gold);
    // Ornate golden clasp on left shoulder
    p.R(22, 25, 5, 5, goldD);
    p.R(23, 26, 3, 3, gold);
    p.P(23, 26, goldL);
    // Whipping wind-swept scarf tail streaming right
    const tail = f
      ? [[45, 24, 7], [50, 22, 6], [55, 20, 6]]
      : [[45, 26, 7], [50, 27, 6], [55, 29, 6]];
    for (const [tx, ty, tw] of tail) {
      p.R(tx, ty, tw, 4, crim);
      p.R(tx, ty, tw, 1, crimH);
      p.R(tx, ty + 2, tw, 1, gold);
    }
    p.P(61, f ? 19 : 31, goldL);
    p.P(60, f ? 22 : 28, crimH);
  }, [14, 10, 24]);
}

function makeFate2027SpriteHi(frame = 0) {
  return spriteHi(64, 64, (p) => {
    const f = frame ? 1 : 0;
    const cloak = '#2a2236', cloakH = '#45395e', cloakL = '#605082', cloakD = '#18121f';
    const crim = '#c8283c', crimH = '#e84c5e', crimD = '#841626';
    const gold = '#f2c23e', goldL = '#fff0a4', goldD = '#ba881c';
    const skin = '#d9a070', skinH = '#efc094', skinD = '#b47a4e';
    const hair = '#261b17', hairH = '#423026';
    const boot = '#5c7a9e', bootH = '#8aa8cc', bootD = '#34445a';

    // ── Alpine snow flurries & faint golden summit motes ──
    const flakes = f
      ? [[5, 8], [14, 18], [54, 10], [49, 26], [8, 42], [58, 46], [22, 4], [44, 6]]
      : [[7, 5], [12, 15], [56, 13], [51, 22], [6, 39], [56, 43], [24, 2], [42, 4]];
    for (let i = 0; i < flakes.length; i++) {
      const [sx, sy] = flakes[i];
      p.R(sx, sy, 2, 2, i % 3 === 0 ? '#d8f0ff' : '#ffffff');
    }
    p.P(f ? 10 : 12, f ? 28 : 30, goldL);
    p.P(f ? 52 : 50, f ? 34 : 32, goldL);

    // ── Thrown-back hood resting behind shoulders ──
    p.R(18, 20, 28, 8, cloakD);
    p.R(20, 19, 24, 5, cloak);
    p.R(21, 19, 8, 3, cloakH);

    // ── Fate's dark indigo tattered cloak parted slightly at the lower right ──
    for (let y = 24; y <= 59; y++) {
      const half = Math.min(20, 9 + Math.floor((y - 24) * 0.35));
      p.R(32 - half, y, half * 2, 1, cloak);
      p.R(32 - half, y, 4, 1, cloakH);
      p.R(32 - half, y, 1, 1, cloakL);
      p.R(32 + half - 4, y, 4, 1, cloakD);
    }
    p.R(26, 34, 4, 24, cloakD);
    dither(p, 16, 36, 6, 20, cloakH, 2);

    // ── Legs: dark trouser on left, orthopaedic walking boot on right! ──
    p.R(20, 48, 8, 12, '#1e2234');
    p.R(19, 59, 9, 3, '#10121c');
    // Walking boot on right leg (the one who never rebooked)
    p.R(34, 46, 10, 14, boot);
    p.R(35, 46, 3, 13, bootH);
    p.R(42, 46, 2, 13, bootD);
    p.R(33, 49, 12, 2, '#2a364a'); // upper velcro strap
    p.R(33, 54, 12, 2, '#2a364a'); // lower velcro strap
    p.R(34, 59, 12, 3, bootD);     // chunky rocker sole
    p.R(35, 59, 6, 1, bootH);

    // ── Crimson-gold scarf & diagonal sash across cloak ──
    p.R(20, 23, 24, 5, crim);
    p.R(20, 23, 24, 1, crimH);
    p.R(20, 25, 24, 2, gold);
    p.R(20, 27, 24, 1, crimD);
    for (let i = 0; i < 16; i++) {
      p.R(22 + i, 28 + i, 5, 2, crim);
      p.R(23 + i, 28 + i, 2, 2, gold);
    }
    // Clasp + wind-whipped tail
    p.R(23, 24, 4, 4, goldD); p.R(24, 25, 2, 2, goldL);
    const tail = f ? [[43, 22, 6], [48, 20, 6], [53, 19, 5]] : [[43, 24, 6], [48, 25, 6], [53, 26, 5]];
    for (const [tx, ty, tw] of tail) {
      p.R(tx, ty, tw, 3, crim);
      p.R(tx, ty, tw, 1, crimH);
      p.R(tx, ty + 2, tw, 1, gold);
    }

    // ── Unhooded face: Youssef's own calm, determined expression + wind-tousled hair ──
    p.R(29, 20, 6, 4, skinD);
    drawHead64(p, 25, 10, skin, skinD, { skinH, mouth: 'stern', brow: hair });
    // Tousled dark hair swept by summit wind (no cap!)
    disc(p, 32, 9, 9, 5, hair);
    p.R(23, 8, 3, 7, hair);
    p.R(38, 8, 3, 7, hair);
    p.R(25, 5, 7, 3, hairH);
    p.R(26, 4 + f, 4, 3, hair);
    p.R(31, 3 + f, 5, 3, hairH);
    p.R(36, 5, 4, 3, hair);
    // Bangs sweeping across forehead
    p.R(25, 10, 5, 2, hair);
    p.R(33, 10, 4, 2, hair);
  }, [18, 16, 30]);
}

// ═══════════════════════════════════════════════
// 3. ALL 18 DUELIST 64×64 GBA/DS GYM LEADER SPRITES
// ═══════════════════════════════════════════════

const DUELIST_DRAW_HI = {
  // 1. TIDE WARDEN — Approved Style A 64×64 sprite (preserved faithfully!)
  tide_warden(p, f) {
    const sea = '#2688cc', seaH = '#4cb2f0', seaD = '#185c9e', foam = '#f0fffc', foamS = '#b8f0ec';
    const teal = '#127076', tealH = '#24989e', tealD = '#0a4a50', crest = '#9cf2dc', crestD = '#50bda6';
    const skin = '#cc8e60', skinH = '#e4aa7c', skinD = '#9e6840';
    const board = '#f6ecd4', boardD = '#d4c4a2', stripe = '#e8583c', stripeH = '#ff8464';

    // Dramatic curling Pacific pixel wave behind left shoulder
    for (let y = 16; y <= 61; y++) {
      const w = Math.min(20, 6 + Math.floor((y - 16) * 0.42));
      const waveCol = ((y + f * 2) % 6 < 2) ? seaD : ((y + f * 2) % 6 === 4 ? seaH : sea);
      p.R(2, y, w, 1, waveCol);
      p.R(2, y, 3, 1, seaD);
    }
    const lip = f
      ? [[6, 10, 5], [10, 8, 6], [15, 8, 5], [19, 10, 5], [21, 14, 4]]
      : [[5, 11, 5], [9, 9, 6], [14, 9, 5], [18, 11, 5], [20, 15, 4]];
    for (const [lx, ly, lw] of lip) {
      p.R(lx, ly, lw, 4, foam);
      p.R(lx, ly + 3, lw, 2, foamS);
    }
    p.R(f ? 24 : 23, f ? 11 : 12, 2, 2, foam);
    p.P(f ? 14 : 12, f ? 5 : 6, foam);
    p.P(f ? 22 : 25, f ? 8 : 9, foamS);

    // Tall wooden longboard planted upright on right side
    p.R(48, 8, 6, 4, board);
    p.R(46, 12, 10, 44, board);
    p.R(47, 56, 8, 5, board);
    p.R(47, 12, 2, 44, '#ffffff');
    p.R(54, 12, 2, 44, boardD);
    p.R(50, 10, 2, 48, stripe); p.R(50, 10, 1, 48, stripeH);
    p.R(46, 26, 10, 3, '#2488b4');
    p.R(46, 44, 10, 2, '#2488b4');

    // Athletic surfer stance
    p.R(24, 42, 7, 17, tealD); p.R(25, 42, 3, 16, teal);
    p.R(33, 42, 7, 17, tealD); p.R(34, 42, 3, 16, teal);
    p.R(23, 58, 8, 3, skin); p.R(23, 60, 8, 1, skinD);
    p.R(33, 58, 8, 3, skin); p.R(33, 60, 8, 1, skinD);

    // Paneled wetsuit torso
    p.R(22, 24, 20, 19, teal);
    p.R(23, 25, 7, 16, tealH);
    p.R(36, 25, 6, 17, tealD);
    p.R(22, 31, 20, 3, crest); p.R(23, 31, 8, 1, '#e4fff6'); p.R(35, 32, 7, 2, crestD);
    p.R(23, 41, 18, 2, crest);
    p.R(17, 26, 5, 11, teal); p.R(18, 26, 2, 9, tealH); p.R(18, 36, 4, 4, skin);
    p.R(42, 26, 6, 6, teal); p.R(45, 27, 4, 4, skin);

    // Head & expressive Pokémon Gym Leader face
    p.R(29, 21, 6, 4, skinD);
    p.R(25, 11, 14, 11, skin);
    p.R(26, 12, 8, 8, skinH);
    p.R(25, 20, 14, 2, skinD);
    p.R(27, 14, 3, 1, '#18383c'); p.R(34, 14, 3, 1, '#18383c');
    p.R(28, 15, 2, 3, '#14202c'); p.R(34, 15, 2, 3, '#14202c');
    p.P(28, 15, '#ffffff'); p.P(34, 15, '#ffffff');
    p.R(30, 19, 4, 1, '#7c482c');

    // Sun-bleached seafoam surfer hair + surf goggles
    disc(p, 32, 8, 9, 5, crest);
    p.R(25, 4 + f, 4, 4, crest); p.R(31, 2 + f, 5, 5, '#d4fff2'); p.R(36, 5, 5, 4, crestD);
    p.R(24, 9, 16, 2, '#102c34');
    p.R(25, 8, 6, 4, '#5ee4f0'); p.R(33, 8, 6, 4, '#5ee4f0');
    p.R(26, 8, 2, 1, '#ffffff'); p.R(34, 8, 2, 1, '#ffffff');
    p.R(25, 11, 6, 1, '#2a98b0'); p.R(33, 11, 6, 1, '#2a98b0');
  },

  // 2. GALE CAPTAIN — Flared navy storm-coat, gold trim, brass spyglass, whipping red scarf, driving rain
  gale_captain(p, f) {
    const navy = '#1c2a4a', navyH = '#324878', navyD = '#101930';
    const gold = '#f2c23e', goldH = '#fff0a4', goldD = '#ba881c';
    const red = '#d02c3c', redH = '#f45e6a', redD = '#8e1826';
    const skin = '#f0c8a0', skinD = '#c89c74', hair = '#c86a3a', hairD = '#944420';

    // Driving Atlantic rain streaks
    for (let k = 0; k < 14; k++) {
      const rx = (k * 13 + f * 5) % 58 + 3;
      const ry = (k * 17 + f * 7) % 52 + 2;
      pxLine(p, rx + 3, ry, rx, ry + 5, k % 2 ? '#8ab4d8' : '#b8daf4');
    }

    // Flared navy storm-coat
    for (let y = 24; y <= 60; y++) {
      const half = Math.min(22, 10 + Math.floor((y - 24) * 0.34) + (y > 52 ? f * 2 : 0));
      p.R(32 - half, y, half * 2, 1, navy);
      p.R(32 - half, y, 2, 1, gold);
      p.R(32 + half - 2, y, 2, 1, gold);
      p.R(32 - half + 2, y, 4, 1, navyH);
      p.R(32 + half - 6, y, 4, 1, navyD);
    }
    // Center lapel, double-breasted brass buttons & gold hem trim
    p.R(30, 26, 4, 34, navyH);
    p.R(31, 26, 2, 34, navyD);
    for (let y = 30; y <= 52; y += 7) {
      p.R(25, y, 2, 2, gold); p.P(25, y, goldH);
      p.R(37, y, 2, 2, gold); p.P(37, y, goldH);
    }
    p.R(10, 59, 44, 2, gold);
    p.R(12, 59, 18, 1, goldH);

    // Gold fringed epaulettes & storm sleeves
    p.R(15, 24, 9, 4, gold); p.R(15, 24, 9, 1, goldH); p.R(15, 27, 9, 1, goldD);
    p.R(40, 24, 9, 4, gold); p.R(40, 24, 9, 1, goldH); p.R(40, 27, 9, 1, goldD);
    p.R(13, 28, 7, 14, navy); p.R(14, 28, 2, 13, navyH); p.R(13, 40, 7, 2, gold);
    p.R(44, 28, 7, 14, navy); p.R(49, 28, 2, 13, navyD); p.R(44, 40, 7, 2, gold);
    p.R(44, 42, 6, 4, skin);

    // Brass spyglass extended in left hand!
    p.R(3, 37, 15, 4, '#c8942a');
    p.R(3, 37, 15, 1, goldH);
    p.R(3, 40, 15, 1, '#7c5616');
    p.R(2, 36, 3, 6, gold); p.P(3, 37, '#ffffff');
    p.R(9, 37, 1, 4, '#7c5616'); p.R(14, 37, 1, 4, '#7c5616');
    p.R(14, 41, 5, 4, skin);

    // Head, windswept ginger hair, white captain's peaked cap
    p.R(29, 21, 6, 4, skinD);
    drawHead64(p, 25, 11, skin, skinD, { mouth: 'grin', brow: hairD });
    p.R(22, 13, 3, 10, hair); p.R(22, 13, 1, 8, hiTint(hair, 0.2));
    p.R(39, 13, 3, 10, hair); p.R(41, 14, 1, 8, hairD);

    // Crisp white captain's hat + gold anchor crest + glossy visor
    p.R(20, 3, 24, 7, '#f4f6fa');
    p.R(22, 2, 20, 2, '#ffffff');
    p.R(37, 4, 7, 5, '#d4dae6');
    p.R(21, 9, 22, 2, navy);
    p.R(22, 11, 20, 2, '#14161e');
    p.R(24, 11, 8, 1, '#3c4254');
    p.R(30, 4, 4, 4, gold); p.R(31, 4, 2, 2, goldH);

    // Crimson scarf whipping dynamically in the gale
    p.R(22, 22, 20, 5, red);
    p.R(22, 22, 20, 2, redH);
    p.R(22, 26, 20, 1, redD);
    const tail = f
      ? [[42, 20, 7], [48, 18, 6], [53, 16, 6]]
      : [[42, 22, 7], [48, 24, 6], [53, 26, 6]];
    for (const [tx, ty, tw] of tail) {
      p.R(tx, ty, tw, 4, red);
      p.R(tx, ty, tw, 1, redH);
      p.R(tx, ty + 3, tw, 1, redD);
    }
  },

  // 3. EL ARQUITECTO — Master builder before dripping Sagrada spire, crane & 4×4 magic square
  el_arquitecto(p, f) {
    const stone = '#d8c098', stoneH = '#f2e0ba', stoneD = '#ae9064', stoneDD = '#866c46';
    const ochre = '#c8963a', ochreH = '#e4b65c', ochreD = '#946822';
    const shirt = '#f4f0e8', shirtD = '#d4cec2';
    const skin = '#e0b088', skinD = '#b88a62', beret = '#2a2a36', beretH = '#48485a', grey = '#c8ccd4';

    // Dripping limestone Sagrada spire rising behind right half
    for (let y = 5; y < 62; y++) {
      const half = Math.min(14, 2 + Math.floor((y - 4) * 0.28));
      const band = y % 7 === 0 ? stoneD : (y % 7 === 1 ? stoneH : stone);
      p.R(48 - half, y, half * 2, 1, band);
      p.R(48 - half, y, 2, 1, stoneH);
      p.R(48 + half - 3, y, 3, 1, stoneD);
    }
    // Golden pinnacle + orange construction crane boom
    p.R(46, 1, 4, 5, '#f2c23e'); p.P(47 + f, 1, '#fff0a4');
    pxLine(p, 48, 3, 62, 3, '#e86a2a');
    pxLine(p, 48, 4, 62, 4, '#c44c18');
    p.R(59, 4, 2, 9, '#8a8e9a'); p.P(59, 13, '#f2c23e');
    // Carved 4×4 Magic Square in the stone (glinting subtly!)
    p.R(39, 34, 15, 15, stoneD);
    p.R(40, 35, 13, 13, stone);
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        const lit = (r + c + f) % 3 === 0;
        p.R(41 + c * 3, 36 + r * 3, 2, 2, lit ? '#8a6838' : stoneDD);
      }
    }

    // Trousers dusted with stone + leather shoes
    p.R(11, 46, 7, 13, '#4e443c'); p.R(12, 46, 2, 12, '#64584e');
    p.R(22, 46, 7, 13, '#4e443c'); p.R(27, 46, 2, 12, '#3a322c');
    p.R(12, 51, 4, 2, stoneH); p.R(23, 52, 4, 2, stoneH); // stone dust on knees
    p.R(9, 58, 9, 4, '#2a1e18'); p.R(22, 58, 9, 4, '#2a1e18');

    // White shirt + ochre waistcoat with brass buttons
    p.R(9, 25, 22, 22, shirt);
    p.R(11, 26, 18, 20, ochre);
    p.R(12, 27, 6, 18, ochreH);
    p.R(24, 27, 5, 19, ochreD);
    p.R(19, 27, 2, 19, ochreD);
    p.R(16, 26, 8, 5, shirt); p.R(18, 26, 4, 2, '#ffffff');
    p.R(15, 33, 2, 2, '#f2c23e'); p.R(15, 39, 2, 2, '#f2c23e');

    // Left arm down, right arm raised holding a wooden drafting set-square
    p.R(5, 27, 5, 14, shirt); p.R(6, 27, 2, 12, '#ffffff'); p.R(8, 28, 2, 12, shirtD);
    p.R(5, 41, 5, 4, skin);
    p.R(30, 27, 6, 10, shirt); p.R(31, 27, 2, 8, '#ffffff');
    p.R(32, 34, 5, 4, skin);
    // Wooden triangular set square
    const sx = 24 - f * 2;
    pxLine(p, 35, 34, 35, 18, '#a8742a'); pxLine(p, 34, 34, 34, 19, '#d49c48');
    pxLine(p, 35, 18, sx, 28, '#a8742a'); pxLine(p, 34, 19, sx + 1, 28, '#d49c48');
    pxLine(p, sx, 28, 35, 34, '#a8742a'); pxLine(p, sx + 1, 27, 34, 33, '#d49c48');

    // Head: silver side-hair, round glasses, warm smile, charcoal beret
    p.R(17, 22, 6, 4, skinD);
    drawHead64(p, 13, 12, skin, skinD, { mouth: 'grin', brow: '#9498a4' });
    p.R(11, 13, 3, 9, grey); p.R(26, 13, 3, 9, grey);
    // Round spectacles
    p.R(14, 15, 5, 4, '#d8eefc'); p.R(21, 15, 5, 4, '#d8eefc');
    p.R(14, 15, 5, 1, beret); p.R(21, 15, 5, 1, beret);
    p.R(19, 16, 2, 1, beret);
    p.R(16, 16, 2, 2, '#181c2c'); p.R(22, 16, 2, 2, '#181c2c');
    p.P(15, 16, '#ffffff'); p.P(22, 16, '#ffffff');
    // Charcoal artist beret
    disc(p, 20, 9, 10, 4, beret);
    p.R(13, 6, 9, 3, beretH);
    p.R(23, 3, 3, 3, beret);
    p.R(13, 11, 14, 2, '#181822');
  },

  // 4. GORGE GUARDIAN — Gold-visored helmet, terracotta canyon cloak, harness, coiled rope & cliff
  gorge_guardian(p, f) {
    const terra = '#c0603a', terraH = '#df8252', terraD = '#8a3e22';
    const gold = '#e0a638', goldH = '#ffe48a', goldD = '#a47018';
    const strap = '#343642', strapH = '#525666', rope = '#ece0b4', ropeD = '#b8a470';
    const skin = '#d8a070', skinD = '#b07a4e';

    // Stratified Caminito canyon wall rising along right side + tumbling pebbles
    for (let y = 0; y < 64; y++) {
      const w = 9 + ((y >> 3) % 3) * 2;
      const col = (y >> 3) % 2 ? '#b8683e' : '#964e2e';
      p.R(64 - w, y, w, 1, col);
      p.R(64 - w, y, 2, 1, '#d68858');
    }
    const pebbles = f ? [[48, 12], [51, 28], [46, 44]] : [[48, 6], [51, 22], [46, 38]];
    for (const [px, py] of pebbles) {
      p.R(px, py, 2, 3, '#6e3a20'); p.P(px, py, '#b86a42');
    }

    // Flowing terracotta cloak
    for (let y = 23; y <= 60; y++) {
      const half = Math.min(20, 10 + Math.floor((y - 23) * 0.3));
      p.R(30 - half, y, half * 2, 1, terra);
      p.R(30 - half, y, 4, 1, terraH);
      p.R(30 + half - 4, y, 4, 1, terraD);
    }
    dither(p, 16, 34, 6, 22, terraH, 2);
    for (let x = 11; x < 49; x += 6) p.R(x + f * 2, 60, 4, 2, terraD);

    // Crossed climbing harness straps & gold carabiners
    for (let i = 0; i < 20; i++) {
      p.R(19 + i, 24 + i, 3, 2, strap); p.P(19 + i, 24 + i, strapH);
      p.R(39 - i, 24 + i, 3, 2, strap); p.P(39 - i, 24 + i, strapH);
    }
    p.R(19, 43, 22, 4, strap); p.R(19, 43, 22, 1, strapH);
    p.R(28, 43, 5, 4, gold); p.R(29, 44, 2, 2, goldH);
    p.R(16, 47, 4, 6, gold); p.R(17, 48, 2, 4, terra); // left carabiner loop
    p.R(40, 47, 4, 6, gold); p.R(41, 48, 2, 4, terra); // right carabiner loop

    // Thick coiled rope slung over left shoulder + swinging end
    ring(p, 15, 31, 7, rope);
    ring(p, 15, 31, 6, ropeD);
    ring(p, 15, 31, 5, rope);
    ring(p, 15, 31, 4, ropeD);
    pxLine(p, 14, 38, 10 + f * 4, 57, rope);
    pxLine(p, 15, 38, 11 + f * 4, 57, ropeD);

    // Head + gold climbing helmet with reflective visor
    p.R(27, 20, 6, 4, skinD);
    drawHead64(p, 23, 10, skin, skinD, { noEyes: true, mouth: 'stern' });
    // Helmet dome
    disc(p, 30, 8, 10, 6, gold);
    p.R(22, 4, 9, 3, goldH);
    p.R(35, 5, 5, 5, goldD);
    p.R(20, 9, 20, 2, goldD);
    // Reflective amber-gold visor across eyes
    p.R(21, 12, 18, 5, '#f2c23e');
    p.R(21, 12, 18, 1, goldD);
    p.R(22, 13, 6, 2, goldH);
    p.R(33 + f * 2, 13, 3, 2, '#ffffff');
    p.R(21, 16, 18, 1, '#a8741c');
  },

  // 5. ATLAS MIRAGE — Hooded indigo robe, saffron zellige trim, crimson sash, golden crescent staff
  atlas_mirage(p, f) {
    const ind = '#3a2a8a', indH = '#5846b8', indD = '#231660';
    const saf = '#f4b42a', safH = '#ffe280', safD = '#be8218';
    const crim = '#c8283c', crimH = '#ec5466', crimD = '#881828';
    const skin = '#b8805a';

    // Faint offset mirage double (alpha < 40/255 so outline hugs real figure cleanly)
    const gx = f ? 6 : -6;
    for (let y = 10; y <= 60; y++) {
      const half = Math.min(20, 6 + Math.floor((y - 10) * 0.32));
      p.R(30 - half + gx, y, half * 2, 1, 'rgba(244,180,42,0.13)');
    }
    // Desert heat shimmer bars
    for (let k = 0; k < 4; k++) {
      const sy = 48 + k * 4, off = (k + f) % 2;
      for (let x = 2 + off * 4; x < 62; x += 8) p.R(x, sy, 4, 1, 'rgba(255,220,120,0.12)');
    }

    // Flowing royal-indigo robe with saffron trim & zellige hem
    for (let y = 21; y <= 60; y++) {
      const half = Math.min(20, 9 + Math.floor((y - 21) * 0.29));
      p.R(30 - half, y, half * 2, 1, ind);
      p.R(30 - half, y, 2, 1, saf);
      p.R(30 + half - 2, y, 2, 1, saf);
      p.R(30 - half + 2, y, 4, 1, indH);
      p.R(30 + half - 6, y, 4, 1, indD);
    }
    p.R(28, 28, 4, 30, indH);
    // Zellige diamond mosaic along bottom hem
    for (let x = 12; x < 48; x += 6) {
      p.R(x + 1, 56, 2, 2, saf);
      p.P(x, 57, safH); p.P(x + 3, 57, safH);
      p.R(x + 1, 59, 2, 1, safD);
    }

    // Diagonal crimson sash shoulder → hip + fluttering tail
    for (let i = 0; i < 20; i++) {
      p.R(18 + i, 24 + i, 5, 3, crim);
      p.R(18 + i, 24 + i, 2, 1, crimH);
    }
    p.R(38, 44, 5, 8 + f * 2, crim);
    p.R(42, 46 + f * 2, 4, 7, crimH);
    p.R(38, 51 + f * 2, 4, 2, crimD);

    // Draped indigo hood + saffron face veil + gleaming eyes
    disc(p, 30, 12, 11, 9, ind);
    p.R(20, 8, 4, 12, indH);
    p.R(37, 8, 4, 12, indD);
    p.R(22, 8, 16, 13, '#18102e');
    // Visible eyes band
    p.R(23, 10, 14, 5, skin);
    p.R(25, 11, 3, 2, f ? safH : '#181214');
    p.R(32, 11, 3, 2, f ? safH : '#181214');
    p.P(25, 11, '#ffffff'); p.P(32, 11, '#ffffff');
    // Saffron veil across lower face & collar
    p.R(22, 15, 16, 6, saf);
    p.R(23, 15, 14, 2, safH);
    p.R(22, 20, 16, 2, safD);
    p.R(19, 20, 22, 2, saf);

    // Right arm & cedar staff crowned with golden crescent moon
    p.R(41, 30, 8, 5, ind); p.R(42, 30, 6, 1, indH);
    p.R(48, 30, 4, 5, skin);
    p.R(50, 12, 3, 50, '#6a4a2a');
    p.R(50, 12, 1, 50, '#966e42');
    // Crescent moon finial (purely additive pixel crescent!)
    p.R(48, 1, 5, 2, saf); p.R(46, 3, 4, 2, saf); p.R(45, 5, 3, 4, saf);
    p.R(46, 9, 4, 2, saf); p.R(48, 11, 5, 2, saf);
    p.R(49, 1, 3, 1, safH); p.P(46, 5, safH); p.P(53, 2, safH); p.P(53, 11, safH);
    // Twinkling star inside crescent
    p.R(52, 5 + f * 2, 2, 2, '#ffffff');
    p.P(51, 6 + f * 2, safH); p.P(54, 6 + f * 2, safH);
  },

  // 6. TOWER ACE — Varsity jacket, sport shades, CN Tower silhouette behind, speed lines
  tower_ace(p, f) {
    const crim = '#c8283c', crimH = '#ec5466', crimD = '#881828';
    const char = '#2a2a36', charH = '#464656', charD = '#181822';
    const skin = '#a87048', skinD = '#82522e';
    const tower = '#5a6276', towerH = '#828ca4', towerD = '#3c4254';

    // CN Tower silhouette rising along left edge
    p.R(8, 1, 2, 9, towerH);
    p.R(6, 10, 6, 50, tower);
    p.R(7, 10, 2, 50, towerH);
    p.R(11, 10, 1, 50, towerD);
    // Observation pod & golden lights
    p.R(2, 18, 14, 6, tower);
    p.R(3, 18, 12, 2, towerH);
    p.R(4, 23, 10, 2, '#f2c23e');
    p.P(6, 23, '#fff0a4'); p.P(10, 23, '#fff0a4');

    // Speed lines streaking right
    const streaks = [[16, 11], [26, 14], [38, 9], [49, 12]];
    for (const [sy, sw] of streaks) {
      const sx = 49 + ((sy + f * 5) % 6);
      p.R(sx, sy, Math.min(sw, 63 - sx), 2, '#dce2ee');
    }

    // Athletic wide stance legs + crisp white sneakers
    p.R(22, 45, 7, 14, char); p.R(23, 45, 2, 13, charH);
    p.R(35, 45, 7, 14, char); p.R(40, 45, 2, 13, charD);
    p.R(19, 58, 11, 4, '#f4f4f8'); p.R(19, 60, 11, 2, '#c8ccd8'); p.R(20, 58, 4, 1, crim);
    p.R(34, 58, 11, 4, '#f4f4f8'); p.R(34, 60, 11, 2, '#c8ccd8'); p.R(36, 58, 4, 1, crim);

    // Crimson & charcoal varsity jacket
    p.R(20, 24, 24, 22, crim);
    p.R(21, 25, 8, 18, crimH);
    p.R(37, 25, 7, 19, crimD);
    p.R(30, 24, 4, 22, crimD); // snap placket
    for (let y = 27; y <= 41; y += 5) p.R(31, y, 2, 2, '#f4f4f4');
    // Striped varsity waistband
    p.R(20, 42, 24, 4, char);
    p.R(20, 43, 24, 2, '#f4f4f8');
    // Bold white chest letter patch
    p.R(22, 28, 7, 8, '#f4f4f8');
    p.R(24, 30, 3, 4, crim);
    p.R(24, 31, 3, 1, '#f4f4f8');

    // Charcoal sleeves: left fist at side, right fist thrust forward!
    p.R(13, 25, 7, 14, char); p.R(14, 25, 2, 12, charH); p.R(13, 37, 7, 2, '#f4f4f8');
    p.R(13, 39, 7, 5, skin); p.R(13, 43, 7, 1, skinD);
    p.R(44, 25, 7, 10, char); p.R(45, 25, 3, 8, charH); p.R(44, 33, 7, 2, '#f4f4f8');
    p.R(49 - f * 2, 24, 7, 7, skin); p.R(50 - f * 2, 25, 3, 3, hiTint(skin, 0.18)); p.R(49 - f * 2, 29, 7, 2, skinD);

    // Head, crimson cap + charcoal visor + sport shades with cyan glint
    p.R(29, 21, 6, 4, skinD);
    drawHead64(p, 25, 11, skin, skinD, { noEyes: true, mouth: 'grin' });
    // Sport shades
    p.R(24, 14, 16, 4, '#181a24');
    p.R(25, 15, 6, 2, '#2a3044'); p.R(33, 15, 6, 2, '#2a3044');
    p.R(26 + f * 6, 15, 3, 2, '#8ce0ff');
    p.P(26 + f * 6, 15, '#ffffff');
    // Crimson varsity cap
    disc(p, 32, 8, 10, 5, crim);
    p.R(25, 4, 8, 3, crimH);
    p.R(30, 5, 4, 3, '#ffffff');
    p.R(21, 10, 22, 3, char);
    p.R(23, 10, 10, 1, charH);
  },

  // 7. CANAL RACER — Crouched on a Dutch-blue road bike, orange jersey, aero helmet, spinning wheels
  canal_racer(p, f) {
    const ora = '#f07818', oraH = '#ffa454', oraD = '#b8520c';
    const blue = '#1e3a8a', blueH = '#385ec0';
    const black = '#1a1a26', skin = '#f0c8a0', skinD = '#c89c74';
    const tyre = '#242632', rim = '#cfd4de', spoke = '#8a90a0';

    // Streaking wind lines behind rider
    for (const [sy, sw] of [[18, 10], [28, 12], [39, 8]]) {
      const sx = 53 - ((sy + f * 4) % 5);
      p.R(sx, sy, Math.min(sw, 63 - sx), 2, '#dce2ee');
    }

    // Two crisp 64×64 pixel bicycle wheels with rotating spokes
    for (const cx of [16, 48]) {
      ring(p, cx, 49, 11, tyre);
      ring(p, cx, 49, 10, tyre);
      ring(p, cx, 49, 9, rim);
      const sp = f ? [[2, 7], [-7, 2], [5, -5]] : [[7, 2], [-2, 7], [5, 5]];
      for (const [dx, dy] of sp) {
        pxLine(p, cx - dx, 49 - dy, cx + dx, 49 + dy, spoke);
      }
      p.R(cx - 1, 48, 3, 3, '#f4f4f8');
    }

    // Dutch-blue diamond road bike frame + fork + drop bars + saddle
    const tube = (x0, y0, x1, y1) => {
      pxLine(p, x0, y0, x1, y1, blue);
      pxLine(p, x0, y0 - 1, x1, y1 - 1, blueH);
    };
    tube(16, 49, 27, 35); // down tube
    tube(27, 35, 44, 35); // top tube
    tube(44, 35, 48, 49); // seat stay
    tube(27, 35, 32, 49); // seat tube
    tube(32, 49, 48, 49); // chain stay
    tube(16, 49, 17, 32); // front fork
    // Drop handlebars & saddle
    p.R(12, 30, 8, 2, black); p.R(12, 32, 2, 5, black); p.R(12, 36, 4, 2, black);
    p.R(41, 31, 9, 3, black); p.R(42, 31, 5, 1, '#444656');
    // Crankset gear ring
    ring(p, 32, 49, 3, '#c8ccd8');

    // Pedalling legs (alternating high/low stroke!)
    p.R(35 + f * 3, 33, 6, 9, black);
    p.R(29 - f * 3, 33, 6, 11, '#2d2f40');
    p.R(34 + f * 4, 42, 7, 3, '#f4f4f8'); p.R(34 + f * 4, 44, 7, 1, ora);
    p.R(28 - f * 3, 44, 7, 3, '#f4f4f8'); p.R(28 - f * 3, 46, 7, 1, ora);

    // Crouched aerodynamic torso stretched toward handlebars
    p.R(20, 22, 26, 11, ora);
    p.R(21, 22, 23, 3, oraH);
    p.R(20, 31, 26, 2, oraD);
    p.R(23, 26, 19, 3, blue); // Dutch blue chest band
    p.R(24, 26, 17, 1, blueH);
    // Stretched arm reaching drop bars
    p.R(15, 26, 8, 4, ora); p.R(15, 26, 8, 1, oraH);
    p.R(13, 29, 5, 4, skin);

    // Head leaned forward + aerodynamic teardrop orange helmet
    p.R(10, 17, 12, 9, skin);
    p.R(10, 24, 12, 2, skinD);
    p.R(10, 19, 10, 3, black); // racing shades
    p.R(11, 19, 4, 1, '#8ce0ff');
    // Teardrop aero helmet with wind tail
    p.R(10, 11, 16, 6, ora);
    p.R(12, 9, 12, 3, ora);
    p.R(24, 13, 11, 4, ora);
    p.R(33, 15, 7, 2, oraD);
    p.R(12, 11, 13, 2, '#ffffff');
    p.R(24, 13, 9, 1, oraH);
  },

  // 8. LAB MATE — Researcher with math whiteboard, burgundy scarf, blue notebook & glinting glasses
  lab_mate(p, f) {
    const jkt = '#3a3a4c', jktH = '#565672', jktD = '#242430';
    const scf = '#8f1d2c', scfH = '#b83c4c', scfD = '#62121e';
    const skin = '#e8b890', skinD = '#c09068', hair = '#3a2a20', hairH = '#5a4232';

    // Mounted whiteboard with crisp graph/math equations behind upper-left
    p.R(2, 4, 24, 22, '#f4f6fa');
    p.R(1, 2, 26, 2, '#8a92a2');
    p.R(2, 25, 24, 2, '#a8b0be');
    p.R(5, 8, 8, 2, '#3c6cc0'); p.R(15, 8, 7, 2, '#3c6cc0');
    p.R(5, 12, 14, 2, '#c84a4a');
    p.R(5, 16, 4, 2, '#3a3a4a'); p.R(11, 16, 10, 2, '#3a3a4a');
    p.R(7, 20, 12, 2, '#4c9a54');
    // Tiny graph node + animated marker dot
    p.R(21, 19 - f * 2, 2, 2, '#c84a4a');

    // Legs & shoes
    p.R(23, 50, 7, 10, '#444658'); p.R(34, 50, 7, 10, '#363848');
    p.R(22, 59, 9, 3, '#3a2a20'); p.R(33, 59, 9, 3, '#3a2a20');

    // Dark tailored jacket over cream button-down shirt
    p.R(20, 26, 24, 26, jkt);
    p.R(21, 27, 6, 24, jktH);
    p.R(39, 27, 5, 24, jktD);
    p.R(29, 26, 6, 24, '#f4f0e8');
    p.R(30, 26, 2, 24, '#ffffff');
    // Arms
    p.R(15, 28, 5, 15, jkt); p.R(16, 28, 2, 13, jktH);
    p.R(15, 43, 6, 5, skin);
    p.R(44, 28, 6, 13, jktD);

    // Blue lab notebook + tapping golden pen held up
    p.R(38, 33, 13, 15, '#2f62b8');
    p.R(39, 34, 11, 13, '#4478d0');
    p.R(40, 35, 9, 11, '#f8f4ea');
    p.R(41, 37, 6, 1, '#9aa0aa'); p.R(41, 40, 7, 1, '#9aa0aa'); p.R(41, 43, 5, 1, '#9aa0aa');
    p.R(38, 43, 5, 4, skin);
    pxLine(p, 51, 31 + f * 2, 46, 39, '#f2c23e');
    pxLine(p, 52, 31 + f * 2, 47, 39, '#c89824');

    // Burgundy scarf wrapped twice + hanging striped tail
    p.R(22, 24, 20, 6, scf);
    p.R(22, 24, 20, 2, scfH);
    p.R(22, 29, 20, 1, scfD);
    p.R(24, 30, 7, 14, scf);
    p.R(24, 30, 2, 14, scfH);
    for (let y = 32; y < 44; y += 4) p.R(24, y, 7, 2, scfD);

    // Head, tousled brown hair, round spectacles with animated glint
    p.R(29, 21, 6, 4, skinD);
    drawHead64(p, 25, 10, skin, skinD, { mouth: 'grin', brow: hair });
    // Tousled hair
    disc(p, 32, 9, 10, 5, hair);
    p.R(22, 9, 3, 7, hair); p.R(39, 9, 3, 7, hair);
    p.R(25, 5, 8, 3, hairH);
    p.R(27 + f * 2, 3, 4, 3, hair);
    // Round silver-rimmed glasses
    p.R(25, 13, 6, 5, '#cfe8fc'); p.R(33, 13, 6, 5, '#cfe8fc');
    p.R(25, 13, 6, 1, '#2a2a36'); p.R(33, 13, 6, 1, '#2a2a36');
    p.R(25, 17, 6, 1, '#2a2a36'); p.R(33, 17, 6, 1, '#2a2a36');
    p.R(31, 14, 2, 1, '#2a2a36');
    p.R(27, 14, 2, 2, '#181c2c'); p.R(35, 14, 2, 2, '#181c2c');
    p.R(26 + f * 8, 14, 2, 1, '#ffffff');
  },

  // 9. DEE & LAY — Team Layover baggage handlers + CARRY-ON the Canada goose out front!
  dee_lay(p, f) {
    const ora = '#f07828', oraH = '#ffa052', oraD = '#b8520c';
    const yel = '#e8e030', yelH = '#f8f278', yelD = '#aba416';
    const refl = '#e0eaf0', reflD = '#b0bcc6', navy = '#1e2a5a', navyD = '#121a3a';

    // ── LAY (tall, right): neon-yellow hi-vis vest, folded arms, high-top, headset ──
    p.R(39, 24, 21, 37, yel);
    p.R(40, 24, 4, 36, yelH);
    p.R(56, 24, 4, 36, yelD);
    p.R(47, 24, 6, 36, navy);
    // Reflective hi-vis bands
    p.R(39, 38, 21, 4, refl); p.R(39, 50, 21, 4, refl);
    p.R(47, 38, 6, 4, reflD); p.R(47, 50, 6, 4, reflD);
    // Folded arms across chest
    p.R(40, 33, 19, 6, yelD); p.R(40, 33, 19, 2, yel);
    p.R(43, 35, 4, 3, '#a87048'); p.R(52, 35, 4, 3, '#a87048');
    // Lay head, flat high-top fade, radio headset + blinking mic
    p.R(47, 20, 6, 4, '#85552f');
    drawHead64(p, 42, 9, '#a87048', '#85552f', { w: 14, h: 12, mouth: 'stern' });
    p.R(42, 2, 14, 7, '#1a1410'); p.R(43, 2, 10, 2, '#30241c');
    p.R(40, 11, 2, 6, '#2a2a36'); p.R(56, 11, 2, 6, '#2a2a36');
    p.R(41, 7, 16, 2, '#2a2a36');
    p.R(42, 17, 6, 2, '#2a2a36');
    p.R(47, 17, 2, 2, f ? '#ff6868' : '#d82828');

    // ── DEE (short, left): orange hi-vis vest, navy cap, raised clipboard ──
    p.R(4, 34, 21, 27, ora);
    p.R(5, 34, 4, 26, oraH);
    p.R(21, 34, 4, 26, oraD);
    p.R(12, 34, 6, 26, navy);
    p.R(4, 44, 21, 4, refl); p.R(4, 54, 21, 4, refl);
    p.R(12, 44, 6, 4, reflD); p.R(12, 54, 6, 4, reflD);
    p.R(1, 36, 4, 12, ora); p.R(1, 48, 4, 3, '#d8a878');
    // Raised wooden clipboard with checklist
    const cbY = 27 - f * 2;
    p.R(15, cbY, 12, 16, '#b8854a'); p.R(16, cbY + 1, 10, 14, '#d09c60');
    p.R(17, cbY + 2, 8, 12, '#f8f4ea');
    for (let y = cbY + 4; y <= cbY + 11; y += 3) p.R(18, y, 6, 1, '#7a7e8a');
    p.R(19, cbY, 4, 2, '#cfd4de');
    p.R(20, cbY + 14, 4, 4, '#d8a878');
    // Dee head + navy cap
    p.R(11, 30, 5, 4, '#b0845a');
    drawHead64(p, 7, 19, '#d8a878', '#b0845a', { w: 13, h: 11, mouth: 'stern' });
    p.R(6, 20, 2, 7, '#5a2a1a');
    p.R(5, 13, 18, 6, navy); p.R(7, 11, 14, 3, navy);
    p.R(4, 17, 20, 2, navyD);
    p.R(12, 13, 4, 2, ora);

    // ── CARRY-ON THE CANADA GOOSE (front and centre!) ──
    const gy = f ? 2 : 0;
    // Feathered body & folded wings
    disc(p, 33, 53, 12, 9, '#8a7a68');
    p.R(22, 46, 6, 16, '#6a5a4a'); p.R(38, 46, 6, 16, '#6a5a4a');
    for (let y = 49; y < 60; y += 3) {
      p.R(23, y, 3, 1, '#9c8c78'); p.R(40, y, 3, 1, '#9c8c78');
    }
    // Pale creamy breast
    p.R(28, 49, 10, 13, '#b8a890');
    p.R(30, 52, 6, 10, '#e8e0d0');
    // Long black neck + head + iconic white chinstrap
    p.R(30, 26 + gy, 6, 21 - gy, '#1a1a22');
    p.R(31, 26 + gy, 2, 19 - gy, '#2c2c38');
    disc(p, 33, 20 + gy, 7, 5, '#1a1a22');
    p.R(28, 22 + gy, 10, 4, '#f4f4f8');
    p.R(27, 20 + gy, 2, 3, '#f4f4f8'); p.R(37, 20 + gy, 2, 3, '#f4f4f8');
    // Bill & glaring eyes
    p.R(30, 25 + gy, 6, 3, '#383a44'); p.R(31, 25 + gy, 4, 1, '#585a68');
    p.R(28, 18 + gy, 2, 2, '#f4f4f8'); p.P(29, 19 + gy, '#101018');
    p.R(36, 18 + gy, 2, 2, '#f4f4f8'); p.P(36, 19 + gy, '#101018');
    // Red airport lanyard & swinging boarding pass
    pxLine(p, 29, 34, 31 + f * 2, 40, '#c8283c');
    pxLine(p, 37, 34, 35 + f * 2, 40, '#c8283c');
    p.R(29 + f * 2, 39, 8, 9, '#f4f4f8');
    p.R(29 + f * 2, 39, 8, 2, '#2f62b8');
    p.R(31 + f * 2, 43, 4, 1, '#7a7e8a'); p.R(31 + f * 2, 45, 3, 1, '#7a7e8a');
  },

  // 10. THE BAR JUDGE — Burgundy robe, tall chef toque, gold medal, Nanaimo bar plate & 6/9 scorecard
  bar_judge(p, f) {
    const robe = '#6a1e30', robeH = '#8e2e46', robeD = '#46121e';
    const gold = '#f2c23e', goldH = '#fff0a4', goldD = '#b8861c';
    const skin = '#f0c8a0', skinD = '#c89c74';

    // Gold-trimmed judge's robe
    for (let y = 26; y <= 61; y++) {
      const half = Math.min(22, 12 + Math.floor((y - 26) * 0.3));
      p.R(32 - half, y, half * 2, 1, robe);
      p.R(32 - half, y, 4, 1, robeH);
      p.R(32 + half - 4, y, 4, 1, robeD);
    }
    // Crisp white culinary apron + vertical gold trim
    p.R(24, 26, 16, 35, '#f8f2e4');
    p.R(25, 26, 7, 34, '#ffffff');
    p.R(24, 41, 16, 2, '#dfd4c0');
    p.R(22, 26, 2, 35, gold); p.R(40, 26, 2, 35, gold);

    // Gold tasting medal on red/blue ribbon
    pxLine(p, 27, 26, 31, 31, '#2f62b8'); pxLine(p, 28, 26, 32, 31, '#2f62b8');
    pxLine(p, 37, 26, 33, 31, '#c8283c'); pxLine(p, 36, 26, 32, 31, '#c8283c');
    disc(p, 32, 34, 4, 4, gold);
    p.R(30, 32, 3, 2, goldH); p.P(33, 36, goldD);

    // Left hand holding porcelain plate with oversized 3-layer Nanaimo bar!
    p.R(2, 38, 20, 4, '#f4f6fa');
    p.R(4, 42, 16, 2, '#c8ccd8');
    // 3-layer Nanaimo bar (dark chocolate glaze, golden custard, coconut graham base)
    p.R(6, 30, 12, 3, '#3a2214'); p.R(7, 30, 5, 1, '#684028');
    p.R(6, 33, 12, 3, '#f2d070'); p.R(7, 33, 6, 1, '#fff0a4');
    p.R(6, 36, 12, 2, '#6a3e1e'); p.P(8, 36, '#8a5832'); p.P(14, 37, '#8a5832');
    p.R(16, 42, 6, 4, skin);

    // Right hand hoisting wooden-paddle scorecard flipping between 6 and 9!
    p.R(52, 34, 4, 10, '#8a6838');
    p.R(49, 41, 7, 4, skin);
    p.R(47, 16, 14, 18, '#ffffff');
    p.R(47, 16, 14, 3, '#c8283c');
    p.R(47, 33, 14, 1, '#c8ccd8');
    // Crisp 6 (f=0) or 9 (f=1) digit
    p.R(51, 21, 6, 2, '#1a1a26'); // top bar
    p.R(51, 25, 6, 2, '#1a1a26'); // middle bar
    p.R(51, 29, 6, 2, '#1a1a26'); // bottom bar
    if (f) {
      p.R(51, 21, 2, 6, '#1a1a26');
      p.R(55, 21, 2, 10, '#1a1a26');
    } else {
      p.R(51, 21, 2, 10, '#1a1a26');
      p.R(55, 25, 2, 6, '#1a1a26');
    }

    // Head: silver side-hair, furrowed brows, half-moon spectacles, flat critical mouth
    p.R(29, 22, 6, 4, skinD);
    drawHead64(p, 25, 12, skin, skinD, { mouth: 'stern', brow: '#5a5a68' });
    p.R(23, 15, 2, 7, '#c8ccd4'); p.R(39, 15, 2, 7, '#c8ccd4');
    // Half-moon spectacles
    p.R(26, 17, 5, 3, '#d8eefc'); p.R(33, 17, 5, 3, '#d8eefc');
    p.R(26, 19, 5, 1, '#2a2a36'); p.R(33, 19, 5, 1, '#2a2a36');
    p.R(31, 18, 2, 1, '#2a2a36');

    // Towering pleated white chef's toque
    disc(p, 32, 5, 9, 4, '#ffffff');
    disc(p, 26, 6, 5, 4, '#ffffff');
    disc(p, 38, 6, 5, 4, '#f0f2f8');
    p.R(24, 7, 16, 6, '#f4f6fa');
    p.R(28, 3, 2, 7, '#dfe2ec'); p.R(34, 3, 2, 7, '#dfe2ec');
    p.R(24, 11, 16, 2, '#cfd4de');
  },

  // 11. COX BAY LOCAL (local3) — Mustard beanie, grey hoodie, shades, shortboard & steaming coffee
  local3(p, f) {
    const hood = '#7a8a98', hoodH = '#9eb0be', hoodD = '#546474';
    const bean = '#e8b030', beanH = '#ffd468', beanD = '#ad7c16';
    const skin = '#d8a070', skinD = '#b07a4e', hair = '#dec07c';

    // Sliver of choppy grey-teal Cox Bay surf along the bottom
    p.R(1, 52, 62, 10, '#4a6a7a');
    p.R(1, 52, 62, 2, '#7094a6');
    for (let x = f ? 4 : 1; x < 61; x += 10) p.R(x, 52, 5, 2, '#e4f4f8');

    // Cream & cyan shortboard standing upright behind right shoulder
    p.R(47, 5, 11, 48, '#f4e8c8');
    p.R(49, 2, 7, 4, '#f4e8c8');
    p.R(51, 1, 3, 2, '#ffffff');
    p.R(48, 5, 2, 47, '#ffffff');
    p.R(56, 5, 2, 47, '#d4c49c');
    p.R(51, 3, 3, 50, '#2ab0c8');
    p.R(51, 3, 1, 50, '#6ce0f0');

    // Wetsuit legs
    p.R(22, 46, 7, 14, '#1a1c26'); p.R(23, 46, 2, 13, '#303444');
    p.R(34, 46, 7, 14, '#1a1c26');

    // Cozy grey hoodie with kangaroo pocket & drawstrings
    p.R(18, 25, 26, 23, hood);
    p.R(19, 26, 6, 21, hoodH);
    p.R(39, 26, 5, 21, hoodD);
    p.R(24, 36, 14, 8, hoodD); p.R(25, 36, 12, 2, hood);
    p.R(27, 25, 2, 8, '#eef0f4'); p.R(33, 25, 2, 8, '#eef0f4');

    // Left arm holding steaming coffee cup + right arm resting on board
    p.R(12, 27, 6, 14, hood); p.R(13, 27, 2, 12, hoodH);
    p.R(10, 40, 8, 8, '#f4f6f8');
    p.R(9, 39, 10, 2, '#c84838'); p.R(10, 39, 4, 1, '#ec6e5a');
    p.R(11, 42, 5, 4, skin);
    // Animated coffee steam wisps
    const stX = f ? 12 : 14;
    p.R(stX, 35, 2, 3, '#e8f0f6'); p.R(stX + (f ? 2 : -2), 31, 2, 3, '#e8f0f6');
    p.R(44, 28, 6, 12, hoodD); p.R(46, 38, 5, 4, skin);

    // Head: sun-bleached hair, ribbed mustard beanie, cool shades with glint
    p.R(28, 21, 6, 4, skinD);
    drawHead64(p, 24, 11, skin, skinD, { noEyes: true, mouth: 'grin' });
    p.R(22, 13, 3, 8, hair); p.R(37, 13, 3, 8, hair);
    // Shades
    p.R(24, 14, 14, 4, '#1a1c26');
    p.R(26 + f * 6, 15, 3, 2, '#78a4c8');
    // Mustard ribbed beanie
    disc(p, 31, 8, 9, 5, bean);
    p.R(24, 5, 6, 3, beanH);
    p.R(22, 10, 18, 3, beanD);
    for (let x = 24; x < 39; x += 4) p.R(x, 5, 2, 5, beanD);
    p.R(29, 2, 4, 2, beanH);
  },

  // 12. THE MAGNETIST — Wild silver hair, brass goggles, giant crackling horseshoe magnet, field lines
  magnetist(p, f) {
    const red = '#e8383c', redH = '#ff7272', redD = '#a81e28';
    const coat = '#9a1e2e', coatH = '#c03444', coatD = '#681220';
    const sil = '#d8dce6', silH = '#ffffff', silD = '#949ca8';
    const skin = '#f0c8a0', skinD = '#c89c74', hair = '#e8ecf6', hairD = '#b4bac8', brass = '#e8b84a';

    // Dotted cyan magnetic field loops & floating iron filings on right
    for (let i = 0; i < 12; i++) {
      if ((i + f) % 2) continue;
      const fx = 61 - Math.floor(Math.sin((i / 11) * Math.PI) * 5);
      p.R(fx, 10 + i * 3, 2, 2, '#78c0f0');
    }
    const filings = f ? [[57, 40], [52, 46], [59, 51]] : [[55, 44], [58, 37], [53, 50]];
    for (const [ix, iy] of filings) p.R(ix, iy, 2, 3, '#585c6a');

    // Electric spark arcing between magnet poles
    bolt(p, f
      ? [[45, 6], [48, 2], [52, 6], [55, 2]]
      : [[45, 3], [49, 7], [52, 3], [55, 7]], '#f8d040', '#ffffff');

    // Crimson scientist lab coat with silver lapels & compass pendant
    for (let y = 26; y <= 61; y++) {
      const half = Math.min(20, 10 + Math.floor((y - 26) * 0.3));
      p.R(30 - half, y, half * 2, 1, coat);
      p.R(30 - half, y, 4, 1, coatH);
      p.R(30 + half - 4, y, 4, 1, coatD);
    }
    p.R(24, 26, 12, 35, sil);
    p.R(27, 26, 6, 35, '#f4f6fa');
    p.R(22, 26, 2, 18, silD); p.R(36, 26, 2, 18, silD);
    // Brass compass pendant
    pxLine(p, 26, 27, 30, 31, brass); pxLine(p, 34, 27, 30, 31, brass);
    disc(p, 30, 34, 4, 4, brass);
    disc(p, 30, 34, 2, 2, '#f8f2e0');
    p.P(29, 33, '#e8383c'); p.P(31, 35, '#2a2a3a');

    // Left arm flung wide mid-lecture, right arm hoisting giant horseshoe magnet
    const ly = 28 - f * 2;
    p.R(7, ly, 10, 6, coat); p.R(7, ly, 10, 2, coatH); p.R(7, ly + 4, 3, 2, sil);
    p.R(2, ly - 1, 6, 6, skin); p.R(2, ly - 3, 2, 3, skin);
    p.R(38, 32, 9, 6, coat); p.R(38, 36, 9, 2, sil);

    // Giant red-and-silver horseshoe magnet with dark separation rim
    const rim = '#24101c';
    p.R(41, 6, 9, 32, rim); p.R(52, 6, 9, 32, rim); p.R(41, 28, 20, 11, rim);
    p.R(42, 12, 7, 19, red); p.R(53, 12, 7, 19, red);
    p.R(43, 12, 2, 18, redH); p.R(58, 12, 2, 18, redD);
    p.R(44, 30, 14, 7, red); p.R(44, 30, 14, 2, redH); p.R(44, 35, 14, 2, redD);
    // Silver magnetic pole tips
    p.R(42, 7, 7, 5, sil); p.R(53, 7, 7, 5, sil);
    p.R(43, 7, 2, 4, silH); p.R(54, 7, 2, 4, silH);
    p.R(47, 10, 2, 2, silD); p.R(58, 10, 2, 2, silD);
    // Fist gripping the bottom bend
    p.R(46, 33, 8, 6, skin); p.R(46, 37, 8, 2, skinD);

    // Head, wild exploding silver hair, brass goggles pushed up on forehead
    p.R(27, 22, 6, 4, skinD);
    drawHead64(p, 23, 11, skin, skinD, { mouth: 'grin', brow: hairD });
    // Wild silver Einstein hair
    disc(p, 30, 8, 11, 5, hair);
    p.R(17, 7, 5, 9, hair); p.R(38, 7, 5, 9, hair);
    p.R(18, 2, 4, 4, hair); p.R(26, 1, 5, 4, hair); p.R(35, 2, 4, 4, hair);
    p.R(14, 6 + f * 2, 4, 4, hair); p.R(42, 6 - f * 2, 4, 4, hair);
    p.R(21, 5, 5, 2, hairD); p.R(32, 4, 5, 2, hairD);
    // Brass aviator goggles on forehead
    p.R(21, 8, 18, 3, '#5a3a24');
    p.R(22, 6, 7, 6, brass); p.R(31, 6, 7, 6, brass);
    p.R(24, 8, 3, 3, '#98d8f8'); p.R(33, 8, 3, 3, '#98d8f8');
    p.P(24, 8, '#ffffff'); p.P(33, 8, '#ffffff');
  },

  // 13. DIRECTOR STANDBY — Gate agent navy blazer, silver bun, red silk scarf, boarding pass & glowing shot clock
  standby(p, f) {
    const navy = '#1a2448', navyH = '#2e4076', navyD = '#0e152e';
    const scf = '#c8283c', scfH = '#ec5466', scfD = '#881828';
    const skin = '#e8c0a0', skinD = '#c09878', hair = '#ccd0dc', hairD = '#969cae', gold = '#d4a840';

    // Glowing digital red shot-clock in upper-right corner
    p.R(45, 3, 17, 12, '#0a0a14');
    p.R(46, 4, 15, 10, '#181422');
    const dig = f ? '#ff3a28' : '#ff6042';
    // "00" LED digits
    p.R(48, 6, 5, 6, dig); p.R(50, 7, 1, 4, '#181422');
    p.R(55, 6, 5, 6, dig); p.R(57, 7, 1, 4, '#181422');

    // Tailored navy blazer + crisp white blouse
    for (let y = 29; y <= 61; y++) {
      const half = Math.min(20, 12 + Math.floor((y - 29) * 0.28));
      p.R(30 - half, y, half * 2, 1, navy);
      p.R(30 - half, y, 4, 1, navyH);
      p.R(30 + half - 4, y, 4, 1, navyD);
    }
    p.R(26, 29, 8, 17, '#f4f6fa');
    p.R(24, 29, 2, 15, navyD); p.R(34, 29, 2, 15, navyD);
    // Gold airline wings pin & cuff stripe
    p.R(17, 36, 5, 3, gold); p.R(18, 36, 3, 1, '#fff0a4');
    p.R(38, 48, 6, 2, gold);

    // Knotted red silk gate-agent scarf
    p.R(21, 27, 18, 6, scf);
    p.R(21, 27, 18, 2, scfH);
    p.R(32, 33, 6, 10, scf); p.R(33, 33, 2, 9, scfH); p.R(32, 42, 6, 1, scfD);

    // Right arm lifting a crisp boarding pass (tilts slightly on frame 1)
    p.R(43, 35, 8, 8, navy); p.R(44, 35, 3, 7, navyH);
    p.R(47, 30, 6, 6, skin);
    const py = 20 + f * 2;
    p.R(47, py, 14, 10, '#f4f0e8');
    p.R(47, py, 14, 2, scf);
    p.R(49, py + 4, 6, 2, '#2a2a36');
    p.R(57, py + 4, 2, 4, '#2a2a36');

    // Head: poised half-lidded gaze, pinned-up silver hair bun
    p.R(27, 24, 6, 4, skinD);
    drawHead64(p, 23, 12, skin, skinD, { halfLidded: true, mouth: 'lip', brow: hairD });
    // Swept silver hair + neat high bun
    disc(p, 30, 6, 6, 4, hair); p.R(27, 3, 6, 2, '#eef0f8');
    p.R(21, 7, 18, 7, hair);
    p.R(21, 12, 3, 8, hair); p.R(36, 12, 3, 6, hair);
    p.R(22, 9, 16, 2, hairD);
  },

  // 14. LT. FINAL CALL — Airport-police officer: peaked cap, handlebar moustache, headset & radio
  final_call(p, f) {
    const navy = '#1c2440', navyH = '#324270', navyD = '#0f162c';
    const skin = '#d8a878', skinD = '#b0845a', stache = '#3a2418', gold = '#f2c23e', goldH = '#fff0a4';

    // Broad-shouldered airport-police uniform
    for (let y = 31; y <= 61; y++) {
      const half = Math.min(22, 13 + Math.floor((y - 31) * 0.3));
      p.R(30 - half, y, half * 2, 1, navy);
      p.R(30 - half, y, 4, 1, navyH);
      p.R(30 + half - 4, y, 4, 1, navyD);
    }
    // Gold epaulettes, light-blue shirt, dark tie, silver/gold police shield
    p.R(9, 31, 9, 4, gold); p.R(10, 31, 7, 1, goldH);
    p.R(42, 31, 9, 4, gold); p.R(43, 31, 7, 1, goldH);
    p.R(24, 31, 12, 17, '#d8dce8');
    p.R(28, 33, 4, 15, '#1a1c26'); p.R(29, 33, 1, 14, '#34384a');
    p.R(13, 41, 6, 7, '#cfd4de'); p.R(14, 42, 4, 5, gold); p.P(15, 43, goldH);

    // Head: stern furrowed brow + thick handlebar moustache
    p.R(27, 26, 6, 5, skinD);
    drawHead64(p, 22, 14, skin, skinD, { w: 16, h: 13, mouth: 'none', brow: '#181822' });
    p.R(23, 15, 14, 2, '#1a1a24'); // heavy stern brow
    // Handlebar moustache
    p.R(24, 22, 12, 4, stache);
    p.R(22, 24, 3, 3, stache); p.R(35, 24, 3, 3, stache);
    p.R(26, 22, 8, 1, '#583828');

    // Peaked airport-police cap with white band, glossy visor & gold badge
    p.R(20, 4, 20, 10, navy);
    p.R(23, 2, 14, 3, navy);
    p.R(21, 5, 18, 2, navyH);
    p.R(20, 12, 20, 2, '#eaecf2');
    p.R(20, 14, 20, 3, '#0e1018'); p.R(22, 14, 8, 1, '#3c4054');
    p.R(27, 6, 6, 5, gold); p.R(28, 6, 3, 2, goldH);

    // Headset boom mic + handheld walkie-talkie radio with blinking LED
    p.R(38, 16, 3, 10, '#3a3a48');
    p.R(34, 24, 6, 2, '#3a3a48');
    const ry = 23 - f * 2;
    p.R(44, ry, 9, 15, '#2a2c38'); p.R(45, ry + 1, 3, 13, '#424658');
    p.R(46, ry - 5, 2, 5, '#2a2c38'); // antenna
    p.R(46, ry + 5, 5, 6, '#1a1c24'); // speaker grille
    p.R(49, ry + 2, 2, 2, f ? '#5fe07a' : '#ff5a3c');
    p.R(42, 36, 8, 6, skin);
  },

  // 15. THE COLLECTOR — Cream linen suit, panama hat, jeweller's loupe, velvet tray of magnets
  collector(p, f) {
    const lin = '#e8dcc0', linH = '#faf2de', linD = '#b8a682';
    const band = '#2a2a36', shirt = '#9ad0e8', velvet = '#6a1e3a', velvetD = '#441024';
    const skin = '#f0c8a0', skinD = '#c89c74', hair = '#cbc4b4', gold = '#f2c23e', goldH = '#fff0a4';

    // Glass vault shelves of tiny colorful magnets in upper-right
    const mCols = ['#e85a5a', '#5ab0e8', '#f2c23e', '#5ad06a'];
    for (let y = 4; y < 24; y += 8) {
      p.R(44, y + 6, 18, 2, '#8ab0c8');
      for (let i = 0; i < 3; i++) {
        p.R(46 + i * 6, y + 2, 4, 4, mCols[(i + (y >> 3)) % 4]);
        p.P(46 + i * 6, y + 2, '#ffffff');
      }
    }

    // Broad cream linen suit, pale-blue dress shirt, burgundy tie & gold watch chain
    for (let y = 28; y <= 61; y++) {
      const half = Math.min(20, 12 + Math.floor((y - 28) * 0.3));
      p.R(30 - half, y, half * 2, 1, lin);
      p.R(30 - half, y, 4, 1, linH);
      p.R(30 + half - 4, y, 4, 1, linD);
    }
    p.R(26, 28, 8, 20, shirt); p.R(28, 28, 4, 18, '#c8eaf8');
    p.R(24, 28, 2, 16, linD); p.R(34, 28, 2, 16, linD);
    p.R(28, 32, 4, 13, velvet); p.R(29, 32, 1, 12, '#963458');
    // Curved gold pocket watch chain
    p.R(37, 44, 2, 2, gold); p.R(39, 46, 4, 2, gold); p.R(43, 44, 2, 2, goldH);

    // Left arm pinching a ruby magnet up to the light
    const ly = 30 - f * 2;
    p.R(8, ly, 9, 8, lin); p.R(8, ly, 9, 2, linH);
    p.R(6, ly - 5, 6, 6, skin);
    p.R(4, ly - 10, 6, 6, '#e85858'); p.R(5, ly - 9, 2, 2, '#ffabab');

    // Right arm holding out a deep burgundy velvet tray of stolen magnets
    p.R(38, 38, 8, 6, lin);
    p.R(34, 42, 25, 6, velvetD); p.R(34, 42, 25, 2, velvet);
    for (let i = 0; i < 4; i++) {
      p.R(36 + i * 6, 39, 4, 4, mCols[(i + f) % 4]);
      p.P(36 + i * 6, 39, '#ffffff');
    }

    // Head: silver hair, raised eyebrow, jeweller's loupe, panama hat
    p.R(27, 23, 6, 5, skinD);
    drawHead64(p, 23, 11, skin, skinD, { mouth: 'grin', brow: '#6a5846' });
    p.R(21, 9, 18, 4, hair); p.R(21, 12, 2, 4, hair); p.R(37, 12, 2, 4, hair);
    // Brass-trimmed jeweller's loupe over right eye
    p.R(31, 13, 6, 6, band);
    p.R(32, 14, 4, 4, '#d4f0ff');
    p.P(32, 14, '#ffffff');
    p.R(36, 18, 2, 2, gold);
    // Panama hat with crisp black band
    p.R(15, 7, 30, 3, lin); p.R(14, 8, 2, 2, linD); p.R(44, 8, 2, 2, linD);
    p.R(20, 1, 20, 7, lin); p.R(22, 1, 14, 2, linH);
    p.R(20, 5, 20, 2, band);
  },

  // 16. OLD LANTERN — Yellow sou'wester, navy oilskin coat, grey beard, glowing ship's lantern & fog
  old_lantern(p, f) {
    const navy = '#1e2a48', navyH = '#324472', navyD = '#11192e';
    const oil = '#f2c23e', oilH = '#fff09c', oilD = '#be8e18';
    const skin = '#e8b890', skinD = '#c09068', beard = '#c8cad4', beardD = '#8e929e', frame = '#383a48';

    // Warm golden halo behind the lantern (under outline threshold)
    const lx = f ? 6 : 10;
    disc(p, lx + 5, 48, 12, 12, 'rgba(255,216,74,0.12)');
    disc(p, lx + 5, 48, 8, 8, 'rgba(255,232,120,0.14)');

    // Long heavy navy oilskin storm coat with wooden toggles
    for (let y = 25; y <= 61; y++) {
      const half = Math.min(20, 12 + Math.floor((y - 25) * 0.25));
      p.R(32 - half, y, half * 2, 1, navy);
      p.R(32 - half, y, 4, 1, navyH);
      p.R(32 + half - 4, y, 4, 1, navyD);
    }
    p.R(30, 32, 4, 29, navyD);
    for (let y = 36; y < 58; y += 8) {
      p.R(26, y, 4, 2, '#c8a868');
      p.P(26, y, '#efe0b0');
    }

    // Arms + swinging brass-and-iron ship's lantern on bail
    p.R(44, 29, 6, 15, navyD); p.R(44, 43, 6, 4, skin);
    p.R(16, 29, 6, 11, navy); p.R(17, 29, 2, 10, navyH);
    p.R(16, 39, 6, 4, skin);
    pxLine(p, 18, 41, lx + 5, 43, frame);
    // Lantern body + glowing golden core
    p.R(lx + 2, 41, 6, 2, frame);
    p.R(lx, 43, 10, 2, frame);
    p.R(lx, 45, 10, 12, frame);
    p.R(lx + 2, 45, 6, 11, '#ffd84a');
    p.R(lx + 4, 47, 2, 7, '#fffbe0');
    p.R(lx, 56, 10, 2, frame);

    // Head: weathered brows, full flowing grey beard, yellow sou'wester hat with neck flaps
    drawHead64(p, 25, 13, skin, skinD, { mouth: 'none', brow: beardD });
    // Bushy grey beard
    p.R(23, 21, 18, 6, beard);
    p.R(25, 27, 14, 5, beard);
    p.R(28, 32, 8, 3, beard);
    p.R(24, 23, 4, 4, '#eef0f6');
    p.R(28, 22, 8, 2, beardD);
    // Yellow sou'wester side flaps + dome + wide brim
    p.R(18, 18, 6, 12, oil); p.R(40, 18, 6, 12, oil);
    p.R(18, 28, 6, 2, oilD); p.R(40, 28, 6, 2, oilD);
    disc(p, 32, 8, 10, 6, oil);
    p.R(24, 4, 8, 3, oilH);
    p.R(16, 11, 32, 4, oil); p.R(16, 13, 32, 2, oilD); p.R(18, 11, 10, 1, oilH);

    // Drifting harbour fog wisps across the hem (pixel strips)
    const fogs = f ? [[2, 50, 18], [40, 56, 20], [12, 60, 24]] : [[5, 52, 16], [43, 54, 18], [18, 60, 22]];
    for (const [fx, fy, fw] of fogs) {
      p.R(fx, fy, fw, 2, 'rgba(220,228,238,0.72)');
      p.R(fx + 4, fy - 2, fw - 8, 2, 'rgba(220,228,238,0.45)');
    }
  },

  // 17. WRECKER DECKHAND — Striped sailor jersey, red toque, rope coil & hoisted traffic cone
  wrecker(p, f) {
    const navy = '#1e2a48', navyD = '#11192e', white = '#f4f4f8';
    const red = '#a82a2a', redH = '#d44c4c', redD = '#721818';
    const skin = '#d8a070', skinD = '#b07a4e', rope = '#dec48c', ropeD = '#a48a54';

    // Work trousers + heavy sea boots
    p.R(22, 47, 8, 12, '#4a4a3a'); p.R(23, 47, 3, 11, '#5e5e4c');
    p.R(34, 47, 8, 12, '#4a4a3a'); p.R(39, 47, 3, 11, '#363628');
    p.R(20, 58, 10, 4, '#242428'); p.R(34, 58, 10, 4, '#242428');

    // Navy & white horizontal striped sailor jersey
    p.R(18, 25, 28, 23, navy);
    for (let y = 27; y < 48; y += 5) p.R(18, y, 28, 2, white);
    p.R(42, 25, 4, 23, navyD);

    // Thick hemp rope coil over left shoulder + swinging tail
    ring(p, 18, 33, 8, rope);
    ring(p, 18, 33, 7, ropeD);
    ring(p, 18, 33, 6, rope);
    ring(p, 18, 33, 5, ropeD);
    pxLine(p, 13, 40, 8, 53 + f * 2, rope);
    pxLine(p, 14, 40, 9, 53 + f * 2, ropeD);

    // Right arm hoisting a bright orange-and-white traffic cone!
    p.R(46, 27, 6, 12, navy); p.R(46, 30, 6, 2, white); p.R(46, 35, 6, 2, white);
    p.R(46, 37, 6, 4, skin);
    const cy = 33 - f * 2;
    for (let y = 0; y < 22; y++) {
      const half = 2 + Math.floor(y * 0.34);
      p.R(52 - half, cy + y - 20, half * 2, 1, '#f07828');
      p.R(52 - half, cy + y - 20, 2, 1, '#ffa65c');
    }
    p.R(46, cy - 8, 12, 4, white);
    p.R(44, cy + 2, 16, 4, '#c8501a');

    // Head: rugged stubble grin + ribbed crimson fisherman's toque
    p.R(29, 22, 6, 4, skinD);
    drawHead64(p, 25, 11, skin, skinD, { mouth: 'grin', brow: '#4a2a1a' });
    p.R(25, 19, 14, 3, '#9a7458'); p.R(28, 20, 8, 1, '#6a402e');
    // Ribbed crimson toque
    disc(p, 32, 7, 10, 5, red);
    p.R(26, 4, 6, 3, redH);
    p.R(22, 9, 20, 4, redD);
    for (let x = 24; x < 41; x += 4) p.R(x, 10, 2, 3, red);
    p.R(30, 1, 4, 3, redH);
  },

  // 18. LEAF-PEEPER — Olive field jacket, plaid scarf, DSLR camera raised with flash, falling maple leaves
  peeper(p, f) {
    const oli = '#7a8a4a', oliH = '#9cb062', oliD = '#546430';
    const skin = '#e8b890', skinD = '#c09068';
    const red = '#c83a2a', gold = '#e8c040', cam = '#282a34', camH = '#4a4e60';

    // Drifting autumn maple leaves
    const [lx, ly] = f ? [50, 18] : [54, 9];
    const leaf = f ? '#e8702a' : '#c83a2a';
    p.R(lx, ly, 6, 6, leaf); p.R(lx + 2, ly - 2, 2, 2, leaf);
    p.R(lx - 2, ly + 2, 2, 2, leaf); p.R(lx + 6, ly + 2, 2, 2, leaf);
    p.R(lx + 2, ly + 6, 2, 3, '#6a3e22');
    p.R(6, 6 + f * 6, 4, 4, '#f2b43a'); p.R(57, 44 - f * 2, 4, 4, '#e8702a');

    // Blue jeans + brown hiking boots
    p.R(22, 47, 8, 12, '#3a4a6a'); p.R(23, 47, 3, 11, '#50648a');
    p.R(34, 47, 8, 12, '#3a4a6a'); p.R(39, 47, 3, 11, '#28344e');
    p.R(20, 58, 10, 4, '#6a3a1a'); p.R(34, 58, 10, 4, '#6a3a1a');

    // Olive field jacket with cargo pockets
    p.R(18, 26, 28, 22, oli);
    p.R(19, 27, 5, 20, oliH);
    p.R(42, 27, 4, 20, oliD);
    p.R(30, 26, 4, 22, oliD);
    p.R(21, 38, 8, 6, oliD); p.R(22, 38, 6, 2, oliH);
    p.R(35, 38, 8, 6, oliD); p.R(36, 38, 6, 2, oliH);

    // Red & gold plaid scarf + hanging fringed tail
    p.R(20, 22, 24, 6, red);
    for (let x = 22; x < 43; x += 6) p.R(x, 22, 2, 6, gold);
    p.R(20, 24, 24, 2, '#8a2420');
    p.R(36, 28, 6, 12, red); p.R(38, 28, 2, 12, gold); p.R(36, 34, 6, 2, '#8a2420');

    // Both arms raised holding chunky DSLR camera up to the face!
    p.R(12, 20, 8, 12, oli); p.R(13, 20, 3, 10, oliH);
    p.R(44, 20, 8, 12, oli); p.R(45, 20, 3, 10, oliH);
    drawHead64(p, 25, 9, skin, skinD, { noEyes: true, mouth: 'none' });
    // Big DSLR body + pentaprism + large telephoto lens
    p.R(18, 11, 28, 12, cam);
    p.R(18, 11, 28, 2, camH);
    p.R(22, 8, 8, 3, cam);
    disc(p, 32, 17, 6, 6, '#5c6c84');
    disc(p, 32, 17, 4, 4, '#181a24');
    p.R(29, 14, 3, 2, '#c8ecff'); p.P(29, 14, '#ffffff');
    // Hands gripping camera sides + red shutter button + starburst flash on frame 1!
    p.R(15, 14, 4, 6, skin); p.R(45, 14, 4, 6, skin);
    p.R(38, 9 - f, 4, 2, '#e83c3c');
    if (f) {
      p.R(31, 3, 2, 6, '#ffffff');
      p.R(29, 5, 6, 2, '#fff6c8');
      p.P(30, 4, '#ffe888'); p.P(33, 4, '#ffe888');
    }

    // Forest-green bucket hat
    p.R(24, 1, 16, 6, '#4a6a3a');
    p.R(26, 1, 8, 2, '#6a8a54');
    p.R(20, 7, 24, 3, '#34502a');
  },
};

const DUELIST_OUTLINES = {
  tide_warden: [16, 28, 42],
  gale_captain: [14, 20, 36],
  el_arquitecto: [26, 20, 16],
  gorge_guardian: [30, 16, 14],
  atlas_mirage: [18, 14, 38],
  tower_ace: [22, 14, 24],
  canal_racer: [18, 20, 34],
  lab_mate: [20, 20, 32],
  dee_lay: [20, 20, 30],
  bar_judge: [26, 14, 22],
  local3: [18, 24, 32],
  magnetist: [26, 14, 20],
  standby: [14, 16, 30],
  final_call: [14, 16, 30],
  collector: [26, 18, 24],
  old_lantern: [16, 20, 32],
  wrecker: [18, 20, 30],
  peeper: [20, 24, 18],
};

export function makeDuelistSpriteHi(id, frame = 0) {
  if (!id) return null;
  const f = frame ? 1 : 0;
  if (id === 'rival_fate') return makeRivalSpriteHi(f);
  if (id === 'fate_2027') return makeFate2027SpriteHi(f);
  const draw = DUELIST_DRAW_HI[id];
  if (!draw) return null;
  return spriteHi(64, 64, (p) => draw(p, f), DUELIST_OUTLINES[id] || OUT_DARK);
}

// ═══════════════════════════════════════════════
// 4. GENERIC 64×64 PIXEL TRAINER BATTLE SPRITE (LOOKS-driven)
// ═══════════════════════════════════════════════

function drawHat64(p, L, f) {
  const hat = L.hat || 'none';
  const cap = L.cap || '#3a62b8';
  const capH = L.capLight || hiTint(cap, 0.24);
  const capD = L.capDark || loTint(cap, 0.26);

  if (hat === 'none') {
    if (L.wildHair) {
      disc(p, 32, 9, 11, 5, L.hair);
      p.R(19, 8, 5, 9, L.hair); p.R(40, 8, 5, 9, L.hair);
      p.R(20, 3 + f, 4, 4, L.hair); p.R(30, 2, 5, 4, L.hair); p.R(40, 3 - f, 4, 4, L.hair);
    } else if (L.hairTop) {
      p.R(24, 4, 16, 7, L.hair); p.R(25, 4, 10, 2, hiTint(L.hair, 0.16));
    } else {
      disc(p, 32, 10, 9, 5, L.hair);
      p.R(24, 7, 7, 3, hiTint(L.hair, 0.18));
      p.R(23, 10, 3, 6, L.hair); p.R(38, 10, 3, 6, L.hair);
    }
    return;
  }
  if (hat === 'long') {
    disc(p, 32, 10, 10, 5, L.hair);
    p.R(21, 10, 4, 15, L.hair); p.R(39, 10, 4, 15, L.hair);
    p.R(24, 7, 8, 3, hiTint(L.hair, 0.18));
    return;
  }
  if (hat === 'cap') {
    disc(p, 32, 8, 10, 5, cap);
    p.R(25, 5, 7, 3, capH);
    if (L.badge) p.R(30, 6, 4, 3, L.badge);
    p.R(21, 10, 22, 3, capD); p.R(23, 10, 10, 1, cap);
    return;
  }
  if (hat === 'captain') {
    p.R(21, 3, 22, 7, cap); p.R(23, 2, 18, 2, capH);
    p.R(22, 9, 20, 2, capD);
    p.R(22, 11, 20, 2, '#141620');
    if (L.badge) p.R(30, 5, 4, 3, L.badge);
    return;
  }
  if (hat === 'helmet') {
    disc(p, 32, 8, 10, 6, cap);
    p.R(25, 4, 8, 3, capH);
    p.R(22, 10, 20, 2, capD);
    return;
  }
  if (hat === 'bucket') {
    p.R(24, 3, 16, 7, cap); p.R(26, 3, 8, 2, capH);
    p.R(19, 10, 26, 3, capD);
    return;
  }
  if (hat === 'beanie') {
    disc(p, 32, 8, 9, 5, cap);
    p.R(25, 5, 6, 2, capH);
    p.R(22, 10, 20, 3, capD);
    for (let x = 24; x < 40; x += 4) p.R(x, 10, 2, 3, cap);
    p.R(30, 2, 4, 3, capH);
    return;
  }
  if (hat === 'beret') {
    disc(p, 32, 8, 11, 4, cap);
    p.R(24, 5, 9, 3, capH);
    p.R(34, 2, 3, 3, cap);
    p.R(23, 10, 18, 2, capD);
    return;
  }
  if (hat === 'chef') {
    disc(p, 32, 5, 9, 4, '#ffffff');
    disc(p, 26, 6, 5, 4, '#ffffff');
    disc(p, 38, 6, 5, 4, '#eff1f8');
    p.R(24, 7, 16, 5, '#f4f6fa');
    p.R(24, 11, 16, 2, '#cfd4de');
    return;
  }
  if (hat === 'fez') {
    p.R(25, 3, 14, 8, cap); p.R(26, 3, 6, 7, capH);
    p.R(24, 10, 16, 2, L.hair);
    p.R(38, 5, 2, 8, '#1a1a24');
    return;
  }
  if (hat === 'flat') {
    p.R(18, 8, 28, 3, cap); p.R(22, 3, 20, 6, cap);
    p.R(24, 3, 10, 2, capH);
    p.R(22, 7, 20, 2, capD);
    return;
  }
  if (hat === 'souwester') {
    p.R(20, 17, 5, 10, cap); p.R(39, 17, 5, 10, cap);
    disc(p, 32, 8, 10, 6, cap); p.R(25, 4, 7, 3, capH);
    p.R(17, 11, 30, 3, capD);
  }
}

function drawCreatureBattle64(p, L, f) {
  if (L.kind === 'goose') {
    const gy = f ? 2 : 0;
    disc(p, 32, 46, 15, 11, L.vest);
    p.R(18, 38, 7, 16, L.vestDark); p.R(39, 38, 7, 16, L.vestDark);
    p.R(26, 42, 12, 14, L.shirt);
    p.R(28, 18 + gy, 8, 22 - gy, '#1a1a22');
    disc(p, 32, 14 + gy, 8, 6, '#1a1a22');
    p.R(26, 16 + gy, 12, 4, '#f4f4f8');
    p.R(29, 20 + gy, 6, 3, '#3a3c48');
    p.P(27, 13 + gy, '#ffffff'); p.P(36, 13 + gy, '#ffffff');
    if (L.lanyard) {
      pxLine(p, 28, 28, 32 + f * 2, 36, L.lanyard);
      pxLine(p, 36, 28, 32 + f * 2, 36, L.lanyard);
      p.R(28 + f * 2, 35, 8, 9, L.pass || '#f4f4f8');
      p.R(28 + f * 2, 35, 8, 2, L.passStripe || '#2f62b8');
    }
    p.R(25, 56, 5, 5, '#2a2a30'); p.R(34, 56, 5, 5, '#2a2a30');
    return;
  }
  if (L.kind === 'magnet') {
    const c = L.skin, cH = L.hair, cD = L.skinDark;
    const by = f ? -2 : 0;
    p.R(18, 16 + by, 8, 26, c); p.R(38, 16 + by, 8, 26, c);
    p.R(18, 34 + by, 28, 12, c); p.R(19, 16 + by, 3, 24, cH); p.R(43, 16 + by, 3, 24, cD);
    p.R(18, 11 + by, 8, 6, '#f4f4f8'); p.R(38, 11 + by, 8, 6, '#f4f4f8');
    return;
  }
  // Raccoon / Seal fallback cute 64×64 wild creature
  const by = f ? -1 : 0;
  disc(p, 32, 44 + by, 14, 12, L.vest);
  disc(p, 32, 46 + by, 9, 8, L.shirt);
  disc(p, 32, 26 + by, 11, 9, L.skin);
  p.R(23, 23 + by, 18, 5, L.hair);
  p.R(26, 24 + by, 3, 3, '#10121a'); p.P(26, 24 + by, '#ffffff');
  p.R(35, 24 + by, 3, 3, '#10121a'); p.P(35, 24 + by, '#ffffff');
  p.R(30, 29 + by, 4, 2, '#181822');
}

export function makeTrainerBattleSpriteHi(look, frame = 0) {
  const L = typeof look === 'object' && look ? look : (LOOKS[look] || LOOKS.backpacker);
  const f = frame ? 1 : 0;

  return spriteHi(64, 64, (p) => {
    if (L.kind) {
      drawCreatureBattle64(p, L, f);
      return;
    }

    const b = f ? -1 : 0; // crisp 1px battle-idle breath bob
    const vestH = hiTint(L.vest, 0.22);
    const pantsH = hiTint(L.pants, 0.16);
    const pantsD = loTint(L.pants, 0.24);
    const shoeH = hiTint(L.shoe, 0.2);

    // Optional backpack peeking behind shoulders
    if (L.pack) {
      const pkH = hiTint(L.pack, 0.22), pkD = loTint(L.pack, 0.24);
      p.R(15, 16 + b, 34, 26, L.pack);
      p.R(17, 17 + b, 10, 8, pkH);
      p.R(44, 18 + b, 5, 22, pkD);
    }

    // Legs & sneakers/boots
    p.R(22, 44, 8, 15, L.pants); p.R(23, 44, 3, 14, pantsH);
    p.R(34, 44, 8, 15, L.pants); p.R(39, 44, 3, 14, pantsD);
    p.R(20, 58, 11, 4, L.shoe); p.R(21, 58, 4, 1, shoeH); p.R(20, 61, 11, 1, '#eae6dc');
    p.R(33, 58, 11, 4, L.shoe); p.R(34, 58, 4, 1, shoeH); p.R(33, 61, 11, 1, '#eae6dc');

    // Optional orthopaedic walking boot
    if (L.boot) {
      const bc = L.bootColor || '#5c7a9e', bH = L.bootLight || '#8aa8cc', bS = L.bootSole || '#34445a';
      p.R(33, 46, 11, 14, bc); p.R(34, 46, 3, 13, bH);
      p.R(32, 49, 13, 2, '#2a364a'); p.R(32, 54, 13, 2, '#2a364a');
      p.R(33, 59, 12, 3, bS);
    }

    // Torso: vest + shirt + lapels + belt
    p.R(20, 24 + b, 24, 20, L.vest);
    p.R(21, 25 + b, 6, 18, vestH);
    p.R(39, 25 + b, 5, 18, L.vestDark);
    p.R(28, 24 + b, 8, 19, L.shirt);
    p.R(29, 24 + b, 3, 18, hiTint(L.shirt, 0.16));
    p.R(26, 25 + b, 2, 18, L.vestDark); p.R(36, 25 + b, 2, 18, L.vestDark);

    // Optional horizontal stripes, checkered jacket, or apron
    if (L.stripes) {
      for (let y = 27; y <= 40; y += 5) p.R(20, y + b, 24, 2, L.stripes);
    }
    if (L.check) {
      for (let y = 26; y <= 40; y += 4) for (let x = 21; x <= 41; x += 6) {
        p.R(x + ((y >> 2) & 1) * 3, y + b, 2, 2, L.check);
      }
    }
    if (L.apron) {
      p.R(24, 28 + b, 16, 18, L.apron);
      p.R(25, 25 + b, 2, 4, L.apron); p.R(37, 25 + b, 2, 4, L.apron);
    }

    // Belt + brass buckle
    p.R(20, 42 + b, 24, 3, L.belt);
    p.R(30, 42 + b, 4, 3, '#f2c23e');

    // Arms in confident DS battle pose (left hand on hip/side, right arm slightly raised)
    p.R(14, 26 + b, 6, 14, L.vest); p.R(15, 26 + b, 2, 12, vestH);
    if (L.cuffs) p.R(14, 38 + b, 6, 2, L.cuffs);
    p.R(14, 40 + b, 6, 4, L.skin);

    p.R(44, 25 + b - f, 6, 13, L.vest); p.R(48, 25 + b - f, 2, 12, L.vestDark);
    if (L.cuffs) p.R(44, 36 + b - f, 6, 2, L.cuffs);
    p.R(44, 38 + b - f, 6, 4, L.skin);

    // Held props driven by LOOKS
    if (L.clipboard) {
      p.R(45, 26 + b - f, 10, 14, L.clipboard);
      p.R(47, 28 + b - f, 6, 10, '#f8f4ea');
      p.R(48, 30 + b - f, 4, 1, '#7a7e8a'); p.R(48, 33 + b - f, 4, 1, '#7a7e8a');
    }
    if (L.map) {
      p.R(45, 29 + b - f, 11, 10, L.map);
      pxLine(p, 47, 31 + b - f, 54, 37 + b - f, '#c8382c');
    }
    if (L.lantern) {
      p.R(46, 36 + b, 8, 11, '#383a48');
      p.R(48, 38 + b, 4, 7, L.lantern);
      p.R(49, 39 + b, 2, 4, '#fff8d0');
    }
    if (L.rope) {
      ring(p, 18, 33 + b, 6, L.rope);
      ring(p, 18, 33 + b, 5, L.ropeDark || loTint(L.rope, 0.22));
    }
    if (L.camera) {
      pxLine(p, 25, 25 + b, 30, 32 + b, '#242632');
      pxLine(p, 39, 25 + b, 34, 32 + b, '#242632');
      p.R(26, 32 + b, 12, 8, L.camera);
      disc(p, 32, 36 + b, 3, 3, '#586880');
      p.R(31, 35 + b, 2, 2, '#181a24'); p.P(31, 35 + b, '#c8ecff');
    }
    if (L.stethoscope) {
      const bell = L.stethoscopeBell || '#cfd4de';
      p.R(25, 24 + b, 2, 9, L.stethoscope); p.R(37, 24 + b, 2, 9, L.stethoscope);
      p.R(27, 32 + b, 10, 2, L.stethoscope);
      disc(p, 34, 35 + b, 2, 2, bell); p.P(33, 34 + b, '#ffffff');
    }
    if (L.medal || L.pendant) {
      const mc = L.medal || L.pendant;
      pxLine(p, 28, 25 + b, 32, 30 + b, '#2f62b8'); pxLine(p, 36, 25 + b, 32, 30 + b, '#c8283c');
      disc(p, 32, 32 + b, 3, 3, mc); p.P(31, 31 + b, '#ffffff');
    }
    if (L.scarf) {
      const sh = L.scarfLight || hiTint(L.scarf, 0.24);
      p.R(22, 23 + b, 20, 5, L.scarf); p.R(22, 23 + b, 20, 2, sh);
      p.R(34, 28 + b, 6, 11, L.scarf); p.R(35, 28 + b, 2, 10, sh);
    }

    // Neck & expressive DS trainer head
    p.R(29, 21 + b, 6, 4, L.skinDark);
    drawHead64(p, 25, 11 + b, L.skin, L.skinDark, {
      mouth: L.beard ? 'none' : 'grin',
      brow: L.hair,
      noEyes: !!L.shades,
    });
    if (L.beard) {
      p.R(24, 19 + b, 16, 5, L.beard); p.R(26, 24 + b, 12, 3, L.beard);
    }

    // Headwear & face accessories
    drawHat64(p, L, f);
    if (L.glasses) {
      p.R(26, 14 + b, 5, 4, '#d2ecff'); p.R(33, 14 + b, 5, 4, '#d2ecff');
      p.R(26, 14 + b, 5, 1, L.glasses); p.R(33, 14 + b, 5, 1, L.glasses);
      p.R(31, 15 + b, 2, 1, L.glasses);
      p.R(28, 15 + b, 2, 2, '#181c2c'); p.R(34, 15 + b, 2, 2, '#181c2c');
      p.P(27, 15 + b, '#ffffff'); p.P(34, 15 + b, '#ffffff');
    }
    if (L.shades) {
      p.R(25, 14 + b, 14, 4, L.shades);
      p.R(26 + f * 5, 15 + b, 3, 1, '#84b0d4');
    }
    if (L.goggles) {
      p.R(23, 9 + b, 18, 2, L.gogglesStrap || '#1a2a38');
      p.R(24, 8 + b, 7, 4, L.goggles); p.R(33, 8 + b, 7, 4, L.goggles);
      p.R(25, 8 + b, 2, 1, '#ffffff'); p.R(34, 8 + b, 2, 1, '#ffffff');
    }
    if (L.headset) {
      p.R(23, 13 + b, 2, 6, L.headset); p.R(39, 13 + b, 2, 6, L.headset);
      p.R(35, 19 + b, 5, 2, L.headset); p.P(35, 19 + b, f ? '#ff5858' : '#c82828');
    }
  }, OUT_DARK);
}

// ═══════════════════════════════════════════════
// 5. DUEL VENUE RESOLVER
// ═══════════════════════════════════════════════

const CANONICAL_VENUES = new Set([
  'coast', 'harbour', 'canal', 'gothic', 'gorge',
  'medina', 'casino', 'court', 'summit', 'void',
]);

export function resolveDuelVenue(spec) {
  if (!spec) return '';
  if (typeof spec === 'string') {
    const k = spec.toLowerCase();
    if (k === 'tide') return 'coast';
    if (k === 'arena') return 'court';
    if (CANONICAL_VENUES.has(k)) return k;
    return resolveDuelVenue({ id: k, sprite: k });
  }

  const id = String(spec.id || '').toLowerCase();
  const sprite = String(spec.sprite || '').toLowerCase();
  const explicit = String(spec.venue || '').toLowerCase();

  // Jungfraujoch Summit finale overrides sprite:'rival_fate'
  if (id === 'fate_2027' || id === 'fate_unhooded' || sprite === 'fate_2027') return 'summit';

  // Explicit venue on the spec takes priority if recognized
  if (explicit === 'tide') return 'coast';
  if (explicit === 'arena') return 'court';
  if (CANONICAL_VENUES.has(explicit)) return explicit;

  const keys = `${id} ${sprite}`;

  if (id === 'rival_fate' || id === 'fate' || id === 'fate_2026' || sprite === 'rival_fate' || sprite === 'fate') {
    return 'void';
  }
  if (keys.includes('tide') || keys.includes('local3') || keys.includes('local_plunge') || keys.includes('cox_bay') || keys.includes('coxbay')) {
    return 'coast';
  }
  if (keys.includes('gale') || keys.includes('old_lantern') || keys.includes('wrecker') || keys.includes('harbour') || keys.includes('harbor')) {
    return 'harbour';
  }
  if (keys.includes('canal') || keys.includes('racer')) {
    return 'canal';
  }
  if (keys.includes('arquitecto') || keys.includes('duelist_arq') || keys.includes('gothic') || keys.includes('sagrada')) {
    return 'gothic';
  }
  if (keys.includes('gorge') || keys.includes('caminito')) {
    return 'gorge';
  }
  if (keys.includes('atlas') || keys.includes('mirage') || keys.includes('medina') || keys.includes('kasbah')) {
    return 'medina';
  }
  if (keys.includes('collector') || keys.includes('casino') || keys.includes('riviera') || keys.includes('monaco') || keys.includes('concierge')) {
    return 'casino';
  }
  if (keys.includes('tower_ace') || keys.includes('duelist_ace') || keys.includes('standby') || keys.includes('final_call') || keys.includes('arena') || keys.includes('ushers_ny')) {
    return 'court';
  }
  if (keys.includes('summit') || keys.includes('jungfrau') || keys.includes('alps')) {
    return 'summit';
  }
  return '';
}

// ═══════════════════════════════════════════════
// 6. ALL REGIONAL 240×150 PIXEL BATTLE ARENA BACKDROPS
// ═══════════════════════════════════════════════

function drawSkyBands(p, W, bands) {
  p.R(0, 0, W, 18, bands[0]);
  dither(p, 0, 16, W, 4, bands[1], 1);
  p.R(0, 20, W, 16, bands[1]);
  dither(p, 0, 34, W, 4, bands[2], 1);
  p.R(0, 38, W, 16, bands[2]);
  dither(p, 0, 52, W, 4, bands[3], 1);
  p.R(0, 56, W, 10, bands[3]);
}

function drawStars(p, W, maxY, count = 26, bright = '#fff8c8', cool = '#d8e4ff') {
  for (let i = 0; i < count; i++) {
    const sx = (i * 37 + 11) % W;
    const sy = (i * 19 + 5) % maxY;
    p.P(sx, sy, i % 3 ? cool : bright);
    if (i % 7 === 0 && sx > 1 && sx < W - 2 && sy > 1 && sy < maxY - 2) {
      p.P(sx - 1, sy, cool); p.P(sx + 1, sy, cool);
      p.P(sx, sy - 1, cool); p.P(sx, sy + 1, cool);
    }
  }
}

function drawPixelClouds(p, list, baseC = '#e0f0fc', hiC = '#ffffff', shadeC = '#c8e0f4') {
  for (const [cx, cy, r] of list) {
    disc(p, cx, cy, r, Math.floor(r * 0.42), baseC);
    disc(p, cx - Math.floor(r * 0.45), cy + 1, Math.floor(r * 0.65), Math.floor(r * 0.34), hiC);
    disc(p, cx + Math.floor(r * 0.4), cy + 1, Math.floor(r * 0.6), Math.floor(r * 0.32), hiC);
    disc(p, cx, cy - 2, Math.floor(r * 0.7), Math.floor(r * 0.36), hiC);
    p.R(cx - r + 2, cy + Math.floor(r * 0.28), r * 2 - 4, 2, shadeC);
  }
}

function drawBattlePads(p, shadowC, midC, hiC, rimC = null) {
  const pad = (cx, cy, rx, ry) => {
    disc(p, cx, cy + 2, rx + 2, ry + 1, shadowC);
    if (rimC) disc(p, cx, cy, rx + 1, ry + 1, rimC);
    disc(p, cx, cy, rx, ry, midC);
    disc(p, cx, cy - 1, Math.floor(rx * 0.8), Math.floor(ry * 0.72), hiC);
  };
  pad(174, 72, 46, 13);
  pad(64, 136, 58, 16);
}

export function makeDuelBackdropHi(venue = '', night = false) {
  const W = 240, H = 150;
  const [c, ctx] = makeCanvas(W, H);
  const p = painter(ctx);
  const v = venue === 'tide' ? 'coast' : (venue === 'arena' ? 'court' : venue);

  // ── 1. COURT (Dark rafters + polished maple basketball arena) ──
  if (v === 'court') {
    const ceil = night ? '#0e1222' : '#161c32';
    const truss = night ? '#1d243c' : '#263050';
    p.R(0, 0, W, 62, ceil);
    // Steel ceiling rafters
    for (let x = 0; x < W; x += 30) {
      pxLine(p, x, 0, x + 15, 16, truss);
      pxLine(p, x + 15, 16, x + 30, 0, truss);
    }
    p.R(0, 16, W, 2, truss);
    // Arena floodlight banks + dithered spotlight glow
    for (let x = 14; x < W; x += 44) {
      p.R(x, 7, 16, 4, '#ffe89a');
      p.R(x + 2, 8, 12, 2, '#ffffff');
      dither(p, x - 4, 12, 24, 14, night ? '#1c2440' : '#283254', 2);
    }
    // Stadium bowl seating tiers & glowing scoreboard ribbon
    p.R(0, 32, W, 30, night ? '#14182a' : '#1e243c');
    for (let y = 36; y < 58; y += 6) p.R(0, y, W, 2, night ? '#1c2238' : '#2a3252');
    // LED scoreboard ribbon
    p.R(0, 56, W, 6, '#14101c');
    for (let x = 6; x < W; x += 18) p.R(x, 58, 10, 2, (x % 36 === 6) ? '#ff4a3a' : '#f2c23e');
    // Polished maple hardwood court floor
    p.R(0, 62, W, H - 62, night ? '#a67238' : '#c8904e');
    for (let y = 62; y < H; y += 6) p.R(0, y, W, 1, night ? '#865828' : '#a87236');
    for (let y = 65; y < H; y += 12) dither(p, 0, y, W, 2, night ? '#b47e42' : '#d6a05c', 2);
    // Crisp court baseline & painted key edge
    p.R(0, 62, W, 3, '#f4f0e8');
    p.R(0, 96, W, 2, '#f4f0e8');
    p.R(92, 65, 56, 31, night ? '#26345c' : '#324880');
    p.R(92, 65, 56, 2, '#f4f0e8'); p.R(92, 94, 56, 2, '#f4f0e8');
    p.R(92, 65, 2, 31, '#f4f0e8'); p.R(146, 65, 2, 31, '#f4f0e8');
    drawBattlePads(
      p,
      night ? '#6e481e' : '#8e5e28',
      night ? '#be8a4c' : '#e0ac68',
      night ? '#cf9c5e' : '#ecc07e',
    );
    return c;
  }

  // ── 2. VOID (Rival Fate 2026 — starry night court & golden hourglass aura!) ──
  if (v === 'void') {
    const sky = night
      ? ['#080614', '#100c26', '#1a123a', '#261a52']
      : ['#120e2a', '#1e1642', '#2c1e5a', '#3d2874'];
    drawSkyBands(p, W, sky);
    drawStars(p, W, 62, 42, '#ffe694', '#b8c8ff');

    // Monumental dithered golden hourglass emblem radiating behind center horizon!
    const hx = 120;
    for (let y = 8; y <= 58; y++) {
      const dist = Math.abs(y - 33);
      const half = Math.max(2, Math.floor(dist * 0.72));
      if (y % 2 === 0) {
        p.P(hx - half, y, '#f2c23e'); p.P(hx + half, y, '#f2c23e');
      }
      if (dist > 4 && dist < 24) {
        dither(p, hx - half + 2, y, Math.max(0, half * 2 - 4), 1, y > 33 ? '#6a4a24' : '#4a3264', 2);
      }
    }
    p.R(hx - 20, 7, 40, 2, '#f2c23e'); p.R(hx - 18, 6, 36, 1, '#fff0a4');
    p.R(hx - 20, 58, 40, 2, '#f2c23e');
    // Falling sand thread in center of hourglass
    for (let y = 33; y < 56; y += 2) p.P(hx, y, '#ffe48a');
    // Floating torn calendar pages drifting in the distant void
    for (const [cx, cy] of [[34, 24], [64, 16], [176, 18], [204, 30]]) {
      p.R(cx, cy, 5, 5, '#e8e2d6'); p.R(cx, cy, 5, 1, '#c8283c');
    }

    // Dark obsidian-indigo astral court floor with glowing gold lines
    p.R(0, 62, W, H - 62, night ? '#120e24' : '#1a1432');
    for (let y = 66; y < H; y += 10) {
      dither(p, 0, y, W, 3, night ? '#1a1434' : '#241c44', 1);
    }
    p.R(0, 62, W, 2, '#f2c23e');
    p.R(0, 98, W, 1, '#8c6828');
    pxLine(p, 120, 64, 120, H - 1, '#4e3824');
    ring(p, 120, 98, 22, '#7c5c26');
    drawBattlePads(p, '#0a0716', '#2a2048', '#3c2e64', '#c8982e');
    return c;
  }

  // ── 3. COAST (Approved Style A Cox Bay Pacific arena!) ──
  if (v === 'coast') {
    const sky = night
      ? ['#141c3c', '#1c2852', '#26386e', '#324a86']
      : ['#54a2eb', '#72baf4', '#98d2fa', '#c2e8ff'];
    drawSkyBands(p, W, sky);
    if (night) drawStars(p, W, 50, 24);
    else drawPixelClouds(p, [[44, 20, 18], [122, 14, 14], [198, 24, 20]]);

    // Distant Pacific ocean + sunlit glints
    p.R(0, 52, W, 14, night ? '#1b3e6e' : '#3282cf');
    for (let x = 6; x < W; x += 22) p.R(x, 56 + (x % 3) * 2, 9, 1, night ? '#3c68a0' : '#78caf8');
    // Silhouetted Pacific evergreen headland on left
    for (let x = 0; x < 92; x += 7) {
      const h = 8 + ((x * 5) % 9);
      p.R(x, 54 - h, 6, h, night ? '#142c24' : '#26623a');
      p.R(x + 2, 52 - h, 2, 3, night ? '#1c3c30' : '#367e48');
    }
    // Distant Pacific sea stack on far right horizon
    p.R(206, 44, 14, 10, night ? '#1a283c' : '#4a647a');
    p.R(209, 40, 8, 5, night ? '#142234' : '#3a5268');
    // Foamy surf line + wet beach & sandy arena floor
    p.R(0, 64, W, 4, night ? '#8ea8ba' : '#eefaff');
    p.R(0, 68, W, H - 68, night ? '#585852' : '#e6d096');
    for (let y = 70; y < H; y += 8) dither(p, 0, y, W, 3, night ? '#4c4c48' : '#d6be82', 1);
    drawBattlePads(
      p,
      night ? '#383834' : '#b89e64',
      night ? '#6e6c60' : '#f2e0aa',
      night ? '#7e7c70' : '#faf0c8',
    );
    return c;
  }

  // ── 4. HARBOUR (Foggy Atlantic harbour & striped lighthouse!) ──
  if (v === 'harbour') {
    const sky = night
      ? ['#10182a', '#18243c', '#223250', '#304464']
      : ['#627c96', '#7d98b2', '#9cb4c8', '#bcced8'];
    drawSkyBands(p, W, sky);
    if (night) drawStars(p, W, 40, 18);
    else drawPixelClouds(p, [[38, 18, 22], [116, 14, 24], [198, 20, 22]], '#b8cad8', '#d8e4ec', '#8ea4b8');

    // Rocky Atlantic headland + red-and-white striped lighthouse!
    p.R(18, 44, 48, 14, night ? '#1a202c' : '#48525e');
    p.R(26, 40, 32, 6, night ? '#242c3c' : '#5e6876');
    // Lighthouse tower
    p.R(36, 18, 10, 24, '#f2f4f8');
    p.R(36, 22, 10, 4, '#c83434'); p.R(36, 30, 10, 4, '#c83434'); p.R(36, 38, 10, 4, '#c83434');
    p.R(44, 18, 2, 24, '#b8bcc8');
    // Lantern gallery & glowing golden light beam cone!
    p.R(35, 16, 12, 2, '#242a38');
    p.R(37, 11, 8, 5, '#ffe888'); p.R(39, 12, 4, 3, '#ffffff');
    p.R(36, 9, 10, 2, '#c83434'); p.R(39, 7, 4, 2, '#c83434');
    // Dithered lighthouse beam sweeping right
    for (let x = 46; x < 168; x++) {
      const spread = Math.floor((x - 46) * 0.14) + 2;
      dither(p, x, 13 - Math.floor(spread * 0.4), 1, spread, night ? '#ffe48a' : '#f8f0c8', 2);
    }

    // Choppy Atlantic harbour water & drifting fog banks
    p.R(0, 52, W, 16, night ? '#142a44' : '#2c5a7c');
    for (let x = 10; x < W; x += 20) p.R(x, 56 + (x % 3) * 2, 8, 1, night ? '#365878' : '#6e9cb8');
    dither(p, 0, 46, W, 10, night ? '#485c74' : '#d2dfe8', 1);

    // Timber pier pilings + weathered wooden harbour dock floor
    for (let x = 8; x < W; x += 32) {
      p.R(x, 56, 6, 12, night ? '#261e1a' : '#5a4636');
      p.R(x + 1, 56, 2, 11, night ? '#382e28' : '#78604a');
    }
    p.R(0, 66, W, H - 66, night ? '#342c28' : '#7a6450');
    for (let y = 66; y < H; y += 7) {
      p.R(0, y, W, 1, night ? '#201a18' : '#544436');
      p.R(0, y + 1, W, 1, night ? '#443a34' : '#947c64');
    }
    drawBattlePads(
      p,
      night ? '#1c1816' : '#4a3a2e',
      night ? '#4a403a' : '#988068',
      night ? '#5c5048' : '#b29a80',
    );
    return c;
  }

  // ── 5. CANAL (Amsterdam stepped-gable canal houses & Dutch brick!) ──
  if (v === 'canal') {
    const sky = night
      ? ['#141b38', '#1e2850', '#2a3a6c', '#3c4e84']
      : ['#5498de', '#76b4ec', '#9cd0f6', '#cae6fc'];
    drawSkyBands(p, W, sky);
    if (night) drawStars(p, W, 38, 22);
    else drawPixelClouds(p, [[40, 14, 16], [130, 12, 18], [206, 16, 15]]);

    // Row of narrow Amsterdam stepped-gable canal houses across the horizon!
    const houseCols = ['#a83e32', '#264a3a', '#c48636', '#384664', '#8e362e', '#32524a', '#b66832', '#2e3a52'];
    for (let i = 0; i < 10; i++) {
      const hx = i * 24;
      const hw = 23;
      const topY = 18 + (i % 3) * 4;
      const col = night ? loTint(houseCols[i % houseCols.length], 0.45) : houseCols[i % houseCols.length];
      const trim = night ? '#8a92a4' : '#f0ece2';
      p.R(hx, topY + 6, hw, 46 - topY, col);
      // Iconic stepped gable!
      p.R(hx + 3, topY + 3, hw - 6, 3, col);
      p.R(hx + 7, topY, hw - 14, 3, col);
      p.R(hx + 7, topY, hw - 14, 1, trim);
      p.R(hx + 3, topY + 3, 4, 1, trim); p.R(hx + hw - 7, topY + 3, 4, 1, trim);
      // Tall Dutch windows (warm golden glow at night!)
      const winC = night ? (i % 2 ? '#ffd468' : '#242c44') : '#8ab8d8';
      for (let wy = topY + 10; wy < 46; wy += 10) {
        for (const wx of [hx + 4, hx + 13]) {
          p.R(wx - 1, wy - 1, 7, 8, trim);
          p.R(wx, wy, 5, 6, winC);
        }
      }
    }

    // Shimmering Amsterdam canal water strip + dark-green iron canal railing
    p.R(0, 52, W, 14, night ? '#162840' : '#2a6884');
    for (let x = 6; x < W; x += 14) {
      p.R(x, 56 + (x % 3) * 2, 6, 1, night ? '#d4a644' : '#78b8cc');
    }
    p.R(0, 62, W, 2, '#1c3228');
    for (let x = 4; x < W; x += 12) p.R(x, 62, 2, 5, '#1c3228');

    // Warm Dutch brick cobblestone quay floor
    p.R(0, 66, W, H - 66, night ? '#483836' : '#b27456');
    for (let y = 66; y < H; y += 6) {
      p.R(0, y, W, 1, night ? '#322626' : '#8a543c');
      for (let x = ((y / 6) & 1) * 8; x < W; x += 16) {
        p.R(x, y + 1, 1, 5, night ? '#322626' : '#8a543c');
      }
    }
    drawBattlePads(
      p,
      night ? '#282022' : '#744834',
      night ? '#64524e' : '#cc9474',
      night ? '#786460' : '#dfa888',
    );
    return c;
  }

  // ── 6. GOTHIC (Barcelona stonework & Sagrada Família spires!) ──
  if (v === 'gothic') {
    const sky = night
      ? ['#161834', '#22224c', '#322c64', '#483a76']
      : ['#4e8fd8', '#74b0ea', '#a8d0f2', '#eed4b2'];
    drawSkyBands(p, W, sky);
    if (night) drawStars(p, W, 44, 24);
    else drawPixelClouds(p, [[32, 18, 16], [198, 16, 18]], '#f4e6d2', '#fff8ee', '#dcc4a6');

    // Iconic Sagrada Família sculpted sandstone spires rising across center-left & right!
    const stone = night ? '#5a4e48' : '#d6ba8c';
    const stoneH = night ? '#8c745c' : '#f0dbb0';
    const stoneD = night ? '#38302e' : '#a88a5e';
    const spire = (cx, topY, maxHalf) => {
      for (let y = topY; y < 60; y++) {
        const half = Math.min(maxHalf, 2 + Math.floor((y - topY) * 0.24));
        p.R(cx - half, y, half * 2, 1, y % 5 === 0 ? stoneD : stone);
        p.R(cx - half, y, 2, 1, stoneH);
        p.R(cx + half - 2, y, 2, 1, stoneD);
      }
      // Golden pinnacle cross
      p.R(cx - 1, topY - 4, 2, 5, '#f2c23e');
      p.R(cx - 3, topY - 2, 6, 1, '#ffe48a');
    };
    spire(58, 14, 9);
    spire(82, 8, 11);
    spire(106, 14, 9);
    spire(158, 18, 8);
    // Slender orange construction crane boom over the highest spire
    pxLine(p, 82, 6, 126, 6, '#e86a2a');
    p.R(124, 6, 1, 10, '#8a8e9a');

    // Gothic arched stone balustrade along horizon
    p.R(0, 52, W, 12, night ? '#3c3434' : '#be9e72');
    for (let x = 6; x < W; x += 14) {
      p.R(x, 55, 8, 8, night ? '#242026' : '#8c6e4a');
      p.R(x + 2, 53, 4, 2, night ? '#242026' : '#8c6e4a');
    }

    // Catalan sandstone plaza floor with subtle geometric tile courses
    p.R(0, 64, W, H - 64, night ? '#483e38' : '#d8b684');
    for (let y = 64; y < H; y += 10) {
      p.R(0, y, W, 1, night ? '#322a26' : '#b28e5c');
      dither(p, 0, y + 5, W, 2, night ? '#3e3430' : '#cca874', 2);
    }
    drawBattlePads(
      p,
      night ? '#282220' : '#947448',
      night ? '#64564c' : '#e6caa0',
      night ? '#78685c' : '#f4dfb8',
    );
    return c;
  }

  // ── 7. GORGE (Dramatic Caminito del Rey canyon walls!) ──
  if (v === 'gorge') {
    const sky = night
      ? ['#141836', '#1e244c', '#2c3464', '#3c4678']
      : ['#4c98e2', '#74b6f0', '#a4d4f8', '#d8ecfc'];
    drawSkyBands(p, W, sky);
    if (night) drawStars(p, W, 48, 22);
    else drawPixelClouds(p, [[118, 18, 18]]);

    // Towering stratified red-ochre limestone canyon walls framing left and right!
    for (let y = 0; y < 64; y++) {
      const lw = 52 + ((y >> 3) % 3) * 6 + Math.floor(y * 0.25);
      const rw = 48 + (((y + 4) >> 3) % 3) * 6 + Math.floor(y * 0.22);
      const c1 = night ? '#4a281e' : '#c06a3e';
      const c2 = night ? '#381e18' : '#9c4e2c';
      const hi = night ? '#62382a' : '#dc8854';
      p.R(0, y, lw, 1, (y >> 3) % 2 ? c1 : c2);
      p.R(lw - 3, y, 3, 1, hi);
      p.R(W - rw, y, rw, 1, (y >> 3) % 2 ? c2 : c1);
      p.R(W - rw, y, 3, 1, hi);
    }
    // Deep shadowed turquoise gorge chasm in the center gap + catwalk rail
    p.R(64, 52, 114, 12, night ? '#12202a' : '#2a5a68');
    p.R(0, 58, W, 2, night ? '#4a382a' : '#8a623c');
    for (let x = 8; x < W; x += 16) p.R(x, 58, 2, 8, night ? '#3a2a20' : '#6a482a');

    // Stratified red-rock canyon ledge arena floor
    p.R(0, 64, W, H - 64, night ? '#4c2c20' : '#c87244');
    for (let y = 66; y < H; y += 9) {
      p.R(0, y, W, 3, night ? '#3c2218' : '#ae5c32');
      dither(p, 0, y + 3, W, 2, night ? '#3c2218' : '#ae5c32', 1);
    }
    drawBattlePads(
      p,
      night ? '#281610' : '#824020',
      night ? '#683e2e' : '#de8e5c',
      night ? '#7e4e3a' : '#eea674',
    );
    return c;
  }

  // ── 8. MEDINA (Moroccan ochre arches, minaret & date palms!) ──
  if (v === 'medina') {
    const sky = night
      ? ['#101638', '#1a2252', '#28326e', '#3c4284']
      : ['#4aa2dc', '#72bee8', '#b2d8e8', '#f2cca0'];
    drawSkyBands(p, W, sky);
    if (night) {
      drawStars(p, W, 44, 24);
      // Glowing crescent moon
      disc(p, 198, 16, 7, 7, '#ffe898');
      disc(p, 201, 15, 6, 6, sky[0]);
    } else {
      drawPixelClouds(p, [[64, 18, 16], [176, 15, 14]], '#f8e6ce', '#fff8ee', '#e4c8a4');
    }

    // Square Moroccan minaret + ochre medina skyline with crenellations
    const wall = night ? '#5c3c2e' : '#d69054';
    const wallH = night ? '#764e3c' : '#eba86c';
    const wallD = night ? '#3e261e' : '#aa6a36';
    p.R(32, 16, 18, 44, wall); p.R(32, 16, 4, 44, wallH); p.R(46, 16, 4, 44, wallD);
    p.R(36, 10, 10, 6, wall); p.R(40, 6, 2, 4, '#f2c23e');
    // Medina wall & pointed horseshoe arches
    p.R(0, 38, W, 26, wall);
    for (let x = 0; x < W; x += 8) p.R(x, 35, 5, 3, wallH);
    for (let x = 14; x < W; x += 36) {
      p.R(x, 45, 16, 19, night ? '#221828' : '#74422a');
      p.R(x + 3, 42, 10, 3, night ? '#221828' : '#74422a');
      p.R(x + 6, 40, 4, 2, night ? '#221828' : '#74422a');
      // Hanging warm brass lantern inside each arch
      p.R(x + 7, 45, 2, 4, '#ffe078');
    }
    // Swaying date palm silhouettes
    const palm = (px) => {
      p.R(px, 24, 3, 38, night ? '#322018' : '#7a5232');
      const frond = night ? '#1a3224' : '#3a7838';
      pxLine(p, px + 1, 24, px - 12, 20, frond); pxLine(p, px + 1, 25, px - 10, 29, frond);
      pxLine(p, px + 1, 24, px + 14, 20, frond); pxLine(p, px + 1, 25, px + 12, 29, frond);
      pxLine(p, px + 1, 23, px - 6, 15, frond); pxLine(p, px + 1, 23, px + 8, 15, frond);
    };
    palm(14); palm(218);

    // Sun-baked Moroccan courtyard floor with turquoise/saffron zellige border
    p.R(0, 64, W, H - 64, night ? '#5a3c2c' : '#dfaa6c');
    p.R(0, 64, W, 4, night ? '#1c4452' : '#2a8a9c');
    for (let x = 2; x < W; x += 8) p.R(x, 65, 4, 2, '#f2c23e');
    for (let y = 72; y < H; y += 10) dither(p, 0, y, W, 3, night ? '#483024' : '#cc9458', 1);
    drawBattlePads(
      p,
      night ? '#342018' : '#a26e3a',
      night ? '#78503c' : '#edc086',
      night ? '#8e624a' : '#f8d6a4',
    );
    return c;
  }

  // ── 9. CASINO (Riviera sunset sea & Monte Carlo marble terrace!) ──
  if (v === 'casino') {
    const sky = night
      ? ['#0e1430', '#182048', '#262e60', '#3a3a72']
      : ['#5268b8', '#986ea8', '#dc847c', '#f8be74'];
    drawSkyBands(p, W, sky);
    if (night) {
      drawStars(p, W, 46, 28);
      disc(p, 176, 18, 6, 6, '#fff0b0');
    } else {
      // Setting Riviera sun resting near horizon
      disc(p, 168, 46, 11, 11, '#fff0a4');
      disc(p, 168, 46, 8, 8, '#ffffff');
    }

    // Deep turquoise Riviera sea with shimmering golden light path
    p.R(0, 48, W, 16, night ? '#122848' : '#28689c');
    for (let y = 50; y < 62; y += 3) {
      const rw = 26 - (y - 50);
      p.R(168 - Math.floor(rw / 2), y, rw, 1, night ? '#d8c070' : '#ffe48a');
    }
    // Distant white yachts on the bay
    p.R(118, 52, 12, 2, '#f4f4f8'); p.R(121, 50, 6, 2, '#d8e0ec');
    p.R(202, 53, 10, 2, '#f4f4f8'); p.R(204, 51, 5, 2, '#d8e0ec');

    // Ornate Monte Carlo Beaux-Arts dome & glowing facade on left bluff
    const pal = night ? '#5a524c' : '#e8dec8';
    const palD = night ? '#3c3634' : '#c0b298';
    p.R(6, 28, 72, 30, pal); p.R(6, 28, 72, 3, palD);
    disc(p, 42, 28, 16, 10, night ? '#2c5454' : '#589894'); // verdigris dome
    p.R(41, 14, 2, 6, '#f2c23e');
    for (let x = 12; x < 72; x += 12) {
      p.R(x, 36, 7, 11, '#ffe07a'); p.R(x + 1, 37, 5, 9, '#fff6c4');
    }

    // Classical white marble balustrade along terrace edge
    p.R(0, 58, W, 3, night ? '#8e8a88' : '#f4eee2');
    p.R(0, 65, W, 3, night ? '#747070' : '#dcd2c0');
    for (let x = 6; x < W; x += 10) p.R(x, 61, 4, 4, night ? '#827e7e' : '#ece4d4');

    // Polished Riviera marble terrace floor with diamond inlays
    p.R(0, 68, W, H - 68, night ? '#443e48' : '#e8d8c4');
    for (let y = 72; y < H; y += 12) {
      p.R(0, y, W, 1, night ? '#322e38' : '#cbb69e');
      dither(p, 0, y + 6, W, 2, night ? '#524a56' : '#f2e6d4', 2);
    }
    drawBattlePads(
      p,
      night ? '#282430' : '#b29c84',
      night ? '#5e5664' : '#f4ead8',
      night ? '#726878' : '#fff8ec',
      '#d4a840',
    );
    return c;
  }

  // ── 10. SUMMIT (Fate '27 — Snowy Alps peaks & Jungfraujoch glacier ice!) ──
  if (v === 'summit') {
    const sky = night
      ? ['#0c1632', '#14264e', '#1e3a6e', '#2c528c']
      : ['#4682cc', '#62a0e0', '#8ac0f0', '#b8dcf8'];
    drawSkyBands(p, W, sky);
    if (night) {
      drawStars(p, W, 46, 30);
      // Subtle pixel aurora shimmer across high Alps night sky!
      for (let x = 20; x < 210; x += 2) {
        const ay = 14 + Math.floor(Math.sin(x * 0.06) * 5);
        p.R(x, ay, 2, 4, '#58e0b8');
        dither(p, x, ay + 4, 2, 6, '#38a898', 1);
      }
    } else {
      drawPixelClouds(p, [[34, 16, 16], [194, 14, 18]]);
    }

    // Jagged snow-capped Alpine peaks (sunlit white face + cobalt shadow facet)
    const peak = (cx, topY, halfW) => {
      const snowL = night ? '#b8d0ec' : '#ffffff';
      const snowS = night ? '#5878a8' : '#8cb4dc';
      for (let y = topY; y <= 64; y++) {
        const w = Math.floor(((y - topY) / (64 - topY)) * halfW);
        p.R(cx - w, y, w, 1, snowL);
        p.R(cx, y, w, 1, snowS);
      }
    };
    peak(34, 24, 52);
    peak(112, 12, 68);
    peak(196, 18, 60);
    // Tiny Sphinx Observatory perched on a crag
    p.R(106, 10, 12, 5, night ? '#8a94a8' : '#dce4ee');
    p.R(110, 7, 4, 3, '#f2c23e');

    // Packed snow & faceted blue glacier ice arena floor
    p.R(0, 62, W, H - 62, night ? '#7692b4' : '#dcecf8');
    for (let y = 66; y < H; y += 10) {
      p.R(0, y, W, 3, night ? '#607ca0' : '#c0dcf2');
      dither(p, 0, y + 3, W, 2, night ? '#607ca0' : '#c0dcf2', 1);
    }
    // Sparkling snow crystals
    for (let i = 0; i < 18; i++) {
      p.P((i * 29 + 7) % W, 68 + ((i * 17) % 74), '#ffffff');
    }
    drawBattlePads(
      p,
      night ? '#3c5474' : '#8eb4d6',
      night ? '#94b2d4' : '#eef8ff',
      night ? '#b2cce8' : '#ffffff',
    );
    return c;
  }

  // ── 11. DEFAULT MEADOW (Approved Style A Pokémon Emerald/HGSS rolling pine hills & grass!) ──
  const sky = night
    ? ['#141c3c', '#1c2852', '#26386e', '#324a86']
    : ['#54a2eb', '#72baf4', '#98d2fa', '#c2e8ff'];
  drawSkyBands(p, W, sky);
  if (night) drawStars(p, W, 54, 24);
  else drawPixelClouds(p, [[44, 20, 18], [122, 14, 14], [198, 24, 20]]);

  // Rolling pixel pine hills
  for (let x = 0; x < W; x += 10) {
    const h = 6 + ((x * 7) % 10);
    p.R(x, 60 - h, 10, h + 4, night ? '#1a3228' : '#4a9848');
    p.R(x + 2, 58 - h, 6, 3, night ? '#244434' : '#62b458');
  }
  // Layered sunlit meadow bands with subtle checkerboard dither
  p.R(0, 62, W, H - 62, night ? '#224232' : '#76c656');
  for (let y = 64; y < H; y += 10) {
    p.R(0, y, W, 4, night ? '#1c382a' : '#64b448');
    dither(p, 0, y + 4, W, 2, night ? '#1c382a' : '#64b448', 1);
  }
  drawBattlePads(
    p,
    night ? '#142a20' : '#428430',
    night ? '#366042' : '#9ee070',
    night ? '#487654' : '#c6f296',
  );
  return c;
}

// ═══════════════════════════════════════════════
// DUELS v2 — battle UI pixel art (Style A, 1 art px per char,
// shown at integer CSS scale with image-rendering: pixelated).
//  pipOn / pipOff   8×8  foe COMPOSURE gem (full / empty socket)
//  moOn / moOff     6×8  Youssef's MOMENTUM cell (full / empty)
//  shard0..2        4×4  composure shards for the BREAK shatter
//  intent.*        12×12 INTENT weight icons:
//    LIGHT feather · HEAVY kettlebell · HEAL heart ·
//    GUARD shield · HEX spark · CHARGE hourglass
// Flat colours only (no gradients), dark-slate outline 'K'.
// ═══════════════════════════════════════════════

const UI_PAL = {
  K: '#181a26', // dark-slate outline (OUT_DARK)
  // composure gem (teal) + socket
  C: '#4cc4d8', c: '#d8fbff', D: '#2a7e98', S: '#3a3e52', s: '#4c5168',
  // momentum cell (gold)
  G: '#f2c23e', g: '#fff0a8', O: '#b8841c', E: '#2e3040', e: '#3c3f54',
  // feather
  W: '#f0ecdc', w: '#b8b0a0',
  // kettlebell
  I: '#5a6074', i: '#9aa2b8', J: '#3a3e50',
  // heart
  R: '#e8505e', r: '#ffd0d6', H: '#a83040',
  // shield
  B: '#3a86d0', b: '#c4e6fc', N: '#24609e',
  // hex spark
  P: '#9a5ad8', p: '#efd8ff', Q: '#64389a',
  // hourglass
  T: '#c8aa76', Y: '#f2c23e', L: '#cfe6f0', t: '#8a6a3a',
};

const UI_ART = {
  pipOn: [
    '...KK...',
    '..KccK..',
    '.KcCCCK.',
    'KcCCCCDK',
    'KCCCCDDK',
    '.KCCDDK.',
    '..KDDK..',
    '...KK...',
  ],
  pipOff: [
    '...KK...',
    '..KssK..',
    '.KsSSSK.',
    'KsSSSSSK',
    'KSSSSSSK',
    '.KSSSSK.',
    '..KSSK..',
    '...KK...',
  ],
  moOn: [
    'KKKKKK',
    'KggGGK',
    'KgGGGK',
    'KGGGGK',
    'KGGGGK',
    'KGGGOK',
    'KOOOOK',
    'KKKKKK',
  ],
  moOff: [
    'KKKKKK',
    'KeeeeK',
    'KeEEEK',
    'KEEEEK',
    'KEEEEK',
    'KEEEEK',
    'KEEEEK',
    'KKKKKK',
  ],
  shard0: ['KK..', 'KcK.', '.KCK', '..KK'],
  shard1: ['.KK.', 'KCcK', '.KDK', '..K.'],
  shard2: ['K...', 'KCK.', 'KCDK', 'KKKK'],
};

const UI_INTENT = {
  LIGHT: [
    '..........KK',
    '........KKWK',
    '.......KWWwK',
    '......KWWwK.',
    '.....KWWwWK.',
    '....KWWwWK..',
    '...KWWwWK...',
    '...KWwWK....',
    '..KWwKK.....',
    '..KwKK......',
    '.KwK........',
    'KK..........',
  ],
  HEAVY: [
    '...KKKKKK...',
    '..KIIIIIIK..',
    '..KIK..KIK..',
    '..KIK..KIK..',
    '.KKKKKKKKKK.',
    'KIIIIIIIIIIK',
    'KIiiIIIIIIJK',
    'KIiIIIIIIIJK',
    'KIIIIIIIIIJK',
    'KIIIIIIIIJJK',
    '.KJJJJJJJJK.',
    '..KKKKKKKK..',
  ],
  HEAL: [
    '............',
    '..KKK..KKK..',
    '.KRRRKKRRRK.',
    'KRrrRRRRRRRK',
    'KRrRRRRRRRHK',
    'KRRRRRRRRRHK',
    '.KRRRRRRRHK.',
    '..KRRRRRHK..',
    '...KRRRHK...',
    '....KRHK....',
    '.....KK.....',
    '............',
  ],
  GUARD: [
    '.KKKKKKKKKK.',
    'KBBBBBNBBBBK',
    'KBbbBBNBBBBK',
    'KBbBBBNBBBBK',
    'KBBBBBNBBBBK',
    'KNNNNNNNNNNK',
    '.KBBBBNBBBK.',
    '.KBBBBNBBBK.',
    '..KBBBNBBK..',
    '...KBBNBK...',
    '....KBNK....',
    '.....KK.....',
  ],
  HEX: [
    '.....K....K.',
    '....KPK..KpK',
    '....KPK...K.',
    '...KPPPK....',
    'KKKPPpPPKKK.',
    'KPPPpppPPPK.',
    'KKKPPpPPKKK.',
    '...KPPQK....',
    '....KPK.....',
    '.K..KQK.....',
    'KpK..K......',
    '.K..........',
  ],
  CHARGE: [
    'KKKKKKKKKKKK',
    'KTTTTTTTTTTK',
    '.KYYYYYYYYK.',
    '..KYYYYYYK..',
    '...KYYYYK...',
    '....KYYK....',
    '....KLYK....',
    '...KLLYLK...',
    '..KLLYYLLK..',
    '.KLYYYYYYLK.',
    'KttttttttttK',
    'KKKKKKKKKKKK',
  ],
};

function drawRows(rows) {
  const [c, ctx] = makeCanvas(rows[0].length, rows.length);
  const p = painter(ctx);
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const col = UI_PAL[row[x]];
      if (col) p.P(x, y, col);
    }
  });
  return c;
}

let uiArt = null;
/**
 * The duel screen's v2 UI art, built once:
 * { pipOn, pipOff, moOn, moOff, shard0, shard1, shard2, intent: { LIGHT, HEAVY, HEAL, GUARD, HEX, CHARGE } }
 * (canvases; the duel turns them into data URLs once and shows them through CSS).
 */
export function makeDuelUiArtHi() {
  if (uiArt) return uiArt;
  const out = { intent: {} };
  for (const [k, rows] of Object.entries(UI_ART)) out[k] = drawRows(rows);
  for (const [k, rows] of Object.entries(UI_INTENT)) out.intent[k] = drawRows(rows);
  uiArt = out;
  return out;
}
/** Raw grids (tests check every row is the same width and uses known colours). */
export const DUEL_UI_ART = { UI_PAL, UI_ART, UI_INTENT };
