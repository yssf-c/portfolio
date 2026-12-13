// ═══════════════════════════════════════════════
// ART · SHORES — Owner B (ground: edge grammar, water). Contract: contracts.md §B.
//
// registerEdge(id, { priority, applies(t) → bool, draw(ctx, t) })
//   A transition painter. It runs in the chunk's edge pass, after every
//   tile's base, for each tile where applies(t) is true, in ascending
//   priority together with ground specs' own edge() functions. ctx is in A
//   with the origin at the tile's top-left; overdraw into a neighbour (≤ 16 A)
//   is how a lip or foam sits on the lower-priority side. Read all eight
//   neighbours with t.at(dx, dy); shared edge endpoints must land on the same
//   world coordinates from both sides (derive curves from world A).
// Animated water belongs on the ground spec (registerGround(G.WATER, { animate }))
// in terrain.js or here — one registration per code, last one wins.
// Reflections: draw static strips into the ground (cached), animated glints
// through `animate`. scene.reflections is false on tier ≥ 1: skip secondary ones.
//
// ── Water (§3 DEEP, WATER) ──
// Colour is a continuous depth field, sampled on a world-aligned 4 A lattice
// (terrain.js paintField): open blue #20558E inside DEEP, sloping to #248BB0
// over 1.5 tiles across the DEEP/WATER line, #49D6C5 in the last 28 A before
// land, with broad underwater shapes from low-frequency noise. Over it: a few
// sand-coloured submerged stones at 17 %, and broken horizontal sky bands
// (the "silver" of open water). The shoreline itself is drawn from the water
// tile: sand (or grass) intrudes through terrain.js's edge grammar, then the
// 'beach' edge adds the wet edge, the 5 A translucent return and broken foam
// along 65 % of the contour. All of it is static and cached in the chunk; the
// live layer is only a sparse drift of light ripples on shallow water.
// ═══════════════════════════════════════════════

import { G } from '../tiles.js';
import { registerEdge, registerGround, tileHash, makeTileContext, newCanvas } from './core.js';
import {
  clipTile, paintField, nbCache, sdist, vnoise, scatter, shoreGeometry, shoreLines, shorePath, shorePoints, sideSeed,
} from './terrain.js';

const TAU = Math.PI * 2;
const isWater = (g) => g === G.WATER || g === G.DEEP || g === G.WATERFALL;
const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const LIP_A = 'rgba(195,149,115,0.74)'; // #C39573, the wet lip at the waterline
const OPEN = hex('#20558E'), MID = hex('#248BB0'), SHALLOW = hex('#49D6C5');
const CONTOUR = 6; // A: how far sand reaches into a water tile (STYLE[SAND].L)
const smooth = (a, b, x) => { const u = Math.max(0, Math.min(1, (x - a) / (b - a))); return u * u * (3 - 2 * u); };

