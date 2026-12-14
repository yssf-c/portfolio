// ═══════════════════════════════════════════════
// TOAST — small non-blocking notifications
// (encounters, saves, discoveries).
// ═══════════════════════════════════════════════

import { el, clear } from './dom.js';

let root = null;
const queue = [];
let showing = false;
let quiet = false;

/** Story quiet (Chapter 5's last act): no toasts at all until it lifts. */
export function setToastQuiet(on) {
  quiet = !!on;
  if (quiet) { queue.length = 0; root?.classList.remove('is-on'); }
}

export function initToast(node) {
  root = node;
}

export function showToast(icon, text, ms = 2600, tone = '') {
  if (quiet) return;
  queue.push({ icon, text, ms, tone });
  if (queue.length > 4) queue.splice(1, queue.length - 4);
  if (!showing) next();
}

function next() {
  const item = queue.shift();
  if (!item || !root) { showing = false; return; }
  showing = true;
  clear(root);
  root.className = `toast ${item.tone}`;
  root.append(el('span', { class: 'toast-icon', 'aria-hidden': 'true', text: item.icon }), el('span', { class: 'toast-text', text: item.text }));
  requestAnimationFrame(() => root.classList.add('is-on'));
  setTimeout(() => {
    root.classList.remove('is-on');
    setTimeout(next, 260);
  }, item.ms);
}
