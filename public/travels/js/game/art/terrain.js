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
//
// ── How this module builds continuous ground (§3) ──
// 1. Every base painter clips to its own 64 A square and draws everything
//    from world coordinates: low-frequency washes are world-placed radial
//    blobs, motifs come from a jittered world lattice. A motif that straddles
//    two tiles is drawn by both, each clipped to itself, so it is whole and
//    never doubled. Chunk seams cannot show.
// 2. Boundaries are painted by the LOWER tile only (the 'blend' edge): the
//    higher material's own base painter is called again for this tile's
//    position, clipped to an intrusion shape = the union of the higher
//    neighbours' squares grown by L, with convex corners rounded (r), concave
//    corners filleted (f) and a world-seeded wobble along natural edges that is
//    zero at tile corners. One painter per boundary, so both sides agree.
// 3. Each material owns a lip style (path shoulder, kerb, grass fringe, wet
//    shore) in STYLE. To add a material: register its base, give it a PRIO and,
//    if it should spill over lower ground, a STYLE entry. Nothing else.
// ═══════════════════════════════════════════════

import { G } from '../tiles.js';
import { registerGround, registerEdge, tileHash, newCanvas, artGround } from './core.js';

const TAU = Math.PI * 2;
const T64 = 64;

// ═══ Shared painting helpers (exported for shores.js and light.js) ═══

/** Smooth value noise in [0,1): world A / cell size, salted. */
export function vnoise(x, y, cell, salt) {
  const fx = x / cell, fy = y / cell;
  const ix = Math.floor(fx), iy = Math.floor(fy);
  let ux = fx - ix, uy = fy - iy;
  ux = ux * ux * (3 - 2 * ux); uy = uy * uy * (3 - 2 * uy);
  const a = tileHash(ix, iy, salt), b = tileHash(ix + 1, iy, salt);
  const c = tileHash(ix, iy + 1, salt), d = tileHash(ix + 1, iy + 1, salt);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

export function clipTile(ctx) { ctx.beginPath(); ctx.rect(0, 0, T64, T64); ctx.clip(); }

/**
 * Small baked stamps for repeated motifs (setts, tufts): drawn once at 2 px
 * per A with the same paths, then placed with drawImage. `draw(ctx)` paints
 * around the stamp's origin (ox, oy in A from the stamp's top-left).
 */
const STAMPS = new Map();
export function stamp(key, wA, hA, ox, oy, draw) {
  let s = STAMPS.get(key);
  if (!s) {
    const [c, cx] = newCanvas(wA * 2, hA * 2);
    cx.scale(2, 2); cx.translate(ox, oy);
    draw(cx);
    s = { c, w: wA, h: hA, ox, oy };
    STAMPS.set(key, s);
  }
  return s;
}
export function putStamp(ctx, s, x, y) { ctx.drawImage(s.c, x - s.ox, y - s.oy, s.w, s.h); }

const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const rgba = (c, a) => 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + (+a).toFixed(3) + ')';

/**
 * Low-frequency washes (§3: "overlapping washes, 3–7 tiles across, ±4%").
 * World-placed soft blobs on a jittered lattice; every tile that a blob
 * touches paints its part, so the field is continuous. `kinds` is a list of
 * [rgb, maxAlpha] picked per blob.
 */
export function washes(ctx, t, cell, salt, kinds, rMin = 1.5, rMax = 3.5) {
  const R = rMax * T64;
  const i0 = Math.floor((t.wx - R) / cell), i1 = Math.floor((t.wx + T64 + R) / cell);
  const j0 = Math.floor((t.wy - R) / cell), j1 = Math.floor((t.wy + T64 + R) / cell);
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const cx = (i + tileHash(i, j, salt)) * cell - t.wx;
    const cy = (j + tileHash(i, j, salt + 1)) * cell - t.wy;
    const r = (rMin + (rMax - rMin) * tileHash(i, j, salt + 2)) * T64;
    if (cx + r < 0 || cx - r > T64 || cy + r * 0.7 < 0 || cy - r * 0.7 > T64) continue;
    const [col, amax] = kinds[Math.floor(tileHash(i, j, salt + 3) * kinds.length)];
    const a = amax * (0.45 + 0.55 * tileHash(i, j, salt + 4));
    ctx.save();
    ctx.translate(cx, cy); ctx.scale(1, 0.7);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
    g.addColorStop(0, rgba(col, a)); g.addColorStop(0.55, rgba(col, a * 0.55)); g.addColorStop(1, rgba(col, 0));
    ctx.fillStyle = g;
    ctx.fillRect(-r, -r, r * 2, r * 2);
    ctx.restore();
  }
}

/**
 * Jittered world lattice: calls fn(x, y, h, i, j) in tile-local A for every
 * lattice point whose motif (radius `reach`) can touch this tile.
 */
export function scatter(t, cell, jitter, salt, reach, fn) {
  const i0 = Math.floor((t.wx - reach - jitter) / cell), i1 = Math.floor((t.wx + T64 + reach + jitter) / cell);
  const j0 = Math.floor((t.wy - reach - jitter) / cell), j1 = Math.floor((t.wy + T64 + reach + jitter) / cell);
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const x = i * cell + cell / 2 + (tileHash(i, j, salt) - 0.5) * 2 * jitter - t.wx;
    const y = j * cell + cell / 2 + (tileHash(i, j, salt + 1) - 0.5) * 2 * jitter - t.wy;
    if (x < -reach || x > T64 + reach || y < -reach || y > T64 + reach) continue;
    fn(x, y, tileHash(i, j, salt + 2), i, j);
  }
}

// Scratch for low-resolution colour fields (water depth, wet sand): 18×18
// samples on a world-aligned 4 A lattice covering [-4, 68] A, drawn with
// smoothing, so neighbouring tiles interpolate the same samples at the seam.
let fieldCanvas = null, fieldCtx = null, fieldImg = null;
export function paintField(ctx, t, fn) {
  if (!fieldCanvas) {
    [fieldCanvas, fieldCtx] = newCanvas(18, 18);
    fieldImg = fieldCtx.createImageData(18, 18);
  }
  const d = fieldImg.data, out = [0, 0, 0, 0];
  for (let j = 0; j < 18; j++) for (let i = 0; i < 18; i++) {
    fn(-2 + i * 4, -2 + j * 4, out);
    const k = (j * 18 + i) * 4;
    d[k] = out[0]; d[k + 1] = out[1]; d[k + 2] = out[2]; d[k + 3] = out[3];
  }
  fieldCtx.putImageData(fieldImg, 0, 0);
  const sm = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(fieldCanvas, -4, -4, 72, 72);
  ctx.imageSmoothingEnabled = sm;
}

/** The same at a 2 A lattice (35 × 35 samples over [-1, 67]), for crisp relief. */
let fieldHi = null, fieldHiCtx = null, fieldHiImg = null;
export function paintFieldHi(ctx, t, fn) {
  if (!fieldHi) {
    [fieldHi, fieldHiCtx] = newCanvas(35, 35);
    fieldHiImg = fieldHiCtx.createImageData(35, 35);
  }
  const d = fieldHiImg.data, out = [0, 0, 0, 0];
  for (let j = 0; j < 35; j++) for (let i = 0; i < 35; i++) {
    fn(-1 + i * 2, -1 + j * 2, out);
    const k = (j * 35 + i) * 4;
    d[k] = out[0]; d[k + 1] = out[1]; d[k + 2] = out[2]; d[k + 3] = out[3];
  }
  fieldHiCtx.putImageData(fieldHiImg, 0, 0);
  const sm = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(fieldHi, -2, -2, 70, 70);
  ctx.imageSmoothingEnabled = sm;
}

/**
 * Signed distance (A) from tile-local point (px, py) to the union of the
 * neighbour squares (within ±2 tiles) whose code satisfies `pred`. Negative
 * inside. `nb` is a 25-entry boolean cache from nbCache().
 */
export function nbCache(t, pred, out) {
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) out[(dy + 2) * 5 + dx + 2] = pred(t.at(dx, dy)) ? 1 : 0;
  return out;
}
export function sdist(nb, px, py) {
  let dIn = 1e9, dOut = 1e9;
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
    const x0 = dx * T64, y0 = dy * T64;
    const qx = px < x0 ? x0 - px : px > x0 + T64 ? px - x0 - T64 : 0;
    const qy = py < y0 ? y0 - py : py > y0 + T64 ? py - y0 - T64 : 0;
    const d = Math.sqrt(qx * qx + qy * qy);
    if (nb[(dy + 2) * 5 + dx + 2]) { if (d < dIn) dIn = d; } else if (d < dOut) dOut = d;
  }
  if (dIn > 0) return dIn;
  // inside the set: distance to the nearest square outside it
  let m = 1e9;
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
    if (nb[(dy + 2) * 5 + dx + 2]) continue;
    const x0 = dx * T64, y0 = dy * T64;
    const qx = px < x0 ? x0 - px : px > x0 + T64 ? px - x0 - T64 : 0;
    const qy = py < y0 ? y0 - py : py > y0 + T64 ? py - y0 - T64 : 0;
    m = Math.min(m, Math.sqrt(qx * qx + qy * qy));
  }
  return -Math.min(m, 128);
}

