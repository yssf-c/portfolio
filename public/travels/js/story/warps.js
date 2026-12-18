// ═══════════════════════════════════════════════
// STORY WARPS — canned saves for the start of each built chapter and its
// key set pieces (`?warp=<id>`, and the Node campaign tests). Each is the
// state a player would really hold there: the flags of every beat before
// it, the stamps / magnets / abilities those beats gave.
//
//   p-atlas · p-lab · p-ace · p-terminal             Prologue
//   c1-judge · c1-grove · c1-locals · c1-warden · c1-bonfire   Chapter 1
//   i-market · i-tape                                Delayed
//   cn-ring                                          The EdgeWalk dare
//   ch-ch2 (the driveway, end of Phase 2) · c2-bagels · c2-quebec · c2-detour ·
//   c2-hill · c2-tide · c2-fog · c2-gale             Chapter 2
//   ch-int2 · i2-door · i2-fridge                    The Empty Fridge
//   ch-ch3 (Atlas at the terminal, end of Phase 3a) · c3-ring · c3-racer ·
//   c3-cafe · c3-ace · c3-cannes · c3-stakeout · c3-swim · c3-valet ·
//   c3-casino · c3-corridor · c3-yacht · c3-collector · c3-ride   Chapter 3
//   ch-ch4 (the Canal Racer on the Nice platform, end of Phase 3b) · c4-facade ·
//   c4-arq · c4-bunkers · c4-gorge · c4-planks · c4-kayak · c4-maro · c4-frig ·
//   c4-tangier · c4-larache · c4-tea · c4-cave · c4-kasbah · c4-wall · c4-hassan   Chapter 4
//   ch-int3 · i3-fridge · i3-ace                     The Night Before
//   ch-ch5 (Tower Ace at the terminal, end of Phase 3c) · c5-subway ·
//   c5-tipoff · c5-concourse · c5-tunnels · c5-tunnels3 · c5-catwalk ·
//   c5-finalcall · c5-standby · c5-eleven · c5-gamepoint · c5-clinic   Chapter 5
//   ch-ch6 (the clinic in the boot, end of Phase 4a) · c6-w0b · c6-w2 · c6-w4 ·
//   c6-w6 · c6-w7 · c6-w8 · c6-w10 · c6-w13 · c6-w14 · c6-physio1 · c6-physio2 ·
//   c6-physio3 · c6-dream1 … c6-dream5 · c6-home · c6-test · c6-rebook     Chapter 6
//   ch-ch7 (Summer 2027 booked, end of Phase 4b) · c7-paris · c7-steps · c7-gm ·
//   c7-milan · c7-roof · c7-ace · c7-como · c7-deck · c7-cinque · c7-mirage ·
//   c7-alps · c7-ice1 · c7-ice2 · c7-summit · c7-fate · c7-lucerne · c7-larache · c7-rabat   Chapter 7
//   ch-epilogue · ep-bench · ep-credits · ep-home · ep-knock · ep-driveway   the Epilogue
//   ch-postgame (free roam after the final card)
// (+ the automatic ch-<chapterId> warps from js/game/warps.js)
// ═══════════════════════════════════════════════

import { registerWarp, nearestWalkable, WARP_FLAGS, VISITED, prior } from '../game/warps.js';
import { ABILITIES } from '../../data/abilities.js';
import { NY_SPOTS } from '../game/world/regions/newyork.js';
import { ARENA_ENTRY, COURT_IN, TUNNEL_ENTRY, TUNNEL_ROOMS, CATWALK_ENTRY } from '../game/maps/arena.js';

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

registerWarp('p-atlas', { label: 'Prologue: Prof. Atlas on the plaza (passport, Travel Style)',
  build: (ctx) => storySave(ctx, { chapter: 'prologue', flags: P('p:parliament'), x: 138, y: 71, dir: 'up' }) });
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

registerWarp('i-market', { label: 'Delayed: ByWard Market, the staycation flyers',
  build: (ctx) => storySave(ctx, { chapter: 'int1', flags: [...PROLOGUE_FLAGS, ...CH1_FLAGS, 'i:fridge'], x: 145, y: 83, dir: 'up', visited: VISITED.int1 }) });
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
// A played save at this point holds the Chapter 1-2 stamps and its beaten
// Keepers (main.js stamp() records them); without them the Pacific / Atlantic
// arc moves are missing from the carry-on (Phase 3b fix)
const END_OF_CH2 = { stamps: [...CH1_STAMPS, 'magnetist', 'gale_captain'], defeatedDuelists: ['tide_warden', 'magnetist', 'gale_captain'] };
registerWarp('i2-door', { label: 'The Empty Fridge: the front door, ajar (the walk in, the bare fridge)',
  build: (ctx) => storySave(ctx, { chapter: 'int2', flags: [...PROLOGUE_FLAGS, ...CH1_FLAGS, ...INT1_FLAGS, ...CH2_FLAGS, 'i2:alone'], x: 133, y: 71, dir: 'up', visited: VISITED.int2, extra: { xp: 2900, ...END_OF_CH2 } }) });
registerWarp('i2-fridge', { label: 'The Empty Fridge: inside the house, the fridge',
  build: (ctx) => storySave(ctx, { chapter: 'int2', flags: [...PROLOGUE_FLAGS, ...CH1_FLAGS, ...INT1_FLAGS, ...CH2_FLAGS, 'i2:door'], x: 9, y: 4, dir: 'up', map: 'house', visited: VISITED.int2, extra: { xp: 2900, ...END_OF_CH2 } }) });
