// ═══════════════════════════════════════════════
// ART · SOUVENIRS (coast batch). One writer. Registers through the ./souvenirs.js
// kit (H owns the blank, band, lettering and baking). §9, gate-1 order 16:
// Amsterdam, Cannes, Nice, Monaco, Barcelona as matte enamel reliefs, original
// vectors in master A (320×256, picture inside x 14–306, y 60–241), one dominant
// shape at about 60% of the picture height, anything under 5 A behind !a.small.
// Light from the upper left (§2); no reflection arcs, glints or glow.
// ═══════════════════════════════════════════════
import { registerSouvenir, KIT, mix } from './souvenirs.js';

const { PAPER, rr, poly, smooth, lit, form, vfill, ridge, foamStrokes, rgba } = KIT;
const TAU = Math.PI * 2;

// ── small local helpers (coast batch only) ──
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
/** Trencadís: broken tile shards over the current clip, grout between them. */
function mosaic(ctx, x0, y0, x1, y1, size, colours, r, grout = '#EFE6D2') {
  ctx.fillStyle = grout;
  ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
  for (let y = y0; y < y1 + size; y += size) {
    const off = (Math.round((y - y0) / size) % 2) * size * 0.5;
    for (let x = x0 - size + off; x < x1 + size; x += size) {
      const cx = x + (r() - 0.5) * size * 0.25, cy = y + (r() - 0.5) * size * 0.25;
      const n = 4 + Math.floor(r() * 3), rot = r() * TAU;
      ctx.beginPath();
      for (let k = 0; k < n; k++) {
        const ang = rot + (k / n) * TAU + (r() - 0.5) * 0.6;
        const rad = size * (0.36 + r() * 0.16);
        const px = cx + Math.cos(ang) * rad, py = cy + Math.sin(ang) * rad;
        if (k) ctx.lineTo(px, py); else ctx.moveTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = colours[Math.floor(r() * colours.length)];
      ctx.fill();
    }
  }
}
/** A broad light-to-shade wash over the current clip, so a mosaic or patterned plane still reads as a form. */
function shadeOver(ctx, x0, y0, x1, y1, k = 0.4) {
  const g = ctx.createLinearGradient(x0, y0, x0 + (x1 - x0) * 0.5, y1);
  g.addColorStop(0, `rgba(255,248,232,${k * 0.35})`);
  g.addColorStop(0.54, 'rgba(255,248,232,0)');
  g.addColorStop(1, `rgba(20,44,70,${k})`);
  ctx.fillStyle = g;
  ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
}
/** A palm with a ringed, curving trunk and drooping fronds (Nice and Monaco). */
function palm(ctx, a, bx, by, tx, ty, s = 1, tones = ['#6DB55A', '#3F8C42', '#23602F']) {
  const cx = (bx + tx) / 2 + 14 * s, cy = (by + ty) / 2;
  const at = (t) => [(1 - t) ** 2 * bx + 2 * (1 - t) * t * cx + t * t * tx, (1 - t) ** 2 * by + 2 * (1 - t) * t * cy + t * t * ty];
  // trunk: a tapered band along the curve
  const L = [], R = [];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12, [x, y] = at(t), [x2, y2] = at(Math.min(1, t + 0.02)), [x0, y0] = at(Math.max(0, t - 0.02));
    const dx = x2 - x0, dy = y2 - y0, d = Math.hypot(dx, dy) || 1;
    const w = (7 - 3 * t) * s;
    L.push([x - (dy / d) * w, y + (dx / d) * w]); R.push([x + (dy / d) * w, y - (dx / d) * w]);
  }
  poly(ctx, [...L, ...R.reverse()]);
  ctx.fillStyle = lit(ctx, bx - 8 * s, ty, bx + 10 * s, by, ['#C9A57A', '#9C7A55', '#6A5038']);
  ctx.fill();
  if (!a.small) { // the rings of old frond bases
    ctx.strokeStyle = 'rgba(70,48,30,0.45)'; ctx.lineWidth = 1.6 * s;
    for (let i = 1; i < 12; i++) { const [p, q] = [L[i], R[12 - i]]; ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke(); }
  }
  // fronds: slender leaves arching out and down from the crown
  const fr = [[-2.7, 1.0], [-2.2, 1.1], [-1.75, 0.95], [-1.3, 0.85], [-0.85, 0.95], [-0.4, 1.1], [0.1, 1.0], [-3.1, 0.8]];
  for (const [ang, len] of fr) {
    const l = 44 * s * len, ex = tx + Math.cos(ang) * l, ey = ty + Math.sin(ang) * l * 0.6 + l * 0.42;
    const mx = tx + Math.cos(ang) * l * 0.55, my = ty + Math.sin(ang) * l * 0.55 - 6 * s;
    const nx = -Math.sin(ang), ny = Math.cos(ang);
    const w = 7 * s;
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.quadraticCurveTo(mx - nx * w, my - ny * w, ex, ey);
    ctx.quadraticCurveTo(mx + nx * w * 0.6, my + ny * w * 0.6 + 4 * s, tx, ty + 2 * s);
    ctx.closePath();
    const shade = ang > -1.6 ? 1 : 0;
    ctx.fillStyle = lit(ctx, Math.min(tx, ex), ty - l * 0.4, Math.max(tx, ex), ey, shade ? [tones[1], tones[2], mix(tones[2], '#142C46', 0.3)] : tones);
    ctx.fill();
    if (!a.small) { // the leaflets: a comb of short cuts along the frond's lower edge
      ctx.strokeStyle = rgba(mix(tones[2], '#142C46', 0.4), 0.55); ctx.lineWidth = 1.2 * s;
      for (let k = 1; k < 7; k++) {
        const t = k / 7;
        const px = (1 - t) ** 2 * tx + 2 * (1 - t) * t * mx + t * t * ex, py = (1 - t) ** 2 * ty + 2 * (1 - t) * t * my + t * t * ey;
        ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + nx * 5 * s + 2 * s, py + ny * 5 * s + 3 * s); ctx.stroke();
      }
    }
  }
  ctx.beginPath(); ctx.arc(tx, ty + 2 * s, 5 * s, 0, TAU);
  ctx.fillStyle = '#5C4630'; ctx.fill();
}
/** A heart, centred at (x, y), s wide. */
function heart(ctx, x, y, s) {
  const h = s * 0.5;
  ctx.beginPath();
  ctx.moveTo(x, y + h * 0.95);
  ctx.bezierCurveTo(x - s * 0.62, y + h * 0.3, x - s * 0.6, y - h * 0.9, x - s * 0.26, y - h * 0.92);
  ctx.bezierCurveTo(x - s * 0.08, y - h * 0.94, x, y - h * 0.6, x, y - h * 0.42);
  ctx.bezierCurveTo(x, y - h * 0.6, x + s * 0.08, y - h * 0.94, x + s * 0.26, y - h * 0.92);
  ctx.bezierCurveTo(x + s * 0.6, y - h * 0.9, x + s * 0.62, y + h * 0.3, x, y + h * 0.95);
  ctx.closePath();
}
/** A white motor yacht in profile, bow to the right, waterline at y. */
function yacht(ctx, a, x, y, w, { stripe = '#233E63' } = {}) {
  const k = w / 120;
  ctx.save();
  ctx.translate(x, y); ctx.scale(k, k);
  contact(ctx, 60, 2, 66, 5, 0.3, '#0E2A40');
  // hull
  ctx.beginPath();
  ctx.moveTo(0, -14); ctx.lineTo(104, -14); ctx.quadraticCurveTo(116, -14, 124, -20);
  ctx.quadraticCurveTo(116, -2, 100, 0); ctx.lineTo(8, 0); ctx.quadraticCurveTo(2, -4, 0, -14);
  ctx.closePath();
  form(ctx, [0, -20, 124, 20], ['#FFFDF2', '#E9E4D7', '#B4AE9F'], { ret: 4 });
  ctx.fillStyle = stripe; ctx.fillRect(6, -7, 98, 2.6);
  // decks: two tiers, set back, dark window bands
  ctx.beginPath(); ctx.moveTo(14, -14); ctx.lineTo(18, -27); ctx.lineTo(82, -27); ctx.quadraticCurveTo(94, -26, 100, -14); ctx.closePath();
  form(ctx, [14, -27, 86, 13], ['#FFFDF2', '#ECE7DA', '#BDB7A8']);
  ctx.fillStyle = '#2B3C52';
  ctx.beginPath(); ctx.moveTo(24, -23); ctx.lineTo(80, -23); ctx.quadraticCurveTo(88, -22, 92, -17); ctx.lineTo(24, -17); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(30, -27); ctx.lineTo(34, -37); ctx.lineTo(68, -37); ctx.quadraticCurveTo(76, -35, 80, -27); ctx.closePath();
  form(ctx, [30, -37, 50, 10], ['#FFFDF2', '#E6E1D3', '#B7B1A2']);
  ctx.fillStyle = '#2B3C52';
  ctx.beginPath(); ctx.moveTo(40, -34); ctx.lineTo(66, -34); ctx.quadraticCurveTo(72, -33, 74, -30); ctx.lineTo(40, -30); ctx.closePath(); ctx.fill();
  if (!a.small) {
    ctx.strokeStyle = '#8E98A0'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(52, -37); ctx.lineTo(52, -50); ctx.moveTo(46, -45); ctx.lineTo(58, -45); ctx.stroke();
    ctx.fillStyle = '#C9C3B4'; ctx.fillRect(14, -14, 88, 1.5);
  }
  ctx.restore();
}

