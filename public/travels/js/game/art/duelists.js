// ═══════════════════════════════════════════════
// ART · DUELLISTS — Owner D (cast; consumed by Owner G's fight stage). Contract: contracts.md §D.
//
// registerDuelist(id, DuelistSpec) — id = a DUELIST_DRAW key (tide_warden,
//   lab_mate, …), 'rival_fate', or a LOOKS key for route travellers (used
//   by makeTrainerBattleSprite). Registered ids flow through the existing
//   factories (makeDuelistSprite / makeRivalSprite / makeTrainerBattleSprite)
//   to duel.js with no call-site change; the canvases carry
//   .hd = { pivot, bounds, pxPerA, pose } so the stage can stand them on their feet.
// DuelistSpec:
//   size: [320, 480]   A master (§8): 4.2 heads, three-quarter profile looking inward
//   pivot: [160, 480]  between the feet
//   poses: ['rest', 'gather', 'follow', 'recoil']
//   draw(ctx, a)       a = { pose, frame (0 / 1 idle), id, raster }. Paint layers
//                      (head, forearm, coat) so Owner G can re-bake per pose.
// duelistPoses(id, heightPx) in sprites.js bakes every pose at the stage's
// real device height (no CSS upscale).
//
// ── THE DUEL RIG (Owner D) ───────────────────────────────────────────────
// One skeleton per pose (joints in A, facing right), mirrored in coordinates
// for a figure on the right (s = −1) so the light stays upper-left. Layers,
// back to front: board/prop → far arm → far leg → near leg → hips → coat →
// near arm → neck → head (drawHeadHD from portraits.js, the same face as the
// speech bust). A figure = identity(look) + a DUEL profile: facing, head
// scale, the action each pose shows, the expression each pose wears.
// Hero on the left faces right (s = +1); opponents face left (s = −1).
// ═══════════════════════════════════════════════

import { registerDuelist, bake } from './core.js';
import { mix, rgba, tones, smooth, roundFill, linFill, rim, part, blob, occlusion, identity, TRIPLE, INK, knownLook } from './people.js';
import { drawHeadHD } from './portraits.js';

const hexOf = (c) => { if (String(c)[0] === '#') return c; const m = String(c).match(/[\d.]+/g); return '#' + m.slice(0, 3).map((v) => Math.round(+v).toString(16).padStart(2, '0')).join(''); };
function ell(ctx, x, y, rx, ry, r = 0) { ctx.beginPath(); ctx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), r, 0, Math.PI * 2); }

