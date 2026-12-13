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
  tide_warden: 'coxbay',
  rival_fate: 'court',
  fate_2027: 'summit',
};
/** Map / region fallbacks (then the regional generic). */
const BY_MAP = {};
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
  if (BY_FOE[foeId]) return BY_FOE[foeId];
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
function hex(c) { const n = parseInt(c.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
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
function mapTree(code, hPx) {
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

  // Far point on the left: pale, low, a row of tiny spruce tips (haze)
  g.fillStyle = P.far;
  g.beginPath();
  g.moveTo(-2, H + 1);
  g.lineTo(-2, H - h * 0.05);
  g.quadraticCurveTo(w * 0.1, H - h * 0.075, w * 0.2, H - h * 0.03);
  g.quadraticCurveTo(w * 0.26, H - h * 0.008, w * 0.3, H + 1);
  g.closePath();
  g.fill();
  for (let i = 0; i < 16; i++) {
    const x = w * 0.005 + (w * 0.22) * (i / 15) + r() * w * 0.008;
    const base = H - h * 0.035 + Math.pow(i / 15, 2) * h * 0.03;
    spruce(g, x, base, h * (0.06 + r() * 0.035) * (1 - i / 30), P.farTree, r);
  }

  // Headland on the right: a low basalt shelf, then one stand of spruce (G3)
  const hx = w - Math.min(w * 0.5, h * 1.25);       // where the land starts
  const top = H - h * 0.12;
  const groundAt = (x) => lerp(H - h * 0.008, top + h * 0.012, Math.min(1, Math.max(0, (x - hx) / (w - hx)) * 2.2));
  g.fillStyle = P.head;
  g.beginPath();
  g.moveTo(hx, H + h * 0.012);
  g.bezierCurveTo(hx + (w - hx) * 0.18, H - h * 0.02, hx + (w - hx) * 0.24, top + h * 0.04, hx + (w - hx) * 0.42, top + h * 0.015);
  g.lineTo(w + 2, top - h * 0.008);
  g.lineTo(w + 2, H + h * 0.02);
  g.closePath();
  g.fill();
  // the spruce stand: uneven spacing (clumps and gaps), back row hazed, front row
  // C's own pine when it exists. Heights stop short of the foe's crest (clear sky).
  const real = mapTree(O.PINE, h * 0.2);
  const cx0 = (clear?.x0 ?? 2) * w, cx1 = (clear?.x1 ?? 2) * w, cy = (clear?.y ?? -1) * h;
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
    if (x + tw > cx0 && x - tw < cx1) th = Math.min(th, ground - cy - h * 0.025);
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
  // one shared dark skirt of salal and shadow swallows every trunk base
  const skirt = mix(P.tree.dark, P.head, 0.35);
  g.fillStyle = skirt;
  g.beginPath();
  const sx0 = hx + (w - hx) * 0.12;
  g.moveTo(sx0, groundAt(sx0) + h * 0.01);
  for (let x = sx0; x <= w + h * 0.03; x += h * 0.012) g.lineTo(x, groundAt(x) - h * (0.008 + r() * 0.018));
  g.lineTo(w + 2, H + h * 0.02);
  g.lineTo(sx0, H + h * 0.02);
  g.closePath();
  g.fill();
  // basalt at the waterline in twos and threes, rounded crowns lit from the upper left, one low gap
  const groups = [[0.08, 2], [0.31, 3], [0.67, 2], [0.86, 3]];
  for (const [gx, count] of groups) {
    let rx = hx + (w - hx) * gx;
    for (let k = 0; k < count; k++) {
      const rw = h * (0.035 + r() * 0.035), rh = h * (0.018 + r() * 0.026) * (k === 1 ? 1.25 : 1);
      const base = H + h * 0.012;
      const lean = (r() - 0.5) * rw * 0.3;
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

const PAINT = { coxbay: paintCoxBay, court: paintCourt, summit: paintSummit };
/** Which venues have wet ground (short broken reflections under the figures). */
const WET = new Set(['coxbay']);
/** Cast-shadow opacity per venue (§2: day .23, cloudy .14, night .09). */
const CAST_ALPHA = { coxbay: CAST.cloudy, court: 0.18, summit: CAST.day };

export function paintVenue(canvas, id, { w, h, night = false, clear = null, dpr = 1 } = {}) {
  canvas.width = Math.max(1, Math.round(w));
  canvas.height = Math.max(1, Math.round(h));
  const g = canvas.getContext('2d');
  if (!g) return;
  g.imageSmoothingEnabled = true;
  const fn = PAINT[id] || paintGeneric(String(id).split(':')[1]);
  fn(g, canvas.width, canvas.height, !!night, rng(0x7a11 + String(id).length * 97), { clear, dpr });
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
