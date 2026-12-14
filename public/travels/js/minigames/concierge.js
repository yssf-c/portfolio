// ═══════════════════════════════════════════════
// CONCIERGE-9 (Chapter 3, the Monaco casino) — the
// casino's booking bot plays a small position as Black
// and moves first. After each of its moves Youssef
// either CALLS THE ILLEGAL MOVE or PLAYS ON (any legal
// move of his own, picked on the board):
//   1. ...b7-b5   legal
//   2. ...Nh5-g7  legal: a knight hopping past its own
//                 pawns looks wrong and isn't (the decoy)
//   3. ...Ng7-h9  off the board. Call it → won.
// Calling a legal move, or playing on after H9, is a
// fail and the game restarts from the same position.
// Pure: POSITION, BOT_MOVES, botMove(i), judgeCall(),
// solve(). Chess rules: js/game/chess.js.
// ═══════════════════════════════════════════════

import { el } from '../ui/dom.js';
import { fmt, createSay } from './frame.js';
import { fromList, applyMove, legalMoves, whyIllegal, moveLabel, colorOf } from '../game/chess.js';
import { createBoardView } from './chessboard.js';
import { CONCIERGE_TEXT } from '../../data/story/minigames.js';

export const meta = { id: 'concierge', title: CONCIERGE_TEXT.title, dpad: true, dpadA: true };
export const TEXT = CONCIERGE_TEXT;

export const POSITION = Object.freeze(fromList({
  g1: 'K', f2: 'P', g2: 'P', h2: 'P', b1: 'N',
  b8: 'k', a7: 'p', b7: 'p', c7: 'p', g6: 'p', h6: 'p', h5: 'n',
}));
export const BOT_MOVES = Object.freeze([
  { from: 'b7', to: 'b5' },
  { from: 'h5', to: 'g7' },
  { from: 'g7', to: 'h9' },
]);

/** Is the bot's i-th move legal on this board? */
export const botLegal = (board, i) => whyIllegal(board, BOT_MOVES[i], 'b') === null;

/** The bot plays its i-th move (even an illegal one: the knight just lands in the void). */
export function botMove(board, i) {
  const m = BOT_MOVES[i];
  if (botLegal(board, i)) return { board: applyMove(board, m), legal: true, move: m };
  const b = { ...board };
  delete b[m.from];
  return { board: b, legal: false, move: m, ghost: { piece: board[m.from], sq: m.to } };
}

/** Youssef's verdict on the bot's last move → 'won' | 'objection' (called a legal one) | 'fooled' (let H9 go) | 'continue'. */
export function judgeCall(legal, call) {
  if (call) return legal ? 'objection' : 'won';
  return legal ? 'continue' : 'fooled';
}

/** The winning line: play on twice (any legal move), call the third. */
export function solve() {
  let board = { ...POSITION };
  const calls = [];
  for (let i = 0; i < BOT_MOVES.length; i++) {
    const r = botMove(board, i);
    board = r.board;
    const call = !r.legal;
    calls.push(call ? 'call' : 'play');
    const v = judgeCall(r.legal, call);
    if (v === 'won') return { won: true, calls, score: 100 };
    if (v !== 'continue') return { won: false, calls };
    board = applyMove(board, legalMoves(board, 'w')[0]);
  }
  return { won: false, calls };
}

