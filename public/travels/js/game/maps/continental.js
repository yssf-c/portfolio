// ═══════════════════════════════════════════════
// INTERIORS — CHAPTER 7, CONTINENTAL '27
//   sacrecoeur  five flights of stone steps up Montmartre, a landing after
//               each (a bench or a traveller), the café terrace at the top
//               where Le Grand Maître plays at sunset (js/game/steps.js)
//   duomo       the Milan Duomo roof: a maze of marble spires, the gutter at
//               every dead end, Tower Ace on the terrace under the
//               Madonnina (js/game/spires.js)
//   como        Lake Como: the town pier, three villa gardens and the
//               ferry's top deck in the middle of the lake (no swimming)
//   cinque      the Cinque Terre: five villages on the cliffs, a jetty and
//               a cove to swim between each, a Keeper on each jetty
//   jungfrau    the Jungfraujoch: the cog-railway station, two fields of
//               sliding ice (js/game/ice.js; `slide: true`), the snow
//               corridor between, the white summit above the clouds
// Plain data + builders: the Node driver and the unit tests read the same
// rows and points.
// ═══════════════════════════════════════════════

import { G, O } from '../tiles.js';
import { finalizeWorld } from '../world/finalize.js';
import { mazeOpen, solveMaze, deadEndTips, branchOff } from '../spires.js';
import { CH7_MAP_TEXT as T, CH7_TEXT } from '../../../data/story/ch7.js';

function paint(rows, code) {
  const h = rows.length, w = rows[0].length;
  const ground = new Uint8Array(w * h), objects = new Uint8Array(w * h);
  rows.forEach((row, y) => {
    if (row.length !== w) throw new Error(`continental map: row ${y} is ${row.length} wide, not ${w}`);
    [...row].forEach((ch, x) => {
      const c = code[ch];
      if (!c) throw new Error(`continental map: unknown tile '${ch}'`);
      ground[y * w + x] = c[0];
      if (c[1]) objects[y * w + x] = c[1];
    });
  });
  return { w, h, ground, objects };
}

/** A blank canvas filled with one ground, plus rect / put helpers. */
function canvas(w, h, fill) {
  const ground = new Uint8Array(w * h).fill(fill), objects = new Uint8Array(w * h);
  const put = (x, y, g, o = O.NONE) => { if (x < 0 || y < 0 || x >= w || y >= h) return; if (g != null) ground[y * w + x] = g; objects[y * w + x] = o; };
  const rect = (x0, y0, x1, y1, g, o = O.NONE) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) put(x, y, g, o); };
  return { w, h, ground, objects, put, rect, at: (x, y) => ground[y * w + x] };
}

const base = (o) => ({ buildings: [], signs: [], npcs: [], duelists: [], ferries: [], stickers: [], props: [], restStops: [], photoSpots: [], ...o });
const zone = (name, sub, w, h, continent = 'EUROPE') => [{ name, sub, x0: 0, y0: 0, x1: w - 1, y1: h - 1, continent, area: w * h }];

