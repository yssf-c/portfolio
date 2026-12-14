// ═══════════════════════════════════════════════
// SEAWALL SPRINT (Vancouver) — a top-down 3-lane
// runner round the Stanley Park seawall. Dodge
// puddles, oncoming cyclists and one hopping goose,
// pass three slower joggers, and finish the lap
// before the sun touches the water.
// Pure + deterministic: createSeawall(seed) builds
// the course, step(sim, dtMs, input) advances it.
// ═══════════════════════════════════════════════

import { el } from '../ui/dom.js';
import { fmt, pickLine, uiColors } from './frame.js';
import { lg, rimFill, rr, oval, contact, mix, rgba, rng, loadArt } from './boardkit-b.js';
import { seededRng } from '../game/battle.js';
import { SEAWALL_TEXT } from '../../data/story/minigames.js';

export const meta = { id: 'seawall', title: SEAWALL_TEXT.title, dpad: true, dpadDirs: ['left', 'right'] };
export const TEXT = SEAWALL_TEXT;

export const LANES = 3;
export const LAP = 1000;           // course units
export const RUN_SPEED = 24;       // units / s → ~42 s clean
export const JOGGER_SPEED = 11;
export const CYCLIST_SPEED = 16;   // toward you
export const VIEW = 72;            // how far ahead things appear (units)
export const HIT_R = 3.5;          // collision half-length (units)
export const STUMBLE_MS = 1800;    // stopped after a hit
export const RAMP_MS = 600;        // back up to speed
export const SUNSET_MS = 50000;    // sun touches the water
export const GOOSE_HOP = 26;       // goose hops lanes when you are this close
const BLOCK_GAP = 4;               // stay this far behind a jogger you are stuck behind

/** Build a course. Rows are spaced so each one has a free lane and time to react. */
export function makeCourse(seed = 1) {
  const rng = seededRng(seed);
  const ri = (n) => Math.floor(rng() * n);
  const obs = [];
  const joggerAt = [LAP * 0.24, LAP * 0.5, LAP * 0.76];
  let d = 90, row = 0, j = 0;
  while (d < LAP - 40) {
    if (j < joggerAt.length && d >= joggerAt[j]) {
      obs.push({ kind: 'jogger', row, d0: d, lane: ri(LANES) });
      j++;
    } else {
      const r = rng();
      if (r < 0.34) {
        obs.push({ kind: 'puddle', row, d0: d, lane: ri(LANES) });
      } else if (r < 0.6) {
        const free = ri(LANES);
        for (let l = 0; l < LANES; l++) if (l !== free) obs.push({ kind: 'puddle', row, d0: d + (l % 2) * 3, lane: l });
      } else if (r < 0.86) {
        obs.push({ kind: 'cyclist', row, d0: d, lane: ri(LANES) });
      } else {
        const from = ri(LANES);
        const to = from === 1 ? (rng() < 0.5 ? 0 : 2) : 1;
        obs.push({ kind: 'goose', row, d0: d, lane: from, hopTo: to });
      }
    }
    row++;
    d += 58 + ri(30);
  }
  return obs;
}

export function createSeawall(seed = 1, { sunsetMs = SUNSET_MS } = {}) {
  const course = makeCourse(seed);
  return {
    seed, sunsetMs, t: 0, d: 0, lane: 1, speed: RUN_SPEED, stumble: 0, ramp: 0,
    hits: 0, lastHit: null, passed: 0, boxed: false, done: false, won: false, finishMs: 0,
    obs: course.map((o) => ({ ...o, d: o.d0, active: false, hit: false, hopped: false, passed: false })),
  };
}

/** Row distance of the previous row (cyclists only set off once you are past it). */
function prevRowD(sim, row) {
  let best = -Infinity;
  for (const o of sim.obs) if (o.row === row - 1) best = Math.max(best, o.d0);
  return best;
}

/**
 * Advance the sim. input: { left?:bool, right?:bool } — one-shot lane changes this step.
 * Returns the sim (mutated in place; no allocation on the hot path).
 */
