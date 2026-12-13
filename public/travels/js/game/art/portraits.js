// ═══════════════════════════════════════════════
// ART · PORTRAITS — Owner D (cast). Contract: contracts.md §D.
//
// registerPortrait(lookKey, { size: [w, h], draw(ctx, a), expressions? })
//   Speech-box busts (76 / 56 px leading cutouts, §7 Speech) and the case's
//   card. ctx in A, origin at the box's top-left; a = { expression, A, raster }.
//   Consumers call portraitCanvas(look, cssPx, dpr, expression) below, which
//   bakes at the target density (never a CSS upscale) and caches per size.
//
// ── THE HEAD RIG (Owner D) ───────────────────────────────────────────────
// drawHeadHD() is the one large-scale head: three-quarter view facing s
// (+1 right, −1 left), in head units (crown y −52, chin y +49, ear at −20),
// lit from the upper left whatever the facing (mirroring is done in the
// coordinates, never with a negative scale, so the light never flips).
// The speech busts here and the duel figures in duelists.js both use it,
// so a face reads the same in a portrait and on the stage. Identity comes
// from people.js (identity(key, LOOKS entry) + PROFILES); expressions:
// calm, smile, grin, focus, shout, hurt, worry.
// ═══════════════════════════════════════════════

import { registerPortrait, artPortrait, bake } from './core.js';
import { mix, rgba, tones, smooth, roundFill, linFill, rim, part, blob, occlusion, taper, identity, TRIPLE, INK, knownLook } from './people.js';

const cache = new Map();
/** A portrait at cssPx × dpr device px (square box), or null when the look has none. */
export function portraitCanvas(look, cssPx = 76, dpr = 1, expression = 'neutral') {
  const spec = artPortrait(look);
  if (!spec) return null;
  const px = Math.round(cssPx * dpr);
  const key = look + '|' + px + '|' + expression;
  let c = cache.get(key);
  if (!c) {
    const s = bake({ ...spec, pivot: [spec.size[0] / 2, spec.size[1]] }, { raster: (64 * px) / spec.size[0], extra: { expression } });
    c = s.canvas;
    cache.set(key, c);
  }
  return c;
}

// ── speaker → look (dialogue.setPortraitResolver) ──────────────────────
/**
 * Speaker names as the story writes them → LOOKS keys. dialogue.js slugs the
 * name by default ('LOCAL 1' → 'local_1'); this map covers names that differ
 * from their look. Owner A: dialogue.setPortraitResolver(speakerLook).
 */
export const SPEAKER_LOOKS = {
  'YOUSSEF': 'youssef', 'TIDE WARDEN': 'duelist_tide', 'CREW': 'crew', 'SURFER': 'surfer',
  'LOCAL 1': 'local1', 'LOCAL 2': 'local2', 'LOCAL 3': 'local3',
  'PROF. ATLAS': 'guide', 'LAB MATE': 'researcher', 'DR. SAMI': 'doctor', 'TOWER ACE': 'duelist_ace',
  'HIKER': 'hiker',
};
/** The resolver for dialogue.setPortraitResolver: exact name, then upper-cased, then the slug. */
export function speakerLook(speaker) {
  const n = String(speaker || '').trim();
  if (!n) return null;
  return SPEAKER_LOOKS[n] || SPEAKER_LOOKS[n.toUpperCase()] || n.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
}

// ── colour helpers ─────────────────────────────────────────────────────
const hex = (c) => { const m = String(c).match(/[\d.]+/g); if (String(c)[0] === '#') return c; return '#' + m.slice(0, 3).map((v) => Math.round(+v).toString(16).padStart(2, '0')).join(''); };
/** Crest tips are lowered by this many head units at the tallest point (D3). */
export const CREST = { drop: 16 };
const SCLERA = '#F2ECE4', IRIS_D = '#2A1712', IRIS_M = '#5A3424', IRIS_L = '#8A5A3C';
function ell(ctx, x, y, rx, ry, r = 0) { ctx.beginPath(); ctx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), r, 0, Math.PI * 2); }

// ── expressions ────────────────────────────────────────────────────────
// Each expression sets eye openness, brow (inner / outer lift), mouth shape and gaze.
export const EXPR = {
  calm: { open: 1, lid: 0.15, brIn: 0, brOut: 0, mouth: 'smile', gaze: 0.2 },
  neutral: { open: 1, lid: 0.1, brIn: 0, brOut: 0, mouth: 'smile', gaze: 0.2 },
  smile: { open: 0.9, lid: 0.2, brIn: -1, brOut: 1, mouth: 'smile', gaze: 0.2, cheek: 1.3 },
  grin: { open: 0.75, lid: 0.25, brIn: -2, brOut: 1, mouth: 'grin', gaze: 0.2, cheek: 1.5 },
  focus: { open: 0.82, lid: 0.32, brIn: 4, brOut: -2, mouth: 'set', gaze: 0.7 },
  shout: { open: 1.05, lid: 0.05, brIn: 5, brOut: -2, mouth: 'shout', gaze: 0.8 },
  hurt: { open: 0.35, lid: 0.5, brIn: -5, brOut: 3, mouth: 'grit', gaze: 0, squint: true },
  worry: { open: 1.05, lid: 0, brIn: -5, brOut: 2, mouth: 'flat', gaze: 0.3 },
  flat: { open: 0.85, lid: 0.3, brIn: 1, brOut: 0, mouth: 'flat', gaze: 0.3 },
  smirk: { open: 0.7, lid: 0.35, brIn: 2, brOut: -1, mouth: 'smirk', gaze: 0.5 },
};
/** The face a profile wears at rest (people.js PROFILES.face.mouth / eyes → an expression). */
export function restExpression(F) {
  const m = F.face.mouth, e = F.face.eyes;
  if (m === 'grin' || m === 'open') return 'grin';
  if (m === 'smirk') return 'smirk';
  if (m === 'flat' || m === 'tight') return e === 'narrow' ? 'focus' : 'flat';
  return e === 'soft' ? 'smile' : 'calm';
}

