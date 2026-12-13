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
import { registerGround, registerEdge, tileHash, newCanvas } from './core.js';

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
function grassField(ctx, t, code) {
  const F = GRASS_FIELDS[code] || GRASS_FIELDS[G.GRASS];
  ctx.fillStyle = F.base;
  ctx.fillRect(0, 0, T64, T64);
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
    if (k <= 2) tuft(ctx, x, y, s, F.pal, k === 1);
    else if (k === 3 && code === G.GRASS) clover(ctx, x, y, 0.82 + 0.34 * tileHash(i, j, 992));
    else if (code === G.GRASS_DARK && k >= 4) fern(ctx, x, y, 0.7 + 0.3 * tileHash(i, j, 993), tileHash(i, j, 994) < 0.5);
    else tuft(ctx, x, y, s * 0.85, F.pal, true);
  });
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
function pathBase(ctx, t) {
  ctx.save(); clipTile(ctx);
  ctx.fillStyle = PATH;
  ctx.fillRect(0, 0, T64, T64);
  washes(ctx, t, 200, 1100, [[hex('#F4D49A'), 0.22], [hex('#B98B58'), 0.14], [hex('#D2A26A'), 0.16]], 1.2, 2.8);
  // loose grit only on the outer 12 A of each shoulder; the middle of the
  // lane stays clear (mid-pass B2: "grit on the outer 12 A, 40 A clear")
  const nbp = nbCache(t, (g) => g !== G.PATH, nbP);
  scatter(t, 9, 4, 1110, 3, (x, y, h) => {
    const depth = -sdist(nbp, x, y);           // A inside the path from its edge
    if (depth > 12 || h > 0.75 - depth * 0.03) return;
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
const SETT_TONES = [1, 0.975, 1.025, 0.99, 1.01, 0.96, 1.04].map((k) => {
  const [r, g, b] = hex(SETT);
  return 'rgb(' + Math.round(Math.min(255, r * k)) + ',' + Math.round(Math.min(255, g * k)) + ',' + Math.round(Math.min(255, b * k)) + ')';
});
function cobbleBase(ctx, t) {
  ctx.save(); clipTile(ctx);
  ctx.fillStyle = MORTAR;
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
  return stamp('sett2_' + w + '_' + tone + (worn ? 'w' : ''), w, h, 0, 0, (c) => {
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
  if (any || rained) {
    paintField(ctx, t, (px, py, o) => {
      const d = any ? sdist(nb, px, py) : 999;   // A from the water squares (contour is 6 A beyond)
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
  [G.DEEP]: 0, [G.WATER]: 0,
  [G.SAND]: 8,
  [G.GRASS]: 10, [G.FLOWERS]: 10, [G.TALL]: 10, [G.DRY]: 10,
  [G.GRASS_DARK]: 11,
  [G.PATH]: 20,
  [G.COBBLE]: 40,
};
const FAMILY = { [G.FLOWERS]: G.GRASS, [G.TALL]: G.GRASS, [G.DEEP]: G.WATER };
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
function baseOf(H) { return groundBase.get(H); }
for (const [g, b] of [[G.GRASS, (c, t) => { c.save(); clipTile(c); grassField(c, t, G.GRASS); c.restore(); }],
  [G.GRASS_DARK, (c, t) => { c.save(); clipTile(c); grassField(c, t, G.GRASS_DARK); c.restore(); }],
  [G.PATH, pathBase], [G.COBBLE, cobbleBase], [G.SAND, sandBase]]) groundBase.set(g, b);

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
    if (st.lip === 'kerb') {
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
      if (isWaterG(t.g) && GRASSY(H)) {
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
      const pal = H === G.GRASS_DARK ? LEAF_DARK : LEAF;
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
export { sideSeed, SIDES };
