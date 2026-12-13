// ═══════════════════════════════════════════════
// TOAST — one compact strip for small, non-blocking
// notices (encounters, saves, discoveries).
//
// Layer ownership (art direction §7): a toast only shows
// while the field owns the screen (body[data-mode="play"]
// without .overlay-focus). When another layer takes over,
// the strip goes at once; a notice it cut short comes back
// once, later ones wait, and ordinary travel notices that
// waited too long are dropped as stale. Rewards (tone
// 'good') are never dropped, only deferred.
//
// One transient at a time (interface-orders 05): a chapter
// card or place imprint on screen holds the toast back.
// Plain text first: the strip carries no icon column. A
// gain gets one bare 16 px check (or magnet), a failure a
// 16 px warning triangle; any other icon input is dropped.
// ═══════════════════════════════════════════════

import { el, clear, svgIcon, ICONS } from './dom.js';

const HOLD_MS = 1800;   // minimum hold
const IN_MS = 140;
const OUT_MS = 160;
const STALE_MS = 6000;  // a plain notice older than this is no longer news

let root = null;
const queue = [];
let showing = null;      // the item on screen
let holdTimer = 0;
let outTimer = 0;
let quiet = false;
let watching = false;

/** Story quiet (Chapter 5's last act): no toasts at all until it lifts. */
export function setToastQuiet(on) {
  quiet = !!on;
  if (quiet) { queue.length = 0; hideNow(); }
}

export function initToast(node) {
  root = node;
  watchOwnership();
}

const MAX_QUEUE = 4;

export function showToast(icon, text, ms = HOLD_MS, tone = '') {
  if (quiet) return;
  queue.push({ icon, text, ms, tone, at: now(), deferred: false });
  // trim the oldest plain notices first; an earned notice is never discarded
  while (queue.length > MAX_QUEUE) {
    const i = queue.findIndex((q) => q.tone !== 'good');
    if (i < 0) break;
    queue.splice(i, 1);
  }
  if (!showing) next();
}

const MAGNET = ICONS.magnet;
const CHECK = 'M4.5 12.5l4.6 4.6L19.5 6.8';
const WARN = ['M12 3.8 21.2 19.6H2.8Z', 'M12 10v4.2M12 17.2v.1'];

/** The one bare status glyph a notice may carry, or null for plain text. */
export function toastGlyph(icon, tone) {
  if (tone === 'good') return icon === '🧲' ? 'magnet' : 'check';
  if (tone === 'bad') return 'warn';
  return null;
}

const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

/** The field owns the screen: no menu, dialogue, duel, board or set piece on
 *  top, the boot mark is gone, and no chapter card or place imprint is up. */
function fieldOwns() {
  const b = typeof document !== 'undefined' ? document.body : null;
  if (!b) return true;
  const m = b.dataset?.mode;
  if (document.getElementById('boot')) return false;
  if (document.getElementById('zone-banner')?.classList.contains('is-on')) return false;
  return (!m || m === 'play') && !b.classList.contains('overlay-focus');
}

let retry = 0;
function retryLater() {
  clearTimeout(retry);
  retry = setTimeout(() => { if (!showing && queue.length) next(); }, 250);
}

/** Desktop: centre in the free top gap between the tracker and Map, else below the tracker. */
function place(node) {
  node.classList.remove('is-below');
  node.style.removeProperty('--toast-x');
  node.style.removeProperty('--toast-free');
  if (typeof window === 'undefined' || !window.matchMedia) return;
  const compact = window.matchMedia('(max-width: 700px), (max-height: 500px) and (orientation: landscape)').matches;
  if (compact) return; // phones: CSS puts it 8 below the measured tracker; short landscape: the bottom gutter
  const tracker = document.getElementById('quest-tracker');
  const tr = tracker && !tracker.hidden && tracker.offsetParent ? tracker.getBoundingClientRect() : null;
  const map = document.querySelector('.hud-tr')?.getBoundingClientRect();
  const left = (tr ? tr.right : 0) + 12;
  const right = (map && map.width ? map.left : window.innerWidth) - 12;
  const free = right - left;
  const want = Math.min(node.scrollWidth, 480);
  if (free >= want && free >= 200) {
    node.style.setProperty('--toast-x', `${Math.round(left + free / 2)}px`);
    node.style.setProperty('--toast-free', `${Math.floor(free)}px`);
  } else {
    node.classList.add('is-below');
  }
}

function next() {
  clearTimeout(holdTimer);
  if (!root) { showing = null; return; }
  if (!fieldOwns()) { showing = null; retryLater(); return; } // resumes when the field is back
  const t = now();
  // drop stale travel notices; rewards wait
  while (queue.length && queue[0].tone !== 'good' && t - queue[0].at > STALE_MS && !queue[0].deferred) queue.shift();
  const item = queue.shift();
  if (!item) { showing = null; return; }
  showing = item;
  clearTimeout(outTimer);
  clear(root);
  root.className = `toast ${item.tone}`.trim();
  const glyph = toastGlyph(item.icon, item.tone);
  if (glyph) root.append(svgIcon(glyph === 'magnet' ? MAGNET : glyph === 'warn' ? WARN : CHECK, { width: 2, size: 16, cls: 'toast-glyph' }));
  root.append(el('span', { class: 'toast-text', text: item.text }));
  place(root);
  requestAnimationFrame(() => { if (showing === item) root.classList.add('is-on'); });
  holdTimer = setTimeout(() => {
    root.classList.remove('is-on');
    outTimer = setTimeout(() => { if (showing === item) { showing = null; next(); } }, OUT_MS + 20);
  }, Math.max(HOLD_MS, item.ms) + IN_MS);
}

/** Take the strip down at once (no fade wait). */
function hideNow() {
  clearTimeout(holdTimer);
  clearTimeout(outTimer);
  showing = null;
  root?.classList.remove('is-on');
}

function onOwnershipChange() {
  if (!root) return;
  if (!fieldOwns()) {
    if (showing) {
      const cut = showing;
      hideNow();
      // a notice cut short comes back once
      if (!cut.deferred) queue.unshift({ ...cut, deferred: true, at: now() });
    }
  } else if (!showing && queue.length) {
    next();
  }
}

function watchOwnership() {
  if (watching || typeof MutationObserver === 'undefined' || typeof document === 'undefined' || !document.body) return;
  watching = true;
  new MutationObserver(onOwnershipChange).observe(document.body, { attributes: true, attributeFilter: ['data-mode', 'class'] });
  // chapter > place > toast: an imprint coming up takes the slot, its end gives it back
  const banner = document.getElementById('zone-banner');
  if (banner) new MutationObserver(onOwnershipChange).observe(banner, { attributes: true, attributeFilter: ['class'] });
}