// ── the head ───────────────────────────────────────────────────────────
function headOutline(s) {
  const X = (x) => s * x;
  return [[X(-6), -52], [X(-30), -47], [X(-44), -28], [X(-46.4), -4], [X(-41), 17], [X(-29), 32], [X(-13), 42.6], [X(3), 49], [X(15), 47.4], [X(26), 38.6], [X(33.4), 25], [X(37.6), 9], [X(38), -8], [X(34.6), -28], [X(20), -46]];
}

/**
 * Draw a three-quarter head. ctx in head units, origin at the head's centre.
 * o = { s: ±1, expr, blink, hatOff, tilt }  (F from identity()).
 */
export function drawHeadHD(ctx, F, o = {}) {
  const s = o.s || 1, X = (x) => s * x;
  const E = { ...EXPR.calm, ...(EXPR[o.expr] || EXPR[restExpression(F)]) };
  const sk = F.skin;
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  const hatOn = !o.hatOff && F.hat !== 'none' && F.hat !== 'long' && !F.visor;
  hairBackHD(ctx, F, s);
  // ear (behind the jaw line), with an inner fold
  blob(ctx, X(-21), 5, 7.4, 11, sk, { rimW: 2.4, litAlpha: 0.25 });
  ctx.fillStyle = rgba(hex(sk.shade), 0.8); ell(ctx, X(-20), 6, 3.2, 6.6); ctx.fill();
  // the face and skull: one round form (§2), under-jaw occlusion
  const hp = headOutline(s);
  smooth(ctx, hp);
  ctx.fillStyle = roundFill(ctx, -46, -52, 92, 101, sk, [s > 0 ? 0.36 : 0.3, 0.22]);
  ctx.fill();
  // cool shade plane on the turned side of the face (towards the far cheek for s>0 it is lit; the back of the skull is shade)
  ctx.save(); smooth(ctx, hp); ctx.clip();
  const shadeX = s > 0 ? -46 : 46;
  const g = ctx.createLinearGradient(shadeX, 0, X(-12), 0);
  g.addColorStop(0, rgba(hex(sk.shade), 0.55)); g.addColorStop(1, rgba(hex(sk.shade), 0));
  ctx.fillStyle = g; ctx.fillRect(-50, -56, 100, 110);
  // soft temple shade and a warm bounce under the jaw (§2)
  const tg = ctx.createRadialGradient(X(30), -26, 0, X(30), -26, 16); tg.addColorStop(0, rgba(hex(sk.shade), 0.18)); tg.addColorStop(1, rgba(hex(sk.shade), 0));
  ctx.fillStyle = tg; ctx.fillRect(-50, -56, 100, 110);
  const bg = ctx.createLinearGradient(0, 30, 0, 50); bg.addColorStop(0, rgba('#FFD39B', 0)); bg.addColorStop(1, rgba('#FFD39B', 0.14));
  ctx.fillStyle = bg; ctx.fillRect(-50, 28, 100, 24);
  ctx.restore();
  rim(ctx, -47, -53, 94, 103, sk.rim, 3, 0.15);
  // cheeks: 12% coral, a touch more when smiling
  const ck = 0.12 * (E.cheek || 1);
  for (const [cx, cy, r] of [[X(-2), 20, 12], [X(31), 18, 7]]) {
    const cg = ctx.createRadialGradient(cx, cy, 0, cx, cy, r); cg.addColorStop(0, rgba('#F0624E', ck * 1.3)); cg.addColorStop(1, rgba('#F0624E', 0));
    ctx.fillStyle = cg; ell(ctx, cx, cy, r, r * 0.72); ctx.fill();
  }
  if (F.face.freckles) {
    ctx.fillStyle = rgba('#7A3A28', 0.45);
    for (const [fx, fy] of [[-8, 14], [-3, 17], [2, 14], [-6, 19], [24, 13], [28, 16], [20, 16]]) { ell(ctx, X(fx), fy, 0.9, 0.8); ctx.fill(); }
  }
  if (F.face.lines) {
    ctx.strokeStyle = rgba(hex(sk.shade), 0.5 * F.face.lines); ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(X(12), 18); ctx.quadraticCurveTo(X(9), 26, X(12), 32); // nasolabial
    ctx.moveTo(X(-10), 8); ctx.quadraticCurveTo(X(-4), 10.4, X(2), 9.6); // under eye
    ctx.moveTo(X(-14), -2); ctx.lineTo(X(-17), 0); ctx.moveTo(X(-14), 2); ctx.lineTo(X(-17), 4); // crow's feet
    ctx.stroke();
  }
  // stubble / beard
  if (F.face.stubble || F.face.beard) {
    ctx.save(); smooth(ctx, hp); ctx.clip();
    ctx.fillStyle = rgba(F.beard || F.hairHex, F.face.beard ? 0.92 : 0.17);
    smooth(ctx, [[X(-30), 18], [X(-18), 26], [X(-2), 33], [X(12), 30], [X(24), 26], [X(36), 22], [X(34), 34], [X(20), 50], [X(0), 54], [X(-24), 42]]);
    ctx.fill(); ctx.restore();
  }
  // ── eyes ──
  const eyeY = 4;
  eyeHD(ctx, F, X(3), eyeY, 14.6, 19.6, E, o.blink, s, false);
  // D4: the far eye is a narrower but complete lid, clear of the nose bridge,
  // its pupil turned inward (towards the facing direction)
  eyeHD(ctx, F, X(24.6), eyeY - 0.6, 8.2, 17, E, o.blink, s, true);
  if (F.face.eyes === 'shades') shadesHD(ctx, F, s);
  // brows: full, tapered, carrying most of the expression
  const bc = mix(F.hairHex, '#1A100C', luminance(F.hairHex) > 0.55 ? 0.5 : 0.2);
  const heavy = F.face.brows === 'heavy' ? 1.4 : 1;
  const bIn = E.brIn + ({ up: -2, angled: 3, kind: -1.5, heavy: 1 }[F.face.brows] || 0);
  const bOut = E.brOut + ({ up: 1, angled: -1, kind: 1 }[F.face.brows] || 0) + (F.face.browOut || 0) * 1.6;
  taper(ctx, X(-10), -10 - bOut * 0.6, X(2), -17 - (bOut - bIn) * 0.3, X(14), -12.6 + bIn * 0.8, 5.4 * heavy, bc);
  taper(ctx, X(21.6), -12.6 + bIn * 0.8, X(28.6), -16.6 - (bOut - bIn) * 0.3, X(35.4), -11.4 - bOut * 0.5, 4.6 * heavy, bc);
  // nose: bridge projecting past the far cheek, warm underside, one nostril
  ctx.fillStyle = sk.mid;
  smooth(ctx, [[X(29), -6], [X(36), 6], [X(42.4), 15.6], [X(40), 19.6], [X(33), 20.6], [X(29), 16]]);
  ctx.fill();
  ctx.fillStyle = rgba(hex(sk.shade), 0.75);
  smooth(ctx, [[X(42), 16.4], [X(38), 20.4], [X(31), 20.8], [X(30.6), 18.4], [X(36), 18.6]]); ctx.fill();
  ctx.fillStyle = rgba(hex(sk.deep), 0.7); ell(ctx, X(35.4), 18.6, 2, 1.2); ctx.fill();
  ctx.strokeStyle = rgba(hex(sk.shade), 0.45); ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(X(27), 4); ctx.quadraticCurveTo(X(25.4), 12, X(28.6), 17.6); ctx.stroke();
  if (F.face.moustache) { ctx.fillStyle = mix(F.hairHex, '#FFFFFF', 0.08); smooth(ctx, [[X(6), 27], [X(20), 22.6], [X(34), 24.6], [X(33), 28.4], [X(20), 27], [X(8), 30]]); ctx.fill(); }
  mouthHD(ctx, F, s, E);
  if (F.glasses) glassesHD(ctx, F, s);
  hairFrontHD(ctx, F, s, hatOn);
  hatHD(ctx, F, s);
}
function luminance(c) { const p = hex(c).slice(1); const n = parseInt(p, 16); return (0.3 * ((n >> 16) & 255) + 0.59 * ((n >> 8) & 255) + 0.11 * (n & 255)) / 255; }

