// ═══════════════════════════════════════════════
// REGION — PACIFIC COAST (Vancouver · Nanaimo · Tofino · Victoria)
// Town code is the original, in town-local coordinates.
// ═══════════════════════════════════════════════

import { G, O } from '../../tiles.js';

// Cox Bay: the rocks just south of the bonfire ("down the beach, by the
// rocks"), and the small sea cave in them. Nothing in the main story
// uses it; the curiosity layer's lamp and the rock that opens live in
// js/story/curio/canada.js (world tiles).
export const COX_CAVE = {
  rock: { x0: 2, y0: 88, x1: 5, y1: 92 },
  floor: [[3, 90], [4, 90], [3, 91], [4, 91], [4, 92]],
  mouth: { x: 4, y: 92 },
  lamp: { x: 3, y: 89 },   // an old lamp on a shelf of rock (faced from 3,90)
  door: { x: 4, y: 89 },   // the back wall that was never rock (faced from 4,90; walkable once open)
  nook: { x: 4, y: 88 },   // the dry ledge behind it, the suitcase on it (faced from 4,89)
  apron: [[3, 93], [4, 93], [5, 93]],
  // the dark under the rock (a story area): the chamber and the passage
  inside: { x0: 3, y0: 88, x1: 4, y1: 91 },
};

