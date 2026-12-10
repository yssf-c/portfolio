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
//          an Arc boss / rival: 4 adaptive moves with
//          heal, multi-hit, crit, dazzle, boost, pierce
//          and guard effects, an optional passive, and
//          a foe AI → resolves { outcome, remainingHp, turns }.
//
// Built only with el()/clear() — text via textContent. Every
// beat advances on Space/Enter/click after a tiny
// guard, action lines auto-advance, Escape never
// soft-locks, and a polite live region (inside the
// modal, so it's never inert) announces each line once.
// Every timer lives in one cancellable set (no rAF loop).
// ═══════════════════════════════════════════════

import { el, clear } from './dom.js';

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
  { id: 'flight', label: 'BOOK FLIGHT', type: 'AIR', line: (c) => `Tickets to ${c} are locked in! It's super effective!` },
  { id: 'gear', label: 'PACK A7III', type: 'GEAR', line: () => `The A7III is charged and packed! It's super effective!` },
  { id: 'route', label: 'PLOT ROUTE', type: 'GRAPH', line: () => `Every train and trail is mapped out! It's super effective!` },
  { id: 'sprint', label: 'SPRINT AHEAD', type: 'SPEED', line: (c) => `YOUSSEF dashes toward ${c}! It's super effective!` },
];
const CAUTIOUS_T1 = 2;
const FRAME_MS = 400;       // the foe's two-frame idle flicker

// Turn 3: injured moves — none of them can win this one.
const MOVES_T3 = [
  { id: 'push', label: 'PUSH THROUGH', type: 'GRIT', tried: (n) => `${n} tried to push off…` },
  { id: 'stand', label: 'TRY TO STAND', type: 'GRIT', tried: (n) => `${n} tried to stand up…` },
  { id: 'help', label: 'CALL FOR HELP', type: 'SOS', tried: (n) => `Help is on the way! ${n} tried one more step…` },
  { id: 'defer', label: "DEFER TO '27", type: 'PLAN', tried: (n) => `${n} wanted one last step before planning for '27…` },
];
const CAUTIOUS_T3 = 3;

// ── battle() tuning ──
const BASE_CRIT = 1 / 16;   // GBA-ish base critical-hit chance
const CRIT_MUL = 1.5;
const BOOST_MUL = 1.35;     // effect: 'boost' → next attack
const PIERCE_MUL = 1.2;     // effect: 'pierce' → ignores guard + extra punch
const GUARD_MUL = 0.5;      // effect: 'guard'  → halves the next hit
const PASSIVE_MUL = 1.15;   // passive 'wave_boost'
const PASSIVE_CRIT = 0.15;  // passive 'crit_boost'
const REGEN_HP = 6;         // passive 'regen', end of each turn
const FOE_DAZE_MISS = 0.45; // a dazzled foe misses its next attack 45% of the time
const ME_DAZE_MISS = 0.3;   // a dazzled YOUSSEF is a little luckier
const HEAVY_FRAC = 0.22;    // a hit this big (of max HP) shakes the screen
const MIN_DMG_ME = 8;
const MIN_DMG_FOE = 4;
const WAVE_TYPES = new Set(['WAVE', 'SOLAR', 'ATAY', 'TIDE']);
const FOE_MAX_HEALS = 2;   // a foe heals at most twice per battle (no stall loops)
const NO_PP_LINE = 'No uses left for this battle!';
const EFFECT_NOTE = {
  dazzle: 'Dazzles the foe: 45% chance its next attack misses!',
  boost: 'Powers up your next attack ×1.35!',
  pierce: 'Ignores guard and hits extra hard!',
  guard: 'Halves the next hit you take!',
};
// Used when battle() is called without moves / a foe without moves
const DEFAULT_BATTLE_MOVES = [
  { id: 'stride', label: 'QUICK STRIDE', type: 'SPEED', power: 24 },
  { id: 'flash', label: 'A7III FLASH', type: 'GEAR', power: 14, effect: 'dazzle' },
  { id: 'route', label: 'PLOT ROUTE', type: 'GRAPH', effect: 'boost' },
  { id: 'snack', label: 'TRAIL SNACK', type: 'SNACK', heal: 25 },
];
const DEFAULT_FOE_MOVES = [{ id: 'tackle', label: 'TACKLE', type: 'NORMAL', power: 16 }];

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