registerWarp('ch-ch3', { label: 'Chapter 3 frontier: Atlas at the terminal, the seven magnets stolen',
  build: (ctx) => {
    const s = storySave(ctx, { chapter: 'ch3', flags: Object.keys(WARP_FLAGS.ch3), x: 146, y: 79, dir: 'left', visited: VISITED.ch3, extra: { xp: 2900, ...END_OF_CH2 } });
    return { ...s, stolen: s.collected.filter((id) => STOLEN.includes(id)) };
  } });

// ── Chapter 3 · The Riviera ──
export const CH3_FLAGS = ['c3:fly', 'c3:shop', 'c3:ring_read', 'c3:ring', 'c3:racer_met', 'c3:racer', 'c3:cafe', 'trigger:c3_eiffel', 'c3:ace_met', 'c3:ace',
  'c3:judge_met', 'c3:cannes', 'c3:stakeout', 'c3:snork', 'c3:swim_met', 'c3:swim', 'c3:valet_met', 'c3:valet', 'c3:casino_in',
  'c3:concierge_met', 'c3:chess', 'c3:corridor_seen', 'c3:corridor', 'c3:deck', 'c3:collector_met', 'c3:collector', 'c3:ride'];
WARP_FLAGS.ch4 = on([...PROLOGUE_FLAGS, ...CH1_FLAGS, ...INT1_FLAGS, ...CH2_FLAGS, ...INT2_FLAGS, ...CH3_FLAGS]);
VISITED.ch4 = [...VISITED.ch3, 'amsterdam', 'paris', 'cannes', 'nice', 'monaco'];

const C3 = (last) => [...Object.keys(WARP_FLAGS.ch3), ...upTo(CH3_FLAGS, last)];
// XP roughly what a played save holds at that beat (the Empty Fridge ends on ~2900, level 12)
const C3_XP = { 'c3:racer': 3350, 'c3:ace': 3700, 'c3:cannes': 3780, 'c3:stakeout': 3860, 'c3:snork': 3860,
  'c3:swim': 3860, 'c3:valet': 4200, 'c3:chess': 4280, 'c3:corridor': 4280, 'c3:deck': 4280, 'c3:collector': 4700 };
const C3_MAGNETS = { 'c3:racer': ['amsterdam'], 'c3:cannes': ['amsterdam', 'cannes'], 'c3:stakeout': ['amsterdam', 'cannes', 'nice'], 'c3:chess': ['amsterdam', 'cannes', 'nice', 'monaco'] };
const C3_TOWNS = ['amsterdam', 'paris', 'cannes', 'nice', 'monaco'];
const xpAt = (last) => {
  const k = CH3_FLAGS.indexOf(last);
  let out = 2900;
  for (const [flag, xp] of Object.entries(C3_XP)) if (CH3_FLAGS.indexOf(flag) <= k) out = Math.max(out, xp);
  return out;
};
const magnetsAt = (last) => {
  const k = CH3_FLAGS.indexOf(last);
  let out = [];
  for (const [flag, list] of Object.entries(C3_MAGNETS)) if (CH3_FLAGS.indexOf(flag) <= k) out = list;
  return out;
};
const c3 = (last, at, towns, { restored = false } = {}) => (ctx) => {
  const s = storySave(ctx, { chapter: 'ch3', flags: C3(last), ...at, visited: [...VISITED.ch3, ...towns],
    extra: { xp: xpAt(last) } });
  const won = CH3_FLAGS.indexOf(last) >= CH3_FLAGS.indexOf('c3:racer');
  return {
    ...s,
    collected: [...s.collected, ...magnetsAt(last)],
    stamps: won ? [...s.stamps, 'canal_racer'] : s.stamps,
    defeatedDuelists: won ? ['tide_warden', 'magnetist', 'gale_captain', 'canal_racer'] : ['tide_warden', 'magnetist', 'gale_captain'],
    stolen: restored ? [] : s.collected.filter((id) => STOLEN.includes(id)),
  };
};

registerWarp('c3-ring', { label: 'Chapter 3: Amsterdam, the Jordaan canal ring (cross every bridge once)',
  build: c3('c3:shop', { x: 313, y: 8, dir: 'down' }, ['amsterdam']) });
registerWarp('c3-racer', { label: 'Chapter 3: the Canal Racer by the lock (Keeper 5)',
  build: c3('c3:ring', { x: 317, y: 11, dir: 'right' }, ['amsterdam']) });
registerWarp('c3-cafe', { label: 'Chapter 3: Paris, the Café Regular plans the job (the Sicilian)',
  build: c3('c3:racer', { x: 293, y: 47, dir: 'right' }, ['amsterdam', 'paris']) });
registerWarp('c3-ace', { label: 'Chapter 3: Tower Ace under the Eiffel Tower',
  build: c3('c3:cafe', { x: 287, y: 48, dir: 'left' }, ['amsterdam', 'paris']) });
registerWarp('c3-cannes', { label: 'Chapter 3: Cannes, the red-carpet photo brief',
  build: c3('c3:ace', { x: 309, y: 106, dir: 'up' }, ['amsterdam', 'paris', 'cannes']) });
registerWarp('c3-stakeout', { label: 'Chapter 3: Nice, the Castle Hill stakeout',
  build: c3('c3:cannes', { x: 332, y: 102, dir: 'up' }, ['amsterdam', 'paris', 'cannes', 'nice']) });
registerWarp('c3-swim', { label: 'Chapter 3: Paloma Beach, the swim lesson',
  build: c3('c3:snork', { x: 339, y: 109, dir: 'up' }, ['amsterdam', 'paris', 'cannes', 'nice']) });
registerWarp('c3-valet', { label: 'Chapter 3: Monaco, Dee & Lay on valet at the casino',
  build: c3('c3:swim', { x: 345, y: 103, dir: 'up' }, C3_TOWNS) });
registerWarp('c3-casino', { label: 'Chapter 3: the casino floor and CONCIERGE-9 (chess)',
  build: c3('c3:casino_in', { x: 10, y: 6, dir: 'up', map: 'casino' }, C3_TOWNS) });
