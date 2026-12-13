// ═══════════════════════════════════════════════
// JOURNAL — what the story-mode menu and the postgame read about the
// player's progress. Pure logic (no DOM): Node tests import it.
//
//   regionMastery()   per region: every photo spot, route traveller and
//                     Field Guide sighting that belongs to it → a mastery
//                     star (bible: "Mastered (every photo, traveller and
//                     sighting, shown as a gold star)")
//   storyFeats()      the Trainer card's game feats in story mode (the
//                     legacy feats that describe the old three-arc
//                     campaign are swapped for story ones)
//   gameAchievements() the owner's locked real-world achievements that the
//                     story now genuinely earns (config.achievements stays
//                     untouched; this overlays them)
//   greatSightsSeen() the three night-only Great Sights
// ═══════════════════════════════════════════════

import { STAMPS } from '../../data/stamps.js';
import { MAGNET_TABLE, magnetTally } from '../../data/magnets.js';
import { STORY_FEATS_TEXT } from '../../data/story/postgame.js';

/**
 * Which Field Guide zones (wildlife `region`, the overworld region-zone
 * names) count towards each story region's mastery. A zone that spans two
 * story regions counts for both (Western Europe: Paris and Amsterdam; the
 * Mediterranean: Iberia and the Riviera).
 */
export const MASTERY_WILD = {
  pacific: ['PACIFIC COAST'],
  rockies: ['ROCKY MOUNTAINS'],
  ontario: ['EASTERN CANADA'],
  maritimes: ['THE MARITIMES'],
  atlantic: ['ATLANTIC CROSSING'],
  iberia: ['MEDITERRANEAN'],
  france: ['WESTERN EUROPE', 'MEDITERRANEAN'],
  benelux: ['WESTERN EUROPE'],
  alps: ['SWISS ALPS'],
  morocco: ['MOROCCO'],
  newyork: [],
};

export const GREAT_SIGHTS = ['aurora', 'orca', 'sahara'];
export const sightFlag = (id) => `pg:sight:${id}`;
export const rematchFlag = (keeperId) => `pg:rematch:${keeperId}`;
export const masteredFlag = (region) => `mastered:${region}`;

/**
 * Every mastery item in the world, by region (computed once per world).
 * → { [region]: { photos:[spotId], travellers:[id], wild:[wildlifeId] } }
 */
export function masteryItems({ world, maps = {}, wildlife = [], regions }) {
  const ids = regions || Object.keys(MASTERY_WILD);
  const out = Object.fromEntries(ids.map((r) => [r, { photos: [], travellers: [], wild: [] }]));
  for (const p of world.photoSpots || []) {
    const r = world.regionAt?.(p.x, p.y);
    if (out[r]) out[r].photos.push(p.id);
  }
  for (const m of Object.values(maps)) {
    if (!m || m === world || !m.region || !out[m.region]) continue;
    for (const p of m.photoSpots || []) if (!out[m.region].photos.includes(p.id)) out[m.region].photos.push(p.id);
  }
  for (const t of world.travellers || []) {
    const r = t.region || world.regionAt?.(t.x, t.y);
    if (out[r]) out[r].travellers.push(t.id);
  }
  for (const [r, zones] of Object.entries(MASTERY_WILD)) {
    if (!out[r]) continue;
    out[r].wild = wildlife.filter((w) => zones.includes(w.region)).map((w) => w.id);
  }
  return out;
}

/**
 * Progress of every region against its items.
 * `got` = { photo(id), traveller(id), sighting(id) } predicates.
 * → [{ id, have, total, missing:{photos,travellers,wild}, complete }]
 */
export function regionMastery(items, got) {
  return Object.entries(items).map(([id, it]) => {
    const mp = it.photos.filter((x) => !got.photo(x));
    const mt = it.travellers.filter((x) => !got.traveller(x));
    const mw = it.wild.filter((x) => !got.sighting(x));
    const total = it.photos.length + it.travellers.length + it.wild.length;
    const have = total - mp.length - mt.length - mw.length;
    return { id, have, total, missing: { photos: mp.length, travellers: mt.length, wild: mw.length }, complete: total > 0 && have === total };
  });
}

/** The predicates regionMastery() needs, read from a game state. */
export function masteryGot(state) {
  const snapped = state.snappedPhotosSet || new Set(state.data?.spotsSnapped || []);
  return {
    photo: (id) => snapped.has(id),
    traveller: (id) => !!state.hasDefeatedTraveller?.(id),
    sighting: (id) => !!state.sighting?.(id),
  };
}

