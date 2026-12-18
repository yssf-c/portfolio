// ═══════════════════════════════════════════════
// CURIO DECOR — draws the curiosity decals (story.decals(map)) on the
// renderer's decor ground layer, and composes several decor layers into
// the renderer's single setDecor slot.
//
//   createCurioDecor({ story }) → decor   (call .invalidate() after story beats)
//   a decal row with layer: 'air' draws above buildings and people
//   composeDecor(...layers)    → decor    (ground/air/top/figures of each)
// ═══════════════════════════════════════════════

import { DECAL_ART } from '../game/pixelart/curio.js';

const TILE = 16;
const EMPTY = [];

export function createCurioDecor({ story }) {
  let map = null, rev = 0, seen = -1, list = EMPTY;
  const current = (mapId) => {
    if (mapId !== map || seen !== rev) {
      map = mapId; seen = rev;
      list = story.legacy ? EMPTY : story.decals(mapId);
    }
    return list;
  };
  // decals draw on the ground by default; `layer: 'air'` draws above
  // buildings, props and people (still under the night light), for marks
  // on walls, railings and posts. The art gets the view too (v.px / v.py:
  // where Youssef is drawn), for a roof that lifts while he is under it.
  const pass = (g, v, t, air) => {
    const ds = current(v.map);
    for (let i = 0; i < ds.length; i++) {
      const d = ds[i];
      if ((d.layer === 'air') !== air) continue;
      if (d.x < v.x0 - 1 || d.x > v.x1 + 1 || d.y < v.y0 - 1 || d.y > v.y1 + 1) continue;
      const draw = DECAL_ART[d.kind];
      if (draw) draw(g, d.x * TILE, d.y * TILE, t, d, v);
    }
  };
  return {
    invalidate() { rev++; },
    ground(g, v, t) { pass(g, v, t, false); },
    air(g, v, t) { pass(g, v, t, true); },
  };
}

/** One decor object out of several: every layer draws in order. */
export function composeDecor(...layers) {
  const has = (k) => layers.filter((l) => typeof l?.[k] === 'function');
  const ground = has('ground'), air = has('air'), top = has('top'), figs = has('figures');
  const out = {};
  if (ground.length) out.ground = (g, v, t) => { for (let i = 0; i < ground.length; i++) ground[i].ground(g, v, t); };
  if (air.length) out.air = (g, v, t) => { for (let i = 0; i < air.length; i++) air[i].air(g, v, t); };
  if (top.length) out.top = (g, v, t) => { for (let i = 0; i < top.length; i++) top[i].top(g, v, t); };
  if (figs.length === 1) out.figures = (t, m) => figs[0].figures(t, m);
  else if (figs.length) out.figures = (t, m) => figs.flatMap((l) => l.figures(t, m) || EMPTY);
  return out;
}
