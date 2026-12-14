// ═══════════════════════════════════════════════
// ART · LIGHT — Owner E (weather and field). Contract: contracts.md §6.
//
// registerLight(kind, LightSpec)
//   pool: { rx, ry, dy? }   A radii of the light's footprint on the ground
//                           (an ellipse; dy shifts it from the emitter).
//   draw(ctx, l, scene, halo)  legacy additive glow (only used when no light
//                           model is registered).
// registerLightSource(O.CODE, kind, [dxA, dyA]) — which objects emit; the
//   offset moves the emitter from the object's pivot. Buildings emit through
//   their windows() (buildings.js) and emissive masks.
// registerLightModel({ ground, exposure, after }) — the renderer calls
//   ground(ctx, view, lights, scene)    before any body (receiving ground)
//   exposure(ctx, view, lights, scene)  after weather and grade
//   after(ctx, view, lights, scene)     after the emissive masks, before cues
//   lights = { lamps, bonfires, windows, near, nearN, player, world? }.
// registerGradePass / registerWeatherPass replace the built-in grade and weather.
//
// ── The light model (§2, §10, mid-pass E1–E4) ──
// Exposure and light are separate things:
//  * EXPOSURE (grade pass): the region or preset grade and the night are one
//    affine colour change, dst × C + K, so it is two flat full-frame fills
//    (multiply C, then add K) whatever the scene: grade, wash, night #425789
//    at the night depth and its #182644 .12 wash, folded together once.
//    No ¼-resolution mask is upscaled over the frame any more.
//  * LIGHT (exposure pass): every pool is a small baked mask in world space
//    (ground-plane ellipse, material-aware, clipped at building walls),
//    composited where it lies: colour-dodge gives the lit surface back its own
//    colour (so lamplight never turns a lawn lime), then the warm colour itself
//    goes on at the spec's alpha. Bodies standing in a pool are lit with it
//    and leave it as they walk on: the light stays put, nothing follows the
//    player. Masks are rebuilt only when the map, the scale or the target
//    exposure changes.
//  * The bonfire adds a broken warm reflection on wet sand below the logs.
//  * Weather (weather pass + after): two feathered mist bands, thin slanted
//    rain with a handful of elliptical splashes, star reflections only on
//    open water. Morning sun lies across the house rug (ground pass).
// ═══════════════════════════════════════════════

import { O, G } from '../tiles.js';
import {
  registerLight, registerLightSource, registerGradePass, registerWeatherPass, newCanvas, tileHash,
} from './core.js';
import * as Core from './core.js';
import { parseColor } from '../atmosphere.js';
import * as Shores from './shores.js';
const { setLiveFoam, shoreFoamTile } = Shores;
import { beamAngle, veilAt } from '../visibility.js';

const A = 4; // A per L
const TILE = 16;
const TAU = Math.PI * 2;
const clamp01 = (v) => (v > 1 ? 1 : v < 0 ? 0 : v);
const smooth = (a, b, x) => { const u = clamp01((x - a) / (b - a)); return u * u * (3 - 2 * u); };

// ── Light specs (pool radii are what the light model reads) ──
registerLight('lamp', {
  pool: { rx: 85, ry: 43 },
  // No air halo (mid-pass E1): the glass is an emissive mask, the light is on the ground.
  draw() {},
});
registerLightSource(O.LAMP, 'lamp', [0, 0]);

registerLight('bonfire', {
  pool: { rx: 126, ry: 70 },
  draw() {},
});
// anchored to the logs (mid-pass E2), 10 A above the tile's foot
registerLightSource(O.BONFIRE ?? 20, 'bonfire', [0, -10]);

// ═══ EXPOSURE ═══

const NIGHT = [0x42, 0x57, 0x89];         // #425789 multiply at nightDepth (.68; bonfire .80)
const NIGHT_WASH = [0x18, 0x26, 0x44];    // #182644 at .12
const NIGHT_WASH_A = 0.12;
const ex = { c: [1, 1, 1], k: [0, 0, 0], map: null, init: false, target: { c: [1, 1, 1], k: [0, 0, 0] } };
const rgbParse = (css) => (css ? parseColor(css) : null);

/** The night exposure depth for this scene (0 = none). */
function nightDepth(scene) {
  const a = scene.atmosphere || {};
  const d = typeof a.nightDepth === 'number' ? a.nightDepth : 0.68;
  if (!scene.interior) return d;
  // rooms are lit: only a forced night (a preset) darkens them, and gently
  return a.night === 1 ? Math.min(0.5, d) : 0;
}
/** dst × C + K for the target exposure (written into out). */
function targetExposure(scene, out) {
  const a = scene.atmosphere || {};
  const g = rgbParse(a.gradeCss), ov = rgbParse(a.overlayCss);
  const n = clamp01(scene.night || 0), depth = nightDepth(scene) * n;
  const wa = ov ? clamp01(ov[3]) : 0;
  const nwa = depth > 0 ? NIGHT_WASH_A * Math.min(1, depth / 0.68) : 0;
  for (let i = 0; i < 3; i++) {
    const gm = g ? g[i] / 255 : 1;
    const nm = 1 - (1 - NIGHT[i] / 255) * depth;
    out.c[i] = gm * (1 - wa) * nm * (1 - nwa);
    out.k[i] = (ov ? ov[i] * wa : 0) * nm * (1 - nwa) + NIGHT_WASH[i] * nwa;
  }
  return out;
}
/** The full-night multiply this scene settles on (for tinting light masks). */
function fullNightC(scene, out) {
  const a = scene.atmosphere || {};
  const g = rgbParse(a.gradeCss), ov = rgbParse(a.overlayCss);
  const depth = nightDepth(scene) || 0.68;
  const wa = ov ? clamp01(ov[3]) : 0;
  for (let i = 0; i < 3; i++) out[i] = (g ? g[i] / 255 : 1) * (1 - wa) * (1 - (1 - NIGHT[i] / 255) * depth) * (1 - NIGHT_WASH_A);
  return out;
}

const css3 = (v) => 'rgb(' + Math.round(v[0]) + ',' + Math.round(v[1]) + ',' + Math.round(v[2]) + ')';
let lastMap = null;
registerGradePass((ctx, view, scene) => {
  targetExposure(scene, ex.target);
  // region and time changes blend over about 800 ms (§10); a map cut snaps
  const snap = !ex.init || scene.mapId !== lastMap;
  lastMap = scene.mapId; ex.init = true;
  const u = snap ? 1 : 1 - Math.exp(-(scene.dt || 0) / 0.27);
  for (let i = 0; i < 3; i++) {
    ex.c[i] += (ex.target.c[i] - ex.c[i]) * u;
    ex.k[i] += (ex.target.k[i] - ex.k[i]) * u;
  }
  const mul = ex.c[0] < 0.996 || ex.c[1] < 0.996 || ex.c[2] < 0.996;
  const add = ex.k[0] + ex.k[1] + ex.k[2] > 0.6;
  const tint = scene.atmosphere && scene.atmosphere.tintCss;
  if (!mul && !add && !tint) return true;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (mul) {
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = css3([ex.c[0] * 255, ex.c[1] * 255, ex.c[2] * 255]);
    ctx.fillRect(0, 0, view.canvasW, view.canvasH);
  }
  if (add) {
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = css3(ex.k);
    ctx.fillRect(0, 0, view.canvasW, view.canvasH);
  }
  if (tint) { ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = tint; ctx.fillRect(0, 0, view.canvasW, view.canvasH); }
  ctx.restore();
  return true;
});

// ═══ LIGHT POOLS ═══

// Ground that takes lamplight well (paving) and ground that drinks it (turf, water).
const TAKES = new Map([
  [G.COBBLE, 1], [G.PATH, 0.9], [G.SAND, 0.95], [G.FLOOR, 1], [G.RUG, 0.8], [G.DOORMAT, 0.8],
  [G.GRASS, 0.62], [G.GRASS_DARK, 0.5], [G.FLOWERS, 0.6], [G.TALL, 0.5], [G.WATER, 0.45], [G.DEEP, 0.35],
]);
const takes = (g) => (TAKES.has(g) ? TAKES.get(g) : 0.85);

