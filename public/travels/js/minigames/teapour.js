// ═══════════════════════════════════════════════
// THE ATAY POUR (Chapter 4, Larache) — Old Friend's
// tea stall. Hold A to lift the pot, let go and it
// sinks back. The tea pours the whole time; the
// higher the pot, the more foam — but too high and it
// splashes your shoes. Fill the glass with a good head
// of foam and no puddle.
// Pure: createPour, stepPour, judgePour, playPour, solve().
// ═══════════════════════════════════════════════

import { createSay, uiColors, canvasFont, pickLine } from './frame.js';
import { oval, timingBand } from './boardkit-b.js';
import { el } from '../ui/dom.js';
import { TEAPOUR_TEXT } from '../../data/story/ch4.js';

export const meta = { id: 'teapour', title: TEAPOUR_TEXT.title, hold: true };
export const TEXT = TEAPOUR_TEXT;

export const RISE = 0.9;        // pot height per second while A is held (0..1)
export const FALL = 0.6;        // per second when let go
export const FILL_MS = 6500;    // a glass takes this long to fill
export const FOAM_FROM = 0.3;   // below this the pour is too low to foam
export const SPLASH_FROM = 0.85; // above this it splashes
export const FOAM_RATE = 0.36;  // foam per second at the top of the good band
export const SPLASH_RATE = 3.2; // splash per second per unit above SPLASH_FROM
export const FOAM_NEED = 1;     // a proper head
export const SPLASH_MAX = 0.5;  // a puddle on your shoes

/** The pour's foam per second at height h, and splash per second. */
export function rates(h) {
  const foam = h < FOAM_FROM ? 0 : (Math.min(h, SPLASH_FROM) - FOAM_FROM) / (SPLASH_FROM - FOAM_FROM) * FOAM_RATE;
  const splash = h > SPLASH_FROM ? (h - SPLASH_FROM) * SPLASH_RATE : 0;
  return { foam, splash };
}

/** 'low' | 'good' | 'high' — the band the pot is in (the HUD colour). */
export const band = (h) => (h > SPLASH_FROM ? 'high' : h >= FOAM_FROM + 0.15 ? 'good' : 'low');

export function createPour() {
  return { t: 0, h: 0, fill: 0, foam: 0, splash: 0, done: false, result: null };
}

/** Advance dtMs with A held or not. */
export function stepPour(p, dtMs, held) {
  if (p.done) return p;
  const dt = Math.max(0, Math.min(100, Number(dtMs) || 0)) / 1000;
  p.t += dt * 1000;
  p.h = Math.max(0, Math.min(1, p.h + (held ? RISE : -FALL) * dt));
  const r = rates(p.h);
  p.foam += r.foam * dt;
  p.splash += r.splash * dt;
  p.fill = Math.min(1, p.t / FILL_MS);
  if (p.splash >= SPLASH_MAX) { p.done = true; p.result = 'splash'; }
  else if (p.fill >= 1) { p.done = true; p.result = p.foam >= FOAM_NEED ? 'ok' : 'flat'; }
  return p;
}

export const judgePour = (p) => p.result;

/** Hold while the pot is below `aim`, let go above it (a steady hand). */
export const steadyPolicy = (aim = 0.7) => (p) => p.h < aim;
export const neverHold = () => false;
export const alwaysHold = () => true;

export function playPour(policy = steadyPolicy(), { dtMs = 16 } = {}) {
  const p = createPour();
  while (!p.done) stepPour(p, dtMs, policy(p));
  return p;
}

export function solve() {
  const p = playPour(steadyPolicy());
  return { won: p.result === 'ok', score: Math.round(p.foam * 50), foam: p.foam, splash: p.splash };
}

