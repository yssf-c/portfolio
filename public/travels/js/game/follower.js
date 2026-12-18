// ═══════════════════════════════════════════════
// A FOLLOWING PARTNER — someone who walks one tile
// behind Youssef (Tower Ace through the arena in
// Chapter 5). The partner steps into the tile Youssef
// just left, so it always walks the path he walked;
// it is never solid (it can never block him — walking
// back through it swaps places). After a door, a map
// change or a teleport it reappears on the free tile
// behind him (a small bounded search for the nearest
// free tile reachable from his, if that one is taken).
// Pure (no DOM): js/game/engine.js moves it with the
// player and the renderer draws it with the people.
//
// API
//   createFollower({ look, x, y, dir })      → f
//   behindTile(x, y, dir)                    → the tile behind a walker facing dir
//   placeFollower(f, x, y, dir, isSolid)     put f behind (x, y) facing dir (or the
//                                            nearest free tile within 3 steps; else
//                                            on Youssef's own tile)
//   followStep(f, fromX, fromY, ms)          Youssef left (fromX, fromY): walk into it
//                                            over `ms` (snaps if it was too far behind)
//   followTick(f, dtMs)                      advance the glide: f.fx / f.fy / f.frame
//   strideFrame(k, parity, ms)               the walk-cycle frame at progress k of a step
//                                            (shared with Youssef's own walk in engine.js)
//   followerTiles(f)                         { x, y } (the tile it stands on / walks to)
// ═══════════════════════════════════════════════

const DELTA = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const DIRS = ['up', 'down', 'left', 'right'];
const dirTo = (ax, ay, bx, by) => (Math.abs(bx - ax) >= Math.abs(by - ay) ? (bx > ax ? 'right' : 'left') : (by > ay ? 'down' : 'up'));

/**
 * Walk-cycle frame at progress k (0..1) of a step lasting `ms` (parity
 * alternates the feet: 1 / 2 = a stride, 0 = standing). Quick steps keep
 * the stride pose for more of the step so the legs still read when running,
 * and on the bicycle (under 80 ms a tile) the feet just alternate.
 */
export function strideFrame(k, parity, ms) {
  const w = ms >= 120 ? 0.5 : ms >= 80 ? 0.62 : 1;
  return k < w ? (parity ? 1 : 2) : 0;
}

export function createFollower({ look = 'tower_ace', x = 0, y = 0, dir = 'down' } = {}) {
  return { look, x, y, dir, fx: x, fy: y, fromX: x, fromY: y, t: 0, ms: 0, frame: 0, parity: false };
}

export function behindTile(x, y, dir) {
  const [dx, dy] = DELTA[dir] || DELTA.down;
  return { x: x - dx, y: y - dy };
}

/** Nearest free tile reachable from (x, y) within `max` steps, preferring behind. */
function nearestFree(x, y, dir, isSolid, max = 3) {
  const b = behindTile(x, y, dir);
  if (!isSolid(b.x, b.y)) return b;
  const seen = new Set([`${x},${y}`]);
  let ring = [{ x, y }];
  for (let k = 0; k < max; k++) {
    const next = [];
    for (const p of ring) {
      for (const d of DIRS) {
        const [dx, dy] = DELTA[d];
        const q = { x: p.x + dx, y: p.y + dy };
        const key = `${q.x},${q.y}`;
        if (seen.has(key)) continue;
        seen.add(key);
        if (isSolid(q.x, q.y)) continue;
        if (!(q.x === x && q.y === y)) return q;
        next.push(q);
      }
    }
    ring = next;
  }
  return { x, y };
}

export function placeFollower(f, x, y, dir, isSolid = () => false) {
  const p = nearestFree(x, y, dir, isSolid);
  f.x = p.x; f.y = p.y; f.fx = p.x; f.fy = p.y; f.fromX = p.x; f.fromY = p.y;
  f.t = 0; f.ms = 0; f.frame = 0;
  f.dir = p.x === x && p.y === y ? dir : dirTo(p.x, p.y, x, y);
  return f;
}

export function followStep(f, fromX, fromY, ms = 200) {
  if (f.x === fromX && f.y === fromY) return f; // already there (a turn in place)
  const far = Math.abs(f.x - fromX) + Math.abs(f.y - fromY) > 1;
  if (far) {
    // fell behind (a door, a scripted move): reappear where Youssef just was
    f.x = fromX; f.y = fromY; f.fx = fromX; f.fy = fromY; f.fromX = fromX; f.fromY = fromY; f.t = 0; f.ms = 0;
    return f;
  }
  f.dir = dirTo(f.x, f.y, fromX, fromY);
  f.fromX = f.fx; f.fromY = f.fy;
  f.x = fromX; f.y = fromY;
  f.t = 0; f.ms = Math.max(1, ms);
  f.parity = !f.parity;
  return f;
}

export function followTick(f, dtMs) {
  if (f.ms <= 0) { f.fx = f.x; f.fy = f.y; f.frame = 0; return f; }
  f.t += Math.max(0, dtMs);
  const k = Math.min(1, f.t / f.ms);
  f.fx = f.fromX + (f.x - f.fromX) * k;
  f.fy = f.fromY + (f.y - f.fromY) * k;
  f.frame = strideFrame(k, f.parity, f.ms);
  if (k >= 1) { f.ms = 0; f.fx = f.x; f.fy = f.y; f.frame = 0; }
  return f;
}

export const followerTiles = (f) => ({ x: f.x, y: f.y });
