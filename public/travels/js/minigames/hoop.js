// ═══════════════════════════════════════════════
// THE DRIVEWAY HOOP — hold A, release at the top
// of the meter. Runs inside the minigame frame
// (see frame.js for the contract). The pure parts
// (meterAt, judgeShot, isMade) are Node-testable.
// ═══════════════════════════════════════════════

import { el } from '../ui/dom.js';
import { HOOP_TEXT } from '../../data/story/systems.js';
import { pickLine, uiColors } from './frame.js';
import { lg, cyl, rimFill, rr, oval, contact, mix, rng, INK, basketball, timingBand, loadArt } from './boardkit-b.js';

export const meta = { id: 'hoop', title: HOOP_TEXT.title };
export const TEXT = HOOP_TEXT;

export const METER_PERIOD = 1400; // ms for one 0 → 1 → 0 sweep
export const SWEET_CENTER = 0.82; // where the gold band sits on the meter
export const SWEET_WIDTH = 0.06;  // half-width of the swish band

/** Meter value for a press held `heldMs`: a triangle wave 0 → 1 → 0 every `period` ms. */
export function meterAt(heldMs, { period = METER_PERIOD } = {}) {
  const ms = Math.max(0, Number(heldMs) || 0);
  const t = (ms % period) / period;
  return t < 0.5 ? t * 2 : 2 - t * 2;
}

/**
 * Judge a release. |value − center| inside one band = swish, two = rim-in,
 * three = rim-out; beyond that the shot is short (too little) or long (too much).
 */
export function judgeShot(value, { center = SWEET_CENTER, sweet = SWEET_WIDTH } = {}) {
  const v = Math.min(1, Math.max(0, Number(value) || 0));
  const d = Math.abs(v - center);
  if (d <= sweet) return 'swish';
  if (d <= sweet * 2) return 'rim-in';
  if (d <= sweet * 3) return 'rim-out';
  return v < center ? 'short' : 'long';
}

export const isMade = (result) => result === 'swish' || result === 'rim-in';

// ── scene: the driveway from the lawn, side on (§7 board, §4 Ottawa) ──
// Game space is the old 160×120 plan doubled (320×240, ground at y 196);
// a taller phone board adds sky above. The rim, the crooked six-strand net
// and the hem come from C's HOOP_RIM / HOOP_NET (js/game/art/props.js), so
// the net is the same one the street shows and the last shot goes through.
const W = 320, H = 240, GROUND = 196;
const BALL_R = 7;
const RIM_C = { x: 250, y: 100 };      // rim centre (game space)
const RIM_K = 1.2;                     // logical units per A for C's rim and net
const HAND = { x: 76, y: 136 };        // ball in the hands (set)
const DRIBBLE = { x: 78, y: 170 };     // ball at the hip (ready)
const SKY = {
  day: { top: '#7FB6E3', low: '#CDE7F2', trees: '#3F8B4E', treesLit: '#6DB45E', sun: 1 },
  late: { top: '#6F8FC4', low: '#F6C48A', trees: '#35674A', treesLit: '#7C9A4F', sun: 1.9 },
};

function endFor(result) {
  const cx = RIM_C.x;
  const y = RIM_C.y;
  switch (result) {
    case 'swish': return { x: cx, y, peak: 44, after: [{ x: cx + 1, y: y + 34 }, { x: cx - 4, y: GROUND - BALL_R }] };
    case 'rim-in': return { x: cx - 11, y: y - 3, peak: 44, after: [{ x: cx + 7, y: y - 12 }, { x: cx, y: y + 34 }, { x: cx - 4, y: GROUND - BALL_R }] };
    case 'rim-out': return { x: cx - 15, y: y - 3, peak: 44, after: [{ x: cx - 28, y: y - 18 }, { x: cx - 58, y: GROUND - BALL_R }] };
    case 'short': return { x: cx - 26, y: y + 34, peak: 28, after: [{ x: cx - 40, y: GROUND - BALL_R }] };
    default: return { x: 282, y: 58, peak: 60, after: [{ x: 252, y: 78 }, { x: 214, y: GROUND - BALL_R }] }; // long, off the board
  }
}

