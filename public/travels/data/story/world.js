// ═══════════════════════════════════════════════
// WORLD SYSTEMS TEXT — every player-facing line the
// Phase 1 systems show (rest stops, doors, gates, fly,
// travellers, hidden items, stamps, warps, legacy mode).
// Keyed by stable ids; edit freely, no code changes.
// ═══════════════════════════════════════════════

export const HOUSE_TEXT = {
  name: "YOUSSEF'S HOUSE",
  zone: "YOUSSEF'S HOUSE",
  fridge: 'THE FRIDGE',
  desk: 'DESK',
  bed: 'BED',
  shelf: 'BOOKSHELF',
  shelfText: 'Graph theory, a soft-spined travel guide, and three chess books that fall open at the Sicilian.',
  couch: 'COUCH',
  couchText: 'Where every trip gets planned. The left cushion has given up and become a seat-shaped dent.',
  counter: 'KITCHEN COUNTER',
  counterText: 'A jar of maple taffy and a kettle that has seen things.',
  table: 'TABLE',
  tableText: 'The kitchen table. One coffee ring, one travel chess set, both permanent.',
  enter: "Youssef's House",
  leave: 'Back out to the driveway.',
};

export const CNTOWER_TEXT = {
  name: 'CN TOWER · EDGEWALK',
  zone: 'CN TOWER · 356 M',
};

export const MAGNETIC_HILL_TEXT = {
  name: 'MAGNETIC HILL',
  zone: 'MAGNETIC HILL',
};

export const TIDE_CAVE_TEXT = {
  name: 'HOPEWELL SEABED',
  zone: 'THE OCEAN FLOOR',
};

// Chapter 3: the Monaco job, three rooms (js/game/maps/monaco.js)
export const MONACO_TEXT = {
  casino: { name: 'CASINO DE MONTE-CARLO', zone: 'THE CASINO FLOOR' },
  corridor: { name: 'STAFF CORRIDOR', zone: 'STAFF ONLY' },
  yacht: { name: 'THE COLLECTOR\'S YACHT', zone: 'PORT HERCULE' },
  felt: 'CARD TABLE',
  slots: 'SLOT MACHINE',
  vault: 'VAULT CASE',
};

export const REST_TEXT = {
  prompt: (name) => `${name}\nRest here? Full HP, and you'll wake up here if a bout goes sideways.`,
  confirm: 'REST',
  cancel: 'NOT NOW',
  rested: (name) => `Rested at ${name}. Full HP and fresh legs.`,
  respawnSet: 'Rest stop marked.',
  carryOn: 'PACK CARRY-ON',
  bed: 'Your own bed. No hotel on earth has ever beaten it.',
};

export const LOSS_TEXT = {
  woke: (place) => `You catch your breath at ${place}. Full HP. Nothing lost.`,
  easier: (name) => `${name} has beaten you three times. Want an easier attempt next time?`,
  easierYes: 'YES, EASIER',
  easierNo: 'KEEP IT HARD',
  easierOn: 'Next attempt will be easier.',
};

export const GATE_TEXT = {
  sealed: {
    newyork: 'NEW YORK — Border road\'s closed for now. Save it for a weekend trip.',
    maritimes: 'The road east is still closed. The crew hasn\'t finished loading the car.',
    default: 'That road isn\'t open yet. Plenty ahead on the current route.',
  },
  // ability gates use data/abilities.js `blocked` lines; these are the "used" lines
  used: {
    min_cut: 'MIN-CUT! Three snips and the red tape falls away.',
    clip_in: 'Clipped in. Up the rungs you go.',
    surf: 'Board out. Paddling across.',
    ferry_pass: 'The turnstile reads your ferry pass. Beep.',
  },
};

export const FLY_TEXT = {
  needAbility: 'You can\'t Fly yet. Prof. Atlas still has the map.',
  notVisited: (name) => `${name}: you have to walk into a town before you can fly there.`,
  noneVisited: 'Walk into a town first, then you can fly back to it.',
  locked: 'Not visited yet',
};

export const TRAVELLER_TEXT = {
  spotted: '!',
  beaten: (name) => `${name} waves you past.`,
};

export const ITEM_TEXT = {
  found: (item) => `Tucked into your pack: ${item}.`,
  dowseHum: 'Your passport hums in your pocket. Something is hidden nearby.',
  cacheLocked: (ability) => `Something glints behind here. You'd need ${ability} to reach it.`,
};

export const STAMP_TEXT = {
  earned: (name, ability) => `Stamped: ${name}!${ability ? ` New ability: ${ability}.` : ''}`,
};

export const TOWN_TEXT = {
  firstVisit: (name) => `${name} added to your FLY map.`,
};

export const LEGACY_TEXT = {
  banner: 'The story chapters are still being written. Explore freely!',
  adopted: 'The story begins! Your postcards, wildlife and titles came along. The rest starts fresh.',
};

// The story runtime (main.js createRuntime): magnets, stamps, moves
export const STORY_RUNTIME_TEXT = {
  trackerKicker: 'NEXT',
  trackerAria: (chapter, next) => `${chapter}. Next: ${next}. Open Quests`,
  magnet: (city, move) => `The ${city} magnet. It teaches ${move}; pack it from the fridge.`,
  learned: (move) => `New move learned: ${move}!`,
  flight: (town) => `FLYING TO ${town}…`,
  minigameMissing: 'That one isn\'t built yet. Waved through for now.',
  respawnSet: 'Rest stop updated.',
  noClickWalk: 'The pull scrambles every step in here: walk it one tile at a time.',
  drive: (town) => `DRIVING TO ${town}…`,
  // Phase 6 (new): Prof. Atlas between story beats; his pre-story welcome counts 22 stickers and names keys
  // Phase 6 (new): the story's magnet card (the pre-story card said STICKER / STICKERDEX)
  magnetCard: (city) => `The ${String(city).toUpperCase()} magnet. It goes on the fridge door.`,
  atlasIdle: ['The map, the fridge, your next stop: it\'s all in your journal. Off you go.'],
};

export const WARP_TEXT = {
  banner: (label) => `${label}. Progress here is not saved unless you keep it.`,
  keep: 'KEEP THIS SAVE',
  kept: 'Warp save kept. It is now your real save.',
  unknown: (id) => `Unknown warp "${id}".`,
};
