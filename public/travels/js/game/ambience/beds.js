// ═══════════════════════════════════════════════
// AMBIENCE TABLES — pure, DOM-free (Node tests import them).
//   bedFor(where)        → a bed id for a place (map / town / region)
//   mixFor(bed, env)     → layer levels 0..1 for that bed right now
//                          (night, rain, how much water is near, …)
//   surfaceFor(g, surf)  → the footstep surface for a ground tile
//   moodLevel(mood)      → the bed's level under the score / a silence
//   LIFE_CAPS, lifeAllowed(kind, reduced)
// One bed per place, a handful of layers, all quiet: the beds sit under
// the score, never over it.
// ═══════════════════════════════════════════════

import { G } from '../tiles.js';

/** The synth layers a bed can use (js/game/ambience/soundscape.js). */
export const LAYERS = ['wind', 'surf', 'lap', 'hum', 'rain', 'birds', 'crickets', 'cicadas', 'crowd', 'room', 'drips'];

/**
 * A bed: base level per layer (0..1) and flags.
 *   surf / lap  scale with how much sea / lake / canal is near Youssef
 *   birds       day only; crickets night only; cicadas warm days only
 *   tram        a distant tram bell now and then · gulls: a gull's cry
 *   clock       a slow clock tick (Youssef's house)
 *   gusty       wind comes in gusts instead of a steady breath
 *   water       'surf' | 'lap' forces how near water sounds (a lake map)
 */
export const BEDS = {
  forest: { wind: 0.3, birds: 0.8, crickets: 0.8, surf: 1, lap: 0.8 },
  coast: { wind: 0.4, birds: 0.2, crickets: 0.4, surf: 1, lap: 0.6, gulls: true },
  lake: { wind: 0.22, birds: 0.6, crickets: 0.8, surf: 0.5, lap: 1, water: 'lap' },
  town: { hum: 0.32, birds: 0.5, crickets: 0.6, surf: 0.9, lap: 1 },
  city: { hum: 0.75, birds: 0.25, crickets: 0.15, surf: 0.8, lap: 0.9, tram: true },
  metro: { hum: 1, birds: 0.1, crickets: 0, surf: 0.6, lap: 0.6 },
  alpine: { wind: 0.7, birds: 0.25, crickets: 0.3, lap: 0.8, gusty: true },
  summit: { wind: 1, gusty: true },
  med: { wind: 0.2, birds: 0.3, cicadas: 1, crickets: 0.9, surf: 1, lap: 0.8, gulls: true },
  desert: { wind: 0.65, crickets: 0.4, surf: 0.8, gusty: true },
  medina: { hum: 0.3, crowd: 0.35, wind: 0.15, crickets: 0.3, surf: 0.8 },
  sea: { wind: 0.6, surf: 0.7, gulls: true },
  room: { room: 0.5 },
  house: { room: 0.45, clock: true },
  hall: { crowd: 0.7, room: 0.3 },
  cave: { drips: 0.8, room: 0.35, surf: 0.4 },
  sky: { wind: 0.9, gusty: true },
  dream: { wind: 0.2 },
  silent: {},
};
export const BED_IDS = Object.keys(BEDS);

// region → bed (the overworld outside any town)
export const REGION_BED = {
  pacific: 'forest', rockies: 'alpine', ontario: 'forest', maritimes: 'coast', atlantic: 'sea',
  france: 'town', benelux: 'town', iberia: 'med', morocco: 'desert', alps: 'alpine', newyork: 'metro',
};

// town → bed (a town wins over its region)
export const TOWN_BED = {
  vancouver: 'city', nanaimo: 'coast', tofino: 'coast', victoria: 'coast',
  ottawa: 'town', toronto: 'city', montreal: 'city',
  quebec_city: 'town', moncton: 'town', hopewell: 'coast', halifax: 'coast',
  port: 'city', barcelona: 'city', malaga: 'med', nerja: 'med',
  paris: 'city', cannes: 'med', nice: 'med', monaco: 'med', amsterdam: 'city',
  lucerne: 'lake', interlaken: 'alpine', lake_como: 'lake', milan: 'city', la_spezia: 'med',
  tangier: 'medina', larache: 'coast', rabat: 'medina', oasis: 'desert',
  newyork: 'metro',
};

