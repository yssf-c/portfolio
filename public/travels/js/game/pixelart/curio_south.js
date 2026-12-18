// Curio decal art for the south part (Morocco, New York): see curio.js for
// the drawing conventions. Style A: fillRect on the 2x art grid, no
// smoothing, no gradients. Kinds merge into DECAL_ART.
//
//   strokes    tally strokes scratched in the paving, in fives (Rabat).
//              d.count strokes (365), d.cols groups a row; pre-drawn once
//              into a small canvas (hundreds of strokes, one drawImage).
//   wallclock  the arena wall clock with a second hand. d.mode:
//              'live'  keeps time from 9:d.from (never past 9:46)
//              'dream' 9:47, the second hand ticks forward and snaps back
//   girder     a steel cross-beam under the catwalk; d.tally adds Ace's
//              red marker (ACE, a stroke, a scrawl underlined twice)

const INK = '#1a1a24';
const TAU = Math.PI * 2;
const p = (g, c, x, y, w = 1, h = 1) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
// art-pixel rect: (ax, ay) in half world pixels from the tile's corner
const a = (g, c, px, py, ax, ay, aw = 1, ah = 1) => p(g, c, px + ax / 2, py + ay / 2, aw / 2, ah / 2);

// ── strokes ──────────────────────────────────────
const SCRATCH = '#9c5d47';   // cut into terracotta, a shade under the stone
const SCRATCH_HI = '#b98268'; // the worn lip of the cut
const GROUP_W = 8, ROW_H = 6; // art px per group of five, per row

/** Lay out `count` strokes in groups of five, `cols` groups a row.
 *  Calls put(ax, ay, w, h, kind) with art-pixel rects; kind: 'down' (a
 *  stroke), 'lip' (its lit top), 'across' (one pixel of a fifth stroke). */
export function strokeRects(count, cols, put) {
  const groups = Math.ceil(count / 5);
  for (let gi = 0; gi < groups; gi++) {
    const n = Math.min(5, count - gi * 5);
    const gx = (gi % cols) * GROUP_W, gy = Math.floor(gi / cols) * ROW_H;
    // a hand drifts: now and then a group sits a pixel lower
    const dy = (gi * 7) % 5 === 0 ? 1 : 0;
    for (let s = 0; s < Math.min(4, n); s++) { put(gx + s * 2, gy + dy, 1, 4, 'down'); put(gx + s * 2, gy + dy, 1, 1, 'lip'); }
    if (n === 5) for (let k = 0; k < 7; k++) put(gx + k, gy + dy + 3 - Math.floor(k / 2), 1, 1, 'across');
  }
  return groups;
}

let strokesCache = null; // { key, canvas }
function strokes(g, px, py, t, d) {
  const count = d.count || 365, cols = d.cols || 6;
  const w = cols * GROUP_W, h = Math.ceil(Math.ceil(count / 5) / cols) * ROW_H;
  const key = count * 1000 + cols; // a number: no string built per frame
  if (typeof document !== 'undefined' && (!strokesCache || strokesCache.key !== key)) {
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    const c2 = cv.getContext('2d');
    strokeRects(count, cols, (x, y, rw, rh, k) => { c2.fillStyle = k === 'lip' ? SCRATCH_HI : SCRATCH; c2.fillRect(x, y, rw, rh); });
    strokesCache = { key, canvas: cv };
  }
  const ox = px + (d.ox || 0) / 2, oy = py + (d.oy || 0) / 2;
  if (strokesCache?.key === key) { g.drawImage(strokesCache.canvas, ox, oy, w / 2, h / 2); return; }
  strokeRects(count, cols, (x, y, rw, rh, k) => p(g, k === 'lip' ? SCRATCH_HI : SCRATCH, ox + x / 2, oy + y / 2, rw / 2, rh / 2));
}

