// ═══════════════════════════════════════════════
// ART · SOUVENIRS — Owner H (collection). §9: the 24 city magnets as small
// enamel reliefs, drawn as original vectors (no tracing, no filtered
// enlargements of the old WebPs, which stay in assets/ as fallbacks).
//
// Master: 320×256 A. Radius 34, brass rim 5, shaded amber return 9 along the
// bottom, city band 52 on top, illustration inside x 14–306, y 60–241. The
// enamel face is matte: soft directional modelling from the upper left
// (§2), an amber lower return, a shallow contact where forms overlap. No
// reflection arc, white nick, glint, emboss filter or cast UI shadow.
//
// registerSouvenir(id, { border, label?, handmade?, draw(ctx, a) })
//   draw paints the illustration only, in master A units; the blank (rim,
//   return, face, band and lettering) is painted around it by bake. a =
//   { small, rnd } — small is true below 96 CSS px: drop anything under 5 A
//   and the lettering (the name lives in the accessible label instead).
//   handmade: Ottawa's exception, skewed paper with a pencil edge, two tape
//   corners and no brass (the blank comes from paperBlank instead).
// souvenirCanvas(id, cssWidth, { dpr }) → a cached canvas at device size, or
//   null when the city has no drawing yet (callers fall back to the WebP).
//
// Adding a city (≈ 35–45 min each with the kit below): pick its border
// colour from §9, paint sky → far land → focal shape (≈60% of the height)
// → near ground with form(), ridge(), skylineRow(), water(), foamEdge(),
// and mark secondary bits with `if (!a.small)`.
// ═══════════════════════════════════════════════

export const SOUVENIR_SIZE = [320, 256];
const REG = new Map();
export function registerSouvenir(id, spec) { REG.set(id, spec); }
export const hasSouvenir = (id) => REG.has(id);
export const souvenirIds = () => [...REG.keys()];

// ── colour and shape kit ──
const BRASS = ['#F6DC8E', '#FFCE58', '#B76B2B'];
const INK = '#142C46';
const PAPER = '#FFFDF2';
function hex(c) { const n = parseInt(c.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
export function mix(a, b, t) {
  const x = hex(a), y = hex(b);
  const h = (v) => Math.round(v).toString(16).padStart(2, '0');
  return `#${h(x[0] + (y[0] - x[0]) * t)}${h(x[1] + (y[1] - x[1]) * t)}${h(x[2] + (y[2] - x[2]) * t)}`;
}
const rgba = (c, a) => { const [r, g, b] = hex(c); return `rgba(${r},${g},${b},${a})`; };
function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const seedOf = (id) => [...String(id)].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7);

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function poly(ctx, pts, close = true) {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  if (close) ctx.closePath();
}
/** A smooth closed outline through points (quadratic midpoints); [x, y, 1] keeps a hard corner. */
function smooth(ctx, pts) {
  const n = pts.length;
  ctx.beginPath();
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const start = pts[0][2] ? pts[0] : mid(pts[n - 1], pts[0]);
  ctx.moveTo(start[0], start[1]);
  for (let i = 0; i < n; i++) {
    const p = pts[(i + (pts[0][2] ? 1 : 0)) % n], q = pts[(i + 1 + (pts[0][2] ? 1 : 0)) % n];
    if (p[2]) { ctx.lineTo(p[0], p[1]); continue; }
    const m = mid(p, q);
    ctx.quadraticCurveTo(p[0], p[1], m[0], m[1]);
  }
  ctx.closePath();
}
/** Like smooth(), but appends a closed subpath to the current path. */
function smoothPath(ctx, pts) {
  const n = pts.length, h = !!pts[0][2];
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const start = h ? pts[0] : mid(pts[n - 1], pts[0]);
  ctx.moveTo(start[0], start[1]);
  for (let i = 0; i < n; i++) {
    const p = pts[(i + (h ? 1 : 0)) % n], q = pts[(i + 1 + (h ? 1 : 0)) % n];
    if (p[2]) { ctx.lineTo(p[0], p[1]); continue; }
    const m = mid(p, q);
    ctx.quadraticCurveTo(p[0], p[1], m[0], m[1]);
  }
  ctx.closePath();
}
/** Linear modelling across a box from the upper left: lit → mid (54%) → shade. */
function lit(ctx, x0, y0, x1, y1, [l, m, d], k = 1) {
  const g = ctx.createLinearGradient(x0, y0, x0 + (x1 - x0) * k, y0 + (y1 - y0) * k);
  g.addColorStop(0, l); g.addColorStop(0.54, m); g.addColorStop(1, d);
  return g;
}
/** Fill the current path as a modelled form, then a soft amber return along its lower edge. */
function form(ctx, box, tones, { ret = 0, k = 1 } = {}) {
  const [x, y, w, h] = box;
  ctx.fillStyle = lit(ctx, x, y, x + w * 0.65, y + h, tones, k);
  ctx.fill();
  if (ret > 0) {
    ctx.save();
    ctx.clip();
    const g = ctx.createLinearGradient(0, y + h - ret, 0, y + h);
    g.addColorStop(0, rgba(tones[2], 0));
    g.addColorStop(1, rgba(mix(tones[2], '#8A4A20', 0.35), 0.55));
    ctx.fillStyle = g;
    ctx.fillRect(x - 2, y + h - ret, w + 4, ret + 2);
    ctx.restore();
  }
}
/** Vertical fill for skies and water: top → bottom. */
function vfill(ctx, y0, y1, stops) {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  stops.forEach(([t, c]) => g.addColorStop(t, c));
  return g;
}
/** A jagged ridge line from x0 to x1 (pts are peaks), filled down to base. */
function ridge(ctx, pts, base) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], base);
  for (const [x, y] of pts) ctx.lineTo(x, y);
  ctx.lineTo(pts[pts.length - 1][0], base);
  ctx.closePath();
}
/** A spruce in profile: straight leader, swept tiers, lit on the left. */
function spruce(ctx, x, base, h, tones) {
  const w = h * 0.42, tiers = 5;
  for (let i = 0; i < tiers; i++) {
    const k = i / (tiers - 1);
    const ty = base - h + h * 0.9 * k + h * 0.05;
    const tw = (0.25 + 0.75 * k) * w * 0.5;
    const top = ty - h * 0.2;
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.quadraticCurveTo(x - tw * 0.4, ty, x - tw, ty + h * 0.08);
    ctx.lineTo(x + tw, ty + h * 0.08);
    ctx.quadraticCurveTo(x + tw * 0.4, ty, x, top);
    ctx.closePath();
    ctx.fillStyle = lit(ctx, x - tw, top, x + tw, ty + h * 0.08, tones);
    ctx.fill();
  }
}
/** Broken ivory foam: a band along a path with a scalloped edge (foam tips are the only near-white). */
function foamStrokes(ctx, x0, x1, y, n, r, len = [10, 26], col = PAPER) {
  ctx.fillStyle = col;
  for (let i = 0; i < n; i++) {
    const x = x0 + (x1 - x0) * r(), l = len[0] + (len[1] - len[0]) * r();
    ctx.beginPath(); ctx.ellipse(x, y + (r() - 0.5) * 6, l / 2, 1.6 + r() * 1.2, 0, 0, Math.PI * 2); ctx.fill();
  }
}

