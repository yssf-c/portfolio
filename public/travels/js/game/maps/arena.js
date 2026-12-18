// ═══════════════════════════════════════════════
// INTERIORS — THE ARENA, NEW YORK (Chapter 5), four maps:
//
//   concourse  the ring corridor behind the stands: food stands, the
//              way into the bowl (section 112), the street doors, and
//              the staff door the ushers guard after the lockdown.
//   arena      the bowl: the court (lines drawn where the maple meets
//              anything else), the centre-hung scoreboard, the stands
//              (O.SEAT; the renderer seats the crowd on them), the
//              owner's box up top, section 112 by the south aisle.
//   tunnels    the service tunnels: three shot-clock rooms side by side
//              (js/game/shotclock.js). Each room is a serpentine "line"
//              from door to door with switch plates on it; side rooms
//              hang off the line with decoy plates (or nothing).
//   catwalk    a one-tile steel catwalk over the dark, a platform half
//              way, the broadcast booth at the far end (the master
//              switch, Lt. Final Call) and a ladder down to centre court.
//
// Room / plate data lives here with the rooms (plain data: the Node
// driver and the unit tests walk the same routes).
// ═══════════════════════════════════════════════

import { G, O } from '../tiles.js';
import { finalizeWorld } from '../world/finalize.js';
import { CH5_MAP_TEXT as T } from '../../../data/story/ch5.js';

function paint(rows, code) {
  const h = rows.length, w = rows[0].length;
  const ground = new Uint8Array(w * h);
  const objects = new Uint8Array(w * h);
  rows.forEach((row, y) => {
    if (row.length !== w) throw new Error(`arena map: row ${y} is ${row.length} wide, not ${w}`);
    [...row].forEach((ch, x) => {
      const c = code[ch];
      if (!c) throw new Error(`arena map: unknown tile '${ch}'`);
      ground[y * w + x] = c[0];
      if (c[1]) objects[y * w + x] = c[1];
    });
  });
  return { w, h, ground, objects };
}

const zone = (name, sub, w, h) => [{ name, sub, x0: 0, y0: 0, x1: w - 1, y1: h - 1, continent: 'USA', area: w * h }];
const doorAt = (rows, ch) => {
  for (let y = 0; y < rows.length; y++) { const x = rows[y].indexOf(ch); if (x >= 0) return { x, y }; }
  return null;
};
const BASE = { buildings: [], signs: [], npcs: [], duelists: [], ferries: [], stickers: [], restStops: [], region: 'newyork', town: 'newyork' };

// ── 1. The concourse ──
// I wall · . concourse floor · k food counter · P slice counter · C merch cart
// b bench · a into the bowl (section 112) · d staff door · m the street doors
export const CONCOURSE_ROWS = [
  'IIIIIIIIIIIIIIIaIIIIIIIIIIIIIIII',
  'IkkkkPkkI.............IkkCkkkkkI',
  'I.......I.............I........I',
  'I..............................I',
  'I..............................d',
  'I..............................I',
  'I.....b......b........b........I',
  'I..............................I',
  'IIImIIIIIIIIIIIIIIIIIIIIIIIIIIII',
];
export const CONCOURSE_ENTRY = { x: 3, y: 7, dir: 'up' };     // in from the street
export const CONCOURSE_BOWL = { x: 15, y: 1, dir: 'down' };   // back out of the bowl
export const CONCOURSE_STAFF = { x: 29, y: 4, dir: 'right' }; // in front of the ushers
export const USHERS_AT = [{ x: 30, y: 3 }, { x: 30, y: 4 }, { x: 30, y: 5 }];

