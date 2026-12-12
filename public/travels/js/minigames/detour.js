// ═══════════════════════════════════════════════
// THE DETOUR (Chapter 2, the Maritime Road) — a
// road map seen from above. Every junction has a
// painted DETOUR arrow, and the arrows point round
// one cycle of six places: moose statue → … → moose
// statue. Two spur roads end in cones (U-turn, no
// fail). The only way out is the one edge that is
// not on the cycle and not a spur: an overgrown dirt
// lane heading east to Moncton. Coming back round to
// the moose is a fail (the hint / skip appear).
// Pure (a graph puzzle on purpose): makeMap(seed),
// roadsFrom, findCycle (2-core by leaf pruning),
// edgesOffCycle, exitEdge, createDrive / driveStep,
// solve().
// ═══════════════════════════════════════════════

import { el } from '../ui/dom.js';
import { fmt } from './frame.js';
import { seededRng } from '../game/battle.js';
import { DETOUR_TEXT } from '../../data/story/minigames.js';

export const meta = { id: 'detour', title: DETOUR_TEXT.title, dpad: true };
export const TEXT = DETOUR_TEXT;

// ── map generation (abstract grid: x 0..GW, y 0..GH; Moncton sits on x = GW) ──
export const GW = 8, GH = 6;
export const PLACES = ['moose', 'lobster', 'gift', 'lookout', 'chowder', 'gas'];

/** Six-junction rectilinear loops (every road axis-aligned, so every road out of a node has its own compass direction). */
const LOOPS = [
  [[1, 1], [3, 1], [5, 1], [5, 4], [3, 4], [1, 4]],   // wide rectangle
  [[1, 1], [4, 1], [4, 3], [6, 3], [6, 5], [1, 5]],   // step down
  [[1, 3], [3, 3], [3, 1], [6, 1], [6, 5], [1, 5]],   // step up
  [[2, 1], [5, 1], [5, 3], [5, 5], [2, 5], [2, 3]],   // tall rectangle
  [[1, 2], [4, 2], [4, 1], [6, 1], [6, 4], [1, 4]],   // notched
];

const DIR_OF = (dx, dy) => (Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
const STEP = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
export const OPPOSITE = { up: 'down', down: 'up', left: 'right', right: 'left' };

/** Distance from point (px, py) to segment a–b. */
function segDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const L = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L));
  return Math.hypot(ax + dx * t - px, ay + dy * t - py);
}

/** Do two axis-aligned segments touch anywhere other than at the shared point `skip` (if given)? */
function segsTouch(a1, a2, b1, b2, skip) {
  const ax0 = Math.min(a1.x, a2.x), ax1 = Math.max(a1.x, a2.x), ay0 = Math.min(a1.y, a2.y), ay1 = Math.max(a1.y, a2.y);
  const bx0 = Math.min(b1.x, b2.x), bx1 = Math.max(b1.x, b2.x), by0 = Math.min(b1.y, b2.y), by1 = Math.max(b1.y, b2.y);
  const x0 = Math.max(ax0, bx0), x1 = Math.min(ax1, bx1), y0 = Math.max(ay0, by0), y1 = Math.min(ay1, by1);
  if (x0 > x1 || y0 > y1) return false;
  // the overlap box is a single point equal to the shared endpoint → fine
  return !(skip && x0 === x1 && y0 === y1 && x0 === skip.x && y0 === skip.y);
}

/**
 * Build the map for a seed.
 * → { nodes: [{ id, x, y, place }], edges: [{ a, b, kind: 'road'|'spur'|'lane' }],
 *     signs: { [nodeId]: nextNodeId }, start, goal, seed }
 * The six loop junctions are named after their place (moose is the start);
 * spur ends are 'closed1' / 'closed2'; the goal is 'moncton'.
 */
