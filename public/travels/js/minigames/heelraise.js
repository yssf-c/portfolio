// ═══════════════════════════════════════════════
// HEEL RAISES — physio, Week 6 (Chapter 6). Seated,
// press A on every beat: ten clean reps; three misses
// and the set starts again (the frame's hint after 2,
// skip after 3). Rules: js/game/physio.js (RAISES).
// HD: a knee-height close-up in the clinic — the stool,
// the walker boot on the near leg, the shoe behind —
// and one solid beat band across the top: the hit
// window, a stationary notch, the beats sliding in.
// ═══════════════════════════════════════════════

import { el } from '../ui/dom.js';
import { pickLine, createSay, uiColors, drawBand } from './frame.js';
import { PHYSIO_TEXT } from '../../data/story/ch6.js';
import { createRaises, raisesPress, raisesTick, beatTime, solveRaises, RAISES } from '../game/physio.js';
import { W, H_RANGE, drawRoom, sceneView, enterView, floorY, bandTop, form, shadeFill, contact, tones, mix, YOU, loadCast } from './physioview.js';

export const meta = { id: 'heelraise', title: PHYSIO_TEXT.raises.title };
export const TEXT = PHYSIO_TEXT.raises;
export const solve = () => ({ won: solveRaises().status === 'won' });

const TARGET = 0.24;          // where the notch sits along the band
const SPAN_MS = 1400;         // a beat enters the band this long before it lands
const K = (1 - TARGET) / SPAN_MS;
const TIMBER = { lit: '#FFD28C', mid: '#BC7546', shade: '#754039', rim: '#5A2F2A' };
const FAR_PANTS = tones(mix(YOU.pants.mid, '#0B1D30', 0.35));
const FAR_SHOE = tones(mix(YOU.shoe.mid, '#5A2434', 0.3));

/** One leg from the knee down, in its own frame: ankle at (0, 0), foot forward (+x). */
function lowerLeg(g, px, boot, far) {
  if (boot) {
    // the walker boot: slate shell from below the knee to a rocker sole
    form(g, [[-5.6, -27], [-6, -12], [-6.6, -1.5], [-6.4, 2.2, 1], [21.5, 2.2, 1], [22.6, -0.6], [19.6, -3.6], [10, -5.4], [5, -9], [4.4, -18], [4.6, -27, 1]],
      shadeFill(g, -6, -27, 6, -12, YOU.boot, 0.2, 0.7), YOU.boot.rim, px(1.4));
    g.fillStyle = YOU.sole; // thick rocker sole
    g.beginPath(); g.moveTo(-6.6, 1.2); g.quadraticCurveTo(7, 5.6, 22.4, 1); g.lineTo(22.6, -0.4); g.quadraticCurveTo(8, 2.6, -6.6, -0.4); g.closePath(); g.fill();
    g.fillStyle = YOU.strap; // two pale compression straps on the shin, one over the foot
    for (const y of [-21, -12.5]) { g.beginPath(); g.moveTo(-6, y); g.lineTo(4.6, y - 0.8); g.lineTo(4.6, y + 1.8); g.lineTo(-6, y + 2.6); g.closePath(); g.fill(); }
    g.beginPath(); g.moveTo(9.5, -5.6); g.lineTo(12.4, -4.6); g.lineTo(11.6, 0.4); g.lineTo(8.6, 0); g.closePath(); g.fill();
    g.fillStyle = 'rgba(36,32,62,0.22)'; g.fillRect(-5.6, -27, 10.2, 1.4); // shell lip
    return;
  }
  // trouser shin and the vermilion shoe (the far leg sits in the near one's shade)
  const P = far ? FAR_PANTS : YOU.pants, Sh = far ? FAR_SHOE : YOU.shoe;
  form(g, [[-5, -27], [-4.8, -8], [-3.6, -2], [3.6, -3], [4.6, -10], [5, -27, 1]], shadeFill(g, -5, -27, 5, -20, P), P.rim, px(1.2));
  form(g, [[-5.2, -2.6], [-5.6, 1.6], [-4, 2.6, 1], [19.5, 2.6, 1], [21, 0.6], [17, -3.4], [8, -4.6], [2, -4.4]], shadeFill(g, -5, -4, 8, 4, Sh), Sh.rim, px(1.2));
  g.fillStyle = far ? '#C9BFB2' : '#F6EFE2'; g.fillRect(-5.2, 1.6, 26, 1.1); // the sole's pale edge
}

