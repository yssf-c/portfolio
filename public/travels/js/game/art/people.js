// ═══════════════════════════════════════════════
// ART · PEOPLE — Owner D (cast). Contract: contracts.md §D.
//
// registerLook(lookKey, LookSpec) for any key of LOOKS (js/game/sprites.js).
// LookSpec:
//   cell: [64, 80]     A, one frame (field model §6); pivot: [32, 80] = between
//                      the feet. It lands on world (px + 8, py + 16) L, so the
//                      16×20 L destination of the old sprite is unchanged.
//   pad: 8             A of transparent room around each cell for props / hair.
//   frames: 3 | 5      columns: 0 neutral, 1 left contact, 2 right contact;
//                      with 5, also 3 pass-after-left, 4 pass-after-right. The
//                      renderer picks reach on the first half of a step and
//                      pass on the second (four beats per two engine steps).
//                      Never change displacement or cadence: the engine owns both.
//   blink: col         optional extra column shown 100 ms every seeded 3.8–6.4 s at rest.
//   mirrorRight: bool  draw 'right' by mirroring 'left' (default false: draw it).
//   shadow             default { contact: [14, 5], cast: true } — no dark oval in the art.
//   draw(ctx, a)       ctx in A, origin at the cell's top-left. a = { dir: 'down' |
//                      'up' | 'left' | 'right', frame (column), look (the LOOKS
//                      entry: skin, hair, cap…), A: 64, raster, mirrored }.
// Sheets bake once per look and raster (64/96/128 per tile; the hero comes
// from 128 on a phone). 'youssef' and 'youssef_boot' are separate keys.
// Consumers outside the field (menu card, HUD face, duel fallback) get frames
// through lookFrameCanvas() in sprites.js, which reads this registry.
//
// ── THE CHARACTER RIG (Owner D) ──────────────────────────────────────────
// One construction draws every person: identity(key, look) merges the LOOKS
// entry (complexion, clothes, hat, accessories) with a PROFILE (build, hair
// style, face, garment cut, one prop) into a Figure, and paintFigure() draws
// it in any direction and walk beat. To add a person:
//   1. give its LOOKS key a PROFILES entry (or none: defaults come from LOOKS),
//   2. add the key to CAST below (or call registerPeople([...keys])).
// Everything is drawn with antialiased paths in A, lit from the upper left
// (§2): round forms take a radial lit→base→shade fill from (29%, 22%), and
// each part carries a rim of its own colour mixed 55% towards ink, opaque on
// the shadow side and fading out on the lit side. No black outline, no gloss,
// and no dark oval under the feet (the renderer owns contact and cast shadows).
// ═══════════════════════════════════════════════

import { registerLook } from './core.js';

// ── colour ──────────────────────────────────────────────────────────────
const RGB_CACHE = new Map();
function rgbOf(c) {
  let v = RGB_CACHE.get(c);
  if (v) return v;
  const s = String(c || '#888888').trim();
  if (s[0] === '#') {
    let h = s.slice(1);
    if (h.length === 3) h = h.split('').map((x) => x + x).join('');
    const n = parseInt(h.slice(0, 6), 16);
    v = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  } else {
    const m = s.match(/[\d.]+/g) || ['136', '136', '136'];
    v = [+m[0], +m[1], +m[2]];
  }
  RGB_CACHE.set(c, v);
  return v;
}
/** Mix two colours (t = 0 → a). Accepts #rgb, #rrggbb and rgb(). */
export function mix(a, b, t) {
  const pa = rgbOf(a), pb = rgbOf(b);
  const ch = (i) => Math.round(pa[i] * (1 - t) + pb[i] * t);
  return 'rgb(' + ch(0) + ',' + ch(1) + ',' + ch(2) + ')';
}
export function rgba(c, a) { const p = rgbOf(c); return 'rgba(' + p[0] + ',' + p[1] + ',' + p[2] + ',' + a + ')'; }
export const INK = '#142C46';
const OCC = '#24203E';           // §2 occlusion colour
const LIT_TO = '#FFF2DE', SHADE_TO = '#2E2062';
/** lit / base / shade / rim for a material colour (§2 fabric model, hue kept). */
export function tones(c, k = 1) {
  return { lit: mix(c, LIT_TO, 0.34 * k), mid: c, shade: mix(c, SHADE_TO, 0.36 * k), rim: mix(c, INK, 0.55), deep: mix(c, SHADE_TO, 0.55) };
}
/** Skin: base mixed 32% to #FFE1B5 lit, 32% to #6E3440 shade (§2). */
export function skinTones(c) {
  return { lit: mix(c, '#FFE1B5', 0.32), mid: c, shade: mix(c, '#6E3440', 0.32), rim: mix(c, '#5A2434', 0.5), deep: mix(c, '#6E3440', 0.5), blush: rgba('#F0624E', 0.14) };
}
/** Fixed triples where the spec gives them. */
export const TRIPLE = (lit, mid, shade) => ({ lit, mid, shade, rim: mix(mid, INK, 0.55), deep: mix(shade, INK, 0.3) });

// ── path kit ────────────────────────────────────────────────────────────
/** A closed smooth shape through the midpoints of pts; a point [x, y, 1] is a sharp corner. */
export function smooth(ctx, pts, closed = true) {
  const n = pts.length;
  const mx = (a, b) => (a[0] + b[0]) / 2, my = (a, b) => (a[1] + b[1]) / 2;
  ctx.beginPath();
  if (!closed) {
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < n - 1; i++) ctx.quadraticCurveTo(pts[i][0], pts[i][1], mx(pts[i], pts[i + 1]), my(pts[i], pts[i + 1]));
    ctx.lineTo(pts[n - 1][0], pts[n - 1][1]);
    return;
  }
  const first = pts[0][2] ? pts[0] : [mx(pts[n - 1], pts[0]), my(pts[n - 1], pts[0])];
  ctx.moveTo(first[0], first[1]);
  for (let i = pts[0][2] ? 1 : 0; i <= n; i++) {
    const p = pts[i % n], q = pts[(i + 1) % n];
    if (p[2]) { ctx.lineTo(p[0], p[1]); continue; }
    if (q[2]) ctx.quadraticCurveTo(p[0], p[1], q[0], q[1]);
    else ctx.quadraticCurveTo(p[0], p[1], mx(p, q), my(p, q));
  }
  ctx.closePath();
}
function bbox(pts) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of pts) { if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0]; if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1]; }
  return [x0, y0, Math.max(1, x1 - x0), Math.max(1, y1 - y0)];
}
/** §2 round-form fill: broad lit plane at (29%, 22%), base at 54%, cool shade at 89%. */
export function roundFill(ctx, x, y, w, h, t, focus = [0.29, 0.22]) {
  const fx = x + w * focus[0], fy = y + h * focus[1];
  const r = Math.hypot(w * (1 - focus[0]), h * (1 - focus[1])) * 1.02;
  const g = ctx.createRadialGradient(fx, fy, 0, fx, fy, r);
  g.addColorStop(0, t.lit); g.addColorStop(0.16, t.lit); g.addColorStop(0.54, t.mid); g.addColorStop(0.89, t.shade); g.addColorStop(1, t.shade);
  return g;
}
/** Across-the-form fill for limbs and flat-ish panels: lit edge → base → shade edge. */
export function linFill(ctx, x0, y0, x1, y1, t, a = 0.2, b = 0.86) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, t.lit); g.addColorStop(a, t.mid); g.addColorStop(b, t.mid); g.addColorStop(1, t.shade);
  return g;
}
/** §2 rim: local colour → ink, 2 A on the shadow side, fading out on the lit side. */
export function rim(ctx, x, y, w, h, color, width = 2, litAlpha = 0.18) {
  const g = ctx.createLinearGradient(x, y, x + w, y + h);
  g.addColorStop(0, rgba(color, litAlpha * 0.4)); g.addColorStop(0.45, rgba(color, litAlpha)); g.addColorStop(0.75, rgba(color, 0.85)); g.addColorStop(1, rgba(color, 1));
  ctx.strokeStyle = g; ctx.lineWidth = width; ctx.stroke();
}
/**
 * One shaded part. pts → smooth closed path, filled round (default) or linear
 * ('lin': across x, 'linY': down), then rimmed. Returns the bbox.
 */
export function part(ctx, pts, t, o = {}) {
  const [x, y, w, h] = bbox(pts);
  smooth(ctx, pts);
  if (o.flat) ctx.fillStyle = o.flat;
  else if (o.lin) ctx.fillStyle = linFill(ctx, x, y, x + w, y + h * 0.25, t, 0.25, 0.7);
  else if (o.linY) ctx.fillStyle = linFill(ctx, x, y, x + w * 0.3, y + h, t, 0.18, 0.72);
  else ctx.fillStyle = roundFill(ctx, x, y, w, h, t, o.focus);
  ctx.fill();
  if (o.rim !== false) rim(ctx, x - 1, y - 1, w + 2, h + 2, t.rim, o.rimW || 2, o.litAlpha ?? 0.18);
  return [x, y, w, h];
}
function ellipsePath(ctx, x, y, rx, ry, rot = 0) { ctx.beginPath(); ctx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot, 0, Math.PI * 2); }
export function blob(ctx, x, y, rx, ry, t, o = {}) {
  ellipsePath(ctx, x, y, rx, ry, o.rot || 0);
  ctx.fillStyle = o.flat || roundFill(ctx, x - rx, y - ry, rx * 2, ry * 2, t, o.focus);
  ctx.fill();
  if (o.rim !== false) rim(ctx, x - rx - 1, y - ry - 1, rx * 2 + 2, ry * 2 + 2, t.rim, o.rimW || 2, o.litAlpha ?? 0.18);
}
/** Soft occlusion band (§2: #24203E 28% to clear over `depth` A) along a line, falling in direction (nx, ny). */
export function occlusion(ctx, x0, y0, x1, y1, depth = 5, alpha = 0.28, nx = 0, ny = 1) {
  const mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
  const g = ctx.createLinearGradient(mx, my, mx + nx * depth, my + ny * depth);
  g.addColorStop(0, rgba(OCC, alpha)); g.addColorStop(1, rgba(OCC, 0));
  ctx.fillStyle = g;
  return g;
}
/** Stroke a tapered mark (a facial line): thick in the middle, round ends. */
export function taper(ctx, x0, y0, cx, cy, x1, y1, w, color) {
  // two quadratic edges offset by ±w/2 at the control point, meeting at the ends
  const nx = -(y1 - y0), ny = x1 - x0, l = Math.hypot(nx, ny) || 1;
  const ox = (nx / l) * w * 0.5, oy = (ny / l) * w * 0.5;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.quadraticCurveTo(cx + ox * 2, cy + oy * 2, x1, y1);
  ctx.quadraticCurveTo(cx - ox * 2, cy - oy * 2, x0, y0);
  ctx.closePath();
  ctx.fillStyle = color; ctx.fill();
  ctx.lineWidth = Math.min(1, w * 0.4); ctx.strokeStyle = color; ctx.lineJoin = 'round'; ctx.stroke();
}

// ── identity: LOOKS + profile → a figure ────────────────────────────────
/**
 * Per-look identity beyond the LOOKS colours (§6: heights 71–82, shoulders
 * 28–40, hairline, posture and one prop; villainy comes from acting).
 *   height   crown height in A (feet at 80), default 78
 *   shoulders width in A at y 37, default 36
 *   hair     'curls' | 'crop' | 'side' | 'bob' | 'long' | 'tied' | 'crest' | 'balding' | 'wild' | 'top'
 *   face     { eyes: 'round' | 'soft' | 'narrow' | 'wide', brows: 'soft' | 'flat' | 'up' | 'heavy' | 'angled' | 'kind',
 *              mouth: 'smile' | 'grin' | 'flat' | 'smirk' | 'open' | 'tight', lines: 0..1 (age), freckles, stubble, beard, moustache }
 *   coat     'vest' | 'jacket' | 'coat' (long) | 'shell' (rain shell, hood) | 'wetsuit' | 'tee' | 'varsity' | 'cardigan'
 *   prop     'camera' | 'slip' | 'stethoscope' | 'pack' | 'board' | 'clipboard' | null
 *   lean     posture: torso lean in A (+ forward), 'shoulder' (leads with a shoulder)
 *   barefoot / colours: overrides for any LOOKS colour (hex)
 */
