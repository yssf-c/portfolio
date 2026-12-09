// ═══════════════════════════════════════════════
// TABS — Tab switching + keyboard shortcuts
// ═══════════════════════════════════════════════

import { renderMap, stopMapAnimation } from '../render/map.js';
import { showToast } from './toast.js';

let mapInitialized = false;

export function switchTab(tabId) {
  // Update tab buttons
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.tab === tabId);
  });

  // Update nav buttons
  document.querySelectorAll('.nav-btn[data-tab]').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.tab === tabId);
  });

  // Update tab content
  document.querySelectorAll('.tab-content').forEach(c => {
    c.classList.toggle('active', c.id === `tab-${tabId}`);
  });

  // Init map on first open
  if (tabId === 'map' && !mapInitialized) {
    renderMap();
    mapInitialized = true;
  } else if (tabId === 'map') {
    // Re-render flights/pins on subsequent opens (handles resize)
    renderMap();
  } else {
    // Leaving the map tab — cancel the RAF loop so we don't burn CPU/battery
    // redrawing an offscreen canvas.
    stopMapAnimation();
  }
}

export function initTabs() {
  // Tab bar buttons
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  // Top nav buttons
  document.querySelectorAll('.nav-btn[data-tab]').forEach(btn => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  // Save buttons
  document.querySelectorAll('[data-action="save"]').forEach(btn => {
    btn.addEventListener('click', () => showToast('★', 'PROGRESS SAVED.'));
  });

  // Bottom bar hotkey clicks (the save hotkey is wired above via [data-action="save"])
  document.querySelectorAll('.hotkey[data-tab]').forEach(btn => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  // Keyboard shortcuts. Leave modified combos (Cmd/Ctrl+C, Ctrl+A, ...) and
  // typing in form fields to the browser.
  document.addEventListener('keydown', e => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const t = e.target;
    if (t instanceof HTMLElement && (t.isContentEditable || t.matches('input, textarea, select'))) return;
    const key = e.key.toLowerCase();
    if (key === 'q') switchTab('quests');
    if (key === 'm') switchTab('map');
    if (key === 'a') switchTab('achievements');
    if (key === 'c') switchTab('magnets');
    if (key === 's') showToast('★', 'PROGRESS SAVED.');
  });
}
