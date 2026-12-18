// ═══════════════════════════════════════════════
// NANAIMO TASTING TRAIL — the Bar Judge's door.
// Three bakeries, three clue cards (two inequality
// clues fix the order, one is a red herring); rank
// the bars best → worst. Wrong order = a fail and
// the Judge names the pair you got backwards.
// Pure: makePuzzle(seed), solutions(), checkRanking().
// ═══════════════════════════════════════════════

import { el } from '../ui/dom.js';
import { fmt } from './frame.js';
import { seededRng } from '../game/battle.js';
import { BAKERY_TEXT } from '../../data/story/minigames.js';

export const meta = { id: 'bakery', title: BAKERY_TEXT.title };
export const TEXT = BAKERY_TEXT;

const PERMS = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]];

/**
 * Puzzle: bakeries[3] (trail order, shown as BAKERY ONE/TWO/THREE), a hidden
 * `answer` (bakery indices, best first) and three clues in shuffled order:
 * { kind:'above', a, b } means bakery a ranks above bakery b; { kind:'herring', x }.
 */
export function makePuzzle(seed = 1, { names = BAKERY_TEXT.names } = {}) {
  const rng = seededRng(seed);
  const pool = names.slice();
  const bakeries = [];
  for (let i = 0; i < 3; i++) bakeries.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]);
  const answer = PERMS[Math.floor(rng() * PERMS.length)].slice();
  const [first, second, third] = answer;
  const style = () => (rng() < 0.6 ? 'above' : 'below');
  const clues = [
    { kind: 'above', a: first, b: second, style: style(), v: Math.floor(rng() * 3) },
    { kind: 'above', a: second, b: third, style: style(), v: Math.floor(rng() * 3) },
    { kind: 'herring', x: Math.floor(rng() * 3), v: Math.floor(rng() * BAKERY_TEXT.herrings.length) },
  ];
  for (let i = clues.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [clues[i], clues[j]] = [clues[j], clues[i]];
  }
  return { seed, bakeries, answer, clues };
}

const posOf = (order, i) => order.indexOf(i);
const satisfies = (order, c) => c.kind !== 'above' || posOf(order, c.a) < posOf(order, c.b);

/** Every ranking consistent with the clues (a fair puzzle has exactly one). */
export function solutions(puzzle) {
  return PERMS.filter((p) => puzzle.clues.every((c) => satisfies(p, c))).map((p) => p.slice());
}

const isPerm = (order) => Array.isArray(order) && order.length === 3 && [0, 1, 2].every((i) => order.includes(i));

/**
 * Check a ranking (bakery indices, best first).
 * → { ok, mistake: { ahead, behind } | null } — `ahead` was ranked above
 *   `behind` but a clue says the opposite (0-based bakery indices).
 */
export function checkRanking(puzzle, order) {
  if (!isPerm(order)) return { ok: false, mistake: null };
  for (const c of puzzle.clues) {
    if (!satisfies(order, c)) return { ok: false, mistake: { ahead: c.b, behind: c.a } };
  }
  return { ok: true, mistake: null };
}

/** Clue text for a clue (bakery names filled in). */
export function clueText(puzzle, c, T = BAKERY_TEXT) {
  const n = puzzle.bakeries;
  if (c.kind === 'herring') return fmt(T.herrings[c.v % T.herrings.length], { x: n[c.x] });
  const list = c.style === 'below' ? T.below : T.above;
  return fmt(list[c.v % list.length], { a: n[c.a], b: n[c.b] });
}

/** The Bar Judge's wrong line, naming the pair you got backwards. */
export function judgeLine(mistake, T = BAKERY_TEXT) {
  if (!mistake) return fmt(T.wrong, { a: T.numbers[1], b: T.numbers[2] });
  return fmt(T.wrong, { a: T.numbers[mistake.ahead], b: T.numbers[mistake.behind] });
}

export function solve({ seed = 1 } = {}) {
  const p = makePuzzle(seed);
  const sols = solutions(p);
  const order = sols[0];
  return { won: sols.length === 1 && checkRanking(p, order).ok, order, score: 100 };
}

function barArt(variant) {
  // a tiny Nanaimo bar: crumb base, custard, dark glaze — tinted per bakery
  return el('span', { class: `bk-bar bk-bar-${variant}`, 'aria-hidden': 'true' },
    el('span', { class: 'bk-glaze' }), el('span', { class: 'bk-custard' }), el('span', { class: 'bk-base' }));
}

/**
 * ctx.opts: { seed = 1 }
 * Resolves { won: true, score } on the right ranking (wrong ones are fails).
 */
