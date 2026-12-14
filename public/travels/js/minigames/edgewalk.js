// ═══════════════════════════════════════════════
// EDGEWALK: 356 M (Toronto side quest) — race Tower
// Ace's clock round the CN Tower EdgeWalk ring.
// Hold A to walk; gusts are telegraphed by the flag
// snapping (WARN), then blow (GUST). Walking into a
// gust makes you wobble: shoved back and frozen for
// a moment. Let go to brace and the gust just holds
// you still. Beat Ace's par to win.
// Pure + seeded: makeGusts, gustPhase, createEdgewalk,
// stepEdgewalk, playEdgewalk, solve().
// ═══════════════════════════════════════════════

import { el } from '../ui/dom.js';
import { fmt, pickLine } from './frame.js';
import { seededRng } from '../game/battle.js';
import { EDGEWALK_TEXT } from '../../data/story/minigames.js';

export const meta = { id: 'edgewalk', title: EDGEWALK_TEXT.title };
export const TEXT = EDGEWALK_TEXT;

export const RING = 100;           // percent of the ring
export const WALK_SPEED = 5.5;     // % per second while holding A → ~18 s with no wind
export const WARN_MS = 700;        // flag snaps this long before a gust (you can still walk)
export const GUST_MS = 900;        // gust length (nobody moves during it)
export const STAGGER_MS = 1600;    // frozen after walking into a gust
export const PUSH = 5;             // % shoved back
export const PAR_MS = 35000;       // Tower Ace's record (opts.parMs)

/** Gust start times (ms) for a seed: one every 3.5 – 5.1 s after a calm opening. */
export function makeGusts(seed = 1, untilMs = 240000) {
  const rng = seededRng(seed);
  const out = [];
  let t = 3200 + Math.round(rng() * 800);
  while (t < untilMs) { out.push(t); t += GUST_MS + 2600 + Math.round(rng() * 1600); }
  return out;
}

/** 'calm' | 'warn' | 'gust' at time t; `from` is a search hint (index into gusts). */
export function gustPhase(gusts, t, from = 0) {
  for (let i = Math.max(0, from); i < gusts.length; i++) {
    const g = gusts[i];
    if (t < g - WARN_MS) return 'calm';
    if (t < g) return 'warn';
    if (t < g + GUST_MS) return 'gust';
  }
  return 'calm';
}

export function createEdgewalk(seed = 1, { parMs = PAR_MS } = {}) {
  return { seed, parMs, gusts: makeGusts(seed), gi: 0, t: 0, pos: 0, stagger: 0, phase: 'calm', hitGust: -1, wobbles: 0, wobbled: false, done: false, won: false, finishMs: 0 };
}

/** Advance by dtMs with A `holding`. Sets sim.wobbled on the step a gust catches you walking. */
export function stepEdgewalk(sim, dtMs, holding) {
  if (sim.done) return sim;
  const dt = Math.max(0, Math.min(100, dtMs || 0));
  sim.t += dt;
  sim.wobbled = false;
  while (sim.gi < sim.gusts.length && sim.t >= sim.gusts[sim.gi] + GUST_MS) sim.gi++;
  sim.phase = gustPhase(sim.gusts, sim.t, sim.gi);
  if (sim.stagger > 0) { sim.stagger -= dt; return finishCheck(sim); }
  if (sim.phase === 'gust') {
    if (holding && sim.hitGust !== sim.gi) {
      sim.hitGust = sim.gi;
      sim.pos = Math.max(0, sim.pos - PUSH);
      sim.stagger = STAGGER_MS;
      sim.wobbles++;
      sim.wobbled = true;
    }
    return finishCheck(sim); // nobody walks into a wall of wind
  }
  if (holding) sim.pos += WALK_SPEED * dt / 1000;
  return finishCheck(sim);
}
function finishCheck(sim) {
  if (sim.pos >= RING) { sim.pos = RING; sim.done = true; sim.finishMs = sim.t; sim.won = sim.t <= sim.parMs; }
  return sim;
}

