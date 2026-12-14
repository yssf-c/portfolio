// ═══════════════════════════════════════════════
// THE CAFÉ BOARD (Chapter 3, Paris) — the Café
// Regular plans the Monaco job over a chessboard and
// teaches an opening on the way. Two short steps:
//   1. he opens 1. e4; Youssef answers with the
//      Sicilian, 1... c5 (any other move: "too quiet",
//      a fail, the move is taken back)
//   2. he plays 2. Nf3; Youssef taps every square that
//      knight can jump to (a wrong square is a fail and
//      the found squares clear)
// Pure: OPENING, afterE4(), answerOpening(), knightSquares(),
// createDrill() / tapDrill(), solve(). Chess rules: js/game/chess.js.
// ═══════════════════════════════════════════════

import { el } from '../ui/dom.js';
import { fmt, createSay } from './frame.js';
import { START, applyMove, legalMoves, isLegal, pseudoMoves, colorOf } from '../game/chess.js';
import { createBoardView } from './chessboard.js';
import { CAFE_TEXT } from '../../data/story/minigames.js';

export const meta = { id: 'cafe', title: CAFE_TEXT.title, dpad: true, dpadA: true };
export const TEXT = CAFE_TEXT;

export const OPENING = Object.freeze({ white1: { from: 'e2', to: 'e4' }, sicilian: { from: 'c7', to: 'c5' }, white2: { from: 'g1', to: 'f3' } });

/** The board after 1. e4 (Youssef to move, Black). */
export const afterE4 = () => applyMove(START, OPENING.white1);

/** Youssef's first move as Black: → 'illegal' | 'wrong' (legal, not the Sicilian) | 'right'. */
export function answerOpening(board, move) {
  if (!isLegal(board, move, 'b')) return 'illegal';
  return move.from === OPENING.sicilian.from && move.to === OPENING.sicilian.to ? 'right' : 'wrong';
}

/** After 1. e4 c5 2. Nf3: the squares the f3 knight can legally go to. */
export function drillBoard() {
  return applyMove(applyMove(afterE4(), OPENING.sicilian), OPENING.white2);
}
export function knightSquares(board = drillBoard(), from = 'f3') {
  return pseudoMoves(board, from).filter((to) => isLegal(board, { from, to }, colorOf(board[from]))).sort();
}

export const createDrill = (board = drillBoard()) => ({ board, want: knightSquares(board), found: new Set(), fails: 0, done: false });

/** Tap a square in the knight drill → { ok, done, reset } (a wrong tap clears the found squares). */
export function tapDrill(d, sq) {
  if (d.done) return { ok: false, done: true, reset: false };
  if (d.want.includes(sq)) {
    const fresh = !d.found.has(sq);
    d.found.add(sq);
    d.done = d.found.size >= d.want.length;
    return { ok: true, fresh, done: d.done, reset: false };
  }
  d.fails++;
  d.found = new Set();
  return { ok: false, done: false, reset: true };
}

export function solve() {
  const b = afterE4();
  if (answerOpening(b, OPENING.sicilian) !== 'right') return { won: false };
  const d = createDrill();
  for (const sq of d.want) tapDrill(d, sq);
  return { won: d.done && d.fails === 0, moves: ['c7c5'], squares: [...d.found], score: 100 };
}

