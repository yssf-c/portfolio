// ═══════════════════════════════════════════════
// CREDITS + THE FINAL CARD (Epilogue) — DOM overlays.
//
//   createCredits({ audio, reducedMotion })
//     .roll(reel, { title }) → Promise   plays the reel (js/game/credits.js
//        buildReel): one framed picture at a time — a postcard, a fridge
//        magnet, or a title card — with its credit line underneath. Each
//        frame holds ~3.4 s (A / Enter / a tap moves on sooner). A picture
//        that fails to load turns into its title card: never an empty frame.
//     .card(text) → Promise   black screen, one line, fades in; the next
//        press (or tap) closes it
// Both trap focus while open and respect prefers-reduced-motion (no fades).
// .open is true while either is up (main.js mode() reads it).
// ═══════════════════════════════════════════════

const HOLD_MS = 3400;
const FADE_MS = 700;

export function createCredits({ audio = null, reducedMotion = () => false } = {}) {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  let showing = 0; // the reel or the card is up: main.js mode() → 'credits' (no walking underneath)

  function overlay(cls, label) {
    const root = document.createElement('div');
    root.className = cls;
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-label', label);
    root.tabIndex = -1;
    document.body.append(root);
    return root;
  }

  /** Resolves on the next A / Enter / Space / tap (or after `ms`, if given). */
  function nextPress(root, ms = 0) {
    return new Promise((resolve) => {
      let t = 0;
      const done = () => { clearTimeout(t); root.removeEventListener('pointerup', onTap); window.removeEventListener('keydown', onKey, true); resolve(); };
      const onTap = (e) => { e.preventDefault(); done(); };
      const onKey = (e) => {
        if (!['Enter', ' ', 'z', 'Z', 'x', 'X', 'Escape'].includes(e.key)) return;
        e.preventDefault(); e.stopPropagation(); done();
      };
      root.addEventListener('pointerup', onTap);
      window.addEventListener('keydown', onKey, true);
      if (ms > 0) t = setTimeout(done, ms);
    });
  }

  function frameNode(f) {
    const box = document.createElement('figure');
    box.className = `credits__frame is-${f.kind}`;
    const card = () => {
      box.className = 'credits__frame is-card';
      box.replaceChildren();
      const t = document.createElement('p');
      t.className = 'credits__cardtext px';
      t.textContent = f.title || '';
      box.append(t);
    };
    if (f.src) {
      const img = document.createElement('img');
      img.className = 'credits__img';
      img.alt = f.title || '';
      img.decoding = 'async';
      img.addEventListener('error', card, { once: true });
      img.src = f.src;
      box.append(img);
      if (f.title) {
        const cap = document.createElement('figcaption');
        cap.className = 'credits__cap';
        cap.textContent = f.title;
        box.append(cap);
      }
    } else card();
    return box;
  }

  async function roll(reel, { title = '', onFirstFrame = null } = {}) {
    showing++;
    const root = overlay('credits', title || 'Credits');
    const stage = document.createElement('div');
    stage.className = 'credits__stage';
    const line = document.createElement('p');
    line.className = 'credits__line px';
    line.setAttribute('aria-live', 'polite');
    root.append(stage, line);
    void root.offsetWidth;
    root.classList.add('is-on');
    root.focus({ preventScroll: true });
    const still = reducedMotion();
    try {
      await sleep(still ? 0 : FADE_MS);
      for (const f of reel.length ? reel : [{ kind: 'card', src: null, title: title || '', line: '' }]) {
        const node = frameNode(f);
        stage.replaceChildren(node);
        line.textContent = f.line || '';
        if (onFirstFrame) { const go = onFirstFrame; onFirstFrame = null; try { go(); } catch { /* music never stops the reel */ } }
        if (!still) { node.classList.add('is-in'); line.classList.remove('is-in'); void line.offsetWidth; line.classList.add('is-in'); }
        await nextPress(root, HOLD_MS);
        if (!still) { node.classList.add('is-out'); await sleep(260); }
      }
      root.classList.remove('is-on');
      await sleep(still ? 0 : FADE_MS);
    } finally {
      root.remove();
      showing--;
    }
  }

  async function card(text) {
    showing++;
    const root = overlay('final-card', text);
    const p = document.createElement('p');
    p.className = 'final-card__text';
    p.textContent = text;
    root.append(p);
    void root.offsetWidth;
    root.classList.add('is-on');
    root.focus({ preventScroll: true });
    try {
      await sleep(reducedMotion() ? 300 : 2600);
      await nextPress(root);
      root.classList.remove('is-on');
      root.classList.add('is-off');
      await sleep(reducedMotion() ? 0 : 1400);
    } finally {
      root.remove();
      showing--;
    }
  }

  return { roll, card, get open() { return showing > 0; } };
}
