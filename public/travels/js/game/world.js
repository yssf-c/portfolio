// ═══════════════════════════════════════════════
// WORLD — The handcrafted overworld (192 × 104 tiles).
//
// Pure module (no DOM): builds the tile grid,
// towns, routes, NPCs, duel trainers, signs, sticker capsules,
// props and A7III photo spots deterministically, so the browser and the unit
// tests see exactly the same world.
//
// Layout (west → east, roughly true to the real map):
//   x   0–19  Vancouver Island (Nanaimo · Tofino · Victoria)
//   x  20–23  Strait of Georgia (bridge)
//   x  24–48  BC coast (Vancouver) │ Rocky Mountains (Route 1 pass)
//   x  49–107 Ontario & Québec (Ottawa · Toronto · Montréal · Québec City)
//             │ the Maritimes (Moncton · Hopewell Rocks · Halifax)
//   x 108–123 Atlantic Ocean (pier · Azores-style stepping-stone isle)
//   x 124–190 y 2–77   Western Europe: Amsterdam · Paris · Swiss Alps ·
//             Lake Como · Milan · La Spezia · Côte d'Azur · Pyrenees ·
//             Iberia (Atlantic Port · Barcelona · Málaga · Nerja)
//   x 124–184 y 79–103 Morocco (Tangier · Larache · Rabat · Atlas oasis),
//             across the Strait of Gibraltar
// ═══════════════════════════════════════════════

import { G, O, groundSolid, objectSolid, isWaterGround } from './tiles.js';

export const WORLD_W = 192;
export const WORLD_H = 104;

// Continental boundaries (tile coords) — handy for milestone checks such as
// "crossed the Atlantic" without hard-coding numbers outside this module.
export const CANADA_MAX_X = 107;   // the Maritimes' Atlantic coast
export const EUROPE_MIN_X = 124;   // the Iberian / French Atlantic coast
export const AFRICA_MIN_Y = 79;    // Morocco starts south of the Strait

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
  { id: 'vancouver',   x: 30,  y: 23, area: 'Pacific Coast',    clue: 'Far west, on the mainland across the strait.' },
  { id: 'nanaimo',     x: 14,  y: 23, area: 'Vancouver Island', clue: 'North of the island, where the ferry lands.' },
  { id: 'tofino',      x: 6,   y: 38, area: 'Vancouver Island', clue: 'Surf beach on the island\'s wild west coast.' },
  { id: 'montreal',    x: 88,  y: 42, area: 'Eastern Canada',   clue: 'One town east of home, by the canal.' },
  { id: 'quebec_city', x: 95,  y: 19, area: 'Eastern Canada',   clue: 'North across the river, behind old walls.' },
  { id: 'moncton',     x: 97,  y: 55, area: 'The Maritimes',    clue: 'East of Montreal, near the red-rock tides.' },
  { id: 'halifax',     x: 99,  y: 73, area: 'The Maritimes',    clue: 'Atlantic harbour with a lighthouse.' },
  { id: 'amsterdam',   x: 155, y: 10, area: 'Northern Europe',  clue: 'Northernmost town, ringed by canals.' },
  { id: 'paris',       x: 143, y: 24, area: 'France',           clue: 'Under the Eiffel Tower, north of the Pyrenees.' },
  { id: 'interlaken',  x: 160, y: 36, area: 'Swiss Alps',       clue: 'Between the snowy peaks.' },
  { id: 'lucerne',     x: 163, y: 25, area: 'Swiss Alps',       clue: 'A lakeside town high in the Alps.' },
  { id: 'lake_como',   x: 180, y: 26, area: 'Northern Italy',   clue: 'On the shore of a long alpine lake.' },
  { id: 'milan',       x: 183, y: 42, area: 'Northern Italy',   clue: 'The cathedral piazza south of the lakes.' },
  { id: 'la_spezia',   x: 183, y: 53, area: 'Italian Riviera',  clue: 'Colourful cliff houses on Italy\'s coast.' },
  { id: 'cannes',      x: 157, y: 48, area: 'Côte d\'Azur',     clue: 'Follow the red carpet on the Riviera.' },
  { id: 'nice',        x: 165, y: 48, area: 'Côte d\'Azur',     clue: 'Palm promenade in the middle of the Riviera.' },
  { id: 'monaco',      x: 174, y: 48, area: 'Côte d\'Azur',     clue: 'A tiny harbour full of yachts.' },
  { id: 'barcelona',   x: 144, y: 59, area: 'Spain',            clue: 'Terracotta plaza on Spain\'s east coast.' },
  { id: 'malaga',      x: 131, y: 71, area: 'Andalusia',        clue: 'South coast of Spain, west side.' },
  { id: 'nerja',       x: 140, y: 68, area: 'Andalusia',        clue: 'White village beside a waterfall cove.' },
  { id: 'larache',     x: 131, y: 91, area: 'Morocco',          clue: 'Atlantic medina, south of the strait.' },
  { id: 'rabat',       x: 132, y: 99, area: 'Morocco',          clue: 'Southernmost kasbah on the coast.' },
];

export const SPAWN = { x: 70, y: 43 };

