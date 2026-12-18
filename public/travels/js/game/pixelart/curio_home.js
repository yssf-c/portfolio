// ═══════════════════════════════════════════════
// CURIO ART · HOME — Ottawa and Toronto marks (js/story/curio/home.js
// places them). Same conventions as curio.js: Style A, fillRect on the
// 2x art grid (one art pixel = half a world pixel), dark-slate outline,
// flat colours, nothing allocated per frame.
//
//   nest        Carry-On's nest on the canal ledge under the plaza
//               (d.stage 1..5 grows it; d.cap = the lens cap is in it)
//   canalShade  the canal running in under the plaza: the overhang's shadow
//   lockgate    a timber lock gate across the canal (d.side 'l' | 'r')
//   reeds       a few cattails on a canal bank
//   benchRose   the compass rose under Atlas's bench, between its legs
//   alarm       the nightstand + digital alarm clock (blinks 9:47 unless d.running)
//   postcard    a postcard pinned to the wall beside the fridge
//   cnTally     Ace's red marker low on a CN Tower railing post
//   aceSix      Ace's driveway tally: a gate of five and one more
// ═══════════════════════════════════════════════

const INK = '#1a1a24';
const p = (g, c, x, y, w = 1, h = 1) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
// art-pixel rect: (ax, ay) in half world pixels from the tile's corner
const a = (g, c, px, py, ax, ay, aw = 1, ah = 1) => p(g, c, px + ax / 2, py + ay / 2, aw / 2, ah / 2);

// ── Carry-On's nest ──────────────────────────────────────────────
const STONE = '#8d8a96', STONE_D = '#6a6775', STONE_HI = '#b3b0bb';
const SHADE = '#20304a', SHADE_2 = '#2a4060';
const STICK = '#7a5232', STICK_D = '#563820', STICK_HI = '#a87a4e';
const LANYARD = '#c8283c';

/** The stone ledge the nest sits on, tucked under the plaza's edge. */
function ledge(g, px, py) {
  a(g, STONE, px, py, 0, 0, 32, 32);
  // courses of dressed stone
  for (let r = 0; r < 4; r++) {
    a(g, STONE_D, px, py, 0, r * 8 + 7, 32, 1);
    const off = r % 2 ? 4 : 12;
    a(g, STONE_D, px, py, off, r * 8, 1, 7); a(g, STONE_D, px, py, off + 16, r * 8, 1, 7);
  }
  a(g, STONE_HI, px, py, 0, 0, 32, 1);
  // the water side: a dark lip where the ledge drops into the canal
  a(g, INK, px, py, 0, 0, 1, 32);
  // the plaza overhang: a band of shadow along the bottom
  a(g, SHADE_2, px, py, 0, 24, 32, 2);
  a(g, SHADE, px, py, 0, 26, 32, 6);
}

/** A filled oval, one art-pixel row at a time (no curves, no allocation). */
function oval(g, c, px, py, cx, cy, rx, ry) {
  for (let dy = -ry; dy <= ry; dy++) {
    const hw = Math.round(rx * Math.sqrt(1 - (dy * dy) / (ry * ry)));
    if (hw > 0) a(g, c, px, py, cx - hw, cy + dy, hw * 2, 1);
  }
}
// where the light catches a stick end on the rim: [dx, dy, length] from the centre
const RIM = [[-9, -4, 4], [-3, -6, 5], [4, -5, 4], [7, -2, 3], [-10, 1, 3], [6, 3, 4], [-6, 4, 5], [1, 5, 3]];