export const PROFILES = {
  youssef: {
    height: 78, shoulders: 36, hair: 'curls', coat: 'vest', prop: 'camera', strap: true,
    face: { eyes: 'round', brows: 'soft', mouth: 'smile' },
    colours: { cap: '#2F62B8', capLit: '#5A91EE', capShade: '#1F4486', skin: '#D9A070', hair: '#2A1E1A', shirt: '#E9DCC0', vest: '#D59A53', pants: '#293C58', shoe: '#EF5244', badge: '#FFCE58' },
    pin: true,
  },
  guide: { // Prof. Atlas: field coat, a bent pocket with a yellow slip
    height: 80, shoulders: 34, hair: 'balding', coat: 'coat', prop: 'slip', stoop: 1,
    face: { eyes: 'soft', brows: 'heavy', mouth: 'smile', lines: 1, moustache: true },
  },
  researcher: { // Lab Mate: narrow upper-rim glasses with clear lenses, scarf
    height: 75, shoulders: 31, hair: 'bob', coat: 'cardigan', glassesStyle: 'browline',
    face: { eyes: 'round', brows: 'up', mouth: 'smile' },
  },
  doctor: { height: 79, shoulders: 35, hair: 'crop', coat: 'coat', prop: 'stethoscope', face: { eyes: 'round', brows: 'flat', mouth: 'smile', stubble: true } },
  duelist_ace: { // Tower Ace leads with a shoulder under a crimson visor
    height: 81, shoulders: 40, hair: 'crop', coat: 'varsity', lean: 'shoulder', visor: true,
    face: { eyes: 'narrow', brows: 'angled', mouth: 'smirk' },
  },
  surfer: { height: 77, shoulders: 37, hair: 'side', coat: 'wetsuit', barefoot: true, face: { eyes: 'round', brows: 'soft', mouth: 'grin', freckles: true } },
  // Cox Bay's three Locals: one stocky in a pom beanie, one slim with long hair, one tall in shades
  local1: { height: 73, shoulders: 39, hair: 'crop', coat: 'jacket', pom: true, face: { eyes: 'wide', brows: 'up', mouth: 'grin', freckles: true } },
  local2: { height: 79, shoulders: 30, hair: 'long', coat: 'wetsuit', barefoot: true, face: { eyes: 'soft', brows: 'kind', mouth: 'smile' } },
  local3: { height: 82, shoulders: 33, hair: 'crop', coat: 'jacket', slouch: true, hands: 'pockets', face: { eyes: 'shades', brows: 'heavy', mouth: 'tight', stubble: true } },
  crew: { height: 76, shoulders: 35, hair: 'crop', coat: 'shell', prop: 'pack', face: { eyes: 'round', brows: 'up', mouth: 'open' } },
  duelist_tide: { // Tide Warden: seafoam crest, surf goggles pushed up, barefoot
    height: 80, shoulders: 38, hair: 'crest', coat: 'wetsuit', barefoot: true,
    face: { eyes: 'narrow', brows: 'flat', mouth: 'flat', lines: 0.4, browOut: 3 },
  },
  hiker: { height: 77, shoulders: 36, hair: 'crop', coat: 'jacket', prop: 'pack', face: { eyes: 'round', brows: 'soft', mouth: 'smile', beard: true } },
};
PROFILES.youssef_boot = { ...PROFILES.youssef, boot: true };

const HEX = /^#|^rgb/;
/** The Figure the rig draws: LOOKS colours + profile, normalised. */
export function identity(key, look) {
  const L = look || {};
  const P = PROFILES[key] || {};
  const c = { ...L, ...(P.colours || {}) };
  const col = (k, d) => (c[k] && HEX.test(c[k]) ? c[k] : d);
  const skin = col('skin', '#D9A070');
  const f = {
    key,
    height: P.height || 78, shoulders: P.shoulders || 35,
    hat: L.hat || 'none', hair: P.hair || (L.hat === 'long' ? 'long' : L.wildHair ? 'wild' : L.hairTop ? 'top' : 'crop'),
    face: { eyes: 'round', brows: 'soft', mouth: 'smile', lines: 0, ...(P.face || {}) },
    coat: P.coat || (L.apron ? 'tee' : 'jacket'),
    prop: P.prop || (L.pack ? 'pack' : L.stethoscope ? 'stethoscope' : L.clipboard ? 'clipboard' : null),
    skin: skinTones(skin), skinHex: skin,
    hairCol: tones(col('hair', '#2A1E1A'), 0.8), hairHex: col('hair', '#2A1E1A'),
    shirt: tones(col('shirt', '#F4F0E8')), vest: tones(col('vest', col('shirt', '#5C7A9E'))),
    pants: tones(col('pants', '#293C58')), shoe: tones(col('shoe', '#3A2A20')), belt: col('belt', '#3A2A20'),
    cap: c.capLit ? TRIPLE(c.capLit, c.cap, c.capShade) : tones(col('cap', '#2F62B8')), capAlt: col('capLight', col('cap', '#2F62B8')),
    badge: col('badge', null), pack: col('pack', '#3A7A5A'),
    glasses: col('glasses', null), glassesStyle: P.glassesStyle || 'round', goggles: col('goggles', null), gogglesStrap: col('gogglesStrap', '#1A2A30'),
    shades: col('shades', null), scarf: col('scarf', null), scarfLit: col('scarfLight', null), apron: col('apron', null), stripes: col('stripes', null),
    headset: col('headset', null), beard: col('beard', null), medal: col('medal', null),
    stethoscope: col('stethoscope', null),
    boot: !!(P.boot || L.boot), bootCol: col('bootColor', '#5C7A9E'), bootSole: col('bootSole', '#34445A'),
    barefoot: !!P.barefoot, pin: !!P.pin, strap: !!P.strap, pom: !!P.pom, visor: !!P.visor,
    lean: P.lean || 0, slouch: !!P.slouch, stoop: P.stoop || 0, hands: P.hands || 'open',
  };
  if (f.barefoot) f.shoe = skinTones(skin);
  if (f.boot) f.bootT = TRIPLE(mix(f.bootCol, '#FFFFFF', 0.3), f.bootCol, mix(f.bootCol, SHADE_TO, 0.4));
  return f;
}

// ── walk beats (§6) ─────────────────────────────────────────────────────
/**
 * Column → pose. lead: +1 his left foot forward, −1 his right; swing: which
 * foot passes (+1 left, −1 right, 0 none); lift: crown offset (−2 on a pass).
 */
export function beat(frame, boot = false) {
  switch (frame) {
    case 1: return { lead: 1, swing: 0, lift: 0, reach: boot ? 4 : 5 };
    case 2: return { lead: -1, swing: 0, lift: 0, reach: boot ? 2 : 5 };
    case 3: return { lead: 0, swing: -1, lift: boot ? 0 : -2, reach: 0 };
    case 4: return { lead: 0, swing: 1, lift: boot ? 0 : -2, reach: 0 };
    default: return { lead: 0, swing: 0, lift: 0, reach: 0, rest: true, blink: frame === 5 };
  }
}

// ── the head ────────────────────────────────────────────────────────────
// Front (§6): head 40×36, widest near y 20, chin y 39, ears centred at y 26.
// Eyes at x 24/40 y 25 (lids 6×2.5, pupils 4×6, a muted 1.6 iris mark),
// brows 7×2 at y 19, nose a warm 2×3 wedge, mouth a 7-wide tapered arc at y 33.
const HEAD_FRONT = [[32, 2.6], [44, 4.2], [51.2, 12], [52.4, 20], [51.4, 27], [47.6, 33.6], [40, 38.4], [32, 39.6], [24, 38.4], [16.4, 33.6], [12.6, 27], [11.6, 20], [12.8, 12], [20, 4.2]];
function headSide(s) {
  // three-quarter, facing s: back of the skull full, face plane turned, chin forward
  const X = (x) => 32 + s * x;
  return [[X(-1), 2.6], [X(-13), 5.4], [X(-19.6), 14], [X(-19.4), 24], [X(-15), 33], [X(-7), 38.2], [X(4), 39.6], [X(12), 38], [X(17.2), 33], [X(19.4), 26], [X(19.6), 19], [X(18), 10], [X(10), 4]];
}
const EYE = '#2B1A16', IRIS = '#7A4C38';

function drawEye(ctx, ex, ey, F, kind, blink, gaze = 0, mirror = 1) {
  const lid = mix(F.hairHex, '#1E120E', 0.5);
  if (blink) { // closed: a soft downward arc, lashes at the outer end
    taper(ctx, ex - 3.4, ey + 0.2, ex, ey + 2.4, ex + 3.4, ey + 0.2, 1.6, lid);
    return;
  }
  if (kind === 'shades') return;
  const h = kind === 'narrow' ? 4.2 : kind === 'soft' ? 4.8 : kind === 'wide' ? 6.4 : 6;
  // the eye: warm dark pupil 4×h, a quiet lower-lid shade
  ctx.fillStyle = EYE; ellipsePath(ctx, ex + gaze * 0.4, ey + 0.4, 2.1, h / 2); ctx.fill();
  // iris mark: muted, low, towards the gaze (no white glint)
  ctx.fillStyle = IRIS; ellipsePath(ctx, ex + gaze * 0.9 + 0.3 * mirror, ey + h * 0.2, 0.8, 1.1); ctx.fill();
  // upper lid 6×2.5, heavier to the outer corner
  const out = ex < 32 ? -1 : 1;
  const ly = ey - h / 2 + (kind === 'soft' ? 1.6 : kind === 'narrow' ? 0.8 : 0.4);
  ctx.beginPath();
  ctx.moveTo(ex - 3.2 * mirror, ly + 1.4);
  ctx.quadraticCurveTo(ex, ly - 1.6, ex + 3.4 * mirror, ly + 0.8);
  ctx.quadraticCurveTo(ex + 3.6 * mirror, ly + 1.9, ex + 3.1 * mirror, ly + 2.0);
  ctx.quadraticCurveTo(ex, ly + 0.2, ex - 3.0 * mirror, ly + 2.0);
  ctx.closePath();
  ctx.fillStyle = lid; ctx.fill();
  if (kind === 'soft') { // heavy relaxed lid: skin over the top of the eye
    ctx.fillStyle = F.skin.mid;
    ctx.beginPath(); ctx.moveTo(ex - 3.2, ly - 0.6); ctx.quadraticCurveTo(ex, ly - 3, ex + 3.2, ly - 0.6); ctx.quadraticCurveTo(ex, ly - 0.9, ex - 3.2, ly - 0.6); ctx.fill();
  }
  void out;
}
function drawBrow(ctx, bx, by, F, kind, side, scale = 1) {
  // side: −1 = viewer-left brow, +1 = viewer-right (inner end towards the face centre)
  const col = mix(F.hairHex, '#1A100C', F.hairHex && rgbOf(F.hairHex)[0] > 150 ? 0.45 : 0.15);
  const w = 3.6 * scale, inner = -side; // inner end direction
  let iy = 0, oy = 0, arch = -1.2, th = 2;
  if (kind === 'flat') { arch = -0.4; }
  else if (kind === 'up') { iy = -1.4; oy = 0.4; arch = -1.4; }
  else if (kind === 'heavy') { th = 2.8; arch = -0.6; iy = 0.4; }
  else if (kind === 'angled') { iy = 1.4; oy = -1.0; arch = -0.4; th = 2.3; }
  else if (kind === 'kind') { iy = -0.6; oy = 0.8; arch = -1.6; }
  const xi = bx + inner * w, xo = bx - inner * w;
  taper(ctx, xi, by + iy, bx, by + arch + (iy + oy) / 2, xo, by + oy, th, col);
}
function drawMouth(ctx, mx, my, F, kind, w = 7, side = 0) {
  const lip = mix(F.skinHex, '#6E2430', 0.55);
  const hw = w / 2;
  const sx = side; // −1 / +1 three-quarter: the far corner is shorter
  const x0 = mx - hw * (sx > 0 ? 0.7 : 1), x1 = mx + hw * (sx < 0 ? 0.7 : 1);
  if (kind === 'grin' || kind === 'open') {
    // open smile: dark warm interior, a band of teeth (no white glare), lower lip shade
    ctx.beginPath();
    ctx.moveTo(x0, my - 0.8);
    ctx.quadraticCurveTo(mx, my - (kind === 'open' ? 0.4 : 0.2), x1, my - 0.8);
    ctx.quadraticCurveTo(mx, my + (kind === 'open' ? 5.2 : 4.4), x0, my - 0.8);
    ctx.closePath();
    ctx.fillStyle = '#5A1E24'; ctx.fill();
    ctx.save(); ctx.clip();
    ctx.fillStyle = '#F2E6D8'; ctx.fillRect(x0 - 1, my - 1.2, x1 - x0 + 2, 1.9);
    if (kind === 'open') { ctx.fillStyle = '#C8544E'; ellipsePath(ctx, mx, my + 3.6, 2.4, 1.4); ctx.fill(); }
    ctx.restore();
    ctx.lineWidth = 0.9; ctx.strokeStyle = lip; ctx.stroke();
    return;
  }
  if (kind === 'flat' || kind === 'tight') {
    taper(ctx, x0 + 0.6, my + 0.4, mx, my + (kind === 'tight' ? 0.1 : 0.6), x1 - 0.6, my + 0.4, kind === 'tight' ? 1.6 : 1.9, lip);
    return;
  }
  if (kind === 'smirk') {
    taper(ctx, x0 + 0.6, my + 0.8, mx, my + 1.2, x1, my - 0.8, 1.9, lip);
    return;
  }
  // smile: a tapered upturned arc, corners lifted
  taper(ctx, x0, my - 0.4, mx, my + 2.6, x1, my - 0.4, 2.0, lip);
}
function drawNose(ctx, nx, ny, F, side = 0) {
  const n = F.skin.shade;
  if (!side) { // a warm 2×3 wedge, shadow on the right
    ctx.fillStyle = rgba(rgbToHex(n), 0.85);
    ctx.beginPath(); ctx.moveTo(nx + 0.4, ny - 2); ctx.quadraticCurveTo(nx + 1.8, ny + 0.8, nx + 1.2, ny + 1.4); ctx.lineTo(nx - 1, ny + 1.4); ctx.quadraticCurveTo(nx - 0.2, ny + 0.6, nx + 0.4, ny - 2); ctx.fill();
    return;
  }
}
function rgbToHex(c) { const p = rgbOf(c); return '#' + p.map((v) => Math.round(v).toString(16).padStart(2, '0')).join(''); }