// ── the blank: brass rim, amber return, matte face, city band ──
function enamelBlank(ctx, spec, a, paint) {
  // amber return below the face (the thickness of the relief)
  rr(ctx, 0, 9, 320, 247, 34);
  ctx.fillStyle = lit(ctx, 0, 9, 320, 256, [mix(BRASS[2], '#000000', 0.05), BRASS[2], mix(BRASS[2], '#4A2410', 0.45)]);
  ctx.fill();
  // brass rim: matte, lit from the upper left, darker lower right
  rr(ctx, 0, 0, 320, 247, 34);
  ctx.fillStyle = lit(ctx, 0, 0, 320, 247, BRASS);
  ctx.fill();
  // face
  ctx.save();
  rr(ctx, 5, 5, 310, 237, 29);
  ctx.clip();
  ctx.fillStyle = spec.face || '#E9EFEA';
  ctx.fillRect(5, 5, 310, 237);
  // illustration window
  ctx.save();
  ctx.beginPath(); ctx.rect(5, 60, 310, 182); ctx.clip();
  paint();
  ctx.restore();
  // band: the city colour, raised a little above the picture (shallow contact under it)
  const band = spec.border;
  ctx.fillStyle = lit(ctx, 5, 5, 315, 57, [mix(band, '#FFFFFF', 0.12), band, mix(band, '#000000', 0.22)], 0.9);
  ctx.fillRect(5, 5, 310, 52);
  const c = ctx.createLinearGradient(0, 57, 0, 66);
  c.addColorStop(0, 'rgba(20,32,48,0.34)'); c.addColorStop(1, 'rgba(20,32,48,0)');
  ctx.fillStyle = c;
  ctx.fillRect(5, 57, 310, 9);
  // brass divider between band and picture
  ctx.fillStyle = lit(ctx, 5, 56, 315, 61, BRASS);
  ctx.fillRect(5, 56, 310, 4);
  if (!a.small) lettering(ctx, spec.label, 160, 33, PAPER);
  ctx.restore();
  // the inner edge of the rim catches a soft shade on its lower right (relief, not a highlight)
  ctx.save();
  rr(ctx, 5, 5, 310, 237, 29);
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(90,48,16,0.35)';
  ctx.stroke();
  ctx.restore();
}
function lettering(ctx, text, x, y, col, { size = 28, rot = 0 } = {}) {
  if (!text) return;
  let s = size;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const font = (px) => `850 ${px}px "Nunito Sans", "Noto Naskh Arabic", system-ui, sans-serif`;
  ctx.font = font(s);
  while (s > 22 && ctx.measureText(text).width > 270) { s -= 1; ctx.font = font(s); }
  ctx.fillStyle = col;
  ctx.fillText(text, 0, 1);
  ctx.restore();
}

// ── the handmade blank: Ottawa, made by the crew on paper ──
function paperBlank(ctx, spec, a, paint) {
  const r = rng(seedOf('ottawa-paper'));
  // a sheet cut by hand, set a little crooked
  const P = [[10, 10], [311, 3], [316, 246], [5, 251]];
  poly(ctx, P);
  ctx.fillStyle = lit(ctx, 5, 3, 316, 251, ['#FFF9EA', '#FBF1DA', '#EADBB8']);
  ctx.fill();
  ctx.save();
  poly(ctx, P);
  ctx.clip();
  // marker band, filled by hand: the edge wanders
  ctx.beginPath();
  ctx.moveTo(10, 14);
  for (let x = 10; x <= 312; x += 12) ctx.lineTo(x, 12 - (x / 312) * 7 + (r() - 0.5) * 1.4);
  for (let x = 312; x >= 10; x -= 12) ctx.lineTo(x, 60 - (x / 312) * 6 + (r() - 0.5) * 2.4);
  ctx.closePath();
  ctx.fillStyle = spec.border;
  ctx.fill();
  ctx.save();
  ctx.beginPath(); ctx.moveTo(8, 58); ctx.lineTo(318, 50); ctx.lineTo(318, 250); ctx.lineTo(4, 252); ctx.closePath(); ctx.clip();
  paint();
  ctx.restore();
  if (!a.small) lettering(ctx, spec.label, 160, 34, PAPER, { rot: -0.022 });
  ctx.restore();
  // pencil edge instead of brass: two light passes, never quite closing
  const pencil = (dx, dy, w, alpha) => {
    ctx.strokeStyle = `rgba(78,74,70,${alpha})`;
    ctx.lineWidth = w;
    ctx.lineCap = 'round';
    ctx.beginPath();
    const inset = [[16, 16], [305, 9], [309, 240], [11, 244]];
    for (let i = 0; i < 4; i++) {
      const p = inset[i], q = inset[(i + 1) % 4];
      const steps = 9;
      for (let k = 0; k <= steps; k++) {
        const t = k / steps;
        const x = p[0] + (q[0] - p[0]) * t + dx + (r() - 0.5) * 1.6;
        const y = p[1] + (q[1] - p[1]) * t + dy + (r() - 0.5) * 1.6;
        if (k === 0) ctx.moveTo(x + (r() - 0.5) * 3, y); else ctx.lineTo(x, y);
      }
    }
    ctx.stroke();
  };
  pencil(0, 0, 2, 0.85);
  if (!a.small) pencil(1.2, -0.8, 1.2, 0.45);
  // two tape corners, slightly translucent, torn ends
  const tape = (x, y, rot) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.beginPath();
    ctx.moveTo(-34, -11);
    for (let k = 0; k <= 4; k++) ctx.lineTo(-34 + (k % 2 ? 2.5 : 0), -11 + k * 5.5);
    ctx.lineTo(34, 11);
    for (let k = 4; k >= 0; k--) ctx.lineTo(34 - (k % 2 ? 2.5 : 0), -11 + k * 5.5);
    ctx.closePath();
    ctx.fillStyle = 'rgba(236,224,186,0.82)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(170,150,105,0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  };
  tape(22, 16, -0.72);
  tape(300, 236, -0.62);
}

/** A wobbling pencil line through points (deterministic). */
function pencilLine(ctx, pts, r, { w = 2.2, col = '#4E4A46', close = false } = {}) {
  ctx.save();
  ctx.strokeStyle = col;
  ctx.lineWidth = w;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  const all = close ? [...pts, pts[0]] : pts;
  all.forEach(([x, y], i) => {
    const jx = (r() - 0.5) * 1.4, jy = (r() - 0.5) * 1.4;
    if (i === 0) ctx.moveTo(x + jx, y + jy);
    else {
      const [px, py] = all[i - 1];
      ctx.quadraticCurveTo((px + x) / 2 + (r() - 0.5) * 2.2, (py + y) / 2 + (r() - 0.5) * 2.2, x + jx, y + jy);
    }
  });
  ctx.stroke();
  ctx.restore();
}
/** A flat marker fill with a pencil outline, the crew's drawing style. */
function sketch(ctx, pts, fill, r, { w = 2.2, wob = 1.2 } = {}) {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x + (r() - 0.5) * wob, y + (r() - 0.5) * wob) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  pencilLine(ctx, pts, r, { w, close: true });
}

