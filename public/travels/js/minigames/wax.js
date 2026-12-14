// ═══════════════════════════════════════════════
// LOCAL 1: WAX THE DECK (Tofino, Cox Bay) — rub
// wax in circles by pressing directions in a ring
// (up → right → down → left, or the reverse) at an
// even beat. Too fast, too slow, an uneven beat,
// reversing or skipping a side leaves a blob. Fill
// the coat with few enough blobs to pass. Also
// playable by rubbing circles on the board with a
// finger / mouse (quadrants → directions).
// Pure: createWax(), waxStep(state, dir, tMs), solve().
// ═══════════════════════════════════════════════

import { createSay, uiColors, roundRect, fmt, pickLine } from './frame.js';
import { oval } from './boardkit-b.js';
import { el } from '../ui/dom.js';
import { WAX_TEXT } from '../../data/story/minigames.js';

export const meta = { id: 'wax', title: WAX_TEXT.title, dpad: true };
export const TEXT = WAX_TEXT;

export const RING = ['up', 'right', 'down', 'left']; // clockwise
export const MIN_GAP = 150;     // ms — faster than this is a blob
export const MAX_GAP = 800;     // ms — slower than this (but not a rest) is a blob
export const REST_GAP = 1600;   // ms — a pause this long just restarts the circle
export const EVEN_RATIO = 2.2;  // beat may change by at most this factor between strokes
export const STROKES = 44;      // smooth strokes for a full coat (~11 circles)
export const MAX_BLOBS = 6;

export function createWax({ strokes = STROKES, maxBlobs = MAX_BLOBS } = {}) {
  return { last: null, lastT: 0, gap: 0, sense: 0, smooth: 0, blobs: 0, strokes, maxBlobs, total: 0, done: false, won: false, lost: false };
}

export const coverage = (w) => Math.min(1, w.smooth / w.strokes);
/** The direction the circle expects next (null before a sense is set). */
export function expectedNext(w) {
  if (!w.last || !w.sense) return null;
  return RING[(RING.indexOf(w.last) + w.sense + 4) % 4];
}

/**
 * Feed one direction press at time tMs.
 * → 'start' | 'rest' | 'smooth' | 'fast' | 'slow' | 'uneven' | 'reverse' | 'skip' (blobs) | 'done'
 */
export function waxStep(w, dir, tMs) {
  if (w.done) return 'done';
  const i = RING.indexOf(dir);
  if (i < 0) return 'start';
  w.total++;
  const prev = w.last, dt = tMs - w.lastT;
  w.last = dir; w.lastT = tMs;
  if (!prev) return 'start';
  if (dt >= REST_GAP) { w.sense = 0; w.gap = 0; return 'rest'; }
  const step = (i - RING.indexOf(prev) + 4) % 4; // 1 = clockwise, 3 = counter, 0 / 2 = same / skipped
  let res;
  if (step === 0 || step === 2) res = 'skip';
  else {
    const s = step === 1 ? 1 : -1;
    if (w.sense && s !== w.sense) res = 'reverse';
    w.sense = s;
  }
  if (!res) {
    if (dt < MIN_GAP) res = 'fast';
    else if (dt > MAX_GAP) res = 'slow';
    else if (w.gap && (dt > w.gap * EVEN_RATIO || dt * EVEN_RATIO < w.gap)) res = 'uneven';
  }
  if (step === 1 || step === 3) w.gap = dt;
  if (res) {
    w.blobs++;
    if (w.blobs > w.maxBlobs) { w.done = true; w.lost = true; }
    return res;
  }
  w.smooth++;
  if (w.smooth >= w.strokes) { w.done = true; w.won = true; }
  return 'smooth';
}

export const isBlob = (r) => r === 'fast' || r === 'slow' || r === 'uneven' || r === 'reverse' || r === 'skip';

/** Perfect play: clockwise at an even 350 ms beat. */
export function solve({ beatMs = 350 } = {}) {
  const w = createWax();
  let t = 0, k = 0;
  while (!w.done && k < 500) { waxStep(w, RING[k % 4], t); t += beatMs; k++; }
  return { won: w.won, blobs: w.blobs, ms: t, score: 100 };
}

/** Pointer angle around the board centre → direction (screen y grows down). */
export function quadrant(dx, dy) {
  if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? 'right' : 'left';
  return dy > 0 ? 'down' : 'up';
}

