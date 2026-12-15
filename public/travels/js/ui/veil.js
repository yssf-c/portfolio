// ═══════════════════════════════════════════════
// VEIL — the one flat black layer every in-world
// transition goes through (js/ui/transitions.js):
//
//   fade(ms) / unfade(ms)   the whole frame to flat black and back
//   shut(ms) / open(ms)     two bars close from top and bottom (a duel's
//                           shutter) / part again onto the world
//   sweep(mid, { ms })      a black panel crosses the frame; mid() runs
//                           while it covers everything (set-piece retries)
//
// No gradients, no glow: one #000 fill, two #000 bars, one #000 panel.
// Sits under the dialogue (a line can be read on black) and over the
// HUD and the letterbox. prefers-reduced-motion: the bars and the sweep
// become a plain short fade (nothing slides).
// ═══════════════════════════════════════════════

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * @param {HTMLElement|null} root  the #veil element (children are built here)
 * @param {{ reducedMotion?: () => boolean }} [o]
 */
export function createVeil(root, { reducedMotion = () => false } = {}) {
  let fill = null, top = null, bot = null, panel = null;
  if (root) {
    const mk = (cls) => { const d = document.createElement('div'); d.className = cls; return d; };
    fill = mk('veil-fill'); top = mk('veil-bar is-top'); bot = mk('veil-bar is-bot'); panel = mk('veil-sweep');
    root.append(fill, top, bot, panel);
    root.setAttribute('aria-hidden', 'true');
  }
  let black = 0;      // the fill is (going) opaque
  let shutOn = 0;     // the bars are (going) closed
  let busy = 0;       // an animation is running
  let token = 0;

  const setT = (node, ms, prop = 'opacity') => { if (node) node.style.transition = `${prop} ${Math.max(0, ms)}ms ${prop === 'opacity' ? 'linear' : 'steps(6, end)'}`; };
  const flush = (node) => { if (node) void node.offsetWidth; };
  const sync = () => { if (root) root.classList.toggle('is-on', !!(black || shutOn || busy)); };

  async function run(ms, fn) {
    const t = ++token;
    busy++; sync();
    try { fn(); await wait(ms); } finally { busy--; sync(); }
    return t === token;
  }

  const api = {
    /** Anything covering (or moving over) the frame right now. */
    get on() { return !!(black || shutOn || busy); },
    /** The frame is fully covered (black fill or closed bars). */
    get covered() { return !!(black || shutOn); },
    /** Flat black over ms (linear: a fade is a fade). */
    fade(ms = 420) {
      black = 1;
      return run(ms, () => { setT(fill, ms); flush(fill); fill?.classList.add('is-on'); });
    },
    /** Back from black (and the bars, if they were shut). */
    unfade(ms = 520) {
      black = 0; shutOn = 0;
      return run(ms, () => {
        setT(fill, ms); fill?.classList.remove('is-on');
        top?.classList.remove('is-on'); bot?.classList.remove('is-on');
      });
    },
    /** A duel's shutter: the bars close (stepped, like the battle intro). */
    shut(ms = 240) {
      shutOn = 1;
      if (reducedMotion()) return run(ms, () => { setT(fill, ms); fill?.classList.add('is-on'); });
      return run(ms, () => {
        setT(top, ms, 'transform'); setT(bot, ms, 'transform');
        flush(top);
        top?.classList.add('is-on'); bot?.classList.add('is-on');
      });
    },
    /** The shutter parts onto the world (the fill lifts with it). */
    open(ms = 360) {
      shutOn = 0; black = 0;
      if (reducedMotion()) return run(ms, () => { setT(fill, ms); fill?.classList.remove('is-on'); });
      return run(ms, () => {
        setT(top, ms, 'transform'); setT(bot, ms, 'transform'); setT(fill, Math.min(ms, 200));
        fill?.classList.remove('is-on');
        top?.classList.remove('is-on'); bot?.classList.remove('is-on');
      });
    },
    /** A quick black sweep across the frame; mid() runs while it covers all of it. */
    async sweep(mid, { ms = 190 } = {}) {
      if (reducedMotion() || !panel) {
        await api.fade(Math.min(ms, 140));
        try { await mid?.(); } finally { await api.unfade(Math.min(ms, 160)); }
        return;
      }
      busy++; sync();
      try {
        panel.style.transition = 'none';
        panel.className = 'veil-sweep is-left';
        flush(panel);
        panel.style.transition = `transform ${ms}ms steps(8, end)`;
        panel.className = 'veil-sweep is-cover';
        await wait(ms);
        try { await mid?.(); } catch { /* the sweep always clears */ }
        await wait(40);
        panel.className = 'veil-sweep is-right';
        await wait(ms);
      } finally {
        panel.style.transition = 'none';
        panel.className = 'veil-sweep';
        busy--; sync();
      }
    },
    /** Drop everything at once (a reset). */
    clear() {
      black = 0; shutOn = 0; token++;
      for (const n of [fill, top, bot]) { if (n) { n.style.transition = 'none'; n.classList.remove('is-on'); } }
      if (panel) { panel.style.transition = 'none'; panel.className = 'veil-sweep'; }
      sync();
    },
  };
  return api;
}
