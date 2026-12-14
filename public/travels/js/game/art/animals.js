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
void taper;

// ── FIELD ANIMALS AND STORY ACTORS (D1 production) ─────────────────────────
// Every non-human LOOKS kind on the rig's construction: smooth antialiased
// forms lit from the upper left, rims of local colour towards ink, no outline,
// no dark oval (the renderer owns contact and cast). Side views are drawn in
// coordinates (X = 32 + s·x), never mirrored, so the light never flips.
// Cells are 64×80 A with the pivot at (32, 80) unless noted; the bodies keep §6's
// sizes (goose 46×39, raccoon 48×32, seal 54×30, cat 34×31).
const sideOf = (dir) => (dir === 'right' ? -1 : 1); // the side views are authored head-first towards −x
const isSide = (dir) => dir === 'left' || dir === 'right';
const T = (c, k = 0.34) => TRIPLE(mix(c, '#FFF2DE', k), c, mix(c, '#2E2062', 0.36));
function ellP(ctx, x, y, rx, ry, rot = 0) { ctx.beginPath(); ctx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot, 0, Math.PI * 2); }
function eyeDot(ctx, x, y, r = 1.3, c = '#1A1410') { ellP(ctx, x, y, r, r * 1.15); ctx.fillStyle = c; ctx.fill(); ellP(ctx, x + r * 0.25, y + r * 0.45, r * 0.45, r * 0.3); ctx.fillStyle = 'rgba(150,110,80,0.55)'; ctx.fill(); }
const legsOf = (frame) => (frame === 1 ? 1 : frame === 2 ? -1 : 0);

// ── the airport goose, CARRY-ON (§6) ──
// 46×39: brown pear body, pale breast, white chinstrap, black hooked neck,
// dark bill, an airport lanyard with its pass, two offset feet.
const G_BACK = TRIPLE('#B8A48A', '#8A7A68', '#584A3E'), G_BREAST = TRIPLE('#FFF8EA', '#E8E0D0', '#B8AE9C'), G_NECK = TRIPLE('#4A4A52', '#1C1C22', '#0A0A0E');
function gooseFeet(ctx, x0, x1, y0, y1) {
  for (const [x, y] of [[x0, y0], [x1, y1]]) {
    ctx.strokeStyle = '#3A3430'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(x, y - 7); ctx.lineTo(x, y - 1.2); ctx.stroke();
    smooth(ctx, [[x - 4, y, 1], [x + 4, y, 1], [x + 2, y - 2], [x - 2, y - 2]]); ctx.fillStyle = '#2E2A28'; ctx.fill();
  }
}
function lanyard(ctx, L, pts, card) {
  ctx.strokeStyle = L.lanyard || '#C8283C'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); ctx.quadraticCurveTo(pts[1][0], pts[1][1], pts[2][0], pts[2][1]); ctx.stroke();
  const [x, y] = card;
  part(ctx, [[x - 3.4, y - 2, 1], [x + 3.4, y - 2, 1], [x + 3.4, y + 5, 1], [x - 3.4, y + 5, 1]], TRIPLE('#FFFFFF', L.pass || '#F4F4F4', '#C8CCD4'), { rimW: 0.8 });
  ctx.fillStyle = L.passStripe || '#2F62B8'; ctx.fillRect(x - 3.4, y - 2, 6.8, 1.6);
}
const FIELD_GOOSE = registerAnimal('goose', {
  cell: [64, 80], pivot: [32, 80], frames: 3, pad: 8,
  shadow: { contact: [16, 4], cast: true },
  draw(ctx, a) {
    const L = a.look || {}, st = legsOf(a.frame);
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    if (isSide(a.dir)) {
      const s = sideOf(a.dir), X = (x) => 32 + s * x;
      gooseFeet(ctx, X(-4 + st * 3), X(5 - st * 3), 80, 79.4);
      // tail, body (pear, heavier at the back), breast
      part(ctx, [[X(16), 60], [X(23), 57], [X(22), 62], [X(15), 66]], G_NECK, { rimW: 1.2 });
      part(ctx, [[X(-14), 64], [X(-12), 56], [X(-2), 51], [X(12), 52], [X(19), 58], [X(18), 67], [X(8), 73], [X(-6), 73]], G_BACK, { rimW: 1.8 });
      smooth(ctx, [[X(-14), 64], [X(-12), 58], [X(-6), 60], [X(0), 68], [X(6), 73], [X(-6), 73]]); ctx.fillStyle = roundFill(ctx, 18, 56, 20, 18, G_BREAST); ctx.fill();
      // wing coverts: three scalloped rows
      ctx.strokeStyle = rgba('#4A3C32', 0.55); ctx.lineWidth = 1;
      ctx.beginPath(); for (const [x, y] of [[0, 58], [6, 59], [11, 61], [3, 63], [9, 65]]) { ctx.moveTo(X(x - 2.4), y); ctx.quadraticCurveTo(X(x), y + 2, X(x + 2.4), y); } ctx.stroke();
      ctx.fillStyle = rgba('#FFF8EA', 0.9); smooth(ctx, [[X(12), 70], [X(18), 66], [X(17), 69]]); ctx.fill(); // white undertail
      // the black hooked neck rising from the breast, head forward
      smooth(ctx, [[X(-12), 58], [X(-15), 48], [X(-13), 38], [X(-15), 33], [X(-9), 33], [X(-8), 40], [X(-7), 48], [X(-5), 56]]);
      ctx.fillStyle = linFill(ctx, Math.min(X(-15), X(-5)), 33, Math.max(X(-15), X(-5)), 40, G_NECK, 0.2, 0.7); ctx.fill();
      part(ctx, [[X(-18), 31], [X(-16), 27], [X(-10), 26.4], [X(-7.6), 30], [X(-9), 34], [X(-15), 34.6]], G_NECK, { rimW: 1.2 });
      smooth(ctx, [[X(-17.4), 29.6], [X(-24), 31.4], [X(-23), 33], [X(-17), 33]]); ctx.fillStyle = '#2E2E34'; ctx.fill(); // bill
      smooth(ctx, [[X(-15.6), 31], [X(-10), 30], [X(-9), 33.6], [X(-14), 34.6]]); ctx.fillStyle = '#F6F2EA'; ctx.fill(); // chinstrap
      eyeDot(ctx, X(-13.4), 29.2, 1.1, '#0A0A0E');
      if (!a.wild) lanyard(ctx, L, [[X(-13), 40], [X(-6), 47], [X(-9), 47.4]], [X(-10.4), 49]);
      return;
    }
    const back = a.dir === 'up';
    gooseFeet(ctx, 26 + st * 1.5, 38 - st * 1.5, 80 - (st > 0 ? 0.6 : 0), 80 - (st < 0 ? 0.6 : 0));
    part(ctx, [[19, 64], [21, 54], [32, 50], [43, 54], [45, 64], [40, 73], [32, 75], [24, 73]], back ? G_BACK : G_BREAST, { rimW: 1.8 });
    if (!back) { ctx.fillStyle = roundFill(ctx, 18, 52, 10, 20, G_BACK); smooth(ctx, [[19, 64], [21, 55], [25, 54], [24, 70]]); ctx.fill(); smooth(ctx, [[45, 64], [43, 55], [39, 54], [40, 70]]); ctx.fill(); }
    else { ctx.strokeStyle = rgba('#4A3C32', 0.55); ctx.lineWidth = 1; ctx.beginPath(); for (const y of [58, 62, 66]) { ctx.moveTo(24, y); ctx.quadraticCurveTo(32, y + 3, 40, y); } ctx.stroke(); }
    smooth(ctx, [[29, 54], [28.4, 40], [27.6, 33], [36.4, 33], [35.6, 40], [35, 54]]); ctx.fillStyle = linFill(ctx, 27, 33, 37, 40, G_NECK, 0.2, 0.7); ctx.fill();
    part(ctx, [[26.6, 30], [28, 25.6], [32, 24.4], [36, 25.6], [37.4, 30], [36, 34], [28, 34]], G_NECK, { rimW: 1.2 });
    if (!back) {
      smooth(ctx, [[27.4, 30.6], [32, 32.4], [36.6, 30.6], [35.6, 34.4], [28.4, 34.4]]); ctx.fillStyle = '#F6F2EA'; ctx.fill();
      smooth(ctx, [[30.2, 29], [33.8, 29], [33.2, 35], [30.8, 35]]); ctx.fillStyle = '#2E2E34'; ctx.fill();
      eyeDot(ctx, 28.8, 28.2, 1, '#0A0A0E'); eyeDot(ctx, 35.2, 28.2, 1, '#0A0A0E');
      lanyard(ctx, L, [[28.6, 40], [32, 46], [35.4, 40]], [32, 47]);
    } else { ctx.strokeStyle = L.lanyard || '#C8283C'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(28.6, 40); ctx.quadraticCurveTo(32, 42, 35.4, 40); ctx.stroke(); }
  },
});

// ── the Pacific raccoon (§6): 48×32, low shoulders, cream brows over a joined dark mask, three broad tail rings ──
const R_FUR = TRIPLE('#B8B8C2', '#8A8A96', '#54545E'), R_DARK = TRIPLE('#5A5A64', '#34343C', '#1C1C22'), R_CREAM = TRIPLE('#FAF8F2', '#E8E8EC', '#B8B8C2');
function raccoonTail(ctx, pts, w) {
  // a bushy tapering tail with three broad dark rings
  const n = pts.length;
  for (let i = 0; i < n - 1; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[i + 1];
    ctx.strokeStyle = i % 2 ? R_DARK.mid : R_FUR.mid; ctx.lineWidth = w * (1 - i / (n + 1)); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
  }
}
const FIELD_RACCOON = registerAnimal('raccoon', {
  cell: [64, 80], pivot: [32, 80], frames: 3, pad: 8, shadow: { contact: [18, 4], cast: true },
  draw(ctx, a) {
    const st = legsOf(a.frame);
    if (isSide(a.dir)) {
      const s = sideOf(a.dir), X = (x) => 32 + s * x;
      raccoonTail(ctx, [[X(18), 66], [X(24), 62], [X(28), 58], [X(30), 54], [X(30.6), 50], [X(30), 47]], 7.6);
      for (const [x, d, far] of [[-12, st, 1], [12, -st, 1], [-9, -st, 0], [15, st, 0]]) part(ctx, [[X(x - 2.4 + d * 1.4), 66], [X(x + 2.4 + d * 1.4), 66], [X(x + 2.4 + d * 2.4), 79.6, 1], [X(x - 2.6 + d * 2.4), 79.6, 1]], far ? R_DARK : TRIPLE('#4A4A54', '#2A2A32', '#141418'), { rimW: 1 });
      part(ctx, [[X(-16), 68], [X(-14), 60], [X(-4), 56.4], [X(10), 56], [X(20), 60], [X(21), 68], [X(10), 72], [X(-8), 72]], R_FUR, { rimW: 1.8 });
      // the head, low and forward: ears, cream brow, the joined mask, a pale muzzle
      part(ctx, [[X(-26), 64], [X(-24), 57], [X(-17), 53.4], [X(-10), 55], [X(-8), 62], [X(-13), 67], [X(-21), 67.4]], R_FUR, { rimW: 1.4 });
      for (const x of [-20, -13]) part(ctx, [[X(x - 2.4), 55.6], [X(x), 50.4], [X(x + 2.6), 55.4]], R_DARK, { rimW: 1 });
      smooth(ctx, [[X(-25), 58], [X(-16), 56.4], [X(-11), 58.4], [X(-16), 59.2]]); ctx.fillStyle = R_CREAM.mid; ctx.fill();
      smooth(ctx, [[X(-26), 60.6], [X(-18), 58.8], [X(-11), 60.4], [X(-15), 63], [X(-22), 63.4]]); ctx.fillStyle = '#1C1C24'; ctx.fill();
      smooth(ctx, [[X(-30.4), 63.6], [X(-25.6), 61.4], [X(-21), 63.4], [X(-23), 66.4], [X(-28), 66]]); ctx.fillStyle = R_CREAM.mid; ctx.fill();
      ellP(ctx, X(-30.2), 63.4, 1.4, 1.1); ctx.fillStyle = '#1A1410'; ctx.fill();
      eyeDot(ctx, X(-19), 60.6, 1, '#060608');
      ctx.fillStyle = rgba('#F4F4F8', 0.8); ellP(ctx, X(-18.6), 60.2, 0.35, 0.35); // a catch of sky on the wet eye, not a glint ring
      return;
    }
    const back = a.dir === 'up';
    if (!back) raccoonTail(ctx, [[41, 66], [46, 62], [48, 57], [48.6, 52], [47.6, 48]], 7);
    for (const [x, d] of [[24, st], [40, -st]]) part(ctx, [[x - 3, 66], [x + 3, 66], [x + 3, 79.6 - (d > 0 ? 0.8 : 0), 1], [x - 3, 79.6 - (d > 0 ? 0.8 : 0), 1]], R_DARK, { rimW: 1 });
    part(ctx, [[18, 70], [19, 59], [32, 55], [45, 59], [46, 70], [32, 74]], R_FUR, { rimW: 1.8 });
    if (back) { raccoonTail(ctx, [[32, 72], [32.6, 76], [33.6, 79], [34, 80]], 8); return; }
    part(ctx, [[22, 56], [23, 47], [32, 43.6], [41, 47], [42, 56], [37, 62], [27, 62]], R_FUR, { rimW: 1.4 });
    for (const x of [24, 40]) part(ctx, [[x - 3, 47], [x + (x < 32 ? -1 : 1), 41.6], [x + 3, 46.6]], R_DARK, { rimW: 1 });
    smooth(ctx, [[23.4, 49.6], [32, 47.4], [40.6, 49.6], [32, 50.6]]); ctx.fillStyle = R_CREAM.mid; ctx.fill();
    smooth(ctx, [[22.6, 52.4], [32, 50.4], [41.4, 52.4], [37, 55.4], [32, 54], [27, 55.4]]); ctx.fillStyle = '#1C1C24'; ctx.fill();
    smooth(ctx, [[27.6, 57], [32, 54.6], [36.4, 57], [34.6, 61], [29.4, 61]]); ctx.fillStyle = R_CREAM.mid; ctx.fill();
    ellP(ctx, 32, 57.2, 1.6, 1.1); ctx.fillStyle = '#1A1410'; ctx.fill();
    eyeDot(ctx, 27.6, 52.6, 1, '#060608'); eyeDot(ctx, 36.4, 52.6, 1, '#060608');
  },
});

