// ═══════════════════════════════════════════════
// GEOGRAPHY — the natural layer (land, biomes, rivers,
// mountains, beaches, forests, meadows, wild tall grass).
//
// The coastlines and ranges are authored on the original 192×104
// "atlas" grid (one atlas tile = 2×2 world tiles) so the whole map keeps
// the shape the owner drew. `buildAtlas()` paints that grid; `upscale()`
// turns it into the 384×208 world with ragged natural edges and re-grows
// the vegetation at full resolution.
//
// `townWater: true` also paints the water that belongs to towns
// (Lachine Canal, Lake Lucerne, Lake Como, the Fundy lagoon). Region
// modules stamp that version under each town so every harbour, canal
// and beach sits exactly where the original town expects it.
// ═══════════════════════════════════════════════

import { G, O, isWaterGround } from '../tiles.js';
import { createCanvas, tileHash } from './canvas.js';

export const ATLAS_W = 192;
export const ATLAS_H = 104;
export const SCALE = 2;

export function buildAtlas({ townWater = false } = {}) {
  const c = createCanvas(ATLAS_W, ATLAS_H);
  const { W, H, getG, setG, setO, isLand, rect, ellipse, fillPoly, stroke } = c;
  const land = (t) => (x, y) => setG(x, y, t);

  // ═══ 1. LANDMASSES ═══
  fillPoly([[7, 12], [12, 11], [16, 13], [18, 18], [19, 26], [18, 34], [19, 42], [19, 50], [19, 57], [18, 62], [14, 66], [9, 65], [6, 61], [4, 54], [3, 46], [3, 38], [4, 30], [4, 22], [5, 16]], land(G.GRASS_DARK));
  fillPoly([[26, 5], [40, 3], [60, 2], [84, 3], [100, 4], [106, 10], [107.5, 18], [106.5, 26], [106.5, 34], [107.5, 44], [107.5, 54], [107.5, 62], [107.9, 70], [107.5, 78], [104, 84], [98, 88], [86, 90], [72, 91], [58, 91], [46, 89], [36, 85], [29, 79], [25, 70], [24, 60], [24, 48], [25, 38], [24, 28], [24, 18], [25, 10]], land(G.GRASS));
  ellipse(115.5, 67, 4, 4.6, land(G.SAND), 0.2);
  fillPoly([[132, 15], [138, 9], [146, 4], [156, 2], [190, 2], [190.9, 48], [189, 58], [190.9, 68], [188, 75], [185, 75], [183, 68], [181, 60], [178, 56.4], [170, 55.4], [160, 55.4], [153, 55.4], [151.5, 58], [150.5, 63], [148, 68], [143, 72], [136, 74.6], [130, 75.6], [126, 74], [124, 68], [124, 56], [126, 52], [130, 50], [128, 44], [127, 36], [129, 26]], land(G.GRASS));
  ellipse(166, 65, 2, 3.4, land(G.DRY), 0.3);
  fillPoly([[124, 80], [128, 79.4], [136, 79.4], [148, 80], [160, 80.5], [172, 81.5], [182, 84], [184, 92], [183.5, 104], [124, 104], [123.6, 92]], land(G.DESERT));

  // ═══ 2. BIOMES ═══
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (!isLand(x, y)) continue;
      if (x < 37) setG(x, y, G.GRASS_DARK);
      else if (x >= 124) {
        if (y >= 79) setG(x, y, G.DESERT);
        else if (y >= 46) setG(x, y, G.DRY);
        else if (x >= 176 && y >= 36) setG(x, y, G.DRY);
        else if (x >= 156 && x <= 177 && y >= 17 && y <= 44) setG(x, y, G.SNOW);
        else setG(x, y, G.GRASS);
      }
    }
  }
  ellipse(115.5, 67, 2.8, 3.4, land(G.GRASS));

  // ═══ 3. WATER FEATURES ═══
  const water = (x, y) => { setG(x, y, G.WATER); setO(x, y, O.NONE); };
  stroke([[46, 30], [56, 29], [66, 30], [76, 31], [84, 34]], 2, water);   // Ottawa River
  stroke([[84, 34], [92, 32], [100, 30], [104, 26], [109, 20]], 2, water); // St. Lawrence
  ellipse(60, 76, 11, 4.2, water, 0.15);                                    // Lake Ontario
  ellipse(44, 38.6, 1.4, 0.6, water);                                       // Lake Louise
  if (townWater) {
    ellipse(98, 64, 5, 1.6, water);      // Bay of Fundy lagoon (Hopewell Rocks)
    ellipse(170, 22, 3.8, 1.6, water);   // Lake Lucerne
    ellipse(186, 28, 1.8, 6, water);     // Lake Como
    rect(81, 45, 95, 45, water);         // Lachine Canal
  }

  // Shallow coastal shelf around every landmass
  const shelf = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (getG(x, y) !== G.DEEP) continue;
    let near = false;
    for (let dy = -2; dy <= 2 && !near; dy++) for (let dx = -2; dx <= 2; dx++) {
      if (Math.abs(dx) + Math.abs(dy) <= 2 && isLand(x + dx, y + dy)) { near = true; break; }
    }
    if (near) shelf.push([x, y]);
  }
  for (const [x, y] of shelf) setG(x, y, G.WATER);

  // ═══ 4. BEACHES ═══
  const beachRegion = (x, y) =>
    (x <= 8 && y >= 30 && y <= 50) || (x <= 22 && y >= 58) || (x >= 50 && x <= 72 && y >= 66 && y <= 82) ||
    (x >= 96 && x <= 107 && y >= 76 && y <= 84) || (x >= 151 && x <= 182 && y >= 52 && y <= 58) ||
    (x >= 146 && x <= 152 && y >= 55 && y <= 66) || (x >= 124 && x <= 146 && y >= 68 && y <= 77) ||
    (x >= 124 && x <= 126 && y >= 52 && y <= 70) || (x <= 129 && y >= 84);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!isLand(x, y) || !beachRegion(x, y) || getG(x, y) === G.SAND) continue;
    let coast = false;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (getG(x + dx, y + dy) === G.WATER) coast = true;
    if (coast) setG(x, y, G.SAND);
  }

  // ═══ 5. MOUNTAINS ═══
  for (let y = 3; y <= 90; y++) for (let x = 37; x <= 48; x++) {
    if (!isLand(x, y)) continue;
    const top = 38 + (tileHash(x, 1, 3) > 0.6 ? 1 : 0), bottom = 45 - (tileHash(x, 2, 3) > 0.6 ? 1 : 0);
    if (y >= top && y <= bottom) continue; // the Route 1 valley pass
    const ridge = Math.abs(x - 42.5 - (tileHash(1, y >> 2, 4) - 0.5) * 2) < 1.2 || (Math.abs(x - 39) < 0.6 && y % 7 < 4) || (Math.abs(x - 46) < 0.6 && y % 9 < 5);
    setG(x, y, ridge && tileHash(x, y, 3) > 0.35 ? G.PEAK : G.MOUNTAIN);
  }
  for (let x = 127; x <= 150; x++) for (let y = 49; y <= 53; y++) {          // Pyrenees
    if (!isLand(x, y)) continue;
    setG(x, y, y >= 50 && y <= 52 && tileHash(x, y, 5) > 0.35 ? G.PEAK : G.MOUNTAIN);
  }
  const peaks = [
    [158, 17.5, 1.6, 1], [166, 17.5, 2, 1], [175, 19, 1.4, 1.6], [157, 30, 1, 1.4],
    [161, 43, 3, 1.2], [167, 42.5, 2.2, 1.3], [174, 42, 2.2, 1.6], [172, 31, 1.6, 2],
    [176, 37, 0.9, 1], [169, 39, 1, 1],
  ];
  for (const [cx, cy, rx, ry] of peaks) {
    ellipse(cx, cy, rx + 0.8, ry + 0.8, (x, y) => { if (isLand(x, y)) setG(x, y, G.MOUNTAIN); }, 0.3);
    ellipse(cx, cy, rx, ry, (x, y) => { if (isLand(x, y)) setG(x, y, G.PEAK); }, 0.3);
  }
  for (const [cx, cy, rx, ry] of [[166, 88, 6, 3], [176, 95, 4, 2.5], [160, 99, 3.5, 1.8], [146, 101, 3, 1.4]]) {
    ellipse(cx, cy, rx, ry, (x, y) => { if (isLand(x, y)) setG(x, y, G.MOUNTAIN); }, 0.35);
    ellipse(cx, cy, rx * 0.45, ry * 0.45, (x, y) => { if (isLand(x, y)) setG(x, y, G.PEAK); }, 0.2);
  }
  if (townWater) {
    for (let x = 92; x <= 104; x++) for (const y of [62, 66]) if (isLand(x, y) && tileHash(x, y, 9) > 0.15) setG(x, y, G.REDROCK);
  }

  // ═══ 6. VEGETATION (atlas scale: used only for town stamps) ═══
  vegetate(c, (x, y) => density(x, y, getG(x, y)), 2);

  // Flower meadows & alpine pastures
  const meadow = (cx, cy, rx, ry, t = G.FLOWERS) => ellipse(cx, cy, rx, ry, (x, y) => {
    if (openGround(getG(x, y)) && tileHash(x, y, 41) > 0.35) { setG(x, y, t); setO(x, y, O.NONE); }
  }, 0.4);
  meadow(57, 36, 2.6, 2); meadow(80, 55, 2, 1.4); meadow(136, 36, 2.6, 2);
  meadow(139, 44, 2, 1.4); meadow(170, 35, 1.6, 1.2); meadow(28, 36, 1.6, 1.6);
  for (const [cx, cy, rx, ry] of [[171, 36, 3, 2.2], [165.5, 30.5, 2, 1.2], [157, 26, 1.6, 1.4]]) {
    ellipse(cx, cy, rx, ry, (x, y) => { if (getG(x, y) === G.SNOW) { setG(x, y, G.GRASS); setO(x, y, O.NONE); } }, 0.3);
  }

  // ═══ 7. WILD TALL GRASS ═══
  const tallPatches = [
    [14, 31, 1.6, 2.4], [10, 48, 1.4, 2.2], [34, 35, 1.8, 1.6], [7, 30, 1.4, 1.4],
    [39.5, 39.6, 2, 0.9], [41, 44.4, 2.2, 0.8], [46.5, 39.8, 1.4, 0.8], [46, 44.4, 1.4, 0.7],
    [53, 39, 2, 1.2], [56, 44.6, 2.2, 1.2], [68, 56.5, 1.8, 1], [79, 47, 1.6, 1.4], [53, 51, 1.6, 1.4],
    [96.5, 49, 1.6, 1], [106, 62, 0.9, 2], [103.5, 59.6, 1.4, 1], [100.5, 48, 1.6, 1.2],
    [114, 67.4, 1.6, 1.6], [117.6, 69.6, 1.2, 1.2], [117.8, 66, 1, 1],
    [144, 36, 1.6, 2], [149, 36, 1.4, 1.6], [142, 14, 2, 1.2], [152, 20, 1.6, 1.2],
    [171, 36, 2.4, 1.8], [165.5, 30.6, 1.4, 0.9], [157, 26, 1.4, 1.2],
    [149, 46, 1.4, 1.4], [137, 46, 2, 1.4], [135, 62, 1.6, 1.2], [133, 66.6, 1.4, 0.8],
    [139.5, 90, 1.4, 1.6], [150.5, 90, 1.4, 1.2], [155.5, 92.6, 1.4, 1.2], [141.5, 97, 1.2, 1.6],
  ];
  for (const [cx, cy, rx, ry] of tallPatches) {
    ellipse(cx, cy, rx, ry, (x, y) => {
      const g = getG(x, y);
      if (openGround(g) || g === G.FLOWERS || g === G.SAND) { setG(x, y, G.TALL); setO(x, y, O.NONE); }
    }, 0.35);
  }
  return c;
}

