// ═══════════════════════════════════════════════
// INTERIORS — THE MONACO JOB (Chapter 3), three rooms:
//
//   casino          the casino floor: card tables, slot machines and
//                   CONCIERGE-9 at the guest list. The staff door (top
//                   right) stays locked until the bot is beaten at chess.
//   staff_corridor  a service hall with alcoves, two guards and their
//                   sight cones (js/game/stealth.js): the set piece runs
//                   here, being seen walks Youssef back to the door.
//   yacht           the harbour quay, a swim lane, the Collector's deck
//                   (a guard watches the gangway) and the vault.
//
// The guard data lives here with the rooms (plain data: the Node driver
// and the unit tests plan the same routes, js/game/stealth.js).
// ═══════════════════════════════════════════════

import { G, O } from '../tiles.js';
import { finalizeWorld } from '../world/finalize.js';
import { MONACO_TEXT as T } from '../../../data/story/world.js';

function paint(rows, code) {
  const h = rows.length, w = rows[0].length;
  const ground = new Uint8Array(w * h);
  const objects = new Uint8Array(w * h);
  rows.forEach((row, y) => [...row].forEach((ch, x) => {
    const c = code[ch];
    if (!c) throw new Error(`monaco map: unknown tile '${ch}'`);
    ground[y * w + x] = c[0];
    if (c[1]) objects[y * w + x] = c[1];
  }));
  return { w, h, ground, objects };
}

const zone = (name, w, h) => [{ name, sub: 'MONACO', x0: 0, y0: 0, x1: w - 1, y1: h - 1, continent: 'EUROPE', area: w * h }];

// ── 1. The casino floor ──
// I wall · . carpet · , red-carpet aisle · F card table · S slot machine
// k concierge desk · p potted palm · m exit to the square · d staff door
export const CASINO_ROWS = [
  'IIIIIIIIIIIIIII',
  'IIIIIIIIIIIIdII',
  'ISSS.S.....p..I',
  'I.............I',
  'I.F...F..k.k..I',
  'I.............I',
  'I.F...F.......I',
  'I......,......I',
  'I......,......I',
  'IIIIIIImIIIIIII',
];
export const CASINO_ENTRY = { x: 7, y: 8, dir: 'up' };
export const CASINO_STAFF = { x: 12, y: 2, dir: 'down' };     // the tile in front of the staff door
export const CONCIERGE_AT = { x: 10, y: 4 };                 // between the two desk ends

// ── 2. The staff corridor ──
// I wall · . service floor · a alcove · m door back to the casino · e door to the harbour
export const CORRIDOR_ROWS = [
  'IIIIIIIIIIIIIIIIIIIIII',
  'IIIIaIIIaIIIIIaIIIIIII',
  'm....................e',
  'I....................I',
  'IIIIIIIaIIIIIIIIaIIIII',
  'IIIIIIIIIIIIIIIIIIIIII',
];
export const CORRIDOR_START = { x: 1, y: 2, dir: 'right' };
export const CORRIDOR_GOAL = { x0: 20, y0: 2, x1: 20, y1: 3 };
/** One beat of the rotation (the stakeout photos show it). */
export const CORRIDOR_BEAT = 900;
export const CORRIDOR_GUARDS = [
  // walks the west half and back, pausing at each end
  { id: 'g_west', look: 'guard', kind: 'patrol', path: [[6, 2], [12, 2]], stepMs: 300, wait: 1200 },
  // stands in the south alcove: looks up the hall for two beats, then at the walls for two
  { id: 'g_east', look: 'guard', kind: 'post', x: 16, y: 4, dirs: ['up', 'up', 'left', 'right'], beatMs: CORRIDOR_BEAT, cone: { length: 4, spread: 1.1 } },
];

// ── 3. The yacht ──
// ~ open sea · w shallow water (swim) · = quay / deck planks · g gangway
// I hull wall · . vault floor · V vault case · m back to the harbour · e corridor door
export const YACHT_ROWS = [
  '~~~~~~~~~~~~~~~~~~',
  '~~~~~~~~~IIIIIIII~',
  '==~wwwww~IVVVVVVI~',
  '==wwwwwww I......I~'.replace(' ', ''),
  '==wwwwwwwI......I~',
  'm=wwwwwwwIIII.III~',
  'e=wwwwwww========~',
  '==wwwwwww========~',
  '==ggggggg========~',
  '==wwwwwww========~',
  '~~~~~~~~~~~~~~~~~~',
];
export const YACHT_ENTRY = { x: 1, y: 6, dir: 'right' };   // stepped out of the corridor door
export const YACHT_QUAY = { x: 1, y: 7, dir: 'right' };    // where a retry starts
export const YACHT_GOAL = { x0: 13, y0: 5, x1: 13, y1: 5 }; // the vault door
export const VAULT_FLOOR = { x0: 10, y0: 3, x1: 15, y1: 4 };
export const COLLECTOR_AT = { x: 13, y: 3 };
export const YACHT_GUARDS = [
  // on deck at the head of the gangway, watching it (and only it)
  { id: 'g_deck', look: 'guard', kind: 'post', x: 10, y: 8, dirs: ['left'], beatMs: 1000, cone: { length: 5, spread: 0.7 } },
];

