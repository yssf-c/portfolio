// ═══════════════════════════════════════════════
// ENGINE — Game loop + classic grid movement.
// Tile-locked steps with smooth interpolation,
// quick-tap turning, click-to-walk via A*, and
// interaction with whatever Youssef is facing,
// stamina for running, A7III photo spots and
// biome-aware ambient particles.
// ═══════════════════════════════════════════════

import { G, O, TILE } from './tiles.js';
import { findPath } from './pathfinding.js';
import { isRoad } from './abilities.js';
import { createFollower, placeFollower, followStep, followTick, strideFrame } from './follower.js';

export { strideFrame };

const DELTA = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const AUTUMN = ['#d8572a', '#e8a33a', '#b8402a', '#f0c05a'];
const FLIP = { up: 'down', down: 'up', left: 'right', right: 'left' };
// world.invertControls 'y' / 'x': only that axis is flipped (a dream's upside-down canals)
const FLIP_AXIS = { y: { up: 'down', down: 'up' }, x: { left: 'right', right: 'left' } };
const flipDir = (mode, dir) => (mode === true ? FLIP[dir] : FLIP_AXIS[mode]?.[dir] || dir);
const WALK_MS = 150;
const RUN_MS = 90;
const BOOT_WALK_MS = 185; // steady walking-boot pace while the Achilles heals
const BOOT_HINT_MS = 4000; // "can't run in the boot" toast at most this often
const TIRED_RUN_MS = 115; // out of stamina: still faster than walking, never locked
const TURN_MS = 90; // tap shorter than this only turns
const RUN_STAMINA_COST = 0.6;  // per running step
const WALK_RECOVERY = 1.5;     // stamina / second while walking
const IDLE_RECOVERY = 3;       // stamina / second while standing still
const CLICK_MAX_NODES = 24000;  // click-to-walk search budget (big map: stay snappy)
const SLIDE_MS = 70;           // one tile of sliding on ice (maps with slide: true)
const RESUME_GRACE = 0.12;     // s: a direction held through a pause walks on after this
const FADE_S = 0.18;           // people fade in / out when the story adds or removes them
const IDLE_S = 6;              // standing still this long, Youssef starts to blink and look about
const GLANCE_TILES = 2;        // townsfolk this close may glance at Youssef as he passes
const PAN_MS = 900;            // default camera pan
const LOOK_UD = ['left', 'right'];  // an idle glance: each side, then back
const LOOK_LR = ['down'];

/**
 * The time a finished step ran past its end, carried into the next step so
 * a held walk keeps a perfectly even speed across tiles (capped below one
 * whole step: a very long frame never skips a tile).
 */
export function carryOver(over, ms) {
  return over > 0 ? Math.min(over, ms * 0.9) : 0;
}

/** Camera pan easings (k 0..1 → 0..1). */
export const EASE = {
  linear: (k) => k,
  in: (k) => k * k * k,
  out: (k) => 1 - (1 - k) * (1 - k) * (1 - k),
  inOut: (k) => k * k * k * (k * (k * 6 - 15) + 10), // smootherstep: no jolt at either end
};

export function dirTo(fx, fy, tx, ty) {
  if (tx > fx) return 'right';
  if (tx < fx) return 'left';
  if (ty > fy) return 'down';
  return 'up';
}

/** True for things Youssef can talk to / read / board by pressing A. */
export function isInteractive(e) {
  return !!e && (e.type === 'npc' || e.type === 'duelist' || e.type === 'sign' || e.type === 'ferry' || e.type === 'rest'
    || e.type === 'traveller' || e.type === 'prop' || e.type === 'actor' || (e.type === 'building' && (!!e.ref.info || !!e.ref.door)));
}

/**
 * @param {object} opts
 * @param {(now:number, time:number)=>void} [opts.onFrame] runs after every rendered
 *   frame on the engine's single rAF loop (stops while the tab is hidden).
 */
/**
 * walkerFor(world) → { isSolid(x,y), why?(x,y) } decides walkability on a map
 * (abilities + story seals, js/game/abilities.js). Defaults to the map grid.
 */
const ALL_COLLECTED = { has: () => true }; // story mode: no sticker capsules on the map
const NO_IDS = { has: () => false, size: 0 };

/**
 * story (optional): { actors(mapId) → [{ id, x, y, dir, look, name }],
 *   hidden() → Set of world entity ids to hide, stickers() → bool (capsules live) }
 */