// ═══ VANCOUVER #087B80 · floatplane below a snowy skyline and white sails, carved pole at right ═══
registerSouvenir('vancouver', {
  border: '#087B80', label: 'Vancouver',
  draw(ctx, a) {
    const r = a.rnd;
    // sky, paler at the mountains
    ctx.fillStyle = vfill(ctx, 60, 170, [[0, '#8FCAD6'], [1, '#DDF0EC']]);
    ctx.fillRect(5, 60, 310, 120);
    // North Shore mountains with snow caps, shade on their right faces
    const peaks = [[5, 132], [44, 104], [78, 120], [126, 86], [170, 116], [214, 96], [262, 118], [315, 108]];
    ridge(ctx, peaks, 172);
    ctx.fillStyle = lit(ctx, 5, 86, 315, 172, ['#7F9FB8', '#6283A0', '#4B6A88']);
    ctx.fill();
    for (let i = 1; i < peaks.length - 1; i++) {
      const [px, py] = peaks[i], [lx, ly] = peaks[i - 1], [nx, ny] = peaks[i + 1];
      const d = 16 + (i % 2) * 6;
      const L = [px + (lx - px) * (d / Math.hypot(lx - px, ly - py)) * 1.4, py + d * 0.9];
      const R = [px + (nx - px) * (d / Math.hypot(nx - px, ny - py)) * 1.4, py + d * 0.9];
      ctx.beginPath();
      ctx.moveTo(L[0], L[1]);
      ctx.lineTo(px, py);
      ctx.lineTo(R[0], R[1]);
      ctx.lineTo(R[0] - 6, R[1] - 3); ctx.lineTo(px + 3, py + d * 0.7); ctx.lineTo(px - 4, py + d * 0.95); ctx.lineTo(L[0] + 5, L[1] - 2);
      ctx.closePath();
      ctx.fillStyle = '#F4F9FA';
      ctx.fill();
      // shade side of the snow
      ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(R[0], R[1]); ctx.lineTo(R[0] - 6, R[1] - 3); ctx.lineTo(px + 3, py + d * 0.7); ctx.closePath();
      ctx.fillStyle = '#C9DCE6'; ctx.fill();
    }
    // the downtown skyline: glass towers, lit on the left
    const towers = [[22, 18, 30], [42, 14, 46], [58, 20, 36], [80, 16, 58], [98, 22, 40], [122, 14, 50], [138, 20, 64], [160, 16, 44], [178, 22, 54], [202, 18, 36], [222, 16, 48], [240, 20, 30]];
    for (const [x, w, h] of towers) {
      const top = 176 - h;
      ctx.beginPath(); ctx.rect(x, top, w, h);
      ctx.fillStyle = lit(ctx, x, top, x + w, top + h, ['#A9D2DA', '#7FB1BF', '#557F93']);
      ctx.fill();
      if (!a.small) {
        ctx.fillStyle = 'rgba(52,87,118,0.35)';
        for (let y = top + 5; y < 172; y += 6) ctx.fillRect(x + 2, y, w - 4, 1.5);
      }
    }
    // Gate 1, order 16: the white plane sat close in value to the glass towers.
    // Darken only the skyline directly behind the airframe to #48748A, keeping a
    // 5 A margin of that darker value clear around the wing and fuselage.
    ctx.save();
    {
      // the clip is the silhouette grown by 5 A (stroke of 10 around the filled hull)
      const m = document.createElement('canvas');
      const T = ctx.getTransform();
      m.width = Math.max(1, Math.round(320 * T.a)); m.height = Math.max(1, Math.round(256 * T.d));
      const k = m.getContext('2d');
      k.scale(T.a, T.d);
      k.translate(150, 170); k.rotate(-0.06);
      k.beginPath();
      smoothPath(k, [[-112, -12], [-60, -20], [40, -24], [78, -20], [100, -8], [100, 10], [70, 18], [-40, 16], [-110, 2]]);
      smoothPath(k, [[-60, -28, 1], [84, -32], [92, -27], [84, -22], [-60, -22, 1]]);
      smoothPath(k, [[-104, -8, 1], [-118, -48], [-102, -50], [-80, -10, 1]]);
      k.fillStyle = '#000'; k.fill();
      k.lineWidth = 10; k.lineJoin = 'round'; k.strokeStyle = '#000'; k.stroke();
      // the darker towers on their own layer, then kept only inside the grown silhouette
      const d = document.createElement('canvas');
      d.width = m.width; d.height = m.height;
      const q = d.getContext('2d');
      q.scale(T.a, T.d);
      for (const [x, w, h] of towers) {
        const top = 176 - h;
        q.fillStyle = lit(q, x, top, x + w, top + h, ['#5A87A0', '#48748A', '#36596E']);
        q.fillRect(x, top, w, h);
      }
      q.setTransform(1, 0, 0, 1, 0, 0);
      q.globalCompositeOperation = 'destination-in';
      q.drawImage(m, 0, 0);
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(d, T.e, T.f); ctx.restore();
    }
    ctx.restore();
    // white sails on the waterfront (the convention roof)
    const sails = [[30, 22], [48, 28], [66, 24], [84, 30], [102, 20]];
    for (const [x, h] of sails) {
      ctx.beginPath(); ctx.moveTo(x - 11, 178); ctx.lineTo(x, 178 - h); ctx.lineTo(x + 11, 178); ctx.closePath();
      ctx.fillStyle = PAPER; ctx.fill();
      ctx.beginPath(); ctx.moveTo(x, 178 - h); ctx.lineTo(x + 11, 178); ctx.lineTo(x + 2, 178); ctx.closePath();
      ctx.fillStyle = '#CFE0E2'; ctx.fill();
    }
    ctx.fillStyle = '#4B6A78'; ctx.fillRect(5, 177, 260, 4); // the seawall line
    // harbour water
    ctx.fillStyle = vfill(ctx, 180, 242, [[0, '#3FA4B0'], [1, '#1D6A80']]);
    ctx.fillRect(5, 180, 310, 62);
    if (!a.small) {
      ctx.fillStyle = 'rgba(160,220,222,0.65)';
      for (let i = 0; i < 16; i++) { const y = 186 + r() * 52; ctx.fillRect(10 + r() * 280, y, 10 + r() * 26, 1.6); }
    }
    // the carved pole at right, standing on its rock
    ctx.beginPath(); ctx.ellipse(286, 238, 30, 12, 0, 0, Math.PI * 2);
    ctx.fillStyle = lit(ctx, 256, 226, 316, 250, ['#6E7A6A', '#4F5B4C', '#323B31']); ctx.fill();
    const px = 272, pw = 28;
    rr(ctx, px, 92, pw, 144, 6);
    form(ctx, [px, 92, pw, 144], ['#B47A52', '#8A5638', '#5C3524'], { ret: 6 });
    const faces = [[100, '#B8322C'], [136, '#2E8C86'], [172, '#B8322C'], [206, '#1E2A36']];
    for (const [fy, c] of faces) {
      ctx.fillStyle = '#1B1B22';
      ctx.beginPath(); ctx.ellipse(px + 8, fy + 8, 4.5, 3.2, 0, 0, Math.PI * 2); ctx.ellipse(px + 20, fy + 8, 4.5, 3.2, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = c;
      rr(ctx, px + 5, fy + 17, 18, 6, 3); ctx.fill();
      if (!a.small) { ctx.fillStyle = 'rgba(40,20,10,0.35)'; ctx.fillRect(px + 1, fy + 30, pw - 2, 2.5); }
    }
    // wings at the top
    ctx.beginPath();
    ctx.moveTo(px + pw / 2, 84);
    ctx.quadraticCurveTo(px - 18, 80, px - 22, 96); ctx.lineTo(px + 2, 100);
    ctx.lineTo(px + pw - 2, 100); ctx.lineTo(px + pw + 18, 96);
    ctx.quadraticCurveTo(px + pw + 16, 80, px + pw / 2, 84);
    ctx.closePath();
    form(ctx, [px - 22, 80, pw + 44, 20], ['#3C9C95', '#2E8C86', '#1E5E5A']);
    ctx.beginPath(); ctx.moveTo(px + pw / 2 - 5, 86); ctx.lineTo(px + pw / 2 + 12, 92); ctx.lineTo(px + pw / 2 - 2, 96); ctx.closePath();
    ctx.fillStyle = '#E8B44A'; ctx.fill();

    // the floatplane, banking a little as it comes down onto the harbour
    ctx.save();
    ctx.translate(150, 170);
    ctx.rotate(-0.06);
    const body = ['#FFFDF2', '#ECE6D6', '#B9B2A1'];
    // far float and struts first (behind)
    ctx.strokeStyle = '#6F7A82'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-34, 8); ctx.lineTo(-44, 36); ctx.moveTo(30, 8); ctx.lineTo(36, 36); ctx.stroke();
    smooth(ctx, [[-92, 34, 1], [70, 34], [96, 38], [70, 44], [-88, 44, 1]]);
    ctx.fillStyle = '#9FA7A8'; ctx.fill();
    // tail fin
    smooth(ctx, [[-104, -8, 1], [-118, -48], [-102, -50], [-80, -10, 1]]);
    form(ctx, [-118, -50, 38, 42], body);
    ctx.beginPath(); ctx.moveTo(-118, -48); ctx.lineTo(-102, -50); ctx.lineTo(-99, -38); ctx.lineTo(-114, -36); ctx.closePath();
    ctx.fillStyle = '#C8483C'; ctx.fill();
    // fuselage
    smooth(ctx, [[-112, -12], [-60, -20], [40, -24], [78, -20], [100, -8], [100, 10], [70, 18], [-40, 16], [-110, 2]]);
    form(ctx, [-112, -24, 212, 42], body, { ret: 7 });
    // cheat line along the side, cockpit glass
    ctx.save();
    smooth(ctx, [[-112, -12], [-60, -20], [40, -24], [78, -20], [100, -8], [100, 10], [70, 18], [-40, 16], [-110, 2]]);
    ctx.clip();
    ctx.fillStyle = '#C8483C';
    ctx.beginPath(); ctx.moveTo(-112, 0); ctx.quadraticCurveTo(0, -6, 104, 0); ctx.lineTo(104, 6); ctx.quadraticCurveTo(0, 0, -112, 6); ctx.closePath(); ctx.fill();
    ctx.restore();
    smooth(ctx, [[44, -22, 1], [74, -19], [88, -10, 1], [46, -10, 1]]);
    ctx.fillStyle = lit(ctx, 44, -22, 88, -10, ['#9CC9D6', '#5F93AA', '#345776']); ctx.fill();
    if (!a.small) {
      ctx.fillStyle = '#345776';
      for (let i = 0; i < 4; i++) { rr(ctx, -30 + i * 17, -15, 11, 8, 2); ctx.fill(); }
    }
    // high wing, edge-on with its lit upper surface
    smooth(ctx, [[-60, -28, 1], [84, -32], [92, -27], [84, -22], [-60, -22, 1]]);
    form(ctx, [-60, -32, 152, 10], ['#FFFDF2', '#E4DECF', '#A9A293']);
    ctx.strokeStyle = '#6F7A82'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(-6, -22); ctx.lineTo(10, 14); ctx.stroke();
    // nose and propeller disc
    ctx.beginPath(); ctx.ellipse(103, 1, 4, 12, 0, 0, Math.PI * 2); ctx.fillStyle = '#5B6670'; ctx.fill();
    ctx.beginPath(); ctx.ellipse(107, 1, 2.2, 22, 0, 0, Math.PI * 2); ctx.fillStyle = 'rgba(60,70,80,0.55)'; ctx.fill();
    // near float and struts
    ctx.strokeStyle = '#59646C'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(-40, 14); ctx.lineTo(-52, 42); ctx.moveTo(34, 16); ctx.lineTo(44, 42); ctx.stroke();
    smooth(ctx, [[-100, 40, 1], [76, 40], [106, 45], [76, 52], [-96, 52, 1]]);
    form(ctx, [-100, 40, 206, 12], ['#F2EEE2', '#D4CEBF', '#8F897B'], { ret: 4 });
    ctx.restore();
    // spray where the floats touch the water
    foamStrokes(ctx, 70, 270, 226, a.small ? 4 : 9, r, [12, 30]);
  },
});