// ── 2. The bowl ──
// I wall · s stands (steps / aisles) · S seat · o owner's box · f courtside floor
// h court · k painted key / centre circle · B basket stanchion · C scoreboard
// b team bench · v down the south aisle to the concourse
export const ARENA_ROWS = [
  'IIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIII',
  'IsSSSSSSSSSSSIooooooISSSSSSSSSSSsI',
  'IsSSSSSSSSSSSIooooooISSSSSSSSSSSsI',
  'IssssssssssssIIIIIIIIssssssssssssI',
  'IsSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSsI',
  'IssssssssssssssssssssssssssssssssI',
  'IffffffffffffffffffffffffffffffffI',
  'IffffffffffffffffffffffffffffffffI',
  'IsSSffhhhhhhhhhhhhhhhhhhhhhhffSSsI',
  'IsSSffhhhhhhhhhhhhhhhhhhhhhhffSSsI',
  'IsSSffhhhhhhhhhhhhhhhhhhhhhhffSSsI',
  'IsSSffkkkkhhhhhhChhhhhhhkkkkffSSsI',
  'IsSSfBkkkkhhhhhhkkhhhhhhkkkkBfSSsI',
  'IsSSffkkkkhhhhhhkkhhhhhhkkkkffSSsI',
  'IsSSffkkkkhhhhhhhhhhhhhhkkkkffSSsI',
  'IsSSffhhhhhhhhhhhhhhhhhhhhhhffSSsI',
  'IsSSffhhhhhhhhhhhhhhhhhhhhhhffSSsI',
  'IsSSffhhhhhhhhhhhhhhhhhhhhhhffSSsI',
  'IffffffffbbbbffffffffbbbbffffffffI',
  'IssssssssssssssssssssssssssssssssI',
  'IsSSSSSSSSSSSSSSssSSSSSSSSSSSSSSsI',
  'IssssssssssssssssssssssssssssssssI',
  'IsSSSSSSSSSSSSSSssSSSSSSSSSSSSSSsI',
  'IIIIIIIIIIIIIIIIssIIIIIIIIIIIIIIII',
  'IIIIIIIIIIIIIIIIvvIIIIIIIIIIIIIIII',
  'IIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIII',
];
export const ARENA_ENTRY = { x: 16, y: 23, dir: 'up' };      // up the south aisle
export const SECTION_112 = [{ x: 14, y: 20 }, { x: 15, y: 20 }]; // the two seats (Youssef, Ace)
export const SEAT_AISLE = { x: 16, y: 20, dir: 'left' };     // where Youssef stands to take his seat
export const OWNERS_BOX = { x: 16, y: 1 };                   // the Collector
export const CENTRE = { x: 16, y: 12 };                      // under the scoreboard (Director Standby)
export const COURT_IN = { x: 16, y: 17, dir: 'up' };         // off the ladder, onto the hardwood
export const MIDCOURT = 16;                                  // the half-court line's column
// light banks over the court (lights out one at a time at game point)
export const LIGHT_BANKS = [{ x: 10, y: 9 }, { x: 23, y: 9 }, { x: 23, y: 16 }, { x: 10, y: 16 }];
export const SCOREBOARD_AT = { x: 16, y: 11 };

// ── 3. The service tunnels: three shot-clock rooms ──
// Built from rectangles: each room's line is four corridor rows joined at
// alternate ends (a serpentine from its entry door to its exit door); side
// rooms are pockets in the bands between, opening off the line by one gap.
const TUN_W = 64, TUN_H = 20;
const ROOM_X = [1, 21, 41];          // each room's first column (19 wide)
const ROWS4 = [2, 7, 12, 17];        // the corridor rows (four-row bands between)
// per room: the plates on the line (lx, row index) and the side rooms
// ({ lx, band: 0|1|2 (between corridor rows k and k+1), from: 'up'|'down', decoy })
const ROOM_SPEC = [
  { dir: 'up', switches: [[9, 2]], pockets: [{ lx: 5, band: 2, from: 'down', decoy: true }, { lx: 12, band: 1, from: 'up', decoy: true }, { lx: 8, band: 0, from: 'down', decoy: false }] },
  { dir: 'down', switches: [[4, 1], [14, 3]], pockets: [{ lx: 6, band: 0, from: 'up', decoy: true }, { lx: 11, band: 1, from: 'down', decoy: true }, { lx: 13, band: 2, from: 'up', decoy: true }, { lx: 3, band: 2, from: 'down', decoy: false }] },
  { dir: 'up', switches: [[15, 3], [3, 2], [12, 0]], pockets: [{ lx: 4, band: 2, from: 'up', decoy: true }, { lx: 9, band: 1, from: 'down', decoy: true }, { lx: 14, band: 1, from: 'up', decoy: true }, { lx: 7, band: 0, from: 'down', decoy: true }] },
];