registerWarp('c3-corridor', { label: 'Chapter 3: the staff corridor (guards and sight cones)',
  build: c3('c3:corridor_seen', { x: 1, y: 2, dir: 'right', map: 'staff_corridor' }, C3_TOWNS) });
registerWarp('c3-yacht', { label: 'Chapter 3: the yacht quay (swim, not the gangway)',
  build: c3('c3:corridor', { x: 1, y: 7, dir: 'right', map: 'yacht' }, C3_TOWNS) });
registerWarp('c3-collector', { label: 'Chapter 3: the vault and the Collector',
  build: c3('c3:deck', { x: 13, y: 4, dir: 'up', map: 'yacht' }, C3_TOWNS) });
registerWarp('c3-ride', { label: 'Chapter 3: the Promenade at dusk (the ride to Nice, memory)',
  build: c3('c3:collector', { x: 346, y: 110, dir: 'left' }, C3_TOWNS, { restored: true }) });
registerWarp('ch-ch4', { label: 'Chapter 4: the Canal Racer on the Nice platform, all magnets home (end of Phase 3b)',
  build: (ctx) => {
    const s = storySave(ctx, { chapter: 'ch4', flags: Object.keys(WARP_FLAGS.ch4), x: 330, y: 105, dir: 'left', visited: VISITED.ch4, extra: { xp: 4800 } });
    return { ...s, defeatedDuelists: ['tide_warden', 'magnetist', 'gale_captain', 'canal_racer'] };
  } });

// ── Chapter 4 · Iberia and the Strait ──
export const CH4_FLAGS = ['c4:train', 'c4:glance', 'c4:arq_met', 'c4:facade', 'c4:arq', 'c4:bunkers', 'c4:guardian_met', 'c4:planks', 'c4:gorge',
  'c4:kayak', 'c4:frig', 'c4:tangier', 'c4:gate', 'c4:larache', 'c4:fish', 'c4:tea', 'c4:cave', 'c4:dusk', 'c4:wall_met', 'c4:mirage', 'c4:south'];
WARP_FLAGS.int3 = on([...Object.keys(WARP_FLAGS.ch4), ...CH4_FLAGS]);
VISITED.int3 = [...VISITED.ch4, 'barcelona', 'malaga', 'nerja', 'tangier', 'larache'];
export const INT3_FLAGS = ['i3:home', 'synergy_key', 'i3:board', 'ticket:nyc', 'i3:ace'];
WARP_FLAGS.ch5 = { ...WARP_FLAGS.int3, ...on(INT3_FLAGS.filter((k) => k !== 'synergy_key')), synergy_key: 'pacific>atlantic>med' };
VISITED.ch5 = VISITED.int3;

const C4 = (last) => [...Object.keys(WARP_FLAGS.ch4), ...upTo(CH4_FLAGS, last)];
// what each won beat adds: [xp, magnet, stamp/duelist]
const C4_GAINS = { 'c4:arq': [5200, 'barcelona', 'el_arquitecto'], 'c4:gorge': [5600, 'malaga', 'gorge_guardian'],
  'c4:kayak': [5650, 'nerja'], 'c4:tea': [5700, 'larache'], 'c4:mirage': [6100, null, 'atlas_mirage'] };
const DUELISTS3 = ['tide_warden', 'magnetist', 'gale_captain', 'canal_racer'];
function c4Gains(last) {
  const k = last ? CH4_FLAGS.indexOf(last) : -1;
  const out = { xp: 4800, magnets: [], keepers: [] };
  for (const [flag, [xp, magnet, keeper]] of Object.entries(C4_GAINS)) {
    if (CH4_FLAGS.indexOf(flag) > k) continue;
    out.xp = Math.max(out.xp, xp);
    if (magnet) out.magnets.push(magnet);
    if (keeper) out.keepers.push(keeper);
  }
  return out;
}
const c4 = (last, at, towns) => (ctx) => {
  const g = c4Gains(last);
  const s = storySave(ctx, { chapter: 'ch4', flags: C4(last), ...at, visited: [...VISITED.ch4, ...towns], extra: { xp: g.xp } });
  return { ...s, collected: [...s.collected, ...g.magnets], stamps: [...s.stamps, ...g.keepers], defeatedDuelists: [...DUELISTS3, ...g.keepers] };
};
const BCN = ['barcelona'], MAL = [...BCN, 'malaga'], NER = [...MAL, 'nerja'], TAN = [...NER, 'tangier'], LAR = [...TAN, 'larache'];

registerWarp('c4-facade', { label: 'Chapter 4: Barcelona, El Arquitecto and the façade (magic square)',
  build: c4('c4:glance', { x: 294, y: 117, dir: 'up' }, BCN) });
registerWarp('c4-arq', { label: 'Chapter 4: El Arquitecto (Keeper 6), square solved',
  build: c4('c4:facade', { x: 294, y: 117, dir: 'up' }, BCN) });
registerWarp('c4-bunkers', { label: 'Chapter 4: the picnic at the Bunkers del Carmel',
  build: c4('c4:arq', { x: 299, y: 120, dir: 'up' }, BCN) });
registerWarp('c4-gorge', { label: 'Chapter 4: Málaga, the Gorge Guardian (Keeper 7)',
  build: c4('c4:bunkers', { x: 264, y: 145, dir: 'right' }, MAL) });
registerWarp('c4-planks', { label: 'Chapter 4: the Caminito del Rey (planks, gusts, clip in)',
  build: c4('c4:guardian_met', { x: 3, y: 2, dir: 'right', map: 'caminito' }, MAL) });
