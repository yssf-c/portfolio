// ═══════════════════════════════════════════════
// THE SUBWAY — a weighted shortest-path puzzle on a
// small transit map (Chapter 5, New York). Lines run
// through stations; each hop has a time in minutes;
// changing line costs a transfer. Youssef plans a
// round trip (arena → souvenir cart → arena) station
// by station; it has to fit the clock (40 minutes to
// tip-off, with the stop at the cart). Pure (no DOM):
// js/minigames/subway.js draws it, the tests and the
// Node driver solve it with Dijkstra.
//
// net = {
//   stations: [{ id, name, x, y }],        x / y: where it sits on the map card
//   lines: [{ id, name, color, stops: [ids], mins: n | [n per hop] }],
//   transfer,                               minutes to change line
//   dwell,                                  minutes at the goal (the cart)
//   budget,                                 the clock, in minutes
//   start, goal,                            station ids
// }
//
// API
//   hops(net)                       → [{ a, b, line, mins }] (both directions)
//   neighbours(net, id)             → station ids one hop away (any line)
//   shortest(net, from, to)         → { mins, path: [ids], lines: [line per hop] } | null
//                                     (Dijkstra over (station, line) with transfers)
//   rideTime(net, path)             → { mins, lines } | null  the best way to ride a
//                                     station sequence (each pair must be one hop)
//   judgeTrip(net, path)            → { ok, mins, reason?: 'route'|'cart'|'home'|'late', lines }
//   solveTrip(net)                  → { path, mins, lines } the fastest round trip
// ═══════════════════════════════════════════════

const hopMins = (line, i) => {
  const m = Array.isArray(line.mins) ? line.mins[i] : line.mins;
  return Math.max(0, Number(m) || 0);
};

export function hops(net) {
  const out = [];
  for (const line of net.lines || []) {
    for (let i = 0; i + 1 < line.stops.length; i++) {
      const a = line.stops[i], b = line.stops[i + 1], mins = hopMins(line, i);
      out.push({ a, b, line: line.id, mins }, { a: b, b: a, line: line.id, mins });
    }
  }
  return out;
}

export function neighbours(net, id) {
  return [...new Set(hops(net).filter((h) => h.a === id).map((h) => h.b))];
}

/** Dijkstra over (station, line): riding on costs the hop, changing line adds net.transfer. */
export function shortest(net, from, to) {
  if (from === to) return { mins: 0, path: [from], lines: [] };
  const H = hops(net);
  const T = Math.max(0, Number(net.transfer) || 0);
  const key = (s, l) => `${s}|${l || ''}`;
  const dist = new Map([[key(from, null), 0]]);
  const prev = new Map();
  const open = [{ s: from, l: null, d: 0 }];
  while (open.length) {
    open.sort((p, q) => p.d - q.d);
    const cur = open.shift();
    if (cur.d > (dist.get(key(cur.s, cur.l)) ?? Infinity)) continue;
    if (cur.s === to) {
      const path = [], lines = [];
      let k = key(cur.s, cur.l);
      while (prev.has(k)) {
        const p = prev.get(k);
        path.unshift(k.split('|')[0]);
        lines.unshift(k.split('|')[1]);
        k = p;
      }
      path.unshift(from);
      return { mins: cur.d, path, lines };
    }
    for (const h of H) {
      if (h.a !== cur.s) continue;
      const d = cur.d + h.mins + (cur.l && cur.l !== h.line ? T : 0);
      const k = key(h.b, h.line);
      if (d < (dist.get(k) ?? Infinity)) {
        dist.set(k, d);
        prev.set(k, key(cur.s, cur.l));
        open.push({ s: h.b, l: h.line, d });
      }
    }
  }
  return null;
}

/** The best way to ride an exact station sequence (each step one hop on some line). */
export function rideTime(net, path) {
  if (!Array.isArray(path) || path.length < 1) return null;
  const H = hops(net);
  const T = Math.max(0, Number(net.transfer) || 0);
  // dp over the line used on the last hop
  let dp = new Map([[null, { mins: 0, lines: [] }]]);
  for (let i = 0; i + 1 < path.length; i++) {
    const opts = H.filter((h) => h.a === path[i] && h.b === path[i + 1]);
    if (!opts.length) return null;
    const next = new Map();
    for (const [l, v] of dp) {
      for (const h of opts) {
        const mins = v.mins + h.mins + (l && l !== h.line ? T : 0);
        const best = next.get(h.line);
        if (!best || mins < best.mins) next.set(h.line, { mins, lines: [...v.lines, h.line] });
      }
    }
    dp = next;
  }
  let best = null;
  for (const v of dp.values()) if (!best || v.mins < best.mins) best = v;
  return best;
}

/**
 * Judge a planned round trip. A transfer at the cart is free (Youssef gets off
 * there anyway); the dwell at the cart is added once.
 */
export function judgeTrip(net, path) {
  const fail = (reason, mins = 0, lines = []) => ({ ok: false, reason, mins, lines });
  if (!Array.isArray(path) || path[0] !== net.start) return fail('route');
  const g = path.indexOf(net.goal);
  if (g < 0) return fail('cart');
  const out = rideTime(net, path.slice(0, g + 1));
  const back = rideTime(net, path.slice(g));
  if (!out || !back) return fail('route');
  const mins = out.mins + (Number(net.dwell) || 0) + back.mins;
  const lines = [...out.lines, ...back.lines];
  if (path[path.length - 1] !== net.start) return fail('home', mins, lines);
  if (mins > net.budget) return fail('late', mins, lines);
  return { ok: true, mins, lines };
}

export function solveTrip(net) {
  const a = shortest(net, net.start, net.goal);
  const b = shortest(net, net.goal, net.start);
  if (!a || !b) return null;
  return { path: [...a.path, ...b.path.slice(1)], mins: a.mins + (Number(net.dwell) || 0) + b.mins, lines: [...a.lines, ...b.lines] };
}
