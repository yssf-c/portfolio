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
import { setLiveFoam, shoreFoamTile } from './shores.js';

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
    const t = scene.reducedMotion ? 0 : scene.t;
    const fl = 1 + 0.03 * Math.sin(t * 9.1 + (b.seed || 0)) + 0.02 * Math.sin(t * 23.7 + (b.seed || 0) * 2.1);
    const sw = p.w * fl, sh = p.h * fl;
    const x0 = b.x - sw / 2, y0 = b.y - sh / 2;
    ctx.globalAlpha = n * Math.min(1, fl);
    ctx.globalCompositeOperation = 'color-dodge';
    ctx.drawImage(tinted(p, 'dodge', fireDodge), x0, y0, sw, sh);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = n * 0.46 * fl;
    ctx.drawImage(tinted(p, 'warm', '#FF943F'), x0, y0, sw, sh);
    ctx.globalAlpha = 1;
    fireOnWetSand(ctx, b, world, scene, n, fl);
    fireRims(ctx, b, lights, scene, n * fl);
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}

/**
 * 3–5 broken horizontal strokes over 44 A towards the viewer, shortening and
 * fading .48 → .08 (§3 warm reflections, E2). Only where the sand below the
 * logs is wet (the Pacific beach after rain, or the tide line): no beam is
 * invented across dry beach.
 */
function fireOnWetSand(ctx, b, world, scene, n, fl) {
  if (!world || !world.groundAt) return;
  const tx = Math.floor(b.x / TILE), ty = Math.floor((b.y + 4) / TILE);
  const below = world.groundAt(tx, ty + 1), here = world.groundAt(tx, ty);
  const wet = (g) => g === G.SAND && (scene.region === 'pacific' || world.regionAt?.(tx, ty) === 'pacific');
  if (!wet(here) && !wet(below)) return;
  const t = scene.reducedMotion ? 0 : Math.floor(scene.t * 6) / 6; // 6 fps shimmer, world-seeded
  const top = b.y + 3.2;                          // just under the logs' front edge
  const strokes = 4;
  ctx.globalCompositeOperation = 'source-over';
  ctx.lineCap = 'round';
  for (let k = 0; k < strokes; k++) {
    const u = k / (strokes - 1);
    const y = top + u * (44 / A);
    const len = (34 - 22 * u) / A * (0.92 + 0.08 * fl);
    const a = (0.48 - 0.4 * u) * n;
    const jx = (tileHash(k, Math.floor(t * 6), 3301 + (b.seed || 0)) - 0.5) * 0.9;
    ctx.strokeStyle = 'rgba(255,178,94,' + a.toFixed(3) + ')';
    ctx.lineWidth = (2.6 - 1.2 * u) / A * 2;
    // each stroke broken once or twice
    const pieces = k === 0 ? 3 : 2;
    let x = b.x - len / 2 + jx;
    ctx.beginPath();
    for (let s = 0; s < pieces; s++) {
      const w = (len / pieces) * (0.62 + 0.25 * tileHash(k, s, 3311));
      ctx.moveTo(x, y + (s & 1) * 0.18); ctx.lineTo(x + w, y + (s & 1) * 0.18);
      x += len / pieces;
    }
    ctx.stroke();
  }
}

/**
 * E2: a 2–3 A amber edge only on the fire-facing side of the people within
 * 1.7 tiles: the figure minus itself shifted 2.5 A away from the fire. Needs
 * the renderer's actor list (requests-for-A E-2); without it the pool alone
 * lights the group.
 */
let rimC = null, rimX = null;
function fireRims(ctx, b, lights, scene, n) {
  const N = lights.actorN | 0;
  if (!N || !lights.actors || scene.tier >= 2) return;
  const reach = 1.7 * TILE;
  for (let i = 0; i < N; i++) {
    const s = lights.actors[i], x = lights.actorX[i], y = lights.actorY[i];
    if (!s || !s.canvas) continue;
    const dx = b.x - x, dy = (b.y + 2) - y, d = Math.hypot(dx, dy);
    if (d > reach || d < 1) continue;
    const k = (1 - d / reach);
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
    ctx.globalAlpha = Math.min(1, 0.62 * k * n);
    ctx.drawImage(rimC, 0, 0, s.sw, s.sh, x + bd.x, y + bd.y, bd.w, bd.h);
  }
  ctx.globalAlpha = 1;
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

function groundPass(ctx, view, lights, scene) {
  const world = worldOf(lights);
  if (scene.interior) morningPatch(ctx, world, scene);
  else liveFoam(ctx, view, world, scene);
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
const RAIN_MAX = 80, SPLASH_MAX = 6;
const rX = new Float32Array(RAIN_MAX), rY = new Float32Array(RAIN_MAX), rL = new Float32Array(RAIN_MAX);
const sX = new Float32Array(SPLASH_MAX), sY = new Float32Array(SPLASH_MAX), sT = new Float32Array(SPLASH_MAX).fill(9);
let rainSeeded = 0, rainW = 0, rainH = 0, rainSeq = 0;
const SLANT = Math.tan((19 * Math.PI) / 180);
function drawRain(ctx, view, scene) {
  const n = Math.round((scene.touch ? 42 : 80) * clamp01(wx.rain));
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
  lightning(ctx, view, scene);
}

// ═══ Registration ═══
// The light model retires the renderer's legacy night (contracts §6, A/F 1).
if (typeof Core.registerLightModel === 'function') {
  setLiveFoam(true);
  Core.registerLightModel({ ground: groundPass, exposure: exposurePass, after: afterPass });
}