/** Points along the shot from (x0, y0): a quadratic arc to the rim, then straight hops. */
function shotPath(result, from, steps = 24) {
  const e = endFor(result);
  const pts = [];
  const mx = (from.x + e.x) / 2;
  const my = Math.min(from.y, e.y) - 80 - e.peak;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps, u = 1 - t;
    pts.push({ x: u * u * from.x + 2 * u * t * mx + t * t * e.x, y: u * u * from.y + 2 * u * t * my + t * t * e.y });
  }
  let prev = { x: e.x, y: e.y };
  for (const p of e.after) {
    for (let i = 1; i <= 6; i++) pts.push({ x: prev.x + (p.x - prev.x) * i / 6, y: prev.y + (p.y - prev.y) * i / 6 });
    prev = p;
  }
  return pts;
}

/** The scenery that never moves, painted once per size into an offscreen layer. */
function paintScenery(g, sk, top) {
  const P = SKY[sk];
  // sky, from the extra phone height down to the hedge line
  g.fillStyle = lg(g, 0, top, 0, 150, [P.top, mix(P.top, P.low, 0.5), P.low], 0.55); g.fillRect(0, top, W, 160 - top);
  // high fair-weather clouds: soft rounded heaps, lit from the upper left
  const rc = rng(11);
  for (let i = 0; i < 7; i++) {
    const y = top + 30 + rc() * Math.max(10, 70 - top - 30), x = rc() * W, w = 30 + rc() * 40;
    if (y > 70) continue;
    for (let k = 0; k < 4; k++) {
      const cx = x + (k - 1.5) * w * 0.32, cy = y - (k % 3 === 1 ? w * 0.16 : 0), cr = w * (k % 3 === 1 ? 0.3 : 0.22);
      g.fillStyle = mix(P.low, '#FFFFFF', 0.55); oval(g, cx, cy, cr, cr * 0.82); g.fill();
    }
    g.fillStyle = mix(P.top, '#FFFFFF', 0.45); rr(g, x - w * 0.62, y - 2, w * 1.24, w * 0.2, w * 0.1); g.fill();
  }
  // a big sugar maple behind the house, its crown climbing the sky
  rimFill(g, (c) => { c.beginPath(); c.moveTo(196, 160); c.lineTo(200, 40); c.lineTo(208, 40); c.lineTo(214, 160); c.closePath(); }, cyl(g, 196, 214, ['#8A6A50', '#5E4434', '#3E2C22']), '#2A1E18');
  const rm = rng(5);
  for (let i = 0; i < 26; i++) {
    const a = rm() * Math.PI * 2, d = Math.sqrt(rm());
    const x = 205 + Math.cos(a) * d * 58, y = 20 + Math.sin(a) * d * 52, rad = 14 + rm() * 10;
    const lit = x < 200 && y < 20;
    g.fillStyle = lit ? P.treesLit : rm() < 0.5 ? P.trees : mix(P.trees, INK, 0.18);
    oval(g, x, y, rad, rad * 0.86); g.fill();
  }
  for (let i = 0; i < 9; i++) { const a = rm() * Math.PI * 2, d = rm(); g.fillStyle = mix(P.treesLit, '#FFF6DE', 0.25); oval(g, 190 + Math.cos(a) * d * 30, 4 + Math.sin(a) * d * 26, 6, 5); g.fill(); }
  // the far trees behind the houses: rounded crowns, lit on the upper left
  const r = rng(7);
  for (let i = 0; i < 14; i++) {
    const x = -10 + i * 26 + r() * 10, y = 112 + r() * 10, rad = 20 + r() * 10;
    g.fillStyle = P.trees; oval(g, x, y, rad, rad * 0.9); g.fill();
    g.fillStyle = P.treesLit; oval(g, x - rad * 0.28, y - rad * 0.3, rad * 0.55, rad * 0.45); g.fill();
  }
  g.fillStyle = mix(P.trees, INK, 0.2); g.fillRect(0, 128, W, 32);
  // the neighbour's lawn and the curb line
  g.fillStyle = lg(g, 0, 150, 0, GROUND, ['#7CC35A', '#5FA94C', '#4A8D42'], 0.5); g.fillRect(0, 150, W, GROUND - 150);
  // the house: cream siding, red roof with its chimney, the garage
  const hx = -6, hw = 176, wallTop = 100;
  // chimney behind the roof
  rimFill(g, (c) => { c.beginPath(); c.rect(118, 40, 16, 38); }, lg(g, 118, 40, 134, 78, ['#C9714E', '#A65238', '#7B3A2A']), '#5E2A20');
  g.fillStyle = '#7B3A2A'; g.fillRect(116, 36, 20, 6);
  // wall
  rimFill(g, (c) => { c.beginPath(); c.rect(hx, wallTop, hw, GROUND - wallTop); }, lg(g, hx, wallTop, hx + hw, GROUND, ['#FBF1DA', '#EFE0BF', '#D6C29C'], 0.6), '#B59F7A');
  g.strokeStyle = 'rgba(150,120,80,0.28)'; g.lineWidth = 1;
  for (let y = wallTop + 7; y < GROUND; y += 7) { g.beginPath(); g.moveTo(hx, y + 0.5); g.lineTo(hx + hw, y + 0.5); g.stroke(); }
  // the eaves' occlusion under the roof
  g.fillStyle = 'rgba(33,56,88,0.22)'; g.fillRect(hx, wallTop, hw, 6);
  // roof: one long slope, lit plane over a shade return
  const roof = (c) => { c.beginPath(); c.moveTo(hx - 12, wallTop + 2); c.lineTo(62, 46); c.lineTo(hx + hw + 12, wallTop + 2); c.closePath(); };
  rimFill(g, roof, lg(g, 20, 46, 120, 104, ['#E7765F', '#C9523F', '#9C3A30'], 0.5), '#6E2A24', 0, 2.4);
  g.strokeStyle = 'rgba(110,42,36,0.35)'; g.lineWidth = 1.2;
  for (let k = 1; k < 6; k++) { const y = 46 + k * 9.5; const span = (y - 46) / (wallTop + 2 - 46); g.beginPath(); g.moveTo(62 - span * 74, y); g.lineTo(62 + span * 126, y); g.stroke(); }
  // a gable window under the peak
  rimFill(g, (c) => rr(c, 50, 66, 24, 22, 3), '#2E6A7A', '#1D3C4E');
  g.fillStyle = lg(g, 52, 68, 72, 86, ['#BFE3EE', '#86BDD0', '#4F8BA3']); rr(g, 53, 69, 18, 16, 1.5); g.fill();
  g.fillStyle = '#2E6A7A'; g.fillRect(61.2, 69, 1.6, 16); g.fillRect(53, 76.2, 18, 1.6);
  // garage door: four panels, cool shade at its head
  const gx = 22, gy = 122, gw = 104, gh = GROUND - gy;
  rimFill(g, (c) => rr(c, gx - 4, gy - 4, gw + 8, gh + 4, 2), '#F7F2E6', '#B9AE98');
  g.fillStyle = lg(g, gx, gy, gx + gw, GROUND, ['#F4EFE4', '#E2DACA', '#C9BFAC'], 0.55); g.fillRect(gx, gy, gw, gh);
  g.strokeStyle = 'rgba(120,104,80,0.55)'; g.lineWidth = 1.2;
  for (let k = 1; k < 4; k++) { const y = gy + (gh * k) / 4; g.beginPath(); g.moveTo(gx, y); g.lineTo(gx + gw, y); g.stroke(); }
  g.fillStyle = 'rgba(33,56,88,0.2)'; g.fillRect(gx, gy, gw, 8);
  g.fillStyle = '#8F8574'; g.fillRect(gx + gw / 2 - 7, gy + gh - 12, 14, 3);
  // the front door's teal edge, just in view
  rimFill(g, (c) => c.rect(140, 130, 24, GROUND - 130), lg(g, 140, 130, 164, GROUND, ['#2F8C83', '#1F6E69', '#164E4C']), '#0E3536');
  g.fillStyle = '#E4C46A'; oval(g, 158, 166, 1.8, 1.8); g.fill();
  // driveway: asphalt with a lit far edge and a front lip
  g.fillStyle = lg(g, 0, GROUND, 0, H, ['#8D9196', '#6F747A', '#575C63'], 0.5); g.fillRect(0, GROUND, W, H - GROUND);
  g.fillStyle = '#A9ADB1'; g.fillRect(0, GROUND, W, 2);
  const rs = rng(3);
  g.fillStyle = 'rgba(40,46,56,0.22)';
  for (let i = 0; i < 70; i++) { oval(g, rs() * W, GROUND + 4 + rs() * (H - GROUND - 6), 0.8 + rs(), 0.6); g.fill(); }
  g.strokeStyle = 'rgba(40,46,56,0.35)'; g.lineWidth = 1;
  g.beginPath(); g.moveTo(178, GROUND + 3); g.quadraticCurveTo(186, 214, 182, 238); g.stroke(); // a crack in the drive
  // lawn on the far right behind the post
  g.fillStyle = '#5FA94C'; g.fillRect(300, 150, 20, GROUND - 150);
}

