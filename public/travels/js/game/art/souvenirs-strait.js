// ═══════════════════════════════════════════════
// ART · SOUVENIRS (strait batch). One writer. Registers through the ./souvenirs.js
// kit (H owns the blank, band, lettering and baking). §9, gate-1 order 16:
// Málaga, Nerja, Larache, New York, Paris as matte enamel reliefs, original
// vectors in master A (320×256, picture inside x 14–306, y 60–241), one dominant
// shape at about 60% of the picture height, anything under 5 A behind !a.small.
// Light from the upper left (§2); no reflection arcs, glints or glow. New York's
// lit windows are flat warm enamel, not painted light.
// ═══════════════════════════════════════════════
import { registerSouvenir, KIT, mix } from './souvenirs.js';

const { PAPER, rr, poly, smooth, lit, form, vfill, ridge, foamStrokes, rgba } = KIT;
const TAU = Math.PI * 2;

// ── small local helpers (strait batch only) ──
/** A soft contact shadow: a dark ellipse fading out. */
function contact(ctx, x, y, rx, ry, alpha = 0.35, col = '#1B2A3A') {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, ry / rx);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
  g.addColorStop(0, rgba(col, alpha)); g.addColorStop(1, rgba(col, 0));
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(0, 0, rx, 0, TAU); ctx.fill();
  ctx.restore();
}
/** A horizontal soft shade band (where a form sits on the ground or a wall meets the hill). */
function seat(ctx, x, y, w, h = 7, col = '#3A2414', alpha = 0.38) {
  const g = ctx.createLinearGradient(0, y - 1, 0, y + h);
  g.addColorStop(0, rgba(col, alpha)); g.addColorStop(1, rgba(col, 0));
  ctx.fillStyle = g;
  ctx.fillRect(x, y - 1, w, h + 1);
}
/** A battlemented block: front face with a slim shaded return on the right, merlons on top. */
function keep(ctx, a, x, top, w, base, { side = 6, tones, merlon = 6, gap = 4, mh = 6, rise = 3 } = {}) {
  const [l, m, d] = tones;
  // right return (the face turned away from the light)
  ctx.beginPath(); ctx.moveTo(x + w, top); ctx.lineTo(x + w + side, top + rise); ctx.lineTo(x + w + side, base); ctx.lineTo(x + w, base); ctx.closePath();
  ctx.fillStyle = lit(ctx, x + w, top, x + w + side, base, [mix(d, m, 0.4), d, mix(d, '#3A1E10', 0.3)]);
  ctx.fill();
  // merlons along the top of both faces
  const n = Math.max(1, Math.floor((w + gap) / (merlon + gap)));
  const span = n * merlon + (n - 1) * gap, x0 = x + (w - span) / 2;
  for (let i = 0; i < n; i++) {
    ctx.beginPath(); ctx.rect(x0 + i * (merlon + gap), top - mh, merlon, mh + 1);
    ctx.fillStyle = i === 0 ? l : mix(l, m, 0.5); ctx.fill();
  }
  if (side > 3) { ctx.fillStyle = mix(d, '#3A1E10', 0.15); ctx.fillRect(x + w + 1, top - mh + rise, side - 2, mh); }
  // front face
  ctx.beginPath(); ctx.rect(x, top, w, base - top);
  form(ctx, [x, top, w, base - top], tones, { ret: Math.min(8, (base - top) * 0.25) });
  // the coping line under the merlons
  if (!a.small) { ctx.fillStyle = rgba('#FFF2D6', 0.55); ctx.fillRect(x, top, w, 1.6); }
}
/** A horseshoe-arched opening (window or door), dark inside. */
function horseshoe(ctx, x, y, w, h, col = '#5A3420') {
  const r = w / 2;
  ctx.beginPath();
  ctx.moveTo(x - r * 0.8, y + h);
  ctx.lineTo(x - r * 0.8, y + r * 1.6);
  ctx.arc(x, y + r, r, Math.PI - Math.asin(0.6), TAU + Math.asin(0.6));
  ctx.lineTo(x + r * 0.8, y + h);
  ctx.closePath();
  ctx.fillStyle = col; ctx.fill();
}
/** A cluster of rounded bushes along a line (matte, lit from the upper left). */
function bushes(ctx, pts, tones) {
  for (const [x, y, rad] of pts) {
    ctx.beginPath(); ctx.arc(x, y, rad, 0, TAU);
    ctx.fillStyle = lit(ctx, x - rad, y - rad, x + rad, y + rad, tones);
    ctx.fill();
  }
}
/** A slim cypress, lit on the left. */
function cypress(ctx, x, base, h, w = 8) {
  ctx.beginPath();
  ctx.moveTo(x, base - h);
  ctx.bezierCurveTo(x + w * 0.9, base - h * 0.62, x + w * 0.8, base - h * 0.15, x + w * 0.35, base);
  ctx.lineTo(x - w * 0.35, base);
  ctx.bezierCurveTo(x - w * 0.8, base - h * 0.15, x - w * 0.9, base - h * 0.62, x, base - h);
  ctx.closePath();
  ctx.fillStyle = lit(ctx, x - w, base - h, x + w, base, ['#4F8A48', '#2F6435', '#1C4027']);
  ctx.fill();
}
/** A grilled sardine along an angle, head towards +x of its own frame. */
function sardine(ctx, a, x, y, len, ang) {
  ctx.save();
  ctx.translate(x, y); ctx.rotate(ang);
  const h = len * 0.2;
  // tail fork
  ctx.beginPath();
  ctx.moveTo(-len * 0.4, 0); ctx.lineTo(-len * 0.56, -h * 0.75); ctx.quadraticCurveTo(-len * 0.5, 0, -len * 0.56, h * 0.75); ctx.closePath();
  ctx.fillStyle = '#5E6E7C'; ctx.fill();
  // body: dark blue back, silver flank, cream belly, grill-browned
  ctx.beginPath();
  ctx.moveTo(len * 0.5, h * 0.05);
  ctx.bezierCurveTo(len * 0.42, -h * 0.75, len * 0.05, -h * 0.62, -len * 0.42, -h * 0.12);
  ctx.lineTo(-len * 0.42, h * 0.12);
  ctx.bezierCurveTo(len * 0.05, h * 0.68, len * 0.42, h * 0.62, len * 0.5, h * 0.05);
  ctx.closePath();
  const g = ctx.createLinearGradient(0, -h * 0.6, 0, h * 0.6);
  g.addColorStop(0, '#3B5872'); g.addColorStop(0.38, '#9DB0BC'); g.addColorStop(0.62, '#C9C6B6'); g.addColorStop(1, '#8C7A62');
  ctx.fillStyle = g; ctx.fill();
  // head darker, grilled
  ctx.save(); ctx.clip();
  ctx.fillStyle = rgba('#6B4A2C', 0.45); ctx.fillRect(len * 0.28, -h, len * 0.3, h * 2);
  if (!a.small) { // grill bars and the eye
    ctx.strokeStyle = rgba('#3E2A18', 0.55); ctx.lineWidth = len * 0.035;
    for (let k = -2; k <= 2; k++) { ctx.beginPath(); ctx.moveTo(k * len * 0.14 - h * 0.4, -h); ctx.lineTo(k * len * 0.14 + h * 0.4, h); ctx.stroke(); }
  }
  ctx.restore();
  if (!a.small) { ctx.beginPath(); ctx.arc(len * 0.36, -h * 0.08, len * 0.035, 0, TAU); ctx.fillStyle = '#1E2630'; ctx.fill(); }
  ctx.restore();
}
/** A bunch of grapes hanging from (x, y), with a vine leaf; berries modelled, matte. */
function grapes(ctx, a, x, y, s, r) {
  // the vine leaf behind, tilted up and left
  ctx.save();
  ctx.translate(x + 4 * s, y - 2 * s); ctx.rotate(-0.5);
  const L = [[0, 0, 1], [-10, -6], [-22, -4], [-18, -14], [-26, -24], [-14, -24], [-12, -34], [-2, -28], [4, -40], [10, -28], [20, -34], [18, -22], [28, -16], [16, -10], [14, 0]].map(([px, py, h]) => [px * s, py * s, h]);
  smooth(ctx, L);
  form(ctx, [-26 * s, -40 * s, 54 * s, 40 * s], ['#8CC062', '#5E9A44', '#3B6E30']);
  if (!a.small) {
    ctx.strokeStyle = rgba('#2E5626', 0.6); ctx.lineWidth = 1.2 * s;
    for (const [ex, ey] of [[-20, -10], [-10, -28], [4, -34], [18, -24], [20, -8]]) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(ex * s * 0.8, ey * s * 0.8); ctx.stroke(); }
  }
  ctx.restore();
  // stem
  ctx.strokeStyle = '#6A4A2C'; ctx.lineWidth = 2.4 * s; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x - 2 * s, y - 8 * s); ctx.quadraticCurveTo(x + 2 * s, y - 2 * s, x, y + 4 * s); ctx.stroke();
  // berries, back rows first; rows narrow towards the tip
  const rows = [5, 5, 4, 4, 3, 2, 1];
  const br = 5.6 * s;
  for (let i = 0; i < rows.length; i++) {
    const n = rows[i], cy = y + 8 * s + i * br * 1.45;
    for (let k = 0; k < n; k++) {
      const cx = x + (k - (n - 1) / 2) * br * 1.7 + (i % 2 ? 1.2 : -0.8) * s + (r() - 0.5) * 1.4 * s;
      const rad = br * (0.94 + r() * 0.12);
      ctx.beginPath(); ctx.arc(cx, cy + (r() - 0.5) * 1.2 * s, rad, 0, TAU);
      ctx.fillStyle = lit(ctx, cx - rad, cy - rad, cx + rad, cy + rad, ['#9C5AA2', '#6E3478', '#41204E']);
      ctx.fill();
    }
  }
}