function eyeHD(ctx, F, x, y, w, h, E, blink, s, far) {
  const lidC = mix(F.hairHex, '#1A0E0A', 0.55);
  const open = blink ? 0 : E.open * (F.face.eyes === 'narrow' ? 0.78 : F.face.eyes === 'soft' ? 0.84 : F.face.eyes === 'wide' ? 1.08 : 1);
  if (F.face.eyes === 'shades' && !blink) return;
  if (open < 0.12) { // closed or squeezed: a lash curve
    const dy = E.squint ? -1 : 2;
    taper(ctx, x - w * 0.55, y + 1, x, y + dy + 3, x + w * 0.55, y + 1, 2.6, lidC);
    if (E.squint) taper(ctx, x - w * 0.5, y + 5, x, y + 3, x + w * 0.5, y + 5, 1.6, rgba(lidC, 0.7));
    return;
  }
  const hh = (h / 2) * Math.min(1.1, open), top = y - hh + E.lid * h * 0.35;
  // eye shape: flatter top lid, rounder lower
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x - w / 2, y);
  ctx.bezierCurveTo(x - w / 2, top - 1, x + w / 2, top - 1, x + w / 2, y);
  ctx.bezierCurveTo(x + w / 2, y + hh * 1.15, x - w / 2, y + hh * 1.15, x - w / 2, y);
  ctx.closePath();
  ctx.fillStyle = SCLERA; ctx.fill();
  ctx.clip();
  // iris: large and warm, towards the gaze; the pupil; a muted lower iris mark
  const gx = x + s * (E.gaze || 0) * w * 0.18 + (far ? s * w * 0.16 : 0);
  const ir = w * (far ? 0.4 : 0.4), irh = hh * 1.02;
  ell(ctx, gx, y + 0.6, ir, Math.max(ir, irh * 0.95)); ctx.fillStyle = IRIS_M; ctx.fill();
  const ig = ctx.createLinearGradient(0, y - irh, 0, y + irh);
  ig.addColorStop(0, IRIS_D); ig.addColorStop(0.55, IRIS_M); ig.addColorStop(1, IRIS_L);
  ell(ctx, gx, y + 0.6, ir - 0.6, Math.max(ir, irh * 0.95) - 0.6); ctx.fillStyle = ig; ctx.fill();
  ell(ctx, gx, y + 0.2, ir * 0.48, ir * 0.56); ctx.fillStyle = '#160C0A'; ctx.fill();
  ell(ctx, gx - s * ir * 0.1, y + irh * 0.58, ir * 0.42, ir * 0.18); ctx.fillStyle = rgba('#B07A52', 0.55); ctx.fill();
  // upper-lid shadow on the eyeball (occlusion, not a line)
  const og = ctx.createLinearGradient(0, top - 1, 0, top + 4); og.addColorStop(0, rgba('#24203E', 0.4)); og.addColorStop(1, rgba('#24203E', 0));
  ctx.fillStyle = og; ctx.fillRect(x - w, top - 2, w * 2, 7);
  ctx.restore();
  // upper lid + lashes: heavy, with a flick at the outer corner
  const outer = far ? s : -s; // the near eye's outer corner points away from the nose
  const xo = x + outer * w / 2, xi = x - outer * w / 2;
  ctx.beginPath();
  ctx.moveTo(xi - outer * 0.4, y + 0.6);
  ctx.bezierCurveTo(xi, top - 2.2, xo, top - 2.6, xo + outer * (far ? 0.6 : 2.2), y - (far ? 0.6 : 1.6));
  ctx.lineTo(xo + outer * 0.2, y + 0.2);
  ctx.bezierCurveTo(xo - outer * 1, top + 1.2, xi + outer * 1, top + 1.4, xi + outer * 0.4, y + 1.6);
  ctx.closePath();
  ctx.fillStyle = lidC; ctx.fill();
  // lower lid: a light warm line, shade under the eye
  ctx.strokeStyle = rgba(hex(F.skin.shade), 0.6); ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(x - w * 0.36, y + hh * 1.0); ctx.quadraticCurveTo(x, y + hh * 1.2, x + w * 0.36, y + hh * 1.0); ctx.stroke();
  // crease above the lid
  ctx.strokeStyle = rgba(hex(F.skin.shade), 0.55); ctx.lineWidth = 1.3;
  ctx.beginPath(); ctx.moveTo(x - w * 0.38, top - 3.4); ctx.quadraticCurveTo(x, top - 5.6, x + w * 0.38, top - 3.6); ctx.stroke();
}
function shadesHD(ctx, F, s) {
  const X = (x) => s * x;
  ctx.fillStyle = F.shades || '#1A1A24';
  smooth(ctx, [[X(-9), -7, 1], [X(15), -8, 1], [X(14), 4], [X(4), 9.6], [X(-7), 5]]); ctx.fill();
  smooth(ctx, [[X(20), -8, 1], [X(36.6), -7, 1], [X(35), 4], [X(28), 8.4], [X(20.4), 4]]); ctx.fill();
  ctx.fillRect(Math.min(X(15), X(20)), -7.6, 5, 2.6);
  ctx.fillRect(Math.min(X(-9), X(-24)), -7, 15, 2.6);
  ctx.fillStyle = rgba('#86A9C8', 0.32);
  for (const [a, b] of [[-8, 14], [21, 35.6]]) { ctx.beginPath(); ctx.moveTo(X(a), -6.6); ctx.lineTo(X(b), -7); ctx.lineTo(X(b), -3.6); ctx.lineTo(X(a), -3.2); ctx.fill(); }
}
function glassesHD(ctx, F, s) {
  const X = (x) => s * x;
  ctx.strokeStyle = F.glasses; ctx.lineCap = 'round';
  if (F.glassesStyle === 'browline') {
    ctx.lineWidth = 2.8;
    ctx.beginPath(); ctx.moveTo(X(-8), -6); ctx.quadraticCurveTo(X(3), -10, X(14.4), -6.4); ctx.moveTo(X(20.8), -6.4); ctx.quadraticCurveTo(X(28), -9.4, X(35), -6.2); ctx.moveTo(X(14.4), -6.4); ctx.lineTo(X(20.8), -6.4); ctx.moveTo(X(-8), -6); ctx.lineTo(X(-24), -4); ctx.stroke();
    ctx.lineWidth = 1; ctx.strokeStyle = rgba(F.glasses, 0.4);
    ctx.beginPath(); ctx.moveTo(X(-8), -6); ctx.quadraticCurveTo(X(-8), 10, X(3), 10); ctx.quadraticCurveTo(X(14.4), 10, X(14.4), -6.4); ctx.moveTo(X(20.8), -6.4); ctx.quadraticCurveTo(X(20.8), 9, X(28), 9); ctx.quadraticCurveTo(X(35), 9, X(35), -6.2); ctx.stroke();
    return;
  }
  ctx.lineWidth = 2.2;
  ctx.beginPath(); ell(ctx, X(3.5), 1, 10, 9.4); ctx.stroke(); ctx.beginPath(); ell(ctx, X(28), 0.6, 7, 9); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(X(13.4), -1); ctx.lineTo(X(21), -1); ctx.moveTo(X(-6.5), -1); ctx.lineTo(X(-24), -3); ctx.stroke();
}
function mouthHD(ctx, F, s, E) {
  const X = (x) => s * x;
  const lip = mix(F.skinHex, '#6E2430', 0.55), dark = '#4A1A20';
  const y = 31.5, x0 = X(5), x1 = X(29), xm = X(18);
  switch (E.mouth) {
    case 'grin': case 'shout': {
      const open = E.mouth === 'shout' ? 10 : 7.4;
      ctx.beginPath(); ctx.moveTo(x0, y - 2);
      ctx.quadraticCurveTo(xm, y + (E.mouth === 'shout' ? -2 : -0.6), x1, y - 2.6);
      ctx.quadraticCurveTo(X(24), y + open, xm - s * 1, y + open);
      ctx.quadraticCurveTo(X(9), y + open - 1, x0, y - 2); ctx.closePath();
      ctx.fillStyle = dark; ctx.fill();
      ctx.save(); ctx.clip();
      ctx.fillStyle = '#EFE4D6'; ctx.fillRect(Math.min(x0, x1) - 2, y - 4, 30, 4.2);
      ctx.fillStyle = '#C5544E'; ell(ctx, xm, y + open + 1, 7, 4); ctx.fill();
      ctx.restore();
      ctx.strokeStyle = lip; ctx.lineWidth = 1.4; ctx.stroke();
      break;
    }
    case 'set': taper(ctx, x0 + s * 2, y + 0.4, xm, y + 1.6, x1 - s * 1, y - 0.2, 2.8, lip); break;
    case 'flat': taper(ctx, x0 + s * 2, y + 0.8, xm, y + 1, x1 - s * 1, y + 0.4, 2.6, lip); break;
    case 'smirk': taper(ctx, x0 + s * 2, y + 1.4, xm, y + 2, x1, y - 2.4, 2.8, lip); break;
    case 'grit': {
      ctx.beginPath(); ctx.moveTo(x0 + s * 1, y); ctx.lineTo(x1, y - 1); ctx.lineTo(X(27), y + 3.4); ctx.lineTo(X(7), y + 3.4); ctx.closePath();
      ctx.fillStyle = '#EFE4D6'; ctx.fill(); ctx.strokeStyle = dark; ctx.lineWidth = 1.6; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(xm, y - 0.6); ctx.lineTo(xm, y + 3.4); ctx.moveTo(X(11), y - 0.2); ctx.lineTo(X(11), y + 3.4); ctx.moveTo(X(24), y - 0.8); ctx.lineTo(X(24), y + 3.4); ctx.lineWidth = 1; ctx.stroke();
      break;
    }
    default: // smile
      taper(ctx, x0, y - 1.8, xm, y + 5.6, x1, y - 2.6, 3.2, lip);
      ctx.strokeStyle = rgba(hex(F.skin.shade), 0.5); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(X(14), y + 7.6); ctx.quadraticCurveTo(xm, y + 8.8, X(22), y + 7.4); ctx.stroke();
  }
}