export function createEngine({ world, state, renderer, particles, input, audio, hooks, blocked = () => false, onFrame, walkerFor = (w) => w, story = null }) {
  const start = state.data.pos;
  let walk = walkerFor(world);
  const player = {
    x: start.x, y: start.y, dir: start.dir || 'down',
    px: start.x * TILE, py: start.y * TILE,
    moving: false, fromX: 0, fromY: 0, toX: 0, toY: 0, t: 0, dur: WALK_MS,
    frame: 0, parity: false, running: false, sliding: false, hidden: false,
    // a save reloaded on water (SURF): on the board from the first frame, as arrive() / teleport() would
    surfing: world.groundAt(start.x, start.y) === G.WATER,
    alpha: 1,                 // eased toward hidden ? 0 : 1 (cinema shots fade him out and in)
    face: null, blink: false, // idle life (render only): a glance aside, a blink
  };
  // A following partner (js/game/follower.js): walks the tile Youssef just left
  let follower = null;
  let followerFig = null;
  // Per-map actors + fixed ambient emitters, rebuilt by setMap (never per frame)
  let npcs, npcAt, duelists, duelistAt, travellers, travellerAt, actors, actorAt, drawTravellers, hiddenIds;
  const stickersOn = () => !story || story.stickers();
  const bonfires = [];
  const falls = [];
  const whales = [];
  // People fading in / out (story beats add and remove them) and the
  // ghosts of removed ones, drawn until they have faded away
  const fading = [];
  const ghosts = [];
  const visibleAt = (p) => (p.alpha ?? 1) > 0 && (p.ox || 0) > -9000;
  function startFade(p, dir) {
    p.fade = dir;
    if (!fading.includes(p)) fading.push(p);
  }
  function rebuildDraw() {
    drawTravellers = actors.length || ghosts.length ? [...travellers, ...actors, ...ghosts] : travellers;
    if (followerFig) drawTravellers = [...drawTravellers, followerFig];
  }
  // People on the map: world npcs / trainers / travellers the story isn't
  // hiding, plus the story's own actors. Rebuilt on map change and by
  // refreshActors() after story beats (never per frame). With `fade`, who
  // left fades out where they stood and who arrived fades in.
  function loadActors(fade = false) {
    let before = null;
    if (fade && actors) {
      before = new Map();
      for (const list of [npcs, duelists, travellers, actors]) for (const p of list) if (visibleAt(p)) before.set(p.id, p);
      // the old lists' fades carry over to the new people below; ghosts keep fading
      for (let i = fading.length - 1; i >= 0; i--) if (!fading[i].ghost) fading.splice(i, 1);
    } else {
      fading.length = 0; ghosts.length = 0;
    }
    hiddenIds = story ? story.hidden() : NO_IDS;
    const shown = (e) => !hiddenIds.has(e.id);
    npcs = world.npcs.filter(shown).map((n) => ({ ...n, look: n.sprite, baseDir: n.dir, nextTurn: 2 + Math.random() * 4, bob: 0, alpha: 1, glanceAt: 0 }));
    npcAt = new Map(npcs.map((n) => [n.y * world.w + n.x, n]));
    // Duel trainers stand their ground (no idle look-around); they turn to
    // face Youssef when challenged and back to their post afterwards
    duelists = (world.duelists || []).filter(shown).map((d) => ({ ...d, look: d.sprite, baseDir: d.dir, alpha: 1 }));
    duelistAt = new Map(duelists.map((d) => [d.y * world.w + d.x, d]));
    // Route travellers: drawn like duelists, watch the road ahead of them
    travellers = (world.travellers || []).filter(shown).map((t) => ({ ...t, look: t.sprite, baseDir: t.dir, ox: 0, oy: 0, alpha: 1 }));
    travellerAt = new Map(travellers.map((t) => [t.y * world.w + t.x, t]));
    // Story actors keep their own facing and can be walked by scripts (ox/oy)
    const prev = new Map((actors || []).map((a) => [a.id, a]));
    actors = (story ? story.actors(world.id) : []).map((a) => {
      const old = prev.get(a.id);
      return { ...a, look: a.look, dir: old && old.x === a.x && old.y === a.y ? old.dir : a.dir || 'down', baseDir: a.dir || 'down', ox: 0, oy: 0, actor: true, alpha: 1, frame: 0 };
    });
    actorAt = new Map(actors.map((a) => [a.y * world.w + a.x, a]));
    if (before) {
      for (const list of [npcs, duelists, travellers, actors]) for (const p of list) {
        const old = before.get(p.id);
        // still standing where it was seen (a walked actor arrives on its new tile): no fade
        if (old && old.x + (old.ox || 0) === p.x && old.y + (old.oy || 0) === p.y && old.look === p.look) {
          before.delete(p.id);
          if (old.fade) { p.alpha = old.alpha; startFade(p, old.fade); }
          continue;
        }
        p.alpha = 0;
        startFade(p, 1);
      }
      // gone (or moved without a walk): a ghost fades out where it stood
      for (const old of before.values()) {
        const g = { id: old.id, look: old.look, dir: old.dir, x: old.x, y: old.y, ox: old.ox || 0, oy: old.oy || 0, frame: 0, alpha: old.alpha ?? 1, fade: -1, ghost: true };
        ghosts.push(g);
        startFade(g, -1);
      }
    }
    rebuildDraw();
  }
  /** Ease every fading person one frame (no allocation; done ones drop out). */
  function tickFades(dt) {
    let gone = false;
    for (let i = fading.length - 1; i >= 0; i--) {
      const p = fading[i];
      p.alpha = Math.max(0, Math.min(1, (p.alpha ?? 1) + p.fade * dt / FADE_S));
      if (p.fade > 0 ? p.alpha < 1 : p.alpha > 0) continue;
      p.fade = 0;
      fading.splice(i, 1);
      if (p.ghost) { const k = ghosts.indexOf(p); if (k >= 0) { ghosts.splice(k, 1); gone = true; } }
      // a walk with `hide`: gone for good once faded (until refreshActors())
      else if (p.hideAfterFade) { p.hideAfterFade = false; p.ox = -9999; p.oy = -9999; p.alpha = 1; }
    }
    if (gone) rebuildDraw();
  }
  /** What stands on (x, y): a story actor first, then the map (minus hidden people). */
  function entityAt(x, y) {
    const a = actorAt.get(y * world.w + x);
    if (a) return { type: 'actor', ref: a };
    const e = world.entityAt(x, y);
    if (e && (e.type === 'npc' || e.type === 'duelist' || e.type === 'traveller') && hiddenIds.has(e.ref.id)) return null;
    if (e && e.type === 'sticker' && !stickersOn()) return null;
    return e;
  }
  function loadMap() {
    loadActors();
    bonfires.length = 0; falls.length = 0; whales.length = 0;
    for (let y = 0; y < world.h; y++) for (let x = 0; x < world.w; x++) {
      const o = world.objectAt(x, y);
      if (o === O.BONFIRE) bonfires.push({ x, y });
      else if (o === O.WHALE) whales.push({ x, y });
      if (world.groundAt(x, y) === G.WATERFALL && world.groundAt(x, y + 1) !== G.WATERFALL) falls.push({ x, y });
    }
  }
  loadMap();

  let paused = 0;
  let path = null;           // [{x,y}] queued steps
  let pathGoal = null;       // { x, y, interact }
  let marker = null;
  let emote = null;
  let lastBump = 0;
  let turnOrder = -1;
  let lastArrive = -1;
  let raf = 0;
  let last = 0;
  let time = 0;
  let currentZone = null;
  let ambientTimer = 0;
  const rmQuery = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  let running = false;
  let runStep = false;   // the current step is a running one
  let winded = false;    // one-shot "out of breath" hint latch
  let afterStep = null;  // queued action (camera / menu) for when the current step lands
  let lastBootHint = -Infinity; // throttles hooks.bootRun
  let bootAutoHinted = false;   // auto-run users hear it once per boot
  // Chapter 6: a dream lifts the boot (no boot sprite, running allowed); a
  // story pace slows every step (the first walk home); noRun makes the run
  // button do nothing (with hooks.noRun); stepSound replaces the footstep;
  // followerSteps alternates the follower's footsteps (one heavier)
  let dreaming = false, pace = 0, noRun = false, stepSound = null, followerSteps = null, followerStepN = 0;
  let lastNoRun = -Infinity;
  const isBooted = () => !!state.isInjured && !dreaming;
  let look = null;              // region look descriptor (renderer tint)
  let region = null;            // current region id (renderer atmosphere)
  const walks = [];             // scripted actor walks in progress
  let guided = null;            // scripted player walk { steps, done } during story cutscenes
  let control = null;           // set piece steering (a beam): gets the held direction instead of Youssef
                                // ({ walk: true }: Youssef still walks; only A goes to control.press)
  let focus = null;             // camera target other than Youssef ({ px, py }) — set pieces
  let pan = null;               // a directed camera glide (panTo): { sx, sy, px, py, back, t, ms, ease, resolve }
  let freeFor = 0;              // s since the game was last busy (held directions resume after RESUME_GRACE)
  let stepResumed = false;      // the step being tried comes from a press held through a pause
  // Idle life: Youssef blinks and glances about after standing a while
  let idleT = 0, blinkAt = 0, blinkEnd = 0, lookAt = 0, lookStep = -1, lookEnd = 0;
  let lastPrompt = null;
  let lastFocus = null;         // the follow target last frame (a new one is eased, not ridden)
  const promptBox = { x: 0, y: 0, kind: '' }; // interactPrompt() reuses it (runs every frame)
  const reduced = () => !!rmQuery?.matches;

  const busy = () => paused > 0 || blocked();

  async function withPause(fn) {
    paused++;
    path = null; pathGoal = null;
    // held directions wait (they walk on after the pause if still held);
    // a test double without suspend() just forgets them
    if (input.suspend) input.suspend(); else input.clear();
    try { return await fn(); } finally {
      paused = Math.max(0, paused - 1);
    }
  }

  function facingTile() {
    const [dx, dy] = DELTA[player.dir];
    return { x: player.x + dx, y: player.y + dy };
  }

  function stickerAt(x, y) {
    if (!stickersOn()) return null;
    const e = world.entityAt(x, y);
    return e && e.type === 'sticker' && !state.has(e.ref.id) ? e.ref : null;
  }

  function tryStep(dir) {
    player.dir = dir;
    const [dx, dy] = DELTA[dir];
    const nx = player.x + dx, ny = player.y + dy;
    if (walk.isSolid(nx, ny)) {
      const now = performance.now();
      const fresh = now - lastBump > 320;
      if (fresh) { audio.play('bump'); lastBump = now; }
      player.frame = 0;
      // Walking into a door enters; a gate / seal explains itself
      // (a press held through a pause never re-opens a door or a hint on its own)
      if (stepResumed) return false;
      const e = entityAt(nx, ny);
      if (e && e.type === 'building' && e.ref.door && !busy() && !path) { withPause(() => hooks.door?.(e.ref)); return false; }
      if (fresh && !path) {
        const why = walk.why?.(nx, ny);
        if (why && why.kind !== 'solid') hooks.blocked?.(nx, ny, why);
      }
      return false;
    }
    player.moving = true;
    player.fromX = player.x; player.fromY = player.y;
    player.toX = nx; player.toY = ny;
    player.t = 0;
    // The walking boot: no running, no jogging long routes — one steady pace
    const booted = isBooted();
    if (!booted) bootAutoHinted = false;
    else if (player.running) {
      // Holding Shift / B: a gentle hint every few seconds. Auto-run left
      // on: a single hint per boot, not a toast every few steps.
      const auto = !!state.setting('autoRun');
      const now = performance.now();
      if (auto ? !bootAutoHinted : now - lastBootHint > BOOT_HINT_MS) {
        lastBootHint = now;
        bootAutoHinted = true;
        hooks.bootRun?.();
      }
    }
    if (noRun && player.running) {
      const now = performance.now();
      if (now - lastNoRun > BOOT_HINT_MS) { lastNoRun = now; hooks.noRun?.(); }
    }
    const runSpeed = !booted && !noRun && (player.running || (path && path.length > 5));
    let dur = booted ? BOOT_WALK_MS : runSpeed ? RUN_MS : WALK_MS;
    if (pace > 0) dur = pace;
    // Chapter 7's ice: a push off from ice is already a slide
    if (onIce()) { dur = SLIDE_MS; player.sliding = true; }
    // Bicycle: double speed on roads and paths
    if (!booted && state.hasAbility?.('bicycle') && isRoad(world.groundAt(player.x, player.y)) && isRoad(world.groundAt(nx, ny))) dur = Math.round(dur / 2);
    // Only deliberate running (Shift / B / auto-run) costs stamina; long
    // click-to-walk routes still jog for free.
    if (!booted && !dreaming && !noRun && pace <= 0 && player.running && state.drainStamina) {
      const left = state.drainStamina(RUN_STAMINA_COST);
      if (left <= 0) {
        dur = TIRED_RUN_MS;
        if (!winded) { winded = true; hooks.exhausted?.(); }
      }
    }
    runStep = !booted && !noRun && !!player.running;
    player.dur = dur;
    if (follower) {
      followStep(follower, player.x, player.y, dur);
      if (followerSteps) {
        const snd = followerSteps[followerStepN++ % followerSteps.length];
        setTimeout(() => audio.play(snd), Math.round(dur * 0.6));
      }
    }
    player.parity = !player.parity;
    if (runSpeed) particles.dust(player.px + 8, player.py + 15);
    return true;
  }

  /** On a slide map, standing on ice (js/game/ice.js: the same rule, pure). */
  function onIce() { return !!world.slide && world.groundAt(player.x, player.y) === G.ICE; }
  /** Keep sliding one more tile the way Youssef is going (nothing else happens mid-slide). */
  function slideOn() {
    const [dx, dy] = DELTA[player.dir];
    const nx = player.x + dx, ny = player.y + dy;
    if (walk.isSolid(nx, ny)) return false;
    player.moving = true;
    player.fromX = player.x; player.fromY = player.y;
    player.toX = nx; player.toY = ny;
    player.t = 0;
    player.dur = SLIDE_MS;
    player.sliding = true;
    runStep = false;
    if (follower) followStep(follower, player.x, player.y, SLIDE_MS);
    return true;
  }

  function arrive() {
    player.moving = false;
    lastArrive = time;
    player.x = player.toX; player.y = player.toY;
    player.px = player.x * TILE; player.py = player.y * TILE;
    state.setPos(player.x, player.y, player.dir, world.id);
    state.step();
    player.surfing = world.groundAt(player.x, player.y) === G.WATER;
    // Ice: keep going until something solid (or snow) stops the slide
    if (onIce() && !busy() && slideOn()) { path = null; pathGoal = null; return; }
    if (player.sliding) { player.sliding = false; audio.play('bump'); }
    else audio.play(stepSound || 'step');

    // A queued camera / menu press halts the walk right here, so it fires
    // even while an arrow key is still held down
    const queued = afterStep;
    afterStep = null;
    if (queued) { path = null; pathGoal = null; input.clear(); }
    // Nothing may pop up behind an overlay that opened mid-step
    const free = !busy() && !queued;

    const g = world.groundAt(player.x, player.y);
    if (g === G.TALL) {
      particles.leaves(player.px + 8, player.py + 12);
      audio.play('rustle', 60);
      if (free) hooks.grass?.(player.x, player.y);
    } else if (free) {
      hooks.terrain?.(player.x, player.y, g);
    }
    checkZone();
    if (free) glance();
    // Doors (doormats), travellers' line of sight, hidden items, towns…
    if (free) {
      const door = world.doorAt?.(player.x, player.y);
      if (door) { path = null; pathGoal = null; withPause(() => hooks.door?.(door)); return; }
      if (hooks.arrived?.(player.x, player.y)) { path = null; pathGoal = null; return; }
    }
    const s = busy() ? null : stickerAt(player.x, player.y);
    if (s) {
      path = null; pathGoal = null;
      interactWith({ type: 'sticker', ref: s });
      return;
    }
    if (queued) { queued(); return; }
    if (path && path.length === 0) finishPath();
  }

  /** Townsfolk close by sometimes look up as Youssef passes (then go back to their own thing). */
  function glance() {
    for (let i = 0; i < npcs.length; i++) {
      const n = npcs[i];
      const d = Math.abs(n.x - player.x) + Math.abs(n.y - player.y);
      if (d === 0 || d > GLANCE_TILES || time < n.glanceAt) continue;
      n.glanceAt = time + 5 + Math.random() * 4;
      if (Math.random() < 0.55) { n.dir = dirTo(n.x, n.y, player.x, player.y); n.nextTurn = 1.4 + Math.random() * 1.4; }
    }
  }

  function checkZone(force = false) {
    region = world.regionAt ? world.regionAt(player.x, player.y) : (world.region || null);
    const z = world.cityZoneAt(player.x, player.y) || world.regionZoneAt(player.x, player.y);
    const name = z ? z.name : null;
    if (name !== currentZone || force) {
      currentZone = name;
      if (z) hooks.zone?.(z);
    }
  }

  function finishPath() {
    const goal = pathGoal;
    path = null; pathGoal = null;
    if (goal && goal.interact) {
      player.dir = dirTo(player.x, player.y, goal.x, goal.y);
      interact({ facing: true }); // a clicked landmark beats the photo spot under Youssef
    }
  }

  function interactWith(entity) {
    if (!entity) return;
    switch (entity.type) {
      case 'sticker':
        withPause(() => hooks.collect?.(entity.ref));
        break;
      case 'npc': {
        const n = npcAt.get(entity.ref.y * world.w + entity.ref.x);
        if (n) n.dir = dirTo(n.x, n.y, player.x, player.y);
        withPause(() => hooks.npc?.(entity.ref)).finally(() => { if (n) n.nextTurn = 3; });
        break;
      }
      case 'duelist': {
        const d = duelistAt.get(entity.ref.y * world.w + entity.ref.x);
        if (d) d.dir = dirTo(d.x, d.y, player.x, player.y);
        withPause(() => hooks.duelist?.(entity.ref)).finally(() => { if (d) d.dir = d.baseDir; });
        break;
      }
      case 'sign':
        withPause(() => hooks.sign?.(entity.ref));
        break;
      case 'ferry':
        withPause(() => hooks.ferry?.(entity.ref));
        break;
      case 'building':
        if (entity.ref.door) withPause(() => hooks.door?.(entity.ref));
        else if (entity.ref.info) withPause(() => hooks.building?.(entity.ref));
        break;
      case 'rest':
        withPause(() => hooks.rest?.(entity.ref));
        break;
      case 'prop':
        withPause(() => hooks.prop?.(entity.ref));
        break;
      case 'traveller': {
        const t = travellerAt.get(entity.ref.y * world.w + entity.ref.x);
        if (t) t.dir = dirTo(t.x, t.y, player.x, player.y);
        withPause(() => hooks.traveller?.(entity.ref, { talked: true })).finally(() => { if (t) t.dir = t.baseDir; });
        break;
      }
      case 'actor': {
        const a = entity.ref;
        if (!a.still) a.dir = dirTo(a.x, a.y, player.x, player.y);
        withPause(() => hooks.actor?.(a));
        break;
      }
    }
  }

  function interact({ facing = false } = {}) {
    if (busy() || player.moving) return;
    if (control) { control.press?.(); return; }
    // An unsnapped A7III photo spot wins over the landmark it faces — the
    // prompt bubble shows a camera there, so A / Space must take the shot
    const spot = world.photoSpotAt?.(player.x, player.y);
    if (spot && !facing && !state.snappedPhotosSet?.has(spot.id)) { withPause(() => hooks.photoSpot?.(spot)); return; }
    const f = facingTile();
    const e = entityAt(f.x, f.y);
    if (e && (e.type !== 'sticker' || !state.has(e.ref.id))) { interactWith(e); return; }
    // Standing on an uncollected capsule (e.g. after loading a save)
    const here = stickerAt(player.x, player.y);
    if (here) { interactWith({ type: 'sticker', ref: here }); return; }
    // A story spot on the faced tile (a mark on a wall, a clock, a lamp):
    // only when nothing solid answers, so it never steals a landmark's A
    if (!e && hooks.inspectable?.(f.x, f.y)) { withPause(() => hooks.inspect?.(f.x, f.y)); return; }
    // Standing on an already-snapped photo spot with nothing ahead: re-shoot it
    if (spot) withPause(() => hooks.photoSpot?.(spot));
  }

  /** Click/tap-to-walk. Returns true if a route was found. */
  function walkTo(tx, ty) {
    if (busy() || !world.inBounds(tx, ty)) return false;
    if (control && !control.walk) { control.tap?.(tx, ty); return false; }
    // Maps that scramble the controls (Magnetic Hill) are walked step by step
    if (world.noClickWalk) { hooks.noClickWalk?.(); return false; }
    const e = entityAt(tx, ty);
    const interactive = isInteractive(e);
    const solid = walk.isSolid(tx, ty);
    const startX = player.moving ? player.toX : player.x;
    const startY = player.moving ? player.toY : player.y;
    // A slide map: routes never cross ice (it can't be steered); a tap on or
    // from the ice is one push in the tap's main direction
    const grid = world.slide ? { w: walk.w, h: walk.h, isSolid: (x, y) => walk.isSolid(x, y) || world.groundAt(x, y) === G.ICE } : walk;
    let steps;
    if (!solid) steps = findPath(grid, startX, startY, tx, ty, { maxNodes: CLICK_MAX_NODES });
    else steps = findPath(grid, startX, startY, tx, ty, { adjacent: true, maxNodes: CLICK_MAX_NODES });
    if (!steps && world.slide && !player.moving && (tx !== player.x || ty !== player.y)) {
      const dx = tx - player.x, dy = ty - player.y;
      const dir = Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
      marker = { x: tx, y: ty, age: 0, life: 0.8 };
      path = null; pathGoal = null;
      tryStep(dir);
      return true;
    }
    marker = { x: tx, y: ty, age: 0, life: 1.2 };
    if (!steps) {
      emote = { kind: '?', until: time + 0.9 };
      audio.play('bump');
      return false;
    }
    audio.play('cursor');
    path = steps;
    pathGoal = { x: tx, y: ty, interact: solid && !!interactive };
    if (steps.length === 0 && !player.moving) finishPath();
    return true;
  }

  function teleport(x, y, dir = 'down') {
    player.x = x; player.y = y; player.dir = dir;
    player.px = x * TILE; player.py = y * TILE;
    player.moving = false;
    player.sliding = false;
    path = null; pathGoal = null;
    afterStep = null;
    player.surfing = world.groundAt(x, y) === G.WATER;
    state.setPos(x, y, dir, world.id);
    tickIdle(0, false);
    // a pan under way lands at once (its start point belonged to the old view)
    if (pan) { const p = pan; pan = null; focus = p.back ? null : { px: p.px, py: p.py }; p.resolve(true); }
    renderer.follow(focus ? focus.px : player.px, focus ? focus.py : player.py, 0, true);
    // build the ground the first frame will show now (a teleport / a flight
    // is covered by its transition), the ring around it a slice per frame after
    renderer.warmView?.();
    checkZone(true);
    if (follower) { placeFollower(follower, x, y, dir, (a, b) => walk.isSolid(a, b)); syncFollower(); }
  }
  function syncFollower() {
    if (!follower || !followerFig) return;
    followerFig.x = follower.fx; followerFig.y = follower.fy;
    followerFig.dir = follower.dir; followerFig.frame = follower.frame;
  }

  /** Switch maps (doors, respawns, warps): new actors, caches and camera. */
  function setMap(next, x, y, dir = 'down') {
    if (next !== world) {
      world = next;
      walk = walkerFor(world);
      loadMap();
      currentZone = null;
      renderer.setWorld?.(world);
      hooks.mapChanged?.(world);
    }
    teleport(x, y, dir);
  }

  /** Place Youssef at progress k of his current step (and pick the stride). */
  function placeStep(k) {
    player.px = (player.fromX + (player.toX - player.fromX) * k) * TILE;
    player.py = (player.fromY + (player.toY - player.fromY) * k) * TILE;
    player.frame = player.sliding ? 0 : strideFrame(k, player.parity, player.dur);
  }

  /** Scripted actor walks (story cutscenes): glide tile to tile, the leftover carried on. */
  function tickWalks(dt) {
    for (let i = walks.length - 1; i >= 0; i--) {
      const wk = walks[i];
      wk.t += dt * 1000;
      while (wk.t >= wk.ms && wk.steps.length) {
        const d = DELTA[wk.steps[0]];
        wk.bx += d[0]; wk.by += d[1]; wk.t -= wk.ms;
        wk.steps.shift();
        wk.parity = !wk.parity;
      }
      const a = wk.a;
      if (!wk.steps.length) {
        a.ox = wk.bx; a.oy = wk.by; a.frame = 0;
        walks.splice(i, 1);
        wk.done();
        continue;
      }
      const k = wk.t / wk.ms;
      const d = DELTA[wk.steps[0]];
      a.dir = wk.steps[0];
      a.ox = wk.bx + d[0] * k; a.oy = wk.by + d[1] * k;
      a.frame = strideFrame(k, wk.parity, wk.ms);
    }
  }

  /** Scripted player walk (story cutscenes): glide tile to tile even while paused. */
  function tickGuided(dt) {
    guided.t += dt * 1000;
    let next = guided.steps[0];
    while (next && guided.t >= guided.ms) {
      const prevX = guided.fx, prevY = guided.fy;
      player.x = next.x; player.y = next.y;
      guided.fx = next.x; guided.fy = next.y;
      guided.t -= guided.ms; guided.parity = !guided.parity;
      guided.steps.shift();
      next = guided.steps[0];
      if (guided.follow && follower) {
        followStep(follower, prevX, prevY, guided.ms);
        if (next) { follower.t = guided.t; followTick(follower, 0); }
        syncFollower();
      }
    }
    if (!next) {
      const done = guided.done;
      guided = null;
      player.px = player.x * TILE; player.py = player.y * TILE;
      player.frame = 0;
      done();
      return;
    }
    const k = guided.t / guided.ms;
    player.dir = dirTo(guided.fx, guided.fy, next.x, next.y);
    player.px = (guided.fx + (next.x - guided.fx) * k) * TILE;
    player.py = (guided.fy + (next.y - guided.fy) * k) * TILE;
    player.frame = strideFrame(k, guided.parity, guided.ms);
  }

  /** A directed camera glide (panTo): eased, clamped like the follow camera. */
  function tickPan(dt) {
    pan.t += dt * 1000;
    const k = pan.ms > 0 ? Math.min(1, pan.t / pan.ms) : 1;
    const e = pan.ease(k);
    // back to Youssef: the end point rides along with him if he moves
    const tg = renderer.camTarget(pan.back ? player.px : pan.px, pan.back ? player.py : pan.py);
    renderer.setCam(pan.sx + (tg.x - pan.sx) * e, pan.sy + (tg.y - pan.sy) * e);
    if (k < 1) return;
    const done = pan;
    pan = null;
    focus = done.back ? null : { px: done.px, py: done.py };
    // lock on (and reset the follow camera's motion memory: no jump next frame)
    renderer.follow(done.back ? player.px : done.px, done.back ? player.py : done.py, 0, true);
    done.resolve(true);
  }

  /** Youssef standing a while: a blink now and then, a glance to each side. */
  function tickIdle(dt, still) {
    if (!still) {
      idleT = 0; lookStep = -1;
      player.face = null; player.blink = false;
      return;
    }
    idleT += dt;
    if (idleT < IDLE_S) return;
    if (!blinkAt || idleT - dt < IDLE_S) { blinkAt = idleT + 0.4; lookAt = idleT + 1.6; }
    if (idleT >= blinkAt) { blinkEnd = idleT + 0.13; blinkAt = idleT + 2.6 + Math.random() * 2.8; }
    player.blink = idleT < blinkEnd;
    if (reduced()) return;
    if (lookStep < 0 && idleT >= lookAt && !lastPrompt) { lookStep = 0; lookEnd = idleT + 0.75; }
    if (lookStep >= 0) {
      const seq = player.dir === 'up' || player.dir === 'down' ? LOOK_UD : LOOK_LR;
      if (idleT >= lookEnd) { lookStep++; lookEnd = idleT + 0.75; }
      if (lookStep >= seq.length) { lookStep = -1; player.face = null; lookAt = idleT + 7 + Math.random() * 5; }
      else player.face = seq[lookStep];
    }
  }

  function update(dt) {
    time += dt;
    particles.update(dt);
    if (marker) { marker.age += dt; if (marker.age > marker.life) marker = null; }
    if (emote && time > emote.until) emote = null;
    if (fading.length) tickFades(dt);
    // Youssef fades out / in with a cinema shot (setPlayerHidden)
    const want = player.hidden ? 0 : 1;
    if (player.alpha !== want) player.alpha = Math.max(0, Math.min(1, player.alpha + (want ? 1 : -1) * dt / FADE_S));

    tickWalks(dt);
    if (guided) tickGuided(dt);

    // NPC idle look-around
    for (const n of npcs) {
      n.nextTurn -= dt;
      if (n.nextTurn <= 0) {
        n.nextTurn = 2.5 + Math.random() * 4;
        if (!busy()) n.dir = Math.random() < 0.5 ? n.baseDir : ['down', 'left', 'right', 'up'][Math.floor(Math.random() * 4)];
      }
    }

    player.running = input.running !== !!state.setting('autoRun');
    if (follower) { followTick(follower, dt * 1000); syncFollower(); }

    // Stamina comes back whenever Youssef isn't sprinting
    if (state.recoverStamina && !(player.moving && runStep)) {
      // recoverStamina() returns the gain; the latch reads the live level
      state.recoverStamina((player.moving ? WALK_RECOVERY : IDLE_RECOVERY) * dt);
      if (winded && state.stamina > 25) winded = false;
    }

    // Held directions across pauses: everything held waits while the game
    // is busy, and walks on a short grace after it is free again
    // (a step frozen by the pause and finishing now walks straight on: no stop)
    if (busy()) { freeFor = 0; input.suspend?.(); }
    else {
      freeFor += dt;
      if ((freeFor >= RESUME_GRACE || player.moving) && input.waiting) input.resume();
    }

    // A step in progress always finishes, even if a menu just opened; the
    // time it ran past its tile is carried into the next step
    let over = -1;
    if (player.moving && paused === 0) {
      player.t += dt * 1000;
      if (player.t >= player.dur) {
        over = player.t - player.dur;
        placeStep(1);
        arrive();
      } else placeStep(player.t / player.dur);
    }
    if (control && !control.walk && !busy()) {
      if (!player.moving) control.tick?.(input.current(), dt);
    } else if (!busy()) {
      if (!player.moving && !busy()) {
        const raw = input.current();
        // Magnetic Hill: the room's pull reverses every direction
        const heldDir = raw ? (world.invertControls ? flipDir(world.invertControls, raw.dir) : raw.dir) : null;
        if (raw) {
          path = null; pathGoal = null;
          const walking = time - lastArrive < 0.06; // mid-stride: no turn pause
          if (heldDir !== player.dir && !walking && raw.heldMs < TURN_MS) {
            player.dir = heldDir; // quick tap → turn in place
            turnOrder = raw.order;
          } else if (!(raw.order === turnOrder && raw.heldMs < TURN_MS)) {
            stepResumed = raw.resumed;
            tryStep(heldDir);
            stepResumed = false;
          }
        } else if (path && path.length) {
          const next = path[0];
          if (walk.isSolid(next.x, next.y)) { path = null; pathGoal = null; }
          else {
            path.shift();
            tryStep(dirTo(player.x, player.y, next.x, next.y));
          }
        } else if (path && path.length === 0) {
          finishPath();
        }
      }
    } else if (!player.moving) {
      player.frame = 0;
    }
    // A walk that goes on: the new step starts where the last one ran past
    // (an ice slide that goes on counts too)
    if (over >= 0 && player.moving && player.t === 0) {
      const c = carryOver(over, player.dur);
      player.t = c;
      placeStep(c / player.dur);
      if (follower && follower.ms > 0 && follower.t === 0) { follower.t = c; followTick(follower, 0); syncFollower(); }
    }

    tickIdle(dt, !player.moving && !guided && !busy() && !player.hidden && !emote && !path && !input.anyHeld?.());

    // Ambient life: capsule sparkles, whale spouts, fireflies & twinkles at night
    ambientTimer += dt;
    if (ambientTimer > 0.12) {
      ambientTimer = 0;
      // reduced motion: drifting weather (leaves, snow, petals, sand) thins to a quarter
      const drift = rmQuery?.matches ? 0.25 : 1;
      const v = renderer.view();
      const vis = (x, y) => x * TILE > v.x - 16 && y * TILE > v.y - 16 && x * TILE < v.x + v.w && y * TILE < v.y + v.h;
      if (stickersOn()) for (const st of world.stickers) {
        if (!state.has(st.id) && vis(st.x, st.y) && Math.random() < 0.35) {
          particles.sparkle(st.x * TILE + 8, st.y * TILE + 4, st.status === 'planned' ? '#9cf0fa' : '#ffe48a');
        }
      }
      for (const wh of whales) if (vis(wh.x, wh.y) && Math.random() < 0.05) particles.spout(wh.x * TILE + 13, wh.y * TILE + 6);
      // Biome life: bonfire embers, waterfall mist (fixed emitters)…
      for (const b of bonfires) if (vis(b.x, b.y) && Math.random() < 0.6) particles.ember(b.x * TILE + 8, b.y * TILE + 6);
      for (const f of falls) if (vis(f.x, f.y) && Math.random() < 0.55) particles.mist(f.x * TILE + 8, (f.y + 1) * TILE - 2);
      for (const st of world.steam || []) if (vis(st.x, st.y) && Math.random() < 0.7) particles.steam?.(st.x * TILE + 8, st.y * TILE + 2, st.drift || 0);
      // …and a couple of random samples of the visible ground per tick
      const warm = renderer.night < 0.7; // desert motes by day or warm dusk
      for (let k = 0; k < 2; k++) {
        const x = v.x + Math.random() * v.w, y = v.y + Math.random() * v.h;
        const g = world.groundAt(Math.floor(x / TILE), Math.floor(y / TILE));
        if (g === G.SNOW) { if (Math.random() < 0.7 * drift) particles.snowflake(x, y - 24); }
        else if (g === G.FLOWERS || g === G.TULIPS) { if (Math.random() < 0.25 * drift) particles.petal(x, y); }
        else if (g === G.DESERT && warm) { if (Math.random() < 0.35 * drift) particles.sandMote(x, y); }
      }
      // Autumn (story weather): maple leaves drift across the view
      const lf = renderer.atmosphere?.leaves || 0;
      if (lf > 0.01 && Math.random() < lf * drift) particles.petal(v.x + Math.random() * v.w, v.y + Math.random() * v.h * 0.6, AUTUMN);
      // Chapter 6: snowfall over Ottawa, tulip petals in May
      const sn = renderer.atmosphere?.snow || 0;
      for (let k = 0; k < 3; k++) if (sn > 0.01 && Math.random() < sn * drift) particles.snowflake(v.x + Math.random() * v.w, v.y + Math.random() * v.h * 0.7);
      const pt = renderer.atmosphere?.petals || 0;
      if (pt > 0.01 && Math.random() < pt * drift) particles.petal(v.x + Math.random() * v.w, v.y + Math.random() * v.h * 0.6);
      if (renderer.night > 0.5) {
        if (Math.random() < 0.5) {
          const x = v.x + Math.random() * v.w, y = v.y + Math.random() * v.h;
          const g = world.groundAt(Math.floor(x / TILE), Math.floor(y / TILE));
          if (g === G.GRASS || g === G.GRASS_DARK || g === G.TALL || g === G.FLOWERS || g === G.DRY) particles.firefly(x, y);
          else if (g === G.WATER || g === G.DEEP) particles.twinkle(x, y);
        }
      }
    }

    // Timed set pieces (tide races, fog walks) advance only while the game is free
    hooks.tick?.(dt, busy());
    if (pan) tickPan(dt);
    else renderer.follow(focus ? focus.px : player.px, focus ? focus.py : player.py, dt, false, !!focus?.slow, focus === lastFocus);
    lastFocus = focus;
    // Ground chunks around the camera and Youssef are built a slice at a
    // time (a small budget each frame, more while he stands still), so
    // walking into new ground never costs a long frame
    renderer.prewarm?.(player.px, player.py, player.moving ? 2.5 : 5);
  }

  // "Press A" bubble over whatever interactive thing Youssef is idly facing,
  // or a camera bubble while he stands on an unsnapped photo spot
  const promptAt = (x, y, kind) => { promptBox.x = x; promptBox.y = y; promptBox.kind = kind; return promptBox; };
  function interactPrompt() {
    if (player.moving || busy() || path || player.hidden || time - lastArrive < 0.18) return null;
    const spot = world.photoSpotAt?.(player.x, player.y);
    if (spot && !state.snappedPhotosSet?.has(spot.id)) return promptAt(player.x, player.y, 'photo');
    const d = DELTA[player.dir];
    const fx = player.x + d[0], fy = player.y + d[1];
    const e = entityAt(fx, fy);
    if (isInteractive(e)) return promptAt(fx, fy, e.type === 'actor' ? 'npc' : e.type);
    // a story spot (curiosity) shows a small "?" only when you face it
    return !e && hooks.inspectable?.(fx, fy) ? promptAt(fx, fy, 'look') : null;
  }

  const scene = {
    t: 0, dt: 0, player, npcs: null, duelists: null, travellers: null, look: null, region: null, flash: false,
    defeatedDuelists: state.defeatedDuelistsSet, collected: null, snappedPhotos: null, particles, marker: null, injured: false, emote: null, prompt: null,
  };
  function frame(now) {
    raf = 0;
    if (!running) return;
    // rAF timestamps can precede the performance.now() taken at start
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000 || 0));
    last = Math.max(last, now);
    raf = requestAnimationFrame(frame);
    try {
      update(dt);
      // one scene object, refilled every frame (no per-frame literal)
      const sc = scene;
      sc.t = time; sc.dt = dt; sc.npcs = npcs; sc.duelists = duelists; sc.travellers = drawTravellers;
      sc.look = look; sc.region = region; sc.flash = !!state.hasAbility?.('flash');
      sc.defeatedDuelists = state.defeatedDuelistsSet; // cached; the renderer falls back to its shared empty Set
      sc.collected = stickersOn() ? state.collectedSet : ALL_COLLECTED;
      sc.snappedPhotos = state.snappedPhotosSet;
      sc.marker = marker;
      sc.injured = isBooted();
      sc.emote = emote ? emote.kind : null;
      lastPrompt = emote ? null : interactPrompt();
      sc.prompt = lastPrompt;
      renderer.render(sc);
      onFrame?.(now, time);
    } catch (err) {
      console.error('[travels] frame error', err);
    }
  }

  function startLoop() {
    if (running) return;
    running = true;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }
  function stopLoop() {
    running = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') stopLoop();
    else startLoop();
  });

  return {
    player,
    get npcs() { return npcs; },
    get duelists() { return duelists; },
    get travellers() { return travellers; },
    get world() { return world; },
    /** A scene, menu or set piece holds the game (tests and the debug handle read it). */
    get busy() { return busy(); },
    get walker() { return walk; },
    /** Re-read abilities / seals (after a stamp, ability or chapter change). */
    refreshWalker() { walk = walkerFor(world); },
    /** Re-read story actors / hidden people (after a story beat), then the walker. */
    refreshActors() { loadActors(true); walk = walkerFor(world); },
    get actors() { return actors; },
    entityAt,
    /**
     * Cutscene: walk a story actor along `steps` (['left','left','up'…]).
     * Visual only (its story position comes from the module); resolves
     * when it arrives. `hide` keeps it invisible afterwards until refreshActors().
     */
    walkActor(id, steps, { ms = WALK_MS * 1.4, hide = false } = {}) {
      const a = actors.find((x) => x.id === id);
      if (!a || !steps.length) return Promise.resolve();
      return new Promise((resolve) => {
        walks.push({ a, steps: [...steps], ms, t: 0, parity: false, bx: a.ox || 0, by: a.oy || 0, done: () => {
          // `hide`: fade out on arrival, then gone until refreshActors()
          if (hide) { a.hideAfterFade = true; startFade(a, -1); }
          resolve();
        } });
      });
    },
    /** Cutscene: guide Youssef step-by-step via A* even while story/pause is active. */
    guideTo(tx, ty, { ms = WALK_MS * 1.1, follow = false } = {}) {
      if (!world.inBounds(tx, ty)) return Promise.resolve(false);
      const startX = player.moving ? player.toX : player.x;
      const startY = player.moving ? player.toY : player.y;
      const steps = findPath(walk, startX, startY, tx, ty, { maxNodes: CLICK_MAX_NODES });
      if (!steps || !steps.length) return Promise.resolve(false);
      return new Promise((resolve) => {
        guided = { steps: [...steps], fx: startX, fy: startY, t: 0, ms, parity: false, follow, done: () => resolve(true) };
      });
    },
    /** Cutscene: glide Youssef along explicit tile coordinates (e.g. stepping into Arena seats). */
    glideSteps(steps, { ms = WALK_MS * 1.15, follow = true } = {}) {
      if (!steps || !steps.length) return Promise.resolve(false);
      const startX = player.moving ? player.toX : player.x;
      const startY = player.moving ? player.toY : player.y;
      player.moving = false;
      return new Promise((resolve) => {
        guided = { steps: steps.map((s) => ({ x: s.x, y: s.y })), fx: startX, fy: startY, t: 0, ms, parity: false, follow, done: () => resolve(true) };
      });
    },
    /** Turn a story actor (or Youssef with id 'player', or follower with id 'follower') to face a direction. */
    face(id, dir) {
      if (id === 'player') { player.dir = dir; return; }
      if (id === 'follower') { if (follower) { follower.dir = dir; syncFollower(); } return; }
      const a = actors.find((x) => x.id === id);
      if (a) a.dir = dir;
    },
    setMap,
    /**
     * A partner who follows one tile behind (look id), or null to drop them.
     * Never solid; reappears behind Youssef after doors / teleports.
     */
    setFollower(look) {
      if (!look) { follower = null; followerFig = null; rebuildDraw(); return; }
      follower = createFollower({ look, x: player.x, y: player.y, dir: player.dir });
      placeFollower(follower, player.x, player.y, player.dir, (a, b) => walk.isSolid(a, b));
      followerFig = { id: 'follower', look, dir: follower.dir, x: follower.x, y: follower.y, ox: 0, oy: 0, frame: 0, follower: true, alpha: 1 };
      rebuildDraw();
    },
    get follower() { return follower; },
    /** Chapter 6: the follower's footsteps, e.g. ['step', 'heavy'] (null = silent). */
    setFollowerSteps(list) { followerSteps = Array.isArray(list) && list.length ? list : null; followerStepN = 0; },
    /** A dream: no boot (sprite, pace, run rule) while on. */
    setDreaming(on) { dreaming = !!on; },
    get dreaming() { return dreaming; },
    /** Every step takes `ms` (0 = normal pacing). */
    setPace(ms) { pace = Math.max(0, Number(ms) || 0); },
    /** The run button does nothing (hooks.noRun says so, throttled). */
    setNoRun(on) { noRun = !!on; },
    /** The footstep sound id (null = the normal step). */
    setStepSound(id) { stepSound = id || null; },
    setMap,
    start() {
      renderer.follow(player.px, player.py, 0, true);
      checkZone(true);
      if (document.visibilityState !== 'hidden') startLoop();
    },
    stop: stopLoop,
    interact,
    walkTo,
    teleport,
    withPause,
    /**
     * Run `fn` as soon as the step in progress lands (halting the walk), or
     * right away when Youssef is standing still. A newer request replaces
     * an older one.
     */
    afterStep(fn) {
      if (!player.moving) { fn(); return; }
      afterStep = fn;
    },
    showEmote(kind, secs = 1) { emote = { kind, until: time + secs }; },
    setLook(l) { look = l || null; },
    /** Steering mode for a set piece: { tick(held, dt), press(), tap(x, y) } or null. */
    setControl(c) { control = c || null; path = null; pathGoal = null; },
    /**
     * Run `fn` with the scene's pause lifted (a set piece played inside a
     * story scene); the pause comes back when it settles.
     */
    async release(fn) {
      const k = paused;
      paused = 0;
      // a direction already held (ready for the "GO") walks once the grace passes
      if (input.suspend) input.suspend(); else input.clear();
      try { return await fn(); } finally { paused += k; }
    },
    /** The camera holds a scene without Youssef (the Epilogue's bench): he isn't drawn. */
    setPlayerHidden(on) { player.hidden = !!on; },
    /**
     * Point the camera at { px, py } (pixels) instead of Youssef; null = back
     * to him (the follow camera eases there; { slow } for a dolly). A pan under
     * way stops where it is (its promise resolves) and the follow takes over.
     */
    setFocus(target) {
      if (pan) { const p = pan; pan = null; p.resolve(false); }
      focus = target || null;
    },
    /**
     * Directed camera: glide to the centre of tile (tileX, tileY) over `ms`
     * with an easing ('inOut' | 'out' | 'in' | 'linear'), clamped to the map
     * like the follow camera; it then holds there (like setFocus) until the
     * next pan / setFocus. panTo(null, { ms }) glides back to Youssef (riding
     * along if he moves) and hands back to the follow camera. Resolves on
     * arrival, in engine time (true; false if interrupted by setFocus). With
     * reduced motion it cuts at once (resolves on the next frame). A newer pan
     * replaces an older one, which resolves where it was.
     */
    panTo(tileX, tileY, opts) {
      const back = tileX == null;
      const o = (back ? tileY : opts) || {};
      if (pan) { const p = pan; pan = null; p.resolve(false); }
      const ms = reduced() ? 0 : Math.max(0, Number(o.ms ?? PAN_MS) || 0);
      const ease = EASE[o.ease] || EASE.inOut;
      const c = renderer.cam || { x: 0, y: 0 };
      return new Promise((resolve) => {
        pan = { sx: c.x, sy: c.y, back, px: back ? 0 : tileX * TILE, py: back ? 0 : tileY * TILE, t: 0, ms, ease, resolve };
      });
    },
    /** What the camera holds on now ({ px, py } or null = Youssef): compare by identity. */
    get focusRef() { return focus; },
    /** True while a panTo glide is under way. */
    get panning() { return !!pan; },
    /** Land the panTo glide under way at its end now (a skip, or under a cover). → was there one */
    settlePan() {
      if (!pan) return false;
      pan.t = pan.ms;
      tickPan(0);
      return true;
    },
    /**
     * Camera shake for an impact: `strength` world px (art-pixel steps),
     * decaying over `ms`. Skipped with reduced motion.
     */
    shake(strength = 2, ms = 260) {
      if (reduced()) return;
      renderer.shake?.(strength, ms);
    },
    /** Advance the world by `dt` seconds without drawing (tests, tools). */
    advance(dt) { update(Math.max(0, Math.min(0.05, dt))); },
    /** Render one spotless frame (no bubbles, emotes or marker) for renderer.capturePostcard(). */
    renderCleanFrame() {
      renderer.follow(player.px, player.py, 0, true);
      renderer.render({
        t: time, dt: 0, player, npcs, duelists, travellers: drawTravellers, look, region, flash: !!state.hasAbility?.('flash'),
        defeatedDuelists: state.defeatedDuelistsSet, // cached; the renderer falls back to its shared empty Set
        collected: stickersOn() ? state.collectedSet : ALL_COLLECTED,
        snappedPhotos: state.snappedPhotosSet,
        particles, marker: null, emote: null, prompt: null,
        injured: isBooted(),
      });
    },
    get paused() { return busy(); },
    get zone() { return currentZone; },
    get time() { return time; },
  };
}
