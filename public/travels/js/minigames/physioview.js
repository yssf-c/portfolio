// ═══════════════════════════════════════════════
// PHYSIO ROOM — the shared picture behind Dr. Sami's
// three sets (heelraise.js, balance.js, eccentric.js):
// the clinic wall, the window onto the frozen Rideau
// canal with skaters going past, the week chart, the
// wood floor — and Youssef's legs and figure.
// HD (art-direction-hd.md §2, §7): painted with
// anti-aliased paths in logical units (W = 160 wide,
// the height flexes 120–200 so a tall phone shows more
// wall), lit from the upper left, contact shade under
// feet. The static room is baked once per backing size.
// ═══════════════════════════════════════════════

export const W = 160;
export const H = 120;
/** Height range for createSurface: a tall board grows the wall, never letterboxes. */
export const H_RANGE = [120, 236];

// ── tiny colour kit (local, so Node tests never load the art modules) ──
const hexRgb = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
export function mix(a, b, t) {
  const p = hexRgb(a), q = hexRgb(b);
  return '#' + p.map((v, i) => Math.round(v * (1 - t) + q[i] * t).toString(16).padStart(2, '0')).join('');
}
export const rgba = (h, a) => { const [r, g, b] = hexRgb(h); return `rgba(${r},${g},${b},${a})`; };
const INK = '#142C46';
/** lit / mid / shade / rim for a material colour (§2 fabric model). */
export const tones = (c) => ({ lit: mix(c, '#FFF2DE', 0.3), mid: c, shade: mix(c, '#2E2062', 0.34), rim: mix(c, INK, 0.55) });
const SKIN = { lit: '#F3C394', mid: '#D9A070', shade: '#AB694D', rim: '#7A4436' };

// Youssef (§6): cap, curls, cream tee, ochre vest, navy trousers, vermilion shoes, the slate boot
export const YOU = {
  skin: SKIN, hair: tones('#2A1E1A'), cap: { lit: '#5A91EE', mid: '#2F62B8', shade: '#1F4486', rim: '#16335F' },
  tee: tones('#E9DCC0'), vest: tones('#D59A53'), pants: tones('#293C58'), shoe: tones('#EF5244'),
  boot: tones('#5C7A9E'), strap: '#D3DEEA', sole: '#34445A',
};

/** Fill the current path across a form: lit edge (upper left) → mid → shade. */
export function shadeFill(g, x0, y0, x1, y1, t, a = 0.25, b = 0.75) {
  const lg = g.createLinearGradient(x0, y0, x1, y1);
  lg.addColorStop(0, t.lit); lg.addColorStop(a, t.mid); lg.addColorStop(b, t.mid); lg.addColorStop(1, t.shade);
  return lg;
}
/** Close, fill and rim a path given as points (smooth through midpoints; [x, y, 1] = corner). */
export function form(g, pts, fill, rim, rimW) {
  const n = pts.length;
  const mx = (a, b) => (a[0] + b[0]) / 2, my = (a, b) => (a[1] + b[1]) / 2;
  g.beginPath();
  const first = pts[0][2] ? pts[0] : [mx(pts[n - 1], pts[0]), my(pts[n - 1], pts[0])];
  g.moveTo(first[0], first[1]);
  for (let i = pts[0][2] ? 1 : 0; i <= n; i++) {
    const p = pts[i % n], q = pts[(i + 1) % n];
    if (p[2]) { g.lineTo(p[0], p[1]); continue; }
    g.quadraticCurveTo(p[0], p[1], q[2] ? q[0] : mx(p, q), q[2] ? q[1] : my(p, q));
  }
  g.closePath();
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (rim) { g.lineJoin = 'round'; g.strokeStyle = rim; g.lineWidth = rimW; g.stroke(); }
}
/** Ground contact (§2): an elliptical radial under a foot. */
export function contact(g, x, y, rx, ry, a = 0.42) {
  const rg = g.createRadialGradient(x, y, 0, x, y, rx);
  rg.addColorStop(0, `rgba(20,36,60,${a})`); rg.addColorStop(0.48, `rgba(20,36,60,${a * 0.5})`); rg.addColorStop(1, 'rgba(20,36,60,0)');
  g.save(); g.translate(x, y); g.scale(1, ry / rx); g.translate(-x, -y);
  g.fillStyle = rg; g.beginPath(); g.arc(x, y, rx, 0, Math.PI * 2); g.fill();
  g.restore();
}