const smooth = (a, b, x) => { const u = Math.max(0, Math.min(1, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
const lerp = (a, b, u) => a + (b - a) * u;

// ── Motifs (authored in A around a root point; lit from the upper left) ──

const LEAF = ['#eff57a', '#a5d737', '#57b83f', '#218449', '#155959'];
const LEAF_DARK = ['#b9e57c', '#66bd5a', '#2f8f5a', '#1a6a52', '#114c50'];

/** Two- or three-blade tuft (§3 "two or three curved blades per tuft, dark base"). */
export function tuft(ctx, x, y, s, pal = LEAF, flip = false) {
  const q = Math.max(1, Math.round(s * 40));
  const st = stamp('tuft' + pal[0] + q + (flip ? 'f' : ''), 44 * q / 40 + 4, 32 * q / 40 + 4, 21 * q / 40 + 2, 25 * q / 40 + 2, (c) => tuftPaint(c, 0, 0, q / 40, pal, flip));
  putStamp(ctx, st, x, y);
}
function tuftPaint(ctx, x, y, s, pal, flip) {
  ctx.save();
  ctx.translate(x, y); ctx.scale(flip ? -s : s, s);
  let g = ctx.createLinearGradient(-7, -18, 3, 5);
  g.addColorStop(0, pal[1]); g.addColorStop(1, pal[3]);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(-12, 1); ctx.quadraticCurveTo(-11, -9, -19, -13); ctx.quadraticCurveTo(-7, -12, -4, -6);
  ctx.quadraticCurveTo(-5, -18, 2, -24); ctx.lineTo(4, -8); ctx.quadraticCurveTo(10, -17, 20, -17);
  ctx.quadraticCurveTo(11, -9, 12, 0); ctx.quadraticCurveTo(1, 5, -12, 1);
  ctx.fill();
  g = ctx.createLinearGradient(0, -15, 4, 3);
  g.addColorStop(0, pal[0]); g.addColorStop(1, pal[2]);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(-5, 2); ctx.quadraticCurveTo(-12, -10, -14, -10); ctx.quadraticCurveTo(-6, -9, -3, -5);
  ctx.lineTo(1, -15); ctx.lineTo(2, -3); ctx.quadraticCurveTo(6, -9, 14, -8); ctx.lineTo(6, 2); ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** Five rounded petals around a warm centre (§3 FLOWERS: blooms 9–14 wide). */
export function bloom(ctx, x, y, s, color) {
  ctx.save();
  ctx.translate(x, y); ctx.scale(s, s);
  ctx.fillStyle = 'rgba(17,89,65,0.28)';
  ctx.beginPath(); ctx.ellipse(2.5, 5, 8, 3.4, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = color;
  for (let j = 0; j < 5; j++) {
    const a = j * TAU / 5 - Math.PI / 2;
    ctx.beginPath(); ctx.ellipse(4 * Math.cos(a), 4 * Math.sin(a) * 0.9, 4, 3.6, a, 0, TAU); ctx.fill();
  }
  ctx.fillStyle = 'rgba(160,90,110,0.18)'; // the lower petals turn from the light
  ctx.beginPath(); ctx.ellipse(1.5, 3.5, 6, 3, 0, 0, Math.PI); ctx.fill();
  ctx.fillStyle = '#ee8e24'; ctx.beginPath(); ctx.arc(0, 0.6, 2.8, 0, TAU); ctx.fill();
  ctx.fillStyle = '#ffe66a'; ctx.beginPath(); ctx.ellipse(-0.6, -0.2, 1.8, 1.5, 0, 0, TAU); ctx.fill();
  ctx.restore();
}

/** A pebble or stone chip: lit top-left, cool lower right. */
export function pebble(ctx, x, y, rx, ry, lit, mid, dark) {
  ctx.fillStyle = 'rgba(20,36,60,0.18)';
  ctx.beginPath(); ctx.ellipse(x + rx * 0.25, y + ry * 0.45, rx * 1.05, ry * 0.95, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = dark;
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = mid;
  ctx.beginPath(); ctx.ellipse(x - rx * 0.12, y - ry * 0.14, rx * 0.86, ry * 0.8, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = lit;
  ctx.beginPath(); ctx.ellipse(x - rx * 0.3, y - ry * 0.35, rx * 0.5, ry * 0.42, 0, 0, TAU); ctx.fill();
}

// ═══ GRASS family (§3 GRASS, GRASS_DARK, FLOWERS, TALL) ═══

const GRASS_FIELDS = {
  [G.GRASS]: {
    base: '#91CF67',
    washes: [[hex('#FFF5A5'), 0.12], [hex('#5FAE57'), 0.10], [hex('#3F9A5C'), 0.07], [hex('#B9E07A'), 0.09]],
    mottle: [[hex('#7CC15E'), 0.08], [hex('#A6DA72'), 0.08]],
    pal: LEAF,
  },
  [G.GRASS_DARK]: {
    base: '#398967',
    washes: [[hex('#58A36A'), 0.12], [hex('#1F5E52'), 0.16], [hex('#2E7A5C'), 0.10], [hex('#6DB06E'), 0.07]],
    mottle: [[hex('#2F7A5B'), 0.09], [hex('#4C9A6B'), 0.07]],
    pal: LEAF_DARK,
  },
};

/**
 * Where short grass may carry marks at all (mid-pass B2): one broad world
 * gate shared by the blade strokes and the tufts, so marks gather in loose
 * drifts and about 55 % of the lawn stays clean wash. Returns 0 (clear) … 1.
 */
export function grassGate(wx, wy, code) {
  const n = vnoise(wx, wy, 210, 950 + code) * 0.7 + vnoise(wx, wy, 90, 951 + code) * 0.3;
  return smooth(0.5, 0.66, n);
}
// §5: the same lawn grammar with each region's own grass
const LEAF_COOL = ['#d9f08a', '#93c95a', '#4f9f5a', '#25734f', '#174f4c'];
const LEAF_SALT = ['#f2f2b0', '#c8d48a', '#94ad6a', '#5e8257', '#3e5e4c'];
const REGION_GRASS = {
  maritimes: { base: '#89BE70', washes: [[hex('#B5D98A'), 0.12], [hex('#4E8D68'), 0.13], [hex('#6FA972'), 0.08], [hex('#C9DE96'), 0.06]], mottle: [[hex('#79B06A'), 0.08], [hex('#9CCB7E'), 0.07]], pal: LEAF_COOL, extra: 'clover' },
  rockies: { base: '#80B270', washes: [[hex('#A9CF8A'), 0.10], [hex('#4C8466'), 0.15], [hex('#93B97A'), 0.08]], mottle: [[hex('#6FA46A'), 0.08], [hex('#9AC384'), 0.06]], pal: LEAF_COOL, extra: 'alpine' },
  benelux: { base: '#8DCB5A', washes: [[hex('#B4E077'), 0.08], [hex('#6DB04E'), 0.08], [hex('#A6D86A'), 0.06]], mottle: [[hex('#84C456'), 0.06], [hex('#9AD466'), 0.06]], pal: LEAF, extra: 'polder' },
  france: { base: '#94C968', washes: [[hex('#C2E283'), 0.10], [hex('#5EA55A'), 0.09], [hex('#B4D77A'), 0.08]], mottle: [[hex('#86BE62'), 0.07], [hex('#A2D274'), 0.07]], pal: LEAF, extra: 'stripes' },
  riviera: { base: '#9EC66A', washes: [[hex('#D4E18A'), 0.12], [hex('#6FA45A'), 0.09], [hex('#C2C876'), 0.08]], mottle: [[hex('#93BC64'), 0.07], [hex('#B0D07A'), 0.07]], pal: LEAF, extra: null },
  alps: { base: '#8ACB6C', washes: [[hex('#C3E68E'), 0.12], [hex('#4F9A62'), 0.11], [hex('#A7D884'), 0.08]], mottle: [[hex('#7CC062'), 0.07], [hex('#9DD27C'), 0.07]], pal: LEAF, extra: 'alpine' },
  newyork: { base: '#7CBB5E', washes: [[hex('#A7D47A'), 0.10], [hex('#4E9356'), 0.11], [hex('#94C86E'), 0.07]], mottle: [[hex('#70B058'), 0.07], [hex('#8CC468'), 0.07]], pal: LEAF, extra: 'stripes' },
  atlantic: { base: '#A9C27C', washes: [[hex('#D6DC9C'), 0.14], [hex('#7C9F66'), 0.12]], mottle: [[hex('#9CB874'), 0.08]], pal: LEAF_SALT, extra: 'salt' },
  iberia: { base: '#A4BE66', washes: [[hex('#D2D68A'), 0.12], [hex('#6F9A56'), 0.10]], mottle: [[hex('#98B660'), 0.07]], pal: LEAF, extra: null },
  morocco: { base: '#A4BE66', washes: [[hex('#D2D68A'), 0.12], [hex('#6F9A56'), 0.10]], mottle: [[hex('#98B660'), 0.07]], pal: LEAF, extra: null },
};
const RIVIERA = new Set(['cannes', 'nice', 'monaco']);
function grassKey(t) {
  const r = rk(t);
  if (r === 'france' && (RIVIERA.has(townOf(t)) || t.map === 'monaco')) return 'riviera';
  return r;
}
function grassField(ctx, t, code) {
  const F = (code === G.GRASS && REGION_GRASS[grassKey(t)]) || GRASS_FIELDS[code] || GRASS_FIELDS[G.GRASS];
  ctx.fillStyle = F.base;
  ctx.fillRect(0, 0, T64, T64);
  if (F.extra === 'stripes') {
    // a mown lawn: broad alternating bands along the park's length
    const k0 = Math.floor(t.wx / 44);
    for (let k = k0 - 1; k * 44 < t.wx + 64; k++) {
      ctx.fillStyle = k & 1 ? 'rgba(255,255,220,0.07)' : 'rgba(30,80,40,0.05)';
      ctx.fillRect(k * 44 - t.wx, 0, 44, T64);
    }
  }
  washes(ctx, t, 224, 900 + code, F.washes, 1.6, 3.6);
  washes(ctx, t, 150, 920 + code, F.mottle, 1.5, 2.4);
  // short blade strokes, only inside the gate: lit pairs toward the sun
  scatter(t, 10, 4, 940 + code, 6, (x, y, h, i, j) => {
    const gate = grassGate(t.wx + x, t.wy + y, code);
    if (gate <= 0 || h > gate * 0.8) return;
    ctx.fillStyle = h < 0.2 ? 'rgba(255,250,190,0.22)' : 'rgba(24,92,72,0.16)';
    const lean = (tileHash(i, j, 960) - 0.5) * 3;
    ctx.beginPath();
    ctx.moveTo(x - 1.3, y + 1); ctx.quadraticCurveTo(x - 0.6, y - 3, x + lean, y - 5.5);
    ctx.quadraticCurveTo(x + 0.4, y - 2.5, x + 1.3, y + 1); ctx.closePath(); ctx.fill();
  });
  // tufts of two or three blades, sparser, in the same drifts
  scatter(t, 28, 11, 970 + code, 14, (x, y, h, i, j) => {
    const gate = grassGate(t.wx + x, t.wy + y, code);
    if (gate < 0.5 || h > (gate - 0.5) * 0.9) return;
    const k = Math.floor(tileHash(i, j, 990) * 6), s = 0.27 + 0.18 * tileHash(i, j, 991);
    if (F.extra === 'salt' && k <= 3) { saltGrass(ctx, x, y, s * 2.2, tileHash(i, j, 995)); return; }
    if (k <= 2) tuft(ctx, x, y, s, F.pal, k === 1);
    else if (k === 3 && code === G.GRASS) clover(ctx, x, y, 0.82 + 0.34 * tileHash(i, j, 992));
    else if (code === G.GRASS_DARK && k >= 4) fern(ctx, x, y, 0.7 + 0.3 * tileHash(i, j, 993), tileHash(i, j, 994) < 0.5);
    else tuft(ctx, x, y, s * 0.85, F.pal, true);
  });
  if (F.extra === 'alpine' || F.extra === 'polder' || F.extra === 'clover') {
    // small flowers in the lawn: alpine pinks, violets and whites; polder daisies; maritime buttercups
    const cols = F.extra === 'alpine' ? ['#FFFFFF', '#F7E36A', '#B9A6F2', '#F29AC0'] : F.extra === 'polder' ? ['#FFFFFF', '#FFFFFF', '#FFE27A'] : ['#FFE04A', '#FFFFFF'];
    scatter(t, 15, 6, 1050 + code, 4, (x, y, h, i, j) => {
      const gate = grassGate(t.wx + x, t.wy + y, code + 31);
      if (h > gate * (F.extra === 'alpine' ? 0.7 : 0.4)) return;
      const c = cols[Math.floor(tileHash(i, j, 1051) * cols.length)];
      ctx.fillStyle = 'rgba(30,90,50,0.25)'; ctx.beginPath(); ctx.ellipse(x + 0.8, y + 1.2, 2.4, 1, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, 1.6 + h * 0.8, 0, TAU); ctx.fill();
      if (c === '#FFFFFF') { ctx.fillStyle = '#F2C230'; ctx.beginPath(); ctx.arc(x, y, 0.7, 0, TAU); ctx.fill(); }
    });
  }
}
/** Salt-marsh grass: long pale blades bent downwind (the Atlantic isle). */
function saltGrass(ctx, x, y, s, h) {
  ctx.lineCap = 'round';
  for (let k = 0; k < 4; k++) {
    const len = (9 + 6 * ((h * 7 + k * 0.37) % 1)) * s, bend = (4 + k) * s;
    ctx.strokeStyle = k & 1 ? '#C8D48A' : '#94AD6A'; ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.moveTo(x + k * 1.6 - 2, y); ctx.quadraticCurveTo(x + k * 1.6, y - len * 0.7, x + k * 1.6 + bend, y - len); ctx.stroke();
  }
}

function clover(ctx, x, y, s) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  for (const [a, b] of [[-3, -1], [3, -1.5], [0, -5]]) {
    ctx.fillStyle = '#4FA64A';
    ctx.beginPath(); ctx.ellipse(a + 0.5, b + 0.6, 3.4, 2.7, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#86C95A';
    ctx.beginPath(); ctx.ellipse(a - 0.3, b - 0.3, 2.7, 2.1, 0, 0, TAU); ctx.fill();
  }
  ctx.restore();
}

/** Fern fan for deep shade (§3: "fern fans 17 high"). */
function fern(ctx, x, y, s, flip) {
  ctx.save(); ctx.translate(x, y); ctx.scale(flip ? -s : s, s);
  const fronds = [[-0.95, 17], [-0.45, 19], [0.1, 17], [0.6, 15]];
  for (let f = 0; f < fronds.length; f++) {
    const [a, len] = fronds[f];
    const ex = Math.sin(a) * len, ey = -Math.cos(a) * len;
    const g = ctx.createLinearGradient(0, 0, ex, ey);
    g.addColorStop(0, '#1a5a4c'); g.addColorStop(1, f < 2 ? '#8fd06e' : '#4ea463');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-1.2, 0);
    ctx.quadraticCurveTo(ex * 0.4 - 4, ey * 0.6, ex, ey);
    ctx.quadraticCurveTo(ex * 0.45 + 4, ey * 0.5, 1.2, 0);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

registerGround(G.GRASS, { priority: 10, base(ctx, t) { ctx.save(); clipTile(ctx); grassField(ctx, t, G.GRASS); ctx.restore(); } });
registerGround(G.GRASS_DARK, { priority: 10, base(ctx, t) { ctx.save(); clipTile(ctx); grassField(ctx, t, G.GRASS_DARK); ctx.restore(); } });

const BLOOMS = ['#FFFDF3', '#FFFDF3', '#FFE27A', '#F7A6C8', '#B9C8FF'];
registerGround(G.FLOWERS, {
  priority: 10,
  base(ctx, t) {
    ctx.save(); clipTile(ctx);
    grassField(ctx, t, G.GRASS);
    // wild clusters of 3 or 5 blooms; the cluster centre is a lattice point,
    // its blooms fan around it so a bed reads as planted by nobody
    scatter(t, 30, 9, 1010, 18, (x, y, h, i, j) => {
      const n = h < 0.5 ? 3 : 5, col = BLOOMS[Math.floor(tileHash(i, j, 1011) * BLOOMS.length)];
      for (let k = 0; k < n; k++) {
        const a = k * TAU / n + tileHash(i, j, 1012) * TAU, r = k ? 7 + tileHash(i, k, 1013) * 4 : 0;
        const bx = x + Math.cos(a) * r, by = y + Math.sin(a) * r * 0.7;
        tuft(ctx, bx + 1, by + 4, 0.22, LEAF, k & 1);
        bloom(ctx, bx, by, 0.6 + 0.26 * tileHash(i, k, 1014), col);
      }
    });
    ctx.restore();
  },
});

// TALL (§3): encounter bank #317C4B, bent blades 24–32 high with lime tips;
// the back half stays in the ground, the front 12 A are redrawn over the shins.
const TALL_BANK = '#317C4B';
function tallBlade(ctx, x, y, h, lean, lit) {
  const g = ctx.createLinearGradient(x, y, x + lean, y - h);
  g.addColorStop(0, '#1d5a45'); g.addColorStop(0.55, lit ? '#4fae57' : '#3a9150'); g.addColorStop(1, lit ? '#d6f27a' : '#a9dd5f');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x - 2.6, y);
  ctx.quadraticCurveTo(x - 1.5 + lean * 0.3, y - h * 0.6, x + lean, y - h);
  ctx.quadraticCurveTo(x + 1.2 + lean * 0.45, y - h * 0.55, x + 2.6, y);
  ctx.closePath(); ctx.fill();
}
function tallRows(ctx, t, rows) {
  // blades on a world lattice; rows filters by lattice row phase (back/front)
  scatter(t, 7, 2.5, 1030, 10, (x, y, h, i, j) => {
    if (!rows(y)) return;
    const hgt = 24 + 8 * h, lean = (tileHash(i, j, 1031) - 0.45) * 12;
    tallBlade(ctx, x, y + 2, hgt, lean, tileHash(i, j, 1032) < 0.45);
  });
}
registerGround(G.TALL, {
  priority: 10,
  base(ctx, t) {
    ctx.save(); clipTile(ctx);
    grassField(ctx, t, G.GRASS);
    // the bank's dark body, softened at its outline by the blades themselves
    // the bank is one mass across neighbouring TALL tiles, rounded where it ends
    const isT = (g) => g === G.TALL;
    const L = isT(t.at(-1, 0)) ? -8 : 4, R = isT(t.at(1, 0)) ? 72 : 60, U = isT(t.at(0, -1)) ? -8 : 10, D = isT(t.at(0, 1)) ? 72 : 62;
    ctx.fillStyle = 'rgba(20,52,40,0.25)';
    rr(ctx, L + 2, U + 3, R - L, D - U, 12); ctx.fill();
    ctx.fillStyle = TALL_BANK;
    rr(ctx, L, U, R - L, D - U, 12); ctx.fill();
    const g = ctx.createLinearGradient(0, U, 0, D);
    g.addColorStop(0, 'rgba(120,190,90,0.18)'); g.addColorStop(0.54, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(14,52,44,0.32)');
    ctx.fillStyle = g; rr(ctx, L, U, R - L, D - U, 12); ctx.fill();
    ctx.restore();
    // blades rise above the tile (≤ 16 A into the row above, painted earlier in row-major order)
    ctx.save();
    ctx.beginPath(); ctx.rect(-6, -16, 76, 80); ctx.clip();
    tallRows(ctx, t, (y) => y > 4 && y < 66);
    ctx.restore();
  },
  front(ctx, t) {
    ctx.save();
    ctx.beginPath(); ctx.rect(-6, 34, 76, 30); ctx.clip();
    tallRows(ctx, t, (y) => y > 50 && y < 66);
    ctx.restore();
  },
});

// ═══ PATH (§3: #DEB579 earth, twin worn bands 13 wide, 5 soft shoulder, pebbles to edges) ═══

const PATH = '#DEB579';
/** Extent of the run of `code` through this tile across the travel axis, in world A. */
function runExtent(t, code, horizontal) {
  let a = 0, b = 0;
  if (horizontal) { while (a < 4 && t.at(0, -a - 1) === code) a++; while (b < 4 && t.at(0, b + 1) === code) b++; return [t.wy - a * T64, t.wy + (b + 1) * T64]; }
  while (a < 4 && t.at(-a - 1, 0) === code) a++; while (b < 4 && t.at(b + 1, 0) === code) b++;
  return [t.wx - a * T64, t.wx + (b + 1) * T64];
}
const nbP = new Uint8Array(25);
// §5: the earth of each region's routes (Ottawa keeps the style key's #DEB579)
const PATH_EARTH = { rockies: '#C8B590', alps: '#D7C39C', morocco: '#DCA676', iberia: '#DEB27A', maritimes: '#CFA97C', pacific: '#C79C6E', atlantic: '#D6BE92', benelux: '#D3B382', newyork: '#CDB38A' };
function pathBase(ctx, t) {
  ctx.save(); clipTile(ctx);
  ctx.fillStyle = PATH_EARTH[rk(t)] || PATH;
  ctx.fillRect(0, 0, T64, T64);
  washes(ctx, t, 200, 1100, [[hex('#F4D49A'), 0.22], [hex('#B98B58'), 0.14], [hex('#D2A26A'), 0.16]], 1.2, 2.8);
  // loose grit only on the outer 12 A of each shoulder; the middle of the
  // lane stays clear (mid-pass B2: "grit on the outer 12 A, 40 A clear")
  const nbp = nbCache(t, (g) => g !== G.PATH, nbP);
  scatter(t, 9, 4, 1110, 3, (x, y, h) => {
    // gate-1 10: sdist is already positive inside the path (distance from the
    // non-path squares), so no sign flip; only the outer 12 A carry grit
    const depth = sdist(nbp, x, y);
    if (depth < 0 || depth > 12 || h > 0.75 - depth * 0.03) return;
    ctx.fillStyle = h < 0.45 ? 'rgba(150,104,62,0.20)' : 'rgba(255,240,200,0.28)';
    ctx.beginPath(); ctx.ellipse(x, y, 1.1 + h, 0.75 + h * 0.6, 0, 0, TAU); ctx.fill();
  });
  if (!t.fake) {
    // the lane's axis: the longer run through this tile (junctions stay plain)
    const run = (dx, dy) => { let n = 0; while (n < 5 && t.at(dx * (n + 1), dy * (n + 1)) === G.PATH) n++; return n; };
    const hzN = run(-1, 0) + run(1, 0), vtN = run(0, -1) + run(0, 1);
    const axes = hzN > vtN ? [true] : vtN > hzN ? [false] : [];
    for (const horizontal of axes) {
      const [r0, r1] = runExtent(t, G.PATH, horizontal);
      const w = r1 - r0;
      // twin worn bands 13 wide, a little paler and smoother, wandering gently
      for (const f of [0.31, 0.69]) {
        // three nested soft layers (13, 9, 5 A) so the worn band has no hard edge
        for (const half of [6.5, 4.5, 2.5]) {
          ctx.fillStyle = 'rgba(250,230,186,0.13)';
          ctx.beginPath();
          for (let k = -1; k <= 9; k++) {
            const s = k * 8, ws = (horizontal ? t.wx : t.wy) + s;
            const c = r0 + w * f + Math.sin(ws / 97 + f * 7) * 3 - (horizontal ? t.wy : t.wx);
            if (horizontal) (k > -1 ? ctx.lineTo(s, c - half) : ctx.moveTo(s, c - half)); else (k > -1 ? ctx.lineTo(c - half, s) : ctx.moveTo(c - half, s));
          }
          for (let k = 9; k >= -1; k--) {
            const s = k * 8, ws = (horizontal ? t.wx : t.wy) + s;
            const c = r0 + w * f + Math.sin(ws / 97 + f * 7) * 3 - (horizontal ? t.wy : t.wx);
            if (horizontal) ctx.lineTo(s, c + half); else ctx.lineTo(c + half, s);
          }
          ctx.closePath(); ctx.fill();
        }
        // the rut's own fine grit, darker at its lower edge (it is a shallow dip)
        ctx.fillStyle = 'rgba(150,104,62,0.10)';
        ctx.beginPath();
        for (let k = -1; k <= 9; k++) {
          const s = k * 8, ws = (horizontal ? t.wx : t.wy) + s;
          const c = r0 + w * f + Math.sin(ws / 97 + f * 7) * 3 - (horizontal ? t.wy : t.wx) + 5;
          if (horizontal) (k > -1 ? ctx.lineTo(s, c) : ctx.moveTo(s, c)); else (k > -1 ? ctx.lineTo(c, s) : ctx.moveTo(c, s));
        }
        for (let k = 9; k >= -1; k--) {
          const s = k * 8, ws = (horizontal ? t.wx : t.wy) + s;
          const c = r0 + w * f + Math.sin(ws / 97 + f * 7) * 3 - (horizontal ? t.wy : t.wx) + 7;
          if (horizontal) ctx.lineTo(s, c); else ctx.lineTo(c, s);
        }
        ctx.closePath(); ctx.fill();
      }
      // pebbles toward the edges; the middle 40 A of the lane stays quiet
      scatter(t, 16, 7, 1120, 4, (x, y, h, i, j) => {
        const across = (horizontal ? t.wy + y : t.wx + x) - r0;
        const edge = Math.min(across, w - across);
        if (edge > 12 || h > 0.5) return;
        const rr = 1.4 + tileHash(i, j, 1121) * 1.8;
        pebble(ctx, x, y, rr, rr * 0.75, '#FBEBC6', '#C9A576', '#8F6E50');
      });
    }
  }
  ctx.restore();
}
registerGround(G.PATH, { priority: 20, base: pathBase });

// ═══ COBBLE (§3: #CABDA9 setts 24–36 × 14–18, staggered courses, shared 1.5 recessed seams at 19%) ═══

const SETT = '#CABDA9';
const COURSE = 16;
// One shared 1.5 A seam: #604F49 at 19 % over the sett colour (mid-pass B1)
const MORTAR = '#B6A897';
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
// faces within ±4 % of #CABDA9 in value (mid-pass B1): the course reads as one
// laid surface, not as separately lit stones
const toneSet = (base) => [1, 0.975, 1.025, 0.99, 1.01, 0.96, 1.04].map((k) => {
  const [r, g, b] = hex(base);
  return 'rgb(' + Math.round(Math.min(255, r * k)) + ',' + Math.round(Math.min(255, g * k)) + ',' + Math.round(Math.min(255, b * k)) + ')';
});
const SETT_SETS = {
  ottawa: { tones: toneSet(SETT), mortar: MORTAR },
  granite: { tones: toneSet('#B7B4AC'), mortar: '#9C988F' },   // Québec, grey granite
  swiss: { tones: toneSet('#BDBCB6'), mortar: '#A19F99' },     // Interlaken, Lucerne
};
let SETT_TONES = SETT_SETS.ottawa.tones, settSet = 'ottawa';
function cobbleBase(ctx, t) {
  const v = cobbleStyle(t);
  if (v !== 'ottawa' && v !== 'granite' && v !== 'swiss') return PAVERS[v](ctx, t);
  settSet = v; SETT_TONES = SETT_SETS[v].tones;
  ctx.save(); clipTile(ctx);
  ctx.fillStyle = SETT_SETS[v].mortar;
  ctx.fillRect(0, 0, T64, T64);
  const r0 = Math.floor(t.wy / COURSE), r1 = Math.floor((t.wy + 63) / COURSE);
  for (let r = r0; r <= r1; r++) {
    const y = r * COURSE - t.wy;
    settEdges(r, t.wx, t.wx + 64, edges);
    for (let i = 0; i < edges.length - 1; i++) {
      const xa = edges[i] - t.wx, xb = edges[i + 1] - t.wx;
      if (xb < -2 || xa > 66) continue;
      const v = tileHash(r, edges[i], 503), w = xb - xa - 1.5;
      const tone = Math.floor(v * SETT_TONES.length), wq = Math.round(w);
      // wear on one stone in eight
      putStamp(ctx, settStamp(wq, tone, tileHash(r, edges[i], 504) < 0.125), xa + 0.75, y + 0.75);
    }
  }
  washes(ctx, t, 256, 1200, [[hex('#FFF8E8'), 0.07], [hex('#6A5C58'), 0.06], [hex('#B8A992'), 0.05]], 1.4, 3.2);
  ctx.restore();
}
/**
 * One sett, low relief (mid-pass B1): a flat face, 2 A corners, a whisper of
 * shade on the lower (7 %) and right (4 %) returns, no lit spot. The seam
 * between setts carries the course; the face carries almost nothing.
 */
function settStamp(w, tone, worn) {
  const h = COURSE - 1.5;
  return stamp('sett2_' + settSet + w + '_' + tone + (worn ? 'w' : ''), w, h, 0, 0, (c) => {
    c.fillStyle = SETT_TONES[tone];
    rr(c, 0, 0, w, h, 2); c.fill();
    c.save(); rr(c, 0, 0, w, h, 2); c.clip();
    let g = c.createLinearGradient(0, h * 0.5, 0, h);
    g.addColorStop(0, 'rgba(96,79,73,0)'); g.addColorStop(1, 'rgba(96,79,73,0.07)');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    g = c.createLinearGradient(w - 6, 0, w, 0);
    g.addColorStop(0, 'rgba(96,79,73,0)'); g.addColorStop(1, 'rgba(96,79,73,0.04)');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    if (worn) {
      // a smoothed, slightly darker dip where feet have polished the stone
      c.fillStyle = 'rgba(110,96,90,0.07)';
      c.beginPath(); c.ellipse(w * 0.55, h * 0.55, w * 0.3, h * 0.28, 0.15, 0, TAU); c.fill();
    }
    c.restore();
  });
}
function rr(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath();
}
registerGround(G.COBBLE, { priority: 40, base: cobbleBase });

// ═══ SAND (§3: #F5DBA5, crescent ridges 54–114 long with a pale northern edge, shell chips in pairs; wet edge) ═══

const SAND = hex('#F5DBA5');
const LIP = hex('#C39573');
const isWaterG = (g) => g === G.WATER || g === G.DEEP || g === G.WATERFALL;
const nbW = new Uint8Array(25);
/** Wetness 0..1 of sand at a tile-local point (1 at and below the waterline, gone 1.5 tiles up the beach). */
export function sandWet(d) { return d <= 0 ? 1 : (1 - smooth(-4, 110, d)) * (0.55 + 0.45 * (1 - smooth(0, 14, d))); }
function sandBase(ctx, t) {
  ctx.save(); clipTile(ctx);
  ctx.fillStyle = '#F5DBA5';
  ctx.fillRect(0, 0, T64, T64);
  washes(ctx, t, 192, 1300, [[hex('#FFF0C8'), 0.28], [hex('#D9B47E'), 0.16], [hex('#E8C890'), 0.2]], 1.2, 3);
  // wind ripples: shallow crescents with a pale northern (upper) lip, on a
  // row lattice (one ridge per 112 × 40 A cell, about half the old count)
  // so neighbours in a row never overlap and rows cannot cross (mid-pass B2)
  const RX = 112, RY = 40, reach = 60;
  const ri0 = Math.floor((t.wx - reach - RX) / RX), ri1 = Math.floor((t.wx + T64 + reach) / RX);
  const rj0 = Math.floor((t.wy - 12 - RY) / RY), rj1 = Math.floor((t.wy + T64 + 12) / RY);
  for (let j = rj0; j <= rj1; j++) for (let i = ri0; i <= ri1; i++) {
    if (tileHash(i, j, 1314) > 0.82) continue;
    const x = i * RX + RX / 2 + (tileHash(i, j, 1310) - 0.5) * 24 - t.wx;
    const y = j * RY + RY / 2 + (tileHash(i, j, 1315) - 0.5) * 14 - t.wy;
    const len = 54 + 30 * tileHash(i, j, 1311), bow = 3 + 3 * tileHash(i, j, 1312), tilt = (tileHash(i, j, 1313) - 0.5) * 0.16;
    if (x + len / 2 < -2 || x - len / 2 > 66 || y < -10 || y > 74) continue;
    ctx.save(); ctx.translate(x, y); ctx.rotate(tilt);
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(176,132,86,0.13)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-len / 2, 1.4); ctx.quadraticCurveTo(0, -bow + 1.4, len / 2, 1.4); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,248,226,0.22)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(-len / 2 + 4, -0.6); ctx.quadraticCurveTo(0, -bow - 0.6, len / 2 - 4, -0.6); ctx.stroke();
    ctx.restore();
  }
  // shell chips in pairs, and a few grains of dark grit
  scatter(t, 34, 12, 1320, 4, (x, y, h, i, j) => {
    if (h > 0.34) return;
    const pink = tileHash(i, j, 1321) < 0.5;
    for (const [ox, oy] of [[0, 0], [3.5 + h * 3, 1.5]]) {
      pebble(ctx, x + ox, y + oy, 1.8, 1.2, '#FFFDF4', pink ? '#F2C9C0' : '#EFE6D8', pink ? '#C99088' : '#BFB2A0');
    }
  });
  // damp sand toward the water (mid-pass B3): the inner half of the 12 A
  // #C39573 wet lip (the water tile paints the outer half up to the contour),
  // then only a faint broad dampness, so an island has no dark frame
  const nb = nbCache(t, isWaterG, nbW);
  let any = false;
  for (let k = 0; k < 25; k++) if (nb[k]) { any = true; break; }
  const rained = t.region === 'pacific';
  // a small island measures its lip from its own contour (gate-1 09)
  const isle = t.world ? (t.fake ? isleNear(t) : isleAt(t.world, t.x, t.y)) : null;
  if (any || rained || isle) {
    paintField(ctx, t, (px, py, o) => {
      let d = any ? sdist(nb, px, py) : 999;   // A from the water squares (contour is 6 A beyond)
      if (isle) {
        const fi = isle.f(t.wx + px, t.wy + py);
        if (!t.fake || fi < 40) d = -fi - 6;
      }
      // the lip's width and darkness wander along the shore (8–14 A, .55–.85)
      const wv = vnoise(t.wx + px, t.wy + py, 26, 1331);
      const lip = (1 - smooth(-4, 4 + 8 * wv, d)) * (0.55 + 0.3 * vnoise(t.wx + px, t.wy + py, 44, 1332));
      // after rain the whole beach is damp: a low, uneven darkening
      const damp = (rained ? 0.16 : 0) + (1 - smooth(0, 90, d)) * 0.14;
      const v = vnoise(t.wx + px, t.wy + py, 110, 1330) * 0.5 + 0.75;
      const a = Math.max(lip, damp * v);
      o[0] = LIP[0]; o[1] = LIP[1]; o[2] = LIP[2]; o[3] = Math.max(0, Math.min(255, a * 255));
    });
  }
  ctx.restore();
}
registerGround(G.SAND, { priority: 8, base: sandBase });

// ═══ SMALL ISLANDS (gate-1 09: "make the sandbar asymmetric") ═══
// An all-sand island of at most 12 tiles gets one explicit world contour
// instead of the per-tile intrusion grammar: the squares grown by 6 A, then
// displaced up to ±10 A by world noise (±3 A on the landing side, the side
// that faces the nearest mainland), its far corner tapered over 36 A and the
// side next to the landing bowed 8 A. Water depth, the wet lip, the return,
// the shade line and the foam all sample this one contour (isle.f).
const ISLE_MAX = 12;
const isleStores = new WeakMap();
const IK = (x, y) => y * 8192 + x;
/** The small island the land tile (x, y) belongs to, or null. Cached per world. */
export function isleAt(world, x, y) {
  if (!world || !world.groundAt || !(world.w > 0)) return null;
  if (x < 0 || y < 0 || x >= world.w || y >= world.h) return null;
  let st = isleStores.get(world);
  if (!st) { st = new Map(); isleStores.set(world, st); }
  const k = IK(x, y), hit = st.get(k);
  if (hit !== undefined) return hit;
  if (isWaterG(world.groundAt(x, y))) { st.set(k, null); return null; }
  const comp = [[x, y]], seen = new Set([k]);
  let ok = true, allSand = true;
  for (let i = 0; i < comp.length && ok; i++) {
    const [cx, cy] = comp[i];
    if (world.groundAt(cx, cy) !== G.SAND) allSand = false;
    for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) {
      const X = cx + dx, Y = cy + dy;
      if (X < 0 || Y < 0 || X >= world.w || Y >= world.h) { ok = false; break; }
      const kk = IK(X, Y);
      if (seen.has(kk) || isWaterG(world.groundAt(X, Y))) continue;
      seen.add(kk); comp.push([X, Y]);
      if (comp.length > ISLE_MAX) { ok = false; break; }
    }
  }
  const isle = ok && allSand ? makeIsle(world, comp) : null;
  for (const kk of seen) st.set(kk, isle);
  return isle;
}
/** Any small island among the 3×3 tiles around t (t.world, tile coords). */
export function isleNear(t) {
  const w = t.world;
  if (!w || !w.groundAt) return null;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    const g = t.at(dx, dy);
    if (g !== G.SAND) continue;
    const i = isleAt(w, t.x + dx, t.y + dy);
    if (i) return i;
  }
  return null;
}

function makeIsle(world, tiles) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  const set = new Set();
  for (const [x, y] of tiles) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); set.add(IK(x, y)); }
  const L = x0 * T64, T = y0 * T64, R = (x1 + 1) * T64, B = (y1 + 1) * T64;
  // the landing: the side with the nearest other land (scan up to 8 tiles out)
  const reach = (dx, dy) => {
    for (let n = 1; n <= 8; n++) {
      for (const [x, y] of tiles) {
        const X = x + dx * n, Y = y + dy * n;
        if (set.has(IK(X, Y))) continue;
        if (X < 0 || Y < 0 || X >= world.w || Y >= world.h) continue;
        if (!isWaterG(world.groundAt(X, Y))) return n;
      }
    }
    return 99;
  };
  const dist = [reach(0, -1), reach(1, 0), reach(0, 1), reach(-1, 0)];
  let landing = 1;
  for (let k = 0; k < 4; k++) if (dist[k] < dist[landing]) landing = k;
  const bowSide = (landing + 1) % 4;
  // the tapered corner lies between the two sides away from the landing
  const sa = (landing + 2) % 4, sb = (landing + 3) % 4;
  const cornerOf = (a, b) => {
    const top = a === 0 || b === 0, left = a === 3 || b === 3;
    return [left ? L : R, top ? T : B];
  };
  const [tcx, tcy] = cornerOf(sa, sb);
  const corners = [[L, T], [R, T], [R, B], [L, B]].filter(([cx, cy]) => cx !== tcx || cy !== tcy);
  const out = (k, px, py) => (k === 0 ? T - py : k === 1 ? px - R : k === 2 ? py - B : L - px);
  const along = (k, px, py) => (k === 0 || k === 2 ? (px - L) / (R - L) : (py - T) / (B - T));
  const isle = { tiles, set, L, T, R, B, landing, polys: null, pts: null, seed: tileHash(x0, y0, 7400) };
  function sdSquares(px, py) {
    let dIn = 1e9;
    for (const [x, y] of tiles) {
      const ax = x * T64, ay = y * T64;
      const qx = px < ax ? ax - px : px > ax + T64 ? px - ax - T64 : 0;
      const qy = py < ay ? ay - py : py > ay + T64 ? py - ay - T64 : 0;
      const d = Math.sqrt(qx * qx + qy * qy);
      if (d < dIn) dIn = d;
    }
    if (dIn > 0) return dIn;
    // inside: distance to the nearest square outside the island
    const tx = Math.floor(px / T64), ty = Math.floor(py / T64);
    let m = 1e9;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      if (set.has(IK(tx + dx, ty + dy))) continue;
      const ax = (tx + dx) * T64, ay = (ty + dy) * T64;
      const qx = px < ax ? ax - px : px > ax + T64 ? px - ax - T64 : 0;
      const qy = py < ay ? ay - py : py > ay + T64 ? py - ay - T64 : 0;
      m = Math.min(m, Math.sqrt(qx * qx + qy * qy));
    }
    return -Math.min(m, 128);
  }
  function disp(px, py) {
    // value noise sits near its middle; stretch it so the contour really swings ±10 A
    const n = ((vnoise(px, py, 64, 7410) - 0.5) * 0.65 + (vnoise(px, py, 23, 7411) - 0.5) * 0.35) * 3.4;
    const wl = smooth(-30, -4, out(landing, px, py));
    const amp = 10 - 7 * wl;
    const u = Math.max(0, Math.min(1, along(bowSide, px, py)));
    const bow = 8 * Math.sin(Math.PI * u) * smooth(-18, -2, out(bowSide, px, py)) * (1 - wl);
    const dc = Math.hypot(px - tcx, py - tcy);
    const taper = dc < 36 ? -24 * Math.pow(1 - dc / 36, 1.3) : 0;
    // the other convex corners ease off a little, so no corner reads as a tile's
    let ease = 0;
    for (const [cx, cy] of corners) {
      const d = Math.hypot(px - cx, py - cy);
      if (d < 28) ease = Math.min(ease, -7 * Math.pow(1 - d / 28, 1.5));
    }
    // the noise stays within ±amp; the bow (8 A) is added on top, the noise halved under it
    const wb = smooth(-18, -2, out(bowSide, px, py));
    return Math.max(-amp, Math.min(amp, n * amp * (1 - 0.5 * wb))) + bow + taper + ease;
  }
  /** Signed distance (A, world) to the contour: positive in the water. */
  isle.f = (px, py) => sdSquares(px, py) - 6 - disp(px, py);
  buildContour(isle);
  return isle;
}

/** Marching squares (2 A) over the island's f, chained into closed polylines, resampled at 2 A. */
function buildContour(isle) {
  const S = 2, pad = 40;
  const gx0 = isle.L - pad, gy0 = isle.T - pad;
  const nx = Math.round((isle.R - isle.L + 2 * pad) / S) + 1, ny = Math.round((isle.B - isle.T + 2 * pad) / S) + 1;
  const v = new Float32Array(nx * ny);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) v[j * nx + i] = isle.f(gx0 + i * S, gy0 + j * S);
  const pt = new Map(), adj = new Map();
  const ep = (i, j, horiz) => {
    const key = (horiz ? 'h' : 'v') + i + ',' + j;
    if (!pt.has(key)) {
      const a = v[j * nx + i], b = horiz ? v[j * nx + i + 1] : v[(j + 1) * nx + i];
      const u = a / (a - b);
      pt.set(key, horiz ? [gx0 + (i + u) * S, gy0 + j * S] : [gx0 + i * S, gy0 + (j + u) * S]);
    }
    return key;
  };
  const link = (a, b) => { (adj.get(a) || adj.set(a, []).get(a)).push(b); (adj.get(b) || adj.set(b, []).get(b)).push(a); };
  for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const a = v[j * nx + i] < 0, b = v[j * nx + i + 1] < 0, c = v[(j + 1) * nx + i + 1] < 0, d = v[(j + 1) * nx + i] < 0;
    const e = [];
    if (a !== b) e.push(ep(i, j, true));
    if (b !== c) e.push(ep(i + 1, j, false));
    if (d !== c) e.push(ep(i, j + 1, true));
    if (a !== d) e.push(ep(i, j, false));
    if (e.length === 2) link(e[0], e[1]);
    else if (e.length === 4) { link(e[0], e[1]); link(e[2], e[3]); }
  }
  const used = new Set(), polys = [];
  for (const start of adj.keys()) {
    if (used.has(start)) continue;
    const poly = [];
    let cur = start, prev = null;
    while (cur && !used.has(cur)) {
      used.add(cur); poly.push(pt.get(cur));
      const nb = adj.get(cur);
      const nxt = nb.find((k) => k !== prev && !used.has(k));
      prev = cur; cur = nxt;
    }
    if (poly.length > 8) polys.push(poly);
  }
  // resample at 2 A, with arc length and outward normals (the gradient of f)
  isle.polys = polys;
  const pts = [];
  polys.forEach((poly, pi) => {
    let s = 0, acc = 0;
    for (let k = 0; k < poly.length; k++) {
      const [ax, ay] = poly[k], [bx, by] = poly[(k + 1) % poly.length];
      const seg = Math.hypot(bx - ax, by - ay);
      while (acc <= seg) {
        const u = seg ? acc / seg : 0, x = ax + (bx - ax) * u, y = ay + (by - ay) * u;
        const gxv = isle.f(x + 1, y) - isle.f(x - 1, y), gyv = isle.f(x, y + 1) - isle.f(x, y - 1), gl = Math.hypot(gxv, gyv) || 1;
        pts.push({ x, y, nx: gxv / gl, ny: gyv / gl, s: s + acc, poly: pi });
        acc += 2;
      }
      acc -= seg; s += seg;
    }
  });
  // foam runs (gate-1 09): unequal runs totalling 55 % of the contour
  for (const p of pts) p.run = vnoise(p.s, p.poly * 300 + isle.seed * 97, 22, 7420) * 0.72 + vnoise(p.s, p.poly * 300, 7, 7421) * 0.28;
  const sorted = pts.map((p) => p.run).sort((a, b) => a - b);
  isle.foamCut = sorted[Math.floor(sorted.length * 0.45)] ?? 1;
  // each foam bead belongs to one water tile (live foam slides per tile)
  for (const p of pts) {
    let k = 2, ox = Math.floor(p.x / T64), oy = Math.floor(p.y / T64);
    while (k < 48 && isle.set.has(IK(ox, oy))) { k += 4; ox = Math.floor((p.x + p.nx * k) / T64); oy = Math.floor((p.y + p.ny * k) / T64); }
    p.owner = IK(ox, oy);
  }
  isle.pts = pts;
}
/** Add the island's contour (tile-local, relative to t's origin) to the current path. */
export function islePath(ctx, isle, t) {
  for (const poly of isle.polys) {
    ctx.moveTo(poly[0][0] - t.wx, poly[0][1] - t.wy);
    for (let k = 1; k < poly.length; k++) ctx.lineTo(poly[k][0] - t.wx, poly[k][1] - t.wy);
    ctx.closePath();
  }
}

