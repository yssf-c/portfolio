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

// ── drawing: 160×120, a side view of the empty court ──
const W = 160, H = 120;
const FLOOR = 98;
const RIM = { x: 128, y: 46, w: 12 };
const FONT = '8px "Press Start 2P", monospace';
const SMALL = '6px "Press Start 2P", monospace';
const C = {
  dark: '#0c0a10', stands: '#1a1622', seat: '#2a2234', floor: '#b07a40', floorL: '#c8925a', floorD: '#7a5028',
  line: '#e8e0d2', board: '#e8e4d8', boardLine: '#c0392b', rim: '#e8742a', net: '#e8e4d8', pole: '#5a5e6a',
  ball: '#e0702a', ballLine: '#5a2a10', me: '#2a6ab8', meSkin: '#a8744a', ace: '#c8283c', aceSkin: '#d8a070',
  gold: '#f2c23e', text: '#e8e0d2', dim: '#8a8494', red: '#ff5a3c', light: 'rgba(255,240,200,0.07)',
};

function person(g, x, y, shirt, skin, hands) {
  g.fillStyle = '#1a1a22'; g.fillRect(x - 3, y - 6, 2, 6); g.fillRect(x + 1, y - 6, 2, 6);   // legs
  g.fillStyle = shirt; g.fillRect(x - 4, y - 14, 8, 8);                                  // jersey
  g.fillStyle = skin; g.fillRect(x - 2, y - 19, 5, 5);                                   // head
  if (hands) { g.fillRect(x - 4, y - 20, 2, 6); g.fillRect(x + 3, y - 20, 2, 6); }        // arms up
}

function ballAt(g, x, y) {
  g.fillStyle = C.ball; g.fillRect(Math.round(x) - 2, Math.round(y) - 2, 5, 5);
  g.fillStyle = C.ballLine; g.fillRect(Math.round(x), Math.round(y) - 2, 1, 5);
}

