// ═══════════════════════════════════════════════
// REGION — MOROCCO (Tangier · Larache · Rabat · Atlas oasis)
// Town code is the original, in town-local coordinates.
// ═══════════════════════════════════════════════

import { G, O } from '../../tiles.js';

export const region = {
  id: 'morocco',
  name: 'MOROCCO',
  look: { palette: 'desert', weather: 'heat', time: 'golden', tint: 'rgba(255,170,90,0.07)' },
  gate: 'min_cut',
  zones: [['MOROCCO', 'AFRICA', 248, 156, 383, 207, 'AFRICA'], ['STRAIT OF GIBRALTAR', 'SPAIN ↔ MOROCCO', 252, 150, 266, 157, 'EUROPE']],
  towns: [
    {
      id: 'tangier', rect: [123, 78, 141, 86], T: [124, 79],
      build(h) {
        const { clearArea, plaza, building, lamps, obj, setG } = h;
        // — TANGIER (no sticker) — Kasbah & the Caves of Hercules
        clearArea(125, 79, 140, 86, G.DESERT);
        // a stub of the old Kasbah sea wall over the strait, west of the bridge
        // landing (js/story/curio/south.js: a rose on it)
        for (let x = 130; x <= 132; x++) setG(x, 79, G.WALL);
        plaza(128, 81, 139, 85, G.PLAZA);
        building(134, 79, 2, 2, 'moroccan', { variant: 1, name: 'Tangier Kasbah', info: 'The Kasbah of Tangier, white and blue above the strait.' });
        building(137, 79, 2, 2, 'moroccan', { variant: 0 });
        building(125, 81, 2, 2, 'cave', { name: 'Caves of Hercules', action: 'cave', questId: 'mint_tea_trail', flag: 'hercules_cave', info: 'The Caves of Hercules. Cool air, wet rock, and the sea knocking at the far end.' });
        lamps([132, 81], [139, 85]);
        obj(136, 85, O.TEATABLE);
      },
      signs: [
        { x: 139, y: 86, title: 'TANGIER', text: 'TANGIER.\nFourteen kilometres from Spain. Caves of Hercules ◀' },
        { x: 127, y: 84, title: 'CAVES', text: 'CAVES OF HERCULES.\nFrom inside, the opening to the sea is the shape of Africa.' },
      ],
      photos: [{ id: 'photo_tangier', x: 127, y: 81, dir: 'left', city: 'TANGIER', subject: 'the Caves of Hercules', questId: 'a7iii_roll' }],
      fly: { id: 'tangier', name: 'Tangier', group: 'AFRICA', x: 133, y: 83 },
      zone: ['TANGIER', 'MOROCCO', 124, 79, 141, 86, 'AFRICA'],
      rest: { x: 136, y: 85, kind: 'cafe', name: 'KASBAH TEA TABLE' },
    },
    {
      id: 'larache', rect: [119, 87, 139, 94], T: [124, 90],
      build(h) {
        const { clearArea, plaza, building, lamps, obj, rect, setG } = h;
        // — LARACHE — medina gate, mint tea, Atlantic fishing port
        clearArea(125, 87, 138, 94, G.DESERT);
        plaza(127, 89, 136, 93, G.PLAZA);
        building(125, 87, 3, 2, 'medina', { name: 'Medina Gate', info: 'Old medina walls glow orange at sunset.' });
        building(131, 87, 2, 2, 'moroccan', { variant: 0, name: 'Mint Tea Stall', action: 'teastall', questId: 'mint_tea_trail', flag: 'larache_tea', info: 'Mint tea, poured from a great height so it foams just right. Restores 25 HP.' });
        obj(130, 88, O.TEATABLE);
        building(136, 87, 2, 2, 'moroccan', { variant: 2 });
        rect(122, 91, 124, 91, (x, y) => setG(x, y, G.PIER)); // fishing jetty
        obj(121, 90, O.BOAT); obj(122, 93, O.BOAT); obj(121, 88, O.BOAT);
        lamps([127, 89], [136, 93]);
      },
      signs: [{ x: 137, y: 93, title: 'LARACHE', text: 'LARACHE — العرائش.\nPort, medina and Atlantic sunsets.' }],
      npcs: [
        { id: 'friend_ma', x: 128, y: 91, dir: 'right', sprite: 'local', name: 'OLD FRIEND', giftItem: 'mint_tea', lines: [
          'Marhba, Youssef. Larache missed you.',
          'Fish at the port, tea after, then the sun goes into the Atlantic. Same as always.',
          'The stall next door pours it from up high. Nana mint, too much sugar. Don\'t argue.',
          'Rabat is just south. The Hassan Tower will still be there in 2026.',
        ] },
      ],
      duelists: [{ id: 'atlas_mirage', x: 135, y: 91, dir: 'left', sprite: 'duelist_atlas', name: 'ATLAS MIRAGE', title: 'STRAIT OF GIBRALTAR', arc: 'med', role: 'boss' }],
      stickers: [{ id: 'larache', x: 131, y: 91, area: 'Morocco', clue: 'Atlantic medina, south of the strait.' }],
      fly: { id: 'larache', name: 'Larache', group: 'AFRICA', x: 132, y: 92 },
      zone: ['LARACHE', 'MOROCCO', 120, 87, 139, 94, 'AFRICA'],
      // the Mint Tea Stall's brass table doubles as the rest stop
      rest: { x: 130, y: 88, kind: 'cafe', name: 'MINT TEA STALL' },
    },
    {
      id: 'rabat', rect: [123, 95, 141, 103], T: [124, 98],
      build(h) {
        const { clearArea, plaza, building, lamps, obj } = h;
        // — RABAT — Hassan Tower & the Kasbah of the Udayas
        clearArea(125, 95, 140, 102, G.DESERT);
        plaza(127, 98, 138, 101, G.PLAZA);
        building(137, 95, 2, 4, 'hassan', { name: 'Hassan Tower', info: 'The great unfinished minaret of Rabat. Visit planned for 2026.' });
        building(125, 95, 3, 2, 'medina', { variant: 1, name: 'Kasbah of the Udayas', info: 'Blue-washed kasbah lanes above the Atlantic.' });
        building(131, 95, 2, 2, 'moroccan', { variant: 1 });
        lamps([127, 98], [134, 101]);
        obj(130, 101, O.BENCH);
      },
      signs: [{ x: 139, y: 101, title: 'RABAT', text: 'RABAT — الرباط.\nHassan Tower and the Kasbah of the Udayas.' }],
      npcs: [
        { id: 'rabat_storyteller', x: 136, y: 96, dir: 'right', sprite: 'local', name: 'STORYTELLER', questId: 'mint_tea_trail', flag: 'rabat_story', lines: [
          'Marhba bik f Rabat, Youssef. مرحبا بيك. Sit, sit.',
          'The Hassan Tower. The sultan meant it for the greatest mosque in the world.',
          'The minaret stopped where you see it. Nobody ever finished it.',
          'Walk north to the Kasbah of the Udayas. Blue lanes, and the Atlantic below the walls.',
          'Ottawa to Rabat. A long way round, ya Youssef. Have some tea first.',
        ] },
      ],
      photos: [{ id: 'photo_rabat', x: 136, y: 97, dir: 'right', city: 'RABAT', subject: 'Hassan Tower', questId: 'a7iii_roll' }],
      stickers: [{ id: 'rabat', x: 132, y: 99, area: 'Morocco', clue: 'Southernmost kasbah on the coast.' }],
      fly: { id: 'rabat', name: 'Rabat', group: 'AFRICA', x: 132, y: 100 },
      zone: ['RABAT', 'MOROCCO', 124, 95, 141, 103, 'AFRICA'],
      rest: { x: 130, y: 101, kind: 'bench', name: 'UDAYAS BENCH' },
    },
    {
      id: 'oasis', rect: [148, 87, 158, 95], T: [150, 91],
      build(h) {
        const { ellipse, isLand, setG, setO, water, obj } = h;
        // — ATLAS OASIS — palms around a spring at the end of the caravan trail
        ellipse(153, 91, 3.4, 2.4, (x, y) => { if (isLand(x, y)) { setG(x, y, G.GRASS); setO(x, y, O.NONE); } });
        ellipse(153, 91, 1.2, 0.7, water);
        for (const [x, y] of [[150, 92], [156, 90], [152, 93], [155, 89], [151, 89]]) obj(x, y, O.PALM);
      },
    },
  ],
  routes: [
    { id: 'route_24', num: 24, name: 'STRAIT BRIDGE', from: 'malaga', to: 'tangier', points: [[261, 148], [257, 154], [254, 159]],
      signs: [{ x: 263, y: 150, title: 'STRAIT BRIDGE', text: 'STRAIT OF GIBRALTAR — ▲ SPAIN · MOROCCO ▼\n14 km of sea between two continents.' }] },
    { id: 'route_25', num: 25, name: 'ATLANTIC COAST ROAD', from: 'tangier', to: 'rabat', points: [[258, 165], [258, 177], [253, 184], [253, 193]],
      signs: [{ x: 260, y: 172, title: 'COAST ROAD', text: 'ATLANTIC COAST ROAD — ▲ TANGIER · RABAT ▼\nLarache\'s medina right here.' }] },
    { id: 'route_26', num: 26, name: 'CARAVAN TRAIL', from: 'tangier', to: 'oasis', points: [[264, 162], [285, 168], [300, 180]],
      signs: [{ x: 267, y: 160, title: 'CARAVAN TRAIL', text: 'CARAVAN TRAIL — ◀ TANGIER · ATLAS OASIS ▶\nPalms, a spring, and camels who judge you.' }] },
  ],
};
