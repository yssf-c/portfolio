// ═══════════════════════════════════════════════
// SPRITES — Procedural 16×16 pixel art.
// Everything is painted once into offscreen
// canvases (tiles, objects, buildings, characters)
// and blitted with smoothing off.
// ═══════════════════════════════════════════════

import { G, O, TILE } from './tiles.js';
import { tileHash } from './world.js';

export function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  return [c, ctx];
}

// Paint helpers bound to a context
function painter(ctx, ox = 0, oy = 0) {
  return {
    R(x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(ox + x, oy + y, w, h); },
    P(x, y, c) { ctx.fillStyle = c; ctx.fillRect(ox + x, oy + y, 1, 1); },
  };
}

// 1px dark outline around every opaque pixel (classic GBA look)
function outline(canvas, color = [24, 26, 36], alphaCut = 40) {
  const ctx = canvas.getContext('2d');
  const { width: w, height: h } = canvas;
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  const solid = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) solid[i] = d[i * 4 + 3] > alphaCut ? 1 : 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    if (solid[i]) continue;
    if ((x > 0 && solid[i - 1]) || (x < w - 1 && solid[i + 1]) || (y > 0 && solid[i - w]) || (y < h - 1 && solid[i + w])) {
      d[i * 4] = color[0]; d[i * 4 + 1] = color[1]; d[i * 4 + 2] = color[2]; d[i * 4 + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

// ═══ GROUND TILES ═══
const PAL = {
  grass: ['#7cc858', '#93d86c', '#62ae44', '#a8e47c'],
  grassDark: ['#4f9a50', '#62ae5e', '#3e8442', '#76c070'],
  dry: ['#cbc274', '#dbd38a', '#b2aa5c', '#e6de9e'],
  snow: ['#e6eef8', '#ffffff', '#c6d6e8', '#f4f8ff'],
  desert: ['#e4c486', '#efd49e', '#d0aa6a', '#f6e2b6'],
  sand: ['#f2dea2', '#f9ecc4', '#dcc386', '#fff6d8'],
  water: ['#4aa2ec', '#68b8f6', '#3a8ad8', '#9ad6ff'],
  deep: ['#2f74cc', '#3c86da', '#2662b4', '#5aa0e8'],
  path: ['#dcbc7c', '#e8cc94', '#c4a060', '#b48c50'],
  cobble: ['#bcb4aa', '#d2cac0', '#9c948a', '#8a8278'],
  plaza: ['#e09a62', '#f0b282', '#c47c48', '#a8683c'],
  wood: ['#b87c3c', '#d29a58', '#8c5a28', '#6c4420'],
  rock: ['#a88a68', '#c0a482', '#866a4e', '#6c543c'],
  red: ['#c45c3a', '#dc7a54', '#a2442a', '#842e1c'],
  wall: ['#d6a86a', '#e8c088', '#b88a50', '#9a6e3c'],
};

function speckle(p, x0, y0, pal, seed, n = 6) {
  for (let i = 0; i < n; i++) {
    const rx = Math.floor(tileHash(seed, i, 1) * 16), ry = Math.floor(tileHash(seed, i, 2) * 16);
    p.P(x0 + rx, y0 + ry, pal[(i % 2) + 1]);
  }
}

function grassTile(p, pal, seed) {
  p.R(0, 0, 16, 16, pal[0]);
  // little tufts
  for (let i = 0; i < 3; i++) {
    const x = Math.floor(tileHash(seed, i, 3) * 13) + 1, y = Math.floor(tileHash(seed, i, 4) * 13) + 2;
    p.P(x, y, pal[2]); p.P(x + 2, y, pal[2]); p.P(x + 1, y - 1, pal[2]);
  }
  speckle(p, 0, 0, pal, seed, 4);
}

export function drawGround(ctx, g, px, py, seed, frame = 0) {
  const p = painter(ctx, px, py);
  switch (g) {
    case G.GRASS: grassTile(p, PAL.grass, seed); break;
    case G.GRASS_DARK: grassTile(p, PAL.grassDark, seed); break;
    case G.DRY: grassTile(p, PAL.dry, seed); break;
    case G.SNOW: {
      p.R(0, 0, 16, 16, PAL.snow[0]);
      speckle(p, 0, 0, ['', PAL.snow[2], PAL.snow[1]], seed, 5);
      break;
    }
    case G.DESERT: {
      p.R(0, 0, 16, 16, PAL.desert[0]);
      const y = 4 + Math.floor(tileHash(seed, 1, 5) * 8);
      p.R(2, y, 5, 1, PAL.desert[2]); p.R(9, y + 3, 4, 1, PAL.desert[3]);
      speckle(p, 0, 0, PAL.desert, seed, 4);
      break;
    }
    case G.SAND: {
      p.R(0, 0, 16, 16, PAL.sand[0]);
      speckle(p, 0, 0, PAL.sand, seed, 7);
      if (tileHash(seed, 9, 9) > 0.85) { p.P(5, 9, '#f6f0e8'); p.P(6, 9, '#e8a0a0'); } // shell
      break;
    }
    case G.FLOWERS: {
      grassTile(p, PAL.grass, seed);
      const cols = ['#f05858', '#f8e060', '#ffffff', '#f090c8'];
      for (let i = 0; i < 4; i++) {
        const x = 1 + ((i * 4 + Math.floor(tileHash(seed, i, 6) * 3)) % 13), y = 2 + Math.floor(tileHash(seed, i, 7) * 11);
        const c = cols[(i + (seed & 3)) % 4];
        const s = frame ? 1 : 0;
        p.P(x + s, y - 1, c); p.P(x - 1 + s, y, c); p.P(x + 1 + s, y, c); p.P(x + s, y + 1, c); p.P(x + s, y, '#f8d040');
        p.P(x, y + 2, '#4a9a38');
      }
      break;
    }
    case G.TULIPS: {
      p.R(0, 0, 16, 16, '#5aa848');
      const cols = ['#e83c48', '#f8c838', '#f070b0', '#f88830'];
      const c = cols[Math.abs(seed) % 4];
      for (let y = 2; y < 16; y += 5) for (let x = 1; x < 16; x += 4) {
        p.R(x + 1, y + 2, 1, 2, '#2e7a30');
        p.R(x, y, 3, 2, c); p.P(x + 1, y - 1, c);
      }
      break;
    }
    case G.TALL: {
      p.R(0, 0, 16, 16, '#5cae40');
      const s = frame ? 1 : 0;
      for (let y = 1; y < 16; y += 5) for (let x = (y % 2) * 2; x < 16; x += 4) {
        p.R(x, y + 1, 1, 4, '#3a8a2c');
        p.R(x + 2, y + 1, 1, 4, '#3a8a2c');
        p.P(x + s, y, '#84d060'); p.P(x + 2 + s, y, '#84d060');
        p.P(x + 1, y + 2, '#2c6e22');
      }
      break;
    }
    case G.PATH: {
      p.R(0, 0, 16, 16, PAL.path[0]);
      speckle(p, 0, 0, PAL.path, seed, 6);
      break;
    }
    case G.COBBLE: {
      p.R(0, 0, 16, 16, PAL.cobble[0]);
      for (let y = 0; y < 16; y += 4) {
        const off = (y / 4) % 2 ? 2 : 0;
        p.R(0, y + 3, 16, 1, PAL.cobble[2]);
        for (let x = off; x < 16; x += 5) p.R(x, y, 1, 3, PAL.cobble[2]);
        p.R(off + 1, y, 2, 1, PAL.cobble[1]);
      }
      break;
    }
    case G.PLAZA: {
      p.R(0, 0, 16, 16, PAL.plaza[0]);
      p.R(0, 7, 16, 1, PAL.plaza[2]); p.R(7, 0, 1, 16, PAL.plaza[2]);
      p.R(0, 15, 16, 1, PAL.plaza[2]); p.R(15, 0, 1, 16, PAL.plaza[2]);
      p.R(1, 1, 3, 1, PAL.plaza[1]); p.R(9, 9, 3, 1, PAL.plaza[1]);
      break;
    }
    case G.CARPET: {
      p.R(0, 0, 16, 16, '#c42838');
      p.R(0, 0, 1, 16, '#f0c040'); p.R(15, 0, 1, 16, '#f0c040');
      p.R(2, 3, 12, 1, '#a01c2a'); p.R(2, 11, 12, 1, '#a01c2a');
      break;
    }
    case G.BRIDGE_H: case G.PIER: {
      if (g === G.PIER) { p.R(0, 0, 16, 16, PAL.water[2]); }
      p.R(0, 1, 16, 14, PAL.wood[0]);
      for (let x = 0; x < 16; x += 4) { p.R(x, 1, 1, 14, PAL.wood[2]); p.R(x + 1, 2, 2, 1, PAL.wood[1]); }
      p.R(0, 1, 16, 1, PAL.wood[3]); p.R(0, 14, 16, 1, PAL.wood[3]);
      if (g === G.PIER) { p.R(1, 15, 2, 1, PAL.wood[3]); p.R(13, 15, 2, 1, PAL.wood[3]); }
      break;
    }
    case G.BRIDGE_V: {
      p.R(1, 0, 14, 16, PAL.wood[0]);
      for (let y = 0; y < 16; y += 4) { p.R(1, y, 14, 1, PAL.wood[2]); p.R(2, y + 1, 1, 2, PAL.wood[1]); }
      p.R(1, 0, 1, 16, PAL.wood[3]); p.R(14, 0, 1, 16, PAL.wood[3]);
      break;
    }
    case G.MOUNTAIN: {
      p.R(0, 0, 16, 16, PAL.rock[0]);
      for (let i = 0; i < 3; i++) {
        const x = Math.floor(tileHash(seed, i, 61) * 12), y = Math.floor(tileHash(seed, i, 62) * 12);
        const w = 3 + Math.floor(tileHash(seed, i, 63) * 4);
        p.R(x, y, w, 2, PAL.rock[1]); p.R(x + 1, y + 2, w - 1, 1, PAL.rock[2]);
      }
      p.P(Math.floor(tileHash(seed, 4, 64) * 16), Math.floor(tileHash(seed, 5, 64) * 16), PAL.rock[3]);
      break;
    }
    case G.PEAK: {
      p.R(0, 0, 16, 16, '#9ea4b8');
      for (let i = 0; i < 3; i++) {
        const x = Math.floor(tileHash(seed, i, 71) * 11), y = Math.floor(tileHash(seed, i, 72) * 12);
        const w = 4 + Math.floor(tileHash(seed, i, 73) * 6);
        p.R(x, y, w, 3, '#f4f8ff'); p.R(x + 1, y + 3, Math.max(1, w - 3), 1, '#dde6f4');
      }
      p.R(Math.floor(tileHash(seed, 6, 74) * 12), Math.floor(tileHash(seed, 7, 74) * 14), 3, 1, '#7c8298');
      break;
    }
    case G.CLIFF: {
      p.R(0, 0, 16, 16, '#a88464');
      for (let x = 1; x < 16; x += 4) p.R(x, 0, 1, 16, '#86664a');
      p.R(0, 0, 16, 2, '#7cb454');
      break;
    }
    case G.REDROCK: {
      p.R(0, 0, 16, 16, PAL.red[0]);
      p.R(0, 5, 16, 1, PAL.red[2]); p.R(0, 11, 16, 1, PAL.red[2]);
      p.R(2, 2, 4, 2, PAL.red[1]); p.R(9, 7, 5, 2, PAL.red[1]); p.R(3, 13, 4, 1, PAL.red[1]);
      p.R(0, 0, 16, 1, '#6aa848');
      break;
    }
    case G.WALL: {
      p.R(0, 0, 16, 16, PAL.wall[0]);
      for (let y = 3; y < 16; y += 4) p.R(0, y, 16, 1, PAL.wall[2]);
      p.R(0, 0, 16, 2, PAL.wall[1]);
      break;
    }
    case G.FLOOR: {
      p.R(0, 0, 16, 16, '#c89a64');
      for (let y = 0; y < 16; y += 4) {
        p.R(0, y + 3, 16, 1, '#a87a48');
        const off = Math.floor(tileHash(seed, y, 81) * 12);
        p.R(off, y, 1, 3, '#a87a48'); p.R((off + 3) % 14, y + 1, 2, 1, '#d8ae78');
      }
      break;
    }
    case G.RUG: {
      p.R(0, 0, 16, 16, '#3a5a9a');
      p.R(1, 1, 14, 14, '#c84a4a'); p.R(3, 3, 10, 10, '#e8c060'); p.R(5, 5, 6, 6, '#c84a4a');
      p.P(7, 7, '#f8f0d8'); p.P(8, 8, '#f8f0d8');
      break;
    }
    case G.DOORMAT: {
      p.R(0, 0, 16, 16, '#c89a64');
      p.R(2, 4, 12, 9, '#6a8a3a'); p.R(3, 5, 10, 7, '#86a84a');
      for (let x = 4; x < 12; x += 2) p.R(x, 6, 1, 5, '#6a8a3a');
      break;
    }
    case G.INWALL: {
      p.R(0, 0, 16, 16, '#e8dcc4');
      p.R(0, 12, 16, 4, '#9a7048'); p.R(0, 12, 16, 1, '#b88a58');
      p.R(0, 0, 16, 1, '#c8bca4');
      if (tileHash(seed, 2, 82) > 0.8) { p.R(5, 3, 6, 5, '#7a5a3a'); p.R(6, 4, 4, 3, '#8ac8e8'); }
      break;
    }
    case G.LADDER: {
      p.R(0, 0, 16, 16, '#a88464');
      for (let x = 1; x < 16; x += 4) p.R(x, 0, 1, 16, '#86664a');
      p.R(4, 0, 1, 16, '#5a5e6a'); p.R(11, 0, 1, 16, '#5a5e6a');
      for (let y = 2; y < 16; y += 4) { p.R(4, y, 8, 1, '#c8ccd4'); p.R(4, y + 1, 8, 1, '#6a6e7a'); }
      p.R(7, 0, 2, 16, 'rgba(240,200,60,0.55)');
      break;
    }
    case G.WATERFALL: {
      p.R(0, 0, 16, 16, '#9ad6ff');
      for (let x = 0; x < 16; x += 3) {
        const y0 = (frame * 4 + x * 3) % 16;
        p.R(x, y0, 1, 5, '#ffffff'); p.R(x + 1, (y0 + 8) % 16, 1, 4, '#d8f2ff');
      }
      break;
    }
    case G.DEEP: case G.WATER: default: {
      const pal = g === G.DEEP ? PAL.deep : PAL.water;
      p.R(0, 0, 16, 16, pal[0]);
      const y = 3 + Math.floor(tileHash(seed, 3, 8) * 10), x = Math.floor(tileHash(seed, 4, 8) * 10);
      p.R(x, y, 4, 1, pal[2]);
      p.R((x + 7) % 12, (y + 5) % 15, 3, 1, pal[1]);
      break;
    }
  }
}

// Water glint overlay frames (transparent tiles drawn over water)
export function makeWaterGlints() {
  const frames = [];
  for (let f = 0; f < 4; f++) {
    const [c, ctx] = makeCanvas(16, 16);
    const p = painter(ctx);
    const s = f % 4;
    p.R(2 + s, 4, 3, 1, 'rgba(255,255,255,0.55)');
    p.R(3 + s, 3, 1, 1, 'rgba(255,255,255,0.35)');
    p.R((9 + s * 2) % 14, 11, 4, 1, 'rgba(255,255,255,0.4)');
    frames.push(c);
  }
  return frames;
}

// Shore foam + path edges, painted on the static world layer
export function drawEdges(ctx, world, x, y) {
  const g = world.groundAt(x, y);
  const px = x * TILE, py = y * TILE;
  const p = painter(ctx, px, py);
  const isW = (gg) => gg === G.WATER || gg === G.DEEP;
  const isLandish = (gg) => !isW(gg) && gg !== G.WATERFALL;
  if (isW(g)) {
    const foam = 'rgba(236,250,255,0.85)';
    if (isLandish(world.groundAt(x, y - 1)) && world.groundAt(x, y - 1) !== G.PIER) p.R(0, 0, 16, 2, foam);
    if (isLandish(world.groundAt(x, y + 1)) && world.groundAt(x, y + 1) !== G.PIER) p.R(0, 14, 16, 2, foam);
    if (isLandish(world.groundAt(x - 1, y)) && world.groundAt(x - 1, y) !== G.PIER) p.R(0, 0, 2, 16, foam);
    if (isLandish(world.groundAt(x + 1, y)) && world.groundAt(x + 1, y) !== G.PIER) p.R(14, 0, 2, 16, foam);
    if (g === G.WATER && world.groundAt(x, y + 1) === G.DEEP) p.R(0, 15, 16, 1, 'rgba(30,90,170,0.35)');
  } else if (g === G.PATH) {
    const edge = '#b8935a';
    const soft = (gg) => gg !== G.PATH && gg !== G.COBBLE && gg !== G.PLAZA && gg !== G.BRIDGE_H && gg !== G.BRIDGE_V && gg !== G.PIER && gg !== G.CARPET;
    if (soft(world.groundAt(x, y - 1))) p.R(0, 0, 16, 1, edge);
    if (soft(world.groundAt(x, y + 1))) p.R(0, 15, 16, 1, edge);
    if (soft(world.groundAt(x - 1, y))) p.R(0, 0, 1, 16, edge);
    if (soft(world.groundAt(x + 1, y))) p.R(15, 0, 1, 16, edge);
  } else if (g === G.MOUNTAIN || g === G.PEAK) {
    const below = world.groundAt(x, y + 1);
    const above = world.groundAt(x, y - 1);
    if (above !== G.MOUNTAIN && above !== G.PEAK) {
      // sunlit ridge line along the top
      p.R(0, 0, 16, 2, g === G.PEAK ? '#ffffff' : '#c8ae8c');
      p.R(0, 2, 16, 1, g === G.PEAK ? '#dde6f4' : '#a88a68');
    }
    if (g === G.PEAK && above === G.MOUNTAIN) p.R(0, 0, 16, 1, '#b8bccc');
    if (below !== G.MOUNTAIN && below !== G.PEAK) {
      p.R(0, 11, 16, 5, '#6c543c');
      for (let i = 1; i < 16; i += 3) p.R(i, 12, 1, 4, '#544030');
      p.R(0, 11, 16, 1, '#866a4e');
    }
  } else if (g === G.SAND) {
    // wet sand next to the sea
    if (isW(world.groundAt(x, y + 1))) p.R(0, 13, 16, 3, '#e2c88c');
  }
}

// ═══ OBJECTS ═══
function sprite(w, h, draw, outlineColor) {
  const [c, ctx] = makeCanvas(w, h);
  draw(painter(ctx), ctx);
  if (outlineColor !== false) outline(c, outlineColor);
  return c;
}

export function makeObjectSprites() {
  const s = {};
  s[O.PINE] = sprite(16, 26, (p) => {
    p.R(7, 20, 2, 5, '#7a4a24');
    const layers = [[3, 14, 10, 6], [4, 9, 8, 6], [5, 4, 6, 6], [7, 1, 2, 4]];
    for (const [x, y, w, h] of layers) { p.R(x, y, w, h, '#2f7a3c'); p.R(x + 1, y, Math.max(1, w / 2 - 1), h - 1, '#46984e'); }
    p.R(3, 19, 10, 1, '#225c2c');
  });
  s[O.SNOWPINE] = sprite(16, 26, (p) => {
    p.R(7, 20, 2, 5, '#7a4a24');
    const layers = [[3, 14, 10, 6], [4, 9, 8, 6], [5, 4, 6, 6], [7, 1, 2, 4]];
    for (const [x, y, w, h] of layers) { p.R(x, y, w, h, '#2e6a4a'); p.R(x, y, w, 2, '#f4f8ff'); }
  });
  s[O.OAK] = sprite(16, 24, (p) => {
    p.R(6, 15, 4, 8, '#7a4a24'); p.R(7, 15, 1, 8, '#94602e');
    p.R(2, 4, 12, 11, '#3f9440'); p.R(4, 2, 8, 2, '#3f9440'); p.R(1, 7, 14, 6, '#3f9440');
    p.R(4, 4, 5, 4, '#5cb050'); p.R(3, 8, 3, 2, '#5cb050'); p.R(9, 3, 2, 2, '#72c262');
    p.R(2, 13, 12, 2, '#2e7232');
  });
  s[O.OLIVE] = sprite(16, 20, (p) => {
    p.R(7, 12, 2, 7, '#8a6a48'); p.R(6, 17, 1, 2, '#8a6a48');
    p.R(2, 4, 12, 8, '#8aa060'); p.R(4, 2, 8, 2, '#8aa060');
    p.R(4, 4, 5, 3, '#a8bc7c'); p.R(3, 10, 10, 2, '#6c8448');
  });
  s[O.PALM] = sprite(18, 28, (p) => {
    for (let y = 8; y < 27; y++) p.R(8 + Math.round(Math.sin(y / 5) * 1.5), y, 2, 1, y % 3 ? '#a8763c' : '#8a5c2c');
    const fr = '#3a9a40', fl = '#5cbc54';
    p.R(2, 6, 7, 2, fr); p.R(1, 8, 3, 2, fr); p.R(10, 5, 7, 2, fr); p.R(15, 7, 2, 3, fr);
    p.R(6, 2, 7, 3, fr); p.R(4, 9, 3, 2, fr); p.R(11, 8, 3, 2, fr);
    p.R(3, 6, 4, 1, fl); p.R(11, 5, 4, 1, fl); p.R(7, 2, 4, 1, fl);
    p.R(8, 7, 2, 2, '#7a4a24');
  });
  s[O.ROCK] = sprite(16, 16, (p) => {
    p.R(3, 6, 10, 8, '#9a9a9a'); p.R(4, 5, 7, 1, '#9a9a9a');
    p.R(4, 6, 5, 3, '#c0c0c0'); p.R(3, 12, 10, 2, '#787878');
  });
  s[O.BUSH] = sprite(16, 16, (p) => {
    p.R(2, 5, 12, 9, '#3f9a44'); p.R(4, 3, 8, 2, '#3f9a44');
    p.R(4, 5, 5, 3, '#62b860'); p.P(10, 8, '#e84848'); p.P(5, 10, '#e84848'); p.P(9, 11, '#e84848');
    p.R(2, 12, 12, 2, '#2e7a34');
  });
  s[O.LAMP] = sprite(16, 30, (p) => {
    p.R(7, 8, 2, 20, '#3a3a48'); p.R(5, 26, 6, 2, '#3a3a48');
    p.R(5, 2, 6, 6, '#3a3a48'); p.R(6, 3, 4, 4, '#ffe48a'); p.R(6, 1, 4, 1, '#3a3a48');
  });
  s[O.FENCE] = sprite(16, 16, (p) => {
    p.R(0, 6, 16, 2, '#c89858'); p.R(0, 10, 16, 2, '#c89858');
    p.R(2, 4, 2, 10, '#a87838'); p.R(12, 4, 2, 10, '#a87838');
  });
  s[O.BOAT] = sprite(16, 16, (p) => {
    p.R(7, 1, 1, 10, '#6a4a2a'); p.R(8, 2, 5, 7, '#f8f4ea'); p.R(8, 2, 1, 7, '#d8d0c0');
    p.R(1, 11, 14, 3, '#2f62b8'); p.R(3, 14, 10, 1, '#244a8a'); p.R(1, 11, 14, 1, '#f0f0f0');
  });
  s[O.YACHT] = sprite(20, 16, (p) => {
    p.R(1, 9, 18, 4, '#ffffff'); p.R(3, 13, 14, 1, '#c8d0dc');
    p.R(5, 5, 10, 4, '#f4f6fa'); p.R(6, 6, 8, 2, '#4a6a9a'); p.R(8, 2, 5, 3, '#ffffff');
    p.R(1, 11, 18, 1, '#2c4a7a');
  });
  s[O.SEASTACK] = sprite(16, 26, (p) => {
    p.R(5, 12, 6, 12, '#b85434'); p.R(3, 6, 10, 8, '#c8643c'); p.R(4, 4, 8, 2, '#c8643c');
    p.R(4, 6, 3, 6, '#dc7c54'); p.R(3, 2, 10, 3, '#4a9a3c'); p.R(5, 1, 6, 1, '#62b050');
    p.R(5, 22, 6, 2, 'rgba(255,255,255,0.8)');
  });
  s[O.SURFBOARD] = sprite(10, 22, (p) => {
    p.R(3, 1, 4, 18, '#f8f0d8'); p.R(2, 3, 6, 14, '#f8f0d8');
    p.R(4, 2, 2, 16, '#f06848'); p.R(2, 17, 6, 3, '#d8b878');
  });
  s[O.BENCH] = sprite(16, 16, (p) => {
    p.R(1, 5, 14, 2, '#b07838'); p.R(1, 8, 14, 3, '#c88c48'); p.R(2, 11, 2, 3, '#5a4a3a'); p.R(12, 11, 2, 3, '#5a4a3a');
  });
  s[O.BARREL] = sprite(16, 16, (p) => {
    p.R(4, 3, 8, 11, '#a8743c'); p.R(4, 5, 8, 1, '#5a4a3a'); p.R(4, 11, 8, 1, '#5a4a3a'); p.R(5, 3, 2, 11, '#c08848');
  });
  s[O.CRATE] = sprite(16, 16, (p) => {
    p.R(3, 4, 10, 10, '#c0904c'); p.R(3, 4, 10, 1, '#d8a860'); p.R(3, 8, 10, 1, '#8a6030'); p.R(7, 4, 1, 10, '#8a6030');
  });
  s[O.FLOWERPOT] = sprite(16, 16, (p) => {
    p.R(4, 9, 8, 5, '#c0603a'); p.R(3, 8, 10, 2, '#d8784a');
    p.R(4, 4, 8, 4, '#3f9a44'); p.P(5, 4, '#f05858'); p.P(9, 5, '#f8e060'); p.P(7, 3, '#f090c8');
  });
  s[O.UMBRELLA] = sprite(18, 26, (p) => {
    p.R(8, 7, 2, 17, '#e8e0d0');
    p.R(1, 4, 16, 3, '#f05848'); p.R(3, 2, 12, 2, '#f05848'); p.R(6, 1, 6, 1, '#f05848');
    p.R(5, 2, 3, 5, '#ffffff'); p.R(11, 2, 3, 5, '#ffffff');
  });
  s[O.WHALE] = sprite(20, 14, (p) => {
    p.R(2, 7, 14, 4, '#3a4a6a'); p.R(4, 5, 9, 2, '#3a4a6a'); p.R(15, 5, 3, 3, '#3a4a6a');
    p.R(5, 9, 8, 2, '#e8ecf4'); p.P(6, 7, '#ffffff');
    p.R(1, 11, 18, 2, 'rgba(255,255,255,0.75)');
  });
  // Tofino's Cox Bay bonfire (static frame; renderer animates makeBonfireFrames())
  s[O.BONFIRE] = makeBonfireFrames()[0];
  // Amsterdam omafiets with a tulip basket
  s[O.BIKE] = sprite(16, 14, (p) => {
    const tire = '#24242e', spoke = '#c8ccd4', frame = '#1f6a5a';
    for (const x0 of [0, 9]) {
      p.R(x0 + 2, 7, 3, 7, tire); p.R(x0, 9, 7, 3, tire); p.R(x0 + 1, 8, 5, 5, tire);
      p.R(x0 + 2, 8, 3, 5, spoke); p.R(x0 + 1, 9, 5, 3, spoke);
      p.P(x0 + 3, 9, '#8a8e98'); p.P(x0 + 3, 11, '#8a8e98'); p.P(x0 + 2, 10, '#8a8e98'); p.P(x0 + 4, 10, '#8a8e98');
      p.P(x0 + 3, 10, tire);
    }
    p.R(5, 5, 1, 5, frame);                          // seat post
    p.R(5, 6, 6, 1, frame);                          // top tube
    p.P(4, 9, frame); p.P(3, 10, frame);             // rear stay
    p.P(8, 8, frame); p.P(9, 7, frame); p.P(7, 9, frame); // down tube
    p.P(11, 7, frame); p.P(11, 8, frame); p.P(12, 9, frame); // fork
    p.R(6, 9, 2, 2, '#9aa0aa');                      // chainring
    p.R(4, 4, 3, 1, '#5a3a24');                      // saddle
    p.R(10, 3, 1, 3, frame); p.R(9, 3, 2, 1, tire);  // stem + bar
    p.R(12, 4, 4, 3, '#c8a060'); p.R(12, 5, 4, 1, '#a8803c'); // basket
    p.P(12, 3, '#e83c48'); p.P(14, 3, '#f8c838'); p.P(15, 3, '#f070b0'); p.P(13, 3, '#3a9a40');
  });
  // Moroccan brass tray table: silver teapot + two mint tea glasses
  s[O.TEATABLE] = sprite(16, 16, (p) => {
    p.R(4, 11, 2, 4, '#8a5a2a'); p.R(10, 11, 2, 4, '#8a5a2a'); p.R(4, 13, 8, 1, '#6a4420');
    p.R(2, 9, 12, 3, '#d8a83a'); p.R(1, 10, 14, 1, '#d8a83a');
    p.R(3, 9, 10, 1, '#f2d070'); p.R(2, 11, 12, 1, '#a87a20');
    p.P(5, 10, '#3a9a8a'); p.P(10, 10, '#3a9a8a'); p.P(8, 11, '#c43a3a');
    // teapot
    p.R(6, 5, 4, 4, '#c8ccd4'); p.R(7, 4, 2, 1, '#c8ccd4'); p.P(7, 3, '#e8ecf0');
    p.R(10, 6, 2, 1, '#b0b4bc'); p.P(12, 5, '#b0b4bc'); p.R(5, 5, 1, 3, '#9aa0aa');
    p.P(7, 6, '#ffffff'); p.R(6, 8, 4, 1, '#9aa0aa');
    // tea glasses with fresh nana mint
    for (const gx of [2, 12]) { p.R(gx, 7, 2, 2, '#c89a40'); p.P(gx, 7, '#f2d070'); p.P(gx + 1, 6, '#3fa848'); }
  });
  // Parisian bistro table: marble top, a game of chess, espresso + croissant
  s[O.CAFE_TABLE] = sprite(16, 18, (p) => {
    p.R(7, 10, 2, 6, '#2a2a34'); p.R(5, 15, 6, 1, '#2a2a34'); p.R(4, 16, 8, 1, '#3a3a48');
    p.R(2, 7, 12, 3, '#f0ece4'); p.R(1, 8, 14, 1, '#f0ece4'); p.R(2, 9, 12, 1, '#c8c0b4');
    for (let x = 5; x < 11; x++) for (let y = 7; y < 9; y++) p.P(x, y, (x + y) % 2 ? '#5a3a24' : '#f4e0b0');
    p.R(6, 5, 1, 2, '#ffffff'); p.P(6, 4, '#ffffff');   // white king
    p.R(9, 5, 1, 2, '#1a1a24'); p.P(9, 4, '#1a1a24');   // black queen
    p.R(12, 6, 2, 2, '#ffffff'); p.P(14, 6, '#ffffff'); p.P(12, 6, '#5a3418'); // espresso
    p.R(2, 7, 3, 1, '#e0a040'); p.P(3, 6, '#f0c060');    // croissant
  });
  // Red-tape cordon: two posts and a striped ribbon (Min-Cut)
  s[O.REDTAPE] = sprite(16, 16, (p) => {
    p.R(1, 4, 2, 11, '#3a3a48'); p.R(13, 4, 2, 11, '#3a3a48');
    p.R(0, 14, 4, 1, '#3a3a48'); p.R(12, 14, 4, 1, '#3a3a48');
    for (let x = 3; x < 13; x++) p.R(x, 6, 1, 3, x % 4 < 2 ? '#e83c3c' : '#f8f0e0');
    p.R(5, 9, 6, 3, '#f8f0e0'); p.R(6, 10, 4, 1, '#c43a3a'); // "DENIED" tag
  });
  // Driveway basketball hoop
  s[O.HOOP] = sprite(16, 30, (p) => {
    p.R(7, 10, 2, 18, '#5a5e6a'); p.R(4, 27, 8, 2, '#3a3a48');
    p.R(2, 1, 12, 8, '#f8f8f8'); p.R(5, 3, 6, 4, '#e84a3a'); p.R(6, 4, 4, 2, '#f8f8f8');
    p.R(4, 9, 8, 1, '#f07828'); p.R(5, 10, 1, 3, '#f0f0f0'); p.R(10, 10, 1, 3, '#f0f0f0'); p.R(7, 11, 2, 2, '#f0f0f0');
  });
  s[O.FRIDGE] = sprite(16, 26, (p) => {
    p.R(2, 1, 12, 24, '#eef2f6'); p.R(2, 1, 12, 1, '#ffffff'); p.R(2, 10, 12, 1, '#a8b0bc');
    p.R(12, 4, 1, 4, '#8a929e'); p.R(12, 13, 1, 6, '#8a929e');
    const mags = ['#e83c48', '#f8c838', '#3c8ce8', '#3fa848', '#f070b0', '#f88830'];
    for (let i = 0; i < 6; i++) p.R(4 + (i % 3) * 3, 13 + Math.floor(i / 3) * 4, 2, 2, mags[i]);
    p.R(4, 3, 3, 3, '#f8e8a0'); p.R(8, 4, 2, 2, '#e83c48');
  });
  s[O.BED] = sprite(16, 16, (p) => {
    p.R(1, 2, 14, 12, '#7a4a24'); p.R(2, 3, 12, 10, '#f4f0e8');
    p.R(2, 3, 12, 3, '#ffffff'); p.R(2, 7, 12, 6, '#3c6cc0'); p.R(2, 7, 12, 1, '#5a8ad8');
    p.R(1, 13, 2, 2, '#5a3418'); p.R(13, 13, 2, 2, '#5a3418');
  });
  s[O.DESK] = sprite(16, 18, (p) => {
    p.R(1, 8, 14, 3, '#a87038'); p.R(2, 11, 2, 6, '#7a4a24'); p.R(12, 11, 2, 6, '#7a4a24');
    p.R(4, 2, 8, 6, '#2a2a34'); p.R(5, 3, 6, 4, '#4cd2e4'); p.R(3, 7, 10, 1, '#8a8e98');
    p.R(12, 6, 2, 2, '#f8f0e0');
  });
  s[O.SHELF] = sprite(16, 26, (p) => {
    p.R(1, 1, 14, 24, '#8a5a2c'); p.R(2, 2, 12, 22, '#5a3418');
    const books = ['#c84a4a', '#3c6cc0', '#e8c060', '#4c9a54', '#f070b0'];
    for (let r = 0; r < 4; r++) {
      p.R(2, 7 + r * 5, 12, 1, '#a87038');
      for (let b = 0; b < 5; b++) p.R(3 + b * 2, 3 + r * 5, 1 + (b % 2), 4, books[(b + r) % 5]);
    }
  });
  s[O.COUNTER] = sprite(16, 16, (p) => {
    p.R(0, 4, 16, 11, '#d8c8a8'); p.R(0, 4, 16, 2, '#f4f0e8'); p.R(0, 14, 16, 1, '#a89878');
    p.R(3, 8, 4, 5, '#c8b898'); p.R(9, 8, 4, 5, '#c8b898'); p.P(6, 10, '#6a6e7a'); p.P(9, 10, '#6a6e7a');
  });
  s[O.TURNSTILE] = sprite(16, 18, (p) => {
    p.R(3, 4, 10, 12, '#5a5e6a'); p.R(4, 5, 8, 4, '#2a2a34'); p.R(5, 6, 6, 2, '#4cd2e4');
    p.R(0, 10, 16, 2, '#c8ccd4'); p.R(7, 12, 2, 4, '#3a3a48'); p.R(2, 16, 12, 1, '#3a3a48');
    p.P(11, 6, '#e83c3c');
  });
  s[O.TABLE] = sprite(16, 16, (p) => {
    p.R(1, 4, 14, 7, '#a87038'); p.R(1, 4, 14, 1, '#c88c48'); p.R(2, 11, 2, 4, '#7a4a24'); p.R(12, 11, 2, 4, '#7a4a24');
    p.R(4, 5, 3, 2, '#f4f0e8'); p.R(9, 6, 3, 2, '#f4f0e8'); p.P(10, 6, '#e8a040');
  });
  s[O.COUCH] = sprite(16, 16, (p) => {
    p.R(0, 3, 16, 6, '#3c8a7a'); p.R(0, 8, 16, 5, '#4ca890'); p.R(0, 5, 2, 9, '#2c6a5a'); p.R(14, 5, 2, 9, '#2c6a5a');
    p.R(4, 5, 3, 3, '#e8c060'); p.R(1, 13, 2, 2, '#5a3418'); p.R(13, 13, 2, 2, '#5a3418');
  });
  return s;
}

// Tofino bonfire: 2 flickering 16×20 frames (stones, crossed logs, flame + sparks)
export function makeBonfireFrames() {
  const frames = [];
  for (let f = 0; f < 2; f++) {
    const [c, ctx] = makeCanvas(16, 20);
    const p = painter(ctx);
    // stone ring + crossed driftwood logs
    p.R(1, 15, 3, 3, '#8a8a92'); p.R(12, 15, 3, 3, '#8a8a92'); p.R(4, 17, 8, 2, '#8a8a92');
    p.P(2, 15, '#b4b4bc'); p.P(13, 15, '#b4b4bc'); p.R(6, 17, 2, 1, '#b4b4bc');
    p.R(3, 14, 10, 2, '#7a4a24'); p.R(4, 14, 8, 1, '#a0683a'); p.R(5, 13, 6, 1, '#5a3418');
    // flame body: red → orange → yellow core
    const tips = f ? [[4, 7], [7, 2], [10, 5]] : [[5, 5], [8, 3], [11, 7]];
    p.R(4, 9, 8, 5, '#e8482c'); p.R(5, 7, 6, 2, '#e8482c');
    for (const [x, y] of tips) p.R(x, y, 2, 9 - y, '#e8482c');
    p.R(5, 10, 6, 4, '#f8902c'); p.R(6, 8 - f, 4, 2 + f, '#f8902c'); p.R(f ? 7 : 8, 5, 1, 3, '#f8902c');
    p.R(6, 11, 4, 3, '#ffd84a'); p.R(7, 9 + f, 2, 2, '#ffd84a');
    p.P(7, 12, '#fff6c8'); p.P(8, 13, '#fff6c8');
    outline(c, [40, 22, 18]);
    // sparks float free (no outline)
    if (f) { p.P(3, 3, '#ffd84a'); p.P(13, 1, '#f8902c'); p.P(10, 0, '#fff6c8'); }
    else { p.P(12, 2, '#ffd84a'); p.P(4, 1, '#f8902c'); p.P(6, 0, '#fff6c8'); }
    frames.push(c);
  }
  return frames;
}

// Sticker capsule (gold = visited, cyan = 2026)
export function makeCapsule(kind) {
  const top = kind === 'planned' ? ['#4cd2e4', '#9cf0fa', '#2a9aac'] : ['#f2c23e', '#ffe48a', '#c8901c'];
  return sprite(16, 16, (p) => {
    const cx = 8, cy = 8, r = 6;
    for (let y = -r; y <= r; y++) {
      const half = Math.floor(Math.sqrt(r * r - y * y) + 0.3);
      p.R(cx - half, cy + y, half * 2, 1, y < 0 ? top[0] : '#f8f2e4');
    }
    p.R(3, 4, 3, 2, top[1]); p.R(4, 3, 2, 1, '#ffffff');
    p.R(2, 8, 12, 1, '#2a2a3a');
    // star emblem on the band
    p.R(5, 6, 6, 5, '#2a2a3a');
    p.P(8, 5, '#2a2a3a'); p.P(7, 5, '#2a2a3a');
    p.R(7, 6, 2, 4, '#ffffff'); p.R(6, 7, 4, 1, '#ffffff'); p.P(6, 9, '#ffffff'); p.P(9, 9, '#ffffff');
    p.R(4, 11, 7, 1, '#d8d0c0');
  });
}

export function makeSign() {
  return sprite(16, 18, (p) => {
    p.R(7, 9, 2, 8, '#7a4a24');
    p.R(1, 2, 14, 8, '#c08848'); p.R(1, 2, 14, 1, '#dca060'); p.R(1, 9, 14, 1, '#8a5a28');
    p.R(3, 4, 10, 1, '#6a4420'); p.R(3, 6, 7, 1, '#6a4420');
  });
}

export function makeFerry() {
  return sprite(34, 24, (p) => {
    p.R(2, 14, 30, 6, '#f6f6f6'); p.R(4, 20, 26, 2, '#c43a3a'); p.R(2, 14, 30, 1, '#2a4a8a');
    p.R(6, 8, 20, 6, '#ffffff'); p.R(7, 10, 18, 2, '#3a6aa8');
    for (let x = 8; x < 24; x += 3) p.R(x, 10, 2, 2, '#9ad6ff');
    p.R(20, 2, 4, 6, '#c43a3a'); p.R(20, 2, 4, 1, '#2a2a3a');
    p.R(1, 22, 32, 1, 'rgba(255,255,255,0.7)');
  });
}

// ═══ BUILDINGS & LANDMARKS ═══
// Returns { canvas, windows: [{x,y,w,h}] } — windows glow at night
const ROOFS = [['#d0483c', '#a83228'], ['#3c6cc0', '#2c5096'], ['#4c9a54', '#38783e'], ['#8a5a3a', '#6a4228']];
const WALLS = ['#f4ead4', '#ffffff', '#f2dc9c', '#e8d4c0'];

function gableHouse(p, W, H, roof, roofDark, wall, opts = {}) {
  const roofH = Math.round(H * 0.5);
  // roof
  p.R(1, 2, W - 2, roofH - 1, roof);
  for (let y = 4; y < roofH; y += 3) p.R(1, y, W - 2, 1, roofDark);
  p.R(0, roofH, W, 2, roofDark);
  p.R(2, 1, W - 4, 1, roof);
  // walls
  p.R(2, roofH + 2, W - 4, H - roofH - 3, wall);
  p.R(2, H - 2, W - 4, 1, 'rgba(0,0,0,0.18)');
  if (opts.siding) for (let y = roofH + 4; y < H - 2; y += 3) p.R(2, y, W - 4, 1, 'rgba(0,0,0,0.07)');
  return roofH + 2;
}

function door(p, x, y, h, color = '#7a4a2a') {
  p.R(x, y, 4, h, color); p.R(x + 3, y + Math.floor(h / 2), 1, 1, '#f0d060');
}

function win(p, wins, x, y, w = 4, h = 4, frame = '#ffffff', glass = '#6ab0e8') {
  p.R(x - 1, y - 1, w + 2, h + 2, frame); p.R(x, y, w, h, glass); p.R(x, y, 1, 1, '#c8ecff');
  wins.push({ x, y, w, h });
}

export function makeBuilding(b) {
  const W = b.w * 16, H = b.h * 16;
  const [c, ctx] = makeCanvas(W, H);
  const p = painter(ctx);
  const wins = [];
  const v = b.variant || 0;
  const style = b.style;

  if (style === 'na' || style === 'surfshack') {
    const [roof, rd] = style === 'surfshack' ? ['#3aa8a0', '#2a8078'] : ROOFS[v % 4];
    const wall = style === 'surfshack' ? '#e8c890' : WALLS[v % 4];
    const wy = gableHouse(p, W, H, roof, rd, wall, { siding: true });
    const dx = Math.floor(W / 2) - 2;
    door(p, dx, H - 11, 9);
    if (W >= 32) { win(p, wins, 5, wy + 3); win(p, wins, W - 9, wy + 3); }
    else win(p, wins, 3, wy + 3, 3, 3);
    if (style === 'surfshack') { p.R(W - 8, wy + 2, 3, 10, '#f06848'); p.R(4, wy + 2, 3, 10, '#58b0f0'); }
  } else if (style === 'brick' || style === 'stone' || style === 'haussmann' || style === 'glass') {
    const base = { brick: '#a8503a', stone: '#9a9aa2', haussmann: '#eadcbe', glass: '#5a8ab8' }[style];
    const top = { brick: '#5a3a32', stone: '#4a4e5e', haussmann: '#5a6a86', glass: '#3a5a7a' }[style];
    p.R(1, 4, W - 2, H - 5, base);
    p.R(0, 1, W, 4, top);
    if (style === 'haussmann') { for (let x = 4; x < W - 4; x += 10) { p.R(x, 0, 5, 3, top); p.R(x + 1, 1, 3, 2, '#9ad0f0'); } }
    if (style === 'brick') for (let y = 6; y < H - 2; y += 3) for (let x = (y % 2) * 3 + 1; x < W - 2; x += 6) p.R(x, y, 1, 1, '#843a2a');
    if (style === 'stone') for (let y = 7; y < H - 2; y += 4) p.R(1, y, W - 2, 1, '#86868e');
    const cols = Math.max(1, Math.floor((W - 4) / 8));
    for (let r = 0; r * 9 + 7 < H - 12; r++) for (let k = 0; k < cols; k++) {
      win(p, wins, 3 + k * 8 + (W - 4 - cols * 8) / 2, 7 + r * 9, 4, 5, style === 'glass' ? '#3a5a7a' : '#f4f0e8', style === 'glass' ? '#9ad6f0' : '#5a8ac8');
    }
    door(p, Math.floor(W / 2) - 2, H - 10, 9, style === 'glass' ? '#2a3a4a' : '#5a3a2a');
    if (style === 'haussmann') p.R(1, Math.floor(H / 2), W - 2, 1, '#2a2a3a');
  } else if (style === 'dutch') {
    const cols = ['#8a4a32', '#c8743a', '#3a5a4a', '#2e3e6a'];
    const wall = cols[v % 4];
    p.R(2, 8, W - 4, H - 9, wall);
    // stepped gable
    p.R(6, 4, W - 12, 4, wall); p.R(10, 1, W - 20, 3, wall); p.R(4, 6, W - 8, 2, wall);
    p.R(14, 2, 4, 2, '#ffffff');
    win(p, wins, 6, 11, 4, 5, '#ffffff', '#4a6a8a'); win(p, wins, W - 10, 11, 4, 5, '#ffffff', '#4a6a8a');
    door(p, Math.floor(W / 2) - 2, H - 9, 8, '#2a2a2a');
    p.R(2, H - 2, W - 4, 1, 'rgba(0,0,0,0.2)');
  } else if (style === 'riviera' || style === 'med' || style === 'italian') {
    const walls = style === 'med' ? ['#ffffff', '#f8f4ec', '#ffffff', '#f4f0e6']
      : style === 'italian' ? ['#f2c04c', '#e0683c', '#f0a0a0', '#e89c48']
        : ['#f2b878', '#f0c8b8', '#f4dca0', '#e8a888'];
    const wall = walls[v % 4];
    p.R(1, 2, W - 2, 6, '#d06a3a'); for (let x = 1; x < W - 1; x += 3) p.R(x, 3, 1, 5, '#b0522a');
    p.R(0, 7, W, 2, '#a04a28');
    p.R(2, 9, W - 4, H - 10, wall);
    const shutter = style === 'med' ? '#3a7ad0' : '#3a8a4a';
    for (let x = 5; x < W - 6; x += 10) {
      win(p, wins, x, 12, 4, 5, wall, '#3a4a6a');
      p.R(x - 2, 11, 1, 7, shutter); p.R(x + 5, 11, 1, 7, shutter);
    }
    door(p, Math.floor(W / 2) - 2, H - 9, 8, style === 'med' ? '#2a6ac8' : '#6a3a2a');
    if (style === 'med') p.R(3, H - 2, W - 6, 1, '#e8e0d0');
  } else if (style === 'moroccan') {
    const wall = ['#e0b47a', '#f4f0ea', '#d8a468'][v % 3];
    p.R(1, 4, W - 2, H - 5, wall);
    for (let x = 1; x < W - 1; x += 4) p.R(x, 1, 2, 3, wall);
    p.R(1, 4, W - 2, 1, 'rgba(0,0,0,0.15)');
    // arched doorway with zellige tiles
    const dx = Math.floor(W / 2) - 3;
    p.R(dx, H - 11, 6, 10, '#2a5a8a'); p.R(dx + 1, H - 12, 4, 1, '#2a5a8a');
    p.R(dx - 1, H - 13, 8, 1, '#3a9a8a');
    win(p, wins, 4, 8, 3, 4, '#3a9a8a', '#2a3a5a'); win(p, wins, W - 7, 8, 3, 4, '#3a9a8a', '#2a3a5a');
  } else if (style === 'medina') {
    p.R(0, 3, W, H - 4, '#c8945a');
    for (let x = 0; x < W; x += 5) p.R(x, 0, 3, 3, '#c8945a');
    for (let y = 7; y < H; y += 5) p.R(0, y, W, 1, '#a87840');
    const dx = Math.floor(W / 2) - 5;
    p.R(dx, H - 18, 10, 17, '#4a2e1a'); p.R(dx + 2, H - 20, 6, 2, '#4a2e1a');
    p.R(dx - 2, H - 22, 14, 2, '#e8c890'); p.R(dx - 1, H - 20, 1, 19, '#e8c890'); p.R(dx + 10, H - 20, 1, 19, '#e8c890');
  } else if (style === 'chalet') {
    p.R(3, 9, W - 6, H - 10, '#9a6a3c');
    for (let y = 11; y < H - 2; y += 3) p.R(3, y, W - 6, 1, '#7a4e28');
    p.R(0, 3, W, 7, '#6a4228'); p.R(4, 1, W - 8, 2, '#6a4228');
    p.R(0, 2, W, 3, '#ffffff'); p.R(4, 0, W - 8, 2, '#ffffff'); // snow on roof
    win(p, wins, 7, 14, 4, 4, '#f0e0c0', '#ffd890'); win(p, wins, W - 11, 14, 4, 4, '#f0e0c0', '#ffd890');
    p.R(6, 19, 6, 2, '#e04848'); p.R(W - 12, 19, 6, 2, '#e04848');
    door(p, Math.floor(W / 2) - 2, H - 10, 9, '#5a3418');
  } else if (style === 'terminal') {
    p.R(1, 6, W - 2, H - 7, '#f0f2f6'); p.R(0, 3, W, 4, '#2f62b8'); p.R(0, 6, W, 1, '#f2c23e');
    for (let x = 4; x < W - 6; x += 7) win(p, wins, x, 10, 5, 6, '#c8d0dc', '#7ac0f0');
    p.R(Math.floor(W / 2) - 3, H - 9, 6, 8, '#3a5a8a');
    p.R(3, 4, 6, 2, '#ffffff');
  } else {
    landmark(p, wins, style, W, H, v);
  }
  outline(c);
  return { canvas: c, windows: wins };
}

// 1px Bresenham line (chalkboard edges, etc.)
function line(p, x0, y0, x1, y1, c) {
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  for (;;) {
    p.P(x0, y0, c);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x0 += sx; }
    if (e2 <= dx) { err += dx; y0 += sy; }
  }
}

function landmark(p, wins, style, W, H) {
  switch (style) {
    case 'parliament': {
      p.R(2, 30, W - 4, H - 31, '#d8cbb0'); p.R(0, 26, W, 5, '#4e8a6a');
      for (let x = 4; x < W - 4; x += 6) win(p, wins, x, 36, 3, 6, '#b8a888', '#4a5a7a');
      // Peace Tower
      const tx = Math.floor(W / 2) - 6;
      p.R(tx, 8, 12, 30, '#d8cbb0'); p.R(tx + 2, 1, 8, 8, '#4e8a6a'); p.R(tx + 5, 0, 2, 2, '#4e8a6a');
      p.R(tx + 3, 12, 6, 6, '#f4f0e0'); p.R(tx + 5, 13, 1, 3, '#2a2a3a'); p.R(tx + 5, 15, 3, 1, '#2a2a3a');
      win(p, wins, tx + 4, 22, 4, 6, '#b8a888', '#4a5a7a');
      p.R(tx + 4, H - 10, 4, 9, '#5a3a2a');
      p.R(tx + 9, 2, 1, 6, '#c8c8c8'); p.R(tx + 10, 2, 4, 3, '#e83c3c'); p.R(tx + 11, 3, 2, 1, '#ffffff');
      break;
    }
    case 'legislature': {
      p.R(2, 12, W - 4, H - 13, '#c8b898'); p.R(0, 10, W, 3, '#5a7a6a');
      p.R(W / 2 - 6, 2, 12, 9, '#4e8a6a'); p.R(W / 2 - 1, 0, 2, 3, '#f2c23e');
      for (let x = 5; x < W - 5; x += 7) win(p, wins, x, 16, 3, 5, '#a89878', '#ffd890');
      p.R(W / 2 - 2, H - 8, 4, 7, '#4a3a2a');
      break;
    }
    case 'cntower': {
      p.R(6, 8, 4, H - 9, '#c8ccd4'); p.R(7, 8, 1, H - 9, '#e8ecf0');
      p.R(3, 20, 10, 6, '#a8b0bc'); p.R(4, 22, 8, 2, '#6ab0e8'); wins.push({ x: 4, y: 22, w: 8, h: 2 });
      p.R(7, 0, 2, 9, '#d8dce4'); p.R(7, 0, 2, 1, '#e83c3c');
      p.R(4, H - 3, 8, 2, '#9aa0aa');
      break;
    }
    case 'basilica': {
      p.R(2, 18, W - 4, H - 19, '#9a8e80'); p.R(1, 14, 10, 6, '#9a8e80'); p.R(W - 11, 14, 10, 6, '#9a8e80');
      p.R(2, 4, 8, 12, '#a89c8c'); p.R(W - 10, 4, 8, 12, '#a89c8c');
      p.R(3, 1, 6, 4, '#4a5a7a'); p.R(W - 9, 1, 6, 4, '#4a5a7a');
      win(p, wins, 4, 8, 4, 5, '#a89c8c', '#ffd890'); win(p, wins, W - 8, 8, 4, 5, '#a89c8c', '#ffd890');
      p.R(W / 2 - 4, 20, 8, 8, '#3a4aa8'); wins.push({ x: W / 2 - 3, y: 21, w: 6, h: 6 });
      p.R(W / 2 - 3, H - 12, 6, 11, '#4a3a2a');
      break;
    }
    case 'chateau': {
      p.R(2, 22, W - 4, H - 23, '#b07a54');
      for (let y = 25; y < H - 2; y += 4) p.R(2, y, W - 4, 1, '#94603e');
      p.R(0, 14, W, 9, '#4e9a84'); p.R(4, 8, W - 8, 7, '#4e9a84');
      p.R(W / 2 - 6, 1, 12, 8, '#4e9a84'); p.R(W / 2 - 1, 0, 2, 2, '#4e9a84');
      p.R(4, 6, 6, 9, '#4e9a84'); p.R(W - 10, 6, 6, 9, '#4e9a84');
      for (let x = 5; x < W - 5; x += 7) win(p, wins, x, 27, 3, 4, '#d8b890', '#ffd890');
      for (let x = 10; x < W - 10; x += 7) win(p, wins, x, 16, 2, 3, '#3a7a68', '#ffd890');
      p.R(W / 2 - 3, H - 9, 6, 8, '#4a2e1a');
      break;
    }
    case 'lighthouse': {
      for (let y = 10; y < H - 2; y++) p.R(4 - Math.floor((y - 10) / 14), y, 8 + Math.floor((y - 10) / 7), 1, Math.floor(y / 6) % 2 ? '#e8483c' : '#ffffff');
      p.R(3, 5, 10, 6, '#3a3a48'); p.R(4, 6, 8, 4, '#ffe48a'); wins.push({ x: 4, y: 6, w: 8, h: 4 });
      p.R(5, 1, 6, 4, '#e8483c'); p.R(7, 0, 2, 1, '#3a3a48');
      p.R(6, H - 9, 4, 7, '#4a3a2a');
      break;
    }
    case 'eiffel': {
      const brown = '#8a6440', light = '#a8805a';
      for (let y = 6; y < H - 1; y++) {
        const t = (y - 6) / (H - 7);
        const half = Math.round(2 + t * t * 20);
        p.R(W / 2 - half, y, 3, 1, brown); p.R(W / 2 + half - 3, y, 3, 1, brown);
        if (y % 6 === 0) p.R(W / 2 - half, y, half * 2, 1, light);
      }
      p.R(W / 2 - 1, 0, 2, 7, brown);
      p.R(W / 2 - 8, 36, 16, 2, brown); p.R(W / 2 - 14, 56, 28, 3, brown);
      p.R(W / 2 - 6, 64, 12, 8, '#00000000');
      wins.push({ x: W / 2 - 1, y: 2, w: 2, h: 2 }, { x: W / 2 - 6, y: 36, w: 12, h: 1 });
      break;
    }
    case 'windmill': {
      p.R(8, 12, W - 16, H - 13, '#c8a070'); p.R(10, 8, W - 20, 5, '#8a4a32');
      p.R(W / 2 - 2, H - 9, 4, 8, '#4a2e1a');
      win(p, wins, W / 2 - 1, 16, 2, 3, '#ffffff', '#4a6a8a');
      const cx = W / 2, cy = 10;
      for (let i = -12; i <= 12; i++) { p.R(cx + i, cy + i, 2, 2, '#f4ecd8'); p.R(cx + i, cy - i, 2, 2, '#f4ecd8'); }
      p.R(cx - 1, cy - 1, 3, 3, '#5a3a2a');
      break;
    }
    case 'tower': {
      p.R(4, 6, W - 8, H - 7, '#9a8a78'); for (let y = 9; y < H; y += 4) p.R(4, y, W - 8, 1, '#7a6a5a');
      p.R(2, 1, W - 4, 6, '#8a3a2a'); p.R(W / 2 - 2, 0, 4, 2, '#8a3a2a');
      win(p, wins, W / 2 - 2, 14, 3, 4, '#7a6a5a', '#ffd890');
      p.R(0, H - 8, W, 5, '#a87838'); p.R(0, H - 9, W, 1, '#c89858');
      break;
    }
    case 'duomo': {
      p.R(2, 16, W - 4, H - 17, '#f2eee6');
      for (let x = 2; x < W - 2; x += 4) { p.R(x, 6 + (x % 8 ? 4 : 0), 2, 12, '#e6e0d4'); p.R(x, 4 + (x % 8 ? 4 : 0), 2, 2, '#ffffff'); }
      p.R(W / 2 - 1, 0, 2, 8, '#f2c23e');
      for (let x = 6; x < W - 6; x += 8) win(p, wins, x, 22, 3, 8, '#e6e0d4', '#5a7ab8');
      p.R(W / 2 - 4, H - 14, 8, 13, '#6a5a4a');
      break;
    }
    case 'palais': {
      p.R(1, 8, W - 2, H - 9, '#f4f4f4'); p.R(0, 5, W, 4, '#c8ccd4');
      for (let x = 4; x < W - 4; x += 6) win(p, wins, x, 12, 4, 6, '#ffffff', '#5a8ac8');
      p.R(W / 2 - 5, H - 8, 10, 7, '#c42838'); p.R(W / 2 - 5, H - 8, 10, 1, '#f0c040');
      p.R(4, 1, 2, 5, '#3a3a48'); p.R(6, 1, 4, 2, '#3a6ae8');
      break;
    }
    case 'casino': {
      p.R(2, 12, W - 4, H - 13, '#f0e2c4'); p.R(0, 10, W, 3, '#c8a868');
      p.R(4, 4, 8, 7, '#6a8a8a'); p.R(W - 12, 4, 8, 7, '#6a8a8a'); p.R(6, 2, 4, 2, '#6a8a8a'); p.R(W - 10, 2, 4, 2, '#6a8a8a');
      for (let x = 5; x < W - 5; x += 8) win(p, wins, x, 16, 4, 6, '#c8a868', '#ffd890');
      p.R(W / 2 - 3, H - 9, 6, 8, '#4a2e1a'); p.R(W / 2 - 1, 4, 2, 2, '#f2c23e');
      break;
    }
    case 'sagrada': {
      p.R(4, 30, W - 8, H - 31, '#d8b88a');
      const spires = [[6, 8], [14, 2], [22, 2], [30, 8], [18, 0]];
      for (const [x, y] of spires) {
        p.R(x, y + 4, 6, 40 - y, '#c8a070'); p.R(x + 1, y, 4, 4, '#c8a070'); p.R(x + 2, y - 1, 2, 2, '#f2c23e');
        for (let yy = y + 6; yy < 40; yy += 4) p.R(x + 2, yy, 2, 2, '#8a6440');
      }
      p.R(W / 2 - 4, H - 14, 8, 13, '#5a3a2a'); win(p, wins, W / 2 - 2, 36, 4, 4, '#c8a070', '#5ac8a8');
      break;
    }
    case 'alcazaba': {
      p.R(0, 6, W, H - 7, '#c89a62'); for (let x = 0; x < W; x += 5) p.R(x, 2, 3, 4, '#c89a62');
      p.R(4, 0, 8, 7, '#b88a52'); p.R(4, 0, 2, 2, '#b88a52');
      p.R(W / 2 - 3, H - 12, 6, 11, '#4a2e1a'); p.R(W / 2 - 2, H - 13, 4, 1, '#4a2e1a');
      win(p, wins, 7, 10, 2, 3, '#a87840', '#ffd890'); win(p, wins, W - 9, 10, 2, 3, '#a87840', '#ffd890');
      break;
    }
    case 'cave': {
      p.R(0, 4, W, H - 4, '#9a8a6a'); p.R(2, 1, W - 4, 4, '#9a8a6a');
      p.R(3, 2, 8, 4, '#b4a482'); p.R(0, H - 4, W, 3, '#7a6a4e');
      // Africa-shaped opening
      p.R(9, 9, 14, 6, '#1a1a24'); p.R(11, 15, 10, 4, '#1a1a24'); p.R(14, 19, 6, 6, '#1a1a24'); p.R(17, 25, 2, 3, '#1a1a24');
      p.R(19, 12, 4, 2, '#4aa2ec');
      break;
    }
    case 'campus': {
      // uOttawa Graph Lab: limestone hall, garnet roof & banners, chalkboard window
      const lime = '#dccfb2', limeDark = '#c4b694', garnet = '#8f1d2c', garnetLight = '#b03a48';
      p.R(2, 16, W - 4, H - 17, lime);
      for (let y = 20; y < H - 2; y += 5) p.R(2, y, W - 4, 1, limeDark);
      p.R(0, 12, W, 5, garnet); p.R(2, 11, W - 4, 1, garnetLight); p.R(0, 16, W, 1, '#6a1420');
      // central tower with the glowing graph-theory chalkboard
      const tx = W / 2 - 9;
      p.R(tx, 2, 18, 14, lime); p.R(tx - 1, 0, 20, 3, garnet); p.R(tx, 0, 18, 1, garnetLight);
      p.R(tx + 2, 4, 14, 10, '#8a6a3a');
      p.R(tx + 3, 5, 12, 8, '#1f3a2c'); wins.push({ x: tx + 3, y: 5, w: 12, h: 8 });
      const nodes = [[tx + 4, 6], [tx + 9, 5], [tx + 13, 7], [tx + 6, 11], [tx + 11, 11]];
      const edges = [[0, 1], [1, 2], [0, 3], [1, 3], [1, 4], [2, 4], [3, 4]];
      for (const [a, b2] of edges) line(p, nodes[a][0], nodes[a][1], nodes[b2][0], nodes[b2][1], '#a8c8a0');
      for (const [x, y] of nodes) p.P(x, y, '#ffe48a');
      p.R(tx + 2, 13, 14, 1, '#c8b890'); p.P(tx + 12, 12, '#ffffff'); // chalk ledge
      // garnet & grey banners
      for (const bx of [4, W - 7]) { p.R(bx, 18, 3, 9, garnet); p.R(bx, 21, 3, 1, '#c8c8cc'); p.P(bx + 1, 27, garnet); }
      for (const wx of [10, 15, W - 18, W - 13]) win(p, wins, wx, 20, 3, 5, '#b8a888', '#4a5a7a');
      for (const wx of [5, 11, W - 14, W - 8]) win(p, wins, wx, 31, 3, 6, '#b8a888', '#4a5a7a');
      // arched entrance + steps
      p.R(W / 2 - 4, H - 13, 8, 12, '#5a2a2a'); p.R(W / 2 - 3, H - 14, 6, 1, '#5a2a2a');
      p.R(W / 2 - 5, H - 15, 10, 1, limeDark); p.P(W / 2 + 2, H - 7, '#f0d060');
      p.R(W / 2 - 6, H - 2, 12, 1, '#b8b0a4');
      break;
    }
    case 'clinic': {
      // Ottawa Ortho Clinic: red roof, crisp cream walls, a bold red-cross
      // plaque above glowing sliding doors, warm windows either side
      const roof = '#d8443a', roofLight = '#ef6a5a', roofDark = '#9c2a22';
      const wall = '#fbf6ea', wallShade = '#e4dac6', cross = '#e03a3a';
      const cx = Math.floor(W / 2);
      // walls + base trim
      p.R(2, 18, W - 4, H - 19, wall);
      p.R(2, H - 7, W - 4, 1, wallShade); p.R(2, H - 2, W - 4, 1, 'rgba(0,0,0,0.18)');
      // two-tier red roof
      p.R(5, 4, W - 10, 7, roof); p.R(5, 4, W - 10, 1, roofLight); p.R(7, 2, W - 14, 2, roof);
      p.R(0, 10, W, 8, roof); p.R(0, 10, W, 2, roofLight);
      for (let x = 3; x < W - 2; x += 5) p.R(x, 13, 1, 4, roofDark);
      p.R(0, 17, W, 1, roofDark);
      // rooftop cross badge
      p.R(cx - 3, 3, 6, 6, '#ffffff'); p.R(cx - 1, 4, 2, 4, cross); p.R(cx - 2, 5, 4, 2, cross);
      // red-cross plaque above the door
      p.R(cx - 6, 20, 12, 10, '#ffffff'); p.R(cx - 6, 29, 12, 1, wallShade);
      p.R(cx - 2, 21, 4, 8, cross); p.R(cx - 5, 23, 10, 4, cross);
      p.R(cx - 1, 22, 2, 1, '#ff8a80'); // shine
      // warm windows
      win(p, wins, 6, 22, 8, 6, '#e0d4bc', '#ffd890');
      win(p, wins, W - 14, 22, 8, 6, '#e0d4bc', '#ffd890');
      win(p, wins, 6, 33, 6, 5, '#e0d4bc', '#ffd890');
      win(p, wins, W - 12, 33, 6, 5, '#e0d4bc', '#ffd890');
      // canopy + glowing sliding glass doors
      p.R(cx - 8, 31, 16, 2, roof); p.R(cx - 8, 31, 16, 1, roofLight);
      p.R(cx - 6, 33, 12, H - 34, '#5a6a80');
      p.R(cx - 5, 34, 10, H - 36, '#ffe9b0'); wins.push({ x: cx - 5, y: 34, w: 10, h: H - 36 });
      p.R(cx, 34, 1, H - 36, '#5a6a80'); p.R(cx - 4, 35, 1, 4, '#ffffff'); p.R(cx + 2, 35, 1, 4, '#ffffff');
      p.R(cx - 7, H - 2, 14, 1, '#c8ccd4'); // welcome step
      break;
    }
    case 'hassan': {
      p.R(4, 4, W - 8, H - 5, '#c8945a');
      for (let y = 10; y < H - 4; y += 10) { p.R(8, y, W - 16, 6, '#a87440'); p.R(10, y + 1, W - 20, 4, '#8a5a30'); }
      p.R(4, 2, W - 8, 3, '#d8a86a'); for (let x = 4; x < W - 4; x += 4) p.R(x, 0, 2, 2, '#d8a86a');
      wins.push({ x: 12, y: 12, w: 8, h: 2 });
      break;
    }
    default: {
      p.R(1, 4, W - 2, H - 5, '#d8d0c0'); p.R(0, 1, W, 4, '#8a5a3a');
      door(p, Math.floor(W / 2) - 2, H - 10, 9);
    }
  }
}

// ═══ CHARACTERS ═══
// 16×20 frames; sheet = 3 frames × 4 directions (down, up, left, right)
export const DIRS = ['down', 'up', 'left', 'right'];
export const CHAR_W = 16, CHAR_H = 20;

export const LOOKS = {
  youssef: { skin: '#d9a070', skinDark: '#b87e52', hair: '#2a1e1a', hat: 'cap', cap: '#2f62b8', capDark: '#1f4486', capLight: '#5a8ae0', badge: '#f2c23e', shirt: '#f4f0e8', vest: '#b8945a', vestDark: '#8a6a3a', pants: '#2c3450', shoe: '#c8483c', belt: '#5a3a24' },
  guide: { skin: '#f0c8a0', skinDark: '#c89c74', hair: '#c8c8d0', hat: 'none', shirt: '#7a5a9a', vest: '#f8f8f8', vestDark: '#d0d0d8', pants: '#5a4a3a', shoe: '#3a2a20', belt: '#3a2a20' },
  surfer: { skin: '#e0a878', skinDark: '#b88050', hair: '#f0d060', hat: 'none', shirt: '#2a8ad0', vest: '#1a2a3a', vestDark: '#0e1a26', pants: '#1a2a3a', shoe: '#e0a878', belt: '#f06848' },
  cyclist: { skin: '#f0c8a0', skinDark: '#c89c74', hair: '#6a3a1a', hat: 'helmet', cap: '#e84848', capDark: '#a82c2c', capLight: '#ff8080', shirt: '#f8d030', vest: '#f8d030', vestDark: '#c8a018', pants: '#2a2a3a', shoe: '#f8f8f8', belt: '#2a2a3a' },
  chef: { skin: '#d8a878', skinDark: '#b0845a', hair: '#2a1a14', hat: 'chef', shirt: '#ffffff', vest: '#f4f4f4', vestDark: '#d8d8e0', pants: '#3a3a48', shoe: '#2a2a2a', belt: '#e84848' },
  hiker: { skin: '#e8b890', skinDark: '#c09068', hair: '#5a3a1a', hat: 'bucket', cap: '#7a8a4a', capDark: '#5a6a34', capLight: '#9aac62', shirt: '#e86a3a', vest: '#4a7a3a', vestDark: '#34582a', pants: '#6a5a44', shoe: '#5a3a1a', belt: '#3a2a1a', pack: '#c8742a' },
  captain: { skin: '#e8b890', skinDark: '#c09068', hair: '#e8e8e8', hat: 'captain', cap: '#ffffff', capDark: '#1f2a4a', capLight: '#ffffff', badge: '#f2c23e', shirt: '#ffffff', vest: '#1f2a4a', vestDark: '#141c34', pants: '#1f2a4a', shoe: '#1a1a1a', belt: '#f2c23e' },
  friend: { skin: '#d8a070', skinDark: '#b07a4e', hair: '#3a2418', hat: 'long', shirt: '#f2c23e', vest: '#e86a8a', vestDark: '#c04a6a', pants: '#3a4a7a', shoe: '#f4f4f4', belt: '#c04a6a' },
  alpine: { skin: '#f0c8a0', skinDark: '#c89c74', hair: '#8a5a2a', hat: 'beanie', cap: '#d83c3c', capDark: '#a82a2a', capLight: '#ffffff', shirt: '#f4f4f4', vest: '#2a6ab8', vestDark: '#1a4a88', pants: '#3a3a48', shoe: '#5a3a1a', belt: '#2a2a3a' },
  local: { skin: '#c89064', skinDark: '#a06c44', hair: '#1a1410', hat: 'fez', cap: '#c43a3a', capDark: '#902a2a', capLight: '#e05a5a', shirt: '#f4ead8', vest: '#3a8a8a', vestDark: '#2a6a6a', pants: '#e8dcc4', shoe: '#f2c23e', belt: '#c8742a' },
  // Optional accessories: glasses, scarf, apron, stripes, goggles (drawn by drawAccessories)
  researcher: { skin: '#e8b890', skinDark: '#c09068', hair: '#3a2a20', hat: 'none', glasses: '#2a2a34', scarf: '#8f1d2c', scarfLight: '#b03a48', shirt: '#f4f0e8', vest: '#3a3a4a', vestDark: '#26262f', pants: '#4a4a5a', shoe: '#3a2a20', belt: '#26262f' },
  baker: { skin: '#f0c8a0', skinDark: '#c89c74', hair: '#5a3a1a', hat: 'beret', cap: '#b8442c', capDark: '#8a2e1c', capLight: '#d86a4a', shirt: '#f8e8c8', vest: '#d88a3a', vestDark: '#b06a24', apron: '#fff8ec', pants: '#5a4a3a', shoe: '#3a2a20', belt: '#b06a24' },
  barista: { skin: '#d8a878', skinDark: '#b0845a', hair: '#2a1a14', hat: 'beret', cap: '#1e1e28', capDark: '#0e0e14', capLight: '#3a3a48', shirt: '#ffffff', vest: '#ffffff', vestDark: '#d8d8e0', stripes: '#2a3a7a', apron: '#4a3020', pants: '#2a2a34', shoe: '#1a1a1a', belt: '#4a3020' },
  snorkeler: { skin: '#e0a878', skinDark: '#b88050', hair: '#4a2a1a', hat: 'none', goggles: '#4ad8d0', gogglesStrap: '#1a2a3a', shirt: '#f8d060', vest: '#1aa8a0', vestDark: '#12807a', pants: '#f06848', shoe: '#e0a878', belt: '#12807a' },
  // Post-surgery Youssef: same cap, badge & vest, plus an orthopaedic walking
  // boot on his right leg (drawn by drawBoot)
  youssef_boot: { skin: '#d9a070', skinDark: '#b87e52', hair: '#2a1e1a', hat: 'cap', cap: '#2f62b8', capDark: '#1f4486', capLight: '#5a8ae0', badge: '#f2c23e', shirt: '#f4f0e8', vest: '#b8945a', vestDark: '#8a6a3a', pants: '#2c3450', shoe: '#c8483c', belt: '#5a3a24',
    boot: true, bootColor: '#5c7a9e', bootLight: '#8aa8cc', bootSole: '#34445a' },
  // Ottawa orthopaedic surgeon / physio: white coat over teal scrubs + stethoscope
  doctor: { skin: '#c8946a', skinDark: '#a27048', hair: '#1e1612', hat: 'none', shirt: '#2aa89a', vest: '#fafbfd', vestDark: '#d2d8e2', pants: '#238a80', shoe: '#f4f4f4', belt: '#fafbfd',
    stethoscope: '#3a3e4c', stethoscopeBell: '#c8ccd4' },
  // ── Duel trainers (world.duelists[].sprite) ──
  // Tide Warden: deep-teal wetsuit jacket, seafoam crest, surf goggles, barefoot
  duelist_tide: { skin: '#c88a5c', skinDark: '#a06a40', hair: '#a8f4e0', hat: 'none', shirt: '#16888c', vest: '#0f6a6e', vestDark: '#0a4a4e', pants: '#0a4a4e', shoe: '#c88a5c', belt: '#a8f4e0',
    goggles: '#7ae8f0', gogglesStrap: '#0a2a30' },
  // Gale Captain: navy storm-coat with gold captain trim and a red scarf
  duelist_gale: { skin: '#f0c8a0', skinDark: '#c89c74', hair: '#c86a3a', hat: 'captain', cap: '#f4f6fa', capDark: '#1c2a4a', capLight: '#ffffff', badge: '#f2c23e', shirt: '#f2c23e', vest: '#1c2a4a', vestDark: '#101a30', pants: '#1c2a4a', shoe: '#1a1a1a', belt: '#f2c23e',
    scarf: '#d02c3c', scarfLight: '#f05a64' },
  // Gorge Guardian: terracotta canyon cloak, climbing harness & gold-visored helmet
  duelist_gorge: { skin: '#d8a070', skinDark: '#b07a4e', hair: '#3a2418', hat: 'helmet', cap: '#d8a03a', capDark: '#a8741c', capLight: '#ffe08a', shirt: '#3a3a44', vest: '#c0603a', vestDark: '#8a3e22', pants: '#6a4a30', shoe: '#4a2a1a', belt: '#f2c23e',
    pack: '#5a5a64', goggles: '#f2c23e', gogglesStrap: '#8a3e22' },
  // Atlas Mirage: royal-indigo desert cloak with saffron trim and a crimson sash
  duelist_atlas: { skin: '#b8805a', skinDark: '#946040', hair: '#1a1410', hat: 'beanie', cap: '#3a2a8a', capDark: '#26196a', capLight: '#f4b42a', shirt: '#f4b42a', vest: '#3a2a8a', vestDark: '#26196a', pants: '#f4b42a', shoe: '#c8742a', belt: '#c8283c',
    scarf: '#c8283c', scarfLight: '#e85060' },
  // Tower Ace: crimson & charcoal varsity jacket, sport visor
  duelist_ace: { skin: '#a87048', skinDark: '#85552f', hair: '#1a1410', hat: 'cap', cap: '#c8283c', capDark: '#1e1e26', capLight: '#e85060', badge: '#ffffff', shirt: '#2a2a34', vest: '#c8283c', vestDark: '#8c1828', pants: '#2a2a34', shoe: '#f4f4f4', belt: '#1e1e26',
    glasses: '#1e1e26' },
  // Canal Racer: orange Dutch cycling jersey (blue stripes), aero helmet, shades
  duelist_racer: { skin: '#f0c8a0', skinDark: '#c89c74', hair: '#e8c860', hat: 'helmet', cap: '#f07818', capDark: '#b05010', capLight: '#ffffff', shirt: '#ffffff', vest: '#f07818', vestDark: '#c05a10', pants: '#1a1a24', shoe: '#f4f4f4', belt: '#1a1a24',
    stripes: '#1e3a8a', glasses: '#1a1a24' },
  // ── Route travellers (world.travellers[].sprite) ──
  // Backpacker: sun-faded bucket hat, flannel, a pack taller than his head
  backpacker: { skin: '#e8b890', skinDark: '#c09068', hair: '#8a5a2a', hat: 'bucket', cap: '#c8b078', capDark: '#a08850', capLight: '#e0cc98', shirt: '#c84a3a', vest: '#5a7a9a', vestDark: '#3e5a78', pants: '#7a6a4a', shoe: '#5a3a1a', belt: '#3a2a1a', pack: '#3a8a5a' },
  // Team Layover: navy airline blazer, orange scarf, gate-agent cap
  grunt: { skin: '#d8a878', skinDark: '#b0845a', hair: '#1a1410', hat: 'captain', cap: '#1e2a5a', capDark: '#121a3a', capLight: '#f07828', badge: '#f07828', shirt: '#f4f4f4', vest: '#1e2a5a', vestDark: '#121a3a', pants: '#1e2a5a', shoe: '#1a1a1a', belt: '#f07828',
    scarf: '#f07828', scarfLight: '#ffa050' },
};

function drawHat(p, L, dir, b) {
  const hat = L.hat;
  if (hat === 'none' || hat === 'long') {
    p.R(4, 1 + b, 8, 4, L.hair);
    if (dir === 'down') p.R(4, 4 + b, 8, 1, L.hair);
    if (hat === 'long') {
      if (dir === 'down') { p.R(3, 3 + b, 1, 8, L.hair); p.R(12, 3 + b, 1, 8, L.hair); }
      else if (dir === 'up') p.R(4, 5 + b, 8, 6, L.hair);
      else p.R(8, 3 + b, 4, 8, L.hair);
    }
    return;
  }
  if (hat === 'chef') {
    p.R(5, 0 + b, 6, 3, '#ffffff'); p.R(4, 3 + b, 8, 2, '#f0f0f0');
    return;
  }
  if (hat === 'fez') {
    p.R(5, 1 + b, 6, 3, L.cap); p.R(5, 1 + b, 6, 1, L.capLight); p.R(4, 4 + b, 8, 1, L.hair);
    if (dir !== 'left') p.R(10, 2 + b, 1, 3, '#1a1a1a'); else p.R(5, 2 + b, 1, 3, '#1a1a1a');
    return;
  }
  if (hat === 'beanie') {
    p.R(4, 1 + b, 8, 4, L.cap); p.R(4, 4 + b, 8, 1, L.capDark); p.R(7, 0 + b, 2, 1, L.capLight);
    return;
  }
  if (hat === 'helmet') {
    p.R(4, 1 + b, 8, 3, L.cap); p.R(3, 3 + b, 10, 2, L.cap); p.R(6, 1 + b, 1, 3, L.capLight); p.R(9, 1 + b, 1, 3, L.capLight);
    return;
  }
  if (hat === 'beret') {
    p.R(4, 4 + b, 8, 1, L.hair);
    p.R(4, 1 + b, 8, 3, L.cap); p.R(3, 2 + b, 10, 2, L.cap);
    p.R(5, 1 + b, 3, 1, L.capLight); p.R(3, 3 + b, 10, 1, L.capDark); p.P(8, 0 + b, L.capDark);
    return;
  }
  if (hat === 'bucket') {
    p.R(5, 1 + b, 6, 3, L.cap); p.R(3, 4 + b, 10, 1, L.capDark); p.R(5, 1 + b, 6, 1, L.capLight);
    return;
  }
  // cap / captain
  if (dir === 'down') {
    p.R(4, 1 + b, 8, 3, L.cap); p.R(5, 1 + b, 3, 1, L.capLight);
    if (L.badge) p.R(7, 2 + b, 2, 1, L.badge);
    p.R(3, 4 + b, 10, 1, L.capDark);
  } else if (dir === 'up') {
    p.R(4, 1 + b, 8, 4, L.cap); p.R(6, 4 + b, 4, 1, L.capDark);
  } else {
    p.R(5, 1 + b, 7, 3, L.cap); p.R(6, 1 + b, 3, 1, L.capLight);
    p.R(2, 4 + b, 5, 1, L.capDark); p.R(7, 4 + b, 5, 1, L.cap);
    if (L.badge) p.P(6, 2 + b, L.badge);
  }
}

// Outfit details layered over the base body (all optional per LOOK)
function drawAccessories(p, L, dir, b) {
  const side = dir === 'left';
  if (L.stripes) {
    for (const y of [10, 12]) {
      if (side) p.R(5, y + b, 6, 1, L.stripes);
      else { p.R(4, y + b, 8, 1, L.stripes); p.R(2, y + b, 2, 1, L.stripes); p.R(12, y + b, 2, 1, L.stripes); }
    }
  }
  if (L.apron) {
    if (dir === 'down') { p.R(5, 10 + b, 6, 5, L.apron); p.P(5, 9 + b, L.apron); p.P(10, 9 + b, L.apron); }
    else if (dir === 'up') p.R(4, 13 + b, 8, 1, L.apron);
    else p.R(4, 10 + b, 2, 5, L.apron);
  }
  if (L.scarf) {
    const hi = L.scarfLight || L.scarf;
    if (dir === 'down') { p.R(4, 9 + b, 8, 1, L.scarf); p.R(9, 10 + b, 2, 3, L.scarf); p.P(9, 12 + b, hi); }
    else if (dir === 'up') { p.R(4, 9 + b, 8, 1, L.scarf); p.R(5, 10 + b, 2, 2, L.scarf); }
    else { p.R(5, 9 + b, 6, 1, L.scarf); p.R(4, 10 + b, 2, 3, L.scarf); p.P(4, 12 + b, hi); }
  }
  if (L.glasses) {
    const lens = '#cfe6f8';
    if (dir === 'down') {
      p.R(5, 6 + b, 2, 2, lens); p.R(9, 6 + b, 2, 2, lens); p.R(7, 6 + b, 2, 1, L.glasses);
      p.P(6, 7 + b, '#1a1a24'); p.P(9, 7 + b, '#1a1a24');
      p.P(4, 6 + b, L.glasses); p.P(11, 6 + b, L.glasses);
    } else if (side) {
      p.R(4, 6 + b, 2, 2, lens); p.P(5, 7 + b, '#1a1a24'); p.R(6, 6 + b, 3, 1, L.glasses);
    }
  }
  if (L.goggles) {
    const strap = L.gogglesStrap || '#1a2a3a';
    if (dir === 'down') { p.R(4, 3 + b, 8, 1, strap); p.R(5, 2 + b, 2, 2, L.goggles); p.R(9, 2 + b, 2, 2, L.goggles); p.P(5, 2 + b, '#ffffff'); p.P(9, 2 + b, '#ffffff'); }
    else if (dir === 'up') p.R(4, 3 + b, 8, 1, strap);
    else { p.R(4, 2 + b, 3, 2, L.goggles); p.P(4, 2 + b, '#ffffff'); p.R(7, 3 + b, 5, 1, strap); }
  }
  if (L.stethoscope) {
    const tube = L.stethoscope, bell = L.stethoscopeBell || '#c8ccd4';
    if (dir === 'down') {
      // draped around the neck, both ends hanging over the scrubs
      p.P(5, 9 + b, tube); p.P(10, 9 + b, tube);
      p.R(6, 10 + b, 1, 2, tube); p.R(9, 10 + b, 1, 2, tube);
      p.P(7, 12 + b, tube); p.R(8, 12 + b, 2, 2, bell); p.P(8, 12 + b, '#ffffff');
    } else if (dir === 'up') {
      p.R(5, 9 + b, 6, 1, tube);
    } else {
      p.R(5, 9 + b, 3, 1, tube); p.R(5, 10 + b, 1, 2, tube); p.R(5, 12 + b, 2, 1, bell);
    }
  }
}

// Orthopaedic walking boot on Youssef's right leg: a chunky blue-grey shell
// with light velcro straps and a dark rocker sole, replacing the shoe.
// Down view: his right leg is on the viewer's left; up view: viewer's right.
function drawBoot(p, L, dir, frame) {
  const shell = L.bootColor || '#5c7a9e', light = L.bootLight || '#8aa8cc', sole = L.bootSole || '#34445a';
  const chunk = (x, bottom, toe = 0) => {
    const top = 15, h = bottom - top + 1;
    p.R(x, top, 5, h, shell);
    p.R(x, top, 5, 1, light);                    // top strap
    if (h >= 3) p.R(x, bottom - 1, 5, 1, light); // ankle strap
    p.R(x + 1, top, 1, h, light);                // shin highlight
    p.R(x - (toe < 0 ? 1 : 0), bottom, 5 + Math.abs(toe), 1, sole);
  };
  if (dir === 'down' || dir === 'up') {
    // Same foot rows as the shoes in drawCharacter
    const lLong = frame === 1, rLong = frame === 2;
    if (dir === 'down') chunk(3, lLong ? 18 : rLong ? 16 : 17);
    else chunk(8, rLong ? 18 : lLong ? 16 : 17);
  } else if (frame === 0) {
    chunk(5, 17, -1);
  } else if (frame === 1) {
    chunk(3, 17, -1);  // booted leg striding forward
  } else {
    chunk(8, 17, -1);  // …then trailing behind
  }
}

function drawCharacter(p, L, dir, frame) {
  const b = frame ? -1 : 0;
  const side = dir === 'left' || dir === 'right';
  if (dir === 'down') {
    // face
    p.R(4, 5 + b, 8, 4, L.skin); p.R(4, 8 + b, 8, 1, L.skinDark);
    p.R(3, 5 + b, 1, 3, L.hair); p.R(12, 5 + b, 1, 3, L.hair);
    p.R(6, 6 + b, 1, 2, '#1a1a24'); p.R(9, 6 + b, 1, 2, '#1a1a24');
    // torso
    p.R(4, 9 + b, 8, 5, L.vest); p.R(6, 9 + b, 4, 5, L.shirt); p.R(7, 9 + b, 2, 1, L.skinDark);
    p.P(5, 11 + b, L.vestDark); p.P(10, 11 + b, L.vestDark);
    // arms
    const swing = frame === 1 ? 1 : frame === 2 ? -1 : 0;
    p.R(2, 9 + b, 2, 4 + swing, L.vest); p.R(2, 13 + b + swing, 2, 1, L.skin);
    p.R(12, 9 + b, 2, 4 - swing, L.vest); p.R(12, 13 + b - swing, 2, 1, L.skin);
    p.R(4, 14 + b, 8, 1, L.belt);
    if (L.pack) { p.R(3, 9 + b, 1, 5, L.pack); p.R(12, 9 + b, 1, 5, L.pack); }
  } else if (dir === 'up') {
    p.R(4, 5 + b, 8, 4, L.hair); p.P(3, 6 + b, L.skin); p.P(12, 6 + b, L.skin);
    p.R(4, 9 + b, 8, 5, L.vest); p.R(7, 9 + b, 2, 5, L.vestDark); p.R(6, 9 + b, 4, 1, L.shirt);
    if (L.pack) { p.R(5, 9 + b, 6, 5, L.pack); p.R(6, 10 + b, 4, 1, '#8a4a1a'); }
    const swing = frame === 1 ? -1 : frame === 2 ? 1 : 0;
    p.R(2, 9 + b, 2, 4 + swing, L.vest); p.R(2, 13 + b + swing, 2, 1, L.skin);
    p.R(12, 9 + b, 2, 4 - swing, L.vest); p.R(12, 13 + b - swing, 2, 1, L.skin);
    p.R(4, 14 + b, 8, 1, L.belt);
  } else {
    // left-facing profile (right is mirrored later)
    p.R(4, 5 + b, 7, 4, L.skin); p.R(4, 8 + b, 6, 1, L.skinDark);
    p.R(9, 4 + b, 3, 4, L.hair); p.P(9, 6 + b, L.skinDark);
    p.R(5, 6 + b, 1, 2, '#1a1a24');
    p.R(5, 9 + b, 6, 5, L.vest); p.R(5, 9 + b, 2, 5, L.shirt);
    if (L.pack) p.R(10, 9 + b, 2, 5, L.pack);
    const ax = frame === 1 ? 5 : frame === 2 ? 9 : 7;
    p.R(ax, 9 + b, 2, 4, L.vestDark); p.R(ax, 13 + b, 2, 1, L.skin);
    p.R(5, 14 + b, 6, 1, L.belt);
  }
  // legs + shoes
  if (dir === 'down' || dir === 'up') {
    const lLong = frame === 1, rLong = frame === 2;
    p.R(4, 15 + b, 3, 2 - b + (lLong ? 1 : 0) - (rLong ? 1 : 0), L.pants);
    p.R(9, 15 + b, 3, 2 - b + (rLong ? 1 : 0) - (lLong ? 1 : 0), L.pants);
    p.R(4, lLong ? 18 : rLong ? 16 : 17, 3, 1, L.shoe);
    p.R(9, rLong ? 18 : lLong ? 16 : 17, 3, 1, L.shoe);
  } else if (frame === 0) {
    p.R(6, 15 + b, 4, 2 - b, L.pants); p.R(5, 17, 5, 1, L.shoe);
  } else {
    p.R(4, 15 + b, 3, 2 - b, L.pants); p.R(3, 17, 4, 1, L.shoe);
    p.R(9, 15 + b, 3, 2 - b, L.pants); p.R(9, 17, 4, 1, L.shoe);
  }
  if (L.boot) drawBoot(p, L, dir, frame);
  drawHat(p, L, dir, b);
  if (side && L.hat === 'long') p.R(9, 3 + b, 3, 7, L.hair);
  drawAccessories(p, L, dir, b);
}

export function makeCharacterSheet(lookKey) {
  const L = LOOKS[lookKey] || LOOKS.youssef;
  const [sheet, sctx] = makeCanvas(CHAR_W * 3, CHAR_H * 4);
  DIRS.forEach((dir, row) => {
    for (let f = 0; f < 3; f++) {
      const [fc, fctx] = makeCanvas(CHAR_W, CHAR_H);
      const drawDir = dir === 'right' ? 'left' : dir;
      drawCharacter(painter(fctx), L, drawDir, f);
      outline(fc, [22, 22, 32]);
      if (dir === 'right') {
        sctx.save();
        sctx.translate(f * CHAR_W + CHAR_W, row * CHAR_H);
        sctx.scale(-1, 1);
        sctx.drawImage(fc, 0, 0);
        sctx.restore();
      } else {
        sctx.drawImage(fc, f * CHAR_W, row * CHAR_H);
      }
    }
  });
  return sheet;
}

// Small pixel plane used by the Fly transition
export function makePlane() {
  return sprite(24, 16, (p) => {
    p.R(2, 7, 20, 3, '#f4f6fa'); p.R(19, 6, 4, 4, '#f4f6fa'); p.R(20, 7, 2, 1, '#2a4a8a');
    p.R(9, 2, 5, 5, '#d8dce6'); p.R(9, 10, 5, 5, '#d8dce6');
    p.R(1, 4, 3, 4, '#e84848'); p.R(4, 8, 14, 1, '#2f62b8');
  });
}

/**
 * RIVAL FATE, the Summer '26 Guardian: a 32×32 battle sprite for the duel
 * screen. A hooded shadow in a tattered cloak, glowing eyes, a crimson-gold
 * scarf whipping in the wind, ringed by lightning and torn calendar pages.
 * frame 0/1 flickers the aura (the duel screen can alternate them).
 */
export function makeRivalSprite(frame = 0) {
  return sprite(32, 32, (p) => {
    const cloak = '#2a2236', cloakLight = '#43385a', cloakDark = '#18121f', void_ = '#0c0812';
    const crimson = '#c8283c', crimsonDark = '#8c1828', gold = '#f2c23e', goldLight = '#ffe48a';
    const f = frame ? 1 : 0;

    // ── Aura: jagged lightning either side ──
    const bolt = (pts, c) => { for (let i = 0; i + 1 < pts.length; i++) line(p, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], c); };
    bolt(f ? [[3, 4], [6, 9], [3, 12], [6, 17]] : [[4, 5], [2, 10], [5, 13], [2, 18]], gold);
    bolt(f ? [[28, 6], [25, 11], [29, 14], [26, 19]] : [[27, 4], [29, 9], [26, 13], [29, 17]], gold);
    bolt(f ? [[1, 20], [3, 24], [1, 27]] : [[2, 21], [0, 24], [2, 28]], crimson);
    bolt(f ? [[30, 21], [28, 25], [30, 28]] : [[29, 22], [31, 25], [29, 29]], crimson);

    // ── Aura: torn calendar shards (Summer '26 pages) ──
    const page = (x, y) => {
      p.R(x, y, 4, 4, '#f4f0e8'); p.R(x, y, 4, 1, crimson);
      p.P(x + 1, y + 2, '#5a5a68'); p.P(x + 3, y + 3, '#5a5a68');
    };
    page(f ? 6 : 7, f ? 1 : 2);
    page(f ? 22 : 21, f ? 2 : 1);
    page(f ? 25 : 26, 26 - f);

    // ── Cloak: widening, tattered hem ──
    for (let y = 11; y <= 30; y++) {
      const half = Math.min(11, 4 + Math.floor((y - 11) * 0.42));
      p.R(16 - half, y, half * 2, 1, cloak);
      p.R(16 - half, y, 2, 1, cloakLight);          // rim light, left
      p.R(16 + half - 2, y, 2, 1, cloakDark);       // shadow, right
    }
    for (let x = 6; x < 26; x += 3) p.R(x + ((x >> 1) & 1), 30, 1, 1 + ((x + f) % 2), cloakDark); // tatters
    p.R(15, 16, 2, 13, cloakDark);                   // centre fold

    // ── Hood with a void for a face ──
    p.R(10, 4, 12, 9, cloak); p.R(11, 3, 10, 1, cloak); p.R(12, 2, 8, 1, cloak);
    p.R(10, 4, 2, 8, cloakLight); p.R(12, 2, 3, 2, cloakLight);
    p.R(12, 6, 8, 6, void_); p.R(13, 5, 6, 1, void_);
    // glowing eyes: crimson halo, gold core
    p.R(13, 8, 3, 2, crimsonDark); p.R(17, 8, 3, 2, crimsonDark);
    p.R(13, 8, 2, 1, crimson); p.R(17, 8, 2, 1, crimson);
    p.P(14, 8, f ? goldLight : gold); p.P(18, 8, f ? goldLight : gold);

    // ── Crimson-gold scarf, one tail whipping right ──
    p.R(9, 12, 14, 3, crimson); p.R(9, 13, 14, 1, gold); p.R(9, 12, 14, 1, '#e04a5a');
    p.R(15, 15, 3, 5, crimson); p.R(16, 15, 1, 5, gold); p.P(15, 19, crimsonDark);
    const tail = f ? [[22, 12, 4], [25, 11, 3], [27, 10, 3]] : [[22, 13, 4], [25, 13, 3], [27, 14, 3]];
    for (const [x, y, w] of tail) { p.R(x, y, w, 2, crimson); p.R(x, y + 1, w, 1, gold); }
    p.P(29 + f, f ? 10 : 15, goldLight);             // frayed tip
    p.R(12, 13, 2, 2, gold); p.P(12, 13, goldLight); // clasp
  }, [10, 6, 16]);
}

