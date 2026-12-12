// ═══════════════════════════════════════════════
// GUSTS — the wind in the Caminito del Rey gorge
// (Chapter 4, Málaga). A fixed rhythm the player can
// learn: calm, then a whistle down the gorge, then a
// gust. A gust blows Youssef off an exposed plank
// unless he is clipped in to the cable (A held), and
// clipped in he cannot walk. Anchor ledges (the bolted
// alcoves) are never exposed.
// Pure maths (no DOM): js/game/setpiece.js uses it for a
// run's `gusts`, the Node driver plans a crossing with it.
//
// spec = { periodMs, warnMs, gustMs, offsetMs? }
//   one cycle: calm … then warnMs of whistle, then gustMs of gust
//   (the gust is the last gustMs of each period; offsetMs shifts it)
//
// API
//   gustPhase(g, t)       'calm' | 'warn' | 'gust'
//   gustOn(g, t)          a gust is blowing at t
//   nextGust(g, t)        { start, end } of the next gust that has not ended by t
//   safeToStep(g, t, ms)  a step that starts at t and lasts ms ends before
//                         the next gust starts (or starts after it ends)
//   waitForLull(g, t, ms) the earliest time ≥ t to start a step of ms that
//                         is safe (stand clipped in until then)
//   blown(g, t, { exposed, clipped })  this tile at this moment throws you off
// ═══════════════════════════════════════════════

const num = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);

function local(g, t) {
  const p = Math.max(1, num(g.periodMs, 3000));
  return { p, u: ((num(t) - num(g.offsetMs)) % p + p) % p };
}

export function gustPhase(g, t) {
  if (!g) return 'calm';
  const { p, u } = local(g, t);
  const gust = num(g.gustMs, 1000), warn = num(g.warnMs, 800);
  if (u >= p - gust) return 'gust';
  if (u >= p - gust - warn) return 'warn';
  return 'calm';
}

export const gustOn = (g, t) => gustPhase(g, t) === 'gust';

/** The next gust window that has not ended at t: { start, end } in absolute ms. */
export function nextGust(g, t) {
  const { p, u } = local(g, t);
  const gust = num(g.gustMs, 1000);
  const cycleStart = num(t) - u;
  let start = cycleStart + p - gust;
  if (num(t) >= start + gust) start += p;
  return { start, end: start + gust };
}

/** A step from t to t+ms never stands in a gust. */
export function safeToStep(g, t, ms) {
  if (!g) return true;
  const w = nextGust(g, t);
  return t + ms <= w.start || t >= w.end;
}

/** Earliest start ≥ t for a safe step of ms (wait clipped in meanwhile). */
export function waitForLull(g, t, ms) {
  if (!g) return t;
  let at = t;
  for (let k = 0; k < 8; k++) {
    if (safeToStep(g, at, ms)) return at;
    at = nextGust(g, at).end;
  }
  return at;
}

export function blown(g, t, { exposed = true, clipped = false } = {}) {
  return !!g && exposed && !clipped && gustOn(g, t);
}