/** The hoop: chipped green post, boarded glass board, then C's rim and net (back half only). */
function paintHoopBack(g, net, sk) {
  // cast shadow of the post, the board and the net across the drive (longer late in the day)
  const L = SKY[sk].sun;
  g.save();
  g.fillStyle = 'rgba(33,56,88,0.24)';
  g.beginPath(); g.moveTo(292, GROUND + 2); g.lineTo(298, GROUND + 2); g.lineTo(298 - 46 * L, GROUND + 42 * Math.min(1, L * 0.62)); g.lineTo(290 - 46 * L, GROUND + 42 * Math.min(1, L * 0.62)); g.closePath(); g.fill();
  const sx = 262 - 56 * L, sy = GROUND + 30 * Math.min(1.1, L * 0.7);
  g.beginPath(); g.ellipse(sx, sy, 16, 5, -0.25, 0, Math.PI * 2); g.fill();
  g.lineWidth = 1.4; g.strokeStyle = 'rgba(33,56,88,0.22)';
  for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(sx - 14 + i * 5.6, sy); g.lineTo(sx - 6 + i * 3.8 + 4, sy + 9); g.stroke(); }
  g.restore();
  contact(g, 295, GROUND + 3, 12, 3.5);
  // post
  rimFill(g, (c) => { c.beginPath(); c.rect(290, 64, 10, GROUND - 62); }, cyl(g, 290, 300, ['#6E9C88', '#2E5A52', '#173A3A']), '#0F2A2A');
  g.fillStyle = 'rgba(168,182,186,0.85)';
  for (const [x, y, w, h] of [[291.5, 120, 3, 4], [296, 148, 2.4, 3], [292, 170, 2, 5], [296.5, 96, 2, 3]]) { rr(g, x, y, w, h, 1); g.fill(); }
  g.fillStyle = 'rgba(138,75,54,0.6)'; g.fillRect(292.5, 178, 3, 9);
  // the arm, then the board seen from the shooter's side (a narrow plane)
  g.strokeStyle = '#173A3A'; g.lineWidth = 4; g.lineCap = 'round';
  g.beginPath(); g.moveTo(291, 92); g.lineTo(274, 84); g.moveTo(291, 72); g.lineTo(274, 64); g.stroke();
  const board = (c) => { c.beginPath(); c.moveTo(264, 40); c.lineTo(276, 34); c.lineTo(276, 112); c.lineTo(264, 106); c.closePath(); };
  rimFill(g, board, '#E8EEF0', '#6F8796', 1.2, 0.8);
  g.fillStyle = lg(g, 266, 44, 274, 104, ['#D7EEF4', '#A9CCD8', '#6F94A8'], 0.4);
  g.beginPath(); g.moveTo(266, 44); g.lineTo(274, 40); g.lineTo(274, 106); g.lineTo(266, 102); g.closePath(); g.fill();
  g.strokeStyle = 'rgba(255,255,255,0.75)'; g.lineWidth = 1.6;
  g.beginPath(); g.moveTo(267, 80); g.lineTo(273, 78); g.lineTo(273, 98); g.lineTo(267, 98); g.closePath(); g.stroke();
  if (!net) return;
  // C's geometry: translate so HOOP_RIM's centre lands on the rim
  g.save();
  g.translate(RIM_C.x, RIM_C.y); g.scale(RIM_K, RIM_K); g.translate(-net.RIM.x, -net.RIM.y);
  net.hoopNet(g, false);
  const { y, rx, ry } = net.RIM;
  g.lineWidth = 2.6; g.strokeStyle = '#8E3A2E';
  g.beginPath(); g.ellipse(0, y, rx, ry, 0, Math.PI, 0); g.stroke();
  g.fillStyle = '#6E2E2A'; g.fillRect(rx - 2, y - 2.5, 10, 3.5); // the bracket to the board
  g.restore();
}
function paintHoopFront(g, net, sway) {
  if (!net) { g.strokeStyle = '#C2502F'; g.lineWidth = 3; g.beginPath(); g.ellipse(RIM_C.x, RIM_C.y, 15.6, 5.4, 0, 0, Math.PI * 2); g.stroke(); return; }
  g.save();
  g.translate(RIM_C.x, RIM_C.y); g.scale(RIM_K, RIM_K); g.translate(-net.RIM.x, -net.RIM.y);
  if (sway) { // the net snaps: the hem swings, the rim stays
    g.translate(0, net.RIM.y); g.transform(1, 0, sway * 0.22, 1, 0, 0); g.translate(0, -net.RIM.y);
  }
  net.hoopNet(g, true);
  g.restore();
  g.save();
  g.translate(RIM_C.x, RIM_C.y); g.scale(RIM_K, RIM_K); g.translate(-net.RIM.x, -net.RIM.y);
  const { y, rx, ry } = net.RIM;
  g.strokeStyle = '#C2502F'; g.lineWidth = 2.6;
  g.beginPath(); g.ellipse(0, y, rx, ry, 0, 0, Math.PI); g.stroke();
  g.strokeStyle = '#E07A4E'; g.lineWidth = 1.2;
  g.beginPath(); g.ellipse(0, y - 0.6, rx, ry, 0, 0.75 * Math.PI, 0.98 * Math.PI); g.stroke();
  g.restore();
}

