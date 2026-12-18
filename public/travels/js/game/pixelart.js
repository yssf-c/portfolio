// ═══════════════════════════════════════════════
// PIXELART — Style A (Classic DS Pokémon: HGSS / BW)
// Barrel re-exporting all 2× integer-grid pixel art modules:
//  - primitives.js : HI=2 constants, pure integer-grid pixel helpers
//  - tiles.js      : all 48 ground tiles (32×32), edges, water glints
//  - objects.js    : all 57 objects (2×), sign, 4-frame bonfire, capsules, ferry
//  - buildings.js  : all 14 generic styles & 21 iconic landmarks (2×)
//  - characters.js : all ~45 humanoid LOOKS + 10 creatures (32×40)
//  - duels.js      : all 64×64 battle sprites + 11 day/night pixel arenas (240×150)
// ═══════════════════════════════════════════════

export { HI, HI_TILE, HI_CHAR_W, HI_CHAR_H } from './pixelart/primitives.js';
export { drawGroundHi, drawEdgesHi, makeWaterGlintsHi } from './pixelart/tiles.js';
export {
  makeObjectSpritesHi, makeSignHi, makeBonfireFramesHi, makeCapsuleHi, makeFerryHi,
} from './pixelart/objects.js';
export { makeBuildingHi } from './pixelart/buildings.js';
export { makeCharacterSheetHi } from './pixelart/characters.js';
export {
  makeYoussefBackSpriteHi, makeRivalSpriteHi, makeDuelistSpriteHi,
  makeTrainerBattleSpriteHi, resolveDuelVenue, makeDuelBackdropHi,
} from './pixelart/duels.js';
export {
  CUT_W, CUT_H, drawArenaTipoffFrame, drawArenaLockdownFrame, drawArenaFateFrame,
  drawVsBannerFrame, drawTravelSceneFrame, drawIrisWipeFrame,
} from './pixelart/cutscenes.js';
