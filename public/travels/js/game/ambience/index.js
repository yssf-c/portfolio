// ═══════════════════════════════════════════════
// AMBIENCE — the world between the story beats.
//   soundscape  a quiet Web Audio bed per place, under the score
//   footsteps   the step sound follows the ground (audio.setStepSurface)
//   life        birds, gulls, ripples, chimney smoke, leaves, night windows
//   linger      five scenic spots that answer 20 s of standing still
//
// main.js wires it once: decor → renderer (composeDecor), frame(now) from
// the engine's onFrame. Per frame it only moves a few pooled birds and
// draws them; where Youssef is (bed, water near) is worked out when his
// tile changes, and the sound is steered four times a second.
// ═══════════════════════════════════════════════

import { G } from '../tiles.js';
import { BEDS, TRAM_TOWNS, bedFor, surfaceFor, lifeAllowed } from './beds.js';
import { createSoundscape } from './soundscape.js';
import { createLife } from './life.js';
import { createLinger } from './linger.js';

const CONTROL_S = 0.25;
// the linger camera leans toward the view, never away from Youssef: half the
// way, at most `max` tiles (he stays well inside a phone's frame)
const lean = (d, max) => Math.max(-max, Math.min(max, Math.round(d / 2)));

/**
 * @param {object} o
 * @param {object} o.audio        js/game/audio.js
 * @param {object} o.particles    the shared particle pool
 * @param {object} o.renderer
 * @param {() => object} o.engine  the engine (a getter: it is made after the decor)
 * @param {() => boolean} o.reducedMotion
 * @param {() => boolean} o.free   true when nothing owns the frame (no scene, menu, dialogue)
 * @param {() => boolean} [o.held] any direction / button held
 */