/**
 * A tile context in which small-island tiles read as water, so the ordinary
 * shore grammar (intrusions, beach lip, foam) ignores them; the island draws
 * its own contour.
 */
const mk = {
  x: 0, y: 0, g: 0, A: 64, seed: 0, wx: 0, wy: 0, fake: false, real: null, region: null, map: null, world: null,
  hash(s = 0) { return tileHash(mk.x, mk.y, s); },
  at(dx, dy) {
    const g = mk.real.at(dx, dy);
    return g === G.SAND && isleAt(mk.world, mk.x + dx, mk.y + dy) ? G.WATER : g;
  },
  obj(dx, dy) { return mk.real.obj(dx, dy); },
};
export function maskIsles(t) {
  if (!isWaterG(t.g) || !isleNear(t)) return t;
  mk.real = t; mk.x = t.x; mk.y = t.y; mk.g = t.g; mk.wx = t.wx; mk.wy = t.wy; mk.seed = t.seed; mk.fake = !!t.fake;
  mk.region = t.region; mk.map = t.map; mk.world = t.world;
  return mk;
}

// ═══ INTERIOR (§3 FLOOR, INWALL, RUG, DOORMAT; §4 Interiors) ═══

const isWall = (g) => g === G.INWALL;
const FLOOR_BOARD = 17;
const BOARD_TONES = ['#CB8B55', '#C78651', '#D0935C', '#C5824F', '#CF9059', '#C98A53'];
function floorBase(ctx, t) {
  ctx.save(); clipTile(ctx);
  ctx.fillStyle = '#B97A47';
  ctx.fillRect(0, 0, T64, T64);
  // continuous 17 A courses with staggered butt joints (world-seeded)
  const r0 = Math.floor(t.wy / FLOOR_BOARD), r1 = Math.floor((t.wy + 63) / FLOOR_BOARD);
  for (let r = r0; r <= r1; r++) {
    const y = r * FLOOR_BOARD - t.wy;
    const pitch = 150 + Math.floor(tileHash(r, 0, 1401) * 60), off = Math.floor(tileHash(r, 1, 1402) * pitch);
    let k = Math.floor((t.wx - off) / pitch) - 1;
    for (;; k++) {
      const xa = k * pitch + off - t.wx, xb = xa + pitch;
      if (xa > 64) break;
      if (xb < 0) continue;
      const v = tileHash(r, k, 1403);
      ctx.fillStyle = BOARD_TONES[Math.floor(v * BOARD_TONES.length)];
      ctx.fillRect(xa + 0.75, y + 0.75, pitch - 1.5, FLOOR_BOARD - 1.5);
      // across-grain light: a lit upper edge and a cool lower edge per board
      ctx.fillStyle = 'rgba(255,214,150,0.30)'; ctx.fillRect(xa + 0.75, y + 0.75, pitch - 1.5, 2);
      ctx.fillStyle = 'rgba(117,64,57,0.18)'; ctx.fillRect(xa + 0.75, y + FLOOR_BOARD - 3.5, pitch - 1.5, 2.75);
      // two tapered grain arcs per 64 A
      ctx.strokeStyle = 'rgba(132,76,46,0.22)'; ctx.lineWidth = 1.2; ctx.lineCap = 'round';
      for (let gx = 0; gx < 2; gx++) {
        const sx = xa + ((tileHash(r, k * 2 + gx, 1404) * pitch) | 0), sw = 26 + tileHash(r, k, 1405 + gx) * 22;
        const sy = y + 5 + tileHash(r, k * 2 + gx, 1406) * 7;
        ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo(sx + sw / 2, sy - 2.5, sx + sw, sy + 0.5); ctx.stroke();
      }
    }
  }
  washes(ctx, t, 160, 1410, [[hex('#FFD9A0'), 0.10], [hex('#8A5032'), 0.08]], 1, 2.2);
  // the wall's foot: 6 A of floor shadow beneath a rear wall, deeper in its corners
  if (!t.fake) {
    if (isWall(t.at(0, -1))) {
      const g = ctx.createLinearGradient(0, 0, 0, 10);
      g.addColorStop(0, 'rgba(58,32,40,0.42)'); g.addColorStop(0.6, 'rgba(58,32,40,0.12)'); g.addColorStop(1, 'rgba(58,32,40,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, T64, 10);
    }
    for (const side of [-1, 1]) if (isWall(t.at(side, 0))) {
      const x0 = side < 0 ? 0 : 64;
      const g = ctx.createLinearGradient(x0, 0, x0 - side * 10, 0);
      g.addColorStop(0, 'rgba(58,32,40,0.34)'); g.addColorStop(1, 'rgba(58,32,40,0)');
      ctx.fillStyle = g; ctx.fillRect(side < 0 ? 0 : 54, 0, 10, T64);
    }
  }
  ctx.restore();
}
registerGround(G.FLOOR, { priority: 45, base: floorBase });

// INWALL: the rear wall shows its plaster face, 8 A baseboard and a top cap;
// side and near walls are cut away above the skirting (§4: "Cut away the near
// wall above the skirting"), leaving the cut top and the room matte beyond.
const PLASTER = '#F2DBB3', CAP = '#6E4B45', CAP_LIT = '#9A6B5A', MATTE = '#10263C';
function wallBase(ctx, t) {
  ctx.save(); clipTile(ctx);
  const below = t.at(0, 1), above = t.at(0, -1), left = t.at(-1, 0), right = t.at(1, 0);
  const open = (g) => !isWall(g) && g !== undefined;
  ctx.fillStyle = MATTE; ctx.fillRect(0, 0, T64, T64);
  // rear wall: the face rises from a floor below it, up to two tiles
  const faceBelow = open(below), faceTwo = isWall(below) && open(t.at(0, 2));
  if (faceBelow || faceTwo) {
    const g = ctx.createLinearGradient(0, faceTwo ? 0 : -64, 0, faceTwo ? 128 : 64);
    g.addColorStop(0, '#EAD0A6'); g.addColorStop(0.54, PLASTER); g.addColorStop(1, '#E6C79B');
    ctx.fillStyle = g; ctx.fillRect(0, 0, T64, T64);
    // a soft, broad plaster wash (hand-trowelled, never a pattern)
    washes(ctx, t, 140, 1450, [[hex('#FFF1D2'), 0.25], [hex('#D9B68A'), 0.16]], 0.8, 1.8);
    if (faceTwo) {
      // the top cap of the wall (seen from above), with a lit front lip
      ctx.fillStyle = CAP; ctx.fillRect(0, 0, T64, 10);
      ctx.fillStyle = CAP_LIT; ctx.fillRect(0, 7, T64, 3);
      const g2 = ctx.createLinearGradient(0, 10, 0, 20);
      g2.addColorStop(0, 'rgba(36,32,62,0.28)'); g2.addColorStop(1, 'rgba(36,32,62,0)');
      ctx.fillStyle = g2; ctx.fillRect(0, 10, T64, 10);
    }
    if (faceBelow) {
      // baseboard 8 A with a lit top edge, plus its recessed seam
      ctx.fillStyle = '#E9D3B0'; ctx.fillRect(0, 56, T64, 8);
      ctx.fillStyle = '#FFF4DC'; ctx.fillRect(0, 56, T64, 1.6);
      ctx.fillStyle = 'rgba(110,70,64,0.35)'; ctx.fillRect(0, 62.5, T64, 1.5);
      ctx.fillStyle = 'rgba(110,70,64,0.18)'; ctx.fillRect(0, 54.5, T64, 1.5);
    }
    // 10 A inside-corner shade where a side wall meets the rear wall
    for (const side of [-1, 1]) {
      const s = side < 0 ? left : right;
      if (!isWall(s)) continue;
      const sideBelow = t.at(side, faceBelow ? 1 : 2);
      if (isWall(sideBelow)) {
        const x0 = side < 0 ? 0 : 64;
        const g3 = ctx.createLinearGradient(x0, 0, x0 - side * 12, 0);
        g3.addColorStop(0, 'rgba(36,32,62,0.30)'); g3.addColorStop(1, 'rgba(36,32,62,0)');
        ctx.fillStyle = g3; ctx.fillRect(side < 0 ? 0 : 52, 0, 12, T64);
      }
    }
  } else {
    // a cut wall: its top (cap colour) along any edge that faces the room
    const capW = 14;
    if (open(right) || open(left)) {
      const x = open(right) ? 64 - capW : 0;
      ctx.fillStyle = CAP; ctx.fillRect(x, 0, capW, T64);
      ctx.fillStyle = CAP_LIT; ctx.fillRect(open(right) ? 64 - 3 : 0, 0, 3, T64);
    }
    if (open(above)) {
      // the near wall, cut to the skirting: cap, then the skirting's face
      ctx.fillStyle = CAP; ctx.fillRect(0, 0, T64, capW);
      ctx.fillStyle = CAP_LIT; ctx.fillRect(0, 0, T64, 3);
      ctx.fillStyle = '#E9D3B0'; ctx.fillRect(0, capW, T64, 8);
      ctx.fillStyle = 'rgba(110,70,64,0.35)'; ctx.fillRect(0, capW + 6.5, T64, 1.5);
    }
    // outer corner pieces of the cap (diagonal floor)
    for (const [dx, dy, x, y] of [[1, -1, 64 - capW, 0], [-1, -1, 0, 0]]) {
      if (open(t.at(dx, dy)) && !open(t.at(dx, 0)) && !open(t.at(0, dy))) { ctx.fillStyle = CAP; ctx.fillRect(x, y, capW, capW); }
    }
  }
  ctx.restore();
}
registerGround(G.INWALL, { priority: 60, base: wallBase });

// RUG (§3: #B83841 woven, #FFC978 double selvedge inset 5/9, corner lozenges)
const RUG = '#B83841';
function rugBase(ctx, t) {
  floorBase(ctx, t);
  ctx.save(); clipTile(ctx);
  const isR = (g) => g === G.RUG;
  const L = isR(t.at(-1, 0)) ? -2 : 3, R = isR(t.at(1, 0)) ? 66 : 61, U = isR(t.at(0, -1)) ? -2 : 3, D = isR(t.at(0, 1)) ? 66 : 61;
  // a thin soft contact on the boards where the rug's edge lies
  ctx.fillStyle = 'rgba(58,32,40,0.22)';
  ctx.fillRect(L + 1, U + 1.5, R - L, D - U);
  ctx.fillStyle = RUG; ctx.fillRect(L, U, R - L, D - U);
  // woven texture: fine diagonal twill, warp lighter, weft darker
  ctx.save(); ctx.beginPath(); ctx.rect(L, U, R - L, D - U); ctx.clip();
  ctx.lineWidth = 1.1;
  for (let k = -64; k < 128; k += 4) {
    const wk = (t.wx + t.wy + k) % 8 === 0;
    ctx.strokeStyle = wk ? 'rgba(255,170,150,0.12)' : 'rgba(110,20,40,0.12)';
    ctx.beginPath(); ctx.moveTo(k, 0); ctx.lineTo(k + 64, 64); ctx.stroke();
  }
  washes(ctx, t, 128, 1500, [[hex('#E35A5A'), 0.2], [hex('#7E1F33'), 0.18]], 0.8, 1.6);
  // double selvedge inset 5 and 9 from the rug's outer edge, on exposed sides
  ctx.fillStyle = '#FFC978';
  const band = (a, b, c, d) => ctx.fillRect(a, b, c, d);
  for (const ins of [5, 9]) {
    const w = ins === 5 ? 2.2 : 1.5;
    if (L > 0) band(L + ins, U > 0 ? U + ins : -2, w, (D < 64 ? D - ins : 66) - (U > 0 ? U + ins : -2));
    if (R < 64) band(R - ins - w, U > 0 ? U + ins : -2, w, (D < 64 ? D - ins : 66) - (U > 0 ? U + ins : -2));
    if (U > 0) band(L > 0 ? L + ins : -2, U + ins, (R < 64 ? R - ins : 66) - (L > 0 ? L + ins : -2), w);
    if (D < 64) band(L > 0 ? L + ins : -2, D - ins - w, (R < 64 ? R - ins : 66) - (L > 0 ? L + ins : -2), w);
  }
  // corner lozenges where two exposed sides meet
  for (const [cx, cy, ok] of [[L + 18, U + 18, L > 0 && U > 0], [R - 18, U + 18, R < 64 && U > 0], [L + 18, D - 18, L > 0 && D < 64], [R - 18, D - 18, R < 64 && D < 64]]) {
    if (!ok) continue;
    ctx.fillStyle = '#FFC978';
    ctx.beginPath(); ctx.moveTo(cx, cy - 6); ctx.lineTo(cx + 5, cy); ctx.lineTo(cx, cy + 6); ctx.lineTo(cx - 5, cy); ctx.closePath(); ctx.fill();
    ctx.fillStyle = RUG;
    ctx.beginPath(); ctx.moveTo(cx, cy - 2.6); ctx.lineTo(cx + 2.2, cy); ctx.lineTo(cx, cy + 2.6); ctx.lineTo(cx - 2.2, cy); ctx.closePath(); ctx.fill();
  }
  // a broad soft crown: the rug lies over the boards, not flat paint
  const g = ctx.createLinearGradient(L, U, R, D);
  g.addColorStop(0, 'rgba(255,214,170,0.08)'); g.addColorStop(1, 'rgba(70,10,30,0.08)');
  ctx.fillStyle = g; ctx.fillRect(L, U, R - L, D - U);
  ctx.restore();
  ctx.restore();
}
registerGround(G.RUG, { priority: 50, base: rugBase });

// DOORMAT (§3: exit mat #309188 with a cream outward chevron)
function matBase(ctx, t) {
  floorBase(ctx, t);
  ctx.save(); clipTile(ctx);
  const isM = (g) => g === G.DOORMAT;
  const L = isM(t.at(-1, 0)) ? -2 : 6, R = isM(t.at(1, 0)) ? 66 : 58;
  const U = 10, D = 60;
  ctx.fillStyle = 'rgba(30,40,50,0.25)'; ctx.fillRect(L + 1, U + 2, R - L, D - U);
  ctx.fillStyle = '#309188'; ctx.fillRect(L, U, R - L, D - U);
  // coir texture: short vertical fibres
  for (let k = 0; k < 22; k++) {
    const x = L + 2 + tileHash(t.x * 31 + k, t.y, 1601) * (R - L - 4), y = U + 3 + tileHash(t.x, t.y * 17 + k, 1602) * (D - U - 8);
    ctx.fillStyle = k & 1 ? 'rgba(160,240,220,0.18)' : 'rgba(10,60,60,0.2)';
    ctx.fillRect(x, y, 1.2, 4);
  }
  ctx.fillStyle = 'rgba(16,70,70,0.5)';
  if (L > 0) ctx.fillRect(L, U, 2.5, D - U);
  if (R < 64) ctx.fillRect(R - 2.5, U, 2.5, D - U);
  ctx.fillRect(L, D - 2.5, R - L, 2.5);
  ctx.fillStyle = 'rgba(180,250,230,0.35)'; ctx.fillRect(L, U, R - L, 2);
  // the outward chevron: centred on the mat as a whole, pointing to the door below
  const left = isM(t.at(-1, 0)), right = isM(t.at(1, 0));
  const cx = left && !right ? 0 : right && !left ? 64 : 32;
  ctx.fillStyle = '#FFF1D2';
  ctx.beginPath();
  ctx.moveTo(cx - 12, 24); ctx.lineTo(cx, 38); ctx.lineTo(cx + 12, 24); ctx.lineTo(cx + 12, 31); ctx.lineTo(cx, 45); ctx.lineTo(cx - 12, 31);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}
registerGround(G.DOORMAT, { priority: 50, base: matBase });

// ═══ EDGE GRAMMAR (§3: "For each material boundary read all eight neighbours…") ═══

/** Paint order (ascending): water, land, paths, cliffs, constructed paving, deck. */
export const PRIO = {
  [G.DEEP]: 0, [G.WATER]: 0, [G.POOL]: 4,
  [G.SEABED]: 6,
  [G.SAND]: 8, [G.DESERT]: 9,
  [G.DRY]: 9.5,
  [G.GRASS]: 10, [G.FLOWERS]: 10, [G.TALL]: 10, [G.TULIPS]: 10,
  [G.GRASS_DARK]: 11,
  [G.SNOW]: 12, [G.CAVE]: 12,
  [G.GRAVEL]: 18,
  [G.PATH]: 20,
  [G.COBBLE]: 40, [G.PLAZA]: 40,
};
const FAMILY = { [G.FLOWERS]: G.GRASS, [G.TALL]: G.GRASS, [G.TULIPS]: G.GRASS, [G.DEEP]: G.WATER };
export const fam = (g) => (g in FAMILY ? FAMILY[g] : g);
const GRASSY = (g) => g === G.GRASS || g === G.FLOWERS || g === G.TALL || g === G.GRASS_DARK;

/**
 * How each material spills over lower ground. L = growth beyond its squares,
 * wob = max natural displacement, r = convex corner radius (13 A by the spec),
 * f = concave fillet (9 A), lip = the edge treatment.
 */
export const STYLE = {
  [G.PATH]: { L: 7, wob: 4, r: 13, f: 9, lip: 'shoulder' },
  [G.COBBLE]: { L: 3, wob: 0, r: 5, f: 3, lip: 'kerb' },
  [G.GRASS]: { L: 6, wob: 4, r: 13, f: 9, lip: 'fringe' },
  [G.GRASS_DARK]: { L: 6, wob: 4, r: 13, f: 9, lip: 'fringe' },
  [G.SAND]: { L: 6, wob: 4, r: 13, f: 9, lip: 'shore' },
  [G.DESERT]: { L: 7, wob: 4, r: 13, f: 9, lip: 'soft' },
  [G.DRY]: { L: 6, wob: 4, r: 13, f: 9, lip: 'fringe' },
  [G.SNOW]: { L: 7, wob: 4, r: 13, f: 9, lip: 'snow' },
  [G.GRAVEL]: { L: 5, wob: 3, r: 11, f: 8, lip: 'soft' },
  [G.PLAZA]: { L: 3, wob: 0, r: 5, f: 3, lip: 'kerb' },
};

const SIDES = [[0, -1], [1, 0], [0, 1], [-1, 0]];        // top, right, bottom, left (canonical rotation k)
const DIAGS = [[-1, -1], [1, -1], [1, 1], [-1, 1]];      // top-left, top-right, bottom-right, bottom-left
/** Rotate an integer offset by k quarter turns (screen-clockwise). */
const rotOff = (k, x, y) => (k === 0 ? [x, y] : k === 1 ? [-y, x] : k === 2 ? [-x, -y] : [y, -x]);
/** World key of the boundary between this tile and its side neighbour k. */
function sideSeed(t, k) {
  return k === 0 ? [t.x, t.y, 0] : k === 1 ? [t.x + 1, t.y, 1] : k === 2 ? [t.x, t.y + 1, 0] : [t.x, t.y, 1];
}
/** Displacement along a natural edge: zero at both ends, peaks near 1/3 and 2/3. */
export function wobble(t, k, wob, u) {
  if (!wob) return 0;
  const [a, b, o] = sideSeed(t, k);
  const h1 = tileHash(a, b, 7010 + o) * 2 - 1, h2 = tileHash(a, b, 7020 + o) * 2 - 1;
  return (h1 * 0.6 * Math.sin(Math.PI * u) + h2 * 0.45 * Math.sin(TAU * u)) * wob;
}

/**
 * Describe the intrusion of material `H` into tile t. Fills `geo` with the
 * side flags and, per side, the wobble span, so the path builder, foam and
 * fringe all read the same boundary.
 */
function geometry(t, H, st, geo) {
  const isH = (g) => fam(g) === fam(H);
  const cover = (g) => isH(g) || (PRIO[g] ?? -1) > PRIO[H];
  geo.any = false;
  for (let k = 0; k < 4; k++) { const [dx, dy] = SIDES[k]; geo.side[k] = isH(t.at(dx, dy)); geo.any = geo.any || geo.side[k]; }
  for (let k = 0; k < 4; k++) {
    const [dx, dy] = DIAGS[k];
    // a diagonal only adds a convex corner when neither adjoining side is H
    geo.diag[k] = isH(t.at(dx, dy)) && !geo.side[k] && !geo.side[(k + 3) % 4];
    geo.any = geo.any || geo.diag[k];
  }
  for (let k = 0; k < 4; k++) {
    if (!geo.side[k]) continue;
    // canonical frame: H above. Its lower-left / lower-right corners continue
    // (square) when the neighbour beside H is H or higher; else a convex arc.
    const [lx, ly] = rotOff(k, -1, -1), [rx, ry] = rotOff(k, 1, -1);
    const contL = cover(t.at(lx, ly)), contR = cover(t.at(rx, ry));
    const concL = geo.side[(k + 3) % 4], concR = geo.side[(k + 1) % 4];
    geo.rl[k] = contL || concL ? 0 : st.r; geo.rr[k] = contR || concR ? 0 : st.r;
    geo.a[k] = concL ? st.L + st.f : Math.max(0, -st.L + geo.rl[k]);
    geo.b[k] = concR ? 64 - st.L - st.f : Math.min(64, 64 + st.L - geo.rr[k]);
  }
  return geo;
}
const GEO = { any: false, side: [0, 0, 0, 0], diag: [0, 0, 0, 0], rl: [0, 0, 0, 0], rr: [0, 0, 0, 0], a: [0, 0, 0, 0], b: [0, 0, 0, 0] };

function rotate(ctx, k) {
  ctx.translate(32, 32); ctx.rotate(k * Math.PI / 2); ctx.translate(-32, -32);
}
/** Add the intrusion outline (grown by L, wobble scaled by ws) to the current path. */
function intrusionPath(ctx, t, st, geo, L, ws = 1) {
  ctx.beginPath();
  for (let k = 0; k < 4; k++) {
    if (!geo.side[k]) continue;
    ctx.save(); rotate(ctx, k);
    const rl = geo.rl[k] ? Math.max(1, geo.rl[k] - (st.L - L)) : 0, rr2 = geo.rr[k] ? Math.max(1, geo.rr[k] - (st.L - L)) : 0;
    const x0 = -L, x1 = 64 + L, y0 = -64 - L, y1 = L;
    ctx.moveTo(x0, y0); ctx.lineTo(x1, y0);
    // right edge down to the lower-right corner
    ctx.lineTo(x1, y1 - rr2);
    if (rr2) ctx.arc(x1 - rr2, y1 - rr2, rr2, 0, Math.PI / 2);
    // the facing (lower) edge, right to left, wobbling inside [a, b]
    const a = geo.a[k], b = geo.b[k];
    ctx.lineTo(Math.min(b, x1 - rr2), y1);
    if (st.wob && b - a > 8) {
      for (let s = 1; s < 12; s++) {
        const u = 1 - s / 12, x = a + (b - a) * u;
        ctx.lineTo(x, y1 + wobble(t, k, st.wob * ws, u));
      }
    }
    ctx.lineTo(Math.max(a, x0 + rl), y1);
    ctx.lineTo(x0 + rl, y1);
    if (rl) ctx.arc(x0 + rl, y1 - rl, rl, Math.PI / 2, Math.PI);
    ctx.lineTo(x0, y0);
    ctx.closePath();
    ctx.restore();
  }
  for (let k = 0; k < 4; k++) {
    if (!geo.diag[k]) continue;
    ctx.save(); rotate(ctx, k);
    // canonical top-left diagonal: its square grown by L, lower-right corner rounded
    const r = Math.max(1, st.r - (st.L - L));
    const x1 = L, y1 = L;
    ctx.moveTo(-80, -80); ctx.lineTo(x1, -80); ctx.lineTo(x1, y1 - r);
    ctx.arc(x1 - r, y1 - r, r, 0, Math.PI / 2);
    ctx.lineTo(-80, y1); ctx.closePath();
    ctx.restore();
  }
  for (let k = 0; k < 4; k++) {
    // concave fillet in the canonical top-left corner when top and left are both H
    if (!(geo.side[k] && geo.side[(k + 3) % 4])) continue;
    ctx.save(); rotate(ctx, k);
    const f = st.f + (st.L - L);
    ctx.moveTo(L - 0.5, L - 0.5); ctx.lineTo(L + f, L - 0.5);
    ctx.arc(L + f, L + f, f + 0.5, -Math.PI / 2, Math.PI, true);
    ctx.closePath();
    ctx.restore();
  }
}

/** fn(x, y, s, k) at every `step` A along each facing boundary (tile-local, deterministic). */
function boundaryPoints(t, st, geo, step, inset, fn) {
  for (let k = 0; k < 4; k++) {
    if (!geo.side[k]) continue;
    const a = geo.a[k], b = geo.b[k];
    for (let s = a + step / 2; s < b; s += step) {
      const u = (s - a) / (b - a), off = st.L + wobble(t, k, st.wob, u) + inset;
      const cx = s - 32, cy = off - 32;
      const c = k === 0 ? [cx, cy] : k === 1 ? [-cy, cx] : k === 2 ? [-cx, -cy] : [cy, -cx];
      fn(c[0] + 32, c[1] + 32, s, k);
    }
  }
}

/** Open polylines along each facing boundary, offset by `inset` toward this tile. */
function boundaryLines(ctx, t, st, geo, inset = 0, only = -1) {
  ctx.beginPath();
  for (let k = 0; k < 4; k++) {
    if (!geo.side[k] || (only >= 0 && k !== only)) continue;
    ctx.save(); rotate(ctx, k);
    const a = geo.a[k], b = geo.b[k], y = st.L + inset;
    const xa = geo.rl[k] || geo.side[(k + 3) % 4] ? a : -4, xb = geo.rr[k] || geo.side[(k + 1) % 4] ? b : 68;
    ctx.moveTo(xa, y);
    for (let s = 0; s <= 12; s++) { const u = s / 12; ctx.lineTo(a + (b - a) * u, y + wobble(t, k, st.wob, u)); }
    ctx.lineTo(xb, y);
    ctx.restore();
  }
}

// A stand-in tile context: H's painter runs at this tile's position.
const fk = {
  x: 0, y: 0, g: 0, A: 64, seed: 0, wx: 0, wy: 0, fake: true, real: null, region: null, map: null, world: null,
  hash(s = 0) { return tileHash(fk.x, fk.y, s); },
  at(dx, dy) { return fk.real.at(dx, dy); },
  obj(dx, dy) { return fk.real.obj(dx, dy); },
};
function asMaterial(t, H) {
  fk.real = t; fk.x = t.x; fk.y = t.y; fk.g = H; fk.wx = t.wx; fk.wy = t.wy; fk.seed = t.seed;
  fk.region = t.region; fk.map = t.map; fk.world = t.world;
  return fk;
}
const groundBase = new Map();
function baseOf(H) { return groundBase.get(H) || (artGround(H) ? artGround(H).base : null); }
for (const [g, b] of [[G.GRASS, (c, t) => { c.save(); clipTile(c); grassField(c, t, G.GRASS); c.restore(); }],
  [G.GRASS_DARK, (c, t) => { c.save(); clipTile(c); grassField(c, t, G.GRASS_DARK); c.restore(); }],
  [G.PATH, pathBase], [G.COBBLE, cobbleBase], [G.SAND, sandBase]]) groundBase.set(g, b);
// later materials (DRY, SNOW, DESERT, GRAVEL, PLAZA …) resolve through the registry

/** Call fn(x, y) at points along each facing boundary (tile-local, upright), spacing in A. */
function alongBoundary(t, st, geo, spacing, salt, inset, fn) {
  for (let k = 0; k < 4; k++) {
    if (!geo.side[k]) continue;
    const a = geo.a[k], b = geo.b[k];
    const [sx, sy, so] = sideSeed(t, k);
    let s = a + tileHash(sx, sy, salt + so) * spacing;
    let n = 0;
    while (s < b && n < 12) {
      const u = (s - a) / (b - a);
      const off = st.L + wobble(t, k, st.wob, u) + inset;
      // canonical point (s, off) → tile-local after rotating by k about the centre
      const cx = s - 32, cy = off - 32;
      const c = k === 0 ? [cx, cy] : k === 1 ? [-cy, cx] : k === 2 ? [-cx, -cy] : [cy, -cx];
      fn(c[0] + 32, c[1] + 32, tileHash(sx * 7 + n, sy, salt + 5), k);
      s += spacing * (0.6 + 0.8 * tileHash(sx + n, sy * 3, salt + 9));
      n++;
    }
  }
}

/** Paint every higher material's intrusion into t, lowest first. */
function blendInto(ctx, t) {
  t = maskIsles(t);
  const p = PRIO[t.g];
  if (p === undefined) return;
  // the distinct higher materials around, ascending by priority
  let hs = 0, h1 = -1, h2 = -1, h3 = -1;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    if (!dx && !dy) continue;
    const g = fam(t.at(dx, dy));
    if (!(g in STYLE) || !((PRIO[g] ?? -1) > p) || g === fam(t.g)) continue;
    if (g === h1 || g === h2 || g === h3) continue;
    if (hs === 0) h1 = g; else if (hs === 1) h2 = g; else h3 = g;
    hs++;
  }
  if (!hs) return;
  const list = [h1, h2, h3].slice(0, hs).sort((a, b) => PRIO[a] - PRIO[b]);
  for (const H of list) {
    const st = STYLE[H];
    const geo = geometry(t, H, st, GEO);
    if (!geo.any) continue;
    const paint = baseOf(H), ft = asMaterial(t, H);
    ctx.save();
    clipTile(ctx);
    if (st.lip === 'kerb' && isWaterG(t.g)) {
      // a quay (§3): coping, a 6 A vertical masonry face where we look at it (water
      // below the paving), 10 A of dark water occlusion, no scallops
      intrusionPath(ctx, t, st, geo, st.L + 12); ctx.fillStyle = 'rgba(8,26,46,0.22)'; ctx.fill();
      intrusionPath(ctx, t, st, geo, st.L + 6); ctx.fillStyle = 'rgba(8,26,46,0.20)'; ctx.fill();
      const brick = rk(t) === 'benelux';
      if (geo.side[0]) {
        // the face, seen from the south: courses of brick (Amsterdam) or dressed stone
        ctx.save(); ctx.beginPath(); ctx.rect(-2, st.L - 1, 68, 7); ctx.clip();
        ctx.fillStyle = brick ? '#7E3B30' : '#8E8A84'; ctx.fillRect(-2, st.L - 1, 68, 7);
        ctx.fillStyle = brick ? 'rgba(40,16,16,0.45)' : 'rgba(40,40,50,0.35)';
        ctx.fillRect(-2, st.L + 2, 68, 0.9);
        for (let q = Math.floor(t.wx / 10) - 1; q * 10 < t.wx + 70; q++) {
          const x = q * 10 - t.wx;
          ctx.fillRect(x, st.L - 1, 0.9, 3); ctx.fillRect(x + 5, st.L + 2.9, 0.9, 3);
        }
        ctx.fillStyle = 'rgba(10,30,40,0.35)'; ctx.fillRect(-2, st.L + 4, 68, 2);
        ctx.restore();
      }
      intrusionPath(ctx, t, st, geo, st.L); ctx.clip();
      ctx.fillStyle = brick ? '#B9B2A4' : '#E3D8C6'; ctx.fillRect(0, 0, 64, 64);
      intrusionPath(ctx, t, st, geo, st.L - 1.4); ctx.fillStyle = brick ? '#D2CBBD' : '#F6EEE0'; ctx.fill();
    } else if (st.lip === 'kerb') {
      // occlusion at the kerb's foot on the lower ground, then kerb, seam, setts
      intrusionPath(ctx, t, st, geo, st.L + 3); ctx.fillStyle = 'rgba(20,36,60,0.16)'; ctx.fill();
      intrusionPath(ctx, t, st, geo, st.L); ctx.clip();
      ctx.fillStyle = '#E3D8C6'; ctx.fillRect(0, 0, 64, 64);
      intrusionPath(ctx, t, st, geo, st.L - 1.4); ctx.fillStyle = '#F6EEE0'; ctx.fill();
      intrusionPath(ctx, t, st, geo, st.L - 4); ctx.clip();
      ctx.fillStyle = MORTAR; ctx.fillRect(0, 0, 64, 64);
      intrusionPath(ctx, t, st, geo, st.L - 5.5); ctx.clip();
      paint(ctx, ft);
    } else {
      if (isWaterG(t.g) && (GRASSY(H) || H === G.DRY || H === G.SNOW || H === G.DESERT || H === G.GRAVEL)) {
        // a river bank: occlusion on the water, then a narrow lip of earth
        boundaryLines(ctx, t, st, geo, 3); ctx.lineWidth = 9; ctx.strokeStyle = 'rgba(10,40,64,0.22)'; ctx.stroke();
        boundaryLines(ctx, t, st, geo, 1); ctx.lineWidth = 4; ctx.strokeStyle = '#7A6446'; ctx.stroke();
      }
      intrusionPath(ctx, t, st, geo, st.L); ctx.clip();
      paint(ctx, ft);
      if (st.lip === 'shoulder') {
        // a 5 A soft shoulder of darker, looser earth, graded in two steps
        ctx.fillStyle = 'rgba(160,112,66,0.16)'; ctx.fillRect(0, 0, 64, 64);
        intrusionPath(ctx, t, st, geo, st.L - 2.5); ctx.clip();
        ctx.fillStyle = 'rgba(160,112,66,0.13)'; ctx.fillRect(0, 0, 64, 64);
        intrusionPath(ctx, t, st, geo, st.L - 5); ctx.clip();
        paint(ctx, ft);
      } else if (st.lip === 'snow') {
        // the scalloped overhang: a cool shadow under a soft, slightly raised lip
        ctx.fillStyle = 'rgba(120,150,190,0.22)'; ctx.fillRect(0, 0, 64, 64);
        intrusionPath(ctx, t, st, geo, st.L - 2.5); ctx.clip();
        paint(ctx, ft);
        ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(0, 0, 64, 64);
        intrusionPath(ctx, t, st, geo, st.L - 4); ctx.clip();
        paint(ctx, ft);
      } else if (st.lip === 'fringe') {
        // grass over sand: a darker rooted margin where the turf thins out
        ctx.fillStyle = 'rgba(60,90,50,0.10)'; ctx.fillRect(0, 0, 64, 64);
        intrusionPath(ctx, t, st, geo, st.L - 3); ctx.clip();
        paint(ctx, ft);
      }
    }
    ctx.restore();
    // details along the boundary
    if (st.lip === 'shoulder') {
      ctx.save(); clipTile(ctx);
      alongBoundary(t, st, geo, 9, 7100, -2.5, (x, y, h) => { if (h < 0.55) pebble(ctx, x, y, 1.3 + h * 2, 1 + h * 1.4, '#FBEBC6', '#C9A576', '#8F6E50'); });
      ctx.restore();
    }
    if (GRASSY(t.g) && (st.lip === 'shoulder' || st.lip === 'kerb')) {
      // the lower field's underlap: grass blades leaning over the edge
      ctx.save(); clipTile(ctx);
      const pal = t.g === G.GRASS_DARK ? LEAF_DARK : LEAF;
      alongBoundary(t, st, geo, st.lip === 'kerb' ? 15 : 10, 7200, 2.5, (x, y, h, k) => {
        if (h < 0.3) return;
        tuft(ctx, x, y, 0.2 + 0.12 * h, pal, h > 0.65);
      });
      ctx.restore();
    }
    if (st.lip === 'fringe') {
      ctx.save(); clipTile(ctx);
      const pal = H === G.GRASS_DARK ? LEAF_DARK : H === G.DRY ? DRY_LEAF : LEAF;
      alongBoundary(t, st, geo, 8, 7300, -1.5, (x, y, h) => { if (h > 0.25) tuft(ctx, x, y, 0.2 + 0.14 * h, pal, h > 0.6); });
      ctx.restore();
    }
  }
}