export function makeMap(seed = 1) {
  const rng = seededRng(((seed | 0) * 2654435761) >>> 0 || 1);
  const pick = (arr) => arr[Math.floor(rng() * arr.length)];
  let loop = pick(LOOPS).map(([x, y]) => ({ x, y }));
  // flip for variety (the loop stays inside x 1..6, y 1..5)
  if (rng() < 0.5) loop = loop.map((p) => ({ x: 7 - p.x, y: p.y }));
  if (rng() < 0.5) loop = loop.map((p) => ({ x: p.x, y: 6 - p.y }));
  // rotate so the moose can sit anywhere on the loop
  const rot = Math.floor(rng() * loop.length);
  loop = loop.slice(rot).concat(loop.slice(0, rot));

  const nodes = loop.map((p) => ({ id: '', x: p.x, y: p.y, place: '' }));
  const edges = nodes.map((_, i) => ({ a: i, b: (i + 1) % nodes.length, kind: 'road' }));
  const segs = () => edges.map((e) => [nodes[e.a], nodes[e.b], e]);
  const used = (i) => new Set(edges.filter((e) => e.a === i || e.b === i).map((e) => {
    const o = nodes[e.a === i ? e.b : e.a];
    return DIR_OF(o.x - nodes[i].x, o.y - nodes[i].y);
  }));
  const clear = (from, to, fromIdx) => segs().every(([p, q]) => !segsTouch(from, to, p, q, from))
    && nodes.every((n, k) => k === fromIdx || Math.max(Math.abs(n.x - to.x), Math.abs(n.y - to.y)) >= 1)
    && nodes.every((n, k) => k === fromIdx || segDist(n.x, n.y, from.x, from.y, to.x, to.y) >= 1)
    && edges.every((e) => segDist(to.x, to.y, nodes[e.a].x, nodes[e.a].y, nodes[e.b].x, nodes[e.b].y) >= 1);

  // the lane: east from a loop junction (never the moose) with a clear run to the east edge
  const laneCands = [];
  for (let i = 1; i < nodes.length; i++) {
    if (used(i).has('right')) continue;
    const to = { x: GW, y: nodes[i].y };
    if (clear(nodes[i], to, i)) laneCands.push(i);
  }
  const laneAt = pick(laneCands);
  const goalIdx = nodes.push({ id: 'moncton', x: GW, y: nodes[laneAt].y, place: 'moncton' }) - 1;
  edges.push({ a: laneAt, b: goalIdx, kind: 'lane' });

  // two spurs of length 1 into empty grass, from two other junctions (not the moose, not the lane junction)
  const spurFrom = [];
  const order = [1, 2, 3, 4, 5].filter((i) => i !== laneAt);
  for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  for (const i of order) {
    if (spurFrom.length === 2) break;
    const dirs = ['up', 'down', 'left', 'right'].filter((d) => !used(i).has(d));
    for (let k = dirs.length - 1; k > 0; k--) { const j = Math.floor(rng() * (k + 1)); [dirs[k], dirs[j]] = [dirs[j], dirs[k]]; }
    for (const d of dirs) {
      const to = { x: nodes[i].x + STEP[d][0], y: nodes[i].y + STEP[d][1] };
      if (to.x < 0 || to.x > GW - 1 || to.y < 0 || to.y > GH) continue;
      if (!clear(nodes[i], to, i)) continue;
      // keep the goal's row free for the lane's own approach
      if (to.y === nodes[goalIdx].y && to.x > nodes[laneAt].x) continue;
      const k = nodes.push({ id: `closed${spurFrom.length + 1}`, x: to.x, y: to.y, place: 'dead' }) - 1;
      edges.push({ a: i, b: k, kind: 'spur' });
      spurFrom.push(i);
      break;
    }
  }

  // names: moose first, then the other five places shuffled (the gift shop never holds the exit)
  const rest = PLACES.slice(1);
  for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
  if (rest[laneAt - 1] === 'gift') { const s = laneAt % 5; [rest[laneAt - 1], rest[s]] = [rest[s], rest[laneAt - 1]]; }
  nodes[0].place = 'moose';
  for (let i = 1; i < 6; i++) nodes[i].place = rest[i - 1];
  for (let i = 0; i < 6; i++) nodes[i].id = nodes[i].place;

  // painted arrows round the loop, one way or the other
  const cw = rng() < 0.5;
  const signs = {};
  for (let i = 0; i < 6; i++) signs[nodes[i].id] = nodes[(i + (cw ? 1 : 5)) % 6].id;

  return {
    seed,
    nodes,
    edges: edges.map((e) => ({ a: nodes[e.a].id, b: nodes[e.b].id, kind: e.kind })),
    signs,
    start: nodes[0].id,
    goal: 'moncton',
  };
}

const nodeById = (map, id) => map.nodes.find((n) => n.id === id);

/** Roads out of a node: [{ to, dir, kind }] — every dir is distinct. */
export function roadsFrom(map, id) {
  const n = nodeById(map, id);
  if (!n) return [];
  const out = [];
  for (const e of map.edges) {
    if (e.a !== id && e.b !== id) continue;
    const to = e.a === id ? e.b : e.a;
    const m = nodeById(map, to);
    out.push({ to, dir: DIR_OF(m.x - n.x, m.y - n.y), kind: e.kind });
  }
  return out;
}

/**
 * The cycle, computed from the edges alone: strip degree-1 nodes until none
 * are left (the 2-core of a unicyclic graph is its cycle), then walk it in
 * order starting from map.start (or the first cycle node).
 */