/** The Great Sights photographed so far (story flags). */
export function greatSightsSeen(flag) {
  return GREAT_SIGHTS.filter((id) => !!flag(sightFlag(id)));
}

/** The eight stamps with whether each is held. */
export function stampList(state) {
  return STAMPS.map((s) => ({ ...s, has: !!state.hasStamp?.(s.id) }));
}

const CANADA = ['vancouver', 'nanaimo', 'tofino', 'montreal', 'quebec_city', 'moncton', 'halifax'];
const MOROCCO = ['larache', 'rabat'];

/**
 * The Trainer card's game feats in story mode: the legacy feat list with
 * its two arc-campaign feats replaced, sticker wording moved to magnets,
 * and the postgame's own feats added.
 */
export function storyFeats({ state, flag, mastery = [] }) {
  const legacy = state.feats?.() || [];
  const has = (id) => !!state.has?.(id);
  const T = STORY_FEATS_TEXT;
  const tally = magnetTally(has);
  const europe = MAGNET_TABLE.filter((m) => !CANADA.includes(m.id) && !MOROCCO.includes(m.id) && !m.isNew).map((m) => m.id);
  const swap = {
    'First Sticker': { ...T.first, unlocked: tally.have >= 1 },
    'Canada Complete': { ...T.canada, unlocked: CANADA.every(has) },
    'Europe Complete': { ...T.europe, unlocked: europe.every(has) },
    'Morocco Complete': { ...T.morocco, unlocked: MOROCCO.every(has) },
    'Stickerdex Master': { ...T.stickerdex, unlocked: tally.have === tally.total },
    'Arc Champion': { ...T.full_passport, unlocked: STAMPS.every((s) => state.hasStamp?.(s.id)) },
    'Rival Slayer': { ...T.home_turf, unlocked: STAMPS.every((s) => !!flag(rematchFlag(s.keeperId))) },
  };
  const out = legacy.map((f) => (swap[f.name] ? { ...f, ...swap[f.name] } : f));
  const masterable = mastery.filter((m) => m.total > 0);
  out.push(
    { ...T.mastery, unlocked: masterable.length > 0 && masterable.every((m) => m.complete) },
    { ...T.sights, unlocked: greatSightsSeen(flag).length === GREAT_SIGHTS.length },
    { ...T.summer28, unlocked: !!flag('pg:fate28') },
  );
  return out;
}

/**
 * The owner's locked real-world achievements (config.achievements) that the
 * game now genuinely earns, each checked against its own stated condition:
 *   Summit Seeker    "Reach Jungfraujoch, Top of Europe"        → the INTERLAKEN magnet (the summit)
 *   La Dolce Vita    "Complete a road trip through Italy"        → Milan, Lake Como and La Spezia magnets
 *   Cinque Terre     "Hike the full Italian coastal trail"       → LA SPEZIA (all five villages)
 *   Silk Road        "Travel overland across 3+ countries in one trip" → Paris → Milan → the Alps → Lucerne by
 *                    train, ferry and cog railway (France, Italy, Switzerland) = the LUCERNE magnet
 *   Aurora Hunter    "Witness the Northern Lights"               → the aurora Great Sight
 *   Sahara Nightwalker "Camp under the stars in the Sahara desert" → the Sahara starfield Great Sight
 * Left locked because nothing in the game does them: Seven Seas (7
 * continents), Polyglot (5 languages at conversational level: the game
 * has a few French phrases at one gate), Century Club (100 cities).
 * → Map(name → true)
 */
export function gameAchievements({ state, flag }) {
  const has = (id) => !!state.has?.(id) || !!state.knows?.(id);
  const out = new Map();
  if (has('interlaken')) out.set('Summit Seeker', true);
  if (has('milan') && has('lake_como') && has('la_spezia')) out.set('La Dolce Vita', true);
  if (has('la_spezia')) out.set('Cinque Terre', true);
  if (has('paris') && has('milan') && has('interlaken') && has('lucerne')) out.set('Silk Road', true);
  if (flag(sightFlag('aurora'))) out.set('Aurora Hunter', true);
  if (flag(sightFlag('sahara'))) out.set('Sahara Nightwalker', true);
  return out;
}

/** config.achievements with the in-game unlocks applied (the owner's entries are never mutated). */
export function withGameAchievements(list, unlocked, label, icons = {}) {
  return (list || []).map((a) => (a.locked && unlocked.has(a.name)
    ? { ...a, locked: false, icon: icons[a.name] || (a.icon === '🔒' ? '★' : a.icon), date: label, game: true }
    : a));
}