registerEdge('blend', {
  priority: 1,
  applies(t) {
    const p = PRIO[t.g];
    if (p === undefined) return false;
    const f = fam(t.g);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const g = t.at(dx, dy);
      if ((PRIO[g] ?? -1) > p && fam(g) !== f && fam(g) in STYLE) return true;
    }
    return false;
  },
  draw: blendInto,
});

/** For shores.js: the sand intrusion geometry of a water tile, and the boundary walker. */
export function shoreGeometry(t, H = G.SAND) { return geometry(t, H, STYLE[H], GEO); }
export function shoreWalk(t, H, geo, spacing, salt, inset, fn) { alongBoundary(t, STYLE[H], geo, spacing, salt, inset, fn); }
export function shorePath(ctx, t, H, geo, grow) { intrusionPath(ctx, t, STYLE[H], geo, STYLE[H].L + grow); }
export function shoreLines(ctx, t, H, geo, inset, only = -1) { boundaryLines(ctx, t, STYLE[H], geo, inset, only); }
export function shorePoints(t, H, geo, step, inset, fn) { boundaryPoints(t, STYLE[H], geo, step, inset, fn); }
export { sideSeed, SIDES, asMaterial, baseOf };

// ═══════════════════════════════════════════════════════════════════════
// PRODUCTION · every remaining ground code (§3 table, §5 regional identity)
// ═══════════════════════════════════════════════════════════════════════

const REGION_ALIAS = { europe: 'benelux' };
/** Region key for palettes (the Amsterdam dream reports 'europe'). */
export function rk(t) { const r = t.region || ''; return REGION_ALIAS[r] || r; }
/** Town id at the tile (overworld only), for sub-regional identity (Paris vs the Riviera). */
function townOf(t) {
  const w = t.world;
  if (!w || !w.townAt || t.map !== 'world') return null;
  const r = w.townAt(t.x, t.y);
  return r ? r.id : null;
}
const mixHex = (a, b, u) => {
  const A = hex(a), B = hex(b);
  return 'rgb(' + Math.round(A[0] + (B[0] - A[0]) * u) + ',' + Math.round(A[1] + (B[1] - A[1]) * u) + ',' + Math.round(A[2] + (B[2] - A[2]) * u) + ')';
};
/** A closed irregular polygon (n corners) around (x, y), radius r ± jitter, seeded. */
function blob(ctx, x, y, r, n, i, j, salt, sy = 1, jit = 0.28) {
  ctx.beginPath();
  for (let k = 0; k < n; k++) {
    const a = (k / n) * TAU + tileHash(i, j, salt) * 1.3;
    const rr = r * (1 - jit + 2 * jit * tileHash(i * 7 + k, j, salt + 1));
    const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr * sy;
    k ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
  }
  ctx.closePath();
}

// ═══ ELEVATION: MOUNTAIN, PEAK, CLIFF, REDROCK, WALL, LADDER (§3: top shelf 14,
//     cap bevel 4, face 40, foot debris 6 on each exposed south drop; narrow side
//     faces 8; strata combined across tiles; higher tiers cast over lower ones) ═══

// PEAK sits on the same shelf as MOUNTAIN: height reads through its snow, not a second riser
const ELEV = { [G.MOUNTAIN]: 1, [G.CLIFF]: 1, [G.REDROCK]: 1, [G.WALL]: 1, [G.LADDER]: 1, [G.PEAK]: 1 };
export const elev = (g) => ELEV[g] || 0;

/**
 * Rock palettes by code, region and map. top/face: [lit, mid, dark];
 * seam: crack colour; dust: debris colour; accent: what grows or lies on top.
 */
function rockPal(t, g) {
  const r = rk(t), m = t.map;
  if (g === G.CLIFF) return { top: ['#E6C9A2', '#C9A37F', '#9A7660'], face: ['#CDA684', '#B08668', '#73594F'], seam: '#5E4640', dust: '#C9A37F', accent: r === 'alps' ? 'scrub' : 'grass', kind: 'cliff' };
  if (g === G.REDROCK) return { top: ['#E58D68', '#C46244', '#8F4840'], face: ['#D9734F', '#B9583F', '#723E42'], seam: '#5C2F35', dust: '#B9583F', accent: 'moss', kind: 'red' };
  if (g === G.WALL) {
    if (r === 'maritimes') return { top: ['#E2DED4', '#CFC9BC', '#A7A091'], face: ['#C3BCAE', '#A9A294', '#6E6A66'], seam: '#5D5A5C', dust: '#A9A294', accent: null, kind: 'rampart' };
    return { top: ['#FBEBD2', '#F3DDBE', '#D6B793'], face: ['#E3A673', '#D29363', '#A0644A'], seam: '#8A5442', dust: '#D29363', accent: null, kind: 'medina' };
  }
  // MOUNTAIN / PEAK / LADDER faces: the region's stone
  if (m === 'hercules') return { top: ['#8C8794', '#6B6874', '#45434F'], face: ['#7A7682', '#5C5966', '#363542'], seam: '#25242F', dust: '#6B6874', accent: null, kind: 'cave' };
  if (r === 'rockies') return { top: ['#B3BEC6', '#8C99A4', '#5E6A7C'], face: ['#93A0AD', '#6F7D8F', '#465368'], seam: '#38435A', dust: '#8C99A4', accent: 'snow', kind: 'slate' };
  if (r === 'alps') return { top: ['#D3D0C8', '#ABAAA4', '#787A80'], face: ['#B8B5AD', '#918F8A', '#5E6068'], seam: '#4A4B55', dust: '#ABAAA4', accent: m === 'jungfrau' ? 'snow' : 'scrub', kind: 'lime' };
  if (r === 'morocco' || r === 'iberia') return { top: ['#E8BC88', '#C99465', '#94624A'], face: ['#D09A68', '#AE7650', '#70453B'], seam: '#5A3632', dust: '#C99465', accent: 'scrub', kind: 'ochre' };
  return { top: ['#BDB6AC', '#96918B', '#666670'], face: ['#A9A39B', '#88837F', '#575865'], seam: '#45444F', dust: '#96918B', accent: 'moss', kind: 'granite' };
}

/**
 * Ridged relief height at a world point (0..1): two octaves of folded value
 * noise give sharp crests and gullies, a third adds grain. Continuous across
 * tiles, so a range reads as one mass of ridges, never a tile pattern.
 */
function relief(X, Y, salt) {
  // a gentle domain warp, then a stretched, rotated frame so ridges run as ranges (NW–SE)
  const wx = X + (vnoise(X, Y, 96, salt + 3) - 0.5) * 70, wy = Y + (vnoise(X, Y, 96, salt + 4) - 0.5) * 70;
  const u = wx * 0.86 + wy * 0.5, v = (-wx * 0.5 + wy * 0.86) * 1.7;
  const r1 = 1 - Math.abs(2 * vnoise(u, v, 150, salt) - 1);
  const r2 = 1 - Math.abs(2 * vnoise(u * 1.4 + 51, v * 1.2 - 17, 64, salt + 1) - 1);
  return r1 * r1 * r1 * 0.58 + r2 * r2 * 0.34 + vnoise(X, Y, 16, salt + 2) * 0.08;
}
const LIGHT3 = (() => { const v = [-0.55, -0.5, 0.67], l = Math.hypot(...v); return v.map((c) => c / l); })();
/** Top surface of raised rock: ridged relief shaded by the one sun, snow on the high crests, cracks. */
const nbPk = new Uint8Array(25);
function rockTop(ctx, t, P, g, snowBase = -1) {
  // snow is one field over the range: the snow line drops from the region's own
  // (Rockies .74, none elsewhere) to .22 inside and around the PEAK squares
  const pk = nbCache(t, (q) => q === G.PEAK, nbPk);
  let anyPk = 0;
  for (let k = 0; k < 25; k++) anyPk |= pk[k];
  const base = snowBase >= 0 ? snowBase : 1.4;
  const snowAt = (px, py) => {
    if (!anyPk) return base;
    const u = 1 - smooth(-24, 60, sdist(pk, px, py));
    return base + (0.22 - base) * u;
  };
  const lit = hex(P.top[0]), mid = hex(P.top[1]), dk = hex(P.top[2]), SN = hex('#F4F9FD'), SNS = hex('#BCD8EF');
  const salt = 3000 + (P.kind === 'slate' ? 0 : 7);
  const steep = P.kind === 'slate' ? 70 : P.kind === 'cave' ? 30 : 50;
  paintFieldHi(ctx, t, (px, py, o) => {
    const X = t.wx + px, Y = t.wy + py;
    const h = relief(X, Y, salt);
    const hx = (relief(X + 2, Y, salt) - relief(X - 2, Y, salt)) * steep / 4, hy = (relief(X, Y + 2, salt) - relief(X, Y - 2, salt)) * steep / 4;
    const nl = Math.hypot(hx, hy, 1);
    let sh = (-hx * LIGHT3[0] - hy * LIGHT3[1] + LIGHT3[2]) / nl;     // lambert, 0..1
    sh = Math.max(0, Math.min(1, (sh - 0.35) / 0.6));
    let c0, c1, u;
    if (sh < 0.54) { c0 = dk; c1 = mid; u = sh / 0.54; } else { c0 = mid; c1 = lit; u = (sh - 0.54) / 0.46; }
    // gullies hold a little cool occlusion, crests stay clean
    const occ = (1 - smooth(0.12, 0.5, h)) * 0.18;
    for (let c = 0; c < 3; c++) o[c] = (c0[c] + (c1[c] - c0[c]) * u) * (1 - occ) + 40 * occ;
    const snowLine = snowAt(px, py);
    if (snowLine < 1.2) {
      // snow on the high ground, lying in the light; shaded snow turns blue
      const sn = smooth(snowLine, snowLine + 0.06, h + (vnoise(X, Y, 16, salt + 5) - 0.5) * 0.12);
      if (sn > 0) for (let c = 0; c < 3; c++) o[c] += ((SNS[c] + (SN[c] - SNS[c]) * Math.min(1, sh * 1.4)) - o[c]) * sn;
    }
    o[3] = 255;
  });
  // a few long cracks and loose scree (sparse: the relief carries the form)
  ctx.lineCap = 'round';
  scatter(t, 52, 18, 3020 + g, 30, (x, y, h, i, j) => {
    if (h > (P.kind === 'slate' ? 0.12 : 0.3)) return;
    const a = P.kind === 'slate' ? -0.55 + (tileHash(i, j, 3021) - 0.5) * 0.3 : (tileHash(i, j, 3021) - 0.5) * 2.4;
    const len = 16 + 22 * h, dx = Math.cos(a) * len / 2, dy = Math.sin(a) * len / 2;
    ctx.strokeStyle = P.seam; ctx.globalAlpha = 0.3; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(x - dx, y - dy); ctx.quadraticCurveTo(x + dy * 0.2, y - dx * 0.2, x + dx, y + dy); ctx.stroke();
    ctx.globalAlpha = 1;
  });
  scatter(t, 20, 8, 3025 + g, 4, (x, y, h) => {
    if (h > 0.22) return;
    pebble(ctx, x, y, 1.4 + h * 4, 1 + h * 2.6, P.top[0], P.top[1], P.top[2]);
  });
  rockAccent(ctx, t, P, g);
}
function rockAccent(ctx, t, P, g) {
  if (P.accent === 'snow') {
    // snow lies in the relief itself (rockTop's snow line)
  } else if (P.accent === 'moss' || P.accent === 'grass' || P.accent === 'scrub') {
    const pal = P.accent === 'scrub' ? DRY_LEAF : P.accent === 'moss' ? LEAF_DARK : LEAF;
    scatter(t, 30, 11, 3040 + g, 14, (x, y, h, i, j) => {
      if (h > (P.accent === 'grass' ? 0.42 : 0.26)) return;
      tuft(ctx, x, y, 0.24 + 0.14 * tileHash(i, j, 3041), pal, tileHash(i, j, 3042) < 0.5);
      if (P.accent === 'moss') {
        ctx.fillStyle = 'rgba(70,120,70,0.22)';
        ctx.beginPath(); ctx.ellipse(x - 3, y + 1, 7, 3, 0.2, 0, TAU); ctx.fill();
      }
    });
  }
}
const DRY_LEAF = ['#F6EDA0', '#D8C46C', '#AFA24F', '#7E7A3C', '#5C5A34'];

/** The cap line of a natural face: wanders ±5 A in world x so risers never repeat. */
export function capLine(t, x, base) { return base + (vnoise(t.wx + x, t.wy, 30, 3058) - 0.5) * 10 + (vnoise(t.wx + x, t.wy, 9, 3059) - 0.5) * 3; }
/**
 * The south face of a raised block between y0 (cap) and y1 (foot): chamfered
 * columns of irregular width (each with a lit plane, a middle and a shaded
 * return), bedding lines continuous in world x, an irregular cap.
 */
