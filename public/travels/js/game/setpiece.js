// ═══════════════════════════════════════════════
// SET PIECES ON THE MAP — a timed run played on the
// real map with normal walking (no minigame overlay):
// a clock, tiles to touch, a goal, and optional timed
// terrain (js/game/terrain.js) that floods / blocks
// tiles and catches Youssef if it reaches him.
// Pure state machine (no DOM): main.js ticks it from
// the engine loop, feeds it every landed step, draws
// its HUD and terrain, and applies the shared hint /
// skip rule from the failure count (hint after 2, skip
// after 3, js/minigames/frame.js). The Node campaign
// driver plays the same spec with planRun().
//
// spec = {
//   id, map,                          the map it is played on
//   start: { x, y, dir },             where a (re)try starts
//   timeMs?,                          a time limit (bagels cooling)
//   checkpoints?: [{ x, y }],         tiles to step on, any order (three bridges)
//   goal?: { x0, y0, x1, y1 },        reach it (after every checkpoint) to win
//   terrain?: <terrain spec>,         timed terrain; covered tiles are solid,
//                                     and covering Youssef's tile is a fail
//   guards?: [<guard>],               guards with sight cones (js/game/stealth.js):
//                                     being seen is a fail ('caught'), and the
//                                     retry starts back at spec.start (the door)
//   beatMs?,                          the guards' rotation beat (HUD only)
//   gusts?: <gust spec>,              wind on a rhythm (js/game/gusts.js): standing
//   exposed?(x, y),                   on an exposed tile in a gust is a fail
//                                     ('blown') unless run.clipped (A held)
//   hazard?(x, y),                    stepping on it is a fail ('fell') — the dark
//                                     cave's tide pools
//   rooms?: [<room>],                 shot-clock rooms (js/game/shotclock.js): each
//                                     room has its own clock; the buzzer is a fail
//                                     ('buzzer') and the retry starts at that room's
//                                     entry; clearing the last room wins
//   fromRoom?,                        start in this room (a reload mid-chain)
//   resume?: 'checkpoint',            a 'blown' / 'fell' retry starts on the last
//                                     checkpoint touched (its dir), not at start;
//                                     checkpoints already touched stay touched
// }
// createRun(spec, { isSolid }) — isSolid(x, y): what blocks a guard's sight
//
// API
//   createRun(spec, { isSolid }) → run (status 'running', clock at 0)
//   runTick(run, dtMs, pos)    → null | { type: 'fail', reason: 'timeout' | 'caught' }
//   runArrive(run, x, y)       → null | { type: 'checkpoint', n, total } | { type: 'win' }
//                                     | { type: 'fail', reason: 'caught' }
//   runReset(run)              clock to 0, checkpoints cleared (the fail count stays)
//   runResume(run)             back to running after a fail, keeping clock + checkpoints
//   resumePoint(run)           where a retry starts: the last checkpoint touched
//                              (spec.resume 'checkpoint') or spec.start
//   runCovers(run, x, y)       the terrain covers (x, y) right now
//   runLeft(run)               ms left on the clock (null if no limit)
//   runHits(run)               checkpoints touched
//   canHint(run) / canSkip(run)
//   runSeen(run, x, y)         a guard sees (x, y) right now → the guard | null
//   planRun(spec, path, msPerStep, { isSolid })  → { won, reason?, at }  play a
//                                     tile path at a fixed pace (tests / the Node driver)
// ═══════════════════════════════════════════════

import { covers as terrainCovers } from './terrain.js';
import { HINT_AFTER, SKIP_AFTER } from '../minigames/frame.js';
import { spotter } from './stealth.js';
import { blown } from './gusts.js';
import { createShotClock, scTick, scArrive, scRestart, scRoom } from './shotclock.js';

const inGoal = (g, x, y) => !!g && x >= g.x0 && x <= g.x1 && y >= g.y0 && y <= g.y1;

export function createRun(spec, { isSolid = null } = {}) {
  const run = { spec, isSolid, t: 0, fails: 0, hits: new Set(), last: -1, clipped: false, status: 'running', reason: null };
  if (Array.isArray(spec.rooms) && spec.rooms.length) run.sc = createShotClock(spec.rooms, { from: spec.fromRoom || 0 });
  return run;
}

/** Back to running after a fail, keeping the clock and the checkpoints touched. */
export function runResume(run) {
  run.status = 'running';
  run.reason = null;
  run.clipped = false;
  if (run.sc) scRestart(run.sc);
  return run;
}

/** Where a retry starts: the last checkpoint touched (spec.resume 'checkpoint') or spec.start. */
export function resumePoint(run) {
  const s = run.spec;
  if (run.sc) return scRoom(run.sc)?.entry || s.start;
  if (s.resume === 'checkpoint' && run.last >= 0) {
    const c = s.checkpoints[run.last];
    return { x: c.x, y: c.y, dir: c.dir || s.start.dir };
  }
  return s.start;
}

