// ═══════════════════════════════════════════════
// CHESSBOARD (browser side) — the board both Chapter 3
// chess minigames draw: the Café Regular's lesson in
// Paris (cafe.js) and CONCIERGE-9 in the Monaco casino
// (concierge.js). HD (art-direction-hd.md §7 "Chess"):
// drawn at CSS size × DPR in square units, original
// carved pieces in ivory and midnight with a 2 px
// contrasting rim, a café-wood board, flat marks.
//
//   createBoardView({ voidRow, label, surface }) → view
//     view.el                     the canvas (.mg-canvas.cb-canvas)
//     view.stage                  append this (the canvas sits inside it)
//     view.draw(board, marks)     marks: { cursor, sel, targets: [sq], last: { from, to },
//                                         ghost: { piece, sq } (may be off the board, 'h9'),
//                                         good: [sq], bad: [sq] }
//     view.squareAt(clientX, clientY) → 'e4' | null
//     view.moveCursor(sq, dir)    → the neighbouring square (clamped)
//     view.bindPointer({ onHover, onPick }) → unbind
//                                 press, slide to correct, commit on release;
//                                 a 60 px loupe follows a touch away from the thumb
// voidRow: one empty row drawn above rank 8 (CONCIERGE-9 jumps a knight into
// it). It is never drawn as a rank: no squares, no coordinates.
// The canvas holds exactly the board (8 × 8 or 8 × 9 squares), so a square's
// client rect is (rect.width / 8) wide — the playthrough relies on this.
// Logic lives in js/game/chess.js.
// ═══════════════════════════════════════════════

import { parse, name, colorOf } from '../game/chess.js';
import { createSurface, uiColors } from './frame.js';
import { el } from '../ui/dom.js';

// café board wood (illustration: the same in both themes)
const WOOD = { light: '#EFD9AE', dark: '#B27A4E', lightGrain: '#E2C796', darkGrain: '#9E6A42', label: { light: '#8E5B36', dark: '#F6E4C0' } };
// pieces: lit / mid / shade, and the contrasting rim
const SET = {
  w: { lit: '#FFFBEF', mid: '#F1E4C6', shade: '#C9AE82', rim: '#142C46', line: '#8E7350' },
  b: { lit: '#4F6584', mid: '#2A3B57', shade: '#121D31', rim: '#F4E8CC', line: '#8FA6C4' },
};

