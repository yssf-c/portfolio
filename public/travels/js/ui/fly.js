// ═══════════════════════════════════════════════
// FLY — HM02 animated pixel travel theater for fast travel,
// ferry crossings, road trips and (Chapter 4) the
// coastal train: vehicle 'plane' | 'boat' | 'car' | 'train'.
// ═══════════════════════════════════════════════

import { el, clear } from './dom.js';
import { makeCar, makeTrain } from '../game/sprites.js';
import { CUT_W, CUT_H, drawTravelSceneFrame } from '../game/pixelart/cutscenes.js';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const FPS_MS = 55; // ~18 FPS authentic GBA pixel travel cadence (no second rAF loop)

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
    /**
     * The theater: the scene fades in over the world (0.38 s), plays, mid()
     * moves Youssef, then the scene fades out over the new place (0.5 s).
     * onReveal() runs the moment the new place starts to show (main.js: the
     * zone banner, an establishing shot's first frame is already set by mid).
     */
    async run(label, mid, { sound = 'fly', vehicle = 'plane', onReveal = null } = {}) {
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

      // Crisp animated 240×150 Style A pixel travel canvas
      const scene = el('canvas', {
        class: 'fly-scene',
        width: CUT_W,
        height: CUT_H,
        'aria-hidden': 'true',
      });
      const sctx = scene.getContext?.('2d');
      if (sctx) {
        sctx.imageSmoothingEnabled = false;
        drawTravelSceneFrame(sctx, 0, vehicle);
      }

      root.append(
        scene,
        scenery,
        sprite,
        el('div', { class: 'fly-label', role: 'status', text: label }),
      );
      root.className = `fly has-pixel-scene ${vehicle === 'boat' ? 'is-sea' : rail ? 'is-road is-rail' : road ? 'is-road' : ''}`;
      root.hidden = false;
      audio.play(sound);
      audio.transit?.(true); // the score fades down 350 ms in transit
      const fast = reduced();
      const started = performance.now();
      let timer = null;
      if (sctx && !fast) {
        timer = setInterval(() => {
          drawTravelSceneFrame(sctx, (performance.now() - started) / 1000, vehicle);
        }, FPS_MS);
      }
      requestAnimationFrame(() => root.classList.add('is-out'));
      await wait(fast ? 160 : 1150);
      try { await mid(); } catch { /* keep going */ }
      root.classList.add('is-in');
      try { onReveal?.(); } catch { /* the landing goes on */ }
      audio.play('land');
      audio.transit?.(false); // the arrival: the destination's A, tune first, backing rising 500 ms
      await wait(fast ? 160 : 580);
      if (timer) { clearInterval(timer); timer = null; }
      root.hidden = true;
      root.className = 'fly';
      busy = false;
    },
  };
}