/**
 * Bake one pool's alpha mask (world space, ½ backing resolution): a ground
 * ellipse with the spec's falloff, scaled per pixel by how well the ground
 * takes light, cut away above the baseline of any building it reaches (the
 * light lies on the ground; it does not climb walls), with an uneven edge for
 * fire. `profile(r)` → 0..1 relative intensity at normalised radius r.
 */
function bakeMask(l, rxL, ryL, q, world, profile, ragged, seed) {
  const W = Math.max(2, Math.ceil(rxL * 2 * q)), H = Math.max(2, Math.ceil(ryL * 2 * q));
  const [c, cx] = newCanvas(W, H);
  const img = cx.createImageData(W, H), d = img.data;
  const x0 = l.x - rxL, y0 = l.y - ryL;
  const blds = [];
  if (world && world.buildings) for (const b of world.buildings) {
    const bx0 = b.x * TILE, bx1 = (b.x + b.w) * TILE, by1 = (b.y + b.h) * TILE;
    if (bx1 < x0 || bx0 > x0 + rxL * 2 || by1 < y0) continue;
    blds.push(bx0, bx1, by1);
  }
  let lastT = -1, lastTake = 1;
  for (let j = 0; j < H; j++) {
    const wy = y0 + (j + 0.5) / q, dy = (wy - l.y) / ryL;
    for (let i = 0; i < W; i++) {
      const wx = x0 + (i + 0.5) / q, dx = (wx - l.x) / rxL;
      let r = Math.sqrt(dx * dx + dy * dy);
      if (ragged) {
        const ang = Math.atan2(dy, dx);
        r /= 1 + ragged * (Math.sin(ang * 5 + seed) * 0.55 + Math.sin(ang * 9 + seed * 2.3) * 0.3 + Math.sin(ang * 14 + seed * 0.7) * 0.15);
      }
      if (r >= 1) continue;
      let a = profile(r);
      if (world && world.groundAt) {
        const tx = Math.floor(wx / TILE), ty = Math.floor(wy / TILE), tk = ty * 4096 + tx;
        if (tk !== lastT) { lastT = tk; lastTake = takes(world.groundAt(tx, ty)); }
        a *= lastTake;
      }
      for (let b = 0; b < blds.length; b += 3) {
        if (wx >= blds[b] && wx <= blds[b + 1] && wy <= blds[b + 2]) { a = 0; break; }
      }
      d[(j * W + i) * 4 + 3] = Math.round(clamp01(a) * 255);
    }
  }
  cx.putImageData(img, 0, 0);
  return { mask: c, W, H, x0, y0, w: rxL * 2, h: ryL * 2, dodge: null, warm: null, tintKey: '' };
}
/** Colour a mask for compositing (cheap: a source-in fill), cached until the colour changes. */
function tinted(p, slot, color) {
  let cv = p[slot];
  if (!cv || p[slot + 'Key'] !== color) {
    let cc;
    if (!cv) { [cv, cc] = newCanvas(p.W, p.H); p[slot] = cv; } else { cc = cv.getContext('2d'); cc.globalCompositeOperation = 'source-over'; cc.clearRect(0, 0, p.W, p.H); }
    cc.drawImage(p.mask, 0, 0);
    cc.globalCompositeOperation = 'source-in';
    cc.fillStyle = color; cc.fillRect(0, 0, p.W, p.H);
    cc.globalCompositeOperation = 'source-over';
    p[slot + 'Key'] = color;
  }
  return cv;
}

// lamp: #FFBB58 at .26 / .13 / 0 (0, 45, 100 %) on the receiving ground (§10, E1)
const lampProfile = (r) => (r < 0.45 ? 1 - (r / 0.45) * 0.5 : 0.5 * (1 - smooth(0.45, 1, r)));
// fire: #FF943F, .46 peak, a long soft tail (E2)
const fireProfile = (r) => (r < 0.4 ? 1 - (r / 0.4) * 0.52 : 0.48 * (1 - smooth(0.4, 1, r)));

const pools = { key: '', lamp: new Map(), fire: new Map() };
const nC = [1, 1, 1];
/** Colour-dodge colour that lifts the night exposure C back to `relit` (albedo × relit). */
function dodgeCss(C, relit) {
  const s = (i) => Math.round(clamp01(1 - C[i] / relit[i]) * 0.92 * 255);
  return 'rgb(' + s(0) + ',' + s(1) + ',' + s(2) + ')';
}
const LAMP_RELIT = [0.96, 0.86, 0.7];
const FIRE_RELIT = [1, 0.8, 0.56];

function poolFor(cache, l, spec, q, world, ragged) {
  let p = cache.get(l);
  if (!p) {
    const rx = spec.pool.rx / A, ry = spec.pool.ry / A;
    const c = { x: l.x, y: l.y + (spec.pool.dy || 0) / A };
    p = bakeMask(c, rx, ry, q, world, ragged ? fireProfile : lampProfile, ragged, (l.seed || 0) + 1.3);
    cache.set(l, p);
  }
  return p;
}
const worldOf = (lights) => (lights && lights.world) || (typeof globalThis !== 'undefined' && globalThis.__travels && globalThis.__travels.engine && globalThis.__travels.engine.world) || null;

