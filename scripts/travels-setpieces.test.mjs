// Phase 3a systems: timed terrain (js/game/terrain.js), set-piece runs
// (js/game/setpiece.js), reduced visibility + lights (js/game/visibility.js),
// magnet theft (state.steal / restoreStolen, magnetTally), the two new
// maps, the two Chapter 2 minigames, and the battle-side POLARITY FLIP
// is covered in travels-battle.test.mjs.
// Run: node --test scripts/travels-setpieces.test.mjs
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

import * as terrain from "../public/travels/js/game/terrain.js";
import * as setpiece from "../public/travels/js/game/setpiece.js";
import * as vis from "../public/travels/js/game/visibility.js";
import config from "../public/travels/data/config.js";
import { createGameState } from "../public/travels/js/game/state.js";
import { buildStickers } from "../public/travels/js/game/stickers.js";
import { MAGNET_TABLE, magnetTally } from "../public/travels/data/magnets.js";
import { learnedMoves } from "../public/travels/js/game/carryon.js";
import { buildWorld } from "../public/travels/js/game/world.js";
import { buildMaps } from "../public/travels/js/game/maps/index.js";
import { createWalker } from "../public/travels/js/game/abilities.js";
import { findPath } from "../public/travels/js/game/pathfinding.js";
import { G } from "../public/travels/js/game/tiles.js";
import { HILL_ROWS, isHillGravel, HILL_ENTRY } from "../public/travels/js/game/maps/magnetic_hill.js";
import { CAVE_RUN_START, CAVE_GOAL } from "../public/travels/js/game/maps/tide_cave.js";
import { TIDE_RUN, BAGELS_RUN, BEAM, HALIFAX_FOG, CH2_SPOTS, STOLEN_BY_COLLECTOR } from "../public/travels/js/story/ch2.js";
import * as phrases from "../public/travels/js/minigames/phrases.js";
import * as detour from "../public/travels/js/minigames/detour.js";
import { HINT_AFTER, SKIP_AFTER } from "../public/travels/js/minigames/frame.js";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "public", "travels");
const world = buildWorld();
const maps = buildMaps(world);

describe("timed terrain", () => {
  const tide = { kind: "sweep", axis: "y", from: 10, to: 2, delayMs: 1000, stepMs: 500 };
  test("a sweep climbs one row per step after its delay", () => {
    assert.equal(terrain.front(tide, 999), null);
    assert.equal(terrain.front(tide, 1000), 10);
    assert.equal(terrain.front(tide, 1500), 9);
    assert.equal(terrain.front(tide, 1e9), 2, "stops at `to`");
    assert.equal(terrain.coveredAt(tide, 3, 10), 1000);
    assert.equal(terrain.coveredAt(tide, 3, 5), 1000 + 5 * 500);
    assert.equal(terrain.coveredAt(tide, 3, 1), Infinity, "beyond `to`: never");
    assert.equal(terrain.covers(tide, 3499, 3, 5), false);
    assert.equal(terrain.covers(tide, 3500, 3, 5), true);
    assert.ok(terrain.progress(tide, 0) === 0 && terrain.progress(tide, 1e9) === 1);
  });
  test("bands, dry rocks, x sweeps, pulses and cells", () => {
    const banded = { ...tide, band: [2, 4], dry: [[3, 6, 3, 6]] };
    assert.equal(terrain.coveredAt(banded, 5, 10), Infinity, "outside the band");
    assert.equal(terrain.coveredAt(banded, 3, 6), Infinity, "a raised rock stays dry");
    const wind = { kind: "sweep", axis: "x", from: 0, to: 5, delayMs: 0, stepMs: 100 };
    assert.equal(terrain.coveredAt(wind, 3, 99), 300);
    const gust = { kind: "pulse", periodMs: 1000, durMs: 200, offsetMs: 100, rect: [0, 0, 2, 2] };
    assert.equal(terrain.pulseOn(gust, 50), false);
    assert.equal(terrain.pulseOn(gust, 150), true);
    assert.equal(terrain.pulseOn(gust, 400), false);
    assert.equal(terrain.covers(gust, 1150, 1, 1), true);
    assert.equal(terrain.covers(gust, 1150, 5, 5), false, "outside its rect");
    const ice = { kind: "cells", cells: [{ x: 1, y: 1, at: 100, until: 300 }, { x: 2, y: 1, at: 200 }] };
    assert.ok(!terrain.covers(ice, 50, 1, 1) && terrain.covers(ice, 150, 1, 1) && !terrain.covers(ice, 300, 1, 1));
    assert.equal(terrain.coveredAt(ice, 2, 1), 200);
  });
  test("raceMargin: positive when the walker always leaves a row before it floods", () => {
    const up = Array.from({ length: 9 }, (_, i) => ({ x: 3, y: 10 - i }));
    assert.ok(terrain.raceMargin(tide, up, 100) > 0, "fast");
    assert.ok(terrain.raceMargin(tide, up, 1200) < 0, "slow");
  });
});