function cheeks(ctx, pts, F) {
  for (const [x, y, rx] of pts) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, rx);
    g.addColorStop(0, rgba('#F0624E', 0.16)); g.addColorStop(1, rgba('#F0624E', 0));
    ctx.fillStyle = g; ellipsePath(ctx, x, y, rx, rx * 0.7); ctx.fill();
  }
  void F;
}
function freckles(ctx, cx, cy, s = 1) {
  ctx.fillStyle = 'rgba(120,58,40,0.42)';
  for (const [dx, dy] of [[-3, 0], [-1.6, 1.2], [-4.2, 1.4], [3, 0], [1.6, 1.2], [4.2, 1.4]]) { ellipsePath(ctx, cx + dx * s, cy + dy, 0.55, 0.5); ctx.fill(); }
}

/** Face on the front view. by = vertical offset (walk lift). */
function faceFront(ctx, F, by, blink) {
  const fc = F.face;
  // cheeks (12% coral), then the features
  cheeks(ctx, [[19.5, 30.5 + by, 4.6], [44.5, 30.5 + by, 4.6]], F);
  if (fc.freckles) { freckles(ctx, 20, 29 + by); freckles(ctx, 44, 29 + by); }
  if (fc.lines) { // age: a soft crease from the nose and under the eyes
    ctx.strokeStyle = rgba(rgbToHex(F.skin.shade), 0.55 * fc.lines); ctx.lineWidth = 1.2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(26.5, 30.5 + by); ctx.quadraticCurveTo(25, 33 + by, 26.2, 35 + by); ctx.moveTo(37.5, 30.5 + by); ctx.quadraticCurveTo(39, 33 + by, 37.8, 35 + by); ctx.stroke();
  }
  const ey = 25 + by;
  if (fc.eyes === 'shades') shadesFront(ctx, F, ey);
  else { drawEye(ctx, 24, ey, F, fc.eyes, blink, 0, -1); drawEye(ctx, 40, ey, F, fc.eyes, blink, 0, 1); }
  drawBrow(ctx, 24, 19 + by, F, fc.brows, -1); drawBrow(ctx, 40, 19 + by, F, fc.brows, 1);
  drawNose(ctx, 32, 29.2 + by, F);
  if (fc.moustache) { ctx.fillStyle = mix(F.hairHex, '#FFFFFF', 0.1); smooth(ctx, [[26.5, 31.6 + by], [32, 30 + by], [37.5, 31.6 + by], [36, 32.8 + by], [32, 31.8 + by], [28, 32.8 + by]]); ctx.fill(); }
  if (fc.stubble || fc.beard) {
    ctx.fillStyle = rgba(F.beard || F.hairHex, fc.beard ? 0.9 : 0.16);
    smooth(ctx, [[16.5, 30 + by], [22, 35.5 + by], [32, 37.4 + by], [42, 35.5 + by], [47.5, 30 + by], [46, 35 + by], [40, 39.2 + by], [32, 40.6 + by], [24, 39.2 + by], [18, 35 + by]]);
    ctx.fill();
  }
  drawMouth(ctx, 32, 33.4 + by, F, fc.mouth, 7);
}
function shadesFront(ctx, F, ey) {
  const c = F.shades || '#1A1A24';
  ctx.fillStyle = c;
  for (const x of [24, 40]) { smooth(ctx, [[x - 5, ey - 3, 1], [x + 5, ey - 3, 1], [x + 4.4, ey + 1.6], [x, ey + 3.2], [x - 4.4, ey + 1.6]]); ctx.fill(); }
  ctx.fillRect(28.5, ey - 2.6, 7, 1.6);
  // the lens takes the sky colour broadly in its upper third (§2 glass), no glint
  ctx.fillStyle = rgba('#7FA3C4', 0.35);
  for (const x of [24, 40]) { ctx.beginPath(); ctx.moveTo(x - 4.6, ey - 2.6); ctx.lineTo(x + 4.6, ey - 2.6); ctx.lineTo(x + 4.4, ey - 1); ctx.lineTo(x - 4.4, ey - 1); ctx.fill(); }
}
function faceSide(ctx, F, s, by, blink) {
  const fc = F.face, X = (x) => 32 + s * x;
  cheeks(ctx, [[X(9), 30.5 + by, 5]], F);
  if (fc.freckles) freckles(ctx, X(9), 29 + by, 0.8);
  const ey = 25 + by, ex = X(10.5);
  if (fc.eyes === 'shades') {
    ctx.fillStyle = F.shades || '#1A1A24';
    smooth(ctx, [[X(5.5), ey - 3, 1], [X(15), ey - 3, 1], [X(14.6), ey + 1.4], [X(10.5), ey + 3.2], [X(6), ey + 1.4]]); ctx.fill();
    ctx.fillRect(Math.min(X(15), X(19.2)), ey - 2.6, 4.2, 1.5);
    ctx.fillRect(Math.min(X(-4), X(5.5)), ey - 2.4, 9.5, 1.2);
  } else {
    drawEye(ctx, ex, ey, F, fc.eyes, blink, s * 0.8, s);
    // the far eye: a sliver past the bridge
    if (!blink) { ctx.fillStyle = EYE; ellipsePath(ctx, X(18.4), ey + 0.4, 0.9, (fc.eyes === 'narrow' ? 4.2 : 5.6) / 2); ctx.fill(); }
  }
  drawBrow(ctx, X(10.5), 19 + by, F, fc.brows, s, 1);
  // nose: the bridge projects 3 A past the cheek, a warm under-plane
  ctx.fillStyle = F.skin.mid;
  ctx.beginPath(); ctx.moveTo(X(18.4), 23.5 + by); ctx.quadraticCurveTo(X(22.4), 29.2 + by, X(21.6), 30.2 + by); ctx.quadraticCurveTo(X(20), 31 + by, X(18.2), 30.6 + by); ctx.closePath(); ctx.fill();
  ctx.fillStyle = rgba(rgbToHex(F.skin.shade), 0.9);
  ctx.beginPath(); ctx.moveTo(X(21.6), 30.2 + by); ctx.quadraticCurveTo(X(19.8), 31.2 + by, X(17.6), 30.4 + by); ctx.quadraticCurveTo(X(19), 29.6 + by, X(21.6), 30.2 + by); ctx.fill();
  if (fc.moustache) { ctx.fillStyle = mix(F.hairHex, '#FFFFFF', 0.1); smooth(ctx, [[X(12), 32.4 + by], [X(19.6), 31 + by], [X(19), 32.8 + by], [X(13), 33.6 + by]]); ctx.fill(); }
  if (fc.stubble || fc.beard) {
    ctx.fillStyle = rgba(F.beard || F.hairHex, fc.beard ? 0.9 : 0.16);
    smooth(ctx, [[X(2), 31 + by], [X(10), 36 + by], [X(18.2), 34 + by], [X(15), 38.6 + by], [X(5), 39.6 + by], [X(-4), 37 + by]]); ctx.fill();
  }
  drawMouth(ctx, X(15), 33.6 + by, F, fc.mouth, 5, s);
}

