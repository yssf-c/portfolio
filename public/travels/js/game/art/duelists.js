// ═══════════════════════════════════════════════
// ART · DUELLISTS — Owner D2 (duel figures; consumed by Owner G's fight stage). Contract: contracts.md §D.
//
// registerDuelist(id, DuelistSpec) — id = a DUELIST_DRAW key (tide_warden,
//   lab_mate, …), 'rival_fate', or a LOOKS key for route travellers (used
//   by makeTrainerBattleSprite). Registered ids flow through the existing
//   factories (makeDuelistSprite / makeRivalSprite / makeTrainerBattleSprite)
//   to duel.js with no call-site change; the canvases carry
//   .hd = { pivot, bounds, pxPerA, pose } so the stage can stand them on their feet.
// DuelistSpec:
//   size: [320, 480]   A master (§8): 4.2 heads, three-quarter profile looking inward
//                      (the Layover pair is 480 wide: two people and a goose)
//   pivot: [160, 480]  between the feet
//   poses: rest, gather, follow, recoil (every figure) + defeat (every figure)
//          + phase (figures whose fight has a second phase: Dee & Lay → Carry-On
//            steps in, Director Standby → her sad half, Rival Fate → the turned glass)
//          + hurt (Youssef: the heel gives, used by the 2026 court)
//   draw(ctx, a)       a = { pose, frame (0 / 1 idle), id, raster }.
// duelistPoses(id, heightPx) in sprites.js bakes every pose at the stage's
// real device height (no CSS upscale).
//
// ── THE DUEL RIG ───────────────────────────────────────────────────────
// One skeleton per pose (joints in A, facing right), mirrored for a figure on
// the right (s = −1) so the light stays upper-left. Skeletons come from four
// archetypes (strike / present / overhead / seated) plus per-figure overrides.
// Layers, back to front: back props (board, pack, bike, chair, cloak) → far
// arm → far leg → near leg → hips → neck (buried under the collar, gate-1 07)
// → coat skirt → garment (collar, lapels, trims, stripes, harness, sash) →
// shoulder yokes in sleeve colour (07) → near arm and its prop → head
// (drawHeadHD from portraits.js, the speech bust's face) → headwear → front props.
// A figure = identity(look) + a PROFILE below: build, garment, headwear,
// props, archetype and the expression each pose wears.
// Hero on the left faces right (s = +1); opponents face left (s = −1).
//
// For the stage (Owner G): duelSoles(id, pose) gives the fitted sole contacts
// (gate-1 03) and DUEL_RIG.SKEL holds the fitted skeletons (sole fit and
// figure scale applied), so heel pins and contacts read the painted feet.
// ═══════════════════════════════════════════════

import { registerDuelist, bake } from './core.js';
import { mix, rgba, tones, skinTones, smooth, roundFill, linFill, rim, part, blob, occlusion, identity, TRIPLE, INK, knownLook, taper } from './people.js';
import { drawHeadHD } from './portraits.js';

const hexOf = (c) => { if (String(c)[0] === '#') return c; const m = String(c).match(/[\d.]+/g); return '#' + m.slice(0, 3).map((v) => Math.round(+v).toString(16).padStart(2, '0')).join(''); };
function ell(ctx, x, y, rx, ry, r = 0) { ctx.beginPath(); ctx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), r, 0, Math.PI * 2); }
const ang = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]);
const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const toward = (p, q, d) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [p[0] + ((q[0] - p[0]) / l) * d, p[1] + ((q[1] - p[1]) / l) * d]; };
const T = (c) => tones(hexOf(c));
const stroke = (ctx, c, w, pts, close = false) => { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]); if (close) ctx.closePath(); ctx.stroke(); };
const curve = (ctx, c, w, a, q, b) => { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.quadraticCurveTo(q[0], q[1], b[0], b[1]); ctx.stroke(); };

// ── skeletons (facing right; x about the body centre 160) ──────────────
// j: neck, chest (centre of the ribcage), hip (pelvis centre), nS/fS near/far shoulder,
// nE/fE elbows, nW/fW wrists, nH/fH hip joints, nK/fK knees, nA/fA ankles,
// lean (torso rotation, rad), head [x, y, tilt], handN/handF: relax | open | fist | grip | point | hold | camera | holdcam | hip
// farFront: the far arm passes in front of the torso.
const BASE = {
  head: [160, 84, 0], neck: [162, 146], chest: [160, 196], hip: [160, 300],
  nS: [114, 168], fS: [202, 166], nE: [102, 236], fE: [216, 232], nW: [110, 298], fW: [214, 290],
  nH: [138, 304], fH: [184, 300], nK: [130, 386], fK: [196, 382], nA: [122, 458], fA: [204, 452],
  lean: 0, handN: 'relax', handF: 'relax',
};
const P = (over) => ({ ...BASE, ...over });
// the Warden's four, the shared "strike" archetype (an open hand thrown through)
const STRIKE = {
  rest: P({ nE: [100, 238], nW: [108, 298], fE: [218, 234], fW: [212, 292] }),
  gather: P({ head: [152, 86, -0.05], neck: [156, 148], chest: [154, 198], lean: -0.08, nS: [110, 170], fS: [196, 166], nE: [84, 202], nW: [70, 150], handN: 'open', fE: [214, 226], fW: [224, 278], nK: [122, 384], nA: [104, 456] }),
  follow: P({ head: [178, 90, 0.07], neck: [176, 150], chest: [172, 202], hip: [164, 300], lean: 0.13, nS: [126, 170], fS: [214, 172], nE: [172, 196], nW: [228, 178], fE: [240, 222], fW: [266, 250], handN: 'open', handF: 'open', nK: [116, 386], nA: [92, 458], fK: [222, 380], fA: [234, 456] }),
  recoil: P({ head: [142, 96, -0.14], neck: [148, 154], chest: [150, 204], hip: [156, 302], lean: -0.13, nS: [106, 176], fS: [192, 172], nE: [136, 214], nW: [176, 172], handN: 'fist', fE: [208, 244], fW: [214, 300], nK: [124, 388], nA: [110, 460], fK: [192, 384], fA: [204, 456] }),
};
// "present": the far (front) hand carries the prop and pushes it at the opponent
const PRESENT = {
  rest: P({ nE: [100, 238], nW: [106, 298], fE: [214, 238], fW: [228, 284], handF: 'hold' }),
  gather: P({ head: [154, 88, -0.06], neck: [158, 150], chest: [156, 200], lean: -0.06, nS: [110, 172], fS: [198, 168], nE: [94, 232], nW: [112, 276], handN: 'fist', fE: [228, 226], fW: [232, 182], handF: 'hold', nK: [126, 384], fK: [204, 384], fA: [218, 452] }),
  follow: P({ head: [178, 92, 0.08], neck: [176, 152], chest: [172, 204], hip: [164, 300], lean: 0.12, nS: [126, 172], fS: [214, 174], nE: [110, 234], nW: [98, 284], handN: 'fist', fE: [252, 192], fW: [290, 178], handF: 'hold', farFront: true, nH: [140, 304], fH: [188, 300], nK: [112, 384], nA: [86, 456], fK: [224, 378], fA: [236, 456] }),
  recoil: P({ ...STRIKE.recoil, fE: [206, 246], fW: [218, 298], handF: 'hold' }),
};
// "overhead": the near hand lifts its prop high on gather and brings it down through
const OVERHEAD = {
  rest: P({ nE: [98, 236], nW: [102, 290], handN: 'hold', fE: [218, 234], fW: [212, 292] }),
  gather: P({ head: [154, 88, -0.06], neck: [157, 150], chest: [155, 200], lean: -0.08, nS: [112, 168], fS: [198, 168], nE: [80, 128], nW: [72, 70], handN: 'hold', fE: [224, 228], fW: [236, 268], handF: 'open', nK: [124, 384], nA: [106, 456] }),
  follow: P({ head: [180, 94, 0.1], neck: [178, 154], chest: [174, 206], hip: [164, 300], lean: 0.14, nS: [128, 172], fS: [216, 176], nE: [190, 200], nW: [236, 236], handN: 'hold', fE: [234, 238], fW: [246, 288], nK: [116, 386], nA: [92, 458], fK: [222, 380], fA: [234, 456] }),
  recoil: P({ ...STRIKE.recoil, nE: [118, 232], nW: [96, 268], handN: 'hold', fE: [200, 214], fW: [168, 178], handF: 'fist' }),
};
// the defeat every figure shares: head down, shoulders forward, knees soft, hands hanging
const DEFEAT = { head: [152, 112, 0.24], neck: [156, 170], chest: [154, 218], hip: [158, 304], lean: 0.06, nS: [116, 192], fS: [198, 190], nE: [108, 258], nW: [114, 318], fE: [206, 256], fW: [210, 316], nK: [136, 392], fK: [192, 388] };
// "seated" (Youssef in the walking boot): a kitchen chair, the boot forward
const SEAT = { hip: [148, 336], nH: [134, 340], fH: [172, 336], nK: [222, 352], fK: [238, 346], nA: [222, 452], fA: [256, 450] };
const SEATED = {
  rest: P({ ...SEAT, head: [146, 120, 0], neck: [148, 182], chest: [146, 232], nS: [102, 204], fS: [188, 202], nE: [104, 266], nW: [150, 316], handN: 'holdcam', fE: [204, 264], fW: [222, 312], handF: 'relax' }),
  gather: P({ ...SEAT, head: [150, 122, -0.06], neck: [152, 184], chest: [150, 234], lean: -0.04, nS: [104, 206], fS: [192, 204], nE: [140, 262], nW: [172, 230], handN: 'camera', fE: [222, 248], fW: [202, 222], handF: 'grip' }),
  follow: P({ ...SEAT, head: [166, 126, 0.1], neck: [164, 186], chest: [160, 236], lean: 0.12, nS: [114, 206], fS: [204, 210], nE: [104, 262], nW: [130, 300], handN: 'fist', fE: [240, 216], fW: [272, 196], handF: 'open', farFront: true }),
  recoil: P({ ...SEAT, head: [132, 124, -0.16], neck: [138, 186], chest: [140, 236], lean: -0.14, nS: [96, 210], fS: [182, 204], nE: [142, 236], nW: [184, 176], handN: 'open', fE: [198, 270], fW: [214, 318], handF: 'relax' }),
  defeat: P({ ...SEAT, head: [152, 140, 0.3], neck: [154, 198], chest: [152, 244], lean: 0.08, nS: [108, 220], fS: [192, 218], nE: [118, 280], nW: [170, 318], handN: 'relax', fE: [206, 278], fW: [226, 320], handF: 'relax' }),
};
const DEFAULT_EXPR = { rest: null, gather: 'focus', follow: 'shout', recoil: 'hurt', defeat: 'worry', phase: 'focus', hurt: 'hurt' };

const SKEL_SRC = {
  // Youssef: rest with the camera hanging; gather lifts the camera to the eye;
  // follow throws the free hand forward (the shot taken); recoil flinches behind a raised forearm.
  youssef: {
    // D4: the camera-side shoulder drops 6 A, the elbow bends 12 A out and the hand
    // holds the camera with a visible thumb; the far arm hangs loose, not parallel
    rest: P({ nS: [114, 174], nE: [96, 236], nW: [104, 286], handN: 'holdcam', fE: [220, 230], fW: [210, 286], handF: 'relax' }),
    gather: P({ head: [154, 88, -0.06], neck: [158, 150], chest: [156, 200], lean: -0.06, nS: [110, 172], fS: [198, 170], nE: [146, 226], nW: [178, 196], fE: [226, 214], fW: [206, 186], handN: 'camera', handF: 'grip', nK: [126, 384], fK: [204, 384], fA: [218, 452] }),
    follow: P({ head: [178, 92, 0.08], neck: [176, 152], chest: [172, 204], hip: [164, 300], lean: 0.12, nS: [126, 172], fS: [214, 174], nE: [104, 230], nW: [88, 276], fE: [250, 180], fW: [276, 162], handN: 'fist', handF: 'open', farFront: true, nH: [140, 304], fH: [188, 300], nK: [112, 384], nA: [86, 456], fK: [224, 378], fA: [236, 456] }),
    recoil: P({ head: [140, 94, -0.16], neck: [146, 154], chest: [148, 204], hip: [156, 300], lean: -0.14, nS: [104, 176], fS: [190, 170], nE: [150, 196], nW: [196, 138], fE: [214, 240], fW: [222, 296], handN: 'open', handF: 'relax', nK: [126, 388], nA: [112, 460], fK: [190, 384], fA: [198, 456] }),
    defeat: P({ ...DEFEAT, nE: [104, 254], nW: [108, 306], handN: 'holdcam' }),
    // the 2026 court: the heel goes; weight off the near (right) leg, a hand dropping to it
    hurt: P({ head: [168, 136, 0.34], neck: [168, 194], chest: [164, 240], hip: [158, 320], lean: 0.2, nS: [122, 214], fS: [204, 214], nE: [118, 290], nW: [122, 354], handN: 'open', fE: [224, 280], fW: [246, 330], handF: 'open', nH: [138, 326], fH: [180, 322], nK: [104, 396], nA: [92, 456], fK: [214, 392], fA: [206, 456] }),
  },
  // The Tide Warden: rest with a hand on the hip; gather draws the arm back like a set rising;
  // follow sweeps the open hand through (the wave breaking); recoil braces with the shoulder.
  tide_warden: {
    // D4: palm laid across the waist seam, the thumb broken 5 A from the fingers
    rest: P({ nE: [88, 226], nW: [116, 262], handN: 'hip', fE: [222, 232], fW: [212, 290] }),
    gather: STRIKE.gather, follow: STRIKE.follow, recoil: STRIKE.recoil,
    defeat: P({ ...DEFEAT }),
  },
};

// ── limb kit ───────────────────────────────────────────────────────────
function seg(ctx, a, b, w0, w1, t, o = {}) {
  // a tapered capsule a→b, filled across its width (lit on the upper-left edge)
  const ang = Math.atan2(b[1] - a[1], b[0] - a[0]), nx = -Math.sin(ang), ny = Math.cos(ang);
  const pts = [
    [a[0] + nx * w0, a[1] + ny * w0], [a[0] - Math.cos(ang) * w0 * 0.7, a[1] - Math.sin(ang) * w0 * 0.7], [a[0] - nx * w0, a[1] - ny * w0],
    [(a[0] + b[0]) / 2 - nx * (w0 + w1) * 0.52, (a[1] + b[1]) / 2 - ny * (w0 + w1) * 0.52],
    [b[0] - nx * w1, b[1] - ny * w1], [b[0] + Math.cos(ang) * w1 * 0.7, b[1] + Math.sin(ang) * w1 * 0.7], [b[0] + nx * w1, b[1] + ny * w1],
    [(a[0] + b[0]) / 2 + nx * (w0 + w1) * 0.52, (a[1] + b[1]) / 2 + ny * (w0 + w1) * 0.52],
  ];
  smooth(ctx, pts);
  // light from the upper left: the fill runs across the limb towards (+x, +y)
  const lx = (nx >= 0 ? -1 : 1), cx = (a[0] + b[0]) / 2, cy = (a[1] + b[1]) / 2, w = Math.max(w0, w1);
  const dirx = -nx * lx, diry = -ny * lx;
  const g = ctx.createLinearGradient(cx - dirx * w, cy - diry * w, cx + dirx * w, cy + diry * w);
  const flip = (dirx * 0.42 + diry * 0.28) < 0; // which edge faces the sun
  const c0 = flip ? t.shade : t.lit, c1 = flip ? t.lit : t.shade;
  g.addColorStop(0, c0); g.addColorStop(0.3, t.mid); g.addColorStop(0.7, t.mid); g.addColorStop(1, c1);
  ctx.fillStyle = o.flat || g; ctx.fill();
  if (o.rim !== false) { const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]); const x0 = Math.min(...xs), y0 = Math.min(...ys); rim(ctx, x0 - 1, y0 - 1, Math.max(...xs) - x0 + 2, Math.max(...ys) - y0 + 2, t.rim, o.rimW || 4, 0.15); }
}
/** A hand: palm + grouped fingers + thumb, oriented along `ang`. kind: relax | open | fist | hip | grip | point */
function hand(ctx, F, at, ang, kind, s, scale = 1) {
  const k = F.skin;
  ctx.save(); ctx.translate(at[0], at[1]); ctx.rotate(ang); ctx.scale(scale, scale * s);
  // in local space +x runs out along the forearm, +y towards the thumb side
  if (F.gloves) { /* gloved hands keep the same forms in the glove colour */ }
  if (kind === 'fist' || kind === 'grip' || kind === 'camera' || kind === 'point') {
    if (kind === 'point') { // the index finger out along the forearm
      part(ctx, [[14, -12], [34, -13], [40, -10], [38, -6], [16, -5]], k, { rimW: 2.4 });
      ctx.strokeStyle = rgba(hexOf(k.shade), 0.6); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(30, -8.6); ctx.lineTo(33, -8.8); ctx.stroke();
    }
    part(ctx, [[-2, -11], [12, -13], [22, -8], [24, 4], [18, 12], [2, 12], [-3, 4]], k, { rimW: 3, focus: [0.3, 0.2] });
    ctx.strokeStyle = rgba(hexOf(k.shade), 0.8); ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(18, -8); ctx.lineTo(19, 8); ctx.moveTo(13, -10); ctx.quadraticCurveTo(15, 0, 13, 9); ctx.stroke();
    part(ctx, [[2, 4], [12, 6], [18, 12], [14, 15], [4, 12]], k, { rimW: 2 }); // thumb over the fingers
  } else if (kind === 'open') {
    part(ctx, [[-2, -10], [10, -13], [30, -12], [38, -6], [36, 4], [26, 8], [10, 10], [-2, 6]], k, { rimW: 3, focus: [0.3, 0.2] });
    ctx.strokeStyle = rgba(hexOf(k.shade), 0.7); ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(22, -6); ctx.lineTo(34, -5); ctx.moveTo(22, 0); ctx.lineTo(35, 0); ctx.stroke();
    part(ctx, [[4, 6], [14, 10], [22, 20], [17, 22], [6, 14]], k, { rimW: 2.2 }); // spread thumb
  } else if (kind === 'hip') {
    part(ctx, [[-2, -10], [12, -12], [22, -6], [22, 6], [10, 10], [-2, 6]], k, { rimW: 3 });
  } else { // relax: loose fingers curling in
    part(ctx, [[-2, -10], [12, -12], [24, -8], [30, 0], [26, 10], [12, 11], [-2, 6]], k, { rimW: 3, focus: [0.3, 0.2] });
    ctx.strokeStyle = rgba(hexOf(k.shade), 0.7); ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(20, -6); ctx.quadraticCurveTo(26, 0, 22, 8); ctx.stroke();
    part(ctx, [[2, 4], [12, 8], [16, 15], [11, 16], [3, 11]], k, { rimW: 2 });
  }
  ctx.restore();
}
/** D4: the near hand holding the hanging camera: fingers wrapped round the grip, the thumb curled over the top. */
function holdCamera(ctx, F, cam, s) {
  const k = F.skin, Q = (dx, dy) => [cam[0] + s * dx, cam[1] + dy];
  const pts = (arr) => arr.map(([x, y]) => Q(x, y));
  // gate-1 14: the camera hand turned 15° inward and raised 3 A at rest
  part(ctx, pts([[-31, -8], [-26, -15], [-18, -16], [-12, -11], [-10, 2], [-12, 12], [-20, 15], [-28, 11], [-32, 2]]), k, { rimW: 3, focus: [0.3, 0.2] });
  ctx.strokeStyle = rgba(hexOf(k.shade), 0.8); ctx.lineWidth = 1.6;
  ctx.beginPath();
  for (const y of [-6, 0, 6]) { const a = Q(-21, y), b = Q(-11.5, y + 1.2); ctx.moveTo(a[0], a[1]); ctx.quadraticCurveTo(...Q(-15, y - 1), b[0], b[1]); }
  ctx.stroke();
  // the thumb, curled over the top edge of the body (5 A break from the fingers)
  part(ctx, pts([[-27, -14], [-22, -21], [-13, -24], [-6, -21.5], [-6.5, -17], [-14, -18], [-21, -13]]), k, { rimW: 2.4, focus: [0.3, 0.2] });
  ctx.strokeStyle = rgba(hexOf(k.shade), 0.7); ctx.lineWidth = 1.2;
  ctx.beginPath(); const n0 = Q(-9, -22.6), n1 = Q(-7, -18.4); ctx.moveTo(n0[0], n0[1]); ctx.lineTo(n1[0], n1[1]); ctx.stroke();
}
/** D4: an open palm laid across the waist seam, fingers towards the belly, the thumb broken back. u = ±1 towards the body. */
function hipHand(ctx, F, wr, u) {
  const k = F.skin, Q = (a, b) => [wr[0] + u * a, wr[1] + b];
  const pts = (arr) => arr.map(([x, y]) => Q(x, y));
  part(ctx, pts([[-3, -6], [8, -9], [20, -8], [28, -4], [29, 2], [22, 6], [8, 7], [-2, 5]]), k, { rimW: 3, focus: [0.3, 0.2] });
  ctx.strokeStyle = rgba(hexOf(k.shade), 0.75); ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (const b of [-3.5, 0.5, 4]) { const a0 = Q(15, b), a1 = Q(27, b * 0.7); ctx.moveTo(a0[0], a0[1]); ctx.lineTo(a1[0], a1[1]); }
  ctx.stroke();
  part(ctx, pts([[2, 4], [-4, 7], [-12, 11], [-15, 8], [-10, 3], [-3, -1]]), k, { rimW: 2.4 });
}

