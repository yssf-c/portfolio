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
import { fmt } from './frame.js';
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

// ── board drawing (320×240 canvas, scaled crisply) ──
const W = 320, H = 240;
const INK = { WAVE: '#2f6fd6', GRIT: '#a5622b', GEAR: '#5b6472', SPEED: '#d8a420', GRAPH: '#2f9a55', DELAY: '#8a4fc2' };
const VERTS = [
  [[82, 42], [130, 150], [34, 150]],
  [[238, 42], [286, 150], [190, 150]],
];
const FONT = '8px "Press Start 2P", monospace';

function arrowPts(k, i) {
  const a = VERTS[k][i], b = VERTS[k][(i + 1) % 3];
  const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy);
  const ux = dx / len, uy = dy / len, pad = 18;
  return { x0: a[0] + ux * pad, y0: a[1] + uy * pad, x1: b[0] - ux * pad, y1: b[1] - uy * pad, ux, uy };
}

function drawBoard(g, st) {
  g.fillStyle = '#d9dde3'; g.fillRect(0, 0, W, H);           // frame
  g.fillStyle = '#f7f8f4'; g.fillRect(6, 6, W - 12, H - 30); // white board
  g.fillStyle = '#c4c8cf'; g.fillRect(6, H - 24, W - 12, 4);  // tray
  g.fillStyle = '#2f6fd6'; g.fillRect(40, H - 27, 14, 4);
  g.fillStyle = '#c0392b'; g.fillRect(60, H - 27, 14, 4);
  g.fillStyle = '#eceee8'; g.fillRect(160, 14, 1, H - 46);    // fold between the faces
  g.font = FONT; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let k = 0; k < 2; k++) {
    // faint pencil triangle
    g.strokeStyle = '#d6d9dd'; g.lineWidth = 1;
    g.beginPath();
    for (let i = 0; i < 3; i++) { const [x, y] = VERTS[k][i]; if (i) g.lineTo(x, y); else g.moveTo(x, y); }
    g.closePath(); g.stroke();
    for (let i = 0; i < 3; i++) {
      const type = TRIANGLES[k][i];
      const p = st.progress[type] || 0;
      const isQ = st.asking === type;
      if (p > 0) {
        const a = arrowPts(k, i);
        const ex = a.x0 + (a.x1 - a.x0) * p, ey = a.y0 + (a.y1 - a.y0) * p;
        g.strokeStyle = INK[type]; g.lineWidth = 3; g.lineCap = 'round';
        g.beginPath(); g.moveTo(a.x0, a.y0); g.lineTo(ex, ey); g.stroke();
        if (p >= 1) {
          g.fillStyle = INK[type];
          g.beginPath();
          g.moveTo(a.x1 + a.ux * 2, a.y1 + a.uy * 2);
          g.lineTo(a.x1 - a.ux * 9 - a.uy * 6, a.y1 - a.uy * 9 + a.ux * 6);
          g.lineTo(a.x1 - a.ux * 9 + a.uy * 6, a.y1 - a.uy * 9 - a.ux * 6);
          g.closePath(); g.fill();
        }
      } else if (isQ && st.blink) {
        const a = arrowPts(k, i);
        g.strokeStyle = '#9aa1ab'; g.lineWidth = 1; g.setLineDash([3, 4]);
        g.beginPath(); g.moveTo(a.x0, a.y0); g.lineTo(a.x0 + (a.x1 - a.x0) * 0.5, a.y0 + (a.y1 - a.y0) * 0.5); g.stroke();
        g.setLineDash([]);
      }
    }
    for (let i = 0; i < 3; i++) {
      const type = TRIANGLES[k][i];
      const [x, y] = VERTS[k][i];
      const hot = st.asking === type;
      g.fillStyle = hot ? '#fff2b8' : '#f7f8f4';
      g.fillRect(x - 25, y - 9, 50, 18);
      g.strokeStyle = INK[type]; g.lineWidth = hot ? 2 : 1;
      g.strokeRect(x - 24.5, y - 8.5, 49, 17);
      g.fillStyle = INK[type];
      g.fillText(type, x, y + 1);
    }
  }
  if (st.soul) {
    g.fillStyle = '#c0392b';
    g.fillText('SOUL > ALL', W / 2, 186);
    g.fillStyle = '#7a808a';
    g.fillText('(never resisted)', W / 2, 200);
  } else {
    g.fillStyle = '#7a808a';
    g.fillText(st.label, W / 2, 192);
  }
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

  const canvas = el('canvas', { class: 'mg-canvas wb-canvas', width: W, height: H, role: 'img', 'aria-label': T.title });
  const sayWho = el('span', { class: 'mg-say-who px', text: T.speaker });
  const sayLine = el('span', { class: 'mg-say-line', text: T.lines.intro });
  const say = el('p', { class: 'mg-say', 'aria-live': 'polite' }, sayWho, sayLine);
  const question = el('p', { class: 'wb-question px' });
  const cardRow = el('div', { class: 'wb-cards', role: 'group' });
  ctx.body.append(el('div', { class: 'mg-stack' }, canvas, say, question, cardRow));
  ctx.body.classList.add('is-ui');
  const g = canvas.getContext('2d');

  const st = { progress: {}, asking: null, blink: true, soul: false, label: fmt(T.progress, { n: 0 }) };
  const animating = new Set();
  let cursor = 0, busy = false, dirty = true, lastBlink = 0;
  let finish;
  const done = new Promise((res) => { finish = res; });
  const onAbort = () => finish({ won: false, score: 0 });
  ctx.signal.addEventListener('abort', onAbort, { once: true });

  const cards = [0, 1, 2].map((i) => {
    const b = el('button', {
      type: 'button', class: 'wb-card px',
      onpointerdown: (e) => e.stopPropagation(),
      onclick: (e) => { e.stopPropagation(); cursor = i; paintCursor(); pick(i); },
      onfocus: () => { cursor = i; paintCursor(); },
    });
    cardRow.append(b);
    return b;
  });

  function paintCursor() { cards.forEach((c, i) => c.classList.toggle('is-cursor', i === cursor)); }
  function lineFor(line) { sayLine.textContent = line; }
  function showQuestion() {
    const q = currentQuestion(board);
    st.asking = q ? q.attacker : null;
    dirty = true;
    if (!q) { question.textContent = ''; cardRow.hidden = true; return; }
    question.textContent = fmt(T.question, { a: q.attacker, verb: T.verbs[q.attacker] });
    q.choices.forEach((t, i) => {
      cards[i].textContent = t;
      cards[i].style.setProperty('--ink', INK[t]);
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
        ctx.setStatus(fmt(T.right, { a: q.attacker, verb: T.verbs[q.attacker], b: q.answer }));
        st.progress[q.attacker] = reduced ? 1 : 0.01;
        if (!reduced) animating.add(q.attacker);
        st.label = fmt(T.progress, { n: board.drawn.size });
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
        ctx.setStatus(fmt(T.wrong, { a: q.attacker, verbBase: T.verbBase[q.attacker], b: choice }));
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
    ctx.setStatus(T.done);
    lineFor(T.lines.outro);
    await ctx.sleep(reduced ? 1200 : 1800);
    lineFor(T.lines.soul);
    st.soul = true; dirty = true;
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
    if (!reduced && st.asking && now - lastBlink > 450) { st.blink = !st.blink; lastBlink = now; dirty = true; }
    if (dirty) { drawBoard(g, st); dirty = false; }
  });

  showQuestion();
  drawBoard(g, st);
  document.fonts?.load?.(FONT).then(() => { dirty = true; }, () => {});

  try {
    return await done;
  } finally {
    offDir(); offPress(); offHint(); offTick();
    ctx.signal.removeEventListener('abort', onAbort);
  }
}
