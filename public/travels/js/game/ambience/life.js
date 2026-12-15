// ═══════════════════════════════════════════════
// LIFE — small things that live in the world (js/game/ambience/index.js
// drives it; the renderer draws it through the decor slot):
//   birds    land in little flocks, peck and hop, and scatter when Youssef
//            comes near (sparrows · city pigeons · gulls on the sand ·
//            alpine choughs up high); one may perch on him at a linger spot
//   gulls    glide over open water by day, now and then with a cry
//   ripples  a fish rising: rings spreading on water
//   smoke    chimney smoke from the clapboard houses (shared particle pool)
//   leaves   a leaf now and then from an oak or a maple (shared pool)
//   windows  at night a few lit windows live: a TV's blue flicker, a fire's
//            warm one, a light that goes off for a while
// Every pool is fixed (LIFE_CAPS) and filled once: nothing is allocated
// per frame. Everything that moves is off with prefers-reduced-motion.
// Art is drawn on the 32×32-per-tile grid: one art pixel = 0.5 world px.
// ═══════════════════════════════════════════════

import { G, O } from '../tiles.js';
import { LIFE_CAPS, PERCH_GROUND, birdFor, lifeAllowed } from './beds.js';

const TILE = 16;
const U = 0.5; // one art pixel in world px
const rnd = (a, b) => a + Math.random() * (b - a);
const snap = (v) => Math.round(v * 2) / 2;

// bird states
const OFF = 0, ARRIVE = 1, GROUND = 2, LEAVE = 3, PERCH = 4;

// palette per kind: body, dark (cap / tail / wings), light (belly), beak, legs, wing tips
const PAL = {
  sparrow: ['#9a7048', '#5e4028', '#dcc49a', '#3a2a1a', '#6a4a30', '#5e4028'],
  pigeon: ['#9aa2b2', '#646c7c', '#cdd3dc', '#3a3e48', '#d07070', '#4a5060'],
  gull: ['#f6f6f2', '#a8b0ba', '#ffffff', '#f2c23e', '#e8a848', '#2a2c34'],
  chough: ['#34374a', '#1c1e28', '#4c5168', '#f6cc3a', '#e0483a', '#1c1e28'],
};
const SIZE = { sparrow: 0, pigeon: 1, gull: 1, chough: 1 }; // 0 small, 1 large
const LEAF = ['#5f9a3c', '#7eb04a', '#a8b83c', '#c89a3a'];
const MAPLE_LEAF = ['#d8462a', '#e8742a', '#c8301e', '#f2a03a'];
const OLIVE_LEAF = ['#8a9a6a', '#a6b086', '#6e7e52'];
const SHADOW = 'rgba(16,22,36,0.18)';
const RIPPLE = '#e8f6ff';
const TV = '#7f9cff', FIRE = '#ffa860', DARK = '#161c2a';