// ═══ MÁLAGA #DB831A · the Alcazaba climbing its hill in ochre, grilled sardines and grapes ═══
registerSouvenir('malaga', {
  border: '#DB831A', label: 'Málaga',
  draw(ctx, a) {
    const r = a.rnd;
    // warm southern sky, paler and warmer at the sea
    ctx.fillStyle = vfill(ctx, 60, 196, [[0, '#7FBEE0'], [0.65, '#CFE6EC'], [1, '#F6E5C2']]);
    ctx.fillRect(5, 60, 310, 140);
    // the sea and the port beyond the hill
    ctx.fillStyle = vfill(ctx, 176, 206, [[0, '#4FA6C4'], [1, '#2C7FA6']]);
    ctx.fillRect(5, 176, 310, 32);
    if (!a.small) {
      // La Farola, the white lighthouse on its jetty at the right
      ctx.fillStyle = '#C9B48C'; ctx.fillRect(258, 186, 57, 4);
      ctx.beginPath(); ctx.moveTo(281, 186); ctx.lineTo(283, 160); ctx.lineTo(289, 160); ctx.lineTo(291, 186); ctx.closePath();
      ctx.fillStyle = lit(ctx, 281, 160, 291, 186, ['#FFFDF2', '#ECE6D8', '#BFB7A6']); ctx.fill();
      ctx.fillStyle = '#3E6B78'; ctx.fillRect(282, 154, 8, 6);
      ctx.beginPath(); ctx.moveTo(281, 155); ctx.lineTo(286, 149); ctx.lineTo(291, 155); ctx.closePath(); ctx.fill();
      foamStrokes(ctx, 230, 312, 196, 5, r, [8, 16], 'rgba(255,253,242,0.7)');
    }
    // Gibralfaro: the hill, scrubby green over ochre earth, its crest behind the keep
    smooth(ctx, [[0, 212, 1], [6, 176], [40, 150], [78, 118], [118, 92], [150, 84], [184, 96], [222, 128], [252, 160], [272, 190], [280, 212, 1]]);
    form(ctx, [0, 84, 280, 128], ['#9DB36A', '#6F9150', '#4A6A3A'], { ret: 10 });
    // pines and cypresses on the slope behind the walls
    if (!a.small) {
      bushes(ctx, [[34, 160, 9], [52, 150, 7], [238, 150, 8], [254, 168, 9], [210, 120, 6]], ['#6FA057', '#477A3E', '#2D5530']);
      cypress(ctx, 226, 136, 26, 7);
      cypress(ctx, 62, 146, 22, 6);
    }
    // the Alcazaba: three rings of battlemented wall stepping up the hill, towers at the turns
    const OCH = ['#F2C27E', '#DC9A52', '#AC6A34'];
    const OCH2 = ['#E9B672', '#D08D48', '#9E5E2E'];
    // lower ring
    keep(ctx, a, 30, 164, 210, 196, { tones: OCH2, side: 0, mh: 6 });
    keep(ctx, a, 22, 148, 26, 198, { tones: OCH, side: 7 });
    keep(ctx, a, 116, 150, 28, 198, { tones: OCH, side: 7 });
    keep(ctx, a, 224, 154, 24, 198, { tones: OCH, side: 7 });
    // a band of scrub where the hill shows between the rings
    bushes(ctx, [[61, 160, 7], [70, 161, 6], [166, 159, 7], [175, 160, 6], [183, 158, 8]], ['#86AE5C', '#5C8A45', '#3A6332']);
    // middle ring
    keep(ctx, a, 66, 130, 140, 162, { tones: OCH2, side: 0 });
    keep(ctx, a, 58, 112, 26, 164, { tones: OCH, side: 7 });
    keep(ctx, a, 186, 118, 24, 164, { tones: OCH, side: 7 });
    bushes(ctx, [[100, 130, 5], [118, 129, 4], [168, 130, 5]], ['#86AE5C', '#5C8A45', '#3A6332']);
    // the upper palace ring and its tall keep
    keep(ctx, a, 104, 104, 70, 130, { tones: OCH2, side: 0 });
    keep(ctx, a, 128, 78, 30, 132, { tones: OCH, side: 9, merlon: 5, gap: 3.5 });
    // contact where each ring sits on the one below
    seat(ctx, 66, 162, 150, 6); seat(ctx, 104, 130, 80, 6); seat(ctx, 30, 196, 222, 6);
    // the gateways and windows: horseshoe arches, dark brown in shade
    horseshoe(ctx, 130, 176, 14, 22);
    horseshoe(ctx, 143, 92, 9, 14);
    if (!a.small) {
      horseshoe(ctx, 35, 158, 6, 9); horseshoe(ctx, 236, 164, 6, 9); horseshoe(ctx, 71, 122, 6, 9);
      horseshoe(ctx, 198, 128, 6, 9); horseshoe(ctx, 98, 140, 6, 9); horseshoe(ctx, 172, 140, 6, 9);
      horseshoe(ctx, 143, 112, 6, 10);
      // brick courses in the old Nasrid walls
      ctx.fillStyle = rgba('#8A4E26', 0.28);
      for (const [x, y, w] of [[30, 180, 86], [146, 182, 78], [66, 148, 120], [104, 118, 24], [160, 118, 14]]) ctx.fillRect(x, y, w, 1.4);
    }
    // the beach in front
    ctx.fillStyle = vfill(ctx, 204, 242, [[0, '#F3DDAE'], [1, '#DDBE86']]);
    ctx.beginPath(); ctx.moveTo(5, 210); ctx.quadraticCurveTo(160, 200, 315, 206); ctx.lineTo(315, 242); ctx.lineTo(5, 242); ctx.closePath(); ctx.fill();
    if (!a.small) { ctx.fillStyle = rgba('#B8935A', 0.35); for (let i = 0; i < 26; i++) { ctx.beginPath(); ctx.arc(10 + r() * 300, 214 + r() * 26, 0.8 + r() * 1.2, 0, TAU); ctx.fill(); } }
    // the espeto: a little boat full of sand, embers, and the cane skewer of sardines leaning over it
    contact(ctx, 252, 234, 52, 6, 0.35, '#4A2C14');
    ctx.beginPath();
    ctx.moveTo(204, 214); ctx.lineTo(302, 214); ctx.quadraticCurveTo(300, 230, 290, 234); ctx.lineTo(216, 234); ctx.quadraticCurveTo(206, 228, 204, 214);
    ctx.closePath();
    form(ctx, [204, 214, 98, 20], ['#3F7FB8', '#2E64A0', '#1F4677'], { ret: 4 });
    ctx.fillStyle = '#FFFDF2'; ctx.fillRect(208, 214, 92, 3.5);
    ctx.beginPath(); ctx.ellipse(253, 214, 46, 4, 0, 0, TAU); ctx.fillStyle = '#E4C892'; ctx.fill();
    ctx.beginPath(); ctx.ellipse(250, 213, 22, 2.6, 0, 0, TAU); ctx.fillStyle = '#8E3A1C'; ctx.fill();
    ctx.beginPath(); ctx.ellipse(250, 213, 12, 1.6, 0, 0, TAU); ctx.fillStyle = '#E07A2E'; ctx.fill();
    // One skewer, anchored in the sand. Space the fish so each forked tail reads.
    ctx.strokeStyle = '#A06C38'; ctx.lineWidth = a.small ? 5 : 3;
    ctx.beginPath(); ctx.moveTo(281, 214); ctx.lineTo(246, 153); ctx.stroke();
    for (let k = 0; k < 5; k++) sardine(ctx, a, 275 - k * 6, 204 - k * 10.5, 44, -0.45);
    // the grapes, hanging in the lower left
    grapes(ctx, a, 52, 174, 1, r);
  },
});