function exposurePass(ctx, view, lights, scene) {
  const n = clamp01(scene.night || 0);
  if (n < 0.02 || !lights) return;
  const world = worldOf(lights);
  // masks at ½ backing resolution; rebuilt on map / scale change
  const q = Math.max(1, view.k * 0.5);
  const key = scene.mapId + '|' + q.toFixed(2) + '|' + (lights.lamps && lights.lamps.length);
  if (key !== pools.key) { pools.key = key; pools.lamp.clear(); pools.fire.clear(); }
  fullNightC(scene, nC);
  const lampDodge = dodgeCss(nC, LAMP_RELIT), fireDodge = dodgeCss(nC, FIRE_RELIT);
  const vx0 = view.ox, vy0 = view.oy, vx1 = view.ox + view.w, vy1 = view.oy + view.h;
  const lspec = Core.artLight ? Core.artLight('lamp') : null;
  // the nearest lamps get pools (8 phone / 16 desktop, halved on low tiers)
  if (lights.lamps && lights.nearN) {
    for (let i = 0; i < lights.nearN; i++) {
      const l = lights.lamps[lights.near[i]];
      const spec = (Core.artLight && Core.artLight(l.kind)) || lspec;
      if (!spec || !spec.pool) continue;
      const rx = spec.pool.rx / A, ry = spec.pool.ry / A;
      if (l.x + rx < vx0 || l.x - rx > vx1 || l.y + ry < vy0 || l.y - ry > vy1) continue;
      const p = poolFor(pools.lamp, l, spec, q, world, 0);
      ctx.globalAlpha = n;
      ctx.globalCompositeOperation = 'color-dodge';
      ctx.drawImage(tinted(p, 'dodge', lampDodge), p.x0, p.y0, p.w, p.h);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = n * 0.26;
      ctx.drawImage(tinted(p, 'warm', '#FFBB58'), p.x0, p.y0, p.w, p.h);
    }
  }
  // fires: one warm pool on the logs, an uneven ±5 % breath, and the second
  // life of the fire in the wet sand towards the viewer
  if (lights.bonfires) for (let i = 0; i < lights.bonfires.length; i++) {
    const b = lights.bonfires[i];
    const spec = (Core.artLight && Core.artLight(b.kind)) || null;
    if (!spec || !spec.pool) continue;
    const rx = spec.pool.rx / A, ry = spec.pool.ry / A;
    if (b.x + rx * 1.1 < vx0 || b.x - rx * 1.1 > vx1 || b.y + ry * 1.1 < vy0 || b.y - ry * 1.1 > vy1) continue;
    const p = poolFor(pools.fire, b, spec, q, world, 0.09);
    const fl = fireBreath(b, scene);
    const sw = p.w * fl, sh = p.h * fl;
    const x0 = b.x - sw / 2, y0 = b.y - sh / 2;
    ctx.globalAlpha = n * Math.min(1, fl);
    ctx.globalCompositeOperation = 'color-dodge';
    ctx.drawImage(tinted(p, 'dodge', fireDodge), x0, y0, sw, sh);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = n * 0.46 * fl;
    ctx.drawImage(tinted(p, 'warm', '#FF943F'), x0, y0, sw, sh);
    ctx.globalAlpha = 1;
    fireReturns(ctx, view, b, world, lights, scene, n, fl);
    fireRims(ctx, b, lights, scene, n * fl);
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  if (n > 0.05) {
    doorReveals(ctx, view, world, lights, scene, n, lampDodge);
    skyRims(ctx, lights, scene, n);
  }
}

/** The fire's breath (±5 %, two sines), shared by the pool and its return. */
const fireBreath = (b, scene) => {
  const t = scene.reducedMotion ? 0 : scene.t;
  return 1 + 0.03 * Math.sin(t * 9.1 + (b.seed || 0)) + 0.02 * Math.sin(t * 23.7 + (b.seed || 0) * 2.1);
};
const isWetSand = (world, scene, tx, ty) => world.groundAt(tx, ty) === G.SAND
  && (scene.region === 'pacific' || world.regionAt?.(tx, ty) === 'pacific');

/**
 * Gate-1 08 · the fire's second life in the wet sand: four broken horizontal
 * returns over 44 A towards the viewer, 4 / 3 / 2.5 / 1.5 A thick, shortening
 * 34 → 12 A and fading .48 → .08, shimmering at 6 fps. Masked to VISIBLE wet
 * sand: painted into a small strip clipped to the wet sand tiles it crosses,
 * then every figure (and tree, with lights.props) standing over it is cut out
 * of the strip, so the yellow hat in front of the fire keeps its own colour.
 * Composited after the exposure, at the colour it should read at night.
 */
const RETURN_W = [4, 3, 2.5, 1.5];
let retC = null, retX = null;
function cutFigures(cx, lights, x0, y0, x1, y1, q) {
  cx.globalCompositeOperation = 'destination-out';
  const cut = (s, ax, ay) => {
    if (!s || !s.canvas) return;
    const bd = s.bounds;
    if (ax + bd.x > x1 || ax + bd.x + bd.w < x0 || ay + bd.y > y1 || ay < y0) return;
    cx.drawImage(s.canvas, s.sx, s.sy, s.sw, s.sh, (ax + bd.x - x0) * q, (ay + bd.y - y0) * q, bd.w * q, bd.h * q);
  };
  for (let i = 0; i < (lights.actorN | 0); i++) cut(lights.actors[i], lights.actorX[i], lights.actorY[i]);
  for (let i = 0; i < (lights.propN | 0); i++) cut(lights.props[i], lights.propX[i], lights.propY[i]);
  cx.globalCompositeOperation = 'source-over';
}
function fireReturns(ctx, view, b, world, lights, scene, n, fl) {
  if (!world || !world.groundAt) return;
  const top = b.y + 3.2;                          // just under the logs' front edge
  const x0 = b.x - 5.5, x1 = b.x + 5.5, y0 = top - 1.5, y1 = top + 44 / A + 1.5;
  const tx0 = Math.floor(x0 / TILE), tx1 = Math.floor(x1 / TILE), ty0 = Math.floor(y0 / TILE), ty1 = Math.floor(y1 / TILE);
  const q = Math.max(2, view.k);
  const W = Math.ceil((x1 - x0) * q), H = Math.ceil((y1 - y0) * q);
  if (!retC || retC.width < W || retC.height < H) [retC, retX] = newCanvas(Math.max(W, retC ? retC.width : 0), Math.max(H, retC ? retC.height : 0));
  const cx = retX;
  cx.setTransform(1, 0, 0, 1, 0, 0);
  cx.globalCompositeOperation = 'source-over';
  cx.clearRect(0, 0, retC.width, retC.height);
  cx.save();
  cx.setTransform(q, 0, 0, q, -x0 * q, -y0 * q);
  cx.beginPath();
  let any = false;
  for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) {
    if (isWetSand(world, scene, tx, ty)) { cx.rect(tx * TILE, ty * TILE, TILE, TILE); any = true; }
  }
  if (!any) { cx.restore(); return; }
  cx.clip();
  const t = scene.reducedMotion ? 0 : Math.floor(scene.t * 6);   // 6 fps shimmer
  cx.lineCap = 'round';
  for (let k = 0; k < 4; k++) {
    const u = k / 3;
    const y = top + u * (44 / A);
    const len = (34 - 22 * u) / A * (0.92 + 0.08 * fl);
    const a = 0.48 - 0.4 * u;
    const jx = (tileHash(k, t, 3301 + (b.seed || 0)) - 0.5) * 0.9;
    cx.strokeStyle = 'rgba(255,178,94,' + a.toFixed(3) + ')';
    cx.lineWidth = RETURN_W[k] / A;
    const pieces = k === 0 ? 3 : 2;               // each stroke broken once or twice
    let x = b.x - len / 2 + jx;
    cx.beginPath();
    for (let s = 0; s < pieces; s++) {
      const w = (len / pieces) * (0.62 + 0.25 * tileHash(k, s, 3311));
      cx.moveTo(x, y + (s & 1) * 0.18); cx.lineTo(x + w, y + (s & 1) * 0.18);
      x += len / pieces;
    }
    cx.stroke();
  }
  cx.restore();
  cutFigures(cx, lights, x0, y0, x1, y1, q);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = n;
  ctx.drawImage(retC, 0, 0, W, H, x0, y0, W / q, H / q);
  ctx.globalAlpha = 1;
}

/**
 * Gate-1 08 · the amber fire-facing edge (2.5 A) on the people round a fire:
 * the figure minus itself shifted away from the fire, so only the side that
 * faces the flames takes it, inside the figure's own skin and cloth. Alpha
 * by distance from the fire (tiles): .42 within 0.8, .18 at 1.45, 0 at 1.7.
 */
const rimAlphaAt = (dTiles) => (dTiles <= 0.8 ? 0.42
  : dTiles <= 1.45 ? 0.42 - 0.24 * smooth(0.8, 1.45, dTiles)
    : dTiles < 1.7 ? 0.18 * (1 - smooth(1.45, 1.7, dTiles)) : 0);
let rimC = null, rimX = null;
function fireRims(ctx, b, lights, scene, n) {
  const N = lights.actorN | 0;
  if (!N || !lights.actors || scene.tier >= 2) return;
  const reach = 1.7 * TILE;
  for (let i = 0; i < N; i++) {
    const s = lights.actors[i], x = lights.actorX[i], y = lights.actorY[i];
    if (!s || !s.canvas) continue;
    // measured to the figure's chest, a third of the way up its bounds
    const cy = y + s.bounds.y * 0.4;
    const dx = b.x - x, dy = (b.y - 4) - cy, d = Math.hypot(dx, dy);
    const dFeet = Math.hypot(b.x - x, (b.y + 2) - y);
    if (dFeet > reach || d < 1) continue;
    const alpha = rimAlphaAt(dFeet / TILE) * n;
    if (alpha < 0.01) continue;
    if (!rimC || rimC.width < s.sw || rimC.height < s.sh) [rimC, rimX] = newCanvas(Math.max(s.sw, rimC ? rimC.width : 0), Math.max(s.sh, rimC ? rimC.height : 0));
    const sh = 2.5 * s.pxPerA, ux = dx / d, uy = dy / d;
    rimX.globalCompositeOperation = 'source-over';
    rimX.clearRect(0, 0, s.sw, s.sh);
    rimX.drawImage(s.canvas, s.sx, s.sy, s.sw, s.sh, 0, 0, s.sw, s.sh);
    rimX.globalCompositeOperation = 'destination-out';
    rimX.drawImage(s.canvas, s.sx, s.sy, s.sw, s.sh, -ux * sh, -uy * sh * 0.6, s.sw, s.sh);
    rimX.globalCompositeOperation = 'source-in';
    rimX.fillStyle = '#FFA24E'; rimX.fillRect(0, 0, s.sw, s.sh);
    rimX.globalCompositeOperation = 'source-over';
    const bd = s.bounds;
    ctx.globalAlpha = Math.min(1, alpha);
    ctx.drawImage(rimC, 0, 0, s.sw, s.sh, x + bd.x, y + bd.y, bd.w, bd.h);
  }
  ctx.globalAlpha = 1;
}

