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
import { contact, loadArt, rng, rr, oval } from './boardkit-b.js';
import { fmt, createSay } from './frame.js';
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

// Québec's copper-roofed gate, stone voussoirs and autumn maples.
function drawGate(surf, art, open) {
  const g = surf.begin(), { h, w } = surf;
  const random = rng(77);
  const base = h - 22, spring = base - 45;
  g.fillStyle = '#B5DDE4'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#E4C49D'; g.fillRect(0, base - 14, w, 36);
  for (const x of [15, 140, 194, 306]) {
    g.fillStyle = '#794C3C'; g.fillRect(x - 3, base - 78, 6, 68);
    for (let i = 0; i < 32; i++) {
      const y = random() * 40;
      oval(g, x + random() * 54 - 27, base - 94 + y, 8 + random() * 9, 12);
      g.fillStyle = y < 15 ? '#F7B846' : y < 28 ? '#D96B35' : '#AC4934'; g.fill();
    }
  }
  function masonry(x, y, width, height) {
    g.save(); g.beginPath(); g.rect(x, y, width, height); g.clip();
    g.fillStyle = '#846E66'; g.fillRect(x, y, width, height);
    for (let j = 0; j < height / 10; j++) {
      for (let i = j % 2 ? -12 : 0; i < width; i += 24) {
        g.fillStyle = ['#CFAC8D', '#DABA9D', '#C29D84', '#D5B698'][Math.floor(random() * 4)];
        rr(g, x + i, y + j * 10, 23.3, 9.4, 1); g.fill();
      }
    }
    g.restore();
  }
  g.save();
  g.beginPath(); g.rect(0, 0, w, h); g.moveTo(115, base); g.lineTo(115, spring);
  g.arc(160, spring, 45, Math.PI, 2 * Math.PI); g.lineTo(205, base); g.closePath();
  g.clip('evenodd');
  masonry(0, base - 108, w, 108);
  for (let x = 0; x < w; x += 28) masonry(x, base - 118, 17, 10);
  g.restore();
  g.strokeStyle = '#725954'; g.lineWidth = 6;
  g.beginPath(); g.moveTo(115, base); g.lineTo(115, spring);
  g.arc(160, spring, 45, Math.PI, 2 * Math.PI); g.lineTo(205, base); g.stroke();
  g.lineWidth = 12;
  for (let i = 0; i < 17; i++) {
    g.strokeStyle = i === 8 ? '#F8D9A4' : i % 2 ? '#CEAF90' : '#E7CCA6';
    g.beginPath(); g.arc(160, spring, 53, Math.PI * (1 + i / 17), Math.PI * (1 + (i + 0.95) / 17)); g.stroke();
  }
  for (const x of [69, 251]) {
    masonry(x - 30, base - 126, 60, 130);
    g.fillStyle = '#906E5B'; g.fillRect(x - 32, base - 124, 64, 5);
    g.fillStyle = '#397975'; g.beginPath(); g.moveTo(x - 36, base - 124);
    g.lineTo(x, base - 180); g.lineTo(x + 36, base - 124); g.fill();
    g.fillStyle = '#235359'; g.beginPath(); g.moveTo(x, base - 180);
    g.lineTo(x + 36, base - 124); g.lineTo(x + 12, base - 124); g.fill();
    rr(g, x - 5, base - 92, 10, 32, 5); g.fillStyle = '#423F44'; g.fill();
  }
  for (let i = 0; i < 45; i++) {
    const x = random() * w;
    oval(g, x, base + random() * 22, 3, 1.2, random() - 0.5);
    g.fillStyle = i % 3 ? '#BE906C' : '#C65E32'; g.fill();
  }
  for (const [key, dir, x] of [['youssef', 'right', 120], ['tout', 'left', open ? 224 : 174]]) {
    contact(g, x, base + 10, 18, 5);
    art?.figure(g, key, dir, 0, x, base + 10, 78, surf.dpr * surf.scale);
  }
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

  const surf = ctx.surface({ w: 320, h: 175, hRange: [120, 244], className: 'ph-scene', label: T.title });
  const say = createSay({ who: T.speaker, look: 'tout' });
  say.line.classList.add('ph-line');
  const list = el('div', { class: 'ph-options', role: 'group', 'aria-label': T.speaker });
  const stack = el('div', { class: 'mg-stack ph', onpointerdown: (e) => e.stopPropagation() }, surf.stage, say.el, list);
  ctx.body.append(stack);
  ctx.body.classList.add('is-ui');
  let art, open = false;
  surf.draw = () => drawGate(surf, art, open);
  loadArt().then((a) => { art = a; surf.draw(); });

  function paintProgress(tone = '') {
    ctx.setStatus(fmt(T.progress, { n: state.round }), tone);
  }
  function paintCursor() {
    [...list.children].forEach((b, i) => b.classList.toggle('is-cursor', i === cursor));
  }
  function showRound() {
    const r = rounds[state.round];
    say.set(r.tout);
    say.face('tout', 'smirk');
    options = roundOptions(state.round, baseSeed * 13 + tries, rounds);
    cursor = 0;
    list.replaceChildren(...options.map((t, i) => el('button', {
      type: 'button', class: 'ph-opt mg-key', 'aria-label': fmt(T.optionLabel, { t }),
      onclick: (e) => { e.stopPropagation(); cursor = i; paintCursor(); pick(i).catch(() => {}); },
      onfocus: () => { cursor = i; paintCursor(); },
    }, el('span', { class: 'ph-opt-t', text: t }))));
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
      paintProgress('good');
      say.face('tout', 'worry');
      say.set(T.right);
      if (res.done) {
        ctx.attempts.succeed();
        ctx.audio?.play?.('confirm');
        await ctx.sleep(reduced ? 500 : 800);
        say.face('tout', 'flat');
        say.set(T.done);
        open = true;
        surf.draw();
        await ctx.sleep(2000);
        finish({ won: true, score: Math.max(0, 100 - state.fails * 20) });
        return;
      }
      await ctx.sleep(reduced ? 700 : 1000);
      showRound();
      lock(false);
      return;
    }
    tries++;
    ctx.attempts.fail();
    ctx.audio?.play?.('back');
    list.children[i]?.classList.add('is-wrong');
    say.face('tout', 'focus');
    say.set(res.reaction || T.restart);
    ctx.setStatus(res.reaction ? T.restart : fmt(T.progress, { n: 0 }), 'bad');
    await ctx.sleep(reduced ? 1900 : 2300);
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
    offDir(); offPress();
    ctx.signal.removeEventListener('abort', onAbort);
  }
}
