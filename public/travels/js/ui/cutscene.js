// ═══════════════════════════════════════════════
// CUTSCENE — Pixel-art animated sequence & transition overlay.
//
// Modes:
//  - play('arena_tipoff' | 'arena_fate') : full framed 240×150 animated pixel scene
//  - vs({ playerName, foeName, foeSub, foeType, foeCanvas }) : DS Pokémon VS cut-in
//  - wipe(midFn) : stepped pixel iris close -> midFn() -> iris open for doorways/rooms
//
// Built only with el()/clear() (no innerHTML), driven by a clean 18 FPS
// setInterval (no second requestAnimationFrame loop), skippable via
// Space/Enter/Click, and respectful of prefers-reduced-motion.
// ═══════════════════════════════════════════════

import { el, clear } from './dom.js';
import {
  CUT_W, CUT_H, drawArenaTipoffFrame, drawArenaLockdownFrame, drawArenaFateFrame,
  drawVsBannerFrame, drawIrisWipeFrame,
} from '../game/pixelart/cutscenes.js';

const FPS_MS = 55; // ~18 FPS authentic GBA/DS pixel animation cadence
const SKIP_GUARD_MS = 280;
const IRIS_CLOSE = 0.2;  // s: the iris closes and opens at the same speed
const IRIS_HOLD = 0.08;  // s: fully black while the map changes
function safePoint(fn) {
  try {
    const p = typeof fn === 'function' ? fn() : fn;
    if (p && Number.isFinite(p.x) && Number.isFinite(p.y)) return { x: p.x, y: p.y };
  } catch { /* the middle */ }
  return { x: 0.5, y: 0.5 };
}

const SCENES = {
  arena_tipoff: {
    dur: 5.2,
    draw: drawArenaTipoffFrame,
    captions: [
      [0.0, 'TIP-OFF AT THE ARENA · FIRST QUARTER'],
      [2.85, 'THE FLOODLIGHTS CUT OUT — ARENA LOCKDOWN'],
      [3.55, 'GROUND STOP · ALL EXITS SEALED'],
    ],
    cues: [
      [0.05, 'horn'],
      [2.24, 'itemGet'],
      [2.88, 'bump'],
      [3.50, 'select'],
      [4.42, 'bump'],
    ],
  },
  arena_lockdown: {
    dur: 3.2,
    draw: drawArenaLockdownFrame,
    captions: [
      [0.0, 'SIGNAL OVERRIDE · JUMBOTRON HIJACKED'],
      [0.85, 'GROUND STOP · DIRECTOR STANDBY'],
      [1.75, 'ALL ARENA EXITS SEALING'],
    ],
    cues: [
      [0.05, 'bump'],
      [0.80, 'select'],
      [2.15, 'bump'],
    ],
  },
  arena_fate: {
    dur: 3.4,
    draw: drawArenaFateFrame,
    captions: [
      [0.0, 'ON THE SCOREBOARD · A GOLDEN HOURGLASS TURNS'],
      [1.30, 'RIVAL FATE APPEARS AT HALF COURT'],
    ],
    cues: [
      [0.30, 'select'],
      [1.26, 'critHit'],
    ],
  },
};

const reducedMotion = () =>
  typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

