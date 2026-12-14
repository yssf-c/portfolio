// ═══════════════════════════════════════════════
// SPRITES — Procedural 16×16 pixel art.
// Everything is painted once into offscreen
// canvases (tiles, objects, buildings, characters)
// and blitted with smoothing off.
// ═══════════════════════════════════════════════

import { setLooks } from './art/people.js';
import { G, O, TILE } from './tiles.js';
import { tileHash } from './world.js';
// HD facade: every public factory below first asks the art registries
// (js/game/art/core.js, filled by the art modules); without registered art
// it returns the legacy pixel canvas exactly as before.
import { artDuelist, artVehicle, artLook, bake, bakeSheet, declareUniverse } from './art/core.js';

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
  seabed: ['#946048', '#b07a5c', '#74463a', '#5a3a30'],
  cave: ['#4e4944', '#5a544e', '#34302c', '#6e675e'],
  asphalt: ['#5a5c64', '#4c4e56', '#6a6c74', '#3e4048'],
  gravel: ['#b4a88e', '#8e8472', '#d2c8b0', '#a09478', '#7a705e'],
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
    case G.SERVICE: {
      p.R(0, 0, 16, 16, '#34354b');
      p.R(0, 0, 15, 8, '#42465c');
      p.R(0, 10, 16, 4, '#1a1c33');
      p.R(0, 10, 16, 2, '#777f92');
      if (tileHash(seed, 2, 82) > 0.75) {
        p.R(6, 9, 4, 5, '#25273d');
        p.R(7, 9, 2, 4, '#9ba4af');
      }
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
    case G.GLASS: {
      // CN Tower glass floor: Toronto's streets 342 m below, through a steel-framed pane
      p.R(0, 0, 16, 16, '#26304a');
      const sx = 2 + Math.floor(tileHash(seed, 1, 85) * 10), sy = 2 + Math.floor(tileHash(seed, 2, 85) * 10);
      p.R(sx, 0, 2, 16, '#3c465e'); p.R(0, sy, 16, 2, '#3c465e');          // streets
      p.P(sx, (sy + 5) % 16, '#f8f0d8'); p.P(sx + 1, (sy + 11) % 16, '#e84848'); // cars
      p.P((sx + 6) % 16, sy + 1, '#f8d878');
      for (let i = 0; i < 4; i++) {                                         // rooftops
        const bx = Math.floor(tileHash(seed, i, 86) * 13), by = Math.floor(tileHash(seed, i, 87) * 13);
        if (Math.abs(bx - sx) < 3 || Math.abs(by - sy) < 3) continue;
        const bw = 2 + (i & 1), roof = i % 3 ? '#5a6680' : '#74809a';
        p.R(bx, by, bw, 2, roof); p.R(bx, by + 2, bw, 1, '#1c2438');
        if (tileHash(seed, i, 88) > 0.4) p.P(bx + (i & 1), by, '#f8d878');      // lit window
      }
      p.R(0, 0, 16, 16, 'rgba(160,214,250,0.16)');                         // the glass itself
      p.R(3, 3, 1, 1, 'rgba(255,255,255,0.5)'); p.R(4, 2, 1, 1, 'rgba(255,255,255,0.5)');
      p.R(10, 12, 1, 1, 'rgba(255,255,255,0.35)'); p.R(11, 11, 1, 1, 'rgba(255,255,255,0.35)'); p.R(12, 10, 1, 1, 'rgba(255,255,255,0.35)');
      p.R(0, 0, 16, 1, '#c8d0dc'); p.R(0, 0, 1, 16, '#c8d0dc');            // steel frame
      p.R(0, 15, 16, 1, '#7a8496'); p.R(15, 0, 1, 16, '#7a8496');
      p.P(0, 0, '#ffffff');
      break;
    }
    case G.SEABED: {
      // Bay of Fundy floor at low tide: wet red-brown mud, wave ripples, a glint
      // of water in the troughs, the odd tide pool or periwinkle shell
      p.R(0, 0, 16, 16, PAL.seabed[0]);
      const sh = Math.floor(tileHash(seed, 1, 91) * 3);
      for (let r = 0; r < 3; r++) {
        const y0 = 2 + r * 5 + sh;
        for (let x = 0; x < 16; x++) {
          const y = (y0 + ((x >> 2) & 1)) % 16;
          p.P(x, y, PAL.seabed[2]);                         // trough
          p.P(x, (y + 15) % 16, PAL.seabed[1]);             // sunlit crest
          if ((x + r * 3 + seed) % 7 === 0) p.P(x, (y + 1) % 16, 'rgba(190,220,236,0.45)'); // wet glint
        }
      }
      const k = tileHash(seed, 2, 92);
      if (k > 0.82) {                                       // tide pool
        const tx = 3 + Math.floor(tileHash(seed, 3, 92) * 7), ty = 4 + Math.floor(tileHash(seed, 4, 92) * 7);
        p.R(tx, ty, 5, 3, '#4a7a9a'); p.R(tx + 1, ty - 1, 3, 1, '#4a7a9a'); p.R(tx + 1, ty + 3, 3, 1, '#4a7a9a');
        p.R(tx + 1, ty, 2, 1, '#8ac0de'); p.P(tx + 4, ty + 2, '#3a6680');
        p.P(tx + 3, ty + 1, '#e8a0a0');                     // a pink anemone
      } else if (k > 0.66) {                                // periwinkle shell + seaweed scrap
        const sx = 2 + Math.floor(tileHash(seed, 5, 92) * 11), sy = 2 + Math.floor(tileHash(seed, 6, 92) * 11);
        p.R(sx, sy, 2, 2, '#3a3a44'); p.P(sx, sy, '#8a8a98');
        p.R((sx + 6) % 14, (sy + 7) % 14, 3, 1, '#5a6a2a'); p.P((sx + 7) % 14, (sy + 6) % 14, '#5a6a2a');
      }
      break;
    }
    case G.CAVE: {
      // Dark cave floor: cool grey-brown stone slabs, hairline cracks, pebbles
      p.R(0, 0, 16, 16, PAL.cave[0]);
      for (let i = 0; i < 3; i++) {                          // slightly lighter worn slabs
        const x = Math.floor(tileHash(seed, i, 93) * 11), y = Math.floor(tileHash(seed, i, 94) * 12);
        p.R(x, y, 4 + (i & 1) * 2, 3, PAL.cave[1]);
      }
      const cx = 2 + Math.floor(tileHash(seed, 5, 95) * 9), cy = 2 + Math.floor(tileHash(seed, 6, 95) * 9);
      for (let i = 0; i < 5; i++) p.P(cx + i, cy + ((i * 3) >> 2), PAL.cave[2]);   // crack
      p.P(cx + 2, cy - 1, PAL.cave[2]); p.P(cx + 5, cy + 4, PAL.cave[2]);
      for (let i = 0; i < 3; i++) {                          // pebbles with a top highlight
        const x = Math.floor(tileHash(seed, i, 96) * 14) + 1, y = Math.floor(tileHash(seed, i, 97) * 14) + 1;
        p.R(x, y, 2, 1, PAL.cave[3]); p.P(x, y, '#8a847a'); p.P(x + 1, y + 1, PAL.cave[2]);
      }
      break;
    }
    case G.POOL: {
      // A black tide pool in the cave floor: a lip of wet rock round still dark water
      p.R(0, 0, 16, 16, PAL.cave[0]);
      p.R(1, 2, 14, 12, PAL.cave[2]); p.R(2, 1, 12, 14, PAL.cave[2]);
      p.R(2, 3, 12, 10, '#12303c'); p.R(3, 2, 10, 12, '#12303c');
      const r = Math.floor(tileHash(seed, 1, 101) * 6);
      p.R(4 + r, 6, 4, 1, '#2a5a6e'); p.R(9 - r, 10, 3, 1, '#2a5a6e');
      p.P(5 + (frame ? 1 : 0), 4, '#6ab0c8');
      break;
    }
    case G.GORGE: {
      // The drop below the Caminito: dim limestone strata falling away into blue air
      p.R(0, 0, 16, 16, '#2a2a3c');
      const k = Math.floor(tileHash(seed, 1, 102) * 16);
      p.R(0, (k + 3) % 16, 16, 1, '#343448'); p.R(0, (k + 9) % 16, 16, 1, '#232232');
      p.R(k % 13, (k + 6) % 14, 3, 1, '#3c3c54');
      if (tileHash(seed, 2, 102) > 0.85) p.P((k * 7) % 16, (k * 3) % 16, '#5a6a8a'); // a bird far below
      break;
    }
    case G.HARDWOOD: {
      // the Arena's maple court: long pale boards, a varnish sheen
      p.R(0, 0, 16, 16, '#d8a868');
      for (let y = 0; y < 16; y += 4) {
        p.R(0, y + 3, 16, 1, '#c08c4e');
        const off = Math.floor(tileHash(seed, y, 110) * 12);
        p.R(off, y, 1, 3, '#c08c4e'); p.R((off + 5) % 15, y + 1, 3, 1, '#e8bc80');
      }
      if (tileHash(seed, 1, 111) > 0.7) p.R(2, 1, 6, 1, 'rgba(255,255,255,0.25)');
      break;
    }
    case G.PAINT: {
      // the painted key: deep blue over the boards
      p.R(0, 0, 16, 16, '#2a4a9a');
      for (let y = 0; y < 16; y += 4) p.R(0, y + 3, 16, 1, '#22408a');
      p.R((Math.floor(tileHash(seed, 2, 112) * 12)), 1, 4, 1, '#3a5aaa');
      break;
    }
    case G.CONCRETE: {
      // service concrete: grey, stained, a painted guide line now and then
      p.R(0, 0, 16, 16, '#6a6e76');
      speckle(p, 0, 0, ['', '#5a5e66', '#7a7e86'], seed, 8);
      if (tileHash(seed, 3, 113) > 0.92) { p.R(3, 9, 5, 3, '#5a5e66'); p.R(4, 10, 3, 1, '#50545c'); } // a stain
      p.R(0, 15, 16, 1, '#5e626a'); p.R(15, 0, 1, 16, '#5e626a');
      break;
    }
    case G.GRATE: {
      // catwalk grating: a steel lattice, the dark showing through
      p.R(0, 0, 16, 16, '#14161c');
      for (let i = 0; i < 16; i += 4) { p.R(i, 0, 1, 16, '#5a606c'); p.R(0, i, 16, 1, '#5a606c'); }
      p.R(0, 0, 16, 1, '#8a909c'); p.R(0, 0, 1, 16, '#8a909c');
      break;
    }
    case G.VOID: {
      // forty metres of air, the court a warm smear far below
      p.R(0, 0, 16, 16, '#0a0a10');
      const k = tileHash(seed, 1, 114);
      if (k > 0.6) p.R(Math.floor(k * 12), Math.floor(tileHash(seed, 2, 114) * 12), 3, 2, '#3a2a1a');
      if (k > 0.9) p.P(Math.floor(k * 15), 3, '#c8a060');
      break;
    }
    case G.STANDS: {
      // the bowl's concrete steps: a lip every half tile
      p.R(0, 0, 16, 16, '#3a3a46');
      p.R(0, 0, 16, 1, '#5a5a66'); p.R(0, 8, 16, 1, '#5a5a66');
      p.R(0, 7, 16, 1, '#2a2a34'); p.R(0, 15, 16, 1, '#2a2a34');
      if (tileHash(seed, 1, 115) > 0.85) p.R(6, 3, 3, 2, '#f2c23e'); // a dropped ticket stub
      break;
    }
    case G.ICE: {
      // Jungfraujoch glacier ice: pale blue glass, a long diagonal shine, a hairline crack now and then
      p.R(0, 0, 16, 16, '#bfe6f4');
      p.R(0, 15, 16, 1, '#a4d4e8'); p.R(15, 0, 1, 16, '#a4d4e8');
      const k = Math.floor(tileHash(seed, 1, 120) * 8);
      for (let i = 0; i < 5; i++) p.P(2 + k + i, 11 - i, '#f4fcff');
      p.P(3 + k, 12, '#e4f6fc');
      if (tileHash(seed, 2, 120) > 0.7) { p.R(9, 3 + (k % 4), 3, 1, '#9ccbe0'); p.P(12, 4 + (k % 4), '#9ccbe0'); }
      break;
    }
    case G.MARBLE: {
      // White marble slabs: big square joints, a faint grey vein
      p.R(0, 0, 16, 16, '#ece8e0');
      p.R(0, 0, 16, 1, '#f8f6f2'); p.R(0, 15, 16, 1, '#d4cec4'); p.R(15, 0, 1, 16, '#d4cec4'); p.R(7, 0, 1, 16, '#ddd8ce');
      const v = Math.floor(tileHash(seed, 1, 121) * 10);
      p.P(2 + v % 5, 4 + v % 7, '#c8c2b8'); p.P(3 + v % 5, 5 + v % 7, '#c8c2b8'); p.P(4 + v % 5, 5 + v % 7, '#d4cec4');
      if (tileHash(seed, 3, 121) > 0.86) p.R(10, 9, 3, 2, '#e0dbd2');
      break;
    }
    case G.STEPS: {
      // pale stone steps: a bright lip and a shadow every half tile, worn in the middle
      p.R(0, 0, 16, 16, '#d8d0c2');
      for (const y of [0, 8]) { p.R(0, y, 16, 2, '#ece6da'); p.R(0, y + 7, 16, 1, '#b4aa9a'); }
      p.R(5, 3, 6, 3, '#d0c8b8'); p.R(5, 11, 6, 3, '#d0c8b8');
      if (tileHash(seed, 1, 123) > 0.85) p.P(2 + Math.floor(tileHash(seed, 2, 123) * 12), 5, '#a8a090');
      break;
    }
    case G.CLOUDS: {
      // The sea of cloud far below the plateau: soft white billows on blue
      p.R(0, 0, 16, 16, '#dce8f6');
      const k = tileHash(seed, 1, 122);
      p.R(Math.floor(k * 6), 3, 9, 4, '#f4f8fc'); p.R(Math.floor(k * 6) + 2, 2, 5, 1, '#ffffff');
      p.R(Math.floor(k * 9) % 10, 10, 7, 3, '#f8fbfe'); p.R(0, 15, 16, 1, '#c8d8ec');
      if (k > 0.8) p.P(13, 7, '#b8cce4');
      break;
    }
    case G.WHITEWASH: {
      // A whitewashed lane: lime-white cobbles, grey seams, now and then a blue-painted step
      p.R(0, 0, 16, 16, '#f4f0e6');
      for (let y = 0; y < 16; y += 5) {
        const off = Math.floor(tileHash(seed, y, 103) * 6);
        p.R(0, y + 4, 16, 1, '#dcd4c4');
        p.R(off, y, 1, 4, '#e4dccc'); p.R((off + 8) % 16, y + 1, 1, 3, '#e4dccc');
      }
      if (tileHash(seed, 3, 103) > 0.88) { p.R(0, 14, 16, 2, '#3a7ad0'); p.R(0, 14, 16, 1, '#5a9ae8'); }
      else if (tileHash(seed, 4, 103) > 0.9) { p.R(11, 2, 3, 3, '#c8642a'); p.R(11, 1, 3, 1, '#4aa84a'); } // a geranium pot
      break;
    }
    case G.ASPHALT: {
      // Hill road: grey tarmac grit, a dashed yellow centre line running N-S
      p.R(0, 0, 16, 16, PAL.asphalt[0]);
      speckle(p, 0, 0, PAL.asphalt, seed, 9);
      p.R(7, 3, 2, 8, '#e8b830'); p.R(7, 3, 1, 8, '#f6d060');
      if (tileHash(seed, 2, 98) > 0.8) p.R(2 + Math.floor(tileHash(seed, 3, 98) * 3), 12, 3, 1, PAL.asphalt[3]); // patched crack
      break;
    }
    case G.GRAVEL: {
      // Loose shoulder: grey-tan grit heaped with individual stones
      p.R(0, 0, 16, 16, PAL.gravel[0]);
      for (let i = 0; i < 14; i++) {
        const x = Math.floor(tileHash(seed, i, 99) * 15), y = Math.floor(tileHash(seed, i, 100) * 15);
        const c = PAL.gravel[1 + (i % 3)];
        if (i % 3 === 0) { p.R(x, y, 2, 1, c); p.P(x, y + 1, PAL.gravel[4]); p.P(x + 1, y + 1, PAL.gravel[4]); }
        else { p.P(x, y, c); p.P(x, y + 1, PAL.gravel[4]); }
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
  } else if (g === G.HARDWOOD || g === G.PAINT) {
    // court lines: white wherever the court meets the stands or the paint
    const court = (gg) => gg === G.HARDWOOD || gg === G.PAINT;
    const line = '#f4f0e8';
    const edge = (gg) => (g === G.PAINT ? gg === G.HARDWOOD : !court(gg));
    if (edge(world.groundAt(x, y - 1))) p.R(0, 0, 16, 2, line);
    if (edge(world.groundAt(x, y + 1))) p.R(0, 14, 16, 2, line);
    if (edge(world.groundAt(x - 1, y))) p.R(0, 0, 2, 16, line);
    if (edge(world.groundAt(x + 1, y))) p.R(14, 0, 2, 16, line);
    if (world.midcourt && x === world.midcourt) p.R(7, 0, 2, 16, line); // the half-court line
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
  // The same fridge after the Collector: bare door, pale squares where magnets hung, a grey feather
  s[O.FRIDGE_BARE] = sprite(16, 26, (p) => {
    p.R(2, 1, 12, 24, '#eef2f6'); p.R(2, 1, 12, 1, '#ffffff'); p.R(2, 10, 12, 1, '#a8b0bc');
    p.R(12, 4, 1, 4, '#8a929e'); p.R(12, 13, 1, 6, '#8a929e');
    for (let i = 0; i < 6; i++) p.R(4 + (i % 3) * 3, 13 + Math.floor(i / 3) * 4, 2, 2, '#f8fbfd');
    p.R(4, 3, 3, 3, '#f8fbfd'); p.R(8, 4, 2, 2, '#f8fbfd');
    p.R(6, 21, 1, 1, '#7a7e88'); p.R(7, 20, 2, 1, '#9aa0aa'); p.R(9, 19, 1, 1, '#b8bcc4');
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
  // Giant old-growth western red cedar: flared mossy trunk, drooping sprays
  s[O.CEDAR] = sprite(32, 46, (p) => {
    const bark = '#8a4428', barkL = '#ac5e36', barkD = '#5e2c18';
    const moss = '#6a8a34', mossL = '#8aac44';
    const f0 = '#1f4a2a', f1 = '#2b6236', f2 = '#3a7a42', f3 = '#58985a';
    // trunk with a buttressed base
    p.R(11, 26, 10, 18, bark);
    p.R(9, 38, 14, 6, bark); p.R(7, 41, 18, 3, bark); p.R(6, 43, 20, 2, barkD);
    for (let x = 12; x < 21; x += 3) p.R(x, 27, 1, 16, barkD);      // stringy bark fibres
    p.R(13, 27, 1, 15, barkL); p.R(16, 29, 1, 12, barkL); p.R(10, 39, 1, 4, barkL);
    p.R(19, 27, 2, 16, barkD);                                      // shaded side
    // moss creeping up the shady roots and trunk
    p.R(7, 41, 5, 2, moss); p.R(9, 38, 3, 3, moss); p.R(11, 33, 2, 5, moss); p.R(20, 40, 4, 2, moss);
    p.P(8, 41, mossL); p.P(10, 38, mossL); p.P(11, 34, mossL); p.P(21, 40, mossL);
    // layered, drooping foliage: lowest (widest) tier first
    const tiers = [[24, 15, 6], [19, 14, 7], [14, 12, 7], [9, 10, 6], [5, 7, 5], [2, 4, 4]];
    for (const [y, hw, h] of tiers) {
      p.R(16 - hw, y, hw * 2, h - 1, f1);
      p.R(16 - hw - 1, y + h - 3, 2, 3, f1); p.R(16 + hw - 1, y + h - 3, 2, 3, f1); // drooping tips
      p.R(16 - hw + 1, y + h - 2, hw * 2 - 2, 1, f0);                               // underside shade
      p.R(16 - hw + 1, y, hw - 1, 1, f2); p.R(16 - hw + 2, y + 1, Math.max(1, hw - 3), 1, f2);
      p.P(16 - hw + 2, y, f3); p.P(16 + 2, y + 1, f2);
      for (let x = 16 - hw + 2; x < 16 + hw - 1; x += 4) p.P(x, y + h - 1, f0);       // frond fringe
    }
    p.R(15, 0, 2, 3, f1); p.P(15, 0, f2);
    // hanging moss strands
    for (const [x, y, h] of [[6, 26, 4], [25, 27, 3], [9, 21, 3], [22, 22, 4], [12, 16, 2]]) p.R(x, y, 1, h, mossL);
  });
  // ── Chapter 3: the Monaco casino and the Collector's vault ──
  // Casino card table: green felt, gold rail, a stack of chips
  s[O.FELT] = sprite(16, 16, (p) => {
    p.R(0, 4, 16, 9, '#8a5a24'); p.R(1, 5, 14, 7, '#1e7a4a'); p.R(1, 5, 14, 1, '#2a9a5e');
    p.R(0, 4, 16, 1, '#e8b84a'); p.R(0, 12, 16, 1, '#6a4018');
    p.R(3, 7, 3, 2, '#f4f4f4'); p.R(4, 7, 1, 2, '#c8283c');                    // cards
    p.R(10, 6, 2, 4, '#e83c3c'); p.R(12, 7, 2, 3, '#2a6ab8'); p.P(10, 6, '#ff8a8a');  // chips
    p.R(2, 13, 2, 3, '#4a2a10'); p.R(12, 13, 2, 3, '#4a2a10');
  });
  // Slot machine: chrome cabinet, three reels, a lever
  s[O.SLOT] = sprite(16, 22, (p) => {
    p.R(2, 2, 11, 19, '#8a1e2e'); p.R(2, 2, 11, 1, '#c8303e'); p.R(2, 20, 11, 1, '#4a0e18');
    p.R(3, 0, 9, 3, '#f2c23e'); p.R(4, 1, 7, 1, '#fff0a0');
    p.R(3, 6, 9, 5, '#f4f4f4'); p.R(3, 6, 9, 1, '#c8ccd4');
    p.R(4, 8, 2, 2, '#e83c3c'); p.R(7, 8, 2, 2, '#f2c23e'); p.R(10, 8, 1, 2, '#3a8ad0');
    p.R(4, 13, 7, 2, '#2a2a34'); p.R(5, 13, 1, 1, '#9cf0fa');
    p.R(13, 5, 1, 7, '#c8ccd4'); p.R(13, 3, 2, 2, '#e83c3c');               // lever
  });
  // The Collector's vault case: a glass cabinet, every shelf full of magnets
  s[O.VAULT] = sprite(16, 22, (p) => {
    p.R(1, 1, 14, 20, '#c8ccd4'); p.R(2, 2, 12, 18, '#bfe4f4');
    const cols = ['#e85a5a', '#5ab0e8', '#f2c23e', '#5ad06a', '#e88a3a', '#b86ae8'];
    for (let r = 0; r < 4; r++) {
      p.R(2, 6 + r * 4, 12, 1, '#8aa8b8');
      for (let k = 0; k < 4; k++) p.R(3 + k * 3, 3 + r * 4, 2, 2, cols[(r * 4 + k) % cols.length]);
    }
    p.R(3, 2, 1, 16, 'rgba(255,255,255,0.55)'); p.R(1, 20, 14, 1, '#8a8e9a');
    p.R(12, 10, 1, 2, '#f2c23e');                                            // lock
  });
  // Airport baggage carousel: rubber-slat belt over a steel skirt (tiles seamlessly)
  s[O.CAROUSEL] = sprite(16, 13, (p) => {
    p.R(0, 1, 16, 1, '#d0d4dc'); p.R(0, 2, 16, 1, '#9aa0aa');               // steel lip
    p.R(0, 3, 16, 5, '#2a2a34');                                           // belt
    for (let x = 0; x < 16; x += 4) { p.R(x, 3, 1, 5, '#16161e'); p.R(x + 1, 3, 2, 1, '#454552'); }
    p.R(0, 8, 16, 1, '#1a1a22');                                           // rubber flaps
    for (let x = 1; x < 16; x += 2) p.P(x, 9, '#1a1a22');
    p.R(0, 9, 16, 3, '#6a6e7a'); p.R(0, 9, 16, 1, '#7e828e'); p.R(0, 11, 16, 1, '#4a4e5a');
    for (let x = 1; x < 16; x += 5) { p.P(x, 10, '#f2c23e'); p.P(x + 1, 10, '#1a1a22'); } // hazard dashes
  });
  // Bleached driftwood / firewood pile
  s[O.DRIFTWOOD] = sprite(16, 14, (p) => {
    const w0 = '#c8bca4', w1 = '#e2d8c4', w2 = '#9a8c74', end = '#b09c80', ring = '#7e6c56';
    p.R(6, 2, 2, 9, '#a89878'); p.P(6, 2, w1); p.P(7, 1, w2);                // upright branch
    for (let i = 0; i < 6; i++) p.R(3 + i * 2, 4 + i, 3, 2, i % 2 ? '#b8aa90' : w0); // diagonal log
    p.R(1, 9, 13, 3, w0); p.R(2, 9, 11, 1, w1); p.R(1, 11, 13, 1, w2);     // big log
    p.R(13, 9, 2, 3, end); p.P(14, 10, ring);
    p.R(0, 12, 7, 2, w2); p.R(1, 12, 5, 1, w0); p.P(0, 12, end);           // small log
    p.P(4, 10, w2); p.P(9, 10, w2); p.P(11, 6, w2);                         // knots
  });
  // Departures board on legs (amber rows, one DELAYED in red)
  s[O.SCREEN] = sprite(16, 30, (p, ctx) => {
    p.R(3, 20, 2, 8, '#5a5e6a'); p.R(11, 20, 2, 8, '#5a5e6a'); p.R(3, 20, 1, 8, '#7a7e8a');
    p.R(2, 28, 4, 1, '#3a3a48'); p.R(10, 28, 4, 1, '#3a3a48');
    p.R(0, 2, 16, 18, '#2a2a34'); p.R(0, 2, 16, 1, '#4a4a58');
    p.R(1, 4, 14, 15, '#0e1220');
    p.R(2, 5, 9, 1, '#f8b030'); p.R(12, 5, 2, 1, '#f8e0a0');               // DEPARTURES header
    for (let r = 0; r < 5; r++) {
      const y = 8 + r * 2;
      p.R(2, y, 3, 1, '#e8a028'); p.R(6, y, 4 + (r % 2), 1, '#f8b030');
      p.R(12, y, 2, 1, r === 2 ? '#f04040' : '#e8a028');
    }
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    for (let y = 4; y < 19; y += 2) ctx.fillRect(1, y, 14, 1);            // scanlines
  });
  // CN Tower glass safety railing / window segment (tiles seamlessly)
  s[O.RAILING] = sprite(16, 18, (p) => {
    p.R(0, 4, 16, 11, 'rgba(150,206,244,0.5)');
    p.R(3, 6, 1, 1, 'rgba(255,255,255,0.8)'); p.R(4, 5, 1, 1, 'rgba(255,255,255,0.8)');
    for (let i = 0; i < 4; i++) p.P(9 + i, 12 - i, 'rgba(255,255,255,0.55)');
    p.R(0, 2, 16, 2, '#b8bec8'); p.R(0, 2, 16, 1, '#eef2f6');              // handrail
    p.R(0, 2, 2, 14, '#8a909c'); p.R(0, 2, 1, 14, '#c8ccd4');               // post
    p.R(0, 15, 16, 2, '#5a5e6a'); p.R(0, 15, 16, 1, '#7a7e8a');            // sill
  });
  // ── Chapter 2: the Atlantic Road ──
  // October sugar maple: lobed crown in red → orange → gold, a few leaves falling
  s[O.MAPLE] = sprite(16, 25, (p) => {
    const red = '#c83a2a', redD = '#8e2420', orange = '#e8702a', gold = '#f2b43a', goldL = '#ffd86a';
    p.R(7, 15, 2, 8, '#6a3e22'); p.R(7, 15, 1, 8, '#8a5430'); p.P(6, 22, '#6a3e22'); p.P(9, 22, '#6a3e22');
    p.R(6, 15, 1, 2, '#6a3e22'); p.R(9, 14, 1, 2, '#6a3e22');                   // forked limbs
    p.R(2, 5, 12, 9, red); p.R(4, 3, 8, 2, red); p.R(1, 7, 14, 5, red); p.R(6, 1, 4, 2, red);
    p.R(3, 12, 4, 3, red); p.R(9, 12, 4, 3, red);                               // lobes hang low
    p.R(3, 4, 6, 4, orange); p.R(2, 8, 4, 3, orange); p.R(9, 6, 4, 3, orange); p.R(6, 2, 3, 2, orange);
    p.R(4, 4, 3, 2, gold); p.R(10, 6, 2, 2, gold); p.R(3, 9, 2, 1, gold); p.P(7, 2, goldL); p.P(4, 4, goldL);
    p.R(1, 11, 5, 1, redD); p.R(10, 11, 5, 1, redD); p.R(4, 14, 2, 1, redD); p.R(10, 14, 2, 1, redD);
    p.P(12, 9, redD); p.P(5, 7, redD);
    p.P(1, 17, gold); p.P(13, 19, orange); p.P(14, 16, red);                    // falling leaves
    p.R(4, 23, 3, 1, orange); p.P(10, 23, red); p.P(11, 23, gold);              // leaf litter
  });
  // Orange traffic cone, white reflective band
  s[O.CONE] = sprite(16, 16, (p) => {
    p.R(3, 13, 10, 2, '#c8501a'); p.R(3, 13, 10, 1, '#e86a28');
    for (let y = 3; y < 13; y++) {
      const half = 1 + Math.floor((y - 3) / 2.5);
      p.R(8 - half, y, half * 2, 1, '#f07828'); p.P(8 - half, y, '#ffa050'); p.P(7 + half, y, '#c05a10');
    }
    p.R(6, 7, 4, 2, '#f4f4f4'); p.P(6, 7, '#ffffff'); p.R(9, 7, 1, 2, '#c8ccd4');
    p.R(7, 2, 2, 1, '#f07828');
  });
  // A thief's hoard: stacked suitcases, a camera on its strap, a passport poking out
  s[O.LUGGAGE] = sprite(16, 16, (p) => {
    p.R(1, 9, 13, 6, '#2f4a7a'); p.R(1, 9, 13, 1, '#4a6aa0'); p.R(1, 14, 13, 1, '#1e3258');  // big hard case
    p.R(6, 8, 3, 1, '#1a1a24'); p.R(4, 11, 1, 3, '#c8ccd4'); p.R(10, 11, 1, 3, '#c8ccd4');
    p.R(3, 4, 9, 5, '#c8383c'); p.R(3, 4, 9, 1, '#e8585a'); p.R(3, 8, 9, 1, '#8e2228');      // red case on top
    p.R(6, 3, 3, 1, '#3a2a20'); p.R(3, 6, 9, 1, '#f2c23e');                                  // strap + luggage tag band
    p.R(11, 5, 4, 3, '#c8a060'); p.R(11, 5, 4, 1, '#e0bc7c'); p.P(14, 7, '#8a6a3a');          // tan duffel
    p.R(1, 6, 2, 3, '#6a1e30'); p.P(1, 6, '#f2c23e'); p.P(2, 7, '#a83a4a');                   // passport
    p.P(13, 9, '#1a1a24'); p.P(14, 10, '#1a1a24'); p.P(15, 11, '#1a1a24');                    // camera strap
    p.R(12, 12, 4, 3, '#2a2a34'); p.R(13, 12, 2, 2, '#5a6a80'); p.P(13, 12, '#c8ecff'); p.P(15, 12, '#e83c3c');
  });
  // The Wreckers' false light: a tall weathered pole, crossarm, hanging ship's lantern
  s[O.LANTERN] = sprite(16, 30, (p) => {
    p.R(3, 2, 2, 26, '#6a4424'); p.R(3, 2, 1, 26, '#8a5c34'); p.R(1, 27, 6, 2, '#5a5a64'); p.P(2, 27, '#7a7a84');
    p.R(3, 2, 10, 2, '#6a4424'); p.R(4, 2, 9, 1, '#8a5c34'); p.R(5, 4, 1, 3, '#6a4424');     // crossarm + brace
    p.R(11, 4, 1, 3, '#3a3a48');                                                             // hook
    p.R(9, 7, 5, 1, '#3a3a48'); p.R(10, 6, 3, 1, '#3a3a48');                                 // lantern cap
    p.R(9, 8, 5, 6, '#3a3a48'); p.R(10, 8, 3, 5, '#ffd84a'); p.R(11, 9, 1, 3, '#fff6c8');    // glowing glass
    p.R(9, 14, 5, 1, '#3a3a48'); p.R(10, 15, 3, 1, '#3a3a48');
    p.P(12, 8, '#ffe8a0');
  });
  // Roadside moose statue on a little stone plinth
  s[O.MOOSE] = sprite(16, 26, (p) => {
    const fur = '#6a4024', furL = '#8a5634', furD = '#4a2a18', ant = '#d8c49a', antD = '#a8946c';
    p.R(1, 21, 14, 4, '#9a9aa2'); p.R(1, 21, 14, 1, '#c0c0c8'); p.R(1, 24, 14, 1, '#76767e'); // plinth
    p.R(5, 22, 6, 1, '#f2c23e');                                                             // brass plaque
    // long legs (two near, two far), pale stockings
    p.R(6, 15, 2, 6, fur); p.R(8, 15, 1, 5, furD); p.R(12, 15, 2, 6, fur); p.R(14, 15, 1, 5, furD);
    p.R(6, 19, 2, 2, '#a88a6a'); p.R(12, 19, 2, 2, '#a88a6a');
    // body: shoulder hump high at the front, sloping back
    p.R(6, 9, 9, 6, fur); p.R(6, 8, 5, 1, fur); p.R(7, 7, 3, 1, fur);
    p.R(7, 7, 3, 2, furL); p.R(8, 9, 5, 1, furL); p.R(6, 14, 9, 1, furD); p.R(15, 10, 1, 2, furD);
    // neck + big drooping head facing left, bulbous muzzle, dewlap "bell"
    p.R(4, 8, 3, 4, fur);
    p.R(2, 6, 4, 4, fur); p.R(0, 8, 3, 4, furL); p.R(0, 11, 2, 1, furD); p.P(0, 9, '#1a1a24');
    p.P(4, 7, '#1a1a24'); p.R(3, 10, 2, 4, furD); p.P(3, 14, furD);
    p.R(5, 5, 1, 2, furD);                                                                   // ear
    // broad palmate antlers fanning up and back
    p.R(1, 3, 4, 2, ant); p.P(0, 2, ant); p.P(2, 2, ant); p.P(4, 2, ant); p.R(4, 5, 1, 1, antD);
    p.R(5, 3, 5, 2, ant); p.P(6, 2, ant); p.P(8, 2, ant); p.P(10, 2, ant); p.P(10, 4, antD); p.R(5, 4, 1, 2, antD);
    p.P(1, 4, antD); p.P(7, 4, antD);
  });
  // ── Chapter 5: the Arena and New York ──
  // An Arena seat: a fold-down plastic seat on a concrete step
  s[O.SEAT] = sprite(16, 14, (p) => {
    p.R(2, 2, 12, 7, '#a82838'); p.R(2, 2, 12, 1, '#d04858'); p.R(3, 8, 10, 1, '#78182a'); // back
    p.R(2, 9, 12, 3, '#8a1e2e'); p.R(2, 9, 12, 1, '#c03848');                           // seat
    p.R(1, 3, 1, 9, '#3a3a46'); p.R(14, 3, 1, 9, '#3a3a46');                             // arms
    p.R(7, 4, 2, 1, '#f2c23e');                                                          // seat number
  }, false);
  // The centre-hung scoreboard: four faces, red digits, a ring of lights
  s[O.SCOREBOARD] = sprite(48, 44, (p) => {
    p.R(23, 0, 2, 6, '#5a5e6a');                                                         // the cable
    p.R(4, 6, 40, 4, '#2a2a34'); p.R(4, 6, 40, 1, '#f2c23e');                            // light ring
    for (let x = 6; x < 44; x += 4) p.P(x, 8, '#fff6c8');
    p.R(6, 10, 36, 22, '#16161e'); p.R(6, 10, 36, 1, '#3a3a48');
    p.R(8, 12, 32, 12, '#0a0a12');                                                       // the big screen
    p.R(10, 14, 28, 8, '#1a2448'); p.R(12, 16, 6, 4, '#3a5aaa'); p.R(20, 15, 16, 2, '#5a7ad0');
    p.R(9, 25, 12, 5, '#0a0a12'); p.R(27, 25, 12, 5, '#0a0a12');                         // score panels
    p.R(11, 26, 3, 3, '#ff5a3c'); p.R(15, 26, 3, 3, '#ff5a3c'); p.R(29, 26, 3, 3, '#ff5a3c'); p.R(33, 26, 3, 3, '#ff5a3c');
    p.R(22, 25, 4, 5, '#0a0a12'); p.R(23, 26, 2, 3, '#f2c23e');                          // the shot clock
    p.R(8, 32, 32, 4, '#2a2a34'); p.R(8, 35, 32, 1, '#c8283c');                          // skirt
    p.R(14, 36, 20, 2, '#1a1a22');
  });
  // A basket stanchion: padded base, arm, glass board, orange rim
  s[O.STANCHION] = sprite(16, 34, (p) => {
    p.R(3, 24, 10, 9, '#1e2a5a'); p.R(3, 24, 10, 1, '#3a4a8a'); p.R(4, 31, 8, 2, '#121a3a'); // padded base
    p.R(7, 8, 2, 16, '#5a5e6a'); p.R(7, 8, 1, 16, '#7a7e8a');                              // arm
    p.R(1, 1, 14, 9, 'rgba(200,230,250,0.75)'); p.R(1, 1, 14, 1, '#f4f4f4'); p.R(5, 4, 6, 4, 'rgba(255,255,255,0.0)');
    p.R(5, 4, 6, 1, '#f4f4f4'); p.R(5, 4, 1, 4, '#f4f4f4'); p.R(10, 4, 1, 4, '#f4f4f4');   // the box on the glass
    p.R(4, 10, 8, 1, '#e8742a'); p.R(5, 11, 6, 3, 'rgba(244,240,232,0.8)');                // rim + net
  });
  // The booth console: a desk of faders, three monitors
  s[O.CONSOLE] = sprite(16, 18, (p) => {
    p.R(0, 10, 16, 7, '#2a2a34'); p.R(0, 10, 16, 1, '#4a4a58');
    for (let x = 2; x < 15; x += 3) { p.R(x, 12, 1, 4, '#16161e'); p.R(x, 13 + (x % 2), 1, 1, '#c8ccd4'); }
    p.R(1, 2, 6, 6, '#1a1a22'); p.R(2, 3, 4, 4, '#3a5aaa'); p.R(9, 2, 6, 6, '#1a1a22'); p.R(10, 3, 4, 4, '#c8283c');
    p.R(3, 8, 2, 2, '#3a3a48'); p.R(11, 8, 2, 2, '#3a3a48');
    p.P(14, 11, '#5fe07a'); p.P(1, 11, '#ff5a3c');
  });
  // A souvenir cart: striped umbrella, a board of magnets, two wheels
  s[O.CART] = sprite(16, 28, (p) => {
    for (let x = 0; x < 16; x += 4) { p.R(x, 2, 2, 5, '#f4f4f4'); p.R(x + 2, 2, 2, 5, '#2a6ab8'); }
    p.R(1, 1, 14, 1, '#2a6ab8'); p.R(7, 7, 2, 7, '#8a8e9a');                              // umbrella + pole
    p.R(1, 13, 14, 10, '#c8ccd4'); p.R(1, 13, 14, 1, '#f4f4f4'); p.R(1, 22, 14, 1, '#8a8e9a');
    p.R(2, 14, 12, 7, '#1e2a5a');
    const cols = ['#e85a5a', '#f2c23e', '#5ab0e8', '#5ad06a', '#f4f4f4', '#e88a3a'];
    for (let i = 0; i < 6; i++) p.R(3 + (i % 3) * 4, 15 + Math.floor(i / 3) * 3, 2, 2, cols[i]);
    p.R(2, 23, 3, 3, '#2a2a34'); p.R(11, 23, 3, 3, '#2a2a34'); p.P(3, 24, '#8a8e9a'); p.P(12, 24, '#8a8e9a');
  });
  // A subway entrance: railings round the stairs, two green globe lamps
  s[O.SUBWAY] = sprite(16, 26, (p) => {
    p.R(1, 4, 2, 18, '#2a5a3a'); p.R(13, 4, 2, 18, '#2a5a3a');                            // lamp posts
    p.R(0, 0, 4, 4, '#5ad06a'); p.R(1, 0, 2, 1, '#c8f8c8'); p.R(12, 0, 4, 4, '#5ad06a'); p.R(13, 0, 2, 1, '#c8f8c8');
    p.R(1, 14, 14, 1, '#2a5a3a'); p.R(1, 18, 14, 1, '#2a5a3a');                           // railings
    for (let x = 3; x < 13; x += 3) p.R(x, 14, 1, 8, '#2a5a3a');
    p.R(3, 20, 10, 5, '#1a1a22'); p.R(3, 21, 10, 1, '#5a5e6a'); p.R(3, 23, 10, 1, '#5a5e6a'); // the stairs going down
  });
  // A slice counter: a glass case of pies, a paper-plate stack
  s[O.PIZZA] = sprite(16, 16, (p) => {
    p.R(0, 6, 16, 9, '#c8283c'); p.R(0, 6, 16, 1, '#e85060'); p.R(0, 14, 16, 1, '#8c1828');
    p.R(1, 2, 14, 5, 'rgba(200,230,250,0.7)'); p.R(1, 2, 14, 1, '#f4f4f4');               // the glass
    p.R(2, 4, 5, 3, '#e8b040'); p.P(3, 4, '#c8283c'); p.P(5, 5, '#c8283c');               // a pie
    p.R(9, 4, 5, 3, '#e8b040'); p.P(10, 5, '#c8283c'); p.P(12, 4, '#c8283c');
    p.R(3, 9, 10, 1, '#f4f0e8'); p.R(4, 10, 8, 1, '#f4f0e8');                             // ONE-DOLLAR sign stripe
  });
  // The master switch: a big lever in a steel box, a key slot
  s[O.SWITCH] = sprite(16, 20, (p) => {
    p.R(2, 2, 12, 16, '#8a8e9a'); p.R(2, 2, 12, 1, '#c8ccd4'); p.R(3, 3, 10, 14, '#5a5e6a');
    p.R(7, 5, 2, 8, '#2a2a34'); p.R(5, 4, 6, 3, '#c8283c'); p.R(5, 4, 6, 1, '#e85060');    // the lever, up
    p.R(6, 14, 4, 2, '#f2c23e'); p.P(7, 14, '#1a1a22');                                    // key slot
  });
  // A Duomo spire: a white marble pinnacle on a shaded plinth, crockets up the
  // sides, a statue on top. One tile high so the roof maze reads at a glance.
  s[O.SPIRE] = sprite(16, 16, (p) => {
    p.R(2, 11, 12, 5, '#b8b0a4'); p.R(2, 11, 12, 1, '#d8d2c8'); p.R(2, 15, 12, 1, '#8e867a');  // the plinth (shadowed)
    p.R(5, 5, 6, 6, '#f0ece4'); p.R(5, 5, 1, 6, '#ffffff'); p.R(10, 5, 1, 6, '#d4cec4');
    p.P(4, 7, '#e0dbd2'); p.P(11, 7, '#d4cec4'); p.P(4, 9, '#e0dbd2'); p.P(11, 9, '#d4cec4');
    p.R(6, 7, 4, 3, '#d8d2c8'); p.R(7, 8, 2, 2, '#c8c2b8');                    // a pointed window
    p.R(6, 2, 4, 3, '#f0ece4'); p.R(7, 0, 2, 2, '#e8e4dc'); p.R(6, 3, 1, 2, '#d4cec4'); // the statue
  });
  // A gelato stand: a striped awning, a glass case of colours, a pistachio flag
  s[O.GELATO] = sprite(16, 24, (p) => {
    for (let x = 0; x < 16; x += 4) { p.R(x, 2, 2, 4, '#f4f4f4'); p.R(x + 2, 2, 2, 4, '#5ab05a'); }
    p.R(0, 1, 16, 1, '#3a8a3a'); p.R(1, 6, 1, 6, '#8a8e9a'); p.R(14, 6, 1, 6, '#8a8e9a');
    p.R(0, 12, 16, 10, '#f4ead8'); p.R(0, 12, 16, 1, '#ffffff'); p.R(0, 21, 16, 1, '#c8bca4');
    p.R(1, 13, 14, 4, 'rgba(200,230,250,0.75)');
    const cols = ['#9ad06a', '#f4e0a0', '#e85a7a', '#6a3a1a', '#f2c23e'];
    for (let i = 0; i < 5; i++) p.R(2 + i * 3, 15, 2, 2, cols[i]);
    p.R(3, 18, 10, 2, '#5ab05a'); p.R(4, 18, 8, 1, '#9ad06a');                // the stripe on the counter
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
    case 'sacrecoeur': {
      // white travertine basilica: a tall central dome, two small domes, a porch of arches
      const st = '#f4f0e8', sh = '#dcd6ca', dk = '#c8c0b2';
      p.R(2, 20, W - 4, H - 21, st); p.R(2, 20, W - 4, 1, '#ffffff');
      const cx = Math.floor(W / 2);
      p.R(cx - 9, 8, 18, 13, st); p.R(cx + 6, 8, 3, 13, sh);
      for (let r = 0; r < 7; r++) { const half = Math.round(Math.sqrt(49 - r * r) * 1.3); p.R(cx - half, 8 - r, half * 2, 1, r > 4 ? sh : st); }
      p.R(cx - 1, -0 + 0, 2, 2, dk); p.R(cx - 2, 2, 4, 1, sh);
      for (const dx of [-15, 11]) {
        const x0 = cx + dx;
        p.R(x0, 14, 6, 7, st); p.R(x0 + 4, 14, 2, 7, sh);
        for (let r = 0; r < 3; r++) p.R(x0 + r, 13 - r, 6 - r * 2, 1, st);
        p.R(x0 + 2, 9, 2, 2, dk);
      }
      for (let x = 6; x < W - 6; x += 6) { p.R(x, H - 10, 4, 9, '#8a8274'); p.R(x, H - 11, 4, 1, sh); }
      win(p, wins, cx - 2, 12, 4, 5, sh, '#5a7ab8');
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
    case 'stairs': {
      // Hopewell Rocks: a wooden staircase zig-zagging down a red sandstone
      // cliff to the ocean floor; you step onto it at the bottom-centre landing
      const rock = '#c45c3a', rockL = '#dc7a54', rockD = '#a2442a', rockDD = '#842e1c';
      const wood = '#b87c3c', woodL = '#d29a58', woodD = '#8c5a28', woodDD = '#6c4420';
      // cliff face in layered strata, the grassy lip and a sliver of seabed glimpsed beyond
      p.R(0, 0, W, 3, '#946048'); p.R(2, 1, 6, 1, '#74463a'); p.R(W - 10, 1, 7, 1, '#74463a');
      p.R(0, 3, W, H - 3, rock);
      for (let y = 7; y < H; y += 5) p.R(0, y, W, 1, rockD);
      for (let y = 9; y < H; y += 5) { p.R(1 + (y % 3) * 3, y, 5, 1, rockL); p.R(W - 9 + (y % 2) * 2, y, 4, 1, rockL); }
      p.R(0, 3, W, 2, '#6aa848'); p.R(0, 5, W, 1, '#4e8a38'); p.P(5, 6, '#4e8a38'); p.P(W - 6, 6, '#4e8a38');
      p.R(0, H - 2, W, 2, rockDD);
      // upper flight: descends from the right landing to the top-left (toward the sea floor)
      const tread = (x, y, w) => { p.R(x, y, w, 2, wood); p.R(x, y, w, 1, woodL); p.R(x, y + 2, w, 1, woodDD); };
      for (let i = 0; i < 4; i++) tread(5 + i * 3, 4 + i * 3, 7);
      // mid landing
      p.R(14, 15, 14, 3, wood); p.R(14, 15, 14, 1, woodL); p.R(14, 18, 14, 1, woodDD);
      // lower flight down to the entrance landing at the bottom-centre
      for (let i = 0; i < 3; i++) tread(18 - i * 2, 19 + i * 3, 8);
      // entrance landing + gate (the "door")
      const cx = Math.floor(W / 2);
      p.R(cx - 6, H - 6, 12, 5, wood); p.R(cx - 6, H - 6, 12, 1, woodL);
      for (let x = cx - 5; x < cx + 6; x += 3) p.R(x, H - 5, 1, 4, woodD);
      p.R(cx - 3, H - 5, 6, 4, '#4a2e1a'); p.R(cx - 2, H - 4, 4, 1, woodD);                  // the way down
      // railings: posts + handrails following each flight
      for (const [x, y] of [[4, 3], [10, 8], [16, 11], [27, 12], [25, 17], [23, 21], [cx - 7, H - 9], [cx + 6, H - 9]]) {
        p.R(x, y, 1, 4, woodD); p.P(x, y, woodL);
      }
      p.R(cx - 7, H - 9, 14, 1, woodD); p.R(cx - 7, H - 9, 14, 1, woodL);                    // gate rail
      break;
    }
    case 'arena': {
      // the Arena: a curved dark drum, a ring of light, a neon marquee over the doors
      p.R(1, 8, W - 2, H - 9, '#2a2a3a');
      p.R(0, 5, W, 4, '#3a3a4e'); p.R(2, 3, W - 4, 3, '#3a3a4e'); p.R(6, 1, W - 12, 2, '#3a3a4e');
      for (let x = 3; x < W - 3; x += 4) p.P(x, 6, '#fff0b0');                              // the light ring
      for (let y = 12; y < H - 14; y += 6) for (let x = 4; x < W - 4; x += 6) win(p, wins, x, y, 3, 3, '#1a1a28', '#5a7ad0');
      p.R(6, H - 16, W - 12, 6, '#0e0e16'); p.R(7, H - 15, W - 14, 4, '#c8283c');            // marquee
      for (let x = 8; x < W - 8; x += 3) p.P(x, H - 14, '#ffe08a');
      p.R(Math.floor(W / 2) - 8, H - 9, 16, 8, '#0e1018'); p.R(Math.floor(W / 2) - 8, H - 9, 16, 1, '#5a5e6a');
      p.R(Math.floor(W / 2) - 1, H - 9, 1, 8, '#5a5e6a');                                     // glass doors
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
  // Chapter 6: the terminal's gate agent in a plain blue uniform (no headset now)
  gate_agent: { skin: '#d8a878', skinDark: '#b0845a', hair: '#3a2418', hat: 'none', shirt: '#e8ecf4', vest: '#3a5a9a', vestDark: '#2a4278', pants: '#3a5a9a', shoe: '#1a1a22', belt: '#2a4278' },
  // Chapter 6: the canal jogger in winter running gear
  jogger: { skin: '#e8b890', skinDark: '#c09068', hair: '#5a3a1a', hat: 'beanie', cap: '#e84848', capDark: '#a82c2c', capLight: '#ff8080', shirt: '#2ab0c8', vest: '#2ab0c8', vestDark: '#1a8aa0', pants: '#1a1a22', shoe: '#f8d030', belt: '#1a1a22' },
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
  // El Arquitecto (Chapter 4, Barcelona): an old master builder — charcoal beret,
  // white shirt, ochre waistcoat dusted with stone, round glasses, grey hair
  duelist_arq: { skin: '#e0b088', skinDark: '#b88a62', hair: '#c8c8d0', hat: 'beret', cap: '#2a2a34', capDark: '#16161e', capLight: '#4a4a58', shirt: '#f4f0e8', vest: '#c8963a', vestDark: '#9a6e24', pants: '#4a4038', shoe: '#2a1e18', belt: '#6a4a2a',
    glasses: '#2a2a34' },
  // Canal Racer: orange Dutch cycling jersey (blue stripes), aero helmet, shades
  duelist_racer: { skin: '#f0c8a0', skinDark: '#c89c74', hair: '#e8c860', hat: 'helmet', cap: '#f07818', capDark: '#b05010', capLight: '#ffffff', shirt: '#ffffff', vest: '#f07818', vestDark: '#c05a10', pants: '#1a1a24', shoe: '#f4f4f4', belt: '#1a1a24',
    stripes: '#1e3a8a', glasses: '#1a1a24' },
  // ── Route travellers (world.travellers[].sprite) ──
  // Backpacker: sun-faded bucket hat, flannel, a pack taller than his head
  backpacker: { skin: '#e8b890', skinDark: '#c09068', hair: '#8a5a2a', hat: 'bucket', cap: '#c8b078', capDark: '#a08850', capLight: '#e0cc98', shirt: '#c84a3a', vest: '#5a7a9a', vestDark: '#3e5a78', pants: '#7a6a4a', shoe: '#5a3a1a', belt: '#3a2a1a', pack: '#3a8a5a' },
  // Team Layover: navy airline blazer, orange scarf, gate-agent cap
  grunt: { skin: '#d8a878', skinDark: '#b0845a', hair: '#1a1410', hat: 'captain', cap: '#1e2a5a', capDark: '#121a3a', capLight: '#f07828', badge: '#f07828', shirt: '#f4f4f4', vest: '#1e2a5a', vestDark: '#121a3a', pants: '#1e2a5a', shoe: '#1a1a1a', belt: '#f07828',
    scarf: '#f07828', scarfLight: '#ffa050' },
  // ── Phase 2: Pacific chapter cast ──
  // Team Layover baggage handlers. Dee: short (drawn 1px lower), orange hi-vis
  // vest with silver reflective stripes, navy cap, clipboard always in hand
  dee: { skin: '#d8a878', skinDark: '#b0845a', hair: '#5a2a1a', hat: 'cap', cap: '#1e2a5a', capDark: '#121a3a', capLight: '#3a4a8a', badge: '#f07828', shirt: '#1e2a5a', vest: '#f07828', vestDark: '#c05a10', pants: '#2a3040', shoe: '#1a1a1a', belt: '#dfe8ee',
    stripes: '#dfe8ee', clipboard: '#b8854a', short: true },
  // Lay: tall frame, high-top hair, yellow hi-vis vest, radio headset + mic
  lay: { skin: '#a87048', skinDark: '#85552f', hair: '#1a1410', hat: 'none', hairTop: true, shirt: '#1e2a5a', vest: '#e8e030', vestDark: '#b0a818', pants: '#1e2a5a', shoe: '#1a1a1a', belt: '#2a2a34',
    stripes: '#c8d0d8', headset: '#2a2a34' },
  // CARRY-ON: a Canada goose with a tiny airport lanyard (non-humanoid)
  goose: { kind: 'goose', skin: '#1a1a1e', skinDark: '#1a1a1e', hair: '#1a1a1e', hat: 'none', shirt: '#e8e0d0', vest: '#8a7a68', vestDark: '#6a5a4a', pants: '#2a2a2a', shoe: '#2a2a2a', belt: '#c8283c',
    lanyard: '#c8283c', pass: '#f4f4f4', passStripe: '#2f62b8' },
  // Cox Bay surf locals
  local1: { skin: '#e0a878', skinDark: '#b88050', hair: '#f0d890', hat: 'beanie', cap: '#3a6a5a', capDark: '#2a4a40', capLight: '#e8c860', shirt: '#2a2a34', vest: '#c86a3a', vestDark: '#9a4a24', pants: '#5a6a7a', shoe: '#2a6ab8', belt: '#9a4a24' },
  local2: { skin: '#c88a5c', skinDark: '#a06a40', hair: '#ecd8a8', hat: 'long', shirt: '#2ab0c8', vest: '#1a1a22', vestDark: '#0e0e14', pants: '#1a1a22', shoe: '#c88a5c', belt: '#2ab0c8' },
  local3: { skin: '#d8a070', skinDark: '#b07a4e', hair: '#d8b878', hat: 'beanie', cap: '#e8b030', capDark: '#b08018', capLight: '#fff0a0', shirt: '#1a1a22', vest: '#7a8a98', vestDark: '#5a6878', pants: '#1a1a22', shoe: '#2a2a34', belt: '#5a6878',
    shades: '#1a1a24' },
  // Nanaimo bar judge: chef's toque, burgundy robe, white apron, gold medal
  bar_judge: { skin: '#f0c8a0', skinDark: '#c89c74', hair: '#c8c8d0', hat: 'chef', shirt: '#ffffff', vest: '#6a1e30', vestDark: '#46121e', apron: '#f8f0e0', pants: '#2a2a34', shoe: '#1a1a1a', belt: '#f2c23e',
    medal: '#f2c23e', glasses: '#2a2a34' },
  // The travel crew: yellow rain shell, bucket hat, daypack
  crew: { skin: '#c89064', skinDark: '#a06c44', hair: '#2a1a14', hat: 'bucket', cap: '#2a7a6a', capDark: '#1e5a4e', capLight: '#4aa08e', shirt: '#f4f0e8', vest: '#e8c040', vestDark: '#b89020', pants: '#3a4a6a', shoe: '#5a3a24', belt: '#b89020', pack: '#3a7a5a' },
  raccoon: { kind: 'raccoon', skin: '#e8e8ec', skinDark: '#a8a8b2', hair: '#1a1a22', hat: 'none', shirt: '#a8a8b2', vest: '#7a7a84', vestDark: '#4a4a54', pants: '#2a2a32', shoe: '#2a2a32', belt: '#2a2a32' },
  seal: { kind: 'seal', skin: '#8e949a', skinDark: '#5e646a', hair: '#5e646a', hat: 'none', shirt: '#b8bcc0', vest: '#8e949a', vestDark: '#6a7076', pants: '#5e646a', shoe: '#5e646a', belt: '#5e646a' },
  // Market vendor: bucket hat, green work shirt, canvas apron
  vendor: { skin: '#d8a070', skinDark: '#b07a4e', hair: '#6a3a1a', hat: 'bucket', cap: '#c84a3a', capDark: '#9a3428', capLight: '#e87060', shirt: '#f4ead8', vest: '#4a7a5a', vestDark: '#34583e', apron: '#e8dcc0', pants: '#5a4a3a', shoe: '#3a2a20', belt: '#34583e' },
  // ── Chapter 2: the Atlantic Road ──
  // Keeper of Magnetic Hill: wild silver hair, brass goggles pushed up,
  // horseshoe-magnet red jacket with silver tips, a compass pendant
  magnetist: { skin: '#f0c8a0', skinDark: '#c89c74', hair: '#d8dce6', hat: 'none', wildHair: true, shirt: '#c8ccd4', vest: '#c8283c', vestDark: '#8c1828', pants: '#3a3a48', shoe: '#2a2a34', belt: '#c8ccd4',
    goggles: '#e8b84a', gogglesStrap: '#5a3a24', cuffs: '#d8dce6', pendant: '#f2c23e' },
  // Old Lantern, leader of the Wreckers: yellow sou'wester, navy coat, grey beard, a lit lantern
  old_lantern: { skin: '#e8b890', skinDark: '#c09068', hair: '#a8a8b0', hat: 'souwester', cap: '#f2c23e', capDark: '#c89a1c', capLight: '#ffe48a', shirt: '#e8dcc4', vest: '#1e2a48', vestDark: '#121a30', pants: '#2a2a34', shoe: '#3a2a20', belt: '#5a3a24',
    beard: '#b8b8c0', lantern: '#ffd84a' },
  // Québec gate tout: loud red-checked mustard jacket, flat cap, folded "official" map
  tout: { skin: '#d8a878', skinDark: '#b0845a', hair: '#3a2418', hat: 'flat', cap: '#6a5a48', capDark: '#4a3e30', capLight: '#8a7a64', shirt: '#f4f0e8', vest: '#d8a83a', vestDark: '#a87c20', pants: '#3a3a48', shoe: '#6a3a1a', belt: '#3a2a1a',
    check: '#c8382c', map: '#f4ead4' },
  // Québec City resident at the door: rust cardigan, golden scarf
  resident: { skin: '#f0c8a0', skinDark: '#c89c74', hair: '#8a4a2a', hat: 'long', shirt: '#f4ead8', vest: '#b86a3a', vestDark: '#8a4a24', pants: '#5a4a3a', shoe: '#3a2a20', belt: '#8a4a24',
    scarf: '#e8a030', scarfLight: '#f8c860' },
  // Wrecker deckhand: navy-and-white striped jersey, red toque, coil of rope
  wrecker: { skin: '#d8a070', skinDark: '#b07a4e', hair: '#4a2a1a', hat: 'beanie', cap: '#a82a2a', capDark: '#7a1a1a', capLight: '#c84a4a', shirt: '#f4f4f4', vest: '#1e2a48', vestDark: '#121a30', pants: '#4a4a3a', shoe: '#2a2a2a', belt: '#5a3a24',
    stripes: '#f4f4f4', rope: '#d8c08a', ropeDark: '#a8905a' },
  // Leaf-peeper: olive field jacket, plaid scarf, big camera round the neck
  peeper: { skin: '#e8b890', skinDark: '#c09068', hair: '#c87a3a', hat: 'bucket', cap: '#4a6a3a', capDark: '#34502a', capLight: '#6a8a54', shirt: '#f4ead8', vest: '#7a8a4a', vestDark: '#5a6a34', pants: '#3a4a6a', shoe: '#6a3a1a', belt: '#5a6a34',
    scarf: '#c83a2a', scarfLight: '#e8c040', camera: '#2a2a34' },
  // ── Chapter 3: the Riviera ──
  // The Collector: cream linen suit, panama hat, pale-blue shirt, loupe
  // Chapter 5: Director Standby (gate agent's navy, silver hair, a red scarf) and
  // Lt. Final Call in person (airport police navy, peaked cap, headset)
  standby: { skin: '#e8c0a0', skinDark: '#c09878', hair: '#c8ccd8', hat: 'long', shirt: '#f4f4f4', vest: '#1a2448', vestDark: '#0e1630', pants: '#1a2448', shoe: '#1a1a1a', belt: '#c8a040',
    scarf: '#c8283c', scarfLight: '#e85060' },
  // RIVAL FATE at half court (Chapter 5's game point): a hood the colour of
  // the dark, a crimson-gold sash, no face to speak of
  fate: { skin: '#0c0812', skinDark: '#0c0812', hair: '#18121f', hat: 'beanie', cap: '#2a2236', capDark: '#18121f', capLight: '#43385a', shirt: '#2a2236', vest: '#2a2236', vestDark: '#18121f', pants: '#18121f', shoe: '#0c0812', belt: '#f2c23e',
    scarf: '#c8283c', scarfLight: '#f2c23e' },
  // Chapter 7: Fate on the Jungfraujoch with the hood down: Youssef's own face
  // over Fate's cloak and sash, the walking boot on (the one who never rebooked)
  fate_unhooded: { skin: '#d9a070', skinDark: '#b87e52', hair: '#2a1e1a', hat: 'none', shirt: '#2a2236', vest: '#2a2236', vestDark: '#18121f', pants: '#18121f', shoe: '#0c0812', belt: '#f2c23e',
    scarf: '#c8283c', scarfLight: '#f2c23e', boot: true, bootColor: '#5c7a9e', bootLight: '#8aa8cc', bootSole: '#34445a' },
  // The last cyan magnet, sitting on the stone at the foot of the Hassan Tower
  magnet_cyan: { kind: 'magnet', skin: '#4cd2e4', skinDark: '#2a9aac', hair: '#9cf0fa', hat: 'none', shirt: '#4cd2e4', vest: '#9cf0fa', vestDark: '#2a9aac', pants: '#2a2a3a', shoe: '#2a2a3a', belt: '#f8f2e4' },
  final_call: { skin: '#d8a878', skinDark: '#b0845a', hair: '#3a2418', hat: 'captain', cap: '#1c2440', capDark: '#0e1428', capLight: '#2e3a62', badge: '#f2c23e', shirt: '#d8dce6', vest: '#1c2440', vestDark: '#101830', pants: '#1c2440', shoe: '#0e0e12', belt: '#f2c23e',
    headset: '#3a3a48' },
  collector: { skin: '#f0c8a0', skinDark: '#c89c74', hair: '#c8c0b0', hat: 'flat', cap: '#e8dcc0', capDark: '#2a2a34', capLight: '#f8f0dc', shirt: '#9ad0e8', vest: '#e8dcc0', vestDark: '#bfae8a', pants: '#e8dcc0', shoe: '#6a3a1a', belt: '#6a1e3a',
    glasses: '#2a2a34' },
  // CONCIERGE-9: a chrome booking bot in a bow tie, cyan visor
  concierge: { skin: '#b8c4d0', skinDark: '#8a96a4', hair: '#8a96a4', hat: 'captain', cap: '#2a2a34', capDark: '#1a1a22', capLight: '#3a3a48', badge: '#3ad8ff', shirt: '#f4f4f4', vest: '#2a2a34', vestDark: '#1a1a22', pants: '#2a2a34', shoe: '#1a1a22', belt: '#c8283c',
    goggles: '#3ad8ff', gogglesStrap: '#2a2a34' },
  // Yacht guards: black suits, shades, earpiece
  guard: { skin: '#c89064', skinDark: '#a06c44', hair: '#1a1410', hat: 'none', shirt: '#f4f4f4', vest: '#1e1e26', vestDark: '#121218', pants: '#1e1e26', shoe: '#0e0e12', belt: '#1e1e26',
    shades: '#0e0e12', headset: '#3a3a48' },
  // Cannes contest judge: cream jacket, beret, round glasses
  judge: { skin: '#e8b890', skinDark: '#c09068', hair: '#8a8a94', hat: 'beret', cap: '#1e1e28', capDark: '#0e0e14', capLight: '#3a3a48', shirt: '#f4ead8', vest: '#e8dcc0', vestDark: '#bfae8a', pants: '#3a3a48', shoe: '#1a1a1a', belt: '#c8283c',
    glasses: '#2a2a34' },
  // Starlet: red gown, big sunglasses, long gold hair
  starlet: { skin: '#e8b890', skinDark: '#c09068', hair: '#f0d060', hat: 'long', shirt: '#d8283c', vest: '#d8283c', vestDark: '#a81828', pants: '#d8283c', shoe: '#f2c23e', belt: '#f2c23e',
    shades: '#1a1a24' },
  // Carpet worker: hi-vis vest, cap, a sandwich break
  worker: { skin: '#c88a5c', skinDark: '#a06a40', hair: '#2a1a14', hat: 'cap', cap: '#3a6a9a', capDark: '#2a4a6a', capLight: '#5a8aba', badge: '#f2c23e', shirt: '#5a6a7a', vest: '#f0d020', vestDark: '#c0a010', pants: '#3a4a5a', shoe: '#3a2a20', belt: '#3a2a20',
    stripes: '#dfe8ee' },
  // Amsterdam souvenir shopkeeper: striped apron, flat cap
  shopkeeper: { skin: '#f0c8a0', skinDark: '#c89c74', hair: '#b86a3a', hat: 'flat', cap: '#3a5a8a', capDark: '#2a4068', capLight: '#5a7aaa', shirt: '#f4ead8', vest: '#f07818', vestDark: '#c05a10', apron: '#f4f4f4', pants: '#3a3a48', shoe: '#3a2a20', belt: '#c05a10' },
  // Story props drawn as characters (non-humanoid, static)
  rack: { kind: 'rack', skin: '#c8ccd4', skinDark: '#8a8e9a', hair: '#c8ccd4', hat: 'none', shirt: '#5a5e6a', vest: '#c8ccd4', vestDark: '#8a8e9a', pants: '#5a5e6a', shoe: '#5a5e6a', belt: '#e83c3c' },
  rope: { kind: 'velvet', magnet: false, skin: '#e8b84a', skinDark: '#b0882a', hair: '#e8b84a', hat: 'none', shirt: '#c8283c', vest: '#e8b84a', vestDark: '#b0882a', pants: '#8c1828', shoe: '#b0882a', belt: '#b0882a' },
  velvet: { kind: 'velvet', skin: '#e8b84a', skinDark: '#b0882a', hair: '#e8b84a', hat: 'none', shirt: '#c8283c', vest: '#e8b84a', vestDark: '#b0882a', pants: '#8c1828', shoe: '#b0882a', belt: '#2a9aac' },
  // Story blocker: a lone traffic cone on the road (non-humanoid, static)
  // Chapter 4: the medina cat (ginger tabby) and the blue doors of Frigiliana
  // (each a different shade: vest = the paint, belt = the knocker)
  cat: { kind: 'cat', skin: '#f4e8d8', skinDark: '#c8b8a8', hair: '#d8894a', hat: 'none', shirt: '#f4e8d8', vest: '#d8894a', vestDark: '#a8602a', pants: '#a8602a', shoe: '#f4e8d8', belt: '#f2c23e' },
  door_sea: { kind: 'door', skin: '#f4f0e6', skinDark: '#dcd4c4', hair: '#f4f0e6', hat: 'none', shirt: '#f4f0e6', vest: '#2a8ac8', vestDark: '#1a6aa0', pants: '#1a6aa0', shoe: '#dcd4c4', belt: '#c8ccd4' },
  door_tile: { kind: 'door', skin: '#f4f0e6', skinDark: '#dcd4c4', hair: '#f4f0e6', hat: 'none', shirt: '#f4f0e6', vest: '#1a5aa8', vestDark: '#124080', pants: '#124080', shoe: '#dcd4c4', belt: '#c8ccd4' },
  door_sky: { kind: 'door', skin: '#f4f0e6', skinDark: '#dcd4c4', hair: '#f4f0e6', hat: 'none', shirt: '#f4f0e6', vest: '#6aa8e0', vestDark: '#4a88c0', pants: '#4a88c0', shoe: '#dcd4c4', belt: '#c8ccd4' },
  door_corn: { kind: 'door', skin: '#f4f0e6', skinDark: '#dcd4c4', hair: '#f4f0e6', hat: 'none', shirt: '#f4f0e6', vest: '#5a6ad8', vestDark: '#3a4ab0', pants: '#3a4ab0', shoe: '#dcd4c4', belt: '#c8ccd4' },
  door_deep: { kind: 'door', skin: '#f4f0e6', skinDark: '#dcd4c4', hair: '#f4f0e6', hat: 'none', shirt: '#f4f0e6', vest: '#1a7a8a', vestDark: '#125a66', pants: '#125a66', shoe: '#dcd4c4', belt: '#c8ccd4' },
  // the figure's door: indigo with a saffron knocker (Atlas Mirage's colours)
  door_figure: { kind: 'door', skin: '#f4f0e6', skinDark: '#dcd4c4', hair: '#f4f0e6', hat: 'none', shirt: '#f4f0e6', vest: '#3a2a8a', vestDark: '#26196a', pants: '#26196a', shoe: '#dcd4c4', belt: '#f4b42a' },
  // …and after the rest: the same door, painted flat on the stone
  door_painted: { kind: 'door', painted: true, skin: '#f4f0e6', skinDark: '#dcd4c4', hair: '#f4f0e6', hat: 'none', shirt: '#f4f0e6', vest: '#4a3a9a', vestDark: '#3a2a8a', pants: '#3a2a8a', shoe: '#dcd4c4', belt: '#d8a84a' },
  cone: { kind: 'cone', skin: '#f07828', skinDark: '#c05a10', hair: '#f07828', hat: 'none', shirt: '#f4f4f4', vest: '#f07828', vestDark: '#c05a10', pants: '#c8501a', shoe: '#c8501a', belt: '#f4f4f4' },
  // The crew's teal road-trip hatchback: roof box + surfboard (non-humanoid)
  car: { kind: 'car', skin: '#2aa8a0', skinDark: '#1a7a74', hair: '#2aa8a0', hat: 'none', shirt: '#9ad6f0', vest: '#2aa8a0', vestDark: '#1a7a74', pants: '#24242e', shoe: '#24242e', belt: '#c8ccd4' },
};
// the cast reads a look's colours from here even before its field sheet is baked (D-2)
setLooks(LOOKS);

function drawHat(p, L, dir, b) {
  const hat = L.hat;
  if (hat === 'none' || hat === 'long') {
    p.R(4, 1 + b, 8, 4, L.hair);
    if (L.hairTop) { p.R(5, 0, 6, 1, L.hair); p.R(4, 1, 8, 1, L.hair); }
    if (dir === 'down') p.R(4, 4 + b, 8, 1, L.hair);
    if (hat === 'long') {
      if (dir === 'down') { p.R(3, 3 + b, 1, 8, L.hair); p.R(12, 3 + b, 1, 8, L.hair); }
      else if (dir === 'up') p.R(4, 5 + b, 8, 6, L.hair);
      else p.R(8, 3 + b, 4, 8, L.hair);
    }
    if (L.wildHair) {
      // mad-scientist tufts sticking out every way
      p.P(4, 0, L.hair); p.P(7, 0, L.hair); p.P(10, 0, L.hair);
      p.R(2, 2 + b, 2, 1, L.hair); p.R(12, 2 + b, 2, 1, L.hair); p.P(3, 1 + b, L.hair); p.P(12, 1 + b, L.hair);
      if (dir === 'left') p.R(12, 3 + b, 2, 3, L.hair);
      else { p.R(2, 4 + b, 1, 2, L.hair); p.R(13, 4 + b, 1, 2, L.hair); }
    }
    return;
  }
  if (hat === 'souwester') {
    // oilskin storm hat: rounded crown, wide brim, long flap over the neck
    p.R(5, 1 + b, 6, 3, L.cap); p.R(6, 1 + b, 3, 1, L.capLight);
    if (dir === 'down') { p.R(2, 4 + b, 12, 1, L.capDark); p.R(3, 3 + b, 10, 1, L.cap); }
    else if (dir === 'up') { p.R(3, 3 + b, 10, 4, L.cap); p.R(3, 6 + b, 10, 1, L.capDark); }
    else { p.R(2, 4 + b, 5, 1, L.capDark); p.R(7, 3 + b, 6, 1, L.cap); p.R(9, 4 + b, 4, 4, L.cap); p.R(9, 7 + b, 4, 1, L.capDark); }
    return;
  }
  if (hat === 'flat') {
    // flat cap: low crown, short stiff peak
    if (dir === 'down') { p.R(4, 2 + b, 8, 2, L.cap); p.R(5, 2 + b, 4, 1, L.capLight); p.R(4, 4 + b, 8, 1, L.capDark); p.R(3, 3 + b, 1, 2, L.hair); }
    else if (dir === 'up') { p.R(4, 2 + b, 8, 3, L.cap); p.R(4, 4 + b, 8, 1, L.capDark); }
    else { p.R(5, 2 + b, 7, 2, L.cap); p.R(6, 2 + b, 3, 1, L.capLight); p.R(3, 4 + b, 4, 1, L.capDark); p.R(7, 4 + b, 5, 1, L.cap); }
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
  if (L.check) {
    // loud checked jacket: a pixel check over the jacket + sleeves
    for (let y = 9; y < 14; y++) {
      const o = y & 1;
      if (dir === 'down') { p.P(4 + o, y + b, L.check); p.P(10 + o, y + b, L.check); p.P(2 + o, y + b, L.check); p.P(12 + o, y + b, L.check); }
      else if (dir === 'up') for (let x = 2 + o; x < 14; x += 2) p.P(x, y + b, L.check);
      else for (let x = 7 + o; x < 11; x += 2) p.P(x, y + b, L.check);
    }
  }
  if (L.cuffs) {
    // silver-tipped sleeves: the jacket reads as a horseshoe magnet
    if (dir === 'down' || dir === 'up') { p.R(2, 12 + b, 2, 1, L.cuffs); p.R(12, 12 + b, 2, 1, L.cuffs); }
  }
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
  if (L.shades) {
    if (dir === 'down') { p.R(5, 6 + b, 6, 1, L.shades); p.R(5, 7 + b, 2, 1, L.shades); p.R(9, 7 + b, 2, 1, L.shades); p.P(5, 6 + b, '#6a8aa8'); p.P(9, 6 + b, '#6a8aa8'); }
    else if (side) { p.R(4, 6 + b, 3, 2, L.shades); p.P(4, 6 + b, '#6a8aa8'); p.R(7, 6 + b, 2, 1, L.shades); }
  }
  if (L.headset) {
    const hs = L.headset, mic = '#e83c3c';
    if (dir === 'down') {
      p.R(5, 0 + b, 6, 1, hs); p.R(3, 4 + b, 1, 3, hs); p.R(12, 4 + b, 1, 3, hs);
      p.R(4, 7 + b, 1, 1, hs); p.R(5, 8 + b, 2, 1, hs); p.P(7, 8 + b, mic);
    } else if (dir === 'up') {
      p.R(5, 0 + b, 6, 1, hs); p.R(3, 4 + b, 1, 3, hs); p.R(12, 4 + b, 1, 3, hs);
    } else {
      p.R(8, 0 + b, 3, 1, hs); p.R(10, 1 + b, 1, 3, hs); p.R(9, 4 + b, 2, 3, hs);
      p.R(5, 8 + b, 4, 1, hs); p.P(4, 8 + b, mic);
    }
  }
  if (L.clipboard) {
    const cb = L.clipboard;
    if (dir === 'down') { p.R(11, 10 + b, 4, 5, cb); p.R(12, 11 + b, 2, 3, '#f8f4ea'); p.P(12, 12 + b, '#5a5e6a'); p.R(12, 10 + b, 2, 1, '#c8ccd4'); }
    else if (dir === 'up') p.R(12, 10 + b, 1, 4, cb);
    else { p.R(2, 10 + b, 4, 4, cb); p.R(3, 11 + b, 2, 2, '#f8f4ea'); p.P(3, 10 + b, '#c8ccd4'); }
  }
  if (L.medal) {
    if (dir === 'down') { p.P(7, 9 + b, '#2f62b8'); p.P(8, 9 + b, '#c8283c'); p.R(7, 10 + b, 2, 2, L.medal); p.P(7, 10 + b, '#ffe48a'); }
    else if (side) { p.P(5, 9 + b, '#2f62b8'); p.R(4, 10 + b, 2, 2, L.medal); p.P(4, 10 + b, '#ffe48a'); }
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
  if (L.pendant) {
    // brass compass on a chain, a red needle
    if (dir === 'down') { p.P(6, 9 + b, L.pendant); p.P(9, 9 + b, L.pendant); p.R(7, 10 + b, 2, 2, L.pendant); p.P(7, 10 + b, '#e83c3c'); p.P(8, 11 + b, '#f4f4f4'); }
    else if (side) { p.P(5, 9 + b, L.pendant); p.R(4, 10 + b, 2, 2, L.pendant); p.P(4, 10 + b, '#e83c3c'); }
  }
  if (L.beard) {
    if (dir === 'down') { p.R(4, 8 + b, 8, 1, L.beard); p.R(5, 9 + b, 6, 1, L.beard); p.P(3, 7 + b, L.beard); p.P(12, 7 + b, L.beard); p.R(7, 8 + b, 2, 1, '#8a6a5a'); }
    else if (side) { p.R(4, 8 + b, 5, 1, L.beard); p.R(5, 9 + b, 3, 1, L.beard); p.P(8, 7 + b, L.beard); }
  }
  if (L.camera) {
    // big camera on a strap, lens out
    if (dir === 'down') { p.P(5, 9 + b, L.camera); p.P(10, 9 + b, L.camera); p.R(5, 11 + b, 6, 3, L.camera); p.R(7, 11 + b, 2, 2, '#5a6a80'); p.P(7, 11 + b, '#c8ecff'); p.P(10, 11 + b, '#e83c3c'); }
    else if (dir === 'up') p.R(5, 9 + b, 6, 1, L.camera);
    else { p.R(5, 9 + b, 2, 1, L.camera); p.R(3, 11 + b, 4, 3, L.camera); p.R(2, 12 + b, 1, 1, '#5a6a80'); p.P(4, 11 + b, '#c8ecff'); }
  }
  if (L.map) {
    // folded "official" detour map, held out
    if (dir === 'down') { p.R(11, 11 + b, 4, 4, L.map); p.R(12, 12 + b, 2, 1, '#3c8ce8'); p.P(12, 13 + b, '#e83c3c'); p.P(13, 14 + b, '#4c9a54'); p.R(13, 11 + b, 1, 4, '#c8b898'); }
    else if (side) { p.R(1, 11 + b, 4, 3, L.map); p.P(2, 12 + b, '#e83c3c'); p.P(3, 12 + b, '#3c8ce8'); p.R(3, 11 + b, 1, 3, '#c8b898'); }
  }
  if (L.rope) {
    // coil of rope slung over a shoulder
    const rd = L.ropeDark || L.rope;
    if (dir === 'down') { p.R(1, 9 + b, 4, 5, L.rope); p.R(2, 10 + b, 2, 3, rd); p.P(2, 11 + b, L.rope); p.P(4, 14 + b, L.rope); }
    else if (dir === 'up') { p.R(11, 9 + b, 4, 5, L.rope); p.R(12, 10 + b, 2, 3, rd); p.P(13, 11 + b, L.rope); }
    else { p.R(9, 9 + b, 4, 5, L.rope); p.R(10, 10 + b, 2, 3, rd); p.P(11, 11 + b, L.rope); }
  }
  if (L.lantern) {
    // a lit ship's lantern swinging from one hand
    const fr = '#3a3a48';
    if (dir === 'down') { p.P(13, 14 + b, fr); p.R(12, 15 + b, 3, 1, fr); p.R(12, 16 + b, 3, 2, L.lantern); p.P(13, 16 + b, '#fff6c8'); p.R(12, 18 + b, 3, 1, fr); }
    else if (side) { p.R(2, 13 + b, 3, 1, fr); p.R(2, 14 + b, 3, 2, L.lantern); p.P(3, 14 + b, '#fff6c8'); p.R(2, 16 + b, 3, 1, fr); }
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

// ── Non-humanoid looks (same 3 frames × 4 rows; 'left' is mirrored to 'right') ──

// CARRY-ON, a Canada goose: black neck + head, white chinstrap, brown back,
// pale belly, and a tiny red lanyard with a boarding pass
function drawGoose(p, L, dir, frame) {
  const neck = '#1a1a1e', chin = '#f4f4f4', bill = '#34343a', back = L.vest, backD = L.vestDark;
  const belly = L.shirt, mid = '#b8a890', foot = '#2a2a2a', cord = L.lanyard, pass = L.pass, stripe = L.passStripe;
  const b = frame ? -1 : 0;
  const lA = frame === 1, lB = frame === 2;
  if (dir === 'left') {
    // feet (alternate stride)
    p.R(lA ? 7 : 8, 16, 1, 2, foot); p.R(lB ? 11 : 10, 16, 1, 2, foot);
    p.R(lA ? 6 : 7, 18, 2, 1, foot); p.R(lB ? 10 : 9, 18, 2, 1, foot);
    // body: pale breast forward, brown back, dark tail with white undertail
    p.R(5, 10 + b, 9, 6, back); p.R(6, 9 + b, 7, 1, back);
    p.R(5, 12 + b, 4, 4, mid); p.R(6, 14 + b, 6, 2, belly);
    p.R(8, 10 + b, 5, 3, backD); for (let x = 8; x < 13; x += 2) p.P(x, 12 + b, mid);
    p.R(14, 10 + b, 2, 2, neck); p.R(13, 14 + b, 2, 1, chin);
    // neck, head, chinstrap, bill
    p.R(5, 4 + b, 2, 7, neck);
    p.R(3, 2 + b, 5, 3, neck); p.R(4, 1 + b, 3, 1, neck);
    p.R(5, 4 + b, 2, 2, chin);
    p.R(1, 3 + b, 2, 1, bill); p.P(2, 4 + b, bill);
    p.P(4, 2 + b, '#e8e8ec');
    // lanyard + pass
    p.P(5, 7 + b, cord); p.P(6, 8 + b, cord); p.R(4, 8 + b, 2, 3, pass); p.R(4, 8 + b, 2, 1, stripe);
  } else if (dir === 'down') {
    p.R(lA ? 5 : 6, 16 + (lA ? 1 : 0), 1, 2, foot); p.R(lB ? 10 : 9, 16 + (lB ? 1 : 0), 1, 2, foot);
    p.R(lA ? 4 : 5, lA ? 18 : 17, 3, 1, foot); p.R(lB ? 10 : 8, lB ? 18 : 17, 3, 1, foot);
    p.R(4, 10 + b, 8, 6, back); p.R(5, 9 + b, 6, 1, back);
    p.R(3, 11 + b, 1, 4, backD); p.R(12, 11 + b, 1, 4, backD);
    p.R(5, 10 + b, 6, 6, mid); p.R(6, 12 + b, 4, 4, belly);
    p.R(7, 3 + b, 2, 7, neck);
    p.R(6, 1 + b, 4, 4, neck);
    p.R(6, 4 + b, 4, 1, chin); p.P(6, 3 + b, chin); p.P(9, 3 + b, chin);
    p.R(7, 5 + b, 2, 1, bill);
    p.P(6, 2 + b, '#e8e8ec'); p.P(9, 2 + b, '#e8e8ec');
    p.P(6, 9 + b, cord); p.P(9, 9 + b, cord); p.R(7, 10 + b, 2, 3, pass); p.R(7, 10 + b, 2, 1, stripe);
  } else {
    p.R(lA ? 5 : 6, 16, 1, 2, foot); p.R(lB ? 10 : 9, 16, 1, 2, foot);
    p.R(4, 10 + b, 8, 6, back); p.R(5, 9 + b, 6, 1, back);
    p.R(4, 10 + b, 2, 5, backD); p.R(10, 10 + b, 2, 5, backD);
    for (let y = 11; y < 15; y += 2) p.R(6, y + b, 4, 1, backD);
    p.R(6, 15 + b, 4, 1, neck); p.R(6, 14 + b, 4, 1, chin);
    p.R(7, 3 + b, 2, 7, neck); p.R(6, 1 + b, 4, 3, neck);
    p.R(6, 8 + b, 4, 1, cord);
  }
}

// Raccoon: grey coat, black bandit mask, ringed tail
function drawRaccoon(p, L, dir, frame) {
  const fur = L.vest, furL = L.shirt, furD = L.vestDark, mask = '#1a1a22', face = L.skin, ring = '#2a2a32';
  const b = frame ? -1 : 0, lA = frame === 1, lB = frame === 2;
  if (dir === 'left') {
    for (let i = 0; i < 4; i++) p.R(12 + (i >> 1), 7 + i * 2 + b, 3, 2, i % 2 ? ring : '#8a8a94'); // tail
    p.R(lA ? 4 : 5, 15, 2, 3, furD); p.R(lB ? 11 : 10, 15, 2, 3, furD);                          // legs
    p.R(5, 10 + b, 8, 6, fur); p.R(6, 9 + b, 6, 1, fur); p.R(6, 10 + b, 6, 1, furL); p.R(5, 14 + b, 8, 2, furD);
    p.R(1, 8 + b, 6, 5, fur); p.R(0, 11 + b, 2, 2, face); p.P(0, 11 + b, mask);                  // head + snout
    p.R(2, 9 + b, 4, 1, face); p.R(1, 10 + b, 5, 1, mask); p.P(3, 10 + b, '#f8f8f8');
    p.R(4, 6 + b, 2, 2, fur); p.P(4, 6 + b, furD);                                               // ear
  } else if (dir === 'down') {
    for (let i = 0; i < 4; i++) p.R(12, 7 + i * 2 + b, 3, 2, i % 2 ? ring : '#8a8a94');
    p.R(4, lA ? 15 : 14, 2, 3, furD); p.R(10, lB ? 15 : 14, 2, 3, furD);
    p.R(3, 9 + b, 10, 7, fur); p.R(3, 14 + b, 10, 2, furD);
    p.R(4, 6 + b, 8, 6, fur); p.R(4, 5 + b, 2, 1, fur); p.R(10, 5 + b, 2, 1, fur); p.P(4, 5 + b, furD); p.P(11, 5 + b, furD);
    p.R(5, 7 + b, 6, 1, face); p.R(4, 8 + b, 8, 2, mask); p.P(6, 8 + b, '#f8f8f8'); p.P(9, 8 + b, '#f8f8f8');
    p.R(6, 10 + b, 4, 2, face); p.R(7, 10 + b, 2, 1, mask);
  } else {
    p.R(4, lA ? 15 : 14, 2, 3, furD); p.R(10, lB ? 15 : 14, 2, 3, furD);
    p.R(3, 8 + b, 10, 8, fur); p.R(5, 9 + b, 6, 5, furD);
    p.R(5, 4 + b, 6, 5, fur); p.P(5, 3 + b, fur); p.P(10, 3 + b, fur);
    for (let i = 0; i < 3; i++) p.R(7, 14 + i * 2 + b, 2, 2, i % 2 ? '#8a8a94' : ring);           // tail down the back
  }
}

// Harbour seal, lying on the rocks: spotted grey, big dark eyes, flippers
function drawSeal(p, L, dir, frame) {
  const coat = L.vest, coatD = L.vestDark, spot = L.skinDark, belly = L.shirt, eye = '#101014';
  const lift = frame === 1 ? -1 : 0, wave = frame === 2;
  if (dir === 'left') {
    p.R(3, 12, 11, 5, coat); p.R(4, 11, 8, 1, coat); p.R(4, 16, 9, 1, belly); p.R(3, 15, 10, 1, belly);
    p.R(13, 14, 2, 2, coatD); p.R(14, 13, 2, 1, coatD); p.R(14, 16, 2, 1, coatD);        // hind flippers
    p.R(wave ? 5 : 6, wave ? 16 : 17, 3, 1, coatD);                                       // fore flipper
    p.R(1, 9 + lift, 5, 5, coat); p.R(2, 8 + lift, 3, 1, coat); p.R(0, 11 + lift, 1, 2, coatD);
    p.R(1, 10 + lift, 2, 2, eye); p.P(1, 10 + lift, '#e8eef4');
    p.P(0, 12 + lift, eye); p.P(2, 13 + lift, '#d8dce0');
    for (const [x, y] of [[6, 12], [9, 13], [11, 12], [8, 15], [12, 14]]) p.P(x, y, spot);
  } else if (dir === 'down') {
    p.R(2, 12, 12, 6, coat); p.R(3, 11, 10, 1, coat); p.R(4, 16, 8, 2, belly);
    p.R(wave ? 0 : 1, 14, 2, 2, coatD); p.R(wave ? 14 : 13, 14, 2, 2, coatD);             // fore flippers
    p.R(4, 6 + lift, 8, 7, coat); p.R(5, 5 + lift, 6, 1, coat); p.R(4, 11 + lift, 8, 2, '#a4aab0');
    p.R(5, 8 + lift, 2, 2, eye); p.R(9, 8 + lift, 2, 2, eye); p.P(5, 8 + lift, '#e8eef4'); p.P(9, 8 + lift, '#e8eef4');
    p.R(7, 10 + lift, 2, 1, eye); p.P(5, 11 + lift, '#e8eef4'); p.P(10, 11 + lift, '#e8eef4');
    for (const [x, y] of [[3, 13], [12, 13], [4, 15], [11, 16]]) p.P(x, y, spot);
  } else {
    p.R(4, 8, 8, 9, coat); p.R(5, 7, 6, 1, coat); p.R(5, 4 + lift, 6, 4, coat);
    p.R(5, 17, 2, 2, coatD); p.R(9, 17, 2, 2, coatD); p.R(wave ? 2 : 3, 11, 2, 2, coatD); p.R(wave ? 12 : 11, 11, 2, 2, coatD);
    for (const [x, y] of [[6, 9], [9, 11], [7, 14], [10, 15], [6, 5 + lift]]) p.P(x, y, spot);
  }
}

// A lone traffic cone standing on the tile (story blocker): same image every way
function drawCone(p, L) {
  const o = L.vest, oL = '#ffa050', oD = L.vestDark, band = L.shirt;
  p.R(2, 16, 12, 2, L.pants); p.R(2, 16, 12, 1, '#e86a28'); p.R(3, 18, 10, 1, '#8e3a10');   // square base
  for (let y = 4; y < 16; y++) {
    const half = 1 + Math.floor((y - 4) / 2.2);
    p.R(8 - half, y, half * 2, 1, o); p.P(8 - half, y, oL); p.P(7 + half, y, oD);
  }
  p.R(7, 3, 2, 1, o);
  p.R(5, 9, 6, 2, band); p.P(5, 9, '#ffffff'); p.R(10, 9, 1, 2, '#c8ccd4');               // reflective band
  p.R(4, 13, 8, 1, band); p.R(11, 13, 1, 1, '#c8ccd4');
}

// Amsterdam souvenir spinner rack: chrome pole, rows of empty hooks, one SOLD tag
function drawRack(p, L) {
  const chrome = L.vest, chromeD = L.vestDark, hook = L.shirt;
  p.R(4, 18, 8, 1, chromeD); p.R(5, 17, 6, 1, chrome);                      // foot
  p.R(7, 2, 2, 16, chrome); p.R(8, 2, 1, 16, chromeD);                       // pole
  p.R(6, 1, 4, 1, chrome);                                                   // cap
  for (const y of [4, 8, 12]) {
    p.R(2, y, 12, 1, chromeD);                                               // arm
    for (let x = 2; x < 14; x += 3) p.R(x, y + 1, 1, 2, hook);               // empty hooks
  }
  p.R(11, 13, 3, 3, L.belt); p.P(12, 14, '#ffffff');                         // the SOLD tag
}

// Velvet rope: two brass posts, a sagging red rope, a cyan magnet glinting behind
function drawVelvet(p, L) {
  const brass = L.vest, brassD = L.vestDark, rope = L.shirt, ropeD = L.pants;
  if (L.magnet !== false) { p.R(4, 5, 8, 4, L.belt); p.R(5, 6, 6, 2, '#9cf0fa'); p.P(5, 6, '#ffffff'); } // the magnet (behind)
  for (const x of [1, 13]) {
    p.R(x, 7, 2, 11, brass); p.R(x + 1, 7, 1, 11, brassD);
    p.R(x - 1, 17, 4, 2, brassD); p.R(x - 1, 6, 4, 2, brass);
  }
  p.R(3, 9, 10, 1, rope); p.R(4, 10, 8, 1, rope); p.R(6, 11, 4, 1, ropeD);   // sagging rope
}

// The crew's little teal hatchback, roof box + surfboard on top.
// down = front (headlights), up = rear (tail lights), left = side profile.
function drawCar(p, L, dir) {
  const body = L.vest, bodyL = '#4ccac0', bodyD = L.vestDark, glass = L.shirt, tyre = L.pants, chrome = L.belt;
  const board = '#f4e8c8', boardS = '#f06848', box = '#3a3a48', boxL = '#5a5e6a';
  if (dir === 'left') {
    // wheels
    p.R(1, 15, 4, 4, tyre); p.R(11, 15, 4, 4, tyre); p.R(2, 16, 2, 2, chrome); p.R(12, 16, 2, 2, chrome);
    // body: short bonnet (left), tall cabin, chopped hatch (right)
    p.R(0, 11, 16, 5, body); p.R(0, 11, 16, 1, bodyL); p.R(0, 15, 16, 1, bodyD);
    p.R(3, 7, 12, 4, body); p.R(4, 6, 10, 1, body); p.P(2, 9, body); p.R(1, 10, 2, 1, body);
    p.R(3, 8, 4, 3, glass); p.R(8, 8, 5, 3, glass); p.P(3, 8, '#ffffff'); p.R(7, 8, 1, 3, bodyD);
    p.R(7, 12, 1, 3, bodyD); p.R(9, 13, 2, 1, chrome);                                     // door seam + handle
    p.P(0, 12, '#fff6c8'); p.P(15, 12, '#e83c3c'); p.R(0, 14, 2, 1, chrome); p.R(14, 14, 2, 1, chrome);
    // roof box + surfboard overhanging both ends
    p.R(4, 4, 9, 2, box); p.R(4, 4, 9, 1, boxL);
    p.R(0, 2, 16, 2, board); p.P(0, 3, '#e0d0a8'); p.R(1, 2, 14, 1, '#fffaf0'); p.R(3, 3, 10, 1, boardS);
    p.R(5, 4, 1, 1, '#1a1a24'); p.R(11, 4, 1, 1, '#1a1a24');                                // straps
    return;
  }
  const front = dir === 'down';
  // wheels peeking out below the body
  p.R(1, 16, 3, 3, tyre); p.R(12, 16, 3, 3, tyre);
  // body + cabin
  p.R(1, 10, 14, 7, body); p.R(1, 10, 14, 1, bodyL); p.R(1, 16, 14, 1, bodyD);
  p.R(2, 6, 12, 4, body); p.R(3, 5, 10, 1, body);
  p.R(3, 6, 10, 4, glass); p.R(3, 9, 10, 1, '#6aa8c8');
  if (front) {
    p.P(4, 6, '#ffffff'); p.P(5, 7, '#ffffff');
    p.R(2, 12, 3, 2, '#fff6c8'); p.R(11, 12, 3, 2, '#fff6c8'); p.P(2, 12, '#ffffff'); p.P(11, 12, '#ffffff'); // headlights
    p.R(6, 13, 4, 2, '#24242e'); p.R(7, 13, 2, 1, chrome);                                // grille + badge
    p.R(1, 15, 14, 1, chrome);                                                             // bumper
    p.R(0, 8, 2, 2, body); p.R(14, 8, 2, 2, body);                                         // wing mirrors
  } else {
    p.R(6, 7, 4, 1, '#9ad6f0'); p.P(8, 8, '#1a1a24');                                      // rear wiper
    p.R(2, 11, 2, 3, '#e83c3c'); p.R(12, 11, 2, 3, '#e83c3c'); p.P(2, 11, '#ff8a80'); p.P(12, 11, '#ff8a80');
    p.R(5, 13, 6, 2, '#f4f4f4'); p.R(6, 13, 4, 1, '#2a2a34');                              // number plate
    p.R(1, 15, 14, 1, chrome); p.P(3, 17, '#5a5e6a');                                      // bumper + exhaust
  }
  // roof box + surfboard laid lengthwise down the middle
  p.R(4, 2, 8, 3, box); p.R(4, 2, 8, 1, boxL);
  p.R(6, 0, 4, 6, board); p.R(7, 0, 2, 6, boardS); p.R(6, 0, 1, 6, '#fffaf0');
  p.R(4, 3, 8, 1, '#1a1a24');                                                              // strap
}

// The medina cat: a ginger tabby, tail up, trotting
function drawCat(p, L, dir, frame) {
  const fur = L.vest, furD = L.vestDark, chest = L.shirt, eye = '#3a8a3a', nose = '#e88a8a';
  const b = frame ? -1 : 0, lA = frame === 1, lB = frame === 2;
  if (dir === 'left') {
    p.R(3, lA ? 17 : 16, 2, 3, furD); p.R(10, lB ? 17 : 16, 2, 3, furD);           // legs
    p.R(5, lB ? 17 : 16, 2, 3, fur); p.R(12, lA ? 17 : 16, 2, 3, fur);
    p.R(3, 11 + b, 11, 6, fur); p.R(4, 15 + b, 9, 2, chest);
    for (const x of [6, 9, 12]) p.R(x, 11 + b, 1, 3, furD);                       // stripes
    p.R(13, 6 + b, 2, 6, fur); p.R(14, 4 + b, 2, 3, fur); p.P(15, 4 + b, furD);   // tail up
    p.R(0, 8 + b, 6, 6, fur); p.P(1, 7 + b, fur); p.P(4, 7 + b, fur); p.P(1, 6 + b, furD); p.P(4, 6 + b, furD);
    p.R(1, 10 + b, 1, 1, eye); p.P(0, 12 + b, nose); p.R(1, 12 + b, 3, 2, chest);
  } else if (dir === 'down') {
    p.R(4, lA ? 17 : 16, 2, 3, fur); p.R(10, lB ? 17 : 16, 2, 3, fur);
    p.R(4, 11 + b, 8, 6, fur); p.R(6, 12 + b, 4, 5, chest);
    p.R(12, 9 + b, 2, 4, fur); p.R(13, 6 + b, 2, 3, fur);
    p.R(4, 5 + b, 8, 7, fur); p.R(4, 4 + b, 2, 1, fur); p.R(10, 4 + b, 2, 1, fur); p.P(4, 3 + b, furD); p.P(11, 3 + b, furD);
    p.R(6, 4 + b, 1, 2, furD); p.R(9, 4 + b, 1, 2, furD);
    p.R(5, 8 + b, 2, 1, eye); p.R(9, 8 + b, 2, 1, eye); p.P(7, 10 + b, nose); p.P(8, 10 + b, nose);
    p.R(6, 10 + b, 1, 1, chest); p.R(9, 10 + b, 1, 1, chest);
  } else {
    p.R(4, lA ? 17 : 16, 2, 3, furD); p.R(10, lB ? 17 : 16, 2, 3, furD);
    p.R(4, 10 + b, 8, 7, fur); for (const y of [11, 13, 15]) p.R(5, y + b, 6, 1, furD);
    p.R(7, 3 + b, 2, 7, fur); p.P(7, 2 + b, furD);                                  // tail straight up
    p.R(5, 5 + b, 6, 5, fur); p.P(5, 4 + b, furD); p.P(10, 4 + b, furD);
  }
}

// A Frigiliana blue door in its whitewashed frame: an arched top, two panels,
// a brass (or saffron) knocker. painted: flat paint on stone, no depth.
function drawDoor(p, L) {
  const frameC = L.shirt, frameD = L.skinDark, paint = L.vest, paintD = L.vestDark, knock = L.belt;
  p.R(1, 1, 14, 19, frameC); p.R(1, 19, 14, 1, frameD);                     // whitewashed jamb
  p.R(3, 4, 10, 15, paint); p.R(4, 3, 8, 1, paint); p.R(5, 2, 6, 1, paint); // arched door
  if (L.painted) {
    p.R(3, 4, 10, 15, 'rgba(244,240,230,0.25)');
    p.R(4, 10, 8, 1, paintD);
    p.P(10, 11, knock);
    return;
  }
  p.R(3, 4, 1, 15, paintD); p.R(12, 4, 1, 15, paintD);
  p.R(5, 5, 6, 5, paintD); p.R(5, 12, 6, 5, paintD);                        // panels
  p.R(6, 6, 4, 3, paint); p.R(6, 13, 4, 3, paint);
  p.R(10, 10, 2, 2, knock); p.P(10, 10, '#ffffff');                         // knocker
  p.R(3, 18, 10, 1, '#c8bca4');                                             // step
}

// A cyan story magnet resting on the ground (Chapter 7, Rabat): it bobs a pixel
function drawMagnetCapsule(p, L, dir, frame) {
  const b = frame === 1 ? -1 : 0;
  p.R(3, 17, 10, 2, 'rgba(0,0,0,0.25)');
  p.R(3, 8 + b, 10, 8, L.skin); p.R(3, 8 + b, 10, 1, L.hair); p.R(3, 15 + b, 10, 1, L.skinDark);
  p.R(4, 9 + b, 8, 3, L.belt); p.R(5, 10 + b, 2, 1, L.skin); p.R(9, 10 + b, 2, 1, L.skin);
  p.R(5, 12 + b, 6, 2, L.vest); p.P(4, 9 + b, '#ffffff');
  if (frame === 2) { p.P(13, 6, '#ffffff'); p.P(12, 5, '#9cf0fa'); }
}

const CREATURES = { goose: drawGoose, magnet: drawMagnetCapsule, raccoon: drawRaccoon, seal: drawSeal, cone: drawCone, car: drawCar, rack: drawRack, velvet: drawVelvet, cat: drawCat, door: drawDoor };

export function makeCharacterSheet(lookKey) {
  const L = LOOKS[lookKey] || LOOKS.youssef;
  const [sheet, sctx] = makeCanvas(CHAR_W * 3, CHAR_H * 4);
  const creature = L.kind ? CREATURES[L.kind] : null;
  DIRS.forEach((dir, row) => {
    for (let f = 0; f < 3; f++) {
      const [fc, fctx] = makeCanvas(CHAR_W, CHAR_H);
      const drawDir = dir === 'right' ? 'left' : dir;
      if (creature) creature(painter(fctx), L, drawDir, f);
      else drawCharacter(painter(fctx, 0, L.short ? 1 : 0), L, drawDir, f);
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
  const hd = hdVehicleCanvas('plane'); if (hd) return hd;
  return sprite(24, 16, (p) => {
    p.R(2, 7, 20, 3, '#f4f6fa'); p.R(19, 6, 4, 4, '#f4f6fa'); p.R(20, 7, 2, 1, '#2a4a8a');
    p.R(9, 2, 5, 5, '#d8dce6'); p.R(9, 10, 5, 5, '#d8dce6');
    p.R(1, 4, 3, 4, '#e84848'); p.R(4, 8, 14, 1, '#2f62b8');
  });
}

// Chunky side-view teal hatchback (surfboard on the roof) for the road-trip Fly transition
export function makeCar() {
  const hd = hdVehicleCanvas('car'); if (hd) return hd;
  return sprite(24, 16, (p) => {
    const body = '#2aa8a0', bodyL = '#4ccac0', bodyD = '#1a7a74', glass = '#9ad6f0';
    // surfboard strapped over a roof box, nose poking past the windscreen
    p.R(1, 1, 22, 2, '#f4e8c8'); p.R(2, 1, 20, 1, '#fffaf0'); p.R(4, 2, 15, 1, '#f06848'); p.P(23, 2, '#e0d0a8');
    p.R(7, 3, 10, 2, '#3a3a48'); p.R(7, 3, 10, 1, '#5a5e6a'); p.P(9, 3, '#1a1a24'); p.P(15, 3, '#1a1a24');
    // cabin: upright hatch at the back (left), raked windscreen at the front (right)
    p.R(3, 5, 14, 4, body); p.R(17, 6, 1, 3, body); p.R(18, 7, 1, 2, body);
    p.R(4, 6, 5, 3, glass); p.R(10, 6, 6, 3, glass); p.R(16, 7, 1, 2, glass);
    p.P(10, 6, '#ffffff'); p.P(11, 6, '#e8f6ff'); p.R(9, 6, 1, 3, bodyD);
    // lower body
    p.R(1, 9, 22, 4, body); p.R(1, 9, 22, 1, bodyL); p.R(1, 12, 22, 1, bodyD);
    p.R(9, 10, 1, 2, bodyD); p.R(11, 10, 2, 1, '#c8ccd4');
    p.R(22, 10, 2, 1, '#fff6c8'); p.R(0, 10, 1, 2, '#e83c3c');                       // head/tail lights
    p.R(0, 12, 3, 1, '#c8ccd4'); p.R(21, 12, 3, 1, '#c8ccd4');                       // bumpers
    // wheels
    for (const x of [3, 16]) { p.R(x, 11, 5, 5, '#24242e'); p.R(x + 1, 12, 3, 3, '#c8ccd4'); p.P(x + 2, 13, '#5a5e6a'); }
  });
}

// The coastal train for the Ride transition (Chapter 4: Nice → Barcelona):
// a cream-and-terracotta two-car regional with a sunlit window band
export function makeTrain() {
  const hd = hdVehicleCanvas('train'); if (hd) return hd;
  return sprite(48, 16, (p) => {
    const body = '#f4ead4', bodyD = '#d8c8a8', stripe = '#c8642a', glass = '#8acaf0', roof = '#8a8e9a';
    for (const x0 of [0, 25]) {
      p.R(x0 + 1, 2, 22, 1, roof); p.R(x0, 3, 23, 9, body); p.R(x0, 11, 23, 1, bodyD);
      p.R(x0, 9, 23, 1, stripe);
      for (let x = x0 + 2; x < x0 + 21; x += 5) { p.R(x, 4, 4, 4, glass); p.P(x, 4, '#ffffff'); }
      for (const w of [x0 + 3, x0 + 17]) { p.R(w, 12, 4, 3, '#2a2a34'); p.R(w + 1, 13, 2, 1, '#8a8e9a'); }
    }
    p.R(23, 5, 2, 5, '#5a5e6a');                                     // the gangway between cars
    p.R(46, 4, 2, 5, body); p.R(47, 5, 1, 3, glass); p.R(46, 9, 2, 2, stripe); // the cab's nose
    p.P(47, 10, '#fff6c8');                                          // headlight
    p.R(2, 1, 6, 1, '#5a5e6a');                                      // pantograph
  });
}

/**
 * RIVAL FATE, the Summer '26 Guardian: a 32×32 battle sprite for the duel
 * screen. A hooded shadow in a tattered cloak, glowing eyes, a crimson-gold
 * scarf whipping in the wind, ringed by lightning and torn calendar pages.
 * frame 0/1 flickers the aura (the duel screen can alternate them).
 */
export function makeRivalSprite(frame = 0) {
  const hd = hdDuelistCanvas('rival_fate', frame); if (hd) return hd;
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

  // EL ARQUITECTO — an old master builder before his unfinished façade: a
  // spire of dripping stone behind him, a set square in one hand, the 4×4 square
  el_arquitecto(p, f) {
    const stone = '#d8c098', stoneD = '#b89c70', stoneL = '#f0dcb4', ochre = '#c8963a', ochreD = '#9a6e24';
    const shirt = '#f4f0e8', skin = '#e0b088', skinD = '#b88a62', beret = '#2a2a34', grey = '#c8c8d0';
    // the spire behind: stacked "dripping sandcastle" tiers + a crane at the tip
    for (let y = 2; y < 32; y++) {
      const half = Math.min(7, 1 + Math.floor(y / 4));
      p.R(24 - half, y, half * 2, 1, y % 4 === 0 ? stoneD : stone);
      if (y % 4 === 1) { p.P(24 - half, y, stoneL); p.P(24 + half - 1, y + 1, stoneD); }
    }
    p.R(23, 0, 2, 3, '#f2c23e'); p.P(23 + f, 0, '#ffe48a');
    line(p, 24, 1, 31, 1, '#e86a2a'); p.R(30, 1, 1, 4, '#8a8e9a');   // a crane boom (still building)
    // the magic square carved in the stone (four rows of glints)
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) p.P(20 + c * 2, 18 + r * 2, (r + c + f) % 3 ? stoneD : '#8a6a3a');
    // body: ochre waistcoat over a white shirt, dust on the knees
    p.R(5, 24, 3, 7, '#4a4038'); p.R(11, 24, 3, 7, '#4a4038');
    p.R(4, 30, 4, 2, '#2a1e18'); p.R(11, 30, 4, 2, '#2a1e18');
    p.R(4, 13, 11, 11, shirt); p.R(5, 13, 9, 10, ochre); p.R(9, 13, 1, 10, ochreD);
    p.P(7, 16, '#f2c23e'); p.P(7, 19, '#f2c23e');                     // waistcoat buttons
    p.R(2, 14, 3, 7, shirt); p.R(2, 21, 3, 2, skin);                  // left arm
    p.R(15, 14, 3, 5, shirt); p.R(16, 18, 2, 2, skin);                // right arm, raised
    // the set square (wooden triangle) in the right hand
    line(p, 17, 17, 17, 9, '#a8742a'); line(p, 17, 9, 12 - f, 14, '#a8742a'); line(p, 12 - f, 14, 17, 17, '#a8742a');
    // head: grey hair, round glasses, charcoal beret
    duelHead(p, 5, 6, skin, skinD);
    p.R(4, 7, 1, 4, grey); p.R(13, 7, 1, 4, grey);
    p.R(6, 8, 2, 1, '#2a2a34'); p.R(10, 8, 2, 1, '#2a2a34'); p.P(8, 8, '#2a2a34');
    p.R(4, 3, 10, 3, beret); p.R(5, 2, 8, 1, beret); p.P(12, 1, beret); p.R(5, 5, 8, 1, '#4a4a58');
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

  // LAB MATE — the researcher: glasses, burgundy scarf, notebook, a whiteboard of maths behind
  lab_mate(p, f) {
    const jacket = '#3a3a4a', jacketL = '#52526a', jacketD = '#26262f', scarf = '#8f1d2c', scarfL = '#b03a48';
    const skin = '#e8b890', skinD = '#c09068', hair = '#3a2a20';
    // whiteboard with scribbled equations
    p.R(1, 2, 12, 11, '#f4f6f8'); p.R(1, 13, 12, 1, '#a8b0bc'); p.R(0, 1, 14, 1, '#8a929e');
    p.R(3, 4, 4, 1, '#3c6cc0'); p.R(8, 4, 3, 1, '#3c6cc0'); p.R(3, 6, 7, 1, '#c84a4a');
    p.R(3, 8, 2, 1, '#3a3a48'); p.R(6, 8, 5, 1, '#3a3a48'); p.R(4, 10, 6, 1, '#4c9a54');
    p.P(11, 10 - f, '#c84a4a');
    // body: dark jacket over a cream shirt
    p.R(11, 15, 3, 7, jacketD); p.R(18, 15, 3, 7, jacketD);                 // arms
    p.R(10, 13, 12, 18, jacket); p.R(15, 13, 2, 18, '#f4f0e8'); p.R(10, 13, 2, 18, jacketL); p.R(20, 13, 2, 18, jacketD);
    // notebook + pen held up
    p.R(19, 17, 6, 7, '#2f62b8'); p.R(20, 18, 4, 5, '#f8f4ea'); p.R(20, 19, 3, 1, '#9aa0aa'); p.R(20, 21, 2, 1, '#9aa0aa');
    p.R(19, 22, 2, 2, skin); line(p, 25, 16 + f, 23, 20, '#f2c23e');
    p.R(8, 22, 3, 3, skin);
    // scarf: wrapped twice, one tail hanging
    p.R(11, 12, 10, 3, scarf); p.R(11, 12, 10, 1, scarfL); p.R(12, 15, 3, 7, scarf); p.R(12, 15, 1, 7, scarfL);
    for (let y = 16; y < 22; y += 2) p.R(12, y, 3, 1, '#6a1420');
    // head, tousled hair, round glasses with a glint
    duelHead(p, 12, 5, skin, skinD);
    p.R(11, 2, 10, 4, hair); p.R(12, 1, 7, 1, hair); p.P(20, 6, hair); p.P(11, 6, hair); p.P(13 + f, 1, hair);
    p.R(12, 7, 3, 2, '#cfe6f8'); p.R(17, 7, 3, 2, '#cfe6f8'); p.R(15, 7, 2, 1, '#2a2a34');
    p.P(12, 7, '#2a2a34'); p.P(19, 7, '#2a2a34'); p.P(14, 8, '#1a1a24'); p.P(18, 8, '#1a1a24');
    p.P(12 + f * 5, 7, '#ffffff');
  },

  // DEE & LAY — Team Layover's baggage handlers, CARRY-ON the goose out front
  dee_lay(p, f) {
    const orange = '#f07828', orangeD = '#c05a10', yellow = '#e8e030', yellowD = '#b0a818', refl = '#dfe8ee';
    const navy = '#1e2a5a', navyD = '#121a3a';
    // LAY (tall, right): yellow hi-vis vest, headset, arms folded
    p.R(19, 12, 11, 20, yellow); p.R(19, 12, 2, 20, '#f4ee70'); p.R(28, 12, 2, 20, yellowD);
    p.R(23, 12, 3, 20, navy);
    p.R(19, 19, 11, 2, refl); p.R(19, 25, 11, 2, refl); p.R(23, 19, 3, 2, '#b8c0c8');
    p.R(20, 17, 9, 3, yellowD); p.R(20, 17, 9, 1, yellow);                  // folded arms
    p.R(21, 18, 2, 1, '#a87048'); p.R(26, 18, 2, 1, '#a87048');
    duelHead(p, 20, 4, '#a87048', '#85552f');
    p.R(20, 0, 8, 4, '#1a1410'); p.R(21, 0, 6, 1, '#2a2018');               // high-top
    p.R(19, 5, 1, 3, '#2a2a34'); p.R(28, 5, 1, 3, '#2a2a34'); p.R(20, 3, 8, 1, '#2a2a34');
    p.R(20, 8, 3, 1, '#2a2a34'); p.P(23, 8, f ? '#ff6060' : '#e83c3c');     // mic (on air)
    // DEE (short, left): orange vest, navy cap, clipboard raised
    p.R(2, 17, 11, 15, orange); p.R(2, 17, 2, 15, '#ff9a50'); p.R(11, 17, 2, 15, orangeD);
    p.R(6, 17, 3, 15, navy);
    p.R(2, 22, 11, 2, refl); p.R(2, 27, 11, 2, refl); p.R(6, 22, 3, 2, '#b8c0c8');
    p.R(0, 18, 2, 6, orange); p.R(0, 24, 2, 1, '#d8a878');
    p.R(7, 14 - f, 6, 8, '#b8854a'); p.R(8, 15 - f, 4, 6, '#f8f4ea');      // clipboard
    for (let y = 16; y < 21; y += 2) p.R(8, y - f, 3, 1, '#7a7e8a');
    p.R(9, 14 - f, 2, 1, '#c8ccd4'); p.R(10, 21 - f, 2, 2, '#d8a878');
    duelHead(p, 3, 9, '#d8a878', '#b0845a');
    p.R(2, 6, 10, 3, navy); p.R(3, 5, 8, 1, navy); p.R(1, 8, 11, 1, navyD); p.R(6, 6, 2, 1, orange);
    p.R(2, 9, 1, 4, '#5a2a1a');
    // CARRY-ON the goose, front and centre, lanyard swinging
    const gy = f ? 1 : 0;
    p.R(11, 23, 11, 9, '#8a7a68'); p.R(12, 22, 9, 1, '#8a7a68');          // body
    p.R(11, 23, 3, 9, '#6a5a4a'); p.R(19, 23, 3, 9, '#6a5a4a');            // folded wings
    for (let y = 25; y < 31; y += 2) { p.P(12, y, '#8a7a68'); p.P(20, y, '#8a7a68'); }
    p.R(14, 25, 5, 7, '#b8a890'); p.R(15, 27, 3, 5, '#e8e0d0');            // pale breast
    p.R(15, 13 + gy, 3, 10 - gy, '#1a1a1e');                               // long black neck
    p.R(13, 8 + gy, 7, 5, '#1a1a1e'); p.R(14, 7 + gy, 5, 1, '#1a1a1e');    // head
    p.R(14, 11 + gy, 5, 2, '#f4f4f4'); p.P(13, 10 + gy, '#f4f4f4'); p.P(19, 10 + gy, '#f4f4f4'); // chinstrap
    p.R(15, 13 + gy, 3, 1, '#34343a');                                     // bill
    p.P(14, 9 + gy, '#e8e8ec'); p.P(18, 9 + gy, '#e8e8ec');                // eye glints
    p.P(14, 17, '#c8283c'); p.P(18, 17, '#c8283c'); p.P(14, 18, '#c8283c'); p.P(18, 18, '#c8283c');
    p.R(14 + f, 19, 4, 5, '#f4f4f4'); p.R(14 + f, 19, 4, 1, '#2f62b8'); p.R(15 + f, 21, 2, 1, '#7a7e8a'); // boarding pass
  },

  // THE BAR JUDGE — Nanaimo's sternest pastry critic: toque, robe, medal, scorecard
  bar_judge(p, f) {
    const robe = '#6a1e30', robeL = '#8a2c42', robeD = '#46121e', gold = '#f2c23e', goldL = '#ffe48a';
    const skin = '#f0c8a0', skinD = '#c89c74';
    // judge's robe, gold-trimmed
    for (let y = 13; y <= 31; y++) {
      const half = Math.min(11, 6 + Math.floor((y - 13) * 0.3));
      p.R(16 - half, y, half * 2, 1, robe);
      p.R(16 - half, y, 2, 1, robeL); p.R(16 + half - 2, y, 2, 1, robeD);
    }
    p.R(12, 13, 8, 18, '#f8f0e0'); p.R(12, 13, 8, 1, '#ffffff'); p.R(12, 20, 8, 1, '#e0d4c0'); // apron
    p.R(11, 13, 1, 18, gold); p.R(20, 13, 1, 18, gold);
    // gold medal on a ribbon
    p.P(14, 13, '#2f62b8'); p.P(15, 14, '#2f62b8'); p.P(17, 13, '#c8283c'); p.P(16, 14, '#c8283c');
    p.R(14, 15, 4, 4, gold); p.R(15, 16, 2, 2, goldL); p.P(14, 15, goldL);
    // plate with a three-layer Nanaimo bar
    p.R(1, 19, 10, 2, '#f4f6f8'); p.R(2, 21, 8, 1, '#c8ccd4');
    p.R(3, 15, 6, 2, '#3a2214'); p.R(3, 17, 6, 1, '#f2d070'); p.R(3, 18, 6, 1, '#6a3e1e'); p.P(4, 15, '#5a3a24');
    p.R(8, 21, 3, 2, skin);
    // scorecard raised (flips between 6 and 9… stern either way)
    p.R(24, 8, 7, 9, '#ffffff'); p.R(24, 8, 7, 1, '#c8283c'); p.R(26, 17, 2, 5, '#8a6a3a');
    p.R(26, 10, 3, 1, '#1a1a24'); p.R(26, 10, 1, 5, '#1a1a24'); p.R(26, 14, 3, 1, '#1a1a24'); p.R(28, f ? 10 : 12, 1, 3, '#1a1a24'); p.R(26, 12, 3, 1, '#1a1a24');
    p.R(25, 20, 3, 2, skin);
    // head: grey hair, half-moon glasses, furrowed brow, flat mouth; tall toque
    duelHead(p, 12, 6, skin, skinD);
    p.R(11, 8, 1, 3, '#c8c8d0'); p.R(20, 8, 1, 3, '#c8c8d0');
    p.R(13, 7, 2, 1, '#5a5a64'); p.R(17, 7, 2, 1, '#5a5a64');                // brows
    p.R(13, 9, 2, 1, '#2a2a34'); p.R(17, 9, 2, 1, '#2a2a34'); p.R(15, 9, 2, 1, '#2a2a34');
    p.R(14, 11, 4, 1, '#9a6a50');
    p.R(12, 0, 8, 5, '#ffffff'); p.R(11, 1, 10, 3, '#ffffff'); p.R(12, 4, 8, 2, '#f0f0f0'); p.R(13, 1, 2, 3, '#e8e8ee');
    p.R(12, 5, 8, 1, '#d8d8e0');
  },

  // COX BAY LOCAL — beanie, grey hoodie, shades, board under one arm, coffee in the other
  local3(p, f) {
    const hood = '#7a8a98', hoodL = '#94a4b2', hoodD = '#5a6878', beanie = '#e8b030', beanieD = '#b08018';
    const skin = '#d8a070', skinD = '#b07a4e', hair = '#d8b878';
    // a sliver of grey Cox Bay surf behind
    p.R(0, 26, 32, 6, '#4a6a7a'); p.R(0, 26, 32, 1, '#6a8a9a');
    for (let x = (f ? 2 : 0); x < 32; x += 6) p.R(x, 26, 3, 1, '#d8e8ee');
    // shortboard planted upright behind the right shoulder
    p.R(23, 2, 6, 25, '#f4e8c8'); p.R(24, 1, 4, 1, '#f4e8c8'); p.R(25, 0, 2, 1, '#f4e8c8');
    p.R(25, 1, 2, 26, '#2ab0c8'); p.R(28, 3, 1, 23, '#d8c8a0');
    // hoodie body + wetsuit legs
    p.R(11, 23, 3, 8, '#1a1a22'); p.R(17, 23, 3, 8, '#1a1a22');
    p.R(9, 12, 13, 12, hood); p.R(9, 12, 2, 12, hoodL); p.R(20, 12, 2, 12, hoodD);
    p.R(12, 18, 7, 4, hoodD); p.R(13, 18, 5, 1, hood);                     // kangaroo pocket
    p.R(14, 12, 1, 4, '#e8e8ec'); p.R(17, 12, 1, 4, '#e8e8ec');            // drawstrings
    p.R(6, 13, 3, 8, hood); p.R(5, 20, 4, 4, '#f4f4f4'); p.R(5, 20, 4, 1, '#c84a3a'); p.R(6, 21, 2, 2, skin); // coffee cup
    if (f) { p.P(6, 18, '#e8eef4'); p.P(7, 16, '#e8eef4'); } else { p.P(7, 18, '#e8eef4'); p.P(6, 16, '#e8eef4'); } // steam
    p.R(22, 14, 3, 6, hood); p.R(23, 19, 2, 2, skin);
    // head: sun-bleached hair poking out of a mustard beanie, shades
    duelHead(p, 12, 5, skin, skinD);
    p.R(11, 6, 1, 4, hair); p.R(20, 6, 1, 4, hair); p.P(12, 9, hair);
    p.R(11, 1, 10, 5, beanie); p.R(11, 5, 10, 1, beanieD); p.R(15, 0, 2, 1, beanie);
    for (let x = 12; x < 20; x += 2) p.R(x, 2, 1, 3, beanieD);
    p.R(12, 7, 8, 2, '#1a1a24'); p.P(13 + f * 4, 7, '#6a8aa8');
    p.R(14, 10, 3, 1, skinD);
  },

  // THE MAGNETIST — Keeper of Magnetic Hill: wild silver hair, brass goggles,
  // a giant horseshoe magnet crackling, iron filings drifting up the field lines
  magnetist(p, f) {
    const red = '#e8383c', redL = '#ff6a6a', redD = '#b0202c', silver = '#d8dce6', silverD = '#9aa0aa';
    const skin = '#f0c8a0', skinD = '#c89c74', hair = '#e8ecf4', hairD = '#b8bcc8', brass = '#e8b84a';
    // field lines looping out from the poles (dotted, they crawl between frames)
    for (let i = 0; i < 9; i++) {
      if ((i + f) % 2) continue;
      p.P(31 - ((i > 4 ? 8 - i : i) >> 2), 4 + i, '#7ab8e0');                     // field loop
    }
    // spark arcing between the tips
    const spark = f ? [[23, 2], [24, 0], [26, 2], [27, 0]] : [[23, 0], [25, 2], [26, 0], [27, 2]];
    for (let i = 0; i + 1 < spark.length; i++) line(p, spark[i][0], spark[i][1], spark[i + 1][0], spark[i + 1][1], '#ffe48a');
    // iron filings drifting up toward it
    for (const [x, y] of f ? [[29, 19], [26, 22]] : [[28, 21], [30, 17]]) p.R(x, y, 1, 2, '#5a5e6a');
    // lab coat in deep magnet red with silver lapels
    const coat = '#9a1e2e', coatL = '#b8303e', coatD = '#6a1220';
    for (let y = 13; y <= 31; y++) {
      const half = Math.min(10, 5 + Math.floor((y - 13) * 0.3));
      p.R(15 - half, y, half * 2, 1, coat);
      p.R(15 - half, y, 2, 1, coatL); p.R(15 + half - 2, y, 2, 1, coatD);
    }
    p.R(12, 13, 6, 18, silver); p.R(14, 13, 2, 18, '#f4f6fa');
    p.R(11, 13, 1, 9, silverD); p.R(18, 13, 1, 9, silverD);
    // compass pendant
    p.P(13, 14, brass); p.P(16, 14, brass); p.R(13, 15, 4, 4, brass); p.R(14, 16, 2, 2, '#f4f0e0'); p.P(14, 16, '#e83c3c'); p.P(15, 17, '#3a3a48');
    // arms: left flung out mid-explanation, right gripping the magnet
    p.R(3, 14 - f, 4, 3, coat); p.R(3, 14 - f, 4, 1, coatL); p.R(1, 13 - f, 3, 3, skin); p.P(1, 12 - f, skin);
    p.R(3, 16 - f, 1, 1, silver);
    p.R(19, 16, 4, 3, coat); p.R(19, 18, 4, 1, silver);
    // the giant horseshoe magnet held up, poles to the sky (dark rim keeps it off the coat)
    const rim = '#2a1420';
    p.R(20, 1, 5, 17, rim); p.R(26, 1, 5, 17, rim); p.R(20, 13, 11, 6, rim);
    p.R(21, 4, 3, 10, red); p.R(27, 4, 3, 10, red); p.R(21, 4, 1, 10, redL); p.R(29, 4, 1, 10, redD);
    p.R(22, 14, 7, 3, red); p.R(21, 13, 2, 2, red); p.R(28, 13, 2, 2, red); p.R(23, 16, 5, 1, redD); p.R(22, 14, 2, 1, redL);
    p.R(21, 2, 3, 2, silver); p.R(27, 2, 3, 2, silver); p.P(21, 2, '#ffffff'); p.P(27, 2, '#ffffff'); p.P(23, 3, silverD); p.P(29, 3, silverD);
    p.R(23, 16, 4, 3, skin); p.P(23, 18, skinD);                                 // fist round the bend
    // head, goggles pushed up into an explosion of silver hair
    duelHead(p, 11, 5, skin, skinD);
    p.R(13, 10, 4, 1, '#9a6a50'); p.P(17, 9, '#9a6a50');                       // grin
    p.R(9, 1, 12, 4, hair); p.R(8, 3, 2, 4, hair); p.R(20, 3, 2, 4, hair);
    p.P(9, 0, hair); p.P(13, 0, hair); p.P(17, 0, hair); p.P(7, 2 + f, hair); p.P(22, 2 - f, hair); p.P(7, 6, hair); p.P(22, 6, hair);
    p.R(10, 2, 2, 1, hairD); p.R(16, 1, 2, 1, hairD); p.P(9, 5, hairD); p.P(20, 5, hairD);
    p.R(10, 4, 10, 1, '#5a3a24');
    p.R(11, 3, 3, 3, brass); p.R(16, 3, 3, 3, brass); p.P(12, 4, '#9ad6f0'); p.P(17, 4, '#9ad6f0'); p.P(11, 3, '#fff0b0'); p.P(16, 3, '#fff0b0');
  },

  // THE COLLECTOR — cream linen suit, panama hat, a jeweller's loupe in one
  // eye, a velvet tray of other people's magnets held out like a menu
  // DIRECTOR STANDBY — a gate agent at the counter: navy jacket, silver hair
  // pinned up, red scarf, a boarding pass held between two fingers; the
  // shot clock glowing over her shoulder
  standby(p, f) {
    const navy = '#1a2448', navyL = '#2a3a6a', navyD = '#0e1630', skin = '#e8c0a0', skinD = '#c09878';
    const hair = '#c8ccd8', hairD = '#9aa0b0', scarf = '#c8283c', scarfL = '#e85060', gold = '#c8a040';
    p.R(23, 1, 8, 6, '#0a0a12'); p.R(24, 2, 2, 4, f ? '#ff3a2a' : '#ff5a3c'); p.R(27, 2, 2, 4, f ? '#ff3a2a' : '#ff5a3c'); // the clock
    for (let y = 15; y <= 31; y++) {
      const half = Math.min(10, 6 + Math.floor((y - 15) * 0.3));
      p.R(15 - half, y, half * 2, 1, navy);
      p.R(15 - half, y, 2, 1, navyL); p.R(15 + half - 2, y, 2, 1, navyD);
    }
    p.R(13, 15, 4, 8, '#f4f4f4'); p.R(12, 15, 1, 7, navyD); p.R(17, 15, 1, 7, navyD);
    p.R(10, 14, 10, 3, scarf); p.R(10, 14, 10, 1, scarfL); p.R(16, 17, 3, 5, scarf);       // scarf, knotted to one side
    p.R(19, 24, 3, 1, gold); p.R(8, 18, 2, 2, gold);                                        // wings pin
    // head: calm, eyes half-lidded
    p.R(11, 5, 8, 8, skin); p.R(11, 12, 8, 1, skinD);
    p.R(12, 8, 2, 1, '#2a2a34'); p.R(16, 8, 2, 1, '#2a2a34'); p.R(12, 7, 2, 1, skinD); p.R(16, 7, 2, 1, skinD);
    p.R(14, 11, 2, 1, '#a85a5a');
    p.R(10, 2, 10, 4, hair); p.R(10, 5, 2, 4, hair); p.R(18, 5, 2, 3, hair); p.R(13, 0, 5, 3, hair); p.R(14, 0, 3, 1, hairD); // the bun
    p.R(11, 3, 8, 1, hairD);
    // right hand up with a boarding pass (it tilts on frame 1)
    p.R(22, 18, 4, 4, navy); p.R(24, 15, 3, 3, skin);
    p.R(24, 10 + f, 7, 5, '#f4f0e8'); p.R(24, 10 + f, 7, 1, '#c8283c'); p.R(25, 12 + f, 3, 1, '#2a2a34'); p.R(29, 12 + f, 1, 2, '#2a2a34');
  },
  // LT. FINAL CALL — in person at last: peaked cap, moustache, headset mic,
  // a handheld radio up to his mouth
  final_call(p, f) {
    const navy = '#1c2440', navyL = '#2e3a62', skin = '#d8a878', skinD = '#b0845a', stache = '#3a2418', gold = '#f2c23e';
    for (let y = 16; y <= 31; y++) {
      const half = Math.min(11, 7 + Math.floor((y - 16) * 0.3));
      p.R(15 - half, y, half * 2, 1, navy); p.R(15 - half, y, 2, 1, navyL);
    }
    p.R(4, 16, 5, 2, gold); p.R(21, 16, 5, 2, gold);                                        // epaulettes
    p.R(12, 16, 6, 8, '#d8dce6'); p.R(14, 17, 2, 7, '#1a1a24');                             // shirt + tie
    p.R(6, 21, 3, 3, '#c8ccd4'); p.P(7, 22, gold);                                          // badge
    duelHead(p, 11, 7, skin, skinD);
    p.R(11, 7, 8, 1, '#1a1a24');                                                            // brow
    p.R(12, 11, 6, 2, stache); p.P(11, 12, stache); p.P(18, 12, stache);
    p.R(10, 2, 10, 5, navy); p.R(12, 1, 6, 1, navy); p.R(10, 2, 10, 1, navyL); p.R(10, 6, 10, 1, '#e8e8ee');
    p.R(10, 7, 10, 1, '#0e0e14'); p.R(14, 3, 3, 2, gold);                                   // cap, visor, badge
    p.R(19, 8, 1, 5, '#3a3a48'); p.R(17, 12, 3, 1, '#3a3a48');                              // headset mic
    p.R(22, 12 - f, 4, 7, '#2a2a34'); p.R(23, 10 - f, 1, 2, '#2a2a34'); p.P(24, 13 - f, f ? '#5fe07a' : '#ff5a3c'); // radio
    p.R(21, 18, 4, 3, skin);
  },
  collector(p, f) {
    const linen = '#e8dcc0', linenL = '#f8f0dc', linenD = '#bfae8a', band = '#2a2a34', shirt = '#9ad0e8';
    const skin = '#f0c8a0', skinD = '#c89c74', hair = '#c8c0b0', gold = '#f2c23e', velvet = '#6a1e3a', velvetD = '#46122a';
    // glass vault shelves behind (faint grid of tiny magnets)
    for (let y = 2; y < 12; y += 4) {
      p.R(22, y + 3, 10, 1, '#8ab0c8');
      for (let x = 23; x < 31; x += 3) p.R(x, y + 1, 2, 2, ['#e85a5a', '#5ab0e8', '#f2c23e', '#5ad06a'][(x + y) % 4]);
    }
    // suit: broad linen jacket, pale-blue shirt, gold pocket chain
    for (let y = 14; y <= 31; y++) {
      const half = Math.min(10, 6 + Math.floor((y - 14) * 0.3));
      p.R(15 - half, y, half * 2, 1, linen);
      p.R(15 - half, y, 2, 1, linenL); p.R(15 + half - 2, y, 2, 1, linenD);
    }
    p.R(13, 14, 4, 10, shirt); p.R(14, 14, 2, 9, '#c8e8f8');
    p.R(12, 14, 1, 8, linenD); p.R(17, 14, 1, 8, linenD);                       // lapels
    p.R(14, 16, 2, 6, velvet);                                                   // tie
    p.R(19, 22, 1, 1, gold); p.R(20, 23, 2, 1, gold); p.P(22, 22, gold);         // watch chain
    // left hand up, pinching a magnet to the light
    p.R(4, 15 - f, 4, 4, linen); p.R(4, 15 - f, 4, 1, linenL);
    p.R(3, 12 - f, 3, 3, skin); p.R(2, 10 - f, 3, 3, '#e85a5a'); p.P(3, 10 - f, '#ffa0a0');
    // right arm forward with the velvet tray of stolen magnets
    p.R(19, 19, 4, 3, linen);
    p.R(17, 21, 12, 3, velvetD); p.R(17, 21, 12, 1, velvet);
    for (let i = 0; i < 4; i++) p.R(18 + i * 3, 20, 2, 2, ['#5ab0e8', '#f2c23e', '#5ad06a', '#e88a3a'][(i + f) % 4]);
    // head: neat silver hair, raised eyebrow, the loupe
    duelHead(p, 11, 5, skin, skinD);
    p.R(13, 10, 4, 1, '#9a6a50');                                                // thin smile
    p.R(10, 4, 10, 2, hair); p.P(10, 6, hair); p.P(19, 6, hair);
    p.R(15, 6, 3, 3, band); p.R(16, 7, 1, 1, '#d8f0ff'); p.P(18, 9, gold);      // loupe
    p.R(12, 6, 2, 1, '#5a4a3a');                                                 // the eyebrow
    // panama hat with a black band
    p.R(8, 3, 14, 1, linen); p.R(7, 3, 1, 1, linenD); p.R(22, 3, 1, 1, linenD);
    p.R(10, 0, 10, 3, linen); p.R(10, 2, 10, 1, band); p.R(11, 0, 8, 1, linenL);
  },

  // OLD LANTERN — the Wreckers' leader: yellow sou'wester, navy coat, grey
  // beard, a ship's lantern swinging out on its bail, fog rolling past
  old_lantern(p, f) {
    const navy = '#1e2a48', navyL = '#2e3e66', navyD = '#121a30', oil = '#f2c23e', oilL = '#ffe48a', oilD = '#c89a1c';
    const skin = '#e8b890', skinD = '#c09068', beard = '#c0c0c8', beardD = '#8a8a94', frame = '#3a3a48';
    // warm glow behind the lantern (faint, under the outline cut)
    const lx = f ? 3 : 5;
    p.R(lx - 3, 14, 12, 12, 'rgba(255,216,74,0.12)'); p.R(lx - 1, 16, 8, 8, 'rgba(255,216,74,0.14)');
    // long navy oilskin coat
    for (let y = 12; y <= 31; y++) {
      const half = Math.min(10, 6 + Math.floor((y - 12) * 0.25));
      p.R(16 - half, y, half * 2, 1, navy);
      p.R(16 - half, y, 2, 1, navyL); p.R(16 + half - 2, y, 2, 1, navyD);
    }
    p.R(15, 16, 2, 15, navyD); for (let y = 18; y < 30; y += 4) p.P(13, y, '#c8a868');      // toggles
    // right arm tucked; left arm out holding the lantern on its bail
    p.R(22, 14, 3, 8, navy); p.R(22, 21, 3, 2, skin);
    p.R(8, 14, 3, 5, navy); p.R(8, 18, 3, 2, skin);
    line(p, 9, 19, lx + 2, 21, frame);
    p.R(lx, 21, 5, 1, frame); p.R(lx + 1, 20, 3, 1, frame);                                 // cap
    p.R(lx, 22, 5, 6, frame); p.R(lx + 1, 22, 3, 5, '#ffd84a'); p.R(lx + 2, 23, 1, 3, '#fff6c8'); p.R(lx, 28, 5, 1, frame);
    // head: weathered face, grey beard, sou'wester with the neck flap
    duelHead(p, 12, 6, skin, skinD);
    p.R(13, 7, 2, 1, beardD); p.R(17, 7, 2, 1, beardD);                                    // bushy brows
    p.R(11, 10, 10, 3, beard); p.R(12, 13, 8, 2, beard); p.R(14, 15, 4, 1, beard); p.R(14, 10, 4, 1, beardD);
    p.R(14, 11, 4, 1, '#8a5a4a');
    p.R(9, 9, 3, 6, oil); p.R(20, 9, 3, 6, oil); p.R(9, 14, 3, 1, oilD); p.R(20, 14, 3, 1, oilD); // flaps
    p.R(11, 1, 10, 5, oil); p.R(12, 0, 8, 1, oil); p.R(12, 1, 4, 1, oilL); p.R(11, 4, 10, 1, oilD);
    p.R(8, 5, 16, 2, oil); p.R(8, 6, 16, 1, oilD); p.P(8, 5, oilL);                           // brim
    // fog wisps drifting across the hem
    for (const [x, y, w] of f ? [[0, 25, 9], [20, 28, 11], [6, 30, 12]] : [[2, 26, 8], [22, 27, 10], [9, 30, 11]]) {
      p.R(x, y, w, 1, 'rgba(220,228,236,0.75)'); p.R(x + 2, y - 1, w - 4, 1, 'rgba(220,228,236,0.5)');
    }
  },

  // WRECKER DECKHAND — striped jersey, red toque, rope coil, a "borrowed" cone
  wrecker(p, f) {
    const navy = '#1e2a48', navyD = '#121a30', white = '#f4f4f4', red = '#a82a2a', redL = '#c84a4a', redD = '#7a1a1a';
    const skin = '#d8a070', skinD = '#b07a4e', rope = '#d8c08a', ropeD = '#a8905a';
    // legs + boots
    p.R(11, 24, 4, 7, '#4a4a3a'); p.R(17, 24, 4, 7, '#4a4a3a'); p.R(10, 30, 5, 2, '#2a2a2a'); p.R(17, 30, 5, 2, '#2a2a2a');
    // striped jersey
    p.R(9, 12, 14, 12, navy);
    for (let y = 13; y < 24; y += 3) p.R(9, y, 14, 1, white);
    p.R(21, 12, 2, 12, navyD);
    // rope coil over the left shoulder, a loose end trailing
    ring(p, 9, 16, 4, rope); ring(p, 9, 16, 3, ropeD); ring(p, 9, 16, 2, rope);
    line(p, 6, 19, 4, 26 + f, rope); p.P(4, 27 + f, ropeD);
    // right arm hoisting a traffic cone
    p.R(23, 13, 3, 6, navy); p.P(23, 15, white); p.P(24, 18, white); p.R(23, 18, 3, 2, skin);
    const cy = 16 - f;
    for (let y = 0; y < 12; y++) { const half = 1 + Math.floor(y / 3); p.R(26 - half, cy + y - 10, half * 2, 1, '#f07828'); }
    p.R(23, cy - 4, 6, 2, white); p.R(22, cy + 1, 8, 2, '#c8501a');
    // head: stubble, red toque
    duelHead(p, 12, 5, skin, skinD);
    p.R(12, 9, 8, 2, '#9a7458'); p.R(14, 9, 4, 1, '#7a4a3a');
    p.R(11, 1, 10, 5, red); p.R(11, 4, 10, 2, redD); p.R(13, 2, 3, 1, redL); p.R(15, 0, 2, 1, red);
    for (let x = 12; x < 21; x += 2) p.P(x, 5, red);
    p.P(11, 7, '#4a2a1a'); p.P(20, 7, '#4a2a1a');
  },

  // LEAF-PEEPER — raising a big camera at the foliage, plaid scarf, a maple leaf falling
  peeper(p, f) {
    const olive = '#7a8a4a', oliveL = '#94a45e', oliveD = '#5a6a34', skin = '#e8b890', skinD = '#c09068';
    const red = '#c83a2a', gold = '#e8c040', cam = '#2a2a34', camL = '#4a4a58';
    // a falling maple leaf (drifts and flips)
    const [lx, ly] = f ? [25, 9] : [27, 4];
    const leaf = f ? '#e8702a' : '#c83a2a';
    p.R(lx, ly, 3, 3, leaf); p.P(lx + 1, ly - 1, leaf); p.P(lx - 1, ly + 1, leaf); p.P(lx + 3, ly + 1, leaf); p.P(lx + 1, ly + 3, '#6a3e22');
    p.P(3, 2 + f * 3, '#f2b43a'); p.P(29, 22 - f, '#e8702a');
    // legs + boots
    p.R(11, 24, 4, 7, '#3a4a6a'); p.R(17, 24, 4, 7, '#3a4a6a'); p.R(10, 30, 5, 2, '#6a3a1a'); p.R(17, 30, 5, 2, '#6a3a1a');
    // olive field jacket with pockets
    p.R(9, 13, 14, 11, olive); p.R(9, 13, 2, 11, oliveL); p.R(21, 13, 2, 11, oliveD);
    p.R(11, 19, 4, 3, oliveD); p.R(17, 19, 4, 3, oliveD); p.R(15, 13, 2, 11, oliveD);
    // plaid scarf: red with a gold weave, one tail hanging
    p.R(10, 11, 12, 3, red); for (let x = 11; x < 22; x += 3) p.R(x, 11, 1, 3, gold); p.R(10, 12, 12, 1, '#8a2420');
    p.R(18, 14, 3, 6, red); p.R(19, 14, 1, 6, gold); p.R(18, 17, 3, 1, '#8a2420');
    // both arms up, camera at the eye (shutter press on frame 1)
    p.R(6, 10, 4, 6, olive); p.R(22, 10, 4, 6, olive); p.R(22, 10, 4, 1, oliveL);
    duelHead(p, 12, 4, skin, skinD);
    p.R(9, 5, 14, 6, cam); p.R(9, 5, 14, 1, camL); p.R(11, 4, 4, 1, cam);                  // body + prism
    p.R(13, 6, 6, 5, '#5a6a80'); p.R(14, 7, 4, 3, '#1a1a24'); p.P(14, 7, '#c8ecff');        // big lens
    p.R(8, 7, 2, 3, skin); p.R(22, 7, 2, 3, skin);                                          // hands on the body
    p.R(19, 4 - f, 2, 1, '#e83c3c');                                                        // shutter button
    if (f) { p.P(16, 2, '#ffffff'); p.P(15, 1, '#fff6c8'); p.P(17, 1, '#fff6c8'); }         // flash glint
    // bucket hat
    p.R(12, 0, 8, 3, '#4a6a3a'); p.R(10, 3, 12, 1, '#34502a'); p.R(13, 0, 4, 1, '#6a8a54');
  },
};

/** True if the id has a hand-drawn 32×32 battle sprite (else use makeTrainerBattleSprite). */
export function hasDuelistSprite(id) { return !!DUELIST_DRAW[id]; }

// ═══ LT. FINAL CALL — airport-police officer on a flickering departures screen ═══
const FONT3 = {
  A: ['.X.', 'X.X', 'XXX', 'X.X', 'X.X'], C: ['.XX', 'X..', 'X..', 'X..', '.XX'], D: ['XX.', 'X.X', 'X.X', 'X.X', 'XX.'],
  E: ['XXX', 'X..', 'XX.', 'X..', 'XXX'], F: ['XXX', 'X..', 'XX.', 'X..', 'X..'], I: ['XXX', '.X.', '.X.', '.X.', 'XXX'],
  L: ['X..', 'X..', 'X..', 'X..', 'XXX'], N: ['XX.', 'X.X', 'X.X', 'X.X', 'X.X'], T: ['XXX', '.X.', '.X.', '.X.', '.X.'],
  Y: ['X.X', 'X.X', '.X.', '.X.', '.X.'], '.': ['...', '...', '...', '...', '.X.'], '·': ['...', '...', '.X.', '...', '...'],
};
function text3(ctx, str, x, y, color, clipX0 = -1e9, clipX1 = 1e9) {
  ctx.fillStyle = color;
  for (let i = 0; i < str.length; i++) {
    const g = FONT3[str[i]];
    const gx = x + i * 4;
    if (!g || gx + 3 < clipX0 || gx > clipX1) continue;
    for (let r = 0; r < 5; r++) for (let c = 0; c < 3; c++) {
      if (g[r][c] === 'X' && gx + c >= clipX0 && gx + c <= clipX1) ctx.fillRect(gx + c, y + r, 1, 1);
    }
  }
}

/**
 * LT. FINAL CALL on a departures screen: 64×48, amber name plate, the
 * officer (peaked cap, moustache, stern brow), scanlines, a red DELAYED
 * ticker scrolling along the bottom and an occasional flicker/glitch.
 * Pass an increasing frame number (e.g. Math.floor(t * 8)).
 */
export function makeFinalCallScreen(frame = 0) {
  const W = 64, H = 48;
  const fr = Math.max(0, Math.floor(frame)) | 0;
  const [c, ctx] = makeCanvas(W, H);
  const p = painter(ctx);
  // bezel + screen
  p.R(0, 0, W, H, '#1a1a22'); p.R(0, 0, W, 1, '#3a3a48'); p.R(0, H - 1, W, 1, '#0e0e14');
  p.R(2, 2, W - 4, H - 4, '#0a1020');
  ctx.fillStyle = 'rgba(40,80,140,0.25)'; ctx.fillRect(2, 10, W - 4, 28);
  // name plate
  p.R(2, 2, W - 4, 7, '#2a1a08');
  text3(ctx, 'LT. FINAL CALL', 5, 3, (fr >> 2) % 6 === 5 ? '#ffe08a' : '#f8b030');
  // the officer (left/centre)
  const ox = 8, oy = 10;
  const navy = '#1c2440', navyL = '#2e3a62', skin = '#d8a878', skinD = '#b0845a', stache = '#3a2418', gold = '#f2c23e';
  p.R(ox + 1, oy + 20, 24, 8, navy); p.R(ox + 1, oy + 20, 24, 1, navyL);          // shoulders
  p.R(ox + 1, oy + 20, 4, 2, gold); p.R(ox + 21, oy + 20, 4, 2, gold);            // epaulettes
  p.R(ox + 10, oy + 20, 6, 8, '#d8dce6'); p.R(ox + 12, oy + 21, 2, 7, '#1a1a24'); // shirt + tie
  p.R(ox + 4, oy + 24, 3, 3, '#c8ccd4'); p.P(ox + 5, oy + 25, gold);             // badge
  p.R(ox + 7, oy + 7, 12, 12, skin); p.R(ox + 7, oy + 17, 12, 2, skinD); p.R(ox + 6, oy + 10, 1, 4, skinD); p.R(ox + 19, oy + 10, 1, 4, skinD);
  p.R(ox + 9, oy + 9, 3, 1, '#1a1a24'); p.R(ox + 14, oy + 9, 3, 1, '#1a1a24');    // stern brows
  p.P(ox + 11, oy + 10, '#1a1a24'); p.P(ox + 14, oy + 10, '#1a1a24');
  p.R(ox + 10, oy + 11, 2, 1, '#1a1a24'); p.R(ox + 14, oy + 11, 2, 1, '#1a1a24'); // eyes
  p.R(ox + 12, oy + 12, 2, 2, skinD);                                             // nose
  p.R(ox + 9, oy + 14, 8, 2, stache); p.P(ox + 8, oy + 15, stache); p.P(ox + 17, oy + 15, stache);
  p.R(ox + 11, oy + 16, 4, 1, '#8a4a3a');
  p.R(ox + 5, oy + 1, 16, 5, navy); p.R(ox + 7, oy, 12, 1, navy); p.R(ox + 6, oy + 1, 14, 1, navyL); // peaked cap
  p.R(ox + 5, oy + 5, 16, 1, '#e8e8ee');                                          // hat band
  p.R(ox + 6, oy + 6, 14, 2, '#0e0e14'); p.R(ox + 7, oy + 6, 6, 1, '#3a3a48');    // visor
  p.R(ox + 11, oy + 2, 4, 3, gold); p.P(ox + 12, oy + 2, '#ffe48a');             // cap badge
  // departures column (right)
  const rx = 38;
  for (let r = 0; r < 5; r++) {
    const y = 12 + r * 5;
    p.R(rx, y, 4, 2, '#e8a028'); p.R(rx + 6, y, 10 - (r % 3) * 2, 2, '#f8b030');
    const late = r === 1 || r === 3;
    p.R(rx + 18, y, 4, 2, late ? ((fr >> 1) % 2 ? '#ff5050' : '#a82020') : '#5ad06a');
  }
  // DELAYED ticker
  p.R(2, 39, W - 4, 7, '#3a0a0e'); p.R(2, 39, W - 4, 1, '#c8283c');
  const msg = 'DELAYED · DELAYED · ';
  const span = msg.length * 4;
  const off = (fr * 2) % span;
  for (let k = -1; k < 3; k++) text3(ctx, msg, 4 - off + k * span, 40, '#ff4848', 3, W - 4);
  // scanlines + flicker / glitch
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  for (let y = 3; y < H - 2; y += 2) ctx.fillRect(2, y, W - 4, 1);
  if (fr % 9 === 4) {
    const gy = 12 + ((fr * 7) % 22);
    const band = ctx.getImageData(2, gy, W - 6, 3);
    ctx.putImageData(band, 4, gy);
    ctx.fillStyle = 'rgba(120,200,255,0.18)'; ctx.fillRect(2, gy, W - 4, 3);
  }
  if (fr % 13 === 7) { ctx.fillStyle = 'rgba(255,255,255,0.10)'; ctx.fillRect(2, 2, W - 4, H - 4); }
  ctx.fillStyle = 'rgba(255,255,255,0.06)'; ctx.fillRect(2, 2 + ((fr * 3) % (H - 6)), W - 4, 2); // rolling bar
  return c;
}

/**
 * Battle sprite for any overworld look (route travellers): the walking
 * sheet's front frame at 2×, cropped to a 32×32 waist-up portrait.
 * frame 1 is the mid-step frame for the two-frame idle.
 */
export function makeTrainerBattleSprite(look, frame = 0) {
  const hd = hdDuelistCanvas(look, frame); if (hd) return hd;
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
/**
 * Director Standby on every screen in the Arena (Chapter 5): the same bezel
 * as Lt. Final Call's card, her portrait, a GROUND STOP ticker.
 */
export function makeStandbyScreen(frame = 0) {
  const W = 64, H = 48;
  const fr = Math.max(0, Math.floor(frame)) | 0;
  const [c, ctx] = makeCanvas(W, H);
  const p = painter(ctx);
  p.R(0, 0, W, H, '#1a1a22'); p.R(0, 0, W, 1, '#3a3a48'); p.R(0, H - 1, W, 1, '#0e0e14');
  p.R(2, 2, W - 4, H - 4, '#100a12');
  ctx.fillStyle = 'rgba(160,40,60,0.18)'; ctx.fillRect(2, 10, W - 4, 28);
  p.R(2, 2, W - 4, 7, '#2a0a10');
  text3(ctx, 'DIRECTOR STANDBY', 4, 3, '#e8dce0');
  // her portrait, still (she barely moves)
  const face = makeDuelistSprite('standby', 0);
  ctx.drawImage(face, 4, 8, 32, 32);
  // the boards behind her: every row red
  const rx = 38;
  for (let r = 0; r < 5; r++) {
    const y = 12 + r * 5;
    p.R(rx, y, 4, 2, '#8a8e9a'); p.R(rx + 6, y, 10 - (r % 3) * 2, 2, '#c8ccd4');
    p.R(rx + 18, y, 4, 2, (fr >> 1) % 2 ? '#ff5050' : '#a82020');
  }
  p.R(2, 39, W - 4, 7, '#3a0a0e'); p.R(2, 39, W - 4, 1, '#c8283c');
  const msg = 'GROUND STOP · GROUND STOP · ';
  const span = msg.length * 4;
  const off = (fr * 2) % span;
  for (let k = -1; k < 3; k++) text3(ctx, msg, 4 - off + k * span, 40, '#ff4848', 3, W - 4);
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  for (let y = 3; y < H - 2; y += 2) ctx.fillRect(2, y, W - 4, 1);
  ctx.fillStyle = 'rgba(255,255,255,0.05)'; ctx.fillRect(2, 2 + ((fr * 3) % (H - 6)), W - 4, 2);
  return c;
}

export function makeDuelistSprite(id, frame = 0) {
  const hd = hdDuelistCanvas(id, frame); if (hd) return hd;
  const draw = DUELIST_DRAW[id];
  if (!draw) return makeRivalSprite(frame);
  const f = frame ? 1 : 0;
  return sprite(32, 32, (p) => draw(p, f), [14, 12, 22]);
}

// ═══ HD FACADE HELPERS ═══
declareUniverse('duelist', [...Object.keys(DUELIST_DRAW), 'rival_fate']);

/**
 * A registered duellist (js/game/art/duelists.js) as a canvas for the duel
 * screen, or null. frame 0/1 = the two-frame idle of the old sprites.
 * The canvas carries .hd = { pivot, bounds, pxPerA, pose } so the fight
 * stage can place it by its feet instead of its pixel size.
 */
export function hdDuelistCanvas(id, frame = 0, { pose = 'rest', pxPerA = 1 } = {}) {
  const spec = artDuelist(id);
  if (!spec) return null;
  const s = bake(spec, { frame: frame ? 1 : 0, raster: 64 * pxPerA, extra: { pose, id } });
  s.canvas.hd = { pivot: s.pivot, bounds: s.bounds, pxPerA: s.pxPerA, pose, id };
  return s.canvas;
}
/** Every pose of a registered duellist at a target height in device px: { pose: canvas } (null if none). */
export function duelistPoses(id, heightPx = 480) {
  const spec = artDuelist(id);
  if (!spec) return null;
  const pxPerA = heightPx / spec.size[1];
  const out = {};
  for (const pose of spec.poses) out[pose] = hdDuelistCanvas(id, 0, { pose, pxPerA });
  return out;
}
/** A registered vehicle (js/game/art/transit.js) baked at the requested device pixels per A, or null. */
export function hdVehicleCanvas(id, pxPerA = 1) {
  const spec = artVehicle(id);
  if (!spec) return null;
  const s = bake(spec, { raster: 64 * pxPerA, extra: { id } });
  s.canvas.hd = { pivot: s.pivot, bounds: s.bounds, pxPerA: s.pxPerA, id };
  return s.canvas;
}
/**
 * One standing frame of a look, for menus, the HUD face and the duel's
 * player figure. Registered art comes back at `raster` per tile (canvas
 * 64×80 A cell + padding, .hd metadata); otherwise the 16×20 legacy frame.
 */
export function lookFrameCanvas(look, dir = 'down', frame = 0, { raster = 128 } = {}) {
  const L = LOOKS[look];
  const spec = artLook(look, L && L.kind);
  const row = Math.max(0, DIRS.indexOf(dir));
  if (spec) {
    const sh = bakeSheet(spec, { raster, look: L || null, key: look });
    const cell = sh.cells[row][Math.min(frame, sh.cells[row].length - 1)];
    const [c, ctx] = makeCanvas(cell.sw, cell.sh);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(sh.canvas, cell.sx, cell.sy, cell.sw, cell.sh, 0, 0, cell.sw, cell.sh);
    c.hd = { pivot: cell.pivot, bounds: cell.bounds, pxPerA: cell.pxPerA, look, dir };
    return c;
  }
  const sheetCanvas = makeCharacterSheet(look);
  const [c, ctx] = makeCanvas(CHAR_W, CHAR_H);
  ctx.drawImage(sheetCanvas, Math.min(frame, 2) * CHAR_W, row * CHAR_H, CHAR_W, CHAR_H, 0, 0, CHAR_W, CHAR_H);
  return c;
}
