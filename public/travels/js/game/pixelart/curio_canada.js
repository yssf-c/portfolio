// ═══════════════════════════════════════════════
// CURIO ART · CANADA — the small things the Canadian secrets leave in
// the world (js/story/curio/canada.js places them). Same conventions as
// curio.js: Style A, fillRect on the 2x art grid (one art pixel = half a
// world pixel), dark-slate outline, flat colours, no gradients.
//
//   goose_token   a brass ferry token at Carry-On's feet (Vancouver)
//   goose_bagel   one sesame bagel at her feet (Montréal)
//   hfx_bollard   a timber mooring bollard in the harbour, a salt-worn
//                 compass rose scratched into its face (Halifax)
//   cox_lamp      an old ship's lamp on a rock shelf (d.lit: burning)
//   cox_door      the back wall of the Cox Bay sea cave (d.open: swung
//                 open, a passage you can walk into)
//   cox_nook      the dry ledge at the end of that passage, the suitcase
//                 on it (d.empty: opened)
//   cox_wall      the cave's back wall seen from inside (rock face)
//   cox_shade     the chamber floor in the cliff's shadow (d.l / d.r / d.t:
//                 which walls throw it)
//   cox_mouth     the cave mouth: an arch in the cliff face and the dark
//                 inside (d.lit: lamplight on the floor once it burns)
//   cox_roof      (air) the rock over the chamber, the same rock as the
//                 headland around it, drawn over Youssef; it lifts as he
//                 walks in under it (d.lift = { x0, x1, y }: the chamber
//                 columns and the mouth row; reads the view's px / py).
//                 d.edge: the overhang, its lip over the cliff face
//
// COX_FX is the cave scene's live state (set by js/story/curio/canada.js):
//   lamp   the lamp is burning for a beat (the shutter is open)
//   swing  the rock swings open once, on screen: armed right before the
//          flag is set; the first frame that draws the open door starts
//          it. With reduced motion (t = 0) it is simply open.
// ═══════════════════════════════════════════════

import { G } from '../tiles.js';
import { drawGroundHi } from './tiles.js';

const INK = '#1a1a24';
const p = (g, c, x, y, w = 1, h = 1) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
// art-pixel rect: (ax, ay) in half world pixels from the tile's corner
const a = (g, c, px, py, ax, ay, aw = 1, ah = 1) => p(g, c, px + ax / 2, py + ay / 2, aw / 2, ah / 2);

export const COX_FX = { lamp: false, swing: false, at: -1 };
const SWING_S = 1.4;

/** A rare two-frame sparkle (white, then brass) at art (x, y). */
function sparkle(g, px, py, t, x, y, seed) {
  const ph = (t + seed) % 4.6;
  if (ph > 0.3) return;
  const c = ph < 0.15 ? '#ffffff' : '#f2d27a';
  a(g, c, px, py, x, y - 2, 1, 5); a(g, c, px, py, x - 2, y, 5, 1);
}

/** A brass ferry token lying by Carry-On's feet (clear of her sprite). */
function goose_token(g, px, py, t) {
  a(g, INK, px, py, 25, 25, 4, 1); a(g, INK, px, py, 25, 30, 4, 1);
  a(g, INK, px, py, 24, 26, 1, 4); a(g, INK, px, py, 29, 26, 1, 4);
  a(g, '#c9a03c', px, py, 25, 26, 4, 4);
  a(g, '#f2d27a', px, py, 25, 26, 2, 1);
  a(g, '#8a6a24', px, py, 26, 28, 2, 1);   // the stamped ferry
  a(g, '#a07e2c', px, py, 25, 29, 4, 1);
  sparkle(g, px, py, t, 27, 24, 1.7);
}

