// FEEL — smooth walking, held input across pauses, the directed camera,
// people fading in / out, pooled particles and the render hot path.
// Engine tests run headless on a small open test map with a fake clock.

import assert from "node:assert/strict";
import { test, describe } from "node:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { G, TILE } from "../public/travels/js/game/tiles.js";
import { createEngine, carryOver, strideFrame, EASE } from "../public/travels/js/game/engine.js";
import { createHeld, LIVE, PAUSED, RESUMED, DEAD } from "../public/travels/js/game/input.js";
import { createPool, createParticles } from "../public/travels/js/game/particles.js";
import { followStep, followTick, createFollower } from "../public/travels/js/game/follower.js";

const ROOT = join(import.meta.dirname, "..", "public", "travels");
const read = (...p) => readFileSync(join(ROOT, ...p), "utf8");
const ENGINE_SRC = read("js", "game", "engine.js");
const RENDERER_SRC = read("js", "game", "renderer.js");
const WALK = Number(ENGINE_SRC.match(/const WALK_MS = (\d+);/)[1]);
const RUN = Number(ENGINE_SRC.match(/const RUN_MS = (\d+);/)[1]);

// ── a small open map: 60×12 grass, nothing on it ──
function testWorld({ w = 60, h = 12 } = {}) {
  return {
    id: "feel", w, h, npcs: [], duelists: [], travellers: [], stickers: [], buildings: [], signs: [], ferries: [],
    groundAt: () => G.GRASS, objectAt: () => 0, entityAt: () => null,
    inBounds: (x, y) => x >= 0 && y >= 0 && x < w && y < h,
    isSolid: (x, y) => x < 0 || y < 0 || x >= w || y >= h,
    cityZoneAt: () => null, regionZoneAt: () => null,
  };
}

// A fake view-sized camera, clamped like the real one (renderer.camTarget)
function fakeRenderer(world) {
  const cam = { x: 0, y: 0, vw: 200, vh: 120 };
  const tgt = { x: 0, y: 0 };
  const W = world.w * TILE, H = world.h * TILE;
  const camTarget = (px, py) => {
    tgt.x = Math.max(0, Math.min(W - cam.vw, px + 8 - cam.vw / 2));
    tgt.y = Math.max(0, Math.min(H - cam.vh, py + 8 - cam.vh / 2));
    return tgt;
  };
  const r = {
    cam, camTarget, night: 0, renders: 0,
    follow(px, py, dt, snap) { const t = camTarget(px, py); if (snap) { cam.x = t.x; cam.y = t.y; } else { cam.x += (t.x - cam.x) * 0.2; cam.y += (t.y - cam.y) * 0.2; } },
    setCam(x, y) { cam.x = x; cam.y = y; },
    render() { r.renders++; },
    view: () => ({ x: cam.x, y: cam.y, w: cam.vw, h: cam.vh }),
  };
  return r;
}

/** Engine on the test map with a fake clock and a real held-direction book. */
function rig({ x = 5, y = 5, story = null, dir = "right" } = {}) {
  globalThis.document ??= { addEventListener() {}, visibilityState: "hidden" };
  let clock = 1000;
  const saved = Object.getOwnPropertyDescriptor(globalThis, "performance");
  Object.defineProperty(globalThis, "performance", { value: { now: () => clock }, configurable: true, writable: true });
  const world = testWorld();
  const held = createHeld(() => clock);
  const input = {
    clear: () => held.clear(), suspend: () => held.suspend(), resume: () => held.resume(),
    get waiting() { return held.waiting; }, current: () => held.current(), anyHeld: () => held.size > 0, running: false,
  };
  const state = {
    data: { pos: { x, y, dir } }, snappedPhotosSet: new Set(), collectedSet: new Set(),
    has: () => false, setting: () => false, setPos() {}, step() {},
  };
  const noop = () => {};
  const renderer = fakeRenderer(world);
  const engine = createEngine({
    world, state, renderer, input, story,
    particles: new Proxy({}, { get: () => noop }),
    audio: { play: noop },
    hooks: {},
  });
  renderer.follow(engine.player.px, engine.player.py, 0, true);
  const step = (ms) => { clock += ms; engine.advance(ms / 1000); };
  const restore = () => Object.defineProperty(globalThis, "performance", saved);
  return { engine, held, input, renderer, step, restore, tick: (ms, n) => { for (let i = 0; i < n; i++) step(ms); } };
}

