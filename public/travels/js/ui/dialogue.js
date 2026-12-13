// ═══════════════════════════════════════════════
// DIALOGUE — one paper speech sheet: the speaker as its
// first line, a typewriter reveal sized to the finished
// page, a static advance mark and the choices joined to
// the bottom of the same sheet (interface-orders 06 · 07). Arabic runs are isolated RTL and revealed a
// whole word at a time; nothing ever splits a grapheme.
// ═══════════════════════════════════════════════

import { el, clear, svgIcon } from './dom.js';
import { portraitCanvas } from '../game/art/portraits.js';

const CHAR_MS = 24;
const CHOICE_ARM_MS = 260; // a confirm that reveals the choices can't also pick one

const AR = '\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF';
const AR_CHAR = new RegExp(`[${AR}]`);
// an Arabic run: Arabic letters, with spaces / Arabic punctuation only between them
const AR_RUN = new RegExp(`[${AR}](?:[${AR}\\s\u200c\u200d]*[${AR}])?`, 'g');

/** Where the typewriter may stop: every grapheme, except inside an Arabic word. */
export function revealStops(text) {
  const s = String(text);
  let ends;
  if (typeof Intl !== 'undefined' && Intl.Segmenter) {
    ends = [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(s)].map((g) => g.index + g.segment.length);
  } else {
    ends = [];
    let i = 0;
    for (const ch of s) { i += ch.length; ends.push(i); }
  }
  return ends.filter((i) => i >= s.length || !(AR_CHAR.test(s[i - 1]) && AR_CHAR.test(s[i])));
}

/** True when a page is mostly Arabic (it then sets in the Arabic prose size). */
export function isArabicPage(text) {
  const s = String(text).replace(/[\s\p{P}\p{S}\d]/gu, '');
  if (!s) return false;
  let n = 0;
  for (const ch of s) if (AR_CHAR.test(ch)) n++;
  return n / [...s].length > 0.5;
}

/** Fill `node` with `text`, each Arabic run in its own isolated RTL <bdi>. */
export function setBidiText(node, text) {
  const s = String(text);
  if (!AR_CHAR.test(s)) { node.textContent = s; return; }
  clear(node);
  let at = 0;
  for (const m of s.matchAll(AR_RUN)) {
    if (m.index > at) node.append(s.slice(at, m.index));
    node.append(el('bdi', { class: 'ar', lang: 'ar', dir: 'rtl', text: m[0] }));
    at = m.index + m[0].length;
  }
  if (at < s.length) node.append(s.slice(at));
}

/** Phrase breaks in `text`, strongest first: line breaks, sentence ends, clause marks, commas. */
export function phraseBreaks(text) {
  const s = String(text);
  const tiers = [/\n/g, /[.!?…](?=\s)/g, /[;:،؛—–](?=\s)/g, /[,،](?=\s)/g];
  return tiers.map((re) => [...s.matchAll(re)].map((m) => m.index + m[0].length).filter((i) => i > 0 && i < s.length));
}

const MAX_LINES = 3;