// The turned stone balusters on the Balcón de Europa.
function baluster(ctx, x, y, scale) {
  ctx.save();
  ctx.translate(x, y); ctx.scale(scale, scale);
  ctx.beginPath();
  ctx.moveTo(-6, 0);
  ctx.bezierCurveTo(-1, 10, -3, 13, -7, 21);
  ctx.quadraticCurveTo(-10, 27, -4, 32);
  ctx.lineTo(-7, 38); ctx.lineTo(7, 38); ctx.lineTo(4, 32);
  ctx.quadraticCurveTo(10, 27, 7, 21);
  ctx.bezierCurveTo(3, 13, 1, 10, 6, 0);
  ctx.closePath();
  ctx.fillStyle = lit(ctx, -7, 15, 8, 18, [PAPER, '#F1F0E3', '#91AABD']); ctx.fill();
  ctx.restore();
}

// ═══ NERJA · From the white lookout, past the Maro cascade and into the cave ═══
registerSouvenir('nerja', {
  border: '#A74922', label: 'Nerja',
  draw(ctx, a) {
    ctx.fillStyle = vfill(ctx, 60, 132, [[0, '#67BDE4'], [1, '#D4F1EE']]);
    ctx.fillRect(5, 60, 310, 76);
    ridge(ctx, [[5, 91], [29, 88], [80, 110], [104, 111], [164, 132]], 134);
    ctx.fillStyle = '#83AEB4'; ctx.fill();
    ctx.fillStyle = vfill(ctx, 132, 230, [[0, '#1F71AB'], [0.52, '#13A8BD'], [1, '#075880']]);
    ctx.fillRect(5, 132, 310, 112);
    // Pale shingle curls around a tongue of shallow water.
    ctx.beginPath(); ctx.moveTo(5, 137); ctx.lineTo(126, 142);
    ctx.bezierCurveTo(83, 148, 30, 155, 124, 181);
    ctx.lineTo(5, 224); ctx.closePath();
    ctx.strokeStyle = '#86E3D6'; ctx.lineWidth = 13; ctx.lineJoin = 'round'; ctx.stroke();
    ctx.strokeStyle = '#EEFBEB'; ctx.lineWidth = 5; ctx.stroke();
    ctx.fillStyle = '#F5D595'; ctx.fill();
    // Broken limestone ledges under a cap of scrub.
    poly(ctx, [[5, 82], [42, 90], [68, 103], [115, 106], [132, 123], [134, 143],
      [114, 146], [88, 144], [74, 157], [52, 162], [42, 174], [5, 177]]);
    form(ctx, [5, 82, 129, 95], ['#F7D18E', '#DA9861', '#955A40'], { ret: 12 });
    for (const face of [
      [[29, 93], [43, 107], [36, 130], [42, 147], [30, 171], [26, 143]],
      [[57, 103], [80, 108], [71, 132], [77, 145], [52, 162], [61, 133]],
      [[107, 112], [127, 119], [134, 143], [114, 146], [119, 134]],
    ]) { poly(ctx, face); ctx.fillStyle = '#A26949'; ctx.fill(); }
    smooth(ctx, [[0, 77, 1], [31, 73], [52, 85], [64, 97], [94, 88], [113, 99],
      [134, 104], [131, 121], [113, 115], [94, 111], [85, 121], [64, 112],
      [55, 122], [44, 103], [31, 109], [19, 99], [0, 114, 1]]);
    form(ctx, [5, 76, 123, 46], ['#AFC95E', '#65964A', '#30643C']);
    if (!a.small) {
      smooth(ctx, [[90, 111, 1], [99, 109], [100, 127], [106, 149, 1], [89, 149, 1], [93, 133]]);
      form(ctx, [90, 109, 16, 40], [PAPER, '#DAF6F4', '#99DBE5']);
      foamStrokes(ctx, 85, 113, 148, 7, a.rnd, [7, 14]);
      // A little ochre kayak just off the falls.
      ctx.save(); ctx.translate(-4, -10);
      contact(ctx, 163, 162, 29, 4);
      smooth(ctx, [[137, 159, 1], [157, 153], [186, 155, 1], [175, 162], [147, 164]]);
      form(ctx, [137, 154, 49, 10], ['#FFDA52', '#FC992D', '#AE471C']);
      ctx.fillStyle = '#193A4C'; rr(ctx, 155, 154, 12, 5, 2.5); ctx.fill();
      ctx.strokeStyle = '#394857'; ctx.lineWidth = 2;
      poly(ctx, [[151, 149], [170, 164]], false); ctx.stroke(); ctx.restore();
    }
    // A cutaway of the Cueva de Nerja. Fluted columns frame the dark chamber.
    ctx.beginPath(); ctx.moveTo(191, 246);
    ctx.bezierCurveTo(224, 183, 184, 149, 214, 110);
    ctx.quadraticCurveTo(228, 88, 257, 77);
    ctx.lineTo(268, 57); ctx.lineTo(318, 57); ctx.lineTo(318, 246); ctx.closePath();
    form(ctx, [192, 60, 123, 182], ['#E3A265', '#9C5944', '#542F39']);
    smooth(ctx, [[209, 243, 1], [229, 177], [218, 151], [234, 104], [274, 99],
      [306, 116], [319, 133], [318, 244, 1]]);
    form(ctx, [218, 90, 96, 150], ['#693E39', '#281E32', '#472535']);
    for (const [x, y, w, h] of [[231, 117, 12, 32], [243, 103, 19, 60], [260, 95, 16, 34],
      [274, 94, 23, 46], [292, 99, 14, 73], [304, 101, 23, 39]]) {
      smooth(ctx, [[x - w / 2, y, 1], [x + w / 2, y - 3, 1], [x + 3, y + h * 0.6],
        [x, y + h, 1], [x - 4, y + h * 0.4]]);
      form(ctx, [x - w / 2, y, w, h], ['#C37A49', '#965339', '#572F32']);
    }
    smooth(ctx, [[221, 126, 1], [244, 94], [276, 82], [315, 95, 1], [315, 120, 1],
      [303, 113], [295, 120], [287, 108], [278, 115], [268, 105], [257, 115],
      [250, 113], [238, 126], [233, 121]]);
    form(ctx, [221, 82, 94, 45], ['#E5A360', '#BE7549', '#99543C']);
    ridge(ctx, [[202, 222], [225, 191], [236, 203], [248, 175], [256, 210],
      [271, 191], [282, 204], [301, 154], [316, 172]], 244);
    form(ctx, [202, 154, 114, 90], ['#DA905A', '#A65E3D', '#603235']);
    // Rail turns away on the right. Its openings keep the sea visible.
    const stone = [PAPER, '#E8E9DD', '#99B0BF'];
    for (let i = 0; i < 8; i++) baluster(ctx, 17 + 21 * i, 190, 1);
    for (let i = 1; i <= 4; i++) baluster(ctx, 184 + 17 * i, 190 - i * 4, 1 - i * 0.06);
    poly(ctx, [[5, 225], [185, 225], [271, 194], [315, 231], [315, 243], [5, 243]]);
    form(ctx, [5, 210, 260, 34], stone);
    poly(ctx, [[5, 232], [185, 232], [271, 201], [315, 233], [315, 243], [5, 243]]);
    ctx.fillStyle = '#B5C6CB'; ctx.fill();
    poly(ctx, [[5, 180], [182, 180], [265, 163], [265, 173], [182, 194], [5, 194]]);
    form(ctx, [5, 178, 210, 18], stone);
    for (const [x, y, w, h] of [[262, 158, 18, 47], [182, 172, 29, 64]]) {
      rr(ctx, x - w / 2, y, w, h, 2);
      form(ctx, [x - w / 2, y, w, h], stone);
      rr(ctx, x - w * 0.67, y - 3, w * 1.34, 9, 2);
      form(ctx, [x - w * 0.67, y - 3, w * 1.34, 9], stone);
      seat(ctx, x - w / 2, y + 6, w, 5, '#345879');
      ctx.beginPath(); ctx.arc(x, y - 3 - w * 0.3, w * 0.32, 0, TAU);
      form(ctx, [x - w * 0.32, y - 3 - w * 0.6, w * 0.64, w * 0.6], stone);
    }
  },
});

