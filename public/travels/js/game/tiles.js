// ═══════════════════════════════════════════════
// TILES — Ground + object codes and their rules.
// Pure data: shared by the world builder, the
// renderer, pathfinding and the unit tests.
// ═══════════════════════════════════════════════

export const TILE = 16;

// Ground layer (one per tile)
export const G = {
  DEEP: 0,       // open ocean
  WATER: 1,      // shallow water, rivers, lakes, canals
  GRASS: 2,      // temperate grass
  GRASS_DARK: 3, // Pacific rainforest floor
  DRY: 4,        // Mediterranean dry grass
  SNOW: 5,       // walkable alpine snow
  DESERT: 6,     // Moroccan sand plains
  SAND: 7,       // beaches
  FLOWERS: 8,    // wildflowers
  TULIPS: 9,     // Dutch tulip rows
  TALL: 10,      // tall grass (encounters!)
  PATH: 11,      // dirt route
  COBBLE: 12,    // town stone
  PLAZA: 13,     // terracotta plaza
  BRIDGE_H: 14,  // wooden bridge, walk east-west
  BRIDGE_V: 15,  // wooden bridge, walk north-south
  MOUNTAIN: 16,  // rocky mountainside
  PEAK: 17,      // snowy peak
  CLIFF: 18,     // coastal cliff face
  REDROCK: 19,   // Hopewell red sandstone
  WALL: 20,      // medina / kasbah wall
  CARPET: 21,    // Cannes red carpet
  WATERFALL: 22, // Nerja's Maro waterfall
  PIER: 23,      // dock planks
  FLOOR: 24,     // interior wood floor
  INWALL: 25,    // interior wall (solid)
  LADDER: 26,    // via-ferrata rungs on a cliff (Clip-In)
  RUG: 27,       // interior rug
  DOORMAT: 28,   // interior exit mat
  GLASS: 29,     // CN Tower glass floor (walkable; the city far below)
  SEABED: 30,    // Bay of Fundy ocean floor at low tide (wet ripples, walkable)
  CAVE: 31,      // dark cave rock floor (tide cave, later the Caves of Hercules)
  ASPHALT: 32,   // grey road with a dashed centre line (Magnetic Hill)
  GRAVEL: 33,    // loose gravel shoulder (walkable; Magnetic Hill rolls you back)
  POOL: 34,      // a black tide pool on a cave floor (walkable — the Caves of Hercules' hazard)
  GORGE: 35,     // the drop below the Caminito planks: a hundred metres of air (solid)
  WHITEWASH: 36, // a whitewashed lane (Frigiliana, the Tangier Kasbah)
  HARDWOOD: 37,  // the Arena's maple court (lines drawn where it meets other ground)
  PAINT: 38,     // the painted key / centre circle on the court
  CONCRETE: 39,  // service tunnels, the concourse floor
  GRATE: 40,     // the catwalk's steel grating
  VOID: 41,      // the drop below the catwalk: the court far below (solid)
  STANDS: 42,    // the bowl's concrete steps and aisles
  ICE: 43,       // Jungfraujoch glacier ice: step on and you slide until something stops you
  MARBLE: 44,    // the Duomo's white marble roof slabs (also Sacré-Cœur's travertine)
  CLOUDS: 45,    // the sea of cloud below the Jungfraujoch plateau (solid)
  SERVICE: 47,   // tunnel wall with a low conduit
  STEPS: 46,     // pale stone steps (Sacré-Cœur's five flights)
};

export const G_COUNT = 48;

// LADDER is solid on the base grid; the walker opens it with Clip-In.
const SOLID_GROUND = new Set([
  G.DEEP, G.WATER, G.MOUNTAIN, G.PEAK, G.CLIFF, G.REDROCK, G.WALL, G.WATERFALL,
  G.INWALL, G.SERVICE, G.LADDER, G.GORGE, G.VOID, G.CLOUDS,
]);

export function groundSolid(g) {
  return SOLID_GROUND.has(g);
}

export function isWaterGround(g) {
  return g === G.DEEP || g === G.WATER || g === G.WATERFALL;
}

