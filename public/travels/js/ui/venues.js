// ═══════════════════════════════════════════════
// VENUES — Owner G (fight). The painted stage behind a duel (§8).
//
// pickVenue({ foeId, venue, mapId, region })  → venue id
// paintVenue(canvas, id, { w, h, night })      bakes the backdrop once into
//   `canvas` (device px). Three depth bands: sky to the 53% horizon, a
//   reduced-contrast landmark behind the shoulders, a walkable plane to the
//   foreground with two receding seams. Painted scenery may model its forms
//   with soft gradients (§1); nothing here is interface.
// paintGround(canvas, figs, { id, w, h, night }) the per-pose layer: contact
//   shadow under each pair of feet, the projected cast silhouette (§2 vector,
//   cloudy alpha on the Pacific) and, on wet ground, a short broken reflection.
// VENUE_FEET  where each stage wants its feet (fractions of the stage).
//
// Adding a venue: write paint<Name>(g, w, h, night, rnd) using the helpers
// below (sky, haze bands, spruce(), seams()), list it in PAINT and give the
// duellist ids / maps that select it in BY_FOE / BY_MAP. Every value is a
// fraction of the stage so the same painting fits 1280×444 and 390×432.
// ═══════════════════════════════════════════════

import { newCanvas, scene, CAST, SUN, artObject } from '../game/art/core.js';
import { O } from '../game/tiles.js';

/** Encounter → venue (§8 "select by current encounter venue first"). */
const BY_FOE = {
  // prologue · Ottawa
  lab_mate: 'lab', ace_warmup: 'ottawa',
  // ch1 · the Pacific
  dee_lay: 'terminal_yvr', bar_judge: 'bakery', local_plunge: 'coxbay', tide_warden: 'coxbay',
  // ch2 · the Maritimes
  magnetist: 'hill', dee_lay_cave: 'fundy', old_lantern: 'halifax', gale_captain: 'halifax',
  // ch3 · Amsterdam, Paris, Monaco
  canal_racer: 'canal', ace_paris: 'paris', dee_lay_valet: 'casino', collector: 'vault',
  // ch4 · Spain and Morocco
  el_arquitecto: 'basilica', gorge_guardian: 'gorge', atlas_mirage: 'kasbah',
  // ch5 · New York
  ushers_ny: 'aisle', final_call: 'booth', director_standby: 'arena', rival_fate: 'court',
  // ch6 · home
  ace_chess: 'kitchen', dr_sami: 'clinic',
  // ch7 · the long way round
  sacre_painter: 'sacre', sacre_busker: 'sacre', grand_maitre: 'sacre_dusk', ace_spire: 'duomo',
  k27_tide: 'cinque', k27_gale: 'cinque', k27_racer: 'cinque', k27_gorge: 'cinque', k27_mirage: 'cinque',
  fate_2027: 'summit', fate_2028: 'summit',
  // the overworld
  tower_ace: 'toronto', route_backpacker: 'road_east', layover_grunts: 'road_416',
  // postgame keepers who moved (the rest rematch where they first stood)
  pg_collector: 'quebec', pg_atlas_mirage: 'larache', pg_standby: 'terminal_yow',
};
/** Map fallbacks (then the regional generic). Dream levels reuse the place they dream of. */
const BY_MAP = {
  house: 'kitchen', arena: 'arena', concourse: 'aisle', tunnels: 'aisle', catwalk: 'booth', staff_corridor: 'casino',
  cn_tower: 'toronto', sacrecoeur: 'sacre', duomo: 'duomo', cinque: 'cinque', jungfrau: 'summit',
  magnetic_hill: 'hill', casino: 'casino', yacht: 'vault', kasbah: 'kasbah', tide_cave: 'fundy', caminito: 'gorge',
  dream_coxbay: 'coxbay', dream_hopewell: 'fundy', dream_amsterdam: 'canal', dream_tangier: 'kasbah',
};
/** A duellist id as the story spells it → the key in BY_FOE ('tide_warden_ch1' → 'tide_warden', 'pg_magnetist' → 'magnetist'). */
function foeKey(id) {
  const s = String(id || '');
  if (BY_FOE[s]) return s;
  const bare = s.replace(/_ch\d+$/, '');
  if (BY_FOE[bare]) return bare;
  const un = bare.replace(/^pg_/, '');
  return BY_FOE[un] ? un : '';
}
const REGION_LOOK = {
  // §5 region rows: foliage / timber / accent, haze
  pacific: { land: '#5E8A6C', far: '#7E9C96', ground: '#9B8A70', sky: ['#AFC9CF', '#DCE6E2'], haze: '#78A6AD' },
  rockies: { land: '#4F806B', far: '#8996AC', ground: '#8C8B78', sky: ['#A9C2DA', '#DDE8F2'], haze: '#D6E6FF' },
  ontario: { land: '#6FAE55', far: '#8FB0A0', ground: '#A99A78', sky: ['#9CCBEB', '#E0F0F6'], haze: '#CBE9FF' },
  maritimes: { land: '#597E72', far: '#9AA8AE', ground: '#A0846A', sky: ['#B5C4CF', '#E4EAEA'], haze: '#C4CED6' },
  atlantic: { land: '#6E8C88', far: '#8DA2B6', ground: '#9C8C74', sky: ['#9EBEDF', '#DCE9F5'], haze: '#C4DEFF' },
  france: { land: '#7FA46A', far: '#A9B9C4', ground: '#D8C4A2', sky: ['#8FC3E2', '#EAF3F4'], haze: '#FFF6E8' },
  newyork: { land: '#596C88', far: '#7D86A2', ground: '#7B7F8A', sky: ['#6E7FA8', '#C9C6DE'], haze: '#B2A8E2' },
};
const DEFAULT_LOOK = REGION_LOOK.ontario;

export function pickVenue({ foeId = '', venue = '', mapId = scene.mapId, region = scene.region } = {}) {
  if (venue && PAINT[venue]) return venue;
  const k = foeKey(foeId);
  if (k) return BY_FOE[k];
  if (BY_MAP[mapId]) return BY_MAP[mapId];
  return `generic:${REGION_LOOK[region] ? region : 'ontario'}`;
}

/** Feet and heights in stage fractions (§8): desktop and phone. */
export function stageMarks(phone) {
  return phone
    ? { player: { x: 0.23, y: 0.90, h: 0.67 }, foe: { x: 0.77, y: 0.87, h: 0.63 }, horizon: 0.53 }
    : { player: { x: 0.27, y: 0.91, h: 0.74 }, foe: { x: 0.73, y: 0.86, h: 0.69 }, horizon: 0.53 };
}

// ── small helpers ──
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const lerp = (a, b, t) => a + (b - a) * t;
function hex(c) {
  if (c[0] !== '#') { const m = c.match(/[\d.]+/g) || [0, 0, 0]; return [+m[0], +m[1], +m[2]]; } // rgb() from mix()
  const n = parseInt(c.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function mix(a, b, t) {
  const x = hex(a), y = hex(b);
  return `rgb(${Math.round(lerp(x[0], y[0], t))},${Math.round(lerp(x[1], y[1], t))},${Math.round(lerp(x[2], y[2], t))})`;
}
function rgba(c, a) { const [r, g, b] = hex(c); return `rgba(${r},${g},${b},${a})`; }
function vgrad(g, y0, y1, stops) {
  const gr = g.createLinearGradient(0, y0, 0, y1);
  for (const [t, c] of stops) gr.addColorStop(t, c);
  return gr;
}

/**
 * A Pacific spruce in profile (§4 pine recipe, narrowed): a straight leader,
 * five to seven swept tiers that droop from the tip, each nicked twice and
 * kicked out at the end. Lit side warmer, shade side cooler; one shared
 * underside tone so a stand reads as one mass, not bubbles.
 */
function spruce(g, x, base, h, { lit, mid, dark }, r) {
  const w = h * (0.30 + r() * 0.06);
  const tiers = 6 + Math.floor(r() * 2);
  g.save();
  g.translate(x, base);
  // trunk
  g.fillStyle = dark;
  g.fillRect(-h * 0.018, -h * 0.16, h * 0.036, h * 0.16);
  for (let i = 0; i < tiers; i++) {
    const k = i / (tiers - 1);              // 0 top … 1 bottom
    const ty = -h + h * 0.9 * Math.pow(k, 0.92) + h * 0.02;
    const tw = (0.16 + 0.84 * k) * w * 0.5 * (0.92 + r() * 0.16);
    const drop = h * (0.10 + 0.05 * k);
    const top = ty - h * (i === 0 ? 0.12 : 0.13);
    const side = (s) => {
      g.beginPath();
      g.moveTo(0, top);
      g.quadraticCurveTo(s * tw * 0.35, ty - drop * 0.2, s * tw * 0.78, ty + drop * 0.35);
      g.lineTo(s * tw * 0.70, ty + drop * 0.22);         // nick
      g.lineTo(s * tw * 1.02, ty + drop * 0.62);         // kicked tip
      g.quadraticCurveTo(s * tw * 0.5, ty + drop * 0.52, 0, ty + drop * 0.58);
      g.closePath();
    };
    g.fillStyle = mid; side(-1); g.fill();
    g.fillStyle = dark; side(1); g.fill();
    // lit brush on the upper-left of each tier
    g.fillStyle = lit;
    g.beginPath();
    g.moveTo(-tw * 0.06, top + drop * 0.25);
    g.quadraticCurveTo(-tw * 0.32, ty - drop * 0.05, -tw * 0.62, ty + drop * 0.26);
    g.quadraticCurveTo(-tw * 0.3, ty + drop * 0.12, -tw * 0.05, ty + drop * 0.05);
    g.closePath();
    g.fill();
  }
  g.restore();
}

/** Soft cloud mass: overlapping lobes with a lit top and a cooler underside. */
function cloud(g, cx, cy, w, h, top, under, r) {
  const n = 5 + Math.floor(r() * 3);
  g.fillStyle = under;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    g.beginPath();
    g.ellipse(cx - w / 2 + w * t, cy + h * 0.15, w * (0.16 + r() * 0.08), h * (0.32 + r() * 0.1), 0, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = top;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const bump = Math.sin(t * Math.PI);
    g.beginPath();
    g.ellipse(cx - w / 2 + w * t, cy - h * 0.1 * bump, w * (0.15 + r() * 0.07), h * (0.30 + 0.25 * bump), 0, 0, Math.PI * 2);
    g.fill();
  }
}

/**
 * Pacific overcast (G3): two offset banks of unequal depth, not a stack of
 * bars. Each bank is a long soft mass of overlapping washes, a touch lighter
 * on top and cooler beneath, held within 18% of the sky's value. Painted
 * sky, so soft radial washes are allowed; no lobes, no outlines.
 */
function cloudBanks(g, w, h, H, top, under, night, r) {
  const wash = (x, y, rx, ry, col, a) => {
    g.save();
    g.translate(x, y);
    g.scale(1, ry / rx);
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, rx);
    gr.addColorStop(0, rgba(col, a));
    gr.addColorStop(0.6, rgba(col, a * 0.55));
    gr.addColorStop(1, rgba(col, 0));
    g.fillStyle = gr;
    g.beginPath(); g.arc(0, 0, rx, 0, Math.PI * 2); g.fill();
    g.restore();
  };
  const k = night ? 0.5 : 1;
  // [x from, x to, centre y, depth, tilt] as fractions: a deep high bank from the left, a thin low one from the right
  const banks = [[-0.12, 0.68, 0.26, 0.20, -0.04], [0.38, 1.14, 0.62, 0.09, 0.03]];
  for (const [f0, f1, cy, depth, tilt] of banks) {
    const len = (f1 - f0) * w, n = Math.max(5, Math.round(len / (h * 0.22)));
    for (let i = 0; i < n; i++) {
      const t = (i + 0.2 + r() * 0.6) / n;
      const x = (f0 * w) + len * t;
      const swell = Math.sin(t * Math.PI) * (0.75 + r() * 0.35);
      const y = H * (cy + tilt * (t - 0.5)) + (r() - 0.5) * H * 0.02;
      const rx = h * (0.2 + r() * 0.12), ry = H * depth * (0.35 + 0.4 * swell);
      wash(x, y + ry * 0.35, rx, ry, under, 0.42 * k);
      wash(x - rx * 0.05, y - ry * 0.18, rx * 0.9, ry * 0.75, top, 0.5 * k);
    }
  }
}

/** A registered map tree (Owner C) baked small and hazed, else null. */
const TREE_CACHE = new Map();
function mapTree(code, hPx) {
  const key = `${code}:${Math.round(hPx)}`;
  if (TREE_CACHE.has(key)) return TREE_CACHE.get(key);
  if (TREE_CACHE.size > 48) TREE_CACHE.clear();
  const t = mapTreeBake(code, hPx);
  TREE_CACHE.set(key, t);
  return t;
}
function mapTreeBake(code, hPx) {
  const spec = artObject(code);
  if (!spec || !spec.draw) return null;
  try {
    const size = typeof spec.size === 'function' ? spec.size({}) : spec.size;
    const pivot = typeof spec.pivot === 'function' ? spec.pivot({}) : spec.pivot;
    const k = hPx / size[1];
    const [c, g] = newCanvas(size[0] * k, size[1] * k);
    g.scale(k, k);
    spec.draw(g, { variant: 0, frame: 0, seed: 7, raster: 64, A: 64, size });
    return { canvas: c, px: pivot[0] * k, py: pivot[1] * k };
  } catch { return null; }
}

// ═══ COX BAY · the sandbar at low tide (K3) ═══
// The coast the player just stood on: low spruce headland on the right,
// an open strip of silver water with one bright turning wave, and the
// damp, mirror-dull sand the two of them stand in.
function paintCoxBay(g, w, h, night, r, { clear = null, dpr = 1 } = {}) {
  const H = h * 0.53;                         // horizon
  const P = night
    ? { sky: ['#1C3047', '#2D465E', '#3E5869'], cloudTop: '#41596A', cloudUnder: '#2A3F54', far: '#2F4650', farTree: { lit: '#36515A', mid: '#2C4550', dark: '#233A45' },
      head: '#24383C', tree: { lit: '#2F5049', mid: '#21403B', dark: '#173230' }, rock: '#1E2B30', rockTop: '#33444A',
      sea: ['#3D5A6B', '#2E4A5C'], streak: '#5C7888', waveFace: '#2D5260', foam: '#B9CBD0', swash: '#3F5A68',
      sand: ['#3A3A3A', '#46423C', '#4E4840'], sheen: '#55606A', line: '#2C2A28', kelp: '#2B3A2C' }
    : { sky: ['#A9C4CB', '#CCDCDA', '#E5ECE6'], cloudTop: '#EEF2EC', cloudUnder: '#B7CACC', far: '#9DB3AE', farTree: { lit: '#A8BDB6', mid: '#93AAA4', dark: '#83999A' },
      head: '#56766C', tree: { lit: '#6F9A76', mid: '#3F6C5C', dark: '#2A5149' }, rock: '#4E5B58', rockTop: '#77857E',
      sea: ['#C9D7D4', '#A7BFC1'], streak: '#E8EFEB', waveFace: '#6E9CA0', foam: '#FFFDF2', swash: '#D5E0DC',
      sand: ['#93846C', '#9E8C70', '#AD9878'], sheen: '#C5C8BC', line: '#7C6D58', kelp: '#5B5A33' };

  // Sky: overcast, brighter low over the water
  g.fillStyle = vgrad(g, 0, H, [[0, P.sky[0]], [0.54, P.sky[1]], [1, P.sky[2]]]);
  g.fillRect(0, 0, w, H + 2);
  cloudBanks(g, w, h, H, P.cloudTop, P.cloudUnder, night, r);

  // gate-1 13: sky stays open behind the foe's head (head width + 6 px a side,
  // down to 8 px under the highest hair tip). Land, skirt, rocks and trees all
  // keep below `lim(x)`, which eases back out over a shoulder either side.
  const cx0 = (clear?.x0 ?? 2) * w, cx1 = (clear?.x1 ?? 2) * w, cy = (clear?.y ?? -1) * h;
  const sh = w * 0.16;
  const lim = (x) => { // a broad saddle, not a notch: the land dips under the head and rises again
    if (cy < 0) return -Infinity;
    const d = x < cx0 ? cx0 - x : x > cx1 ? x - cx1 : 0;
    if (d <= 0) return cy;
    const u = d / sh;
    return u >= 1 ? -Infinity : cy - h * 0.09 * (1 - Math.cos(Math.PI * u)) / 2 * (1 + u);
  };

  // Far point on the left: pale and low, its spruce tips grouped into three
  // unequal stands with two gaps (gate-1 13), not a comb of sixteen
  g.fillStyle = P.far;
  g.beginPath();
  g.moveTo(-2, H + 1);
  g.lineTo(-2, H - h * 0.05);
  g.quadraticCurveTo(w * 0.1, H - h * 0.075, w * 0.2, H - h * 0.03);
  g.quadraticCurveTo(w * 0.26, H - h * 0.008, w * 0.3, H + 1);
  g.closePath();
  g.fill();
  const farLand = (x) => { // the point's top line (quadratic above), sampled
    const t = Math.max(0, Math.min(1, x / (w * 0.3)));
    return H - h * (0.05 + 0.02 * Math.sin(t * Math.PI * 0.9)) * (1 - t * t) - h * 0.008 * t;
  };
  for (const [s0, s1, n] of [[0.008, 0.062, 6], [0.092, 0.118, 3], [0.152, 0.232, 7]]) {
    for (let i = 0; i < n; i++) {
      const x = w * (s0 + (s1 - s0) * (i + 0.15 + r() * 0.7) / n);
      const mid = 1 - Math.abs((i + 0.5) / n - 0.5) * 1.2;   // taller in the middle of a stand
      spruce(g, x, farLand(x) + h * 0.012, h * (0.045 + r() * 0.025) * (0.7 + 0.45 * mid) * (1 - x / (w * 0.5)), P.farTree, r);
    }
  }

  // Headland on the right: a low basalt shelf, then one stand of spruce (G3)
  const hx = w - Math.min(w * 0.5, h * 1.25);       // where the land starts
  const top = H - h * 0.12;
  const sm = (t) => { const u = Math.max(0, Math.min(1, t)); return u * u * (3 - 2 * u); };
  const shelf = (x) => { // the headland's natural top line, before the clearance
    const t = (x - hx) / (w - hx);
    if (t <= 0) return H + h * 0.012;
    if (t < 0.42) return lerp(H + h * 0.012, top + h * 0.015, sm(t / 0.42));
    return lerp(top + h * 0.015, top - h * 0.008, (t - 0.42) / 0.58);
  };
  const headTop = (x) => Math.max(shelf(x), Math.min(H + h * 0.012, lim(x)));
  const groundAt = (x) => Math.max(lerp(H - h * 0.008, top + h * 0.012, Math.min(1, Math.max(0, (x - hx) / (w - hx)) * 2.2)), Math.min(H, lim(x)));
  g.fillStyle = P.head;
  g.beginPath();
  g.moveTo(hx, H + h * 0.02);
  for (let x = hx; x <= w + 2; x += Math.max(1, w / 400)) g.lineTo(x, headTop(x));
  g.lineTo(w + 2, H + h * 0.02);
  g.closePath();
  g.fill();
  // the spruce stand: uneven spacing (clumps and gaps), back row hazed, front row
  // C's own pine when it exists. Heights stop short of the foe's head (clear sky).
  const real = mapTree(O.PINE, h * 0.2);
  const spots = [];
  for (let row = 0; row < 2; row++) {
    let x = hx + (w - hx) * (0.16 + r() * 0.05 + row * 0.03);
    while (x < w + h * 0.04) {
      spots.push({ row, x });
      const clump = r() < 0.55;
      x += h * (clump ? 0.022 + r() * 0.02 : 0.05 + r() * 0.06);
    }
  }
  for (const { row, x } of spots) {
    const t = (x - hx) / (w - hx);
    const ground = groundAt(x);
    let th = h * (0.12 + r() * 0.1) * (row ? 1 : 0.85) * (0.7 + 0.3 * Math.min(1, t * 2));
    const tw = th * 0.2;
    // the crown may not cross the clearance anywhere across its width
    const strict = (xx) => (cy >= 0 && xx >= cx0 && xx <= cx1 ? cy : -Infinity);
    const room = (x + tw < cx0 || x - tw > cx1) ? Infinity : Math.min(ground - strict(Math.max(cx0, x - tw)), ground - strict(Math.min(cx1, x + tw))) - h * 0.01;
    if (room < th) th = room;
    if (th < h * 0.035) continue;
    if (real && row === 1) {
      g.save();
      g.globalAlpha = night ? 0.5 : 0.82;
      const k = th / (h * 0.2);
      g.drawImage(real.canvas, x - real.px * k, ground + h * 0.006 - real.py * k, real.canvas.width * k, real.canvas.height * k);
      g.restore();
    } else {
      const tone = row ? P.tree : { lit: mix(P.tree.lit, P.far, 0.35), mid: mix(P.tree.mid, P.far, 0.35), dark: mix(P.tree.dark, P.far, 0.3) };
      spruce(g, x, ground + h * 0.008, th, tone, r);
    }
  }
  // one shared dark skirt of salal and shadow swallows every trunk base; its
  // left end tapers to sea level over 0.08 stage widths (gate-1 13)
  const skirt = mix(P.tree.dark, P.head, 0.35);
  g.fillStyle = skirt;
  g.beginPath();
  const sx0 = hx + (w - hx) * 0.12;
  const sea = H + h * 0.012;
  g.moveTo(sx0, sea);
  for (let x = sx0; x <= w + h * 0.03; x += h * 0.012) {
    const raw = groundAt(x) - h * (0.008 + r() * 0.018);
    const y = Math.max(raw, Math.min(sea, lim(x)));
    g.lineTo(x, lerp(sea, y, sm((x - sx0) / (w * 0.08))));
  }
  g.lineTo(w + 2, H + h * 0.02);
  g.lineTo(sx0, H + h * 0.02);
  g.closePath();
  g.fill();
  // basalt at the waterline in twos and threes, rounded crowns lit from the upper left, one low gap
  const groups = [[0.08, 2], [0.31, 3], [0.67, 2], [0.86, 3]];
  for (const [gx, count] of groups) {
    let rx = hx + (w - hx) * gx;
    for (let k = 0; k < count; k++) {
      const rw = h * (0.035 + r() * 0.035);
      let rh = h * (0.018 + r() * 0.026) * (k === 1 ? 1.25 : 1);
      const base = H + h * 0.012;
      rh = Math.min(rh, base - Math.max(lim(rx - rw * 0.5), lim(rx), lim(rx + rw * 0.5)) - 1);
      const lean = (r() - 0.5) * rw * 0.3;
      if (rh < h * 0.006) { rx += rw * (0.7 + r() * 0.25); continue; }
      g.fillStyle = P.rock;
      g.beginPath();
      g.moveTo(rx - rw * 0.5, base);
      g.bezierCurveTo(rx - rw * 0.55, base - rh * 0.7, rx - rw * 0.2 + lean, base - rh * 1.08, rx + rw * 0.08 + lean, base - rh);
      g.bezierCurveTo(rx + rw * 0.4 + lean, base - rh * 0.92, rx + rw * 0.56, base - rh * 0.4, rx + rw * 0.5, base);
      g.closePath();
      g.fill();
      g.fillStyle = P.rockTop;
      g.beginPath();
      g.moveTo(rx - rw * 0.44, base - rh * 0.55);
      g.bezierCurveTo(rx - rw * 0.4, base - rh * 0.92, rx - rw * 0.1 + lean, base - rh * 1.04, rx + rw * 0.12 + lean, base - rh * 0.96);
      g.bezierCurveTo(rx - rw * 0.04, base - rh * 0.8, rx - rw * 0.3, base - rh * 0.62, rx - rw * 0.44, base - rh * 0.55);
      g.closePath();
      g.fill();
      rx += rw * (0.7 + r() * 0.25);
    }
  }
  // haze over the land so it sits behind the shoulders (reduced contrast)
  g.fillStyle = rgba(night ? '#2A4050' : '#C9DADA', night ? 0.18 : 0.22);
  g.fillRect(0, 0, w, H + h * 0.012);

  // The water: an open silver strip, horizontals breaking any vertical
  const S0 = H, S1 = h * 0.635;
  g.fillStyle = vgrad(g, S0, S1, [[0, P.sea[0]], [1, P.sea[1]]]);
  g.fillRect(0, S0, w, S1 - S0 + 1);
  g.fillStyle = rgba(P.streak, night ? 0.35 : 0.7);
  for (let i = 0; i < 26; i++) {
    const y = lerp(S0 + 2, S1 - 3, Math.pow(r(), 0.8));
    const sw = w * (0.03 + r() * 0.12);
    g.fillRect(r() * w, y, sw, Math.max(1, h * 0.0025));
  }
  // the bright turning wave: a long shoulder peeling left to right. A darker
  // face under a broken foam crest, one curl at the peeling end, and the
  // whitewater it leaves behind closer in.
  const wy = lerp(S0, S1, 0.42);
  const lip = h * 0.018;
  const faceTop = P.waveFace, faceLow = mix(P.waveFace, P.sea[1], 0.55);
  const shoulder = (x0, x1, curl) => {
    const len = x1 - x0;
    // G3: a shoulder without a curl tapers back to sea level over its last third
    const env = (t) => (curl || t < 2 / 3 ? 1 : (() => { const u = (1 - t) * 3; return u * u * (3 - 2 * u); })());
    const sea = wy + lip * 1.2;
    const topAt = (t) => sea - lip * 2.0 * Math.min(1, t * 1.25) * env(t);
    const botAt = (t) => sea + lip * 0.55 * Math.sin(Math.PI * Math.min(1, t)) * env(t);
    const steps = 48;
    g.fillStyle = vgrad(g, wy - lip, wy + lip * 1.8, [[0, faceTop], [1, faceLow]]);
    g.beginPath();
    for (let i = 0; i <= steps; i++) { const t = i / steps; if (i) g.lineTo(x0 + len * t, topAt(t)); else g.moveTo(x0, topAt(0)); }
    for (let i = steps; i >= 0; i--) { const t = i / steps; g.lineTo(x0 + len * t, curl && i === steps ? sea + lip * 0.2 : botAt(t)); }
    g.closePath();
    g.fill();
    // foam crest: one continuous band with a scalloped upper edge, thickest where it breaks
    const crest = topAt;
    g.fillStyle = P.foam;
    g.beginPath();
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const th = lip * (0.12 + 0.5 * Math.pow(t, 1.4)) * env(t);
      const sc = Math.sin(i * 1.9 + r() * 0.6) * th * 0.35;
      const y = crest(t) - th * 0.5 + sc;
      if (i) g.lineTo(x0 + len * t, y); else g.moveTo(x0, y);
    }
    for (let i = steps; i >= 0; i--) {
      const t = i / steps;
      const th = lip * (0.12 + 0.5 * Math.pow(t, 1.4)) * env(t);
      g.lineTo(x0 + len * t, crest(t) + th * 0.6);
    }
    g.closePath();
    g.fill();
    // spray-white streaks down the face, sparse
    g.fillStyle = rgba(P.foam, night ? 0.25 : 0.55);
    for (let i = 0; i < 10; i++) {
      const t = 0.3 + r() * (curl ? 0.7 : 0.35);
      g.fillRect(x0 + len * t, crest(t) + lip * 0.4, len * (0.02 + r() * 0.05), Math.max(1, lip * 0.18));
    }
    if (curl) { // the lip pitching over: a foam hook with darker water inside it
      g.fillStyle = mix(faceTop, '#24505A', 0.35);
      g.beginPath(); g.ellipse(x1 - lip * 0.6, wy + lip * 0.3, lip * 1.1, lip * 1.0, 0, 0, Math.PI * 2); g.fill();
      g.strokeStyle = P.foam; g.lineWidth = lip * 0.55; g.lineCap = 'round';
      g.beginPath(); g.arc(x1 - lip * 0.6, wy + lip * 0.3, lip * 1.05, Math.PI * 1.05, Math.PI * 2.25); g.stroke();
    }
  };
  shoulder(w * 0.02, w * 0.38, true);
  shoulder(w * 0.5, w * 0.62, false);
  // whitewater closer in: broken foam rafts on the darker inner water
  const ww = lerp(wy, S1, 0.62);
  for (let i = 0; i < 26; i++) {
    const x = r() * w, len = w * (0.02 + r() * 0.07);
    g.fillStyle = rgba(P.foam, night ? 0.35 : 0.75 + r() * 0.2);
    g.beginPath(); g.ellipse(x, ww + (r() - 0.5) * lip * 2, len / 2, lip * (0.08 + r() * 0.1), 0, 0, Math.PI * 2); g.fill();
  }

  // Swash: a thin sheet of water over the sand, scalloped lace edge (seam 1)
  const W0 = S1, W1 = h * 0.675;
  const under = 6 * dpr + h * 0.012;            // G3: the swash runs under the sand's lace edge (no dark hairline)
  g.fillStyle = vgrad(g, W0, W1 + under, [[0, mix(P.sea[1], P.swash, 0.5)], [1, P.swash]]);
  g.fillRect(0, W0, w, W1 - W0 + under);
  // Damp sand below (darker far, a touch drier near)
  g.fillStyle = vgrad(g, W1, h, [[0, P.sand[0]], [0.5, P.sand[1]], [1, P.sand[2]]]);
  g.beginPath();
  g.moveTo(0, W1);
  const lace = (y0, amp, seed) => {
    const rr = rng(seed);
    const steps = Math.ceil(w / (h * 0.05));
    for (let i = 0; i <= steps; i++) {
      const x = (i / steps) * w;
      const y = y0 + Math.sin(i * 0.7 + seed) * amp * 0.6 + (rr() - 0.5) * amp;
      g.lineTo(x, y);
    }
  };
  lace(W1, h * 0.008, 3);
  g.lineTo(w, h);
  g.lineTo(0, h);
  g.closePath();
  g.fill();
  // foam lace on the swash edge
  g.strokeStyle = rgba(P.foam, night ? 0.45 : 0.9);
  g.lineWidth = Math.max(1, h * 0.003);
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(0, W1 - h * 0.002);
  lace(W1 - h * 0.002, h * 0.008, 3);
  g.stroke();

  // sky sheen on the damp sand: broad horizontal bands, never verticals
  for (let i = 0; i < 9; i++) {
    const y = lerp(W1 + h * 0.01, h * 0.98, Math.pow(r(), 1.4));
    const bw = w * (0.12 + r() * 0.3);
    const bh = h * (0.006 + r() * 0.012);
    g.fillStyle = rgba(P.sheen, night ? 0.08 : 0.16 + r() * 0.08);
    g.beginPath();
    g.ellipse(r() * w, y, bw / 2, bh / 2, 0, 0, Math.PI * 2);
    g.fill();
  }
  // seam 2: the last high-tide line, a curving dark wrack with kelp bits
  const ty = h * 0.765;
  g.strokeStyle = rgba(P.line, 0.55);
  g.lineWidth = Math.max(1, h * 0.0045);
  g.beginPath();
  for (let i = 0; i <= 40; i++) {
    const x = (i / 40) * w;
    const y = ty + Math.sin(i / 40 * Math.PI * 1.3 + 0.4) * h * 0.018 + (r() - 0.5) * h * 0.004;
    if (i) g.lineTo(x, y); else g.moveTo(x, y);
  }
  g.stroke();
  g.fillStyle = P.kelp;
  for (let i = 0; i < 9; i++) {
    const x = r() * w;
    const y = ty + Math.sin(x / w * Math.PI * 1.3 + 0.4) * h * 0.018;
    g.save();
    g.translate(x, y);
    g.rotate((r() - 0.5) * 0.8);
    g.beginPath();
    g.ellipse(0, 0, h * (0.01 + r() * 0.012), h * 0.0035, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }
  // fine grain: pebbles and shell flecks, fewer far away
  for (let i = 0; i < 140; i++) {
    const t = Math.pow(r(), 0.7);
    const y = lerp(W1 + h * 0.01, h, t);
    const s = h * (0.0016 + t * 0.0035) * (0.6 + r());
    const x = r() * w;
    const light = r() >= 0.8;
    g.fillStyle = light ? rgba(night ? '#8A8A80' : '#E2D8C2', 0.4) : rgba(P.line, 0.3);
    g.beginPath();
    g.ellipse(x, y, s * 1.4, s * 0.7, 0, 0, Math.PI * 2);
    g.fill();
  }
  // ripple marks near the camera (horizontal, short)
  g.strokeStyle = rgba(P.line, 0.22);
  g.lineWidth = Math.max(1, h * 0.002);
  for (let i = 0; i < 22; i++) {
    const y = lerp(h * 0.8, h * 0.99, r());
    const x = r() * w, len = h * (0.03 + r() * 0.05);
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + len / 2, y - h * 0.004, x + len, y);
    g.stroke();
  }
}