/** `crit` may be true (+25%), a 0–1 chance, or a percentage. */
function critBonus(c) {
  if (c === true) return 0.25;
  const n = num(c);
  if (n <= 0) return 0;
  return Math.min(0.9, n > 1 ? n / 100 : n);
}

/** Sanitise one move object (player or foe) into a predictable shape. */
function normMove(m, i) {
  const effect = ['dazzle', 'boost', 'pierce', 'guard'].includes(m?.effect) ? m.effect : null;
  return {
    id: String(m?.id ?? `move${i}`),
    label: upper(m?.label, 'STRUGGLE'),
    type: upper(m?.type, 'NORMAL'),
    power: Math.max(0, Math.round(num(m?.power))),
    heal: Math.max(0, Math.round(num(m?.heal))),
    hits: Math.min(3, Math.max(1, Math.floor(num(m?.hits, 1)))),
    crit: critBonus(m?.crit),
    effect,
    synergy: !!m?.synergy,
    pp: Number.isInteger(m?.pp) && m.pp > 0 ? m.pp : null,
    desc: m?.desc ? String(m.desc) : '',
    line: m?.line ?? null,
  };
}

/** One-line tactical readout: "2×22 WAVE · Strikes twice!" ('' when there's nothing to say). */
function moveDetail(m) {
  if (!m.power && !m.heal && !m.effect && !m.desc) return '';
  const bits = [];
  if (m.power > 0) bits.push(`${m.hits > 1 ? `${m.hits}×` : ''}${m.power} ${m.type}`);
  else bits.push(m.type);
  if (m.heal > 0) bits.push(`+${m.heal} HP`);
  const note = m.desc || EFFECT_NOTE[m.effect]
    || (m.hits > 1 ? (m.hits === 2 ? 'Strikes twice!' : `Strikes ${m.hits} times!`) : '')
    || (m.crit > 0 ? 'High critical-hit ratio!' : '')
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
        : (c) => `${m.label} clears the road to ${c}! It's super effective!`;
    return m;
  });
  if (!list.length) return null;
  for (const d of MOVES_T1) if (list.length < 4 && !list.some((m) => m.id === d.id)) list.push(d);
  return list;
}