// ═══ DUEL TRAINER BATTLE SPRITES ═══
// 32×32, two frames each (the duel screen alternates them for an idle
// shimmer). Every trainer gets its own silhouette — a surfer with a
// longboard, a flared storm-coat, a cloaked climber against a cliff, a
// hooded desert wanderer with a staff, a varsity skyline sprinter and a
// racer crouched on a bike — so they read at a glance.

// Midpoint ring (used for bike wheels / rope coils)
function ring(p, cx, cy, r, c) {
  let x = r, y = 0, err = 1 - r;
  while (x >= y) {
    for (const [dx, dy] of [[x, y], [y, x], [-y, x], [-x, y], [-x, -y], [-y, -x], [y, -x], [x, -y]]) p.P(cx + dx, cy + dy, c);
    y++;
    if (err < 0) err += 2 * y + 1;
    else { x--; err += 2 * (y - x) + 1; }
  }
}

// Shared front-facing head: face block, two eyes, optional mouth
function duelHead(p, x, y, skin, skinDark, eye = '#1a1a24') {
  p.R(x, y, 8, 6, skin); p.R(x, y + 5, 8, 1, skinDark);
  p.R(x + 2, y + 2, 1, 2, eye); p.R(x + 5, y + 2, 1, 2, eye);
}

