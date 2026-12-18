// ═══════════════════════════════════════════════
// TOWER ACE'S COUNTER-PICK — the Duomo roof (Chapter 7).
// "I studied your whole trip. Brought the exact counter
// to your favourite type." Ace reads the trip-long type
// record (state.typeUsage: every move type Youssef has
// used in every battle) and leads with the type that
// beats the favourite. Pure (no DOM).
//
//   COUNTERABLE                 the types on the two triangles
//   mostUsedType(usage, fallback)  the favourite counterable type (SOUL,
//                               FATE, MIXED can't be countered: skipped);
//                               ties and an empty record fall back to the
//                               order of `fallback` (the packed moves' types)
//   counterOf(type)             the type that beats `type` (as a defender it
//                               resists it): GEAR beats WAVE, and so on
//   aceSpec(base, { usage, packTypes, moves })
//                               base spec + type: the counter, its signature
//                               move first (moves[counter] from the data file)
// ═══════════════════════════════════════════════

import { BEATS_CHART, canonicalType } from './battle.js';

export const COUNTERABLE = Object.keys(BEATS_CHART);

export function mostUsedType(usage = {}, fallback = []) {
  const order = [...fallback.map(canonicalType), ...COUNTERABLE];
  let best = null, bestN = 0;
  for (const t of COUNTERABLE) {
    const n = Math.floor(Number(usage?.[t]) || 0);
    if (n > bestN || (n === bestN && n > 0 && order.indexOf(t) < order.indexOf(best))) { best = t; bestN = n; }
  }
  if (best) return best;
  return order.find((t) => COUNTERABLE.includes(t)) || 'WAVE';
}

/** The type X with X → type on the chart (X's moves beat it; as a defender X resists it). */
export function counterOf(type) {
  const t = canonicalType(type);
  return COUNTERABLE.find((x) => BEATS_CHART[x] === t) || null;
}

/**
 * Ace's spec for the Duomo roof: typed as the counter to the favourite, the
 * counter's signature move leading (moves: { [type]: move } from the data file).
 */
export function aceSpec(base, { usage = {}, packTypes = [], moves = {} } = {}) {
  const fav = mostUsedType(usage, packTypes);
  const counter = counterOf(fav) || 'GRAPH';
  const lead = moves[counter];
  const rest = (base.moves || []).filter((m) => !lead || m.id !== lead.id);
  return { ...base, type: counter, favourite: fav, counter, moves: lead ? [lead, ...rest] : rest };
}