/** One sesame bagel, whole, by her feet. */
function goose_bagel(g, px, py, t) {
  a(g, INK, px, py, 22, 23, 7, 1); a(g, INK, px, py, 22, 29, 7, 1);
  a(g, INK, px, py, 21, 24, 1, 5); a(g, INK, px, py, 29, 24, 1, 5);
  a(g, '#d9a45a', px, py, 22, 24, 7, 5);
  a(g, '#efc27a', px, py, 22, 24, 5, 1);
  a(g, '#a8742e', px, py, 22, 28, 7, 1);
  a(g, '#5e3e1c', px, py, 24, 26, 3, 1);   // the hole
  // sesame
  a(g, '#f6ecd0', px, py, 23, 25, 1, 1); a(g, '#f6ecd0', px, py, 26, 24, 1, 1);
  a(g, '#f6ecd0', px, py, 28, 26, 1, 1); a(g, '#f6ecd0', px, py, 24, 27, 1, 1);
  a(g, '#f6ecd0', px, py, 27, 27, 1, 1);
  void t;
}

/** A timber mooring bollard standing in the harbour, rope-worn, salted,
 *  with a small compass rose (an A in the north arm) scratched in. */
function hfx_bollard(g, px, py, t) {
  // ripples at the waterline (step every 0.8 s; still with reduced motion)
  const k = Math.floor(t / 0.8) % 2;
  a(g, '#cfe6f4', px, py, 4 + k, 29, 4, 1); a(g, '#cfe6f4', px, py, 24 - k, 29, 4, 1);
  // the pile
  a(g, INK, px, py, 9, 6, 14, 1); a(g, INK, px, py, 8, 7, 1, 22); a(g, INK, px, py, 23, 7, 1, 22);
  a(g, INK, px, py, 9, 29, 14, 1);
  a(g, '#6b4a2e', px, py, 9, 7, 14, 22);
  a(g, '#8a6440', px, py, 9, 7, 14, 3);    // the flat top, worn pale by rope
  a(g, '#a88458', px, py, 10, 7, 8, 1);
  a(g, '#56391f', px, py, 20, 10, 3, 19);  // shaded side
  a(g, '#3e2a18', px, py, 9, 25, 14, 4);   // wet, below the tide line
  // a rope groove and its salt
  a(g, '#56391f', px, py, 9, 12, 14, 1);
  a(g, '#e8e4d8', px, py, 11, 11, 1, 1); a(g, '#e8e4d8', px, py, 16, 11, 2, 1); a(g, '#e8e4d8', px, py, 21, 13, 1, 1);
  // the rose, scratched light into the face and half worn away
  const s = '#cdbf9c', w = '#9c8662';
  a(g, s, px, py, 14, 14, 1, 9); a(g, s, px, py, 10, 18, 9, 1);
  a(g, s, px, py, 13, 17, 3, 3);
  a(g, w, px, py, 14, 18, 1, 1);
  a(g, w, px, py, 11, 18, 2, 1); a(g, w, px, py, 14, 21, 1, 2); // the worn arms
  a(g, s, px, py, 13, 15, 1, 1); a(g, s, px, py, 15, 15, 1, 1); // the A
  // salt crust
  a(g, '#e8e4d8', px, py, 18, 22, 1, 1); a(g, '#e8e4d8', px, py, 11, 23, 1, 1); a(g, '#e8e4d8', px, py, 19, 16, 1, 1);
}

/** The old lamp on its shelf of rock, high on the wall so it reads over
 *  Youssef's head. Unlit: salted glass. Lit: a low flame that flickers
 *  between three heights. */
