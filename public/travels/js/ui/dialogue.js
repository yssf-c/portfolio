// ═══════════════════════════════════════════════
// DIALOGUE — Retro typewriter text box with a
// speaker nameplate, blinking ▼ and YES/NO menus.
// ═══════════════════════════════════════════════

import { el, clear } from './dom.js';

const CHAR_MS = 24;

export function createDialogue(root, audio) {
  const name = el('div', { class: 'dlg-name' });
  const text = el('p', { class: 'dlg-text', 'aria-live': 'polite' });
  const next = el('span', { class: 'dlg-next', 'aria-hidden': 'true', text: '▼' });
  const choicesEl = el('div', { class: 'dlg-choices', role: 'listbox' });
  const box = el('div', { class: 'dlg-box' }, name, text, next);
  root.append(box, choicesEl);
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
    root.hidden = true;
    root.classList.remove('is-open');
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
    root.hidden = false;
    root.classList.add('is-open');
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
      if (c === 'Escape' || c === 'KeyX' || c === 'Backspace') { e.preventDefault(); this.back(); return true; }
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