describe("set-piece runs", () => {
  const spec = { id: "t", map: "m", start: { x: 0, y: 0 }, timeMs: 1000, checkpoints: [{ x: 1, y: 0 }, { x: 2, y: 0 }], goal: { x0: 3, y0: 0, x1: 3, y1: 0 } };
  test("checkpoints in any order, then the goal", () => {
    const r = setpiece.createRun(spec);
    assert.equal(setpiece.runArrive(r, 3, 0), null, "the goal before the checkpoints does nothing");
    assert.equal(setpiece.runArrive(r, 2, 0).type, "checkpoint");
    assert.deepEqual(setpiece.runArrive(r, 1, 0), { type: "checkpoint", n: 2, total: 2, index: 0 });
    assert.equal(setpiece.runArrive(r, 1, 0), null, "touching one twice counts once");
    assert.equal(setpiece.runArrive(r, 3, 0).type, "win");
  });
  test("the clock runs out; fails count toward the shared hint / skip rule; reset keeps the count", () => {
    const r = setpiece.createRun(spec);
    assert.equal(setpiece.runTick(r, 600, null), null);
    assert.equal(setpiece.runLeft(r), 400);
    assert.deepEqual(setpiece.runTick(r, 600, null), { type: "fail", reason: "timeout" });
    assert.equal(setpiece.runTick(r, 10, null), null, "a failed run is inert");
    for (let k = 1; k < SKIP_AFTER; k++) { setpiece.runReset(r); setpiece.runTick(r, 2000, null); }
    assert.equal(r.fails, SKIP_AFTER);
    assert.ok(setpiece.canHint(r) && setpiece.canSkip(r));
    assert.equal(HINT_AFTER, 2);
    setpiece.runReset(r);
    assert.equal(r.t, 0); assert.equal(r.status, "running"); assert.equal(setpiece.runHits(r), 0); assert.equal(r.fails, SKIP_AFTER);
  });
  test("timed terrain catches a walker standing in it, and covered tiles are reported", () => {
    const flood = { id: "f", map: "m", start: { x: 0, y: 5 }, goal: { x0: 0, y0: 0, x1: 0, y1: 0 }, terrain: { kind: "sweep", axis: "y", from: 5, to: 1, delayMs: 500, stepMs: 500 } };
    const r = setpiece.createRun(flood);
    assert.equal(setpiece.runTick(r, 400, { x: 0, y: 5 }), null);
    assert.equal(setpiece.runCovers(r, 0, 5), false);
    assert.deepEqual(setpiece.runTick(r, 200, { x: 0, y: 5 }), { type: "fail", reason: "caught" });
    const path = [5, 4, 3, 2, 1, 0].map((y) => ({ x: 0, y }));
    assert.equal(setpiece.planRun(flood, path, 150).won, true);
    assert.equal(setpiece.planRun(flood, path, 700).reason, "caught");
  });
  test("pure: no DOM", () => {
    for (const f of ["terrain.js", "setpiece.js", "visibility.js"]) {
      const code = readFileSync(join(ROOT, "js", "game", f), "utf8").replace(/\/\/.*$/gm, "");
      assert.doesNotMatch(code, /\b(document|window|localStorage|requestAnimationFrame)\b/, f);
    }
  });
});