function rockFace(ctx, t, P, g, y0, y1, x0 = 0, x1 = T64, natural = true) {
  const h = y1 - y0;
  ctx.save();
  ctx.beginPath();
  if (natural && P.kind !== 'medina' && P.kind !== 'rampart') {
    ctx.moveTo(x0 - 1, capLine(t, x0, y0));
    for (let x = x0; x <= x1 + 1; x += 4) ctx.lineTo(x, capLine(t, x, y0));
  } else { ctx.moveTo(x0, y0); ctx.lineTo(x1, y0); }
  ctx.lineTo(x1 + 1, y1); ctx.lineTo(x0 - 1, y1); ctx.closePath();
  ctx.clip();
  const gr = ctx.createLinearGradient(0, y0 - 6, 0, y1);
  gr.addColorStop(0, P.face[0]); gr.addColorStop(0.54, P.face[1]); gr.addColorStop(1, mixHex(P.face[1], P.face[2], 0.7));
  ctx.fillStyle = gr; ctx.fillRect(x0 - 1, y0 - 8, x1 - x0 + 2, h + 8);
  if (P.kind === 'medina' || P.kind === 'rampart') {
    masonryFace(ctx, t, P, y0, y1, x0, x1);
  } else {
    // chamfered columns: irregular pitch from a world-x lattice
    const pitch = P.kind === 'slate' ? 13 : 19;
    const k0 = Math.floor((t.wx + x0 - pitch * 2) / pitch), k1 = Math.floor((t.wx + x1 + pitch) / pitch);
    for (let k = k0; k <= k1; k++) {
      const xa = k * pitch + tileHash(k, t.y, 3070 + g) * pitch * 0.7 - t.wx;
      const w = pitch * (0.7 + 0.9 * tileHash(k, t.y, 3071 + g));
      const lean = (tileHash(k, t.y, 3074) - 0.5) * 6;
      const top = y0 - 6, bot = y1 - h * 0.3 * tileHash(k, t.y, 3073);
      const tone = tileHash(k, t.y, 3075);
      // lit plane on the column's left third, shade on its right return
      ctx.fillStyle = tone < 0.5 ? 'rgba(255,246,228,0.16)' : 'rgba(255,246,228,0.08)';
      ctx.beginPath(); ctx.moveTo(xa, top); ctx.lineTo(xa + w * 0.38, top); ctx.lineTo(xa + w * 0.38 + lean, bot); ctx.lineTo(xa + lean, bot); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(28,30,52,' + (0.12 + 0.12 * tone).toFixed(3) + ')';
      ctx.beginPath(); ctx.moveTo(xa + w * 0.72, top); ctx.lineTo(xa + w, top); ctx.lineTo(xa + w + lean, bot); ctx.lineTo(xa + w * 0.72 + lean, bot); ctx.closePath(); ctx.fill();
      // the joint between columns
      ctx.strokeStyle = P.seam; ctx.globalAlpha = 0.45; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(xa + w, top); ctx.lineTo(xa + w + lean, bot); ctx.stroke();
      ctx.globalAlpha = 1;
      // a ledge across some columns: a lit top and a shadow under it
      if (tileHash(k, t.y, 3076) < 0.4) {
        const ly = y0 + h * (0.35 + 0.35 * tileHash(k, t.y, 3077));
        ctx.fillStyle = 'rgba(255,246,228,0.22)'; ctx.fillRect(xa, ly - 1.5, w, 1.5);
        ctx.fillStyle = 'rgba(28,30,52,0.22)'; ctx.fillRect(xa, ly, w, 2.5);
      }
    }
    // bedding lines, continuous in world x, faint
    for (let sI = 0; sI < 2; sI++) {
      const base = y0 + h * (0.3 + 0.38 * sI) + (tileHash(t.y, sI, 3060 + g) - 0.5) * 6;
      ctx.strokeStyle = 'rgba(30,30,50,0.13)'; ctx.lineWidth = 1.2;
      ctx.beginPath();
      for (let k = -1; k <= 9; k++) {
        const x = k * 8, yy = base + (vnoise(t.wx + x, t.wy + sI * 40, 34, 3061 + sI) - 0.5) * 7;
        k > -1 ? ctx.lineTo(x, yy) : ctx.moveTo(x, yy);
      }
      ctx.stroke();
    }
    if (P.kind === 'red') {
      // the Fundy undercut: the tide has eaten the foot of the red stone
      const u = Math.min(12, h * 0.3);
      const g2 = ctx.createLinearGradient(0, y1 - u, 0, y1);
      g2.addColorStop(0, 'rgba(114,62,66,0)'); g2.addColorStop(0.45, 'rgba(114,62,66,0.85)'); g2.addColorStop(1, '#723E42');
      ctx.fillStyle = g2;
      ctx.beginPath(); ctx.moveTo(x0, y1);
      for (let k = 0; k <= 8; k++) { const x = x0 + (x1 - x0) * k / 8; ctx.lineTo(x, y1 - u + (vnoise(t.wx + x, t.wy, 20, 3085) - 0.5) * 6); }
      ctx.lineTo(x1, y1); ctx.closePath(); ctx.fill();
    }
  }
  // occlusion at the foot
  const og = ctx.createLinearGradient(0, y1 - 10, 0, y1);
  og.addColorStop(0, 'rgba(36,32,62,0)'); og.addColorStop(1, 'rgba(36,32,62,0.30)');
  ctx.fillStyle = og; ctx.fillRect(x0, y1 - 10, x1 - x0, 10);
  ctx.restore();
  // the cap bevel along the (irregular) top edge: a lit 3 A lip
  if (natural && P.kind !== 'medina' && P.kind !== 'rampart') {
    ctx.strokeStyle = P.top[0]; ctx.lineWidth = 2.6; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(x0 - 1, capLine(t, x0, y0) - 0.5);
    for (let x = x0; x <= x1 + 1; x += 4) ctx.lineTo(x, capLine(t, x, y0) - 0.5);
    ctx.stroke();
  }
}
/** Coursed masonry (medina rammed earth / Québec ramparts) for wall faces. */
function masonryFace(ctx, t, P, y0, y1, x0, x1) {
  if (P.kind === 'medina') {
    // lime-washed earth: broad trowel planes, faint putlog holes in rows, a hairline crack or two
    washes(ctx, t, 120, 3090, [[hex(P.face[0]), 0.35], [hex(P.face[2]), 0.18]], 0.6, 1.4);
    const rowY = y0 + (y1 - y0) * 0.45;
    for (let k = Math.floor(t.wx / 38) - 1; k <= Math.floor((t.wx + 64) / 38) + 1; k++) {
      const x = k * 38 + 12 - t.wx;
      ctx.fillStyle = 'rgba(80,40,34,0.35)'; ctx.beginPath(); ctx.ellipse(x, rowY, 1.6, 1.3, 0, 0, TAU); ctx.fill();
    }
    if (t.hash(3091) < 0.35) {
      const x = 10 + 44 * t.hash(3092);
      ctx.strokeStyle = 'rgba(110,60,46,0.30)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x, y0 + 4); ctx.lineTo(x + 3, y0 + 14); ctx.lineTo(x + 1, y0 + 24); ctx.stroke();
    }
  } else {
    // ashlar courses 12 A, staggered joints
    const C = 12;
    for (let r = Math.floor(y0 / C); r * C < y1; r++) {
      const y = r * C;
      ctx.fillStyle = 'rgba(70,66,70,0.30)'; ctx.fillRect(x0, y, x1 - x0, 1.5);
      const off = ((r + t.y * 5) & 1) * 13;
      for (let k = Math.floor((t.wx - off) / 26) - 1; k <= Math.floor((t.wx + 64) / 26) + 1; k++) {
        const x = k * 26 + off - t.wx;
        ctx.fillRect(x, y, 1.5, C);
        ctx.fillStyle = tileHash(k, r + t.y * 9, 3093) < 0.5 ? 'rgba(255,250,240,0.10)' : 'rgba(40,40,50,0.08)';
        ctx.fillRect(x + 1.5, y + 1.5, 24.5, C - 1.5);
        ctx.fillStyle = 'rgba(70,66,70,0.30)';
      }
    }
  }
}

function elevBase(ctx, t) {
  const g = t.g, me = elev(g), P = rockPal(t, g);
  ctx.save(); clipTile(ctx);
  const below = elev(t.at(0, 1)) < me && t.at(0, 1) !== undefined;
  const above = elev(t.at(0, -1)) < me;
  const left = elev(t.at(-1, 0)) < me, right = elev(t.at(1, 0)) < me;
  const faceTop = below ? 14 : 64;
  // the top surface
  if (g === G.PEAK) rockTop(ctx, t, rockPal(t, G.MOUNTAIN), G.MOUNTAIN, P.accent === 'snow' ? 0.74 : -1);
  else if (g === G.WALL) wallTop(ctx, t, P);
  else if (g === G.LADDER) { ctx.restore(); ladderBase(ctx, t); return; }
  else rockTop(ctx, t, P, g === G.PEAK ? G.MOUNTAIN : g, P.accent === 'snow' ? 0.74 : -1);
  // the north rim: a lit 3 A edge where the block's top meets lower ground behind it
  if (above) {
    const gr = ctx.createLinearGradient(0, 0, 0, 6);
    gr.addColorStop(0, 'rgba(255,250,236,0.34)'); gr.addColorStop(1, 'rgba(255,250,236,0)');
    ctx.fillStyle = gr; ctx.fillRect(0, 0, T64, 6);
  }
  // narrow side faces (8 A): west catches the sun, east is in shade
  if (left) {
    const gr = ctx.createLinearGradient(0, 0, 8, 0);
    gr.addColorStop(0, P.face[0]); gr.addColorStop(1, mixHex(P.top[1], P.face[0], 0.4));
    ctx.fillStyle = gr; ctx.fillRect(0, 0, 8, faceTop + (below ? 4 : 0));
    ctx.fillStyle = 'rgba(255,248,230,0.30)'; ctx.fillRect(7, 0, 1.5, faceTop);
  }
  if (right) {
    const gr = ctx.createLinearGradient(56, 0, 64, 0);
    gr.addColorStop(0, mixHex(P.face[1], P.face[2], 0.3)); gr.addColorStop(1, P.face[2]);
    ctx.fillStyle = gr; ctx.fillRect(56, 0, 8, faceTop + (below ? 4 : 0));
    ctx.fillStyle = 'rgba(20,24,44,0.25)'; ctx.fillRect(55.5, 0, 1.5, faceTop);
  }
  if (below) {
    // cap bevel 4, face 40, foot debris 6
    const fP = g === G.PEAK ? rockPal(t, G.MOUNTAIN) : P;
    if (g === G.WALL) {
      const bevel = ctx.createLinearGradient(0, 14, 0, 18);
      bevel.addColorStop(0, P.top[0]); bevel.addColorStop(1, P.face[0]);
      ctx.fillStyle = bevel; ctx.fillRect(0, 14, T64, 4);
    }
    rockFace(ctx, t, fP, g, 18, 58);
    if (g === G.PEAK) snowLip(ctx, t, 17);
    if (g === G.WALL && P.kind === 'medina') {
      // the pale coping overhangs the face by a hair and casts a 3 A line
      ctx.fillStyle = 'rgba(120,64,48,0.28)'; ctx.fillRect(0, 18, T64, 3);
    }
    // foot debris (6 A) and the darker ground right at the foot
    ctx.fillStyle = mixHex(fP.face[2], '#2A2A3E', 0.25); ctx.fillRect(0, 58, T64, 6);
    scatter(t, 7, 3, 3100 + g, 3, (x, y, h) => {
      if (h > 0.6) return;
      pebble(ctx, x, 60 + (y % 4), 1.6 + h * 2, 1.2 + h * 1.2, fP.face[0], fP.dust, fP.face[2]);
    });
    // rounded ends where the face turns a corner
    if (left) { ctx.fillStyle = 'rgba(255,248,230,0.18)'; ctx.fillRect(0, 18, 3, 40); }
    if (right) { ctx.fillStyle = 'rgba(20,24,44,0.22)'; ctx.fillRect(60, 18, 4, 40); }
  }
  ctx.restore();
}
/** Wall tops: the walking-height coping seen from above. */
function wallTop(ctx, t, P) {
  ctx.fillStyle = P.top[1]; ctx.fillRect(0, 0, T64, T64);
  washes(ctx, t, 150, 3110, [[hex(P.top[0]), 0.3], [hex(P.top[2]), 0.16]], 0.8, 2);
  if (P.kind === 'rampart') {
    // capstones in a running bond
    for (let r = 0; r < 4; r++) {
      const y = r * 16, off = ((r + t.y * 4) & 1) * 16;
      ctx.fillStyle = 'rgba(80,76,80,0.22)'; ctx.fillRect(0, y, T64, 1.5);
      for (let k = -1; k < 3; k++) ctx.fillRect(k * 32 + off - (t.wx % 32), y, 1.5, 16);
    }
  } else {
    // plaster crown: a soft ridge down the middle of a run, trowel marks
    scatter(t, 24, 8, 3111, 12, (x, y, h) => {
      if (h > 0.4) return;
      ctx.fillStyle = 'rgba(160,100,70,0.10)';
      ctx.beginPath(); ctx.ellipse(x, y, 9 + h * 8, 3, 0.2, 0, TAU); ctx.fill();
    });
  }
}

registerGround(G.MOUNTAIN, { priority: 30, base: elevBase });
registerGround(G.PEAK, { priority: 32, base: elevBase });
registerGround(G.CLIFF, { priority: 30, base: elevBase });
registerGround(G.REDROCK, { priority: 30, base: elevBase });
registerGround(G.WALL, { priority: 30, base: elevBase });

/** LADDER: the region's rock face over the whole tile, rungs 36 wide, 5 thick, 16 apart, a continuous cable. */
function ladderBase(ctx, t) {
  ctx.save(); clipTile(ctx);
  const host = [t.at(-1, 0), t.at(1, 0)].find((g) => elev(g) > 0 && g !== G.LADDER) ?? G.MOUNTAIN;
  const P = rockPal(t, host === G.CLIFF ? G.CLIFF : G.MOUNTAIN);
  rockFace(ctx, t, P, G.LADDER, -2, 66);
  // the cable on the left, clamped every rung (it continues to the clip point)
  ctx.strokeStyle = '#3B4658'; ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.moveTo(10, -2); ctx.lineTo(10, 66); ctx.stroke();
  ctx.strokeStyle = 'rgba(220,236,246,0.5)'; ctx.lineWidth = 0.8;
  ctx.beginPath(); ctx.moveTo(9.4, -2); ctx.lineTo(9.4, 66); ctx.stroke();
  for (let k = 0; k < 4; k++) {
    const y = 6 + k * 16;
    // shadow under the rung, then the steel rung with a lit upper plane
    ctx.fillStyle = 'rgba(26,28,48,0.35)'; ctx.fillRect(16, y + 4, 36, 3);
    ctx.fillStyle = '#556377'; ctx.fillRect(14, y, 36, 5);
    ctx.fillStyle = '#B5C6D2'; ctx.fillRect(14, y, 36, 1.8);
    // the two anchors in the rock
    ctx.fillStyle = '#2F3A4A';
    ctx.beginPath(); ctx.arc(14, y + 2.5, 2.6, 0, TAU); ctx.arc(50, y + 2.5, 2.6, 0, TAU); ctx.fill();
    ctx.fillStyle = '#7F8E9E';
    ctx.beginPath(); ctx.arc(9.8, y + 2.5, 2, 0, TAU); ctx.fill();
  }
  ctx.restore();
}
registerGround(G.LADDER, { priority: 30, base: ladderBase });

// The foot of every exposed drop: soft occlusion on the lower ground below it
// (an edge, so it lands after the lower tile's own base). Side drops get a
// narrow shade on the east, none on the sunlit west.
registerEdge('drop', {
  priority: 30,
  applies(t) { return elev(t.at(0, -1)) > elev(t.g) || elev(t.at(-1, 0)) > elev(t.g); },
  draw(ctx, t) {
    ctx.save(); clipTile(ctx);
    if (elev(t.at(0, -1)) > elev(t.g)) {
      const gr = ctx.createLinearGradient(0, 0, 0, 12);
      gr.addColorStop(0, 'rgba(36,32,62,0.34)'); gr.addColorStop(0.5, 'rgba(36,32,62,0.12)'); gr.addColorStop(1, 'rgba(36,32,62,0)');
      ctx.fillStyle = gr; ctx.fillRect(0, 0, T64, 12);
    }
    if (elev(t.at(-1, 0)) > elev(t.g)) {
      const gr = ctx.createLinearGradient(0, 0, 10, 0);
      gr.addColorStop(0, 'rgba(36,32,62,0.24)'); gr.addColorStop(1, 'rgba(36,32,62,0)');
      ctx.fillStyle = gr; ctx.fillRect(0, 0, 10, T64);
    }
    ctx.restore();
  },
});

// ═══ SNOW, ICE, CLOUDS (§3: snow #E8F3FD, scalloped overhang, blue pockets #BCD8EF;
//     ice #8ED8EC long glass bands, trapped 2 A white cracks, dark stop edge;
//     clouds #D4E7F6 overlapping masses below a hard dark lip) ═══

function snowTop(ctx, t, peak) {
  ctx.fillStyle = peak ? '#F2F8FD' : '#E8F3FD';
  ctx.fillRect(0, 0, T64, T64);
  washes(ctx, t, 210, 3200, [[hex('#FFFFFF'), 0.5], [hex('#BCD8EF'), 0.28], [hex('#D3E6F6'), 0.3]], 1.3, 3.2);
  // blue pockets #BCD8EF: a few broad, uneven hollows in drifts (never a pattern)
  scatter(t, 58, 22, 3210, 34, (x, y, h, i, j) => {
    if (h > 0.34) return;
    const rx = 14 + 18 * tileHash(i, j, 3211), ry = rx * (0.3 + 0.12 * tileHash(i, j, 3213));
    const a = (tileHash(i, j, 3212) - 0.5) * 0.4;
    const g2 = ctx.createRadialGradient(x - rx * 0.2, y - ry * 0.3, 1, x, y, rx);
    g2.addColorStop(0, 'rgba(188,216,239,0.55)'); g2.addColorStop(0.6, 'rgba(188,216,239,0.28)'); g2.addColorStop(1, 'rgba(188,216,239,0)');
    ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.scale(1, ry / rx); ctx.translate(-x, -y);
    ctx.fillStyle = g2; ctx.beginPath(); ctx.arc(x, y, rx, 0, TAU); ctx.fill();
    ctx.restore();
    // the lit far rim of the hollow
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 1.4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.ellipse(x, y, rx * 0.8, ry * 0.9, a, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
  });
  // wind lines: long, faint sastrugi strokes along the prevailing wind
  ctx.lineCap = 'round';
  scatter(t, 34, 12, 3220, 40, (x, y, h, i, j) => {
    if (h > 0.45 * grassGate(t.wx + x, t.wy + y, 77) + 0.1) return;
    const len = 22 + 30 * tileHash(i, j, 3221);
    ctx.strokeStyle = 'rgba(160,192,224,0.22)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(x - len / 2, y); ctx.quadraticCurveTo(x, y - 2.5, x + len / 2, y + 1); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(x - len / 2 + 2, y - 1.4); ctx.quadraticCurveTo(x, y - 3.9, x + len / 2 - 2, y - 0.4); ctx.stroke();
  });
  if (peak) {
    // dark rock breaking through the cap
    scatter(t, 46, 15, 3230, 14, (x, y, h, i, j) => {
      if (h > 0.3) return;
      blob(ctx, x, y, 5 + 6 * tileHash(i, j, 3231), 5, i, j, 3232, 0.6);
      ctx.fillStyle = '#5E6A7C'; ctx.fill();
      blob(ctx, x - 1, y - 1, 3 + 4 * tileHash(i, j, 3231), 5, i, j, 3232, 0.6);
      ctx.fillStyle = '#8C99A4'; ctx.fill();
      ctx.fillStyle = '#F2F8FD';
      ctx.beginPath(); ctx.ellipse(x - 1, y - 4, 6, 2, 0, 0, Math.PI, true); ctx.fill();
    });
  }
}
/** The scalloped snow overhang hanging over a cap edge at y (peaks, snow over rock). */
function snowLip(ctx, t, y) {
  ctx.fillStyle = 'rgba(70,92,130,0.25)';
  ctx.beginPath(); ctx.moveTo(-2, y);
  for (let k = 0; k <= 8; k++) { const x = k * 8; ctx.quadraticCurveTo(x - 4, y + 7 + 4 * vnoise(t.wx + x, t.wy, 12, 3240), x, y + 2); }
  ctx.lineTo(66, y - 2); ctx.lineTo(-2, y - 2); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#F4F9FD';
  ctx.beginPath(); ctx.moveTo(-2, y - 3);
  for (let k = 0; k <= 8; k++) { const x = k * 8; ctx.quadraticCurveTo(x - 4, y + 4 + 4 * vnoise(t.wx + x, t.wy, 12, 3240), x, y); }
  ctx.lineTo(66, y - 3); ctx.closePath(); ctx.fill();
}
registerGround(G.SNOW, { priority: 12, base(ctx, t) { ctx.save(); clipTile(ctx); snowTop(ctx, t, false); ctx.restore(); } });

function iceBase(ctx, t) {
  ctx.save(); clipTile(ctx);
  ctx.fillStyle = '#8ED8EC'; ctx.fillRect(0, 0, T64, T64);
  // long glass bands running across the glacier (world-continuous)
  for (let b = -1; b <= 3; b++) {
    const y = Math.floor(t.wy / 22) * 22 + b * 22 - t.wy + (vnoise(t.wx, t.wy + b * 22, 90, 3300) - 0.5) * 6;
    const gr = ctx.createLinearGradient(0, y, 0, y + 22);
    gr.addColorStop(0, 'rgba(215,250,250,0.42)'); gr.addColorStop(0.54, 'rgba(112,181,201,0.10)'); gr.addColorStop(1, 'rgba(52,87,118,0.14)');
    ctx.fillStyle = gr; ctx.fillRect(0, y, T64, 22);
  }
  washes(ctx, t, 200, 3310, [[hex('#D7FAFA'), 0.25], [hex('#4F9DBA'), 0.16]], 1.2, 3);
  // trapped bubbles and depth
  scatter(t, 16, 6, 3320, 3, (x, y, h) => {
    if (h > 0.35) return;
    ctx.fillStyle = 'rgba(235,252,255,0.45)'; ctx.beginPath(); ctx.arc(x, y, 0.9 + h * 1.6, 0, TAU); ctx.fill();
  });
  // trapped white cracks, 2 A, angular
  ctx.strokeStyle = 'rgba(250,255,255,0.6)'; ctx.lineWidth = 1.6; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  scatter(t, 72, 24, 3330, 30, (x, y, h, i, j) => {
    if (h > 0.3) return;
    ctx.beginPath(); ctx.moveTo(x, y);
    let px = x, py = y;
    for (let k = 0; k < 4; k++) { px += (tileHash(i + k, j, 3331) - 0.5) * 22; py += (tileHash(i, j + k, 3332) - 0.3) * 12; ctx.lineTo(px, py); }
    ctx.stroke();
    ctx.strokeStyle = 'rgba(52,87,118,0.25)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x + 1, y + 1.5); ctx.lineTo(px + 1, py + 1.5); ctx.stroke();
    ctx.strokeStyle = 'rgba(250,255,255,0.6)'; ctx.lineWidth = 1.6;
  });
  // the dark stop edge: where the ice ends on walkable ground the slide stops (a
  // continuous accurate edge, §3 "keep a continuous accurate edge within 2 A")
  if (!t.fake) {
    for (let k = 0; k < 4; k++) {
      const [dx, dy] = SIDES[k];
      const n = t.at(dx, dy);
      if (n === G.ICE || n === undefined) continue;
      ctx.fillStyle = groundSolidish(n) ? 'rgba(30,60,92,0.30)' : 'rgba(22,50,82,0.62)';
      const w = groundSolidish(n) ? 3 : 4;
      if (k === 0) ctx.fillRect(0, 0, T64, w); else if (k === 1) ctx.fillRect(T64 - w, 0, w, T64);
      else if (k === 2) ctx.fillRect(0, T64 - w, T64, w); else ctx.fillRect(0, 0, w, T64);
    }
  }
  ctx.restore();
}
const SOLIDISH = new Set([G.DEEP, G.WATER, G.MOUNTAIN, G.PEAK, G.CLIFF, G.REDROCK, G.WALL, G.WATERFALL, G.INWALL, G.SERVICE, G.LADDER, G.GORGE, G.VOID, G.CLOUDS]);
const groundSolidish = (g) => SOLIDISH.has(g);
registerGround(G.ICE, { priority: 14, base: iceBase });

function cloudsBase(ctx, t) {
  ctx.save(); clipTile(ctx);
  ctx.fillStyle = '#AFC6DC'; ctx.fillRect(0, 0, T64, T64);
  // overlapping masses: billows on a lattice, each lit on its upper-left crown
  scatter(t, 30, 10, 3400, 30, (x, y, h, i, j) => {
    const r = 14 + 12 * h;
    ctx.fillStyle = 'rgba(122,150,184,0.55)';
    ctx.beginPath(); ctx.ellipse(x + 3, y + 4, r, r * 0.62, 0, 0, TAU); ctx.fill();
    const gr = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, 1, x, y, r);
    gr.addColorStop(0, '#F4FAFE'); gr.addColorStop(0.54, '#D4E7F6'); gr.addColorStop(1, '#B6CDE3');
    ctx.fillStyle = gr;
    ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.62, 0, 0, TAU); ctx.fill();
  });
  // the hard dark lip where the plateau above ends
  if (!t.fake && t.at(0, -1) !== G.CLOUDS) {
    ctx.fillStyle = '#3A4A66'; ctx.fillRect(0, 0, T64, 5);
    const gr = ctx.createLinearGradient(0, 5, 0, 22);
    gr.addColorStop(0, 'rgba(58,74,102,0.45)'); gr.addColorStop(1, 'rgba(58,74,102,0)');
    ctx.fillStyle = gr; ctx.fillRect(0, 5, T64, 17);
  }
  ctx.restore();
}
registerGround(G.CLOUDS, {
  priority: 2, base: cloudsBase,
  // a slow drift of a single pale wisp over the sea of cloud
  animate: {
    fps: 4, frames: 16, variants: 3,
    draw(ctx, t, f, v) {
      if (!v) return;
      const x = ((f / 16) * 64 + v * 21) % 64, y = 18 + v * 12;
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      for (const ox of [-64, 0]) { ctx.beginPath(); ctx.ellipse(x + ox + 20, y, 22, 4, 0, 0, TAU); ctx.fill(); }
    },
  },
});

// ═══ MARBLE and STEPS (§3: marble #F5EADB with 1.5 rose veins per 2 tiles;
//     four 16-deep treads per tile, 4 riser, distinct broad landings) ═══

function marbleBase(ctx, t) {
  ctx.save(); clipTile(ctx);
  const trav = rk(t) === 'france';            // Sacré-Cœur's travertine
  const base = trav ? '#F1E6D2' : '#F5EADB';
  ctx.fillStyle = base; ctx.fillRect(0, 0, T64, T64);
  washes(ctx, t, 170, 3500, [[hex('#FFFBF2'), 0.45], [hex('#E2D2BE'), 0.25]], 1, 2.4);
  // slabs 64 × 32 in a running bond, 1.5 A recessed seams
  for (let r = Math.floor(t.wy / 32); r * 32 < t.wy + 64; r++) {
    const y = r * 32 - t.wy, off = (r & 1) * 32;
    ctx.fillStyle = 'rgba(150,128,112,0.30)'; ctx.fillRect(0, y, T64, 1.5);
    ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fillRect(0, y + 1.5, T64, 1);
    for (let k = Math.floor((t.wx - off) / 64) - 1; k <= Math.floor((t.wx + 64 - off) / 64) + 1; k++) {
      const x = k * 64 + off - t.wx;
      ctx.fillStyle = 'rgba(150,128,112,0.30)'; ctx.fillRect(x, y, 1.5, 32);
      ctx.fillStyle = tileHash(k, r, 3501) < 0.5 ? 'rgba(255,250,240,0.20)' : 'rgba(205,186,168,0.12)';
      ctx.fillRect(x + 1.5, y + 1.5, 62.5, 30.5);
    }
  }
  if (trav) {
    // travertine pits in drifts
    scatter(t, 12, 5, 3510, 2, (x, y, h) => {
      if (h > 0.3) return;
      ctx.fillStyle = 'rgba(150,120,96,0.28)'; ctx.beginPath(); ctx.ellipse(x, y, 1.8, 0.9, 0, 0, TAU); ctx.fill();
    });
  } else {
    // rose veins, about one per two tiles, wandering long across the slabs
    ctx.lineCap = 'round';
    scatter(t, 90, 30, 3520, 70, (x, y, h, i, j) => {
      ctx.strokeStyle = 'rgba(196,128,128,0.38)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(x - 50, y - 10);
      ctx.bezierCurveTo(x - 20, y - 22 + 18 * h, x + 10, y + 16 - 20 * h, x + 50, y + 4);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(196,140,140,0.22)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x - 6, y); ctx.quadraticCurveTo(x + 4, y + 10, x + 2, y + 22); ctx.stroke();
    });
  }
  ctx.restore();
}
registerGround(G.MARBLE, { priority: 42, base: marbleBase });