// ── the harbour seal (§6): 54×30, a taper to flipped hind flippers, whisker dots ──
const S_COAT = TRIPLE('#B6BCC2', '#8E949A', '#5A6066'), S_BELLY = TRIPLE('#E2E6EA', '#C4C8CC', '#9A9EA4');
function sealSpots(ctx, pts) { ctx.fillStyle = rgba('#4E545A', 0.6); for (const [x, y, r] of pts) { ellP(ctx, x, y, r, r * 0.7); ctx.fill(); } }
const FIELD_SEAL = registerAnimal('seal', {
  cell: [64, 80], pivot: [32, 80], frames: 3, pad: 8, shadow: { contact: [22, 4], cast: true },
  draw(ctx, a) {
    const lift = a.frame === 1 ? -1.6 : 0, wave = a.frame === 2;
    if (isSide(a.dir)) {
      const s = sideOf(a.dir), X = (x) => 32 + s * x;
      // the hind flippers, flipped up at the tail end
      part(ctx, [[X(20), 74], [X(28), 70], [X(31), 72], [X(26), 76.6]], S_COAT, { rimW: 1.2 });
      part(ctx, [[X(20), 76], [X(29), 76.6], [X(30.6), 79], [X(22), 79]], S_COAT, { rimW: 1.2 });
      part(ctx, [[X(-18), 78], [X(-20), 70 + lift], [X(-12), 64 + lift], [X(4), 64], [X(18), 69], [X(23), 75], [X(14), 79.6], [X(-12), 79.6]], S_COAT, { rimW: 1.8 });
      smooth(ctx, [[X(-16), 78.4], [X(-6), 74], [X(10), 75], [X(18), 78], [X(8), 79.6], [X(-12), 79.6]]); ctx.fillStyle = roundFill(ctx, 16, 72, 34, 8, S_BELLY); ctx.fill();
      sealSpots(ctx, [[X(-4), 68, 1], [X(4), 70, 1.3], [X(10), 68, 0.9], [X(-10), 70, 0.8], [X(14), 72, 1]]);
      // fore flipper
      part(ctx, [[X(-10), 74], [X(-6), 73], [X(wave ? -2 : -4), wave ? 70 : 79], [X(wave ? -5 : -8), wave ? 71 : 79]], TRIPLE('#7E848A', '#5E646A', '#3A4046'), { rimW: 1 });
      // head: round, big dark eyes, whiskers
      part(ctx, [[X(-27), 68 + lift], [X(-25), 61 + lift], [X(-18), 58 + lift], [X(-12), 61 + lift], [X(-12), 69 + lift], [X(-19), 72 + lift], [X(-25), 71 + lift]], S_COAT, { rimW: 1.4 });
      smooth(ctx, [[X(-29.4), 68 + lift], [X(-26), 65 + lift], [X(-22), 66 + lift], [X(-23), 70.6 + lift], [X(-28), 70.6 + lift]]); ctx.fillStyle = S_BELLY.mid; ctx.fill();
      eyeDot(ctx, X(-21.4), 64 + lift, 1.9, '#08080C');
      ellP(ctx, X(-29.2), 67 + lift, 1.2, 0.9); ctx.fillStyle = '#2A2A30'; ctx.fill();
      ctx.fillStyle = rgba('#3A3A40', 0.7); for (const [dx, dy] of [[-27, 69], [-25.4, 69.6], [-26.2, 68.2]]) { ellP(ctx, X(dx), dy + lift, 0.45, 0.45); ctx.fill(); }
      return;
    }
    const back = a.dir === 'up';
    part(ctx, [[14, 76], [17, 66], [32, 62 + (back ? 0 : 2)], [47, 66], [50, 76], [40, 79.6], [24, 79.6]], S_COAT, { rimW: 1.8 });
    for (const sx of [-1, 1]) part(ctx, [[32 + sx * 14, 72], [32 + sx * (wave ? 22 : 20), wave ? 68 : 75], [32 + sx * (wave ? 21 : 18), wave ? 71 : 78], [32 + sx * 13, 76]], TRIPLE('#7E848A', '#5E646A', '#3A4046'), { rimW: 1 });
    if (back) { part(ctx, [[26, 80], [32, 76], [38, 80]], S_COAT, { rimW: 1 }); sealSpots(ctx, [[26, 68, 1], [36, 70, 1.2], [30, 74, 0.9], [40, 66, 0.8]]); part(ctx, [[25, 64], [26, 55 + lift], [32, 52 + lift], [38, 55 + lift], [39, 64]], S_COAT, { rimW: 1.4 }); return; }
    smooth(ctx, [[22, 78], [32, 70], [42, 78], [32, 79.6]]); ctx.fillStyle = roundFill(ctx, 22, 70, 20, 10, S_BELLY); ctx.fill();
    sealSpots(ctx, [[20, 70, 1], [44, 71, 1.1], [24, 75, 0.8]]);
    part(ctx, [[23, 63 + lift], [23.6, 55 + lift], [32, 51 + lift], [40.4, 55 + lift], [41, 63 + lift], [36, 68 + lift], [28, 68 + lift]], S_COAT, { rimW: 1.4 });
    smooth(ctx, [[27, 63 + lift], [32, 60.6 + lift], [37, 63 + lift], [35, 67 + lift], [29, 67 + lift]]); ctx.fillStyle = S_BELLY.mid; ctx.fill();
    eyeDot(ctx, 27.6, 58 + lift, 2, '#08080C'); eyeDot(ctx, 36.4, 58 + lift, 2, '#08080C');
    ellP(ctx, 32, 62.4 + lift, 1.6, 1); ctx.fillStyle = '#2A2A30'; ctx.fill();
    ctx.fillStyle = rgba('#3A3A40', 0.7); for (const [dx, dy] of [[-3, 64.4], [-4.4, 65.2], [3, 64.4], [4.4, 65.2]]) { ellP(ctx, 32 + dx, dy + lift, 0.45, 0.45); ctx.fill(); }
  },
});

// ── the medina cat (§6): 34×31 ginger tabby; ear gap and tail hook telegraph direction ──
const C_FUR = TRIPLE('#F2B072', '#D8894A', '#A05A2A'), C_STRIPE = '#A8602A', C_CHEST = TRIPLE('#FFFAF0', '#F4E8D8', '#C8B8A8');
const FIELD_CAT = registerAnimal('cat', {
  cell: [64, 80], pivot: [32, 80], frames: 3, pad: 8, shadow: { contact: [13, 3.6], cast: true },
  draw(ctx, a) {
    const st = legsOf(a.frame);
    if (isSide(a.dir)) {
      const s = sideOf(a.dir), X = (x) => 32 + s * x;
      // tail up with a hook at the tip (towards the back)
      ctx.strokeStyle = C_FUR.mid; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(X(13), 66); ctx.quadraticCurveTo(X(19), 58, X(17), 50); ctx.quadraticCurveTo(X(16), 47, X(19.6), 46.4); ctx.stroke();
      ctx.strokeStyle = C_STRIPE; ctx.lineWidth = 3.4; ctx.setLineDash([1.4, 2.6]); ctx.beginPath(); ctx.moveTo(X(13), 66); ctx.quadraticCurveTo(X(19), 58, X(17), 50); ctx.stroke(); ctx.setLineDash([]);
      for (const [x, d, far] of [[-9, st, 1], [9, -st, 1], [-6, -st, 0], [12, st, 0]]) part(ctx, [[X(x - 1.8 + d), 68], [X(x + 1.8 + d), 68], [X(x + 1.8 + d * 2), 79.6, 1], [X(x - 1.8 + d * 2), 79.6, 1]], far ? TRIPLE('#C8783A', '#A8602A', '#6A3A1A') : C_FUR, { rimW: 1 });
      part(ctx, [[X(-12), 70], [X(-11), 64], [X(0), 61.4], [X(12), 62], [X(15), 67], [X(12), 72], [X(-8), 72.6]], C_FUR, { rimW: 1.6 });
      ctx.strokeStyle = C_STRIPE; ctx.lineWidth = 1.4; ctx.beginPath(); for (const x of [-4, 1, 6, 10]) { ctx.moveTo(X(x), 62); ctx.quadraticCurveTo(X(x + 1), 65, X(x), 68); } ctx.stroke();
      smooth(ctx, [[X(-12), 70], [X(-6), 68], [X(4), 71], [X(-6), 72.6]]); ctx.fillStyle = C_CHEST.mid; ctx.fill();
      // the head, ears apart (the gap shows which way it looks)
      part(ctx, [[X(-19.6), 61], [X(-18), 55], [X(-11), 52.6], [X(-6), 55.6], [X(-6.6), 61.6], [X(-12), 64.6], [X(-17.6), 64]], C_FUR, { rimW: 1.3 });
      for (const x of [-16.4, -9.6]) part(ctx, [[X(x - 2.4), 55], [X(x + 0.4), 49], [X(x + 2.6), 54.4]], C_FUR, { rimW: 1 });
      ctx.fillStyle = '#E88A8A'; ellP(ctx, X(-19.4), 60.2, 0.9, 0.7); ctx.fill();
      smooth(ctx, [[X(-19.4), 61], [X(-15), 60], [X(-13), 63.6], [X(-17.6), 64]]); ctx.fillStyle = C_CHEST.mid; ctx.fill();
      ellP(ctx, X(-15.4), 57.6, 1.1, 1.4); ctx.fillStyle = '#3A8A3A'; ctx.fill(); ellP(ctx, X(-15.6), 57.6, 0.4, 1.1); ctx.fillStyle = '#10140E'; ctx.fill();
      return;
    }
    const back = a.dir === 'up';
    // tail: hooked over to one side (front) or straight up (back)
    ctx.strokeStyle = C_FUR.mid; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
    ctx.beginPath(); if (back) { ctx.moveTo(32, 68); ctx.quadraticCurveTo(31, 58, 33.6, 50.4); } else { ctx.moveTo(40, 70); ctx.quadraticCurveTo(46, 62, 44, 56); ctx.quadraticCurveTo(43, 53.4, 46, 52.6); } ctx.stroke();
    for (const [x, d] of [[26, st], [38, -st]]) part(ctx, [[x - 2.2, 68], [x + 2.2, 68], [x + 2.2, 79.6 - (d > 0 ? 0.8 : 0), 1], [x - 2.2, 79.6 - (d > 0 ? 0.8 : 0), 1]], C_FUR, { rimW: 1 });
    part(ctx, [[22, 72], [23, 63], [32, 60], [41, 63], [42, 72], [32, 74]], C_FUR, { rimW: 1.6 });
    ctx.strokeStyle = C_STRIPE; ctx.lineWidth = 1.3; ctx.beginPath(); for (const y of [64, 67.4, 70.6]) { ctx.moveTo(24, y); ctx.lineTo(27, y + 0.6); ctx.moveTo(40, y); ctx.lineTo(37, y + 0.6); } ctx.stroke();
    if (!back) { smooth(ctx, [[28, 63], [32, 61.6], [36, 63], [35, 72], [29, 72]]); ctx.fillStyle = roundFill(ctx, 28, 61, 8, 11, C_CHEST); ctx.fill(); }
    part(ctx, [[25, 58], [25.6, 51.6], [32, 49], [38.4, 51.6], [39, 58], [35.4, 62], [28.6, 62]], C_FUR, { rimW: 1.3 });
    for (const x of [27, 37]) part(ctx, [[x - 2.6, 52], [x + (x < 32 ? -1 : 1), 45.6], [x + 2.6, 51.6]], C_FUR, { rimW: 1 });
    if (back) return;
    ctx.strokeStyle = C_STRIPE; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(30.6, 49.6); ctx.lineTo(30.8, 52.4); ctx.moveTo(33.4, 49.6); ctx.lineTo(33.2, 52.4); ctx.stroke();
    for (const x of [28.6, 35.4]) { ellP(ctx, x, 55, 1.2, 1.5); ctx.fillStyle = '#3A8A3A'; ctx.fill(); ellP(ctx, x, 55, 0.45, 1.2); ctx.fillStyle = '#10140E'; ctx.fill(); }
    smooth(ctx, [[30.4, 58.6, 1], [33.6, 58.6, 1], [32, 60]]); ctx.fillStyle = '#E88A8A'; ctx.fill();
  },
});