export function findCycle(map) {
  const adj = new Map(map.nodes.map((n) => [n.id, new Set()]));
  for (const e of map.edges) { adj.get(e.a).add(e.b); adj.get(e.b).add(e.a); }
  const queue = [...adj.keys()].filter((k) => adj.get(k).size <= 1);
  while (queue.length) {
    const k = queue.pop();
    if (!adj.has(k)) continue;
    for (const o of adj.get(k)) {
      adj.get(o).delete(k);
      if (adj.get(o).size === 1) queue.push(o);
    }
    adj.delete(k);
  }
  if (!adj.size) return [];
  const first = adj.has(map.start) ? map.start : [...adj.keys()][0];
  const ring = [first];
  let prev = null, cur = first;
  for (;;) {
    const next = [...adj.get(cur)].sort().find((o) => o !== prev);
    if (next === undefined || next === first) break;
    if (ring.length > adj.size) return []; // not a simple cycle
    ring.push(next);
    prev = cur; cur = next;
  }
  return ring;
}

const onRing = (ring, a, b) => {
  const i = ring.indexOf(a), j = ring.indexOf(b);
  if (i < 0 || j < 0) return false;
  const d = Math.abs(i - j);
  return d === 1 || d === ring.length - 1;
};

/** Every edge that is not part of the cycle. */
export function edgesOffCycle(map) {
  const ring = findCycle(map);
  return map.edges.filter((e) => !onRing(ring, e.a, e.b));
}

/**
 * The way out: the off-cycle edge that hangs the goal off the cycle — found by
 * walking from the goal along off-cycle edges until reaching a cycle node.
 */
export function exitEdge(map) {
  const ring = new Set(findCycle(map));
  const off = edgesOffCycle(map);
  let at = map.goal, prev = null;
  for (let guard = 0; guard < map.nodes.length; guard++) {
    const e = off.find((x) => (x.a === at || x.b === at) && (x.a === at ? x.b : x.a) !== prev);
    if (!e) return null;
    const next = e.a === at ? e.b : e.a;
    if (ring.has(next)) return e;
    prev = at; at = next;
  }
  return null;
}

/** Driving state: where the car is and how it left the moose. */
export function createDrive(map) {
  return { map, at: map.start, leftToward: null, loops: 0, deadEnds: 0, visited: new Set([map.start]), done: false, steps: 0 };
}

/**
 * Take the road in `dir` from the current junction.
 * → { moved, from, to, kind, end?, first?, event }
 *   'none'     no road that way (or already out)
 *   'dead_end' a spur: the car drives to the cones and U-turns (to = the same junction, end = the cones)
 *   'arrive'   reached the next junction (first = first visit)
 *   'looped'   came back round to the moose from the other side (a fail)
 *   'won'      took the lane to the goal
 */
export function driveStep(state, dir) {
  const from = state.at;
  if (state.done) return { moved: false, from, to: from, kind: null, event: 'none' };
  const road = roadsFrom(state.map, from).find((r) => r.dir === dir);
  if (!road) return { moved: false, from, to: from, kind: null, event: 'none' };
  state.steps++;
  if (road.kind === 'spur') {
    state.deadEnds++;
    return { moved: true, from, to: from, end: road.to, kind: 'spur', event: 'dead_end' };
  }
  if (road.kind === 'lane') {
    state.at = road.to;
    state.done = true;
    return { moved: true, from, to: road.to, kind: 'lane', event: 'won' };
  }
  const start = state.map.start;
  if (from === start) state.leftToward = road.to;
  state.at = road.to;
  const first = !state.visited.has(road.to);
  state.visited.add(road.to);
  if (road.to === start) {
    // back at the moose: round the loop (arrived from the other side) or just backtracked
    const looped = state.leftToward !== null && from !== state.leftToward;
    state.leftToward = null;
    if (looped) { state.loops++; return { moved: true, from, to: start, kind: 'road', first, event: 'looped' }; }
  }
  return { moved: true, from, to: road.to, kind: 'road', first, event: 'arrive' };
}

/** Direction of the painted arrow at the car's junction (null off the loop). */
export function signDir(map, id) {
  const next = map.signs[id];
  if (!next) return null;
  return roadsFrom(map, id).find((r) => r.to === next)?.dir ?? null;
}

/** Shortest route (BFS over the edges) from the start to the goal, as dirs. */
export function routeToGoal(map) {
  const prev = new Map([[map.start, null]]);
  const q = [map.start];
  while (q.length) {
    const u = q.shift();
    if (u === map.goal) break;
    for (const r of roadsFrom(map, u)) {
      if (r.kind === 'spur' || prev.has(r.to)) continue;
      prev.set(r.to, { from: u, dir: r.dir });
      q.push(r.to);
    }
  }
  const dirs = [];
  for (let v = map.goal; prev.get(v); v = prev.get(v).from) dirs.unshift(prev.get(v).dir);
  return dirs;
}

