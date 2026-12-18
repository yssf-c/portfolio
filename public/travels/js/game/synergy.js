// ═══════════════════════════════════════════════
// SYNERGY — the signature move forged on "The night
// before" (the interlude after Chapter 4). The key into
// config.orderSynergies is three coasts joined by '>':
//   1. the coast of the Prologue Travel Style (water →
//      Pacific, road → Atlantic, table → Med)
//   2–3. the other two coasts, ranked by how thoroughly
//      they were played: travellers beaten + photos
//      taken there + wildlife sightings logged there.
//   A tie goes to the coast travelled first (Pacific,
//   then Atlantic, then the Med).
// All six orderSynergies keys are reachable: any style,
// then either order of the other two.
// Pure (no DOM): the interlude calls coastStats() with
// the live world + save, rankCoasts() with the result,
// and stores the key as the story flag `synergy_key`
// (js/game/combat.js reads it).
// ═══════════════════════════════════════════════

export const COASTS = ['pacific', 'atlantic', 'med'];
/** Prologue Travel Style → starter coast (mirrors combat.js TRAVEL_STYLES). */
export const STYLE_COAST = { water: 'pacific', road: 'atlantic', table: 'med' };

// World regions (js/game/world/regions/*) → coast
export const REGION_COAST = {
  pacific: 'pacific', rockies: 'pacific',
  maritimes: 'atlantic', atlantic: 'atlantic',
  benelux: 'med', france: 'med', iberia: 'med', morocco: 'med',
};
// Ontario is home, except the two Québec stops on the Atlantic Road
export const TOWN_COAST = { montreal: 'atlantic', quebec: 'atlantic' };
// Field-guide regions (config.wildlife[].region) → coast (EASTERN CANADA is home)
export const WILDLIFE_COAST = {
  'PACIFIC COAST': 'pacific', 'ROCKY MOUNTAINS': 'pacific',
  'THE MARITIMES': 'atlantic', 'ATLANTIC CROSSING': 'atlantic',
  'WESTERN EUROPE': 'med', MEDITERRANEAN: 'med', MOROCCO: 'med',
};

const zero = () => ({ travellers: 0, photos: 0, sightings: 0 });

/** The coast a world tile belongs to, or null (home, the Alps, New York). */
export function coastAt(world, x, y) {
  if (!world || !Number.isFinite(x) || !Number.isFinite(y)) return null;
  const town = world.townAt?.(x, y);
  if (town && TOWN_COAST[town.id]) return TOWN_COAST[town.id];
  const r = world.regionAt?.(x, y);
  const id = typeof r === 'string' ? r : r?.id;
  return REGION_COAST[id] || null;
}

/**
 * Count what was done on each coast.
 * @param {{ world, travellers?: string[], photos?: object[], sightings?: object, wildlife?: object[] }} o
 *   travellers: beaten traveller ids · photos: the album ({ spotId?, x, y, map? })
 *   sightings: { id: {...} } · wildlife: config.wildlife ({ id, region })
 */
export function coastStats({ world, travellers = [], photos = [], sightings = {}, wildlife = [] } = {}) {
  const out = { pacific: zero(), atlantic: zero(), med: zero() };
  for (const id of travellers) {
    const t = world?.travellerById?.(id) || (world?.travellers || []).find((x) => x.id === id);
    const c = t ? coastAt(world, t.x, t.y) : null;
    if (c) out[c].travellers++;
  }
  for (const ph of photos) {
    if (!ph) continue;
    const spot = ph.spotId ? (world?.photoSpots || []).find((s) => s.id === ph.spotId) : null;
    const at = spot || (ph.map && ph.map !== 'world' ? null : ph);
    const c = at ? coastAt(world, at.x, at.y) : null;
    if (c) out[c].photos++;
  }
  const regionOf = new Map(wildlife.map((w) => [w.id, w.region]));
  for (const id of Object.keys(sightings || {})) {
    const c = WILDLIFE_COAST[regionOf.get(id)];
    if (c) out[c].sightings++;
  }
  return out;
}

export const scoreOf = (s) => (s ? (s.travellers || 0) + (s.photos || 0) + (s.sightings || 0) : 0);

/**
 * Rank the coasts. → { key, order, starter, scores: { coast: n }, tie: bool }
 *   style: 'water' | 'road' | 'table' (missing → the Pacific, the Prologue's default)
 */
export function rankCoasts({ style, stats = {} } = {}) {
  const starter = STYLE_COAST[style] || 'pacific';
  const scores = Object.fromEntries(COASTS.map((c) => [c, scoreOf(stats[c])]));
  const rest = COASTS.filter((c) => c !== starter)
    .sort((a, b) => scores[b] - scores[a] || COASTS.indexOf(a) - COASTS.indexOf(b));
  const order = [starter, ...rest];
  return { key: order.join('>'), order, starter, scores, tie: scores[rest[0]] === scores[rest[1]] };
}