// ── story objects standing in for people (one pose; they never walk) ──
/** The last cyan magnet on the stone at the Hassan Tower: a souvenir magnet seen edge-on, a 5 A matte rim. */
const FIELD_MAGNET = registerAnimal('magnet', {
  cell: [64, 80], pivot: [32, 80], frames: 3, pad: 8, shadow: { contact: [14, 3.4], cast: false },
  draw(ctx, a) {
    const L = a.look || {}, b = a.frame === 1 ? -1.4 : 0;
    const body = T(L.skin || '#4CD2E4', 0.3), face = T(L.hair || '#9CF0FA', 0.2), rimC = L.belt || '#F8F2E4';
    // a rounded slab leaning back on the stone: the matte rim, the enamel face, a small tower motif
    part(ctx, [[18, 78 + b], [16, 62 + b], [20, 56 + b], [44, 56 + b], [48, 62 + b], [46, 78 + b], [32, 79.4 + b]], TRIPLE('#FFFFFF', rimC, '#C8BFAA'), { rimW: 1.4 });
    part(ctx, [[21, 75.6 + b], [19.6, 63 + b], [22.6, 59 + b], [41.4, 59 + b], [44.4, 63 + b], [43, 75.6 + b], [32, 76.6 + b]], body, { rimW: 1.2 });
    smooth(ctx, [[28.6, 73 + b, 1], [35.4, 73 + b, 1], [35, 63.4 + b, 1], [33.6, 62 + b, 1], [30.4, 62 + b, 1], [29, 63.4 + b, 1]]); ctx.fillStyle = face.mid; ctx.fill();
    ctx.fillStyle = mix(body.mid, '#0E3A44', 0.4); for (const y of [65, 68.4]) ctx.fillRect(30.6, y + b, 2.8, 1.4);
  },
});
/** A lone traffic cone (story blocker): square base, two reflective bands. */
registerAnimal('cone', {
  cell: [64, 80], pivot: [32, 80], frames: 1, pad: 8, shadow: { contact: [16, 4], cast: true },
  draw(ctx, a) {
    const L = a.look || {}, o = T(L.vest || '#F07828', 0.32), band = L.shirt || '#F4F4F4';
    part(ctx, [[14, 79.6, 1], [50, 79.6, 1], [50, 75, 1], [14, 75, 1]], T(L.pants || '#C8501A', 0.2), { rimW: 1.2 });
    smooth(ctx, [[19, 75.6, 1], [29.6, 46, 1], [34.4, 46, 1], [45, 75.6, 1]]); ctx.fillStyle = roundFill(ctx, 19, 46, 26, 30, o); ctx.fill(); rim(ctx, 18, 45, 28, 32, o.rim, 1.6, 0.2);
    ctx.save(); smooth(ctx, [[19, 75.6, 1], [29.6, 46, 1], [34.4, 46, 1], [45, 75.6, 1]]); ctx.clip();
    ctx.fillStyle = band; ctx.fillRect(10, 56, 44, 4.6); ctx.fillRect(10, 66, 44, 3.6);
    ctx.fillStyle = rgba('#8A96A4', 0.45); ctx.fillRect(38, 56, 16, 4.6); ctx.fillRect(39, 66, 16, 3.6);
    ctx.restore();
    ellP(ctx, 32, 46, 2.4, 0.9); ctx.fillStyle = o.lit; ctx.fill();
  },
});
/** Amsterdam's souvenir spinner rack: a chrome pole, arms of empty hooks, one SOLD tag. */
registerAnimal('rack', {
  cell: [64, 80], pivot: [32, 80], frames: 1, pad: 8, shadow: { contact: [14, 3.6], cast: true },
  draw(ctx, a) {
    const L = a.look || {}, chrome = TRIPLE('#F0FAF5', L.vest || '#C8CCD4', '#5A6070');
    part(ctx, [[20, 79.6], [22, 76], [42, 76], [44, 79.6]], chrome, { rimW: 1.2 });
    smooth(ctx, [[30.6, 77, 1], [33.4, 77, 1], [33.4, 14, 1], [30.6, 14, 1]]); ctx.fillStyle = linFill(ctx, 30.6, 0, 33.4, 0, chrome, 0.3, 0.6); ctx.fill();
    blob(ctx, 32, 13.4, 2.6, 2, chrome, { rimW: 0.8 });
    for (const [y, w] of [[24, 18], [40, 20], [56, 18]]) {
      ctx.strokeStyle = chrome.shade; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(32 - w, y); ctx.lineTo(32 + w, y); ctx.stroke();
      ctx.strokeStyle = chrome.mid; ctx.lineWidth = 1.1; ctx.beginPath();
      for (let x = 32 - w + 2; x <= 32 + w - 2; x += 6) { ctx.moveTo(x, y); ctx.lineTo(x, y + 4); ctx.quadraticCurveTo(x, y + 5.6, x + 1.4, y + 5); }
      ctx.stroke();
    }
    part(ctx, [[42.6, 57.6, 1], [49, 57.6, 1], [49, 64, 1], [42.6, 64, 1]], T(L.belt || '#E83C3C', 0.2), { rimW: 0.8 });
    ctx.fillStyle = '#FFFFFF'; ctx.fillRect(43.6, 60.2, 4.4, 1.2);
  },
});
/** A velvet rope between two brass posts (and, for 'velvet', a cyan magnet behind it). */
const FIELD_VELVET = registerAnimal('velvet', {
  cell: [64, 80], pivot: [32, 80], frames: 1, pad: 8, shadow: { contact: [24, 4], cast: true },
  draw(ctx, a) {
    const L = a.look || {}, brass = TRIPLE('#F6DC8E', L.vest || '#E8B84A', '#9A6A22'), rope = T(L.shirt || '#C8283C', 0.25);
    if (L.magnet !== false) { // the magnet on its stand behind the rope
      part(ctx, [[22, 50, 1], [42, 50, 1], [42, 37, 1], [22, 37, 1]], TRIPLE('#FFFFFF', '#F8F2E4', '#C8BFAA'), { rimW: 1.2 });
      part(ctx, [[24.4, 47.6, 1], [39.6, 47.6, 1], [39.6, 39.4, 1], [24.4, 39.4, 1]], T('#4CD2E4', 0.3), { rimW: 0.8 });
      ctx.strokeStyle = '#9A8A70'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(32, 50); ctx.lineTo(32, 62); ctx.stroke();
    }
    for (const x of [8, 56]) {
      part(ctx, [[x - 6, 79.6], [x - 5, 76.4], [x + 5, 76.4], [x + 6, 79.6]], brass, { rimW: 1 });
      smooth(ctx, [[x - 1.6, 77, 1], [x + 1.6, 77, 1], [x + 1.6, 52, 1], [x - 1.6, 52, 1]]); ctx.fillStyle = linFill(ctx, x - 1.6, 0, x + 1.6, 0, brass, 0.3, 0.6); ctx.fill();
      blob(ctx, x, 50, 3, 3, brass, { rimW: 0.8 });
    }
    ctx.lineCap = 'round';
    ctx.strokeStyle = rope.shade; ctx.lineWidth = 4.4; ctx.beginPath(); ctx.moveTo(9, 54.6); ctx.quadraticCurveTo(32, 70, 55, 54.6); ctx.stroke();
    ctx.strokeStyle = rope.mid; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(9, 54); ctx.quadraticCurveTo(32, 69, 55, 54); ctx.stroke();
    ctx.strokeStyle = rgba(rope.lit, 0.6); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(12, 54.4); ctx.quadraticCurveTo(32, 67, 52, 54.4); ctx.stroke();
  },
});
/** A blue door of Frigiliana in its whitewashed frame; painted: the same door flat on the stone. */
const FIELD_DOOR = registerAnimal('door', {
  cell: [64, 80], pivot: [32, 80], frames: 1, pad: 8, shadow: null,
  draw(ctx, a) {
    const L = a.look || {}, wall = TRIPLE('#FFFFFF', L.shirt || '#F4F0E6', '#C8C0B0'), paint = T(L.vest || '#2A8AC8', 0.3), knock = L.belt || '#C8CCD4';
    part(ctx, [[6, 80, 1], [6, 14], [14, 2.6], [50, 2.6], [58, 14], [58, 80, 1]], wall, { rimW: 1.4, lin: true });
    const door = [[14, 76, 1], [14, 22], [20, 11.4], [32, 8.4], [44, 11.4], [50, 22], [50, 76, 1]];
    // the reveal: a cool recess round the door
    smooth(ctx, door.map(([x, y, k]) => [x + (x < 32 ? -2.4 : x > 32 ? 2.4 : 0), y - 2.4, k])); ctx.fillStyle = mix(wall.mid, '#5A6C8A', 0.3); ctx.fill();
    if (L.painted) { // flat paint on stone: no depth, the edge soft, the knocker drawn on
      smooth(ctx, door); ctx.fillStyle = rgba(paint.mid, 0.82); ctx.fill();
      ctx.strokeStyle = rgba(paint.shade, 0.5); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(32, 12); ctx.lineTo(32, 74); ctx.stroke();
      ellP(ctx, 42, 46, 2, 2); ctx.fillStyle = rgba(knock, 0.8); ctx.fill();
      return;
    }
    part(ctx, door, paint, { rimW: 1.4, lin: true });
    ctx.strokeStyle = rgba(paint.shade, 0.8); ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(32, 9.6); ctx.lineTo(32, 76); ctx.stroke();
    for (const [x0, x1] of [[17.6, 29.6], [34.4, 46.4]]) for (const [y0, y1] of [[22, 44], [50, 70]]) {
      smooth(ctx, [[x0, y1, 1], [x0, y0, 1], [x1, y0, 1], [x1, y1, 1]]); ctx.fillStyle = paint.shade; ctx.fill();
      smooth(ctx, [[x0 + 1.4, y1 - 1.4, 1], [x0 + 1.4, y0 + 1.4, 1], [x1 - 1.4, y0 + 1.4, 1], [x1 - 1.4, y1 - 1.4, 1]]); ctx.fillStyle = roundFill(ctx, x0, y0, x1 - x0, y1 - y0, paint); ctx.fill();
    }
    blob(ctx, 40, 47, 2.6, 2.6, TRIPLE(mix(knock, '#FFFFFF', 0.4), knock, mix(knock, INK, 0.4)), { rimW: 0.8 });
    ctx.strokeStyle = mix(knock, INK, 0.3); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(40, 49.6, 2.6, 0.2, Math.PI - 0.2); ctx.stroke();
    part(ctx, [[8, 80, 1], [10, 76, 1], [54, 76, 1], [56, 80, 1]], TRIPLE('#F4EEE2', '#D8CDB8', '#A89C88'), { rimW: 1 }); // the step
  },
});
/** The crew's teal road-trip hatchback: a roof box and a surfboard, wheels with the ground. */
const CAR_W = 96;
registerAnimal('car', {
  cell: [CAR_W, 80], pivot: [CAR_W / 2, 80], frames: 1, pad: 8, shadow: { contact: [36, 6], cast: true },
  draw(ctx, a) {
    const L = a.look || {}, body = T(L.vest || '#2AA8A0', 0.3), glass = TRIPLE('#D7FAFA', '#70B5C9', '#345776'), tyre = TRIPLE('#4A4A54', '#24242E', '#101016');
    const chrome = TRIPLE('#F0FAF5', L.belt || '#C8CCD4', '#5A6070'), board = TRIPLE('#FFFDF4', '#F4E8C8', '#C8B88E'), box = TRIPLE('#5A5E6A', '#3A3A48', '#22222C');
    const cx = CAR_W / 2;
    if (isSide(a.dir)) {
      const s = sideOf(a.dir), X = (x) => cx + s * x;
      for (const x of [-27, 27]) { blob(ctx, X(x), 71, 8.6, 8.6, tyre, { rimW: 1 }); blob(ctx, X(x), 71, 4.4, 4.4, chrome, { rimW: 0.8 }); }
      part(ctx, [[X(-44), 70], [X(-45), 60], [X(-40), 54.6], [X(-24), 52], [X(-18), 40], [X(16), 38.4], [X(30), 42], [X(40), 52], [X(44), 58], [X(43), 70], [X(36), 72, 1], [X(17), 72, 1], [X(17), 66], [X(-17), 66], [X(-17), 72, 1], [X(-37), 72, 1]], body, { rimW: 1.8 });
      // windows take the sky in their upper third
      for (const [x0, x1] of [[-21, -3], [0, 26]]) { smooth(ctx, [[X(x0), 51, 1], [X(x0 + 3), 41.6, 1], [X(x1 - (x1 > 20 ? 6 : 0)), 41, 1], [X(x1), 51, 1]]); ctx.fillStyle = linFill(ctx, 0, 41, 0, 51, glass, 0.3, 0.7); ctx.fill(); }
      ctx.strokeStyle = rgba(body.shade, 0.8); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(X(-1.6), 41); ctx.lineTo(X(-1.6), 66); ctx.moveTo(X(-24), 54); ctx.lineTo(X(40), 55); ctx.stroke();
      ctx.fillStyle = chrome.mid; ctx.fillRect(Math.min(X(6), X(11)), 57, 5, 1.4);
      ellP(ctx, X(-43), 59, 1.6, 2); ctx.fillStyle = '#FFF6C8'; ctx.fill();
      ellP(ctx, X(43), 59, 1.4, 2.2); ctx.fillStyle = '#C8283C'; ctx.fill();
      part(ctx, [[X(-14), 38.4, 1], [X(14), 38.4, 1], [X(13), 32, 1], [X(-13), 32, 1]], box, { rimW: 1 });
      part(ctx, [[X(-40), 31], [X(-34), 27.4], [X(30), 27], [X(42), 29.6], [X(38), 32], [X(-36), 32.6]], board, { rimW: 1 });
      ctx.fillStyle = '#F06848'; ctx.fillRect(Math.min(X(-20), X(16)), 28.6, 36, 1.4);
      ctx.strokeStyle = '#1A1A24'; ctx.lineWidth = 1; ctx.beginPath(); for (const x of [-9, 9]) { ctx.moveTo(X(x), 27); ctx.lineTo(X(x), 38.4); } ctx.stroke();
      return;
    }
    const front = a.dir === 'down';
    for (const x of [-22, 22]) part(ctx, [[cx + x - 5, 79.6, 1], [cx + x + 5, 79.6, 1], [cx + x + 5, 68, 1], [cx + x - 5, 68, 1]], tyre, { rimW: 1 });
    part(ctx, [[cx - 29, 72], [cx - 30, 58], [cx - 24, 50.6], [cx - 20, 38], [cx + 20, 38], [cx + 24, 50.6], [cx + 30, 58], [cx + 29, 72], [cx, 74]], body, { rimW: 1.8 });
    smooth(ctx, [[cx - 22, 51, 1], [cx - 18, 40.6, 1], [cx + 18, 40.6, 1], [cx + 22, 51, 1]]); ctx.fillStyle = linFill(ctx, 0, 40.6, 0, 51, glass, 0.3, 0.7); ctx.fill();
    if (front) {
      for (const sx of [-1, 1]) { smooth(ctx, [[cx + sx * 25, 57], [cx + sx * 17, 56.6], [cx + sx * 17, 61], [cx + sx * 25, 61.4]]); ctx.fillStyle = '#FFF6C8'; ctx.fill(); }
      part(ctx, [[cx - 9, 66, 1], [cx + 9, 66, 1], [cx + 9, 60, 1], [cx - 9, 60, 1]], TRIPLE('#3A3A48', '#24242E', '#101016'), { rimW: 0.8 });
      for (const sx of [-1, 1]) blob(ctx, cx + sx * 31, 50, 2.6, 2, body, { rimW: 0.8 });
    } else {
      for (const sx of [-1, 1]) { smooth(ctx, [[cx + sx * 26, 56], [cx + sx * 20, 56], [cx + sx * 20, 63], [cx + sx * 26, 63]]); ctx.fillStyle = '#C8283C'; ctx.fill(); }
      part(ctx, [[cx - 8, 66, 1], [cx + 8, 66, 1], [cx + 8, 61, 1], [cx - 8, 61, 1]], TRIPLE('#FFFFFF', '#F4F4F4', '#C8CCD4'), { rimW: 0.6 });
    }
    ctx.fillStyle = chrome.mid; ctx.fillRect(cx - 28, 68.6, 56, 2.2);
    part(ctx, [[cx - 14, 38, 1], [cx + 14, 38, 1], [cx + 13, 31, 1], [cx - 13, 31, 1]], box, { rimW: 1 });
    part(ctx, [[cx - 5, 36], [cx - 5.4, 24], [cx, 21.6], [cx + 5.4, 24], [cx + 5, 36]], board, { rimW: 1 });
    ctx.fillStyle = '#F06848'; ctx.fillRect(cx - 0.8, 23, 1.6, 13);
  },
});

