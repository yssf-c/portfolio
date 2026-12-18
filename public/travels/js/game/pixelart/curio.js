// ═══════════════════════════════════════════════
// CURIO ART — the small marks the curiosity mysteries leave in the
// world (js/ui/curiodecor.js draws them; js/story/curio/* places them).
// Style A: drawn with fillRect on the 2x art grid (one art pixel = half
// a world pixel), dark-slate outline, no smoothing, no gradients.
//
//   DECAL_ART[kind](g, px, py, t, d, v)   px, py = the tile's top-left in
//                                      world pixels; d = the decal row;
//                                      v = the renderer's view (v.px / v.py:
//                                      where Youssef is drawn)
// Add a kind here and use it from any curio part's decals[] (or a
// chapter module's: story.decals reads every registered module).
// ═══════════════════════════════════════════════
import home from './curio_home.js';
import canada from './curio_canada.js';
import europe from './curio_europe.js';
import south from './curio_south.js';

const INK = '#1a1a24';
const p = (g, c, x, y, w = 1, h = 1) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
// art-pixel rect: (ax, ay) in half world pixels from the tile's corner
const a = (g, c, px, py, ax, ay, aw = 1, ah = 1) => p(g, c, px + ax / 2, py + ay / 2, aw / 2, ah / 2);

/** A four-point compass rose scratched into stone, an A in the north arm. */
function rose(g, px, py, t, d) {
  const c = d.color || '#6b6578';
  const hi = '#b9b2c6';
  // the star (centre 16,16 on the 32-art-px tile)
  a(g, c, px, py, 15, 7, 2, 18); a(g, c, px, py, 7, 15, 18, 2);
  a(g, c, px, py, 13, 13, 6, 6);
  a(g, hi, px, py, 15, 15, 1, 1);
  // tiny A in the north arm
  a(g, hi, px, py, 15, 9, 2, 1); a(g, hi, px, py, 14, 10, 1, 2); a(g, hi, px, py, 17, 10, 1, 2);
  if (d.second) { // the S rose beside it (Barcelona)
    a(g, c, px, py, 25, 11, 1, 10); a(g, c, px, py, 21, 15, 9, 1);
    a(g, hi, px, py, 24, 12, 2, 1); a(g, hi, px, py, 24, 14, 2, 1);
  }
}

/** Red marker tally strokes (Tower Ace), grouped in fives. */
function tally(g, px, py, t, d) {
  const n = Math.max(1, Math.min(5, d.count || 1));
  const red = '#c8283c';
  for (let i = 0; i < Math.min(4, n); i++) a(g, red, px, py, 9 + i * 4, 10, 1, 10);
  if (n >= 5) for (let i = 0; i < 15; i++) a(g, red, px, py, 8 + i, 18 - Math.floor(i * 0.5), 1, 1);
  // "ACE" as three tiny blocks above
  a(g, red, px, py, 9, 6, 3, 2); a(g, red, px, py, 14, 6, 3, 2); a(g, red, px, py, 19, 6, 3, 2);
}

/** A round wall clock. Stopped at 9:47 unless d.running (then it moves). */
function clock(g, px, py, t, d) {
  a(g, INK, px, py, 9, 7, 14, 1); a(g, INK, px, py, 9, 24, 14, 1);
  a(g, INK, px, py, 7, 9, 1, 14); a(g, INK, px, py, 24, 9, 1, 14);
  a(g, INK, px, py, 8, 8, 1, 1); a(g, INK, px, py, 23, 8, 1, 1); a(g, INK, px, py, 8, 23, 1, 1); a(g, INK, px, py, 23, 23, 1, 1);
  a(g, '#f4efe2', px, py, 8, 9, 16, 14); a(g, '#f4efe2', px, py, 9, 8, 14, 16);
  // 12, 3, 6, 9 ticks
  a(g, INK, px, py, 15, 9, 2, 1); a(g, INK, px, py, 22, 15, 1, 2); a(g, INK, px, py, 15, 22, 2, 1); a(g, INK, px, py, 9, 15, 1, 2);
  // hands: hour hand toward 10 (9:47), minute toward 47 (~9:24 on the dial)
  const minute = d.running ? (t * 0.5) % (Math.PI * 2) : (47 / 60) * Math.PI * 2;
  const hour = d.running ? minute / 12 + 5.1 : ((9 + 47 / 60) / 12) * Math.PI * 2;
  hand(g, px, py, hour, 4, INK);
  hand(g, px, py, minute, 6, '#3a3a52');
  a(g, '#c8283c', px, py, 15, 15, 2, 2);
}
function hand(g, px, py, ang, len, c) {
  for (let i = 1; i <= len; i++) {
    const x = Math.round(16 + Math.sin(ang) * i), y = Math.round(16 - Math.cos(ang) * i);
    a(g, c, px, py, x - 1, y - 1, 2, 2);
  }
}

/** A single grey-white goose feather on the floor. */
function feather(g, px, py, t) {
  const sway = Math.sin(t * 1.3) > 0.95 ? 1 : 0;
  for (let i = 0; i < 10; i++) a(g, i < 2 ? '#7a7484' : '#e8e4ee', px, py, 10 + i + sway, 20 - i, 2, 2);
  a(g, '#a9a3b4', px, py, 13, 18, 6, 1);
}

/** A boarding pass lying flat on a table top (Ace's, Paris, not torn):
 *  cream card, a red airline band, the stub's perforation. d.ay: how far
 *  down the tile the table top sits (art px, default 6). */
function boarding_pass(g, px, py, t, d) {
  const y = d.ay ?? 6;
  a(g, 'rgba(40,24,16,0.35)', px, py, 8, y + 2, 18, 9);   // its shadow on the wood
  a(g, INK, px, py, 7, y, 18, 1); a(g, INK, px, py, 7, y + 9, 18, 1);
  a(g, INK, px, py, 6, y + 1, 1, 8); a(g, INK, px, py, 25, y + 1, 1, 8);
  a(g, '#f6eccc', px, py, 7, y + 1, 18, 8);
  a(g, '#c8283c', px, py, 7, y + 1, 18, 2);                // the airline band
  a(g, '#6a6478', px, py, 9, y + 4, 6, 1); a(g, '#6a6478', px, py, 9, y + 6, 4, 1);   // PARIS, a seat
  a(g, '#b8ae94', px, py, 19, y + 3, 1, 6);                // the stub's perforation, unbroken
  a(g, '#3a3a52', px, py, 21, y + 4, 2, 3);                // the barcode
  a(g, '#fffaf0', px, py, 8, y + 3, 1, 1);
  void t;
}

/** A faint glint on something worth a second look (rare, slow). */
function glint(g, px, py, t, d) {
  const phase = (t + (d.x * 7 + d.y * 13) % 11) % 5.5;
  if (phase > 0.35) return;
  const c = phase < 0.12 || phase > 0.24 ? '#ffffff' : '#f2c23e';
  a(g, c, px, py, 15, 9, 1, 7); a(g, c, px, py, 12, 12, 7, 1);
}


export const DECAL_ART = { rose, tally, clock, feather, glint, boarding_pass, ...home, ...canada, ...europe, ...south };
