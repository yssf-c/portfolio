// ═══════════════════════════════════════════════
// REGION — FRANCE & MONACO (Paris · Cannes · Nice · Monaco)
// Town code is the original, in town-local coordinates. The Côte
// d'Azur was one block of code; its props are split town by town.
// ═══════════════════════════════════════════════

import { G, O } from '../../tiles.js';

export const region = {
  id: 'france',
  name: 'FRANCE',
  look: { palette: 'temperate', weather: 'clear', time: 'day', tint: null },
  gate: 'min_cut',
  zones: [['MEDITERRANEAN', 'EUROPE', 248, 88, 383, 155, 'EUROPE'], ['WESTERN EUROPE', 'EUROPE', 248, 0, 383, 87, 'EUROPE']],
  towns: [
    {
      id: 'paris', rect: [133, 15, 153, 33], T: [143, 25],
      build(h) {
        const { clearArea, plaza, building, lamps, obj } = h;
        // — PARIS — Eiffel Tower, Haussmann boulevards, boulangerie & café
        clearArea(135, 17, 151, 32, G.GRASS);
        plaza(136, 22, 151, 30);
        building(139, 17, 3, 5, 'eiffel', { name: 'Eiffel Tower', info: 'Ironwork, grass, and twenty people pinching the tip. Sacré-Cœur sunset: on the 2026 list.' });
        building(143, 17, 3, 3, 'haussmann', { variant: 0 });
        building(148, 17, 3, 3, 'haussmann', { variant: 1, name: 'Boulangerie', action: 'boulangerie', info: 'Fresh baguettes, warm croissants. Paris, Summer 2026.' });
        building(136, 26, 3, 3, 'haussmann', { variant: 2 });
        building(140, 28, 3, 2, 'haussmann', { variant: 1, info: 'Haussmann boulevards: cream stone, wrought-iron balconies, zinc roofs.' });
        building(149, 26, 3, 3, 'haussmann', { variant: 0 });
        obj(150, 21, O.CAFE_TABLE); // terrasse outside the boulangerie
        obj(143, 30, O.BENCH); obj(138, 30, O.FLOWERPOT);
        lamps([137, 22], [145, 22], [151, 24], [144, 29]);
      },
      signs: [{ x: 135, y: 23, title: 'PARIS', text: 'PARIS.\nEiffel Tower ◀ · Boulangerie ▶ · Sacré-Cœur up the hill.' }],
      npcs: [
        { id: 'paris_barista', x: 151, y: 21, dir: 'left', sprite: 'barista', name: 'CAFÉ REGULAR', giftItem: 'croissant', lines: [
          'Bonjour. A game? I play the Sicilian every morning, with the espresso.',
          'Seven language models at chess, you say. Did any of them remember where their knights were?',
          'Summer 2026? Then Sacré-Cœur at sunset. Take the steps. The whole city turns gold.',
          'Take a croissant. Still warm.',
        ] },
      ],
      photos: [{ id: 'photo_paris', x: 140, y: 22, dir: 'up', city: 'PARIS', subject: 'the Eiffel Tower', questId: 'a7iii_roll' }],
      stickers: [{ id: 'paris', x: 143, y: 24, area: 'France', clue: 'Under the Eiffel Tower, north of the Pyrenees.' }],
      fly: { id: 'paris', name: 'Paris', group: 'EUROPE', x: 144, y: 26 },
      zone: ['PARIS', 'FRANCE', 134, 16, 152, 32, 'EUROPE'],
      rest: { x: 143, y: 30, kind: 'bench', name: 'BOULEVARD BENCH' },
    },
    {
      id: 'cannes', rect: [151, 43, 160, 59], T: [156, 55],
      build(h) {
        const { clearArea, plaza, building, rect, setG, obj, lamps } = h;
        // CANNES
        clearArea(152, 44, 160, 55, G.DRY);
        plaza(153, 47, 159, 52);
        building(154, 44, 3, 2, 'palais', { name: 'Palais des Festivals', info: 'The red carpet steps. Today, no carpet. Tourists photographing each other on the bare stairs.' });
        building(158, 44, 2, 2, 'riviera', { variant: 3 });
        rect(155, 46, 155, 50, (x, y) => setG(x, y, G.CARPET));
        for (const x of [154, 158]) obj(x, 53, O.PALM);
        obj(157, 54, O.UMBRELLA); obj(158, 57, O.YACHT);
        lamps([153, 47]);
        obj(158, 52, O.BENCH);
      },
      signs: [{ x: 160, y: 46, title: 'CANNES', text: 'CANNES — LA CROISETTE.\nPalais steps ▲. Carpet not supplied.' }],
      stickers: [{ id: 'cannes', x: 157, y: 48, area: 'Côte d\'Azur', clue: 'Follow the red carpet on the Riviera.' }],
      fly: { id: 'cannes', name: 'Cannes', group: 'EUROPE', x: 157, y: 50 },
      zone: ['CANNES', 'FRANCE', 151, 43, 160, 56, 'EUROPE'],
      rest: { x: 158, y: 52, kind: 'bench', name: 'CROISETTE BENCH' },
    },
    {
      id: 'nice', rect: [161, 43, 169, 59], T: [165, 55],
      build(h) {
        const { clearArea, plaza, building, obj, lamps } = h;
        // NICE
        clearArea(161, 44, 169, 55, G.DRY);
        plaza(162, 47, 168, 52);
        building(162, 44, 2, 2, 'riviera', { variant: 0, info: 'Pastel façades on the Promenade. Socca for lunch.' });
        building(166, 44, 2, 2, 'riviera', { variant: 1, name: 'Castle Hill', info: 'Colline du Château: climb up for sunset over the Baie des Anges.' });
        for (const x of [162, 168]) obj(x, 53, O.PALM);
        obj(164, 55, O.UMBRELLA); obj(169, 54, O.UMBRELLA); obj(166, 57, O.BOAT);
        lamps([162, 47]);
        obj(167, 52, O.BENCH);
      },
      signs: [{ x: 161, y: 53, title: 'NICE', text: 'NICE — PROMENADE DES ANGLAIS.\nCastle Hill sunsets ▲' }],
      npcs: [
        { id: 'nice_snorkeler', x: 165, y: 54, dir: 'up', sprite: 'snorkeler', name: 'COVE SNORKELER', lines: [
          'Sentier Littoral round Cap Ferrat, then Paloma Beach. Four metres down, I could count my toes.',
          'Socca for lunch in the old town. Crisp chickpea pancake, a lot of black pepper.',
          'Then the coastal trail from Monaco to Plage de la Mala. Salt in your hair by the last steps.',
        ] },
      ],
      stickers: [{ id: 'nice', x: 165, y: 48, area: 'Côte d\'Azur', clue: 'Palm promenade in the middle of the Riviera.' }],
      fly: { id: 'nice', name: 'Nice', group: 'EUROPE', x: 165, y: 50 },
      zone: ['NICE', 'FRANCE', 161, 43, 169, 56, 'EUROPE'],
      rest: { x: 167, y: 52, kind: 'bench', name: 'PROMENADE BENCH' },
    },
    {
      id: 'monaco', rect: [170, 43, 178, 60], T: [173, 55],
      build(h) {
        const { clearArea, plaza, building, rect, setG, obj, lamps } = h;
        // MONACO
        clearArea(170, 44, 177, 55, G.DRY);
        plaza(171, 47, 177, 52);
        building(171, 44, 3, 2, 'casino', { name: 'Casino', door: 'casino', info: 'The casino square: fountains, valet parking, very clean gravel. Plage de la Mala is nearby.' });
        building(175, 44, 2, 2, 'riviera', { variant: 2 });
        rect(173, 56, 174, 58, (x, y) => setG(x, y, G.PIER)); // harbour jetty (two planks wide: the Collector's guards walk it)
        obj(171, 57, O.YACHT); obj(175, 57, O.YACHT); obj(176, 58, O.YACHT);
        for (const x of [171, 176]) obj(x, 53, O.PALM);
        lamps([171, 47], [177, 52]);
        obj(176, 47, O.BENCH);
      },
      signs: [{ x: 170, y: 53, title: 'MONACO', text: 'MONACO.\nHarbour of yachts. Coastal trail to Plage de la Mala.' }],
      stickers: [{ id: 'monaco', x: 174, y: 48, area: 'Côte d\'Azur', clue: 'A tiny harbour full of yachts.' }],
      fly: { id: 'monaco', name: 'Monaco', group: 'EUROPE', x: 174, y: 50 },
      zone: ['MONACO', 'MONACO', 170, 43, 177, 59, 'EUROPE'],
      rest: { x: 176, y: 47, kind: 'cafe', name: 'CAFÉ DE PARIS TERRACE' },
    },
  ],
  routes: [
    { id: 'route_15', num: 15, name: 'PYRENEES PASS', from: 'paris', to: 'barcelona', width: 2, points: [[289, 57], [291, 80], [296, 100], [297, 111]],
      signs: [{ x: 294, y: 94, title: 'PYRENEES PASS', text: 'PYRENEES PASS — ▲ PARIS · BARCELONA ▼\nThe Côte d\'Azur ▶ via the Autoroute du Soleil.' }] },
    { id: 'route_16', num: 16, name: 'AUTOROUTE DU SOLEIL', from: 'route_15', to: 'cannes', points: [[292, 80], [309, 88], [309, 100]],
      signs: [{ x: 298, y: 82, title: 'AUTOROUTE', text: 'AUTOROUTE DU SOLEIL — ◀ PARIS · CANNES ▶\nSun most of the way. Tolls all of it.' }] },
    { id: 'route_17', num: 17, name: 'RIVIERA ROAD', from: 'cannes', to: 'la_spezia', points: [[316, 106], [326, 106], [334, 106], [343, 106], [350, 106], [363, 108]],
      signs: [{ x: 356, y: 104, title: 'RIVIERA ROAD', text: 'RIVIERA COAST ROAD — ◀ CANNES · LA SPEZIA ▶\nNice & Monaco along the promenade.' }] },
  ],
};
