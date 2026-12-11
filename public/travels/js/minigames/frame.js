// ═══════════════════════════════════════════════
// MINIGAME FRAME — the shared overlay every
// minigame runs inside, with the hard-rule hint /
// skip behaviour (hint after 2 failures, skip after
// 3 — build spec "No soft-locks").
//
// HOW TO ADD A MINIGAME (js/minigames/<id>.js):
//   export const meta = { id: 'hoop', title: 'THE DRIVEWAY HOOP' };
//   export const TEXT = { title, instructions, hint, skip, … }   // or import from data/story/*.js
//   …pure, Node-testable logic functions…
//   export async function run(ctx) { … return { won, score }; }
//
// run(ctx) gets:
//   ctx.body          the play-area element (build DOM with el())
//   ctx.text          the minigame's text block (opts.text || mod.TEXT)
//   ctx.opts          the options passed to frame.run(mod, opts)
//   ctx.attempts      createAttempts() tracker — call attempts.fail() on
//                     every failed try, attempts.succeed() on a win; the
//                     frame shows HINT / SKIP from it automatically
//   ctx.setStatus(s)  one status line under the play area (also announced)
//   ctx.onPress(fn) / ctx.onRelease(fn)
//                     unified "A" input: Space / Enter / Z, a pointer on the
//                     play area, and the touch A button (frame.confirm()).
//                     Each returns an unsubscribe function.
//   ctx.onHint(fn)    called when the player asks for the hint (the frame
//                     already shows text.hint; use it to highlight things)
//   ctx.onTick(fn)    fn(now) every animation frame, driven by the game's
//                     single engine loop (main.js calls frame.tick(now) from
//                     onFrame) — never start a requestAnimationFrame loop
//   ctx.signal        AbortSignal, aborted on QUIT / SKIP / close — stop
//                     timers and resolve promptly
//   ctx.sleep(ms)     abortable timeout (rejects with the abort)
//   ctx.audio, ctx.reducedMotion
// The frame resolves frame.run() with { won, score, skipped }:
//   SKIP → { won: true, skipped: true, score: 0 } (counts as passed)
//   QUIT → { won: false, skipped: false, score: 0 }
// ═══════════════════════════════════════════════

import { el, clear } from '../ui/dom.js';
import { MINIGAME_TEXT } from '../../data/story/systems.js';

export const HINT_AFTER = 2;
export const SKIP_AFTER = 3;

/** Pure attempt tracker: hint after `hintAfter` failures, skip after `skipAfter`. */
export function createAttempts({ hintAfter = HINT_AFTER, skipAfter = SKIP_AFTER, onChange = null } = {}) {
  let fails = 0;
  let won = false;
  const api = {
    get fails() { return fails; },
    get won() { return won; },
    get canHint() { return fails >= hintAfter; },
    get canSkip() { return fails >= skipAfter; },
    fail() { fails++; onChange?.(api); return api; },
    succeed() { won = true; onChange?.(api); return api; },
    reset() { fails = 0; won = false; onChange?.(api); return api; },
  };
  return api;
}

export const fmt = (s, vars = {}) => String(s ?? '').replace(/\{(\w+)\}/g, (_, k) => (k in vars ? String(vars[k]) : `{${k}}`));

const CONFIRM_KEYS = ['Space', 'Enter', 'NumpadEnter', 'KeyZ', 'KeyE'];
const BACK_KEYS = ['Escape', 'KeyX'];
const reducedMotion = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