/** The floor line for a surface (everything stands on it). */
export const floorY = (h) => h - 26;
/** Where the readout band sits (top strip, above the hand on a phone). */
export const bandTop = () => 6;

// ── the room ─────────────────────────────────────
function paintRoom(g, h, px, lay) {
  const F = floorY(h);
  // wall: pale clinic teal, daylight from the window at the upper left
  const wall = g.createLinearGradient(0, 0, W, F);
  wall.addColorStop(0, '#E1F0EC'); wall.addColorStop(0.55, '#CFE4E0'); wall.addColorStop(1, '#B9D2CE');
  g.fillStyle = wall; g.fillRect(0, 0, W, F);
  // a dado rail, then the lower wall a shade deeper
  const dado = F - 30;
  g.fillStyle = '#C2DAD5'; g.fillRect(0, dado, W, F - dado);
  g.fillStyle = '#E8F4F1'; g.fillRect(0, dado - 1.2, W, 1.2);
  g.fillStyle = '#9FBDB8'; g.fillRect(0, dado, W, 0.8);
  // skirting
  g.fillStyle = '#F3F7F5'; g.fillRect(0, F - 4, W, 4);
  g.fillStyle = 'rgba(36,32,62,0.16)'; g.fillRect(0, F - 4, W, 0.8);
  // floor: warm planks receding, one seam per plank, a sheen of window light
  const fl = g.createLinearGradient(0, F, 0, h);
  fl.addColorStop(0, '#B8976E'); fl.addColorStop(1, '#8E6C4C');
  g.fillStyle = fl; g.fillRect(0, F, W, h - F);
  g.strokeStyle = 'rgba(92,62,40,0.45)'; g.lineWidth = px(1);
  for (let i = -6; i < 14; i++) {
    const xt = i * 16 + 4, xb = W / 2 + (xt - W / 2) * 1.5;
    g.beginPath(); g.moveTo(xt, F); g.lineTo(xb, h); g.stroke();
  }
  for (const yy of [F + 7, F + 16]) { g.beginPath(); g.moveTo(0, yy); g.lineTo(W, yy); g.strokeStyle = 'rgba(92,62,40,0.22)'; g.stroke(); }
  g.fillStyle = 'rgba(255,240,214,0.16)';
  const wx = lay.windowX;
  g.beginPath(); g.moveTo(wx + 2, F); g.lineTo(wx + 66, F); g.lineTo(wx + 88, h); g.lineTo(wx - 14, h); g.closePath(); g.fill();
  // contact occlusion where wall meets floor
  const occ = g.createLinearGradient(0, F, 0, F + 5);
  occ.addColorStop(0, 'rgba(36,32,62,0.28)'); occ.addColorStop(1, 'rgba(36,32,62,0)');
  g.fillStyle = occ; g.fillRect(0, F, W, 5);

  // the week chart: paper on a pin, fourteen boxes, ten crossed off
  const cx = lay.chartX, cy = Math.max(26, dado - 46), cw = 30, ch = 24;
  g.fillStyle = 'rgba(33,56,88,0.16)'; g.fillRect(cx + 1.2, cy + 1.6, cw, ch);
  g.fillStyle = '#FCFDFB'; g.fillRect(cx, cy, cw, ch);
  g.fillStyle = '#2F62B8'; g.fillRect(cx, cy, cw, 3.4);
  for (let i = 0; i < 14; i++) {
    const bx = cx + 2.6 + (i % 7) * 3.7, by = cy + 7 + Math.floor(i / 7) * 7.6;
    g.strokeStyle = '#9AA4B4'; g.lineWidth = px(1); g.strokeRect(bx, by, 2.6, 2.6);
    if (i < 10) {
      g.strokeStyle = '#C8483C'; g.lineWidth = px(1.6); g.lineCap = 'round';
      g.beginPath(); g.moveTo(bx - 0.2, by - 0.2); g.lineTo(bx + 2.8, by + 2.8); g.moveTo(bx + 2.8, by - 0.2); g.lineTo(bx - 0.2, by + 2.8); g.stroke();
    }
  }
  g.fillStyle = '#C8483C'; g.beginPath(); g.arc(cx + cw / 2, cy - 0.4, 1.3, 0, Math.PI * 2); g.fill();
}