function legAt(g, px, F, offX, offY, lift, boot, far) {
  // the toe stays down; the heel lifts by turning the foot about it
  const toe = [80 + offX, F - 0.6 + offY];
  const a = -lift * 0.34;
  const ankle = [toe[0] - 21.4 * Math.cos(a) + 2.6 * Math.sin(a), toe[1] - 21.4 * Math.sin(a) - 2.6 * Math.cos(a) - 2.4];
  // contact under the foot (shrinks as the heel leaves the floor)
  contact(g, toe[0] - 10 + lift * 6, F + offY + 0.6, 15 - lift * 6, 2.2, far ? 0.26 : 0.42);
  // thigh from the seat (off the left edge) to the knee, the knee over the ankle
  const knee = [ankle[0] - 1, ankle[1] - 27];
  const P = far ? FAR_PANTS : YOU.pants;
  const th = far ? 4.6 : 5.2;
  form(g, [[-12, knee[1] - th - 1, 1], [knee[0] - 6, knee[1] - th], [knee[0] + 3, knee[1] - th + 0.4], [knee[0] + 5.6, knee[1] + 0.4], [knee[0] + 4.4, knee[1] + th + 0.6], [knee[0] - 8, knee[1] + th + 0.6], [-12, knee[1] + th + 1.8, 1]],
    shadeFill(g, 0, knee[1] - th, 0, knee[1] + th, P, 0.22, 0.6), P.rim, px(1.2));
  // the trouser fold behind the knee
  g.strokeStyle = P.rim; g.lineWidth = px(1); g.lineCap = 'round';
  g.beginPath(); g.moveTo(knee[0] - 5, knee[1] + th - 0.4); g.quadraticCurveTo(knee[0] - 1, knee[1] + 1, knee[0] + 1, knee[1] + th); g.stroke();
  g.save();
  g.translate(ankle[0], ankle[1]); g.rotate(a);
  lowerLeg(g, px, boot, far);
  g.restore();
}

function draw(surf, st, t, lift, hintOn, mark) {
  const g = surf.begin();
  const c = uiColors();
  // a knee-height close-up: the camera zooms about the stool and the feet
  const v = sceneView(surf, 50, 1.6, 80);
  enterView(g, v);
  drawRoom(g, surf, t, false, { windowX: 82, chartX: 12, view: v });
  const F = floorY(v.hv), px = v.px;
  // the stool, cut by the left edge
  const S = F - 34;
  form(g, [[-2, S, 1], [44, S, 1], [45.5, S + 1.6], [45, S + 4, 1], [-2, S + 4, 1]], shadeFill(g, 0, S, 0, S + 4, TIMBER, 0.15, 0.6), TIMBER.rim, px(1));
  for (const x of [6, 38]) form(g, [[x, S + 4, 1], [x + 3, S + 4, 1], [x + 3.6, F, 1], [x - 0.6, F, 1]], shadeFill(g, x, 0, x + 3, 0, TIMBER), TIMBER.rim, px(1));
  contact(g, 39.6, F + 0.4, 6, 1.4, 0.3); contact(g, 7.6, F + 0.4, 6, 1.4, 0.3);
  // far leg first (the shoe), then the near leg in the boot
  legAt(g, px, F, -7, -2.6, lift, false, true);
  legAt(g, px, F, 0, 0, lift, true, false);
  g.restore();
  const px1 = surf.px;

  // the beat band: window, notch, beats sliding in from the right
  const bx = 8, bw = W - 16, by = bandTop() + px1(6), bh = px1(18);
  const win = st.o.windowMs * K;
  drawBand(g, {
    x: bx, y: by, w: bw, h: bh, lo: TARGET - win, hi: TARGET + win, target: TARGET, surf, colors: c,
    bandColor: hintOn ? c.brass : c.mint,
  });
  g.save(); g.beginPath(); g.rect(bx, by, bw, bh); g.clip();
  for (let k = st.beat; k < st.beat + 3; k++) {
    const u = TARGET + (beatTime(st, k) - t) * K;
    if (u > 1.04 || u < -0.04) continue;
    g.fillStyle = c.ink; g.beginPath(); g.arc(bx + u * bw, by + bh / 2, bh * 0.3, 0, Math.PI * 2); g.fill();
  }
  // where the last press landed, held for 450 ms
  if (mark && t < mark.until) {
    const u = TARGET + mark.dt * K;
    g.fillStyle = mark.good ? c.teal : c.scarf;
    g.fillRect(bx + u * bw - px1(2), by - px1(3), px1(4), bh + px1(6));
  }
  g.restore();
}