// The fallback inventory counts LOOKS keys by id, so the story objects that
// share a kind are also registered under their own keys (same spec).
registerAnimal('magnet_cyan', FIELD_MAGNET);
registerAnimal('rope', FIELD_VELVET);
for (const k of ['door_sea', 'door_tile', 'door_sky', 'door_corn', 'door_deep', 'door_figure', 'door_painted']) registerAnimal(k, FIELD_DOOR);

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


// ═══ THE FIELD GUIDE: one card per wildlife id (data/config.js) ═══════════
// Every card stands its subject on one ground line (y 140; swimmers on the
// waterline, y 124) over a patch of its habitat whose ends break into strips
// like the otter's sea. Subjects face right, lit from the upper left.
const GY = 140;
const PATCH = {
  grass: ['#9CCB62', '#76A84C', '#507E3A'], forest: ['#8AA456', '#66803E', '#435A2C'], rock: ['#C4BFB6', '#9A958C', '#6E6A64'],
  snow: ['#FFFFFF', '#E4EEF6', '#B4C6D8'], sand: ['#F6DFAA', '#E4C48C', '#C4A06C'], cobble: ['#BDB6AC', '#9A928A', '#726C66'],
  meadow: ['#A8D46A', '#82B452', '#5A8C3E'], dune: ['#F8D898', '#E8B870', '#C89050'], wall: ['#FFFFFF', '#F2ECE0', '#D4CAB8'],
};
function patch(ctx, kind, y = GY) {
  const [top, mid, deep] = PATCH[kind];
  smooth(ctx, [[22, y + 2, 1], [60, y - 3], [112, y - 4], [170, y - 2], [204, y + 2, 1], [206, y + 18, 1], [18, y + 18, 1]]); ctx.fillStyle = top; ctx.fill();
  ctx.fillStyle = mid; smooth(ctx, [[18, y + 12, 1], [80, y + 9], [150, y + 11], [206, y + 8, 1], [206, 176, 1], [18, 176, 1]]); ctx.fill();
  ctx.fillStyle = deep; smooth(ctx, [[18, y + 26, 1], [206, y + 24, 1], [206, 176, 1], [18, 176, 1]]); ctx.fill();
  for (const [cy, c, l, r] of [[y + 6, top, 12, 16], [y + 15, mid, 18, 10], [y + 22, mid, 7, 18], [y + 30, deep, 10, 6]]) {
    ctx.fillStyle = c; ell2(ctx, 18 - l / 2 + 2, cy, l / 2 + 2, 2.6); ctx.fill(); ell2(ctx, 206 + r / 2 - 2, cy, r / 2 + 2, 2.6); ctx.fill();
  }
}
function ell2(ctx, x, y, rx, ry, rot = 0) { ctx.beginPath(); ctx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot, 0, Math.PI * 2); }
/** Tufts of grass / pebbles along the ground line, in front of the subject. */
function tufts(ctx, kind, xs, y = GY) {
  const [top, mid, deep] = PATCH[kind];
  for (const x of xs) {
    if (kind === 'rock' || kind === 'cobble' || kind === 'sand' || kind === 'dune') { blob(ctx, x, y + 3, 6, 3.4, TRIPLE(top, mid, deep), { rimW: 1 }); continue; }
    ctx.strokeStyle = deep; ctx.lineWidth = 1.8; ctx.beginPath();
    for (const [dx, h, lean] of [[-3, 8, -2], [0, 11, 1], [3, 7, 3]]) { ctx.moveTo(x + dx, y + 2); ctx.quadraticCurveTo(x + dx + lean * 0.4, y - h * 0.5, x + dx + lean, y - h); }
    ctx.stroke();
  }
}
const SEA2 = { deep: '#20558E', mid: '#248BB0', shallow: '#3FA9B8', line: '#98F4DF', foam: '#FFFDF2' };
function waterBand(ctx, y = WATER_Y, col = SEA2.mid) {
  smooth(ctx, [[20, y + 1], [60, y - 1], [110, y + 1.6], [160, y - 0.6], [206, y + 1], [206, y + 12], [20, y + 12]]); ctx.fillStyle = rgba(col, 0.92); ctx.fill();
  ripples(ctx, [[28, 52, 0, false], [64, 92, 1.4, true], [150, 176, 1, true], [184, 204, 0.2, false], [44, 66, 9, false], [120, 148, 10, false], [70, 96, 22, false]]);
}
const eye = (ctx, x, y, r = 2.6, c = '#14100E') => { ell2(ctx, x, y, r, r * 1.1); ctx.fillStyle = c; ctx.fill(); ell2(ctx, x + r * 0.3, y + r * 0.5, r * 0.45, r * 0.3); ctx.fillStyle = 'rgba(150,120,96,0.6)'; ctx.fill(); };
const T3 = (c, k = 0.34) => TRIPLE(mix(c, '#FFF2DE', k), c, mix(c, '#2E2062', 0.36));
const line = (ctx, c, w, pts) => { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]); ctx.stroke(); };
const curve = (ctx, c, w, x0, y0, cx, cy, x1, y1) => { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(cx, cy, x1, y1); ctx.stroke(); };
/** A field sheet's side view scaled up onto the card (raccoon, goose, seal, cat). */
function fieldOnCard(ctx, spec, k, look, extra = {}) {
  ctx.save(); ctx.translate(112, GY + 1); ctx.scale(k, k); ctx.translate(-32, -80);
  spec.draw(ctx, { dir: 'right', frame: 0, look, A: 64, raster: 64 * k, ...extra });
  ctx.restore();
}

registerCreature('raccoon', (ctx) => { patch(ctx, 'forest'); fieldOnCard(ctx, FIELD_RACCOON, 2.7, {}); tufts(ctx, 'forest', [40, 58, 168, 186]); });
registerCreature('canada_goose', (ctx) => { patch(ctx, 'grass'); fieldOnCard(ctx, FIELD_GOOSE, 2.2, {}, { wild: true }); tufts(ctx, 'grass', [44, 60, 170]); });
registerCreature('stray_cat', (ctx) => {
  patch(ctx, 'cobble');
  ctx.strokeStyle = rgba('#6E6860', 0.5); ctx.lineWidth = 1.4; ctx.beginPath(); for (const [x, y] of [[40, 146], [80, 150], [120, 147], [160, 150], [60, 160], [140, 162]]) { ctx.moveTo(x - 14, y); ctx.quadraticCurveTo(x, y - 3, x + 14, y); } ctx.stroke();
  fieldOnCard(ctx, FIELD_CAT, 3, {});
});
registerCreature('harbour_seal', (ctx) => {
  seaPatch(ctx);
  part(ctx, [[40, 144], [52, 128], [96, 122], [160, 124], [184, 140], [170, 150], [60, 152]], TRIPLE('#C4BFB6', '#9A958C', '#6E6A64'), { rimW: 2 }); // a haul-out rock
  ctx.save(); ctx.translate(112, 126); ctx.scale(2.3, 2.3); ctx.translate(-32, -80); FIELD_SEAL.draw(ctx, { dir: 'right', frame: 0, look: {}, A: 64 }); ctx.restore();
  ripples(ctx, [[24, 44, 8, false], [186, 204, 6, true], [30, 60, 20, false], [150, 180, 24, false]]);
});

registerCreature('banana_slug', (ctx) => {
  patch(ctx, 'forest');
  part(ctx, [[30, 140], [36, 124], [120, 118], [196, 124], [200, 140], [120, 146]], TRIPLE('#9A7A58', '#76583E', '#4E3828'), { rimW: 2 }); // a mossy log
  ctx.fillStyle = rgba('#8AB050', 0.85); smooth(ctx, [[40, 124], [90, 118], [130, 120], [110, 126], [60, 127]]); ctx.fill();
  const Y = TRIPLE('#FFF08A', '#F2CC3A', '#B08A1C');
  part(ctx, [[52, 120], [58, 110], [90, 102], [130, 100], [158, 104], [168, 112], [160, 120], [100, 122]], Y, { rimW: 2.4 });
  part(ctx, [[126, 100], [134, 94], [156, 94], [166, 104], [158, 112], [130, 110]], TRIPLE('#FFF6A8', '#F6D64A', '#B89420'), { rimW: 1.8 }); // the mantle
  ctx.fillStyle = rgba('#5A3A12', 0.7); for (const [x, y, r] of [[70, 112, 2.6], [86, 108, 2], [100, 112, 3], [112, 106, 2.2], [140, 102, 1.8], [150, 106, 2.4], [62, 116, 1.6]]) { ell2(ctx, x, y, r, r * 0.8); ctx.fill(); }
  for (const [x, y] of [[170, 86], [178, 90]]) { curve(ctx, '#C8A22A', 2.6, 162, 104, x - 4, y + 8, x, y); blob(ctx, x, y, 2.6, 2.6, TRIPLE('#5A4A2A', '#3A2A12', '#1A1208'), { rimW: 0.6 }); }
  curve(ctx, '#C8A22A', 2, 166, 110, 174, 108, 176, 112);
  ctx.strokeStyle = rgba('#FFFFFF', 0.45); ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(70, 106); ctx.quadraticCurveTo(100, 100, 128, 100); ctx.stroke(); // the slime's sheen, a streak, not a glint
});

