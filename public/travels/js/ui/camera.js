// ═══════════════════════════════════════════════
// CAMERA — Sony A7III shutter flash (non-blocking)
// and the polaroid "POSTCARD CAPTURED!" card.
// ═══════════════════════════════════════════════

import { el, clear, ico } from './dom.js';

const OPEN_GUARD_MS = 350;
const FLASH_MS = 320;
const CLOSE_KEYS = ['Space', 'Enter', 'NumpadEnter', 'Escape', 'KeyZ', 'KeyE', 'KeyX'];

function stamp(photo) {
  const raw = photo?.at ?? photo?.time ?? photo?.takenAt ?? photo?.date;
  const d = raw ? new Date(raw) : new Date();
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())}  ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function createCamera(root, audio) {
  root.hidden = true;
  let resolve = null;
  let openedAt = 0;
  let lastFocus = null;

  // ── Shutter flash: its own layer next to the modal, so it never
  //    touches the postcard's open/closed state or blocks input. ──
  const flashEl = el('div', { class: 'camera-flash', 'aria-hidden': 'true', hidden: true },
    el('span', { class: 'cf-white' }),
    el('span', { class: 'cf-corner tl' }), el('span', { class: 'cf-corner tr' }),
    el('span', { class: 'cf-corner bl' }), el('span', { class: 'cf-corner br' }),
    el('span', { class: 'cf-focus' }),
    el('span', { class: 'cf-rec px', text: '● A7III' }));
  (root.parentNode || document.body).append(flashEl);
  let flashTimer = 0;

  function flash() {
    clearTimeout(flashTimer);
    flashEl.hidden = false;
    flashEl.classList.remove('is-firing');
    void flashEl.offsetWidth; // restart the CSS animation on rapid re-snaps
    flashEl.classList.add('is-firing');
    flashTimer = setTimeout(() => { flashEl.classList.remove('is-firing'); flashEl.hidden = true; }, FLASH_MS);
  }

  function close() {
    if (!resolve) return;
    if (performance.now() - openedAt < OPEN_GUARD_MS) return; // ignore the key that opened it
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

  function showPostcard(photo = {}, { isNewSpot = false, xp = 0, preview = false } = {}) {
    // Re-opening while open settles the earlier caller and keeps its focus target
    if (resolve) { const r = resolve; resolve = null; r(); } else lastFocus = document.activeElement;
    clear(root);
    const iconic = !!photo.spotId;
    const title = String(photo.title || 'Untitled snapshot');
    const place = photo.city || photo.zone || '';
    const when = stamp(photo);

    const shot = photo.thumb
      ? el('img', { class: 'pc-img', src: photo.thumb, alt: `Pixel postcard: ${title}`, decoding: 'async' })
      : el('div', { class: 'pc-placeholder', role: 'img', 'aria-label': `Postcard placeholder: ${title}` },
        el('span', { class: 'pc-sun' }), el('span', { class: 'pc-hill a' }), el('span', { class: 'pc-hill b' }));

    const card = el('div', {
      class: `pc-card${iconic ? ' is-iconic' : ' is-candid'}${preview ? ' is-preview' : ''}`,
      role: 'dialog', 'aria-modal': 'true', 'aria-label': `${preview ? 'Postcard' : 'Photo saved'}: ${title}`, tabindex: '-1',
    },
    el('div', { class: 'pc-head' },
      el('span', { class: 'pc-get px', text: preview ? 'SONY A7III · POSTCARD' : isNewSpot ? 'POSTCARD CAPTURED!' : 'SNAPSHOT SAVED!' }),
      el('span', { class: `pc-badge px ${iconic ? 'gold' : 'cyan'}`, text: iconic ? '★ ICONIC SPOT' : '✦ CANDID' })),
    el('figure', { class: 'pc-polaroid' },
      el('div', { class: 'pc-frame' }, shot, el('span', { class: 'pc-glare', 'aria-hidden': 'true' })),
      el('figcaption', { class: 'pc-caption' },
        el('div', { class: 'pc-title px', text: title.toUpperCase() }),
        place ? el('div', { class: 'pc-place' }, ico('☞'), ` ${place}`) : null,
        photo.caption ? el('p', { class: 'pc-text', text: photo.caption }) : null,
        el('div', { class: 'pc-meta' },
          when ? el('span', { class: 'pc-stamp', text: when }) : null,
          !preview && xp > 0 ? el('span', { class: 'pc-xp px', text: `+${xp} XP` }) : null))),
    el('div', { class: 'pc-hint px' }, ico('▼'), ' SPACE / TAP to continue'));

    root.append(card);
    root.hidden = false;
    requestAnimationFrame(() => root.classList.add('is-open'));
    openedAt = performance.now();
    card.focus({ preventScroll: true });
    return new Promise((r) => { resolve = r; });
  }

  return {
    get open() { return !!resolve; },
    flash,
    showPostcard,
    confirm: close,
    back: close,
    onKey(e) {
      if (CLOSE_KEYS.includes(e.code)) {
        e.preventDefault();
        if (!e.repeat) close();
      }
      // The postcard is the only focus stop: Tab can't wander behind it
      if (e.code === 'Tab') e.preventDefault();
      return true;
    },
  };
}
