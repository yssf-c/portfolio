// ═══════════════════════════════════════════════
// WORLD — The handcrafted overworld.
//
// Pure module (no DOM): builds the tile grid,
// towns, routes, NPCs, signs, sticker capsules,
// props and A7III photo spots deterministically, so the browser and the unit
// tests see exactly the same world.
//
// Layout (west → east):
//   Vancouver Island │ BC coast │ Rockies │ Ottawa ·
//   Montreal · Quebec · Moncton · Halifax │ Atlantic
//   isle │ Iberia · France · Alps · Italy · Riviera │
//   Strait of Gibraltar │ Morocco
// ═══════════════════════════════════════════════

import { G, O, groundSolid, objectSolid, isWaterGround } from './tiles.js';

export const WORLD_W = 136;
export const WORLD_H = 80;

// ── Seeded RNG (mulberry32) — same world every load ──
function makeRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Cheap deterministic per-tile hash in [0,1)
export function tileHash(x, y, salt = 0) {
  let h = (x * 374761393 + y * 668265263 + salt * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// ─── Sticker placements (id = asset basename) ───
// clue: shown on the Stickerdex silhouette
export const STICKER_SPOTS = [
  { id: 'vancouver',   x: 23, y: 22, area: 'Pacific Coast',    clue: 'Far west, on the mainland across the strait.' },
  { id: 'nanaimo',     x: 9,  y: 19, area: 'Vancouver Island', clue: 'North of the island, where the ferry lands.' },
  { id: 'tofino',      x: 5,  y: 29, area: 'Vancouver Island', clue: 'Surf beach on the island\'s wild west coast.' },
  { id: 'montreal',    x: 57, y: 33, area: 'Eastern Canada',   clue: 'One town east of home, by the canal.' },
  { id: 'quebec_city', x: 64, y: 17, area: 'Eastern Canada',   clue: 'North across the river, behind old walls.' },
  { id: 'moncton',     x: 68, y: 33, area: 'The Maritimes',    clue: 'East of Montreal, near the red-rock tides.' },
  { id: 'halifax',     x: 73, y: 46, area: 'The Maritimes',    clue: 'Atlantic harbour with a lighthouse.' },
  { id: 'amsterdam',   x: 106, y: 7, area: 'Northern Europe',  clue: 'Northernmost town, ringed by canals.' },
  { id: 'paris',       x: 99, y: 19, area: 'France',           clue: 'Under the Eiffel Tower, north of the Pyrenees.' },
  { id: 'interlaken',  x: 112, y: 22, area: 'Swiss Alps',      clue: 'Between the snowy peaks.' },
  { id: 'lucerne',     x: 118, y: 15, area: 'Swiss Alps',      clue: 'A lakeside town high in the Alps.' },
  { id: 'lake_como',   x: 125, y: 25, area: 'Northern Italy',  clue: 'On the shore of a long alpine lake.' },
  { id: 'milan',       x: 124, y: 33, area: 'Northern Italy',  clue: 'The cathedral piazza south of the lakes.' },
  { id: 'la_spezia',   x: 128, y: 45, area: 'Italian Riviera', clue: 'Colourful cliff houses on Italy\'s coast.' },
  { id: 'cannes',      x: 108, y: 38, area: 'Côte d\'Azur',    clue: 'Follow the red carpet on the Riviera.' },
  { id: 'nice',        x: 113, y: 38, area: 'Côte d\'Azur',    clue: 'Palm promenade in the middle of the Riviera.' },
  { id: 'monaco',      x: 118, y: 38, area: 'Côte d\'Azur',    clue: 'A tiny harbour full of yachts.' },
  { id: 'barcelona',   x: 100, y: 47, area: 'Spain',           clue: 'Terracotta plaza on Spain\'s east coast.' },
  { id: 'malaga',      x: 93, y: 55, area: 'Andalusia',        clue: 'South coast of Spain, west side.' },
  { id: 'nerja',       x: 100, y: 55, area: 'Andalusia',       clue: 'White village beside a waterfall cove.' },
  { id: 'larache',     x: 91, y: 69, area: 'Morocco',          clue: 'Atlantic medina, south of the strait.' },
  { id: 'rabat',       x: 92, y: 76, area: 'Morocco',          clue: 'Southernmost kasbah on the coast.' },
];

export const SPAWN = { x: 44, y: 35 };

// Where Youssef wakes up after RIVAL FATE's duel: the cobbled apron right
// under the Ottawa Ortho Clinic's door (47, 41), next to DR. SAMI (48, 42).
export const CLINIC_SPAWN = { x: 47, y: 42, dir: 'right' }; // facing DR. SAMI

export function buildWorld() {
  const W = WORLD_W, H = WORLD_H;
  const ground = new Uint8Array(W * H).fill(G.DEEP);
  const objects = new Uint8Array(W * H);
  const rnd = makeRng(0x7a11e15);
  const idx = (x, y) => y * W + x;
  const inB = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
  const getG = (x, y) => (inB(x, y) ? ground[idx(x, y)] : G.DEEP);
  const setG = (x, y, t) => { if (inB(x, y)) ground[idx(x, y)] = t; };
  const getO = (x, y) => (inB(x, y) ? objects[idx(x, y)] : O.NONE);
  const setO = (x, y, t) => { if (inB(x, y)) objects[idx(x, y)] = t; };
  const isLand = (x, y) => !isWaterGround(getG(x, y));

  // ── Shape helpers ──
  function fillPoly(pts, fn) {
    let minY = Infinity, maxY = -Infinity;
    for (const [, py] of pts) { minY = Math.min(minY, py); maxY = Math.max(maxY, py); }
    for (let y = Math.max(0, Math.floor(minY)); y <= Math.min(H - 1, Math.ceil(maxY)); y++) {
      const cy = y + 0.5;
      const xs = [];
      for (let i = 0; i < pts.length; i++) {
        const [x1, y1] = pts[i];
        const [x2, y2] = pts[(i + 1) % pts.length];
        if ((y1 <= cy && y2 > cy) || (y2 <= cy && y1 > cy)) {
          xs.push(x1 + ((cy - y1) / (y2 - y1)) * (x2 - x1));
        }
      }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        for (let x = Math.max(0, Math.ceil(xs[k] - 0.5)); x <= Math.min(W - 1, Math.floor(xs[k + 1] - 0.5)); x++) fn(x, y);
      }
    }
  }
  function rect(x0, y0, x1, y1, fn) {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (inB(x, y)) fn(x, y);
  }
  function ellipse(cx, cy, rx, ry, fn, jitter = 0) {
    rect(Math.floor(cx - rx - 1), Math.floor(cy - ry - 1), Math.ceil(cx + rx + 1), Math.ceil(cy + ry + 1), (x, y) => {
      const dx = (x - cx) / rx, dy = (y - cy) / ry;
      const j = jitter ? (tileHash(x, y, 7) - 0.5) * jitter : 0;
      if (dx * dx + dy * dy <= 1 + j) fn(x, y);
    });
  }
  // Thick polyline (used for rivers)
  function stroke(points, width, fn) {
    for (let i = 0; i + 1 < points.length; i++) {
      const [x0, y0] = points[i], [x1, y1] = points[i + 1];
      const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 2;
      for (let s = 0; s <= steps; s++) {
        const px = x0 + ((x1 - x0) * s) / steps, py = y0 + ((y1 - y0) * s) / steps;
        rect(Math.round(px - width / 2), Math.round(py - width / 2), Math.round(px - width / 2) + width - 1, Math.round(py - width / 2) + width - 1, fn);
      }
    }
  }

  // ═══ 1. LANDMASSES ═══
  const land = (t) => (x, y) => setG(x, y, t);
  // Vancouver Island
  fillPoly([[3, 13], [8, 11], [12, 13], [13, 18], [13, 26], [14, 34], [14, 42], [13, 47], [10, 49], [6, 47], [4, 42], [3, 35], [2, 26], [3, 18]], land(G.GRASS_DARK));
  // North America
  fillPoly([[18, 3], [44, 2], [70, 3], [77, 6], [78, 11], [76, 18], [77, 24], [78, 32], [78, 40], [78, 49], [75, 52], [66, 55], [56, 59], [44, 61], [32, 60], [24, 57], [20, 52], [19, 44], [18, 36], [19, 28], [18, 20], [17, 12]], land(G.GRASS));
  // Mid-Atlantic stepping-stone isle
  ellipse(82.8, 46.5, 2.6, 3, land(G.SAND), 0.2);
  // Europe (France, Iberia, Alps, Italy)
  fillPoly([[91, 4], [100, 3], [112, 2], [135, 2], [135, 40], [134, 46], [132, 52], [134, 58], [131, 62], [127, 58], [125, 50], [124, 43], [118, 43], [110, 43], [105, 43], [106, 48], [105, 54], [102, 58], [94, 58], [88, 57], [87, 50], [88, 38], [92, 36], [93, 33], [90, 30], [89, 22], [90, 14], [92, 8]], land(G.GRASS));
  // Corsica (scenery)
  ellipse(115, 51, 2, 3.2, land(G.DRY), 0.3);
  // Morocco
  fillPoly([[86, 62], [92, 61.4], [100, 61.4], [110, 62], [120, 64], [123, 70], [120, 80], [85, 80], [85, 70]], land(G.DESERT));

  // ═══ 2. BIOMES ═══
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (!isLand(x, y)) continue;
      if (x < 28) setG(x, y, G.GRASS_DARK);
      else if (x >= 88 && x < 136) {
        if (y >= 61) setG(x, y, G.DESERT);
        else if (y >= 38 || (x >= 124 && y >= 29)) setG(x, y, G.DRY);
        else if (x >= 108 && y >= 12 && y <= 28) setG(x, y, G.SNOW);
        else setG(x, y, G.GRASS);
      }
    }
  }
  // Atlantic isle keeps a grassy middle
  ellipse(82.8, 46.5, 1.3, 1.6, land(G.GRASS));

  // ═══ 3. WATER FEATURES ═══
  const water = (x, y) => { setG(x, y, G.WATER); setO(x, y, O.NONE); };
  // Ottawa River → St. Lawrence
  stroke([[34, 26], [46, 25], [55, 26], [61, 24], [68, 19], [74, 14], [80, 11]], 2, water);
  stroke([[62, 23], [68, 18], [74, 13], [80, 10]], 2, water);
  // Lake Ontario
  ellipse(47, 51.5, 8, 3, water, 0.15);
  // Bay of Fundy lagoon (Hopewell Rocks)
  ellipse(66, 41, 3.6, 1.6, water);
  // Lake Lucerne & Lake Como
  ellipse(120.5, 10, 3.2, 1.3, water);
  ellipse(130, 23, 1.4, 4.2, water);
  // Montreal's canal
  rect(53, 31, 60, 31, water);
  // Amsterdam canals (concentric rings)
  rect(101, 5, 111, 5, water);
  rect(101, 9, 111, 9, water);
  rect(101, 5, 101, 9, water);
  rect(111, 5, 111, 9, water);

  // Shallow coastal shelf around every landmass
  const shelf = [];
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (getG(x, y) !== G.DEEP) continue;
      let near = false;
      for (let dy = -2; dy <= 2 && !near; dy++) for (let dx = -2; dx <= 2; dx++) {
        if (Math.abs(dx) + Math.abs(dy) <= 2 && isLand(x + dx, y + dy)) { near = true; break; }
      }
      if (near) shelf.push([x, y]);
    }
  }
  for (const [x, y] of shelf) setG(x, y, G.WATER);
  // Open-water channels either side of the Atlantic isle
  rect(79, 41, 79, 52, water);
  rect(86, 41, 87, 52, water);

  // ═══ 4. BEACHES ═══
  const beachRegion = (x, y) =>
    (x <= 8 && y >= 24 && y <= 36) ||            // Tofino surf
    (x <= 14 && y >= 44) ||                        // Victoria shore
    (x >= 74 && x <= 78 && y >= 45 && y <= 52) || // Halifax surf
    (x >= 104 && x <= 124 && y >= 40 && y <= 43) || // Riviera
    (x >= 88 && x <= 105 && y >= 54 && y <= 58) ||  // Costa del Sol
    (x >= 102 && x <= 106 && y >= 44 && y <= 52) || // Barcelona
    (x >= 85 && x <= 90 && y >= 64);               // Moroccan Atlantic
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!isLand(x, y) || !beachRegion(x, y)) continue;
    const g = getG(x, y);
    if (g === G.SAND) continue;
    let coast = false;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (getG(x + dx, y + dy) === G.WATER) coast = true;
    if (coast) setG(x, y, G.SAND);
  }

  // ═══ 5. MOUNTAINS ═══
  // Rockies — a wall with a single pass at y 30–33
  for (let y = 3; y <= 59; y++) {
    for (let x = 28; x <= 33; x++) {
      if (!isLand(x, y)) continue;
      const mid = Math.abs(x - 30.5);
      const r = tileHash(x, y, 3);
      if (y >= 30 && y <= 33) continue;
      setG(x, y, mid < 1.2 && r > 0.25 ? G.PEAK : G.MOUNTAIN);
    }
  }
  // Pyrenees between France and Spain, open at both coasts
  for (let x = 92; x <= 103; x++) for (let y = 34; y <= 37; y++) {
    if (!isLand(x, y)) continue;
    setG(x, y, y === 35 || y === 36 ? (tileHash(x, y, 5) > 0.4 ? G.PEAK : G.MOUNTAIN) : G.MOUNTAIN);
  }
  // Alpine peak clusters
  const peaks = [[109, 12, 2, 1.6], [114, 27, 2.4, 1.2], [110, 17, 1.4, 1.4], [116, 22, 1.4, 1.6], [124, 13, 1.6, 1.4], [127, 18, 1.4, 1.4], [119, 25, 1.8, 1.2], [133, 14, 2, 3], [113, 11, 1.4, 1]];
  for (const [cx, cy, rx, ry] of peaks) {
    ellipse(cx, cy, rx + 0.8, ry + 0.8, (x, y) => { if (isLand(x, y)) setG(x, y, G.MOUNTAIN); }, 0.3);
    ellipse(cx, cy, rx, ry, (x, y) => { if (isLand(x, y)) setG(x, y, G.PEAK); }, 0.3);
  }
  // Atlas mountains
  for (const [cx, cy, rx, ry] of [[110, 72, 5, 2.5], [117, 69, 2.5, 1.8], [104, 77, 3, 1.6]]) {
    ellipse(cx, cy, rx, ry, (x, y) => { if (isLand(x, y)) setG(x, y, G.MOUNTAIN); }, 0.35);
    ellipse(cx, cy, rx * 0.45, ry * 0.45, (x, y) => { if (isLand(x, y)) setG(x, y, G.PEAK); }, 0.2);
  }
  // Hopewell red rocks rimming the Fundy lagoon
  for (let x = 62; x <= 70; x++) {
    for (const y of [39, 43]) if (isLand(x, y) && tileHash(x, y, 9) > 0.15) setG(x, y, G.REDROCK);
  }

  // ═══ 6. VEGETATION ═══
  const treeFor = (x, y) => {
    const g = getG(x, y);
    if (g === G.GRASS_DARK) return O.PINE;
    if (g === G.SNOW) return O.SNOWPINE;
    if (g === G.DRY) return tileHash(x, y, 11) > 0.5 ? O.OLIVE : O.PALM;
    if (g === G.DESERT) return O.PALM;
    if (g === G.SAND) return O.PALM;
    return tileHash(x, y, 12) > 0.45 ? O.OAK : O.PINE;
  };
  const openGround = (g) => g === G.GRASS || g === G.GRASS_DARK || g === G.DRY || g === G.SNOW || g === G.DESERT;
  // Forest density varies by region
  const density = (x, y) => {
    if (x < 28) return 0.5;                     // Pacific rainforest
    if (x < 78 && y < 12) return 0.55;          // boreal north
    if (x < 78 && y > 54) return 0.4;
    if (x < 78) return 0.22;
    if (y >= 61) return 0.05;                   // desert: scattered palms
    if (getG(x, y) === G.SNOW) return 0.2;
    if (y >= 38) return 0.1;
    return 0.16;
  };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!openGround(getG(x, y))) continue;
    const n = (tileHash(x >> 2, y >> 2, 21) + tileHash(x, y, 22)) / 2;
    if (n < density(x, y)) setO(x, y, treeFor(x, y));
  }
  // Rocks & bushes for texture
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (getO(x, y) || !openGround(getG(x, y))) continue;
    const r = tileHash(x, y, 31);
    if (r < 0.012) setO(x, y, O.ROCK);
    else if (r < 0.03 && getG(x, y) !== G.DESERT && getG(x, y) !== G.SNOW) setO(x, y, O.BUSH);
  }
  // Flower meadows
  const meadow = (cx, cy, rx, ry, t = G.FLOWERS) => ellipse(cx, cy, rx, ry, (x, y) => {
    if (openGround(getG(x, y)) && tileHash(x, y, 41) > 0.35) { setG(x, y, t); setO(x, y, O.NONE); }
  }, 0.4);
  meadow(37, 36, 2.5, 2);
  meadow(53, 39, 2, 1.5);
  meadow(96, 27, 2.5, 2);
  meadow(116, 32, 2, 1.4);
  meadow(20, 33, 1.6, 1.6);

  // ═══ 7. TALL GRASS PATCHES (encounters) ═══
  const tallPatches = [
    [25, 29, 2.4, 1.6], [8, 37, 1.6, 2.4], [6, 23, 1.6, 1.4], [36, 29, 2.2, 1.6], [37, 39, 2, 1.6],
    [50, 30, 1.4, 1.2], [62, 36, 2, 1.4], [61, 29, 1.6, 1.2], [70, 27, 2, 1.4], [74, 39, 1.4, 2],
    [56, 21, 2, 1.6], [96, 41, 2.4, 1.6], [92, 51, 1.6, 2], [104, 15, 1.4, 1.6], [97, 12, 2.2, 1.4],
    [121, 27, 1.6, 1.4], [116, 34, 2, 1.2], [96, 70, 2.2, 1.6], [100, 74, 2, 1.6], [42, 42, 2.4, 1.6],
    [83, 46, 1.2, 0.9],
    // Verges along Route 1 through the Rockies pass + an alpine meadow east
    // of Interlaken, so goats, elk, pikas & marmots have grass to hide in
    [30, 30, 2.2, 0.6], [30, 33, 2.2, 0.6], [120, 20, 1.8, 1.0],
  ];
  for (const [cx, cy, rx, ry] of tallPatches) {
    ellipse(cx, cy, rx, ry, (x, y) => {
      const g = getG(x, y);
      if (openGround(g) || g === G.FLOWERS || g === G.SAND) { setG(x, y, G.TALL); setO(x, y, O.NONE); }
    }, 0.35);
  }

  // ═══ 8. TOWNS ═══
  const buildings = [];
  const clearArea = (x0, y0, x1, y1, base) => rect(x0, y0, x1, y1, (x, y) => {
    if (isWaterGround(getG(x, y)) && getG(x, y) !== G.DEEP) return; // keep canals/shore
    if (getG(x, y) === G.DEEP) return;
    if (base !== undefined) setG(x, y, base);
    setO(x, y, O.NONE);
  });
  const plaza = (x0, y0, x1, y1, t = G.COBBLE) => rect(x0, y0, x1, y1, (x, y) => {
    if (!isWaterGround(getG(x, y))) { setG(x, y, t); setO(x, y, O.NONE); }
  });
  const building = (x, y, w, h, style, extra = {}) => {
    buildings.push({ x, y, w, h, style, ...extra });
    rect(x, y, x + w - 1, y + h - 1, (bx, by) => { setO(bx, by, O.NONE); if (isWaterGround(getG(bx, by))) setG(bx, by, G.COBBLE); });
  };
  const obj = (x, y, t) => setO(x, y, t);
  const lamps = (...pts) => pts.forEach(([x, y]) => setO(x, y, O.LAMP));

  // — OTTAWA (Home Town) —
  clearArea(38, 27, 51, 39, G.GRASS);
  plaza(41, 32, 48, 36);
  building(42, 27, 5, 4, 'parliament', { name: 'Parliament Hill', info: 'The Peace Tower rises over Parliament Hill. Home base for every quest.' });
  // `comeback` = the step of The Comeback (2026 → 2027) this place advances
  // once Youssef is in the walking boot (main.js gates it on state.isInjured).
  building(38, 31, 3, 3, 'na', { variant: 0, name: "Youssef's House", action: 'house', questId: 'ottawa_launch', flag: 'check_house', comeback: 'rehab_rest',
    info: 'All 47 items on the packing list are crossed out. Sony A7III: charged. Beryl AX router: packed. His Magnet Forensics badge hangs by the door, and on the desk the Chess LLM benchmark notes are still grinding through game 300-something.' });
  building(49, 31, 3, 3, 'na', { variant: 1, name: 'NRC & AI Research Lab',
    info: 'Where Youssef built smart-building LLM agents (IEEE EPEC 2025), sped up TrendAI prompt scanning 4× in Rust & Go, and tinkered on Ramelli.' });
  building(38, 36, 3, 3, 'campus', { name: 'uOttawa Graph Lab', action: 'uottawa', questId: 'ottawa_launch', flag: 'visit_uottawa',
    info: 'M.Sc. thesis on the whiteboard: "Minimum Feature Size in Proper Triangulations — a tight logarithmic bound." Next to it, algorithms TA office hours and his M.Sc. thesis draft open in Querno — the local LaTeX editor he built for Mac.' });
  building(49, 36, 3, 3, 'na', { variant: 3, name: 'Ottawa Air Terminal', action: 'terminal', questId: 'the_comeback', flag: 'rebook_2027', comeback: 'rebook_2027',
    info: 'Departures board: AMSTERDAM · NICE · PARIS (2026). The HM02 FLY map works from anywhere — press M.',
    info2027: 'Departures board: PARIS · MILAN · LAKE COMO · LA SPEZIA · INTERLAKEN · LUCERNE · RABAT — SUMMER 2027. The Grand Continental is back on the board. The HM02 FLY map works from anywhere — press M.' });
  lamps([41, 31], [48, 31], [41, 37], [48, 37]);
  obj(43, 37, O.BENCH); obj(46, 37, O.FLOWERPOT);
  // Ottawa Ortho Clinic — south-east of the plaza, just off the road to
  // Toronto. A cobbled apron (45..48, 42) links its door to the road at x 44.
  clearArea(45, 39, 50, 43, G.GRASS);
  building(46, 39, 3, 3, 'clinic', { name: 'Ottawa Ortho Clinic', action: 'clinic', questId: 'the_comeback', flag: 'rehab_physio', comeback: 'rehab_physio',
    info: 'Ottawa Ortho Clinic — Achilles tendon repair, physio & recovery. Home of the comeback.' });
  plaza(45, 42, 48, 42);
  lamps([49, 42]);
  obj(45, 40, O.FLOWERPOT);

  // — VANCOUVER —
  clearArea(19, 17, 27, 26, G.GRASS_DARK);
  plaza(21, 20, 25, 24);
  building(19, 17, 3, 3, 'glass', { variant: 0, info: 'Gleaming glass towers between the mountains and the sea.' });
  building(25, 17, 3, 3, 'glass', { variant: 1 });
  building(19, 23, 2, 3, 'brick', { variant: 2, info: 'Gastown. The steam clock whistles every quarter hour.' });
  building(26, 22, 2, 2, 'na', { variant: 1, name: 'Granville Market', info: 'Granville Island market — the whole crew crawled every stall.' });
  lamps([21, 19], [25, 19], [21, 25]);

  // — NANAIMO —
  clearArea(6, 16, 12, 22, G.GRASS_DARK);
  plaza(8, 18, 11, 20);
  building(6, 16, 2, 2, 'na', { variant: 2, name: 'Nanaimo Bakery', action: 'bakery', questId: 'pacific_crew', flag: 'rate_nanaimo', info: 'A tray of Nanaimo bars. Rating so far: 9/10, 8/10, 10/10...' });
  building(10, 15, 3, 2, 'na', { variant: 0 });
  lamps([7, 20]);

  // — TOFINO (surf beach) —
  clearArea(3, 26, 9, 32);
  plaza(5, 28, 7, 30, G.SAND);
  building(6, 26, 3, 2, 'surfshack', { name: 'Tofino Surf Shack', action: 'surfshack', info: 'Surf shack. Boards for rent — wetsuits optional (the crew chose \'none\'. Not recommended).' });
  obj(4, 26, O.SURFBOARD); obj(4, 31, O.SURFBOARD); obj(8, 31, O.UMBRELLA);
  // Cox Bay bonfire on a little patch of beach sand
  rect(6, 32, 8, 33, (x, y) => { if (isLand(x, y)) { setG(x, y, G.SAND); setO(x, y, O.NONE); } });
  obj(7, 33, O.BONFIRE);

  // — VICTORIA (harbour, no sticker) —
  clearArea(6, 42, 13, 47, G.GRASS_DARK);
  plaza(8, 44, 12, 46);
  building(4, 41, 4, 2, 'legislature', { name: 'BC Legislature', info: 'Victoria\'s harbour lights come on at dusk — fish & chips at Fisherman\'s Wharf.' });
  lamps([8, 44], [12, 44]);

  // — TORONTO (no sticker) —
  clearArea(34, 43, 42, 47, G.GRASS);
  plaza(36, 45, 40, 46);
  building(37, 41, 1, 4, 'cntower', { name: 'CN Tower', info: 'The CN Tower. The squad did the EdgeWalk — 356 m up, hands-free.' });
  building(34, 44, 2, 2, 'brick', { variant: 1, name: 'Kensington Market', info: 'Kensington Market: street food, vintage stalls and too many snacks.' });
  building(41, 41, 2, 2, 'glass', { variant: 2 });

  // — MONTREAL —
  clearArea(53, 28, 61, 36, G.GRASS);
  plaza(54, 32, 60, 35);
  building(53, 28, 3, 3, 'brick', { variant: 0, info: 'Red-brick row houses with winding outdoor staircases.' });
  building(57, 28, 3, 3, 'basilica', { name: 'Notre-Dame', info: 'Twin bell towers watch over Old Montréal.' });
  building(53, 34, 2, 2, 'brick', { variant: 1, name: 'Bagel Bakery', action: 'bagel', info: 'Wood-fired bagels. Sesame, still warm.' });
  building(60, 33, 2, 2, 'brick', { variant: 2 });
  lamps([56, 32], [59, 32]);

  // — QUEBEC CITY —
  clearArea(59, 12, 69, 20, G.GRASS);
  plaza(61, 16, 67, 19);
  building(62, 11, 5, 4, 'chateau', { name: 'Château Frontenac', info: 'Copper roofs over the old walled city. Bonjour!' });
  building(59, 15, 2, 3, 'stone', { variant: 0 });
  building(67, 15, 2, 2, 'stone', { variant: 1 });
  lamps([61, 16], [67, 18]);

  // — MONCTON —
  clearArea(64, 30, 72, 37, G.GRASS);
  plaza(66, 32, 70, 35);
  building(64, 30, 2, 2, 'na', { variant: 3 });
  building(70, 29, 3, 3, 'na', { variant: 1, info: 'Aya\'s place — the kettle is always on for the crew.' });
  building(64, 34, 2, 2, 'na', { variant: 0 });
  lamps([66, 32], [70, 35]);
  // Hopewell flowerpot rocks
  obj(64, 41, O.SEASTACK); obj(67, 40, O.SEASTACK); obj(68, 42, O.SEASTACK);

  // — HALIFAX —
  clearArea(68, 42, 77, 50);
  plaza(70, 44, 75, 47);
  building(68, 42, 3, 2, 'na', { variant: 2 });
  building(73, 41, 3, 2, 'stone', { variant: 0, name: 'Citadel Hill', info: 'Halifax Citadel. The noon gun fires right on time.' });
  building(76, 42, 1, 3, 'lighthouse', { name: 'Lighthouse', action: 'lighthouse', questId: 'maritime_road', flag: 'halifax_surf', info: 'A red-and-white lighthouse keeps watch over the Atlantic.' });
  building(69, 47, 3, 2, 'terminal', { name: 'Harbour Terminal', info: 'HARBOUR TERMINAL — ferries to Europe. Talk to the captain on the pier.' });
  obj(76, 49, O.SURFBOARD); obj(74, 50, O.SURFBOARD);
  lamps([70, 44], [75, 44]);

  // — ATLANTIC PORT (Iberia) —
  clearArea(88, 44, 93, 50, G.DRY);
  plaza(89, 46, 92, 48);
  building(90, 44, 3, 2, 'terminal', { name: 'Atlantic Ferry Port', info: 'ATLANTIC FERRY PORT — boats back to Halifax. Europe starts here!' });
  lamps([89, 46]);

  // — PARIS —
  clearArea(94, 14, 105, 23, G.GRASS);
  plaza(96, 18, 103, 21);
  building(98, 13, 3, 5, 'eiffel', { name: 'Eiffel Tower', info: 'The wrought-iron lattice of the Eiffel Tower. Sunset at Sacré-Cœur is on the 2026 list.' });
  building(94, 15, 3, 3, 'haussmann', { variant: 0 });
  building(102, 15, 3, 3, 'haussmann', { variant: 1, name: 'Boulangerie', action: 'boulangerie', info: 'Fresh baguettes, warm croissants. Paris, Summer 2026.' });
  building(94, 21, 2, 2, 'haussmann', { variant: 2 });
  obj(96, 22, O.BENCH);
  obj(104, 18, O.CAFE_TABLE); // terrasse outside the boulangerie
  lamps([96, 18], [103, 18], [103, 21]);

  // — AMSTERDAM —
  clearArea(100, 3, 112, 11);
  rect(101, 5, 111, 5, water); rect(101, 9, 111, 9, water); rect(101, 5, 101, 9, water); rect(111, 5, 111, 9, water);
  plaza(102, 6, 110, 8);
  building(102, 3, 2, 2, 'dutch', { variant: 0, info: 'Narrow canal houses lean together like old friends.' });
  building(104, 3, 2, 2, 'dutch', { variant: 1 });
  building(108, 3, 2, 2, 'dutch', { variant: 2 });
  building(110, 3, 2, 2, 'dutch', { variant: 3 });
  building(103, 10, 2, 2, 'windmill', { name: 'Windmill', info: 'A windmill turning slowly over the tulip fields.' });
  building(108, 10, 2, 2, 'dutch', { variant: 1 });
  rect(96, 4, 99, 10, (x, y) => { if (isLand(x, y) && (x + y) % 2 === 0) { setG(x, y, G.TULIPS); setO(x, y, O.NONE); } });
  lamps([103, 6], [109, 8]); // kept off the canal bridges
  obj(109, 6, O.BIKE);

  // — INTERLAKEN —
  clearArea(108, 19, 116, 25, G.SNOW);
  plaza(110, 21, 114, 23);
  building(108, 19, 3, 2, 'chalet', { variant: 0, name: 'Alpine Chalet', info: 'A cosy chalet. Next stop (2026): Jungfraujoch — Top of Europe.' });
  building(114, 19, 3, 2, 'chalet', { variant: 1 });
  lamps([110, 21], [114, 23]);

  // — LUCERNE —
  clearArea(114, 12, 123, 17, G.SNOW);
  plaza(116, 14, 120, 16);
  building(114, 12, 3, 2, 'chalet', { variant: 1 });
  building(121, 13, 2, 3, 'tower', { name: 'Water Tower', info: 'The old wooden Chapel Bridge and its stone water tower.' });
  lamps([116, 14], [120, 16]);

  // — LAKE COMO —
  clearArea(122, 21, 128, 28, G.GRASS);
  plaza(123, 23, 127, 26);
  building(122, 21, 2, 2, 'italian', { variant: 0 });
  building(126, 20, 2, 2, 'italian', { variant: 2, name: 'Lakeside Villa', info: 'A villa on the water. The 2026 plan: ferry across Lake Como.' });

  // — MILAN —
  clearArea(119, 29, 129, 36, G.DRY);
  plaza(121, 32, 127, 35);
  building(122, 28, 4, 3, 'duomo', { name: 'Duomo', info: 'A forest of white marble spires. Rooftop climb: Summer 2026.' });
  building(119, 30, 2, 2, 'italian', { variant: 1 });
  building(127, 30, 2, 2, 'italian', { variant: 3 });
  lamps([121, 32], [127, 32]);

  // — LA SPEZIA / Cinque Terre —
  clearArea(125, 41, 133, 48, G.DRY);
  plaza(127, 44, 130, 46);
  building(126, 41, 2, 2, 'italian', { variant: 0 });
  building(128, 41, 2, 2, 'italian', { variant: 2 });
  building(130, 41, 2, 2, 'italian', { variant: 1 });
  building(131, 44, 2, 2, 'italian', { variant: 3, info: 'Pastel houses stacked up the cliff — Cinque Terre trail starts here.' });

  // — CANNES —
  clearArea(105, 35, 110, 41, G.DRY);
  plaza(106, 37, 109, 40);
  rect(107, 39, 108, 41, (x, y) => { if (isLand(x, y)) setG(x, y, G.CARPET); });
  building(106, 34, 3, 2, 'palais', { name: 'Palais des Festivals', info: 'The red carpet steps. Paparazzi not included.' });
  // — NICE —
  clearArea(111, 35, 115, 41, G.DRY);
  plaza(112, 37, 114, 39);
  building(111, 34, 2, 2, 'riviera', { variant: 0, info: 'Pastel façades on the Promenade. Socca for lunch.' });
  building(114, 34, 2, 2, 'riviera', { variant: 1 });
  // — MONACO —
  clearArea(116, 35, 121, 41, G.DRY);
  plaza(117, 37, 120, 39);
  building(116, 34, 3, 2, 'casino', { name: 'Casino', info: 'The famous casino square. Coastal trail to Plage de la Mala nearby.' });
  building(119, 34, 2, 2, 'riviera', { variant: 2 });
  obj(117, 44, O.YACHT); obj(120, 45, O.YACHT); obj(113, 44, O.BOAT);
  lamps([106, 37], [112, 37], [120, 37]);

  // — BARCELONA —
  clearArea(95, 43, 104, 51, G.DRY);
  plaza(97, 45, 102, 49, G.PLAZA);
  building(97, 41, 3, 4, 'sagrada', { name: 'Basílica', info: 'Spires like dripping sandcastles. Sunset picnic at the Bunkers del Carmel.' });
  building(95, 45, 2, 2, 'med', { variant: 0 });
  building(103, 45, 2, 2, 'med', { variant: 1 });
  building(95, 49, 2, 2, 'med', { variant: 2, name: 'Tapas Bar', info: 'Paella night. The pan was the size of a table.' });

  // — MÁLAGA —
  clearArea(89, 52, 96, 57, G.DRY);
  plaza(91, 54, 95, 56, G.PLAZA);
  building(89, 52, 2, 2, 'med', { variant: 1 });
  building(93, 51, 3, 2, 'alcazaba', { name: 'Alcazaba', info: 'Moorish fortress walls above the port. Caminito del Rey is inland.' });
  obj(90, 57, O.UMBRELLA); obj(95, 57, O.UMBRELLA);

  // — NERJA —
  clearArea(98, 52, 104, 57, G.DRY);
  plaza(99, 54, 102, 56, G.PLAZA);
  building(98, 52, 2, 2, 'med', { variant: 0, info: 'Frigiliana-style white lanes and bright blue doors.' });
  building(101, 52, 2, 2, 'med', { variant: 2 });
  rect(103, 53, 104, 55, (x, y) => setG(x, y, G.CLIFF));
  setG(104, 54, G.WATERFALL); setG(104, 55, G.WATERFALL);

  // — TANGIER (no sticker) —
  clearArea(93, 62, 101, 66, G.DESERT);
  plaza(95, 63, 100, 65, G.PLAZA);
  building(93, 62, 2, 2, 'moroccan', { variant: 1, name: 'Tangier Kasbah', info: 'The Kasbah of Tangier, white and blue above the strait.' });
  building(89, 63, 2, 2, 'cave', { name: 'Caves of Hercules', action: 'cave', questId: 'mint_tea_trail', flag: 'hercules_cave', info: 'The Caves of Hercules. From inside, the sea-opening is shaped like Africa.' });
  building(100, 62, 2, 2, 'moroccan', { variant: 0 });

  // — LARACHE —
  clearArea(87, 66, 96, 72, G.DESERT);
  plaza(89, 68, 94, 71, G.PLAZA);
  building(87, 66, 3, 2, 'medina', { name: 'Medina Gate', info: 'Old medina walls glow orange at sunset.' });
  building(92, 66, 2, 2, 'moroccan', { variant: 0, name: 'Mint Tea Stall', action: 'teastall', questId: 'mint_tea_trail', flag: 'larache_tea', info: 'Mint tea, poured from a great height so it foams just right. Restores 25 HP.' });
  obj(91, 67, O.TEATABLE);
  building(95, 67, 2, 2, 'moroccan', { variant: 2 });
  obj(84, 71, O.BOAT); obj(84, 68, O.BOAT);
  lamps([89, 68], [94, 71]);

  // — RABAT —
  clearArea(87, 73, 97, 78, G.DESERT);
  plaza(89, 75, 95, 77, G.PLAZA);
  building(95, 72, 2, 4, 'hassan', { name: 'Hassan Tower', info: 'The great unfinished minaret of Rabat. Visit planned for 2026.' });
  building(88, 73, 3, 2, 'medina', { variant: 1, name: 'Kasbah of the Udayas', info: 'Blue-washed kasbah lanes above the Atlantic.' });
  building(91, 72, 2, 2, 'moroccan', { variant: 1 });

  // ═══ 9. ROUTES ═══
  // Each route is a list of waypoints; consecutive points share an x or y.
  // Water under a route becomes a bridge; mountains become passes.
  function road(points, width = 1, t = G.PATH) {
    for (let i = 0; i + 1 < points.length; i++) {
      const [x0, y0] = points[i], [x1, y1] = points[i + 1];
      const horizontal = y0 === y1;
      const dx = Math.sign(x1 - x0), dy = Math.sign(y1 - y0);
      let x = x0, y = y0;
      for (;;) {
        for (let k = 0; k < width; k++) {
          const px = horizontal ? x : x + k, py = horizontal ? y + k : y;
          const g = getG(px, py);
          if (isWaterGround(g)) setG(px, py, t === G.PIER ? G.PIER : horizontal ? G.BRIDGE_H : G.BRIDGE_V);
          else if (g === G.BRIDGE_H || g === G.BRIDGE_V || g === G.COBBLE || g === G.PLAZA || g === G.CARPET || g === G.PIER) { /* keep */ }
          else setG(px, py, t);
          setO(px, py, O.NONE);
        }
        if (x === x1 && y === y1) break;
        x += dx; y += dy;
      }
    }
  }
  // Pacific
  road([[5, 29], [9, 29], [9, 19]]);
  road([[9, 29], [9, 45]]);
  road([[9, 45], [10, 45]]);
  road([[11, 19], [21, 19], [21, 20]]);
  road([[23, 25], [23, 31]], 2);
  road([[23, 31], [41, 31]], 2);
  // Ontario & Québec
  road([[44, 37], [44, 44], [40, 44], [40, 45]]);
  road([[48, 34], [55, 34]], 2);
  road([[59, 31], [59, 22], [62, 22], [62, 19]]);
  road([[60, 34], [67, 34]], 2);
  road([[70, 36], [72, 36], [72, 44]], 1);
  // Atlantic crossing: Halifax pier → isle → Iberian pier (walkable!)
  road([[75, 47], [76, 47]]);
  road([[76, 47], [81, 47]], 1, G.PIER);
  road([[81, 47], [85, 47]]);
  road([[85, 47], [89, 47]], 1, G.PIER);
  // Iberia
  road([[92, 47], [97, 47]]);
  road([[90, 48], [90, 54], [91, 54]]);
  road([[95, 55], [99, 55]]);
  road([[97, 56], [97, 63]]);          // Strait of Gibraltar bridge
  road([[96, 66], [96, 68], [94, 68]]);
  road([[91, 71], [91, 75]]);
  // France ↔ Spain via the Pyrenees pass, and the coast road
  road([[100, 22], [100, 45]], 2);
  road([[102, 44], [102, 39], [106, 39]]);
  road([[109, 39], [111, 39]]);
  road([[115, 39], [117, 39]]);
  road([[120, 39], [125, 39], [125, 43], [127, 43], [127, 44]]);
  road([[120, 36], [121, 36], [121, 32]]);
  road([[125, 31], [125, 27]]);
  road([[124, 22], [124, 18], [120, 18], [120, 16]]);
  road([[116, 15], [112, 15], [112, 21]]);
  road([[110, 22], [104, 22], [104, 20], [103, 20]]);
  road([[101, 18], [101, 12], [106, 12], [106, 9]]);
  road([[106, 9], [106, 8]]);
  road([[106, 5], [106, 6]]);

  // Wooden piers & bridges in towns
  rect(102, 5, 102, 5, (x, y) => setG(x, y, G.BRIDGE_V));
  rect(110, 9, 110, 9, (x, y) => setG(x, y, G.BRIDGE_V));
  rect(56, 31, 56, 31, (x, y) => setG(x, y, G.BRIDGE_V));
  rect(58, 31, 58, 31, (x, y) => setG(x, y, G.BRIDGE_V));
  rect(128, 24, 129, 24, (x, y) => setG(x, y, G.PIER)); // Como pier
  rect(120, 12, 120, 12, (x, y) => setG(x, y, G.PIER)); // Lucerne jetty
  rect(13, 45, 14, 45, (x, y) => setG(x, y, G.PIER));   // Victoria wharf
  obj(15, 46, O.WHALE);
  obj(14, 47, O.BOAT);
  obj(78, 49, O.BOAT);

  // ═══ 10. ENTITIES ═══
  const signs = [
    { x: 42, y: 37, title: 'OTTAWA', text: 'OTTAWA — HOME TOWN.\nWhere every quest begins. uOttawa Graph Lab ◀ · 22 city stickers are scattered across the world!' },
    { x: 24, y: 26, title: 'VANCOUVER', text: 'VANCOUVER, B.C.\nSeawall bikes, mountain views and Granville Island.' },
    { x: 12, y: 20, title: 'NANAIMO', text: 'NANAIMO — FERRY LANDING.\nHome of the legendary Nanaimo bar.' },
    { x: 8, y: 28, title: 'TOFINO', text: 'TOFINO — COX BAY.\nSurf\'s up. The Pacific is FREEZING.' },
    { x: 10, y: 44, title: 'VICTORIA', text: 'VICTORIA — INNER HARBOUR.\nWhale watching tours daily. Look east of the wharf!' },
    { x: 39, y: 46, title: 'TORONTO', text: 'TORONTO.\nCN Tower EdgeWalk ▲ · Kensington Market ◀' },
    { x: 54, y: 36, title: 'MONTRÉAL', text: 'MONTRÉAL.\nOld Port, Notre-Dame and the Lachine Canal.' },
    { x: 61, y: 20, title: 'QUÉBEC', text: 'QUÉBEC CITY.\nThe old walled city on the St. Lawrence.' },
    { x: 65, y: 36, title: 'MONCTON', text: 'MONCTON, N.B.\nHopewell Rocks: the highest tides on Earth ▼' },
    { x: 71, y: 43, title: 'HALIFAX', text: 'HALIFAX, N.S.\nSurf beach ▼ · Lighthouse ▶ · Ferry to Europe ▶' },
    { x: 85, y: 45, title: 'ATLANTIC ISLE', text: 'MID-ATLANTIC REST STOP.\nWest: Halifax · East: Europe. Mind the waves!' },
    { x: 89, y: 49, title: 'IBERIA', text: 'WELCOME TO EUROPE!\nBarcelona ▶ · Málaga ▼ · Paris ▲ via the Pyrenees.' },
    { x: 101, y: 24, title: 'PARIS', text: 'PARIS.\nThe Eiffel Tower, boulangeries and Sacré-Cœur sunsets.' },
    { x: 105, y: 11, title: 'AMSTERDAM', text: 'AMSTERDAM.\nThe Jordaan canals. Watch out for bicycles!' },
    { x: 111, y: 23, title: 'INTERLAKEN', text: 'INTERLAKEN.\nGateway to the Jungfrau. Elevation: very.' },
    { x: 117, y: 17, title: 'LUCERNE', text: 'LUCERNE.\nChapel Bridge, lake steamers and Alpine air.' },
    { x: 123, y: 27, title: 'LAKE COMO', text: 'LAKE COMO.\nFerries cross the lake every hour.' },
    { x: 120, y: 33, title: 'MILANO', text: 'MILANO.\nDuomo rooftop climb ▲' },
    { x: 126, y: 46, title: 'LA SPEZIA', text: 'LA SPEZIA.\nCinque Terre coastal trail starts here.' },
    { x: 110, y: 40, title: 'CANNES', text: 'CANNES — LA CROISETTE.\nRed carpet this way!' },
    { x: 115, y: 40, title: 'NICE', text: 'NICE — PROMENADE DES ANGLAIS.\nCastle Hill sunsets ▲' },
    { x: 121, y: 40, title: 'MONACO', text: 'MONACO.\nHarbour of yachts. Coastal trail to Plage de la Mala.' },
    { x: 103, y: 50, title: 'BARCELONA', text: 'BARCELONA.\nBunkers del Carmel ▲ · Camí de Ronda ▶' },
    { x: 89, y: 55, title: 'MÁLAGA', text: 'MÁLAGA.\nSardine espetos on the beach. Caminito del Rey inland.' },
    { x: 103, y: 56, title: 'NERJA', text: 'NERJA.\nKayak to the Maro waterfall ▶' },
    { x: 98, y: 62, title: 'TANGIER', text: 'TANGIER.\nCaves of Hercules ◀ — the cave mouth is shaped like Africa!' },
    { x: 95, y: 71, title: 'LARACHE', text: 'LARACHE — العرائش.\nPort, medina and Atlantic sunsets.' },
    { x: 96, y: 77, title: 'RABAT', text: 'RABAT — الرباط.\nHassan Tower and the Kasbah of the Udayas.' },
    { x: 33, y: 30, title: 'ROUTE 1', text: 'ROUTE 1 — ROCKY MOUNTAIN PASS.\nWest: Pacific coast · East: Ottawa.' },
    { x: 91, y: 64, title: 'CAVES', text: 'CAVES OF HERCULES.\nThe sea-cave opening looks just like a map of Africa.' },
  ];

  // Sprite keys map to NPC outfits in sprites.js
  const npcs = [
    // ── CANADA ──
    { id: 'prof', x: 46, y: 33, dir: 'down', sprite: 'guide', name: 'PROF. ATLAS', questId: 'ottawa_launch', lines: [
      'Ah, YOUSSEF! Welcome back to OTTAWA, your home town.',
      'The world is dotted with 22 CITY STICKERS — gold capsules for places you\'ve been, cyan ones for your 2026 trip.',
      'Walk onto a capsule (or face it and press SPACE) to add it to your STICKERDEX.',
      'Before you go: check the packing list at your house, then drop by the uOttawa Graph Lab just south of it.',
      'Routes run WEST to the Pacific and EAST to the Atlantic — and a pier crosses the ocean to Europe!',
      'Tired legs? Hold SHIFT to run, or press M to FLY anywhere. Now go — fill that Stickerdex!',
    ] },
    // A fictional uOttawa graph-theory lab-mate (not a real person)
    { id: 'graph_colleague', x: 41, y: 38, dir: 'left', sprite: 'researcher', name: 'LAB MATE', questId: 'proper_triangulation', lines: [
      'YOUSSEF! Good timing — I was just sketching a proper triangulation on the lab whiteboard.',
      'Your M.Sc. thesis with Vida Dujmović — "Minimum Feature Size in Proper Triangulations." How small can the smallest feature get? A tight logarithmic bound. Very satisfying.',
      'Fun fact: this whole map is a planar graph. When you click to walk, A* finds the shortest path through it.',
      'Manhattan distance never overestimates on a grid, so A* stays optimal. My thesis-deadline estimates, on the other hand…',
      'So here\'s a proof to finish: show your travel graph is CONNECTED. Three continents, 18+ places, 5 wild sightings.',
      'Q.E.D. when you\'re back. Bring croissants.',
    ] },
    { id: 'toronto_friend', x: 38, y: 42, dir: 'left', sprite: 'friend', name: 'SQUAD MATE', lines: [
      'Still can\'t believe we did the CN Tower EdgeWalk. 356 m up, leaning back over Toronto, hands-free!',
      'Then straight to Kensington Market for the food crawl. Tacos, dumplings, churros… I regret nothing.',
      'Vancouver next, right? The crew\'s already arguing about who gets the window seat.',
    ] },
    { id: 'montreal_baker', x: 56, y: 35, dir: 'left', sprite: 'baker', name: 'BAGEL BAKER', lines: [
      'Salut Youssef! Ça va? The wood-fired oven\'s been going since 4 a.m.',
      'Sesame, poppy, everything — hand-rolled, boiled in honey water, then into the fire. C\'est ça, le secret.',
      'Take one for the road east. Québec City is just north, and the Maritimes are calling!',
    ] },
    { id: 'cyclist', x: 22, y: 25, dir: 'right', sprite: 'cyclist', name: 'CYCLIST', lines: [
      'Just finished the Stanley Park seawall loop!',
      'Your crew crossed the Capilano Suspension Bridge too, right? My knees still wobble thinking about it.',
      'And Granville Island market — you lot tried a sample from every single stall.',
    ] },
    { id: 'surfer', x: 6, y: 31, dir: 'up', sprite: 'surfer', name: 'SURFER', questId: 'pacific_crew', flag: 'tofino_plunge', lines: [
      'Dude! Cox Bay is pumping today.',
      'Remember the group swim with zero wetsuits? Legend says your teeth are still chattering.',
      'Bonfire\'s already going on the beach, just south of me. Bring marshmallows — and your camera.',
    ] },
    { id: 'captain_v', x: 12, y: 46, dir: 'left', sprite: 'captain', name: 'HARBOUR CAPTAIN', questId: 'pacific_crew', flag: 'spot_orcas', lines: [
      'Ahoy! Welcome to Victoria\'s Inner Harbour.',
      'See that spout out east of the wharf? Orcas! Best whale watching on the coast.',
      'Grab fish & chips at Fisherman\'s Wharf before the sunset.',
    ] },
    // Fictional Ottawa orthopaedic surgeon & physio (not a real person).
    // lines: before the duel · bootLines: the scripted post-surgery wake-up ·
    // recoveredLines: after the 2027 trip is rebooked. main.js picks the set
    // (and a one-line reminder in between).
    { id: 'physio', x: 48, y: 42, dir: 'left', sprite: 'doctor', name: 'DR. SAMI', questId: 'the_comeback', lines: [
      'Oh, hey YOUSSEF! Dr. Sami, Ottawa Ortho. Fixing knees and ankles is the day job; travel stories are the perk.',
      'Big summer coming up? Warm up those calves before you go sprinting through airports. Achilles tendons hold grudges.',
      'Have a great trip. Honestly, I hope I don\'t see you in here.',
    ], bootLines: [
      'Easy, you\'re awake — welcome back, YOUSSEF. You ruptured your Achilles tendon; we repaired it in surgery and it went really well.',
      'That walking boot is your new travel buddy: heel wedges in, weight-bearing as tolerated, no running. Summer 2026 is off — the tendon needs months, not weeks.',
      'Plan: go home to rest, ice and elevate, then come back here for physio. After that, the Ottawa Air Terminal can rebook you for SUMMER 2027.',
    ], recoveredLines: [
      'Look at you, walking in without the boot! Calf raises on one leg — I saw that.',
      'Twelve-plus weeks of physio and not one skipped session. That\'s what a real comeback looks like.',
      'Summer 2027: Paris, the Alps, Rabat. Send me a postcard from Jungfraujoch, and warm up first!',
    ] },
    { id: 'aya', x: 69, y: 34, dir: 'down', sprite: 'friend', name: 'AYA', questId: 'maritime_road', flag: 'visit_aya', lines: [
      'YOUSSEF! You made it to Moncton — five friends, one car, and somehow everyone still talking!',
      'The kettle\'s on. Tide\'s going out — want to walk the ocean floor around the Hopewell Rocks? Just south of here.',
      'Drive safe to Halifax. And try not to wipe out on your first wave!',
    ] },
    { id: 'ferry', x: 77, y: 45, dir: 'down', sprite: 'captain', name: 'FERRY CAPTAIN', ferryIndex: 0, lines: [
      'Ahoy, traveller! The pier runs east across the Atlantic to Europe.',
    ] },
    // ── EUROPE ──
    { id: 'amsterdam_rider', x: 104, y: 7, dir: 'right', sprite: 'cyclist', name: 'CANAL CYCLIST', giftItem: 'stroopwafel', lines: [
      '*TRING TRING!* Watch out — Jordaan bikes have right of way, and they know it.',
      'First time on the canals? Rule one: never stand in the red lane. Rule two: always carry stroopwafels.',
      'Here, have one fresh off the market griddle. Set it on your coffee so the caramel melts!',
    ] },
    { id: 'paris_barista', x: 105, y: 18, dir: 'left', sprite: 'barista', name: 'CAFÉ REGULAR', giftItem: 'croissant', lines: [
      'Bonjour! Fancy a game? I play the Sicilian every morning with my espresso.',
      'You benchmarked seven language models at chess? Mon dieu. Did any of them remember where their knights were?',
      'Summer 2026, you say? Then Sacré-Cœur at sunset is non-negotiable. Go up the steps — the whole city turns gold.',
      'Take a croissant. Still warm. Bon voyage!',
    ] },
    { id: 'nice_snorkeler', x: 114, y: 41, dir: 'up', sprite: 'snorkeler', name: 'COVE SNORKELER', lines: [
      'Just surfaced from Paloma Beach! Walk the Sentier Littoral around Cap Ferrat — the water is impossibly clear.',
      'Socca for lunch in the old town: crispy chickpea pancake, lots of black pepper. Trust me.',
      'Then take the coastal trail from Monaco to Plage de la Mala. Hidden cove, zero crowds.',
    ] },
    { id: 'bcn_picnicker', x: 102, y: 48, dir: 'left', sprite: 'hiker', name: 'BUNKERS LOCAL', giftItem: 'paella', lines: [
      'Golden hour at the Bunkers del Carmel — the whole city glows. Best picnic spot in Barcelona.',
      'Tomorrow? Camí de Ronda on the Costa Brava. Cliff paths, hidden coves, very sweaty.',
      'Leftover paella? The pan was the size of a table, there\'s plenty. ¡Buen provecho!',
    ] },
    { id: 'chef', x: 94, y: 56, dir: 'up', sprite: 'chef', name: 'MÁLAGA CHEF', questId: 'mint_tea_trail', flag: 'malaga_chef', giftItem: 'espeto', lines: [
      '¡Hola! Sardine espetos, grilled on olive wood right on the sand.',
      'You ate four plates last summer. The chiringuito still talks about it.',
      'Take one for the road — the strait to Morocco is just south. Say hi to Tangier for me!',
    ] },
    { id: 'hiker', x: 101, y: 56, dir: 'left', sprite: 'hiker', name: 'HIKER', lines: [
      'Kayak east past the cliffs and you\'ll find the Maro waterfall pouring into the sea.',
      'And the Caminito del Rey? Planks bolted to a gorge wall, 100 m up. You did it. Respect.',
      'Frigiliana is up the hill — white lanes, blue doors, and the best views on the Costa del Sol.',
    ] },
    { id: 'alpine', x: 113, y: 21, dir: 'down', sprite: 'alpine', name: 'MOUNTAIN GUIDE', lines: [
      'Grüezi! In summer 2026 you\'re headed up to Jungfraujoch — the Top of Europe.',
      'Pack layers. It\'s snowing up there even in July!',
    ] },
    // ── MOROCCO ──
    { id: 'friend_ma', x: 90, y: 70, dir: 'right', sprite: 'local', name: 'OLD FRIEND', giftItem: 'mint_tea', lines: [
      'Marhba, YOUSSEF! Larache missed you.',
      'Fresh fish at the port, mint tea after, and the Atlantic sunset to finish. Same as always.',
      'Stop by the Mint Tea Stall right next door — nana mint, lots of sugar, poured from up high. Tell them I sent you!',
      'Rabat is just south — the Hassan Tower is waiting for you in 2026.',
    ] },
    { id: 'rabat_storyteller', x: 94, y: 75, dir: 'right', sprite: 'local', name: 'STORYTELLER', questId: 'mint_tea_trail', flag: 'rabat_story', lines: [
      'Marhba bik f Rabat, Youssef! مرحبا بيك — sit, sit.',
      'This is Hassan Tower. The sultan dreamed of the greatest mosque in the world… and the minaret stopped here, forever unfinished.',
      'Walk north to the Kasbah of the Udayas. Blue-washed lanes, and the Atlantic crashing below the walls.',
      'Every traveller leaves a story here. Yours goes from Ottawa to Rabat. Not bad, ya Youssef. Not bad at all.',
    ] },
  ];

  // Moored ferries: interacting from the pier offers a crossing
  const ferries = [
    { x: 78, y: 46, to: { x: 90, y: 47, dir: 'right' }, dest: 'EUROPE', prompt: 'Board the ferry and sail east to Europe?' },
    { x: 87, y: 46, to: { x: 75, y: 46, dir: 'left' }, dest: 'HALIFAX', prompt: 'Board the ferry and sail west to Halifax?' },
  ];
  for (const f of ferries) { setO(f.x, f.y, O.NONE); setG(f.x, f.y, G.WATER); }

  // Sticker capsules — always on open, walkable ground
  const stickers = STICKER_SPOTS.map((s) => ({ ...s }));
  for (const s of stickers) {
    setO(s.x, s.y, O.NONE);
    if (groundSolid(getG(s.x, s.y))) setG(s.x, s.y, G.COBBLE);
  }
  // A7III photo spots — walkable tiles facing iconic views (press C)
  const photoSpots = [
    { id: 'photo_ottawa',  x: 44,  y: 32, dir: 'up',    city: 'OTTAWA',  subject: 'Parliament Hill',       questId: 'a7iii_roll' },
    { id: 'photo_tofino',  x: 6,   y: 33, dir: 'right', city: 'TOFINO',  subject: 'the Cox Bay bonfire',   questId: 'a7iii_roll' },
    { id: 'photo_paris',   x: 99,  y: 18, dir: 'up',    city: 'PARIS',   subject: 'the Eiffel Tower',      questId: 'a7iii_roll' },
    { id: 'photo_nerja',   x: 102, y: 54, dir: 'right', city: 'NERJA',   subject: 'the Maro Waterfall',    questId: 'a7iii_roll' },
    { id: 'photo_tangier', x: 88,  y: 64, dir: 'right', city: 'TANGIER', subject: 'the Caves of Hercules', questId: 'a7iii_roll' },
    { id: 'photo_rabat',   x: 94,  y: 76, dir: 'right', city: 'RABAT',   subject: 'Hassan Tower',          questId: 'a7iii_roll' },
  ];
  for (const e of [...signs, ...npcs, ...photoSpots]) {
    setO(e.x, e.y, O.NONE);
    if (groundSolid(getG(e.x, e.y))) setG(e.x, e.y, G.PATH);
  }
  setO(SPAWN.x, SPAWN.y, O.NONE);
  setO(CLINIC_SPAWN.x, CLINIC_SPAWN.y, O.NONE);

  // ═══ 11. ZONES (banners) ═══
  // Smaller zones win; listed as [name, subtitle, x0, y0, x1, y1]
  const zones = [
    ['OTTAWA', 'HOME TOWN · CANADA', 38, 26, 52, 43], // y 40–43: Ortho Clinic (Toronto's smaller box still wins its corner)
    ['VANCOUVER', 'BRITISH COLUMBIA', 18, 16, 28, 27],
    ['NANAIMO', 'VANCOUVER ISLAND', 5, 14, 13, 22],
    ['TOFINO', 'VANCOUVER ISLAND', 2, 25, 9, 33],
    ['VICTORIA', 'VANCOUVER ISLAND', 5, 41, 16, 49],
    ['TORONTO', 'ONTARIO', 33, 40, 43, 47],
    ['MONTRÉAL', 'QUÉBEC', 53, 27, 61, 36],
    ['QUÉBEC CITY', 'QUÉBEC', 58, 10, 69, 20],
    ['MONCTON', 'NEW BRUNSWICK', 63, 28, 73, 37],
    ['HOPEWELL ROCKS', 'BAY OF FUNDY', 61, 38, 71, 44],
    ['HALIFAX', 'NOVA SCOTIA', 67, 40, 79, 51],
    ['ATLANTIC ISLE', 'MID-ATLANTIC', 79, 42, 87, 51],
    ['ATLANTIC PORT', 'IBERIA', 87, 43, 93, 50],
    ['PARIS', 'FRANCE', 93, 12, 105, 24],
    ['AMSTERDAM', 'NETHERLANDS', 95, 2, 112, 12],
    ['INTERLAKEN', 'SWITZERLAND', 107, 18, 117, 26],
    ['LUCERNE', 'SWITZERLAND', 113, 8, 124, 17],
    ['LAKE COMO', 'ITALY', 121, 18, 132, 28],
    ['MILANO', 'ITALY', 118, 29, 129, 37],
    ['LA SPEZIA', 'ITALY', 124, 40, 134, 49],
    ['CANNES', 'FRANCE', 104, 33, 110, 42],
    ['NICE', 'FRANCE', 111, 33, 115, 42],
    ['MONACO', 'MONACO', 116, 33, 122, 46],
    ['BARCELONA', 'SPAIN', 94, 40, 105, 51],
    ['MÁLAGA', 'SPAIN', 88, 51, 96, 58],
    ['NERJA', 'SPAIN', 97, 51, 105, 58],
    ['STRAIT OF GIBRALTAR', 'SPAIN ↔ MOROCCO', 95, 58, 99, 61],
    ['TANGIER', 'MOROCCO', 88, 61, 102, 65], // includes the Caves of Hercules
    ['LARACHE', 'MOROCCO', 85, 66, 97, 72],
    ['RABAT', 'MOROCCO', 85, 72, 98, 79],
    // Regions (large)
    ['PACIFIC COAST', 'CANADA · WEST', 0, 0, 27, 79],
    ['ROCKY MOUNTAINS', 'ROUTE 1', 28, 0, 34, 79],
    ['EASTERN CANADA', 'CANADA', 35, 0, 62, 79],
    ['THE MARITIMES', 'CANADA · EAST', 63, 0, 78, 79],
    ['ATLANTIC CROSSING', 'OPEN SEA', 79, 0, 87, 79],
    ['MOROCCO', 'AFRICA', 85, 60, 135, 79],
    ['SWISS ALPS', 'EUROPE', 107, 8, 126, 28],
    ['MEDITERRANEAN', 'EUROPE', 88, 38, 135, 59],
    ['WESTERN EUROPE', 'EUROPE', 88, 0, 135, 37],
  ].map(([name, sub, x0, y0, x1, y1]) => ({ name, sub, x0, y0, x1, y1, area: (x1 - x0 + 1) * (y1 - y0 + 1) }))
    .sort((a, b) => a.area - b.area);

  // ═══ 12. FLY DESTINATIONS ═══
  const flyPoints = [
    { id: 'ottawa', name: 'Ottawa', group: 'CANADA', x: 44, y: 35 },
    { id: 'vancouver', name: 'Vancouver', group: 'CANADA', x: 23, y: 24 },
    { id: 'nanaimo', name: 'Nanaimo', group: 'CANADA', x: 10, y: 19 },
    { id: 'tofino', name: 'Tofino', group: 'CANADA', x: 7, y: 29 },
    { id: 'victoria', name: 'Victoria', group: 'CANADA', x: 10, y: 45 },
    { id: 'toronto', name: 'Toronto', group: 'CANADA', x: 40, y: 45 },
    { id: 'montreal', name: 'Montréal', group: 'CANADA', x: 57, y: 34 },
    { id: 'quebec_city', name: 'Québec City', group: 'CANADA', x: 64, y: 18 },
    { id: 'moncton', name: 'Moncton', group: 'CANADA', x: 68, y: 34 },
    { id: 'halifax', name: 'Halifax', group: 'CANADA', x: 73, y: 45 },
    { id: 'port', name: 'Atlantic Port', group: 'EUROPE', x: 91, y: 47 },
    { id: 'paris', name: 'Paris', group: 'EUROPE', x: 100, y: 20 },
    { id: 'amsterdam', name: 'Amsterdam', group: 'EUROPE', x: 106, y: 8 },
    { id: 'interlaken', name: 'Interlaken', group: 'EUROPE', x: 112, y: 23 },
    { id: 'lucerne', name: 'Lucerne', group: 'EUROPE', x: 118, y: 16 },
    { id: 'lake_como', name: 'Lake Como', group: 'EUROPE', x: 125, y: 26 },
    { id: 'milan', name: 'Milan', group: 'EUROPE', x: 124, y: 34 },
    { id: 'la_spezia', name: 'La Spezia', group: 'EUROPE', x: 128, y: 46 },
    { id: 'cannes', name: 'Cannes', group: 'EUROPE', x: 108, y: 39 },
    { id: 'nice', name: 'Nice', group: 'EUROPE', x: 113, y: 39 },
    { id: 'monaco', name: 'Monaco', group: 'EUROPE', x: 118, y: 39 },
    { id: 'barcelona', name: 'Barcelona', group: 'EUROPE', x: 100, y: 48 },
    { id: 'malaga', name: 'Málaga', group: 'EUROPE', x: 93, y: 56 },
    { id: 'nerja', name: 'Nerja', group: 'EUROPE', x: 100, y: 56 },
    { id: 'tangier', name: 'Tangier', group: 'AFRICA', x: 97, y: 64 },
    { id: 'larache', name: 'Larache', group: 'AFRICA', x: 91, y: 70 },
    { id: 'rabat', name: 'Rabat', group: 'AFRICA', x: 92, y: 77 },
  ];
  for (const f of flyPoints) {
    setO(f.x, f.y, O.NONE);
    if (groundSolid(getG(f.x, f.y))) setG(f.x, f.y, G.PATH);
  }

  return finalizeWorld({ w: W, h: H, ground, objects, buildings, signs, npcs, ferries, stickers, zones, flyPoints, photoSpots, spawn: { ...SPAWN }, clinicSpawn: { ...CLINIC_SPAWN } });
}

