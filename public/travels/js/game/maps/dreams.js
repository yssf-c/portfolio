// ═══════════════════════════════════════════════
// THE FRIDGE DREAMS (Chapter 6) — four small maps, one
// per magnet; the fifth dream is the Arena (./arena.js),
// empty and dark. Each is a town Youssef already knows,
// bent out of shape (js/game/dreams.js holds the rules,
// data/story/ch6.js the words). Pure: finalizeWorld like
// every other map. No doors: a dream ends by waking.
//
//   dream_coxbay     the beach under a sky of whales; the bonfire at the far end
//   dream_hopewell   the seabed upside down: the lighthouse on top, the car below
//   dream_amsterdam  three banks, five bridges, up is down
//   dream_tangier    the Kasbah lanes climbing from the strait to the gate
// ═══════════════════════════════════════════════

import { G, O } from '../tiles.js';
import { finalizeWorld } from '../world/finalize.js';
import { CH6_MAP_TEXT as T } from '../../../data/story/ch6.js';

function paint(id, rows, code) {
  const h = rows.length, w = rows[0].length;
  const ground = new Uint8Array(w * h);
  const objects = new Uint8Array(w * h);
  rows.forEach((row, y) => {
    if (row.length !== w) throw new Error(`${id}: row ${y} is ${row.length} wide, not ${w}`);
    [...row].forEach((ch, x) => {
      const c = code[ch];
      if (!c) throw new Error(`${id}: unknown tile '${ch}'`);
      ground[y * w + x] = c[0];
      if (c[1]) objects[y * w + x] = c[1];
    });
  });
  return { w, h, ground, objects };
}
const find = (rows, ch) => {
  const out = [];
  rows.forEach((row, y) => [...row].forEach((c, x) => { if (c === ch) out.push({ x, y }); }));
  return out;
};

// ── Cox Bay: s sky · ~ sea · . sand · d driftwood · B bonfire ──
export const COXBAY_ROWS = [
  'ssssssssssssssssssssssssssssssssssssssssssss',
  'ssssssssssssssssssssssssssssssssssssssssssss',
  'ssssssssssssssssssssssssssssssssssssssssssss',
  'ssssssssssssssssssssssssssssssssssssssssssss',
  '~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
  '............................................',
  '.......d...........d................d.......',
  '...........................................B',
  '..............d...........d.................',
  '............................................',
  '~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
  '~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
];
export const COXBAY_START = { x: 1, y: 7, dir: 'right' };
export const COXBAY_FIRE = { x: 43, y: 7 };
export const COXBAY_GOAL = { x0: 41, y0: 6, x1: 42, y1: 8 };
export const COXBAY_BEACH = [5, 9]; // the sand rows the star tide rolls over

// ── Hopewell, upside down: R red rock · . seabed · A sea stack · L the lighthouse · r the road below ──
export const HOPEWELL_ROWS = [
  'RRRRRRRRRRRRRRR',
  'RRRRRR.L.RRRRRR',
  'RR...........RR',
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
  'RAAAAAAAAAA...R',
  'R.............R',
  'R.............R',
  'R...AAAAAAAAAAR',
  'R.............R',
  'RrrrrrrrrrrrrrR',
  'RRRRRRRRRRRRRRR',
];
export const HOPEWELL_START = { x: 7, y: 2, dir: 'down' };
export const HOPEWELL_LIGHT = { x: 7, y: 1 };
export const HOPEWELL_GOAL = { x0: 1, y0: 18, x1: 13, y1: 18 };

// ── Amsterdam: ~ canal · . bank · = bridge · b bicycle ──
export const AMSTERDAM_ROWS = [
  '~~~~~~~~~~~~~~',
  '~............~',
  '~..b......b..~',
  '~............~',
  '~~~=~~~=~~=~~~',
  '~............~',
  '~.b........b.~',
  '~............~',
  '~~~~~=~~~=~~~~',
  '~............~',
  '~...b....b...~',
  '~............~',
  '~~~~~~~~~~~~~~',
];
export const AMSTERDAM_START = { x: 6, y: 2, dir: 'down' };