// ── hair ────────────────────────────────────────────────────────────────
// Three to five joined masses with a broad cool half-tone on the turned
// plane, broken locks at temple and nape (§6). back = drawn before the head.
function hairTone(F) { const t = F.hairCol; return { ...t, lit: mix(t.mid, '#B9CBE0', 0.22), shade: mix(t.mid, '#0E0A16', 0.38) }; }
function curlCluster(ctx, pts, t, bb) {
  ctx.beginPath();
  for (const [x, y, r] of pts) { ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, Math.PI * 2); }
  const [x, y, w, h] = bb;
  ctx.fillStyle = roundFill(ctx, x, y, w, h, t); ctx.fill();
  // curl marks: short dark crescents
  ctx.strokeStyle = rgba(rgbToHex(t.shade), 0.75); ctx.lineWidth = 1.1; ctx.lineCap = 'round';
  ctx.beginPath();
  for (const [cx, cy, r] of pts) { if (r < 2.2) continue; ctx.moveTo(cx + r * 0.55, cy + r * 0.1); ctx.arc(cx, cy, r * 0.55, 0.1, 1.9); }
  ctx.stroke();
}
function hairBack(ctx, F, view, s, by) {
  const t = hairTone(F), X = (x) => 32 + s * x;
  switch (F.hair) {
    case 'long':
      if (view === 'front') part(ctx, [[12, 14 + by], [52, 14 + by], [56, 34 + by], [54, 50 + by], [46, 52 + by], [32, 46 + by], [18, 52 + by], [10, 50 + by], [8, 34 + by]], t, { litAlpha: 0.1 });
      else if (view === 'side') part(ctx, [[X(4), 6 + by], [X(-18), 10 + by], [X(-22), 30 + by], [X(-20), 50 + by], [X(-10), 52 + by], [X(-4), 40 + by], [X(6), 30 + by]], t);
      break;
    case 'tied':
      if (view !== 'front') blob(ctx, X(-20), 26 + by, 5, 7, t);
      break;
    case 'bob':
      if (view === 'front') part(ctx, [[11, 18 + by], [53, 18 + by], [54, 34 + by], [48, 38 + by], [16, 38 + by], [10, 34 + by]], t);
      break;
  }
}
function hairFront(ctx, F, view, s, by, hatOn) {
  const t = hairTone(F), X = (x) => 32 + s * x;
  const st = F.hair;
  if (view === 'front') {
    if (st === 'curls') {
      // under the cap: curls at the temples, round the ears
      const L = [[14.2, 16 + by, 3.6], [12.6, 21 + by, 3.2], [13.6, 25.5 + by, 2.4], [17.6, 14.6 + by, 3]];
      const R = L.map(([x, y, r]) => [64 - x, y, r]);
      curlCluster(ctx, L, t, [9, 11 + by, 12, 18]);
      curlCluster(ctx, R, t, [43, 11 + by, 12, 18]);
      if (!hatOn) curlCluster(ctx, [[20, 8 + by, 5], [27, 5 + by, 5.2], [35, 4.6 + by, 5.2], [42, 7 + by, 5], [47, 12 + by, 4.2], [16, 12 + by, 4.2], [31, 9.5 + by, 4]], t, [11, 0 + by, 42, 18]);
      return;
    }
    if (hatOn && st !== 'long' && st !== 'bob') { // sideburns and a fringe of temple hair under the hat
      part(ctx, [[12.2, 13 + by], [17, 12.4 + by], [16, 20 + by], [13, 24 + by], [11.4, 19 + by]], t, { rimW: 1.4 });
      part(ctx, [[51.8, 13 + by], [47, 12.4 + by], [48, 20 + by], [51, 24 + by], [52.6, 19 + by]], t, { rimW: 1.4 });
      if (st === 'long') return;
      return;
    }
    switch (st) {
      case 'balding': // bare crown, a cloud of grey above the ears
        part(ctx, [[10.6, 14 + by], [17, 11 + by], [18.4, 18 + by], [15, 26 + by], [10.6, 26 + by], [9.6, 20 + by]], t, { litAlpha: 0.1 });
        part(ctx, [[53.4, 14 + by], [47, 11 + by], [45.6, 18 + by], [49, 26 + by], [53.4, 26 + by], [54.4, 20 + by]], t, { litAlpha: 0.1 });
        // a few combed strands over the crown
        ctx.strokeStyle = rgba(rgbToHex(t.mid), 0.7); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(22, 6 + by); ctx.quadraticCurveTo(32, 2.8 + by, 42, 6.4 + by); ctx.moveTo(24, 8.6 + by); ctx.quadraticCurveTo(33, 5.6 + by, 40, 8.6 + by); ctx.stroke();
        return;
      case 'crest': // swept seafoam crest: three masses rising to the right
        // three swept masses: a low side mass, the body of the crest, and a tip curling over to the right
        part(ctx, [[12, 18 + by], [12.4, 8 + by], [18, 1 + by], [26, -4 + by], [34, -8.4 + by], [44, -9.6 + by], [51, -6 + by], [47.6, -2.6 + by], [52.6, 4 + by], [53, 16 + by], [48, 11 + by], [40, 9 + by], [30, 11.4 + by], [22, 12.6 + by], [16, 17 + by]], t);
        ctx.strokeStyle = rgba(rgbToHex(t.shade), 0.65); ctx.lineWidth = 1.3; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(18, 9 + by); ctx.quadraticCurveTo(26, -2 + by, 42, -5 + by); ctx.moveTo(26, 10 + by); ctx.quadraticCurveTo(36, 1 + by, 48, 3 + by); ctx.moveTo(36, 10 + by); ctx.quadraticCurveTo(44, 6 + by, 51, 10 + by); ctx.stroke();
        return;
      case 'long': case 'bob':
        part(ctx, [[12, 22 + by], [11, 11 + by], [20, 3 + by], [32, 0.6 + by], [44, 3 + by], [53, 11 + by], [52, 22 + by], [48, 14 + by], [40, 10.4 + by], [30, 12.6 + by], [22, 11.4 + by], [16, 15 + by]], t);
        ctx.strokeStyle = rgba(rgbToHex(t.shade), 0.55); ctx.lineWidth = 1.1; ctx.beginPath(); ctx.moveTo(31, 2 + by); ctx.quadraticCurveTo(27, 8 + by, 24, 11.6 + by); ctx.stroke();
        return;
      case 'side':
        part(ctx, [[12, 20 + by], [12, 9 + by], [22, 2 + by], [36, 1 + by], [48, 4 + by], [53, 13 + by], [52.4, 21 + by], [48, 13 + by], [40, 11 + by], [28, 15 + by], [18, 13.4 + by]], t);
        return;
      case 'wild':
        curlCluster(ctx, [[12, 14 + by, 5], [18, 6 + by, 6], [28, 2 + by, 6], [38, 2 + by, 6], [47, 6 + by, 6], [53, 14 + by, 5], [32, 7 + by, 5]], t, [6, -4 + by, 52, 24]);
        return;
      case 'top':
        part(ctx, [[14, 14 + by], [15, -4 + by], [32, -8 + by], [49, -4 + by], [50, 14 + by], [42, 10 + by], [22, 10 + by]], t);
        return;
      default: // crop
        part(ctx, [[12.4, 19 + by], [12.6, 10 + by], [20, 3.4 + by], [32, 1.4 + by], [44, 3.4 + by], [51.4, 10 + by], [51.6, 19 + by], [47.6, 12.6 + by], [38, 10.4 + by], [33, 12.6 + by], [26, 10.4 + by], [17, 13 + by]], t);
        return;
    }
  }
  if (view === 'side') {
    if (st === 'curls') {
      smooth(ctx, [[X(-4), 12 + by], [X(-14), 11 + by], [X(-19.4), 17 + by], [X(-19), 27 + by], [X(-14.6), 33 + by], [X(-8.4), 35.4 + by], [X(-6), 30 + by], [X(-6.6), 20 + by]]);
      ctx.fillStyle = F.hairHex; ctx.fill();
      const pts = [[X(-12), 14 + by, 4], [X(-16), 19 + by, 4], [X(-16.4), 25 + by, 3.6], [X(-13), 30 + by, 3.4], [X(-8.6), 33.6 + by, 2.8], [X(-5), 16 + by, 3], [X(8), 14.6 + by, 2.6]];
      if (!hatOn) pts.push([X(-4), 5 + by, 5.4], [X(6), 4 + by, 5.4], [X(14), 8 + by, 4.2], [X(-12), 8 + by, 5]);
      curlCluster(ctx, pts, t, [X(s > 0 ? -21 : -21) - (s < 0 ? 0 : 0), 0 + by, 40, 38].map((v, i) => (i === 0 ? Math.min(X(-21), X(18)) : v)));
      return;
    }
    const cut = { crop: 0, side: 0, crest: 0, balding: 0 }[st];
    void cut;
    if (st === 'balding') {
      part(ctx, [[X(-4), 12 + by], [X(-18), 13 + by], [X(-20), 24 + by], [X(-14), 32 + by], [X(-6), 27 + by], [X(-3), 19 + by]], t, { litAlpha: 0.1 });
      return;
    }
    if (hatOn) {
      part(ctx, [[X(-3), 12 + by], [X(-18.6), 13 + by], [X(-20), 24 + by], [X(-15), 33 + by], [X(-8), 31 + by], [X(-5), 22 + by]], t);
      return;
    }
    if (st === 'crest') {
      // swept back in three tipped locks (crown stays under y −12 so the cell never clips it)
      part(ctx, [[X(-19), 22 + by], [X(-21), 10 + by], [X(-27), 3 + by, 1], [X(-18), 1 + by], [X(-15), -5 + by], [X(-19), -10 + by, 1], [X(-7), -7 + by], [X(-2), -10 + by], [X(-3), -12.5 + by, 1], [X(8), -9 + by], [X(18), -6 + by], [X(14), -3 + by], [X(21), 6 + by], [X(14), 8.6 + by], [X(4), 10 + by], [X(-4), 16 + by], [X(-10), 26 + by], [X(-16), 30 + by]], t);
      ctx.strokeStyle = rgba(rgbToHex(t.shade), 0.65); ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(X(-14), 10 + by); ctx.quadraticCurveTo(X(-8), -2 + by, X(10), -6 + by); ctx.moveTo(X(-10), 18 + by); ctx.quadraticCurveTo(X(-2), 4 + by, X(16), 4 + by); ctx.stroke();
      return;
    }
    if (st === 'long' || st === 'bob') {
      part(ctx, [[X(-20), 24 + by], [X(-19), 9 + by], [X(-8), 1.4 + by], [X(6), 0.6 + by], [X(17), 6 + by], [X(19), 13 + by], [X(10), 11 + by], [X(2), 14 + by], [X(-4), 24 + by], [X(-8), 36 + by], [X(-16), 38 + by]], t);
      return;
    }
    if (st === 'wild') { curlCluster(ctx, [[X(-16), 12 + by, 6], [X(-8), 3 + by, 6], [X(4), 1 + by, 6], [X(14), 6 + by, 5], [X(-18), 22 + by, 5]], t, [Math.min(X(-23), X(19)), -5 + by, 42, 34]); return; }
    if (st === 'top') { part(ctx, [[X(-18), 18 + by], [X(-16), -4 + by], [X(2), -9 + by], [X(16), -2 + by], [X(18), 10 + by], [X(4), 10 + by], [X(-6), 20 + by]], t); return; }
    // crop / side
    part(ctx, [[X(-19.6), 22 + by], [X(-18), 8 + by], [X(-8), 1.6 + by], [X(6), 1.2 + by], [X(16), 5 + by], [X(19.2), 12 + by], [X(12), 10.6 + by], [X(4), 12 + by], [X(-3), 16 + by], [X(-6), 26 + by], [X(-11), 31.6 + by], [X(-17), 30 + by]], t);
    return;
  }
  // back view: the whole crown
  if (st === 'curls') {
    // D2: one solid nape mass first (x 13–51, y 15–33), so no skin shows between
    // the curls and nothing reads as a second face under the cap
    const top = hatOn ? 13 : 2;
    smooth(ctx, [[13, top + 4 + by], [20, top + by], [32, top - 1 + by], [44, top + by], [51, top + 4 + by], [51.4, 24 + by], [48.6, 30.4 + by], [42, 33 + by], [32, 34 + by], [22, 33 + by], [15.4, 30.4 + by], [12.6, 24 + by]]);
    ctx.fillStyle = F.hairHex; ctx.fill();
    const pts = [[15, 17 + by, 4], [13.6, 23 + by, 3.4], [18.4, 27 + by, 3.6], [25, 29.4 + by, 3.8], [32, 30.2 + by, 3.9], [39, 29.4 + by, 3.8], [45.6, 27 + by, 3.6], [50.4, 23 + by, 3.4], [49, 17 + by, 4], [22, 21 + by, 5], [32, 22 + by, 5.4], [42, 21 + by, 5]];
    if (!hatOn) pts.push([20, 8 + by, 6], [28, 4 + by, 6], [36, 4 + by, 6], [44, 8 + by, 6], [32, 12 + by, 7]);
    curlCluster(ctx, pts, t, [10, hatOn ? 10 + by : 0 + by, 44, 38]);
    // three unequal broken locks along the lower edge
    for (const [x, y, len, tilt] of [[22.5, 32.4, 3.4, -0.8], [31, 33.6, 4.6, 0.4], [41.5, 32.2, 2.6, 1]]) {
      taper(ctx, x - 1.6, y + by, x + tilt * 0.6, y + len * 0.6 + by, x + tilt, y + len + by, 2.2, F.hairHex);
    }
    // one cool half-tone across the whole mass (the turned plane away from the sun)
    ctx.save(); smooth(ctx, [[13, top + 4 + by], [32, top - 2 + by], [51, top + 4 + by], [52, 30 + by], [32, 38 + by], [12, 30 + by]]); ctx.clip();
    const g = ctx.createLinearGradient(14, 14 + by, 50, 34 + by);
    g.addColorStop(0, rgba('#9DB4D6', 0)); g.addColorStop(0.55, rgba('#9DB4D6', 0.05)); g.addColorStop(1, rgba('#7E96C0', 0.2));
    ctx.fillStyle = g; ctx.fillRect(10, top - 4 + by, 44, 44); ctx.restore();
    return;
  }
  if (st === 'balding') {
    part(ctx, [[11.2, 17 + by], [20, 20.6 + by], [32, 21.4 + by], [44, 20.6 + by], [52.8, 17 + by], [52.6, 26 + by], [46, 33.4 + by], [32, 36.4 + by], [18, 33.4 + by], [11.4, 26 + by]], t, { litAlpha: 0.05, rimW: 1.4 });
    ctx.strokeStyle = rgba(rgbToHex(t.shade), 0.5); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(22, 25 + by); ctx.quadraticCurveTo(32, 28 + by, 42, 25 + by); ctx.moveTo(24, 30 + by); ctx.quadraticCurveTo(32, 32.4 + by, 40, 30 + by); ctx.stroke();
    return;
  }
  const top = hatOn ? 12 : st === 'crest' ? -4 : st === 'top' ? -8 : 1;
  const bottom = st === 'long' ? 50 : st === 'bob' ? 38 : 34;
  const pts = [[32, top + by], [46, top + 3 + by], [52.6, 14 + by], [53, bottom - 8 + by], [48, bottom + by], [40, bottom - 2 + by], [32, bottom + 1 + by], [24, bottom - 2 + by], [16, bottom + by], [11, bottom - 8 + by], [11.4, 14 + by], [18, top + 3 + by]];
  part(ctx, pts, t);
  // nape locks
  ctx.strokeStyle = rgba(rgbToHex(t.shade), 0.6); ctx.lineWidth = 1.2; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(26, bottom - 6 + by); ctx.lineTo(25, bottom - 1 + by); ctx.moveTo(38, bottom - 6 + by); ctx.lineTo(39, bottom - 1 + by); ctx.stroke();
}

