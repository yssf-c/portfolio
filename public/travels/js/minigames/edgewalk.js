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

import { createSay, uiColors, roundRect, canvasFont, fmt, pickLine } from './frame.js';
import { oval, loadArt } from './boardkit-b.js';
import { el } from '../ui/dom.js';
import { seededRng } from '../game/battle.js';
import { EDGEWALK_TEXT } from '../../data/story/minigames.js';

export const meta = { id: 'edgewalk', title: EDGEWALK_TEXT.title, hold: true };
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
const W = 160, H = 120, CX = 58, CY = 71, R = 40;
function draw(surf, sim, v, art) {
  const g = surf.begin(), c = uiColors();
  const extra = surf.h - H;
  g.fillStyle = '#497C96'; g.fillRect(0, 0, W, surf.h);
  g.translate(0, extra / 2);
  for (let i = 0; i < 10; i++) {
    g.fillStyle = '#84B7C2'; oval(g, i * 37 % W, 21 - i * 3, 5, 0.4); g.fill();
  }
  g.fillStyle = '#37536E'; g.fill(new Path2D('M0 32 L70 23 L92 29 L160 19 V155 H0Z'));
  for (let i = 0; i < 46 + extra / 3; i++) {
    const x = i * 37 % W, y = 35 + i * 29 % (90 + Math.floor(extra / 2)), h = 5 + i % 6 * 2;
    g.fillStyle = '#233D59'; g.fillRect(x, y, 10, h);
    g.fillStyle = '#58738A'; g.fillRect(x, y, 10, 3);
    g.fillStyle = '#EEC981';
    for (let k = 5; k < h; k += 3) g.fillRect(x + 2, y + k, 2 + k % 4, 1);
  }
  // Observation pod and the concentric rails above the city.
  for (const [r, y, width, color] of [[40, 75, 16, '#45596C'], [40, 71, 16, '#D3CFBB'], [46, 71, 1, '#B64C36'], [34, 71, 1, '#B64C36']]) {
    oval(g, CX, y, r, r * 0.8); g.strokeStyle = color; g.lineWidth = width; g.stroke();
  }
  for (let i = 0; i < 36; i++) {
    const a = i * Math.PI / 18;
    g.beginPath();
    for (const r of [35, 45]) g.lineTo(CX + r * Math.cos(a), CY + 0.8 * r * Math.sin(a));
    g.strokeStyle = '#9A988B'; g.lineWidth = 0.45; g.stroke();
  }
  g.fillStyle = '#273E54'; oval(g, CX, CY, 29, 23); g.fill();
  g.fillStyle = '#93B7BF'; oval(g, CX, CY - 5, 29, 23); g.fill();
  for (let i = 0; i < 12; i++) {
    const t = i * Math.PI / 6;
    g.beginPath(); g.moveTo(CX, CY - 5); g.lineTo(CX + 29 * Math.cos(t), CY - 5 + 23 * Math.sin(t));
    g.strokeStyle = '#537C90'; g.lineWidth = 1; g.stroke();
  }
  g.fillStyle = '#F0E5C9'; oval(g, CX, CY - 6, 18, 14); g.fill();
  g.fillStyle = c.ink; g.font = canvasFont(850, Math.max(7, surf.px(14)));
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(Math.floor(sim.pos) + '%', CX, CY - 6);
  g.fillStyle = c.scarf; g.fillRect(CX - 1, 33, 2, 12);
  function walker(pos, look, radius) {
    const t = -Math.PI / 2 + pos / RING * 2 * Math.PI;
    const dir = Math.abs(Math.sin(t)) > 0.7 ? (Math.sin(t) < 0 ? 'right' : 'left') : Math.cos(t) > 0 ? 'down' : 'up';
    const wobble = look === 'youssef' && sim.stagger > 0 && !v.reduced ? (v.blink ? 2 : -2) : 0;
    art?.figure(g, look, dir, v.reduced ? 0 : Math.floor(pos) % 3, CX + Math.cos(t) * radius + wobble, CY + Math.sin(t) * radius * 0.8, 18, surf.scale * surf.dpr);
  }
  walker(acePos(sim.t, sim.parMs), 'duelist_ace', R + 5);
  walker(sim.pos, 'youssef', R - 5);
  if (sim.phase === 'gust' && !v.reduced) {
    g.fillStyle = '#C4E9EE';
    for (let i = 0; i < 10; i++) {
      oval(g, (i * 47 + v.wind) % (W + 30) - 15, 28 + i * 29 % 85, 9, 0.5); g.fill();
    }
  }
  g.fillStyle = '#E7DBBF'; g.fillRect(121, 36, 2, 57);
  g.fillStyle = c.navy; roundRect(g, 116, 90, 12, 6, 2); g.fill();
  g.save(); g.translate(122, 37);
  const calm = sim.phase === 'calm', warn = sim.phase === 'warn';
  g.fillStyle = calm ? c.mint : warn ? c.brass : c.scarf;
  if (warn && v.blink && !v.reduced) g.rotate(0.2);
  g.fill(new Path2D(calm ? 'M0 0 Q12 5 10 24 L0 16Z' : warn ? 'M0 0 Q12 -6 24 4 L24 17 Q12 7 0 13Z' : 'M0 0 H32 L26 7 L32 14 H0Z'));
  g.restore();
  g.translate(0, -extra / 2);
  g.fillStyle = c.navy; g.fillRect(0, 0, W, 14);
  g.font = canvasFont(850, Math.max(6, surf.px(13)));
  g.fillStyle = c.brass; g.fillText(v.you + ' ' + clock(sim.t), 40, 7);
  g.fillStyle = c.paper; g.fillText(v.ace + ' ' + clock(sim.parMs), 120, 7);
}