export function createDialogue(root, audio) {
  const name = el('div', { class: 'dlg-name' });
  // The typewriter text is visual only; screen readers get each full page
  // once, through a separate polite live region (no letter-by-letter spam).
  // The sizer holds the finished page so the sheet never grows mid-reveal.
  const sizer = el('span', { class: 'dlg-sizer' });
  const reveal = el('span', { class: 'dlg-reveal' });
  const text = el('p', { class: 'dlg-text', 'aria-hidden': 'true' }, sizer, reveal);
  const live = el('p', { class: 'sr-only', 'aria-live': 'polite', 'aria-atomic': 'true' });
  const next = el('button', { class: 'dlg-next', type: 'button', 'aria-label': 'Continue' }, svgIcon('M6.5 9 12 14.5 17.5 9', { width: 2.5, size: 16 }));
  const choicesEl = el('div', { class: 'dlg-choices', role: 'listbox' });
  // optional leading bust (orders 06: 76 desktop / 56 phone), only to tell speakers apart
  const face = el('div', { class: 'dlg-face', 'aria-hidden': 'true' });
  const body = el('div', { class: 'dlg-body' }, name, text);
  const box = el('div', { class: 'dlg-box' }, face, body, next, choicesEl);
  root.append(box);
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
  let choiceBtns = [];
  let openedAt = 0;
  let stops = [];
  let step = 0;
  let choicesAt = 0;
  let armTimer = 0;
  // speaker name → registered look key; main.js / story can replace it
  let lookFor = (speaker) => String(speaker || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');

  function paintFace(speaker) {
    clear(face);
    let c = null;
    const look = speaker ? lookFor(speaker) : null;
    if (look) {
      const phone = matchMedia('(max-width: 700px), (max-height: 500px) and (orientation: landscape)').matches;
      const px = phone ? 56 : 76;
      // at 320 the bust would leave the prose under 200 px: words win
      const sheet = Math.min(phone ? 680 : 760, window.innerWidth - 24);
      const prose = sheet - (phone ? 16 : 24) - 44 - px - 12;
      if (prose >= 200) {
        try { c = portraitCanvas(look, px, window.devicePixelRatio || 1); } catch { c = null; }
      }
      if (c) {
        const img = el('canvas', { class: 'dlg-face-img', width: String(c.width), height: String(c.height) });
        img.getContext('2d').drawImage(c, 0, 0);
        face.append(img);
      }
    }
    box.classList.toggle('has-face', !!c);
  }

  /** Page at a phrase once the page passes three measured lines (orders 06). */
  function fitPage() {
    const whole = pages[page];
    setBidiText(sizer, whole);
    const lh = parseFloat(getComputedStyle(text).lineHeight) || 29;
    const lines = () => Math.round(sizer.getBoundingClientRect().height / lh);
    if (root.hidden || lines() <= MAX_LINES) return;
    for (const tier of phraseBreaks(whole)) {
      for (let i = tier.length - 1; i >= 0; i--) {
        const head = whole.slice(0, tier[i]).trimEnd();
        setBidiText(sizer, head);
        if (lines() <= MAX_LINES) {
          pages.splice(page, 1, head, whole.slice(tier[i]).trimStart());
          return;
        }
      }
    }
    setBidiText(sizer, whole); // no phrase fits three lines: keep the page whole
  }

  function typeTick() {
    step = Math.min(stops.length, step + 1);
    shown = step >= stops.length ? full.length : stops[step - 1];
    setBidiText(reveal, full.slice(0, shown));
    if (step % 3 === 1 && full[shown - 1] !== ' ') audio.play('blip');
    if (shown < full.length) timer = setTimeout(typeTick, full[shown - 1] === '.' || full[shown - 1] === '!' ? CHAR_MS * 5 : CHAR_MS);
    else done();
  }

  function done() {
    clearTimeout(timer);
    shown = full.length;
    step = stops.length;
    setBidiText(reveal, full);
    const last = page === pages.length - 1;
    if (last && choices) {
      next.hidden = true;
      renderChoices();
      choicesEl.hidden = false;
      // no accidental choice on reveal: the press that revealed them can't pick
      choicesAt = performance.now();
      choicesEl.classList.add('is-arming');
      clearTimeout(armTimer);
      armTimer = setTimeout(() => choicesEl.classList.remove('is-arming'), CHOICE_ARM_MS);
      choiceBtns[choice]?.focus({ preventScroll: true });
    } else {
      next.hidden = false;
    }
  }

  function showPage() {
    const ar = isArabicPage(pages[page]);
    text.classList.toggle('is-ar', ar);
    // mirror the reading gutters only: the sheet keeps its place
    box.dir = ar ? 'rtl' : 'ltr';
    reveal.textContent = '';
    next.hidden = true;
    choicesEl.hidden = true;
    fitPage();
    full = pages[page];
    setBidiText(sizer, full);
    live.textContent = name.hidden || !name.textContent ? full : `${name.textContent}: ${full}`;
    stops = revealStops(full);
    step = 0;
    shown = 0;
    clearTimeout(timer);
    timer = setTimeout(typeTick, 60);
  }

  function paintChoices() {
    choiceBtns.forEach((b, i) => {
      const on = i === choice;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
      b.tabIndex = on ? 0 : -1;
    });
  }

  function renderChoices() {
    clear(choicesEl);
    choiceBtns = choices.map((c, i) => el('button', {
      class: 'dlg-choice',
      role: 'option',
      type: 'button',
      onclick: (e) => {
        e.stopPropagation();
        if (performance.now() - choicesAt < CHOICE_ARM_MS) return; // pointer, key or assistive: same guard
        choice = i;
        finish(i);
      },
    }, svgIcon('M9.5 6.5 15 12l-5.5 5.5', { width: 2.5, size: 12, cls: 'dlg-choice-mark' }), el('span', { class: 'dlg-choice-text', text: c })));
    choicesEl.append(...choiceBtns);
    paintChoices();
  }

  function finish(value) {
    clearTimeout(timer);
    clearTimeout(armTimer);
    choicesEl.classList.remove('is-arming');
    root.hidden = true;
    root.classList.remove('is-open');
    audio.dialog?.(false); // the score comes back up 350 ms after the box closes
    live.textContent = '';
    const r = resolve;
    resolve = null;
    choices = null;
    choiceBtns = [];
    audio.play(value === -1 ? 'cursor' : 'select');
    r?.(value);
  }

  function advance() {
    if (!resolve) return;
    if (performance.now() - openedAt < 120) return;
    if (shown < full.length) { done(); return; }
    if (page < pages.length - 1) { page++; audio.play('cursor'); showPage(); return; }
    if (choices) { if (performance.now() - choicesAt >= CHOICE_ARM_MS) finish(choice); return; }
    finish(-1);
  }

  // tap anywhere in the prose: finish the line, or advance once. A tap on the
  // prose never commits a choice; choosing is done on the rows themselves.
  box.addEventListener('click', () => {
    if (choices && !choicesEl.hidden) return;
    advance();
  });
  next.addEventListener('click', (e) => { e.stopPropagation(); advance(); });

  // fonts or rotation can change the measure: re-page the line on screen
  let refit = 0;
  const onResize = () => {
    cancelAnimationFrame(refit);
    refit = requestAnimationFrame(() => {
      if (!resolve || root.hidden) return;
      const before = pages.length;
      fitPage();
      if (pages.length !== before) showPage();
      else setBidiText(sizer, full);
    });
  };
  window.addEventListener('resize', onResize);
  document.fonts?.ready?.then(onResize);

  function open(p, speaker, ch = null) {
    if (resolve) finish(-1);
    pages = (Array.isArray(p) ? p : [p]).filter(Boolean);
    page = 0;
    choices = ch;
    choice = 0;
    setBidiText(name, speaker || '');
    name.hidden = !speaker;
    paintFace(speaker);
    root.hidden = false;
    root.classList.add('is-open');
    audio.dialog?.(true); // the score dips −5 dB under the box
    openedAt = performance.now();
    showPage();
    return new Promise((r) => { resolve = r; });
  }

  return {
    get open() { return !!resolve; },
    /** fn(speaker) → look key for portraitCanvas, or null for no bust */
    setPortraitResolver(fn) { if (typeof fn === 'function') lookFor = fn; },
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
        paintChoices();
        // real focus follows the selection (the list is never rebuilt under it)
        choiceBtns[choice]?.focus({ preventScroll: true });
        return true;
      }
      if (c === 'Tab') return false;
      return true; // swallow other keys while talking
    },
  };
}