// ═══ TOFINO #255390 · curling breaker and yellow surfboard, forest point and fin ═══
registerSouvenir('tofino', {
  border: '#255390', label: 'Tofino',
  draw(ctx, a) {
    const r = a.rnd;
    ctx.fillStyle = vfill(ctx, 60, 172, [[0, '#B7CFD9'], [1, '#E7EFEE']]);
    ctx.fillRect(5, 60, 310, 120);
    if (!a.small) { // a low overcast bank, soft, close to the sky's value
      ctx.fillStyle = 'rgba(255,253,242,0.45)';
      ctx.beginPath(); ctx.ellipse(110, 88, 120, 12, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(160,182,192,0.35)';
      ctx.beginPath(); ctx.ellipse(120, 96, 110, 7, 0, 0, Math.PI * 2); ctx.fill();
    }
    // forest point on the right: one headland, one stand of spruce
    smooth(ctx, [[190, 176, 1], [214, 150], [246, 132], [290, 124], [318, 122, 1], [318, 178, 1]]);
    ctx.fillStyle = lit(ctx, 190, 122, 318, 178, ['#3E6E5E', '#2C5648', '#1C3E34']); ctx.fill();
    const tones = ['#4F8A6C', '#2A5E4C', '#173E33'];
    const trees = [[222, 146, 34], [236, 138, 46], [252, 132, 52], [266, 128, 44], [280, 126, 58], [296, 124, 50], [310, 124, 40]];
    for (const [x, b, h] of trees) spruce(ctx, x, b + 6, h, tones);
    ctx.fillStyle = '#1F3A31'; ctx.fillRect(200, 168, 120, 10);
    // the sea, deep blue to the shore
    ctx.fillStyle = vfill(ctx, 168, 242, [[0, '#2C83A8'], [1, '#174B70']]);
    ctx.fillRect(5, 168, 310, 74);
    // the breaker: a face rising out of the swell and a lip pitching over to the left
    const face = [[300, 236, 1], [252, 214], [214, 176], [178, 128], [140, 92], [104, 80], [72, 86], [48, 104], [38, 128], [52, 150], [74, 158], [82, 142], [76, 124], [92, 112], [116, 118], [140, 150], [150, 200], [130, 236, 1]];
    smooth(ctx, face);
    ctx.fillStyle = lit(ctx, 60, 80, 300, 236, ['#5FC2C8', '#2B8FB0', '#164F78'], 1.1);
    ctx.fill();
    // the barrel's shadowed inside
    smooth(ctx, [[82, 142], [76, 124], [92, 112], [116, 118], [134, 146], [140, 190], [118, 196], [96, 170]]);
    ctx.fillStyle = lit(ctx, 76, 112, 140, 196, ['#1E6488', '#134A6C', '#0C3350']); ctx.fill();
    // translucent green where the lip thins (a colour of the water, not a highlight)
    smooth(ctx, [[150, 104], [176, 124], [196, 150], [182, 156], [160, 132], [138, 116]]);
    ctx.fillStyle = 'rgba(126,212,200,0.55)'; ctx.fill();
    // foam along the lip and pouring off it
    ctx.strokeStyle = PAPER; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.lineWidth = 9;
    ctx.beginPath(); ctx.moveTo(196, 152); ctx.bezierCurveTo(170, 108, 132, 82, 96, 82); ctx.bezierCurveTo(70, 84, 46, 102, 42, 128); ctx.stroke();
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(46, 132); ctx.quadraticCurveTo(54, 152, 74, 156); ctx.stroke();
    ctx.fillStyle = PAPER;
    const bz = (t, a0, a1, a2, a3) => (1 - t) ** 3 * a0 + 3 * (1 - t) ** 2 * t * a1 + 3 * (1 - t) * t * t * a2 + t ** 3 * a3;
    for (let i = 0; i < (a.small ? 4 : 9); i++) { // a scalloped crest riding the lip line
      const t = 0.08 + (i / 8) * 0.84;
      ctx.beginPath(); ctx.arc(bz(t, 196, 170, 132, 96) + 2, bz(t, 152, 108, 82, 82) - 4, 4 + r() * 2.5, 0, Math.PI * 2); ctx.fill();
    }
    // whitewater at the foot of the wave and across the inside
    ctx.fillStyle = PAPER;
    smooth(ctx, [[20, 214], [60, 196], [104, 200], [150, 210], [196, 212], [230, 222], [214, 232], [150, 228], [90, 232], [30, 230]]);
    ctx.fill();
    ctx.fillStyle = 'rgba(210,228,232,0.9)';
    smooth(ctx, [[30, 226], [90, 220], [160, 222], [212, 228], [150, 234], [60, 236]]);
    ctx.fill();
    // the yellow board, riding the face
    ctx.save();
    ctx.translate(196, 182);
    ctx.rotate(-0.5);
    smooth(ctx, [[-46, 0], [-36, -8], [30, -9], [52, -3], [52, 3], [30, 9], [-36, 8]]);
    form(ctx, [-46, -9, 98, 18], ['#FFE07A', '#F4C230', '#C98E12'], { ret: 4 });
    ctx.strokeStyle = '#C8483C'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(-40, 0); ctx.lineTo(48, 0); ctx.stroke();
    // its fin, just showing under the tail
    ctx.beginPath(); ctx.moveTo(-34, 8); ctx.lineTo(-26, 18); ctx.lineTo(-22, 8); ctx.closePath();
    ctx.fillStyle = '#2A3440'; ctx.fill();
    ctx.restore();
    // a dorsal fin out past the break
    if (!a.small) {
      ctx.beginPath(); ctx.moveTo(262, 196); ctx.quadraticCurveTo(266, 180, 274, 176); ctx.quadraticCurveTo(272, 188, 280, 196); ctx.closePath();
      ctx.fillStyle = '#141C24'; ctx.fill();
      foamStrokes(ctx, 250, 290, 197, 3, r, [8, 16], 'rgba(255,253,242,0.8)');
    }
  },
});

// ═══ RABAT #B76242 · flat Hassan Tower and horseshoe gate, pale colonnade, green base ═══
registerSouvenir('rabat', {
  border: '#B76242', label: 'Rabat',
  draw(ctx, a) {
    ctx.fillStyle = vfill(ctx, 60, 200, [[0, '#9ED0E6'], [0.7, '#DCEBEE'], [1, '#F3E9D6']]);
    ctx.fillRect(5, 60, 310, 150);
    // the pale esplanade and the green base
    ctx.fillStyle = vfill(ctx, 190, 216, [[0, '#F1E5CF'], [1, '#DCCAA9']]);
    ctx.fillRect(5, 190, 310, 26);
    ctx.beginPath(); ctx.rect(5, 214, 310, 28);
    form(ctx, [5, 214, 310, 28], ['#6CAF5C', '#4E8F45', '#356A33']);
    ctx.fillStyle = '#86C06E'; ctx.fillRect(5, 214, 310, 3);
    // colonnade: two rows of column stumps, back row smaller
    const column = (x, base, w, h) => {
      rr(ctx, x - w / 2, base - h, w, h, w * 0.3);
      form(ctx, [x - w / 2, base - h, w, h], ['#FFF8EC', '#EADCC6', '#BFAE93']);
      ctx.beginPath(); ctx.ellipse(x, base - h, w / 2, w * 0.18, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#FFF6E6'; ctx.fill();
      ctx.beginPath(); ctx.ellipse(x + 1, base, w * 0.62, w * 0.16, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(120,96,70,0.35)'; ctx.fill();
    };
    for (let i = 0; i < 9; i++) column(108 + i * 11 - (i > 5 ? 0 : 0), 198, 6, 9 + (i % 3) * 2);
    for (let i = 0; i < 7; i++) column(104 + i * 18, 212, 10, 15 + ((i * 7) % 5) * 2);
    // the horseshoe gate on the left: a deep ochre block, coping on top
    const gx = 18, gy = 104, gw = 84, gh = 104;
    ctx.beginPath(); ctx.rect(gx, gy, gw, gh);
    form(ctx, [gx, gy, gw, gh], ['#E7AD78', '#D29363', '#A86A42'], { ret: 6 });
    ctx.fillStyle = '#F3DDBD'; ctx.fillRect(gx - 3, gy - 6, gw + 6, 8);
    if (!a.small) for (let i = 0; i < 6; i++) { ctx.fillStyle = '#F3DDBD'; ctx.fillRect(gx + 2 + i * 14.5, gy - 14, 9, 9); }
    // the arch frame and its horseshoe opening (wider than a half circle, narrowing at the foot)
    const ax = gx + gw / 2, ay = gy + 54;
    ctx.beginPath(); ctx.arc(ax, ay, 30, Math.PI * 0.82, Math.PI * 2.18); ctx.lineTo(ax + 23, gy + gh); ctx.lineTo(ax - 23, gy + gh); ctx.closePath();
    ctx.fillStyle = '#E9B27C'; ctx.fill();
    ctx.beginPath(); ctx.arc(ax, ay, 22, Math.PI * 0.8, Math.PI * 2.2); ctx.lineTo(ax + 15, gy + gh); ctx.lineTo(ax - 15, gy + gh); ctx.closePath();
    ctx.fillStyle = lit(ctx, ax - 22, ay - 22, ax + 22, gy + gh, ['#7A4630', '#5A3122', '#3A1E16']); ctx.fill();
    if (!a.small) { // the carved band framing the arch
      ctx.strokeStyle = '#B97648'; ctx.lineWidth = 2;
      ctx.strokeRect(gx + 8, gy + 14, gw - 16, gh - 14);
    }
    // the Hassan Tower: square, unfinished, flat on top; front face and a slim right return
    const tx = 176, tw = 60, side = 14, top = 70, base = 204;
    ctx.beginPath(); ctx.moveTo(tx + tw, top); ctx.lineTo(tx + tw + side, top + 6); ctx.lineTo(tx + tw + side, base); ctx.lineTo(tx + tw, base); ctx.closePath();
    ctx.fillStyle = lit(ctx, tx + tw, top, tx + tw + side, base, ['#B97A4D', '#9E6440', '#7A4A30']); ctx.fill();
    ctx.beginPath(); ctx.rect(tx, top, tw, base - top);
    form(ctx, [tx, top, tw, base - top], ['#E8B482', '#D29A66', '#A86C45'], { ret: 10 });
    // flat parapet
    ctx.fillStyle = '#F0C795'; ctx.fillRect(tx - 2, top - 3, tw + 4, 5);
    ctx.fillStyle = '#B07048'; ctx.beginPath(); ctx.moveTo(tx + tw + 2, top - 3); ctx.lineTo(tx + tw + side + 1, top + 3); ctx.lineTo(tx + tw + side + 1, top + 7); ctx.lineTo(tx + tw + 2, top + 2); ctx.closePath(); ctx.fill();
    // three stacked panels of sebka relief, each under a pointed arch
    const panel = (py, ph, lattice) => {
      const px = tx + 12, pw = tw - 24;
      ctx.beginPath(); ctx.moveTo(px, py + ph); ctx.lineTo(px, py + ph * 0.35); ctx.quadraticCurveTo(px + pw / 2, py - ph * 0.05, px + pw, py + ph * 0.35); ctx.lineTo(px + pw, py + ph); ctx.closePath();
      ctx.fillStyle = '#B97A4D'; ctx.fill();
      if (lattice && !a.small) {
        ctx.save(); ctx.clip();
        ctx.strokeStyle = '#E2A672'; ctx.lineWidth = 1.6;
        for (let k = -4; k < 8; k++) { ctx.beginPath(); ctx.moveTo(px + k * 8, py + ph); ctx.lineTo(px + k * 8 + ph, py); ctx.stroke(); ctx.beginPath(); ctx.moveTo(px + k * 8, py); ctx.lineTo(px + k * 8 + ph, py + ph); ctx.stroke(); }
        ctx.restore();
      }
    };
    panel(82, 34, true);
    panel(124, 30, true);
    // windows low on the shaft
    ctx.fillStyle = '#5B3828';
    rr(ctx, tx + 25, 162, 10, 18, 5); ctx.fill();
    if (!a.small) { rr(ctx, tx + 14, 186, 7, 10, 3.5); ctx.fill(); rr(ctx, tx + 39, 186, 7, 10, 3.5); ctx.fill(); }
    // contact where the tower meets the esplanade
    const c = ctx.createLinearGradient(0, base - 2, 0, base + 6);
    c.addColorStop(0, 'rgba(90,52,30,0.4)'); c.addColorStop(1, 'rgba(90,52,30,0)');
    ctx.fillStyle = c; ctx.fillRect(tx - 6, base - 2, tw + side + 12, 8);
  },
});

// ═══ OTTAWA #B83B31 · the handmade exception: home, the crooked net, the copper tower, a maple leaf ═══
registerSouvenir('ottawa', {
  border: '#B83B31', label: 'Ottawa', handmade: true,
  draw(ctx, a) {
    const r = a.rnd;
    // the Peace Tower behind, sandstone with a copper roof gone green
    sketch(ctx, [[44, 194], [44, 108], [74, 108], [74, 194]], '#EAD9B4', r);
    sketch(ctx, [[40, 110], [59, 66], [78, 110]], '#5FA58A', r);
    pencilLine(ctx, [[59, 66], [59, 50]], r, { w: 1.8 });
    ctx.fillStyle = '#B83B31'; ctx.beginPath(); ctx.moveTo(60, 50); ctx.lineTo(72, 54); ctx.lineTo(60, 58); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.arc(59, 126, 7, 0, Math.PI * 2); ctx.fillStyle = '#FBF1DA'; ctx.fill();
    pencilLine(ctx, Array.from({ length: 9 }, (_, i) => [59 + Math.cos(i * 0.785) * 7, 126 + Math.sin(i * 0.785) * 7]), r, { w: 1.6 });
    if (!a.small) { pencilLine(ctx, [[59, 126], [59, 121]], r, { w: 1.4 }); pencilLine(ctx, [[59, 126], [63, 128]], r, { w: 1.4 }); for (let y = 144; y < 190; y += 14) pencilLine(ctx, [[51, y], [51, y + 7]], r, { w: 1.4 }); }
    // home: the terracotta gable, cream walls, the green door
    sketch(ctx, [[122, 214], [122, 148], [234, 148], [234, 214]], '#F2E4C6', r);
    sketch(ctx, [[110, 152], [178, 92], [246, 152]], '#C8643C', r);
    if (!a.small) for (let k = 0; k < 4; k++) pencilLine(ctx, [[130 + k * 12, 140 - k * 9], [226 - k * 12, 140 - k * 9]], r, { w: 1.1, col: 'rgba(78,74,70,0.55)' });
    sketch(ctx, [[166, 214], [166, 172], [190, 172], [190, 214]], '#2F7D5A', r);
    ctx.fillStyle = '#E8B44A'; ctx.beginPath(); ctx.arc(185, 194, 2.2, 0, Math.PI * 2); ctx.fill();
    sketch(ctx, [[134, 186], [134, 164], [154, 164], [154, 186]], '#9CC9D6', r, { w: 1.8 });
    sketch(ctx, [[204, 186], [204, 164], [224, 164], [224, 186]], '#9CC9D6', r, { w: 1.8 });
    // ground line and the drive
    pencilLine(ctx, [[18, 215], [90, 213], [160, 216], [240, 214], [306, 216]], r, { w: 2 });
    sketch(ctx, [[236, 216], [306, 214], [306, 236], [228, 238]], '#C9C3B6', r, { w: 1.4, wob: 0.6 });
    // the crooked hoop: post, a backboard set slightly off true, the net hanging askew
    pencilLine(ctx, [[278, 216], [279, 110]], r, { w: 3.2, col: '#4E4A46' });
    ctx.save();
    ctx.translate(272, 104);
    ctx.rotate(-0.09);
    sketch(ctx, [[-26, -16], [26, -16], [26, 14], [-26, 14]], '#FBF8EE', r, { w: 2 });
    pencilLine(ctx, [[-9, -4], [9, -4], [9, 8], [-9, 8]], r, { w: 1.4, close: true, col: '#B83B31' });
    ctx.restore();
    ctx.beginPath(); ctx.ellipse(262, 120, 12, 3.6, -0.1, 0, Math.PI * 2);
    ctx.strokeStyle = '#E07A2E'; ctx.lineWidth = 3; ctx.stroke();
    // the net, crooked: one side longer, the tie broken
    pencilLine(ctx, [[251, 121], [255, 138], [260, 146]], r, { w: 1.3 });
    pencilLine(ctx, [[273, 120], [271, 132], [266, 140]], r, { w: 1.3 });
    pencilLine(ctx, [[257, 122], [262, 136]], r, { w: 1.1 });
    pencilLine(ctx, [[267, 122], [264, 134]], r, { w: 1.1 });
    if (!a.small) pencilLine(ctx, [[252, 130], [271, 128]], r, { w: 1, col: 'rgba(78,74,70,0.7)' });
    // the hand-drawn maple leaf, lower left, a little tilted
    ctx.save();
    ctx.translate(58, 220);
    ctx.rotate(-0.22);
    const leaf = [[0, -26], [5, -14], [13, -18], [10, -6], [22, -10], [18, -2], [26, 2], [12, 6], [14, 14], [3, 10], [2, 22], [-2, 22], [-3, 10], [-14, 14], [-12, 6], [-26, 2], [-18, -2], [-22, -10], [-10, -6], [-13, -18], [-5, -14]];
    sketch(ctx, leaf, '#B83B31', r, { w: 1.6, wob: 0.8 });
    ctx.restore();
  },
});

// ── baking ──
const CACHE = new Map();
const fontReady = () => typeof document === 'undefined' || !document.fonts || document.fonts.check('850 28px "Nunito Sans"');
/**
 * A souvenir at `cssWidth` CSS px (height 0.8 × width), drawn for `dpr`.
 * Below 96 px the lettering and secondary details drop out (§9).
 * @returns {HTMLCanvasElement|null}
 */
export function souvenirCanvas(id, cssWidth, { dpr = 1 } = {}) {
  const spec = REG.get(id);
  if (!spec || typeof document === 'undefined') return null;
  const small = cssWidth < 96;
  const fonts = small || fontReady();
  const W = Math.max(8, Math.round(cssWidth * dpr));
  const key = `${id}:${W}:${small ? 's' : 'l'}`;
  if (fonts && CACHE.has(key)) return CACHE.get(key);
  const c = document.createElement('canvas');
  c.width = W;
  c.height = Math.round((W * SOUVENIR_SIZE[1]) / SOUVENIR_SIZE[0]);
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.imageSmoothingEnabled = true;
  ctx.scale(W / SOUVENIR_SIZE[0], c.height / SOUVENIR_SIZE[1]);
  const a = { small, rnd: rng(seedOf(id)) };
  const paint = () => spec.draw(ctx, a);
  (spec.handmade ? paperBlank : enamelBlank)(ctx, spec, a, paint);
  c.className = 'souvenir';
  c.dataset.souvenir = id;
  if (fonts) CACHE.set(key, c);
  return c;
}
/** A fresh copy of a cached souvenir (a canvas can only sit in one place in the DOM). */
export function souvenirNode(id, cssWidth, opts) {
  const src = souvenirCanvas(id, cssWidth, opts);
  if (!src) return null;
  const c = document.createElement('canvas');
  c.width = src.width; c.height = src.height;
  c.getContext('2d')?.drawImage(src, 0, 0);
  c.className = 'souvenir';
  c.dataset.souvenir = id;
  return c;
}
/** Resolves once the lettering face is available (bakes before then skip the cache). */
export function souvenirFontsReady() {
  if (typeof document === 'undefined' || !document.fonts) return Promise.resolve();
  return document.fonts.load('850 28px "Nunito Sans"').then(() => {}, () => {});
}
/**
 * The face of a magnet wherever it is shown (door, detail, award): the enamel
 * drawing when the city has one, else the legacy WebP, else the city's name on
 * a flat recess. One function so the door and the award sheet agree (order 05).
 */
export function magnetFace(id, { image, cssW, city = '', className = 'fr-art' } = {}) {
  const dpr = Math.min(3, (typeof devicePixelRatio === 'number' && devicePixelRatio) || 1);
  const size = { width: `${cssW}px`, height: `${Math.round(cssW * 0.8)}px` };
  const c = hasSouvenir(id) ? souvenirNode(id, cssW, { dpr }) : null;
  if (c) { Object.assign(c.style, size); c.setAttribute('aria-hidden', 'true'); c.classList.add(className); return c; }
  const img = document.createElement('img');
  img.className = className; img.alt = ''; img.decoding = 'async';
  img.src = `assets/${image || `${id}.webp`}`;
  Object.assign(img.style, size);
  img.onerror = () => {
    const span = document.createElement('span');
    span.className = `${className} fr-magnet-fallback`; span.textContent = city;
    Object.assign(span.style, size);
    img.replaceWith(span);
  };
  return img;
}

// ═══════════════════════════════════════════════
// PASSPORT STAMPS (§9): round ink impressions, 62 px on the page. Master
// 128×128 A. Two rings with small cut ticks in the outer one, a motif in
// ink with paper knocked out of it, ±7° deterministic rotation. Ink is
// the stamp's colour darkened until it holds 4.5:1 on #FFFDF2. A rubber
// impression is uneven: a few pale voids, never a gradient or a shine.
// ═══════════════════════════════════════════════
const STAMP_INK = {
  bar_judge: '#e8c070', tide_warden: '#4cb8e4', magnetist: '#c45c3a', gale_captain: '#4a7ad8',
  canal_racer: '#f07818', el_arquitecto: '#e6a26c', gorge_guardian: '#c0603a', atlas_mirage: '#3a2a8a',
};
const lum = (c) => { const v = hex(c).map((x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
/** The ink colour for a stamp: its STAMPS colour pulled towards #142C46 until it reads on paper. */
export function stampInk(id, base = STAMP_INK[id] || INK) {
  let c = base;
  for (let t = 0; t <= 1 && contrast(c, PAPER) < 4.5; t += 0.04) c = mix(base, INK, t);
  return c;
}
/** Motifs, centred on (0,0) inside r 36 A. `ink` fills; `knock` cuts paper back out. */
const STAMP_MOTIF = {
  // Nanaimo · a layered slice: chocolate top, custard middle, crumb base, cut in section
  bar_judge(c, ink, knock) {
    c.save(); c.rotate(-0.12);
    ink(() => { poly(c, [[-30, -4], [-14, -16], [30, -16], [14, -4]]); });                    // top face
    ink(() => { c.rect(-30, -4, 44, 10); });                                                // chocolate
    ink(() => { poly(c, [[14, -4], [30, -16], [30, -6], [14, 6]]); });
    knock(() => { c.rect(-27, 9, 38, 9); });                                                // custard reads as paper
    ink(() => { c.rect(-30, 8, 44, 2.5); c.rect(-30, 18, 44, 2.5); });
    ink(() => { poly(c, [[14, 8], [30, -4], [30, 8], [14, 20]]); });
    knock(() => { poly(c, [[17, 9.5], [27, 1], [27, 7], [17, 15.5]]); });
    ink(() => { c.rect(-30, 21, 44, 11); }); ink(() => poly(c, [[14, 21], [30, 9], [30, 20], [14, 32]])); // crumb base
    knock(() => { for (const [x, y] of [[-24, 25], [-15, 28], [-6, 24], [3, 27], [9, 24], [20, 22]]) { c.moveTo(x + 1.6, y); c.arc(x, y, 1.6, 0, Math.PI * 2); } });
    c.restore();
  },
  // Tofino · a curling swell over two lines of water
  tide_warden(c, ink, knock) {
    ink(() => {
      c.moveTo(-34, 22);
      c.bezierCurveTo(-18, 22, -12, 8, -8, -6);
      c.bezierCurveTo(-3, -24, 12, -32, 24, -26);
      c.bezierCurveTo(34, -21, 34, -6, 24, -4);
      c.bezierCurveTo(16, -2, 12, -10, 17, -14);
      c.bezierCurveTo(8, -14, 2, -4, 4, 8);
      c.bezierCurveTo(6, 18, 18, 22, 34, 22);
      c.closePath();
    });
    knock(() => { c.moveTo(-2, -12); c.bezierCurveTo(4, -22, 14, -26, 22, -22); c.lineTo(21, -19); c.bezierCurveTo(14, -22, 6, -18, 1, -10); c.closePath(); });
    ink(() => { c.rect(-34, 26, 68, 3.5); c.rect(-26, 32, 52, 3); });
  },
  // Moncton · opposed poles: two bar magnets end to end, field lines bowing between them
  magnetist(c, ink, knock) {
    // two bars meet pole to pole (inked halves north, open halves south)
    ink(() => rr(c, -36, -9, 29, 18, 3)); ink(() => rr(c, 7, -9, 29, 18, 3)); // rr() opens its own path
    knock(() => { c.rect(-20, -5.5, 10, 11); c.rect(10, -5.5, 10, 11); });
    // field lines turning away from each other: the poles repel
    c.lineWidth = 3.2; c.lineCap = 'round';
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const k of [0, 1]) {
      c.beginPath();
      c.moveTo(sx * 6, sy * 10);
      c.bezierCurveTo(sx * (2 + k * 4), sy * (16 + k * 8), sx * (12 + k * 8), sy * (24 + k * 6), sx * (26 + k * 6), sy * (20 + k * 9));
      c.stroke();
    }
  },
  // Halifax · a lighthouse throwing its beam to the right
  gale_captain(c, ink, knock) {
    ink(() => { poly(c, [[-14, 30], [-9, -12], [3, -12], [8, 30]]); });                      // tower
    ink(() => rr(c, -11, -22, 16, 10, 2)); ink(() => poly(c, [[-12, -22], [-3, -31], [6, -22]]));  // lantern and cap
    knock(() => { c.rect(-8, -20, 10, 6); });
    knock(() => { c.rect(-12, 2, 17, 5); c.rect(-13.5, 16, 20, 5); });                     // bands
    ink(() => { poly(c, [[5, -19], [36, -30], [36, -6]]); });                               // beam
    knock(() => { poly(c, [[12, -18], [32, -24], [32, -14]]); });
    ink(() => { c.rect(-30, 30, 60, 3.5); });
  },
  // Amsterdam · a canal bridge arch with its reflection
  canal_racer(c, ink, knock) {
    ink(() => { c.rect(-34, -12, 68, 6); });                                                 // deck
    ink(() => { c.moveTo(-34, -6); c.lineTo(34, -6); c.lineTo(34, 14); c.lineTo(20, 14); c.arc(0, 14, 20, 0, Math.PI, true); c.lineTo(-34, 14); c.closePath(); });
    knock(() => { for (let x = -30; x < 30; x += 8) c.rect(x, -18, 2.5, 6); });
    ink(() => { for (let x = -31; x < 32; x += 8) c.rect(x, -19, 4, 1.8); c.rect(-34, -20, 68, 2.2); });
    ink(() => { c.rect(-18, 20, 36, 3); c.rect(-12, 26, 24, 3); c.rect(-6, 32, 12, 2.5); });
  },
  // Barcelona · the four-square that sums to 33
  el_arquitecto(c, ink, knock) {
    ink(() => { c.rect(-30, -30, 60, 60); });
    knock(() => { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) c.rect(-27 + i * 14.25, -27 + j * 14.25, 11.5, 11.5); });
    ink(() => { rr(c, -19, -11, 38, 22, 3); });
    c.save();
    c.globalCompositeOperation = 'destination-out';
    c.font = '850 21px "Nunito Sans", system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('33', 0, 1);
    c.restore();
  },
  // Málaga · a climbing clip on its rope
  gorge_guardian(c, ink, knock) {
    c.save(); c.rotate(0.35);
    ink(() => { rr(c, -13, -28, 26, 50, 13); });
    knock(() => { rr(c, -7.5, -22, 15, 38, 7.5); });
    knock(() => { c.rect(5, -12, 9, 18); });                                                // the gate opening
    ink(() => { poly(c, [[6, -14], [10, -16], [12, 8], [8, 9]]); });                         // the gate
    c.restore();
    c.lineWidth = 4; c.lineCap = 'round';
    c.beginPath(); c.moveTo(-34, -30); c.bezierCurveTo(-18, -20, -12, -34, 0, -22); c.stroke();
    c.beginPath(); c.moveTo(3, 24); c.bezierCurveTo(10, 34, 24, 22, 34, 32); c.stroke();
  },
  // Tangier · the two shores of the strait, water between, a boat crossing
  atlas_mirage(c, ink, knock) {
    ink(() => { c.moveTo(-36, -36); c.lineTo(20, -36); c.bezierCurveTo(10, -26, 0, -22, -8, -16); c.bezierCurveTo(-18, -9, -26, -12, -36, -6); c.closePath(); });
    ink(() => { c.moveTo(36, 36); c.lineTo(-20, 36); c.bezierCurveTo(-10, 26, 0, 22, 8, 16); c.bezierCurveTo(18, 9, 26, 12, 36, 6); c.closePath(); });
    ink(() => { c.rect(-22, -4, 16, 2.5); c.rect(4, 2, 18, 2.5); c.rect(-12, 8, 12, 2.5); });
    ink(() => poly(c, [[-4, -6], [10, -6], [7, -2], [-2, -2]])); ink(() => poly(c, [[3, -7], [3, -18], [10, -8]]));
    knock(() => { c.rect(-28, -31, 4, 6); c.rect(-20, -30, 4, 5); c.rect(22, 24, 4, 6); c.rect(14, 27, 4, 5); });
  },
};

const STAMP_CACHE = new Map();
/**
 * A passport stamp at `cssSize` CSS px (square), drawn for `dpr`.
 * earned false gives the empty slot: a dashed ring and the stamp number.
 * @returns {HTMLCanvasElement|null}
 */
export function stampCanvas(id, cssSize = 62, { dpr = 1, earned = true, n = null } = {}) {
  if (typeof document === 'undefined') return null;
  const W = Math.max(8, Math.round(cssSize * dpr));
  const key = `${id}:${W}:${earned ? 1 : 0}:${n ?? ''}`;
  if (STAMP_CACHE.has(key)) return STAMP_CACHE.get(key);
  const c = document.createElement('canvas');
  c.width = c.height = W;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.scale(W / 128, W / 128);
  ctx.translate(64, 64);
  if (!earned) {
    ctx.strokeStyle = '#415D70'; ctx.lineWidth = 2.5; ctx.setLineDash([7, 6]);
    ctx.beginPath(); ctx.arc(0, 0, 56, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    if (n != null) {
      ctx.fillStyle = '#415D70';
      ctx.font = '850 34px "Nunito Sans", system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(String(n), 0, 2);
    }
  } else {
    const r = rng(seedOf(`stamp:${id}`));
    ctx.rotate(((r() * 14) - 7) * Math.PI / 180);
    const col = stampInk(id);
    ctx.fillStyle = col; ctx.strokeStyle = col;
    // outer ring, then small cuts through it; inner ring
    ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(0, 0, 57, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = 2.4; ctx.beginPath(); ctx.arc(0, 0, 47, 0, Math.PI * 2); ctx.stroke();
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    const ticks = 18, off = r() * Math.PI;
    for (let i = 0; i < ticks; i++) {
      const a = off + (i / ticks) * Math.PI * 2;
      ctx.save(); ctx.rotate(a); ctx.fillRect(53, -1.1, 8, 2.2); ctx.restore();
    }
    ctx.restore();
    // ticks between the rings, inked
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * Math.PI * 2;
      ctx.save(); ctx.rotate(a); ctx.fillRect(49.5, -0.8, i % 3 ? 2.5 : 4, 1.6); ctx.restore();
    }
    const motif = STAMP_MOTIF[id];
    if (motif) {
      ctx.save();
      const ink = (path) => { ctx.beginPath(); path(); ctx.fill(); };
      const knock = (path) => { ctx.save(); ctx.globalCompositeOperation = 'destination-out'; ctx.beginPath(); path(); ctx.fill(); ctx.restore(); };
      motif(ctx, ink, knock);
      ctx.restore();
    }
    // an uneven impression: small pale voids where the rubber missed
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    for (let i = 0; i < 26; i++) {
      const a = r() * Math.PI * 2, d = 10 + r() * 50;
      ctx.beginPath(); ctx.ellipse(Math.cos(a) * d, Math.sin(a) * d, 0.8 + r() * 2.2, 0.6 + r() * 1.2, r() * 3, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
  c.className = 'stamp-ink';
  c.dataset.stamp = id;
  STAMP_CACHE.set(key, c);
  return c;
}
/** A fresh copy of a cached stamp for the DOM. */
export function stampNode(id, cssSize = 62, opts = {}) {
  const src = stampCanvas(id, cssSize, opts);
  if (!src) return null;
  const c = document.createElement('canvas');
  c.width = src.width; c.height = src.height;
  c.getContext('2d')?.drawImage(src, 0, 0);
  c.className = 'stamp-ink';
  c.dataset.stamp = id;
  c.setAttribute('aria-hidden', 'true');
  c.style.width = c.style.height = `${cssSize}px`;
  return c;
}

// keep the colour kit available to the next cities
export const KIT = { BRASS, INK, PAPER, rr, poly, smooth, lit, form, vfill, ridge, spruce, foamStrokes, sketch, pencilLine, rgba };