registerWarp('c4-kayak', { label: 'Chapter 4: Nerja, the kayak hire',
  build: c4('c4:gorge', { x: 284, y: 142, dir: 'up' }, NER) });
registerWarp('c4-maro', { label: 'Chapter 4: the kayak to the Maro waterfall',
  build: c4('c4:gorge', { x: 4, y: 12, dir: 'up', map: 'maro' }, NER) });
registerWarp('c4-frig', { label: 'Chapter 4: Frigiliana, the blue doors',
  build: c4('c4:kayak', { x: 10, y: 12, dir: 'up', map: 'frigiliana' }, NER) });
registerWarp('c4-tangier', { label: 'Chapter 4: across the strait, the Kasbah gate at noon',
  build: c4('c4:frig', { x: 258, y: 161, dir: 'up' }, TAN) });
registerWarp('c4-larache', { label: 'Chapter 4: Larache with Old Friend (fish at the port)',
  build: c4('c4:larache', { x: 253, y: 181, dir: 'left' }, LAR) });
registerWarp('c4-tea', { label: 'Chapter 4: the Larache tea stall (pour the atay)',
  build: c4('c4:fish', { x: 255, y: 179, dir: 'up' }, LAR) });
registerWarp('c4-cave', { label: 'Chapter 4: the Caves of Hercules (dark, the camera flash)',
  build: c4('c4:tea', { x: 10, y: 13, dir: 'up', map: 'hercules' }, LAR) });
registerWarp('c4-kasbah', { label: 'Chapter 4: the Kasbah at dusk (the loops, the steam, the cat)',
  build: c4('c4:dusk', { x: 11, y: 18, dir: 'up', map: 'kasbah' }, LAR) });
registerWarp('c4-wall', { label: 'Chapter 4: Atlas Mirage on the Kasbah wall (Keeper 8, MIRAGE VEIL)',
  build: c4('c4:wall_met', { x: 15, y: 3, dir: 'up', map: 'kasbah' }, LAR) });
registerWarp('c4-hassan', { label: 'Chapter 4: the full passport, the Hassan Tower story, the sandstorm',
  build: c4('c4:mirage', { x: 15, y: 3, dir: 'up', map: 'kasbah' }, LAR) });

// ── The Night Before ──
const END_OF_CH4 = { xp: 6100, defeatedDuelists: [...DUELISTS3, 'el_arquitecto', 'gorge_guardian', 'atlas_mirage'] };
const i3 = (flags, at) => (ctx) => storySave(ctx, { chapter: 'int3', flags: [...Object.keys(WARP_FLAGS.int3), ...flags], ...at, visited: VISITED.int3, extra: END_OF_CH4 });
registerWarp('ch-int3', { label: 'The Night Before: home in Ottawa, early summer (end of Chapter 4)',
  build: i3([], { x: 133, y: 72, dir: 'up' }) });
registerWarp('i3-fridge', { label: 'The Night Before: the fridge (the synergy move is forged)',
  build: i3([], { x: 9, y: 4, dir: 'up', map: 'house' }) });
registerWarp('i3-ace', { label: 'The Night Before: the departure board and Tower Ace',
  build: (ctx) => {
    const s = i3(['i3:home'], { x: 145, y: 77, dir: 'left' })(ctx);
    return { ...s, story: { ...s.story, flags: { ...s.story.flags, synergy_key: 'pacific>atlantic>med' } } };
  } });
registerWarp('ch-ch5', { label: 'Chapter 5 start: Tower Ace at the Ottawa Air Terminal, two seats in section 112 (end of Phase 3c)',
  build: (ctx) => {
    const s = storySave(ctx, { chapter: 'ch5', flags: [], x: 145, y: 77, dir: 'left', visited: VISITED.ch5, extra: END_OF_CH4 });
    return { ...s, story: { ...s.story, flags: { ...s.story.flags, ...WARP_FLAGS.ch5 } } };
  } });

// ── Chapter 5 · New York ──
export const CH5_FLAGS = ['c5:fly', 'c5:ace40', 'c5:slice', 'c5:subway', 'c5:cart', 'c5:doors', 'c5:tipoff', 'c5:quarter', 'c5:lockdown',
  'c5:ushers_met', 'c5:ushers_tried', 'c5:ushers', 'c5:tunnels_seen', 'c5:tunnels', 'c5:catwalk', 'c5:booth_met', 'c5:booth_tried', 'c5:booth',
  'c5:court', 'c5:standby_met', 'c5:standby', 'c5:quiet', 'c5:eleven', 'c5:gamepoint', 'c5:fate', 'c5:wake'];
// XP a played save holds at that beat (the Night Before ends on ~6100)
const C5_XP = { 'c5:cart': 6250, 'c5:ushers': 6610, 'c5:booth': 7030, 'c5:standby': 7630 };
const c5Xp = (last) => {
  const k = CH5_FLAGS.indexOf(last);
  let out = END_OF_CH4.xp;
  for (const [flag, xp] of Object.entries(C5_XP)) if (CH5_FLAGS.indexOf(flag) <= k) out = Math.max(out, xp);
  return out;
};
const c5 = (last, at, { flags = {}, extra = {} } = {}) => (ctx) => {
  const s = storySave(ctx, { chapter: 'ch5', flags: [], ...at, visited: VISITED.ch5, extra: { ...END_OF_CH4, xp: c5Xp(last) } });
  const k = CH5_FLAGS.indexOf(last);
  return {
    ...s,
    story: { ...s.story, flags: { ...s.story.flags, ...WARP_FLAGS.ch5, ...on(upTo(CH5_FLAGS, last)), ...flags } },
    extraMagnets: k >= CH5_FLAGS.indexOf('c5:cart') ? ['new_york'] : [],
    respawn: k >= CH5_FLAGS.indexOf('c5:lockdown') ? { map: 'concourse', x: 3, y: 2, dir: 'up', town: 'newyork' }
      : { map: 'world', x: NY_SPOTS.slice.x, y: NY_SPOTS.slice.y + 1, dir: 'up', town: 'newyork' },
    ...extra,
  };
};
const R3 = TUNNEL_ROOMS[2].entry;
registerWarp('c5-subway', { label: 'Chapter 5: Manhattan, forty minutes to tip-off (the subway map)',
  build: c5('c5:ace40', { x: NY_SPOTS.subway.x, y: NY_SPOTS.subway.y + 1, dir: 'up' }) });