export function solve({ seed = 1 } = {}) {
  const map = makeMap(seed);
  const s = createDrive(map);
  let last = null;
  for (const d of routeToGoal(map)) last = driveStep(s, d);
  return { won: last?.event === 'won' && s.loops === 0, steps: s.steps, score: 100 };
}

// ── drawing (320×240, grid unit 36 px) ──
const W = 320, H = 240, U = 36, OX = 16, OY = 12;
const FONT = '8px "Press Start 2P", monospace';
const PX = (x) => OX + x * U, PY = (y) => OY + y * U;
const PAL = {
  grass: '#3d5a2c', grass2: '#456636', grass3: '#35502a', tuft: '#5d7a3a', leaf: ['#c8562a', '#e08a2a', '#d8b03a', '#9a3a22'],
  trunk: '#4a3020', road: '#2b2b30', roadEdge: '#1c1c20', dash: '#d8c070', node: '#4a4a52', nodeTop: '#6a6a74',
  arrow: '#f08a24', arrowDark: '#8a4a10', lane: '#6a8a3a', laneDirt: '#7a6040', cone: '#f07020', coneStripe: '#f4f0e0',
  signBg: '#1a1410', signText: '#f2e6c4', signEdge: '#8a6a3a', moose: '#5a3a22', car: '#3aa0b8', carDark: '#1f6a80', glass: '#bfe6f0',
  fog: 'rgba(214, 222, 228, ', you: '#f2c14e', goal: '#8ac070',
};
const LABELS = {
  moose: ['MOOSE'], lobster: ['LOBSTER', '$40'], gift: ['GIFT SHOP', 'NO EXIT'], lookout: ['LOOKOUT'],
  chowder: ['CHOWDER'], gas: ['GAS&BAIT'], moncton: ['MONCTON'], dead: ['CLOSED'],
};

function hashN(seed, k) {
  let h = Math.imul((seed | 0) ^ 0x2c1b3c6d, 0x297a2d39) + Math.imul(k + 1, 0x9e3779b1);
  h ^= h >>> 15; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}