// ── hair & hats (HD) ───────────────────────────────────────────────────
function hairT(F) { const t = F.hairCol; return { ...t, lit: mix(t.mid, '#BCCDE2', 0.26), shade: mix(t.mid, '#0E0A16', 0.4), rim: mix(t.mid, INK, 0.55) }; }
function curls(ctx, pts, t, bb) {
  ctx.beginPath();
  for (const [x, y, r] of pts) { ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, Math.PI * 2); }
  ctx.fillStyle = roundFill(ctx, bb[0], bb[1], bb[2], bb[3], t); ctx.fill();
  ctx.strokeStyle = rgba(hex(t.shade), 0.85); ctx.lineWidth = 1.6;
  ctx.beginPath();
  for (const [x, y, r] of pts) { ctx.moveTo(x + r * 0.6, y + r * 0.2); ctx.arc(x, y, r * 0.6, 0.2, 2.2); }
  ctx.stroke();
  ctx.strokeStyle = rgba(hex(t.lit), 0.5); ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (const [x, y, r] of pts) { ctx.moveTo(x - r * 0.5, y - r * 0.3); ctx.arc(x, y, r * 0.55, 3.6, 4.6); }
  ctx.stroke();
}
function hairBackHD(ctx, F, s) {
  const t = hairT(F), X = (x) => s * x;
  if (F.hair === 'long') part(ctx, [[X(-30), -40], [X(-50), -16], [X(-56), 30], [X(-52), 78], [X(-36), 88], [X(-20), 70], [X(-12), 40], [X(10), -30]], t, { rimW: 3 });
  if (F.hair === 'bob') part(ctx, [[X(-30), -44], [X(-50), -16], [X(-52), 30], [X(-40), 44], [X(-20), 40], [X(-12), 10], [X(10), -30]], t, { rimW: 3 });
  if (F.hair === 'tied') blob(ctx, X(-50), 6, 12, 16, t);
}
function hairFrontHD(ctx, F, s, hatOn) {
  const t = hairT(F), X = (x) => s * x;
  const st = F.hair;
  if (st === 'curls') {
    // dark curls: at the temple in front of the ear, round the ear and the nape
    const pts = [[X(-13), -18, 7], [X(-24), -14, 7.4], [X(-32), -6, 7.4], [X(-37), 4, 7], [X(-36), 15, 6.6], [X(-30), 24, 6], [X(-14), -6, 5.4], [X(-4), -22, 6], [X(-40), -16, 6.4]];
    if (!hatOn) pts.push([X(-24), -40, 10], [X(-6), -46, 10], [X(12), -44, 9.4], [X(26), -34, 8], [X(-38), -30, 9], [X(4), -32, 8]);
    curls(ctx, pts, t, [-48, -56, 96, 84]);
    return;
  }
  if (hatOn && st !== 'long') {
    part(ctx, [[X(-10), -20], [X(-30), -24], [X(-42), -8], [X(-38), 10], [X(-28), 4], [X(-16), -6]], t, { rimW: 2.4 });
    return;
  }
  switch (st) {
    case 'balding':
      part(ctx, [[X(-16), -18], [X(-34), -32], [X(-48), -14], [X(-48), 8], [X(-40), 22], [X(-30), 16], [X(-28), -4]], t, { rimW: 2, litAlpha: 0.08 });
      part(ctx, [[X(30), -26], [X(37), -34], [X(41), -22], [X(39), -12], [X(35), -18]], t, { rimW: 1.6, litAlpha: 0.08 });
      ctx.strokeStyle = rgba(hex(t.mid), 0.75); ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(X(-26), -42); ctx.quadraticCurveTo(X(0), -54, X(24), -44); ctx.moveTo(X(-22), -38); ctx.quadraticCurveTo(X(2), -48, X(20), -40); ctx.stroke();
      return;
    case 'crest': {
      // a swept seafoam crest: a side mass and four locks rising back-to-front, tips curling forward
      // the base mass over the skull, then the locks
      part(ctx, [[X(-44), -6], [X(-46), -30], [X(-32), -50], [X(-6), -57], [X(20), -52], [X(36), -36], [X(37), -24], [X(24), -32], [X(10), -31], [X(-4), -28], [X(-16), -22], [X(-26), -10], [X(-34), 10]], t, { rimW: 2.4 });
      // D3: the tips sit lower (crest tip −88 → −88 + crestDrop), so the whole
      // crest fits its box with room to spare; goggles and eye line unchanged
      const drop = CREST.drop;
      const Y = (y) => (y < -50 ? y + drop * ((-50 - y) / 38) : y);
      const locks = [
        [[X(-46), 4], [X(-48), -30], [X(-38), -52], [X(-30), -70], [X(-22), -54], [X(-28), -30], [X(-30), -4]],
        [[X(-36), -36], [X(-24), -66], [X(-6), -86], [X(4), -80], [X(-4), -64], [X(-14), -38]],
        [[X(-20), -40], [X(-4), -70], [X(18), -88], [X(30), -82], [X(20), -70], [X(4), -42]],
        [[X(-6), -36], [X(14), -62], [X(38), -76], [X(48), -64], [X(36), -58], [X(26), -44], [X(14), -32]],
        [[X(8), -30], [X(28), -46], [X(42), -48], [X(42), -34], [X(32), -26]],
      ].map((L) => L.map(([x, y]) => [x, Y(y)]));
      const all = locks.flat();
      const xs = all.map((p) => p[0]), ys = all.map((p) => p[1]);
      const bx = Math.min(...xs), by = Math.min(...ys), bw = Math.max(...xs) - bx, bh = Math.max(...ys) - by;
      const g = roundFill(ctx, bx, by, bw, bh, t);
      for (const L of locks) { smooth(ctx, L); ctx.fillStyle = g; ctx.fill(); rim(ctx, bx, by, bw, bh, t.rim, 2.2, 0.12); }
      ctx.strokeStyle = rgba(hex(t.shade), 0.6); ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(X(-36), -10); ctx.quadraticCurveTo(X(-36), -40, X(-26), Y(-60)); ctx.moveTo(X(-10), -44); ctx.quadraticCurveTo(X(2), Y(-66), X(16), Y(-80)); ctx.moveTo(X(4), -40); ctx.quadraticCurveTo(X(20), Y(-58), X(38), Y(-68)); ctx.stroke();
      return;
    }
    case 'long': case 'bob':
      part(ctx, [[X(-44), 0], [X(-46), -30], [X(-30), -50], [X(-4), -56], [X(22), -50], [X(38), -34], [X(40), -16], [X(28), -26], [X(12), -30], [X(-2), -26], [X(-14), -18], [X(-24), -4], [X(-30), 20]], t, { rimW: 3 });
      ctx.strokeStyle = rgba(hex(t.shade), 0.55); ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(X(-8), -52); ctx.quadraticCurveTo(X(-18), -30, X(-26), 0); ctx.moveTo(X(6), -50); ctx.quadraticCurveTo(X(20), -40, X(34), -24); ctx.stroke();
      return;
    case 'side':
      part(ctx, [[X(-44), -4], [X(-46), -32], [X(-28), -52], [X(0), -58], [X(26), -50], [X(42), -30], [X(40), -18], [X(24), -30], [X(4), -30], [X(-12), -22], [X(-22), -8], [X(-32), 12]], t, { rimW: 3 });
      ctx.strokeStyle = rgba(hex(t.shade), 0.6); ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(X(-20), -50); ctx.quadraticCurveTo(X(10), -46, X(34), -30); ctx.stroke();
      return;
    default: // crop
      part(ctx, [[X(-44), -6], [X(-46), -30], [X(-32), -50], [X(-6), -57], [X(20), -52], [X(36), -36], [X(37), -24], [X(24), -32], [X(10), -31], [X(-4), -28], [X(-16), -22], [X(-26), -10], [X(-34), 10]], t, { rimW: 3 });
      ctx.strokeStyle = rgba(hex(t.shade), 0.6); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(X(-28), -44); ctx.quadraticCurveTo(X(0), -48, X(28), -36); ctx.stroke();
  }
}
const BRASS = TRIPLE('#F6DC8E', '#FFCE58', '#B76B2B');
function hatHD(ctx, F, s) {
  const X = (x) => s * x, t = F.cap;
  if (F.goggles) gogglesHD(ctx, F, s);
  if (F.visor) {
    ctx.fillStyle = occlusion(ctx, X(-20), -22, X(36), -22, 8, 0.3); ctx.fillRect(-46, -22, 92, 8);
    part(ctx, [[X(-46), -30], [X(-30), -38], [X(20), -38], [X(38), -32], [X(38), -24], [X(-46), -22]], t, { lin: true, rimW: 2.4 });
    smooth(ctx, [[X(18), -30], [X(52), -27], [X(62), -20], [X(54), -16], [X(22), -19]]);
    ctx.fillStyle = linFill(ctx, 0, -30, 0, -15, t, 0.3, 0.55); ctx.fill(); rim(ctx, Math.min(X(18), X(62)), -31, 44, 16, t.rim, 2.4, 0.3);
    return;
  }
  switch (F.hat) {
    case 'cap': {
      // brim shade on the forehead (the cheek stays clear), crown, seam, bill projecting forward
      ctx.fillStyle = occlusion(ctx, X(-20), -24, X(36), -24, 9, 0.34); ctx.fillRect(-46, -24, 92, 9);
      part(ctx, [[X(-48), -20, 1], [X(-47), -40], [X(-34), -58], [X(-8), -66], [X(18), -62], [X(36), -48], [X(40), -28], [X(39), -22, 1]], t, { rimW: 3 });
      ctx.strokeStyle = rgba(hex(t.shade), 0.8); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(X(4), -65); ctx.quadraticCurveTo(X(20), -46, X(22), -24); ctx.moveTo(X(-20), -62); ctx.quadraticCurveTo(X(-24), -42, X(-22), -22); ctx.stroke();
      ctx.fillStyle = t.shade; ell(ctx, X(2), -65, 4, 2.4); ctx.fill();
      // bill
      smooth(ctx, [[X(10), -27], [X(40), -27], [X(60), -22], [X(66), -15], [X(56), -12], [X(34), -14], [X(12), -18]]);
      ctx.fillStyle = linFill(ctx, 0, -28, 0, -11, t, 0.3, 0.52); ctx.fill();
      rim(ctx, Math.min(X(10), X(66)), -28, 56, 17, t.rim, 2.6, 0.3);
      ctx.strokeStyle = rgba(hex(t.lit), 0.55); ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(X(16), -24.6); ctx.quadraticCurveTo(X(42), -24.4, X(60), -18.6); ctx.stroke();
      if (F.pin) { // brass luggage-tag pin, off centre on the crown front
        ctx.save(); ctx.translate(X(22), -42); ctx.rotate(-0.18 * s);
        smooth(ctx, [[-7, -4.6, 1], [4, -6, 1], [8, -2, 1], [8, 2, 1], [4, 6, 1], [-7, 5, 1]]);
        ctx.fillStyle = roundFill(ctx, -7, -6, 15, 12, BRASS); ctx.fill();
        ctx.lineWidth = 1.6; ctx.strokeStyle = mix('#B76B2B', INK, 0.25); ctx.stroke();
        ctx.fillStyle = mix('#B76B2B', INK, 0.35); ell(ctx, 4, 0, 1.6, 1.6); ctx.fill();
        ctx.strokeStyle = rgba(mix('#B76B2B', INK, 0.2), 0.8); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-4, -2); ctx.lineTo(1, -2); ctx.moveTo(-4, 1); ctx.lineTo(0, 1); ctx.stroke();
        ctx.restore();
      }
      return;
    }
    case 'beanie': case 'helmet': {
      const tall = F.slouch ? 14 : 0;
      ctx.fillStyle = occlusion(ctx, X(-20), -20, X(36), -20, 8, 0.3); ctx.fillRect(-46, -20, 92, 8);
      part(ctx, [[X(-49), -18, 1], [X(-48), -42], [X(-36) - X(tall * 0.8), -62 - tall], [X(-8), -70 - tall * 0.5], [X(20), -64], [X(37), -46], [X(40), -18, 1]], t, { rimW: 3 });
      const cuff = tones(F.capAlt || t.mid);
      smooth(ctx, [[X(-50), -33, 1], [X(40), -33, 1], [X(41), -16, 1], [X(-50), -18, 1]]);
      ctx.fillStyle = linFill(ctx, -50, -33, 40, -16, cuff, 0.2, 0.8); ctx.fill(); rim(ctx, -51, -34, 92, 19, cuff.rim, 2, 0.2);
      ctx.strokeStyle = rgba(hex(cuff.shade), 0.55); ctx.lineWidth = 1.4;
      ctx.beginPath(); for (let x = -46; x < 40; x += 6) { ctx.moveTo(X(x), -31); ctx.lineTo(X(x), -19); } ctx.stroke();
      if (F.pom) blob(ctx, X(-8), -78, 12, 11, tones(F.capAlt || t.mid), { rimW: 2.4 });
      return;
    }
    case 'bucket': case 'souwester': {
      ctx.fillStyle = occlusion(ctx, X(-20), -22, X(36), -22, 12, 0.36); ctx.fillRect(-46, -22, 92, 12);
      part(ctx, [[X(-38), -24, 1], [X(-36), -50], [X(-18), -62], [X(14), -62], [X(32), -50], [X(34), -24, 1]], t, { rimW: 3 });
      smooth(ctx, [[X(-56), -10], [X(-42), -30], [X(-2), -32], [X(38), -30], [X(58), -10], [X(30), -14], [X(-2), -16], [X(-30), -14]]);
      ctx.fillStyle = linFill(ctx, 0, -32, 0, -9, t, 0.35, 0.6); ctx.fill(); rim(ctx, -58, -33, 116, 24, t.rim, 2.6, 0.3);
      ctx.strokeStyle = rgba(hex(t.shade), 0.7); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(X(-37), -30); ctx.quadraticCurveTo(X(-2), -26, X(33), -30); ctx.stroke();
      return;
    }
    default:
  }
}
function gogglesHD(ctx, F, s) {
  const X = (x) => s * x, strap = F.gogglesStrap || '#0A2A30', lens = F.goggles;
  ctx.strokeStyle = strap; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(X(-46), -18); ctx.quadraticCurveTo(X(-10), -38, X(38), -34); ctx.stroke();
  for (const [x, y, rx, ry] of [[X(4), -38, 12, 9], [X(29), -36, 8, 8.6]]) {
    ell(ctx, x, y, rx + 2.4, ry + 2.4); ctx.fillStyle = strap; ctx.fill();
    ell(ctx, x, y, rx, ry);
    const g = ctx.createLinearGradient(x, y - ry, x, y + ry);
    g.addColorStop(0, mix(lens, '#D7FAFA', 0.45)); g.addColorStop(0.4, lens); g.addColorStop(1, mix(lens, '#345776', 0.55));
    ctx.fillStyle = g; ctx.fill();
  }
}

