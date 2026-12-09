// ═══════════════════════════════════════════════
// FLY — HM02 swoop transition for fast travel and
// ferry crossings.
// ═══════════════════════════════════════════════

import { el, clear } from './dom.js';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export function createFly(root, planeCanvas, audio) {
  root.hidden = true;
  let busy = false;
  const reduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  return {
    get busy() { return busy; },
    async run(label, mid, { sound = 'fly', vehicle = 'plane' } = {}) {
      if (busy) return;
      busy = true;
      clear(root);
      const plane = planeCanvas.cloneNode(false);
      plane.getContext('2d').drawImage(planeCanvas, 0, 0);
      plane.className = `fly-plane ${vehicle === 'boat' ? 'is-boat' : ''}`;
      root.append(
        el('div', { class: 'fly-clouds', 'aria-hidden': 'true' }, el('i'), el('i'), el('i')),
        plane,
        el('div', { class: 'fly-label', role: 'status', text: label }),
      );
      root.className = `fly ${vehicle === 'boat' ? 'is-sea' : ''}`;
      root.hidden = false;
      audio.play(sound);
      const fast = reduced();
      requestAnimationFrame(() => root.classList.add('is-out'));
      await wait(fast ? 150 : 900);
      try { await mid(); } catch { /* keep going */ }
      root.classList.add('is-in');
      audio.play('land');
      await wait(fast ? 150 : 520);
      root.hidden = true;
      root.className = 'fly';
      busy = false;
    },
  };
}