/**
 * Gate-1 08 · the cool sky plane at night: a broken 2 A #CBE9FF edge on the
 * upper-left faces of what meets the sky: caps and hair (16 %), roofs (16 %)
 * and the leading branches of trees (10 %). One mask per baked surface,
 * cached (the sun direction never changes), drawn once per visible surface.
 * People come from lights.actors; roofs and crowns from lights.props when the
 * renderer publishes them (requests-for-A, E-5), otherwise only people.
 */
const skyCache = new Map();        // surface → { c, key } (bounded)
const SKY = '#CBE9FF';
function skyMask(s, top, salt) {
  let m = skyCache.get(s);
  if (m) return m;
  const W = s.sw, H = Math.max(1, Math.ceil(s.sh * top));
  const [c, cx] = newCanvas(W, H);
  const sh = 2 * s.pxPerA;
  cx.drawImage(s.canvas, s.sx, s.sy, W, H, 0, 0, W, H);
  cx.globalCompositeOperation = 'destination-out';
  cx.drawImage(s.canvas, s.sx, s.sy, W, H, sh, sh * 0.8, W, H);
  // broken: knock out about a third of the edge in short seeded gaps
  const cell = 12 * s.pxPerA;
  for (let j = 0; j * cell < H; j++) for (let i = 0; i * cell < W; i++) {
    if (tileHash(i, j, salt) < 0.34) cx.fillRect(i * cell, j * cell, cell * (0.35 + 0.4 * tileHash(i, j, salt + 1)), cell);
  }
  cx.globalCompositeOperation = 'source-in';
  cx.fillStyle = SKY; cx.fillRect(0, 0, W, H);
  cx.globalCompositeOperation = 'source-over';
  m = { c, W, H, top };
  if (skyCache.size > 160) skyCache.delete(skyCache.keys().next().value);
  skyCache.set(s, m);
  return m;
}
function skyRim(ctx, s, x, y, top, alpha, salt) {
  if (!s || !s.canvas || s.fallback) return;
  const m = skyMask(s, top, salt);
  const bd = s.bounds;
  ctx.globalAlpha = alpha;
  ctx.drawImage(m.c, 0, 0, m.W, m.H, x + bd.x, y + bd.y, bd.w, bd.h * (m.H / s.sh));
}
function skyRims(ctx, lights, scene, n) {
  if (scene.interior || scene.tier >= 2 || n < 0.3) return;
  const k = smooth(0.3, 0.8, n);
  ctx.globalCompositeOperation = 'source-over';
  // people: the 16 nearest Youssef (a crowd beyond that keeps its plain night)
  const N = lights.actorN | 0, px = lights.player ? lights.player.x : 0, py = lights.player ? lights.player.y : 0;
  const lim = 16 * 16 * TILE * TILE / 4;
  let drawn = 0;
  for (let i = 0; i < N && drawn < 16; i++) {
    const dx = lights.actorX[i] - px, dy = lights.actorY[i] - py;
    if (N > 16 && dx * dx + dy * dy > lim) continue;
    skyRim(ctx, lights.actors[i], lights.actorX[i], lights.actorY[i], 0.42, 0.16 * k, 5101);
    drawn++;
  }
  const P = lights.propN | 0;
  if (P && lights.props) {
    for (let i = 0; i < P; i++) {
      const kind = lights.propKind ? lights.propKind[i] : 1;
      // roofs: the upper 46 % of a building's box; crowns: the upper 62 % of a tree
      if (kind === 1) skyRim(ctx, lights.props[i], lights.propX[i], lights.propY[i], 0.46, 0.16 * k, 5111);
      else if (kind === 2) skyRim(ctx, lights.props[i], lights.propX[i], lights.propY[i], 0.62, 0.1 * k, 5121);
    }
  }
  ctx.globalAlpha = 1;
}

/**
 * Gate-1 08 · light in the usable door's 5 A reveal at night: the reveal gets
 * its own warm colour back (dodge, as a lamp gives the paving) and #FFBB58 at
 * 12 %. Geometry from the building kit's plan (buildings.js: door column
 * floor(w/2), 44 × 72 A on three rows, 40 × 60 on two, 26 × 34 on one; the
 * reveal is the 5 A strip left of the leaf, above the sill and step stack).
 * Anyone standing in front of the door covers it (their figures are cut
 * out of the strip).
 */
let revC = null, revX = null;
const doorRects = [];
function doorReveals(ctx, view, world, lights, scene, n, dodge) {
  if (!world || !world.buildings || scene.interior) return;
  doorRects.length = 0;
  for (const b of world.buildings) {
    if (!(b.door || b.action)) continue;
    const rows = b.h;
    const dh = rows >= 3 ? 72 : rows === 2 ? 60 : 34, dw = rows >= 3 ? 44 : rows === 2 ? 40 : 26;
    const stack = rows >= 3 ? 26 : rows === 2 ? 13 : 8;
    const doorCx = Math.floor(b.w / 2) * 64 + 32;
    const x = b.x * TILE + (doorCx - dw / 2 - 1) / A, w = 5 / A;
    const yb = (b.y + b.h) * TILE - stack / A, y = yb - dh / A;
    if (x + w < view.ox || x > view.ox + view.w || yb < view.oy || y > view.oy + view.h) continue;
    // nobody in front of the door (the usual case): two flat fills, no offscreen
    let front = false;
    const N = lights.actorN | 0;
    for (let i = 0; i < N && !front; i++) {
      const s = lights.actors[i]; if (!s || !s.canvas) continue;
      const ax = lights.actorX[i], ay = lights.actorY[i], bd = s.bounds;
      front = !(ax + bd.x > x + w || ax + bd.x + bd.w < x || ay < yb || ay + bd.y > yb);
    }
    if (!front) { doorRects.push(x, y, w, dh / A); continue; }
    // the strip, minus any figure standing in front of it
    const q = Math.max(2, Math.ceil(view.k));
    const W = Math.ceil(w * q) + 1, H = Math.ceil((dh / A) * q) + 1;
    if (!revC || revC.width < W || revC.height < H) [revC, revX] = newCanvas(Math.max(W, revC ? revC.width : 0), Math.max(H, revC ? revC.height : 0));
    revX.globalCompositeOperation = 'source-over';
    revX.clearRect(0, 0, revC.width, revC.height);
    revX.fillStyle = '#fff'; revX.fillRect(0, 0, w * q, (dh / A) * q);
    revX.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < N; i++) {
      const s = lights.actors[i]; if (!s || !s.canvas) continue;
      const ax = lights.actorX[i], ay = lights.actorY[i], bd = s.bounds;
      if (ax + bd.x > x + w || ax + bd.x + bd.w < x || ay < yb || ay + bd.y > yb) continue; // only figures standing in front
      revX.drawImage(s.canvas, s.sx, s.sy, s.sw, s.sh, (ax + bd.x - x) * q, (ay + bd.y - y) * q, bd.w * q, bd.h * q);
    }
    revX.globalCompositeOperation = 'source-in';
    revX.fillStyle = dodge; revX.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'color-dodge';
    ctx.globalAlpha = n * 0.85;
    ctx.drawImage(revC, 0, 0, w * q, (dh / A) * q, x, y, w, dh / A);
    revX.globalCompositeOperation = 'source-in';
    revX.fillStyle = '#FFBB58'; revX.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = n * 0.12;
    ctx.drawImage(revC, 0, 0, w * q, (dh / A) * q, x, y, w, dh / A);
  }
  // the doors nobody stands in front of: two flat fills for all of them
  if (doorRects.length) {
    ctx.beginPath();
    for (let i = 0; i < doorRects.length; i += 4) ctx.rect(doorRects[i], doorRects[i + 1], doorRects[i + 2], doorRects[i + 3]);
    ctx.globalCompositeOperation = 'color-dodge';
    ctx.globalAlpha = n * 0.85; ctx.fillStyle = dodge; ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = n * 0.12; ctx.fillStyle = '#FFBB58'; ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}

// ═══ GROUND: morning across the rug, live foam ═══

