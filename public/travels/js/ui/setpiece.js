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
//   run + guards      spec.guards (js/game/stealth.js): guards walk their
//                     rounds with their sight cones drawn on the floor; being
//                     seen is a fail and the retry starts at the door.
//                     spec.beatMs shows the rotation's beat in the HUD;
//                     spec.marker: 'buoy' draws the checkpoints as buoys;
//                     spec.closed(x, y, world): tiles held solid while it runs (doors,
//                     the edge of the play area) — also for bridges / shoot.
//   run + gusts       spec.gusts (js/game/gusts.js, the Caminito): the wind
//                     whistles, then gusts; hold A to clip in (Youssef stands
//                     still, safe); caught on an exposed plank unclipped = a
//                     fail ('blown'), the retry starts on the last anchor.
//   run + flash       spec.flash + spec.dark (the Caves of Hercules): black
//                     but for Youssef's own tile; A or the camera button fires
//                     the flash (r tiles for ms); spec.hazard tiles (tide
//                     pools) are a fail ('fell'), back to the last fork.
//   run + rooms       spec.rooms (js/game/shotclock.js, the arena tunnels):
//                     each room on its own 24-second shot clock, drawn as
//                     red digits in the HUD; switches on the line open the
//                     door, side switches are decoys; the buzzer sends
//                     Youssef back to that room's entry (a fail under the
//                     shared rule). spec.onRoom(i) hears each room cleared.
//   bridges(spec, text)  the Euler canal ring (js/game/euler.js): normal
//                     walking, each bridge rises behind Youssef once crossed;
//                     stranded = a fail, every bridge comes back down.
//   shoot(spec, text) a photo brief (js/game/photo.js). mode 'walk': walk
//                     about, a gold frame shows the shot ahead, A or the
//                     camera button snaps; the sun sinks toward golden hour.
//                     mode 'aim': a telephoto frame moved with the d-pad (or
//                     a tap), the subjects (guards) on their rounds.
//                     → { won, skipped?, fails }
//   ice(spec, text)   a field of sliding ice (js/game/ice.js; the engine does
//                     the sliding on a `slide: true` map). Coming to rest
//                     back on the entry tile, or on a dead rest, is a fail
//                     (same hint / skip rule: the skip walks you across on
//                     a rope); reaching spec.inGoal wins; walking back out
//                     of the room ends it with { won: false, left: true }.
//                     spec = { entry, exit, bounds, inGoal(x, y), dead?, solution? }
//
// Both run with the engine RELEASED from the scene's pause (the player
// is really playing) and resolve when the set piece ends; the calling
// story scene then carries on. main.js wires tick() / arrived() /
// solid() into the engine hooks and walker.
// Text comes from the chapter's data file (data/story/<chapter>.js).
// ═══════════════════════════════════════════════

import { createRun, runTick, runArrive, runReset, runResume, resumePoint, runCovers, runLeft, runHits, canHint, canSkip } from '../game/setpiece.js';
import { scClosed, scLeft, scSeconds, scRoom } from '../game/shotclock.js';
import { gustPhase } from '../game/gusts.js';
import { guardAt, coneTiles, beatOf, sightSolidOf } from '../game/stealth.js';
import { createCrossing, crossArrive, crossReset, isRaised } from '../game/euler.js';
import { contestLight, viewfinder, aimFrame, judgeAny, subjectsAt, GOLDEN } from '../game/photo.js';
import { progress } from '../game/terrain.js';
import { inLight, angleTo, norm, flashReady, flashLight } from '../game/visibility.js';
import { HINT_AFTER, SKIP_AFTER } from '../minigames/frame.js';

const TURN = 1.7; // beam rad / s while a direction is held

