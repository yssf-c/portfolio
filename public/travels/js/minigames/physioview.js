// ═══════════════════════════════════════════════
// PHYSIO ROOM — the shared 160×120 picture behind Dr.
// Sami's three sets (heelraise.js, balance.js,
// eccentric.js): the clinic wall, the window onto the
// frozen canal with skaters going past, and a few
// drawing helpers. Pixel art drawn with fillRect only.
// ═══════════════════════════════════════════════

export const W = 160;
export const H = 120;

const px = (g, c, x, y, w = 1, h = 1) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); };

/** The room: wall, floor, the window with the canal and its skaters. t in ms. */
export function drawRoom(g, t, still = false) {
  px(g, '#cfe4e0', 0, 0, W, H);           // pale teal wall
  px(g, '#b9d3ce', 0, 84, W, 1);
  px(g, '#8a7a66', 0, 86, W, H - 86);     // floor
  for (let x = 0; x < W; x += 16) px(g, '#7c6c58', x, 86, 1, H - 86);
  // the window
  const wx = 6, wy = 6, ww = 64, wh = 40;
  px(g, '#f4f6f8', wx - 2, wy - 2, ww + 4, wh + 4);
  px(g, '#dfe8f4', wx, wy, ww, 14);       // winter sky
  px(g, '#f8fbff', wx, wy + 14, ww, 6);   // far snowy bank
  for (let i = 0; i < 6; i++) px(g, '#2f4a3e', wx + 4 + i * 11, wy + 9, 2, 6); // bare trees
  px(g, '#bfe0f2', wx, wy + 20, ww, 12);  // the frozen canal
  px(g, '#d8eefa', wx, wy + 24, ww, 1);
  px(g, '#f8fbff', wx, wy + 32, ww, 8);   // near bank
  // skaters: slow loops along the ice
  const s = still ? 0 : t / 1000;
  for (let k = 0; k < 3; k++) {
    const x = wx + ((s * (6 + k * 3) + k * 23) % (ww + 8)) - 4;
    if (x < wx || x > wx + ww - 3) continue;
    const y = wy + 22 + k * 3;
    px(g, ['#c8483c', '#2f62b8', '#f2c23e'][k], x, y - 3, 2, 3);
    px(g, '#2a1e1a', x, y - 4, 2, 1);
    px(g, '#3a3e4c', x + (Math.floor(s * 4 + k) % 2), y, 1, 1);
  }
  px(g, '#f4f6f8', wx + ww / 2 - 1, wy, 2, wh);   // window bars
  px(g, '#f4f6f8', wx, wy + wh / 2 - 1, ww, 2);
  // a chart on the wall: weeks crossed off
  px(g, '#fafbfd', 120, 10, 30, 22);
  for (let i = 0; i < 14; i++) px(g, i < 10 ? '#c8483c' : '#9aa4b4', 122 + (i % 7) * 4, 13 + Math.floor(i / 7) * 8, 2, 2);
}

export function text(g, s, x, y, c = '#1b2742') {
  g.fillStyle = c;
  g.font = '6px "Press Start 2P", monospace';
  g.textBaseline = 'top';
  g.fillText(s, x, y);
}

/** A bar meter: value 0..1, an optional band [lo, hi] (green), a line at `mark` (red). */
export function meter(g, x, y, w, h, value, { band = null, mark = null, color = '#2f62b8' } = {}) {
  px(g, '#1b2742', x - 1, y - 1, w + 2, h + 2);
  px(g, '#e8eef6', x, y, w, h);
  if (band) px(g, '#9fd9a6', x + band[0] * w, y, (band[1] - band[0]) * w, h);
  px(g, color, x, y, Math.max(0, Math.min(1, value)) * w, h);
  if (mark != null) px(g, '#c8483c', x + mark * w, y - 2, 1, h + 4);
}

export { px };