/** ctx.opts: none. Resolves { won: true, score } after the opening and the knight drill. */
export async function run(ctx) {
  const T = ctx.text || CAFE_TEXT;
  const reduced = !!ctx.reducedMotion;
  let finish;
  const done = new Promise((res) => { finish = res; });
  const onAbort = () => finish({ won: false, score: 0 });
  ctx.signal.addEventListener('abort', onAbort, { once: true });

  const view = createBoardView({ label: T.title, surface: ctx.surface });
  const say = createSay({ who: T.speaker, cls: 'cb-say' });
  ctx.body.append(el('div', { class: 'mg-stack cb', onpointerdown: (e) => e.stopPropagation() }, view.stage, say.el));
  ctx.body.classList.add('is-ui');

  let phase = 'open', board = afterE4(), sel = null, cursor = 'c7', busy = false, last = OPENING.white1;
  let drill = null, flash = { good: [], bad: [] };
  const talk = (t) => say.set(t);
  const sqText = (sq) => fmt(T.squareLabel || '{sq}', { sq });
  const targets = () => (sel ? legalMoves(board, 'b').filter((m) => m.from === sel).map((m) => m.to) : []);
  const paint = () => view.draw(board, {
    cursor, sel, last, targets: phase === 'open' ? targets() : [],
    good: phase === 'drill' ? [...drill.found, ...flash.good] : flash.good, bad: flash.bad,
  });
  // the one feedback line: the selected square, the drill count, the result (check / warning)
  const progressText = () => (phase === 'drill' ? fmt(T.progress, { n: drill.found.size, total: drill.want.length }) : sel ? sqText(sel) : '');
  const paintProgress = (tone = '') => ctx.setStatus(progressText(), tone);

  async function choose(sq) {
    if (busy || !sq) return;
    cursor = sq;
    if (phase === 'open') {
      if (sel && targets().includes(sq)) {
        const mv = { from: sel, to: sq };
        const res = answerOpening(board, mv);
        sel = null;
        busy = true;
        board = applyMove(board, mv); last = mv; paint();
        if (res === 'right') {
          ctx.audio?.play?.('confirm');
          ctx.setStatus(`${mv.from} → ${mv.to}`, 'good');
          talk(T.lines.sicilianRight);
          await ctx.sleep(reduced ? 700 : 1100);
          board = applyMove(board, OPENING.white2); last = OPENING.white2;
          phase = 'drill'; drill = createDrill(board); cursor = 'f3';
          paint();
          await ctx.sleep(reduced ? 500 : 800);
          talk(T.lines.knight);
          paintProgress();
          busy = false;
          return;
        }
        ctx.attempts.fail();
        ctx.audio?.play?.('back');
        ctx.setStatus(`${mv.from} → ${mv.to}`, 'bad');
        talk(T.lines.sicilianWrong);
        await ctx.sleep(reduced ? 1200 : 1700);
        board = afterE4(); last = OPENING.white1; cursor = 'c7';
        paint();
        talk(T.lines.e4);
        busy = false;
        return;
      }
      sel = colorOf(board[sq]) === 'b' ? sq : null;
      ctx.audio?.play?.('select');
      paint(); paintProgress();
      return;
    }
    // the knight drill
    const r = tapDrill(drill, sq);
    if (r.ok) {
      ctx.audio?.play?.('select');
      if (r.fresh) talk(T.lines.knightRight);
      paint(); paintProgress('good');
      if (r.done) {
        busy = true;
        ctx.attempts.succeed();
        ctx.audio?.play?.('confirm');
        talk(T.lines.knightDone);
        await ctx.sleep(reduced ? 1200 : 1800);
        talk(T.done);
        await ctx.sleep(1200);
        finish({ won: true, score: Math.max(0, 100 - ctx.attempts.fails * 20) });
      }
      return;
    }
    busy = true;
    ctx.attempts.fail();
    ctx.audio?.play?.('back');
    flash = { good: [], bad: [sq] };
    talk(T.lines.knightWrong);
    paint();
    ctx.setStatus(`${sqText(sq)} \u00B7 ${progressText()}`, 'bad');
    await ctx.sleep(reduced ? 900 : 1300);
    flash = { good: [], bad: [] };
    paint();
    busy = false;
  }

  // press a square, slide to correct, lift to commit (a tap is the same thing)
  const unbind = view.bindPointer({
    onHover: (sq) => { if (busy) return; cursor = sq; paint(); },
    onPick: (sq) => { choose(sq).catch(() => {}); },
  });
  const offDir = ctx.onDir((d) => { if (busy) return; cursor = view.moveCursor(cursor, d); paint(); });
  const offPress = ctx.onPress(() => { choose(cursor).catch(() => {}); });

  paint();
  talk(T.lines.e4);
  try {
    return await done;
  } finally {
    offDir(); offPress(); unbind();
    ctx.signal.removeEventListener('abort', onAbort);
  }
}