export function step(sim, dtMs, input) {
  if (sim.done) return sim;
  const dt = Math.max(0, Math.min(100, dtMs || 0));
  sim.t += dt;
  if (input) {
    if (input.left && sim.lane > 0) sim.lane--;
    if (input.right && sim.lane < LANES - 1) sim.lane++;
  }
  // speed: stumble → ramp → full
  if (sim.stumble > 0) { sim.stumble -= dt; sim.speed = 0; if (sim.stumble <= 0) sim.ramp = RAMP_MS; }
  else if (sim.ramp > 0) { sim.ramp -= dt; sim.speed = RUN_SPEED * (1 - Math.max(0, sim.ramp) / RAMP_MS); }
  else sim.speed = RUN_SPEED;
  const s = dt / 1000;
  let nd = sim.d + sim.speed * s;
  sim.boxed = false;
  sim.lastHit = null;
  for (let i = 0; i < sim.obs.length; i++) {
    const o = sim.obs[i];
    if (!o.active) {
      if (o.d0 - sim.d <= VIEW && (o.kind !== 'cyclist' || sim.d >= prevRowD(sim, o.row) + HIT_R)) o.active = true;
      else continue;
    }
    if (o.kind === 'cyclist') o.d -= CYCLIST_SPEED * s;
    else if (o.kind === 'jogger') o.d += JOGGER_SPEED * s;
    else if (o.kind === 'goose' && !o.hopped && o.d - sim.d <= GOOSE_HOP) { o.lane = o.hopTo; o.hopped = true; }
    if (o.kind === 'jogger') {
      if (!o.passed && o.lane === sim.lane && nd > o.d - BLOCK_GAP && sim.d <= o.d) {
        nd = Math.max(sim.d, o.d - BLOCK_GAP);
        sim.boxed = true;
      }
      if (!o.passed && nd > o.d + 1) { o.passed = true; sim.passed++; }
      continue;
    }
    if (o.hit || o.lane !== sim.lane) continue;
    if (Math.abs(o.d - nd) <= HIT_R || (o.d > sim.d && o.d < nd)) {
      o.hit = true;
      sim.hits++;
      sim.lastHit = o.kind;
      sim.stumble = STUMBLE_MS;
      sim.ramp = 0;
      sim.speed = 0;
      nd = Math.max(sim.d, Math.min(nd, o.d - HIT_R));
    }
  }
  sim.d = nd;
  if (sim.d >= LAP) {
    sim.d = LAP; sim.done = true; sim.won = sim.t <= sim.sunsetMs; sim.finishMs = sim.t;
  } else if (sim.t >= sim.sunsetMs) {
    sim.done = true; sim.won = false; sim.finishMs = sim.t;
  }
  return sim;
}

export const sunAt = (sim) => Math.min(1, sim.t / sim.sunsetMs);

/** Will lane `l` collide with anything within `horizonMs`? (look-ahead used by solve) */
export function laneDanger(sim, l, horizonMs = 1500) {
  const h = horizonMs / 1000;
  for (const o of sim.obs) {
    if (o.hit || o.passed) continue;
    if (!o.active && o.d0 - sim.d > VIEW) continue;
    const lanes = o.kind === 'goose' && !o.hopped ? [o.lane, o.hopTo] : [o.lane];
    if (!lanes.includes(l)) continue;
    const rel = o.d - sim.d;
    const v = RUN_SPEED + (o.kind === 'cyclist' ? CYCLIST_SPEED : o.kind === 'jogger' ? -JOGGER_SPEED : 0);
    if (rel < -HIT_R) continue;
    if (rel - v * h <= HIT_R + BLOCK_GAP) return true;
  }
  return false;
}

/** A careful runner: stay put unless danger, then move to the nearest safe lane. */
export function safePolicy(sim) {
  if (!laneDanger(sim, sim.lane)) return null;
  const order = sim.lane === 1 ? [0, 2] : [1, sim.lane === 0 ? 2 : 0];
  for (const l of order) {
    // the middle lane is passed through on the way to the far side
    if (Math.abs(l - sim.lane) === 2 && laneDanger(sim, 1, 400)) continue;
    if (!laneDanger(sim, l)) return l < sim.lane ? 'left' : 'right';
  }
  return null;
}