/**
 * K4 (E4): one oblique patch of morning sun, 100–130 A wide, from the upper
 * left across the left third of the rug, #FFD39B at 12 % with 8 A softened
 * edges, clipped to the room's floor. Drawn on the ground before any body, so
 * furniture interrupts it where it stands.
 */
const RUG_PATCH = { w: 116 / A, soft: 8 / A, dir: [0.5, 1] };
let floorClip = { map: null, rects: null };
let patchMask = null;
function morningPatch(ctx, world, scene) {
  if (!world || world.id !== 'house' || (scene.night || 0) > 0.4) return;
  if (floorClip.map !== world) {
    const rects = [];
    for (let y = 0; y < world.h; y++) for (let x = 0; x < world.w; x++) {
      const g = world.groundAt(x, y);
      if (g === G.FLOOR || g === G.RUG) rects.push(x * TILE, y * TILE);
    }
    floorClip = { map: world, rects };
  }
  // the rug's left third: find the rug's extent once
  let rx0 = 1e9, ry0 = 1e9, rx1 = -1, ry1 = -1;
  for (let y = 0; y < world.h; y++) for (let x = 0; x < world.w; x++) {
    if (world.groundAt(x, y) !== G.RUG) continue;
    rx0 = Math.min(rx0, x); ry0 = Math.min(ry0, y); rx1 = Math.max(rx1, x); ry1 = Math.max(ry1, y);
  }
  if (rx1 < 0) return;
  const cx = (rx0 + (rx1 - rx0 + 1) / 6) * TILE + 4, cy = ((ry0 + ry1 + 1) / 2) * TILE;
  const [dx0, dy0] = RUG_PATCH.dir, dl = Math.hypot(dx0, dy0), dx = dx0 / dl, dy = dy0 / dl;
  const nx = -dy, ny = dx;                            // across the band
  const half = RUG_PATCH.w / 2, len0 = (cy - ry0 * TILE) + TILE * 0.9, len1 = (ry1 + 1) * TILE + 3 - cy;
  ctx.save();
  ctx.beginPath();
  const r = floorClip.rects;
  for (let i = 0; i < r.length; i += 2) ctx.rect(r[i], r[i + 1], TILE, TILE);
  ctx.clip();
  // the band: a parallelogram along the sun's direction, soft at both sides
  // and at both ends (two gradients combined once into a small cached mask)
  const L = (len0 + len1) / dy;
  if (!patchMask || patchMask.L !== L) {
    const pw = 64, ph = Math.max(8, Math.round(64 * L / RUG_PATCH.w));
    const [c, cc] = newCanvas(pw, ph);
    const sf = RUG_PATCH.soft / RUG_PATCH.w, ef = RUG_PATCH.soft / L;
    let g = cc.createLinearGradient(0, 0, pw, 0);
    g.addColorStop(0, 'rgba(255,211,155,0)'); g.addColorStop(sf, 'rgba(255,211,155,1)');
    g.addColorStop(1 - sf, 'rgba(255,211,155,1)'); g.addColorStop(1, 'rgba(255,211,155,0)');
    cc.fillStyle = g; cc.fillRect(0, 0, pw, ph);
    cc.globalCompositeOperation = 'destination-in';
    g = cc.createLinearGradient(0, 0, 0, ph);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(ef * 1.6, 'rgba(0,0,0,1)');
    g.addColorStop(1 - ef, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    cc.fillStyle = g; cc.fillRect(0, 0, pw, ph);
    patchMask = { c, L };
  }
  ctx.translate(cx, cy);
  ctx.transform(nx, ny, dx, dy, 0, 0);
  ctx.globalAlpha = 0.12;
  ctx.drawImage(patchMask.c, -half, -len0 / dy, RUG_PATCH.w, L);
  ctx.globalAlpha = 1;
  ctx.restore();
}

// Live foam (§3 "Move foam ±3 A in 3.6 s"; mid-pass B3): shores.js bakes the
// foam per shore tile into a small cached canvas; here it slides in and out
// across the waterline with a world-space phase. Still under reduced motion.
const foamCache = new Map();
let foamKey = '';
function liveFoam(ctx, view, world, scene) {
  if (!world || !world.groundAt || scene.interior) return;
  const key = scene.mapId + '|' + (scene.raster || 64);
  if (key !== foamKey) { foamKey = key; foamCache.clear(); }
  const x0 = Math.max(0, Math.floor(view.ox / TILE)), y0 = Math.max(0, Math.floor(view.oy / TILE));
  const x1 = Math.min(world.w - 1, Math.floor((view.ox + view.w) / TILE)), y1 = Math.min(world.h - 1, Math.floor((view.oy + view.h) / TILE));
  const t = scene.reducedMotion ? 0 : scene.t;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const g = world.groundAt(x, y);
    if (g !== G.WATER && g !== G.DEEP) continue;
    const k = y * 4096 + x;
    let f = foamCache.get(k);
    if (f === undefined) {
      f = shoreFoamTile(world, x, y, scene.raster || 64);
      foamCache.set(k, f);
      if (foamCache.size > 900) foamCache.delete(foamCache.keys().next().value);
    }
    if (!f) continue;
    // ±3 A along the shore normal, phase travelling along the coast
    const ph = Math.sin((t / 3.6) * TAU + (x * 0.9 + y * 0.55));
    const d = (3 / A) * ph;
    ctx.drawImage(f.canvas, x * TILE - 4 + f.nx * d, y * TILE - 4 + f.ny * d, TILE + 8, TILE + 8);
  }
}


// Gate-1 09, night half: over a small island's shallows the turquoise mix
// falls from .66 to .36 with the night (B's isleNightTile overlay, drawn at
// the night strength before the exposure). Cached per tile, nulls included.
const isleCache = new Map();
let isleKey = '';
function isleNight(ctx, view, world, scene) {
  const n = clamp01(scene.night || 0);
  if (n < 0.02 || typeof Shores.isleNightTile !== 'function' || !world || !world.groundAt) return;
  const key = scene.mapId + '|' + (scene.groundRaster || 64);
  if (key !== isleKey) { isleKey = key; isleCache.clear(); }
  const x0 = Math.max(0, Math.floor(view.ox / TILE)), y0 = Math.max(0, Math.floor(view.oy / TILE));
  const x1 = Math.min(world.w - 1, Math.floor((view.ox + view.w) / TILE)), y1 = Math.min(world.h - 1, Math.floor((view.oy + view.h) / TILE));
  ctx.globalAlpha = n;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const g = world.groundAt(x, y);
    if (g !== G.WATER && g !== G.DEEP && g !== G.SAND) continue;
    const k = y * 4096 + x;
    let f = isleCache.get(k);
    if (f === undefined) {
      try { f = Shores.isleNightTile(world, x, y, scene.groundRaster || 64); } catch (e) { f = null; }
      isleCache.set(k, f);
      if (isleCache.size > 1600) isleCache.delete(isleCache.keys().next().value);
    }
    if (f) ctx.drawImage(f.canvas, x * TILE, y * TILE, TILE, TILE);
  }
  ctx.globalAlpha = 1;
}

function groundPass(ctx, view, lights, scene) {
  const world = worldOf(lights);
  if (scene.interior) morningPatch(ctx, world, scene);
  else {
    isleNight(ctx, view, world, scene);
    liveFoam(ctx, view, world, scene);
  }
}

// ═══ WEATHER ═══

const wx = { mist: 0, rain: 0, fog: 0, init: false, map: null };
const MIST = [{ a: 0.08, v: 5, y: 0.3, h: 120 }, { a: 0.12, v: 11, y: 0.72, h: 90 }];
let mistBands = null;
/** Two irregular feathered bands (CSS px; tileable along x), built once. */
function makeMist() {
  return MIST.map((m, k) => {
    const W = 640, H = m.h;
    const [c, cx] = newCanvas(W / 2, H / 2);                // half resolution (§10)
    cx.scale(0.5, 0.5);
    for (let i = 0; i < 26; i++) {
      const x = tileHash(i, k, 4101) * W, y = H * (0.35 + 0.3 * tileHash(i, k, 4102));
      const rx = 60 + 110 * tileHash(i, k, 4103), ry = H * (0.16 + 0.2 * tileHash(i, k, 4104));
      for (const ox of [-W, 0, W]) {
        const g = cx.createRadialGradient(0, 0, 0, 0, 0, 1);
        g.addColorStop(0, 'rgba(226,238,238,0.55)'); g.addColorStop(0.6, 'rgba(226,238,238,0.22)'); g.addColorStop(1, 'rgba(226,238,238,0)');
        cx.save(); cx.translate(x + ox, y); cx.scale(rx, ry);
        cx.fillStyle = g; cx.beginPath(); cx.arc(0, 0, 1, 0, TAU); cx.fill();
        cx.restore();
      }
    }
    return { c, W, H };
  });
}
function ease(cur, target, dt, tau) { return cur + (target - cur) * (1 - Math.exp(-dt / tau)); }