function cox_lamp(g, px, py, t, d) {
  // the shelf
  a(g, INK, px, py, 4, 20, 24, 1);
  a(g, '#bfa380', px, py, 4, 21, 24, 1);
  a(g, '#84684c', px, py, 4, 22, 24, 2);
  a(g, '#685038', px, py, 5, 24, 22, 1);
  // ring handle and cap
  a(g, INK, px, py, 14, 0, 4, 1); a(g, INK, px, py, 13, 1, 1, 2); a(g, INK, px, py, 18, 1, 1, 2);
  a(g, INK, px, py, 10, 3, 12, 1); a(g, '#8a6a2c', px, py, 11, 4, 10, 2); a(g, '#b08a3c', px, py, 11, 4, 6, 1);
  // frame and glass
  a(g, INK, px, py, 10, 6, 1, 14); a(g, INK, px, py, 21, 6, 1, 14);
  a(g, '#8a6a2c', px, py, 11, 6, 10, 1); a(g, '#8a6a2c', px, py, 11, 18, 10, 2);
  a(g, '#6e5422', px, py, 15, 7, 2, 11); // the middle bar
  const lit = !!d.lit || COX_FX.lamp;
  if (lit) {
    a(g, '#f6d27a', px, py, 11, 7, 4, 11); a(g, '#f6d27a', px, py, 17, 7, 4, 11);
    const f = Math.floor(t * 6) % 3;
    a(g, '#ffffff', px, py, 12, 12 - f, 2, 4 + f); a(g, '#ffffff', px, py, 18, 12 - f, 2, 4 + f);
    a(g, '#e89a3a', px, py, 12, 16, 2, 1); a(g, '#e89a3a', px, py, 18, 16, 2, 1);
    // warm light caught on the shelf (flat pixels)
    a(g, '#e0b860', px, py, 6, 21, 4, 1); a(g, '#e0b860', px, py, 22, 21, 4, 1);
  } else {
    a(g, '#7f8a86', px, py, 11, 7, 4, 11); a(g, '#7f8a86', px, py, 17, 7, 4, 11);
    a(g, '#d8ddd4', px, py, 11, 8, 1, 1); a(g, '#d8ddd4', px, py, 13, 14, 1, 1); a(g, '#d8ddd4', px, py, 18, 9, 1, 1); a(g, '#d8ddd4', px, py, 20, 15, 1, 1);
    a(g, '#a9b2ac', px, py, 12, 8, 1, 3); a(g, '#a9b2ac', px, py, 18, 11, 1, 2);
  }
  // the shutter lever
  a(g, INK, px, py, 22, 10, 4, 1); a(g, '#3a3a44', px, py, 22, 11, 4, 1);
  a(g, INK, px, py, 26, 9, 2, 3); a(g, '#c8283c', px, py, 26, 10, 2, 1);
}

/** The back wall. Closed: rock, with a seam you only see if you look.
 *  Open: the slab stands edge-on at its hinge, and a short passage runs
 *  back into the rock (walkable; the suitcase is at its end, cox_nook). */
