// ═══════════════════════════════════════════════
// PIXEL CHESSBOARD (browser side) — the board both
// Chapter 3 chess minigames draw: the Café Regular's
// lesson in Paris (cafe.js) and CONCIERGE-9 in the
// Monaco casino (concierge.js). A small canvas (16 px
// squares, procedural pixel pieces) scaled up crisp,
// tapped or driven by a cursor (d-pad + A).
//
//   createBoardView({ voidRow, label }) → view
//     view.el                     the canvas (append it)
//     view.draw(board, marks)     marks: { cursor, sel, targets: [sq], last: { from, to },
//                                         ghost: { piece, sq } (may be off the board, 'h9'),
//                                         good: [sq], bad: [sq] }
//     view.squareAt(clientX, clientY) → 'e4' | null
//     view.moveCursor(sq, dir)    → the neighbouring square (clamped)
// voidRow: one empty row drawn above rank 8 (CONCIERGE-9 jumps a knight into it).
// Logic lives in js/game/chess.js.
// ═══════════════════════════════════════════════

import { el } from '../ui/dom.js';
import { parse, name, colorOf } from '../game/chess.js';

const S = 16;
const LIGHT = '#e8d8b4', DARK = '#a8784a', EDGE = '#4a2e18';

// 12×12 masks: X body, o shade, . empty
const MASKS = {
  P: ['............', '............', '.....XX.....', '....XXXX....', '....XXXX....', '.....XX.....', '....XXXX....', '.....XX.....', '....XXXX....', '...XXXXXX...', '..XXXXXXXX..', '..oooooooo..'],
  N: ['............', '.....X.X....', '....XXXXX...', '...XXXXXXX..', '..XXX.XXXX..', '..XXXXXXXX..', '.....XXXXX..', '....XXXXX...', '....XXXXX...', '...XXXXXXX..', '..XXXXXXXX..', '..oooooooo..'],
  B: ['.....XX.....', '....XXXX....', '....XX.X....', '....X.XX....', '....XXXX....', '.....XX.....', '....XXXX....', '.....XX.....', '....XXXX....', '...XXXXXX...', '..XXXXXXXX..', '..oooooooo..'],
  R: ['............', '..X.XX.XX.X.', '..XXXXXXXXX.', '...XXXXXXX..', '....XXXXX...', '....XXXXX...', '....XXXXX...', '....XXXXX...', '...XXXXXXX..', '..XXXXXXXXX.', '..XXXXXXXXX.', '..ooooooooo.'],
  Q: ['..X..X..X...', '..X.XXX.X...', '..XXXXXXX...', '...XXXXX....', '...XXXXX....', '....XXX.....', '....XXX.....', '...XXXXX....', '...XXXXX....', '..XXXXXXX...', '.XXXXXXXXX..', '.ooooooooo..'],
  K: ['.....XX.....', '....XXXX....', '.....XX.....', '...XXXXXX...', '..XXXXXXXX..', '..XXXXXXXX..', '...XXXXXX...', '....XXXX....', '....XXXX....', '...XXXXXX...', '..XXXXXXXX..', '..oooooooo..'],
};
const INK = { w: ['#fbf4e2', '#c8b890', '#2a1a10'], b: ['#2a2a38', '#14141c', '#e8dcc0'] };

function drawPiece(g, piece, px, py) {
  const m = MASKS[piece.toUpperCase()];
  if (!m) return;
  const [body, shade, line] = INK[colorOf(piece)];
  const ox = px + 2, oy = py + 2;
  // outline: the mask grown by one pixel
  g.fillStyle = line;
  for (let y = 0; y < 12; y++) for (let x = 0; x < 12; x++) {
    if (m[y][x] === '.') continue;
    g.fillRect(ox + x - 1, oy + y, 3, 1); g.fillRect(ox + x, oy + y - 1, 1, 3);
  }
  for (let y = 0; y < 12; y++) for (let x = 0; x < 12; x++) {
    const c = m[y][x];
    if (c === '.') continue;
    g.fillStyle = c === 'o' ? shade : body;
    g.fillRect(ox + x, oy + y, 1, 1);
  }
}