// ── the bust ───────────────────────────────────────────────────────────
/**
 * Head and shoulders, three-quarter, facing s. ctx in A, box size×size.
 * The head is the same drawHeadHD the duel figures use.
 */
export function drawBust(ctx, F, { size = 160, s = 1, expr = null } = {}) {
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  const cx = size * 0.5, k = size / 160;
  ctx.save(); ctx.translate(cx, 0); ctx.scale(k, k);
  const topA = 66 + 0.8 * headTop(F);
  if (topA < 3) ctx.translate(0, 3 - topA);
  const X = (x) => s * x;
  // shoulders: the garment as one broad form, the far shoulder lower and narrower
  const V = F.coat === 'tee' ? F.shirt : F.coat === 'vest' ? F.vest : F.vest;
  const sh = [[X(-74), 162], [X(-70), 128], [X(-50), 112], [X(-16), 106], [X(24), 108], [X(52), 118], [X(64), 140], [X(66), 162]];
  if (F.coat === 'vest') {
    part(ctx, sh, F.shirt, { rimW: 3 });
    // the vest: narrow shoulder straps widening into front panels, the tee at the shoulders and down the middle
    part(ctx, [[X(-66), 162], [X(-58), 132], [X(-44), 112], [X(-28), 108], [X(-24), 128], [X(-14), 162]], F.vest, { rimW: 3 });
    part(ctx, [[X(22), 110], [X(36), 114], [X(48), 134], [X(56), 162], [X(26), 162], [X(24), 134]], F.vest, { rimW: 3 });
    ctx.strokeStyle = rgba(hex(F.vest.shade), 0.6); ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(X(-50), 146); ctx.lineTo(X(-30), 146); ctx.stroke();
  } else part(ctx, sh, V, { rimW: 3 });
  if (F.coat === 'wetsuit') { // a seafoam chest stripe and the zip
    ctx.fillStyle = rgba(hex(F.shirt.mid), 0.9); smooth(ctx, [[X(-60), 134, 1], [X(62), 136, 1], [X(63), 144, 1], [X(-62), 143, 1]]); ctx.fill();
    ctx.strokeStyle = F.belt ? rgba(F.belt, 0.9) : '#A8F4E0'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(X(-60), 147); ctx.lineTo(X(62), 149); ctx.stroke();
  }
  if (F.coat === 'shell') { ctx.strokeStyle = rgba(hex(F.vest.rim), 0.7); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(X(6), 110); ctx.lineTo(X(8), 162); ctx.stroke(); }
  if (F.coat === 'coat' || F.coat === 'cardigan' || F.coat === 'varsity' || F.coat === 'jacket') {
    part(ctx, [[X(-16), 106], [X(24), 108], [X(16), 134], [X(4), 140], [X(-8), 130]], F.shirt, { rimW: 2 });
    ctx.fillStyle = F.vest.shade;
    for (const [a, b] of [[-18, -6], [26, 14]]) { ctx.beginPath(); ctx.moveTo(X(a), 108); ctx.lineTo(X(b), 142); ctx.lineTo(X(a + (a < 0 ? -10 : 10)), 130); ctx.closePath(); ctx.fill(); }
  }
  if (F.scarf) part(ctx, [[X(-30), 108], [X(30), 110], [X(32), 124], [X(-28), 126]], tones(F.scarf), { rimW: 2.4 });
  if (F.prop === 'stethoscope') { ctx.strokeStyle = F.stethoscope || '#3A3E4C'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(X(-24), 110); ctx.quadraticCurveTo(X(-26), 150, X(-6), 158); ctx.stroke(); }
  if (F.prop === 'pack') { ctx.strokeStyle = mix(F.pack, INK, 0.2); ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(X(-46), 114); ctx.quadraticCurveTo(X(-50), 140, X(-48), 162); ctx.moveTo(X(40), 116); ctx.quadraticCurveTo(X(44), 140, X(42), 162); ctx.stroke(); }
  if (F.prop === 'camera') { ctx.strokeStyle = '#2A2228'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(X(36), 114); ctx.quadraticCurveTo(X(0), 140, X(-34), 162); ctx.stroke(); }
  // neck with chin occlusion
  part(ctx, [[X(-20), 80], [X(10), 84], [X(13), 110], [X(-3), 117], [X(-20), 110]], F.skin, { lin: true, rimW: 2 });
  ctx.fillStyle = occlusion(ctx, X(-20), 92, X(12), 92, 12, 0.42, 0, 1); ctx.fillRect(-22, 92, 38, 14);
  // head: keep the face size; drop the whole bust just enough that the tallest
  // point of the hair or headwear clears the top of the box by ≥ 2 A (D3)
  ctx.save(); ctx.translate(X(-2), 66); ctx.scale(0.8, 0.8);
  drawHeadHD(ctx, F, { s, expr });
  ctx.restore();
  ctx.restore();
}

