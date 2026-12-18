// ═══════════════════════════════════════════════
// TIMED TERRAIN — tiles that change with time.
// Pure (no DOM): every pattern is a function of the
// elapsed milliseconds `t`, so a set piece only keeps
// its start time (a retry or a reload just resets the
// clock) and the Node tests can ask "can a walker beat
// it?" without running a frame loop.
//
// Specs (plain data; a chapter writes them, js/game/setpiece.js
// runs them, the renderer draws `covers` as water / ice / …):
//
//   sweep  a front that advances one row (or column) every stepMs
//     { kind: 'sweep', axis: 'y' | 'x', from, to, delayMs, stepMs,
//       band?: [lo, hi] (columns for axis y, rows for axis x),
//       dry?: [[x0, y0, x1, y1], …] (never covered: raised rocks),
//       tile?: 'water' }
//     The Fundy tide: axis 'y', from the bottom row up to the top.
//
//   pulse  on for durMs once every periodMs (after offsetMs), over a rect
//     { kind: 'pulse', periodMs, durMs, offsetMs?, rect?: [x0, y0, x1, y1] }
//     Gusts on a rhythm, a shot clock's buzzer, the noon gun.
//
//   cells  explicit tiles, each covered from `at` (until `until`)
//     { kind: 'cells', cells: [{ x, y, at, until? }] }
//     Cracking ice, collapsing planks, a floor that drops in order.
//
// API
//   front(spec, t)            sweep: the row/column the front has reached (null before it starts)
//   covers(spec, t, x, y)     is (x, y) covered at time t
//   coveredAt(spec, x, y)     earliest t at which (x, y) is covered (Infinity = never)
//   progress(spec, t)         0..1 how far the pattern has run (sweep / cells)
//   pulseOn(spec, t)          pulse: on right now
//   raceMargin(spec, path, msPerStep, t0?)
//                             walking `path` ([{x,y}], first = start tile) at
//                             msPerStep from t0: the smallest (coveredAt − arrival)
//                             over the tiles, in ms. > 0 means the walker is
//                             never caught. Used by tests and tuning.
// ═══════════════════════════════════════════════

const num = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);

function inDry(spec, x, y) {
  const dry = spec.dry;
  if (!Array.isArray(dry)) return false;
  for (const r of dry) if (x >= r[0] && x <= r[2] && y >= r[1] && y <= r[3]) return true;
  return false;
}

function sweepDir(spec) { return num(spec.to) >= num(spec.from) ? 1 : -1; }
function sweepSteps(spec) { return Math.abs(num(spec.to) - num(spec.from)); }

/** Sweep: the row (axis y) or column (axis x) the front has reached at t, or null. */
export function front(spec, t) {
  if (!spec || spec.kind !== 'sweep') return null;
  const since = t - num(spec.delayMs);
  if (since < 0) return null;
  const k = Math.min(sweepSteps(spec), Math.floor(since / Math.max(1, num(spec.stepMs, 1000))));
  return num(spec.from) + k * sweepDir(spec);
}

/** Earliest time (ms) at which (x, y) is covered; Infinity if it never is. */
export function coveredAt(spec, x, y) {
  if (!spec) return Infinity;
  if (spec.kind === 'sweep') {
    if (inDry(spec, x, y)) return Infinity;
    const along = spec.axis === 'x' ? x : y;
    const across = spec.axis === 'x' ? y : x;
    if (Array.isArray(spec.band) && (across < spec.band[0] || across > spec.band[1])) return Infinity;
    const k = (along - num(spec.from)) * sweepDir(spec);
    if (k < 0 || k > sweepSteps(spec)) return Infinity;
    return num(spec.delayMs) + k * Math.max(1, num(spec.stepMs, 1000));
  }
  if (spec.kind === 'cells') {
    let best = Infinity;
    for (const c of spec.cells || []) if (c.x === x && c.y === y && num(c.at) < best) best = num(c.at);
    return best;
  }
  if (spec.kind === 'pulse') {
    if (!inRect(spec.rect, x, y)) return Infinity;
    return num(spec.offsetMs);
  }
  return Infinity;
}

function inRect(r, x, y) {
  return !Array.isArray(r) || (x >= r[0] && x <= r[2] && y >= r[1] && y <= r[3]);
}

/** Pulse: on right now (t in ms). */
export function pulseOn(spec, t) {
  if (!spec || spec.kind !== 'pulse') return false;
  const since = t - num(spec.offsetMs);
  if (since < 0) return false;
  const period = Math.max(1, num(spec.periodMs, 1000));
  return since % period < num(spec.durMs);
}

/** Is (x, y) covered at time t. */
export function covers(spec, t, x, y) {
  if (!spec) return false;
  if (spec.kind === 'pulse') return inRect(spec.rect, x, y) && pulseOn(spec, t);
  if (spec.kind === 'cells') {
    for (const c of spec.cells || []) {
      if (c.x === x && c.y === y && t >= num(c.at) && (c.until == null || t < num(c.until))) return true;
    }
    return false;
  }
  return t >= coveredAt(spec, x, y);
}

/** 0..1: how far a sweep / cells pattern has run at t. */
export function progress(spec, t) {
  if (!spec) return 0;
  if (spec.kind === 'sweep') {
    const total = num(spec.delayMs) + sweepSteps(spec) * Math.max(1, num(spec.stepMs, 1000));
    return total > 0 ? Math.max(0, Math.min(1, t / total)) : 1;
  }
  if (spec.kind === 'cells') {
    const last = Math.max(0, ...(spec.cells || []).map((c) => num(c.at)));
    return last > 0 ? Math.max(0, Math.min(1, t / last)) : 1;
  }
  return 0;
}

/**
 * Walking `path` from t0 at msPerStep: the tightest gap (ms) between the
 * terrain reaching a tile and Youssef leaving it. The walker stands on tile
 * i from t0 + i·ms until t0 + (i+1)·ms, so he is caught if the tile is
 * covered before he steps off it. > 0 = never caught.
 */
export function raceMargin(spec, path, msPerStep, t0 = 0) {
  let margin = Infinity;
  for (let i = 0; i < path.length; i++) {
    const leave = i === path.length - 1 ? t0 + i * msPerStep : t0 + (i + 1) * msPerStep;
    const m = coveredAt(spec, path[i].x, path[i].y) - leave;
    if (m < margin) margin = m;
  }
  return margin;
}
