// ═══════════════════════════════════════════════
// REGION — THE ALPS & NORTHERN ITALY
// (Lucerne · Interlaken · Lake Como · Milan · La Spezia)
// Town code is the original, in town-local coordinates.
// ═══════════════════════════════════════════════

import { G, O } from '../../tiles.js';

export const region = {
  id: 'alps',
  name: 'THE ALPS',
  look: { palette: 'alpine', weather: 'snow', time: 'day', tint: 'rgba(200,220,255,0.06)' },
  gate: 'clip_in',
  zones: [['SWISS ALPS', 'EUROPE', 312, 32, 357, 87, 'EUROPE']],
  towns: [
    {
      id: 'lucerne', rect: [157, 17, 175, 30], T: [166, 24],
      build(h) {
        const { clearArea, plaza, building, lamps, obj, rect, setG } = h;
        // — LUCERNE — Chapel Bridge, Water Tower, alpine lake
        clearArea(159, 19, 174, 29, G.SNOW);
        plaza(160, 23, 166, 28);
        building(159, 19, 3, 2, 'chalet', { variant: 1 });
        building(162, 19, 3, 2, 'chalet', { variant: 0, name: 'Lake Steamer Office', info: 'Paddle steamers leave on the hour. Pilatus sits behind the lake like it owns it.' });
        building(171, 23, 2, 3, 'tower', { name: 'Water Tower', info: 'The wooden Chapel Bridge, and the eight-sided stone water tower halfway along.' });
        rect(166, 22, 174, 22, (x, y) => setG(x, y, G.BRIDGE_H)); // Kapellbrücke
        obj(168, 21, O.BOAT);
        lamps([160, 23], [166, 28]);
        obj(161, 28, O.BENCH);
      },
      signs: [{ x: 159, y: 26, title: 'LUCERNE', text: 'LUCERNE.\nChapel Bridge ▶ · lake steamers on the hour.' }],
      stickers: [{ id: 'lucerne', x: 163, y: 25, area: 'Swiss Alps', clue: 'A lakeside town high in the Alps.' }],
      fly: { id: 'lucerne', name: 'Lucerne', group: 'EUROPE', x: 164, y: 27 },
      zone: ['LUCERNE', 'SWITZERLAND', 158, 18, 174, 30, 'EUROPE'],
      rest: { x: 161, y: 28, kind: 'bench', name: 'LAKESIDE BENCH' },
    },
    {
      id: 'interlaken', rect: [155, 30, 170, 42], T: [162, 36],
      build(h) {
        const { clearArea, plaza, building, lamps, obj } = h;
        // — INTERLAKEN — chalets at the Jungfrau gateway
        clearArea(157, 32, 168, 40, G.SNOW);
        plaza(159, 35, 166, 38);
        building(157, 32, 3, 2, 'chalet', { variant: 0, name: 'Alpine Chalet', info: 'A warm chalet, boots drying by the door. Next stop (2026): Jungfraujoch.' });
        building(165, 32, 3, 2, 'chalet', { variant: 1 });
        building(160, 32, 2, 2, 'chalet', { variant: 1 });
        lamps([159, 35], [166, 38]);
        obj(160, 38, O.BENCH);
      },
      signs: [{ x: 167, y: 37, title: 'INTERLAKEN', text: 'INTERLAKEN.\nGateway to the Jungfrau. Snow in July.' }],
      npcs: [
        { id: 'alpine', x: 162, y: 37, dir: 'down', sprite: 'alpine', name: 'MOUNTAIN GUIDE', lines: [
          'Grüezi. Headed up to Jungfraujoch in summer 2026?',
          'Pack a shell. It snows up there in July.',
        ] },
      ],
      stickers: [{ id: 'interlaken', x: 160, y: 36, area: 'Swiss Alps', clue: 'Between the snowy peaks.' }],
      fly: { id: 'interlaken', name: 'Interlaken', group: 'EUROPE', x: 164, y: 37 },
      zone: ['INTERLAKEN', 'SWITZERLAND', 156, 31, 169, 41, 'EUROPE'],
      rest: { x: 160, y: 38, kind: 'bench', name: 'HÖHEMATTE BENCH' },
    },
    {
      id: 'lake_como', rect: [175, 20, 189, 35], T: [180, 27],
      build(h) {
        const { clearArea, plaza, building, lamps, obj, rect, setG } = h;
        // — LAKE COMO — lakeside villas and a ferry pier
        clearArea(176, 21, 184, 34, G.GRASS);
        plaza(177, 24, 183, 30);
        building(177, 21, 2, 2, 'italian', { variant: 0 });
        building(181, 21, 2, 2, 'italian', { variant: 2, name: 'Lakeside Villa', info: 'A villa on the water, shutters half closed. The 2026 plan: the slow ferry across Lake Como.' });
        building(177, 31, 2, 2, 'italian', { variant: 3 });
        rect(184, 27, 185, 27, (x, y) => setG(x, y, G.PIER));
        obj(186, 25, O.BOAT);
        lamps([177, 24], [183, 30]);
        obj(178, 30, O.BENCH);
      },
      signs: [{ x: 181, y: 32, title: 'LAKE COMO', text: 'LAKE COMO.\nFerries cross the lake every hour.' }],
      stickers: [{ id: 'lake_como', x: 180, y: 26, area: 'Northern Italy', clue: 'On the shore of a long alpine lake.' }],
      fly: { id: 'lake_como', name: 'Lake Como', group: 'EUROPE', x: 181, y: 28 },
      zone: ['LAKE COMO', 'ITALY', 175, 20, 189, 35, 'EUROPE'],
      rest: { x: 178, y: 30, kind: 'bench', name: 'LUNGOLAGO BENCH' },
    },
    {
      id: 'milan', rect: [175, 36, 190, 47], T: [182, 42],
      build(h) {
        const { clearArea, plaza, building, lamps, obj } = h;
        // — MILAN — the Duomo piazza
        clearArea(176, 37, 189, 47, G.DRY);
        plaza(177, 40, 188, 46);
        building(181, 37, 4, 3, 'duomo', { name: 'Duomo', info: 'A forest of white marble spires. Rooftop climb: Summer 2026.' });
        building(176, 38, 2, 2, 'italian', { variant: 1 });
        building(186, 38, 2, 2, 'italian', { variant: 3, name: 'Galleria', info: 'Galleria Vittorio Emanuele II. People spin a heel on the bull\'s mosaic for luck.' });
        lamps([178, 40], [188, 40], [178, 46]);
        obj(187, 46, O.BENCH);
      },
      signs: [{ x: 188, y: 43, title: 'MILANO', text: 'MILANO.\nDuomo rooftop climb ▲' }],
      stickers: [{ id: 'milan', x: 183, y: 42, area: 'Northern Italy', clue: 'The cathedral piazza south of the lakes.' }],
      fly: { id: 'milan', name: 'Milan', group: 'EUROPE', x: 183, y: 44 },
      zone: ['MILANO', 'ITALY', 175, 36, 190, 47, 'EUROPE'],
      rest: { x: 187, y: 46, kind: 'cafe', name: 'GALLERIA CAFÉ' },
    },
    {
      id: 'la_spezia', rect: [178, 48, 191, 59], T: [184, 56],
      build(h) {
        const { clearArea, plaza, building, isLand, setG, obj } = h;
        // — LA SPEZIA / Cinque Terre — pastel cliffside town
        clearArea(179, 48, 189, 57, G.DRY);
        plaza(180, 51, 187, 55);
        building(180, 48, 2, 2, 'italian', { variant: 0 });
        building(182, 48, 2, 2, 'italian', { variant: 2 });
        building(187, 48, 2, 2, 'italian', { variant: 1 });
        building(187, 52, 2, 2, 'italian', { variant: 3, info: 'Pastel houses stacked up the cliff — Cinque Terre trail starts here.' });
        for (const [x, y] of [[188, 56], [189, 55], [189, 56]]) if (isLand(x, y)) setG(x, y, G.CLIFF);
        obj(180, 57, O.BOAT);
        obj(182, 55, O.BENCH);
      },
      signs: [{ x: 181, y: 56, title: 'LA SPEZIA', text: 'LA SPEZIA.\nCinque Terre coastal trail starts here.' }],
      stickers: [{ id: 'la_spezia', x: 183, y: 53, area: 'Italian Riviera', clue: 'Colourful cliff houses on Italy\'s coast.' }],
      fly: { id: 'la_spezia', name: 'La Spezia', group: 'EUROPE', x: 184, y: 54 },
      zone: ['LA SPEZIA', 'ITALY', 178, 48, 190, 59, 'EUROPE'],
      rest: { x: 182, y: 55, kind: 'bench', name: 'PORTO BENCH' },
    },
  ],
  routes: [
    { id: 'route_19', num: 19, name: 'ALPINE ROAD', from: 'paris', to: 'lucerne', points: [[295, 50], [310, 50], [325, 48]],
      signs: [{ x: 309, y: 48, title: 'ALPINE ROAD', text: 'ALPINE ROAD — ◀ PARIS · LUCERNE ▶\nSnow chains recommended past here.' }] },
    { id: 'route_20', num: 20, name: 'BRÜNIG PASS', from: 'lucerne', to: 'interlaken', points: [[329, 53], [325, 69]] },
    { id: 'route_21', num: 21, name: 'GOTTHARD ROAD', from: 'lucerne', to: 'lake_como', points: [[340, 51], [356, 54]] },
    { id: 'route_22', num: 22, name: 'ALPINE TRAIL', from: 'lake_como', to: 'milan', points: [[359, 62], [361, 79]],
      signs: [{ x: 357, y: 70, title: 'ALPINE TRAIL', text: 'ALPINE TRAIL — ▲ LUCERNE · MILANO ▼\nLake Como ▲ · Interlaken ◀ over the pass.' }] },
    { id: 'route_23', num: 23, name: 'VIA AURELIA', from: 'milan', to: 'la_spezia', points: [[367, 89], [369, 104]] },
  ],
};
