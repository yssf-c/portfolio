// ═══════════════════════════════════════════════
// ABILITIES — field abilities as flags, and the WALKER:
// the one place that decides whether Youssef may step on
// a tile given his abilities and the story's region seals.
//
// Pure (no DOM). The engine steps with walker.isSolid, the
// click-to-walk pathfinder searches over the walker, and the
// reachability tests flood-fill with it — so "what the player
// can reach" means the same thing everywhere.
//
// Tile / gate rules (data/abilities.js has the player-facing text):
//   min_cut     O.REDTAPE cordons open
//   surf        shallow G.WATER is walkable (never G.DEEP)
//   clip_in     G.LADDER cliff rungs are climbable
//   ferry_pass  O.TURNSTILE on the Atlantic pier opens; ferries sail
//   flash       dark maps get a light radius (renderer); no tile rule
//   fly         fly screen reaches towns already walked into
//   bicycle     double speed on road tiles (engine)
//   dowse / triangulate / second_stomach: HUD, minimap and snack rules
// ═══════════════════════════════════════════════

import { G, O, groundSolid } from './tiles.js';
import { ABILITIES, abilityById } from '../../data/abilities.js';

export { ABILITIES, abilityById };

// Abilities the legacy kit hands out while their granting chapter is unbuilt
export const LEGACY_KIT = ABILITIES.filter((a) => a.legacy).map((a) => a.id);

const ROAD = new Set([G.PATH, G.COBBLE, G.PLAZA, G.BRIDGE_H, G.BRIDGE_V, G.PIER, G.CARPET]);
export const isRoad = (g) => ROAD.has(g);

/** Ability that would open this tile, or null if no ability opens it. */
export function gateAbility(world, x, y) {
  if (!world.inBounds(x, y)) return null;
  const e = world.entityAt(x, y);
  if (e && e.type !== 'sticker' && e.type !== 'item') return null;
  const o = world.objectAt(x, y), g = world.groundAt(x, y);
  if (o === O.REDTAPE) return groundSolid(g) ? null : 'min_cut';
  if (o === O.TURNSTILE) return groundSolid(g) ? null : 'ferry_pass';
  if (o !== O.NONE) return null;
  if (g === G.LADDER) return 'clip_in';
  if (g === G.WATER) return 'surf';
  return null;
}

/**
 * Walker over a map. `has(id)` answers ability checks; `canEnter(region)`
 * answers story seals (region ids from world.regionAt). Both default open.
 * Returns { w, h, isSolid, why } — `why(x,y)` explains a refusal:
 *   { kind:'ability', ability } | { kind:'sealed', region } | { kind:'solid' } | null
 */
export function createWalker(world, { has = () => false, canEnter = () => true, extraSolid = null, ignore = null, open = null } = {}) {
  // extraSolid(x, y): story actors standing on the tile, story blocks (solid)
  // ignore(x, y): a world entity the story hides there (treat as its bare tile)
  // open(x, y): the story has opened a tile the map draws solid (walkable)
  const bareSolid = (x, y) => groundSolid(world.groundAt(x, y)) || world.objectAt(x, y) !== O.NONE;
  const regionOk = (x, y) => {
    if (!world.regionAt) return true;
    const r = world.regionAt(x, y);
    return !r || canEnter(r);
  };
  function why(x, y) {
    if (!world.inBounds(x, y)) return { kind: 'solid' };
    if (extraSolid && extraSolid(x, y)) return { kind: 'solid' };
    if (open && open(x, y)) {
      // fall through to the region seal only
    } else if (ignore && ignore(x, y)) {
      if (bareSolid(x, y)) return { kind: 'solid' };
    } else if (world.isSolid(x, y)) {
      const need = gateAbility(world, x, y);
      if (!need) return { kind: 'solid' };
      if (!has(need)) return { kind: 'ability', ability: need };
    }
    if (!regionOk(x, y)) return { kind: 'sealed', region: world.regionAt(x, y) };
    return null;
  }
  return {
    w: world.w,
    h: world.h,
    world,
    isSolid: (x, y) => why(x, y) !== null,
    why,
    has,
  };
}

/** True when this tile is surf water (the engine swaps to the board sprite). */
export function isSurfTile(world, x, y) {
  return world.groundAt(x, y) === G.WATER && world.objectAt(x, y) === O.NONE;
}

/** Fly targets: fly points of towns walked into (or every one, with allTowns). */
export function flyTargets(world, { visited = [], allTowns = false } = {}) {
  const v = new Set(visited);
  return world.flyPoints.filter((f) => allTowns || v.has(f.town || f.id));
}