// ── Sacré-Cœur ──
// T tree · g lawn · f flowers · b bush · S steps · M travertine · B bench
// C the café table · l lamp · c the square at the bottom · m the way out
export const SACRE_ROWS = [
  'TTTTMMMMMMMTTTT',
  'TTTTMMMMMMMTTTT',
  'TTTTMMMMMMMTTTT',
  'TTTTMMMMMMMTTTT',
  'TlMMMMMMMMMMMlT',
  'TMMMMMMMMMMCMMT',
  'TMMMMMMMMMMMMMT',
  'TbgggSSSSSgggbT',
  'TbgfgSSSSSgfgbT',
  'TbgggSSSSSgggbT',
  'TbgggSSSSSgggbT',
  'TBMMMMMMMMMMMMT',
  'TMMMMMMMMMMMMMT',
  'TbgfgSSSSSgggbT',
  'TbgggSSSSSgfgbT',
  'TbgggSSSSSgggbT',
  'TbgggSSSSSgggbT',
  'TMMMMMMMMMMMMMT',
  'TMMMMMMMMMMMMMT',
  'TbgggSSSSSgfgbT',
  'TbgfgSSSSSgggbT',
  'TbgggSSSSSgggbT',
  'TbgggSSSSSgggbT',
  'TMMMMMMMMMMMMBT',
  'TMMMMMMMMMMMMMT',
  'TbgggSSSSSgggbT',
  'TbgfgSSSSSgfgbT',
  'TbgggSSSSSgggbT',
  'TbgggSSSSSgggbT',
  'TMMMMMMMMMMMMMT',
  'TMMMMMMMMMMMMMT',
  'TbgggSSSSSgggbT',
  'TbgfgSSSSSgfgbT',
  'TbgggSSSSSgggbT',
  'TbgggSSSSSgggbT',
  'TlccccccccccclT',
  'TTTTTTTmTTTTTTT',
];
/** The five flights, bottom-up (rows of steps). */
export const SACRE_FLIGHTS = [{ y0: 31, y1: 34 }, { y0: 25, y1: 28 }, { y0: 19, y1: 22 }, { y0: 13, y1: 16 }, { y0: 7, y1: 10 }];
/** The landing after each flight (bottom-up): a traveller or a bench on each. */
export const SACRE_LANDINGS = [
  { y0: 29, y1: 30, traveller: { id: 'c7_painter', x: 3, y: 29, dir: 'right', look: 'local', foe: 'sacre_painter' } },
  { y0: 23, y1: 24, bench: { id: 'c7_bench2', x: 13, y: 23 } },
  { y0: 17, y1: 18, traveller: { id: 'c7_busker', x: 11, y: 17, dir: 'left', look: 'friend', foe: 'sacre_busker' } },
  { y0: 11, y1: 12, bench: { id: 'c7_bench4', x: 1, y: 11 } },
];
export const SACRE_START = { x: 7, y: 35, dir: 'up' };
export const SACRE_GM = { x: 10, y: 5, dir: 'down' };   // Le Grand Maître, beside the café table
export const SACRE_TOP = { x: 10, y: 6, dir: 'up' };    // facing him
export const SACRE_DOOR = { x: 7, y: 36 };

export function buildSacreCoeur({ exit }) {
  const { w, h, ground, objects } = paint(SACRE_ROWS, {
    T: [G.GRASS, O.OAK], g: [G.GRASS], f: [G.FLOWERS], b: [G.GRASS, O.BUSH], S: [G.STEPS], M: [G.MARBLE],
    B: [G.MARBLE, O.BENCH], C: [G.MARBLE, O.CAFE_TABLE], l: [G.MARBLE, O.LAMP], c: [G.COBBLE], m: [G.DOORMAT],
  });
  const props = SACRE_LANDINGS.filter((l) => l.bench).map((l) => ({ id: l.bench.id, x: l.bench.x, y: l.bench.y, kind: 'bench', action: 'story', name: T.sacrecoeur }));
  props.push({ id: 'c7_cafe', x: 11, y: 5, kind: 'table', action: 'story', name: T.sacrecoeur });
  return finalizeWorld(base({
    id: 'sacrecoeur', name: T.sacrecoeur, interior: true, sky: true, gradeable: true, outside: G.GRASS, region: 'france', town: 'paris',
    w, h, ground, objects, props,
    buildings: [{ x: 4, y: 0, w: 7, h: 4, style: 'sacrecoeur', name: T.basilica, info: T.basilicaInfo }],
    signs: [{ x: 6, y: 35, title: T.sacrecoeur, text: CH7_TEXT.sacreSign }],
    zones: zone(T.sacrecoeur, T.sacreSub, w, h),
    doors: [{ x: SACRE_DOOR.x, y: SACRE_DOOR.y, to: { map: 'world', ...exit } }],
    spawn: { ...SACRE_START }, entry: { ...SACRE_START },
  }));
}

// ── The Duomo roof ──
// A spire · . marble walkway · m the stair down to the nave
// The maze rows are y 3…15; the terrace (y 1–2) sits above the opening.
export const DUOMO_ROWS = [
  'AAAAAAAAAAAAAAAAAAA',
  'AAAAAAA.....AAAAAAA',
  'AAAAAAA.....AAAAAAA',
  'AAAAAAAAA.AAAAAAAAA',
  'A.....A...A.......A',
  'A.AAA.A.A.A.AAA.A.A',
  'A...A...A.....A.A.A',
  'AAA.AAAAAAAAAAA.A.A',
  'A...A.......A...A.A',
  'A.AAA.AAA.AAA.AAA.A',
  'A...A.A.A.A...A...A',
  'AAA.A.A.A.A.AAAAAAA',
  'A.A...A...A.......A',
  'A.AAAAA.AAAAA.AAA.A',
  'A.......A.........A',
  'AAAAAAAAA.AAAAAAAAA',
  'AAAAAAAAAmAAAAAAAAA',
];
export const DUOMO_START = { x: 9, y: 15, dir: 'up' };
export const DUOMO_ACE = { x: 9, y: 1, dir: 'down' };
export const DUOMO_TERRACE = { x0: 7, y0: 1, x1: 11, y1: 2 };
export const DUOMO_GOAL = { x0: 7, y0: 2, x1: 11, y1: 2 };
export const DUOMO_DOOR = { x: 9, y: 16 };
export const duomoOpen = mazeOpen(DUOMO_ROWS, 'Am');
/** The one way up (start → the terrace stair). */
export const DUOMO_PATH = solveMaze(duomoOpen, DUOMO_START, { x: 9, y: 2 });
/** Where each gutter runs out (the tips of the dead ends off the true path). */
export const DUOMO_GUTTERS = branchOff(DUOMO_PATH || [], deadEndTips(duomoOpen, DUOMO_ROWS, { keep: [DUOMO_START] }))
  .filter((p) => p.y >= 3);