function buildTunnelGrid() {
  const g = Array.from({ length: TUN_H }, () => Array(TUN_W).fill('I'));
  const carve = (x0, y0, x1, y1, ch = '.') => {
    for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++) for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) g[y][x] = ch;
  };
  const rooms = [];
  ROOM_SPEC.forEach((spec, i) => {
    const x0 = ROOM_X[i], x1 = x0 + 18;
    // 'up' rooms run bottom → top (enter on row 14, leave on row 2), 'down' the other way
    const order = spec.dir === 'up' ? [3, 2, 1, 0] : [0, 1, 2, 3];
    order.forEach((k) => carve(x0, ROWS4[k], x1, ROWS4[k]));
    for (let s = 0; s < 3; s++) {
      // joins alternate ends: the first join on the far (right) side
      const a = ROWS4[order[s]], b = ROWS4[order[s + 1]];
      const x = s % 2 === 0 ? x1 : x0;
      carve(x, a, x, b);
    }
    // close the corridor ends that aren't joins or doors so the serpentine has one way through
    const entryRow = ROWS4[order[0]], exitRow = ROWS4[order[3]];
    if (!(entryRow > 0 && exitRow > 0)) throw new Error('tunnels: bad room order');
    const switches = spec.switches.map(([lx, k]) => ({ x: x0 + lx, y: ROWS4[k] }));
    const decoys = [];
    for (const p of spec.pockets) {
      // a 3×2 side room, walled off from both corridors but for one gap
      const a = ROWS4[p.band], b = ROWS4[p.band + 1];
      const [top, bot, gapY] = p.from === 'up' ? [a + 2, a + 3, a + 1] : [b - 3, b - 2, b - 1];
      carve(x0 + p.lx - 1, top, x0 + p.lx + 1, bot);
      g[gapY][x0 + p.lx] = '.';
      // the far corner, where a plate sits
      const plate = { x: x0 + p.lx + (p.lx % 2 ? 1 : -1), y: p.from === 'up' ? bot : top };
      if (p.decoy) decoys.push(plate);
    }
    // doors: the wall column right of the room, on its exit row
    const door = { x: x1 + 1, y: exitRow };
    g[door.y][door.x] = 'D';
    rooms.push({
      id: `room${i + 1}`,
      entry: { x: x0, y: entryRow, dir: 'right' },
      exit: { x0: x1 + 2, y0: exitRow, x1: x1 + 2, y1: exitRow },
      door: [door],
      switches,
      decoys,
      ms: 24000,
      x0, x1,
    });
  });
  // between rooms the door opens onto the next room's entry row (rooms
  // alternate up / down). The way in (left wall, bottom row) and the
  // ladder up (a short corridor past the last door)
  g[ROWS4[3]][0] = 'm';
  const last = rooms[rooms.length - 1];
  carve(last.x1 + 2, last.exit.y0, TUN_W - 2, last.exit.y0);
  g[last.exit.y0][TUN_W - 1] = 'e';
  return { rows: g.map((r) => r.join('')), rooms };
}

const TUN = buildTunnelGrid();
export const TUNNEL_ROWS = TUN.rows;
export const TUNNEL_ROOMS = TUN.rooms.map(({ x0, x1, ...r }) => r); // eslint-disable-line no-unused-vars
export const TUNNEL_ENTRY = { x: 1, y: ROWS4[3], dir: 'right' };
export const TUNNEL_TOP = { x: TUN_W - 2, y: ROWS4[0], dir: 'right' }; // at the foot of the ladder

// ── 4. The catwalk and the booth ──
// I wall · V the drop (solid) · = grating · . booth floor · K console · W master switch
// e back down to the tunnels · L the ladder down to centre court
export const CATWALK_ROWS = [
  'IIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIII',
  'IVVVVVVVVVVVVVVVVVVVVVVVVVVIIIIIIIIIIIII',
  'IVVVVVVVVVVV===VVVVVVVVVVVVIKK.KK.KKWIII',
  'IVVVVVVVVVVV===VVVVVVVVVVVVI.........III',
  'e==========================..........III',
  'IVVVVVVVVVVV===VVVVVVVVVVVVI........LIII',
  'IVVVVVVVVVVVVVVVVVVVVVVVVVVI.........III',
  'IVVVVVVVVVVVVVVVVVVVVVVVVVVIIIIIIIIIIIII',
  'IIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIII',
];
export const CATWALK_ENTRY = { x: 1, y: 4, dir: 'right' };
export const CATWALK_MID = { x0: 12, y0: 2, x1: 14, y1: 5 };  // the platform over the court
export const FINAL_CALL_AT = { x: 29, y: 4 };                 // between the booth door and the switch
export const BOOTH_IN = { x: 28, y: 4, dir: 'right' };
export const MASTER_SWITCH = { x: 36, y: 2 };

export function buildConcourse({ exit }) {
  const { w, h, ground, objects } = paint(CONCOURSE_ROWS, {
    I: [G.INWALL], '.': [G.CONCRETE], k: [G.CONCRETE, O.COUNTER], P: [G.CONCRETE, O.PIZZA], C: [G.CONCRETE, O.CART],
    b: [G.CONCRETE, O.BENCH], a: [G.DOORMAT], d: [G.DOORMAT], m: [G.DOORMAT],
  });
  const props = [];
  CONCOURSE_ROWS.forEach((row, y) => [...row].forEach((ch, x) => {
    if (ch === 'k' || ch === 'P') props.push({ id: `c5_food_${x}`, x, y, kind: 'food', action: 'story', name: T.concourse });
    if (ch === 'C') props.push({ id: 'c5_merch', x, y, kind: 'merch', action: 'story', name: T.concourse });
  }));
  return finalizeWorld({
    ...BASE, id: 'concourse', name: T.concourse, interior: true, outside: G.INWALL,
    w, h, ground, objects, props,
    zones: zone(T.concourse, T.concourseSub, w, h),
    doors: [
      { ...doorAt(CONCOURSE_ROWS, 'm'), gate: 'c5_street', to: { map: 'world', ...exit } },
      { ...doorAt(CONCOURSE_ROWS, 'a'), gate: 'c5_bowl', to: { map: 'arena', ...ARENA_ENTRY } },
      { ...doorAt(CONCOURSE_ROWS, 'd'), gate: 'c5_staff', to: { map: 'tunnels', ...TUNNEL_ENTRY } },
    ],
    spawn: { ...CONCOURSE_ENTRY }, entry: { ...CONCOURSE_ENTRY },
  });
}

