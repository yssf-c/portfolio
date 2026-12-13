// ═══════════════════════════════════════════════
// THE DRIVEWAY HOOP — hold A, release at the top
// of the meter. Runs inside the minigame frame
// (see frame.js for the contract). The pure parts
// (meterAt, judgeShot, isMade) are Node-testable.
// ═══════════════════════════════════════════════

import { el } from '../ui/dom.js';
import { HOOP_TEXT } from '../../data/story/systems.js';
import { pickLine } from './frame.js';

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

// ── scene (a 160×120 pixel canvas, scaled up crisply by CSS) ──
const W = 160, H = 120;
const BALL0 = { x: 34, y: 92 };
const RIM = { x: 118, y: 50, w: 14 };
const C = {
  sky: '#1b2347', sky2: '#2c3766', house: '#3a3048', door: '#4d4060', ground: '#2a2a30',
  line: '#5a5a66', pole: '#8a8f9c', board: '#e8e4d8', boardLine: '#c0392b', rim: '#e8742a',
  net: '#e8e4d8', ball: '#e0702a', ballLine: '#5a2a10', meterBg: '#101425', gold: '#f2c14e',
  fill: '#6fd0e8', text: '#e8e4d8',
};

function endFor(result) {
  const cx = RIM.x + RIM.w / 2;
  switch (result) {
    case 'swish': return { x: cx, y: RIM.y, peak: 22, after: [{ x: cx, y: RIM.y + 16 }, { x: cx - 2, y: 104 }] };
    case 'rim-in': return { x: cx - 5, y: RIM.y - 1, peak: 22, after: [{ x: cx + 3, y: RIM.y - 6 }, { x: cx, y: RIM.y + 16 }, { x: cx - 2, y: 104 }] };
    case 'rim-out': return { x: RIM.x + 1, y: RIM.y - 1, peak: 22, after: [{ x: RIM.x - 6, y: RIM.y - 8 }, { x: RIM.x - 16, y: 104 }] };
    case 'short': return { x: RIM.x - 14, y: RIM.y + 18, peak: 14, after: [{ x: RIM.x - 18, y: 104 }] };
    default: return { x: 140, y: 30, peak: 30, after: [{ x: 122, y: 40 }, { x: 108, y: 104 }] }; // long
  }
}

/** Points along the shot: quadratic arc to the rim, then straight hops. */
function shotPath(result, steps = 24) {
  const e = endFor(result);
  const pts = [];
  const mx = (BALL0.x + e.x) / 2;
  const my = Math.min(BALL0.y, e.y) - 40 - e.peak;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps, u = 1 - t;
    pts.push({ x: u * u * BALL0.x + 2 * u * t * mx + t * t * e.x, y: u * u * BALL0.y + 2 * u * t * my + t * t * e.y });
  }
  let prev = { x: e.x, y: e.y };
  for (const p of e.after) {
    for (let i = 1; i <= 6; i++) pts.push({ x: prev.x + (p.x - prev.x) * i / 6, y: prev.y + (p.y - prev.y) * i / 6 });
    prev = p;
  }
  return pts;
}