function stepsBase(ctx, t) {
  ctx.save(); clipTile(ctx);
  const trav = rk(t) === 'france';
  const lit = trav ? '#FBF3E4' : '#F7EFE2', mid = trav ? '#E9DDC9' : '#E6DCCB', riser = trav ? '#B9AA94' : '#BDB2A2';
  // a landing (broad, no risers) where the flight meets level ground above and below
  const up = t.at(0, -1), dn = t.at(0, 1);
  const landing = up !== G.STEPS && dn !== G.STEPS;
  ctx.fillStyle = mid; ctx.fillRect(0, 0, T64, T64);
  if (landing) {
    marbleBase(ctx, t);
  } else {
    for (let k = 0; k < 4; k++) {
      const y = k * 16;
      const gr = ctx.createLinearGradient(0, y, 0, y + 12);
      gr.addColorStop(0, lit); gr.addColorStop(1, mid);
      ctx.fillStyle = gr; ctx.fillRect(0, y, T64, 12);
      // the nosing catches the sky; the 4 A riser below it is in shade
      ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.fillRect(0, y + 10.5, T64, 1.5);
      const rg = ctx.createLinearGradient(0, y + 12, 0, y + 16);
      rg.addColorStop(0, riser); rg.addColorStop(1, mixHex(riser, '#6E6270', 0.3));
      ctx.fillStyle = rg; ctx.fillRect(0, y + 12, T64, 4);
    }
    // wear in the middle of each tread, chips at the nosing
    scatter(t, 20, 8, 3530, 3, (x, y, h) => {
      if (h > 0.25) return;
      ctx.fillStyle = 'rgba(150,130,110,0.25)'; ctx.beginPath(); ctx.ellipse(x, Math.floor(y / 16) * 16 + 11.5, 2.4, 1, 0, 0, TAU); ctx.fill();
    });
    washes(ctx, t, 160, 3540, [[hex('#FFFFFF'), 0.2], [hex('#B9AA94'), 0.12]], 1, 2.2);
  }
  // the flight's side: a 3 A cheek where the steps meet other ground
  for (const side of [-1, 1]) {
    const n = t.at(side, 0);
    if (n === G.STEPS) continue;
    ctx.fillStyle = side < 0 ? 'rgba(255,255,255,0.35)' : 'rgba(110,98,104,0.28)';
    ctx.fillRect(side < 0 ? 0 : 61, 0, 3, T64);
  }
  ctx.restore();
}
registerGround(G.STEPS, { priority: 41, base: stepsBase });

// ═══ DRY, DESERT, TULIPS, SEABED ═══

// DRY (§3 #C6C66A; "dry places get straw crescents"): Mediterranean and Alpine summer grass
const DRY_FIELDS = {
  iberia: { base: '#C9BD6B', washes: [[hex('#E9D78A'), 0.18], [hex('#A59C55'), 0.14], [hex('#B9A363'), 0.12]] },
  france: { base: '#C6C66A', washes: [[hex('#E2DE8C'), 0.16], [hex('#9FA95A'), 0.14], [hex('#B8B266'), 0.10]] },
  alps: { base: '#B9C46E', washes: [[hex('#DCE08F'), 0.16], [hex('#8FA65E'), 0.16], [hex('#C3BC6C'), 0.10]] },
};
function dryBase(ctx, t) {
  ctx.save(); clipTile(ctx);
  const F = DRY_FIELDS[rk(t)] || DRY_FIELDS.france;
  ctx.fillStyle = F.base; ctx.fillRect(0, 0, T64, T64);
  washes(ctx, t, 220, 3600, F.washes, 1.6, 3.6);
  // bare earth showing through in small scuffs
  scatter(t, 40, 14, 3605, 10, (x, y, h) => {
    if (h > 0.28) return;
    ctx.fillStyle = 'rgba(176,138,88,0.20)'; ctx.beginPath(); ctx.ellipse(x, y, 7 + h * 8, 3 + h * 2, 0.1, 0, TAU); ctx.fill();
  });
  // straw crescents in drifts (the same gate idea as the lawn: half the field stays plain)
  ctx.lineCap = 'round';
  scatter(t, 15, 5, 3610, 8, (x, y, h, i, j) => {
    const gate = grassGate(t.wx + x, t.wy + y, 60);
    if (h > 0.08 + gate * 0.32) return;
    const len = 4 + 4 * tileHash(i, j, 3611), dir = tileHash(i, j, 3612) < 0.5 ? -1 : 1;
    ctx.strokeStyle = h < 0.15 ? 'rgba(255,244,190,0.38)' : 'rgba(140,120,60,0.2)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(x - len * dir, y + 1); ctx.quadraticCurveTo(x, y - 3, x + len * dir * 0.6, y - 4.5); ctx.stroke();
  });
  scatter(t, 30, 11, 3620, 14, (x, y, h, i, j) => {
    if (h > 0.4) return;
    tuft(ctx, x, y, 0.26 + 0.14 * tileHash(i, j, 3621), DRY_LEAF, tileHash(i, j, 3622) < 0.5);
  });
  ctx.restore();
}
registerGround(G.DRY, { priority: 10, base: dryBase });

// DESERT (§3 #E9B66F, crescent ridges 54–114 long with a pale northern edge)
function desertBase(ctx, t) {
  ctx.save(); clipTile(ctx);
  ctx.fillStyle = '#E9B66F'; ctx.fillRect(0, 0, T64, T64);
  // dune bodies: broad warm crowns and cool troughs, 4–7 tiles across
  washes(ctx, t, 300, 3700, [[hex('#F8D59A'), 0.34], [hex('#C98F55'), 0.22], [hex('#E4A868'), 0.2]], 2.2, 4.4);
  // wind ripples on a row lattice, as on the beach, but longer and warmer
  const RX = 128, RY = 30;
  const ri0 = Math.floor((t.wx - 70 - RX) / RX), ri1 = Math.floor((t.wx + T64 + 70) / RX);
  const rj0 = Math.floor((t.wy - 12 - RY) / RY), rj1 = Math.floor((t.wy + T64 + 12) / RY);
  ctx.lineCap = 'round';
  for (let j = rj0; j <= rj1; j++) for (let i = ri0; i <= ri1; i++) {
    if (tileHash(i, j, 3714) > 0.86) continue;
    const x = i * RX + RX / 2 + (tileHash(i, j, 3710) - 0.5) * 30 - t.wx;
    const y = j * RY + RY / 2 + (tileHash(i, j, 3715) - 0.5) * 10 - t.wy;
    const len = 54 + 60 * tileHash(i, j, 3711), bow = 4 + 5 * tileHash(i, j, 3712), tilt = (tileHash(i, j, 3713) - 0.5) * 0.2;
    if (x + len / 2 < -2 || x - len / 2 > 66 || y < -12 || y > 76) continue;
    ctx.save(); ctx.translate(x, y); ctx.rotate(tilt);
    ctx.strokeStyle = 'rgba(176,110,60,0.20)'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(-len / 2, 1.6); ctx.quadraticCurveTo(0, -bow + 1.6, len / 2, 1.6); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,240,205,0.38)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(-len / 2 + 5, -0.8); ctx.quadraticCurveTo(0, -bow - 0.8, len / 2 - 5, -0.8); ctx.stroke();
    ctx.restore();
  }
  // gravel pans and stones, and a rare camel-thorn bush
  scatter(t, 26, 10, 3720, 4, (x, y, h, i, j) => {
    if (h > 0.22) return;
    pebble(ctx, x, y, 1.6 + h * 5, 1.1 + h * 3, '#F6D7A6', '#C08A5E', '#8A5A44');
  });
  scatter(t, 70, 24, 3730, 16, (x, y, h, i, j) => {
    if (h > 0.22) return;
    ctx.fillStyle = 'rgba(120,70,40,0.18)'; ctx.beginPath(); ctx.ellipse(x + 2, y + 2, 9, 3, 0, 0, TAU); ctx.fill();
    for (let k = 0; k < 7; k++) {
      const a = -Math.PI / 2 + (k - 3) * 0.38, l = 6 + 4 * tileHash(i, k, 3731);
      ctx.strokeStyle = k & 1 ? '#8E7A48' : '#6E6A3A'; ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l * 0.8); ctx.stroke();
      ctx.fillStyle = '#9CA05A'; ctx.beginPath(); ctx.arc(x + Math.cos(a) * l, y + Math.sin(a) * l * 0.8, 1.2, 0, TAU); ctx.fill();
    }
  });
  ctx.restore();
}
registerGround(G.DESERT, { priority: 9, base: desertBase });

// TULIPS (§3: same field beneath, Dutch planted ribbons every 22 with staggered heads)
const TULIP_ROWS = [['#E8323F', '#A11F35'], ['#FFD43B', '#D69A16'], ['#F57AA8', '#C2446F'], ['#FFF6E4', '#D8C7B4'], ['#F06A2E', '#B4401E'], ['#9A5BC8', '#6A3592']];
function tulipBase(ctx, t) {
  ctx.save(); clipTile(ctx);
  grassField(ctx, t, G.GRASS);
  const P = 22, r0 = Math.floor((t.wy - 24) / P), r1 = Math.floor((t.wy + T64 + 8) / P);
  for (let r = r0; r <= r1; r++) {
    const yb = r * P + 15 - t.wy;
    // a dark soil furrow under each ribbon
    ctx.fillStyle = 'rgba(96,70,48,0.40)';
    ctx.fillRect(-2, yb - 2.5, 68, 6);
    ctx.fillStyle = 'rgba(70,52,40,0.25)'; ctx.fillRect(-2, yb + 2, 68, 2);
    // the colour changes every few ribbons, field by field (world-seeded blocks)
    const band = Math.floor(r / 3), blockX = Math.floor(t.wx / 384);
    const [col, dk] = TULIP_ROWS[Math.floor(tileHash(band, blockX, 3801) * TULIP_ROWS.length)];
    for (let k = Math.floor((t.wx - 8) / 9); k * 9 < t.wx + 72; k++) {
      const x = k * 9 + (r & 1) * 4.5 - t.wx, y = yb - 9 - 3 * tileHash(k, r, 3802);
      ctx.strokeStyle = '#3E8A46'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(x, yb); ctx.lineTo(x + 0.6, y + 2); ctx.stroke();
      ctx.fillStyle = '#4E9F4A'; ctx.beginPath(); ctx.ellipse(x - 2, yb - 3, 1.6, 4, -0.5, 0, TAU); ctx.fill();
      // a cupped head: dark lower petals, the lit upper pair
      ctx.fillStyle = dk; ctx.beginPath(); ctx.ellipse(x + 0.5, y, 3.2, 3.8, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.moveTo(x - 2.8, y - 1); ctx.lineTo(x - 2, y - 4.6); ctx.lineTo(x - 0.2, y - 2.6); ctx.lineTo(x + 1.3, y - 4.9); ctx.lineTo(x + 3, y - 2); ctx.quadraticCurveTo(x + 2.4, y + 2, x, y + 2.2); ctx.quadraticCurveTo(x - 2.6, y + 1.8, x - 2.8, y - 1); ctx.fill();
    }
  }
  ctx.restore();
}
registerGround(G.TULIPS, { priority: 10, base: tulipBase });

// SEABED (§3 #A38B78, offset 2-wide silver ripples, exposed pebbles; the Bay of Fundy at low tide)
function seabedBase(ctx, t) {
  ctx.save(); clipTile(ctx);
  ctx.fillStyle = '#A38B78'; ctx.fillRect(0, 0, T64, T64);
  washes(ctx, t, 200, 3900, [[hex('#B9A08A'), 0.3], [hex('#7E6A60'), 0.26], [hex('#8E7E78'), 0.2]], 1.4, 3.4);
  // wet sheen pooling in the low ground: a broad cool film
  washes(ctx, t, 160, 3905, [[hex('#B7C9CE'), 0.22]], 0.9, 2);
  // ripple marks: offset rows of 2 A silver crests with a dark trough
  ctx.lineCap = 'round';
  for (let r = Math.floor((t.wy - 10) / 9); r * 9 < t.wy + 74; r++) {
    const y = r * 9 - t.wy;
    for (let k = Math.floor((t.wx - 40) / 30); k * 30 < t.wx + 70; k++) {
      if (tileHash(k, r, 3911) > 0.75) continue;
      const x = k * 30 + (r & 1) * 15 + (tileHash(k, r, 3912) - 0.5) * 8 - t.wx;
      const len = 16 + 14 * tileHash(k, r, 3913);
      ctx.strokeStyle = 'rgba(92,74,70,0.30)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x, y + 2); ctx.quadraticCurveTo(x + len / 2, y + 0.5, x + len, y + 2); ctx.stroke();
      ctx.strokeStyle = 'rgba(226,232,232,0.55)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(x + 1, y); ctx.quadraticCurveTo(x + len / 2, y - 1.5, x + len - 1, y); ctx.stroke();
    }
  }
  // exposed pebbles, a few barnacled stones, rockweed
  scatter(t, 18, 7, 3920, 4, (x, y, h, i, j) => {
    if (h > 0.4) return;
    pebble(ctx, x, y, 1.6 + h * 4, 1.2 + h * 2.6, '#D9CBBE', '#8C7A72', '#5A4A4A');
  });
  scatter(t, 60, 20, 3930, 14, (x, y, h, i, j) => {
    if (h > 0.3) return;
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * TAU, l = 5 + 4 * tileHash(i, k, 3931);
      ctx.strokeStyle = k & 1 ? '#6B6A3A' : '#8A7C3E'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + Math.cos(a) * l * 0.6 + 2, y + Math.sin(a) * l * 0.3, x + Math.cos(a) * l, y + Math.sin(a) * l * 0.5); ctx.stroke();
    }
  });
  ctx.restore();
}
registerGround(G.SEABED, { priority: 6, base: seabedBase });

// ═══ ROADS: GRAVEL, ASPHALT (§3: #ACA89C loose chips, then #647387 asphalt, 4 pale
//     kerb and 28-on/18-off centre stripe 3 wide along the actual road axis) ═══

function gravelBase(ctx, t) {
  ctx.save(); clipTile(ctx);
  ctx.fillStyle = '#ACA89C'; ctx.fillRect(0, 0, T64, T64);
  washes(ctx, t, 160, 4000, [[hex('#C8C3B6'), 0.3], [hex('#8A877E'), 0.22]], 1, 2.6);
  scatter(t, 6, 2.6, 4010, 3, (x, y, h, i, j) => {
    const k = tileHash(i, j, 4011);
    const lit = k < 0.33 ? '#E4E0D4' : k < 0.66 ? '#CFC6B4' : '#B8B8B8';
    const mid = k < 0.33 ? '#AFA99C' : k < 0.66 ? '#9E9483' : '#8C8E92';
    pebble(ctx, x, y, 1.1 + h * 1.5, 0.8 + h, lit, mid, '#6C6A66');
  });
  ctx.restore();
}
registerGround(G.GRAVEL, { priority: 18, base: gravelBase });

function asphaltBase(ctx, t) {
  ctx.save(); clipTile(ctx);
  ctx.fillStyle = '#647387'; ctx.fillRect(0, 0, T64, T64);
  washes(ctx, t, 180, 4100, [[hex('#7A889A'), 0.28], [hex('#4F5C6E'), 0.24]], 1, 2.6);
  // aggregate: a fine speckle, lit chips and dark voids
  scatter(t, 5, 2.4, 4110, 2, (x, y, h) => {
    if (h > 0.6) return;
    ctx.fillStyle = h < 0.3 ? 'rgba(200,210,222,0.22)' : 'rgba(30,36,50,0.22)';
    ctx.fillRect(x, y, 1.1, 1.1);
  });
  // tar seams and a patch now and then
  scatter(t, 80, 28, 4120, 40, (x, y, h, i, j) => {
    if (h > 0.4) return;
    ctx.strokeStyle = 'rgba(32,36,48,0.40)'; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x - 20, y); ctx.bezierCurveTo(x - 6, y - 6, x + 6, y + 8, x + 22, y + 2); ctx.stroke();
  });
  if (!t.fake) {
    const isA = (g) => g === G.ASPHALT;
    // 4 A pale kerb where the road meets other ground
    for (let k = 0; k < 4; k++) {
      const [dx, dy] = SIDES[k];
      if (isA(t.at(dx, dy))) continue;
      ctx.fillStyle = '#D9DCD6';
      if (k === 0) ctx.fillRect(0, 0, T64, 4); else if (k === 1) ctx.fillRect(60, 0, 4, T64); else if (k === 2) ctx.fillRect(0, 60, T64, 4); else ctx.fillRect(0, 0, 4, T64);
      ctx.fillStyle = 'rgba(30,36,50,0.25)';
      if (k === 0) ctx.fillRect(0, 4, T64, 1.5); else if (k === 1) ctx.fillRect(58.5, 0, 1.5, T64); else if (k === 2) ctx.fillRect(0, 58.5, T64, 1.5); else ctx.fillRect(4, 0, 1.5, T64);
    }
    // the centre stripe along the road's axis, phased in world space (28 on, 18 off)
    const run = (dx, dy) => { let n = 0; while (n < 6 && isA(t.at(dx * (n + 1), dy * (n + 1)))) n++; return n; };
    const hz = run(-1, 0) + run(1, 0), vt = run(0, -1) + run(0, 1);
    if (hz !== vt) {
      const horizontal = hz > vt;
      const [r0, r1] = runExtent(t, G.ASPHALT, horizontal);
      const c = (r0 + r1) / 2 - (horizontal ? t.wy : t.wx);
      if (c > -4 && c < 68) {
        ctx.fillStyle = '#F2E6B8';
        const s0 = horizontal ? t.wx : t.wy;
        for (let k = Math.floor(s0 / 46) - 1; k * 46 < s0 + 64; k++) {
          const a = k * 46 - s0;
          if (horizontal) ctx.fillRect(a, c - 1.5, 28, 3); else ctx.fillRect(c - 1.5, a, 3, 28);
        }
      }
    }
  }
  ctx.restore();
}
registerGround(G.ASPHALT, { priority: 22, base: asphaltBase });

// ═══ PAVING: PLAZA, WHITEWASH, CARPET (§3: #DE9368 clay pavers 32×22 with 3 clipped
//     corners; #F6EBD8 lime lanes with sparse blue sill shadows; Cannes #C83346 velvet,
//     4 brass welt) ═══

function plazaBase(ctx, t) {
  ctx.save(); clipTile(ctx);
  const mor = rk(t) === 'morocco';
  ctx.fillStyle = mor ? '#B26E50' : '#B87656'; ctx.fillRect(0, 0, T64, T64);   // the joint
  const tones = mor ? ['#E39A6E', '#DE9368', '#D78B62', '#E8A378', '#D98E66'] : ['#DE9368', '#E29C70', '#D88B62', '#E6A27A', '#D3875E'];
  for (let r = Math.floor(t.wy / 22); r * 22 < t.wy + 64; r++) {
    const y = r * 22 - t.wy, off = (r & 1) * 16;
    for (let k = Math.floor((t.wx - off) / 32) - 1; k * 32 + off < t.wx + 64; k++) {
      const x = k * 32 + off - t.wx;
      const c = 3, w = 30.5, h = 20.5;
      ctx.fillStyle = tones[Math.floor(tileHash(k, r, 4201) * tones.length)];
      // three clipped corners (the fourth stays square: a hand-cut tile)
      const sq = Math.floor(tileHash(k, r, 4202) * 4);
      ctx.beginPath();
      ctx.moveTo(x + (sq === 0 ? 0 : c), y); ctx.lineTo(x + w - (sq === 1 ? 0 : c), y); ctx.lineTo(x + w, y + (sq === 1 ? 0 : c));
      ctx.lineTo(x + w, y + h - (sq === 2 ? 0 : c)); ctx.lineTo(x + w - (sq === 2 ? 0 : c), y + h); ctx.lineTo(x + (sq === 3 ? 0 : c), y + h);
      ctx.lineTo(x, y + h - (sq === 3 ? 0 : c)); ctx.lineTo(x, y + (sq === 0 ? 0 : c)); ctx.closePath(); ctx.fill();
      // a whisper of a lit upper edge and a fired darker lower edge
      ctx.fillStyle = 'rgba(255,226,190,0.22)'; ctx.fillRect(x + c, y + 0.5, w - 2 * c, 1.5);
      ctx.fillStyle = 'rgba(120,56,40,0.14)'; ctx.fillRect(x + c, y + h - 2, w - 2 * c, 1.5);
    }
  }
  washes(ctx, t, 220, 4210, [[hex('#F5C49A'), 0.12], [hex('#9A5842'), 0.08]], 1.4, 3);
  if (mor) {
    // a zellige band where the plaza meets a wall or ends: green, white and blue lozenges
    for (let k = 0; k < 4; k++) {
      const [dx, dy] = SIDES[k];
      const n = t.at(dx, dy);
      if (n !== G.WALL && n !== G.INWALL) continue;
      ctx.save(); ctx.translate(32, 32); ctx.rotate(k * Math.PI / 2); ctx.translate(-32, -32);
      ctx.fillStyle = '#F7E8C8'; ctx.fillRect(0, 0, T64, 9);
      for (let q = 0; q < 8; q++) {
        ctx.fillStyle = q % 3 === 0 ? '#197E82' : q % 3 === 1 ? '#2E5C9A' : '#2F8A57';
        ctx.beginPath(); ctx.moveTo(q * 8 + 4, 1); ctx.lineTo(q * 8 + 7.5, 4.5); ctx.lineTo(q * 8 + 4, 8); ctx.lineTo(q * 8 + 0.5, 4.5); ctx.closePath(); ctx.fill();
      }
      ctx.restore();
    }
  }
  ctx.restore();
}
// Barcelona's squares are panot like its streets; everywhere else the terracotta plaza
registerGround(G.PLAZA, { priority: 40, base: (ctx, t) => (rk(t) === 'iberia' && townOf(t) === 'barcelona' ? panotPaving(ctx, t) : plazaBase(ctx, t)) });

function whitewashBase(ctx, t) {
  ctx.save(); clipTile(ctx);
  ctx.fillStyle = '#F6EBD8'; ctx.fillRect(0, 0, T64, T64);
  washes(ctx, t, 150, 4300, [[hex('#FFF9EE'), 0.4], [hex('#E2D3BE'), 0.2]], 1, 2.4);
  // a lane of lime-washed stone with a pebble-mosaic spine down the middle (Frigiliana, the Kasbah)
  const isL = (g) => g === G.WHITEWASH;
  const hz = isL(t.at(-1, 0)) || isL(t.at(1, 0)), vt = isL(t.at(0, -1)) || isL(t.at(0, 1));
  ctx.strokeStyle = 'rgba(180,160,140,0.35)'; ctx.lineWidth = 1.3;
  scatter(t, 22, 7, 4310, 12, (x, y, h, i, j) => {
    blob(ctx, x, y, 9 + 3 * h, 6, i, j, 4311, 0.8, 0.18);
    ctx.stroke();
  });
  if (!t.fake && (hz !== vt)) {
    // river pebbles set on edge in a narrow spine, grey on cream
    for (let k = 0; k < 12; k++) {
      const s = k * 5.5 + 2.5, o = (tileHash(t.x, t.y * 13 + k, 4320) - 0.5) * 2;
      const x = vt ? 32 + o : s, y = vt ? s : 32 + o;
      ctx.fillStyle = k & 1 ? '#8E8A86' : '#6E6C70';
      ctx.beginPath(); ctx.ellipse(x, y, vt ? 3.2 : 1.4, vt ? 1.4 : 3.2, 0, 0, TAU); ctx.fill();
    }
  }
  // sparse blue sill shadows: cool shade along the foot of a wall to the north or east
  if (!t.fake) {
    if (groundSolidish(t.at(0, -1))) {
      const gr = ctx.createLinearGradient(0, 0, 0, 14);
      gr.addColorStop(0, 'rgba(98,134,196,0.34)'); gr.addColorStop(1, 'rgba(98,134,196,0)');
      ctx.fillStyle = gr; ctx.fillRect(0, 0, T64, 14);
    }
    if (groundSolidish(t.at(1, 0))) {
      const gr = ctx.createLinearGradient(64, 0, 54, 0);
      gr.addColorStop(0, 'rgba(98,134,196,0.24)'); gr.addColorStop(1, 'rgba(98,134,196,0)');
      ctx.fillStyle = gr; ctx.fillRect(54, 0, 10, T64);
    }
  }
  ctx.restore();
}
registerGround(G.WHITEWASH, { priority: 40, base: whitewashBase });

function carpetBase(ctx, t) {
  ctx.save(); clipTile(ctx);
  const isC = (g) => g === G.CARPET;
  ctx.fillStyle = '#C83346'; ctx.fillRect(0, 0, T64, T64);
  // velvet: the nap catches light in long soft lanes along the carpet
  const hz = isC(t.at(-1, 0)) || isC(t.at(1, 0));
  washes(ctx, t, 140, 4400, [[hex('#E2546A'), 0.3], [hex('#8E1C30'), 0.3]], 0.8, 1.8);
  for (let k = 0; k < 6; k++) {
    const p = 6 + k * 10 + (tileHash(t.x, k, 4401) - 0.5) * 4;
    ctx.fillStyle = k & 1 ? 'rgba(255,140,150,0.08)' : 'rgba(90,10,30,0.08)';
    if (hz) ctx.fillRect(0, p, T64, 5); else ctx.fillRect(p, 0, 5, T64);
  }
  // the 4 A brass welt on the exposed sides, with its shadow on the stone
  for (let k = 0; k < 4; k++) {
    const [dx, dy] = SIDES[k];
    if (isC(t.at(dx, dy))) continue;
    ctx.save(); ctx.translate(32, 32); ctx.rotate(k * Math.PI / 2); ctx.translate(-32, -32);
    ctx.fillStyle = '#B76B2B'; ctx.fillRect(0, 2, T64, 4);
    ctx.fillStyle = '#FFCE58'; ctx.fillRect(0, 2, T64, 2.2);
    ctx.fillStyle = '#F6DC8E'; ctx.fillRect(0, 2, T64, 0.9);
    ctx.fillStyle = 'rgba(90,10,30,0.3)'; ctx.fillRect(0, 6, T64, 2);
    ctx.restore();
  }
  ctx.restore();
}
registerGround(G.CARPET, { priority: 45, base: carpetBase });

// ═══ DECKS: BRIDGE_H, BRIDGE_V, PIER (§3: planks across travel, pitch 15, 2 gaps,
//     bolts every other board, 5 edge beam and visible underside; docks weather to #987359) ═══

/** What lies under a deck tile: water unless a neighbour says otherwise. */
function underDeck(t) {
  for (const [dx, dy] of SIDES) { const g = t.at(dx, dy); if (g === G.GORGE) return G.GORGE; }
  return G.WATER;
}
function paintUnder(ctx, t, under) {
  const b = groundBaseOf(under);
  if (b) b(ctx, asMaterial(t, under));
  else { ctx.fillStyle = '#248BB0'; ctx.fillRect(0, 0, T64, T64); }
}
/** Any registered ground painter (terrain.js or shores.js), for drawing what lies beneath. */
const groundBaseOf = (g) => { const a = artGround(g); return a ? a.base : null; };
const remember = (g, base) => base;

