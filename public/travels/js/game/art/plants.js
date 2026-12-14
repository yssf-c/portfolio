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
//
// ── Owner C's scenery kit (exported, shared by props / buildings / transit) ──
//   rng(seed)                 deterministic 0…1 stream (never Math.random)
//   mix(a, b, t), rgba(c, α)  colour helpers on #RRGGBB
//   INK                       #142C46, the cool ink every shadow-side edge mixes to
//   edgeOf(c)                 the 2 A shadow-side edge colour (55 % towards INK)
//   rimFill(ctx, path, fill, rim, dx, dy)
//                             a form's fill with its shadow-side edge: the same path
//                             filled in `rim` offset to the lower right, then the
//                             fill. No outline on the lit side, no black stroke.
//   formGrad(ctx, x0, y0, x1, y1, [lit, mid, shade])
//                             §2 diagonal modelling (0 / 54 / 100 %) across a box
//   cylGrad(ctx, x0, x1, [lit, mid, shade])
//                             a vertical cylinder lit from the left (post, trunk, pot)
//   leafPair(ctx, x, y, ang, s)  two tapered curved leaves at ±32° from a stem
//
// ── Tree and shrub builder ──
//   broadleaf(ctx, seed, P)   §4 recipe: one crown, shaded as a whole, root at (0,0)
//   conifer(ctx, seed, P)     §4 pine: four swept skirts, shared shade under each
//   cedar(ctx, seed, P)       §4 cedar: fluted twin trunk, root knees, hanging fans
//   bush(ctx, seed, P)        §4 bush: four lobes, paired tips, one bloom group
// Each takes a palette object (BROADLEAF.oak, CONIFER.spruce …) and a seed; it
// draws with the root at the current origin, so a spec just translates to its
// pivot. To add a species: copy a palette, change tones / scale / counts, and
// register an object that calls the builder (see OLIVE / PALM notes at the end).
//
// Stands read as one mass: every crown uses the same three tones on the same
// diagonal, the same deep shade #114C50 underneath and no rim on the lit side,
// so where y-sorted crowns overlap the front crown's lit edge sits on the back
// crown's shade and the stand reads as one body lit from the upper left, with
// each tree still separable by its silhouette and its own underside.
// ═══════════════════════════════════════════════

import { O } from '../tiles.js';
import { registerObject, tileHash } from './core.js';

// ── kit ─────────────────────────────────────────

export const INK = '#142C46';
export const OCC = '#24203E'; // occlusion in eaves, joints, under things

export function rng(seed) {
  let s = (Math.floor(seed * 2654435761) ^ 0x9E3779B9) >>> 0;
  return () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const hexCache = new Map();
function hex(c) {
  let v = hexCache.get(c);
  if (!v) { v = [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)]; hexCache.set(c, v); }
  return v;
}
const h2 = (n) => Math.round(Math.max(0, Math.min(255, n))).toString(16).padStart(2, '0');
export function mix(a, b, t) {
  const A = hex(a), B = hex(b);
  return '#' + h2(A[0] + (B[0] - A[0]) * t) + h2(A[1] + (B[1] - A[1]) * t) + h2(A[2] + (B[2] - A[2]) * t);
}
export function rgba(c, al) { const A = hex(c); return `rgba(${A[0]},${A[1]},${A[2]},${al})`; }
export const edgeOf = (c) => mix(c, INK, 0.55);

export function rimFill(ctx, path, fill, rim, dx = 1.2, dy = 1.6) {
  ctx.save(); ctx.translate(dx, dy); path(ctx); ctx.fillStyle = rim; ctx.fill(); ctx.restore();
  path(ctx); ctx.fillStyle = fill; ctx.fill();
}

export function formGrad(ctx, x0, y0, x1, y1, [l, m, s], mid = 0.54) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, l); g.addColorStop(mid, m); g.addColorStop(1, s);
  return g;
}

export function cylGrad(ctx, x0, x1, [l, m, s]) {
  const g = ctx.createLinearGradient(x0, 0, x1, 0);
  g.addColorStop(0, m); g.addColorStop(0.26, l); g.addColorStop(0.6, m); g.addColorStop(1, s);
  return g;
}

export function leafPair(ctx, x, y, ang, s = 1, spread = 0.56) {
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang + side * spread);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(2.6 * s, -4.6 * s, 0, -10 * s);
    ctx.quadraticCurveTo(-2.2 * s, -5 * s, 0, 0);
    ctx.fill();
    ctx.restore();
  }
}

// ── broadleaf ───────────────────────────────────

const CROWN = [[0, -76, 47, 43], [-33, -69, 28, 27], [33, -70, 29, 28], [18, -103, 33, 31], [-19, -103, 35, 33], [-3, -122, 26, 22], [-5, -78, 37, 30]];

export const BROADLEAF = {
  oak: { lit: '#B8E973', mid: '#54B857', shade: '#135950', deep: '#104C53', patch: '#D2F27B', leafL: '#C6EB75', leafM: '#6CC45C', leafD: '#2F8A55', bark: ['#E9B77E', '#9C6544', '#5E3838'], pointed: false },
  maple: { lit: '#FFDB66', mid: '#EF7541', shade: '#963842', deep: '#6E2C3F', patch: '#FFE68A', leafL: '#FFE07A', leafM: '#F48A4A', leafD: '#B8453F', bark: ['#D9AE86', '#87604A', '#4E3438'], pointed: true },
};

function inEllipse(x, y, e, grow = 0) {
  const dx = (x - e[0]) / (e[2] + grow), dy = (y - e[1]) / (e[3] + grow);
  return dx * dx + dy * dy < 1;
}

/** The crown as lobes + a scalloped rim of leaf clumps (computed once per seed). */
function crownShape(seed, scale = 1) {
  const r = rng(seed * 7.13 + 1);
  const tilt = (r() - 0.5) * 0.2;
  const lobes = CROWN.map(([x, y, rx, ry]) => {
    const jx = (r() - 0.5) * 8, jy = (r() - 0.5) * 8;
    const cx = (x + jx) * scale, cy = (y + jy) * scale;
    return [cx + cy * tilt * -0.25, cy, rx * scale, ry * scale];
  });
  // leaf clumps along the outside of the silhouette: a soft scalloped edge
  const tufts = [];
  for (const e of lobes) {
    const n = Math.round((e[2] + e[3]) / 7);
    for (let i = 0; i < n; i++) {
      const t = (i + r() * 0.6) / n * Math.PI * 2;
      const px = e[0] + Math.cos(t) * e[2] * 0.92, py = e[1] + Math.sin(t) * e[3] * 0.92;
      if (lobes.some((o) => o !== e && inEllipse(px, py, o, -4))) continue;
      tufts.push([px, py, (5 + r() * 5) * scale]);
    }
  }
  return { lobes, tufts };
}

function crownPath(ctx, shape, grow = 0) {
  ctx.beginPath();
  for (const [x, y, rx, ry] of shape.lobes) { ctx.moveTo(x + rx + grow, y); ctx.ellipse(x, y, rx + grow, ry + grow, 0, 0, Math.PI * 2); }
  for (const [x, y, rr] of shape.tufts) { ctx.moveTo(x + rr + grow, y); ctx.arc(x, y, rr + grow, 0, Math.PI * 2); }
}

/** Scalloped patch: many small leaf clumps inside an ellipse, filled once (no alpha build-up). */
function scallopPatch(ctx, r, cx, cy, rx, ry, n, rMin, rMax) {
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(r());
    const x = cx + Math.cos(a) * rx * d, y = cy + Math.sin(a) * ry * d;
    const rr = rMin + r() * (rMax - rMin);
    ctx.moveTo(x + rr, y); ctx.arc(x, y, rr, 0, Math.PI * 2);
  }
}

/** A solid clump whose edge is a ring of small leaf scallops. */
function leafyBlob(ctx, r, cx, cy, rx, ry, bump) {
  ctx.beginPath();
  ctx.ellipse(cx, cy, Math.max(1, rx - bump * 0.7), Math.max(1, ry - bump * 0.7), 0, 0, Math.PI * 2);
  const n = Math.max(6, Math.round((rx + ry) * 1.1 / bump));
  for (let i = 0; i < n; i++) {
    const t = (i + (r() - 0.5) * 0.5) / n * Math.PI * 2;
    const x = cx + Math.cos(t) * (rx - bump * 0.6), y = cy + Math.sin(t) * (ry - bump * 0.6);
    const rr = bump * (0.75 + r() * 0.5);
    ctx.moveTo(x + rr, y); ctx.arc(x, y, rr, 0, Math.PI * 2);
  }
}

