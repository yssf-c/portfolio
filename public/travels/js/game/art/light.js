// ═══════════════════════════════════════════════
// ART · LIGHT — Owner E (weather and field). Contract: contracts.md §E.
//
// registerLight(kind, LightSpec)
//   pool: { rx, ry, dy? }   A radii of the hole the light cuts in the night mask
//                           (an ellipse on the ground; dy shifts it from the pivot)
//   draw(ctx, l, scene, halo)  optional additive glow, drawn after the mask in
//                           'lighter' mode on the world transform (L). l = { x, y,
//                           kind, seed? } in world L (the emitter's pivot + offset).
//                           When halo is false (low tier) draw the core only.
// registerLightSource(O.CODE, kind, [dxA, dyA]) — which objects emit; the
//   offset moves the emitter from the object's pivot. Buildings emit through
//   their windows() (buildings.js) and emissive masks.
// registerSunHook((atmosphere, scene) → { len, alpha }) — shadow length
//   multiplier (noon .65, day 1, sunset 1.45, indoors .45) and cast opacity
//   (day .23, cloudy .14, night .09). Default: the renderer's own reading.
// registerGradePass((ctx, view, scene) → bool)   replaces the built-in grade
// registerWeatherPass((ctx, view, scene) → bool) replaces mist, fog, rain,
//   stars and lightning outdoors. Return false to fall back for that frame.
//   view = { ox, oy, w, h (world L), k, e, f (the shared transform), canvasW,
//   canvasH, cssPerBacking }. ctx carries the world transform; to draw in
//   CSS px, ctx.setTransform(1 / cssPerBacking, 0, 0, 1 / cssPerBacking, 0, 0).
// scene (core.js) carries night, tier, decor, reflections, reducedMotion,
// atmosphere, region, sun and cast — read it, don't write it.
// ═══════════════════════════════════════════════

import { O } from '../tiles.js';
import { registerLight, registerLightSource } from './core.js';

const A = 4; // A per L

// ── Worked example: the street lamp and the bonfire (§10 night lights) ──
// Lamp: centre #FFF6B0, halo #FFBB58 at 32 % to zero by 48 A, pavement
// ellipse radii 85, 43 with stops 0/.34, 45/.18, 100/0. Bonfire 126, 70,
// orange #FF943F at 46 % centre, small 5 % flicker.
registerLight('lamp', {
  pool: { rx: 85, ry: 43 },
  draw(ctx, l, scene, halo) {
    const n = scene.night;
    ctx.save();
    ctx.translate(l.x, l.y);
    ctx.scale(1, 43 / 85);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 85 / A);
    g.addColorStop(0, 'rgba(255,187,88,' + (0.34 * n) + ')');
    g.addColorStop(0.45, 'rgba(255,187,88,' + (0.18 * n) + ')');
    g.addColorStop(1, 'rgba(255,187,88,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, 85 / A, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    if (!halo) return;
    const hy = l.y - 72 / A; // the glass, 72 A above the foot
    const h = ctx.createRadialGradient(l.x, hy, 0, l.x, hy, 48 / A);
    h.addColorStop(0, 'rgba(255,246,176,' + (0.32 * n) + ')');
    h.addColorStop(1, 'rgba(255,187,88,0)');
    ctx.fillStyle = h;
    ctx.beginPath(); ctx.arc(l.x, hy, 48 / A, 0, Math.PI * 2); ctx.fill();
  },
});
registerLightSource(O.LAMP, 'lamp', [0, 0]);

registerLight('bonfire', {
  pool: { rx: 126, ry: 70 },
  draw(ctx, l, scene) {
    const n = scene.night;
    const fl = scene.reducedMotion ? 1 : 1 + Math.sin(scene.t * 11 + (l.seed || 0)) * 0.05;
    ctx.save();
    ctx.translate(l.x, l.y);
    ctx.scale(1, 70 / 126);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, (126 / A) * fl);
    g.addColorStop(0, 'rgba(255,148,63,' + (0.46 * n) + ')');
    g.addColorStop(0.5, 'rgba(255,148,63,' + (0.16 * n) + ')');
    g.addColorStop(1, 'rgba(255,148,63,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, (126 / A) * fl, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  },
});
registerLightSource(O.BONFIRE ?? 20, 'bonfire', [0, -28]);
