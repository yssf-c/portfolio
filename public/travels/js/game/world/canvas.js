// ═══════════════════════════════════════════════
// WORLD CANVAS — the tile grid + drawing helpers every
// world pass shares. Pure (no DOM).
//
// `createCanvas(W, H)` returns the grid and shape helpers.
// `canvas.at(tx, ty)` returns the SAME helper API translated by
// (tx, ty): town builders are written in their own local tile
// coordinates (the coordinates of the original 192×104 map), and the
// region module only decides where the town sits in the big world.
// ═══════════════════════════════════════════════

import { G, O, isWaterGround } from '../tiles.js';

// Cheap deterministic per-tile hash in [0,1)
export function tileHash(x, y, salt = 0) {
  let h = (x * 374761393 + y * 668265263 + salt * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function createCanvas(W, H) {
  const ground = new Uint8Array(W * H).fill(G.DEEP);
  const objects = new Uint8Array(W * H);
  const buildings = [];
  const base = { W, H, ground, objects, buildings };

  function api(tx, ty) {
    const inB = (x, y) => x + tx >= 0 && y + ty >= 0 && x + tx < W && y + ty < H;
    const i = (x, y) => (y + ty) * W + (x + tx);
    const getG = (x, y) => (inB(x, y) ? ground[i(x, y)] : G.DEEP);
    const setG = (x, y, t) => { if (inB(x, y)) ground[i(x, y)] = t; };
    const getO = (x, y) => (inB(x, y) ? objects[i(x, y)] : O.NONE);
    const setO = (x, y, t) => { if (inB(x, y)) objects[i(x, y)] = t; };
    const isLand = (x, y) => !isWaterGround(getG(x, y));

    function rect(x0, y0, x1, y1, fn) {
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (inB(x, y)) fn(x, y);
    }
    function fillPoly(pts, fn) {
      let minY = Infinity, maxY = -Infinity;
      for (const [, py] of pts) { minY = Math.min(minY, py); maxY = Math.max(maxY, py); }
      for (let y = Math.floor(minY); y <= Math.ceil(maxY); y++) {
        const cy = y + 0.5;
        const xs = [];
        for (let k = 0; k < pts.length; k++) {
          const [x1, y1] = pts[k];
          const [x2, y2] = pts[(k + 1) % pts.length];
          if ((y1 <= cy && y2 > cy) || (y2 <= cy && y1 > cy)) xs.push(x1 + ((cy - y1) / (y2 - y1)) * (x2 - x1));
        }
        xs.sort((a, b) => a - b);
        for (let k = 0; k + 1 < xs.length; k += 2) {
          for (let x = Math.ceil(xs[k] - 0.5); x <= Math.floor(xs[k + 1] - 0.5); x++) if (inB(x, y)) fn(x, y);
        }
      }
    }
    function ellipse(cx, cy, rx, ry, fn, jitter = 0) {
      rect(Math.floor(cx - rx - 1), Math.floor(cy - ry - 1), Math.ceil(cx + rx + 1), Math.ceil(cy + ry + 1), (x, y) => {
        const dx = (x - cx) / rx, dy = (y - cy) / ry;
        const j = jitter ? (tileHash(x, y, 7) - 0.5) * jitter : 0;
        if (dx * dx + dy * dy <= 1 + j) fn(x, y);
      });
    }
    function stroke(points, width, fn) {
      for (let k = 0; k + 1 < points.length; k++) {
        const [x0, y0] = points[k], [x1, y1] = points[k + 1];
        const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 2;
        for (let s = 0; s <= steps; s++) {
          const px = x0 + ((x1 - x0) * s) / steps, py = y0 + ((y1 - y0) * s) / steps;
          const ax = Math.round(px - width / 2), ay = Math.round(py - width / 2);
          rect(ax, ay, ax + width - 1, ay + width - 1, fn);
        }
      }
    }

    // ── Town helpers (identical semantics to the original builder) ──
    const water = (x, y) => { setG(x, y, G.WATER); setO(x, y, O.NONE); };
    const clearArea = (x0, y0, x1, y1, b) => rect(x0, y0, x1, y1, (x, y) => {
      if (isWaterGround(getG(x, y)) && getG(x, y) !== G.DEEP) return;
      if (getG(x, y) === G.DEEP) return;
      if (b !== undefined) setG(x, y, b);
      setO(x, y, O.NONE);
    });
    const plaza = (x0, y0, x1, y1, t = G.COBBLE) => rect(x0, y0, x1, y1, (x, y) => {
      if (!isWaterGround(getG(x, y))) { setG(x, y, t); setO(x, y, O.NONE); }
    });
    const building = (x, y, w, h, style, extra = {}) => {
      const b = { x: x + tx, y: y + ty, w, h, style, ...extra };
      buildings.push(b);
      rect(x, y, x + w - 1, y + h - 1, (bx, by) => { setO(bx, by, O.NONE); if (isWaterGround(getG(bx, by))) setG(bx, by, G.COBBLE); });
      return b;
    };
    const obj = (x, y, t) => setO(x, y, t);
    const lamps = (...pts) => pts.forEach(([x, y]) => setO(x, y, O.LAMP));
    const groundRect = (x0, y0, x1, y1, t) => rect(x0, y0, x1, y1, (x, y) => { if (isLand(x, y)) { setG(x, y, t); setO(x, y, O.NONE); } });

    return {
      ...base, tx, ty, inB, getG, setG, getO, setO, isLand, rect, fillPoly, ellipse, stroke,
      water, clearArea, plaza, building, obj, lamps, groundRect,
      // translate a local point / entity to world coordinates
      pt: (x, y) => [x + tx, y + ty],
      place: (e) => ({ ...e, x: e.x + tx, y: e.y + ty }),
      at: (ox, oy) => api(tx + ox, ty + oy),
    };
  }
  return api(0, 0);
}
