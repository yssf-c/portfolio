// ═══════════════════════════════════════════════
// REGION — THE LOW COUNTRIES (Amsterdam)
// Town code is the original, in town-local coordinates.
// ═══════════════════════════════════════════════

import { G, O } from '../../tiles.js';

export const region = {
  id: 'benelux',
  name: 'THE LOW COUNTRIES',
  look: { palette: 'temperate', weather: 'breeze', time: 'day', tint: 'rgba(170,190,220,0.05)' },
  gate: 'surf',
  towns: [
    {
      id: 'amsterdam', rect: [138, 2, 168, 16], T: [156, 3],
      build(h) {
        const { clearArea, plaza, building, lamps, obj, rect, water, isLand, setG, setO } = h;
        // — AMSTERDAM — concentric canal rings, tulips, windmill
        clearArea(146, 3, 167, 15);
        plaza(149, 5, 165, 14);
        for (const y of [6, 9, 12]) rect(149, y, 165, y, water);   // Heren-, Keizers- & Prinsengracht
        rect(149, 6, 149, 12, water); rect(165, 6, 165, 12, water); // the ring's ends
        building(150, 3, 2, 2, 'dutch', { variant: 0, info: 'Narrow canal houses, all leaning slightly forward, as if listening.' });
        building(152, 3, 2, 2, 'dutch', { variant: 1 });
        building(159, 3, 2, 2, 'dutch', { variant: 2 });
        building(161, 3, 2, 2, 'dutch', { variant: 3 });
        building(163, 3, 2, 2, 'dutch', { variant: 1 });
        building(154, 3, 2, 2, 'dutch', { variant: 0, name: 'Canal House Museum', info: 'Seventeenth-century merchants hoisted furniture up through the windows. The hooks are still there.' });
        building(150, 7, 2, 2, 'dutch', { variant: 3 });
        building(163, 7, 2, 2, 'dutch', { variant: 2 });
        building(151, 13, 2, 2, 'dutch', { variant: 2 });
        building(162, 13, 2, 2, 'dutch', { variant: 1 });
        building(146, 9, 2, 2, 'windmill', { name: 'Windmill', info: 'A windmill, turning slowly. The tulip fields keep very straight lines.' });
        rect(139, 4, 148, 14, (x, y) => {
          if (isLand(x, y) && (x + y) % 2 === 0 && !(x >= 146 && x <= 147 && y >= 9 && y <= 10)) { setG(x, y, G.TULIPS); setO(x, y, O.NONE); }
        });
        obj(153, 10, O.BIKE); obj(160, 8, O.BIKE); obj(164, 14, O.BIKE);
        lamps([151, 10], [163, 11], [149, 14]); // kept off the canal bridges
        // Canal bridges + the North Sea Road through the rings
        for (let y = 4; y <= 15; y++) setG(157, y, [6, 9, 12].includes(y) ? G.BRIDGE_V : G.PATH);
        setG(153, 6, G.BRIDGE_V); setG(161, 12, G.BRIDGE_V); setG(161, 9, G.BRIDGE_V);
        setG(161, 6, G.BRIDGE_V); // the Jordaan ring's seventh bridge (the Euler puzzle, Chapter 3)
        obj(159, 14, O.BENCH);
      },
      signs: [
        { x: 148, y: 16, title: 'AMSTERDAM', text: 'AMSTERDAM.\nJordaan canals ▲. Stay out of the red lane.' },
        { x: 156, y: 5, title: 'JORDAAN', text: 'JORDAAN CANAL RING.\nSeven drawbridges between the canal houses.' },
      ],
      npcs: [
        { id: 'amsterdam_rider', x: 154, y: 8, dir: 'right', sprite: 'cyclist', name: 'CANAL CYCLIST', giftItem: 'stroopwafel', lines: [
          '*TRING TRING!* Jordaan bikes have right of way. They know it.',
          'First time on the canals? Rule one: not the red lane. Rule two: carry stroopwafels.',
          'Here, fresh off the market griddle. Rest it on your coffee cup so the caramel goes soft.',
        ] },
      ],
      duelists: [{ id: 'canal_racer', x: 161, y: 10, dir: 'left', sprite: 'duelist_racer', name: 'CANAL RACER', title: 'JORDAAN SPRINT', arc: 'med', role: 'rival' }],
      stickers: [{ id: 'amsterdam', x: 155, y: 10, area: 'Northern Europe', clue: 'Northernmost town, ringed by canals.' }],
      fly: { id: 'amsterdam', name: 'Amsterdam', group: 'EUROPE', x: 156, y: 14 },
      zone: ['AMSTERDAM', 'NETHERLANDS', 145, 2, 167, 15, 'EUROPE'],
      rest: { x: 159, y: 14, kind: 'bench', name: 'PRINSENGRACHT BENCH' },
    },
  ],
  routes: [
    { id: 'route_18', num: 18, name: 'NORTH SEA ROAD', from: 'paris', to: 'amsterdam', points: [[289, 41], [300, 30], [313, 19]],
      signs: [{ x: 296, y: 36, title: 'NORTH SEA RD', text: 'NORTH SEA ROAD — ▲ AMSTERDAM · PARIS ▼\nTulip fields ◀' }] },
  ],
};