// interior / set-piece map → bed (a map wins over everything)
export const MAP_BED = {
  house: 'house', cn_tower: 'sky', magnetic_hill: 'forest', tide_cave: 'cave',
  casino: 'room', staff_corridor: 'room', yacht: 'sea',
  caminito: 'alpine', maro: 'coast', frigiliana: 'med', hercules: 'cave', kasbah: 'medina',
  concourse: 'hall', arena: 'hall', tunnels: 'room', catwalk: 'hall',
  dream_coxbay: 'dream', dream_hopewell: 'dream', dream_amsterdam: 'dream', dream_tangier: 'dream',
  sacrecoeur: 'town', duomo: 'city', como: 'lake', cinque: 'med', jungfrau: 'summit',
};

// trams ring in these towns only (the rest of a 'city' bed is hum)
export const TRAM_TOWNS = new Set(['milan', 'port', 'amsterdam', 'toronto', 'paris', 'duomo']);

/**
 * Which bed plays here.
 * @param {{ map?: string, interior?: boolean, town?: string|null, region?: string|null }} w
 */
export function bedFor({ map = 'world', interior = false, town = null, region = null } = {}) {
  if (map && map !== 'world' && MAP_BED[map]) return MAP_BED[map];
  if (map && map !== 'world' && interior) return 'room';
  if (town && TOWN_BED[town]) return TOWN_BED[town];
  if (region && REGION_BED[region]) return REGION_BED[region];
  return 'forest';
}

const clamp01 = (v) => (v > 1 ? 1 : v < 0 ? 0 : v);

/**
 * Layer levels for a bed now (writes into `out`, which it returns: no
 * allocation when the caller passes its own object).
 * @param {string} bed
 * @param {{ night?: number, rain?: number, wind?: number, deep?: number, shallow?: number }} env
 *   night 0..1 · rain 0..1 · wind −1..1 (atmosphere) · deep / shallow 0..1: open
 *   sea / lake-canal-river near Youssef
 */
export function mixFor(bed, env = {}, out = {}) {
  const b = BEDS[bed] || BEDS.silent;
  const night = clamp01(env.night ?? 0), rain = clamp01(env.rain ?? 0);
  const deep = clamp01(env.deep ?? 0), shallow = clamp01(env.shallow ?? 0);
  const day = 1 - night;
  const dry = rain > 0.3 ? 0 : 1 - rain / 0.3;
  for (let i = 0; i < LAYERS.length; i++) out[LAYERS[i]] = 0;
  out.wind = clamp01((b.wind || 0) * (1 + Math.abs(env.wind ?? 0) * 0.6) + rain * 0.15 * (b.wind ? 1 : 0));
  out.hum = clamp01((b.hum || 0) * (0.55 + 0.45 * day));
  out.crowd = clamp01((b.crowd || 0) * (0.5 + 0.5 * day));
  out.room = b.room || 0;
  out.drips = b.drips || 0;
  out.birds = clamp01((b.birds || 0) * day * day * dry);
  out.crickets = clamp01((b.crickets || 0) * night * dry);
  out.cicadas = clamp01((b.cicadas || 0) * day * day * dry);
  // water near: open sea surfs, still water laps (a lake map forces lap)
  const seaK = b.water === 'lap' ? 0 : deep;
  const lakeK = b.water === 'lap' ? Math.max(deep, shallow) : shallow * (1 - deep * 0.6);
  out.surf = clamp01((b.surf || 0) * seaK);
  out.lap = clamp01((b.lap || 0) * lakeK);
  // rain: what the atmosphere draws (beds that are indoors never hear it)
  out.rain = (b.room || b.drips) && !b.wind ? 0 : rain;
  return out;
}

/** The bed's level (×) by what the score is doing (audio.mood). */
export const MOOD_LEVEL = {
  quiet: 1,       // no score (music off, a silent field): the bed is the soundtrack
  score: 0.55,    // under a field cue (−5 dB)
  directed: 0.3,  // a directed silence keeps only a breath of room tone
  duel: 0,        // a duel owns the stage
  transit: 0,     // a flight / train / boat in the travel theater
  off: 0,         // muted or hidden
};
export function moodLevel(mood, { dialog = false, linger = false } = {}) {
  const m = MOOD_LEVEL[mood] ?? 1;
  return m * (dialog ? 0.7 : 1) * (linger && m > 0 ? 1.3 : 1);
}