describe("feel: seamless walking (the step remainder carries over)", () => {
  test("carryOver keeps the leftover, never a whole step", () => {
    assert.equal(carryOver(-3, 150), 0);
    assert.equal(carryOver(0, 150), 0);
    assert.equal(carryOver(7.5, 150), 7.5);
    assert.equal(carryOver(400, 150), 135, "a huge frame never skips a tile");
  });

  test("a held walk covers exactly elapsed / step-time tiles at uneven frame times", () => {
    const r = rig();
    try {
      r.held.press("right");
      r.step(200); // past the turn-tap window: the walk starts
      const x0 = r.engine.player.px;
      const frames = [16.7, 16.6, 16.8, 33.3, 8.3, 16.7, 25, 16.7, 16.6, 12.5];
      let total = 0;
      for (let i = 0; i < 60; i++) { const ms = frames[i % frames.length]; total += ms; r.step(ms); }
      const moved = (r.engine.player.px - x0) / TILE;
      assert.ok(Math.abs(moved - total / WALK) < 1e-6, `moved ${moved} tiles, expected ${total / WALK}`);
    } finally { r.restore(); }
  });

  test("speed is perfectly even across tile boundaries (no hitch at each tile)", () => {
    const r = rig();
    try {
      r.held.press("right");
      r.step(200);
      const speeds = [];
      for (let i = 0; i < 90; i++) { const a = r.engine.player.px; r.step(16.7); speeds.push((r.engine.player.px - a) / 16.7); }
      const want = TILE / WALK;
      for (const v of speeds) assert.ok(Math.abs(v - want) < 1e-9, `speed ${v} vs ${want}`);
    } finally { r.restore(); }
  });

  test("running (Shift): the same evenness at RUN_MS", () => {
    const r = rig();
    try {
      r.input.running = true;
      r.held.press("right");
      r.step(200);
      const speeds = [];
      for (let i = 0; i < 60; i++) { const a = r.engine.player.px; r.step(16.7); speeds.push((r.engine.player.px - a) / 16.7); }
      for (const v of speeds) assert.ok(Math.abs(v - TILE / RUN) < 1e-9, `speed ${v}`);
    } finally { r.restore(); }
  });

  test("a tap still only turns, and a bump into the map edge stops dead", () => {
    const r = rig({ x: 0, dir: "right" });
    try {
      r.held.press("left");
      r.step(16.7);
      assert.equal(r.engine.player.dir, "left", "the tap turned him");
      assert.equal(r.engine.player.moving, false, "…without a step");
      r.step(200); // held on: walks into the edge → bump, no step
      assert.equal(r.engine.player.moving, false);
      assert.equal(r.engine.player.x, 0);
    } finally { r.restore(); }
  });

  test("the stride reads at every speed: walk half a step, run longer, bicycle every frame", () => {
    assert.equal(strideFrame(0.1, true, WALK), 1);
    assert.equal(strideFrame(0.6, true, WALK), 0, "walk: stand for the second half");
    assert.equal(strideFrame(0.55, false, RUN), 2, "run: the stride holds a little longer");
    assert.equal(strideFrame(0.7, false, RUN), 0);
    assert.equal(strideFrame(0.95, true, RUN / 2), 1, "bicycle: the feet just alternate");
    assert.equal(strideFrame(1, true, RUN / 2), 0, "…and stand once arrived");
  });

  test("scripted walks (walkActor / guideTo) carry the leftover too: even arrival time", async () => {
    const actors = [{ id: "ace", x: 10, y: 5, dir: "down", look: "tower_ace" }];
    const story = { actors: () => actors, hidden: () => ({ has: () => false }), stickers: () => false };
    const r = rig({ story });
    try {
      const ms = 140;
      let done = false;
      r.engine.walkActor("ace", ["right", "right", "right", "right", "right"], { ms }).then(() => { done = true; });
      let t = 0;
      while (!done && t < 2000) { r.step(16.7); t += 16.7; await Promise.resolve(); }
      // 5 steps × 140 ms = 700 ms: arrives on the first frame at or past 700 ms
      assert.ok(t >= 700 && t < 700 + 16.7 + 1e-6, `arrived after ${t} ms`);
      let gdone = false;
      r.engine.guideTo(12, 5, { ms }).then(() => { gdone = true; });
      t = 0;
      while (!gdone && t < 3000) { r.step(16.7); t += 16.7; await Promise.resolve(); }
      assert.ok(t >= 7 * ms && t < 7 * ms + 16.7 + 1e-6, `guided 7 tiles in ${t} ms`);
      assert.equal(r.engine.player.x, 12);
    } finally { r.restore(); }
  });

  test("the follower starts each step with the same carried leftover", () => {
    const f = createFollower({ x: 0, y: 0 });
    followStep(f, 1, 0, 150);
    f.t = 10; followTick(f, 0);
    assert.ok(Math.abs(f.fx - 10 / 150) < 1e-9);
    followTick(f, 140);
    assert.equal(f.fx, 1);
  });
});

