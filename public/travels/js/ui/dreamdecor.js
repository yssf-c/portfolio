// ═══════════════════════════════════════════════
// DREAM DECOR — Chapter 6's scenery layer (renderer
// setDecor): the five dreams' strange skies and the
// fridge glowing at night. Drawn in world pixels with
// fillRect only, in the game's procedural pixel style.
//
//   createDreamDecor({ player }) → decor
//   decor.set({ fridge?, ball?, fateAt? })   what to show right now
//     fridge  the house fridge glows (a dream is waiting)
//     ball    the ball still lies on the dark court (dream 5)
//   Per map (view.map): dream_coxbay (whales across a starry sky, Fate a
//   dot on the horizon), dream_hopewell (the sea hanging overhead, the
//   lighthouse with Fate on top, the car driving itself along the seabed
//   road), dream_amsterdam (a canal upside down across the top of the view,
//   bicycles riding it; Fate on the bridge crossed last), dream_tangier
//   (the far shore across the strait, swapped), arena (the ball).
// ═══════════════════════════════════════════════

import { COXBAY_ROWS, HOPEWELL_LIGHT, amsterdamGraph } from '../game/maps/dreams.js';
import { NEWYORK_DREAM } from '../game/dreams.js';

const TILE = 16;
const hash = (a, b) => { let h = (a * 374761393 + b * 668265263) >>> 0; h = ((h ^ (h >>> 13)) * 1274126177) >>> 0; return (h >>> 0) / 4294967296; };
const rect = (g, c, x, y, w, h) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); };

function whale(g, x, y, s, t) {
  const tail = Math.sin(t * 2) > 0 ? -2 : 2;
  rect(g, '#2a3f7a', x, y, 22 * s, 7 * s);
  rect(g, '#2a3f7a', x + 3 * s, y - 2 * s, 14 * s, 2 * s);
  rect(g, '#9fb4ea', x + 2 * s, y + 5 * s, 16 * s, 2 * s);
  rect(g, '#2a3f7a', x - 5 * s, y + (1 + tail) * s, 5 * s, 3 * s);
  rect(g, '#eef3ff', x + 18 * s, y + 2 * s, 1 * s, 1 * s);
}

function starSky(g, v, rows, t) {
  for (let y = v.y0; y <= v.y1; y++) {
    if (y < 0 || y >= rows) continue;
    for (let x = v.x0; x <= v.x1; x++) {
      const px = x * TILE, py = y * TILE;
      rect(g, y < 2 ? '#0b0f33' : '#121a4c', px, py, TILE, TILE);
      for (let k = 0; k < 2; k++) {
        const h = hash(x * 3 + k, y * 7 + k);
        if (h < 0.55) continue;
        const tw = (Math.sin(t * (1 + h * 3) + h * 40) + 1) / 2;
        rect(g, tw > 0.5 ? '#ffffff' : '#9aa8ff', px + Math.floor(hash(x, y + k) * 15), py + Math.floor(hash(y, x + k) * 15), 1, 1);
      }
    }
  }
}