function cox_door(g, px, py, t, d) {
  if (!d.open) {
    a(g, '#84684c', px, py, 9, 9, 1, 22); a(g, '#84684c', px, py, 10, 8, 12, 1); a(g, '#84684c', px, py, 22, 9, 1, 22);
    a(g, '#7a6a58', px, py, 10, 9, 1, 21);
    a(g, '#2e2620', px, py, 10, 12, 1, 2); a(g, '#2e2620', px, py, 10, 25, 1, 2); // two hinge pins
    return;
  }
  let k = 1;
  if (COX_FX.swing) {
    if (t === 0) { COX_FX.swing = false; COX_FX.at = -1; }
    else {
      if (COX_FX.at < 0) COX_FX.at = t;
      k = Math.min(1, Math.max(0, (t - COX_FX.at) / SWING_S));
      k = 1 - (1 - k) * (1 - k); // eases to a stop
      if (k >= 1) { COX_FX.swing = false; COX_FX.at = -1; }
    }
  }
  // the passage floor: dry, swept by nobody for years
  a(g, '#2a2622', px, py, 6, 0, 20, 32);
  a(g, '#36312c', px, py, 8, 4, 16, 28);
  a(g, '#433d36', px, py, 10, 14, 8, 5); a(g, '#4e4740', px, py, 10, 14, 8, 1);
  a(g, '#433d36', px, py, 15, 24, 8, 5); a(g, '#4e4740', px, py, 15, 24, 8, 1);
  a(g, '#1e1b18', px, py, 6, 0, 2, 32); a(g, '#1e1b18', px, py, 24, 0, 2, 32);
  // the rock cheeks either side
  a(g, '#5a4c3e', px, py, 0, 0, 6, 32); a(g, '#5a4c3e', px, py, 26, 0, 6, 32);
  a(g, '#6e5e4c', px, py, 1, 0, 1, 32); a(g, '#6e5e4c', px, py, 27, 0, 1, 32);
  a(g, INK, px, py, 5, 0, 1, 32); a(g, INK, px, py, 26, 0, 1, 32);
  // the lamp's light caught on the right-hand edge
  a(g, '#c89a50', px, py, 25, 6, 1, 8);
  // the slab: swinging from flat (closed) to edge-on against the left cheek
  const sw = Math.max(3, Math.round(17 * (1 - k)) + 3);
  a(g, INK, px, py, 5, 6, sw + 1, 1); a(g, INK, px, py, 5 + sw, 7, 1, 24); a(g, INK, px, py, 5, 31, sw + 1, 1);
  a(g, '#8a7660', px, py, 5, 7, sw, 24);
  a(g, '#a68866', px, py, 5, 7, 1, 24);
  if (sw > 5) { a(g, '#6e5e4c', px, py, 7, 12, sw - 3, 1); a(g, '#6e5e4c', px, py, 8, 22, sw - 4, 1); }
  a(g, '#2e2620', px, py, 5, 10, 1, 2); a(g, '#2e2620', px, py, 5, 25, 1, 2);
}

/** The end of the passage: a dry ledge in the rock, and the suitcase on
 *  it, high enough on the tile to read over Youssef's head. */
function cox_nook(g, px, py, t, d) {
  // the back of the niche, and its ledge
  a(g, '#3a322a', px, py, 4, 0, 24, 32);
  a(g, '#2a2420', px, py, 4, 0, 24, 4);
  a(g, '#4a4036', px, py, 6, 4, 1, 20); a(g, '#4a4036', px, py, 25, 6, 1, 18);
  a(g, INK, px, py, 4, 22, 24, 1);
  a(g, '#6e5e4c', px, py, 4, 23, 24, 2);   // the dry ledge
  a(g, '#2a2622', px, py, 6, 25, 20, 7);   // the passage floor running in under it
  a(g, '#5a4c3e', px, py, 0, 0, 4, 32); a(g, '#5a4c3e', px, py, 28, 0, 4, 32);
  a(g, INK, px, py, 4, 0, 1, 32); a(g, INK, px, py, 27, 0, 1, 32);
  // the suitcase, standing on the ledge
  const cx = 9, cy = 9;
  if (d.empty) {                           // the lid, propped open against the rock
    a(g, INK, px, py, cx + 1, cy - 4, 12, 1); a(g, '#a06a3a', px, py, cx + 1, cy - 3, 12, 4); a(g, '#7a4a26', px, py, cx + 1, cy + 1, 12, 1);
  }
  a(g, INK, px, py, cx, cy + 2, 14, 1); a(g, INK, px, py, cx, cy + 2, 1, 12); a(g, INK, px, py, cx + 13, cy + 2, 1, 12); a(g, INK, px, py, cx, cy + 13, 14, 1);
  a(g, '#7a4a26', px, py, cx + 1, cy + 3, 12, 10);
  a(g, '#5a3418', px, py, cx + 1, cy + 10, 12, 3);
  if (d.empty) a(g, '#2a1a0e', px, py, cx + 2, cy + 3, 10, 4);
  else {
    a(g, '#946038', px, py, cx + 1, cy + 3, 12, 1);
    a(g, '#3a2414', px, py, cx + 4, cy, 6, 1); a(g, '#3a2414', px, py, cx + 4, cy + 1, 1, 2); a(g, '#3a2414', px, py, cx + 9, cy + 1, 1, 2); // handle
    a(g, '#d6b04a', px, py, cx + 2, cy + 4, 2, 1); a(g, '#d6b04a', px, py, cx + 10, cy + 4, 2, 1); // clasps
    a(g, '#e8e0c8', px, py, cx + 11, cy + 6, 3, 2); a(g, '#c8bca4', px, py, cx + 11, cy + 5, 1, 1); // the tag
    sparkle(g, px, py, t, cx + 3, cy + 4, 2.9);
  }
  a(g, '#3a2414', px, py, cx + 3, cy + 3, 1, 10); a(g, '#3a2414', px, py, cx + 10, cy + 3, 1, 10); // straps
  a(g, '#c89a50', px, py, cx + 13, cy + 4, 1, 5);  // lamplight on its edge
}

