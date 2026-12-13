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

/**
 * @param {object} o
 * @param {HTMLCanvasElement} o.canvas
 * @param {() => string} o.mode  'play' | anything else (UI owns the keys)
 * @param {object} o.on  { action, menu, map, runToggle, camera, quests, tap(clientX, clientY), gesture }
 */
export function createInput({ canvas, mode, on }) {
  const held = new Map(); // dir → press order
  let order = 0;
  let shift = false;
  let touchRun = false;
  const pressedAt = new Map();
  // A held down (keyboard action keys, the touch A button, or a mouse /
  // finger held on the map) — the Caminito's Clip-In reads it
  let aKey = false, aPad = false, aPointer = false, aPointerAt = 0;

  function press(dir) {
    if (!held.has(dir)) { held.set(dir, ++order); pressedAt.set(dir, performance.now()); }
  }
  function release(dir) { held.delete(dir); }

  window.addEventListener('keydown', (e) => {
    on.gesture?.();
    if (isModifiedKey(e) || isTypingTarget(e.target)) return;
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') { shift = true; return; }
    if (mode() !== 'play') return;
    const dir = KEY_DIR[e.code];
    if (dir) {
      e.preventDefault();
      press(dir);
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

  // Touch / pointer holds: released on cancel, blur and layer change, so a
  // finger lifted over another layer can never leave Youssef walking
  const padDirs = new Set();
  let padRoot = null;
  const releaseTouch = () => {
    for (const d of padDirs) release(d);
    padDirs.clear();
    aPad = false; aPointer = false;
    padRoot?.querySelectorAll('.is-down').forEach((n) => n.classList.remove('is-down'));
  };
  const clearAll = () => { held.clear(); shift = false; aKey = false; releaseTouch(); };
  window.addEventListener('blur', clearAll);
  document.addEventListener('visibilitychange', () => { if (document.hidden) clearAll(); });
  if (typeof MutationObserver !== 'undefined' && document.body) {
    let lastMode = document.body.dataset.mode;
    new MutationObserver(() => {
      const m = document.body.dataset.mode;
      if (m !== lastMode) { lastMode = m; releaseTouch(); }
    }).observe(document.body, { attributes: true, attributeFilter: ['data-mode'] });
  }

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
    padRoot = root;
    root.querySelectorAll('[data-pad]').forEach((btn) => {
      const dir = btn.dataset.pad;
      const down = (e) => {
        e.preventDefault();
        on.gesture?.();
        try { btn.setPointerCapture?.(e.pointerId); } catch { /* pointer already gone */ }
        btn.classList.add('is-down');
        if (mode() === 'play') { press(dir); padDirs.add(dir); }
      };
      const up = () => { btn.classList.remove('is-down'); release(dir); padDirs.delete(dir); };
      btn.addEventListener('pointerdown', down);
      btn.addEventListener('pointerup', up);
      btn.addEventListener('pointercancel', up);
      btn.addEventListener('lostpointercapture', up);
      btn.addEventListener('contextmenu', (e) => e.preventDefault());
      // assistive activation (a click with no pointer behind it, detail 0):
      // one short step, never a second action after a real press
      btn.addEventListener('click', (e) => {
        if (e.detail !== 0 || mode() !== 'play') return;
        press(dir);
        setTimeout(() => release(dir), 140);
      });
    });
    const a = root.querySelector('[data-btn="a"]');
    const b = root.querySelector('[data-btn="b"]');
    a?.addEventListener('pointerdown', (e) => {
      e.preventDefault(); on.gesture?.();
      try { a.setPointerCapture?.(e.pointerId); } catch { /* pointer already gone */ }
      a.classList.add('is-down');
      aPad = true;
      if (mode() === 'play') on.action?.();
      else (on.uiHold || on.uiConfirm)?.();
    });
    b?.addEventListener('pointerdown', (e) => {
      e.preventDefault(); on.gesture?.();
      try { b.setPointerCapture?.(e.pointerId); } catch { /* pointer already gone */ }
      b.classList.add('is-down');
      if (mode() === 'play') setRun(!touchRun);
      else on.uiBack?.();
    });
    // the run toggle is a real state: shown on the key and exposed to assistive tech
    function setRun(v) {
      touchRun = v;
      b?.classList.toggle('is-on', touchRun);
      b?.setAttribute('aria-pressed', touchRun ? 'true' : 'false');
    }
    a?.addEventListener('click', (e) => {
      if (e.detail !== 0) return;
      if (mode() === 'play') on.action?.();
      else on.uiConfirm?.();
    });
    b?.addEventListener('click', (e) => {
      if (e.detail !== 0) return;
      if (mode() === 'play') setRun(!touchRun);
      else on.uiBack?.();
    });
    for (const btn of [a, b]) {
      if (!btn) continue;
      const up = () => { btn.classList.remove('is-down'); if (btn === a) aPad = false; };
      btn.addEventListener('pointerup', up);
      btn.addEventListener('pointercancel', up);
      btn.addEventListener('lostpointercapture', up);
      btn.addEventListener('contextmenu', (e) => e.preventDefault());
    }
  }

  return {
    bindPad,
    clear: clearAll,
    get running() { return shift || touchRun; },
    /** Most recently pressed direction still held, plus how long it's been held */
    current() {
      let best = null, bestOrder = -1;
      for (const [dir, o] of held) if (o > bestOrder) { best = dir; bestOrder = o; }
      return best ? { dir: best, order: bestOrder, heldMs: performance.now() - (pressedAt.get(best) || 0) } : null;
    },
    anyHeld() { return held.size > 0; },
    /** A is held right now (action key, touch A, or a press held on the map). */
    // (a press on the map counts once it is held past a click, so click-to-walk still walks)
    get actionHeld() { return aKey || aPad || (aPointer && performance.now() - aPointerAt > 260); },
  };
}