// Two street memories, a little saloon on the quay and a checker cab on the avenue.
function sedan(ctx, a, x, y, scale, taxi = false) {
  ctx.save(); ctx.translate(x, y); ctx.scale(scale, scale);
  const paint = taxi ? ['#FFDC50', '#FFB91D', '#DA701A'] : ['#FF8260', '#D54330', '#902430'];
  contact(ctx, 65, 0, 72, 8, 0.65);
  smooth(ctx, [[0, -10], [2, -28], [24, -30, 1], [36, -47], [43, -50], [75, -50],
    [84, -48], [102, -30, 1], [130, -27], [135, -20], [134, -7], [2, -7, 1]]);
  form(ctx, [0, -50, 135, 43], paint, { ret: 8 });
  ctx.fillStyle = '#23334A';
  poly(ctx, [[31, -30], [42, -45], [56, -45], [56, -30]]); ctx.fill();
  poly(ctx, [[61, -45], [80, -45], [95, -30], [61, -30]]); ctx.fill();
  if (taxi) {
    ctx.fillStyle = '#14243B'; rr(ctx, 44, -60, 31, 11, 3); ctx.fill();
    ctx.fillStyle = '#FFE098'; ctx.fillRect(48, -57, 23, 6);
    for (let i = 0; i < 10; i++) {
      ctx.fillStyle = '#302942'; ctx.fillRect(40 + i * 5, -26 + (i % 2) * 5, 5, 5);
    }
  }
  if (!a.small) {
    ctx.fillStyle = '#FFEABA'; rr(ctx, 124, -23, 9, 8, 2); ctx.fill();
    ctx.fillStyle = '#9B2432'; ctx.fillRect(2, -23, 7, 8);
    ctx.fillStyle = '#A9BCBD'; ctx.fillRect(124, -13, 13, 6); ctx.fillRect(0, -13, 12, 6);
  }
  for (const wx of [24, 108]) {
    ctx.beginPath(); ctx.arc(wx, -10, 12, 0, TAU); ctx.fillStyle = '#131F32'; ctx.fill();
    ctx.beginPath(); ctx.arc(wx, -10, 6, 0, TAU); ctx.fillStyle = '#A1B5BE'; ctx.fill();
  }
  ctx.restore();
}

