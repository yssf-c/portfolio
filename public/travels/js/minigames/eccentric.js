// ═══════════════════════════════════════════════
// ECCENTRIC DROPS — physio, Week 10 (Chapter 6). Hold
// A to lower the heel off the step; held, it speeds up,
// let go and it brakes. Past the red line is a rushed
// rep and the set starts again. Three slow reps wins.
// Rules: js/game/physio.js (DROPS).
// ═══════════════════════════════════════════════

import { el } from '../ui/dom.js';
import { pickLine } from './frame.js';
import { PHYSIO_TEXT } from '../../data/story/ch6.js';
import { createDrops, dropsStep, solveDrops, DROPS } from '../game/physio.js';
import { W, H, drawRoom, text, meter, px } from './physioview.js';

export const meta = { id: 'eccentric', title: PHYSIO_TEXT.drops.title, hold: true };
export const TEXT = PHYSIO_TEXT.drops;
export const solve = () => ({ won: solveDrops().status === 'won' });

function draw(g, st, t, hintOn) {
  drawRoom(g, t);
  // the step and the foot: the heel drops below the step's edge as pos grows
  px(g, '#9aa4b4', 86, 92, 40, 12);
  px(g, '#7c8494', 86, 92, 40, 2);
  const a = st.pos * 0.5; // radians of drop
  const toeX = 96, toeY = 90;
  for (let i = 0; i < 20; i++) px(g, '#c8483c', toeX + i * Math.cos(a), toeY + i * Math.sin(a), 2, 3);
  const hx = toeX + 18 * Math.cos(a), hy = toeY + 18 * Math.sin(a);
  px(g, '#2c3450', hx - 1, hy - 26, 4, 24);
  meter(g, 132, 46, 6, 50, 0, {});
  const v = st.v / st.o.vmax; // 1 = the line
  const k = Math.min(1, v / 1.15);
  px(g, k > 0.85 ? '#c8483c' : '#2aa89a', 132, 46 + 50 - k * 50, 6, k * 50);
  px(g, '#c8483c', 129, 46 + 50 - (1 / 1.15) * 50, 12, 1);
  if (hintOn) px(g, '#f2c23e', 129, 46 + 50 - (0.85 / 1.15) * 50, 12, 1);
  text(g, `${st.rep}/${st.o.reps}`, 92, 108);
}

export async function run(ctx) {
  const T = ctx.text || TEXT;
  const canvas = el('canvas', { class: 'mg-canvas', width: W * 2, height: H * 2, role: 'img', 'aria-label': T.title });
  const sayLine = el('span', { class: 'mg-say-line', text: T.instructions });
  ctx.body.append(el('div', { class: 'mg-stack' }, canvas, el('p', { class: 'mg-say' }, sayLine)));
  const g = canvas.getContext('2d');
  g.scale(2, 2);
  g.imageSmoothingEnabled = false;
  let st = createDrops(DROPS);
  let held = false, last = 0, over = false, hintOn = false, rep = 0;
  canvas.probe = () => ({ v: st.v, vmax: st.o.vmax, pos: st.pos, rep: st.rep, held, over }); // a read-only probe for the playtest bots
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
      await ctx.sleep(900);
      finish({ won: true, score: 100 });
      return;
    }
    ctx.attempts.fail();
    ctx.audio?.play?.('bump');
    sayLine.textContent = T.lost;
    await ctx.sleep(1600);
    st = createDrops(DROPS);
    rep = 0; held = false; over = false;
    ctx.setStatus(T.status(0));
    sayLine.textContent = T.instructions;
  }
  const offTick = ctx.onTick((now) => {
    const dt = last ? Math.min(60, now - last) : 16;
    last = now;
    if (!over) {
      dropsStep(st, dt, held);
      if (st.rep !== rep) { rep = st.rep; ctx.audio?.play?.('blip'); sayLine.textContent = pickLine(T.clean, rep - 1); ctx.setStatus(T.status(rep)); }
      if (st.status !== 'running') settle().catch(() => {});
    }
    draw(g, st, now, hintOn);
  });
  try { return await done; } finally { offPress(); offRelease(); offHint(); offTick(); }
}
