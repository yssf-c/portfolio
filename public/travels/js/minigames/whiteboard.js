// ═══════════════════════════════════════════════
// THE WHITEBOARD (Prologue) — Lab Mate draws the
// type chart as two triangles; the player finishes
// each arrow by picking the type it beats. A wrong
// card is a fail (hint / skip still appear) and the
// question goes to the back of the queue, so the
// board always ends complete.
// Pure parts (beats, makeQuestions, createBoard,
// answer, solve) read the chart from battle.js.
// ═══════════════════════════════════════════════

import { el } from '../ui/dom.js';
import { whenFonts, rr } from './boardkit-b.js';
import { fmt, uiColors, createSay } from './frame.js';
import { typeMultiplier, seededRng } from '../game/battle.js';
import { WHITEBOARD_TEXT } from '../../data/story/minigames.js';

export const meta = { id: 'whiteboard', title: WHITEBOARD_TEXT.title };
export const TEXT = WHITEBOARD_TEXT;

/** Each triangle in arrow order: [0] beats [1] beats [2] beats [0]. */
export const TRIANGLES = Object.freeze([['WAVE', 'GRIT', 'GEAR'], ['SPEED', 'GRAPH', 'DELAY']]);
export const BOARD_TYPES = Object.freeze(TRIANGLES.flat());

/** The board type `type` is strong against, straight from battle.js's typeMultiplier. */
export function beats(type) {
  return BOARD_TYPES.find((t) => t !== type && typeMultiplier(type, t) > 1) || null;
}
/** The board type that is strong against `type`. */
export function beatenBy(type) {
  return BOARD_TYPES.find((t) => t !== type && typeMultiplier(t, type) > 1) || null;
}
export const triangleOf = (type) => TRIANGLES.findIndex((tri) => tri.includes(type));

function shuffle(arr, rng) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Six questions "X <verb> …?", triangle one first (shuffled), then triangle two.
 * Choices: the answer, the type that beats X (the trap) and one from the other triangle.
 */
export function makeQuestions(seed = 1) {
  const rng = seededRng(seed);
  const qs = [];
  for (let k = 0; k < TRIANGLES.length; k++) {
    const other = TRIANGLES[1 - k];
    for (const attacker of shuffle(TRIANGLES[k], rng)) {
      const answer = beats(attacker);
      const decoy = other[Math.floor(rng() * other.length)];
      qs.push({ attacker, answer, choices: shuffle([answer, beatenBy(attacker), decoy], rng) });
    }
  }
  return qs;
}

export const checkAnswer = (q, pick) => !!q && pick === q.answer;

export function createBoard(seed = 1) {
  return { queue: makeQuestions(seed), drawn: new Set(), wrong: 0, right: 0, done: false };
}
export const currentQuestion = (board) => board.queue[0] || null;
export const triangleDone = (board, k) => TRIANGLES[k].every((t) => board.drawn.has(t));

/** Answer the current question. Right → arrow drawn; wrong → the question goes to the back. */
export function answer(board, pick) {
  const q = board.queue[0];
  if (!q || board.done) return { correct: false, q: null };
  const correct = checkAnswer(q, pick);
  board.queue.shift();
  if (correct) { board.drawn.add(q.attacker); board.right++; } else { board.queue.push(q); board.wrong++; }
  board.done = board.queue.length === 0;
  return { correct, q };
}

export const scoreFor = (wrong) => Math.max(0, 100 - wrong * 15);

/** Perfect play through the same pure logic. */
export function solve({ seed = 1 } = {}) {
  const b = createBoard(seed);
  let guard = 50;
  while (!b.done && guard--) answer(b, beats(currentQuestion(b).attacker));
  return { won: b.done && b.wrong === 0, score: scoreFor(b.wrong), answers: b.right, wrong: b.wrong };
}