// ── props ──────────────────────────────────────────────────────────────
const BRASS = TRIPLE('#F6DC8E', '#FFCE58', '#B76B2B');
const STEEL = TRIPLE('#F0FAF5', '#82A5B4', '#3E5868');
function camera(ctx, x, y, rot, s, scale = 1, lens = 0) {
  // a dark body with a brass corner and a real lens: the A7-sized mirrorless (lens > 0: a long zoom)
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(scale * s, scale);
  const body = TRIPLE('#565B66', '#30333D', '#17181F');
  smooth(ctx, [[-24, -15, 1], [10, -15, 1], [14, -22, 1], [24, -22, 1], [26, -15, 1], [26, 16, 1], [-24, 16, 1]]);
  ctx.fillStyle = roundFill(ctx, -24, -22, 50, 38, body); ctx.fill();
  ctx.strokeStyle = '#0E0F16'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#22242C'; smooth(ctx, [[-24, -13, 1], [-14, -13, 1], [-14, 16, 1], [-24, 16, 1]]); ctx.fill();
  ctx.fillStyle = roundFill(ctx, 18, -22, 10, 10, BRASS);
  smooth(ctx, [[14, -22, 1], [26, -22, 1], [26, -12, 1]]); ctx.fill();
  if (lens) { // a zoom barrel pointing at the subject, seen from the side
    ctx.save(); ctx.rotate(0);
    const bt = TRIPLE('#4A4E58', '#2A2C34', '#121318');
    smooth(ctx, [[0, -12, 1], [lens, -14, 1], [lens + 6, -16, 1], [lens + 6, 18, 1], [lens, 16, 1], [0, 14, 1]]);
    ctx.fillStyle = linFill(ctx, 0, -16, 0, 18, bt, 0.25, 0.7); ctx.fill();
    ctx.strokeStyle = '#0E0F16'; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.strokeStyle = rgba('#8A8E9A', 0.6); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(lens * 0.45, -13); ctx.lineTo(lens * 0.45, 15); ctx.moveTo(lens * 0.6, -13.5); ctx.lineTo(lens * 0.6, 15.5); ctx.stroke();
    ctx.restore(); ctx.restore(); return;
  }
  ell(ctx, 6, 2, 13, 13); ctx.fillStyle = '#15161C'; ctx.fill();
  ell(ctx, 6, 2, 10, 10); ctx.fillStyle = '#272A33'; ctx.fill();
  ell(ctx, 6, 2, 6.5, 6.5);
  const g = ctx.createLinearGradient(0, -6, 0, 10); g.addColorStop(0, '#70B5C9'); g.addColorStop(0.45, '#345776'); g.addColorStop(1, '#16223A');
  ctx.fillStyle = g; ctx.fill();
  ctx.restore();
}
function longboard(ctx, x, top, bottom, s) {
  // planted in the sand behind the keeper: cream deck, a red stringer, sand at the tail
  const w = 26;
  const deck = TRIPLE('#FFF4D6', '#F2DEA8', '#BFA170');
  smooth(ctx, [[x, top], [x + w * 0.8, top + 40], [x + w, (top + bottom) / 2], [x + w * 0.85, bottom - 10, 1], [x - w * 0.85, bottom - 10, 1], [x - w, (top + bottom) / 2], [x - w * 0.8, top + 40]]);
  ctx.fillStyle = linFill(ctx, x - w, 0, x + w, 20, deck, 0.25, 0.7); ctx.fill();
  rim(ctx, x - w - 1, top - 1, w * 2 + 2, bottom - top, deck.rim, 4, 0.2);
  ctx.strokeStyle = '#C8483C'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x, top + 6); ctx.lineTo(x + s * 0.5, bottom - 12); ctx.stroke();
  ctx.strokeStyle = rgba('#2A9AC8', 0.8); ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x - w * 0.9, top + 120); ctx.quadraticCurveTo(x, top + 112, x + w * 0.9, top + 120); ctx.stroke();
  smooth(ctx, [[x - w - 8, bottom], [x - w * 0.6, bottom - 12], [x + w * 0.6, bottom - 12], [x + w + 8, bottom]]);
  ctx.fillStyle = '#B49B76'; ctx.fill();
}
/**
 * Props carried in a hand, drawn in the hand's frame: origin at the palm,
 * +x out along the forearm unless the prop hangs or stands (upright), units A.
 * Each returns nothing; the fist is drawn over it afterwards.
 */
const PROPS = {
  marker(ctx) { // a whiteboard marker poking out past the fingers
    part(ctx, [[-6, -4, 1], [30, -4], [36, 0], [30, 4], [-6, 4, 1]], T('#F4F0E8'), { rimW: 1.6 });
    part(ctx, [[26, -4.4, 1], [36, -3], [40, 0], [36, 3], [26, 4.4, 1]], T('#2A6AC8'), { rimW: 1.4 });
  },
  notebook(ctx) {
    part(ctx, [[-14, -30, 1], [16, -32, 1], [18, 24, 1], [-12, 26, 1]], T('#3A4A6A'), { lin: true, rimW: 2.4 });
    ctx.fillStyle = '#F4EEDC'; ctx.fillRect(15, -29, 3, 50);
    stroke(ctx, rgba('#FFCE58', 0.9), 2.4, [[-4, -32], [-4, 25]]);
  },
  scorecard(ctx) { // the verdict paddle, upright: a short handle and a cream card with a red "10"
    part(ctx, [[-3, 6, 1], [3, 6, 1], [3, -26, 1], [-3, -26, 1]], T('#8A5A34'), { rimW: 1.4 });
    part(ctx, [[-26, -70, 1], [26, -70, 1], [28, -24, 1], [-26, -24, 1]], T('#FFF6E4'), { lin: true, rimW: 2.4 });
    ctx.strokeStyle = '#B8283A'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-12, -60); ctx.lineTo(-8, -63); ctx.lineTo(-8, -33); ctx.stroke();
    ell(ctx, 9, -48, 8, 13); ctx.stroke();
  },
  slice(ctx) { // a Nanaimo bar on a small plate: crumb base, custard, a dark glaze
    ell(ctx, 0, -2, 34, 8); ctx.fillStyle = '#F4F0E8'; ctx.fill(); rim(ctx, -35, -11, 70, 18, mix('#F4F0E8', INK, 0.5), 2, 0.2);
    part(ctx, [[-20, -12, 1], [18, -12, 1], [22, -4, 1], [-16, -4, 1]], T('#8A5A34'), { rimW: 1.6 });
    part(ctx, [[-20, -24, 1], [18, -24, 1], [22, -12, 1], [-20, -12, 1]], T('#F4D06A'), { rimW: 1.4 });
    part(ctx, [[-20, -30, 1], [18, -30, 1], [22, -24, 1], [-20, -24, 1]], T('#3A2018'), { rimW: 1.4 });
  },
  cup(ctx) { // a takeaway coffee, upright
    part(ctx, [[-11, -30, 1], [11, -30, 1], [9, 10, 1], [-9, 10, 1]], T('#F4F0E8'), { lin: true, rimW: 2 });
    part(ctx, [[-12, -12, 1], [12, -12, 1], [11, 0, 1], [-11, 0, 1]], T('#B07A4A'), { lin: true, rimW: 1.4 });
    part(ctx, [[-13, -36, 1], [13, -36, 1], [12, -29, 1], [-12, -29, 1]], T('#3A3A44'), { rimW: 1.4 });
  },
  magnet(ctx) { // the horseshoe, opening forward along the arm; steel tips, a red bow
    const red = T('#C8283C');
    ctx.save(); ctx.lineCap = 'butt';
    const arc = (r, c, w) => { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.arc(10, 0, r, Math.PI * 0.5, Math.PI * 1.5); ctx.lineTo(56, -r); ctx.moveTo(10, r); ctx.lineTo(56, r); ctx.stroke(); };
    arc(24, red.shade, 20); arc(24, red.mid, 15); arc(21, rgba(hexOf(red.lit), 0.7), 4);
    for (const y of [-24, 24]) { ctx.fillStyle = roundFill(ctx, 40, y - 10, 24, 20, STEEL); ctx.fillRect(42, y - 10, 20, 20); ctx.strokeStyle = STEEL.rim; ctx.lineWidth = 1.6; ctx.strokeRect(42, y - 10, 20, 20); }
    ctx.restore();
  },
  lantern(ctx) { // a ship's lantern hanging on its bail below the fist; warm glass, no glow (the light model owns light)
    stroke(ctx, '#3A2A20', 3, [[-10, 8], [0, -2], [10, 8]]);
    part(ctx, [[-16, 8, 1], [16, 8, 1], [20, 18, 1], [-20, 18, 1]], BRASS, { rimW: 2 });
    part(ctx, [[-17, 18, 1], [17, 18, 1], [17, 58, 1], [-17, 58, 1]], TRIPLE('#FFE6A0', '#F7B84E', '#B8742E'), { lin: true, rimW: 2 });
    ctx.fillStyle = rgba('#FFF4C8', 0.85); ell(ctx, 0, 38, 4.5, 9); ctx.fill();
    stroke(ctx, '#3A2A20', 3, [[-17, 18], [-17, 58]]); stroke(ctx, '#3A2A20', 3, [[17, 18], [17, 58]]); stroke(ctx, '#3A2A20', 2.4, [[0, 18], [0, 58]]);
    part(ctx, [[-20, 58, 1], [20, 58, 1], [16, 68, 1], [-16, 68, 1]], BRASS, { rimW: 2 });
  },
  setsquare(ctx) { // a pale wooden set square, the right angle at the hand
    ctx.save(); ctx.translate(4, 0);
    smooth(ctx, [[0, -6, 1], [70, -6, 1], [0, -56, 1]]);
    ctx.fillStyle = linFill(ctx, 0, -56, 70, 0, T('#E8C890'), 0.3, 0.8); ctx.fill();
    ctx.strokeStyle = mix('#E8C890', INK, 0.5); ctx.lineWidth = 2; ctx.stroke();
    smooth(ctx, [[14, -16, 1], [40, -16, 1], [14, -34, 1]]); ctx.fillStyle = rgba('#8A5A34', 0.28); ctx.fill(); ctx.strokeStyle = rgba('#8A5A34', 0.7); ctx.lineWidth = 1.4; ctx.stroke();
    ctx.strokeStyle = rgba('#8A5A34', 0.8); ctx.lineWidth = 1.4; ctx.beginPath(); for (let i = 8; i < 66; i += 8) { ctx.moveTo(i, -6); ctx.lineTo(i, i % 16 ? -10 : -13); } ctx.stroke();
    ctx.restore();
  },
  staff(ctx, s, palm) { // Mirage's crescent staff, upright: a pale ash pole and a brass crescent, its foot on the ground
    const py = palm ? palm[1] : 300, foot = Math.min(176, 476 - py), tp = Math.max(-186, 54 - py); // crescent never leaves the frame
    part(ctx, [[-4, foot, 1], [4, foot, 1], [4, tp, 1], [-4, tp, 1]], T('#D8B07A'), { lin: true, rimW: 2 });
    ctx.save(); ctx.translate(0, tp - 20);
    ctx.beginPath(); ctx.arc(0, 0, 26, Math.PI * 0.15, Math.PI * 1.85, false); ctx.arc(8, 0, 20, Math.PI * 1.75, Math.PI * 0.25, true); ctx.closePath();
    ctx.fillStyle = roundFill(ctx, -26, -26, 52, 52, BRASS); ctx.fill(); ctx.strokeStyle = BRASS.rim; ctx.lineWidth = 2; ctx.stroke();
    part(ctx, [[-8, 18, 1], [8, 18, 1], [5, 26, 1], [-5, 26, 1]], BRASS, { rimW: 1.4 });
    ctx.restore();
    // a crimson tassel under the crescent
    stroke(ctx, '#C8283C', 3, [[2, tp + 8], [8, tp + 34]]); stroke(ctx, '#C8283C', 3, [[0, tp + 8], [2, tp + 38]]);
  },
  radio(ctx) { // a handheld radio, upright, antenna up
    part(ctx, [[-10, -34, 1], [10, -34, 1], [11, 14, 1], [-11, 14, 1]], T('#2A2C34'), { lin: true, rimW: 2 });
    stroke(ctx, '#1A1A20', 3.4, [[6, -34], [6, -58]]);
    ctx.fillStyle = '#4A505A'; for (let y = -26; y < -6; y += 5) ctx.fillRect(-6, y, 12, 2.2);
    ctx.fillStyle = '#C8283C'; ctx.fillRect(-7, 0, 5, 5);
  },
  pass(ctx) { // a boarding pass between two fingers: cream with a ticket-red stub
    ctx.save(); ctx.translate(10, -14); ctx.rotate(-0.25);
    part(ctx, [[0, -10, 1], [46, -10, 1], [46, 10, 1], [0, 10, 1]], T('#FFF6E4'), { lin: true, rimW: 1.6 });
    ctx.fillStyle = '#B8283A'; ctx.fillRect(34, -10, 12, 20);
    ctx.setLineDash([2, 2]); stroke(ctx, rgba('#8A7A6A', 0.8), 1.2, [[33, -9], [33, 9]]); ctx.setLineDash([]);
    ctx.fillStyle = rgba('#3A3A44', 0.7); ctx.fillRect(5, -5, 18, 2.4); ctx.fillRect(5, 0, 24, 2.4); ctx.fillRect(5, 5, 12, 2.4);
    ctx.restore();
  },
  tray(ctx) { // a velvet tray held palm up, other people's magnets in rows (seen a little from above)
    ctx.save(); ctx.translate(18, -6);
    part(ctx, [[-44, -8, 1], [44, -8, 1], [48, 6, 1], [-48, 6, 1]], T('#6A1E3A'), { lin: true, rimW: 2 });
    part(ctx, [[-48, 6, 1], [48, 6, 1], [48, 12, 1], [-48, 12, 1]], BRASS, { lin: true, rimW: 1.6 });
    const cols = ['#E8C84A', '#3A8AC8', '#C8283C', '#4AA86A', '#F4F0E8', '#E07A2A'];
    for (let i = 0; i < 6; i++) { const x = -38 + i * 15; part(ctx, [[x - 5, -16, 1], [x + 6, -17, 1], [x + 6, -6, 1], [x - 5, -6, 1]], T(cols[i]), { rimW: 1.2 }); }
    ctx.restore();
  },
  clipboard(ctx) {
    ctx.save(); ctx.translate(14, -10); ctx.rotate(-0.15);
    part(ctx, [[-22, -32, 1], [22, -32, 1], [22, 30, 1], [-22, 30, 1]], T('#A87A4A'), { lin: true, rimW: 2 });
    ctx.fillStyle = '#FFFDF2'; ctx.fillRect(-17, -26, 34, 52);
    ctx.fillStyle = rgba('#3A4A6A', 0.6); for (let y = -16; y < 22; y += 7) ctx.fillRect(-12, y, y % 14 ? 20 : 26, 2);
    part(ctx, [[-9, -36, 1], [9, -36, 1], [9, -26, 1], [-9, -26, 1]], STEEL, { rimW: 1.4 });
    ctx.restore();
  },
  palette(ctx) { // a kidney palette on the thumb, paint dabs
    ctx.save(); ctx.translate(16, 2); ctx.rotate(0.2);
    smooth(ctx, [[-30, -6], [-20, -22], [10, -24], [34, -12], [34, 8], [14, 18], [-12, 16], [-30, 8]]);
    ctx.fillStyle = linFill(ctx, -30, -24, 34, 18, T('#D8B07A'), 0.3, 0.8); ctx.fill(); rim(ctx, -31, -25, 66, 44, mix('#D8B07A', INK, 0.5), 2, 0.2);
    for (const [x, y, c] of [[-18, -8, '#E8C84A'], [-6, -15, '#C8283C'], [8, -15, '#3A6AC8'], [22, -6, '#F4F0E8'], [20, 7, '#4AA86A']]) { ell(ctx, x, y, 5.2, 4); ctx.fillStyle = c; ctx.fill(); }
    ell(ctx, -16, 8, 5, 4); ctx.fillStyle = mix('#D8B07A', INK, 0.4); ctx.fill();
    ctx.restore();
  },
  brush(ctx) {
    part(ctx, [[-8, -2.4, 1], [40, -2.4, 1], [40, 2.4, 1], [-8, 2.4, 1]], T('#8A3A2A'), { rimW: 1.2 });
    part(ctx, [[40, -3.4, 1], [46, -3.6, 1], [46, 3.6, 1], [40, 3.4, 1]], STEEL, { rimW: 1 });
    part(ctx, [[46, -3.6], [56, -2], [60, 0], [56, 2], [46, 3.6]], T('#E8C84A'), { rimW: 1 });
  },
  knight(ctx) { // a black chess knight, upright between finger and thumb
    ctx.save(); ctx.translate(0, -26); ctx.scale(1.6, 1.6);
    smooth(ctx, [[-10, 14, 1], [10, 14, 1], [8, 4], [6, -6], [12, -10], [8, -22], [-4, -26], [-12, -16], [-6, -4], [-8, 4]]);
    ctx.fillStyle = roundFill(ctx, -12, -26, 24, 40, T('#2A2630')); ctx.fill(); rim(ctx, -13, -27, 26, 42, INK, 1.6, 0.2);
    ctx.restore();
  },
  espresso(ctx) { // a small cup on a saucer, upright
    ell(ctx, 0, 2, 18, 4.4); ctx.fillStyle = '#F4F0E8'; ctx.fill(); rim(ctx, -19, -3, 38, 10, mix('#F4F0E8', INK, 0.5), 1.4, 0.2);
    part(ctx, [[-10, -16, 1], [10, -16, 1], [8, 0, 1], [-8, 0, 1]], T('#F4F0E8'), { rimW: 1.4 });
    ctx.strokeStyle = mix('#F4F0E8', INK, 0.4); ctx.lineWidth = 2.4; ctx.beginPath(); ctx.arc(12, -9, 5, -1.2, 1.2); ctx.stroke();
    ell(ctx, 0, -16, 10, 2.4); ctx.fillStyle = '#4A2A1A'; ctx.fill();
  },
  map(ctx) { // a road map held open, upside down
    ctx.save(); ctx.translate(18, -18); ctx.rotate(0.12);
    part(ctx, [[-30, -24, 1], [30, -26, 1], [32, 22, 1], [-28, 24, 1]], T('#F4ECD2'), { lin: true, rimW: 1.6 });
    stroke(ctx, rgba('#8A7A5A', 0.7), 1.2, [[0, -25], [1, 23]]); stroke(ctx, rgba('#8A7A5A', 0.5), 1.2, [[-29, 0], [31, -1]]);
    curve(ctx, '#3A8AC8', 3, [-24, 14], [-2, -4], [24, 10]); curve(ctx, '#C8483C', 2.2, [-20, -18], [4, -8], [26, -20]);
    ctx.fillStyle = '#4AA86A'; ell(ctx, 12, 12, 6, 4); ctx.fill();
    ctx.restore();
  },
  cone(ctx) { // a "borrowed" traffic cone, held by its top
    ctx.save(); ctx.translate(0, 6);
    part(ctx, [[-6, -6, 1], [6, -6, 1], [24, 64, 1], [-24, 64, 1]], T('#F07818'), { lin: true, rimW: 2 });
    ctx.save(); smooth(ctx, [[-6, -6, 1], [6, -6, 1], [24, 64, 1], [-24, 64, 1]]); ctx.clip();
    ctx.fillStyle = '#F8F4EA'; ctx.fillRect(-30, 14, 60, 9); ctx.fillRect(-30, 36, 60, 9); ctx.restore();
    part(ctx, [[-32, 62, 1], [32, 62, 1], [32, 70, 1], [-32, 70, 1]], T('#2A2A30'), { rimW: 1.6 });
    ctx.restore();
  },
  bigcam(ctx, s) { camera(ctx, 6, 0, 0, 1, 1.05, 46); void s; },
  wands(ctx) { // an airport marshalling wand, held like a baton (Team Layover)
    part(ctx, [[-6, -5, 1], [4, -5, 1], [4, 5, 1], [-6, 5, 1]], T('#2A2A30'), { rimW: 1.2 });
    part(ctx, [[4, -6, 1], [62, -4.4], [66, 0], [62, 4.4], [4, 6, 1]], T('#F07818'), { lin: true, rimW: 1.8 });
    ctx.fillStyle = '#F8F4EA'; ctx.fillRect(40, -5, 6, 10);
  },
  stamp(ctx) { // Lay's red rubber stamp, upright
    part(ctx, [[-6, -30, 1], [6, -30, 1], [6, -6, 1], [-6, -6, 1]], T('#5A3A2A'), { rimW: 1.4 });
    ell(ctx, 0, -32, 9, 6); ctx.fillStyle = roundFill(ctx, -9, -38, 18, 12, T('#6A4A3A')); ctx.fill();
    part(ctx, [[-16, 6, 1], [16, 6, 1], [16, 14, 1], [-16, 14, 1]], T('#B8283A'), { rimW: 1.4 });
  },
  coil(ctx) { // a coil of rope held at the hip
    for (let i = 0; i < 3; i++) { ctx.strokeStyle = i % 2 ? '#C8A060' : '#B08848'; ctx.lineWidth = 6; ell(ctx, 6, 8 + i * 3, 24 - i * 2, 30 - i * 3, 0.3); ctx.stroke(); }
  },
};
const UPRIGHT = new Set(['tray', 'scorecard', 'slice', 'cup', 'lantern', 'staff', 'radio', 'knight', 'espresso', 'stamp', 'cone', 'coil']);
/** Draw prop `kind` in the hand at wrist `wr` (forearm from `el`), facing s. */
function heldProp(ctx, kind, el, wr, s) {
  const fn = PROPS[kind];
  if (!fn) return;
  const a = ang(el, wr), palm = [wr[0] + Math.cos(a) * 12, wr[1] + Math.sin(a) * 12];
  ctx.save(); ctx.translate(palm[0], palm[1]);
  if (UPRIGHT.has(kind)) { ctx.scale(s, 1); fn(ctx, s, palm); }
  else { ctx.rotate(a); ctx.scale(1, Math.cos(a) * s >= 0 ? s : -s); fn(ctx, s); }
  ctx.restore();
}

