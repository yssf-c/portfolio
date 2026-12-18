// ═══════════════════════════════════════════════
// SLIDING ICE — the Jungfraujoch plateau (Chapter 7).
// Step onto ice and you keep going the same way until
// something solid stops you (a rock, the wall, the
// snow at the far side). Snow tiles are walked normally.
// Pure (no DOM): the engine slides on maps with
// `slide: true`, the set piece (js/ui/setpiece.js ice())
// judges each resting place, the Node tests and the
// campaign driver solve every room with solveIce().
//
//   slide(grid, x, y, dir)   → null (blocked) | { x, y, path: [{ x, y }…] }
//                               one press: a step, then a slide while on ice
//   solveIce(grid, from, inGoal, { maxNodes })
//                            → the shortest list of presses ('up' …) that
//                               ends inside the goal, or null
//   restsIn(grid, room)      → every tile a slide can stop on inside room
//   deadRests(grid, room, inGoal)
//                            → resting tiles from which the goal can't be
//                               reached (the set piece resets you from them)
//   isResting(grid, x, y, dir) → standing still here after moving `dir`
// grid = { isSolid(x, y), isIce(x, y) }
// ═══════════════════════════════════════════════

export const DELTA4 = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
export const DIRS4 = ['up', 'down', 'left', 'right'];
const MAX_SLIDE = 256;

/** One press from (x, y): step `dir`, then keep sliding while on ice. */
export function slide(grid, x, y, dir) {
  const d = DELTA4[dir];
  if (!d) return null;
  let cx = x + d[0], cy = y + d[1];
  if (grid.isSolid(cx, cy)) return null;
  const path = [{ x: cx, y: cy }];
  for (let k = 0; k < MAX_SLIDE && grid.isIce(cx, cy); k++) {
    const nx = cx + d[0], ny = cy + d[1];
    if (grid.isSolid(nx, ny)) break;
    cx = nx; cy = ny;
    path.push({ x: cx, y: cy });
  }
  return { x: cx, y: cy, path };
}

/** After a move in `dir`, is (x, y) where Youssef comes to rest? */
export function isResting(grid, x, y, dir) {
  if (!grid.isIce(x, y)) return true;
  const d = DELTA4[dir];
  return !d || grid.isSolid(x + d[0], y + d[1]);
}

const key = (x, y) => `${x},${y}`;

/** BFS over resting places: the fewest presses from `from` into the goal. */
export function solveIce(grid, from, inGoal, { maxNodes = 20000 } = {}) {
  if (inGoal(from.x, from.y)) return [];
  const seen = new Map([[key(from.x, from.y), null]]);
  const queue = [{ x: from.x, y: from.y }];
  for (let i = 0; i < queue.length && seen.size < maxNodes; i++) {
    const cur = queue[i];
    for (const dir of DIRS4) {
      const r = slide(grid, cur.x, cur.y, dir);
      if (!r) continue;
      // a slide that crosses the goal ends there (the exit is snow: it stops you)
      const hit = r.path.find((p) => inGoal(p.x, p.y));
      const end = hit || r;
      const k = key(end.x, end.y);
      if (seen.has(k)) continue;
      seen.set(k, { from: key(cur.x, cur.y), dir });
      if (hit) {
        const out = [];
        for (let at = k; seen.get(at); at = seen.get(at).from) out.unshift(seen.get(at).dir);
        return out;
      }
      queue.push({ x: end.x, y: end.y });
    }
  }
  return null;
}

/** Every tile inside `room` a press can leave Youssef resting on (from any tile of it). */
export function restsIn(grid, room) {
  const out = new Map();
  for (let y = room.y0; y <= room.y1; y++) for (let x = room.x0; x <= room.x1; x++) {
    if (grid.isSolid(x, y)) continue;
    for (const dir of DIRS4) {
      const r = slide(grid, x, y, dir);
      if (r && r.x >= room.x0 && r.x <= room.x1 && r.y >= room.y0 && r.y <= room.y1) out.set(key(r.x, r.y), { x: r.x, y: r.y });
    }
  }
  return [...out.values()];
}

/** Resting tiles inside `room` with no way on to the goal. */
export function deadRests(grid, room, inGoal) {
  return restsIn(grid, room).filter((p) => !inGoal(p.x, p.y) && !solveIce(grid, p, inGoal));
}

/** A grid from map rows: `solid` / `ice` are sets of characters. */
export function gridFromRows(rows, { solid = '#o', ice = '~' } = {}) {
  const at = (x, y) => rows[y]?.[x];
  return {
    isSolid: (x, y) => { const c = at(x, y); return c === undefined || solid.includes(c); },
    isIce: (x, y) => ice.includes(at(x, y) ?? ''),
  };
}