/** Tower Ace's ghost position at time t (steady pace that finishes exactly on par). */
export const acePos = (t, parMs = PAR_MS) => Math.min(RING, (t / parMs) * RING);

/** Perfect reflexes: walk through the warning, let go just before the gust, walk the moment it ends. */
export const bracePolicy = (sim) => sim.phase === 'calm' || (sim.phase === 'warn' && sim.gusts[sim.gi] - sim.t > 40);
/** A human-ish walker: lets go `reactMs` after the flag snaps and walks again `reactMs` after the gust. */
export function reactPolicy(reactMs = 250) {
  return (sim) => {
    const g = sim.gusts[sim.gi];
    if (g === undefined) return true;
    if (sim.phase === 'warn') return sim.t < g - WARN_MS + reactMs;
    if (sim.phase === 'gust') return false;
    const prev = sim.gusts[sim.gi - 1];
    return prev === undefined || sim.t >= prev + GUST_MS + reactMs;
  };
}
/** Never lets go. */
export const carelessPolicy = () => true;

export function playEdgewalk(seed = 1, policy = bracePolicy, { dtMs = 16, parMs = PAR_MS, maxMs = 180000 } = {}) {
  const sim = createEdgewalk(seed, { parMs });
  while (!sim.done && sim.t < maxMs) {
    sim.phase = gustPhase(sim.gusts, sim.t, sim.gi);
    stepEdgewalk(sim, dtMs, policy(sim));
  }
  return sim;
}

export function solve({ seed = 1, parMs = PAR_MS } = {}) {
  const sim = playEdgewalk(seed, bracePolicy, { parMs });
  return { won: sim.won, finishMs: sim.finishMs, parMs, wobbles: sim.wobbles, score: scoreFor(sim) };
}

export const scoreFor = (sim) => (sim.won ? Math.min(100, 50 + Math.round((sim.parMs - sim.finishMs) / 200)) : 0);

export const clock = (ms) => {
  const s = Math.max(0, ms) / 1000;
  return `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}.${Math.floor((s * 10) % 10)}`;
};

// ── drawing: 160×120 — the ring from above, the flag, both clocks ──
const W = 160, H = 120, CX = 58, CY = 66, R = 40;
const FONT = '8px "Press Start 2P", monospace';
const PAL = { sky: '#14213d', sky2: '#1d2f52', city: '#24324f', lit: '#f2c14e', lake: '#1a3a5a', deck: '#8a8f9c', deckDark: '#5d6370', pod: '#c9ced6', podDark: '#7a808a', me: '#e8742a', ace: '#6aacb8', flagPole: '#c9ced6', calm: '#5a9a6a', warn: '#f2c14e', gust: '#c0392b', text: '#e8e0d2', wind: 'rgba(220,235,255,0.5)' };