// ── headwear the speech bust does not carry (head units, origin at the head centre) ──
// drawHeadHD trims the hair for any hat it does not know, so these sit on a cropped head.
const HATS = {
  captain(ctx, s, h) { // a peaked cap: crown, band, a dark visor, a brass badge
    const X = (x) => s * x;
    ctx.fillStyle = occlusion(ctx, X(-20), -24, X(36), -24, 9, 0.34); ctx.fillRect(-48, -24, 96, 9);
    part(ctx, [[X(-48), -30, 1], [X(-58), -52], [X(-42), -70], [X(-6), -78], [X(32), -74], [X(54), -58], [X(46), -32, 1]], T(h.top), { rimW: 3 });
    part(ctx, [[X(-48), -38, 1], [X(46), -40, 1], [X(45), -22, 1], [X(-48), -20, 1]], T(h.band), { lin: true, rimW: 2.4 });
    if (h.braid) stroke(ctx, h.braid, 2.4, [[X(-46), -36], [X(44), -38]]);
    smooth(ctx, [[X(12), -26], [X(46), -27], [X(66), -19], [X(60), -12], [X(22), -15]]);
    ctx.fillStyle = linFill(ctx, 0, -27, 0, -12, T(h.visor || '#14161E'), 0.3, 0.6); ctx.fill();
    part(ctx, [[X(12), -54, 1], [X(24), -56, 1], [X(26), -44, 1], [X(18), -40], [X(10), -44, 1]], BRASS, { rimW: 1.6 });
  },
  toque(ctx, s, h) { // the judge's chef's toque: a band and three soft lobes
    const X = (x) => s * x, w = T(h.top || '#FFFFFF');
    ctx.fillStyle = occlusion(ctx, X(-20), -22, X(36), -22, 7, 0.26); ctx.fillRect(-48, -22, 96, 7);
    part(ctx, [[X(-44), -48, 1], [X(40), -50, 1], [X(40), -30, 1], [X(-44), -28, 1]], w, { rimW: 2.4 });
    blob(ctx, X(-28), -66, 22, 22, w, { rimW: 2.4 }); blob(ctx, X(20), -66, 22, 21, w, { rimW: 2.4 }); blob(ctx, X(-4), -76, 26, 24, w, { rimW: 2.6 });
    ctx.strokeStyle = rgba(hexOf(w.shade), 0.7); ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(X(-14), -54); ctx.quadraticCurveTo(X(-12), -70, X(-18), -84); ctx.moveTo(X(10), -54); ctx.quadraticCurveTo(X(12), -70, X(6), -86); ctx.stroke();
    part(ctx, [[X(-46), -34, 1], [X(42), -36, 1], [X(42), -22, 1], [X(-46), -20, 1]], w, { lin: true, rimW: 2.4 });
  },
  beret(ctx, s, h) {
    const X = (x) => s * x;
    ctx.fillStyle = occlusion(ctx, X(-20), -30, X(36), -30, 8, 0.3); ctx.fillRect(-48, -30, 96, 8);
    part(ctx, [[X(-54), -30], [X(-62), -46], [X(-36), -64], [X(6), -68], [X(38), -58], [X(44), -40], [X(22), -34], [X(-18), -30]], T(h.top), { rimW: 3 });
    ctx.strokeStyle = rgba(hexOf(T(h.top).shade), 0.8); ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(X(-50), -34); ctx.quadraticCurveTo(X(-6), -28, X(40), -38); ctx.stroke();
    blob(ctx, X(-6), -70, 4, 4, T(h.top), { rimW: 1.4 });
  },
  panama(ctx, s, h) {
    const X = (x) => s * x, st = T(h.top);
    ctx.fillStyle = occlusion(ctx, X(-20), -26, X(36), -26, 10, 0.32); ctx.fillRect(-48, -26, 96, 10);
    part(ctx, [[X(-36), -32, 1], [X(-40), -56], [X(-22), -72], [X(16), -72], [X(34), -58], [X(32), -32, 1]], st, { rimW: 2.6 });
    curve(ctx, rgba(hexOf(st.shade), 0.8), 2, [X(-20), -70], [X(-4), -62], [X(14), -70]);
    part(ctx, [[X(-38), -44, 1], [X(34), -46, 1], [X(33), -32, 1], [X(-38), -31, 1]], T(h.band), { lin: true, rimW: 1.8 });
    smooth(ctx, [[X(-70), -24], [X(-48), -38], [X(0), -40], [X(50), -36], [X(70), -22], [X(34), -24], [X(-30), -22]]);
    ctx.fillStyle = linFill(ctx, 0, -40, 0, -20, st, 0.35, 0.65); ctx.fill(); rim(ctx, -71, -41, 142, 21, st.rim, 2.2, 0.3);
  },
  flatcap(ctx, s, h) {
    const X = (x) => s * x;
    ctx.fillStyle = occlusion(ctx, X(-20), -24, X(36), -24, 8, 0.3); ctx.fillRect(-48, -24, 96, 8);
    part(ctx, [[X(-48), -22, 1], [X(-52), -44], [X(-34), -62], [X(6), -66], [X(40), -52], [X(48), -34], [X(42), -26, 1]], T(h.top), { rimW: 3 });
    smooth(ctx, [[X(18), -30], [X(50), -32], [X(64), -24], [X(56), -19], [X(24), -22]]);
    ctx.fillStyle = linFill(ctx, 0, -32, 0, -18, T(h.top), 0.3, 0.6); ctx.fill();
    curve(ctx, rgba(hexOf(T(h.top).shade), 0.7), 1.8, [X(-36), -56], [X(0), -48], [X(34), -36]);
  },
  aero(ctx, s, h) { // the racer's low teardrop helmet, tail swept back, vents and a strap
    const X = (x) => s * x, t = T(h.top);
    ctx.fillStyle = occlusion(ctx, X(-20), -22, X(36), -22, 8, 0.3); ctx.fillRect(-48, -22, 96, 8);
    stroke(ctx, '#1A1A24', 2.6, [[X(-30), -16], [X(-24), 18], [X(-6), 44]]);
    part(ctx, [[X(46), -24], [X(42), -48], [X(16), -66], [X(-26), -66], [X(-64), -50], [X(-90), -32], [X(-64), -26], [X(-48), -20], [X(-8), -26]], t, { rimW: 3 });
    ctx.fillStyle = '#F8F4EA'; smooth(ctx, [[X(-60), -48], [X(-20), -62], [X(16), -62], [X(-18), -56], [X(-56), -42]]); ctx.fill();
    ctx.fillStyle = '#1A1A24'; for (const x of [-30, -8, 14]) { smooth(ctx, [[X(x), -48, 1], [X(x + 12), -50, 1], [X(x + 10), -44, 1], [X(x - 2), -42, 1]]); ctx.fill(); }
  },
  guardian(ctx, s, h) { // a climbing helmet with a raised gold visor
    const X = (x) => s * x;
    ctx.fillStyle = occlusion(ctx, X(-20), -20, X(36), -20, 9, 0.3); ctx.fillRect(-48, -20, 96, 9);
    stroke(ctx, '#2A2A30', 2.6, [[X(-34), -18], [X(-28), 16], [X(-8), 42]]);
    part(ctx, [[X(-52), -18, 1], [X(-52), -46], [X(-34), -68], [X(0), -74], [X(32), -66], [X(46), -44], [X(46), -22, 1]], T(h.top), { rimW: 3 });
    curve(ctx, rgba(hexOf(T(h.top).shade), 0.7), 2, [X(-30), -66], [X(-14), -44], [X(-12), -22]);
    part(ctx, [[X(-6), -40], [X(46), -42], [X(58), -32], [X(48), -24], [X(-2), -26]], TRIPLE('#FFF0A8', '#F2C23E', '#A8741C'), { lin: true, rimW: 2.2 });
  },
  hoodBack(ctx, s, h) { // behind the head: the hood's volume
    const X = (x) => s * x;
    part(ctx, [[X(-30), -64], [X(-64), -44], [X(-74), 0], [X(-62), 48], [X(-30), 66], [X(10), 56], [X(30), 30], [X(38), -36], [X(10), -64]], T(h.top), { rimW: 3 });
  },
  hood(ctx, s, h) { // the hood's edge framing the face, lining showing on the inner lip
    const X = (x) => s * x, t = T(h.top);
    smooth(ctx, [[X(-50), 42], [X(-60), 0], [X(-56), -44], [X(-20), -70], [X(24), -66], [X(46), -40], [X(40), -30], [X(22), -50], [X(-14), -56], [X(-42), -34], [X(-46), 4], [X(-36), 40]]);
    ctx.fillStyle = roundFill(ctx, -60, -70, 110, 112, t); ctx.fill(); rim(ctx, -61, -71, 112, 114, t.rim, 2.6, 0.2);
    if (h.lining) curve(ctx, h.lining, 3.4, [X(-40), 36], [X(-48), -40], [X(30), -50]);
  },
  bun(ctx, s, h) { // behind the head: silver hair pinned up, a dark pin through it
    const X = (x) => s * x, t = T(h.top);
    blob(ctx, X(-44), -14, 20, 19, t, { rimW: 2.4 });
    curve(ctx, rgba(hexOf(t.shade), 0.7), 1.8, [X(-58), -20], [X(-46), -2], [X(-30), -10]);
    curve(ctx, rgba(hexOf(t.shade), 0.6), 1.6, [X(-56), -26], [X(-40), -30], [X(-30), -20]);
    stroke(ctx, '#2A2A34', 2.6, [[X(-58), -30], [X(-36), -2]]);
  },
  wild(ctx, s, h) { // behind the head: the Magnetist's silver hair standing off the skull
    const X = (x) => s * x, t = T(h.top);
    for (const [x, y, r, a] of [[-50, -36, 16, -2.4], [-38, -58, 16, -2.0], [-12, -66, 16, -1.6], [16, -60, 14, -1.1], [-58, -10, 14, -2.9], [-54, 14, 12, 2.8]]) {
      const tip = [X(x + Math.cos(a) * r * 1.6), y + Math.sin(a) * r * 1.6];
      part(ctx, [[X(x - 10), y + 8], [X(x + 10), y + 6], tip], t, { rimW: 2 });
      blob(ctx, X(x), y, r * 0.9, r * 0.8, t, { rimW: 2 });
    }
  },
  flattop(ctx, s, h) { // Lay: a squared flat-top
    const X = (x) => s * x, t = T(h.top);
    part(ctx, [[X(-44), -20], [X(-48), -50, 1], [X(-36), -66, 1], [X(22), -68, 1], [X(36), -58, 1], [X(38), -30], [X(18), -36], [X(-20), -30]], t, { rimW: 2.6 });
    ctx.strokeStyle = rgba(hexOf(t.lit), 0.4); ctx.lineWidth = 1.4; ctx.beginPath(); for (let x = -30; x < 30; x += 8) { ctx.moveTo(X(x), -64); ctx.lineTo(X(x + 2), -56); } ctx.stroke();
  },
  headset(ctx, s) { // an earpiece and a boom to the mouth
    const X = (x) => s * x;
    curve(ctx, '#1A1A22', 3, [X(-20), 10], [X(-6), 40], [X(18), 34]);
    blob(ctx, X(-21), 4, 9, 11, T('#2A2C34'), { rimW: 1.8 });
    blob(ctx, X(19), 34, 3.6, 3, T('#2A2C34'), { rimW: 1.2 });
  },
  loupe(ctx, s) { // a jeweller's loupe screwed into the near eye
    const X = (x) => s * x;
    ell(ctx, X(4), 4, 13, 13); ctx.fillStyle = '#1A1A20'; ctx.fill();
    ell(ctx, X(4), 4, 10, 10); ctx.fillStyle = rgba('#86A9C8', 0.5); ctx.fill();
    ell(ctx, X(4), 4, 13, 13); ctx.strokeStyle = BRASS.mid; ctx.lineWidth = 2; ctx.stroke();
  },
  pencil(ctx, s) { // a carpenter's pencil behind the ear
    const X = (x) => s * x;
    ctx.save(); ctx.translate(X(-22), -8); ctx.rotate(-0.9 * s);
    part(ctx, [[-16, -2.6, 1], [14, -2.6, 1], [20, 0], [14, 2.6, 1], [-16, 2.6, 1]], T('#E8C84A'), { rimW: 1 });
    ctx.restore();
  },
};

// ── garments ───────────────────────────────────────────────────────────
/** Neck base collar (gate-1 07): a band whose near end comes 5 A forward over the joint. */
function collar(ctx, J, s, t, style) {
  const nk = J.neck, X = (dx) => s * dx;
  if (style === 'none') return;
  if (style === 'shirt') { // two shirt points either side of the opening
    part(ctx, [[nk[0] - X(27), nk[1] - 2], [nk[0] - X(6), nk[1] + 10], [nk[0] + X(2), nk[1] + 26, 1], [nk[0] - X(16), nk[1] + 18], [nk[0] - X(30), nk[1] + 8]], t, { rimW: 2 });
    part(ctx, [[nk[0] + X(20), nk[1] - 4], [nk[0] + X(6), nk[1] + 10], [nk[0] + X(4), nk[1] + 24, 1], [nk[0] + X(20), nk[1] + 14], [nk[0] + X(26), nk[1] + 4]], t, { rimW: 2 });
    return;
  }
  if (style === 'stand') { // a jacket's stand collar
    part(ctx, [[nk[0] - X(29), nk[1] - 8], [nk[0] - X(31), nk[1] + 10], [nk[0] - X(4), nk[1] + 18], [nk[0] + X(22), nk[1] + 10], [nk[0] + X(22), nk[1] - 6], [nk[0] + X(4), nk[1] + 2], [nk[0] - X(14), nk[1] + 2]], t, { rimW: 2.4 });
    return;
  }
  if (style === 'hood') { // a hoodie's hood bunched behind the neck
    part(ctx, [[nk[0] - X(44), nk[1] - 4], [nk[0] - X(34), nk[1] - 22], [nk[0] - X(6), nk[1] - 14], [nk[0] + X(24), nk[1] + 2], [nk[0] + X(18), nk[1] + 18], [nk[0] - X(10), nk[1] + 20], [nk[0] - X(40), nk[1] + 14]], t, { rimW: 2.6 });
    stroke(ctx, '#F4F0E8', 2, [[nk[0] + X(4), nk[1] + 16], [nk[0] + X(6), nk[1] + 40]]); stroke(ctx, '#F4F0E8', 2, [[nk[0] + X(14), nk[1] + 14], [nk[0] + X(18), nk[1] + 36]]);
    return;
  }
  // crew: a ribbed band, near end brought forward
  smooth(ctx, [[nk[0] - X(29), nk[1] - 1], [nk[0] - X(4), nk[1] + 16], [nk[0] + X(20), nk[1] + 3], [nk[0] + X(21), nk[1] + 9], [nk[0] - X(4), nk[1] + 23], [nk[0] - X(31), nk[1] + 7]]);
  ctx.fillStyle = linFill(ctx, nk[0] - 30, nk[1], nk[0] + 30, nk[1] + 20, t, 0.3, 0.8); ctx.fill();
  rim(ctx, nk[0] - 32, nk[1] - 2, 64, 26, t.rim, 1.8, 0.2);
}
/** The neck, drawn before the garment so the collar buries its base (gate-1 07). */
function neck(ctx, F, J, s) {
  const nk = J.neck, X = (dx) => s * dx;
  const pts = [[nk[0] - X(22), nk[1] - 24], [nk[0] + X(16), nk[1] - 24], [nk[0] + X(18), nk[1] + 14], [nk[0] - X(2), nk[1] + 20], [nk[0] - X(24), nk[1] + 12]];
  smooth(ctx, pts); ctx.fillStyle = linFill(ctx, nk[0] - 24, 0, nk[0] + 18, 0, F.skin, 0.25, 0.7); ctx.fill();
  // only the two sides carry the rim; the base runs on under the collar, no closed line
  ctx.strokeStyle = rgba(hexOf(F.skin.rim), 0.8); ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(nk[0] - X(22), nk[1] - 20); ctx.quadraticCurveTo(nk[0] - X(25), nk[1] - 2, nk[0] - X(24), nk[1] + 8); ctx.stroke();
  // the jaw's shade over the upper 10 A
  ctx.save(); smooth(ctx, pts); ctx.clip();
  ctx.fillStyle = occlusion(ctx, nk[0] - 24, nk[1] - 24, nk[0] + 18, nk[1] - 24, 12, 0.42, 0, 1); ctx.fillRect(nk[0] - 26, nk[1] - 26, 46, 14);
  ctx.restore();
}
/** One broken 2 A seam where the neck enters the collar (gate-1 07). */
function neckSeam(ctx, F, J, s, dy = 6) {
  const nk = J.neck, X = (dx) => s * dx, c = rgba(hexOf(F.skin.shade), 0.75);
  curve(ctx, c, 2, [nk[0] - X(20), nk[1] + dy - 2], [nk[0] - X(12), nk[1] + dy + 3], [nk[0] - X(3), nk[1] + dy + 4]);
  curve(ctx, c, 2, [nk[0] + X(4), nk[1] + dy + 3], [nk[0] + X(11), nk[1] + dy + 1], [nk[0] + X(16), nk[1] + dy - 3]);
}
function bodyPath(J, s, hemY) {
  const { nS, fS, hip, chest } = J;
  const back = s > 0 ? nS : fS, front = s > 0 ? fS : nS;
  return [
    [back[0] - 4, back[1] + 2], [back[0] + 8, back[1] - 12], [(nS[0] + fS[0]) / 2, Math.min(nS[1], fS[1]) - 18], [front[0] - 6, front[1] - 12], [front[0] + 6, front[1] + 4],
    [front[0] + 2, chest[1] + 30], [hip[0] + 44, hemY - 10], [hip[0] + 40, hemY, 1], [hip[0] - 42, hemY, 1], [hip[0] - 46, hemY - 10], [back[0] - 2, chest[1] + 30],
  ];
}
/** A long coat's skirt: two flaps split between the knees, drawn over the legs. */
function coatSkirt(ctx, G, J, s, hemY, t) {
  const { hip, nK, fK } = J;
  const backK = s > 0 ? (nK[0] < fK[0] ? nK : fK) : (nK[0] > fK[0] ? nK : fK);
  const frontK = backK === nK ? fK : nK;
  const mid = (nK[0] + fK[0]) / 2 + s * 6, flare = G.flare || 10;
  const top = hip[1] - 8;
  const backFlap = [[hip[0] - s * 48, top, 1], [mid - s * 2, top, 1], [mid - s * 6, hemY, 1], [backK[0] - s * (30 + flare), hemY + 4, 1]];
  const frontFlap = [[mid - s * 4, top, 1], [hip[0] + s * 46, top, 1], [frontK[0] + s * (30 + flare), hemY - 2, 1], [mid + s * 4, hemY - 6, 1]];
  for (const fl of [backFlap, frontFlap]) part(ctx, fl, t, { linY: true, rimW: 3 });
  ctx.strokeStyle = rgba(hexOf(t.shade), 0.6); ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(lerp(backFlap[0], backFlap[3], 0.3)[0] + s * 16, top + 30); ctx.quadraticCurveTo(backK[0] - s * 8, (top + hemY) / 2, backK[0] - s * 14, hemY - 4); ctx.stroke();
  if (G.trim) { stroke(ctx, G.trim, 3, [frontFlap[2], frontFlap[3]]); stroke(ctx, G.trim, 3, [backFlap[2], backFlap[3]]); stroke(ctx, G.trim, 3, [frontFlap[3], frontFlap[0]]); }
}
/** A cape behind the body (Gorge Guardian, Atlas Mirage), lining on the front edge. */
function capeBack(ctx, G, J, s) {
  const { nS, fS, hip } = J, c = G.cape;
  const back = s > 0 ? nS : fS, front = s > 0 ? fS : nS;
  const hemY = hip[1] + (c.len || 150);
  const sway = c.sway || 0, wd = c.wide || 0;
  const pts = [[back[0] - s * 6, back[1] - 10], [front[0] + s * 6, front[1] - 10], [front[0] + s * 18, hip[1] - 20], [hip[0] + s * 52 + sway * 0.4, hemY - 6], [hip[0] - s * 30 + sway, hemY + 6], [back[0] - s * (52 + wd) + sway * 1.4, hemY - 10], [back[0] - s * (40 + wd * 0.8) + sway, hip[1] - 30], [back[0] - s * (18 + wd * 0.5), back[1] + 20]];
  if (c.lining) { part(ctx, pts.map(([x, y]) => [x - s * 7, y + 2]), T(c.lining), { linY: true, rimW: 2 }); }
  part(ctx, pts, T(c.main), { linY: true, rimW: 3 });
  ctx.strokeStyle = rgba(hexOf(T(c.main).shade), 0.65); ctx.lineWidth = 2.4;
  ctx.beginPath(); for (const f of [0.3, 0.62]) { const a = lerp(pts[6], pts[1], f); ctx.moveTo(a[0], a[1] + 20); ctx.quadraticCurveTo(a[0] - s * 10 + sway * 0.6, (a[1] + hemY) / 2, a[0] - s * 18 + sway, hemY - 12); } ctx.stroke();
}
/** A scarf wrapped at the neck, its tails hanging (or flying back on gather/follow). */
function scarf(ctx, J, s, col, fly = 0, long = 1) {
  const t = T(col), nk = J.neck, X = (dx) => s * dx;
  part(ctx, [[nk[0] - X(32), nk[1] - 6], [nk[0] + X(24), nk[1] - 6], [nk[0] + X(26), nk[1] + 12], [nk[0] - X(4), nk[1] + 22], [nk[0] - X(34), nk[1] + 12]], t, { lin: true, rimW: 2.4 });
  const root = [nk[0] - X(18), nk[1] + 14], L = 120 * long;
  const tip = [root[0] - X(60 * fly) + X(4), root[1] + L * (1 - 0.55 * fly)];
  const mid = [root[0] - X(30 * fly) + X(14), root[1] + L * 0.5 - 20 * fly];
  part(ctx, [root, [root[0] + X(18), root[1] + 4], [mid[0] + X(14), mid[1]], [tip[0] + X(10), tip[1]], [tip[0] - X(8), tip[1] + 4], [mid[0] - X(6), mid[1] + 4]], t, { linY: true, rimW: 2.4 });
  ctx.fillStyle = t.shade; for (let i = 0; i < 4; i++) { const p = lerp([tip[0] - X(8), tip[1] + 4], [tip[0] + X(10), tip[1]], i / 3); ctx.fillRect(p[0] - 1, p[1], 2.4, 7); }
}