function nest(g, px, py, t, d) {
  ledge(g, px, py);
  const s = d.stage ?? 1;
  if (s < 1) return; // the bare ledge, before anything is built
  const cx = 16, cy = 17;
  if (s === 1) { // a careful ring of sticks
    a(g, STICK_D, px, py, 9, 14, 14, 1); a(g, STICK, px, py, 10, 13, 12, 1);
    a(g, STICK_D, px, py, 8, 20, 15, 1); a(g, STICK_HI, px, py, 10, 19, 11, 1);
    a(g, STICK, px, py, 9, 14, 1, 6); a(g, STICK_HI, px, py, 22, 13, 1, 7);
    a(g, STICK, px, py, 18, 11, 6, 1); a(g, STICK_D, px, py, 6, 17, 5, 1);
    return;
  }
  const rx = s >= 5 ? 11 : s >= 4 ? 10 : 7, ry = s >= 5 ? 7 : s >= 4 ? 6 : 4;
  oval(g, INK, px, py, cx, cy, rx + 1, ry + 1);
  oval(g, STICK, px, py, cx, cy, rx, ry);
  oval(g, STICK_D, px, py, cx, cy + 1, rx - 3, ry - 2); // the hollow
  for (let i = 0; i < RIM.length; i++) {
    const r = RIM[i];
    if (Math.abs(r[0]) > rx || Math.abs(r[1]) > ry) continue;
    a(g, i % 2 ? STICK_HI : '#4a2e18', px, py, cx + r[0], cy + r[1], r[2], 1);
  }
  a(g, STICK_HI, px, py, cx - rx - 2, cy - 1, 4, 1); a(g, STICK, px, py, cx + rx - 1, cy + 1, 4, 1); // loose ends
  if (s >= 3) { // the red lanyard, woven through the rim
    a(g, LANYARD, px, py, cx - rx + 1, cy - 1, 3, 1); a(g, LANYARD, px, py, cx - rx + 3, cy, 3, 1);
    a(g, LANYARD, px, py, cx + 2, cy + ry - 1, 5, 1); a(g, '#f4f4f4', px, py, cx + 7, cy + ry - 2, 2, 2);
  }
  if (s === 4) { a(g, '#e6ddd0', px, py, cx - 5, cy - 1, 10, 3); a(g, '#c9bfb0', px, py, cx - 3, cy + 1, 6, 1); } // down, for lining
  if (s < 5) return;
  // the collection: a ferry token, a bagel gone hard, a bicycle bell, a blue key
  a(g, INK, px, py, 8, 13, 4, 4); a(g, '#d8a838', px, py, 9, 14, 2, 2); a(g, '#f4d878', px, py, 9, 14, 1, 1);
  a(g, INK, px, py, 19, 12, 7, 5); a(g, '#c08a4a', px, py, 20, 13, 5, 3); a(g, '#6a4220', px, py, 22, 14, 1, 1); a(g, '#f0e2b8', px, py, 21, 13, 1, 1); a(g, '#f0e2b8', px, py, 24, 14, 1, 1);
  a(g, INK, px, py, 20, 18, 6, 5); a(g, '#d4dae4', px, py, 21, 18, 4, 4); a(g, '#ffffff', px, py, 21, 18, 1, 1); a(g, '#8a92a0', px, py, 21, 21, 4, 1);
  a(g, INK, px, py, 8, 19, 9, 4); a(g, '#2f62b8', px, py, 9, 20, 3, 2); a(g, '#2f62b8', px, py, 12, 20, 4, 1); a(g, '#6a9ae0', px, py, 9, 20, 1, 1);
  if (d.cap) { // in the middle, the lens cap
    a(g, INK, px, py, 14, 14, 5, 5); a(g, '#2a2a32', px, py, 15, 15, 3, 3); a(g, '#6a6a78', px, py, 15, 15, 1, 1);
  } else { // a small round hollow, polished smooth
    a(g, '#3e2412', px, py, 14, 15, 5, 3); a(g, STICK_HI, px, py, 15, 15, 3, 1);
  }
}

/** The canal tucking in under the plaza: the overhang's shadow on the water. */
function canalShade(g, px, py) {
  a(g, SHADE_2, px, py, 0, 22, 32, 3);
  a(g, SHADE, px, py, 0, 25, 32, 7);
  // a sliver of light where the water meets the dark
  a(g, '#64b8f6', px, py, 6, 21, 6, 1); a(g, '#64b8f6', px, py, 20, 20, 5, 1);
}