// ── drawing: 160×120, a surfboard deck seen from above ──
const W = 160, H = 120;
const GX = 16, GY = 7;             // coverage grid (cells along / across the deck)
const OFF_GUIDE = { up: [0, -12], right: [12, 0], down: [0, 12], left: [-12, 0] };
const OFF_PUCK = { up: [0, -9], right: [9, 0], down: [0, 9], left: [-9, 0] };
const NO_OFF = [0, 0];
function draw(surf, v) {
  const g = surf.begin(), c = uiColors();
  g.fillStyle = '#E6C593'; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 125; i++) {
    g.fillStyle = i % 3 ? '#D3AC79' : '#F6DAAC';
    oval(g, i * 47 % W, i * 73 % H, 0.6 + i % 3 * 0.5, 0.5, i); g.fill();
  }
  // Leash and swallowtail, with a cedar stringer under the wax.
  g.strokeStyle = '#294756'; g.lineWidth = 1.5;
  g.stroke(new Path2D('M25 60 Q2 55 10 83 C17 108 49 88 42 103 Q36 113 24 106'));
  g.fillStyle = '#294756'; roundRect(g, 17, 101, 10, 8, 2); g.fill();
  const deck = new Path2D('M14 43 Q97 13 149 60 Q97 107 14 77 L20 60Z');
  g.fillStyle = '#FAF2D2'; g.fill(deck);
  g.strokeStyle = '#16636B'; g.lineWidth = 3; g.stroke(deck);
  g.save(); g.clip(deck);
  for (const x of [26, 31, 124, 129]) {
    g.fillStyle = x % 2 ? '#D45C41' : '#439697';
    g.fillRect(x, 24, 3, 72);
  }
  g.fillStyle = '#A56D42'; g.fillRect(14, 59.5, 136, 1);
  for (let i = 0; i < v.cells.length; i++) {
    if (!v.cells[i]) continue;
    g.fillStyle = v.cells[i] > 1 ? '#E5CB73' : '#EFDE97';
    oval(g, 25 + Math.floor(i / GY) * 7, 42 + i % GY * 6, 5, 4, i); g.fill();
  }
  for (let i = 0; i < v.blobN; i++) {
    const b = v.blobs[i];
    g.fillStyle = c.brassDeep; oval(g, b.x, b.y, 3, 2.6); g.fill();
  }
  g.restore();
  g.strokeStyle = c.ink; g.lineWidth = 0.9; g.setLineDash([2, 2]);
  oval(g, v.cx, 60, 12, 12); g.stroke(); g.setLineDash([]);
  if (v.next) {
    const [dx, dy] = OFF_GUIDE[v.next];
    g.save(); g.translate(v.cx + dx, 60 + dy); g.rotate(Math.atan2(dy, dx));
    g.fillStyle = c.teal; g.fill(new Path2D('M6 0 L-1 -4 V-2 H-5 V2 H-1 V4Z')); g.restore();
  }
  const [dx, dy] = OFF_PUCK[v.puck] || NO_OFF;
  g.fillStyle = '#BF687B'; oval(g, v.cx + dx, 62 + dy, 5, 4); g.fill();
  g.fillStyle = '#F2ACAF'; oval(g, v.cx + dx, 60 + dy, 5, 4); g.fill();
  g.strokeStyle = c.ink; g.stroke();
  g.fillStyle = c.navy; roundRect(g, 5, 6, 150, 13, 4); g.fill();
  g.fillStyle = c.paper; roundRect(g, 9, 10, 82, 5, 2); g.fill();
  g.fillStyle = c.teal; g.fillRect(9, 10, 82 * v.cov, 5);
  for (let i = 0; i < v.maxBlobs; i++) {
    g.fillStyle = i < v.blobCount ? c.brass : c.navy;
    oval(g, 102 + i * 9, 12.5, 2.5, 2.5); g.fill(); g.strokeStyle = c.paper; g.stroke();
  }
}

