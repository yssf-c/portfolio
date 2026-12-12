// ═══════════════════════════════════════════════
// SET PIECES (browser side) — plays the pure set-piece
// systems on the live map:
//
//   run(spec, text)   a timed run (js/game/setpiece.js): normal walking,
//                     a clock / tide meter in the HUD, timed terrain drawn
//                     by the renderer and solid to the walker, checkpoints.
//                     Fails retry from spec.start; the shared rule offers a
//                     hint after 2 fails and a skip after 3.
//                     → { won: true, skipped?: true, fails }
//   beam(spec, text)  steer a light (js/game/visibility.js) with left /
//                     right (or tap to aim) and press A to signal what it
//                     shows. Signalling a decoy or running out of time is a
//                     fail (same hint / skip rule). → { won, skipped?, fails }
//
// Both run with the engine RELEASED from the scene's pause (the player
// is really playing) and resolve when the set piece ends; the calling
// story scene then carries on. main.js wires tick() / arrived() /
// solid() into the engine hooks and walker.
// Text comes from the chapter's data file (data/story/<chapter>.js).
// ═══════════════════════════════════════════════

import { createRun, runTick, runArrive, runReset, runCovers, runLeft, runHits, canHint, canSkip } from '../game/setpiece.js';
import { progress } from '../game/terrain.js';
import { inLight, angleTo, norm } from '../game/visibility.js';
import { HINT_AFTER, SKIP_AFTER } from '../minigames/frame.js';

const TURN = 1.7; // beam rad / s while a direction is held