function fishingBoat(ctx, a, x, y, scale, hull) {
  ctx.save(); ctx.translate(x, y); ctx.scale(scale, scale);
  contact(ctx, 43, 1, 52, 6, 0.6);
  ctx.fillStyle = '#343952'; ctx.fillRect(47, -54, 5, 41);
  if (!a.small) {
    ctx.lineWidth = 1.6; ctx.strokeStyle = '#394662';
    poly(ctx, [[6, -17], [49, -50], [81, -15]], false); ctx.stroke();
    ctx.fillStyle = '#D54133'; poly(ctx, [[50, -56], [68, -51], [50, -46]]); ctx.fill();
  }
  rr(ctx, 22, -35, 26, 24, 2);
  form(ctx, [22, -35, 26, 24], [PAPER, '#EADFC2', '#AB9587']);
  ctx.fillStyle = '#213955'; ctx.fillRect(19, -36, 32, 4);
  ctx.fillRect(25, -29, 8, 9); ctx.fillRect(36, -29, 8, 9);
  smooth(ctx, [[0, -19, 1], [55, -14], [91, -25, 1], [80, 0], [12, 0], [4, -4]]);
  form(ctx, [0, -22, 91, 24], hull, { ret: 5 });
  ctx.strokeStyle = '#FBE6B7'; ctx.lineWidth = 3.5;
  ctx.beginPath(); ctx.moveTo(1, -17); ctx.quadraticCurveTo(52, -10, 90, -23); ctx.stroke();
  if (!a.small) {
    ctx.strokeStyle = '#252D3A'; ctx.lineWidth = 3;
    for (const cx of [24, 60]) { ctx.beginPath(); ctx.arc(cx, -13, 4.5, 0, TAU); ctx.stroke(); }
  }
  ctx.restore();
}