function plankDeck(ctx, t, horizontalTravel, x0, y0, x1, y1, pal, seed) {
  // planks run across the direction of travel: pitch 15 (13 board + 2 gap)
  const along = horizontalTravel ? x1 - x0 : y1 - y0;
  const s0 = horizontalTravel ? t.wx + x0 : t.wy + y0;
  const k0 = Math.floor(s0 / 15) - 1, k1 = Math.floor((s0 + along) / 15) + 1;
  for (let k = k0; k <= k1; k++) {
    const a = k * 15 - (horizontalTravel ? t.wx : t.wy);
    const tone = pal.tones[Math.floor(tileHash(k, seed, 4501) * pal.tones.length)];
    const gr = horizontalTravel ? ctx.createLinearGradient(a, 0, a + 13, 0) : ctx.createLinearGradient(0, a, 0, a + 13);
    gr.addColorStop(0, pal.lit); gr.addColorStop(0.3, tone); gr.addColorStop(1, mixHex(tone, pal.dark, 0.35));
    ctx.fillStyle = gr;
    if (horizontalTravel) ctx.fillRect(a, y0, 13, y1 - y0); else ctx.fillRect(x0, a, x1 - x0, 13);
    // grain: two tapered arcs per board
    ctx.strokeStyle = pal.grain; ctx.lineWidth = 1; ctx.lineCap = 'round';
    for (let q = 0; q < 2; q++) {
      const u = 0.2 + 0.55 * tileHash(k, q, 4502), w = 14 + 12 * tileHash(k, q, 4503);
      ctx.beginPath();
      if (horizontalTravel) { const yy = y0 + (y1 - y0) * u; ctx.moveTo(a + 4, yy); ctx.quadraticCurveTo(a + 7, yy + w / 2, a + 5, yy + w); }
      else { const xx = x0 + (x1 - x0) * u; ctx.moveTo(xx, a + 4); ctx.quadraticCurveTo(xx + w / 2, a + 7, xx + w, a + 5); }
      ctx.stroke();
    }
    // bolts on every other board, near each beam
    if (k & 1) {
      ctx.fillStyle = '#5A4A48';
      for (const e of [0.12, 0.88]) {
        if (horizontalTravel) { ctx.beginPath(); ctx.arc(a + 6.5, y0 + (y1 - y0) * e, 1.3, 0, TAU); ctx.fill(); }
        else { ctx.beginPath(); ctx.arc(x0 + (x1 - x0) * e, a + 6.5, 1.3, 0, TAU); ctx.fill(); }
      }
    }
  }
}
const BRIDGE_PAL = { lit: '#FFD28C', tones: ['#BC7546', '#C27C4C', '#B56F43', '#C8834F'], dark: '#754039', grain: 'rgba(117,64,57,0.30)' };
const DOCK_PAL = { lit: '#C9AE8E', tones: ['#987359', '#A07B60', '#8F6C55', '#A5856A'], dark: '#5E4A44', grain: 'rgba(80,60,52,0.30)' };
function bridgeBase(ctx, t) {
  ctx.save(); clipTile(ctx);
  const hz = t.g === G.BRIDGE_H;
  paintUnder(ctx, t, underDeck(t));
  // the deck spans the whole tile along travel, 52 A across, with 5 A edge beams
  const a0 = 6, a1 = 58;
  // shadow of the deck on the water (to the lower right), and the visible underside
  ctx.fillStyle = 'rgba(16,40,70,0.30)';
  if (hz) ctx.fillRect(0, a1, T64, 6); else ctx.fillRect(a1, 4, 6, T64);
  if (hz) plankDeck(ctx, t, false, 0, a0, T64, a1, BRIDGE_PAL, t.y); else plankDeck(ctx, t, true, a0, 0, a1, T64, BRIDGE_PAL, t.x);
  ctx.fillStyle = '#8A4E3A';
  if (hz) { ctx.fillRect(0, a0 - 5, T64, 5); ctx.fillRect(0, a1, T64, 5); } else { ctx.fillRect(a0 - 5, 0, 5, T64); ctx.fillRect(a1, 0, 5, T64); }
  ctx.fillStyle = '#E2A36A';
  if (hz) { ctx.fillRect(0, a0 - 5, T64, 1.6); ctx.fillRect(0, a1, T64, 1.6); } else { ctx.fillRect(a0 - 5, 0, 1.6, T64); ctx.fillRect(a1, 0, 1.6, T64); }
  // the underside: a dark fascia below the near beam
  ctx.fillStyle = '#4E3030';
  if (hz) ctx.fillRect(0, a1 + 5, T64, 2.5);
  ctx.restore();
}
registerGround(G.BRIDGE_H, { priority: 50, base: remember(G.BRIDGE_H, bridgeBase) });
registerGround(G.BRIDGE_V, { priority: 50, base: remember(G.BRIDGE_V, bridgeBase) });

function pierBase(ctx, t) {
  ctx.save(); clipTile(ctx);
  const isP = (g) => g === G.PIER || g === G.BRIDGE_H || g === G.BRIDGE_V;
  const under = underDeck(t);
  const open = [0, 1, 2, 3].map((k) => !isP(t.at(SIDES[k][0], SIDES[k][1])) && (isWaterG(t.at(SIDES[k][0], SIDES[k][1])) || t.at(SIDES[k][0], SIDES[k][1]) === G.GORGE));
  const x0 = open[3] ? 4 : 0, x1 = open[1] ? 60 : 64, y0 = open[0] ? 4 : 0, y1 = open[2] ? 56 : 64;
  if (open.some(Boolean)) paintUnder(ctx, t, under);
  // which way the boards run: across the pier's long axis
  const run = (dx, dy) => { let n = 0; while (n < 6 && isP(t.at(dx * (n + 1), dy * (n + 1)))) n++; return n; };
  const hzTravel = run(-1, 0) + run(1, 0) >= run(0, -1) + run(0, 1);
  if (open[2]) { ctx.fillStyle = 'rgba(16,40,70,0.32)'; ctx.fillRect(x0 + 4, y1, x1 - x0, 8); }
  plankDeck(ctx, t, hzTravel, x0, y0, x1, y1, DOCK_PAL, hzTravel ? t.y : t.x);
  // weathering: salt-bleached washes and a dark stain at the boards' ends
  washes(ctx, t, 140, 4510, [[hex('#D9C7B0'), 0.2], [hex('#5E4A44'), 0.14]], 0.8, 2);
  // the visible underside and the posts where the deck stands over water
  if (open[2]) {
    ctx.fillStyle = '#4A3A38'; ctx.fillRect(x0, y1, x1 - x0, 5);
    ctx.fillStyle = '#7A6252'; ctx.fillRect(x0, y1, x1 - x0, 1.5);
    for (const px of [x0 + 6, x1 - 10]) {
      ctx.fillStyle = '#5A4640'; ctx.fillRect(px, y1 + 3, 5, 6);
      ctx.fillStyle = 'rgba(220,244,240,0.5)'; ctx.beginPath(); ctx.ellipse(px + 2.5, y1 + 8.5, 4.5, 1.2, 0, 0, TAU); ctx.fill();
    }
  }
  for (const k of [1, 3]) if (open[k]) {
    const x = k === 1 ? x1 : x0 - 4;
    ctx.fillStyle = k === 1 ? '#4A3A38' : '#8A6E5E'; ctx.fillRect(x, y0, 4, y1 - y0);
  }
  ctx.restore();
}
registerGround(G.PIER, { priority: 50, base: remember(G.PIER, pierBase) });

// WATERFALL (§3: five tapered ribbons per tile over dark blue, broken bright strands
// falling 48 A/s, white elliptical boil 14 A deep)
function fallBase(ctx, t) {
  ctx.save(); clipTile(ctx);
  const gr = ctx.createLinearGradient(0, 0, 0, T64);
  gr.addColorStop(0, '#2A5E86'); gr.addColorStop(1, '#1E4A72');
  ctx.fillStyle = gr; ctx.fillRect(0, 0, T64, T64);
  for (let k = 0; k < 5; k++) {
    const x = 6 + k * 12.5 + (tileHash(t.x, k, 4601) - 0.5) * 4, w = 7 + 3 * tileHash(t.x, k, 4602);
    const rg = ctx.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
    rg.addColorStop(0, 'rgba(152,244,223,0.10)'); rg.addColorStop(0.4, 'rgba(200,250,240,0.45)'); rg.addColorStop(1, 'rgba(57,185,189,0.15)');
    ctx.fillStyle = rg;
    ctx.beginPath(); ctx.moveTo(x - w / 2, 0); ctx.lineTo(x + w / 2, 0); ctx.lineTo(x + w / 2 - 1.5, T64); ctx.lineTo(x - w / 2 + 1.5, T64); ctx.closePath(); ctx.fill();
  }
  // the rocky lip it pours over, where the tile above is not water
  if (!t.fake && !isWaterG(t.at(0, -1))) {
    ctx.fillStyle = '#5E6A7C'; ctx.fillRect(0, 0, T64, 5);
    ctx.fillStyle = '#F2FFFC'; ctx.fillRect(0, 5, T64, 2.5);
  }
  if (!t.fake && isWaterG(t.at(0, 1)) && t.at(0, 1) !== G.WATERFALL) {
    // the boil at the foot
    ctx.fillStyle = 'rgba(255,253,242,0.85)';
    ctx.beginPath(); ctx.ellipse(32, 60, 34, 7, 0, 0, TAU); ctx.fill();
  }
  ctx.restore();
}
registerGround(G.WATERFALL, {
  priority: 0, base: remember(G.WATERFALL, fallBase),
  animate: {
    fps: 12, frames: 8, variants: 3,
    draw(ctx, t, f, v) {
      // bright broken strands slide down 32 A per 8 frames at 12 fps = 48 A/s, period 32 A
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, 64, 64); ctx.clip();
      ctx.lineCap = 'round';
      for (let k = 0; k < 5; k++) {
        const x = 6 + k * 12.5 + (tileHash(v, k, 4610) - 0.5) * 4;
        for (let s = -1; s < 3; s++) {
          const y = s * 32 + (f / 8) * 32 + tileHash(v, k * 3 + s, 4611) * 14;
          ctx.strokeStyle = 'rgba(242,255,252,0.80)'; ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.moveTo(x + (tileHash(k, s, 4612) - 0.5) * 3, y); ctx.lineTo(x + (tileHash(k, s, 4613) - 0.5) * 3, y + 9 + 6 * tileHash(v, k, 4614)); ctx.stroke();
        }
      }
      ctx.restore();
    },
  },
});

// ═══ GLASS (§3: "a tiny distant city below and one continuous reflected sky") ═══
function glassBase(ctx, t) {
  ctx.save(); clipTile(ctx);
  // the city 340 m below: a dusky street grid, blocks of roofs, specks of cars, the lake to the south
  ctx.fillStyle = '#4C5C6E'; ctx.fillRect(0, 0, T64, T64);
  const B = 26; // a city block at this distance
  for (let j = Math.floor(t.wy / B) - 1; j * B < t.wy + 64; j++) for (let i = Math.floor(t.wx / B) - 1; i * B < t.wx + 64; i++) {
    const x = i * B - t.wx + 3, y = j * B - t.wy + 3;
    const lake = vnoise(i * B, j * B, 300, 4701) > 0.64;
    if (lake) { ctx.fillStyle = '#3C6A86'; ctx.fillRect(x - 3, y - 3, B, B); continue; }
    const park = tileHash(i, j, 4702) < 0.12;
    ctx.fillStyle = park ? '#5E8A5E' : ['#8A8E96', '#9C8C80', '#7E8894', '#A8A29A'][Math.floor(tileHash(i, j, 4703) * 4)];
    ctx.fillRect(x, y, B - 6, B - 6);
    if (!park) {
      // two or three buildings per block, each with a lit roof and a dark south edge
      for (let q = 0; q < 3; q++) {
        const bx = x + 1 + tileHash(i * 3 + q, j, 4704) * 12, by = y + 1 + tileHash(i, j * 3 + q, 4705) * 12, bw = 4 + tileHash(q, i + j, 4706) * 5;
        ctx.fillStyle = 'rgba(30,36,50,0.35)'; ctx.fillRect(bx + 1, by + 1, bw, bw);
        ctx.fillStyle = 'rgba(230,232,236,0.45)'; ctx.fillRect(bx, by, bw, bw);
      }
    }
    // a car or two on the street
    if (tileHash(i, j, 4707) < 0.5) { ctx.fillStyle = tileHash(i, j, 4708) < 0.5 ? '#E2C35A' : '#D8DEE8'; ctx.fillRect(x + B - 5, y + 6 + tileHash(i, j, 4709) * 12, 1.4, 2.4); }
  }
  // haze over the distance (the drop is long)
  ctx.fillStyle = 'rgba(176,206,226,0.30)'; ctx.fillRect(0, 0, T64, T64);
  // one continuous reflected sky across the whole floor: a broad diagonal band
  const u = ((t.wx + t.wy) % 640 + 640) % 640;
  const gr = ctx.createLinearGradient(-u, -u, 640 - u, 640 - u);
  gr.addColorStop(0, 'rgba(203,233,255,0.04)'); gr.addColorStop(0.35, 'rgba(203,233,255,0.30)'); gr.addColorStop(0.5, 'rgba(203,233,255,0.12)'); gr.addColorStop(1, 'rgba(203,233,255,0.04)');
  ctx.fillStyle = gr; ctx.fillRect(0, 0, T64, T64);
  // panel frames: 3 A brushed steel on the tile seams, joined across the floor
  ctx.fillStyle = '#82A5B0'; ctx.fillRect(0, 0, T64, 3); ctx.fillRect(0, 0, 3, T64);
  ctx.fillStyle = '#F0FAF5'; ctx.fillRect(0, 0, T64, 1); ctx.fillRect(0, 0, 1, T64);
  ctx.fillStyle = 'rgba(52,79,104,0.35)'; ctx.fillRect(0, 3, T64, 1.2); ctx.fillRect(3, 0, 1.2, T64);
  ctx.restore();
}
registerGround(G.GLASS, { priority: 45, base: glassBase });

// ═══ CAVE, POOL, GORGE, VOID (§3: #545464 faceted stone with #877B81 high route; black
//     pool #13283C, 3 broken turquoise rim, crossable surface ripple; gorge recedes rust
//     to #554154 with a thin distant river; catwalk void #131F38, miniature court at 18 %) ═══

function caveBase(ctx, t) {
  ctx.save(); clipTile(ctx);
  ctx.fillStyle = '#545464'; ctx.fillRect(0, 0, T64, T64);
  washes(ctx, t, 180, 4800, [[hex('#6C6676'), 0.3], [hex('#3A3A48'), 0.3]], 1.2, 3);
  // facets: low worn plates, each lit along its upper-left edge
  scatter(t, 22, 8, 4810, 16, (x, y, h, i, j) => {
    const r = 8 + 6 * h;
    blob(ctx, x, y, r, 5 + (h > 0.5 ? 1 : 0), i, j, 4811, 0.75);
    ctx.fillStyle = tileHash(i, j, 4812) < 0.5 ? 'rgba(135,123,129,0.30)' : 'rgba(40,40,54,0.22)'; ctx.fill();
    ctx.strokeStyle = 'rgba(30,30,42,0.35)'; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.strokeStyle = 'rgba(170,160,168,0.25)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x - r * 0.8, y - r * 0.1); ctx.lineTo(x - r * 0.2, y - r * 0.6); ctx.stroke();
  });
  // the high route: where feet go (away from walls) the stone is paler and smoother
  if (!t.fake) {
    const nb = nbCache(t, groundSolidish, nbCv);
    paintField(ctx, t, (px, py, o) => {
      const d = sdist(nb, px, py);
      const a = smooth(10, 40, d) * 0.45 * (0.6 + 0.4 * vnoise(t.wx + px, t.wy + py, 50, 4820));
      o[0] = 0x87; o[1] = 0x7B; o[2] = 0x81; o[3] = a * 255;
    });
    // damp occlusion along the foot of the walls
    paintField(ctx, t, (px, py, o) => {
      const d = sdist(nb, px, py);
      o[0] = 20; o[1] = 20; o[2] = 34; o[3] = (1 - smooth(0, 14, d)) * 0.45 * 255;
    });
  }
  ctx.restore();
}
const nbCv = new Uint8Array(25);
registerGround(G.CAVE, { priority: 12, base: caveBase });

function poolBase(ctx, t) {
  ctx.save(); clipTile(ctx);
  ctx.fillStyle = '#13283C'; ctx.fillRect(0, 0, T64, T64);
  washes(ctx, t, 140, 4900, [[hex('#1E3C54'), 0.4], [hex('#0A1826'), 0.3]], 0.8, 2);
  // a few drowned stones under the black water: it is crossable, but not deep
  scatter(t, 30, 11, 4910, 8, (x, y, h) => {
    if (h > 0.4) return;
    ctx.fillStyle = 'rgba(80,110,120,0.22)'; ctx.beginPath(); ctx.ellipse(x, y, 5 + h * 6, 3 + h * 3, 0, 0, TAU); ctx.fill();
  });
  // the 3 A broken turquoise rim where the pool meets stone
  if (!t.fake) {
    for (let k = 0; k < 4; k++) {
      const [dx, dy] = SIDES[k];
      if (t.at(dx, dy) === G.POOL) continue;
      ctx.save(); ctx.translate(32, 32); ctx.rotate(k * Math.PI / 2); ctx.translate(-32, -32);
      const [a, b, o] = sideSeed(t, k);
      for (let s = 0; s < 64; s += 2) {
        const n = vnoise(s + a * 64 + b * 41, o * 97, 10, 4920);
        if (n < 0.38) continue;
        ctx.fillStyle = 'rgba(73,214,197,0.75)'; ctx.fillRect(s, 1, 2.2, 3);
      }
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(0, 4, T64, 3);
      ctx.restore();
    }
  }
  ctx.restore();
}
registerGround(G.POOL, {
  priority: 4, base: poolBase,
  // a slow surface ripple (two arcs) so the pool reads as liquid you can wade
  animate: {
    fps: 6, frames: 12, variants: 3,
    draw(ctx, t, f, v) {
      const ph = f / 12;
      const x = 18 + v * 14, y = 22 + v * 9, r = 4 + ph * 14;
      ctx.strokeStyle = 'rgba(120,220,210,' + (0.32 * (1 - ph)).toFixed(3) + ')'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.42, 0, 0, TAU); ctx.stroke();
      const r2 = 4 + ((ph + 0.5) % 1) * 14;
      ctx.strokeStyle = 'rgba(120,220,210,' + (0.32 * (1 - ((ph + 0.5) % 1))).toFixed(3) + ')';
      ctx.beginPath(); ctx.ellipse(64 - x, 64 - y, r2, r2 * 0.42, 0, 0, TAU); ctx.stroke();
    },
  },
});

const nbGo = new Uint8Array(25);
export function gorgeBase(ctx, t) {
  ctx.save(); clipTile(ctx);
  // depth below the walkway: measured from the nearest non-gorge ground
  const nb = nbCache(t, (g) => g !== G.GORGE && !isWaterG(g), nbGo);
  const RUST = hex('#B5643E'), DEEP = hex('#554154');
  paintField(ctx, t, (px, py, o) => {
    const d = Math.min(128, sdist(nb, px, py));
    const u = smooth(0, 120, d) * 0.85 + vnoise(t.wx + px, t.wy + py, 70, 5001) * 0.15;
    for (let c = 0; c < 3; c++) o[c] = RUST[c] + (DEEP[c] - RUST[c]) * u;
    o[3] = 255;
  });
  // receding strata: horizontal ledges that thin and fade with depth
  ctx.lineCap = 'round';
  for (let r = Math.floor((t.wy - 8) / 13); r * 13 < t.wy + 72; r++) {
    const y = r * 13 - t.wy;
    for (let k = Math.floor((t.wx - 40) / 36); k * 36 < t.wx + 64; k++) {
      if (tileHash(k, r, 5010) > 0.55) continue;
      const x = k * 36 + tileHash(k, r, 5011) * 18 - t.wx, len = 14 + 20 * tileHash(k, r, 5012);
      const d = sdist(nb, x, y), fade = 1 - smooth(10, 110, d);
      if (fade < 0.08) continue;
      ctx.strokeStyle = 'rgba(255,200,150,' + (0.3 * fade).toFixed(3) + ')'; ctx.lineWidth = 1.4 * fade + 0.4;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + len, y + 1); ctx.stroke();
      ctx.strokeStyle = 'rgba(40,24,36,' + (0.35 * fade).toFixed(3) + ')';
      ctx.beginPath(); ctx.moveTo(x + 1, y + 2); ctx.lineTo(x + len, y + 3); ctx.stroke();
    }
  }
  // Caminito maps its river as one row of WATER at the foot of the cliffs.
  // Keep the gorge floor underneath and run a single narrow channel along it.
  if (t.g === G.WATER) {
    ctx.beginPath();
    for (let x = -8; x <= T64 + 8; x += 4) {
      const u = t.wx + x;
      const y = 30 + (vnoise(u, 0, 150, 5021) - 0.5) * 38 + (vnoise(u, 0, 40, 5022) - 0.5) * 9;
      if (x === -8) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.lineJoin = 'round';
    for (const [width, colour] of [[14, 'rgba(61,37,53,0.45)'], [8, '#365266'], [5, '#679BA6'], [1.4, '#ABCEC7']]) {
      ctx.strokeStyle = colour; ctx.lineWidth = width; ctx.stroke();
    }
  }
  // a crisp near lip where walkable ground ends above the drop
  if (!t.fake && !groundSolidish(t.at(0, -1)) && t.at(0, -1) !== G.GORGE) {
    ctx.fillStyle = '#3A2830'; ctx.fillRect(0, 0, T64, 3);
    const gr = ctx.createLinearGradient(0, 3, 0, 16);
    gr.addColorStop(0, 'rgba(40,24,36,0.4)'); gr.addColorStop(1, 'rgba(40,24,36,0)');
    ctx.fillStyle = gr; ctx.fillRect(0, 3, T64, 13);
  }
  ctx.restore();
}
registerGround(G.GORGE, { priority: 1, base: gorgeBase });

/** Bounding box (tiles) of every tile with code g in the map, cached per world. */
const bboxes = new WeakMap();
function codeBox(world, g) {
  let m = bboxes.get(world);
  if (!m) { m = new Map(); bboxes.set(world, m); }
  if (m.has(g)) return m.get(g);
  let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
  if (world && world.w <= 128) for (let y = 0; y < world.h; y++) for (let x = 0; x < world.w; x++) if (world.groundAt(x, y) === g) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  const b = x1 < 0 ? null : { x0, y0, x1, y1 };
  m.set(g, b);
  return b;
}
function voidBase(ctx, t) {
  ctx.save(); clipTile(ctx);
  ctx.fillStyle = '#131F38'; ctx.fillRect(0, 0, T64, T64);
  // the court far below: a miniature maple floor at 18 % contrast, centred under the void
  const b = t.world ? codeBox(t.world, G.VOID) : null;
  if (b) {
    const cx = ((b.x0 + b.x1 + 1) / 2) * T64 - t.wx, cy = ((b.y0 + b.y1 + 1) / 2) * T64 - t.wy;
    const W = Math.min(560, (b.x1 - b.x0 + 1) * T64 * 0.55), H = W * 0.53;
    ctx.fillStyle = 'rgba(188,128,77,0.18)'; ctx.fillRect(cx - W / 2, cy - H / 2, W, H);
    ctx.strokeStyle = 'rgba(255,245,216,0.16)'; ctx.lineWidth = 2;
    ctx.strokeRect(cx - W / 2, cy - H / 2, W, H);
    ctx.beginPath(); ctx.moveTo(cx, cy - H / 2); ctx.lineTo(cx, cy + H / 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, H * 0.16, 0, TAU); ctx.stroke();
    for (const s of [-1, 1]) {
      ctx.fillStyle = 'rgba(163,70,67,0.16)'; ctx.fillRect(cx + s * W / 2 - (s > 0 ? W * 0.19 : 0), cy - H * 0.16, W * 0.19, H * 0.32);
      ctx.beginPath(); ctx.arc(cx + s * (W / 2 - W * 0.05), cy, H * 0.42, s > 0 ? Math.PI * 0.6 : -Math.PI * 0.4, s > 0 ? Math.PI * 1.4 : Math.PI * 0.4); ctx.stroke();
    }
    // the rows of seats around it, dim
    ctx.strokeStyle = 'rgba(84,92,115,0.25)'; ctx.lineWidth = 3;
    for (let k = 1; k <= 3; k++) ctx.strokeRect(cx - W / 2 - k * 14, cy - H / 2 - k * 14, W + k * 28, H + k * 28);
  }
  // depth haze (the drop is long) and a crisp near lip under walkable ground
  ctx.fillStyle = 'rgba(19,31,56,0.35)'; ctx.fillRect(0, 0, T64, T64);
  if (!t.fake && !groundSolidish(t.at(0, -1))) {
    ctx.fillStyle = '#5A6478'; ctx.fillRect(0, 0, T64, 2.5);
    const gr = ctx.createLinearGradient(0, 2.5, 0, 14);
    gr.addColorStop(0, 'rgba(0,0,10,0.5)'); gr.addColorStop(1, 'rgba(0,0,10,0)');
    ctx.fillStyle = gr; ctx.fillRect(0, 2.5, T64, 11.5);
  }
  ctx.restore();
}
registerGround(G.VOID, { priority: 1, base: voidBase });

// ═══ THE ARENA AND ITS TUNNELS: HARDWOOD, PAINT, CONCRETE, GRATE, STANDS, SERVICE ═══