registerWeatherPass((ctx, view, scene) => {
  const a = scene.atmosphere || {};
  // a sight limit (the grove) keeps the renderer's own fog hole
  if (a.sight > 0) { wx.mine = false; return false; }
  wx.mine = true;
  const dt = scene.dt || 0;
  if (!wx.init || wx.map !== scene.mapId) { wx.mist = a.mist || 0; wx.rain = a.rain || 0; wx.fog = a.fog || 0; wx.init = true; wx.map = scene.mapId; }
  wx.mist = ease(wx.mist, a.mist || 0, dt, 1.1);
  wx.rain = ease(wx.rain, a.rain || 0, dt, 1.1);
  wx.fog = ease(wx.fog, a.fog || 0, dt, 1.1);
  const cpb = view.cssPerBacking || 1;
  if (wx.fog > 0.01) {
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = wx.fog * 0.45; ctx.fillStyle = '#C8D2D8'; ctx.fillRect(0, 0, view.canvasW, view.canvasH);
    ctx.restore();
  }
  if (wx.mist > 0.01) {
    if (!mistBands) mistBands = makeMist();
    const t = scene.reducedMotion ? 0 : scene.t;
    const cssW = view.canvasW * cpb, cssH = view.canvasH * cpb, cssPerL = view.k * cpb;
    const wind = (a.wind || 0) < 0 ? -1 : 1;
    ctx.save();
    ctx.setTransform(1 / cpb, 0, 0, 1 / cpb, 0, 0);
    for (let k = 0; k < 2; k++) {
      const m = MIST[k], b = mistBands[k];
      // world-anchored rows (they don't ride with the camera), drifting with the wind
      const period = 9 * TILE * cssPerL;
      let y = ((m.y * period - view.oy * cssPerL) % period + period) % period - m.h / 2;
      const drift = (t * m.v * wind - view.ox * cssPerL) % b.W;
      ctx.globalAlpha = Math.min(1, wx.mist / 0.5) * (m.a / 0.55) * 0.55;
      for (; y < cssH; y += period) {
        for (let x = (drift % b.W) - b.W; x < cssW; x += b.W) ctx.drawImage(b.c, x, y, b.W, b.H);
      }
    }
    ctx.restore();
  }
  return true;
});

// Rain (§10, E3): at most 42 phone / 80 desktop strokes, 1 × 8 px, 19° from
// vertical, 24 % white, 230 px/s, and at most six elliptical splashes.
const RAIN_MAX = 160, SPLASH_MAX = 6;
const rX = new Float32Array(RAIN_MAX), rY = new Float32Array(RAIN_MAX), rL = new Float32Array(RAIN_MAX);
const sX = new Float32Array(SPLASH_MAX), sY = new Float32Array(SPLASH_MAX), sT = new Float32Array(SPLASH_MAX).fill(9);
let rainSeeded = 0, rainW = 0, rainH = 0, rainSeq = 0;
const SLANT = Math.tan((19 * Math.PI) / 180);
function drawRain(ctx, view, scene) {
  const storm = scene.atmosphere && scene.atmosphere.weather === 'storm' && scene.tier === 0 ? 2 : 1;   // §10: a storm doubles, within budget
  const n = Math.min(RAIN_MAX, Math.round((scene.touch ? 42 : 80) * storm * clamp01(wx.rain)));
  if (n < 1) return;
  const cpb = view.cssPerBacking || 1, W = view.canvasW * cpb, H = view.canvasH * cpb;
  const dt = scene.reducedMotion ? 0 : Math.min(0.05, scene.dt || 0);
  const dir = ((scene.atmosphere && scene.atmosphere.wind) || 0) < 0 ? -1 : 1;
  if (rainSeeded < RAIN_MAX || W !== rainW || H !== rainH) {
    for (let i = 0; i < RAIN_MAX; i++) { rX[i] = tileHash(i, 1, 4201) * (W + 60) - 30; rY[i] = tileHash(i, 2, 4202) * H; rL[i] = H * (0.3 + 0.7 * tileHash(i, 3, 4203)); }
    rainSeeded = RAIN_MAX; rainW = W; rainH = H;
  }
  const v = 230, vx = v * SLANT * dir;
  const dim = 1 - 0.55 * clamp01(scene.night || 0);
  ctx.save();
  ctx.setTransform(1 / cpb, 0, 0, 1 / cpb, 0, 0);
  ctx.strokeStyle = 'rgba(255,255,255,' + (0.24 * dim).toFixed(3) + ')';
  ctx.lineWidth = 1; ctx.lineCap = 'butt';
  ctx.beginPath();
  const lx = 8 * Math.sin((19 * Math.PI) / 180) * dir, ly = 8 * Math.cos((19 * Math.PI) / 180);
  for (let i = 0; i < n; i++) {
    rX[i] += vx * dt; rY[i] += v * dt;
    if (rY[i] > rL[i]) {
      // the drop lands: an elliptical splash, if one is free
      for (let s = 0; s < SPLASH_MAX; s++) if (sT[s] > 0.36) { sX[s] = rX[i]; sY[s] = rL[i]; sT[s] = 0; break; }
      rainSeq++;
      rY[i] = -10; rX[i] = tileHash(i, rainSeq, 4204) * (W + 60) - 30; rL[i] = H * (0.25 + 0.75 * tileHash(i, rainSeq, 4205));
    }
    ctx.moveTo(rX[i], rY[i]); ctx.lineTo(rX[i] + lx, rY[i] + ly);
  }
  ctx.stroke();
  ctx.lineWidth = 0.8;
  for (let s = 0; s < SPLASH_MAX; s++) {
    if (sT[s] > 0.36) continue;
    sT[s] += dt;
    const u = sT[s] / 0.36, r = 2 + 4 * u;
    ctx.strokeStyle = 'rgba(255,255,255,' + (0.24 * (1 - u) * dim).toFixed(3) + ')';
    ctx.beginPath(); ctx.ellipse(sX[s], sY[s], r, r * 0.34, 0, 0, TAU); ctx.stroke();
  }
  ctx.restore();
}