function draw(surf, s, layer) {
  const g = surf.begin();
  const top = H - surf.h;
  g.clearRect(0, 0, surf.w, surf.h);
  g.save();
  g.translate(0, -top); // game space: the ground stays at the bottom, extra height is sky
  if (layer) g.drawImage(layer.canvas, 0, top, W, surf.h);
  paintHoopBack(g, s.net, s.sky);
  const dpu = surf.scale * surf.dpr;
  // Youssef, side on, the ball in his hands
  contact(g, 66, GROUND + 2, 14, 3.6);
  const lifted = s.phase === 'charging' || s.phase === 'flying';
  s.art?.figure(g, 'youssef', 'right', lifted ? 1 : 0, 66, GROUND + 1, 62, dpu);
  const b = s.ball;
  // under the rim's front: the ball first, then the front net and rim
  basketball(g, b.x, b.y, BALL_R, s.spin);
  paintHoopFront(g, s.net, s.netSway);
  g.restore();
  // the power meter: a solid band, a stationary notch on the swish, the value as a marker (§7 Other boards)
  const c = uiColors();
  const bx = surf.px(16), bh = Math.min(surf.h * 0.5, 150), by = surf.px(16);
  timingBand(g, {
    x: bx, y: by, w: surf.px(16), h: bh, vertical: true, surf, c,
    outer: [SWEET_CENTER - s.sweet * 2, SWEET_CENTER + s.sweet * 2], lo: SWEET_CENTER - s.sweet, hi: SWEET_CENTER + s.sweet,
    bandColor: c.brass, outerColor: mix(c.brass, c.paper, 0.55), target: SWEET_CENTER, value: s.meter, state: s.mark,
  });
  // made baskets: one flat ring per basket needed, filled when made
  const pr = surf.px(7), gap = surf.px(6);
  for (let i = 0; i < s.need; i++) {
    const x = surf.w - surf.px(16) - pr - i * (pr * 2 + gap), y = surf.px(16) + pr;
    g.beginPath(); g.arc(x, y, pr, 0, Math.PI * 2);
    g.fillStyle = i < s.made ? c.teal : c.paper; g.fill();
    g.lineWidth = surf.px(2); g.strokeStyle = c.ink; g.stroke();
  }
}

