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

import { el } from '../ui/dom.js';
import { fmt, pickLine } from './frame.js';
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
const PAL = { sky: '#9fb7c9', sky2: '#c3d2dc', cloud: '#e6edf1', sea: '#2d5f7a', sea2: '#3d7896', sand: '#d8c08a', sand2: '#b99f69', foam: '#f2f6f8', crest: '#bfe0ec', me: '#f2c14e', meDark: '#7a5a1a', skin: '#e0b080', local: '#e8742a', zone: 'rgba(192,96,80,0.25)' };
const wave = {};

function draw(g, sim, v) {
  g.fillStyle = PAL.sky; g.fillRect(0, 0, W, SEA_Y);
  g.fillStyle = PAL.sky2; g.fillRect(0, SEA_Y - 18, W, 18);
  g.fillStyle = PAL.cloud; g.fillRect(20, 14, 24, 4); g.fillRect(26, 11, 12, 3); g.fillRect(104, 22, 30, 4);
  // sea + beach + sandbar
  g.fillStyle = PAL.sea; g.fillRect(0, SEA_Y, W, H - SEA_Y);
  g.fillStyle = PAL.sea2;
  for (let x = 0; x < W; x += 8) g.fillRect((x + (v.ripple | 0)) % W, SEA_Y + 4 + (x % 3) * 6, 4, 1);
  g.fillStyle = PAL.sand; g.fillRect(0, SEA_Y + 2, 30, H - SEA_Y);
  g.fillStyle = PAL.sand2; g.fillRect(0, SEA_Y + 2, 30, 1);
  g.fillStyle = PAL.sand; g.fillRect(posX(SANDBAR) - 8, SEA_Y + 6, 30, 4);
  g.fillStyle = PAL.sand2; g.fillRect(posX(SANDBAR) - 8, SEA_Y + 10, 30, 1);
  // impact zone tint
  if (v.showZone) { g.fillStyle = PAL.zone; g.fillRect(posX(1) - 6, SEA_Y, posX(SANDBAR - 1) - posX(1) + 12, 4); }
  // wave
  const w = waveAt(sim.t, sim.seed, wave);
  if (w.phase === 'approach') {
    const x = W - w.p * (W - posX(4)) * 0.75;
    const hgt = 4 + Math.round(w.p * 14);
    g.fillStyle = PAL.sea2; g.fillRect(x - 10, SEA_Y - hgt, 26, hgt + 2);
    g.fillStyle = PAL.crest; g.fillRect(x - 10, SEA_Y - hgt, 26, 2);
  } else if (w.phase === 'impact') {
    const reach = posX(0) + (1 - w.p) * 8;
    g.fillStyle = PAL.foam;
    for (let x = reach; x < posX(SANDBAR) - 6; x += 4) g.fillRect(x | 0, SEA_Y - 10 + ((x * 7) % 5) + Math.round(w.p * 6), 4, 12 - Math.round(w.p * 6));
  }
  // set counter: three pips, lit as each wave of the set breaks
  g.fillStyle = 'rgba(10,10,10,0.6)'; g.fillRect(4, 4, 24, 8);
  for (let i = 0; i < WAVES_PER_SET; i++) { g.fillStyle = v.lull ? '#5a9a6a' : i < v.broken ? PAL.foam : '#3a4a55'; g.fillRect(6 + i * 7, 6, 5, 4); }
  // Local 2 on the sandbar
  const lx = posX(SANDBAR) + 10;
  g.fillStyle = PAL.local; g.fillRect(lx - 2, SEA_Y - 4, 5, 7);
  g.fillStyle = PAL.skin; g.fillRect(lx - 1, SEA_Y - 7, 3, 3);
  g.fillRect(lx + (v.wave ? 3 : -3), SEA_Y - 9, 1, 4);
  // me
  const mx = Math.round(v.x), my = SEA_Y - 5 + (sim.knocked || v.tumble > 0 ? 3 : 0);
  g.fillStyle = PAL.meDark; g.fillRect(mx - 2, my + 4, 2, 4); g.fillRect(mx + 1, my + 4, 2, 4);
  g.fillStyle = v.tumble > 0 && v.blink ? '#fff' : PAL.me; g.fillRect(mx - 3, my - 2, 6, 6);
  g.fillStyle = PAL.skin; g.fillRect(mx - 2, my - 5, 4, 3);
  // waterline over the legs when wading
  if (sim.pos > 0 && sim.pos < SANDBAR) { g.fillStyle = 'rgba(45,95,122,0.8)'; g.fillRect(mx - 4, SEA_Y + 2, 9, 3); }
}

/**
 * ctx.opts: { seed = 1 }
 * Resolves { won: true, score } on reaching the sandbar.
 */
export async function run(ctx) {
  const T = ctx.text || SETS_TEXT;
  let said = 0; // feedback pools (data) are taken in turn
  const opts = ctx.opts || {};
  const reduced = !!ctx.reducedMotion;
  const sim = createSets(opts.seed ?? 1);

  const canvas = el('canvas', { class: 'mg-canvas sets-canvas', width: W, height: H, role: 'img', 'aria-label': T.title });
  const say = el('p', { class: 'mg-say' }, el('span', { class: 'mg-say-who px', text: T.speaker }), el('span', { class: 'mg-say-line', text: T.line }));
  ctx.body.append(el('div', { class: 'mg-stack' }, canvas, say));
  const g = canvas.getContext('2d');
  const view = { x: posX(0), ripple: 0, tumble: 0, blink: false, wave: false, lull: false, broken: 0, showZone: false };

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
    ctx.setStatus(T.win);
    say.lastChild.textContent = T.win;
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
    view.blink = ((now / 120) | 0) % 2 === 0;
    view.wave = ((now / 400) | 0) % 2 === 0;
    if (!reduced) view.ripple = (view.ripple + dt * 0.01) % W;
    const tx = posX(sim.pos);
    view.x = reduced ? tx : view.x + (tx - view.x) * Math.min(1, dt / (view.tumble ? 140 : 90));
    draw(g, sim, view);
  });
  draw(g, sim, view);

  try {
    return await done;
  } finally {
    offPress(); offDir(); offHint(); offTick();
    ctx.signal.removeEventListener('abort', onAbort);
  }
}