// Drifting weather (§10): snow 24 phone / 48 desktop flecks, 1.5–3 px,
// 16–33 px/s; leaves or petals 9 / 16 at 12–26 px/s. Screen space, CSS px,
// a fixed pool (no allocation), eased in and out with the atmosphere, dimmed
// at night like the rain, a quarter of the count under reduced motion. The
// engine's own story-weather spawns stand down while this runs (requests E-7).
const DRIFT_MAX = 48;
const dX = new Float32Array(DRIFT_MAX), dY = new Float32Array(DRIFT_MAX), dV = new Float32Array(DRIFT_MAX), dS = new Float32Array(DRIFT_MAX), dP = new Float32Array(DRIFT_MAX);
let driftW = 0, driftH = 0, driftKind = '', driftSeq = 0;
const LEAF_COLS = ['#D24C45', '#E8763A', '#F2A93B', '#C9632E'];
const PETAL_COLS = ['#F7A8C8', '#F48CB4', '#FFD0E0', '#F6D36A'];
function leafPath(ctx, r) {
  // a small five-lobed maple leaf, r = half its width
  ctx.beginPath();
  for (let k = 0; k <= 10; k++) {
    const a = -Math.PI / 2 + (k / 10) * TAU, rr = k % 2 ? r * 0.45 : r;
    const x = Math.cos(a) * rr, y = Math.sin(a) * rr * (k === 5 ? 0.6 : 1);
    k ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
  }
  ctx.closePath();
}
function drawDrift(ctx, view, scene) {
  const a = scene.atmosphere || {};
  wx.snow = ease(wx.snow || 0, a.snow || 0, scene.dt || 0, 1.1);
  wx.leaves = ease(wx.leaves || 0, a.leaves || 0, scene.dt || 0, 1.1);
  wx.petals = ease(wx.petals || 0, a.petals || 0, scene.dt || 0, 1.1);
  const kind = wx.snow > 0.01 ? 'snow' : wx.leaves > 0.01 ? 'leaves' : wx.petals > 0.01 ? 'petals' : '';
  if (!kind) return;
  const amt = kind === 'snow' ? wx.snow : kind === 'leaves' ? wx.leaves : wx.petals;
  const max = kind === 'snow' ? (scene.touch ? 24 : 48) : (scene.touch ? 9 : 16);
  const n = Math.round(max * clamp01(amt / 0.6) * (scene.reducedMotion ? 0.25 : 1) * (scene.decor || 1));
  if (n < 1) return;
  const cpb = view.cssPerBacking || 1, W = view.canvasW * cpb, H = view.canvasH * cpb;
  const dt = Math.min(0.05, scene.dt || 0);
  if (kind !== driftKind || W !== driftW || H !== driftH) {
    for (let i = 0; i < DRIFT_MAX; i++) {
      dX[i] = tileHash(i, 1, 4501) * W; dY[i] = tileHash(i, 2, 4502) * H;
      dV[i] = kind === 'snow' ? 16 + 17 * tileHash(i, 3, 4503) : 12 + 14 * tileHash(i, 3, 4503);
      dS[i] = tileHash(i, 4, 4504); dP[i] = tileHash(i, 5, 4505) * TAU;
    }
    driftKind = kind; driftW = W; driftH = H;
  }
  const wind = a.wind || 0, t = scene.t || 0;
  const dim = 1 - 0.5 * clamp01(scene.night || 0);
  ctx.save();
  ctx.setTransform(1 / cpb, 0, 0, 1 / cpb, 0, 0);
  if (kind === 'snow') ctx.fillStyle = 'rgba(244,250,255,' + (0.85 * dim).toFixed(3) + ')';
  if (kind === 'snow') ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const sway = Math.sin(t * (1.2 + dS[i]) + dP[i]) * (kind === 'snow' ? 6 : 10);
    dY[i] += dV[i] * dt;
    dX[i] += (wind * 22 + (kind === 'snow' ? 0 : 6)) * dt;
    if (dY[i] > H + 8 || dX[i] > W + 12 || dX[i] < -12) {
      driftSeq++;
      dY[i] = -8; dX[i] = tileHash(i, driftSeq, 4506) * W;
    }
    const x = dX[i] + sway, y = dY[i];
    if (kind === 'snow') {
      const r = 0.75 + 0.75 * dS[i];               // 1.5–3 px across
      ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, TAU);
    } else {
      const cols = kind === 'leaves' ? LEAF_COLS : PETAL_COLS;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(dP[i] + t * (0.8 + dS[i]));
      ctx.scale(1, 0.35 + 0.65 * Math.abs(Math.sin(t * (1.6 + dS[i]) + dP[i])));   // turning as it falls
      ctx.globalAlpha = 0.9 * dim;
      ctx.fillStyle = cols[i % cols.length];
      if (kind === 'leaves') leafPath(ctx, 3.4 + 1.2 * dS[i]);
      else { ctx.beginPath(); ctx.ellipse(0, 0, 2.6, 1.5, 0, 0, TAU); }
      ctx.fill();
      ctx.restore();
    }
  }
  if (kind === 'snow') ctx.fill();
  ctx.restore();
}

/**
 * Stars only as reflections on open water (E3): short broken horizontals,
 * a few per screen, kept off the shore so they never touch foam or sand.
 */
function starReflections(ctx, view, world, scene) {
  const a = scene.atmosphere || {};
  const n = clamp01(scene.night || 0);
  if (!a.stars || n < 0.3 || !world || !world.groundAt) return;
  const x0 = Math.max(1, Math.floor(view.ox / TILE)), y0 = Math.max(1, Math.floor(view.oy / TILE));
  const x1 = Math.min(world.w - 2, Math.floor((view.ox + view.w) / TILE)), y1 = Math.min(world.h - 2, Math.floor((view.oy + view.h) / TILE));
  const t = scene.reducedMotion ? 0 : scene.t;
  const isW = (g) => g === G.WATER || g === G.DEEP;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineWidth = 1.3 / A;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const h = tileHash(x, y, 4301);
    if (h > 0.34) continue;
    if (!isW(world.groundAt(x, y)) || !isW(world.groundAt(x - 1, y)) || !isW(world.groundAt(x + 1, y)) || !isW(world.groundAt(x, y - 1)) || !isW(world.groundAt(x, y + 1))) continue;
    const px = x * TILE + 3 + tileHash(x, y, 4302) * 10, py = y * TILE + 3 + tileHash(x, y, 4303) * 10;
    const tw = 0.55 + 0.45 * Math.sin(t * (0.8 + h * 2) + h * 40);
    const len = (6 + 7 * tileHash(x, y, 4304)) / A;
    ctx.strokeStyle = 'rgba(226,236,255,' + (0.5 * tw * n).toFixed(3) + ')';
    ctx.beginPath();
    ctx.moveTo(px, py); ctx.lineTo(px + len * 0.45, py);
    ctx.moveTo(px + len * 0.62, py + 0.25); ctx.lineTo(px + len, py + 0.25);
    ctx.stroke();
  }
  ctx.restore();
}

let flash = 0, flashCool = 4;
function lightning(ctx, view, scene) {
  const a = scene.atmosphere || {};
  if (!a.lightning || scene.reducedMotion) return;
  const dt = scene.dt || 0;
  flashCool -= dt;
  if (flashCool <= 0) { flash = 1; flashCool = 4 + tileHash(Math.floor(scene.t), 5, 4401) * 7; }
  if (flash <= 0.01) return;
  flash *= Math.exp(-dt * 7);
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = 'rgba(214,226,255,' + (0.12 * flash).toFixed(3) + ')'; // a sheet, never a white-out
  ctx.fillRect(0, 0, view.canvasW, view.canvasH);
  ctx.restore();
}

function afterPass(ctx, view, lights, scene) {
  if (scene.interior || !wx.mine) return;
  const world = worldOf(lights);
  starReflections(ctx, view, world, scene);
  drawRain(ctx, view, scene);
  drawDrift(ctx, view, scene);
  lightning(ctx, view, scene);
}


// ═══ FIELD: set-piece veil, aperture, beam and timed terrain (E-6) ═══
// The renderer calls these through Core.hooks when it routes them (requests
// E-6); each returns false when it can't draw, so the renderer's own pass
// stays the fallback. Ctx arrives on the world transform (L).