/** Static layer: grass, trees, roads, junctions, signs, labels. Rebuilt when the hint changes. */
function drawBase(g, map, v) {
  g.fillStyle = PAL.grass; g.fillRect(0, 0, W, H);
  // checker of slightly different grass, then tufts
  for (let y = 0; y < H; y += 8) for (let x = (y / 8) % 2 ? 0 : 8; x < W; x += 16) { g.fillStyle = PAL.grass2; g.fillRect(x, y, 8, 8); }
  for (let k = 0; k < 140; k++) {
    const x = (hashN(map.seed, k) * W) | 0, y = (hashN(map.seed, k + 500) * H) | 0;
    g.fillStyle = k % 3 ? PAL.tuft : PAL.grass3; g.fillRect(x, y, 2, 1); g.fillRect(x + 1, y - 1, 1, 1);
  }
  const byId = new Map(map.nodes.map((n) => [n.id, n]));
  const nearRoad = (x, y, pad) => map.edges.some((e) => {
    const a = byId.get(e.a), b = byId.get(e.b);
    return segDist(x, y, PX(a.x), PY(a.y), PX(b.x), PY(b.y)) < pad;
  }) || map.nodes.some((n) => Math.hypot(PX(n.x) - x, PY(n.y) - y) < pad + 8);
  // autumn trees in the empty grass
  for (let k = 0; k < 90; k++) {
    const x = 6 + ((hashN(map.seed, k + 900) * (W - 12)) | 0), y = 8 + ((hashN(map.seed, k + 1900) * (H - 14)) | 0);
    if (nearRoad(x, y, 20)) continue;
    const c = PAL.leaf[(hashN(map.seed, k + 2900) * PAL.leaf.length) | 0];
    g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(x - 4, y + 3, 10, 3);
    g.fillStyle = PAL.trunk; g.fillRect(x, y + 1, 2, 4);
    g.fillStyle = c; g.fillRect(x - 3, y - 5, 8, 6); g.fillRect(x - 2, y - 7, 6, 2);
    g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(x - 2, y - 6, 2, 2);
  }
  // roads
  for (const e of map.edges) {
    const a = byId.get(e.a), b = byId.get(e.b);
    const ax = PX(a.x), ay = PY(a.y), bx = PX(b.x), by = PY(b.y);
    if (e.kind === 'lane') {
      // overgrown dirt lane: two faint wheel ruts with grass between, no arrow
      const alpha = v.hint ? 0.95 : 0.5;
      const horiz = ay === by;
      const len = Math.abs(horiz ? bx - ax : by - ay), sx = Math.sign(bx - ax), sy = Math.sign(by - ay);
      for (let t = 4; t < len; t += 6) {
        const x = ax + sx * t, y = ay + sy * t;
        g.fillStyle = `rgba(122, 96, 64, ${alpha})`;
        if (horiz) { g.fillRect(x, y - 4, 4, 2); g.fillRect(x, y + 2, 4, 2); } else { g.fillRect(x - 4, y, 2, 4); g.fillRect(x + 2, y, 2, 4); }
        g.fillStyle = `rgba(110, 150, 60, ${alpha})`;
        if (horiz) g.fillRect(x + 1, y - 1, 2, 2); else g.fillRect(x - 1, y + 1, 2, 2);
      }
      continue;
    }
    const w = e.kind === 'spur' ? 8 : 10;
    g.fillStyle = PAL.roadEdge;
    g.fillRect(Math.min(ax, bx) - w / 2 - 1, Math.min(ay, by) - w / 2 - 1, Math.abs(bx - ax) + w + 2, Math.abs(by - ay) + w + 2);
    g.fillStyle = PAL.road;
    g.fillRect(Math.min(ax, bx) - w / 2, Math.min(ay, by) - w / 2, Math.abs(bx - ax) + w, Math.abs(by - ay) + w);
    if (e.kind === 'road') {
      g.fillStyle = PAL.dash;
      const horiz = ay === by, len = Math.abs(horiz ? bx - ax : by - ay);
      for (let t = 8; t < len - 8; t += 8) {
        if (horiz) g.fillRect(Math.min(ax, bx) + t, ay, 4, 1); else g.fillRect(ax, Math.min(ay, by) + t, 1, 4);
      }
    }
  }
  // cones at spur ends + Moncton marker
  for (const n of map.nodes) {
    const x = PX(n.x), y = PY(n.y);
    if (n.place === 'dead') {
      for (const dx of [-5, 0, 5]) {
        g.fillStyle = PAL.cone; g.fillRect(x + dx - 2, y - 3, 4, 6); g.fillRect(x + dx - 3, y + 2, 6, 2);
        g.fillStyle = PAL.coneStripe; g.fillRect(x + dx - 2, y - 1, 4, 1);
      }
    } else if (n.place === 'moncton') {
      // a little town: two houses and a church spire, brighter once the hint is open
      g.globalAlpha = v.hint ? 1 : 0.8;
      g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(x - 6, y + 4, 16, 2);
      g.fillStyle = '#d8d0bc'; g.fillRect(x - 5, y - 2, 6, 6); g.fillRect(x + 3, y - 4, 5, 8);
      g.fillStyle = '#8a3a2a'; g.fillRect(x - 6, y - 4, 8, 2); g.fillRect(x - 4, y - 5, 4, 1);
      g.fillStyle = '#5a6a7a'; g.fillRect(x + 2, y - 6, 7, 2); g.fillRect(x + 5, y - 10, 1, 4);
      g.fillStyle = '#3a2a1a'; g.fillRect(x - 3, y + 1, 2, 3); g.fillRect(x + 5, y, 1, 2);
      g.globalAlpha = 1;
    } else {
      g.fillStyle = PAL.roadEdge; g.fillRect(x - 7, y - 7, 14, 14);
      g.fillStyle = PAL.node; g.fillRect(x - 6, y - 6, 12, 12);
      g.fillStyle = PAL.nodeTop; g.fillRect(x - 4, y - 4, 8, 8);
      if (n.place === 'moose') drawMoose(g, x, y);
    }
  }
  // painted DETOUR arrows on the asphalt just past each junction
  for (const n of map.nodes) {
    const d = signDir(map, n.id);
    if (!d) continue;
    const [sx, sy] = STEP[d];
    drawArrow(g, PX(n.x) + sx * 16, PY(n.y) + sy * 16, d);
  }
  // labels (little pixel signs)
  g.font = FONT; g.textBaseline = 'top'; g.textAlign = 'left';
  for (const b of v.labels) {
    g.fillStyle = PAL.signEdge; g.fillRect(b.x - 1, b.y - 1, b.w + 2, b.h + 2);
    g.fillStyle = b.dead ? '#5a1a10' : PAL.signBg; g.fillRect(b.x, b.y, b.w, b.h);
    g.fillStyle = b.goal ? PAL.goal : PAL.signText;
    b.lines.forEach((t, i) => g.fillText(t, b.x + 2, b.y + 2 + i * 9));
  }
}

