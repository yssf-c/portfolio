// ═══════════════════════════════════════════════
// THE DUOMO ROOF — a maze of spires (Chapter 7, Milan).
// Pure helpers over the map rows (js/game/maps/continental.js):
// open walkways between marble spires, a stair up from the
// nave, the terrace under the Madonnina at the top. The roof
// is played as a set piece run (js/game/setpiece.js): the goal
// is the terrace stair; the tip of each dead end is where the
// gutter runs out over the piazza (a 'fell' fail: back to the
// last buttress you touched); the halfway buttress is a
// checkpoint. Hint after 2 fails, skip after 3 (shared rule).
//
//   mazeOpen(rows, wall)        (x, y) → walkable
//   solveMaze(open, from, to)   shortest tile path (BFS) or null
//   deadEndTips(open, rows, { keep })
//                               open tiles with exactly one open neighbour
//                               (minus `keep`: start, goal)
//   branchOff(path, tips)       the dead ends that hang off the true path
// ═══════════════════════════════════════════════

const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const key = (x, y) => `${x},${y}`;

export function mazeOpen(rows, wall = 'A') {
  return (x, y) => y >= 0 && y < rows.length && x >= 0 && x < rows[y].length && !wall.includes(rows[y][x]);
}

export function solveMaze(open, from, to) {
  const prev = new Map([[key(from.x, from.y), null]]);
  const q = [from];
  for (let i = 0; i < q.length; i++) {
    const c = q[i];
    if (c.x === to.x && c.y === to.y) {
      const out = [];
      for (let k = key(c.x, c.y); k; k = prev.get(k)) { const [x, y] = k.split(',').map(Number); out.unshift({ x, y }); }
      return out;
    }
    for (const [dx, dy] of N4) {
      const nx = c.x + dx, ny = c.y + dy, k = key(nx, ny);
      if (!open(nx, ny) || prev.has(k)) continue;
      prev.set(k, key(c.x, c.y));
      q.push({ x: nx, y: ny });
    }
  }
  return null;
}

export function deadEndTips(open, rows, { keep = [] } = {}) {
  const skip = new Set(keep.map((p) => key(p.x, p.y)));
  const out = [];
  for (let y = 0; y < rows.length; y++) for (let x = 0; x < rows[y].length; x++) {
    if (!open(x, y) || skip.has(key(x, y))) continue;
    const n = N4.filter(([dx, dy]) => open(x + dx, y + dy)).length;
    if (n === 1) out.push({ x, y });
  }
  return out;
}

/** Tips not on `path` (every one is a branch the true route doesn't need). */
export function branchOff(path, tips) {
  const on = new Set(path.map((p) => key(p.x, p.y)));
  return tips.filter((t) => !on.has(key(t.x, t.y)));
}