const DUELIST_DRAW = {
  // TIDE WARDEN — seafoam-crested surfer, longboard upright, a wave curling behind
  tide_warden(p, f) {
    const teal = '#0f6a6e', tealD = '#0a4a4e', tealL = '#16888c', foam = '#e8fffa', sea = '#2a9ad0', seaD = '#1a6aa8';
    const skin = '#c88a5c', skinD = '#a06a40', crest = '#a8f4e0', crestD = '#5cc8b0';
    // the wave: a tall blue curl on the left, lip pitching over
    for (let y = 8; y <= 31; y++) {
      const w = Math.min(9, 3 + Math.floor((y - 8) * 0.45));
      p.R(0, y, w, 1, y % 3 === f ? seaD : sea);
    }
    const lip = f ? [[3, 5], [5, 4], [7, 4], [9, 5], [10, 7]] : [[2, 6], [4, 5], [6, 5], [8, 6], [9, 8]];
    for (const [x, y] of lip) p.R(x, y, 2, 2, foam);
    p.R(0, 7, 3, 2, foam);
    for (const [x, y] of f ? [[11, 3], [13, 6], [2, 2]] : [[12, 4], [10, 2], [4, 3]]) p.P(x, y, foam); // spray
    // longboard standing in the sand
    p.R(24, 4, 4, 25, '#f4e0a0'); p.R(25, 3, 2, 1, '#f4e0a0'); p.R(25, 29, 2, 1, '#f4e0a0');
    p.R(25, 4, 1, 25, '#c83c3c'); p.R(27, 5, 1, 23, '#d8c080');
    // legs (bare feet) + wetsuit
    p.R(12, 24, 3, 6, tealD); p.R(17, 24, 3, 6, tealD);
    p.R(12, 30, 3, 1, skin); p.R(17, 30, 3, 1, skin);
    p.R(11, 14, 10, 10, teal); p.R(15, 14, 2, 10, tealL); p.R(11, 22, 10, 2, tealD);
    p.R(12, 18, 8, 1, crest);                         // seafoam chest stripe
    // arms: left on hip, right gripping the board
    p.R(8, 14, 3, 6, teal); p.R(8, 20, 3, 2, skin);
    p.R(21, 14, 3, 4, teal); p.R(22, 12, 2, 3, skin);
    // head, goggles pushed up, seafoam crest
    duelHead(p, 12, 7, skin, skinD);
    p.R(12, 7, 8, 1, '#0a2a30'); p.R(13, 6, 2, 2, '#7ae8f0'); p.R(17, 6, 2, 2, '#7ae8f0'); p.P(13, 6, '#ffffff'); p.P(17, 6, '#ffffff');
    p.R(13, 2, 6, 4, crest); p.R(14, 1, 4, 1, crest); p.R(15, 0, 2, 1, crestD);
    p.R(13, 4, 6, 1, crestD); p.P(12, 3, crest); p.P(19, 3 - f, crest);
  },

  // GALE CAPTAIN — flared navy storm-coat, gold trim, red scarf, driving rain
  gale_captain(p, f) {
    const navy = '#1c2a4a', navyL = '#2e4270', navyD = '#101a30', gold = '#f2c23e', goldL = '#ffe48a';
    const red = '#d02c3c', redL = '#f05a64', skin = '#f0c8a0', skinD = '#c89c74';
    // rain & wind streaks
    for (let k = 0; k < 12; k++) {
      const x = (k * 7 + f * 2) % 30, y = (k * 11 + f * 3) % 27;
      line(p, x + 2, y, x, y + 3, '#8ab4d8');
    }
    // storm-coat flaring to the hem
    for (let y = 12; y <= 30; y++) {
      const half = Math.min(11, 5 + Math.floor((y - 12) * 0.36) + (y > 26 ? f : 0));
      p.R(16 - half, y, half * 2, 1, navy);
      p.R(16 - half, y, 1, 1, gold); p.R(16 + half - 1, y, 1, 1, gold);   // gold piping
      p.R(16 + half - 3, y, 2, 1, navyD);
    }
    p.R(15, 13, 2, 17, navyL); for (let y = 15; y <= 27; y += 4) { p.P(13, y, gold); p.P(18, y, gold); } // buttons
    p.R(5, 30, 22, 1, gold);                                                  // hem trim
    // epaulettes + arms; brass spyglass in the left hand
    p.R(8, 12, 4, 2, gold); p.R(20, 12, 4, 2, gold); p.R(8, 12, 4, 1, goldL);
    p.R(7, 14, 3, 7, navy); p.R(22, 14, 3, 7, navy);
    p.R(2, 19, 7, 2, '#c8942a'); p.R(2, 19, 1, 2, goldL); p.R(7, 21, 2, 1, skin);
    p.R(22, 21, 3, 1, skin);
    // head, ginger hair, captain hat
    duelHead(p, 12, 6, skin, skinD);
    p.R(11, 7, 1, 5, '#c86a3a'); p.R(20, 7, 1, 5, '#c86a3a');
    p.R(10, 1, 12, 4, '#f4f6fa'); p.R(10, 4, 12, 1, navy); p.R(15, 2, 2, 2, gold); p.P(15, 2, goldL);
    p.R(11, 5, 10, 1, '#141414');
    // red scarf, tail whipping in the gale
    p.R(11, 11, 10, 2, red); p.R(11, 11, 10, 1, redL);
    const tail = f ? [[21, 10, 3], [24, 9, 3], [27, 8, 2]] : [[21, 11, 3], [24, 12, 3], [27, 13, 2]];
    for (const [x, y, w] of tail) { p.R(x, y, w, 2, red); p.R(x, y, w, 1, redL); }
  },

  // GORGE GUARDIAN — gold-visored helmet, terracotta cloak, harness, rope, cliff
  gorge_guardian(p, f) {
    const terra = '#c0603a', terraL = '#d8804e', terraD = '#8a3e22', gold = '#d8a03a', goldL = '#ffe08a';
    const strap = '#3a3a44', rope = '#e8d8a8', ropeD = '#b8a470', skin = '#d8a070', skinD = '#b07a4e';
    // layered canyon wall on the right with falling pebbles
    for (let y = 0; y < 32; y++) {
      const w = 4 + ((y >> 2) % 3);
      p.R(32 - w, y, w, 1, (y >> 2) % 2 ? '#b8683e' : '#9a5232');
    }
    for (const [x, y] of f ? [[24, 6], [26, 14], [23, 22]] : [[24, 3], [26, 11], [23, 19]]) p.R(x, y, 1, 2, '#6a3a20');
    // flowing cloak
    for (let y = 11; y <= 30; y++) {
      const half = Math.min(10, 5 + Math.floor((y - 11) * 0.3));
      p.R(15 - half, y, half * 2, 1, terra);
      p.R(15 - half, y, 2, 1, terraL); p.R(15 + half - 2, y, 2, 1, terraD);
    }
    for (let x = 6; x < 24; x += 4) p.R(x + f, 30, 2, 1, terraD); // ragged hem
    // harness straps crossing the chest, gold carabiners
    line(p, 10, 12, 19, 22, strap); line(p, 20, 12, 11, 22, strap);
    p.R(10, 22, 11, 2, strap); p.R(14, 22, 2, 2, gold); p.P(14, 22, goldL);
    p.R(8, 24, 2, 3, gold); p.R(20, 24, 2, 3, gold);
    // rope coil over the shoulder, trailing end swinging
    ring(p, 7, 15, 3, rope); ring(p, 7, 15, 2, ropeD);
    line(p, 7, 18, 5 + f * 2, 28, rope);
    // head + helmet with a reflective gold visor
    duelHead(p, 11, 5, skin, skinD);
    p.R(10, 1, 10, 4, gold); p.R(11, 0, 8, 1, gold); p.R(12, 1, 3, 1, goldL);
    p.R(10, 6, 10, 2, '#f2c23e'); p.R(11, 6, 3, 1, goldL); p.P(17 + f, 6, '#ffffff');
    p.R(10, 4, 10, 1, '#a8741c');
  },

  // ATLAS MIRAGE — hooded indigo robe, saffron trim, crimson sash, crescent staff
  atlas_mirage(p, f) {
    const indigo = '#3a2a8a', indigoL = '#5442b0', indigoD = '#26196a', saffron = '#f4b42a', saffronL = '#ffd870';
    const crimson = '#c8283c', crimsonL = '#e85060', skin = '#b8805a';
    // mirage double, faint and offset (kept under the outline threshold)
    const gx = f ? 3 : -3;
    for (let y = 4; y <= 30; y++) {
      const half = Math.min(10, 3 + Math.floor((y - 4) * 0.32));
      p.R(15 - half + gx, y, half * 2, 1, 'rgba(244,180,42,0.14)');
    }
    // heat shimmer
    for (let k = 0; k < 4; k++) {
      const y = 24 + k * 2, off = (k + f) % 2;
      for (let x = 1 + off; x < 31; x += 4) p.R(x, y, 2, 1, 'rgba(255,216,112,0.12)');
    }
    // the robe
    for (let y = 10; y <= 30; y++) {
      const half = Math.min(10, 5 + Math.floor((y - 10) * 0.28));
      p.R(15 - half, y, half * 2, 1, indigo);
      p.R(15 - half, y, 1, 1, saffron); p.R(15 + half - 1, y, 1, 1, saffron);
      p.R(15 + half - 3, y, 2, 1, indigoD);
    }
    for (let x = 6; x < 25; x += 3) { p.P(x, 29, saffron); p.P(x + 1, 30, saffronL); } // zellige hem
    p.R(14, 14, 2, 15, indigoL);
    // crimson sash shoulder → hip, tail fluttering
    for (let i = 0; i < 10; i++) p.R(9 + i, 12 + i, 2, 2, crimson);
    p.R(9, 12, 2, 1, crimsonL);
    p.R(19, 22, 2, 4 + f, crimson); p.R(21, 23 + f, 2, 3, crimsonL);
    // hood with saffron rim, veiled face, gleaming eyes
    p.R(10, 2, 10, 9, indigo); p.R(11, 1, 8, 1, indigo); p.R(10, 2, 2, 8, indigoL);
    p.R(12, 4, 6, 6, '#1a1230');
    p.R(12, 5, 6, 2, skin); p.P(13, 5, f ? saffronL : '#1a1410'); p.P(16, 5, f ? saffronL : '#1a1410');
    p.R(12, 7, 6, 3, saffron); p.R(12, 7, 6, 1, saffronL);
    p.R(10, 10, 10, 1, saffron);
    // staff with a golden crescent
    p.R(25, 5, 1, 26, '#6a4a2a'); p.R(26, 6, 1, 24, '#8a6a3a');
    p.R(24, 0, 2, 1, saffron); p.P(23, 1, saffron); p.R(22, 2, 1, 2, saffron); p.P(23, 4, saffron); p.R(24, 5, 2, 1, saffron);
    p.P(26, 0, saffronL); p.P(26, 5, saffronL); p.P(25, 2 + f, saffronL);   // crescent + twinkling star
    p.R(21, 15, 4, 2, indigo); p.R(24, 15, 2, 2, skin);
  },

  // TOWER ACE — varsity jacket, sport visor, CN Tower behind, speed lines
  tower_ace(p, f) {
    const crim = '#c8283c', crimL = '#e85060', crimD = '#8c1828', char = '#2a2a34', charL = '#44444f';
    const skin = '#a87048', skinD = '#85552f', tower = '#5a6072', towerL = '#7a8296';
    // CN Tower silhouette
    p.R(4, 0, 1, 4, towerL); p.R(3, 4, 3, 26, tower); p.R(4, 4, 1, 26, towerL);
    p.R(1, 9, 7, 3, tower); p.R(1, 9, 7, 1, towerL); p.R(2, 12, 5, 1, '#f2c23e');
    // speed lines streaming right
    for (const [y, w] of [[8, 5], [13, 7], [19, 4], [25, 6]]) p.R(25 + ((y + f * 3) % 4), y, w - 1, 1, '#d8dce6');
    // legs in an athletic stance
    p.R(11, 23, 3, 7, char); p.R(18, 23, 3, 7, char); p.R(10, 30, 5, 1, '#f4f4f4'); p.R(17, 30, 5, 1, '#f4f4f4');
    // varsity jacket: crimson body, charcoal sleeves, striped cuffs & hem
    p.R(10, 12, 12, 11, crim); p.R(15, 12, 2, 11, crimD); p.R(10, 21, 12, 2, char); p.R(10, 22, 12, 1, '#f4f4f4');
    p.R(11, 14, 3, 4, '#f4f4f4'); p.R(12, 15, 1, 2, crim);            // chest letter patch
    p.R(6, 12, 4, 7, char); p.R(6, 12, 4, 1, charL); p.R(6, 18, 4, 1, '#f4f4f4');
    p.R(22, 13, 4, 5, char); p.R(22, 13, 4, 1, charL);
    p.R(6, 19, 4, 2, skin);                                            // left fist down
    p.R(25 - f, 12, 3, 3, skin);                                       // right fist forward
    // head, crimson cap + charcoal visor with a glint
    duelHead(p, 12, 5, skin, skinD);
    p.R(11, 1, 10, 4, crim); p.R(12, 1, 4, 1, crimL); p.R(15, 2, 2, 1, '#ffffff');
    p.R(10, 4, 12, 1, char);
    p.R(12, 7, 8, 2, '#1e1e26'); p.P(13 + f * 4, 7, '#9ad6f0');       // sport shades
  },

  // CANAL RACER — crouched on a bike, aero helmet, orange jersey, spinning wheels
  canal_racer(p, f) {
    const orange = '#f07818', orangeL = '#ffa050', orangeD = '#c05a10', blue = '#1e3a8a', black = '#1a1a24';
    const skin = '#f0c8a0', tyre = '#2a2a34', rim = '#c8ccd4';
    // motion lines trailing behind (right)
    for (const [y, w] of [[10, 5], [15, 6], [20, 4]]) p.R(27 - ((y + f * 2) % 3), y, w - 2, 1, '#d8dce6');
    // wheels with rotating spokes
    for (const cx of [8, 24]) {
      ring(p, cx, 25, 5, tyre); ring(p, cx, 25, 4, rim);
      const a = f ? [[1, 3], [-3, 1]] : [[3, 1], [-1, 3]];
      for (const [dx, dy] of a) { line(p, cx - dx, 25 - dy, cx + dx, 25 + dy, '#8a8e9a'); }
      p.P(cx, 25, '#f4f4f4');
    }
    // frame (Dutch-blue), bars, saddle
    line(p, 8, 25, 14, 18, blue); line(p, 14, 18, 22, 18, blue); line(p, 22, 18, 24, 25, blue);
    line(p, 14, 18, 16, 25, blue); line(p, 16, 25, 24, 25, blue);
    p.R(6, 15, 3, 1, black); line(p, 8, 16, 8, 24, blue);               // handlebars + fork
    p.R(21, 16, 4, 1, black);                                          // saddle
    // rider: crouched torso stretched toward the bars
    p.R(10, 11, 13, 5, orange); p.R(10, 11, 13, 1, orangeL); p.R(10, 15, 13, 1, orangeD);
    p.R(12, 13, 9, 1, blue);                                           // jersey stripe
    p.R(7, 13, 4, 2, orange); p.R(6, 14, 2, 2, skin);                  // arm → bars
    // legs pedalling (alternating)
    p.R(18 + f, 16, 3, 4, black); p.R(15 - f, 16, 3, 5, black);
    p.R(17 + f * 2, 21, 3, 1, '#f4f4f4'); p.R(14 - f, 21, 3, 1, '#f4f4f4');
    // head forward, teardrop aero helmet with its tail streaming back
    p.R(5, 8, 6, 5, skin); p.P(6, 10, black);
    p.R(5, 9, 5, 1, black);                                            // shades
    p.R(5, 5, 8, 3, orange); p.R(6, 4, 6, 1, orange); p.R(12, 6, 5, 2, orange); p.R(16, 7, 3, 1, orangeD);
    p.R(6, 5, 6, 1, '#ffffff'); p.R(12, 6, 4, 1, orangeL);
  },
};

/**
 * Battle sprite for any overworld look (route travellers): the walking
 * sheet's front frame at 2×, cropped to a 32×32 waist-up portrait.
 * frame 1 is the mid-step frame for the two-frame idle.
 */
export function makeTrainerBattleSprite(look, frame = 0) {
  const sheetCanvas = makeCharacterSheet(look);
  const [c, ctx] = makeCanvas(32, 32);
  ctx.imageSmoothingEnabled = false;
  const row = DIRS.indexOf('down');
  ctx.drawImage(sheetCanvas, (frame ? 1 : 0) * CHAR_W, row * CHAR_H, CHAR_W, CHAR_H, 0, 0, CHAR_W * 2, CHAR_H * 2);
  return c;
}

/**
 * Battle sprite for one of the 6 duel trainers (32×32, frame 0 / 1).
 * Falls back to RIVAL FATE for 'rival_fate' or any unknown id.
 */
export function makeDuelistSprite(id, frame = 0) {
  const draw = DUELIST_DRAW[id];
  if (!draw) return makeRivalSprite(frame);
  const f = frame ? 1 : 0;
  return sprite(32, 32, (p) => draw(p, f), [14, 12, 22]);
}