export function createSetPieces({ engine, renderer, say, ask, audio, toast, el, flash, held = () => false, reducedMotion = () => false, sweep = null }) {
  let active = null;
  /**
   * Back to a start (a retry, a skip): a short black sweep crosses the frame
   * and Youssef is there when it clears (main.js passes veil.sweep). Already
   * on the tile: no sweep, just the turn.
   */
  // → null when nothing had to move (the caller carries on in the same tick), else a Promise
  function relocate(p, dir, after = null) {
    const go = () => { engine.teleport(p.x, p.y, dir); engine.refreshWalker(); after?.(); };
    const me = engine.player;
    if (!sweep || !me || (me.x === p.x && me.y === p.y)) { go(); return null; }
    return sweep(go);
  }
  const sightSolid = (x, y) => sightSolidOf(engine.world)(x, y);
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
    const r = createRun(spec, { isSolid: sightSolid });
    const a = { kind: 'run', r, spec, T, resolve: null, phase: 'calm', firedAt: null, flashAt: null };
    active = a;
    if (spec.terrain) renderer.setTerrainOverlay({ covers: (x, y) => runCovers(r, x, y), style: spec.terrainStyle || null, color: spec.terrainColor || null });
    if (spec.guards || spec.marker || spec.gusts || r.sc) renderer.setSetPieceOverlay(runOverlay(r));
    const baseVis = renderer.visibility;
    // the dark cave: black but for Youssef's tile, the flash lights r tiles
    const darkVis = () => {
      if (!spec.dark) return;
      const light = a.flashAt ? flashLight(spec.flash, a.firedAt, r.t, a.flashAt.x, a.flashAt.y) : null;
      renderer.setVisibility({ mode: 'dark', density: 1, sight: spec.dark.sight ?? 0.5, fixedSight: true, lights: light ? [light] : [] });
    };
    const fire = () => {
      if (active !== a || !a.resolve || !spec.flash) return;
      if (!flashReady(spec.flash, a.firedAt, r.t)) { audio.play('blip'); return; }
      a.firedAt = r.t;
      a.flashAt = { x: engine.player.x, y: engine.player.y };
      audio.play('shutter');
      flash?.();
      darkVis();
    };
    a.fire = fire;
    if (spec.flash) engine.setControl({ walk: true, press: fire });
    else if (spec.gusts) engine.setControl({ walk: true, press: () => {} }); // A is "clip in", read as held
    const info0 = () => (r.sc ? T.info(r.sc.room, spec.rooms.length, scSeconds(r.sc))
      : T.info ? T.info(r.hits.size, (spec.checkpoints || []).length) : '');
    const restart = (p = spec.start) => relocate(p, p.dir || 'up', () => {
      a.firedAt = null; a.flashAt = null;
      darkVis();
    });
    { const mv = restart(r.sc ? resumePoint(r) : spec.start); if (mv) await mv; }
    hud(true, T.title, info0());
    if (el) el.classList.toggle('is-shotclock', !!r.sc);
    meter(spec.gusts || spec.flash ? 0 : 1);
    let out = { won: true, fails: 0 };
    try {
      for (;;) {
        const ev = await playUntil();
        if (ev.type === 'win') { audio.play('questDone'); out = { won: true, fails: r.fails }; break; }
        const lines = { timeout: T.timeout, blown: T.blown, fell: T.fell, buzzer: T.buzzer }[ev.reason] || T.caught;
        if (ev.reason === 'buzzer') audio.play('horn');
        if (ev.reason === 'blown' || ev.reason === 'fell') { audio.play('splash'); flash?.(); }
        const next = await afterFail(r.fails, T, lines);
        if (next === 'skip') { out = { won: true, skipped: true, fails: r.fails }; break; }
        if (spec.resume === 'checkpoint' && (ev.reason === 'blown' || ev.reason === 'fell')) {
          runResume(r);
          { const mv = restart(resumePoint(r)); if (mv) await mv; }
        } else {
          runReset(r);
          { const mv = restart(r.sc ? resumePoint(r) : spec.start); if (mv) await mv; }
        }
        hud(true, T.title, info0());
      }
    } finally {
      active = null;
      if (spec.flash || spec.gusts) engine.setControl(null);
      if (el) el.classList.remove('is-shotclock');
      if (spec.dark) renderer.setVisibility(baseVis || null);
      renderer.setTerrainOverlay(null);
      renderer.setSetPieceOverlay(null);
      engine.refreshWalker();
      hud(false);
    }
    return out;
  }

  // guards + their cones on the floor, buoys on the checkpoints
  function runOverlay(r) {
    const spec = r.spec;
    return {
      ground(ctx, v, t) {
        if (r.sc) {
          // this room's switches: a floor plate with a lamp, green once pressed;
          // the decoys look the same (that's the point); shut doors glow red
          const room = scRoom(r.sc);
          const plate = (p, on) => {
            const px = p.x * 16, py = p.y * 16;
            ctx.fillStyle = '#2a2e36'; ctx.fillRect(px + 2, py + 2, 12, 12);
            ctx.fillStyle = '#5a606c'; ctx.fillRect(px + 3, py + 3, 10, 10);
            ctx.fillStyle = on ? '#5fe07a' : (Math.sin(t * 6) > 0 ? '#ff5a3c' : '#a8321e');
            ctx.fillRect(px + 6, py + 6, 4, 4);
          };
          (room?.switches || []).forEach((p, i) => plate(p, r.sc.pressed.has(i)));
          (room?.decoys || []).forEach((p) => plate(p, false));
          for (let i = r.sc.room; i < spec.rooms.length; i++) {
            for (const dd of spec.rooms[i].door || []) {
              if (!scClosed(r.sc, dd.x, dd.y)) continue;
              ctx.fillStyle = 'rgba(255,90,60,0.35)'; ctx.fillRect(dd.x * 16, dd.y * 16, 16, 16);
              ctx.fillStyle = '#3a3e48'; ctx.fillRect(dd.x * 16 + 1, dd.y * 16 + 2, 14, 12);
              ctx.fillStyle = '#ff5a3c'; ctx.fillRect(dd.x * 16 + 7, dd.y * 16 + 5, 2, 2);
            }
          }
        }
        if (spec.guards && r.status === 'running') {
          for (const g of spec.guards) {
            for (const c of coneTiles(g, r.t, sightSolid)) {
              if (c.x < v.x0 || c.x > v.x1 || c.y < v.y0 || c.y > v.y1) continue;
              ctx.fillStyle = 'rgba(255,208,64,0.30)';
              ctx.fillRect(c.x * 16, c.y * 16, 16, 16);
              ctx.fillStyle = 'rgba(255,232,140,0.55)';
              ctx.fillRect(c.x * 16 + 7, c.y * 16 + 7, 2, 2);
            }
          }
        }
        if (spec.marker === 'buoy') {
          (spec.checkpoints || []).forEach((c, i) => {
            if (r.hits.has(i)) return;
            const bob = Math.round(Math.sin(t * 3 + i) * 1);
            const px = c.x * 16, py = c.y * 16 + bob;
            ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fillRect(px + 2, py + 13, 12, 1);
            ctx.fillStyle = '#e83c3c'; ctx.fillRect(px + 4, py + 5, 8, 8);
            ctx.fillStyle = '#f4f4f4'; ctx.fillRect(px + 4, py + 8, 8, 2);
            ctx.fillStyle = '#ff8a8a'; ctx.fillRect(px + 5, py + 5, 2, 2);
            ctx.fillStyle = '#3a3a48'; ctx.fillRect(px + 7, py + 1, 2, 4);
            ctx.fillStyle = '#ffe48a'; ctx.fillRect(px + 7, py, 2, 1);
          });
        }
        if (spec.gusts) {
          // the bolted anchor ledges: a steel ring on the rock, gold once reached
          (spec.checkpoints || []).forEach((c, i) => {
            const px = c.x * 16, py = c.y * 16;
            ctx.fillStyle = r.hits.has(i) ? '#f2c23e' : '#c8ccd4';
            ctx.fillRect(px + 6, py + 1, 4, 1); ctx.fillRect(px + 5, py + 2, 1, 3); ctx.fillRect(px + 10, py + 2, 1, 3); ctx.fillRect(px + 6, py + 5, 4, 1);
          });
          // clipped in: the lanyard from the harness up to the cable
          if (r.clipped) {
            const p = engine.player;
            ctx.fillStyle = '#f2c23e';
            ctx.fillRect(p.x * 16 + 11, p.y * 16 - 6, 1, 10);
            ctx.fillRect(p.x * 16 + 10, p.y * 16 - 7, 3, 2);
          }
        }
      },
      figures() {
        if (!spec.guards) return [];
        return spec.guards.map((g) => { const a = guardAt(g, r.t); return { look: g.look || 'guard', dir: a.dir, x: a.fx, y: a.fy }; });
      },
      top(ctx, v, t) {
        if (!spec.gusts || r.status !== 'running') return;
        const ph = gustPhase(spec.gusts, r.t);
        if (ph === 'calm') return;
        // wind streaks across the screen: a few on the whistle, a gale in the gust
        const n = ph === 'gust' ? 16 : 5;
        const still = reducedMotion();
        ctx.fillStyle = ph === 'gust' ? 'rgba(240,248,255,0.55)' : 'rgba(240,248,255,0.28)';
        for (let i = 0; i < n; i++) {
          const yy = v.oy + ((i * 53) % Math.max(1, v.h));
          const speed = ph === 'gust' ? 420 : 160;
          const xx = v.ox + ((i * 97 + (still ? 0 : t * speed)) % (v.w + 60)) - 30;
          ctx.fillRect(Math.round(xx), Math.round(yy), ph === 'gust' ? 26 : 14, 1);
        }
        if (ph === 'gust') { ctx.fillStyle = 'rgba(200,220,240,0.10)'; ctx.fillRect(v.ox, v.oy, v.w, v.h); }
      },
    };
  }

  // ── the Euler canal ring ──
  async function bridges(spec, T) {
    const st = createCrossing(spec.graph);
    const b = { kind: 'bridges', st, spec, T, fails: 0, resolve: null };
    active = b;
    const total = spec.graph.bridges.length;
    const restart = () => relocate(spec.start, spec.start.dir || 'up');
    renderer.setSetPieceOverlay({
      ground(ctx, v, t) {
        spec.graph.bridges.forEach((br, i) => {
          if (!st.used.has(i)) {
            // a lowered bridge still to cross: a soft gold pulse on the planks
            const a = 0.18 + 0.14 * Math.sin(t * 4 + i);
            ctx.fillStyle = `rgba(255,214,90,${a.toFixed(3)})`;
            ctx.fillRect(br.x * 16 + 1, br.y * 16 + 1, 14, 14);
            return;
          }
          if (v.map === 'dream_amsterdam') {
            const x = br.x * 16, y = br.y * 16;
            ctx.fillStyle = '#262337'; ctx.fillRect(x, y, 16, 16);
            for (let n = 1; n < 16; n += 4) {
              ctx.fillStyle = '#544357'; ctx.fillRect(x + 1, y + n, 14, 2);
              ctx.fillStyle = '#ecd9b0'; ctx.fillRect(x + 7, y + n, 2, 2);
            }
            return;
          }
          // raised: canal water under it, the deck tipped up on its hinge
          const px = br.x * 16, py = br.y * 16;
          ctx.fillStyle = '#2f6fb8'; ctx.fillRect(px, py, 16, 16);
          ctx.fillStyle = 'rgba(140,200,240,0.55)'; ctx.fillRect(px + 3, py + 10, 6, 1);
          ctx.fillStyle = '#5a3a1e'; ctx.fillRect(px + 2, py - 10, 12, 14);
          ctx.fillStyle = '#8a5a2e'; ctx.fillRect(px + 3, py - 9, 10, 12);
          ctx.fillStyle = '#c8283c'; ctx.fillRect(px + 3, py - 9, 10, 2);
          ctx.fillStyle = '#f4f4f4'; ctx.fillRect(px + 5, py - 9, 2, 2); ctx.fillRect(px + 9, py - 9, 2, 2);
          ctx.fillStyle = '#2a2a34'; ctx.fillRect(px + 1, py + 3, 14, 1);
        });
      },
    });
    { const mv = restart(); if (mv) await mv; }
    hud(true, T.title, T.info(0, total));
    meter(0);
    let out = { won: true, fails: 0 };
    try {
      for (;;) {
        const ev = await playUntil();
        if (ev.type === 'win') { audio.play('questDone'); out = { won: true, fails: b.fails }; break; }
        b.fails++;
        const next = await afterFail(b.fails, T, T.stuck);
        if (next === 'skip') { out = { won: true, skipped: true, fails: b.fails }; break; }
        crossReset(st);
        { const mv = restart(); if (mv) await mv; }
        hud(true, T.title, T.info(0, total));
        meter(0);
      }
    } finally {
      active = null;
      renderer.setSetPieceOverlay(null);
      engine.refreshWalker();
      hud(false);
    }
    return out;
  }

  // ── a field of sliding ice ──
  async function ice(spec, T) {
    const dead = new Set((spec.dead || []).map((p) => `${p.x},${p.y}`));
    const a = { kind: 'ice', spec, T, fails: 0, resolve: null, moved: false, dead };
    active = a;
    const e0 = spec.entry;
    const restart = () => relocate(e0, e0.dir || 'up', () => { a.moved = false; });
    if (engine.player.x !== e0.x || engine.player.y !== e0.y) { const mv = restart(); if (mv) await mv; }
    const info0 = T.info ? T.info(spec.index + 1, spec.total || 1) : '';
    hud(true, T.title, info0);
    meter(0);
    // the hint names the first push (the solver's first move)
    const TT = spec.solution?.length && T.hintMove ? { ...T, hint: [...[].concat(T.hint || []), T.hintMove(spec.solution[0])] } : T;
    let out = { won: true, fails: 0 };
    try {
      for (;;) {
        const ev = await playUntil();
        if (ev.type === 'win') { audio.play('questDone'); meter(1); out = { won: true, fails: a.fails }; break; }
        if (ev.type === 'leave') { out = { won: false, left: true, fails: a.fails }; break; }
        a.fails++;
        const next = await afterFail(a.fails, TT, ev.reason === 'stuck' ? T.stuck : T.back);
        if (next === 'skip') {
          const x = spec.exit;
          { const mv = relocate(x, x.dir || 'up'); if (mv) await mv; }
          out = { won: true, skipped: true, fails: a.fails };
          break;
        }
        { const mv = restart(); if (mv) await mv; }
        hud(true, T.title, info0);
      }
    } finally {
      active = null;
      engine.refreshWalker();
      hud(false);
    }
    return out;
  }

  // ── a photo brief ──
  async function shoot(spec, T) {
    const s = {
      kind: 'shoot', spec, T, fails: 0, resolve: null, t: 0, light: spec.lightFrom || 0,
      left: spec.briefs.slice(), aim: { ...(spec.aim || { x: 0, y: 0 }) }, held: 0, golden: false, hinted: false, offered: false,
    };
    active = s;
    const subjects = () => subjectsAt(spec, s.t);
    const frame = () => {
      if (spec.mode === 'aim') return aimFrame(s.aim.x, s.aim.y, spec.frame);
      const p = engine.player;
      return viewfinder(p.x, p.y, p.dir, spec.frame);
    };
    const info = () => (T.info ? T.info(s.left.length) : '');
    const focusAim = () => engine.setFocus({ px: s.aim.x * 16 + 8, py: s.aim.y * 16 + 8 });
    const control = spec.mode === 'aim'
      ? {
        tick(held, dt) {
          if (!held) { s.held = 0; return; }
          s.held -= dt;
          if (s.held > 0) return;
          s.held = 0.14;
          const d = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[held.dir];
          const b = spec.bounds;
          s.aim.x = Math.max(b.x0, Math.min(b.x1, s.aim.x + d[0]));
          s.aim.y = Math.max(b.y0, Math.min(b.y1, s.aim.y + d[1]));
          focusAim();
          audio.play('cursor');
        },
        press: () => snap(),
        tap(tx, ty) {
          const b = spec.bounds;
          s.aim.x = Math.max(b.x0, Math.min(b.x1, tx)); s.aim.y = Math.max(b.y0, Math.min(b.y1, ty));
          focusAim(); audio.play('cursor');
        },
      }
      : { walk: true, press: () => snap() };

    async function snap() {
      if (active !== s || !s.resolve) return;
      audio.play('shutter');
      flash?.();
      engine.showEmote?.('camera', 0.6);
      const r = judgeAny(frame(), subjects(), s.left, { light: s.light });
      if (r.ok) {
        s.left = s.left.filter((b) => b !== r.brief);
        audio.play('select');
        if (!s.left.length) { finish({ type: 'win' }); return; }
        pop(T.got?.[r.brief.id] || info(), info());
        return;
      }
      s.fails++;
      pop(T.reasons?.[r.reason] || T.reasons?.empty || '', info());
      // the shared rule, without stopping the clock for long
      if (s.fails >= SKIP_AFTER && !s.offered) { s.offered = true; finish({ type: 'offer' }); }
      else if (s.fails >= HINT_AFTER && !s.hinted && T.hint) { s.hinted = true; finish({ type: 'hint' }); }
    }
    s.snap = snap;

    renderer.setSetPieceOverlay({
      ground(ctx) {
        if (active !== s) return;
        const f = frame();
        const x = f.x0 * 16, y = f.y0 * 16, w = (f.x1 - f.x0 + 1) * 16, h = (f.y1 - f.y0 + 1) * 16;
        ctx.fillStyle = 'rgba(255,228,138,0.10)'; ctx.fillRect(x, y, w, h);
        ctx.fillStyle = s.golden ? '#ffbf32' : '#ffe48a';
        const L = 6;
        for (const [cx, cy, sx, sy] of [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + h, 1, -1], [x + w, y + h, -1, -1]]) {
          if (s.golden) ctx.fillRect(cx - sx * 4, cy - sy * 4, 2, 2);
          ctx.fillRect(sx > 0 ? cx : cx - L, sy > 0 ? cy : cy - 2, L, 2);
          ctx.fillRect(sx > 0 ? cx : cx - 2, sy > 0 ? cy : cy - L, 2, L);
        }
      },
      figures() {
        if (!spec.guards) return [];
        return spec.guards.map((g) => { const a = guardAt(g, s.t); return { look: g.look || 'guard', dir: a.dir, x: a.fx, y: a.fy }; });
      },
      top(ctx, v) {
        if (!spec.sunMs || s.light <= 0.02) return;
        ctx.fillStyle = `rgba(255,140,50,${(s.light * 0.22).toFixed(3)})`;
        ctx.fillRect(v.ox, v.oy, v.w, v.h);
      },
    });
    const begin = () => {
      s.t = 0; s.light = spec.lightFrom || 0; s.golden = false;
      s.aim = { ...(spec.aim || { x: 0, y: 0 }) };
      const rest = () => {
        if (spec.mode === 'aim') focusAim();
        engine.setControl(control);
        hud(true, T.title, info());
        meter(1);
      };
      const mv = spec.start ? relocate(spec.start, spec.start.dir || 'down') : null;
      if (!mv) { rest(); return null; }
      return mv.then(rest);
    };
    { const mv = begin(); if (mv) await mv; }
    let out = { won: true, fails: 0 };
    try {
      for (;;) {
        const ev = await playUntil();
        if (ev.type === 'win') { audio.play('questDone'); out = { won: true, fails: s.fails }; break; }
        engine.setControl(null);
        if (ev.type === 'hint') {
          await say(T.hint);
          engine.setControl(control);
          continue;
        }
        if (ev.type === 'offer') {
          audio.play('bump');
          const c = await ask(T.skipAsk, [T.retry, T.skip]);
          if (c === 1) { if (T.skipLines) await say(T.skipLines); out = { won: true, skipped: true, fails: s.fails }; break; }
          engine.setControl(control);
          continue;
        }
        // the sun set / the time ran out: a fail under the shared rule
        s.fails++;
        const next = await afterFail(s.fails, T, T.timeout);
        if (next === 'skip') { out = { won: true, skipped: true, fails: s.fails }; break; }
        { const mv = begin(); if (mv) await mv; }
      }
    } finally {
      active = null;
      engine.setControl(null);
      engine.setFocus(null);
      renderer.setSetPieceOverlay(null);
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
    bridges,
    shoot,
    ice,
    /** The camera button during a photo brief: take the shot. */
    snap() { if (active?.kind === 'shoot') active.snap(); else if (active?.kind === 'run' && active.fire) active.fire(); },
    get active() { return active; },
    /** Engine tick: advance the clock while the game is free. */
    tick(dt, busy) {
      const a = active;
      if (!a || busy || !a.resolve) return;
      if (a.kind === 'run') {
        const p = engine.player;
        if (a.spec.gusts) {
          a.r.clipped = !!held() && !p.moving;
          const ph = gustPhase(a.spec.gusts, a.r.t + dt * 1000);
          if (ph !== a.phase) {
            a.phase = ph;
            if (ph === 'warn') audio.play('whistle');
            if (ph === 'gust') audio.play('gust');
            if (a.T.wind && info && !el.classList.contains('is-pop')) info.textContent = a.T.wind[ph] || '';
          }
          meter(ph === 'gust' ? 1 : ph === 'warn' ? 0.6 : 0.1);
        }
        if (a.spec.dark && a.firedAt != null) {
          const on = !!flashLight(a.spec.flash, a.firedAt, a.r.t + dt * 1000, 0, 0);
          if (on !== a.lit) { a.lit = on; renderer.setVisibility({ mode: 'dark', density: 1, sight: a.spec.dark.sight ?? 0.5, fixedSight: true, lights: on ? [flashLight(a.spec.flash, a.firedAt, a.r.t, a.flashAt.x, a.flashAt.y)] : [] }); }
          meter(on ? 1 : 0);
        }
        const ev = runTick(a.r, dt * 1000, { x: p.x, y: p.y });
        const left = runLeft(a.r);
        if (a.r.sc) {
          const room = scRoom(a.r.sc);
          meter(scLeft(a.r.sc) / (room?.ms || 24000));
          const sec = scSeconds(a.r.sc);
          if (sec !== a.sec) {
            a.sec = sec;
            if (sec <= 5 && sec > 0 && a.r.status === 'running') audio.play('tick');
            if (info && !el.classList.contains('is-pop')) info.textContent = a.T.info(a.r.sc.room, a.spec.rooms.length, sec);
            el?.classList.toggle('is-late', sec <= 5);
          }
        } else if (left !== null) meter(left / a.spec.timeMs);
        else if (a.spec.terrain) meter(1 - progress(a.spec.terrain, a.r.t));
        if (a.spec.beatMs && info) {
          const beat = beatOf(a.r.t, a.spec.beatMs);
          if (beat !== a.beat) { a.beat = beat; if (!el.classList.contains('is-pop')) info.textContent = a.T.info(beat); meter(1 - (beat - 1) / 4); }
        }
        if (ev) finish(ev);
      } else if (a.kind === 'shoot') {
        a.t += dt * 1000;
        if (a.spec.sunMs) {
          a.light = contestLight(a.light, (a.spec.lightFrom || 0) + a.t / a.spec.sunMs, a.left, dt * 1000);
          meter(1 - a.light);
          if (!a.golden && a.light >= GOLDEN) { a.golden = true; if (a.T.golden) pop(a.T.golden, a.T.info ? a.T.info(a.left.length) : ''); }
          if (a.light >= 1) finish({ type: 'fail', reason: 'timeout' });
        } else if (a.spec.timeMs) {
          meter(1 - a.t / a.spec.timeMs);
          if (a.t >= a.spec.timeMs) finish({ type: 'fail', reason: 'timeout' });
        }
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
      if (a?.kind === 'bridges') {
        if (!a.resolve) return true;
        const ev = crossArrive(a.st, x, y);
        if (ev?.type === 'cross') {
          audio.play('select');
          meter(ev.n / ev.total);
          pop(a.T.checkpoint(ev.n, ev.total), a.T.info(ev.n, ev.total));
          engine.refreshWalker();
        } else if (ev) { if (ev.type === 'fail') meter(ev.n / ev.total); finish(ev); }
        return true;
      }
      if (a?.kind === 'shoot') return true; // a photo brief owns the walk: no scenes, no wildlife
      if (a?.kind === 'ice') {
        // the engine only reports where a slide comes to rest
        if (!a.resolve) return true;
        const sp = a.spec, b = sp.bounds;
        if (sp.inGoal(x, y)) { finish({ type: 'win' }); return true; }
        const atEntry = x === sp.entry.x && y === sp.entry.y;
        if (atEntry) { if (a.moved) finish({ type: 'fail', reason: 'back' }); return true; }
        if (x < b.x0 || x > b.x1 || y < b.y0 || y > b.y1) { finish({ type: 'leave' }); return false; }
        a.moved = true;
        meter(0.5);
        if (a.dead.has(`${x},${y}`)) finish({ type: 'fail', reason: 'stuck' });
        return true;
      }
      if (!a || a.kind !== 'run') return false;
      if (!a.resolve) return true;
      const ev = runArrive(a.r, x, y);
      if (a.r.sc && ev && ev.type !== 'win' && ev.type !== 'fail') {
        const now = a.T.info(a.r.sc.room, a.spec.rooms.length, scSeconds(a.r.sc));
        if (ev.type === 'switch') { audio.play('select'); pop(a.T.switchOn(ev.n, ev.total), now); }
        else if (ev.type === 'decoy') { audio.play('bump'); pop(a.T.decoy, now); }
        else if (ev.type === 'room') { audio.play('whistle'); a.sec = null; pop(a.T.room(ev.index, a.spec.rooms.length), now); a.spec.onRoom?.(ev.index); }
        engine.refreshWalker();
        return true;
      }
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
      if (!a) return false;
      const w = engine.world;
      if (a.kind === 'bridges') return isRaised(a.st, x, y) || !!a.spec.closed?.(x, y, w);
      if (a.kind === 'shoot') return !!a.spec.closed?.(x, y, w);
      if (a.kind === 'run' && a.spec.gusts && a.r.clipped) return true; // clipped in: no walking
      if (a.kind === 'run' && a.r.sc && scClosed(a.r.sc, x, y)) return true;
      return a.kind === 'run' && (runCovers(a.r, x, y) || !!a.spec.closed?.(x, y, w));
    },
    hits: () => (active?.kind === 'run' ? runHits(active.r) : 0),
    canHint: () => (active?.kind === 'run' ? canHint(active.r) : false),
    canSkip: () => (active?.kind === 'run' ? canSkip(active.r) : false),
  };
}
