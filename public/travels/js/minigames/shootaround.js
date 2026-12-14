// ═══════════════════════════════════════════════
// FIRST TO ELEVEN (Chapter 5, the empty Arena) — one
// game with Tower Ace. Hold the A button (or hold the
// court) to rise; let go at the top of the arc. The
// ball leaves on release: right at the top of the
// jump it drops, a little early or late it rims out,
// well off it falls short or long, and holding all the
// way down is a travel. Each spot on the floor has its
// own window (the elbow is kind, the corner is not).
// Ace shoots after every shot of yours and keeps it
// close, so the game always comes to ten all, and the
// scene takes it from there (game point is not played
// here). A miss counts toward the shared hint / skip
// rule; after a couple of misses in a row the window
// widens a little (Ace's passes get kinder).
// Pure: heightAt, judgeRelease, isMade, createGame,
// playerShot, aceShot, whoShoots, isTenAll, solve().
// ═══════════════════════════════════════════════

import { el } from '../ui/dom.js';
import { uiColors, createSay } from './frame.js';
import { lg, cyl, rimFill, rr, contact, mix, rng, basketball, timingBand, loadArt, whenFonts } from './boardkit-b.js';
import { SHOOT_TEXT } from '../../data/story/ch5.js';

export const meta = { id: 'shootaround', title: SHOOT_TEXT.title, hold: true };
export const TEXT = SHOOT_TEXT;

export const JUMP_MS = 1000;           // press to landing
export const APEX_MS = JUMP_MS / 2;    // the top of the arc
export const TARGET = 11;
// the release windows (± ms around the apex that still drop), per spot
export const SPOTS = [
  { id: 'elbow', window: 100, x: 70 },
  { id: 'wing', window: 88, x: 52 },
  { id: 'top', window: 82, x: 40 },
  { id: 'corner', window: 70, x: 30 },
  { id: 'baseline', window: 76, x: 92 },
];
export const ASSIST_MS = 22;           // wider per miss in a row (up to three)

/** How high Youssef is (0…1) `ms` after leaving the floor. */
export function heightAt(ms) {
  const t = Math.max(0, Math.min(JUMP_MS, Number(ms) || 0));
  return Math.sin(Math.PI * t / JUMP_MS);
}

/** Judge a release `heldMs` after the press: 'swish' | 'make' | 'rim' | 'early' | 'late' | 'travel'. */
export function judgeRelease(heldMs, window = 90) {
  const ms = Math.max(0, Number(heldMs) || 0);
  if (ms >= JUMP_MS) return 'travel';
  const d = ms - APEX_MS;
  const w = Math.max(10, window);
  if (Math.abs(d) <= w * 0.45) return 'swish';
  if (Math.abs(d) <= w) return 'make';
  if (Math.abs(d) <= w * 1.6) return 'rim';
  return d < 0 ? 'early' : 'late';
}
export const isMade = (r) => r === 'swish' || r === 'make';

export function createGame({ from = null, target = TARGET } = {}) {
  const me = Math.max(0, Math.min(target - 1, Math.floor(Number(from?.me) || 0)));
  const ace = Math.max(0, Math.min(target - 1, Math.floor(Number(from?.ace) || 0)));
  return { target, me, ace, round: me + ace, streakMiss: 0, shots: 0, spotIdx: (me + ace) % SPOTS.length };
}

export const spotOf = (g) => SPOTS[g.spotIdx % SPOTS.length];
export const windowOf = (g) => spotOf(g).window + Math.min(3, g.streakMiss) * ASSIST_MS;
export const isTenAll = (g) => g.me === g.target - 1 && g.ace === g.target - 1;

/** Whose ball: 'me' until Youssef reaches ten; then Ace shoots until ten all; null at ten all. */
export function whoShoots(g) {
  if (isTenAll(g)) return null;
  if (g.me >= g.target - 1) return 'ace';
  return 'me';
}

/** Youssef's shot, released `heldMs` after the press. Scores never pass ten (game point is the scene's). */
export function playerShot(g, heldMs) {
  const result = judgeRelease(heldMs, windowOf(g));
  const made = isMade(result) && g.me < g.target - 1;
  if (made) { g.me++; g.streakMiss = 0; } else g.streakMiss++;
  g.shots++;
  g.round++;
  g.spotIdx = (g.spotIdx + 1) % SPOTS.length;
  return { result, made, me: g.me, ace: g.ace };
}

