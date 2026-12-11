// CAMPAIGN HARNESS — drives the real game modules (world, maps, state,
// story, walker, battles) the way a player would, with no DOM: walk tile
// paths with the current abilities, step on things, fight with seeded
// battles, lose and respawn, rest, fly only to visited towns.
//
// Later phases add one describe() per chapter: register the chapter
// module(s) through `createDriver({ modules })`, then play it with the
// driver verbs below and assert on story / state.
//
//   const d = createDriver({ modules: { prologue }, save: buildWarpSave('ch-ch1', …) });
//   d.walkTo(x, y)            A* on the current map with current abilities (throws if blocked)
//   d.walkToTown(id)          to the town's fly point
//   d.face(entity)            stand next to an entity (npc / duelist / prop / rest …)
//   d.door()                  use the door you're standing on / facing
//   d.fight(id, spec)         seeded battle with the packed carry-on → 'won' | 'lost'
//   d.rest(ref)               heal + respawn point
//   d.fly(town)               only to towns walked into, only with Fly
//   d.story / d.state / d.world / d.map / d.walker
//
// Run: node --test scripts/travels-campaign.test.mjs
import assert from "node:assert/strict";
import { test, describe } from "node:test";

import config from "../public/travels/data/config.js";
import { buildWorld } from "../public/travels/js/game/world.js";
import { buildMaps } from "../public/travels/js/game/maps/index.js";
import { createGameState, STORAGE_KEY } from "../public/travels/js/game/state.js";
import { buildStickers } from "../public/travels/js/game/stickers.js";
import { createStory } from "../public/travels/js/game/story.js";
import { createLegacyTracker } from "../public/travels/js/story/legacy.js";
import { createWalker, flyTargets } from "../public/travels/js/game/abilities.js";
import { findPath } from "../public/travels/js/game/pathfinding.js";
import { findSpotter } from "../public/travels/js/game/travellers.js";
import { simulateBattle, seededRng, scaleFoe, easierFoe } from "../public/travels/js/game/battle.js";
import { resolveCarryOn } from "../public/travels/js/game/carryon.js";
import { buildWarpSave } from "../public/travels/js/game/warps.js";
import { FOES } from "../public/travels/data/foes.js";
import { stampByKeeper } from "../public/travels/data/stamps.js";

const world = buildWorld();
const maps = buildMaps(world);
const stickers = buildStickers(config.magnets);

function memoryStorage(seed = {}) {
  const m = new Map(Object.entries(seed));
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
}

