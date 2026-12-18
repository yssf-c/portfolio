// ═══════════════════════════════════════════════
// MAGNETIC HILL (Moncton), the Magnetist's slope (an interior map drawn as
// an outdoor clearing ringed with trees)
// A grey road switching back up the hill between loose gravel
// shoulders. The room scrambles every step (`invertControls`: push
// down to climb) and click-to-walk is refused (`noClickWalk`), so the
// climb is played one tile at a time. Stepping onto GRAVEL rolls
// Youssef back to the bottom (js/story/ch2.js, hint after 2, skip after 3).
// The Magnetist waits at the top (a story actor).
// ═══════════════════════════════════════════════

import { G, O } from '../tiles.js';
import { finalizeWorld } from '../world/finalize.js';
import { MAGNETIC_HILL_TEXT } from '../../../data/story/world.js';

export const HILL_ROWS = [
  'IIIIIIIIIIIII',
  'I...........I',
  'I...........I',
  'Igggggggg.ggI',
  'Ig........ggI',
  'Ig.gggggggggI',
  'Ig.gggggggggI',
  'Ig.gggggggggI',
  'Ig.....gggggI',
  'Iggggg.gggggI',
  'IIIIIImIIIIII',
  'IIIIIIIIIIIII',
];
export const HILL_W = 13;
export const HILL_H = HILL_ROWS.length;
export const HILL_ENTRY = { x: 6, y: 9, dir: 'up' };
/** Loose gravel: stepping here rolls you back to the bottom. */
export const isHillGravel = (x, y) => HILL_ROWS[y]?.[x] === 'g';

/** @param {{ exit: {x:number,y:number,dir:string} }} opts overworld tile in front of the hill's door */
export function buildMagneticHill({ exit }) {
  const w = HILL_W, h = HILL_H;
  const ground = new Uint8Array(w * h);
  const objects = new Uint8Array(w * h);
  // Outdoors: a ring of autumn trees round the slope, the road running off the bottom edge
  const CODE = { I: G.GRASS, '.': G.ASPHALT ?? G.PATH, g: G.GRAVEL ?? G.DRY, m: G.ASPHALT ?? G.PATH };
  HILL_ROWS.forEach((row, y) => [...row].forEach((ch, x) => {
    ground[y * w + x] = CODE[ch];
    if (ch === 'I') objects[y * w + x] = (x * 7 + y * 3) % 5 === 0 ? (O.MAPLE ?? O.PINE) : O.PINE;
  }));
  objects[1 * w + 1] = O.CONE ?? O.NONE;
  objects[1 * w + 11] = O.CONE ?? O.NONE;
  const doors = [{ x: 6, y: 10, to: { map: 'world', ...exit } }];
  return finalizeWorld({
    id: 'magnetic_hill', name: MAGNETIC_HILL_TEXT.name, interior: true, outside: G.GRASS, region: 'maritimes', town: 'moncton',
    invertControls: true, noClickWalk: true,
    w, h, ground, objects, buildings: [], signs: [], npcs: [], duelists: [], ferries: [], stickers: [], props: [],
    zones: [{ name: MAGNETIC_HILL_TEXT.zone, sub: 'MONCTON', x0: 0, y0: 0, x1: w - 1, y1: h - 1, continent: 'CANADA', area: w * h }],
    doors, restStops: [],
    spawn: { ...HILL_ENTRY },
    entry: { ...HILL_ENTRY },
  });
}