/**
 * Ace answers: he makes it when he's behind, trades baskets when it's level
 * (every other one drops), misses when he's ahead, and never takes the
 * tenth point before Youssef has his.
 */
export function aceShot(g) {
  let made;
  if (g.ace >= g.target - 1) made = false;
  else if (g.ace < g.me) made = true;
  else if (g.ace === g.me) made = g.round % 2 === 0;
  else made = false;
  if (made) g.ace++;
  return { made, me: g.me, ace: g.ace };
}

/** Play a whole game with a policy (heldMs for each shot). → the game at ten all, or null if it stalls. */
export function playGame(policy = () => APEX_MS, { from = null, maxShots = 200 } = {}) {
  const g = createGame({ from });
  for (let k = 0; k < maxShots && !isTenAll(g); k++) {
    const who = whoShoots(g);
    if (who === 'me') { playerShot(g, policy(g)); if (!isTenAll(g)) aceShot(g); } else if (who === 'ace') aceShot(g);
  }
  return isTenAll(g) ? g : null;
}

export function solve(opts = {}) {
  const g = playGame(() => APEX_MS, { from: opts.from });
  return { won: !!g, score: g ? g.me * 10 : 0, me: g?.me, ace: g?.ace };
}

// ── drawing: the empty Arena from the sideline (§7 board, §5 New York) ──
// Game space is the old 160×120 plan doubled (320×240, floor at y 196);
// a taller board shows more of the dark upper bowl. The rim, the crooked
// net and its hem are C's HOOP_RIM / HOOP_NET, the same net as the driveway.
const W = 320, H = 240;
const FLOOR = 196;
const RIM = { x: 268, y: 92 };         // rim centre
const RIM_K = 1.2;
const BALL_R = 6.5;
const LIFT = 34;                       // jump height at the top of the arc
const HOLD_Y = 74;                     // ball above the feet in the set
const UNDER_X = 236;                   // the one waiting under the basket
const spotX = (sp) => sp.x * 2;

