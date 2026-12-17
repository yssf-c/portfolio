// ═══════════════════════════════════════════════
// CURIOSITY LAYER — the five optional mysteries, always on.
//
// An always-on story layer (createStory({ layers })): its hooks only
// fire after the current chapter has declined an event, its spots and
// triggers work in every chapter, and it never has steps or a tracker.
//
// The content lives in js/story/curio/<part>.js, one file per part of
// the world. Each part exports a default object with any of:
//   spots:    [{ id, map, x, y, when?(ctx), run(ctx) }]   inspect a tile (A on it)
//   triggers: [{ id, map, x0, y0, x1, y1, when?, once?, run(ctx) }]
//   actors:   [{ id, map, x, y, dir, look, name, still?, when?(ctx) }]
//   decals:   [{ id, map, x, y, kind, when?(ctx) }]       small drawn marks (js/ui/curiodecor.js)
//   hooks:    { actor(ctx, a), npc(ctx, n), ... }         same as a chapter's hooks
//   areas:    [{ id, map, x0, y0, x1, y1, when?, visibility? }]  a mood over a rect
//   openTiles(ctx) / blockTiles(ctx) → [{ map, x, y }]  tiles the story opens / closes
//   clues:    ['clueId', ...]                             clues this part can award (tests check coverage)
//
// Award a clue with note(ctx, id): writes it in NOTES, toasts, and
// plays the solved beat if the thread just came together.
// ═══════════════════════════════════════════════

import { PARTS } from './curio/index.js';
import { createNotes } from '../game/curiosity.js';

const merge = (key) => PARTS.flatMap((p) => p[key] || []);

/** Every hook any part defines; the first part to claim an event wins. */
function mergedHooks() {
  const out = {};
  const names = new Set(PARTS.flatMap((p) => Object.keys(p.hooks || {})));
  for (const name of names) {
    out[name] = (ctx, ...args) => {
      for (const p of PARTS) {
        const h = p.hooks?.[name];
        if (!h) continue;
        const r = h(ctx, ...args);
        if (r) return r;
      }
      return false;
    };
  }
  return out;
}

export const CURIOSITY = {
  id: 'curiosity',
  layer: true,
  spots: merge('spots'),
  triggers: merge('triggers'),
  actors: merge('actors'),
  decals: merge('decals'),
  hooks: mergedHooks(),
  hides: (c) => PARTS.flatMap((p) => p.hides?.(c) || []),
  // story-opened / story-blocked tiles and persistent moods (story.js)
  openTiles: (c) => PARTS.flatMap((p) => p.openTiles?.(c) || []),
  blockTiles: (c) => PARTS.flatMap((p) => p.blockTiles?.(c) || []),
  areas: merge('areas'),
  clues: merge('clues'),
  repairs: merge('repairs'),
  /** After a reload: a scene that set its flag (the token is gone, the rock is
   *  open) but was cut off before writing its clue down gets the clue now,
   *  quietly — otherwise the flag hides the scene and the clue is lost. */
  repair(c) {
    const notes = createNotes({ story: c.story });
    const fixed = [];
    for (const [flag, clue] of CURIOSITY.repairs) {
      if (c.flag(flag) && !notes.found(clue)) { notes.learn(clue); fixed.push(clue); }
    }
    return fixed;
  },
};

export default CURIOSITY;