export function createCutscene(root, audio) {
  if (root) root.hidden = true;
  let active = null; // { finish, skip, startedAt, mode }

  function stopCurrent() {
    if (!active) return;
    const prev = active;
    active = null;
    prev.finish();
  }

  function runCanvasSequence({
    dur, draw, captions = [], cues = [], mode = 'cinema',
    allowSkip = true, onMid = null, midAt = null, opts = {},
  }) {
    if (!root) return Promise.resolve();
    stopCurrent();
    const fast = reducedMotion();
    const total = fast ? Math.min(0.45, dur) : dur;

    return new Promise((resolve) => {
      clear(root);
      const canvas = el('canvas', {
        class: 'cutscene-canvas',
        width: CUT_W,
        height: CUT_H,
        'aria-hidden': 'true',
      });
      const ctx = canvas.getContext('2d');
      ctx.imageSmoothingEnabled = false;

      let capEl = null;
      if (mode === 'wipe') {
        root.className = 'cutscene is-wipe is-open';
        root.append(canvas);
      } else {
        capEl = el('div', { class: 'cutscene-caption px', role: 'status', 'aria-live': 'polite' });
        const skipEl = allowSkip
          ? el('span', { class: 'cutscene-skip px', 'aria-hidden': 'true', text: 'SPACE / TAP TO SKIP' })
          : null;
        const stage = el('div', { class: `cutscene-stage is-${mode}` }, canvas, capEl, skipEl);
        root.className = `cutscene is-${mode} is-open`;
        root.append(stage);
      }
      root.hidden = false;

      const startedAt = performance.now();
      const fired = new Set();
      let midDone = false;
      let timer = null;
      let done = false;

      const finish = () => {
        if (done) return;
        done = true;
        if (timer) { clearInterval(timer); timer = null; }
        if (onMid && !midDone) { midDone = true; try { onMid(); } catch { /* ignore */ } }
        root.classList.remove('is-open');
        root.hidden = true;
        clear(root);
        if (active && active.finish === finish) active = null;
        resolve();
      };

      const renderFrame = (elapsed) => {
        const t = fast ? Math.min(dur, (elapsed / Math.max(0.01, total)) * dur) : Math.min(dur, elapsed);
        draw(ctx, t, dur, opts);
        if (capEl && captions.length) {
          let text = '';
          for (const [at, line] of captions) if (t >= at) text = line;
          if (capEl.textContent !== text) capEl.textContent = text;
        }
        if (!fast && cues.length) {
          for (let i = 0; i < cues.length; i++) {
            if (!fired.has(i) && t >= cues[i][0]) {
              fired.add(i);
              audio?.play?.(cues[i][1]);
            }
          }
        }
        if (onMid && !midDone && midAt != null && elapsed >= midAt) {
          midDone = true;
          try { onMid(); } catch { /* ignore */ }
        }
      };

      renderFrame(0);
      timer = setInterval(() => {
        const elapsed = (performance.now() - startedAt) / 1000;
        if (elapsed >= total) {
          renderFrame(total);
          finish();
          return;
        }
        renderFrame(elapsed);
      }, FPS_MS);

      const skip = () => {
        if (!allowSkip) return;
        if (performance.now() - startedAt < SKIP_GUARD_MS) return;
        finish();
      };
      active = { finish, skip, startedAt, mode };
    });
  }

  if (root) {
    root.addEventListener('click', () => { active?.skip?.(); });
  }

  return {
    get open() { return !!active; },
    /** The doorway iris is running (the HUD stays put under it: the iris covers it). */
    get wiping() { return active?.mode === 'wipe'; },
    play(id, opts = {}) {
      const spec = SCENES[id];
      if (!spec) return Promise.resolve();
      return runCanvasSequence({ ...spec, mode: 'cinema', allowSkip: true, opts });
    },
    vs(opts = {}) {
      return runCanvasSequence({
        dur: 1.45,
        draw: drawVsBannerFrame,
        cues: [[0.02, 'select'], [0.24, 'critHit']],
        mode: 'vs',
        allowSkip: true,
        opts,
      });
    },
    /**
     * The doorway iris: closes in IRIS_CLOSE s (on `from()`, Youssef's spot on
     * screen as { x, y } fractions), holds black for IRIS_HOLD s while midFn()
     * swaps the map, then opens in the same IRIS_CLOSE s on `to()` (his new
     * spot) — matched in and out, and never a peek-hole while the map changes.
     * reduced motion: `fallback(midFn)` (a short fade) when given, else a cut.
     */
    wipe(midFn, { from = null, to = null, fallback = null } = {}) {
      if (!root || reducedMotion()) {
        if (fallback) return Promise.resolve(fallback(midFn));
        try { midFn?.(); } catch { /* ignore */ }
        return Promise.resolve();
      }
      let at = safePoint(from);
      let mid = false;
      return runCanvasSequence({
        dur: IRIS_CLOSE * 2 + IRIS_HOLD,
        draw: (ctx, t) => {
          let progress;
          if (t < IRIS_CLOSE) progress = t / IRIS_CLOSE;
          else if (t < IRIS_CLOSE + IRIS_HOLD || !mid) progress = 1; // never open before the swap
          else {
            if (mid && to) { at = safePoint(to); to = null; }
            progress = 1 - (t - IRIS_CLOSE - IRIS_HOLD) / IRIS_CLOSE;
          }
          drawIrisWipeFrame(ctx, Math.max(0, Math.min(1, progress)), at.x, at.y);
        },
        mode: 'wipe',
        allowSkip: false,
        onMid: () => { mid = true; midFn?.(); },
        midAt: IRIS_CLOSE,
      });
    },
    confirm() { active?.skip?.(); },
    back() { active?.skip?.(); },
    onKey(e) {
      if (!active) return false;
      if (['Space', 'Enter', 'NumpadEnter', 'KeyZ', 'KeyE', 'Escape'].includes(e.code)) {
        e.preventDefault();
        active.skip();
        return true;
      }
      return true; // swallow movement keys during a cutscene
    },
    cancel: stopCurrent,
  };
}