// ═══ THE COURT · New York, Fate (scripted run) ═══
function paintCourt(g, w, h, night, r) {
  const H = h * 0.53;
  // empty stands, flat rows, a rail; the lights are off
  g.fillStyle = '#181A32';
  g.fillRect(0, 0, w, H);
  for (let i = 0; i < 9; i++) {
    const y = H * (0.18 + i * 0.09);
    g.fillStyle = i % 2 ? '#1F2240' : '#22264A';
    g.fillRect(0, y, w, H * 0.05);
    g.fillStyle = '#2A2E55';
    for (let x = r() * 30; x < w; x += h * (0.03 + r() * 0.01)) g.fillRect(x, y - H * 0.025, h * 0.014, H * 0.025);
  }
  g.fillStyle = '#0E1024';
  g.fillRect(0, H - h * 0.03, w, h * 0.03);
  // court surface, receding seams, broken centre line
  g.fillStyle = vgrad(g, H, h, [[0, '#24486A'], [1, '#2F5D7C']]);
  g.fillRect(0, H, w, h - H);
  g.strokeStyle = '#F4F0E8';
  g.lineWidth = Math.max(2, h * 0.006);
  g.beginPath(); g.moveTo(0, h * 0.62); g.lineTo(w, h * 0.62); g.stroke();
  g.setLineDash([h * 0.05, h * 0.04]);
  g.beginPath(); g.moveTo(w * 0.5, H + h * 0.02); g.lineTo(w * 0.5 + w * 0.02, h); g.stroke();
  g.setLineDash([]);
  g.beginPath(); g.moveTo(0, h * 0.82); g.quadraticCurveTo(w * 0.5, h * 0.76, w, h * 0.82); g.stroke();
}

// ═══ SUMMIT · Fate rematch: identical marks against a snow horizon ═══
function paintSummit(g, w, h, night, r) {
  const H = h * 0.53;
  g.fillStyle = vgrad(g, 0, H, night ? [[0, '#1C2B48'], [1, '#3C5270']] : [[0, '#8FB6DE'], [1, '#E6EFF8']]);
  g.fillRect(0, 0, w, H + 1);
  const ridge = (y0, amp, col, shade, seed) => {
    const rr = rng(seed);
    g.fillStyle = col;
    g.beginPath(); g.moveTo(0, H + 1);
    let x = 0;
    const pts = [];
    while (x <= w + 20) { pts.push([x, y0 - rr() * amp]); x += h * (0.08 + rr() * 0.1); }
    for (const [px, py] of pts) g.lineTo(px, py);
    g.lineTo(w, H + 1); g.closePath(); g.fill();
    g.fillStyle = shade;
    for (let i = 1; i < pts.length; i++) {
      const [ax, ay] = pts[i - 1], [bx, by] = pts[i];
      if (by < ay) continue;
      g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.lineTo(bx, H + 1); g.lineTo(ax + (bx - ax) * 0.4, H + 1); g.closePath(); g.fill();
    }
  };
  ridge(H - h * 0.08, h * 0.16, night ? '#4A5E7C' : '#C9D8EA', night ? '#3B4D69' : '#A8BCD6', 11);
  ridge(H - h * 0.01, h * 0.08, night ? '#5C6F8A' : '#F3F7FB', night ? '#4A5C78' : '#CCDAEA', 12);
  g.fillStyle = vgrad(g, H, h, night ? [[0, '#5A6A82'], [1, '#7A879A']] : [[0, '#E9F0F6'], [1, '#FFFFFF']]);
  g.fillRect(0, H, w, h - H);
  g.strokeStyle = night ? 'rgba(40,52,72,0.4)' : 'rgba(120,150,180,0.35)';
  g.lineWidth = Math.max(1, h * 0.004);
  for (const y of [0.66, 0.8]) { g.beginPath(); g.moveTo(0, h * y); g.quadraticCurveTo(w * 0.5, h * (y - 0.03), w, h * y); g.stroke(); }
}

// ═══ THE VENUE KIT (production) ═══
// Every painter below is built from these parts so the stages share one
// hand: broad flat planes lit from the upper left (§2), one right return on
// architecture, recessed seams instead of outlines, and haze that pushes the
// landmark behind the shoulders. Sizes are fractions of the stage height h
// (so one painting fits 1280×444 and 390×432 at any density). Lit windows
// register in EMIT so the night pass can relight them after the grade.

let EMIT = [];
const shade = (c, t) => mix(c, '#142C46', t);
const tint = (c, t) => mix(c, '#FFFDF2', t);

/** The eye level every room shares (the stage horizon). */
const H0 = (h) => h * 0.53;
/** Sky to the horizon: three stops (top, 54%, horizon). */
function skyBand(g, w, H, top, mid, low) {
  g.fillStyle = vgrad(g, 0, H, [[0, top], [0.54, mid], [1, low]]);
  g.fillRect(0, 0, w, H + 2);
}
/** A few soft flat-bottomed cumulus heaps (painted sky). */
function puffs(g, w, h, H, n, top, under, r, y0 = 0.08, y1 = 0.3) {
  for (let i = 0; i < n; i++) {
    const cx = w * (0.08 + 0.84 * ((i + 0.5 + (r() - 0.5) * 0.6) / n));
    cloud(g, cx, H * (y0 + r() * (y1 - y0)) / 0.53 * 0.53 + h * 0.02, h * (0.28 + r() * 0.22), h * (0.05 + r() * 0.03), top, under, r);
  }
}
/** Uniform veil over everything painted so far above y (depth haze, never a glow). */
function haze(g, w, y, col, a) { g.fillStyle = rgba(col, a); g.fillRect(0, 0, w, y); }
/** A rolling band of land with a smooth top: base y, amplitude, seeded. */
function hills(g, w, base, amp, col, r, bottom = null, waves = 3) {
  const ph = r() * 6, ph2 = r() * 6;
  g.fillStyle = col;
  g.beginPath();
  g.moveTo(-2, bottom ?? base + amp * 2);
  for (let x = -2; x <= w + 4; x += Math.max(2, w / 160)) {
    const t = x / w;
    g.lineTo(x, base - amp * (0.55 + 0.3 * Math.sin(t * Math.PI * waves + ph) + 0.15 * Math.sin(t * Math.PI * waves * 2.7 + ph2)));
  }
  g.lineTo(w + 4, bottom ?? base + amp * 2);
  g.closePath();
  g.fill();
}
/** Mountains: jagged peaks with a lit left face, a shaded right face and optional snow seams. */
function peaks(g, w, base, hMax, n, col, r, { snow = null, shadeCol = null, x0 = -0.05, x1 = 1.05, jag = 0.35, snowLine = 0.62 } = {}) {
  const pts = [];
  const step = (x1 - x0) / n;
  for (let i = 0; i <= n; i++) {
    const t = x0 + step * i + (r() - 0.5) * step * 0.4;
    pts.push([t * w, base - hMax * (0.45 + r() * 0.55)]);
    if (i < n) pts.push([(t + step * (0.45 + r() * 0.1)) * w, base - hMax * (0.15 + r() * jag)]);
  }
  g.fillStyle = col;
  g.beginPath(); g.moveTo(pts[0][0], base + 2);
  for (const [x, y] of pts) g.lineTo(x, y);
  g.lineTo(pts[pts.length - 1][0], base + 2); g.closePath(); g.fill();
  const sc = shadeCol || shade(col, 0.22);
  for (let i = 1; i < pts.length; i += 2) {
    const [px, py] = pts[i - 1], [vx, vy] = pts[i];
    if (py > vy) continue;
    // shaded right flank of each peak: peak → valley → down to the base
    g.fillStyle = sc;
    g.beginPath(); g.moveTo(px, py); g.lineTo(vx, vy); g.lineTo(vx, base + 2); g.lineTo(px + (vx - px) * 0.25, base + 2); g.closePath(); g.fill();
    if (snow) {
      const sy = py + (base - py) * (1 - snowLine);
      g.fillStyle = snow;
      g.beginPath(); g.moveTo(px, py);
      const a = [lerp(px, pts[Math.max(0, i - 2)][0], 0.32), lerp(py, pts[Math.max(0, i - 2)][1], 0.32)];
      g.lineTo(a[0], Math.min(sy, a[1] + (base - py) * 0.08));
      g.lineTo(lerp(px, vx, 0.12), sy - (base - py) * 0.05);
      g.lineTo(lerp(px, vx, 0.22), sy + (base - py) * 0.02);
      g.lineTo(lerp(px, vx, 0.34), lerp(py, vy, 0.34));
      g.closePath(); g.fill();
      g.fillStyle = shade(snow, 0.16);
      g.beginPath(); g.moveTo(px, py); g.lineTo(lerp(px, vx, 0.34), lerp(py, vy, 0.34)); g.lineTo(lerp(px, vx, 0.18), sy); g.closePath(); g.fill();
    }
  }
}
/** Open water between y0 and y1: graded, with horizontal streaks that break reflections. */
function water(g, w, y0, y1, top, bottom, streak, r, n = 24, a = 0.5) {
  g.fillStyle = vgrad(g, y0, y1, [[0, top], [1, bottom]]);
  g.fillRect(0, y0, w, y1 - y0 + 1);
  g.fillStyle = rgba(streak, a);
  for (let i = 0; i < n; i++) {
    const y = lerp(y0 + 2, y1 - 2, Math.pow(r(), 0.85));
    g.fillRect(r() * w, y, w * (0.02 + r() * 0.1) * (0.4 + (y - y0) / (y1 - y0)), Math.max(1, (y1 - y0) * 0.012));
  }
}
/** A walkable plane from y0 to the stage foot, darker far and lighter near. */
function plane(g, w, y0, h, far, near, mid = null) {
  g.fillStyle = vgrad(g, y0, h, mid ? [[0, far], [0.5, mid], [1, near]] : [[0, far], [1, near]]);
  g.fillRect(0, y0, w, h - y0);
}
/** The two receding seams of §8 (and any more): soft curved horizontals. */
function seams(g, w, h, ys, col, a, bow = 0.02) {
  g.strokeStyle = rgba(col, a);
  g.lineWidth = Math.max(1, h * 0.004);
  for (const y of ys) { g.beginPath(); g.moveTo(0, h * y); g.quadraticCurveTo(w * 0.5, h * (y - bow), w, h * y); g.stroke(); }
}
/** Ground rows that widen toward the camera (y of row k of n between y0 and y1). */
const rowY = (y0, y1, k, n, p = 1.7) => y0 + (y1 - y0) * Math.pow(k / n, p);
/** Stone setts / pavers in perspective: rows widen toward the camera, joints staggered. */
function pavers(g, w, y0, y1, col, joint, r, { rows = 9, across = 9, vary = 0.06, vx = 0.5 } = {}) {
  g.fillStyle = col; g.fillRect(0, y0, w, y1 - y0);
  for (let k = 0; k < rows; k++) {
    const a = rowY(y0, y1, k, rows), b = rowY(y0, y1, k + 1, rows);
    const t = (k + 0.5) / rows;
    const cell = (w / across) * (0.35 + t * 0.9);
    let x = -((k * 0.5) % 1) * cell - r() * cell * 0.5;
    while (x < w) {
      const cw = cell * (0.8 + r() * 0.4);
      g.fillStyle = mix(col, r() < 0.5 ? '#FFFDF2' : '#142C46', r() * vary);
      const gap = Math.max(1, (b - a) * 0.07);
      g.fillRect(x + gap, a + gap, cw - gap * 2, b - a - gap * 2);
      // the lit top edge of each stone (upper-left light)
      g.fillStyle = rgba('#FFFDF2', 0.08);
      g.fillRect(x + gap, a + gap, cw - gap * 2, Math.max(1, (b - a) * 0.14));
      x += cw;
    }
    g.fillStyle = rgba(joint, 0.55);
    g.fillRect(0, a, w, Math.max(1, (b - a) * 0.06));
  }
  void vx;
}
/** Boards running toward the camera from a vanishing point at (vx·w, vy). */
function boards(g, w, y0, y1, vy, tones, r, { n = 16, vx = 0.5, joint = null } = {}) {
  const cx = w * vx;
  const at = (xb, y) => cx + (xb - cx) * ((y - vy) / (y1 - vy));
  const span = Math.max(w * 2.2, w * 1.15 * (y1 - vy) / Math.max(1, y0 - vy));
  n = Math.round(n * span / (w * 2.2));
  for (let i = 0; i < n; i++) {
    const xa = cx - span / 2 + (span / n) * i, xb = xa + span / n;
    g.fillStyle = tones[i % tones.length] === undefined ? tones[0] : mix(tones[i % tones.length], tones[(i + 1) % tones.length], r() * 0.3);
    g.beginPath(); g.moveTo(at(xa, y0), y0); g.lineTo(at(xb, y0), y0); g.lineTo(at(xb, y1), y1); g.lineTo(at(xa, y1), y1); g.closePath(); g.fill();
  }
  if (joint) {
    g.strokeStyle = joint; g.lineWidth = Math.max(1, (y1 - y0) * 0.006);
    for (let i = 0; i <= n; i++) { const xa = cx - span / 2 + (span / n) * i; g.beginPath(); g.moveTo(at(xa, y0), y0); g.lineTo(at(xa, y1), y1); g.stroke(); }
  }
}
/** A perspective chequer (or tile grid): rows widen toward the camera, columns converge on (vx·w, vy). */
function checker(g, w, y0, y1, vy, cols, rows, c1, c2, vx = 0.5) {
  const cx = w * vx, span = w * 1.15 * (y1 - vy) / Math.max(1, y0 - vy);
  cols = Math.ceil(cols * span / (w * 1.6) / 2) * 2;
  const at = (xb, y) => cx + (xb - cx) * ((y - vy) / (y1 - vy));
  for (let k = 0; k < rows; k++) {
    const a = rowY(y0, y1, k, rows, 1.5), b = rowY(y0, y1, k + 1, rows, 1.5);
    for (let i = 0; i < cols; i++) {
      const xa = cx - span / 2 + (span / cols) * i, xb = xa + span / cols;
      g.fillStyle = (i + k) % 2 ? c2 : c1;
      g.beginPath(); g.moveTo(at(xa, a), a); g.lineTo(at(xb, a), a); g.lineTo(at(xb, b), b); g.lineTo(at(xa, b), b); g.closePath(); g.fill();
    }
  }
}
/** One window: recessed glass with a darker jamb (upper third carries muted sky), frame and sill. */
function pane(g, x, y, ww, wh, { glass = '#6E8FA6', frame = '#F2EEDC', sky = null, lit = false, mullion = true, arch = false } = {}) {
  const f = Math.max(1, ww * (ww > wh * 1.5 || ww > 40 ? 0.04 : 0.12));
  const open = glass === 'none';             // a frame round a view painted underneath
  if (open) {
    g.fillStyle = frame;
    g.beginPath(); g.rect(x, y, ww, wh); g.rect(x + f, y + f, ww - 2 * f, wh - 2 * f); g.fill('evenodd');
    if (mullion) { g.fillRect(x + ww / 2 - f * 0.4, y, f * 0.8, wh); g.fillRect(x, y + wh * 0.45, ww, f * 0.7); }
    g.fillStyle = rgba('#142C46', 0.12); g.fillRect(x + f, y + f, ww - 2 * f, Math.max(1, f * 1.4)); // head shade
    g.fillStyle = shade(frame, 0.2); g.fillRect(x - f * 0.5, y + wh, ww + f, Math.max(1, f * 1.2));
    return;
  }
  g.fillStyle = frame;
  if (arch) { g.beginPath(); g.moveTo(x, y + wh); g.lineTo(x, y + ww / 2); g.arc(x + ww / 2, y + ww / 2, ww / 2, Math.PI, 0); g.lineTo(x + ww, y + wh); g.closePath(); g.fill(); }
  else g.fillRect(x, y, ww, wh);
  const ix = x + f, iy = y + f, iw = ww - 2 * f, ih = wh - 2 * f;
  g.fillStyle = glass;
  if (arch) { g.beginPath(); g.moveTo(ix, iy + ih); g.lineTo(ix, iy + iw / 2); g.arc(ix + iw / 2, iy + iw / 2, iw / 2, Math.PI, 0); g.lineTo(ix + iw, iy + ih); g.closePath(); g.fill(); }
  else g.fillRect(ix, iy, iw, ih);
  if (sky) { g.fillStyle = rgba(sky, 0.35); g.fillRect(ix, iy + (arch ? iw * 0.5 : 0), iw, ih * 0.3); }
  g.fillStyle = rgba('#142C46', 0.25); g.fillRect(ix + iw - Math.max(1, iw * 0.18), iy, Math.max(1, iw * 0.18), ih); // jamb shade
  if (mullion && iw > 6) { g.fillStyle = frame; g.fillRect(ix + iw / 2 - f * 0.35, iy, f * 0.7, ih); g.fillRect(ix, iy + ih * 0.45, iw, f * 0.6); }
  g.fillStyle = shade(frame, 0.2); g.fillRect(x - f * 0.5, y + wh, ww + f, Math.max(1, f * 0.9)); // sill
  if (lit) EMIT.push({ x: ix, y: iy + (arch ? iw * 0.5 : 0), w: iw, h: ih - (arch ? iw * 0.5 : 0) });
}
/**
 * A building front standing on `base`: flat wall with a broad lit plane, a
 * slim right return, a roof (flat, pitched, step, neck, bell, mansard,
 * tiled), windows in a grid and an optional door. Returns its top y.
 */
