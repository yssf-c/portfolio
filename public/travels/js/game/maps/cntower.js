// ═══════════════════════════════════════════════
// INTERIOR — THE CN TOWER EDGEWALK RING (Toronto)
// 356 m up: a glass-floored ring around the elevator core, railings on
// the outside edge. Tower Ace waits on the ring (a story actor from
// js/story/side_toronto.js); the race itself is the edgewalk minigame.
// Built with finalizeWorld like every map (engine, renderer, minimap and
// pathfinding treat it like any other).
// ═══════════════════════════════════════════════

import { G, O } from '../tiles.js';
import { finalizeWorld } from '../world/finalize.js';
import { CNTOWER_TEXT } from '../../../data/story/world.js';

export const CNTOWER_W = 15;
export const CNTOWER_H = 11;

/** @param {{ exit: {x:number,y:number,dir:string} }} opts overworld tile in front of the tower door */
export function buildCnTower({ exit }) {
  const w = CNTOWER_W, h = CNTOWER_H;
  const GLASS = G.GLASS ?? G.FLOOR;
  const RAIL = O.RAILING ?? O.FENCE;
  const ground = new Uint8Array(w * h).fill(GLASS);
  const objects = new Uint8Array(w * h);
  const set = (x, y, g) => { ground[y * w + x] = g; };
  const put = (x, y, o) => { objects[y * w + x] = o; };
  for (let x = 0; x < w; x++) { set(x, 0, G.INWALL); set(x, h - 1, G.INWALL); }
  for (let y = 0; y < h; y++) { set(0, y, G.INWALL); set(w - 1, y, G.INWALL); }
  // the outer railing (the EdgeWalk edge) …
  for (let x = 1; x < w - 1; x++) { put(x, 1, RAIL); put(x, h - 2, RAIL); }
  for (let y = 2; y < h - 2; y++) { put(1, y, RAIL); put(w - 2, y, RAIL); }
  // … and the elevator core in the middle
  for (let y = 4; y <= 6; y++) for (let x = 5; x <= 9; x++) set(x, y, G.INWALL);
  set(7, 7, G.DOORMAT);
  const doors = [{ x: 7, y: 7, to: { map: 'world', ...exit } }];
  return finalizeWorld({
    id: 'cn_tower', name: CNTOWER_TEXT.name, interior: true, sky: true, outside: G.INWALL, region: 'ontario', town: 'toronto',
    w, h, ground, objects, buildings: [], signs: [], npcs: [], duelists: [], ferries: [], stickers: [], props: [],
    zones: [{ name: CNTOWER_TEXT.zone, sub: 'TORONTO', x0: 0, y0: 0, x1: w - 1, y1: h - 1, continent: 'CANADA', area: w * h }],
    doors, restStops: [],
    spawn: { x: 7, y: 8, dir: 'down' },
    entry: { x: 7, y: 8, dir: 'down' },
  });
}
