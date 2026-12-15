// ═══════════════════════════════════════════════
// DUEL — GBA-style battle screen, two modes:
//
// run()    the scripted story battle:
//          YOUSSEF vs RIVAL FATE (SUMMER '26 GUARDIAN).
//   Turn 1  player picks a move → strong hit (the
//           4 earned Arc moves when `moves` is passed)
//   Turn 2  RIVAL FATE uses ACHILLES SNAP → crit,
//           HP 100 → 15, status INJURED
//   Turn 3  player picks a gritty move → the heel
//           gives out → blackout → resolves 'injured'
//
// battle() a real, playable turn-based battle against
//          an Arc boss / rival / wild foe. The rules (types,
//          effects, statuses, phases, foe AI) live in the pure
//          game/battle.js; battle() animates its events →
//          resolves { outcome, remainingHp, turns, opener, typeUsage }.
//
// Built only with el()/clear() — text via textContent. Every
// beat advances on Space/Enter/click after a tiny
// guard, action lines auto-advance, Escape never
// soft-locks, and a polite live region (inside the
// modal, so it's never inert) announces each line once.
// Every timer lives in one cancellable set (no rAF loop).
// ═══════════════════════════════════════════════

import { el, clear } from './dom.js';
import {
  makeDuelBackdropHi, makeYoussefBackSpriteHi, makeRivalSpriteHi,
  makeDuelistSpriteHi, makeTrainerBattleSpriteHi, resolveDuelVenue,
} from '../game/pixelart.js';
import { TURN_TEXT } from '../../data/story/foes.js';
import { VEIL_TEXT } from '../../data/story/ch4.js';
import { BOOT_BATTLE_TEXT as BOOT } from '../../data/story/ch6.js';
import {
  normalizeMove, createBattle, startEvents, resolveTurn, availableMoves, playerLocked, lucidReady, lucidPeek,
  battleOver, battleResult, scaleFoe,
} from '../game/battle.js';

const GUARD_MS = 180;       // a held key from the overworld can't skip frame 1
const SHUTTER_MS = 420;     // battle-flash intro length
const CHAR_MS = 18;         // typewriter speed
const CLOSE_MS = 420;       // final fade before resolving
const HP_TICK_MS = 33;      // HP drain step
const INTRO_MS = 760;       // slide-in (0.5s) + HUD fade (0.35s + 0.35s delay) + slack
const CANCEL = Symbol('duel-cancel');

const KEY_LEFT = ['ArrowLeft', 'KeyA'];
const KEY_RIGHT = ['ArrowRight', 'KeyD'];
const KEY_UP = ['ArrowUp', 'KeyW'];
const KEY_DOWN = ['ArrowDown', 'KeyS'];
const KEY_CONFIRM = ['Space', 'Enter', 'NumpadEnter', 'KeyZ', 'KeyE'];
const KEY_CANCEL = ['Escape', 'KeyX'];

const FOE = { name: 'RIVAL FATE', level: 26, sub: "SUMMER '26" };

// Turn 1: confident pre-trip moves. Escape moves the cursor to `cautious`
// (a second press picks it), so it never commits a move by accident.
const MOVES_T1 = [
  { id: 'flight', label: 'BOOK FLIGHT', type: 'AIR', line: (c) => `Ticket confirmed. Window seat, straight through to ${c}.` },
  { id: 'gear', label: 'PACK A7III', type: 'GEAR', line: () => `Batteries full, lens clean, strap over the shoulder.` },
  { id: 'route', label: 'PLOT ROUTE', type: 'GRAPH', line: () => `Seven stops on the list. Every train timed to the minute.` },
  { id: 'sprint', label: 'SPRINT AHEAD', type: 'SPEED', line: () => `First step off the baseline. Clean, fast, effortless.` },
];
const CAUTIOUS_T1 = 2;
const FRAME_MS = 400;       // the foe's two-frame idle flicker

// Turn 3: injured moves — none of them can win this one.
const MOVES_T3 = [
  { id: 'push', label: 'PUSH THROUGH', type: 'GRIT', tried: (n) => `${n} tries to push off…` },
  { id: 'stand', label: 'TRY TO STAND', type: 'GRIT', tried: (n) => `${n} tries to stand…` },
  { id: 'help', label: 'CALL FOR HELP', type: 'SOS', tried: (n) => `${n} calls out, tries one step…` },
  { id: 'defer', label: "DEFER TO '27", type: 'PLAN', tried: (n) => `${n} tests the foot once more…` },
];
const CAUTIOUS_T3 = 3;

// ── battle() presentation (the maths lives in game/battle.js) ──
const HEAVY_FRAC = 0.22;    // a hit this big (of max HP) shakes the screen
const NO_PP_LINE = 'No uses left for this battle!';
const RED_TAPE_LINE = 'RED TAPE! The same move twice in a row? Denied.';
// Type-triangle reactions, taken in turn so a long fight never repeats one back to back
const STRONG_LINES = ['Clean read! Right through the opening!', 'Caught them off-balance!', 'Right on the seam!'];
const WEAK_LINES = ['They saw it coming. Barely a dent.', 'Didn\'t stick. Wrong match-up.', 'Shrugged off.'];
const EFFECT_NOTE = {
  dazzle: 'Dazzles the foe: 45% chance its next attack misses!',
  boost: 'Powers up your next attack ×1.35!',
  pierce: 'Ignores guard and hits extra hard!',
  guard: 'Halves the next hit you take!',
};
const INFLICT_NOTE = {
  delayed: 'Inflicts DELAYED: the foe\'s moves land a turn late.',
  jetlag: 'Inflicts JET-LAG: foe attacks −25% for 2 turns.',
  redtape: 'Inflicts RED TAPE: no same move twice in a row.',
};
const STATUS_TAG = {
  boost: ['ATK+', 'buff'], guard: ['GUARD', 'guard'], dazed: ['DAZED', 'daze'],
  delayed: ['DELAYED', 'delayed'], jetlag: ['JET-LAG', 'jetlag'], redtape: ['RED TAPE', 'redtape'], regen: ['REGEN', 'regen'],
  veil: ['VEIL', 'guard'],
};
const EFF_HINT = { strong: '▲ STRONG', weak: '▼ WEAK', decoy: '✕ DECOY', sees: '◎ SEES TRUE' };
// Used when battle() is called without moves / a foe without moves
const DEFAULT_BATTLE_MOVES = [
  { id: 'stride', label: 'QUICK STRIDE', type: 'SPEED', power: 24 },
  { id: 'flash', label: 'A7III FLASH', type: 'GEAR', power: 14, effect: 'dazzle' },
  { id: 'route', label: 'PLOT ROUTE', type: 'GRAPH', effect: 'boost' },
  { id: 'snack', label: 'TRAIL SNACK', type: 'SOUL', heal: 25 },
];

// ── Fallback pixel sprites (drawn on a canvas, never markup) ──
const PALETTE = {
  K: '#14101e', P: '#5a3a8a', Q: '#3e2866', R: '#ff4a3a', G: '#f2c23e',
  S: '#e8b48a', C: '#d8483c', B: '#3a6ad0', N: '#24304a', T: '#2f8a7a', O: '#d08a1c',
};
// RIVAL FATE: a hooded spectre with burning eyes and a golden hourglass
const FATE_PX = [
  '.....KKKKKK.....',
  '....KPPPPPPK....',
  '...KPPPPPPPPK...',
  '..KPPKKKKKKPPK..',
  '..KPKKKKKKKKPK..',
  '..KPKRKKKKRKPK..',
  '..KPKKKKKKKKPK..',
  '..KQPKKKKKKPQK..',
  '.KQPPPPPPPPPPQK.',
  '.KQPPGGPPGGPPQK.',
  'KQPPPPGGGGPPPPQK',
  'KQPPPPPGGPPPPPQK',
  'KQPPPPGGGGPPPPQK',
  '.KQPPGGPPGGPPQK.',
  '..KQKQKQQKQKQK..',
  '...K.K.KK.K.K...',
];
// YOUSSEF fallback: a tiny capped trainer
const TRAINER_PX = [
  '...KKKK...',
  '..KCCCCK..',
  '.KCCCCCCK.',
  '.KKKKKKKK.',
  '..KSSSSK..',
  '..KSKKSK..',
  '..KSSSSK..',
  '.KKBBBBKK.',
  'KSKBBBBKSK',
  'KSKBBBBKSK',
  '.KKBBBBKK.',
  '..KNNNNK..',
  '..KNKKNK..',
  '.KKK..KKK.',
];
// Arc boss / rival fallback: a teal-capped trainer in an orange jacket
const RIVAL_PX = [
  '...KKKK...',
  '..KTTTTK..',
  '.KTTTTTTK.',
  'KKKKKKKKK.',
  '..KSSSSK..',
  '..KSKKSK..',
  '..KSSSSK..',
  '.KKOOOOKK.',
  'KSKOOOOKSK',
  'KSKOOOOKSK',
  '.KKOOOOKK.',
  '..KNNNNK..',
  '..KNKKNK..',
  '.KKK..KKK.',
];

