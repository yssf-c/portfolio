// ═══════════════════════════════════════════════
// LOCAL 2: READ THE SETS (Tofino) — side view of
// the surf. Waves come in sets of three, then a
// lull. Press A to take a step toward the sandbar;
// standing in the impact zone when a wave breaks
// knocks you back to the beach (each knock is a
// fail, so the hint / skip appear). Reach the
// sandbar to win.
// Pure: waveAt(t, seed), isLull(t, seed),
// nextImpact(t, seed), createSets / stepSets, solve().
// ═══════════════════════════════════════════════

import { createSay, uiColors, roundRect, fmt, pickLine } from './frame.js';
import { oval, loadArt } from './boardkit-b.js';
import { el } from '../ui/dom.js';
import { SETS_TEXT } from '../../data/story/minigames.js';

export const meta = { id: 'sets', title: SETS_TEXT.title };
export const TEXT = SETS_TEXT;

export const WAVES_PER_SET = 3;
export const CYCLE_MS = 10000;     // one set + one lull
export const FIRST_MS = 2600;      // first wave of the first set breaks here
export const APPROACH_MS = 1800;   // a swell is visible this long before it breaks
export const IMPACT_MS = 500;      // the break knocks you over during this window
export const STEP_MS = 520;        // one step at most this often
export const SANDBAR = 7;          // positions: 0 beach, 1..6 impact zone, 7 sandbar
export const ZONE = [1, SANDBAR - 1];

