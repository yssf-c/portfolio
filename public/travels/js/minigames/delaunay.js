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
import { createSay, uiColors } from './frame.js';
import { DELAUNAY_TEXT } from '../../data/story/ch6.js';
import { PUZZLE, innerEdges, canFlip, flip, minAngle, angles, best, solved, skinniest, keyPts, lawson, budget } from '../game/delaunay.js';

export const meta = { id: 'delaunay', title: DELAUNAY_TEXT.title, dpad: true, dpadDirs: ['left', 'right'], dpadA: true };
export const TEXT = DELAUNAY_TEXT;

// The board keeps the puzzle's own coordinates (160x120) edge to edge, so a
// tap maps straight onto it (the probe reports w/h for the bots).
const W = 160, H = 120;
const MARKER = '#2B3A67', HULL = '#1B2742', SEL = '#C8483C', DONE = '#1F8A7E';

/** Node: Lawson's flips solve it. */
export function solve({ puzzle = PUZZLE } = {}) {
  const { pts } = puzzle;
  const r = lawson(pts, puzzle.tris);
  return { won: solved(pts, r.tris, best(pts, puzzle.tris)), flips: r.flips.length };
}

/** The whiteboard: a white enamel board in a brushed frame, the graph in marker. */
function drawBoard(g, surf) {
  g.fillStyle = '#F4F6F4'; g.fillRect(0, 0, W, H);
  // ghosts of old lab sums, wiped but not quite gone (flat, low contrast)
  g.save();
  g.strokeStyle = 'rgba(120,136,160,0.10)'; g.lineWidth = surf.px(10); g.lineCap = 'round';
  g.beginPath(); g.moveTo(18, 20); g.quadraticCurveTo(60, 4, 118, 24); g.stroke();
  g.beginPath(); g.moveTo(40, 112); g.quadraticCurveTo(100, 92, 152, 108); g.stroke();
  g.restore();
  // the frame: aluminium lip with a darker inner edge, the marker tray along the bottom
  const f = surf.px(4);
  g.fillStyle = '#B8C0C8'; g.fillRect(0, 0, W, f); g.fillRect(0, 0, f, H); g.fillRect(W - f, 0, f, H); g.fillRect(0, H - f, W, f);
  g.fillStyle = '#8D97A3'; g.fillRect(f, f, W - 2 * f, surf.px(1)); g.fillRect(f, f, surf.px(1), H - 2 * f);
  g.fillStyle = '#DDE3E8'; g.fillRect(0, 0, W, surf.px(1));
}

function seg(g, p, q) { g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); g.stroke(); }

function draw(surf, pts, tris, sel, hintOn, won, flash, now, wiping) {
  const g = surf.begin();
  const c = uiColors();
  const px = surf.px;
  drawBoard(g, surf);
  if (wiping) g.globalAlpha = 0.35;
  // the skinniest triangle, shaded once the hint is up
  if (hintOn && !won) {
    const t = tris[skinniest(pts, tris)];
    g.fillStyle = 'rgba(200,72,60,0.20)';
    g.beginPath(); g.moveTo(...pts[t[0]]); g.lineTo(...pts[t[1]]); g.lineTo(...pts[t[2]]); g.closePath(); g.fill();
  }
  if (won) {
    g.fillStyle = 'rgba(31,138,126,0.10)';
    for (const t of tris) { g.beginPath(); g.moveTo(...pts[t[0]]); g.lineTo(...pts[t[1]]); g.lineTo(...pts[t[2]]); g.closePath(); g.fill(); }
  }
  const inner = new Set(innerEdges(tris));
  const drawn = new Set();
  g.lineCap = 'round'; g.lineJoin = 'round';
  // A broad, solid selection stroke under the active diagonal.
  if (sel && !won) {
    const [a, b] = keyPts(sel);
    g.strokeStyle = c.selected; g.lineWidth = px(12); seg(g, pts[a], pts[b]);
  }
  for (const t of tris) for (let k = 0; k < 3; k++) {
    const a = t[k], b = t[(k + 1) % 3];
    const key = a < b ? `${a}-${b}` : `${b}-${a}`;
    if (drawn.has(key)) continue;
    drawn.add(key);
    const on = key === sel && !won;
    const fresh = flash && flash.key === key && now < flash.until;
    g.strokeStyle = won ? DONE : on ? SEL : fresh ? DONE : inner.has(key) ? MARKER : HULL;
    g.lineWidth = px(on ? 4.5 : inner.has(key) ? 3 : 3.5);
    seg(g, pts[a], pts[b]);
  }
  // the smallest angle: a brass arc at its corner (it is what the puzzle is about)
  if (!won) {
    const t = tris[skinniest(pts, tris)];
    const an = angles(pts, t);
    let i = 0; for (let k = 1; k < 3; k++) if (an[k] < an[i]) i = k;
    const v = pts[t[i]], p1 = pts[t[(i + 1) % 3]], p2 = pts[t[(i + 2) % 3]];
    let a1 = Math.atan2(p1[1] - v[1], p1[0] - v[0]), a2 = Math.atan2(p2[1] - v[1], p2[0] - v[0]);
    let d = a2 - a1; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
    g.fillStyle = c.brass;
    g.beginPath(); g.moveTo(v[0], v[1]); g.arc(v[0], v[1], px(34), a1, a1 + d, d < 0); g.closePath(); g.fill();
    g.strokeStyle = HULL; g.lineWidth = px(1.5);
    g.beginPath(); g.arc(v[0], v[1], px(34), a1, a1 + d, d < 0); g.stroke();
  }
  // nodes: big ink dots with a paper ring, so they sit on top of every line
  for (const p of pts) {
    g.fillStyle = '#F4F6F4'; g.beginPath(); g.arc(p[0], p[1], px(7.5), 0, Math.PI * 2); g.fill();
    g.fillStyle = won ? DONE : HULL; g.beginPath(); g.arc(p[0], p[1], px(5.5), 0, Math.PI * 2); g.fill();
  }
  g.globalAlpha = 1;
}