export const openGround = (g) => g === G.GRASS || g === G.GRASS_DARK || g === G.DRY || g === G.SNOW || g === G.DESERT;

// Forest density by atlas position
function density(x, y, g) {
  if (x < 37) return 0.5;
  if (x < 108) {
    if (y < 29) return 0.55;
    if (y > 80) return 0.4;
    return 0.2;
  }
  if (y >= 79) return 0.04;
  if (g === G.SNOW) return 0.18;
  if (y >= 46) return 0.1;
  return 0.15;
}

function treeFor(g, x, y) {
  if (g === G.GRASS_DARK) return O.PINE;
  if (g === G.SNOW) return O.SNOWPINE;
  if (g === G.DRY) return tileHash(x, y, 11) > 0.5 ? O.OLIVE : O.PALM;
  if (g === G.DESERT || g === G.SAND) return O.PALM;
  return tileHash(x, y, 12) > 0.45 ? O.OAK : O.PINE;
}

// Smooth value noise in [0,1): bilinear blend of lattice hashes
export function valueNoise(fx, fy, salt = 0) {
  const x0 = Math.floor(fx), y0 = Math.floor(fy);
  const sx = fx - x0, sy = fy - y0;
  const u = sx * sx * (3 - 2 * sx), v = sy * sy * (3 - 2 * sy);
  const a = tileHash(x0, y0, salt), b = tileHash(x0 + 1, y0, salt);
  const c = tileHash(x0, y0 + 1, salt), d = tileHash(x0 + 1, y0 + 1, salt);
  return (a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v;
}

// Trees, rocks and bushes on open ground. `densityAt(x, y)` gives the
// forest density for a tile; clumps come from a coarse hash.
function vegetate(c, densityAt, clump = 2) {
  const { W, H, getG, getO, setO } = c;
  // clump: log2 of the forest-clump size
  const size = 1 << clump;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const g = getG(x, y);
    if (!openGround(g)) continue;
    const coarse = clump === 2 ? tileHash(x >> 2, y >> 2, 21) : valueNoise(x / size, y / size, 21);
    const n = (coarse + tileHash(x, y, 22)) / 2;
    if (n < densityAt(x, y)) setO(x, y, treeFor(g, x, y));
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const g = getG(x, y);
    if (getO(x, y) || !openGround(g)) continue;
    const r = tileHash(x, y, 31);
    if (r < 0.012) setO(x, y, O.ROCK);
    else if (r < 0.03 && g !== G.DESERT && g !== G.SNOW) setO(x, y, O.BUSH);
  }
}

