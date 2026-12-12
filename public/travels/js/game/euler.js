// ═══════════════════════════════════════════════
// EULER — the canal-ring bridge puzzle (Chapter 3,
// Amsterdam): cross every bridge exactly once. Pure
// graph maths plus a tiny crossing tracker the map set
// piece feeds with every landed step (no DOM).
//
// A puzzle graph is plain data:
//   { banks: ['outer', 'heren', 'keizer'],
//     bridges: [{ id, x, y, a, b, axis: 'v' | 'h' }] }
// Each bridge is ONE map tile spanning a one-tile canal. axis 'v' joins
// the bank north of it (a) to the bank south of it (b); 'h' joins west (a)
// to east (b). Banks are just names: the far side of the bridge Youssef
// steps off tells the tracker where he stands now.
//
// Euler: a connected multigraph has a walk using every edge once iff it
// has 0 or 2 vertices of odd degree; with 2, the walk must start on one
// odd vertex and end on the other (Königsberg had four odd banks).
//
// API
//   degrees(graph)                 → { bank: n }
//   oddBanks(graph)                → banks with an odd number of bridges
//   isConnected(graph)             → every bank reaches every other one
//   hasEulerPath(graph)            → connected and 0 or 2 odd banks
//   eulerPath(graph, start)        → [bridge index…] using each once, or null
//   createCrossing(graph)          → tracker { used, bank, on, prev, status }
//   crossArrive(st, x, y)          → null | { type: 'cross', n, total, index, bank }
//                                     | { type: 'win' } | { type: 'fail', reason: 'stuck' }
//   isRaised(st, x, y)             a crossed bridge (solid while the puzzle runs)
//   crossReset(st)                 back to "nothing crossed yet"
//   bridgeAt(graph, x, y)          → index | -1
// ═══════════════════════════════════════════════

export function bridgeAt(graph, x, y) {
  return graph.bridges.findIndex((b) => b.x === x && b.y === y);
}

export function degrees(graph) {
  const d = Object.fromEntries(graph.banks.map((k) => [k, 0]));
  for (const b of graph.bridges) { d[b.a] = (d[b.a] || 0) + 1; d[b.b] = (d[b.b] || 0) + 1; }
  return d;
}

export const oddBanks = (graph) => Object.entries(degrees(graph)).filter(([, n]) => n % 2 === 1).map(([k]) => k);

export function isConnected(graph) {
  const seen = new Set([graph.banks[0]]);
  const todo = [graph.banks[0]];
  while (todo.length) {
    const k = todo.pop();
    for (const b of graph.bridges) {
      const o = b.a === k ? b.b : b.b === k ? b.a : null;
      if (o && !seen.has(o)) { seen.add(o); todo.push(o); }
    }
  }
  return graph.banks.every((k) => seen.has(k) || degrees(graph)[k] === 0);
}

export function hasEulerPath(graph) {
  const odd = oddBanks(graph).length;
  return isConnected(graph) && (odd === 0 || odd === 2);
}

/** Hierholzer: an order of bridge indices crossing each once, starting on `start`. */
export function eulerPath(graph, start) {
  if (!hasEulerPath(graph)) return null;
  const odd = oddBanks(graph);
  if (odd.length === 2 && !odd.includes(start)) return null;
  const used = new Set();
  const stack = [{ bank: start, via: -1 }];
  const out = [];
  while (stack.length) {
    const top = stack[stack.length - 1];
    const i = graph.bridges.findIndex((b, k) => !used.has(k) && (b.a === top.bank || b.b === top.bank));
    if (i < 0) { stack.pop(); if (top.via >= 0) out.push(top.via); continue; }
    used.add(i);
    const b = graph.bridges[i];
    stack.push({ bank: b.a === top.bank ? b.b : b.a, via: i });
  }
  out.reverse();
  return out.length === graph.bridges.length ? out : null;
}

export function createCrossing(graph) {
  return { graph, used: new Set(), bank: null, on: -1, from: null, prev: null, status: 'running' };
}

export function crossReset(st) {
  st.used = new Set(); st.bank = null; st.on = -1; st.from = null; st.prev = null; st.status = 'running';
  return st;
}

export const isRaised = (st, x, y) => {
  const i = bridgeAt(st.graph, x, y);
  return i >= 0 && st.used.has(i);
};

/** Which side of bridge b the tile (x, y) is on: 'a' | 'b' | null. */
function side(b, x, y) {
  if ((b.axis || 'v') === 'v') return x === b.x ? (y < b.y ? 'a' : y > b.y ? 'b' : null) : null;
  return y === b.y ? (x < b.x ? 'a' : x > b.x ? 'b' : null) : null;
}

export function crossArrive(st, x, y) {
  if (st.status !== 'running') return null;
  const g = st.graph;
  const prev = st.prev;
  st.prev = { x, y };
  const i = bridgeAt(g, x, y);
  if (i >= 0) {
    // stepping onto a bridge: remember which bank we came from
    if (st.on !== i) { st.on = i; st.from = prev ? side(g.bridges[i], prev.x, prev.y) : null; }
    return null;
  }
  if (st.on < 0) return null;
  const b = g.bridges[st.on];
  const to = side(b, x, y);
  const k = st.on;
  st.on = -1;
  if (!to || to === st.from) return null; // stepped back the way you came: not a crossing
  st.used.add(k);
  st.bank = to === 'a' ? b.a : b.b;
  const ev = { type: 'cross', n: st.used.size, total: g.bridges.length, index: k, bank: st.bank };
  if (st.used.size >= g.bridges.length) { st.status = 'won'; return { ...ev, type: 'win' }; }
  const left = g.bridges.some((o, j) => !st.used.has(j) && (o.a === st.bank || o.b === st.bank));
  if (!left) { st.status = 'failed'; return { ...ev, type: 'fail', reason: 'stuck' }; }
  return ev;
}