/**
 * @param ctx minigame-frame context
 * ctx.opts: { attempts = Infinity (shots allowed), need = 2 (makes to win), period,
 *             cantMiss (every release goes in: the ending's last shot) }
 */
export async function run(ctx) {
  const T = ctx.text || HOOP_TEXT;
  const opts = ctx.opts || {};
  const maxShots = Number.isFinite(opts.attempts) && opts.attempts > 0 ? opts.attempts : Infinity;
  const need = Math.max(1, opts.need ?? 2);
  const period = opts.period || METER_PERIOD;
  // cantMiss (the last shot of the game): any release goes in, off the rim at worst
  const cantMiss = !!opts.cantMiss;
  // the quiet last shot is late in the day: warmer sky, a longer shadow
  const sky = opts.quiet ? 'late' : 'day';

  const surf = ctx.surface({ w: W, h: H, hRange: [200, 440], className: 'hoop-canvas', label: T.title });
  const meterLabel = el('div', { class: 'hoop-meter-sr', role: 'meter', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': '0', 'aria-label': 'Shot power' });
  ctx.body.append(el('div', { class: 'mg-stack hoop' }, surf.stage, meterLabel));
  const s = { ball: { ...DRIBBLE }, meter: 0, sweet: SWEET_WIDTH, need, made: 0, netSway: 0, spin: 0, phase: 'ready', mark: '', sky, art: null, net: null };

  // the scenery is painted once per size (its own layer), the ball and the net every frame
  let layer = null;
  const paintLayer = () => {
    const c = typeof document !== 'undefined' ? document.createElement('canvas') : null;
    if (!c) return null;
    c.width = surf.el.width; c.height = surf.el.height;
    const lgc = c.getContext('2d');
    const top = H - surf.h;
    lgc.setTransform(c.width / surf.w, 0, 0, c.height / surf.h, 0, -top * (c.height / surf.h));
    paintScenery(lgc, sky, top);
    return { canvas: c, key: `${c.width}x${c.height}` };
  };
  const repaint = () => {
    if (!layer || layer.key !== `${surf.el.width}x${surf.el.height}`) layer = paintLayer();
    draw(surf, s, layer);
  };
  surf.draw = repaint;
  // C's net and D's figure load lazily (the browser already has them)
  import('../game/art/props.js').then((P) => { s.net = { hoopNet: P.hoopNet, RIM: P.HOOP_RIM }; repaint(); }, () => {});
  loadArt().then((a) => { s.art = a; repaint(); });

  let phase = 'ready'; // ready | charging | flying | done
  let t0 = 0, shots = 0, now = 0;
  ctx.signal.addEventListener('abort', () => finish({ won: false, score: 0 }), { once: true });
  let finish;
  const done = new Promise((res) => { finish = res; });
  ctx.setStatus(T.ready);

  const frame = (time) => {
    now = time;
    if (phase === 'charging') {
      s.meter = meterAt(now - t0, { period });
      meterLabel.setAttribute('aria-valuenow', String(Math.round(s.meter * 100)));
      // the ball rises from the hip into the set as the meter fills
      const k = Math.min(1, (now - t0) / 260);
      s.ball = { x: DRIBBLE.x + (HAND.x - DRIBBLE.x) * k, y: DRIBBLE.y + (HAND.y - DRIBBLE.y) * k };
    }
    if (s.netSway) s.netSway = Math.abs(s.netSway) < 0.05 ? 0 : -s.netSway * 0.86;
    repaint();
  };
  repaint();
  // Driven by the engine's single rAF loop (frame.tick → ctx.onTick)
  const offTick = ctx.onTick ? ctx.onTick(frame) : () => {};

  ctx.onHint(() => { s.sweet = SWEET_WIDTH * 1.5; repaint(); }); // the hint also widens the band a touch

  const offPress = ctx.onPress(() => {
    if (phase !== 'ready') return;
    phase = 'charging'; s.phase = phase; s.mark = '';
    t0 = now;
    ctx.setStatus(T.charging);
    ctx.audio?.play?.('select');
  });
  const offRelease = ctx.onRelease(() => {
    if (phase !== 'charging') return;
    phase = 'flying'; s.phase = phase;
    const value = meterAt(now - t0, { period });
    s.meter = value;
    const r = judgeShot(value, { sweet: s.sweet });
    const result = cantMiss && !isMade(r) ? 'rim-in' : r;
    s.mark = isMade(result) ? 'good' : 'bad';
    shoot(result).catch(() => {});
  });

  async function shoot(result) {
    shots++;
    const path = shotPath(result, s.ball, ctx.reducedMotion ? 4 : 24);
    const stepMs = ctx.reducedMotion ? 60 : 28;
    for (const p of path) { s.ball = p; s.spin -= 0.22; await ctx.sleep(stepMs); }
    const made = isMade(result);
    if (made) {
      s.made++;
      s.netSway = ctx.reducedMotion ? 0 : 1;
      ctx.audio?.play?.('confirm');
    } else {
      ctx.attempts.fail();
      ctx.audio?.play?.('back');
    }
    ctx.setStatus(opts.quiet ? '' : pickLine(T.results[result], shots - 1), opts.quiet ? '' : made ? 'good' : 'bad');
    await ctx.sleep(ctx.reducedMotion ? 500 : 900);
    s.netSway = 0;
    meterLabel.setAttribute('aria-valuenow', '0');
    s.meter = 0; s.mark = '';
    s.ball = { ...DRIBBLE };
    if (s.made >= need) {
      ctx.attempts.succeed();
      if (!opts.quiet) ctx.setStatus(T.win, 'good');
      phase = 'done'; s.phase = phase;
      if (!opts.quiet) await ctx.sleep(900);
      finish({ won: true, score: Math.max(0, 100 - (shots - s.made) * 10) });
      return;
    }
    if (shots >= maxShots) {
      ctx.setStatus(T.outOfShots);
      phase = 'done'; s.phase = phase;
      await ctx.sleep(900);
      finish({ won: false, score: s.made * 10 });
      return;
    }
    if (maxShots - shots === 1) ctx.setStatus(T.lastTry);
    else ctx.setStatus(T.ready);
    phase = 'ready'; s.phase = phase;
  }

  try {
    return await done;
  } finally {
    offPress(); offRelease(); offTick();
  }
}