describe("visibility: fog, darkness, beams and pulses", () => {
  const beam = { id: "b", kind: "beam", x: 0, y: 0, angle: 0, spread: 0.4, length: 6 };
  test("a beam lights a wedge; a point lights a disc", () => {
    assert.ok(vis.inLight(beam, 4, 0));
    assert.ok(!vis.inLight(beam, 0, 4), "outside the wedge");
    assert.ok(!vis.inLight(beam, 7, 0), "beyond its length");
    assert.ok(vis.inLight(beam, 0, 0), "its own lamp");
    assert.ok(vis.inLight({ kind: "point", x: 2, y: 2, r: 1.5 }, 3, 3));
    assert.ok(!vis.inLight({ kind: "point", x: 2, y: 2, r: 1.5 }, 4, 4));
  });
  test("spinning beams turn with time; angle helpers wrap", () => {
    const s = { ...beam, spin: Math.PI / 2 };
    assert.ok(Math.abs(vis.beamAngle(s, 1000) - Math.PI / 2) < 1e-9);
    assert.ok(vis.inLight(s, 0, 4, 1000) && !vis.inLight(s, 4, 0, 1000));
    assert.ok(Math.abs(vis.angleDiff(0.1, -0.1) + 0.2) < 1e-9);
    assert.ok(Math.abs(vis.angleDiff(3.1, -3.1) - (2 * Math.PI - 6.2)) < 1e-9, "shortest way round");
    assert.ok(vis.swept(0, 1, 0.5) && !vis.swept(0, 1, 2) && vis.swept(1, 0, 0.5));
  });
  test("pulses thin the veil fast and let it drift back; litBy names the light", () => {
    const spec = { mode: "fog", density: 0.9, sight: 2, lights: [beam], pulses: [{ id: "gun", periodMs: 10000, offsetMs: 1000, durMs: 2000, clear: 1 }] };
    assert.equal(vis.veilAt(spec, 500), 0.9);
    assert.ok(vis.veilAt(spec, 1120) < 0.05, "snaps open");
    assert.ok(vis.veilAt(spec, 2500) > vis.veilAt(spec, 1500), "drifts back");
    assert.equal(vis.veilAt(spec, 3500), 0.9);
    assert.equal(vis.pulseStarted(spec, 900, 1010), "gun");
    assert.equal(vis.pulseStarted(spec, 1010, 1100), null);
    assert.equal(vis.litBy(spec, 1, 1, { t: 0, player: { x: 0, y: 0 } }), "sight");
    assert.equal(vis.litBy(spec, 5, 0, { t: 0, player: { x: 9, y: 9 } }), "b");
    assert.equal(vis.litBy(spec, 9, 3, { t: 0, player: { x: 0, y: 9 } }), null);
    assert.equal(vis.litBy(spec, 9, 3, { t: 1300, player: { x: 0, y: 9 } }), "gun");
  });
  test("Halifax: the lighthouse can be aimed at the figure alone; the noon gun clears the fog", () => {
    const fig = BEAM.spots.find((s) => s.figure);
    const aim = { ...BEAM.light, angle: vis.angleTo(BEAM.light.x, BEAM.light.y, fig.x, fig.y) };
    assert.ok(vis.inLight(aim, fig.x, fig.y));
    for (const s of BEAM.spots.filter((x) => !x.figure)) {
      const at = { ...BEAM.light, angle: vis.angleTo(BEAM.light.x, BEAM.light.y, s.x, s.y) };
      assert.ok(vis.inLight(at, s.x, s.y) && !vis.inLight(at, fig.x, fig.y), `${s.id} is a separate target`);
    }
    const p = HALIFAX_FOG.pulses[0];
    assert.ok(vis.veilAt(HALIFAX_FOG, p.offsetMs + 200) < 0.3, "the noon gun clears it");
    assert.equal(vis.veilAt(HALIFAX_FOG, p.offsetMs - 100), HALIFAX_FOG.density);
  });
});

