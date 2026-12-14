// ═══════════════════════════════════════════════
// FLY — HM02 swoop transition for fast travel,
// ferry crossings, road trips and (Chapter 4) the
// coastal train: vehicle 'plane' | 'boat' | 'car' | 'train'.
// ═══════════════════════════════════════════════

import { el, clear } from './dom.js';
import { makeCar, makeTrain } from '../game/sprites.js';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * @param {HTMLElement} root
 * @param {HTMLCanvasElement} planeCanvas  sprite for vehicle 'plane' (and 'boat')
 * @param {object} audio
 * @param {{ car?: HTMLCanvasElement }} [opts]  optional car sprite (built lazily with makeCar() otherwise)
 */
export function createFly(root, planeCanvas, audio, { car = null } = {}) {
  root.hidden = true;
  let busy = false;
  let carCanvas = car;
  let trainCanvas = null;
  const reduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  return {
    get busy() { return busy; },
    async run(label, mid, { sound = 'fly', vehicle = 'plane' } = {}) {
      if (busy) return;
      busy = true;
      clear(root);
      const rail = vehicle === 'train';
      const road = vehicle === 'car' || rail;
      if (vehicle === 'car' && !carCanvas) carCanvas = makeCar();
      if (rail && !trainCanvas) trainCanvas = makeTrain();
      const src = rail ? trainCanvas : road ? carCanvas : planeCanvas;
      const sprite = src.cloneNode(false);
      sprite.getContext('2d').drawImage(src, 0, 0);
      sprite.className = `fly-plane ${vehicle === 'boat' ? 'is-boat' : rail ? 'is-car is-train' : road ? 'is-car' : ''}`;
      const scenery = road
        ? el('div', { class: 'fly-road', 'aria-hidden': 'true' }, el('i'), el('i'), el('i'))
        : el('div', { class: 'fly-clouds', 'aria-hidden': 'true' }, el('i'), el('i'), el('i'));
      root.append(
        scenery,
        sprite,
        el('div', { class: 'fly-label', role: 'status', text: label }),
      );
      root.className = `fly ${vehicle === 'boat' ? 'is-sea' : rail ? 'is-road is-rail' : road ? 'is-road' : ''}`;
      root.hidden = false;
      audio.play(sound);
      audio.transit?.(true); // the score fades down 350 ms in transit
      const fast = reduced();
      requestAnimationFrame(() => root.classList.add('is-out'));
      await wait(fast ? 150 : 900);
      try { await mid(); } catch { /* keep going */ }
      root.classList.add('is-in');
      audio.play('land');
      audio.transit?.(false); // the arrival: the destination's A, tune first, backing rising 500 ms
      await wait(fast ? 150 : 520);
      root.hidden = true;
      root.className = 'fly';
      busy = false;
    },
  };
}
