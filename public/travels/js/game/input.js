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
    const dir = KEY_DIR[e.code];
    if (dir) release(dir);
  });

  const clearAll = () => { held.clear(); shift = false; };
  window.addEventListener('blur', clearAll);
  document.addEventListener('visibilitychange', () => { if (document.hidden) clearAll(); });

  // Click / tap on the map
  canvas.addEventListener('pointerdown', (e) => {
    on.gesture?.();
    if (mode() !== 'play' || e.button > 0) return;
    on.tap?.(e.clientX, e.clientY);
  });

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
        if (mode() === 'play') press(dir);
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
      if (mode() === 'play') on.action?.();
      else on.uiConfirm?.();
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
    get running() { return shift || touchRun; },
    /** Most recently pressed direction still held, plus how long it's been held */
    current() {
      let best = null, bestOrder = -1;
      for (const [dir, o] of held) if (o > bestOrder) { best = dir; bestOrder = o; }
      return best ? { dir: best, order: bestOrder, heldMs: performance.now() - (pressedAt.get(best) || 0) } : null;
    },
    anyHeld() { return held.size > 0; },
  };
}
