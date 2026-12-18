// ═══════════════════════════════════════════════
// HEEL RAISES — physio, Week 6 (Chapter 6). Seated,
// press A on every beat: ten clean reps; three misses
// and the set starts again (the frame's hint after 2,
// skip after 3). Rules: js/game/physio.js (RAISES).
// ═══════════════════════════════════════════════

import { el } from '../ui/dom.js';
import { pickLine } from './frame.js';
import { PHYSIO_TEXT } from '../../data/story/ch6.js';
import { createRaises, raisesPress, raisesTick, beatTime, solveRaises, RAISES } from '../game/physio.js';
import { W, H, drawRoom, text, px } from './physioview.js';

export const meta = { id: 'heelraise', title: PHYSIO_TEXT.raises.title };
export const TEXT = PHYSIO_TEXT.raises;
export const solve = () => ({ won: solveRaises().status === 'won' });

function draw(g, st, t, lift, hintOn) {
  drawRoom(g, t);
  // the beat lane: a dot slides in from the right and lands on the line
  const lineX = 100, y = 64;
  px(g, '#1b2742', 78, y - 8, 76, 17);
  px(g, '#fafbfd', 79, y - 7, 74, 15);
  px(g, hintOn ? '#f2c23e' : '#2aa89a', lineX - 1, y - 7, 3, 15);
  for (let k = st.beat; k < st.beat + 3; k++) {
    const dt = beatTime(st, k) - t;
    const x = lineX + dt * 0.045;
    if (x > 152 || x < 80) continue;
    px(g, '#2f62b8', x - 2, y - 2, 5, 5);
  }
  // the heel: seated side view, the heel lifts on a clean rep
  const fy = 104 - Math.round(lift * 6);
  px(g, '#2c3450', 24, 70, 8, 24);           // shin
  px(g, '#d9a070', 24, 92, 8, 4);            // ankle
  px(g, '#c8483c', 20, fy - 4, 22, 6);       // shoe
  px(g, '#5c7a9e', 24, 72, 8, 18);           // the boot's wedge, still on (seated)
  px(g, '#8aa8cc', 25, 74, 2, 14);
  text(g, `${st.reps}/${st.o.reps}`, 44, 96);
}

export async function run(ctx) {
  const T = ctx.text || TEXT;
  const canvas = el('canvas', { class: 'mg-canvas', width: W * 2, height: H * 2, role: 'img', 'aria-label': T.title });
  const sayLine = el('span', { class: 'mg-say-line', text: T.instructions });
  ctx.body.append(el('div', { class: 'mg-stack' }, canvas, el('p', { class: 'mg-say' }, sayLine)));
  const g = canvas.getContext('2d');
  g.scale(2, 2);
  g.imageSmoothingEnabled = false;
  let st = createRaises(RAISES);
  let t0 = 0, now = 0, lift = 0, hintOn = false, over = false;
  // a read-only probe for the playtest bots (nothing on screen)
  canvas.probe = () => ({ untilBeat: t0 ? beatTime(st, st.beat) - (now - t0) : null, reps: st.reps, misses: st.misses, over });
  ctx.setStatus(T.status(0, 0));
  let finish;
  const done = new Promise((r) => { finish = r; });
  ctx.signal.addEventListener('abort', () => finish({ won: false, score: 0 }), { once: true });
  const offHint = ctx.onHint(() => { hintOn = true; });
  async function settle() {
    if (st.status === 'won') {
      over = true;
      ctx.attempts.succeed();
      ctx.audio?.play?.('questDone');
      await ctx.sleep(900);
      finish({ won: true, score: 100 - st.misses * 20 });
    } else if (st.status === 'lost') {
      over = true;
      ctx.attempts.fail();
      ctx.audio?.play?.('bump');
      sayLine.textContent = T.lost;
      await ctx.sleep(1600);
      st = createRaises(RAISES);
      t0 = 0; over = false;
      ctx.setStatus(T.status(0, 0));
    }
  }
  const offPress = ctx.onPress(() => {
    if (over || !t0) return;
    const r = raisesPress(st, now - t0);
    if (r === 'clean') { lift = 1; ctx.audio?.play?.('blip'); } else ctx.audio?.play?.('bump');
    sayLine.textContent = pickLine(T[r], r === 'clean' ? st.reps - 1 : st.misses - 1) || '';
    ctx.setStatus(T.status(st.reps, st.misses));
    settle().catch(() => {});
  });
  const offTick = ctx.onTick((n) => {
    now = n;
    if (!t0 && !over) t0 = n;
    if (!over && t0 && raisesTick(st, n - t0)) {
      sayLine.textContent = T.missed;
      ctx.setStatus(T.status(st.reps, st.misses));
      settle().catch(() => {});
    }
    lift = Math.max(0, lift - 0.06);
    draw(g, st, t0 ? n - t0 : 0, lift, hintOn);
  });
  try { return await done; } finally { offPress(); offHint(); offTick(); }
}