// Atlas → world. Every world tile samples the atlas with a little
// positional jitter so coastlines and ranges read as natural, not as
// 2×2 blocks. Vegetation is re-grown at world resolution.
export function upscale(atlas, W = ATLAS_W * SCALE, H = ATLAS_H * SCALE) {
  const c = createCanvas(W, H);
  const at = (x, y) => atlas.getG(Math.max(0, Math.min(ATLAS_W - 1, x)), Math.max(0, Math.min(ATLAS_H - 1, y)));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const jx = (tileHash(x, y, 91) - 0.5) * 1.1 + (tileHash(x >> 2, y >> 2, 92) - 0.5) * 0.9;
    const jy = (tileHash(x, y, 93) - 0.5) * 1.1 + (tileHash(x >> 2, y >> 2, 94) - 0.5) * 0.9;
    const ax = Math.floor((x + 0.5) / SCALE + jx * 0.5), ay = Math.floor((y + 0.5) / SCALE + jy * 0.5);
    let g = at(ax, ay);
    // keep sea / land decided by the un-jittered tile when jitter would
    // flip DEEP into land (avoids specks of land in open ocean)
    const g0 = at(x >> 1, y >> 1);
    if (g0 === G.DEEP && !isWaterGround(g)) g = G.WATER;
    if (!isWaterGround(g0) && g === G.DEEP) g = G.WATER;
    c.setG(x, y, g);
  }
  // Clean single-tile specks so coasts are tidy
  const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  for (let pass = 0; pass < 2; pass++) {
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      const g = c.getG(x, y);
      const wet = isWaterGround(g);
      let same = 0;
      for (const [dx, dy] of nb) if (isWaterGround(c.getG(x + dx, y + dy)) === wet) same++;
      if (same > 1) continue;
      if (!wet) { c.setG(x, y, G.WATER); continue; }
      for (const [dx, dy] of nb) {
        const n = c.getG(x + dx, y + dy);
        if (!isWaterGround(n)) { c.setG(x, y, n); break; }
      }
    }
  }
  vegetate(c, (x, y) => density(x >> 1, y >> 1, c.getG(x, y)), 3);
  return c;
}

// Copy a rectangle of the atlas (ground + objects, atlas coords) into the
// world at offset (tx, ty) — the ground under a town before it is built.
export function stamp(world, atlas, [x0, y0, x1, y1], tx, ty) {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    if (!atlas.inB(x, y)) continue;
    world.setG(x + tx, y + ty, atlas.getG(x, y));
    world.setO(x + tx, y + ty, atlas.getO(x, y));
  }
}