// Where Youssef wakes up after RIVAL FATE's duel: the cobbled apron right
// under the Ottawa Ortho Clinic's door (71, 50), next to DR. SAMI (72, 51).
export const CLINIC_SPAWN = { x: 71, y: 51, dir: 'right' }; // facing DR. SAMI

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
  void rnd;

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
  // Vancouver Island — long, rugged, NW → SE
  fillPoly([[7, 12], [12, 11], [16, 13], [18, 18], [19, 26], [18, 34], [19, 42], [19, 50], [19, 57], [18, 62], [14, 66], [9, 65], [6, 61], [4, 54], [3, 46], [3, 38], [4, 30], [4, 22], [5, 16]], land(G.GRASS_DARK));
  // North America: BC coast → Rockies → Ontario/Québec → the Maritimes
  fillPoly([[26, 5], [40, 3], [60, 2], [84, 3], [100, 4], [106, 10], [107.5, 18], [106.5, 26], [106.5, 34], [107.5, 44], [107.5, 54], [107.5, 62], [107.9, 70], [107.5, 78], [104, 84], [98, 88], [86, 90], [72, 91], [58, 91], [46, 89], [36, 85], [29, 79], [25, 70], [24, 60], [24, 48], [25, 38], [24, 28], [24, 18], [25, 10]], land(G.GRASS));
  // Mid-Atlantic stepping-stone isle (Azores-style)
  ellipse(115.5, 67, 4, 4.6, land(G.SAND), 0.2);
  // Western Europe: Low Countries, France, Alps, Italy, Iberia
  fillPoly([[132, 15], [138, 9], [146, 4], [156, 2], [190, 2], [190.9, 48], [189, 58], [190.9, 68], [188, 75], [185, 75], [183, 68], [181, 60], [178, 56.4], [170, 55.4], [160, 55.4], [153, 55.4], [151.5, 58], [150.5, 63], [148, 68], [143, 72], [136, 74.6], [130, 75.6], [126, 74], [124, 68], [124, 56], [126, 52], [130, 50], [128, 44], [127, 36], [129, 26]], land(G.GRASS));
  // Corsica (scenery)
  ellipse(166, 65, 2, 3.4, land(G.DRY), 0.3);
  // Morocco
  fillPoly([[124, 80], [128, 79.4], [136, 79.4], [148, 80], [160, 80.5], [172, 81.5], [182, 84], [184, 92], [183.5, 104], [124, 104], [123.6, 92]], land(G.DESERT));

  // ═══ 2. BIOMES ═══
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (!isLand(x, y)) continue;
      if (x < 37) setG(x, y, G.GRASS_DARK);                 // Pacific rainforest
      else if (x >= 124) {
        if (y >= 79) setG(x, y, G.DESERT);                  // Morocco
        else if (y >= 46) setG(x, y, G.DRY);                // Riviera · Iberia · Italy
        else if (x >= 176 && y >= 36) setG(x, y, G.DRY);    // Po valley
        else if (x >= 156 && x <= 177 && y >= 17 && y <= 44) setG(x, y, G.SNOW); // Alps
        else setG(x, y, G.GRASS);
      }
    }
  }
  // Atlantic isle keeps a grassy middle
  ellipse(115.5, 67, 2.8, 3.4, land(G.GRASS));

  // ═══ 3. WATER FEATURES ═══
  const water = (x, y) => { setG(x, y, G.WATER); setO(x, y, O.NONE); };
  // Ottawa River (north of Parliament Hill) → St. Lawrence → the Gulf
  stroke([[46, 30], [56, 29], [66, 30], [76, 31], [84, 34]], 2, water);
  stroke([[84, 34], [92, 32], [100, 30], [104, 26], [109, 20]], 2, water);
  // Lake Ontario (Toronto's waterfront)
  ellipse(60, 76, 11, 4.2, water, 0.15);
  // Lake Louise, up in the Route 1 pass
  ellipse(44, 38.6, 1.4, 0.6, water);
  // Bay of Fundy lagoon (Hopewell Rocks)
  ellipse(98, 64, 5, 1.6, water);
  // Lake Lucerne & Lake Como
  ellipse(170, 22, 3.8, 1.6, water);
  ellipse(186, 28, 1.8, 6, water);
  // Montréal's Lachine Canal
  rect(81, 45, 95, 45, water);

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

  // ═══ 4. BEACHES ═══
  const beachRegion = (x, y) =>
    (x <= 8 && y >= 30 && y <= 50) ||                  // Tofino & the wild west coast
    (x <= 22 && y >= 58) ||                             // Victoria shore
    (x >= 50 && x <= 72 && y >= 66 && y <= 82) ||       // Lake Ontario
    (x >= 96 && x <= 107 && y >= 76 && y <= 84) ||      // Halifax surf
    (x >= 151 && x <= 182 && y >= 52 && y <= 58) ||     // Côte d'Azur
    (x >= 146 && x <= 152 && y >= 55 && y <= 66) ||     // Barcelona
    (x >= 124 && x <= 146 && y >= 68 && y <= 77) ||     // Costa del Sol
    (x >= 124 && x <= 126 && y >= 52 && y <= 70) ||     // Lisbon / Atlantic Iberia
    (x <= 129 && y >= 84);                              // Moroccan Atlantic
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!isLand(x, y) || !beachRegion(x, y)) continue;
    if (getG(x, y) === G.SAND) continue;
    let coast = false;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (getG(x + dx, y + dy) === G.WATER) coast = true;
    if (coast) setG(x, y, G.SAND);
  }

  // ═══ 5. MOUNTAINS ═══
  // Rockies — a wide wall of ranges with one green valley pass (Route 1)
  for (let y = 3; y <= 90; y++) {
    for (let x = 37; x <= 48; x++) {
      if (!isLand(x, y)) continue;
      // Valley floor: rows 38–45, edges nibbled so the pass looks natural
      const top = 38 + (tileHash(x, 1, 3) > 0.6 ? 1 : 0), bottom = 45 - (tileHash(x, 2, 3) > 0.6 ? 1 : 0);
      if (y >= top && y <= bottom) continue;
      // Snowy crest along three parallel ranges; rocky flanks between them
      const ridge = Math.abs(x - 42.5 - (tileHash(1, y >> 2, 4) - 0.5) * 2) < 1.2 || (Math.abs(x - 39) < 0.6 && y % 7 < 4) || (Math.abs(x - 46) < 0.6 && y % 9 < 5);
      setG(x, y, ridge && tileHash(x, y, 3) > 0.35 ? G.PEAK : G.MOUNTAIN);
    }
  }
  // Pyrenees between France and Spain, open at both coasts
  for (let x = 127; x <= 150; x++) for (let y = 49; y <= 53; y++) {
    if (!isLand(x, y)) continue;
    setG(x, y, y >= 50 && y <= 52 && tileHash(x, y, 5) > 0.35 ? G.PEAK : G.MOUNTAIN);
  }
  // Alpine peak clusters (Jungfrau, Eiger, Matterhorn…)
  const peaks = [
    [158, 17.5, 1.6, 1], [166, 17.5, 2, 1], [175, 19, 1.4, 1.6], [157, 30, 1, 1.4],
    [161, 43, 3, 1.2], [167, 42.5, 2.2, 1.3], [174, 42, 2.2, 1.6], [172, 31, 1.6, 2],
    [176, 37, 0.9, 1], [169, 39, 1, 1],
  ];
  for (const [cx, cy, rx, ry] of peaks) {
    ellipse(cx, cy, rx + 0.8, ry + 0.8, (x, y) => { if (isLand(x, y)) setG(x, y, G.MOUNTAIN); }, 0.3);
    ellipse(cx, cy, rx, ry, (x, y) => { if (isLand(x, y)) setG(x, y, G.PEAK); }, 0.3);
  }
  // Atlas mountains
  for (const [cx, cy, rx, ry] of [[166, 88, 6, 3], [176, 95, 4, 2.5], [160, 99, 3.5, 1.8], [146, 101, 3, 1.4]]) {
    ellipse(cx, cy, rx, ry, (x, y) => { if (isLand(x, y)) setG(x, y, G.MOUNTAIN); }, 0.35);
    ellipse(cx, cy, rx * 0.45, ry * 0.45, (x, y) => { if (isLand(x, y)) setG(x, y, G.PEAK); }, 0.2);
  }
  // Hopewell red rocks rimming the Fundy lagoon
  for (let x = 92; x <= 104; x++) {
    for (const y of [62, 66]) if (isLand(x, y) && tileHash(x, y, 9) > 0.15) setG(x, y, G.REDROCK);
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
    if (x < 37) return 0.5;                     // Pacific rainforest
    if (x < 108) {
      if (y < 29) return 0.55;                  // boreal north of the Ottawa River
      if (y > 80) return 0.4;
      return 0.2;
    }
    if (y >= 79) return 0.04;                   // desert: scattered palms
    if (getG(x, y) === G.SNOW) return 0.18;
    if (y >= 46) return 0.1;
    return 0.15;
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
  meadow(57, 36, 2.6, 2);    // Ontario wildflowers west of Ottawa
  meadow(80, 55, 2, 1.4);    // Mount Royal-style slopes south of Montréal
  meadow(136, 36, 2.6, 2);   // the Loire / Bordeaux countryside
  meadow(139, 44, 2, 1.4);
  meadow(170, 35, 1.6, 1.2); // alpine flowers above Interlaken
  meadow(28, 36, 1.6, 1.6);  // Fraser Valley
  // Alpine meadows: grassy pastures inside the snowfields (bell cows!)
  for (const [cx, cy, rx, ry] of [[171, 36, 3, 2.2], [165.5, 30.5, 2, 1.2], [157, 26, 1.6, 1.4]]) {
    ellipse(cx, cy, rx, ry, (x, y) => { if (getG(x, y) === G.SNOW) { setG(x, y, G.GRASS); setO(x, y, O.NONE); } }, 0.3);
  }

  // ═══ 7. TALL GRASS PATCHES (encounters) ═══
  const tallPatches = [
    // PACIFIC COAST — Island Highway verges, Fraser Valley
    [14, 31, 1.6, 2.4], [10, 48, 1.4, 2.2], [34, 35, 1.8, 1.6], [7, 30, 1.4, 1.4],
    // ROCKY MOUNTAINS — the Route 1 valley floor
    [39.5, 39.6, 2, 0.9], [41, 44.4, 2.2, 0.8], [46.5, 39.8, 1.4, 0.8], [46, 44.4, 1.4, 0.7],
    // EASTERN CANADA — Ontario fields, Ottawa ↔ Toronto ↔ Montréal
    [53, 39, 2, 1.2], [56, 44.6, 2.2, 1.2], [68, 56.5, 1.8, 1], [79, 47, 1.6, 1.4], [53, 51, 1.6, 1.4],
    // THE MARITIMES — Moncton outskirts & the Fundy shore
    [96.5, 49, 1.6, 1], [106, 62, 0.9, 2], [103.5, 59.6, 1.4, 1], [100.5, 48, 1.6, 1.2],
    // ATLANTIC CROSSING — the stepping-stone isle
    [114, 67.4, 1.6, 1.6], [117.6, 69.6, 1.2, 1.2], [117.8, 66, 1, 1],
    // WESTERN EUROPE — Paris countryside & the North Sea road
    [144, 36, 1.6, 2], [149, 36, 1.4, 1.6], [142, 14, 2, 1.2], [152, 20, 1.6, 1.2],
    // SWISS ALPS — alpine meadows
    [171, 36, 2.4, 1.8], [165.5, 30.6, 1.4, 0.9], [157, 26, 1.4, 1.2],
    // MEDITERRANEAN — Gascony, Iberian plains, Málaga hills
    [149, 46, 1.4, 1.4], [137, 46, 2, 1.4], [135, 62, 1.6, 1.2], [133, 66.6, 1.4, 0.8],
    // MOROCCO — oases along the Atlantic coast road & the caravan trail
    [139.5, 90, 1.4, 1.6], [150.5, 90, 1.4, 1.2], [155.5, 92.6, 1.4, 1.2], [141.5, 97, 1.2, 1.6],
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
  const groundRect = (x0, y0, x1, y1, t) => rect(x0, y0, x1, y1, (x, y) => { if (isLand(x, y)) { setG(x, y, t); setO(x, y, O.NONE); } });

  // ─────────── CANADA ───────────

  // — OTTAWA (Home Town) — Parliament Hill above the Ottawa River
  clearArea(62, 32, 78, 53, G.GRASS);
  plaza(63, 37, 76, 47);
  building(67, 33, 5, 4, 'parliament', { name: 'Parliament Hill', info: 'The Peace Tower rises over Parliament Hill and the Ottawa River. Home base for every quest.' });
  // `comeback` = the step of The Comeback (2026 → 2027) this place advances
  // once Youssef is in the walking boot (main.js gates it on state.isInjured).
  building(62, 38, 3, 3, 'na', { variant: 0, name: "Youssef's House", action: 'house', questId: 'ottawa_launch', flag: 'check_house', comeback: 'rehab_rest',
    info: 'All 47 items on the packing list are crossed out. Sony A7III: charged. Beryl AX router: packed. His Magnet Forensics badge hangs by the door, and on the desk the Chess LLM benchmark notes are still grinding through game 300-something.' });
  building(76, 37, 3, 3, 'na', { variant: 1, name: 'NRC & AI Research Lab',
    info: 'Where Youssef built smart-building LLM agents (IEEE EPEC 2025), sped up TrendAI prompt scanning 4× in Rust & Go, and tinkered on Ramelli.' });
  building(62, 43, 3, 3, 'campus', { name: 'uOttawa Graph Lab', action: 'uottawa', questId: 'ottawa_launch', flag: 'visit_uottawa',
    info: 'M.Sc. thesis on the whiteboard: "Minimum Feature Size in Proper Triangulations — a tight logarithmic bound." Next to it, algorithms TA office hours and his M.Sc. thesis draft open in Querno — the local LaTeX editor he built for Mac.' });
  building(76, 44, 3, 3, 'na', { variant: 3, name: 'Ottawa Air Terminal', action: 'terminal', questId: 'the_comeback', flag: 'rebook_2027', comeback: 'rebook_2027',
    info: 'Departures board: AMSTERDAM · NICE · PARIS (2026). The HM02 FLY map works from anywhere — press M.',
    info2027: 'Departures board: PARIS · MILAN · LAKE COMO · LA SPEZIA · INTERLAKEN · LUCERNE · RABAT — SUMMER 2027. The Grand Continental is back on the board. The HM02 FLY map works from anywhere — press M.' });
  building(73, 48, 2, 2, 'stone', { variant: 0, name: 'ByWard Market', info: 'ByWard Market: maple taffy on snow, BeaverTails, and the best people-watching in the capital.' });
  lamps([66, 38], [73, 38], [66, 46], [74, 46], [62, 47]);
  obj(68, 46, O.BENCH); obj(72, 38, O.BENCH); obj(65, 39, O.FLOWERPOT); obj(74, 39, O.FLOWERPOT); obj(75, 46, O.FLOWERPOT);
  // Ottawa Ortho Clinic — south of the plaza, just off the road to Toronto.
  // A cobbled apron (68..74, 51) runs under its door (71, 50).
  building(70, 48, 3, 3, 'clinic', { name: 'Ottawa Ortho Clinic', action: 'clinic', questId: 'the_comeback', flag: 'rehab_physio', comeback: 'rehab_physio',
    info: 'Ottawa Ortho Clinic — Achilles tendon repair, physio & recovery. Home of the comeback.' });
  plaza(68, 51, 74, 51);
  lamps([69, 52]);
  obj(69, 48, O.FLOWERPOT);

  // — VANCOUVER — glass towers, Gastown, Stanley Park seawall, Granville Island
  clearArea(24, 14, 36, 32, G.GRASS_DARK);
  plaza(27, 20, 33, 28);
  building(28, 15, 3, 4, 'glass', { variant: 0, info: 'Gleaming glass towers between the mountains and the sea.' });
  building(32, 15, 3, 4, 'glass', { variant: 1 });
  building(34, 20, 2, 3, 'glass', { variant: 2 });
  building(25, 25, 2, 3, 'brick', { variant: 2, name: 'Gastown', info: 'Gastown. The steam clock whistles every quarter hour.' });
  building(33, 29, 3, 2, 'na', { variant: 1, name: 'Granville Market', info: 'Granville Island market — the whole crew crawled every stall.' });
  // Stanley Park: an old-growth grove wrapped by the seawall promenade
  rect(25, 15, 26, 19, (x, y) => setO(x, y, O.PINE));
  groundRect(24, 14, 24, 24, G.COBBLE);
  groundRect(24, 14, 27, 14, G.COBBLE);
  lamps([27, 19], [33, 19], [27, 27]);
  obj(30, 28, O.BENCH);

  // — NANAIMO — ferry harbour, bakery, waterfront
  clearArea(10, 18, 18, 27, G.GRASS_DARK);
  plaza(12, 21, 17, 25);
  building(10, 18, 3, 3, 'na', { variant: 2, name: 'Nanaimo Bakery', action: 'bakery', questId: 'pacific_crew', flag: 'rate_nanaimo', info: 'A tray of Nanaimo bars. Rating so far: 9/10, 8/10, 10/10...' });
  building(14, 18, 3, 2, 'terminal', { name: 'Departure Bay Ferry', info: 'BC Ferries — Departure Bay. The bridge east to Vancouver is quicker on foot!' });
  building(10, 24, 2, 2, 'na', { variant: 0 });
  lamps([12, 21], [17, 25]);
  obj(19, 26, O.BOAT); obj(20, 20, O.BOAT);

  // — TOFINO (surf beach) — the wide sands of Cox Bay
  clearArea(3, 33, 10, 47);
  groundRect(3, 34, 7, 46, G.SAND);
  plaza(5, 37, 8, 41, G.SAND);
  building(7, 34, 3, 2, 'surfshack', { name: 'Tofino Surf Shack', action: 'surfshack', info: 'Surf shack. Boards for rent — wetsuits optional (the crew chose \'none\'. Not recommended).' });
  obj(4, 35, O.SURFBOARD); obj(4, 41, O.SURFBOARD); obj(9, 42, O.SURFBOARD); obj(7, 44, O.UMBRELLA);
  // Cox Bay bonfire on the beach, just south of the surfer
  obj(5, 45, O.BONFIRE);

  // — VICTORIA (harbour, no sticker) — Inner Harbour, Legislature, Fisherman's Wharf
  clearArea(9, 54, 18, 64, G.GRASS_DARK);
  plaza(11, 57, 17, 62);
  building(10, 54, 4, 2, 'legislature', { name: 'BC Legislature', info: 'Victoria\'s harbour lights come on at dusk — fish & chips at Fisherman\'s Wharf.' });
  building(15, 54, 2, 2, 'na', { variant: 2, name: "Fisherman's Wharf", info: 'Fisherman\'s Wharf: floating homes, fish & chips, and harbour seals begging at the dock.' });
  lamps([11, 57], [17, 57]);
  rect(18, 60, 20, 60, (x, y) => setG(x, y, G.PIER));   // the wharf
  obj(22, 59, O.WHALE); obj(23, 62, O.WHALE); obj(21, 64, O.WHALE); // orca pod
  obj(20, 62, O.BOAT);

  // — TORONTO (no sticker) — CN Tower, Kensington Market, Lake Ontario waterfront
  clearArea(50, 56, 64, 71, G.GRASS);
  plaza(51, 61, 63, 67);
  building(57, 57, 1, 4, 'cntower', { name: 'CN Tower', info: 'The CN Tower. The squad did the EdgeWalk — 356 m up, hands-free.' });
  building(50, 61, 2, 3, 'brick', { variant: 1, name: 'Kensington Market', info: 'Kensington Market: street food, vintage stalls and too many snacks.' });
  building(53, 57, 2, 3, 'glass', { variant: 1 });
  building(59, 57, 2, 3, 'glass', { variant: 2 });
  building(61, 57, 2, 3, 'glass', { variant: 0, info: 'Bay Street towers. Somewhere up there, a spreadsheet is being very serious.' });
  plaza(51, 68, 63, 69);                                  // waterfront promenade
  rect(59, 70, 59, 73, (x, y) => setG(x, y, G.PIER));     // Harbourfront pier
  obj(62, 74, O.BOAT);
  lamps([52, 61], [62, 61], [52, 68], [62, 68]);
  obj(55, 67, O.BENCH);

  // — MONTRÉAL — Old Port, Notre-Dame, the Lachine Canal
  clearArea(81, 36, 95, 51, G.GRASS);
  plaza(82, 40, 94, 43);
  plaza(82, 46, 94, 50);
  building(86, 37, 3, 3, 'basilica', { name: 'Notre-Dame', info: 'Twin bell towers watch over Old Montréal.' });
  building(82, 37, 3, 3, 'brick', { variant: 0, info: 'Red-brick row houses with winding outdoor staircases.' });
  building(90, 37, 3, 3, 'brick', { variant: 2 });
  building(93, 37, 2, 3, 'brick', { variant: 1 });
  building(82, 48, 2, 2, 'brick', { variant: 1, name: 'Bagel Bakery', action: 'bagel', info: 'Wood-fired bagels. Sesame, still warm.' });
  building(92, 48, 2, 2, 'brick', { variant: 2, name: 'Old Port', info: 'The Old Port: the Grande Roue turns slowly over the St. Lawrence.' });
  lamps([84, 40], [92, 40], [86, 50], [90, 46]);
  obj(91, 42, O.BENCH);

  // — QUÉBEC CITY — Château Frontenac inside the old walls
  clearArea(89, 12, 102, 26, G.GRASS);
  plaza(90, 16, 101, 24);
  building(93, 12, 5, 4, 'chateau', { name: 'Château Frontenac', info: 'Copper roofs over the old walled city. Bonjour!' });
  building(89, 16, 2, 3, 'stone', { variant: 0 });
  building(100, 16, 2, 2, 'stone', { variant: 1 });
  building(89, 21, 2, 2, 'stone', { variant: 1, name: 'Petit-Champlain', info: 'Rue du Petit-Champlain: the oldest shopping street in North America.' });
  building(99, 20, 2, 3, 'stone', { variant: 0 });
  // Old-city ramparts with a gate where the road comes in
  for (let x = 89; x <= 101; x++) if (x !== 94 && x !== 95 && x !== 96) setG(x, 26, G.WALL);
  lamps([91, 16], [98, 24], [92, 24]);

  // — MONCTON —
  clearArea(92, 50, 105, 59, G.GRASS);
  plaza(94, 53, 103, 57);
  building(92, 50, 2, 2, 'na', { variant: 3 });
  building(101, 50, 3, 3, 'na', { variant: 1, info: 'Aya\'s place — the kettle is always on for the crew.' });
  building(92, 56, 2, 2, 'na', { variant: 0 });
  building(95, 50, 3, 2, 'na', { variant: 2, name: 'Magnetic Hill', info: 'Magnetic Hill: park in neutral and your car rolls UPHILL. Physics is on holiday.' });
  lamps([94, 53], [103, 57]);
  // Hopewell flowerpot rocks standing in the Fundy lagoon
  obj(95, 64, O.SEASTACK); obj(98, 63, O.SEASTACK); obj(101, 65, O.SEASTACK); obj(99, 65, O.SEASTACK);

  // — HALIFAX — Citadel Hill, Harbour Terminal, lighthouse, surf beach, Atlantic pier
  clearArea(92, 68, 107, 80);
  plaza(94, 71, 104, 76);
  building(97, 68, 3, 2, 'stone', { variant: 0, name: 'Citadel Hill', info: 'Halifax Citadel. The noon gun fires right on time.' });
  building(92, 71, 2, 2, 'na', { variant: 2 });
  building(101, 68, 2, 2, 'na', { variant: 0 });
  building(106, 74, 1, 3, 'lighthouse', { name: 'Lighthouse', action: 'lighthouse', questId: 'maritime_road', flag: 'halifax_surf', info: 'A red-and-white lighthouse keeps watch over the Atlantic.' });
  building(94, 77, 3, 2, 'terminal', { name: 'Harbour Terminal', info: 'HARBOUR TERMINAL — ferries to Europe. Talk to the captain on the pier.' });
  groundRect(96, 79, 106, 80, G.SAND);
  obj(100, 80, O.SURFBOARD); obj(103, 80, O.SURFBOARD); obj(98, 80, O.UMBRELLA);
  lamps([94, 71], [104, 76], [99, 76]);

  // ─────────── EUROPE ───────────

  // — ATLANTIC PORT (Lisbon, Iberia) —
  clearArea(124, 57, 133, 66, G.DRY);
  plaza(125, 59, 132, 65);
  building(127, 57, 3, 2, 'terminal', { name: 'Atlantic Ferry Port', info: 'ATLANTIC FERRY PORT — boats back to Halifax. Europe starts here!' });
  building(130, 57, 2, 2, 'med', { variant: 3, name: 'Pastelaria', info: 'Pastéis de nata, still warm, dusted with cinnamon. Lisbon says olá!' });
  lamps([126, 60], [132, 64]);

  // — PARIS — Eiffel Tower, Haussmann boulevards, boulangerie & café
  clearArea(135, 17, 151, 32, G.GRASS);
  plaza(136, 22, 151, 30);
  building(139, 17, 3, 5, 'eiffel', { name: 'Eiffel Tower', info: 'The wrought-iron lattice of the Eiffel Tower. Sunset at Sacré-Cœur is on the 2026 list.' });
  building(143, 17, 3, 3, 'haussmann', { variant: 0 });
  building(148, 17, 3, 3, 'haussmann', { variant: 1, name: 'Boulangerie', action: 'boulangerie', info: 'Fresh baguettes, warm croissants. Paris, Summer 2026.' });
  building(136, 26, 3, 3, 'haussmann', { variant: 2 });
  building(140, 28, 3, 2, 'haussmann', { variant: 1, info: 'Haussmann boulevards: cream stone, wrought-iron balconies, zinc roofs.' });
  building(149, 26, 3, 3, 'haussmann', { variant: 0 });
  obj(150, 21, O.CAFE_TABLE); // terrasse outside the boulangerie
  obj(143, 30, O.BENCH); obj(138, 30, O.FLOWERPOT);
  lamps([137, 22], [145, 22], [151, 24], [144, 29]);

  // — AMSTERDAM — concentric canal rings, tulips, windmill
  clearArea(146, 3, 167, 15);
  plaza(149, 5, 165, 14);
  for (const y of [6, 9, 12]) rect(149, y, 165, y, water);   // Heren-, Keizers- & Prinsengracht
  rect(149, 6, 149, 12, water); rect(165, 6, 165, 12, water); // the ring's ends
  building(150, 3, 2, 2, 'dutch', { variant: 0, info: 'Narrow canal houses lean together like old friends.' });
  building(152, 3, 2, 2, 'dutch', { variant: 1 });
  building(159, 3, 2, 2, 'dutch', { variant: 2 });
  building(161, 3, 2, 2, 'dutch', { variant: 3 });
  building(163, 3, 2, 2, 'dutch', { variant: 1 });
  building(154, 3, 2, 2, 'dutch', { variant: 0, name: 'Canal House Museum', info: 'Seventeenth-century merchants hoisted furniture up through the windows. The hooks are still there.' });
  building(150, 7, 2, 2, 'dutch', { variant: 3 });
  building(163, 7, 2, 2, 'dutch', { variant: 2 });
  building(151, 13, 2, 2, 'dutch', { variant: 2 });
  building(162, 13, 2, 2, 'dutch', { variant: 1 });
  building(146, 9, 2, 2, 'windmill', { name: 'Windmill', info: 'A windmill turning slowly over the tulip fields.' });
  rect(139, 4, 148, 14, (x, y) => {
    if (isLand(x, y) && (x + y) % 2 === 0 && !(x >= 146 && x <= 147 && y >= 9 && y <= 10)) { setG(x, y, G.TULIPS); setO(x, y, O.NONE); }
  });
  obj(153, 10, O.BIKE); obj(160, 8, O.BIKE); obj(164, 14, O.BIKE);
  lamps([151, 10], [163, 11], [149, 14]); // kept off the canal bridges

  // — LUCERNE — Chapel Bridge, Water Tower, alpine lake
  clearArea(159, 19, 174, 29, G.SNOW);
  plaza(160, 23, 166, 28);
  building(159, 19, 3, 2, 'chalet', { variant: 1 });
  building(162, 19, 3, 2, 'chalet', { variant: 0, name: 'Lake Steamer Office', info: 'Paddle steamers cross Lake Lucerne every hour. Mount Pilatus looms behind.' });
  building(171, 23, 2, 3, 'tower', { name: 'Water Tower', info: 'The old wooden Chapel Bridge and its stone water tower.' });
  rect(166, 22, 174, 22, (x, y) => setG(x, y, G.BRIDGE_H)); // Kapellbrücke
  obj(168, 21, O.BOAT);
  lamps([160, 23], [166, 28]);

  // — INTERLAKEN — chalets at the Jungfrau gateway
  clearArea(157, 32, 168, 40, G.SNOW);
  plaza(159, 35, 166, 38);
  building(157, 32, 3, 2, 'chalet', { variant: 0, name: 'Alpine Chalet', info: 'A cosy chalet. Next stop (2026): Jungfraujoch — Top of Europe.' });
  building(165, 32, 3, 2, 'chalet', { variant: 1 });
  building(160, 32, 2, 2, 'chalet', { variant: 1 });
  lamps([159, 35], [166, 38]);

  // — LAKE COMO — lakeside villas and a ferry pier
  clearArea(176, 21, 184, 34, G.GRASS);
  plaza(177, 24, 183, 30);
  building(177, 21, 2, 2, 'italian', { variant: 0 });
  building(181, 21, 2, 2, 'italian', { variant: 2, name: 'Lakeside Villa', info: 'A villa on the water. The 2026 plan: ferry across Lake Como.' });
  building(177, 31, 2, 2, 'italian', { variant: 3 });
  rect(184, 27, 185, 27, (x, y) => setG(x, y, G.PIER));
  obj(186, 25, O.BOAT);
  lamps([177, 24], [183, 30]);

  // — MILAN — the Duomo piazza
  clearArea(176, 37, 189, 47, G.DRY);
  plaza(177, 40, 188, 46);
  building(181, 37, 4, 3, 'duomo', { name: 'Duomo', info: 'A forest of white marble spires. Rooftop climb: Summer 2026.' });
  building(176, 38, 2, 2, 'italian', { variant: 1 });
  building(186, 38, 2, 2, 'italian', { variant: 3, name: 'Galleria', info: 'The Galleria Vittorio Emanuele II. Spin on the bull\'s mosaic for luck.' });
  lamps([178, 40], [188, 40], [178, 46]);

  // — LA SPEZIA / Cinque Terre — pastel cliffside town
  clearArea(179, 48, 189, 57, G.DRY);
  plaza(180, 51, 187, 55);
  building(180, 48, 2, 2, 'italian', { variant: 0 });
  building(182, 48, 2, 2, 'italian', { variant: 2 });
  building(187, 48, 2, 2, 'italian', { variant: 1 });
  building(187, 52, 2, 2, 'italian', { variant: 3, info: 'Pastel houses stacked up the cliff — Cinque Terre trail starts here.' });
  for (const [x, y] of [[188, 56], [189, 55], [189, 56]]) if (isLand(x, y)) setG(x, y, G.CLIFF);
  obj(180, 57, O.BOAT);

  // — CÔTE D'AZUR — Cannes · Nice · Monaco along one long promenade
  // CANNES
  clearArea(152, 44, 160, 55, G.DRY);
  plaza(153, 47, 159, 52);
  building(154, 44, 3, 2, 'palais', { name: 'Palais des Festivals', info: 'The red carpet steps. Paparazzi not included.' });
  building(158, 44, 2, 2, 'riviera', { variant: 3 });
  rect(155, 46, 155, 50, (x, y) => setG(x, y, G.CARPET));
  // NICE
  clearArea(161, 44, 169, 55, G.DRY);
  plaza(162, 47, 168, 52);
  building(162, 44, 2, 2, 'riviera', { variant: 0, info: 'Pastel façades on the Promenade. Socca for lunch.' });
  building(166, 44, 2, 2, 'riviera', { variant: 1, name: 'Castle Hill', info: 'Colline du Château: climb up for sunset over the Baie des Anges.' });
  // MONACO
  clearArea(170, 44, 177, 55, G.DRY);
  plaza(171, 47, 177, 52);
  building(171, 44, 3, 2, 'casino', { name: 'Casino', info: 'The famous casino square. Coastal trail to Plage de la Mala nearby.' });
  building(175, 44, 2, 2, 'riviera', { variant: 2 });
  rect(173, 56, 173, 57, (x, y) => setG(x, y, G.PIER)); // harbour jetty
  obj(171, 57, O.YACHT); obj(175, 57, O.YACHT); obj(176, 58, O.YACHT); obj(166, 57, O.BOAT); obj(158, 57, O.YACHT);
  // Palm-lined Promenade des Anglais on the sand
  for (const x of [154, 158, 162, 168, 171, 176]) obj(x, 53, O.PALM);
  obj(157, 54, O.UMBRELLA); obj(164, 55, O.UMBRELLA); obj(169, 54, O.UMBRELLA);
  lamps([153, 47], [162, 47], [171, 47], [177, 52]);

  // — BARCELONA — Sagrada Família terracotta plaza
  clearArea(137, 54, 150, 63, G.DRY);
  plaza(139, 58, 149, 62, G.PLAZA);
  building(142, 54, 3, 4, 'sagrada', { name: 'Basílica', info: 'Spires like dripping sandcastles. Sunset picnic at the Bunkers del Carmel.' });
  building(138, 55, 2, 2, 'med', { variant: 0 });
  building(149, 55, 2, 2, 'med', { variant: 1 });
  building(137, 62, 2, 2, 'med', { variant: 2, name: 'Tapas Bar', info: 'Paella night. The pan was the size of a table.' });
  lamps([139, 58], [149, 58]);
  obj(141, 62, O.BENCH);

  // — MÁLAGA — Alcazaba fortress, chiringuito beach
  clearArea(126, 67, 136, 74, G.DRY);
  plaza(128, 70, 135, 73, G.PLAZA);
  building(131, 67, 3, 2, 'alcazaba', { name: 'Alcazaba', info: 'Moorish fortress walls above the port. Caminito del Rey is inland.' });
  building(134, 67, 2, 2, 'med', { variant: 1 });
  building(126, 72, 2, 2, 'med', { variant: 3, name: 'Chiringuito', info: 'Beach bar. Sardine espetos sizzling over olive wood.' });
  obj(128, 74, O.UMBRELLA); obj(134, 74, O.UMBRELLA);
  lamps([128, 70], [135, 70]);

  // — NERJA — white lanes, coastal cliffs, the Maro waterfall
  clearArea(137, 64, 146, 73, G.DRY);
  plaza(138, 67, 143, 71, G.PLAZA);
  building(137, 64, 2, 2, 'med', { variant: 0, info: 'Frigiliana-style white lanes and bright blue doors.' });
  building(140, 64, 2, 2, 'med', { variant: 2 });
  rect(144, 66, 145, 70, (x, y) => { if (isLand(x, y)) setG(x, y, G.CLIFF); });
  setG(144, 68, G.WATERFALL); setG(144, 69, G.WATERFALL);

  // ─────────── MOROCCO ───────────

  // — TANGIER (no sticker) — Kasbah & the Caves of Hercules
  clearArea(125, 79, 140, 86, G.DESERT);
  plaza(128, 81, 139, 85, G.PLAZA);
  building(134, 79, 2, 2, 'moroccan', { variant: 1, name: 'Tangier Kasbah', info: 'The Kasbah of Tangier, white and blue above the strait.' });
  building(137, 79, 2, 2, 'moroccan', { variant: 0 });
  building(125, 81, 2, 2, 'cave', { name: 'Caves of Hercules', action: 'cave', questId: 'mint_tea_trail', flag: 'hercules_cave', info: 'The Caves of Hercules. From inside, the sea-opening is shaped like Africa.' });
  lamps([132, 81], [139, 85]);

  // — LARACHE — medina gate, mint tea, Atlantic fishing port
  clearArea(125, 87, 138, 94, G.DESERT);
  plaza(127, 89, 136, 93, G.PLAZA);
  building(125, 87, 3, 2, 'medina', { name: 'Medina Gate', info: 'Old medina walls glow orange at sunset.' });
  building(131, 87, 2, 2, 'moroccan', { variant: 0, name: 'Mint Tea Stall', action: 'teastall', questId: 'mint_tea_trail', flag: 'larache_tea', info: 'Mint tea, poured from a great height so it foams just right. Restores 25 HP.' });
  obj(130, 88, O.TEATABLE);
  building(136, 87, 2, 2, 'moroccan', { variant: 2 });
  rect(122, 91, 124, 91, (x, y) => setG(x, y, G.PIER)); // fishing jetty
  obj(121, 90, O.BOAT); obj(122, 93, O.BOAT); obj(121, 88, O.BOAT);
  lamps([127, 89], [136, 93]);

  // — RABAT — Hassan Tower & the Kasbah of the Udayas
  clearArea(125, 95, 140, 102, G.DESERT);
  plaza(127, 98, 138, 101, G.PLAZA);
  building(137, 95, 2, 4, 'hassan', { name: 'Hassan Tower', info: 'The great unfinished minaret of Rabat. Visit planned for 2026.' });
  building(125, 95, 3, 2, 'medina', { variant: 1, name: 'Kasbah of the Udayas', info: 'Blue-washed kasbah lanes above the Atlantic.' });
  building(131, 95, 2, 2, 'moroccan', { variant: 1 });
  lamps([127, 98], [134, 101]);

  // — ATLAS OASIS — palms around a spring at the end of the caravan trail
  ellipse(153, 91, 3.4, 2.4, (x, y) => { if (isLand(x, y)) { setG(x, y, G.GRASS); setO(x, y, O.NONE); } });
  ellipse(153, 91, 1.2, 0.7, water);
  for (const [x, y] of [[150, 92], [156, 90], [152, 93], [155, 89], [151, 89]]) obj(x, y, O.PALM);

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
  // Vancouver Island: Island Highway, Tofino spur, bridge to Vancouver
  road([[12, 25], [12, 58]]);
  road([[8, 40], [12, 40]]);
  road([[17, 23], [27, 23]]);
  // Route 1: Vancouver → Rockies pass → Ontario → Ottawa
  road([[31, 28], [31, 41]], 2);
  road([[31, 41], [63, 41]], 2);
  // Trans-Canada east: Ottawa → Montréal; Hwy 416/401 south to Toronto
  road([[75, 41], [82, 41]], 2);
  road([[66, 47], [66, 55], [58, 55], [58, 61]]);
  // Montréal: canal bridges, north to Québec City, east to the Maritimes
  for (const x of [84, 88, 92]) road([[x, 44], [x, 46]]);
  road([[89, 40], [89, 28], [95, 28], [95, 25]]);
  road([[94, 47], [98, 47], [98, 53]]);
  road([[103, 56], [105, 56], [105, 70]]);
  // Atlantic crossing: Halifax pier → isle → Lisbon pier (walkable!)
  road([[104, 70], [113, 70]], 1, G.PIER);
  road([[113, 70], [116, 70], [116, 64], [118, 64]]);
  road([[118, 64], [124, 64]], 1, G.PIER);
  // Iberia
  road([[132, 60], [139, 60]]);                 // Lisbon → Barcelona
  road([[127, 65], [127, 70], [128, 70]]);      // Lisbon → Málaga
  road([[135, 71], [138, 71]]);                 // Málaga → Nerja (Costa del Sol)
  road([[143, 62], [143, 67]]);                 // Barcelona → Nerja
  road([[130, 73], [130, 81]]);                 // Strait of Gibraltar bridge
  // France: Paris ↔ Pyrenees pass ↔ Barcelona, Autoroute du Soleil to Cannes
  road([[146, 30], [146, 58]], 2);
  road([[148, 40], [153, 40], [153, 47]]);
  road([[153, 51], [180, 51]]);                 // Riviera promenade → La Spezia
  road([[146, 22], [146, 15], [157, 15], [157, 4]]); // north to Amsterdam
  road([[151, 24], [160, 24]]);                 // Paris → Lucerne
  // Swiss Alps & Italy
  road([[163, 28], [163, 35]]);                 // Lucerne → Interlaken
  road([[166, 27], [177, 27]]);                 // Lucerne → Lake Como
  road([[179, 30], [179, 40]]);                 // Alpine trail: Como → Milan
  road([[185, 46], [185, 51]]);                 // Milan → La Spezia
  // Morocco: Atlantic coast road, caravan trail to the oasis
  road([[134, 85], [134, 89]]);
  road([[129, 93], [129, 98]]);
  road([[139, 83], [152, 83], [152, 88]]);

  // Wooden piers & bridges in towns
  setG(157, 6, G.BRIDGE_V); setG(157, 9, G.BRIDGE_V); setG(157, 12, G.BRIDGE_V);
  setG(153, 6, G.BRIDGE_V); setG(161, 12, G.BRIDGE_V); setG(161, 9, G.BRIDGE_V);

  // ═══ 10. ENTITIES ═══
  const signs = [
    // ── Town signs ──
    { x: 61, y: 44, title: 'OTTAWA', text: 'OTTAWA — HOME TOWN.\nWhere every quest begins. uOttawa Graph Lab ◀ · Ortho Clinic ▼ · 22 city stickers are scattered across the world!' },
    { x: 35, y: 27, title: 'VANCOUVER', text: 'VANCOUVER, B.C.\nStanley Park seawall ◀ · Gastown · Granville Island ▼' },
    { x: 18, y: 22, title: 'NANAIMO', text: 'NANAIMO — FERRY LANDING.\nHome of the legendary Nanaimo bar. Bridge to Vancouver ▶' },
    { x: 9, y: 37, title: 'TOFINO', text: 'TOFINO — COX BAY.\nSurf\'s up. The Pacific is FREEZING.' },
    { x: 11, y: 56, title: 'VICTORIA', text: 'VICTORIA — INNER HARBOUR.\nWhale watching tours daily. Look east of the wharf!' },
    { x: 64, y: 64, title: 'TORONTO', text: 'TORONTO.\nCN Tower EdgeWalk ▲ · Kensington Market ◀ · Lake Ontario ▼' },
    { x: 81, y: 43, title: 'MONTRÉAL', text: 'MONTRÉAL.\nOld Port, Notre-Dame and the Lachine Canal.' },
    { x: 96, y: 25, title: 'QUÉBEC', text: 'QUÉBEC CITY.\nThe old walled city on the St. Lawrence. Château Frontenac ▲' },
    { x: 93, y: 58, title: 'MONCTON', text: 'MONCTON, N.B.\nHopewell Rocks: the highest tides on Earth ▼' },
    { x: 93, y: 74, title: 'HALIFAX', text: 'HALIFAX, N.S.\nSurf beach ▼ · Lighthouse ▶ · Atlantic pier to Europe ▶' },
    { x: 114, y: 71, title: 'ATLANTIC ISLE', text: 'MID-ATLANTIC REST STOP.\nWest: Halifax · East: Lisbon & Europe. Mind the waves!' },
    { x: 125, y: 66, title: 'IBERIA', text: 'WELCOME TO EUROPE! — LISBON PORT.\nBarcelona ▶ · Málaga ▼ · Paris ▲ via the Pyrenees.' },
    { x: 135, y: 23, title: 'PARIS', text: 'PARIS.\nThe Eiffel Tower, boulangeries and Sacré-Cœur sunsets.' },
    { x: 148, y: 16, title: 'AMSTERDAM', text: 'AMSTERDAM.\nThe Jordaan canals ▲. Watch out for bicycles!' },
    { x: 167, y: 37, title: 'INTERLAKEN', text: 'INTERLAKEN.\nGateway to the Jungfrau. Elevation: very.' },
    { x: 159, y: 26, title: 'LUCERNE', text: 'LUCERNE.\nChapel Bridge, lake steamers and Alpine air.' },
    { x: 181, y: 32, title: 'LAKE COMO', text: 'LAKE COMO.\nFerries cross the lake every hour.' },
    { x: 188, y: 43, title: 'MILANO', text: 'MILANO.\nDuomo rooftop climb ▲' },
    { x: 181, y: 56, title: 'LA SPEZIA', text: 'LA SPEZIA.\nCinque Terre coastal trail starts here.' },
    { x: 160, y: 46, title: 'CANNES', text: 'CANNES — LA CROISETTE.\nRed carpet this way!' },
    { x: 161, y: 53, title: 'NICE', text: 'NICE — PROMENADE DES ANGLAIS.\nCastle Hill sunsets ▲' },
    { x: 170, y: 53, title: 'MONACO', text: 'MONACO.\nHarbour of yachts. Coastal trail to Plage de la Mala.' },
    { x: 150, y: 60, title: 'BARCELONA', text: 'BARCELONA.\nBunkers del Carmel ▲ · Camí de Ronda ▶' },
    { x: 126, y: 70, title: 'MÁLAGA', text: 'MÁLAGA.\nSardine espetos on the beach. Caminito del Rey inland.' },
    { x: 142, y: 72, title: 'NERJA', text: 'NERJA.\nKayak to the Maro waterfall ▶' },
    { x: 139, y: 86, title: 'TANGIER', text: 'TANGIER.\nCaves of Hercules ◀ — the cave mouth is shaped like Africa!' },
    { x: 137, y: 93, title: 'LARACHE', text: 'LARACHE — العرائش.\nPort, medina and Atlantic sunsets.' },
    { x: 139, y: 101, title: 'RABAT', text: 'RABAT — الرباط.\nHassan Tower and the Kasbah of the Udayas.' },
    { x: 127, y: 84, title: 'CAVES', text: 'CAVES OF HERCULES.\nThe sea-cave opening looks just like a map of Africa.' },
    // ── Route signposts at key junctions ──
    { x: 36, y: 40, title: 'ROUTE 1', text: 'ROUTE 1 — ◀ VANCOUVER · OTTAWA ▶\nThe Rocky Mountain pass. Lake Louise is just up the valley.' },
    { x: 50, y: 40, title: 'ROUTE 1', text: 'ROUTE 1 — ◀ VANCOUVER · OTTAWA ▶\nYou\'re through the Rockies! Ontario farmland ahead.' },
    { x: 13, y: 39, title: 'ISLAND HWY', text: 'ISLAND HIGHWAY — ▲ NANAIMO · VICTORIA ▼\nTofino & Cox Bay ◀' },
    { x: 30, y: 33, title: 'SEA-TO-SKY', text: 'SEA-TO-SKY — ▲ VANCOUVER · ROCKIES ▼\nStanley Park seawall loops the north shore.' },
    { x: 80, y: 40, title: 'TRANS-CANADA EAST', text: 'TRANS-CANADA EAST — ◀ OTTAWA · MONTRÉAL ▶\nQuébec City ▲ · the Maritimes beyond.' },
    { x: 67, y: 54, title: 'HIGHWAY 416', text: 'HIGHWAY 416 / 401 — ▲ OTTAWA · TORONTO ▼\nCN Tower straight ahead.' },
    { x: 90, y: 30, title: 'ROUTE 138', text: 'CHEMIN DU ROY — ▼ MONTRÉAL · QUÉBEC CITY ▲\nCross the St. Lawrence bridge.' },
    { x: 99, y: 48, title: 'MARITIME ROAD', text: 'MARITIME ROAD — ◀ MONTRÉAL · MONCTON ▼\nFive friends, one car.' },
    { x: 106, y: 58, title: 'NOVA SCOTIA', text: 'NOVA SCOTIA TRAIL — ▲ MONCTON · HALIFAX ▼\nHopewell Rocks ◀ at low tide.' },
    { x: 133, y: 61, title: 'IBERIAN HWY', text: 'IBERIAN HIGHWAY — ◀ LISBON PORT · BARCELONA ▶\nMálaga ▼ along the coast.' },
    { x: 145, y: 48, title: 'PYRENEES PASS', text: 'PYRENEES PASS — ▲ PARIS · BARCELONA ▼\nThe Côte d\'Azur ▶ via the Autoroute du Soleil.' },
    { x: 149, y: 39, title: 'AUTOROUTE', text: 'AUTOROUTE DU SOLEIL — ◀ PARIS · CANNES ▶\nSunshine guaranteed (mostly).' },
    { x: 145, y: 14, title: 'NORTH SEA RD', text: 'NORTH SEA ROAD — ▲ AMSTERDAM · PARIS ▼\nTulip fields ◀' },
    { x: 155, y: 25, title: 'ALPINE ROAD', text: 'ALPINE ROAD — ◀ PARIS · LUCERNE ▶\nSnow chains recommended past here.' },
    { x: 178, y: 35, title: 'ALPINE TRAIL', text: 'ALPINE TRAIL — ▲ LUCERNE · MILANO ▼\nLake Como ▲ · Interlaken ◀ over the pass.' },
    { x: 178, y: 50, title: 'RIVIERA ROAD', text: 'RIVIERA COAST ROAD — ◀ CANNES · LA SPEZIA ▶\nNice & Monaco along the promenade.' },
    { x: 137, y: 70, title: 'COSTA DEL SOL', text: 'COSTA DEL SOL — ◀ MÁLAGA · NERJA ▶\nBarcelona ▲ up the coast.' },
    { x: 131, y: 74, title: 'STRAIT BRIDGE', text: 'STRAIT OF GIBRALTAR — ▲ SPAIN · MOROCCO ▼\n14 km of sea between two continents.' },
    { x: 135, y: 88, title: 'COAST ROAD', text: 'ATLANTIC COAST ROAD — ▲ TANGIER · RABAT ▼\nLarache\'s medina right here.' },
    { x: 140, y: 82, title: 'CARAVAN TRAIL', text: 'CARAVAN TRAIL — ◀ TANGIER · ATLAS OASIS ▶\nPalms, a spring, and camels who judge you.' },
  ];

  // Sprite keys map to NPC outfits in sprites.js
  const npcs = [
    // ── CANADA ──
    { id: 'prof', x: 68, y: 40, dir: 'down', sprite: 'guide', name: 'PROF. ATLAS', questId: 'ottawa_launch', lines: [
      'Ah, YOUSSEF! Welcome back to OTTAWA, your home town.',
      'The world is dotted with 22 CITY STICKERS — gold capsules for places you\'ve been, cyan ones for your 2026 trip.',
      'Walk onto a capsule (or face it and press SPACE) to add it to your STICKERDEX.',
      'Before you go: check the packing list at your house, then drop by the uOttawa Graph Lab just south of it.',
      'Routes run WEST to the Pacific and EAST to the Atlantic — and a pier crosses the ocean to Europe!',
      'Tired legs? Hold SHIFT to run, or press M to FLY anywhere. Now go — fill that Stickerdex!',
    ] },
    // A fictional uOttawa graph-theory lab-mate (not a real person)
    { id: 'graph_colleague', x: 65, y: 45, dir: 'left', sprite: 'researcher', name: 'LAB MATE', questId: 'proper_triangulation', lines: [
      'YOUSSEF! Good timing — I was just sketching a proper triangulation on the lab whiteboard.',
      'Your M.Sc. thesis with Vida Dujmović — "Minimum Feature Size in Proper Triangulations." How small can the smallest feature get? A tight logarithmic bound. Very satisfying.',
      'Fun fact: this whole map is a planar graph. When you click to walk, A* finds the shortest path through it.',
      'Manhattan distance never overestimates on a grid, so A* stays optimal. My thesis-deadline estimates, on the other hand…',
      'So here\'s a proof to finish: show your travel graph is CONNECTED. Three continents, 18+ places, 5 wild sightings.',
      'Q.E.D. when you\'re back. Bring croissants.',
    ] },
    { id: 'toronto_friend', x: 54, y: 62, dir: 'right', sprite: 'friend', name: 'SQUAD MATE', lines: [
      'Still can\'t believe we did the CN Tower EdgeWalk. 356 m up, leaning back over Toronto, hands-free!',
      'Then straight to Kensington Market for the food crawl. Tacos, dumplings, churros… I regret nothing.',
      'Vancouver next, right? The crew\'s already arguing about who gets the window seat.',
    ] },
    { id: 'montreal_baker', x: 85, y: 49, dir: 'left', sprite: 'baker', name: 'BAGEL BAKER', lines: [
      'Salut Youssef! Ça va? The wood-fired oven\'s been going since 4 a.m.',
      'Sesame, poppy, everything — hand-rolled, boiled in honey water, then into the fire. C\'est ça, le secret.',
      'Take one for the road east. Québec City is just north, and the Maritimes are calling!',
    ] },
    { id: 'cyclist', x: 26, y: 22, dir: 'right', sprite: 'cyclist', name: 'CYCLIST', lines: [
      'Just finished the Stanley Park seawall loop!',
      'Your crew crossed the Capilano Suspension Bridge too, right? My knees still wobble thinking about it.',
      'And Granville Island market — you lot tried a sample from every single stall.',
    ] },
    { id: 'surfer', x: 5, y: 42, dir: 'down', sprite: 'surfer', name: 'SURFER', questId: 'pacific_crew', flag: 'tofino_plunge', lines: [
      'Dude! Cox Bay is pumping today.',
      'Remember the group swim with zero wetsuits? Legend says your teeth are still chattering.',
      'Bonfire\'s already going on the beach, just south of me. Bring marshmallows — and your camera.',
    ] },
    { id: 'captain_v', x: 17, y: 60, dir: 'right', sprite: 'captain', name: 'HARBOUR CAPTAIN', questId: 'pacific_crew', flag: 'spot_orcas', lines: [
      'Ahoy! Welcome to Victoria\'s Inner Harbour.',
      'See that spout out east of the wharf? Orcas! Best whale watching on the coast.',
      'Grab fish & chips at Fisherman\'s Wharf before the sunset.',
    ] },
    // Fictional Ottawa orthopaedic surgeon & physio (not a real person).
    // lines: before the duel · bootLines: the scripted post-surgery wake-up ·
    // recoveredLines: after the 2027 trip is rebooked. main.js picks the set
    // (and a one-line reminder in between).
    { id: 'physio', x: 72, y: 51, dir: 'left', sprite: 'doctor', name: 'DR. SAMI', questId: 'the_comeback', lines: [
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
    { id: 'aya', x: 100, y: 54, dir: 'down', sprite: 'friend', name: 'AYA', questId: 'maritime_road', flag: 'visit_aya', lines: [
      'YOUSSEF! You made it to Moncton — five friends, one car, and somehow everyone still talking!',
      'The kettle\'s on. Tide\'s going out — want to walk the ocean floor around the Hopewell Rocks? Just south of here.',
      'Drive safe to Halifax. And try not to wipe out on your first wave!',
    ] },
    { id: 'ferry', x: 106, y: 69, dir: 'down', sprite: 'captain', name: 'FERRY CAPTAIN', ferryIndex: 0, lines: [
      'Ahoy, traveller! The pier runs east across the Atlantic to Europe.',
    ] },
    // ── EUROPE ──
    { id: 'amsterdam_rider', x: 154, y: 8, dir: 'right', sprite: 'cyclist', name: 'CANAL CYCLIST', giftItem: 'stroopwafel', lines: [
      '*TRING TRING!* Watch out — Jordaan bikes have right of way, and they know it.',
      'First time on the canals? Rule one: never stand in the red lane. Rule two: always carry stroopwafels.',
      'Here, have one fresh off the market griddle. Set it on your coffee so the caramel melts!',
    ] },
    { id: 'paris_barista', x: 151, y: 21, dir: 'left', sprite: 'barista', name: 'CAFÉ REGULAR', giftItem: 'croissant', lines: [
      'Bonjour! Fancy a game? I play the Sicilian every morning with my espresso.',
      'You benchmarked seven language models at chess? Mon dieu. Did any of them remember where their knights were?',
      'Summer 2026, you say? Then Sacré-Cœur at sunset is non-negotiable. Go up the steps — the whole city turns gold.',
      'Take a croissant. Still warm. Bon voyage!',
    ] },
    { id: 'nice_snorkeler', x: 165, y: 54, dir: 'up', sprite: 'snorkeler', name: 'COVE SNORKELER', lines: [
      'Just surfaced from Paloma Beach! Walk the Sentier Littoral around Cap Ferrat — the water is impossibly clear.',
      'Socca for lunch in the old town: crispy chickpea pancake, lots of black pepper. Trust me.',
      'Then take the coastal trail from Monaco to Plage de la Mala. Hidden cove, zero crowds.',
    ] },
    { id: 'bcn_picnicker', x: 148, y: 61, dir: 'left', sprite: 'hiker', name: 'BUNKERS LOCAL', giftItem: 'paella', lines: [
      'Golden hour at the Bunkers del Carmel — the whole city glows. Best picnic spot in Barcelona.',
      'Tomorrow? Camí de Ronda on the Costa Brava. Cliff paths, hidden coves, very sweaty.',
      'Leftover paella? The pan was the size of a table, there\'s plenty. ¡Buen provecho!',
    ] },
    { id: 'chef', x: 129, y: 72, dir: 'up', sprite: 'chef', name: 'MÁLAGA CHEF', questId: 'mint_tea_trail', flag: 'malaga_chef', giftItem: 'espeto', lines: [
      '¡Hola! Sardine espetos, grilled on olive wood right on the sand.',
      'You ate four plates last summer. The chiringuito still talks about it.',
      'Take one for the road — the strait to Morocco is just south. Say hi to Tangier for me!',
    ] },
    { id: 'hiker', x: 141, y: 70, dir: 'left', sprite: 'hiker', name: 'HIKER', lines: [
      'Kayak east past the cliffs and you\'ll find the Maro waterfall pouring into the sea.',
      'And the Caminito del Rey? Planks bolted to a gorge wall, 100 m up. You did it. Respect.',
      'Frigiliana is up the hill — white lanes, blue doors, and the best views on the Costa del Sol.',
    ] },
    { id: 'alpine', x: 162, y: 37, dir: 'down', sprite: 'alpine', name: 'MOUNTAIN GUIDE', lines: [
      'Grüezi! In summer 2026 you\'re headed up to Jungfraujoch — the Top of Europe.',
      'Pack layers. It\'s snowing up there even in July!',
    ] },
    // ── MOROCCO ──
    { id: 'friend_ma', x: 128, y: 91, dir: 'right', sprite: 'local', name: 'OLD FRIEND', giftItem: 'mint_tea', lines: [
      'Marhba, YOUSSEF! Larache missed you.',
      'Fresh fish at the port, mint tea after, and the Atlantic sunset to finish. Same as always.',
      'Stop by the Mint Tea Stall right next door — nana mint, lots of sugar, poured from up high. Tell them I sent you!',
      'Rabat is just south — the Hassan Tower is waiting for you in 2026.',
    ] },
    { id: 'rabat_storyteller', x: 136, y: 96, dir: 'right', sprite: 'local', name: 'STORYTELLER', questId: 'mint_tea_trail', flag: 'rabat_story', lines: [
      'Marhba bik f Rabat, Youssef! مرحبا بيك — sit, sit.',
      'This is Hassan Tower. The sultan dreamed of the greatest mosque in the world… and the minaret stopped here, forever unfinished.',
      'Walk north to the Kasbah of the Udayas. Blue-washed lanes, and the Atlantic crashing below the walls.',
      'Every traveller leaves a story here. Yours goes from Ottawa to Rabat. Not bad, ya Youssef. Not bad at all.',
    ] },
  ];

  // Visible duel trainers. Each one stands in its town like an NPC; main.js
  // looks the battle spec up in config.duelists by id.
  const duelists = [
    { id: 'tide_warden', x: 7, y: 41, dir: 'left', sprite: 'duelist_tide', name: 'TIDE WARDEN', title: 'COX BAY SWELL', arc: 'pacific', role: 'boss' },
    { id: 'gale_captain', x: 105, y: 72, dir: 'up', sprite: 'duelist_gale', name: 'GALE CAPTAIN', title: 'FUNDY SQUALL', arc: 'atlantic', role: 'boss' },
    { id: 'gorge_guardian', x: 134, y: 71, dir: 'left', sprite: 'duelist_gorge', name: 'GORGE GUARDIAN', title: 'CAMINITO DEL REY', arc: 'med', role: 'midboss' },
    { id: 'atlas_mirage', x: 135, y: 91, dir: 'left', sprite: 'duelist_atlas', name: 'ATLAS MIRAGE', title: 'STRAIT OF GIBRALTAR', arc: 'med', role: 'boss' },
    { id: 'tower_ace', x: 56, y: 61, dir: 'right', sprite: 'duelist_ace', name: 'TOWER ACE', title: 'SKYLINE RIVAL', arc: 'pacific', role: 'rival' },
    { id: 'canal_racer', x: 161, y: 10, dir: 'left', sprite: 'duelist_racer', name: 'CANAL RACER', title: 'JORDAAN SPRINT', arc: 'med', role: 'rival' },
  ];

  // Moored ferries: interacting from the pier offers a crossing
  const ferries = [
    { x: 109, y: 69, to: { x: 126, y: 63, dir: 'right' }, dest: 'EUROPE', prompt: 'Board the ferry and sail east to Europe?' },
    { x: 122, y: 63, to: { x: 103, y: 71, dir: 'left' }, dest: 'HALIFAX', prompt: 'Board the ferry and sail west to Halifax?' },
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
    { id: 'photo_ottawa',  x: 69,  y: 37, dir: 'up',    city: 'OTTAWA',  subject: 'Parliament Hill',       questId: 'a7iii_roll' },
    { id: 'photo_tofino',  x: 4,   y: 45, dir: 'right', city: 'TOFINO',  subject: 'the Cox Bay bonfire',   questId: 'a7iii_roll' },
    { id: 'photo_paris',   x: 140, y: 22, dir: 'up',    city: 'PARIS',   subject: 'the Eiffel Tower',      questId: 'a7iii_roll' },
    { id: 'photo_nerja',   x: 143, y: 68, dir: 'right', city: 'NERJA',   subject: 'the Maro Waterfall',    questId: 'a7iii_roll' },
    { id: 'photo_tangier', x: 127, y: 81, dir: 'left',  city: 'TANGIER', subject: 'the Caves of Hercules', questId: 'a7iii_roll' },
    { id: 'photo_rabat',   x: 136, y: 97, dir: 'right', city: 'RABAT',   subject: 'Hassan Tower',          questId: 'a7iii_roll' },
  ];
  for (const e of [...signs, ...npcs, ...duelists, ...photoSpots]) {
    setO(e.x, e.y, O.NONE);
    if (groundSolid(getG(e.x, e.y))) setG(e.x, e.y, G.PATH);
  }
  setO(SPAWN.x, SPAWN.y, O.NONE);
  setO(CLINIC_SPAWN.x, CLINIC_SPAWN.y, O.NONE);

  // ═══ 11. ZONES (banners) ═══
  // Smaller zones win. City zones stay under 400 tiles (cityZoneAt), regions
  // are 400+ (regionZoneAt). [name, subtitle, x0, y0, x1, y1, continent] —
  // continent is null only for the open-sea Atlantic zones.
  const zones = [
    ['OTTAWA', 'HOME TOWN · CANADA', 62, 32, 78, 53, 'CANADA'],
    ['VANCOUVER', 'BRITISH COLUMBIA', 23, 13, 36, 33, 'CANADA'],
    ['NANAIMO', 'VANCOUVER ISLAND', 8, 16, 19, 28, 'CANADA'],
    ['TOFINO', 'VANCOUVER ISLAND', 2, 33, 11, 47, 'CANADA'],
    ['VICTORIA', 'VANCOUVER ISLAND', 7, 53, 24, 66, 'CANADA'],
    ['TORONTO', 'ONTARIO', 49, 55, 65, 72, 'CANADA'],
    ['MONTRÉAL', 'QUÉBEC', 80, 36, 95, 51, 'CANADA'],
    ['QUÉBEC CITY', 'QUÉBEC', 88, 11, 103, 27, 'CANADA'],
    ['MONCTON', 'NEW BRUNSWICK', 91, 49, 106, 60, 'CANADA'],
    ['HOPEWELL ROCKS', 'BAY OF FUNDY', 91, 61, 106, 67, 'CANADA'],
    ['HALIFAX', 'NOVA SCOTIA', 91, 68, 107, 81, 'CANADA'],
    ['ATLANTIC ISLE', 'MID-ATLANTIC', 108, 60, 123, 76, null],
    ['ATLANTIC PORT', 'LISBON · IBERIA', 124, 56, 134, 66, 'EUROPE'],
    ['PARIS', 'FRANCE', 134, 16, 152, 32, 'EUROPE'],
    ['AMSTERDAM', 'NETHERLANDS', 145, 2, 167, 15, 'EUROPE'],
    ['LUCERNE', 'SWITZERLAND', 158, 18, 174, 30, 'EUROPE'],
    ['INTERLAKEN', 'SWITZERLAND', 156, 31, 169, 41, 'EUROPE'],
    ['LAKE COMO', 'ITALY', 175, 20, 189, 35, 'EUROPE'],
    ['MILANO', 'ITALY', 175, 36, 190, 47, 'EUROPE'],
    ['LA SPEZIA', 'ITALY', 178, 48, 190, 59, 'EUROPE'],
    ['CANNES', 'FRANCE', 151, 43, 160, 56, 'EUROPE'],
    ['NICE', 'FRANCE', 161, 43, 169, 56, 'EUROPE'],
    ['MONACO', 'MONACO', 170, 43, 177, 59, 'EUROPE'],
    ['BARCELONA', 'SPAIN', 136, 54, 151, 63, 'EUROPE'],
    ['MÁLAGA', 'SPAIN', 125, 67, 136, 75, 'EUROPE'],
    ['NERJA', 'SPAIN', 137, 64, 148, 74, 'EUROPE'],
    ['STRAIT OF GIBRALTAR', 'SPAIN ↔ MOROCCO', 126, 76, 134, 78, 'EUROPE'],
    ['TANGIER', 'MOROCCO', 124, 79, 141, 86, 'AFRICA'], // includes the Caves of Hercules
    ['LARACHE', 'MOROCCO', 120, 87, 139, 94, 'AFRICA'],
    ['RABAT', 'MOROCCO', 124, 95, 141, 103, 'AFRICA'],
    // Regions (large)
    ['PACIFIC COAST', 'CANADA · WEST', 0, 0, 36, 103, 'CANADA'],
    ['ROCKY MOUNTAINS', 'ROUTE 1', 37, 0, 48, 103, 'CANADA'],
    ['EASTERN CANADA', 'CANADA', 49, 0, 90, 103, 'CANADA'],
    ['THE MARITIMES', 'CANADA · EAST', 91, 0, 107, 103, 'CANADA'],
    ['ATLANTIC CROSSING', 'OPEN SEA', 108, 0, 123, 103, null],
    ['MOROCCO', 'AFRICA', 124, 78, 191, 103, 'AFRICA'],
    ['SWISS ALPS', 'EUROPE', 156, 16, 178, 43, 'EUROPE'],
    ['MEDITERRANEAN', 'EUROPE', 124, 44, 191, 77, 'EUROPE'],
    ['WESTERN EUROPE', 'EUROPE', 124, 0, 191, 43, 'EUROPE'],
  ].map(([name, sub, x0, y0, x1, y1, continent]) => ({ name, sub, x0, y0, x1, y1, continent, area: (x1 - x0 + 1) * (y1 - y0 + 1) }))
    .sort((a, b) => a.area - b.area);

  // ═══ 12. FLY DESTINATIONS ═══
  const flyPoints = [
    { id: 'ottawa', name: 'Ottawa', group: 'CANADA', x: 70, y: 44 },
    { id: 'vancouver', name: 'Vancouver', group: 'CANADA', x: 30, y: 25 },
    { id: 'nanaimo', name: 'Nanaimo', group: 'CANADA', x: 15, y: 24 },
    { id: 'tofino', name: 'Tofino', group: 'CANADA', x: 8, y: 39 },
    { id: 'victoria', name: 'Victoria', group: 'CANADA', x: 13, y: 59 },
    { id: 'toronto', name: 'Toronto', group: 'CANADA', x: 57, y: 64 },
    { id: 'montreal', name: 'Montréal', group: 'CANADA', x: 88, y: 47 },
    { id: 'quebec_city', name: 'Québec City', group: 'CANADA', x: 95, y: 22 },
    { id: 'moncton', name: 'Moncton', group: 'CANADA', x: 97, y: 56 },
    { id: 'halifax', name: 'Halifax', group: 'CANADA', x: 99, y: 75 },
    { id: 'port', name: 'Atlantic Port', group: 'EUROPE', x: 129, y: 62 },
    { id: 'paris', name: 'Paris', group: 'EUROPE', x: 144, y: 26 },
    { id: 'amsterdam', name: 'Amsterdam', group: 'EUROPE', x: 156, y: 14 },
    { id: 'interlaken', name: 'Interlaken', group: 'EUROPE', x: 164, y: 37 },
    { id: 'lucerne', name: 'Lucerne', group: 'EUROPE', x: 164, y: 27 },
    { id: 'lake_como', name: 'Lake Como', group: 'EUROPE', x: 181, y: 28 },
    { id: 'milan', name: 'Milan', group: 'EUROPE', x: 183, y: 44 },
    { id: 'la_spezia', name: 'La Spezia', group: 'EUROPE', x: 184, y: 54 },
    { id: 'cannes', name: 'Cannes', group: 'EUROPE', x: 157, y: 50 },
    { id: 'nice', name: 'Nice', group: 'EUROPE', x: 165, y: 50 },
    { id: 'monaco', name: 'Monaco', group: 'EUROPE', x: 174, y: 50 },
    { id: 'barcelona', name: 'Barcelona', group: 'EUROPE', x: 144, y: 61 },
    { id: 'malaga', name: 'Málaga', group: 'EUROPE', x: 132, y: 72 },
    { id: 'nerja', name: 'Nerja', group: 'EUROPE', x: 141, y: 69 },
    { id: 'tangier', name: 'Tangier', group: 'AFRICA', x: 133, y: 83 },
    { id: 'larache', name: 'Larache', group: 'AFRICA', x: 132, y: 92 },
    { id: 'rabat', name: 'Rabat', group: 'AFRICA', x: 132, y: 100 },
  ];
  for (const f of flyPoints) {
    setO(f.x, f.y, O.NONE);
    if (groundSolid(getG(f.x, f.y))) setG(f.x, f.y, G.PATH);
  }

  return finalizeWorld({ w: W, h: H, ground, objects, buildings, signs, npcs, duelists, ferries, stickers, zones, flyPoints, photoSpots, spawn: { ...SPAWN }, clinicSpawn: { ...CLINIC_SPAWN } });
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
  world.duelists = world.duelists || [];
  for (const s of world.signs) { blocked[s.y * w + s.x] = 1; entityAt.set(s.y * w + s.x, { type: 'sign', ref: s }); }
  for (const n of world.npcs) { blocked[n.y * w + n.x] = 1; entityAt.set(n.y * w + n.x, { type: 'npc', ref: n }); }
  for (const d of world.duelists) { blocked[d.y * w + d.x] = 1; entityAt.set(d.y * w + d.x, { type: 'duelist', ref: d }); }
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
  world.continentAt = (x, y) => {
    const z = world.cityZoneAt(x, y) || world.regionZoneAt(x, y);
    return z ? z.continent : null;
  };
  world.duelistById = (id) => world.duelists.find((d) => d.id === id) || null;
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