export const region = {
  id: 'pacific',
  name: 'PACIFIC COAST',
  look: { palette: 'rainforest', weather: 'drizzle', time: 'day', tint: 'rgba(60,110,120,0.06)' },
  gate: 'surf',
  towns: [
    {
      id: 'vancouver', rect: [23, 13, 37, 33], T: [24, 23],
      build(h) {
        const { clearArea, plaza, building, lamps, obj, rect, setO, groundRect } = h;
        // — VANCOUVER — glass towers, Gastown, Stanley Park seawall, Granville Island
        clearArea(24, 14, 36, 32, G.GRASS_DARK);
        plaza(27, 20, 33, 28);
        building(28, 15, 3, 4, 'glass', { variant: 0, info: 'Glass towers, cloud caught on the mountains behind them.' });
        building(32, 15, 3, 4, 'glass', { variant: 1 });
        building(34, 20, 2, 3, 'glass', { variant: 2 });
        building(25, 25, 2, 3, 'brick', { variant: 2, name: 'Gastown', info: 'Gastown. The steam clock whistles every quarter hour.' });
        building(33, 29, 3, 2, 'na', { variant: 1, name: 'Granville Market', info: 'Granville Island market. The crew tried a sample at every stall.' });
        // Stanley Park: an old-growth grove wrapped by the seawall promenade
        rect(25, 15, 26, 19, (x, y) => setO(x, y, O.PINE));
        groundRect(24, 14, 24, 24, G.COBBLE);
        groundRect(24, 14, 27, 14, G.COBBLE);
        lamps([27, 19], [33, 19], [27, 27]);
        obj(30, 28, O.BENCH);
        // YVR Carousel 2, set up on the plaza for the Chapter 1 arrival
        for (let x = 28; x <= 30; x++) obj(x, 20, O.CAROUSEL ?? O.CRATE);
      },
      signs: [
        { x: 35, y: 27, title: 'VANCOUVER', text: 'VANCOUVER, B.C.\nStanley Park seawall ◀ · Gastown · Granville Island ▼' },
        { x: 25, y: 21, title: 'STANLEY PARK SEAWALL', text: 'STANLEY PARK SEAWALL.\nOne loop. Bikes keep right. Herons keep wherever they like.' },
      ],
      npcs: [
        { id: 'cyclist', x: 26, y: 22, dir: 'right', sprite: 'cyclist', name: 'CYCLIST', lines: [
          'Just did the seawall loop. Nine kilometres, one heron, zero rain. A record.',
          'Your crew crossed the Capilano bridge too, right? It moves more than they tell you.',
          'Granville Island\'s two blocks down. Go hungry.',
        ] },
      ],
      stickers: [{ id: 'vancouver', x: 30, y: 23, area: 'Pacific Coast', clue: 'Far west, on the mainland across the strait.' }],
      fly: { id: 'vancouver', name: 'Vancouver', group: 'CANADA', x: 30, y: 25 },
      zone: ['VANCOUVER', 'BRITISH COLUMBIA', 23, 13, 36, 33, 'CANADA'],
      rest: { x: 30, y: 28, kind: 'bench', name: 'GRANVILLE BENCH' },
    },
    {
      id: 'nanaimo', rect: [7, 15, 21, 29], T: [19, 22],
      build(h) {
        const { clearArea, plaza, building, lamps, obj } = h;
        // — NANAIMO — ferry harbour, bakery, waterfront
        clearArea(10, 18, 18, 27, G.GRASS_DARK);
        plaza(12, 21, 17, 25);
        building(10, 18, 3, 3, 'na', { variant: 2, name: 'Nanaimo Bakery', action: 'bakery', questId: 'pacific_crew', flag: 'rate_nanaimo', info: 'A tray of Nanaimo bars. Score sheet so far: 9, 8, 10, and a long argument.' });
        building(14, 18, 3, 2, 'terminal', { name: 'Departure Bay Ferry', info: 'Departure Bay ferry terminal. The bridge east to Vancouver is quicker on foot.' });
        building(10, 24, 2, 2, 'na', { variant: 0 });
        lamps([12, 21], [17, 25]);
        obj(19, 26, O.BOAT); obj(20, 20, O.BOAT);
        obj(16, 21, O.BENCH);
      },
      signs: [{ x: 18, y: 22, title: 'NANAIMO', text: 'NANAIMO — FERRY LANDING.\nThree layers, no baking. Bridge to Vancouver ▶' }],
      stickers: [{ id: 'nanaimo', x: 14, y: 23, area: 'Vancouver Island', clue: 'North of the island, where the ferry lands.' }],
      fly: { id: 'nanaimo', name: 'Nanaimo', group: 'CANADA', x: 15, y: 24 },
      zone: ['NANAIMO', 'VANCOUVER ISLAND', 8, 16, 19, 28, 'CANADA'],
      rest: { x: 16, y: 21, kind: 'bench', name: 'DEPARTURE BAY BENCH' },
    },
    {
      id: 'tofino', rect: [1, 31, 12, 48], T: [3, 40],
      build(h) {
        const { clearArea, plaza, building, obj, groundRect, setG } = h;
        // — TOFINO (surf beach) — the wide sands of Cox Bay
        clearArea(3, 33, 10, 47);
        groundRect(3, 34, 7, 46, G.SAND);
        plaza(5, 37, 8, 41, G.SAND);
        building(7, 34, 3, 2, 'surfshack', { name: 'Tofino Surf Shack', action: 'surfshack', info: 'Surf shack. Boards for rent, wetsuits on the rack. The crew left the rack alone.' });
        obj(4, 35, O.SURFBOARD); obj(4, 41, O.SURFBOARD); obj(9, 42, O.SURFBOARD); obj(7, 44, O.UMBRELLA);
        // Cox Bay bonfire on the beach, just south of the surfer
        obj(5, 45, O.BONFIRE);
        obj(9, 38, O.BENCH);
        // Dry driftwood stacked for the bonfire, and the sandbar off Cox Bay
        obj(3, 47, O.DRIFTWOOD ?? O.CRATE);
        for (let y = 39; y <= 41; y++) { setG(0, y, G.SAND); setG(1, y, G.SAND); setG(2, y, G.WATER); }
      },
      signs: [
        { x: 9, y: 37, title: 'TOFINO', text: 'TOFINO — COX BAY.\nWater: eleven degrees. Surf: yes.' },
        { x: 4, y: 39, title: 'LOCALS ONLY', text: 'LOCALS ONLY. (Hand-painted on driftwood.)' },
      ],
      npcs: [
        { id: 'surfer', x: 5, y: 42, dir: 'down', sprite: 'surfer', name: 'SURFER', questId: 'pacific_crew', flag: 'tofino_plunge', lines: [
          'Clean swell today. Still eleven degrees.',
          'Still can\'t believe your crew went in without wetsuits.',
          'Fire\'s going south of here. Bring the camera.',
        ] },
      ],
      duelists: [{ id: 'tide_warden', x: 7, y: 41, dir: 'left', sprite: 'duelist_tide', name: 'TIDE WARDEN', title: 'COX BAY SWELL', arc: 'pacific', role: 'boss' }],
      photos: [{ id: 'photo_tofino', x: 4, y: 45, dir: 'right', city: 'TOFINO', subject: 'the Cox Bay bonfire', questId: 'a7iii_roll' }],
      stickers: [{ id: 'tofino', x: 6, y: 38, area: 'Vancouver Island', clue: 'Surf beach on the island\'s wild west coast.' }],
      fly: { id: 'tofino', name: 'Tofino', group: 'CANADA', x: 8, y: 39 },
      zone: ['TOFINO', 'VANCOUVER ISLAND', 2, 33, 11, 47, 'CANADA'],
      rest: { x: 9, y: 38, kind: 'bench', name: 'SURF SHACK BENCH' },
    },
    {
      id: 'victoria', rect: [6, 52, 25, 67], T: [19, 63],
      build(h) {
        const { clearArea, plaza, building, lamps, obj, rect, setG } = h;
        // — VICTORIA (harbour, no sticker) — Inner Harbour, Legislature, Fisherman's Wharf
        clearArea(9, 54, 18, 64, G.GRASS_DARK);
        plaza(11, 57, 17, 62);
        building(10, 54, 4, 2, 'legislature', { name: 'BC Legislature', info: 'The Legislature. At dusk its outline lights up, bulb by bulb, over the harbour.' });
        building(15, 54, 2, 2, 'na', { variant: 2, name: "Fisherman's Wharf", info: 'Fisherman\'s Wharf: floating homes, fish & chips, and a harbour seal working the dock.' });
        lamps([11, 57], [17, 57]);
        rect(18, 60, 20, 60, (x, y) => setG(x, y, G.PIER));   // the wharf
        obj(22, 59, O.WHALE); obj(23, 62, O.WHALE); obj(21, 64, O.WHALE); // orca pod
        obj(20, 62, O.BOAT);
        obj(12, 62, O.BENCH);
      },
      signs: [{ x: 11, y: 56, title: 'VICTORIA', text: 'VICTORIA — INNER HARBOUR.\nOrcas pass east of the wharf. Bring patience.' }],
      npcs: [
        { id: 'captain_v', x: 17, y: 60, dir: 'right', sprite: 'captain', name: 'HARBOUR CAPTAIN', questId: 'pacific_crew', flag: 'spot_orcas', lines: [
          'Quiet morning on the Inner Harbour.',
          'Keep an eye east of the wharf. The orca pod came through at dawn.',
          'Fish and chips at the wharf before the light drops.',
        ] },
      ],
      fly: { id: 'victoria', name: 'Victoria', group: 'CANADA', x: 13, y: 59 },
      zone: ['VICTORIA', 'VANCOUVER ISLAND', 7, 53, 24, 66, 'CANADA'],
      rest: { x: 12, y: 62, kind: 'bench', name: 'INNER HARBOUR BENCH' },
    },
  ],
  // the Cox Bay rocks and their sea cave (COX_CAVE)
  extras(c) {
    const { setG, setO } = c;
    const r = COX_CAVE.rock;
    for (let y = r.y0; y <= r.y1; y++) for (let x = r.x0; x <= r.x1; x++) { setG(x, y, y === r.y1 ? G.CLIFF : G.MOUNTAIN); setO(x, y, O.NONE); }
    for (const [x, y] of COX_CAVE.floor) setG(x, y, G.CAVE);
    for (const [x, y] of COX_CAVE.apron) { setG(x, y, G.SAND); setO(x, y, O.NONE); }
  },
  routes: [
    { id: 'route_2', num: 2, name: 'ISLAND HIGHWAY', from: 'nanaimo', to: 'victoria', points: [[31, 48], [30, 80], [31, 119]],
      signs: [{ x: 32, y: 78, title: 'ISLAND HWY', text: 'ISLAND HIGHWAY — ▲ NANAIMO · VICTORIA ▼\nTofino & Cox Bay ◀' }] },
    { id: 'route_3', num: 3, name: 'PACIFIC RIM HWY', from: 'tofino', to: 'route_2', points: [[13, 80], [29, 80]],
      signs: [{ x: 17, y: 79, title: 'CATHEDRAL GROVE', text: 'CATHEDRAL GROVE.\nOld-growth cedars, eight hundred years in. Speak quietly.' }],
      // Cathedral Grove: old-growth cedars crowd both shoulders of the road
      extras(c) {
        const OPEN_G = new Set([G.GRASS, G.GRASS_DARK, G.FLOWERS, G.TALL]);
        for (let x = 15; x <= 27; x++) for (const y of [77, 78, 82, 83]) {
          if (c.inB(x, y) && OPEN_G.has(c.getG(x, y)) && !c.getO(x, y) && (x + y) % 2 === 0) c.setO(x, y, O.CEDAR ?? O.PINE);
        }
      } },
    { id: 'route_4', num: 4, name: 'GEORGIA STRAIT BRIDGE', from: 'nanaimo', to: 'vancouver', points: [[36, 45], [51, 46]] },
  ],
};
