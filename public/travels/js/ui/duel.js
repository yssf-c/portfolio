// ═══════════════════════════════════════════════
// DUEL — a scripted, GBA-style story battle:
// YOUSSEF vs RIVAL FATE (SUMMER '26 GUARDIAN).
//
//   Turn 1  player picks a move → strong hit
//   Turn 2  RIVAL FATE uses ACHILLES SNAP → crit,
//           HP 100 → 15, status INJURED
//   Turn 3  player picks a gritty move → the heel
//           gives out → blackout → resolves 'injured'
//
// Built only with el()/clear() — text via textContent. Every
// beat advances on Space/Enter/click after a tiny
// guard, action lines auto-advance, Escape never
// soft-locks, and a polite live region (inside the
// modal, so it's never inert) announces each line once.
// ═══════════════════════════════════════════════

import { el, clear } from './dom.js';

const GUARD_MS = 180;       // a held key from the overworld can't skip frame 1
const SHUTTER_MS = 420;     // battle-flash intro length
const CHAR_MS = 18;         // typewriter speed
const CLOSE_MS = 420;       // final fade before resolving
const HP_TICK_MS = 33;      // HP drain step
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
const FRAME_MS = 400;       // RIVAL FATE's two-frame idle flicker

// Turn 3: injured moves — none of them can win this one.
const MOVES_T3 = [
  { id: 'push', label: 'PUSH THROUGH', type: 'GRIT', tried: (n) => `${n} tried to push off…` },
  { id: 'stand', label: 'TRY TO STAND', type: 'GRIT', tried: (n) => `${n} tried to stand up…` },
  { id: 'help', label: 'CALL FOR HELP', type: 'SOS', tried: (n) => `Help is on the way! ${n} tried one more step…` },
  { id: 'defer', label: "DEFER TO '27", type: 'PLAN', tried: (n) => `${n} wanted one last step before planning for '27…` },
];
const CAUTIOUS_T3 = 3;