function facade(g, x, base, fw, fh, o = {}) {
  const wall = o.wall || '#E6D3B3';
  const ret = o.ret ?? fw * 0.08;
  const top = base - fh;
  // right return (shade side)
  if (ret > 0) {
    g.fillStyle = shade(wall, 0.28);
    g.beginPath(); g.moveTo(x + fw, top); g.lineTo(x + fw + ret, top + ret * 0.4); g.lineTo(x + fw + ret, base); g.lineTo(x + fw, base); g.closePath(); g.fill();
  }
  g.fillStyle = wall; g.fillRect(x, top, fw, fh);
  g.fillStyle = rgba('#FFFDF2', 0.1); g.fillRect(x, top, fw * 0.4, fh);                // broad lit plane
  // roof
  const rc = o.roofCol || shade(wall, 0.35);
  const rh = o.roofH ?? fw * 0.45;
  g.fillStyle = rc;
  g.beginPath();
  switch (o.roof) {
    case 'pitched':
      g.moveTo(x - fw * 0.04, top); g.lineTo(x + fw / 2, top - rh); g.lineTo(x + fw * 1.04, top); break;
    case 'step': { // stepped gable, in the wall colour
      g.fillStyle = wall;
      const s = 4;
      g.moveTo(x, top);
      for (let i = 0; i < s; i++) { const yy = top - rh * (i + 1) / s, ins = fw * 0.5 * (i + 1) / (s + 1); g.lineTo(x + ins - fw * 0.06, top - rh * i / s); g.lineTo(x + ins - fw * 0.06, yy); g.lineTo(x + ins, yy); }
      g.lineTo(x + fw / 2 - fw * 0.08, top - rh * 1.08); g.lineTo(x + fw / 2 + fw * 0.08, top - rh * 1.08);
      for (let i = s - 1; i >= 0; i--) { const yy = top - rh * (i + 1) / s, ins = fw * 0.5 * (i + 1) / (s + 1); g.lineTo(x + fw - ins, yy); g.lineTo(x + fw - ins + fw * 0.06, yy); g.lineTo(x + fw - ins + fw * 0.06, top - rh * i / s); }
      g.lineTo(x + fw, top); break;
    }
    case 'neck': // a raised neck with curved shoulders, in the wall colour
      g.fillStyle = wall;
      g.moveTo(x, top); g.quadraticCurveTo(x + fw * 0.08, top - rh * 0.4, x + fw * 0.26, top - rh * 0.45);
      g.lineTo(x + fw * 0.26, top - rh); g.quadraticCurveTo(x + fw / 2, top - rh * 1.22, x + fw * 0.74, top - rh);
      g.lineTo(x + fw * 0.74, top - rh * 0.45); g.quadraticCurveTo(x + fw * 0.92, top - rh * 0.4, x + fw, top); break;
    case 'bell':
      g.fillStyle = wall;
      g.moveTo(x, top); g.bezierCurveTo(x + fw * 0.1, top - rh * 0.1, x + fw * 0.12, top - rh * 0.9, x + fw * 0.5, top - rh);
      g.bezierCurveTo(x + fw * 0.88, top - rh * 0.9, x + fw * 0.9, top - rh * 0.1, x + fw, top); break;
    case 'mansard':
      g.moveTo(x - fw * 0.02, top); g.lineTo(x + fw * 0.07, top - rh * 0.8); g.lineTo(x + fw * 0.93, top - rh * 0.8); g.lineTo(x + fw * 1.02, top); break;
    case 'tiled': // low terracotta pitch
      g.moveTo(x - fw * 0.06, top + rh * 0.05); g.lineTo(x + fw * 0.5, top - rh * 0.3); g.lineTo(x + fw * 1.06, top + rh * 0.05); break;
    default: // flat with a cornice
      g.rect(x - fw * 0.02, top - Math.max(2, fh * 0.03), fw * 1.04, Math.max(2, fh * 0.03));
  }
  g.closePath(); g.fill();
  if (o.roof === 'neck' || o.roof === 'bell' || o.roof === 'step') { // a white coping line traces the gable
    g.fillStyle = o.trim || '#F4F0E8'; g.fillRect(x + fw * 0.4, top - rh * 0.62, fw * 0.2, Math.max(2, rh * 0.18)); // the hoist-beam window
    g.fillStyle = shade(wall, 0.45); g.fillRect(x + fw * 0.48, top - rh * 0.86, fw * 0.04, rh * 0.18); // the hoist beam
  }
  if (o.roof === 'mansard' && o.dormers !== false) {
    for (let i = 0; i < Math.max(1, Math.round(fw / (rh * 1.1))); i++) {
      const n = Math.max(1, Math.round(fw / (rh * 1.1)));
      const dx = x + fw * (i + 0.5) / n - rh * 0.16;
      pane(g, dx, top - rh * 0.62, rh * 0.32, rh * 0.42, { glass: o.glass || '#5E7A8E', frame: o.trim || '#F4F0E8', lit: o.litWin && (i % 2 === 0) });
    }
  }
  // windows
  const W0 = o.win;
  if (W0) {
    const cols = W0.cols, rows = W0.rows;
    const mx = fw * (W0.mx ?? 0.14), myTop = fh * (W0.myTop ?? 0.12), myBot = fh * (W0.myBot ?? (o.door ? 0.3 : 0.12));
    const cw = (fw - 2 * mx) / cols, rh2 = (fh - myTop - myBot) / rows;
    const ww = cw * (W0.wFrac ?? 0.55), wh = rh2 * (W0.hFrac ?? 0.62);
    let n = 0;
    for (let ry = 0; ry < rows; ry++) for (let cx = 0; cx < cols; cx++) {
      const px = x + mx + cw * cx + (cw - ww) / 2, py = top + myTop + rh2 * ry + (rh2 - wh) * 0.3;
      pane(g, px, py, ww, wh, { glass: W0.glass || '#5E7A8E', frame: W0.frame || o.trim || '#F4F0E8', sky: W0.sky, lit: !!(o.litWin && ((n++ * 7 + (o.seed || 0)) % 3 !== 0)), arch: W0.arch, mullion: W0.mullion !== false });
      if (W0.balcony && ry < rows) { // wrought iron balcony rail under each window
        g.strokeStyle = W0.balcony; g.lineWidth = Math.max(1, ww * 0.05);
        const by = py + wh + Math.max(1, wh * 0.06);
        g.beginPath(); g.moveTo(px - ww * 0.12, by); g.lineTo(px + ww * 1.12, by); g.stroke();
        g.beginPath(); g.moveTo(px - ww * 0.12, by + wh * 0.26); g.lineTo(px + ww * 1.12, by + wh * 0.26); g.stroke();
        for (let k = 0; k <= 6; k++) { const bx = px - ww * 0.12 + ww * 1.24 * k / 6; g.beginPath(); g.moveTo(bx, by); g.lineTo(bx, by + wh * 0.26); g.stroke(); }
      }
    }
  }
  if (o.door) {
    const dw = fw * (o.doorW ?? 0.22), dh = fh * (o.doorH ?? 0.24);
    const dx = x + fw * (o.doorX ?? 0.5) - dw / 2;
    g.fillStyle = shade(wall, 0.25); g.fillRect(dx - dw * 0.08, base - dh - dw * 0.08, dw * 1.16, dh + dw * 0.08);
    g.fillStyle = o.door; g.fillRect(dx, base - dh, dw, dh);
    g.fillStyle = rgba('#142C46', 0.2); g.fillRect(dx + dw * 0.78, base - dh, dw * 0.22, dh);
  }
  // eaves occlusion under the roof line
  g.fillStyle = rgba('#24203E', 0.16); g.fillRect(x, top, fw, Math.max(1, fh * 0.035));
  return top - (o.roof && o.roof !== 'flat' ? rh : 0);
}
/** A dense distant skyline: blocks of varied height, flat and hazed, with a few lit windows at night. */
function skyline(g, w, base, minH, maxH, col, r, { x0 = 0, x1 = 1, gap = 0.004, lit = 0, win = null } = {}) {
  let x = w * x0;
  while (x < w * x1) {
    const bw = w * (0.018 + r() * 0.035), bh = minH + r() * (maxH - minH);
    g.fillStyle = mix(col, r() < 0.5 ? '#FFFDF2' : '#142C46', r() * 0.12);
    g.fillRect(x, base - bh, bw, bh + 1);
    g.fillStyle = shade(col, 0.15); g.fillRect(x + bw * 0.8, base - bh, bw * 0.2, bh + 1);
    if (win) {
      g.fillStyle = win;
      for (let yy = base - bh + bh * 0.08; yy < base - bh * 0.06; yy += Math.max(3, bh * 0.07)) for (let xx = x + bw * 0.12; xx < x + bw * 0.72; xx += Math.max(3, bw * 0.2)) {
        if (r() < 0.55) { const ww = Math.max(1, bw * 0.09), wh = Math.max(1, bh * 0.025); g.fillRect(xx, yy, ww, wh); if (lit && r() < lit) EMIT.push({ x: xx, y: yy, w: ww, h: wh }); }
      }
    }
    x += bw + w * gap * r();
  }
}
/** A round-crowned broadleaf (lime, maple, plane): clustered lobes, one lit crown, a shared shade mass. */
function broadleaf(g, x, base, ht, { lit = '#9CCB6A', mid = '#5C9E50', dark = '#2F6A48', trunk = '#5A4334' } = {}, r) {
  const cw = ht * (0.62 + r() * 0.12);
  g.fillStyle = trunk; g.fillRect(x - ht * 0.025, base - ht * 0.42, ht * 0.05, ht * 0.42);
  const cy = base - ht * 0.62;
  const lobe = (dx, dy, rr, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(x + dx, cy + dy, rr, rr * 0.86, 0, 0, Math.PI * 2); g.fill(); };
  for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2; lobe(Math.cos(a) * cw * 0.28, Math.sin(a) * ht * 0.16 + ht * 0.04, cw * (0.2 + r() * 0.06), dark); }
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + 0.4; lobe(Math.cos(a) * cw * 0.22 - cw * 0.04, Math.sin(a) * ht * 0.12 - ht * 0.02, cw * (0.18 + r() * 0.05), mid); }
  for (let i = 0; i < 4; i++) lobe(-cw * (0.1 + r() * 0.14), -ht * (0.08 + r() * 0.12), cw * (0.1 + r() * 0.05), lit);
}
/** A palm: a curved trunk with rings and a crown of drooping fronds. */
function palmTree(g, x, base, ht, { frond = '#4E9A57', dark = '#2F6A48', trunk = '#8A6A4C' } = {}, r, lean = 0.12) {
  const tx = x + ht * lean, ty = base - ht;
  g.strokeStyle = trunk; g.lineCap = 'round'; g.lineWidth = ht * 0.045;
  g.beginPath(); g.moveTo(x, base); g.quadraticCurveTo(x + ht * lean * 0.1, base - ht * 0.6, tx, ty); g.stroke();
  g.strokeStyle = shade(trunk, 0.3); g.lineWidth = Math.max(1, ht * 0.008);
  for (let i = 1; i < 12; i++) { const t = i / 12; const px = lerp(x, tx, t * t), py = lerp(base, ty, t); g.beginPath(); g.moveTo(px - ht * 0.02, py); g.lineTo(px + ht * 0.02, py - ht * 0.006); g.stroke(); }
  const n = 9;
  for (let i = 0; i < n; i++) {
    const a = -Math.PI * 0.95 + (i / (n - 1)) * Math.PI * 0.9 + (r() - 0.5) * 0.2;
    const len = ht * (0.36 + r() * 0.12);
    const ex = tx + Math.cos(a) * len, ey = ty + Math.sin(a) * len * 0.5 + len * 0.42;
    g.fillStyle = i % 2 ? frond : dark;
    g.beginPath(); g.moveTo(tx, ty);
    g.quadraticCurveTo(tx + Math.cos(a) * len * 0.55, ty + Math.sin(a) * len * 0.55 - len * 0.12, ex, ey);
    g.quadraticCurveTo(tx + Math.cos(a) * len * 0.5, ty + Math.sin(a) * len * 0.45 + len * 0.06, tx, ty + ht * 0.02);
    g.closePath(); g.fill();
  }
}
/** A narrow cypress: one tall flame with a lit left edge. */
function cypressTree(g, x, base, ht, { lit = '#5E8E4E', dark = '#2D5238' } = {}) {
  const w = ht * 0.14;
  g.fillStyle = dark;
  g.beginPath(); g.moveTo(x, base - ht); g.bezierCurveTo(x + w * 0.9, base - ht * 0.7, x + w * 0.8, base - ht * 0.15, x, base); g.bezierCurveTo(x - w * 0.8, base - ht * 0.15, x - w * 0.9, base - ht * 0.7, x, base - ht); g.fill();
  g.fillStyle = lit;
  g.beginPath(); g.moveTo(x, base - ht); g.bezierCurveTo(x - w * 0.85, base - ht * 0.7, x - w * 0.75, base - ht * 0.2, x - w * 0.1, base - ht * 0.05); g.bezierCurveTo(x - w * 0.3, base - ht * 0.4, x - w * 0.2, base - ht * 0.8, x, base - ht); g.fill();
}
/** Iron railing: a top rail, a lower rail and posts (stage-facing, flat). */
function railing(g, x0, x1, y, ht, col, step) {
  g.fillStyle = col;
  const t = Math.max(1, ht * 0.06);
  g.fillRect(x0, y - ht, x1 - x0, t);
  g.fillRect(x0, y - ht * 0.15, x1 - x0, t * 0.8);
  for (let x = x0; x <= x1; x += step) g.fillRect(x, y - ht, Math.max(1, t * 0.8), ht);
}
/** A street lamp: post, arm and a glass head that relights at night. */
function lampPost(g, x, base, ht, col = '#25323F', glass = '#E9E2C6') {
  g.fillStyle = col;
  g.fillRect(x - ht * 0.012, base - ht, ht * 0.024, ht);
  g.fillRect(x - ht * 0.03, base - ht * 0.04, ht * 0.06, ht * 0.04);
  g.fillStyle = glass;
  g.beginPath(); g.moveTo(x - ht * 0.05, base - ht * 0.98); g.lineTo(x + ht * 0.05, base - ht * 0.98); g.lineTo(x + ht * 0.035, base - ht * 0.88); g.lineTo(x - ht * 0.035, base - ht * 0.88); g.closePath(); g.fill();
  g.fillStyle = col; g.fillRect(x - ht * 0.06, base - ht * 1.01, ht * 0.12, ht * 0.03);
  EMIT.push({ x: x - ht * 0.035, y: base - ht * 0.97, w: ht * 0.07, h: ht * 0.08, lamp: true });
}
/** Night for an outdoor stage: one grade (the world's multiply and wash), then lit glass on top. */
function nightPass(g, w, h) {
  g.save();
  g.globalCompositeOperation = 'multiply';
  g.fillStyle = rgba('#425789', 0.68 * 0.85 + 0.15); g.fillRect(0, 0, w, h);
  g.globalCompositeOperation = 'source-over';
  g.fillStyle = rgba('#182644', 0.12); g.fillRect(0, 0, w, h);
  g.restore();
  for (const e of EMIT) { g.fillStyle = e.lamp ? '#FFE4A8' : '#FFC86E'; g.globalAlpha = e.lamp ? 1 : 0.9; g.fillRect(e.x, e.y, e.w, e.h); }
  g.globalAlpha = 1;
}
/** C's registered map tree, hazed toward the sky colour, standing on base. */
function standTree(g, code, x, base, ht, alpha = 1) {
  const t = mapTree(code, ht);
  if (!t) return false;
  g.save(); g.globalAlpha = alpha;
  g.drawImage(t.canvas, x - t.px, base - t.py);
  g.restore();
  return true;
}

// ═══ OTTAWA · Parliament Hill (Ace's warm-up on the Hill) ═══
function paintOttawa(g, w, h, night, r) {
  const H = H0(h);
  skyBand(g, w, H, '#7FB8E4', '#BCDCEF', '#E6F1F2');
  puffs(g, w, h, H, 4, rgba('#FFFDF2', 0.88), rgba('#C9D9E4', 0.72), r, 0.05, 0.2);
  hills(g, w, H - h * 0.04, h * 0.05, '#A9C2B8', r, H + 2, 2);          // the Gatineau hills across the river
  const stone = '#DCC9A4', stoneD = '#B59F7C', copper = '#5FA493', copperD = '#3E7D6E';
  const cx = w * 0.5, base = H + h * 0.03;
  // Centre Block: a long Gothic front, buttress bays, a copper roof with pavilion towers
  const bw = Math.min(w * 1.05, h * 2.4), bh = h * 0.13, bx = cx - bw / 2;
  g.fillStyle = stone; g.fillRect(bx, base - bh, bw, bh);
  g.fillStyle = rgba('#FFFDF2', 0.12); g.fillRect(bx, base - bh, bw * 0.4, bh);
  const bays = Math.round(bw / (h * 0.05));
  for (let i = 0; i < bays; i++) {
    const x = bx + bw * (i + 0.5) / bays;
    g.fillStyle = stoneD; g.fillRect(x - h * 0.003, base - bh, h * 0.006, bh);              // buttress
    for (const fy of [0.22, 0.58]) { // two storeys of pointed windows
      const ww = h * 0.014, wh = bh * 0.26, wx = x + bw / bays * 0.2, wy = base - bh + bh * fy;
      g.fillStyle = '#4E6474'; g.beginPath(); g.moveTo(wx, wy + wh); g.lineTo(wx, wy + ww * 0.6); g.lineTo(wx + ww / 2, wy); g.lineTo(wx + ww, wy + ww * 0.6); g.lineTo(wx + ww, wy + wh); g.fill();
      if (night) EMIT.push({ x: wx + 1, y: wy + ww * 0.6, w: ww - 2, h: wh - ww * 0.6 });
    }
  }
  g.fillStyle = copper;
  g.beginPath(); g.moveTo(bx - h * 0.01, base - bh); g.lineTo(bx + h * 0.03, base - bh - h * 0.045); g.lineTo(bx + bw - h * 0.03, base - bh - h * 0.045); g.lineTo(bx + bw + h * 0.01, base - bh); g.fill();
  g.fillStyle = copperD; g.fillRect(bx, base - bh - h * 0.012, bw, h * 0.004);
  for (const s2 of [-1, 1]) for (const k of [0.22, 0.42]) {
    const px = cx + s2 * bw * k, pw = h * 0.06;
    g.fillStyle = stone; g.fillRect(px - pw / 2, base - bh - h * 0.06, pw, bh + h * 0.06);
    g.fillStyle = shade(stone, 0.2); g.fillRect(px + pw * 0.3, base - bh - h * 0.06, pw * 0.2, bh + h * 0.06);
    g.fillStyle = copperD; g.beginPath(); g.moveTo(px - pw * 0.6, base - bh - h * 0.06); g.lineTo(px, base - bh - h * 0.06 - pw * 1.3); g.lineTo(px + pw * 0.6, base - bh - h * 0.06); g.fill();
    g.fillStyle = copper; g.beginPath(); g.moveTo(px - pw * 0.6, base - bh - h * 0.06); g.lineTo(px, base - bh - h * 0.06 - pw * 1.3); g.lineTo(px + pw * 0.05, base - bh - h * 0.06); g.fill();
  }
  // the Peace Tower: stone shaft with corner buttresses, clock faces, a green copper spire and the flag
  const tw = h * 0.09, th = h * 0.33, ty = base - th;
  g.fillStyle = stone; g.fillRect(cx - tw / 2, ty, tw, th);
  g.fillStyle = rgba('#FFFDF2', 0.14); g.fillRect(cx - tw / 2, ty, tw * 0.35, th);
  g.fillStyle = shade(stone, 0.22); g.fillRect(cx + tw * 0.28, ty, tw * 0.22, th);
  g.fillStyle = stoneD; g.fillRect(cx - tw / 2 - h * 0.006, ty + th * 0.25, h * 0.008, th * 0.75); g.fillRect(cx + tw / 2 - h * 0.002, ty + th * 0.25, h * 0.008, th * 0.75);
  for (let k = 0; k < 3; k++) { const yy = ty + th * (0.36 + k * 0.17); g.fillStyle = '#4E6474'; g.fillRect(cx - tw * 0.26, yy, tw * 0.14, th * 0.1); g.fillRect(cx + tw * 0.04, yy, tw * 0.14, th * 0.1); }
  g.fillStyle = '#4E6474'; g.beginPath(); g.moveTo(cx - tw * 0.3, ty + th * 0.3); g.lineTo(cx - tw * 0.3, ty + th * 0.2); g.lineTo(cx, ty + th * 0.15); g.lineTo(cx + tw * 0.3, ty + th * 0.2); g.lineTo(cx + tw * 0.3, ty + th * 0.3); g.fill(); // the belfry
  g.fillStyle = '#F4F0E8'; g.beginPath(); g.arc(cx, ty + th * 0.08, tw * 0.26, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#142C46'; g.lineWidth = Math.max(1, tw * 0.04); g.lineCap = 'round';
  g.beginPath(); g.moveTo(cx, ty + th * 0.08); g.lineTo(cx, ty + th * 0.08 - tw * 0.17); g.moveTo(cx, ty + th * 0.08); g.lineTo(cx + tw * 0.12, ty + th * 0.08 + tw * 0.04); g.stroke();
  for (const s2 of [-1, 1]) { g.fillStyle = copperD; g.beginPath(); g.moveTo(cx + s2 * tw * 0.5 - h * 0.008, ty); g.lineTo(cx + s2 * tw * 0.5, ty - h * 0.04); g.lineTo(cx + s2 * tw * 0.5 + h * 0.008, ty); g.fill(); }
  g.fillStyle = copper; g.beginPath(); g.moveTo(cx - tw * 0.55, ty); g.lineTo(cx, ty - h * 0.16); g.lineTo(cx + tw * 0.55, ty); g.fill();
  g.fillStyle = copperD; g.beginPath(); g.moveTo(cx, ty - h * 0.16); g.lineTo(cx + tw * 0.55, ty); g.lineTo(cx + tw * 0.08, ty); g.fill();
  g.fillStyle = '#6B5A3A'; g.fillRect(cx - h * 0.002, ty - h * 0.2, Math.max(2, h * 0.004), h * 0.045);
  g.fillStyle = '#D24C45'; g.fillRect(cx + h * 0.002, ty - h * 0.2, h * 0.04, h * 0.022);
  g.fillStyle = '#FFFDF2'; g.fillRect(cx + h * 0.012, ty - h * 0.2, h * 0.02, h * 0.022);
  g.fillStyle = '#D24C45'; g.beginPath(); g.arc(cx + h * 0.022, ty - h * 0.189, h * 0.005, 0, Math.PI * 2); g.fill();
  haze(g, w, base + 1, '#D6E6EE', 0.26);
  // the lawn sloping down to the walk, a low stone wall, lamp standards and maples
  g.fillStyle = '#7DBE5E'; g.fillRect(0, base, w, h * 0.07);
  g.fillStyle = '#6AAE52'; for (let i = 0; i < 60; i++) g.fillRect(r() * w, base + r() * h * 0.07, w * 0.03, Math.max(1, h * 0.003));
  g.fillStyle = '#BFAE8E'; g.fillRect(0, base + h * 0.07, w, h * 0.02);
  g.fillStyle = rgba('#FFFDF2', 0.25); g.fillRect(0, base + h * 0.07, w, h * 0.004);
  for (const fx of [0.02, 0.13, 0.88, 0.99]) {
    if (!standTree(g, O.MAPLE, w * fx, base + h * 0.07, h * 0.26)) broadleaf(g, w * fx, base + h * 0.07, h * 0.24, { lit: '#F28C4E', mid: '#D24C45', dark: '#8E3236' }, r);
  }
  lampPost(g, w * 0.36, base + h * 0.09, h * 0.24, '#2B3440');
  lampPost(g, w * 0.64, base + h * 0.09, h * 0.24, '#2B3440');
  pavers(g, w, base + h * 0.09, h, '#CDBFA4', '#8C7E66', r, { rows: 8, across: 7 });
  seams(g, w, h, [0.74, 0.87], '#6E604C', 0.18);
}

// ═══ LAB · Ottawa campus graph lab (Lab Mate) ═══
function paintLab(g, w, h, night, r) {
  const F = h * 0.66;                         // the wall meets the floor here
  g.fillStyle = '#E4E8DA'; g.fillRect(0, 0, w, F);
  g.fillStyle = '#D5DACB'; g.fillRect(0, F - h * 0.08, w, h * 0.08);   // dado
  g.fillStyle = shade('#D5DACB', 0.15); g.fillRect(0, F - h * 0.082, w, Math.max(1, h * 0.004));
  // tall window on the left: the campus green and a maple
  const wx = w * 0.04, wy = h * 0.1, ww = Math.min(w * 0.16, h * 0.34), wh = h * 0.42;
  g.fillStyle = '#CFE6F2'; g.fillRect(wx, wy, ww, wh);
  hills(g, wx + ww, wy + wh * 0.8, wh * 0.1, '#8CC46A', r, wy + wh, 1);
  g.save(); g.beginPath(); g.rect(wx, wy, ww, wh); g.clip();
  broadleaf(g, wx + ww * 0.6, wy + wh * 0.95, wh * 0.7, { lit: '#F28C4E', mid: '#D24C45', dark: '#8E3236' }, r);
  g.restore();
  pane(g, wx, wy, ww, wh, { glass: 'none', frame: '#F4F0E8', mullion: true });
  // the chalkboard: green slate in a timber frame, a graph of joined nodes, the triangle hung at its edge
  const bx = w * 0.26, by = h * 0.08, bw = w * 0.5, bh = h * 0.36;
  g.fillStyle = '#9A6E44'; g.fillRect(bx - h * 0.012, by - h * 0.012, bw + h * 0.024, bh + h * 0.03);
  g.fillStyle = '#2F5446'; g.fillRect(bx, by, bw, bh);
  g.fillStyle = rgba('#FFFDF2', 0.05); g.fillRect(bx, by, bw * 0.45, bh);
  g.fillStyle = '#7C5534'; g.fillRect(bx - h * 0.01, by + bh + h * 0.006, bw + h * 0.02, h * 0.014);   // chalk ledge
  g.fillStyle = '#F4F0E8'; g.fillRect(bx + bw * 0.1, by + bh + h * 0.004, h * 0.018, h * 0.006);
  const nodes = []; const rr = rng(77);
  for (let i = 0; i < 9; i++) nodes.push([bx + bw * (0.08 + 0.84 * rr()), by + bh * (0.14 + 0.72 * rr())]);
  g.strokeStyle = rgba('#F4F0E8', 0.78); g.lineWidth = Math.max(1, h * 0.004); g.lineCap = 'round';
  for (let i = 0; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++) if (rr() < 0.28) { g.beginPath(); g.moveTo(...nodes[i]); g.lineTo(...nodes[j]); g.stroke(); }
  for (const [x, y] of nodes) { g.beginPath(); g.arc(x, y, h * 0.014, 0, Math.PI * 2); g.stroke(); }
  g.fillStyle = rgba('#F4F0E8', 0.12); for (let i = 0; i < 6; i++) g.fillRect(bx + bw * rr(), by + bh * rr(), bw * 0.12, Math.max(1, h * 0.006)); // erased smears
  // the big timber chalk triangle (set square) hanging from a nail at the board's right
  const tx = bx + bw + h * 0.03, ty = by + h * 0.02, ts = h * 0.2;
  g.fillStyle = '#D8A866'; g.beginPath(); g.moveTo(tx, ty); g.lineTo(tx, ty + ts); g.lineTo(tx + ts * 0.62, ty + ts); g.closePath(); g.fill();
  g.fillStyle = '#E4E8DA'; g.beginPath(); g.moveTo(tx + ts * 0.12, ty + ts * 0.36); g.lineTo(tx + ts * 0.12, ty + ts * 0.88); g.lineTo(tx + ts * 0.42, ty + ts * 0.88); g.closePath(); g.fill();
  g.fillStyle = shade('#D8A866', 0.3); g.fillRect(tx, ty, Math.max(1, ts * 0.03), ts);
  // a shelf of binders on the right
  const sx = w * 0.84;
  g.fillStyle = '#B98D5E'; g.fillRect(sx, h * 0.22, w * 0.15, h * 0.012);
  for (let i = 0; i < 9; i++) { g.fillStyle = ['#3960A5', '#D24C45', '#E8B04C', '#267355', '#674BA2'][i % 5]; g.fillRect(sx + w * 0.012 * i + w * 0.004, h * 0.15 + (i % 3) * h * 0.006, w * 0.01, h * 0.07 - (i % 3) * h * 0.006); }
  // desks along the wall: a bench top with a lamp and a terminal
  g.fillStyle = '#C8B08A'; g.fillRect(0, F - h * 0.11, w, h * 0.02);
  g.fillStyle = shade('#C8B08A', 0.35); g.fillRect(0, F - h * 0.09, w, h * 0.09);
  for (let x = w * 0.08; x < w; x += w * 0.18) { g.fillStyle = shade('#C8B08A', 0.45); g.fillRect(x, F - h * 0.085, w * 0.004 + 1, h * 0.085); }
  g.fillStyle = '#2A3644'; g.fillRect(w * 0.62, F - h * 0.18, h * 0.1, h * 0.07); g.fillStyle = '#4F7A92'; g.fillRect(w * 0.62 + h * 0.006, F - h * 0.174, h * 0.088, h * 0.056);
  // linoleum floor: pale squares receding, two seams
  plane(g, w, F, h, '#BFC6B6', '#D6DCCC');
  g.strokeStyle = rgba('#8C9586', 0.5); g.lineWidth = Math.max(1, h * 0.003);
  for (let k = 1; k < 7; k++) { const y = rowY(F, h, k, 7); g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  for (let i = -12; i <= 12; i++) { const xb = w / 2 + i * w * 0.12; g.beginPath(); g.moveTo(w / 2 + (xb - w / 2) * 0.25, F); g.lineTo(xb, h); g.stroke(); }
  g.fillStyle = rgba('#24203E', 0.12); g.fillRect(0, F, w, h * 0.02);   // contact under the wall
}

// ═══ TERMINAL · a departures hall: split-flap board, glass, terrazzo ═══
function paintTerminal(view) {
  return (g, w, h, night, r) => {
    const F = h * 0.64;
    g.fillStyle = '#DCE0E2'; g.fillRect(0, 0, w, F);
    // the glass wall: mullioned bays with the outside (mountains at YVR, tarmac at YOW)
    const gy0 = h * 0.04, gy1 = F - h * 0.06;
    const sky0 = night ? '#22304A' : '#A9CBE6', sky1 = night ? '#3B4C66' : '#E2EEF4';
    g.fillStyle = vgrad(g, gy0, gy1, [[0, sky0], [1, sky1]]); g.fillRect(0, gy0, w, gy1 - gy0);
    if (view === 'yvr') {
      peaks(g, w, gy1 - h * 0.12, h * 0.22, 7, night ? '#3E5168' : '#7F98AE', r, { snow: night ? '#8FA0B4' : '#F4F7FA', snowLine: 0.42 });
      haze(g, w, gy1, night ? '#2A3A52' : '#DCE8F0', 0.3);
    } else {
      g.fillStyle = night ? '#2E3A44' : '#8FA4A8'; g.fillRect(0, gy1 - h * 0.1, w, h * 0.1);
      // a parked tail fin across the apron
      g.fillStyle = '#FFFDF2'; g.beginPath(); g.moveTo(w * 0.62, gy1 - h * 0.1); g.lineTo(w * 0.68, gy1 - h * 0.3); g.lineTo(w * 0.73, gy1 - h * 0.3); g.lineTo(w * 0.72, gy1 - h * 0.1); g.fill();
      g.fillStyle = '#D24C45'; g.beginPath(); g.moveTo(w * 0.665, gy1 - h * 0.25); g.lineTo(w * 0.68, gy1 - h * 0.3); g.lineTo(w * 0.73, gy1 - h * 0.3); g.lineTo(w * 0.726, gy1 - h * 0.25); g.fill();
    }
    g.fillStyle = '#8D9AA3';
    for (let x = 0; x <= w; x += Math.max(h * 0.22, w / 9)) g.fillRect(x - h * 0.005, gy0, h * 0.01, gy1 - gy0);
    g.fillRect(0, gy0 + (gy1 - gy0) * 0.62, w, h * 0.008);
    g.fillStyle = '#B9C2C7'; g.fillRect(0, 0, w, gy0); g.fillRect(0, gy1, w, F - gy1);
    // the split-flap board hung across the hall: dark case, rows of flaps
    const bw = Math.min(w * 0.62, h * 1.3), bh = h * 0.2, bx = w / 2 - bw / 2, by = h * 0.07;
    g.fillStyle = '#1E252E'; g.fillRect(bx - h * 0.01, by - h * 0.01, bw + h * 0.02, bh + h * 0.02);
    g.fillStyle = '#2B323C'; g.fillRect(bx, by, bw, bh);
    const rows = 5, cols = 22, fw = bw / cols, fh = bh / rows;
    const cities = ['TOFINO   0840 BOARDING', 'NANAIMO  0915 ON TIME', 'HALIFAX  1020 DELAYED', 'PARIS    1135 ON TIME', 'RABAT    1250 DELAYED'];
    g.font = `700 ${Math.round(fh * 0.56)}px "Nunito Sans", sans-serif`; g.textBaseline = 'middle'; g.textAlign = 'center';
    for (let ry = 0; ry < rows; ry++) for (let c = 0; c < cols; c++) {
      const x = bx + c * fw, y = by + ry * fh;
      g.fillStyle = '#14191F'; g.fillRect(x + fw * 0.06, y + fh * 0.1, fw * 0.88, fh * 0.8);
      g.fillStyle = '#20272F'; g.fillRect(x + fw * 0.06, y + fh * 0.1, fw * 0.88, fh * 0.38);
      g.fillStyle = '#0C1014'; g.fillRect(x + fw * 0.06, y + fh * 0.49, fw * 0.88, Math.max(1, fh * 0.03));
      const ch = cities[ry][c] || ' ';
      if (ch !== ' ' && fh > 7) { g.fillStyle = /DELAYED/.test(cities[ry]) && c > 14 ? '#FFCE58' : '#EDEAE0'; g.fillText(ch, x + fw / 2, y + fh * 0.52); }
    }
    g.fillStyle = '#7C8790'; g.fillRect(w / 2 - bw * 0.3, 0, h * 0.006, by - h * 0.01); g.fillRect(w / 2 + bw * 0.3, 0, h * 0.006, by - h * 0.01);
    // a row of gate seats at the wall foot and a bin
    g.fillStyle = '#3B4A5A'; for (let x = w * 0.02; x < w; x += h * 0.08) { if (Math.abs(x - w / 2) < h * 0.2) continue; g.fillRect(x, F - h * 0.07, h * 0.065, h * 0.03); g.fillRect(x + h * 0.005, F - h * 0.1, h * 0.055, h * 0.04); }
    g.fillStyle = '#6E7C86'; g.fillRect(0, F - h * 0.042, w, h * 0.006);
    // terrazzo floor: warm grey with chips and a brass inlay seam
    plane(g, w, F, h, '#BDB8AE', '#D6D0C4');
    for (let i = 0; i < 260; i++) { const t = Math.pow(r(), 0.7), y = lerp(F, h, t); g.fillStyle = rgba(['#8C857A', '#F4F0E8', '#A58F6E'][i % 3], 0.45); g.fillRect(r() * w, y, h * (0.002 + t * 0.004), h * (0.002 + t * 0.003)); }
    g.fillStyle = '#B89150'; g.fillRect(0, rowY(F, h, 2, 6), w, Math.max(1, h * 0.004)); g.fillRect(0, rowY(F, h, 5, 6), w, Math.max(1, h * 0.005));
    g.fillStyle = rgba('#FFFDF2', 0.12); for (let x = 0; x < w; x += Math.max(h * 0.22, w / 9)) g.fillRect(x, F + h * 0.01, h * 0.05, h * 0.12); // the windows' pale return on the polish
  };
}

// ═══ BAKERY · Nanaimo, the tasting counter (Bar Judge) ═══
function paintBakery(g, w, h, night, r) {
  const F = h * 0.66;
  // mint tile wall, a chalk menu, a window onto the harbour's masts
  g.fillStyle = '#CFE6DA'; g.fillRect(0, 0, w, F);
  g.strokeStyle = rgba('#9DBFAE', 0.6); g.lineWidth = Math.max(1, h * 0.002);
  for (let y = 0; y < F; y += h * 0.035) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  for (let y = 0, k = 0; y < F; y += h * 0.035, k++) for (let x = (k % 2) * h * 0.035; x < w; x += h * 0.07) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + h * 0.035); g.stroke(); }
  const wx = w * 0.06, wy = h * 0.08, ww = Math.min(w * 0.2, h * 0.42), wh = h * 0.3;
  g.fillStyle = night ? '#2A3B55' : '#BFDCEB'; g.fillRect(wx, wy, ww, wh);
  g.fillStyle = night ? '#24384A' : '#5D93A8'; g.fillRect(wx, wy + wh * 0.62, ww, wh * 0.38);
  g.strokeStyle = '#F4F0E8'; g.lineWidth = Math.max(1, h * 0.004);
  for (let i = 0; i < 4; i++) { const x = wx + ww * (0.15 + i * 0.22); g.beginPath(); g.moveTo(x, wy + wh * 0.62); g.lineTo(x + ww * 0.02, wy + wh * (0.12 + (i % 2) * 0.1)); g.stroke(); g.fillStyle = '#F4F0E8'; g.fillRect(x - ww * 0.06, wy + wh * 0.6, ww * 0.14, wh * 0.04); }
  pane(g, wx, wy, ww, wh, { glass: 'none', frame: '#7A4E36' });
  const mx = w * 0.62, my = h * 0.06, mw = Math.min(w * 0.3, h * 0.6), mh = h * 0.24;
  g.fillStyle = '#7A4E36'; g.fillRect(mx - h * 0.01, my - h * 0.01, mw + h * 0.02, mh + h * 0.02);
  g.fillStyle = '#29332F'; g.fillRect(mx, my, mw, mh);
  g.fillStyle = rgba('#F4F0E8', 0.75); for (let k = 0; k < 5; k++) { g.fillRect(mx + mw * 0.1, my + mh * (0.15 + k * 0.16), mw * (0.45 + r() * 0.25), Math.max(1, h * 0.006)); g.fillRect(mx + mw * 0.8, my + mh * (0.15 + k * 0.16), mw * 0.1, Math.max(1, h * 0.006)); }
  // the counter: a timber front, a glass case on top holding trays of three-layer bars
  const cy = F - h * 0.17, cTop = cy - h * 0.012;
  g.fillStyle = '#E9E2D0'; g.fillRect(0, cTop - h * 0.1, w, h * 0.1);            // the case's back
  for (let i = 0; i < 6; i++) {
    const tx = w * (0.04 + i * 0.16), tw = Math.min(w * 0.13, h * 0.3);
    if (tx > w) break;
    g.fillStyle = '#C8CCD0'; g.fillRect(tx, cTop - h * 0.018, tw, h * 0.01);      // the tray
    for (let k = 0; k < 4; k++) {
      const bx = tx + tw * (0.05 + k * 0.24), bw2 = tw * 0.2, by = cTop - h * 0.05;
      g.fillStyle = '#9C7650'; g.fillRect(bx, by + h * 0.022, bw2, h * 0.01);  // crumb base
      g.fillStyle = '#F2D37A'; g.fillRect(bx, by + h * 0.008, bw2, h * 0.014); // custard
      g.fillStyle = '#4A2F24'; g.fillRect(bx, by, bw2, h * 0.008);             // chocolate
    }
  }
  g.fillStyle = rgba('#D7FAFA', 0.22); g.fillRect(0, cTop - h * 0.1, w, h * 0.1);     // the case glass (muted sky)
  g.fillStyle = rgba('#FFFDF2', 0.18); for (let x = -h; x < w; x += h * 0.5) { g.beginPath(); g.moveTo(x, cTop); g.lineTo(x + h * 0.06, cTop - h * 0.1); g.lineTo(x + h * 0.1, cTop - h * 0.1); g.lineTo(x + h * 0.04, cTop); g.fill(); }
  g.fillStyle = '#8A6248'; g.fillRect(0, cTop - h * 0.104, w, h * 0.006);
  g.fillStyle = '#B98D5E'; g.fillRect(0, cTop, w, h * 0.014);
  g.fillStyle = '#8A5A3C'; g.fillRect(0, cy, w, F - cy);
  for (let x = 0; x < w; x += h * 0.05) { g.fillStyle = shade('#8A5A3C', 0.18); g.fillRect(x, cy, Math.max(1, h * 0.004), F - cy); }
  g.fillStyle = rgba('#24203E', 0.2); g.fillRect(0, F - h * 0.012, w, h * 0.012);
  // a worn black-and-cream chequer floor, true to the perspective
  checker(g, w, F, h, H0(h), 22, 8, '#E4DDCB', '#4A4E56');
  g.fillStyle = rgba('#E4DDCB', 0.1); g.fillRect(0, F, w, h - F);
  g.fillStyle = rgba('#24203E', 0.1); g.fillRect(0, F, w, h * 0.03);
}