export function broadleaf(ctx, seed, P, { scale = 1, sx = 1, sy = 1, slim = 1, marks = P.marks || null } = {}) {
  const r = rng(seed * 3.7 + 11);
  ctx.save(); ctx.scale(slim, 1);
  const shape = crownShape(seed, scale);
  const lean = -4 * scale;
  // trunk: flared ±15 at −6 to ±8 at −55, bent 4 left, three root toes, fork at −35
  const trunk = (c) => {
    c.beginPath();
    c.moveTo(-8 + lean, -60 * scale);
    c.bezierCurveTo(-9 + lean, -30, -12, -14, -20, -1);
    c.quadraticCurveTo(-13, -3, -6, 0.5);
    c.quadraticCurveTo(0, -2, 6, 0.5);
    c.quadraticCurveTo(12, -2, 18, 0);
    c.bezierCurveTo(11, -10, 8, -28, 8 + lean, -60 * scale);
    c.closePath();
  };
  rimFill(ctx, trunk, cylGrad(ctx, -18, 18, P.bark), edgeOf(P.bark[2]));
  // limbs at the fork, half hidden by the crown
  ctx.strokeStyle = P.bark[1]; ctx.lineCap = 'round';
  ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(-2 + lean, -35); ctx.quadraticCurveTo(-10, -52, -20, -64 * scale); ctx.stroke();
  ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(2 + lean, -38); ctx.quadraticCurveTo(10, -54, 16, -66 * scale); ctx.stroke();
  // across-grain grooves and the crown's shade on the upper trunk
  ctx.save(); trunk(ctx); ctx.clip();
  ctx.strokeStyle = rgba(P.bark[2], 0.55); ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(-3 + lean, -52); ctx.quadraticCurveTo(-5, -26, -9, -6); ctx.moveTo(5 + lean * 0.5, -48); ctx.quadraticCurveTo(6, -24, 10, -5); ctx.stroke();
  const occ = ctx.createLinearGradient(0, -62 * scale, 0, -30);
  occ.addColorStop(0, rgba(OCC, 0.55)); occ.addColorStop(1, rgba(OCC, 0));
  ctx.fillStyle = occ; ctx.fillRect(-30, -70 * scale, 60, 42);
  ctx.restore();
  if (marks) barkMarks(ctx, r, marks, trunk, scale);
  ctx.restore();

  // crown: rim on the shadow side (sx / sy stretch the whole crown about the root)
  ctx.save(); ctx.scale(sx, sy); // one diagonal gradient for the whole mass
  const top = -150 * scale, bot = -30 * scale;
  ctx.save(); ctx.translate(1.6, 2.2); crownPath(ctx, shape); ctx.fillStyle = edgeOf(P.shade); ctx.fill(); ctx.restore();
  crownPath(ctx, shape);
  ctx.fillStyle = formGrad(ctx, -50 * scale, top, 46 * scale, bot, [P.lit, P.mid, P.shade]);
  ctx.fill();

  ctx.save(); crownPath(ctx, shape); ctx.clip();
  // sky fill on the upper faces, very low
  ctx.fillStyle = 'rgba(203,233,255,0.10)';
  ctx.beginPath(); ctx.ellipse(-8 * scale, -132 * scale, 40 * scale, 16 * scale, 0, 0, Math.PI * 2); ctx.fill();
  // lower crescents where one mass overlaps another (6 A, deep at 30 %): the
  // front lobe's own shape pushed down, outside the lobe, inside the crown
  for (let i = 3; i < shape.lobes.length; i++) {
    const [x, y, rx, ry] = shape.lobes[i];
    ctx.save();
    ctx.beginPath(); ctx.rect(-90, -200, 180, 200); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.clip('evenodd');
    ctx.fillStyle = rgba(P.deep, 0.3);
    ctx.beginPath(); ctx.ellipse(x + 1, y + 6, rx - 1, ry, 0, 0.05 * Math.PI, 0.95 * Math.PI); ctx.fill();
    ctx.restore();
  }
  // the broad cool underside, shared with every tree (#114C50)
  const und = ctx.createLinearGradient(0, -70 * scale, 0, bot + 4);
  und.addColorStop(0, rgba(P.deep, 0)); und.addColorStop(1, rgba(P.deep, 0.62));
  ctx.fillStyle = und; ctx.fillRect(-70 * scale, -70 * scale, 140 * scale, 50 * scale);
  // leaf clumps: solid masses with a scalloped (leafy) edge and their own darker
  // underside, stacked like the crown's layers; light only on the upper left
  const clump = (cx, cy, rx, ry, bump, col, al, under = 0.24) => {
    const sd = r() * 1000;
    ctx.save(); ctx.translate(1.5, 3.2);
    leafyBlob(ctx, rng(sd), cx, cy, rx, ry, bump); ctx.fillStyle = rgba(P.deep, under); ctx.fill();
    ctx.restore();
    leafyBlob(ctx, rng(sd), cx, cy, rx, ry, bump); ctx.fillStyle = rgba(col, al); ctx.fill();
  };
  clump(18 * scale, -84 * scale, 22 * scale, 15 * scale, 5 * scale, mix(P.mid, P.shade, 0.25), 0.9);
  clump(-28 * scale, -76 * scale, 15 * scale, 10 * scale, 4.5 * scale, P.mid, 0.9);
  clump(-4 * scale, -98 * scale, 26 * scale, 15 * scale, 5 * scale, mix(P.mid, P.lit, 0.35), 0.92);
  clump(-20 * scale, -112 * scale, 22 * scale, 14 * scale, 5 * scale, mix(P.lit, P.patch, 0.3), 0.95);
  clump(16 * scale, -124 * scale, 13 * scale, 8 * scale, 4 * scale, mix(P.lit, P.mid, 0.25), 0.9);
  clump(-28 * scale, -120 * scale, 11 * scale, 7 * scale, 4 * scale, P.patch, 0.85, 0.16);
  clump(-40 * scale, -92 * scale, 8 * scale, 8 * scale, 3.5 * scale, mix(P.lit, P.patch, 0.4), 0.8, 0.16);
  ctx.restore();

  // 18–26 leaf pairs: 60 % along the light boundary, six break the silhouette
  const nLeaves = 18 + Math.floor(r() * 9);
  const ls = P.pointed ? 0.62 : 0.56;
  for (let i = 0; i < nLeaves; i++) {
    let x, y, ang, col;
    if (i < 6) { // interrupt the outline on the top and left
      const tf = shape.tufts[Math.floor(r() * shape.tufts.length)];
      if (!tf) continue;
      const out = Math.atan2(tf[1] - -90 * scale, tf[0]);
      x = tf[0] + Math.cos(out) * tf[2]; y = tf[1] + Math.sin(out) * tf[2];
      ang = out + Math.PI / 2; col = y < -95 * scale && x < 10 ? P.leafL : P.leafM;
      if (y > -60 * scale) col = P.leafD;
    } else if (i < 6 + nLeaves * 0.6) { // light boundary: a diagonal through the crown
      const t = r();
      x = (-44 + t * 70) * scale; y = (-80 - t * 48 + (r() - 0.5) * 16) * scale;
      ang = -0.6 + (r() - 0.5) * 1.2; col = r() < 0.55 ? P.leafL : P.leafM;
    } else {
      x = (r() - 0.3) * 60 * scale; y = (-60 - r() * 40) * scale;
      ang = (r() - 0.5) * 1.6; col = P.leafD;
    }
    ctx.fillStyle = col;
    leafPair(ctx, x, y, ang, (i % 3 ? 1 : 0.72) * scale, ls);
  }
  ctx.restore();
}

/** Species marks on a broadleaf trunk: 'birch' (white with dark lenticels and a
 *  black fork scar) or 'plane' (cream, olive and grey flaking patches). */
