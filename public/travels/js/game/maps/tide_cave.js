// ═══════════════════════════════════════════════
// INTERIOR — THE HOPEWELL SEABED + THE WRECKERS' TIDE CAVE
// Down the stairs at the top: the ocean floor at low tide, rows of
// flowerpot rocks (sea stacks) to weave through, and at the bottom the
// cave where the Wreckers stack lost luggage and cones. Chapter 2 runs
// the Fundy tide over it (a timed-terrain sweep, js/game/terrain.js):
// the water climbs row by row and Youssef races it back up to the
// stairs. Without a set piece running it is a calm, walkable map.
// ═══════════════════════════════════════════════

import { G, O } from '../tiles.js';
import { finalizeWorld } from '../world/finalize.js';
import { TIDE_CAVE_TEXT } from '../../../data/story/world.js';

// R red rock · . seabed · A sea stack · m stairs (exit) · c cave floor · L luggage · K cone
export const CAVE_ROWS = [
  'RRRRRRRRRRRRRRR',
  'RRRRR..m..RRRRR',
  'RR...........RR',
  'R.............R',
  'RAAAAAAAAAA...R',
  'R.............R',
  'R.............R',
  'R...AAAAAAAAAAR',
  'R.............R',
  'R.............R',
  'RAAAAAAAAAA...R',
  'R.............R',
  'R.............R',
  'R...AAAAAAAAAAR',
  'R.............R',
  'R.............R',
  'RRRR.......RRRR',
  'RRRccccccccRRRR',
  'RRcccccccccccRR',
  'RLcccccccccccLR',
  'RLLcccccccccLLR',
  'RLLKcccccccKLLR',
  'RRRRRRRRRRRRRRR',
  'RRRRRRRRRRRRRRR',
];
export const CAVE_W = 15;
export const CAVE_H = CAVE_ROWS.length;
export const CAVE_ENTRY = { x: 7, y: 2, dir: 'down' };
/** Where the tide race starts (after the Wreckers' fight) and the stairs it ends at. */
export const CAVE_RUN_START = { x: 7, y: 18, dir: 'up' };
export const CAVE_GOAL = { x0: 2, y0: 2, x1: 12, y1: 2 };

/** @param {{ exit: {x:number,y:number,dir:string} }} opts overworld tile in front of the stairs */
export function buildTideCave({ exit }) {
  const w = CAVE_W, h = CAVE_H;
  const ground = new Uint8Array(w * h);
  const objects = new Uint8Array(w * h);
  const SEA = G.SEABED ?? G.SAND, CAVE = G.CAVE ?? G.FLOOR;
  const CODE = { R: [G.REDROCK], '.': [SEA], A: [SEA, O.SEASTACK], m: [G.DOORMAT], c: [CAVE], L: [CAVE, O.LUGGAGE ?? O.CRATE], K: [CAVE, O.CONE ?? O.BARREL] };
  CAVE_ROWS.forEach((row, y) => [...row].forEach((ch, x) => {
    const [g, o] = CODE[ch];
    ground[y * w + x] = g;
    if (o) objects[y * w + x] = o;
  }));
  const doors = [{ x: 7, y: 1, to: { map: 'world', ...exit } }];
  return finalizeWorld({
    id: 'tide_cave', name: TIDE_CAVE_TEXT.name, interior: true, sky: true, outside: G.REDROCK, region: 'maritimes', town: 'moncton',
    w, h, ground, objects, buildings: [], signs: [], npcs: [], duelists: [], ferries: [], stickers: [], props: [],
    zones: [{ name: TIDE_CAVE_TEXT.zone, sub: 'BAY OF FUNDY', x0: 0, y0: 0, x1: w - 1, y1: h - 1, continent: 'CANADA', area: w * h }],
    doors, restStops: [],
    spawn: { ...CAVE_ENTRY },
    entry: { ...CAVE_ENTRY },
  });
}