export function playSeawall(seed = 1, policy = safePolicy, { dtMs = 16, sunsetMs = SUNSET_MS } = {}) {
  const sim = createSeawall(seed, { sunsetMs });
  const input = { left: false, right: false };
  let guard = 20000;
  while (!sim.done && guard--) {
    const m = policy(sim);
    input.left = m === 'left'; input.right = m === 'right';
    step(sim, dtMs, input);
  }
  return sim;
}

export function solve({ seed = 1 } = {}) {
  const sim = playSeawall(seed);
  return { won: sim.won, score: scoreFor(sim), hits: sim.hits, passed: sim.passed, finishMs: sim.finishMs };
}

export const scoreFor = (sim) => (sim.won ? Math.max(10, Math.round(100 * (1 - sim.finishMs / sim.sunsetMs) * 2) + 40 - sim.hits * 5) : 0);

// ── drawing: the seawall from above and behind (the field's own 3/4 view) ──
// Logical width 180; a taller board sees further up the path. Sea at the
// left, the stone wall, three lanes of path, the park's cedars at the right.
// Figures are D's field looks (youssef, jogger, cyclist, goose), trees C's.
const CW = 180;
const LANE_X = [76, 100, 124];
const PATH = [62, 138];
const FIG_H = 40;                       // a figure's 80 A cell, logical units

function layout(h) {
  const py = h - 34;                    // the runner's feet
  return { py, per: (py - 26) / VIEW }; // logical units per course unit
}