// Adds the collision grid + lookup helpers
function finalizeWorld(world) {
  const { w, h, ground, objects, buildings } = world;
  const blocked = new Uint8Array(w * h);
  const entityAt = new Map();
  for (let i = 0; i < w * h; i++) {
    if (groundSolid(ground[i]) || objectSolid(objects[i])) blocked[i] = 1;
  }
  for (const b of buildings) {
    for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) {
      if (x >= 0 && y >= 0 && x < w && y < h) {
        blocked[y * w + x] = 1;
        entityAt.set(y * w + x, { type: 'building', ref: b });
      }
    }
  }
  for (const s of world.signs) { blocked[s.y * w + s.x] = 1; entityAt.set(s.y * w + s.x, { type: 'sign', ref: s }); }
  for (const n of world.npcs) { blocked[n.y * w + n.x] = 1; entityAt.set(n.y * w + n.x, { type: 'npc', ref: n }); }
  for (const f of world.ferries) { blocked[f.y * w + f.x] = 1; entityAt.set(f.y * w + f.x, { type: 'ferry', ref: f }); }
  for (const s of world.stickers) {
    blocked[s.y * w + s.x] = 0;
    entityAt.set(s.y * w + s.x, { type: 'sticker', ref: s });
  }

  const photoAt = new Map((world.photoSpots || []).map((p) => [p.y * w + p.x, p]));

  world.blocked = blocked;
  world.photoSpotAt = (x, y) => photoAt.get(y * w + x) || null;
  world.inBounds = (x, y) => x >= 0 && y >= 0 && x < w && y < h;
  world.isSolid = (x, y) => !world.inBounds(x, y) || blocked[y * w + x] === 1;
  world.groundAt = (x, y) => (world.inBounds(x, y) ? ground[y * w + x] : G.DEEP);
  world.objectAt = (x, y) => (world.inBounds(x, y) ? objects[y * w + x] : O.NONE);
  world.entityAt = (x, y) => entityAt.get(y * w + x) || null;
  world.zoneAt = (x, y) => world.zones.find((z) => x >= z.x0 && x <= z.x1 && y >= z.y0 && y <= z.y1) || null;
  world.cityZoneAt = (x, y) => world.zones.find((z) => z.area < 400 && x >= z.x0 && x <= z.x1 && y >= z.y0 && y <= z.y1) || null;
  world.regionZoneAt = (x, y) => world.zones.find((z) => z.area >= 400 && x >= z.x0 && x <= z.x1 && y >= z.y0 && y <= z.y1) || null;
  return world;
}

// BFS from a tile over walkable ground. Returns Uint8Array of reached tiles.
export function floodFrom(world, sx, sy) {
  const { w, h } = world;
  const seen = new Uint8Array(w * h);
  if (world.isSolid(sx, sy)) return seen;
  const q = [sy * w + sx];
  seen[q[0]] = 1;
  for (let head = 0; head < q.length; head++) {
    const i = q[head];
    const x = i % w, y = (i / w) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (!world.inBounds(nx, ny)) continue;
      const ni = ny * w + nx;
      if (seen[ni] || world.isSolid(nx, ny)) continue;
      seen[ni] = 1;
      q.push(ni);
    }
  }
  return seen;
}

// True when (x,y) is walkable-reached, or a solid tile with a reached neighbour
export function canReachOrFace(world, seen, x, y) {
  const w = world.w;
  if (!world.isSolid(x, y)) return seen[y * w + x] === 1;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const nx = x + dx, ny = y + dy;
    if (world.inBounds(nx, ny) && seen[ny * w + nx]) return true;
  }
  return false;
}