function drawMoose(g, x, y) {
  // a tiny brown moose statue on the junction
  g.fillStyle = PAL.moose; g.fillRect(x - 4, y - 1, 7, 3); g.fillRect(x - 4, y + 2, 1, 2); g.fillRect(x + 2, y + 2, 1, 2);
  g.fillRect(x + 3, y - 3, 2, 3);
  g.fillStyle = '#c8a070'; g.fillRect(x + 2, y - 5, 1, 2); g.fillRect(x + 5, y - 5, 1, 2); g.fillRect(x + 2, y - 5, 4, 1);
}

function drawArrow(g, x, y, d) {
  // an orange chevron arrow painted on the road, pointing `d`
  g.save();
  g.translate(x, y);
  g.rotate({ right: 0, down: Math.PI / 2, left: Math.PI, up: -Math.PI / 2 }[d]);
  g.fillStyle = PAL.arrowDark; g.fillRect(-6, 0, 8, 3); g.fillRect(2, -3, 1, 8); g.fillRect(3, -2, 1, 6); g.fillRect(4, -1, 1, 4); g.fillRect(5, 0, 1, 2);
  g.fillStyle = PAL.arrow;
  g.fillRect(-6, -1, 8, 2);
  g.fillRect(1, -4, 1, 7); g.fillRect(2, -3, 1, 5); g.fillRect(3, -2, 1, 3); g.fillRect(4, -1, 1, 1);
  g.restore();
}

/** Place every label in a spot that keeps clear of roads and other labels. */
function layoutLabels(map, g) {
  g.font = FONT;
  const textW = (t) => Math.ceil(g.measureText(t).width);
  const byId = new Map(map.nodes.map((n) => [n.id, n]));
  const boxes = [];
  const roadBoxes = map.edges.map((e) => {
    const a = byId.get(e.a), b = byId.get(e.b);
    return { x: Math.min(PX(a.x), PX(b.x)) - 6, y: Math.min(PY(a.y), PY(b.y)) - 6, w: Math.abs(PX(a.x) - PX(b.x)) + 12, h: Math.abs(PY(a.y) - PY(b.y)) + 12 };
  });
  const hit = (r, s) => r.x < s.x + s.w && s.x < r.x + r.w && r.y < s.y + s.h && s.y < r.y + r.h;
  const nodesFirst = [...map.nodes].sort((a, b) => (a.place === 'dead') - (b.place === 'dead'));
  for (const n of nodesFirst) {
    const lines = LABELS[n.place] || [n.place.toUpperCase()];
    const w = Math.max(...lines.map(textW)) + 4, h = lines.length * 9 + 3;
    const x = PX(n.x), y = PY(n.y);
    const cands = [
      { x: x - w / 2, y: y - 10 - h }, { x: x - w / 2, y: y + 11 },
      { x: x + 11, y: y - h / 2 }, { x: x - 11 - w, y: y - h / 2 },
      { x: x + 9, y: y - 9 - h }, { x: x - 9 - w, y: y - 9 - h }, { x: x + 9, y: y + 9 }, { x: x - 9 - w, y: y + 9 },
    ].map((c) => ({ x: Math.round(Math.max(1, Math.min(W - w - 1, c.x))), y: Math.round(Math.max(1, Math.min(H - h - 1, c.y))), w, h }));
    const score = (c) => roadBoxes.filter((r) => hit(c, r)).length * 2 + boxes.filter((b) => hit(c, b)).length * 5;
    let best = cands[0], bestS = Infinity;
    for (const c of cands) { const s = score(c); if (s < bestS) { best = c; bestS = s; } if (s === 0) break; }
    boxes.push({ ...best, lines, dead: n.place === 'dead', goal: n.place === 'moncton' });
  }
  return boxes;
}

function drawCar(g, x, y, d, bump) {
  const horiz = d === 'left' || d === 'right';
  const w = horiz ? 12 : 8, h = horiz ? 8 : 12;
  x = Math.round(x); y = Math.round(y + bump);
  g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(x - w / 2 + 1, y - h / 2 + 2, w, h);
  g.fillStyle = PAL.carDark; g.fillRect(x - w / 2, y - h / 2, w, h);
  g.fillStyle = PAL.car; g.fillRect(x - w / 2 + 1, y - h / 2 + 1, w - 2, h - 2);
  // windscreen at the front
  g.fillStyle = PAL.glass;
  if (d === 'right') g.fillRect(x + 2, y - 3, 2, 6);
  else if (d === 'left') g.fillRect(x - 4, y - 3, 2, 6);
  else if (d === 'down') g.fillRect(x - 3, y + 2, 6, 2);
  else g.fillRect(x - 3, y - 4, 6, 2);
  // roof rack luggage
  g.fillStyle = '#c8aa76';
  if (horiz) g.fillRect(x - 3, y - 2, 4, 4); else g.fillRect(x - 2, y - 1, 4, 4);
}