// ── headwear ────────────────────────────────────────────────────────────
const BRASS = TRIPLE('#F6DC8E', '#FFCE58', '#B76B2B');
function capFront(ctx, F, by) {
  const t = F.cap;
  // brim shade on the forehead (§2 occlusion 5 A), the cheeks stay clear
  ctx.fillStyle = occlusion(ctx, 14, 14.4 + by, 50, 14.4 + by, 5.5, 0.32);
  ctx.fillRect(13, 14.4 + by, 38, 6);
  // crown 42×15, seam off centre
  part(ctx, [[11, 15.4 + by, 1], [11.6, 8 + by], [18, 1.6 + by], [32, -0.6 + by], [46, 1.6 + by], [52.4, 8 + by], [53, 15.4 + by, 1]], t);
  ctx.strokeStyle = rgba(rgbToHex(t.shade), 0.8); ctx.lineWidth = 1.2; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(35, 0 + by); ctx.quadraticCurveTo(36.4, 7 + by, 36, 14.6 + by); ctx.stroke();
  ctx.fillStyle = rgba(rgbToHex(t.shade), 0.9); ellipsePath(ctx, 34.6, 0.4 + by, 1.6, 1); ctx.fill(); // button
  // bill: curves out 7 A, its underside in shade
  smooth(ctx, [[12, 14.4 + by], [32, 13.6 + by], [52, 14.4 + by], [54.6, 17 + by], [46, 20.6 + by], [32, 21.6 + by], [18, 20.6 + by], [9.4, 17 + by]]);
  ctx.fillStyle = linFill(ctx, 0, 13 + by, 0, 22 + by, { lit: t.lit, mid: t.mid, shade: t.shade }, 0.25, 0.55); ctx.fill();
  rim(ctx, 8, 13 + by, 48, 10, t.rim, 2, 0.3);
  // pin: brass luggage tag 7×6, slightly off centre
  if (F.pin) luggageTag(ctx, 39.5, 6.2 + by);
  else if (F.badge) { ctx.fillStyle = F.badge; ellipsePath(ctx, 32, 7 + by, 3, 2.6); ctx.fill(); }
}
function luggageTag(ctx, x, y) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(-0.16);
  smooth(ctx, [[-3.5, -2, 1], [1.8, -3, 1], [3.6, -1, 1], [3.6, 1, 1], [1.8, 3, 1], [-3.5, 2.6, 1]]);
  ctx.fillStyle = roundFill(ctx, -3.5, -3, 7, 6, BRASS); ctx.fill();
  ctx.lineWidth = 1; ctx.strokeStyle = mix('#B76B2B', INK, 0.3); ctx.stroke();
  ctx.fillStyle = mix('#B76B2B', INK, 0.4); ellipsePath(ctx, 1.8, 0, 0.8, 0.8); ctx.fill();
  ctx.restore();
}
function capSide(ctx, F, s, by) {
  const t = F.cap, X = (x) => 32 + s * x;
  ctx.fillStyle = occlusion(ctx, X(0), 14.6 + by, X(18), 14.6 + by, 5, 0.3);
  ctx.fillRect(Math.min(X(2), X(20)), 14.6 + by, 18, 5);
  part(ctx, [[X(-20.4), 16 + by, 1], [X(-19.6), 8 + by], [X(-10), 1 + by], [X(4), -0.6 + by], [X(16), 3 + by], [X(20), 10 + by], [X(20.6), 15.2 + by, 1]], t);
  // bill projecting 7 A forward
  smooth(ctx, [[X(13), 13.4 + by], [X(22), 13.6 + by], [X(27.6), 15.6 + by], [X(26.6), 17.4 + by], [X(19), 17 + by], [X(12), 16.6 + by]]);
  ctx.fillStyle = linFill(ctx, 0, 13 + by, 0, 18 + by, t, 0.3, 0.6); ctx.fill();
  rim(ctx, Math.min(X(12), X(28)), 13 + by, 16, 5, t.rim, 1.8, 0.4);
  ctx.strokeStyle = rgba(rgbToHex(t.shade), 0.75); ctx.lineWidth = 1.1;
  ctx.beginPath(); ctx.moveTo(X(2), 0 + by); ctx.quadraticCurveTo(X(8), 7 + by, X(10), 14 + by); ctx.stroke();
  if (F.pin) luggageTag(ctx, X(14), 7.4 + by);
}
function capBack(ctx, F, by) {
  const t = F.cap;
  part(ctx, [[11, 16 + by, 1], [11.6, 8 + by], [18, 1.6 + by], [32, -0.6 + by], [46, 1.6 + by], [52.4, 8 + by], [53, 16 + by, 1]], t);
  // the adjuster opening and strap
  ctx.fillStyle = mix(F.hairHex, OCC, 0.3);
  smooth(ctx, [[26, 16.2 + by, 1], [27, 11.6 + by], [32, 10 + by], [37, 11.6 + by], [38, 16.2 + by, 1]]); ctx.fill();
  ctx.fillStyle = t.shade; ctx.fillRect(26.5, 13.2 + by, 11, 2);
  ctx.strokeStyle = rgba(rgbToHex(t.shade), 0.7); ctx.lineWidth = 1.1; ctx.beginPath(); ctx.moveTo(31, 0 + by); ctx.lineTo(31.6, 10 + by); ctx.stroke();
}
function beanie(ctx, F, view, s, by) {
  const t = F.cap, X = (x) => 32 + s * x;
  const tall = F.slouch ? 5 : 0;
  if (view === 'side') {
    part(ctx, [[X(-21), 17 + by, 1], [X(-21), 6 + by], [X(-14 - tall), -3 - tall + by], [X(2), -4 + by], [X(16), 2 + by], [X(20.6), 14 + by], [X(20.6), 17 + by, 1]], t);
  } else {
    part(ctx, [[10.6, 17 + by, 1], [11, 6 + by], [20, -2 - tall + by], [34 + tall, -4.4 - tall + by], [46, -1 + by], [53, 6 + by], [53.4, 17 + by, 1]], t);
  }
  // knitted cuff in the accent colour
  const cuff = tones(F.capAlt || t.mid);
  const x0 = view === 'side' ? Math.min(X(-21.4), X(21)) : 10.2, w = view === 'side' ? 42.4 : 43.6;
  smooth(ctx, [[x0, 11.4 + by, 1], [x0 + w, 11.4 + by, 1], [x0 + w, 18.2 + by, 1], [x0, 18.2 + by, 1]]);
  ctx.fillStyle = linFill(ctx, x0, 0, x0 + w, 0, cuff, 0.2, 0.8); ctx.fill();
  ctx.strokeStyle = rgba(rgbToHex(cuff.shade), 0.55); ctx.lineWidth = 1;
  ctx.beginPath(); for (let x = x0 + 3; x < x0 + w - 1; x += 3.4) { ctx.moveTo(x, 12.4 + by); ctx.lineTo(x, 17.2 + by); } ctx.stroke();
  ctx.fillStyle = occlusion(ctx, 14, 18.2 + by, 50, 18.2 + by, 4, 0.26); ctx.fillRect(view === 'side' ? Math.min(X(-2), X(20)) : 13, 18.2 + by, view === 'side' ? 22 : 38, 4);
  if (F.pom) blob(ctx, view === 'side' ? X(-6) : 33, -5 + by, 5.4, 5, tones(F.capAlt || t.mid));
}
function bucketHat(ctx, F, view, s, by) {
  const t = F.cap, X = (x) => 32 + s * x;
  const dx = view === 'side' ? X(2) : 32;
  ctx.fillStyle = occlusion(ctx, 14, 15 + by, 50, 15 + by, 6, 0.34); ctx.fillRect(13, 15 + by, 38, 6);
  part(ctx, [[dx - 16, 13 + by, 1], [dx - 15, 3 + by], [dx - 8, -1.6 + by], [dx + 8, -1.6 + by], [dx + 15, 3 + by], [dx + 16, 13 + by, 1]], t);
  // the drooping brim
  smooth(ctx, [[dx - 23, 17.6 + by], [dx - 17, 11.4 + by], [dx, 10.6 + by], [dx + 17, 11.4 + by], [dx + 23, 17.6 + by], [dx + 12, 18.6 + by], [dx, 18.4 + by], [dx - 12, 18.6 + by]]);
  ctx.fillStyle = linFill(ctx, 0, 10 + by, 0, 19 + by, t, 0.35, 0.6); ctx.fill();
  rim(ctx, dx - 24, 10 + by, 48, 10, t.rim, 2, 0.3);
  ctx.strokeStyle = rgba(rgbToHex(t.shade), 0.7); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(dx - 15.4, 11 + by); ctx.quadraticCurveTo(dx, 12.6 + by, dx + 15.4, 11 + by); ctx.stroke();
}
function visorCap(ctx, F, view, s, by) { // Ace: a crimson sport visor over cropped hair
  const t = F.cap, X = (x) => 32 + s * x;
  if (view === 'up') {
    ctx.fillStyle = t.shade; ctx.fillRect(11, 11 + by, 42, 3.4);
    return;
  }
  if (view === 'side') {
    ctx.fillStyle = t.mid; ctx.fillRect(Math.min(X(-20), X(14)), 10.4 + by, 34, 3.6);
    smooth(ctx, [[X(10), 10 + by], [X(28), 12.6 + by], [X(28.6), 15.6 + by], [X(12), 15 + by]]);
    ctx.fillStyle = linFill(ctx, 0, 10 + by, 0, 16 + by, t, 0.3, 0.6); ctx.fill(); rim(ctx, Math.min(X(10), X(29)), 10 + by, 19, 6, t.rim, 1.8, 0.4);
    return;
  }
  ctx.fillStyle = occlusion(ctx, 14, 16 + by, 50, 16 + by, 5, 0.34); ctx.fillRect(13, 16 + by, 38, 5);
  ctx.fillStyle = t.mid; ctx.fillRect(11, 9.6 + by, 42, 4);
  smooth(ctx, [[11, 12.6 + by], [32, 11.6 + by], [53, 12.6 + by], [56, 16 + by], [32, 19.6 + by], [8, 16 + by]]);
  ctx.fillStyle = linFill(ctx, 0, 11 + by, 0, 20 + by, t, 0.3, 0.55); ctx.fill(); rim(ctx, 7, 11 + by, 50, 9, t.rim, 2, 0.3);
}
function goggles(ctx, F, view, s, by) { // surf goggles pushed up on the forehead
  const strap = F.gogglesStrap || '#0A2A30', lens = F.goggles;
  const X = (x) => 32 + s * x;
  ctx.lineCap = 'round';
  if (view === 'up') { ctx.strokeStyle = strap; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(11.4, 14 + by); ctx.quadraticCurveTo(32, 17.6 + by, 52.6, 14 + by); ctx.stroke(); return; }
  if (view === 'side') {
    ctx.strokeStyle = strap; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(X(-19.6), 15 + by); ctx.quadraticCurveTo(X(0), 12 + by, X(12), 11 + by); ctx.stroke();
    lensPair(ctx, [[X(14.6), 11.4 + by]], lens, strap);
    return;
  }
  ctx.strokeStyle = strap; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(11.6, 13 + by); ctx.quadraticCurveTo(32, 9 + by, 52.4, 13 + by); ctx.stroke();
  lensPair(ctx, [[25, 11 + by], [39, 11 + by]], lens, strap);
}
function lensPair(ctx, at, lens, frame) {
  for (const [x, y] of at) {
    ellipsePath(ctx, x, y, 5.4, 4); ctx.fillStyle = frame; ctx.fill();
    ellipsePath(ctx, x, y, 4, 2.8);
    const g = ctx.createLinearGradient(x, y - 3, x, y + 3);
    g.addColorStop(0, mix(lens, '#D7FAFA', 0.45)); g.addColorStop(0.45, lens); g.addColorStop(1, mix(lens, '#345776', 0.55));
    ctx.fillStyle = g; ctx.fill();
  }
}
function glassesFront(ctx, F, by) {
  const c = F.glasses; if (!c) return;
  const ey = 25 + by;
  ctx.lineWidth = 1.4; ctx.strokeStyle = c; ctx.lineCap = 'round';
  if (F.glassesStyle === 'browline') { // a narrow upper rim, clear lenses
    ctx.beginPath();
    for (const x of [24, 40]) { ctx.moveTo(x - 5, ey - 2.4); ctx.quadraticCurveTo(x, ey - 4, x + 5, ey - 2.4); }
    ctx.moveTo(29, ey - 2.8); ctx.lineTo(35, ey - 2.8); ctx.stroke();
    ctx.lineWidth = 0.7; ctx.strokeStyle = rgba(c, 0.45);
    ctx.beginPath(); for (const x of [24, 40]) { ctx.moveTo(x - 5, ey - 2.4); ctx.quadraticCurveTo(x - 5, ey + 4.2, x, ey + 4.2); ctx.quadraticCurveTo(x + 5, ey + 4.2, x + 5, ey - 2.4); } ctx.stroke();
    return;
  }
  ctx.beginPath(); for (const x of [24, 40]) { ctx.moveTo(x + 4.6, ey); ctx.ellipse(x, ey, 4.6, 4.2, 0, 0, Math.PI * 2); } ctx.moveTo(28.6, ey - 0.6); ctx.lineTo(35.4, ey - 0.6); ctx.stroke();
}
function glassesSide(ctx, F, s, by) {
  const c = F.glasses; if (!c) return;
  const X = (x) => 32 + s * x, ey = 25 + by;
  ctx.lineWidth = 1.4; ctx.strokeStyle = c; ctx.lineCap = 'round';
  ctx.beginPath();
  if (F.glassesStyle === 'browline') { ctx.moveTo(X(5.6), ey - 2.6); ctx.quadraticCurveTo(X(10.5), ey - 4.2, X(15.4), ey - 2.6); }
  else { ctx.moveTo(X(14.8), ey); ctx.ellipse(X(10.5), ey, 4.4, 4.2, 0, 0, Math.PI * 2); }
  ctx.moveTo(X(5.6), ey - 2); ctx.lineTo(X(-4), ey - 1.6); ctx.stroke();
}

// ── body ────────────────────────────────────────────────────────────────
function shoeFront(ctx, F, x, y, back = false, sc = 1) {
  const t = F.shoe;
  if (F.barefoot) { // bare feet: a rounded foot with toe line
    part(ctx, [[x - 5.4 * sc, y + 3.8], [x - 5.8 * sc, y - 0.6], [x - 3, y - 4.6], [x + 3, y - 4.6], [x + 5.8 * sc, y - 0.6], [x + 5.4 * sc, y + 3.8]], t, { rimW: 1.5 });
    if (!back) { ctx.strokeStyle = rgba(rgbToHex(t.shade), 0.6); ctx.lineWidth = 0.9; ctx.beginPath(); for (const d of [-2.4, 0, 2.4]) { ctx.moveTo(x + d * sc, y + 2); ctx.lineTo(x + d * sc, y + 3.6); } ctx.stroke(); }
    return;
  }
  const h = back ? 6 : 8;
  // upper: curved toe, 14×8, laces
  part(ctx, [[x - 7 * sc, y + h / 2 - 1.6], [x - 6.6 * sc, y - h / 2 + 1], [x - 3, y - h / 2 - 0.6], [x + 3, y - h / 2 - 0.6], [x + 6.6 * sc, y - h / 2 + 1], [x + 7 * sc, y + h / 2 - 1.6]], t);
  if (!back) { ctx.strokeStyle = rgba('#FFF6E8', 0.7); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x - 2, y - 2.4); ctx.lineTo(x + 2, y - 2.4); ctx.moveTo(x - 1.8, y - 0.6); ctx.lineTo(x + 1.8, y - 0.6); ctx.stroke(); }
  // 2 A sole, pale rubber
  smooth(ctx, [[x - 7.2 * sc, y + h / 2 - 2.2, 1], [x + 7.2 * sc, y + h / 2 - 2.2, 1], [x + 6.6 * sc, y + h / 2], [x - 6.6 * sc, y + h / 2]]);
  ctx.fillStyle = back ? '#BDB2A2' : '#EFE6D6'; ctx.fill();
}
function shoeSide(ctx, F, x, y, s, roll = 0) {
  // (x, y) = the sole point under the ankle; roll > 0 lifts the heel about the
  // toe (push-off), roll < 0 lifts the toe about the heel (reach). The upper
  // rises to y − 6.6 at the heel so the cuff can overlap it (D1).
  const t = F.shoe, X = (dx) => s * dx;
  ctx.save(); ctx.translate(x, y);
  if (roll) { const px = roll > 0 ? X(8) : X(-6); ctx.translate(px, 0); ctx.rotate(-s * roll); ctx.translate(-px, 0); }
  if (F.barefoot) {
    // heel, arch and a toe line; the instep rises to meet the ankle
    part(ctx, [[X(-5), 0.2], [X(-5.4), -3.4], [X(-2.4), -6.2], [X(2), -5], [X(6.4), -2.2], [X(8.4), -0.6], [X(7.6), 0.6], [X(-3.6), 0.8]], t, { rimW: 1.5 });
    ctx.strokeStyle = rgba(rgbToHex(t.shade), 0.7); ctx.lineWidth = 0.9;
    ctx.beginPath(); ctx.moveTo(X(5.6), -1.6); ctx.lineTo(X(6), 0.2); ctx.moveTo(X(7.2), -1); ctx.lineTo(X(7.4), 0.3); ctx.stroke();
    ctx.restore(); return;
  }
  part(ctx, [[X(-6.6), -1.4], [X(-6.2), -6.8], [X(-1), -7.2], [X(1.6), -6], [X(6), -3.6], [X(8.6), -1.4], [X(8), 0], [X(-6), 0]], t);
  ctx.strokeStyle = rgba('#FFF6E8', 0.55); ctx.lineWidth = 0.9;
  ctx.beginPath(); ctx.moveTo(X(1.4), -5.2); ctx.lineTo(X(3), -3.6); ctx.moveTo(X(3.2), -4.4); ctx.lineTo(X(4.6), -3); ctx.stroke();
  ctx.fillStyle = roll > 0 ? '#CFC4B2' : '#EFE6D6';
  smooth(ctx, [[X(-7), -1.8, 1], [X(8.8), -1.8, 1], [X(8.4), 0.2], [X(-6.6), 0.2]]); ctx.fill();
  ctx.fillStyle = rgba('#5A4A40', 0.35); ctx.fillRect(Math.min(X(-6.6), X(8.4)), -0.2, 15, 0.6);
  ctx.restore();
}
/** Bare ankle: a short skin tube from the leg's cuff into the instep (D1). */
function ankle(ctx, F, x0, y0, x1, y1) {
  leg(ctx, F.skin, x0, y0, x1, y1, 6.4, 6);
}
/** The walking boot on his right leg: slate shell, two pale straps, thick rocker sole. */
function bootFront(ctx, F, x, y, back = false) {
  const t = F.bootT;
  part(ctx, [[x - 7.4, y + 2.6], [x - 7, y - 16], [x - 4, y - 19], [x + 4, y - 19], [x + 7, y - 16], [x + 7.6, y + 2.6]], t);
  ctx.fillStyle = rgba('#E6EEF4', 0.9);
  for (const yy of [y - 13, y - 5.4]) { smooth(ctx, [[x - 7.2, yy, 1], [x + 7.4, yy - 0.6, 1], [x + 7.4, yy + 2.2, 1], [x - 7.2, yy + 2.8, 1]]); ctx.fill(); }
  smooth(ctx, [[x - 8, y + 1.4, 1], [x + 8.2, y + 1.4, 1], [x + 7.4, y + 4.6], [x, y + 5.2], [x - 7.4, y + 4.6]]);
  ctx.fillStyle = F.bootSole; ctx.fill();
  void back;
}
function bootSide(ctx, F, x, y, s) {
  const t = F.bootT, X = (dx) => x + s * dx;
  part(ctx, [[X(-6), y + 1], [X(-6), y - 18], [X(3), y - 19], [X(4), y - 9], [X(9.4), y - 4], [X(9.6), y + 1]], t);
  ctx.fillStyle = rgba('#E6EEF4', 0.9);
  for (const yy of [y - 14, y - 6]) { ctx.fillRect(Math.min(X(-6), X(5)), yy, 11, 2.4); }
  smooth(ctx, [[X(-7), y + 0.4], [X(10.4), y + 0.4], [X(9), y + 4.4], [X(1.6), y + 5.4], [X(-6), y + 4]]);
  ctx.fillStyle = F.bootSole; ctx.fill();
}