// ═══ MAGNETIC HILL · Moncton: the tilted road between the pines (Magnetist) ═══
function paintHill(g, w, h, night, r) {
  const H = h * 0.53;
  skyBand(g, w, H, '#7FB3DD', '#BCD8EA', '#E6EFEE');
  puffs(g, w, h, H, 3, rgba('#FFFDF2', 0.9), rgba('#C7D6DE', 0.7), r, 0.05, 0.2);
  hills(g, w, H - h * 0.01, h * 0.05, '#8DAE7E', r, H + 2, 2);
  // fields of the valley floor, warm stubble and green, divided by hedges
  g.fillStyle = '#A9BF6E'; g.fillRect(0, H, w, h * 0.06);
  g.fillStyle = '#C8C77A'; g.beginPath(); g.moveTo(0, H + h * 0.02); g.lineTo(w * 0.4, H + h * 0.01); g.lineTo(w * 0.36, H + h * 0.06); g.lineTo(0, H + h * 0.06); g.fill();
  // the road: it rises from the near shoulder to a crest in the distance (the trick)
  const vx = w * 0.56, crest = H - h * 0.04;
  g.fillStyle = '#6C6E70';
  g.beginPath(); g.moveTo(vx - h * 0.012, crest); g.lineTo(vx + h * 0.012, crest); g.lineTo(w * 0.86, h); g.lineTo(w * 0.2, h); g.closePath(); g.fill();
  g.fillStyle = '#5C5E62';
  g.beginPath(); g.moveTo(vx + h * 0.012, crest); g.lineTo(w * 0.86, h); g.lineTo(w * 0.7, h); g.closePath(); g.fill();
  g.strokeStyle = '#F2D06A'; g.lineWidth = Math.max(1, h * 0.006); g.setLineDash([h * 0.04, h * 0.05]);
  g.beginPath(); g.moveTo(vx, crest); g.lineTo(w * 0.53, h); g.stroke(); g.setLineDash([]);
  // the white sign that names the hill, at the roadside (no lettering)
  g.fillStyle = '#4F4A42'; g.fillRect(w * 0.64, H - h * 0.02, h * 0.006, h * 0.08);
  g.fillStyle = '#FFFDF2'; g.fillRect(w * 0.64 - h * 0.04, H - h * 0.05, h * 0.09, h * 0.04);
  g.fillStyle = '#3960A5'; g.fillRect(w * 0.64 - h * 0.032, H - h * 0.04, h * 0.074, h * 0.008);
  // pines and spruce close on both sides of the road
  const P = { lit: '#6F9A76', mid: '#3F6C5C', dark: '#2A5149' };
  for (let i = 0; i < 12; i++) { const x = w * (0.0 + 0.4 * r()); if (Math.abs(x - w * 0.27) < h * 0.12) continue; spruce(g, x, H + h * 0.05, h * (0.16 + r() * 0.12), P, r); }
  for (let i = 0; i < 10; i++) { const x = w * (0.8 + 0.22 * r()); spruce(g, x, H + h * 0.05, h * (0.18 + r() * 0.14), P, r); }
  haze(g, w, H + h * 0.01, '#E0ECEE', 0.12);
  // the gravel shoulder they stand on, sloping down toward the camera
  plane(g, w, H + h * 0.06, h, '#A39E8E', '#BDB6A2');
  g.fillStyle = '#6C6E70'; g.beginPath(); g.moveTo(w * 0.5, H + h * 0.06); g.lineTo(w * 0.62, H + h * 0.06); g.lineTo(w * 0.86, h); g.lineTo(w * 0.42, h); g.fill();
  g.fillStyle = '#5E6064'; g.fillRect(0, 0, 0, 0);
  for (let i = 0; i < 200; i++) { const t = Math.pow(r(), 0.7), y = lerp(H + h * 0.06, h, t); g.fillStyle = rgba(r() < 0.5 ? '#7A7464' : '#DCD5C2', 0.5); g.beginPath(); g.ellipse(r() * w, y, h * (0.002 + t * 0.005), h * (0.001 + t * 0.003), 0, 0, Math.PI * 2); g.fill(); }
  g.strokeStyle = '#F2D06A'; g.lineWidth = Math.max(1, h * 0.008); g.setLineDash([h * 0.06, h * 0.07]);
  g.beginPath(); g.moveTo(w * 0.555, H + h * 0.06); g.lineTo(w * 0.63, h); g.stroke(); g.setLineDash([]);
  seams(g, w, h, [0.74, 0.88], '#5C5648', 0.14);
}