/** Small integer hash → [0, 1) (stateless, so the schedule is a pure function of t). */
function hash01(seed, k) {
  let h = (Math.imul((seed | 0) ^ 0x9e3779b9, 0x85ebca6b) + Math.imul(k + 1, 0xc2b2ae35)) >>> 0;
  h ^= h >>> 16; h = Math.imul(h, 0x7feb352d) >>> 0; h ^= h >>> 15; h = Math.imul(h, 0x846ca68b) >>> 0; h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
/** Gap between the waves of set k (1.7 – 2.2 s). */
export const setGap = (k, seed = 1) => 1700 + Math.round(hash01(seed, k) * 500);
/** Break time of wave i (0..2) in set k. */
export const breakTime = (k, i, seed = 1) => FIRST_MS + k * CYCLE_MS + i * setGap(k, seed);

/**
 * Wave state at time t (ms). Fills and returns `out` (no allocation if you pass one):
 * { k, i, breakT, phase: 'approach' | 'impact' | 'none', p } — p is 0..1 through the phase.
 */
export function waveAt(t, seed = 1, out = {}) {
  out.k = -1; out.i = -1; out.breakT = 0; out.phase = 'none'; out.p = 0;
  const k0 = Math.max(0, Math.floor((t - FIRST_MS) / CYCLE_MS));
  for (let k = Math.max(0, k0 - 1); k <= k0 + 1; k++) {
    for (let i = 0; i < WAVES_PER_SET; i++) {
      const b = breakTime(k, i, seed);
      if (t >= b && t < b + IMPACT_MS) { out.k = k; out.i = i; out.breakT = b; out.phase = 'impact'; out.p = (t - b) / IMPACT_MS; return out; }
      if (t >= b - APPROACH_MS && t < b && out.phase === 'none') { out.k = k; out.i = i; out.breakT = b; out.phase = 'approach'; out.p = 1 - (b - t) / APPROACH_MS; }
    }
  }
  return out;
}

/** The earliest break whose impact window has not ended yet at time t. */
export function nextImpact(t, seed = 1) {
  const k0 = Math.max(0, Math.floor((t - FIRST_MS) / CYCLE_MS));
  for (let k = Math.max(0, k0 - 1); k <= k0 + 2; k++) {
    for (let i = 0; i < WAVES_PER_SET; i++) {
      const b = breakTime(k, i, seed);
      if (b + IMPACT_MS > t) return b;
    }
  }
  return Infinity;
}

/** True in the calm between the last break of a set and the next set's first swell. */
export function isLull(t, seed = 1) {
  if (t < FIRST_MS - APPROACH_MS) return false; // still watching before the first set
  const k = Math.floor((t - FIRST_MS) / CYCLE_MS);
  const lastEnd = breakTime(Math.max(0, k), WAVES_PER_SET - 1, seed) + IMPACT_MS;
  const nextStart = breakTime(k + 1, 0, seed) - APPROACH_MS;
  return k >= 0 && t >= lastEnd && t < nextStart;
}

export const inZone = (pos) => pos >= ZONE[0] && pos <= ZONE[1];

export function createSets(seed = 1) {
  return { seed, t: 0, pos: 0, cooldown: 0, knocks: 0, lastHit: -1, knocked: false, done: false, won: false, steps: 0 };
}

const scratch = {};
/** Advance by dtMs; `press` = A pressed this step. Sets sim.knocked on the step a wave hits you. */
export function stepSets(sim, dtMs, press) {
  if (sim.done) return sim;
  sim.t += Math.max(0, dtMs || 0);
  sim.cooldown -= dtMs;
  sim.knocked = false;
  if (press && sim.cooldown <= 0) {
    sim.pos++; sim.steps++; sim.cooldown = STEP_MS;
    if (sim.pos >= SANDBAR) { sim.pos = SANDBAR; sim.done = true; sim.won = true; return sim; }
  }
  const w = waveAt(sim.t, sim.seed, scratch);
  if (w.phase === 'impact' && w.breakT !== sim.lastHit && inZone(sim.pos)) {
    sim.lastHit = w.breakT;
    sim.pos = 0;
    sim.knocks++;
    sim.knocked = true;
  }
  return sim;
}

/** A patient walker: wait on the beach until the gap to the next break fits the whole walk. */
export function patientPolicy(sim) {
  if (sim.pos > 0) return true;
  const need = (SANDBAR - 1) * STEP_MS + 250;
  return nextImpact(sim.t, sim.seed) - sim.t > need;
}

export function playSets(seed = 1, policy = patientPolicy, { dtMs = 16, maxMs = 120000 } = {}) {
  const sim = createSets(seed);
  while (!sim.done && sim.t < maxMs) stepSets(sim, dtMs, policy(sim));
  return sim;
}

export function solve({ seed = 1 } = {}) {
  const sim = playSets(seed);
  return { won: sim.won && sim.knocks === 0, knocks: sim.knocks, ms: sim.t, score: 100 };
}

// ── drawing: 160×120 side view, beach left, sandbar right ──
const W = 160, H = 120, SEA_Y = 78;
const posX = (pos) => 22 + pos * 16;
const wave = {};

function draw(surf, sim, v, art) {
  const g = surf.begin(), c = uiColors(), density = surf.dpr * surf.scale;
  const extra = surf.h - H;
  g.fillStyle = '#B5DCE2'; g.fillRect(0, 0, W, surf.h);
  g.translate(0, extra * 0.54);
  // Gulls over the headlands.
  g.strokeStyle = '#39656B'; g.lineWidth = 0.7;
  for (const [x, y] of [[54, 33], [65, 27], [71, 31]]) {
    g.beginPath(); g.moveTo(x - 4, y); g.quadraticCurveTo(x - 2, y - 2, x, y);
    g.quadraticCurveTo(x + 2, y - 2, x + 4, y); g.stroke();
  }
  g.fillStyle = '#EFF2E3';
  for (const [x, y] of [[42, 21], [118, 14], [82, 32]]) {
    for (let i = -2; i <= 2; i++) {
      oval(g, x + i * 6, y, 9, 6 - Math.abs(i) * 2); g.fill();
    }
  }
  // Two headlands framing the channel at Cox Bay.
  for (const side of [1, -1]) {
    g.save();
    if (side < 0) { g.translate(W, 5); g.scale(-1, 1); }
    for (let i = 0; i < 44; i++) {
      const x = i * 1.55, y = 22 + i * 0.69 + Math.sin(i / 4) * 3;
      g.fillStyle = i % 3 ? '#447679' : '#39656B';
      g.beginPath(); g.moveTo(x, y); g.lineTo(x - 6, 56); g.lineTo(x + 6, 56); g.fill();
    }
    g.restore();
  }
  g.fillStyle = '#327589'; g.fillRect(0, 52, W, 68);
  g.fillStyle = '#3C929B'; g.fillRect(0, 64, W, 56);
  g.fillStyle = '#6CB5B2'; g.fillRect(0, 87, W, 33 + extra);
  for (let i = 0; i < 70 + extra / 2; i++) {
    g.fillStyle = i % 4 ? '#A0D6CC' : '#D5EBDA';
    oval(g, (i * 43 + v.ripple) % W, 53 + i * 17 % (66 + Math.floor(extra * 0.46)), 1 + i % 5, 0.42); g.fill();
  }
  for (const [x, y, rx, ry] of [[-6, 108, 45, 36], [151, 83, 29, 9]]) {
    for (const [pad, color] of [[3, '#DAF1E5'], [1.5, '#BD9468'], [0, '#E9C88E']]) {
      g.fillStyle = color; oval(g, x, y, rx + pad, ry + pad); g.fill();
    }
  }
  for (let i = 1; i < SANDBAR; i++) {
    g.fillStyle = v.showZone ? c.scarf : c.paper;
    oval(g, posX(i), SEA_Y + 3, 1.5, 0.85); g.fill();
  }
  art?.figure(g, 'local2', 'left', 0, 146, 81, 24, density);
  const w = waveAt(sim.t, sim.seed, wave);
  if (w.phase === 'approach') {
    const x = 150 - w.p * 92, h = 6 + w.p * 21;
    g.save(); g.translate(x, 81);
    g.beginPath(); g.moveTo(-24, 0); g.quadraticCurveTo(7, -3, -8, -h);
    g.bezierCurveTo(13, -h - 3, 14, 0, 42, 0);
    g.fillStyle = '#17647C'; g.fill();
    g.beginPath(); g.moveTo(-10, -h + 3); g.quadraticCurveTo(-4, -h - 7, 11, -h + 5);
    g.strokeStyle = '#E3F7EC'; g.lineCap = 'round'; g.lineWidth = 3; g.stroke();
    g.restore();
  } else if (w.phase === 'impact') {
    g.fillStyle = '#E3F7EC';
    for (let i = 0; i < 23; i++) {
      oval(g, 27 + i * 4.4, 80, 6, (5 + i % 5) * (1 - w.p)); g.fill();
    }
  }
  const wading = sim.pos > 0 && sim.pos < SANDBAR;
  art?.figure(g, 'youssef', 'right', sim.pos % 2, v.x, 80 + (v.tumble ? 3 : 0), 25, density);
  if (wading) { g.fillStyle = '#ABDDD3'; oval(g, v.x, 80, 8, 1.6); g.fill(); }
  g.translate(0, -extra * 0.54);
  g.fillStyle = c.navy; roundRect(g, 4, 4, 33, 11, 4); g.fill();
  for (let i = 0; i < WAVES_PER_SET; i++) {
    g.fillStyle = v.lull ? c.mint : i < v.broken ? c.brass : c.navy;
    oval(g, 11 + i * 9.5, 9.5, 2.7, 2.7); g.fill();
    g.strokeStyle = c.paper; g.lineWidth = 0.65; g.stroke();
  }
}

export async function run(ctx) {
  const T = ctx.text || SETS_TEXT;
  let said = 0; // feedback pools (data) are taken in turn
  const opts = ctx.opts || {};
  const reduced = !!ctx.reducedMotion;
  const sim = createSets(opts.seed ?? 1);

  const surf = ctx.surface({ w: W, h: H, hRange: [120, 186], className: 'sets-canvas', label: T.title });
  const say = createSay({ who: T.speaker, look: 'local2', text: T.line });
  ctx.body.append(el('div', { class: 'mg-stack sets' }, surf.stage, say.el));
  let art;
  loadArt().then((a) => { art = a; });
  const view = { x: posX(0), ripple: 0, tumble: 0, lull: false, broken: 0, showZone: false };

  let pressed = false, over = false, last = 0, lastPhase = '', lastLull = null;
  let finish;
  const done = new Promise((res) => { finish = res; });
  const onAbort = () => finish({ won: false, score: 0 });
  ctx.signal.addEventListener('abort', onAbort, { once: true });
  ctx.setStatus(T.ready);

  const offPress = ctx.onPress(() => { pressed = true; });
  const offDir = ctx.onDir((d) => { if (d === 'right' || d === 'up') pressed = true; });
  const offHint = ctx.onHint(() => { view.showZone = true; });

  async function win() {
    over = true;
    ctx.attempts.succeed();
    ctx.audio?.play?.('confirm');
    ctx.setStatus(fmt(T.steps, { n: sim.pos, total: SANDBAR }), 'good');
    say.line.textContent = T.win;
    await ctx.sleep(1800);
    finish({ won: true, score: Math.max(0, 100 - sim.knocks * 15) });
  }

  const offTick = ctx.onTick((now) => {
    const dt = last ? Math.min(50, now - last) : 16;
    last = now;
    if (!over) {
      const before = sim.steps;
      stepSets(sim, dt, pressed);
      pressed = false;
      if (sim.steps !== before) { ctx.audio?.play?.('select'); if (!sim.done) ctx.setStatus(fmt(T.steps, { n: sim.pos, total: SANDBAR })); }
      if (sim.knocked) {
        ctx.attempts.fail();
        ctx.audio?.play?.('back');
        ctx.setStatus(pickLine(T.knocked, said++));
        view.tumble = 700;
      }
      if (sim.done) win().catch(() => {});
      // set / lull read-out
      const w = waveAt(sim.t, sim.seed, wave);
      const lull = isLull(sim.t, sim.seed);
      if (w.phase === 'impact' && lastPhase !== 'impact') view.broken = w.i + 1;
      if (lull !== lastLull) {
        lastLull = lull;
        view.lull = lull;
        if (lull) { view.broken = WAVES_PER_SET; if (!sim.knocked && sim.pos === 0) ctx.setStatus(T.lull); }
        else if (sim.t > 500) { view.broken = 0; if (sim.pos === 0 && !view.tumble) ctx.setStatus(T.incoming); }
      }
      lastPhase = w.phase;
    }
    view.tumble = Math.max(0, view.tumble - dt);
    if (!reduced) view.ripple = (view.ripple + dt * 0.01) % W;
    const tx = posX(sim.pos);
    view.x = reduced ? tx : view.x + (tx - view.x) * Math.min(1, dt / (view.tumble ? 140 : 90));
    draw(surf, sim, view, art);
  });
  draw(surf, sim, view, art);

  try {
    return await done;
  } finally {
    offPress(); offDir(); offHint(); offTick();
    ctx.signal.removeEventListener('abort', onAbort);
  }
}