export async function run(ctx) {
  const T = ctx.text || TEXT;
  const surf = ctx.surface({ w: W, h: H_RANGE[0], hRange: H_RANGE, label: T.title });
  const canvas = surf.el;
  const say = createSay({ look: 'doctor', text: T.instructions });
  const sayLine = say.line;
  ctx.body.append(el('div', { class: 'mg-stack ph-set' }, surf.stage, say.el));
  loadCast();
  let st = createRaises(RAISES);
  let t0 = 0, now = 0, lift = 0, hintOn = false, over = false, mark = null;
  // a read-only probe for the playtest bots (nothing on screen)
  canvas.probe = () => ({ untilBeat: t0 ? beatTime(st, st.beat) - (now - t0) : null, reps: st.reps, misses: st.misses, over });
  ctx.setStatus(T.status(0, 0));
  let finish;
  const done = new Promise((r) => { finish = r; });
  ctx.signal.addEventListener('abort', () => finish({ won: false, score: 0 }), { once: true });
  const offHint = ctx.onHint(() => { hintOn = true; });
  surf.draw = () => draw(surf, st, t0 ? now - t0 : 0, lift, hintOn, mark);
  async function settle() {
    if (st.status === 'won') {
      over = true;
      ctx.attempts.succeed();
      ctx.audio?.play?.('questDone');
      ctx.setStatus(T.status(st.reps, st.misses), 'good');
      await ctx.sleep(900);
      finish({ won: true, score: 100 - st.misses * 20 });
    } else if (st.status === 'lost') {
      over = true;
      ctx.attempts.fail();
      ctx.audio?.play?.('bump');
      sayLine.textContent = T.lost;
      ctx.setStatus(T.status(st.reps, st.misses), 'bad');
      await ctx.sleep(1600);
      st = createRaises(RAISES);
      t0 = 0; over = false; mark = null;
      ctx.setStatus(T.status(0, 0));
    }
  }
  const offPress = ctx.onPress(() => {
    if (over || !t0) return;
    const at = now - t0;
    const near = Math.max(0, Math.round((at - st.o.leadMs) / st.o.periodMs));
    const r = raisesPress(st, at);
    if (!r) return;
    mark = { dt: at - beatTime(st, near), good: r === 'clean', until: at + 450 };
    if (r === 'clean') { lift = 1; ctx.audio?.play?.('blip'); } else ctx.audio?.play?.('bump');
    sayLine.textContent = pickLine(T[r], r === 'clean' ? st.reps - 1 : st.misses - 1) || '';
    ctx.setStatus(T.status(st.reps, st.misses), r === 'clean' ? 'good' : 'bad');
    settle().catch(() => {});
  });
  const offTick = ctx.onTick((n) => {
    now = n;
    if (!t0 && !over) t0 = n;
    if (!over && t0 && raisesTick(st, n - t0)) {
      sayLine.textContent = T.missed;
      ctx.setStatus(T.status(st.reps, st.misses), 'bad');
      settle().catch(() => {});
    }
    lift = Math.max(0, lift - (ctx.reducedMotion ? 0.12 : 0.045));
    draw(surf, st, t0 ? n - t0 : 0, lift, hintOn, mark);
  });
  try { return await done; } finally { offPress(); offHint(); offTick(); }
}
