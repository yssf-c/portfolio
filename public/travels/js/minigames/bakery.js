// ═══════════════════════════════════════════════
// NANAIMO TASTING TRAIL — the Bar Judge's door.
// Three bakeries, three clue cards (two inequality
// clues fix the order, one is a red herring); rank
// the bars best → worst. Wrong order = a fail and
// the Judge names the pair you got backwards.
// Pure: makePuzzle(seed), solutions(), checkRanking().
// ═══════════════════════════════════════════════

import { el } from '../ui/dom.js';
import { fmt, createSay } from './frame.js';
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

// Three cuts from the tasting tray. The return shows the same layers as the
// cut face. Each topping stays with its bakery when the bar changes rank.
function paintBar(surf, variant) {
  const g = surf.begin();
  const rng = seededRng(831 + variant);
  const cream = ['#FFE59C', '#FFCE72', '#FFEDBB'][variant];
  const cocoa = ['#673A30', '#855045', '#533039'][variant];
  const fill = (color, path) => { g.fillStyle = color; g.fill(new Path2D(path)); };
  g.clearRect(0, 0, surf.w, surf.h);
  fill('#48252B', 'M5 15 L24 3 Q26 2 29 2 H94 Q98 2 98 5 V36 L80 49 Q78 51 74 51 H8 Q4 51 4 47 V18 Z');
  fill('#85503B', 'M6 35 H77 V49 H9 Q6 49 6 46 Z');
  fill('#5A302B', 'M77 35 L96 22 V35 L77 49 Z');
  for (let i = 0; i < 50; i++) {
    const x = 8 + rng() * 86, y = 37 + rng() * 10 - Math.max(0, x - 77) * 0.7;
    g.fillStyle = ['#AC6B43', '#E6B77E', '#4D2F2D', '#CD8B54'][i % 4];
    g.beginPath(); g.ellipse(x, y, 1 + rng() * 1.6, 0.6 + rng() * 0.8, rng() * 3, 0, 2 * Math.PI); g.fill();
  }
  fill(cream, 'M6 20 H77 V36 Q71 35 60 36 T35 36 T6 36 Z');
  fill('#D99752', 'M77 20 L96 7 V23 L77 36 Z');
  fill('#3E2224', 'M5 16 H78 L97 4 V12 L78 25 Q65 24 48 25 T18 25 H5 Z');
  fill(cocoa, 'M5 16 L24 4 Q26 3 31 3 H95 L77 17 H5 Z');
  if (variant === 0) {
    // Piped chocolate zigzag.
    g.strokeStyle = '#B97B55'; g.lineWidth = 2; g.lineCap = 'round';
    g.stroke(new Path2D('M16 14 Q44 -4 32 10 T47 10 T62 10 T77 10 L84 6'));
  } else if (variant === 1) {
    for (let i = 0; i < 29; i++) {
      const y = 5 + rng() * 10;
      g.fillStyle = i % 3 ? '#FFF3D5' : '#D5A77D';
      g.beginPath(); g.ellipse(28 - (y - 5) * 1.5 + rng() * 60, y, 2.3, 0.85, rng() * 3, 0, Math.PI * 2); g.fill();
    }
  } else {
    for (const x of [30, 51, 72]) {
      g.save(); g.translate(x, 9); g.rotate(-0.28);
      fill('#C28243', 'M-9 0 Q-9 -5 -5 -4 Q-3 -7 0 -4 Q4 -6 5 -3 Q11 -3 8 2 Q6 5 1 4 Q-8 6 -9 0');
      g.lineWidth = 1.6; g.strokeStyle = '#82432B';
      g.stroke(new Path2D('M-7 1 Q0 -1 7 0 M-4 0 L-2 -3 M1 0 L4 3'));
      g.restore();
    }
  }
}

