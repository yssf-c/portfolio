// ═══════════════════════════════════════════════
// ART · TRANSIT — Owner C (scenery). Contract: contracts.md §C.
//
// registerVehicle(id, ArtSpec) — ids the renderer and the facade ask for:
//   'surfboard', 'kayak'  under Youssef on water (pivot = his feet: world
//                         (px + 8, py + 16) L); a live(ctx, a) layer may move
//                         the paddle / wake.
//   'ferry'               world.ferries; pivot at (f.x·16 + 8, f.y·16 + 16) L;
//                         mirrored for the westbound boat (dest HALIFAX).
//   'car', 'train', 'plane'  the travel overlay (js/ui/fly.js) through
//                         makeCar / makeTrain / makePlane. Baked at 1 px per A;
//                         keep the legacy aspect (car 24:16, train 48:16,
//                         plane 24:16) or ask Owner F to resize .fly-plane.
// Boats on the map (O.BOAT, O.YACHT) are objects: registerObject in props.js
// or here. ArtSpec as in plants.js; shadow null for things floating on water.
// ═══════════════════════════════════════════════

import { registerVehicle } from './core.js';
import { formGrad, edgeOf, rimFill, rgba } from './plants.js';

// ── Youssef's surfboard under him in shallow water (§6 vehicles) ──
// The deck seen from the elevated front view: a long flattened pointed oval,
// a darker rail band on the near (lower) edge for thickness, the stringer,
// a nose band, and a broken wash line on the water around it. No glints.

function deck(c) {
  c.beginPath(); c.moveTo(4, 12);
  c.bezierCurveTo(10, 5, 30, 4.5, 50, 5.5);
  c.quadraticCurveTo(68, 7, 69, 11.5);
  c.quadraticCurveTo(67, 17, 46, 17.5);
  c.bezierCurveTo(26, 18, 10, 17, 4, 12);
  c.closePath();
}
registerVehicle('surfboard', {
  size: [72, 24],
  pivot: [36, 18],
  shadow: null,
  draw(ctx) {
    ctx.fillStyle = 'rgba(255,253,242,0.45)'; // wash: broken, not a full ring
    for (const [x, w] of [[6, 14], [26, 18], [52, 14]]) { ctx.beginPath(); ctx.ellipse(x + w / 2, 19.5, w / 2, 2.2, 0, 0, Math.PI * 2); ctx.fill(); }
    rimFill(ctx, deck, formGrad(ctx, 10, 5, 40, 18, ['#FFFDF2', '#EEE6D2', '#BFB39C']), edgeOf('#BFB39C'), 0.6, 1.6);
    ctx.save(); deck(ctx); ctx.clip();
    ctx.fillStyle = rgba('#BFB39C', 0.7); ctx.fillRect(0, 14.5, 72, 4);          // the near rail
    ctx.strokeStyle = '#EF5244'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(8, 11.2); ctx.quadraticCurveTo(38, 10.4, 66, 11); ctx.stroke(); // stringer
    ctx.fillStyle = '#EF5244'; ctx.fillRect(54, 4, 3.5, 14);                    // nose band
    ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.beginPath(); ctx.ellipse(30, 9, 8, 2.2, 0, 0, Math.PI * 2); ctx.fill(); // wax
    ctx.restore();
  },
});