registerWarp('c5-tipoff', { label: 'Chapter 5: the Arena bowl, section 112 (tip-off, the first quarter)',
  build: c5('c5:doors', { ...ARENA_ENTRY, map: 'arena' }) });
registerWarp('c5-concourse', { label: 'Chapter 5: the concourse, the ushers at the staff door (with Ace)',
  build: c5('c5:lockdown', { x: 24, y: 4, dir: 'right', map: 'concourse' }) });
registerWarp('c5-tunnels', { label: 'Chapter 5: the service tunnels (24-second shot-clock rooms)',
  build: c5('c5:ushers', { ...TUNNEL_ENTRY, map: 'tunnels' }) });
registerWarp('c5-tunnels3', { label: 'Chapter 5: the service tunnels, the third shot-clock room (a reload mid-chain)',
  build: c5('c5:ushers', { ...R3, map: 'tunnels' }, { flags: { 'c5:tunnels_seen': true, 'c5:room': 2 } }) });
registerWarp('c5-catwalk', { label: 'Chapter 5: the catwalk over the court',
  build: c5('c5:tunnels', { ...CATWALK_ENTRY, map: 'catwalk' }) });
registerWarp('c5-finalcall', { label: 'Chapter 5: Lt. Final Call in the broadcast booth',
  build: c5('c5:catwalk', { x: 26, y: 4, dir: 'right', map: 'catwalk' }) });
registerWarp('c5-standby', { label: 'Chapter 5: centre court, Director Standby (two phases, the shot clock)',
  build: c5('c5:court', { ...COURT_IN, map: 'arena' }) });
registerWarp('c5-eleven', { label: 'Chapter 5: the empty arena, one game with Ace (first to eleven)',
  build: c5('c5:quiet', { x: 15, y: 17, dir: 'left', map: 'arena' }) });
registerWarp('c5-gamepoint', { label: 'Chapter 5: ten all, game point (the lights, the hourglass, RIVAL FATE)',
  build: c5('c5:eleven', { x: 16, y: 15, dir: 'up', map: 'arena' }, { flags: { 'c5:score': '10-10' } }) });
registerWarp('c5-clinic', { label: 'Chapter 5: the blackout, waking at the Ottawa clinic (the boot)',
  build: (ctx) => {
    const sp = ctx.world.clinicSpawn;
    return c5('c5:fate', { x: sp.x, y: sp.y, dir: sp.dir }, { flags: { 'c5:score': '10-10', 'c5:opener': 'flight' },
      extra: { injuryStage: 'boot', hp: 15, stamina: 40, battleMemory: { rival_fate: { opener: 'flight', openerLabel: 'BOOK FLIGHT' } } } })(ctx);
  } });

// ── The Chapter 6 frontier: home in the walking boot ──
WARP_FLAGS.ch6 = { ...WARP_FLAGS.ch5, ...on(CH5_FLAGS), 'c5:score': '10-10', 'c5:opener': 'flight' };
VISITED.ch6 = VISITED.ch5;
registerWarp('ch-ch6', { label: 'Chapter 6 frontier: the Ottawa clinic, the walking boot (end of Phase 4a)',
  build: (ctx) => {
    const sp = ctx.world.clinicSpawn;
    const s = storySave(ctx, { chapter: 'ch6', flags: [], x: sp.x, y: sp.y, dir: sp.dir, visited: VISITED.ch6, extra: { ...END_OF_CH4, xp: C5_XP['c5:standby'] } });
    return {
      ...s,
      story: { ...s.story, flags: { ...s.story.flags, ...WARP_FLAGS.ch6 } },
      extraMagnets: ['new_york'], injuryStage: 'boot', hp: 15, stamina: 40,
      battleMemory: { rival_fate: { opener: 'flight', openerLabel: 'BOOK FLIGHT' } },
      respawn: null,
    };
  } });