/**
 * ctx.opts: { seed = 1 }
 * Resolves { won: true, score } when the car takes the lane to Moncton.
 */
export async function run(ctx) {
  const T = ctx.text || DETOUR_TEXT;
  const opts = ctx.opts || {};
  const reduced = !!ctx.reducedMotion;
  const map = makeMap(opts.seed ?? 1);
  const drive = createDrive(map);
  const byId = new Map(map.nodes.map((n) => [n.id, n]));
  const placeName = (id) => T.places?.[byId.get(id)?.place] || id;

  const canvas = el('canvas', { class: 'mg-canvas dt-canvas', width: W, height: H, role: 'img', 'aria-label': T.title });
  const sayLine = el('span', { class: 'mg-say-line', text: T.start });
  const sayWho = el('span', { class: 'mg-say-who px' });
  const say = el('p', { class: 'mg-say dt-say', 'aria-live': 'polite' }, sayWho, sayLine);
  // screen-reader / keyboard road buttons (the d-pad and map taps are the visible controls)
  const roadBtns = el('div', { class: 'dt-roads', role: 'group' });
  ctx.body.append(el('div', { class: 'mg-stack dt' }, canvas, roadBtns, say));
  ctx.body.classList.add('is-ui');
  const base = document.createElement('canvas');
  base.width = W; base.height = H;
  const bg = base.getContext('2d');
  const g = canvas.getContext('2d');

  const view = { hint: false, labels: layoutLabels(map, bg) };
  const car = { x: PX(byId.get(map.start).x), y: PY(byId.get(map.start).y), dir: signDir(map, map.start) || 'right' };
  let anim = null; // { pts: [[x,y],…], t0, dur, resolve }
  let busy = false, over = false, fog = 0, sawLabmate = false, sawLobster = false, dirtyBase = true;
  let finish;
  const done = new Promise((res) => { finish = res; });
  const onAbort = () => { if (anim) anim.resolve(); finish({ won: false, score: 0 }); };
  ctx.signal.addEventListener('abort', onAbort, { once: true });

  function setSay(text, who = '', isText = false) {
    sayLine.textContent = text;
    sayWho.textContent = who;
    sayWho.hidden = !who;
    say.classList.toggle('is-text', isText);
  }
  function paintRoads() {
    const here = byId.get(drive.at);
    const rs = drive.done ? [] : roadsFrom(map, drive.at);
    roadBtns.replaceChildren(...rs.map((r) => el('button', {
      type: 'button', class: 'dt-road', tabindex: '-1', 'aria-label': fmt(T.roadLabel, { dir: T.dirs?.[r.dir] || r.dir }),
      onpointerdown: (e) => e.stopPropagation(),
      onclick: (e) => { e.stopPropagation(); take(r.dir).catch(() => {}); },
    }, T.dirs?.[r.dir] || r.dir)));
    canvas.setAttribute('aria-label', `${T.title}: ${placeName(here.id)}`);
  }

  /** Glide the car along a polyline (pixel points); resolves when it arrives. */
  function glide(pts, dur) {
    return new Promise((resolve) => {
      if (reduced) dur = Math.min(dur, 120);
      anim = { pts, t0: 0, dur, resolve };
    });
  }

  async function take(dir) {
    if (busy || over) return;
    const res = driveStep(drive, dir);
    if (!res.moved) return;
    busy = true;
    ctx.audio?.play?.('select');
    const a = byId.get(res.from);
    const p0 = [PX(a.x), PY(a.y)];
    car.dir = dir;
    try {
      if (res.event === 'dead_end') {
        const b = byId.get(res.end);
        const p1 = [PX(b.x) - STEP[dir][0] * 9, PY(b.y) - STEP[dir][1] * 9];
        await glide([p0, p1], 380);
        ctx.setStatus(T.deadEnd);
        setSay(T.deadEnd, T.places.dead);
        await ctx.sleep(reduced ? 250 : 450);
        car.dir = OPPOSITE[dir];
        await glide([p1, p0], 380);
      } else if (res.event === 'won') {
        const b = byId.get(res.to);
        ctx.setStatus(T.lane);
        setSay(T.lane, '');
        await glide([p0, [PX(b.x) - 6, PY(b.y)]], 1400);
        over = true;
        ctx.attempts.succeed();
        ctx.audio?.play?.('confirm');
        ctx.setStatus(T.won);
        setSay(T.won, T.places.moncton);
        await ctx.sleep(2000);
        finish({ won: true, score: Math.max(0, 100 - drive.loops * 20 - drive.deadEnds * 5) });
        return;
      } else {
        const b = byId.get(res.to);
        await glide([p0, [PX(b.x), PY(b.y)]], 520);
        if (res.event === 'looped') {
          ctx.attempts.fail();
          ctx.audio?.play?.('back');
          fog = Math.min(3, fog + 1);
          ctx.setStatus(T.looped);
          setSay(T.looped, '');
          if (!sawLabmate) {
            sawLabmate = true;
            await ctx.sleep(reduced ? 1200 : 1800);
            setSay(T.labmate, '', true);
          }
        } else {
          const name = placeName(res.to);
          ctx.setStatus(fmt(T.arrive, { place: name }));
          if (byId.get(res.to).place === 'lobster' && !sawLobster) { sawLobster = true; setSay(T.lobster, name); }
          else setSay(fmt(T.arrive, { place: name }));
        }
      }
    } catch { return; }
    paintRoads();
    busy = false;
  }

  const offDir = ctx.onDir((d) => { take(d).catch(() => {}); });
  // A follows the painted arrow, like everybody else does
  const offPress = ctx.onPress(() => { const d = signDir(map, drive.at); if (d) take(d).catch(() => {}); });
  const offHint = ctx.onHint(() => { view.hint = true; dirtyBase = true; });

  // tap the map: the road out of the current junction nearest the tap
  const onPointer = (e) => {
    e.stopPropagation();
    if (busy || over) return;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width) return;
    const scale = Math.min(rect.width / W, rect.height / H);
    const ox = rect.left + (rect.width - W * scale) / 2, oy = rect.top + (rect.height - H * scale) / 2;
    const x = (e.clientX - ox) / scale, y = (e.clientY - oy) / scale;
    const here = byId.get(drive.at);
    let best = null, bestD = e.pointerType === 'touch' ? 40 : 30;
    for (const r of roadsFrom(map, drive.at)) {
      const b = byId.get(r.to);
      const d = segDist(x, y, PX(here.x), PY(here.y), PX(b.x), PY(b.y));
      // a tap right on the junction itself is ambiguous: ignore it
      if (Math.hypot(x - PX(here.x), y - PY(here.y)) < 8) continue;
      if (d < bestD) { bestD = d; best = r; }
    }
    if (best) take(best.dir).catch(() => {});
  };
  canvas.addEventListener('pointerdown', onPointer);

  const offTick = ctx.onTick((now) => {
    if (dirtyBase) { drawBase(bg, map, view); dirtyBase = false; }
    let bump = 0;
    if (anim) {
      if (!anim.t0) anim.t0 = now;
      const p = Math.min(1, (now - anim.t0) / anim.dur);
      const e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
      const [a, b] = anim.pts;
      car.x = a[0] + (b[0] - a[0]) * e; car.y = a[1] + (b[1] - a[1]) * e;
      if (drive.done && !reduced) bump = ((now / 70) | 0) % 2;
      if (p >= 1) { const r = anim.resolve; anim = null; r(); }
    }
    g.drawImage(base, 0, 0);
    // available roads: small gold chevrons by the car while it waits
    if (!busy && !over) {
      const here = byId.get(drive.at);
      const blink = reduced || ((now / 400) | 0) % 2 === 0;
      if (blink) for (const r of roadsFrom(map, drive.at)) {
        const [sx, sy] = STEP[r.dir];
        const x = PX(here.x) + sx * 10, y = PY(here.y) + sy * 10;
        g.fillStyle = PAL.you;
        g.fillRect(x - 1 + sx, y - 1 + sy, 2, 2);
      }
    }
    drawCar(g, car.x, car.y, car.dir, bump);
    // fog drifts in, thicker each time round the loop
    const k = 0.08 + fog * 0.07;
    const off = reduced ? 0 : now * 0.006;
    for (let i = 0; i < 5; i++) {
      const y = 20 + i * 48 + Math.sin(off * 0.3 + i) * 6;
      const x = ((off * (i % 2 ? 1 : -1) * 6 + i * 70) % (W + 160)) - 80;
      g.fillStyle = `${PAL.fog}${k})`;
      g.fillRect(Math.round(x), Math.round(y), 160, 10);
      g.fillRect(Math.round(x) + 20, Math.round(y) - 4, 110, 4);
      g.fillRect(Math.round(x) - 40 + W / 2, Math.round(y) + 22, 120, 6);
    }
  });

  setSay(T.start);
  ctx.setStatus(fmt(T.arrive, { place: placeName(map.start) }));
  paintRoads();
  document.fonts?.load?.(FONT).then(() => { view.labels = layoutLabels(map, bg); dirtyBase = true; }, () => {});

  try {
    return await done;
  } finally {
    offDir(); offPress(); offHint(); offTick();
    canvas.removeEventListener('pointerdown', onPointer);
    ctx.signal.removeEventListener('abort', onAbort);
  }
}