/** The back wall from inside: dark rock in vertical runs, wet at the foot. */
function cox_wall(g, px, py) {
  a(g, '#4a3e32', px, py, 0, 0, 32, 32);
  for (let x = 1; x < 32; x += 6) {
    a(g, '#3a3028', px, py, x, 2, 2, 26);
    a(g, '#5e4f40', px, py, x - 1, 4, 1, 22);
  }
  a(g, '#3a3028', px, py, 0, 13, 12, 1); a(g, '#3a3028', px, py, 18, 19, 14, 1);
  a(g, '#2a221c', px, py, 0, 28, 32, 4);   // the foot of the wall
  a(g, '#5c6a6a', px, py, 3, 29, 2, 1); a(g, '#5c6a6a', px, py, 21, 30, 3, 1); // a little seep
}

/** The chamber floor in shadow (flat, stepped; no gradient). */
function cox_shade(g, px, py, t, d) {
  g.fillStyle = 'rgba(12,10,8,0.42)'; g.fillRect(px, py, 16, 16);
  if (d.t) { a(g, 'rgba(12,10,8,0.45)', px, py, 0, 0, 32, 6); a(g, 'rgba(12,10,8,0.3)', px, py, 0, 6, 32, 4); }
  if (d.l) { a(g, 'rgba(12,10,8,0.45)', px, py, 0, 0, 5, 32); a(g, 'rgba(12,10,8,0.3)', px, py, 5, 0, 3, 32); }
  if (d.r) { a(g, 'rgba(12,10,8,0.45)', px, py, 27, 0, 5, 32); a(g, 'rgba(12,10,8,0.3)', px, py, 24, 0, 3, 32); }
}

// cliff-face palette (js/game/pixelart/tiles.js G.CLIFF)
const CL = { base: '#a68262', groove: '#846448', rib: '#be9a78', grass: '#78b652', grassHi: '#94cf6a', tuft: '#529038', shadow: '#5c4430' };

/** The mouth: an arch in the cliff face, the grass rim running over it,
 *  and the dark inside (d.lit: lamplight on the floor once it burns). */