export function createMinigameFrame(root, audio = { play() {} }) {
  root.hidden = true;
  let session = null; // { resolve, ctrl, pressFns, releaseFns, hintFns, attempts, ui, pressed, lastFocus }

  function settle(result) {
    const s = session;
    if (!s) return;
    session = null;
    s.ctrl.abort();
    root.classList.remove('is-open');
    root.hidden = true;
    clear(root);
    const f = s.lastFocus;
    if (f && f.focus && f.isConnected) f.focus({ preventScroll: true });
    s.resolve({ won: !!result.won, score: Number(result.score) || 0, skipped: !!result.skipped });
  }

  function press() {
    const s = session;
    if (!s || s.pressed) return;
    s.pressed = true;
    for (const f of [...s.pressFns]) f();
  }
  function release() {
    const s = session;
    if (!s || !s.pressed) return;
    s.pressed = false;
    for (const f of [...s.releaseFns]) f();
  }

  function paintButtons() {
    const s = session;
    if (!s) return;
    const a = s.attempts;
    s.ui.hint.hidden = !a.canHint;
    s.ui.skip.hidden = !a.canSkip;
    s.ui.tries.textContent = a.fails ? fmt(MINIGAME_TEXT.tries, { n: a.fails }) : '';
  }

  function showHint() {
    const s = session;
    if (!s || !s.attempts.canHint) return;
    audio.play?.('select');
    s.ui.hintText.textContent = s.text.hint || '';
    s.ui.hintText.hidden = !s.text.hint;
    for (const f of [...s.hintFns]) f();
  }

  /**
   * Run a minigame module inside the frame.
   * @param {{meta?:{id:string,title:string}, TEXT?:object, run:(ctx:object)=>Promise<object>}} mod
   * @param {object} [opts] passed to the game as ctx.opts; opts.text overrides mod.TEXT
   * @returns {Promise<{won:boolean, score:number, skipped:boolean}>}
   */
  function run(mod, opts = {}) {
    if (session) settle({ won: false });
    const text = opts.text || mod.TEXT || {};
    const ctrl = new AbortController();
    const lastFocus = typeof document !== 'undefined' ? document.activeElement : null;
    return new Promise((resolve) => {
      const s = { resolve, ctrl, pressFns: new Set(), releaseFns: new Set(), hintFns: new Set(), tickFns: new Set(), pressed: false, text, lastFocus };
      session = s;
      s.attempts = createAttempts({ hintAfter: opts.hintAfter, skipAfter: opts.skipAfter, onChange: paintButtons });

      clear(root);
      const status = el('p', { class: 'mg-status', 'aria-live': 'polite' });
      const hintText = el('p', { class: 'mg-hint-text', hidden: true });
      const body = el('div', {
        class: 'mg-body',
        onpointerdown: (e) => { if (e.button > 0) return; e.preventDefault(); press(); },
        onpointerup: () => release(),
        onpointercancel: () => release(),
        onpointerleave: () => release(),
        oncontextmenu: (e) => e.preventDefault(),
      });
      const hint = el('button', { type: 'button', class: 'mg-btn mg-hint', hidden: true, text: MINIGAME_TEXT.hint, onclick: (e) => { e.stopPropagation(); showHint(); } });
      const skip = el('button', {
        type: 'button', class: 'mg-btn mg-skip', hidden: true,
        title: text.skip || MINIGAME_TEXT.skip, 'aria-label': text.skip || MINIGAME_TEXT.skip,
        onclick: (e) => { e.stopPropagation(); doSkip(); },
      }, el('span', { class: 'px', text: MINIGAME_TEXT.skip }), text.skip ? el('span', { class: 'mg-skip-line', text: text.skip }) : null);
      const quit = el('button', { type: 'button', class: 'mg-btn mg-quit', text: MINIGAME_TEXT.quit, onclick: (e) => { e.stopPropagation(); audio.play?.('back'); settle({ won: false }); } });
      const tries = el('span', { class: 'mg-tries px', 'aria-hidden': 'true' });
      const titleId = `mg-title-${mod.meta?.id || 'game'}`;
      const panel = el('div', { class: 'mg-panel', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': titleId, tabindex: '-1' },
        el('div', { class: 'mg-head' },
          el('h2', { class: 'mg-title px', id: titleId, text: text.title || mod.meta?.title || 'MINIGAME' }),
          tries),
        text.instructions ? el('p', { class: 'mg-instructions', text: text.instructions }) : null,
        body,
        status,
        hintText,
        el('div', { class: 'mg-actions' }, hint, skip, quit));
      root.append(panel);
      s.ui = { panel, body, status, hint, skip, quit, tries, hintText };
      root.hidden = false;
      void root.offsetWidth;
      root.classList.add('is-open');
      panel.focus({ preventScroll: true });

      function doSkip() {
        if (!s.attempts.canSkip) return;
        audio.play?.('select');
        setStatus(MINIGAME_TEXT.skipped);
        settle({ won: true, skipped: true, score: 0 });
      }
      s.skip = doSkip;

      function setStatus(str) { if (session === s) status.textContent = String(str ?? ''); }
      const sub = (set) => (fnc) => { set.add(fnc); return () => set.delete(fnc); };
      const sleep = (ms) => new Promise((res, rej) => {
        if (ctrl.signal.aborted) { rej(ctrl.signal.reason); return; }
        const id = setTimeout(res, ms);
        ctrl.signal.addEventListener('abort', () => { clearTimeout(id); rej(ctrl.signal.reason); }, { once: true });
      });
      const ctx = {
        body, text, opts, attempts: s.attempts, setStatus,
        onPress: sub(s.pressFns), onRelease: sub(s.releaseFns), onHint: sub(s.hintFns), onTick: sub(s.tickFns),
        signal: ctrl.signal, sleep, audio, reducedMotion: reducedMotion(),
      };
      paintButtons();
      Promise.resolve()
        .then(() => mod.run(ctx))
        .then((r) => { if (session === s) settle({ won: !!r?.won, score: r?.score || 0, skipped: false }); })
        .catch((err) => {
          if (session !== s) return; // aborted by quit / skip
          console.error('[travels] minigame error', err);
          settle({ won: false });
        });
    });
  }

  if (typeof window !== 'undefined') {
    // A held A that is let go anywhere still counts as a release
    window.addEventListener('keyup', (e) => { if (session && CONFIRM_KEYS.includes(e.code)) release(); });
    window.addEventListener('pointerup', () => { if (session) release(); });
  }

  return {
    get open() { return !!session; },
    run,
    /** Called once per engine frame (main.js onFrame) — drives ctx.onTick. */
    tick(now) {
      const s = session;
      if (!s || !s.tickFns.size) return;
      for (const f of s.tickFns) {
        try { f(now); } catch (err) { console.error('[travels] minigame tick', err); }
      }
    },
    close() { settle({ won: false }); },
    /** Touch A button: a tap = press + release on the next frame. */
    confirm() {
      if (!session) return;
      press();
      setTimeout(release, 0);
    },
    back() { if (session) { audio.play?.('back'); settle({ won: false }); } },
    onKey(e) {
      if (!session) return false;
      const c = e.code;
      if (c === 'Tab') {
        // keep focus inside the panel's buttons
        const btns = [...session.ui.panel.querySelectorAll('button:not([hidden])')];
        if (!btns.length) { e.preventDefault(); return true; }
        const i = btns.indexOf(document.activeElement);
        if (e.shiftKey ? i <= 0 : i === btns.length - 1) {
          e.preventDefault();
          (e.shiftKey ? btns[btns.length - 1] : btns[0]).focus();
        }
        return true;
      }
      // A focused HINT / SKIP / QUIT button answers Enter / Space itself
      const onBtn = document.activeElement?.classList?.contains('mg-btn');
      if (CONFIRM_KEYS.includes(c) && !onBtn) { e.preventDefault(); if (!e.repeat) press(); return true; }
      if (BACK_KEYS.includes(c)) { e.preventDefault(); if (!e.repeat) this.back(); return true; }
      if (c === 'KeyH') { e.preventDefault(); showHint(); return true; }
      return true; // swallow the rest while a minigame is up
    },
  };
}