export function createDuel(root, audio) {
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
  function drainHp(side, to, ms = 900) {
    const from = ui[side].hp;
    if (reducedMotion() || ms <= 0) { paintHp(side, to); return Promise.resolve(); }
    // Timer-driven (not rAF) so a hidden tab or a paused frame loop can
    // never stall the battle; ~30 fps steps read as a handheld HP tick.
    return wait((done) => {
      const t0 = performance.now();
      const frame = () => {
        const k = Math.min(1, (performance.now() - t0) / ms);
        // ease-out, stepped to whole HP so the counter ticks like a handheld
        paintHp(side, Math.round(from + (to - from) * (1 - (1 - k) * (1 - k))));
        if (k < 1) later(frame, HP_TICK_MS);
        else done();
      };
      frame();
    });
  }

  // ── Narration ──
  function say(msg, { auto = 0 } = {}) {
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
   */
  function pick(moves, prompt, cautious, start = 0, ppLeft = null) {
    return wait((done) => {
      clear(ui.moves);
      const ppOf = (m, i) => (m.pp && Array.isArray(ppLeft) && Number.isInteger(ppLeft[i]) ? `PP ${ppLeft[i]}/${m.pp}` : '');
      const details = moves.map((m, i) => {
        const d = m.power !== undefined ? moveDetail(m) : '';
        const pp = ppOf(m, i);
        return pp ? (d ? `${pp} · ${d}` : pp) : d;
      });
      const hasDetail = details.some(Boolean);
      const btns = moves.map((m, i) => {
        const pp = ppOf(m, i);
        const spent = !!pp && ppLeft[i] <= 0;
        const type = el('span', { class: 'duel-move-type px', 'aria-hidden': 'true', text: m.type });
        return el('button', {
          type: 'button', class: `duel-move ${typeClass(m.type)}${spent ? ' is-spent' : ''}`,
          'aria-label': `${m.label}, ${m.type} move${details[i] ? `. ${details[i]}` : ''}${spent ? '. No uses left' : ''}`,
          'aria-disabled': spent ? 'true' : null,
          dataset: { move: m.id },
          onpointerenter: () => moveCursor(i, { focus: false }),
          onclick: (e) => { e.stopPropagation(); pickNow(i); },
        },
        el('span', { class: 'duel-caret', 'aria-hidden': 'true', text: '▶' }),
        el('span', { class: 'duel-move-lbl px', text: m.label }),
        pp ? el('span', { class: 'duel-move-meta' }, type,
          el('span', { class: 'duel-move-pp px', 'aria-hidden': 'true', text: pp })) : type);
      });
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
        details: hasDetail ? details : null, labels: moves.map((m) => m.label),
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
  function hudBox(side, name, level, sub, max, passive) {
    const fill = el('i', { class: 'duel-hp-fill' });
    const bar = el('span', {
      class: 'duel-hp-bar', role: 'meter', 'aria-valuemin': '0', 'aria-valuemax': String(max), 'aria-valuenow': String(max),
      'aria-label': `${name} HP`, dataset: { level: 'hi' },
    }, fill);
    const numEl = side === 'player' ? el('span', { class: 'duel-hp-num px', text: `${max}/${max}` }) : null;
    const status = el('span', { class: 'duel-status px', hidden: true, text: side === 'player' ? 'INJURED' : '' });
    const box = el('div', { class: `duel-hud ${side}` },
      el('div', { class: 'duel-hud-row' },
        el('span', { class: 'duel-hud-name px', text: name }),
        status,
        el('span', { class: 'duel-hud-lv px', text: `LV ${level}` })),
      sub ? el('div', { class: 'duel-hud-sub px', text: sub }) : null,
      passive ? el('div', {
        class: 'duel-passive px', title: passive.desc || null,
        'aria-label': `Traveler style: ${passive.name}${passive.desc ? `. ${passive.desc}` : ''}`,
        text: `★ ${passive.name}`,
      }) : null,
      el('div', { class: 'duel-hp' },
        el('span', { class: 'duel-hp-tag px', 'aria-hidden': 'true', text: 'HP' }),
        bar),
      numEl);
    return { box, fill, bar, num: numEl, status, hp: max, max };
  }

  function build({ playerName, level, rivalCanvas, playerCanvas, foe, me, passive, title, foePx }) {
    clear(root);
    const foeHud = hudBox('foe', foe.name, foe.level, foe.sub, foe.max, null);
    const meHud = hudBox('player', playerName, level, null, me.max, passive);
    // rivalCanvas: one canvas, or [frame0, frame1] for a two-frame idle
    const frames = (Array.isArray(rivalCanvas) ? rivalCanvas : [rivalCanvas]).filter(Boolean);
    const foeSprite = spriteFrom(frames[0], foePx, 'duel-sprite');
    const foeMon = el('div', { class: 'duel-mon foe' }, foeSprite);
    const meMon = el('div', { class: 'duel-mon player' }, spriteFrom(playerCanvas, TRAINER_PX, 'duel-sprite'));

    const arena = el('div', { class: 'duel-arena' },
      el('span', { class: 'duel-sky', 'aria-hidden': 'true' }),
      el('span', { class: 'duel-plat foe', 'aria-hidden': 'true' }),
      el('span', { class: 'duel-plat player', 'aria-hidden': 'true' }),
      foeMon, meMon, foeHud.box, meHud.box,
      el('span', { class: 'duel-redflash', 'aria-hidden': 'true' }),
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
    ui = { screen, arena, cmd, box, text, next, moves, desc, shutter, foeMon, meMon, foe: foeHud, player: meHud };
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

      await step(say(`The road to ${city} shimmers… something is blocking the way!`));
      await step(say(`SUMMER '26 GUARDIAN ${FOE.name} wants to battle!`));

      // ── Turn 1: the 4 earned Arc moves when given, else the classic set ──
      const moves1 = opts.moves || MOVES_T1;
      const cautious1 = opts.moves ? safestIndex(opts.moves, CAUTIOUS_T1) : CAUTIOUS_T1;
      const i1 = await step(pick(moves1, `What will ${name} do?`, cautious1));
      const m1 = moves1[i1];
      if (m1.synergy) {
        audio.play('buff');
        pulse(ui.meMon, 'duel-buff', 900);
        await step(say(`Arc synergy! ${name}'s whole journey powers up ${m1.label}!`, { auto: reducedMotion() ? 700 : 1300 }));
      }
      if (m1.heal > 0 && !m1.power) {
        // A heal / non-damaging pick doesn't "hit" Rival Fate: it's a prep turn
        audio.play('buff');
        pulse(ui.meMon, 'duel-buff', 900);
        await step(say(`${name} used ${m1.label}!`, { auto: reducedMotion() ? 700 : 1150 }));
        await step(say(`${name} steadied up for ${city} — ready for anything!`));
        await step(say(`${FOE.name} watches closely… and makes its move!`));
      } else {
        const attack = side(async () => {
          pulse(ui.meMon, 'is-lunge', 320);
          await step(sleep(reducedMotion() ? 0 : 260));
          audio.play('hit');
          pulse(ui.foeMon, 'is-flash', 520);
          await step(drainHp('foe', 34, 800));
        });
        await step(say(`${name} used ${m1.label}!`, { auto: reducedMotion() ? 700 : 1150 }));
        await step(say(m1.line(city)));
        await attack;
        await step(say(`${FOE.name} is reeling… but it isn't done yet!`));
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
      await step(say(`${FOE.name} used ACHILLES SNAP!`, { auto: reducedMotion() ? 700 : 1350 }));
      await step(say(`A sudden, sharp pop in ${name}'s heel… It's a critical hit!`));
      await snap;
      ui.player.status.hidden = false;
      ui.player.box.classList.add('is-injured');
      await step(say(`${name} is INJURED! Every step toward ${city} hurts now…`));

      // ── Turn 3 ──
      const i3 = await step(pick(MOVES_T3, `What will ${name} do?`, CAUTIOUS_T3));
      const m3 = MOVES_T3[i3];
      pulse(ui.meMon, 'is-wobble', 700);
      await step(say(`${name} used ${m3.label}!`, { auto: reducedMotion() ? 600 : 950 }));
      const fall = drainHp('player', 0, 900);
      ui.meMon.classList.add('is-faint');
      await step(say(`${m3.tried(name)} but the Achilles tendon gave out! The Summer 2026 run is over.`));
      await step(fall);

      // ── Blackout ──
      audio.play('faint');
      root.classList.add('is-blackout');
      await step(say(`${name} blacked out! Rushing back to OTTAWA for surgery…`, { auto: 2400 }));
      await close(step, 'injured');
    } catch (e) {
      if (e !== CANCEL) { // never leave the player stuck behind a broken battle
        if (t === token) finish();
        throw e;
      }
    }
  }

  // ── Playable battle script (battle) ──
  async function battleScript(t, o, st) {
    const step = stepper(t);
    const P = o.playerName;
    const F = o.foe;
    const auto = () => (reducedMotion() ? 700 : 1100);
    const nameOf = (who) => (who === 'player' ? P : F.name);
    const other = (who) => (who === 'player' ? 'foe' : 'player');
    const monOf = (who) => (who === 'player' ? ui.meMon : ui.foeMon);

    function syncStatus() {
      for (const who of ['player', 'foe']) {
        const s = st[who];
        const tags = [];
        if (s.boost) tags.push(['ATK+', 'buff']);
        if (s.guard) tags.push(['GUARD', 'guard']);
        if (s.dazed) tags.push(['DAZED', 'daze']);
        const node = ui[who].status;
        node.textContent = tags.map((x) => x[0]).join(' ');
        node.dataset.kind = tags.length ? tags[0][1] : '';
        node.hidden = !tags.length;
      }
    }
    const lineOf = (m, who) => {
      if (!m.line) return '';
      try {
        return typeof m.line === 'function' ? String(m.line(nameOf(other(who)), nameOf(who)) || '') : String(m.line);
      } catch { return ''; }
    };
    const roll = (power, lv, mul) =>
      Math.round(power * (0.9 + Math.min(40, Math.max(1, lv)) * 0.015) * mul * (0.9 + Math.random() * 0.2));
    const sayAll = async (msgs) => { for (const msg of msgs) await step(say(msg)); };

    /** One move by `who` ('player' | 'foe'), fully animated and narrated. */
    async function act(who, m) {
      const isMe = who === 'player';
      const me = st[who];
      const foeKey = other(who);
      const them = st[foeKey];
      const myName = nameOf(who);
      const theirName = nameOf(foeKey);
      const used = `${isMe ? '' : 'Foe '}${myName} used ${m.label}!`;

      if (isMe && m.synergy) {
        audio.play('buff');
        pulse(ui.meMon, 'duel-buff', 900);
      }

      if (m.power > 0) {
        if (me.dazed) {
          me.dazed = false;
          syncStatus();
          if (Math.random() < (isMe ? ME_DAZE_MISS : FOE_DAZE_MISS)) {
            pulse(monOf(who), 'is-lunge', 320);
            await step(say(used, { auto: auto() }));
            await step(say(`${myName} is still dazzled… the attack missed!`));
            return;
          }
        }
        let mul = 1;
        if (me.boost) { mul *= BOOST_MUL; me.boost = false; }
        if (isMe && o.passive?.kind === 'wave_boost' && WAVE_TYPES.has(m.type)) mul *= PASSIVE_MUL;
        const pierce = m.effect === 'pierce';
        if (pierce) mul *= PIERCE_MUL;
        let guardNote = '';
        if (them.guard) {
          them.guard = false;
          if (pierce) guardNote = `${m.label} pierced right through ${theirName}'s guard!`;
          else { mul *= GUARD_MUL; guardNote = `${theirName}'s guard softened the blow!`; }
        }
        const critP = BASE_CRIT + m.crit + (isMe && o.passive?.kind === 'crit_boost' ? PASSIVE_CRIT : 0);
        const lv = isMe ? o.level : F.level;
        const hits = [];
        let hp = them.hp, total = 0, crits = 0;
        for (let k = 0; k < m.hits && hp > 0; k++) {
          const crit = Math.random() < critP;
          const d = Math.max(isMe ? MIN_DMG_ME : MIN_DMG_FOE, roll(m.power, lv, mul * (crit ? CRIT_MUL : 1)));
          hp = Math.max(0, hp - d);
          total += d;
          if (crit) crits++;
          hits.push({ hp, crit });
        }
        them.hp = hp;
        const heavy = total >= them.max * HEAVY_FRAC;
        const anim = side(async () => {
          pulse(monOf(who), 'is-lunge', 320);
          await step(sleep(reducedMotion() ? 0 : 270));
          for (let k = 0; k < hits.length; k++) {
            const h = hits[k];
            audio.play(h.crit ? 'critHit' : 'hit');
            pulse(monOf(foeKey), 'is-flash', 520);
            if (h.crit) pulse(ui.arena, 'is-crit', 640);
            if (heavy && (h.crit || !isMe)) pulse(ui.arena, 'is-shake', 560);
            await step(drainHp(foeKey, h.hp, 560));
            if (k < hits.length - 1) await step(sleep(reducedMotion() ? 0 : 140));
          }
        });
        await step(say(used, { auto: auto() }));
        await anim;
        syncStatus();
        const msgs = [];
        const flavour = lineOf(m, who);
        if (flavour) msgs.push(flavour);
        if (crits) msgs.push(crits > 1 ? 'Critical hits!' : 'A critical hit!');
        if (hits.length > 1) msgs.push(`Hit ${hits.length} times!`);
        if (guardNote) msgs.push(guardNote);
        await sayAll(msgs);
        if (them.hp <= 0) return; // fainted: no secondary effects
      } else {
        await step(say(used, { auto: auto() }));
        const flavour = lineOf(m, who);
        if (flavour) await step(say(flavour));
      }

      // ── Secondary effects ──
      if (m.heal > 0) {
        const to = Math.min(me.max, me.hp + m.heal);
        const gained = to - me.hp;
        me.hp = to;
        audio.play(m.type === 'SNACK' ? 'eat' : 'heal');
        pulse(monOf(who), 'duel-hit-heal', 800);
        pulse(ui[who].box, 'duel-hit-heal', 800);
        await step(drainHp(who, to, 700));
        await step(say(gained > 0 ? `${myName} restored ${gained} HP!` : `${myName}'s HP is already full!`));
      }
      if (m.effect === 'boost') {
        me.boost = true;
        audio.play('buff');
        pulse(monOf(who), 'duel-buff', 900);
        syncStatus();
        await step(say(`${myName}'s next attack is powered up!`));
      } else if (m.effect === 'guard') {
        me.guard = true;
        audio.play('shield');
        pulse(monOf(who), 'duel-shield', 900);
        syncStatus();
        await step(say(`${myName} braced for impact! The next hit will be halved.`));
      } else if (m.effect === 'dazzle') {
        them.dazed = true;
        audio.play('shutter');
        pulse(monOf(foeKey), 'is-flash', 520);
        syncStatus();
        await step(say(`${theirName} is dazzled! Its accuracy fell!`));
      }
    }

    /**
     * Foe AI: heal when low, finish a weak YOUSSEF, guard a boosted one, else cycle.
     * EVERY heal it picks (emergency or rotation) counts toward FOE_MAX_HEALS.
     */
    function foeChoice() {
      const m = foePlan();
      if (m && m.heal > 0) st.foeHeals++;
      return m;
    }
    function foePlan() {
      const ms = F.moves;
      const f = st.foe, p = st.player;
      const healsLeft = st.foeHeals < FOE_MAX_HEALS;
      const pureHeal = ms.find((m) => m.heal > 0 && !m.power);
      if (pureHeal && f.hp < f.max * 0.35 && healsLeft) return pureHeal;
      const dmg = ms.filter((m) => m.power > 0);
      const est = (m) => m.power * m.hits * (0.9 + Math.min(40, Math.max(1, F.level)) * 0.015) * 0.9 * (p.guard && m.effect !== 'pierce' ? GUARD_MUL : 1);
      const strongest = dmg.slice().sort((a, b) => est(b) - est(a))[0];
      if (strongest && p.hp <= est(strongest) && !st.foe.dazed) return strongest;
      const guard = ms.find((m) => m.effect === 'guard' && !m.power);
      if (guard && p.boost && !f.guard && st.lastFoe !== guard) return guard;
      const redundant = (m) => !m.power && (
        m === st.lastFoe
        || (m.effect === 'guard' && f.guard)
        || (m.effect === 'boost' && f.boost)
        || (m.effect === 'dazzle' && p.dazed)
        || (m.heal > 0 && (f.hp >= f.max * 0.8 || !healsLeft)));
      for (let k = 0; k < ms.length; k++) {
        const m = ms[(st.foeIdx + k) % ms.length];
        if (redundant(m)) continue;
        st.foeIdx = (st.foeIdx + k + 1) % ms.length;
        return m;
      }
      return strongest || ms.find((m) => !(m.heal > 0 && !m.power && !healsLeft)) || ms[0];
    }

    try {
      await intro(step);
      if (F.intro) await step(say(F.intro));
      await step(say(F.title ? `${F.name} (${F.title}) challenges you!` : `${F.name} challenges you!`));

      const spent = (i) => Number.isInteger(st.pp[i]) && st.pp[i] <= 0;
      for (;;) {
        // Escape's cautious move falls back to the first usable one once its PP is gone
        const cautious = spent(o.cautious) ? Math.max(0, o.moves.findIndex((_, k) => !spent(k))) : o.cautious;
        const i = await step(pick(o.moves, `What will ${P} do?`, cautious, st.lastPick, st.pp));
        st.lastPick = i;
        if (spent(i)) {
          audio.play('bump');
          await step(say(NO_PP_LINE, { auto: auto() }));
          continue;
        }
        if (Number.isInteger(st.pp[i])) st.pp[i]--;
        st.turns++;
        await act('player', o.moves[i]);
        if (st.foe.hp <= 0) break;

        const fm = foeChoice();
        st.lastFoe = fm;
        await act('foe', fm);
        if (st.player.hp <= 0) break;

        if (o.passive?.kind === 'regen' && st.player.hp < st.player.max) {
          const to = Math.min(st.player.max, st.player.hp + REGEN_HP);
          const gained = to - st.player.hp;
          st.player.hp = to;
          audio.play('select');
          pulse(ui.player.box, 'duel-hit-heal', 800);
          await step(drainHp('player', to, 500));
          await step(say(`${o.passive.name} restored ${gained} HP!`, { auto: reducedMotion() ? 700 : 1200 }));
        }
      }

      if (st.foe.hp <= 0) {
        ui.foeMon.classList.add('is-faint');
        await step(say(`Foe ${F.name} fainted!`, { auto: reducedMotion() ? 700 : 1200 }));
        audio.play('victory');
        ui.arena.classList.add('is-victory');
        await step(say(F.victoryLine || `You defeated ${F.name}!`));
        await close(step, { outcome: 'won', remainingHp: Math.max(1, Math.round(st.player.hp)), turns: st.turns });
      } else {
        ui.meMon.classList.add('is-faint');
        audio.play('faint');
        root.classList.add('is-blackout');
        await step(say(F.defeatLine || `${P} took a breather to regroup!`));
        await close(step, { outcome: 'lost', remainingHp: 0, turns: st.turns });
      }
    } catch (e) {
      if (e !== CANCEL) {
        if (t === token) finish();
        throw e;
      }
    }
  }

  function finish(value) {
    if (!resolveRun) return;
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
   * @returns {Promise<'injured'>}
   */
  function run({ playerName = 'YOUSSEF', level = 1, city = 'PARIS', playerCanvas = null, rivalCanvas = null, moves = null } = {}) {
    const opts = {
      playerName: upper(playerName, 'YOUSSEF'),
      level: Math.max(1, Math.floor(Number(level)) || 1),
      city: upper(city, 'PARIS'),
      playerCanvas, rivalCanvas,
      moves: storyMoves(moves),
    };
    return open({
      ...opts,
      title: 'Story battle',
      foe: { name: FOE.name, level: FOE.level, sub: FOE.sub, max: 100, hp: 100 },
      me: { max: 100, hp: 100 },
      passive: null,
      foePx: FATE_PX,
    }, () => 'injured', (t) => script(t, opts));
  }

  /**
   * A real, playable turn-based battle (Arc bosses, rivals).
   * @param {object} [opts]
   * @param {string} [opts.playerName]
   * @param {number} [opts.level]
   * @param {number} [opts.hp] starting HP (clamped to 1…maxHp)
   * @param {number} [opts.maxHp]
   * @param {Array<{id:string,label:string,type:string,power?:number,heal?:number,hits?:number,crit?:boolean|number,
   *   effect?:'dazzle'|'boost'|'pierce'|'guard',desc?:string,line?:string|function,synergy?:boolean}>} [opts.moves]
   * @param {{name:string,desc?:string,kind:'wave_boost'|'crit_boost'|'regen'}|null} [opts.passive]
   * @param {{id?:string,name:string,title?:string,level?:number,maxHp?:number,intro?:string,
   *   victoryLine?:string,defeatLine?:string,moves?:object[]}} [opts.foe]
   * @param {HTMLCanvasElement|null} [opts.playerCanvas]
   * @param {HTMLCanvasElement|HTMLCanvasElement[]|null} [opts.foeCanvas] one frame, or [frame0, frame1]
   * @returns {Promise<{outcome:'won'|'lost', remainingHp:number, turns:number, interrupted?:true}>}
   *   (an interrupted battle — re-entry or an internal error — settles as
   *   { outcome: 'lost', remainingHp: <current HP>, turns, interrupted: true })
   */
  function battle({
    playerName = 'YOUSSEF', level = 1, hp = 100, maxHp = 100, moves = [], passive = null,
    foe = {}, playerCanvas = null, foeCanvas = null,
  } = {}) {
    const max = Math.max(1, Math.round(num(maxHp, 100)));
    const foeMax = Math.max(1, Math.round(num(foe?.maxHp, 100)));
    const myMoves = (Array.isArray(moves) && moves.length ? moves : DEFAULT_BATTLE_MOVES)
      .filter(Boolean).slice(0, 4).map(normMove);
    const foeMoves = (Array.isArray(foe?.moves) && foe.moves.length ? foe.moves : DEFAULT_FOE_MOVES)
      .filter(Boolean).map(normMove);
    const pas = passive && passive.name
      ? { name: upper(passive.name, 'TRAVELER'), desc: passive.desc ? String(passive.desc) : '', kind: passive.kind || null }
      : null;
    const o = {
      playerName: upper(playerName, 'YOUSSEF'),
      level: Math.max(1, Math.floor(Number(level)) || 1),
      moves: myMoves.length ? myMoves : DEFAULT_BATTLE_MOVES.map(normMove),
      passive: pas,
      foe: {
        id: String(foe?.id ?? 'rival'),
        name: upper(foe?.name, 'RIVAL'),
        title: foe?.title ? upper(foe.title, '') : '',
        level: Math.max(1, Math.floor(num(foe?.level, 1))),
        maxHp: foeMax,
        intro: foe?.intro ? String(foe.intro) : '',
        victoryLine: foe?.victoryLine ? String(foe.victoryLine) : '',
        defeatLine: foe?.defeatLine ? String(foe.defeatLine) : '',
        moves: foeMoves.length ? foeMoves : DEFAULT_FOE_MOVES.map(normMove),
      },
    };
    o.cautious = safestIndex(o.moves, o.moves.length - 1);
    const startHp = Math.max(1, Math.min(max, Math.round(num(hp, max))));
    const st = {
      turns: 0, lastPick: 0, foeIdx: 0, foeHeals: 0, lastFoe: null,
      // uses left per move index (null = unlimited) — heal moves carry pp: 2
      pp: o.moves.map((m) => (m.pp ? m.pp : null)),
      player: { hp: startHp, max, boost: false, guard: false, dazed: false },
      foe: { hp: foeMax, max: foeMax, boost: false, guard: false, dazed: false },
    };
    return open({
      playerName: o.playerName, level: o.level, playerCanvas, rivalCanvas: foeCanvas,
      title: 'Battle',
      foe: { name: o.foe.name, level: o.foe.level, sub: o.foe.title, max: foeMax, hp: foeMax },
      me: { max, hp: startHp },
      passive: pas,
      foePx: RIVAL_PX,
    }, () => ({
      outcome: 'lost', remainingHp: Math.max(0, Math.round(st.player.hp)), turns: st.turns, interrupted: true,
    }), (t) => battleScript(t, o, st));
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
        const row = b.active >> 1, col = b.active & 1;
        if (KEY_LEFT.includes(c) || KEY_RIGHT.includes(c)) { e.preventDefault(); moveCursor(row * 2 + (col ^ 1)); return true; }
        if (KEY_UP.includes(c) || KEY_DOWN.includes(c)) { e.preventDefault(); moveCursor((row ^ 1) * 2 + col); return true; }
      }
      if (KEY_CONFIRM.includes(c)) { e.preventDefault(); if (!e.repeat) this.confirm(); return true; }
      if (KEY_CANCEL.includes(c)) { e.preventDefault(); if (!e.repeat) this.back(); return true; }
      return true; // swallow everything else while the battle is up
    },
  };
}