// ═══ AMSTERDAM #31588C · four narrow stepped gables, a canal boat and a little red heart ═══
registerSouvenir('amsterdam', {
  border: '#31588C', label: 'Amsterdam',
  draw(ctx, a) {
    const r = a.rnd;
    const base = 190; // the quay line
    ctx.fillStyle = vfill(ctx, 60, 200, [[0, '#93BEDC'], [1, '#E2ECEC']]);
    ctx.fillRect(5, 60, 310, 145);
    if (!a.small) { // a soft Dutch sky: two low clouds
      ctx.fillStyle = 'rgba(255,253,242,0.7)';
      for (const [x, y, w] of [[64, 84, 46], [250, 76, 38]]) {
        ctx.beginPath(); ctx.ellipse(x, y, w, 9, 0, 0, TAU); ctx.ellipse(x + w * 0.3, y - 7, w * 0.45, 9, 0, 0, TAU); ctx.fill();
      }
    }
    // the far roofline: gables behind, pale with distance
    ctx.beginPath();
    ctx.moveTo(5, base);
    let fx = 5;
    while (fx < 315) {
      const w = 18 + r() * 12, h = 54 + r() * 30;
      ctx.lineTo(fx, base - h + 10); ctx.lineTo(fx + w * 0.5, base - h); ctx.lineTo(fx + w, base - h + 10);
      fx += w;
    }
    ctx.lineTo(315, base); ctx.closePath();
    ctx.fillStyle = '#A9BCC6'; ctx.fill();

    // the canal houses: narrow, tall, each with its own gable and a slight lean
    const houses = [
      { x: 34, w: 50, h: 112, tones: ['#CC7453', '#A9543B', '#743526'], gable: 'step', n: 3, lean: -0.022 },
      { x: 84, w: 44, h: 124, tones: ['#6E5547', '#55402F', '#36261B'], gable: 'neck', lean: 0.012 },
      { x: 128, w: 52, h: 106, tones: ['#E8C893', '#D1A86F', '#9F7646'], gable: 'step', n: 4, lean: -0.008 },
      { x: 180, w: 46, h: 118, tones: ['#62777A', '#4A5D5F', '#2F3D3F'], gable: 'step', n: 3, lean: 0.024 },
    ];
    const coping = '#F1E9DA';
    for (const H of houses) {
      ctx.save();
      ctx.translate(H.x + H.w / 2, base);
      ctx.rotate(H.lean);
      const hw = H.w / 2, gh = H.h * 0.3, body = H.h - gh;
      // outline of front + gable
      const pts = [[-hw, 0], [-hw, -body]];
      if (H.gable === 'step') {
        const top = H.w * 0.15, sh = gh / (H.n + 1), sw = (hw - top) / H.n;
        for (let i = 0; i < H.n; i++) { pts.push([-hw + sw * i, -body - sh * (i + 1)]); pts.push([-hw + sw * (i + 1), -body - sh * (i + 1)]); }
        pts.push([-top, -H.h]); pts.push([top, -H.h]);
        for (let i = H.n - 1; i >= 0; i--) { pts.push([hw - sw * (i + 1), -body - sh * (i + 1)]); pts.push([hw - sw * i, -body - sh * (i + 1)]); }
      }
      if (H.gable === 'neck') {
        const nk = H.w * 0.2;
        pts.push([-hw + 3, -body - gh * 0.25], [-nk, -body - gh * 0.42], [-nk, -H.h + 8], [0, -H.h], [nk, -H.h + 8], [nk, -body - gh * 0.42], [hw - 3, -body - gh * 0.25]);
      }
      pts.push([hw, -body], [hw, 0]);
      poly(ctx, pts);
      form(ctx, [-hw, -H.h, H.w, H.h], H.tones, { ret: 6 });
      // stone coping along the gable edge
      ctx.strokeStyle = coping; ctx.lineWidth = 3; ctx.lineJoin = 'round';
      ctx.beginPath();
      pts.slice(1, -1).forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.stroke();
      if (H.gable === 'neck') { // the scrolled shoulders and a small pediment
        ctx.fillStyle = coping;
        ctx.beginPath(); ctx.moveTo(-H.w * 0.2 - 3, -H.h + 9); ctx.lineTo(0, -H.h - 4); ctx.lineTo(H.w * 0.2 + 3, -H.h + 9); ctx.closePath(); ctx.fill();
      }
      // recessed seam where it meets its neighbour (shade side)
      ctx.fillStyle = 'rgba(20,44,70,0.28)';
      ctx.fillRect(hw - 3, -body, 3, body);
      // a cornice line under the gable
      ctx.fillStyle = coping; ctx.fillRect(-hw, -body - 1, H.w, 3);
      // windows: tall, white-framed sashes, rows getting shorter upward
      const cols = H.w >= 50 ? 3 : 2, ww = cols === 3 ? 10 : 12, gap = (H.w - cols * ww) / (cols + 1);
      const rows = [[-body + 8, 16], [-body + 32, 19], [-body + 59, 21]];
      for (const [wy, wh] of rows) {
        if (wy + wh > -30) continue;
        for (let c = 0; c < cols; c++) {
          const wx = -hw + gap + c * (ww + gap);
          ctx.fillStyle = coping; ctx.fillRect(wx - 1.5, wy - 1.5, ww + 3, wh + 3);
          ctx.fillStyle = lit(ctx, wx, wy, wx + ww, wy + wh, ['#5B7488', '#33485C', '#1F2E3E']);
          ctx.fillRect(wx, wy, ww, wh);
          if (!a.small) { ctx.fillStyle = coping; ctx.fillRect(wx, wy + wh * 0.45, ww, 1.6); ctx.fillRect(wx + ww / 2 - 0.8, wy, 1.6, wh); }
        }
      }
      // ground floor: the door up a stoop, and a wide window
      const dx = -hw + gap;
      ctx.fillStyle = coping; ctx.fillRect(dx - 2, -30, 14, 26);
      ctx.fillStyle = H.tones === houses[3].tones ? '#2C5B44' : '#2A4A3B';
      rr(ctx, dx, -28, 10, 24, 5); ctx.fill();
      ctx.fillStyle = '#B9B2A6'; ctx.fillRect(dx - 4, -4, 18, 4);
      ctx.fillStyle = coping; ctx.fillRect(dx + 16, -27, H.w - gap * 2 - 18, 17);
      ctx.fillStyle = '#2D4255'; ctx.fillRect(dx + 17.5, -25.5, H.w - gap * 2 - 21, 14);
      // the gable window and hoist beam
      const gy = -body - gh * 0.62;
      ctx.fillStyle = coping; rr(ctx, -6.5, gy - 1.5, 13, 17, 6.5); ctx.fill();
      ctx.fillStyle = '#2D4255'; rr(ctx, -5, gy, 10, 14, 5); ctx.fill();
      if (!a.small) { ctx.fillStyle = '#3A2A20'; ctx.fillRect(-1.5, -H.h + 2, 3, 7); ctx.fillRect(-1.5, -H.h + 2, 9, 2.5); }
      ctx.restore();
    }
    // the elm on the right, a broad rounded crown over the quay
        ctx.fillStyle = '#4A3A2E'; ctx.fillRect(276, 150, 7, base - 150);
    const lobes = [[258, 150, 16], [300, 150, 18], [266, 130, 18], [292, 124, 20], [280, 152, 18], [312, 132, 14], [250, 134, 12]];
    for (const [x, y, rad] of lobes) { // clustered foliage, each lobe modelled against the one light
      ctx.beginPath(); ctx.arc(x, y, rad, 0, TAU);
      ctx.fillStyle = lit(ctx, x - rad, y - rad, x + rad, y + rad, ['#8DBB62', '#5E9145', '#386830']); ctx.fill();
    }
    // the little red heart, floating over the canal
    heart(ctx, 268, 84, 26);
    form(ctx, [255, 72, 26, 26], ['#F46A5E', '#D9342E', '#9C1C20']);

    // quay: stone edge, brick wall into the water
    ctx.fillStyle = '#9A9C98'; ctx.fillRect(5, base, 310, 4);
    ctx.fillStyle = lit(ctx, 5, base + 4, 315, base + 12, ['#9A5238', '#7C3E2B', '#5A2B1E']);
    ctx.fillRect(5, base + 4, 310, 8);
    if (!a.small) { // bicycles leaning on the railing
      ctx.strokeStyle = '#1D2833'; ctx.lineWidth = 1.7;
      for (const bx of [14, 56, 226]) {
        ctx.beginPath(); ctx.arc(bx, base - 6, 5.5, 0, TAU); ctx.arc(bx + 17, base - 6, 5.5, 0, TAU); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(bx, base - 6); ctx.lineTo(bx + 6, base - 15); ctx.lineTo(bx + 14, base - 15); ctx.lineTo(bx + 17, base - 6); ctx.moveTo(bx + 6, base - 15); ctx.lineTo(bx + 9, base - 6); ctx.lineTo(bx + 14, base - 15); ctx.moveTo(bx + 4, base - 18); ctx.lineTo(bx + 8, base - 18); ctx.stroke();
      }
    }
    // canal water and the houses' broken colour in it
    const wy = base + 12;
    ctx.fillStyle = vfill(ctx, wy, 242, [[0, '#46707C'], [1, '#22424F']]);
    ctx.fillRect(5, wy, 310, 242 - wy);
    for (const H of houses) {
      ctx.fillStyle = vfill(ctx, wy, wy + 30, [[0, rgba(H.tones[1], 0.45)], [1, rgba(H.tones[1], 0)]]);
      ctx.fillRect(H.x + 2, wy, H.w - 4, 30);
    }
    if (!a.small) {
      ctx.fillStyle = 'rgba(190,220,226,0.5)';
      for (let i = 0; i < 14; i++) ctx.fillRect(10 + r() * 290, wy + 3 + r() * 26, 8 + r() * 22, 1.6);
    }
    // the canal boat: long, low, a cream cabin with a row of windows
    const by = 236;
    contact(ctx, 150, by + 1, 96, 6, 0.35, '#0E2230');
    ctx.beginPath();
    ctx.moveTo(56, by - 12); ctx.lineTo(232, by - 12); ctx.quadraticCurveTo(250, by - 11, 254, by - 15);
    ctx.quadraticCurveTo(248, by, 230, by + 1); ctx.lineTo(64, by + 1); ctx.quadraticCurveTo(54, by - 2, 56, by - 12);
    ctx.closePath();
    form(ctx, [54, by - 15, 200, 16], ['#5B7C9C', '#3C5A78', '#243A52'], { ret: 4 });
    ctx.fillStyle = '#C8473E'; ctx.fillRect(62, by - 9, 170, 2.4);
    rr(ctx, 76, by - 28, 146, 17, 7);
    form(ctx, [76, by - 28, 146, 17], ['#FFF8EA', '#EADFCB', '#BBAE95']);
    ctx.fillStyle = '#35506A';
    for (let i = 0; i < 9; i++) { rr(ctx, 82 + i * 15.4, by - 24, 11, 8, 2.5); ctx.fill(); }
    if (!a.small) foamStrokes(ctx, 236, 262, by - 2, 4, r, [8, 14], 'rgba(255,253,242,0.85)');
  },
});

