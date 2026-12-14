// ═══════════════════════════════════════════════
// MINIGAME FRAME — the shared activity sheet every
// minigame runs inside, with the hard-rule hint /
// skip behaviour (hint after 2 failures, skip after
// 3 — build spec "No soft-locks"). Owner I (I-a).
//
// HOW TO ADD A MINIGAME (js/minigames/<id>.js):
//   export const meta = { id: 'hoop', title: 'THE DRIVEWAY HOOP' };
//   export const TEXT = { title, instructions, hint, skip, … }   // or import from data/story/*.js
//   …pure, Node-testable logic functions…
//   export async function run(ctx) { … return { won, score }; }
//
// meta flags: dpad (true → the frame draws a d-pad), dpadDirs (e.g.
// ['left', 'right']), dpadA (true → the pad also gets an A key, for boards
// whose taps don't press A), hold (the touch A stays down until the finger
// lifts: tea pour, drops).
//
// run(ctx) gets:
//   ctx.body          the play area (build DOM with el()); it fills the
//                     space the sheet leaves, so a board can grow into it
//   ctx.text          the minigame's text block (opts.text || mod.TEXT)
//   ctx.opts          the options passed to frame.run(mod, opts)
//   ctx.attempts      createAttempts() tracker — call attempts.fail() on
//                     every failed try, attempts.succeed() on a win; the
//                     frame shows HINT / SKIP from it automatically
//   ctx.setStatus(s, tone?)
//                     the one live feedback line (also announced). tone
//                     'good' adds a check and success colour, 'bad' a
//                     warning mark and error colour. Don't repeat a coach
//                     line that is already on the board: status carries the
//                     count, the clock or the result.
//   ctx.onPress(fn) / ctx.onRelease(fn)
//                     unified "A" input: Space / Enter / Z, a pointer on the
//                     play area, and the touch A button (frame.confirm(); a
//                     module with meta.hold = true gets frame.hold(): A stays
//                     down until the finger lifts).
//                     Each returns an unsubscribe function.
//   ctx.onDir(fn) / ctx.onDirRelease(fn)
//                     directional input: fn(dir), dir in 'up' | 'down' |
//                     'left' | 'right', from the arrow keys / WASD and from
//                     the on-screen d-pad the frame draws beside the play area
//                     when the module sets meta.dpad = true (meta.dpadDirs
//                     limits it, e.g. ['left', 'right']). No key repeat: one
//                     call per press. Each returns an unsubscribe function.
//   ctx.onHint(fn)    called when the player asks for the hint (the frame
//                     already shows text.hint; use it to highlight things)
//   ctx.onTick(fn)    fn(now) every animation frame, driven by the game's
//                     single engine loop (main.js calls frame.tick(now) from
//                     onFrame) — never start a requestAnimationFrame loop.
//                     `now` is the activity clock: it stops while the sheet
//                     is paused (lost focus, hidden tab, rotation), so a
//                     beat, a clock or a gust never runs on unseen.
//   ctx.paused        true while the activity clock is stopped
//   ctx.surface(o)    a board canvas at CSS size × DPR (createSurface below),
//                     released when the game ends
//   ctx.signal        AbortSignal, aborted on QUIT / SKIP / close — stop
//                     timers and resolve promptly
//   ctx.sleep(ms)     abortable timeout (rejects with the abort)
//   ctx.audio, ctx.reducedMotion
// The frame resolves frame.run() with { won, score, skipped }:
//   SKIP → { won: true, skipped: true, score: 0 } (counts as passed)
//   QUIT → { won: false, skipped: false, score: 0 }
//
// ── HD CONVENTIONS (art-direction-hd.md §7 "Minigame frame") ──
// Sheet. One flat --surface sheet over the uniform --scrim: radius 8 on
//   desktop (≤ 960×680, a 284 px rail at the left for the rule, the live
//   feedback line, the pad and Hint / Skip), the full safe viewport below
//   700 px (one column: heading with Quit, rule, board, feedback, pad,
//   actions), and in short landscape the board at the left with the rail at
//   the right. No borders over the scrim, no shadow, no gradient, no glow.
//   DOM regions (classes kept for the tests and the playthrough):
//   .mg-panel > .mg-head (.mg-title, .mg-tries, .mg-quit) · .mg-board
//   (.mg-body, the play area, + .mg-paused) · .mg-rail (.mg-instructions,
//   .mg-status, .mg-hint-text, .mg-dpad, .mg-actions: .mg-hint, .mg-skip).
//   On phones the rail's children join the one column in that order, under
//   the board except the rule, which sits above it. Nothing in the sheet
//   scrolls in normal play: the board takes the space that is left.
//   Inside .mg-body a game usually builds .mg-stack (a column) holding its
//   surf.stage (grows) plus DOM rows: .mg-say (a person's line, speech paper;
//   .mg-say-who name, .mg-say-line text, optional .mg-say-face portrait),
//   .mg-row (a row of .mg-key buttons).
// Boards. Build canvases with ctx.surface({ w, h }) — logical units (w × h),
//   backing = CSS size × devicePixelRatio, refitted by a ResizeObserver; the
//   canvas keeps class .mg-canvas (+ className). Draw in logical units after
//   surf.begin(); hit-test with surf.toLocal(clientX, clientY), the exact
//   inverse of the drawn transform. surf.px(n) converts n CSS px to logical
//   units (use it for type and strokes so a 12 px label stays 12 px).
//   Append surf.stage (the canvas sits inside it). Smoothing stays on; no
//   image-rendering: pixelated, no pixel masks, no pixel font.
// Type. Canvas text: canvasFont(weight, cssPx / surf.scale…) or simply
//   g.font = canvasFont(700, surf.px(14)). Faces: Nunito Sans / Noto Naskh
//   (FONT_STACK). Nothing under 12 CSS px. Keep words in DOM where possible.
// Colour. Interface marks on canvas (bands, notches, labels, selection,
//   cursor) read tokens through uiColors() — never private hex copies.
//   Illustration (rooms, pieces, boards) may model light and shade (§2):
//   shading describes a physical piece, cup or ball, never a control.
// Marks. Timing bands are solid (drawBand): ≥ 14 px thick, a shaped notch at
//   the target, the value as a solid marker; feedback in words (early / late /
//   steady) with a check or warning mark in the status line. Selection is
//   brass with ink, keyboard cursor teal with an ivory separator.
// Controls. Keys and actions are flat raised buttons (.mg-btn, radius 6,
//   ≥ 44 px), brass and ink when selected, press = --press pair, no
//   movement. Class .mg-key for a board's own flat key (shared styling).
// ═══════════════════════════════════════════════