function leg(ctx, t, x0, y0, x1, y1, w0, w1, bend = 0) {
  // a tapered tube from hip (x0, y0) to ankle (x1, y1); bend pushes the knee
  // sideways in A (forward in a profile view), so a swinging leg reads bent
  const pts = [[x0 - w0 / 2, y0, 1], [x0 + w0 / 2, y0, 1], [(x0 + x1) / 2 + (w0 + w1) / 4 + 0.4 + bend, (y0 + y1) / 2 + 2], [x1 + w1 / 2, y1, 1], [x1 - w1 / 2, y1, 1], [(x0 + x1) / 2 - (w0 + w1) / 4 - 0.2 + bend, (y0 + y1) / 2 + 2]];
  const [bx, by, bw, bh] = bbox(pts);
  smooth(ctx, pts);
  ctx.fillStyle = linFill(ctx, bx, by, bx + bw, by + bh * 0.15, t, 0.25, 0.62); ctx.fill();
  rim(ctx, bx - 1, by, bw + 2, bh, t.rim, 1.8, 0.15);
}
function arm(ctx, F, t, sx, sy, hx, hy, w = 9, hand = true, cuff = null, palm = 'in') {
  // sleeve from shoulder (sx, sy) to wrist (hx, hy), then a hand 8×9 with a thumb
  const ang = Math.atan2(hy - sy, hx - sx), nx = -Math.sin(ang), ny = Math.cos(ang);
  const w0 = w / 2 + 0.6, w1 = w / 2 - 0.4;
  const pts = [[sx + nx * w0, sy + ny * w0 - 1.6], [sx - nx * w0, sy - ny * w0 - 1.6], [hx - nx * w1, hy - ny * w1, 1], [hx + nx * w1, hy + ny * w1, 1]];
  const [bx, by, bw, bh] = bbox(pts);
  smooth(ctx, pts);
  ctx.fillStyle = linFill(ctx, bx, by, bx + bw, by + bh * 0.2, t, 0.22, 0.6); ctx.fill();
  rim(ctx, bx - 1, by - 1, bw + 2, bh + 2, t.rim, 1.8, 0.2);
  if (cuff) { ctx.fillStyle = occlusion(ctx, hx - 4, hy, hx + 4, hy, 3, 0.28); ctx.fillRect(hx - 4.4, hy, 8.8, 3); }
  if (!hand) return;
  // hand 8×9: palm and grouped fingers as one mitten along the forearm, the
  // fingertips curling in, a separate thumb towards the body or forward
  const k = F.skin;
  const ux = Math.cos(ang), uy = Math.sin(ang);
  // the thumb: towards the body's centre line (front/back views, palm 'in') or
  // towards the facing direction (palm = ±1 in side views)
  const want = typeof palm === 'number' ? palm : Math.sign(32 - hx) || 1;
  const side = nx * want >= 0 ? 1 : -1;
  const P2 = (a, b) => [hx + ux * a + nx * b, hy + uy * a + ny * b];
  part(ctx, [P2(-0.6, -3.2), P2(3.4, -3.8), P2(7.4, -3.1), P2(9.2, -0.6), P2(8.4, 2.6), P2(5, 3.5), P2(0.6, 3.1)], k, { rimW: 1.3, focus: [0.3, 0.25] });
  ctx.strokeStyle = rgba(rgbToHex(k.shade), 0.5); ctx.lineWidth = 0.8;
  ctx.beginPath(); const q0 = P2(6.2, -2.4), q1 = P2(7.2, 1.6); ctx.moveTo(q0[0], q0[1]); ctx.quadraticCurveTo(...P2(8, -0.4), q1[0], q1[1]); ctx.stroke();
  const tc = P2(3.6, side * 3.2);
  blob(ctx, tc[0], tc[1], 1.7, 2.6, k, { rimW: 1, rot: ang - Math.PI / 2 + side * 0.35 });
}

function torsoPts(view, sh, s, lean) {
  // jacket tapering from shoulders x 14–50 at y 37 to x 18–46 at y 59 (front)
  const hw = sh / 2;
  if (view === 'side') {
    const X = (x) => 32 + s * x;
    return [[X(-10.6 + lean * 0.2), 38.6], [X(-6), 36.2], [X(6), 36.2], [X(11 + lean * 0.4), 39], [X(11.4 + lean * 0.3), 48], [X(10), 59, 1], [X(-10), 59, 1], [X(-11.4), 48]];
  }
  return [[32 - hw + 1, 39.4], [32 - hw + 6, 36.4], [32 + hw - 6, 36.4], [32 + hw - 1, 39.4], [32 + hw - 3.6, 50], [46, 59, 1], [18, 59, 1], [32 - hw + 3.6, 50]];
}

/** The garment over the torso, front view. */
function coatFront(ctx, F, by, sw) {
  const hw = F.shoulders / 2;
  const tp = torsoPts('front', F.shoulders, 1, 0).map(([x, y, k]) => [x + sw, y + by, k]);
  const coat = F.coat;
  // base: the shirt (it shows at the neck and through open fronts)
  part(ctx, tp, F.shirt);
  if (coat === 'tee') return;
  const V = F.vest;
  if (coat === 'vest' || coat === 'cardigan' || coat === 'coat' || coat === 'varsity' || coat === 'jacket' || coat === 'shell') {
    // two panels leaving an opening down the front
    const open = coat === 'vest' ? 4.6 : coat === 'coat' ? 3.6 : coat === 'cardigan' ? 3.2 : coat === 'shell' ? 0.8 : 2.2;
    const long = coat === 'coat' ? 7 : coat === 'shell' ? 2 : 0;
    const L = [[32 - hw + 1, 39.4], [32 - hw + 6, 36.4], [32 - open, 37], [32 - open + 1.2, 52 + long * 0.4], [32 - 0.6, 59 + long, 1], [18 - long * 0.4, 59 + long, 1], [32 - hw + 3.6, 50]].map(([x, y, k]) => [x + sw, y + by, k]);
    const R = [[32 + hw - 1, 39.4], [32 + hw - 6, 36.4], [32 + open, 37], [32 + open - 1.2, 52 + long * 0.4], [32 + 0.6, 59 + long, 1], [46 + long * 0.4, 59 + long, 1], [32 + hw - 3.6, 50]].map(([x, y, k]) => [x + sw, y + by, k]);
    // light falls on the whole garment, not on each panel: one gradient for both
    const [bx, byy, bw, bh] = bbox([...L, ...R]);
    const g = roundFill(ctx, bx, byy, bw, bh, V);
    for (const pts of [L, R]) { smooth(ctx, pts); ctx.fillStyle = g; ctx.fill(); rim(ctx, bx - 1, byy - 1, bw + 2, bh + 2, V.rim, 1.8, 0.16); }
    // two inward folds from each loaded seam
    ctx.strokeStyle = rgba(rgbToHex(V.shade), 0.55); ctx.lineWidth = 1.2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(20 + sw, 47 + by); ctx.quadraticCurveTo(22.5 + sw, 49 + by, 23 + sw, 53 + by); ctx.moveTo(44 + sw, 47 + by); ctx.quadraticCurveTo(41.5 + sw, 49 + by, 41 + sw, 53 + by); ctx.stroke();
    if (coat === 'varsity') { // charcoal sleeves set later; ribbed hem in the dark
      ctx.fillStyle = mix(V.mid, '#1E1E26', 0.6); ctx.fillRect(18 + sw, 56.4 + by, 28, 2.6);
      ctx.fillStyle = '#F4F0E8'; ctx.font = '700 7px sans-serif';
      smooth(ctx, [[21 + sw, 42 + by, 1], [26 + sw, 42 + by, 1], [26 + sw, 47 + by, 1], [21 + sw, 47 + by, 1]]); ctx.fill(); // a letter patch
      ctx.fillStyle = V.mid; ctx.fillRect(22.6 + sw, 43.2 + by, 1.6, 2.8); ctx.fillRect(22.6 + sw, 43.2 + by, 2.4, 1.2);
    }
    if (coat === 'shell') { // rain shell: zip, hood rolled at the neck
      ctx.strokeStyle = rgba(rgbToHex(V.rim), 0.7); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(32 + sw, 38 + by); ctx.lineTo(32 + sw, 61 + by); ctx.stroke();
      part(ctx, [[22 + sw, 37 + by], [32 + sw, 34.4 + by], [42 + sw, 37 + by], [40 + sw, 40 + by], [32 + sw, 39 + by], [24 + sw, 40 + by]], V, { rimW: 1.4 });
    }
    if (coat === 'coat') { // lapels
      ctx.fillStyle = V.shade;
      for (const d of [-1, 1]) { ctx.beginPath(); ctx.moveTo(32 + d * 3.6 + sw, 37 + by); ctx.lineTo(32 + d * 7.6 + sw, 38.4 + by); ctx.lineTo(32 + d * 4.4 + sw, 46 + by); ctx.closePath(); ctx.fill(); }
    }
  }
  if (coat === 'wetsuit') {
    // a fitted wetsuit over the shirt colour as a chest panel
    part(ctx, tp, V, { litAlpha: 0.2 });
    smooth(ctx, [[22 + sw, 41 + by], [42 + sw, 41 + by], [43 + sw, 46 + by], [21 + sw, 46 + by]]);
    ctx.fillStyle = rgba(rgbToHex(F.shirt.mid), 0.85); ctx.fill();
    ctx.strokeStyle = rgba(rgbToHex(V.lit), 0.5); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(32 + sw, 37 + by); ctx.lineTo(32 + sw, 41 + by); ctx.stroke();
  }
  if (F.stripes && (coat === 'vest' || coat === 'jacket')) {
    ctx.fillStyle = rgba(F.stripes, 0.9);
    ctx.fillRect(19 + sw, 49 + by, 9, 2); ctx.fillRect(36 + sw, 49 + by, 9, 2);
  }
  if (F.apron) { part(ctx, [[23 + sw, 44 + by], [41 + sw, 44 + by], [43 + sw, 62 + by], [21 + sw, 62 + by]], tones(F.apron), { linY: true }); }
}
function beltFront(ctx, F, by, sw) {
  if (F.coat === 'coat' || F.coat === 'shell') return;
  ctx.fillStyle = mix(F.belt, '#1A1420', 0.15); ctx.fillRect(18.6 + sw, 55.6 + by, 26.8, 2.6);
}