// ═══ CANNES #C54580 · the clapper above the red carpet, a flashbulb and a yacht ═══
registerSouvenir('cannes', {
  border: '#C54580', label: 'Cannes',
  draw(ctx, a) {
    const r = a.rnd;
    // early evening on the Croisette
    ctx.fillStyle = vfill(ctx, 60, 176, [[0, '#6F9ACB'], [0.6, '#BFD5E8'], [1, '#F3D9CF']]);
    ctx.fillRect(5, 60, 310, 120);
    // the Esterel across the bay: low, red-violet rock
    ridge(ctx, [[5, 150], [28, 140], [52, 146], [76, 132], [98, 144], [120, 138], [150, 156]], 162);
    ctx.fillStyle = lit(ctx, 5, 132, 150, 162, ['#B57A86', '#9A6374', '#7A4C5E']); ctx.fill();
    // the sea
    ctx.fillStyle = vfill(ctx, 156, 200, [[0, '#4C8FBF'], [1, '#2B6A9E']]);
    ctx.fillRect(5, 156, 310, 44);
    if (!a.small) { ctx.fillStyle = 'rgba(220,236,244,0.55)'; for (let i = 0; i < 8; i++) ctx.fillRect(170 + r() * 140, 162 + r() * 30, 8 + r() * 16, 1.5); }
    // the yacht moored off the steps
    yacht(ctx, a, 236, 182, 76, { stripe: '#C54580' });
    // the steps of the Palais: pale treads, each riser in shade
    const steps = 6, sy0 = 172, sy1 = 204;
    for (let i = 0; i < steps; i++) {
      const y = sy0 + i * ((sy1 - sy0) / steps), h = (sy1 - sy0) / steps;
      const inset = (steps - i) * 6;
      ctx.fillStyle = '#F3EADB'; ctx.fillRect(56 + inset, y, 208 - inset * 2, h * 0.45);
      ctx.fillStyle = '#CFC1A9'; ctx.fillRect(56 + inset, y + h * 0.45, 208 - inset * 2, h * 0.55);
    }
    // the forecourt
    ctx.fillStyle = vfill(ctx, 204, 242, [[0, '#D9CFC0'], [1, '#BDB2A2']]);
    ctx.fillRect(5, 204, 310, 38);
    // the red carpet: up the steps and toward us, widening
    poly(ctx, [[140, 172], [180, 172], [236, 242], [84, 242]]);
    ctx.fillStyle = lit(ctx, 84, 172, 236, 242, ['#E0473F', '#C2282A', '#8C1820']); ctx.fill();
    ctx.save();
    poly(ctx, [[140, 172], [180, 172], [236, 242], [84, 242]]); ctx.clip();
    for (let i = 0; i < steps; i++) { // the carpet folds over each riser
      const y = sy0 + i * ((sy1 - sy0) / steps), h = (sy1 - sy0) / steps;
      ctx.fillStyle = 'rgba(80,10,20,0.32)'; ctx.fillRect(80, y + h * 0.45, 160, h * 0.55);
    }
    ctx.restore();
    // brass stanchions and velvet rope along both sides
    const post = (x, y, s) => {
      ctx.fillStyle = lit(ctx, x - 3 * s, y - 26 * s, x + 3 * s, y, ['#F6DC8E', '#D6A845', '#8E6022']);
      ctx.fillRect(x - 2 * s, y - 24 * s, 4 * s, 24 * s);
      ctx.beginPath(); ctx.arc(x, y - 25 * s, 3.4 * s, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.ellipse(x, y, 6 * s, 2.2 * s, 0, 0, TAU); ctx.fill();
    };
    const rope = (x0, y0, x1, y1, s) => {
      ctx.strokeStyle = '#9A1E2E'; ctx.lineWidth = 3.4 * s; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x0, y0 - 22 * s); ctx.quadraticCurveTo((x0 + x1) / 2, Math.max(y0, y1) - 10 * s, x1, y1 - 22 * s); ctx.stroke();
    };
    rope(102, 214, 72, 240, 1.1); rope(218, 214, 248, 240, 1.1);
    post(102, 214, 0.9); post(218, 214, 0.9); post(72, 240, 1.1); post(248, 240, 1.1);

    // the press camera and its flashbulb, on a tripod at the rope
    if (!a.small) {
      ctx.strokeStyle = '#2A2F38'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(40, 190); ctx.lineTo(26, 240); ctx.moveTo(40, 190); ctx.lineTo(42, 240); ctx.moveTo(40, 190); ctx.lineTo(56, 238); ctx.stroke();
      rr(ctx, 22, 164, 36, 26, 4);
      form(ctx, [22, 164, 36, 26], ['#4A5160', '#2E333E', '#191C24'], { ret: 3 });
      ctx.beginPath(); ctx.arc(40, 178, 8, 0, TAU);
      ctx.fillStyle = lit(ctx, 32, 170, 48, 186, ['#5A6372', '#262B34', '#101318']); ctx.fill();
      ctx.beginPath(); ctx.arc(40, 178, 4, 0, TAU); ctx.fillStyle = '#3D5A78'; ctx.fill();
      ctx.fillStyle = '#7F8790'; ctx.fillRect(55, 160, 3, 10);
      // the reflector dish, matte, and the bulb in it
      ctx.beginPath(); ctx.ellipse(66, 152, 13, 15, 0.25, 0, TAU);
      ctx.fillStyle = lit(ctx, 53, 137, 79, 167, ['#D8DCDF', '#AEB4B9', '#7B838B']); ctx.fill();
      ctx.beginPath(); ctx.ellipse(67, 153, 9, 11, 0.25, 0, TAU);
      ctx.fillStyle = '#8D949B'; ctx.fill();
      ctx.beginPath(); ctx.arc(68, 152, 5, 0, TAU);
      ctx.fillStyle = lit(ctx, 63, 147, 73, 157, ['#FFF4C4', '#F3DE8C', '#C9AE5E']); ctx.fill();
    }

    // the clapperboard, hero, hovering above the carpet
    ctx.save();
    ctx.translate(166, 128);
    ctx.rotate(-0.06);
    ctx.scale(0.92, 0.92);
    contact(ctx, 4, 56, 70, 6, 0.22, '#3A1020');
    // slate
    rr(ctx, -64, -18, 128, 66, 6);
    form(ctx, [-64, -18, 128, 66], ['#3D4250', '#262A34', '#14161C'], { ret: 6 });
    ctx.fillStyle = 'rgba(246,240,226,0.85)';
    ctx.fillRect(-56, 4, 112, 2.4); ctx.fillRect(-56, 24, 112, 2.4);
    ctx.fillRect(-14, 4, 2.4, 20); ctx.fillRect(22, 4, 2.4, 20);
    if (!a.small) { // chalk: scene, take, roll (scribbles, not words)
      ctx.strokeStyle = 'rgba(246,240,226,0.75)'; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
      const scrib = (x, y, w) => { ctx.beginPath(); ctx.moveTo(x, y); for (let k = 1; k <= 6; k++) ctx.lineTo(x + (w * k) / 6, y + (k % 2 ? -3 : 2)); ctx.stroke(); };
      scrib(-50, -6, 50); scrib(10, -6, 36); scrib(-50, 15, 26); scrib(-6, 15, 18); scrib(30, 15, 18); scrib(-50, 36, 70);
    }
    // the fixed stick, striped
    const stick = (rot) => {
      ctx.save();
      ctx.translate(-64, -18);
      ctx.rotate(rot);
      rr(ctx, 0, -14, 130, 13, 3);
      ctx.fillStyle = '#F6F0E2'; ctx.fill();
      ctx.save(); rr(ctx, 0, -14, 130, 13, 3); ctx.clip();
      ctx.fillStyle = '#1E2129';
      for (let k = 0; k < 7; k++) { poly(ctx, [[k * 20 + 4, -14], [k * 20 + 14, -14], [k * 20 + 4, -1], [k * 20 - 6, -1]]); ctx.fill(); }
      ctx.fillStyle = 'rgba(20,32,48,0.28)'; ctx.fillRect(0, -5, 130, 4);
      ctx.restore();
      ctx.restore();
    };
    stick(0);
    stick(-0.24);
    // the hinge
    ctx.beginPath(); ctx.arc(-60, -23, 5, 0, TAU);
    ctx.fillStyle = lit(ctx, -65, -28, -55, -18, ['#C9CDD2', '#8E959C', '#5C636B']); ctx.fill();
    ctx.restore();
  },
});