import { el, clear, svgIcon, ICONS } from '../ui/dom.js';
import { MINIGAME_TEXT } from '../../data/story/systems.js';

export const HINT_AFTER = 2;
export const SKIP_AFTER = 3;

/** Pure attempt tracker: hint after `hintAfter` failures, skip after `skipAfter`. */
// minGapMs: a failure that lands within this long of the last counted one
// doesn't count again (mashing can't run up HINT and SKIP in a few seconds;
// the game still resets its own try). 0 = every failure counts.
export const FAIL_GAP_MS = 4000;
export function createAttempts({ hintAfter = HINT_AFTER, skipAfter = SKIP_AFTER, onChange = null, minGapMs = 0, now = () => Date.now() } = {}) {
  let fails = 0;
  let won = false;
  let lastFail = -Infinity;
  const api = {
    get fails() { return fails; },
    get won() { return won; },
    get canHint() { return fails >= hintAfter; },
    get canSkip() { return fails >= skipAfter; },
    fail() {
      const t = now();
      if (minGapMs > 0 && t - lastFail < minGapMs) return api;
      lastFail = t;
      fails++; onChange?.(api); return api;
    },
    succeed() { won = true; onChange?.(api); return api; },
    reset() { fails = 0; won = false; lastFail = -Infinity; onChange?.(api); return api; },
  };
  return api;
}

export const fmt = (s, vars = {}) => String(s ?? '').replace(/\{(\w+)\}/g, (_, k) => (k in vars ? String(vars[k]) : `{${k}}`));
/** One line of feedback: a string as is; a pool (array) taken in turn, n = lines shown before. */
export const pickLine = (v, n = 0) => (Array.isArray(v) ? v[((n % v.length) + v.length) % v.length] : v);

const CONFIRM_KEYS = ['Space', 'Enter', 'NumpadEnter', 'KeyZ', 'KeyE'];
const BACK_KEYS = ['Escape', 'KeyX'];
export const DIRS = ['up', 'down', 'left', 'right'];
export const DIR_KEYS = {
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
};
const DPAD_LABEL = { up: 'Up', down: 'Down', left: 'Left', right: 'Right' };
// chevrons on the 24 grid (same stroke as the shell's ICONS)
const DPAD_ICON = { up: 'M6.5 14.5 12 9l5.5 5.5', down: 'M6.5 9.5 12 15l5.5-5.5', left: 'M14.5 6.5 9 12l5.5 5.5', right: 'M9.5 6.5 15 12l-5.5 5.5' };
const WARN_ICON = ['M12 4.6 20.6 19.4H3.4Z', 'M12 10.2v4', 'M12 16.9v.2'];
const PAUSED_LABEL = 'Paused'; // TODO(J): move into MINIGAME_TEXT
const reducedMotion = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