function pixelCanvas(rows, cls) {
  const c = el('canvas', { class: cls, width: rows[0].length, height: rows.length, 'aria-hidden': 'true' });
  const g = c.getContext ? c.getContext('2d') : null;
  if (g) {
    rows.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        const col = PALETTE[row[x]];
        if (!col) continue;
        g.fillStyle = col;
        g.fillRect(x, y, 1, 1);
      }
    });
  }
  return c;
}

/** Copy a caller's sprite into our own canvas (so we never steal their node). */
function spriteFrom(src, fallback, cls) {
  const w = src && (src.width || src.naturalWidth || 0);
  const h = src && (src.height || src.naturalHeight || 0);
  if (w > 0 && h > 0) {
    const c = el('canvas', { class: cls, width: w, height: h, 'aria-hidden': 'true' });
    try {
      const g = c.getContext('2d');
      if (g) {
        g.imageSmoothingEnabled = false;
        g.drawImage(src, 0, 0);
        return c;
      }
    } catch { /* tainted / unsupported source: fall back below */ }
  }
  return pixelCanvas(fallback, `${cls} is-fallback`);
}

const reducedMotion = () =>
  typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

const hpLevel = (v) => (v > 50 ? 'hi' : v > 20 ? 'mid' : 'low');
const upper = (v, d) => String(v == null || v === '' ? d : v).toUpperCase();
const num = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);
const typeClass = (type) => `t-${String(type).toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;

/** Sanitise one move object (player or foe) into the battle.js move shape. */
const normMove = (m, i) => normalizeMove(m, i);

/** One-line tactical readout: "2×22 WAVE · Strikes twice!" ('' when there's nothing to say). */
function moveDetail(m) {
  if (!m.power && !m.heal && !m.healFull && !m.fixed && !m.powerRange && !m.effect && !m.regen && !m.inflict && !m.desc) return '';
  const bits = [];
  if (m.fixed > 0) bits.push(`${m.fixed} FIXED ${m.type}`);
  else if (m.powerRange) bits.push(`${m.powerRange[0]}–${m.powerRange[1]} ${m.type}`);
  else if (m.power > 0) bits.push(`${m.hits > 1 ? `${m.hits}×` : ''}${m.power} ${m.type}`);
  else bits.push(m.type);
  if (m.healFull) bits.push('FULL HP');
  else if (m.heal > 0) bits.push(`+${m.heal} HP`);
  if (m.priority) bits.push('FIRST');
  const note = m.desc || EFFECT_NOTE[m.effect] || INFLICT_NOTE[m.inflict]
    || (m.hits > 1 ? (m.hits === 2 ? 'Strikes twice!' : `Strikes ${m.hits} times!`) : '')
    || (m.crit > 0 ? 'High critical-hit ratio!' : '')
    || (m.regen ? `Heals ${m.regen.hp} a turn for ${m.regen.turns} turns.` : '')
    || (m.heal > 0 && !m.power ? 'Restores HP.' : '');
  if (note) bits.push(note);
  return bits.join(' · ');
}

/** Escape's target: the defensive / safest move (guard → pure heal → dazzle → fallback). */
function safestIndex(moves, fallback) {
  const find = (fn) => moves.findIndex(fn);
  for (const i of [
    find((m) => m.effect === 'guard'),
    find((m) => m.heal > 0 && !m.power),
    find((m) => m.heal > 0),
    find((m) => m.effect === 'dazzle'),
  ]) if (i >= 0) return i;
  return Math.max(0, Math.min(moves.length - 1, fallback));
}

/** Story Turn 1: the player's 4 earned Arc moves (padded with defaults), or null. */
function storyMoves(moves) {
  if (!Array.isArray(moves)) return null;
  const list = moves.filter((m) => m && m.label).slice(0, 4).map((raw, i) => {
    const m = normMove(raw, i);
    const line = raw.line;
    m.line = typeof line === 'function' ? (c) => String(line(c))
      : line ? () => String(line)
        : (c) => `${m.label}. The road to ${c} opens up.`;
    return m;
  });
  if (!list.length) return null;
  for (const d of MOVES_T1) if (list.length < 4 && !list.some((m) => m.id === d.id)) list.push(d);
  return list;
}

export function createDuel(root, audio, cutscene = null) {
  root.hidden = true;

  // Polite live region, rebuilt inside each .duel-screen: outside an
  // aria-modal dialog VoiceOver / Safari treat it as inert.
  let live = null;
  const announce = (msg) => { if (live) live.textContent = msg; };

  let resolveRun = null;   // settles the current run() / battle() promise
  let fallback = null;     // what an interrupted run settles with
  let token = 0;           // bumps on every run / finish; stale scripts bail out
  let lastFocus = null;
  const waiters = new Set();
  const timers = new Set();

  // Per-run DOM refs
  let ui = null;
  // Current interactive beat
  let beat = null;         // { kind: 'say'|'pick', ... }
  let beatAt = 0;

  // ── async plumbing ──
  function wait(executor) {
    return new Promise((res) => {
      const done = (v) => { if (!waiters.has(done)) return; waiters.delete(done); res(v); };
      waiters.add(done);
      executor(done);
    });
  }
  function later(fn, ms) {
    const id = setTimeout(() => { timers.delete(id); fn(); }, ms);
    timers.add(id);
    return id;
  }
  const sleep = (ms) => wait((done) => later(done, ms));
  function cancelAll() {
    for (const id of timers) clearTimeout(id);
    timers.clear();
    for (const done of [...waiters]) done(CANCEL);
    beat = null;
  }

  /** Restart a one-shot CSS animation class on a node. */
  function pulse(node, cls, ms) {
    if (!node) return;
    node.classList.remove(cls);
    void node.offsetWidth; // reflow so the animation replays
    node.classList.add(cls);
    later(() => node.classList.remove(cls), ms);
  }

  // ── HP bars (absolute HP; percentages only drive the colour) ──
  function paintHp(side, v) {
    const s = ui[side];
    const hp = Math.max(0, Math.min(s.max, v));
    const pct = s.max > 0 ? (hp / s.max) * 100 : 0;
    s.fill.style.width = `${pct}%`;
    s.bar.dataset.level = hpLevel(pct);
    s.bar.setAttribute('aria-valuenow', String(Math.round(hp)));
    if (s.num) s.num.textContent = `${Math.round(hp)}/${s.max}`;
    s.hp = hp;
  }
  function drainHp(side, to, ms = 900, stopAt = null) {
    const from = ui[side].hp;
    // stopAt: drain toward `to` on the same curve, but halt there (Chapter 7's held tendon)
    const halt = stopAt != null && stopAt > to ? stopAt : null;
    if (reducedMotion() || ms <= 0) { paintHp(side, halt ?? to); return Promise.resolve(); }
    // Timer-driven (not rAF) so a hidden tab or a paused frame loop can
    // never stall the battle; ~30 fps steps read as a handheld HP tick.
    return wait((done) => {
      const t0 = performance.now();
      const frame = () => {
        const k = Math.min(1, (performance.now() - t0) / ms);
        // ease-out, stepped to whole HP so the counter ticks like a handheld
        const v = Math.round(from + (to - from) * (1 - (1 - k) * (1 - k)));
        if (halt != null && v <= halt) { paintHp(side, halt); done(); return; }
        paintHp(side, v);
        if (k < 1) later(frame, HP_TICK_MS);
        else done();
      };
      frame();
    });
  }

  // ── Narration ──
  function say(msg, { auto = 0 } = {}) {
    audio.narration?.(true); // −3 dB under duel text, held across adjoining lines
    return wait((done) => {
      const instant = reducedMotion();
      ui.moves.hidden = true;
      ui.cmd.classList.remove('is-choosing');
      ui.next.hidden = true;
      announce(msg);
      let shown = instant ? msg.length : 0;
      ui.text.textContent = msg.slice(0, shown);
      const b = { kind: 'say', typed: instant, done };
      beat = b;
      beatAt = performance.now();
      focusScreen();

      const finishTyping = () => {
        if (beat !== b) return;
        b.typed = true;
        ui.text.textContent = msg;
        ui.next.hidden = !!auto;
        if (auto) later(() => { if (beat === b) { beat = null; done(); } }, auto);
      };
      b.skip = finishTyping;
      const tick = () => {
        if (beat !== b || b.typed) return;
        shown = Math.min(msg.length, shown + 1);
        ui.text.textContent = msg.slice(0, shown);
        if (shown % 3 === 1 && msg[shown - 1] !== ' ') audio.play('blip');
        if (shown < msg.length) later(tick, /[.!…]/.test(msg[shown - 1]) ? CHAR_MS * 5 : CHAR_MS);
        else finishTyping();
      };
      if (instant) finishTyping(); else later(tick, 40);
    });
  }

  // ── Move menu ──
  function paintMoves() {
    const b = beat;
    if (!b || b.kind !== 'pick') return;
    b.btns.forEach((btn, i) => {
      const on = i === b.active;
      btn.classList.toggle('is-active', on);
      btn.tabIndex = on ? 0 : -1;
    });
    // Move Detail strip follows the cursor (visual only — each button's label carries it)
    if (b.details) {
      const d = b.details[b.active];
      ui.desc.textContent = d ? `${b.labels[b.active]} · ${d}` : b.labels[b.active];
    }
  }
  function moveCursor(i, { focus = true, sound = true } = {}) {
    const b = beat;
    if (!b || b.kind !== 'pick' || i === b.active) return;
    b.active = (i + b.btns.length) % b.btns.length;
    if (sound) audio.play('cursor');
    paintMoves();
    if (focus) b.btns[b.active]?.focus({ preventScroll: true });
  }
  function pickNow(i) {
    const b = beat;
    if (!b || b.kind !== 'pick') return;
    if (performance.now() - beatAt < GUARD_MS) return;
    b.active = i;
    paintMoves();
    beat = null;
    audio.play('select');
    b.done(i);
  }

  /**
   * @param {number[]|null} [ppLeft] uses left per move index (null / non-number = unlimited)
   * @param {Array<{eff:'strong'|'weak'|'neutral',reason:string|null}>|null} [info]
   *   battle.js availableMoves(): type effectiveness vs the foe + why a move is refused
   */
  function pick(moves, prompt, cautious, start = 0, ppLeft = null, info = null, foeName = '', lucid = false) {
    audio.narration?.(false); // decisions get the full score back
    return wait((done) => {
      clear(ui.moves);
      const ppOf = (m, i) => (m.pp && Array.isArray(ppLeft) && Number.isInteger(ppLeft[i]) ? `PP ${ppLeft[i]}/${m.pp}` : '');
      const effOf = (i) => (info && info[i] ? info[i].eff : 'neutral');
      const effText = (i) => (effOf(i) === 'strong' ? `Strong against ${foeName || 'the foe'}`
        : effOf(i) === 'weak' ? `Weak against ${foeName || 'the foe'}`
          : effOf(i) === 'decoy' ? VEIL_TEXT.menuDecoy : effOf(i) === 'sees' ? VEIL_TEXT.menuSees : '');
      const details = moves.map((m, i) => {
        const reason = info?.[i]?.reason;
        if (reason === 'redtape') return TURN_TEXT.repeat;
        if (reason === 'seated') return BOOT.seated;
        if (reason === 'pp') return TURN_TEXT.empty;
        const d = m.power !== undefined ? moveDetail(m) : '';
        const bits = [ppOf(m, i), EFF_HINT[effOf(i)] || '', d].filter(Boolean);
        return bits.join(' · ');
      });
      const hasDetail = details.some(Boolean);
      const btns = moves.map((m, i) => {
        const pp = ppOf(m, i);
        const reason = info && info[i] ? info[i].reason : null;
        const spent = (!!pp && ppLeft[i] <= 0) || reason === 'redtape' || reason === 'pp' || reason === 'seated';
        const why = reason === 'redtape' ? '. Blocked by red tape this turn' : reason === 'seated' ? `. ${BOOT.seated}` : spent ? '. No uses left' : '';
        const eff = effOf(i);
        const type = el('span', { class: 'duel-move-type px', 'aria-hidden': 'true', text: m.type });
        const hint = EFF_HINT[eff] ? el('span', { class: `duel-move-eff px is-${eff}`, 'aria-hidden': 'true', text: EFF_HINT[eff] }) : null;
        const meta = [type, hint, pp ? el('span', { class: 'duel-move-pp px', 'aria-hidden': 'true', text: pp }) : null].filter(Boolean);
        return el('button', {
          type: 'button', class: `duel-move ${typeClass(m.type)}${spent ? ' is-spent' : ''}${reason === 'redtape' ? ' is-taped' : ''}`,
          'aria-label': `${m.label}, ${m.type} move${effText(i) ? `. ${effText(i)}` : ''}${details[i] ? `. ${details[i]}` : ''}${why}`,
          'aria-disabled': spent ? 'true' : null,
          dataset: { move: m.id, eff },
          onpointerenter: e => { if (e.pointerType !== 'touch') moveCursor(i, { focus: false }); },
          onclick: e => {
            e.stopPropagation();
            if (e.pointerType === 'touch' && beat?.active !== i) moveCursor(i);
            else pickNow(i);
          },
        },
        el('span', { class: 'duel-caret', 'aria-hidden': 'true', text: '▶' }),
        el('span', { class: 'duel-move-lbl px', text: m.label }),
        meta.length > 1 ? el('span', { class: 'duel-move-meta' }, ...meta) : type);
      });
      // LUCID (Chapter 6): once per battle, see the foe's next move first
      if (lucid) {
        const i = btns.length;
        details.push(BOOT.lucidDesc);
        btns.push(el('button', {
          type: 'button', class: 'duel-move is-lucid',
          'aria-label': `${BOOT.lucidBtn}. ${BOOT.lucidDesc}`,
          dataset: { move: 'lucid' },
          onpointerenter: e => { if (e.pointerType !== 'touch') moveCursor(i, { focus: false }); },
          onclick: e => {
            e.stopPropagation();
            if (e.pointerType === 'touch' && beat?.active !== i) moveCursor(i);
            else pickNow(i);
          },
        }, el('span', { class: 'duel-caret', 'aria-hidden': 'true', text: '▶' }), el('span', { class: 'duel-move-lbl px', text: BOOT.lucidBtn })));
      }
      ui.desc.hidden = !hasDetail;
      ui.moves.classList.toggle('has-desc', hasDetail);
      ui.moves.append(ui.desc, ...btns);
      ui.moves.setAttribute('aria-label', prompt);
      ui.text.textContent = prompt;
      ui.next.hidden = true;
      ui.moves.hidden = false;
      ui.cmd.classList.add('is-choosing');
      // No live announcement here: focusing the move button reads the
      // group's prompt + the move label, so the prompt is heard once.
      const active = Math.max(0, Math.min(btns.length - 1, start | 0));
      beat = {
        kind: 'pick', btns, active, cautious, done,
        details: hasDetail ? details : null, labels: [...moves.map((m) => m.label), ...(lucid ? [BOOT.lucidBtn] : [])],
      };
      beatAt = performance.now();
      paintMoves();
      btns[active].focus({ preventScroll: true });
    });
  }

  // Narration owns focus on the dialog itself (a hidden move button can't hold it)
  function focusScreen() {
    if (ui && document.activeElement !== ui.screen) ui.screen.focus({ preventScroll: true });
  }

  // ── Input ──
  function advance() {
    const b = beat;
    if (!b) return;
    if (performance.now() - beatAt < GUARD_MS) return;
    if (b.kind === 'pick') { pickNow(b.active); return; }
    if (!b.typed) { b.skip(); return; }
    beat = null;
    audio.play('cursor');
    b.done();
  }
  function cancelKey() {
    const b = beat;
    if (!b) return;
    if (b.kind === 'pick') {
      // First press only moves the cursor to the cautious move; a second confirms
      if (b.active !== b.cautious) moveCursor(b.cautious);
      else pickNow(b.cautious);
    } else advance();
  }

  // Keep focus inside the dialog even if something else grabs it
  function onFocusIn(e) {
    if (!resolveRun || !ui || root.contains(e.target)) return;
    const b = beat;
    if (b && b.kind === 'pick') b.btns[b.active]?.focus({ preventScroll: true });
    else ui.screen.focus({ preventScroll: true });
  }

  // ── Build ──
  function hudBox(side, name, level, sub, max, passive, type = null) {
    const fill = el('i', { class: 'duel-hp-fill' });
    const bar = el('span', {
      class: 'duel-hp-bar', role: 'meter', 'aria-valuemin': '0', 'aria-valuemax': String(max), 'aria-valuenow': String(max),
      'aria-label': `${name} HP`, dataset: { level: 'hi' },
    }, fill);
    const numEl = side === 'player' ? el('span', { class: 'duel-hp-num px', text: `${max}/${max}` }) : null;
    const status = el('span', { class: 'duel-status px', hidden: true, text: side === 'player' ? 'INJURED' : '' });
    const nameEl = el('span', { class: 'duel-hud-name px', text: name });
    const typeEl = type ? el('span', { class: `duel-hud-type px ${typeClass(type)}`, 'aria-label': `${type} type`, text: type }) : null;
    const box = el('div', { class: `duel-hud ${side}` },
      el('div', { class: 'duel-hud-row' },
        nameEl,
        status,
        el('span', { class: 'duel-hud-lv px', text: `LV ${level}` })),
      sub || typeEl ? el('div', { class: 'duel-hud-sub px' }, typeEl, sub ? el('span', { text: sub }) : null) : null,
      passive ? el('div', {
        class: 'duel-passive px', title: passive.desc || null,
        'aria-label': `Traveler style: ${passive.name}${passive.desc ? `. ${passive.desc}` : ''}`,
        text: `★ ${passive.name}`,
      }) : null,
      el('div', { class: 'duel-hp' },
        el('span', { class: 'duel-hp-tag px', 'aria-hidden': 'true', text: 'HP' }),
        bar),
      numEl);
    return { box, fill, bar, num: numEl, status, nameEl, typeEl, hp: max, max };
  }

  function build({ playerName, level, rivalCanvas, playerCanvas, foe, me, passive, title, foePx, venue = '' }) {
    clear(root);
    const foeHud = hudBox('foe', foe.name, foe.level, foe.sub, foe.max, null, foe.type || null);
    const meHud = hudBox('player', playerName, level, null, me.max, passive);
    // rivalCanvas: one canvas, or [frame0, frame1] for a two-frame idle
    const frames = (Array.isArray(rivalCanvas) ? rivalCanvas : [rivalCanvas]).filter(Boolean);
    const foeSprite = spriteFrom(frames[0], foePx, 'duel-sprite');
    const foeMon = el('div', { class: 'duel-mon foe' }, foeSprite);
    // Upgrade tiny 16×20 overworld player sprite to 64×64 GBA/DS Pokémon back-sprite
    let pSrc = playerCanvas;
    if (pSrc && (pSrc.width || 0) <= 24) {
      try { pSrc = makeYoussefBackSpriteHi(); } catch { /* headless fallback */ }
    }
    const meMon = el('div', { class: 'duel-mon player' }, spriteFrom(pSrc, TRAINER_PX, 'duel-sprite'));

    const isNight = typeof document !== 'undefined' && document.documentElement.getAttribute('data-theme') !== 'day';
    const bgCanvas = makeDuelBackdropHi(venue, isNight);
    bgCanvas.className = 'duel-bg';
    bgCanvas.setAttribute('aria-hidden', 'true');
    const arena = el('div', { class: `duel-arena has-pixel-bg ${venue}` },
      el('span', { class: 'duel-sky', 'aria-hidden': 'true' }, bgCanvas),
      el('span', { class: 'duel-plat foe', 'aria-hidden': 'true' }),
      el('span', { class: 'duel-plat player', 'aria-hidden': 'true' }),
      foeMon, meMon, foeHud.box, meHud.box,
      el('span', { class: 'duel-redflash', 'aria-hidden': 'true' }),
      el('span', { class: 'duel-banner px', 'aria-hidden': 'true', hidden: true }),
      el('span', { class: 'duel-clock px', 'aria-hidden': 'true', hidden: true },
        el('b', { class: 'duel-clock-n' }), el('small', { class: 'duel-clock-l' })),
      el('span', { class: 'duel-blackout', 'aria-hidden': 'true' }));

    const text = el('p', { class: 'duel-text', 'aria-hidden': 'true' });
    const next = el('span', { class: 'duel-next', 'aria-hidden': 'true', text: '▼', hidden: true });
    const box = el('div', { class: 'duel-box' }, text, next);
    const desc = el('p', { class: 'duel-desc', 'aria-hidden': 'true', hidden: true });
    const moves = el('div', { class: 'duel-moves', role: 'group', hidden: true });
    const cmd = el('div', { class: 'duel-cmd' }, box, moves);

    const titleId = 'duel-title';
    const screen = el('div', {
      class: 'duel-screen', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': titleId, tabindex: '-1',
    },
    el('h2', { class: 'sr-only', id: titleId, text: `${title}: ${playerName} versus ${foe.name}` }),
    arena, cmd);
    live = el('p', { class: 'sr-only', 'aria-live': 'polite', 'aria-atomic': 'true' });
    screen.append(live);

    // Click / tap anywhere on the battle (but not a move button) advances narration
    screen.addEventListener('click', () => { if (beat && beat.kind === 'say') advance(); });

    const shutter = el('div', { class: 'duel-shutter', 'aria-hidden': 'true' },
      Array.from({ length: 8 }, (_, i) => el('i', { style: { '--i': String(i) } })));

    root.append(screen, shutter);
    ui = {
      screen, arena, cmd, box, text, next, moves, desc, shutter, foeMon, meMon, foe: foeHud, player: meHud,
      banner: arena.querySelector('.duel-banner'),
      clock: arena.querySelector('.duel-clock'),
    };
    paintHp('foe', foe.hp);
    paintHp('player', me.hp);
    animateFoe(foeSprite, frames, foePx);
  }

  /** Alternate the foe's two frames (timers die with cancelAll / finish). */
  function animateFoe(target, frames, foePx) {
    if (frames.length < 2 || reducedMotion() || target.classList.contains('is-fallback')) return;
    const alt = spriteFrom(frames[1], foePx, 'duel-sprite');
    if (alt.classList.contains('is-fallback') || alt.width !== target.width || alt.height !== target.height) return;
    const base = spriteFrom(frames[0], foePx, 'duel-sprite'); // a detached copy of frame 0
    const g = target.getContext('2d');
    if (!g) return;
    g.imageSmoothingEnabled = false;
    let k = 0;
    const tick = () => {
      if (!ui || ui.foeMon.firstChild !== target) return;
      k ^= 1;
      g.clearRect(0, 0, target.width, target.height);
      g.drawImage(k ? alt : base, 0, 0);
      later(tick, FRAME_MS);
    };
    later(tick, FRAME_MS);
  }

  // ── Shared script pieces ──
  /** Wrap a script promise: bail out on cancel / a newer run. */
  const stepper = (t) => async (p) => {
    const v = await p;
    if (t !== token || v === CANCEL) throw CANCEL;
    return v;
  };
  // Animations run alongside narration; mark them handled now, await them later
  const side = (fn) => { const p = fn(); p.catch(() => {}); return p; };

  /** Intro: dark-gold shutter wipe + battle cue, then both sides slide in. */
  async function intro(step) {
    audio.play('battleStart');
    if (!reducedMotion()) {
      ui.shutter.classList.add('is-on');
      await step(sleep(SHUTTER_MS));
    }
    ui.shutter.hidden = true;
    ui.arena.classList.add('is-in');
    // Drop the slide-in once it has played (0.35s delay + 0.35s HUD), so a later
    // one-shot pulse (lunge / heal / buff) can never re-trigger the intro animation
    const arena = ui.arena;
    later(() => arena.classList.remove('is-in'), INTRO_MS);
  }

  async function close(step, value) {
    audio.narration?.(false);
    root.classList.add('is-closing');
    await step(sleep(reducedMotion() ? 0 : CLOSE_MS));
    finish(value);
  }

  // ── Story script (run) ──
  async function script(t, opts) {
    const step = stepper(t);
    const name = opts.playerName;
    const city = opts.city;
    try {
      await intro(step);

      // Chapter 5 re-sets only this opening line (the dark court); the rest is unchanged
      await step(say(opts.opening || `The road to ${city} goes quiet. Someone is standing in it.`));
      await step(say(`${FOE.name} steps onto the court.`));

      // ── Turn 1: the 4 earned Arc moves when given, else the classic set ──
      const moves1 = opts.moves || MOVES_T1;
      const cautious1 = opts.moves ? safestIndex(opts.moves, CAUTIOUS_T1) : CAUTIOUS_T1;
      const i1 = await step(pick(moves1, `${name}'s move.`, cautious1));
      const m1 = moves1[i1];
      // Fate remembers the opener (Chapter 7 quotes it back)
      try { opts.onOpener?.({ id: m1.id, label: m1.label, type: m1.type }); } catch { /* a reporter never breaks the duel */ }
      if (m1.synergy) {
        audio.play('buff');
        pulse(ui.meMon, 'duel-buff', 900);
        await step(say(`Arc synergy. Every road so far is behind ${m1.label}.`, { auto: reducedMotion() ? 700 : 1300 }));
      }
      if (m1.heal > 0 && !m1.power) {
        // A heal / non-damaging pick doesn't "hit" Rival Fate: it's a prep turn
        audio.play('buff');
        pulse(ui.meMon, 'duel-buff', 900);
        await step(say(`${name} goes for ${m1.label}.`, { auto: reducedMotion() ? 700 : 1150 }));
        await step(say(`${name} takes a breath. ${city} is one flight away.`));
        await step(say(`${FOE.name} watches. Then moves.`));
      } else {
        const attack = side(async () => {
          pulse(ui.meMon, 'is-lunge', 320);
          await step(sleep(reducedMotion() ? 0 : 260));
          audio.play('hit');
          pulse(ui.foeMon, 'is-flash', 520);
          await step(drainHp('foe', 34, 800));
        });
        await step(say(`${name} goes for ${m1.label}.`, { auto: reducedMotion() ? 700 : 1150 }));
        await step(say(m1.line(city)));
        await attack;
        await step(say(`${FOE.name} gives a step of ground. Only one.`));
      }

      // ── Turn 2: ACHILLES SNAP ──
      const snap = side(async () => {
        pulse(ui.foeMon, 'is-lunge', 320);
        await step(sleep(reducedMotion() ? 0 : 280));
        audio.play('critHit');
        pulse(ui.arena, 'is-shake', 560);
        pulse(ui.arena, 'is-crit', 640);
        pulse(ui.meMon, 'is-flash', 560);
        const drain = drainHp('player', 15, 1000);
        later(() => {
          if (t !== token) return;
          ui.player.status.hidden = false;
          ui.player.box.classList.add('is-injured');
        }, reducedMotion() ? 0 : 600);
        await step(drain);
      });
      await step(say(`${FOE.name} goes for ACHILLES SNAP.`, { auto: reducedMotion() ? 700 : 1350 }));
      await step(say(`A crack like a broomstick breaking. You turn to see who kicked your heel.`));
      await snap;
      ui.player.status.hidden = false;
      ui.player.box.classList.add('is-injured');
      await step(say(`Nobody there. The foot won't push. ${city} is very far away.`));

      // ── Turn 3 ──
      const i3 = await step(pick(MOVES_T3, `${name}'s move.`, CAUTIOUS_T3));
      const m3 = MOVES_T3[i3];
      pulse(ui.meMon, 'is-wobble', 700);
      await step(say(`${name} goes for ${m3.label}.`, { auto: reducedMotion() ? 600 : 950 }));
      const fall = drainHp('player', 0, 900);
      ui.meMon.classList.add('is-faint');
      await step(say(`${m3.tried(name)} the heel gives nothing back. Summer 2026 is over.`));
      await step(fall);
      await step(say(`Ace is down on the baseline beside you. "Don't move. I've got your bag."`));

      // ── Blackout ──
      audio.duelOutcome?.('lost'); // scripted: the score stays out, no result tune
      audio.play('faint');
      root.classList.add('is-blackout');
      await step(say(`Far above, final boarding for ${city}. Your next flight goes home to Ottawa.`, { auto: 3200 }));
      await close(step, 'injured');
    } catch (e) {
      if (e !== CANCEL) { // never leave the player stuck behind a broken battle
        if (t === token) finish();
        throw e;
      }
    }
  }

  // ── Playable battle script (battle) ──
  // game/battle.js resolves each round into events; this only animates and
  // narrates them, in order. Statuses shown on the HUD follow the events.
  async function battleScript(t, o, b) {
    const step = stepper(t);
    const P = o.playerName;
    const F = o.foe;
    const auto = () => (reducedMotion() ? 700 : 1100);
    const nameOf = (who) => (who === 'player' ? P : b.foe.name);
    const monOf = (who) => (who === 'player' ? ui.meMon : ui.foeMon);
    const disp = { player: {}, foe: {} };
    let effN = 0; // STRONG_LINES / WEAK_LINES rotation

    function syncStatus() {
      for (const who of ['player', 'foe']) {
        const s = disp[who];
        const tags = Object.keys(STATUS_TAG).filter((k) => s[k]).map((k) => STATUS_TAG[k]);
        const node = ui[who].status;
        node.textContent = tags.map((x) => x[0]).join(' ');
        node.dataset.kind = tags.length ? tags[0][1] : '';
        node.hidden = !tags.length;
      }
    }
    const lineOf = (m, who) => {
      if (!m || !m.line) return '';
      try {
        return typeof m.line === 'function'
          ? String(m.line(nameOf(who === 'player' ? 'foe' : 'player'), nameOf(who)) || '') : String(m.line);
      } catch { return ''; }
    };
    const sayAll = async (msgs) => { for (const msg of msgs) await step(say(msg)); };

    // The move being narrated: its flavour / crit / effectiveness lines are
    // said once its hits have landed (before any secondary effect).
    let cur = null;
    async function flush() {
      if (!cur) return;
      const c = cur;
      cur = null;
      const msgs = [];
      const flavour = lineOf(c.move, c.who);
      if (flavour) msgs.push(flavour);
      if (c.hits) {
        if (c.crits) msgs.push(c.crits > 1 ? 'Two perfect hits!' : 'A perfect hit!');
        if (c.hits > 1) msgs.push(`${c.hits} hits in a row!`);
        if (c.eff === 'strong') msgs.push(STRONG_LINES[effN++ % STRONG_LINES.length]);
        else if (c.eff === 'weak') msgs.push(WEAK_LINES[effN++ % WEAK_LINES.length]);
        if (c.guardNote) msgs.push(c.guardNote);
      }
      await sayAll(msgs);
    }

    const STATUS_ON = {
      delayed: (n) => `${n} is DELAYED. Every move now lands a turn late.`,
      jetlag: (n) => `${n} has JET-LAG. Attacks 25% weaker for 2 turns.`,
      redtape: (n) => `${n} is tangled in RED TAPE. No same move twice in a row.`,
    };
    const STATUS_OFF = {
      delayed: (n) => `${n} is back on schedule!`,
      jetlag: (n) => `${n}'s body clock catches up. JET-LAG gone.`,
      redtape: (n) => `${n} cut through the RED TAPE!`,
    };

    async function play(events) {
      for (const [index, e] of events.entries()) {
        const who = e.who;
        const n = who ? nameOf(who) : '';
        switch (e.kind) {
          case 'use': {
            await flush();
            const m = e.move;
            if (e.beat) { cur = null; break; } // the beat's strike is told by its 'snap' event
            if (who === 'player' && m.synergy) {
              audio.play('buff');
              pulse(ui.meMon, 'duel-buff', 900);
            }
            cur = { who, move: m, hits: 0, crits: 0, eff: 'neutral', guardNote: '' };
            if (m.power > 0 || m.fixed > 0 || m.powerRange) pulse(monOf(who), 'is-lunge', 320);
            await step(say(`${n} goes for ${m.label}!`, { auto: auto() }));
            break;
          }
          case 'hit': {
            if (e.counter) {
              await flush();
              audio.play('hit');
              pulse(monOf(e.target), 'is-flash', 520);
              await step(drainHp(e.target, e.hp, 380));
              await step(say(`${n} struck back from behind the guard!`));
              break;
            }
            if (!cur || cur.who !== who) cur = { who, move: e.move, hits: 0, crits: 0, eff: 'neutral', guardNote: '' };

            audio.play(e.crit ? 'critHit' : 'hit');
            pulse(monOf(e.target), 'is-flash', 520);
            if (e.crit) pulse(ui.arena, 'is-crit', 640);
            if (e.damage * e.hits >= ui[e.target].max * HEAVY_FRAC && (e.crit || who === 'foe')) pulse(ui.arena, 'is-shake', 560);
            const next = events[index + 1];
            if (next?.kind !== 'hit' || next.counter || next.target !== e.target) {
              await step(drainHp(e.target, e.hp, 380));
            }
            cur.hits++;
            if (e.crit) cur.crits++;
            cur.eff = e.eff;
            break;
          }
          case 'miss':
            cur = null;
            if (e.reason === 'decoy') {
              audio.play('bump');
              pulse(monOf(e.who === 'player' ? 'foe' : 'player'), 'is-wobble', 700);
              await step(say(VEIL_TEXT.decoy(e.move.label)));
              break;
            }
            await step(say(`${n} is still seeing spots. The swing goes wide.`));
            break;
          case 'status': {
            const s = e.status;
            if (s === 'guard' && !e.on && cur) {
              cur.guardNote = e.pierced
                ? `${cur.move.label} pierced right through ${n}'s guard!`
                : `${n}'s guard softened the blow!`;
            }
            disp[who][s] = !!e.on;
            syncStatus();
            if (s === 'boost' && e.stripped) {
              await flush();
              audio.play('bump');
              pulse(monOf(who), 'is-wobble', 700);
              await step(say(`${n}'s wind-up goes nowhere. Power-up gone.`));
              break;
            }
            if (s === 'veil') {
              monOf(who).classList.remove('is-veiled');
              await flush();
              await step(say(e.seen ? VEIL_TEXT.seen(n) : VEIL_TEXT.fade(n), { auto: e.seen ? 0 : auto() }));
              break;
            }
            if (STATUS_ON[s]) {
              await flush();
              if (e.on) {
                audio.play('bump');
                pulse(monOf(who), 'is-wobble', 700);
                await step(say(STATUS_ON[s](n)));
              } else {
                await step(say(STATUS_OFF[s](n), { auto: auto() }));
              }
            } else if (s === 'regen' && e.on) {
              await flush();
              audio.play('heal');
              await step(say(`${n} settles in. HP comes back for ${e.turns} turns.`));
            }
            break;
          }
          case 'effect': {
            await flush();
            if (e.effect === 'boost') {
              disp[who].boost = true;
              audio.play('buff');
              pulse(monOf(who), 'duel-buff', 900);
              syncStatus();
              await step(say(e.stolen ? `${n} flipped the charge and took the power-up!` : `${n}'s next attack is powered up!`));
            } else if (e.effect === 'guard') {
              disp[who].guard = true;
              audio.play('shield');
              pulse(monOf(who), 'duel-shield', 900);
              syncStatus();
              await step(say(e.counter > 0
                ? `${n} braced! Next hit halved, half sent back.`
                : `${n} braced for impact! The next hit will be halved.`));
            } else if (e.effect === 'dazzle') {
              disp[e.target].dazed = true;
              audio.play('shutter');
              pulse(monOf(e.target), 'is-flash', 520);
              syncStatus();
              await step(say(`${nameOf(e.target)} is dazzled. The next swing could go wide.`));
            } else if (e.effect === 'veil') {
              disp[who].veil = true;
              audio.play('shield');
              monOf(who).classList.add('is-veiled');
              syncStatus();
              await step(say(VEIL_TEXT.on(n)));
            } else if (e.effect === 'cleanse') {
              Object.assign(disp[who], { dazed: false, delayed: false, jetlag: false });
              syncStatus();
              audio.play('buff');
              pulse(monOf(who), 'duel-buff', 900);
              await step(say(e.had ? `${n} shook off every delay and daze!` : `${n} is calm and clear-headed.`));
            }
            break;
          }
          case 'heal': {
            await flush();
            const food = e.source === 'move' && /SNACK|FEAST|GRILL|WOOD|SUGAR|MIX|STROOPWAFEL/.test(e.move?.label || '');
            audio.play(e.source === 'passive' ? 'select' : food ? 'eat' : 'heal');
            pulse(monOf(who), 'duel-hit-heal', 800);
            pulse(ui[who].box, 'duel-hit-heal', 800);
            await step(drainHp(who, e.hp, e.source === 'passive' ? 500 : 700));
            if (e.source === 'passive') {
              await step(say(`${o.passive?.name || 'Your traveler style'} restored ${e.amount} HP!`, { auto: reducedMotion() ? 700 : 1200 }));
            } else if (e.source === 'drain') {
              await step(say(`${n} drained ${e.amount} HP!`));
            } else if (e.source === 'regen') {
              await step(say(`${n} recovered ${e.amount} HP.`, { auto: auto() }));
            } else {
              await step(say(e.amount > 0 ? `${n} restored ${e.amount} HP!` : `${n}'s HP is already full!`));
            }
            break;
          }
          case 'clock': {
            // A countdown on a visible clock: foe turns until its move fires
            const c = ui.clock;
            if (!c) break;
            c.hidden = !(e.left > 0);
            if (e.left > 0) {
              c.querySelector('.duel-clock-n').textContent = String(e.left).padStart(2, '0');
              c.querySelector('.duel-clock-l').textContent = e.label || e.move;
              c.classList.toggle('is-last', e.left === 1);
              pulse(c, 'is-tick', 500);
              if (live) live.textContent = `${e.label || e.move}: ${e.left} turn${e.left === 1 ? '' : 's'} left.`;
            }
            break;
          }
          case 'queued':
            await flush();
            await step(say(`${n} is DELAYED — ${e.move.label} is queued for next turn!`));
            break;
          case 'rest':
            await flush();
            pulse(monOf(who), 'is-wobble', 700);
            await step(say(`${n} is catching their breath.`));
            break;
          case 'line':
            await flush();
            await step(say(String(e.text)));
            break;
          case 'snap': {
            // Chapter 7: the 2026 ACHILLES SNAP, beat for beat (lunge, crit,
            // shake, flash, the bar draining toward where it went last
            // summer)... then the bar stops where the tendon holds
            audio.duelEvent?.('snap'); // the score cuts in 35 ms and stays out through the drain
            await flush();
            cur = null;
            const snap = side(async () => {
              pulse(ui.foeMon, 'is-lunge', 320);
              await step(sleep(reducedMotion() ? 0 : 280));
              audio.play('critHit');
              pulse(ui.arena, 'is-shake', 560);
              pulse(ui.arena, 'is-crit', 640);
              pulse(ui.meMon, 'is-flash', 560);
              await step(drainHp('player', e.to, 1000, e.stop));
            });
            await step(say(`${b.foe.name} goes for ${e.move.label}.`, { auto: reducedMotion() ? 700 : 1350 }));
            if (e.move.line) await step(say(lineOf(e.move, 'foe')));
            await snap;
            paintHp('player', e.stop);
            await step(sleep(420));
            break;
          }
          case 'trait':
            await flush();
            if (e.trait === 'scar_tissue') {
              audio.play('shield');
              audio.duelEvent?.('scar'); // after the shield: 33 · Still Standing
              pulse(ui.meMon, 'duel-shield', 900);
              await step(say(e.line || BOOT.scar));
            }
            break;
          case 'phase': {
            await flush();
            audio.play('buff');
            audio.duelEvent?.('phase');
            pulse(ui.foeMon, 'duel-buff', 900);
            pulse(ui.arena, 'is-phase', 900);
            ui.foe.nameEl.textContent = e.name;
            if (ui.foe.typeEl && e.type) {
              ui.foe.typeEl.textContent = e.type;
              ui.foe.typeEl.className = `duel-hud-type px ${typeClass(e.type)}`;
              ui.foe.typeEl.setAttribute('aria-label', `${e.type} type`);
            }
            ui.foe.bar.setAttribute('aria-label', `${e.name} HP`);
            if (ui.banner) {
              // a scripted beat is a phase of its own (Fate '27: the hourglass, the snap, the last stand)
              ui.banner.textContent = `PHASE ${e.index + 2 + (e.beat ? 1 : 0)} · ${e.name}`;
              ui.banner.hidden = false;
              pulse(ui.banner, 'is-on', reducedMotion() ? 1200 : 1800);
              const banner = ui.banner;
              later(() => { banner.hidden = true; }, reducedMotion() ? 1200 : 1800);
            }
            if (e.line) await step(say(e.line));
            // a beat's last stand can cost the foe (then.foeHp): the bar falls to it
            if (e.beat && Number.isFinite(e.hp)) await step(drainHp('foe', e.hp, 700));
            if (!e.beat) await step(say(`${e.name} is now ${e.type} type!`, { auto: auto() }));
            break;
          }
          default:
            break; // 'faint' is narrated once the round is over
        }
      }
      await flush();
    }

    let lastPick = 0;
    try {
      await intro(step);
      const opening = Array.isArray(F.introLines) && F.introLines.length ? F.introLines : F.intro ? [F.intro] : [];
      await sayAll(opening.map(String));
      await step(say(F.title ? `${F.name} (${F.title}) challenges you!` : `${F.name} challenges you!`));
      await play(startEvents(b));

      const spent = (i) => !availableMoves(b)[i]?.usable;
      while (!battleOver(b)) {
        // RECHARGE / a DELAYED move landing: no pick this turn
        if (playerLocked(b)) { await play(resolveTurn(b, -1)); continue; }
        const av = availableMoves(b);
        // Escape's cautious move falls back to the first usable one once it's spent / taped
        const cautious = spent(o.cautious) ? Math.max(0, av.findIndex((a) => a.usable)) : o.cautious;
        const canLucid = lucidReady(b);
        const queued = b.player.moves[b.player.queued];
        const prompt = queued ? TURN_TEXT.queued(queued.label) : `${P}'s move.`;
        const i = await step(pick(o.moves, prompt, cautious, lastPick, b.player.pp, av, b.foe.name, canLucid));
        if (canLucid && i === o.moves.length) {
          const m = lucidPeek(b);
          audio.play('buff');
          if (m) await step(say(BOOT.lucid(b.foe.name, m.label)));
          continue;
        }
        lastPick = i;
        const events = resolveTurn(b, i);
        const refused = events.find((e) => e.kind === 'blocked');
        if (refused?.reason === 'seated') { // the walking boot (Chapter 6): not a turn either
          audio.play('bump');
          await step(say(BOOT.seated, { auto: auto() }));
          continue;
        }
        if (refused) { // a refused pick is not a turn: nothing was spent
          audio.play('bump');
          await step(say(refused.reason === 'redtape' ? RED_TAPE_LINE : NO_PP_LINE, { auto: auto() }));
          continue;
        }
        await play(events);
      }

      audio.duelOutcome?.(battleOver(b) === 'won' ? 'won' : 'lost'); // once, before the out-of-steam line, muted or not
      if (battleOver(b) === 'won') {
        ui.foeMon.classList.add('is-faint');
        if (!F.quietWin) await step(say(`${b.foe.name} is out of steam!`, { auto: reducedMotion() ? 700 : 1200 }));
        // quietWin (Chapter 7's Fate): no fanfare, the scene after says what matters
        if (!F.quietWin) {
          audio.play('victory');
          ui.arena.classList.add('is-victory');
        }
        await step(say(F.victoryLine || `${F.name} calls it. Your round.`));
        if (F.afterDefeat && F.afterDefeat !== F.victoryLine) await step(say(F.afterDefeat));
      } else {
        ui.meMon.classList.add('is-faint');
        audio.play('faint');
        root.classList.add('is-blackout');
        await step(say(F.defeatLine || `${P} has to sit this one out.`));
      }
      await close(step, battleResult(b));
    } catch (e) {
      if (e !== CANCEL) {
        if (t === token) finish();
        throw e;
      }
    }
  }

  function finish(value) {
    if (!resolveRun) return;
    audio.narration?.(false);
    audio.duelEnd?.(); // the field returns only after closing (win, loss, retry or interruption)
    const result = value !== undefined ? value : fallback ? fallback() : 'injured';
    token++;
    cancelAll();
    document.removeEventListener('focusin', onFocusIn, true);
    root.classList.remove('is-open', 'is-blackout', 'is-closing');
    root.hidden = true;
    clear(root);
    ui = null;
    live = null;
    const r = resolveRun;
    resolveRun = null;
    fallback = null;
    const f = lastFocus;
    lastFocus = null;
    if (f && f.focus && f.isConnected) f.focus({ preventScroll: true });
    r(result);
  }

  /** Shared open: settle any battle in progress, build, focus, start the script. */
  function open(buildOpts, settle, start) {
    if (resolveRun) {
      // Re-entered while open: settle the old promise, keep the original focus target
      token++;
      cancelAll();
      const r = resolveRun;
      const fb = fallback;
      resolveRun = null;
      fallback = null;
      r(fb ? fb() : 'injured');
    } else {
      lastFocus = document.activeElement;
    }
    const t = ++token;
    fallback = settle;
    root.classList.remove('is-blackout', 'is-closing');
    build(buildOpts);
    root.hidden = false;
    void root.offsetWidth; // flush so the fade-in transition runs
    root.classList.add('is-open');
    document.addEventListener('focusin', onFocusIn, true);
    ui.screen.focus({ preventScroll: true });
    beatAt = performance.now();
    const p = new Promise((r) => { resolveRun = r; });
    start(t).catch(() => { /* finish() already freed the player */ });
    return p;
  }

  /**
   * The scripted Achilles story battle.
   * @param {object} [opts]
   * @param {string} [opts.playerName]
   * @param {number} [opts.level]
   * @param {string} [opts.city] the sticker city whose road gets blocked
   * @param {HTMLCanvasElement|null} [opts.playerCanvas]
   * @param {HTMLCanvasElement|HTMLCanvasElement[]|null} [opts.rivalCanvas] one frame, or [frame0, frame1]
   * @param {Array<{id:string,label:string,type:string,line?:string|function,synergy?:boolean}>} [opts.moves]
   *   the player's 4 earned Arc moves for Turn 1 (defaults to the classic set)
   * @param {string} [opts.opening] replaces only the first narration line
   * @param {(m:{id:string,label:string,type:string}) => void} [opts.onOpener] told the Turn-1 pick
   * @returns {Promise<'injured'>}
   */
  async function run({ playerName = 'YOUSSEF', level = 1, city = 'PARIS', playerCanvas = null, rivalCanvas = null, moves = null, opening = '', onOpener = null } = {}) {
    const opts = {
      opening: typeof opening === 'string' ? opening : '',
      onOpener: typeof onOpener === 'function' ? onOpener : null,
      playerName: upper(playerName, 'YOUSSEF'),
      level: Math.max(1, Math.floor(Number(level)) || 1),
      city: upper(city, 'PARIS'),
      playerCanvas, rivalCanvas,
      moves: storyMoves(moves),
    };
    let storyRival = rivalCanvas;
    if (typeof document !== 'undefined') {
      try { storyRival = [makeRivalSpriteHi(0), makeRivalSpriteHi(1)]; } catch { /* fallback */ }
    }
    if (cutscene?.vs) {
      await cutscene.vs({
        playerName: opts.playerName,
        foeName: FOE.name,
        foeSub: FOE.sub,
        foeType: 'FATE',
        foeCanvas: Array.isArray(storyRival) ? storyRival[0] : storyRival,
      });
    }
    audio.duelStart?.(null, { scripted: true }); // 31 · Not Yet: the silence is the cue
    return open({
      ...opts,
      rivalCanvas: storyRival,
      title: 'Story battle', venue: 'court',
      foe: { name: FOE.name, level: FOE.level, sub: FOE.sub, max: 100, hp: 100 },
      me: { max: 100, hp: 100 },
      passive: null,
      foePx: FATE_PX,
    }, () => 'injured', (t) => script(t, opts));
  }

  /**
   * A real, playable turn-based battle (Arc bosses, rivals, wild foes).
   * The rules live in game/battle.js; this animates its events.
   * @param {object} [opts]
   * @param {string} [opts.playerName]
   * @param {number} [opts.level]
   * @param {number} [opts.hp] starting HP (clamped to 1…maxHp)
   * @param {number} [opts.maxHp]
   * @param {object[]} [opts.moves] up to 4 moves (battle.js move contract)
   * @param {{name:string,desc?:string,kind:'wave_boost'|'crit_boost'|'regen'}|null} [opts.passive]
   * @param {object} [opts.foe] a battle spec (config.duelists / data/foes.js shape)
   * @param {HTMLCanvasElement|null} [opts.playerCanvas]
   * @param {HTMLCanvasElement|HTMLCanvasElement[]|null} [opts.foeCanvas] one frame, or [frame0, frame1]
   * @param {() => number} [opts.rng] injected randomness (defaults to Math.random)
   * @param {{opener?:string, openerLabel?:string}} [opts.memory] what the foe remembers (rememberOpener)
   * @param {'2026'|'2027'} [opts.year] FATE resists everything in 2026
   * @param {boolean} [opts.scale] apply foe.scale against `level` (default true)
   * @returns {Promise<{outcome:'won'|'lost', remainingHp:number, turns:number, opener:string|null,
   *   typeUsage:Object<string,number>, interrupted?:true}>}
   *   (an interrupted battle — re-entry or an internal error — settles as
   *   { outcome: 'lost', remainingHp: <current HP>, turns, interrupted: true })
   */
  async function battle({
    playerName = 'YOUSSEF', level = 1, hp = 100, maxHp = 100, moves = [], passive = null,
    foe = {}, playerCanvas = null, foeCanvas = null,
    rng = Math.random, memory = {}, year = '2026', scale = true, blockTypes = [], traits = [],
  } = {}) {
    const max = Math.max(1, Math.round(num(maxHp, 100)));
    const lv = Math.max(1, Math.floor(Number(level)) || 1);
    const spec = scale && foe?.scale ? scaleFoe(foe, lv) : (foe || {});
    const list = (Array.isArray(moves) && moves.length ? moves : DEFAULT_BATTLE_MOVES).filter(Boolean).slice(0, 4);
    const startHp = Math.max(1, Math.min(max, Math.round(num(hp, max))));
    const b = createBattle({
      player: { name: playerName, level: lv, hp: startHp, maxHp: max, moves: list.length ? list : DEFAULT_BATTLE_MOVES, passive, blockTypes, traits },
      foe: spec, rng, memory, year,
    });
    const o = {
      playerName: b.player.name,
      level: lv,
      moves: b.player.moves,
      passive: b.player.passive,
      foe: {
        id: String(spec?.id ?? 'rival'),
        name: b.foe.name,
        title: b.foe.title,
        type: b.foe.type,
        level: b.foe.level,
        intro: spec?.intro ? String(spec.intro) : '',
        introLines: Array.isArray(spec?.introLines) ? spec.introLines.filter(Boolean).map(String) : null,
        victoryLine: spec?.victoryLine ? String(spec.victoryLine) : '',
        afterDefeat: spec?.afterDefeat ? String(spec.afterDefeat) : '',
        defeatLine: spec?.defeatLine ? String(spec.defeatLine) : '',
        quietWin: !!spec?.quietWin,
      },
    };
    o.cautious = safestIndex(o.moves, o.moves.length - 1);
    audio.duelStart?.(o.foe.id, { shutter: reducedMotion() ? 0.05 : SHUTTER_MS / 1000, quietWin: o.foe.quietWin }); // its theme lands on the shutter reveal
    let rivalSrc = foeCanvas;
    let isNamedDuelist = false;
    if (typeof document !== 'undefined') {
      try {
        const hi0 = makeDuelistSpriteHi(spec?.id, 0) || makeDuelistSpriteHi(spec?.sprite, 0);
        if (hi0) {
          const hiKey = makeDuelistSpriteHi(spec?.id, 0) ? spec?.id : spec?.sprite;
          rivalSrc = [hi0, makeDuelistSpriteHi(hiKey, 1)];
          isNamedDuelist = true;
        } else if (spec?.trainerLook) {
          rivalSrc = [makeTrainerBattleSpriteHi(spec.trainerLook, 0), makeTrainerBattleSpriteHi(spec.trainerLook, 1)];
        }
      } catch { /* fallback to caller canvas */ }
    }
    if (cutscene?.vs && isNamedDuelist) {
      await cutscene.vs({
        playerName: o.playerName,
        foeName: o.foe.name,
        foeSub: o.foe.title,
        foeType: o.foe.type || 'SPEED',
        foeCanvas: Array.isArray(rivalSrc) ? rivalSrc[0] : rivalSrc,
      });
    }
    const venue = resolveDuelVenue(spec);
    return open({
      playerName: o.playerName, level: o.level, playerCanvas, rivalCanvas: rivalSrc,
      title: 'Battle', venue,
      foe: { name: o.foe.name, level: o.foe.level, sub: o.foe.title, type: o.foe.type, max: b.foe.max, hp: b.foe.max },
      me: { max, hp: startHp },
      passive: o.passive,
      foePx: RIVAL_PX,
    }, () => ({
      ...battleResult(b), outcome: 'lost', remainingHp: Math.max(0, Math.round(b.player.hp)), interrupted: true,
    }), (t) => battleScript(t, o, b));
  }

  // Tapping the dim backdrop doesn't steal focus or select text
  root.addEventListener('pointerdown', (e) => { if (e.target === root) e.preventDefault(); });
  root.addEventListener('click', (e) => { if (e.target === root && beat && beat.kind === 'say') advance(); });

  return {
    get open() { return !!resolveRun; },
    run,
    battle,
    confirm() { if (resolveRun) advance(); },
    back() { if (resolveRun) cancelKey(); },
    onKey(e) {
      if (!resolveRun) return false;
      const c = e.code;
      const b = beat;
      if (c === 'Tab') {
        e.preventDefault();
        if (b && b.kind === 'pick') moveCursor(b.active + (e.shiftKey ? -1 : 1));
        else ui?.screen.focus({ preventScroll: true });
        return true;
      }
      if (b && b.kind === 'pick') {
        const n = b.btns.length;
        const row = b.active >> 1, col = b.active & 1;
        // a fifth button (LUCID) sits on its own row under the 2×2 grid
        if (n > 4) {
          if (b.active === 4) {
            if (KEY_UP.includes(c)) { e.preventDefault(); moveCursor(2); return true; }
            if (KEY_DOWN.includes(c)) { e.preventDefault(); moveCursor(0); return true; }
            if (KEY_LEFT.includes(c) || KEY_RIGHT.includes(c)) { e.preventDefault(); return true; }
          } else if (KEY_DOWN.includes(c) && row === 1) { e.preventDefault(); moveCursor(4); return true; }
        }
        if (KEY_LEFT.includes(c) || KEY_RIGHT.includes(c)) { e.preventDefault(); moveCursor(Math.min(n - 1, row * 2 + (col ^ 1))); return true; }
        if (KEY_UP.includes(c) || KEY_DOWN.includes(c)) { e.preventDefault(); moveCursor(Math.min(n - 1, (row ^ 1) * 2 + col)); return true; }
      }
      if (KEY_CONFIRM.includes(c)) { e.preventDefault(); if (!e.repeat) this.confirm(); return true; }
      if (KEY_CANCEL.includes(c)) { e.preventDefault(); if (!e.repeat) this.back(); return true; }
      return true; // swallow everything else while the battle is up
    },
  };
}