export function createBoardView({ voidRow = false, label = '' } = {}) {
  const top = voidRow ? S : 0;
  const W = S * 8, H = S * 8 + top;
  const canvas = el('canvas', { class: 'mg-canvas cb-canvas', width: W, height: H, role: 'img', 'aria-label': label });
  const g = canvas.getContext('2d');
  const xy = (sq) => { const { f, r } = parse(sq); return { x: f * S, y: top + (7 - r) * S }; };

  function frame(sq, color, inset = 0) {
    const { x, y } = xy(sq);
    g.fillStyle = color;
    g.fillRect(x + inset, y + inset, S - inset * 2, 2); g.fillRect(x + inset, y + S - 2 - inset, S - inset * 2, 2);
    g.fillRect(x + inset, y + inset, 2, S - inset * 2); g.fillRect(x + S - 2 - inset, y + inset, 2, S - inset * 2);
  }

  function draw(board, marks = {}) {
    g.clearRect(0, 0, W, H);
    if (voidRow) {
      g.fillStyle = '#10141f'; g.fillRect(0, 0, W, top);
      g.fillStyle = '#2a3048';
      for (let x = 2; x < W; x += 6) g.fillRect(x, top - 2, 3, 1);
    }
    for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) {
      g.fillStyle = (f + r) % 2 ? LIGHT : DARK;
      g.fillRect(f * S, top + (7 - r) * S, S, S);
    }
    g.fillStyle = EDGE; g.fillRect(0, top, W, 1); g.fillRect(0, H - 1, W, 1);
    if (marks.last) for (const sq of [marks.last.from, marks.last.to]) {
      if (!sq) continue;
      const { x, y } = xy(sq);
      g.fillStyle = 'rgba(242,194,62,0.38)'; g.fillRect(x, y, S, S);
    }
    for (const sq of marks.good || []) { const { x, y } = xy(sq); g.fillStyle = 'rgba(90,208,106,0.55)'; g.fillRect(x, y, S, S); }
    for (const sq of marks.bad || []) { const { x, y } = xy(sq); g.fillStyle = 'rgba(232,60,60,0.55)'; g.fillRect(x, y, S, S); }
    for (const [sq, p] of Object.entries(board)) { const { x, y } = xy(sq); drawPiece(g, p, x, y); }
    for (const sq of marks.targets || []) {
      const { x, y } = xy(sq);
      g.fillStyle = board[sq] ? 'rgba(232,60,60,0.8)' : 'rgba(26,18,8,0.45)';
      if (board[sq]) frame(sq, 'rgba(232,60,60,0.85)', 1);
      else g.fillRect(x + 6, y + 6, 4, 4);
    }
    if (marks.ghost) {
      const { f, r } = parse(marks.ghost.sq);
      const x = f * S, y = top + (7 - r) * S;
      g.fillStyle = 'rgba(232,60,60,0.35)'; g.fillRect(x, y, S, S);
      drawPiece(g, marks.ghost.piece, x, y);
    }
    if (marks.sel) frame(marks.sel, '#f2c23e');
    if (marks.cursor) frame(marks.cursor, '#4cd2e4', 0);
  }

  function squareAt(cx, cy) {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width) return null;
    const scale = Math.min(rect.width / W, rect.height / H);
    const ox = rect.left + (rect.width - W * scale) / 2, oy = rect.top + (rect.height - H * scale) / 2;
    const x = (cx - ox) / scale, y = (cy - oy) / scale - top;
    const f = Math.floor(x / S), r = 7 - Math.floor(y / S);
    if (f < 0 || f > 7 || r < 0 || r > 7) return null;
    return name(f, r);
  }

  function moveCursor(sq, dir) {
    const { f, r } = parse(sq);
    const d = { up: [0, 1], down: [0, -1], left: [-1, 0], right: [1, 0] }[dir] || [0, 0];
    return name(Math.max(0, Math.min(7, f + d[0])), Math.max(0, Math.min(7, r + d[1])));
  }

  return { el: canvas, draw, squareAt, moveCursor, width: W, height: H };
}
