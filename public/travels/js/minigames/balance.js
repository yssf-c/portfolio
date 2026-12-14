// ═══════════════════════════════════════════════
// BALANCE BOARD — physio, Week 8 (Chapter 6). One leg
// on a wobble board; lean left / right (arrows, the
// on-screen pad, or press either half of the picture)
// to keep the tilt in the green band for twelve
// seconds. Rules: js/game/physio.js (BALANCE).
// ═══════════════════════════════════════════════

import { el } from '../ui/dom.js';
import { PHYSIO_TEXT } from '../../data/story/ch6.js';
import { createBalance, balanceStep, solveBalance, BALANCE } from '../game/physio.js';
import { W, H, drawRoom, text, meter, px } from './physioview.js';

export const meta = { id: 'balance', title: PHYSIO_TEXT.balance.title, dpad: true, dpadDirs: ['left', 'right'] };
export const TEXT = PHYSIO_TEXT.balance;
export const solve = () => ({ won: solveBalance().status === 'won' });

function draw(g, st, t, hintOn) {
  drawRoom(g, t);
  const k = st.x / st.o.band; // -1..1 at the edge of the band
  const cx = 104, cy = 96;
  // the board on its half-dome, tilted
  px(g, '#5a3a24', cx - 6, cy, 12, 6);
  const tilt = k * 9;
  for (let i = -24; i <= 24; i++) px(g, '#b8945a', cx + i, cy - 2 + Math.round((i / 24) * tilt), 1, 3);
  // Youssef on one leg (the boot foot up)
  const lean = Math.round(k * 5);
  px(g, '#2c3450', cx - 1 + lean, cy - 22, 3, 18);
  px(g, '#5c7a9e', cx + 5 + lean, cy - 14, 6, 4);
  px(g, '#f4f0e8', cx - 4 + lean, cy - 34, 9, 12);
  px(g, '#d9a070', cx - 2 + lean, cy - 41, 6, 6);
  px(g, '#2f62b8', cx - 3 + lean, cy - 43, 8, 2);
  meter(g, 82, 52, 70, 6, (k + 1) / 2, { band: hintOn ? [0.35, 0.65] : [0.1, 0.9], color: 'rgba(47,98,184,0)' });
  px(g, '#2f62b8', 82 + ((k + 1) / 2) * 70 - 1, 50, 3, 10);
  text(g, `${Math.max(0, Math.ceil((st.o.durMs - st.t) / 1000))}`, 144, 64);
}

export async function run(ctx) {
  const T = ctx.text || TEXT;
  const canvas = el('canvas', { class: 'mg-canvas', width: W * 2, height: H * 2, role: 'img', 'aria-label': T.title });
  const sayLine = el('span', { class: 'mg-say-line', text: T.instructions });
  ctx.body.append(el('div', { class: 'mg-stack' }, canvas, el('p', { class: 'mg-say' }, sayLine)));
  const g = canvas.getContext('2d');
  g.scale(2, 2);
  g.imageSmoothingEnabled = false;
  let st = createBalance(BALANCE);
  canvas.probe = () => ({ x: st.x, v: st.v, t: st.t, status: st.status }); // a read-only probe for the playtest bots
  const held = new Set();
  let pointer = 0, last = 0, over = false, hintOn = false, wait = 900;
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
      await ctx.sleep(900);
      finish({ won: true, score: 100 });
      return;
    }
    ctx.attempts.fail();
    ctx.audio?.play?.('bump');
    sayLine.textContent = T.lost;
    await ctx.sleep(1600);
    st = createBalance(BALANCE);
    over = false; wait = 900;
    sayLine.textContent = T.instructions;
  }
  const offTick = ctx.onTick((now) => {
    const dt = last ? Math.min(60, now - last) : 16;
    last = now;
    if (!over) {
      if (wait > 0) wait -= dt;
      else {
        const lean = pointer || (held.has('left') ? -1 : 0) + (held.has('right') ? 1 : 0);
        balanceStep(st, dt, lean);
        ctx.setStatus(T.status(Math.max(0, Math.ceil((st.o.durMs - st.t) / 1000))));
        if (st.status !== 'running') settle().catch(() => {});
      }
    }
    draw(g, st, now, hintOn);
  });
  try { return await done; } finally {
    offDir(); offUp(); offHint(); offTick();
    canvas.removeEventListener('pointerdown', down);
    window.removeEventListener('pointerup', up);
  }
}
