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
import { mix, rgba, tones, smooth, roundFill, linFill, rim, part, blob, occlusion, taper, identity, TRIPLE, INK, knownLook, garment, CAST } from './people.js';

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
  'LOCAL 1': 'local1', 'LOCAL 2': 'local2', 'LOCAL 3': 'local3', 'LOCAL': 'resident',
  'PROF. ATLAS': 'guide', 'LAB MATE': 'researcher', 'DR. SAMI': 'doctor', 'TOWER ACE': 'duelist_ace',
  'HIKER': 'hiker',
  // the villains and their crews
  'DEE': 'dee', 'LAY': 'lay', 'DEE & LAY': 'dee_lay', 'DIRECTOR STANDBY': 'standby', 'STANDBY': 'standby', 'LT. FINAL CALL': 'final_call',
  'GATE AGENT': 'gate_agent', 'GATE TOUT': 'tout', 'CARRY-ON': 'goose', 'RIVAL FATE': 'fate',
  // the duellists
  'CANAL RACER': 'duelist_racer', 'GORGE GUARDIAN': 'duelist_gorge', 'EL ARQUITECTO': 'duelist_arq', 'ATLAS MIRAGE': 'duelist_atlas',
  'GALE CAPTAIN': 'duelist_gale', 'BAR JUDGE': 'bar_judge', 'MAGNETIST': 'magnetist', 'COLLECTOR': 'collector', 'JUDGE': 'judge',
  // strangers and helpers
  'OLD LANTERN': 'old_lantern', 'LIGHTKEEPER': 'captain', 'DECKHAND': 'guard', 'CAFÉ REGULAR': 'barista', 'OLD FRIEND': 'local',
  'THE COLLECTOR': 'collector', 'CANAL CYCLIST': 'cyclist', 'CARPET WORKER': 'worker',
  'STORYTELLER': 'local', 'PAINTER': 'local', 'COVE SNORKELER': 'snorkeler', 'BAGEL BAKER': 'baker', 'AYA': 'friend', 'SQUAD MATE': 'friend',
  'BUSKER': 'friend', 'VENDOR': 'vendor', 'CONCIERGE-9': 'concierge', 'CAPTAIN': 'captain', 'FERRY CAPTAIN': 'captain', 'HARBOUR CAPTAIN': 'captain',
  'CONDUCTOR': 'worker', 'RESIDENT': 'resident', 'KAYAK HIRE': 'snorkeler', 'MOUNTAIN GUIDE': 'alpine', 'SHOPKEEPER': 'shopkeeper',
  'BUNKERS LOCAL': 'hiker', 'RANGER': 'hiker', 'PASSENGER': 'backpacker', 'STARLET': 'starlet', 'GUARD': 'guard', 'JOGGER': 'jogger',
  'WORKER': 'worker', 'LE GRAND MAÎTRE': 'barista', 'MÁLAGA CHEF': 'chef', 'CYCLIST': 'cyclist', 'BACKPACKER': 'backpacker', 'PEEPER': 'peeper',
};
/** Labels that are not people: no bust. */
const NOT_SPEAKERS = /^(SIGN|SPEAKER|INTERLUDE|PROLOGUE|EPILOGUE|CHAPTER\b.*|SIDE QUEST|HARBOUR GATE|STAYCATION FLYER|SYNERGY|NARRATOR|RED TAPE|EDGEWALK|GREAT SIGHT|\d.*)$/;
/**
 * Resolve the same actor for dialogue, text messages and titled challenges.
 * Signs, chapter cards and other labels resolve to null (no bust).
 */
