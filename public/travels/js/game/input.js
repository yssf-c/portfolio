// ═══════════════════════════════════════════════
// INPUT — keyboard, click/tap-to-walk, touch pad.
// Never hijacks Cmd/Ctrl/Alt combos or F-keys,
// and ignores typing inside form fields.
// ═══════════════════════════════════════════════

const KEY_DIR = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
};
const ACTION_KEYS = new Set(['Space', 'Enter', 'NumpadEnter', 'KeyE', 'KeyZ']);

export function isTypingTarget(el) {
  if (!el || !(el instanceof Element)) return false;
  const tag = el.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
}

export function isModifiedKey(e) {
  return e.metaKey || e.ctrlKey || e.altKey || /^F\d{1,2}$/.test(e.key || '');
}

// A held direction's life across pauses (a dialogue, a scene, a door):
//   LIVE     walks
//   PAUSED   held while the game was busy; waits for resume() (after a short grace)
//   RESUMED  walks again on the same press; it never re-triggers a bump interaction,
//            and a second pause on it makes it DEAD
//   DEAD     ignored until the key / pad button is released and pressed again
export const LIVE = 0, PAUSED = 1, RESUMED = 2, DEAD = 3;

/**
 * The held-direction book-keeping, pure (no DOM) so it can be tested:
 * press / release / suspend / resume / current / clear.
 */
export function createHeld(now = () => performance.now()) {
  // at most four entries (one per direction): a plain array, so the per-frame
  // reads below never allocate an iterator
  const held = []; // { dir, order, at, phase }
  let order = 0;
  const find = (dir) => { for (let i = 0; i < held.length; i++) if (held[i].dir === dir) return i; return -1; };
  // current() reuses one object: it runs every frame
  const cur = { dir: null, order: 0, heldMs: 0, resumed: false };
  return {
    press(dir) {
      if (find(dir) < 0) held.push({ dir, order: ++order, at: now(), phase: LIVE });
    },
    /** Pressed while the game was busy (a banner, a dialogue): it waits for resume(). */
    pressPaused(dir) {
      if (find(dir) < 0) held.push({ dir, order: ++order, at: now(), phase: PAUSED });
    },
    release(dir) { const i = find(dir); if (i >= 0) held.splice(i, 1); },
    has: (dir) => find(dir) >= 0,
    phase(dir) { const i = find(dir); return i < 0 ? -1 : held[i].phase; },
    get size() { return held.length; },
    clear() { held.length = 0; },
    /** The game went busy: every held press waits; a resumed one is spent. */
    suspend() {
      for (let i = 0; i < held.length; i++) {
        const h = held[i];
        if (h.phase === LIVE) h.phase = PAUSED;
        else if (h.phase === RESUMED) h.phase = DEAD;
      }
    },
    /** The game is free again (after the grace): paused presses walk on. */
    resume() {
      let any = false;
      for (let i = 0; i < held.length; i++) if (held[i].phase === PAUSED) { held[i].phase = RESUMED; any = true; }
      return any;
    },
    /** True while some press waits for resume(). */
    get waiting() {
      for (let i = 0; i < held.length; i++) if (held[i].phase === PAUSED) return true;
      return false;
    },
    /** Most recently pressed direction that may walk (null if none). Reused object. */
    current() {
      let best = null;
      for (let i = 0; i < held.length; i++) {
        const h = held[i];
        if ((h.phase === LIVE || h.phase === RESUMED) && (!best || h.order > best.order)) best = h;
      }
      if (!best) return null;
      cur.dir = best.dir; cur.order = best.order; cur.heldMs = now() - best.at; cur.resumed = best.phase === RESUMED;
      return cur;
    },
  };
}

/**
 * @param {object} o
 * @param {HTMLCanvasElement} o.canvas
 * @param {() => string} o.mode  'play' | anything else (UI owns the keys)
 * @param {object} o.on  { action, menu, map, runToggle, camera, quests, tap(clientX, clientY), gesture }
 */