describe("the Collector's theft: magnets leave, moves stay", () => {
  const stickers = buildStickers(config.magnets);
  const mem = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };
  const fresh = (storage = mem()) => {
    const st = createGameState({ storage, stickers, spawn: { x: 1, y: 1 }, isWalkable: () => true, sideQuests: config.sideQuests, inventory: config.inventory, wildlife: config.wildlife, arcs: config.arcs, duelistIds: Object.keys(config.duelists) });
    st.load();
    return st;
  };
  test("steal → fridge, HUD and Stickerdex counts drop; knows() and learned moves stay; restore gives them back", () => {
    const storage = mem();
    const st = fresh(storage);
    for (const id of STOLEN_BY_COLLECTOR) st.collect(id);
    st.collect("ottawa_hidden_never");
    const moves = learnedMoves({ state: st }).map((m) => m.id).sort();
    const tally = magnetTally((id) => st.has(id));
    assert.equal(st.collectedCount, 7);
    assert.equal(tally.have, 7); assert.equal(tally.total, MAGNET_TABLE.length);
    assert.equal(st.regionProgress("CANADA").have, 7);
    assert.deepEqual(st.steal([...STOLEN_BY_COLLECTOR, "not_owned"]).sort(), [...STOLEN_BY_COLLECTOR].sort(), "only magnets you hold can be taken");
    assert.equal(st.collectedCount, 0);
    assert.equal(magnetTally((id) => st.has(id)).have, 0, "fridge and HUD agree");
    assert.ok(!st.collectedSet.has("halifax"));
    assert.equal(st.regionProgress("CANADA").have, 0, "the Stickerdex region line drops too");
    for (const id of STOLEN_BY_COLLECTOR) { assert.ok(!st.has(id) && st.knows(id) && st.isStolen(id), id); }
    assert.deepEqual(learnedMoves({ state: st }).map((m) => m.id).sort(), moves, "moves stay usable");
    // persisted
    st.save({ force: true });
    const again = fresh(storage);
    assert.equal(again.collectedCount, 0);
    assert.deepEqual(again.stolenIds.sort(), [...STOLEN_BY_COLLECTOR].sort());
    // collecting a stolen one restores it without new XP
    const xp = again.xp;
    const r = again.collect("montreal");
    assert.ok(r.returned && again.has("montreal") && again.xp === xp);
    assert.equal(again.restoreStolen().length, 6);
    assert.equal(again.collectedCount, 7);
    assert.deepEqual(again.stolenIds, []);
  });
  test("a save with junk in `stolen` loads safely", () => {
    const storage = mem();
    storage.setItem("travels-progress-v1", "{}");
    const st = fresh(storage);
    assert.deepEqual(st.stolenIds, []);
  });
});