// ═══ LARACHE · Sunset on the Loukkos, white terraces behind the harbour wall ═══
registerSouvenir('larache', {
  border: '#294889', label: 'Larache',
  draw(ctx, a) {
    ctx.fillStyle = vfill(ctx, 60, 156, [[0, '#80B9D8'], [0.58, '#F0C29B'], [1, '#FF985D']]);
    ctx.fillRect(5, 60, 310, 100);
    ctx.beginPath(); ctx.arc(48, 119, 23, 0, TAU); ctx.fillStyle = '#FFE29B'; ctx.fill();
    ctx.fillStyle = vfill(ctx, 153, 242, [[0, '#358FAE'], [1, '#134775']]);
    ctx.fillRect(5, 153, 310, 90);
    if (!a.small) {
      ctx.fillStyle = '#69B2C1';
      for (let i = 0; i < 24; i++) ctx.fillRect(8 + a.rnd() * 183, 163 + a.rnd() * 78, 8 + a.rnd() * 15, 2);
    }
    // Whitewash, blue shutters and the square minaret with its smaller lantern.
    const house = (x, y, w, h, windows = true) => {
      ctx.fillStyle = '#8298AD'; ctx.fillRect(x + w - 1, y + 3, 9, h);
      ctx.fillStyle = lit(ctx, x, y, x + w, y + h, [PAPER, '#F8EBD3', '#C8C6BF']);
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = PAPER; ctx.fillRect(x - 1, y - 2, w + 2, 5);
      seat(ctx, x, y + 4, w, 5, '#3D5277', 0.26);
      ctx.fillStyle = '#235882';
      if (windows) for (let j = x + 6; j < x + w - 6; j += 13) ctx.fillRect(j, y + 9, 6, 9);
    };
    for (const block of [[103, 124, 31, 30], [135, 110, 39, 39], [181, 95, 42, 52],
      [231, 103, 28, 47], [262, 89, 50, 80]]) house(...block);
    house(207, 83, 24, 60, false);
    ctx.fillStyle = '#177675'; ctx.fillRect(205, 80, 28, 6);
    ctx.fillStyle = '#FCEAD1'; ctx.fillRect(213, 72, 12, 8);
    poly(ctx, [[211, 73], [219, 65], [227, 73]]); ctx.fillStyle = '#197967'; ctx.fill();
    horseshoe(ctx, 219, 91, 11, 19, '#1A5263');
    for (const block of [[152, 130, 37, 29], [191, 120, 32, 45], [227, 127, 44, 36],
      [269, 114, 37, 55]]) house(...block);
    if (!a.small) {
      ctx.fillStyle = '#6F5860'; ctx.fillRect(274, 67, 2, 23);
      ctx.fillStyle = '#C6313B'; ctx.fillRect(276, 67, 24, 15);
      ctx.strokeStyle = '#105644'; ctx.lineWidth = 1.5;
      poly(ctx, [[288, 69], [291, 79], [283, 73], [293, 73], [285, 79]]); ctx.stroke();
    }
    // Foreshortened curtain wall, between the bastion and the sea gate.
    const clay = ['#F0BB70', '#CD8546', '#935337'];
    poly(ctx, [[92, 133], [242, 158], [241, 203], [87, 168]]);
    form(ctx, [87, 133, 155, 70], clay, { ret: 10 });
    if (!a.small) {
      for (let i = 0; i < 11; i++) {
        ctx.fillStyle = '#CC8849'; ctx.fillRect(118 + i * 11, 132 + i * 1.85, 7, 8);
        ctx.fillStyle = '#82452E'; ctx.fillRect(120 + i * 11, 147 + i * 1.85, 3, 5);
      }
    }
    keep(ctx, a, 85, 131, 35, 166, { tones: clay });
    keep(ctx, a, 228, 152, 87, 198, { tones: clay });
    horseshoe(ctx, 265, 159, 36, 39, '#F5C479');
    horseshoe(ctx, 265, 165, 24, 34, '#473439');
    poly(ctx, [[315, 191], [244, 191], [139, 242], [315, 242]]);
    form(ctx, [152, 191, 158, 51], ['#FFE1AA', '#E5B980', '#B08663']);
    fishingBoat(ctx, a, 18, 190, 0.69, ['#5ACCC7', '#0E747C', '#124362']);
    fishingBoat(ctx, a, 64, 231, 0.94, ['#FC7354', '#C6392A', '#722531']);
    if (!a.small) {
      sedan(ctx, a, 198, 234, 0.66);
      ctx.strokeStyle = '#275274'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(280, 200); ctx.quadraticCurveTo(298, 200, 297, 219); ctx.stroke();
      ctx.fillStyle = '#275274'; poly(ctx, [[289, 215], [304, 215], [297, 226]]); ctx.fill();
    }
  },
});