export async function run(ctx) {
  const T = ctx.text || EDGEWALK_TEXT;
  let said = 0; // feedback pools (data) are taken in turn
  const opts = ctx.opts || {};
  const parMs = opts.parMs || PAR_MS;
  const baseSeed = opts.seed ?? 1;
  const reduced = !!ctx.reducedMotion;

  const surf = ctx.surface({ w: W, h: H, hRange: [120, 176], className: 'ew-canvas', label: T.title });
  const say = createSay({ who: T.speaker, look: 'duelist_ace', text: T.ready });
  ctx.body.append(el('div', { class: 'mg-stack ew' }, surf.stage, say.el));

  let tries = 0;
  let sim = createEdgewalk(baseSeed, { parMs });
  let holding = false, started = false, over = false, last = 0, lastPhase = 'calm';
  let art;
  loadArt().then((a) => { art = a; });
  const view = { blink: false, wind: 0, reduced, you: T.you, ace: T.ace };
  let finish;
  const done = new Promise((res) => { finish = res; });
  const onAbort = () => finish({ won: false, score: 0 });
  ctx.signal.addEventListener('abort', onAbort, { once: true });
  ctx.setStatus('');

  const offPress = ctx.onPress(() => { holding = true; if (!started && !over) { started = true; ctx.setStatus(T.walking); } });
  const offRelease = ctx.onRelease(() => { holding = false; if (started && !over && sim.phase !== 'calm') ctx.setStatus(T.braced); });

  async function end() {
    over = true;
    if (sim.won) {
      ctx.attempts.succeed();
      ctx.audio?.play?.('confirm');
      ctx.setStatus(`${clock(sim.finishMs)} / ${clock(parMs)}`, 'good');
      say.line.textContent = T.win;
      await ctx.sleep(2000);
      finish({ won: true, score: scoreFor(sim) });
      return;
    }
    ctx.attempts.fail();
    ctx.audio?.play?.('back');
    ctx.setStatus(`${clock(sim.finishMs)} / ${clock(parMs)}`);
    say.line.textContent = T.lose;
    await ctx.sleep(2200);
    tries++;
    sim = createEdgewalk(baseSeed + tries, { parMs });
    started = false; over = false; lastPhase = 'calm';
    say.line.textContent = T.ready;
    ctx.setStatus('');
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
    draw(surf, sim, view, art);
  });
  draw(surf, sim, view, art);

  try {
    return await done;
  } finally {
    offPress(); offRelease(); offTick();
    ctx.signal.removeEventListener('abort', onAbort);
  }
}