/** A timber lock gate across the canal (two leaves meet in the middle). */
function lockgate(g, px, py, t, d) {
  const left = d.side !== 'r';
  // foam pouring through the gap below the gate
  const f = Math.floor(t * 4) % 2;
  a(g, '#eefaff', px, py, 0, 19 + f, 32, 1); a(g, '#a6dcfa', px, py, 0, 21, 32, 1);
  // the beam
  a(g, INK, px, py, 0, 11, 32, 9);
  a(g, '#6a4a2a', px, py, 0, 12, 32, 7);
  a(g, '#8c643a', px, py, 0, 12, 32, 2);
  for (let i = 4; i < 32; i += 7) a(g, '#4e341c', px, py, i, 14, 1, 5);
  // the balance arm reaching onto the bank, and the walkway rail
  a(g, INK, px, py, left ? 0 : 26, 9, 6, 2);
  a(g, '#e8e2d2', px, py, 0, 10, 32, 1);
}

/** A few cattails leaning off a canal bank (d.side: which edge the water is on). */
function reeds(g, px, py, t, d) {
  const sway = t && Math.sin(t * 1.1 + (d.x || 0)) > 0.6 ? 1 : 0;
  const base = d.side === 'r' ? 19 : 3;
  a(g, '#2e5e2a', px, py, base - 1, 27, 12, 3);
  for (let i = 0; i < 4; i++) {
    const x = base + i * 3, h = 10 + ((i * 7) % 5), s = i % 2 ? sway : 0;
    a(g, '#2e5e2a', px, py, x + s, 29 - h, 2, h);
    a(g, '#6ab04e', px, py, x + s, 29 - h, 1, h);
    if (i !== 2) { a(g, INK, px, py, x - 1 + s, 29 - h - 6, 4, 7); a(g, '#7a4a28', px, py, x + s, 29 - h - 5, 2, 5); }
  }
}

/** The compass rose under Atlas's bench: small, scratched into the paving between the legs. */
function benchRose(g, px, py) {
  const c = '#5e5a6a', hi = '#d6d2de';
  a(g, c, px, py, 15, 22, 2, 9); a(g, c, px, py, 11, 26, 10, 2); a(g, c, px, py, 14, 25, 4, 4);
  a(g, hi, px, py, 15, 23, 2, 1); a(g, hi, px, py, 15, 26, 1, 1); // the A, a scratch of light
  // YOW 06·96, too small to read standing up
  for (let i = 0; i < 4; i++) a(g, c, px, py, 20 + i * 2, 29, 1, 1);
}

// ── Home ─────────────────────────────────────────────────────────
// tiny 3x5 red digits for the alarm clock (bit rows, top to bottom)
const DIGITS = {
  0: [7, 5, 5, 5, 7], 1: [2, 6, 2, 2, 7], 2: [7, 1, 7, 4, 7], 4: [5, 5, 7, 1, 1],
  6: [7, 4, 7, 5, 7], 7: [7, 1, 1, 2, 2], 9: [7, 5, 7, 1, 7],
};
function digit(g, px, py, ax, ay, n, c) {
  const rows = DIGITS[n];
  for (let r = 0; r < 5; r++) for (let k = 0; k < 3; k++) if (rows[r] & (4 >> k)) a(g, c, px, py, ax + k, ay + r, 1, 1);
}