// ── drawing: 160×120 — the tray, the glass, the pot above it ──
const W = 160, H = 120;
function draw(surf, p, v) {
  const g = surf.begin(), c = uiColors();
  const extra = surf.h - H;
  g.fillStyle = '#EBC793'; g.fillRect(0, 0, W, surf.h);
  g.translate(0, extra * 0.65);
  g.fillStyle = '#C67550'; g.fill(new Path2D('M25 95 V50 Q25 17 80 0 Q135 17 135 50 V95Z'));
  g.fillStyle = '#F6DDAE'; g.fill(new Path2D('M29 95 V50 Q29 19 80 5 Q131 19 131 50 V95Z'));
  g.fillStyle = '#974C38'; g.fillRect(0, 92, W, 28 + extra);
  for (let x = 0; x <= W; x += 10) {
    g.save(); g.translate(x, 85);
    g.fillStyle = '#22676C'; g.fillRect(-5, -7, 10, 14);
    g.fillStyle = '#F5E8BD'; g.fillRect(-3, -3, 6, 6);
    g.rotate(Math.PI / 4); g.fillRect(-3, -3, 6, 6);
    g.fillStyle = '#276277'; g.fillRect(-1.7, -1.7, 3.4, 3.4); g.restore();
  }
  for (const [y, r, color] of [[104, 42, '#743D2B'], [102, 42, '#C68B38'], [102, 38, '#EEC46F']]) {
    g.fillStyle = color; oval(g, 80, y, r, 8); g.fill();
  }
  // Loose sprigs of mint on the tray.
  for (const [x, y, angle] of [[102, 101, 0.25], [108, 99, -0.55], [105, 104, -0.1]]) {
    g.fillStyle = '#447744'; oval(g, x, y, 5, 2, angle); g.fill();
    g.fillStyle = '#93B85D'; oval(g, x, y, 4, 0.4, angle); g.fill();
  }
  const glass = new Path2D('M69 72 H91 L88 103 H72Z');
  g.fillStyle = '#F9ECD0'; g.fill(glass);
  const level = 102 - p.fill * 28;
  g.save(); g.clip(glass);
  g.fillStyle = '#AB501A'; g.fillRect(69, level, 22, 30);
  g.fillStyle = '#F5D89B'; g.fillRect(69, level, 22, Math.min(p.fill * 28, p.foam * 7));
  g.fillStyle = '#427846'; oval(g, 85, level - 1, 4, 1.7, -0.6); g.fill();
  g.restore(); g.strokeStyle = '#755031'; g.lineWidth = 1; g.stroke(glass);
  g.fillStyle = '#B57A2C'; g.fillRect(70, 75, 20, 1.4);
  const y = 55 - p.h * (39 + extra * 0.48);
  if (!p.done || p.result === 'ok') {
    g.beginPath(); g.moveTo(65, y); g.quadraticCurveTo(79, y, 80, level);
    g.strokeStyle = '#AC561D'; g.lineWidth = 1.6; g.stroke();
  }
  g.save(); g.translate(46, y);
  g.strokeStyle = '#425365'; g.lineWidth = 3;
  g.stroke(new Path2D('M-10 1 C-27 -12 -23 12 -11 10'));
  g.fillStyle = '#597486';
  g.fill(new Path2D('M5 5 C14 8 12 -6 22 0 C14 1 18 12 5 12Z'));
  g.fillStyle = '#415769'; oval(g, 0, 14, 9, 2); g.fill();
  g.fillStyle = '#89A6AA'; g.fill(new Path2D('M-9 -2 C-9 2 -17 3 -13 10 Q0 21 13 10 C17 3 9 2 9 -2Z'));
  g.fillStyle = '#405B68'; g.fillRect(-13, 6, 26, 4);
  g.fillStyle = '#E8B459';
  for (let i = -10; i <= 10; i += 5) { oval(g, i, 8, 1.3, 1.3); g.fill(); }
  g.fill(new Path2D('M-11 -2 Q0 -13 11 -2Z')); oval(g, 0, -9, 2, 2); g.fill();
  g.restore();
  if (band(p.h) === 'high' || p.result === 'splash') {
    g.fillStyle = '#A8531E';
    for (let i = 0; i < 6; i++) { oval(g, 60 + (i * 13 + v.tick) % 40, 99 + i % 5, 1.7, 1); g.fill(); }
  }
  g.translate(0, -extra * 0.65);
  const width = Math.max(7, surf.px(14));
  const meter = { surf, c, vertical: true, y: 17, w: width, h: 79 + extra * 0.65 };
  timingBand(g, { ...meter, x: 12 - width / 2, lo: FOAM_FROM + 0.15, hi: SPLASH_FROM, danger: [SPLASH_FROM, 1], value: p.h, target: 0.65 });
  timingBand(g, { ...meter, x: 148 - width / 2, lo: 0, hi: Math.min(1, p.foam / FOAM_NEED), value: p.foam / FOAM_NEED, target: 1 });
  g.fillStyle = c.ink; g.font = canvasFont(850, Math.max(5, surf.px(13))); g.textBaseline = 'middle';
  g.textAlign = 'left'; g.fillText(v.potLabel, 4, 7);
  g.textAlign = 'right'; g.fillText(v.foamLabel, 156, 7);
}

export async function run(ctx) {
  const T = ctx.text || TEAPOUR_TEXT;
  let said = 0; // feedback pools (data) are taken in turn
  const surf = ctx.surface({ w: W, h: H, hRange: [120, 168], className: 'tp-canvas', label: T.title });
  const say = createSay({ who: T.speaker, look: 'friend', text: T.ready });
  const meterSr = el('span', { class: 'hoop-meter-sr', 'aria-live': 'off' });
  ctx.body.append(el('div', { class: 'mg-stack tp' }, surf.stage, say.el, meterSr));
  ctx.setStatus('');

  let p = createPour();
  let held = false, started = false, over = false, last = 0;
  const view = { tick: 0, potLabel: T.pot, foamLabel: T.foam };
  let finish;
  const done = new Promise((res) => { finish = res; });
  ctx.signal.addEventListener('abort', () => finish({ won: false, score: 0 }), { once: true });
  const offPress = ctx.onPress(() => { held = true; if (!started && !over) { started = true; say.line.textContent = T.pouring; } });
  const offRelease = ctx.onRelease(() => { held = false; });

  async function end() {
    over = true;
    const r = judgePour(p);
    if (r === 'ok') {
      ctx.attempts.succeed();
      ctx.audio?.play?.('questDone');
      say.line.textContent = T.win;
      ctx.setStatus(`${T.foam} 100%`, 'good');
      await ctx.sleep(1800);
      finish({ won: true, score: Math.round(p.foam * 50) });
      return;
    }
    ctx.attempts.fail();
    ctx.audio?.play?.('bump');
    say.line.textContent = pickLine(r === 'splash' ? T.splash : T.flat, said++);
    await ctx.sleep(2200);
    p = createPour();
    started = false; over = false; held = false;
    say.line.textContent = T.again;
  }

  const offTick = ctx.onTick((now) => {
    const dt = last ? Math.min(100, now - last) : 16;
    last = now;
    view.tick = ctx.reducedMotion ? 0 : (view.tick + 1) % 400;
    if (started && !over) {
      stepPour(p, dt, held);
      if (p.done) end().catch(() => {});
    }
    meterSr.textContent = `${Math.round(p.h * 100)} ${Math.round(Math.min(1, p.foam) * 100)}`;
    draw(surf, p, view);
  });

  try { return await done; }
  finally { offPress(); offRelease(); offTick(); }
}