const nbL = new Uint8Array(25), nbD = new Uint8Array(25);
function waterBase(ctx, t) {
  ctx.save(); clipTile(ctx);
  const land = nbCache(t, (g) => !isWater(g), nbL);
  const deep = nbCache(t, (g) => g === G.DEEP, nbD);
  let anyLand = 0, anyDeep = 0;
  for (let k = 0; k < 25; k++) { anyLand |= land[k]; anyDeep |= deep[k]; }
  paintField(ctx, t, (px, py, o) => {
    // distance from the shore contour (the sand lies 6 A into a water tile)
    const de = (anyLand ? sdist(land, px, py) : 999) - CONTOUR;
    const dd = anyDeep ? sdist(deep, px, py) : 999;
    // mid-pass B3: #49D6C5 in the last 28 A, #248BB0 carried over 96 A, then
    // open #20558E (DEEP tiles pull towards open blue from 48 A away)
    const z = Math.max(smooth(28, 124, de), smooth(48, -48, dd));
    const s = 1 - smooth(-8, 30, de);
    // broad underwater shapes: banks and channels, about ±5 % in value
    const n = (vnoise(t.wx + px, t.wy + py, 170, 2001) - 0.5) * 0.1 + (vnoise(t.wx + px, t.wy + py, 60, 2002) - 0.5) * 0.035;
    for (let c = 0; c < 3; c++) {
      let v = MID[c] + (OPEN[c] - MID[c]) * z;
      v += (SHALLOW[c] - v) * s * 0.66;
      o[c] = Math.max(0, Math.min(255, v * (1 + n)));
    }
    o[3] = 255;
  });
  // sand-coloured stones under the shallows, at 17 %
  if (anyLand) {
    scatter(t, 30, 11, 2010, 8, (x, y, h, i, j) => {
      if (h > 0.4) return;
      const d = sdist(land, x, y);
      if (d < 6 || d > 70) return;
      ctx.fillStyle = 'rgba(214,190,140,0.17)';
      ctx.beginPath(); ctx.ellipse(x, y, 3 + h * 6, 2 + h * 4, (tileHash(i, j, 2011) - 0.5), 0, TAU); ctx.fill();
    });
  }
  // broken horizontal sky bands: the silver of open water (calmer on the deep)
  scatter(t, 56, 18, 2020, 70, (x, y, h, i, j) => {
    const deepHere = anyDeep && sdist(deep, x, y) < 0;
    if (h > (deepHere ? 0.35 : 0.7)) return;
    const len = 30 + 90 * tileHash(i, j, 2021), th = 1.6 + 2.4 * tileHash(i, j, 2022);
    const a = deepHere ? 0.07 : 0.13 + 0.08 * tileHash(i, j, 2023);
    const g = ctx.createLinearGradient(x - len / 2, 0, x + len / 2, 0);
    const col = deepHere ? '178,214,236' : '214,244,238';
    g.addColorStop(0, 'rgba(' + col + ',0)'); g.addColorStop(0.3, 'rgba(' + col + ',' + a + ')');
    g.addColorStop(0.7, 'rgba(' + col + ',' + a + ')'); g.addColorStop(1, 'rgba(' + col + ',0)');
    ctx.fillStyle = g;
    // a band broken into two or three pieces (horizontals break reflected verticals)
    let x0 = x - len / 2;
    const pieces = 2 + Math.floor(tileHash(i, j, 2024) * 2);
    for (let k = 0; k < pieces; k++) {
      const w = len / pieces * (0.55 + 0.35 * tileHash(i + k, j, 2025));
      ctx.beginPath(); ctx.ellipse(x0 + w / 2, y + (k & 1) * 1.5, w / 2, th / 2, 0, 0, TAU); ctx.fill();
      x0 += len / pieces;
    }
  });
  // deep water: long, slow swell shading so open blue is not a flat plate
  if (anyDeep) {
    scatter(t, 96, 30, 2030, 90, (x, y, h) => {
      if (h > 0.5) return;
      ctx.fillStyle = 'rgba(16,56,110,0.10)';
      ctx.beginPath(); ctx.ellipse(x, y, 70, 7, -0.06, 0, TAU); ctx.fill();
    });
  }
  ctx.restore();
}

// Live ripples (shallow water only): a few short pale strokes per tile that
// drift ±2 A with the current at 6 fps. Kept 12 A inside the tile so they never
// touch a shore lip; variant 0 stays empty so open water reads quiet.
const ripple = {
  fps: 6, frames: 12, variants: 4,
  draw(ctx, t, frame, variant) {
    if (!variant) return;
    const ph = (frame / 12) * TAU;
    for (let k = 0; k < 2 + (variant & 1); k++) {
      const x = 14 + tileHash(variant, k, 2101) * 34, y = 14 + tileHash(variant, k, 2102) * 36;
      const len = 7 + tileHash(variant, k, 2103) * 9, dx = Math.sin(ph + k * 2.1) * 2;
      const a = 0.16 + 0.1 * Math.sin(ph + k);
      ctx.strokeStyle = 'rgba(152,244,223,' + a.toFixed(3) + ')';
      ctx.lineWidth = 1.5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x + dx, y); ctx.quadraticCurveTo(x + dx + len / 2, y - 1.2, x + dx + len, y); ctx.stroke();
    }
  },
};

registerGround(G.WATER, { priority: 0, base: waterBase, animate: ripple });
registerGround(G.DEEP, { priority: 0, base: waterBase });

