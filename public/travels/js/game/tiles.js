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
};

export const G_COUNT = 24;

const SOLID_GROUND = new Set([
  G.DEEP, G.WATER, G.MOUNTAIN, G.PEAK, G.CLIFF, G.REDROCK, G.WALL, G.WATERFALL,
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
};

// Every object blocks movement
export function objectSolid(o) {
  return o !== O.NONE;
}

// Tall objects are drawn y-sorted with characters
export const TALL_OBJECTS = new Set([O.PINE, O.OAK, O.PALM, O.SNOWPINE, O.LAMP, O.SURFBOARD, O.UMBRELLA, O.OLIVE]);

export const LIGHT_OBJECTS = new Set([O.LAMP, O.BONFIRE]);