/** A headless player. Mirrors main.js: same walker, same hooks, same rules. */
function createDriver({ modules = {}, save = null, seed = 7 } = {}) {
  const storage = memoryStorage(save ? { [STORAGE_KEY]: JSON.stringify(save) } : {});
  const state = createGameState({
    storage, stickers, spawn: world.spawn,
    isWalkable: (x, y, m = "world") => !!maps[m] && maps[m].inBounds(x, y) && !maps[m].isSolid(x, y),
    sideQuests: config.sideQuests, inventory: config.inventory, wildlife: config.wildlife, arcs: config.arcs, duelistIds: Object.keys(config.duelists),
  });
  state.load();
  const story = createStory({ state, modules, legacyTracker: createLegacyTracker({ state, config, world }), regions: Object.keys(world.looks) });
  state.setAbilityProvider(story.hasAbility);
  const rng = seededRng(seed);
  const log = [];
  let map = maps[state.map] || world;
  const walker = () => createWalker(map, { has: story.hasAbility, canEnter: story.canEnter });
  const pos = () => state.data.pos;

  const d = {
    state, story, log, maps,
    get map() { return map; },
    get walker() { return walker(); },
    get pos() { return { ...pos(), map: map.id }; },
    setMap(next, x, y, dir = "down") { map = next; state.setPos(x, y, dir, next.id); },

    /** Step onto (x, y): everything main.js's arrived() does. Returns a spotter, if any. */
    arrive(x, y) {
      state.setPos(x, y, pos().dir, map.id);
      if (map === world) {
        const town = world.townAt(x, y);
        if (town) { if (state.visitTown(town.id)) log.push(`visit:${town.id}`); story.dispatch("enterTown", town); }
      }
      const e = map.entityAt(x, y);
      if (e?.type === "item" && !state.hasFoundItem(e.ref.id)) { state.findItem(e.ref.id, e.ref.item, e.ref.count || 1); log.push(`item:${e.ref.id}`); }
      const door = map.doorAt?.(x, y);
      if (door) { d.useDoor(door); story.poll(); return null; }
      story.poll();
      return map.travellers?.length ? findSpotter(map.travellers, x, y, walker().isSolid, (id) => state.hasDefeatedTraveller(id)) : null;
    },

    /** Walk a real A* path with the current abilities; stops early if a traveller spots you. */
    walkTo(x, y, { adjacent = false, stopOnSpot = true } = {}) {
      const w = walker();
      const p = pos();
      const path = findPath(w, p.x, p.y, x, y, { adjacent, maxNodes: 200000 });
      if (!path) throw new Error(`blocked: ${map.id} ${p.x},${p.y} → ${x},${y}`);
      for (const s of path) {
        const spot = d.arrive(s.x, s.y);
        if (spot && stopOnSpot) return { spotted: spot.traveller, path };
        if (map !== w.world) return { path }; // a door moved us
      }
      return { path };
    },
    canWalkTo(x, y, opts = {}) { const p = pos(); return !!findPath(walker(), p.x, p.y, x, y, { maxNodes: 200000, ...opts }); },
    walkToTown(id) { const f = world.flyPointById(id); return d.walkTo(f.x, f.y); },
    face(e) { return d.walkTo(e.x, e.y, { adjacent: true }); },

    useDoor(door) {
      const to = door.doorTo || door.to;
      d.setMap(maps[to.map], to.x, to.y, to.dir);
      log.push(`door:${to.map}`);
    },
    /** Bump a door building (or step on a doormat) to go through. */
    door(b) { if (map === world) d.face({ x: b.x + Math.floor(b.w / 2), y: b.y + b.h - 1 }); d.useDoor(b); },

    /** Seeded battle with the packed carry-on; the same loss rules as main.js. */
    fight(id, spec) {
      const lo = resolveCarryOn({ state, config });
      const easier = state.hasFlag(`easier_${id}`);
      const foe = easier ? easierFoe(scaleFoe(spec, state.level)) : scaleFoe(spec, state.level);
      const r = simulateBattle({ player: { name: "YOUSSEF", level: state.level, hp: state.hp, maxHp: state.maxHp, moves: lo.moves, passive: lo.passive }, foe, rng, memory: state.battleMemory(id) || {} });
      const res = { outcome: r.outcome === "won" ? "won" : "lost", events: r.events };
      if (res.outcome === "won") {
        state.clearLosses(id);
        story.dispatch("battleWon", id);
        const st = stampByKeeper(id);
        if (st && !state.hasStamp(st.id)) state.addStamp(st.id);
      } else {
        const n = state.recordLoss(id);
        const r2 = state.respawn || { map: "house", x: maps.house.restStops[0].x, y: maps.house.restStops[0].y + 1, dir: "up" };
        d.setMap(maps[r2.map], r2.x, r2.y, r2.dir);
        state.restoreAll();
        if (n >= 3) state.setFlag(`easier_${id}`); // the player says YES to the easier attempt
      }
      log.push(`fight:${id}:${res.outcome}`);
      story.poll();
      return res;
    },
    /** Keep fighting (respawn + walk back) until won; returns the number of attempts. */
    beat(id, spec, at) {
      for (let k = 1; k <= 12; k++) {
        if (at && map !== world) d.walkTo(maps.house.doors[0].x, maps.house.doors[0].y); // respawned in bed: back out
        if (at) d.face(at);
        if (d.fight(id, spec).outcome === "won") return k;
      }
      throw new Error(`${id} could not be beaten in 12 tries`);
    },
    rest(ref) {
      d.face(ref);
      state.restoreAll();
      state.setRespawn({ map: map.id, ...pos(), town: ref.town || ref.id });
      log.push(`rest:${ref.id}`);
    },
    fly(town) {
      if (!story.hasAbility("fly")) throw new Error("no Fly");
      const t = flyTargets(world, { visited: state.visitedTowns }).find((f) => (f.town || f.id) === town);
      if (!t) throw new Error(`can't fly to ${town}`);
      d.setMap(world, t.x, t.y, "down");
    },
  };
  return d;
}

