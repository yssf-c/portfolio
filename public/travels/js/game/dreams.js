// ═══════════════════════════════════════════════
// THE FRIDGE IS A DOOR — Chapter 6's five dreams as
// plain data (no DOM). Each dream is one magnet on the
// fridge, one small map, one thing to reach, and one
// system from that city turned on its head. In a dream
// there is no boot: Youssef can run (except the last).
//
//   coxbay     the tide is made of stars and comes along the beach, not up
//              it (a sweep on the x axis): run to the bonfire
//   hopewell   Chapter 2's tide race upside down: the tide pours from the
//              top of the map and you run DOWN to the car on the seabed road
//   amsterdam  Chapter 3's Euler bridges with the vertical controls flipped
//   tangier    Chapter 4's Kasbah lanes: every wrong lane bends back to
//              the strait (a 'fell' hazard back to the last gap passed);
//              Fate follows a tile behind, one footstep heavier
//   newyork    Chapter 5's court, empty and dark: no run, no clock, no
//              set piece. Pick up the ball, walk to Fate. Wake.
//
// HOW TO ADD A DREAM: a map (js/game/maps/dreams.js, id 'dream_<x>', added
// to MAP_IDS in state.js), a row here ({ id, map, start, kind, spec }), its
// two lines in data/story/ch6.js (CH6_TEXT.dreams[id]), a DREAM_ORDER entry
// in js/game/comeback.js and a night in DAYS. js/story/ch6.js plays it.
//   kind 'run'      ui.run(spec)      (js/game/setpiece.js)
//   kind 'bridges'  ui.bridges(spec)  (js/game/euler.js)
//   kind 'walk'     free walking; the chapter's triggers end it
// ═══════════════════════════════════════════════

import {
  COXBAY_START, COXBAY_GOAL, COXBAY_BEACH, HOPEWELL_START, HOPEWELL_GOAL,
  AMSTERDAM_START, amsterdamGraph, TANGIER_START, TANGIER_GOAL, TANGIER_GAPS, TANGIER_WRONG,
} from './maps/dreams.js';

const inRect = (r, x, y) => x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1;

export const COXBAY_RUN = Object.freeze({
  id: 'dream_coxbay', map: 'dream_coxbay', start: COXBAY_START, goal: COXBAY_GOAL,
  // the star tide rolls in along the sand from behind; a walk is caught near the fire, a run is not
  terrain: { kind: 'sweep', axis: 'x', from: 0, to: 43, delayMs: 2000, stepMs: 84, band: COXBAY_BEACH, tile: 'stars' },
  terrainStyle: 'stars',
  closed: (x, y) => y < COXBAY_BEACH[0] || y > COXBAY_BEACH[1],
});

export const HOPEWELL_RUN = Object.freeze({
  id: 'dream_hopewell', map: 'dream_hopewell', start: HOPEWELL_START, goal: HOPEWELL_GOAL,
  // the Fundy tide, from above: row by row down the seabed
  terrain: { kind: 'sweep', axis: 'y', from: 1, to: 18, delayMs: 1500, stepMs: 400, tile: 'water' },
});

export const AMSTERDAM_BRIDGES = Object.freeze({
  id: 'dream_amsterdam', map: 'dream_amsterdam', start: AMSTERDAM_START,
  graph: amsterdamGraph(), startBank: 'north',
  // no swimming in a dream either
  closed: (x, y, world) => { const g = world?.groundAt?.(x, y); return g === 1 || g === 0; },
});

const WRONG = new Set(TANGIER_WRONG.map((p) => `${p.x},${p.y}`));
export const TANGIER_RUN = Object.freeze({
  id: 'dream_tangier', map: 'dream_tangier', start: TANGIER_START, goal: TANGIER_GOAL,
  checkpoints: TANGIER_GAPS,
  hazard: (x, y) => WRONG.has(`${x},${y}`),
  resume: 'checkpoint',
});

export const NEWYORK_DREAM = Object.freeze({
  map: 'arena', start: { x: 20, y: 12, dir: 'left' }, ball: { x: 19, y: 12 }, fate: { x: 7, y: 12 },
  // close enough to Fate: one tile away (Fate does not move)
  near: { x0: 8, y0: 11, x1: 9, y1: 13 },
});

export const DREAMS = Object.freeze({
  coxbay: { id: 'coxbay', map: 'dream_coxbay', start: COXBAY_START, kind: 'run', spec: COXBAY_RUN, music: 'ALPS', preset: 'dream_coxbay', fate: { x: 40, y: 3, dot: true } },
  hopewell: { id: 'hopewell', map: 'dream_hopewell', start: HOPEWELL_START, kind: 'run', spec: HOPEWELL_RUN, music: 'ALPS', preset: 'dream_hopewell', fate: { x: 7, y: 0 } },
  amsterdam: { id: 'amsterdam', map: 'dream_amsterdam', start: AMSTERDAM_START, kind: 'bridges', spec: AMSTERDAM_BRIDGES, music: 'ALPS', preset: 'dream_amsterdam', fate: { next: true } },
  tangier: { id: 'tangier', map: 'dream_tangier', start: TANGIER_START, kind: 'run', spec: TANGIER_RUN, music: 'SILENT', preset: 'dream_tangier', follower: 'fate' },
  newyork: { id: 'newyork', map: 'arena', start: NEWYORK_DREAM.start, kind: 'walk', noRun: true, music: 'SILENT', preset: 'dream_newyork' },
});

export const isDreamMap = (map) => typeof map === 'string' && map.startsWith('dream_');
export const nearFate = (x, y) => inRect(NEWYORK_DREAM.near, x, y);

/** Tangier's footsteps: every second one lands heavier. */
export const footstep = (n) => (n % 2 ? 'heavy' : 'step');

/** Where Fate stands in Amsterdam: on the bridge Youssef crossed last (the next one, from where it stands). */
export function fateBridge(graph, used) {
  const list = Array.isArray(used) ? used : [...(used || [])];
  if (!list.length) return null;
  const b = graph.bridges[list[list.length - 1]];
  return b ? { x: b.x, y: b.y } : null;
}
