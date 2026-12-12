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
//   ch-ch2 (the driveway, end of Phase 2) · c2-bagels · c2-quebec · c2-detour ·
//   c2-hill · c2-tide · c2-fog · c2-gale             Chapter 2
//   ch-int2 · i2-fridge                              The Empty Fridge
//   ch-ch3                                           the Chapter 3 frontier
// (+ the automatic ch-<chapterId> warps from js/game/warps.js)
// ═══════════════════════════════════════════════

import { registerWarp, nearestWalkable, WARP_FLAGS, VISITED, prior } from '../game/warps.js';

export const PROLOGUE_FLAGS = ['p:fridge', 'p:item:runners', 'p:item:camera', 'p:item:chess', 'p:list', 'p:outside', 'p:parliament', 'p:atlas', 'p:whiteboard', 'p:lab', 'p:ace', 'p:goose', 'p:board', 'lens_cap_taken'];
export const CH1_FLAGS = ['c1:arrived', 'c1:audit', 'lens_cap_missing', 'c1:board1', 'c1:board2', 'c1:board3', 'c1:seawall', 'c1:trail', 'c1:judge', 'c1:grove', 'c1:wax', 'c1:sets', 'c1:plunge', 'c1:warden', 'c1:fire_locals', 'c1:bonfire', 'c1:home'];
export const INT1_FLAGS = ['i:fridge', 'i:market', 'i:terminal', 'i:tape'];
export const CH2_FLAGS = ['c2:depart', 'c2:baker', 'c2:bagels', 'c2:local', 'trigger:c2_lower_town', 'c2:door1', 'c2:door2', 'c2:door3', 'c2:gate_open', 'c2:quebec',
  'c2:moose', 'c2:detour', 'c2:hill_info', 'c2:hill_in', 'c2:magnetist', 'c2:aya', 'c2:stairs', 'c2:cave_seen', 'c2:cave_fight', 'c2:tide',
  'c2:halifax', 'c2:noon', 'c2:beam', 'c2:lantern', 'c2:gale_met', 'c2:gale', 'c2:surf', 'c2:home'];
export const INT2_FLAGS = ['i2:door', 'i2:fridge', 'i2:clues', 'i2:friends_here', 'ticket:ams', 'i2:atlas'];
export const STOLEN = ['vancouver', 'nanaimo', 'tofino', 'montreal', 'quebec_city', 'moncton', 'halifax'];

const on = (list) => Object.fromEntries(list.map((f) => [f, true]));
const upTo = (list, last) => list.slice(0, list.indexOf(last) + 1);

WARP_FLAGS.ch1 = on(PROLOGUE_FLAGS);
WARP_FLAGS.int1 = on([...PROLOGUE_FLAGS, ...CH1_FLAGS]);
WARP_FLAGS.ch2 = on([...PROLOGUE_FLAGS, ...CH1_FLAGS, ...INT1_FLAGS]);
WARP_FLAGS.int2 = on([...PROLOGUE_FLAGS, ...CH1_FLAGS, ...INT1_FLAGS, ...CH2_FLAGS]);
WARP_FLAGS.ch3 = on([...PROLOGUE_FLAGS, ...CH1_FLAGS, ...INT1_FLAGS, ...CH2_FLAGS, ...INT2_FLAGS]);
VISITED.ch1 = ['vancouver'];
VISITED.int1 = ['vancouver', 'nanaimo', 'victoria', 'tofino'];
VISITED.ch2 = ['vancouver', 'nanaimo', 'victoria', 'tofino'];
VISITED.int2 = [...VISITED.ch2, 'montreal', 'quebec_city', 'moncton', 'halifax'];
VISITED.ch3 = VISITED.int2;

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

// ── Chapter 2 · The Atlantic Road ──
const C2 = (last) => [...PROLOGUE_FLAGS, ...CH1_FLAGS, ...INT1_FLAGS, ...(last ? upTo(CH2_FLAGS, last) : [])];
const CH1_MAGNETS = ['vancouver', 'nanaimo', 'tofino'];
const CH1_STAMPS = ['bar_judge', 'tide_warden'];
// XP roughly what a played save holds at that beat (a full bot run ends Phase 2 on ~1330 XP, level 8),
// so the Keepers fight at the strength they were tuned for
const C2_XP = { start: 1330, 'c2:depart': 1330, 'c2:bagels': 1400, 'c2:quebec': 1480, 'c2:detour': 1520, 'c2:aya': 1850, 'c2:halifax': 2150, 'c2:lantern': 2500 };
const c2 = (last, at, visited, extra = {}) => (ctx) => storySave(ctx, { chapter: 'ch2', flags: C2(last), ...at, visited: [...VISITED.ch2, ...visited],
  extra: { collected: CH1_MAGNETS, stamps: CH1_STAMPS, defeatedDuelists: ['tide_warden'], xp: C2_XP[last || 'start'] || 1330, ...extra } });