function barkMarks(ctx, r, kind, trunk, scale) {
  ctx.save(); trunk(ctx); ctx.clip();
  if (kind === 'birch') {
    ctx.fillStyle = rgba('#2A2830', 0.78);
    for (let i = 0; i < 9; i++) {
      const y = -6 - r() * 52 * scale, x = -9 + r() * 14, w = 3 + r() * 5;
      ctx.beginPath(); ctx.ellipse(x, y, w, 0.9 + r() * 0.6, (r() - 0.5) * 0.2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.beginPath(); ctx.moveTo(-8, -10); ctx.quadraticCurveTo(-2, -4, 8, -6); ctx.lineTo(10, 0); ctx.lineTo(-14, 0); ctx.closePath();
    ctx.fillStyle = rgba('#3A3036', 0.55); ctx.fill(); // the dark, rough foot of an old birch
  } else if (kind === 'plane') {
    for (let i = 0; i < 12; i++) {
      const y = -4 - r() * 38 * scale, x = -12 + r() * 22;
      ctx.fillStyle = rgba(['#F1E9C8', '#C2C08C', '#8E8E78'][i % 3], 0.75);
      ctx.beginPath(); ctx.ellipse(x, y, 3 + r() * 4, 2 + r() * 3, r() * 3, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();
}

// ── conifer ─────────────────────────────────────

export const CONIFER = {
  pine: { brush: '#8FD86D', mid: '#259965', under: '#124F53', deep: '#114C50', bark: ['#D9A36E', '#8A5A3E', '#55333A'] },
  spruce: { brush: '#6FC27A', mid: '#1E7F60', under: '#0F4450', deep: '#0E3E48', bark: ['#C98E62', '#7E4C3A', '#4A2C36'] },
};
const SKIRTS = [[92, -23, 55], [76, -49, 54], [59, -76, 51], [39, -101, 47]];

function skirtPath(c, w, by, h, r, droop) {
  const hw = w / 2, ay = by - h;
  c.beginPath();
  c.moveTo(0, ay);
  // right flank: swept, curving down from the apex, two nicks, the tip kicks out 7 A
  c.quadraticCurveTo(hw * 0.28, ay + h * 0.42, hw * 0.52, ay + h * 0.6);
  c.lineTo(hw * 0.47, ay + h * 0.64);
  c.quadraticCurveTo(hw * 0.7, ay + h * 0.8, hw * 0.78, ay + h * 0.86);
  c.lineTo(hw * 0.73, ay + h * 0.89);
  c.quadraticCurveTo(hw * 0.9, by - 2, hw + 2, by - 4 - r[0] * 2);
  // bottom: three drooping points, scalloped between
  const pts = [hw * 0.55, hw * 0.05 + r[1] * 6 - 3, -hw * 0.5];
  c.quadraticCurveTo(hw * 0.8, by + 2, pts[0] + 6, by + 1);
  c.lineTo(pts[0], by + droop);
  c.quadraticCurveTo(pts[0] - 8, by - 1, (pts[0] + pts[1]) / 2, by - 2);
  c.quadraticCurveTo(pts[1] + 8, by - 1, pts[1], by + droop + 1);
  c.quadraticCurveTo(pts[1] - 8, by - 1, (pts[1] + pts[2]) / 2, by - 2);
  c.quadraticCurveTo(pts[2] + 8, by - 1, pts[2], by + droop);
  c.quadraticCurveTo(-hw * 0.8, by + 2, -hw - 2, by - 4 - r[2] * 2);
  // left flank, mirrored nicks
  c.quadraticCurveTo(-hw * 0.9, by - 2, -hw * 0.73, ay + h * 0.89);
  c.lineTo(-hw * 0.78, ay + h * 0.86);
  c.quadraticCurveTo(-hw * 0.7, ay + h * 0.8, -hw * 0.47, ay + h * 0.64);
  c.lineTo(-hw * 0.52, ay + h * 0.6);
  c.quadraticCurveTo(-hw * 0.28, ay + h * 0.42, 0, ay);
  c.closePath();
}

export function conifer(ctx, seed, P, { scale = 1, snow = false, tiers = SKIRTS, hs = 1, ws = 1, lean = 0, trunk: tk = 1 } = {}) {
  const r = rng(seed * 5.3 + 3);
  // trunk below the lowest skirt
  ctx.save(); ctx.scale(tk, tk); // trunk: 1 at full size; small trees (sea-stack caps) scale it with them
  const trunk = (c) => { c.beginPath(); c.moveTo(-6, -30); c.lineTo(-8, -2); c.quadraticCurveTo(0, 1.5, 8, -2); c.lineTo(5, -30); c.closePath(); };
  rimFill(ctx, trunk, cylGrad(ctx, -8, 8, P.bark), edgeOf(P.bark[2]));
  ctx.fillStyle = rgba(OCC, 0.45); ctx.fillRect(-9, -30, 18, 9);
  ctx.restore();
  const sk = tiers.map(([w, by, h]) => {
    const jit = [r(), r(), r()];
    return { w: w * scale * ws * (0.94 + r() * 0.12), by: by * scale * hs, h: h * scale * hs, jit, droop: 4 + r() * 4, dx: (r() - 0.5) * 4 };
  });
  if (lean) ctx.transform(1, 0, lean, 1, 0, 0); // wind-bent: the crown leans, the root stays
  for (let i = 0; i < sk.length; i++) {
    const s = sk[i];
    const path = (c) => { c.save(); c.translate(s.dx, 0); skirtPath(c, s.w, s.by, s.h, s.jit, s.droop); c.restore(); };
    // shadow-side edge, then the skirt modelled left (brush) → centre → right/under
    ctx.save(); ctx.translate(1.4, 1.8); path(ctx); ctx.fillStyle = edgeOf(P.under); ctx.fill(); ctx.restore();
    path(ctx);
    const top = s.by - s.h;
    ctx.fillStyle = formGrad(ctx, -s.w * 0.45, top + s.h * 0.2, s.w * 0.4, s.by, [P.brush, P.mid, P.under], 0.5);
    ctx.fill();
    ctx.save(); path(ctx); ctx.clip();
    // underside band following the drooping edge
    const ug = ctx.createLinearGradient(0, s.by - s.h * 0.36, 0, s.by + 6);
    ug.addColorStop(0, rgba(P.under, 0)); ug.addColorStop(1, rgba(P.under, 0.85));
    ctx.fillStyle = ug; ctx.fillRect(-s.w, s.by - s.h * 0.4, s.w * 2, s.h * 0.5);
    // a soft sunlit sheen on the upper-left of the skirt (the brush), and a few
    // short dark needle notches on the shaded right: texture, not streaks
    ctx.save(); ctx.translate(-s.w * 0.14 + s.dx, -s.h * 0.08); ctx.scale(0.62, 0.86);
    skirtPath(ctx, s.w, s.by / 0.86 + s.h * 0.02, s.h, s.jit, s.droop * 0.5);
    ctx.restore();
    ctx.fillStyle = rgba(P.brush, 0.38); ctx.fill();
    ctx.strokeStyle = rgba(P.under, 0.45); ctx.lineWidth = 1.4; ctx.lineCap = 'round';
    ctx.beginPath();
    for (let k = 0; k < Math.round(s.w / 14); k++) {
      const t = 0.5 + r() * 0.45, y = top + s.h * t, x = s.dx + t * s.w / 2 * (0.3 + r() * 0.55);
      ctx.moveTo(x - 1.5, y - 1); ctx.lineTo(x, y + 2.2); ctx.lineTo(x + 1.8, y - 1);
    }
    ctx.stroke();
    // the next skirt up throws a shared shade onto this one
    const nx = sk[i + 1];
    if (nx) {
      ctx.save(); ctx.translate(nx.dx + 3, 6);
      skirtPath(ctx, nx.w * 1.04, nx.by, nx.h, nx.jit, nx.droop);
      ctx.fillStyle = rgba(P.deep, 0.5); ctx.fill(); ctx.restore();
    }
    ctx.restore();
    if (snow) {
      ctx.fillStyle = '#F8FCFC';
      for (let k = 0; k < 3; k++) {
        const x = (-0.35 + k * 0.3 + (r() - 0.5) * 0.1) * s.w, y = s.by - s.h * (0.28 + r() * 0.1) + Math.abs(x) * 0.35;
        const w = 7 + r() * 5;
        ctx.beginPath(); ctx.ellipse(x, y, w, 3.2, (x > 0 ? 0.35 : -0.35), Math.PI, 0); ctx.quadraticCurveTo(x, y + 3, x - w, y); ctx.fill();
      }
      ctx.fillStyle = 'rgba(188,216,239,0.9)';
      ctx.beginPath(); ctx.ellipse(s.dx + s.w * 0.18, s.by - s.h * 0.35, 4, 1.6, 0.4, 0, Math.PI * 2); ctx.fill();
    }
  }
}

// ── cedar ───────────────────────────────────────
// Western red cedar (§4 132×190, mid-pass order C1). One crown, shaded ONCE
// from the upper left (#6CB47C → #287D68 @58 % → #114C50, gate-1 order 11) across the whole mass. The
// crown is a union of hanging branch sprays: each spray sweeps out from the
// spine, dips, kicks its end up and hangs 3–5 unequal pointed fans (8–18 A
// tips) from its lower edge. Sprays alternate sides, so there are no rows;
// two sprays per flank leave an open sky cut. A spray's only own shading is
// the occlusion it throws on the foliage beneath and a soft underside, so a
// stand reads as one body lit from one side and each tree stays distinct by
// its notched edge and its shadow-side rim. Leader offset ±6 A and height
// ±8 % come from the variant; the root (trunk, knees) never moves.

export const CEDAR_P = {
  lit: '#6CB47C', mid: '#287D68', shade: '#114C50', deep: '#0A3340',
  frond: '#8CCB86', bark: ['#D9906A', '#9D5E45', '#5C3138'],
};
// per variant: height scale, leader offset A, first side
const CEDAR_V = [[1.0, -5, 1], [0.93, 6, -1], [1.07, 2, -1], [0.96, -6, 1]];

/** Smooth closed path through pts ({x, y, k}); k = a sharp point (a fan tip). No beginPath. */
function polyPath(c, P, dx = 0, dy = 0) {
  const n = P.length;
  const mid = (i) => { const p = P[i % n], q = P[(i + 1) % n]; return [(p.x + q.x) / 2 + dx, (p.y + q.y) / 2 + dy]; };
  const s = mid(n - 1);
  c.moveTo(s[0], s[1]);
  for (let i = 0; i < n; i++) {
    const p = P[i], m = mid(i);
    if (p.k) { c.lineTo(p.x + dx, p.y + dy); c.lineTo(m[0], m[1]); } else c.quadraticCurveTo(p.x + dx, p.y + dy, m[0], m[1]);
  }
  c.closePath();
}

/** One hanging spray as a clockwise outline. Returns { pts, side, top, ... }. */
function cedarSpray(r, sx, ya, s, reach, u, tipLen) {
  const D = reach * (0.2 + r() * 0.1);                 // the branch dips…
  const yl = (t) => ya + D * (1.7 * t - 1.05 * t * t);  // …and lifts again at the end
  const thick = 5 + 6 * u, body = 6 + 6 * u, x0 = -2;
  const X = (t) => sx + s * (x0 + (reach - x0) * t);
  const up = [], lo = [];
  for (let i = 0; i <= 6; i++) {
    const t = i / 6;
    up.push({ x: X(t), y: yl(t) - thick * Math.pow(1 - t, 0.8) - 1.5 - (i % 2 ? r() * 2 : 0) });
  }
  up.push({ x: X(1) + s * 4, y: yl(1) - 3.5, k: true });   // the end kicks out and up
  // lower edge, outer → inner: 3–5 unequal pointed fans hanging from the spray
  const m = 3 + Math.floor(r() * 3);
  const tips = [];
  for (let i = 0; i < m; i++) tips.push(0.97 - (i + 0.15 + r() * 0.5) * (0.78 / m));
  lo.push({ x: X(0.99), y: yl(0.99) + body * 0.45 });
  for (const t of tips) {
    const hw = 0.42 / m;
    const L = tipLen(t);
    const base = yl(t) + body * (1 - 0.35 * t);
    const tx = X(t) + s * (1.5 + L * 0.2);               // tips hang a little outwards
    lo.push({ x: X(Math.min(1, t + hw)), y: base - 1.5 });
    lo.push({ x: X(Math.min(1, t + hw * 0.35)) + s * L * 0.12, y: base + L * 0.62 });
    lo.push({ x: tx, y: base + L, k: true });
    lo.push({ x: X(Math.max(0, t - hw * 0.45)) + s * L * 0.08, y: base + L * 0.55 });
    lo.push({ x: X(Math.max(0, t - hw)), y: base - 1 });
  }
  lo.push({ x: X(0.04), y: yl(0) + body * 0.8 });
  let pts = [...up, ...lo];
  if (s < 0) pts = pts.reverse();                       // keep every outline clockwise
  const minTip = Math.min(...lo.map((p) => p.y));
  return { pts, side: s, ya, reach, u, yl, X, tips, low: Math.max(...lo.map((p) => p.y)), minTip };
}

export function cedarCrown(seed, { scale = 1, h = 1, leader = 0, side = 1 } = {}) {
  const r = rng(seed * 9.1 + 5);
  const H = 184 * h * scale, bottom = -62 * scale;
  const spine = (y) => (y > -64 ? 0 : leader * Math.min(1, (-y - 64) / (H - 64)));
  const n = 10 + Math.floor(r() * 2);
  const sprays = [];
  // two open sky cuts per flank: pick two gaps on each side
  const cuts = { [-1]: new Set(), [1]: new Set() };
  for (const sd of [-1, 1]) { const a = 1 + Math.floor(r() * 2); cuts[sd].add(a); cuts[sd].add(a + 1 + Math.floor(r() * 2)); }
  const count = { [-1]: 0, [1]: 0 };
  for (let k = 0; k < n; k++) {
    const s = k % 2 ? -side : side;
    const u = (k + 0.6) / n;
    let ya = -H + 16 * scale + (H - 16 * scale + bottom - 10) * (k / (n - 1)) + (r() - 0.5) * 5;
    const open = cuts[s].has(count[s]);
    count[s]++;
    if (open) ya += 6;                                   // this spray sags below the one above it
    const reach = (18 + 48 * Math.pow(u, 0.62)) * (0.88 + r() * 0.24) * scale;
    const tipLen = (t) => (open ? 8 + r() * 3 : 9 + r() * 9) * (0.65 + 0.35 * Math.max(u, t));
    const sp = cedarSpray(r, spine(ya), ya, s, reach, u, tipLen);
    sp.open = open;
    sprays.push(sp);
  }
  // the dark centre: a narrow spindle the sprays hang from (clockwise)
  const core = [];
  const coreW = (y) => 4 + 11 * Math.min(1, (y + H) / (H + bottom));
  const cy = (i) => -H + 4 + (bottom - 8 + H) * (i / 8);
  for (let i = 0; i <= 8; i++) core.push({ x: spine(cy(i)) + coreW(cy(i)) * (i === 8 ? 0.6 : 1), y: cy(i) });
  core.push({ x: 0, y: bottom - 2 });                    // a soft V: the trunk rises into the crown
  for (let i = 8; i >= 0; i--) core.push({ x: spine(cy(i)) - coreW(cy(i)) * (i === 8 ? 0.6 : 1), y: cy(i) });
  const nod = leader >= 0 ? 1 : -1;                     // the leader nods to one side
  core.push({ x: leader + nod * 1, y: -H - 3 });
  core.push({ x: leader + nod * 4, y: -H + 1, k: true });
  return { sprays, core, H, bottom, leader };
}

function cedarTrunk(c) {
  c.beginPath();
  c.moveTo(-6, -120);
  c.bezierCurveTo(-9, -80, -13, -34, -24, -12);
  c.quadraticCurveTo(-31, -4, -38, 0);   // left knee
  c.quadraticCurveTo(-27, -1, -19, 1);
  c.quadraticCurveTo(-10, -4, -2, 1);
  c.quadraticCurveTo(8, -3, 15, 1);
  c.quadraticCurveTo(27, -2, 35, 0);     // right knee
  c.quadraticCurveTo(28, -6, 22, -14);
  c.bezierCurveTo(13, -34, 9, -80, 7, -120);
  c.closePath();
}

export function cedar(ctx, seed, P = CEDAR_P, { scale = 1, h = 1, leader = 0, side = 1 } = {}) {
  // fluted trunk with root knees: wide flare at the ground, slim into the crown
  rimFill(ctx, cedarTrunk, cylGrad(ctx, -26, 26, P.bark), edgeOf(P.bark[2]));
  ctx.save(); cedarTrunk(ctx); ctx.clip();
  for (const [x0, x1] of [[-6, -15], [-1, -4], [4, 10], [-8, -27], [7, 24]]) {
    ctx.strokeStyle = rgba(P.bark[2], 0.6); ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(x0 * 0.5, -150); ctx.bezierCurveTo(x0 * 0.7, -70, x1 * 0.8, -26, x1, 0); ctx.stroke();
    if (x0 < 3) {
      ctx.strokeStyle = rgba(P.bark[0], 0.45); ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(x0 * 0.5 - 2, -148); ctx.bezierCurveTo(x0 * 0.7 - 2.5, -70, x1 * 0.8 - 2.5, -26, x1 - 2.5, -2); ctx.stroke();
    }
  }
  ctx.fillStyle = 'rgba(84,150,90,0.35)'; // moss on the knees
  ctx.beginPath(); ctx.ellipse(-22, -2, 13, 5, 0, 0, Math.PI * 2); ctx.ellipse(19, -1, 11, 4.5, 0, 0, Math.PI * 2); ctx.fill();
  // the crown's shade on the upper trunk (10 A eave-like occlusion and more)
  const occ = ctx.createLinearGradient(0, -74, 0, -30);
  occ.addColorStop(0, rgba(OCC, 0.82)); occ.addColorStop(0.45, rgba(OCC, 0.38)); occ.addColorStop(1, rgba(OCC, 0));
  ctx.fillStyle = occ; ctx.fillRect(-40, -150, 80, 120);
  ctx.restore();

  const C = cedarCrown(seed, { scale, h, leader, side });
  const all = (c, dx = 0, dy = 0) => { c.beginPath(); polyPath(c, C.core, dx, dy); for (const sp of C.sprays) polyPath(c, sp.pts, dx, dy); };
  // one gradient for the entire crown, from the upper left
  const G = formGrad(ctx, -44 * scale + C.leader, -C.H * 0.8, 46 * scale, C.bottom + 6, [P.lit, P.mid, P.shade], 0.58);
  // shadow-side rim (2 A, towards ink), then the whole mass in one fill
  all(ctx, 1.4, 2); ctx.fillStyle = edgeOf(P.shade); ctx.fill();
  all(ctx); ctx.fillStyle = G; ctx.fill();

  ctx.save(); all(ctx); ctx.clip();
  // the dark centre between the sprays
  const cg = ctx.createLinearGradient(-20, 0, 20, 0);
  cg.addColorStop(0, rgba(P.deep, 0.1)); cg.addColorStop(0.5, rgba(P.deep, 0.38)); cg.addColorStop(1, rgba(P.deep, 0.22));
  ctx.beginPath(); polyPath(ctx, C.core); ctx.fillStyle = cg; ctx.fill();
  // sprays from the bottom up: each throws its occlusion on what hangs below,
  // then is repainted with the SAME crown gradient (no per-spray lighting)
  const order = [...C.sprays].sort((p, q) => q.ya - p.ya);
  const r = rng(seed * 3.3 + 2);
  for (const sp of order) {
    ctx.beginPath(); polyPath(ctx, sp.pts, sp.side * 1.5, 6); ctx.fillStyle = rgba(P.deep, 0.18); ctx.fill();
    ctx.beginPath(); polyPath(ctx, sp.pts); ctx.fillStyle = G; ctx.fill();
    // a soft underside towards the hanging tips
    ctx.save(); ctx.beginPath(); polyPath(ctx, sp.pts); ctx.clip();
    const ug = ctx.createLinearGradient(0, sp.ya + 2, 0, sp.low);
    ug.addColorStop(0, rgba(P.shade, 0)); ug.addColorStop(1, rgba(P.deep, 0.26));
    ctx.fillStyle = ug; ctx.fillRect(sp.X(0) - 80, sp.ya, 160, sp.low - sp.ya + 2);
    ctx.restore();
  }
  // fronds: thin hanging strands where the sun reaches (upper left), a few
  // dark ones on the shade side; texture inside the mass, never an outline
  ctx.lineCap = 'round';
  for (const sp of C.sprays) {
    const litSide = sp.side < 0 || sp.u < 0.35;
    const nStr = Math.round(1 + sp.reach / 22);
    ctx.strokeStyle = litSide ? rgba(P.frond, 0.2) : rgba(P.deep, 0.26);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let i = 0; i < nStr; i++) {
      const t = 0.2 + r() * 0.7;
      const x = sp.X(t), y = sp.yl(t) - 1 + r() * 3;
      const len = 9 + r() * 7;
      ctx.moveTo(x - sp.side * 3, y - 2); ctx.quadraticCurveTo(x + sp.side * 3, y, x + sp.side * 3.5, y + len);
    }
    ctx.stroke();
  }
  ctx.restore();
}

// ── bush ────────────────────────────────────────

export const BUSH_P = { lit: '#B4E06E', mid: '#4FA956', shade: '#17604F', deep: '#114C50', bloom: ['#FFF2E6', '#F7A8B8', '#E2577A'] };

export function bush(ctx, seed, P = BUSH_P, { scale = 1, bloom = true } = {}) {
  const r = rng(seed * 4.7 + 9);
  const lobes = [[-17, -15, 15, 13], [15, -14, 16, 13], [-3, -24, 19, 16], [2, -12, 22, 12]].map(([x, y, rx, ry]) => [(x + (r() - 0.5) * 4) * scale, (y + (r() - 0.5) * 3) * scale, rx * scale, ry * scale]);
  const tufts = [];
  for (const e of lobes) for (let i = 0; i < 7; i++) {
    const t = Math.PI + (i / 6) * Math.PI + (r() - 0.5) * 0.3;
    const px = e[0] + Math.cos(t) * e[2] * 0.9, py = e[1] + Math.sin(t) * e[3] * 0.9;
    if (lobes.some((o) => o !== e && inEllipse(px, py, o, -3))) continue;
    tufts.push([px, py, (3.5 + r() * 3) * scale]);
  }
  const path = (c) => {
    c.beginPath();
    for (const [x, y, rx, ry] of lobes) { c.moveTo(x + rx, y); c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); }
    for (const [x, y, rr] of tufts) { c.moveTo(x + rr, y); c.arc(x, y, rr, 0, Math.PI * 2); }
  };
  rimFill(ctx, path, formGrad(ctx, -30 * scale, -42 * scale, 28 * scale, 0, [P.lit, P.mid, P.shade]), edgeOf(P.shade));
  ctx.save(); path(ctx); ctx.clip();
  const und = ctx.createLinearGradient(0, -14 * scale, 0, 0);
  und.addColorStop(0, rgba(P.deep, 0)); und.addColorStop(1, rgba(P.deep, 0.6));
  ctx.fillStyle = und; ctx.fillRect(-40 * scale, -14 * scale, 80 * scale, 16 * scale);
  ctx.strokeStyle = rgba(P.deep, 0.28); ctx.lineWidth = 4;
  ctx.beginPath(); ctx.ellipse(lobes[3][0], lobes[3][1] + 2, lobes[3][2] - 2, lobes[3][3] - 2, 0, 0.2 * Math.PI, 0.8 * Math.PI); ctx.stroke();
  ctx.fillStyle = rgba(P.lit, 0.5);
  scallopPatch(ctx, r, -10 * scale, -28 * scale, 12 * scale, 7 * scale, 9, 2.5 * scale, 5 * scale); ctx.fill();
  ctx.restore();
  // paired leaf tips breaking the top edge
  for (let i = 0; i < 8; i++) {
    const tf = tufts[Math.floor(r() * tufts.length)];
    if (!tf) continue;
    ctx.fillStyle = tf[0] < 0 ? P.lit : P.mid;
    leafPair(ctx, tf[0], tf[1] - tf[2] * 0.6, (tf[0] / 30) * 0.8, 0.7 * scale);
  }
  if (bloom) { // one bloom group: five rounded petals, a warm eye
    const bx = (6 + (r() - 0.5) * 14) * scale, by = -22 * scale;
    for (let k = 0; k < 3; k++) {
      const x = bx + (k - 1) * 6 * scale + (r() - 0.5) * 2, y = by + (k % 2) * 4 * scale;
      ctx.fillStyle = P.bloom[1];
      for (let p = 0; p < 5; p++) { const a = p / 5 * Math.PI * 2; ctx.beginPath(); ctx.arc(x + Math.cos(a) * 2.2, y + Math.sin(a) * 1.6, 1.9, 0, Math.PI * 2); ctx.fill(); }
      ctx.fillStyle = P.bloom[0]; ctx.beginPath(); ctx.arc(x - 0.8, y - 0.8, 1.1, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = P.bloom[2]; ctx.beginPath(); ctx.arc(x + 0.6, y + 0.6, 1, 0, Math.PI * 2); ctx.fill();
    }
  }
}

// ── palm (§4: 142×153, curved 13-wide ringed trunk, seven arching fronds 46–78,
//    three tapered slots each, pale 2 A rib, three amber fruit) ──────────────
export const PALM_P = {
  canary: { lit: '#B7E07A', mid: '#4FA35A', shade: '#1F5E4E', rib: '#E6F0B0', trunk: ['#E7BE86', '#A87B52', '#634634'], fruit: '#F2A43A', n: 7 },
  date: { lit: '#B9D488', mid: '#5E9A68', shade: '#2A5852', rib: '#E2ECC0', trunk: ['#E2B27A', '#9E6E48', '#5C3E32'], fruit: '#E9852E', n: 9 },
};
function frondPath(c, ang, L, droop, w, slots, r) {
  // spine: from the crown out along ang, sagging by droop
  const P = (t) => [Math.cos(ang) * L * t, Math.sin(ang) * L * t + droop * t * t];
  const N = (t) => { const d = [Math.cos(ang) * L, Math.sin(ang) * L + 2 * droop * t]; const m = Math.hypot(d[0], d[1]); return [-d[1] / m, d[0] / m]; };
  const up = [], lo = [];
  const n = 14;
  for (let i = 0; i <= n; i++) {
    const t = i / n, [x, y] = P(t), [nx, ny] = N(t);
    const ww = w * Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.08)), 0.7) * (1 - 0.15 * t);
    up.push({ x: x + nx * ww, y: y + ny * ww });
    lo.push({ x: x - nx * ww, y: y - ny * ww });
    // the three tapered slots, cut from the lower edge towards the rib
    for (const st of slots) if (Math.abs(t - st) < 0.5 / n) {
      const [ex, ey] = P(st + 0.05);
      lo.push({ x: ex - nx * ww * 0.12, y: ey - ny * ww * 0.12, k: true });
    }
  }
  const [tx, ty] = P(1.04);
  const pts = [...up, { x: tx, y: ty, k: true }, ...lo.reverse()];
  c.moveTo(pts[0].x, pts[0].y);
  for (const q of pts) c.lineTo(q.x, q.y);
  c.closePath();
  return P;
}
export function palm(ctx, seed, P = PALM_P.canary, { scale = 1, height = 96, bend = 1 } = {}) {
  const r = rng(seed * 6.1 + 4);
  const H = height * scale, lean = (8 + r() * 10) * bend * (r() < 0.5 ? -1 : 1);
  const cx = (t) => lean * t * t, cy = (t) => -H * t;
  // crown point
  const top = [cx(1), cy(1)];
  // fronds behind the crown (darker), then the trunk, then the front fronds
  const fr = [];
  for (let i = 0; i < P.n; i++) {
    const a = -Math.PI + (i + 0.5) / P.n * Math.PI * 1.0 + (r() - 0.5) * 0.25;
    const L = (46 + r() * 32) * scale;
    fr.push({ a: a + (i % 2 ? 0.2 : -0.1) + (i > P.n / 2 ? 0.25 : -0.25) * 0, L, droop: (14 + r() * 18) * scale * (Math.abs(Math.cos(a)) + 0.2), w: (5.5 + r() * 2) * scale, back: i % 3 === 1, slots: [0.3 + r() * 0.08, 0.5 + r() * 0.08, 0.7 + r() * 0.08] });
  }
  // two hanging fronds low on each side give the silhouette its fountain
  fr.push({ a: Math.PI * 0.82, L: 52 * scale, droop: 30 * scale, w: 7 * scale, back: true, slots: [0.35, 0.55, 0.72] });
  fr.push({ a: Math.PI * 0.16, L: 56 * scale, droop: 30 * scale, w: 7 * scale, back: false, slots: [0.33, 0.56, 0.75] });
  const frond = (f, dark) => {
    ctx.save(); ctx.translate(top[0], top[1]);
    const lit = Math.cos(f.a + 0.9) * 0.5 + 0.5; // fronds reaching to the upper left catch the sun
    const g = ctx.createLinearGradient(0, 0, Math.cos(f.a) * f.L, Math.sin(f.a) * f.L + f.droop);
    const base = dark ? mix(P.mid, P.shade, 0.55) : mix(P.mid, P.lit, lit * 0.7);
    g.addColorStop(0, dark ? P.shade : mix(P.mid, P.shade, 0.25)); g.addColorStop(0.5, base); g.addColorStop(1, dark ? mix(P.shade, P.mid, 0.3) : mix(base, P.shade, 0.35));
    ctx.save(); ctx.translate(1, 1.6); ctx.beginPath(); frondPath(ctx, f.a, f.L, f.droop, f.w, f.slots); ctx.fillStyle = edgeOf(P.shade); ctx.fill(); ctx.restore();
    ctx.beginPath(); const sp = frondPath(ctx, f.a, f.L, f.droop, f.w, f.slots); ctx.fillStyle = g; ctx.fill();
    // pale 2 A rib
    ctx.strokeStyle = rgba(P.rib, dark ? 0.35 : 0.8); ctx.lineWidth = 1.6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, 0);
    for (let t = 0.1; t <= 0.92; t += 0.1) { const [x, y] = sp(t); ctx.lineTo(x, y); }
    ctx.stroke();
    ctx.restore();
  };
  for (const f of fr) if (f.back) frond(f, true);
  // trunk: 13 wide, curved, ringed; flares at the root
  const tw = (t) => (6.5 + (1 - t) * 2.5 + (t < 0.08 ? (0.08 - t) * 50 : 0)) * scale;
  const trunk = (c) => {
    c.beginPath();
    const n = 16;
    for (let i = 0; i <= n; i++) { const t = i / n; c.lineTo(cx(t) - tw(t), cy(t)); }
    for (let i = n; i >= 0; i--) { const t = i / n; c.lineTo(cx(t) + tw(t), cy(t)); }
    c.closePath();
  };
  rimFill(ctx, trunk, cylGrad(ctx, -12 * scale + lean * 0.4, 12 * scale + lean * 0.4, P.trunk), edgeOf(P.trunk[2]), 1, 0.6);
  ctx.save(); trunk(ctx); ctx.clip();
  ctx.lineCap = 'round';
  for (let t = 0.04; t < 0.97; t += 0.055 + r() * 0.02) { // leaf-scar rings, darker on the shade side
    const x = cx(t), y = cy(t), w = tw(t);
    ctx.strokeStyle = rgba(P.trunk[2], 0.55); ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(x - w, y + 1); ctx.quadraticCurveTo(x, y + 3.4, x + w, y + 1); ctx.stroke();
    ctx.strokeStyle = rgba(P.trunk[0], 0.5); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x - w * 0.9, y - 0.6); ctx.quadraticCurveTo(x - w * 0.3, y + 1, x + w * 0.1, y + 1.2); ctx.stroke();
  }
  const og = ctx.createLinearGradient(0, top[1], 0, top[1] + 26 * scale);
  og.addColorStop(0, rgba(OCC, 0.6)); og.addColorStop(1, rgba(OCC, 0));
  ctx.fillStyle = og; ctx.fillRect(-60, top[1] - 4, 120, 32 * scale);
  ctx.restore();
  // boots (old frond bases) under the crown and the amber fruit
  ctx.fillStyle = mix(P.trunk[1], P.trunk[2], 0.3);
  for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.ellipse(top[0] + i * 3.2, top[1] + 4 + Math.abs(i), 3, 5, i * 0.3, 0, Math.PI * 2); ctx.fill(); }
  for (let i = 0; i < 3; i++) {
    const x = top[0] - 4 + i * 4.5, y = top[1] + 7 + (i % 2) * 2.5;
    ctx.fillStyle = mix(P.fruit, '#8A4A22', 0.35); ctx.beginPath(); ctx.arc(x + 0.6, y + 0.8, 3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = P.fruit; ctx.beginPath(); ctx.arc(x, y, 2.6, 0, Math.PI * 2); ctx.fill();
  }
  if (P === PALM_P.date) { // hanging date clusters on orange stalks
    for (const sd of [-1, 1]) {
      ctx.strokeStyle = '#E89A3A'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(top[0] + sd * 3, top[1] + 6); ctx.quadraticCurveTo(top[0] + sd * 10, top[1] + 10, top[0] + sd * 11, top[1] + 20); ctx.stroke();
      for (let k = 0; k < 7; k++) { ctx.fillStyle = k % 2 ? '#B8562A' : '#D9742E'; ctx.beginPath(); ctx.ellipse(top[0] + sd * (9 + (k % 3) * 1.6), top[1] + 13 + k * 1.3, 1.5, 2, 0, 0, Math.PI * 2); ctx.fill(); }
    }
  }
  for (const f of fr) if (!f.back) frond(f, false);
}

