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
    puzzle: 'Rank three Nanaimo bakeries from clue cards', ability: 'second_stomach', chapter: 'ch1', built: true, color: '#e8c070' },
  { n: 2, id: 'tide_warden', name: 'SWELL STAMP', keeper: 'Tide Warden', keeperId: 'tide_warden', town: 'Tofino', type: 'WAVE',
    puzzle: 'Pass the Locals\' three Cox Bay tests', ability: 'surf', chapter: 'ch1', built: true, color: '#4cb8e4' },
  { n: 3, id: 'magnetist', name: 'POLARITY STAMP', keeper: 'The Magnetist', keeperId: 'magnetist', town: 'Moncton', type: 'GEAR',
    puzzle: 'Walk Magnetic Hill with your compass flipped', ability: 'dowse', chapter: 'ch2', built: true, color: '#c45c3a' },
  { n: 4, id: 'gale_captain', name: 'ATLANTIC STAMP', keeper: 'Gale Captain', keeperId: 'gale_captain', town: 'Halifax', type: 'WAVE',
    puzzle: 'Cut the false beacon out of Halifax fog', ability: 'ferry_pass', chapter: 'ch2', built: true, color: '#4a7ad8' },
  { n: 5, id: 'canal_racer', name: 'CANAL STAMP', keeper: 'Canal Racer', keeperId: 'canal_racer', town: 'Amsterdam', type: 'SPEED',
    puzzle: 'Cross every Jordaan bridge exactly once', ability: 'bicycle', chapter: 'ch3', built: true, color: '#f07818' },
  { n: 6, id: 'el_arquitecto', name: 'MAGIC SQUARE STAMP', keeper: 'El Arquitecto', keeperId: 'el_arquitecto', town: 'Barcelona', type: 'GRAPH',
    puzzle: 'Balance the basilica\'s magic square to 33', ability: 'triangulate', chapter: 'ch4', built: true, color: '#e6a26c' },
  { n: 7, id: 'gorge_guardian', name: 'GORGE STAMP', keeper: 'Gorge Guardian', keeperId: 'gorge_guardian', town: 'Málaga', type: 'GRIT',
    puzzle: 'Walk the gorge planks and clip in for gusts', ability: 'clip_in', chapter: 'ch4', built: true, color: '#c0603a' },
  { n: 8, id: 'atlas_mirage', name: 'STRAIT STAMP', keeper: 'Atlas Mirage', keeperId: 'atlas_mirage', town: 'Tangier', type: 'MIXED',
    puzzle: 'Follow the mint steam through the looping Kasbah', ability: null, chapter: 'ch4', built: true, color: '#3a2a8a',
    note: 'A full passport — clearance for the Grand Continental' },
];

export const STAMP_IDS = STAMPS.map((s) => s.id);
export const stampByKeeper = (keeperId) => STAMPS.find((s) => s.keeperId === keeperId) || null;
export const stampById = (id) => STAMPS.find((s) => s.id === id) || null;