function arenaLayer(g, top) {
  // the bowl: deep navy rows climbing into the dark, one bank still lit
  g.fillStyle = '#0B1626'; g.fillRect(0, top, W, FLOOR - top);
  const rows = Math.ceil((FLOOR - 40 - top) / 9);
  for (let r = 0; r < rows; r++) {
    const y = FLOOR - 40 - r * 9;
    const lit = (x) => x > 70 && x < 250 && y > 60;
    for (let x = 4 + (r % 2) * 5; x < W; x += 10) {
      const on = lit(x);
      g.fillStyle = on ? '#8E2F3B' : '#2A1F33';
      rr(g, x, y, 8, 6, 1.6); g.fill();
      g.fillStyle = on ? '#B5414F' : '#3A2C44';
      rr(g, x + 0.6, y + 0.4, 6.8, 2.4, 1.2); g.fill();
    }
  }
  // the aisle steps and the rail along the front row
  g.fillStyle = '#1B2738'; g.fillRect(150, top, 8, FLOOR - 40 - top + 8);
  g.fillStyle = lg(g, 0, FLOOR - 40, 0, FLOOR, ['#283A52', '#1A2A40', '#101E31']); g.fillRect(0, FLOOR - 34, W, 34);
  g.fillStyle = '#4C6480'; g.fillRect(0, FLOOR - 35, W, 2);
  // an ad board below the seats, blank and dim (no brands)
  g.fillStyle = '#16324A'; g.fillRect(0, FLOOR - 26, W, 16);
  g.fillStyle = '#1F4561'; for (let x = 8; x < W; x += 64) g.fillRect(x, FLOOR - 22, 44, 8);
  // the hardwood: maple planks, lit at the far edge, darker toward us
  g.fillStyle = lg(g, 0, FLOOR, 0, H, ['#E2B57E', '#C99358', '#A87140'], 0.45); g.fillRect(0, FLOOR, W, H - FLOOR);
  g.strokeStyle = 'rgba(120,74,36,0.35)'; g.lineWidth = 0.8;
  for (let y = FLOOR + 6; y < H; y += 6 + (y - FLOOR) * 0.12) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
  const r = rng(9);
  for (let i = 0; i < 26; i++) { const y = FLOOR + 2 + r() * (H - FLOOR - 4), x = r() * W; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 4); g.stroke(); }
  // painted lines: the edge of the lane and the arc, in court paint
  g.strokeStyle = '#F4EEE2'; g.lineWidth = 2.2;
  g.beginPath(); g.moveTo(0, FLOOR + 1); g.lineTo(W, FLOOR + 1); g.stroke();
  g.beginPath(); g.moveTo(196, FLOOR + 2); g.lineTo(186, H); g.stroke();
  // the stanchion: padded base, a long arm, the glass board
  contact(g, 304, FLOOR + 10, 26, 6);
  rimFill(g, (c) => rr(c, 290, FLOOR - 34, 30, 44, 4), lg(g, 290, FLOOR - 34, 320, FLOOR + 10, ['#3E5672', '#24364E', '#16253A']), '#0D1828');
  rimFill(g, (c) => { c.beginPath(); c.rect(300, 50, 9, FLOOR - 82); }, cyl(g, 300, 309, ['#5E7690', '#33475F', '#1E2C40']), '#121D2C');
  g.strokeStyle = '#33475F'; g.lineWidth = 5; g.lineCap = 'round';
  g.beginPath(); g.moveTo(304, 58); g.lineTo(290, 70); g.stroke();
  const board = (c) => { c.beginPath(); c.moveTo(280, 30); c.lineTo(292, 24); c.lineTo(292, 100); c.lineTo(280, 96); c.closePath(); };
  rimFill(g, board, '#D9E6EC', '#5D7486', 1.2, 0.8);
  g.fillStyle = 'rgba(160,196,212,0.55)'; g.beginPath(); g.moveTo(282, 33); g.lineTo(290, 29); g.lineTo(290, 96); g.lineTo(282, 93); g.closePath(); g.fill();
  g.strokeStyle = '#F4EEE2'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(283, 74); g.lineTo(289, 72); g.lineTo(289, 92); g.lineTo(283, 92); g.closePath(); g.stroke();
}

function netBack(g, net) {
  if (!net) return;
  g.save(); g.translate(RIM.x, RIM.y); g.scale(RIM_K, RIM_K); g.translate(-net.RIM.x, -net.RIM.y);
  net.hoopNet(g, false);
  const { y, rx, ry } = net.RIM;
  g.lineWidth = 2.6; g.strokeStyle = '#8E3A2E'; g.beginPath(); g.ellipse(0, y, rx, ry, 0, Math.PI, 0); g.stroke();
  g.fillStyle = '#6E2E2A'; g.fillRect(rx - 2, y - 2.5, 10, 3.5);
  g.restore();
}
function netFront(g, net) {
  if (!net) { g.strokeStyle = '#C2502F'; g.lineWidth = 3; g.beginPath(); g.ellipse(RIM.x, RIM.y, 15.6, 5.4, 0, 0, Math.PI * 2); g.stroke(); return; }
  g.save(); g.translate(RIM.x, RIM.y); g.scale(RIM_K, RIM_K); g.translate(-net.RIM.x, -net.RIM.y);
  net.hoopNet(g, true);
  const { y, rx, ry } = net.RIM;
  g.strokeStyle = '#C2502F'; g.lineWidth = 2.6; g.beginPath(); g.ellipse(0, y, rx, ry, 0, 0, Math.PI); g.stroke();
  g.restore();
}