const doorAt = (rows, ch) => {
  for (let y = 0; y < rows.length; y++) { const x = rows[y].indexOf(ch); if (x >= 0) return { x, y }; }
  return null;
};

export function buildCasino({ exit }) {
  const { w, h, ground, objects } = paint(CASINO_ROWS, {
    I: [G.INWALL], '.': [G.RUG], ',': [G.CARPET], F: [G.RUG, O.FELT], S: [G.RUG, O.SLOT], k: [G.RUG, O.COUNTER],
    p: [G.RUG, O.FLOWERPOT], m: [G.DOORMAT], d: [G.DOORMAT],
  });
  const props = [];
  CASINO_ROWS.forEach((row, y) => [...row].forEach((ch, x) => {
    if (ch === 'F') props.push({ id: `c3_felt_${x}_${y}`, x, y, kind: 'felt', action: 'story', name: T.felt });
    if (ch === 'S') props.push({ id: `c3_slot_${x}_${y}`, x, y, kind: 'slot', action: 'story', name: T.slots });
  }));
  const m = doorAt(CASINO_ROWS, 'm'), d = doorAt(CASINO_ROWS, 'd');
  return finalizeWorld({
    id: 'casino', name: T.casino.name, interior: true, outside: G.INWALL, region: 'france', town: 'monaco',
    w, h, ground, objects, buildings: [], signs: [], npcs: [], duelists: [], ferries: [], stickers: [], props,
    zones: zone(T.casino.zone, w, h),
    doors: [
      { ...m, to: { map: 'world', ...exit } },
      { ...d, gate: 'c3_staff', to: { map: 'staff_corridor', ...CORRIDOR_START } },
    ],
    restStops: [],
    spawn: { ...CASINO_ENTRY }, entry: { ...CASINO_ENTRY },
  });
}

export function buildCorridor() {
  const { w, h, ground, objects } = paint(CORRIDOR_ROWS, {
    I: [G.INWALL], '.': [G.FLOOR], a: [G.FLOOR], m: [G.DOORMAT], e: [G.DOORMAT],
  });
  return finalizeWorld({
    id: 'staff_corridor', name: T.corridor.name, interior: true, outside: G.INWALL, region: 'france', town: 'monaco',
    w, h, ground, objects, buildings: [], signs: [], npcs: [], duelists: [], ferries: [], stickers: [], props: [],
    zones: zone(T.corridor.zone, w, h),
    doors: [
      { ...doorAt(CORRIDOR_ROWS, 'm'), gate: 'c3_corridor_back', to: { map: 'casino', ...CASINO_STAFF } },
      { ...doorAt(CORRIDOR_ROWS, 'e'), gate: 'c3_corridor_out', to: { map: 'yacht', ...YACHT_ENTRY } },
    ],
    restStops: [],
    spawn: { ...CORRIDOR_START }, entry: { ...CORRIDOR_START },
  });
}

export function buildYacht({ exit }) {
  const { w, h, ground, objects } = paint(YACHT_ROWS, {
    '~': [G.DEEP], w: [G.WATER], '=': [G.PIER], g: [G.BRIDGE_H], I: [G.INWALL], '.': [G.FLOOR], V: [G.FLOOR, O.VAULT],
    m: [G.DOORMAT], e: [G.DOORMAT],
  });
  const props = [];
  YACHT_ROWS.forEach((row, y) => [...row].forEach((ch, x) => {
    if (ch === 'V') props.push({ id: `c3_vault_${x}`, x, y, kind: 'vault', action: 'story', name: T.vault });
  }));
  return finalizeWorld({
    id: 'yacht', name: T.yacht.name, interior: true, sky: true, outside: G.DEEP, region: 'france', town: 'monaco',
    w, h, ground, objects, buildings: [], signs: [], npcs: [], duelists: [], ferries: [], stickers: [], props,
    zones: zone(T.yacht.zone, w, h),
    doors: [
      { ...doorAt(YACHT_ROWS, 'm'), to: { map: 'world', ...exit } },
      { ...doorAt(YACHT_ROWS, 'e'), gate: 'c3_yacht_back', to: { map: 'staff_corridor', x: 20, y: 3, dir: 'left' } },
    ],
    restStops: [],
    spawn: { ...YACHT_QUAY }, entry: { ...YACHT_QUAY },
  });
}