// Manhattan · stagger the setbacks and lit offices against the last violet light.
registerSouvenir('new_york', {
  border: '#203C78', label: 'New York',
  draw(ctx, a) {
    ctx.fillStyle = vfill(ctx, 60, 182, [[0, '#132455'], [.55, '#514C91'], [1, '#EE8374']]);
    ctx.fillRect(5, 60, 310, 130);
    ctx.beginPath(); ctx.arc(61, 96, 19, 0, TAU); ctx.fillStyle = '#FFE6A0'; ctx.fill();
    for (let x = 5; x < 315; x += 17) {
      ctx.fillStyle = '#514573'; ctx.fillRect(x, 125 + a.rnd() * 36, 18, 66);
    }
    const block = (x, top, w, base = 190) => {
      ctx.fillStyle = lit(ctx, x, top, x + w, base, ['#41639A', '#223867', '#101B39']);
      ctx.fillRect(x, top, w, base - top);
      ctx.fillStyle = '#151F42'; ctx.fillRect(x + w - 7, top, 7, base - top);
      const pitch = a.small ? 12 : 9;
      for (let y = top + 5; y < base - 5; y += pitch) {
        for (let j = x + 4; j <= x + w - 14; j += pitch) {
          ctx.fillStyle = a.rnd() < .35 ? '#435687' : a.rnd() < .5 ? '#FFB64B' : '#FFE396';
          ctx.fillRect(j, y, pitch - 4, pitch - 4);
        }
      }
    };
    block(4, 118, 37); block(38, 148, 35); block(72, 126, 45);
    block(81, 113, 26, 127); block(181, 142, 34);
    // Empire State Building mast, lantern, setbacks and vertical piers.
    ctx.fillStyle = '#FFD387'; ctx.fillRect(147, 66, 4, 27);
    ctx.fillStyle = '#EF7454'; ctx.fillRect(142, 83, 14, 19);
    block(136, 94, 26, 109); block(129, 107, 40, 142); block(120, 138, 58);
    for (const x of [132, 161]) {
      ctx.fillStyle = '#7694B5'; ctx.fillRect(x, 108, 5, 65);
    }
    // Chrysler's terraced crown.
    ctx.fillStyle = '#BFD3DC'; ctx.fillRect(232, 78, 3, 42);
    for (let i = 0; i < 4; i++) {
      ctx.beginPath(); ctx.arc(234, 103 + i * 9, 9 + i * 4, Math.PI, TAU);
      ctx.fillStyle = i % 2 ? '#91B5D1' : '#DAE2DC'; ctx.fill();
      if (!a.small) {
        poly(ctx, [[230, 103 + i * 6], [234, 96 + i * 5], [238, 103 + i * 6]]);
        ctx.fillStyle = '#294371'; ctx.fill();
      }
    }
    block(213, 129, 42); block(262, 110, 34); block(282, 139, 35);
    ctx.fillStyle = '#29354F'; ctx.fillRect(5, 186, 310, 58);
    ctx.fillStyle = '#8792AC'; ctx.fillRect(5, 186, 310, 7);
    if (!a.small) {
      // Souvenir cart under a striped umbrella.
      contact(ctx, 60, 221, 48, 7, .65);
      ctx.fillStyle = '#B97843'; ctx.fillRect(57, 158, 6, 38);
      for (let i = 0; i < 5; i++) {
        ctx.beginPath(); ctx.moveTo(60, 141); ctx.lineTo(15 + i * 18, 164);
        ctx.quadraticCurveTo(24 + i * 18, 174, 33 + i * 18, 164); ctx.closePath();
        ctx.fillStyle = i % 2 ? '#FFE2A2' : '#E74C46'; ctx.fill();
      }
      rr(ctx, 24, 187, 72, 29, 4);
      form(ctx, [24, 187, 72, 29], ['#97D9D9', '#4E9CA8', '#216383'], { ret: 6 });
      ctx.fillStyle = '#FFBF59'; ctx.fillRect(21, 185, 78, 6);
      for (const x of [37, 82]) {
        ctx.beginPath(); ctx.arc(x, 215, 8, 0, TAU); ctx.fillStyle = '#111D34'; ctx.fill();
        ctx.beginPath(); ctx.arc(x, 215, 4, 0, TAU); ctx.fillStyle = '#B4CACE'; ctx.fill();
      }
      contact(ctx, 276, 232, 25, 5);
      ctx.beginPath(); ctx.arc(276, 212, 20, 0, TAU);
      form(ctx, [256, 192, 40, 40], ['#FFAD4E', '#EC672A', '#A73725']);
      ctx.strokeStyle = '#542A32'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(261, 199); ctx.lineTo(291, 225);
      ctx.moveTo(263, 227); ctx.lineTo(289, 197);
      ctx.moveTo(256, 212); ctx.quadraticCurveTo(274, 213, 277, 192);
      ctx.moveTo(296, 212); ctx.quadraticCurveTo(277, 211, 275, 232); ctx.stroke();
    }
    sedan(ctx, a, a.small ? 61 : 105, 231, a.small ? 1.42 : 1.06, true);
  },
});

