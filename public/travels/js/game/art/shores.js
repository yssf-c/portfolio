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
// ═══════════════════════════════════════════════

import { G } from '../tiles.js';
import { registerEdge, tileHash } from './core.js';

// ── Worked example: the beach edge (§3 DEEP, WATER) ──
// "At a beach paint 12 A damp band #C39573, a 5 A translucent return, then
//  broken 2–4 A ivory foam along 65% of the contour." Drawn from the sand
// tile; the return and foam reach into the water tile next to it.
const isWater = (g) => g === G.WATER || g === G.DEEP;
const SIDES = [[0, -1], [0, 1], [-1, 0], [1, 0]];

registerEdge('beach', {
  priority: 5,
  applies(t) {
    if (t.g !== G.SAND) return false;
    for (const [dx, dy] of SIDES) if (isWater(t.at(dx, dy))) return true;
    return false;
  },
  draw(ctx, t) {
    for (const [dx, dy] of SIDES) {
      if (!isWater(t.at(dx, dy))) continue;
      ctx.save();
      // rotate so the water is always "below" (y = 64 is the shared edge)
      ctx.translate(32, 32);
      ctx.rotate(dy === 1 ? 0 : dy === -1 ? Math.PI : dx === 1 ? -Math.PI / 2 : Math.PI / 2);
      ctx.translate(-32, -32);
      // damp band, darkest at the waterline
      const g = ctx.createLinearGradient(0, 52, 0, 64);
      g.addColorStop(0, 'rgba(195,149,115,0)');
      g.addColorStop(1, 'rgba(195,149,115,0.85)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 52, 64, 12);
      // the translucent return over the water
      ctx.fillStyle = 'rgba(245,226,190,0.28)';
      ctx.fillRect(0, 64, 64, 5);
      // broken foam: world-seeded dashes over ~65% of the edge
      const along = dy !== 0 ? t.wx : t.wy;
      ctx.fillStyle = '#FFFDF2';
      for (let i = 0; i < 6; i++) {
        const h = tileHash(Math.floor(along / 64) * 6 + i, dy !== 0 ? t.y : t.x, 611);
        if (h > 0.65) continue;
        const x = i * 10.7 + h * 4, w = 5 + h * 6, th = 2 + h * 2;
        ctx.beginPath();
        ctx.ellipse(x + w / 2, 66, w / 2, th / 2, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  },
});