function torso(ctx, F, J, s, G) {
  const X = (dx) => s * dx;
  const { nS, fS, hip, chest } = J;
  const V = F.vest, Tt = F.shirt;
  const back = s > 0 ? nS : fS, front = s > 0 ? fS : nS; // leftmost / rightmost shoulders on screen
  const kind = G.kind;
  const hemY = hip[1] + (kind === 'wetsuit' || kind === 'jersey' ? 6 : 14);
  const body = bodyPath(J, s, hemY);
  if (kind === 'vest') {
    part(ctx, body, Tt, { rimW: 4 });
    collar(ctx, J, s, Tt, 'crew');
    ctx.strokeStyle = rgba(hexOf(Tt.shade), 0.55); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(chest[0] - X(4), chest[1] + 10); ctx.quadraticCurveTo(chest[0] + X(6), chest[1] + 40, chest[0] + X(2), chest[1] + 70); ctx.stroke();
    // the vest: two front panels; the near one (viewer side) wide, the far one narrow past the opening
    const op = chest[0] + X(10);
    const nearP = [[nS[0] + X(4), nS[1] - 8], [nS[0] + X(24), nS[1] - 12], [op - X(14), chest[1] + 10], [op - X(10), hemY - 4], [hip[0] - X(46), hemY - 2, 1], [hip[0] - X(48), hemY - 14], [nS[0] - X(6), chest[1] + 30], [nS[0] - X(6), nS[1] + 8]];
    const farP = [[fS[0] - X(18), fS[1] - 12], [fS[0] - X(4), fS[1] - 6], [fS[0] + X(6), fS[1] + 6], [fS[0] + X(4), chest[1] + 34], [hip[0] + X(44), hemY - 12], [hip[0] + X(40), hemY, 1], [op + X(10), hemY - 2, 1], [op + X(8), chest[1] + 20]];
    const all = [...nearP, ...farP], xs = all.map((p) => p[0]), ys = all.map((p) => p[1]);
    const bx = Math.min(...xs), by = Math.min(...ys), bw = Math.max(...xs) - bx, bh = Math.max(...ys) - by;
    const g = roundFill(ctx, bx, by, bw, bh, V);
    for (const pts of [nearP, farP]) { smooth(ctx, pts); ctx.fillStyle = g; ctx.fill(); rim(ctx, bx - 1, by - 1, bw + 2, bh + 2, V.rim, 3.4, 0.15); }
    ctx.strokeStyle = rgba(hexOf(V.shade), 0.75); ctx.lineWidth = 2;
    const pk = [hip[0] - X(30), hemY - 44];
    ctx.beginPath(); ctx.moveTo(pk[0] - 14, pk[1]); ctx.lineTo(pk[0] + 14, pk[1]); ctx.moveTo(pk[0] - 14, pk[1] + 22); ctx.lineTo(pk[0] - 14, pk[1]); ctx.stroke();
    ctx.setLineDash([3, 4]); ctx.strokeStyle = rgba(mix(V.mid, '#FFF2DE', 0.4), 0.7); ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(op - X(12), chest[1] + 14); ctx.lineTo(op - X(8), hemY - 8); ctx.stroke(); ctx.setLineDash([]);
    ctx.strokeStyle = rgba(hexOf(V.shade), 0.55); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(nS[0] + X(2), chest[1] + 26); ctx.quadraticCurveTo(nS[0] + X(16), chest[1] + 36, nS[0] + X(18), chest[1] + 56); ctx.stroke();
    return { hemY, body };
  }
  if (kind === 'wetsuit') {
    // a fitted wetsuit: one form, a seafoam chest band, the zip cord
    part(ctx, body, V, { rimW: 4 });
    collar(ctx, J, s, V, 'crew');
    const band = [[back[0] - 2, chest[1] - 6], [front[0] + 4, chest[1] - 8], [front[0] + 4, chest[1] + 12], [back[0] - 2, chest[1] + 14]];
    smooth(ctx, band.map((p) => [...p, 1])); ctx.fillStyle = rgba(hexOf(Tt.mid), 0.9); ctx.fill();
    ctx.strokeStyle = F.belt && /^#/.test(F.belt) ? F.belt : '#A8F4E0'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(back[0], chest[1] + 22); ctx.lineTo(front[0] + 2, chest[1] + 20); ctx.stroke();
    ctx.strokeStyle = rgba(hexOf(V.shade), 0.6); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(chest[0] + X(10), chest[1] + 36); ctx.quadraticCurveTo(chest[0] + X(2), chest[1] + 66, chest[0] + X(12), hemY - 10); ctx.stroke();
    ctx.strokeStyle = rgba(hexOf(V.shade), 0.8); ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(back[0] + 2, chest[1] + 64); ctx.quadraticCurveTo(chest[0], chest[1] + 70, front[0] - 2, chest[1] + 63); ctx.stroke();
    ctx.strokeStyle = '#0A2A30'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(J.neck[0] - X(24), J.neck[1] + 8); ctx.quadraticCurveTo(J.neck[0] - X(40), J.neck[1] + 40, J.neck[0] - X(34), J.neck[1] + 70); ctx.stroke();
    return { hemY, body };
  }
  // ── every other garment: one silhouette, then the opening, collar, trims ──
  const M = T(G.main), I = T(G.inner || '#F4F0E8');
  part(ctx, body, M, { rimW: 4 });
  const nk = J.neck;
  const clip = () => { ctx.save(); smooth(ctx, body); ctx.clip(); };
  if (G.stripes) { // horizontal bands (a Breton jersey, a striped shirt)
    clip(); ctx.fillStyle = rgba(hexOf(G.stripes), 0.92);
    for (let y = chest[1] - 22; y < hemY; y += G.stripeGap || 17) ctx.fillRect(chest[0] - 80, y, 160, G.stripeW || 7);
    ctx.restore();
  }
  if (G.hivis) { // a hi-vis tabard over the shirt: panels in the vest colour, two reflective bands
    const H = T(G.hivis);
    const op = chest[0] + X(12);
    const panel = [[back[0] + X(6), back[1] - 8], [nk[0] - X(12), nk[1] + 4], [op, chest[1] + 30], [op + X(4), hemY - 2, 1], [hip[0] - X(44), hemY - 2, 1], [back[0] - X(2), chest[1] + 30]];
    const panel2 = [[nk[0] + X(14), nk[1] + 2], [front[0] - X(6), front[1] - 8], [front[0] + X(4), chest[1] + 30], [hip[0] + X(42), hemY - 2, 1], [op + X(10), hemY - 2, 1], [op + X(8), chest[1] + 30]];
    for (const pp of [panel, panel2]) part(ctx, pp, H, { rimW: 3 });
    clip(); ctx.fillStyle = rgba('#E8ECEF', 0.95);
    for (const y of [chest[1] + 26, chest[1] + 60]) { ctx.fillRect(chest[0] - 80, y, 160, 7); }
    ctx.restore();
    if (G.piping) { stroke(ctx, G.piping, 2.4, [panel[1], panel[2], panel[3]]); stroke(ctx, G.piping, 2.4, [panel2[0], panel2[5], panel2[4]]); }
  }
  const open = G.open || 'none';
  if (open === 'v' || open === 'wide') {
    const vBot = open === 'v' ? [chest[0] + X(8), chest[1] + (G.vDepth || 34)] : null;
    const inner = open === 'v'
      ? [[nk[0] - X(16), nk[1] + 2], [nk[0] + X(18), nk[1] + 2], vBot]
      : [[nk[0] - X(16), nk[1] + 2], [nk[0] + X(18), nk[1] + 2], [chest[0] + X(22), hemY - 2], [chest[0] + X(4), hemY - 2]];
    part(ctx, inner, I, { lin: true, rimW: 2 });
    if (G.tie) part(ctx, [[nk[0] + X(2), nk[1] + 12], [nk[0] + X(10), nk[1] + 12], [chest[0] + X(12), chest[1] + 28], [chest[0] + X(7), chest[1] + 34], [chest[0] + X(2), chest[1] + 28]], T(G.tie), { rimW: 1.6 });
    collar(ctx, J, s, I, G.shirtCollar === false ? 'none' : 'shirt');
    if (G.lapels) { // lapels folded back along the opening
      const L = { ...M, mid: mix(M.mid, M.shade, 0.25) };
      const bot = open === 'v' ? vBot : [chest[0] + X(10), chest[1] + 40];
      part(ctx, [[nk[0] - X(16), nk[1] + 2], [nk[0] - X(30), nk[1] + 12], [nk[0] - X(24), nk[1] + 34], [bot[0] - X(2), bot[1]]], L, { rimW: 2.2 });
      part(ctx, [[nk[0] + X(18), nk[1] + 2], [nk[0] + X(30), nk[1] + 14], [nk[0] + X(26), nk[1] + 30], [bot[0] + X(2), bot[1]]], L, { rimW: 2.2 });
    }
    if (open === 'wide') { // the open front's edges
      ctx.strokeStyle = rgba(hexOf(M.rim), 0.8); ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(nk[0] - X(16), nk[1] + 4); ctx.lineTo(chest[0] + X(4), hemY - 2); ctx.moveTo(nk[0] + X(18), nk[1] + 4); ctx.lineTo(chest[0] + X(22), hemY - 2); ctx.stroke();
    }
  } else if (open === 'zip') {
    collar(ctx, J, s, M, G.hood ? 'hood' : 'stand');
    stroke(ctx, rgba(hexOf(M.deep), 0.9), 2.6, [[nk[0] + X(4), nk[1] + 18], [chest[0] + X(10), hemY - 2]]);
    part(ctx, [[nk[0] + X(1), nk[1] + 20, 1], [nk[0] + X(8), nk[1] + 20, 1], [nk[0] + X(8), nk[1] + 32, 1], [nk[0] + X(1), nk[1] + 32, 1]], STEEL, { rimW: 1 });
  } else {
    collar(ctx, J, s, G.collarCol ? T(G.collarCol) : M, G.hood ? 'hood' : (G.collar || 'crew'));
  }
  if (G.buttons) { ctx.fillStyle = G.buttonCol || mix(M.mid, INK, 0.5); for (let i = 0; i < G.buttons; i++) { const p = lerp([chest[0] + X(open === 'v' ? 10 : 6), chest[1] + (open === 'v' ? (G.vDepth || 34) + 8 : 6)], [chest[0] + X(12), hemY - 12], i / Math.max(1, G.buttons - 1)); ell(ctx, p[0], p[1], 3.4, 3.4); ctx.fill(); } }
  if (G.double) { ctx.fillStyle = mix(M.mid, INK, 0.35); for (let i = 0; i < 3; i++) for (const dx of [-6, 22]) { ell(ctx, chest[0] + X(dx), chest[1] + 6 + i * 22, 3, 3); ctx.fill(); } }
  if (G.piping && !G.hivis) { ctx.strokeStyle = G.piping; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(body[6][0], body[6][1]); ctx.lineTo(body[7][0], body[7][1]); ctx.lineTo(body[8][0], body[8][1]); ctx.stroke(); }
  if (G.pocket) { stroke(ctx, rgba(hexOf(M.shade), 0.8), 2.2, [[chest[0] + X(18), chest[1] + 8], [chest[0] + X(38), chest[1] + 6]]); stroke(ctx, rgba(hexOf(M.shade), 0.7), 2, [[hip[0] - X(36), hemY - 40], [hip[0] - X(12), hemY - 42]]); }
  if (G.pouch) { // a hoodie's kangaroo pocket
    part(ctx, [[hip[0] - X(30), hemY - 52], [hip[0] + X(30), hemY - 54], [hip[0] + X(38), hemY - 14, 1], [hip[0] - X(38), hemY - 12, 1]], { ...M, mid: mix(M.mid, M.shade, 0.15) }, { rimW: 2 });
  }
  // the folds at the loaded side
  ctx.strokeStyle = rgba(hexOf(M.shade), 0.55); ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(nS[0] + X(2), chest[1] + 26); ctx.quadraticCurveTo(nS[0] + X(16), chest[1] + 36, nS[0] + X(18), chest[1] + 56); ctx.stroke();
  if (G.belt) {
    clip(); part(ctx, [[hip[0] - 60, hip[1] - 14, 1], [hip[0] + 60, hip[1] - 16, 1], [hip[0] + 60, hip[1] - 4, 1], [hip[0] - 60, hip[1] - 2, 1]], T(G.belt), { lin: true, rimW: 1.6 }); ctx.restore();
    part(ctx, [[chest[0] + X(4), hip[1] - 17, 1], [chest[0] + X(18), hip[1] - 17, 1], [chest[0] + X(18), hip[1] - 2, 1], [chest[0] + X(4), hip[1] - 2, 1]], BRASS, { rimW: 1.2 });
  }
  return { hemY, body };
}
/** Over the garment: epaulettes, medal, sash, harness, apron, stethoscope, rope. */
function accessories(ctx, F, J, s, G, A) {
  const X = (dx) => s * dx, { nS, fS, chest, hip, neck: nk } = J;
  if (A.epaulettes) for (const sh of [nS, fS]) part(ctx, [[sh[0] - 14, sh[1] - 8, 1], [sh[0] + 14, sh[1] - 10, 1], [sh[0] + 16, sh[1] - 1, 1], [sh[0] - 14, sh[1] + 1, 1]], T(A.epaulettes), { lin: true, rimW: 1.6 });
  if (A.sash) { // a crimson sash shoulder to hip, knotted, two tails
    ctx.save(); smooth(ctx, bodyPath(J, s, hip[1] + 14)); ctx.clip();
    part(ctx, [[nS[0] - X(4), nS[1] - 12], [nS[0] + X(22), nS[1] - 14], [hip[0] + X(44), hip[1] - 4], [hip[0] + X(28), hip[1] + 12]], T(A.sash), { lin: true, rimW: 2 });
    ctx.restore();
    blob(ctx, hip[0] + X(34), hip[1] + 2, 10, 9, T(A.sash), { rimW: 1.8 });
    part(ctx, [[hip[0] + X(30), hip[1] + 8], [hip[0] + X(42), hip[1] + 8], [hip[0] + X(46), hip[1] + 60], [hip[0] + X(34), hip[1] + 58]], T(A.sash), { linY: true, rimW: 1.8 });
  }
  if (A.harness) { // a climbing harness: shoulder straps, waist belt, belay loop and carabiner
    const h = A.harness;
    stroke(ctx, h, 6, [[nS[0] + X(10), nS[1] - 10], [chest[0] - X(6), chest[1] + 20], [hip[0] - X(10), hip[1] - 12]]);
    stroke(ctx, h, 6, [[fS[0] - X(10), fS[1] - 10], [chest[0] + X(14), chest[1] + 22], [hip[0] + X(14), hip[1] - 12]]);
    stroke(ctx, h, 5, [[chest[0] - X(8), chest[1] + 22], [chest[0] + X(16), chest[1] + 22]]);
    part(ctx, [[hip[0] - 50, hip[1] - 18, 1], [hip[0] + 50, hip[1] - 20, 1], [hip[0] + 50, hip[1] - 8, 1], [hip[0] - 50, hip[1] - 6, 1]], T(h), { lin: true, rimW: 1.6 });
    ctx.strokeStyle = STEEL.mid; ctx.lineWidth = 3.4; ell(ctx, hip[0] + X(8), hip[1] + 6, 6, 10); ctx.stroke();
  }
  if (A.straps) { // a pack's two shoulder straps and a chest strap
    stroke(ctx, A.straps, 7, [[nS[0] + X(12), nS[1] - 12], [chest[0] - X(4), chest[1] + 30], [chest[0] - X(8), hip[1] - 30]]);
    stroke(ctx, A.straps, 7, [[fS[0] - X(8), fS[1] - 12], [chest[0] + X(22), chest[1] + 30], [chest[0] + X(22), hip[1] - 30]]);
    stroke(ctx, A.straps, 4, [[chest[0] - X(4), chest[1] + 22], [chest[0] + X(22), chest[1] + 22]]);
  }
  if (A.rope) { // a coil of rope across the body, shoulder to hip
    for (let i = 0; i < 3; i++) { ctx.strokeStyle = i % 2 ? '#D8B070' : '#B08848'; ctx.lineWidth = 5; ell(ctx, nS[0] - X(6 - i * 3), nS[1] + 40, 18, 40, s * -0.35); ctx.stroke(); }
  }
  if (A.stethoscope) {
    curve(ctx, '#2A2C34', 3.6, [nk[0] - X(22), nk[1] + 6], [chest[0] - X(16), chest[1] + 10], [chest[0] - X(10), chest[1] + 48]);
    curve(ctx, '#2A2C34', 3.6, [nk[0] + X(16), nk[1] + 6], [chest[0] + X(14), chest[1] + 14], [chest[0] + X(4), chest[1] + 40]);
    blob(ctx, chest[0] - X(10), chest[1] + 52, 6, 6, STEEL, { rimW: 1.4 });
  }
  if (A.medal) { // a gold medal on a ribbon (the judge)
    stroke(ctx, A.medalRibbon || '#2A5AA8', 5, [[nk[0] - X(16), nk[1] + 8], [chest[0] + X(2), chest[1] + 22], [nk[0] + X(14), nk[1] + 8]]);
    blob(ctx, chest[0] + X(2), chest[1] + 30, 10, 10, BRASS, { rimW: 1.8 });
    ctx.fillStyle = mix('#B76B2B', INK, 0.3); ell(ctx, chest[0] + X(2), chest[1] + 30, 4, 4); ctx.fill();
  }
  if (A.lanyard) {
    stroke(ctx, A.lanyard, 3.4, [[nk[0] - X(14), nk[1] + 8], [chest[0] + X(2), chest[1] + 30], [nk[0] + X(12), nk[1] + 8]]);
    part(ctx, [[chest[0] - X(8), chest[1] + 30, 1], [chest[0] + X(12), chest[1] + 30, 1], [chest[0] + X(12), chest[1] + 56, 1], [chest[0] - X(8), chest[1] + 56, 1]], T('#FFFDF2'), { rimW: 1.4 });
    ctx.fillStyle = A.lanyard; ctx.fillRect(Math.min(chest[0] - X(8), chest[0] + X(12)), chest[1] + 30, 20, 6);
  }
  if (A.guitar) { // an acoustic guitar slung across the front
    ctx.save(); ctx.translate(chest[0] + X(6), chest[1] + 74); ctx.rotate(s * -0.5);
    part(ctx, [[-6, -6, 1], [6, -6, 1], [6, -130, 1], [-6, -130, 1]], T('#6A3A24'), { lin: true, rimW: 2 });
    part(ctx, [[-9, -150, 1], [9, -150, 1], [8, -128, 1], [-8, -128, 1]], T('#3A2018'), { rimW: 1.4 });
    const bodyG = T('#D89A54');
    smooth(ctx, [[0, -48], [26, -40], [24, -14], [34, 10], [30, 40], [0, 52], [-30, 40], [-34, 10], [-24, -14], [-26, -40]]);
    ctx.fillStyle = roundFill(ctx, -34, -48, 68, 100, bodyG); ctx.fill(); rim(ctx, -35, -49, 70, 102, bodyG.rim, 3, 0.2);
    ell(ctx, 0, -8, 11, 11); ctx.fillStyle = '#2A1810'; ctx.fill();
    part(ctx, [[-12, 22, 1], [12, 22, 1], [12, 28, 1], [-12, 28, 1]], T('#3A2018'), { rimW: 1 });
    ctx.strokeStyle = rgba('#F4F0E8', 0.8); ctx.lineWidth = 0.9; ctx.beginPath(); for (const x of [-3, -1, 1, 3]) { ctx.moveTo(x, 25); ctx.lineTo(x * 0.6, -146); } ctx.stroke();
    ctx.restore();
    stroke(ctx, '#6A3A24', 4, [[nS[0] + X(16), nS[1] - 8], [hip[0] - X(30), hip[1] - 10]]);
  }
  if (A.apron) { // an apron from the chest (bib) or waist to the knee, ties at the back
    const top = A.bib ? chest[1] + 4 : hip[1] - 28, bot = hip[1] + (A.apronLen || 96);
    if (A.bib) { stroke(ctx, A.apron, 3, [[nk[0] - X(16), nk[1] + 6], [chest[0] - X(16), top + 2]]); stroke(ctx, A.apron, 3, [[nk[0] + X(14), nk[1] + 6], [chest[0] + X(24), top + 2]]); }
    part(ctx, [[chest[0] - X(22), top, 1], [chest[0] + X(30), top, 1], [hip[0] + X(44), hip[1] - 20], [hip[0] + X(50), bot, 1], [hip[0] - X(40), bot + 2, 1], [hip[0] - X(36), hip[1] - 22]], T(A.apron), { linY: true, rimW: 2.4 });
    stroke(ctx, rgba(hexOf(T(A.apron).shade), 0.7), 2, [[hip[0] - X(6), hip[1] + 10], [hip[0] - X(2), bot - 4]]);
    stroke(ctx, A.apronTie || mix(A.apron, INK, 0.3), 3, [[hip[0] - X(38), hip[1] - 20], [hip[0] - X(52), hip[1] - 4]]);
  }
  if (A.dust) { // stone dust on sleeves and thighs (El Arquitecto)
    ctx.fillStyle = rgba('#F4ECDC', 0.55);
    let r = 17; const rnd = () => { r = (r * 9301 + 49297) % 233280; return r / 233280; };
    for (let i = 0; i < 40; i++) { const p = lerp(J.nK, J.nH, rnd()); ell(ctx, p[0] + (rnd() - 0.5) * 34, p[1] + (rnd() - 0.5) * 20, 1.2 + rnd() * 1.6, 1 + rnd()); ctx.fill(); }
    for (let i = 0; i < 24; i++) { const p = lerp(J.nE, J.nW, rnd()); ell(ctx, p[0] + (rnd() - 0.5) * 22, p[1] + (rnd() - 0.5) * 16, 1 + rnd() * 1.4, 1 + rnd()); ctx.fill(); }
  }
  if (A.paint) { // dabs of paint on a smock
    for (const [dx, dy, c] of [[-20, 30, '#E8C84A'], [10, 54, '#3A6AC8'], [24, 20, '#C8283C'], [-6, 80, '#4AA86A'], [30, 96, '#E8C84A']]) { ell(ctx, chest[0] + X(dx), chest[1] + dy, 4, 3); ctx.fillStyle = c; ctx.fill(); }
  }
}
/** Shoulder yokes in sleeve colour (gate-1 07): the sleeve's colour runs 6 A across the joint. */
function yokes(ctx, J, s, body, sleeveT) {
  ctx.save(); smooth(ctx, body); ctx.clip();
  for (const sh of [J.nS, J.fS]) {
    const c = toward(sh, J.neck, 6);
    const g = ctx.createRadialGradient(c[0], c[1], 0, c[0], c[1], 22);
    g.addColorStop(0, sleeveT.mid); g.addColorStop(0.6, sleeveT.mid); g.addColorStop(1, rgba(hexOf(sleeveT.mid), 0));
    ctx.fillStyle = g; ell(ctx, c[0], c[1] + 4, 22, 20); ctx.fill();
  }
  ctx.restore();
}