// ═══ FUNDY · Hopewell: the flowerpot rocks at low tide (Dee & Lay in the cave) ═══
function paintFundy(g, w, h, night, r) {
  const H = h * 0.53;
  skyBand(g, w, H, '#9EB9CC', '#C9D6DC', '#E4E6E0');
  cloudBanks(g, w, h, H, '#EEF0EA', '#B9C6CC', false, r);
  // the far cliff: red sandstone with a green crown of spruce
  const red = '#B4583E', redL = '#D07C5C', redD = '#7E3A2E';
  g.fillStyle = mix(red, '#C9D6DC', 0.45);
  g.beginPath(); g.moveTo(-2, H + 2); g.lineTo(-2, H - h * 0.16);
  for (let x = 0; x <= w; x += h * 0.05) g.lineTo(x, H - h * (0.15 + 0.03 * Math.sin(x / h * 3) + r() * 0.01));
  g.lineTo(w + 2, H + 2); g.fill();
  g.fillStyle = mix('#3F6C5C', '#C9D6DC', 0.4); for (let x = 0; x < w; x += h * 0.02) spruce(g, x, H - h * (0.15 + 0.03 * Math.sin(x / h * 3)), h * (0.03 + r() * 0.03), { lit: mix('#6F9A76', '#C9D6DC', 0.45), mid: mix('#3F6C5C', '#C9D6DC', 0.45), dark: mix('#2A5149', '#C9D6DC', 0.4) }, r);
  // the flowerpots: stacks narrow at the foot, wider above, tufts of spruce on top
  // the flowerpots: sea stacks worn thin at the foot by the tide, layered sandstone, a crown of spruce and fir
  const pot = (x, base, ht, wd, seed) => {
    const q = rng(seed), n = 14, neck = wd * 0.5;
    const half = (t) => { // half-width at height t (0 foot → 1 crown): undercut waist, then the bulk, a ragged top
      const waist = neck * (0.5 + 0.5 * Math.min(1, t / 0.32));
      return lerp(waist, wd * 0.5, Math.min(1, Math.max(0, (t - 0.22) / 0.4)) ** 0.8);
    };
    const L = [], R = [];
    for (let k = 0; k <= n; k++) {
      const t = k / n, y = base - ht * t, drift = Math.sin(t * 3 + seed) * wd * 0.05;
      L.push([x + drift - half(t) * (1 + (q() - 0.5) * 0.12), y]);
      R.push([x + drift + half(t) * (1 + (q() - 0.5) * 0.12), y]);
    }
    const outline = () => { g.beginPath(); g.moveTo(L[0][0], L[0][1]); for (const p of L) g.lineTo(p[0], p[1]); for (let k = n; k >= 0; k--) g.lineTo(R[k][0], R[k][1]); g.closePath(); };
    g.save(); outline(); g.clip();
    g.fillStyle = red; g.fillRect(x - wd, base - ht * 1.1, wd * 2, ht * 1.1);
    for (let y = base, k = 0; y > base - ht * 1.05; k++) { const bh = ht * (0.04 + q() * 0.07); g.fillStyle = [redL, red, '#C06A48', '#A44E38', '#C98060'][k % 5]; g.fillRect(x - wd, y - bh, wd * 2, bh * 0.82); y -= bh; } // bedding
    g.fillStyle = rgba(redD, 0.55); g.beginPath(); g.moveTo(x + wd * 0.08, base); for (let k = 0; k <= n; k++) g.lineTo(lerp(R[k][0], x, 0.62), R[k][1]); for (let k = n; k >= 0; k--) g.lineTo(R[k][0] + 2, R[k][1]); g.fill(); // shaded flank
    for (let k = 0; k < 5; k++) { g.fillStyle = rgba(redD, 0.5); const fx = x + (q() - 0.5) * wd * 0.6; g.fillRect(fx, base - ht * (0.3 + q() * 0.5), Math.max(1, h * 0.003), ht * (0.1 + q() * 0.2)); } // joints
    g.fillStyle = '#3B2E2A'; g.fillRect(x - wd, base - ht * 0.2, wd * 2, ht * 0.2);                     // the wet tide band
    g.fillStyle = rgba('#5B5A33', 0.8); g.fillRect(x - wd, base - ht * 0.2, wd * 2, ht * 0.025);        // rockweed line
    g.restore();
    // the crown: a dark mat of soil and roots, then a stand of spruce
    const top = L[n][1];
    g.fillStyle = '#4A3A2C'; g.beginPath(); g.ellipse(x + Math.sin(3 + seed) * wd * 0.05, top + ht * 0.01, wd * 0.52, ht * 0.03, 0, 0, Math.PI * 2); g.fill();
    for (let k = 0; k < 7; k++) spruce(g, x + wd * (-0.45 + k * 0.15) + (q() - 0.5) * wd * 0.06, top + ht * 0.02, ht * (0.12 + q() * 0.16), { lit: '#6F9A76', mid: '#3F6C5C', dark: '#2A5149' }, r);
  };
  g.fillStyle = '#9A5843'; g.fillRect(0, H - 1, w, h * 0.09);                       // the far flats, under everything
  g.fillStyle = rgba('#C9D6DC', 0.3); g.fillRect(0, H - 1, w, h * 0.02);
  // the cliff the stacks broke from, behind them on the right, with a sea arch
  g.fillStyle = mix(red, '#C9D6DC', 0.2);
  g.beginPath(); g.moveTo(w * 0.62, H + h * 0.06); g.lineTo(w * 0.66, H - h * 0.26); g.lineTo(w + 2, H - h * 0.3); g.lineTo(w + 2, H + h * 0.06); g.fill();
  g.fillStyle = mix(redD, '#C9D6DC', 0.3); g.beginPath(); g.moveTo(w * 0.74, H + h * 0.06); g.lineTo(w * 0.74, H - h * 0.04); g.quadraticCurveTo(w * 0.78, H - h * 0.12, w * 0.82, H - h * 0.04); g.lineTo(w * 0.82, H + h * 0.06); g.fill();
  for (let k = 0; k < 8; k++) { g.fillStyle = rgba(redL, 0.35); g.fillRect(w * 0.64, H - h * (0.24 - k * 0.035), w * 0.4, h * 0.008); }
  for (let x = w * 0.66; x < w; x += h * 0.025) spruce(g, x, H - h * (0.26 + 0.04 * (x - w * 0.66) / (w * 0.34)), h * (0.04 + r() * 0.04), { lit: '#6F9A76', mid: '#3F6C5C', dark: '#2A5149' }, r);
  pot(w * 0.5, H + h * 0.05, h * 0.36, h * 0.22, 3);
  pot(w * 0.93, H + h * 0.08, h * 0.44, h * 0.28, 7);
  pot(w * 0.07, H + h * 0.07, h * 0.32, h * 0.2, 11);
  // the ledge and the red mud flats, wet and shining with the sky
  plane(g, w, H + h * 0.05, h, '#8A4B3A', '#A9654C', '#9A5843');
  for (let i = 0; i < 12; i++) { const y = lerp(H + h * 0.08, h, Math.pow(r(), 1.3)); g.fillStyle = rgba('#C9D6DC', 0.16 + r() * 0.12); g.beginPath(); g.ellipse(r() * w, y, w * (0.06 + r() * 0.16), h * (0.006 + r() * 0.012), 0, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = '#5B5A33'; for (let i = 0; i < 16; i++) { g.beginPath(); g.ellipse(r() * w, lerp(H + h * 0.1, h, r()), h * 0.02, h * 0.004, r(), 0, Math.PI * 2); g.fill(); }
  seams(g, w, h, [0.72, 0.87], '#5A2C22', 0.25);
}

// ═══ HALIFAX · the breakwater in harbour fog (Old Lantern, Gale Captain) ═══
function paintHalifax(g, w, h, night, r) {
  const H = h * 0.53;
  skyBand(g, w, H, '#B7C3C9', '#CFD6D6', '#DDE0DA');
  // clapboard waterfront, half gone in the fog
  for (let i = 0; i < 7; i++) {
    const x = w * (0.02 + i * 0.075), fw = h * (0.1 + r() * 0.05), fh = h * (0.12 + r() * 0.08);
    facade(g, x, H - h * 0.01, fw, fh, { wall: mix(['#C65A44', '#E8E1CF', '#4F7C8C', '#E2B85A', '#6C8C5A'][i % 5], '#CFD6D6', 0.55), roof: 'pitched', roofCol: mix('#4A4E55', '#CFD6D6', 0.5), roofH: fw * 0.4, win: { cols: 2, rows: 2, glass: mix('#5E7A8E', '#CFD6D6', 0.5), frame: mix('#F4F0E8', '#CFD6D6', 0.4) }, litWin: true, seed: i });
  }
  haze(g, w, H, '#D3D9D8', 0.45);
  // the harbour: pewter water, one moving pale band
  water(g, w, H, h * 0.66, '#9AA8AC', '#7D8F96', '#DDE3E1', r, 18, 0.45);
  // the breakwater: granite blocks marching out to a small white light
  const by = h * 0.64;
  g.fillStyle = '#7F8487';
  g.beginPath(); g.moveTo(w * 0.42, H + h * 0.02); g.lineTo(w * 1.02, H + h * 0.015); g.lineTo(w * 1.02, by + h * 0.02); g.lineTo(w * 0.36, by + h * 0.02); g.closePath(); g.fill();
  for (let k = 0; k < 16; k++) { const t = k / 16; const x = lerp(w * 0.42, w * 1.02, t), y = lerp(H + h * 0.02, H + h * 0.015, t); g.fillStyle = k % 2 ? '#8E9396' : '#767B7E'; g.fillRect(x, y, w * 0.037, h * 0.02); }
  const lx = w * 0.62, lb = H + h * 0.02;
  g.fillStyle = '#F4F0E8'; g.beginPath(); g.moveTo(lx - h * 0.018, lb); g.lineTo(lx - h * 0.012, lb - h * 0.12); g.lineTo(lx + h * 0.012, lb - h * 0.12); g.lineTo(lx + h * 0.018, lb); g.fill();
  g.fillStyle = '#C8483C'; g.fillRect(lx - h * 0.016, lb - h * 0.14, h * 0.032, h * 0.022); g.beginPath(); g.moveTo(lx - h * 0.02, lb - h * 0.14); g.lineTo(lx, lb - h * 0.16); g.lineTo(lx + h * 0.02, lb - h * 0.14); g.fill();
  g.fillStyle = '#E9E2C6'; g.fillRect(lx - h * 0.008, lb - h * 0.136, h * 0.016, h * 0.012);
  EMIT.push({ x: lx - h * 0.008, y: lb - h * 0.136, w: h * 0.016, h: h * 0.012, lamp: true });
  haze(g, w, h * 0.66, '#D3D9D8', 0.18);
  // a black-hulled schooner alongside, two raked masts and her rigging
  const sx = w * 0.2, sy = h * 0.645, sl = h * 0.62;
  g.fillStyle = '#1F2326'; g.beginPath(); g.moveTo(sx - sl * 0.5, sy - h * 0.05); g.lineTo(sx + sl * 0.55, sy - h * 0.065); g.quadraticCurveTo(sx + sl * 0.45, sy, sx + sl * 0.35, sy); g.lineTo(sx - sl * 0.4, sy); g.quadraticCurveTo(sx - sl * 0.48, sy - h * 0.02, sx - sl * 0.5, sy - h * 0.05); g.fill();
  g.fillStyle = '#C8483C'; g.fillRect(sx - sl * 0.42, sy - h * 0.008, sl * 0.8, h * 0.008);
  g.fillStyle = '#E8E1CF'; g.fillRect(sx - sl * 0.48, sy - h * 0.052, sl * 1.0, h * 0.005);
  g.fillStyle = '#C8B08A'; g.fillRect(sx - sl * 0.1, sy - h * 0.075, sl * 0.2, h * 0.025);
  g.strokeStyle = '#3A3026'; g.lineWidth = Math.max(2, h * 0.007);
  const masts = [[sx - sl * 0.18, h * 0.5], [sx + sl * 0.2, h * 0.56]];
  for (const [mx, mh] of masts) { g.beginPath(); g.moveTo(mx, sy - h * 0.05); g.lineTo(mx - h * 0.02, sy - h * 0.05 - mh); g.stroke(); }
  g.strokeStyle = rgba('#3A3026', 0.7); g.lineWidth = Math.max(1, h * 0.0025);
  g.beginPath();
  for (const [mx, mh] of masts) { const tx = mx - h * 0.02, ty = sy - h * 0.05 - mh; g.moveTo(tx, ty); g.lineTo(sx - sl * 0.5, sy - h * 0.05); g.moveTo(tx, ty); g.lineTo(sx + sl * 0.55, sy - h * 0.065); g.moveTo(mx, sy - h * 0.12); g.lineTo(mx + sl * 0.3, sy - h * 0.1); }
  g.moveTo(sx + sl * 0.55, sy - h * 0.065); g.lineTo(sx + sl * 0.85, sy - h * 0.1); g.stroke();   // bowsprit
  g.fillStyle = '#E6DFCC'; g.beginPath(); g.moveTo(masts[0][0] + 2, sy - h * 0.09); g.lineTo(masts[0][0] - h * 0.015, sy - h * 0.43); g.lineTo(masts[0][0] + sl * 0.3, sy - h * 0.1); g.fill(); // a furled-down main, mostly bare
  g.fillStyle = rgba('#D3D9D8', 0.25); g.fillRect(0, 0, w, h * 0.66);
  // pilings along the wharf edge
  for (let x = w * 0.48; x < w; x += h * 0.09) { g.fillStyle = '#4A3E34'; g.fillRect(x, h * 0.6, h * 0.022, h * 0.065); g.fillStyle = '#5C4E42'; g.fillRect(x, h * 0.6, h * 0.008, h * 0.065); g.fillStyle = '#3A4A40'; g.fillRect(x, h * 0.645, h * 0.022, h * 0.02); }
  // the wharf planks they stand on, wet, a bollard and a lamp standard
  const F = h * 0.66;
  boards(g, w, F, h, H - h * 0.3, ['#6E5A4A', '#7A6553', '#655243', '#735F4E'], r, { n: 18, joint: rgba('#2E2420', 0.6) });
  g.fillStyle = rgba('#DDE3E1', 0.18); for (let i = 0; i < 8; i++) g.fillRect(r() * w, lerp(F, h, r()), w * (0.08 + r() * 0.2), h * 0.008);
  g.fillStyle = '#2E3236'; g.fillRect(w * 0.06, F - h * 0.02, h * 0.04, h * 0.05); g.beginPath(); g.ellipse(w * 0.06 + h * 0.02, F - h * 0.02, h * 0.026, h * 0.01, 0, 0, Math.PI * 2); g.fill();
  lampPost(g, w * 0.95, F + h * 0.02, h * 0.42);
  g.fillStyle = '#3B3F44'; g.fillRect(0, F - h * 0.006, w, h * 0.008); // the wharf's capping beam
}

// ═══ CANAL · Amsterdam: gables across the water (Canal Racer) ═══
function paintCanal(g, w, h, night, r) {
  const H = h * 0.53;
  skyBand(g, w, H, '#8DB4D8', '#C6D9E6', '#E4ECF1');
  puffs(g, w, h, H, 4, rgba('#FFFDF2', 0.85), rgba('#C3CFDA', 0.7), r, 0.04, 0.16);
  // the far quay: narrow brick fronts with neck, bell and step gables, white frames, hoist beams
  const base = H + h * 0.02;
  const walls = ['#7A3A2E', '#A44E3D', '#5A4034', '#2E2B2C', '#C9B08A', '#8C4A36', '#6E2F2A', '#B46A4A'];
  const roofs = ['neck', 'bell', 'step', 'neck', 'pitched', 'bell', 'step', 'neck'];
  let x = -h * 0.04, i = 0;
  while (x < w) {
    const fw = h * (0.095 + r() * 0.04), fh = h * (0.2 + r() * 0.08);
    facade(g, x, base, fw, fh, { wall: walls[i % walls.length], roof: roofs[(i * 3 + 1) % roofs.length], roofCol: '#3A2E2E', roofH: fw * 0.55, ret: fw * 0.03, trim: '#F4F0E8',
      win: { cols: 2, rows: 3, glass: '#3E5466', frame: '#F4F0E8', myBot: 0.24, hFrac: 0.7 }, door: '#1F3B2E', doorW: 0.28, doorH: 0.16, doorX: 0.3, litWin: true, seed: i });
    x += fw + h * 0.003; i++;
  }
  // elms along the quay edge
  for (const fx of [0.08, 0.34, 0.66, 0.93]) broadleaf(g, w * fx, base + h * 0.01, h * 0.24, { lit: '#9CC46A', mid: '#5C9446', dark: '#2F5E3E', trunk: '#4A3A30' }, r);
  // the far quay wall, then the canal with the façades broken into strips
  g.fillStyle = '#4A3A34'; g.fillRect(0, base, w, h * 0.018);
  const W0 = base + h * 0.018, W1 = h * 0.68;
  g.fillStyle = '#4E6B72'; g.fillRect(0, W0, w, W1 - W0);
  // reflections: the brick colours, flipped and split by ripples into horizontal strips
  const rr = rng(5);
  for (let y = W0; y < W1; y += h * 0.012) {
    const t = (y - W0) / (W1 - W0);
    g.globalAlpha = 0.35 * (1 - t);
    let xx = -h * 0.04 + (rr() - 0.5) * h * 0.02, k = 0;
    while (xx < w) { const fw = h * 0.11; g.fillStyle = walls[k++ % walls.length]; g.fillRect(xx, y, fw * (0.7 + rr() * 0.3), h * 0.008); xx += fw; }
  }
  g.globalAlpha = 1;
  g.fillStyle = rgba('#DDE6EA', 0.4); for (let k = 0; k < 14; k++) g.fillRect(r() * w, lerp(W0, W1, r()), w * (0.03 + r() * 0.08), Math.max(1, h * 0.003));
  // the near quay: iron rail with bikes leaning on it, then brick setts
  const Q = h * 0.68;
  g.fillStyle = '#3B3330'; g.fillRect(0, Q - h * 0.012, w, h * 0.014);
  railing(g, 0, w, Q - h * 0.01, h * 0.05, '#25302C', h * 0.06);
  const bike = (bx, by, s) => {
    g.strokeStyle = '#1E2A26'; g.lineWidth = Math.max(1, s * 0.06);
    g.beginPath(); g.arc(bx, by, s * 0.32, 0, Math.PI * 2); g.stroke(); g.beginPath(); g.arc(bx + s, by, s * 0.32, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.moveTo(bx, by); g.lineTo(bx + s * 0.4, by - s * 0.4); g.lineTo(bx + s * 0.85, by - s * 0.4); g.lineTo(bx + s, by); g.moveTo(bx + s * 0.4, by - s * 0.4); g.lineTo(bx + s * 0.5, by); g.lineTo(bx + s, by); g.moveTo(bx + s * 0.85, by - s * 0.4); g.lineTo(bx + s * 0.8, by - s * 0.55); g.stroke();
  };
  for (const fx of [0.04, 0.12, 0.47, 0.87]) bike(w * fx, Q - h * 0.03, h * 0.05);
  pavers(g, w, Q, h, '#9A5E48', '#5A3A30', r, { rows: 9, across: 14, vary: 0.1 });
  seams(g, w, h, [0.78, 0.9], '#4A2E26', 0.16);
}

// ═══ PARIS · the café terrace, ironwork and zinc (Tower Ace) ═══
function paintParis(g, w, h, night, r) {
  const H = h * 0.53;
  skyBand(g, w, H, '#7FB6DE', '#C2DDEC', '#F0EEE4');
  puffs(g, w, h, H, 3, rgba('#FFFDF2', 0.9), rgba('#D3DBE0', 0.7), r, 0.04, 0.18);
  // the tower far off, between the blocks: open lattice in brown-grey
  const ex = w * 0.5, eb = H - h * 0.02, eh = h * 0.42;
  const tcol = mix('#6A5A4E', '#C2DDEC', 0.45);
  g.strokeStyle = tcol; g.lineWidth = Math.max(1, h * 0.004);
  const leg = (s) => { g.beginPath(); g.moveTo(ex + s * eh * 0.2, eb); g.quadraticCurveTo(ex + s * eh * 0.05, eb - eh * 0.45, ex + s * eh * 0.012, eb - eh * 0.92); g.stroke(); };
  leg(-1); leg(1);
  g.fillStyle = tcol;
  g.beginPath(); g.moveTo(ex - eh * 0.2, eb); g.quadraticCurveTo(ex - eh * 0.06, eb - eh * 0.36, ex - eh * 0.04, eb - eh * 0.5); g.lineTo(ex + eh * 0.04, eb - eh * 0.5); g.quadraticCurveTo(ex + eh * 0.06, eb - eh * 0.36, ex + eh * 0.2, eb); g.lineTo(ex + eh * 0.12, eb); g.quadraticCurveTo(ex, eb - eh * 0.2, ex - eh * 0.12, eb); g.closePath(); g.fill();
  g.beginPath(); g.moveTo(ex - eh * 0.04, eb - eh * 0.5); g.lineTo(ex - eh * 0.012, eb - eh * 0.92); g.lineTo(ex, eb - eh); g.lineTo(ex + eh * 0.012, eb - eh * 0.92); g.lineTo(ex + eh * 0.04, eb - eh * 0.5); g.closePath(); g.fill();
  g.fillRect(ex - eh * 0.075, eb - eh * 0.27, eh * 0.15, eh * 0.012); g.fillRect(ex - eh * 0.045, eb - eh * 0.52, eh * 0.09, eh * 0.012);
  g.strokeStyle = rgba('#C2DDEC', 0.5); for (let k = 0; k < 10; k++) { const y = eb - eh * (0.05 + k * 0.045); g.beginPath(); g.moveTo(ex - eh * 0.15 * (1 - k / 11), y); g.lineTo(ex + eh * 0.15 * (1 - k / 11), y - eh * 0.04); g.stroke(); }
  // Haussmann blocks on either side: cream limestone, iron balconies, zinc mansards
  const base = H + h * 0.06;
  const block = (x0, x1) => {
    let x = x0;
    while (x < x1) {
      const fw = h * (0.2 + r() * 0.06);
      facade(g, x, base, fw, h * 0.3, { wall: '#EFDCBD', roof: 'mansard', roofCol: '#8C99A6', roofH: h * 0.07, trim: '#F7EEDB', glass: '#4E6474',
        win: { cols: 3, rows: 4, glass: '#4E6474', frame: '#F7EEDB', balcony: '#2B2E33', myTop: 0.06, myBot: 0.22, hFrac: 0.66 }, ret: fw * 0.05, litWin: true, seed: Math.round(x) });
      x += fw + h * 0.02;
    }
  };
  block(-h * 0.05, ex - eh * 0.3); block(ex + eh * 0.32, w + h * 0.1);
  // ground floor: the café, its red awning lifting at one corner, bistro chairs
  const aw = Math.min(w * 0.36, h * 0.9), ax = w - aw - w * 0.02, ay = base - h * 0.085;
  g.fillStyle = '#B23A3A'; g.beginPath(); g.moveTo(ax, ay); g.lineTo(ax + aw, ay); g.lineTo(ax + aw + h * 0.02, ay + h * 0.045); g.lineTo(ax - h * 0.02, ay + h * 0.05); g.closePath(); g.fill();
  g.fillStyle = '#F4F0E8'; for (let k = 0; k < 9; k++) g.fillRect(ax + aw * (k / 9), ay + h * 0.01, aw / 18, h * 0.035);
  g.fillStyle = shade('#B23A3A', 0.25); for (let k = 0; k < 12; k++) { const x2 = ax - h * 0.02 + (aw + h * 0.04) * k / 12; g.beginPath(); g.arc(x2 + aw / 24, ay + h * 0.05, aw / 24, 0, Math.PI); g.fill(); }
  for (let k = 0; k < 4; k++) {
    const cx = ax + aw * (0.15 + k * 0.24), cy = base + h * 0.02;
    g.fillStyle = '#2B2E33'; g.beginPath(); g.ellipse(cx, cy - h * 0.045, h * 0.028, h * 0.007, 0, 0, Math.PI * 2); g.fill(); g.fillRect(cx - h * 0.002, cy - h * 0.045, h * 0.004, h * 0.045);
    g.strokeStyle = '#7A4E36'; g.lineWidth = Math.max(1, h * 0.004); g.beginPath(); g.moveTo(cx + h * 0.03, cy); g.lineTo(cx + h * 0.032, cy - h * 0.06); g.lineTo(cx + h * 0.05, cy - h * 0.06); g.moveTo(cx + h * 0.03, cy - h * 0.03); g.lineTo(cx + h * 0.055, cy - h * 0.03); g.lineTo(cx + h * 0.055, cy); g.stroke();
  }
  // clipped round trees in a row on the left
  for (const fx of [0.05, 0.19]) broadleaf(g, w * fx, base + h * 0.02, h * 0.2, { lit: '#A8C86C', mid: '#6A9A4A', dark: '#3A6644', trunk: '#4A3A30' }, r);
  haze(g, w, base, '#E8EEF0', 0.12);
  // cobbles, grey and rounded, two seams
  pavers(g, w, base, h, '#9A9388', '#5E584E', r, { rows: 10, across: 16, vary: 0.12 });
  seams(g, w, h, [0.75, 0.88], '#4E4840', 0.18);
}

// ═══ SACRÉ-CŒUR · the five landings below the basilica (painter, busker; the Grand Maître at sunset) ═══
function paintSacre(dusk) {
  return (g, w, h, night, r) => {
    const H = H0(h);
    if (dusk) skyBand(g, w, H, '#6F7FB8', '#E7A58A', '#F8D7A2');
    else skyBand(g, w, H, '#86BBE2', '#C4DEEE', '#EEF1EA');
    puffs(g, w, h, H, 3, rgba(dusk ? '#FFD9B8' : '#FFFDF2', 0.85), rgba(dusk ? '#C98A8E' : '#CDD8E0', 0.7), r, 0.04, 0.16);
    // the basilica: white travertine, a tall egg dome flanked by small domes, the campanile behind
    const cx = w * 0.5, base = H - h * 0.08;
    const white = dusk ? '#F6E3D0' : '#F3F0E6', whiteD = dusk ? '#C9A79A' : '#CFCBC0';
    const dome = (x, y, rw, rh) => {
      g.fillStyle = white; g.beginPath(); g.moveTo(x - rw, y); g.bezierCurveTo(x - rw, y - rh * 0.7, x - rw * 0.35, y - rh, x, y - rh * 1.05); g.bezierCurveTo(x + rw * 0.35, y - rh, x + rw, y - rh * 0.7, x + rw, y); g.closePath(); g.fill();
      g.fillStyle = whiteD; g.beginPath(); g.moveTo(x + rw * 0.25, y - rh * 0.98); g.bezierCurveTo(x + rw * 0.7, y - rh * 0.8, x + rw, y - rh * 0.6, x + rw, y); g.lineTo(x + rw * 0.4, y); g.closePath(); g.fill();
      g.fillStyle = white; g.fillRect(x - rw * 0.12, y - rh * 1.25, rw * 0.24, rh * 0.22);   // lantern
      g.fillStyle = whiteD; g.fillRect(x - rw * 0.03, y - rh * 1.4, rw * 0.06, rh * 0.16);
    };
    g.fillStyle = white; g.fillRect(cx + h * 0.12, base - h * 0.28, h * 0.05, h * 0.28);    // campanile
    dome(cx + h * 0.145, base - h * 0.28, h * 0.035, h * 0.05);
    g.fillStyle = white; g.fillRect(cx - h * 0.2, base - h * 0.12, h * 0.4, h * 0.12);     // the body
    g.fillStyle = whiteD; g.fillRect(cx + h * 0.12, base - h * 0.12, h * 0.08, h * 0.12);
    g.fillStyle = white; g.fillRect(cx - h * 0.07, base - h * 0.2, h * 0.14, h * 0.08);    // drum
    for (let k = 0; k < 7; k++) { g.fillStyle = whiteD; g.fillRect(cx - h * 0.06 + k * h * 0.02, base - h * 0.19, h * 0.008, h * 0.06); }
    dome(cx, base - h * 0.2, h * 0.075, h * 0.14);
    dome(cx - h * 0.16, base - h * 0.12, h * 0.04, h * 0.06); dome(cx + h * 0.16, base - h * 0.12, h * 0.04, h * 0.06);
    for (let k = 0; k < 3; k++) { g.fillStyle = shade(white, 0.4); g.beginPath(); g.moveTo(cx - h * 0.06 + k * h * 0.045, base); g.lineTo(cx - h * 0.06 + k * h * 0.045, base - h * 0.06); g.arc(cx - h * 0.045 + k * h * 0.045, base - h * 0.06, h * 0.015, Math.PI, 0); g.lineTo(cx - h * 0.03 + k * h * 0.045, base); g.fill(); }
    haze(g, w, base, dusk ? '#F2C9A8' : '#E4ECEE', 0.16);
    // the hill: terraced gardens and the flights of stairs down to us, five landings
    g.fillStyle = dusk ? '#6E8A5A' : '#7FAE5E'; g.fillRect(0, base, w, H - base + h * 0.1);
    for (let i = 0; i < 18; i++) broadleaf(g, w * r(), base + h * (0.04 + r() * 0.06), h * (0.07 + r() * 0.05), { lit: dusk ? '#B9B06A' : '#A8C86C', mid: dusk ? '#6E7E46' : '#6A9A4A', dark: '#3A5E44', trunk: '#4A3A30' }, r);
    const st = dusk ? '#C9B9A8' : '#D6CDBD', stD = shade(st, 0.25);
    for (let k = 0; k < 5; k++) { // landings stepping down toward the camera
      const y0 = lerp(base + h * 0.02, h * 0.64, k / 5), y1 = lerp(base + h * 0.02, h * 0.64, (k + 1) / 5);
      const half = lerp(h * 0.06, w * 0.5, Math.pow((k + 1) / 5, 1.6));
      const xL = cx - half, xR = cx + half;
      const fl = y0 + (y1 - y0) * 0.55;
      g.fillStyle = stD; g.fillRect(xL, y0, xR - xL, fl - y0);                               // the flight's risers
      g.strokeStyle = st; g.lineWidth = Math.max(1, h * 0.003);
      for (let yy = y0; yy < fl; yy += Math.max(2, (fl - y0) / 6)) { g.beginPath(); g.moveTo(xL, yy); g.lineTo(xR, yy); g.stroke(); }
      g.fillStyle = st; g.fillRect(xL - h * 0.01, fl, xR - xL + h * 0.02, y1 - fl);       // the landing
      g.fillStyle = '#2B2E33'; g.fillRect(cx - h * 0.002, y0, Math.max(1, h * 0.004), fl - y0); // centre handrail
      if (k % 2 === 1) { lampPost(g, xL + h * 0.02, fl + h * 0.005, h * (0.09 + k * 0.03), '#2B2E33'); lampPost(g, xR - h * 0.02, fl + h * 0.005, h * (0.09 + k * 0.03), '#2B2E33'); }
    }
    // the near landing they stand on: worn stone with an iron rail at its lip
    plane(g, w, h * 0.64, h, shade(st, 0.06), tint(st, 0.08));
    pavers(g, w, h * 0.64, h, st, stD, r, { rows: 7, across: 6, vary: 0.08 });
    railing(g, 0, w * 0.12, h * 0.68, h * 0.08, '#2B2E33', h * 0.03);
    railing(g, w * 0.88, w, h * 0.68, h * 0.08, '#2B2E33', h * 0.03);
    seams(g, w, h, [0.76, 0.89], '#6E6458', 0.16);
    if (dusk) { g.fillStyle = rgba('#F2A06A', 0.12); g.fillRect(0, 0, w, h); }
  };
}

// ═══ MONACO · the casino square at dusk: felt, paired lamps (Dee & Lay, valets) ═══
function paintCasino(g, w, h, night, r) {
  const H = H0(h);
  skyBand(g, w, H, '#4E5E96', '#C98FA0', '#F3C79A');
  const cx = w * 0.5, base = H + h * 0.02;
  // the belle époque front: twin towers with copper caps, a clock, arched windows lit
  const cream = '#F0DFC2', creamD = '#C8B08E', verd = '#5E9C8C';
  const fw = Math.min(w * 0.7, h * 1.4), fh = h * 0.2;
  g.fillStyle = cream; g.fillRect(cx - fw / 2, base - fh, fw, fh);
  g.fillStyle = rgba('#FFFDF2', 0.12); g.fillRect(cx - fw / 2, base - fh, fw * 0.4, fh);
  for (let k = 0; k < 7; k++) pane(g, cx - fw / 2 + fw * (0.08 + k * 0.125), base - fh * 0.78, fw * 0.06, fh * 0.5, { glass: '#5A4E5C', frame: '#F7EEDB', arch: true, lit: true });
  g.fillStyle = creamD; g.fillRect(cx - fw / 2, base - fh - h * 0.01, fw, h * 0.014);
  for (const s2 of [-1, 1]) {
    const tx = cx + s2 * fw * 0.42, tw = h * 0.07;
    g.fillStyle = cream; g.fillRect(tx - tw / 2, base - fh - h * 0.12, tw, fh + h * 0.12);
    g.fillStyle = creamD; g.fillRect(tx + tw * 0.25, base - fh - h * 0.12, tw * 0.25, fh + h * 0.12);
    pane(g, tx - tw * 0.22, base - fh - h * 0.09, tw * 0.44, h * 0.07, { glass: '#5A4E5C', frame: '#F7EEDB', arch: true, lit: true });
    g.fillStyle = verd; g.beginPath(); g.moveTo(tx - tw * 0.62, base - fh - h * 0.12); g.quadraticCurveTo(tx - tw * 0.5, base - fh - h * 0.2, tx, base - fh - h * 0.23); g.quadraticCurveTo(tx + tw * 0.5, base - fh - h * 0.2, tx + tw * 0.62, base - fh - h * 0.12); g.fill();
    g.fillStyle = '#C9A45C'; g.fillRect(tx - h * 0.003, base - fh - h * 0.26, h * 0.006, h * 0.035);
  }
  g.fillStyle = verd; g.beginPath(); g.moveTo(cx - h * 0.09, base - fh - h * 0.01); g.quadraticCurveTo(cx, base - fh - h * 0.1, cx + h * 0.09, base - fh - h * 0.01); g.fill();
  g.fillStyle = '#F4F0E8'; g.beginPath(); g.arc(cx, base - fh - h * 0.035, h * 0.02, 0, Math.PI * 2); g.fill();
  // palms and clipped shrubs in the square
  for (const [fx, k] of [[0.05, 1.1], [0.17, 0.9], [0.83, 0.95], [0.96, 1.15]]) palmTree(g, w * fx, base + h * 0.03, h * 0.36 * k, { frond: '#3F7A52', dark: '#28543E', trunk: '#7A5E48' }, r, fx < 0.5 ? 0.1 : -0.1);
  // the forecourt: pale stone, a felt runner up the middle, paired lamps either side
  const F = base + h * 0.03;
  plane(g, w, F, h, '#C9B79C', '#E2D3B8');
  pavers(g, w, F, h, '#D3C2A5', '#9C8A6E', r, { rows: 9, across: 8, vary: 0.05 });
  const vy = H - h * 0.1, at = (xb, y) => cx + (xb - cx) * ((y - vy) / (h - vy));
  g.fillStyle = '#8E2A32'; g.beginPath(); g.moveTo(at(cx - w * 0.16, F), F); g.lineTo(at(cx + w * 0.16, F), F); g.lineTo(cx + w * 0.16, h); g.lineTo(cx - w * 0.16, h); g.fill();
  g.strokeStyle = '#C9A45C'; g.lineWidth = Math.max(1, h * 0.004);
  for (const s2 of [-1, 1]) { g.beginPath(); g.moveTo(at(cx + s2 * w * 0.15, F), F); g.lineTo(cx + s2 * w * 0.15, h); g.stroke(); }
  for (const s2 of [-1, 1]) for (const k of [0.3, 0.42]) {
    const lx = cx + s2 * w * k;
    lampPost(g, lx, F + h * 0.05, h * 0.3, '#2B2E33', '#F3E3B8');
  }
  g.fillStyle = rgba('#F3C79A', 0.08); g.fillRect(0, 0, w, h);
  // dusk: the windows and lamps are already on
  for (const e of EMIT) { g.fillStyle = e.lamp ? '#FFE4A8' : '#FFC86E'; g.fillRect(e.x, e.y, e.w, e.h); }
}

// ═══ THE VAULT · aboard the yacht: glass cases, teak, portholes (The Collector) ═══
function paintVault(g, w, h, night, r) {
  const F = h * 0.64;
  g.fillStyle = '#2E3A46'; g.fillRect(0, 0, w, F);
  // panelled walls in dark lacquer with brass seams
  for (let x = 0; x < w; x += h * 0.22) { g.fillStyle = shade('#2E3A46', 0.15); g.fillRect(x, h * 0.04, h * 0.2, F - h * 0.08); g.fillStyle = '#9C7A44'; g.fillRect(x + h * 0.2, 0, h * 0.006, F); }
  g.fillStyle = '#9C7A44'; g.fillRect(0, h * 0.03, w, h * 0.006); g.fillRect(0, F - h * 0.05, w, h * 0.006);
  // portholes onto the evening harbour
  for (const fx of [0.12, 0.88]) {
    const px = w * fx, py = h * 0.2, pr = h * 0.06;
    g.fillStyle = '#C9A45C'; g.beginPath(); g.arc(px, py, pr * 1.18, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#E3B6A0'; g.beginPath(); g.arc(px, py, pr, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#3E6A86'; g.beginPath(); g.arc(px, py, pr, 0.05, Math.PI - 0.05); g.fill();
    g.strokeStyle = shade('#C9A45C', 0.35); g.lineWidth = Math.max(1, h * 0.004); g.beginPath(); g.arc(px, py, pr * 1.18, 0, Math.PI * 2); g.stroke();
  }
  // the cases: brass-edged glass boxes on plinths, each holding one collected thing
  const caseAt = (x, y, cw, ch, item) => {
    g.fillStyle = '#1F2833'; g.fillRect(x - cw * 0.05, y + ch, cw * 1.1, F - y - ch);                       // plinth
    g.fillStyle = shade('#1F2833', 0.2); g.fillRect(x + cw * 0.85, y + ch, cw * 0.2, F - y - ch);
    g.fillStyle = '#8E2A32'; g.fillRect(x, y + ch * 0.82, cw, ch * 0.18);                                   // velvet bed
    item(x + cw / 2, y + ch * 0.82, cw);
    g.fillStyle = rgba('#D7FAFA', 0.16); g.fillRect(x, y, cw, ch);                                         // glass (muted sky)
    g.fillStyle = rgba('#FFFDF2', 0.22); g.beginPath(); g.moveTo(x + cw * 0.1, y + ch); g.lineTo(x + cw * 0.35, y); g.lineTo(x + cw * 0.48, y); g.lineTo(x + cw * 0.23, y + ch); g.fill(); // one broad reflection plane
    g.strokeStyle = '#C9A45C'; g.lineWidth = Math.max(1, h * 0.004); g.strokeRect(x, y, cw, ch);
  };
  const cw = h * 0.16, cy0 = F - h * 0.32;
  caseAt(w * 0.3 - cw / 2, cy0, cw, h * 0.18, (x, y, s) => { g.fillStyle = '#B83B31'; g.fillRect(x - s * 0.22, y - s * 0.3, s * 0.44, s * 0.3); g.fillStyle = '#F4F0E8'; g.fillRect(x - s * 0.16, y - s * 0.24, s * 0.32, s * 0.12); });   // a magnet
  caseAt(w * 0.5 - cw / 2, cy0 - h * 0.04, cw, h * 0.22, (x, y, s) => { g.fillStyle = '#2A2A2E'; g.fillRect(x - s * 0.2, y - s * 0.28, s * 0.4, s * 0.28); g.fillStyle = '#C9A45C'; g.fillRect(x + s * 0.12, y - s * 0.28, s * 0.08, s * 0.06); g.fillStyle = '#3E5F7A'; g.beginPath(); g.arc(x, y - s * 0.14, s * 0.09, 0, Math.PI * 2); g.fill(); });  // a camera
  caseAt(w * 0.7 - cw / 2, cy0, cw, h * 0.18, (x, y, s) => { g.fillStyle = '#F2E6C8'; g.beginPath(); g.moveTo(x - s * 0.25, y); g.lineTo(x - s * 0.15, y - s * 0.35); g.lineTo(x + s * 0.25, y - s * 0.3); g.lineTo(x + s * 0.18, y); g.fill(); });     // a postcard
  // teak deck with holly seams, polished, running toward us
  boards(g, w, F, h, H0(h) - h * 0.2, ['#8A5A36', '#94623C', '#7E5232', '#8E5E38'], r, { n: 22, joint: rgba('#F2E6C8', 0.55) });
  g.fillStyle = rgba('#FFFDF2', 0.08); g.fillRect(0, F, w, h * 0.06);
  g.fillStyle = '#C9A45C'; g.fillRect(0, F - h * 0.006, w, h * 0.008);
}

// ═══ QUÉBEC · the Lower Town by the water, the château above (The Collector, postgame) ═══
function paintQuebec(g, w, h, night, r) {
  const H = H0(h);
  skyBand(g, w, H, '#8EB4D6', '#C9D9E2', '#EFE8DA');
  puffs(g, w, h, H, 3, rgba('#FFFDF2', 0.85), rgba('#CBD2D8', 0.7), r, 0.04, 0.14);
  // the cliff and the château: stone tiers under steep copper roofs and turrets
  const cx = w * 0.56;
  g.fillStyle = '#8A8A7E'; g.beginPath(); g.moveTo(-2, H - h * 0.06); g.lineTo(w * 0.3, H - h * 0.09); g.lineTo(w + 2, H - h * 0.1); g.lineTo(w + 2, H + 2); g.lineTo(-2, H + 2); g.fill();
  for (let i = 0; i < 10; i++) broadleaf(g, w * r(), H - h * 0.06 + r() * h * 0.04, h * (0.05 + r() * 0.04), { lit: '#F2A24E', mid: '#D2603C', dark: '#7E3A2E', trunk: '#4A3A30' }, r);
  const ch = (x, y, bw, bh, rh) => {
    g.fillStyle = '#B9A58A'; g.fillRect(x, y - bh, bw, bh);
    g.fillStyle = shade('#B9A58A', 0.22); g.fillRect(x + bw * 0.82, y - bh, bw * 0.18, bh);
    g.fillStyle = '#4F8E7C'; g.beginPath(); g.moveTo(x - bw * 0.03, y - bh); g.lineTo(x + bw * 0.15, y - bh - rh); g.lineTo(x + bw * 0.85, y - bh - rh); g.lineTo(x + bw * 1.03, y - bh); g.fill();
    for (let k = 0; k < Math.round(bw / (h * 0.025)); k++) { g.fillStyle = '#4E6474'; g.fillRect(x + bw * 0.06 + k * h * 0.025, y - bh * 0.8, h * 0.008, bh * 0.5); }
  };
  ch(cx - h * 0.22, H - h * 0.09, h * 0.18, h * 0.1, h * 0.06);
  ch(cx + h * 0.02, H - h * 0.09, h * 0.16, h * 0.08, h * 0.05);
  const tx = cx - h * 0.02;   // the central tower with its steep pyramid roof
  g.fillStyle = '#B9A58A'; g.fillRect(tx - h * 0.035, H - h * 0.32, h * 0.07, h * 0.23);
  g.fillStyle = shade('#B9A58A', 0.22); g.fillRect(tx + h * 0.02, H - h * 0.32, h * 0.015, h * 0.23);
  g.fillStyle = '#4F8E7C'; g.beginPath(); g.moveTo(tx - h * 0.045, H - h * 0.32); g.lineTo(tx, H - h * 0.43); g.lineTo(tx + h * 0.045, H - h * 0.32); g.fill();
  g.fillStyle = '#3E7466'; g.beginPath(); g.moveTo(tx, H - h * 0.43); g.lineTo(tx + h * 0.045, H - h * 0.32); g.lineTo(tx + h * 0.01, H - h * 0.32); g.fill();
  for (const ox of [-0.24, 0.2]) { const t2 = cx + h * ox; g.fillStyle = '#B9A58A'; g.fillRect(t2 - h * 0.015, H - h * 0.24, h * 0.03, h * 0.14); g.fillStyle = '#4F8E7C'; g.beginPath(); g.moveTo(t2 - h * 0.02, H - h * 0.24); g.lineTo(t2, H - h * 0.31); g.lineTo(t2 + h * 0.02, H - h * 0.24); g.fill(); }
  haze(g, w, H, '#E3E8E8', 0.22);
  // the Lower Town: grey stone houses with steep silver roofs, dormers and paired chimneys
  const base = H + h * 0.1;
  let x = -h * 0.06, i = 0;
  while (x < w) {
    const fw = h * (0.17 + r() * 0.06), fh = h * (0.15 + r() * 0.04);
    const top = facade(g, x, base, fw, fh, { wall: ['#B8B0A2', '#C9BDA8', '#A9A397', '#D8CDB8'][i % 4], roof: 'pitched', roofCol: i % 3 ? '#9AA3AA' : '#B05A3C', roofH: fw * 0.42, ret: fw * 0.04,
      win: { cols: 3, rows: 2, glass: '#4E6474', frame: '#F4F0E8', myBot: 0.3 }, door: ['#B83B31', '#1F3B5A', '#2F5E3E'][i % 3], doorW: 0.16, doorH: 0.26, litWin: true, seed: i });
    g.fillStyle = '#8E8678'; g.fillRect(x + fw * 0.12, top - h * 0.01, fw * 0.07, h * 0.035); g.fillRect(x + fw * 0.8, top + fw * 0.1, fw * 0.07, h * 0.03);
    pane(g, x + fw * 0.42, base - fh - fw * 0.28, fw * 0.16, fw * 0.14, { glass: '#4E6474', frame: '#F4F0E8' });
    x += fw + h * 0.004; i++;
  }
  lampPost(g, w * 0.07, base + h * 0.06, h * 0.3, '#2B2E33');
  lampPost(g, w * 0.93, base + h * 0.06, h * 0.3, '#2B2E33');
  // cobbles under foot
  pavers(g, w, base, h, '#8E877C', '#5A544C', r, { rows: 9, across: 14, vary: 0.12 });
  seams(g, w, h, [0.78, 0.9], '#4A443C', 0.16);
}

// ═══ BARCELONA · the honey towers above the plaza, a stone lattice (El Arquitecto) ═══
function paintBasilica(g, w, h, night, r) {
  const H = H0(h);
  skyBand(g, w, H, '#5E9EDC', '#A9CDEA', '#F2EAD8');
  puffs(g, w, h, H, 2, rgba('#FFFDF2', 0.85), rgba('#CFD8DE', 0.65), r, 0.04, 0.12);
  // a construction crane, lightly (the work is never finished)
  g.strokeStyle = mix('#D2A24A', '#A9CDEA', 0.4); g.lineWidth = Math.max(1, h * 0.005);
  g.beginPath(); g.moveTo(w * 0.78, H); g.lineTo(w * 0.78, h * 0.06); g.lineTo(w * 0.6, h * 0.08); g.moveTo(w * 0.78, h * 0.06); g.lineTo(w * 0.86, h * 0.08); g.moveTo(w * 0.64, h * 0.08); g.lineTo(w * 0.64, h * 0.16); g.stroke();
  // the towers: tall tapering honeycombed spires with round tops, clustered, perforated in a spiral
  const honey = '#D9B27A', honeyD = '#A9824E', honeyL = '#EBCC96';
  const spire = (x, base, ht, wd) => {
    g.fillStyle = honey;
    g.beginPath(); g.moveTo(x - wd / 2, base); g.bezierCurveTo(x - wd * 0.5, base - ht * 0.6, x - wd * 0.22, base - ht * 0.92, x, base - ht); g.bezierCurveTo(x + wd * 0.22, base - ht * 0.92, x + wd * 0.5, base - ht * 0.6, x + wd / 2, base); g.fill();
    g.fillStyle = honeyD;
    g.beginPath(); g.moveTo(x + wd * 0.12, base); g.bezierCurveTo(x + wd * 0.14, base - ht * 0.6, x + wd * 0.06, base - ht * 0.9, x, base - ht); g.bezierCurveTo(x + wd * 0.22, base - ht * 0.92, x + wd * 0.5, base - ht * 0.6, x + wd / 2, base); g.fill();
    g.fillStyle = honeyL; g.fillRect(x - wd * 0.42, base - ht * 0.5, wd * 0.12, ht * 0.4);
    // perforations: little dark openings climbing in a spiral
    g.fillStyle = '#5A4632';
    for (let k = 0; k < 22; k++) { const t = k / 22; const yy = base - ht * (0.12 + t * 0.7); const ww = wd * 0.5 * (1 - t * 0.7); g.fillRect(x + Math.sin(k * 1.3) * ww * 0.6 - wd * 0.03, yy, wd * 0.06, ht * 0.02); }
    g.fillStyle = '#C8483C'; g.beginPath(); g.arc(x, base - ht - wd * 0.1, wd * 0.13, 0, Math.PI * 2); g.fill();   // the coloured finial
    g.fillStyle = '#F2D06A'; g.beginPath(); g.arc(x - wd * 0.04, base - ht - wd * 0.14, wd * 0.05, 0, Math.PI * 2); g.fill();
  };
  const cx = w * 0.5, base = H + h * 0.02;
  g.fillStyle = honeyD; g.fillRect(cx - h * 0.34, base - h * 0.16, h * 0.68, h * 0.16);       // the façade body
  g.fillStyle = honey; g.fillRect(cx - h * 0.34, base - h * 0.16, h * 0.3, h * 0.16);
  for (let k = 0; k < 5; k++) { g.fillStyle = '#5A4632'; g.beginPath(); const ax = cx - h * 0.28 + k * h * 0.13; g.moveTo(ax, base); g.lineTo(ax, base - h * 0.06); g.quadraticCurveTo(ax + h * 0.03, base - h * 0.12, ax + h * 0.06, base - h * 0.06); g.lineTo(ax + h * 0.06, base); g.fill(); }
  for (const [ox, k] of [[-0.24, 0.8], [-0.12, 1], [0.12, 1], [0.24, 0.82]]) spire(cx + h * ox, base - h * 0.12, h * 0.42 * k, h * 0.07);
  haze(g, w, base, '#F2E6D2', 0.18);
  // palms of the square and a low stone balustrade pierced with a lattice
  for (const [fx, k] of [[0.06, 1], [0.94, 1.05]]) palmTree(g, w * fx, base + h * 0.08, h * 0.34 * k, { frond: '#4E8A4A', dark: '#2F5E3E', trunk: '#8A6A4C' }, r, fx < 0.5 ? 0.08 : -0.08);
  const by = base + h * 0.08;
  g.fillStyle = '#E8D2AE'; g.fillRect(0, by - h * 0.06, w, h * 0.06);
  g.fillStyle = '#F2E2C2'; g.fillRect(0, by - h * 0.068, w, h * 0.012);
  g.fillStyle = shade('#E8D2AE', 0.35);
  for (let x = h * 0.02; x < w; x += h * 0.045) { g.beginPath(); g.moveTo(x, by - h * 0.012); g.lineTo(x, by - h * 0.03); g.arc(x + h * 0.012, by - h * 0.03, h * 0.012, Math.PI, 0); g.lineTo(x + h * 0.024, by - h * 0.012); g.fill(); g.beginPath(); g.arc(x + h * 0.012, by - h * 0.047, h * 0.006, 0, Math.PI * 2); g.fill(); }
  // the plaza: honey and grey hexagonal-feeling pavers, a hydraulic tile seam
  pavers(g, w, by, h, '#D8C3A0', '#A08A68', r, { rows: 9, across: 10, vary: 0.08 });
  seams(g, w, h, [0.75, 0.88], '#7A6448', 0.16);
}

// ═══ EL CAMINITO · the boardwalk pinned to the gorge wall (Gorge Guardian) ═══
function paintGorge(g, w, h, night, r) {
  const H = H0(h);
  skyBand(g, w, H, '#6FA8DC', '#B4D3EA', '#F2EEDC');
  // the far wall of the gorge: tall ochre limestone, vertical fissures, pines clinging to ledges
  const rock = '#C79A6A', rockD = '#8E6644', rockL = '#E2BE8E';
  const wallTop = (x) => h * (0.06 + 0.05 * Math.sin(x / w * 5.2 + 1) + 0.03 * Math.sin(x / w * 13));
  g.fillStyle = rock; g.beginPath(); g.moveTo(-2, H + 2);
  for (let x = 0; x <= w + 4; x += 4) g.lineTo(x, wallTop(x)); g.lineTo(w + 2, H + 2); g.fill();
  for (let i = 0; i < 26; i++) {      // vertical fissures and lit faces
    const x = w * r(), y0 = wallTop(x) + h * r() * 0.1, len = h * (0.12 + r() * 0.3);
    g.fillStyle = rockD; g.fillRect(x, y0, Math.max(1, h * (0.003 + r() * 0.005)), len);
    g.fillStyle = rgba(rockL, 0.7); g.fillRect(x - h * 0.02, y0 + len * 0.1, h * 0.016, len * 0.6);
  }
  for (let k = 0; k < 6; k++) { const y = h * (0.18 + k * 0.06); g.fillStyle = rgba(rockD, 0.35); g.fillRect(0, y + Math.sin(k) * h * 0.01, w, Math.max(1, h * 0.004)); } // bedding
  for (let i = 0; i < 9; i++) { const x = w * r(); standTree(g, O.PINE, x, wallTop(x) + h * (0.02 + r() * 0.2), h * (0.05 + r() * 0.04), 0.9); }
  haze(g, w, H, '#F2E6D2', 0.12);
  // the slot: a narrow cut of sky, the river far below in shadow
  g.fillStyle = '#4E7C6A'; g.fillRect(0, H - h * 0.02, w, h * 0.04);
  g.fillStyle = rgba('#D7FAFA', 0.35); for (let i = 0; i < 10; i++) g.fillRect(w * r(), H - h * 0.01 + r() * h * 0.02, h * 0.06, Math.max(1, h * 0.003));
  // the near wall the walkway is bolted to, falling away below the deck edge
  const D = h * 0.62;
  g.fillStyle = shade(rock, 0.2); g.fillRect(0, H + h * 0.02, w, D - H);
  for (let i = 0; i < 14; i++) { g.fillStyle = rgba(rockD, 0.5); g.fillRect(w * r(), H + h * 0.02 + r() * h * 0.06, h * 0.004, h * 0.04); }
  // the boardwalk: new timber over the old concrete path, steel brackets under, a wire-and-post railing
  g.fillStyle = '#8A8A82'; g.fillRect(0, D - h * 0.008, w, h * 0.016);                // the old path's broken lip
  boards(g, w, D, h, H - h * 0.3, ['#A27A52', '#AE865C', '#96704A', '#B08A60'], r, { n: 14, joint: '#5A4232' });
  for (let x = 0; x < w; x += h * 0.12) { g.fillStyle = '#4A4A4C'; g.fillRect(x, D + h * 0.002, h * 0.012, h * 0.02); }
  const rx0 = 0, rx1 = w, ry = D + h * 0.01;
  g.fillStyle = '#3E4248';
  for (let x = rx0; x <= rx1; x += h * 0.1) g.fillRect(x, ry - h * 0.11, Math.max(1, h * 0.008), h * 0.11);
  g.strokeStyle = '#5A5E66'; g.lineWidth = Math.max(1, h * 0.003);
  for (const k of [0.11, 0.075, 0.04]) { g.beginPath(); g.moveTo(rx0, ry - h * k); g.lineTo(rx1, ry - h * k); g.stroke(); }
  g.fillStyle = '#8A6644'; g.fillRect(rx0, ry - h * 0.115, rx1 - rx0, h * 0.01);       // timber handrail
  seams(g, w, h, [0.8, 0.92], '#5A4232', 0.14);
}

// ═══ TANGIER · the kasbah: white walls, a blue door, a horseshoe arch onto the sea (Atlas Mirage) ═══
function paintKasbah(g, w, h, night, r) {
  const H = H0(h);
  skyBand(g, w, H, '#4E8FD0', '#9CC8EA', '#F4EEDC');
  // the strait beyond and Spain on the horizon
  g.fillStyle = mix('#A9B7C2', '#9CC8EA', 0.4); g.beginPath(); g.moveTo(-2, H - h * 0.08);
  for (let x = 0; x <= w; x += 8) g.lineTo(x, H - h * 0.08 - Math.abs(Math.sin(x / w * 7)) * h * 0.025); g.lineTo(w + 2, H - h * 0.08 + 2); g.lineTo(-2, H - h * 0.08 + 2); g.fill();
  water(g, w, H - h * 0.08, H + h * 0.04, '#3E8EBE', '#2A6E9E', '#DFF2FA', r, 26, 0.45);
  // the wall: brilliant whitewash with a horseshoe arch in the centre that frames the sea
  const white = '#F6F3EA', whiteD = '#CDD4DA', blue = '#2E64A8';
  const ax = w * 0.5, aw = Math.min(w * 0.3, h * 0.42), abase = h * 0.62, atop = h * 0.14;
  g.fillStyle = white;
  g.beginPath(); g.rect(-2, h * 0.02, w + 4, abase - h * 0.02);
  // the horseshoe: a circle wider than the opening, pinched at the springing
  const rr = aw * 0.56, cy = atop + rr;
  g.moveTo(ax - aw / 2, abase); g.lineTo(ax - aw / 2, cy + rr * 0.42);
  g.arc(ax, cy, rr, Math.PI - Math.asin(0.42 * rr / rr) , Math.asin(0.42), false);
  g.lineTo(ax + aw / 2, abase); g.closePath();
  g.fill('evenodd');
  // arch reveal and a blue band around it
  g.strokeStyle = blue; g.lineWidth = Math.max(2, h * 0.012);
  g.beginPath(); g.moveTo(ax - aw / 2, abase); g.lineTo(ax - aw / 2, cy + rr * 0.42); g.arc(ax, cy, rr, Math.PI - Math.asin(0.42), Math.asin(0.42)); g.lineTo(ax + aw / 2, abase); g.stroke();
  g.fillStyle = rgba(whiteD, 0.9); g.fillRect(ax + aw / 2 - h * 0.025, cy, h * 0.025, abase - cy);
  // whitewash texture: soft shadow plane on the right, crenellations along the top
  g.fillStyle = rgba(whiteD, 0.45); g.fillRect(w * 0.78, h * 0.02, w * 0.22, abase - h * 0.02);
  for (let x = 0; x < w; x += h * 0.06) { g.fillStyle = white; g.fillRect(x, h * 0.0, h * 0.035, h * 0.03); }
  g.fillStyle = rgba(whiteD, 0.5); g.fillRect(0, h * 0.02, w, h * 0.008);
  // the blue door with studs on the left, a lantern and a pot of geraniums on the right
  const dx = w * 0.1, dw = h * 0.13, dh = h * 0.26;
  g.fillStyle = whiteD; g.beginPath(); g.moveTo(dx - h * 0.01, abase); g.lineTo(dx - h * 0.01, abase - dh); g.arc(dx + dw / 2, abase - dh, dw / 2 + h * 0.01, Math.PI, 0); g.lineTo(dx + dw + h * 0.01, abase); g.fill();
  g.fillStyle = blue; g.beginPath(); g.moveTo(dx, abase); g.lineTo(dx, abase - dh); g.arc(dx + dw / 2, abase - dh, dw / 2, Math.PI, 0); g.lineTo(dx + dw, abase); g.fill();
  g.fillStyle = shade(blue, 0.3); g.fillRect(dx + dw / 2 - h * 0.002, abase - dh - dw / 2, h * 0.004, dh + dw / 2);
  g.fillStyle = '#D9C27A'; for (let k = 0; k < 4; k++) for (const s2 of [0.25, 0.75]) { g.beginPath(); g.arc(dx + dw * s2, abase - dh * (0.2 + k * 0.22), h * 0.005, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = '#C9A45C'; g.fillRect(w * 0.86, h * 0.2, h * 0.03, h * 0.05); g.fillStyle = '#F3E3B8'; g.fillRect(w * 0.86 + h * 0.006, h * 0.21, h * 0.018, h * 0.03);
  EMIT.push({ x: w * 0.86 + h * 0.006, y: h * 0.21, w: h * 0.018, h: h * 0.03, lamp: true });
  g.fillStyle = '#B8683C'; g.fillRect(w * 0.84, abase - h * 0.06, h * 0.06, h * 0.06);
  for (let i = 0; i < 6; i++) { g.fillStyle = i % 2 ? '#C83A3A' : '#3F7A52'; g.beginPath(); g.arc(w * 0.84 + h * (0.005 + r() * 0.05), abase - h * (0.07 + r() * 0.03), h * 0.014, 0, Math.PI * 2); g.fill(); }
  // the ground: worn zellige-edged paving, a blue-and-white tile border at the wall foot
  for (let x = 0; x < w; x += h * 0.03) { g.fillStyle = (x / (h * 0.03)) % 2 < 1 ? blue : '#F6F3EA'; g.fillRect(x, abase - h * 0.02, h * 0.03, h * 0.02); }
  plane(g, w, abase, h, '#D9CDB6', '#EADFC8');
  pavers(g, w, abase, h, '#E2D6BE', '#B4A68C', r, { rows: 8, across: 7, vary: 0.05 });
  seams(g, w, h, [0.77, 0.9], '#8E8068', 0.14);
}

// ═══ LARACHE · the sea walls, blue boats and a brass tray of tea (Atlas Mirage, postgame) ═══
function paintLarache(g, w, h, night, r) {
  const H = H0(h);
  skyBand(g, w, H, '#78A8D6', '#BFD8EA', '#F6EAD4');
  puffs(g, w, h, H, 2, rgba('#FFFDF2', 0.85), rgba('#D6D2CE', 0.6), r, 0.05, 0.14);
  water(g, w, H - h * 0.03, H + h * 0.06, '#3A86B4', '#236792', '#DFF2FA', r, 30, 0.5);
  // the old fort on the point: ochre walls, square bastions
  const ochre = '#D6A870', ochreD = '#A87A4C';
  g.fillStyle = ochre; g.fillRect(w * 0.58, H - h * 0.14, w * 0.42, h * 0.12);
  g.fillStyle = ochreD; g.fillRect(w * 0.58, H - h * 0.14, w * 0.03, h * 0.12);
  for (let x = w * 0.58; x < w; x += h * 0.03) { g.fillStyle = ochre; g.fillRect(x, H - h * 0.16, h * 0.018, h * 0.02); }
  g.fillStyle = ochre; g.fillRect(w * 0.7, H - h * 0.21, h * 0.07, h * 0.08); g.fillStyle = ochreD; g.fillRect(w * 0.7 + h * 0.05, H - h * 0.21, h * 0.02, h * 0.08);
  // white town on the left with blue shutters
  for (let k = 0; k < 6; k++) { const bx = w * (0.0 + k * 0.08), bh = h * (0.06 + r() * 0.05); g.fillStyle = k % 2 ? '#F2EEE4' : '#E8E2D4'; g.fillRect(bx, H - h * 0.03 - bh, w * 0.08, bh); g.fillStyle = '#2E64A8'; g.fillRect(bx + w * 0.02, H - h * 0.03 - bh * 0.7, h * 0.012, h * 0.016); g.fillRect(bx + w * 0.05, H - h * 0.03 - bh * 0.7, h * 0.012, h * 0.016); }
  // blue fishing boats moored in the near water
  const boat = (x, y, s, col) => {
    g.fillStyle = col; g.beginPath(); g.moveTo(x - s, y - s * 0.22); g.lineTo(x + s, y - s * 0.3); g.quadraticCurveTo(x + s * 0.7, y + s * 0.12, x + s * 0.4, y + s * 0.12); g.lineTo(x - s * 0.6, y + s * 0.12); g.quadraticCurveTo(x - s * 0.9, y, x - s, y - s * 0.22); g.fill();
    g.fillStyle = '#F4F0E8'; g.fillRect(x - s * 0.8, y - s * 0.2, s * 1.7, s * 0.05);
    g.fillStyle = '#C83A3A'; g.fillRect(x - s * 0.7, y - s * 0.02, s * 1.2, s * 0.04);
    g.fillStyle = rgba(shade(col, 0.4), 0.4); g.fillRect(x - s * 0.6, y + s * 0.14, s * 1.1, s * 0.05);
  };
  boat(w * 0.3, H + h * 0.03, h * 0.09, '#2E64A8'); boat(w * 0.52, H + h * 0.045, h * 0.11, '#3E8E9E'); boat(w * 0.86, H + h * 0.035, h * 0.08, '#2E64A8');
  // the sea wall where they stand: big ochre ashlar blocks, a parapet with a brass tray on it
  const P = h * 0.62;
  g.fillStyle = '#C89A64'; g.fillRect(0, H + h * 0.06, w, P - H - h * 0.06);
  for (let y = H + h * 0.06, row = 0; y < P; y += h * 0.03, row++) for (let x = (row % 2) * h * 0.05 - h * 0.05; x < w; x += h * 0.1) { g.fillStyle = rgba('#7A5636', 0.4); g.fillRect(x, y, Math.max(1, h * 0.003), h * 0.03); g.fillRect(x, y, h * 0.1, Math.max(1, h * 0.003)); }
  g.fillStyle = '#E0B47C'; g.fillRect(0, P - h * 0.012, w, h * 0.012);
  // the tray (a low stool by the left edge): round brass, a teapot, three glasses
  const tx = w * 0.08, ty = P + h * 0.04;
  g.fillStyle = '#6E4A32'; g.fillRect(tx - h * 0.04, ty, h * 0.012, h * 0.06); g.fillRect(tx + h * 0.028, ty, h * 0.012, h * 0.06);
  g.fillStyle = '#C9A45C'; g.beginPath(); g.ellipse(tx, ty, h * 0.06, h * 0.014, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#E3C27A'; g.beginPath(); g.ellipse(tx - h * 0.01, ty - h * 0.003, h * 0.045, h * 0.008, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#B8BCC2'; g.beginPath(); g.ellipse(tx, ty - h * 0.025, h * 0.016, h * 0.02, 0, 0, Math.PI * 2); g.fill(); g.fillRect(tx - h * 0.004, ty - h * 0.055, h * 0.008, h * 0.012); g.fillRect(tx + h * 0.012, ty - h * 0.032, h * 0.02, h * 0.004);
  for (const ox of [-0.04, -0.028, 0.032]) { g.fillStyle = rgba('#7A9A4A', 0.85); g.fillRect(tx + h * ox, ty - h * 0.02, h * 0.008, h * 0.016); }
  // promenade paving
  plane(g, w, P, h, '#C8B89E', '#DCCDB2');
  pavers(g, w, P, h, '#D2C2A6', '#9C8C70', r, { rows: 8, across: 8, vary: 0.06 });
  seams(g, w, h, [0.78, 0.9], '#7A6A50', 0.14);
}

// ═══ NEW YORK · the concourse: the aisle down to the court, Manhattan through the glass (the ushers) ═══
function paintAisle(g, w, h, night, r) {
  const F = h * 0.6;
  // a curtain wall of glass with Manhattan behind, mullions and a soffit
  g.fillStyle = night ? '#1E2A44' : '#9EBEDC'; g.fillRect(0, 0, w, F);
  if (!night) { g.fillStyle = '#C8DCEC'; g.fillRect(0, F * 0.55, w, F * 0.45); }
  const r2 = rng(0xa15e);
  skyline(g, w, F - h * 0.08, h * 0.08, h * 0.3, night ? '#2E3A56' : '#7E94AE', r2, { win: night ? '#FFC86E' : rgba('#E8F0F6', 0.7), lit: night ? 0.4 : 0 });
  // the Empire State–style spire in the middle distance
  const sx = w * 0.64, sb = F - h * 0.08;
  g.fillStyle = night ? '#3A4664' : '#8EA2BA'; g.fillRect(sx - h * 0.03, sb - h * 0.34, h * 0.06, h * 0.34); g.fillRect(sx - h * 0.018, sb - h * 0.4, h * 0.036, h * 0.06); g.fillRect(sx - h * 0.008, sb - h * 0.46, h * 0.016, h * 0.06); g.fillRect(sx - h * 0.002, sb - h * 0.52, h * 0.004, h * 0.06);
  g.fillStyle = rgba('#FFFDF2', night ? 0.05 : 0.18); g.fillRect(0, 0, w, F);
  for (let x = 0; x <= w; x += h * 0.16) { g.fillStyle = '#3A4250'; g.fillRect(x, 0, Math.max(2, h * 0.01), F); }
  g.fillStyle = '#3A4250'; g.fillRect(0, F * 0.48, w, Math.max(2, h * 0.008));
  g.fillStyle = '#2A303A'; g.fillRect(0, 0, w, h * 0.05);
  for (let x = h * 0.08; x < w; x += h * 0.24) { g.fillStyle = '#F3E3B8'; g.fillRect(x, h * 0.045, h * 0.06, h * 0.008); EMIT.push({ x, y: h * 0.045, w: h * 0.06, h: h * 0.008, lamp: true }); }
  // the concourse: a portal sign over the aisle, rails, polished concrete
  g.fillStyle = '#1E2230'; g.fillRect(w * 0.38, h * 0.08, w * 0.24, h * 0.06);
  g.fillStyle = '#F2B544'; g.font = `700 ${Math.round(h * 0.034)}px system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('SECTION 112 ▸', w * 0.5, h * 0.112);
  g.fillStyle = '#2B2E33'; g.fillRect(0, F - h * 0.004, w, h * 0.008);
  plane(g, w, F, h, '#8E9296', '#B6B9BC');
  g.fillStyle = rgba('#FFFDF2', 0.2); g.fillRect(w * 0.3, F, w * 0.4, h - F);               // the long sheen down the polished floor
  for (let k = 0; k < 4; k++) { const y = rowY(F, h, k + 1, 5); g.fillStyle = rgba('#4A4E56', 0.3); g.fillRect(0, y, w, Math.max(1, h * 0.003)); }
  // a stanchion rope barrier either side
  for (const s2 of [-1, 1]) {
    const x0 = w * 0.5 + s2 * w * 0.36;
    for (const k of [0, 1]) { const px = x0 + s2 * k * w * 0.1; g.fillStyle = '#B8BCC2'; g.fillRect(px - h * 0.006, F + h * 0.04 - h * 0.12, h * 0.012, h * 0.12); g.beginPath(); g.ellipse(px, F + h * 0.04, h * 0.02, h * 0.006, 0, 0, Math.PI * 2); g.fill(); }
    g.strokeStyle = '#8E2A32'; g.lineWidth = Math.max(2, h * 0.008); g.beginPath(); g.moveTo(x0, F - h * 0.075); g.quadraticCurveTo(x0 + s2 * w * 0.05, F - h * 0.04, x0 + s2 * w * 0.1, F - h * 0.075); g.stroke();
  }
}

// ═══ THE BOOTH · broadcast row over the arena (Final Call) ═══
function paintBooth(g, w, h, night, r) {
  const F = h * 0.62;
  // the bowl behind: dark stands, lit court far below, a ring of fascia LED
  g.fillStyle = '#141A2C'; g.fillRect(0, 0, w, F);
  for (let k = 0; k < 9; k++) { const y = h * (0.08 + k * 0.045); g.fillStyle = mix('#1E2640', '#2C3554', k / 9); g.fillRect(0, y, w, h * 0.04); for (let x = (k % 2) * 6; x < w; x += h * 0.025) { g.fillStyle = rgba(['#C8C4BA', '#8E2A32', '#2E4E8E', '#E6D3B3'][(x * 7 + k) % 4 | 0], 0.25); g.fillRect(x, y + h * 0.01, h * 0.012, h * 0.016); } }
  g.fillStyle = '#E6B062'; g.fillRect(0, h * 0.06, w, h * 0.012); EMIT.push({ x: 0, y: h * 0.06, w, h: h * 0.012 });
  // court seen from above in a slot: maple
  g.fillStyle = '#C89A62'; g.beginPath(); g.moveTo(w * 0.18, F - h * 0.04); g.lineTo(w * 0.82, F - h * 0.04); g.lineTo(w * 0.74, h * 0.48); g.lineTo(w * 0.26, h * 0.48); g.fill();
  g.strokeStyle = '#F4F0E8'; g.lineWidth = Math.max(1, h * 0.003); g.beginPath(); g.moveTo(w * 0.5, h * 0.48); g.lineTo(w * 0.5, F - h * 0.04); g.stroke(); g.beginPath(); g.ellipse(w * 0.5, h * 0.53, w * 0.04, h * 0.02, 0, 0, Math.PI * 2); g.stroke();
  // the desk: a long black counter with monitors, a mic and a scoreboard bug
  const D = F;
  g.fillStyle = '#1A1C22'; g.fillRect(0, D - h * 0.05, w, h * 0.05);
  g.fillStyle = '#2A2E38'; g.fillRect(0, D - h * 0.052, w, h * 0.008);
  const mon = (x, ww, title) => {
    g.fillStyle = '#0E1018'; g.fillRect(x, D - h * 0.05 - ww * 0.6, ww, ww * 0.58);
    g.fillStyle = '#253A5E'; g.fillRect(x + ww * 0.04, D - h * 0.05 - ww * 0.56, ww * 0.92, ww * 0.5);
    g.fillStyle = '#C89A62'; g.fillRect(x + ww * 0.04, D - h * 0.05 - ww * 0.3, ww * 0.92, ww * 0.24);
    g.fillStyle = '#F4F0E8'; g.font = `700 ${Math.round(ww * 0.09)}px system-ui, sans-serif`; g.textAlign = 'left'; g.textBaseline = 'top'; g.fillText(title, x + ww * 0.08, D - h * 0.05 - ww * 0.52);
    g.fillStyle = '#E04848'; g.beginPath(); g.arc(x + ww * 0.88, D - h * 0.05 - ww * 0.48, ww * 0.025, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#2A2E38'; g.fillRect(x + ww * 0.45, D - h * 0.05 - ww * 0.02, ww * 0.1, ww * 0.04);
    EMIT.push({ x: x + ww * 0.04, y: D - h * 0.05 - ww * 0.56, w: ww * 0.92, h: ww * 0.5 });
  };
  mon(w * 0.03, h * 0.2, 'LIVE'); mon(w * 0.78, h * 0.2, 'REPLAY'); mon(w * 0.42, h * 0.14, 'CAM 2');
  g.fillStyle = '#2A2E38'; g.fillRect(w * 0.3, D - h * 0.13, h * 0.006, h * 0.08); g.fillStyle = '#0E1018'; g.beginPath(); g.ellipse(w * 0.3 + h * 0.003, D - h * 0.135, h * 0.01, h * 0.018, 0, 0, Math.PI * 2); g.fill();
  // the gantry floor: black rubber matting with taped cable runs
  plane(g, w, D, h, '#22252C', '#30343C');
  for (let k = 0; k < 6; k++) { const y = rowY(D, h, k + 1, 7); g.fillStyle = rgba('#000000', 0.25); g.fillRect(0, y, w, Math.max(1, h * 0.003)); }
  g.fillStyle = '#E6C84A'; g.fillRect(0, D + h * 0.08, w, h * 0.01);
  g.fillStyle = '#1A1C22'; for (let x = 0; x < w; x += h * 0.06) { g.beginPath(); g.moveTo(x, D + h * 0.08); g.lineTo(x + h * 0.02, D + h * 0.08); g.lineTo(x + h * 0.01, D + h * 0.09); g.lineTo(x - h * 0.01, D + h * 0.09); g.fill(); }
  for (const e of EMIT) { g.fillStyle = rgba('#FFFDF2', 0.06); g.fillRect(e.x, e.y, e.w, e.h); }
}

// ═══ THE ARENA · centre court: maple boards, the stands full and lit, a scoreboard (director, Ace Spire etc.) ═══
function paintArena(g, w, h, night, r) {
  const H = H0(h);
  g.fillStyle = '#1A1E30'; g.fillRect(0, 0, w, H);
  // tiered stands, warm under the rig lights; a crowd of flat colour dots
  const crowd = ['#E6D3B3', '#8E2A32', '#2E4E8E', '#F4F0E8', '#3A3A44', '#C88A5A', '#6E8E5E'];
  for (let k = 0; k < 10; k++) {
    const y = h * (0.1 + k * 0.036);
    g.fillStyle = mix('#2A2F48', '#3E4664', k / 10); g.fillRect(0, y, w, h * 0.034);
    for (let x = (k % 2) * h * 0.012; x < w; x += h * 0.024) { g.fillStyle = crowd[(Math.floor(x * 13 / h) + k * 3) % crowd.length]; g.beginPath(); g.arc(x, y + h * 0.012, h * 0.008, 0, Math.PI * 2); g.fill(); g.fillRect(x - h * 0.009, y + h * 0.018, h * 0.018, h * 0.014); }
  }
  // the LED fascia ribbon and the hanging scoreboard
  g.fillStyle = '#0E1018'; g.fillRect(0, h * 0.065, w, h * 0.03);
  g.fillStyle = '#E6B062'; g.font = `800 ${Math.round(h * 0.02)}px system-ui, sans-serif`; g.textAlign = 'left'; g.textBaseline = 'middle';
  for (let x = h * 0.02; x < w; x += h * 0.34) g.fillText('RABAT 2030 · CENTRE COURT', x, h * 0.08);
  EMIT.push({ x: 0, y: h * 0.065, w, h: h * 0.03 });
  const sx = w * 0.5, sw = h * 0.3;
  g.fillStyle = '#0E1018'; g.fillRect(sx - sw / 2, -2, sw, h * 0.11); g.fillStyle = '#22283A'; g.fillRect(sx - sw / 2, h * 0.1, sw, h * 0.008);
  g.fillStyle = '#E04848'; g.font = `800 ${Math.round(h * 0.045)}px system-ui, sans-serif`; g.textAlign = 'center'; g.fillText('00 : 00', sx, h * 0.05);
  // the barrier: a padded advertising board around the court
  g.fillStyle = '#1F2A48'; g.fillRect(0, H - h * 0.05, w, h * 0.05);
  for (let x = 0; x < w; x += h * 0.3) { g.fillStyle = '#2E4E8E'; g.fillRect(x + h * 0.02, H - h * 0.04, h * 0.26, h * 0.03); g.fillStyle = '#F4F0E8'; g.font = `700 ${Math.round(h * 0.018)}px system-ui, sans-serif`; g.fillText('TRAVELS', x + h * 0.15, H - h * 0.025); }
  // maple: long boards in perspective, a polished sheen, painted lines
  boards(g, w, H, h, H - h * 0.4, ['#D2A26A', '#C8975E', '#DAAE76', '#CC9C64'], r, { n: 30, joint: rgba('#8E6238', 0.4) });
  g.fillStyle = rgba('#FFF4DC', 0.16); g.beginPath(); g.ellipse(w * 0.5, H + h * 0.08, w * 0.3, h * 0.03, 0, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#F4F0E8'; g.lineWidth = Math.max(2, h * 0.006);
  g.beginPath(); g.moveTo(0, H + h * 0.06); g.lineTo(w, H + h * 0.06); g.stroke();
  g.beginPath(); g.moveTo(w * 0.5, H + h * 0.06); g.lineTo(w * 0.5, h); g.stroke();
  g.beginPath(); g.ellipse(w * 0.5, h * 0.84, w * 0.12, h * 0.07, 0, 0, Math.PI * 2); g.stroke();
  g.fillStyle = '#8E2A32'; g.beginPath(); g.ellipse(w * 0.5, h * 0.84, w * 0.04, h * 0.022, 0, 0, Math.PI * 2); g.fill();
  for (const e of EMIT) { g.fillStyle = rgba('#FFFDF2', 0.05); g.fillRect(e.x, e.y, e.w, e.h); }
}

// ═══ THE OTTAWA FLAT · the chair, the low table, the chessboard (Ace in Chess) ═══
function paintKitchen(g, w, h, night, r) {
  const F = h * 0.6;
  g.fillStyle = '#E8DCC4'; g.fillRect(0, 0, w, F);
  g.fillStyle = rgba('#FFFDF2', 0.25); g.fillRect(0, 0, w * 0.45, F);
  g.fillStyle = '#C9B8A0'; g.fillRect(0, F - h * 0.04, w, h * 0.04);       // skirting
  g.fillStyle = '#F4EEE0'; g.fillRect(0, F - h * 0.045, w, h * 0.006);
  // the window: snow on the sill outside, the city in winter
  const wx = w * 0.56, wy = h * 0.08, ww2 = h * 0.42, wh2 = h * 0.34;
  g.fillStyle = night ? '#2A3A5C' : '#B8CEE0'; g.fillRect(wx, wy, ww2, wh2);
  g.save(); g.beginPath(); g.rect(wx, wy, ww2, wh2); g.clip(); g.translate(wx, 0);
  skyline(g, ww2, wy + wh2 * 0.88, wh2 * 0.15, wh2 * 0.5, night ? '#3A4A6A' : '#8EA2B6', rng(0x0777), { win: night ? '#FFC86E' : null, lit: night ? 0.4 : 0 });
  g.restore();
  g.fillStyle = '#F4F7FA'; g.fillRect(wx, wy + wh2 * 0.88, ww2, wh2 * 0.12);
  pane(g, wx, wy, ww2, wh2, { glass: 'none', frame: '#F4F0E8' });
  // curtain on the left of the window
  g.fillStyle = '#B85A44'; g.beginPath(); g.moveTo(wx - h * 0.06, wy - h * 0.02); g.lineTo(wx + h * 0.03, wy - h * 0.02); g.quadraticCurveTo(wx + h * 0.0, wy + wh2 * 0.6, wx + h * 0.02, wy + wh2 + h * 0.04); g.lineTo(wx - h * 0.06, wy + wh2 + h * 0.04); g.fill();
  g.fillStyle = '#8E3E30'; g.fillRect(wx - h * 0.06, wy - h * 0.02, h * 0.02, wh2 + h * 0.06);
  // shelf with books and a plant; framed print
  g.fillStyle = '#8A6A4C'; g.fillRect(w * 0.06, h * 0.22, h * 0.36, h * 0.014);
  const bk = ['#2E4E8E', '#B83B31', '#E6B062', '#3F7A52', '#5A4E7A', '#C8C0B0'];
  for (let i = 0, x = w * 0.06 + h * 0.01; i < 11; i++) { const bw = h * (0.016 + r() * 0.012), bh = h * (0.06 + r() * 0.03); g.fillStyle = bk[i % bk.length]; g.fillRect(x, h * 0.22 - bh, bw, bh); x += bw + 1; }
  g.fillStyle = '#C87A4C'; g.fillRect(w * 0.06 + h * 0.3, h * 0.19, h * 0.04, h * 0.03); g.fillStyle = '#4E8A4A'; g.beginPath(); g.arc(w * 0.06 + h * 0.32, h * 0.17, h * 0.03, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#2B2E33'; g.fillRect(w * 0.12, h * 0.3, h * 0.2, h * 0.14); g.fillStyle = '#E6B062'; g.fillRect(w * 0.12 + h * 0.012, h * 0.312, h * 0.176, h * 0.116); g.fillStyle = '#B83B31'; g.beginPath(); g.arc(w * 0.12 + h * 0.1, h * 0.37, h * 0.035, 0, Math.PI * 2); g.fill();
  // the armchair (left, half out of frame) and the low table with the chessboard in the middle
  g.fillStyle = '#4E6E8E'; g.fillRect(-h * 0.04, F - h * 0.2, h * 0.22, h * 0.22); g.fillStyle = shade('#4E6E8E', 0.2); g.fillRect(-h * 0.04, F - h * 0.08, h * 0.26, h * 0.12); g.fillRect(h * 0.15, F - h * 0.14, h * 0.05, h * 0.18);
  // wooden floor
  boards(g, w, F, h, H0(h) - h * 0.3, ['#A87A50', '#B48458', '#9C7048', '#B0865A'], r, { n: 20, joint: rgba('#5A3E28', 0.5) });
  g.fillStyle = '#C8A47A'; g.beginPath(); g.ellipse(w * 0.5, h * 0.78, w * 0.4, h * 0.13, 0, 0, Math.PI * 2); g.fill();   // the rug
  g.strokeStyle = '#8E3E30'; g.lineWidth = Math.max(2, h * 0.008); g.beginPath(); g.ellipse(w * 0.5, h * 0.78, w * 0.37, h * 0.11, 0, 0, Math.PI * 2); g.stroke();
  const tx = w * 0.5, ty = F + h * 0.05, tw = h * 0.22;
  g.fillStyle = '#5A3E28'; g.fillRect(tx - tw / 2 + h * 0.01, ty, h * 0.012, h * 0.06); g.fillRect(tx + tw / 2 - h * 0.022, ty, h * 0.012, h * 0.06);
  g.fillStyle = '#7A5636'; g.fillRect(tx - tw / 2, ty - h * 0.016, tw, h * 0.02);
  for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#F4F0E8' : '#3A2E28'; g.beginPath(); const x0 = tx - h * 0.07 + i * h * 0.0175; g.moveTo(x0, ty - h * 0.016); g.lineTo(x0 + h * 0.0175, ty - h * 0.016); g.lineTo(x0 + h * 0.019, ty - h * 0.022); g.lineTo(x0 + h * 0.0015, ty - h * 0.022); g.fill(); }
  g.fillStyle = '#F4F0E8'; g.fillRect(tx - h * 0.04, ty - h * 0.045, h * 0.01, h * 0.024); g.fillStyle = '#3A2E28'; g.fillRect(tx + h * 0.03, ty - h * 0.05, h * 0.012, h * 0.03);
  if (night) { g.fillStyle = rgba('#FFC86E', 0.08); g.fillRect(0, 0, w, h); }
}

// ═══ THE PHYSIO CLINIC · treatment table, exercise ball, a spine chart (Dr Sami) ═══
function paintClinic(g, w, h, night, r) {
  const F = h * 0.6;
  g.fillStyle = '#E4ECEA'; g.fillRect(0, 0, w, F);
  g.fillStyle = '#C8DAD6'; g.fillRect(0, F * 0.55, w, F * 0.45);               // two-tone wall
  g.fillStyle = '#9EB8B2'; g.fillRect(0, F * 0.55, w, h * 0.006);
  // window with blinds, a wall chart of the spine and the knee, a parallel bar, a ball, a treatment table
  const wx = w * 0.62, wy = h * 0.08, ww2 = h * 0.34, wh2 = h * 0.26;
  g.fillStyle = night ? '#2A3A5C' : '#BBD4E6'; g.fillRect(wx, wy, ww2, wh2);
  standTree(g, O.MAPLE, wx + ww2 * 0.3, wy + wh2 * 1.4, wh2 * 1.1, 0.85);
  g.fillStyle = '#E4ECEA'; g.fillRect(wx, wy + wh2, ww2, h * 0.2); g.fillStyle = '#C8DAD6'; g.fillRect(wx, wy + wh2, ww2, 0);
  for (let y = wy; y < wy + wh2 * 0.45; y += h * 0.012) { g.fillStyle = '#F4F0E8'; g.fillRect(wx, y, ww2, h * 0.008); }
  pane(g, wx, wy, ww2, wh2, { glass: 'none', frame: '#F4F0E8', mullion: false });
  const cx = w * 0.14, cy = h * 0.1;
  g.fillStyle = '#FFFDF2'; g.fillRect(cx, cy, h * 0.16, h * 0.24); g.strokeStyle = '#9EB8B2'; g.lineWidth = Math.max(1, h * 0.003); g.strokeRect(cx, cy, h * 0.16, h * 0.24);
  g.fillStyle = '#D8CDB8'; for (let k = 0; k < 12; k++) { g.beginPath(); g.ellipse(cx + h * 0.08 + Math.sin(k * 0.5) * h * 0.008, cy + h * 0.03 + k * h * 0.016, h * 0.014, h * 0.006, 0, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = '#C8483C'; g.beginPath(); g.ellipse(cx + h * 0.08, cy + h * 0.17, h * 0.016, h * 0.007, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#2E4E5A'; g.font = `700 ${Math.round(h * 0.016)}px system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'top'; g.fillText('L4–L5', cx + h * 0.08, cy + h * 0.205);
  // treatment table along the back wall
  const tx = w * 0.32, ty = F - h * 0.08, tw = h * 0.42;
  g.fillStyle = '#8E9EA4'; g.fillRect(tx + h * 0.02, ty, h * 0.012, h * 0.08); g.fillRect(tx + tw - h * 0.032, ty, h * 0.012, h * 0.08);
  g.fillStyle = '#2E6E7A'; g.fillRect(tx, ty - h * 0.03, tw, h * 0.034); g.fillStyle = tint('#2E6E7A', 0.2); g.fillRect(tx, ty - h * 0.03, tw, h * 0.008);
  g.fillStyle = '#F4F0E8'; g.fillRect(tx + h * 0.02, ty - h * 0.036, tw * 0.6, h * 0.008);      // the paper roll
  g.fillStyle = '#2E6E7A'; g.fillRect(tx + tw - h * 0.08, ty - h * 0.06, h * 0.08, h * 0.03);
  // a blue exercise ball and a red resistance band on a hook
  g.fillStyle = '#3A72B8'; g.beginPath(); g.arc(w * 0.88, F - h * 0.05, h * 0.07, 0, Math.PI * 2); g.fill();
  g.fillStyle = rgba('#FFFDF2', 0.22); g.beginPath(); g.arc(w * 0.87, F - h * 0.07, h * 0.035, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#C8483C'; g.lineWidth = Math.max(2, h * 0.006); g.beginPath(); g.moveTo(w * 0.06, h * 0.4); g.quadraticCurveTo(w * 0.07, h * 0.5, w * 0.06, h * 0.52); g.stroke();
  // vinyl floor with square tiles
  checker(g, w, F, h, H0(h) - h * 0.32, 10, 8, '#D6DED8', '#CBD4CE');
  g.fillStyle = '#9EB8B2'; g.fillRect(0, F - h * 0.006, w, h * 0.012);
}

// ═══ MILAN · the Duomo roof among the marble pinnacles (Ace Spire) ═══
function paintDuomo(g, w, h, night, r) {
  const H = H0(h);
  skyBand(g, w, H, '#80B2E0', '#BCD6EC', '#F2EEE4');
  puffs(g, w, h, H, 2, rgba('#FFFDF2', 0.85), rgba('#D2D8DE', 0.6), r, 0.05, 0.14);
  // the city far below, hazed; the Alps a pale line beyond
  peaks(g, w, H - h * 0.12, h * 0.06, 8, mix('#A6B8CC', '#BCD6EC', 0.5), r, { snow: '#F4F7FA', snowLine: 0.5 });
  skyline(g, w, H - h * 0.05, h * 0.02, h * 0.08, mix('#B8A894', '#D6E2EC', 0.5), r);
  haze(g, w, H, '#E8EEF2', 0.2);
  const marble = '#F2ECE2', marbleD = '#C8C0B2', pink = '#EBD8CE';
  // the spire with the golden Madonnina, central, far
  const sx = w * 0.5;
  g.fillStyle = marble; g.beginPath(); g.moveTo(sx - h * 0.03, H - h * 0.02); g.lineTo(sx - h * 0.012, h * 0.08); g.lineTo(sx + h * 0.012, h * 0.08); g.lineTo(sx + h * 0.03, H - h * 0.02); g.fill();
  g.fillStyle = marbleD; g.beginPath(); g.moveTo(sx + h * 0.004, h * 0.08); g.lineTo(sx + h * 0.012, h * 0.08); g.lineTo(sx + h * 0.03, H - h * 0.02); g.lineTo(sx + h * 0.01, H - h * 0.02); g.fill();
  g.fillStyle = '#E6B850'; g.beginPath(); g.moveTo(sx, h * 0.03); g.lineTo(sx + h * 0.012, h * 0.08); g.lineTo(sx - h * 0.012, h * 0.08); g.fill(); g.beginPath(); g.arc(sx, h * 0.03, h * 0.007, 0, Math.PI * 2); g.fill();
  // rows of pinnacles, each a slim shaft with crockets and a statue on top, receding in two ranks
  const pinnacle = (x, base, ht, wd, col, colD) => {
    g.fillStyle = col; g.fillRect(x - wd / 2, base - ht * 0.72, wd, ht * 0.72);
    g.fillStyle = colD; g.fillRect(x + wd * 0.15, base - ht * 0.72, wd * 0.35, ht * 0.72);
    g.fillStyle = col; g.beginPath(); g.moveTo(x - wd * 0.6, base - ht * 0.72); g.lineTo(x, base - ht * 0.92); g.lineTo(x + wd * 0.6, base - ht * 0.72); g.fill();
    for (let k = 0; k < 3; k++) { g.fillStyle = col; g.fillRect(x - wd * 0.75, base - ht * (0.75 + k * 0.05), wd * 0.18, ht * 0.02); g.fillRect(x + wd * 0.57, base - ht * (0.75 + k * 0.05), wd * 0.18, ht * 0.02); }
    g.fillStyle = col; g.fillRect(x - wd * 0.18, base - ht, wd * 0.36, ht * 0.08); g.beginPath(); g.arc(x, base - ht - wd * 0.14, wd * 0.16, 0, Math.PI * 2); g.fill();
    g.fillStyle = colD; for (let k = 0; k < 3; k++) g.fillRect(x - wd * 0.3, base - ht * (0.2 + k * 0.18), wd * 0.6, Math.max(1, ht * 0.006));
  };
  for (let x = w * 0.04; x < w; x += h * 0.12) if (Math.abs(x - sx) > h * 0.08) pinnacle(x, H + h * 0.02, h * 0.24, h * 0.03, mix(marble, '#BCD6EC', 0.25), mix(marbleD, '#BCD6EC', 0.25));
  // the near flying-buttress screen: tracery between two big pinnacles at the edges
  const Fy = h * 0.62;
  g.fillStyle = pink; g.fillRect(0, Fy - h * 0.08, w, h * 0.08);
  for (let x = h * 0.02; x < w; x += h * 0.06) { g.fillStyle = marbleD; g.beginPath(); g.moveTo(x, Fy - h * 0.01); g.lineTo(x, Fy - h * 0.05); g.arc(x + h * 0.018, Fy - h * 0.05, h * 0.018, Math.PI, 0); g.lineTo(x + h * 0.036, Fy - h * 0.01); g.fill(); g.fillStyle = pink; g.beginPath(); g.arc(x + h * 0.018, Fy - h * 0.055, h * 0.007, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = marble; g.fillRect(0, Fy - h * 0.088, w, h * 0.01);
  pinnacle(w * 0.05, Fy + h * 0.02, h * 0.5, h * 0.06, marble, marbleD);
  pinnacle(w * 0.95, Fy + h * 0.02, h * 0.5, h * 0.06, marble, marbleD);
  // the roof walk: big stepped marble slabs (the terraces slope gently)
  plane(g, w, Fy, h, '#DCD4C6', '#ECE6DA');
  pavers(g, w, Fy, h, '#E6DED0', '#B4AA98', r, { rows: 6, across: 4, vary: 0.04 });
  seams(g, w, h, [0.76, 0.9], '#9A9080', 0.14);
}

// ═══ CINQUE TERRE · the coloured houses stacked on the cliff over the sea (K27 rematches) ═══
function paintCinque(g, w, h, night, r) {
  const H = H0(h);
  skyBand(g, w, H, '#5E9EDC', '#A6CCEA', '#F4EEDC');
  water(g, w, H - h * 0.02, H + h * 0.12, '#2E86B0', '#1E6488', '#E4F4FA', r, 30, 0.5);
  // the green headland on the right with terraced vines
  g.fillStyle = '#5E8A4A'; g.beginPath(); g.moveTo(w * 0.62, H + h * 0.02); g.quadraticCurveTo(w * 0.8, H - h * 0.35, w + 2, H - h * 0.4); g.lineTo(w + 2, H + h * 0.02); g.fill();
  for (let k = 0; k < 8; k++) { g.strokeStyle = rgba('#3E6A3A', 0.6); g.lineWidth = Math.max(1, h * 0.003); const y = H - h * (0.04 + k * 0.04); g.beginPath(); g.moveTo(w * (0.7 + k * 0.012), y); g.lineTo(w, y - h * 0.02); g.stroke(); }
  // the village: tall narrow houses in ochre, pink, rust, yellow, green shutters, stacked up the rock on the left
  const cols = ['#E8A44A', '#D8624A', '#F2C46A', '#E89A8A', '#C8483C', '#F0D6A0', '#E07A4A', '#D9B26A'];
  g.fillStyle = '#7A6A5A'; g.beginPath(); g.moveTo(-2, H + h * 0.06); g.lineTo(w * 0.6, H + h * 0.06); g.lineTo(w * 0.5, H - h * 0.16); g.lineTo(w * 0.2, H - h * 0.32); g.lineTo(-2, H - h * 0.36); g.fill();
  for (let row = 0; row < 3; row++) {
    const base = H + h * 0.06 - row * h * 0.13, xEnd = w * (0.58 - row * 0.1);
    let x = -h * 0.04 + row * h * 0.03, i = row * 3;
    while (x < xEnd) {
      const fw = h * (0.08 + r() * 0.05), fh = h * (0.14 + r() * 0.08);
      facade(g, x, base, fw, fh, { wall: cols[i % cols.length], roof: 'tiled', roofCol: '#8A5A4A', roofH: fw * 0.3, ret: fw * 0.06,
        win: { cols: 2, rows: 3, glass: '#3E6A4A', frame: '#3E7A52', wFrac: 0.45, hFrac: 0.6, mullion: false }, litWin: true, seed: i });
      x += fw + h * 0.002; i++;
    }
  }
  haze(g, w, H, '#EEF0EC', 0.06);
  // the little harbour ramp and a beached boat; the near quay with a railing
  const Q = h * 0.63;
  g.fillStyle = '#8E8A82'; g.fillRect(0, H + h * 0.12, w, Q - H - h * 0.12);
  g.fillStyle = '#2E64A8'; g.beginPath(); g.moveTo(w * 0.7, Q - h * 0.03); g.lineTo(w * 0.84, Q - h * 0.035); g.quadraticCurveTo(w * 0.82, Q, w * 0.8, Q); g.lineTo(w * 0.72, Q); g.fill(); g.fillStyle = '#F4F0E8'; g.fillRect(w * 0.71, Q - h * 0.034, w * 0.12, h * 0.006);
  plane(g, w, Q, h, '#B8AE9E', '#CEC4B2');
  pavers(g, w, Q, h, '#C2B8A6', '#8C8270', r, { rows: 8, across: 9, vary: 0.08 });
  seams(g, w, h, [0.78, 0.9], '#6E6456', 0.14);
}

// ═══ TORONTO · the CN Tower's glass ring, the lake far below (Tower Ace) ═══
function paintToronto(g, w, h, night, r) {
  const H = H0(h);
  // looking out through the slanted glass of the observation ring
  skyBand(g, w, H, '#7EB0DE', '#BCD8EE', '#EEF2EE');
  puffs(g, w, h, H, 3, rgba('#FFFDF2', 0.85), rgba('#CCD6DE', 0.6), r, 0.06, 0.2);
  g.fillStyle = '#5E8EB0'; g.fillRect(0, H - h * 0.1, w, h * 0.1);                   // the lake to the horizon
  for (let i = 0; i < 20; i++) { g.fillStyle = rgba('#DFF2FA', 0.35); g.fillRect(w * r(), H - h * 0.09 + r() * h * 0.08, h * 0.05, Math.max(1, h * 0.003)); }
  g.fillStyle = '#7E9A6E'; g.beginPath(); g.moveTo(w * 0.1, H - h * 0.04); g.quadraticCurveTo(w * 0.3, H - h * 0.07, w * 0.5, H - h * 0.05); g.lineTo(w * 0.5, H - h * 0.035); g.quadraticCurveTo(w * 0.3, H - h * 0.05, w * 0.1, H - h * 0.03); g.fill();  // Toronto Islands
  skyline(g, w, H + h * 0.02, h * 0.02, h * 0.07, '#9AAABA', r, { x0: 0.0, x1: 1.0, win: night ? '#FFC86E' : null, lit: night ? 0.3 : 0 });
  g.fillStyle = rgba('#DCEAF4', 0.25); g.fillRect(0, 0, w, H + h * 0.06);
  // the slanted window bays: heavy mullions leaning outward, a lower sill
  for (let x = -h * 0.05; x < w + h * 0.1; x += h * 0.26) { g.fillStyle = '#5A6470'; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + h * 0.02, 0); g.lineTo(x + h * 0.05, H + h * 0.06); g.lineTo(x + h * 0.03, H + h * 0.06); g.fill(); }
  g.fillStyle = '#4A525C'; g.fillRect(0, 0, w, h * 0.04);
  for (let x = h * 0.06; x < w; x += h * 0.26) { g.fillStyle = '#F3E3B8'; g.fillRect(x, h * 0.035, h * 0.08, h * 0.006); EMIT.push({ x, y: h * 0.035, w: h * 0.08, h: h * 0.006, lamp: true }); }
  g.fillStyle = '#C8CCD0'; g.fillRect(0, H + h * 0.06, w, h * 0.02);
  g.fillStyle = '#8E969E'; g.fillRect(0, H + h * 0.08, w, h * 0.012);
  // the floor: the famous glass panel in the middle, carpet around it
  const F = H + h * 0.09;
  plane(g, w, F, h, '#5A5E6A', '#6E7280');
  const gx0 = w * 0.3, gx1 = w * 0.7, gy0 = h * 0.7, gy1 = h * 0.98;
  g.fillStyle = '#7E9AB0'; g.beginPath(); g.moveTo(gx0 + w * 0.04, gy0); g.lineTo(gx1 - w * 0.04, gy0); g.lineTo(gx1, gy1); g.lineTo(gx0, gy1); g.fill();
  g.fillStyle = '#4E5E54'; g.beginPath(); g.moveTo(gx0 + w * 0.08, gy0 + h * 0.06); g.lineTo(gx1 - w * 0.12, gy0 + h * 0.04); g.lineTo(gx1 - w * 0.1, gy1 - h * 0.04); g.lineTo(gx0 + w * 0.05, gy1 - h * 0.02); g.fill(); // the ground, 342 m down
  g.fillStyle = '#B8AE9E'; g.fillRect(gx0 + w * 0.1, gy0 + h * 0.1, w * 0.04, h * 0.03); g.fillRect(gx0 + w * 0.2, gy0 + h * 0.15, w * 0.05, h * 0.02);
  g.strokeStyle = '#9AA4AE'; g.lineWidth = Math.max(2, h * 0.008);
  g.beginPath(); g.moveTo(gx0 + w * 0.04, gy0); g.lineTo(gx1 - w * 0.04, gy0); g.lineTo(gx1, gy1); g.lineTo(gx0, gy1); g.closePath(); g.stroke();
  g.beginPath(); g.moveTo(w * 0.5, gy0); g.lineTo(w * 0.5, gy1); g.moveTo(gx0 + w * 0.02, (gy0 + gy1) / 2); g.lineTo(gx1 - w * 0.02, (gy0 + gy1) / 2); g.stroke();
  g.fillStyle = rgba('#FFFDF2', 0.18); g.beginPath(); g.moveTo(gx0 + w * 0.06, gy0); g.lineTo(gx0 + w * 0.12, gy0); g.lineTo(gx0 + w * 0.06, gy1); g.lineTo(gx0, gy1); g.fill();
}

// ═══ THE ONTARIO ROAD · a two-lane highway, maples, a gravel shoulder (route travellers) ═══
function paintRoad(rows) {
  return (g, w, h, night, r) => {
    const H = H0(h);
    skyBand(g, w, H, '#7EB4E2', '#B8D8EE', '#F0EEE0');
    puffs(g, w, h, H, 4, rgba('#FFFDF2', 0.9), rgba('#CDD6DC', 0.7), r, 0.06, 0.26);
    hills(g, w, H - h * 0.04, h * 0.05, mix('#6E8E6A', '#B8D8EE', 0.45), r);
    for (let i = 0; i < 26; i++) { const x = w * r(); standTree(g, r() < 0.5 ? O.PINE : O.MAPLE, x, H - h * 0.01, h * (0.06 + r() * 0.04), 0.85); }
    g.fillStyle = '#7EA25A'; g.fillRect(0, H - h * 0.012, w, h * 0.04);
    // the road runs left–right across the stage behind them: asphalt, yellow centre line, a guard rail
    const R0 = H + h * 0.02, R1 = H + h * 0.09;
    g.fillStyle = '#4A4C52'; g.fillRect(0, R0, w, R1 - R0);
    g.fillStyle = '#F2C84A'; for (let x = 0; x < w; x += h * 0.1) g.fillRect(x, (R0 + R1) / 2 - h * 0.003, h * 0.06, Math.max(1, h * 0.005));
    g.fillStyle = '#F4F0E8'; g.fillRect(0, R1 - h * 0.006, w, Math.max(1, h * 0.004));
    g.fillStyle = '#C8CCD0'; for (let x = h * 0.03; x < w; x += h * 0.14) g.fillRect(x, R0 - h * 0.03, h * 0.008, h * 0.03);
    g.fillStyle = '#B8BCC2'; g.fillRect(0, R0 - h * 0.03, w, h * 0.01);
    // a green highway sign on the right
    const sx = w * 0.82;
    g.fillStyle = '#5A6068'; g.fillRect(sx, R0 - h * 0.22, h * 0.008, h * 0.2); g.fillRect(sx + h * 0.16, R0 - h * 0.22, h * 0.008, h * 0.2);
    g.fillStyle = '#2E6E4A'; g.fillRect(sx - h * 0.02, R0 - h * 0.3, h * 0.21, h * 0.11);
    g.strokeStyle = '#F4F0E8'; g.lineWidth = Math.max(1, h * 0.003); g.strokeRect(sx - h * 0.012, R0 - h * 0.292, h * 0.194, h * 0.094);
    g.fillStyle = '#F4F0E8'; g.font = `700 ${Math.round(h * 0.024)}px system-ui, sans-serif`; g.textAlign = 'left'; g.textBaseline = 'middle';
    g.fillText(rows[0], sx, R0 - h * 0.262); g.fillText(rows[1], sx, R0 - h * 0.222);
    // big maples either side of the near verge
    standTree(g, O.MAPLE, w * 0.06, R1 + h * 0.03, h * 0.46);
    standTree(g, O.MAPLE, w * 0.18, R1 + h * 0.01, h * 0.3);
    // the gravel shoulder and grass where they stand
    g.fillStyle = '#A8A090'; g.fillRect(0, R1, w, h * 0.04);
    plane(g, w, R1 + h * 0.04, h, '#78A050', '#8CB45E');
    for (let i = 0; i < 180; i++) { const y = R1 + h * 0.04 + Math.pow(r(), 0.8) * (h - R1); g.fillStyle = rgba(r() < 0.5 ? '#5E8A3E' : '#A6C870', 0.7); g.fillRect(w * r(), y, Math.max(1, h * 0.004), Math.max(2, h * 0.012 * (y / h))); }
    seams(g, w, h, [0.8, 0.92], '#4E6E34', 0.12);
  };
}

// @@VENUES@@

// ═══ GENERIC · a region's own colours until its venue is painted ═══
function paintGeneric(region) {
  const L = REGION_LOOK[region] || DEFAULT_LOOK;
  return (g, w, h, night, r) => {
    const H = h * 0.53;
    const sky = night ? ['#1C3047', '#3B5068'] : L.sky;
    g.fillStyle = vgrad(g, 0, H, [[0, sky[0]], [1, sky[1]]]);
    g.fillRect(0, 0, w, H + 1);
    for (let i = 0; i < 4; i++) cloud(g, w * r(), h * (0.08 + r() * 0.25), w * 0.25, h * 0.06, rgba('#FFFFFF', night ? 0.15 : 0.6), rgba('#C8D4DC', night ? 0.15 : 0.45), r);
    // far band and a near band of land
    for (const [y, amp, col] of [[H - h * 0.06, h * 0.05, mix(L.far, sky[1], 0.35)], [H - h * 0.015, h * 0.03, L.land]]) {
      g.fillStyle = night ? mix(col, '#10263E', 0.55) : col;
      g.beginPath(); g.moveTo(0, H + 1);
      for (let x = 0; x <= w; x += h * 0.06) g.lineTo(x, y - Math.abs(Math.sin(x / (h * 0.3) + r())) * amp);
      g.lineTo(w, H + 1); g.closePath(); g.fill();
    }
    const gr = night ? mix(L.ground, '#10263E', 0.55) : L.ground;
    g.fillStyle = vgrad(g, H, h, [[0, mix(gr, '#000000', 0.12)], [1, gr]]);
    g.fillRect(0, H, w, h - H);
    g.strokeStyle = rgba('#142C46', 0.12);
    g.lineWidth = Math.max(1, h * 0.004);
    for (const y of [0.64, 0.79]) { g.beginPath(); g.moveTo(0, h * y); g.quadraticCurveTo(w * 0.5, h * (y - 0.02), w, h * y); g.stroke(); }
  };
}

const PAINT = {
  coxbay: paintCoxBay, court: paintCourt, summit: paintSummit,
  ottawa: paintOttawa, lab: paintLab, terminal_yvr: paintTerminal('yvr'), terminal_yow: paintTerminal('yow'), bakery: paintBakery,
  hill: paintHill, fundy: paintFundy, halifax: paintHalifax, canal: paintCanal, paris: paintParis,
  sacre: paintSacre(false), sacre_dusk: paintSacre(true), casino: paintCasino, vault: paintVault, quebec: paintQuebec,
  basilica: paintBasilica, gorge: paintGorge, kasbah: paintKasbah, larache: paintLarache, aisle: paintAisle, booth: paintBooth,
  arena: paintArena, kitchen: paintKitchen, clinic: paintClinic, duomo: paintDuomo, cinque: paintCinque, toronto: paintToronto,
  road_east: paintRoad(['Ottawa  45', 'Montréal  160']), road_416: paintRoad(['Ottawa  60', 'Toronto  390']),
  // @@PAINT@@
};
/** Outdoor venues the world's night grade applies to (Cox Bay keeps its own night palette; rooms and the court do not grade). */
const GRADE_AT_NIGHT = new Set(['ottawa', 'hill', 'fundy', 'halifax', 'canal', 'paris', 'sacre', 'quebec', 'basilica', 'gorge', 'kasbah', 'larache', 'duomo', 'cinque', 'road_east', 'road_416', 'summit']);
/** Which venues have wet ground (short broken reflections under the figures). */
const WET = new Set(['coxbay', 'fundy', 'halifax']);
/** Cast-shadow opacity per venue (§2: day .23, cloudy .14, night .09). */
const CAST_ALPHA = {
  coxbay: CAST.cloudy, halifax: CAST.cloudy, fundy: CAST.cloudy, court: 0.18, summit: CAST.day,
  // rooms: soft overhead light, short faint shadows
  lab: CAST.cloudy, terminal_yvr: CAST.cloudy, terminal_yow: CAST.cloudy, bakery: CAST.cloudy, vault: CAST.cloudy, aisle: CAST.cloudy,
  booth: CAST.cloudy, arena: 0.18, kitchen: CAST.cloudy, clinic: CAST.cloudy, toronto: CAST.cloudy, casino: 0.18, sacre_dusk: 0.18,
};

export function paintVenue(canvas, id, { w, h, night = false, clear = null, dpr = 1 } = {}) {
  canvas.width = Math.max(1, Math.round(w));
  canvas.height = Math.max(1, Math.round(h));
  const g = canvas.getContext('2d');
  if (!g) return;
  g.imageSmoothingEnabled = true;
  const fn = PAINT[id] || paintGeneric(String(id).split(':')[1]);
  EMIT = [];
  fn(g, canvas.width, canvas.height, !!night, rng(0x7a11 + String(id).length * 97), { clear, dpr });
  if (night && GRADE_AT_NIGHT.has(id)) nightPass(g, canvas.width, canvas.height);
  EMIT = [];
}

/**
 * Ground under the figures (§2, G2), in the order the world uses:
 * reflections → cast shadows → contacts.
 *  · reflection (wet venues only): the figure flipped at its soles, 32% of
 *    its height, fading to nothing, broken into uneven 4–7 px strips offset
 *    sideways like water. Only the reflection is broken.
 *  · cast: the current silhouette projected from the feet down-right along
 *    the sun vector (+.42, +.28) × standing height, at the venue's cast
 *    opacity (cloudy .14 at Cox Bay), with a slightly wider 20% skirt.
 *  · contact: one small elliptical radial under each sole.
 * figs: [{ canvas, x, y, w, h, ax, ay, stand, foot, soles? }] in device px,
 * (x, y) = the pivot between the feet.
 */
export function paintGround(canvas, figs, { id = '', w, h, night = false, dpr = 1 } = {}) {
  canvas.width = Math.max(1, Math.round(w));
  canvas.height = Math.max(1, Math.round(h));
  const g = canvas.getContext('2d');
  if (!g) return;
  const castA = night ? CAST.night : (CAST_ALPHA[id] ?? CAST.day);
  const list = figs.filter((f) => f && f.canvas && f.w > 0 && f.h > 0);
  const ay = (f) => (f.ay ?? f.h);
  // 1 · broken reflections on wet ground
  if (WET.has(id)) {
    for (const f of list) {
      const rh = Math.max(4, Math.round(f.stand * 0.32));
      const [s, sg] = newCanvas(Math.ceil(f.w) + 8 * dpr, rh);
      const ox = 4 * dpr;
      // flipped about the soles: source row ay (the soles) lands on row 0, the head near row rh
      sg.save();
      sg.translate(ox, rh);
      sg.scale(1, -rh / ay(f));
      sg.drawImage(f.canvas, 0, 0, f.canvas.width, ay(f) * (f.canvas.height / f.h), 0, 0, f.w, ay(f));
      sg.restore();
      // fade to nothing within the reflection's height
      sg.globalCompositeOperation = 'destination-in';
      const fade = sg.createLinearGradient(0, 0, 0, rh);
      fade.addColorStop(0, 'rgba(0,0,0,1)');
      fade.addColorStop(0.55, 'rgba(0,0,0,0.45)');
      fade.addColorStop(1, 'rgba(0,0,0,0)');
      sg.fillStyle = fade;
      sg.fillRect(0, 0, s.width, rh);
      // uneven strips: 4–7 px kept, 2–3 px gaps, each kept strip nudged sideways
      const rr = rng(Math.round(f.x) * 31 + 7);
      const [b, bg] = newCanvas(s.width, rh);
      let y = 0;
      while (y < rh) {
        const band = Math.round((4 + rr() * 3) * dpr);
        const gap = Math.round((2 + rr() * 1.2) * dpr);
        const nudge = Math.round((rr() - 0.5) * 4 * dpr);
        bg.drawImage(s, 0, y, s.width, Math.min(band, rh - y), nudge, y, s.width, Math.min(band, rh - y));
        y += band + gap;
      }
      g.save();
      g.globalAlpha = night ? 0.07 : 0.2;
      g.drawImage(b, Math.round(f.x - f.ax - ox), Math.round(f.y));
      g.restore();
    }
  }
  // 2 · cast shadows from the current silhouettes, projected from the feet
  for (const f of list) {
    const [s, sg] = newCanvas(f.canvas.width, f.canvas.height);
    sg.drawImage(f.canvas, 0, 0);
    sg.globalCompositeOperation = 'source-in';
    sg.fillStyle = CAST.color;
    sg.fillRect(0, 0, s.width, s.height);
    const cast = (alpha, grow) => {
      g.save();
      g.globalAlpha = alpha;
      g.translate(f.x, f.y);
      // source y measured from the soles (negative = up) → (x − .42·y, −.28·y): down-right
      g.transform(1, 0, -SUN.x, -SUN.y, 0, 0);
      g.scale(1 + grow, 1 + grow * 0.5);
      g.drawImage(s, -f.ax, -ay(f), f.w, f.h);
      g.restore();
    };
    cast(castA * 0.8, 0);
    cast(castA * 0.2, 0.03);
  }
  // 3 · small contacts under the soles (§2 radial 43 / 21 / 0%)
  const contact = (x, y, rx, ry) => {
    g.save();
    g.translate(x, y);
    g.scale(1, ry / rx);
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, rx);
    gr.addColorStop(0, 'rgba(20,36,60,0.43)');
    gr.addColorStop(0.48, 'rgba(20,36,60,0.21)');
    gr.addColorStop(1, 'rgba(20,36,60,0)');
    g.fillStyle = gr;
    g.beginPath(); g.arc(0, 0, rx, 0, Math.PI * 2); g.fill();
    g.restore();
  };
  for (const f of list) {
    if (f.soles && f.soles.length) for (const o of f.soles) contact(o.x, o.y, Math.max(3, o.rx), Math.max(1.5, o.ry));
    else contact(f.x, f.y, Math.max(4, f.foot * 0.4), Math.max(2, f.foot * 0.1));
  }
}
