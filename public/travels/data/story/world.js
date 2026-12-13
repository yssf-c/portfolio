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
  shelfText: 'Graph theory, a dog-eared Lonely Planet, and three chess books that all open to the Sicilian.',
  couch: 'COUCH',
  couchText: 'The couch where every trip gets planned. There is a dent exactly Youssef-shaped.',
  counter: 'KITCHEN COUNTER',
  counterText: 'A jar of maple taffy and a kettle that has seen things.',
  table: 'TABLE',
  tableText: 'The kitchen table. The travel chess set lives here between trips.',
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
  prompt: (name) => `${name}\nRest here? You'll heal fully, and this becomes the place you wake up if a battle goes badly.`,
  confirm: 'REST',
  cancel: 'NOT NOW',
  rested: (name) => `Rested at ${name}. HP and stamina fully restored.`,
  respawnSet: 'Respawn point saved.',
  carryOn: 'PACK CARRY-ON',
  bed: 'You flop onto your own bed. Nothing beats it.',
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
    newyork: 'NEW YORK — The road south is closed for now. (Opens in Chapter 5.)',
    maritimes: 'The road east is still closed. The crew is loading the car — it opens with Chapter 2.',
    default: 'This region is not open yet. The story will get you there.',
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
  needAbility: 'You have not learned Fly yet.',
  notVisited: (name) => `${name}: you have to walk into a town before you can fly there.`,
  noneVisited: 'Walk into a town first, then you can fly back to it.',
  locked: 'Not visited yet',
};

export const TRAVELLER_TEXT = {
  spotted: '!',
  beaten: (name) => `${name} waves you past.`,
};

export const ITEM_TEXT = {
  found: (item) => `Found ${item}!`,
  dowseHum: 'Your passport hums. Something is hidden nearby.',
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
  magnet: (city, move) => `The ${city} magnet! It teaches ${move}. Pack it from the fridge.`,
  learned: (move) => `New move learned: ${move}!`,
  flight: (town) => `FLYING TO ${town}…`,
  minigameMissing: 'That one isn\'t ready yet — waved through for now.',
  respawnSet: 'Rest stop updated.',
  noClickWalk: 'The pull scrambles every step in here: walk it one tile at a time.',
  drive: (town) => `DRIVING TO ${town}…`,
  // Phase 6 (new): Prof. Atlas between story beats; his pre-story welcome counts 22 stickers and names keys
  // Phase 6 (new): the story's magnet card (the pre-story card said STICKER / STICKERDEX)
  magnetCard: (city) => `YOUSSEF got the ${String(city).toUpperCase()} MAGNET! It goes on the fridge door.`,
  atlasIdle: ['Ah, YOUSSEF! The map, the fridge, your next stop: it is all in your journal. Off you go!'],
};

export const WARP_TEXT = {
  banner: (label) => `DEBUG WARP: ${label}. Progress here is not saved unless you keep it.`,
  keep: 'KEEP THIS SAVE',
  kept: 'Warp save kept. It is now your real save.',
  unknown: (id) => `Unknown warp "${id}".`,
};
