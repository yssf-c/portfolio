// ═══════════════════════════════════════════════
// THE WHITEBOARD — Chapter 6, Week 4, the Graph Lab.
// A real edge-flip puzzle (js/game/delaunay.js): tap an
// inner edge (or pick one with the arrows, A flips) to
// swap the diagonal of its quadrilateral. Win when the
// smallest angle is as large as it can be (the Delaunay
// triangulation). Too many flips wipes the board (a
// fail: hint after 2, skip after 3).
// ═══════════════════════════════════════════════

import { el } from '../ui/dom.js';
import { DELAUNAY_TEXT } from '../../data/story/ch6.js';
import { PUZZLE, innerEdges, canFlip, flip, minAngle, best, solved, skinniest, keyPts, lawson, budget } from '../game/delaunay.js';

export const meta = { id: 'delaunay', title: DELAUNAY_TEXT.title, dpad: true, dpadDirs: ['left', 'right'] };
export const TEXT = DELAUNAY_TEXT;

const W = 160, H = 120;

/** Node: Lawson's flips solve it. */
export function solve({ puzzle = PUZZLE } = {}) {
  const { pts } = puzzle;
  const r = lawson(pts, puzzle.tris);
  return { won: solved(pts, r.tris, best(pts, puzzle.tris)), flips: r.flips.length };
}

function draw(g, pts, tris, sel, hintOn, won) {
  g.fillStyle = '#f7f8fa'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#d9dde6'; g.fillRect(0, H - 4, W, 4);
  // the skinniest triangle, shaded once the hint is up
  if (hintOn && !won) {
    const t = tris[skinniest(pts, tris)];
    g.fillStyle = 'rgba(200,72,60,0.22)';
    g.beginPath(); g.moveTo(...pts[t[0]]); g.lineTo(...pts[t[1]]); g.lineTo(...pts[t[2]]); g.closePath(); g.fill();
  }
  const inner = new Set(innerEdges(tris));
  const drawn = new Set();
  for (const t of tris) for (let k = 0; k < 3; k++) {
    const a = t[k], b = t[(k + 1) % 3];
    const key = a < b ? `${a}-${b}` : `${b}-${a}`;
    if (drawn.has(key)) continue;
    drawn.add(key);
    const on = key === sel;
    g.strokeStyle = won ? '#2aa89a' : on ? '#c8483c' : inner.has(key) ? '#2f62b8' : '#1b2742';
    g.lineWidth = on ? 2 : 1;
    g.beginPath(); g.moveTo(pts[a][0] + 0.5, pts[a][1] + 0.5); g.lineTo(pts[b][0] + 0.5, pts[b][1] + 0.5); g.stroke();
  }
  g.fillStyle = '#1b2742';
  for (const p of pts) g.fillRect(p[0] - 1, p[1] - 1, 3, 3);
}

function nearestEdge(pts, keys, x, y) {
  let bestK = null, d = Infinity;
  for (const k of keys) {
    const [a, b] = keyPts(k);
    const [x1, y1] = pts[a], [x2, y2] = pts[b];
    const L = (x2 - x1) ** 2 + (y2 - y1) ** 2;
    const u = Math.max(0, Math.min(1, ((x - x1) * (x2 - x1) + (y - y1) * (y2 - y1)) / L));
    const dd = Math.hypot(x - (x1 + u * (x2 - x1)), y - (y1 + u * (y2 - y1)));
    if (dd < d) { d = dd; bestK = k; }
  }
  return d <= 10 ? bestK : null;
}

export async function run(ctx) {
  const T = ctx.text || TEXT;
  const puzzle = ctx.opts?.puzzle || PUZZLE;
  const { pts } = puzzle;
  const target = best(pts, puzzle.tris);
  const limit = budget(puzzle);
  const canvas = el('canvas', { class: 'mg-canvas', width: W * 2, height: H * 2, role: 'img', 'aria-label': T.title });
  const sayLine = el('span', { class: 'mg-say-line', text: T.instructions });
  ctx.body.append(el('div', { class: 'mg-stack' }, canvas, el('p', { class: 'mg-say' }, sayLine)));
  const g = canvas.getContext('2d');
  g.scale(2, 2);
  g.imageSmoothingEnabled = false;

  let tris = puzzle.tris.map((t) => t.slice());
  let flips = 0, sel = innerEdges(tris)[0], hintOn = false, won = false, busy = false;
  canvas.probe = () => ({ tris: tris.map((t) => t.slice()), sel, edges: innerEdges(tris), flips, won, busy }); // a read-only probe for the playtest bots
  const status = () => ctx.setStatus(T.status(Math.floor(minAngle(pts, tris)), flips, Math.max(0, limit - flips)));
  status();
  let finish;
  const done = new Promise((r) => { finish = r; });
  ctx.signal.addEventListener('abort', () => finish({ won: false, score: 0 }), { once: true });

  async function doFlip(key) {
    if (busy || won || !key) return;
    const next = flip(pts, tris, key);
    if (!next) { ctx.audio?.play?.('bump'); sayLine.textContent = T.cantFlip; return; }
    tris = next;
    flips++;
    ctx.audio?.play?.('cursor');
    const [a, b] = keyPts(key);
    // the new diagonal stays selected (the other two corners of the quad)
    sel = innerEdges(tris).find((k) => { const [c, d] = keyPts(k); return c !== a && c !== b && d !== a && d !== b && !innerEdges(puzzle.tris).includes(k); }) || sel;
    status();
    if (solved(pts, tris, target)) {
      won = true;
      ctx.attempts.succeed();
      ctx.audio?.play?.('questDone');
      sayLine.textContent = T.won;
      await ctx.sleep(1400);
      finish({ won: true, score: Math.max(0, 100 - Math.max(0, flips - lawson(pts, puzzle.tris).flips.length) * 5) });
      return;
    }
    if (flips >= limit) {
      busy = true;
      ctx.attempts.fail();
      sayLine.textContent = T.wiped;
      await ctx.sleep(1500);
      tris = puzzle.tris.map((t) => t.slice());
      flips = 0; busy = false;
      sel = innerEdges(tris)[0];
      status();
    }
  }
  // a tap picks the nearest inner edge; the frame's press (same tap, or A) flips it
  const pick = (e) => {
    const r = canvas.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * W, y = ((e.clientY - r.top) / r.height) * H;
    const k = nearestEdge(pts, innerEdges(tris), x, y);
    if (k) sel = k;
    else e.stopPropagation();
  };
  canvas.addEventListener('pointerdown', pick);
  const offPress = ctx.onPress(() => { doFlip(sel).catch(() => {}); });
  const offDir = ctx.onDir((d) => {
    const keys = innerEdges(tris);
    const i = keys.indexOf(sel);
    sel = keys[(i + (d === 'left' ? -1 : 1) + keys.length) % keys.length];
    ctx.audio?.play?.('cursor');
  });
  const offHint = ctx.onHint(() => { hintOn = true; });
  const offTick = ctx.onTick(() => { if (!innerEdges(tris).includes(sel)) [sel] = innerEdges(tris); draw(g, pts, tris, sel, hintOn, won); });
  try { return await done; } finally { offPress(); offDir(); offHint(); offTick(); canvas.removeEventListener('pointerdown', pick); }
}

export { canFlip };