// ── footsteps ──
export const SURFACES = ['grass', 'dirt', 'stone', 'wood', 'sand', 'snow', 'ice', 'metal', 'soft', 'splash', 'paddle'];
const SURFACE_BY_GROUND = new Map([
  [G.GRASS, 'grass'], [G.GRASS_DARK, 'grass'], [G.DRY, 'grass'], [G.FLOWERS, 'grass'], [G.TULIPS, 'grass'], [G.TALL, 'grass'],
  [G.PATH, 'dirt'], [G.GRAVEL, 'dirt'],
  [G.COBBLE, 'stone'], [G.PLAZA, 'stone'], [G.MARBLE, 'stone'], [G.STEPS, 'stone'], [G.WHITEWASH, 'stone'], [G.CONCRETE, 'stone'],
  [G.ASPHALT, 'stone'], [G.STANDS, 'stone'], [G.CAVE, 'stone'], [G.MOUNTAIN, 'stone'], [G.REDROCK, 'stone'], [G.WALL, 'stone'], [G.PAINT, 'wood'],
  [G.BRIDGE_H, 'wood'], [G.BRIDGE_V, 'wood'], [G.PIER, 'wood'], [G.FLOOR, 'wood'], [G.HARDWOOD, 'wood'], [G.LADDER, 'metal'],
  [G.SAND, 'sand'], [G.DESERT, 'sand'],
  [G.SNOW, 'snow'], [G.PEAK, 'snow'],
  [G.ICE, 'ice'],
  [G.GRATE, 'metal'], [G.GLASS, 'metal'],
  [G.RUG, 'soft'], [G.CARPET, 'soft'], [G.DOORMAT, 'soft'],
  [G.SEABED, 'splash'], [G.POOL, 'splash'],
  [G.WATER, 'paddle'], [G.DEEP, 'paddle'],
]);
/** Footstep surface for a ground tile; surfing on water paddles. */
export function surfaceFor(g, surfing = false) {
  if (surfing) return 'paddle';
  return SURFACE_BY_GROUND.get(g) || 'dirt';
}
/** Ground ids that count as open sea / still water for the bed. */
export function waterKind(g) {
  return g === G.DEEP ? 'deep' : (g === G.WATER || g === G.WATERFALL) ? 'shallow' : null;
}

// ── small world life ──
/**
 * Hard caps (at once). Birds, gulls and ripples are drawn by
 * js/game/ambience/life.js from fixed pools of this size; smoke and leaves
 * are particles (the shared pool), metered per second.
 */
export const LIFE_CAPS = { birds: 6, gulls: 2, ripples: 4, smokePerSec: 4, leavesPerSec: 1, windows: 24 };
/** Kinds that move across the screen: off when the player asks for reduced motion. */
const MOTION_HEAVY = new Set(['birds', 'gulls', 'ripples', 'smoke', 'leaves', 'flicker', 'drift', 'perch']);
export function lifeAllowed(kind, reduced) {
  return !(reduced && MOTION_HEAVY.has(kind));
}

/** Bird kind for a bed (sparrows by default; pigeons in cities; gulls on the coast; choughs up high). */
export function birdFor(bed, ground) {
  if (bed === 'summit' || bed === 'alpine') return 'chough';
  if (ground === G.SAND || ground === G.PIER || bed === 'coast' || bed === 'sea') return 'gull';
  if (bed === 'city' || bed === 'metro' || bed === 'medina' || ground === G.PLAZA || ground === G.COBBLE) return 'pigeon';
  return 'sparrow';
}
/** Ground a bird may land on. */
export const PERCH_GROUND = new Set([
  G.GRASS, G.GRASS_DARK, G.DRY, G.FLOWERS, G.PATH, G.COBBLE, G.PLAZA, G.SAND, G.PIER, G.SNOW, G.WHITEWASH, G.STEPS, G.MARBLE, G.DESERT,
]);