const exposedAt = (s, x, y) => (typeof s.exposed === 'function' ? !!s.exposed(x, y) : true);

/** The guard that sees (x, y) right now, or null. */
export function runSeen(run, x, y) {
  const g = run.spec.guards;
  if (!g || !g.length || run.status !== 'running') return null;
  return spotter(g, run.t, x, y, run.isSolid);
}

export function runReset(run) {
  if (run.sc) return runResume(run); // shot-clock rooms: back to this room's entry
  run.t = 0;
  run.hits = new Set();
  run.last = -1;
  run.clipped = false;
  run.status = 'running';
  run.reason = null;
  return run;
}

/** The terrain covers (x, y) right now (a sweep's delayMs is its head start). */
export function runCovers(run, x, y) {
  const s = run.spec;
  if (!s.terrain || run.status !== 'running') return false;
  return terrainCovers(s.terrain, run.t, x, y);
}

export const runLeft = (run) => (run.spec.timeMs ? Math.max(0, run.spec.timeMs - run.t) : null);
export const runHits = (run) => run.hits.size;
export const canHint = (run) => run.fails >= HINT_AFTER;
export const canSkip = (run) => run.fails >= SKIP_AFTER;

function fail(run, reason) {
  run.status = 'failed';
  run.reason = reason;
  run.fails++;
  return { type: 'fail', reason };
}

/** Advance the clock. pos = Youssef's tile ({ x, y }) — caught if the terrain covers it. */
export function runTick(run, dtMs, pos) {
  if (run.status !== 'running') return null;
  run.t += Math.max(0, dtMs);
  const s = run.spec;
  if (s.timeMs && run.t >= s.timeMs) return fail(run, 'timeout');
  if (run.sc && scTick(run.sc, dtMs)) return fail(run, 'buzzer');
  if (pos && runCovers(run, pos.x, pos.y)) return fail(run, 'caught');
  if (pos && runSeen(run, pos.x, pos.y)) return fail(run, 'caught');
  if (pos && s.gusts && blown(s.gusts, run.t, { exposed: exposedAt(s, pos.x, pos.y), clipped: run.clipped })) return fail(run, 'blown');
  return null;
}

/** Youssef landed on (x, y). */
export function runArrive(run, x, y) {
  if (run.status !== 'running') return null;
  const s = run.spec;
  if (runCovers(run, x, y) || runSeen(run, x, y)) return fail(run, 'caught');
  if (s.hazard?.(x, y)) return fail(run, 'fell');
  if (s.gusts && blown(s.gusts, run.t, { exposed: exposedAt(s, x, y), clipped: false })) return fail(run, 'blown');
  if (run.sc) {
    const ev = scArrive(run.sc, x, y);
    if (ev?.type === 'win') { run.status = 'won'; return ev; }
    return ev;
  }
  const cps = s.checkpoints || [];
  let ev = null;
  cps.forEach((c, i) => {
    if (c.x === x && c.y === y && !run.hits.has(i)) {
      run.hits.add(i);
      run.last = i;
      ev = { type: 'checkpoint', n: run.hits.size, total: cps.length, index: i };
    }
  });
  const allHit = run.hits.size >= cps.length;
  if (allHit && (s.goal ? inGoal(s.goal, x, y) : cps.length > 0)) {
    run.status = 'won';
    return { type: 'win' };
  }
  return ev;
}

/**
 * Play a tile path (first entry = the start tile) at a fixed pace. Each step
 * lands msPerStep after the last; the clock and terrain are checked while
 * Youssef stands on each tile. → { won, reason?, at (ms) }
 */
export function planRun(spec, path, msPerStep, opts = {}) {
  const run = createRun(spec, opts);
  for (let i = 1; i < path.length; i++) {
    // a path entry { …, clip: true } stands clipped in on the previous tile for
    // `waitMs` first (the gorge planner's "wait for the lull")
    if (path[i].waitMs) {
      run.clipped = !!path[i].clip;
      const w = runTick(run, path[i].waitMs, path[i - 1]);
      run.clipped = false;
      if (w) return { won: false, reason: w.reason, at: run.t, step: i };
    }
    // the clock runs while Youssef stands on the last tile (checked mid-way too)
    const half = runTick(run, msPerStep / 2, path[i - 1]);
    if (half) return { won: false, reason: half.reason, at: run.t, step: i };
    const tick = runTick(run, msPerStep / 2, path[i - 1]);
    if (tick) return { won: false, reason: tick.reason, at: run.t, step: i };
    const ev = runArrive(run, path[i].x, path[i].y);
    if (ev?.type === 'win') return { won: true, at: run.t, step: i };
    if (ev?.type === 'fail') return { won: false, reason: ev.reason, at: run.t, step: i };
  }
  return { won: false, reason: 'unfinished', at: run.t };
}
