// ═══════════════════════════════════════════════
// THE RAMPART GATE (Chapter 2, Québec City) — the
// Gate Tout blocks the old city gate. Three rounds:
// he says a line, Youssef picks one of three things
// to say back. Right → next round; wrong → the tout
// reacts, it is a fail, and the whole exchange starts
// again from round one (with the options reshuffled).
// Pure: ROUNDS, roundOptions(i, seed), isRight(i, t),
// createGate() / answerGate(state, t), solve().
// ═══════════════════════════════════════════════

import { el } from '../ui/dom.js';
import { fmt } from './frame.js';
import { seededRng } from '../game/battle.js';
import { PHRASES_TEXT } from '../../data/story/minigames.js';

export const meta = { id: 'phrases', title: PHRASES_TEXT.title };
export const TEXT = PHRASES_TEXT;

export const ROUNDS = Object.freeze(PHRASES_TEXT.rounds.map((r) => Object.freeze({ tout: r.tout, answer: r.answer, wrong: Object.freeze(r.wrong.slice()) })));

/** The three things Youssef could say in round i, shuffled deterministically by seed. */
export function roundOptions(i, seed = 1, rounds = ROUNDS) {
  const r = rounds[i];
  if (!r) return [];
  const opts = [r.answer, ...r.wrong];
  const rng = seededRng(((seed | 0) * 7919 + (i + 1) * 104729) >>> 0);
  for (let k = opts.length - 1; k > 0; k--) {
    const j = Math.floor(rng() * (k + 1));
    [opts[k], opts[j]] = [opts[j], opts[k]];
  }
  return opts;
}

/** Is `text` the right thing to say in round i? */
export const isRight = (i, text, rounds = ROUNDS) => !!rounds[i] && rounds[i].answer === text;

/** A fresh exchange at the gate. */
export const createGate = (rounds = ROUNDS) => ({ round: 0, done: false, fails: 0, total: rounds.length, rounds });

/**
 * Say `text` in the current round. Mutates and returns the outcome:
 * { ok, round (the round you are now on), done, reaction (the tout's line on a wrong answer, else null) }.
 * A wrong answer sends the exchange back to round 0.
 */
export function answerGate(state, text, reactions = PHRASES_TEXT.reactions) {
  if (state.done) return { ok: false, round: state.round, done: true, reaction: null };
  if (isRight(state.round, text, state.rounds)) {
    state.round++;
    if (state.round >= state.total) state.done = true;
    return { ok: true, round: state.round, done: state.done, reaction: null };
  }
  state.fails++;
  state.round = 0;
  return { ok: false, round: 0, done: false, reaction: reactions[text] ?? null };
}

export function solve({ seed = 1 } = {}) {
  const g = createGate();
  const said = [];
  while (!g.done) {
    const pick = roundOptions(g.round, seed).find((t) => isRight(g.round, t));
    said.push(pick);
    if (!answerGate(g, pick).ok) break;
  }
  return { won: g.done && g.fails === 0, said, score: 100 };
}

// ── the tout's portrait (16×16 pixels on a tiny canvas) ──
const FACE = {
  skin: '#e0a878', shade: '#b97f55', cap: '#2f4a8a', capTop: '#4a6ac0', coat: '#c03a32', coatDark: '#8a2622',
  eye: '#1a1208', mouth: '#6a2a1a', map: '#f2e6c4', mapLine: '#3a7a4a', brow: '#4a2a14',
};
function drawTout(g, mood, blink) {
  const p = (c, x, y, w = 1, h = 1) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  g.clearRect(0, 0, 16, 16);
  // cap with a brim
  p(FACE.cap, 4, 1, 8, 3); p(FACE.capTop, 5, 1, 6, 1); p(FACE.cap, 3, 4, 11, 1);
  // face
  p(FACE.skin, 4, 5, 8, 6); p(FACE.shade, 4, 10, 8, 1);
  // eyes / brows by mood
  if (blink) { p(FACE.eye, 5, 7, 2, 1); p(FACE.eye, 9, 7, 2, 1); }
  else { p(FACE.eye, 6, 6, 1, 2); p(FACE.eye, 9, 6, 1, 2); }
  if (mood === 'cross') { p(FACE.brow, 5, 5, 2, 1); p(FACE.brow, 7, 5, 1, 1); p(FACE.brow, 8, 5, 1, 1); p(FACE.brow, 9, 5, 2, 1); }
  if (mood === 'shock') { p(FACE.mouth, 7, 8, 2, 2); }
  else if (mood === 'cross') { p(FACE.mouth, 6, 9, 4, 1); }
  else { p(FACE.mouth, 6, 9, 3, 1); p(FACE.mouth, 9, 8, 1, 1); } // smug half-smile
  // coat + the map he is selling
  p(FACE.coat, 3, 11, 10, 5); p(FACE.coatDark, 7, 11, 2, 5);
  p(FACE.map, 10, 10, 5, 5); p(FACE.mapLine, 11, 11, 3, 1); p(FACE.mapLine, 12, 12, 1, 2);
}

/**
 * ctx.opts: { seed = 1 }
 * Resolves { won: true, score } once all three rounds are said right in a row.
 */