// ── Chapter 6: the comeback. One warp per week (in bed at dawn), per physio
// session (at the clinic), per dream (inside it: a reload restarts the dream
// from its first tile), Dr. Sami's test and the rebooking ──
const C6_DAYS = ['w0', 'w0b', 'w2', 'w4', 'w6', 'w7', 'w8', 'w10', 'w13', 'w14'];
/** The flags, learned moves and boot state a player holds at dawn on `day` (no jog unless `jog`). */
export function c6State(day, { jog = false } = {}) {
  const k = C6_DAYS.indexOf(day);
  const past = (id) => k > C6_DAYS.indexOf(id);
  const flags = { 'c6:start': true, 'c6:day': k, 'c6:eve': day === 'w13' };
  const learned = [];
  let dreams = 0;
  if (past('w0')) Object.assign(flags, { 'c6:home': true, 'c6:fridge0': true });
  if (past('w0b')) Object.assign(flags, { 'c6:board': true, 'trigger:c6_hoop': true });
  if (past('w2')) { Object.assign(flags, { 'c6:ace': true, 'c6:chess_set': true, 'c6:chess': true }); dreams |= 1; }
  if (past('w4')) { Object.assign(flags, { 'c6:lab': true, 'c6:tri': true }); dreams |= 2; learned.push('tight_bound'); }
  if (jog && past('w4')) flags['c6:jog'] = 'yes';
  if (past('w6')) { dreams |= 4; if (!jog) Object.assign(flags, { 'c6:jog': 'no', 'c6:physio1': true, 'c6:cap': 60 }); }
  if (past('w7')) Object.assign(flags, { 'c6:physio1': true, 'c6:cap': 60, ...(jog ? { 'c6:setback': true } : {}) });
  if (past('w6') && !jog) learned.push('heel_drop');
  if (past('w7') && jog) learned.push('heel_drop');
  if (past('w8')) { Object.assign(flags, { 'c6:physio2': true, 'c6:cap': 80 }); dreams |= 8; learned.push('patience'); }
  if (past('w10')) Object.assign(flags, { 'c6:physio3': true, 'c6:cap': 100, 'c6:boot_off': true, 'c6:photo': true });
  if (past('w13')) { dreams |= 16; learned.push('lucid'); }
  if (dreams) flags['c6:dreams'] = dreams;
  const booted = !past('w10');
  const steps = ['rehab_rest', ...(booted ? [] : ['rehab_physio'])];
  return { flags, learned, booted, steps };
}
function c6Save(ctx, day, { map = 'house', x = 2, y = 3, dir = 'down', jog = false, flags = {}, learned = [], booted = null } = {}) {
  const st = c6State(day, { jog });
  const boot = booted == null ? st.booted : booted;
  const s = storySave(ctx, { chapter: 'ch6', flags: [], x, y, dir, map, visited: VISITED.ch6, extra: { ...END_OF_CH4, xp: C5_XP['c5:standby'] + 400 } });
  return {
    ...s,
    story: { ...s.story, flags: { ...s.story.flags, ...WARP_FLAGS.ch6, ...st.flags, ...flags } },
    extraMagnets: ['new_york'], injuryStage: boot ? 'boot' : 'recovered', hp: 100,
    stamina: boot ? Math.max(40, Number({ ...st.flags, ...flags }['c6:cap']) || 40) : 100,
    learnedMoves: [...new Set([...st.learned, ...learned])],
    questSteps: { the_comeback: st.steps },
    battleMemory: { rival_fate: { opener: 'flight', openerLabel: 'BOOK FLIGHT' } },
    respawn: { map: 'house', x: 2, y: 3, dir: 'down', town: 'ottawa' },
  };
}
const WEEK_LABEL = { w0b: 'six days later (the board)', w2: 'Week 2 (Ace at the door)', w4: 'Week 4 (the Graph Lab)', w6: 'Week 6 (physio 1, the jogger)',
  w7: 'Week 7 (after the jog)', w8: 'Week 8 (physio 2)', w10: 'Week 10 (physio 3, the thaw)', w13: 'Week 13 (the night before)', w14: 'Week 14 (tulips, the test)' };
for (const day of Object.keys(WEEK_LABEL)) {
  registerWarp(`c6-${day}`, { label: `Chapter 6: ${WEEK_LABEL[day]}, at dawn`, build: (ctx) => c6Save(ctx, day, { jog: day === 'w7' }) });
}
const CLINIC = { map: 'world', x: 141, y: 81, dir: 'right' };
registerWarp('c6-physio1', { label: 'Chapter 6: physio 1, heel raises (Week 6, at the clinic)', build: (ctx) => c6Save(ctx, 'w6', CLINIC) });
registerWarp('c6-physio2', { label: 'Chapter 6: physio 2, the balance board (Week 8)', build: (ctx) => c6Save(ctx, 'w8', CLINIC) });
registerWarp('c6-physio3', { label: 'Chapter 6: physio 3, eccentric drops (Week 10)', build: (ctx) => c6Save(ctx, 'w10', CLINIC) });
const DREAM_WARPS = [
  ['c6-dream1', 'coxbay', 'w2', { 'c6:ace': true, 'c6:chess_set': true, 'c6:chess': true }, 'dream_coxbay', { x: 1, y: 7, dir: 'right' }, []],
  ['c6-dream2', 'hopewell', 'w4', { 'c6:lab': true, 'c6:tri': true }, 'dream_hopewell', { x: 7, y: 2, dir: 'down' }, ['tight_bound']],
  ['c6-dream3', 'amsterdam', 'w6', { 'c6:jog': 'no', 'c6:physio1': true, 'c6:cap': 60 }, 'dream_amsterdam', { x: 6, y: 2, dir: 'down' }, ['heel_drop']],
  ['c6-dream4', 'tangier', 'w8', { 'c6:physio2': true, 'c6:cap': 80 }, 'dream_tangier', { x: 8, y: 13, dir: 'up' }, ['patience']],
  ['c6-dream5', 'newyork', 'w13', {}, 'arena', { x: 20, y: 12, dir: 'left' }, []],
];
for (const [id, dream, day, flags, map, at, learned] of DREAM_WARPS) {
  registerWarp(id, { label: `Chapter 6: the ${dream} dream (inside it)`,
    build: (ctx) => c6Save(ctx, day, { map, ...at, learned, flags: { ...flags, 'c6:eve': true, 'c6:dreaming': dream } }) });
}
// the end of the Week 0 walk: on the doorstep, the door ahead (the arrival home, then the night)
registerWarp('c6-home', { label: 'Chapter 6: the doorstep at the end of the slow walk home (Week 0)', build: (ctx) => c6Save(ctx, 'w0', { map: 'world', x: 133, y: 71, dir: 'up' }) });
registerWarp('c6-test', { label: 'Chapter 6: Dr. Sami\'s return-to-travel test (Week 14, at the clinic)', build: (ctx) => c6Save(ctx, 'w14', CLINIC) });
registerWarp('c6-rebook', { label: 'Chapter 6: the rebooking (Week 14, cleared, at the terminal)',
  build: (ctx) => c6Save(ctx, 'w14', { map: 'world', x: 146, y: 78, dir: 'up', flags: { 'c6:w14': true, 'c6:sami': true }, learned: ['scar_tissue'] }) });

