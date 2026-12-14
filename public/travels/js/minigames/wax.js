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

import { el } from '../ui/dom.js';
import { fmt, pickLine } from './frame.js';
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
const PAL = { sand: '#d8c08a', sand2: '#c9ad73', board: '#f2efe6', stringer: '#b9b2a0', rail: '#6aacb8', wax: '#fff6c8', wax2: '#efe2a0', blob: '#c9a24a', blob2: '#8f6f28', puck: '#f6d6e6', ring: '#c8aa76', guide: '#6aacb8' };

function boardRow(x) {
  // half-width of the board at x (pointy nose on the right)
  const t = (x - 14) / 132;
  if (t < 0 || t > 1) return 0;
  return Math.round(30 * Math.sqrt(Math.sin(Math.PI * Math.min(1, t * 1.08))) * (t > 0.82 ? 1 - (t - 0.82) * 2.4 : 1));
}

function draw(g, v) {
  g.fillStyle = PAL.sand; g.fillRect(0, 0, W, H);
  g.fillStyle = PAL.sand2;
  for (let i = 0; i < 40; i++) g.fillRect((i * 41) % W, (i * 23) % H, 1, 1);
  const cy = 60;
  for (let x = 14; x <= 146; x++) {
    const hw = boardRow(x);
    if (!hw) continue;
    g.fillStyle = PAL.rail; g.fillRect(x, cy - hw - 1, 1, hw * 2 + 2);
    g.fillStyle = PAL.board; g.fillRect(x, cy - hw, 1, hw * 2);
  }
  g.fillStyle = PAL.stringer; g.fillRect(16, cy, 128, 1);
  // wax cells
  for (let gx = 0; gx < GX; gx++) {
    for (let gy = 0; gy < GY; gy++) {
      const a = v.cells[gx * GY + gy];
      if (!a) continue;
      const x = 22 + gx * 7, y = cy - 21 + gy * 6;
      if (boardRow(x + 3) < Math.abs(y + 3 - cy) + 2) continue;
      g.fillStyle = a > 1 ? PAL.wax2 : PAL.wax;
      g.fillRect(x, y, 7, 6);
    }
  }
  for (let i = 0; i < v.blobN; i++) {
    const b = v.blobs[i];
    g.fillStyle = PAL.blob2; g.fillRect(b.x - 2, b.y - 1, 5, 4);
    g.fillStyle = PAL.blob; g.fillRect(b.x - 1, b.y - 2, 3, 4);
  }
  // circle guide + wax puck
  const px = v.cx, py = cy;
  g.fillStyle = PAL.ring;
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2;
    g.fillRect(Math.round(px + Math.cos(a) * 12), Math.round(py + Math.sin(a) * 12), 1, 1);
  }
  if (v.next && v.showGuide) {
    const o = OFF_GUIDE[v.next];
    g.fillStyle = PAL.guide; g.fillRect(px + o[0] - 2, py + o[1] - 2, 5, 5);
  }
  const off = OFF_PUCK[v.puck] || NO_OFF;
  g.fillStyle = PAL.puck; g.fillRect(px + off[0] - 3, py + off[1] - 3, 7, 7);
  g.fillStyle = '#d9a5bf'; g.fillRect(px + off[0] - 3, py + off[1] + 2, 7, 2);
  // HUD bars
  g.fillStyle = 'rgba(10,10,10,0.7)'; g.fillRect(4, 4, 70, 8);
  g.fillStyle = '#333'; g.fillRect(6, 6, 66, 4);
  g.fillStyle = '#6fd08a'; g.fillRect(6, 6, Math.round(66 * v.cov), 4);
  g.fillStyle = 'rgba(10,10,10,0.7)'; g.fillRect(W - 4 - v.maxBlobs * 6 - 2, 4, v.maxBlobs * 6 + 2, 8);
  for (let i = 0; i < v.maxBlobs; i++) { g.fillStyle = i < v.blobCount ? PAL.blob : '#3a3a3a'; g.fillRect(W - 4 - v.maxBlobs * 6 + i * 6, 6, 4, 4); }
}

/**
 * ctx.opts: { strokes = 44, maxBlobs = 6 }
 * Resolves { won: true, score } once a coat passes (too many blobs = fail + scrape).
 */
export async function run(ctx) {
  const T = ctx.text || WAX_TEXT;
  let said = 0; // feedback pools (data) are taken in turn
  const opts = ctx.opts || {};
  const reduced = !!ctx.reducedMotion;
  const mk = () => createWax({ strokes: opts.strokes || STROKES, maxBlobs: opts.maxBlobs ?? MAX_BLOBS });
  let w = mk();

  const canvas = el('canvas', { class: 'mg-canvas wax-canvas', width: W, height: H, role: 'img', 'aria-label': T.title });
  const say = el('p', { class: 'mg-say' }, el('span', { class: 'mg-say-who px', text: T.speaker }), el('span', { class: 'mg-say-line', text: T.line }));
  ctx.body.append(el('div', { class: 'mg-stack' }, canvas, say));
  ctx.body.classList.add('is-ui');
  const g = canvas.getContext('2d');

  const BLOB_CAP = 32;
  const view = {
    cells: new Uint8Array(GX * GY), blobs: Array.from({ length: BLOB_CAP }, () => ({ x: 0, y: 0 })), blobN: 0,
    cx: 40, puck: null, next: 'up', showGuide: true, cov: 0, blobCount: 0, maxBlobs: w.maxBlobs,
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
      ctx.setStatus(T.win);
      say.lastChild.textContent = T.win;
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
    const r = canvas.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H];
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
  const offHint = ctx.onHint(() => { view.showGuide = true; dirty = true; });

  let lastPulse = 0;
  const offTick = ctx.onTick((now) => {
    if (!reduced && now - lastPulse > 350) { lastPulse = now; view.showGuide = !view.showGuide || !w.last; dirty = true; }
    if (dirty) { draw(g, view); dirty = false; }
  });
  draw(g, view);

  try {
    return await done;
  } finally {
    offDir(); offTick(); offHint();
    canvas.removeEventListener('pointerdown', onDown);
    canvas.removeEventListener('pointermove', onMove);
    canvas.removeEventListener('pointerup', onUp);
    canvas.removeEventListener('pointercancel', onUp);
    ctx.signal.removeEventListener('abort', onAbort);
  }
}