export function createAmbience({ audio, particles, renderer, engine: getEngine, reducedMotion = () => false, free = () => true, held = () => false }) {
  const sound = createSoundscape();
  const life = createLife({ particles, sound: (name) => audio.play(name, 300), cry: () => sound.cry() });
  let engine = null;
  const env = { bed: 'forest', night: 0, rain: 0, wind: 0, deep: 0, shallow: 0, mood: 'off', dialog: false, linger: false, tram: false };
  const lifeEnv = { bed: 'forest', birdy: 0, gulls: false, night: 0, rain: 0, wind: 0, reduced: false, running: false, view: null, world: null, player: null, occupied: null };
  const lingerArgs = { mapId: 'world', player: null, free: true, held: false };
  let last = -1, ctl = 0, tileKey = -1, mapRef = null;
  // our camera glide: 0 none · 1 ours, gliding · 2 replaced by a scene's own
  // pan / focus (then the scene owns the camera: no glide back) · 3 arrived,
  // holding `heldAt` (ours only while the engine still holds that same focus)
  let pan = 0, panSeq = 0, heldAt = null;

  const occupied = (x, y) => !!engine?.entityAt?.(x, y);
  lifeEnv.occupied = occupied;

  const linger = createLinger({
    begin(spot) {
      env.linger = true;
      audio.linger?.(true);
      const p = engine.player, reduced = reducedMotion();
      if (!reduced && engine.panTo) {
        const seq = ++panSeq;
        pan = 1;
        engine.panTo(p.x + lean(spot.look.x - p.x, 3), p.y + lean(spot.look.y - p.y, 2), { ms: 3200, ease: 'inOut' })
          .then((ok) => {
            if (seq !== panSeq || pan !== 1) return;
            if (ok) { pan = 3; heldAt = engine.focusRef ?? null; } else pan = 2;
          });
      }
      const day = renderer.night < 0.5 && (renderer.atmosphere?.rain || 0) < 0.3;
      if (!day || !lifeAllowed('perch', reduced)) return;
      if (spot.reward === 'perch') life.perch(spot.bird, p, { count: 1, onHead: true });
      else if (spot.reward === 'walkup') life.perch(spot.bird, p, { count: spot.count || 1 });
      else if (spot.reward === 'flyby') life.gullPass(renderer.view(), engine.world, true, 2);
    },
    end(spot, { moved }) {
      env.linger = false;
      audio.linger?.(false);
      life.unperch(engine.player);
      // glide back only from our own shot: a scene that has since taken the
      // camera (a pan under way, or a focus of its own) keeps it
      const ours = pan === 1 || (pan === 3 && !engine.panning && (engine.focusRef ?? null) === heldAt);
      if (ours) engine.panTo?.(null, { ms: moved ? 500 : 700 });
      pan = 0; panSeq++; heldAt = null;
    },
  });

  // where Youssef stands: the bed, a tram line, how much water is near
  function locate(world, p) {
    const isWorld = world.id === 'world';
    const town = isWorld ? world.townAt?.(p.x, p.y)?.id || null : null;
    const region = isWorld ? world.regionAt?.(p.x, p.y) || null : world.region || null;
    env.bed = bedFor({ map: world.id, interior: !!world.interior, town, region });
    env.tram = TRAM_TOWNS.has(isWorld ? town : world.id);
    let deep = 0, shallow = 0, n = 0;
    for (let dy = -5; dy <= 5; dy += 2) {
      for (let dx = -7; dx <= 7; dx += 2) {
        const x = p.x + dx, y = p.y + dy;
        if (!world.inBounds(x, y) && !world.sky) continue;
        const w = 1 / (1 + (dx * dx + dy * dy) / 16);
        n += w;
        const g = world.groundAt(x, y);
        if (g === G.DEEP) deep += w;
        else if (g === G.WATER || g === G.WATERFALL) shallow += w;
      }
    }
    env.deep = n ? Math.min(1, (deep / n) * 2.5) : 0;
    env.shallow = n ? Math.min(1, (shallow / n) * 3) : 0;
    const b = BEDS[env.bed] || BEDS.silent;
    lifeEnv.bed = env.bed; lifeEnv.birdy = b.birds || 0; lifeEnv.gulls = !!b.gulls;
  }

  const api = {
    /** Every rendered frame (main.js onFrame). */
    frame(now) {
      if (!engine) { engine = getEngine?.() || null; if (!engine) return; }
      const dt = last < 0 ? 0 : Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      const world = engine.world, p = engine.player;
      if (!world || !p) return;
      if (world !== mapRef) {
        if (linger.active) { audio.linger?.(false); env.linger = false; pan = 0; panSeq++; }
        mapRef = world; tileKey = -1; linger.reset(); life.clear();
      }
      const key = p.y * world.w + p.x;
      if (key !== tileKey) { tileKey = key; locate(world, p); }
      const atmo = renderer.atmosphere;
      env.night = renderer.night || 0;
      env.rain = atmo?.rain || 0;
      env.wind = atmo?.wind || 0;
      // the small life
      lifeEnv.night = env.night; lifeEnv.rain = env.rain; lifeEnv.wind = env.wind === 0 ? 0.25 : env.wind;
      lifeEnv.reduced = reducedMotion();
      lifeEnv.running = !!(p.moving && p.running);
      lifeEnv.view = renderer.view();
      lifeEnv.world = world; lifeEnv.player = p;
      life.update(dt, lifeEnv);
      // standing still at a scenic spot
      lingerArgs.mapId = world.id; lingerArgs.player = p;
      lingerArgs.free = !engine.paused && free();
      lingerArgs.held = held();
      linger.tick(dt, lingerArgs);
      // the bed, a few times a second
      ctl -= dt;
      if (ctl <= 0) {
        ctl = CONTROL_S;
        env.mood = audio.mood || 'off';
        env.dialog = !!audio.dialogOpen;
        sound.update(audio.ambient?.() || null, env);
      }
    },
    /** The renderer's decor layers (composeDecor with the others). */
    decor: {
      ground(g) { life.ground(g); },
      air(g) { life.air(g); },
    },
    /** Debug: what is playing and living here. */
    get state() {
      return { bed: env.bed, mood: env.mood, deep: +env.deep.toFixed(2), shallow: +env.shallow.toFixed(2), tram: env.tram, linger: linger.active?.id || null, still: +linger.still.toFixed(1), life: life.counts, sound: sound.state };
    },
    life, sound, linger,
  };

  // the night windows live inside the renderer's own window pass
  renderer.setWindowLife?.(life.windowLife);

  // footsteps follow the ground under Youssef
  audio.setStepSurface?.(() => {
    const e = engine;
    if (!e?.world) return null;
    const p = e.player;
    return surfaceFor(e.world.groundAt(p.x, p.y), p.surfing);
  });

  try {
    const q = globalThis.location?.search || '';
    // a read-only handle for the dev tools (?debug): look, don't touch
    if (/[?&]debug\b/.test(q)) globalThis.__ambience = Object.freeze({ env, linger, get life() { return life; } });
  } catch { /* no location (tests) */ }
  return api;
}
