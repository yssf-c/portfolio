// ═══════════════════════════════════════════════
// PIXELART PRIMITIVES — Style A (Classic DS Pokémon: HGSS / BW)
// Pure integer-grid 2× pixel art (32×32 tiles, 32×40 cast, 64×64 duels).
//
// Rules:
//  - Integer pixel grid ONLY (fillRect / 1px plots / Bresenham / pixel discs).
//  - ZERO ctx.arc / bezierCurveTo / linear/radial gradients / blur.
//  - imageSmoothingEnabled = false on every canvas.
//  - Tinted dark 1px pixel outlines, hue-shifted 4–5 tone pixel ramps,
//    subtle checkerboard pixel dithering.
// ═══════════════════════════════════════════════

import { makeCanvas } from '../sprites.js';

export const HI = 2;        // 2 art pixels per logical world unit
export const HI_TILE = 32;  // 32×32 art pixels per 16-unit tile
export const HI_CHAR_W = 32;
export const HI_CHAR_H = 40;

export const OUT_DARK = [24, 26, 38];
export const OUT_TREE = [22, 46, 30];
export const OUT_WOOD = [34, 22, 14];
export const OUT_FIRE = [42, 20, 16];

export function painter(ctx, ox = 0, oy = 0) {
  return {
    R(x, y, w, h, c) {
      if (w <= 0 || h <= 0) return;
      ctx.fillStyle = c;
      ctx.fillRect(ox + (x | 0), oy + (y | 0), w | 0, h | 0);
    },
    P(x, y, c) {
      ctx.fillStyle = c;
      ctx.fillRect(ox + (x | 0), oy + (y | 0), 1, 1);
    },
  };
}

// Pure integer pixel-grid ellipse (NO ctx.arc!)
export function disc(p, cx, cy, rx, ry, c) {
  const ry2 = ry * ry || 1;
  for (let dy = -Math.ceil(ry); dy <= Math.ceil(ry); dy++) {
    const t = 1 - (dy * dy) / ry2;
    if (t < 0) continue;
    const dx = Math.floor(rx * Math.sqrt(t));
    p.R(Math.round(cx) - dx, Math.round(cy) + dy, dx * 2 + 1, 1, c);
  }
}

// Ordered checkerboard pixel dither (mode 1 = 50%, mode 2 = 25%)
export function dither(p, x, y, w, h, c, mode = 1) {
  const x0 = x | 0, y0 = y | 0, iw = w | 0, ih = h | 0;
  for (let j = 0; j < ih; j++) for (let i = 0; i < iw; i++) {
    const px = x0 + i, py = y0 + j;
    if (mode === 1 ? ((px + py) & 1) === 0 : ((px & 1) === 0 && (py & 1) === 0)) p.P(px, py, c);
  }
}

// 1px Bresenham integer pixel line
export function pxLine(p, x0, y0, x1, y1, c) {
  x0 |= 0; y0 |= 0; x1 |= 0; y1 |= 0;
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

// Midpoint integer pixel circle ring (for bike wheels, clocks, shields, hoops)
export function ring(p, cx, cy, r, c) {
  let x = r | 0, y = 0, err = 1 - x;
  cx |= 0; cy |= 0;
  while (x >= y) {
    p.P(cx + x, cy + y, c); p.P(cx + y, cy + x, c);
    p.P(cx - y, cy + x, c); p.P(cx - x, cy + y, c);
    p.P(cx - x, cy - y, c); p.P(cx - y, cy - x, c);
    p.P(cx + y, cy - x, c); p.P(cx + x, cy - y, c);
    y++;
    if (err < 0) err += 2 * y + 1;
    else { x--; err += 2 * (y - x) + 1; }
  }
}

// Crisp 1px tinted dark pixel outline (classic GBA/DS Pokémon Style A)
export function outline(canvas, color = OUT_DARK, alphaCut = 40) {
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

export function spriteHi(w, h, draw, outlineColor = OUT_DARK) {
  const [c, ctx] = makeCanvas(w, h);
  draw(painter(ctx), ctx);
  if (outlineColor !== false) outline(c, outlineColor);
  return c;
}

function hexToRgb(hex) {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((v) => v + v).join('') : h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function mixHex(hex, target, t) {
  if (!hex || hex[0] !== '#') return hex;
  const a = hexToRgb(hex), b = hexToRgb(target);
  const m = (i) => Math.max(0, Math.min(255, Math.round(a[i] + (b[i] - a[i]) * t)));
  return '#' + [m(0), m(1), m(2)].map((v) => v.toString(16).padStart(2, '0')).join('');
}

export const hiTint = (hex, t = 0.24) => mixHex(hex, '#fff8e0', t);
export const loTint = (hex, t = 0.28) => mixHex(hex, '#181e34', t);