/** The window glass view, live (skaters move). */
function paintWindow(g, h, t, still, px, lay) {
  const F = floorY(h);
  const wx = lay.windowX, ww = 70, wb = F - 34, wt = Math.max(24, wb - 50), wh = wb - wt;
  // frame and its cast on the wall
  g.fillStyle = 'rgba(33,56,88,0.14)'; g.fillRect(wx - 1, wt - 1.5, ww + 5.5, wh + 7);
  g.fillStyle = '#F7F9FA'; g.fillRect(wx - 3, wt - 3, ww + 6, wh + 6);
  g.fillStyle = '#DCE3E8'; g.fillRect(wx + ww, wt - 3, 3, wh + 6); // the frame's right return in shade
  g.save();
  g.beginPath(); g.rect(wx, wt, ww, wh); g.clip();
  // winter sky
  const sky = g.createLinearGradient(0, wt, 0, wt + wh * 0.45);
  sky.addColorStop(0, '#CFE0F2'); sky.addColorStop(1, '#EEF3FA');
  g.fillStyle = sky; g.fillRect(wx, wt, ww, wh);
  const bank = wt + wh * 0.42, ice = wt + wh * 0.55, near = wt + wh * 0.82;
  // far bank: snow and bare trees
  g.fillStyle = '#F8FBFF'; g.fillRect(wx, bank, ww, ice - bank);
  g.strokeStyle = '#3E5248'; g.lineCap = 'round';
  for (let i = 0; i < 7; i++) {
    const tx = wx + 5 + i * 10.4 + (i % 2) * 2, th = 8 + (i % 3) * 3;
    g.lineWidth = px(1.6); g.beginPath(); g.moveTo(tx, bank + 1); g.lineTo(tx, bank - th); g.stroke();
    g.lineWidth = px(1);
    g.beginPath();
    for (let k = 0; k < 3; k++) { const by = bank - th * (0.45 + k * 0.18); g.moveTo(tx, by); g.lineTo(tx + (k % 2 ? 3 : -3), by - 3); }
    g.stroke();
  }
  // the canal: frozen, with long pale skate streaks
  const ic = g.createLinearGradient(0, ice, 0, near);
  ic.addColorStop(0, '#B4D8EE'); ic.addColorStop(1, '#CDE7F5');
  g.fillStyle = ic; g.fillRect(wx, ice, ww, near - ice);
  g.strokeStyle = 'rgba(255,255,255,0.65)'; g.lineWidth = px(1);
  for (let i = 0; i < 5; i++) { const y = ice + 2 + i * ((near - ice - 3) / 5); g.beginPath(); g.moveTo(wx + (i * 13) % 30, y); g.lineTo(wx + 30 + (i * 17) % 38, y + 0.4); g.stroke(); }
  // skaters: slow loops along the ice
  const s = still ? 0 : t / 1000;
  const cols = ['#C8483C', '#2F62B8', '#E8A93A'];
  for (let k = 0; k < 3; k++) {
    const x = wx + ((s * (5 + k * 2.6) + k * 23) % (ww + 12)) - 6;
    const y = ice + 3 + k * ((near - ice - 4) / 3);
    const sw = Math.sin(s * 3.2 + k) * 0.9;
    g.fillStyle = 'rgba(52,87,118,0.25)'; g.beginPath(); g.ellipse(x + 1.2, y + 0.4, 2.2, 0.5, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#2A2E3C'; g.lineWidth = px(1.1);
    g.beginPath(); g.moveTo(x, y - 2.4); g.lineTo(x - 0.8 + sw, y); g.moveTo(x, y - 2.4); g.lineTo(x + 0.9 - sw, y); g.stroke();
    g.fillStyle = cols[k]; g.beginPath(); g.ellipse(x, y - 3.6, 1.1, 1.7, 0.25, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#E3B48A'; g.beginPath(); g.arc(x + 0.2, y - 5.8, 0.8, 0, Math.PI * 2); g.fill();
  }
  g.fillStyle = '#F6FAFE'; g.fillRect(wx, near, ww, wt + wh - near);
  // glass: a broad muted sky plane in the upper third (§2 glass), no glints
  g.fillStyle = 'rgba(215,250,250,0.18)'; g.fillRect(wx, wt, ww, wh / 3);
  g.restore();
  // mullions and the inner jamb shade
  g.fillStyle = '#F4F6F8';
  g.fillRect(wx + ww / 2 - 1, wt, 2, wh); g.fillRect(wx, wt + wh / 2 - 1, ww, 2);
  g.fillStyle = 'rgba(52,87,118,0.18)'; g.fillRect(wx, wt, ww, 1.2); g.fillRect(wx, wt, 1.2, wh);
  // sill
  g.fillStyle = '#FBFCFD'; g.fillRect(wx - 5, wb + 3, ww + 10, 3);
  g.fillStyle = 'rgba(36,32,62,0.18)'; g.fillRect(wx - 5, wb + 6, ww + 10, 1.4);
}

const cache = { key: '', canvas: null };
/** The room behind a set. surf from ctx.surface (begin() already called). */
export function drawRoom(g, surf, t, still = false, layout = {}) {
  const lay = { windowX: 8, chartX: 122, ...layout };
  const v = lay.view || { Z: 1, ox: 0, hv: surf.h };
  const pxv = (n) => surf.px(n) / v.Z;
  const key = `${surf.el.width}x${surf.el.height}|${lay.windowX}|${lay.chartX}|${v.Z.toFixed(4)}|${v.ox.toFixed(3)}|${(v.oy || 0).toFixed(3)}`;
  if (cache.key !== key || !cache.canvas) {
    const c = cache.canvas || document.createElement('canvas');
    c.width = surf.el.width; c.height = surf.el.height;
    const cg = c.getContext('2d');
    const sx = (c.width / W) * v.Z, sy = (c.height / surf.h) * v.Z;
    cg.setTransform(sx, 0, 0, sy, -v.ox * sx, -(v.oy || 0) * sy);
    paintRoom(cg, v.hv, pxv, lay);
    cache.canvas = c; cache.key = key;
  }
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(cache.canvas, 0, 0); g.restore();
  paintWindow(g, v.hv, t, still, pxv, lay);
}

/**
 * The camera for a tall phone board: the scene is composed for 160x120; on a
 * taller surface it zooms in (up to maxZ) about focusX so the figure fills the
 * height instead of leaving bare wall. Draw in world units inside enterView();
 * the world is v.hv tall (use floorY(v.hv)); px for hairlines is surf.px(n)/v.Z.
 */
export function sceneView(surf, focusX = W / 2, maxZ = 1.8, need = 120) {
  const Z = Math.max(1, Math.min(maxZ, surf.h / need));
  const vw = W / Z;
  const ox = Math.max(0, Math.min(W - vw, focusX - vw / 2));
  // the floor keeps a modest depth on screen (it doesn't scale with the zoom),
  // and on a short board it gives up a little more to the scene
  const d = Math.min(26 * Math.sqrt(Z), surf.h * 0.16);
  const hv = surf.h / Z + 26;          // world height: floorY(hv) = surf.h / Z
  const oy = floorY(hv) + (d - surf.h) / Z;
  return { Z, ox, oy, hv, floorScreen: surf.h - d, px: (n) => surf.px(n) / Z };
}
export function enterView(g, v) { g.save(); g.scale(v.Z, v.Z); g.translate(-v.ox, -v.oy); }

// ── the cast: D's head rig for Youssef's face (lazy, browser only) ──
let cast = null, castLoading = null;
export function loadCast() {
  if (cast || castLoading) return castLoading || Promise.resolve(cast);
  castLoading = Promise.all([import('../game/art/portraits.js'), import('../game/art/people.js')])
    .then(([P, Pe]) => { cast = { drawHeadHD: P.drawHeadHD, F: Pe.identity('youssef', Pe.knownLook?.('youssef')) }; return cast; })
    .catch(() => null);
  return castLoading;
}
/** Youssef's head at (x, y) (centre), `size` = head height in logical units, facing s (±1). */
export function drawHead(g, x, y, size, { s = 1, expr = 'focus' } = {}) {
  if (cast) {
    g.save(); g.translate(x, y); g.scale(size / 100, size / 100);
    try { cast.drawHeadHD(g, cast.F, { s, expr }); } catch { /* the rig is mid-edit: plain head below */ g.restore(); plainHead(g, x, y, size); return; }
    g.restore();
    return;
  }
  plainHead(g, x, y, size);
}
function plainHead(g, x, y, size) {
  const r = size * 0.45;
  g.fillStyle = shadeFill(g, x - r, y - r, x + r, y + r, SKIN); g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  g.fillStyle = YOU.cap.mid; g.beginPath(); g.ellipse(x, y - r * 0.45, r * 1.05, r * 0.62, 0, Math.PI, 0); g.fill();
}
