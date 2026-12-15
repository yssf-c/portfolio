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
//                 open, the suitcase behind it; d.empty: case opened)
//
// COX_FX is the cave scene's live state (set by js/story/curio/canada.js):
//   lamp   the lamp is burning for a beat (the shutter is open)
//   swing  the rock swings open once, on screen: armed right before the
//          flag is set; the first frame that draws the open door starts
//          it. With reduced motion (t = 0) it is simply open.
// ═══════════════════════════════════════════════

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
 *  Open: the slab stands edge-on at its hinge; behind it, the suitcase. */
function cox_door(g, px, py, t, d) {
  if (!d.open) {
    a(g, '#84684c', px, py, 9, 9, 1, 22); a(g, '#84684c', px, py, 10, 8, 12, 1); a(g, '#84684c', px, py, 22, 9, 1, 22);
    a(g, '#bfa380', px, py, 10, 9, 1, 21);
    a(g, '#5a4c3e', px, py, 10, 12, 1, 2); a(g, '#5a4c3e', px, py, 10, 25, 1, 2); // two hinge pins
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
  // the recess
  a(g, INK, px, py, 9, 8, 14, 1);
  a(g, '#14120f', px, py, 9, 9, 14, 22);
  a(g, '#2a2622', px, py, 9, 27, 14, 4);
  // the suitcase on its dry ledge
  if (d.empty) {
    a(g, INK, px, py, 12, 12, 11, 1); a(g, '#a06a3a', px, py, 12, 13, 11, 5); a(g, '#7a4a26', px, py, 12, 17, 11, 1);
  }
  a(g, INK, px, py, 11, 18, 13, 1); a(g, INK, px, py, 11, 18, 1, 10); a(g, INK, px, py, 23, 18, 1, 10); a(g, INK, px, py, 11, 28, 13, 1);
  a(g, '#7a4a26', px, py, 12, 19, 11, 9);
  a(g, '#5a3418', px, py, 12, 25, 11, 3);
  if (d.empty) a(g, '#3a2414', px, py, 13, 19, 9, 3);
  else {
    a(g, '#946038', px, py, 12, 19, 11, 1);
    a(g, '#3a2414', px, py, 15, 16, 5, 1); a(g, '#3a2414', px, py, 15, 17, 1, 2); a(g, '#3a2414', px, py, 19, 17, 1, 2); // handle
    a(g, '#d6b04a', px, py, 13, 20, 2, 1); a(g, '#d6b04a', px, py, 20, 20, 2, 1); // clasps
    a(g, '#e8e0c8', px, py, 21, 22, 3, 2); a(g, '#c8bca4', px, py, 21, 21, 1, 1); // the tag
  }
  a(g, '#3a2414', px, py, 14, 19, 1, 9); a(g, '#3a2414', px, py, 20, 19, 1, 9); // straps
  // the lamp's light on the rock edge
  a(g, '#c89a50', px, py, 22, 10, 1, 6);
  // the slab: swinging from flat (closed) to edge-on at the hinge
  const sw = Math.max(2, Math.round(13 * (1 - k)) + 2);
  a(g, INK, px, py, 9, 8, sw + 1, 1); a(g, INK, px, py, 9 + sw, 9, 1, 22);
  a(g, '#a68866', px, py, 9, 9, sw, 22);
  a(g, '#bfa380', px, py, 9, 9, 1, 22);
  if (sw > 4) { a(g, '#84684c', px, py, 11, 14, sw - 3, 1); a(g, '#84684c', px, py, 12, 23, sw - 4, 1); }
  a(g, '#5a4c3e', px, py, 9, 12, 1, 2); a(g, '#5a4c3e', px, py, 9, 25, 1, 2);
}

const CANADA_DECALS = { goose_token, goose_bagel, hfx_bollard, cox_lamp, cox_door };
export default CANADA_DECALS;