function foot(ctx, F, an, s, far, kind) {
  const X = (dx) => an[0] + s * dx, y = an[1];
  if (kind === 'barefoot' || kind === 'flipflop') {
    const t = far ? { ...F.skin, lit: F.skin.mid } : F.skin;
    if (kind === 'flipflop') part(ctx, [[X(-18), y + 20], [X(36), y + 20], [X(36), y + 27, 1], [X(-18), y + 27, 1]], T(F.flipflop || '#3A8AC8'), { rimW: 1.6 });
    part(ctx, [[X(-14), y + 22], [X(-16), y + 2], [X(-6), y - 6], [X(12), y + 4], [X(30), y + 14], [X(32), y + 24], [X(10), y + 26]], t, { rimW: 3 });
    ctx.strokeStyle = rgba(hexOf(t.shade), 0.8); ctx.lineWidth = 1.4;
    ctx.beginPath(); for (const dx of [20, 25, 29]) { ctx.moveTo(X(dx), y + 18); ctx.lineTo(X(dx + 1), y + 24); } ctx.stroke();
    if (kind === 'flipflop') { stroke(ctx, F.flipflop || '#3A8AC8', 3, [[X(-6), y + 18], [X(16), y + 8], [X(22), y + 18]]); }
    return;
  }
  if (kind === 'walkboot') { // the slate walking boot: tall shell, two pale straps, a thick rocker sole
    const t = far ? { ...F.bootT, lit: F.bootT.mid } : F.bootT;
    part(ctx, [[X(-22), y + 22], [X(-24), y - 40], [X(-10), y - 50], [X(10), y - 46], [X(14), y - 4], [X(36), y + 4], [X(44), y + 16], [X(40), y + 22]], t, { rimW: 3.4 });
    for (const yy of [y - 30, y - 8]) { ctx.fillStyle = '#E4ECF2'; smooth(ctx, [[X(-24), yy, 1], [X(14), yy - 2, 1], [X(15), yy + 7, 1], [X(-24), yy + 8, 1]]); ctx.fill(); }
    smooth(ctx, [[X(-24), y + 18, 1], [X(42), y + 18, 1], [X(46), y + 24], [X(38), y + 30], [X(-22), y + 30], [X(-28), y + 24]]);
    ctx.fillStyle = far ? mix(F.bootSole, '#000000', 0.2) : F.bootSole; ctx.fill();
    return;
  }
  const t = far ? { ...F.shoe, lit: F.shoe.mid } : F.shoe;
  if (kind === 'boot') { // a hiking / sea boot: a shaft up the shin
    part(ctx, [[X(-18), y + 18], [X(-18), y - 34], [X(14), y - 36], [X(14), y - 6], [X(30), y + 2], [X(40), y + 14], [X(38), y + 22]], t, { rimW: 3.4 });
    stroke(ctx, rgba(hexOf(t.shade), 0.8), 2, [[X(-18), y - 22], [X(14), y - 24]]);
  } else {
    part(ctx, [[X(-20), y + 20], [X(-20), y - 4], [X(-6), y - 10], [X(10), y - 4], [X(30), y + 4], [X(40), y + 14], [X(38), y + 22]], t, { rimW: 3.4 });
    ctx.strokeStyle = rgba('#FFF6E8', 0.8); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(X(4), y - 4); ctx.lineTo(X(10), y + 2); ctx.moveTo(X(10), y - 2); ctx.lineTo(X(16), y + 4); ctx.stroke();
  }
  smooth(ctx, [[X(-21), y + 18, 1], [X(39), y + 18, 1], [X(40), y + 22], [X(36), y + 27], [X(-19), y + 27]]);
  ctx.fillStyle = far ? mix(F.sole || '#EFE6D6', '#000000', 0.14) : (F.sole || '#EFE6D6'); ctx.fill();
}
/** A plain kitchen chair behind the seated hero (Ottawa, the boot weeks). */
function chair(ctx, J, s) {
  const X = (dx) => J.hip[0] + s * dx, wood = T('#B8834F'), dark = T('#8A5A34');
  const seatY = J.hip[1] + 14;
  for (const [dx, far] of [[-46, false], [46, true], [-30, true], [58, false]]) part(ctx, [[X(dx) - 5, seatY, 1], [X(dx) + 5, seatY, 1], [X(dx) + 5, 478, 1], [X(dx) - 5, 478, 1]], far ? dark : wood, { lin: true, rimW: 2 });
  part(ctx, [[X(-56), seatY - 2, 1], [X(68), seatY - 2, 1], [X(68), seatY + 12, 1], [X(-56), seatY + 12, 1]], wood, { lin: true, rimW: 2.4 });
  part(ctx, [[X(-58), seatY - 140, 1], [X(-46), seatY - 140, 1], [X(-46), seatY, 1], [X(-58), seatY, 1]], wood, { lin: true, rimW: 2.4 });
  for (const dy of [-130, -100]) part(ctx, [[X(-60), seatY + dy, 1], [X(-40), seatY + dy, 1], [X(-40), seatY + dy + 12, 1], [X(-60), seatY + dy + 12, 1]], wood, { rimW: 1.6 });
}

// ── the figure ─────────────────────────────────────────────────────────
/** identity(look) with the profile's duel overrides (colours in hex, hair, face, headwear). */
function figureOf(Pf) {
  const F = identity(Pf.look, knownLook(Pf.look));
  const C = Pf.colours || {};
  if (C.skin) { F.skin = skinTones(C.skin); F.skinHex = C.skin; }
  if (C.hair) { F.hairCol = tones(C.hair, 0.8); F.hairHex = C.hair; }
  for (const k of ['shirt', 'vest', 'pants', 'shoe']) if (C[k]) F[k] = T(C[k]);
  if (C.cap) F.cap = T(C.cap);
  if (Pf.hair) F.hair = Pf.hair;
  if (Pf.face) F.face = { ...F.face, ...Pf.face };
  for (const k of ['glasses', 'glassesStyle', 'goggles', 'gogglesStrap', 'beard', 'visor', 'pom', 'barefoot', 'sole', 'flipflop']) if (Pf[k] !== undefined) F[k] = Pf[k];
  if (Pf.hat !== undefined) F.hat = HATS[Pf.hat] ? 'duel-' + Pf.hat : Pf.hat; // a hat the bust does not know: hair trimmed, drawn here
  if (F.barefoot) F.shoe = F.skin;
  if (Pf.boot) { F.boot = true; F.bootT = TRIPLE(mix('#5C7A9E', '#FFFFFF', 0.3), '#5C7A9E', mix('#5C7A9E', '#2E2062', 0.4)); F.bootSole = '#34445A'; }
  return F;
}

/** The pose's joints in the master, mirrored to the figure's facing, sole-fitted (D3 / gate-1 03). */
function jointsOf(Pf, poseName, frame = 0) {
  const src = Pf.skel[poseName] || Pf.skel.rest;
  const s = Pf.s, sh = Pf.shoulders || 1;
  const breathe = frame ? 2.4 : 0;
  const M = (p, up = 0) => [160 + s * (p[0] - 160), p[1] - up];
  const J = {};
  for (const k in src) if (Array.isArray(src[k])) {
    let p = src[k];
    if ((k === 'nS' || k === 'fS') && sh !== 1) p = [src.chest[0] + (p[0] - src.chest[0]) * sh, p[1]];
    J[k] = M(p, /^(head|neck|nS|fS|nE|fE|nW|fW|chest)$/.test(k) ? breathe : 0);
  }
  // the lowest sole lands on y 478 of the 480 A master in every pose
  // (ankles carry the shift, knees half of it, so the hips and head never move)
  const depth = footDepth(Pf);
  const dy = 478 - (Math.max(J.nA[1], J.fA[1]) + depth);
  J.nA = [J.nA[0], J.nA[1] + dy]; J.fA = [J.fA[0], J.fA[1] + dy];
  J.nK = [J.nK[0], J.nK[1] + dy * 0.5]; J.fK = [J.fK[0], J.fK[1] + dy * 0.5];
  return { J, pose: src, depth };
}
const footDepth = (Pf) => (Pf.feet === 'barefoot' ? 26 : 27);