// ── canvas kit (boards) ─────────────────────────────

/** The UI face for canvas labels (Nunito Sans; Arabic falls to Noto Naskh). */
export const FONT_STACK = '"Nunito Sans", "Noto Naskh Arabic", system-ui, sans-serif';
export const canvasFont = (weight, px) => `${weight} ${Math.max(0.1, +px || 12).toFixed(2)}px ${FONT_STACK}`;

const TOKEN_NAMES = ['surface', 'surface-raised', 'surface-sunk', 'on-surface', 'on-surface-2', 'seam', 'field-edge',
  'action', 'on-action', 'selected', 'on-selected', 'accent-text', 'error', 'success', 'press', 'on-press',
  'ink', 'paper', 'navy', 'brass', 'brass-mid', 'brass-deep', 'teal', 'mint', 'scarf',
  'meter-track', 'meter-sta', 'meter-hp', 'meter-xp', 'speech-bg', 'speech-fg', 'speech-seam'];
const TOKEN_FALLBACK = {
  surface: '#FFFDF2', surfaceRaised: '#F2EEDC', surfaceSunk: '#E9E4CF', onSurface: '#142C46', onSurface2: '#415D70', seam: '#ADC5C6',
  fieldEdge: '#415D70', action: '#096A68', onAction: '#FFFFFF', selected: '#FFCE58', onSelected: '#142C46', accentText: '#8A5616',
  error: '#A0333C', success: '#116956', press: '#142C46', onPress: '#FFFDF2', ink: '#142C46', paper: '#FFFDF2', navy: '#10263E',
  brass: '#FFCE58', brassMid: '#E8A93A', brassDeep: '#B76B2B', teal: '#096A68', mint: '#65E2CA', scarf: '#EF5244',
  meterTrack: '#E9E4CF', meterSta: '#096A68', meterHp: '#116956', meterXp: '#8A5616', speechBg: '#FFFDF2', speechFg: '#142C46', speechSeam: '#ADC5C6',
};
let tokenCache = null, tokenKey = '';
/**
 * Interface colours for canvas marks, read from tokens.css (themed ones follow
 * html[data-theme]). camelCase names: surface, onSurface, action, selected,
 * error, success, ink, paper, brass, teal, mint, scarf, meterTrack, …
 * Fixed tokens (ink, paper, brass, teal, mint, scarf, navy) are the same in
 * both themes — use those on an illustrated board that doesn't change.
 */
export function uiColors() {
  if (typeof document === 'undefined') return { ...TOKEN_FALLBACK };
  const root = document.documentElement;
  const key = `${root.dataset.theme || ''}|${root.className}`;
  if (tokenCache && key === tokenKey) return tokenCache;
  const cs = getComputedStyle(root);
  const out = { ...TOKEN_FALLBACK };
  for (const n of TOKEN_NAMES) {
    const v = cs.getPropertyValue(`--${n}`).trim();
    if (v) out[n.replace(/-(\w)/g, (_, c) => c.toUpperCase())] = v;
  }
  tokenCache = out; tokenKey = key;
  return out;
}

/** A rounded-rectangle path (logical units). */
export function roundRect(g, x, y, w, h, r = 0) {
  const k = Math.max(0, Math.min(r, w / 2, h / 2));
  g.beginPath();
  g.moveTo(x + k, y);
  g.arcTo(x + w, y, x + w, y + h, k);
  g.arcTo(x + w, y + h, x, y + h, k);
  g.arcTo(x, y + h, x, y, k);
  g.arcTo(x, y, x + w, y, k);
  g.closePath();
}

/**
 * A board canvas drawn at CSS size × DPR. Logical size w × h (h may flex
 * inside hRange to use a tall phone). Returns
 *   { el (the canvas), stage (append this), g, w, h, scale (CSS px per unit),
 *     dpr, begin(), toLocal(cx, cy) → {x, y}, px(css) → units, draw (set it:
 *     called after every refit), fit(), destroy() }.
 * Options: className, label (aria), maxScale (CSS px per unit cap), inset (CSS
 * px kept clear around the canvas, e.g. for a frame), align ('center' | 'top').
 */