registerCreature('bald_eagle', (ctx) => {
  patch(ctx, 'forest');
  const BR = TRIPLE('#7A5A40', '#4E3424', '#2A1A12'), WH = TRIPLE('#FFFFFF', '#F2F0EA', '#C4C6CE'), YL = TRIPLE('#FFE27A', '#F2B820', '#B07A10');
  part(ctx, [[28, 140], [40, 128], [190, 124], [200, 136], [190, 146], [40, 148]], TRIPLE('#9A7A58', '#6E523A', '#4A3424'), { rimW: 2 }); // the snag
  part(ctx, [[84, 128], [80, 96], [90, 70], [110, 60], [134, 66], [146, 90], [142, 120], [126, 136], [100, 138]], BR, { rimW: 2.4 });
  part(ctx, [[112, 70], [138, 72], [154, 96], [150, 132], [160, 148], [136, 138], [120, 110]], TRIPLE('#6A4A32', '#3E2818', '#20140C'), { rimW: 2 }); // the folded wing
  part(ctx, [[120, 140], [128, 152], [140, 158], [150, 152], [142, 140]], WH, { rimW: 1.4 }); // tail
  part(ctx, [[94, 70], [92, 48], [104, 30], [124, 28], [140, 40], [142, 58], [130, 72], [108, 76]], WH, { rimW: 2.2 });
  part(ctx, [[134, 40], [154, 40], [164, 50], [160, 60], [152, 54], [140, 56]], YL, { rimW: 1.6 }); // beak
  smooth(ctx, [[158, 56], [162, 62], [156, 60]]); ctx.fillStyle = YL.shade; ctx.fill();
  eye(ctx, 130, 42, 2.6, '#3A2A10'); ctx.fillStyle = rgba('#F2D060', 0.8); ell2(ctx, 130, 42, 3.8, 3.8); ctx.fill(); eye(ctx, 130.6, 42, 2, '#14100E');
  ctx.strokeStyle = '#E8E2D2'; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(124, 38); ctx.lineTo(138, 36); ctx.stroke(); // the brow ridge, white
  for (const x of [98, 116]) { part(ctx, [[x - 4, 126], [x + 4, 126], [x + 6, 134], [x - 6, 134]], YL, { rimW: 1 }); ctx.strokeStyle = '#2A1A10'; ctx.lineWidth = 1.6; ctx.beginPath(); for (const d of [-6, 0, 6]) { ctx.moveTo(x, 132); ctx.lineTo(x + d, 136); } ctx.stroke(); }
});

registerCreature('mountain_goat', (ctx) => {
  patch(ctx, 'rock');
  const W = TRIPLE('#FFFFFF', '#EEEAE2', '#B8B4C0');
  part(ctx, [[30, 140], [46, 116], [80, 108], [100, 124], [96, 140]], TRIPLE('#D0CBC2', '#A8A298', '#7A766E'), { rimW: 2 }); // a boulder behind
  for (const [x, far] of [[76, 1], [90, 0], [136, 1], [150, 0]]) part(ctx, [[x - 5, 112], [x + 5, 112], [x + 4, 138], [x + 5, 140, 1], [x - 5, 140, 1], [x - 4, 132]], far ? TRIPLE('#DCD8D0', '#C4C0B8', '#8E8A90') : W, { rimW: 1.4 });
  for (const x of [76, 90, 136, 150]) { smooth(ctx, [[x - 5, 136, 1], [x + 5, 136, 1], [x + 5, 141, 1], [x - 5, 141, 1]]); ctx.fillStyle = '#2A2630'; ctx.fill(); }
  part(ctx, [[64, 110], [66, 84], [92, 74], [140, 74], [162, 84], [166, 110], [150, 122], [80, 122]], W, { rimW: 2.4 });
  ctx.strokeStyle = rgba('#B8B4C0', 0.8); ctx.lineWidth = 1.4; ctx.beginPath(); for (const x of [84, 100, 116, 132, 148]) { ctx.moveTo(x, 104); ctx.quadraticCurveTo(x - 2, 114, x + 1, 122); } ctx.stroke(); // the shaggy skirt
  part(ctx, [[150, 84], [160, 60], [178, 50], [192, 62], [194, 76], [184, 82], [168, 92]], W, { rimW: 2 });
  part(ctx, [[180, 76], [190, 96], [182, 98], [176, 82]], W, { rimW: 1.2 }); // beard
  for (const dx of [0, 6]) curve(ctx, '#1E1A20', 3.6, 172 + dx, 52, 168 + dx, 38, 160 + dx, 32);
  part(ctx, [[166, 54], [160, 46], [168, 48]], W, { rimW: 1 }); // ear
  eye(ctx, 182, 62, 2.2); ell2(ctx, 194, 72, 1.8, 1.4); ctx.fillStyle = '#2A2630'; ctx.fill();
  tufts(ctx, 'rock', [50, 186]);
});

registerCreature('elk', (ctx) => {
  patch(ctx, 'meadow');
  const B = TRIPLE('#C89A68', '#A07448', '#6A4A2C'), MANE = TRIPLE('#7A5234', '#583822', '#341E10'), RUMP = TRIPLE('#FFF0CC', '#EAD2A0', '#B89C70'), ANT = TRIPLE('#F2E2C0', '#D4BC90', '#9A8060');
  for (const [x, far] of [[60, 1], [74, 0], [128, 1], [142, 0]]) part(ctx, [[x - 4.4, 108], [x + 4.4, 108], [x + 3, 140, 1], [x - 3, 140, 1]], far ? TRIPLE('#5A3A22', '#3E2816', '#22140A') : MANE, { rimW: 1.2 });
  part(ctx, [[44, 100], [48, 80], [80, 74], [130, 76], [150, 86], [152, 108], [120, 114], [60, 114]], B, { rimW: 2.4 });
  part(ctx, [[42, 96], [46, 80], [62, 78], [62, 104], [50, 108]], RUMP, { rimW: 1.6 });
  part(ctx, [[130, 76], [150, 60], [164, 50], [178, 56], [170, 76], [156, 100], [140, 106]], MANE, { rimW: 2 }); // the dark maned neck
  part(ctx, [[162, 52], [172, 44], [190, 54], [198, 66], [192, 72], [178, 70], [168, 64]], B, { rimW: 1.8 });
  eye(ctx, 176, 54, 2); ell2(ctx, 196, 66, 1.8, 1.4); ctx.fillStyle = '#2A1A10'; ctx.fill();
  part(ctx, [[166, 46], [160, 36], [170, 42]], B, { rimW: 1 });
  // antlers: a main beam sweeping back with tines forward and up
  ctx.lineCap = 'round';
  for (const [dx, a] of [[0, 1], [8, 0.82]]) {
    const c = a === 1 ? ANT.mid : ANT.shade;
    curve(ctx, c, 4.4, 170 + dx, 44, 150 + dx, 30, 144 + dx * 0.6, 10);
    for (const [x0, y0, x1, y1] of [[166, 38, 180, 26], [158, 30, 170, 16], [152, 22, 162, 8], [148, 16, 140, 4]]) curve(ctx, c, 3, x0 + dx * 0.7, y0, x0 + dx * 0.7 + 6, y0 - 6, x1 + dx * 0.7, y1);
  }
  tufts(ctx, 'meadow', [40, 98, 170, 190]);
});

registerCreature('pika', (ctx) => {
  patch(ctx, 'rock');
  part(ctx, [[30, 140], [40, 118], [90, 110], [110, 128], [104, 140]], TRIPLE('#D0CBC2', '#A8A298', '#7A766E'), { rimW: 2 });
  part(ctx, [[120, 140], [130, 124], [180, 120], [196, 132], [190, 142]], TRIPLE('#C8C2B8', '#9E988E', '#726E66'), { rimW: 2 });
  const F = TRIPLE('#D8C0A0', '#A88A68', '#6E5640');
  part(ctx, [[70, 112], [72, 88], [96, 74], [124, 76], [140, 92], [138, 112], [108, 118]], F, { rimW: 2.4 });
  for (const [x, y] of [[96, 72], [120, 70]]) { blob(ctx, x, y, 10, 10, F, { rimW: 1.8 }); ctx.fillStyle = rgba('#FFF4E0', 0.9); ell2(ctx, x, y, 7, 7); ctx.fill(); ctx.fillStyle = '#E8C8B0'; ell2(ctx, x + 1, y + 1, 5, 5); ctx.fill(); }
  part(ctx, [[94, 82], [124, 80], [140, 96], [130, 106], [108, 106]], F, { rimW: 1.8 });
  eye(ctx, 124, 90, 3.2); ell2(ctx, 140, 98, 2, 1.6); ctx.fillStyle = '#3A2A20'; ctx.fill();
  ctx.strokeStyle = rgba('#3A2A20', 0.6); ctx.lineWidth = 1; ctx.beginPath(); for (const d of [-3, 0, 3]) { ctx.moveTo(138, 100); ctx.lineTo(156, 98 + d * 1.6); } ctx.stroke();
  // a mouthful of alpine flowers
  for (const [x, y, c] of [[146, 106, '#F6E05A'], [152, 110, '#B88AE0'], [142, 112, '#F6E05A']]) { curve(ctx, '#5A8A3A', 1.4, 136, 104, x - 4, y, x, y); blob(ctx, x, y, 3, 3, T3(c), { rimW: 0.6 }); }
});

registerCreature('beaver', (ctx) => {
  patch(ctx, 'forest');
  smooth(ctx, [[18, 150, 1], [80, 146], [150, 148], [206, 146, 1], [206, 176, 1], [18, 176, 1]]); ctx.fillStyle = '#2F7A9A'; ctx.fill();
  const B = TRIPLE('#A07850', '#74522E', '#46301A');
  part(ctx, [[22, 140], [40, 126], [70, 124], [68, 138], [44, 146]], TRIPLE('#5A6478', '#3A4256', '#1E2434'), { rimW: 1.6 }); // the scaly tail
  ctx.strokeStyle = rgba('#5A6478', 0.9); ctx.lineWidth = 1; ctx.beginPath(); for (let x = 34; x < 66; x += 6) { ctx.moveTo(x, 128); ctx.lineTo(x - 4, 142); } ctx.stroke();
  part(ctx, [[58, 136], [62, 106], [96, 88], [140, 92], [160, 112], [154, 136], [110, 142]], B, { rimW: 2.4 });
  part(ctx, [[140, 96], [158, 84], [180, 90], [190, 104], [184, 116], [160, 120], [146, 114]], B, { rimW: 2 });
  part(ctx, [[146, 88], [146, 80], [154, 84]], B, { rimW: 1 });
  eye(ctx, 170, 96, 2.4); ell2(ctx, 188, 102, 2.6, 2); ctx.fillStyle = '#2A1A10'; ctx.fill();
  smooth(ctx, [[180, 112, 1], [188, 112, 1], [187, 121, 1], [181, 121, 1]]); ctx.fillStyle = '#E8822A'; ctx.fill();
  ctx.strokeStyle = rgba('#3A2A14', 0.6); ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(184, 112); ctx.lineTo(184, 121); ctx.stroke();
  // a peeled stick in its forepaws
  part(ctx, [[140, 120], [198, 106], [200, 112], [142, 126]], TRIPLE('#F6E2BA', '#D8BC8A', '#A08A60'), { rimW: 1.2 });
  for (const x of [162, 176]) blob(ctx, x, 120, 5, 4, TRIPLE('#5A3E22', '#3E2A14', '#22160A'), { rimW: 1 });
});

registerCreature('chipmunk', (ctx) => {
  patch(ctx, 'forest');
  part(ctx, [[40, 140], [50, 120], [150, 116], [184, 124], [186, 140]], TRIPLE('#9A7A58', '#6E523A', '#4A3424'), { rimW: 2 }); // a stump
  ctx.strokeStyle = rgba('#4A3424', 0.6); ctx.lineWidth = 1.4; ctx.beginPath(); ctx.ellipse(112, 120, 50, 4, 0, 0, Math.PI * 2); ctx.stroke();
  const F = TRIPLE('#E8A868', '#C07A3A', '#7A4A20');
  part(ctx, [[74, 116], [64, 90], [56, 60], [62, 40], [74, 48], [78, 80], [88, 112]], F, { rimW: 1.6 }); // the tail, up
  part(ctx, [[84, 118], [84, 94], [100, 78], [124, 80], [134, 100], [128, 118]], F, { rimW: 2.2 });
  for (const [c, dx] of [['#2A1A12', 0], ['#FFF4E0', 4], ['#2A1A12', 8]]) curve(ctx, c, 2.6, 92 + dx, 114, 94 + dx, 96, 104 + dx, 84);
  part(ctx, [[104, 82], [110, 62], [128, 56], [144, 66], [146, 80], [134, 90], [116, 92]], F, { rimW: 2 });
  part(ctx, [[126, 74], [144, 70], [146, 82], [130, 88]], TRIPLE('#FFFAF0', '#F6E8D4', '#C8B8A0'), { rimW: 1.2 }); // a full cheek
  curve(ctx, '#2A1A12', 2.4, 112, 70, 124, 66, 140, 68); curve(ctx, '#FFF4E0', 2, 114, 76, 124, 72, 136, 72);
  blob(ctx, 116, 56, 5, 6, F, { rimW: 1 });
  eye(ctx, 130, 66, 2.6); ell2(ctx, 146, 74, 1.6, 1.4); ctx.fillStyle = '#3A2A20'; ctx.fill();
  blob(ctx, 140, 98, 7, 8, TRIPLE('#C89A5A', '#9A6A32', '#5A3A18'), { rimW: 1.2 }); // the acorn
  part(ctx, [[133, 92], [147, 92], [146, 96], [134, 96]], TRIPLE('#8A6A42', '#5E4426', '#3A2814'), { rimW: 0.8 });
});