export function createInput({ canvas, mode, on }) {
  const held = createHeld();
  let shift = false;
  let touchRun = false;
  // A held down (keyboard action keys, the touch A button, or a mouse /
  // finger held on the map) — the Caminito's Clip-In reads it
  let aKey = false, aPad = false, aPointer = false, aPointerAt = 0;

  const press = (dir) => held.press(dir);
  const release = (dir) => held.release(dir);

  window.addEventListener('keydown', (e) => {
    on.gesture?.();
    if (isModifiedKey(e) || isTypingTarget(e.target)) return;
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') { shift = true; return; }
    if (mode() !== 'play') {
      // a direction that goes down while the game is busy (a "GO" banner, the
      // last line of a dialogue) is remembered: still held when play resumes,
      // it walks — so a run can be started by holding the key ready
      const d = KEY_DIR[e.code];
      if (d && !e.repeat) held.pressPaused(d);
      return;
    }
    const dir = KEY_DIR[e.code];
    if (dir) {
      e.preventDefault();
      // An auto-repeat of a key the game never saw go down (it went down
      // inside a menu or a dialogue, or was cleared) is not a new press
      if (!e.repeat || held.has(dir)) press(dir);
      return;
    }
    if (ACTION_KEYS.has(e.code)) aKey = true;
    if (e.repeat) return;
    if (ACTION_KEYS.has(e.code)) { e.preventDefault(); on.action?.(); }
    else if (e.code === 'KeyM') { e.preventDefault(); on.map?.(); }
    // (Tab keeps its browser default so keyboard users can reach the HUD buttons)
    else if (e.code === 'Escape' || e.code === 'KeyX') { e.preventDefault(); on.menu?.(); }
    else if (e.code === 'KeyR') { e.preventDefault(); on.runToggle?.(); }
    else if (e.code === 'KeyC') { e.preventDefault(); on.camera?.(); }   // Sony A7III snap
    else if (e.code === 'KeyQ') { e.preventDefault(); on.quests?.(); }   // Quests tab
  });

  window.addEventListener('keyup', (e) => {
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') shift = false;
    if (ACTION_KEYS.has(e.code)) aKey = false;
    const dir = KEY_DIR[e.code];
    if (dir) release(dir);
  });

  const clearAll = () => { held.clear(); shift = false; aKey = false; aPad = false; aPointer = false; };
  window.addEventListener('blur', clearAll);
  document.addEventListener('visibilitychange', () => { if (document.hidden) clearAll(); });

  // Click / tap on the map
  canvas.addEventListener('pointerdown', (e) => {
    on.gesture?.();
    if (mode() !== 'play' || e.button > 0) return;
    aPointer = true; aPointerAt = performance.now();
    on.tap?.(e.clientX, e.clientY);
  });
  const pointerUp = () => { aPointer = false; aPad = false; };
  window.addEventListener('pointerup', pointerUp);
  window.addEventListener('pointercancel', pointerUp);

  // ── Touch D-pad ──
  function bindPad(root) {
    if (!root) return;
    root.querySelectorAll('[data-pad]').forEach((btn) => {
      const dir = btn.dataset.pad;
      const down = (e) => {
        e.preventDefault();
        on.gesture?.();
        btn.setPointerCapture?.(e.pointerId);
        btn.classList.add('is-down');
        if (mode() === 'play') press(dir); else held.pressPaused(dir);
      };
      const up = () => { btn.classList.remove('is-down'); release(dir); };
      btn.addEventListener('pointerdown', down);
      btn.addEventListener('pointerup', up);
      btn.addEventListener('pointercancel', up);
      btn.addEventListener('lostpointercapture', up);
      btn.addEventListener('contextmenu', (e) => e.preventDefault());
    });
    const a = root.querySelector('[data-btn="a"]');
    const b = root.querySelector('[data-btn="b"]');
    a?.addEventListener('pointerdown', (e) => {
      e.preventDefault(); on.gesture?.();
      aPad = true;
      if (mode() === 'play') on.action?.();
      else (on.uiHold || on.uiConfirm)?.();
    });
    b?.addEventListener('pointerdown', (e) => {
      e.preventDefault(); on.gesture?.();
      if (mode() === 'play') { touchRun = !touchRun; b.classList.toggle('is-on', touchRun); }
      else on.uiBack?.();
    });
  }

  return {
    bindPad,
    clear: clearAll,
    /**
     * A keydown an overlay consumed before it reached us (main.js stops it at
     * the UI layer): a direction still counts as held down for when play
     * resumes, exactly as if our own listener had seen it.
     */
    notePausedKey(e) {
      const d = KEY_DIR[e?.code];
      if (d && !e.repeat && !isModifiedKey(e)) held.pressPaused(d);
    },
    /**
     * The game went busy (a dialogue, a scene, a door): held directions stop
     * walking but are remembered; the A / pointer holds are dropped.
     */
    suspend() { held.suspend(); aKey = false; aPad = false; aPointer = false; },
    /** The game is free again: directions still physically held walk on. */
    resume: () => held.resume(),
    /** Some held direction is waiting for resume(). */
    get waiting() { return held.waiting; },
    get running() { return shift || touchRun; },
    /**
     * Most recently pressed direction that may walk, plus how long it's been
     * held and whether it survived a pause ({ dir, order, heldMs, resumed };
     * one reused object — read it, don't keep it).
     */
    current: () => held.current(),
    anyHeld() { return held.size > 0; },
    /** A is held right now (action key, touch A, or a press held on the map). */
    // (a press on the map counts once it is held past a click, so click-to-walk still walks)
    get actionHeld() { return aKey || aPad || (aPointer && performance.now() - aPointerAt > 260); },
  };
}
