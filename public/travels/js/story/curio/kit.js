// ═══════════════════════════════════════════════
// CURIO KIT — helpers for the curiosity parts (js/story/curio/*).
//
//   note(ctx, clueId)      write a clue in NOTES (ui.note), once
//   knows(ctx, clueId)     has the player found this clue
//   solved(ctx, mystery)   has the thread come together
//   after(ctx, chapterId)  that chapter (main line or side) is done
//   reached(ctx, chapterId) that chapter has started (or is done)
//   spot(id, map, x, y, run, when?)   shorthand for a spots[] row
// ═══════════════════════════════════════════════

import { clueFlag, solvedFlag } from '../../game/curiosity.js';

export const knows = (ctx, id) => !!ctx.flag(clueFlag(id));
export const solved = (ctx, mid) => !!ctx.flag(solvedFlag(mid));
export const after = (ctx, ch) => !!ctx.story.isComplete?.(ch);
export function reached(ctx, ch) {
  const s = ctx.story;
  if (s.currentId === ch || s.isComplete?.(ch)) return true;
  const line = s.mainLine || [];
  const a = line.indexOf(ch);
  return a >= 0 && line.indexOf(s.currentId) > a;
}

/** Write a clue down (ui.note shows it). Returns ui.note's promise. */
export function note(ctx, id) {
  return ctx.ui?.note?.(id);
}

export const spot = (id, map, x, y, run, when) => ({ id, map, x, y, run, ...(when ? { when } : {}) });
