// ═══════════════════════════════════════════════
// THEME — Day/Night via data-theme on <html>,
// persisted under the journal's existing key.
// ═══════════════════════════════════════════════

import { safeStorage } from '../game/state.js';

const THEME_STORAGE_KEY = 'travel-journal-theme';
const store = safeStorage((() => { try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch { return null; } })());
const listeners = new Set();

export function getTheme() {
  return document.documentElement.getAttribute('data-theme') === 'day' ? 'day' : 'night';
}

export function initTheme(defaultTheme = 'night') {
  const saved = store.get(THEME_STORAGE_KEY);
  apply(saved === 'day' || saved === 'night' ? saved : defaultTheme);
}

function apply(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', theme === 'day' ? '#FFFDF2' : '#10263E');
  listeners.forEach((fn) => fn(theme));
}

export function toggleTheme() {
  const next = getTheme() === 'night' ? 'day' : 'night';
  store.set(THEME_STORAGE_KEY, next);
  apply(next);
  return next;
}

export function onThemeChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