/** The halfway buttress: a checkpoint on the true path. */
export const DUOMO_BUTTRESS = DUOMO_PATH ? { ...DUOMO_PATH[Math.floor(DUOMO_PATH.length / 2)], dir: 'up' } : null;
export const duomoGutter = (x, y) => DUOMO_GUTTERS.some((p) => p.x === x && p.y === y);

export function buildDuomo({ exit }) {
  const { w, h, ground, objects } = paint(DUOMO_ROWS, { A: [G.MARBLE, O.SPIRE], '.': [G.MARBLE], m: [G.DOORMAT] });
  for (const p of DUOMO_GUTTERS) ground[p.y * w + p.x] = G.GRATE; // the gutter's drain grate
  return finalizeWorld(base({
    id: 'duomo', name: T.duomo, interior: true, sky: true, gradeable: true, outside: G.MARBLE, region: 'alps', town: 'milan',
    w, h, ground, objects,
    zones: zone(T.duomo, T.duomoSub, w, h),
    doors: [{ x: DUOMO_DOOR.x, y: DUOMO_DOOR.y, to: { map: 'world', ...exit } }],
    spawn: { ...DUOMO_START }, entry: { ...DUOMO_START },
  }));
}

// ── Lake Como ──
export const COMO_W = 26, COMO_H = 16;
/** The ferry's stops, in order: the town pier, three villas, the top deck. */
export const COMO_STOPS = [
  { id: 'town', land: { x: 14, y: 13, dir: 'up' }, captain: { x: 15, y: 11, dir: 'down' } },
  { id: 'como_villa1', land: { x: 8, y: 4, dir: 'left' }, captain: { x: 9, y: 4, dir: 'left' }, photo: { x: 3, y: 4, dir: 'up' }, villa: { x: 2, y: 1 }, variant: 0 },
  { id: 'como_villa2', land: { x: 17, y: 4, dir: 'right' }, captain: { x: 16, y: 4, dir: 'right' }, photo: { x: 21, y: 4, dir: 'up' }, villa: { x: 20, y: 1 }, variant: 2 },
  { id: 'como_villa3', land: { x: 8, y: 12, dir: 'left' }, captain: { x: 9, y: 12, dir: 'left' }, photo: { x: 3, y: 12, dir: 'up' }, villa: { x: 2, y: 9 }, variant: 1 },
  { id: 'deck', land: { x: 11, y: 7, dir: 'right' }, passenger: { x: 14, y: 7, dir: 'left' } },
];
export const COMO_DOOR = { x: 14, y: 15 };