export function createSurface({ w = 160, h = 120, hRange = null, className = '', label = '', maxScale = Infinity, inset = 0, align = 'center' } = {}) {
  const stage = el('div', { class: 'mg-stage' });
  const canvas = el('canvas', { class: `mg-canvas ${className}`.trim(), width: w, height: h, role: 'img', 'aria-label': label || null });
  stage.append(canvas);
  const g = canvas.getContext('2d');
  const s = {
    el: canvas, stage, g, w, h, scale: 1, dpr: 1, cssW: 0, cssH: 0, draw: null,
    begin() {
      g.setTransform(canvas.width / s.w, 0, 0, canvas.height / s.h, 0, 0);
      g.imageSmoothingEnabled = true;
      g.imageSmoothingQuality = 'high';
      return g;
    },
    toLocal(cx, cy) {
      const r = canvas.getBoundingClientRect();
      if (!r.width || !r.height) return { x: -1, y: -1 };
      return { x: ((cx - r.left) / r.width) * s.w, y: ((cy - r.top) / r.height) * s.h };
    },
    /** Logical units → client px (the inverse of toLocal). */
    toClient(x, y) {
      const r = canvas.getBoundingClientRect();
      return { x: r.left + (x / s.w) * r.width, y: r.top + (y / s.h) * r.height };
    },
    px: (css) => css / (s.scale || 1),
    /**
     * Type at device pixels (crisp at any scale): str at logical (x, y), size
     * in CSS px (12 minimum), o = { weight, align, baseline, color, maxWidth }.
     */
    text(str, x, y, o = {}) {
      const kx = canvas.width / s.w, ky = canvas.height / s.h;
      g.save();
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.font = canvasFont(o.weight || 700, Math.max(12, o.size || 14) * s.dpr);
      g.textAlign = o.align || 'left';
      g.textBaseline = o.baseline || 'alphabetic';
      g.fillStyle = o.color || '#142C46';
      if (o.stroke) { g.lineJoin = 'round'; g.lineWidth = o.strokeWidth ? o.strokeWidth * s.dpr : 3 * s.dpr; g.strokeStyle = o.stroke; g.strokeText(String(str), x * kx, y * ky); }
      g.fillText(String(str), x * kx, y * ky, o.maxWidth ? o.maxWidth * kx : undefined);
      g.restore();
    },
    /** Width of str in logical units at size (CSS px). */
    measure(str, o = {}) {
      g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
      g.font = canvasFont(o.weight || 700, Math.max(12, o.size || 14) * s.dpr);
      const wpx = g.measureText(String(str)).width;
      g.restore();
      return wpx / (canvas.width / s.w);
    },
    fit,
    destroy() { ro?.disconnect(); },
  };
  function fit() {
    const bw = stage.clientWidth - inset * 2, bh = stage.clientHeight - inset * 2;
    if (bw < 8 || bh < 8) return;
    let lh = h;
    if (hRange) lh = Math.max(hRange[0], Math.min(hRange[1], (w * bh) / bw));
    const scale = Math.min(bw / w, bh / lh, maxScale);
    const dpr = Math.min(3, (typeof window !== 'undefined' && window.devicePixelRatio) || 1);
    // whole device pixels for the box, so the backing maps 1:1 and nothing blurs
    const cw = Math.max(1, Math.floor(w * scale * dpr)) / dpr, ch = Math.max(1, Math.floor(lh * scale * dpr)) / dpr;
    const bwPx = Math.round(cw * dpr), bhPx = Math.round(ch * dpr);
    if (canvas.width !== bwPx) canvas.width = bwPx;
    if (canvas.height !== bhPx) canvas.height = bhPx;
    canvas.style.width = `${cw}px`;
    canvas.style.height = `${ch}px`;
    const left = Math.round(((stage.clientWidth - cw) / 2) * dpr) / dpr;
    const top = align === 'top' ? inset : Math.round(((stage.clientHeight - ch) / 2) * dpr) / dpr;
    canvas.style.left = `${left}px`;
    canvas.style.top = `${top}px`;
    s.h = lh; s.scale = cw / w; s.dpr = dpr; s.cssW = cw; s.cssH = ch;
    try { s.draw?.(); } catch (err) { console.error('[travels] board draw', err); }
  }
  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => fit()) : null;
  ro?.observe(stage);
  return s;
}

