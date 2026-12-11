// ═══════════════════════════════════════════════
// TRAVELLERS — trainers on the routes who spot Youssef.
// Pure line-of-sight maths; the engine checks after each step and
// main.js runs the "!" → walk up → battle sequence.
//
// A traveller (world.travellers) is { id, x, y, dir, sight, foe, name,
// sprite, route }. Beaten travellers (state.hasDefeatedTraveller) never
// spot again.
// ═══════════════════════════════════════════════

export const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

/**
 * Distance at which `t` sees the player at (px,py), or 0 if not seen.
 * Sight runs straight ahead `t.sight` tiles and stops at anything solid
 * (isSolid ignores the player's own tile).
 */
export function spotted(t, px, py, isSolid) {
  const d = DIRS[t.dir];
  if (!d) return 0;
  const range = Number.isFinite(t.sight) ? t.sight : 4;
  for (let k = 1; k <= range; k++) {
    const x = t.x + d[0] * k, y = t.y + d[1] * k;
    if (x === px && y === py) return k;
    if (isSolid(x, y)) return 0;
  }
  return 0;
}

/** Tiles the traveller walks to stand next to the player (excludes both ends). */
export function approachPath(t, px, py) {
  const d = DIRS[t.dir];
  const out = [];
  if (!d) return out;
  let x = t.x + d[0], y = t.y + d[1];
  while (!(x === px && y === py) && out.length < 16) {
    out.push([x, y]);
    x += d[0]; y += d[1];
  }
  return out.slice(0, Math.max(0, out.length));
}

/** First undefeated traveller that sees (px,py), with its distance. */
export function findSpotter(travellers, px, py, isSolid, isBeaten = () => false) {
  for (const t of travellers) {
    if (isBeaten(t.id)) continue;
    const dist = spotted(t, px, py, isSolid);
    if (dist) return { traveller: t, dist };
  }
  return null;
}

export const opposite = (dir) => ({ up: 'down', down: 'up', left: 'right', right: 'left' }[dir] || 'down');