// ── skeletons (facing right; x about the body centre 160) ──────────────
// j: neck, chest (centre of the ribcage), hip (pelvis centre), nS/fS near/far shoulder,
// nE/fE elbows, nW/fW wrists, nH/fH hip joints, nK/fK knees, nA/fA ankles,
// lean (torso rotation, rad), head [x, y, tilt], handN/handF: 'open' | 'fist' | 'camera' | 'relax'
const BASE = {
  head: [160, 84, 0], neck: [162, 146], chest: [160, 196], hip: [160, 300],
  nS: [114, 168], fS: [202, 166], nE: [102, 236], fE: [216, 232], nW: [110, 298], fW: [214, 290],
  nH: [138, 304], fH: [184, 300], nK: [130, 386], fK: [196, 382], nA: [122, 458], fA: [204, 452],
  lean: 0, handN: 'relax', handF: 'relax',
};
const P = (over) => ({ ...BASE, ...over });
const SKEL = {
  // Youssef: rest with the camera hanging; gather lifts the camera to the eye;
  // follow throws the free hand forward (the shot taken); recoil flinches behind a raised forearm.
  youssef: {
    // D4: the camera-side shoulder drops 6 A, the elbow bends 12 A out and the hand
    // holds the camera with a visible thumb; the far arm hangs loose, not parallel
    rest: P({ nS: [114, 174], nE: [96, 236], nW: [104, 286], handN: 'holdcam', fE: [220, 230], fW: [210, 286], handF: 'relax' }),
    gather: P({ head: [154, 88, -0.06], neck: [158, 150], chest: [156, 200], lean: -0.06, nS: [110, 172], fS: [198, 170], nE: [146, 226], nW: [178, 196], fE: [226, 214], fW: [206, 186], handN: 'camera', handF: 'grip', nK: [126, 384], fK: [204, 384], fA: [218, 452] }),
    follow: P({ head: [178, 92, 0.08], neck: [176, 152], chest: [172, 204], hip: [164, 300], lean: 0.12, nS: [126, 172], fS: [214, 174], nE: [104, 230], nW: [88, 276], fE: [250, 180], fW: [276, 162], handN: 'fist', handF: 'open', nH: [140, 304], fH: [188, 300], nK: [112, 384], nA: [86, 456], fK: [224, 378], fA: [236, 456] }),
    recoil: P({ head: [140, 94, -0.16], neck: [146, 154], chest: [148, 204], hip: [156, 300], lean: -0.14, nS: [104, 176], fS: [190, 170], nE: [150, 196], nW: [196, 138], fE: [214, 240], fW: [222, 296], handN: 'open', handF: 'relax', nK: [126, 388], nA: [112, 460], fK: [190, 384], fA: [198, 456] }),
  },
  // The Tide Warden: rest with a hand on the hip; gather draws the arm back like a set rising;
  // follow sweeps the open hand through (the wave breaking); recoil braces with the shoulder.
  tide_warden: {
    // D4: palm laid across the waist seam, the thumb broken 5 A from the fingers
    rest: P({ nE: [88, 226], nW: [116, 262], handN: 'hip', fE: [222, 232], fW: [212, 290] }),
    gather: P({ head: [152, 86, -0.05], neck: [156, 148], chest: [154, 198], lean: -0.08, nS: [110, 170], fS: [196, 166], nE: [84, 202], nW: [70, 150], handN: 'open', fE: [214, 226], fW: [224, 278], nK: [122, 384], nA: [104, 456] }),
    follow: P({ head: [178, 90, 0.07], neck: [176, 150], chest: [172, 202], hip: [164, 300], lean: 0.13, nS: [126, 170], fS: [214, 172], nE: [172, 196], nW: [228, 178], fE: [240, 222], fW: [266, 250], handN: 'open', handF: 'open', nK: [116, 386], nA: [92, 458], fK: [222, 380], fA: [234, 456] }),
    recoil: P({ head: [142, 96, -0.14], neck: [148, 154], chest: [150, 204], hip: [156, 302], lean: -0.13, nS: [106, 176], fS: [192, 172], nE: [136, 214], nW: [176, 172], handN: 'fist', fE: [208, 244], fW: [214, 300], nK: [124, 388], nA: [110, 460], fK: [192, 384], fA: [204, 456] }),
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
/** A hand: palm + grouped fingers + thumb, oriented along `ang`. kind: relax | open | fist | hip | grip | camera */
function hand(ctx, F, at, ang, kind, s, scale = 1) {
  const k = F.skin;
  ctx.save(); ctx.translate(at[0], at[1]); ctx.rotate(ang); ctx.scale(scale, scale * s);
  // in local space +x runs out along the forearm, +y towards the thumb side
  if (kind === 'fist' || kind === 'grip' || kind === 'camera') {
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
const ang = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]);
/** D4: the near hand holding the hanging camera: fingers wrapped round the grip, the thumb curled over the top. */
function holdCamera(ctx, F, cam, s) {
  const k = F.skin, P = (dx, dy) => [cam[0] + s * dx, cam[1] + dy];
  const pts = (arr) => arr.map(([x, y]) => P(x, y));
  // palm behind the grip, fingers wrapping onto the front face
  part(ctx, pts([[-31, -8], [-26, -15], [-18, -16], [-12, -11], [-10, 2], [-12, 12], [-20, 15], [-28, 11], [-32, 2]]), k, { rimW: 3, focus: [0.3, 0.2] });
  ctx.strokeStyle = rgba(hexOf(k.shade), 0.8); ctx.lineWidth = 1.6;
  ctx.beginPath();
  for (const y of [-6, 0, 6]) { const a = P(-21, y), b = P(-11.5, y + 1.2); ctx.moveTo(a[0], a[1]); ctx.quadraticCurveTo(...P(-15, y - 1), b[0], b[1]); }
  ctx.stroke();
  // the thumb, curled over the top edge of the body (5 A break from the fingers)
  part(ctx, pts([[-27, -14], [-22, -21], [-13, -24], [-6, -21.5], [-6.5, -17], [-14, -18], [-21, -13]]), k, { rimW: 2.4, focus: [0.3, 0.2] });
  ctx.strokeStyle = rgba(hexOf(k.shade), 0.7); ctx.lineWidth = 1.2;
  ctx.beginPath(); const n0 = P(-9, -22.6), n1 = P(-7, -18.4); ctx.moveTo(n0[0], n0[1]); ctx.lineTo(n1[0], n1[1]); ctx.stroke();
}
/** D4: an open palm laid across the waist seam, fingers towards the belly, the thumb broken back. u = ±1 towards the body. */
function hipHand(ctx, F, wr, u) {
  const k = F.skin, P = (a, b) => [wr[0] + u * a, wr[1] + b];
  const pts = (arr) => arr.map(([x, y]) => P(x, y));
  part(ctx, pts([[-3, -6], [8, -9], [20, -8], [28, -4], [29, 2], [22, 6], [8, 7], [-2, 5]]), k, { rimW: 3, focus: [0.3, 0.2] });
  ctx.strokeStyle = rgba(hexOf(k.shade), 0.75); ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (const b of [-3.5, 0.5, 4]) { const a0 = P(15, b), a1 = P(27, b * 0.7); ctx.moveTo(a0[0], a0[1]); ctx.lineTo(a1[0], a1[1]); }
  ctx.stroke();
  // thumb: back towards the spine, separated from the index by a 5 A notch
  part(ctx, pts([[2, 4], [-4, 7], [-12, 11], [-15, 8], [-10, 3], [-3, -1]]), k, { rimW: 2.4 });
}

// ── props ──────────────────────────────────────────────────────────────
const BRASS = TRIPLE('#F6DC8E', '#FFCE58', '#B76B2B');
function camera(ctx, x, y, rot, s, scale = 1) {
  // a dark body with a brass corner and a real lens: the A7-sized mirrorless
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(scale * s, scale);
  const body = TRIPLE('#565B66', '#30333D', '#17181F');
  smooth(ctx, [[-24, -15, 1], [10, -15, 1], [14, -22, 1], [24, -22, 1], [26, -15, 1], [26, 16, 1], [-24, 16, 1]]);
  ctx.fillStyle = roundFill(ctx, -24, -22, 50, 38, body); ctx.fill();
  ctx.strokeStyle = '#0E0F16'; ctx.lineWidth = 2; ctx.stroke();
  // grip, brass corner, lens barrel
  ctx.fillStyle = '#22242C'; smooth(ctx, [[-24, -13, 1], [-14, -13, 1], [-14, 16, 1], [-24, 16, 1]]); ctx.fill();
  ctx.fillStyle = roundFill(ctx, 18, -22, 10, 10, BRASS);
  smooth(ctx, [[14, -22, 1], [26, -22, 1], [26, -12, 1]]); ctx.fill();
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
  // wet sand heaped at its foot (a lip, not a shadow)
  smooth(ctx, [[x - w - 8, bottom], [x - w * 0.6, bottom - 12], [x + w * 0.6, bottom - 12], [x + w + 8, bottom]]);
  ctx.fillStyle = '#B49B76'; ctx.fill();
}

// ── the figure ─────────────────────────────────────────────────────────
const DUEL = {
  youssef: { look: 'youssef', s: 1, headK: 1.1, expr: { rest: 'calm', gather: 'focus', follow: 'shout', recoil: 'hurt' } },
  tide_warden: { look: 'duelist_tide', s: -1, headK: 1.06, expr: { rest: 'flat', gather: 'focus', follow: 'shout', recoil: 'hurt' }, board: true },
};

function paintDuelist(ctx, a, id) {
  const D = DUEL[id];
  const F = identity(D.look, knownLook(D.look));
  const s = D.s;
  const pose = SKEL[id][a.pose] || SKEL[id].rest;
  const breathe = a.frame ? 2.4 : 0;
  // mirror joints into this figure's facing; idle breath lifts the shoulders and head
  const M = (p, up = 0) => [160 + s * (p[0] - 160), p[1] - up];
  const J = {};
  for (const k in pose) if (Array.isArray(pose[k])) J[k] = M(pose[k], /^(head|neck|nS|fS|nE|fE|nW|fW|chest)$/.test(k) ? breathe : 0);
  // D3: the lowest sole lands on y 478 of the 480 A master in every pose
  // (ankles carry the shift, knees half of it, so the hips and head never move)
  {
    const depth = F.barefoot ? 26 : 27;
    const dy = 478 - (Math.max(J.nA[1], J.fA[1]) + depth);
    J.nA = [J.nA[0], J.nA[1] + dy]; J.fA = [J.fA[0], J.fA[1] + dy];
    J.nK = [J.nK[0], J.nK[1] + dy * 0.5]; J.fK = [J.fK[0], J.fK[1] + dy * 0.5];
  }
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  const X = (dx) => s * dx;
  // a Warden's board stands behind, on the back side, at the same marks in every
  // pose; once the stage grounds it separately (duelBoardCanvas) it leaves the figure
  if (D.board && !BOARD.detached) longboard(ctx, 160 - s * 112, 120, 470, s);
  const hip = J.hip;
  const cam = [hip[0] - X(32), hip[1] - 6];

  const tee = F.shirt, vest = F.vest, pants = F.pants;
  const sleeveT = F.coat === 'vest' ? tee : vest;
  const longSleeve = F.coat !== 'vest' && F.coat !== 'tee';
  const handScale = 1.05;
  const armLayer = (sh, el, wr, kind, far) => {
    const t = far ? { ...sleeveT, lit: sleeveT.mid, mid: mix(sleeveT.mid, '#2E2062', 0.14) } : sleeveT;
    const skin = far ? { ...F.skin, lit: F.skin.mid } : F.skin;
    // D4: the sleeve grows out of the torso instead of sitting on it like a cap:
    // its shoulder end starts inside the garment with no rim, only the outer
    // edge carries the rim, and the armpit gets two short folds at the loaded seam
    const toward = (p, q, d) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [p[0] + ((q[0] - p[0]) / l) * d, p[1] + ((q[1] - p[1]) / l) * d]; };
    const shIn = toward(sh, J.neck, 9);
    const upperEnd = longSleeve ? el : [sh[0] + (el[0] - sh[0]) * 0.5, sh[1] + (el[1] - sh[1]) * 0.5];
    if (!longSleeve) { seg(ctx, sh, el, 14, 12, skin); seg(ctx, el, wr, 12, 10, skin); }
    else seg(ctx, el, wr, 14, 11, t);
    const w0 = longSleeve ? 17 : 19, w1 = longSleeve ? 14 : 16.5;
    seg(ctx, shIn, upperEnd, w0, w1, t, { rim: false });
    // outer edge rim (the side away from the chest)
    const a = ang(shIn, upperEnd), nx = -Math.sin(a), ny = Math.cos(a);
    const o = ((sh[0] - J.chest[0]) * nx + (sh[1] - J.chest[1]) * ny) >= 0 ? 1 : -1;
    ctx.strokeStyle = rgba(hexOf(t.rim), 0.85); ctx.lineWidth = 3.6; ctx.lineCap = 'round';
    const r0 = [sh[0] + (upperEnd[0] - sh[0]) * 0.18, sh[1] + (upperEnd[1] - sh[1]) * 0.18];
    ctx.beginPath(); ctx.moveTo(r0[0] + nx * o * w0 * 0.74, r0[1] + ny * o * w0 * 0.74);
    ctx.quadraticCurveTo((r0[0] + upperEnd[0]) / 2 + nx * o * (w0 + w1) * 0.5, (r0[1] + upperEnd[1]) / 2 + ny * o * (w0 + w1) * 0.5, upperEnd[0] + nx * o * w1 * 0.8, upperEnd[1] + ny * o * w1 * 0.8);
    ctx.stroke();
    // armpit: shared shade and two inward folds
    const pit = [sh[0] - nx * o * w0 * 0.7, sh[1] - ny * o * w0 * 0.7];
    ctx.strokeStyle = rgba(hexOf(t.shade), 0.75); ctx.lineWidth = 2;
    ctx.beginPath();
    for (const f of [0.22, 0.38]) {
      const q = [sh[0] + (upperEnd[0] - sh[0]) * f, sh[1] + (upperEnd[1] - sh[1]) * f];
      ctx.moveTo(pit[0] + (q[0] - sh[0]) * 0.3, pit[1] + (q[1] - sh[1]) * 0.3);
      ctx.quadraticCurveTo(q[0] - nx * o * 4, q[1] - ny * o * 4, q[0] + nx * o * w1 * 0.15, q[1] + ny * o * w1 * 0.15);
    }
    ctx.stroke();
    if (!longSleeve) { // the tee sleeve's hem
      ctx.strokeStyle = rgba(hexOf(t.shade), 0.8); ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(upperEnd[0] + nx * w1, upperEnd[1] + ny * w1); ctx.lineTo(upperEnd[0] - nx * w1, upperEnd[1] - ny * w1); ctx.stroke();
    }
    if (kind === 'camera') return;
    if (kind === 'holdcam') { holdCamera(ctx, F, cam, s); return; }
    if (kind === 'hip') { hipHand(ctx, { ...F, skin }, wr, hip[0] > wr[0] ? 1 : -1); return; }
    const aw = ang(el, wr);
    hand(ctx, { ...F, skin }, wr, aw, kind === 'grip' ? 'fist' : kind, s * (Math.cos(aw) * s >= 0 ? 1 : -1), handScale);
  };
  const legLayer = (h, k, an, far) => {
    const t = far ? { ...pants, lit: pants.mid, mid: mix(pants.mid, '#2E2062', 0.15) } : pants;
    seg(ctx, h, k, 23, 19, t); seg(ctx, k, an, 19, 14, t);
    // the fold behind the knee
    ctx.strokeStyle = rgba(hexOf(t.shade), 0.7); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(k[0] - 8, k[1] - 4); ctx.quadraticCurveTo(k[0], k[1] + 4, k[0] + 8, k[1] - 2); ctx.stroke();
    foot(ctx, F, an, s, far);
  };

  // far arm (behind the torso unless it reaches forward)
  const farFront = a.pose === 'follow' && id === 'youssef';
  if (!farFront) armLayer(J.fS, J.fE, J.fW, pose.handF, true);
  legLayer(J.fH, J.fK, J.fA, true);
  legLayer(J.nH, J.nK, J.nA, false);
  // hips and seat
  part(ctx, [[hip[0] - 46, hip[1] - 20], [hip[0] + 44, hip[1] - 22], [hip[0] + 48, hip[1] + 6], [hip[0] + 30, hip[1] + 26], [hip[0] - 30, hip[1] + 26], [hip[0] - 48, hip[1] + 8]], pants, { lin: true, rimW: 3 });
  // torso: one form from shoulders to hips, rotated by the lean
  torso(ctx, F, J, s, a.pose, id);
  if (farFront) armLayer(J.fS, J.fE, J.fW, pose.handF, true);
  // camera: in both hands on gather, else hanging at the near hip on its strap
  if (F.prop === 'camera') {
    if (pose.handN === 'camera') {
      camera(ctx, J.nW[0] + X(14), J.nW[1] - 10, s * -0.08, s, 1.15);
      hand(ctx, F, [J.nW[0] - X(6), J.nW[1] + 2], s > 0 ? -0.2 : Math.PI + 0.2, 'grip', s, 1);
    } else {
      ctx.strokeStyle = '#2A2228'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(cam[0], cam[1] - 14); ctx.quadraticCurveTo(J.chest[0] - X(8), J.chest[1] + 20, J.fS[0] - X(10), J.fS[1] - 4); ctx.stroke();
      camera(ctx, cam[0], cam[1], s * 0.1, s, 1);
    }
  }
  // near arm in front
  armLayer(J.nS, J.nE, J.nW, pose.handN, false);
  // neck
  const nk = J.neck, hd = J.head;
  const neckPts = [[nk[0] - X(22), nk[1] - 22], [nk[0] + X(16), nk[1] - 22], [nk[0] + X(18), nk[1] + 10], [nk[0] - X(2), nk[1] + 16], [nk[0] - X(24), nk[1] + 8]];
  part(ctx, neckPts, F.skin, { lin: true, rimW: 3 });
  ctx.save(); smooth(ctx, neckPts); ctx.clip();
  ctx.fillStyle = occlusion(ctx, nk[0] - 24, nk[1] - 14, nk[0] + 18, nk[1] - 14, 16, 0.42, 0, 1); ctx.fillRect(nk[0] - 26, nk[1] - 16, 46, 18);
  ctx.restore();
  // head
  ctx.save();
  ctx.translate(hd[0], hd[1]); ctx.rotate((pose.head[2] || 0) * s); ctx.scale(D.headK, D.headK);
  drawHeadHD(ctx, F, { s, expr: D.expr[a.pose] || 'calm' });
  ctx.restore();
}

function foot(ctx, F, an, s, far) {
  const X = (dx) => an[0] + s * dx, y = an[1];
  if (F.barefoot) {
    const t = far ? { ...F.skin, lit: F.skin.mid } : F.skin;
    part(ctx, [[X(-14), y + 22], [X(-16), y + 2], [X(-6), y - 6], [X(12), y + 4], [X(30), y + 14], [X(32), y + 24], [X(10), y + 26]], t, { rimW: 3 });
    ctx.strokeStyle = rgba(hexOf(t.shade), 0.8); ctx.lineWidth = 1.4;
    ctx.beginPath(); for (const dx of [20, 25, 29]) { ctx.moveTo(X(dx), y + 18); ctx.lineTo(X(dx + 1), y + 24); } ctx.stroke();
    return;
  }
  const t = far ? { ...F.shoe, lit: F.shoe.mid } : F.shoe;
  part(ctx, [[X(-20), y + 20], [X(-20), y - 4], [X(-6), y - 10], [X(10), y - 4], [X(30), y + 4], [X(40), y + 14], [X(38), y + 22]], t, { rimW: 3.4 });
  // laces and the pale sole
  ctx.strokeStyle = rgba('#FFF6E8', 0.8); ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(X(4), y - 4); ctx.lineTo(X(10), y + 2); ctx.moveTo(X(10), y - 2); ctx.lineTo(X(16), y + 4); ctx.stroke();
  smooth(ctx, [[X(-21), y + 18, 1], [X(39), y + 18, 1], [X(40), y + 22], [X(36), y + 27], [X(-19), y + 27]]);
  ctx.fillStyle = far ? '#CFC4B2' : '#EFE6D6'; ctx.fill();
}

function torso(ctx, F, J, s, pose, id) {
  const X = (dx) => s * dx;
  const { nS, fS, hip, chest } = J;
  const V = F.vest, T = F.shirt;
  // garment silhouette: shoulders → chest → waist → hem over the hips
  const back = s > 0 ? nS : fS, front = s > 0 ? fS : nS; // leftmost / rightmost shoulders on screen
  const hemY = hip[1] + (F.coat === 'wetsuit' ? 6 : 14);
  const body = [
    [back[0] - 4, back[1] + 2], [back[0] + 8, back[1] - 12], [(nS[0] + fS[0]) / 2, Math.min(nS[1], fS[1]) - 18], [front[0] - 6, front[1] - 12], [front[0] + 6, front[1] + 4],
    [front[0] + 2, chest[1] + 30], [hip[0] + 44, hemY - 10], [hip[0] + 40, hemY, 1], [hip[0] - 42, hemY, 1], [hip[0] - 46, hemY - 10], [back[0] - 2, chest[1] + 30],
  ];
  if (F.coat === 'vest') {
    part(ctx, body, T, { rimW: 4 });
    // tee folds from the shoulder seams
    ctx.strokeStyle = rgba(hexOf(T.shade), 0.55); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(chest[0] - X(4), chest[1] + 10); ctx.quadraticCurveTo(chest[0] + X(6), chest[1] + 40, chest[0] + X(2), chest[1] + 70); ctx.stroke();
    // the vest: two front panels; the near one (viewer side) wide, the far one narrow past the opening
    const op = chest[0] + X(10);
    const nearP = [[nS[0] + X(4), nS[1] - 8], [nS[0] + X(24), nS[1] - 12], [op - X(14), chest[1] + 10], [op - X(10), hemY - 4], [hip[0] - X(46), hemY - 2, 1], [hip[0] - X(48), hemY - 14], [nS[0] - X(6), chest[1] + 30], [nS[0] - X(6), nS[1] + 8]];
    const farP = [[fS[0] - X(18), fS[1] - 12], [fS[0] - X(4), fS[1] - 6], [fS[0] + X(6), fS[1] + 6], [fS[0] + X(4), chest[1] + 34], [hip[0] + X(44), hemY - 12], [hip[0] + X(40), hemY, 1], [op + X(10), hemY - 2, 1], [op + X(8), chest[1] + 20]];
    const all = [...nearP, ...farP], xs = all.map((p) => p[0]), ys = all.map((p) => p[1]);
    const bx = Math.min(...xs), by = Math.min(...ys), bw = Math.max(...xs) - bx, bh = Math.max(...ys) - by;
    const g = roundFill(ctx, bx, by, bw, bh, V);
    for (const pts of [nearP, farP]) { smooth(ctx, pts); ctx.fillStyle = g; ctx.fill(); rim(ctx, bx - 1, by - 1, bw + 2, bh + 2, V.rim, 3.4, 0.15); }
    // pockets and a stitch line (2 A, no shine)
    ctx.strokeStyle = rgba(hexOf(V.shade), 0.75); ctx.lineWidth = 2;
    const pk = [hip[0] - X(30), hemY - 44];
    ctx.beginPath(); ctx.moveTo(pk[0] - 14, pk[1]); ctx.lineTo(pk[0] + 14, pk[1]); ctx.moveTo(pk[0] - 14, pk[1] + 22); ctx.lineTo(pk[0] - 14, pk[1]); ctx.stroke();
    ctx.setLineDash([3, 4]); ctx.strokeStyle = rgba(mix(V.mid, '#FFF2DE', 0.4), 0.7); ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(op - X(12), chest[1] + 14); ctx.lineTo(op - X(8), hemY - 8); ctx.stroke(); ctx.setLineDash([]);
    // two inward folds from each loaded seam
    ctx.strokeStyle = rgba(hexOf(V.shade), 0.55); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(nS[0] + X(2), chest[1] + 26); ctx.quadraticCurveTo(nS[0] + X(16), chest[1] + 36, nS[0] + X(18), chest[1] + 56); ctx.stroke();
    // belt line under the hem
    return;
  }
  // a fitted wetsuit: one form, a seafoam chest band, the zip cord
  part(ctx, body, V, { rimW: 4 });
  const band = [[back[0] - 2, chest[1] - 6], [front[0] + 4, chest[1] - 8], [front[0] + 4, chest[1] + 12], [back[0] - 2, chest[1] + 14]];
  smooth(ctx, band.map((p, i) => [...p, 1])); ctx.fillStyle = rgba(hexOf(T.mid), 0.9); ctx.fill();
  ctx.strokeStyle = F.belt && /^#/.test(F.belt) ? F.belt : '#A8F4E0'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(back[0], chest[1] + 22); ctx.lineTo(front[0] + 2, chest[1] + 20); ctx.stroke();
  ctx.strokeStyle = rgba(hexOf(V.shade), 0.6); ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(chest[0] + X(10), chest[1] + 36); ctx.quadraticCurveTo(chest[0] + X(2), chest[1] + 66, chest[0] + X(12), hemY - 10); ctx.stroke();
  // the waist seam the Warden's hand rests on
  ctx.strokeStyle = rgba(hexOf(V.shade), 0.8); ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(back[0] + 2, chest[1] + 64); ctx.quadraticCurveTo(chest[0], chest[1] + 70, front[0] - 2, chest[1] + 63); ctx.stroke();
  // knee pads / seams read on the legs already; a back zip cord trails from the neck
  ctx.strokeStyle = '#0A2A30'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(J.neck[0] - X(24), J.neck[1] + 8); ctx.quadraticCurveTo(J.neck[0] - X(40), J.neck[1] + 40, J.neck[0] - X(34), J.neck[1] + 70); ctx.stroke();
  void id; void pose;
}

// ── registrations ─────────────────────────────────────────────────────
for (const id of Object.keys(DUEL)) {
  registerDuelist(id, {
    size: [320, 480], pivot: [160, 480],
    poses: ['rest', 'gather', 'follow', 'recoil'],
    shadow: { contact: [70, 14], cast: true },
    draw(ctx, a) { paintDuelist(ctx, a, id); },
  });
}
// ── the Warden's board as its own grounded object (G2) ─────────────────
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
  const D = DUEL[id];
  if (!D || !D.board) return null;
  const pxPerA = heightPx / 480;
  const sf = bake(BOARD_SPEC, { raster: 64 * pxPerA, extra: { s: D.s } });
  sf.canvas.hd = { pivot: sf.pivot, bounds: sf.bounds, pxPerA: sf.pxPerA, offsetA: -D.s * 112, id: id + ':board' };
  return sf.canvas;
}

/** The duel rig's skeletons and profiles, for Owner G's motion (read only). */
export const DUEL_RIG = { SKEL, DUEL };

// ── Worked example (contract only, not a real duellist id) ──
// A neutral mannequin so tests and Owner G can exercise every pose without
// replacing a real opponent before Owner D's figures are approved.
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
void tones; void linFill; void blob; void INK;