describe("feel: held directions survive a pause", () => {
  test("the held book: live → paused → resumed → dead (a second pause spends the press)", () => {
    let now = 0;
    const h = createHeld(() => now);
    h.press("up");
    assert.equal(h.phase("up"), LIVE);
    assert.equal(h.current().dir, "up");
    h.suspend();
    assert.equal(h.phase("up"), PAUSED);
    assert.equal(h.current(), null, "a paused press doesn't walk");
    assert.equal(h.waiting, true);
    assert.equal(h.resume(), true);
    assert.equal(h.phase("up"), RESUMED);
    assert.equal(h.current().resumed, true);
    h.suspend(); // walked into a second dialogue on the same press
    assert.equal(h.phase("up"), DEAD);
    assert.equal(h.resume(), false);
    assert.equal(h.current(), null, "never auto-walks again on that press");
    h.release("up"); h.press("up");
    assert.equal(h.phase("up"), LIVE, "a fresh press walks again");
  });

  test("current() reuses one object (it runs every frame)", () => {
    const h = createHeld(() => 0);
    h.press("left");
    assert.equal(h.current(), h.current());
  });

  test("after a dialogue the still-held direction walks on after the ~120 ms grace", async () => {
    const r = rig({ dir: "down" });
    try {
      r.held.press("right");
      r.step(16.7); // a tap's worth: he turns to face right, standing
      assert.equal(r.engine.player.moving, false);
      let close;
      const talk = r.engine.withPause(() => new Promise((res) => { close = res; }));
      r.tick(16.7, 30);
      assert.equal(r.engine.player.moving, false, "no walking while paused");
      close(); await talk;
      r.tick(16.7, 5); // ~83 ms: still the grace
      assert.equal(r.engine.player.moving, false, "waits out the grace");
      r.tick(16.7, 4);
      assert.equal(r.engine.player.moving, true, "walks on without a re-press");
      // a second pause on the same press: after it, no auto-walk
      await r.engine.withPause(() => Promise.resolve());
      r.tick(16.7, 30);
      const x2 = r.engine.player.x;
      r.tick(16.7, 30);
      assert.equal(r.engine.player.x, x2, "the press is spent: no walking into a second dialogue");
      r.held.release("right"); r.held.press("right");
      r.tick(16.7, 20);
      assert.ok(r.engine.player.x > x2, "a fresh press walks");
    } finally { r.restore(); }
  });

  test("a walk paused mid-step walks straight on when the pause ends (no stop at the tile)", async () => {
    const r = rig();
    try {
      r.held.press("right");
      r.step(200);
      r.tick(16.7, 3); // mid-step
      assert.equal(r.engine.player.moving, true);
      const x0 = r.engine.player.px;
      await r.engine.withPause(() => Promise.resolve());
      r.tick(16.7, 1); // the pause is over
      const speeds = [];
      for (let i = 0; i < 30; i++) { const a = r.engine.player.px; r.step(16.7); speeds.push(r.engine.player.px - a); }
      assert.ok(r.engine.player.px > x0);
      assert.ok(speeds.every((v) => v > 0), `never stands still: ${speeds.map((v) => v.toFixed(1))}`);
    } finally { r.restore(); }
  });

  test("a press held through a pause never re-opens a door or a gate hint by itself", () => {
    assert.match(ENGINE_SRC, /if \(stepResumed\) return false;\s*const e = entityAt\(nx, ny\);\s*if \(e && e\.type === 'building' && e\.ref\.door/);
  });

  test("a direction pressed while busy (a GO banner) waits, then walks: runs start on a held key", () => {
    const h = createHeld(() => 0);
    h.pressPaused("up");
    assert.equal(h.current(), null, "no walking while the game is busy");
    assert.equal(h.waiting, true);
    h.resume();
    assert.equal(h.current().dir, "up");
    const src = read("js", "game", "input.js");
    assert.match(src, /if \(d && !e\.repeat\) held\.pressPaused\(d\);/);
    assert.match(src, /if \(mode\(\) === 'play'\) press\(dir\); else held\.pressPaused\(dir\);/);
    // a set piece lifting the scene's pause keeps the held key (it used to drop it)
    assert.match(ENGINE_SRC, /async release\(fn\) \{[\s\S]{0,200}input\.suspend\(\)/);
  });

  test("keyboard auto-repeat of a key the game never saw go down is ignored", () => {
    const src = read("js", "game", "input.js");
    assert.match(src, /if \(!e\.repeat \|\| held\.has\(dir\)\) press\(dir\);/);
  });
});

describe("feel: the directed camera (panTo / shake)", () => {
  test("panTo resolves when the camera arrives (engine time), clamped like the follow camera", async () => {
    const r = rig({ x: 5, y: 5 });
    try {
      let doneAt = -1, t = 0;
      r.engine.panTo(40, 9, { ms: 900 }).then((v) => { doneAt = t; assert.equal(v, true); });
      const target = { ...r.renderer.camTarget(40 * TILE, 9 * TILE) };
      let last = r.renderer.cam.x;
      while (doneAt < 0 && t < 3000) {
        r.step(16.7); t += 16.7;
        assert.ok(r.renderer.cam.x >= last - 1e-9, "never backs up (no fight with the follow)");
        last = r.renderer.cam.x;
        await Promise.resolve();
      }
      assert.ok(doneAt >= 900 && doneAt < 900 + 16.7 + 1e-6, `resolved at ${doneAt} ms`);
      assert.deepEqual([r.renderer.cam.x, r.renderer.cam.y], [target.x, target.y]);
      assert.equal(target.y, 12 * TILE - r.renderer.cam.vh, "the bottom edge clamps");
      // it holds there while Youssef idles
      r.tick(16.7, 20);
      assert.deepEqual([r.renderer.cam.x, r.renderer.cam.y], [target.x, target.y]);
    } finally { r.restore(); }
  });

  test("panTo(null) glides back to Youssef (riding along as he walks) and hands back the follow", async () => {
    const r = rig({ x: 5, y: 5 });
    try {
      await (async () => { const p = r.engine.panTo(30, 5, { ms: 300 }); for (let i = 0; i < 30; i++) { r.step(16.7); await Promise.resolve(); } await p; })();
      let back = false;
      r.engine.panTo(null, { ms: 500 }).then(() => { back = true; });
      r.held.press("down");
      for (let i = 0; i < 40 && !back; i++) { r.step(16.7); await Promise.resolve(); }
      assert.ok(back, "resolved");
      const p = r.engine.player;
      const want = r.renderer.camTarget(p.px, p.py);
      assert.ok(Math.abs(r.renderer.cam.x - want.x) < 1e-6 && Math.abs(r.renderer.cam.y - want.y) < 1e-6, "locked on");
      assert.equal(r.engine.panning, false);
    } finally { r.restore(); }
  });

  test("a newer pan or setFocus resolves the older pan (scripts never hang)", async () => {
    const r = rig();
    try {
      const results = [];
      r.engine.panTo(20, 5).then((v) => results.push(["a", v]));
      r.step(16.7);
      r.engine.panTo(25, 5, { ms: 100 }).then((v) => results.push(["b", v]));
      r.step(16.7);
      r.engine.setFocus({ px: 0, py: 0 });
      await Promise.resolve(); await Promise.resolve();
      assert.deepEqual(results, [["a", false], ["b", false]]);
    } finally { r.restore(); }
  });

  test("reduced motion: a pan is a cut that resolves on the next frame", async () => {
    const savedWin = globalThis.window;
    globalThis.window = { matchMedia: () => ({ matches: true }) };
    let r;
    try {
      r = rig();
      let done = false;
      r.engine.panTo(30, 5, { ms: 2000 }).then(() => { done = true; });
      r.step(16.7);
      await Promise.resolve();
      assert.ok(done);
    } finally { r?.restore(); globalThis.window = savedWin; }
  });

  test("easings start at 0, end at 1, inOut eases both ends", () => {
    for (const f of Object.values(EASE)) { assert.equal(f(0), 0); assert.ok(Math.abs(f(1) - 1) < 1e-12); }
    assert.ok(EASE.inOut(0.05) < 0.01 && EASE.inOut(0.95) > 0.99);
  });

  test("the renderer: pixel-stable figures, shake in art-pixel steps, camTarget clamps", () => {
    assert.match(RENDERER_SRC, /const figX = \(x\) => baseX \+ Math\.ceil\(\(x - cam\.x\) \* HI - 0\.5\) \/ HI;/);
    assert.match(ENGINE_SRC, /dt, false, !!focus\?\.slow, focus === lastFocus\)/);
    assert.match(RENDERER_SRC, /shakeX = Math\.round\(\(Math\.random\(\) \* 2 - 1\) \* a \* HI\) \/ HI;/);
    assert.match(RENDERER_SRC, /camTgt\.x = W <= cam\.vw \? \(W - cam\.vw\) \/ 2 : Math\.max\(0, Math\.min\(W - cam\.vw, tx\)\);/);
    assert.match(ENGINE_SRC, /shake\(strength = 2, ms = 260\) \{\s*if \(reduced\(\)\) return;/);
  });
});

describe("feel: people fade in and out", () => {
  test("refreshActors: an added actor fades in, a removed one fades out as a ghost (~180 ms)", () => {
    let list = [{ id: "ace", x: 8, y: 5, dir: "down", look: "tower_ace" }];
    const story = { actors: () => list, hidden: () => ({ has: () => false }), stickers: () => false };
    const r = rig({ story });
    try {
      assert.equal(r.engine.actors[0].alpha, 1, "a map load shows people at once");
      list = [{ id: "fate", x: 9, y: 5, dir: "down", look: "tower_ace" }];
      r.engine.refreshActors();
      const fate = r.engine.actors.find((a) => a.id === "fate");
      assert.equal(fate.alpha, 0);
      r.tick(15, 6); // 90 ms
      assert.ok(fate.alpha > 0.4 && fate.alpha < 0.6, `half way: ${fate.alpha}`);
      r.tick(15, 7);
      assert.equal(fate.alpha, 1);
      // and a walked actor that arrives on its new story tile does not blink
      list = [{ id: "fate", x: 11, y: 5, dir: "right", look: "tower_ace" }];
      r.engine.walkActor("fate", ["right", "right"], { ms: 50 });
      r.tick(16.7, 8);
      r.engine.refreshActors();
      assert.equal(r.engine.actors[0].alpha, 1, "no fade after a walk");
    } finally { r.restore(); }
  });

  test("walkActor with hide fades out on arrival, then is gone", async () => {
    const story = { actors: () => [{ id: "ace", x: 8, y: 5, dir: "down", look: "tower_ace" }], hidden: () => ({ has: () => false }), stickers: () => false };
    const r = rig({ story });
    try {
      const a = r.engine.actors[0];
      let done = false;
      r.engine.walkActor("ace", ["up"], { ms: 50, hide: true }).then(() => { done = true; });
      r.tick(16.7, 4);
      await Promise.resolve();
      assert.ok(done, "the walk resolves on arrival (scripts don't wait for the fade)");
      assert.ok(a.alpha < 1 && a.ox > -9000, "fading where it stopped");
      r.tick(16.7, 12);
      assert.ok(a.ox < -9000, "gone after the fade");
    } finally { r.restore(); }
  });

  test("Youssef fades with setPlayerHidden", () => {
    const r = rig();
    try {
      r.engine.setPlayerHidden(true);
      r.tick(15, 6);
      assert.ok(r.engine.player.alpha > 0.4 && r.engine.player.alpha < 0.6);
      r.tick(15, 7);
      assert.equal(r.engine.player.alpha, 0);
      r.engine.setPlayerHidden(false);
      r.tick(15, 13);
      assert.equal(r.engine.player.alpha, 1);
    } finally { r.restore(); }
  });
});

describe("feel: small life", () => {
  test("after ~6 s standing still Youssef blinks and glances about; a step ends it", () => {
    const r = rig({ dir: "down" });
    try {
      let blinked = 0; const faces = new Set();
      for (let i = 0; i < 60 * 12; i++) { r.step(16.7); if (r.engine.player.blink) blinked++; if (r.engine.player.face) faces.add(r.engine.player.face); }
      assert.ok(blinked > 0, "blinks");
      assert.deepEqual([...faces].sort(), ["left", "right"], "glances to each side");
      assert.equal(r.engine.player.dir, "down", "the glance is render-only (facing is unchanged)");
      r.held.press("right"); r.step(200);
      assert.equal(r.engine.player.face, null);
      assert.equal(r.engine.player.blink, false);
    } finally { r.restore(); }
  });

  test("townsfolk close by may glance at Youssef as he passes", () => {
    assert.match(ENGINE_SRC, /function glance\(\) \{/);
    assert.match(ENGINE_SRC, /if \(free\) glance\(\);/);
  });
});

describe("feel: the hot path stays allocation-free", () => {
  test("particles come from a fixed pool", () => {
    const pool = createPool(4);
    const a = pool.spawn(); pool.spawn(); pool.spawn(); pool.spawn();
    assert.equal(pool.count, 4);
    const e = pool.spawn();
    assert.equal(pool.count, 4, "full: reuses a record instead of growing");
    assert.equal(e, a);
    pool.kill(0);
    assert.equal(pool.count, 3);
    const ps = createParticles();
    for (let i = 0; i < 300; i++) ps.burst(0, 0, "#fff");
    assert.ok(ps.count <= 400);
    ps.update(5);
    assert.equal(ps.count, 0);
  });

  test("night lights are cached sprites; no gradient, rgba string or theme read per frame", () => {
    const night = RENDERER_SRC.slice(RENDERER_SRC.indexOf("function drawNight("), RENDERER_SRC.indexOf("function capturePostcard("));
    assert.ok(night.length > 200);
    assert.doesNotMatch(night, /createRadialGradient|createLinearGradient/);
    assert.doesNotMatch(night, /rgba\(\$\{/);
    const render = RENDERER_SRC.slice(RENDERER_SRC.indexOf("function render(s)"), RENDERER_SRC.indexOf("// A fan in an Arena seat"));
    assert.doesNotMatch(render, /getAttribute\(/);
    const vis = RENDERER_SRC.slice(RENDERER_SRC.indexOf("function drawVisibility("), RENDERER_SRC.indexOf("// Dark maps:"));
    assert.doesNotMatch(vis, /createRadialGradient/, "visibility gradients come from the caches");
    assert.doesNotMatch(vis, /const beams = \[\]/);
  });

  test("the engine refills one scene object per frame; the prompt is reused too", () => {
    const frame = ENGINE_SRC.slice(ENGINE_SRC.indexOf("function frame(now)"), ENGINE_SRC.indexOf("function startLoop"));
    assert.doesNotMatch(frame, /renderer\.render\(\{/);
    assert.match(frame, /renderer\.render\(sc\)/);
    const prompt = ENGINE_SRC.slice(ENGINE_SRC.indexOf("function interactPrompt"), ENGINE_SRC.indexOf("const scene = {"));
    assert.doesNotMatch(prompt, /return \{/);
  });

  test("ground chunks are built a row at a time under a budget, the view first", () => {
    assert.match(RENDERER_SRC, /function buildRow\(e\)/);
    assert.match(RENDERER_SRC, /prewarm\(px, py, budgetMs = 4\)/);
    assert.match(ENGINE_SRC, /renderer\.prewarm\?\.\(player\.px, player\.py, player\.moving \? 2\.5 : 5\)/);
    assert.match(ENGINE_SRC, /renderer\.warmView\?\.\(\);/);
  });
});