registerCreature('poutine', (ctx) => {
  patch(ctx, 'wall');
  // a paper boat on a diner table: fries, squeaky curds, brown gravy
  part(ctx, [[46, 112], [178, 112], [168, 142, 1], [56, 142, 1]], TRIPLE('#FFFFFF', '#F4F0E6', '#C8C0B0'), { rimW: 2 });
  ctx.fillStyle = '#D23A3C'; for (let x = 60; x < 170; x += 14) { smooth(ctx, [[x, 118, 1], [x + 6, 118, 1], [x + 5, 138, 1], [x + 1, 138, 1]]); ctx.fill(); }
  const FRY = TRIPLE('#FFE79A', '#F2C25A', '#B8862A');
  for (const [x, y, r] of [[62, 104, -0.5], [80, 96, -0.2], [100, 92, 0.1], [124, 94, 0.3], [146, 98, 0.5], [164, 106, 0.7], [90, 104, 0.6], [134, 104, -0.4], [112, 100, 0]]) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(r); part(ctx, [[-4, -16, 1], [4, -16, 1], [4, 16, 1], [-4, 16, 1]], FRY, { rimW: 1.2, lin: true }); ctx.restore();
  }
  const G = TRIPLE('#B07040', '#7A4422', '#4A2410');
  part(ctx, [[60, 112], [70, 98], [96, 92], [120, 96], [146, 92], [168, 102], [166, 114], [140, 118], [100, 118]], G, { rimW: 1.6 });
  for (const [x, y] of [[80, 100], [104, 96], [128, 100], [150, 100], [92, 108], [140, 108], [116, 106]]) blob(ctx, x, y, 7, 5.6, TRIPLE('#FFFEF6', '#F2ECDA', '#C8BEA4'), { rimW: 1 });
  ctx.strokeStyle = rgba('#7A4422', 0.9); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(98, 102); ctx.quadraticCurveTo(100, 108, 96, 112); ctx.moveTo(132, 104); ctx.quadraticCurveTo(134, 110, 131, 114); ctx.stroke(); // gravy over the curds
  // a wooden fork stuck in
  part(ctx, [[150, 64], [156, 62], [146, 102], [140, 102]], TRIPLE('#F2DCB0', '#D8BC88', '#A08A60'), { rimW: 1 });
});

registerCreature('puffin', (ctx) => {
  patch(ctx, 'rock');
  const K = TRIPLE('#4A4A58', '#1E1E26', '#0A0A10'), W = TRIPLE('#FFFFFF', '#F2F2F0', '#C0C4CE'), O = TRIPLE('#FFB070', '#F2741E', '#B04A10');
  for (const x of [100, 120]) part(ctx, [[x - 8, 140, 1], [x + 10, 140, 1], [x + 6, 134], [x - 2, 128], [x - 4, 134]], O, { rimW: 1.2 });
  part(ctx, [[84, 132], [80, 100], [92, 76], [116, 70], [136, 84], [140, 112], [130, 132], [108, 138]], W, { rimW: 2.2 });
  part(ctx, [[76, 120], [74, 92], [88, 70], [100, 70], [94, 96], [96, 128], [88, 134]], K, { rimW: 2 }); // the back and wing
  part(ctx, [[94, 72], [100, 50], [120, 42], [138, 50], [142, 70], [132, 84], [108, 84]], K, { rimW: 2 });
  part(ctx, [[110, 54], [128, 48], [140, 58], [138, 74], [120, 80], [110, 70]], W, { rimW: 1.6 }); // the white face
  // the beak: blue-grey base, a yellow line, red-orange tip, in bands
  part(ctx, [[138, 52], [156, 56], [166, 64], [156, 72], [138, 74]], O, { rimW: 1.6 });
  smooth(ctx, [[138, 52, 1], [146, 54, 1], [146, 74, 1], [138, 74, 1]]); ctx.fillStyle = '#5A6E8A'; ctx.fill();
  ctx.strokeStyle = '#F6D24A'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(148, 55); ctx.lineTo(148, 73); ctx.stroke();
  ctx.strokeStyle = rgba('#8A2A10', 0.7); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(154, 58); ctx.quadraticCurveTo(158, 64, 154, 70); ctx.stroke();
  eye(ctx, 128, 58, 2.4); ctx.strokeStyle = '#C83A2A'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(128, 58, 3.8, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = rgba('#5A6070', 0.7); ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(122, 64); ctx.lineTo(132, 66); ctx.stroke();
  tufts(ctx, 'rock', [48, 70, 170, 186]);
});

registerCreature('lobster', (ctx) => {
  patch(ctx, 'sand');
  const R = TRIPLE('#F0705A', '#C8302A', '#7A1418');
  for (const [x, d] of [[86, -1], [100, -0.4], [114, 0.4], [128, 1]]) curve(ctx, R.shade, 3, x, 126, x + d * 8, 134, x + d * 14, 140);
  // the tail segments fanning to the left
  for (let i = 0; i < 4; i++) part(ctx, [[64 - i * 10, 112 + i], [76 - i * 10, 106], [80 - i * 10, 128], [66 - i * 10, 130 - i]], R, { rimW: 1.4 });
  part(ctx, [[14, 110], [28, 104], [32, 134], [16, 132]], R, { rimW: 1.4 });
  part(ctx, [[76, 108], [96, 98], [138, 98], [150, 112], [138, 128], [96, 130]], R, { rimW: 2.2 });
  // claws reaching forward: an upper crusher and a lower cutter
  for (const [y, k] of [[96, 1], [126, 0.86]]) {
    part(ctx, [[140, y + 4], [156, y - 4], [168, y - 2], [166, y + 6], [150, y + 10]], R, { rimW: 1.4 });
    part(ctx, [[162, y - 10], [184, y - 16 * k], [204, y - 8], [200, y + 2], [186, y + 2], [196, y + 8], [178, y + 12], [164, y + 6]], R, { rimW: 1.8 });
  }
  for (const dy of [0, 6]) curve(ctx, R.mid, 1.6, 150, 104 + dy, 190, 70 + dy, 206, 64 + dy * 2); // antennae
  eye(ctx, 148, 104, 2.2);
  ctx.fillStyle = rgba('#7A1418', 0.6); for (const [x, y] of [[104, 108], [118, 104], [126, 116], [92, 118]]) { ell2(ctx, x, y, 2, 1.4); ctx.fill(); }
});

registerCreature('dolphin', (ctx) => {
  seaPatch(ctx);
  const D = TRIPLE('#A8BCD0', '#6E86A2', '#3E5068'), BELLY = TRIPLE('#FFFFFF', '#E8EEF2', '#B8C4D0');
  // mid-leap: an arc from the water at left, nose up to the right
  part(ctx, [[48, 124], [66, 92], [96, 64], [132, 46], [162, 42], [178, 48], [166, 56], [140, 60], [110, 80], [84, 106], [70, 128]], D, { rimW: 2.4 });
  part(ctx, [[74, 118], [92, 96], [118, 74], [146, 58], [168, 54], [150, 66], [120, 86], [92, 112]], BELLY, { rimW: 1.4 });
  part(ctx, [[176, 48], [192, 50], [190, 54], [174, 54]], D, { rimW: 1 }); // rostrum
  part(ctx, [[110, 60], [118, 38], [128, 50]], D, { rimW: 1.4 }); // dorsal fin
  part(ctx, [[120, 82], [124, 100], [134, 84]], D, { rimW: 1.2 }); // flipper
  eye(ctx, 164, 50, 2);
  ctx.strokeStyle = rgba('#3E5068', 0.6); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(172, 54); ctx.quadraticCurveTo(180, 56, 186, 54); ctx.stroke();
  ctx.fillStyle = rgba(SEA2.foam, 0.9); for (const [x, y, r] of [[58, 120, 4], [70, 116, 3], [44, 116, 2.4], [80, 120, 2], [64, 108, 2]]) { ell2(ctx, x, y, r, r); ctx.fill(); }
  waterBand(ctx);
});

registerCreature('sea_turtle', (ctx) => {
  seaPatch(ctx);
  const SH = TRIPLE('#B0A060', '#7A6A38', '#4A3E1E'), SK = TRIPLE('#C8C890', '#9A9A62', '#62623A');
  for (const [x0, y0, x1, y1] of [[80, 118, 46, 104], [140, 118, 176, 98]]) part(ctx, [[x0, y0 - 4], [x1, y1], [x1 + (x1 > 100 ? 8 : -8), y1 + 8], [x0, y0 + 6]], SK, { rimW: 1.4 });
  part(ctx, [[62, 122], [70, 102], [100, 90], [140, 92], [160, 108], [160, 124], [110, 128]], SH, { rimW: 2.4 });
  ctx.strokeStyle = rgba('#3A2E14', 0.6); ctx.lineWidth = 1.6; ctx.beginPath();
  for (const [x, y] of [[100, 104], [124, 104], [88, 116], [112, 116], [136, 116]]) { ctx.moveTo(x - 8, y); ctx.lineTo(x - 4, y - 6); ctx.lineTo(x + 4, y - 6); ctx.lineTo(x + 8, y); ctx.lineTo(x + 4, y + 6); ctx.lineTo(x - 4, y + 6); ctx.closePath(); }
  ctx.stroke();
  part(ctx, [[156, 104], [170, 96], [188, 100], [190, 110], [174, 116], [160, 116]], SK, { rimW: 1.6 });
  eye(ctx, 178, 102, 2.2);
  waterBand(ctx);
});

registerCreature('gannet', (ctx) => {
  patch(ctx, 'rock');
  const W = TRIPLE('#FFFFFF', '#F2F2F0', '#C0C4CE'), K = TRIPLE('#4A4A58', '#1E1E26', '#0A0A10'), Y = TRIPLE('#FFF0C0', '#F2D88A', '#C0A060');
  for (const x of [98, 112]) line(ctx, '#3A3E4C', 3, [[x, 126], [x, 140], [x + 8, 140]]);
  part(ctx, [[54, 116], [70, 96], [110, 86], [140, 94], [150, 114], [130, 128], [80, 128]], W, { rimW: 2.2 });
  part(ctx, [[40, 118], [60, 104], [108, 98], [96, 112], [60, 122]], K, { rimW: 1.6 }); // the black wingtips, folded
  part(ctx, [[60, 108], [80, 96], [116, 92], [110, 106], [74, 114]], W, { rimW: 1.4 });
  part(ctx, [[126, 96], [126, 70], [140, 54], [160, 54], [168, 66], [160, 80], [148, 100]], W, { rimW: 2 });
  part(ctx, [[134, 64], [146, 52], [164, 54], [168, 68], [152, 70]], Y, { rimW: 1.4 }); // the yellow-washed head
  part(ctx, [[164, 60], [196, 66], [164, 70]], TRIPLE('#D8E2EE', '#A8B8CC', '#6E8098'), { rimW: 1.2 }); // the dagger bill
  eye(ctx, 158, 62, 2, '#2A3A5A'); ctx.strokeStyle = '#1E1E26'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(152, 62); ctx.lineTo(166, 66); ctx.stroke();
  tufts(ctx, 'rock', [44, 70, 170, 186]);
});

registerCreature('canal_heron', (ctx) => {
  patch(ctx, 'cobble', 112);
  smooth(ctx, [[18, 128, 1], [206, 128, 1], [206, 176, 1], [18, 176, 1]]); ctx.fillStyle = '#4A7A86'; ctx.fill(); // canal water below the quay edge
  ctx.fillStyle = rgba('#9AD0D4', 0.6); for (const [x, y, w] of [[40, 142, 30], [110, 150, 40], [160, 138, 26]]) ctx.fillRect(x, y, w, 2);
  const G = TRIPLE('#D8DEE6', '#A4AEBC', '#6E7888'), W = TRIPLE('#FFFFFF', '#F0F0F0', '#C0C4CE');
  for (const x of [100, 112]) line(ctx, '#C8A050', 2.6, [[x, 96], [x + (x > 104 ? 2 : -2), 118], [x + 6, 120]]);
  part(ctx, [[66, 86], [80, 70], [112, 64], [130, 72], [126, 96], [96, 100]], G, { rimW: 2 });
  part(ctx, [[60, 90], [66, 82], [78, 86], [72, 98]], TRIPLE('#5A6272', '#3A4050', '#20242E'), { rimW: 1 }); // tail plumes
  // the S-neck: up and back, the head forward
  part(ctx, [[116, 70], [128, 56], [122, 40], [128, 28], [140, 26], [134, 40], [138, 56], [128, 74]], W, { rimW: 1.6 });
  part(ctx, [[128, 30], [134, 20], [148, 20], [152, 28], [142, 32]], W, { rimW: 1.4 });
  curve(ctx, '#1E1E26', 2.4, 136, 22, 124, 20, 112, 26); // the black crest
  part(ctx, [[148, 22], [180, 27], [150, 30]], TRIPLE('#F6D872', '#E0B040', '#9A7A20'), { rimW: 1 });
  eye(ctx, 142, 24, 1.6, '#3A2A10');
  ctx.strokeStyle = rgba('#3A4050', 0.6); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(132, 38); ctx.lineTo(134, 54); ctx.stroke();
});

registerCreature('bike_bell', (ctx) => {
  patch(ctx, 'cobble');
  const CH = TRIPLE('#FFFFFF', '#C8CCD4', '#5A6070'), BAR = TRIPLE('#5A5E6A', '#2E3038', '#14161C');
  part(ctx, [[20, 74, 1], [204, 66, 1], [204, 84, 1], [20, 90, 1]], BAR, { rimW: 1.6, lin: true }); // the handlebar
  part(ctx, [[150, 62, 1], [204, 60, 1], [204, 90, 1], [150, 88, 1]], TRIPLE('#5A4232', '#3A2A20', '#1E1410'), { rimW: 1.6 }); // the grip
  ctx.strokeStyle = rgba('#14100C', 0.4); ctx.lineWidth = 1.2; ctx.beginPath(); for (let x = 156; x < 204; x += 6) { ctx.moveTo(x, 62); ctx.lineTo(x, 88); } ctx.stroke();
  part(ctx, [[88, 74, 1], [104, 74, 1], [104, 96, 1], [88, 96, 1]], CH, { rimW: 1 }); // the clamp
  // the dome: a broad smooth bell, the striker lever and its thumb tab
  part(ctx, [[60, 128], [62, 108], [78, 92], [96, 86], [114, 92], [130, 108], [132, 128], [96, 132]], CH, { rimW: 2.4, focus: [0.3, 0.24] });
  ctx.strokeStyle = rgba('#5A6070', 0.5); ctx.lineWidth = 1.6; ctx.beginPath(); ctx.ellipse(96, 128, 36, 4.4, 0, 0, Math.PI * 2); ctx.stroke();
  blob(ctx, 96, 88, 4, 3, CH, { rimW: 0.8 });
  part(ctx, [[124, 110], [150, 100], [158, 104], [130, 118]], CH, { rimW: 1.2 });
  blob(ctx, 156, 102, 6, 5, TRIPLE('#F06A6A', '#C8283C', '#7A1420'), { rimW: 1 });
  ctx.strokeStyle = rgba('#2F62B8', 0.9); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(96, 112, 10, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); // a painted ring
  // ring-ring: two short arcs either side, not a glow
  ctx.strokeStyle = rgba('#5A6070', 0.7); ctx.lineWidth = 2; for (const [x, a0] of [[46, Math.PI * 0.75], [146, -Math.PI * 0.25]]) { ctx.beginPath(); ctx.arc(x, 110, 12, a0, a0 + Math.PI * 0.5); ctx.stroke(); ctx.beginPath(); ctx.arc(x, 110, 20, a0, a0 + Math.PI * 0.5); ctx.stroke(); }
});

registerCreature('paris_pigeon', (ctx) => {
  patch(ctx, 'cobble');
  ctx.strokeStyle = rgba('#6E6860', 0.5); ctx.lineWidth = 1.4; ctx.beginPath(); for (const [x, y] of [[40, 146], [80, 150], [120, 147], [160, 150], [60, 160], [140, 162]]) { ctx.moveTo(x - 14, y); ctx.quadraticCurveTo(x, y - 3, x + 14, y); } ctx.stroke();
  const G = TRIPLE('#C8CCD8', '#9498AA', '#5E6276'), D = TRIPLE('#7A7E92', '#4E5266', '#2A2E3E');
  for (const x of [104, 118]) { line(ctx, '#D86A6A', 3, [[x, 126], [x, 138]]); line(ctx, '#D86A6A', 2.4, [[x - 6, 140], [x + 8, 140]]); }
  part(ctx, [[56, 112], [66, 96], [100, 86], [134, 90], [146, 110], [130, 128], [86, 128]], G, { rimW: 2.2 });
  part(ctx, [[40, 112], [58, 104], [70, 112], [56, 120]], D, { rimW: 1.4 }); // tail
  part(ctx, [[66, 104], [96, 94], [124, 100], [110, 114], [76, 114]], G, { rimW: 1.4 });
  for (const x of [84, 100]) { ctx.strokeStyle = D.mid; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x, 104); ctx.lineTo(x + 10, 102); ctx.stroke(); } // wing bars
  part(ctx, [[124, 96], [126, 74], [140, 62], [156, 64], [162, 76], [154, 90], [144, 104]], G, { rimW: 2 });
  // the iridescent neck: green into violet, flat bands
  ctx.save(); smooth(ctx, [[124, 96], [126, 74], [140, 62], [156, 64], [162, 76], [154, 90], [144, 104]]); ctx.clip();
  ctx.fillStyle = rgba('#5AA88A', 0.7); ctx.fillRect(120, 76, 44, 8); ctx.fillStyle = rgba('#9A6AB8', 0.6); ctx.fillRect(120, 84, 44, 10); ctx.restore();
  part(ctx, [[160, 70], [174, 74], [160, 76]], TRIPLE('#5A5A64', '#2E2E34', '#141418'), { rimW: 0.8 });
  blob(ctx, 160, 68, 2.4, 1.6, TRIPLE('#FFFFFF', '#F0F0F0', '#C0C4CE'), { rimW: 0 });
  eye(ctx, 150, 68, 2.2, '#C84A1A'); eye(ctx, 150, 68, 1.2);
  // a stolen crumb of baguette
  part(ctx, [[166, 132], [190, 126], [194, 134], [170, 140]], TRIPLE('#F6D49A', '#D8A050', '#9A6A2A'), { rimW: 1.2 });
});

