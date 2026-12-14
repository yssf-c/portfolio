// ═══════════════════════════════════════════════
// BALANCE BOARD — physio, Week 8 (Chapter 6). One leg
// on a wobble board; lean left / right (arrows, the
// on-screen pad, or press either half of the picture)
// to keep the tilt in the band for twelve seconds.
// Rules: js/game/physio.js (BALANCE).
// HD: Youssef on one leg (the boot foot lifted, §6),
// the disc on its dome, the clinic window behind; a
// solid tilt band across the top with the safe window
// and a stationary centre notch.
// ═══════════════════════════════════════════════

import { el } from '../ui/dom.js';
import { createSay, uiColors, drawBand } from './frame.js';
import { PHYSIO_TEXT } from '../../data/story/ch6.js';
import { createBalance, balanceStep, solveBalance, BALANCE } from '../game/physio.js';
import { W, H_RANGE, drawRoom, sceneView, enterView, floorY, bandTop, form, shadeFill, contact, tones, YOU, loadCast, drawHead } from './physioview.js';

export const meta = { id: 'balance', title: PHYSIO_TEXT.balance.title, dpad: true, dpadDirs: ['left', 'right'] };
export const TEXT = PHYSIO_TEXT.balance;
export const solve = () => ({ won: solveBalance().status === 'won' });

const BOARD = tones('#C9A46A'), DOME = tones('#3E5A78');
const CX = 54; // the figure stands left of centre, the window behind at the right