// ── piece silhouettes (0..100 box, base on y = 92) — original shapes ──
function base(g) { // the turned foot every piece stands on
  g.moveTo(18, 92); g.lineTo(82, 92);
  g.quadraticCurveTo(84, 86, 78, 83); g.lineTo(73, 80);
  g.quadraticCurveTo(70, 77, 66, 77);
}
function baseBack(g) { g.lineTo(34, 77); g.quadraticCurveTo(30, 77, 27, 80); g.lineTo(22, 83); g.quadraticCurveTo(16, 86, 18, 92); }
const SHAPES = {
  P(g) {
    g.beginPath(); base(g);
    g.quadraticCurveTo(60, 66, 57, 54); g.lineTo(63, 52); g.quadraticCurveTo(66, 47, 61, 46);
    g.bezierCurveTo(70, 40, 66, 20, 50, 20); g.bezierCurveTo(34, 20, 30, 40, 39, 46);
    g.quadraticCurveTo(34, 47, 37, 52); g.lineTo(43, 54); g.quadraticCurveTo(40, 66, 34, 77);
    baseBack(g); g.closePath();
  },
  R(g) {
    g.beginPath(); base(g);
    g.lineTo(65, 46); g.lineTo(70, 44); g.lineTo(71, 20); g.lineTo(62, 20); g.lineTo(62, 27); g.lineTo(55, 27); g.lineTo(55, 20);
    g.lineTo(45, 20); g.lineTo(45, 27); g.lineTo(38, 27); g.lineTo(38, 20); g.lineTo(29, 20); g.lineTo(30, 44); g.lineTo(35, 46);
    g.lineTo(34, 77); baseBack(g); g.closePath();
  },
  N(g) { // a horse's head, facing left
    g.beginPath(); base(g);
    g.quadraticCurveTo(70, 62, 72, 46); g.bezierCurveTo(74, 30, 68, 18, 58, 14);
    g.lineTo(57, 5); g.lineTo(50, 13); g.bezierCurveTo(40, 14, 33, 22, 28, 32);
    g.lineTo(19, 46); g.quadraticCurveTo(16, 53, 22, 56); g.quadraticCurveTo(30, 58, 38, 52);
    g.quadraticCurveTo(44, 50, 46, 54); g.quadraticCurveTo(38, 64, 34, 77);
    baseBack(g); g.closePath();
  },
  B(g) {
    g.beginPath(); base(g);
    g.quadraticCurveTo(59, 66, 57, 58); g.lineTo(63, 56); g.quadraticCurveTo(66, 52, 60, 51);
    g.bezierCurveTo(70, 42, 64, 26, 54, 18); g.bezierCurveTo(57, 15, 56, 9, 50, 9); g.bezierCurveTo(44, 9, 43, 15, 46, 18);
    g.bezierCurveTo(36, 26, 30, 42, 40, 51); g.quadraticCurveTo(34, 52, 37, 56); g.lineTo(43, 58);
    g.quadraticCurveTo(41, 66, 34, 77); baseBack(g); g.closePath();
  },
  Q(g) {
    g.beginPath(); base(g);
    g.quadraticCurveTo(61, 62, 58, 50); g.lineTo(64, 48); g.quadraticCurveTo(67, 44, 62, 43);
    g.lineTo(70, 22); g.lineTo(60, 32); g.lineTo(56, 17); g.lineTo(50, 31); g.lineTo(44, 17); g.lineTo(40, 32); g.lineTo(30, 22);
    g.lineTo(38, 43); g.quadraticCurveTo(33, 44, 36, 48); g.lineTo(42, 50); g.quadraticCurveTo(39, 62, 34, 77);
    baseBack(g); g.closePath();
    for (const [x, y] of [[70, 20], [56, 15], [44, 15], [30, 20]]) { g.moveTo(x + 4, y); g.arc(x, y, 4, 0, Math.PI * 2); }
    g.moveTo(54, 29); g.arc(50, 29, 4, 0, Math.PI * 2);
  },
  K(g) {
    g.beginPath(); base(g);
    g.quadraticCurveTo(61, 62, 58, 50); g.lineTo(64, 48); g.quadraticCurveTo(67, 44, 62, 43);
    g.bezierCurveTo(70, 36, 68, 24, 54, 23); g.lineTo(54, 18); g.lineTo(60, 18); g.lineTo(60, 12); g.lineTo(54, 12); g.lineTo(54, 5);
    g.lineTo(46, 5); g.lineTo(46, 12); g.lineTo(40, 12); g.lineTo(40, 18); g.lineTo(46, 18); g.lineTo(46, 23);
    g.bezierCurveTo(32, 24, 30, 36, 38, 43); g.quadraticCurveTo(33, 44, 36, 48); g.lineTo(42, 50);
    g.quadraticCurveTo(39, 62, 34, 77); baseBack(g); g.closePath();
  },
};
// carved details drawn in the piece's line colour (inside the silhouette)
const DETAILS = {
  P: [[[38, 52], [62, 52]], [[24, 85], [76, 85]]],
  R: [[[31, 44], [69, 44]], [[24, 85], [76, 85]], [[33, 34], [67, 34]]],
  N: [[[24, 85], [76, 85]], [[58, 18], [66, 34], [64, 52]]],
  B: [[[38, 56], [62, 56]], [[24, 85], [76, 85]], [[56, 26], [47, 38]]],
  Q: [[[37, 48], [63, 48]], [[24, 85], [76, 85]], [[37, 41], [63, 41]]],
  K: [[[37, 48], [63, 48]], [[24, 85], [76, 85]], [[36, 40], [64, 40]]],
};