export function createSetPieces({ engine, renderer, say, ask, audio, toast, el }) {
  let active = null;
  const title = el?.querySelector('.sp-title');
  const bar = el?.querySelector('.sp-meter i');
  const info = el?.querySelector('.sp-info');

  function hud(on, t = '', i = '') {
    if (!el) return;
    el.hidden = !on;
    el.classList.remove('is-pop');
    if (title) title.textContent = t;
    if (info) info.textContent = i;
  }
  // Feedback goes in the set-piece panel itself (a toast would sit on top of it)
  let popTimer = 0;
  const pop = (text, restore = '') => {
    if (!el || !info) return;
    info.textContent = text;
    el.classList.remove('is-pop'); void el.offsetWidth; el.classList.add('is-pop');
    clearTimeout(popTimer);
    if (restore) popTimer = setTimeout(() => { if (active) info.textContent = restore; }, 1400);
  };
  const meter = (k) => { if (bar) bar.style.width = `${Math.round(Math.max(0, Math.min(1, k)) * 100)}%`; };

  /** Wait for the set piece to end while the player plays. */
  const playUntil = () => engine.release(() => new Promise((resolve) => { active.resolve = resolve; }));
  const finish = (ev) => {
    const a = active;
    if (!a || !a.resolve) return;
    const r = a.resolve;
    a.resolve = null;
    r(ev);
  };

  async function afterFail(fails, T, reasonLines) {
    audio.play('bump');
    await say(reasonLines);
    if (fails >= SKIP_AFTER) {
      const c = await ask(T.skipAsk, [T.retry, T.skip]);
      if (c === 1) { if (T.skipLines) await say(T.skipLines); return 'skip'; }
    } else if (fails >= HINT_AFTER && T.hint) await say(T.hint);
    return 'retry';
  }

  // ── timed run ──
  async function run(spec, T) {
    const r = createRun(spec);
    active = { kind: 'run', r, spec, T, resolve: null };
    if (spec.terrain) renderer.setTerrainOverlay({ covers: (x, y) => runCovers(r, x, y) });
    const restart = () => {
      const s = spec.start;
      engine.teleport(s.x, s.y, s.dir || 'up');
      engine.refreshWalker();
    };
    restart();
    hud(true, T.title, T.info ? T.info(0, (spec.checkpoints || []).length) : '');
    meter(1);
    let out = { won: true, fails: 0 };
    try {
      for (;;) {
        const ev = await playUntil();
        if (ev.type === 'win') { audio.play('questDone'); out = { won: true, fails: r.fails }; break; }
        const next = await afterFail(r.fails, T, ev.reason === 'timeout' ? T.timeout : T.caught);
        if (next === 'skip') { out = { won: true, skipped: true, fails: r.fails }; break; }
        runReset(r);
        restart();
        hud(true, T.title, T.info ? T.info(0, (spec.checkpoints || []).length) : '');
      }
    } finally {
      active = null;
      renderer.setTerrainOverlay(null);
      engine.refreshWalker();
      hud(false);
    }
    return out;
  }

  // ── steered beam ──
  async function beam(spec, T) {
    const light = { ...spec.light, spin: 0 };
    const base = renderer.visibility;
    const others = (base?.lights || []).filter((l) => l.id !== light.id);
    renderer.setVisibility({ ...(base || { mode: 'fog', density: 0.9 }), lights: [...others, light] });
    const b = { kind: 'beam', light, spec, T, t: 0, fails: 0, resolve: null };
    active = b;
    const focus = { px: spec.focus.x * 16, py: spec.focus.y * 16 };
    engine.setFocus(focus);
    const signal = () => {
      if (!active || active !== b || !b.resolve) return;
      const hit = spec.spots.find((s) => inLight(light, s.x, s.y));
      if (!hit) { audio.play('bump'); if (el) pop(T.nothing, T.info || ''); else toast?.('🔦', T.nothing); return; }
      finish(hit.figure ? { type: 'win', spot: hit } : { type: 'fail', reason: 'decoy', spot: hit });
    };
    engine.setControl({
      tick(held, dt) {
        if (!held) return;
        const d = held.dir === 'left' || held.dir === 'up' ? -1 : 1;
        light.angle = norm(light.angle + d * TURN * dt);
      },
      press: signal,
      tap(tx, ty) { light.angle = angleTo(light.x, light.y, tx, ty); audio.play('cursor'); },
    });
    hud(true, T.title, T.info || '');
    meter(1);
    let out = { won: true, fails: 0 };
    try {
      for (;;) {
        b.t = 0;
        const ev = await playUntil();
        if (ev.type === 'win') { audio.play('questDone'); out = { won: true, fails: b.fails }; break; }
        b.fails++;
        const lines = ev.reason === 'timeout' ? T.timeout : (T.decoy?.[ev.spot?.id] || T.decoy?.default || T.timeout);
        engine.setControl(null);
        const next = await afterFail(b.fails, T, lines);
        if (next === 'skip') { out = { won: true, skipped: true, fails: b.fails }; break; }
        engine.setControl({
          tick(held, dt) { if (held) light.angle = norm(light.angle + (held.dir === 'left' || held.dir === 'up' ? -1 : 1) * TURN * dt); },
          press: signal,
          tap(tx, ty) { light.angle = angleTo(light.x, light.y, tx, ty); audio.play('cursor'); },
        });
      }
    } finally {
      active = null;
      engine.setControl(null);
      engine.setFocus(null);
      renderer.setVisibility(base || null);
      hud(false);
    }
    return out;
  }

  return {
    run,
    beam,
    get active() { return active; },
    /** Engine tick: advance the clock while the game is free. */
    tick(dt, busy) {
      const a = active;
      if (!a || busy || !a.resolve) return;
      if (a.kind === 'run') {
        const p = engine.player;
        const ev = runTick(a.r, dt * 1000, { x: p.x, y: p.y });
        const left = runLeft(a.r);
        if (left !== null) meter(left / a.spec.timeMs);
        else if (a.spec.terrain) meter(1 - progress(a.spec.terrain, a.r.t));
        if (ev) finish(ev);
      } else if (a.kind === 'beam') {
        a.t += dt * 1000;
        if (a.spec.timeMs) {
          meter(1 - a.t / a.spec.timeMs);
          if (a.t >= a.spec.timeMs) finish({ type: 'fail', reason: 'timeout' });
        }
      }
    },
    /** A landed step. true = the set piece owns this step (no story triggers). */
    arrived(x, y) {
      const a = active;
      if (!a || a.kind !== 'run') return false;
      if (!a.resolve) return true;
      const ev = runArrive(a.r, x, y);
      if (ev?.type === 'checkpoint') {
        audio.play('select');
        const now = a.T.info ? a.T.info(ev.n, ev.total) : '';
        if (a.T.checkpoint && el) pop(a.T.checkpoint(ev.n, ev.total, ev.index), now);
        else if (a.T.checkpoint) toast?.('✓', a.T.checkpoint(ev.n, ev.total, ev.index));
        else if (now) pop(now);
      } else if (ev) finish(ev);
      return true;
    },
    /** Walker: tiles the set piece's terrain covers are solid. */
    solid(x, y) {
      const a = active;
      return !!a && a.kind === 'run' && runCovers(a.r, x, y);
    },
    hits: () => (active?.kind === 'run' ? runHits(active.r) : 0),
    canHint: () => (active?.kind === 'run' ? canHint(active.r) : false),
    canSkip: () => (active?.kind === 'run' ? canSkip(active.r) : false),
  };
}
