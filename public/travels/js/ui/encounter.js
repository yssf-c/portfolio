// ═══════════════════════════════════════════════
// ENCOUNTER — a wildlife sighting on one themed surface
// (interface-orders 19). Three actions: SNAP PHOTO ·
// SHARE SNACK · WAVE & WALK. Resolves with
// 'photo'|'snack'|'wave'. No emoji: the animal is Owner
// D's drawing (setArtResolver), over one flat habitat
// silhouette on a flat raised field.
// ═══════════════════════════════════════════════

import { el, clear, svgIcon } from './dom.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
/** One quiet habitat silhouette (rolling ground), flat, in the land colour. */
function habitat() {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('class', 'enc-habitat');
  svg.setAttribute('viewBox', '0 0 400 60');
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(SVG_NS, 'path');
  path.setAttribute('d', 'M0 34C60 18 112 20 170 30S290 44 340 26 400 20 400 20V60H0Z');
  path.setAttribute('fill', 'currentColor');
  svg.append(path);
  return svg;
}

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
  // creature → a canvas of D's original drawing, or null (none yet)
  let artFor = () => null;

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

    const name = String(creature?.name || 'WILD FRIEND');
    btns = choices.map((c, i) => el('button', {
      type: 'button', class: `enc-choice enc-${c.id}`, role: 'radio',
      'aria-label': `${c.label}, plus ${c.xp} XP`,
      dataset: { choice: c.id },
      onpointerenter: () => { if (active !== i) { active = i; audio.play('cursor'); paint(); } },
      onclick: (e) => { e.stopPropagation(); active = i; paint(); finish(c.id); },
    },
    svgIcon('M9.5 6.5 15 12l-5.5 5.5', { width: 2.5, size: 12, cls: 'enc-caret' }),
    el('span', { class: 'enc-lbl', text: c.label }),
    el('span', { class: 'enc-xp', text: `+${c.xp} XP` })));

    let art = null;
    try { art = artFor(creature); } catch { art = null; }
    if (art) {
      const img = el('canvas', { class: 'enc-art', width: String(art.width), height: String(art.height) });
      img.getContext('2d').drawImage(art, 0, 0);
      art = img;
    }

    const titleId = 'enc-title';
    const card = el('div', {
      class: `enc-card${alreadySeen ? ' is-seen' : ' is-new'}`,
      role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': titleId, tabindex: '-1',
    },
    el('div', { class: 'enc-top' },
      creature?.region ? el('span', { class: 'enc-region', text: creature.region }) : null,
      el('span', { class: `enc-state ${alreadySeen ? 'seen' : 'new'}`, text: alreadySeen ? 'Seen' : 'New' })),
    el('div', { class: 'enc-stage', 'aria-hidden': 'true' }, habitat(), art),
    el('h2', { class: 'enc-name', id: titleId, text: name }),
    creature?.intro ? el('p', { class: 'enc-intro', text: creature.intro }) : null,
    el('div', { class: 'enc-choices', role: 'radiogroup', 'aria-label': `What will YOUSSEF do?` }, btns),
    el('div', { class: 'enc-hint', text: '◀ ▶ choose · SPACE pick · ESC wave' }));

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
    /** fn(creature) → a canvas of the animal (Owner D), or null */
    setArtResolver(fn) { if (typeof fn === 'function') artFor = fn; },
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