/** Draw one piece in a square at (x, y), size `s` square units; px = logical units per CSS px. */
export function drawPiece(g, piece, x, y, s, px) {
  const type = piece.toUpperCase();
  const shape = SHAPES[type];
  if (!shape) return;
  const c = SET[colorOf(piece)];
  const k = s / 100;
  g.save();
  g.translate(x, y); g.scale(k, k);
  // contact shade on the square (§2: an elliptical radial under the foot)
  const cs = g.createRadialGradient(52, 92, 0, 52, 92, 36);
  cs.addColorStop(0, 'rgba(20,36,60,0.34)'); cs.addColorStop(0.5, 'rgba(20,36,60,0.14)'); cs.addColorStop(1, 'rgba(20,36,60,0)');
  g.fillStyle = cs; g.beginPath(); g.ellipse(52, 92, 36, 7, 0, 0, Math.PI * 2); g.fill();
  // the turned body: lit from the upper left, shade on the right return
  shape(g);
  const lg = g.createLinearGradient(20, 10, 84, 30);
  lg.addColorStop(0, c.lit); lg.addColorStop(0.3, c.lit); lg.addColorStop(0.56, c.mid); lg.addColorStop(0.92, c.shade); lg.addColorStop(1, c.shade);
  g.fillStyle = lg;
  g.fill('nonzero');
  // a 2 px contrasting rim (CSS px)
  g.lineJoin = 'round'; g.lineCap = 'round';
  g.lineWidth = (2 * px) / k;
  g.strokeStyle = c.rim;
  g.stroke();
  // carved lines
  g.lineWidth = (1.4 * px) / k;
  g.strokeStyle = c.line;
  for (const line of DETAILS[type] || []) {
    g.beginPath(); g.moveTo(line[0][0], line[0][1]);
    for (let i = 1; i < line.length; i++) g.lineTo(line[i][0], line[i][1]);
    g.stroke();
  }
  if (type === 'N') { g.fillStyle = c.rim; g.beginPath(); g.arc(41, 29, 3.2, 0, Math.PI * 2); g.fill(); }
  g.restore();
}

