// ═══════════════════════════════════════════════
// STICKER MODAL — the "ITEM GET!" fanfare card.
// ═══════════════════════════════════════════════

import { el, clear, ico } from './dom.js';
import { REGION_LABEL, stickerMemory, plannedTag as tagFor } from '../game/stickers.js';

export function createStickerModal(root, audio) {
  root.hidden = true;
  let resolve = null;
  let openedAt = 0;
  let typeTimer = 0;
  let lineEl = null;
  let fullLine = '';
  let lastFocus = null; // e.g. the Stickerdex VIEW CARD button

  function close() {
    if (!resolve) return;
    if (performance.now() - openedAt < 450) return; // ignore the key that opened it
    // First press finishes the typewriter line (only shown on a real ITEM GET)
    if (lineEl && lineEl.isConnected && lineEl.textContent.length < fullLine.length) {
      clearTimeout(typeTimer);
      lineEl.textContent = fullLine;
      return;
    }
    clearTimeout(typeTimer);
    root.classList.remove('is-open');
    root.hidden = true;
    const r = resolve;
    resolve = null;
    audio.play('cursor');
    if (lastFocus && lastFocus.focus && lastFocus.isConnected) lastFocus.focus({ preventScroll: true });
    lastFocus = null;
    r();
  }

  root.addEventListener('click', close);

  /**
   * @param {object} sticker
   * @param {object} [result] collect() result, or { preview: true }; plus
   *   tripYear: '2026' | '2027', rebooked: boolean (planned stickers read
   *   POSTPONED 2027 until rebooked, then PLANNED 2027 + memory2027)
   */
  function show(sticker, result = {}) {
    // A second show() while open settles the first caller instead of
    // leaving its promise hanging; keep the original focus to restore
    if (resolve) {
      clearTimeout(typeTimer);
      const r = resolve;
      resolve = null;
      r();
    } else {
      lastFocus = document.activeElement;
    }
    clear(root);
    const planned = sticker.status === 'planned';
    // After RIVAL FATE's duel the Grand Continental moves to Summer 2027
    const year = result.tripYear === '2027' ? '2027' : '2026';
    const rebooked = !!result.rebooked;
    const plannedTag = ` ${tagFor(year, rebooked)}`;
    const memory = stickerMemory(sticker, { tripYear: year, rebooked });
    // story mode passes its own line (the card is a fridge magnet there)
    fullLine = result.line || `YOUSSEF obtained the ${sticker.city.toUpperCase()} STICKER! Added to the STICKERDEX.`;
    lineEl = el('p', { class: 'sm-line' });

    const sparkles = el('div', { class: 'sm-sparkles', 'aria-hidden': 'true' });
    for (let i = 0; i < 12; i++) sparkles.append(el('i', { style: { '--i': i } }));

    const card = el('div', { class: `sm-card ${planned ? 'is-planned' : 'is-visited'}`, role: 'dialog', 'aria-modal': 'true', 'aria-label': `${sticker.city} sticker ${result.preview ? 'card' : 'obtained'}`, tabindex: '-1' },
      el('div', { class: 'sm-head' },
        el('span', { class: 'sm-get', text: result.preview ? 'STICKERDEX' : 'ITEM GET!' }),
        el('span', { class: `sm-tag ${planned ? 'cyan' : 'gold'}` }, ico(planned ? '✦' : '★'), planned ? plannedTag : ' VISITED'),
      ),
      el('div', { class: 'sm-art' },
        el('div', { class: 'sm-rays', 'aria-hidden': 'true' }),
        sparkles,
        el('img', { src: `assets/${sticker.image}`, alt: `${sticker.city} pixel-art sticker`, class: 'sm-img', width: 420, height: 336, decoding: 'async' }),
      ),
      el('h2', { class: 'sm-city', text: sticker.city.toUpperCase() }),
      el('div', { class: 'sm-meta', text: `${sticker.country} · ${REGION_LABEL[sticker.region] || sticker.region} · ${sticker.area}` }),
      sticker.quest ? el('div', { class: 'sm-quest', text: `☞ ${sticker.quest}` }) : null,
      el('p', { class: 'sm-memory', text: memory }),
      result.preview ? null : el('div', { class: 'sm-rewards' },
        el('span', { class: 'sm-xp', text: `+${result.xp || 0} XP` }),
        result.leveledUp ? el('span', { class: 'sm-lvl', text: `LEVEL UP! LV ${result.level}` }) : null,
      ),
      result.preview ? null : lineEl,
      el('div', { class: 'sm-hint' }, ico('▼'), ' SPACE / TAP to continue'),
    );
    root.append(card);
    root.hidden = false;
    requestAnimationFrame(() => root.classList.add('is-open'));
    openedAt = performance.now();
    card.focus({ preventScroll: true });

    if (!result.preview) {
      let n = 0;
      const tick = () => {
        n++;
        lineEl.textContent = fullLine.slice(0, n);
        if (n % 3 === 0) audio.play('blip');
        if (n < fullLine.length) typeTimer = setTimeout(tick, 22);
      };
      typeTimer = setTimeout(tick, 500);
    }
    return new Promise((r) => { resolve = r; });
  }

  return {
    get open() { return !!resolve; },
    show,
    confirm: close,
    back: close,
    onKey(e) {
      if (['Space', 'Enter', 'NumpadEnter', 'Escape', 'KeyZ', 'KeyE', 'KeyX'].includes(e.code)) {
        e.preventDefault();
        if (!e.repeat) close();
      }
      // The card is the only focus stop: Tab can't wander behind the modal
      if (e.code === 'Tab') e.preventDefault();
      return true;
    },
  };
}