export function buildComo({ exit }) {
  const c = canvas(COMO_W, COMO_H, G.DEEP);
  c.rect(0, 0, COMO_W - 1, 0, G.MOUNTAIN);
  c.rect(0, 0, 0, COMO_H - 1, G.MOUNTAIN);
  c.rect(COMO_W - 1, 0, COMO_W - 1, COMO_H - 1, G.MOUNTAIN);
  c.rect(0, COMO_H - 1, COMO_W - 1, COMO_H - 1, G.MOUNTAIN);
  const buildings = [], photoSpots = [];
  const villas = CH7_TEXT.villas;
  // the villa gardens and their piers
  const garden = (x0, y0, x1, y1, pier, s, i) => {
    c.rect(x0, y0, x1, y1, G.GRASS);
    c.rect(pier.x0, pier.y0, pier.x1, pier.y1, G.PIER);
    for (let x = x0; x <= x1; x++) if ((x + i) % 3 === 0) c.put(x, y1, G.FLOWERS);
    c.put(x0, y0 + 2, G.GRASS, O.OLIVE);
    c.put(x1 - 1, y0, G.FLOWERS);
    c.put(x1, y0, G.GRASS, O.FLOWERPOT);
    c.put(s.photo.x, s.photo.y, G.COBBLE);
    buildings.push({ x: s.villa.x, y: s.villa.y, w: 3, h: 2, style: 'italian', variant: s.variant, name: villas[i].name, info: T.villaInfo });
    photoSpots.push({ id: s.id, x: s.photo.x, y: s.photo.y, dir: s.photo.dir, city: 'LAKE COMO', subject: villas[i].subject, zone: T.como, questId: null });
  };
  garden(1, 1, 7, 4, { x0: 8, y0: 3, x1: 9, y1: 4 }, COMO_STOPS[1], 0);
  garden(18, 1, 24, 4, { x0: 16, y0: 3, x1: 17, y1: 4 }, COMO_STOPS[2], 1);
  garden(1, 9, 7, 12, { x0: 8, y0: 11, x1: 9, y1: 12 }, COMO_STOPS[3], 2);
  // boats tied up beside each pier
  c.put(10, 3, G.DEEP, O.BOAT); c.put(15, 3, G.DEEP, O.BOAT); c.put(10, 11, G.DEEP, O.BOAT);
  // the town: a cobbled lakefront and its pier
  c.rect(10, 13, 20, 14, G.COBBLE);
  c.rect(14, 11, 15, 12, G.PIER);
  c.put(10, 13, G.COBBLE, O.LAMP); c.put(20, 13, G.COBBLE, O.LAMP);
  c.put(18, 14, G.COBBLE, O.BENCH);
  c.put(COMO_DOOR.x, COMO_DOOR.y, G.DOORMAT);
  // the ferry's top deck, out on the water
  c.rect(10, 6, 15, 8, G.PIER);
  for (let x = 10; x <= 15; x++) { c.put(x, 6, G.PIER, x === 12 ? O.NONE : O.FENCE); }
  c.put(10, 8, G.PIER, O.BENCH);
  return finalizeWorld(base({
    id: 'como', name: T.como, interior: true, sky: true, gradeable: true, outside: G.DEEP, region: 'alps', town: 'lake_como',
    w: c.w, h: c.h, ground: c.ground, objects: c.objects, buildings, photoSpots,
    signs: [{ x: 11, y: 13, title: T.como, text: CH7_TEXT.comoSign }],
    zones: zone(T.como, T.comoSub, c.w, c.h),
    doors: [{ x: COMO_DOOR.x, y: COMO_DOOR.y, to: { map: 'world', ...exit } }],
    spawn: { ...COMO_STOPS[0].land }, entry: { ...COMO_STOPS[0].land },
  }));
}

// ── The Cinque Terre ──
export const CINQUE_W = 44, CINQUE_H = 14;
/** Each village's lane (x0…x1) and the keeper on its jetty (the way on). */
export const CINQUE_VILLAGES = [
  { id: 'v1', x0: 1, x1: 5, keeper: { x: 6, y: 7, dir: 'left' }, foe: 'k27_tide', name: 'TIDE WARDEN', look: 'duelist_tide' },
  { id: 'v2', x0: 11, x1: 14, keeper: { x: 15, y: 7, dir: 'left' }, foe: 'k27_gale', name: 'GALE CAPTAIN', look: 'duelist_gale' },
  { id: 'v3', x0: 20, x1: 23, keeper: { x: 24, y: 7, dir: 'left' }, foe: 'k27_racer', name: 'CANAL RACER', look: 'duelist_racer' },
  { id: 'v4', x0: 29, x1: 32, keeper: { x: 33, y: 7, dir: 'left' }, foe: 'k27_gorge', name: 'GORGE GUARDIAN', look: 'duelist_gorge' },
  { id: 'v5', x0: 38, x1: 42, keeper: { x: 38, y: 7, dir: 'left' }, foe: 'k27_mirage', name: 'ATLAS MIRAGE', look: 'duelist_atlas' },
];
export const CINQUE_START = { x: 3, y: 8, dir: 'right' };
export const CINQUE_JUDGE = { x: 3, y: 4, dir: 'down' };
export const CINQUE_GELATO = { x: 2, y: 4 };
export const CINQUE_CONDUCTOR = { x: 40, y: 4, dir: 'down' };
export const CINQUE_DOOR = { x: 1, y: 9 };

