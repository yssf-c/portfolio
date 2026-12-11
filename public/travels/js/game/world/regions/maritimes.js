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
        building(93, 12, 5, 4, 'chateau', { name: 'Château Frontenac', info: 'Copper roofs over the old walled city. Bonjour!' });
        building(89, 16, 2, 3, 'stone', { variant: 0 });
        building(100, 16, 2, 2, 'stone', { variant: 1 });
        building(89, 21, 2, 2, 'stone', { variant: 1, name: 'Petit-Champlain', info: 'Rue du Petit-Champlain: the oldest shopping street in North America.' });
        building(99, 20, 2, 3, 'stone', { variant: 0 });
        // Old-city ramparts with a gate where the road comes in
        for (let x = 89; x <= 101; x++) if (x !== 94 && x !== 95 && x !== 96) setG(x, 26, G.WALL);
        lamps([91, 16], [98, 24], [92, 24]);
        h.obj(97, 24, O.BENCH);
        for (let y = 25; y <= 27; y++) setG(95, y, G.PATH); // the gate road
      },
      signs: [{ x: 96, y: 25, title: 'QUÉBEC', text: 'QUÉBEC CITY.\nThe old walled city on the St. Lawrence. Château Frontenac ▲' }],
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
        building(101, 50, 3, 3, 'na', { variant: 1, info: 'Aya\'s place — the kettle is always on for the crew.' });
        building(92, 56, 2, 2, 'na', { variant: 0 });
        building(95, 50, 3, 2, 'na', { variant: 2, name: 'Magnetic Hill', info: 'Magnetic Hill: park in neutral and your car rolls UPHILL. Physics is on holiday.' });
        lamps([94, 53], [103, 57]);
        obj(95, 57, O.BENCH);
      },
      signs: [{ x: 93, y: 58, title: 'MONCTON', text: 'MONCTON, N.B.\nHopewell Rocks: the highest tides on Earth ▼' }],
      npcs: [
        { id: 'aya', x: 100, y: 54, dir: 'down', sprite: 'friend', name: 'AYA', questId: 'maritime_road', flag: 'visit_aya', lines: [
          'YOUSSEF! You made it to Moncton — five friends, one car, and somehow everyone still talking!',
          'The kettle\'s on. Tide\'s going out — want to walk the ocean floor around the Hopewell Rocks? Just south of here.',
          'Drive safe to Halifax. And try not to wipe out on your first wave!',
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
      },
      zone: ['HOPEWELL ROCKS', 'BAY OF FUNDY', 91, 61, 106, 67, 'CANADA'],
    },
    {
      id: 'halifax', rect: [90, 67, 108, 82], T: [107, 76],
      build(h) {
        const { clearArea, plaza, building, lamps, obj, groundRect } = h;
        // — HALIFAX — Citadel Hill, Harbour Terminal, lighthouse, surf beach, Atlantic pier
        clearArea(92, 68, 107, 80);
        plaza(94, 71, 104, 76);
        building(97, 68, 3, 2, 'stone', { variant: 0, name: 'Citadel Hill', info: 'Halifax Citadel. The noon gun fires right on time.' });
        building(92, 71, 2, 2, 'na', { variant: 2 });
        building(101, 68, 2, 2, 'na', { variant: 0 });
        building(106, 74, 1, 3, 'lighthouse', { name: 'Lighthouse', action: 'lighthouse', questId: 'maritime_road', flag: 'halifax_surf', info: 'A red-and-white lighthouse keeps watch over the Atlantic.' });
        building(94, 77, 3, 2, 'terminal', { name: 'Harbour Terminal', info: 'HARBOUR TERMINAL — ferries to Europe. Talk to the captain on the pier.' });
        groundRect(96, 79, 106, 80, G.SAND);
        obj(100, 80, O.SURFBOARD); obj(103, 80, O.SURFBOARD); obj(98, 80, O.UMBRELLA);
        lamps([94, 71], [104, 76], [99, 76]);
        obj(96, 76, O.BENCH);
      },
      signs: [{ x: 93, y: 74, title: 'HALIFAX', text: 'HALIFAX, N.S.\nSurf beach ▼ · Lighthouse ▶ · Atlantic pier to Europe ▶' }],
      npcs: [
        { id: 'ferry', x: 106, y: 69, dir: 'down', sprite: 'captain', name: 'FERRY CAPTAIN', ferryIndex: 0, lines: [
          'Ahoy, traveller! The pier runs east across the Atlantic to Europe.',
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
      signs: [{ x: 197, y: 92, title: 'MARITIME ROAD', text: 'MARITIME ROAD — ◀ MONTRÉAL · MONCTON ▼\nFive friends, one car.' }] },
    { id: 'route_9', num: 9, name: 'NOVA SCOTIA TRAIL', from: 'moncton', to: 'halifax', points: [[211, 114], [212, 128], [211, 143]],
      signs: [{ x: 213, y: 118, title: 'NOVA SCOTIA', text: 'NOVA SCOTIA TRAIL — ▲ MONCTON · HALIFAX ▼\nHopewell Rocks ◀ at low tide.' }] },
  ],
};
