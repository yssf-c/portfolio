// ═══════════════════════════════════════════════
// ROUTES — carving the numbered roads between towns.
//
// A route is data (see any region module): waypoints in world
// coordinates. Between waypoints the road follows the cheapest line
// through the terrain (A* with a little deterministic wobble), so roads
// bend around lakes, take passes through ranges and bridge rivers.
// Each route also gets tall grass, a side path to a hidden item and one
// ability-gated shortcut.
// ═══════════════════════════════════════════════

import { G, O, isWaterGround } from '../tiles.js';
import { tileHash } from './canvas.js';

const ROADLIKE = new Set([G.PATH, G.COBBLE, G.PLAZA, G.BRIDGE_H, G.BRIDGE_V, G.PIER, G.CARPET]);
const NATURAL_OBJECTS = new Set([O.PINE, O.OAK, O.PALM, O.SNOWPINE, O.ROCK, O.BUSH, O.OLIVE]);

// Binary min-heap keyed on f
function heap() {
  const a = [];
  return {
    get size() { return a.length; },
    push(n) {
      a.push(n);
      let i = a.length - 1;
      while (i > 0) { const p = (i - 1) >> 1; if (a[p].f <= a[i].f) break; [a[p], a[i]] = [a[i], a[p]]; i = p; }
    },
    pop() {
      const top = a[0], last = a.pop();
      if (a.length) {
        a[0] = last;
        let i = 0;
        for (;;) {
          const l = i * 2 + 1, r = l + 1;
          let m = i;
          if (l < a.length && a[l].f < a[m].f) m = l;
          if (r < a.length && a[r].f < a[m].f) m = r;
          if (m === i) break;
          [a[m], a[i]] = [a[i], a[m]]; i = m;
        }
      }
      return top;
    },
  };
}

// Cost of carving a road through a tile (Infinity = never)
export function carveCost(c, blockedMask, x, y, { pier = false, salt = 0 } = {}) {
  if (!c.inB(x, y) || blockedMask[y * c.W + x]) return Infinity;
  const g = c.getG(x, y), o = c.getO(x, y);
  if (o && !NATURAL_OBJECTS.has(o)) return Infinity;
  let cost;
  if (ROADLIKE.has(g)) cost = 0.55;
  else if (g === G.DEEP) cost = pier ? 2 : Infinity;
  else if (g === G.WATER) cost = pier ? 1.5 : 7;
  else if (g === G.WATERFALL || g === G.WALL || g === G.INWALL) cost = Infinity;
  else if (g === G.MOUNTAIN) cost = 5;
  else if (g === G.PEAK) cost = 9;
  else if (g === G.CLIFF || g === G.REDROCK) cost = 14;
  else cost = 1;
  if (o) cost += 1.2;
  return cost + tileHash(x, y, 101 + salt) * 0.7;
}

export function findCarvePath(c, blockedMask, [sx, sy], [gx, gy], opts = {}) {
  const W = c.W, H = c.H;
  const g = new Float64Array(W * H).fill(Infinity);
  const from = new Int32Array(W * H).fill(-1);
  const closed = new Uint8Array(W * H);
  const s = sy * W + sx, goal = gy * W + gx;
  g[s] = 0;
  const open = heap();
  open.push({ i: s, f: Math.abs(gx - sx) + Math.abs(gy - sy) });
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  while (open.size) {
    const { i } = open.pop();
    if (closed[i]) continue;
    if (i === goal) break;
    closed[i] = 1;
    const x = i % W, y = (i / W) | 0;
    for (const [dx, dy] of dirs) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const ni = ny * W + nx;
      if (closed[ni]) continue;
      const step = ni === goal ? 1 : carveCost(c, blockedMask, nx, ny, opts);
      if (step === Infinity) continue;
      const ng = g[i] + step;
      if (ng < g[ni]) {
        g[ni] = ng; from[ni] = i;
        open.push({ i: ni, f: ng + (Math.abs(gx - nx) + Math.abs(gy - ny)) * 0.55 });
      }
    }
  }
  if (from[goal] === -1 && goal !== s) return null;
  const out = [];
  for (let i = goal; i !== -1; i = from[i]) out.push([i % W, (i / W) | 0]);
  return out.reverse();
}

// Lay road tiles along a tile path. Water becomes a bridge (or pier).
export function layRoad(c, tiles, { width = 1, pier = false, t = G.PATH } = {}) {
  for (let k = 0; k < tiles.length; k++) {
    const [x, y] = tiles[k];
    const prev = tiles[k - 1] || tiles[k + 1] || tiles[k];
    const next = tiles[k + 1] || prev;
    const horizontal = prev[1] === y && next[1] === y;
    for (let w = 0; w < width; w++) {
      const px = horizontal ? x : x + w, py = horizontal ? y + w : y;
      if (!c.inB(px, py)) continue;
      const g = c.getG(px, py);
      if (isWaterGround(g)) {
        if (g === G.WATERFALL) continue;
        c.setG(px, py, pier ? G.PIER : horizontal ? G.BRIDGE_H : G.BRIDGE_V);
      } else if (!ROADLIKE.has(g)) c.setG(px, py, t);
      const o = c.getO(px, py);
      if (o && NATURAL_OBJECTS.has(o)) c.setO(px, py, O.NONE);
    }
  }
}

export function carve(c, blockedMask, points, opts = {}) {
  const all = [];
  for (let k = 0; k + 1 < points.length; k++) {
    const seg = findCarvePath(c, blockedMask, points[k], points[k + 1], opts);
    if (!seg) throw new Error(`route ${opts.id || '?'}: no path ${points[k]} → ${points[k + 1]}`);
    if (all.length) seg.shift();
    all.push(...seg);
  }
  layRoad(c, all, opts);
  return all;
}

// Tall grass patch (walkable, encounter ground) — over open land and road
export function grassPatch(c, cx, cy, rx, ry) {
  c.ellipse(cx, cy, rx, ry, (x, y) => {
    const g = c.getG(x, y);
    if (g === G.GRASS || g === G.GRASS_DARK || g === G.DRY || g === G.SNOW || g === G.DESERT || g === G.FLOWERS || g === G.PATH || g === G.SAND) {
      const o = c.getO(x, y);
      if (!o || NATURAL_OBJECTS.has(o)) { c.setG(x, y, G.TALL); c.setO(x, y, O.NONE); }
    }
  }, 0.35);
}
