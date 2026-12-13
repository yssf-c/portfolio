// ═══════════════════════════════════════════════
// REGION — THE MARITIMES (Québec City · Moncton · Hopewell Rocks · Halifax)
// Town code is the original, in town-local coordinates.
// ═══════════════════════════════════════════════

import { G, O } from '../../tiles.js';

export const region = {
  id: 'maritimes',
  name: 'THE MARITIMES',
  look: { palette: 'maritime', weather: 'fog', time: 'day', tint: 'rgba(150,170,190,0.07)' },
  gate: 'surf',
  zones: [['THE MARITIMES', 'CANADA · EAST', 182, 0, 215, 207, 'CANADA']],
  towns: [
    {
      id: 'quebec_city', rect: [87, 10, 104, 28], T: [96, 19],
      build(h) {
        const { clearArea, plaza, building, lamps, setG } = h;
        // — QUÉBEC CITY — Château Frontenac inside the old walls
        clearArea(89, 12, 102, 26, G.GRASS);
        plaza(90, 16, 101, 24);
        building(93, 12, 5, 4, 'chateau', { name: 'Château Frontenac', info: 'Green copper roofs over the old walled city. The doorman nods like he remembers you.' });
        building(89, 16, 2, 3, 'stone', { variant: 0 });
        building(100, 16, 2, 2, 'stone', { variant: 1 });
        building(89, 21, 2, 2, 'stone', { variant: 1, name: 'Petit-Champlain', info: 'Rue du Petit-Champlain: narrow cobbles, shop bells, a bakery breathing warm air into the lane.' });
        building(99, 20, 2, 3, 'stone', { variant: 0 });
        // Old-city ramparts all the way round, one narrow gate where the road comes in
        for (let x = 88; x <= 102; x++) if (x !== 95) { setG(x, 26, G.WALL); h.obj(x, 26, O.NONE); }
        for (let x = 88; x <= 102; x++) { setG(x, 11, G.WALL); h.obj(x, 11, O.NONE); }
        for (let y = 11; y <= 26; y++) { setG(88, y, G.WALL); setG(102, y, G.WALL); h.obj(88, y, O.NONE); h.obj(102, y, O.NONE); }
        lamps([91, 16], [98, 24], [92, 24]);
        h.obj(97, 24, O.BENCH);
        // October maples inside the walls
        h.obj(90, 13, O.MAPLE); h.obj(100, 13, O.MAPLE); h.obj(89, 25, O.MAPLE); h.obj(101, 25, O.MAPLE);
        // Lower Town below the gate: three doors to knock on (Chapter 2)
        clearArea(89, 27, 101, 31, G.GRASS);
        for (let y = 25; y <= 28; y++) { setG(95, y, G.PATH); h.obj(95, y, O.NONE); } // the gate road
        building(90, 29, 2, 2, 'stone', { variant: 1, name: 'Rue Sous-le-Fort', knock: 1, info: 'A blue door in the Lower Town. Lace curtains, a cat on the sill.' });
        building(93, 29, 2, 2, 'stone', { variant: 0, name: 'Rue du Cul-de-Sac', knock: 2, info: 'A red door with a brass knocker shaped like a maple leaf.' });
        building(97, 29, 2, 2, 'stone', { variant: 1, name: 'Rue Champlain', knock: 3, info: 'A green door. Someone inside is practising the accordion.' });
        h.obj(89, 27, O.MAPLE); h.obj(100, 27, O.MAPLE); h.obj(92, 31, O.MAPLE);
      },
      signs: [
        { x: 96, y: 25, title: 'QUÉBEC', text: 'QUÉBEC CITY.\nStone walls over the St. Lawrence. Château Frontenac ▲' },
        { x: 96, y: 28, title: 'QUÉBEC CITY', text: 'QUÉBEC CITY — LOWER TOWN.\nSteep stairs, slippery cobbles. Take the funicular if you must.' },
      ],
      stickers: [{ id: 'quebec_city', x: 95, y: 19, area: 'Eastern Canada', clue: 'North across the river, behind old walls.' }],
      fly: { id: 'quebec_city', name: 'Québec City', group: 'CANADA', x: 95, y: 22 },
      zone: ['QUÉBEC CITY', 'QUÉBEC', 88, 11, 103, 27, 'CANADA'],
      rest: { x: 97, y: 24, kind: 'bench', name: 'TERRASSE DUFFERIN BENCH' },
    },
    {
      id: 'moncton', rect: [90, 48, 107, 60], T: [107, 55],
      build(h) {
        const { clearArea, plaza, building, lamps, obj } = h;
        // — MONCTON —
        clearArea(92, 50, 105, 59, G.GRASS);
        plaza(94, 53, 103, 57);
        building(92, 50, 2, 2, 'na', { variant: 3 });
        building(101, 50, 3, 3, 'na', { variant: 1, info: 'Aya\'s place. The kettle is always on, and there are always too many shoes by the door.' });
        building(92, 56, 2, 2, 'na', { variant: 0 });
        building(95, 50, 3, 2, 'na', { variant: 2, name: 'Magnetic Hill', door: 'magnetic_hill', info: 'Magnetic Hill: park in neutral and your car rolls UPHILL. Physics is on holiday.' });
        lamps([94, 53], [103, 57]);
        obj(95, 57, O.BENCH);
      },
      signs: [
        { x: 93, y: 58, title: 'MONCTON', text: 'MONCTON, N.B.\nHopewell Rocks ▼. Check the tide table first.' },
        { x: 98, y: 52, title: 'MAGNETIC HILL', text: 'MAGNETIC HILL.\nPut it in neutral. Watch which way is up.' },
      ],
      npcs: [
        { id: 'aya', x: 100, y: 54, dir: 'down', sprite: 'friend', name: 'AYA', questId: 'maritime_road', flag: 'visit_aya', lines: [
          'Youssef! Five friends, one car, and somehow everyone\'s still talking.',
          'Kettle\'s on, tide\'s out. Hopewell Rocks are just south. Walk the sea floor while it lasts.',
          'Drive safe to Halifax. First wave, you stay on the board. That\'s the rule.',
        ] },
      ],
      stickers: [{ id: 'moncton', x: 97, y: 55, area: 'The Maritimes', clue: 'East of Montreal, near the red-rock tides.' }],
      fly: { id: 'moncton', name: 'Moncton', group: 'CANADA', x: 97, y: 56 },
      zone: ['MONCTON', 'NEW BRUNSWICK', 91, 49, 106, 60, 'CANADA'],
      rest: { x: 95, y: 57, kind: 'bench', name: 'MAGNETIC HILL BENCH' },
    },
    {
      id: 'hopewell', rect: [90, 61, 107, 67], T: [103, 64],
      build(h) {
        // Hopewell flowerpot rocks standing in the Fundy lagoon
        h.obj(95, 64, O.SEASTACK); h.obj(98, 63, O.SEASTACK); h.obj(101, 65, O.SEASTACK); h.obj(99, 65, O.SEASTACK);
        // the stairs down the cliff to the seabed (Chapter 2's tide cave)
        h.building(90, 63, 2, 2, 'stairs', { name: 'Seabed Stairs', door: 'tide_cave', info: 'Wooden stairs down the red cliff to the ocean floor. Mind the tide.' });
      },
      signs: [{ x: 93, y: 67, title: 'BAY OF FUNDY', text: 'BAY OF FUNDY.\nHighest tides on Earth. The water comes back faster than you walk.' }],
      zone: ['HOPEWELL ROCKS', 'BAY OF FUNDY', 91, 61, 106, 67, 'CANADA'],
    },
    {
      id: 'halifax', rect: [90, 67, 108, 82], T: [107, 76],
      build(h) {
        const { clearArea, plaza, building, lamps, obj, groundRect } = h;
        // — HALIFAX — Citadel Hill, Harbour Terminal, lighthouse, surf beach, Atlantic pier
        clearArea(92, 68, 107, 80);
        plaza(94, 71, 104, 76);
        building(97, 68, 3, 2, 'stone', { variant: 0, name: 'Citadel Hill', info: 'Halifax Citadel. The noon gun fires at noon. Every gull in the harbour forgets this daily.' });
        building(92, 71, 2, 2, 'na', { variant: 2 });
        building(101, 68, 2, 2, 'na', { variant: 0 });
        building(106, 74, 1, 3, 'lighthouse', { name: 'Lighthouse', action: 'lighthouse', questId: 'maritime_road', flag: 'halifax_surf', info: 'A red-and-white lighthouse keeps watch over the Atlantic.' });
        building(94, 77, 3, 2, 'terminal', { name: 'Harbour Terminal', info: 'Harbour Terminal. Ferries east to Europe. The captain is out on the pier.' });
        groundRect(96, 79, 106, 80, G.SAND);
        obj(100, 80, O.SURFBOARD); obj(103, 80, O.SURFBOARD); obj(98, 80, O.UMBRELLA);
        lamps([94, 71], [104, 76], [99, 76]);
        obj(96, 76, O.BENCH);
        // a spit of bare rock off the beach, and the false lantern on it
        for (const x of [106, 107, 108, 109]) { h.setG(x, 79, G.SAND); h.obj(x, 79, O.NONE); }
        h.setG(109, 80, G.REDROCK);
        obj(109, 79, O.LANTERN);
      },
      signs: [
        { x: 93, y: 74, title: 'HALIFAX', text: 'HALIFAX, N.S.\nSurf beach ▼ · Lighthouse ▶ · Atlantic pier to Europe ▶' },
        { x: 101, y: 70, title: 'HALIFAX HARBOUR', text: 'HALIFAX HARBOUR.\nTwo lights in the fog. Only one is real.' },
      ],
      npcs: [
        { id: 'ferry', x: 106, y: 69, dir: 'down', sprite: 'captain', name: 'FERRY CAPTAIN', ferryIndex: 0, lines: [
          'Pier runs east to Lisbon. Keep your coat buttoned past the breakwater.',
        ] },
      ],
      duelists: [{ id: 'gale_captain', x: 105, y: 72, dir: 'up', sprite: 'duelist_gale', name: 'GALE CAPTAIN', title: 'FUNDY SQUALL', arc: 'atlantic', role: 'boss' }],
      stickers: [{ id: 'halifax', x: 99, y: 73, area: 'The Maritimes', clue: 'Atlantic harbour with a lighthouse.' }],
      fly: { id: 'halifax', name: 'Halifax', group: 'CANADA', x: 99, y: 75 },
      zone: ['HALIFAX', 'NOVA SCOTIA', 91, 68, 107, 81, 'CANADA'],
      rest: { x: 96, y: 76, kind: 'bench', name: 'HARBOURFRONT BENCH' },
    },
  ],
  routes: [
    { id: 'route_7', num: 7, name: 'CHEMIN DU ROY', from: 'montreal', to: 'quebec_city', points: [[177, 68], [184, 56], [191, 47]],
      signs: [{ x: 179, y: 62, title: 'ROUTE 138', text: 'CHEMIN DU ROY — ▼ MONTRÉAL · QUÉBEC CITY ▲\nCross the St. Lawrence bridge.' }] },
    { id: 'route_8', num: 8, name: 'MARITIME ROAD', from: 'montreal', to: 'moncton', points: [[183, 80], [195, 90], [205, 103]],
      signs: [{ x: 197, y: 92, title: 'MARITIME ROAD', text: 'MARITIME ROAD — ◀ MONTRÉAL · MONCTON ▼\nFive friends, one car, one aux cable.' }] },
    { id: 'route_9', num: 9, name: 'NOVA SCOTIA TRAIL', from: 'moncton', to: 'halifax', points: [[211, 114], [212, 128], [211, 143]],
      signs: [{ x: 213, y: 118, title: 'NOVA SCOTIA', text: 'NOVA SCOTIA TRAIL — ▲ MONCTON · HALIFAX ▼\nHopewell Rocks ◀ at low tide.' }] },
  ],
};