// ═══ NICE #079DA8 · a blue striped deck chair against a palm, the sun and a turquoise shore ═══
registerSouvenir('nice', {
  border: '#079DA8', label: 'Nice',
  draw(ctx, a) {
    const r = a.rnd;
    ctx.fillStyle = vfill(ctx, 60, 152, [[0, '#3C9ED6'], [1, '#A7D8EE']]);
    ctx.fillRect(5, 60, 310, 95);
    // the sun: a flat matte disc, modelled only by a slightly paler upper left
    ctx.beginPath(); ctx.arc(270, 94, 18, 0, TAU);
    ctx.fillStyle = lit(ctx, 252, 76, 288, 112, ['#FFE48A', '#FFCF4E', '#F2B33A']); ctx.fill();
    // Castle Hill on the right, green over pale rock, the old town at its foot
    smooth(ctx, [[196, 156, 1], [226, 136], [258, 124], [292, 128], [318, 120, 1], [318, 156, 1]]);
    ctx.fillStyle = lit(ctx, 196, 120, 318, 156, ['#7FA36A', '#5E8452', '#41633C']); ctx.fill();
    const town = ['#F2C9A0', '#E9A27A', '#F4E0B0', '#D98466', '#F0D4C0'];
    for (let i = 0; i < 11; i++) {
      const x = 204 + i * 10, h = 7 + r() * 8;
      ctx.fillStyle = town[i % town.length];
      ctx.fillRect(x, 156 - h, 9, h);
      if (!a.small) { ctx.fillStyle = '#B9583E'; ctx.fillRect(x, 156 - h - 2, 9, 2.5); }
    }
    // the Baie des Anges: deep blue out, turquoise in
    ctx.fillStyle = vfill(ctx, 154, 242, [[0, '#1D7FB8'], [0.45, '#1FB2C2'], [1, '#6ADBCF']]);
    ctx.fillRect(5, 154, 310, 88);
    if (!a.small) { ctx.fillStyle = 'rgba(230,250,248,0.5)'; for (let i = 0; i < 10; i++) ctx.fillRect(14 + r() * 290, 160 + r() * 30, 8 + r() * 20, 1.5); }
    // the pebble beach sweeping in from the lower left
    const shore = [[5, 186], [60, 194], [130, 208], [200, 224], [260, 238], [318, 246]];
    ctx.beginPath(); ctx.moveTo(5, 246);
    shore.forEach(([x, y]) => ctx.lineTo(x, y));
    ctx.closePath();
    ctx.fillStyle = lit(ctx, 5, 186, 260, 246, ['#ECE2CE', '#D7C9AF', '#B4A486']); ctx.fill();
    if (!a.small) { // pebbles: grey and pale, the stones of Nice
      const peb = ['#C9BDA6', '#E8E0D0', '#A89C88', '#BFB6A8'];
      for (let i = 0; i < 70; i++) {
        const x = 8 + r() * 240, y = 192 + r() * 50;
        const t = (x - 5) / 313, sy = 186 + t * 60;
        if (y < sy + 3) continue;
        ctx.beginPath(); ctx.ellipse(x, y, 2 + r() * 2.2, 1.3 + r() * 1.2, 0, 0, TAU);
        ctx.fillStyle = peb[i % 4]; ctx.fill();
      }
    }
    // the wash: a broken ivory edge along the stones
    ctx.strokeStyle = 'rgba(255,253,242,0.9)'; ctx.lineWidth = 3.2; ctx.lineCap = 'round';
    ctx.beginPath(); shore.forEach(([x, y], i) => (i ? ctx.lineTo(x + 2, y - 3) : ctx.moveTo(x, y - 3))); ctx.stroke();

    // the palm behind the chair
    palm(ctx, a, 44, 218, 70, 104, 1.3);

    // the deck chair: a striped sling between two wooden rails, facing the sea
    contact(ctx, 214, 232, 62, 9, 0.3, '#5A4A30');
    ctx.beginPath(); // cast shadow to the lower right
    ctx.moveTo(196, 236); ctx.lineTo(268, 226); ctx.lineTo(300, 236); ctx.lineTo(226, 244); ctx.closePath();
    ctx.fillStyle = 'rgba(70,60,40,0.18)'; ctx.fill();
    const wood = (x0, y0, x1, y1, w, tones) => {
      ctx.strokeStyle = lit(ctx, Math.min(x0, x1), Math.min(y0, y1), Math.max(x0, x1) + 1, Math.max(y0, y1) + 1, tones);
      ctx.lineWidth = w; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    };
    const woodLit = ['#E2B27A', '#C28A52', '#8E5E34'], woodDark = ['#B4834F', '#8E6038', '#5E3E22'];
    // far (right) back leg and rail first
    wood(232, 156, 206, 230, 6, woodDark);
    wood(198, 92, 266, 224, 6.5, woodDark);
    // the sling: a bilinear patch with a sag, striped along its length
    const TL = [124, 104], TR = [200, 94], BL = [178, 206], BR = [252, 196];
    const P = (u, v) => {
      const x = (1 - u) * ((1 - v) * TL[0] + v * BL[0]) + u * ((1 - v) * TR[0] + v * BR[0]);
      const y = (1 - u) * ((1 - v) * TL[1] + v * BL[1]) + u * ((1 - v) * TR[1] + v * BR[1]);
      const s = Math.sin(Math.PI * v);
      return [x - 16 * s, y + 10 * s];
    };
    const N = 9, M = 12;
    for (let i = 0; i < N; i++) {
      const u0 = i / N, u1 = (i + 1) / N;
      const pts = [];
      for (let k = 0; k <= M; k++) pts.push(P(u0, k / M));
      for (let k = M; k >= 0; k--) pts.push(P(u1, k / M));
      poly(ctx, pts);
      const blue = i % 2 === 0;
      const tones = blue ? ['#3C7ED0', '#1F5FAF', '#123E7A'] : ['#FFFDF2', '#ECE8DA', '#BDB8A6'];
      ctx.fillStyle = lit(ctx, TL[0], TL[1], BR[0], BR[1], tones); ctx.fill();
    }
    ctx.save(); // the hollow of the sling in shade
    {
      const pts = [];
      for (let k = 0; k <= M; k++) pts.push(P(0, k / M));
      for (let k = M; k >= 0; k--) pts.push(P(1, k / M));
      poly(ctx, pts); ctx.clip();
      const g = ctx.createLinearGradient(TL[0], TL[1], BL[0] - 16, BL[1] + 10);
      g.addColorStop(0, 'rgba(20,44,70,0)'); g.addColorStop(0.55, 'rgba(20,44,70,0.06)'); g.addColorStop(1, 'rgba(20,44,70,0.32)');
      ctx.fillStyle = g; ctx.fillRect(100, 90, 170, 130);
    }
    ctx.restore();
    // top bar and front bar
    wood(118, 104, 206, 93, 6, woodLit);
    wood(172, 207, 258, 196, 5, woodLit);
    // the near (left) rail and back leg
    wood(122, 98, 194, 236, 7, woodLit);
    wood(156, 164, 128, 236, 6, woodLit);
    if (!a.small) { // pegs where the rails cross
      ctx.fillStyle = '#5E3E22';
      ctx.beginPath(); ctx.arc(156, 164, 2.4, 0, TAU); ctx.arc(232, 156, 2.4, 0, TAU); ctx.fill();
    }
  },
});