function drawScene(g, surf, sim, v, art) {
  const h = surf.h, { py, per } = layout(h);
  const scroll = sim.d * per;
  const sun = sunAt(sim);
  const dpu = surf.scale * surf.dpr;
  // the sea, warming as the sun goes down
  const sea = mix('#2F6E9A', '#6E6A8E', sun * 0.6);
  g.fillStyle = lg(g, 0, 0, 50, h, [mix(sea, '#9CC8E0', 0.25), sea, mix(sea, '#10263E', 0.35)], 0.5); g.fillRect(0, 0, 52, h);
  g.strokeStyle = rgba(mix('#CFE6F2', '#F6B98A', sun), 0.5); g.lineWidth = 1; g.lineCap = 'round';
  for (let i = 0; i < 16; i++) {
    const y = ((i * 37 + scroll * 0.5 + v.wave * 4) % (h + 20)) - 10, x = 6 + ((i * 23) % 36);
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 4, y - 2, x + 8, y); g.stroke();
  }
  // rocks at the foot of the wall
  const rk = (y0) => {
    const r = rng(Math.floor(y0) + 3);
    for (let k = 0; k < 2; k++) {
      const x = 42 + r() * 8, y = y0 + r() * 30, rx = 4 + r() * 3;
      rimFill(g, (c) => oval(c, x, y, rx, rx * 0.75), lg(g, x - rx, y - rx, x + rx, y + rx, ['#9AA3A8', '#6E777E', '#48525A']), '#323B44', 0.6, 0.8);
    }
  };
  for (let y = -(60 - (scroll % 60)); y < h; y += 60) rk(y + Math.floor(scroll / 60) * 0 + 4);
  // the wall: a cut-stone cap, joints scrolling with the run
  g.fillStyle = lg(g, 50, 0, 62, 0, ['#C9C3B4', '#ADA696', '#857E70'], 0.5); g.fillRect(50, 0, 12, h);
  g.strokeStyle = 'rgba(80,72,60,0.55)'; g.lineWidth = 0.8;
  for (let y = (scroll % 14) - 14; y < h; y += 14) { g.beginPath(); g.moveTo(50, y); g.lineTo(62, y); g.stroke(); }
  g.fillStyle = 'rgba(33,56,88,0.25)'; g.fillRect(62, 0, 3, h);
  // the path: pale aggregate, two painted lane lines
  g.fillStyle = lg(g, PATH[0], 0, PATH[1], 0, ['#B9B3A6', '#A8A296', '#958F84'], 0.5); g.fillRect(PATH[0], 0, PATH[1] - PATH[0], h);
  const r2 = rng(17);
  g.fillStyle = 'rgba(70,64,56,0.18)';
  for (let i = 0; i < 60; i++) { const y = (r2() * (h + 40) + scroll) % (h + 40) - 20; oval(g, PATH[0] + r2() * (PATH[1] - PATH[0]), y, 0.7, 0.7); g.fill(); }
  g.fillStyle = '#F2EEE2';
  for (let y = (scroll % 22) - 22; y < h; y += 22) { g.fillRect(87.4, y, 1.4, 12); g.fillRect(111.4, y, 1.4, 12); }
  // the wet sheen of the rain on the path's sea edge
  g.fillStyle = 'rgba(120,150,170,0.12)'; g.fillRect(PATH[0], 0, 8, h);
  // the park verge and its kerb
  g.fillStyle = '#7E7869'; g.fillRect(PATH[1], 0, 2, h);
  g.fillStyle = lg(g, 140, 0, CW, 0, ['#5A9E4C', '#4A8A44', '#3B723C'], 0.5); g.fillRect(PATH[1] + 2, 0, CW - PATH[1] - 2, h);
  // obstacles and runners, far to near (y-sorted)
  const items = [];
  for (const o of sim.obs) {
    if (!o.active || (o.hit && o.kind !== 'puddle')) continue;
    const y = py - (o.d - sim.d) * per;
    if (y < -30 || y > h + 20) continue;
    items.push({ o, y });
  }
  items.sort((p, q) => p.y - q.y);
  // puddles first (they're on the ground)
  for (const { o, y } of items) {
    if (o.kind !== 'puddle') continue;
    const x = LANE_X[o.lane];
    g.fillStyle = 'rgba(52,78,104,0.5)'; oval(g, x + 0.6, y + 0.8, 10, 4.2); g.fill();
    g.fillStyle = lg(g, x - 9, y - 3, x + 9, y + 3, ['#9FC3D9', '#6F9CBB', '#4D7A9C'], 0.5); oval(g, x, y, 9.4, 3.8); g.fill();
    g.strokeStyle = 'rgba(220,236,244,0.55)'; g.lineWidth = 0.8; g.beginPath(); g.ellipse(x - 2, y - 0.6, 4, 1.2, 0, Math.PI, Math.PI * 1.9); g.stroke();
  }
  const frameOf = (t) => [0, 1, 0, 2][Math.floor(t) % 4];
  const meY = py;
  let meDrawn = false;
  const drawMe = () => {
    meDrawn = true;
    contact(g, v.laneX, meY + 1, 7, 2.4);
    const f = sim.speed > 0 ? frameOf(sim.d / 2.2) : 0;
    if (sim.stumble > 0) { // knocked: a stagger, leaning off line (no blinking)
      g.save(); g.translate(v.laneX, meY); g.rotate(0.22); g.translate(-v.laneX, -meY);
      art?.figure(g, 'youssef', 'up', 0, v.laneX, meY, FIG_H, dpu); g.restore();
    } else art?.figure(g, 'youssef', 'up', f, v.laneX, meY, FIG_H, dpu);
  };
  for (const { o, y } of items) {
    if (o.kind === 'puddle') continue;
    if (!meDrawn && y > meY) drawMe();
    const x = LANE_X[o.lane];
    contact(g, x, y + 1, 7, 2.4);
    if (o.kind === 'cyclist') {
      art?.figure(g, 'cyclist', 'down', frameOf(v.t / 90), x, y, FIG_H, dpu);
      // the bicycle under them, seen from behind the bars: two thin wheels
      g.strokeStyle = '#2A2F38'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x, y - 2); g.lineTo(x, y + 6); g.stroke();
    } else if (o.kind === 'goose') {
      if (!o.hopped && o.hopTo !== o.lane) { // a stationary mark: where it will hop (§7 solid marker)
        const tx = LANE_X[o.hopTo], dir = Math.sign(tx - x);
        g.fillStyle = v.c.brass; g.strokeStyle = v.c.ink; g.lineWidth = surf.px(1.5);
        g.beginPath(); g.moveTo(x + dir * 9, y - 4); g.lineTo(x + dir * 15, y); g.lineTo(x + dir * 9, y + 4); g.closePath(); g.fill(); g.stroke();
      }
      art?.figure(g, 'goose', o.hopped ? (LANE_X[o.lane] > LANE_X[1] ? 'right' : 'left') : 'down', 0, x, y, FIG_H * 0.9, dpu);
    } else if (o.kind === 'jogger') {
      art?.figure(g, 'jogger', 'up', frameOf(o.d / 2.4), x, y, FIG_H, dpu, { alpha: o.passed ? 0.75 : 1 });
    }
  }
  if (!meDrawn) drawMe();
  // the park's trees along the right edge (C's cedars and pines), scrolling past
  const gap = 46;
  const first = Math.floor(-scroll / gap) - 1;
  for (let k = first; k < first + Math.ceil(h / gap) + 3; k++) {
    const y = k * gap + scroll + 30;
    if (y < -10 || y > h + 90) continue;
    const r = rng(k * 7 + 101);
    const x = 156 + r() * 18;
    contact(g, x, y, 16, 5, 0.36);
    if (art) art.object(g, r() < 0.55 ? art.O.CEDAR : art.O.PINE, x, y, 0.34 + r() * 0.06, dpu, { variant: k & 1 });
  }
  // rain mist (illustration weather; still when motion is reduced)
  if (!v.reduced) {
    g.strokeStyle = 'rgba(214,228,240,0.32)'; g.lineWidth = 0.7;
    for (let i = 0; i < 34; i++) {
      const x = (i * 37.3 + v.rain * 0.4) % CW, y = (i * 53.1 + v.rain * 1.9) % (h + 10) - 5;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x - 1, y + 5); g.stroke();
    }
  }
  // the evening light gathering on everything as the sun drops
  if (sun > 0.35) { g.fillStyle = `rgba(246,160,110,${((sun - 0.35) * 0.18).toFixed(3)})`; g.fillRect(0, 0, CW, h); }
}

