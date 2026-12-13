import test from "node:test";
import assert from "node:assert/strict";
import { visibleMagnets, magnetTally } from "../public/travels/data/magnets.js";
import { contestLight, GOLDEN } from "../public/travels/js/game/photo.js";
import { createCrossing, crossArrive, crossReset } from "../public/travels/js/game/euler.js";
import { createDreamDecor } from "../public/travels/js/ui/dreamdecor.js";
import { createSetPieces } from "../public/travels/js/ui/setpiece.js";
import { TUNNEL_RUN } from "../public/travels/js/story/ch5.js";
import epilogue from "../public/travels/js/story/epilogue.js";
import { drawSight } from "../public/travels/js/game/sights.js";

test("The fridge reveals bonus spaces without changing the collection total", () => {
  const ids = new Set();
  const has = id => ids.has(id);
  assert.equal(visibleMagnets(has).length, 22);
  assert.equal(magnetTally(has).total, 24);
  ids.add("new_york");
  assert.equal(visibleMagnets(has).length, 23);
  assert.equal(visibleMagnets(has, true).length, 24);
  ids.add("ottawa");
  assert.equal(visibleMagnets(has).length, 24);
});

test("Cannes keeps natural light until the last palm, then holds golden hour", () => {
  const palm = { golden: true };
  assert.equal(contestLight(0, .2, [palm, {}], 2000), .2);
  let light = 0;
  for (let i = 0; i < 20; i++) light = contestLight(light, .02, [palm], 100);
  assert.ok(light >= GOLDEN);
  assert.equal(contestLight(light, 2, [palm], 70000), light);
});

test("Fate remembers only completed crossings, including after a retry", () => {
  const st = createCrossing({ bridges: [{ x: 2, y: 2, a: "a", b: "b" }] });
  const decor = createDreamDecor({ crossing: () => st });
  const figures = () => decor.figures(0, "dream_amsterdam");
  for (const y of [1, 2, 1]) crossArrive(st, 2, y);
  assert.deepEqual(figures(), []);
  for (const y of [2, 3]) crossArrive(st, 2, y);
  assert.equal(figures()[0].x, 2);
  crossReset(st);
  assert.deepEqual(figures(), []);
});

test("A paused tunnel clock costs nothing and the third buzzer offers help", async () => {
  const noop = () => {};
  const lines = [];
  const sp = createSetPieces({
    engine: { release: fn => fn(), player: TUNNEL_RUN.start, teleport: noop, refreshWalker: noop },
    renderer: { setSetPieceOverlay: noop, setTerrainOverlay: noop },
    audio: { play: noop }, say: async line => lines.push(line), ask: async () => 1,
  });
  const result = sp.run(TUNNEL_RUN, { info: noop, buzzer: "buzz", hint: "hint" });
  sp.tick(30, true);
  assert.equal(sp.active.r.sc.t, 0);
  for (let i = 0; i < 3; i++) {
    sp.tick(30, false);
    await new Promise(resolve => setImmediate(resolve));
  }
  assert.deepEqual(lines, ["buzz", "buzz", "hint", "buzz"]);
  assert.equal((await result).skipped, true);
  assert.equal(sp.active, null);
});

test("Reloading with the ball resumes the quiet shot before unlocking free roam", async () => {
  const flags = new Set(["ep:bench", "ep:credits", "ep:knock", "ep:ball"]);
  const c = {
    story: { currentId: "epilogue", poll() {}, hasAbility: () => true },
    flag: key => flags.has(key), setFlag: key => flags.add(key),
    ui: {
      async minigame(id, opts) {
        assert.equal(id, "hoop");
        assert.ok(opts.quiet && opts.cantMiss);
        return { won: true };
      },
      finalCard() { assert.ok(!flags.has("ep:done")); }, respawn() {},
    },
  };
  assert.equal(epilogue.onResume(c), null);
  await epilogue.hooks.prop(c, { id: "hoop" });
  assert.ok(flags.has("ep:done"));
});

test("Great Sights leave distinct marks within the portrait postcard crop", () => {
  const counts = new Set();
  for (const id of ["aurora_night", "orca_night", "sahara_stars"]) {
    let marks = 0;
    drawSight({ fillRect(x, y) { if (x >= 0 && x < 180 && y >= 140 && y < 260) marks++; } }, id, 0, 0, 180, 400, 0);
    assert.ok(marks > 20);
    counts.add(marks);
  }
  assert.equal(counts.size, 3);
});

test("A swim buoy has its own light without an active photo brief", async () => {
  let overlay;
  const noop = () => {};
  const pieces = createSetPieces({
    engine: { release: fn => fn(), teleport: noop, refreshWalker: noop },
    renderer: { setSetPieceOverlay(value) { overlay = value; }, setTerrainOverlay: noop },
    audio: { play: noop },
  });
  const result = pieces.run({ start: { x: 1, y: 1 }, marker: "buoy", checkpoints: [{ x: 2, y: 2 }] }, {});
  const finish = pieces.active.resolve;
  const colors = [];
  overlay.ground({ fillRect() { colors.push(this.fillStyle); } }, {}, 0);
  assert.equal(colors.at(-1), "#ffe48a");
  finish({ type: "win" });
  assert.ok((await result).won);
});