// ═══ MONACO #233E63 · the twin-domed casino, a low red car and a white yacht ═══
registerSouvenir('monaco', {
  border: '#233E63', label: 'Monaco',
  draw(ctx, a) {
    const r = a.rnd;
    ctx.fillStyle = vfill(ctx, 60, 180, [[0, '#86BEE4'], [1, '#DCECF0']]);
    ctx.fillRect(5, 60, 310, 125);
    // the rock behind (Tête de Chien): pale limestone with scrub
    ridge(ctx, [[5, 116], [40, 100], [84, 108], [128, 92], [176, 104], [214, 94], [262, 110], [315, 100]], 182);
    ctx.fillStyle = lit(ctx, 5, 92, 315, 182, ['#C7C3B1', '#A7A390', '#7F7B69']); ctx.fill();
    if (!a.small) {
      ctx.fillStyle = 'rgba(86,118,74,0.55)';
      for (let i = 0; i < 18; i++) { ctx.beginPath(); ctx.ellipse(10 + r() * 300, 112 + r() * 30, 5 + r() * 8, 2.4, 0, 0, TAU); ctx.fill(); }
    }
    // the town climbing the hill: pale blocks, close in value
    const blocks = ['#EDE3D0', '#E4D2B8', '#F1E9DA', '#D9CDB8'];
    for (let x = 5; x < 315; x += 13) {
      const h = 18 + r() * 26;
      ctx.fillStyle = blocks[Math.floor(r() * 4)];
      ctx.fillRect(x, 180 - h, 12, h);
      if (!a.small) { ctx.fillStyle = 'rgba(70,90,110,0.35)'; for (let y = 180 - h + 4; y < 176; y += 6) ctx.fillRect(x + 2, y, 8, 2); }
    }
    // the palms flanking the casino
    palm(ctx, a, 32, 204, 42, 120, 0.9);
    palm(ctx, a, 290, 204, 280, 124, 0.9);

    // the Casino: sand stone, a green-copper roof between two domed towers
    const base = 198;
    const sand = ['#F2DFB8', '#DCC191', '#A98A5D'];
    const copper = ['#9CCDB0', '#5E9C83', '#3A6B58'];
    // wings
    for (const [x, w] of [[50, 46], [224, 46]]) {
      ctx.beginPath(); ctx.rect(x, 148, w, base - 148);
      form(ctx, [x, 148, w, base - 148], sand, { ret: 6 });
      ctx.fillStyle = '#F6E8C8'; ctx.fillRect(x - 2, 144, w + 4, 5);
      if (!a.small) { ctx.fillStyle = '#E9D5AA'; for (let k = 0; k < 8; k++) ctx.fillRect(x + 2 + k * 5.6, 138, 3, 6); ctx.fillRect(x - 2, 136, w + 4, 2.5); }
      for (let k = 0; k < 3; k++) {
        const wx = x + 6 + k * 13;
        ctx.fillStyle = '#4C566A'; rr(ctx, wx, 158, 8, 16, 4); ctx.fill();
        if (!a.small) { rr(ctx, wx, 180, 8, 12, 4); ctx.fill(); }
      }
    }
    // the central block and its copper mansard
    const cx0 = 96, cx1 = 224;
    ctx.beginPath(); ctx.moveTo(cx0 + 8, 132); ctx.quadraticCurveTo(160, 104, cx1 - 8, 132); ctx.lineTo(cx1, 134); ctx.lineTo(cx0, 134); ctx.closePath();
    form(ctx, [cx0, 104, cx1 - cx0, 30], copper);
    ctx.beginPath(); ctx.rect(cx0, 132, cx1 - cx0, base - 132);
    form(ctx, [cx0, 132, cx1 - cx0, base - 132], sand, { ret: 8 });
    ctx.fillStyle = '#F6E8C8'; ctx.fillRect(cx0 - 2, 130, cx1 - cx0 + 4, 5); ctx.fillRect(cx0, 160, cx1 - cx0, 3);
    // the clock in the pediment
    ctx.beginPath(); ctx.moveTo(140, 132); ctx.lineTo(160, 112); ctx.lineTo(180, 132); ctx.closePath();
    ctx.fillStyle = lit(ctx, 140, 112, 180, 132, sand); ctx.fill();
    ctx.beginPath(); ctx.arc(160, 124, 6, 0, TAU); ctx.fillStyle = '#FFFDF2'; ctx.fill();
    if (!a.small) { ctx.strokeStyle = '#2C3442'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(160, 124); ctx.lineTo(160, 120); ctx.moveTo(160, 124); ctx.lineTo(163, 125); ctx.stroke(); }
    // arched windows, two storeys
    for (let k = 0; k < 4; k++) {
      const wx = 128 + k * 18;
      ctx.fillStyle = '#4C566A';
      rr(ctx, wx, 140, 9, 16, 4.5); ctx.fill();
      if (!a.small) { ctx.fillStyle = '#F6E8C8'; ctx.fillRect(wx - 2, 156, 13, 2); }
    }
    // the entrance canopy and doors
    ctx.fillStyle = lit(ctx, 130, 168, 190, 176, ['#5A6578', '#3A4456', '#232B38']);
    rr(ctx, 128, 168, 64, 7, 2); ctx.fill();
    ctx.fillStyle = '#5B3E2C';
    for (let k = 0; k < 3; k++) { rr(ctx, 136 + k * 18, 178, 12, 20, 6); ctx.fill(); }
    // the two towers with their domes
    const tower = (x) => {
      const w = 30, top = 120;
      ctx.beginPath(); ctx.rect(x, top, w, base - top);
      form(ctx, [x, top, w, base - top], sand, { ret: 8 });
      ctx.fillStyle = '#F6E8C8'; ctx.fillRect(x - 3, top - 4, w + 6, 6);
      ctx.fillStyle = '#4C566A'; rr(ctx, x + 10, top + 14, 10, 18, 5); ctx.fill();
      ctx.beginPath(); ctx.arc(x + 15, top + 46, 5, 0, TAU); ctx.fill();
      rr(ctx, x + 10, top + 62, 10, 18, 5); ctx.fill();
      // the dome: an onion of green copper on a short drum
      ctx.beginPath(); ctx.rect(x + 3, top - 12, w - 6, 8);
      ctx.fillStyle = lit(ctx, x, top - 12, x + w, top - 4, sand); ctx.fill();
      const dx = x + w / 2, dy = top - 12;
      ctx.beginPath();
      ctx.moveTo(dx - 15, dy);
      ctx.bezierCurveTo(dx - 17, dy - 16, dx - 9, dy - 26, dx, dy - 28);
      ctx.bezierCurveTo(dx + 9, dy - 26, dx + 17, dy - 16, dx + 15, dy);
      ctx.closePath();
      form(ctx, [dx - 17, dy - 28, 34, 28], copper, { ret: 4 });
      if (!a.small) { // ribs on the dome
        ctx.strokeStyle = 'rgba(40,80,66,0.5)'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(dx, dy - 27); ctx.quadraticCurveTo(dx - 9, dy - 16, dx - 8, dy); ctx.moveTo(dx, dy - 27); ctx.quadraticCurveTo(dx + 9, dy - 16, dx + 8, dy); ctx.stroke();
      }
      // a small lantern and finial
      ctx.fillStyle = lit(ctx, dx - 5, dy - 36, dx + 5, dy - 27, sand); ctx.fillRect(dx - 4, dy - 35, 8, 8);
      ctx.fillStyle = '#5E9C83'; ctx.beginPath(); ctx.arc(dx, dy - 35, 4.5, Math.PI, TAU); ctx.fill();
      ctx.fillStyle = '#D6A845'; ctx.fillRect(dx - 1.2, dy - 46, 2.4, 8);
    };
    tower(92); tower(198);

    // the square and the road along the harbour
    ctx.fillStyle = vfill(ctx, base, 242, [[0, '#D8D4CA'], [1, '#A9A59A']]);
    ctx.fillRect(5, base, 310, 44);
    ctx.fillStyle = 'rgba(60,60,60,0.25)'; ctx.fillRect(5, base, 310, 3);
    // the harbour to the right, behind its stone edge
    poly(ctx, [[168, 216], [315, 210], [315, 242], [150, 242]]);
    ctx.fillStyle = vfill(ctx, 210, 242, [[0, '#2D74A8'], [1, '#1A4B78']]); ctx.fill();
    ctx.fillStyle = '#E8E1D0'; poly(ctx, [[168, 213], [315, 207], [315, 211], [167, 217]]); ctx.fill();
    ctx.fillStyle = '#C9C0AC'; poly(ctx, [[167, 213], [171, 213], [153, 242], [149, 242]]); ctx.fill();
    yacht(ctx, a, 190, 236, 120);
    // the low red car
    const car = (x, y) => {
      contact(ctx, x + 52, y + 1, 56, 5, 0.4, '#1A1A1A');
      ctx.beginPath();
      ctx.moveTo(x, y - 8);
      ctx.quadraticCurveTo(x + 2, y - 16, x + 14, y - 17);
      ctx.lineTo(x + 34, y - 19);
      ctx.quadraticCurveTo(x + 46, y - 31, x + 62, y - 31);
      ctx.quadraticCurveTo(x + 74, y - 30, x + 84, y - 21);
      ctx.lineTo(x + 102, y - 17);
      ctx.quadraticCurveTo(x + 108, y - 15, x + 108, y - 8);
      ctx.lineTo(x + 106, y - 3); ctx.lineTo(x + 2, y - 3); ctx.closePath();
      form(ctx, [x, y - 31, 108, 28], ['#F4685A', '#D3302A', '#8E1A18'], { ret: 5 });
      // glasshouse, dark, flat
      ctx.beginPath(); ctx.moveTo(x + 40, y - 20); ctx.quadraticCurveTo(x + 50, y - 29, x + 62, y - 29); ctx.quadraticCurveTo(x + 72, y - 28, x + 79, y - 21); ctx.closePath();
      ctx.fillStyle = '#2A3442'; ctx.fill();
      if (!a.small) { ctx.fillStyle = 'rgba(120,20,20,0.5)'; ctx.fillRect(x + 8, y - 12, 94, 1.6); ctx.fillStyle = '#F2E6B0'; ctx.fillRect(x + 101, y - 15, 5, 3); }
      for (const wx of [x + 22, x + 86]) {
        ctx.beginPath(); ctx.arc(wx, y - 4, 9, 0, TAU); ctx.fillStyle = '#1B1D22'; ctx.fill();
        ctx.beginPath(); ctx.arc(wx, y - 4, 4.5, 0, TAU); ctx.fillStyle = '#9AA0A6'; ctx.fill();
      }
    };
    car(16, 232);
  },
});

