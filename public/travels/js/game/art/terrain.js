// ═══════════════════════════════════════════════
// ART · TERRAIN — Owner B (ground). Contract: contracts.md §B.
//
// registerGround(code, spec) for each of the 48 ground codes (G in tiles.js):
//   spec.base(ctx, t)    required. Paint one tile. ctx is in A (64 per tile),
//                        origin at the tile's top-left. You may overdraw up to
//                        16 A into neighbours (the chunk carries a ring of tiles
//                        and a 2 A bleed, painted in global row-major order, so
//                        chunk seams match). Seed everything from world
//                        coordinates (t.wx, t.wy, t.hash(salt)) so washes and
//                        motif runs continue across tiles and chunks.
//   spec.edge(ctx, t)    optional. Runs after every base in the chunk, ordered
//                        by spec.priority (water 0, land 10, paths 20, cliffs 30,
//                        paving 40, deck 50): lips, kerbs, underlaps.
//   spec.priority        number (default 10).
//   spec.animate         optional live layer drawn over the cached ground each
//                        frame: { fps, frames, variants?, draw(ctx, t, frame, variant) }.
//                        Baked per (code, variant, frame) at tile size, so keep
//                        it tile-local and world-seeded through `variant`.
//   spec.front(ctx, t, frame) optional foreground drawn over a standing walker's
//                        shins (TALL: the front 12 A of blades).
// t (TileContext): x, y, g, A (64), seed, wx, wy (tile origin in world A),
//   hash(salt) → [0,1), at(dx, dy) → neighbour ground code, obj(dx, dy),
//   region, map, world. Do not keep t; it is reused.
// The chunk is rasterised at 64 px per tile (48 on low tiers): always author
// in A, the scale is applied for you. No outlines around terrain patches.
// A code without a registered painter is drawn from the legacy 16 px tile.
// ═══════════════════════════════════════════════

import { G } from '../tiles.js';
import { registerGround, tileHash } from './core.js';

// ── Worked example: COBBLE (§3 table) ──
// "#CABDA9 setts 24–36 × 14–18, staggered courses with shared 1.5 recessed
//  seams at 19%." Courses are laid in world A, so a sett that straddles two
// tiles is the same sett in both; the stagger and widths come from the course
// index, never from the tile.
const SETT = '#CABDA9';
const COURSE = 16;            // A per course (setts 14–18 tall incl. the seam)
const SEAM = 'rgba(70,58,52,0.19)';
const LIP = 'rgba(255,250,236,0.32)';
const UNDER = 'rgba(60,48,56,0.12)';

/** Sett boundaries of course r crossing [x0, x1) in world A (stable, world-seeded). */
function settEdges(r, x0, x1, out) {
  out.length = 0;
  const pitch = 30, off = (r & 1) ? 15 : 0;
  let k = Math.floor((x0 - off) / pitch) - 1;
  for (;;) {
    const x = k * pitch + off + Math.round((tileHash(r, k, 501) - 0.5) * 12); // 24–36 wide
    if (x >= x1 + pitch) break;
    out.push(x);
    k++;
  }
  return out;
}
const edges = [];

registerGround(G.COBBLE, {
  priority: 40,
  base(ctx, t) {
    ctx.fillStyle = SETT;
    ctx.fillRect(0, 0, 64, 64);
    // a low-frequency wash (±4%) seeded from world position
    const wash = tileHash(Math.floor(t.wx / 256), Math.floor(t.wy / 256), 502) - 0.5;
    ctx.fillStyle = wash > 0 ? 'rgba(255,248,232,' + (wash * 0.08).toFixed(3) + ')' : 'rgba(80,70,64,' + (-wash * 0.08).toFixed(3) + ')';
    ctx.fillRect(0, 0, 64, 64);
    const r0 = Math.floor(t.wy / COURSE), r1 = Math.floor((t.wy + 63) / COURSE);
    for (let r = r0; r <= r1; r++) {
      const y = r * COURSE - t.wy;
      settEdges(r, t.wx, t.wx + 64, edges);
      for (let i = 0; i < edges.length - 1; i++) {
        const xa = edges[i] - t.wx, xb = edges[i + 1] - t.wx;
        if (xb < 0 || xa > 64) continue;
        // each sett: a slightly varied face, a lit top lip, a cool underside
        const v = tileHash(r, edges[i], 503);
        ctx.fillStyle = v > 0.66 ? 'rgba(255,250,240,0.10)' : v < 0.33 ? 'rgba(96,84,90,0.08)' : 'rgba(0,0,0,0)';
        ctx.fillRect(xa + 1.5, y + 1.5, xb - xa - 1.5, COURSE - 1.5);
        ctx.fillStyle = LIP;
        ctx.fillRect(xa + 2.5, y + 1.5, xb - xa - 4, 1.5);
        ctx.fillStyle = UNDER;
        ctx.fillRect(xa + 1.5, y + COURSE - 3.5, xb - xa - 1.5, 2);
        // the shared recessed seam on the left of the sett
        ctx.fillStyle = SEAM;
        ctx.fillRect(xa, y, 1.5, COURSE);
      }
      ctx.fillStyle = SEAM;
      ctx.fillRect(0, y, 64, 1.5);
    }
  },
});