// ── The Chapter 7 frontier: Summer 2027 booked (end of Phase 4b) ──
const CH6_DONE = { ...c6State('w14').flags, 'c6:w14': true, 'c6:sami': true, 'c6:agent': true, 'c6:rebook': true, 'trip:2027': true };
WARP_FLAGS.ch7 = { ...WARP_FLAGS.ch6, ...CH6_DONE };
VISITED.ch7 = VISITED.ch6;
function ch7Base(ctx) {
  const st = c6State('w14');
  const s = storySave(ctx, { chapter: 'ch7', flags: [], x: 147, y: 78, dir: 'up', visited: VISITED.ch7, extra: { ...END_OF_CH4, xp: C5_XP['c5:standby'] + 900 } });
  return {
    ...s,
    story: { ...s.story, flags: { ...s.story.flags, ...WARP_FLAGS.ch7 } },
    extraMagnets: ['new_york'], injuryStage: 'recovered', hp: 100, stamina: 100,
    learnedMoves: [...st.learned, 'scar_tissue'],
    questSteps: { the_comeback: ['rehab_rest', 'rehab_physio', 'rebook_2027'] },
    completedQuests: ['the_comeback'],
    battleMemory: { rival_fate: { opener: 'flight', openerLabel: 'BOOK FLIGHT' } },
    respawn: { map: 'house', x: 2, y: 3, dir: 'down', town: 'ottawa' },
  };
}
registerWarp('ch-ch7', { label: 'Chapter 7 start: Summer 2027 booked, at the terminal (end of Phase 4b)', build: ch7Base });

// ── Chapter 7 · Continental '27 (Phase 5) ──
// The chapter's beats in order; a warp holds every flag up to its own, the
// magnets those beats earned, the towns they visited and roughly their XP.
export const CH7_FLAGS = ['c7:start', 'c7:platform', 'lens_cap_returned', 'c7:paris', 'c7:top', 'c7:gm', 'c7:milan', 'c7:roof', 'c7:ace_hi', 'c7:ace',
  'c7:como_in', 'c7:deck', 'c7:como', 'c7:spezia', 'c7:judge', 'c7:k1', 'c7:k2', 'c7:k3', 'c7:k4', 'c7:k5', 'c7:cinque', 'c7:alps', 'c7:jungfrau',
  'c7:ice1', 'c7:ice2', 'c7:summit', 'c7:hood', 'c7:fate', 'c7:down', 'c7:lucerne', 'c7:larache', 'c7:storm', 'c7:rabat_in', 'c7:story', 'c7:rabat'];
const C7_MAGNETS = { 'c7:gm': 'paris', 'c7:ace': 'milan', 'c7:como': 'lake_como', 'c7:cinque': 'la_spezia', 'c7:fate': 'interlaken', 'c7:lucerne': 'lucerne', 'c7:rabat': 'rabat' };
const C7_TOWNS = { 'c7:paris': 'paris', 'c7:milan': 'milan', 'c7:como_in': 'lake_como', 'c7:spezia': 'la_spezia', 'c7:alps': 'interlaken', 'c7:down': 'lucerne', 'c7:larache': 'larache', 'c7:rabat_in': 'rabat' };
const C7_XP = { 'c7:gm': 420 + 45, 'c7:ace': 520 + 45, 'c7:como': 45, 'c7:k1': 120, 'c7:k2': 120, 'c7:k3': 120, 'c7:k4': 120, 'c7:k5': 140 + 45, 'c7:fate': 900 + 45, 'c7:lucerne': 45, 'c7:rabat': 45 + 35 };
export function c7State(last) {
  const flags = last ? CH7_FLAGS.slice(0, CH7_FLAGS.indexOf(last) + 1) : [];
  return {
    flags,
    magnets: flags.map((k) => C7_MAGNETS[k]).filter(Boolean),
    towns: flags.map((k) => C7_TOWNS[k]).filter(Boolean),
    xp: flags.reduce((n, k) => n + (C7_XP[k] || 0), 0),
  };
}
function c7Save(ctx, last, { map = 'world', x, y, dir = 'down', flags = {}, extra = {} } = {}) {
  const base = ch7Base(ctx);
  const st = c7State(last);
  const m = ctx.maps?.[map] || ctx.world;
  const spot = nearestWalkable(m, x, y, 3);
  const fl = { ...base.story.flags, ...on(st.flags), ...flags };
  return {
    ...base,
    pos: { ...spot, dir, map },
    story: { ...base.story, flags: fl },
    collected: [...new Set([...(base.collected || []), ...st.magnets])],
    visitedTowns: [...new Set([...(base.visitedTowns || []), ...st.towns])],
    xp: (base.xp || 0) + st.xp,
    ...extra,
  };
}
const W7 = [
  ['c7-paris', 'Chapter 7: Paris, the rope gone (after the platform)', 'c7:paris', { x: 287, y: 51 }],
  ['c7-steps', 'Chapter 7: the foot of the Sacré-Cœur steps (five flights)', 'c7:paris', { map: 'sacrecoeur', x: 7, y: 35, dir: 'up' }],
  ['c7-gm', 'Chapter 7: the top of the steps, Le Grand Maître at sunset', 'c7:top', { map: 'sacrecoeur', x: 10, y: 6, dir: 'up' }],
  ['c7-milan', 'Chapter 7: Milan, the Duomo piazza', 'c7:milan', { x: 365, y: 83, dir: 'up' }],
  ['c7-roof', 'Chapter 7: the Duomo roof, the maze of spires', 'c7:milan', { map: 'duomo', x: 9, y: 15, dir: 'up' }],
  ['c7-ace', 'Chapter 7: Tower Ace under the Madonnina (the counter-pick)', 'c7:roof', { map: 'duomo', x: 9, y: 2, dir: 'up' }],
  ['c7-como', 'Chapter 7: Lake Como, the town pier (the slow ferry)', 'c7:como_in', { map: 'como', x: 14, y: 13, dir: 'up' }],
  ['c7-deck', 'Chapter 7: Lake Como, the top deck (three villas done)', 'c7:como_in', { map: 'como', x: 11, y: 7, dir: 'right', flags: { 'c7:ferry': 4 } }],
  ['c7-cinque', 'Chapter 7: the Cinque Terre, village one (the gelato stand)', 'c7:spezia', { map: 'cinque', x: 3, y: 8, dir: 'right' }],
  ['c7-mirage', 'Chapter 7: the Cinque Terre, village five (Atlas Mirage)', 'c7:k4', { map: 'cinque', x: 37, y: 7, dir: 'right' }],
  ['c7-alps', 'Chapter 7: Interlaken, the mountain guide (the cog railway)', 'c7:alps', { x: 326, y: 73 }],
  ['c7-ice1', 'Chapter 7: the Jungfraujoch station, the first ice field', 'c7:jungfrau', { map: 'jungfrau', x: 7, y: 25, dir: 'up' }],
  ['c7-ice2', 'Chapter 7: the snow corridor, the second ice field', 'c7:ice1', { map: 'jungfrau', x: 8, y: 14, dir: 'up' }],
  ['c7-fate', 'Chapter 7: the summit, RIVAL FATE Summer \'27 (three phases)', 'c7:summit', { map: 'jungfrau', x: 8, y: 2, dir: 'up' }],
  ['c7-lucerne', 'Chapter 7: Lucerne, the Chapel Bridge', 'c7:down', { x: 330, y: 50, dir: 'up' }],
  ['c7-larache', 'Chapter 7: Larache, the road south (the sandstorm is gone)', 'c7:larache', { x: 253, y: 184, dir: 'down' }],
  ['c7-rabat', 'Chapter 7: Rabat, the Storyteller and the Hassan Tower', 'c7:rabat_in', { x: 256, y: 198, dir: 'up' }],
];
// one step below the summit: the silent plateau, Fate not yet seen
W7.push(['c7-summit', 'Chapter 7: one step below the summit (the silent plateau, before Fate is seen)', 'c7:ice2', { map: 'jungfrau', x: 8, y: 4, dir: 'up' }]);
for (const [id, label, last, at] of W7) {
  const { flags = {}, ...pos } = at;
  registerWarp(id, { label, build: (ctx) => c7Save(ctx, last, { ...pos, flags }) });
}