function draw(g, sim, v) {
  g.fillStyle = PAL.sky; g.fillRect(0, 0, W, H);
  g.fillStyle = PAL.lake; g.fillRect(0, 0, W, 30);
  g.fillStyle = PAL.sky2; g.fillRect(0, 30, W, 2);
  // city blocks far below
  g.fillStyle = PAL.city;
  for (let i = 0; i < 14; i++) g.fillRect((i * 23) % W, 36 + ((i * 37) % 70), 8 + (i % 3) * 4, 6 + (i % 4) * 3);
  g.fillStyle = PAL.lit;
  for (let i = 0; i < 18; i++) g.fillRect((i * 29 + 5) % W, 38 + ((i * 41) % 72), 1, 1);
  // the ring (deck) and the pod in the middle
  for (let a = 0; a < 64; a++) {
    const t = (a / 64) * Math.PI * 2;
    const x = Math.round(CX + Math.cos(t) * R), y = Math.round(CY + Math.sin(t) * R * 0.8);
    g.fillStyle = PAL.deckDark; g.fillRect(x - 3, y - 2, 6, 5);
    g.fillStyle = PAL.deck; g.fillRect(x - 3, y - 3, 6, 4);
  }
  g.fillStyle = PAL.podDark; g.fillRect(CX - 26, CY - 20, 52, 40);
  g.fillStyle = PAL.pod; g.fillRect(CX - 24, CY - 22, 48, 38);
  g.fillStyle = PAL.podDark; for (let x = CX - 22; x < CX + 22; x += 6) g.fillRect(x, CY - 18, 3, 4);
  // finish marker at the start line (top of the ring)
  g.fillStyle = PAL.text; g.fillRect(CX - 1, CY - R * 0.8 - 6, 2, 6);
  // walkers: angle runs clockwise from the top
  const dot = (pos, color, wob) => {
    const t = -Math.PI / 2 + (pos / RING) * Math.PI * 2;
    const x = Math.round(CX + Math.cos(t) * R + wob), y = Math.round(CY + Math.sin(t) * R * 0.8);
    g.fillStyle = '#10131a'; g.fillRect(x - 3, y - 6, 6, 8);
    g.fillStyle = color; g.fillRect(x - 2, y - 5, 4, 6);
  };
  dot(acePos(sim.t, sim.parMs), PAL.ace, 0);
  dot(sim.pos, PAL.me, sim.stagger > 0 && !v.reduced ? (v.blink ? 2 : -2) : 0);
  // wind streaks during a gust
  if (sim.phase === 'gust' && !v.reduced) {
    g.fillStyle = PAL.wind;
    for (let i = 0; i < 12; i++) g.fillRect(((i * 47 + v.wind) % (W + 30)) - 30, 34 + ((i * 29) % 80), 14, 1);
  }
  // flag (right side): limp when calm, flicking on warn, straight out in a gust
  const fx = 132, fy = 38;
  g.fillStyle = PAL.flagPole; g.fillRect(fx, fy, 2, 46);
  const col = sim.phase === 'gust' ? PAL.gust : sim.phase === 'warn' ? PAL.warn : PAL.calm;
  g.fillStyle = col;
  if (sim.phase === 'calm') { g.fillRect(fx + 2, fy + 1, 4, 12); g.fillRect(fx + 6, fy + 4, 2, 9); }
  else if (sim.phase === 'warn') { const k = v.blink ? 0 : 3; g.fillRect(fx + 2, fy + 1, 10, 5); g.fillRect(fx + 12, fy + 1 + k, 6, 5); }
  else { g.fillRect(fx + 2, fy + 1, 20, 6); g.fillRect(fx - 8 + 30, fy + 2, 4, 4); }
  g.fillStyle = 'rgba(0,0,0,0.6)'; g.fillRect(fx - 10, fy + 50, 26, 10);
  g.fillStyle = col; g.fillRect(fx - 8, fy + 52, 22, 6);
  // clocks
  g.font = FONT; g.textBaseline = 'top'; g.textAlign = 'left';
  g.fillStyle = 'rgba(0,0,0,0.7)'; g.fillRect(2, 2, W - 4, 22);
  g.fillStyle = PAL.me; g.fillText(`${v.you} ${clock(sim.t)}`, 5, 4);
  g.fillStyle = PAL.ace; g.fillText(`${v.ace} ${clock(sim.parMs)}`, 5, 14);
  g.fillStyle = PAL.text; g.textAlign = 'right'; g.fillText(`${Math.floor(sim.pos)}%`, W - 5, 9);
}

/**
 * ctx.opts: { seed = 1, parMs = 35000 }
 * Resolves { won: true, score } on a lap under par (slower laps are fails; run it back).
 */