// ── props ───────────────────────────────────────────────────────────────
function cameraAt(ctx, x, y, s = 1) {
  // dark 11×8 body, brass corner, a lens ring (never a floating badge)
  const body = TRIPLE('#4A4E58', '#2C2F38', '#17181F');
  smooth(ctx, [[x - 5.5, y - 4, 1], [x + 5.5, y - 4, 1], [x + 5.5, y + 4, 1], [x - 5.5, y + 4, 1]]);
  ctx.fillStyle = roundFill(ctx, x - 5.5, y - 4, 11, 8, body); ctx.fill();
  ctx.strokeStyle = '#10111A'; ctx.lineWidth = 1; ctx.stroke();
  // brass corner (upper left in front, leading corner on the side)
  ctx.fillStyle = BRASS.mid; ctx.beginPath(); ctx.moveTo(x - 5.5 * s, y - 4); ctx.lineTo(x - 1.5 * s, y - 4); ctx.lineTo(x - 5.5 * s, y); ctx.closePath(); ctx.fill();
  ctx.fillStyle = BRASS.shade; ctx.fillRect(Math.min(x - 5.5 * s, x - 4.5 * s), y - 0.4, 1, 0.8);
  // lens
  ellipsePath(ctx, x + 1 * s, y + 0.6, 3.1, 3.1); ctx.fillStyle = '#1B1C24'; ctx.fill();
  ellipsePath(ctx, x + 1 * s, y + 0.6, 2, 2); ctx.fillStyle = roundFill(ctx, x - 1, y - 1.4, 4, 4, TRIPLE('#70B5C9', '#345776', '#1C2C44')); ctx.fill();
}
function strapFront(ctx, x0, y0, x1, y1) {
  ctx.strokeStyle = '#2A2228'; ctx.lineWidth = 2; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo((x0 + x1) / 2 - 1, (y0 + y1) / 2 + 2, x1, y1); ctx.stroke();
}
function packStrapsFront(ctx, F, by, sw) {
  const c = mix(F.pack, INK, 0.25);
  ctx.strokeStyle = c; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(23 + sw, 37 + by); ctx.quadraticCurveTo(22 + sw, 45 + by, 21 + sw, 51 + by); ctx.moveTo(41 + sw, 37 + by); ctx.quadraticCurveTo(42 + sw, 45 + by, 43 + sw, 51 + by); ctx.stroke();
}
function stethoscope(ctx, F, by, sw) {
  ctx.strokeStyle = F.stethoscope || '#3A3E4C'; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(25 + sw, 37 + by); ctx.quadraticCurveTo(25 + sw, 47 + by, 31 + sw, 49 + by); ctx.moveTo(39 + sw, 37 + by); ctx.quadraticCurveTo(39 + sw, 45 + by, 35.6 + sw, 47.4 + by); ctx.stroke();
  blob(ctx, 34 + sw, 49.2 + by, 2.2, 2.2, TRIPLE('#F0FAF5', '#82A5B0', '#344F68'), { rimW: 1 });
}
function slipPocket(ctx, F, by, sw) {
  // the bent coat pocket and a yellow slip (Atlas)
  const V = F.vest;
  ctx.fillStyle = '#F2C94C';
  ctx.save(); ctx.translate(40 + sw, 47.6 + by); ctx.rotate(0.22); ctx.fillRect(-2, -4.2, 5.4, 5.6); ctx.fillStyle = '#C9982E'; ctx.fillRect(-2, -0.6, 5.4, 1); ctx.restore();
  smooth(ctx, [[36 + sw, 48 + by, 1], [44 + sw, 47 + by, 1], [44.6 + sw, 54 + by], [37 + sw, 54.6 + by]]);
  ctx.fillStyle = V.mid; ctx.fill();
  ctx.strokeStyle = rgba(rgbToHex(V.rim), 0.7); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(36 + sw, 48 + by); ctx.lineTo(40.6 + sw, 48.6 + by); ctx.lineTo(44 + sw, 47 + by); ctx.stroke();
}
function scarfFront(ctx, F, by, sw) {
  if (!F.scarf) return;
  const t = tones(F.scarf);
  part(ctx, [[22 + sw, 37 + by], [32 + sw, 39.6 + by], [42 + sw, 37 + by], [41 + sw, 41.6 + by], [32 + sw, 43.4 + by], [23 + sw, 41.6 + by]], t, { rimW: 1.6 });
  part(ctx, [[34 + sw, 41 + by], [38.6 + sw, 41 + by], [38 + sw, 52 + by, 1], [34.2 + sw, 52 + by, 1]], t, { rimW: 1.4, lin: true });
}

// ── the figure ──────────────────────────────────────────────────────────
/**
 * Draw one cell. a = { dir, frame, look }; key selects the profile.
 * Order (front): far shoe → legs → shoes → torso → arms → neck → head → hair → hat.
 */
export function paintFigure(ctx, a, key) {
  const F = a.figure || identity(key, a.look);
  const dir = a.dir || 'down';
  const p = beat(a.frame | 0, F.boot);
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.save();
  // height: scale about the feet; the head grows less than the body so faces stay readable
  const k = F.height / 78;
  ctx.translate(32, 80); ctx.scale(1 + (k - 1) * 0.5, k); ctx.translate(-32, -80);
  if (dir === 'left' || dir === 'right') drawSide(ctx, F, p, dir === 'right' ? 1 : -1);
  else drawFrontBack(ctx, F, p, dir === 'up');
  ctx.restore();
}

function drawFrontBack(ctx, F, p, back) {
  const by = p.lift;                                // crown up 2 on a pass
  // hair that falls behind the shoulders sits behind the whole body
  if (!back && (F.hair === 'long' || F.hair === 'bob')) hairBack(ctx, F, 'front', 1, by);
  // his right foot is viewer-left from the front, viewer-right from the back
  const rx = back ? 41 : 23, lx = back ? 23 : 41;
  const lean = p.rest ? 0.5 : 0;                    // weight 55% on one foot
  // feet: forward foot a little lower, back foot higher with the heel lifted;
  // sole bottoms stay on y 79–80 at rest so the renderer's contact sits under them
  const fy = (foot) => 75 + (p.lead === foot ? 1.0 : p.lead === -foot ? -2.4 : 0) + (p.swing === foot ? -3 : 0);
  const rY = fy(-1), lY = fy(1);
  const rBack = p.lead === 1 || p.swing === -1, lBack = p.lead === -1 || p.swing === 1;
  const sw = (p.lead || -p.swing) * 0.6 * (back ? -1 : 1) + lean; // shoulder twist 3° ≈ 0.6 A shift
  // legs to the shoes (12 wide from y 54). D1: the foot is drawn first and the
  // trouser cuff overlaps its top by 2–3 A, from the same joint.
  const legT = F.pants;
  const feet = [[rx, rY, -1, rBack], [lx, lY, 1, lBack]].sort((A, B) => A[1] - B[1]); // far (higher) first
  for (const [x, y, foot, isBack] of feet) {
    const fx = x + (p.swing === foot ? (x < 32 ? 2 : -2) : 0);
    const bootHere = F.boot && foot === -1;
    const hx = x + (x < 32 ? 1.2 : -1.2) + sw * 0.3;
    if (bootHere) { leg(ctx, legT, hx, 54 + by, fx, y - 8, 12.4, 12.6); bootFront(ctx, F, fx, y - 1, back); continue; }
    shoeFront(ctx, F, fx, y + (back ? -0.6 : 0), isBack || back, isBack ? 0.94 : 1);
    if (F.barefoot) { ankle(ctx, F, fx, y - 8, fx, y - 1.6); leg(ctx, legT, hx, 54 + by, fx, y - 5, 12.4, 10); }
    else leg(ctx, legT, hx, 54 + by, fx, y - 1.8, 12.4, 10.6);
  }
  // hips / seat
  part(ctx, [[18.6 + sw, 54 + by], [45.4 + sw, 54 + by], [46 + sw, 61 + by], [32 + sw, 62.4 + by], [18 + sw, 61 + by]], legT, { lin: true, litAlpha: 0.1 });
  if (F.coat !== 'coat') {
    ctx.strokeStyle = rgba(rgbToHex(legT.shade), 0.6); ctx.lineWidth = 1.1; ctx.beginPath(); ctx.moveTo(32 + sw, 58 + by); ctx.lineTo(32 + sw, 63 + by); ctx.stroke();
  }
  // arms swing opposite the legs (5 A)
  const hw = F.shoulders / 2;
  const swingR = (p.lead === 1 ? 4 : p.lead === -1 ? -3.4 : p.swing === -1 ? 1.6 : p.swing === 1 ? -1.4 : 0); // his right arm forward when his left foot leads
  const swingL = -swingR;
  const armR = back ? [32 + hw - 0.4, 40] : [32 - hw + 0.4, 40], armL = back ? [32 - hw + 0.4, 40] : [32 + hw - 0.4, 40];
  const sleeveT = F.coat === 'varsity' ? tones('#2A2A34') : F.coat === 'wetsuit' || F.coat === 'tee' ? (F.coat === 'tee' ? F.shirt : F.vest) : F.coat === 'vest' ? F.shirt : F.vest;
  const shortSleeve = F.coat === 'vest' || F.coat === 'tee';
  const handsIn = F.hands === 'pockets';
  if (back) { // the pack and the garment's back
    coatBack(ctx, F, by, sw);
  } else {
    coatFront(ctx, F, by, sw);
    beltFront(ctx, F, by, sw);
  }
  const drawArm = (sx, sy, swing, isRight) => {
    const out = sx < 32 ? -1 : 1;
    const hx = sx + out * 2.4 - out * Math.max(0, swing) * 0.4, hy = 53 + by + swing;
    if (handsIn) { arm(ctx, F, sleeveT, sx + sw, sy + by, sx + sw - out * 3, 51 + by, 9, false); return; }
    if (shortSleeve) {
      arm(ctx, F, F.skin, sx + sw, sy + by + 2, hx + sw, hy, 7.4, true, null, 'in');
      // the sleeve over the upper arm
      const ex = sx + sw + out * 1.4 + (hx - sx) * 0.15, ey = sy + by + 7.2;
      part(ctx, [[sx + sw - out * 3.6, sy + by - 2.6], [sx + sw + out * 3.4, sy + by - 1.4], [ex + out * 3.8, ey], [ex - out * 3.6, ey + 0.8]], sleeveT, { lin: true, rimW: 1.4 });
      ctx.strokeStyle = rgba(rgbToHex(sleeveT.shade), 0.7); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(ex - out * 3.4, ey + 0.4); ctx.lineTo(ex + out * 3.6, ey - 0.2); ctx.stroke();
    } else arm(ctx, F, sleeveT, sx + sw, sy + by, hx + sw, hy, 9, true, true, 'in');
    void isRight;
  };
  // back arm first (the one swung back sits a hair behind)
  drawArm(armR[0], armR[1], swingR, true);
  drawArm(armL[0], armL[1], swingL, false);
  if (!back) {
    if (F.scarf) scarfFront(ctx, F, by, sw);
    if (F.prop === 'pack') packStrapsFront(ctx, F, by, sw);
    if (F.prop === 'stethoscope') stethoscope(ctx, F, by, sw);
    if (F.prop === 'slip') slipPocket(ctx, F, by, sw);
    if (F.prop === 'camera') { // strap rises to his left shoulder (viewer right); camera at his right hip
      strapFront(ctx, 22.4 + sw, 49 + by, 42 + sw, 37.2 + by);
      cameraAt(ctx, 23.6 + sw, 51.6 + by, 1);
    }
  } else if (F.prop === 'camera') {
    ctx.strokeStyle = '#2A2228'; ctx.lineWidth = 2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(22 + sw, 37.4 + by); ctx.quadraticCurveTo(30 + sw, 46 + by, 41.5 + sw, 50.6 + by); ctx.stroke();
  }
  // neck
  const neckX = 32 + sw * 0.6;
  part(ctx, [[neckX - 5, 33 + by], [neckX + 5, 33 + by], [neckX + 5.4, 39.4 + by], [neckX, 40.6 + by], [neckX - 5.4, 39.4 + by]], F.skin, { rim: false, lin: true });
  ctx.fillStyle = occlusion(ctx, neckX - 5, 35 + by, neckX + 5, 35 + by, 5, 0.34, 0, 1); ctx.fillRect(neckX - 5.4, 35 + by, 10.8, 5.4);
  // head
  ctx.save(); ctx.translate(sw * 0.6, 0);
  const hatOn = F.hat !== 'none' && F.hat !== 'long' && !F.visor;
  if (back || (F.hair !== 'long' && F.hair !== 'bob')) hairBack(ctx, F, back ? 'back' : 'front', 1, by);
  // ears centred at y 26
  for (const ex of [12.4, 51.6]) blob(ctx, ex, 26 + by, 3.4, 4.6, F.skin, { rimW: 1.4 });
  if (back) {
    const hp = HEAD_FRONT.map(([x, y]) => [x, y + by]);
    part(ctx, hp, F.skin);
    hairFront(ctx, F, 'back', 1, by, hatOn);
    hat(ctx, F, 'up', 1, by);
    if (F.goggles) goggles(ctx, F, 'up', 1, by);
  } else {
    const hp = HEAD_FRONT.map(([x, y]) => [x, y + by]);
    part(ctx, hp, F.skin, { focus: [0.32, 0.26] });
    // under-chin occlusion
    ctx.fillStyle = occlusion(ctx, 24, 38 + by, 40, 38 + by, 3, 0.18, 0, 1);
    hairFront(ctx, F, 'front', 1, by, hatOn);
    faceFront(ctx, F, by, p.blink);
    glassesFront(ctx, F, by);
    hat(ctx, F, 'down', 1, by);
    if (F.goggles) goggles(ctx, F, 'down', 1, by);
    if (F.headset) headset(ctx, F, 'down', 1, by);
  }
  ctx.restore();
}
function headset(ctx, F, view, s, by) {
  ctx.strokeStyle = F.headset; ctx.lineWidth = 1.8; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(11, 26 + by); ctx.quadraticCurveTo(14, 33 + by, 24, 34 + by); ctx.stroke();
  blob(ctx, 11.6, 25.6 + by, 3, 3.6, tones(F.headset), { rimW: 1 });
  void view; void s;
}
function hat(ctx, F, view, s, by) {
  if (F.visor) { visorCap(ctx, F, view === 'down' ? 'front' : view === 'up' ? 'up' : 'side', s, by); return; }
  switch (F.hat) {
    case 'cap': if (view === 'down') capFront(ctx, F, by); else if (view === 'up') capBack(ctx, F, by); else capSide(ctx, F, s, by); return;
    case 'beanie': case 'helmet': beanie(ctx, F, view === 'down' || view === 'up' ? 'front' : 'side', s, by); return;
    case 'bucket': case 'souwester': bucketHat(ctx, F, view === 'down' || view === 'up' ? 'front' : 'side', s, by); return;
    default: return;
  }
}
function coatBack(ctx, F, by, sw) {
  const tp = torsoPts('front', F.shoulders, 1, 0).map(([x, y, k]) => [x + sw, y + by, k]);
  const long = F.coat === 'coat' ? 7 : F.coat === 'shell' ? 2 : 0;
  const t = F.coat === 'tee' ? F.shirt : F.vest;
  if (long) tp[5][1] += long, tp[6][1] += long;
  part(ctx, tp, t);
  ctx.strokeStyle = rgba(rgbToHex(t.shade), 0.55); ctx.lineWidth = 1.2; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(26 + sw, 42 + by); ctx.quadraticCurveTo(28 + sw, 48 + by, 27 + sw, 54 + by); ctx.moveTo(38 + sw, 42 + by); ctx.quadraticCurveTo(36 + sw, 48 + by, 37 + sw, 54 + by); ctx.stroke();
  if (F.coat === 'vest') { ctx.fillStyle = F.shirt.mid; ctx.fillRect(18 + sw, 36.6 + by, 0, 0); }
  if (F.prop === 'pack') part(ctx, [[21 + sw, 39 + by], [43 + sw, 39 + by], [44 + sw, 58 + by], [32 + sw, 60 + by], [20 + sw, 58 + by]], tones(F.pack), { focus: [0.3, 0.2] });
  if (F.scarf) part(ctx, [[22 + sw, 36.4 + by], [42 + sw, 36.4 + by], [41 + sw, 41 + by], [23 + sw, 41 + by]], tones(F.scarf), { rimW: 1.4 });
}

