// ═══════════════════════════════════════════════
// BOARD KIT (Owner I-b) — painting helpers shared by the second
// half of the minigames (hoop, shootaround, seawall, sets, wax,
// teapour, redtape, whiteboard, subway, phrases, magicsquare).
// The frame (frame.js, I-a) gives the surface, tokens and the band;
// this file adds the illustration side: the C-style form shading
// (lit / mid / shade from the one upper-left light, a darker rim
// offset down-right), contact shadows, a ball, and the world's own
// HD figures and props (D's looks, C's objects) baked once for a board.
// Illustration only: interface marks still come from uiColors().
// No DOM at import (Node tests import the games).
// ═══════════════════════════════════════════════

import { drawBand, roundRect } from './frame.js';

export { roundRect as rr };
export const INK = '#142C46';
const hex = (c) => {
  const s = String(c).replace('#', '');
  const f = s.length === 3 ? s.split('').map((k) => k + k).join('') : s;
  return [parseInt(f.slice(0, 2), 16), parseInt(f.slice(2, 4), 16), parseInt(f.slice(4, 6), 16)];
};
const h2 = (v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
export function mix(a, b, t) {
  const A = hex(a), B = hex(b);
  return `#${h2(A[0] + (B[0] - A[0]) * t)}${h2(A[1] + (B[1] - A[1]) * t)}${h2(A[2] + (B[2] - A[2]) * t)}`;
}
export function rgba(c, a) { const A = hex(c); return `rgba(${A[0]},${A[1]},${A[2]},${a})`; }
/** A three-stop form gradient (lit → mid → shade), as the world's painters use. */
export function lg(g, x0, y0, x1, y1, [l, m, s], mid = 0.54) {
  const gr = g.createLinearGradient(x0, y0, x1, y1);
  gr.addColorStop(0, l); gr.addColorStop(mid, m); gr.addColorStop(1, s);
  return gr;
}
/** A cylinder across x (lit just left of centre). */
export function cyl(g, x0, x1, [l, m, s]) {
  const gr = g.createLinearGradient(x0, 0, x1, 0);
  gr.addColorStop(0, m); gr.addColorStop(0.26, l); gr.addColorStop(0.6, m); gr.addColorStop(1, s);
  return gr;
}
/** Fill a path with its darker rim showing down-right (the world's edge). */
export function rimFill(g, path, fill, rim, dx = 1, dy = 1.3) {
  g.save(); g.translate(dx, dy); path(g); g.fillStyle = rim; g.fill(); g.restore();
  path(g); g.fillStyle = fill; g.fill();
}
export function oval(g, x, y, rx, ry, rot = 0) { g.beginPath(); g.ellipse(x, y, Math.max(0.01, rx), Math.max(0.01, ry), rot, 0, Math.PI * 2); }
/** A soft contact shadow (navy, never black), as the renderer's CONTACT. */
export function contact(g, x, y, rx, ry, a = 0.42) {
  g.save();
  g.translate(x, y); g.scale(1, ry / rx);
  const gr = g.createRadialGradient(0, 0, 0, 0, 0, rx);
  gr.addColorStop(0, `rgba(20,36,60,${a})`); gr.addColorStop(0.48, `rgba(20,36,60,${a * 0.5})`); gr.addColorStop(1, 'rgba(20,36,60,0)');
  g.fillStyle = gr; g.beginPath(); g.arc(0, 0, rx, 0, Math.PI * 2); g.fill();
  g.restore();
}
/** A seeded 0..1 generator (so scenery never reads as a stamp, and never flickers). */
export function rng(seed = 1) {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}

/** A basketball: orange leather, matte, lit upper left, four seams turning with `rot`. */
export function basketball(g, x, y, r, rot = 0) {
  g.save();
  g.translate(x, y);
  rimFill(g, (c) => { c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2); }, lg(g, -r * 0.7, -r * 0.8, r * 0.6, r * 0.9, ['#F09A5A', '#D9692E', '#9E4220'], 0.5), '#6E2C16', r * 0.06, r * 0.08);
  g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.clip();
  g.rotate(rot);
  g.strokeStyle = '#4A2010'; g.lineWidth = Math.max(0.6, r * 0.11); g.lineCap = 'round';
  g.beginPath();
  g.moveTo(-r, 0); g.lineTo(r, 0);
  g.moveTo(0, -r); g.lineTo(0, r);
  g.moveTo(-r * 0.55, -r * 0.95); g.quadraticCurveTo(-r * 0.15, 0, -r * 0.55, r * 0.95);
  g.moveTo(r * 0.55, -r * 0.95); g.quadraticCurveTo(r * 0.15, 0, r * 0.55, r * 0.95);
  g.stroke();
  g.restore();
}