export function createBoardView({ voidRow = false, label = '', surface = createSurface } = {}) {
  const top = voidRow ? 1 : 0;
  const W = 8, H = 8 + top;
  const surf = surface({ w: W, h: H, className: 'cb-canvas', label, inset: 4, maxScale: 72 });
  const canvas = surf.el;
  const loupe = el('canvas', { class: 'cb-loupe', 'aria-hidden': 'true', width: 60, height: 60 });
  surf.stage.append(loupe);
  const xy = (sq) => { const { f, r } = parse(sq); return { x: f, y: top + (7 - r) }; };
  let last = null; // [board, marks]

  function corners(g, x, y, ink, brass) { // selection: double corners, brass over ink
    const L = 0.3, inset = surf.px(3);
    const path = () => {
      g.beginPath();
      for (const [cx, cy, sx, sy] of [[x, y, 1, 1], [x + 1, y, -1, 1], [x, y + 1, 1, -1], [x + 1, y + 1, -1, -1]]) {
        const ox = cx + sx * inset, oy = cy + sy * inset;
        g.moveTo(ox, oy + sy * L); g.lineTo(ox, oy); g.lineTo(ox + sx * L, oy);
      }
    };
    g.lineCap = 'round'; g.lineJoin = 'round';
    path(); g.strokeStyle = ink; g.lineWidth = surf.px(6); g.stroke();
    path(); g.strokeStyle = brass; g.lineWidth = surf.px(3.5); g.stroke();
  }
  function glyph(g, x, y, kind, col) { // a check or a cross in a square's corner
    const s = 0.2, cx = x + 0.8, cy = y + 0.2;
    g.lineCap = 'round'; g.lineJoin = 'round'; g.lineWidth = surf.px(3); g.strokeStyle = col;
    g.beginPath();
    if (kind === 'good') { g.moveTo(cx - s * 0.5, cy); g.lineTo(cx - s * 0.12, cy + s * 0.38); g.lineTo(cx + s * 0.5, cy - s * 0.35); }
    else { g.moveTo(cx - s * 0.4, cy - s * 0.4); g.lineTo(cx + s * 0.4, cy + s * 0.4); g.moveTo(cx + s * 0.4, cy - s * 0.4); g.lineTo(cx - s * 0.4, cy + s * 0.4); }
    g.stroke();
  }

  function paint() {
    if (!last) return;
    const [board, marks] = last;
    const c = uiColors();
    const g = surf.begin();
    g.clearRect(0, 0, W, H);
    if (voidRow) { // the void: no squares, no coordinates — not a rank
      g.fillStyle = c.navy; g.fillRect(0, 0, W, top);
      g.fillStyle = 'rgba(255,253,242,0.10)';
      for (let i = 0; i < 9; i++) { g.beginPath(); g.arc(0.35 + i * 0.93, 0.28 + ((i * 37) % 5) * 0.11, surf.px(1.2), 0, Math.PI * 2); g.fill(); }
      g.fillStyle = c.paper; g.fillRect(0, top - surf.px(1), W, surf.px(1));
    }
    // the wood: squares with a little grain each, seeded by position
    for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) {
      const light = (f + r) % 2 === 1;
      const x = f, y = top + (7 - r);
      g.fillStyle = light ? WOOD.light : WOOD.dark; g.fillRect(x, y, 1, 1);
      g.strokeStyle = light ? WOOD.lightGrain : WOOD.darkGrain; g.lineWidth = surf.px(1);
      g.beginPath();
      for (let k = 0; k < 2; k++) {
        const yy = y + 0.25 + k * 0.42 + (((f * 7 + r * 3 + k) % 5) - 2) * 0.03;
        g.moveTo(x + 0.06, yy); g.bezierCurveTo(x + 0.35, yy - 0.05, x + 0.62, yy + 0.06, x + 0.94, yy - 0.02);
      }
      g.stroke();
    }
    // coordinates, inside the edge squares (12 px or more, at device pixels)
    const fs = Math.max(12, Math.min(15, surf.scale * 0.22));
    for (let f = 0; f < 8; f++) {
      surf.text('abcdefgh'[f], f + 1 - surf.px(3), top + 8 - surf.px(3), { size: fs, weight: 800, align: 'right', color: f % 2 === 1 ? WOOD.label.light : WOOD.label.dark });
    }
    for (let r = 0; r < 8; r++) {
      surf.text(String(r + 1), surf.px(3), top + (7 - r) + surf.px(2), { size: fs, weight: 800, baseline: 'top', color: r % 2 === 1 ? WOOD.label.light : WOOD.label.dark });
    }
    const under = (sq, col, a) => { const { x, y } = xy(sq); g.globalAlpha = a; g.fillStyle = col; g.fillRect(x, y, 1, 1); g.globalAlpha = 1; };
    if (marks.last) for (const sq of [marks.last.from, marks.last.to]) if (sq && parse(sq).r <= 7) under(sq, c.brass, 0.55);
    for (const sq of marks.good || []) under(sq, c.teal, 0.5);
    for (const sq of marks.bad || []) under(sq, c.scarf, 0.6);
    for (const [sq, p] of Object.entries(board)) { const { x, y } = xy(sq); drawPiece(g, p, x + 0.04, y + 0.02, 0.92, surf.px(1)); }
    for (const sq of marks.good || []) { const { x, y } = xy(sq); glyph(g, x, y, 'good', c.paper); }
    for (const sq of marks.bad || []) { const { x, y } = xy(sq); glyph(g, x, y, 'bad', c.paper); }
    for (const sq of marks.targets || []) {
      const { x, y } = xy(sq);
      g.fillStyle = c.ink; g.strokeStyle = c.ink;
      if (board[sq]) { g.globalAlpha = 0.7; g.lineWidth = surf.px(4); g.beginPath(); g.arc(x + 0.5, y + 0.5, 0.46 - surf.px(2), 0, Math.PI * 2); g.stroke(); }
      else { g.globalAlpha = 0.55; g.beginPath(); g.arc(x + 0.5, y + 0.5, surf.px(4.5), 0, Math.PI * 2); g.fill(); }
      g.globalAlpha = 1;
    }
    if (marks.ghost) { // the knight that landed in the void
      const { f, r } = parse(marks.ghost.sq);
      const x = f, y = top + (7 - r);
      g.strokeStyle = c.scarf; g.lineWidth = surf.px(3);
      g.beginPath(); g.arc(x + 0.5, y + 0.5, 0.46, 0, Math.PI * 2); g.stroke();
      drawPiece(g, marks.ghost.piece, x + 0.08, y + 0.04, 0.84, surf.px(1));
      surf.text(marks.ghost.sq, x - surf.px(4), y + surf.px(3), { size: 13, weight: 800, align: 'right', baseline: 'top', color: c.paper });
    }
    if (marks.sel) { const { x, y } = xy(marks.sel); corners(g, x, y, c.ink, c.brass); }
    if (marks.cursor) { // keyboard cursor: teal outline with an ivory separator
      const { x, y } = xy(marks.cursor);
      const t = surf.px(3), sep = surf.px(1.5);
      g.lineWidth = t; g.strokeStyle = c.teal; g.strokeRect(x + t / 2, y + t / 2, 1 - t, 1 - t);
      g.lineWidth = sep; g.strokeStyle = c.paper; g.strokeRect(x + t + sep / 2, y + t + sep / 2, 1 - 2 * t - sep, 1 - 2 * t - sep);
    }
  }
  surf.draw = paint;

  function draw(board, marks = {}) { last = [board, marks]; paint(); }

  function squareAt(cx, cy) {
    const p = surf.toLocal(cx, cy);
    const f = Math.floor(p.x), r = 7 - Math.floor(p.y - top);
    if (f < 0 || f > 7 || r < 0 || r > 7) return null;
    return name(f, r);
  }

  function moveCursor(sq, dir) {
    const { f, r } = parse(sq);
    const d = { up: [0, 1], down: [0, -1], left: [-1, 0], right: [1, 0] }[dir] || [0, 0];
    return name(Math.max(0, Math.min(7, f + d[0])), Math.max(0, Math.min(7, r + d[1])));
  }

  // ── touch loupe: 60 px, magnified, opposite the thumb ──
  function showLoupe(cx, cy) {
    const r = canvas.getBoundingClientRect(), sr = surf.stage.getBoundingClientRect();
    const dpr = surf.dpr || 1, size = 60, zoom = 1.8;
    if (loupe.width !== Math.round(size * dpr)) { loupe.width = loupe.height = Math.round(size * dpr); }
    const lg = loupe.getContext('2d');
    const srcW = (size / zoom) * dpr;
    const sx = (cx - r.left) * dpr - srcW / 2, sy = (cy - r.top) * dpr - srcW / 2;
    lg.fillStyle = '#10263E'; lg.fillRect(0, 0, loupe.width, loupe.height);
    lg.imageSmoothingEnabled = true; lg.imageSmoothingQuality = 'high';
    lg.drawImage(canvas, sx, sy, srcW, srcW, 0, 0, loupe.width, loupe.height);
    // above the finger, leaning away from the thumb (towards the board's centre)
    let lx = cx - sr.left - size / 2 + (cx < r.left + r.width / 2 ? 34 : -34);
    let ly = cy - sr.top - size - 44;
    if (ly < 0) ly = cy - sr.top + 40;
    lx = Math.max(0, Math.min(sr.width - size, lx));
    loupe.style.left = `${lx}px`; loupe.style.top = `${ly}px`;
    loupe.classList.add('is-on');
  }
  const hideLoupe = () => loupe.classList.remove('is-on');

  function bindPointer({ onHover = () => {}, onPick = () => {} } = {}) {
    let active = null; // { id, touch }
    const down = (e) => {
      if (e.button > 0) return;
      e.stopPropagation(); e.preventDefault();
      active = { id: e.pointerId, touch: e.pointerType !== 'mouse' };
      canvas.setPointerCapture?.(e.pointerId);
      const sq = squareAt(e.clientX, e.clientY);
      if (sq) onHover(sq);
      if (active.touch) showLoupe(e.clientX, e.clientY);
    };
    const move = (e) => {
      if (!active || e.pointerId !== active.id) return;
      const sq = squareAt(e.clientX, e.clientY);
      if (sq) onHover(sq);
      if (active.touch) showLoupe(e.clientX, e.clientY);
    };
    const up = (e) => {
      if (!active || e.pointerId !== active.id) return;
      active = null; hideLoupe();
      onPick(squareAt(e.clientX, e.clientY));
    };
    const cancel = () => { active = null; hideLoupe(); };
    canvas.addEventListener('pointerdown', down);
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', cancel);
    return () => {
      canvas.removeEventListener('pointerdown', down); canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerup', up); canvas.removeEventListener('pointercancel', cancel);
    };
  }

  return { el: canvas, stage: surf.stage, surf, draw, squareAt, moveCursor, bindPointer, width: W, height: H };
}


