// ═══════════════════════════════════════════════
// STEALTH — guards with patrol routes and visible
// sight cones (Chapter 3: the Monaco staff corridor,
// the yacht pier the Nice stakeout photographs). Pure
// and deterministic: a guard's place and facing are a
// function of time alone, so a retry replays exactly
// and the Node driver can plan a route (planStealth).
// Being seen is never a game over: the set piece that
// uses this (js/game/setpiece.js `guards`) sends
// Youssef back to the room's door.
//
// A guard is plain data:
//   { id, look?, kind: 'post', x, y, dirs: ['left','left','left','down'], beatMs }
//        stands still; faces dirs[k] during beat k (the list loops)
//   { id, look?, kind: 'patrol', path: [[x,y], [x,y], …], stepMs, wait?: ms }
//        walks the waypoints one tile per stepMs and back again (ping-pong),
//        pausing `wait` ms at each end, facing the way it walks
//   cone: { length: tiles, spread: radians }   (per guard; default 4, 1.1)
// Walls block sight: isSolid(x, y) is the map's static solidity.
//
// API
//   guardTrack(g)               → { frames: [{ x, y, dir, ms }], period }
//   guardAt(g, tMs)             → { x, y, dir, fx, fy }  (fx/fy: drawn position)
//   sees(g, tMs, x, y, isSolid) → is tile (x, y) inside g's cone with a clear line
//                                 (the tile ahead and the two diagonals ahead are
//                                 always seen; a wall corner hides a diagonal)
//   spotter(guards, tMs, x, y, isSolid) → the guard that sees (x, y), or null
//   coneTiles(g, tMs, isSolid)  → [{ x, y }] lit by g right now (for drawing)
//   period(guards)              → ms after which every guard repeats (LCM, capped)
//   beatOf(tMs, beatMs, n=4)    → 1..n, the rotation's beat right now (HUD)
//   sightSolidOf(world)         → isSolid(x, y) for sight on a map (walls, not water)
//   planStealth({ start, goal, guards, isSolid, stepMs, maxSteps, t0 = 0 })
//        → a tile path from start into goal (a repeated tile = waiting a
//          step) that no guard ever sees, checked strictly (start, middle
//          and end of every step), or null; t0 starts the clock mid-patrol
// ═══════════════════════════════════════════════

import { groundSolid, isWaterGround } from './tiles.js';

/** What blocks a guard's sight on a map: walls and rock (water and people don't). */
export const sightSolidOf = (world) => (x, y) => {
  if (!world.inBounds(x, y)) return true;
  const g = world.groundAt(x, y);
  return groundSolid(g) && !isWaterGround(g);
};

export const DIR_ANGLE = { right: 0, down: Math.PI / 2, left: Math.PI, up: -Math.PI / 2 };
const DELTA = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const TAU = Math.PI * 2;
const tracks = new WeakMap();

function dirBetween(a, b) {
  if (b[0] > a[0]) return 'right';
  if (b[0] < a[0]) return 'left';
  if (b[1] > a[1]) return 'down';
  return 'up';
}

/** Expand waypoints into single tiles (straight legs only). */
function tilesOf(path) {
  const out = [path[0]];
  for (let i = 1; i < path.length; i++) {
    let [x, y] = out[out.length - 1];
    const [tx, ty] = path[i];
    while (x !== tx || y !== ty) {
      if (x !== tx) x += Math.sign(tx - x); else y += Math.sign(ty - y);
      out.push([x, y]);
    }
  }
  return out;
}

export function guardTrack(g) {
  if (tracks.has(g)) return tracks.get(g);
  let frames;
  if (g.kind === 'patrol') {
    const t = tilesOf(g.path);
    const step = Math.max(60, g.stepMs || 400);
    const wait = Math.max(0, g.wait || 0);
    const n = t.length;
    frames = [];
    if (n === 1) frames.push({ x: t[0][0], y: t[0][1], dir: g.dir || 'down', ms: step + wait });
    else {
      // out: each tile held for `step` ms, facing the next one
      for (let i = 0; i < n - 1; i++) frames.push({ x: t[i][0], y: t[i][1], dir: dirBetween(t[i], t[i + 1]), ms: step });
      // the far end: look on ahead for `wait`, then turn round
      if (wait) frames.push({ x: t[n - 1][0], y: t[n - 1][1], dir: dirBetween(t[n - 2], t[n - 1]), ms: wait });
      // back
      for (let i = n - 1; i > 0; i--) frames.push({ x: t[i][0], y: t[i][1], dir: dirBetween(t[i], t[i - 1]), ms: step });
      // the near end: look back the way it came for `wait`
      if (wait) frames.push({ x: t[0][0], y: t[0][1], dir: dirBetween(t[1], t[0]), ms: wait });
    }
  } else {
    const beat = Math.max(100, g.beatMs || 900);
    frames = (g.dirs && g.dirs.length ? g.dirs : [g.dir || 'down']).map((d) => ({ x: g.x, y: g.y, dir: d, ms: beat }));
  }
  const period = frames.reduce((s, f) => s + f.ms, 0);
  const out = { frames, period };
  tracks.set(g, out);
  return out;
}

function frameAt(g, tMs) {
  const { frames, period } = guardTrack(g);
  let t = ((tMs % period) + period) % period;
  for (let i = 0; i < frames.length; i++) {
    if (t < frames[i].ms) return { f: frames[i], next: frames[(i + 1) % frames.length], k: t / frames[i].ms };
    t -= frames[i].ms;
  }
  return { f: frames[frames.length - 1], next: frames[0], k: 1 };
}