/** Interface marks over the scene: the sunset inset (top left) and the lap strip (right). Flat. */
function drawMarks(g, surf, sim, v) {
  const c = v.c, sun = sunAt(sim), h = surf.h;
  // the sun over the water: a small framed view of the horizon, the sun sinking to it
  const x = surf.px(6), y = surf.px(10), w = Math.min(31, surf.px(56)), hh = w * 0.72;
  g.save();
  rr(g, x, y, w, hh, surf.px(4)); g.clip();
  g.fillStyle = mix('#F2B67A', '#E9746A', sun); g.fillRect(x, y, w, hh * 0.66);
  g.fillStyle = mix('#2F6E9A', '#4A4E7A', sun); g.fillRect(x, y + hh * 0.66, w, hh * 0.34);
  const sy = y + hh * 0.2 + sun * hh * 0.46;
  g.fillStyle = '#FFE08A'; g.beginPath(); g.arc(x + w / 2, sy, hh * 0.175, 0, Math.PI * 2); g.fill();
  g.restore();
  g.lineWidth = surf.px(1.5); g.strokeStyle = c.ink; rr(g, x, y, w, hh, surf.px(4)); g.stroke();
  // the lap: a solid strip up the right edge, a notch at the finish
  const lx = CW - surf.px(20), ly = surf.px(10), lw = surf.px(14), lh = h - surf.px(20);
  g.fillStyle = c.paper; rr(g, lx, ly, lw, lh, surf.px(2)); g.fill();
  const f = sim.d / LAP;
  g.fillStyle = c.teal; g.fillRect(lx, ly + lh * (1 - f), lw, lh * f);
  g.lineWidth = surf.px(1.5); g.strokeStyle = c.ink; rr(g, lx, ly, lw, lh, surf.px(2)); g.stroke();
}

function draw(surf, sim, v, art) {
  const g = surf.begin();
  g.clearRect(0, 0, surf.w, surf.h);
  v.c = uiColors();
  drawScene(g, surf, sim, v, art);
  drawMarks(g, surf, sim, v);
}

/**
 * ctx.opts: { seed = 1, sunsetMs = 50000 }
 * Resolves { won: true, score } when a lap beats the sunset (retries on loss).
 */