registerCreature('marmot', (ctx) => {
  patch(ctx, 'meadow');
  part(ctx, [[40, 140], [56, 118], [150, 114], [180, 126], [184, 140]], TRIPLE('#D0CBC2', '#A8A298', '#7A766E'), { rimW: 2 });
  const F = TRIPLE('#C8A070', '#94703E', '#5A4022'), CR = TRIPLE('#FFF0D0', '#E8D0A8', '#B8A078');
  part(ctx, [[82, 120], [80, 96], [88, 70], [106, 58], [126, 60], [140, 76], [142, 104], [136, 122], [110, 126]], F, { rimW: 2.4 }); // sitting up
  part(ctx, [[96, 116], [96, 90], [110, 80], [126, 88], [128, 116]], CR, { rimW: 1.4 });
  for (const [x0, x1] of [[100, 112], [132, 122]]) { part(ctx, [[x0, 84], [x1, 98], [x1 + (x1 > x0 ? 2 : -2), 104], [x1 - (x1 > x0 ? 6 : -6), 102], [x0 - (x1 > x0 ? 4 : -4), 90]], F, { rimW: 1.2 }); } // forelegs folded at the chest
  part(ctx, [[92, 60], [96, 40], [114, 30], [134, 36], [140, 52], [132, 66], [106, 68]], F, { rimW: 2.2 });
  part(ctx, [[118, 50], [138, 46], [142, 58], [126, 64]], CR, { rimW: 1.2 });
  blob(ctx, 100, 36, 5, 4.6, F, { rimW: 1 });
  eye(ctx, 124, 44, 2.4); ell2(ctx, 140, 50, 2, 1.6); ctx.fillStyle = '#2A1A10'; ctx.fill();
  smooth(ctx, [[134, 56, 1], [140, 56, 1], [139, 61, 1], [135, 61, 1]]); ctx.fillStyle = '#FFF4E0'; ctx.fill();
  tufts(ctx, 'meadow', [44, 62, 170, 192]);
});

registerCreature('alpine_cow', (ctx) => {
  patch(ctx, 'meadow');
  const B = TRIPLE('#C89060', '#9A6238', '#5E3A1E'), W = TRIPLE('#FFFFFF', '#F2EEE6', '#C4BEB6');
  for (const [x, far] of [[52, 1], [66, 0], [130, 1], [144, 0]]) { part(ctx, [[x - 6, 110], [x + 6, 110], [x + 5, 138], [x - 5, 138]], far ? TRIPLE('#8A5A34', '#6A4224', '#3A2412') : B, { rimW: 1.2 }); smooth(ctx, [[x - 5, 135, 1], [x + 5, 135, 1], [x + 5, 141, 1], [x - 5, 141, 1]]); ctx.fillStyle = '#3A2E2A'; ctx.fill(); }
  part(ctx, [[34, 92], [40, 72], [80, 64], [140, 66], [158, 82], [156, 110], [120, 118], [50, 116]], B, { rimW: 2.4 });
  ctx.save(); smooth(ctx, [[34, 92], [40, 72], [80, 64], [140, 66], [158, 82], [156, 110], [120, 118], [50, 116]]); ctx.clip();
  ctx.fillStyle = W.mid; smooth(ctx, [[70, 120], [76, 96], [100, 88], [120, 100], [118, 122]]); ctx.fill(); smooth(ctx, [[36, 70], [56, 72], [52, 88], [34, 90]]); ctx.fill();
  ctx.restore();
  curve(ctx, B.shade, 3, 36, 80, 28, 96, 30, 112); blob(ctx, 30, 114, 3, 4, TRIPLE('#5A4232', '#3A2A20', '#1E1410'), { rimW: 0 }); // tail
  part(ctx, [[146, 70], [162, 60], [182, 66], [196, 82], [194, 96], [178, 100], [160, 92]], W, { rimW: 2 }); // the head, white blaze
  part(ctx, [[150, 66], [164, 58], [172, 64], [164, 84], [154, 84]], B, { rimW: 1.2 });
  part(ctx, [[180, 86], [196, 84], [198, 96], [184, 100]], TRIPLE('#F6C8B8', '#E0A090', '#A86A5A'), { rimW: 1 }); // muzzle
  for (const [x0, x1] of [[164, 154], [172, 182]]) curve(ctx, '#F2E8D0', 3, x0, 60, (x0 + x1) / 2, 50, x1, 46);
  eye(ctx, 176, 74, 2.2);
  // the bell on its wide embroidered strap
  part(ctx, [[150, 92], [168, 90], [170, 100], [152, 104]], TRIPLE('#E84A4A', '#C8283C', '#7A1420'), { rimW: 1.2 });
  ctx.fillStyle = '#FFFFFF'; for (const x of [155, 161, 166]) { ell2(ctx, x, 97, 1.4, 1.4); ctx.fill(); }
  part(ctx, [[152, 104], [168, 104], [172, 124], [148, 124]], TRIPLE('#F6DC8E', '#E0B040', '#9A6A22'), { rimW: 1.6 });
  blob(ctx, 160, 126, 3, 2.4, TRIPLE('#9A6A22', '#6A4A16', '#3A280A'), { rimW: 0 });
  tufts(ctx, 'meadow', [36, 92, 176, 196]);
});

registerCreature('ibex', (ctx) => {
  patch(ctx, 'rock');
  part(ctx, [[24, 140], [40, 108], [96, 96], [130, 110], [126, 140]], TRIPLE('#D0CBC2', '#A8A298', '#7A766E'), { rimW: 2 });
  const F = TRIPLE('#B8A288', '#8A7860', '#5A4A38'), HORN = TRIPLE('#D8C8A8', '#A89470', '#6E5E44');
  for (const [x, far] of [[74, 1], [86, 0], [134, 1], [146, 0]]) part(ctx, [[x - 4.4, 100], [x + 4.4, 100], [x + 3, 140, 1], [x - 3, 140, 1]], far ? TRIPLE('#6E604E', '#4E4234', '#2E261C') : F, { rimW: 1.2 });
  part(ctx, [[60, 96], [64, 76], [96, 68], [140, 70], [158, 84], [154, 104], [100, 108]], F, { rimW: 2.4 });
  part(ctx, [[140, 78], [154, 58], [170, 50], [182, 58], [180, 74], [166, 84]], F, { rimW: 2 });
  part(ctx, [[170, 54], [188, 60], [194, 74], [184, 78], [176, 70]], F, { rimW: 1.6 });
  part(ctx, [[184, 76], [188, 92], [180, 92], [180, 78]], TRIPLE('#6E604E', '#4E4234', '#2E261C'), { rimW: 0.8 }); // beard
  // the great ridged horns sweeping back
  ctx.lineCap = 'round';
  ctx.strokeStyle = HORN.mid; ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(170, 52); ctx.bezierCurveTo(160, 16, 120, 10, 104, 34); ctx.stroke();
  ctx.strokeStyle = HORN.lit; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(168, 48); ctx.bezierCurveTo(158, 18, 122, 12, 106, 32); ctx.stroke();
  ctx.strokeStyle = rgba(HORN.shade, 0.9); ctx.lineWidth = 1.6; ctx.beginPath(); for (const t of [0.15, 0.27, 0.39, 0.51, 0.63, 0.75]) { const x = 170 + (104 - 170) * t, y = 52 - Math.sin(Math.PI * t) * 34 - t * 18 + 4; ctx.moveTo(x - 4, y - 3); ctx.lineTo(x + 4, y + 3); } ctx.stroke();
  eye(ctx, 176, 62, 2.2);
});