// Paris · the open arches leave the sky and the opposite bank visible.
registerSouvenir('paris', {
  border: '#234B86', label: 'Paris',
  draw(ctx, a) {
    ctx.fillStyle = vfill(ctx, 60, 174, [[0, '#78BEDD'], [.68, '#FCE2B6'], [1, '#F49C74']]);
    ctx.fillRect(5, 60, 310, 122);
    ctx.beginPath(); ctx.arc(167, 99, 24, 0, TAU); ctx.fillStyle = '#FFEFBA'; ctx.fill();
    for (let x = 5; x < 315; x += 29) {
      const y = 149 + a.rnd() * 12;
      ctx.fillStyle = '#D49C79'; ctx.fillRect(x, y, 30, 34);
      poly(ctx, [[x, y], [x + 6, y - 10], [x + 24, y - 10], [x + 29, y]]);
      ctx.fillStyle = '#78667A'; ctx.fill();
      if (!a.small) for (let j = 5; j < 28; j += 9) ctx.fillRect(x + j, y + 5, 4, 8);
    }
    ctx.fillStyle = vfill(ctx, 178, 242, [[0, '#5EB2BC'], [1, '#255B8A']]);
    ctx.fillRect(5, 178, 310, 65);
    if (!a.small) foamStrokes(ctx, 5, 280, 193, 15, a.rnd, [10, 29], '#9ACFD0');
    // Arc de Triomphe, recessed soffit and carved attic.
    const stone = ['#FFE7AE', '#E0AE76', '#AE674B'];
    ctx.fillStyle = '#995C52'; ctx.fillRect(278, 117, 11, 61);
    ctx.beginPath(); ctx.moveTo(202, 178); ctx.lineTo(202, 114); ctx.lineTo(279, 114);
    ctx.lineTo(279, 178); ctx.lineTo(256, 178); ctx.arc(240, 154, 16, 0, Math.PI, true);
    ctx.lineTo(224, 178); ctx.closePath(); form(ctx, [202, 114, 77, 64], stone);
    ctx.fillStyle = '#AB6649'; ctx.fillRect(201, 125, 79, 5);
    rr(ctx, 197, 109, 90, 15, 2); form(ctx, [197, 109, 90, 15], stone);
    if (!a.small) {
      ctx.fillStyle = '#B57751';
      for (let x = 204; x < 284; x += 10) ctx.fillRect(x, 113, 5, 7);
      for (const x of [207, 262]) {
        rr(ctx, x, 141, 11, 29, 5); ctx.fill();
      }
    }
    ctx.fillStyle = '#99634E'; ctx.fillRect(5, 175, 310, 8);
    ctx.fillStyle = '#F1C596'; ctx.fillRect(5, 174, 310, 4);
    const iron = ['#795044', '#473843', '#202940'];
    contact(ctx, 100, 180, 70, 5);
    for (const side of [-1, 1]) {
      ctx.save(); ctx.translate(100, 0); ctx.scale(side, 1);
      ctx.beginPath(); ctx.moveTo(0, 78); ctx.lineTo(6, 78);
      ctx.bezierCurveTo(11, 123, 23, 151, 56, 179);
      ctx.lineTo(34, 179); ctx.quadraticCurveTo(27, 155, 0, 155);
      ctx.lineTo(0, 146); ctx.lineTo(13, 146); ctx.lineTo(0, 99); ctx.closePath();
      form(ctx, [0, 78, 55, 101], iron);
      if (!a.small) {
        ctx.strokeStyle = '#BD865D'; ctx.lineWidth = 2;
        poly(ctx, [[5, 95], [6, 108], [12, 114], [10, 122], [21, 136], [18, 146],
          [31, 153], [27, 159], [42, 166], [37, 172], [48, 176]], false); ctx.stroke();
      }
      ctx.restore();
    }
    ctx.fillStyle = '#333041'; ctx.fillRect(98, 65, 4, 17);
    for (const [w, y] of [[17, 77], [43, 121], [71, 144]]) {
      rr(ctx, 100 - w / 2, y, w, 8, 2); form(ctx, [100 - w / 2, y, w, 8], iron);
    }
    poly(ctx, [[5, 233], [315, 197], [315, 242], [5, 242]]);
    form(ctx, [5, 197, 310, 45], stone);
    if (!a.small) {
      contact(ctx, 221, 232, 44, 6);
      ctx.fillStyle = '#392E40'; ctx.fillRect(217, 196, 8, 34);
      rr(ctx, 197, 227, 48, 6, 3); ctx.fill();
      ctx.beginPath(); ctx.ellipse(221, 196, 62, 11, 0, 0, TAU);
      form(ctx, [159, 185, 124, 22], ['#FF8872', '#D83939', '#86263A']);
      ctx.strokeStyle = PAPER; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(233, 180, 7, 0, TAU); ctx.stroke();
      rr(ctx, 201, 170, 32, 23, 9); form(ctx, [201, 170, 32, 23], [PAPER, '#F6EADE', '#B7A9AC']);
      ctx.beginPath(); ctx.ellipse(217, 172, 14, 3, 0, 0, TAU); ctx.fillStyle = '#62362C'; ctx.fill();
    }
  },
});