function paintPerson(ctx, Pf, a, ox = 0, kk = 1) {
  const F = figureOf(Pf);
  const s = Pf.s;
  const { J, pose } = jointsOf(Pf, a.pose, a.frame);
  const X = (dx) => s * dx;
  const k = (Pf.k || 1) * kk;
  const G = Pf.garment || { kind: 'jacket', main: '#5C7A9E' };
  ctx.save();
  ctx.translate(ox, 0);
  if (k !== 1) { ctx.translate(160, 478); ctx.scale(k, k); ctx.translate(-160, -478); }
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  const ctxPose = { name: a.pose, J, s, F, frame: a.frame };
  if (Pf.seated) chair(ctx, J, s);
  if (Pf.board && !BOARD.detached) longboard(ctx, 160 - s * 112, 120, 470, s);
  if (Pf.cape) capeBack(ctx, { cape: { ...Pf.cape, sway: (Pf.capeSway || {})[a.pose] || 0 } }, J, s);
  if (Pf.back) Pf.back(ctx, ctxPose);
  const hip = J.hip;
  const cam = [hip[0] - X(32), hip[1] - 6];
  // sleeves: the tee under a vest, otherwise the garment's (or a named) colour
  const sleeveT = G.kind === 'vest' ? F.shirt : G.kind === 'wetsuit' ? F.vest : T(G.sleeveCol || G.main);
  const longSleeve = G.kind === 'vest' ? false : G.kind === 'wetsuit' ? true : G.sleeve !== 'short';
  const handScale = 1.05;
  const holdOf = (far) => (Pf.hold || {})[far ? 'far' : 'near'];
  const armLayer = (sh, el, wr, kind, far) => {
    const t = far ? { ...sleeveT, lit: sleeveT.mid, mid: mix(sleeveT.mid, '#2E2062', 0.14) } : sleeveT;
    const skin = far ? { ...F.skin, lit: F.skin.mid } : F.skin;
    // the sleeve grows out of the torso: its shoulder end starts inside the garment with no rim,
    // only the outer edge carries the rim, and the armpit gets two short folds at the loaded seam
    const shIn = toward(sh, J.neck, 9);
    const upperEnd = longSleeve ? el : [sh[0] + (el[0] - sh[0]) * 0.5, sh[1] + (el[1] - sh[1]) * 0.5];
    if (!longSleeve) { seg(ctx, sh, el, 14, 12, skin); seg(ctx, el, wr, 12, 10, skin); }
    else seg(ctx, el, wr, 14, 11, t);
    if (longSleeve && G.cuff) { const c = toward(wr, el, 8); seg(ctx, c, wr, 13, 12, T(G.cuff), { rimW: 2 }); }
    const w0 = longSleeve ? 17 : 19, w1 = longSleeve ? 14 : 16.5;
    seg(ctx, shIn, upperEnd, w0, w1, t, { rim: false });
    const aa = ang(shIn, upperEnd), nx = -Math.sin(aa), ny = Math.cos(aa);
    const o = ((sh[0] - J.chest[0]) * nx + (sh[1] - J.chest[1]) * ny) >= 0 ? 1 : -1;
    ctx.strokeStyle = rgba(hexOf(t.rim), 0.85); ctx.lineWidth = 3.6; ctx.lineCap = 'round';
    const r0 = [sh[0] + (upperEnd[0] - sh[0]) * 0.18, sh[1] + (upperEnd[1] - sh[1]) * 0.18];
    ctx.beginPath(); ctx.moveTo(r0[0] + nx * o * w0 * 0.74, r0[1] + ny * o * w0 * 0.74);
    ctx.quadraticCurveTo((r0[0] + upperEnd[0]) / 2 + nx * o * (w0 + w1) * 0.5, (r0[1] + upperEnd[1]) / 2 + ny * o * (w0 + w1) * 0.5, upperEnd[0] + nx * o * w1 * 0.8, upperEnd[1] + ny * o * w1 * 0.8);
    ctx.stroke();
    const pit = [sh[0] - nx * o * w0 * 0.7, sh[1] - ny * o * w0 * 0.7];
    ctx.strokeStyle = rgba(hexOf(t.shade), 0.75); ctx.lineWidth = 2;
    ctx.beginPath();
    for (const f of [0.22, 0.38]) {
      const q = [sh[0] + (upperEnd[0] - sh[0]) * f, sh[1] + (upperEnd[1] - sh[1]) * f];
      ctx.moveTo(pit[0] + (q[0] - sh[0]) * 0.3, pit[1] + (q[1] - sh[1]) * 0.3);
      ctx.quadraticCurveTo(q[0] - nx * o * 4, q[1] - ny * o * 4, q[0] + nx * o * w1 * 0.15, q[1] + ny * o * w1 * 0.15);
    }
    ctx.stroke();
    if (!longSleeve) {
      ctx.strokeStyle = rgba(hexOf(t.shade), 0.8); ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(upperEnd[0] + nx * w1, upperEnd[1] + ny * w1); ctx.lineTo(upperEnd[0] - nx * w1, upperEnd[1] - ny * w1); ctx.stroke();
    }
    if (kind === 'camera') return;
    if (kind === 'holdcam') { holdCamera(ctx, F, cam, s); return; }
    if (kind === 'hip') { hipHand(ctx, { ...F, skin }, wr, hip[0] > wr[0] ? 1 : -1); return; }
    const aw = ang(el, wr);
    const flip = s * (Math.cos(aw) * s >= 0 ? 1 : -1);
    if (kind === 'hold') {
      const what = holdOf(far);
      const under = (Pf.holdUnder || {})[far ? 'far' : 'near'];
      if (under) { hand(ctx, { ...F, skin }, wr, aw, 'open', flip, handScale); heldProp(ctx, what, el, wr, s); return; }
      heldProp(ctx, what, el, wr, s);
      hand(ctx, { ...F, skin }, wr, aw, 'fist', flip, handScale);
      return;
    }
    hand(ctx, { ...F, skin }, wr, aw, kind === 'grip' ? 'fist' : kind, flip, handScale);
  };
  const feetOf = (far) => {
    if (Pf.boot && !far) return 'walkboot';
    return Pf.feet || 'shoe';
  };
  const legLayer = (h, kn, an, far) => {
    const t = far ? { ...F.pants, lit: F.pants.mid, mid: mix(F.pants.mid, '#2E2062', 0.15) } : F.pants;
    seg(ctx, h, kn, 23, 19, t); seg(ctx, kn, an, 19, 14, t);
    ctx.strokeStyle = rgba(hexOf(t.shade), 0.7); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(kn[0] - 8, kn[1] - 4); ctx.quadraticCurveTo(kn[0], kn[1] + 4, kn[0] + 8, kn[1] - 2); ctx.stroke();
    if (Pf.brace && !far) { // 2027: a slate compression sleeve above the right shoe (the recovery)
      const b0 = toward(an, kn, 6), b1 = toward(an, kn, 40);
      seg(ctx, b0, b1, 14.5, 15.5, TRIPLE('#8EA8C4', '#5C7A9E', '#3E5672'), { rimW: 2 });
      stroke(ctx, rgba('#E4ECF2', 0.85), 2, [lerp(b0, b1, 0.5).map((v, i) => v + (i ? 0 : -13)), lerp(b0, b1, 0.5).map((v, i) => v + (i ? 0 : 13))]);
    }
    foot(ctx, F, an, s, far, feetOf(far));
  };
  const farFront = !!pose.farFront;
  if (!farFront) armLayer(J.fS, J.fE, J.fW, pose.handF, true);
  legLayer(J.fH, J.fK, J.fA, true);
  legLayer(J.nH, J.nK, J.nA, false);
  part(ctx, [[hip[0] - 46, hip[1] - 20], [hip[0] + 44, hip[1] - 22], [hip[0] + 48, hip[1] + 6], [hip[0] + 30, hip[1] + 26], [hip[0] - 30, hip[1] + 26], [hip[0] - 48, hip[1] + 8]], F.pants, { lin: true, rimW: 3 });
  const hemLen = { thigh: 48, knee: 96, calf: 140 }[G.hem];
  if (hemLen && !Pf.seated) coatSkirt(ctx, G, J, s, hip[1] + hemLen, T(G.main));
  if (hemLen && Pf.seated) part(ctx, [[hip[0] - 50, hip[1] - 10, 1], [J.nK[0] + X(-10), J.nK[1] - 22, 1], [J.nK[0] + X(-10), J.nK[1] + 10, 1], [hip[0] - 50, hip[1] + 26, 1]], T(G.main), { lin: true, rimW: 3 });
  neck(ctx, F, J, s);
  const { body } = torso(ctx, F, J, s, G);
  yokes(ctx, J, s, body, sleeveT);
  neckSeam(ctx, F, J, s, G.kind === 'vest' || G.kind === 'wetsuit' || G.collar === 'crew' ? -1 : 2);
  accessories(ctx, F, J, s, G, Pf.acc || {});
  if (farFront) armLayer(J.fS, J.fE, J.fW, pose.handF, true);
  // camera: in both hands on gather, else hanging at the near hip on its strap
  if (Pf.camera) {
    if (pose.handN === 'camera') {
      camera(ctx, J.nW[0] + X(14), J.nW[1] - 10, s * -0.08, s, 1.15);
      hand(ctx, F, [J.nW[0] - X(6), J.nW[1] + 2], s > 0 ? -0.2 : Math.PI + 0.2, 'grip', s, 1);
    } else {
      ctx.strokeStyle = '#2A2228'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(cam[0], cam[1] - 14); ctx.quadraticCurveTo(J.chest[0] - X(8), J.chest[1] + 20, J.fS[0] - X(10), J.fS[1] - 4); ctx.stroke();
      camera(ctx, cam[0], cam[1], s * 0.1, s, 1);
    }
  }
  if (Pf.scarf) scarf(ctx, J, s, Pf.scarf.col, (Pf.scarf.fly || {})[a.pose] || 0, Pf.scarf.long || 1);
  armLayer(J.nS, J.nE, J.nW, pose.handN, false);
  // head
  const hd = J.head;
  ctx.save();
  ctx.translate(hd[0], hd[1]); ctx.rotate((pose.head[2] || 0) * s); ctx.scale(Pf.headK || 1.06, Pf.headK || 1.06);
  const H = Pf.hatCol || {};
  for (const b of Pf.behind || []) HATS[b](ctx, s, { ...H, top: (Pf.behindCol || {})[b] || H.top });
  drawHeadHD(ctx, F, { s, expr: (Pf.expr || {})[a.pose] || DEFAULT_EXPR[a.pose] || undefined, blink: false });
  if (Pf.hat && HATS[Pf.hat]) HATS[Pf.hat](ctx, s, H);
  for (const e of Pf.face2 || []) HATS[e](ctx, s, H);
  ctx.restore();
  if (Pf.front) Pf.front(ctx, ctxPose);
  ctx.restore();
}

// ── the goose (Carry-On) ─────────────────────────────────────────────────
// §6: brown pear body, white chinstrap, black hooked neck, dark bill, an airport lanyard, two offset feet.
function goose(ctx, x, s, pose, frame) {
  const X = (dx) => x + s * dx, br = T('#8A7A68'), black = T('#22222A');
  const p = { rest: { neck: 0, wing: 0, beak: 0, lean: 0 }, gather: { neck: -0.5, wing: 0.4, beak: 0, lean: -0.1 }, follow: { neck: 0.8, wing: 0.9, beak: 1, lean: 0.15 }, recoil: { neck: -0.7, wing: 0.5, beak: 0.3, lean: -0.2 }, defeat: { neck: 0.3, wing: 0, beak: 0, lean: 0, sit: 1 }, phase: { neck: 0.9, wing: 1.2, beak: 1, lean: 0.12 } }[pose] || { neck: 0, wing: 0, beak: 0, lean: 0 };
  const g = 478, sit = p.sit ? 22 : 0, b = frame ? 1.6 : 0;
  // feet, offset
  if (!p.sit) for (const [dx, far] of [[-10, true], [12, false]]) {
    stroke(ctx, far ? '#B8742E' : '#E08A3A', 4, [[X(dx), g - 54], [X(dx + 2), g - 6]]);
    part(ctx, [[X(dx - 8), g - 4], [X(dx + 18), g - 6], [X(dx + 22), g, 1], [X(dx - 10), g, 1]], T(far ? '#B8742E' : '#E08A3A'), { rimW: 1.4 });
  }
  // body: a pear tilted forward, tail up behind
  const by = g - 96 + sit - b;
  ctx.save(); ctx.translate(X(0), by); ctx.rotate(s * p.lean);
  part(ctx, [[s * -64, -30], [s * -78, -46], [s * -56, -30], [s * -40, -44], [s * 8, -48], [s * 44, -30], [s * 52, 0], [s * 34, 36], [s * -14, 44], [s * -52, 28], [s * -66, 0]], br, { rimW: 3 });
  ctx.fillStyle = rgba('#F4F0E8', 0.85); smooth(ctx, [[s * 0, 30], [s * 36, 20], [s * 30, 40], [s * -10, 46]]); ctx.fill();
  // the wing, folded or opening (feather edges as two tapered marks)
  const wo = p.wing;
  part(ctx, [[s * -46, -26], [s * 20, -34 - wo * 26], [s * 28 + s * wo * 24, -20 - wo * 60], [s * 34 + s * wo * 40, -8 - wo * 40], [s * 10, 12], [s * -40, 14]], { ...br, mid: mix(br.mid, br.shade, 0.25) }, { rimW: 2.4 });
  ctx.strokeStyle = rgba(hexOf(br.lit), 0.6); ctx.lineWidth = 1.6; ctx.beginPath(); for (const f of [-20, -2, 14]) { ctx.moveTo(s * f, -18 - wo * 18); ctx.quadraticCurveTo(s * (f + 8), -4, s * (f - 4), 10); } ctx.stroke();
  ctx.restore();
  // neck and head: black, hooked; white chinstrap; bill
  const n0 = [X(30), by - 30], nAng = -1.25 + p.neck * 0.7;
  const n1 = [n0[0] + s * Math.cos(nAng) * 50, n0[1] + Math.sin(nAng) * 70], hd = [n1[0] + s * 16 * (1 + p.neck * 0.4), n1[1] - 12 + p.neck * 16];
  seg(ctx, n0, n1, 13, 10, black, { rimW: 2.4 }); seg(ctx, n1, hd, 10, 10, black, { rimW: 2.4 });
  blob(ctx, hd[0], hd[1], 15, 12, black, { rimW: 2 });
  ctx.fillStyle = '#F4F0E8'; smooth(ctx, [[hd[0] - s * 8, hd[1] - 2], [hd[0] + s * 4, hd[1] - 4], [hd[0] + s * 6, hd[1] + 8], [hd[0] - s * 6, hd[1] + 10]]); ctx.fill();
  const bill = p.beak;
  part(ctx, [[hd[0] + s * 10, hd[1] - 6], [hd[0] + s * 34, hd[1] - 2 - bill * 3], [hd[0] + s * 34, hd[1] + 1], [hd[0] + s * 12, hd[1] + 2]], T('#2A2A30'), { rimW: 1.2 });
  if (bill) part(ctx, [[hd[0] + s * 12, hd[1] + 4], [hd[0] + s * 30, hd[1] + 6 + bill * 8], [hd[0] + s * 12, hd[1] + 9]], T('#2A2A30'), { rimW: 1.2 });
  ctx.fillStyle = '#F4F0E8'; ell(ctx, hd[0] + s * 2, hd[1] - 5, 2.6, 2.6); ctx.fill(); ctx.fillStyle = '#14141A'; ell(ctx, hd[0] + s * 2.6, hd[1] - 5, 1.4, 1.6); ctx.fill();
  // the lanyard, red, with a staff pass
  stroke(ctx, '#C8283C', 3, [[n0[0] - s * 6, n0[1] + 4], [X(26), by - 2], [n0[0] + s * 14, n0[1] + 2]]);
  part(ctx, [[X(18), by - 4, 1], [X(34), by - 4, 1], [X(34), by + 16, 1], [X(18), by + 16, 1]], T('#FFFDF2'), { rimW: 1.2 });
}

// ── Rival Fate ─────────────────────────────────────────────────────────
// §6: an absence edged by a hanging hourglass. Two deep plum folds (#241F3C,
// #42345B) meet at a pinched waist; the hood is empty but for a narrow amber
// slit; brass arcs hang at the shoulders; one trailing strip of dated red
// ticket. Sand moves when the clock advances. Same outline on maple and snow.
const FATE_POSE = {
  rest: { lean: 0, rise: 0, reach: 0, sand: 0.55, turn: 0, slump: 0, flutter: 0 },
  gather: { lean: -0.05, rise: 4, reach: -0.4, sand: 0.75, turn: 0, slump: 0, flutter: 0.4 },
  follow: { lean: 0.1, rise: 0, reach: 1, sand: 0.35, turn: 0, slump: 0, flutter: 1 },
  recoil: { lean: -0.14, rise: -4, reach: -0.2, sand: 0.55, turn: 0, slump: 0.2, flutter: 0.7 },
  defeat: { lean: 0.05, rise: -14, reach: 0, sand: 0, turn: 0, slump: 1, flutter: 0 },
  phase: { lean: 0, rise: 4, reach: 0.2, sand: 0.5, turn: 1, slump: 0, flutter: 0.5 },
};
const FATE_SKEL = {}; // ground contacts for the stage: the two folds' hems
for (const p in FATE_POSE) FATE_SKEL[p] = P({ nA: [118, 451], fA: [202, 451], lean: FATE_POSE[p].lean, handN: 'relax', handF: 'relax' });
function paintFate(ctx, a) {
  const q = FATE_POSE[a.pose] || FATE_POSE.rest, s = -1, b = a.frame ? 2 : 0;
  const X = (dx) => 160 + s * dx;
  const deep = TRIPLE('#4A3D66', '#241F3C', '#120E1E'), plum = TRIPLE('#5E4C7C', '#42345B', '#241F3C');
  ctx.save();
  ctx.translate(160, 478); ctx.rotate(s * q.lean); ctx.translate(-160, -478);
  const top = 34 - q.rise + q.slump * 34 - b, waist = 292 + q.slump * 16;
  // the trailing red ticket, behind
  const fl = q.flutter;
  ctx.save(); ctx.translate(X(-30), waist - 4);
  const tk = [[0, 0], [s * -40, 26 + fl * -18], [s * -86, 40 + fl * -30], [s * -130, 70 + fl * -46]];
  for (let i = 0; i < tk.length - 1; i++) {
    const p0 = tk[i], p1 = tk[i + 1];
    part(ctx, [[p0[0], p0[1] - 9, 1], [p1[0], p1[1] - 9, 1], [p1[0], p1[1] + 9, 1], [p0[0], p0[1] + 9, 1]], TRIPLE('#E85A5A', '#B8283A', '#7A1A28'), { rimW: 1.4 });
    ctx.fillStyle = rgba('#FFF6E4', 0.85); ctx.fillRect((p0[0] + p1[0]) / 2 - 6, (p0[1] + p1[1]) / 2 - 2.4, 12, 4.8);
  }
  ctx.restore();
  // the far fold (behind): shoulder → pinched waist → flared hem
  const hemL = [X(-96), 470], hemR = [X(92), 472];
  const farFold = [[X(-8), top + 20], [X(-70), top + 60], [X(-92), top + 150], [X(-40), waist - 40], [X(-24), waist], [X(-58), waist + 70], hemL, [X(-6), 474, 1], [X(4), waist + 20], [X(10), top + 120]];
  part(ctx, farFold, deep, { linY: true, rimW: 3 });
  // the near fold, reaching forward on follow
  const r = q.reach;
  const nearFold = [[X(-2), top + 14], [X(46) + s * r * 22, top + 56 - r * 10], [X(84) + s * r * 40, top + 120 - r * 30], [X(70) + s * r * 34, top + 176 - r * 20], [X(26), waist - 30], [X(20), waist], [X(56), waist + 70], hemR, [X(-4), 476, 1], [X(-14), waist + 10], [X(-20), top + 120]];
  part(ctx, nearFold, plum, { linY: true, rimW: 3 });
  // folds' inner creases (no light of their own: a matte cloth under the one sun)
  ctx.strokeStyle = rgba('#120E1E', 0.6); ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(X(-2), top + 70); ctx.quadraticCurveTo(X(10), waist - 60, X(0), waist); ctx.quadraticCurveTo(X(-16), waist + 90, X(-30), 466); ctx.moveTo(X(36), waist + 30); ctx.quadraticCurveTo(X(50), waist + 110, X(66), 468); ctx.stroke();
  // frayed hem: small cuts
  // the hem frays into a few short cuts (drawn as creases, not spikes on the ground)
  ctx.strokeStyle = rgba('#0C0812', 0.7); ctx.lineWidth = 2.2;
  ctx.beginPath(); for (let i = 0; i < 7; i++) { const x = X(-76 + i * 24); ctx.moveTo(x, 474); ctx.lineTo(x + s * 3, 458 - (i % 3) * 4); } ctx.stroke();
  // the hood: an empty opening and a narrow amber slit
  const hx = X(6), hy = top + 4;
  part(ctx, [[hx + s * -58, hy + 62], [hx + s * -52, hy + 4], [hx + s * -14, hy - 30], [hx + s * 30, hy - 26], [hx + s * 56, hy + 10], [hx + s * 52, hy + 66], [hx, hy + 84]], plum, { rimW: 3 });
  smooth(ctx, [[hx + s * -30, hy + 56], [hx + s * -30, hy + 10], [hx + s * 2, hy - 8], [hx + s * 34, hy + 10], [hx + s * 30, hy + 58], [hx + s * 4, hy + 70]]);
  ctx.fillStyle = '#0C0812'; ctx.fill();
  ctx.fillStyle = '#F2A23A';
  smooth(ctx, [[hx + s * -14, hy + 26, 1], [hx + s * 24, hy + 23, 1], [hx + s * 22, hy + 27, 1], [hx + s * -12, hy + 29, 1]]); ctx.fill();
  // brass arcs suspended off the shoulders (not touching the cloth)
  ctx.lineCap = 'round';
  for (const [cx, cy, r0, a0, a1] of [[X(-70), top + 92, 40, 3.6, 4.9], [X(78) + s * r * 20, top + 98, 42, 4.5, 5.9]]) {
    ctx.strokeStyle = BRASS.shade; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(cx, cy - b, r0, a0, a1); ctx.stroke();
    ctx.strokeStyle = BRASS.mid; ctx.lineWidth = 3.4; ctx.beginPath(); ctx.arc(cx, cy - b, r0, a0, a1); ctx.stroke();
  }
  // the hanging hourglass at the waist, on a fine brass chain from the hood
  const gx = X(-4) + s * r * 26, gy = waist + 18 - q.rise * 0.6;
  stroke(ctx, rgba(BRASS.shade, 0.9), 1.6, [[hx + s * 2, hy + 72], [gx, gy - 52]]);
  ctx.save(); ctx.translate(gx, gy); ctx.rotate(q.turn * Math.PI / 2 * s);
  part(ctx, [[-24, -52, 1], [24, -52, 1], [24, -44, 1], [-24, -44, 1]], BRASS, { rimW: 1.6 });
  part(ctx, [[-24, 44, 1], [24, 44, 1], [24, 52, 1], [-24, 52, 1]], BRASS, { rimW: 1.6 });
  const glass = [[-18, -44], [18, -44], [16, -20], [3, -2], [3, 2], [16, 20], [18, 44], [-18, 44], [-16, 20], [-3, 2], [-3, -2], [-16, -20]];
  smooth(ctx, glass.map((p) => [...p, 1])); ctx.fillStyle = rgba('#C8D8E0', 0.35); ctx.fill();
  ctx.strokeStyle = rgba('#E8F0F4', 0.8); ctx.lineWidth = 1.6; ctx.stroke();
  // sand: top bulb share q.sand, the rest below; a thin stream when it runs
  const sand = TRIPLE('#F4D49A', '#E0B064', '#A87A3A');
  if (q.sand > 0.02) { const h = 38 * q.sand; smooth(ctx, [[-16 + (1 - q.sand) * 6, -2 - h, 1], [16 - (1 - q.sand) * 6, -2 - h, 1], [3, -2, 1], [-3, -2, 1]]); ctx.fillStyle = sand.mid; ctx.fill(); }
  const lo = 38 * (1 - q.sand);
  if (lo > 1) { smooth(ctx, [[-17, 43, 1], [17, 43, 1], [12, 43 - lo * 0.7], [0, 43 - lo], [-12, 43 - lo * 0.7]]); ctx.fillStyle = sand.mid; ctx.fill(); }
  if (q.sand > 0.02 && q.sand < 0.98 && !q.turn) { ctx.fillStyle = sand.shade; ctx.fillRect(-0.9, -2, 1.8, 44 - lo); }
  for (const x of [-26, 26]) part(ctx, [[x - 2.4, -46, 1], [x + 2.4, -46, 1], [x + 2.4, 46, 1], [x - 2.4, 46, 1]], BRASS, { rimW: 1 });
  ctx.restore();
  // the follow-through: sand thrown off the reaching fold, a few opaque grains
  if (r > 0.5) { ctx.fillStyle = '#E0B064'; for (let i = 0; i < 6; i++) { ell(ctx, X(96 + i * 11), top + 150 + Math.sin(i * 1.7) * 14, 3.2 - i * 0.25, 2.6 - i * 0.2); ctx.fill(); } }
  ctx.restore();
}