// ── The beach edge (§3: "12 A damp band #C39573, a 5 A translucent return,
//    then broken 2–4 A ivory foam along 65 % of the contour") ──
// Drawn from the water tile, along the same boundary the sand intrusion used.
registerEdge('beach', {
  priority: 5,
  applies(t) {
    if (!isWater(t.g)) return false;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (t.at(dx, dy) === G.SAND) return true;
    return false;
  },
  draw(ctx, t) {
    const geo = shoreGeometry(t, G.SAND);
    if (!geo.any) return;
    ctx.save(); clipTile(ctx);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    // the sand that reaches into this tile lies within 12 A of the waterline,
    // so all of it is the wet lip (#C39573); the sand tile carries the lip's
    // inner half, so the band runs as one contour (mid-pass B3)
    ctx.save();
    shorePath(ctx, t, G.SAND, geo, 0); ctx.clip();
    ctx.fillStyle = LIP_A; ctx.fillRect(0, 0, 64, 64);
    // the 5 A translucent return: a thin sheet of water over the lip
    shoreLines(ctx, t, G.SAND, geo, 0); ctx.lineWidth = 10; ctx.strokeStyle = 'rgba(150,224,214,0.30)'; ctx.stroke();
    shoreLines(ctx, t, G.SAND, geo, 0); ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(176,236,226,0.22)'; ctx.stroke();
    ctx.restore();
    // a cool line of shade just under the waterline, so the lip sits above the water
    shoreLines(ctx, t, G.SAND, geo, 2.5); ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(20,80,110,0.12)'; ctx.stroke();
    if (!foamLive) paintFoam(ctx, t, geo, 0);
    ctx.restore();
  },
});

/**
 * Broken ivory foam on the waterline (§3, mid-pass B3): 2–4 A beads along
 * about 65 % of the contour. Runs and gaps are seeded from the world position
 * along each boundary, so opposite edges of an island break in different
 * places. `phase` (A) slides the line in and out across the contour.
 */
export function paintFoam(ctx, t, geo, phase) {
  ctx.fillStyle = 'rgba(255,253,242,0.92)';
  shorePoints(t, G.SAND, geo, 1.6, 1 + phase, (x, y, s, k) => {
    const [a, b, o] = sideSeed(t, k);
    const run = vnoise(s + a * 64 + b * 41 + o * 7, o * 300, 18, 2230) * 0.75 + vnoise(s + a * 64, b * 9, 6, 2231) * 0.25;
    if (run < 0.36) return; // the gaps (about 35 %)
    const r = Math.min(2, 1 + (run - 0.36) * 4);
    ctx.beginPath(); ctx.ellipse(x, y, k & 1 ? r : r * 1.3, k & 1 ? r * 1.3 : r, 0, 0, TAU); ctx.fill();
  });
  // a faint second line of lace a little out on the water, mostly gaps
  ctx.fillStyle = 'rgba(240,252,248,0.35)';
  shorePoints(t, G.SAND, geo, 2.2, 7 + phase * 0.6, (x, y, s, k) => {
    const [a, b, o] = sideSeed(t, k);
    const run = vnoise(s + a * 53 + b * 37, o * 211, 14, 2240);
    if (run < 0.62) return;
    ctx.beginPath(); ctx.arc(x, y, 0.9, 0, TAU); ctx.fill();
  });
}

// ── Live foam (light.js draws it each frame, sliding ±3 A across the line) ──
let foamLive = false;
/** light.js turns this on when the renderer runs its light model. */
export function setLiveFoam(on) { foamLive = !!on; }
const foamCtx = new WeakMap();
const FOAM_N = [[0, 1], [-1, 0], [0, -1], [1, 0]]; // sand on side k → the way to open water
/**
 * The foam of one water tile as a small cached canvas covering the tile plus
 * 16 A on every side (so the bead line can slide), with the unit normal from
 * sand towards water. null when the tile has no beach.
 */
export function shoreFoamTile(world, x, y, raster) {
  let t = foamCtx.get(world);
  if (!t) { t = makeTileContext(world); foamCtx.set(world, t); }
  t.set(x, y);
  if (!isWater(t.g)) return null;
  let any = false;
  for (let dy = -1; dy <= 1 && !any; dy++) for (let dx = -1; dx <= 1; dx++) if (t.at(dx, dy) === G.SAND) { any = true; break; }
  if (!any) return null;
  const geo = shoreGeometry(t, G.SAND);
  if (!geo.any) return null;
  let nx = 0, ny = 0;
  for (let k = 0; k < 4; k++) if (geo.side[k]) { nx += FOAM_N[k][0]; ny += FOAM_N[k][1]; }
  if (!nx && !ny) {
    // only a corner of sand: point away from it
    const D = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
    for (let k = 0; k < 4; k++) if (geo.diag[k]) { nx += D[k][0]; ny += D[k][1]; }
  }
  const l = Math.hypot(nx, ny) || 1;
  const px = raster / 64;
  const [c, cx] = newCanvas(Math.ceil(96 * px), Math.ceil(96 * px));
  cx.scale(px, px); cx.translate(16, 16);
  paintFoam(cx, t, geo, 0);
  return { canvas: c, nx: nx / l, ny: ny / l };
}
