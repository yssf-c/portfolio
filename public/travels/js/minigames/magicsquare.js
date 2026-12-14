// ═══════════════════════════════════════════════
// MAGIC SQUARE — El Arquitecto's façade (Chapter 4,
// Barcelona). A 4×4 grid of stones, seven fallen out;
// every row, column and diagonal must make 33.
// Pure logic: js/game/magicsquare.js. Text:
// data/story/ch4.js (MAGICSQUARE_TEXT).
//
// Controls: the d-pad / arrows move over the stones, the
// A button on an empty stone opens the number pad (a 4×4
// pad, 1–16, moved the same way), A carves the number.
// Tap / click work directly. Each line shows its sum at
// its end, gold at 33. A full grid that misses is a fail:
// the stones that don't fit fall out again. The hint
// lights the line with one gap left (the Lab Mate's
// "row with three numbers first").
// ═══════════════════════════════════════════════

import { el } from '../ui/dom.js';
import { createSay, pickLine } from './frame.js';
import { MAGICSQUARE_TEXT } from '../../data/story/ch4.js';
import {
  FACADE, LINES, N, TARGET, puzzleGrid, lineSum, lineState, isFull, isSolved, forced, chainSolve,
} from '../game/magicsquare.js';

export const meta = { id: 'magicsquare', title: MAGICSQUARE_TEXT.title };
export const TEXT = MAGICSQUARE_TEXT;

/** Node driver: carve the Lab Mate's chain, start to end → { won, score, grid }. */
export function solve(opts = {}) {
  const grid = chainSolve(puzzleGrid(opts.blanks));
  return { won: isSolved(grid), score: 100, grid };
}

/** Cells a full-but-wrong grid drops (the player's carvings that don't fit). */
export function misfits(grid, start = puzzleGrid()) {
  return grid.map((v, i) => (!start[i] && v && v !== FACADE[i] ? i : -1)).filter((i) => i >= 0);
}

/**
 * ctx.opts: { blanks? } (the cells left empty; default the façade's seven)
 * Resolves { won: true, score } once every line makes 33.
 */