const FOG = '#B0C2BE', DARK = '#060A14';
let veilC = null, veilX = null;
/** Fog or darkness with soft holes for Youssef's sight, point lights and beams (¼ backing). */
function drawVeil(ctx, spec, o) {
  if (!spec) return false;
  const v = o.view;
  const vw = Math.ceil(v.canvasW / 4), vh = Math.ceil(v.canvasH / 4);
  if (!veilC || veilC.width !== vw || veilC.height !== vh) [veilC, veilX] = newCanvas(vw, vh);
  const c = veilX, tMs = o.tMs, dark = spec.mode === 'dark';
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.globalCompositeOperation = 'source-over';
  c.clearRect(0, 0, vw, vh);
  c.globalAlpha = veilAt(spec, tMs);
  c.fillStyle = dark ? DARK : FOG;
  c.fillRect(0, 0, vw, vh);
  c.globalAlpha = 1;
  c.globalCompositeOperation = 'destination-out';
  c.setTransform(v.k / 4, 0, 0, v.k / 4, v.e / 4, v.f / 4);
  const hole = (cx, cy, r, inner = 0.45) => {
    const g = c.createRadialGradient(cx, cy, r * inner, cx, cy, r);
    g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g; c.fillRect(cx - r, cy - r, r * 2, r * 2);
  };
  const p = o.player;
  const sight = (spec.sight || 0) + (o.flash && dark && !spec.fixedSight ? 2 : 0);
  if (sight > 0 && p) hole(p.px + 8, p.py + 8, sight * TILE + 8);
  const beams = [], glows = [];
  for (const l of spec.lights || []) {
    const cx = l.x * TILE + 8, cy = l.y * TILE + 8;
    if (l.kind === 'point') { hole(cx, cy, (l.r || 1) * TILE + 8); if (l.glow) glows.push(l); }
    else if (l.kind === 'beam') {
      const a = beamAngle(l, tMs), half = (l.spread || 0.3) / 2, len = (l.length || 8) * TILE + 8;
      beams.push({ cx, cy, a, half, len, color: l.color });
      const g = c.createRadialGradient(cx, cy, 0, cx, cy, len);
      g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.8, 'rgba(0,0,0,0.9)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g;
      c.beginPath(); c.moveTo(cx, cy); c.arc(cx, cy, len, a - half, a + half); c.closePath(); c.fill();
      hole(cx, cy, TILE * 1.5);
    }
  }
  c.globalCompositeOperation = 'source-over';
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(veilC, 0, 0, vw * 4, vh * 4);
  ctx.restore();
  // what the beam and the lanterns light is the GROUND inside them: a warm
  // wash that falls off along the fan, a small pool under each lantern.
  // Nothing in the air (§10: no halo, no additive glow).
  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  for (const b of beams) {
    const g = ctx.createRadialGradient(b.cx, b.cy, 0, b.cx, b.cy, b.len);
    g.addColorStop(0, 'rgba(255,233,168,0.2)'); g.addColorStop(0.6, 'rgba(255,233,168,0.12)'); g.addColorStop(1, 'rgba(255,233,168,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(b.cx, b.cy); ctx.arc(b.cx, b.cy, b.len, b.a - b.half, b.a + b.half); ctx.closePath(); ctx.fill();
  }
  const still = o.scene && o.scene.reducedMotion;
  for (const l of glows) {
    const fl = still ? 1 : 0.94 + 0.06 * Math.sin(tMs / 160 + l.x * 1.7);
    const cx = l.x * TILE + 8, cy = l.y * TILE + 13;
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, 13);
    const col = parseColor(l.color || '#FFD070') || [255, 208, 112];
    g.addColorStop(0, `rgba(${col[0]},${col[1]},${col[2]},${(0.26 * fl).toFixed(3)})`);
    g.addColorStop(0.45, `rgba(${col[0]},${col[1]},${col[2]},${(0.12 * fl).toFixed(3)})`);
    g.addColorStop(1, `rgba(${col[0]},${col[1]},${col[2]},0)`);
    ctx.fillStyle = g;
    ctx.save(); ctx.translate(cx, cy); ctx.scale(1, 0.5); ctx.translate(-cx, -cy);
    ctx.beginPath(); ctx.arc(cx, cy, 13, 0, TAU); ctx.fill();
    ctx.restore();
  }
  ctx.restore();
  return true;
}

/**
 * Timed terrain (a rising tide, a dream's tide of stars): the covered tiles as
 * one body of water in the shore palette (#248BB0 middle, #49D6C5 where it
 * thins against dry ground), short broken ripples, and a broken ivory foam
 * front only where water meets dry ground. 'stars': deep night water with
 * small round points of light.
 */
function drawTerrain(ctx, ov, o) {
  const cov = ov.covers;
  if (typeof cov !== 'function') return false;
  const { x0, y0, x1, y1, t } = o;
  const stars = ov.style === 'stars';
  const tiles = [];
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (cov(x, y)) tiles.push(x, y);
  if (!tiles.length) return true;
  ctx.save();
  ctx.fillStyle = stars ? '#141A4A' : (ov.color || '#248BB0');
  ctx.beginPath();
  for (let i = 0; i < tiles.length; i += 2) ctx.rect(tiles[i] * TILE, tiles[i + 1] * TILE, TILE, TILE);
  ctx.fill();
  ctx.lineCap = 'round';
  for (let i = 0; i < tiles.length; i += 2) {
    const x = tiles[i], y = tiles[i + 1], px = x * TILE, py = y * TILE;
    const up = !cov(x, y - 1), dn = !cov(x, y + 1), lf = !cov(x - 1, y), rt = !cov(x + 1, y);
    if (stars) {
      for (let k = 0; k < 3; k++) {
        const h = tileHash(x, y, 11 + k);
        const on = (Math.sin(t * (1.5 + h * 3) + h * 20) + 1) / 2;
        ctx.fillStyle = `rgba(230,236,255,${(0.35 + 0.55 * on).toFixed(3)})`;
        ctx.beginPath(); ctx.arc(px + 1.5 + h * 13, py + 1.5 + tileHash(x, y, 21 + k) * 13, 0.32 + 0.22 * tileHash(x, y, 31 + k), 0, TAU); ctx.fill();
      }
      if (rt || up) {
        ctx.strokeStyle = 'rgba(200,214,255,0.7)'; ctx.lineWidth = 2 / A;
        ctx.beginPath();
        if (rt) { ctx.moveTo(px + TILE - 0.6, py + 2); ctx.lineTo(px + TILE - 0.6, py + 6); ctx.moveTo(px + TILE - 0.6, py + 9); ctx.lineTo(px + TILE - 0.6, py + 13); }
        if (up) { ctx.moveTo(px + 2, py + 0.6); ctx.lineTo(px + 7, py + 0.6); ctx.moveTo(px + 10, py + 0.6); ctx.lineTo(px + 14, py + 0.6); }
        ctx.stroke();
      }
      continue;
    }
    // thinning water against dry ground
    if (up || dn || lf || rt) {
      ctx.fillStyle = 'rgba(73,214,197,0.42)';
      if (up) ctx.fillRect(px, py, TILE, 3.5);
      if (dn) ctx.fillRect(px, py + TILE - 3.5, TILE, 3.5);
      if (lf) ctx.fillRect(px, py, 3.5, TILE);
      if (rt) ctx.fillRect(px + TILE - 3.5, py, 3.5, TILE);
    }
    // two short broken ripples per tile, drifting
    const w = (Math.sin(t * 2.4 + x * 0.9 + y * 1.7) + 1) * 1.6;
    ctx.strokeStyle = 'rgba(152,244,223,0.42)'; ctx.lineWidth = 1.5 / A;
    ctx.beginPath();
    ctx.moveTo(px + 2 + w, py + 4.5); ctx.lineTo(px + 6 + w, py + 4.5);
    ctx.moveTo(px + 8.5 - w, py + 11); ctx.lineTo(px + 12.5 - w, py + 11);
    ctx.stroke();
    // the front: broken ivory foam beads where the water meets dry ground
    if (up || dn || lf || rt) {
      const bob = Math.sin(t * 4 + x) * 0.35;
      ctx.fillStyle = 'rgba(255,253,242,0.85)';
      const bead = (bx, by) => { ctx.beginPath(); ctx.ellipse(bx, by, 0.9, 0.55, 0, 0, TAU); ctx.fill(); };
      for (let k = 0; k < 6; k++) {
        if (tileHash(x * 7 + k, y, 1201) < 0.3) continue;   // the gaps
        const u = (k + 0.5) / 6 * TILE;
        if (up) bead(px + u, py + 0.7 + bob);
        if (dn) bead(px + u, py + TILE - 0.7);
        if (lf) bead(px + 0.7, py + u);
        if (rt) bead(px + TILE - 0.7, py + u);
      }
    }
  }
  ctx.restore();
  return true;
}
if (Core.hooks) {
  Core.hooks.weatherDrift = true;   // light.js draws snow, leaves and petals (E-7)
  Core.hooks.visibility = (ctx, spec, o) => { try { return drawVeil(ctx, spec, o); } catch (e) { return false; } };
  Core.hooks.terrainOverlay = (ctx, ov, o) => { try { return drawTerrain(ctx, ov, o); } catch (e) { return false; } };
}

// ═══ Registration ═══
// The light model retires the renderer's legacy night (contracts §6, A/F 1).
if (typeof Core.registerLightModel === 'function') {
  setLiveFoam(true);
  Core.registerLightModel({ ground: groundPass, exposure: exposurePass, after: afterPass });
}
