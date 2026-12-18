// ═══════════════════════════════════════════════
// INTERIORS — CHAPTER 4, IBERIA
//   caminito    the Caminito del Rey (Málaga): one-tile planks bolted
//               to a gorge wall, a hanging bridge, a hundred metres of
//               air below. The gust set piece runs over it (ch4.js
//               GORGE_RUN, js/game/gusts.js); the bolted anchors are safe.
//   maro        the Maro cove (Nerja) from the sea: kayak round the sea
//               stacks to where the waterfall pours into the sea.
//   frigiliana  white lanes and blue doors above Nerja; one door is
//               the figure's (a tea house, then a painted door).
// Story people and set pieces live in js/story/ch4.js.
// ═══════════════════════════════════════════════

import { G, O } from '../tiles.js';
import { finalizeWorld } from '../world/finalize.js';
import { CH4_MAP_TEXT as T } from '../../../data/story/ch4.js';

function paint(rows, code) {
  const h = rows.length, w = rows[0].length;
  const ground = new Uint8Array(w * h), objects = new Uint8Array(w * h);
  rows.forEach((row, y) => [...row].forEach((ch, x) => {
    const c = code[ch];
    if (!c) throw new Error(`map char ${ch}`);
    ground[y * w + x] = c[0];
    if (c[1]) objects[y * w + x] = c[1];
  }));
  return { w, h, ground, objects };
}

const base = (o) => ({ buildings: [], signs: [], npcs: [], duelists: [], ferries: [], stickers: [], props: [], restStops: [], ...o });

// ── the Caminito del Rey ──
// M rock · v the drop · = plank (exposed) · a bolted anchor (safe) · b hanging
// bridge (exposed) · . rock ledge (safe) · L a ledge across the gorge nobody
// can reach · w the river far below · m the way back down
export const CAMINITO_ROWS = [
  'MMMMMMMMMMMMMMMMMMMMMMMMMMM',
  'MMMMMMMMMMMMMMMMMMMMMMMMM.M',
  'Mm..====aMMMMMMMMMMM=====.M',
  'Mvvvvvvv=MMMMvvvvMMM=vvvvMM',
  'Mvvvvvvv====avvvv===avvvvMM',
  'Mvvvvvvvvvvv=vvvv=vvvvvvvMM',
  'Mvvvvvvvvvvv=bbbbavvvvvvvMM',
  'MvvvvvvvvvvvvvvvvvvvvvvvvMM',
  'MvvvvvvvvvvvvvvvvvvvvvvvvMM',
  'MvvvvvvvvvvvvLLLvvvvvvvvvMM',
  'MvvvvvvvvvvvvvvvvvvvvvvvvMM',
  'MwwwwwwwwwwwwwwwwwwwwwwwwwM',
  'MMMMMMMMMMMMMMMMMMMMMMMMMMM',
];
export const CAMINITO_START = { x: 3, y: 2, dir: 'right' };
export const CAMINITO_ANCHORS = [{ x: 8, y: 2, dir: 'down' }, { x: 12, y: 4, dir: 'down' }, { x: 17, y: 6, dir: 'up' }, { x: 20, y: 4, dir: 'up' }];
export const CAMINITO_GOAL = { x0: 25, y0: 1, x1: 25, y1: 2 };
export const CAMINITO_GUARDIAN = { x: 25, y: 1 };
export const CAMINITO_FIGURE = { x: 14, y: 9 };
/** A plank tile the wind can take you off (anchors and rock ledges are safe). */
export const caminitoExposed = (x, y) => {
  const ch = CAMINITO_ROWS[y]?.[x];
  return ch === '=' || ch === 'b';
};

export function buildCaminito({ exit }) {
  const { w, h, ground, objects } = paint(CAMINITO_ROWS, {
    M: [G.MOUNTAIN], v: [G.GORGE], '=': [G.PIER], a: [G.PIER], b: [G.BRIDGE_H], '.': [G.PATH], L: [G.PATH], w: [G.WATER], m: [G.DOORMAT],
  });
  return finalizeWorld(base({
    id: 'caminito', name: T.caminito, interior: true, sky: true, gradeable: true, outside: G.MOUNTAIN, region: 'iberia', town: 'malaga',
    w, h, ground, objects,
    zones: [{ name: T.caminito, sub: T.caminitoSub, x0: 0, y0: 0, x1: w - 1, y1: h - 1, continent: 'EUROPE', area: w * h }],
    doors: [{ x: 1, y: 2, to: { map: 'world', ...exit } }],
    spawn: { ...CAMINITO_START }, entry: { ...CAMINITO_START },
  }));
}

