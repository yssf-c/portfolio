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
import { fmt, pickLine } from './frame.js';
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

// ── drawing: 160×120, path runs up the screen ──
const CW = 160, CH = 120;
const PY = 100;                 // runner's y
const PX_PER = (PY - 8) / VIEW; // pixels per course unit
const LANE_X = [64, 80, 96];
const PAL = {
  sea: '#1d3d5c', sea2: '#2b5577', wall: '#8b8a86', wallDark: '#5d5c59', path: '#4a4b50', line: '#6c6d72',
  grass: '#2c4a2a', tree: '#1c3320', tree2: '#25462a', trunk: '#4a3322', puddle: '#5f8fb5', puddle2: '#8fb8d8',
  bike: '#d3423a', rider: '#f0c890', goose: '#e9e4d6', gooseHead: '#1b1b1b', beak: '#e8742a',
  me: '#f2c14e', meDark: '#a77d22', jog: '#6fd0e8', jog2: '#3a8aa0', sky: '#e8a25a', sun: '#ffd166', water: '#2b5577', rain: 'rgba(200,220,240,0.35)',
};

function drawRunner(g, x, y, c1, c2, phase) {
  g.fillStyle = c2; g.fillRect(x - 2, y + 2 + (phase ? 1 : 0), 2, 3); g.fillRect(x + 1, y + 2 + (phase ? 0 : 1), 2, 3);
  g.fillStyle = c1; g.fillRect(x - 3, y - 3, 6, 5);
  g.fillStyle = PAL.rider; g.fillRect(x - 2, y - 6, 4, 3);
}