// ── gnarled small trees: olive (§4: split twisting trunk, low silver fan
//    #B9CF8A / #63865C / #355F55) and argan (Morocco: thorny, flat, dark) ──
export const GNARL_P = {
  olive: { lit: '#C9D99A', mid: '#7E9A6A', shade: '#355F55', deep: '#2B4C48', bark: ['#C9B595', '#857262', '#4E4246'], leaf: '#E1EAC0', w: 0.9, flat: 1.25 },
  argan: { lit: '#A9C26A', mid: '#55803F', shade: '#244A36', deep: '#1D3A30', bark: ['#B38D6A', '#755540', '#45302C'], leaf: '#C7DB86', w: 1.0, flat: 1.0 },
};
export function gnarled(ctx, seed, P = GNARL_P.olive, { scale = 1 } = {}) {
  const r = rng(seed * 8.3 + 2);
  // two (sometimes three) twisting stems from one split foot
  const stems = [[-1, -16 - r() * 8, -66], [1, 14 + r() * 8, -62]];
  if (r() < 0.5) stems.push([0, -2, -72]);
  for (const [sd, tx, ty] of stems) {
    const path = (c) => {
      c.beginPath();
      c.moveTo(sd * 2 - 6, 0);
      c.bezierCurveTo(sd * 10 - 6, -14, tx * 0.2 - 4, ty * 0.6, tx - 3, ty * scale);
      c.lineTo(tx + 3, ty * scale - 1);
      c.bezierCurveTo(tx * 0.4 + 6, ty * 0.55, sd * 12 + 4, -12, sd * 2 + 8, 0);
      c.quadraticCurveTo(sd * 2, 1.5, sd * 2 - 6, 0);
      c.closePath();
    };
    rimFill(ctx, path, cylGrad(ctx, -14, 14, P.bark), edgeOf(P.bark[2]), 1, 0.6);
    ctx.save(); path(ctx); ctx.clip();
    ctx.strokeStyle = rgba(P.bark[2], 0.5); ctx.lineWidth = 1.5; // twisting grooves
    for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.moveTo(-10 + k * 7, 0); ctx.bezierCurveTo(k * 6 - 6, -14, tx * 0.5 + k * 3, ty * 0.4, tx + k - 1, ty * scale); ctx.stroke(); }
    ctx.restore();
  }
  // the crown: a low, broad fan of separate clumps with sky between them
  const W = 54 * P.w * scale, cyy = -70 * scale;
  const clumps = [];
  const n = 7 + Math.floor(r() * 3);
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    clumps.push([(-1 + 2 * t) * W * (0.72 + r() * 0.2), cyy + 4 - Math.sin(Math.PI * t) * 20 * scale * P.flat + (r() - 0.5) * 8, (15 + r() * 9) * scale, (11 + r() * 6) * scale * P.flat]);
  }
  clumps.push([-6, cyy - 18 * scale * P.flat, 28 * scale, 17 * scale * P.flat], [12, cyy - 4, 24 * scale, 14 * scale * P.flat], [-22, cyy - 2, 20 * scale, 12 * scale * P.flat]);
  clumps.sort((a, b) => a[1] - b[1]);
  const all = (c) => { c.beginPath(); for (const k of clumps) { const sd = rng(k[0] * 13 + k[1]); leafyAdd(c, sd, k[0], k[1], k[2], k[3], 4 * scale); } };
  const G = formGrad(ctx, -W, cyy - 34 * scale, W, cyy + 18 * scale, [P.lit, P.mid, P.shade]);
  ctx.save(); ctx.translate(1.5, 2); all(ctx); ctx.fillStyle = edgeOf(P.shade); ctx.fill(); ctx.restore();
  all(ctx); ctx.fillStyle = G; ctx.fill();
  ctx.save(); all(ctx); ctx.clip();
  // occlusion under each upper clump, then the underside of the fan
  for (const k of clumps) if (k[1] < cyy - 8) { ctx.save(); ctx.translate(2, 5); ctx.beginPath(); leafyAdd(ctx, rng(k[0] * 13 + k[1]), k[0], k[1], k[2], k[3], 4 * scale); ctx.fillStyle = rgba(P.deep, 0.14); ctx.fill(); ctx.restore(); }
  const ug = ctx.createLinearGradient(0, cyy - 4, 0, cyy + 22 * scale);
  ug.addColorStop(0, rgba(P.deep, 0)); ug.addColorStop(1, rgba(P.deep, 0.55));
  ctx.fillStyle = ug; ctx.fillRect(-W - 30, cyy - 4, W * 2 + 60, 40);
  // silver-light leaf strokes along the sunlit upper left
  ctx.strokeStyle = rgba(P.leaf, 0.6); ctx.lineWidth = 1.4; ctx.lineCap = 'round';
  ctx.beginPath();
  for (let i = 0; i < 26; i++) {
    const k = clumps[Math.floor(r() * clumps.length)];
    const x = k[0] - k[2] * 0.4 + r() * k[2] * 0.6, y = k[1] - k[3] * 0.5 + r() * k[3] * 0.5;
    ctx.moveTo(x, y); ctx.lineTo(x + 2.2, y - 2.8);
  }
  ctx.stroke();
  ctx.restore();
}
function leafyAdd(c, r, cx, cy, rx, ry, bump) {
  c.moveTo(cx + rx - bump * 0.7, cy);
  c.ellipse(cx, cy, Math.max(1, rx - bump * 0.7), Math.max(1, ry - bump * 0.7), 0, 0, Math.PI * 2);
  const n = Math.max(6, Math.round((rx + ry) * 1.1 / bump));
  for (let i = 0; i < n; i++) {
    const t = (i + (r() - 0.5) * 0.5) / n * Math.PI * 2;
    const x = cx + Math.cos(t) * (rx - bump * 0.6), y = cy + Math.sin(t) * (ry - bump * 0.6);
    const rr = bump * (0.75 + r() * 0.5);
    c.moveTo(x + rr, y); c.arc(x, y, rr, 0, Math.PI * 2);
  }
}

