// ═══════════════════════════════════════════════
// STORY CHAPTERS — the fixed order of the
// campaign (build spec "Decisions that are final").
// This file is the chapter REGISTRY as data: titles,
// banners (+ `hud`, the short HUD title), regions, rewards. Each chapter's steps,
// dialogue and logic live in its own pair of files:
//   data/story/<id>.js  — every line of text
//   js/story/<id>.js    — the chapter module
// registered in js/story/index.js.
//
// `built: false` = not written yet. While the story
// sits on an unbuilt chapter the game runs in LEGACY
// MODE (js/game/story.js): the existing arc campaign
// guides the HUD and every region is open, so the
// game stays playable while later phases land.
//
// opens:    region ids (js/game/world/regions) this
//           chapter unseals when it starts
// grants:   abilities given when the chapter ENDS
// stamps:   stamp ids earned inside the chapter
// magnets:  magnet ids earned inside the chapter
// ═══════════════════════════════════════════════

export const CHAPTERS = [
  {
    id: 'prologue', kind: 'prologue', num: 0, title: '47 items', phase: 2, built: true,
    banner: { name: 'PROLOGUE: 47 ITEMS', sub: 'OTTAWA - HOME TOWN' }, hud: 'PROLOGUE · 47 ITEMS',
    region: 'ontario', mood: 'Cozy', minutes: 8,
    opens: ['ontario'], grants: ['flash'], stamps: [], magnets: [],
    outline: 'Wake at home, the fridge Stickerdex, three tutorial items, the passport and Travel Style, the lab battle, Tower Ace on the plaza, the DELAYED board.',
  },
  {
    id: 'ch1', kind: 'chapter', num: 1, title: 'The Pacific Crossing', phase: 2, built: true,
    banner: { name: 'CHAPTER 1: THE PACIFIC CROSSING (SUMMER 2024)', sub: 'VANCOUVER - BRITISH COLUMBIA' }, hud: 'CH 1 · THE PACIFIC CROSSING',
    region: 'pacific', mood: 'Mellow surf story', antagonist: 'The Locals', minutes: 15,
    opens: ['pacific', 'rockies'], grants: [], stamps: ['bar_judge', 'tide_warden'], magnets: ['vancouver', 'nanaimo', 'tofino'],
    outline: 'Lost surfboards, the seawall, the Bar Judge, Cathedral Grove, LOCALS ONLY, Tide Warden, the bonfire, Route 1 home.',
  },
  {
    id: 'int1', kind: 'interlude', num: null, title: 'Delayed', phase: 2, built: true,
    banner: { name: 'INTERLUDE: DELAYED', sub: 'OTTAWA - HOME TOWN' }, hud: 'INTERLUDE · DELAYED',
    region: 'ontario', mood: 'Uneasy', antagonist: 'Team Layover, on a screen', minutes: 5,
    opens: [], grants: ['min_cut', 'fly'], stamps: [], magnets: [],
    outline: 'The first magnets on the fridge, every flight DELAYED, red tape and Min-Cut, Fly from Atlas.',
  },
  {
    id: 'side_toronto', kind: 'side', num: null, title: 'The EdgeWalk dare', phase: 2, built: true, optional: true,
    banner: { name: 'SIDE QUEST: THE EDGEWALK DARE', sub: 'TORONTO - ONTARIO' }, hud: 'SIDE · THE EDGEWALK DARE',
    region: 'ontario', mood: 'Bravado', minutes: 6,
    opens: [], grants: [], stamps: [], magnets: [], after: 'prologue',
    outline: 'Kensington Market food crawl, the CN Tower ring against the wind, SKYLINE FOCUS.',
  },
  {
    id: 'ch2', kind: 'chapter', num: 2, title: 'The Atlantic Road', phase: 3, built: true,
    banner: { name: 'CHAPTER 2: THE ATLANTIC ROAD (AUTUMN 2024)', sub: 'MONTRÉAL - QUÉBEC' }, hud: 'CH 2 · THE ATLANTIC ROAD',
    region: 'maritimes', mood: 'Road-trip comedy into mystery', antagonist: 'The Wreckers', minutes: 18,
    opens: ['maritimes'], grants: [], stamps: ['magnetist', 'gale_captain'], magnets: ['montreal', 'quebec_city', 'moncton', 'halifax'],
    outline: 'Bagels over three bridges, the rampart gate, lying detour signs, Magnetic Hill, Hopewell tide cave, the false light, Gale Captain.',
  },
  {
    id: 'int2', kind: 'interlude', num: null, title: 'The empty fridge', phase: 3, built: true,
    banner: { name: 'INTERLUDE: THE EMPTY FRIDGE', sub: 'OTTAWA - HOME TOWN' }, hud: 'INTERLUDE · THE EMPTY FRIDGE',
    region: 'ontario', mood: 'Violated', antagonist: 'A calling card', minutes: 5,
    opens: [], grants: [], stamps: [], magnets: [],
    outline: 'Seven magnets gone, a goose feather, a calling card from C., the Amsterdam ticket.',
  },
  {
    id: 'ch3', kind: 'chapter', num: 3, title: 'The Riviera', phase: 3, built: true,
    banner: { name: 'CHAPTER 3: THE RIVIERA (SUMMER 2025)', sub: 'AMSTERDAM - NETHERLANDS' }, hud: 'CH 3 · THE RIVIERA',
    region: 'france', mood: 'Heist caper', antagonist: 'The Collector', minutes: 16,
    opens: ['benelux', 'france'], grants: [], stamps: ['canal_racer'], magnets: ['amsterdam', 'cannes', 'nice', 'monaco'],
    outline: 'Empty souvenir racks, the canal bridges, Ace under the Eiffel Tower, the photo brief, the stakeout, CONCIERGE-9, the vault, the Collector.',
  },
  {
    id: 'ch4', kind: 'chapter', num: 4, title: 'Iberia and the Strait', phase: 3, built: true,
    banner: { name: 'CHAPTER 4: IBERIA AND THE STRAIT (SUMMER 2025)', sub: 'BARCELONA - SPAIN' }, hud: 'CH 4 · IBERIA AND THE STRAIT',
    region: 'iberia', mood: 'Slow fable', antagonist: 'Atlas Mirage, a trickster', minutes: 18,
    opens: ['iberia', 'morocco'], grants: [], stamps: ['el_arquitecto', 'gorge_guardian', 'atlas_mirage'], magnets: ['barcelona', 'malaga', 'nerja', 'larache'],
    outline: 'The magic square, the Caminito, the Maro waterfall, the Kasbah gate at dusk, tea in Larache, the Caves of Hercules, Atlas Mirage.',
  },
  {
    id: 'int3', kind: 'interlude', num: null, title: 'The night before', phase: 3, built: true,
    banner: { name: 'INTERLUDE: THE NIGHT BEFORE', sub: 'OTTAWA - HOME TOWN' }, hud: 'INTERLUDE · THE NIGHT BEFORE',
    region: 'ontario', mood: 'Warm', minutes: 3,
    opens: [], grants: [], stamps: [], magnets: [],
    outline: 'Fifteen magnets, a full passport, the synergy move forged, two tickets to New York.',
  },
  {
    id: 'ch5', kind: 'chapter', num: 5, title: 'New York', phase: 4, built: true,
    banner: { name: 'CHAPTER 5: AT THE BUZZER (SUMMER 2026)', sub: 'NEW YORK - NIGHT' }, hud: 'CH 5 · AT THE BUZZER',
    region: 'newyork', mood: 'Sports thriller, then silence', antagonist: 'Director Standby, then Fate', minutes: 16,
    opens: ['newyork'], grants: [], stamps: [], magnets: ['new_york'],
    outline: 'Tourist hour, the subway graph, GROUND STOP, the arena, Lt. Final Call, the Director, the game to eleven, RIVAL FATE.',
  },
  {
    id: 'ch6', kind: 'chapter', num: 6, title: 'The comeback', phase: 4, built: true,
    banner: { name: 'CHAPTER 6: THE COMEBACK', sub: 'OTTAWA - LATE SUMMER' }, hud: 'CH 6 · THE COMEBACK',
    region: 'ontario', mood: 'Quiet by day, surreal by night', minutes: 18,
    opens: [], grants: [], stamps: [], magnets: [],
    outline: 'The boot, weeks 0–14, chess with Ace, the Graph Lab, physio, five dreams through the fridge, Dr. Sami, rebooking.',
  },
  {
    id: 'ch7', kind: 'chapter', num: 7, title: "Continental '27", phase: 5, built: true,
    banner: { name: "CHAPTER 7: CONTINENTAL '27 (SUMMER 2027)", sub: 'PARIS - FRANCE' }, hud: "CH 7 · CONTINENTAL '27",
    region: 'alps', mood: 'Victory lap with a still climax', antagonist: 'Fate', minutes: 28,
    opens: ['alps'], grants: [], stamps: [], magnets: ['paris', 'milan', 'lake_como', 'la_spezia', 'interlaken', 'lucerne', 'rabat'],
    outline: 'Paris, Milan, Lake Como, the Cinque Terre, Jungfraujoch and Fate, Lucerne, Rabat.',
  },
  {
    id: 'epilogue', kind: 'epilogue', num: null, title: 'Epilogue', phase: 5, built: true,
    banner: { name: 'EPILOGUE', sub: 'RABAT AT SUNSET, THEN HOME' }, hud: 'EPILOGUE',
    region: 'ontario', mood: 'Earned', minutes: 5,
    opens: [], grants: [], stamps: [], magnets: ['ottawa'],
    outline: 'The bench at the Hassan Tower, credits over postcards, the Ottawa magnet, the driveway shot.',
  },
  {
    id: 'postgame', kind: 'postgame', num: null, title: 'Postgame', phase: 6, built: false,
    banner: { name: 'POSTGAME', sub: 'THE WORLD IS STILL OPEN' },
    region: 'ontario', mood: 'Open', minutes: 0,
    opens: [], grants: [], stamps: [], magnets: [],
    outline: 'Rematches, Great Sights, mastery stars, achievements.',
  },
];

/** The main line, in order (side quests excluded). */
export const MAIN_LINE = CHAPTERS.filter((c) => c.kind !== 'side').map((c) => c.id);
