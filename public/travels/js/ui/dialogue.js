// ═══════════════════════════════════════════════
// DIALOGUE — Retro typewriter text box with a
// speaker nameplate, blinking ▼ and YES/NO menus.
// ═══════════════════════════════════════════════

import { el, clear } from './dom.js';

const CHAR_MS = 24;
// The box steps out in 140 ms (css .dialogue.is-closing). A line that follows
// within CLOSE_GRACE_MS (the next speaker of the same scene) reuses the box
// instead, so a conversation never flickers between speakers.
const CLOSE_GRACE_MS = 40;
const CLOSE_MS = 140;

export function createDialogue(root, audio) {
  const name = el('div', { class: 'dlg-name' });
  // The typewriter text is visual only; screen readers get each full page
  // once, through a separate polite live region (no letter-by-letter spam)
  const text = el('p', { class: 'dlg-text', 'aria-hidden': 'true' });
  const live = el('p', { class: 'sr-only', 'aria-live': 'polite', 'aria-atomic': 'true' });
  const next = el('span', { class: 'dlg-next', 'aria-hidden': 'true', text: '▼' });
  const choicesEl = el('div', { class: 'dlg-choices', role: 'listbox' });
  const box = el('div', { class: 'dlg-box' }, name, text, next);
  root.append(box, choicesEl);
  // Lives outside the (hidden-when-closed) box so the first page is announced too
  (root.parentNode || document.body).append(live);
  root.hidden = true;

  let pages = [];
  let page = 0;
  let shown = 0;
  let full = '';
  let timer = 0;
  let resolve = null;
  let choices = null;
  let choice = 0;
  let openedAt = 0;
  let closeTimer = 0;
  let hideTimer = 0;

  /** The box leaves on screen a beat after the last line resolves (no hard cut). */
  function closeBox() {
    clearTimeout(closeTimer); clearTimeout(hideTimer);
    closeTimer = setTimeout(() => {
      if (resolve) return; // a new line took the box
      root.classList.remove('is-open');
      root.classList.add('is-closing');
      hideTimer = setTimeout(() => {
        if (resolve) return;
        root.hidden = true;
        root.classList.remove('is-closing');
      }, CLOSE_MS);
    }, CLOSE_GRACE_MS);
  }

  function typeTick() {
    shown = Math.min(full.length, shown + 1);
    text.textContent = full.slice(0, shown);
    if (shown % 3 === 1 && full[shown - 1] !== ' ') audio.play('blip');
    if (shown < full.length) timer = setTimeout(typeTick, full[shown - 1] === '.' || full[shown - 1] === '!' ? CHAR_MS * 5 : CHAR_MS);
    else done();
  }

  function done() {
    clearTimeout(timer);
    shown = full.length;
    text.textContent = full;
    const last = page === pages.length - 1;
    if (last && choices) {
      next.hidden = true;
      renderChoices();
      choicesEl.hidden = false;
    } else {
      next.hidden = false;
    }
  }

  function showPage() {
    full = pages[page];
    live.textContent = name.hidden || !name.textContent ? full : `${name.textContent}: ${full}`;
    shown = 0;
    text.textContent = '';
    next.hidden = true;
    choicesEl.hidden = true;
    clearTimeout(timer);
    timer = setTimeout(typeTick, 60);
  }

  function renderChoices() {
    clear(choicesEl);
    choices.forEach((c, i) => {
      choicesEl.append(el('button', {
        class: `dlg-choice${i === choice ? ' is-active' : ''}`,
        role: 'option',
        'aria-selected': i === choice ? 'true' : 'false',
        type: 'button',
        text: c,
        onclick: (e) => { e.stopPropagation(); choice = i; finish(i); },
      }));
    });
  }

  function finish(value) {
    clearTimeout(timer);
    closeBox();
    audio.dialog?.(false); // the score comes back up 350 ms after the box closes
    live.textContent = '';
    const r = resolve;
    resolve = null;
    choices = null;
    audio.play(value === -1 ? 'cursor' : 'select');
    r?.(value);
  }

  function advance() {
    if (!resolve) return;
    if (performance.now() - openedAt < 120) return;
    if (shown < full.length) { done(); return; }
    if (page < pages.length - 1) { page++; audio.play('cursor'); showPage(); return; }
    if (choices) { finish(choice); return; }
    finish(-1);
  }

  box.addEventListener('click', advance);

  function open(p, speaker, ch = null) {
    if (resolve) finish(-1);
    pages = (Array.isArray(p) ? p : [p]).filter(Boolean);
    page = 0;
    choices = ch;
    choice = 0;
    name.textContent = speaker || '';
    name.hidden = !speaker;
    clearTimeout(closeTimer); clearTimeout(hideTimer);
    const reused = !root.hidden; // still on screen (closing): no second entrance
    root.classList.remove('is-closing');
    root.classList.toggle('is-reused', reused);
    root.hidden = false;
    root.classList.add('is-open');
    audio.dialog?.(true); // the score dips −5 dB under the box
    openedAt = performance.now();
    showPage();
    return new Promise((r) => { resolve = r; });
  }

  return {
    get open() { return !!resolve; },
    say(p, speaker) { return open(p, speaker); },
    async ask(p, ch = ['YES', 'NO'], speaker) {
      const r = await open(p, speaker, ch);
      return r;
    },
    confirm: advance,
    back() {
      if (choices && shown >= full.length && page === pages.length - 1) finish(choices.length - 1);
      else advance();
    },
    onKey(e) {
      const c = e.code;
      if (c === 'Space' || c === 'Enter' || c === 'NumpadEnter' || c === 'KeyZ' || c === 'KeyE') { e.preventDefault(); if (!e.repeat) advance(); return true; }
      if (c === 'Escape' || c === 'KeyX' || c === 'Backspace') { e.preventDefault(); if (!e.repeat) this.back(); return true; }
      if (choices && !choicesEl.hidden && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyS', 'KeyA', 'KeyD'].includes(c)) {
        e.preventDefault();
        const d = c === 'ArrowUp' || c === 'ArrowLeft' || c === 'KeyW' || c === 'KeyA' ? -1 : 1;
        choice = (choice + d + choices.length) % choices.length;
        audio.play('cursor');
        renderChoices();
        return true;
      }
      if (c === 'Tab') return false;
      return true; // swallow other keys while talking
    },
  };
}
