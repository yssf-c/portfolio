// ═══════════════════════════════════════════════
// ENCOUNTER — retro handheld-style "wild sighting"
// card. Three actions: SNAP PHOTO · SHARE SNACK ·
// WAVE & WALK. Resolves with 'photo'|'snack'|'wave'.
// ═══════════════════════════════════════════════

import { el, clear } from './dom.js';

const OPEN_GUARD_MS = 180; // a held key from the overworld can't pick on frame 1
const PREV = ['ArrowUp', 'ArrowLeft', 'KeyW', 'KeyA'];
const NEXT = ['ArrowDown', 'ArrowRight', 'KeyS', 'KeyD'];
const CONFIRM = ['Space', 'Enter', 'NumpadEnter', 'KeyZ', 'KeyE'];
const CANCEL = ['Escape', 'KeyX', 'Backspace'];

export function createEncounter(root, audio) {
  root.hidden = true;
  let resolve = null;
  let openedAt = 0;
  let active = 0;
  let choices = [];
  let btns = [];
  let lastFocus = null;

  function paint() {
    btns.forEach((b, i) => {
      const on = i === active;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-checked', on ? 'true' : 'false');
      b.tabIndex = on ? 0 : -1;
    });
  }

  function move(d) {
    if (!choices.length) return;
    active = (active + d + choices.length) % choices.length;
    audio.play('cursor');
    paint();
    // Keyboard selection moves real DOM focus, so screen readers follow it
    btns[active]?.focus({ preventScroll: true });
  }

  function finish(value) {
    if (!resolve) return;
    if (performance.now() - openedAt < OPEN_GUARD_MS) return;
    root.classList.remove('is-open');
    root.hidden = true;
    const r = resolve;
    resolve = null;
    audio.play(value === 'wave' ? 'back' : 'select');
    if (lastFocus && lastFocus.focus && lastFocus.isConnected) lastFocus.focus({ preventScroll: true });
    lastFocus = null;
    r(value);
  }

  /**
   * @param {object} creature
   * @param {object} [opts]
   * @param {{photo:number,snack:number,wave:number}} [opts.xp] the exact XP each
   *   choice will grant (computed from the field guide), shown on its button
   * @param {boolean} [opts.acceptsSnack] false for wildlife that shouldn't be fed
   */
  function show(creature, { hasSnack = false, snackName = null, alreadySeen = false, xp = {}, acceptsSnack = true } = {}) {
    if (resolve) { const r = resolve; resolve = null; r('wave'); }
    clear(root);
    lastFocus = document.activeElement;

    const xpOf = (k, fallback) => (Number.isFinite(xp?.[k]) ? Math.max(0, Math.floor(xp[k])) : fallback);
    const snackLabel = String(snackName || 'SNACK').toUpperCase();
    choices = [
      { id: 'photo', ico: '📷', label: 'SNAP PHOTO', xp: xpOf('photo', 10) },
      { id: 'snack', ico: '🥨', label: !hasSnack ? 'OFFER CRUMBS' : acceptsSnack ? `SHARE ${snackLabel}` : `OFFER ${snackLabel}`, xp: xpOf('snack', 12) },
      { id: 'wave', ico: '👋', label: 'WAVE & WALK', xp: xpOf('wave', 5) },
    ];
    active = 0;

    const name = String(creature?.name || 'WILD FRIEND').toUpperCase();
    btns = choices.map((c, i) => el('button', {
      type: 'button', class: `enc-choice enc-${c.id}`, role: 'radio',
      'aria-label': `${c.label}, plus ${c.xp} XP`,
      dataset: { choice: c.id },
      onpointerenter: () => { if (active !== i) { active = i; audio.play('cursor'); paint(); } },
      onclick: (e) => { e.stopPropagation(); active = i; paint(); finish(c.id); },
    },
    el('span', { class: 'enc-caret', 'aria-hidden': 'true', text: '▶' }),
    el('span', { class: 'enc-ico', 'aria-hidden': 'true', text: c.ico }),
    el('span', { class: 'enc-lbl px', text: c.label }),
    el('span', { class: 'enc-xp px', text: `+${c.xp} XP` })));

    const titleId = 'enc-title';
    const card = el('div', {
      class: `enc-card${alreadySeen ? ' is-seen' : ' is-new'}`,
      role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': titleId, tabindex: '-1',
    },
    el('div', { class: 'enc-top' },
      el('span', { class: 'enc-kicker px', text: alreadySeen ? 'WILD ENCOUNTER' : 'WILD SIGHTING!' }),
      el('span', { class: `enc-badge px ${alreadySeen ? 'seen' : 'new'}`, text: alreadySeen ? '★ SEEN' : '✦ NEW!' }),
      creature?.region ? el('span', { class: 'enc-region', text: creature.region }) : null),
    el('div', { class: 'enc-stage', 'aria-hidden': 'true' },
      el('span', { class: 'enc-grass l' }),
      el('span', { class: 'enc-grass r' }),
      el('span', { class: 'enc-shadow' }),
      el('span', { class: 'enc-emoji', text: creature?.emoji || '❔' })),
    el('h2', { class: 'enc-name px', id: titleId, text: name }),
    creature?.intro ? el('p', { class: 'enc-intro', text: creature.intro }) : null,
    el('div', { class: 'enc-choices', role: 'radiogroup', 'aria-label': `What will YOUSSEF do?` }, btns),
    el('div', { class: 'enc-hint px', text: '◀ ▶ choose · SPACE pick · ESC wave' }));

    root.append(card);
    root.hidden = false;
    requestAnimationFrame(() => root.classList.add('is-open'));
    paint();
    openedAt = performance.now();
    card.focus({ preventScroll: true });
    return new Promise((r) => { resolve = r; });
  }

  // Tapping the dim backdrop doesn't dismiss (players might mis-tap); ESC/X does.
  root.addEventListener('pointerdown', (e) => { if (e.target === root) e.preventDefault(); });

  return {
    get open() { return !!resolve; },
    show,
    confirm() { if (resolve) finish(choices[active]?.id || 'photo'); },
    back() { if (resolve) finish('wave'); },
    onKey(e) {
      if (!resolve) return false;
      const c = e.code;
      if (PREV.includes(c) || (c === 'Tab' && e.shiftKey)) { e.preventDefault(); move(-1); return true; }
      if (NEXT.includes(c) || c === 'Tab') { e.preventDefault(); move(1); return true; }
      if (CONFIRM.includes(c)) { e.preventDefault(); if (!e.repeat) this.confirm(); return true; }
      if (CANCEL.includes(c)) { e.preventDefault(); if (!e.repeat) this.back(); return true; }
      return true; // swallow everything else while the card is up
    },
  };
}