export function buildCinque({ exit }) {
  const c = canvas(CINQUE_W, CINQUE_H, G.DEEP);
  c.rect(0, 0, CINQUE_W - 1, 1, G.MOUNTAIN);
  c.rect(0, 0, 0, CINQUE_H - 1, G.MOUNTAIN);
  c.rect(CINQUE_W - 1, 0, CINQUE_W - 1, CINQUE_H - 1, G.MOUNTAIN);
  const buildings = [];
  CINQUE_VILLAGES.forEach((v, i) => {
    // cliffs on either side of the lane, a jetty through each
    c.rect(v.x0 - 1, 2, v.x1 + 1, 9, G.CLIFF);
    c.rect(v.x0, 2, v.x1, 8, G.COBBLE);
    c.rect(v.x0, 9, v.x1, 9, G.SAND);
    if (i > 0) c.put(v.x0 - 1, 7, G.PIER);
    if (i < 4) c.put(v.x1 + 1, 7, G.PIER);
    // pastel houses stacked up the cliff
    for (let x = v.x0, k = 0; x + 1 <= v.x1; x += 2, k++) {
      if (i === 0 && x <= CINQUE_GELATO.x + 1) continue; // the gelato stand's corner
      if (i === 4 && x >= CINQUE_CONDUCTOR.x - 1) continue; // the station platform
      buildings.push({ x, y: 2, w: 2, h: 2, style: 'italian', variant: (i + k) % 4, name: T.village, info: T.villageInfo });
    }
    c.put(v.x1, 8, G.COBBLE, O.FLOWERPOT);
    // the cove to the next village: shallow water under the cliffs
    if (i < 4) {
      const n = CINQUE_VILLAGES[i + 1];
      c.rect(v.x1 + 2, 2, n.x0 - 2, 4, G.CLIFF);
      c.rect(v.x1 + 2, 5, n.x0 - 2, 9, G.WATER);
      c.put(v.x1 + 2, 9, G.WATER, O.BOAT);
    }
  });
  c.put(CINQUE_GELATO.x, CINQUE_GELATO.y, G.COBBLE, O.GELATO);
  c.put(1, 5, G.COBBLE, O.UMBRELLA);
  c.put(CINQUE_DOOR.x, CINQUE_DOOR.y, G.DOORMAT);
  c.rect(39, 2, 42, 3, G.COBBLE);
  c.put(42, 2, G.COBBLE, O.LAMP);
  return finalizeWorld(base({
    id: 'cinque', name: T.cinque, interior: true, sky: true, gradeable: true, outside: G.DEEP, region: 'alps', town: 'la_spezia',
    w: c.w, h: c.h, ground: c.ground, objects: c.objects, buildings,
    zones: zone(T.cinque, T.cinqueSub, c.w, c.h),
    doors: [{ x: CINQUE_DOOR.x, y: CINQUE_DOOR.y, to: { map: 'world', ...exit } }],
    spawn: { ...CINQUE_START }, entry: { ...CINQUE_START },
  }));
}

// ── The Jungfraujoch ──
// Ice rooms (local rows): M rock wall · ~ ice · o a boulder frozen into the
// ice · * the snow gap in the wall (in / out)
export const ICE_ROOMS = [
  {
    id: 'ice1', ox: 3, oy: 17,
    rows: ['MMMMMM*MMMM', 'Mo~~o~~~~~M', 'M~o~~~~~~~M', 'M~~~~~~~~~M', 'M~~~~o~~~~M', 'M~~~~~~~~~M', 'M~~~~o~~~~M', 'MMMM*MMMMMM'],
    entry: { x: 4, y: 7 }, exit: { x: 6, y: 0 },
  },
  {
    id: 'ice2', ox: 1, oy: 4,
    rows: ['MMMMMMMMMMM*MMM', 'M~oo~~~~~~~~o~M', 'M~~~~~~o~~~~~~M', 'M~~~~~~~o~~~o~M', 'M~~~~~~~~~~~~~M', 'M~~~~~~~~~~~~~M', 'M~~~~~~~~~o~~~M', 'M~~~~~~o~~~~~~M', 'Mo~~~~~~~~~~~~M', 'MMMMMMM*MMMMMMM'],
    entry: { x: 7, y: 9 }, exit: { x: 11, y: 0 },
  },
];
/** A room's entry / exit / bounds in map coordinates. */
export function iceRoom(i) {
  const r = ICE_ROOMS[i];
  const h = r.rows.length, w = r.rows[0].length;
  return {
    ...r, w, h,
    entryAt: { x: r.ox + r.entry.x, y: r.oy + r.entry.y, dir: 'up' },
    exitAt: { x: r.ox + r.exit.x, y: r.oy + r.exit.y, dir: 'up' },
    bounds: { x0: r.ox + 1, y0: r.oy + 1, x1: r.ox + w - 2, y1: r.oy + h - 2 },
  };
}
export const JUNGFRAU_W = 17, JUNGFRAU_H = 29;
export const JUNGFRAU_START = { x: 7, y: 26, dir: 'up' };
export const JUNGFRAU_GUIDE = { x: 11, y: 26, dir: 'left' };
export const JUNGFRAU_FATE = { x: 8, y: 1, dir: 'down' };
export const JUNGFRAU_FACE = { x: 8, y: 2, dir: 'up' };
export const JUNGFRAU_SUMMIT = { x0: 1, y0: 1, x1: 15, y1: 3 };
export const JUNGFRAU_DOOR = { x: 7, y: 28 };

