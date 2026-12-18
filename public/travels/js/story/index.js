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
// Phase 2 registered the Prologue, Chapter 1, the Delayed interlude and
// the Toronto side quest; Phase 3a adds Chapter 2 (the Atlantic Road)
// and the Empty Fridge; Phase 3b adds Chapter 3 (the Riviera); Phase 3c
// adds Chapter 4 (Iberia and the Strait) and the Night Before; Phase 4a
// adds Chapter 5 (New York); Phase 4b adds Chapter 6 (the comeback, five
// dreams); Phase 5 adds Chapter 7 (Continental '27) and the Epilogue.
// Phase 6 adds the postgame (free roam after the final card). FRONTIER
// still stands in for any chapter without a module (old warps, tests).
// ═══════════════════════════════════════════════

import prologue from './prologue.js';
import ch1 from './ch1.js';
import int1 from './int1.js';
import ch2 from './ch2.js';
import int2 from './int2.js';
import ch3 from './ch3.js';
import ch4 from './ch4.js';
import int3 from './int3.js';
import ch5 from './ch5.js';
import ch6 from './ch6.js';
import ch7 from './ch7.js';
import epilogue from './epilogue.js';
import postgame from './postgame.js';
import sideToronto from './side_toronto.js';
import frontier from './frontier.js';
import './warps.js'; // the story's set-piece warps (?warp=c1-judge …)

export const CHAPTER_MODULES = { prologue, ch1, int1, side_toronto: sideToronto, ch2, int2, ch3, ch4, int3, ch5, ch6, ch7, epilogue, postgame };
export const FRONTIER = frontier;

/** Register a chapter module at runtime (tests, debug warps). */
export function registerChapter(mod) {
  if (!mod || typeof mod.id !== 'string') throw new Error('chapter module needs an id');
  CHAPTER_MODULES[mod.id] = mod;
  return mod;
}
