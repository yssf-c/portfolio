// ═══════════════════════════════════════════════
// PATHFINDING — A* on the 4-connected tile grid.
// Pure module. `grid` needs { w, h, isSolid(x,y) }.
// ═══════════════════════════════════════════════

const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];

// Minimal binary heap keyed by f-score
class Heap {
  constructor() { this.items = []; }
  get size() { return this.items.length; }
  push(node) {
    const a = this.items;
    a.push(node);
    let i = a.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (a[p].f <= node.f) break;
      a[i] = a[p];
      i = p;
    }
    a[i] = node;
  }
  pop() {
    const a = this.items;
    const top = a[0];
    const last = a.pop();
    if (a.length) {
      let i = 0;
      for (;;) {
        const l = i * 2 + 1, r = l + 1;
        let m = i;
        if (l < a.length && a[l].f < (m === i ? last.f : a[m].f)) m = l;
        if (r < a.length && a[r].f < (m === i ? last.f : a[m].f)) m = r;
        if (m === i) break;
        a[i] = a[m];
        i = m;
      }
      a[i] = last;
    }
    return top;
  }
}

/**
 * Find a path from (sx,sy) to (gx,gy).
 * opts.adjacent — stop on any walkable tile next to the goal (for NPCs, signs).
 * opts.maxNodes — search budget (default: whole map).
 * Returns an array of {x,y} steps (start excluded), [] if already there,
 * or null if the goal can't be reached.
 */
export function findPath(grid, sx, sy, gx, gy, opts = {}) {
  const { w, h } = grid;
  const adjacent = !!opts.adjacent;
  const maxNodes = opts.maxNodes || w * h;
  if (gx < 0 || gy < 0 || gx >= w || gy >= h) return null;

  const isGoal = adjacent
    ? (x, y) => Math.abs(x - gx) + Math.abs(y - gy) === 1
    : (x, y) => x === gx && y === gy;

  if (isGoal(sx, sy)) return [];
  if (!adjacent && grid.isSolid(gx, gy)) return null;
  if (adjacent) {
    const open = DIRS.some(([dx, dy]) => {
      const x = gx + dx, y = gy + dy;
      return x >= 0 && y >= 0 && x < w && y < h && !grid.isSolid(x, y);
    });
    if (!open) return null;
  }

  const g = new Float64Array(w * h).fill(Infinity);
  const from = new Int32Array(w * h).fill(-1);
  const closed = new Uint8Array(w * h);
  const heur = (x, y) => {
    const d = Math.abs(x - gx) + Math.abs(y - gy);
    return adjacent ? Math.max(0, d - 1) : d;
  };
  const start = sy * w + sx;
  g[start] = 0;
  const heap = new Heap();
  heap.push({ i: start, f: heur(sx, sy), dir: -1 });
  let expanded = 0;

  while (heap.size) {
    const cur = heap.pop();
    if (closed[cur.i]) continue;
    closed[cur.i] = 1;
    const cx = cur.i % w, cy = (cur.i / w) | 0;
    if (isGoal(cx, cy)) {
      const out = [];
      for (let i = cur.i; i !== start; i = from[i]) out.push({ x: i % w, y: (i / w) | 0 });
      return out.reverse();
    }
    if (++expanded > maxNodes) return null;
    for (let d = 0; d < 4; d++) {
      const nx = cx + DIRS[d][0], ny = cy + DIRS[d][1];
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      const ni = ny * w + nx;
      if (closed[ni] || grid.isSolid(nx, ny)) continue;
      // Tiny turn penalty → straighter, more natural walks
      const cost = g[cur.i] + 1 + (cur.dir !== -1 && cur.dir !== d ? 0.001 : 0);
      if (cost < g[ni]) {
        g[ni] = cost;
        from[ni] = cur.i;
        heap.push({ i: ni, f: cost + heur(nx, ny) * 1.0001, dir: d });
      }
    }
  }
  return null;
}