// ═══ BARCELONA #CE3829 · Sagrada spires above a curved broken-tile bench, a green lizard ═══
registerSouvenir('barcelona', {
  border: '#CE3829', label: 'Barcelona',
  draw(ctx, a) {
    const r = a.rnd;
    ctx.fillStyle = vfill(ctx, 60, 190, [[0, '#5EA6DA'], [0.7, '#B9DBEE'], [1, '#F2E3C8']]);
    ctx.fillRect(5, 60, 310, 130);
    // a crane over the works (it has always been there)
    if (!a.small) {
      ctx.strokeStyle = '#D9822B'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(276, 190); ctx.lineTo(276, 80); ctx.moveTo(228, 82); ctx.lineTo(312, 82); ctx.moveTo(276, 72); ctx.lineTo(240, 82); ctx.moveTo(276, 72); ctx.lineTo(306, 82); ctx.stroke();
      ctx.lineWidth = 1.2;
      ctx.beginPath(); for (let y = 86; y < 186; y += 8) { ctx.moveTo(273, y); ctx.lineTo(279, y + 8); } ctx.stroke();
      ctx.strokeStyle = '#3A3F48'; ctx.beginPath(); ctx.moveTo(240, 82); ctx.lineTo(240, 104); ctx.stroke();
    }
    // the basilica: a bank of tapered spires, the tallest at the centre
    const stone = ['#EBCB98', '#CDA06A', '#8F653C'];
    const far = ['#D8BE96', '#BB9C74', '#8C7354'];
    const spire = (x, top, w, base, tones, fin) => {
      ctx.beginPath();
      ctx.moveTo(x - w / 2, base);
      ctx.bezierCurveTo(x - w / 2, base - (base - top) * 0.5, x - w * 0.22, top + 8, x, top);
      ctx.bezierCurveTo(x + w * 0.22, top + 8, x + w / 2, base - (base - top) * 0.5, x + w / 2, base);
      ctx.closePath();
      form(ctx, [x - w / 2, top, w, base - top], tones);
      if (!a.small) { // the spiralling openings
        ctx.fillStyle = 'rgba(70,44,24,0.55)';
        for (let y = top + 18, i = 0; y < base - 8; y += 7, i++) {
          const t = (y - top) / (base - top), half = (w / 2) * Math.min(1, 0.35 + t * 0.9);
          const ox = ((i % 3) - 1) * half * 0.35;
          rr(ctx, x + ox - 1.8, y, 3.6, 4.2, 1.8); ctx.fill();
        }
      }
      if (fin) { // the coloured pinnacle
        ctx.beginPath(); ctx.arc(x, top - 3, 5.5, 0, TAU);
        ctx.fillStyle = lit(ctx, x - 5, top - 9, x + 5, top + 2, ['#F4D35E', '#E0A82E', '#A8701C']); ctx.fill();
        ctx.fillStyle = '#C8342C'; ctx.fillRect(x - 1.5, top - 13, 3, 8);
        ctx.fillStyle = '#FFFDF2'; ctx.beginPath(); ctx.arc(x, top - 14, 2.6, 0, TAU); ctx.fill();
      }
    };
    // back row (lighter with distance), then the central tower with its cross, then the four of the facade
    spire(106, 92, 18, 180, far, false);
    spire(214, 92, 18, 180, far, false);
    spire(140, 84, 20, 180, far, false);
    spire(180, 84, 20, 180, far, false);
    spire(160, 74, 28, 180, ['#F0DABA', '#D2B48A', '#9A7A54'], false);
    // the cross on the central tower
    ctx.fillStyle = '#FFFDF2';
    ctx.fillRect(158, 61, 4, 14); ctx.fillRect(153, 65, 14, 4);
    ctx.fillStyle = 'rgba(120,130,150,0.5)'; ctx.fillRect(160, 61, 2, 14); ctx.fillRect(160, 67, 7, 2);
    // the portal mass, low between the towers
    ctx.beginPath(); ctx.moveTo(92, 186); ctx.lineTo(92, 164); ctx.lineTo(160, 140); ctx.lineTo(228, 164); ctx.lineTo(228, 186); ctx.closePath();
    form(ctx, [92, 140, 136, 46], stone);
    ctx.fillStyle = 'rgba(70,44,24,0.6)';
    ctx.beginPath(); ctx.moveTo(152, 186); ctx.lineTo(152, 164); ctx.quadraticCurveTo(160, 150, 168, 164); ctx.lineTo(168, 186); ctx.closePath(); ctx.fill();
    // facade towers: tall, slender bottles
    spire(94, 98, 22, 186, stone, true);
    spire(124, 80, 24, 186, stone, true);
    spire(196, 80, 24, 186, stone, true);
    spire(226, 98, 22, 186, stone, true);
    // the serpentine bench: an undulating back of broken tile
    const top = (x) => 192 + Math.sin((x - 5) / 310 * Math.PI * 3.2 + 0.4) * 7;
    const bench = () => {
      ctx.beginPath(); ctx.moveTo(5, 218);
      for (let x = 5; x <= 315; x += 5) ctx.lineTo(x, top(x));
      ctx.lineTo(315, 218); ctx.closePath();
    };
    bench();
    ctx.save(); ctx.clip();
    mosaic(ctx, 5, 180, 315, 218, a.small ? 12 : 9, ['#F4F0E4', '#2F67B1', '#F2C230', '#D9582E', '#4FB9C5', '#F4F0E4', '#E68AA0', '#F4F0E4'], r);
    shadeOver(ctx, 5, 184, 315, 218, 0.45);
    ctx.restore();
    // the bench's rolled top edge
    ctx.strokeStyle = '#F4EEDF'; ctx.lineWidth = 4; ctx.lineJoin = 'round';
    ctx.beginPath(); for (let x = 5; x <= 315; x += 5) (x === 5 ? ctx.moveTo(x, top(x)) : ctx.lineTo(x, top(x))); ctx.stroke();
    // the terrace
    ctx.fillStyle = vfill(ctx, 216, 242, [[0, '#E9D3A6'], [1, '#C7AC7C']]);
    ctx.fillRect(5, 216, 310, 26);
    ctx.fillStyle = 'rgba(90,60,30,0.3)'; ctx.fillRect(5, 216, 310, 3);

    // the lizard: green shards, head up to the right, tail curling at the left, four splayed legs
    ctx.save();
    ctx.translate(0, 0);
    const spine = [[150, 226], [170, 230], [192, 230], [214, 226], [236, 220], [258, 214], [280, 208], [298, 202], [310, 198]];
    const width = [2.5, 4, 6, 9, 13, 15, 13, 10, 5];
    contact(ctx, 232, 236, 80, 6, 0.35, '#5A3A1A');
    const legs = [[226, 222, -16, -16], [226, 224, -20, 14], [278, 210, 4, -20], [280, 212, 20, 14]];
    const L = [], R = [];
    for (let i = 0; i < spine.length; i++) {
      const p = spine[i], q = spine[Math.min(spine.length - 1, i + 1)], o = spine[Math.max(0, i - 1)];
      const dx = q[0] - o[0], dy = q[1] - o[1], d = Math.hypot(dx, dy) || 1;
      L.push([p[0] + (dy / d) * width[i], p[1] - (dx / d) * width[i]]);
      R.push([p[0] - (dy / d) * width[i], p[1] + (dx / d) * width[i]]);
    }
    const lizard = () => {
      ctx.beginPath();
      // tail tip curls up and back
      ctx.moveTo(138, 214);
      ctx.quadraticCurveTo(134, 228, L[0][0], L[0][1]);
      for (const p of L.slice(1)) ctx.lineTo(p[0], p[1]);
      ctx.quadraticCurveTo(322, 194, R[R.length - 1][0], R[R.length - 1][1]);
      for (const p of R.slice(0, -1).reverse()) ctx.lineTo(p[0], p[1]);
      ctx.quadraticCurveTo(130, 238, 134, 216);
      ctx.closePath();
      for (const [x, y, dx, dy] of legs) {
        ctx.moveTo(x - 5, y); ctx.quadraticCurveTo(x + dx * 0.5 - 2, y + dy * 0.3, x + dx - 2, y + dy);
        ctx.lineTo(x + dx + 5, y + dy + (dy > 0 ? 1 : -1)); ctx.quadraticCurveTo(x + dx * 0.4 + 6, y + dy * 0.4, x + 6, y); ctx.closePath();
      }
    };
    lizard();
    ctx.strokeStyle = '#1F5A33'; ctx.lineWidth = 3.4; ctx.lineJoin = 'round'; ctx.stroke();
    lizard();
    ctx.save(); ctx.clip();
    mosaic(ctx, 126, 180, 320, 242, a.small ? 9 : 6.5, ['#3FA34D', '#7CC24A', '#2E8A4A', '#57B35A', '#8FD15A', '#3FA34D', '#F1C232', '#2C6FB7'], r, '#2F6E3E');
    shadeOver(ctx, 126, 190, 320, 242, 0.45);
    ctx.restore();
    // the eye
    ctx.fillStyle = '#FFFDF2'; ctx.beginPath(); ctx.arc(302, 198, 3.6, 0, TAU); ctx.fill();
    ctx.fillStyle = '#16202A'; ctx.beginPath(); ctx.arc(302.6, 198.4, 2.2, 0, TAU); ctx.fill();
    ctx.restore();
  },
});