export function buildJungfrau({ exit }) {
  const c = canvas(JUNGFRAU_W, JUNGFRAU_H, G.MOUNTAIN);
  // the summit plateau over a sea of cloud
  c.rect(0, 0, JUNGFRAU_W - 1, 0, G.CLOUDS);
  c.rect(0, 0, 0, 3, G.CLOUDS); c.rect(JUNGFRAU_W - 1, 0, JUNGFRAU_W - 1, 3, G.CLOUDS);
  c.rect(1, 1, 15, 3, G.SNOW);
  c.put(2, 2, G.SNOW, O.ROCK); c.put(14, 1, G.SNOW, O.ROCK);
  // the snow corridor between the two ice fields
  c.rect(2, 14, 14, 16, G.SNOW);
  c.put(3, 15, G.SNOW, O.SNOWPINE); c.put(13, 15, G.SNOW, O.SNOWPINE);
  // the station at the bottom
  c.rect(1, 25, 15, 27, G.SNOW);
  c.rect(1, 27, 15, 27, G.COBBLE);
  c.put(JUNGFRAU_DOOR.x, JUNGFRAU_DOOR.y, G.DOORMAT);
  c.put(14, 25, G.SNOW, O.SNOWPINE); c.put(1, 27, G.COBBLE, O.LAMP); c.put(15, 27, G.COBBLE, O.LAMP);
  // the ice fields
  for (const r of ICE_ROOMS) {
    r.rows.forEach((row, ly) => [...row].forEach((ch, lx) => {
      const x = r.ox + lx, y = r.oy + ly;
      if (ch === 'M') c.put(x, y, G.MOUNTAIN);
      else if (ch === '~') c.put(x, y, G.ICE);
      else if (ch === 'o') c.put(x, y, G.ICE, O.ROCK);
      else if (ch === '*') c.put(x, y, G.SNOW);
    }));
  }
  return finalizeWorld(base({
    id: 'jungfrau', name: T.jungfrau, interior: true, sky: true, gradeable: true, slide: true, outside: G.MOUNTAIN, region: 'alps', town: 'interlaken',
    // the summit is row 0: open sky above it, so on a phone the rail and the clock clear the HUD
    headroom: 4, voidColor: '#c9dbea',
    w: c.w, h: c.h, ground: c.ground, objects: c.objects,
    buildings: [{ x: 2, y: 25, w: 3, h: 2, style: 'chalet', variant: 1, name: T.station, info: T.stationInfo }],
    signs: [{ x: 9, y: 25, title: T.jungfrau, text: CH7_TEXT.jungfrauSign }],
    zones: zone(T.jungfrau, T.jungfrauSub, c.w, c.h),
    doors: [{ x: JUNGFRAU_DOOR.x, y: JUNGFRAU_DOOR.y, to: { map: 'world', ...exit } }],
    spawn: { ...JUNGFRAU_START }, entry: { ...JUNGFRAU_START },
  }));
}

/** The ice grid of a built jungfrau map (js/game/ice.js), walls and boulders solid. */
export function iceGrid(world) {
  return {
    isSolid: (x, y) => world.isSolid(x, y),
    isIce: (x, y) => world.groundAt(x, y) === G.ICE,
  };
}

export const CONTINENTAL_MAPS = ['sacrecoeur', 'duomo', 'como', 'cinque', 'jungfrau'];