// ── profiles ───────────────────────────────────────────────────────────
const NAVY = '#1C2440';
const PROFILES_D = {
  youssef: { look: 'youssef', s: 1, headK: 1.1, skel: SKEL_SRC.youssef, garment: { kind: 'vest' }, camera: true, poses: ['hurt'], expr: { rest: 'calm', gather: 'focus', follow: 'shout', recoil: 'hurt', defeat: 'worry', hurt: 'hurt' } },
  tide_warden: { look: 'duelist_tide', s: -1, headK: 1.06, skel: SKEL_SRC.tide_warden, garment: { kind: 'wetsuit' }, feet: 'barefoot', board: true, expr: { rest: 'flat', gather: 'focus', follow: 'shout', recoil: 'hurt' } },
};
const PF = PROFILES_D;
// Youssef in the walking boot (Chapter 6): seated on a kitchen chair, the boot forward
PF.youssef_boot = { ...PF.youssef, look: 'youssef_boot', skel: SEATED, seated: true, boot: true, poses: [], expr: { ...PF.youssef.expr, rest: 'calm', defeat: 'worry' } };
// Youssef recovered (2027): standing again, a slate compression sleeve above the right shoe
PF.youssef_recovered = { ...PF.youssef, brace: true, poses: [], expr: { ...PF.youssef.expr, rest: 'smile', gather: 'focus' } };

const withSk = (base, over = {}) => { const out = {}; for (const p of Object.keys({ ...base, ...over })) out[p] = P({ ...(base[p] || base.rest), ...(over[p] || {}) }); return out; };
const defeatFrom = (sk, extra = {}) => ({ ...sk, defeat: P({ ...DEFEAT, handN: sk.rest.handN, handF: sk.rest.handF, ...extra }) });

PF.lab_mate = { // the researcher: browline glasses, burgundy scarf, a marker and a notebook
  look: 'researcher', s: -1, headK: 1.08, k: 0.95, shoulders: 0.9, hair: 'bob',
  skel: defeatFrom(withSk(PRESENT, { rest: { handN: 'hold' }, gather: { nE: [118, 120], nW: [146, 92], handN: 'hold' }, follow: { nE: [182, 196], nW: [234, 188], handN: 'hold', fE: [206, 246], fW: [220, 290] }, recoil: { handN: 'hold' } })),
  hold: { near: 'marker', far: 'notebook' },
  garment: { kind: 'cardigan', main: '#4A4A5E', inner: '#F4F0E8', open: 'v', vDepth: 54, buttons: 4, sleeve: 'long', cuff: '#3A3A4A' },
  scarf: { col: '#8F1D2C', long: 0.55, fly: { follow: 0.5, gather: 0.2 } },
  colours: { pants: '#4A4A5A', shoe: '#3A2A20', hair: '#3A2A20' }, face: { eyes: 'round', brows: 'up', mouth: 'smile' },
  expr: { rest: 'smile', follow: 'grin' },
};
PF.tower_ace = { // leads with a shoulder under a crimson visor; a sprinter's set and drive
  look: 'duelist_ace', s: -1, headK: 1.06, shoulders: 1.08, visor: true, glasses: null,
  skel: defeatFrom(withSk(STRIKE, {
    rest: { lean: 0.05, head: [166, 86, 0.04], neck: [166, 148], nS: [124, 170], nE: [116, 236], nW: [128, 290], fE: [222, 236], fW: [216, 294], handN: 'fist', handF: 'fist' },
    gather: { head: [150, 112, 0.12], neck: [154, 172], chest: [154, 222], hip: [160, 312], lean: 0.16, nS: [116, 194], fS: [200, 192], nE: [88, 244], nW: [94, 292], handN: 'fist', fE: [230, 244], fW: [258, 272], handF: 'fist', nH: [140, 316], fH: [184, 312], nK: [108, 394], nA: [90, 456], fK: [224, 386], fA: [232, 456] },
    follow: { handN: 'fist', handF: 'fist', nW: [234, 170] },
  })),
  garment: { kind: 'varsity', main: '#C8283C', sleeveCol: '#2A2A34', collar: 'crew', collarCol: '#2A2A34', buttons: 4, buttonCol: '#F4F4F4', piping: '#2A2A34', cuff: '#C8283C' },
  colours: { pants: '#2A2A34', shoe: '#F4F4F4' }, sole: '#2A2A34', face: { eyes: 'narrow', brows: 'angled', mouth: 'smirk' },
  expr: { rest: 'smirk', gather: 'focus', follow: 'grin' },
};
PF.bar_judge = { // a judge's maroon robe over chef's whites, the toque, the medal, the verdict and the slice
  look: 'bar_judge', s: -1, headK: 1.04, k: 0.93, hat: 'toque', hatCol: { top: '#FFFFFF' },
  skel: defeatFrom(withSk(OVERHEAD, { rest: { fE: [214, 238], fW: [230, 268], handF: 'hold' }, gather: { fE: [222, 232], fW: [238, 262], handF: 'hold' }, recoil: { handF: 'relax' } })),
  hold: { near: 'scorecard', far: 'slice' }, holdUnder: { far: true },
  garment: { kind: 'robe', main: '#6A1E30', inner: '#FFFFFF', open: 'wide', hem: 'calf', flare: 16, trim: '#C8A040', shirtCollar: true, sleeveCol: '#6A1E30', cuff: '#FFFFFF' },
  acc: { medal: true, medalRibbon: '#2A5AA8' },
  colours: { pants: '#2A2A34', shoe: '#1A1A1A', hair: '#C8C8D0' }, hair: 'crop', face: { eyes: 'narrow', brows: 'heavy', mouth: 'flat', lines: 0.7, moustache: true },
  expr: { rest: 'flat', follow: 'shout' },
};
PF.local3 = { // the tall Cox Bay local: yellow beanie, shades, grey hoodie, coffee, a board under the arm
  look: 'local3', s: -1, headK: 1.04, shoulders: 0.95,
  skel: defeatFrom(withSk(STRIKE, { rest: { nE: [100, 238], nW: [114, 280], handN: 'hold', fE: [214, 236], fW: [206, 290] }, gather: { handN: 'hold' }, recoil: { handN: 'hold' } })),
  hold: { near: 'cup' },
  back(ctx, c) { // a shortboard tucked under the far arm
    const { J, s } = c, y = J.chest[1] + 40;
    ctx.save(); ctx.translate(J.chest[0] + s * 10, y); ctx.rotate(s * -0.1);
    const deck = TRIPLE('#FFFDF2', '#E8F0F0', '#A8B8BC');
    smooth(ctx, [[-118, 0], [-96, -14], [40, -16], [118, -4], [124, 2], [96, 14], [-96, 14], [-120, 6]]);
    ctx.fillStyle = linFill(ctx, 0, -16, 0, 14, deck, 0.25, 0.7); ctx.fill(); rim(ctx, -121, -17, 246, 32, deck.rim, 3, 0.2);
    stroke(ctx, '#E8B030', 3, [[-110, 2], [118, 0]]);
    ctx.restore();
  },
  garment: { kind: 'hoodie', main: '#7A8A98', hood: true, pouch: true, sleeve: 'long', cuff: '#6A7888' },
  colours: { pants: '#1A1A22', shoe: '#2A2A34', hair: '#D8B878' }, face: { eyes: 'shades', brows: 'heavy', mouth: 'tight', stubble: true },
  expr: { rest: 'flat', follow: 'grin' },
};
PF.magnetist = { // wild silver hair, brass goggles, a red long coat, the horseshoe pushed out off-axis
  look: 'magnetist', s: -1, headK: 1.08, k: 0.96, hair: 'balding', behind: ['wild'], behindCol: { wild: '#D8DCE6' },
  goggles: '#9AD0C8', gogglesStrap: '#8A5A2A',
  skel: defeatFrom(withSk(PRESENT, { gather: { fW: [236, 176] }, follow: { fW: [292, 160], fE: [254, 182] } })),
  hold: { far: 'magnet' },
  garment: { kind: 'coat', main: '#C8283C', inner: '#C8CCD4', open: 'wide', hem: 'knee', lapels: true, pocket: true, flare: 14 },
  colours: { pants: '#3A3A48', shoe: '#2A2A34', hair: '#D8DCE6' }, face: { eyes: 'wide', brows: 'up', mouth: 'grin', lines: 0.5 },
  expr: { rest: 'grin', follow: 'grin' },
};
PF.old_lantern = { // the Wreckers' leader: sou'wester, navy oilskin, grey beard, a ship's lantern
  look: 'old_lantern', s: -1, headK: 1.06, shoulders: 1.1,
  skel: defeatFrom(withSk(OVERHEAD, { rest: { nE: [96, 234], nW: [96, 280] } })),
  hold: { near: 'lantern' },
  garment: { kind: 'coat', main: '#1E2A48', inner: '#E8DCC4', open: 'v', vDepth: 40, hem: 'knee', buttons: 3, buttonCol: '#C8A040', collar: 'stand', shirtCollar: false, pocket: true },
  feet: 'boot', beard: '#B8B8C0',
  colours: { pants: '#2A2A34', shoe: '#3A2A20', hair: '#A8A8B0' }, face: { beard: true, eyes: 'narrow', brows: 'heavy', mouth: 'smirk', lines: 0.8 },
  expr: { rest: 'smirk', gather: 'smirk', follow: 'shout' },
};
PF.gale_captain = { // a flared navy storm coat with gold trim, a long red scarf flying, the peaked cap
  look: 'duelist_gale', s: -1, headK: 1.05, shoulders: 1.04, hat: 'captain', hatCol: { top: '#F4F6FA', band: NAVY, visor: '#14161E', braid: '#F2C23E' },
  skel: defeatFrom(withSk(STRIKE, { rest: { nE: [92, 226], nW: [118, 262], handN: 'hip' } })),
  garment: { kind: 'coat', main: NAVY, inner: '#F2C23E', open: 'none', collar: 'stand', double: true, hem: 'knee', flare: 26, trim: '#F2C23E', cuff: '#F2C23E' },
  acc: { epaulettes: '#F2C23E' },
  scarf: { col: '#C8283C', long: 1.25, fly: { rest: 0.3, gather: 0.7, follow: 1, recoil: 0.85, defeat: 0.05 } },
  feet: 'boot', colours: { pants: NAVY, shoe: '#1A1A1A', hair: '#C86A3A' }, face: { eyes: 'narrow', brows: 'angled', mouth: 'grin', freckles: true },
  expr: { rest: 'grin', follow: 'shout' },
};
PF.canal_racer = { // the low orange aero helmet, a jersey with a zip, tights, her bike behind
  look: 'duelist_racer', s: -1, headK: 1.04, k: 0.96, shoulders: 0.92, hair: 'tied', glasses: null, hat: 'aero', hatCol: { top: '#F07818' },
  skel: defeatFrom(withSk(STRIKE, { rest: { nE: [92, 226], nW: [118, 262], handN: 'hip' }, follow: { handN: 'fist', handF: 'fist' } })),
  back(ctx, c) { // a city racer leaning behind her: two wheels, a slim frame, flat bars
    const { s } = c, X = (dx) => 160 + s * dx, gy = 478;
    const wheel = (cx) => {
      ctx.strokeStyle = '#1A1A24'; ctx.lineWidth = 7; ell(ctx, cx, gy - 66, 64, 64); ctx.stroke();
      ctx.strokeStyle = rgba('#B8C0C8', 0.8); ctx.lineWidth = 1.2; ctx.beginPath(); for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; ctx.moveTo(cx, gy - 66); ctx.lineTo(cx + Math.cos(a) * 60, gy - 66 + Math.sin(a) * 60); } ctx.stroke();
      blob(ctx, cx, gy - 66, 6, 6, STEEL, { rimW: 1 });
    };
    wheel(X(-96)); wheel(X(70));
    const fr = '#F07818';
    stroke(ctx, fr, 7, [[X(-96), gy - 66], [X(-30), gy - 70], [X(-50), gy - 170], [X(-96), gy - 66]], false);
    stroke(ctx, fr, 7, [[X(-30), gy - 70], [X(40), gy - 160], [X(-50), gy - 170]]);
    stroke(ctx, fr, 6, [[X(40), gy - 160], [X(70), gy - 66]]);
    stroke(ctx, '#1A1A24', 6, [[X(34), gy - 176], [X(56), gy - 182]]);
    part(ctx, [[X(-70), gy - 184, 1], [X(-34), gy - 186, 1], [X(-36), gy - 176, 1], [X(-68), gy - 176, 1]], T('#1A1A24'), { rimW: 1.4 });
    stroke(ctx, '#1A1A24', 5, [[X(-50), gy - 170], [X(-52), gy - 180]]);
    blob(ctx, X(46), gy - 186, 6, 5, STEEL, { rimW: 1.2 }); // the bell
  },
  garment: { kind: 'jersey', main: '#F07818', open: 'zip', sleeve: 'short', piping: '#FFFFFF' },
  colours: { pants: '#1A1A24', shoe: '#F4F4F4', hair: '#E8C860' }, sole: '#1A1A24', face: { eyes: 'wide', brows: 'up', mouth: 'grin', freckles: true },
  expr: { rest: 'grin', follow: 'grin' },
};
PF.collector = { // cream linen suit, panama, a loupe in one eye, the velvet tray held out like a menu
  look: 'collector', s: -1, headK: 1.06, hat: 'panama', hatCol: { top: '#E8DCC0', band: '#6A1E3A' }, face2: ['loupe'],
  skel: defeatFrom(withSk(PRESENT, { rest: { fW: [232, 262], fE: [214, 236] }, gather: { fW: [246, 222], fE: [228, 230] }, follow: { fW: [292, 214], fE: [256, 214] } })),
  hold: { far: 'tray' }, holdUnder: { far: true },
  garment: { kind: 'suit', main: '#E8DCC0', inner: '#9AD0E8', open: 'v', vDepth: 44, lapels: true, tie: '#6A1E3A', buttons: 2, pocket: true },
  colours: { pants: '#E8DCC0', shoe: '#6A3A1A', hair: '#C8C0B0' }, hair: 'crop', face: { eyes: 'narrow', brows: 'up', mouth: 'smirk', lines: 0.4 },
  expr: { rest: 'smirk', gather: 'smirk', follow: 'grin' },
};
PF.el_arquitecto = { // beret, round glasses, an ochre waistcoat, stone dust, the set square measuring you
  look: 'duelist_arq', s: -1, headK: 1.06, hat: 'beret', hatCol: { top: '#2A2A34' }, face2: ['pencil'], glasses: '#3A3A44', glassesStyle: 'round',
  skel: defeatFrom(withSk(PRESENT, { gather: { fW: [240, 150], fE: [232, 210] } })),
  hold: { far: 'setsquare' },
  garment: { kind: 'waistcoat', main: '#C8963A', inner: '#F4F0E8', open: 'v', vDepth: 26, buttons: 4, buttonCol: '#6A4A2A', pocket: true, sleeveCol: '#F4F0E8', belt: '#6A4A2A' },
  acc: { dust: true },
  colours: { pants: '#4A4038', shoe: '#2A1E18', hair: '#C8C8D0' }, hair: 'side', face: { eyes: 'soft', brows: 'heavy', mouth: 'smile', lines: 0.9, moustache: true },
  expr: { rest: 'smile', follow: 'focus' },
};
PF.gorge_guardian = { // a gold-visored climbing helmet, a terracotta cape, harness, a coil of rope
  look: 'duelist_gorge', s: -1, headK: 1.05, shoulders: 1.05, hat: 'guardian', hatCol: { top: '#D8A03A' },
  skel: defeatFrom(withSk(STRIKE, { rest: { handN: 'fist', handF: 'fist' }, follow: { handN: 'fist' } })),
  cape: { main: '#C0603A', lining: '#8A3E22', len: 120, wide: 30 }, capeSway: { gather: 14, follow: 26, recoil: -10 },
  garment: { kind: 'jacket', main: '#3A3A44', open: 'zip', sleeve: 'long', cuff: '#2A2A30' },
  acc: { harness: '#E8B030', rope: true },
  feet: 'boot', colours: { pants: '#6A4A30', shoe: '#4A2A1A', hair: '#3A2418' }, face: { eyes: 'narrow', brows: 'heavy', mouth: 'flat', stubble: true },
  expr: { rest: 'flat' },
};
PF.atlas_mirage = { // a split indigo cloak with saffron lining, a crimson sash, the crescent staff, a hood
  look: 'duelist_atlas', s: -1, headK: 1.05, k: 0.97, hat: 'hood', behind: ['hoodBack'], hatCol: { top: '#3A2A8A', lining: '#F4B42A' },
  skel: defeatFrom(withSk(PRESENT, {
    rest: { fE: [222, 236], fW: [236, 276], handN: 'open', nE: [118, 230], nW: [150, 214] },
    gather: { fE: [232, 196], fW: [244, 150], nE: [96, 230], nW: [108, 272] },
    follow: { fE: [252, 200], fW: [286, 210] },
    recoil: { fE: [200, 220], fW: [188, 178], handF: 'hold' },
  })),
  hold: { far: 'staff' },
  cape: { main: '#3A2A8A', lining: '#F4B42A', len: 156 }, capeSway: { gather: 10, follow: 34, recoil: -14 },
  garment: { kind: 'robe', main: '#3A2A8A', inner: '#F4B42A', open: 'v', vDepth: 44, hem: 'calf', flare: 18, sleeveCol: '#3A2A8A', cuff: '#F4B42A', shirtCollar: false },
  acc: { sash: '#C8283C' },
  colours: { pants: '#F4B42A', shoe: '#C8742A', hair: '#1A1410' }, face: { eyes: 'narrow', brows: 'angled', mouth: 'smirk' },
  expr: { rest: 'smirk', gather: 'focus', follow: 'focus' },
};
PF.final_call = { // peaked cap, moustache, a headset mic, the radio at his mouth
  look: 'final_call', s: -1, headK: 1.06, shoulders: 1.06, hat: 'captain', hatCol: { top: NAVY, band: '#101830', visor: '#0E0E12', braid: '#F2C23E' }, face2: ['headset'],
  skel: defeatFrom(withSk(PRESENT, { rest: { fW: [226, 270] }, gather: { fE: [216, 196], fW: [198, 138], head: [156, 88, -0.04] }, follow: { handN: 'point', nE: [174, 196], nW: [226, 182], fE: [212, 196], fW: [196, 140], farFront: false } })),
  hold: { far: 'radio' },
  garment: { kind: 'uniform', main: NAVY, inner: '#D8DCE6', open: 'v', vDepth: 30, tie: '#1A1A24', lapels: true, buttons: 3, buttonCol: '#F2C23E', pocket: true, belt: '#14161E' },
  acc: { epaulettes: '#F2C23E' },
  colours: { pants: NAVY, shoe: '#0E0E12', hair: '#3A2418' }, face: { moustache: true, eyes: 'narrow', brows: 'heavy', mouth: 'flat' },
  expr: { rest: 'flat', gather: 'focus', follow: 'shout' },
};
PF.standby = { // a gate agent's navy coat, silver hair pinned up, a red scarf, the pass between two fingers
  look: 'standby', s: -1, headK: 1.06, k: 0.97, shoulders: 0.9, hair: 'side', behind: ['bun'], behindCol: { bun: '#C8CCD8' }, hat: 'none',
  skel: (() => {
    const sk = defeatFrom(withSk(PRESENT, { rest: { fE: [214, 230], fW: [226, 196], nE: [100, 238], nW: [108, 296] } }));
    // her second half: the pass lowered to the hip, shoulders down, head tilted
    sk.phase = P({ ...sk.rest, head: [154, 96, 0.14], neck: [158, 156], chest: [156, 206], nS: [114, 178], fS: [198, 176], fE: [212, 246], fW: [218, 300], lean: 0.03 });
    return sk;
  })(),
  hold: { far: 'pass' },
  garment: { kind: 'coat', main: '#1A2448', inner: '#F4F4F4', open: 'v', vDepth: 38, lapels: true, hem: 'knee', buttons: 2, flare: 8 },
  scarf: { col: '#C8283C', long: 0.45, fly: { follow: 0.4 } },
  colours: { pants: '#1A2448', shoe: '#1A1A1A', hair: '#C8CCD8' }, face: { eyes: 'soft', brows: 'flat', mouth: 'flat', lines: 0.3 },
  expr: { rest: 'flat', gather: 'flat', follow: 'focus', phase: 'worry' }, poses: ['phase'],
};
PF.dr_sami = { // white coat over teal scrubs, stethoscope, the clipboard
  look: 'doctor', s: -1, headK: 1.06,
  skel: defeatFrom(withSk(PRESENT, { follow: { handN: 'point', nE: [174, 198], nW: [228, 186], fE: [220, 222], fW: [236, 250], farFront: false } })),
  hold: { far: 'clipboard' },
  garment: { kind: 'coat', main: '#FAFBFD', inner: '#2AA89A', open: 'wide', hem: 'knee', lapels: true, pocket: true, shirtCollar: false },
  acc: { stethoscope: true },
  colours: { pants: '#238A80', shoe: '#F4F4F4', hair: '#1E1612' }, sole: '#C8D0D8', face: { eyes: 'round', brows: 'flat', mouth: 'smile', stubble: true },
  expr: { rest: 'smile', follow: 'focus' },
};
PF.painter = { // Montmartre: a paint-flecked smock, a neckerchief, flat cap, palette and brush
  look: 'local', s: -1, headK: 1.06, k: 0.98, hat: 'flatcap', hatCol: { top: '#3A4A6A' },
  skel: defeatFrom(withSk(STRIKE, { rest: { handN: 'hold', nE: [100, 236], nW: [116, 280], fE: [216, 236], fW: [232, 270], handF: 'hold' }, gather: { handN: 'hold', handF: 'hold', fW: [236, 262] }, follow: { handN: 'hold', handF: 'hold', fW: [246, 270], fE: [236, 230] }, recoil: { handN: 'hold' } })),
  hold: { near: 'brush', far: 'palette' }, holdUnder: { far: true },
  garment: { kind: 'smock', main: '#EDE6D6', collar: 'crew', hem: 'thigh', sleeve: 'long', cuff: '#D8CFBC' },
  acc: { paint: true },
  scarf: { col: '#C8283C', long: 0.3, fly: {} },
  colours: { pants: '#3A4A6A', shoe: '#6A3A1A', skin: '#C89064', hair: '#1A1410' }, hair: 'crop', face: { eyes: 'soft', brows: 'up', mouth: 'smile', beard: true },
  expr: { rest: 'smile' },
};
PF.busker = { // long hair, a pink cardigan over a yellow shirt, the guitar across the front
  look: 'friend', s: -1, headK: 1.06, k: 0.97, shoulders: 0.94, hair: 'long',
  skel: defeatFrom(withSk(STRIKE, {
    rest: { nE: [100, 226], nW: [118, 196], handN: 'fist', fE: [214, 242], fW: [180, 266], handF: 'open', farFront: true },
    gather: { nE: [98, 222], nW: [116, 190], handN: 'fist', fE: [222, 230], fW: [206, 228], handF: 'open', farFront: true },
    follow: { nE: [104, 222], nW: [122, 194], handN: 'fist', fE: [226, 250], fW: [190, 300], handF: 'open', farFront: true },
    recoil: { nE: [104, 230], nW: [120, 198], handN: 'fist', fE: [208, 244], fW: [178, 266], handF: 'relax', farFront: true },
  })),
  garment: { kind: 'cardigan', main: '#E86A8A', inner: '#F2C23E', open: 'v', vDepth: 64, sleeve: 'long' },
  acc: { guitar: true },
  colours: { pants: '#3A4A7A', shoe: '#F4F4F4', hair: '#3A2418' }, face: { eyes: 'soft', brows: 'kind', mouth: 'grin' },
  expr: { rest: 'smile', gather: 'grin', follow: 'shout' },
};
PF.cafe_regular = { // le Grand Maître: beret, a striped shirt, a brown apron, a black knight and an espresso
  look: 'barista', s: -1, headK: 1.06, hat: 'beret', hatCol: { top: '#1E1E28' },
  skel: defeatFrom(withSk(PRESENT, { rest: { handN: 'hold', nE: [100, 236], nW: [112, 270] }, gather: { handN: 'hold' }, follow: { handN: 'hold' }, recoil: { handN: 'hold' } })),
  hold: { far: 'knight', near: 'espresso' },
  garment: { kind: 'shirt', main: '#FFFFFF', stripes: '#2A3A7A', collar: 'crew', sleeve: 'long' },
  acc: { apron: '#4A3020', apronLen: 104 },
  colours: { pants: '#2A2A34', shoe: '#1A1A1A', hair: '#2A1A14' }, hair: 'crop', face: { eyes: 'narrow', brows: 'heavy', mouth: 'smirk', lines: 0.6, moustache: true },
  expr: { rest: 'smirk', follow: 'focus' },
};
PF.backpacker = { // the 70-litre pack, a bucket hat, flip-flops, the map upside down
  look: 'backpacker', s: -1, headK: 1.06, k: 0.97,
  skel: defeatFrom(withSk(PRESENT, {})),
  hold: { far: 'map' },
  back(ctx, c) { // the pack: a tall rounded bag behind the shoulders, a rolled mat on top
    const { J, s } = c, X = (dx) => J.chest[0] + s * dx, top = J.chest[1] - 70;
    const g = T('#3A8A5A');
    part(ctx, [[X(-30), top + 10], [X(-74), top + 30], [X(-86), top + 120], [X(-80), top + 200], [X(-30), top + 214], [X(10), top + 190], [X(14), top + 30]], g, { rimW: 3 });
    stroke(ctx, rgba(hexOf(g.shade), 0.8), 3, [[X(-80), top + 110], [X(0), top + 112]]);
    part(ctx, [[X(-82), top - 6, 1], [X(-6), top - 10, 1], [X(-4), top + 18, 1], [X(-82), top + 22, 1]], T('#D8B05A'), { lin: true, rimW: 2 });
  },
  garment: { kind: 'jacket', main: '#5A7A9A', inner: '#C84A3A', open: 'zip', sleeve: 'long' },
  acc: { straps: '#2A3A2A' },
  feet: 'flipflop', flipflop: '#2A8AC8',
  colours: { pants: '#7A6A4A', hair: '#8A5A2A' }, face: { eyes: 'wide', brows: 'up', mouth: 'grin', freckles: true },
  expr: { rest: 'grin', follow: 'grin' },
};
PF.wrecker = { // a striped jersey, a red toque, sea boots, a "borrowed" cone swung overhead
  look: 'wrecker', s: -1, headK: 1.05, shoulders: 1.06,
  skel: defeatFrom(withSk(OVERHEAD, {})),
  hold: { near: 'cone' },
  garment: { kind: 'jersey', main: '#F4F4F4', stripes: '#1E2A48', stripeGap: 18, stripeW: 8, collar: 'crew', collarCol: '#1E2A48', sleeve: 'long' },
  feet: 'boot', colours: { pants: '#4A4A3A', shoe: '#2A2A2A', hair: '#4A2A1A' }, face: { eyes: 'narrow', brows: 'heavy', mouth: 'grin', stubble: true },
  expr: { rest: 'grin', follow: 'shout' },
};
PF.peeper = { // a leaf-peeper: olive bucket hat and field jacket, plaid scarf, a long lens at the maples
  look: 'peeper', s: -1, headK: 1.06,
  skel: defeatFrom(withSk(PRESENT, { gather: { fE: [222, 200], fW: [208, 150], nE: [140, 220], nW: [170, 166], handN: 'fist' }, rest: { fW: [226, 280] } })),
  hold: { far: 'bigcam' },
  garment: { kind: 'jacket', main: '#7A8A4A', inner: '#F4EAD8', open: 'zip', hem: 'thigh', pocket: true, sleeve: 'long' },
  scarf: { col: '#B8483C', long: 0.5, fly: { follow: 0.4 } },
  front(ctx, c) { // one falling maple leaf by the shoulder (rest and gather)
    if (c.name !== 'rest' && c.name !== 'gather') return;
    const { J, s } = c; const x = J.head[0] + s * 70, y = J.head[1] + 70 + (c.frame ? 6 : 0);
    ctx.save(); ctx.translate(x, y); ctx.rotate(0.5);
    smooth(ctx, [[0, -16, 1], [5, -6, 1], [14, -10, 1], [10, 0, 1], [16, 6, 1], [4, 6, 1], [2, 14, 1], [-2, 14, 1], [-4, 6, 1], [-16, 6, 1], [-10, 0, 1], [-14, -10, 1], [-5, -6, 1]]);
    ctx.fillStyle = '#D8482A'; ctx.fill(); ctx.restore();
  },
  colours: { pants: '#3A4A6A', shoe: '#6A3A1A', hair: '#C87A3A' }, face: { eyes: 'round', brows: 'up', mouth: 'open' },
  expr: { rest: 'grin', gather: 'focus' },
};