/** Youssef on one leg. Origin at the board's top centre; y up is negative. */
function figure(g, px, k, t, reduced) {
  const breathe = reduced ? 0 : Math.sin(t / 510) * 0.25;
  // the standing leg (his left: viewer's right), the shoe on the board
  form(g, [[2, -1.4], [2.4, -2.8], [8.6, -2.8], [10.2, -1.2], [9.6, 0.2, 1], [1.8, 0.2, 1]], shadeFill(g, 2, -3, 10, 0, YOU.shoe), YOU.shoe.rim, px(1));
  form(g, [[1.6, -30], [1.8, -16], [2.6, -3.2], [7.6, -3.2], [8.4, -16], [8.6, -30, 1]], shadeFill(g, 1.6, -30, 8.6, -20, YOU.pants, 0.2, 0.7), YOU.pants.rim, px(1.1));
  // the lifted leg (his right, the boot), bent back at the knee
  form(g, [[-8.6, -14.4], [-9.6, -9.6], [-8.6, -4.8], [-2.8, -4.6], [-1.6, -8.6], [-2.2, -14.6]], shadeFill(g, -9.6, -14, -1.6, -5, YOU.boot), YOU.boot.rim, px(1.1));
  g.fillStyle = YOU.sole; g.beginPath(); g.ellipse(-5.6, -4.2, 3.6, 1.1, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = YOU.strap; g.fillRect(-9.2, -12.2, 7.2, 1.6);
  form(g, [[-8.4, -30], [-8.8, -22], [-8.4, -14.6], [-2, -14.6], [-1.2, -22], [-0.8, -30, 1]], shadeFill(g, -8.8, -30, -1, -20, YOU.pants, 0.2, 0.7), YOU.pants.rim, px(1.1));
  // hips
  form(g, [[-9, -34], [9, -34], [9.4, -27], [-9.4, -27]], shadeFill(g, -9, -34, 9, -27, YOU.pants), YOU.pants.rim, px(1.1));
  // arms out for balance (behind the torso's edge): sleeve, forearm, hand
  const arm = (sx) => {
    const sh = [sx * 9.2, -50 + breathe], el2 = [sx * 16.5, -44.5], hand = [sx * 22.5, -47 - k * sx * 2];
    g.strokeStyle = YOU.skin.mid; g.lineCap = 'round'; g.lineWidth = 3.4;
    g.beginPath(); g.moveTo(el2[0], el2[1]); g.lineTo(hand[0], hand[1]); g.stroke();
    g.strokeStyle = YOU.skin.rim; g.lineWidth = px(1);
    g.fillStyle = shadeFill(g, hand[0] - 2, hand[1] - 2, hand[0] + 2, hand[1] + 2, YOU.skin);
    g.beginPath(); g.ellipse(hand[0], hand[1], 2, 1.8, 0, 0, Math.PI * 2); g.fill(); g.stroke();
    form(g, [[sh[0] - sx * 1.6, sh[1] - 2], [sh[0] + sx * 3.6, sh[1] - 0.6], [el2[0] + sx * 1.4, el2[1] - 0.6], [el2[0] - sx * 0.4, el2[1] + 2.6], [sh[0] - sx * 1.4, sh[1] + 5]],
      shadeFill(g, sh[0] - 3, sh[1] - 2, el2[0] + 2, el2[1] + 3, YOU.tee), YOU.tee.rim, px(1));
  };
  arm(-1); arm(1);
  // torso: the cream tee, the ochre vest's two front panels, the strap and camera
  form(g, [[-10, -52 + breathe], [10, -52 + breathe], [9.2, -40], [8.8, -33, 1], [-8.8, -33, 1], [-9.2, -40]], shadeFill(g, -10, -52, 10, -33, YOU.tee, 0.25, 0.7), YOU.tee.rim, px(1.1));
  form(g, [[-9.6, -51 + breathe], [-3.6, -51.6 + breathe], [-2.6, -40], [-3, -33.2, 1], [-8.8, -33.2, 1], [-9.2, -41]], shadeFill(g, -10, -52, -3, -33, YOU.vest), YOU.vest.rim, px(1));
  form(g, [[3.6, -51.6 + breathe], [9.6, -51 + breathe], [9.2, -41], [8.8, -33.2, 1], [3, -33.2, 1], [2.6, -40]], shadeFill(g, 3, -52, 10, -33, YOU.vest), YOU.vest.rim, px(1));
  g.strokeStyle = '#2A2228'; g.lineWidth = 1.2; g.lineCap = 'round';
  g.beginPath(); g.moveTo(6.6, -51.6 + breathe); g.quadraticCurveTo(0, -42, -7.2, -36); g.stroke();
  form(g, [[-10.4, -38.6, 1], [-4.6, -38.6, 1], [-4.6, -34.4, 1], [-10.4, -34.4, 1]], '#2E2A32', '#141018', px(1));
  g.fillStyle = YOU.cap.lit; g.fillRect(-10.4, -38.6, 1.6, 1.2);
  g.fillStyle = '#FFCE58'; g.fillRect(-5.8, -38.6, 1.2, 1.2); // the camera's brass corner
  // neck and head (D's head rig; a plain head until it loads)
  form(g, [[-2.6, -56], [2.6, -56], [2.8, -51 + breathe], [-2.8, -51 + breathe]], shadeFill(g, -3, -56, 3, -51, YOU.skin), YOU.skin.rim, px(0.8));
  drawHead(g, 0.4, -61.6 + breathe, 13.6, { s: 1, expr: Math.abs(k) > 0.7 ? 'worry' : 'focus' });
}

function draw(surf, st, t, hintOn, reduced) {
  const g = surf.begin();
  const c = uiColors();
  const v = sceneView(surf, CX, 1.8, 120);
  enterView(g, v);
  drawRoom(g, surf, t, false, { windowX: 84, chartX: 10, view: v });
  const F = floorY(v.hv), px = v.px;
  const k = Math.max(-1.2, Math.min(1.2, st.x / st.o.band)); // -1..1 at the edge of the band
  // on a short board the figure steps back a little so the cap clears the band
  const top = v.oy + (bandTop() + surf.px(28)) / v.Z;
  const fz = Math.min(1, (F - top) / 88);
  g.save();
  g.translate(CX, F); g.scale(fz, fz);
  const pxz = (n) => px(n) / fz;
  // the dome on the floor, its contact shade, then the disc tilted on it
  contact(g, 0, 0.4, 16, 2.6, 0.42);
  form(g, [[-7.4, 0, 1], [-6.2, -4.6], [0, -7.6], [6.2, -4.6], [7.4, 0, 1]], shadeFill(g, -7, -8, 7, 0, DOME), DOME.rim, pxz(1));
  const tilt = k * 0.2;
  g.save();
  g.translate(0, -7.4); g.rotate(tilt);
  form(g, [[-26, -1.8, 1], [26, -1.8, 1], [26.8, 0], [26, 1.8, 1], [-26, 1.8, 1], [-26.8, 0]], shadeFill(g, -26, -2, -20, 2, BOARD, 0.18, 0.6), BOARD.rim, pxz(1));
  g.fillStyle = 'rgba(36,32,62,0.24)'; g.fillRect(-26, 1, 52, 0.8);
  // Youssef stands on the disc, leaning against it
  g.translate(-0.5, -1.8); g.rotate(-tilt * 0.4);
  figure(g, pxz, k, t, reduced);
  g.restore();
  g.restore();
  g.restore();
  const pxs = surf.px;

  // the tilt band: the safe window, a centre notch, the board's tilt as the marker
  const bx = 8, bw = W - 16, by = bandTop() + pxs(6), bh = pxs(18);
  const u = (Math.max(-1, Math.min(1, k)) + 1) / 2;
  const lo = hintOn ? 0.35 : 0.1, hi = hintOn ? 0.65 : 0.9;
  drawBand(g, { x: bx, y: by, w: bw, h: bh, lo, hi, target: 0.5, value: u, state: u < lo || u > hi ? 'bad' : '', surf, colors: c, bandColor: hintOn ? c.brass : c.mint });
}

export async function run(ctx) {
  const T = ctx.text || TEXT;
  const surf = ctx.surface({ w: W, h: H_RANGE[0], hRange: H_RANGE, label: T.title });
  const canvas = surf.el;
  const say = createSay({ look: 'doctor', text: T.instructions });
  const sayLine = say.line;
  ctx.body.append(el('div', { class: 'mg-stack ph-set' }, surf.stage, say.el));
  loadCast();
  let st = createBalance(BALANCE);
  canvas.probe = () => ({ x: st.x, v: st.v, t: st.t, status: st.status }); // a read-only probe for the playtest bots
  const held = new Set();
  let pointer = 0, last = 0, over = false, hintOn = false, wait = 900, now = 0;
  surf.draw = () => draw(surf, st, now, hintOn, ctx.reducedMotion);
  let finish;
  const done = new Promise((r) => { finish = r; });
  ctx.signal.addEventListener('abort', () => finish({ won: false, score: 0 }), { once: true });
  const offDir = ctx.onDir((d) => held.add(d));
  const offUp = ctx.onDirRelease((d) => held.delete(d));
  const offHint = ctx.onHint(() => { hintOn = true; });
  // touch: press and hold either half of the picture
  const down = (e) => { const r = canvas.getBoundingClientRect(); pointer = e.clientX < r.left + r.width * 0.65 ? -1 : 1; };
  const up = () => { pointer = 0; };
  canvas.addEventListener('pointerdown', down);
  window.addEventListener('pointerup', up);
  async function settle() {
    over = true;
    if (st.status === 'won') {
      ctx.attempts.succeed();
      ctx.audio?.play?.('questDone');
      ctx.setStatus(T.status(0), 'good');
      await ctx.sleep(900);
      finish({ won: true, score: 100 });
      return;
    }
    ctx.attempts.fail();
    ctx.audio?.play?.('bump');
    sayLine.textContent = T.lost;
    ctx.setStatus(T.status(Math.max(0, Math.ceil((st.o.durMs - st.t) / 1000))), 'bad');
    await ctx.sleep(1600);
    st = createBalance(BALANCE);
    over = false; wait = 900;
    sayLine.textContent = T.instructions;
  }
  const offTick = ctx.onTick((n) => {
    const dt = last ? Math.min(60, n - last) : 16;
    last = n; now = n;
    if (!over) {
      if (wait > 0) wait -= dt;
      else {
        const lean = pointer || (held.has('left') ? -1 : 0) + (held.has('right') ? 1 : 0);
        balanceStep(st, dt, lean);
        ctx.setStatus(T.status(Math.max(0, Math.ceil((st.o.durMs - st.t) / 1000))));
        if (st.status !== 'running') settle().catch(() => {});
      }
    }
    draw(surf, st, n, hintOn, ctx.reducedMotion);
  });
  try { return await done; } finally {
    offDir(); offUp(); offHint(); offTick();
    canvas.removeEventListener('pointerdown', down);
    window.removeEventListener('pointerup', up);
  }
}
