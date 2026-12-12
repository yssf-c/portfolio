// ═══════════════════════════════════════════════
// TRIANGULATE — El Arquitecto's ability (Chapter 4,
// Barcelona stamp): the minimap pins the nearest thing
// Youssef has not found yet — a route item (hidden or
// not) or a photo spot not yet snapped. Things behind a
// gate he cannot open yet, or in a sealed region, are
// skipped so the pin never points at the impossible.
// Pure (no DOM): main.js feeds minimap.setPin() with it
// on every landed step while the ability is held.
// ═══════════════════════════════════════════════

/**
 * @param {object} world  the overworld (items, photoSpots, regionAt)
 * @param {{x:number,y:number}} pos
 * @param {{ found?: Set<string>, snapped?: Set<string>, has?: (ability:string)=>boolean,
 *           canEnter?: (region:string)=>boolean }} o
 * @returns {{ kind: 'item'|'photo', id: string, x: number, y: number, d: number } | null}
 */
export function nearestUnfound(world, pos, { found = new Set(), snapped = new Set(), has = () => true, canEnter = () => true } = {}) {
  if (!world || !pos) return null;
  const open = (x, y) => {
    const r = world.regionAt?.(x, y);
    return !r || canEnter(typeof r === 'string' ? r : r.id);
  };
  let best = null;
  const offer = (kind, id, x, y) => {
    if (!open(x, y)) return;
    const d = Math.hypot(x - pos.x, y - pos.y);
    if (!best || d < best.d || (d === best.d && id < best.id)) best = { kind, id, x, y, d };
  };
  for (const it of world.items || []) {
    if (found.has(it.id)) continue;
    if (it.gated && !has(it.gated)) continue;
    offer('item', it.id, it.x, it.y);
  }
  for (const p of world.photoSpots || []) if (!snapped.has(p.id)) offer('photo', p.id, p.x, p.y);
  return best;
}