// ── Team Layover: Dee, Lay and Carry-On in one frame ─────────────────────
PF.dee = { // Dee: navy cap, orange hi-vis with ticket-red piping, two marshalling wands
  look: 'dee', s: -1, headK: 1.06, shoulders: 1.02,
  skel: (() => { const sk = defeatFrom(withSk(PRESENT, { rest: { handN: 'hold', nW: [112, 284] }, gather: { handN: 'hold' }, follow: { handN: 'hold', nW: [100, 250] }, recoil: { handN: 'hold' } })); sk.phase = P({ ...sk.follow, nE: [100, 230], nW: [114, 270], fE: [252, 186], fW: [288, 168] }); return sk; })(),
  hold: { near: 'wands', far: 'wands' },
  garment: { kind: 'hivis', main: '#1E2A5A', hivis: '#F07828', piping: '#B8283A', collar: 'shirt', sleeve: 'long' },
  acc: { lanyard: '#B8283A' },
  colours: { pants: '#2A3040', shoe: '#1A1A1A', hair: '#5A2A1A' }, hair: 'side', face: { eyes: 'round', brows: 'angled', mouth: 'grin' },
  expr: { rest: 'grin', gather: 'smirk', follow: 'shout', phase: 'shout' },
};
PF.lay = { // Lay: a flat-top, yellow hi-vis, the red stamp brought down overhead
  look: 'lay', s: -1, headK: 1.06, hat: 'flattop', hatCol: { top: '#1A1410' },
  skel: (() => { const sk = defeatFrom(withSk(OVERHEAD, {})); sk.phase = P({ ...sk.gather }); return sk; })(),
  hold: { near: 'stamp' },
  garment: { kind: 'hivis', main: '#1E2A5A', hivis: '#E8E030', piping: '#B8283A', collar: 'shirt', sleeve: 'long' },
  acc: { lanyard: '#B8283A' },
  colours: { pants: '#1E2A5A', shoe: '#1A1A1A', skin: '#A87048', hair: '#1A1410' }, face: { eyes: 'narrow', brows: 'heavy', mouth: 'flat' },
  expr: { rest: 'flat', gather: 'focus', follow: 'shout', phase: 'smirk' },
};
const PAIR = { w: 480, lay: { ox: 86, k: 0.95 }, dee: { ox: -14, k: 1 }, goose: { x: -124 } }; // ox in facing units (+ = behind)
function paintPair(ctx, a) {
  const s = -1, cx = PAIR.w / 2;
  // Lay stands behind and to the back; Dee in front; Carry-On out ahead at their feet
  paintPerson(ctx, PF.lay, a, cx - 160 - s * PAIR.lay.ox, PAIR.lay.k);
  paintPerson(ctx, PF.dee, a, cx - 160 - s * PAIR.dee.ox, PAIR.dee.k);
  goose(ctx, cx - s * PAIR.goose.x, s, a.pose, a.frame);
}

// ── registrations ─────────────────────────────────────────────────────
const BASE_POSES = ['rest', 'gather', 'follow', 'recoil', 'defeat'];
const SPECS = {}; // id → { size, pivot, poses, draw, rig: { s, board, soles(pose) } }
// every master carries MARGIN A of air either side of the 320 A figure box, so a thrust prop or a
// trailing ticket is never cut; the pivot stays between the feet (skeleton x − 160 = offset from the pivot)
const MARGIN = 64;
function personSpec(Pf) {
  return { size: [320 + MARGIN * 2, 480], pivot: [160 + MARGIN, 480], poses: [...BASE_POSES, ...(Pf.poses || [])], draw(ctx, a) { ctx.translate(MARGIN, 0); paintPerson(ctx, Pf, a); }, Pf };
}
for (const id of ['youssef', 'youssef_boot', 'youssef_recovered', 'tide_warden', 'lab_mate', 'tower_ace', 'bar_judge', 'local3', 'magnetist', 'old_lantern', 'gale_captain', 'canal_racer', 'collector', 'el_arquitecto', 'gorge_guardian', 'atlas_mirage', 'final_call', 'standby', 'dr_sami', 'painter', 'busker', 'cafe_regular', 'backpacker', 'wrecker', 'peeper']) SPECS[id] = personSpec(PF[id]);
SPECS.dee_lay = { size: [PAIR.w + MARGIN * 2, 480], pivot: [PAIR.w / 2 + MARGIN, 480], poses: [...BASE_POSES, 'phase'], draw(ctx, a) { ctx.translate(MARGIN, 0); paintPair(ctx, a); }, pair: true };
SPECS.rival_fate = { size: [320 + MARGIN * 2, 480], pivot: [160 + MARGIN, 480], poses: [...BASE_POSES, 'phase'], draw(ctx, a) { ctx.translate(MARGIN, 0); paintFate(ctx, a); }, fate: true };
// the same figures under the keys the trainer path asks for (main.js uses trainerLook when a story
// foe has no DUELIST_DRAW entry; Team Layover's route encounter uses the 'grunt' look)
const ALIAS = { doctor: 'dr_sami', local: 'painter', friend: 'busker', barista: 'cafe_regular', grunt: 'dee_lay', duelist_tide: 'tide_warden', duelist_ace: 'tower_ace', duelist_gale: 'gale_captain', duelist_racer: 'canal_racer', duelist_arq: 'el_arquitecto', duelist_gorge: 'gorge_guardian', duelist_atlas: 'atlas_mirage', researcher: 'lab_mate' };
const ALL_IDS = [...Object.keys(SPECS), ...Object.keys(ALIAS)];
for (const id of ALL_IDS) {
  const sp = SPECS[ALIAS[id] || id];
  registerDuelist(id, {
    size: sp.size, pivot: sp.pivot, poses: sp.poses,
    shadow: { contact: [70, 14], cast: true },
    draw(ctx, a) { try { sp.draw(ctx, a); } catch (e) { if (typeof console !== 'undefined') console.error('duelist', id, a.pose, e); } },
  });
}

// ── the Warden's board as its own grounded object (gate-1 04) ─────────
/** Once the stage stands the board separately, call setDuelBoardDetached(true) before baking the figures. */
const BOARD = { detached: false };
export function setDuelBoardDetached(on = true) { BOARD.detached = !!on; }
const BOARD_SPEC = { size: [80, 480], pivot: [40, 470], shadow: { contact: [30, 6], cast: true },
  draw(ctx, a) { longboard(ctx, 40, 120, 470, a.s || -1); } };
/**
 * The board planted beside a duellist, baked at the figure's own scale.
 * heightPx = the device height the figure's 480 A master is baked to.
 * → canvas with .hd = { pivot, bounds, pxPerA, offsetA } where offsetA is the
 * board pivot's x offset in A from the figure pivot (the board stands at the
 * same marks in every pose), or null when the duellist carries no board.
 */
export function duelBoardCanvas(id, heightPx = 480) {
  const Pf = PF[ALIAS[id] || id];
  if (!Pf || !Pf.board) return null;
  const pxPerA = heightPx / 480;
  const sf = bake(BOARD_SPEC, { raster: 64 * pxPerA, extra: { s: Pf.s } });
  sf.canvas.hd = { pivot: sf.pivot, bounds: sf.bounds, pxPerA: sf.pxPerA, offsetA: -Pf.s * 112, id: id + ':board' };
  return sf.canvas;
}

// ── fitted feet for the stage (gate-1 03) ─────────────────────────────
/**
 * The figure's ground contacts in pose `pose`, after the sole fit and the
 * figure's own scale: [{ dx, y, rx, ry }] in A of the master, dx from the
 * pivot (already mirrored to the figure's facing), y the contact centre
 * (1 A inside the sole). Shoes 27×5, bare feet 21×5 (Fate's hem 40×6,
 * the goose's feet 14×4). Stand each at pivot + dx·kA, footY − (480 − y)·kA.
 */
export function duelSoles(id, pose = 'rest') {
  const key = ALIAS[id] || id, sp = SPECS[key];
  if (!sp) return null;
  if (sp.fate) return [{ dx: 40, y: 477, rx: 46, ry: 6 }, { dx: -42, y: 477, rx: 40, ry: 6 }];
  const one = (Pf, ox = 0, kk = 1, pivotX = 160) => {
    const { J, depth } = jointsOf(Pf, pose, 0);
    const k = (Pf.k || 1) * kk, bare = Pf.feet === 'barefoot' || Pf.feet === 'flipflop';
    return [J.nA, J.fA].map((an) => {
      const cx = an[0] + Pf.s * (bare ? 8 : 10), cy = an[1] + depth - 1;
      const x = 160 + (cx - 160) * k + ox, y = 478 - (478 - cy) * k;
      return { dx: x - pivotX, y, rx: (bare ? 21 : 27) * k, ry: 5 * k };
    });
  };
  if (sp.pair) {
    const s = -1, cx = PAIR.w / 2;
    return [...one(PF.lay, cx - 160 - s * PAIR.lay.ox, PAIR.lay.k, cx), ...one(PF.dee, cx - 160 - s * PAIR.dee.ox, PAIR.dee.k, cx),
      { dx: -s * PAIR.goose.x - 5 * s, y: 477, rx: 14, ry: 4 }, { dx: -s * PAIR.goose.x + 17 * s, y: 477, rx: 14, ry: 4 }];
  }
  return one(sp.Pf);
}

// ── the rig for Owner G's motion (read only) ──────────────────────────
// SKEL[id][pose]: joints facing right (G mirrors with DUEL[id].s), with the
// sole fit and the figure's scale applied, so heel pins and contacts read the
// painted feet. DUEL[id]: { s, board, look }.
const SKEL = {}, DUEL = {};
function fittedSkel(Pf, ox = 0, kk = 1, pivotX = 160) {
  const out = {};
  for (const pose of Object.keys(Pf.skel)) {
    const { J } = jointsOf(Pf, pose, 0), k = (Pf.k || 1) * kk, raw = Pf.skel[pose];
    const o = { ...raw };
    for (const j in J) {
      const x = 160 + (J[j][0] - 160) * k + ox, y = 478 - (478 - J[j][1]) * k;
      o[j] = [160 + Pf.s * (x - pivotX), y]; // back to facing-right about the pivot
      if (j === 'head') o[j].push(raw.head[2] || 0);
    }
    out[pose] = o;
  }
  return out;
}
for (const id of ALL_IDS) {
  const key = ALIAS[id] || id, sp = SPECS[key];
  if (sp.fate) { SKEL[id] = FATE_SKEL; DUEL[id] = { s: -1, board: false, look: 'fate' }; continue; }
  if (sp.pair) { SKEL[id] = fittedSkel(PF.dee, PAIR.w / 2 - 160 + PAIR.dee.ox, PAIR.dee.k, PAIR.w / 2) /* -s·ox with s = −1 */; DUEL[id] = { s: -1, board: false, look: 'dee' }; continue; }
  SKEL[id] = fittedSkel(sp.Pf); DUEL[id] = { s: sp.Pf.s, board: !!sp.Pf.board, look: sp.Pf.look };
}
export const DUEL_RIG = { SKEL, DUEL };
/** Every duel figure id this module registers (canonical ids and their aliases). */
export const DUELIST_IDS = ALL_IDS;

// ── Worked example (contract only, not a real duellist id) ──
// A neutral mannequin so tests and Owner G can exercise every pose.
registerDuelist('example_duelist', {
  draw(ctx, a) {
    const lean = { rest: 0, gather: -10, follow: 14, recoil: -18 }[a.pose] || 0;
    const breathe = a.frame ? 2 : 0;
    ctx.translate(160, 480);
    ctx.rotate((lean * Math.PI) / 180 / 3);
    ctx.fillStyle = '#5C7A9E';
    ctx.beginPath(); ctx.moveTo(-60, -230 - breathe); ctx.lineTo(60, -230 - breathe); ctx.lineTo(48, -110); ctx.lineTo(-48, -110); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#293C58'; ctx.fillRect(-46, -112, 38, 108); ctx.fillRect(8, -112, 38, 108);
    ctx.fillStyle = '#D9A070'; ctx.beginPath(); ctx.ellipse(0, -300 - breathe, 52, 62, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2A1E1A'; ctx.beginPath(); ctx.ellipse(0, -340 - breathe, 54, 30, 0, Math.PI, Math.PI * 2); ctx.fill();
  },
});
void taper;