registerWarp('ch-ch2', { label: 'Chapter 2 start: the crew and the car in the driveway (end of Phase 2)',
  build: c2(null, { x: 135, y: 73, dir: 'up' }, []) });
registerWarp('c2-bagels', { label: 'Chapter 2: Montréal, the bagel bakery (three bridges)',
  build: c2('c2:depart', { x: 172, y: 82, dir: 'right' }, ['montreal']) });
registerWarp('c2-quebec', { label: 'Chapter 2: Québec City, the Lower Town below the gate',
  build: c2('c2:bagels', { x: 191, y: 49, dir: 'up' }, ['montreal'], { collected: [...CH1_MAGNETS, 'montreal'] }) });
registerWarp('c2-detour', { label: 'Chapter 2: the Maritime Road and its lying signs',
  build: c2('c2:quebec', { x: 195, y: 88, dir: 'down' }, ['montreal', 'quebec_city'], { collected: [...CH1_MAGNETS, 'montreal', 'quebec_city'] }) });
registerWarp('c2-hill', { label: 'Chapter 2: Moncton, Magnetic Hill and the Magnetist',
  build: c2('c2:detour', { x: 203, y: 108, dir: 'up' }, ['montreal', 'quebec_city', 'moncton'], { collected: [...CH1_MAGNETS, 'montreal', 'quebec_city'] }) });
registerWarp('c2-tide', { label: 'Chapter 2: the Hopewell seabed, the Wreckers\' tide cave',
  build: c2('c2:aya', { x: 7, y: 15, dir: 'down', map: 'tide_cave' }, ['montreal', 'quebec_city', 'moncton'],
    { collected: [...CH1_MAGNETS, 'montreal', 'quebec_city'], stamps: [...CH1_STAMPS, 'magnetist'], defeatedDuelists: ['tide_warden', 'magnetist'] }) });
registerWarp('c2-fog', { label: 'Chapter 2: Halifax in fog (noon gun, lighthouse beam, Old Lantern)',
  build: c2('c2:halifax', { x: 205, y: 147, dir: 'right' }, ['montreal', 'quebec_city', 'moncton', 'halifax'],
    { collected: [...CH1_MAGNETS, 'montreal', 'quebec_city', 'moncton'], stamps: [...CH1_STAMPS, 'magnetist'], defeatedDuelists: ['tide_warden', 'magnetist'] }) });
registerWarp('c2-gale', { label: 'Chapter 2: the Gale Captain on the Halifax plaza',
  build: c2('c2:lantern', { x: 211, y: 148, dir: 'right' }, ['montreal', 'quebec_city', 'moncton', 'halifax'],
    { collected: [...CH1_MAGNETS, 'montreal', 'quebec_city', 'moncton'], stamps: [...CH1_STAMPS, 'magnetist'], defeatedDuelists: ['tide_warden', 'magnetist'] }) });

// ── The Empty Fridge, and the Chapter 3 frontier (the seven magnets stolen) ──
registerWarp('i2-fridge', { label: 'The Empty Fridge: inside the house, the fridge',
  build: (ctx) => storySave(ctx, { chapter: 'int2', flags: [...PROLOGUE_FLAGS, ...CH1_FLAGS, ...INT1_FLAGS, ...CH2_FLAGS, 'i2:door'], x: 9, y: 4, dir: 'up', map: 'house', visited: VISITED.int2, extra: { xp: 2900 } }) });
registerWarp('ch-ch3', { label: 'Chapter 3 frontier: Atlas at the terminal, the seven magnets stolen',
  build: (ctx) => {
    const s = storySave(ctx, { chapter: 'ch3', flags: Object.keys(WARP_FLAGS.ch3), x: 146, y: 79, dir: 'left', visited: VISITED.ch3, extra: { xp: 2900 } });
    return { ...s, stolen: s.collected.filter((id) => STOLEN.includes(id)) };
  } });