// ── stone pine (Riviera, Iberia): a tall bare bent trunk under a flat umbrella ──
export const STONEPINE_P = { lit: '#A5D27A', mid: '#3F8A57', shade: '#1B544A', deep: '#123F3B', bark: ['#E0A27A', '#A0604A', '#5E3438'] };
export function stonePine(ctx, seed, P = STONEPINE_P, { scale = 1 } = {}) {
  const r = rng(seed * 4.9 + 7);
  const lean = (r() < 0.5 ? -1 : 1) * (10 + r() * 10), H = 100 * scale;
  const trunk = (c) => {
    c.beginPath(); c.moveTo(-8, 0);
    c.bezierCurveTo(-6, -H * 0.4, lean * 0.6 - 4, -H * 0.7, lean - 3, -H);
    c.lineTo(lean + 3, -H); c.bezierCurveTo(lean * 0.6 + 4, -H * 0.7, 6, -H * 0.4, 8, 0);
    c.quadraticCurveTo(0, 2, -8, 0); c.closePath();
  };
  rimFill(ctx, trunk, cylGrad(ctx, -9, 9, P.bark), edgeOf(P.bark[2]), 1, 0.6);
  ctx.save(); trunk(ctx); ctx.clip(); // plated red bark
  for (let i = 0; i < 14; i++) { const t = r(), x = lean * t * t * 0.9 + (r() - 0.5) * 8, y = -H * t; ctx.fillStyle = rgba(i % 2 ? P.bark[0] : P.bark[2], 0.45); ctx.beginPath(); ctx.ellipse(x, y, 2.6, 4, 0, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
  // two short limbs into the umbrella
  ctx.strokeStyle = P.bark[1]; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(lean - 1, -H + 2); ctx.quadraticCurveTo(lean - 12, -H - 6, lean - 22, -H - 8); ctx.moveTo(lean + 1, -H + 2); ctx.quadraticCurveTo(lean + 12, -H - 4, lean + 24, -H - 6); ctx.stroke();
  // umbrella: a flat dome of clumps, lit along its top, one shared dark underside
  const cx = lean, cy = -H - 14 * scale, W = 62 * scale;
  const clumps = [];
  for (let i = 0; i < 9; i++) { const t = i / 8; clumps.push([cx + (-1 + 2 * t) * W * 0.86, cy + 6 - Math.sin(Math.PI * t) * 16 * scale + (r() - 0.5) * 4, (14 + r() * 6) * scale, (11 + r() * 4) * scale]); }
  clumps.push([cx - 10, cy - 14 * scale, 30 * scale, 13 * scale], [cx + 14, cy - 12 * scale, 28 * scale, 12 * scale], [cx + 2, cy - 2, 40 * scale, 14 * scale]);
  const all = (c) => { c.beginPath(); for (const k of clumps) leafyAdd(c, rng(k[0] * 7 + k[1] * 3), k[0], k[1], k[2], k[3], 4 * scale); };
  ctx.save(); ctx.translate(1.5, 2); all(ctx); ctx.fillStyle = edgeOf(P.shade); ctx.fill(); ctx.restore();
  all(ctx); ctx.fillStyle = formGrad(ctx, cx - W, cy - 20 * scale, cx + W, cy + 16 * scale, [P.lit, P.mid, P.shade]); ctx.fill();
  ctx.save(); all(ctx); ctx.clip();
  const ug = ctx.createLinearGradient(0, cy - 2, 0, cy + 16 * scale);
  ug.addColorStop(0, rgba(P.deep, 0)); ug.addColorStop(1, rgba(P.deep, 0.8));
  ctx.fillStyle = ug; ctx.fillRect(cx - W - 30, cy - 2, W * 2 + 60, 30);
  ctx.fillStyle = rgba(P.lit, 0.55); scallopPatch(ctx, r, cx - W * 0.35, cy - 9 * scale, W * 0.4, 4 * scale, 14, 2.5, 4.5); ctx.fill();
  ctx.restore();
}

// ── Italian cypress (Como, Liguria): one tall flame, scalloped, lit on the left ──
export const CYPRESS_P = { lit: '#7FB56C', mid: '#2F6F4E', shade: '#163F35', deep: '#0F302B', bark: ['#B78A64', '#7A5440', '#4A3230'] };
export function cypress(ctx, seed, P = CYPRESS_P, { scale = 1 } = {}) {
  const r = rng(seed * 2.7 + 9);
  const H = 150 * scale, W = 17 * scale;
  ctx.fillStyle = cylGrad(ctx, -4, 4, P.bark); ctx.fillRect(-3.5, -14, 7, 14);
  const pts = [];
  const n = 18;
  for (let i = 0; i <= n; i++) { const t = i / n, y = -10 - t * (H - 10), w = W * Math.pow(Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.92)), 0.9) * (1 - t * 0.25); pts.push({ x: w + (i % 2 ? r() * 2.5 : -1), y }); }
  const ptsL = pts.map((p, i) => ({ x: -p.x * (0.9 + (i % 3) * 0.06), y: p.y - 3 })).reverse();
  const outline = [...pts, { x: 1, y: -H - 4, k: true }, ...ptsL];
  const path = (c) => { c.beginPath(); polyPath(c, outline); };
  rimFill(ctx, path, formGrad(ctx, -W, -H * 0.8, W, -10, [P.lit, P.mid, P.shade], 0.5), edgeOf(P.shade), 1.4, 1.6);
  ctx.save(); path(ctx); ctx.clip();
  // stacked flame tufts: a scalloped light down the left flank, dark notches on the right
  for (let i = 0; i < 9; i++) {
    const y = -20 - i * (H - 30) / 9, w = W * 0.7 * (1 - i / 14);
    ctx.fillStyle = rgba(P.deep, 0.28); ctx.beginPath(); ctx.ellipse(w * 0.35, y + 6, w * 0.7, 5, -0.4, 0, Math.PI); ctx.fill();
    ctx.fillStyle = rgba(P.lit, 0.4); ctx.beginPath(); ctx.ellipse(-w * 0.5, y, w * 0.4, 6, 0.3, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

// ── fern bank (Pacific understory): arching pinnate fronds from one crown ──
export const FERN_P = { lit: '#9FD873', mid: '#3F9A55', shade: '#1A5A47', deep: '#114C50' };
export function fern(ctx, seed, P = FERN_P, { scale = 1 } = {}) {
  const r = rng(seed * 5.5 + 1);
  const fronds = [];
  for (let i = 0; i < 11; i++) { const a = -Math.PI + 0.35 + (i / 10) * (Math.PI - 0.7) + (r() - 0.5) * 0.2; fronds.push({ a, L: (30 + r() * 16) * scale, back: i % 2 === 0 }); }
  fronds.sort((p, q) => (p.back === q.back ? 0 : p.back ? -1 : 1));
  for (const f of fronds) {
    const lit = Math.cos(f.a + 0.8) * 0.5 + 0.5;
    const col = f.back ? mix(P.mid, P.shade, 0.5) : mix(P.mid, P.lit, lit * 0.8);
    const droop = f.L * (0.35 + Math.abs(Math.cos(f.a)) * 0.45);
    const pt = (t) => [Math.cos(f.a) * f.L * t, -4 + Math.sin(f.a) * f.L * t * 1.1 + droop * t * t];
    ctx.strokeStyle = mix(col, P.shade, 0.3); ctx.lineWidth = 1.4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, -3); for (let t = 0.1; t <= 1; t += 0.1) ctx.lineTo(...pt(t)); ctx.stroke();
    ctx.fillStyle = col;
    for (let t = 0.12; t < 0.98; t += 0.085) {
      const [x, y] = pt(t), [x2, y2] = pt(t + 0.02), ang = Math.atan2(y2 - y, x2 - x), len = (7 - t * 5) * scale;
      for (const sd of [-1, 1]) { ctx.save(); ctx.translate(x, y); ctx.rotate(ang + sd * 1.15); ctx.beginPath(); ctx.ellipse(len / 2, 0, len / 2, 1.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
    }
  }
}

// ── region kinds (gate C1-1): kind(where) → a.kind, baked per kind ───────────
// where = { region, map, x, y, world } from the renderer. Without it a.kind is
// undefined and every spec draws its default (the approved style-key look).
const K = { OAK: 0, BIRCH: 1, PLANE: 2, LINDEN: 3, ASPEN: 4,
  PINE: 0, SPRUCE: 1, PARASOL: 2, LARCH: 3, CYPRESS: 4, WINDBENT: 5, BALSAM: 6, SHORT1: 7, SHORT2: 8,
  CANARY: 0, DATE: 1, ARGAN: 2 };
const south = (w) => w.y >= 180; // world rows of the Riviera / Strait coasts
function oakKind(w) {
  const reg = w.region, h = tileHash(w.x, w.y, 57);
  if (reg === 'maritimes') return h < 0.55 ? K.BIRCH : K.OAK;
  if (reg === 'rockies') return K.ASPEN;
  if (reg === 'france' || reg === 'newyork' || w.map === 'sacrecoeur') return K.PLANE;
  if (reg === 'benelux' || reg === 'alps' || reg === 'europe') return K.LINDEN;
  return K.OAK;
}
// Gate-1 06: the two foreground spruces at the Cox Bay fire, shortened so their
// tips clear Locals 1 and 3 by 6 A (roots fixed): (7,88) and (8,88).
const SHORT_SPRUCE = { '7,88': K.SHORT1, '8,88': K.SHORT2 };
function pineKind(w) {
  const reg = w.region;
  if (reg === 'pacific') return (w.map === 'world' || !w.map) && SHORT_SPRUCE[w.x + ',' + w.y] || K.SPRUCE;
  if (reg === 'rockies') return K.WINDBENT;
  if (reg === 'maritimes') return K.BALSAM;
  if (reg === 'iberia' || reg === 'morocco') return K.PARASOL;
  if (reg === 'france') return w.map === 'world' && w.y < 90 ? K.PINE : K.PARASOL;
  if (reg === 'alps') return (w.map === 'como' || w.map === 'cinque' || (w.map === 'world' && (w.x >= 355 || w.y >= 80))) ? K.CYPRESS : K.LARCH;
  return K.PINE;
}

export const BIRCH_P = { lit: '#F2EC8C', mid: '#A9C85A', shade: '#3F7448', deep: '#2E5A44', patch: '#FFF4A8', leafL: '#FBF2A0', leafM: '#B9D266', leafD: '#5E8E4A', bark: ['#FFFDF4', '#E6E1D3', '#A9A69C'], pointed: false, marks: 'birch' };
export const ASPEN_P = { lit: '#FFE98A', mid: '#E8B443', shade: '#8A6232', deep: '#6E4E2E', patch: '#FFF4B0', leafL: '#FFF0A0', leafM: '#F0C454', leafD: '#A87A36', bark: ['#F6F2E4', '#D8D2C0', '#9C9686'], pointed: false, marks: 'birch' };
export const PLANE_P = { lit: '#C9E37A', mid: '#6CAA50', shade: '#24614C', deep: '#1C524A', patch: '#DDF08C', leafL: '#D6EC88', leafM: '#7CB85A', leafD: '#3A7A4E', bark: ['#E2DDB8', '#A4A07C', '#6A6858'], pointed: true, marks: 'plane' };
export const LINDEN_P = { lit: '#B5DB6E', mid: '#4E9A55', shade: '#1D5A4D', deep: '#154A47', patch: '#CDEB80', leafL: '#C2E37A', leafM: '#5EAA5A', leafD: '#2A7450', bark: ['#C9A886', '#7E6450', '#4C3A38'], pointed: false };
export const TREE_KINDS = { OAK: [K.OAK, K.BIRCH, K.PLANE, K.LINDEN, K.ASPEN], PINE: [K.PINE, K.SPRUCE, K.PARASOL, K.LARCH, K.CYPRESS, K.WINDBENT, K.BALSAM, K.SHORT1, K.SHORT2] };
export const LARCH_P = { brush: '#D9E27E', mid: '#94B44E', under: '#4F6E3C', deep: '#3E5A36', bark: ['#D7A47A', '#8E5E44', '#55363A'] };
export const BALSAM_P = { brush: '#7FC486', mid: '#257A62', under: '#0F4450', deep: '#0E3E48', bark: ['#BFA58A', '#7B6656', '#4A3C3E'] };

// ── registrations ───────────────────────────────

registerObject(O.OAK, {
  size: [150, 176], pivot: [75, 170], variants: 4, kinds: TREE_KINDS.OAK, kind: oakKind,
  shadow: { contact: [23, 7], cast: true },
  draw(ctx, a) {
    ctx.translate(75, 170);
    const v = a.variant, k = a.kind || 0;
    if (k === K.BIRCH) broadleaf(ctx, v + 201, BIRCH_P, { scale: 0.9 + (v % 2) * 0.06, sx: 0.76, sy: 1.06, slim: 0.7 });
    else if (k === K.ASPEN) broadleaf(ctx, v + 221, ASPEN_P, { scale: 0.86 + (v % 2) * 0.06, sx: 0.7, sy: 1.08, slim: 0.66 });
    else if (k === K.PLANE) broadleaf(ctx, v + 241, PLANE_P, { scale: 0.98 + (v % 2) * 0.05, sx: 1.04, sy: 0.92, slim: 0.92 });
    else if (k === K.LINDEN) broadleaf(ctx, v + 261, LINDEN_P, { scale: 0.96 + (v % 2) * 0.05, sx: 0.86, sy: 1.06 });
    else broadleaf(ctx, v + 1, BROADLEAF.oak, { scale: 0.96 + (v % 2) * 0.06 });
  },
});

registerObject(O.MAPLE, {
  size: [140, 164], pivot: [70, 158], variants: 4,
  shadow: { contact: [23, 7], cast: true },
  draw(ctx, a) { ctx.translate(70, 158); broadleaf(ctx, a.variant + 21, BROADLEAF.maple, { scale: 0.94 + (a.variant % 2) * 0.06 }); },
});

registerObject(O.PINE, {
  size: [184, 170], pivot: [92, 166], variants: 4, kinds: TREE_KINDS.PINE, kind: pineKind,
  shadow: { contact: [16, 5], cast: true },
  draw(ctx, a) {
    ctx.translate(92, 166);
    const v = a.variant, k = a.kind || 0, sc = [1, 0.9, 0.96, 0.86][v];
    if (k === K.SPRUCE) conifer(ctx, v + 41, CONIFER.spruce, { scale: sc });
    else if (k === K.SHORT1) conifer(ctx, v + 41, CONIFER.spruce, { scale: 1, hs: 0.8 / 1, ws: 0.92 });
    else if (k === K.SHORT2) conifer(ctx, v + 41, CONIFER.spruce, { scale: 1, hs: 0.6, ws: 0.86 });
    else if (k === K.BALSAM) conifer(ctx, v + 141, BALSAM_P, { scale: sc, ws: 0.8, hs: 1.04 });
    else if (k === K.LARCH) conifer(ctx, v + 161, LARCH_P, { scale: sc * 0.98, ws: 0.84 });
    else if (k === K.WINDBENT) { ctx.save(); conifer(ctx, v + 181, CONIFER.spruce, { scale: sc * 0.95, ws: 0.82, lean: -0.16 - v * 0.03 }); ctx.restore(); }
    else if (k === K.PARASOL) stonePine(ctx, v + 301, STONEPINE_P, { scale: 0.92 + (v % 2) * 0.08 });
    else if (k === K.CYPRESS) cypress(ctx, v + 321, CYPRESS_P, { scale: 0.9 + (v % 3) * 0.06 });
    // Ontario default: two spruce-dark and two pine-light variants so a stand has value movement
    else conifer(ctx, v + 41, v < 2 ? CONIFER.spruce : CONIFER.pine, { scale: sc });
  },
});

registerObject(O.SNOWPINE, {
  size: [104, 152], pivot: [52, 149], variants: 3,
  shadow: { contact: [16, 5], cast: true },
  draw(ctx, a) { ctx.translate(52, 149); conifer(ctx, a.variant + 61, CONIFER.spruce, { scale: [1, 0.92, 0.86][a.variant], snow: true }); },
});

registerObject(O.CEDAR, {
  size: [156, 216], pivot: [78, 210], variants: 4,
  shadow: { contact: [36, 9], cast: true },
  draw(ctx, a) {
    ctx.translate(78, 210);
    const [h, leader, side] = CEDAR_V[a.variant % CEDAR_V.length];
    cedar(ctx, a.variant + 81, CEDAR_P, { h, leader, side });
  },
});

registerObject(O.PALM, {
  size: [176, 204], pivot: [88, 198], variants: 3, kinds: [K.CANARY, K.DATE, K.ARGAN],
  kind: (w) => (w.region === 'morocco' ? (tileHash(w.x, w.y, 59) < 0.27 ? K.ARGAN : K.DATE) : K.CANARY),
  shadow: { contact: [12, 4], cast: true },
  draw(ctx, a) {
    ctx.translate(88, 198);
    const v = a.variant, k = a.kind || 0;
    if (k === K.ARGAN) gnarled(ctx, v + 401, GNARL_P.argan, { scale: 0.92 + v * 0.05 });
    else if (k === K.DATE) palm(ctx, v + 421, PALM_P.date, { scale: 0.94 + v * 0.04, height: 112 + v * 6, bend: 0.6 });
    else palm(ctx, v + 441, PALM_P.canary, { scale: 0.92 + v * 0.05, height: 88 + v * 8 });
  },
});

registerObject(O.OLIVE, {
  size: [150, 112], pivot: [75, 106], variants: 3,
  shadow: { contact: [18, 5], cast: true },
  draw(ctx, a) { ctx.translate(75, 106); gnarled(ctx, a.variant + 461, GNARL_P.olive, { scale: 0.86 + a.variant * 0.05 }); },
});

// Bushes per region: the Ottawa bush (default), Pacific fern bank, Maritime
// wild rose, Paris hydrangea, Iberian bougainvillea, clipped box (Benelux, New
// York), Alpine rose, Rockies juniper.
const BUSH_KINDS = {
  bush: 0, fern: 1, rose: 2, hydrangea: 3, bougainvillea: 4, box: 5, alpenrose: 6, juniper: 7,
};
const BUSH_PAL = {
  2: { ...BUSH_P, bloom: ['#FFF4F0', '#F48FA8', '#C94A6E'] },
  3: { ...BUSH_P, lit: '#A8D870', mid: '#43A05A', bloom: ['#E8F0FF', '#9AB4F0', '#7A6CC8'], big: true },
  4: { lit: '#B9D86A', mid: '#4E9A4E', shade: '#1F5A48', deep: '#114C50', bloom: ['#FFD6EC', '#F0479A', '#B0186A'], big: true },
  5: { lit: '#A6D46C', mid: '#3D8C4E', shade: '#175443', deep: '#0F4440', bloom: null },
  6: { lit: '#A9CF70', mid: '#3F8E52', shade: '#1A5547', deep: '#114C50', bloom: ['#FFE0E6', '#E24A5E', '#A62A44'] },
  7: { lit: '#A9C9A8', mid: '#4C8576', shade: '#24514E', deep: '#1A4044', bloom: null },
};
registerObject(O.BUSH, {
  size: [80, 56], pivot: [40, 52], variants: 3, kinds: Object.values(BUSH_KINDS),
  kind(w) {
    switch (w.region) {
      case 'pacific': return BUSH_KINDS.fern;
      case 'maritimes': return BUSH_KINDS.rose;
      case 'france': return w.map === 'world' && w.y >= 90 ? BUSH_KINDS.bougainvillea : BUSH_KINDS.hydrangea;
      case 'iberia': case 'morocco': return BUSH_KINDS.bougainvillea;
      case 'benelux': case 'newyork': return BUSH_KINDS.box;
      case 'alps': return BUSH_KINDS.alpenrose;
      case 'rockies': return BUSH_KINDS.juniper;
      default: return BUSH_KINDS.bush;
    }
  },
  shadow: { contact: [26, 6], cast: true },
  draw(ctx, a) {
    ctx.translate(40, 52);
    const k = a.kind || 0, v = a.variant;
    if (k === BUSH_KINDS.fern) { fern(ctx, v + 501, FERN_P, { scale: 1 + v * 0.06 }); return; }
    if (k === BUSH_KINDS.box) { boxHedge(ctx, v + 521, BUSH_PAL[5]); return; }
    const P = BUSH_PAL[k] || BUSH_P;
    bush(ctx, v + 101 + k * 17, P, { bloom: !!P.bloom && (k ? true : v !== 2), scale: k === BUSH_KINDS.juniper ? 0.92 : 1 });
  },
});

/** A clipped box hedge: one rounded block, crisp lit top plane, slim right return. */
function boxHedge(ctx, seed, P) {
  const r = rng(seed);
  const w = 30, h = 26, top = -h - 9;
  const body = (c) => { c.beginPath(); c.moveTo(-w, -3); c.lineTo(-w, top + 8); c.quadraticCurveTo(-w, top, -w + 8, top); c.lineTo(w - 8, top); c.quadraticCurveTo(w, top, w, top + 8); c.lineTo(w, -3); c.quadraticCurveTo(0, 2, -w, -3); c.closePath(); };
  rimFill(ctx, body, formGrad(ctx, -w, top, w, 0, [P.lit, P.mid, P.shade]), edgeOf(P.shade));
  ctx.save(); body(ctx); ctx.clip();
  ctx.fillStyle = rgba(P.lit, 0.55); ctx.beginPath(); ctx.ellipse(-4, top + 6, w - 4, 7, 0, 0, Math.PI * 2); ctx.fill();
  const ug = ctx.createLinearGradient(0, -14, 0, 0); ug.addColorStop(0, rgba(P.deep, 0)); ug.addColorStop(1, rgba(P.deep, 0.5));
  ctx.fillStyle = ug; ctx.fillRect(-w, -14, w * 2, 16);
  ctx.fillStyle = rgba(P.deep, 0.22); // clipped leaf texture
  for (let i = 0; i < 40; i++) { ctx.beginPath(); ctx.arc(-w + r() * w * 2, top + 6 + r() * (h - 2), 1.2 + r(), 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
}

export { tileHash };
