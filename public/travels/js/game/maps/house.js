// ═══════════════════════════════════════════════
// INTERIOR — YOUSSEF'S HOUSE (Ottawa)
// The fridge (Stickerdex · carry-on · passport), the bed (Ottawa's rest
// stop and respawn point), the desk (the packing list), and the door
// back out to the driveway. Pure: built with the same finalizeWorld as
// the overworld, so engine, renderer, minimap and pathfinding treat it
// like any other map.
// ═══════════════════════════════════════════════

import { G, O } from '../tiles.js';
import { finalizeWorld } from '../world/finalize.js';
import { HOUSE_TEXT } from '../../../data/story/world.js';
import { CURIO_HOME_TEXT as CH } from '../../../data/story/curio_home.js';

export const HOUSE_W = 12;
export const HOUSE_H = 9;

/** @param {{ exit: {x:number,y:number,dir:string} }} opts overworld tile in front of the house door */
export function buildHouse({ exit }) {
  const w = HOUSE_W, h = HOUSE_H;
  const ground = new Uint8Array(w * h).fill(G.FLOOR);
  const objects = new Uint8Array(w * h);
  const set = (x, y, g) => { ground[y * w + x] = g; };
  const put = (x, y, o) => { objects[y * w + x] = o; };
  for (let x = 0; x < w; x++) { set(x, 0, G.INWALL); set(x, 1, G.INWALL); set(x, h - 1, G.INWALL); }
  for (let y = 0; y < h; y++) { set(0, y, G.INWALL); set(w - 1, y, G.INWALL); }
  for (let y = 4; y <= 5; y++) for (let x = 4; x <= 7; x++) set(x, y, G.RUG);
  set(5, 7, G.DOORMAT); set(6, 7, G.DOORMAT);
  put(2, 2, O.BED);
  put(4, 2, O.SHELF);
  put(6, 2, O.DESK);
  put(9, 2, O.COUNTER);
  put(10, 2, O.FRIDGE);
  put(8, 5, O.COUCH);
  put(2, 5, O.TABLE);

  const props = [
    { id: 'fridge', x: 10, y: 2, kind: 'fridge', action: 'fridge', name: HOUSE_TEXT.fridge },
    { id: 'desk', x: 6, y: 2, kind: 'desk', action: 'desk', name: HOUSE_TEXT.desk },
    { id: 'shelf', x: 4, y: 2, kind: 'shelf', action: 'text', name: HOUSE_TEXT.shelf, text: HOUSE_TEXT.shelfText },
    { id: 'couch', x: 8, y: 5, kind: 'couch', action: 'text', name: HOUSE_TEXT.couch, text: HOUSE_TEXT.couchText },
    { id: 'counter', x: 9, y: 2, kind: 'counter', action: 'text', name: HOUSE_TEXT.counter, text: HOUSE_TEXT.counterText },
    { id: 'table', x: 2, y: 5, kind: 'table', action: 'text', name: HOUSE_TEXT.table, text: HOUSE_TEXT.tableText },
    // drawn by the curiosity layer (the alarm clock: js/story/curio/home.js)
    { id: 'nightstand', x: 3, y: 2, kind: 'nightstand', action: 'text', name: CH.nightstand, text: CH.alarmEarly[0] },
  ];
  const doors = [
    { x: 5, y: 7, to: { map: 'world', ...exit } },
    { x: 6, y: 7, to: { map: 'world', ...exit } },
  ];
  const restStops = [{ id: 'ottawa', town: 'ottawa', region: 'ontario', map: 'house', x: 2, y: 2, dir: 'down', kind: 'bed', name: HOUSE_TEXT.bed }];
  return finalizeWorld({
    id: 'house', name: HOUSE_TEXT.name, interior: true, outside: G.INWALL, region: 'ontario', town: 'ottawa',
    w, h, ground, objects, buildings: [], signs: [], npcs: [], duelists: [], ferries: [], stickers: [],
    zones: [{ name: HOUSE_TEXT.zone, sub: 'OTTAWA', x0: 0, y0: 0, x1: w - 1, y1: h - 1, continent: 'CANADA', area: w * h }],
    props, doors, restStops,
    spawn: { x: 5, y: 6, dir: 'up' },
    entry: { x: 5, y: 6, dir: 'up' },
  });
}