function nearestEdge(pts, keys, x, y, tol = 10) {
  let bestK = null, d = Infinity;
  for (const k of keys) {
    const [a, b] = keyPts(k);
    const [x1, y1] = pts[a], [x2, y2] = pts[b];
    const L = (x2 - x1) ** 2 + (y2 - y1) ** 2;
    const u = Math.max(0, Math.min(1, ((x - x1) * (x2 - x1) + (y - y1) * (y2 - y1)) / L));
    const dd = Math.hypot(x - (x1 + u * (x2 - x1)), y - (y1 + u * (y2 - y1)));
    if (dd < d) { d = dd; bestK = k; }
  }
  return d <= tol ? bestK : null;
}

export async function run(ctx) {
  const T = ctx.text || TEXT;
  const puzzle = ctx.opts?.puzzle || PUZZLE;
  const { pts } = puzzle;
  const target = best(pts, puzzle.tris);
  const limit = budget(puzzle);
  const surf = ctx.surface({ w: W, h: H, className: 'dl-canvas', label: T.title });
  const canvas = surf.el;
  const say = createSay({ who: '', text: T.keys, look: 'researcher' });
  const sayLine = say.line;
  ctx.body.append(el('div', { class: 'mg-stack dl' }, surf.stage, say.el));
  canvas.classList.add('mg-canvas');

  let tris = puzzle.tris.map((t) => t.slice());
  let flips = 0, sel = innerEdges(tris)[0], hintOn = false, won = false, busy = false, wiping = false;
  canvas.probe = () => ({ tris: tris.map((t) => t.slice()), sel, edges: innerEdges(tris), flips, won, busy, w: W, h: H }); // a read-only probe for the playtest bots
  let flash = null, now = 0;
  const status = (tone) => ctx.setStatus(T.status(Math.floor(minAngle(pts, tris)), flips, Math.max(0, limit - flips)), tone);
  status();
  let finish;
  const done = new Promise((r) => { finish = r; });
  ctx.signal.addEventListener('abort', () => finish({ won: false, score: 0 }), { once: true });

  async function doFlip(key) {
    if (busy || won || !key) return;
    const next = flip(pts, tris, key);
    if (!next) { ctx.audio?.play?.('bump'); sayLine.textContent = T.cantFlip; status('bad'); return; }
    const previousEdges = innerEdges(tris);
    tris = next;
    sayLine.textContent = T.keys;
    flips++;
    ctx.audio?.play?.('cursor');
    // The flip replaces exactly one diagonal, including when undoing a move.
    sel = innerEdges(tris).find((k) => !previousEdges.includes(k));
    flash = { key: sel, until: now + 450 };
    status();
    if (solved(pts, tris, target)) {
      status('good');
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
      status('bad');
      wiping = true;
      await ctx.sleep(1500);
      wiping = false;
      tris = puzzle.tris.map((t) => t.slice());
      flips = 0; busy = false;
      sel = innerEdges(tris)[0];
      status();
    }
  }
  // a tap picks the nearest inner edge; the frame's press (same tap, or A) flips it
  const pick = (e) => {
    const { x, y } = surf.toLocal(e.clientX, e.clientY);
    const k = nearestEdge(pts, innerEdges(tris), x, y, Math.max(10, surf.px(22)));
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
  surf.draw = () => draw(surf, pts, tris, sel, hintOn, won, flash, now, wiping);
  const offTick = ctx.onTick((n) => { now = n; if (!innerEdges(tris).includes(sel)) [sel] = innerEdges(tris); surf.draw(); });
  try { return await done; } finally { offPress(); offDir(); offHint(); offTick(); canvas.removeEventListener('pointerdown', pick); }
}

export { canFlip };