export async function run(ctx) {
  const T = ctx.text || PHRASES_TEXT;
  const opts = ctx.opts || {};
  const baseSeed = opts.seed ?? 1;
  const reduced = !!ctx.reducedMotion;
  const rounds = Array.isArray(T.rounds) && T.rounds.length ? T.rounds : ROUNDS;
  const reactions = T.reactions || PHRASES_TEXT.reactions;
  const state = createGate(rounds);

  let tries = 0, cursor = 0, busy = false, options = [];
  let finish;
  const done = new Promise((res) => { finish = res; });
  const onAbort = () => finish({ won: false, score: 0 });
  ctx.signal.addEventListener('abort', onAbort, { once: true });

  const face = el('canvas', { class: 'ph-face', width: 16, height: 16, 'aria-hidden': 'true' });
  const emote = el('span', { class: 'ph-emote px', 'aria-hidden': 'true' });
  const who = el('span', { class: 'ph-who px', text: T.speaker });
  const line = el('span', { class: 'ph-line' });
  const bubble = el('div', { class: 'ph-bubble', 'aria-live': 'polite' }, who, line);
  const tout = el('div', { class: 'ph-tout' }, el('div', { class: 'ph-portrait' }, face, emote), bubble);
  const progress = el('p', { class: 'ph-progress px' });
  const list = el('div', { class: 'ph-options', role: 'group', 'aria-label': T.speaker });
  const pips = el('span', { class: 'ph-pips', 'aria-hidden': 'true' }, [0, 1, 2].map(() => el('span', { class: 'ph-pip' })));
  // taps on the play area are handled by the buttons; never let them reach the frame's "A"
  const stack = el('div', { class: 'mg-stack ph', onpointerdown: (e) => e.stopPropagation() },
    el('div', { class: 'ph-gate', 'aria-hidden': 'true' }), tout, el('div', { class: 'ph-bar' }, progress, pips), list);
  ctx.body.append(stack);
  ctx.body.classList.add('is-ui');

  const g = face.getContext('2d');
  let mood = 'smug', blinking = false, nextBlink = 0, blinkN = 0;
  drawTout(g, mood, false);
  // an occasional blink, the only idle animation
  const offTick = ctx.onTick((now) => {
    if (!nextBlink) nextBlink = now + 1800;
    if (now >= nextBlink + 140) nextBlink = now + 2200 + (blinkN++ % 3) * 700;
    const blink = now >= nextBlink;
    if (blink !== blinking) { blinking = blink; drawTout(g, mood, blink); }
  });
  const setMood = (m) => { mood = m; drawTout(g, mood, false); };

  function say(text, cls = '') {
    line.textContent = text;
    bubble.classList.remove('is-wrong', 'is-right', 'is-you');
    if (cls) { void bubble.offsetWidth; bubble.classList.add(cls); }
  }
  function paintProgress() {
    progress.textContent = fmt(T.progress, { n: state.round });
    pips.querySelectorAll('.ph-pip').forEach((p, i) => p.classList.toggle('is-on', i < state.round));
  }
  function paintCursor() {
    [...list.children].forEach((b, i) => b.classList.toggle('is-cursor', i === cursor));
  }
  function showRound() {
    const r = rounds[state.round];
    say(r.tout);
    options = roundOptions(state.round, baseSeed * 13 + tries, rounds);
    cursor = 0;
    list.replaceChildren(...options.map((t, i) => el('button', {
      type: 'button', class: 'ph-opt', 'aria-label': fmt(T.optionLabel, { t }),
      onclick: (e) => { e.stopPropagation(); cursor = i; paintCursor(); pick(i).catch(() => {}); },
      onfocus: () => { cursor = i; paintCursor(); },
    }, el('span', { class: 'ph-opt-n px', text: String(i + 1) }), el('span', { class: 'ph-opt-t', text: t }))));
    paintCursor();
    paintProgress();
  }
  function lock(on) {
    busy = on;
    list.classList.toggle('is-busy', on);
    [...list.children].forEach((b) => { b.disabled = on; });
  }

  async function pick(i) {
    if (busy || !options[i]) return;
    const text = options[i];
    lock(true);
    list.children[i]?.classList.add('is-said');
    ctx.audio?.play?.('select');
    const res = answerGate(state, text, reactions);
    if (res.ok) {
      paintProgress();
      setMood('shock');
      emote.textContent = '!';
      emote.className = 'ph-emote px is-on';
      say(T.right, 'is-right');
      ctx.setStatus(T.right);
      if (res.done) {
        ctx.attempts.succeed();
        ctx.audio?.play?.('confirm');
        await ctx.sleep(reduced ? 500 : 800);
        setMood('cross');
        emote.className = 'ph-emote px';
        say(T.done);
        ctx.setStatus(T.done);
        stack.classList.add('is-open-gate');
        await ctx.sleep(2000);
        finish({ won: true, score: Math.max(0, 100 - state.fails * 20) });
        return;
      }
      await ctx.sleep(reduced ? 700 : 1000);
      setMood('smug');
      emote.className = 'ph-emote px';
      showRound();
      lock(false);
      return;
    }
    tries++;
    ctx.attempts.fail();
    ctx.audio?.play?.('back');
    list.children[i]?.classList.add('is-wrong');
    setMood('cross');
    emote.textContent = '#';
    emote.className = 'ph-emote px is-on is-cross';
    say(res.reaction || T.restart, 'is-wrong');
    ctx.setStatus(T.restart);
    paintProgress();
    await ctx.sleep(reduced ? 1900 : 2300);
    setMood('smug');
    emote.className = 'ph-emote px';
    showRound();
    lock(false);
  }

  const offDir = ctx.onDir((d) => {
    if (busy || !options.length) return;
    if (d === 'up' || d === 'left') cursor = (cursor + options.length - 1) % options.length;
    else cursor = (cursor + 1) % options.length;
    ctx.audio?.play?.('select');
    paintCursor();
  });
  const offPress = ctx.onPress(() => { pick(cursor).catch(() => {}); });

  showRound();

  try {
    return await done;
  } finally {
    offDir(); offPress(); offTick();
    ctx.signal.removeEventListener('abort', onAbort);
  }
}