/** The nightstand by the bed, and the alarm clock on it. */
function alarm(g, px, py, t, d) {
  // the stand
  a(g, INK, px, py, 5, 12, 22, 19);
  a(g, '#9a6a3e', px, py, 6, 13, 20, 17);
  a(g, '#b88452', px, py, 6, 13, 20, 3);
  a(g, '#7a5030', px, py, 6, 21, 20, 1);
  a(g, '#e0c070', px, py, 15, 24, 2, 2); // drawer knob
  a(g, INK, px, py, 6, 30, 2, 2); a(g, INK, px, py, 24, 30, 2, 2); // feet
  // the clock
  a(g, INK, px, py, 8, 3, 16, 11);
  a(g, '#2e2e3a', px, py, 9, 4, 14, 9);
  a(g, '#14141c', px, py, 10, 5, 12, 7);
  const on = d.running || t === 0 || Math.floor(t * 1.7) % 2 === 0;
  const red = '#ff4a3c';
  if (d.running) { // the right time again, the colon ticking
    digit(g, px, py, 10, 6, 7, red); digit(g, px, py, 15, 6, 0, red); digit(g, px, py, 19, 6, 2, red);
    if (Math.floor(t) % 2 === 0) { a(g, red, px, py, 14, 7, 1, 1); a(g, red, px, py, 14, 9, 1, 1); }
  } else if (on) { // 9:47, blinking
    digit(g, px, py, 10, 6, 9, red);
    a(g, red, px, py, 14, 7, 1, 1); a(g, red, px, py, 14, 9, 1, 1);
    digit(g, px, py, 15, 6, 4, red); digit(g, px, py, 19, 6, 7, red);
  }
  a(g, '#55556a', px, py, 9, 13, 2, 1); a(g, '#55556a', px, py, 21, 13, 2, 1);
}

/** A postcard pinned to the wall beside the fridge (a lake, a little tilted). */
function postcard(g, px, py) {
  const x = 7, y = 8;
  a(g, INK, px, py, x, y, 16, 12);
  a(g, '#f4efe2', px, py, x + 1, y + 1, 14, 10);
  a(g, '#5a8fd0', px, py, x + 2, y + 5, 12, 4); // the lake
  a(g, '#8fb8e8', px, py, x + 2, y + 5, 12, 1);
  a(g, '#e8f0f6', px, py, x + 3, y + 2, 3, 3); a(g, '#c8d4de', px, py, x + 8, y + 3, 4, 2); // the Alps
  a(g, '#c8283c', px, py, x + 7, y - 1, 2, 2); // the pin
  a(g, INK, px, py, x + 1, y + 12, 14, 1); // a little shadow under it
}

// ── Toronto ──────────────────────────────────────────────────────
/** Red marker at the foot of a railing post (drawn at the tile's top edge). */
function cnTally(g, px, py) {
  const red = '#c8283c';
  // ACE
  a(g, red, px, py, 6, 1, 3, 1); a(g, red, px, py, 6, 2, 1, 2); a(g, red, px, py, 8, 2, 1, 2); a(g, red, px, py, 7, 2, 1, 1);
  a(g, red, px, py, 10, 1, 3, 1); a(g, red, px, py, 10, 2, 1, 2); a(g, red, px, py, 10, 4, 3, 1);
  a(g, red, px, py, 14, 1, 3, 1); a(g, red, px, py, 14, 2, 1, 2); a(g, red, px, py, 14, 4, 3, 1); a(g, red, px, py, 15, 2, 1, 1);
  // two strokes and a smaller third
  a(g, red, px, py, 19, 0, 1, 6); a(g, red, px, py, 21, 0, 1, 6); a(g, red, px, py, 23, 2, 1, 4);
  // WAITED FOR YOU, too small to read from here
  for (let i = 0; i < 9; i++) a(g, red, px, py, 7 + i * 2, 7, 1, 1);
}

/** Ace's driveway tally: a gate of five and one more stroke. */
function aceSix(g, px, py) {
  const red = '#c8283c';
  for (let i = 0; i < 4; i++) a(g, red, px, py, 8 + i * 3, 12, 1, 9);
  for (let i = 0; i < 12; i++) a(g, red, px, py, 7 + i, 19 - Math.floor(i * 0.6), 1, 1);
  a(g, red, px, py, 23, 12, 1, 9);
}

export default { nest, canalShade, lockgate, reeds, benchRose, alarm, postcard, cnTally, aceSix };