export function speakerLook(speaker) {
  const name = String(speaker || '').split('·', 1)[0].normalize('NFC')
    .replace(/\s*\([^()]*\)\s*$/, '').trim().replace(/\s+/g, ' ').toUpperCase();
  if (!name || NOT_SPEAKERS.test(name)) return null;
  const look = SPEAKER_LOOKS[name] || name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
  return artPortrait(look) ? look : null;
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
  const ck = F.robot ? 0 : 0.12 * (E.cheek || 1);
  for (const [cx, cy, r] of [[X(-2), 20, 12], [X(31), 18, 7]]) {
    const cg = ctx.createRadialGradient(cx, cy, 0, cx, cy, r); cg.addColorStop(0, rgba('#F0624E', ck * 1.3)); cg.addColorStop(1, rgba('#F0624E', 0));
    ctx.fillStyle = cg; ell(ctx, cx, cy, r, r * 0.72); ctx.fill();
  }
  if (F.face.freckles && !F.robot) {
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
  if (F.robot) { robotHD(ctx, F, s); hatHD(ctx, F, s); return; }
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
  if (F.hatStyle === 'hood') { // the hood's back and sides, behind the head
    const h = F.cap;
    part(ctx, [[X(-64), 96], [X(-66), 0], [X(-56), -50], [X(-24), -76], [X(14), -74], [X(40), -56], [X(52), -24], [X(52), 14], [X(44), 52], [X(30), 96]], h, { rimW: 3 });
    ctx.fillStyle = rgba(hex(h.deep || h.shade), 0.7); smooth(ctx, [[X(-44), 80], [X(-46), 0], [X(-34), -44], [X(0), -60], [X(30), -48], [X(42), -20], [X(42), 20], [X(34), 60], [X(26), 90]]); ctx.fill();
  }
  if (F.hair === 'wild') { // a white electric cloud behind the skull
    const pts = []; for (let i = 0; i <= 18; i++) { const a = Math.PI * (0.92 + 1.12 * (i / 18)); const r = i % 2 ? 54 : 66; pts.push([X(-4 + Math.cos(a) * r * 1.05), -14 + Math.sin(a) * r]); }
    pts.push([X(40), 0], [X(-40), 30]);
    part(ctx, pts, t, { rimW: 2.6 });
  }
}
/** CONCIERGE-9: a brushed-metal face, a dark visor band with one cyan scan line, a speaker grille. No glow. */
function robotHD(ctx, F, s) {
  const X = (x) => s * x;
  const band = TRIPLE('#4A5266', '#22283A', '#10141E');
  part(ctx, [[X(-40), -14], [X(-20), -18], [X(20), -18], [X(44), -14], [X(44), 12], [X(20), 16], [X(-20), 16], [X(-40), 12]], band, { rimW: 2 });
  ctx.strokeStyle = F.goggles || '#7FE3F0'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(X(-30), -1); ctx.lineTo(X(38), -2); ctx.stroke();
  ctx.fillStyle = rgba('#BCCDE2', 0.35); smooth(ctx, [[X(-34), -12], [X(30), -14], [X(28), -9], [X(-32), -7]]); ctx.fill(); // sky in the upper glass
  const g = F.skin;
  ctx.fillStyle = hex(g.shade);
  for (const y of [27, 32, 37]) { smooth(ctx, [[X(2), y, 1], [X(30), y - 0.6, 1], [X(30), y + 2.4, 1], [X(2), y + 3, 1]]); ctx.fill(); }
  ctx.strokeStyle = rgba(hex(g.shade), 0.6); ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(X(-36), -26); ctx.quadraticCurveTo(X(0), -32, X(36), -26); ctx.moveTo(X(-32), 22); ctx.lineTo(X(-26), 40); ctx.stroke();
  for (const [x, y] of [[-30, -34], [30, -34], [-36, 20], [36, 20]]) { ell(ctx, X(x), y, 2, 2); ctx.fillStyle = hex(g.shade); ctx.fill(); }
}
function hairFrontHD(ctx, F, s, hatOn) {
  const t = hairT(F), X = (x) => s * x;
  const st = F.hair;
  if (F.hatStyle === 'hood') { hoodFrontHD(ctx, F, s); return; }
  if (st === 'none') return;
  if (st === 'wild') { // a ragged white fringe over the forehead and temples
    const pts = [[X(-46), 6], [X(-50), -24], [X(-36), -52], [X(-6), -60], [X(24), -54], [X(40), -36], [X(42), -22]];
    for (let i = 0; i <= 8; i++) { const x = 42 - i * 10.4; pts.push([X(x), (i % 2 ? -32 : -22) + (i > 5 ? (i - 5) * 6 : 0)]); }
    pts.push([X(-38), 10]);
    part(ctx, pts, t, { rimW: 2.4 });
    ctx.strokeStyle = rgba(hex(t.shade), 0.55); ctx.lineWidth = 1.4; ctx.beginPath(); for (const x of [-30, -12, 8, 26]) { ctx.moveTo(X(x), -50); ctx.quadraticCurveTo(X(x + 6), -40, X(x + 2), -30); } ctx.stroke();
    return;
  }
  if (st === 'top' && !hatOn) { // a squared high top over faded sides
    part(ctx, [[X(-44), -4], [X(-46), -28], [X(-34), -46], [X(-30), -82], [X(-10), -88], [X(18), -86], [X(32), -78], [X(32), -40], [X(37), -24], [X(24), -32], [X(10), -31], [X(-4), -28], [X(-16), -22], [X(-26), -10], [X(-34), 10]], t, { rimW: 3 });
    ctx.strokeStyle = rgba(hex(t.lit), 0.4); ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(X(-26), -82); ctx.quadraticCurveTo(X(0), -86, X(26), -80); ctx.stroke();
    return;
  }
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
  if (F.goggles && !F.robot && F.hatStyle !== 'climb') gogglesHD(ctx, F, s);
  if (styledHat(ctx, F, s)) { if (F.goggles && F.hatStyle === 'climb') gogglesHD(ctx, F, s, -14); return; }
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

// ── production headwear (D1), in head units; the same hats as the field sheets ──
const WHITE_HD = TRIPLE('#FFFFFF', '#F1EEE8', '#C9CDD8');
const PEAK_HD = TRIPLE('#3A3E4C', '#1C1E26', '#0E0F14');
function brimShade(ctx, s, y, h, a = 0.32) { const X = (x) => s * x; ctx.fillStyle = occlusion(ctx, X(-20), y, X(36), y, h, a); ctx.fillRect(-46, y, 92, h); }
/** Draw the hat for F.hatStyle when it is one of the production styles; false otherwise. */
function styledHat(ctx, F, s) {
  const X = (x) => s * x, t = F.cap;
  switch (F.hatStyle) {
    case 'chef': {
      brimShade(ctx, s, -22, 8);
      part(ctx, [[X(-50), -36], [X(-60), -58], [X(-46), -84], [X(-16), -95], [X(14), -92], [X(40), -78], [X(48), -56], [X(40), -36]], WHITE_HD, { rimW: 2.6 });
      ctx.strokeStyle = rgba('#B8BECB', 0.7); ctx.lineWidth = 1.6; ctx.beginPath();
      for (const d of [-34, -14, 6, 26]) { ctx.moveTo(X(d), -40); ctx.quadraticCurveTo(X(d * 1.08), -62, X(d * 0.86), -84); }
      ctx.stroke();
      part(ctx, [[X(-50), -20, 1], [X(41), -22, 1], [X(41), -42, 1], [X(-50), -40, 1]], WHITE_HD, { lin: true, rimW: 2 });
      return true;
    }
    case 'captain': {
      const band = tones(F.capDark || '#1F2A4A');
      brimShade(ctx, s, -22, 9, 0.36);
      part(ctx, [[X(-56), -38], [X(-62), -52], [X(-32), -66], [X(16), -66], [X(52), -54], [X(46), -38]], t, { rimW: 2.6, focus: [0.3, 0.2] });
      part(ctx, [[X(-50), -20, 1], [X(41), -22, 1], [X(43), -42, 1], [X(-52), -40, 1]], band, { lin: true, rimW: 2 });
      ctx.strokeStyle = rgba(mix(F.badge || '#F2C23E', '#FFFFFF', 0.15), 0.9); ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(X(-40), -26); ctx.quadraticCurveTo(X(0), -28, X(40), -26); ctx.stroke();
      smooth(ctx, [[X(8), -24], [X(40), -24], [X(62), -18], [X(58), -12], [X(30), -11], [X(10), -16]]);
      ctx.fillStyle = linFill(ctx, 0, -25, 0, -10, PEAK_HD, 0.25, 0.55); ctx.fill();
      if (F.badge) blob(ctx, X(22), -32, 4.4, 4, TRIPLE(mix(F.badge, '#FFFFFF', 0.4), F.badge, mix(F.badge, INK, 0.4)), { rimW: 1 });
      return true;
    }
    case 'fez': {
      brimShade(ctx, s, -22, 7);
      part(ctx, [[X(-46), -20, 1], [X(-38), -74, 1], [X(22), -76, 1], [X(34), -22, 1]], t, { lin: true, rimW: 2.4 });
      ctx.fillStyle = mix(t.mid, '#FFE0C0', 0.18); ell(ctx, X(-8), -75, 30, 4.4); ctx.fill();
      ctx.strokeStyle = '#1A1218'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(X(-8), -75); ctx.quadraticCurveTo(X(-34), -74, X(-40), -58); ctx.stroke();
      part(ctx, [[X(-43), -60], [X(-37), -60], [X(-36), -44, 1], [X(-44), -44, 1]], TRIPLE('#3A3036', '#1A1218', '#0A0608'), { rimW: 0 });
      return true;
    }
    case 'beret': {
      brimShade(ctx, s, -24, 8);
      part(ctx, [[X(-54), -28], [X(-62), -42], [X(-44), -62], [X(-4), -72], [X(32), -64], [X(48), -46], [X(42), -30], [X(0), -24]], t, { rimW: 2.6, focus: [0.3, 0.2] });
      ctx.strokeStyle = rgba(hex(t.shade), 0.75); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(X(-50), -30); ctx.quadraticCurveTo(X(-4), -22, X(42), -31); ctx.stroke();
      ctx.fillStyle = hex(t.shade); ell(ctx, X(-6), -73, 2.4, 3.4); ctx.fill();
      return true;
    }
    case 'flat': {
      brimShade(ctx, s, -24, 9, 0.36);
      part(ctx, [[X(-49), -20, 1], [X(-49), -38], [X(-34), -56], [X(0), -62], [X(30), -54], [X(44), -36], [X(42), -24, 1]], t, { rimW: 2.6 });
      ctx.strokeStyle = rgba(hex(t.shade), 0.7); ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(X(-42), -36); ctx.quadraticCurveTo(X(0), -48, X(40), -34); ctx.stroke();
      smooth(ctx, [[X(14), -28], [X(48), -28], [X(64), -22], [X(58), -17], [X(18), -20]]);
      ctx.fillStyle = linFill(ctx, 0, -29, 0, -16, t, 0.3, 0.6); ctx.fill();
      return true;
    }
    case 'panama': {
      brimShade(ctx, s, -22, 12, 0.38);
      part(ctx, [[X(-38), -30, 1], [X(-36), -62], [X(-14), -72], [X(-2), -64], [X(10), -72], [X(32), -62], [X(34), -30, 1]], t, { rimW: 2.4 });
      smooth(ctx, [[X(-37), -34, 1], [X(34), -34, 1], [X(34), -44, 1], [X(-37), -44, 1]]); ctx.fillStyle = F.capDark || '#2A2A34'; ctx.fill();
      smooth(ctx, [[X(-70), -20], [X(-52), -34], [X(0), -38], [X(50), -34], [X(72), -20], [X(42), -18], [X(0), -17], [X(-42), -18]]);
      ctx.fillStyle = linFill(ctx, 0, -38, 0, -16, t, 0.3, 0.6); ctx.fill(); rim(ctx, -72, -39, 144, 24, t.rim, 2.2, 0.3);
      return true;
    }
    case 'helmet': case 'bike': case 'aero': case 'climb': {
      const st = F.hatStyle, accent = F.capLight && F.capLight !== t.mid ? F.capLight : null, tail = st === 'aero' ? 30 : 0;
      brimShade(ctx, s, -22, 8);
      // the chin strap runs down in front of the ear to under the jaw
      ctx.strokeStyle = '#1C1E26'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(X(-14), -20); ctx.quadraticCurveTo(X(-10), 20, X(4), 46); ctx.stroke();
      part(ctx, [[X(-52), -16], [X(-56 - tail), -34 + tail * 0.3], [X(-40 - tail * 0.4), -64], [X(-8), -78], [X(24), -72], [X(44), -50], [X(48), -26], [X(44), -18]], t, { rimW: 2.6, focus: [0.32, 0.2] });
      if (st === 'bike' || st === 'helmet') { ctx.fillStyle = '#1C1E26'; for (const [x, y] of [[-30, -60], [-8, -68], [14, -64], [-40, -42]]) { smooth(ctx, [[X(x), y], [X(x + 12), y - 1], [X(x + 12.6), y + 5], [X(x + 0.6), y + 6]]); ctx.fill(); } }
      if (accent) { ctx.strokeStyle = accent; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(X(-50 - tail * 0.8), -30); ctx.quadraticCurveTo(X(0), -52, X(44), -32); ctx.stroke(); }
      if (st === 'aero') { smooth(ctx, [[X(-4), -20], [X(48), -22], [X(50), -8], [X(-2), -6]]); ctx.fillStyle = linFill(ctx, 0, -22, 0, -6, TRIPLE('#D7FAFA', '#3A5878', '#1A2638'), 0.2, 0.7); ctx.fill(); } // the visor shield
      if (st === 'climb') blob(ctx, X(22), -52, 6, 5, TRIPLE('#FFFDF2', '#E8E0C8', '#9A9078'), { rimW: 1 }); // the lamp, unlit
      return true;
    }
    case 'hood': return true; // drawn with the hair (hairBackHD / hoodFrontHD)
    default: return false;
  }
}
/** Atlas Mirage's hood framing the face, the saffron lining as the inner edge. */
function hoodFrontHD(ctx, F, s) {
  const X = (x) => s * x, t = F.cap, lin = F.capLight || '#F4B42A';
  part(ctx, [[X(-54), 30], [X(-56), -24], [X(-40), -60], [X(-6), -72], [X(26), -64], [X(46), -42], [X(52), -14], [X(46), -16], [X(34), -38], [X(12), -50], [X(-14), -48], [X(-34), -32], [X(-42), 0], [X(-44), 30]], t, { rimW: 3 });
  ctx.strokeStyle = lin; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(X(-43), 28); ctx.quadraticCurveTo(X(-44), -26, X(-14), -46); ctx.quadraticCurveTo(X(20), -52, X(36), -36); ctx.quadraticCurveTo(X(44), -26, X(47), -16); ctx.stroke();
}
function gogglesHD(ctx, F, s, dy = 0) {
  const X = (x) => s * x, strap = F.gogglesStrap || '#0A2A30', lens = F.goggles;
  ctx.strokeStyle = strap; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(X(-46), -18 + dy); ctx.quadraticCurveTo(X(-10), -38 + dy, X(38), -34 + dy); ctx.stroke();
  for (const [x, y, rx, ry] of [[X(4), -38 + dy, 12, 9], [X(29), -36 + dy, 8, 8.6]]) {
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
  if (F.special === 'fate') { fateBust(ctx, F, s); ctx.restore(); return; }
  // shoulders: the garment as one broad form, the far shoulder lower and narrower
  const V = F.coat === 'tee' ? F.shirt : F.coat === 'vest' ? F.vest : F.vest;
  const sh = [[X(-74), 162], [X(-70), 128], [X(-50), 112], [X(-16), 106], [X(24), 108], [X(52), 118], [X(64), 140], [X(66), 162]];
  const G = garment(F);
  if (G.bare) { // the gown: bare shoulders above a draped bodice
    part(ctx, sh, F.skin, { rimW: 3 });
    part(ctx, [[X(-70), 162], [X(-66), 140], [X(-40), 134], [X(0), 140], [X(40), 134], [X(62), 140], [X(66), 162]], F.vest, { rimW: 3 });
  } else if (F.coat === 'waistcoat') { // shirt sleeves; a fitted waistcoat front with a low V
    part(ctx, sh, F.shirt, { rimW: 3 });
    part(ctx, [[X(-60), 162, 1], [X(-54), 134], [X(-36), 116], [X(-18), 110, 1], [X(2), 150, 1], [X(3), 162, 1]], F.vest, { rimW: 2.4, lin: true });
    part(ctx, [[X(24), 110, 1], [X(38), 118], [X(50), 138], [X(56), 162, 1], [X(7), 162, 1], [X(6), 150, 1]], F.vest, { rimW: 2.4, lin: true });
  } else if (F.coat === 'hivis') {
    part(ctx, sh, F.shirt, { rimW: 3 });
    part(ctx, [[X(-66), 162], [X(-60), 130], [X(-46), 114], [X(-22), 108], [X(-6), 162]], F.vest, { rimW: 3 });
    part(ctx, [[X(20), 110], [X(40), 116], [X(52), 136], [X(58), 162], [X(8), 162]], F.vest, { rimW: 3 });
  } else if (F.coat === 'vest') {
    part(ctx, sh, F.shirt, { rimW: 3 });
    // the vest: narrow shoulder straps widening into front panels, the tee at the shoulders and down the middle
    part(ctx, [[X(-66), 162], [X(-58), 132], [X(-44), 112], [X(-28), 108], [X(-24), 128], [X(-14), 162]], F.vest, { rimW: 3 });
    part(ctx, [[X(22), 110], [X(36), 114], [X(48), 134], [X(56), 162], [X(26), 162], [X(24), 134]], F.vest, { rimW: 3 });
    ctx.strokeStyle = rgba(hex(F.vest.shade), 0.6); ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(X(-50), 146); ctx.lineTo(X(-30), 146); ctx.stroke();
  } else part(ctx, sh, F.coat === 'chef' ? F.shirt : V, { rimW: 3 });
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
  bustGarment(ctx, F, s, sh);
  if (F.scarf) part(ctx, [[X(-30), 108], [X(30), 110], [X(32), 124], [X(-28), 126]], tones(F.scarf), { rimW: 2.4 });
  if (F.scarfLong && F.scarf) part(ctx, [[X(-22), 120], [X(-10), 122], [X(-12), 162], [X(-26), 162]], tones(F.scarf), { rimW: 2 });
  if (F.medal) { ctx.strokeStyle = '#2F62B8'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(X(-22), 110); ctx.lineTo(X(2), 140); ctx.lineTo(X(20), 110); ctx.stroke(); blob(ctx, X(2), 146, 7, 7, TRIPLE(mix(F.medal, '#FFFFFF', 0.4), F.medal, mix(F.medal, INK, 0.4)), { rimW: 1.4 }); }
  if (F.pendant) { ctx.strokeStyle = rgba('#C8A048', 0.9); ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(X(-16), 108); ctx.quadraticCurveTo(X(0), 134, X(14), 108); ctx.stroke(); blob(ctx, X(0), 134, 4, 5, TRIPLE('#FFF2C0', F.pendant, mix(F.pendant, INK, 0.4)), { rimW: 1 }); }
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


/** Collars, fronts and trims for the production garments (the field sheets' garment() vocabulary). */
function bustGarment(ctx, F, s, sh) {
  const X = (x) => s * x, c = F.coat;
  const clip = () => { ctx.save(); smooth(ctx, sh); ctx.clip(); };
  if (c === 'hivis') {
    ctx.fillStyle = F.stripes || '#DFE8EE';
    for (const y of [138, 152]) { smooth(ctx, [[X(-66), y, 1], [X(-8), y, 1], [X(-7), y + 5, 1], [X(-66), y + 5, 1]]); ctx.fill(); smooth(ctx, [[X(10), y, 1], [X(56), y, 1], [X(57), y + 5, 1], [X(10), y + 5, 1]]); ctx.fill(); }
  }
  if (c === 'waistcoat') { ctx.fillStyle = rgba('#F2C23E', 0.95); for (const y of [128, 142, 156]) { ell(ctx, X(4), y, 2.4, 2.4); ctx.fill(); } }
  if (c === 'breton' || c === 'jersey' || c === 'rash') {
    clip();
    if (c === 'breton') { ctx.fillStyle = rgba(F.stripes || '#F4F4F4', 0.92); for (let y = 118; y < 164; y += 9) ctx.fillRect(-80, y, 160, 3.6); }
    else { ctx.fillStyle = F.stripes || hex(F.shirt.mid); ctx.fillRect(-80, 136, 160, 6); }
    ctx.restore();
    if (c === 'jersey') { part(ctx, [[X(-20), 104], [X(22), 106], [X(16), 116], [X(-14), 116]], F.shirt, { rimW: 2 }); ctx.strokeStyle = rgba(hex(F.vest.rim), 0.8); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(X(2), 114); ctx.lineTo(X(4), 162); ctx.stroke(); }
  }
  if (c === 'pea' || c === 'chef') { // double-breasted: a wide lapel and two rows of buttons
    const B = c === 'chef' ? '#C9CDD8' : '#F2C23E';
    if (c === 'pea') { ctx.fillStyle = F.vest.shade; for (const [a, b] of [[-18, -4], [26, 12]]) { ctx.beginPath(); ctx.moveTo(X(a), 106); ctx.lineTo(X(b), 136); ctx.lineTo(X(a + (a < 0 ? -16 : 16)), 124); ctx.closePath(); ctx.fill(); } }
    else { ctx.strokeStyle = rgba('#B8BECB', 0.8); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(X(-18), 108); ctx.quadraticCurveTo(X(10), 126, X(26), 162); ctx.stroke(); }
    ctx.fillStyle = B; for (const y of [138, 152]) for (const x of [-14, 18]) { ell(ctx, X(x), y, 2.6, 2.6); ctx.fill(); }
  }
  if (c === 'suit') {
    part(ctx, [[X(-16), 106], [X(24), 108], [X(10), 150], [X(4), 156], [X(-4), 146]], F.shirt, { rimW: 2 });
    ctx.fillStyle = F.vest.shade;
    for (const [a, b] of [[-18, 0], [26, 8]]) { ctx.beginPath(); ctx.moveTo(X(a), 108); ctx.lineTo(X(b), 154); ctx.lineTo(X(a + (a < 0 ? -12 : 12)), 128); ctx.closePath(); ctx.fill(); }
    if (F.bowtie) { const b = tones(typeof F.bowtie === 'string' ? F.bowtie : (F.belt || '#C8283C')); part(ctx, [[X(-12), 106], [X(3), 112], [X(18), 105], [X(18), 119], [X(3), 114], [X(-12), 120]], b, { rimW: 1.4 }); }
    else if (F.tie) { const t = tones(F.tie); part(ctx, [[X(-2), 108], [X(10), 108], [X(8), 116], [X(12), 150], [X(4), 158], [X(-2), 150], [X(1), 116]], t, { rimW: 1.4 }); }
  }
  if (c === 'robe' || c === 'djellaba') {
    part(ctx, [[X(-14), 106], [X(22), 108], [X(6), 140]], F.shirt, { rimW: 2 });
    ctx.strokeStyle = rgba(F.piping ? '#D23A3C' : hex(F.vest.lit), 0.85); ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(X(-16), 106); ctx.lineTo(X(6), 142); ctx.lineTo(X(24), 108); ctx.moveTo(X(6), 142); ctx.lineTo(X(6), 162); ctx.stroke();
  }
  if (c === 'cloak') {
    const lin = F.capLight || '#F4B42A';
    ctx.strokeStyle = lin; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(X(-20), 108); ctx.quadraticCurveTo(X(-10), 136, X(-14), 162); ctx.moveTo(X(26), 110); ctx.quadraticCurveTo(X(18), 136, X(22), 162); ctx.stroke();
    blob(ctx, X(4), 116, 5, 5, TRIPLE('#F6DC8E', '#E8B84A', '#9A6A22'), { rimW: 1 });
  }
  if (F.piping && c !== 'robe' && c !== 'djellaba') { ctx.strokeStyle = '#D23A3C'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(X(-18), 108); ctx.lineTo(X(2), 140); ctx.lineTo(X(24), 110); ctx.stroke(); }
  if (F.check) { clip(); ctx.strokeStyle = rgba(F.check, 0.45); ctx.lineWidth = 1.6; ctx.beginPath(); for (let x = -76; x < 76; x += 9) { ctx.moveTo(x, 100); ctx.lineTo(x, 164); } for (let y = 112; y < 164; y += 9) { ctx.moveTo(-80, y); ctx.lineTo(80, y); } ctx.stroke(); ctx.restore(); }
  if (F.harness) { ctx.strokeStyle = mix(F.pack || '#5A5A64', INK, 0.15); ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(X(-40), 114); ctx.lineTo(X(30), 162); ctx.moveTo(X(36), 116); ctx.lineTo(X(-30), 162); ctx.stroke(); }
  if (F.dust) { ctx.fillStyle = rgba('#E8E0D0', 0.5); for (const [x, y, r] of [[-40, 140, 5], [-22, 150, 3], [30, 146, 4], [44, 132, 3], [6, 156, 3]]) { ell(ctx, X(x), y, r, r * 0.7); ctx.fill(); } }
  if (F.prop === 'bigcam' || F.bigcam) { ctx.strokeStyle = '#2A2228'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(X(-34), 112); ctx.quadraticCurveTo(X(-10), 140, X(30), 116); ctx.stroke(); part(ctx, [[X(-16), 136, 1], [X(18), 136, 1], [X(18), 158, 1], [X(-16), 158, 1]], TRIPLE('#5A5A64', '#2A2A32', '#141418'), { rimW: 1.6 }); blob(ctx, X(6), 148, 8, 8, TRIPLE('#6A86A8', '#2A3A50', '#10141E'), { rimW: 1.4 }); }
}

/** RIVAL FATE: the plum hood with nothing inside but an amber slit, brass shoulder arcs, the red ticket strip. */
function fateBust(ctx, F, s) {
  const X = (x) => s * x;
  const cloth = TRIPLE('#5A4A78', '#42345B', '#241F3C'), deep = '#120E1E', brass = TRIPLE('#F6DC8E', '#E8B84A', '#9A6A22');
  part(ctx, [[X(-76), 162], [X(-72), 128], [X(-52), 110], [X(-20), 102], [X(26), 104], [X(54), 116], [X(68), 140], [X(70), 162]], cloth, { rimW: 3 });
  ctx.strokeStyle = rgba('#241F3C', 0.7); ctx.lineWidth = 2; ctx.beginPath();
  for (const x of [-46, -20, 14, 40]) { ctx.moveTo(X(x), 120); ctx.quadraticCurveTo(X(x - 4), 142, X(x + 2), 162); }
  ctx.stroke();
  for (const sx of [-1, 1]) { ctx.strokeStyle = brass.mid; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(X(sx * 46), 124, 16, Math.PI * 1.1, Math.PI * 1.75); ctx.stroke(); }
  // the hourglass hanging at the chest
  ctx.strokeStyle = brass.shade; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(X(-6), 106); ctx.lineTo(X(2), 130); ctx.moveTo(X(10), 106); ctx.lineTo(X(2), 130); ctx.stroke();
  part(ctx, [[X(-6), 130, 1], [X(10), 130, 1], [X(3), 142], [X(10), 154, 1], [X(-6), 154, 1], [X(1), 142]], TRIPLE('#FFF8E0', '#E8DCC0', '#A89C80'), { rimW: 1.4 });
  ctx.fillStyle = '#E8A040'; smooth(ctx, [[X(-3), 152, 1], [X(7), 152, 1], [X(2), 146]]); ctx.fill();
  // the hood: a tall peaked form; inside it a void shaped like the hood's mouth
  ctx.save(); ctx.translate(X(-2), 66); ctx.scale(0.8, 0.8);
  part(ctx, [[X(-62), 60], [X(-64), -10], [X(-48), -60], [X(-8), -96], [X(26), -70], [X(50), -30], [X(54), 20], [X(46), 60]], cloth, { rimW: 3 });
  smooth(ctx, [[X(-34), 52], [X(-40), 0], [X(-26), -38], [X(4), -54], [X(30), -30], [X(38), 8], [X(32), 52]]); ctx.fillStyle = deep; ctx.fill();
  ctx.strokeStyle = rgba('#5A4A78', 0.9); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(X(-34), 52); ctx.quadraticCurveTo(X(-42), -10, X(-26), -38); ctx.quadraticCurveTo(X(6), -60, X(30), -30); ctx.stroke();
  ctx.fillStyle = '#F2A23A'; for (const [x, w] of [[-12, 12], [16, 8]]) { smooth(ctx, [[X(x), 2, 1], [X(x + w), 0.6, 1], [X(x + w), 3.4, 1], [X(x), 4.4, 1]]); ctx.fill(); }
  // the red ticket strip hanging from the hood's edge
  part(ctx, [[X(30), -26], [X(38), -28], [X(44), 40], [X(36), 42]], TRIPLE('#F06A6A', '#C8283C', '#7A1420'), { rimW: 1.2 });
  ctx.strokeStyle = rgba('#FFF2E0', 0.7); ctx.lineWidth = 1; ctx.setLineDash([2, 3]); ctx.beginPath(); ctx.moveTo(X(34), -20); ctx.lineTo(X(40), 36); ctx.stroke(); ctx.setLineDash([]);
  ctx.restore();
}

/** CARRY-ON: the airport goose's head and neck, three-quarter, with its lanyard. */
function gooseBust(ctx, a) {
  const L = a.look || {};
  const neck = TRIPLE('#4A4A52', '#1C1C22', '#0A0A0E'), back = TRIPLE('#B8A48A', '#8A7A68', '#584A3E'), breast = TRIPLE('#FFF8EA', '#E8E0D0', '#B8AE9C');
  const E = a.expression || 'neutral';
  part(ctx, [[10, 162], [16, 132], [46, 116], [96, 112], [140, 124], [152, 162]], back, { rimW: 3 });
  part(ctx, [[30, 162], [40, 136], [70, 126], [100, 138], [104, 162]], breast, { rimW: 2.4 });
  ctx.strokeStyle = rgba('#4A3C32', 0.5); ctx.lineWidth = 2; ctx.beginPath(); for (const [x, y] of [[110, 130], [126, 136], [118, 148], [134, 150]]) { ctx.moveTo(x - 8, y); ctx.quadraticCurveTo(x, y + 6, x + 8, y); } ctx.stroke();
  // the neck rising and hooking forward
  smooth(ctx, [[56, 132], [58, 92], [66, 60], [74, 46], [96, 46], [92, 62], [88, 96], [90, 130]]); ctx.fillStyle = linFill(ctx, 56, 0, 96, 0, neck, 0.2, 0.7); ctx.fill(); rim(ctx, 56, 44, 40, 90, neck.rim, 2, 0.15);
  part(ctx, [[62, 46], [68, 22], [90, 12], [112, 20], [116, 38], [104, 52], [76, 56]], neck, { rimW: 2.4 });
  smooth(ctx, [[110, 26], [140, 32], [146, 38], [138, 44], [110, 42]]); ctx.fillStyle = linFill(ctx, 0, 26, 0, 44, TRIPLE('#5A5A64', '#2E2E34', '#141418'), 0.2, 0.7); ctx.fill();
  ctx.strokeStyle = '#141418'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(112, 36); ctx.lineTo(E === 'shout' ? 140 : 144, E === 'shout' ? 44 : 38); ctx.stroke();
  part(ctx, [[72, 32], [92, 28], [104, 40], [96, 54], [78, 54]], TRIPLE('#FFFFFF', '#F6F2EA', '#C8C0B0'), { rimW: 1.6 }); // the chinstrap
  const ey = 26, open = E === 'hurt' ? 0.3 : E === 'focus' || E === 'smirk' ? 0.6 : 1;
  ell(ctx, 100, ey, 3.4, 3.6 * open); ctx.fillStyle = '#0A0A0E'; ctx.fill();
  ctx.strokeStyle = '#2E2E34'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(94, ey - 7 + (E === 'focus' || E === 'shout' ? 2 : 0)); ctx.lineTo(108, ey - 6 - (E === 'focus' || E === 'shout' ? 1 : 0)); ctx.stroke();
  // the lanyard round the neck and the pass on the breast
  ctx.strokeStyle = L.lanyard || '#C8283C'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(58, 96); ctx.quadraticCurveTo(70, 126, 76, 132); ctx.moveTo(90, 98); ctx.quadraticCurveTo(84, 120, 80, 132); ctx.stroke();
  part(ctx, [[64, 130, 1], [92, 130, 1], [92, 158, 1], [64, 158, 1]], TRIPLE('#FFFFFF', '#F4F4F4', '#C8CCD4'), { rimW: 1.4 });
  ctx.fillStyle = L.passStripe || '#2F62B8'; ctx.fillRect(64, 130, 28, 6);
  ctx.fillStyle = rgba('#5A6070', 0.6); ctx.fillRect(68, 142, 18, 2); ctx.fillRect(68, 148, 12, 2);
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
  const styled = { chef: -96, captain: -67, fez: -78, beret: -74, flat: -63, panama: -73, helmet: -79, bike: -79, aero: -79, climb: -79, hood: -76 }[F.hatStyle];
  if (styled != null) top = Math.min(F.hair === 'wild' ? -82 : -58, styled);
  else if (F.hair === 'wild') top = Math.min(top, -82);
  else if (F.hair === 'top' && !hatOn) top = Math.min(top, -90);
  if (F.special === 'fate') top = -80;
  return top;
}

/** Register a speech bust for a look, built from the same identity as its field sheet. */
export function registerBust(key, opts = {}) {
  registerPortrait(key, {
    size: [160, 160],
    expressions: Object.keys(EXPR),
    draw(ctx, a) {
      const F = identity(opts.base || key, a.look || knownLook(key));
      drawBust(ctx, F, { s: opts.s || 1, expr: a.expression && a.expression !== 'neutral' ? a.expression : null });
    },
  });
}
// ── registered busts: the human cast, the Layover pair and the goose ──
for (const k of CAST) if (k !== 'youssef_boot') registerBust(k);
registerBust('youssef_boot', { base: 'youssef' });
registerPortrait('dee_lay', {
  size: [160, 160], expressions: Object.keys(EXPR),
  draw(ctx, a) {
    for (const [key, x, s] of [['dee', -8, 1], ['lay', 72, -1]]) {
      ctx.save(); ctx.translate(x, 64);
      drawBust(ctx, identity(key, knownLook(key)), { size: 96, s, expr: a.expression });
      ctx.restore();
    }
  },
});
registerPortrait('goose', { size: [160, 160], expressions: Object.keys(EXPR), draw(ctx, a) { ctx.lineJoin = 'round'; ctx.lineCap = 'round'; gooseBust(ctx, { ...a, look: a.look || knownLook('goose') }); } });