// ── wallclock ────────────────────────────────────
function hand(g, px, py, ang, len, c, wide = 2) {
  const s = Math.sin(ang), co = Math.cos(ang);
  for (let i = 1; i <= len; i++) {
    const x = Math.round(16 + s * i), y = Math.round(16 - co * i);
    a(g, c, px, py, x - (wide >> 1), y - (wide >> 1), wide, wide);
  }
}
function face(g, px, py) {
  a(g, INK, px, py, 9, 7, 14, 1); a(g, INK, px, py, 9, 24, 14, 1);
  a(g, INK, px, py, 7, 9, 1, 14); a(g, INK, px, py, 24, 9, 1, 14);
  a(g, INK, px, py, 8, 8, 1, 1); a(g, INK, px, py, 23, 8, 1, 1); a(g, INK, px, py, 8, 23, 1, 1); a(g, INK, px, py, 23, 23, 1, 1);
  a(g, '#f4efe2', px, py, 8, 9, 16, 14); a(g, '#f4efe2', px, py, 9, 8, 14, 16);
  a(g, INK, px, py, 15, 9, 2, 1); a(g, INK, px, py, 22, 15, 1, 2); a(g, INK, px, py, 15, 22, 2, 1); a(g, INK, px, py, 9, 15, 1, 2);
}
const STOP_MIN = (47 / 60) * TAU, STOP_HOUR = ((9 + 47 / 60) / 12) * TAU;
function wallclock(g, px, py, t, d) {
  face(g, px, py);
  let minute = STOP_MIN, hour = STOP_HOUR, sec = 0;
  if (d.mode === 'live') {
    const m = Math.min(46 + 59 / 60, (d.from ?? 21) + t / 60); // minutes past nine, never 9:47
    minute = (m / 60) * TAU; hour = ((9 + m / 60) / 12) * TAU;
    sec = (Math.floor(t) % 60) / 60 * TAU;
  } else if (d.mode === 'dream') {
    // the second hand twitches one notch on every beat and is back by the next frame or two
    sec = (t % 1) < 0.12 ? TAU / 60 : 0;
  }
  hand(g, px, py, hour, 4, INK);
  hand(g, px, py, minute, 6, '#3a3a52');
  hand(g, px, py, sec, 6, '#c8283c', 1);
  a(g, '#c8283c', px, py, 15, 15, 2, 2);
}

// ── girder ───────────────────────────────────────
const STEEL = '#4a5262', STEEL_HI = '#6d7688', STEEL_LO = '#2c313c', RED = '#c8283c';
function girder(g, px, py, t, d) {
  // an I-beam running north–south across the drop, under the grating, d.span tiles long
  const len = 32 * (d.span || 1);
  a(g, STEEL_LO, px, py, 11, 0, 10, len);
  a(g, STEEL, px, py, 12, 0, 8, len);
  a(g, STEEL_HI, px, py, 12, 0, 1, len);
  a(g, STEEL_LO, px, py, 15, 0, 2, len); // the web, seen edge-on
  for (let y = 3; y < len; y += 7) { a(g, STEEL_HI, px, py, 13, y, 1, 1); a(g, STEEL_HI, px, py, 18, y, 1, 1); }
  if (!d.tally) return;
  // on the last tile (next to the walkway): ACE, a stroke, a scrawl, two underlines in red marker
  const y0 = len - 32 + 10;
  a(g, RED, px, py, 13, y0, 1, 3); a(g, RED, px, py, 14, y0, 1, 1); a(g, RED, px, py, 14, y0 + 2, 1, 1); // A (ish)
  a(g, RED, px, py, 16, y0, 1, 3);                                                                    // the tally
  a(g, RED, px, py, 18, y0, 1, 3); a(g, RED, px, py, 19, y0, 1, 1); a(g, RED, px, py, 19, y0 + 2, 1, 1); // E (ish)
  for (let k = 0; k < 6; k++) a(g, RED, px, py, 13 + k, y0 + 5 + (k & 1), 1, 1); // the scrawl
  a(g, RED, px, py, 13, y0 + 8, 6, 1); a(g, RED, px, py, 13, y0 + 10, 6, 1);    // underlined twice
}

const SOUTH_ART = { strokes, wallclock, girder };
export default SOUTH_ART;