/** Points of a shot from (x0, y0) to the rim, then on per the result. */
function shotPath(x0, y0, result, steps = 22) {
  const cx = RIM.x + RIM.w / 2;
  const ends = {
    swish: [{ x: cx, y: RIM.y }, { x: cx, y: RIM.y + 14 }, { x: cx - 2, y: FLOOR - 2 }],
    make: [{ x: cx - 4, y: RIM.y - 1 }, { x: cx + 2, y: RIM.y - 5 }, { x: cx, y: RIM.y + 14 }, { x: cx - 2, y: FLOOR - 2 }],
    rim: [{ x: RIM.x + 1, y: RIM.y - 1 }, { x: RIM.x - 6, y: RIM.y - 9 }, { x: RIM.x - 18, y: FLOOR - 2 }],
    early: [{ x: RIM.x - 12, y: RIM.y + 16 }, { x: RIM.x - 20, y: FLOOR - 2 }],
    late: [{ x: RIM.x + 16, y: RIM.y - 14 }, { x: RIM.x + 8, y: RIM.y - 4 }, { x: RIM.x - 4, y: FLOOR - 2 }],
    travel: [{ x: x0 + 6, y: FLOOR - 2 }],
  }[result] || [{ x: cx, y: RIM.y }];
  const e = ends[0];
  const pts = [];
  const mx = (x0 + e.x) / 2, my = Math.min(y0, e.y) - 34;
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

function draw(g, s, T) {
  g.fillStyle = C.dark; g.fillRect(0, 0, W, H);
  // empty stands, rows of seats fading up into the dark
  for (let r = 0; r < 6; r++) {
    g.fillStyle = r % 2 ? C.stands : C.seat;
    g.fillRect(0, 56 + r * 6, W, 3);
  }
  g.fillStyle = C.light; g.fillRect(16, 0, 128, FLOOR);                       // the one bank still lit
  // the scoreboard: 00:00 and the score
  g.fillStyle = '#1a1a22'; g.fillRect(38, 4, 84, 20);
  g.fillStyle = '#2a2a34'; g.fillRect(39, 5, 82, 18);
  g.font = FONT; g.textBaseline = 'top'; g.textAlign = 'center';
  g.fillStyle = C.red; g.fillText('00:00', 80, 6);
  g.font = SMALL; g.fillStyle = C.gold;
  g.textAlign = 'left'; g.fillText(T.you, 42, 16);
  g.textAlign = 'center'; g.fillText(`${s.g.me}-${s.g.ace}`, 80, 16);
  g.textAlign = 'right'; g.fillText(T.ace, 118, 16);
  g.font = FONT;
  // floor
  g.fillStyle = C.floor; g.fillRect(0, FLOOR, W, H - FLOOR);
  for (let x = 0; x < W; x += 10) { g.fillStyle = (x / 10) % 2 ? C.floorL : C.floorD; g.fillRect(x, FLOOR + 2, 1, H - FLOOR); }
  g.fillStyle = C.line; g.fillRect(0, FLOOR, W, 1); g.fillRect(84, FLOOR, 1, 4);
  // spot marks
  SPOTS.forEach((p, i) => { g.fillStyle = i === s.g.spotIdx ? C.gold : 'rgba(232,224,210,0.35)'; g.fillRect(p.x - 2, FLOOR + 3, 5, 1); });
  // the hoop
  g.fillStyle = C.pole; g.fillRect(150, 36, 3, FLOOR - 36); g.fillRect(140, 38, 12, 2);
  g.fillStyle = C.board; g.fillRect(140, 24, 3, 26);
  g.fillStyle = C.boardLine; g.fillRect(140, 38, 3, 8);
  g.fillStyle = C.rim; g.fillRect(RIM.x, RIM.y, RIM.w, 2);
  g.fillStyle = C.net; for (let i = 0; i < 4; i++) g.fillRect(RIM.x + 1 + i * 3, RIM.y + 2, 1, 7 - i % 2);
  // the shooter (Youssef or Ace) and the other one under the basket
  const sp = SPOTS[s.g.spotIdx % SPOTS.length];
  const shooterX = s.shooter === 'ace' ? s.aceX : sp.x;
  const lift = Math.round(s.h * 18);
  const otherX = 118;
  if (s.shooter === 'ace') {
    person(g, otherX, FLOOR, C.me, C.meSkin, false);
    person(g, shooterX, FLOOR - lift, C.ace, C.aceSkin, s.h > 0 || !s.ball);
  } else {
    person(g, otherX, FLOOR, C.ace, C.aceSkin, false);
    person(g, shooterX, FLOOR - lift, C.me, C.meSkin, s.h > 0 || !s.ball);
  }
  if (s.ball) ballAt(g, s.ball.x, s.ball.y);
  else if (s.shooter) ballAt(g, shooterX, FLOOR - lift - 22);
  // the timing bar: the jump from take-off to landing, gold where it drops
  if (s.shooter === 'me') {
    const bx = 8, by = 112, bw = 144;
    g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillRect(bx - 1, by - 1, bw + 2, 6);
    const win = s.win;
    const a = bx + ((APEX_MS - win) / JUMP_MS) * bw, b = bx + ((APEX_MS + win) / JUMP_MS) * bw;
    g.fillStyle = 'rgba(242,193,62,0.35)'; g.fillRect(a - (b - a) * 0.3, by, (b - a) * 1.6, 4);
    g.fillStyle = C.gold; g.fillRect(a, by, b - a, 4);
    if (s.jumpT != null) { g.fillStyle = '#ffffff'; g.fillRect(bx + Math.min(1, s.jumpT / JUMP_MS) * bw - 1, by - 2, 2, 8); }
  }
}

/**
 * ctx.opts: { from?: { me, ace }, onScore?(me, ace) } — resolves { won: true }
 * at ten all (the scene plays game point), or after a skip.
 */
export async function run(ctx) {
  const T = ctx.text || SHOOT_TEXT;
  const canvas = el('canvas', { class: 'mg-canvas sa-canvas', width: W * 2, height: H * 2, role: 'img', 'aria-label': T.title });
  const sayLine = el('span', { class: 'mg-say-line', text: T.ready });
  const say = el('p', { class: 'mg-say' }, el('span', { class: 'mg-say-who px', text: T.speaker }), sayLine);
  const scoreSr = el('span', { class: 'hoop-meter-sr', 'aria-live': 'polite' });
  ctx.body.append(el('div', { class: 'mg-stack' }, canvas, say, scoreSr));
  const g2 = canvas.getContext('2d');
  g2.scale(2, 2);
  g2.imageSmoothingEnabled = false;
  ctx.setStatus(T.instructions);

  const game = createGame({ from: ctx.opts?.from });
  const s = { g: game, shooter: 'me', h: 0, ball: null, jumpT: null, win: windowOf(game), aceX: 46 };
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
    const y0 = FLOOR - Math.round(heightAt(held) * 18) - 22;
    const r = playerShot(game, held);
    s.jumpT = null;
    path = shotPath(sp.x, y0, r.result); pathK = 0;
    s.ball = path[0];
    phase = 'flight';
    pending = r;
    ctx.audio?.play?.(r.result === 'travel' ? 'bump' : 'cursor');
  }

  async function afterShot(r) {
    if (r.made) {
      ctx.audio?.play?.('select');
      sayLine.textContent = r.result === 'swish' ? T.made[1] : pick(T.made, game.me);
    } else {
      ctx.audio?.play?.('bump');
      ctx.attempts.fail();
      sayLine.textContent = T.missed[r.result] || T.missed.rim;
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
      for (let k = 0; k <= 10; k++) { s.h = Math.sin(Math.PI * k / 20); await ctx.sleep(ctx.reducedMotion ? 0 : 25); }
      path = shotPath(s.aceX, FLOOR - 18 - 22, r.made ? 'swish' : (game.round % 2 ? 'rim' : 'early'));
      for (pathK = 0; pathK < path.length; pathK++) {
        s.ball = path[pathK];
        s.h = Math.max(0, s.h - 0.1);
        await ctx.sleep(ctx.reducedMotion ? 0 : 28);
      }
      ctx.audio?.play?.(r.made ? 'select' : 'bump');
      sayLine.textContent = r.made ? pick(T.aceMade, game.ace) : pick(T.aceMissed, game.round);
      score();
      await ctx.sleep(ctx.reducedMotion ? 400 : 800);
      if (isTenAll(game)) { end(); return; }
      game.round++;
    } while (whoShoots(game) === 'ace');
    s.shooter = 'me'; s.h = 0; s.ball = null; s.win = windowOf(game);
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
    phase = 'jump'; t0 = now; s.jumpT = 0;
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
      } else s.ball = path[pathK];
    }
    draw(g2, s, T);
  });
  score();
  if (isTenAll(game)) end();
  else if (whoShoots(game) === 'ace') aceTurn().catch(() => {});

  try { return await done; }
  finally { offPress(); offRelease(); offHint(); offTick(); }
}
