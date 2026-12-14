// ═══════════════════════════════════════════════
// AWARD SHEET (Owner H) — the one self-paced reward for a magnet or a
// passport stamp (§9, gate 1 order 05). One flat surface over the scrim:
// the artwork (208 px desktop / 168 px phone, from the same resolver as the
// fridge door), a title, one memory, the rewards that were really given,
// and one 48 px Continue. No burst, stars, blinking tag, typewriter or
// pixel art. Ottawa's handoff is quiet: no kicker, no XP, no level line.
//
// API kept for main.js: show(sticker, result) → Promise; result is the
// state.collect() result or { preview: true }, plus tripYear / rebooked /
// line / calm. showStamp(stamp, { ability }) is the stamp award.
// ═══════════════════════════════════════════════

import { el, clear } from './dom.js';
import { REGION_LABEL, stickerMemory, plannedTag as tagFor, magnetRecord } from '../game/stickers.js';
import { magnetFace, stampNode, souvenirFontsReady } from '../game/art/souvenirs.js';
import { disp } from './duel.js';

const narrow = () => typeof matchMedia === 'function' && matchMedia('(max-width: 700px)').matches;
const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
// Director-approved screen copy (gate 1, J follow-through); J's source wins once it is mixed case.
const COPY = { newMagnet: 'New magnet', newSticker: 'New sticker', newStamp: 'New stamp', handmade: 'Handmade', cont: 'Continue', level: 'Level {n}', complete: 'Passport complete' };

export function createStickerModal(root, audio) {
  root.hidden = true;
  let resolve = null;
  let openedAt = 0;
  let lastFocus = null; // e.g. the Stickerdex View button

  function close() {
    if (!resolve) return;
    if (performance.now() - openedAt < 450) return; // ignore the key that opened it
    root.classList.remove('is-open');
    root.hidden = true;
    const r = resolve;
    resolve = null;
    audio.play('cursor');
    if (lastFocus && lastFocus.focus && lastFocus.isConnected) lastFocus.focus({ preventScroll: true });
    lastFocus = null;
    r();
  }

  root.addEventListener('click', (e) => { if (e.target === root) close(); });

  function open(sheet, focusEl) {
    // A second show() while open settles the first caller instead of
    // leaving its promise hanging; keep the original focus to restore
    if (resolve) { const r = resolve; resolve = null; r(); } else lastFocus = document.activeElement;
    clear(root);
    root.append(sheet);
    root.hidden = false;
    requestAnimationFrame(() => root.classList.add('is-open'));
    openedAt = performance.now();
    focusEl.focus({ preventScroll: true });
    return new Promise((r) => { resolve = r; });
  }

  const continueBtn = () => el('button', { type: 'button', class: 'ui-btn is-primary sm-continue', onclick: () => close() }, COPY.cont);

  /**
   * @param {object} sticker  config sticker (or the story extra built by main.js)
   * @param {object} [result] collect() result, or { preview: true }; plus
   *   tripYear: '2026' | '2027', rebooked: boolean (planned stickers read
   *   Postponed 2027 until rebooked, then Planned 2027 + memory2027), calm
   */
  function show(sticker, result = {}) {
    const preview = !!result.preview;
    // After Rival Fate's duel the Grand Continental moves to Summer 2027
    const year = result.tripYear === '2027' ? '2027' : '2026';
    const rebooked = !!result.rebooked;
    const rec = magnetRecord(sticker.id, { sticker, tripYear: year, rebooked });
    // the door's resolver gives city and art; the memory follows the trip's arc
    const memory = rec.extra ? rec.memory : stickerMemory(sticker, { tripYear: year, rebooked });
    const quiet = !!result.calm || rec.handmade;
    const story = !!result.line || rec.extra;
    const planned = sticker.status === 'planned';

    const meta = [disp(rec.country || sticker.country || '')];
    if (rec.handmade) meta.push(COPY.handmade);
    else if (!rec.extra && sticker.region && !story) meta.push(disp(REGION_LABEL[sticker.region] || sticker.region));
    if (planned && !story) meta.push(disp(tagFor(year, rebooked)));

    // only the rewards collect() really gave: XP and a level, never an estimate
    const xp = !preview && !quiet && Number(result.xp) > 0 ? Number(result.xp) : 0;
    const rewards = [xp ? `+${xp} XP` : '', !preview && !quiet && result.leveledUp && result.level ? COPY.level.replace('{n}', result.level) : ''].filter(Boolean);

    const titleId = 'sm-title';
    const artW = narrow() ? 168 : 208;
    const art = el('div', { class: 'sm-art' }, magnetFace(rec.id, { image: sticker.image || rec.image, cssW: artW, city: rec.city, className: 'sm-face' }));
    const btn = continueBtn();
    const kicker = preview || quiet ? null : (story ? COPY.newMagnet : COPY.newSticker);
    const sheet = el('section', { class: `sm-sheet${quiet ? ' is-quiet' : ''}`, role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': titleId },
      kicker ? el('p', { class: 'sm-kicker', text: kicker }) : null,
      art,
      el('h2', { class: 'sm-title', id: titleId, text: rec.city }),
      el('p', { class: 'sm-meta', text: meta.filter(Boolean).join(' · ') }),
      memory ? el('p', { class: 'sm-memory', text: memory }) : null,
      rewards.length ? el('p', { class: 'sm-reward', text: rewards.join(' · ') }) : null,
      el('div', { class: 'sm-actions' }, btn));
    const p = open(sheet, btn);
    // lettering on the enamel waits for its face; repaint once it is ready
    souvenirFontsReady().then(() => {
      if (!sheet.isConnected) return;
      const again = magnetFace(rec.id, { image: sticker.image || rec.image, cssW: artW, city: rec.city, className: 'sm-face' });
      art.replaceChildren(again);
    });
    return p;
  }

  /** The stamp award: the ink impression settles (112% → 100%, 160 ms), its name and the field ability. */
  function showStamp(stamp, { ability = null, complete = false } = {}) {
    const titleId = 'sm-title';
    const ink = stampNode(stamp.id, narrow() ? 112 : 136, { dpr: Math.min(3, devicePixelRatio || 1) });
    if (ink && !reduced()) ink.classList.add('is-settling');
    const btn = continueBtn();
    const sheet = el('section', { class: 'sm-sheet is-stamp', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': titleId },
      el('p', { class: 'sm-kicker', text: COPY.newStamp }),
      el('div', { class: 'sm-paper' }, ink),
      el('h2', { class: 'sm-title', id: titleId, text: disp(stamp.name) }),
      el('p', { class: 'sm-meta', text: `${stamp.keeper} · ${stamp.town}` }),
      ability ? el('p', { class: 'sm-reward', text: disp(ability) }) : null,
      complete ? el('p', { class: 'sm-reward', text: COPY.complete }) : null,
      el('div', { class: 'sm-actions' }, btn));
    return open(sheet, btn);
  }

  return {
    get open() { return !!resolve; },
    show,
    showStamp,
    confirm: close,
    back: close,
    onKey(e) {
      if (['Space', 'Enter', 'NumpadEnter', 'Escape', 'KeyZ', 'KeyE', 'KeyX'].includes(e.code)) {
        e.preventDefault();
        if (!e.repeat) close();
      }
      // Continue is the only focus stop: Tab can't wander behind the sheet
      if (e.code === 'Tab') e.preventDefault();
      return true;
    },
  };
}
