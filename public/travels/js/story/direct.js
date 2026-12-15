// ═══════════════════════════════════════════════
// DIRECTION — small staging helpers for the late chapters (Chapter 6, 7,
// the Epilogue, the postgame's first beat). Story code stays a list of
// beats; these keep the camera, the bars and the pauses consistent:
//
//   hold(ui, ms)            a beat of nothing (shortened under reduced motion)
//   look(ui, x, y, ms)      glide the camera to tile (x, y) (ui.pan; the old
//                           ui.camera dolly where pan is missing)
//   back(ui, ms)            glide back to Youssef
//   framed(ui, fn)          the bars in, fn(), the camera home, the bars out —
//                           always, even if fn throws
//   toward(ui, c, x, y)     Youssef turns to face tile (x, y)
//   dirTo(from, to)         the facing from one tile to another
//   night(ui, fn, o)        the frame to black, fn() under it, a hold, back —
//                           a passage of time (never a cut the player sees)
//
// Every wait here is a promise from the runtime (main.js GATED), so a
// chapter card in progress holds the scene, and the Node mock runs it
// instantly. Nothing here allocates per frame.
// ═══════════════════════════════════════════════

/** prefers-reduced-motion (false in Node). */
export function reduced() {
  try { return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; }
}

/** A beat: the scene holds still for `ms` (a short tick under reduced motion). */
export function hold(ui, ms) {
  return ui.wait?.(reduced() ? Math.min(ms, 160) : ms);
}

/** The camera glides to tile (x, y). Resolves when it arrives. */
export function look(ui, x, y, ms = 900) {
  if (ui.pan) return ui.pan(x, y, { ms });
  return ui.camera?.(x, y, { slow: true, ms });
}

/** The camera glides back to Youssef. */
export function back(ui, ms = 700) {
  if (ui.panBack) return ui.panBack({ ms });
  return ui.camera?.(null);
}

/** The bars in for a directed beat; the camera always comes home and the bars always leave. */
export async function framed(ui, fn, { home = 650 } = {}) {
  ui.letterbox?.(true);
  try { return await fn(); } finally {
    try { await back(ui, home); } finally { ui.letterbox?.(false); }
  }
}

/** The facing from tile a to tile b (the larger axis wins; ties go vertical). */
export function dirTo(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? 'right' : 'left';
  return dy > 0 ? 'down' : 'up';
}

/** Youssef turns to face tile (x, y). */
export function toward(ui, c, x, y) {
  const p = c.state?.data?.pos;
  if (!p || (p.x === x && p.y === y)) return;
  ui.face?.('player', dirTo(p, { x, y }));
}

/**
 * Time passes: the frame goes to black over `out`, fn() runs while it is
 * dark (moves, flags, the season), a hold, then the frame comes back over
 * `in`. The black always lifts, even if fn throws.
 */
export async function night(ui, fn, { out = 900, dark = 600, in: inn = 1400 } = {}) {
  await ui.fade?.(reduced() ? 160 : out);
  try { await fn?.(); } finally {
    await hold(ui, dark);
    await ui.unfade?.(reduced() ? 200 : inn);
  }
}
