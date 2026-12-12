// ═══════════════════════════════════════════════
// REGION — IBERIA (Atlantic Port/Lisbon · Barcelona · Málaga · Nerja)
// Town code is the original, in town-local coordinates.
// ═══════════════════════════════════════════════

import { G, O } from '../../tiles.js';

export const region = {
  id: 'iberia',
  name: 'IBERIA',
  look: { palette: 'mediterranean', weather: 'sun', time: 'golden', tint: 'rgba(255,190,110,0.05)' },
  gate: 'min_cut',
  towns: [
    {
      id: 'port', rect: [123, 55, 135, 67], T: [124, 61],
      build(h) {
        const { clearArea, plaza, building, lamps, obj } = h;
        // — ATLANTIC PORT (Lisbon, Iberia) —
        clearArea(124, 57, 133, 66, G.DRY);
        plaza(125, 59, 132, 65);
        building(127, 57, 3, 2, 'terminal', { name: 'Atlantic Ferry Port', info: 'ATLANTIC FERRY PORT — boats back to Halifax. Europe starts here!' });
        building(130, 57, 2, 2, 'med', { variant: 3, name: 'Pastelaria', info: 'Pastéis de nata, still warm, dusted with cinnamon. Lisbon says olá!' });
        lamps([126, 60], [132, 64]);
        obj(131, 60, O.BENCH);
      },
      signs: [{ x: 125, y: 66, title: 'IBERIA', text: 'WELCOME TO EUROPE! — LISBON PORT.\nBarcelona ▶ · Málaga ▼ · Paris ▲ via the Pyrenees.' }],
      fly: { id: 'port', name: 'Atlantic Port', group: 'EUROPE', x: 129, y: 62 },
      zone: ['ATLANTIC PORT', 'LISBON · IBERIA', 124, 56, 134, 66, 'EUROPE'],
      rest: { x: 131, y: 60, kind: 'cafe', name: 'PASTELARIA TERRACE' },
    },
    {
      id: 'barcelona', rect: [136, 53, 152, 64], T: [151, 58],
      build(h) {
        const { clearArea, plaza, building, lamps, obj } = h;
        // — BARCELONA — Sagrada Família terracotta plaza
        clearArea(137, 54, 150, 63, G.DRY);
        plaza(139, 58, 149, 62, G.PLAZA);
        building(142, 54, 3, 4, 'sagrada', { name: 'Basílica', info: 'Spires like dripping sandcastles. Sunset picnic at the Bunkers del Carmel.' });
        building(138, 55, 2, 2, 'med', { variant: 0 });
        building(149, 55, 2, 2, 'med', { variant: 1 });
        building(137, 62, 2, 2, 'med', { variant: 2, name: 'Tapas Bar', info: 'Paella night. The pan was the size of a table.' });
        lamps([139, 58], [149, 58]);
        obj(141, 62, O.BENCH);
      },
      signs: [{ x: 150, y: 60, title: 'BARCELONA', text: 'BARCELONA.\nBunkers del Carmel ▲ · Camí de Ronda ▶' }],
      npcs: [
        { id: 'bcn_picnicker', x: 148, y: 61, dir: 'left', sprite: 'hiker', name: 'BUNKERS LOCAL', giftItem: 'paella', lines: [
          'Golden hour at the Bunkers del Carmel — the whole city glows. Best picnic spot in Barcelona.',
          'Tomorrow? Camí de Ronda on the Costa Brava. Cliff paths, hidden coves, very sweaty.',
          'Leftover paella? The pan was the size of a table, there\'s plenty. ¡Buen provecho!',
        ] },
      ],
      stickers: [{ id: 'barcelona', x: 144, y: 59, area: 'Spain', clue: 'Terracotta plaza on Spain\'s east coast.' }],
      fly: { id: 'barcelona', name: 'Barcelona', group: 'EUROPE', x: 144, y: 61 },
      zone: ['BARCELONA', 'SPAIN', 136, 54, 151, 63, 'EUROPE'],
      rest: { x: 141, y: 62, kind: 'bench', name: 'PLAÇA BENCH' },
    },
    {
      id: 'malaga', rect: [124, 66, 136, 76], T: [131, 74],
      build(h) {
        const { clearArea, plaza, building, lamps, obj } = h;
        // — MÁLAGA — Alcazaba fortress, chiringuito beach
        clearArea(126, 67, 136, 74, G.DRY);
        plaza(128, 70, 135, 73, G.PLAZA);
        building(131, 67, 3, 2, 'alcazaba', { name: 'Alcazaba', info: 'Moorish fortress walls above the port. Caminito del Rey is inland.' });
        building(134, 67, 2, 2, 'med', { variant: 1 });
        building(126, 72, 2, 2, 'med', { variant: 3, name: 'Chiringuito', info: 'Beach bar. Sardine espetos sizzling over olive wood.' });
        obj(128, 74, O.UMBRELLA); obj(134, 74, O.UMBRELLA);
        lamps([128, 70], [135, 70]);
        obj(133, 73, O.BENCH);
      },
      signs: [{ x: 126, y: 70, title: 'MÁLAGA', text: 'MÁLAGA.\nSardine espetos on the beach. Caminito del Rey inland.' }],
      npcs: [
        { id: 'chef', x: 129, y: 72, dir: 'up', sprite: 'chef', name: 'MÁLAGA CHEF', questId: 'mint_tea_trail', flag: 'malaga_chef', giftItem: 'espeto', lines: [
          '¡Hola! Sardine espetos, grilled on olive wood right on the sand.',
          'You ate four plates last summer. The chiringuito still talks about it.',
          'Take one for the road — the strait to Morocco is just south. Say hi to Tangier for me!',
        ] },
      ],
      duelists: [{ id: 'gorge_guardian', x: 134, y: 71, dir: 'left', sprite: 'duelist_gorge', name: 'GORGE GUARDIAN', title: 'CAMINITO DEL REY', arc: 'med', role: 'midboss' }],
      stickers: [{ id: 'malaga', x: 131, y: 71, area: 'Andalusia', clue: 'South coast of Spain, west side.' }],
      fly: { id: 'malaga', name: 'Málaga', group: 'EUROPE', x: 132, y: 72 },
      zone: ['MÁLAGA', 'SPAIN', 125, 67, 136, 75, 'EUROPE'],
      rest: { x: 133, y: 73, kind: 'bench', name: 'CHIRINGUITO BENCH' },
    },
    {
      id: 'nerja', rect: [137, 63, 149, 75], T: [141, 71],
      build(h) {
        const { clearArea, plaza, building, rect, isLand, setG, obj } = h;
        // — NERJA — white lanes, coastal cliffs, the Maro waterfall
        clearArea(137, 64, 146, 73, G.DRY);
        plaza(138, 67, 143, 71, G.PLAZA);
        building(137, 64, 2, 2, 'med', { variant: 0, info: 'Frigiliana-style white lanes and bright blue doors.', door: 'frigiliana' }); // Ch 4: up the steps to Frigiliana
        building(140, 64, 2, 2, 'med', { variant: 2 });
        rect(144, 66, 145, 70, (x, y) => { if (isLand(x, y)) setG(x, y, G.CLIFF); });
        setG(144, 68, G.WATERFALL); setG(144, 69, G.WATERFALL);
        obj(138, 67, O.BENCH);
      },
      signs: [{ x: 142, y: 72, title: 'NERJA', text: 'NERJA.\nKayak to the Maro waterfall ▶' }],
      npcs: [
        { id: 'hiker', x: 141, y: 70, dir: 'left', sprite: 'hiker', name: 'HIKER', lines: [
          'Kayak east past the cliffs and you\'ll find the Maro waterfall pouring into the sea.',
          'And the Caminito del Rey? Planks bolted to a gorge wall, 100 m up. You did it. Respect.',
          'Frigiliana is up the hill — white lanes, blue doors, and the best views on the Costa del Sol.',
        ] },
      ],
      photos: [{ id: 'photo_nerja', x: 143, y: 68, dir: 'right', city: 'NERJA', subject: 'the Maro Waterfall', questId: 'a7iii_roll' }],
      stickers: [{ id: 'nerja', x: 140, y: 68, area: 'Andalusia', clue: 'White village beside a waterfall cove.' }],
      fly: { id: 'nerja', name: 'Nerja', group: 'EUROPE', x: 141, y: 69 },
      zone: ['NERJA', 'SPAIN', 137, 64, 148, 74, 'EUROPE'],
      rest: { x: 138, y: 67, kind: 'bench', name: 'BALCÓN BENCH' },
    },
  ],
  routes: [
    { id: 'route_11', num: 11, name: 'IBERIAN HIGHWAY', from: 'port', to: 'barcelona', points: [[257, 121], [272, 119], [289, 118]],
      signs: [{ x: 262, y: 119, title: 'IBERIAN HWY', text: 'IBERIAN HIGHWAY — ◀ LISBON PORT · BARCELONA ▶\nMálaga ▼ along the coast.' }] },
    { id: 'route_12', num: 12, name: 'ALGARVE COAST', from: 'port', to: 'malaga', points: [[251, 128], [255, 136], [259, 143]] },
    { id: 'route_13', num: 13, name: 'COSTA DEL SOL', from: 'malaga', to: 'nerja', points: [[267, 145], [278, 141]],
      signs: [{ x: 272, y: 142, title: 'COSTA DEL SOL', text: 'COSTA DEL SOL — ◀ MÁLAGA · NERJA ▶\nBarcelona ▲ up the coast.' }] },
    { id: 'route_14', num: 14, name: 'CAMÍ DE RONDA', from: 'barcelona', to: 'nerja', points: [[294, 122], [284, 134]] },
  ],
};
