// ═══════════════════════════════════════════════
// ECCENTRIC DROPS — physio, Week 10 (Chapter 6). Hold
// A to lower the heel off the step; held, it speeds up,
// let go and it brakes. Past the red line is a rushed
// rep and the set starts again. Three slow reps wins.
// Rules: js/game/physio.js (DROPS).
// HD: a knee-height close-up — the vermilion shoe on
// the edge of a clinic step, the heel lowering past it —
// and a vertical speed band at the right with the red
// line as a stationary notch.
// ═══════════════════════════════════════════════

import { el } from '../ui/dom.js';
import { pickLine, createSay, uiColors, drawBand } from './frame.js';
import { PHYSIO_TEXT } from '../../data/story/ch6.js';
import { createDrops, dropsStep, solveDrops, DROPS } from '../game/physio.js';
import { W, H_RANGE, drawRoom, sceneView, enterView, floorY, bandTop, form, shadeFill, contact, tones, YOU, loadCast } from './physioview.js';

export const meta = { id: 'eccentric', title: PHYSIO_TEXT.drops.title, hold: true };
export const TEXT = PHYSIO_TEXT.drops;
export const solve = () => ({ won: solveDrops().status === 'won' });

const STEP = tones('#7F98A8'), TREAD = tones('#3B4A5C');
const LINE = 1 / 1.15;   // the red line on the speed band (v = vmax)

function draw(surf, st, t, hintOn, flash) {
  const g = surf.begin();
  const c = uiColors();
  const v = sceneView(surf, 74, 1.6, 96);
  enterView(g, v);
  drawRoom(g, surf, t, false, { windowX: 8, chartX: 98, view: v });
  const F = floorY(v.hv), px = v.px, px1 = surf.px, F0 = v.floorScreen;
  // the step: a solid clinic box with a dark rubber tread
  const sx = 52, sw = 46, sy = F - 20;
  contact(g, sx + sw / 2, F + 0.4, sw * 0.62, 2.2, 0.4);
  form(g, [[sx, sy, 1], [sx + sw, sy, 1], [sx + sw, F, 1], [sx, F, 1]], shadeFill(g, sx, sy, sx + sw, F, STEP, 0.18, 0.7), STEP.rim, px(1));
  form(g, [[sx - 0.6, sy - 1.6, 1], [sx + sw + 0.6, sy - 1.6, 1], [sx + sw + 0.6, sy + 0.8, 1], [sx - 0.6, sy + 0.8, 1]], shadeFill(g, sx, sy - 2, sx, sy + 1, TREAD), TREAD.rim, px(0.8));
  // the foot: ball on the step's edge, the heel lowering past it (a turn about the ball)
  const a = st.pos * 0.5;
  const ball = [sx + 3, sy - 1.6];
  g.save();
  g.translate(ball[0], ball[1]); g.rotate(-a);
  // shin rises from the ankle (it leans as the heel drops)
  form(g, [[-17, -4.2], [-18.6, -14], [-19, -42, 1], [-9.6, -42, 1], [-9.8, -18], [-10.4, -6]], shadeFill(g, -19, -42, -10, -30, YOU.pants, 0.2, 0.7), YOU.pants.rim, px(1.2));
  g.fillStyle = YOU.skin.mid; g.fillRect(-17.6, -6.4, 7, 2.2); // a strip of ankle above the shoe
  form(g, [[-20.4, -4.2], [-20.8, 0.4], [-19.2, 1.6, 1], [5.4, 1.6, 1], [6.4, -0.6], [3, -3.6], [-6, -5.2], [-14, -5.6]], shadeFill(g, -20, -6, -4, 2, YOU.shoe), YOU.shoe.rim, px(1.2));
  g.fillStyle = '#F6EFE2'; g.fillRect(-20.4, 0.6, 26.6, 1);
  g.restore();
  // the far foot stays flat on the step, in shade
  form(g, [[sx + 8, sy - 6.4], [sx + 8.4, sy - 1.6, 1], [sx + 30, sy - 1.6, 1], [sx + 31, sy - 3.4], [sx + 27, sy - 6], [sx + 15, sy - 7.6]], shadeFill(g, sx + 8, sy - 8, sx + 30, sy, tones('#B9453C')), '#5A2434', px(1));
  g.restore();

  // the speed band: vertical, the red line as a stationary notch, the needle as the marker
  const bw = px1(18), bx = W - 8 - bw, by = bandTop() + px1(4), bh = F0 - by - 6;
  const k = Math.min(1, st.v / st.o.vmax / 1.15);
  drawBand(g, {
    x: bx, y: by, w: bw, h: bh, vertical: true, lo: 0, hi: hintOn ? 0.85 / 1.15 : LINE, target: LINE, value: k,
    state: k >= LINE ? 'bad' : flash && t < flash.until ? 'good' : '', surf, colors: c, bandColor: hintOn ? c.brass : c.mint,
  });
  g.fillStyle = c.scarf; g.fillRect(bx - px1(3), by + bh - LINE * bh - px1(1.5), bw + px1(6), px1(3));
}

export async function run(ctx) {
  const T = ctx.text || TEXT;
  const surf = ctx.surface({ w: W, h: H_RANGE[0], hRange: H_RANGE, label: T.title });
  const canvas = surf.el;
  const say = createSay({ look: 'doctor', text: T.instructions });
  const sayLine = say.line;
  ctx.body.append(el('div', { class: 'mg-stack ph-set' }, surf.stage, say.el));
  loadCast();
  let st = createDrops(DROPS);
  let held = false, last = 0, over = false, hintOn = false, rep = 0, now = 0, flash = null;
  canvas.probe = () => ({ v: st.v, vmax: st.o.vmax, pos: st.pos, rep: st.rep, held, over }); // a read-only probe for the playtest bots
  surf.draw = () => draw(surf, st, now, hintOn, flash);
  ctx.setStatus(T.status(0));
  let finish;
  const done = new Promise((r) => { finish = r; });
  ctx.signal.addEventListener('abort', () => finish({ won: false, score: 0 }), { once: true });
  const offPress = ctx.onPress(() => { held = true; });
  const offRelease = ctx.onRelease(() => { held = false; });
  const offHint = ctx.onHint(() => { hintOn = true; });
  async function settle() {
    over = true;
    if (st.status === 'won') {
      ctx.attempts.succeed();
      ctx.audio?.play?.('questDone');
      sayLine.textContent = pickLine(T.clean, rep - 1);
      ctx.setStatus(T.status(rep), 'good');
      await ctx.sleep(900);
      finish({ won: true, score: 100 });
      return;
    }
    ctx.attempts.fail();
    ctx.audio?.play?.('bump');
    sayLine.textContent = T.lost;
    ctx.setStatus(T.status(rep), 'bad');
    await ctx.sleep(1600);
    st = createDrops(DROPS);
    rep = 0; held = false; over = false; flash = null;
    ctx.setStatus(T.status(0));
    sayLine.textContent = T.instructions;
  }
  const offTick = ctx.onTick((n) => {
    const dt = last ? Math.min(60, n - last) : 16;
    last = n; now = n;
    if (!over) {
      dropsStep(st, dt, held);
      if (st.rep !== rep) {
        rep = st.rep; flash = { until: n + 450 };
        ctx.audio?.play?.('blip'); sayLine.textContent = pickLine(T.clean, rep - 1); ctx.setStatus(T.status(rep), 'good');
      }
      if (st.status !== 'running') settle().catch(() => {});
    }
    draw(surf, st, n, hintOn, flash);
  });
  try { return await done; } finally { offPress(); offRelease(); offHint(); offTick(); }
}