export function createLife({ particles, sound = () => {}, cry = () => {} } = {}) {
  const birds = Array.from({ length: LIFE_CAPS.birds }, () => ({
    state: OFF, kind: 'sparrow', x: 0, y: 0, z: 0, sx: 0, sy: 0, sz: 0, t: 0, dur: 1, vx: 0, vy: 0, vz: 0,
    face: 1, peck: 0, peckT: 0, hop: 0, hopT: 0, flock: 0, tame: false, ox: 0, oy: 0, perchOn: false, px0: 0, py0: 0,
  }));
  const gulls = Array.from({ length: LIFE_CAPS.gulls }, () => ({ on: false, x: 0, y: 0, vx: 0, ph: 0, flap: 0, flapT: 0 }));
  const ripples = Array.from({ length: LIFE_CAPS.ripples }, () => ({ on: false, x: 0, y: 0, t: 0, life: 1 }));
  let flockId = 0;
  let birdT = 2, gullT = 4, rippleT = 1, smokeT = 0, leafT = 1;
  let lastFlutter = -9, clock = 0;
  let perchFlock = -1;
  let ci = 0; // chimney round-robin
  // per-map chimney list (built once per map)
  const chimneyCache = new WeakMap();
  // per-window hashes (built once per window list)
  let winList = null, winHash = null;
  let reduced = false, night = 0, worldRef = null;
  let lastPX = 0, lastPY = 0, playerMoved = false;

  const freeBird = () => { for (let i = 0; i < birds.length; i++) if (birds[i].state === OFF) return birds[i]; return null; };
  const activeBirds = () => { let c = 0; for (let i = 0; i < birds.length; i++) if (birds[i].state !== OFF) c++; return c; };

  function launch(b, tx, ty, side, delay) {
    b.x = tx; b.y = ty; b.z = 0;
    b.sx = tx + side * rnd(70, 110); b.sy = ty - rnd(18, 40); b.sz = rnd(40, 64);
    b.state = ARRIVE; b.t = -delay; b.dur = rnd(1.3, 1.9);
    b.face = side > 0 ? -1 : 1;
    b.peckT = rnd(0.4, 1.6); b.peck = 0; b.hopT = rnd(1.5, 4); b.hop = 0;
  }

  /** A flock of `count` lands around world px (cx, cy). */
  function landFlock(kind, cx, cy, count, tame = false) {
    flockId++;
    const side = Math.random() < 0.5 ? -1 : 1;
    let n = 0;
    for (let i = 0; i < count; i++) {
      const b = freeBird();
      if (!b) break;
      b.kind = kind; b.flock = flockId; b.tame = tame;
      launch(b, snap(cx + (i === 0 ? 0 : rnd(-9, 9))), snap(cy + (i === 0 ? 0 : rnd(-4, 4))), side, i * rnd(0.12, 0.3));
      n++;
    }
    return n ? flockId : -1;
  }

  function scatter(flock, px) {
    let any = false;
    for (let i = 0; i < birds.length; i++) {
      const b = birds[i];
      if (b.flock !== flock || b.state === OFF || b.state === LEAVE) continue;
      if (b.state === ARRIVE) { b.x = b.ox; b.y = b.oy; } // from where it is in the air
      const away = (b.x - px) >= 0 ? 1 : -1;
      b.state = LEAVE; b.t = -rnd(0, 0.15); b.perchOn = false;
      b.vx = away * rnd(45, 72); b.vy = rnd(-26, 4); b.vz = rnd(34, 52);
      b.face = away;
      any = true;
    }
    if (any && clock - lastFlutter > 0.4) { lastFlutter = clock; sound('flutter'); }
  }

  function chimneys(world) {
    let list = chimneyCache.get(world);
    if (list) return list;
    list = [];
    for (const b of world.buildings || []) {
      if (b.style !== 'na') continue; // the clapboard house has the brick chimney (pixelart/buildings.js)
      const seed = (b.x * 73856093) ^ (b.y * 19349663);
      if ((seed & 3) === 0) continue; // not every house has the fire lit
      list.push({ x: (b.x + b.w) * TILE - 7.5, y: b.y * TILE + 1 });
    }
    chimneyCache.set(world, list);
    return list;
  }

  const inView = (v, x, y, m) => x > v.x - m && x < v.x + v.w + m && y > v.y - m && y < v.y + v.h + m;

  function trySpawnBirds(env, v, world, player) {
    if (activeBirds() > LIFE_CAPS.birds - 1) return;
    // a few random tiles in view, at least 5 tiles from Youssef, not under a person
    for (let k = 0; k < 8; k++) {
      const tx = Math.floor((v.x + 16 + Math.random() * (v.w - 32)) / TILE);
      const ty = Math.floor((v.y + 24 + Math.random() * (v.h - 40)) / TILE);
      if (!world.inBounds?.(tx, ty)) continue;
      const dx = tx - player.x, dy = ty - player.y;
      if (dx * dx + dy * dy < 25) continue;
      const g = world.groundAt(tx, ty);
      if (!PERCH_GROUND.has(g) || world.objectAt(tx, ty) || world.isSolid?.(tx, ty)) continue;
      if (env.occupied?.(tx, ty)) continue;
      const kind = birdFor(env.bed, g);
      const count = kind === 'gull' ? 1 + (Math.random() < 0.4 ? 1 : 0) : 1 + ((Math.random() * 3) | 0);
      landFlock(kind, tx * TILE + rnd(4, 12), ty * TILE + rnd(8, 14), count);
      return;
    }
  }

  function waterAt(world, x, y) {
    const g = world.groundAt(Math.floor(x / TILE), Math.floor(y / TILE));
    return g === G.WATER || g === G.DEEP;
  }

  const api = {
    /**
     * Step the world's small life (once per frame, after the engine).
     * env: { bed, birdy (0..1), gulls (bool), night, rain, wind, reduced,
     *   running, view (renderer.view()), world, player, occupied(x,y) }
     */
    update(dt, env) {
      clock += dt;
      reduced = !!env.reduced; night = env.night || 0;
      const v = env.view, world = env.world, p = env.player;
      if (world !== worldRef) { worldRef = world; api.clear(); }
      const ppx = p.px + 8, ppy = p.py + 12;
      playerMoved = Math.abs(p.px - lastPX) + Math.abs(p.py - lastPY) > 0.01;
      lastPX = p.px; lastPY = p.py;
      const day = night < 0.5;
      const motion = lifeAllowed('birds', reduced);

      // ── birds ──
      for (let i = 0; i < birds.length; i++) {
        const b = birds[i];
        if (b.state === OFF) continue;
        b.t += dt;
        if (b.t < 0) continue;
        if (b.state === ARRIVE) {
          const k = Math.min(1, b.t / b.dur), e = 1 - (1 - k) * (1 - k);
          b.ox = b.sx + (b.x - b.sx) * e; b.oy = b.sy + (b.y - b.sy) * e;
          b.z = b.sz * (1 - k) * (1 - k);
          if (b.perchOn) { b.x = ppx + b.px0; b.y = p.py + b.py0; }
          if (k >= 1) { b.state = b.perchOn ? PERCH : GROUND; b.z = 0; b.t = 0; }
        } else if (b.state === GROUND || b.state === PERCH) {
          b.peckT -= dt;
          if (b.peck > 0) b.peck -= dt;
          else if (b.peckT <= 0) { b.peck = b.state === PERCH ? 0.18 : 0.24; b.peckT = rnd(0.6, 2.4); }
          b.hopT -= dt;
          if (b.hop > 0) { b.hop -= dt; b.z = Math.sin((1 - b.hop / 0.16) * Math.PI) * 1.5; if (b.hop <= 0) b.z = 0; }
          else if (b.hopT <= 0) {
            b.hopT = rnd(1.4, 4.2);
            if (Math.random() < 0.35) b.face = -b.face;
            if (b.state === GROUND) { b.hop = 0.16; b.x = snap(b.x + b.face * rnd(1, 3)); }
          }
          if (b.state === PERCH) { b.x = ppx + b.px0; b.y = p.py + b.py0; if (playerMoved) scatter(b.flock, ppx - b.face); }
          else {
            // Youssef comes near (a perched flock waits for him to move)
            const dx = b.x - ppx, dy = b.y - ppy, r = env.running ? 58 : 38;
            if ((!b.tame || playerMoved) && dx * dx + dy * dy < r * r) scatter(b.flock, ppx);
            else if (!inView(v, b.x, b.y, 56)) b.state = OFF;
          }
        } else if (b.state === LEAVE) {
          b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.vz += 12 * dt;
          if (!inView(v, b.x, b.y - b.z, 40) || b.z > 160) b.state = OFF;
        }
      }
      birdT -= dt;
      if (birdT <= 0) {
        birdT = rnd(3.5, 8);
        if (motion && day && (env.rain || 0) < 0.3 && (env.birdy || 0) > 0.05 && Math.random() < 0.35 + env.birdy * 0.6) trySpawnBirds(env, v, world, p);
      }
      // reduced motion: no birds at all; dusk: the flocks fly off for the night
      if (!motion) { for (let i = 0; i < birds.length; i++) birds[i].state = OFF; }
      else if (!day) { for (let i = 0; i < birds.length; i++) { const b = birds[i]; if (b.state === GROUND && !b.tame) scatter(b.flock, ppx); } }

      // ── gulls over open water ──
      for (let i = 0; i < gulls.length; i++) {
        const g = gulls[i];
        if (!g.on) continue;
        g.x += g.vx * dt; g.ph += dt;
        g.flapT -= dt;
        if (g.flapT <= 0) { g.flap = 0.5; g.flapT = rnd(2.5, 6); }
        if (g.flap > 0) g.flap -= dt;
        if (g.x < v.x - 48 || g.x > v.x + v.w + 48) g.on = false;
      }
      gullT -= dt;
      if (gullT <= 0) {
        gullT = rnd(6, 14);
        if (lifeAllowed('gulls', reduced) && day && env.gulls) api.gullPass(v, world, Math.random() < 0.45);
      }

      // ── fish ripples ──
      for (let i = 0; i < ripples.length; i++) { const r = ripples[i]; if (r.on) { r.t += dt; if (r.t >= r.life) r.on = false; } }
      rippleT -= dt;
      if (rippleT <= 0) {
        rippleT = rnd(0.9, 2.4);
        if (lifeAllowed('ripples', reduced)) {
          for (let k = 0; k < 5; k++) {
            const x = v.x + 8 + Math.random() * (v.w - 16), y = v.y + 8 + Math.random() * (v.h - 16);
            if (!waterAt(world, x, y)) continue;
            const dx = x - ppx, dy = y - ppy;
            if (dx * dx + dy * dy < 24 * 24) continue;
            for (let j = 0; j < ripples.length; j++) {
              const r = ripples[j];
              if (r.on) continue;
              r.on = true; r.x = snap(x); r.y = snap(y); r.t = 0; r.life = rnd(1.3, 1.9);
              break;
            }
            break;
          }
        }
      }

      // ── chimney smoke & falling leaves (the shared particle pool) ──
      smokeT -= dt;
      if (smokeT <= 0) {
        smokeT = 1 / LIFE_CAPS.smokePerSec;
        if (lifeAllowed('smoke', reduced) && !world.interior && particles?.smoke) {
          const list = chimneys(world);
          // one visible chimney per tick, round-robin: a few puffs a second in all
          let tries = list.length;
          while (tries-- > 0) {
            ci = (ci + 1) % list.length;
            const c = list[ci];
            if (inView(v, c.x, c.y, 24)) { particles.smoke(c.x, c.y, env.wind || 0.25); break; }
          }
        }
      }
      leafT -= dt;
      if (leafT <= 0) {
        leafT = 1 / LIFE_CAPS.leavesPerSec * rnd(0.7, 1.6);
        if (lifeAllowed('leaves', reduced) && particles?.petal) {
          for (let k = 0; k < 4; k++) {
            const tx = Math.floor((v.x + Math.random() * v.w) / TILE), ty = Math.floor((v.y + Math.random() * v.h) / TILE);
            const o = world.objectAt(tx, ty);
            const cols = o === O.OAK ? LEAF : o === O.MAPLE ? MAPLE_LEAF : o === O.OLIVE ? OLIVE_LEAF : null;
            if (!cols) continue;
            particles.petal(tx * TILE + rnd(3, 13), ty * TILE - rnd(4, 12), cols);
            break;
          }
        }
      }
    },

    /** One or two gulls glide across the view over its water (ask=true: one cries). */
    gullPass(v, world, withCry = false, count = 1) {
      for (let n = 0; n < count; n++) {
        let wy = -1;
        for (let k = 0; k < 6 && wy < 0; k++) {
          const x = v.x + Math.random() * v.w, y = v.y + 16 + Math.random() * (v.h - 32);
          if (waterAt(world, x, y)) wy = y;
        }
        if (wy < 0) return false;
        let g = null;
        for (let i = 0; i < gulls.length && !g; i++) if (!gulls[i].on) g = gulls[i];
        if (!g) return false;
        const fromLeft = Math.random() < 0.5;
        g.on = true; g.x = fromLeft ? v.x - 30 - n * 26 : v.x + v.w + 30 + n * 26; g.y = wy - 20 + n * 10; g.vx = (fromLeft ? 1 : -1) * rnd(16, 24);
        g.ph = Math.random() * 6; g.flap = 0.6; g.flapT = rnd(1, 3);
      }
      if (withCry) cry();
      return true;
    },

    /**
     * A linger reward: a bird lands on Youssef ('head'), or a small flock
     * lands around him (count > 1). Tame: they stay until he moves.
     */
    perch(kind, player, { count = 1, onHead = false } = {}) {
      if (!lifeAllowed('perch', reduced)) return false;
      flockId++;
      perchFlock = flockId;
      const side = Math.random() < 0.5 ? -1 : 1;
      const ppx = player.px + 8;
      for (let i = 0; i < count; i++) {
        const b = freeBird() || birds[i];
        b.kind = kind; b.flock = flockId; b.tame = true;
        if (onHead && i === 0) {
          b.perchOn = true; b.px0 = side * -1.5; b.py0 = -3;
          launch(b, ppx + b.px0, player.py + b.py0, side, 0);
        } else {
          b.perchOn = false;
          const a = (i / Math.max(1, count)) * Math.PI * 2 + rnd(-0.4, 0.4), d = rnd(14, 24);
          launch(b, snap(ppx + Math.cos(a) * d), snap(player.py + 13 + Math.sin(a) * d * 0.6), side, i * rnd(0.25, 0.5));
        }
      }
      return true;
    },
    /** The linger is over: perched birds take off (if they haven't already). */
    unperch(player) {
      if (perchFlock >= 0) scatter(perchFlock, player.px + 8);
      for (let i = 0; i < birds.length; i++) { birds[i].perchOn = false; birds[i].tame = false; }
      perchFlock = -1;
    },
    clear() {
      for (let i = 0; i < birds.length; i++) { birds[i].state = OFF; birds[i].perchOn = false; birds[i].tame = false; }
      for (let i = 0; i < gulls.length; i++) gulls[i].on = false;
      for (let i = 0; i < ripples.length; i++) ripples[i].on = false;
      perchFlock = -1;
    },

    // ── drawing (renderer decor layers; world px, ctx already transformed) ──
    ground(g, v) {
      // ripples
      for (let i = 0; i < ripples.length; i++) {
        const r = ripples[i];
        if (!r.on) continue;
        const k = r.t / r.life;
        const a = Math.round(1 + k * 5), b = Math.max(1, Math.round(a * 0.5));
        g.globalAlpha = 0.5 * (1 - k) * (night > 0.5 ? 0.6 : 1);
        g.fillStyle = RIPPLE;
        if (a <= 1) g.fillRect(r.x - U, r.y - U, U * 2, U);
        else {
          g.fillRect(r.x - (a - 1) * U, r.y - b * U, (2 * a - 1) * U, U);
          g.fillRect(r.x - (a - 1) * U, r.y + (b - 1) * U, (2 * a - 1) * U, U);
          g.fillRect(r.x - a * U, r.y - (b - 1) * U, U, (2 * b - 2 || 1) * U);
          g.fillRect(r.x + (a - 1) * U, r.y - (b - 1) * U, U, (2 * b - 2 || 1) * U);
        }
      }
      g.globalAlpha = 1;
      // shadows of everything in the air, then the birds on the ground
      g.fillStyle = SHADOW;
      for (let i = 0; i < birds.length; i++) {
        const b = birds[i];
        if (b.state === OFF || b.t < 0 || b.state === PERCH) continue;
        if (b.z > 3 && b.z < 70) { const x = b.state === ARRIVE ? b.ox : b.x, y = b.state === ARRIVE ? b.oy : b.y; g.fillRect(snap(x) - U * 2, snap(y), U * 4, U); }
      }
      for (let i = 0; i < gulls.length; i++) {
        const q = gulls[i];
        if (q.on) g.fillRect(snap(q.x) - U * 3, snap(q.y + 22), U * 6, U);
      }
      for (let i = 0; i < birds.length; i++) {
        const b = birds[i];
        if (b.state === GROUND && b.t >= 0) drawStanding(g, b);
      }
    },
    air(g, v) {
      for (let i = 0; i < birds.length; i++) {
        const b = birds[i];
        if (b.t < 0) continue;
        if (b.state === ARRIVE) drawFlying(g, b.kind, b.ox, b.oy - b.z, b.face, b.t, b.t > b.dur - 0.35);
        else if (b.state === LEAVE) drawFlying(g, b.kind, b.x, b.y - b.z, b.face, b.t, false);
        else if (b.state === PERCH) drawStanding(g, b);
      }
      for (let i = 0; i < gulls.length; i++) {
        const q = gulls[i];
        if (!q.on) continue;
        drawFlying(g, 'gull', q.x, q.y + Math.sin(q.ph * 1.9) * 2, q.vx > 0 ? 1 : -1, q.ph, q.flap <= 0);
      }
    },
    /** Night windows (over the lighting). `windows` = the renderer's lit-window list. */
    top(g, v, t, windows) {
      if (!windows || night < 0.35 || reduced || worldRef?.interior) return;
      if (windows !== winList) {
        winList = windows;
        winHash = new Float32Array(windows.length);
        for (let i = 0; i < windows.length; i++) winHash[i] = hash01(windows[i].x * 0.37 + windows[i].y * 1.91);
      }
      let shown = 0;
      for (let i = 0; i < windows.length && shown < LIFE_CAPS.windows; i++) {
        const h = winHash[i];
        if (h >= 0.26) continue;
        const w = windows[i];
        if (w.lighthouse || w.x > v.ox + v.w || w.x + w.w < v.ox || w.y > v.oy + v.h || w.y + w.h < v.oy) continue;
        shown++;
        if (h < 0.1) {
          // a TV: cool light that jumps every ~0.2 s
          const k = hash01(i * 7.13 + Math.floor(t * 5.5 + h * 100));
          g.globalCompositeOperation = 'lighter';
          g.globalAlpha = (0.08 + 0.24 * k) * night;
          g.fillStyle = TV;
          g.fillRect(w.x, w.y, w.w, w.h);
        } else if (h < 0.2) {
          // someone turns in for a while (off a third of every ~70 s)
          if (((t / 70 + h * 13) % 1) >= 0.33) continue;
          g.globalCompositeOperation = 'source-over';
          g.globalAlpha = 0.72 * night;
          g.fillStyle = DARK;
          g.fillRect(w.x, w.y, w.w, w.h);
        } else {
          // a fire in the grate
          g.globalCompositeOperation = 'lighter';
          g.globalAlpha = (0.06 + 0.08 * (0.5 + 0.5 * Math.sin(t * 9 + h * 50)) + 0.04 * Math.sin(t * 23 + h * 9)) * night;
          g.fillStyle = FIRE;
          g.fillRect(w.x, w.y, w.w, w.h);
        }
      }
      g.globalCompositeOperation = 'source-over';
      g.globalAlpha = 1;
    },
    /** A flock lands at world px (x, y) now (debug, tests). */
    land(kind, x, y, count = 1) { return landFlock(kind, x, y, count); },
    /** Debug / tests. */
    get counts() {
      let b = 0, q = 0, r = 0;
      for (let i = 0; i < birds.length; i++) if (birds[i].state !== OFF) b++;
      for (let i = 0; i < gulls.length; i++) if (gulls[i].on) q++;
      for (let i = 0; i < ripples.length; i++) if (ripples[i].on) r++;
      return { birds: b, gulls: q, ripples: r };
    },
    get birds() { return birds; },
  };
  return api;
}