export function buildArena() {
  const { w, h, ground, objects } = paint(ARENA_ROWS, {
    I: [G.INWALL], s: [G.STANDS], S: [G.STANDS, O.SEAT], o: [G.RUG], f: [G.FLOOR], h: [G.HARDWOOD], k: [G.PAINT],
    B: [G.FLOOR, O.STANCHION], C: [G.HARDWOOD, O.SCOREBOARD], b: [G.FLOOR, O.BENCH], v: [G.DOORMAT],
  });
  const props = SECTION_112.map((p, i) => ({ id: `c5_seat${i}`, ...p, kind: 'seat', action: 'story', name: T.arenaSub }));
  props.push({ id: 'c5_board', ...SCOREBOARD_AT, kind: 'scoreboard', action: 'story', name: T.arena });
  const doors = [];
  ARENA_ROWS.forEach((row, y) => [...row].forEach((ch, x) => { if (ch === 'v') doors.push({ x, y, gate: 'c5_aisle', to: { map: 'concourse', ...CONCOURSE_BOWL } }); }));
  const world = finalizeWorld({
    ...BASE, id: 'arena', name: T.arena, interior: true, outside: G.INWALL,
    w, h, ground, objects, props, doors,
    zones: zone(T.arena, T.arenaSub, w, h),
    spawn: { ...ARENA_ENTRY }, entry: { ...ARENA_ENTRY },
  });
  world.midcourt = MIDCOURT;
  world.crowdGap = new Set(SECTION_112.map((p) => p.y * w + p.x)); // our two seats stay empty
  return world;
}

export function buildTunnels() {
  const { w, h, ground, objects } = paint(TUNNEL_ROWS, {
    I: [G.SERVICE], '.': [G.CONCRETE], D: [G.CONCRETE], m: [G.DOORMAT], e: [G.DOORMAT],
  });
  return finalizeWorld({
    ...BASE, id: 'tunnels', name: T.tunnels, interior: true, outside: G.SERVICE,
    w, h, ground, objects, props: [],
    zones: zone(T.tunnels, T.tunnelsSub, w, h),
    doors: [
      { ...doorAt(TUNNEL_ROWS, 'm'), gate: 'c5_tunnels_back', to: { map: 'concourse', ...CONCOURSE_STAFF } },
      { ...doorAt(TUNNEL_ROWS, 'e'), gate: 'c5_up', to: { map: 'catwalk', ...CATWALK_ENTRY } },
    ],
    spawn: { ...TUNNEL_ENTRY }, entry: { ...TUNNEL_ENTRY },
  });
}

export function buildCatwalk() {
  const { w, h, ground, objects } = paint(CATWALK_ROWS, {
    I: [G.INWALL], V: [G.VOID], '=': [G.GRATE], '.': [G.FLOOR], K: [G.FLOOR, O.CONSOLE], W: [G.FLOOR, O.SWITCH],
    e: [G.DOORMAT], L: [G.DOORMAT],
  });
  const props = [{ id: 'c5_switch', ...MASTER_SWITCH, kind: 'switch', action: 'story', name: T.catwalk }];
  CATWALK_ROWS.forEach((row, y) => [...row].forEach((ch, x) => { if (ch === 'K') props.push({ id: `c5_console_${x}`, x, y, kind: 'console', action: 'story', name: T.catwalk }); }));
  return finalizeWorld({
    ...BASE, id: 'catwalk', name: T.catwalk, interior: true, outside: G.VOID,
    w, h, ground, objects, props,
    zones: zone(T.catwalk, T.catwalkSub, w, h),
    doors: [
      { ...doorAt(CATWALK_ROWS, 'e'), gate: 'c5_down', to: { map: 'tunnels', ...TUNNEL_TOP, dir: 'left' } },
      { ...doorAt(CATWALK_ROWS, 'L'), gate: 'c5_court', to: { map: 'arena', ...COURT_IN } },
    ],
    spawn: { ...CATWALK_ENTRY }, entry: { ...CATWALK_ENTRY },
  });
}
