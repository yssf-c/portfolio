// ═══════════════════════════════════════════════
// ART · PLANTS — Owner C (scenery). Contract: contracts.md §C.
//
// registerObject(O.CODE, ArtSpec) for trees, palms, bushes, flowers in pots…
// ArtSpec:
//   size: [w, h]        A, the drawing box (core adds 2 A transparent padding)
//   pivot: [x, y]       A inside the box: the ground contact point. It lands on
//                       the object's tile at (x·16 + 8, y·16 + 16) L, i.e. the
//                       tile's bottom-centre. Keep the trunk / foot on the
//                       blocked cell; the crown may overhang anywhere.
//   draw(ctx, a)        ctx in A, origin at the box's top-left.
//                       a = { variant, frame, seed, raster, A: 64, size }
//   variants: n         seeded per tile (tileHash) → a.variant 0…n-1, baked once each
//   frames, fps         optional animation (a.frame), desynchronised per tile
//                       unless desync: false
//   emissive(ctx, a)    optional, same box: painted over the night grade (lit parts)
//   shadow              { contact: [rxA, ryA] | null, cast: bool } (default: a contact
//                       oval from the width + a cast silhouette). The renderer draws
//                       both on the ground — never paint a dark oval into the art.
//   live(ctx, a)        optional per-frame layer, ctx in A with the origin ON THE
//                       PIVOT; a = { t, x, y, scene } (a tip cluster moving 2 A)
// Bake is cached per (code, variant, frame, raster 64/96/128); the raster is
// chosen for the projected tile size, so author once at 64 and let it scale.
// Light comes from the upper left (core SUN); cast shadows are automatic.
// ═══════════════════════════════════════════════

import { O } from '../tiles.js';
import { registerObject, tileHash } from './core.js';

// ── Worked example: the broadleaf oak (§4 recipe, simplified) ──
// One connected crown from overlapping ellipses, shaded as a whole along the
// diagonal, a scalloped light patch upper left, a cool underside, leaf pairs
// on the light boundary. Box 128×156 A, pivot at the root (64, 150).
const CROWN = [[0, -76, 47, 43], [-33, -69, 28, 27], [33, -70, 29, 28], [18, -103, 33, 31], [-19, -103, 35, 33], [-3, -122, 26, 22], [-5, -78, 37, 30]];

function crownPath(ctx, v, grow = 0) {
  ctx.beginPath();
  for (let i = 0; i < CROWN.length; i++) {
    const [x, y, rx, ry] = CROWN[i];
    const jx = (tileHash(v, i, 801) - 0.5) * 8, jy = (tileHash(v, i, 802) - 0.5) * 8;
    ctx.moveTo(x + jx + rx + grow, y + jy);
    ctx.ellipse(x + jx, y + jy, rx + grow, ry + grow, 0, 0, Math.PI * 2);
  }
}

function leafPair(ctx, x, y, ang, s) {
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang + side * 0.56);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(2.5 * s, -5 * s, 0, -10 * s);
    ctx.quadraticCurveTo(-2.5 * s, -5 * s, 0, 0);
    ctx.fill();
    ctx.restore();
  }
}

registerObject(O.OAK, {
  size: [128, 156],
  pivot: [64, 150],
  variants: 3,
  shadow: { contact: [23, 7], cast: true },
  draw(ctx, a) {
    const v = a.variant;
    ctx.translate(64, 150); // author relative to the root, as in the recipe
    ctx.rotate(((tileHash(v, 9, 803) - 0.5) * 12 * Math.PI) / 180 * 0.15);
    // trunk: flared from ±8 at −55 to ±15 at −6, bent 4 left, three root toes
    const bark = ctx.createLinearGradient(-15, 0, 15, 0);
    bark.addColorStop(0, '#FFD28C'); bark.addColorStop(0.54, '#BC7546'); bark.addColorStop(1, '#754039');
    ctx.fillStyle = bark;
    ctx.beginPath();
    ctx.moveTo(-8 - 4, -55); ctx.quadraticCurveTo(-10, -25, -15, -6); ctx.lineTo(-20, 0); ctx.lineTo(-5, -3); ctx.lineTo(18, 0);
    ctx.lineTo(15, -6); ctx.quadraticCurveTo(9, -25, 8 - 4, -55); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(80,40,46,0.45)'; ctx.lineWidth = 1.5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-3, -48); ctx.quadraticCurveTo(-5, -26, -8, -10); ctx.moveTo(5, -44); ctx.quadraticCurveTo(6, -24, 9, -9); ctx.stroke();
    // crown: one silhouette, shaded diagonally as a whole
    const g = ctx.createLinearGradient(-45, -140, 45, -40);
    g.addColorStop(0, '#B8E973'); g.addColorStop(0.54, '#54B857'); g.addColorStop(1, '#135950');
    ctx.fillStyle = g;
    crownPath(ctx, v);
    ctx.fill();
    // cool underside crescent and a broad shade at the base
    ctx.save();
    crownPath(ctx, v); ctx.clip();
    ctx.fillStyle = 'rgba(16,76,83,0.30)';
    ctx.beginPath(); ctx.ellipse(4, -34, 58, 24, 0, 0, Math.PI * 2); ctx.fill();
    // scalloped light patch, upper-left third, and a smaller one high right
    ctx.fillStyle = 'rgba(210,242,123,0.54)';
    ctx.beginPath(); ctx.ellipse(-22, -110, 24, 18, -0.4, 0, Math.PI * 2); ctx.ellipse(-36, -88, 14, 12, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(210,242,123,0.34)';
    ctx.beginPath(); ctx.ellipse(20, -116, 12, 9, 0.3, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    // leaf pairs grouped along the light boundary; a few break the silhouette
    for (let i = 0; i < 22; i++) {
      const h = tileHash(v, i, 804), h2 = tileHash(v, i, 805);
      const ang = -2.6 + h * 2.4;
      const r = 40 + h2 * 14;
      const x = Math.cos(ang) * r * 0.9, y = -84 + Math.sin(ang) * r * 0.75;
      ctx.fillStyle = i % 5 === 0 ? '#D2F27B' : h2 > 0.5 ? '#6CC45C' : '#3E9A55';
      leafPair(ctx, x, y, ang + Math.PI / 2, i % 3 ? 1 : 0.75);
    }
  },
});