function hardwoodBase(ctx, t) {
  ctx.save(); clipTile(ctx);
  ctx.fillStyle = '#C88E58'; ctx.fillRect(0, 0, T64, T64);
  // horizontal 13 A boards with staggered ends
  for (let r = Math.floor(t.wy / 13); r * 13 < t.wy + 64; r++) {
    const y = r * 13 - t.wy;
    const pitch = 96 + Math.floor(tileHash(r, 0, 5101) * 80), off = Math.floor(tileHash(r, 1, 5102) * pitch);
    for (let k = Math.floor((t.wx - off) / pitch) - 1; k * pitch + off < t.wx + 64; k++) {
      const x = k * pitch + off - t.wx;
      const v = tileHash(r, k, 5103);
      ctx.fillStyle = mixHex('#BC804D', '#DAAA70', 0.25 + v * 0.55);
      ctx.fillRect(x + 0.6, y + 0.6, pitch - 1.2, 11.8);
      ctx.strokeStyle = 'rgba(140,84,46,0.18)'; ctx.lineWidth = 1;
      const sx = x + tileHash(r, k, 5104) * pitch * 0.6;
      ctx.beginPath(); ctx.moveTo(sx, y + 4 + v * 4); ctx.quadraticCurveTo(sx + 20, y + 2 + v * 4, sx + 40, y + 5 + v * 4); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(110,60,34,0.28)'; ctx.fillRect(0, y, T64, 0.8);
  }
  // broad, low-contrast shifts beneath the banks of lights (a soft sheen, no hot spot)
  washes(ctx, t, 260, 5110, [[hex('#F2CC94'), 0.16], [hex('#9E6A3E'), 0.10]], 2, 3.6);
  courtLines(ctx, t, G.HARDWOOD);
  ctx.restore();
}
/** A 4 A #FFF5D8 rule only where the court meets other ground (§3). */
function courtLines(ctx, t, me) {
  if (t.fake) return;
  ctx.fillStyle = '#FFF5D8';
  for (let k = 0; k < 4; k++) {
    const [dx, dy] = SIDES[k];
    const n = t.at(dx, dy);
    if (n === me || (me === G.HARDWOOD && n === G.PAINT) || (me === G.PAINT && n === G.HARDWOOD && false)) continue;
    if (me === G.PAINT && n === G.PAINT) continue;
    if (k === 0) ctx.fillRect(0, 0, T64, 4); else if (k === 1) ctx.fillRect(60, 0, 4, T64); else if (k === 2) ctx.fillRect(0, 60, T64, 4); else ctx.fillRect(0, 0, 4, T64);
  }
}
registerGround(G.HARDWOOD, { priority: 44, base: hardwoodBase });
function paintBase(ctx, t) {
  ctx.save(); clipTile(ctx);
  hardwoodBase(ctx, asMaterial(t, G.HARDWOOD));
  ctx.fillStyle = 'rgba(163,70,67,0.88)'; ctx.fillRect(0, 0, T64, T64);
  washes(ctx, t, 200, 5120, [[hex('#C65A56'), 0.2], [hex('#7E302E'), 0.14]], 1.4, 3);
  // board seams still read through the paint
  for (let r = Math.floor(t.wy / 13); r * 13 < t.wy + 64; r++) { ctx.fillStyle = 'rgba(70,24,24,0.18)'; ctx.fillRect(0, r * 13 - t.wy, T64, 0.8); }
  courtLines(ctx, t, G.PAINT);
  ctx.restore();
}
registerGround(G.PAINT, { priority: 44, base: paintBase });

function concreteBase(ctx, t) {
  ctx.save(); clipTile(ctx);
  ctx.fillStyle = '#929CA5'; ctx.fillRect(0, 0, T64, T64);
  washes(ctx, t, 190, 5200, [[hex('#A9B2BA'), 0.3], [hex('#7A838E'), 0.24], [hex('#9A9488'), 0.12]], 1.2, 3);
  // fine aggregate speckle
  scatter(t, 5, 2.4, 5210, 2, (x, y, h) => {
    if (h > 0.5) return;
    ctx.fillStyle = h < 0.25 ? 'rgba(220,226,230,0.25)' : 'rgba(60,66,76,0.20)'; ctx.fillRect(x, y, 1, 1);
  });
  // saw-cut joints every two tiles, with a lit near lip
  const J = 128;
  for (const [a, horiz] of [[t.wx, false], [t.wy, true]]) {
    for (let k = Math.ceil(a / J); k * J <= a + 64; k++) {
      const p = k * J - a;
      ctx.fillStyle = 'rgba(60,66,78,0.45)';
      if (horiz) ctx.fillRect(0, p - 0.75, T64, 1.5); else ctx.fillRect(p - 0.75, 0, 1.5, T64);
      ctx.fillStyle = 'rgba(230,236,240,0.25)';
      if (horiz) ctx.fillRect(0, p + 0.75, T64, 1); else ctx.fillRect(p + 0.75, 0, 1, T64);
    }
  }
  // scuffs, a few drips under the conduits
  scatter(t, 60, 20, 5220, 20, (x, y, h) => {
    if (h > 0.35) return;
    ctx.fillStyle = 'rgba(70,70,80,0.10)'; ctx.beginPath(); ctx.ellipse(x, y, 12 + h * 10, 4 + h * 3, 0.3, 0, TAU); ctx.fill();
  });
  // the wall's foot: occlusion where a wall rises behind
  if (!t.fake && (t.at(0, -1) === G.SERVICE || t.at(0, -1) === G.INWALL)) {
    const gr = ctx.createLinearGradient(0, 0, 0, 10);
    gr.addColorStop(0, 'rgba(36,32,62,0.4)'); gr.addColorStop(1, 'rgba(36,32,62,0)');
    ctx.fillStyle = gr; ctx.fillRect(0, 0, T64, 10);
  }
  ctx.restore();
}
registerGround(G.CONCRETE, { priority: 40, base: concreteBase });

function grateBase(ctx, t) {
  ctx.save(); clipTile(ctx);
  // the dim void showing through
  const under = [t.at(-1, 0), t.at(1, 0), t.at(0, -1), t.at(0, 1)].includes(G.VOID) ? G.VOID : null;
  if (under !== null) voidBase(ctx, asMaterial(t, G.VOID)); else { ctx.fillStyle = '#1A2436'; ctx.fillRect(0, 0, T64, T64); }
  // steel bars around 4 × 16 slots, running across the catwalk
  const isG = (g) => g === G.GRATE;
  const hz = isG(t.at(-1, 0)) || isG(t.at(1, 0)) || (t.at(-1, 0) === G.FLOOR || t.at(1, 0) === G.FLOOR);
  ctx.save();
  if (!hz) { ctx.translate(32, 32); ctx.rotate(Math.PI / 2); ctx.translate(-32, -32); }
  for (let r = 0; r < 4; r++) {
    const y = 2 + r * 16;
    for (let k = 0; k < 10; k++) {
      const x = k * 6.4 + 1.2;
      ctx.fillStyle = '#344F68'; ctx.fillRect(x - 1.2, y - 1, 2.4, 16);
    }
    ctx.fillStyle = '#82A5B0'; ctx.fillRect(0, y - 2, T64, 2.4);
    ctx.fillStyle = '#F0FAF5'; ctx.fillRect(0, y - 2, T64, 0.8);
  }
  for (let k = 0; k < 10; k++) { ctx.fillStyle = '#6E8E9C'; ctx.fillRect(k * 6.4 + 1.2, 0, 1.3, T64); }
  ctx.restore();
  ctx.restore();
}
registerGround(G.GRATE, { priority: 46, base: grateBase });

function standsBase(ctx, t) {
  ctx.save(); clipTile(ctx);
  // the bowl's concrete steps: risers rise away from the court; 32 A treads with a 5 A nosing
  ctx.fillStyle = '#545C73'; ctx.fillRect(0, 0, T64, T64);
  for (let k = 0; k < 2; k++) {
    const y = k * 32;
    const gr = ctx.createLinearGradient(0, y, 0, y + 27);
    gr.addColorStop(0, '#4A5268'); gr.addColorStop(1, '#5C657D');
    ctx.fillStyle = gr; ctx.fillRect(0, y, T64, 27);
    ctx.fillStyle = '#8A93A8'; ctx.fillRect(0, y + 27, T64, 5);
    ctx.fillStyle = '#C3CAD6'; ctx.fillRect(0, y + 27, T64, 1.3);
    ctx.fillStyle = 'rgba(20,24,40,0.35)'; ctx.fillRect(0, y + 25, T64, 2);
  }
  washes(ctx, t, 220, 5300, [[hex('#6C7590'), 0.2], [hex('#3A4054'), 0.2]], 1.5, 3);
  ctx.restore();
}
registerGround(G.STANDS, { priority: 40, base: standsBase });

function serviceBase(ctx, t) {
  ctx.save(); clipTile(ctx);
  const open = (g) => g !== G.SERVICE && g !== G.INWALL && g !== undefined;
  const faceBelow = open(t.at(0, 1)), faceTwo = !faceBelow && open(t.at(0, 2)) && t.at(0, 1) === G.SERVICE;
  ctx.fillStyle = '#262C3C'; ctx.fillRect(0, 0, T64, T64);
  if (faceBelow || faceTwo) {
    // a two-tile tunnel wall: #626E80 upper plane, #424959 body, #262C3C foot
    const top = faceTwo ? 0 : -64;
    const gr = ctx.createLinearGradient(0, top, 0, top + 128);
    gr.addColorStop(0, '#626E80'); gr.addColorStop(0.3, '#4C5465'); gr.addColorStop(0.85, '#424959'); gr.addColorStop(1, '#3A4050');
    ctx.fillStyle = gr; ctx.fillRect(0, 0, T64, T64);
    washes(ctx, t, 140, 5400, [[hex('#6E7A8C'), 0.2], [hex('#2E3444'), 0.2]], 0.8, 1.8);
    // panel seams every 64 and bolted plates
    ctx.fillStyle = 'rgba(20,24,36,0.4)'; ctx.fillRect(0, 0, 1.5, T64);
    if (faceTwo) { ctx.fillStyle = '#7C889A'; ctx.fillRect(0, 0, T64, 3); }
    if (faceBelow) {
      // the low conduit (6 A) with joints every 96, then the dark foot
      const y = 42;
      ctx.fillStyle = 'rgba(10,14,24,0.4)'; ctx.fillRect(0, y + 6, T64, 2);
      ctx.fillStyle = '#7A8597'; ctx.fillRect(0, y, T64, 6);
      ctx.fillStyle = '#A9B4C2'; ctx.fillRect(0, y, T64, 1.5);
      for (let k = Math.floor(t.wx / 96); k * 96 < t.wx + 64; k++) {
        const x = k * 96 - t.wx;
        if (x < -4 || x > 66) continue;
        ctx.fillStyle = '#4C5668'; ctx.fillRect(x - 2, y - 1, 4, 8);
        ctx.fillStyle = '#B8C2CE'; ctx.fillRect(x - 2, y - 1, 4, 1.2);
      }
      ctx.fillStyle = '#262C3C'; ctx.fillRect(0, 54, T64, 10);
      ctx.fillStyle = 'rgba(120,130,150,0.25)'; ctx.fillRect(0, 54, T64, 1.2);
    }
  } else {
    // the top of the wall seen from above: dark, with the cut cap toward any open side
    for (let k = 0; k < 4; k++) {
      const [dx, dy] = SIDES[k];
      if (!open(t.at(dx, dy))) continue;
      ctx.save(); ctx.translate(32, 32); ctx.rotate(k * Math.PI / 2); ctx.translate(-32, -32);
      ctx.fillStyle = '#4C5465'; ctx.fillRect(0, 0, T64, 10);
      ctx.fillStyle = '#7C889A'; ctx.fillRect(0, 0, T64, 2);
      ctx.restore();
    }
  }
  ctx.restore();
}
registerGround(G.SERVICE, { priority: 60, base: serviceBase });


// ═══ REGIONAL PAVING (§5): the COBBLE code takes each place's own street ═══

/** Which paving a COBBLE tile is, by region, town and map. */
function cobbleStyle(t) {
  const r = rk(t), town = townOf(t), m = t.map;
  if (r === 'benelux') return 'brick';
  if (r === 'newyork') return nySidewalk(t) ? 'sidewalk' : 'street';
  if (r === 'france') return RIVIERA.has(town) || m === 'monaco' || m === 'yacht' ? 'promenade' : 'fan';
  if (r === 'iberia') return town === 'barcelona' ? 'panot' : 'calcada';
  if (r === 'alps') return town === 'interlaken' || town === 'lucerne' || m === 'jungfrau' ? 'swiss' : 'porphyry';
  if (r === 'maritimes') return 'granite';
  if (r === 'morocco') return 'plaza';
  return 'ottawa';
}
const PAVERS = {
  brick: brickPaving, fan: (c, t) => fanPaving(c, t, FAN_PARIS), porphyry: (c, t) => fanPaving(c, t, FAN_PORPHYRY),
  promenade: promenadePaving, calcada: calcadaPaving, panot: panotPaving,
  sidewalk: sidewalkPaving, street: streetPaving, plaza: (c, t) => plazaBase(c, t),
};

// Dutch klinkers in a 90° herringbone (20 × 10 A), warm red-browns with a few dark burnt ones
const KLINKER = ['#9C4A36', '#A4543E', '#964838', '#A85A44', '#A04E3A', '#8C4434', '#84443C'];
function brickPaving(ctx, t) {
  ctx.save(); clipTile(ctx);
  ctx.fillStyle = '#7A4A3E'; ctx.fillRect(0, 0, T64, T64);
  const U = 10;
  // bricks: H at cells (k + 4b, k)…(k + 4b + 1, k), V at (k + 4b, k + 1)…(k + 4b, k + 2)
  const cx0 = Math.floor(t.wx / U) - 3, cx1 = Math.floor((t.wx + 64) / U) + 1;
  const cy0 = Math.floor(t.wy / U) - 3, cy1 = Math.floor((t.wy + 64) / U) + 1;
  for (let k = cy0; k <= cy1; k++) {
    for (let b = Math.floor((cx0 - k) / 4) - 1; (k + 4 * b) <= cx1; b++) {
      const cx = k + 4 * b;
      for (const vert of [false, true]) {
        const x = cx * U - t.wx, y = (vert ? k + 1 : k) * U - t.wy, w = vert ? U : 2 * U, h = vert ? 2 * U : U;
        if (x > 66 || y > 66 || x + w < -2 || y + h < -2) continue;
        const tone = KLINKER[Math.floor(tileHash(cx * 2 + (vert ? 1 : 0), k, 5501) * (KLINKER.length - 0.4))];
        ctx.fillStyle = tone; ctx.fillRect(x + 0.7, y + 0.7, w - 1.4, h - 1.4);
        ctx.fillStyle = 'rgba(255,200,170,0.13)'; ctx.fillRect(x + 0.7, y + 0.7, w - 1.4, 1.3);
        ctx.fillStyle = 'rgba(50,20,20,0.12)'; ctx.fillRect(x + 0.7, y + h - 2, w - 1.4, 1.3);
      }
    }
  }
  washes(ctx, t, 220, 5510, [[hex('#C98A70'), 0.10], [hex('#3E2424'), 0.10]], 1.4, 3);
  ctx.restore();
}

// Fans of setts (§5 Paris: grey granite pavés en éventail; Italy: small porphyry cubes in arcs)
const FAN_PARIS = { R: 76, step: 11, sett: [10, 8.5], mortar: '#908E8A', tones: ['#A9A8A3', '#AFADA7', '#A3A29E', '#ACABA5', '#A6A29C'], pitchX: 96, pitchY: 40 };
const FAN_PORPHYRY = { R: 60, step: 8.5, sett: [7.5, 6.8], mortar: '#6E5C5A', tones: ['#8E7672', '#9C827C', '#7E6866', '#A48C84', '#86706E'], pitchX: 80, pitchY: 34 };
function fanPaving(ctx, t, F) {
  ctx.save(); clipTile(ctx);
  ctx.fillStyle = F.mortar; ctx.fillRect(0, 0, T64, T64);
  // scales on a staggered lattice, drawn top row first so lower scales overlap
  const j0 = Math.floor((t.wy - 8) / F.pitchY), j1 = Math.floor((t.wy + 64 + F.R) / F.pitchY);
  for (let j = j0; j <= j1; j++) {
    const off = (j & 1) * F.pitchX / 2;
    const i0 = Math.floor((t.wx - F.R - off) / F.pitchX), i1 = Math.floor((t.wx + 64 + F.R - off) / F.pitchX);
    for (let i = i0; i <= i1; i++) {
      const cx = i * F.pitchX + off - t.wx, cy = j * F.pitchY - t.wy;
      if (cy - F.R > 66 || cy < -2) continue;
      ctx.save();
      ctx.beginPath(); ctx.arc(cx, cy, F.R, Math.PI, 0); ctx.closePath(); ctx.clip();
      ctx.fillStyle = F.mortar; ctx.fillRect(cx - F.R, cy - F.R, 2 * F.R, F.R);
      for (let r = F.step * 0.7; r < F.R; r += F.step) {
        const n = Math.max(2, Math.round(Math.PI * r / F.sett[0]));
        for (let q = 0; q < n; q++) {
          const a = Math.PI + (q + 0.5) / n * Math.PI;
          const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
          if (x < -8 || x > 72 || y < -8 || y > 72) continue;
          ctx.save(); ctx.translate(x, y); ctx.rotate(a + Math.PI / 2);
          ctx.fillStyle = F.tones[Math.floor(tileHash(i * 31 + q, j * 17 + Math.round(r), 5601) * F.tones.length)];
          ctx.fillRect(-F.sett[0] / 2 + 0.6, -F.sett[1] / 2 + 0.6, F.sett[0] - 1.2, F.sett[1] - 1.2);
          ctx.fillStyle = 'rgba(255,255,255,0.07)'; ctx.fillRect(-F.sett[0] / 2 + 0.6, -F.sett[1] / 2 + 0.6, F.sett[0] - 1.2, 1.1);
          ctx.restore();
        }
      }
      ctx.restore();
    }
  }
  washes(ctx, t, 220, 5610, [[hex('#E8E4DC'), 0.07], [hex('#4A4A50'), 0.07]], 1.4, 3);
  ctx.restore();
}

// The Riviera promenade: broad pale limestone slabs, sand blown in at the joints
function promenadePaving(ctx, t) {
  ctx.save(); clipTile(ctx);
  ctx.fillStyle = '#EADFCB'; ctx.fillRect(0, 0, T64, T64);
  washes(ctx, t, 200, 5700, [[hex('#FFF7E8'), 0.35], [hex('#D6C3A6'), 0.2]], 1.2, 3);
  for (let r = Math.floor(t.wy / 48); r * 48 < t.wy + 64; r++) {
    const y = r * 48 - t.wy, off = (r & 1) * 40;
    ctx.fillStyle = 'rgba(170,150,120,0.40)'; ctx.fillRect(0, y, T64, 1.4);
    for (let k = Math.floor((t.wx - off) / 80) - 1; k * 80 + off < t.wx + 64; k++) {
      const x = k * 80 + off - t.wx;
      ctx.fillStyle = 'rgba(170,150,120,0.40)'; ctx.fillRect(x, y, 1.4, 48);
      ctx.fillStyle = tileHash(k, r, 5701) < 0.5 ? 'rgba(255,252,244,0.22)' : 'rgba(214,196,168,0.14)';
      ctx.fillRect(x + 1.4, y + 1.4, 78.6, 46.6);
    }
  }
  // fossil pits and blown sand
  scatter(t, 14, 6, 5710, 2, (x, y, h) => {
    if (h > 0.25) return;
    ctx.fillStyle = 'rgba(180,150,110,0.3)'; ctx.beginPath(); ctx.ellipse(x, y, 1.4, 0.9, 0, 0, TAU); ctx.fill();
  });
  ctx.restore();
}

// Lisbon calçada: small white limestone cubes with black basalt waves (world-continuous)
function calcadaPaving(ctx, t) {
  ctx.save(); clipTile(ctx);
  ctx.fillStyle = '#B4AEA3'; ctx.fillRect(0, 0, T64, T64);
  const C = 6.4;
  for (let j = Math.floor(t.wy / C) - 1; j * C < t.wy + 64; j++) for (let i = Math.floor(t.wx / C) - 1; i * C < t.wx + 64; i++) {
    const X = i * C + C / 2, Y = j * C + C / 2;
    // the "wide sea" wave: a band that swings across the pavement
    const ph = ((Y + 22 * Math.sin(X / 46)) % 96 + 96) % 96;
    const dark = ph > 32 && ph < 43;
    const x = X - t.wx + (tileHash(i, j, 5801) - 0.5) * 1.4, y = Y - t.wy + (tileHash(i, j, 5802) - 0.5) * 1.4;
    const sz = C - 1.3 - tileHash(i, j, 5803) * 0.8;
    ctx.fillStyle = dark ? (tileHash(i, j, 5804) < 0.5 ? '#55565A' : '#605F62') : (tileHash(i, j, 5804) < 0.5 ? '#F2EDE2' : '#E6DFD0');
    rr(ctx, x - sz / 2, y - sz / 2, sz, sz, 1.2); ctx.fill();
    if (!dark) { ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.fillRect(x - sz / 2 + 0.6, y - sz / 2 + 0.5, sz - 1.4, 0.9); }
  }
  ctx.restore();
}

// Barcelona panot: grey hydraulic tiles with the four-petal flower
function panotPaving(ctx, t) {
  ctx.save(); clipTile(ctx);
  ctx.fillStyle = '#8E8C88'; ctx.fillRect(0, 0, T64, T64);
  const P = 32;
  for (let j = Math.floor(t.wy / P); j * P < t.wy + 64; j++) for (let i = Math.floor(t.wx / P); i * P < t.wx + 64; i++) {
    const x = i * P - t.wx, y = j * P - t.wy;
    ctx.fillStyle = tileHash(i, j, 5901) < 0.5 ? '#ABA9A4' : '#A5A39E';
    ctx.fillRect(x + 0.6, y + 0.6, P - 1.2, P - 1.2);
    const cx = x + P / 2, cy = y + P / 2;
    for (let q = 0; q < 4; q++) {
      const a = q * Math.PI / 2 + Math.PI / 4;
      const px = cx + Math.cos(a) * 6.5, py = cy + Math.sin(a) * 6.5;
      // a raised petal: shade on its lower right, light on its upper left
      ctx.fillStyle = 'rgba(60,58,58,0.22)'; ctx.beginPath(); ctx.ellipse(px + 0.8, py + 0.8, 6, 3.4, a, 0, TAU); ctx.fill();
      ctx.fillStyle = '#B5B3AE'; ctx.beginPath(); ctx.ellipse(px, py, 6, 3.4, a, 0, TAU); ctx.fill();
    }
    ctx.fillStyle = 'rgba(60,58,58,0.25)'; ctx.beginPath(); ctx.arc(cx + 0.7, cy + 0.7, 3, 0, TAU); ctx.fill();
    ctx.fillStyle = '#BDBBB6'; ctx.beginPath(); ctx.arc(cx, cy, 3, 0, TAU); ctx.fill();
    // quarter circles in the corners make a ring where four tiles meet
    ctx.strokeStyle = 'rgba(70,68,66,0.25)'; ctx.lineWidth = 1.2;
    for (const [qx, qy] of [[x, y], [x + P, y], [x, y + P], [x + P, y + P]]) { ctx.beginPath(); ctx.arc(qx, qy, 7, 0, TAU); ctx.stroke(); }
  }
  washes(ctx, t, 220, 5910, [[hex('#D8D4CC'), 0.08], [hex('#55524E'), 0.08]], 1.4, 3);
  ctx.restore();
}

// Manhattan: concrete sidewalk flags beside the buildings and the park, asphalt in the streets
const nyNear = new WeakMap();
function nySidewalk(t) {
  const w = t.world;
  if (!w || !w.buildings) return false;
  let set = nyNear.get(w);
  if (!set) {
    set = new Set();
    for (const b of w.buildings) for (let y = b.y - 1; y <= b.y + b.h; y++) for (let x = b.x - 1; x <= b.x + b.w; x++) set.add(y * 8192 + x);
    nyNear.set(w, set);
  }
  if (set.has(t.y * 8192 + t.x)) return true;
  // along any non-paved edge (the park): one flag wide
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const g = t.at(dx, dy); if (g !== G.COBBLE && g !== undefined) return true; }
  return false;
}
function sidewalkPaving(ctx, t) {
  ctx.save(); clipTile(ctx);
  ctx.fillStyle = '#BDBCB4'; ctx.fillRect(0, 0, T64, T64);
  washes(ctx, t, 160, 6000, [[hex('#D2D1CA'), 0.3], [hex('#9A9890'), 0.2]], 1, 2.4);
  // 32 A flags with tooled joints
  for (let k = 0; k <= 2; k++) {
    ctx.fillStyle = 'rgba(90,90,90,0.35)'; ctx.fillRect(k * 32 - 0.7, 0, 1.4, T64); ctx.fillRect(0, k * 32 - 0.7, T64, 1.4);
  }
  // gum spots, a hairline crack, now and then a steel plate
  scatter(t, 12, 5, 6010, 2, (x, y, h) => {
    if (h > 0.14) return;
    ctx.fillStyle = 'rgba(70,70,74,0.35)'; ctx.beginPath(); ctx.ellipse(x, y, 1.3, 1, 0, 0, TAU); ctx.fill();
  });
  if (t.hash(6011) < 0.08) {
    ctx.fillStyle = '#6E737C'; ctx.fillRect(10, 36, 22, 16);
    ctx.strokeStyle = 'rgba(200,206,214,0.4)'; ctx.lineWidth = 1;
    for (let k = 0; k < 5; k++) { ctx.beginPath(); ctx.moveTo(12 + k * 4, 38); ctx.lineTo(14 + k * 4, 50); ctx.stroke(); }
  }
  // the granite kerb (5 A) where the flags meet the street
  if (!t.fake) for (let k = 0; k < 4; k++) {
    const [dx, dy] = SIDES[k];
    const n = t.at(dx, dy);
    if (n !== G.COBBLE) continue;
    if (nySidewalkAt(t, dx, dy)) continue;
    ctx.save(); ctx.translate(32, 32); ctx.rotate(k * Math.PI / 2); ctx.translate(-32, -32);
    ctx.fillStyle = '#9A9894'; ctx.fillRect(0, 0, T64, 5);
    ctx.fillStyle = '#D6D4CE'; ctx.fillRect(0, 0, T64, 1.4);
    ctx.restore();
  }
  ctx.restore();
}
const nyProbe = { x: 0, y: 0, world: null, at: null, region: 'newyork' };
function nySidewalkAt(t, dx, dy) {
  nyProbe.x = t.x + dx; nyProbe.y = t.y + dy; nyProbe.world = t.world;
  nyProbe.at = (ax, ay) => t.at(dx + ax, dy + ay);
  return nySidewalk(nyProbe);
}
function streetPaving(ctx, t) {
  ctx.save(); clipTile(ctx);
  ctx.fillStyle = '#545E6E'; ctx.fillRect(0, 0, T64, T64);
  washes(ctx, t, 200, 6100, [[hex('#6A7484'), 0.26], [hex('#3E4656'), 0.24]], 1.2, 3);
  scatter(t, 5, 2.4, 6110, 2, (x, y, h) => {
    if (h > 0.55) return;
    ctx.fillStyle = h < 0.25 ? 'rgba(200,210,222,0.18)' : 'rgba(24,28,40,0.22)'; ctx.fillRect(x, y, 1, 1);
  });
  scatter(t, 90, 30, 6120, 40, (x, y, h) => {
    if (h > 0.45) return;
    ctx.strokeStyle = 'rgba(26,30,42,0.45)'; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x - 24, y); ctx.bezierCurveTo(x - 8, y - 5, x + 8, y + 7, x + 24, y + 1); ctx.stroke();
  });
  // a manhole now and then, and steam-stained patches
  if (t.hash(6130) < 0.1) {
    const x = 18 + t.hash(6131) * 28, y = 18 + t.hash(6132) * 28;
    ctx.fillStyle = '#3A3F4A'; ctx.beginPath(); ctx.ellipse(x, y, 8, 6, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(150,156,168,0.5)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.ellipse(x, y, 6, 4.4, 0, 0, TAU); ctx.stroke();
    for (let k = -1; k <= 1; k++) { ctx.beginPath(); ctx.moveTo(x - 4, y + k * 2); ctx.lineTo(x + 4, y + k * 2); ctx.stroke(); }
  }
  ctx.restore();
}