describe("Chapter 2 maps and set pieces", () => {
  test("Magnetic Hill: inverted, no click-walk, a gravel-free road from the door to the top", () => {
    const m = maps.magnetic_hill;
    assert.ok(m.invertControls && m.noClickWalk);
    assert.equal(m.groundAt(HILL_ENTRY.x, HILL_ENTRY.y), G.ASPHALT);
    const w = createWalker(m, {});
    const safe = { ...w, isSolid: (x, y) => w.isSolid(x, y) || isHillGravel(x, y) };
    const path = findPath(safe, HILL_ENTRY.x, HILL_ENTRY.y, 6, 2);
    assert.ok(path && path.length >= 15, "a winding climb");
    assert.ok(HILL_ROWS.every((r) => r.length === HILL_ROWS[0].length));
    assert.ok(m.doorAt(6, 10), "the door back out");
    const outside = world.buildings.find((b) => b.door === "magnetic_hill");
    assert.equal(outside.name, "Magnetic Hill");
    assert.equal(outside.info, "Magnetic Hill: park in neutral and your car rolls UPHILL. Physics is on holiday.", "owner text kept");
  });
  test("the tide cave: the tide race is winnable walking, lost dawdling, and the cave connects to the stairs", () => {
    const m = maps.tide_cave;
    const w = createWalker(m, {});
    const path = [{ ...CAVE_RUN_START }, ...findPath(w, CAVE_RUN_START.x, CAVE_RUN_START.y, 7, CAVE_GOAL.y0)];
    assert.ok(path.length > 30, "a slalom, not a sprint");
    assert.ok(terrain.raceMargin(TIDE_RUN.terrain, path, 150) > 1000, "walking: over a second to spare");
    assert.ok(terrain.raceMargin(TIDE_RUN.terrain, path, 90) > 2000, "running: comfortable");
    assert.ok(terrain.raceMargin(TIDE_RUN.terrain, path, 220) < 0, "dawdling: caught");
    assert.ok(m.doorAt(7, 1));
    assert.ok(world.buildings.find((b) => b.door === "tide_cave" && b.style === "stairs"));
  });
  test("the bagels: three real bridges on the canal, a goal by the crew", () => {
    for (const b of BAGELS_RUN.checkpoints) assert.equal(world.groundAt(b.x, b.y), G.BRIDGE_V, `${b.x},${b.y} is a bridge`);
    assert.ok(BAGELS_RUN.timeMs >= 4000 && BAGELS_RUN.timeMs <= 8000);
    const c = CH2_SPOTS.montreal.crew, g = BAGELS_RUN.goal;
    assert.ok(c.x >= g.x0 - 1 && c.x <= g.x1 + 1 && c.y >= g.y0 - 1 && c.y <= g.y1 + 1);
  });
  test("Québec is walled all round with one gate; Halifax has a false light on bare rocks", () => {
    const q = CH2_SPOTS.quebec;
    for (let x = q.walls.x0 - 1; x <= q.walls.x1 + 1; x++) {
      if (x === q.tout.x) continue;
      assert.ok(world.isSolid(x, q.tout.y), `rampart at ${x}`);
    }
    assert.ok(!world.isSolid(q.tout.x, q.tout.y), "the gate");
    const fl = CH2_SPOTS.halifax.falseLight;
    assert.equal(world.objectAt(fl.x, fl.y), 42, "the LANTERN object");
  });
});

describe("Chapter 2 minigames", () => {
  test("phrases: three rounds in order, a wrong answer starts over, solve() wins every seed", () => {
    assert.equal(phrases.ROUNDS.length, 3);
    assert.deepEqual(phrases.ROUNDS.map((r) => r.answer), ["Bonjour!", "S'il vous plaît. The gate?", "Merci bien!"]);
    assert.equal(phrases.ROUNDS[0].tout, "Official detour map! Twenty bucks. Nobody gets past the rampart without one.");
    assert.equal(phrases.ROUNDS[2].tout, "Wait - you actually speak to people here? Fine, go through.");
    for (let seed = 1; seed <= 30; seed++) {
      const opts = phrases.roundOptions(0, seed);
      assert.equal(opts.length, 3);
      assert.ok(opts.includes("Bonjour!"));
      assert.equal(phrases.solve({ seed }).won, true);
    }
    const g = phrases.createGate();
    assert.ok(phrases.answerGate(g, "Bonjour!").ok);
    const bad = phrases.answerGate(g, "Just let me in.");
    assert.equal(bad.ok, false); assert.equal(g.round, 0); assert.equal(g.fails, 1);
    assert.equal(phrases.meta.id, "phrases");
  });
  test("detour: the loop is a real cycle, the lane is off it, following the signs loops, solve() wins every seed", () => {
    for (let seed = 1; seed <= 30; seed++) {
      const map = detour.makeMap(seed);
      const ring = detour.findCycle(map);
      assert.ok(ring.length >= 4, `seed ${seed}: a cycle`);
      const exit = detour.exitEdge(map);
      assert.ok(exit && detour.edgesOffCycle(map).includes(exit), "the way out is off the cycle");
      assert.equal(exit.kind, "lane");
      assert.equal(detour.solve({ seed }).won, true);
      // obey every painted arrow: you come back round to the moose
      const s = detour.createDrive(map);
      let ev = null;
      for (let k = 0; k < 20 && ev?.event !== "looped"; k++) ev = detour.driveStep(s, detour.signDir(map, s.at));
      assert.equal(ev.event, "looped", `seed ${seed}: the signs lie`);
    }
    assert.equal(detour.TEXT.labmate, "LAB MATE (TEXT): It's a cycle. Find the edge that isn't on it.");
    assert.equal(detour.meta.id, "detour");
  });
});