function hash01(n) {
  const s = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return s - Math.floor(s);
}

// ── bird art: masks on the art grid (facing right; mirrored at load).
//    B body · D dark (cap, tail, wings) · L light (belly) · K beak · F feet ·
//    X wing tips. A dark-slate outline is added round every mask (Style A).
//    Standing masks sit on their feet (bottom centre); flying ones are centred.
const MASK = {
  smallStand: ['...DB.', 'DBBBBK', '.BLLB.', '..F.F.'],
  smallPeck: ['......', 'DBBBD.', '.BLLBB', '..F.FK'],
  largeStand: ['....BB.', '....BBK', 'DBBBBL.', '.DBBLL.', '...F.F.'],
  largePeck: ['.......', 'D......', '.BBBBB.', '.DBBLBB', '...F.FK'],
  gullStand: ['....BB.', '....BBK', 'XDDDBB.', '.DDBBB.', '...F.F.'],
  gullPeck: ['.......', 'X......', '.DDDBB.', '.DDBBBB', '...F.FK'],
  smallUp: ['D.....D', '.DBBBD.'],
  smallGlide: ['DDBBBDD'],
  smallDown: ['.DBBBD.', 'D.....D'],
  largeUp: ['XD.....DX', '..DBBBD..', '...LLL...'],
  largeGlide: ['XDDBBBDDX', '...LLL...'],
  largeDown: ['..DBBBD..', 'XD.LLL.DX'],
};
const OUTLINE = '#20263a';
const PIX = { B: 0, D: 1, L: 2, K: 3, F: 4, X: 5 };
/** A mask → horizontal runs [x, y, w, colour index (−1 = outline)], outline first; anchored. */
function compile(rows, flip, anchor) {
  const h = rows.length, w = rows[0].length;
  const at = (x, y) => (x >= 0 && y >= 0 && x < w && y < h ? rows[y][flip ? w - 1 - x : x] : '.');
  const ox = -Math.floor(w / 2), oy = anchor === 'feet' ? -h : -Math.floor(h / 2);
  const out = [];
  const run = (cell) => {
    for (let y = -1; y <= h; y++) {
      let x = -1;
      while (x <= w) {
        const c = cell(x, y);
        if (c === null) { x++; continue; }
        let x2 = x + 1;
        while (x2 <= w && cell(x2, y) === c) x2++;
        out.push([x + ox, y + oy, x2 - x, c]);
        x = x2;
      }
    }
  };
  // outline: an empty cell next to a filled one (4-neighbour)
  run((x, y) => (at(x, y) === '.' && (at(x - 1, y) !== '.' || at(x + 1, y) !== '.' || at(x, y - 1) !== '.' || at(x, y + 1) !== '.') ? -1 : null));
  run((x, y) => { const c = at(x, y); return c === '.' ? null : PIX[c]; });
  return out;
}
const ART = {};
for (const [k, rows] of Object.entries(MASK)) {
  const anchor = /Stand|Peck/.test(k) ? 'feet' : 'centre';
  ART[k] = [compile(rows, false, anchor), compile(rows, true, anchor)];
}