// Object layer (one per tile, drawn y-sorted above the ground)
export const O = {
  NONE: 0,
  PINE: 1,
  OAK: 2,
  PALM: 3,
  SNOWPINE: 4,
  ROCK: 5,
  BUSH: 6,
  LAMP: 7,
  FENCE: 8,
  BOAT: 9,       // small fishing boat (sits on water)
  YACHT: 10,     // Monaco yacht (sits on water)
  SEASTACK: 11,  // Hopewell flowerpot rock (sits on water)
  SURFBOARD: 12,
  BENCH: 13,
  OLIVE: 14,
  BARREL: 15,
  UMBRELLA: 16,  // beach umbrella
  WHALE: 17,     // Victoria's harbour whale (sits on water)
  CRATE: 18,
  FLOWERPOT: 19,
  BONFIRE: 20,    // Tofino Cox Bay beach bonfire (animated + lit)
  BIKE: 21,       // Amsterdam canal bicycle
  TEATABLE: 22,   // Moroccan brass mint tea table
  CAFE_TABLE: 23, // Parisian café table (with a chess game on it)
  REDTAPE: 24,    // red-tape cordon: Min-Cut clears it
  HOOP: 25,       // driveway basketball hoop (minigame)
  FRIDGE: 26,     // Youssef's fridge (Stickerdex)
  BED: 27,        // rest stop bed
  DESK: 28,       // desk + laptop
  SHELF: 29,      // bookshelf
  COUNTER: 30,    // kitchen counter
  TURNSTILE: 31,  // ferry-pass turnstile
  TABLE: 32,      // dining table
  COUCH: 33,      // couch
  CEDAR: 34,      // giant old-growth cedar (Pacific grove)
  CAROUSEL: 35,   // airport baggage carousel belt segment
  DRIFTWOOD: 36,  // pile of dry driftwood / firewood
  SCREEN: 37,     // standing departures board on legs
  RAILING: 38,    // CN Tower glass safety railing / window
  MAPLE: 39,      // sugar maple in autumn red (Québec, Montréal)
  CONE: 40,       // orange traffic cone (the lying detour)
  LUGGAGE: 41,    // stacked lost suitcases (the Wreckers' hoard)
  LANTERN: 42,    // the false lantern on a post (Halifax fog)
  MOOSE: 43,      // the roadside moose statue (the detour)
  FRIDGE_BARE: 44, // sprite only: the house fridge after the Collector (drawn in place of FRIDGE)
  FELT: 45,       // Monaco casino card table (green felt)
  SLOT: 46,       // Monaco casino slot machine
  VAULT: 47,      // the Collector's glass vault case, full of magnets
  SEAT: 48,       // an Arena seat (the crowd sits on these while the game is on)
  SCOREBOARD: 49, // the centre-hung scoreboard (drawn wide, over the court)
  STANCHION: 50,  // a basket stanchion on the baseline
  CONSOLE: 51,    // the broadcast booth's desk of monitors
  CART: 52,       // a souvenir cart (New York)
  SUBWAY: 53,     // a subway entrance: railings and two green globe lamps
  PIZZA: 54,      // a pizza-by-the-slice counter (New York rest stop)
  SWITCH: 55,     // the master switch on the booth wall
  SPIRE: 56,      // a white marble Duomo spire (the roof maze's walls)
  GELATO: 57,     // a gelato stand (Cinque Terre)
};

// Every object blocks movement (gate objects are opened by the walker
// when the player holds the right ability)
export function objectSolid(o) {
  return o !== O.NONE;
}

// Objects an ability lets the player pass through
export const GATE_OBJECTS = { [O.REDTAPE]: 'min_cut', [O.TURNSTILE]: 'ferry_pass' };
export const GATE_GROUND = { [G.LADDER]: 'clip_in', [G.WATER]: 'surf' };

// Tall objects are drawn y-sorted with characters
export const TALL_OBJECTS = new Set([O.PINE, O.OAK, O.PALM, O.SNOWPINE, O.LAMP, O.SURFBOARD, O.UMBRELLA, O.OLIVE, O.HOOP, O.SHELF, O.FRIDGE, O.CEDAR, O.SCREEN, O.MAPLE, O.LANTERN, O.MOOSE, O.SCOREBOARD, O.STANCHION, O.CART, O.SUBWAY, O.GELATO]);

export const LIGHT_OBJECTS = new Set([O.LAMP, O.BONFIRE, O.LANTERN, O.SUBWAY]);