export async function run(ctx) {
  const T = ctx.text || WAX_TEXT;
  let said = 0; // feedback pools (data) are taken in turn
  const opts = ctx.opts || {};
  const mk = () => createWax({ strokes: opts.strokes || STROKES, maxBlobs: opts.maxBlobs ?? MAX_BLOBS });
  let w = mk();

  const surf = ctx.surface({ w: W, h: H, className: 'wax-canvas', label: T.title });
  const canvas = surf.el;
  const say = createSay({ who: T.speaker, look: 'local1', text: T.line });
  ctx.body.append(el('div', { class: 'mg-stack wax' }, surf.stage, say.el));
  ctx.body.classList.add('is-ui');

  const BLOB_CAP = 32;
  const view = {
    cells: new Uint8Array(GX * GY), blobs: Array.from({ length: BLOB_CAP }, () => ({ x: 0, y: 0 })), blobN: 0,
    cx: 40, puck: null, next: 'up', cov: 0, blobCount: 0, maxBlobs: w.maxBlobs,
  };
  let busy = false, dirty = true;
  let finish;
  const done = new Promise((res) => { finish = res; });
  const onAbort = () => finish({ won: false, score: 0 });
  ctx.signal.addEventListener('abort', onAbort, { once: true });
  ctx.setStatus(T.ready);

  const centerFor = (cov) => 34 + Math.round(cov * 86);
  function paintStroke(dir) {
    // wax the 3×3 cells around the current circle centre on that side
    const gx0 = Math.round((view.cx - 22) / 7) + (dir === 'right' ? 1 : dir === 'left' ? -1 : 0);
    const gy0 = 3 + (dir === 'down' ? 1 : dir === 'up' ? -1 : 0);
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        const gx = gx0 + dx, gy = gy0 + dy;
        if (gx < 0 || gx >= GX || gy < 0 || gy >= GY) continue;
        const k = gx * GY + gy;
        view.cells[k] = Math.min(2, view.cells[k] + 1);
      }
    }
  }
  function input(dir) {
    if (busy || w.done) return;
    const r = waxStep(w, dir, performance.now());
    view.puck = dir;
    if (r === 'smooth') {
      paintStroke(dir);
      view.cx = centerFor(coverage(w));
      ctx.audio?.play?.('select');
      if (w.smooth % 4 === 0) ctx.setStatus(fmt(T.coverage, { pct: Math.round(coverage(w) * 100), b: w.blobs, max: w.maxBlobs }));
    } else if (isBlob(r)) {
      if (view.blobN < BLOB_CAP) { const b = view.blobs[view.blobN++]; b.x = view.cx + ((view.blobN * 7) % 19) - 9; b.y = 60 + ((view.blobN * 11) % 23) - 11; }
      ctx.audio?.play?.('back');
      ctx.setStatus(`${pickLine(T.blobs[r], said++)} ${fmt(T.coverage, { pct: Math.round(coverage(w) * 100), b: w.blobs, max: w.maxBlobs })}`);
    } else if (r === 'rest') ctx.setStatus(T.rest);
    view.next = expectedNext(w) || (w.sense === 0 && w.last ? null : 'up');
    view.cov = coverage(w); view.blobCount = Math.min(w.blobs, w.maxBlobs);
    dirty = true;
    if (w.done) over().catch(() => {});
  }
  async function over() {
    busy = true;
    if (w.won) {
      ctx.attempts.succeed();
      ctx.audio?.play?.('confirm');
      ctx.setStatus(fmt(T.coverage, { pct: 100, b: w.blobs, max: w.maxBlobs }), 'good');
      say.line.textContent = T.win;
      await ctx.sleep(1800);
      finish({ won: true, score: Math.max(0, 100 - w.blobs * 10) });
      return;
    }
    ctx.attempts.fail();
    ctx.setStatus(pickLine(T.tooMany, said++));
    await ctx.sleep(1500);
    w = mk();
    view.cells.fill(0); view.blobN = 0; view.cx = 40; view.puck = null; view.next = 'up'; view.cov = 0; view.blobCount = 0;
    dirty = true;
    busy = false;
    ctx.setStatus(T.ready);
  }

  const offDir = ctx.onDir((d) => input(d));
  // rub circles on the board: each new quadrant around the circle centre is a press
  let rubbing = false, lastQ = null;
  const toCanvas = (e) => {
    const { x, y } = surf.toLocal(e.clientX, e.clientY);
    return [x, y];
  };
  const onDown = (e) => { rubbing = true; lastQ = null; canvas.setPointerCapture?.(e.pointerId); onMove(e); };
  const onMove = (e) => {
    if (!rubbing) return;
    const [x, y] = toCanvas(e);
    const dx = x - view.cx, dy = y - 60;
    if (dx * dx + dy * dy < 9) return; // dead zone in the middle
    const q = quadrant(dx, dy);
    if (q !== lastQ) { lastQ = q; input(q); }
  };
  const onUp = () => { rubbing = false; };
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onUp);

  surf.draw = () => draw(surf, view);
  const offTick = ctx.onTick(() => {
    if (dirty) { surf.draw(); dirty = false; }
  });
  surf.draw();

  try {
    return await done;
  } finally {
    offDir(); offTick();
    canvas.removeEventListener('pointerdown', onDown);
    canvas.removeEventListener('pointermove', onMove);
    canvas.removeEventListener('pointerup', onUp);
    canvas.removeEventListener('pointercancel', onUp);
    ctx.signal.removeEventListener('abort', onAbort);
  }
}