export function createDreamDecor({ player = () => null } = {}) {
  let opts = { fridge: false, ball: false };
  const crossed = []; // Amsterdam: bridge tiles stepped on, in order
  const amsGraph = amsterdamGraph();
  const isBridge = (x, y) => amsGraph.bridges.some((b) => b.x === x && b.y === y);
  let lastBridge = null;

  const decor = {
    set(o = {}) { opts = { ...opts, ...o }; if (o.reset) { crossed.length = 0; lastBridge = null; } },

    ground(g, v, t) {
      if (v.map === 'house' && opts.fridge) {
        const a = 0.18 + 0.12 * Math.sin(t * 2.2);
        g.fillStyle = `rgba(156,240,250,${a.toFixed(3)})`;
        g.fillRect(10 * TILE - 6, 2 * TILE - 4, TILE + 12, TILE + 12);
      }
      if (v.map === 'dream_coxbay') starSky(g, v, 4, t);
      if (v.map === 'dream_hopewell') {
        // the car drives itself along the seabed road, back and forth
        const span = 12 * TILE;
        const u = (t * 22) % (span * 2);
        const x = TILE + (u < span ? u : span * 2 - u);
        const y = 18 * TILE + 3;
        rect(g, '#3a6fd8', x, y + 3, 22, 7);
        rect(g, '#5a8ae0', x + 4, y, 13, 5);
        rect(g, '#cfe8ff', x + 6, y + 1, 4, 3);
        rect(g, '#cfe8ff', x + 11, y + 1, 4, 3);
        rect(g, '#1b2742', x + 3, y + 9, 4, 4);
        rect(g, '#1b2742', x + 15, y + 9, 4, 4);
        // the playlist: notes rising off the roof
        const n = Math.floor(t * 2) % 3;
        rect(g, '#f2c23e', x + 8 + n * 3, y - 4 - n * 2, 2, 2);
      }
      if (v.map === 'arena' && opts.ball) {
        const b = NEWYORK_DREAM.ball;
        const bob = Math.round(Math.abs(Math.sin(t * 1.5)));
        rect(g, '#1b1208', b.x * TILE + 4, b.y * TILE + 12, 8, 2);
        rect(g, '#d8743a', b.x * TILE + 4, b.y * TILE + 4 - bob, 8, 8);
        rect(g, '#6a3a1a', b.x * TILE + 7, b.y * TILE + 4 - bob, 1, 8);
        rect(g, '#6a3a1a', b.x * TILE + 4, b.y * TILE + 7 - bob, 8, 1);
      }
    },

    figures(t, map) {
      if (map === 'dream_hopewell') return [{ id: 'dream_fate', look: 'fate', dir: 'down', x: HOPEWELL_LIGHT.x, y: HOPEWELL_LIGHT.y - 1, frame: 0 }];
      if (map === 'dream_amsterdam') {
        const p = player();
        if (p) {
          const on = isBridge(p.x, p.y) ? `${p.x},${p.y}` : null;
          if (on && on !== crossed[crossed.length - 1]) crossed.push(on);
          if (!on && crossed.length) lastBridge = crossed[crossed.length - 1];
        }
        if (lastBridge) { const [x, y] = lastBridge.split(',').map(Number); return [{ id: 'dream_fate', look: 'fate', dir: 'down', x, y, frame: 0 }]; }
      }
      return [];
    },

    air(g, v, t) {
      if (v.map === 'dream_coxbay') {
        // whales swim the sky; Fate, a dot on the horizon
        for (let k = 0; k < 3; k++) {
          const w = COXBAY_ROWS[0].length * TILE + 80;
          const x = ((t * (9 + k * 4) + k * 260) % w) - 60;
          whale(g, x, 10 + k * 18 + Math.sin(t * 0.7 + k) * 3, k === 1 ? 2 : 1, t + k);
        }
        rect(g, '#05060f', 40 * TILE + 7, 3 * TILE + 10, 2, 3);
      }
      if (v.map === 'dream_hopewell') {
        // the lighthouse (over the lantern post) and the sea hanging overhead
        const lx = HOPEWELL_LIGHT.x * TILE, ly = HOPEWELL_LIGHT.y * TILE;
        rect(g, '#f4f0e8', lx + 3, ly - 18, 10, 30);
        rect(g, '#c8483c', lx + 3, ly - 8, 10, 4);
        rect(g, '#f2c23e', lx + 4, ly - 22, 8, 4);
        rect(g, '#2f6fb8', v.ox, v.oy, v.w, 10);
        for (let i = 0; i < 8; i++) {
          const x = v.ox + ((i * 53 + t * 30) % v.w);
          rect(g, '#8cc8f0', x, v.oy + 10 + ((t * 60 + i * 17) % 40), 1, 3);
        }
      }
      if (v.map === 'dream_tangier') {
        // across the strait, the other shore: white houses where Spain should be
        const y = 15 * TILE + 4;
        for (let i = 0; i < 17; i++) {
          const h = 4 + Math.floor(hash(i, 5) * 6);
          rect(g, '#f4efe4', i * TILE + 2, y - h, 10, h);
          rect(g, '#2a6f9a', i * TILE + 5, y - h + 2, 2, 2);
        }
      }
    },

    top(g, v, t) {
      if (v.map === 'dream_amsterdam') {
        // the canals run overhead: an upside-down canal with bicycles on it
        rect(g, '#1d5a6a', v.ox, v.oy, v.w, 18);
        rect(g, '#6aa8b4', v.ox, v.oy + 17, v.w, 2);
        for (let i = 0; i < 4; i++) {
          const x = v.ox + ((i * 97 + t * (14 + i * 3)) % (v.w + 30)) - 15;
          const y = v.oy + 3;
          rect(g, '#1b2742', x, y, 4, 4); rect(g, '#1b2742', x + 10, y, 4, 4);
          rect(g, '#c8483c', x + 2, y + 4, 10, 1);
          rect(g, '#f4f0e8', x + 6, y + 5, 2, 5);
        }
      }
    },
  };
  return decor;
}