function draw(g, s) {
  g.fillStyle = C.sky; g.fillRect(0, 0, W, H);
  g.fillStyle = C.sky2; g.fillRect(0, 56, W, 30);
  // house + garage door
  g.fillStyle = C.house; g.fillRect(4, 48, 70, 50);
  g.fillStyle = C.door; g.fillRect(14, 62, 46, 36);
  g.fillStyle = C.house; for (let y = 68; y < 98; y += 6) g.fillRect(14, y, 46, 1);
  // driveway
  g.fillStyle = C.ground; g.fillRect(0, 98, W, H - 98);
  g.fillStyle = C.line; g.fillRect(0, 98, W, 1);
  // pole, backboard, rim, net
  g.fillStyle = C.pole; g.fillRect(144, 34, 3, 64); g.fillRect(134, 40, 10, 2);
  g.fillStyle = C.board; g.fillRect(132, 24, 4, 32);
  g.fillStyle = C.boardLine; g.fillRect(131, 40, 1, 10);
  g.fillStyle = C.net;
  const sway = s.netSway ? 1 : 0;
  for (let i = 0; i < 4; i++) g.fillRect(RIM.x + 1 + i * 4 + sway, RIM.y + 2, 1, 9 - i % 2);
  g.fillRect(RIM.x + 3 + sway, RIM.y + 11, RIM.w - 5, 1);
  g.fillStyle = C.rim; g.fillRect(RIM.x, RIM.y, RIM.w, 2);
  // meter (left edge)
  const mx = 4, my = 8, mh = 36;
  g.fillStyle = C.meterBg; g.fillRect(mx, my, 8, mh + 2);
  const bandLo = SWEET_CENTER - s.sweet, bandHi = SWEET_CENTER + s.sweet;
  g.fillStyle = s.hinted ? '#fff3b0' : C.gold;
  g.fillRect(mx, my + 1 + Math.round((1 - bandHi) * mh), 8, Math.max(2, Math.round((bandHi - bandLo) * mh)));
  const fh = Math.round(s.meter * mh);
  g.fillStyle = C.fill; g.fillRect(mx + 2, my + 1 + mh - fh, 4, fh);
  // ball
  const b = s.ball;
  g.fillStyle = C.ball; g.fillRect(Math.round(b.x) - 3, Math.round(b.y) - 3, 6, 6);
  g.fillStyle = C.ballLine; g.fillRect(Math.round(b.x) - 3, Math.round(b.y), 6, 1); g.fillRect(Math.round(b.x), Math.round(b.y) - 3, 1, 6);
  // made counter
  g.fillStyle = C.text;
  for (let i = 0; i < s.need; i++) {
    g.fillStyle = i < s.made ? C.gold : C.line;
    g.fillRect(W - 10 - i * 7, 6, 5, 5);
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

  const canvas = el('canvas', { class: 'mg-canvas hoop-canvas', width: W, height: H, role: 'img', 'aria-label': T.title });
  const meterLabel = el('div', { class: 'hoop-meter-sr', role: 'meter', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': '0', 'aria-label': 'Shot power' });
  ctx.body.append(canvas, meterLabel);
  const g = canvas.getContext('2d');
  const s = { ball: { ...BALL0 }, meter: 0, sweet: SWEET_WIDTH, hinted: false, need, made: 0, netSway: false };

  let phase = 'ready'; // ready | charging | flying | done
  let t0 = 0, shots = 0;
  let finish;
  const done = new Promise((res) => { finish = res; });
  ctx.setStatus(T.ready);

  const frame = (now) => {
    if (phase === 'charging') {
      s.meter = meterAt(now - t0, { period });
      meterLabel.setAttribute('aria-valuenow', String(Math.round(s.meter * 100)));
    }
    draw(g, s);
  };
  draw(g, s);
  // Driven by the engine's single rAF loop (frame.tick → ctx.onTick)
  const offTick = ctx.onTick ? ctx.onTick(frame) : () => {};

  ctx.onHint(() => { s.hinted = true; s.sweet = SWEET_WIDTH * 1.5; }); // the hint also widens the band a touch

  const offPress = ctx.onPress(() => {
    if (phase !== 'ready') return;
    phase = 'charging';
    t0 = performance.now();
    ctx.setStatus(T.charging);
    ctx.audio?.play?.('select');
  });
  const offRelease = ctx.onRelease(() => {
    if (phase !== 'charging') return;
    phase = 'flying';
    const value = meterAt(performance.now() - t0, { period });
    const r = judgeShot(value, { sweet: s.sweet });
    shoot(cantMiss && !isMade(r) ? 'rim-in' : r).catch(() => {});
  });

  async function shoot(result) {
    shots++;
    const path = shotPath(result, ctx.reducedMotion ? 4 : 24);
    const stepMs = ctx.reducedMotion ? 60 : 28;
    for (const p of path) { s.ball = p; await ctx.sleep(stepMs); }
    const made = isMade(result);
    if (made) {
      s.made++;
      s.netSway = true;
      ctx.audio?.play?.('confirm');
    } else {
      ctx.attempts.fail();
      ctx.audio?.play?.('back');
    }
    ctx.setStatus(opts.quiet ? '' : pickLine(T.results[result], shots - 1));
    await ctx.sleep(ctx.reducedMotion ? 500 : 900);
    s.netSway = false;
    s.meter = 0;
    s.ball = { ...BALL0 };
    if (s.made >= need) {
      ctx.attempts.succeed();
      if (!opts.quiet) ctx.setStatus(T.win);
      phase = 'done';
      if (!opts.quiet) await ctx.sleep(900);
      finish({ won: true, score: Math.max(0, 100 - (shots - s.made) * 10) });
      return;
    }
    if (shots >= maxShots) {
      ctx.setStatus(T.outOfShots);
      phase = 'done';
      await ctx.sleep(900);
      finish({ won: false, score: s.made * 10 });
      return;
    }
    if (maxShots - shots === 1) ctx.setStatus(T.lastTry);
    else ctx.setStatus(T.ready);
    phase = 'ready';
  }

  try {
    return await done;
  } finally {
    offPress(); offRelease(); offTick();
  }
}
