// ═══════════════════════════════════════════════
// REGION — NEW YORK (sealed until Chapter 5)
// A compact Manhattan grid south of Montréal. The region stays sealed
// (the walker refuses its tiles) until the story opens it.
// ═══════════════════════════════════════════════

import { G, O } from '../../tiles.js';

export const region = {
  id: 'newyork',
  name: 'NEW YORK',
  look: { palette: 'city', weather: 'clear', time: 'dusk', tint: 'rgba(60,60,120,0.08)' },
  gate: 'min_cut',
  towns: [],
  zones: [
    ['NEW YORK', 'USA', 152, 112, 191, 161, 'USA'],
    ['NEW YORK CITY', 'MANHATTAN', 160, 122, 184, 136, 'USA'],
  ],
  extras(c) {
    const { clearArea, plaza, building, lamps, obj, groundRect, ellipse, water, rect, setO } = c;
    clearArea(158, 120, 186, 140, G.GRASS);
    plaza(160, 122, 184, 138);
    // street grid of towers
    const towers = [[161, 123], [164, 123], [178, 123], [181, 123], [161, 128], [164, 128], [178, 128], [181, 128], [161, 133], [164, 133], [178, 133], [181, 133]];
    towers.forEach(([x, y], k) => building(x, y, 2, 3, 'glass', { variant: k % 3 }));
    building(170, 123, 3, 2, 'stone', { variant: 1, name: 'Grand Central', info: 'Grand Central Terminal. The ceiling is painted with the constellations — backwards.' });
    // Central Park
    groundRect(168, 126, 175, 133, G.GRASS);
    ellipse(171.5, 129.5, 1.6, 1, water);
    for (const [x, y] of [[168, 126], [175, 126], [168, 133], [175, 133], [170, 132], [174, 127]]) obj(x, y, O.OAK);
    lamps([167, 125], [176, 125], [167, 136], [176, 136]);
    obj(172, 136, O.BENCH);
    rect(171, 138, 172, 140, (x, y) => { c.setG(x, y, G.PATH); setO(x, y, O.NONE); });
  },
  signs: [
    { x: 175, y: 109, title: 'STATE LINE', text: 'NEW YORK STATE LINE.\nThe I-87 is closed past here for now. (Chapter 5.)' },
  ],
  routes: [
    { id: 'route_27', num: 27, name: 'I-87 ADIRONDACK', from: 'montreal', to: 'newyork', points: [[176, 85], [174, 100], [172, 121]] },
  ],
};