/**
 * A solid timing band (§7 Other boards): a track, the window [lo, hi] as a
 * solid fill, a shaped notch at `target`, and the value as a solid marker.
 * Logical units; o = { x, y, w, h, lo, hi, target, value, vertical, colors,
 * state: '' | 'good' | 'bad' (the marker's colour), track, bandColor, surf } —
 * h ≥ surf.px(14). The track defaults to fixed paper with an ink edge, so a
 * band reads the same over an illustrated board in both themes.
 */
export function drawBand(g, o) {
  const c = o.colors || uiColors();
  const { x, y, w, h } = o;
  const vert = !!o.vertical;
  const len = vert ? h : w;
  const at = (v) => (vert ? y + h - v * h : x + v * w);
  const r = Math.min(vert ? w : h, (o.surf ? o.surf.px(3) : 1));
  g.fillStyle = o.track || c.paper; roundRect(g, x, y, w, h, r); g.fill();
  if (o.lo != null && o.hi != null) {
    const a = at(Math.max(0, Math.min(1, o.lo))), b = at(Math.max(0, Math.min(1, o.hi)));
    g.fillStyle = o.bandColor || c.mint;
    if (vert) g.fillRect(x, Math.min(a, b), w, Math.abs(b - a)); else g.fillRect(Math.min(a, b), y, Math.abs(b - a), h);
  }
  g.lineWidth = o.surf ? o.surf.px(1) : 0.5;
  g.strokeStyle = c.ink; roundRect(g, x, y, w, h, r); g.stroke();
  const nk = o.surf ? o.surf.px(7) : 3;
  if (o.target != null) { // a stationary notch: two ink triangles pointing at the target
    const t = at(Math.max(0, Math.min(1, o.target)));
    g.fillStyle = c.ink;
    g.beginPath();
    if (vert) { g.moveTo(x - nk, t - nk * 0.7); g.lineTo(x, t); g.lineTo(x - nk, t + nk * 0.7); g.moveTo(x + w + nk, t - nk * 0.7); g.lineTo(x + w, t); g.lineTo(x + w + nk, t + nk * 0.7); }
    else { g.moveTo(t - nk * 0.7, y - nk); g.lineTo(t, y); g.lineTo(t + nk * 0.7, y - nk); g.moveTo(t - nk * 0.7, y + h + nk); g.lineTo(t, y + h); g.lineTo(t + nk * 0.7, y + h + nk); }
    g.fill();
  }
  if (o.value != null) {
    const v = at(Math.max(0, Math.min(1, o.value)));
    const mw = o.surf ? o.surf.px(5) : 2;
    g.fillStyle = o.state === 'bad' ? c.scarf : o.state === 'good' ? c.teal : c.ink;
    if (vert) { roundRect(g, x - mw * 0.6, v - mw / 2, w + mw * 1.2, mw, mw / 3); } else { roundRect(g, v - mw / 2, y - mw * 0.6, mw, h + mw * 1.2, mw / 3); }
    g.fill();
    g.strokeStyle = c.paper; g.lineWidth = o.surf ? o.surf.px(1.5) : 0.5; g.stroke();
  }
  return len;
}

/**
 * A person's line on the board (.mg-say): speech paper, the name as an 850
 * heading run-in, the words after it, and D's portrait (44 px, unframed) when
 * the look has one. Returns { el, line (the .mg-say-line span), set(text,
 * who?, look?), text(isText) }. `look` is a LOOKS key ('doctor',
 * 'duelist_ace', …); the portrait module loads lazily (browser only).
 */
export function createSay({ who = '', look = null, text = '', cls = '', live = true } = {}) {
  const face = el('canvas', { class: 'mg-say-face', width: 44, height: 44, hidden: true, 'aria-hidden': 'true' });
  const whoEl = el('span', { class: 'mg-say-who', text: who });
  const line = el('span', { class: 'mg-say-line', text });
  const root = el('p', { class: `mg-say ${cls}`.trim(), 'aria-live': live ? 'polite' : null }, face, el('span', { class: 'mg-say-text' }, whoEl, line));
  let want = null;
  function setFace(key, expr = 'neutral') {
    want = key ? `${key}|${expr}` : null;
    if (!key) { face.hidden = true; return; }
    const mine = want;
    import('../game/art/portraits.js').then((P) => {
      if (want !== mine) return;
      const dpr = Math.min(3, window.devicePixelRatio || 1);
      const src = P.portraitCanvas(key, 44, dpr, expr);
      if (!src) { face.hidden = true; return; }
      face.width = Math.round(44 * dpr); face.height = Math.round(44 * dpr);
      const g = face.getContext('2d');
      g.clearRect(0, 0, face.width, face.height);
      g.drawImage(src, 0, 0, face.width, face.height);
      face.hidden = false;
    }, () => { face.hidden = true; });
  }
  if (look) setFace(look);
  return {
    el: root, line, who: whoEl,
    set(t, w, l) {
      line.textContent = String(t ?? '');
      if (w !== undefined) { whoEl.textContent = w || ''; whoEl.hidden = !w; }
      if (l !== undefined) setFace(l);
    },
    face: setFace,
    text(isText) { root.classList.toggle('is-text', !!isText); },
  };
}