function draw(g, sim, v) {
  const scroll = sim.d * PX_PER;
  // sea (left) + seawall + path + grass/trees (right)
  g.fillStyle = PAL.sea; g.fillRect(0, 0, 48, CH);
  g.fillStyle = PAL.sea2;
  for (let y = 0; y < CH; y += 10) { const o = ((y * 7 + scroll * 0.4 + v.wave) | 0) % 40; g.fillRect(o % 44, (y + (scroll | 0)) % CH, 6, 1); }
  g.fillStyle = PAL.wallDark; g.fillRect(48, 0, 4, CH);
  g.fillStyle = PAL.wall; g.fillRect(52, 0, 4, CH);
  g.fillStyle = PAL.path; g.fillRect(56, 0, 48, CH);
  g.fillStyle = PAL.line;
  for (let y = -12; y < CH; y += 12) { const yy = (y + (scroll % 12)) | 0; g.fillRect(72, yy, 1, 6); g.fillRect(88, yy, 1, 6); }
  g.fillStyle = PAL.grass; g.fillRect(104, 0, CW - 104, CH);
  for (let i = 0; i < 8; i++) {
    const y = ((i * 31 + scroll * 1.0) % 150) - 20;
    const x = 112 + ((i * 13) % 36);
    g.fillStyle = PAL.trunk; g.fillRect(x + 3, y + 8, 2, 5);
    g.fillStyle = i % 2 ? PAL.tree : PAL.tree2; g.fillRect(x, y, 9, 9); g.fillRect(x + 2, y - 3, 5, 3);
  }
  // obstacles
  for (const o of sim.obs) {
    if (!o.active || o.hit && o.kind !== 'puddle') continue;
    const y = PY - (o.d - sim.d) * PX_PER;
    if (y < -10 || y > CH + 10) continue;
    const x = LANE_X[o.lane];
    if (o.kind === 'puddle') {
      g.fillStyle = PAL.puddle; g.fillRect(x - 6, y - 2, 12, 5);
      g.fillStyle = PAL.puddle2; g.fillRect(x - 3, y - 1, 4, 1);
    } else if (o.kind === 'cyclist') {
      g.fillStyle = '#222'; g.fillRect(x - 1, y - 6, 2, 3); g.fillRect(x - 1, y + 4, 2, 3);
      g.fillStyle = PAL.bike; g.fillRect(x - 1, y - 3, 2, 7);
      g.fillStyle = PAL.rider; g.fillRect(x - 3, y - 1, 6, 3);
    } else if (o.kind === 'goose') {
      g.fillStyle = PAL.goose; g.fillRect(x - 4, y - 1, 8, 5);
      g.fillStyle = PAL.gooseHead; g.fillRect(x - 1, y - 6, 2, 5);
      g.fillStyle = PAL.beak; g.fillRect(x - 1, y - 7, 2, 1);
      if (!o.hopped && v.blink) { g.fillStyle = PAL.me; g.fillRect(x + 5, y - 8, 1, 4); g.fillRect(x + 5, y - 3, 1, 1); }
    } else if (o.kind === 'jogger') {
      drawRunner(g, x, y, o.passed ? '#4f6b74' : PAL.jog, PAL.jog2, v.step);
    }
  }
  // me
  const px = v.laneX;
  drawRunner(g, Math.round(px), PY + (sim.stumble > 0 ? 1 : 0), sim.stumble > 0 && v.blink ? '#fff' : PAL.me, PAL.meDark, sim.speed > 0 ? v.step : 0);
  // rain mist
  if (!v.reduced) {
    g.fillStyle = PAL.rain;
    for (let i = 0; i < 26; i++) { const rx = (i * 37 + v.rain * 0.6) % CW; const ry = (i * 53 + v.rain * 2.2) % CH; g.fillRect(rx | 0, ry | 0, 1, 3); }
  }
  // HUD: sun over the water (top-left), lap bar (bottom), joggers (top-right)
  const sun = sunAt(sim);
  g.fillStyle = 'rgba(8,10,20,0.75)'; g.fillRect(2, 2, 30, 22);
  g.fillStyle = PAL.sky; g.fillRect(3, 3, 28, 14);
  g.fillStyle = PAL.water; g.fillRect(3, 17, 28, 6);
  const sy = 4 + Math.round(sun * 13);
  g.fillStyle = PAL.sun; g.fillRect(14, sy, 6, Math.max(1, Math.min(6, 17 - sy)));
  g.fillStyle = 'rgba(8,10,20,0.75)'; g.fillRect(2, CH - 8, CW - 4, 6);
  g.fillStyle = '#333'; g.fillRect(4, CH - 6, CW - 8, 2);
  g.fillStyle = PAL.me; g.fillRect(4, CH - 6, Math.round((CW - 8) * sim.d / LAP), 2);
  g.fillStyle = 'rgba(8,10,20,0.75)'; g.fillRect(CW - 24, 2, 22, 8);
  for (let i = 0; i < 3; i++) { g.fillStyle = i < sim.passed ? PAL.jog : '#3a3f4a'; g.fillRect(CW - 21 + i * 6, 4, 4, 4); }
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

  const canvas = el('canvas', { class: 'mg-canvas sw-canvas', width: CW, height: CH, role: 'img', 'aria-label': T.title });
  ctx.body.append(canvas);
  const g = canvas.getContext('2d');

  let tries = 0;
  let sim = createSeawall(baseSeed, { sunsetMs });
  let phase = 'ready'; // ready | run | over
  const input = { left: false, right: false };
  const view = { laneX: LANE_X[1], blink: false, step: 0, rain: 0, wave: 0, reduced };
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
    const r = canvas.getBoundingClientRect();
    if (!r.width) return;
    move(e.clientX - r.left < r.width / 2 ? 'left' : 'right');
  };
  canvas.addEventListener('pointerdown', onPointer);

  async function over() {
    phase = 'over';
    if (sim.won) {
      ctx.attempts.succeed();
      ctx.audio?.play?.('confirm');
      ctx.setStatus(T.win);
      await ctx.sleep(1400);
      finish({ won: true, score: scoreFor(sim) });
      return;
    }
    ctx.attempts.fail();
    ctx.audio?.play?.('back');
    ctx.setStatus(T.sunset);
    await ctx.sleep(1600);
    tries++;
    sim = createSeawall(baseSeed + tries, { sunsetMs });
    lastPassed = 0;
    view.laneX = LANE_X[1];
    ctx.setStatus(T.retry);
    phase = 'ready';
    readyAt = performance.now();
  }

  const offTick = ctx.onTick((now) => {
    const dt = last ? Math.min(50, now - last) : 16;
    last = now;
    view.blink = ((now / 160) | 0) % 2 === 0;
    if (!reduced) { view.rain += dt * 0.06; view.wave += dt * 0.01; }
    if (phase === 'run') {
      step(sim, dt, input);
      input.left = false; input.right = false;
      view.step = ((sim.d / 3) | 0) % 2;
      if (sim.lastHit) { ctx.setStatus(pickLine(T.hits[sim.lastHit], said++)); ctx.audio?.play?.('back'); msgUntil = now + 1500; }
      else if (sim.passed !== lastPassed) { lastPassed = sim.passed; ctx.setStatus(`${T.passed} ${fmt(T.joggers, { n: sim.passed })}`); msgUntil = now + 1800; }
      else if (sim.boxed && now > msgUntil) { ctx.setStatus(T.boxed); msgUntil = now + 1200; }
      if (sim.done) over().catch(() => {});
    } else if (phase === 'ready' && readyAt && now - readyAt > 1200) {
      readyAt = 0; startRun();
    }
    const tx = LANE_X[sim.lane];
    view.laneX = reduced ? tx : view.laneX + (tx - view.laneX) * Math.min(1, dt / 60);
    draw(g, sim, view);
  });
  draw(g, sim, view);

  try {
    return await done;
  } finally {
    offDir(); offPress(); offTick();
    canvas.removeEventListener('pointerdown', onPointer);
    ctx.signal.removeEventListener('abort', onAbort);
  }
}