function cox_mouth(g, px, py, t, d) {
  // the dark, deepest at the back
  a(g, '#16130f', px, py, 5, 4, 22, 28);
  a(g, '#1e1a16', px, py, 6, 14, 20, 18);
  a(g, '#28241f', px, py, 7, 22, 18, 10);
  a(g, '#332e28', px, py, 8, 28, 16, 4);
  if (d.lit) { a(g, '#6a4c24', px, py, 13, 10, 6, 2); a(g, '#4e3a20', px, py, 12, 16, 8, 2); a(g, '#3e301e', px, py, 11, 23, 10, 2); }
  // the jambs, ragged where the sea cut them
  a(g, CL.base, px, py, 0, 0, 5, 32); a(g, CL.base, px, py, 27, 0, 5, 32);
  a(g, CL.base, px, py, 5, 12, 1, 9); a(g, CL.base, px, py, 26, 16, 1, 8);
  a(g, CL.groove, px, py, 2, 6, 2, 26); a(g, CL.groove, px, py, 28, 6, 2, 26);
  a(g, CL.rib, px, py, 1, 7, 1, 25); a(g, CL.rib, px, py, 27, 7, 1, 25);
  // the grass rim over the arch, and the arch itself, stepped
  a(g, CL.grass, px, py, 0, 0, 32, 3); a(g, CL.grassHi, px, py, 0, 0, 32, 1);
  for (let x = 1; x < 31; x += 5) a(g, CL.tuft, px, py, x, 3, 3, 1);
  a(g, CL.base, px, py, 0, 3, 32, 3); a(g, CL.rib, px, py, 0, 4, 32, 1);
  a(g, CL.base, px, py, 5, 6, 5, 2); a(g, CL.base, px, py, 22, 6, 5, 2);
  a(g, CL.base, px, py, 5, 8, 2, 3); a(g, CL.base, px, py, 25, 8, 2, 3);
  a(g, INK, px, py, 10, 6, 12, 1);
  a(g, INK, px, py, 7, 8, 3, 1); a(g, INK, px, py, 22, 8, 3, 1);
  a(g, INK, px, py, 6, 11, 1, 1); a(g, INK, px, py, 6, 12, 1, 9); a(g, INK, px, py, 25, 11, 1, 5); a(g, INK, px, py, 26, 16, 1, 8);
  a(g, '#4c3826', px, py, 7, 9, 1, 12); a(g, '#4c3826', px, py, 24, 9, 1, 14);
  // a few stones at the threshold
  a(g, '#5c5650', px, py, 6, 29, 3, 2); a(g, '#6e675e', px, py, 6, 29, 1, 1);
  a(g, '#5c5650', px, py, 22, 30, 4, 2); a(g, '#6e675e', px, py, 22, 30, 1, 1);
}

// The roof over the chamber: the headland's own rock (the same tile art,
// same seed as the MOUNTAIN tiles around it), cached once per tile.
const roofTiles = new Map();
function roofTile(x, y) {
  const key = y * 4096 + x;
  let c = roofTiles.get(key);
  if (c === undefined) {
    c = null;
    if (typeof document !== 'undefined') {
      c = document.createElement('canvas');
      c.width = 32; c.height = 32;
      const cx = c.getContext('2d');
      cx.imageSmoothingEnabled = false;
      drawGroundHi(cx, G.MOUNTAIN, 0, 0, (x * 73856093) ^ (y * 19349663), 0);
    }
    roofTiles.set(key, c);
  }
  return c;
}
/** 0 = Youssef is outside, 1 = under the roof; eased by his own walk in. */
export function roofLift(v, L) {
  if (!v || !L) return 0;
  const cx = (v.px + 8) / 16;
  if (cx < L.x0 || cx >= L.x1 + 1) return 0;
  return Math.max(0, Math.min(1, (L.y * 16 - v.py) / 16));
}
function cox_roof(g, px, py, t, d, v) {
  const k = roofLift(v, d.lift);
  const alpha = Math.ceil((1 - k) * 4) / 4;    // four even steps, like a figure fading
  if (alpha <= 0) return;
  if (alpha < 1) g.globalAlpha = alpha;
  const c = roofTile(px / 16, py / 16);
  if (c) g.drawImage(c, px, py, 16, 16);
  else { g.fillStyle = '#a68866'; g.fillRect(px, py, 16, 16); }
  if (d.edge) {
    // the overhang: the rock's lip over the cliff face, a shadow under it
    a(g, '#bfa380', px, py, 0, 27, 32, 1);
    a(g, '#84684c', px, py, 0, 28, 32, 2);
    a(g, INK, px, py, 0, 30, 32, 1);
    a(g, '#3e2e20', px, py, 0, 31, 32, 1);
  }
  if (alpha < 1) g.globalAlpha = 1;
}

const CANADA_DECALS = { goose_token, goose_bagel, hfx_bollard, cox_lamp, cox_door, cox_nook, cox_wall, cox_shade, cox_mouth, cox_roof };
export default CANADA_DECALS;