// ─────────────────────────────────────────────────────────────
describe("legacy campaign: the current game, start to finish, on foot", () => {
  test("every sticker collected and every duel trainer beaten from a fresh save, without Fly", { timeout: 120000 }, () => {
    const d = createDriver();
    assert.equal(d.story.legacy, true);
    // nearest-first tour of every sticker
    const left = new Set(world.stickers.map((s) => s.id));
    while (left.size) {
      const p = d.pos;
      const next = world.stickers.filter((s) => left.has(s.id)).sort((a, b) => (Math.abs(a.x - p.x) + Math.abs(a.y - p.y)) - (Math.abs(b.x - p.x) + Math.abs(b.y - p.y)))[0];
      if (d.map !== world) d.door(maps.house.doors[0]);
      const r = d.walkTo(next.x, next.y, { stopOnSpot: false });
      assert.ok(r.path, next.id);
      d.state.collect(next.id);
      left.delete(next.id);
    }
    assert.equal(d.state.collectedCount, world.stickers.length);
    for (const du of world.duelists) {
      if (d.map !== world) d.door(maps.house.doors[0]);
      const tries = d.beat(du.id, config.duelists[du.id], du);
      assert.ok(tries >= 1);
      d.state.defeatDuelist(du.id, 0);
    }
    for (const id of ["tide_warden", "gale_captain", "canal_racer", "gorge_guardian"]) {
      if (world.duelists.some((x) => x.id === id)) assert.ok(d.state.hasStamp(stampByKeeper(id).id), `${id} stamps the passport`);
    }
    assert.ok(d.story.hasAbility("surf"), "the Tide Warden stamp grants Surf");
    // visited every town walked through
    assert.ok(d.state.visitedTowns.length >= 20, `${d.state.visitedTowns.length} towns visited`);
  });
});

// ─────────────────────────────────────────────────────────────
describe("route travellers end to end", () => {
  test("route 5: step into the backpacker's sight → battle → beaten travellers stay quiet", () => {
    const d = createDriver({ save: buildWarpSave("route5", { world, maps }) });
    const t = world.travellerById("route_backpacker");
    // walk straight along its sight line towards it
    const r = d.walkTo(t.x, t.y, { adjacent: true });
    assert.equal(r.spotted?.id, "route_backpacker", "spotted on the way");
    const tries = d.beat(t.id, FOES[t.foe], null);
    assert.ok(tries >= 1);
    d.state.defeatTraveller(t.id, FOES[t.foe].xp);
    // walking the same line again: no ambush
    const again = d.walkTo(t.x, t.y, { adjacent: true });
    assert.equal(again.spotted, undefined);
  });

  test("Team Layover: a typed two-phase battle with the new statuses", () => {
    const d = createDriver({ save: buildWarpSave("layover", { world, maps }) });
    const t = world.travellerById("layover_grunts");
    const r = d.walkTo(t.x, t.y, { adjacent: true });
    assert.equal(r.spotted?.id, "layover_grunts");
    let sawPhase = false, sawStatus = false;
    for (let k = 0; k < 8 && !(sawPhase && sawStatus); k++) {
      const res = d.fight(t.id, FOES.layover_grunts);
      sawPhase ||= res.events.some((e) => e.kind === "phase" && e.name === "CARRY-ON");
      sawStatus ||= res.events.some((e) => e.kind === "status" && ["delayed", "redtape", "jetlag"].includes(e.status) && e.on);
      if (d.map !== world) d.door(maps.house.doors[0]);
    }
    assert.ok(sawPhase, "phase 2 (CARRY-ON) triggers");
    assert.ok(sawStatus, "DELAYED / RED TAPE / JET LAG land on Youssef");
  });
});

// ─────────────────────────────────────────────────────────────
describe("losses, rest stops and respawn", () => {
  const brick = { id: "brick", name: "BRICK", type: "GRIT", level: 60, maxHp: 999, moves: [{ id: "slam", label: "SLAM", type: "GRIT", power: 90 }] };

  test("a loss wakes Youssef at his bed with full HP, nothing lost; 3 losses → easier attempt", () => {
    const d = createDriver();
    d.state.addItem?.("mint_tea", 2);
    const before = { xp: d.state.xp, collected: d.state.collectedCount };
    d.state.damageHp(40);
    assert.equal(d.fight("brick", brick).outcome, "lost");
    assert.equal(d.map.id, "house");
    assert.equal(d.state.hp, d.state.maxHp);
    assert.equal(d.state.xp, before.xp);
    assert.equal(d.state.lossCount("brick"), 1);
    d.fight("brick", brick); d.fight("brick", brick);
    assert.equal(d.state.lossCount("brick"), 3);
    assert.ok(d.state.hasFlag("easier_brick"), "the easier attempt was offered and taken");
    const e = easierFoe(scaleFoe(brick, d.state.level));
    assert.ok(e.level < brick.level && e.maxHp < brick.maxHp);
  });

  test("resting at a bench makes it the respawn point", () => {
    const d = createDriver();
    const bench = world.restStops.find((r) => r.town === "toronto");
    d.walkTo(bench.x, bench.y, { adjacent: true, stopOnSpot: false });
    d.rest(bench);
    assert.equal(d.state.respawn.town, "toronto");
    d.fight("brick", brick);
    assert.equal(d.map, world);
    assert.equal(world.townAt(d.pos.x, d.pos.y)?.id, "toronto");
  });
});

