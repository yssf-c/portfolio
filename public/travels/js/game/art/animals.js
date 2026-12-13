// ═══════════════════════════════════════════════
// ART · ANIMALS — Owner D (cast). Contract: contracts.md §D.
//
// registerAnimal(kind, LookSpec) — matched on the LOOKS entry's `kind`
// (goose, raccoon, seal, cat, magnet, cone, car, rack, velvet, door…) after a
// registerLook() for the exact key, so one animal spec serves every look
// that shares the kind (several geese). LookSpec as in people.js; the cell
// may be any size, pivot = the ground point under the body's centre. Three
// poses (columns 0–2: stand / step / turn-or-surface), contacts tied to
// movement. Eyes follow the action: 'left' and 'right' are drawn, not mirrored,
// unless mirrorRight is set.
// ═══════════════════════════════════════════════

import { registerAnimal, newCanvas } from './core.js';
import { mix, rgba, smooth, roundFill, linFill, rim, part, blob, taper, TRIPLE, INK } from './people.js';

// ── Worked example: the airport goose (§6) ──
// "Goose 46×39, brown pear body, white chinstrap, black hooked neck, dark
//  bill, airport lanyard and two offset feet."
registerAnimal('goose', {
  cell: [64, 80],
  pivot: [32, 80],
  frames: 3,
  shadow: { contact: [16, 4], cast: true },
  draw(ctx, a) {
    const side = a.dir === 'left' || a.dir === 'right';
    const flip = a.dir === 'right' ? -1 : 1;
    const step = a.frame === 1 ? 2 : a.frame === 2 ? -2 : 0;
    ctx.save();
    ctx.translate(32, 0);
    ctx.scale(flip, 1);
    // feet, offset
    ctx.fillStyle = '#2A2A2A';
    ctx.beginPath(); ctx.ellipse(-5 + step, 78, 5, 2, 0, 0, Math.PI * 2); ctx.ellipse(6 - step, 77, 5, 2, 0, 0, Math.PI * 2); ctx.fill();
    // pear body, lit upper left
    const body = ctx.createRadialGradient(-6, 54, 3, 0, 62, 24);
    body.addColorStop(0, '#C2A98C'); body.addColorStop(0.54, '#8A7A68'); body.addColorStop(1, '#5A4A3E');
    ctx.fillStyle = body;
    ctx.beginPath();
    if (side) ctx.ellipse(3, 63, 23, 13, -0.12, 0, Math.PI * 2);
    else ctx.ellipse(0, 63, 15, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#F2EBDD'; ctx.beginPath(); ctx.ellipse(side ? 6 : 0, 71, side ? 14 : 10, 4, 0, 0, Math.PI * 2); ctx.fill();
    // black hooked neck and head
    ctx.strokeStyle = '#1A1A1E'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.beginPath();
    if (side) { ctx.moveTo(-12, 56); ctx.quadraticCurveTo(-20, 44, -14, 34); }
    else { ctx.moveTo(0, 52); ctx.lineTo(0, 36); }
    ctx.stroke();
    ctx.fillStyle = '#1A1A1E'; ctx.beginPath(); ctx.ellipse(side ? -15 : 0, 32, 7, 6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#FFFDF2'; ctx.beginPath(); ctx.ellipse(side ? -13 : 0, 35, side ? 4 : 6, 2.5, 0.3, 0, Math.PI * 2); ctx.fill(); // chinstrap
    ctx.fillStyle = '#2A2A2A'; ctx.beginPath(); ctx.moveTo(side ? -21 : -3, 31); ctx.lineTo(side ? -28 : 0, 33); ctx.lineTo(side ? -21 : 3, 34); ctx.closePath(); ctx.fill(); // bill
    if (a.dir !== 'up') { ctx.fillStyle = '#4A3A30'; ctx.beginPath(); ctx.arc(side ? -16 : -3, 30, 1.3, 0, Math.PI * 2); ctx.fill(); }
    // the lanyard: a red strap and a small card
    ctx.strokeStyle = '#C8283C'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(side ? -16 : -5, 44); ctx.quadraticCurveTo(side ? -8 : 0, 52, side ? -4 : 5, 46); ctx.stroke();
    ctx.fillStyle = '#FFFDF2'; ctx.fillRect(side ? -12 : -3, 50, 6, 7);
    ctx.restore();
  },
});


// ═══ ENCOUNTER CARD ART (interface-orders 19, mid-pass D5) ═══════════════
// creatureArt(creature, { w, h, dpr, pose }) → a canvas of w×h CSS px at dpr,
// or null when the creature has no drawing yet. encounterArt(creature) is the
// resolver for encounter.setArtResolver (112×88 CSS px at the device's DPR).
// Each creature is authored on a 224×176 A master (2 A per CSS px at card
// size), lit from the upper left like everything else, with no outline ring,
// no glint and no dark oval. Poses: 'rest' | 'turn' | 'surface' (all on one
// waterline for swimmers).
const MASTER = [224, 176];
const CREATURES = new Map();
/** Register card art for a wildlife id (data/config.js wildlife entries). draw(ctx, { pose }) in master A. */
export function registerCreature(id, draw) { CREATURES.set(id, draw); }
export function hasCreatureArt(id) { return CREATURES.has(id); }
const cardCache = new Map();
export function creatureArt(creature, { w = 112, h = 88, dpr = 1, pose = 'rest' } = {}) {
  const id = creature && (creature.id || creature);
  const draw = CREATURES.get(id);
  if (!draw) return null;
  const W = Math.max(1, Math.round(w * dpr)), H = Math.max(1, Math.round(h * dpr));
  const key = id + '|' + pose + '|' + W + 'x' + H;
  let c = cardCache.get(key);
  if (c) return c;
  let ctx;
  [c, ctx] = newCanvas(W, H);
  const k = Math.min(W / MASTER[0], H / MASTER[1]);
  ctx.save();
  ctx.translate((W - MASTER[0] * k) / 2, (H - MASTER[1] * k) / 2);
  ctx.scale(k, k);
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  draw(ctx, { pose });
  ctx.restore();
  cardCache.set(key, c);
  return c;
}
/** For encounter.setArtResolver: 112×88 CSS px at the device pixel ratio. */
export function encounterArt(creature) {
  const dpr = Math.min(3, (typeof window !== 'undefined' && window.devicePixelRatio) || 1);
  return creatureArt(creature, { w: 112, h: 88, dpr });
}

// ── the Pacific sea otter ─────────────────────────────────────────────────
// Back-floating in the kelp, belly up, a clam held on the chest in both
// forepaws, a grizzled pale head against dark fur, hind feet up at the tail end.
// The waterline is y 124 in every pose.
const WATER_Y = 124;
const FUR = TRIPLE('#7A5440', '#5A3B2C', '#33211C');
const BELLY = TRIPLE('#A27A5C', '#81604A', '#55392E');
const FACE = TRIPLE('#F4E8D2', '#DCCBAE', '#A8957C');
const PAW = TRIPLE('#5E4234', '#3E2A22', '#24170F');
const CLAM = TRIPLE('#EFE3CC', '#C9B494', '#8C7760');
const KELP = TRIPLE('#9AA046', '#6F7A2E', '#465020');
const SEA = { deep: '#20558E', mid: '#248BB0', shallow: '#3FA9B8', line: '#98F4DF', foam: '#FFFDF2' };

function seaPatch(ctx) {
  // a wide reach of Pacific water: a soft swell along the top, the far ends
  // breaking into separate horizontal strips instead of a rounded inset
  smooth(ctx, [[22, WATER_Y + 2, 1], [60, WATER_Y - 3], [112, WATER_Y - 4], [170, WATER_Y - 2], [204, WATER_Y + 2, 1], [206, 150, 1], [18, 150, 1]]);
  ctx.fillStyle = SEA.mid; ctx.fill();
  ctx.fillStyle = mix(SEA.mid, SEA.deep, 0.5);
  smooth(ctx, [[18, 142, 1], [80, 138], [150, 141], [206, 137, 1], [206, 176, 1], [18, 176, 1]]); ctx.fill();
  ctx.fillStyle = SEA.deep;
  smooth(ctx, [[18, 160, 1], [206, 158, 1], [206, 176, 1], [18, 176, 1]]); ctx.fill();
  // ragged ends: thin strips of the same bands, shortening outwards
  for (const [cy, c, l, r] of [[WATER_Y + 7, SEA.mid, 12, 16], [WATER_Y + 15, SEA.mid, 5, 7], [146, mix(SEA.mid, SEA.deep, 0.5), 18, 10], [154, mix(SEA.mid, SEA.deep, 0.5), 7, 18], [166, SEA.deep, 10, 6]]) {
    ctx.fillStyle = c;
    ctx.beginPath(); ctx.ellipse(18 - l / 2 + 2, cy, l / 2 + 2, 2.6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(206 + r / 2 - 2, cy, r / 2 + 2, 2.6, 0, 0, Math.PI * 2); ctx.fill();
  }
}
function ripples(ctx, spans) {
  // broken horizontal strokes on the waterline, foam tips only on a few
  for (const [x0, x1, dy, foam] of spans) {
    ctx.strokeStyle = foam ? rgba(SEA.foam, 0.85) : rgba(SEA.line, 0.75);
    ctx.lineWidth = foam ? 2.6 : 2;
    ctx.beginPath(); ctx.moveTo(x0, WATER_Y + dy); ctx.quadraticCurveTo((x0 + x1) / 2, WATER_Y + dy - 1.6, x1, WATER_Y + dy); ctx.stroke();
  }
}
function kelp(ctx) {
  // one kelp silhouette lying on the surface at left: a stipe, a float bulb and three blades
  ctx.strokeStyle = KELP.shade; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(14, WATER_Y + 10); ctx.bezierCurveTo(26, WATER_Y + 3, 38, WATER_Y + 8, 52, WATER_Y + 3); ctx.stroke();
  blob(ctx, 54, WATER_Y + 2, 5, 4, KELP, { rimW: 1.6 });
  for (const [x, y, rot, l] of [[58, WATER_Y, -0.18, 26], [59, WATER_Y + 3, 0.12, 32], [56, WATER_Y + 6, 0.38, 22]]) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
    smooth(ctx, [[0, 0], [l * 0.3, -3.6], [l * 0.75, -3], [l, 0], [l * 0.72, 2.6], [l * 0.3, 3]]);
    ctx.fillStyle = linFill(ctx, 0, -4, 0, 4, KELP, 0.25, 0.7); ctx.fill();
    ctx.strokeStyle = rgba(KELP.shade, 0.7); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(2, 0); ctx.lineTo(l * 0.85, 0); ctx.stroke();
    ctx.restore();
  }
}
function clam(ctx, x, y, r = 9) {
  smooth(ctx, [[x - r, y + r * 0.35], [x - r * 0.8, y - r * 0.5], [x, y - r * 0.85], [x + r * 0.8, y - r * 0.5], [x + r, y + r * 0.35], [x, y + r * 0.62]]);
  ctx.fillStyle = roundFill(ctx, x - r, y - r, r * 2, r * 1.6, CLAM); ctx.fill();
  rim(ctx, x - r - 1, y - r - 1, r * 2 + 2, r * 1.8, CLAM.rim, 1.8, 0.2);
  ctx.strokeStyle = rgba(CLAM.shade, 0.75); ctx.lineWidth = 1.1;
  ctx.beginPath(); for (const d of [-0.55, -0.2, 0.18, 0.52]) { ctx.moveTo(x, y + r * 0.5); ctx.lineTo(x + d * r * 1.5, y - r * 0.55); } ctx.stroke();
}
function paw(ctx, x, y, rot) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  smooth(ctx, [[-5.4, -2], [-2, -6], [4, -6], [6.6, -1.4], [5, 4], [-3.6, 4.4]]);
  ctx.fillStyle = roundFill(ctx, -6, -6, 13, 11, PAW); ctx.fill();
  rim(ctx, -7, -7, 15, 13, PAW.rim, 1.4, 0.2);
  ctx.strokeStyle = rgba('#1A100C', 0.6); ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(0.6, -5.4); ctx.lineTo(1, -2.6); ctx.moveTo(3.6, -5); ctx.lineTo(3.4, -2.4); ctx.stroke();
  ctx.restore();
}
function otterFace(ctx, x, y, s, front) {
  // grizzled pale head: the face disc, small dark eyes, a broad dark nose pad, whisker dots
  const X = (dx) => x + s * dx;
  if (front) {
    smooth(ctx, [[x - 17, y + 2], [x - 15, y - 11], [x, y - 17], [x + 15, y - 11], [x + 17, y + 2], [x + 11, y + 13], [x, y + 16], [x - 11, y + 13]]);
  } else {
    smooth(ctx, [[X(-16), y + 4], [X(-14), y - 11], [X(0), y - 17], [X(14), y - 12], [X(21), y - 1], [X(23), y + 6], [X(15), y + 13], [X(0), y + 14], [X(-12), y + 12]]);
  }
  ctx.fillStyle = roundFill(ctx, x - 18, y - 17, 40, 34, FACE); ctx.fill();
  rim(ctx, x - 19, y - 18, 42, 36, mix(FACE.shade, INK, 0.35), 1.8, 0.15);
  // brown cap blending into the dark neck fur at the back of the head
  ctx.save(); ctx.clip();
  const g = ctx.createLinearGradient(X(-18), 0, X(4), 0);
  g.addColorStop(0, rgba(FUR.mid, 0.9)); g.addColorStop(1, rgba(FUR.mid, 0));
  ctx.fillStyle = g; ctx.fillRect(x - 24, y - 20, 48, 40);
  ctx.restore();
  // ears: two small rounded nubs
  for (const [ex, ey] of front ? [[x - 13, y - 13], [x + 13, y - 13]] : [[X(-6), y - 15.5]]) blob(ctx, ex, ey, 3.2, 2.6, FUR, { rimW: 1 });
  const eyes = front ? [[x - 6.4, y - 3.4], [x + 6.4, y - 3.4]] : [[X(7.4), y - 4.4], [X(15.4), y - 4.8]];
  eyes.forEach(([ex, ey], i) => { ctx.fillStyle = '#1A100C'; ctx.beginPath(); ctx.ellipse(ex, ey, !front && i ? 1.5 : 2.2, 2.4, 0, 0, Math.PI * 2); ctx.fill(); });
  // muzzle: a pale swell with the nose pad and whisker dots
  const mx = front ? x : X(17), my = y + 4.6;
  blob(ctx, mx, my, front ? 8 : 7, 5.4, TRIPLE('#FFF6E6', '#EADCC4', '#B9A68C'), { rimW: 1, litAlpha: 0.05 });
  smooth(ctx, [[mx - 3.4, my - 3.6], [mx + 3.4, my - 3.6], [mx + 2.6, my - 0.6], [mx, my + 0.6], [mx - 2.6, my - 0.6]]);
  ctx.fillStyle = '#2A1A16'; ctx.fill();
  ctx.fillStyle = rgba('#6A4E40', 0.7);
  for (const [dx, dy] of [[-4.6, 1.4], [-6, 3], [-3.4, 3.4], [4.6, 1.4], [6, 3], [3.4, 3.4]]) { ctx.beginPath(); ctx.arc(mx + dx, my + dy, 0.75, 0, Math.PI * 2); ctx.fill(); }
  // the mouth: a short line under the nose
  ctx.strokeStyle = rgba('#3A2620', 0.8); ctx.lineWidth = 1.1;
  ctx.beginPath(); ctx.moveTo(mx, my + 0.6); ctx.lineTo(mx, my + 2.6); ctx.moveTo(mx - 2.6, my + 3.6); ctx.quadraticCurveTo(mx, my + 4.4, mx + 2.6, my + 3.6); ctx.stroke();
}
function otterFloating(ctx, turn) {
  // body lying along the surface, belly up, head to the right and lifted
  // hind feet first (behind), then the long body, chest, clam, paws, head
  for (const [x, y, r] of [[40, WATER_Y - 14, -0.5], [50, WATER_Y - 17, -0.2]]) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(r);
    smooth(ctx, [[-4, 8], [-6, -2], [-3, -9], [3, -10], [7, -4], [5, 8]]);
    ctx.fillStyle = roundFill(ctx, -6, -10, 13, 18, PAW); ctx.fill(); rim(ctx, -7, -11, 15, 20, PAW.rim, 1.4, 0.2);
    ctx.restore();
  }
  const body = [[30, WATER_Y + 2], [36, WATER_Y - 10], [62, WATER_Y - 20], [100, WATER_Y - 26], [132, WATER_Y - 30], [156, WATER_Y - 30], [170, WATER_Y - 22], [172, WATER_Y + 2], [100, WATER_Y + 6]];
  part(ctx, body, FUR, { rimW: 2.4, focus: [0.3, 0.15] });
  // the upturned belly plane: lighter, broad
  smooth(ctx, [[46, WATER_Y - 6], [64, WATER_Y - 16], [100, WATER_Y - 22], [134, WATER_Y - 26], [156, WATER_Y - 24], [158, WATER_Y - 12], [120, WATER_Y - 6], [80, WATER_Y - 2]]);
  ctx.fillStyle = roundFill(ctx, 46, WATER_Y - 26, 112, 24, BELLY); ctx.fill();
  // fur texture: a few short tapered strokes along the belly, no outline
  for (const [x, y] of [[70, WATER_Y - 12], [88, WATER_Y - 16], [106, WATER_Y - 17], [122, WATER_Y - 20]]) taper(ctx, x, y, x + 3, y - 1.4, x + 7, y - 1.6, 1.1, rgba(BELLY.shade, 0.55));
  // the clam on the chest, both forepaws round it (paws stay 4 A clear of the chin)
  clam(ctx, 138, WATER_Y - 33, 9.5);
  paw(ctx, 127, WATER_Y - 31, -0.5);
  paw(ctx, 150, WATER_Y - 35, 0.55);
  // head, lifted off the water: neck fur, then the face
  part(ctx, [[154, WATER_Y - 12], [160, WATER_Y - 30], [172, WATER_Y - 38], [188, WATER_Y - 34], [190, WATER_Y - 18], [182, WATER_Y - 4], [164, WATER_Y]], FUR, { rimW: 2.2, focus: [0.3, 0.2] });
  if (turn) otterFace(ctx, 180, WATER_Y - 44, 1, true);
  else otterFace(ctx, 178, WATER_Y - 43, 1, false);
}
function otterSurface(ctx) {
  // just surfaced: head and shoulders upright out of the water, paws up with the clam
  part(ctx, [[96, WATER_Y + 4], [94, WATER_Y - 26], [104, WATER_Y - 50], [124, WATER_Y - 56], [140, WATER_Y - 48], [146, WATER_Y - 22], [144, WATER_Y + 4]], FUR, { rimW: 2.4, focus: [0.28, 0.2] });
  smooth(ctx, [[104, WATER_Y], [104, WATER_Y - 30], [118, WATER_Y - 40], [134, WATER_Y - 30], [136, WATER_Y]]);
  ctx.fillStyle = roundFill(ctx, 104, WATER_Y - 40, 32, 40, BELLY); ctx.fill();
  clam(ctx, 120, WATER_Y - 26, 8.6);
  paw(ctx, 109, WATER_Y - 24, -0.7);
  paw(ctx, 131, WATER_Y - 25, 0.7);
  otterFace(ctx, 120, WATER_Y - 64, 1, true);
}
registerCreature('sea_otter', (ctx, { pose }) => {
  seaPatch(ctx);
  ctx.save(); ctx.translate(112, WATER_Y); ctx.scale(1.14, 1.14); ctx.translate(-118, -WATER_Y);
  if (pose === 'surface') otterSurface(ctx);
  else otterFloating(ctx, pose === 'turn');
  ctx.restore();
  // the waterline crosses the body: a band of water over its submerged edge
  smooth(ctx, [[20, WATER_Y + 1], [60, WATER_Y - 1], [110, WATER_Y + 1.6], [160, WATER_Y - 0.6], [206, WATER_Y + 1], [206, WATER_Y + 12], [20, WATER_Y + 12]]);
  ctx.fillStyle = rgba(SEA.mid, 0.92); ctx.fill();
  ripples(ctx, [[28, 52, 0, false], [64, 92, 1.4, true], [104, 122, 0.4, false], [150, 176, 1, true], [184, 204, 0.2, false], [44, 66, 9, false], [120, 148, 10, false], [170, 192, 8.6, false], [70, 96, 22, false], [140, 160, 28, false]]);
  kelp(ctx); // floating on the surface, in front
});