function barArt(ctx, variant) {
  const surf = ctx.surface({ w: 102, h: 54, className: 'bk-art' });
  surf.el.setAttribute('aria-hidden', 'true');
  surf.draw = () => paintBar(surf, variant);
  return surf.stage;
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

  const bars = puzzle.bakeries.map((_, i) => barArt(ctx, i));
  const clueList = el('ol', { class: 'bk-clues', 'aria-label': T.sign },
    puzzle.clues.map((c, i) => el('li', { class: 'bk-clue' },
      el('span', { class: 'bk-clue-n', text: fmt(T.clueLabel, { n: i + 1 }) }),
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
  }, el('span', { class: 'bk-num', text: fmt(T.bakeryLabel, { n: i + 1 }) }), el('span', { class: 'bk-tray' }, bars[i]), el('span', { class: 'bk-name', text: name })));
  shelf.append(...bakeryBtns);
  const say = createSay({ who: T.judge, look: 'bar_judge', text: T.pick });
  const judge = say.el;
  const judgeLineEl = say.line;
  judgeLineEl.classList.add('bk-judge-line');
  const judgeIs = (isHint) => { say.text(isHint); say.who.textContent = isHint ? T.hintSpeaker : T.judge; say.face(isHint ? 'researcher' : 'bar_judge'); };
  const podium = el('div', { class: 'bk-podium', role: 'group' }, slots);
  ctx.body.append(el('div', { class: 'mg-stack bk' }, clueList, shelf, podium, judge));
  ctx.body.classList.add('is-ui');

  function paint() {
    bakeryBtns.forEach((b, i) => {
      b.classList.toggle('is-cursor', i === cursor);
      b.classList.toggle('is-placed', order.includes(i));
      b.disabled = order.includes(i);
      const tray = b.querySelector('.bk-tray');
      if (!b.disabled && bars[i].parentNode !== tray) tray.append(bars[i]);
    });
    slots.forEach((s, i) => {
      const k = order[i];
      s.disabled = k === undefined;
      s.setAttribute('aria-label', [T.rankLabels[i], puzzle.bakeries[k]].filter(Boolean).join(', '));
      s.replaceChildren(el('span', { class: 'bk-rank', text: T.rankLabels[i] }));
      if (k !== undefined) s.append(el('span', { class: 'bk-tray' }, bars[k]), el('span', { class: 'bk-slot-name', text: puzzle.bakeries[k] }));
      s.classList.toggle('is-filled', k !== undefined);
    });
    if (!busy && judge.classList.contains('is-text') && order.length) judgeIs(false);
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
    judgeIs(false);
    judgeLineEl.textContent = T.judging;
    await ctx.sleep(reduced ? 400 : 900);
    const res = checkRanking(puzzle, order);
    if (res.ok) {
      ctx.attempts.succeed();
      ctx.audio?.play?.('confirm');
      judgeLineEl.textContent = T.right;
      say.face('bar_judge', 'grin');
      slots.forEach((sl) => sl.classList.add('is-right'));
      await ctx.sleep(2000);
      finish({ won: true, score: Math.max(0, 100 - wrongs * 20) });
      return;
    }
    wrongs++;
    ctx.attempts.fail();
    ctx.audio?.play?.('back');
    const line = judgeLine(res.mistake, T);
    judgeLineEl.textContent = line;
    say.face('bar_judge', 'focus');
    slots.forEach((sl, i) => sl.classList.toggle('is-wrong', !!res.mistake && (order[i] === res.mistake.ahead || order[i] === res.mistake.behind)));
    await ctx.sleep(reduced ? 1200 : 1800);
    order.length = 0;
    cursor = 0;
    busy = false;
    slots.forEach((sl) => sl.classList.remove('is-wrong'));
    judgeIs(false);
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
  const offHint = ctx.onHint(() => { if (!busy) { judgeIs(true); judgeLineEl.textContent = T.hint; } });
  paint();

  try {
    return await done;
  } finally {
    offDir(); offPress(); offHint();
    ctx.signal.removeEventListener('abort', onAbort);
  }
}