// ─────────────────────────────────────────────────────────────
describe("maps: the house, by the door", () => {
  test("walk to the house, go in, check the fridge, rest in bed, come back out", () => {
    const d = createDriver();
    const house = world.buildings.find((b) => b.door === "house");
    d.door(house);
    assert.equal(d.map.id, "house");
    const fridge = maps.house.props.find((p) => p.action === "fridge");
    d.face(fridge);
    d.rest(maps.house.restStops[0]);
    assert.equal(d.state.respawn.map, "house");
    const mat = maps.house.doors[0];
    d.walkTo(mat.x, mat.y);
    assert.equal(d.map, world, "the doormat leads outside");
    assert.ok(d.log.includes("door:world"));
  });
});

// ─────────────────────────────────────────────────────────────
describe("Fly: only towns walked into", () => {
  test("no fly target until a town is visited on foot", () => {
    const d = createDriver();
    assert.throws(() => d.fly("toronto"));
    d.walkToTown("toronto");
    d.walkToTown("ottawa");
    d.fly("toronto");
    assert.equal(world.townAt(d.pos.x, d.pos.y)?.id, "toronto");
  });
});

// ─────────────────────────────────────────────────────────────
// The systems can express Phase 2's Prologue and Pacific chapter as data
// (data/story/chapters.js) plus a small module. These are stand-ins with
// the real shape — Phase 2 replaces them with js/story/prologue.js / ch1.js.
describe("story: a Prologue + Pacific chapter as data plus a small module", () => {
  const prologue = {
    id: "prologue",
    steps: [
      { id: "fridge", label: "Look at the fridge", done: (c) => !!c.flag("fridge_seen"), target: { map: "house", x: 10, y: 3 } },
      { id: "outside", label: "Step outside", done: (c) => c.state.map === "world" && !!c.flag("fridge_seen") },
      { id: "tower_ace", label: "Beat Tower Ace on the plaza", done: (c) => !!c.flag("beat:tower_ace") },
    ],
    hooks: { battleWon: (c, id) => { c.setFlag(`beat:${id}`); return true; } },
  };
  const ch1 = {
    id: "ch1",
    steps: [
      { id: "vancouver", label: "Reach Vancouver", done: (c) => c.state.hasVisitedTown("vancouver") },
      { id: "warden", label: "Earn the Swell Stamp", done: (c) => c.state.hasStamp("tide_warden") },
      { id: "tofino", label: "Surf to Tofino", done: (c) => c.state.hasVisitedTown("tofino") },
    ],
  };

  test("sealed regions, steps, a stamp that grants Surf, and the next chapter's banner", { timeout: 60000 }, () => {
    const d = createDriver({ modules: { prologue, ch1 }, save: { version: 2, introSeen: true, pos: { ...maps.house.entry, dir: "up", map: "house" } } });
    assert.equal(d.story.legacy, false);
    assert.equal(d.map.id, "house");
    // The Pacific is sealed during the Prologue: no path west
    d.door(maps.house.doors[0]);
    const van = world.flyPointById("vancouver");
    assert.equal(d.canWalkTo(van.x, van.y), false, "Vancouver is sealed in the Prologue");
    assert.equal(d.story.hasAbility("fly"), false, "no legacy kit");
    // Prologue
    d.door(world.buildings.find((b) => b.door === "house"));
    d.face(maps.house.props.find((p) => p.action === "fridge"));
    d.story.setFlag("fridge_seen");
    d.story.poll();
    d.walkTo(maps.house.doors[0].x, maps.house.doors[0].y);
    assert.ok(d.story.isStepDone("outside", "prologue"));
    const ace = world.duelists.find((x) => x.id === "tower_ace");
    d.beat("tower_ace", config.duelists.tower_ace, ace);
    assert.equal(d.story.currentId, "ch1");
    assert.ok(d.story.isComplete("prologue"));
    assert.ok(d.story.hasAbility("flash"), "the Prologue grants Flash");
    assert.equal(d.story.regionState("pacific"), "open");
    // Chapter 1
    if (d.map !== world) d.door(maps.house.doors[0]);
    d.walkToTown("vancouver");
    assert.ok(d.story.isStepDone("vancouver", "ch1"));
    const warden = world.duelists.find((x) => x.id === "tide_warden");
    d.beat("tide_warden", config.duelists.tide_warden, warden);
    assert.ok(d.state.hasStamp("tide_warden"));
    assert.ok(d.story.hasAbility("surf"));
    if (d.map !== world) { d.door(maps.house.doors[0]); }
    d.walkToTown("tofino");
    assert.ok(d.story.isComplete("ch1"), "Chapter 1 done");
    assert.equal(d.story.currentId, "int1");
    assert.equal(d.story.legacy, true, "int1 isn't built: back to legacy mode");
  });
});