function paint(g, runs, pal, x, y) {
  const bx = snap(x), by = snap(y);
  for (let i = 0; i < runs.length; i++) {
    const r = runs[i];
    g.fillStyle = r[3] < 0 ? OUTLINE : pal[r[3]];
    g.fillRect(bx + r[0] * U, by + r[1] * U, r[2] * U, U);
  }
}
function drawStanding(g, b) {
  const big = SIZE[b.kind] || 0;
  const key = b.kind === 'gull' ? (b.peck > 0 ? 'gullPeck' : 'gullStand') : big ? (b.peck > 0 ? 'largePeck' : 'largeStand') : (b.peck > 0 ? 'smallPeck' : 'smallStand');
  paint(g, ART[key][b.face > 0 ? 0 : 1], PAL[b.kind] || PAL.sparrow, b.x, b.y - b.z);
}
const FLAP = ['Up', 'Glide', 'Down', 'Glide'];
function drawFlying(g, kind, x, y, face, t, glide) {
  const big = SIZE[kind] || 0;
  const f = glide ? 'Glide' : FLAP[Math.floor(t * (big ? 7 : 12)) % 4];
  paint(g, ART[(big ? 'large' : 'small') + f][face > 0 ? 0 : 1], PAL[kind] || PAL.sparrow, x, y);
}