/** Resolves { won: true, score } once Youssef calls the knight to H9. */
export async function run(ctx) {
  const T = ctx.text || CONCIERGE_TEXT;
  const reduced = !!ctx.reducedMotion;
  let finish;
  const done = new Promise((res) => { finish = res; });
  const onAbort = () => finish({ won: false, score: 0 });
  ctx.signal.addEventListener('abort', onAbort, { once: true });

  const view = createBoardView({ voidRow: true, label: T.title, surface: ctx.surface });
  const say = createSay({ who: T.speaker, cls: 'cb-say is-bot' });
  const callBtn = el('button', { type: 'button', class: 'cb-btn is-call', text: T.callChoice });
  const playBtn = el('button', { type: 'button', class: 'cb-btn', text: T.playChoice });
  const btns = el('div', { class: 'cb-btns', role: 'group' }, callBtn, playBtn);
  ctx.body.append(el('div', { class: 'mg-stack cb', onpointerdown: (e) => e.stopPropagation() }, view.stage, say.el, btns));
  ctx.body.classList.add('is-ui');

  let board, i, phase, sel, cursor, last, ghost, pick = 0, busy = false;
  const talk = (t) => say.set(t);
  const sqText = (sq) => fmt(T.squareLabel || '{sq}', { sq });
  const mvText = (m) => (m ? `${m.from} → ${m.to}` : '');
  const targets = () => (phase === 'move' && sel ? legalMoves(board, 'w').filter((m) => m.from === sel).map((m) => m.to) : []);
  const paint = () => {
    view.draw(board, { cursor: phase === 'move' ? cursor : null, sel, last, ghost, targets: targets() });
    if (phase === 'move') ctx.setStatus(sel ? sqText(sel) : '');
  };
  const paintBtns = () => {
    // hidden between verdicts, but the row keeps its place (activities.css) so the board doesn't jump
    callBtn.classList.toggle('is-cursor', pick === 0);
    playBtn.classList.toggle('is-cursor', pick === 1);
    callBtn.disabled = playBtn.disabled = busy || phase !== 'verdict';
    btns.hidden = phase !== 'verdict';
  };

  async function botTurn() {
    busy = true; paintBtns();
    await ctx.sleep(reduced ? 400 : 700);
    const before = board;
    const r = botMove(board, i);
    board = r.board; last = r.move; ghost = r.ghost || null;
    ctx.audio?.play?.(r.legal ? 'select' : 'cursor');
    talk(r.legal ? fmt(T.bot.verified, { move: moveLabel(before, r.move) }) : T.bot.h9);
    ctx.setStatus(mvText(r.move));
    phase = 'verdict'; pick = 1; busy = false;
    paint(); paintBtns();
    current = r;
  }
  let current = null;

  async function restart(first = false) {
    board = { ...POSITION }; i = 0; sel = null; cursor = 'g2'; last = null; ghost = null; phase = 'bot';
    paint(); paintBtns();
    if (!first) { talk(T.restart); await ctx.sleep(reduced ? 700 : 1100); }
    await botTurn();
  }

  async function verdict(call) {
    if (busy || phase !== 'verdict') return;
    busy = true; paintBtns();
    ctx.audio?.play?.('confirm');
    const v = judgeCall(current.legal, call);
    if (v === 'won') {
      ctx.attempts.succeed();
      ctx.setStatus(mvText(current.move), 'good');
      talk(T.called);
      await ctx.sleep(reduced ? 1600 : 2400);
      finish({ won: true, score: Math.max(0, 100 - ctx.attempts.fails * 20) });
      return;
    }
    if (v === 'continue') {
      phase = 'move'; busy = false; sel = null;
      talk(T.yourMove);
      paint(); paintBtns();
      return;
    }
    ctx.attempts.fail();
    ctx.audio?.play?.('back');
    ctx.setStatus(mvText(current.move), 'bad');
    talk(v === 'objection' ? T.objection : T.playOn);
    await ctx.sleep(reduced ? 1500 : 2200);
    busy = false;
    await restart();
  }

  async function choose(sq) {
    if (busy || phase !== 'move' || !sq) return;
    cursor = sq;
    if (sel && targets().includes(sq)) {
      const mv = { from: sel, to: sq };
      board = applyMove(board, mv); last = mv; sel = null; ghost = null;
      ctx.audio?.play?.('select');
      phase = 'bot'; paint();
      i++;
      await botTurn();
      return;
    }
    sel = colorOf(board[sq]) === 'w' ? sq : null;
    ctx.audio?.play?.('select');
    paint();
  }

  callBtn.addEventListener('click', (e) => { e.stopPropagation(); verdict(true).catch(() => {}); });
  playBtn.addEventListener('click', (e) => { e.stopPropagation(); verdict(false).catch(() => {}); });
  const unbind = view.bindPointer({
    onHover: (sq) => { if (busy || phase !== 'move') return; cursor = sq; paint(); },
    onPick: (sq) => { choose(sq).catch(() => {}); },
  });
  const offDir = ctx.onDir((d) => {
    if (busy) return;
    if (phase === 'verdict') { pick = d === 'left' || d === 'up' ? 0 : 1; ctx.audio?.play?.('select'); paintBtns(); return; }
    if (phase === 'move') { cursor = view.moveCursor(cursor, d); paint(); }
  });
  const offPress = ctx.onPress(() => {
    if (phase === 'verdict') verdict(pick === 0).catch(() => {});
    else choose(cursor).catch(() => {});
  });

  restart(true).catch(() => {});
  try {
    return await done;
  } finally {
    offDir(); offPress(); unbind();
    ctx.signal.removeEventListener('abort', onAbort);
  }
}