function drawSide(ctx, F, p, s) {
  const by = p.lift, X = (x) => 32 + s * x;
  // facing s. Near side = his right when facing right (s = 1), his left when facing left.
  const nearFoot = s > 0 ? -1 : 1, farFoot = -nearFoot;
  const reach = p.reach || 5;
  const footX = (foot) => (p.lead === foot ? reach : p.lead === -foot ? -reach : p.swing === foot ? 2.2 : p.rest ? (foot === nearFoot ? -1.5 : 1.5) : -1);
  const footLift = (foot) => (p.swing === foot ? 3.6 : 0);
  const legT = F.pants, farLegT = { ...legT, lit: legT.mid, mid: mix(legT.mid, SHADE_TO, 0.18), shade: legT.shade };
  const torsoLean = F.lean === 'shoulder' ? 1.4 : F.stoop ? 1 : 0;
  // arm swing: the near arm opposite the near leg
  const nearArm = -footX(nearFoot) * 1.0, farArm = -nearArm;
  const sleeveT = F.coat === 'varsity' ? tones('#2A2A34') : F.coat === 'tee' ? F.shirt : F.coat === 'vest' ? F.shirt : F.vest;
  const shortSleeve = F.coat === 'vest' || F.coat === 'tee';
  const handsIn = F.hands === 'pockets';
  const sideArm = (dx, swing, t, far) => {
    const sx = X(dx), sy = 40 + by;
    const hx = X(dx + swing * 1.1), hy = 53 + by - Math.abs(swing) * 0.2;
    if (handsIn) { arm(ctx, F, t, sx, sy, X(dx + 1.6), 51 + by, 8.6, false); return; }
    if (shortSleeve && !far) {
      arm(ctx, F, F.skin, sx, sy + 2, hx, hy, 7, true, null, s);
      const ex = X(dx + swing * 0.35);
      part(ctx, [[sx - 3.8, sy - 2.8], [sx + 3.8, sy - 2.8], [ex + 3.6, sy + 6.6], [ex - 3.6, sy + 7]], t, { lin: true, rimW: 1.4 });
      ctx.strokeStyle = rgba(rgbToHex(t.shade), 0.7); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(ex - 3.4, sy + 6.8); ctx.lineTo(ex + 3.4, sy + 6.5); ctx.stroke();
    } else arm(ctx, F, far ? { ...t, lit: t.mid, mid: t.shade } : t, sx, sy, hx, hy, 8.6, true, !far, s);
  };
  // 1) far arm (behind the body)
  sideArm(-1, farArm, sleeveT, true);
  // 2) legs: far leg, then near leg. D1: one ankle joint per foot; the foot is
  // drawn from it first, then the cuff overlaps the foot by 2–3 A. At rest the
  // ankle sits at y 76.5, the heel rises to ≈73.4 and the sole ends at y 79.9;
  // near and far feet stand 3 A apart. On a pass the supporting sole stays planted.
  for (const foot of [farFoot, nearFoot]) {
    const lift = footLift(foot);
    const jx = X(footX(foot)), jy = 76.5 - lift;
    const roll = p.lead === foot ? -0.12 : p.lead === -foot ? 0.3 : 0;   // reach: toe up · push-off: heel up
    const bootHere = F.boot && foot === -1;
    const hipX = X(foot === farFoot ? 1.4 : -1.4);
    const T = foot === farFoot ? farLegT : legT;
    if (bootHere) { leg(ctx, T, hipX, 54 + by, jx, jy - 4, 12, 12); bootSide(ctx, F, jx, jy - 2, s); continue; }
    const sy = 79.9 - lift - (roll > 0 ? 1.2 : 0);
    shoeSide(ctx, F, jx - s * 0.4, sy, s, roll);
    const bend = s * (p.swing === foot ? 3.4 : roll > 0 ? 1.6 : 0);
    if (F.barefoot) { ankle(ctx, F, jx - s * 0.8, jy - 4.6, jx - s * 0.4, jy + 1.6); leg(ctx, T, hipX, 54 + by, jx - s * 0.8, jy - 2.4, 12, 9.4, bend); }
    else leg(ctx, T, hipX, 54 + by, jx - s * 0.6, jy - 0.2, 12, 10, bend);
  }
  // seat
  part(ctx, [[X(-11), 53 + by], [X(9.6), 53 + by], [X(9.8), 60 + by], [X(-10.6), 61 + by]], legT, { lin: true, litAlpha: 0.1 });
  // 3) torso
  const tp = torsoPts('side', F.shoulders, s, torsoLean).map(([x, y, k]) => [x, y + by, k]);
  if (F.coat === 'coat') { tp[5][1] += 7; tp[6][1] += 7; tp[5][0] += s * 1.6; tp[6][0] -= s * 1.4; }
  if (F.prop === 'pack') part(ctx, [[X(-9), 38.6 + by], [X(-17.6), 40 + by], [X(-19), 52 + by], [X(-15), 59 + by], [X(-9), 58 + by]], tones(F.pack));
  const bodyT = F.coat === 'tee' ? F.shirt : F.vest;
  part(ctx, tp, F.coat === 'vest' ? F.shirt : bodyT);
  if (F.coat === 'vest') { // the open vest: back panel and the front edge
    part(ctx, [[X(-10.6), 38.6 + by], [X(-6), 36.2 + by], [X(3), 36.6 + by], [X(6.6), 47 + by], [X(5), 59 + by, 1], [X(-10), 59 + by, 1], [X(-11.4), 48 + by]], F.vest);
  }
  if (F.coat === 'wetsuit') { ctx.fillStyle = rgba(rgbToHex(F.shirt.mid), 0.85); smooth(ctx, [[X(-4), 41 + by], [X(11), 41 + by], [X(11.2), 46 + by], [X(-4), 46 + by]]); ctx.fill(); }
  if (F.coat === 'varsity') { ctx.fillStyle = mix(F.vest.mid, '#1E1E26', 0.6); ctx.fillRect(Math.min(X(-10), X(10)), 56.4 + by, 20, 2.6); }
  if (F.apron) part(ctx, [[X(4), 44 + by], [X(12), 44 + by], [X(13), 62 + by], [X(4), 62 + by]], tones(F.apron), { linY: true });
  if (F.coat !== 'coat' && F.coat !== 'shell') { ctx.fillStyle = mix(F.belt, '#1A1420', 0.15); ctx.fillRect(Math.min(X(-10.4), X(10)), 55.6 + by, 20.4, 2.4); }
  if (F.scarf) part(ctx, [[X(-7), 36.4 + by], [X(9), 36.6 + by], [X(10), 41 + by], [X(-6), 41.6 + by]], tones(F.scarf), { rimW: 1.4 });
  // camera: strap over the near shoulder when facing left; camera on the near hip when facing right
  if (F.prop === 'camera') {
    if (s > 0) { strapFront(ctx, X(-4), 37 + by, X(3), 50 + by); cameraAt(ctx, X(5.4), 51.4 + by, s); }
    else { ctx.strokeStyle = '#2A2228'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(X(-3), 37 + by); ctx.quadraticCurveTo(X(4), 44 + by, X(9.6), 48 + by); ctx.stroke(); }
  }
  if (F.prop === 'pack') { ctx.strokeStyle = mix(F.pack, INK, 0.25); ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(X(-3), 37 + by); ctx.quadraticCurveTo(X(2), 44 + by, X(-1), 51 + by); ctx.stroke(); }
  if (F.prop === 'stethoscope') { ctx.strokeStyle = F.stethoscope; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(X(2), 37 + by); ctx.quadraticCurveTo(X(9), 44 + by, X(7), 48 + by); ctx.stroke(); }
  // 4) near arm
  sideArm(0, nearArm, sleeveT, false);
  // 5) neck, head
  part(ctx, [[X(-4), 33 + by], [X(6), 33 + by], [X(6.4), 39.4 + by], [X(0), 40.4 + by], [X(-5), 39.4 + by]], F.skin, { rim: false, lin: true });
  ctx.fillStyle = occlusion(ctx, X(-4), 35 + by, X(6), 35 + by, 5, 0.34, 0, 1); ctx.fillRect(Math.min(X(-5), X(6.4)), 35 + by, 11.4, 5.4);
  ctx.save(); ctx.translate(s * torsoLean * 0.6, 0);
  const hatOn = F.hat !== 'none' && F.hat !== 'long' && !F.visor;
  hairBack(ctx, F, 'side', s, by);
  const hp = headSide(s).map(([x, y]) => [x, y + by]);
  part(ctx, hp, F.skin, { focus: [0.3, 0.24] });
  // ear, centred
  blob(ctx, X(-3.6), 26.4 + by, 3.2, 4.4, F.skin, { rimW: 1.3 });
  ctx.fillStyle = rgba(rgbToHex(F.skin.shade), 0.75); ellipsePath(ctx, X(-3.2), 26.8 + by, 1.3, 2.4); ctx.fill();
  hairFront(ctx, F, 'side', s, by, hatOn);
  faceSide(ctx, F, s, by, p.blink);
  glassesSide(ctx, F, s, by);
  hat(ctx, F, s > 0 ? 'right' : 'left', s, by);
  if (F.goggles) goggles(ctx, F, 'side', s, by);
  ctx.restore();
}

// ── registration ────────────────────────────────────────────────────────
/** The cast registered now (the style key). Add keys here as their profiles are approved. */
export const CAST = ['youssef', 'youssef_boot', 'guide', 'researcher', 'doctor', 'duelist_ace', 'surfer', 'local1', 'local2', 'local3', 'crew', 'duelist_tide', 'hiker'];
const FIGS = new Map();
/** Transparent room around each 64×80 cell: the tallest headwear (crest, pom) peaks near y −12. */
export const PAD = 16;
// LOOKS entries seen so far (sheet bakes pass them in), for the portraits and
// duel figures, which are baked without one. setLooks(LOOKS) fills it up front.
const LOOK_SEEN = new Map();
export function setLooks(looks) { for (const k in looks) LOOK_SEEN.set(k, looks[k]); }
export function knownLook(key) { return LOOK_SEEN.get(key) || null; }
/** Register looks on the rig: frames 0–4 (four-beat walk) and 5 = blink. */
export function registerPeople(keys) {
  for (const key of keys) {
    registerLook(key, {
      frames: 6, blink: 5, pad: PAD,
      shadow: { contact: [14, 5], cast: true },
      draw(ctx, a) {
        // D3: everything stays inside this cell's own padded box (a crest or a pom
        // never leaks into the neighbouring row of the sheet)
        ctx.beginPath(); ctx.rect(-PAD, -PAD, 64 + PAD * 2, 80 + PAD * 2); ctx.clip();
        // one Figure per look entry (identity is pure; cache by the entry object)
        if (a.look && !LOOK_SEEN.has(key)) LOOK_SEEN.set(key, a.look);
        let fig = FIGS.get(key);
        if (!fig || fig.src !== a.look) { fig = { src: a.look, F: identity(key, a.look) }; FIGS.set(key, fig); }
        paintFigure(ctx, { ...a, figure: fig.F }, key);
      },
    });
  }
}
registerPeople(CAST);

/** Back-compat helper for the contract's worked example: any look through the rig. */
export function paintPerson(ctx, a) { paintFigure(ctx, a, a.key || ''); }
