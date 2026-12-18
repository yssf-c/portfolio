// ═══════════════════════════════════════════════
// REGION — NEW YORK (sealed until Chapter 5)
// A compact Manhattan grid south of Montréal. The region stays sealed
// (the walker refuses its tiles) until the story opens it.
// ═══════════════════════════════════════════════

import { G, O } from '../../tiles.js';
import { CH5_WORLD_TEXT as NY } from '../../../../data/story/ch5.js';

// Chapter 5 spots east of the grid (the Arena block): the slice counter
// (the rest stop), the subway stairs, the Arena doors; the souvenir cart
// on Central Park South.
export const NY_SPOTS = {
  arrive: { x: 183, y: 126, dir: 'right' },     // off the plane from Ottawa
  slice: { x: 187, y: 123 },                     // the counter (rest stop prop)
  sliceSign: { x: 186, y: 123 },
  subway: { x: 188, y: 134 },                    // the stairs down (prop)
  subwaySign: { x: 187, y: 134 },
  arenaSign: { x: 185, y: 130 },
  aceDoors: { x: 186, y: 130 },                  // Tower Ace by the doors
  cart: { x: 170, y: 134 },                      // the souvenir cart (Park South)
  vendor: { x: 169, y: 134 },
  atCart: { x: 170, y: 135, dir: 'up' },         // where the subway leaves you
  back: { x: 188, y: 130, dir: 'up' },           // back at the Arena doors
};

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
    // the Arena block, east of the grid (Chapter 5)
    clearArea(185, 121, 191, 138, G.GRASS);
    plaza(185, 122, 191, 137);
    building(185, 125, 6, 4, 'arena', { name: NY.arenaDoor, door: 'arena', info: NY.arena.text });
    obj(NY_SPOTS.slice.x, NY_SPOTS.slice.y, O.PIZZA);
    obj(NY_SPOTS.subway.x, NY_SPOTS.subway.y, O.SUBWAY);
    obj(NY_SPOTS.cart.x, NY_SPOTS.cart.y, O.CART);
    lamps([185, 132], [191, 132]);
  },
  // story props (js/story/ch5.js): the slice counter, the subway stairs, the cart
  props: [
    { id: 'c5_slice', ...NY_SPOTS.slice, kind: 'slice', action: 'story', name: NY.slice.title },
    { id: 'c5_subway', ...NY_SPOTS.subway, kind: 'subway', action: 'story', name: NY.subway.title },
    { id: 'c5_cart', ...NY_SPOTS.cart, kind: 'cart', action: 'story', name: 'SOUVENIRS' },
  ],
  signs: [
    { x: 175, y: 109, title: 'STATE LINE', text: NY.stateLine },
    { ...NY_SPOTS.sliceSign, title: NY.slice.title, text: NY.slice.text },
    { ...NY_SPOTS.subwaySign, title: NY.subway.title, text: NY.subway.text },
    { ...NY_SPOTS.arenaSign, title: NY.arena.title, text: NY.arena.text },
  ],
  routes: [
    { id: 'route_27', num: 27, name: 'I-87 ADIRONDACK', from: 'montreal', to: 'newyork', points: [[176, 85], [174, 100], [172, 121]] },
  ],
};