// Secondary ranges are painted beneath the frame's standard window and marker.
export function timingBand(g, o) {
  const { c, x, y, w, h, vertical, surf } = o;
  g.save();
  roundRect(g, x, y, w, h, surf.px(3));
  g.clip();
  g.fillStyle = c.paper;
  g.fillRect(x, y, w, h);
  function zone([a, b], color) {
    g.fillStyle = color;
    if (vertical) g.fillRect(x, y + h * (1 - b), w, h * (b - a));
    else g.fillRect(x + w * a, y, w * (b - a), h);
  }
  if (o.outer) zone(o.outer, o.outerColor);
  if (o.danger) zone(o.danger, c.scarf);
  g.restore();
  drawBand(g, { ...o, colors: c, track: 'transparent' });
}

/** Bake a static scene at the board's backing density, once per refit. */
export function backdrop(surf, paint) {
  let layer;
  return (g) => {
    if (!layer || layer.width !== surf.el.width || layer.height !== surf.el.height) {
      layer = document.createElement('canvas');
      layer.width = surf.el.width; layer.height = surf.el.height;
      const bg = layer.getContext('2d');
      bg.scale(layer.width / surf.w, layer.height / surf.h);
      paint(bg, surf.w, surf.h);
    }
    g.drawImage(layer, 0, 0, surf.w, surf.h);
  };
}

// ── the world's own HD art, baked once for a board (browser only) ──

/** Lazy: D's looks (sprites.js / core) and C's objects. Resolves to the art API, or null if unavailable. */
export function loadArt() {
  // Keep the sheet cache local to this activity, so closing it releases the bakes.
  return Promise.all([import('../game/sprites.js'), import('../game/art/core.js'), import('../game/tiles.js')])
    .then(([S, C, T]) => makeArt(S, C, T))
    .catch((err) => { console.warn('[travels] board art', err); return null; });
}
function makeArt(S, C, T) {
  const sheets = new Map(), objs = new Map();
  /** A look's whole field sheet at `raster` (px per tile). */
  function sheet(look, raster) {
    const key = `${look}|${raster}`;
    if (sheets.has(key)) return sheets.get(key);
    const L = S.LOOKS[look];
    const spec = C.artLook(look, L && L.kind);
    const sh = spec ? C.bakeSheet(spec, { raster, look: L || null, key: look }) : null;
    const out = sh ? { sh, sc: raster / C.A_PER_TILE, cell: spec.cell } : null;
    sheets.set(key, out);
    return out;
  }
  return {
    O: T.O,
    /**
     * Draw a look standing at (x, y) = its feet, `h` logical units for the
     * 80 A cell, dir 'down' | 'up' | 'left' | 'right', frame 0..2. devPerUnit =
     * surf.scale × surf.dpr, so the bake matches the backing (never upscaled much).
     */
    figure(g, look, dir, frame, x, y, h, devPerUnit = 2, o = {}) {
      const perA = h / 80;
      const want = Math.max(96, Math.min(384, Math.ceil((perA * devPerUnit * 64) / 32) * 32));
      const s = sheet(look, want);
      if (!s) return false;
      const row = Math.max(0, C.DIRS4.indexOf(dir));
      const cell = s.sh.cells[row][Math.min(frame, s.sh.cells[row].length - 1)];
      const k = perA / s.sc; // logical units per baked px
      g.save();
      if (o.alpha != null) g.globalAlpha = o.alpha;
      if (o.clip) { g.beginPath(); g.rect(o.clip[0], o.clip[1], o.clip[2], o.clip[3]); g.clip(); }
      g.drawImage(s.sh.canvas, cell.sx, cell.sy, cell.sw, cell.sh, x - cell.pivot.x * s.sc * k, y - cell.pivot.y * s.sc * k, cell.sw * k, cell.sh * k);
      g.restore();
      return true;
    },
    /** One of C's registered objects (O code), baked once; drawn with its pivot at (x, y), `perA` logical units per A. */
    object(g, code, x, y, perA, devPerUnit = 2, { variant = 0, kind } = {}) {
      const spec = C.artObject(code);
      if (!spec) return false;
      const raster = Math.max(64, Math.min(320, Math.ceil((perA * devPerUnit * 64) / 32) * 32));
      const key = `${code}|${variant}|${kind}|${raster}`;
      let s = objs.get(key);
      if (!s) { s = C.bake(spec, { variant, raster, extra: kind != null ? { kind } : null }); objs.set(key, s); }
      const k = perA / (raster / C.A_PER_TILE);
      const px = s.pivot || { x: 0, y: 0 };
      // a baked surface: pivot in A from the canvas origin (padding included)
      const pxPerA = raster / C.A_PER_TILE;
      const pivX = (px.x != null ? px.x : 0) * pxPerA, pivY = (px.y != null ? px.y : 0) * pxPerA;
      g.drawImage(s.canvas, s.sx || 0, s.sy || 0, s.sw || s.canvas.width, s.sh || s.canvas.height, x - pivX * k, y - pivY * k, (s.sw || s.canvas.width) * k, (s.sh || s.canvas.height) * k);
      return true;
    },
  };
}

/** Canvas text waits for Nunito: redraw once the faces are in. */
export function whenFonts(fn) {
  if (typeof document === 'undefined' || !document.fonts?.load) return;
  Promise.all([document.fonts.load('700 16px "Nunito Sans"'), document.fonts.load('850 16px "Nunito Sans"')]).then(() => fn(), () => {});
}