export async function run(ctx) {
  const T = ctx.text || BAKERY_TEXT;
  const opts = ctx.opts || {};
  const puzzle = makePuzzle(opts.seed ?? 1);
  const reduced = !!ctx.reducedMotion;

  const order = [];
  let cursor = 0, busy = false, wrongs = 0;
  let finish;
  const done = new Promise((res) => { finish = res; });
  const onAbort = () => finish({ won: false, score: 0 });
  ctx.signal.addEventListener('abort', onAbort, { once: true });

  const sign = el('p', { class: 'bk-sign px', text: T.sign });
  const clueList = el('ol', { class: 'bk-clues' },
    puzzle.clues.map((c, i) => el('li', { class: 'bk-clue' },
      el('span', { class: 'bk-clue-n px', text: fmt(T.clueLabel, { n: i + 1 }) }),
      el('span', { text: clueText(puzzle, c, T) }))));
  const slots = [0, 1, 2].map((i) => el('button', {
    type: 'button', class: 'bk-slot', 'aria-label': T.rankLabels[i],
    onpointerdown: (e) => e.stopPropagation(),
    onclick: (e) => { e.stopPropagation(); takeBack(i); },
  }));
  const shelf = el('div', { class: 'bk-shelf', role: 'group' });
  const bakeryBtns = puzzle.bakeries.map((name, i) => el('button', {
    type: 'button', class: 'bk-bakery',
    onpointerdown: (e) => e.stopPropagation(),
    onclick: (e) => { e.stopPropagation(); cursor = i; place(i); },
    onfocus: () => { cursor = i; paint(); },
  }, el('span', { class: 'bk-num px', text: fmt(T.bakeryLabel, { n: i + 1 }) }), barArt(i), el('span', { class: 'bk-name', text: name })));
  shelf.append(...bakeryBtns);
  const judge = el('p', { class: 'mg-say', 'aria-live': 'polite' }, el('span', { class: 'mg-say-who px', text: T.judge }), el('span', { class: 'mg-say-line bk-judge-line', text: T.pick }));
  const judgeLineEl = judge.querySelector('.bk-judge-line');
  ctx.body.append(el('div', { class: 'mg-stack bk' }, sign, clueList, shelf, el('div', { class: 'bk-podium' }, slots), judge));
  ctx.body.classList.add('is-ui');

  function paint() {
    bakeryBtns.forEach((b, i) => {
      b.classList.toggle('is-cursor', i === cursor);
      b.classList.toggle('is-placed', order.includes(i));
      b.disabled = order.includes(i);
    });
    slots.forEach((s, i) => {
      const k = order[i];
      if (k === undefined) s.replaceChildren(el('span', { class: 'bk-rank px', text: T.rankLabels[i] }), el('span', { class: 'bk-empty', text: '?' }));
      else s.replaceChildren(el('span', { class: 'bk-rank px', text: T.rankLabels[i] }), barArt(k), el('span', { class: 'bk-slot-name', text: puzzle.bakeries[k] }));
      s.classList.toggle('is-filled', k !== undefined);
    });
    if (!busy && judge.classList.contains('is-text') && order.length) { judge.classList.remove('is-text'); judge.firstChild.textContent = T.judge; }
    if (!busy && !judge.classList.contains('is-text')) judgeLineEl.textContent = order.length ? fmt(T.next, { rank: T.rankLabels[order.length] || '' }) : T.pick;
  }
  function moveCursor(step) {
    for (let n = 0; n < 3; n++) {
      cursor = (cursor + step + 3) % 3;
      if (!order.includes(cursor)) break;
    }
    paint();
  }
  function takeBack(i) {
    if (busy || i >= order.length) return;
    order.splice(i, 1);
    ctx.audio?.play?.('back');
    paint();
  }
  function place(i) {
    if (busy || order.includes(i) || order.length >= 3) return;
    order.push(i);
    ctx.audio?.play?.('select');
    if (order.length < 3) { moveCursor(1); return; }
    paint();
    judgeNow().catch(() => {});
  }
  async function judgeNow() {
    busy = true;
    judge.classList.remove('is-text'); judge.firstChild.textContent = T.judge;
    judgeLineEl.textContent = T.judging;
    await ctx.sleep(reduced ? 400 : 900);
    const res = checkRanking(puzzle, order);
    if (res.ok) {
      ctx.attempts.succeed();
      ctx.audio?.play?.('confirm');
      judgeLineEl.textContent = T.right;
      ctx.setStatus(T.right);
      await ctx.sleep(2000);
      finish({ won: true, score: Math.max(0, 100 - wrongs * 20) });
      return;
    }
    wrongs++;
    ctx.attempts.fail();
    ctx.audio?.play?.('back');
    const line = judgeLine(res.mistake, T);
    judgeLineEl.textContent = line;
    ctx.setStatus(line);
    await ctx.sleep(reduced ? 1200 : 1800);
    order.length = 0;
    cursor = 0;
    busy = false;
    paint();
  }

  const offDir = ctx.onDir((d) => {
    if (busy) return;
    if (d === 'left') moveCursor(-1);
    else if (d === 'right') moveCursor(1);
    else if (d === 'up' || d === 'down') takeBack(order.length - 1);
  });
  const offPress = ctx.onPress(() => place(cursor));
  // the frame shows T.hint (Lab Mate's text); flag who sent it in the Judge's bubble
  const offHint = ctx.onHint(() => { judge.classList.add('is-text'); judge.firstChild.textContent = T.hintSpeaker; judgeLineEl.textContent = T.hint; });
  paint();

  try {
    return await done;
  } finally {
    offDir(); offPress(); offHint();
    ctx.signal.removeEventListener('abort', onAbort);
  }
}
