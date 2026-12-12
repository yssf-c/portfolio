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
// Phase 2 registers the Prologue, Chapter 1, the Delayed interlude and
// the Toronto side quest. FRONTIER stands in for the first unbuilt
// chapter (Chapter 2) until its module is registered here.
// ═══════════════════════════════════════════════

import prologue from './prologue.js';
import ch1 from './ch1.js';
import int1 from './int1.js';
import sideToronto from './side_toronto.js';
import frontier from './frontier.js';
import './warps.js'; // the story's set-piece warps (?warp=c1-judge …)

export const CHAPTER_MODULES = { prologue, ch1, int1, side_toronto: sideToronto };
export const FRONTIER = frontier;

/** Register a chapter module at runtime (tests, debug warps). */
export function registerChapter(mod) {
  if (!mod || typeof mod.id !== 'string') throw new Error('chapter module needs an id');
  CHAPTER_MODULES[mod.id] = mod;
  return mod;
}