registerCreature('gecko', (ctx) => {
  // flat on a whitewashed wall in the sun, seen from above
  smooth(ctx, [[18, 20, 1], [206, 20, 1], [206, 160, 1], [18, 160, 1]]); ctx.fillStyle = PATCH.wall[1]; ctx.fill();
  ctx.strokeStyle = rgba('#C8BEA8', 0.6); ctx.lineWidth = 1.2; ctx.beginPath(); for (const [x, y, w] of [[40, 40, 40], [130, 60, 50], [60, 120, 36], [150, 136, 30]]) { ctx.moveTo(x, y); ctx.quadraticCurveTo(x + w / 2, y - 2, x + w, y + 1); } ctx.stroke();
  smooth(ctx, [[18, 146, 1], [206, 142, 1], [206, 176, 1], [18, 176, 1]]); ctx.fillStyle = '#5A9ADA'; ctx.fill(); // the blue dado
  const G = TRIPLE('#E8D8A8', '#C0A870', '#806A40');
  ctx.lineCap = 'round';
  curve(ctx, G.mid, 10, 72, 96, 50, 120, 32, 104); curve(ctx, G.mid, 6, 32, 104, 24, 94, 30, 86);
  for (const [x0, y0, x1, y1, x2, y2] of [[82, 82, 70, 64, 58, 62], [134, 80, 148, 62, 162, 58], [84, 104, 70, 118, 60, 130], [130, 104, 146, 118, 156, 132]]) {
    curve(ctx, G.mid, 6, x0, y0, x1, y1, x2, y2);
    for (const d of [-0.6, 0, 0.6]) { const a = Math.atan2(y2 - y1, x2 - x1) + d; blob(ctx, x2 + Math.cos(a) * 6, y2 + Math.sin(a) * 6, 2.4, 2.4, G, { rimW: 0.6 }); }
  }
  part(ctx, [[70, 92], [82, 80], [110, 76], [138, 80], [150, 92], [138, 104], [110, 108], [82, 104]], G, { rimW: 2 });
  part(ctx, [[146, 84], [160, 78], [182, 82], [190, 92], [182, 102], [160, 106], [146, 100]], G, { rimW: 1.8 });
  ctx.fillStyle = rgba('#806A40', 0.55); for (const [x, y] of [[90, 90], [104, 86], [118, 92], [132, 88], [100, 98], [124, 100]]) { ell2(ctx, x, y, 2.4, 2); ctx.fill(); }
  for (const y of [84, 100]) { eye(ctx, 174, y, 2.8, '#3A2A10'); ctx.fillStyle = '#14100E'; ctx.fillRect(173.4, y - 2.4, 1.2, 4.8); }
});

registerCreature('octopus', (ctx) => {
  seaPatch(ctx);
  part(ctx, [[30, 150], [44, 126], [100, 120], [150, 124], [190, 132], [198, 150]], TRIPLE('#B8B0A0', '#8A8274', '#5E584C'), { rimW: 2 }); // a cove rock in the shallows
  const O = TRIPLE('#F6A07A', '#D8603A', '#8A3020');
  ctx.lineCap = 'round';
  for (const [x0, cx, cy, x1, y1] of [[86, 54, 120, 40, 104], [98, 76, 140, 58, 140], [112, 112, 146, 96, 150], [126, 150, 146, 164, 140], [138, 176, 132, 188, 114], [144, 186, 108, 176, 96]]) {
    curve(ctx, O.mid, 9, x0, 112, cx, cy, x1, y1); curve(ctx, O.lit, 2.4, x0 - 2, 110, cx - 2, cy - 3, x1, y1 - 2);
    ctx.fillStyle = rgba('#FFE0C8', 0.9); for (const t of [0.35, 0.55, 0.75]) { const x = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * cx + t * t * x1, y = (1 - t) * (1 - t) * 116 + 2 * (1 - t) * t * (cy + 3) + t * t * (y1 + 3); ell2(ctx, x, y, 1.8, 1.8); ctx.fill(); }
  }
  part(ctx, [[84, 112], [82, 84], [96, 62], [118, 56], [140, 66], [146, 90], [140, 114], [110, 120]], O, { rimW: 2.4 });
  for (const x of [104, 132]) { blob(ctx, x, 100, 6, 5, TRIPLE('#FFE6A8', '#F2C46A', '#B88A3A'), { rimW: 1 }); ctx.fillStyle = '#14100E'; ctx.fillRect(x - 4, 99.4, 8, 1.6); }
  ctx.fillStyle = rgba('#8A3020', 0.45); for (const [x, y] of [[100, 74], [118, 68], [128, 82], [110, 86]]) { ell2(ctx, x, y, 3, 2.4); ctx.fill(); }
  ripples(ctx, [[24, 44, 0, false], [176, 204, 1, true], [60, 80, -2, false]]);
});

registerCreature('cicada', (ctx) => {
  smooth(ctx, [[18, 30, 1], [206, 24, 1], [206, 150, 1], [18, 156, 1]]); ctx.fillStyle = '#BFE0EA'; ctx.fill(); // a slice of noon sky
  ctx.fillStyle = '#D8EEF2'; smooth(ctx, [[18, 30, 1], [206, 24, 1], [206, 60, 1], [18, 66, 1]]); ctx.fill();
  part(ctx, [[18, 108, 1], [60, 102], [120, 96], [206, 88, 1], [206, 102, 1], [120, 110], [18, 122, 1]], TRIPLE('#B89A78', '#8A6E50', '#5A4632'), { rimW: 1.6 }); // a pine branch
  for (const [x, y, a] of [[40, 104, -1.2], [70, 100, -1], [160, 92, -1.4], [184, 88, -1.1], [52, 114, 1.2], [176, 100, 1]]) for (let i = -2; i <= 2; i++) { const r = a + i * 0.16; curve(ctx, '#4E7A3A', 1.6, x, y, x + Math.cos(r) * 10, y + Math.sin(r) * 10, x + Math.cos(r) * 22, y + Math.sin(r) * 22); }
  const B = TRIPLE('#8AA070', '#5E7448', '#384628');
  ctx.save(); ctx.translate(112, 84); ctx.scale(1.3, 1.3); ctx.rotate(-0.06); ctx.translate(-122, -86);
  // the wings: clear panes held roof-wise, veined, the branch seen through them
  part(ctx, [[86, 92], [100, 72], [150, 62], [186, 68], [170, 80], [110, 92]], TRIPLE('#F4FAFA', '#DCEEF0', '#A8C4CC'), { rimW: 1.4, litAlpha: 0.1 });
  ctx.strokeStyle = rgba('#5E7448', 0.75); ctx.lineWidth = 1.1; ctx.beginPath(); ctx.moveTo(92, 88); ctx.quadraticCurveTo(140, 70, 184, 68); for (const x of [120, 142, 162]) { ctx.moveTo(x, 80 - (x - 120) * 0.2); ctx.lineTo(x + 10, 68 - (x - 120) * 0.04); } ctx.stroke();
  part(ctx, [[70, 96], [78, 84], [100, 78], [124, 82], [130, 92], [104, 98]], B, { rimW: 1.8 });
  part(ctx, [[58, 92], [62, 82], [76, 80], [82, 92], [70, 98]], B, { rimW: 1.6 });
  for (const y of [82, 94]) blob(ctx, 62, y, 3.6, 3.6, TRIPLE('#C8B08A', '#8A6E4A', '#4E3A22'), { rimW: 0.6 });
  for (const x of [78, 92, 106]) curve(ctx, '#384628', 1.8, x, 96, x - 2, 102, x - 4, 104);
  ctx.restore();
  // the chorus: short sound marks rising off the branch, in rows
  ctx.strokeStyle = rgba('#5E7448', 0.6); ctx.lineWidth = 1.8;
  for (const [x, y] of [[40, 70], [52, 54], [150, 40], [170, 52], [190, 38]]) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 6, y - 4); ctx.lineTo(x + 12, y); ctx.lineTo(x + 18, y - 4); ctx.stroke(); }
});

registerCreature('white_stork', (ctx) => {
  smooth(ctx, [[18, 120, 1], [206, 116, 1], [206, 176, 1], [18, 176, 1]]); ctx.fillStyle = '#D8A070'; ctx.fill(); // the ochre rampart top
  ctx.fillStyle = '#C08858'; smooth(ctx, [[18, 140, 1], [206, 138, 1], [206, 176, 1], [18, 176, 1]]); ctx.fill();
  // the nest: a broad crown of sticks on the wall
  part(ctx, [[40, 124], [52, 106], [112, 100], [176, 106], [186, 124], [112, 132]], TRIPLE('#B89870', '#8A6E4A', '#5A462C'), { rimW: 2 });
  ctx.strokeStyle = rgba('#5A462C', 0.8); ctx.lineWidth = 2; ctx.beginPath(); for (let i = 0; i < 14; i++) { const x = 46 + i * 10; ctx.moveTo(x, 104 + (i % 3) * 6); ctx.lineTo(x + 18, 110 + ((i + 1) % 3) * 6); } ctx.stroke();
  const W = TRIPLE('#FFFFFF', '#F2F2F0', '#C0C4CE'), K = TRIPLE('#4A4A58', '#1E1E26', '#0A0A10'), R = TRIPLE('#F67A5A', '#E04A2A', '#902A14');
  for (const x of [104, 118]) line(ctx, R.mid, 3, [[x, 90], [x, 106]]);
  part(ctx, [[62, 70], [76, 54], [110, 50], [136, 58], [140, 78], [120, 92], [84, 90]], W, { rimW: 2.2 });
  part(ctx, [[54, 80], [70, 64], [112, 64], [130, 82], [100, 92], [70, 90]], K, { rimW: 1.8 }); // the black flight feathers
  part(ctx, [[66, 70], [82, 58], [112, 56], [116, 68], [84, 72]], W, { rimW: 1.4 });
  part(ctx, [[124, 60], [128, 36], [140, 22], [156, 22], [162, 32], [150, 40], [142, 62]], W, { rimW: 2 });
  part(ctx, [[158, 26], [194, 40], [192, 44], [158, 34]], R, { rimW: 1.2 }); // the long red bill
  eye(ctx, 150, 28, 2, '#14100E'); ctx.fillStyle = rgba('#1E1E26', 0.7); ell2(ctx, 150, 28, 3.6, 3); ctx.fill(); eye(ctx, 150, 28, 1.6);
});

registerCreature('camel', (ctx) => {
  patch(ctx, 'dune');
  const C = TRIPLE('#E8C090', '#C09060', '#7E5A36');
  for (const [x, far] of [[60, 1], [74, 0], [132, 1], [146, 0]]) { part(ctx, [[x - 5, 96], [x + 5, 96], [x + 3.4, 120], [x + 4, 138], [x - 4, 138], [x - 3.4, 120]], far ? TRIPLE('#B08458', '#8A6440', '#5A4026') : C, { rimW: 1.2 }); blob(ctx, x, 138, 6, 2.6, far ? TRIPLE('#B08458', '#8A6440', '#5A4026') : C, { rimW: 0.8 }); }
  part(ctx, [[46, 88], [50, 70], [80, 64], [96, 36], [116, 34], [130, 60], [154, 66], [160, 86], [140, 102], [60, 102]], C, { rimW: 2.4 }); // body and the single hump
  curve(ctx, C.shade, 3, 48, 80, 40, 92, 42, 104);
  // the long neck dipping then rising, the head held high
  part(ctx, [[146, 72], [162, 84], [174, 74], [178, 46], [186, 36], [196, 40], [190, 52], [186, 80], [168, 100], [150, 92]], C, { rimW: 2 });
  part(ctx, [[176, 40], [190, 32], [204, 38], [204, 48], [192, 50], [182, 48]], C, { rimW: 1.6 });
  part(ctx, [[180, 34], [182, 26], [186, 32]], C, { rimW: 0.8 });
  eye(ctx, 190, 38, 2); ctx.strokeStyle = rgba('#5A4026', 0.8); ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(186, 35); ctx.lineTo(194, 35); ctx.stroke(); // heavy lashes
  ctx.strokeStyle = rgba('#5A4026', 0.7); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(198, 46); ctx.lineTo(204, 46); ctx.stroke();
  // a striped saddle blanket over the hump
  part(ctx, [[84, 66], [96, 50], [120, 48], [134, 64], [128, 82], [92, 84]], TRIPLE('#E84A4A', '#C8283C', '#7A1420'), { rimW: 1.6 });
  ctx.save(); smooth(ctx, [[84, 66], [96, 50], [120, 48], [134, 64], [128, 82], [92, 84]]); ctx.clip();
  for (const [y, c] of [[58, '#F2C23E'], [66, '#2F62B8'], [74, '#F2C23E']]) { ctx.fillStyle = c; ctx.fillRect(80, y, 60, 2.6); }
  ctx.restore();
  tufts(ctx, 'dune', [40, 184]);
});