export async function run(ctx) {
  const T = ctx.text || SEAWALL_TEXT;
  let said = 0; // feedback pools (data) are taken in turn
  const opts = ctx.opts || {};
  const baseSeed = opts.seed ?? 1;
  const sunsetMs = opts.sunsetMs || SUNSET_MS;
  const reduced = !!ctx.reducedMotion;

  const surf = ctx.surface({ w: CW, h: 260, hRange: [200, 420], className: 'sw-canvas', label: T.title });
  const joggersEl = el('span', { class: 'swl-joggers' });
  const pips = el('span', { class: 'swl-pips', 'aria-hidden': 'true' }, [0, 1, 2].map(() => el('i')));
  ctx.body.append(el('div', { class: 'mg-stack swl' }, surf.stage, el('p', { class: 'swl-hud' }, joggersEl, pips)));
  let art = null;
  loadArt().then((a) => { art = a; });
  const paintHud = () => {
    joggersEl.textContent = fmt(T.joggers, { n: sim.passed });
    [...pips.children].forEach((p, i) => p.classList.toggle('is-on', i < sim.passed));
  };
  let tries = 0;
  let sim = createSeawall(baseSeed, { sunsetMs });
  let phase = 'ready'; // ready | run | over
  const input = { left: false, right: false };
  const view = { laneX: LANE_X[1], rain: 0, wave: 0, t: 0, reduced, c: null };
  surf.draw = () => draw(surf, sim, view, art);
  let last = 0, readyAt = 0, lastPassed = 0, msgUntil = 0;
  let finish;
  const done = new Promise((res) => { finish = res; });
  const onAbort = () => finish({ won: false, score: 0 });
  ctx.signal.addEventListener('abort', onAbort, { once: true });

  ctx.setStatus(T.ready);
  const startRun = () => { if (phase === 'ready') { phase = 'run'; ctx.setStatus(T.go); ctx.audio?.play?.('confirm'); } };
  const move = (d) => {
    if (phase === 'ready') startRun();
    if (phase !== 'run') return;
    if (d === 'left') input.left = true;
    else if (d === 'right') input.right = true;
  };
  const offDir = ctx.onDir((d) => move(d));
  const offPress = ctx.onPress(() => startRun());
  // tap the left / right half of the path
  const onPointer = (e) => {
    const p = surf.toLocal(e.clientX, e.clientY);
    if (p.x < 0) return;
    move(p.x < CW / 2 ? 'left' : 'right');
  };
  surf.el.addEventListener('pointerdown', onPointer);

  async function over() {
    phase = 'over';
    if (sim.won) {
      ctx.attempts.succeed();
      ctx.audio?.play?.('confirm');
      ctx.setStatus(T.win, 'good');
      await ctx.sleep(1400);
      finish({ won: true, score: scoreFor(sim) });
      return;
    }
    ctx.attempts.fail();
    ctx.audio?.play?.('back');
    ctx.setStatus(T.sunset, 'bad');
    await ctx.sleep(1600);
    tries++;
    sim = createSeawall(baseSeed + tries, { sunsetMs });
    lastPassed = 0;
    view.laneX = LANE_X[1];
    paintHud();
    ctx.setStatus(T.retry);
    phase = 'ready';
    readyAt = last;
  }

  const offTick = ctx.onTick((now) => {
    const dt = last ? Math.min(50, now - last) : 16;
    last = now;
    view.t = now;
    if (!reduced) { view.rain += dt * 0.06; view.wave += dt * 0.01; }
    if (phase === 'run') {
      step(sim, dt, input);
      input.left = false; input.right = false;
      if (sim.lastHit) { ctx.setStatus(pickLine(T.hits[sim.lastHit], said++), 'bad'); ctx.audio?.play?.('back'); msgUntil = now + 1500; }
      else if (sim.passed !== lastPassed) { lastPassed = sim.passed; paintHud(); ctx.setStatus(T.passed, 'good'); msgUntil = now + 1800; }
      else if (sim.boxed && now > msgUntil) { ctx.setStatus(T.boxed); msgUntil = now + 1200; }
      if (sim.done) over().catch(() => {});
    } else if (phase === 'ready' && readyAt && now - readyAt > 1200) {
      readyAt = 0; startRun();
    }
    const tx = LANE_X[sim.lane];
    view.laneX = reduced ? tx : view.laneX + (tx - view.laneX) * Math.min(1, dt / 60);
    draw(surf, sim, view, art);
  });
  paintHud();
  draw(surf, sim, view, art);

  try {
    return await done;
  } finally {
    offDir(); offPress(); offTick();
    surf.el.removeEventListener('pointerdown', onPointer);
    ctx.signal.removeEventListener('abort', onAbort);
  }
}
