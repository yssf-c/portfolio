// ═══════════════════════════════════════════════
// STORY WARPS — canned saves for the start of each built chapter and its
// key set pieces (`?warp=<id>`, and the Node campaign tests). Each is the
// state a player would really hold there: the flags of every beat before
// it, the stamps / magnets / abilities those beats gave.
//
//   p-lab · p-ace · p-terminal                       Prologue
//   c1-judge · c1-grove · c1-locals · c1-warden · c1-bonfire   Chapter 1
//   i-tape                                           Delayed
//   cn-ring                                          The EdgeWalk dare
// (+ the automatic ch-<chapterId> warps from js/game/warps.js)
// ═══════════════════════════════════════════════

import { registerWarp, nearestWalkable, WARP_FLAGS, VISITED, prior } from '../game/warps.js';

export const PROLOGUE_FLAGS = ['p:fridge', 'p:item:runners', 'p:item:camera', 'p:item:chess', 'p:list', 'p:outside', 'p:parliament', 'p:atlas', 'p:whiteboard', 'p:lab', 'p:ace', 'p:goose', 'p:board', 'lens_cap_taken'];
export const CH1_FLAGS = ['c1:arrived', 'c1:audit', 'lens_cap_missing', 'c1:board1', 'c1:board2', 'c1:board3', 'c1:seawall', 'c1:trail', 'c1:judge', 'c1:grove', 'c1:wax', 'c1:sets', 'c1:plunge', 'c1:warden', 'c1:fire_locals', 'c1:bonfire', 'c1:home'];
export const INT1_FLAGS = ['i:fridge', 'i:market', 'i:terminal', 'i:tape'];

const on = (list) => Object.fromEntries(list.map((f) => [f, true]));
const upTo = (list, last) => list.slice(0, list.indexOf(last) + 1);

WARP_FLAGS.ch1 = on(PROLOGUE_FLAGS);
WARP_FLAGS.int1 = on([...PROLOGUE_FLAGS, ...CH1_FLAGS]);
WARP_FLAGS.ch2 = on([...PROLOGUE_FLAGS, ...CH1_FLAGS, ...INT1_FLAGS]);
VISITED.ch1 = ['vancouver'];
VISITED.int1 = ['vancouver', 'nanaimo', 'victoria', 'tofino'];
VISITED.ch2 = ['vancouver', 'nanaimo', 'victoria', 'tofino'];

/** A story save at `chapter` with `flags` set, standing at (x, y) on `map`. */
function storySave({ world, maps }, { chapter, flags, x, y, dir = 'down', map = 'world', visited = [], extra = {} }) {
  const p = prior(chapter);
  const m = maps?.[map] || world;
  const spot = nearestWalkable(m, x, y, 3);
  return {
    pos: { ...spot, dir, map },
    story: { chapter, done: {}, flags: { 'story:begun': true, travel_style: 'water', ...on(flags) }, completed: p.completed },
    stamps: p.stamps, collected: p.magnets, abilities: p.abilities,
    visitedTowns: [...new Set(['ottawa', ...visited])],
    ...extra,
  };
}

const P = (last) => upTo(PROLOGUE_FLAGS, last);
const C = (last) => [...PROLOGUE_FLAGS, ...upTo(CH1_FLAGS, last)];

registerWarp('p-lab', { label: 'Prologue: the Graph Lab (whiteboard + practice bout)',
  build: (ctx) => storySave(ctx, { chapter: 'prologue', flags: P('p:atlas'), x: 136, y: 75, dir: 'left' }) });
registerWarp('p-ace', { label: 'Prologue: Tower Ace on the plaza',
  build: (ctx) => storySave(ctx, { chapter: 'prologue', flags: P('p:lab'), x: 141, y: 72, dir: 'up' }) });
registerWarp('p-terminal', { label: 'Prologue: the terminal (Dee, Lay and the goose)',
  build: (ctx) => storySave(ctx, { chapter: 'prologue', flags: P('p:ace'), x: 147, y: 79, dir: 'up' }) });

registerWarp('c1-judge', { label: 'Chapter 1: the Nanaimo tasting trail (Bar Judge)',
  build: (ctx) => storySave(ctx, { chapter: 'ch1', flags: C('c1:board2'), x: 29, y: 44, dir: 'up', visited: ['vancouver', 'nanaimo'],
    extra: { collected: ['vancouver'] } }) });
registerWarp('c1-grove', { label: 'Chapter 1: Cathedral Grove on the Pacific Rim Hwy',
  build: (ctx) => storySave(ctx, { chapter: 'ch1', flags: C('c1:judge'), x: 30, y: 80, dir: 'left', visited: ['vancouver', 'nanaimo', 'victoria'],
    extra: { collected: ['vancouver', 'nanaimo'], stamps: ['bar_judge'] } }) });
registerWarp('c1-locals', { label: 'Chapter 1: Cox Bay, LOCALS ONLY (three tests)',
  build: (ctx) => storySave(ctx, { chapter: 'ch1', flags: C('c1:grove'), x: 9, y: 79, dir: 'left', visited: ['vancouver', 'nanaimo', 'victoria', 'tofino'],
    extra: { collected: ['vancouver', 'nanaimo'], stamps: ['bar_judge'] } }) });
registerWarp('c1-warden', { label: 'Chapter 1: the Tide Warden on the sandbar',
  build: (ctx) => storySave(ctx, { chapter: 'ch1', flags: C('c1:plunge'), x: 4, y: 80, dir: 'left', visited: ['vancouver', 'nanaimo', 'victoria', 'tofino'],
    extra: { collected: ['vancouver', 'nanaimo'], stamps: ['bar_judge'] } }) });
registerWarp('c1-bonfire', { label: 'Chapter 1: the Cox Bay bonfire (memory)',
  build: (ctx) => storySave(ctx, { chapter: 'ch1', flags: C('c1:warden'), x: 7, y: 82, dir: 'down', visited: ['vancouver', 'nanaimo', 'victoria', 'tofino'],
    extra: { collected: ['vancouver', 'nanaimo', 'tofino'], stamps: ['bar_judge', 'tide_warden'], defeatedDuelists: ['tide_warden'] } }) });

registerWarp('i-tape', { label: 'Delayed: the terminal, red tape and Lt. Final Call',
  build: (ctx) => storySave(ctx, { chapter: 'int1', flags: [...PROLOGUE_FLAGS, ...CH1_FLAGS, 'i:fridge', 'i:market'], x: 146, y: 79, dir: 'up', visited: VISITED.int1 }) });

registerWarp('cn-ring', { label: 'The EdgeWalk dare: on the CN Tower ring with Tower Ace',
  build: (ctx) => storySave(ctx, { chapter: 'ch1', flags: [...PROLOGUE_FLAGS, 't:squad', 't:tower'], x: 7, y: 8, dir: 'up', map: 'cn_tower', visited: ['toronto'] }) });