/** Points of a shot from (x0, y0) to the rim, then on per the result. */
function shotPath(x0, y0, result, steps = 22) {
  const cx = RIM.x, ry = RIM.y;
  const ends = {
    swish: [{ x: cx, y: ry }, { x: cx, y: ry + 30 }, { x: cx - 4, y: FLOOR - BALL_R }],
    make: [{ x: cx - 9, y: ry - 2 }, { x: cx + 5, y: ry - 10 }, { x: cx, y: ry + 30 }, { x: cx - 4, y: FLOOR - BALL_R }],
    rim: [{ x: cx - 14, y: ry - 2 }, { x: cx - 26, y: ry - 18 }, { x: cx - 50, y: FLOOR - BALL_R }],
    early: [{ x: cx - 26, y: ry + 32 }, { x: cx - 42, y: FLOOR - BALL_R }],
    late: [{ x: 288, y: ry - 28 }, { x: cx + 6, y: ry - 8 }, { x: cx - 18, y: FLOOR - BALL_R }],
    travel: [{ x: x0 + 12, y: FLOOR - BALL_R }],
  }[result] || [{ x: cx, y: ry }];
  const e = ends[0];
  const pts = [];
  const mx = (x0 + e.x) / 2, my = Math.min(y0, e.y) - 70;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps, u = 1 - t;
    pts.push({ x: u * u * x0 + 2 * u * t * mx + t * t * e.x, y: u * u * y0 + 2 * u * t * my + t * t * e.y });
  }
  let prev = e;
  for (const p of ends.slice(1)) {
    for (let i = 1; i <= 6; i++) pts.push({ x: prev.x + (p.x - prev.x) * i / 6, y: prev.y + (p.y - prev.y) * i / 6 });
    prev = p;
  }
  return pts;
}

function draw(surf, s, T, layer) {
  const g = surf.begin();
  const top = H - surf.h;
  const c = uiColors();
  g.clearRect(0, 0, surf.w, surf.h);
  g.save();
  g.translate(0, -top);
  if (layer) g.drawImage(layer.canvas, 0, top, W, surf.h);
  // the centre-hung scoreboard: dark case, 00:00 in amber, the score in paper
  const sbY = Math.max(top + surf.px(52), 36);
  g.fillStyle = c.navy; rr(g, 96, sbY, 128, 44, 4); g.fill();
  g.fillStyle = c.ink; rr(g, 101, sbY + 5, 118, 34, 2.5); g.fill();
  g.strokeStyle = '#2A3A50'; g.lineWidth = 3; g.beginPath(); g.moveTo(130, sbY); g.lineTo(130, sbY - 40); g.moveTo(190, sbY); g.lineTo(190, sbY - 40); g.stroke();
  surf.text('00:00', 160, sbY + 20 - top, { size: Math.max(12, 15 * surf.scale), weight: 850, align: 'center', color: c.brass });
  surf.text(`${T.you} ${s.g.me}`, 106, sbY + 34 - top, { size: 12, weight: 850, align: 'left', color: c.paper });
  surf.text(`${s.g.ace} ${T.ace}`, 214, sbY + 34 - top, { size: 12, weight: 850, align: 'right', color: c.paper });
  // the spot marks on the floor; the current one in brass
  SPOTS.forEach((p, i) => {
    const on = i === s.g.spotIdx % SPOTS.length && s.shooter === 'me';
    g.beginPath(); g.ellipse(spotX(p), FLOOR + 8, 9, 2.6, 0, 0, Math.PI * 2);
    g.fillStyle = on ? c.brass : 'rgba(244,238,226,0.55)'; g.fill();
    if (on) { g.lineWidth = surf.px(1.5); g.strokeStyle = c.ink; g.stroke(); }
  });
  netBack(g, s.net);
  // the two players: the shooter at the spot, the other one under the basket
  const sp = SPOTS[s.g.spotIdx % SPOTS.length];
  const shooterX = s.shooter === 'ace' ? s.aceX * 2 : spotX(sp);
  const lift = s.h * LIFT;
  const dpu = surf.scale * surf.dpr;
  const meLook = 'youssef', aceLook = 'duelist_ace';
  const shooterLook = s.shooter === 'ace' ? aceLook : meLook;
  const otherLook = s.shooter === 'ace' ? meLook : aceLook;
  contact(g, UNDER_X, FLOOR + 4, 13, 3.4);
  s.art?.figure(g, otherLook, 'left', 0, UNDER_X, FLOOR + 3, 64, dpu);
  contact(g, shooterX, FLOOR + 4, 13 * (1 - s.h * 0.45), 3.4 * (1 - s.h * 0.45), 0.42 * (1 - s.h * 0.5));
  s.art?.figure(g, shooterLook, 'right', s.h > 0 ? 1 : 0, shooterX, FLOOR + 3 - lift, 64, dpu);
  if (s.ball) basketball(g, s.ball.x, s.ball.y, BALL_R, s.spin);
  else if (s.shooter) basketball(g, shooterX + (s.h ? 6 : 13), s.h ? FLOOR - HOLD_Y - lift : FLOOR - 22, BALL_R, 0);
  netFront(g, s.net);
  g.restore();
  // the release band: take-off to landing, the drop window solid, the apex notched (§7)
  if (s.shooter === 'me') {
    const bx = surf.px(16), by = surf.px(16), bw = surf.w - surf.px(32), bh = surf.px(16);
    const win = s.win;
    timingBand(g, {
      x: bx, y: by, w: bw, h: bh, surf, c,
      outer: [(APEX_MS - win * 1.6) / JUMP_MS, (APEX_MS + win * 1.6) / JUMP_MS],
      lo: (APEX_MS - win) / JUMP_MS, hi: (APEX_MS + win) / JUMP_MS, bandColor: c.brass, outerColor: mix(c.brass, c.paper, 0.6),
      target: APEX_MS / JUMP_MS, value: s.jumpT != null ? Math.min(1, s.jumpT / JUMP_MS) : s.lastT, state: s.mark,
    });
    if (T.spots && sp) surf.text(T.spots[s.g.spotIdx % T.spots.length], spotX(sp), FLOOR + 22 - top, { size: 12, weight: 850, align: 'center', color: c.ink });
  }
}

