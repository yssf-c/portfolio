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

export function broadleaf(ctx, seed, P, { scale = 1 } = {}) {
  const r = rng(seed * 3.7 + 11);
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

  // crown: rim on the shadow side, one diagonal gradient for the whole mass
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

export function conifer(ctx, seed, P, { scale = 1, snow = false, tiers = SKIRTS } = {}) {
  const r = rng(seed * 5.3 + 3);
  // trunk below the lowest skirt
  const trunk = (c) => { c.beginPath(); c.moveTo(-6, -30); c.lineTo(-8, -2); c.quadraticCurveTo(0, 1.5, 8, -2); c.lineTo(5, -30); c.closePath(); };
  rimFill(ctx, trunk, cylGrad(ctx, -8, 8, P.bark), edgeOf(P.bark[2]));
  ctx.fillStyle = rgba(OCC, 0.45); ctx.fillRect(-9, -30, 18, 9);
  const sk = tiers.map(([w, by, h]) => {
    const jit = [r(), r(), r()];
    return { w: w * scale * (0.94 + r() * 0.12), by: by * scale, h: h * scale, jit, droop: 4 + r() * 4, dx: (r() - 0.5) * 4 };
  });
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
// from the upper left (lit → #176753 → #114C50) across the whole mass. The
// crown is a union of hanging branch sprays: each spray sweeps out from the
// spine, dips, kicks its end up and hangs 3–5 unequal pointed fans (8–18 A
// tips) from its lower edge. Sprays alternate sides, so there are no rows;
// two sprays per flank leave an open sky cut. A spray's only own shading is
// the occlusion it throws on the foliage beneath and a soft underside, so a
// stand reads as one body lit from one side and each tree stays distinct by
// its notched edge and its shadow-side rim. Leader offset ±6 A and height
// ±8 % come from the variant; the root (trunk, knees) never moves.

export const CEDAR_P = {
  lit: '#6CB47C', mid: '#176753', shade: '#114C50', deep: '#0A3340',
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
  const G = formGrad(ctx, -44 * scale + C.leader, -C.H * 0.8, 46 * scale, C.bottom + 6, [P.lit, P.mid, P.shade], 0.6);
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
    ctx.beginPath(); polyPath(ctx, sp.pts, sp.side * 1.5, 6); ctx.fillStyle = rgba(P.deep, 0.27); ctx.fill();
    ctx.beginPath(); polyPath(ctx, sp.pts); ctx.fillStyle = G; ctx.fill();
    // a soft underside towards the hanging tips
    ctx.save(); ctx.beginPath(); polyPath(ctx, sp.pts); ctx.clip();
    const ug = ctx.createLinearGradient(0, sp.ya + 2, 0, sp.low);
    ug.addColorStop(0, rgba(P.shade, 0)); ug.addColorStop(1, rgba(P.deep, 0.34));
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

// ── registrations ───────────────────────────────

registerObject(O.OAK, {
  size: [140, 164], pivot: [70, 158], variants: 4,
  shadow: { contact: [23, 7], cast: true },
  draw(ctx, a) { ctx.translate(70, 158); broadleaf(ctx, a.variant + 1, BROADLEAF.oak, { scale: 0.96 + (a.variant % 2) * 0.06 }); },
});

registerObject(O.MAPLE, {
  size: [140, 164], pivot: [70, 158], variants: 4,
  shadow: { contact: [23, 7], cast: true },
  draw(ctx, a) { ctx.translate(70, 158); broadleaf(ctx, a.variant + 21, BROADLEAF.maple, { scale: 0.94 + (a.variant % 2) * 0.06 }); },
});

registerObject(O.PINE, {
  size: [104, 152], pivot: [52, 149], variants: 4,
  shadow: { contact: [16, 5], cast: true },
  draw(ctx, a) {
    ctx.translate(52, 149);
    // two spruce-dark and two pine-light variants so a stand has value movement
    conifer(ctx, a.variant + 41, a.variant < 2 ? CONIFER.spruce : CONIFER.pine, { scale: [1, 0.9, 0.96, 0.86][a.variant] });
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

registerObject(O.BUSH, {
  size: [72, 50], pivot: [36, 47], variants: 3,
  shadow: { contact: [26, 6], cast: true },
  draw(ctx, a) { ctx.translate(36, 47); bush(ctx, a.variant + 101, BUSH_P, { bloom: a.variant !== 2 }); },
});

// Next species (not drawn yet, outside the style key):
//   OLIVE   broadleaf(ctx, seed, { …silver fan #B9CF8A / #63865C / #355F55 }, { scale: .8 })
//           with a split twisting trunk: replace the trunk block via a `trunk` option.
//   PALM    its own builder: curved 13-wide ringed trunk, seven arching fronds 46–78
//           with three tapered slots each, pale 2 A rib, three amber fruit.
// Until then those codes fall back to the legacy sprite through the same pipeline.
export { tileHash };