// ── Fallback pixel sprites (drawn on a canvas, never markup) ──
const PALETTE = {
  K: '#14101e', P: '#5a3a8a', Q: '#3e2866', R: '#ff4a3a', G: '#f2c23e',
  S: '#e8b48a', C: '#d8483c', B: '#3a6ad0', N: '#24304a',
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

export function createDuel(root, audio) {
  root.hidden = true;

  // Polite live region, rebuilt inside each .duel-screen: outside an
  // aria-modal dialog VoiceOver / Safari treat it as inert.
  let live = null;
  const announce = (msg) => { if (live) live.textContent = msg; };

  let resolveRun = null;   // settles the current run() promise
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

  // ── HP bars ──
  function paintHp(side, v) {
    const s = ui[side];
    const pct = Math.max(0, Math.min(100, v));
    s.fill.style.width = `${pct}%`;
    s.bar.dataset.level = hpLevel(pct);
    s.bar.setAttribute('aria-valuenow', String(Math.round(pct)));
    if (s.num) s.num.textContent = `${Math.round(pct)}/100`;
    s.hp = pct;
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

  function pick(moves, prompt, cautious) {
    return wait((done) => {
      clear(ui.moves);
      const btns = moves.map((m, i) => el('button', {
        type: 'button', class: `duel-move t-${m.type.toLowerCase()}`,
        'aria-label': `${m.label}, ${m.type} move`,
        dataset: { move: m.id },
        onpointerenter: () => moveCursor(i, { focus: false }),
        onclick: (e) => { e.stopPropagation(); pickNow(i); },
      },
      el('span', { class: 'duel-caret', 'aria-hidden': 'true', text: '▶' }),
      el('span', { class: 'duel-move-lbl px', text: m.label }),
      el('span', { class: 'duel-move-type px', 'aria-hidden': 'true', text: m.type })));
      ui.moves.append(...btns);
      ui.moves.setAttribute('aria-label', prompt);
      ui.text.textContent = prompt;
      ui.next.hidden = true;
      ui.moves.hidden = false;
      ui.cmd.classList.add('is-choosing');
      // No live announcement here: focusing the move button reads the
      // group's prompt + the move label, so the prompt is heard once.
      beat = { kind: 'pick', btns, active: 0, cautious, done };
      beatAt = performance.now();
      paintMoves();
      btns[0].focus({ preventScroll: true });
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
  function hudBox(side, name, level, sub) {
    const fill = el('i', { class: 'duel-hp-fill' });
    const bar = el('span', {
      class: 'duel-hp-bar', role: 'meter', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': '100',
      'aria-label': `${name} HP`, dataset: { level: 'hi' },
    }, fill);
    const num = side === 'player' ? el('span', { class: 'duel-hp-num px', text: '100/100' }) : null;
    const status = side === 'player' ? el('span', { class: 'duel-status px', hidden: true, text: 'INJURED' }) : null;
    const box = el('div', { class: `duel-hud ${side}` },
      el('div', { class: 'duel-hud-row' },
        el('span', { class: 'duel-hud-name px', text: name }),
        status,
        el('span', { class: 'duel-hud-lv px', text: `LV ${level}` })),
      sub ? el('div', { class: 'duel-hud-sub px', text: sub }) : null,
      el('div', { class: 'duel-hp' },
        el('span', { class: 'duel-hp-tag px', 'aria-hidden': 'true', text: 'HP' }),
        bar),
      num);
    return { box, fill, bar, num, status, hp: 100 };
  }

  function build({ playerName, level, rivalCanvas, playerCanvas }) {
    clear(root);
    const foe = hudBox('foe', FOE.name, FOE.level, FOE.sub);
    const me = hudBox('player', playerName, level, null);
    // rivalCanvas: one canvas, or [frame0, frame1] for a two-frame idle
    const frames = (Array.isArray(rivalCanvas) ? rivalCanvas : [rivalCanvas]).filter(Boolean);
    const foeSprite = spriteFrom(frames[0], FATE_PX, 'duel-sprite');
    const foeMon = el('div', { class: 'duel-mon foe' }, foeSprite);
    const meMon = el('div', { class: 'duel-mon player' }, spriteFrom(playerCanvas, TRAINER_PX, 'duel-sprite'));

    const arena = el('div', { class: 'duel-arena' },
      el('span', { class: 'duel-sky', 'aria-hidden': 'true' }),
      el('span', { class: 'duel-plat foe', 'aria-hidden': 'true' }),
      el('span', { class: 'duel-plat player', 'aria-hidden': 'true' }),
      foeMon, meMon, foe.box, me.box,
      el('span', { class: 'duel-redflash', 'aria-hidden': 'true' }),
      el('span', { class: 'duel-blackout', 'aria-hidden': 'true' }));

    const text = el('p', { class: 'duel-text', 'aria-hidden': 'true' });
    const next = el('span', { class: 'duel-next', 'aria-hidden': 'true', text: '▼', hidden: true });
    const box = el('div', { class: 'duel-box' }, text, next);
    const moves = el('div', { class: 'duel-moves', role: 'group', hidden: true });
    const cmd = el('div', { class: 'duel-cmd' }, box, moves);

    const titleId = 'duel-title';
    const screen = el('div', {
      class: 'duel-screen', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': titleId, tabindex: '-1',
    },
    el('h2', { class: 'sr-only', id: titleId, text: `Story battle: ${playerName} versus ${FOE.name}` }),
    arena, cmd);
    live = el('p', { class: 'sr-only', 'aria-live': 'polite', 'aria-atomic': 'true' });
    screen.append(live);

    // Click / tap anywhere on the battle (but not a move button) advances narration
    screen.addEventListener('click', () => { if (beat && beat.kind === 'say') advance(); });

    const shutter = el('div', { class: 'duel-shutter', 'aria-hidden': 'true' },
      Array.from({ length: 8 }, (_, i) => el('i', { style: { '--i': String(i) } })));

    root.append(screen, shutter);
    ui = { screen, arena, cmd, box, text, next, moves, shutter, foeMon, meMon, foe, player: me };
    paintHp('foe', 100);
    paintHp('player', 100);
    animateFoe(foeSprite, frames);
  }

  /** Alternate RIVAL FATE's two frames (timers die with cancelAll / finish). */
  function animateFoe(target, frames) {
    if (frames.length < 2 || reducedMotion() || target.classList.contains('is-fallback')) return;
    const alt = spriteFrom(frames[1], FATE_PX, 'duel-sprite');
    if (alt.classList.contains('is-fallback') || alt.width !== target.width || alt.height !== target.height) return;
    const base = spriteFrom(frames[0], FATE_PX, 'duel-sprite'); // a detached copy of frame 0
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

  // ── Script ──
  async function script(t, opts) {
    const step = async (p) => {
      const v = await p;
      if (t !== token || v === CANCEL) throw CANCEL;
      return v;
    };
    // Animations run alongside narration; mark them handled now, await them later
    const side = (fn) => { const p = fn(); p.catch(() => {}); return p; };
    const name = opts.playerName;
    const city = opts.city;
    try {
      // Intro: dark-gold shutter wipe, then both sides slide in
      audio.play('battleStart');
      if (!reducedMotion()) {
        ui.shutter.classList.add('is-on');
        await step(sleep(SHUTTER_MS));
      }
      ui.shutter.hidden = true;
      ui.arena.classList.add('is-in');

      await step(say(`The road to ${city} shimmers… something is blocking the way!`));
      await step(say(`SUMMER '26 GUARDIAN ${FOE.name} wants to battle!`));

      // ── Turn 1 ──
      const i1 = await step(pick(MOVES_T1, `What will ${name} do?`, CAUTIOUS_T1));
      const m1 = MOVES_T1[i1];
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
      root.classList.add('is-closing');
      await step(sleep(reducedMotion() ? 0 : CLOSE_MS));
      finish();
    } catch (e) {
      if (e !== CANCEL) { // never leave the player stuck behind a broken battle
        if (t === token) finish();
        throw e;
      }
    }
  }

  function finish() {
    if (!resolveRun) return;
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
    const f = lastFocus;
    lastFocus = null;
    if (f && f.focus && f.isConnected) f.focus({ preventScroll: true });
    r('injured');
  }

  /**
   * @param {object} [opts]
   * @param {string} [opts.playerName]
   * @param {number} [opts.level]
   * @param {string} [opts.city] the sticker city whose road gets blocked
   * @param {HTMLCanvasElement|null} [opts.playerCanvas]
   * @param {HTMLCanvasElement|HTMLCanvasElement[]|null} [opts.rivalCanvas] one frame, or [frame0, frame1]
   * @returns {Promise<'injured'>}
   */
  function run({ playerName = 'YOUSSEF', level = 1, city = 'PARIS', playerCanvas = null, rivalCanvas = null } = {}) {
    if (resolveRun) {
      // Re-entered while open: settle the old promise, keep the original focus target
      token++;
      cancelAll();
      const r = resolveRun;
      resolveRun = null;
      r('injured');
    } else {
      lastFocus = document.activeElement;
    }
    const t = ++token;
    const opts = {
      playerName: String(playerName || 'YOUSSEF').toUpperCase(),
      level: Math.max(1, Math.floor(Number(level)) || 1),
      city: String(city || 'PARIS').toUpperCase(),
      playerCanvas, rivalCanvas,
    };
    root.classList.remove('is-blackout', 'is-closing');
    build(opts);
    root.hidden = false;
    void root.offsetWidth; // flush so the fade-in transition runs
    root.classList.add('is-open');
    document.addEventListener('focusin', onFocusIn, true);
    ui.screen.focus({ preventScroll: true });
    beatAt = performance.now();
    const p = new Promise((r) => { resolveRun = r; });
    script(t, opts).catch(() => { /* finish() already freed the player */ });
    return p;
  }

  // Tapping the dim backdrop doesn't steal focus or select text
  root.addEventListener('pointerdown', (e) => { if (e.target === root) e.preventDefault(); });
  root.addEventListener('click', (e) => { if (e.target === root && beat && beat.kind === 'say') advance(); });

  return {
    get open() { return !!resolveRun; },
    run,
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