/**
 * ctx.opts: { from?: { me, ace }, onScore?(me, ace) } — resolves { won: true }
 * at ten all (the scene plays game point), or after a skip.
 */
export async function run(ctx) {
  const T = ctx.text || SHOOT_TEXT;
  const surf = ctx.surface({ w: W, h: H, hRange: [210, 440], className: 'sa-canvas', label: T.title });
  const say = createSay({ who: T.speaker, look: 'duelist_ace', text: T.ready });
  const sayLine = say.line;
  const scoreSr = el('span', { class: 'hoop-meter-sr', 'aria-live': 'polite' });
  ctx.body.append(el('div', { class: 'mg-stack sa' }, surf.stage, say.el, scoreSr));


  const game = createGame({ from: ctx.opts?.from });
  const s = { g: game, shooter: 'me', h: 0, ball: null, jumpT: null, lastT: null, mark: '', spin: 0, win: windowOf(game), aceX: 46, art: null, net: null };
  let layer = null;
  const repaint = () => {
    if (!layer || layer.key !== `${surf.el.width}x${surf.el.height}`) {
      const cv = document.createElement('canvas'); cv.width = surf.el.width; cv.height = surf.el.height;
      const lgc = cv.getContext('2d'); const top = H - surf.h;
      lgc.setTransform(cv.width / surf.w, 0, 0, cv.height / surf.h, 0, -top * (cv.height / surf.h));
      arenaLayer(lgc, top); layer = { canvas: cv, key: `${cv.width}x${cv.height}` };
    }
    draw(surf, s, T, layer);
  };
  surf.draw = repaint;
  import('../game/art/props.js').then((P) => { s.net = { hoopNet: P.hoopNet, RIM: P.HOOP_RIM }; repaint(); }, () => {});
  loadArt().then((a) => { s.art = a; repaint(); });
  whenFonts(repaint);
  let phase = 'ready'; // ready → jump → flight → ace → ready
  let t0 = 0, now = 0, path = null, pathK = 0, pending = null;
  let finish;
  const done = new Promise((res) => { finish = res; });
  ctx.signal.addEventListener('abort', () => finish({ won: false, score: 0 }), { once: true });
  const pick = (list, k) => list[k % list.length];
  const score = () => { scoreSr.textContent = `${T.you} ${game.me}, ${T.ace} ${game.ace}`; ctx.opts?.onScore?.(game.me, game.ace); };

  function release() {
    if (phase !== 'jump') return;
    const held = now - t0;
    const sp = SPOTS[game.spotIdx];
    const y0 = FLOOR - heightAt(held) * LIFT - HOLD_Y;
    const r = playerShot(game, held);
    s.jumpT = null; s.lastT = Math.min(1, held / JUMP_MS); s.mark = r.made ? 'good' : 'bad';
    path = shotPath(spotX(sp) + 8, y0, r.result); pathK = 0;
    s.ball = path[0];
    phase = 'flight';
    pending = r;
    ctx.audio?.play?.(r.result === 'travel' ? 'bump' : 'cursor');
  }

  async function afterShot(r) {
    if (r.made) {
      ctx.audio?.play?.('select');
      sayLine.textContent = r.result === 'swish' ? T.made[1] : pick(T.made, game.me);
      ctx.setStatus(`${T.you} ${game.me}, ${T.ace} ${game.ace}`, 'good');
    } else {
      ctx.audio?.play?.('bump');
      ctx.attempts.fail();
      sayLine.textContent = T.missed[r.result] || T.missed.rim;
      ctx.setStatus(`${T.you} ${game.me}, ${T.ace} ${game.ace}`, 'bad');
    }
    score();
    await ctx.sleep(ctx.reducedMotion ? 500 : 900);
    await aceTurn();
  }

  async function aceTurn() {
    if (isTenAll(game)) { end(); return; }
    // Ace shoots (after every shot of Youssef's, and alone once he is on ten)
    do {
      s.shooter = 'ace'; s.h = 0; s.ball = null;
      s.aceX = SPOTS[(game.round + 2) % SPOTS.length].x;
      phase = 'ace';
      await ctx.sleep(ctx.reducedMotion ? 200 : 450);
      const r = aceShot(game);
      for (let k = 0; k <= 10; k++) { s.h = Math.sin(Math.PI * k / 20); repaint(); await ctx.sleep(ctx.reducedMotion ? 0 : 25); }
      path = shotPath(s.aceX * 2 + 8, FLOOR - LIFT * 0.5 - HOLD_Y, r.made ? 'swish' : (game.round % 2 ? 'rim' : 'early'));
      for (pathK = 0; pathK < path.length; pathK++) {
        s.ball = path[pathK]; s.spin -= 0.2;
        s.h = Math.max(0, s.h - 0.1);
        repaint();
        await ctx.sleep(ctx.reducedMotion ? 0 : 28);
      }
      ctx.audio?.play?.(r.made ? 'select' : 'bump');
      sayLine.textContent = r.made ? pick(T.aceMade, game.ace) : pick(T.aceMissed, game.round);
      score();
      ctx.setStatus(scoreSr.textContent);
      await ctx.sleep(ctx.reducedMotion ? 400 : 800);
      if (isTenAll(game)) { end(); return; }
      game.round++;
    } while (whoShoots(game) === 'ace');
    s.shooter = 'me'; s.h = 0; s.ball = null; s.win = windowOf(game); s.lastT = null; s.mark = '';
    phase = 'ready';
    sayLine.textContent = T.ready;
  }

  function end() {
    phase = 'done';
    ctx.attempts.succeed();
    sayLine.textContent = T.tenAll;
    score();
    ctx.sleep(ctx.reducedMotion ? 400 : 1000).then(() => finish({ won: true, score: game.me * 10 })).catch(() => {});
  }

  const offPress = ctx.onPress(() => {
    if (phase !== 'ready') return;
    phase = 'jump'; t0 = now; s.jumpT = 0; s.mark = ''; s.lastT = null;
  });
  const offRelease = ctx.onRelease(() => release());
  const offHint = ctx.onHint(() => { sayLine.textContent = T.hint; });
  const offTick = ctx.onTick((t) => {
    now = t;
    if (phase === 'jump') {
      const held = now - t0;
      s.jumpT = held;
      s.h = heightAt(held);
      if (held >= JUMP_MS) release();
    } else if (phase === 'flight' && path) {
      pathK += ctx.reducedMotion ? 3 : 1;
      s.h = Math.max(0, s.h - 0.06);
      if (pathK >= path.length) {
        s.ball = null; path = null; s.h = 0;
        phase = 'wait';
        const r = pending; pending = null;
        afterShot(r).catch(() => {});
      } else { s.ball = path[pathK]; s.spin -= 0.2; }
    }
    repaint();
  });
  score();
  ctx.setStatus(scoreSr.textContent);
  if (isTenAll(game)) end();
  else if (whoShoots(game) === 'ace') aceTurn().catch(() => {});

  try { return await done; }
  finally { offPress(); offRelease(); offHint(); offTick(); }
}
