// ═══════════════════════════════════════════════
// TOAST — small non-blocking notifications
// (encounters, saves, discoveries).
//
// A toast never plays under a scene: while main.js holds the queue
// (setToastHeld: a dialogue, a letterbox, a cinema hold, a fade, a
// flight…) new toasts wait, and one already on screen steps out and
// goes back to the front of the line with the time it had left. When
// the scene ends the line resumes after a short beat. A toast that
// waited longer than STALE_MS is dropped (its news is in the menus).
// ═══════════════════════════════════════════════

import { el, clear } from './dom.js';

const STALE_MS = 20000;
const RESUME_MS = 380;   // a breath between the scene ending and the first held toast
const MIN_LEFT = 1400;   // a toast cut short comes back for at least this long
const MAX_QUEUE = 4;

let root = null;
const queue = [];
let showing = null;      // { item, shownAt, timer }
let quiet = false;
let held = false;
let resumeTimer = 0;
let gapTimer = 0;
const clock = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

/** Story quiet (Chapter 5's last act): no toasts at all until it lifts. */
export function setToastQuiet(on) {
  quiet = !!on;
  if (quiet) {
    queue.length = 0;
    if (showing) { clearTimeout(showing.timer); showing = null; }
    root?.classList.remove('is-on');
  }
}

/**
 * Hold the line while a scene is on screen (true), let it go (false).
 * Cheap to call every frame: only a change does anything.
 */
export function setToastHeld(on) {
  on = !!on;
  if (on === held) return;
  held = on;
  clearTimeout(resumeTimer);
  if (held) {
    if (showing) {
      // step out now; come back first with what was left
      const s = showing;
      showing = null;
      clearTimeout(s.timer);
      root?.classList.remove('is-on');
      const left = Math.max(MIN_LEFT, s.item.ms - (clock() - s.shownAt));
      queue.unshift({ ...s.item, ms: left });
      trim();
    }
    return;
  }
  resumeTimer = setTimeout(() => { if (!held && !showing) next(); }, RESUME_MS);
}

/** Is the line held right now (tests, main.js). */
export const toastHeld = () => held;
/** What is waiting (tests). */
export const toastQueue = () => queue.map((q) => q.text);

export function initToast(node) {
  root = node;
}

function trim() {
  if (queue.length > MAX_QUEUE) queue.splice(1, queue.length - MAX_QUEUE);
}

export function showToast(icon, text, ms = 2600, tone = '') {
  if (quiet) return;
  queue.push({ icon, text, ms, tone, at: clock() });
  trim();
  if (!showing && !held) next();
}

function next() {
  clearTimeout(gapTimer);
  if (held || showing) return;
  const t = clock();
  while (queue.length && t - queue[0].at > STALE_MS) queue.shift();
  const item = queue.shift();
  if (!item || !root) return;
  const s = { item, shownAt: t, timer: 0 };
  showing = s;
  clear(root);
  root.className = `toast ${item.tone}`;
  root.append(el('span', { class: 'toast-icon', 'aria-hidden': 'true', text: item.icon }), el('span', { class: 'toast-text', text: item.text }));
  const on = () => { if (showing === s) root.classList.add('is-on'); };
  if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => on()); else setTimeout(on, 16);
  s.timer = setTimeout(() => {
    if (showing !== s) return;
    root.classList.remove('is-on');
    showing = null;
    gapTimer = setTimeout(next, 260);
  }, item.ms);
}
