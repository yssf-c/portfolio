// ═══════════════════════════════════════════════
// TRANSITIONS — how the game gets from one moment to the
// next without a hard cut. main.js builds one of these and
// the story runtime (ctx.ui, js/story/kit.js) exposes it:
//
//   pan(x, y, { ms, ease })   the camera glides to tile (x, y) → Promise (arrived)
//   panBack({ ms, ease })     the camera glides back to Youssef → Promise
//   camera(x, y, opts)        the old call: pan with ms from opts.slow; null = panBack
//   shake(strength, ms)       a short stepped shake of the frame
//   fade(ms) / unfade(ms)     flat black and back (js/ui/veil.js)
//   dip(mid, { out, hold, in })  fade → mid() → unfade, the player held still
//   place(x, y, dir)          a dip around a teleport on the current map
//   hold(x, y)                put the camera on (x, y) at once (an establishing shot's first frame)
//   glideHome({ hold, ms })   from there, a beat, then the glide down to Youssef (skippable)
//   skip()                    a pan or glide in progress lands now (any input during an arrival)
//   settle()                  a pan in progress lands now (called under a cover)
//
// The camera contract with the engine: engine.panTo(tileX, tileY, { ms, ease })
// → Promise and engine.panTo(null, { ms }) back to the player, engine.shake(s, ms).
// Until the engine has them this file tweens engine.setFocus itself, one step
// per rendered frame through tick() (main.js onFrame — no loop of its own, no
// allocation per frame: one focus object is moved in place).
// prefers-reduced-motion: pans become cuts, shakes are skipped.
// ═══════════════════════════════════════════════

export const EASE = {
  linear: (k) => k,
  in: (k) => k * k * k,
  out: (k) => 1 - (1 - k) * (1 - k) * (1 - k),
  inOut: (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2),
};

const defaultWait = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * @param {object} o
 * @param {object} o.engine     createEngine() (setFocus, teleport, withPause, player; panTo / shake when present)
 * @param {object} o.renderer   createRenderer() (cam, follow)
 * @param {object} [o.veil]     createVeil()
 * @param {number} [o.tile=16]
 * @param {(ms:number)=>Promise} [o.wait]
 * @param {()=>number} [o.now]
 * @param {(strength:number, ms:number)=>void} [o.shakeFallback]  shakes the canvas when the engine can't
 * @param {()=>boolean} [o.reducedMotion]
 * @param {(x:number, y:number)=>void} [o.afterPlace]  refresh actors / area after a place()
 */