// Two connected cycles on paper. The two triangles stack on a narrow sheet.
function drawBoard(surf, st) {
  const g = surf.begin(), c = uiColors();
  const { w, h } = surf;
  const stacked = h >= w;
  const size = Math.max(12, Math.min(17, surf.scale * 15));
  g.fillStyle = c.paper; g.fillRect(0, 0, w, h);
  g.lineCap = 'round';
  const panelW = w / (stacked ? 1 : 2), panelH = h / (stacked ? 2 : 1);
  TRIANGLES.forEach((tri, k) => {
    const cx = stacked ? w / 2 : panelW * (k + 0.5), top = stacked ? k * panelH : 0;
    const dx = panelW * 0.28;
    const verts = [[cx, top + panelH * 0.2], [cx + dx, top + panelH * 0.79], [cx - dx, top + panelH * 0.79]];
    const height = surf.px(size + 16);
    const widths = tri.map((type) => surf.measure(type, { size, weight: 850 }) + surf.px(12));
    tri.forEach((type, i) => {
      const [x, y] = verts[i], j = (i + 1) % 3, [bx, by] = verts[j];
      const angle = Math.atan2(by - y, bx - x), ux = Math.cos(angle), uy = Math.sin(angle);
      const inset = (n) => Math.min(widths[n] / Math.abs(ux), height / Math.abs(uy)) / 2 + surf.px(3);
      const len = Math.hypot(bx - x, by - y) - inset(i) - inset(j);
      g.save(); g.translate(x, y); g.rotate(angle); g.translate(inset(i), 0);
      function shaft(length, color) {
        g.strokeStyle = color; g.lineWidth = surf.px(3);
        g.beginPath(); g.moveTo(0, 0); g.lineTo(length, 0); g.stroke();
      }
      shaft(len, c.speechSeam);
      const progress = st.progress[type];
      if (progress) {
        const end = progress * len, a = Math.min(len * 0.48, surf.px(10));
        shaft(end, c.teal);
        g.fillStyle = c.teal;
        g.beginPath(); g.moveTo(end + surf.px(2), 0); g.lineTo(end - a, -a * 0.65);
        g.lineTo(end - a, a * 0.65); g.closePath(); g.fill();
      }
      g.restore();
    });
    tri.forEach((type, i) => {
      const [x, y] = verts[i], active = st.asking === type;
      rr(g, x - widths[i] / 2, y - height / 2, widths[i], height, surf.px(4));
      g.fillStyle = active ? c.selected : st.progress[type] ? c.teal : c.ink; g.fill();
      surf.text(type, x, y, { size, weight: 850, color: active ? c.onSelected : c.paper, align: 'center', baseline: 'middle' });
    });
  });
}

/**
 * ctx.opts: { seed = 1 }
 * Resolves { won: true, score } once all six arrows are on the board.
 */
