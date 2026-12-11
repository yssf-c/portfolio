// ═══════════════════════════════════════════════
// PASSPORT STAMPS — the eight Keepers (bible:
// "The eight stamps"). A stamp is earned by
// beating its Keeper (`keeperId`, a battle spec id
// in config.duelists or data/foes.js) wherever that
// battle happens, and grants `ability`.
// `built: false` Keepers do not exist in the world
// yet; a later phase adds them.
// ═══════════════════════════════════════════════

export const STAMPS = [
  { n: 1, id: 'bar_judge', name: 'CUSTARD STAMP', keeper: 'The Bar Judge', keeperId: 'bar_judge', town: 'Nanaimo', type: 'SOUL',
    puzzle: 'Rank three bakeries from clue cards', ability: 'second_stomach', chapter: 'ch1', built: false, color: '#e8c070' },
  { n: 2, id: 'tide_warden', name: 'SWELL STAMP', keeper: 'Tide Warden', keeperId: 'tide_warden', town: 'Tofino', type: 'WAVE',
    puzzle: "The Locals' three tests", ability: 'surf', chapter: 'ch1', built: true, color: '#4cb8e4' },
  { n: 3, id: 'magnetist', name: 'POLARITY STAMP', keeper: 'The Magnetist', keeperId: 'magnetist', town: 'Moncton', type: 'GEAR',
    puzzle: 'Magnetic Hill reverses your controls', ability: 'dowse', chapter: 'ch2', built: false, color: '#c45c3a' },
  { n: 4, id: 'gale_captain', name: 'ATLANTIC STAMP', keeper: 'Gale Captain', keeperId: 'gale_captain', town: 'Halifax', type: 'WAVE',
    puzzle: 'Expose the false light through fog', ability: 'ferry_pass', chapter: 'ch2', built: true, color: '#4a7ad8' },
  { n: 5, id: 'canal_racer', name: 'CANAL STAMP', keeper: 'Canal Racer', keeperId: 'canal_racer', town: 'Amsterdam', type: 'SPEED',
    puzzle: 'Cross every bridge exactly once', ability: 'bicycle', chapter: 'ch3', built: true, color: '#f07818' },
  { n: 6, id: 'el_arquitecto', name: 'MAGIC SQUARE STAMP', keeper: 'El Arquitecto', keeperId: 'el_arquitecto', town: 'Barcelona', type: 'GRAPH',
    puzzle: 'Complete the magic square of 33', ability: 'triangulate', chapter: 'ch4', built: false, color: '#e6a26c' },
  { n: 7, id: 'gorge_guardian', name: 'GORGE STAMP', keeper: 'Gorge Guardian', keeperId: 'gorge_guardian', town: 'Málaga', type: 'GRIT',
    puzzle: 'Planks, gusts, clip in', ability: 'clip_in', chapter: 'ch4', built: true, color: '#c0603a' },
  { n: 8, id: 'atlas_mirage', name: 'STRAIT STAMP', keeper: 'Atlas Mirage', keeperId: 'atlas_mirage', town: 'Tangier', type: 'MIXED',
    puzzle: 'The looping Kasbah at dusk', ability: null, chapter: 'ch4', built: true, color: '#3a2a8a',
    note: 'A full passport, needed for the Grand Continental' },
];

export const STAMP_IDS = STAMPS.map((s) => s.id);
export const stampByKeeper = (keeperId) => STAMPS.find((s) => s.keeperId === keeperId) || null;
export const stampById = (id) => STAMPS.find((s) => s.id === id) || null;