/** The tallest point of a head (hair or headwear) in drawHeadHD units (crown of the skull −52). */
export function headTop(F) {
  const hatOn = F.hat !== 'none' && F.hat !== 'long' && !F.visor;
  let top = F.hair === 'crest' && !hatOn ? -88 + CREST.drop : F.hair === 'curls' && !hatOn ? -56 : -58;
  if (F.goggles) top = Math.min(top, -50);
  if (hatOn) {
    if (F.hat === 'cap') top = Math.min(top, -68);
    else if (F.hat === 'beanie' || F.hat === 'helmet') top = Math.min(top, F.pom ? -90.5 : -71 - (F.slouch ? 14 : 0));
    else if (F.hat === 'bucket' || F.hat === 'souwester') top = Math.min(top, -64);
  }
  return top;
}

/** Register a speech bust for a look, built from the same identity as its field sheet. */
export function registerBust(key, opts = {}) {
  registerPortrait(key, {
    size: [160, 160],
    expressions: Object.keys(EXPR),
    draw(ctx, a) {
      const F = identity(key, a.look || knownLook(key));
      drawBust(ctx, F, { s: opts.s || 1, expr: a.expression && a.expression !== 'neutral' ? a.expression : null });
    },
  });
}
// ── registered busts (style key speakers) ──
for (const k of ['youssef', 'guide', 'researcher', 'doctor', 'duelist_ace', 'surfer', 'local1', 'local2', 'local3', 'crew', 'duelist_tide']) registerBust(k);
// the hiker stays registered (the contract's worked example)
registerBust('hiker');
