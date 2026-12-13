// ═══════════════════════════════════════════════
// THE ATAY POUR (Chapter 4, Larache) — Old Friend's
// tea stall. Hold A to lift the pot, let go and it
// sinks back. The tea pours the whole time; the
// higher the pot, the more foam — but too high and it
// splashes your shoes. Fill the glass with a good head
// of foam and no puddle.
// Pure: createPour, stepPour, judgePour, playPour, solve().
// ═══════════════════════════════════════════════

import { el } from '../ui/dom.js';
import { pickLine } from './frame.js';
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
const PAL = {
  wall: '#3a2414', wall2: '#4a2e1a', tile: '#2a6a8a', tileL: '#4a9ac0', tray: '#c8a040', trayD: '#8a6a24',
  pot: '#d8d8e0', potD: '#9a9aa8', tea: '#b8641e', teaL: '#e0943e', foam: '#f4e8c8', glass: 'rgba(220,240,255,0.35)',
  mint: '#4aa84a', text: '#e8e0d2', low: '#7a8a9a', good: '#5ab85a', high: '#e04a3a', splash: '#e0943e',
};
const FONT = '8px "Press Start 2P", monospace';

function draw(g, p, v) {
  g.fillStyle = PAL.wall; g.fillRect(0, 0, W, H);
  // zellige band behind the stall
  for (let x = 0; x < W; x += 8) { g.fillStyle = (x / 8) % 2 ? PAL.tile : PAL.tileL; g.fillRect(x, 92, 8, 4); }
  g.fillStyle = PAL.wall2; g.fillRect(0, 96, W, 24);
  // the brass tray + the glass
  g.fillStyle = PAL.trayD; g.fillRect(44, 104, 72, 4);
  g.fillStyle = PAL.tray; g.fillRect(42, 101, 76, 4);
  const gx = 72, gy = 74, gw = 16, gh = 28;
  g.fillStyle = PAL.glass; g.fillRect(gx, gy, gw, gh);
  const level = Math.round(p.fill * (gh - 2));
  const foamH = Math.min(level, Math.round(Math.min(1.4, p.foam) * 6));
  g.fillStyle = PAL.tea; g.fillRect(gx + 1, gy + gh - level, gw - 2, level);
  g.fillStyle = PAL.teaL; g.fillRect(gx + 2, gy + gh - level, 2, level);
  if (foamH > 0) { g.fillStyle = PAL.foam; g.fillRect(gx + 1, gy + gh - level, gw - 2, foamH); }
  g.fillStyle = PAL.mint; g.fillRect(gx + 10, gy + gh - level - 3, 3, 3);
  g.fillStyle = '#ffffff'; g.fillRect(gx, gy, 1, gh);
  // the pot: from just above the glass (h 0) to the top of the panel (h 1)
  const py = Math.round(60 - p.h * 50);
  g.fillStyle = PAL.potD; g.fillRect(30, py + 2, 22, 14);
  g.fillStyle = PAL.pot; g.fillRect(31, py, 20, 13);
  g.fillRect(36, py - 4, 10, 4); g.fillRect(39, py - 6, 4, 2);
  g.fillStyle = PAL.potD; g.fillRect(28, py + 3, 3, 7);                // handle
  g.fillRect(51, py + 4, 8, 2); g.fillRect(58, py + 2, 3, 3);          // spout
  // the stream, spout to glass
  if (!p.done || p.result === 'ok') {
    g.fillStyle = PAL.teaL;
    const top = py + 4, bottom = gy + gh - level;
    const x0 = 60, x1 = gx + 7;
    for (let y = top; y < bottom; y++) {
      const k = (y - top) / Math.max(1, bottom - top);
      g.fillRect(Math.round(x0 + (x1 - x0) * Math.sqrt(k)), y, 1, 1);
    }
  }
  // splashes on the tray when too high
  if (band(p.h) === 'high' || p.result === 'splash') {
    g.fillStyle = PAL.splash;
    for (let i = 0; i < 6; i++) g.fillRect(60 + ((i * 13 + v.tick) % 40), 98 + (i % 3), 2, 1);
  }
  // meters: height band on the left, foam on the right
  g.fillStyle = 'rgba(0,0,0,0.6)'; g.fillRect(6, 10, 10, 84); g.fillRect(144, 10, 10, 84);
  const bandY = (h) => 92 - Math.round(h * 80);
  g.fillStyle = PAL.good; g.fillRect(8, bandY(SPLASH_FROM), 6, bandY(FOAM_FROM + 0.15) - bandY(SPLASH_FROM));
  g.fillStyle = PAL.high; g.fillRect(8, 12, 6, bandY(SPLASH_FROM) - 12);
  g.fillStyle = '#ffffff'; g.fillRect(5, bandY(p.h) - 1, 12, 2);
  const fh = Math.round(Math.min(1, p.foam / FOAM_NEED) * 80);
  g.fillStyle = PAL.foam; g.fillRect(146, 92 - fh, 6, fh);
  g.fillStyle = PAL.text; g.fillRect(144, 11, 10, 1);
  g.font = FONT; g.textBaseline = 'top'; g.fillStyle = PAL.text;
  g.textAlign = 'left'; g.fillText(v.potLabel, 20, 2);
  g.textAlign = 'right'; g.fillText(v.foamLabel, 140, 2);
}

/** Resolves { won, score } once a glass is poured with a good head (fails go round again). */
export async function run(ctx) {
  const T = ctx.text || TEAPOUR_TEXT;
  let said = 0; // feedback pools (data) are taken in turn
  const canvas = el('canvas', { class: 'mg-canvas tp-canvas', width: W * 2, height: H * 2, role: 'img', 'aria-label': T.title });
  const sayLine = el('span', { class: 'mg-say-line', text: T.ready });
  const say = el('p', { class: 'mg-say' }, el('span', { class: 'mg-say-who px', text: T.speaker }), sayLine);
  const meterSr = el('span', { class: 'hoop-meter-sr', 'aria-live': 'off' });
  ctx.body.append(el('div', { class: 'mg-stack' }, canvas, say, meterSr));
  const g = canvas.getContext('2d');
  g.scale(2, 2);
  g.imageSmoothingEnabled = false;
  ctx.setStatus(T.instructions);

  let p = createPour();
  let held = false, started = false, over = false, last = 0;
  const view = { tick: 0, potLabel: T.pot, foamLabel: T.foam };
  let finish;
  const done = new Promise((res) => { finish = res; });
  ctx.signal.addEventListener('abort', () => finish({ won: false, score: 0 }), { once: true });
  const offPress = ctx.onPress(() => { held = true; if (!started && !over) { started = true; sayLine.textContent = T.pouring; } });
  const offRelease = ctx.onRelease(() => { held = false; });
  const offHint = ctx.onHint(() => { sayLine.textContent = T.hint; });

  async function end() {
    over = true;
    const r = judgePour(p);
    if (r === 'ok') {
      ctx.attempts.succeed();
      ctx.audio?.play?.('questDone');
      sayLine.textContent = T.win;
      ctx.setStatus(T.win);
      await ctx.sleep(1800);
      finish({ won: true, score: Math.round(p.foam * 50) });
      return;
    }
    ctx.attempts.fail();
    ctx.audio?.play?.('bump');
    sayLine.textContent = pickLine(r === 'splash' ? T.splash : T.flat, said++);
    await ctx.sleep(2200);
    p = createPour();
    started = false; over = false; held = false;
    sayLine.textContent = T.again;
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
    draw(g, p, view);
  });

  try { return await done; }
  finally { offPress(); offRelease(); offHint(); offTick(); }
}