// ── The Epilogue and free roam (Phase 5) ──
export const EP_FLAGS = ['ep:start', 'ep:bench', 'ep:credits', 'ep:fridge', 'ep:door', 'ep:knock', 'ep:ball', 'ep:done'];
function epSave(ctx, last, { map = 'world', x, y, dir = 'down', chapter = 'epilogue' } = {}) {
  const s = c7Save(ctx, 'c7:rabat', { map, x, y, dir });
  const flags = last ? EP_FLAGS.slice(0, EP_FLAGS.indexOf(last) + 1) : [];
  const done = chapter === 'postgame';
  const p = prior(chapter);
  const photos = [{ id: 'p_rabat', spotId: 'photo_rabat', title: 'Hassan Tower', city: 'RABAT', zone: 'RABAT', caption: 'Hassan Tower, Rabat - shot on the Sony A7III.', at: 1, thumb: null }];
  return {
    ...s,
    story: { ...s.story, chapter, completed: p.completed, flags: { ...s.story.flags, ...on(flags) } },
    extraMagnets: [...new Set(['new_york', ...(flags.includes('ep:knock') ? ['ottawa'] : [])])],
    abilities: done ? [...new Set([...(s.abilities || []), ...ABILITIES.map((a) => a.id)])] : s.abilities,
    photos: s.photos || photos,
    respawn: { map: 'house', x: 2, y: 3, dir: 'down', town: 'ottawa' },
  };
}
registerWarp('ch-epilogue', { label: 'Epilogue: the bench at the Hassan Tower (right after the Rabat photo)', build: (ctx) => epSave(ctx, null, { x: 260, y: 195, dir: 'right' }) });
registerWarp('ep-bench', { label: 'Epilogue: the bench (Prof. Atlas, the yellowed pass)', build: (ctx) => epSave(ctx, 'ep:start', { x: 260, y: 195, dir: 'right' }) });
registerWarp('ep-credits', { label: 'Epilogue: the credits over the postcards', build: (ctx) => epSave(ctx, 'ep:bench', { x: 260, y: 195, dir: 'right' }) });
registerWarp('ep-home', { label: 'Epilogue: home in Ottawa, the full fridge', build: (ctx) => epSave(ctx, 'ep:credits', { map: 'house', x: 5, y: 6, dir: 'up' }) });
registerWarp('ep-knock', { label: 'Epilogue: the knock (the handmade OTTAWA magnet)', build: (ctx) => epSave(ctx, 'ep:fridge', { map: 'house', x: 10, y: 3, dir: 'up' }) });
registerWarp('ep-driveway', { label: 'Epilogue: the driveway, the last shot', build: (ctx) => epSave(ctx, 'ep:knock', { x: 132, y: 72, dir: 'left' }) });
registerWarp('ch-postgame', { label: 'Free roam after the final card: home in Ottawa, the whole world open', build: (ctx) => epSave(ctx, 'ep:done', { x: 133, y: 72, dir: 'down', chapter: 'postgame' }) });
