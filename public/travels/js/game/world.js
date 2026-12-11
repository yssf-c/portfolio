// ═══════════════════════════════════════════════
// WORLD — The handcrafted overworld (384 × 208 tiles).
//
// Thin public face of ./world/: the builder runs in passes
// (geography → towns → extras → routes → entities → finalize) over
// per-region modules in ./world/regions/<id>.js. Each region carries its
// towns (original town code in town-local coordinates + an offset T),
// numbered routes, travellers and a look descriptor
// (palette / weather / time of day).
//
// Layout (west → east, roughly true to the real map):
//   x   0– 73  Pacific Coast: Vancouver Island (Nanaimo · Tofino · Victoria)
//              and the BC coast (Vancouver)
//   x  74– 97  Rocky Mountains (Route 1 pass, Lake Louise)
//   x  98–215  Ontario & Québec (Ottawa · Toronto · Montréal) │ the
//              Maritimes (Québec City · Moncton · Hopewell · Halifax);
//              New York (sealed) south of Montréal
//   x 216–247  Atlantic Ocean (pier · stepping-stone isle)
//   x 248–383  Western Europe (Amsterdam · Paris · Alps · Italy · Riviera ·
//              Iberia), Morocco south of the Strait (y ≥ 156)
// ═══════════════════════════════════════════════

export {
  buildWorld, WORLD_W, WORLD_H, STICKER_SPOTS, SPAWN, CLINIC_SPAWN,
  REGIONS, REGION_IDS, regionById, TOWNS, townById, tileHash,
} from './world/index.js';
export { floodFrom, canReachOrFace, finalizeWorld } from './world/finalize.js';

// Continental boundaries (tile coords) — handy for milestone checks such as
// "crossed the Atlantic" without hard-coding numbers outside this module.
export const CANADA_MAX_X = 215;   // the Maritimes' Atlantic coast
export const EUROPE_MIN_X = 247;   // the Iberian / French Atlantic coast
export const AFRICA_MIN_Y = 156;   // Morocco starts south of the Strait