export async function run(ctx) {
  const T = ctx.text || WHITEBOARD_TEXT;
  const opts = ctx.opts || {};
  const board = createBoard(opts.seed ?? 1);
  const reduced = !!ctx.reducedMotion;

  const surf = ctx.surface({ w: 320, h: 200, hRange: [115, 350], className: 'wb-canvas', label: T.title });
  const say = createSay({ who: T.speaker, look: 'researcher', text: T.lines.intro });
  const question = el('p', { class: 'wb-question' });
  const progress = el('p', { class: 'wb-progress', text: fmt(T.progress, { n: 0 }) });
  const cardRow = el('div', { class: 'wb-cards', role: 'group' });
  ctx.body.append(el('div', { class: 'mg-stack wb' }, surf.stage, progress, say.el, question, cardRow));
  ctx.body.classList.add('is-ui');

  const st = { progress: {}, asking: null };
  surf.draw = () => drawBoard(surf, st);
  whenFonts(surf.draw);
  const animating = new Set();
  let cursor = 0, busy = false, dirty = true;
  let finish;
  const done = new Promise((res) => { finish = res; });
  const onAbort = () => finish({ won: false, score: 0 });
  ctx.signal.addEventListener('abort', onAbort, { once: true });

  const cards = [0, 1, 2].map((i) => {
    const b = el('button', {
      type: 'button', class: 'wb-card mg-key',
      onpointerdown: (e) => e.stopPropagation(),
      onclick: (e) => { e.stopPropagation(); cursor = i; paintCursor(); pick(i); },
      onfocus: () => { cursor = i; paintCursor(); },
    });
    cardRow.append(b);
    return b;
  });

  function paintCursor() { cards.forEach((c, i) => c.classList.toggle('is-cursor', i === cursor)); }
  function lineFor(line) { say.set(line); }
  function showQuestion() {
    const q = currentQuestion(board);
    st.asking = q ? q.attacker : null;
    dirty = true;
    if (!q) { question.textContent = ''; cardRow.hidden = true; return; }
    question.textContent = fmt(T.question, { a: q.attacker, verb: T.verbs[q.attacker] });
    q.choices.forEach((t, i) => {
      cards[i].textContent = t;
      cards[i].setAttribute('aria-label', fmt(T.cardLabel, { t }));
      cards[i].classList.remove('is-wrong');
    });
    paintCursor();
  }

  async function pick(i) {
    if (busy || board.done) return;
    const q = currentQuestion(board);
    if (!q) return;
    const choice = q.choices[i];
    busy = true;
    const { correct } = answer(board, choice);
    try {
      if (correct) {
        ctx.audio?.play?.('confirm');
        ctx.setStatus(fmt(T.right, { a: q.attacker, verb: T.verbs[q.attacker], b: q.answer }), 'good');
        st.progress[q.attacker] = reduced ? 1 : 0.01;
        if (!reduced) animating.add(q.attacker);
        progress.textContent = fmt(T.progress, { n: board.drawn.size });
        st.asking = null; dirty = true;
        await ctx.sleep(reduced ? 250 : 550);
        const k = triangleOf(q.attacker);
        if (triangleDone(board, k)) {
          lineFor(k === 0 ? T.lines.tri1 : T.lines.tri2);
          await ctx.sleep(reduced ? 600 : 900);
        }
      } else {
        ctx.audio?.play?.('back');
        ctx.attempts.fail();
        cards[i].classList.add('is-wrong');
        ctx.setStatus(fmt(T.wrong, { a: q.attacker, verbBase: T.verbBase[q.attacker], b: choice }), 'bad');
        await ctx.sleep(reduced ? 500 : 900);
      }
    } catch { return; } // aborted
    busy = false;
    if (board.done) { complete().catch(() => {}); return; }
    showQuestion();
  }

  async function complete() {
    cardRow.hidden = true;
    question.textContent = '';
    ctx.attempts.succeed();
    ctx.setStatus(T.done, 'good');
    lineFor(T.lines.outro);
    await ctx.sleep(reduced ? 1200 : 1800);
    lineFor(T.lines.soul);
    progress.textContent = 'SOUL > ALL (never resisted)';
    await ctx.sleep(reduced ? 1400 : 2000);
    finish({ won: true, score: scoreFor(board.wrong) });
  }

  const offDir = ctx.onDir((d) => {
    if (busy || board.done) return;
    if (d === 'left') cursor = (cursor + 2) % 3;
    else if (d === 'right') cursor = (cursor + 1) % 3;
    else return;
    ctx.audio?.play?.('select');
    paintCursor();
  });
  const offPress = ctx.onPress(() => pick(cursor));
  const offHint = ctx.onHint(() => { lineFor(T.lines.tri1); });

  let last = 0;
  const offTick = ctx.onTick((now) => {
    const dt = last ? Math.min(50, now - last) : 16;
    last = now;
    if (animating.size) {
      for (const t of animating) {
        st.progress[t] = Math.min(1, st.progress[t] + dt / 380);
        if (st.progress[t] >= 1) animating.delete(t);
      }
      dirty = true;
    }
    if (dirty) { surf.draw(); dirty = false; }
  });

  showQuestion();

  try {
    return await done;
  } finally {
    offDir(); offPress(); offHint(); offTick();
    ctx.signal.removeEventListener('abort', onAbort);
  }
}