// ── the frame ───────────────────────────────────────

export function createMinigameFrame(root, audio = { play() {} }) {
  root.hidden = true;
  let session = null; // { resolve, ctrl, pressFns, releaseFns, hintFns, attempts, ui, pressed, lastFocus }

  function settle(result) {
    const s = session;
    if (!s) return;
    session = null;
    s.ctrl.abort();
    for (const surf of s.surfaces) surf.destroy();
    clearTimeout(s.resumeTimer);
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

  function dir(d) {
    const s = session;
    if (!s || !DIRS.includes(d)) return;
    s.dirsHeld.add(d);
    for (const f of [...s.dirFns]) f(d);
  }
  function dirRelease(d) {
    const s = session;
    if (!s || !s.dirsHeld.has(d)) return;
    s.dirsHeld.delete(d);
    for (const f of [...s.dirReleaseFns]) f(d);
  }
  function releaseAllDirs() {
    const s = session;
    if (!s) return;
    for (const d of [...s.dirsHeld]) dirRelease(d);
  }

  // ── the activity clock: stops while the sheet can't be seen or played ──
  const clockNow = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
  function pause(why) {
    const s = session;
    if (!s) return;
    s.pauseWhy.add(why);
    if (s.pausedAt != null) return;
    s.pausedAt = clockNow();
    release(); releaseAllDirs();
    s.ui.panel.classList.add('is-paused');
  }
  function resume(why) {
    const s = session;
    if (!s) return;
    s.pauseWhy.delete(why);
    if (s.pauseWhy.size || s.pausedAt == null) return;
    s.pausedTotal += clockNow() - s.pausedAt;
    s.pausedAt = null;
    s.lastNow = null;
    s.ui.panel.classList.remove('is-paused');
  }

  /** On-screen d-pad (big pointer targets; mouse works too). Lives outside .mg-body so it never fires A. */
  function buildDpad(dirs, withA) {
    const lr = dirs.length === 2 && !dirs.includes('up');
    const pad = el('div', { class: `mg-dpad${lr ? ' is-lr' : ''}${withA ? ' has-a' : ''}`, role: 'group', 'aria-label': 'Direction pad' });
    const hold = (btn, onDown, onUp) => {
      const down = (e) => {
        if (e.button > 0) return;
        e.preventDefault();
        e.stopPropagation();
        btn.setPointerCapture?.(e.pointerId);
        btn.classList.add('is-down');
        onDown();
      };
      const up = () => { if (!btn.classList.contains('is-down')) return; btn.classList.remove('is-down'); onUp(); };
      btn.addEventListener('pointerdown', down);
      btn.addEventListener('pointerup', up);
      btn.addEventListener('pointercancel', up);
      btn.addEventListener('lostpointercapture', up);
      btn.addEventListener('contextmenu', (e) => e.preventDefault());
    };
    for (const d of DIRS) {
      if (!dirs.includes(d)) continue;
      const btn = el('button', { type: 'button', class: `mg-pad mg-pad-${d}`, tabindex: '-1', 'aria-label': DPAD_LABEL[d], dataset: { dir: d } },
        svgIcon(DPAD_ICON[d], { size: 24, cls: 'mg-pad-icon' }));
      hold(btn, () => dir(d), () => dirRelease(d));
      pad.append(btn);
    }
    if (withA) {
      const a = el('button', { type: 'button', class: 'mg-pad mg-pad-a', tabindex: '-1', 'aria-label': 'A' }, el('span', { class: 'mg-pad-a-face', 'aria-hidden': 'true', text: 'A' }));
      hold(a, () => press(), () => release());
      pad.append(a);
    }
    return pad;
  }

  function paintButtons() {
    const s = session;
    if (!s) return;
    const a = s.attempts;
    s.ui.hint.hidden = !a.canHint;
    s.ui.skip.hidden = !a.canSkip;
    s.ui.actions.hidden = !a.canHint && !a.canSkip;
    s.ui.tries.textContent = a.fails ? fmt(MINIGAME_TEXT.tries, { n: a.fails }) : '';
  }

  function showHint() {
    const s = session;
    if (!s || !s.attempts.canHint) return;
    audio.play?.('select');
    s.ui.hintText.textContent = s.text.hint || '';
    s.ui.hintText.hidden = !s.text.hint;
    s.ui.hint.setAttribute('aria-pressed', 'true');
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
      const s = {
        resolve, ctrl, pressFns: new Set(), releaseFns: new Set(), hintFns: new Set(), tickFns: new Set(), dirFns: new Set(), dirReleaseFns: new Set(),
        dirsHeld: new Set(), pressed: false, text, lastFocus, holdA: !!mod.meta?.hold, surfaces: [],
        pausedAt: null, pausedTotal: 0, pauseWhy: new Set(), resumeTimer: 0,
      };
      session = s;
      s.attempts = createAttempts({ hintAfter: opts.hintAfter, skipAfter: opts.skipAfter, onChange: paintButtons, minGapMs: opts.failGapMs ?? FAIL_GAP_MS });

      clear(root);
      const statusMark = el('span', { class: 'mg-status-mark', 'aria-hidden': 'true' });
      const statusText = el('span', { class: 'mg-status-text' });
      const status = el('p', { class: 'mg-status', 'aria-live': 'polite' }, statusMark, statusText);
      const hintText = el('p', { class: 'mg-hint-text', hidden: true });
      const body = el('div', {
        class: 'mg-body',
        onpointerdown: (e) => { if (e.button > 0) return; e.preventDefault(); press(); },
        onpointerup: () => release(),
        onpointercancel: () => release(),
        onpointerleave: () => release(),
        oncontextmenu: (e) => e.preventDefault(),
      });
      const pausedChip = el('span', { class: 'mg-paused', 'aria-hidden': 'true', text: PAUSED_LABEL });
      const hint = el('button', { type: 'button', class: 'mg-btn mg-hint', hidden: true, 'aria-pressed': 'false', text: MINIGAME_TEXT.hint, onclick: (e) => { e.stopPropagation(); showHint(); } });
      const skip = el('button', {
        type: 'button', class: 'mg-btn mg-skip', hidden: true,
        title: text.skip || MINIGAME_TEXT.skip, 'aria-label': text.skip || MINIGAME_TEXT.skip,
        onclick: (e) => { e.stopPropagation(); doSkip(); },
      }, el('span', { class: 'mg-skip-word', text: MINIGAME_TEXT.skip }), text.skip ? el('span', { class: 'mg-skip-line', text: text.skip }) : null);
      const quit = el('button', { type: 'button', class: 'mg-btn mg-quit', text: MINIGAME_TEXT.quit, onclick: (e) => { e.stopPropagation(); audio.play?.('back'); settle({ won: false }); } });
      const tries = el('span', { class: 'mg-tries', 'aria-hidden': 'true' });
      const wantPad = opts.dpad ?? mod.meta?.dpad;
      const padDirs = Array.isArray(mod.meta?.dpadDirs) ? mod.meta.dpadDirs.filter((d) => DIRS.includes(d)) : DIRS;
      const dpad = wantPad ? buildDpad(padDirs.length ? padDirs : DIRS, !!mod.meta?.dpadA) : null;
      const titleId = `mg-title-${mod.meta?.id || 'game'}`;
      const actions = el('div', { class: 'mg-actions', hidden: true }, hint, skip);
      const panel = el('div', {
        class: `mg-panel${dpad ? ' has-dpad' : ''}`, role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': titleId, tabindex: '-1',
        dataset: { game: mod.meta?.id || 'game' },
      },
      el('div', { class: 'mg-head' },
        el('h2', { class: 'mg-title', id: titleId, text: text.title || mod.meta?.title || 'MINIGAME' }),
        tries,
        quit),
      el('div', { class: 'mg-board' }, body, pausedChip),
      // the rail: a column beside the board on desktop and in short landscape;
      // on phones its children join the sheet's one column (display: contents)
      el('div', { class: 'mg-rail' },
        text.instructions ? el('p', { class: 'mg-instructions', text: text.instructions }) : null,
        status,
        hintText,
        dpad,
        actions));
      root.append(panel);
      s.ui = { panel, body, status, statusText, statusMark, hint, skip, quit, tries, hintText, actions };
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

      function setStatus(str, tone = '') {
        if (session !== s) return;
        const t = str === text.instructions ? '' : String(str ?? '');
        statusText.textContent = t;
        const k = t && (tone === 'good' || tone === 'bad') ? tone : '';
        status.classList.toggle('is-good', k === 'good');
        status.classList.toggle('is-bad', k === 'bad');
        statusMark.replaceChildren(...(k ? [svgIcon(k === 'good' ? ICONS.check : WARN_ICON, { size: 20, cls: 'mg-status-icon' })] : []));
      }
      const sub = (set) => (fnc) => { set.add(fnc); return () => set.delete(fnc); };
      const sleep = (ms) => new Promise((res, rej) => {
        if (ctrl.signal.aborted) { rej(ctrl.signal.reason); return; }
        const id = setTimeout(res, ms);
        ctrl.signal.addEventListener('abort', () => { clearTimeout(id); rej(ctrl.signal.reason); }, { once: true });
      });
      const surface = (o) => { const sf = createSurface(o); s.surfaces.push(sf); return sf; };
      const ctx = {
        body, text, opts, attempts: s.attempts, setStatus,
        onPress: sub(s.pressFns), onRelease: sub(s.releaseFns), onHint: sub(s.hintFns), onTick: sub(s.tickFns),
        onDir: sub(s.dirFns), onDirRelease: sub(s.dirReleaseFns),
        surface,
        get paused() { return s.pausedAt != null; },
        signal: ctrl.signal, sleep, audio, reducedMotion: reducedMotion(),
      };
      paintButtons();
      if (typeof document !== 'undefined' && document.hidden) pause('hidden');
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
    window.addEventListener('keyup', (e) => { if (session && DIR_KEYS[e.code]) dirRelease(DIR_KEYS[e.code]); });
    window.addEventListener('blur', () => { if (session) { release(); releaseAllDirs(); pause('blur'); } });
    window.addEventListener('focus', () => resume('blur'));
    document.addEventListener?.('visibilitychange', () => { if (document.hidden) pause('hidden'); else resume('hidden'); });
    // rotation: hold the clock until the sheet has re-laid itself out
    const onTurn = () => {
      const s = session;
      if (!s) return;
      pause('turn');
      clearTimeout(s.resumeTimer);
      s.resumeTimer = setTimeout(() => resume('turn'), 700);
    };
    window.matchMedia?.('(orientation: portrait)')?.addEventListener?.('change', onTurn);
  }

  return {
    get open() { return !!session; },
    run,
    /** Called once per engine frame (main.js onFrame) — drives ctx.onTick with the activity clock. */
    tick(now) {
      const s = session;
      if (!s || !s.tickFns.size || s.pausedAt != null) return;
      const t = now - s.pausedTotal;
      for (const f of s.tickFns) {
        try { f(t); } catch (err) { console.error('[travels] minigame tick', err); }
      }
    },
    close() { settle({ won: false }); },
    /** Touch A button: a tap = press + release on the next frame. */
    confirm() {
      if (!session) return;
      press();
      setTimeout(release, 0);
    },
    /**
     * Touch A button pressed down. A game with meta.hold (the tea pour) keeps
     * A down until the finger lifts (the window pointerup releases it); any
     * other game gets the usual tap.
     */
    hold() {
      if (!session) return;
      if (!session.holdA) { this.confirm(); return; }
      press();
    },
    /** Directional tap (tests / automation / external pads): press + release on the next frame. */
    dir(d) {
      if (!session || !DIRS.includes(d)) return;
      dir(d);
      setTimeout(() => dirRelease(d), 0);
    },
    back() { if (session) { audio.play?.('back'); settle({ won: false }); } },
    onKey(e) {
      if (!session) return false;
      const c = e.code;
      if (c === 'Tab') {
        // keep focus inside the panel's buttons
        const btns = [...session.ui.panel.querySelectorAll('button:not([hidden]):not(:disabled)')].filter((b) => b.offsetParent !== null && b.tabIndex >= 0);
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
      const d = DIR_KEYS[c];
      if (d) { e.preventDefault(); if (!e.repeat) dir(d); return true; }
      if (CONFIRM_KEYS.includes(c) && !onBtn) { e.preventDefault(); if (!e.repeat) press(); return true; }
      if (BACK_KEYS.includes(c)) { e.preventDefault(); if (!e.repeat) this.back(); return true; }
      if (c === 'KeyH') { e.preventDefault(); showHint(); return true; }
      return true; // swallow the rest while a minigame is up
    },
  };
}