// ── the Maro cove, from the sea ──
// M cliff · c cliff-top ledge · V the waterfall · w sea · A sea stack · D open
// sea · _ shingle beach · m the path back up to Nerja
export const MARO_ROWS = [
  'MMMMMMMMMMMMMMMMMMMMMMMM',
  'MMMMMMMMMMMMMMMMcVVcMMMM',
  'MMMMMMMMMMMMMMMMMVVMMMMM',
  'MMMMMMMMMMMMMMMMMVVMMMMM',
  'MMMMMMMMMwwwwwwwwwwwwwMM',
  'MMMMwwwwwwwwAwwwwwwwwwwM',
  'MMwwwwwAwwwwwwwwwAwwwwwM',
  'MMwwwwwwwwwwwwwwwwwwwwDD',
  'MMwwwwAwwwwwwwAwwwwwwwDD',
  'MwwwwwwwwwwwwwwwwwwwwwDD',
  'MwwwwwwwwAwwwwwwwwwwwwDD',
  'M__wwwwwwwwwwwwwwwwwwwDD',
  'M___wwwwwwwwwwwwwwwwwwDD',
  'M_m__wwwwwwwwwwwwwwwwDDD',
  'MMMMMMMMMMMMMMMMMMMMMMMM',
];
export const MARO_START = { x: 4, y: 12, dir: 'up' };
export const MARO_BUOYS = [{ x: 7, y: 9 }, { x: 11, y: 7 }, { x: 15, y: 5 }];
export const MARO_FALLS = { x0: 17, y0: 4, x1: 18, y1: 4 };
export const MARO_FIGURE = { x: 16, y: 1 };
export const MARO_BEACH = { x: 3, y: 13, dir: 'up' };

export function buildMaro({ exit }) {
  const { w, h, ground, objects } = paint(MARO_ROWS, {
    M: [G.MOUNTAIN], c: [G.PATH], V: [G.WATERFALL], w: [G.WATER], A: [G.WATER, O.SEASTACK], D: [G.DEEP], _: [G.SAND], m: [G.DOORMAT],
  });
  return finalizeWorld(base({
    id: 'maro', name: T.maro, interior: true, sky: true, gradeable: true, kayak: true, outside: G.MOUNTAIN, region: 'iberia', town: 'nerja',
    w, h, ground, objects,
    zones: [{ name: T.maro, sub: T.maroSub, x0: 0, y0: 0, x1: w - 1, y1: h - 1, continent: 'EUROPE', area: w * h }],
    doors: [{ x: 2, y: 13, to: { map: 'world', ...exit } }],
    spawn: { ...MARO_BEACH }, entry: { ...MARO_BEACH },
  }));
}

// ── Frigiliana: white lanes, blue doors ──
// # whitewashed wall · . lane · f lane + geraniums · m the steps down to Nerja
export const FRIGILIANA_ROWS = [
  '####################',
  '#..................#',
  '#..................#',
  '#.......f..........#',
  '#..................#',
  '#.f................#',
  '#..................#',
  '#..................#',
  '#..............f...#',
  '#..................#',
  '#....f.............#',
  '#..................#',
  '#..................#',
  '##########m#########',
];
export const FRIGILIANA_ENTRY = { x: 10, y: 12, dir: 'up' };
// the houses (3×2, whitewashed, built in the region style) and the door in each
export const FRIGILIANA_HOUSES = [
  { x: 1, y: 1 }, { x: 6, y: 1 }, { x: 11, y: 1 }, { x: 16, y: 1 },
  { x: 3, y: 6 }, { x: 8, y: 6 }, { x: 13, y: 6 },
];
export const FRIGILIANA_DOORS = [
  { id: 'sea', x: 2, y: 2, look: 'door_sea' },
  { id: 'sky', x: 7, y: 2, look: 'door_sky' },
  { id: 'corn', x: 12, y: 2, look: 'door_corn' },
  { id: 'figure', x: 17, y: 2, look: 'door_figure' },
  { id: 'tile', x: 4, y: 7, look: 'door_tile' },
  { id: 'deep', x: 9, y: 7, look: 'door_deep' },
];

export function buildFrigiliana({ exit }) {
  const { w, h, ground, objects } = paint(FRIGILIANA_ROWS, {
    '#': [G.INWALL], '.': [G.WHITEWASH], f: [G.WHITEWASH, O.FLOWERPOT], m: [G.DOORMAT],
  });
  // the house at (13, 6) has no door of its own: its door is round the back
  const buildings = FRIGILIANA_HOUSES.map((p, i) => ({ x: p.x, y: p.y, w: 3, h: 2, style: 'med', variant: i % 2, name: T.house }));
  return finalizeWorld(base({
    id: 'frigiliana', name: T.frigiliana, interior: true, sky: true, gradeable: true, outside: G.INWALL, region: 'iberia', town: 'nerja',
    w, h, ground, objects, buildings,
    // a thread of mint steam from under the figure's door
    steam: [{ x: 17, y: 3, drift: 0 }],
    zones: [{ name: T.frigiliana, sub: T.frigilianaSub, x0: 0, y0: 0, x1: w - 1, y1: h - 1, continent: 'EUROPE', area: w * h }],
    doors: [{ x: 10, y: 13, to: { map: 'world', ...exit } }],
    spawn: { ...FRIGILIANA_ENTRY }, entry: { ...FRIGILIANA_ENTRY },
  }));
}
