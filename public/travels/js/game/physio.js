// ═══════════════════════════════════════════════
// PHYSIO — Dr. Sami's three timing models (Chapter 6,
// Weeks 6 / 8 / 10). Pure state machines fed with
// times in ms (no DOM, no clocks of their own), so the
// minigame (js/minigames/physio.js) and the Node tests
// play exactly the same rules.
//
//   RAISES   heel raises on a beat: press on each beat (± window). Ten
//            clean reps wins; three misses (an off-beat press or a beat
//            let go by) ends the set.
//   BALANCE  one leg on a wobble board: the board drifts (a fixed sum of
//            slow waves, so every try is the same board); lean left /
//            right against it. Hold the centre band for the whole set;
//            leaving it ends the set.
//   DROPS    slow eccentric drops: hold to lower the heel. Held, the heel
//            speeds up; let go and it brakes. Faster than the line is a
//            rushed rep (the set ends); three slow reps wins.
// ═══════════════════════════════════════════════

// ── Heel raises on a beat ──
export const RAISES = Object.freeze({ periodMs: 1000, windowMs: 200, leadMs: 1500, reps: 10, misses: 3 });

export function createRaises(o = RAISES) {
  return { o, reps: 0, misses: 0, beat: 0, pressed: false, status: 'running', last: null };
}
/** Beat k's time (the first beat after the lead-in). */
export const beatTime = (st, k) => st.o.leadMs + k * st.o.periodMs;

/** A press at time t (ms since the set began). → 'clean' | 'early' | 'late' | 'off' */
export function raisesPress(st, t) {
  if (st.status !== 'running') return null;
  const k = Math.round((t - st.o.leadMs) / st.o.periodMs);
  const dt = t - beatTime(st, Math.max(0, k));
  let r;
  if (k >= st.beat && Math.abs(dt) <= st.o.windowMs) {
    st.reps++;
    st.beat = k + 1;
    r = 'clean';
  } else {
    st.misses++;
    r = dt < 0 ? 'early' : k < st.beat ? 'off' : 'late';
  }
  st.last = r;
  settle(st);
  return r;
}
/** Time passes: a beat whose window closed without a press is a miss. */
export function raisesTick(st, t) {
  if (st.status !== 'running') return null;
  let missed = 0;
  while (t > beatTime(st, st.beat) + st.o.windowMs) { st.beat++; st.misses++; missed++; }
  if (missed) st.last = 'missed';
  settle(st);
  return missed;
}
function settle(st) {
  if (st.reps >= st.o.reps) st.status = 'won';
  else if (st.misses >= st.o.misses) st.status = 'lost';
}
/** Perfect play: one press on every beat. */
export function solveRaises(o = RAISES) {
  const st = createRaises(o);
  for (let k = 0; st.status === 'running' && k < 100; k++) { raisesTick(st, beatTime(st, k) - 1); raisesPress(st, beatTime(st, k)); }
  return st;
}

// ── The balance board ──
export const BALANCE = Object.freeze({ durMs: 12000, band: 0.62, lean: 1.5, damp: 0.9, drift: 0.55 });

/** The board's drift at time t: a sum of slow waves (the same board every time). */
export function driftAt(t, o = BALANCE) {
  const s = t / 1000;
  return o.drift * (Math.sin(s * 1.3) + 0.6 * Math.sin(s * 2.9 + 1.1) + 0.35 * Math.sin(s * 5.3 + 0.4));
}
export function createBalance(o = BALANCE) {
  return { o, t: 0, x: 0, v: 0, status: 'running' };
}
/**
 * Advance dtMs with the player leaning `lean` (-1 left, 0, +1 right).
 * x is the board's tilt (−1…1); leaving ±band ends the set.
 */
export function balanceStep(st, dtMs, lean = 0) {
  if (st.status !== 'running') return st;
  const o = st.o;
  const n = Math.max(1, Math.ceil(dtMs / 16));
  const h = dtMs / n / 1000;
  for (let i = 0; i < n && st.status === 'running'; i++) {
    st.t += h * 1000;
    const a = driftAt(st.t, o) + o.lean * Math.sign(lean) - o.damp * st.v - 0.4 * st.x;
    st.v += a * h;
    st.x += st.v * h;
    if (Math.abs(st.x) > o.band) st.status = 'lost';
    else if (st.t >= o.durMs) st.status = 'won';
  }
  return st;
}
/** A steady hand: lean against the tilt whenever it passes a small dead zone. */
export function solveBalance(o = BALANCE) {
  const st = createBalance(o);
  while (st.status === 'running') {
    const lean = Math.abs(st.x + st.v * 0.35) < 0.04 ? 0 : -Math.sign(st.x + st.v * 0.35);
    balanceStep(st, 50, lean);
  }
  return st;
}
/** Doing nothing: the board throws you within the set. */
export function idleBalance(o = BALANCE) {
  const st = createBalance(o);
  while (st.status === 'running') balanceStep(st, 50, 0);
  return st;
}

// ── Slow eccentric drops ──
// pos 0 (heel up) → 1 (heel down). Held: v grows by `accel`/s; released: v
// brakes by `brake`/s. Any moment over `vmax` rushes the rep. At vmax the
// heel takes 1 / vmax seconds — three seconds down.
export const DROPS = Object.freeze({ reps: 3, accel: 0.5, brake: 1.4, vmax: 1 / 3 });

export function createDrops(o = DROPS) {
  return { o, rep: 0, pos: 0, v: 0, t: 0, status: 'running', last: null };
}
export function dropsStep(st, dtMs, held) {
  if (st.status !== 'running') return st;
  const o = st.o;
  const n = Math.max(1, Math.ceil(dtMs / 16));
  const h = dtMs / n / 1000;
  for (let i = 0; i < n && st.status === 'running'; i++) {
    st.t += h * 1000;
    st.v = held ? st.v + o.accel * h : Math.max(0, st.v - o.brake * h);
    st.pos += st.v * h;
    if (st.v > o.vmax + 1e-9) { st.status = 'lost'; st.last = 'rushed'; return st; }
    if (st.pos >= 1) {
      st.rep++;
      st.last = 'clean';
      st.pos = 0; st.v = 0;
      if (st.rep >= o.reps) st.status = 'won';
    }
  }
  return st;
}
/** Feathering: hold under 85% of the line, let go above it. */
export function solveDrops(o = DROPS) {
  const st = createDrops(o);
  for (let k = 0; st.status === 'running' && k < 5000; k++) dropsStep(st, 50, st.v < o.vmax * 0.85);
  return st;
}
/** Holding straight down rushes the first rep. */
export function rushDrops(o = DROPS) {
  const st = createDrops(o);
  for (let k = 0; st.status === 'running' && k < 5000; k++) dropsStep(st, 50, true);
  return st;
}