export function guardAt(g, tMs) {
  const { f, next, k } = frameAt(g, tMs);
  // drawn position glides toward the next tile during the last 60% of a walking frame
  const moving = g.kind === 'patrol' && (next.x !== f.x || next.y !== f.y);
  const m = moving ? Math.max(0, (k - 0.4) / 0.6) : 0;
  return { x: f.x, y: f.y, dir: f.dir, fx: f.x + (next.x - f.x) * m, fy: f.y + (next.y - f.y) * m };
}

/** Clear line of sight between two tile centres (the end tiles themselves don't block). */
export function lineClear(x0, y0, x1, y1, isSolid) {
  // a diagonal neighbour is hidden round a corner if either corner tile is solid
  if (isSolid && Math.abs(x1 - x0) === 1 && Math.abs(y1 - y0) === 1) return !isSolid(x1, y0) && !isSolid(x0, y1);
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 3;
  for (let i = 1; i < n; i++) {
    const x = Math.round(x0 + ((x1 - x0) * i) / n), y = Math.round(y0 + ((y1 - y0) * i) / n);
    if ((x === x0 && y === y0) || (x === x1 && y === y1)) continue;
    if (isSolid && isSolid(x, y)) return false;
  }
  return true;
}

export function sees(g, tMs, x, y, isSolid) {
  const s = guardAt(g, tMs);
  const dx = x - s.x, dy = y - s.y;
  if (dx === 0 && dy === 0) return true;
  const cone = g.cone || {};
  const len = cone.length ?? 4, spread = cone.spread ?? 1.1;
  const d = Math.hypot(dx, dy);
  if (d > len + 0.01) return false;
  let off = Math.abs(Math.atan2(dy, dx) - DIR_ANGLE[s.dir]) % TAU;
  if (off > Math.PI) off = TAU - off;
  // the tile right in front is always seen, whatever the spread, and so are
  // the two diagonals ahead (nobody slips past at a guard's elbow)
  const [fx, fy] = DELTA[s.dir];
  const near = (dx === fx && dy === fy) || (d < 1.5 && off < Math.PI / 2 - 1e-9);
  if (!near && off > spread / 2 + 1e-9) return false;
  return lineClear(s.x, s.y, x, y, isSolid);
}

export function spotter(guards, tMs, x, y, isSolid) {
  for (const g of guards || []) if (sees(g, tMs, x, y, isSolid)) return g;
  return null;
}

export function coneTiles(g, tMs, isSolid) {
  const s = guardAt(g, tMs);
  const len = Math.ceil((g.cone || {}).length ?? 4);
  const out = [];
  for (let y = s.y - len; y <= s.y + len; y++) for (let x = s.x - len; x <= s.x + len; x++) {
    if (x === s.x && y === s.y) continue;
    if (isSolid && isSolid(x, y)) continue;
    if (sees(g, tMs, x, y, isSolid)) out.push({ x, y });
  }
  return out;
}

const gcd = (a, b) => (b ? gcd(b, a % b) : a);
export function period(guards) {
  let p = 1;
  for (const g of guards || []) {
    const q = Math.round(guardTrack(g).period);
    p = (p * q) / gcd(p, q);
    if (p > 600000) return 600000;
  }
  return p;
}

export const beatOf = (tMs, beatMs, n = 4) => (Math.floor(Math.max(0, tMs) / beatMs) % n) + 1;

const inRect = (r, x, y) => x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1;

/**
 * Breadth-first search over (tile, time step): wait or step one tile per
 * stepMs. A step is only allowed if no guard sees the tile Youssef stands
 * on at the start, middle and end of it, nor the tile he lands on.
 */
export function planStealth({ start, goal, guards, isSolid, stepMs = 150, maxSteps = 400, t0 = 0 }) {
  const seen = (x, y, t) => !!spotter(guards, t0 + t, x, y, isSolid);
  const P = period(guards);
  const cyc = P % stepMs === 0 ? P / stepMs : 0;
  const key = (x, y, k) => `${x},${y},${cyc ? k % cyc : k}`;
  if (seen(start.x, start.y, 0)) return null;
  const q = [{ x: start.x, y: start.y, k: 0, prev: null }];
  const visited = new Set([key(start.x, start.y, 0)]);
  const moves = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]];
  for (let h = 0; h < q.length; h++) {
    const n = q[h];
    if (inRect(goal, n.x, n.y)) {
      const out = [];
      for (let c = n; c; c = c.prev) out.push({ x: c.x, y: c.y });
      return out.reverse();
    }
    if (n.k >= maxSteps) continue;
    const ta = n.k * stepMs, t1 = ta + stepMs;
    if (seen(n.x, n.y, ta + stepMs / 2) || seen(n.x, n.y, t1)) continue;
    for (const [dx, dy] of moves) {
      const x = n.x + dx, y = n.y + dy;
      if ((dx || dy) && isSolid(x, y)) continue;
      if (seen(x, y, t1) || seen(x, y, t1 + stepMs / 2)) continue;
      const kk = key(x, y, n.k + 1);
      if (visited.has(kk)) continue;
      visited.add(kk);
      q.push({ x, y, k: n.k + 1, prev: n });
    }
  }
  return null;
}