export function createTransitions({
  engine, renderer, veil = null, tile = 16, wait = defaultWait,
  now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now()),
  shakeFallback = null, reducedMotion = () => false, afterPlace = null,
}) {
  const half = tile / 2;
  const focus = { px: 0, py: 0, slow: false }; // the one object the engine follows while we steer
  const tw = { on: false, back: false, fx: 0, fy: 0, tx: 0, ty: 0, t0: 0, ms: 1, ease: EASE.inOut, resolve: null, guard: 0 };
  let skipHold = null;

  const engineCam = () => typeof engine?.panTo === 'function';
  const camCentre = () => {
    const c = renderer?.cam;
    if (!c || !Number.isFinite(c.x)) return { px: engine.player.px, py: engine.player.py };
    return { px: c.x + c.vw / 2 - half, py: c.y + c.vh / 2 - half };
  };

  function end(arrived = true) {
    if (!tw.on) return;
    tw.on = false;
    clearTimeout(tw.guard);
    if (arrived) {
      const tx = tw.back ? engine.player.px : tw.tx;
      const ty = tw.back ? engine.player.py : tw.ty;
      focus.px = tx; focus.py = ty;
      renderer?.follow?.(tx, ty, 0, true);
    }
    if (tw.back) engine.setFocus(null);
    const r = tw.resolve; tw.resolve = null;
    r?.(arrived);
  }

  function tween(tx, ty, ms, ease, back) {
    if (tw.on) end(false); // a newer pan takes over from wherever the camera is
    const c = camCentre();
    if (reducedMotion() || !(ms > 0)) {
      // a cut: the camera is simply there
      if (back) { engine.setFocus(null); renderer?.follow?.(engine.player.px, engine.player.py, 0, true); return Promise.resolve(true); }
      focus.px = tx; focus.py = ty;
      engine.setFocus(focus);
      renderer?.follow?.(tx, ty, 0, true);
      return Promise.resolve(true);
    }
    tw.on = true; tw.back = back;
    tw.fx = c.px; tw.fy = c.py; tw.tx = tx; tw.ty = ty;
    tw.t0 = now(); tw.ms = ms; tw.ease = EASE[ease] || (typeof ease === 'function' ? ease : EASE.inOut);
    focus.px = c.px; focus.py = c.py;
    engine.setFocus(focus);
    // frames stop in a hidden tab: the promise still settles
    tw.guard = setTimeout(() => end(true), ms + 400);
    return new Promise((r) => { tw.resolve = r; });
  }

  const api = {
    EASE,
    /** One camera step; main.js calls it after every rendered frame. */
    tick() {
      if (!tw.on) return;
      const k = Math.min(1, (now() - tw.t0) / tw.ms);
      const e = tw.ease(k);
      const tx = tw.back ? engine.player.px : tw.tx;
      const ty = tw.back ? engine.player.py : tw.ty;
      focus.px = tw.fx + (tx - tw.fx) * e;
      focus.py = tw.fy + (ty - tw.fy) * e;
      renderer?.follow?.(focus.px, focus.py, 0, true);
      if (k >= 1) end(true);
    },
    /** A camera move is in progress (ours or the engine's). */
    get panning() { return tw.on || (engineCam() && !!engine.panning); },

    pan(x, y, { ms = 900, ease = 'inOut' } = {}) {
      if (x == null) return api.panBack({ ms, ease });
      if (engineCam()) return Promise.resolve(engine.panTo(x, y, { ms: reducedMotion() ? 0 : ms, ease }));
      return tween(x * tile, y * tile, ms, ease, false);
    },
    panBack({ ms = 700, ease = 'inOut' } = {}) {
      if (engineCam()) return Promise.resolve(engine.panTo(null, { ms: reducedMotion() ? 0 : ms, ease }));
      return tween(0, 0, ms, ease, true);
    },
    /** The old ui.camera(x, y, { slow }): a quick move, or the slow dolly; null = back to Youssef. */
    camera(x, y, opts = {}) {
      const ms = Number.isFinite(opts?.ms) ? opts.ms : opts?.slow ? 1400 : 450;
      return x == null ? api.panBack({ ms }) : api.pan(x, y, { ms, ease: opts?.ease || 'inOut' });
    },
    /** Put the camera on (x, y) this frame (no glide): an establishing shot's first frame. */
    hold(x, y) {
      if (tw.on) end(false);
      focus.px = x * tile; focus.py = y * tile;
      engine.setFocus(focus);
      renderer?.follow?.(focus.px, focus.py, 0, true);
    },
    /** A beat on the held shot, then the glide down to Youssef. Any input: skip(). */
    async glideHome({ hold = 120, ms = 1000 } = {}) {
      let skipped = false;
      await new Promise((r) => {
        const t = setTimeout(r, reducedMotion() ? 0 : hold);
        skipHold = () => { skipped = true; clearTimeout(t); r(); };
      });
      skipHold = null;
      if (skipped) { await api.panBack({ ms: 0 }); return false; }
      await api.panBack({ ms });
      return true;
    },
    /** Land a camera move in progress at its destination now (under a cover: the frame comes back settled). */
    settle() {
      if (tw.on) end(true);
      else if (engineCam()) engine.settlePan?.();
    },
    /** Land the move in progress now. */
    skip() {
      if (skipHold) { const s = skipHold; skipHold = null; s(); }
      if (tw.on) end(true);
      else if (engineCam()) engine.settlePan?.();
    },

    shake(strength = 2, ms = 280) {
      if (reducedMotion()) return;
      if (typeof engine?.shake === 'function') { engine.shake(strength, ms); return; }
      shakeFallback?.(strength, ms);
    },

    fade(ms = 420) { return veil ? veil.fade(ms) : wait(0); },
    unfade(ms = 520) { return veil ? veil.unfade(ms) : wait(0); },
    /** fade → mid() → unfade; Youssef can't walk off while the frame is dark. */
    dip(mid, { out = 200, hold = 70, in: inn = 320 } = {}) {
      const go = async () => {
        await api.fade(out);
        try { await mid?.(); } finally {
          await wait(hold);
          await api.unfade(inn);
        }
      };
      return typeof engine?.withPause === 'function' ? engine.withPause(go) : go();
    },
    /** A teleport on the current map, through black (the town line, a step apart on the snow). */
    place(x, y, dir) {
      return api.dip(() => {
        engine.teleport(x, y, dir || engine.player.dir);
        if (engine.player) engine.player.frame = 0;
        afterPlace?.(x, y);
      }, { out: 180, hold: 60, in: 260 });
    },
  };
  return api;
}
