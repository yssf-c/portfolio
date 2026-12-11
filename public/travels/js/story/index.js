// ═══════════════════════════════════════════════
// CHAPTER MODULE REGISTRY
//
// One module per chapter: js/story/<id>.js (logic) + data/story/<id>.js
// (every line of text). Register a built chapter here and the story
// engine (js/game/story.js) leaves legacy mode for it automatically:
//
//   import prologue from './prologue.js';
//   export const CHAPTER_MODULES = { prologue };
//
// Phase 1 ships the engine with no chapter built yet, so the registry is
// empty and the game runs in legacy mode (see js/game/story.js).
// ═══════════════════════════════════════════════

export const CHAPTER_MODULES = {};

/** Register a chapter module at runtime (tests, debug warps). */
export function registerChapter(mod) {
  if (!mod || typeof mod.id !== 'string') throw new Error('chapter module needs an id');
  CHAPTER_MODULES[mod.id] = mod;
  return mod;
}