export async function run(ctx) {
  const T = ctx.text || MAGICSQUARE_TEXT;
  let said = 0; // feedback pools (data) are taken in turn
  const reduced = !!ctx.reducedMotion;
  const start = puzzleGrid(ctx.opts?.blanks);
  const grid = start.slice();
  const given = start.map((v) => v > 0);

  let cursor = start.findIndex((v) => !v);
  let padOpen = false, pad = 0, busy = false, wrongs = 0, hintLine = null;
  let finish;
  const done = new Promise((res) => { finish = res; });
  const onAbort = () => finish({ won: false, score: 0 });
  ctx.signal.addEventListener('abort', onAbort, { once: true });

  const stop = (e) => e.stopPropagation();
  const cells = grid.map((_, i) => el('button', {
    type: 'button', class: 'msq-cell mg-key', onpointerdown: stop,
    onclick: (e) => { e.stopPropagation(); pick(i); },
  }));
  // sums: row sums on the right, column sums along the bottom, diagonals in the corners
  const sumEl = Object.fromEntries(LINES.map((l) => [l.id, el('span', { class: `msq-sum msq-sum-${l.kind}`, 'aria-hidden': 'true' })]));
  const board = el('div', { class: 'msq-board', role: 'group', 'aria-label': T.title });
  for (let r = 0; r < N; r++) {
    board.append(el('span', { class: 'msq-corner' }));
    for (let c = 0; c < N; c++) board.append(cells[r * N + c]);
    board.append(sumEl[`r${r}`]);
  }
  board.append(sumEl.d1, ...[0, 1, 2, 3].map((c) => sumEl[`c${c}`]), sumEl.d0);

  const padBtns = Array.from({ length: 16 }, (_, k) => el('button', {
    type: 'button', class: 'msq-num mg-key', text: String(k + 1), onpointerdown: stop,
    onclick: (e) => { e.stopPropagation(); pad = k; carve(k + 1); },
  }));
  const clearBtn = el('button', { type: 'button', class: 'mg-btn msq-clear', text: T.clear, onpointerdown: stop, onclick: (e) => { e.stopPropagation(); carve(0); } });
  const padEl = el('div', { class: 'msq-pad', role: 'group', 'aria-label': T.numbers }, padBtns);
  const back = el('button', { type: 'button', class: 'mg-btn msq-back', text: 'Back', onpointerdown: stop,
    onclick: () => { padOpen = false; ctx.setStatus(''); paint(); cells[cursor].focus({ preventScroll: true }); } });
  const sums = el('p', { class: 'msq-lines' });
  const padWrap = el('div', { class: 'msq-padwrap', hidden: true }, sums, padEl, el('div', { class: 'msq-tools' }, clearBtn, back));
  const say = createSay({ who: T.speaker, look: 'duelist_arq', text: T.ready });
  ctx.body.append(el('div', { class: 'mg-stack msq' }, board, padWrap, say.el));
  ctx.body.classList.add('is-ui');

  function paint() {
    cells.forEach((b, i) => {
      b.textContent = grid[i] ? String(grid[i]) : '';
      b.classList.toggle('is-given', given[i]);
      b.classList.toggle('is-blank', !grid[i]);
      b.classList.toggle('is-cursor', i === cursor);
      b.classList.toggle('is-hint', !!hintLine && hintLine.cells.includes(i));
      const description = given[i] ? `${grid[i]}, fixed` : (grid[i] ? `${grid[i]}, carved` : 'empty stone');
      b.setAttribute('aria-label', `Row ${1 + Math.floor(i / N)}, column ${1 + i % N}, ${description}`);
    });
    for (const l of LINES) {
      const s = sumEl[l.id];
      s.textContent = String(lineSum(grid, l));
      const st = lineState(grid, l);
      s.classList.toggle('is-ok', st === 'ok');
      s.classList.toggle('is-bad', st === 'bad');
      s.classList.toggle('is-hint', hintLine?.id === l.id);
    }
    padWrap.hidden = !padOpen;
    say.el.hidden = padOpen;
    if (padOpen) {
      const lines = LINES.filter((l) => l.cells.includes(cursor));
      sums.textContent = lines.map((l) => `${l.kind} ${lineSum(grid, l)}`).join(' · ');
    }
    padBtns.forEach((b, k) => b.classList.toggle('is-cursor', padOpen && k === pad));
  }

  function pick(i) {
    if (busy) return;
    cursor = i;
    if (given[i]) { padOpen = false; ctx.setStatus(''); paint(); return; }
    ctx.setStatus(T.pick);
    padOpen = true;
    pad = Math.max(0, (grid[i] || 1) - 1);
    ctx.audio?.play?.('select');
    paint();
  }

  function carve(v) {
    if (busy || given[cursor]) return;
    grid[cursor] = v;
    padOpen = false;
    ctx.audio?.play?.(v ? 'select' : 'back');
    say.set(v ? T.placed(v) : T.ready);
    ctx.setStatus('');
    if (hintLine && lineState(grid, hintLine) !== 'open') hintLine = null;
    // the cursor moves on to the next empty stone
    if (v && !isFull(grid)) {
      for (let k = 1; k <= 16; k++) { const j = (cursor + k) % 16; if (!grid[j]) { cursor = j; break; } }
    }
    paint();
    if (isFull(grid)) judge().catch(() => {});
  }

  async function judge() {
    busy = true;
    await ctx.sleep(reduced ? 200 : 500);
    if (isSolved(grid)) {
      ctx.attempts.succeed();
      ctx.audio?.play?.('confirm');
      board.classList.add('is-won');
      say.el.hidden = true;
      ctx.setStatus(T.win, 'good');
      await ctx.sleep(1800);
      finish({ won: true, score: Math.max(0, 100 - wrongs * 20) });
      return;
    }
    wrongs++;
    ctx.attempts.fail();
    ctx.audio?.play?.('back');
    const wrongLine = pickLine(T.wrong, said++);
    say.el.hidden = true;
    ctx.setStatus(wrongLine, 'bad');
    const out = misfits(grid, start);
    out.forEach((i) => cells[i].classList.add('is-falling'));
    await ctx.sleep(reduced ? 500 : 1000);
    for (const i of out) { grid[i] = 0; cells[i].classList.remove('is-falling'); }
    if (out.length) cursor = out[0];
    busy = false;
    paint();
  }

  const offDir = ctx.onDir((d) => {
    if (busy) return;
    const dx = d === 'left' ? -1 : d === 'right' ? 1 : 0;
    const dy = d === 'up' ? -1 : d === 'down' ? 1 : 0;
    if (padOpen) {
      const r = Math.floor(pad / 4), c = pad % 4;
      pad = ((r + dy + 4) % 4) * 4 + ((c + dx + 4) % 4);
    } else {
      const r = Math.floor(cursor / N), c = cursor % N;
      cursor = ((r + dy + N) % N) * N + ((c + dx + N) % N);
    }
    ctx.audio?.play?.('cursor');
    paint();
  });
  const offPress = ctx.onPress(() => {
    if (busy) return;
    if (padOpen) carve(pad + 1);
    else pick(cursor);
  });
  const offHint = ctx.onHint(() => {
    const fz = forced(grid);
    hintLine = fz?.line || null;
    if (fz) { cursor = fz.cell; padOpen = false; }
    paint();
  });
  paint();

  try {
    return await done;
  } finally {
    offDir(); offPress(); offHint();
    ctx.signal.removeEventListener('abort', onAbort);
  }
}

export { TARGET };
