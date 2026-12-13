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

// ── Worked example: Youssef's surfboard (shallow water, §6 vehicles) ──
// The top of the board as a flattened ellipse with a stringer, a rail
// highlight on the lit edge and a broken wash line downstream.
registerVehicle('surfboard', {
  size: [72, 24],
  pivot: [36, 18],
  shadow: null,
  draw(ctx) {
    ctx.fillStyle = 'rgba(255,253,242,0.55)'; // wash
    ctx.beginPath(); ctx.ellipse(36, 19, 34, 4, 0, 0, Math.PI * 2); ctx.fill();
    const g = ctx.createLinearGradient(0, 6, 0, 18);
    g.addColorStop(0, '#FFFDF2'); g.addColorStop(0.54, '#F2E6C8'); g.addColorStop(1, '#C9B48E');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(6, 12); ctx.quadraticCurveTo(18, 4, 46, 5); ctx.quadraticCurveTo(70, 7, 68, 12); ctx.quadraticCurveTo(66, 18, 44, 18); ctx.quadraticCurveTo(14, 18, 6, 12); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#EF5244'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(12, 11.5); ctx.quadraticCurveTo(40, 10, 64, 11); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(14, 8); ctx.quadraticCurveTo(30, 5, 50, 6); ctx.stroke();
  },
});
