// ═══════════════════════════════════════════════
// INTERIORS — CHAPTER 4, MOROCCO
//   hercules  the Caves of Hercules (Tangier): pitch dark; the floor is
//             black tide pools but for one winding path of dry rock. The
//             camera flash lights three tiles at a time (ch4.js CAVE_RUN).
//             At the far end the sea opening, shaped like Africa.
//   kasbah    the Tangier Kasbah at dusk: three junctions, two lanes
//             each; the wrong lane loops back to the gate (js/game/kasbah.js).
//             Up top, the wall above the strait.
// ═══════════════════════════════════════════════

import { G, O } from '../tiles.js';
import { finalizeWorld } from '../world/finalize.js';
import { KASBAH } from '../kasbah.js';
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

// ── the Caves of Hercules ──
// M rock · D the sea opening (Africa) · c dry rock · o a tide pool · m the way out
export const HERCULES_ROWS = [
  'MMMMMMMMMMMMMMMMMMMM',
  'MMMDDDDDDMMMMMMMMMMM',
  'MMDDDDDDDDMMMMMMMMMM',
  'MMMMDDDDDMMMMMMMMMMM',
  'MMMMMcccMMMMMMMMMMMM',
  'MMoooocooooooooooMMM',
  'MMoooocccccccccoooMM',
  'MMoooooooooooocoooMM',
  'MMoooooocccccccoooMM',
  'MMoooooocooooooooooM',
  'MMoooooocccccccoooMM',
  'MMoooooooooooocoooMM',
  'MMoooooooocccccoooMM',
  'MMoooooooocooooooMMM',
  'MMMMMMMMMMcMMMMMMMMM',
  'MMMMMMMMMMmMMMMMMMMM',
];
export const HERCULES_START = { x: 10, y: 13, dir: 'up' };
// the forks (turns) where a retry restarts
export const HERCULES_FORKS = [{ x: 14, y: 12, dir: 'up' }, { x: 8, y: 10, dir: 'up' }, { x: 14, y: 8, dir: 'up' }, { x: 6, y: 6, dir: 'up' }];
export const HERCULES_LEDGE = { x0: 5, y0: 4, x1: 7, y1: 4 };
export const HERCULES_OPENING = { x: 6, y: 2 };
export const herculesPool = (x, y) => HERCULES_ROWS[y]?.[x] === 'o';

export function buildHercules({ exit }) {
  const { w, h, ground, objects } = paint(HERCULES_ROWS, {
    M: [G.MOUNTAIN], D: [G.DEEP], c: [G.CAVE], o: [G.POOL], m: [G.DOORMAT],
  });
  return finalizeWorld(base({
    id: 'hercules', name: T.hercules, interior: true, outside: G.MOUNTAIN, region: 'morocco', town: 'tangier',
    w, h, ground, objects,
    zones: [{ name: T.hercules, sub: T.herculesSub, x0: 0, y0: 0, x1: w - 1, y1: h - 1, continent: 'AFRICA', area: w * h }],
    doors: [{ x: 10, y: 15, to: { map: 'world', ...exit } }],
    spawn: { ...HERCULES_START }, entry: { ...HERCULES_START },
  }));
}

// ── the Kasbah at dusk ──
// D the strait · W kasbah wall · . whitewashed lane · T a brazier niche with a
// mint-tea kettle (steam) · x the end of a wrong lane · m the gate
export const KASBAH_ROWS = [
  'DDDDDDDDDDDDDDDDDDDDDDD',
  'DDDDDDDDDDDDDDDDDDDDDDD',
  'WWWWWWWWWWWWW.....WWWWW',
  'WWWWWWWWWWWWW.....WWWWW',
  'WWWWWWWWWWWWWWW.WWWWWWW',
  'WWWWWWWxWWWWWWW.WWWWWWW',
  'WWWWWWW.WWWWWWW.WWWWWWW',
  'WWWWWWW.WWWWWWW.WWWWWWW',
  'WWWWWWW.........WWWWWWW',
  'WWWxWWWWWWW.TWWWWWWWWWW',
  'WWW.WWWWWWW.WWWWWWWWWWW',
  'WWW.WWWWWWW.WWWWWWWWWWW',
  'WWW.........WWWWWWWWWWW',
  'WWWWWWW.TWWWWWWWWWWWWWW',
  'WWWWWWW.WWWWWWWxWWWWWWW',
  'WWWWWWW.WWWWWWW.WWWWWWW',
  'WWWWWWW.WWWWWWW.WWWWWWW',
  'WWWWWWW.........WWWWWWW',
  'WWWWWWWWWWT.WWWWWWWWWWW',
  'WWWWWWWWWWWmWWWWWWWWWWW',
];
export const KASBAH_ATLAS = { x: 14, y: 2 };
export const KASBAH_TOP = { x: 15, y: 3, dir: 'up' };

export function buildKasbah({ exit }) {
  const { w, h, ground, objects } = paint(KASBAH_ROWS, {
    D: [G.DEEP], W: [G.WALL], '.': [G.WHITEWASH], x: [G.WHITEWASH], T: [G.WHITEWASH, O.TEATABLE], m: [G.DOORMAT],
  });
  return finalizeWorld(base({
    id: 'kasbah', name: T.kasbah, interior: true, sky: true, gradeable: true, outside: G.WALL, region: 'morocco', town: 'tangier',
    w, h, ground, objects,
    steam: KASBAH.junctions.map((j) => ({ ...j.steam })),
    zones: [{ name: T.kasbah, sub: T.kasbahSub, x0: 0, y0: 0, x1: w - 1, y1: h - 1, continent: 'AFRICA', area: w * h }],
    doors: [{ x: 11, y: 19, to: { map: 'world', ...exit } }],
    spawn: { ...KASBAH.gate }, entry: { ...KASBAH.gate },
  }));
}