export async function run(ctx) {
  const T = ctx.text || EDGEWALK_TEXT;
  let said = 0; // feedback pools (data) are taken in turn
  const opts = ctx.opts || {};
  const parMs = opts.parMs || PAR_MS;
  const baseSeed = opts.seed ?? 1;
  const reduced = !!ctx.reducedMotion;

  // The 8 px font reads small on a 160×120 canvas, so this one draws at 2× (320×240)
  const canvas = el('canvas', { class: 'mg-canvas ew-canvas', width: W * 2, height: H * 2, role: 'img', 'aria-label': T.title });
  const sayLine = el('span', { class: 'mg-say-line', text: T.ready });
  const say = el('p', { class: 'mg-say' }, el('span', { class: 'mg-say-who px', text: T.speaker }), sayLine);
  ctx.body.append(el('div', { class: 'mg-stack' }, canvas, say));
  const g = canvas.getContext('2d');
  g.scale(2, 2);
  g.imageSmoothingEnabled = false;

  let tries = 0;
  let sim = createEdgewalk(baseSeed, { parMs });
  let holding = false, started = false, over = false, last = 0, lastPhase = 'calm';
  const view = { blink: false, wind: 0, reduced, you: T.you, ace: T.ace };
  let finish;
  const done = new Promise((res) => { finish = res; });
  const onAbort = () => finish({ won: false, score: 0 });
  ctx.signal.addEventListener('abort', onAbort, { once: true });
  ctx.setStatus(T.instructions);

  const offPress = ctx.onPress(() => { holding = true; if (!started && !over) { started = true; ctx.setStatus(T.walking); } });
  const offRelease = ctx.onRelease(() => { holding = false; if (started && !over && sim.phase !== 'calm') ctx.setStatus(T.braced); });
  const offHint = ctx.onHint(() => { sayLine.textContent = T.hint; });

  async function end() {
    over = true;
    if (sim.won) {
      ctx.attempts.succeed();
      ctx.audio?.play?.('confirm');
      ctx.setStatus(T.win);
      sayLine.textContent = T.win;
      await ctx.sleep(2000);
      finish({ won: true, score: scoreFor(sim) });
      return;
    }
    ctx.attempts.fail();
    ctx.audio?.play?.('back');
    ctx.setStatus(`${clock(sim.finishMs)} / ${clock(parMs)}`);
    sayLine.textContent = T.lose;
    await ctx.sleep(2200);
    tries++;
    sim = createEdgewalk(baseSeed + tries, { parMs });
    started = false; over = false; lastPhase = 'calm';
    sayLine.textContent = T.ready;
    ctx.setStatus(T.instructions);
  }

  const offTick = ctx.onTick((now) => {
    const dt = last ? Math.min(50, now - last) : 16;
    last = now;
    view.blink = ((now / 110) | 0) % 2 === 0;
    if (!reduced) view.wind = (view.wind + dt * 0.25) % (W + 30);
    if (started && !over) {
      stepEdgewalk(sim, dt, holding);
      if (sim.phase !== lastPhase) {
        if (sim.phase === 'warn') { ctx.setStatus(T.warn); ctx.audio?.play?.('select'); }
        else if (sim.phase === 'gust') ctx.setStatus(holding ? T.gust : T.braced);
        else ctx.setStatus(T.walking);
        lastPhase = sim.phase;
      }
      if (sim.wobbled) { ctx.setStatus(pickLine(T.wobble, said++)); ctx.audio?.play?.('back'); }
      // ran past Ace's time: no point finishing the lap
      if (!sim.done && sim.t > parMs) { sim.done = true; sim.won = false; sim.finishMs = sim.t; }
      if (sim.done) end().catch(() => {});
    }
    draw(g, sim, view);
  });
  draw(g, sim, view);
  document.fonts?.load?.(FONT).then(() => draw(g, sim, view), () => {});

  try {
    return await done;
  } finally {
    offPress(); offRelease(); offHint(); offTick();
    ctx.signal.removeEventListener('abort', onAbort);
  }
}