// ── Tangier: W wall · . lane · ~ the strait · l lamp (in the wall, by the lane that goes on) ──
export const TANGIER_ROWS = [
  'WWWWWWWWWWWWWWWWW',
  'WWWWWWWW.WWWWWWWW',
  'WWWWWWWW.lWWWWWWW',
  'WWW.WWWW.WWWW.WWW',
  'WWW.WWWW.WWWW.WWW',
  'WW.............WW',
  'WWW.WWWWWWWWWWWWW',
  'WlW.WWWW.WWWW.WWW',
  'WWW.WWWW.WWWW.WWW',
  'WW.............WW',
  'WWWWWWWWWWWWW.WWW',
  'WWW.WWWW.WWWW.lWW',
  'WWW.WWWW.WWWW.WWW',
  'WW.............WW',
  '~~~~~~~~~~~~~~~~~',
  '~~~~~~~~~~~~~~~~~',
];
export const TANGIER_START = { x: 8, y: 13, dir: 'up' };
export const TANGIER_GOAL = { x0: 8, y0: 1, x1: 8, y1: 1 };
/** The gaps the right lanes pass through (checkpoints, in order). */
export const TANGIER_GAPS = [{ x: 13, y: 10, dir: 'up' }, { x: 3, y: 6, dir: 'up' }, { x: 8, y: 2, dir: 'up' }];
/** The ends of the wrong lanes: they bend back to the strait. */
export const TANGIER_WRONG = [{ x: 3, y: 11 }, { x: 8, y: 11 }, { x: 8, y: 7 }, { x: 13, y: 7 }, { x: 3, y: 3 }, { x: 13, y: 3 }];

const BASE = { interior: true, sky: true, gradeable: true, dream: true, buildings: [], signs: [], npcs: [], duelists: [], ferries: [], stickers: [], props: [], doors: [], restStops: [] };
const zone = (name, sub, w, h, continent) => [{ name, sub, x0: 0, y0: 0, x1: w - 1, y1: h - 1, continent, area: w * h }];

export function buildDreams() {
  const out = {};
  {
    const m = paint('dream_coxbay', COXBAY_ROWS, { s: [G.DEEP], '~': [G.DEEP], '.': [G.SAND], d: [G.SAND, O.DRIFTWOOD], B: [G.SAND, O.BONFIRE] });
    out.dream_coxbay = finalizeWorld({ ...BASE, ...m, id: 'dream_coxbay', name: T.coxbay, outside: G.DEEP, region: 'pacific', town: 'tofino',
      zones: zone(T.coxbay, T.dream, m.w, m.h, 'CANADA'), spawn: { ...COXBAY_START }, entry: { ...COXBAY_START } });
  }
  {
    const m = paint('dream_hopewell', HOPEWELL_ROWS, { R: [G.REDROCK], '.': [G.SEABED], A: [G.SEABED, O.SEASTACK], L: [G.SEABED, O.LANTERN], r: [G.ASPHALT] });
    out.dream_hopewell = finalizeWorld({ ...BASE, ...m, id: 'dream_hopewell', name: T.hopewell, outside: G.REDROCK, region: 'maritimes', town: 'moncton',
      zones: zone(T.hopewell, T.dream, m.w, m.h, 'CANADA'), spawn: { ...HOPEWELL_START }, entry: { ...HOPEWELL_START } });
  }
  {
    const m = paint('dream_amsterdam', AMSTERDAM_ROWS, { '~': [G.WATER], '.': [G.COBBLE], '=': [G.BRIDGE_V], b: [G.COBBLE, O.BIKE] });
    // up is down here (the engine flips the vertical controls); no click-to-walk on a flipped map
    out.dream_amsterdam = finalizeWorld({ ...BASE, ...m, id: 'dream_amsterdam', name: T.amsterdam, outside: G.WATER, region: 'europe', town: 'amsterdam',
      invertControls: 'y', noClickWalk: true,
      zones: zone(T.amsterdam, T.dream, m.w, m.h, 'EUROPE'), spawn: { ...AMSTERDAM_START }, entry: { ...AMSTERDAM_START } });
  }
  {
    const m = paint('dream_tangier', TANGIER_ROWS, { W: [G.WALL], '.': [G.WHITEWASH], '~': [G.DEEP], l: [G.WALL, O.LAMP] });
    out.dream_tangier = finalizeWorld({ ...BASE, ...m, id: 'dream_tangier', name: T.tangier, outside: G.WALL, region: 'morocco', town: 'tangier',
      zones: zone(T.tangier, T.dream, m.w, m.h, 'AFRICA'), spawn: { ...TANGIER_START }, entry: { ...TANGIER_START } });
  }
  return out;
}

/** The Amsterdam bridges as an Euler graph (banks: north, middle, south). */
export function amsterdamGraph() {
  const bridges = find(AMSTERDAM_ROWS, '=').map((p, i) => ({
    id: `d${i + 1}`, x: p.x, y: p.y, axis: 'v',
    a: p.y === 4 ? 'north' : 'middle', b: p.y === 4 ? 'middle' : 'south',
  }));
  return { banks: ['north', 'middle', 'south'], bridges };
}
