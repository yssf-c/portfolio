// ═══════════════════════════════════════════════
// VISIBILITY — reduced-visibility set pieces: a veil
// of fog (or darkness) over the map with holes cut by
// light: Youssef's own few tiles of sight, point lights
// (a lamp, a false lantern), rotating beams (a
// lighthouse) and pulses that lift the veil for a beat
// (the noon gun, a camera flash).
// Pure maths (no DOM). The renderer draws a spec with
// renderer.setVisibility(spec); gameplay asks the same
// functions whether a tile is lit (is the beam on the
// hooded figure?). Angles are radians, screen space
// (0 = east, π/2 = south, because y grows down).
//
// spec = {
//   mode: 'fog' | 'dark',        grey sea fog, or black (a cave)
//   density: 0..1,               veil opacity where nothing lights it
//   sight: tiles,                clear radius around Youssef (0 = none)
//   lights: [
//     { id, kind: 'point', x, y, r, color? }                      tiles
//     { id, kind: 'beam', x, y, angle, spread, length, spin?, color? }
//        spin: rad/s, the beam turns by itself (else `angle` is driven)
//   ],
//   pulses: [{ id, periodMs, durMs, offsetMs?, clear: 0..1 }],  the veil
//        thins by `clear` while a pulse is on (the noon gun clears it)
//   fixedSight?: true            the Flash ability does not widen `sight` (the
//                                Caves of Hercules: the camera flash is the light)
// }
// A camera flash (Chapter 4, the Caves of Hercules):
//   flash = { r, ms, coolMs }    lights r tiles around where it fired for ms,
//                                then the next flash is ready coolMs later
//   flashReady(flash, firedAt, t)          can fire now (firedAt null = never fired)
//   flashLight(flash, firedAt, t, x, y)    the point light while it burns, else null
//
// API
//   beamAngle(light, tMs)            the angle a beam points at right now
//   inLight(light, x, y, tMs)        is tile (x, y) lit by this light
//   pulseLevel(spec, tMs)            0..1, the strongest pulse right now
//   veilAt(spec, tMs)                the veil's opacity right now
//   litBy(spec, x, y, { t, player }) id of what lights the tile ('sight' | light id | pulse id) or null
//   angleTo(fx, fy, tx, ty)          the angle from one tile centre to another
//   angleDiff(a, b)                  signed shortest difference b − a in (−π, π]
//   swept(from, to, target, spread)  did a beam turning from→to pass over `target` (all angles)
// ═══════════════════════════════════════════════

const TAU = Math.PI * 2;
const num = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);

export const norm = (a) => ((a % TAU) + TAU) % TAU;

export function angleDiff(a, b) {
  let d = norm(b) - norm(a);
  if (d > Math.PI) d -= TAU;
  if (d <= -Math.PI) d += TAU;
  return d;
}

export const angleTo = (fx, fy, tx, ty) => Math.atan2(ty - fy, tx - fx);

/** The beam's angle at tMs: its own `angle`, turned by `spin` rad/s if it spins. */
export function beamAngle(light, tMs = 0) {
  const a = num(light?.angle);
  return light?.spin ? norm(a + num(light.spin) * (tMs / 1000)) : norm(a);
}

/** Is tile (x, y) inside this light right now. */
export function inLight(light, x, y, tMs = 0) {
  if (!light) return false;
  const dx = x - light.x, dy = y - light.y;
  const d = Math.hypot(dx, dy);
  if (light.kind === 'point') return d <= num(light.r, 1);
  if (light.kind === 'beam') {
    if (d > num(light.length, 8)) return false;
    if (d < 0.75) return true; // the lamp's own tile
    const off = Math.abs(angleDiff(beamAngle(light, tMs), Math.atan2(dy, dx)));
    return off <= num(light.spread, 0.3) / 2;
  }
  return false;
}

export function pulseLevel(spec, tMs = 0) {
  let best = 0;
  for (const p of spec?.pulses || []) {
    const since = tMs - num(p.offsetMs);
    if (since < 0) continue;
    const ph = since % Math.max(1, num(p.periodMs, 10000));
    const dur = num(p.durMs, 1000);
    if (ph >= dur) continue;
    // fast in, slow out: the fog snaps open on the boom and drifts back
    const k = ph < 120 ? ph / 120 : 1 - (ph - 120) / Math.max(1, dur - 120);
    best = Math.max(best, num(p.clear, 1) * Math.max(0, Math.min(1, k)));
  }
  return best;
}

/** True while any pulse is in its first moment (the boom itself) — for sounds and lines. */
export function pulseStarted(spec, prevMs, tMs) {
  for (const p of spec?.pulses || []) {
    const period = Math.max(1, num(p.periodMs, 10000)), off = num(p.offsetMs);
    const a = Math.floor((prevMs - off) / period), b = Math.floor((tMs - off) / period);
    if (tMs >= off && b > a) return p.id || true;
  }
  return null;
}

export const veilAt = (spec, tMs = 0) => Math.max(0, Math.min(1, num(spec?.density, 0.9) * (1 - pulseLevel(spec, tMs))));

/** What lights tile (x, y): 'sight', a light id, a pulse id, or null (veiled). */
export function litBy(spec, x, y, { t = 0, player = null } = {}) {
  if (!spec) return 'none';
  if (player && num(spec.sight) > 0 && Math.hypot(x - player.x, y - player.y) <= num(spec.sight)) return 'sight';
  for (const l of spec.lights || []) if (inLight(l, x, y, t)) return l.id || l.kind;
  if (pulseLevel(spec, t) > 0.5) return (spec.pulses.find((p) => pulseLevel({ pulses: [p] }, t) > 0.5) || {}).id || 'pulse';
  return null;
}

/** Did a beam of width `spread` turning from angle `from` to `to` (shortest way) pass over angle `target`. */
export function swept(from, to, target, spread = 0) {
  const d = angleDiff(from, to);
  const t = angleDiff(from, target);
  const half = spread / 2;
  if (Math.abs(t) <= half) return true;
  if (d === 0) return false;
  return d > 0 ? t >= -half && t <= d + half : t <= half && t >= d - half;
}

// ── the camera flash (Caves of Hercules) ──
export function flashReady(flash, firedAt, tMs) {
  if (firedAt == null) return true;
  return tMs - firedAt >= num(flash?.ms, 1200) + num(flash?.coolMs, 0);
}

/** The flash's point light at tMs if it fired at firedAt from (x, y), else null. */
export function flashLight(flash, firedAt, tMs, x, y) {
  if (firedAt == null || tMs < firedAt || tMs - firedAt >= num(flash?.ms, 1200)) return null;
  return { id: 'flash', kind: 'point', x, y, r: num(flash?.r, 3) };
}
