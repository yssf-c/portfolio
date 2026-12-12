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
// Story verbs (Phase 2): the chapter scripts run for real against a mock
// RUNTIME (ctx.ui) — say / ask / fight / minigame / magnet … — so a test
// plays the story step by step exactly as main.js would:
//   d.talk(id)                walk up to a story actor / npc / prop / sign / building and interact
//   await d.settle()          let the running scene finish
//   d.answers.push(k)         the next ask() picks choice k (default 0)
//   d.said                    every line the scenes said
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
import { CHAPTER_MODULES, FRONTIER } from "../public/travels/js/story/index.js";
import { magnetByMoment } from "../public/travels/data/magnets.js";
import { FOES } from "../public/travels/data/foes.js";
import { stampByKeeper } from "../public/travels/data/stamps.js";
import { planRun } from "../public/travels/js/game/setpiece.js";
import { TIDE_RUN, BAGELS_RUN } from "../public/travels/js/story/ch2.js";
import { inLight } from "../public/travels/js/game/visibility.js";
import { G } from "../public/travels/js/game/tiles.js";

const world = buildWorld();
const maps = buildMaps(world);
const stickers = buildStickers(config.magnets);

function memoryStorage(seed = {}) {
  const m = new Map(Object.entries(seed));
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
}

/** A headless player. Mirrors main.js: same walker, same hooks, same rules. */
function createDriver({ modules = {}, frontier = null, save = null, seed = 7 } = {}) {
  const storage = memoryStorage(save ? { [STORAGE_KEY]: JSON.stringify(save) } : {});
  const state = createGameState({
    storage, stickers, spawn: world.spawn,
    isWalkable: (x, y, m = "world") => !!maps[m] && maps[m].inBounds(x, y) && !maps[m].isSolid(x, y),
    sideQuests: config.sideQuests, inventory: config.inventory, wildlife: config.wildlife, arcs: config.arcs, duelistIds: Object.keys(config.duelists),
  });
  state.load();
  const story = createStory({ state, modules, frontier, legacyTracker: createLegacyTracker({ state, config, world }), regions: Object.keys(world.looks) });
  state.setAbilityProvider(story.hasAbility);
  const rng = seededRng(seed);
  const log = [];
  const pending = [];
  let map = maps[state.map] || world;
  const walker = () => createWalker(map, story.walkerOptions(map));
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
        if (town && town.id !== d.lastTown) {
          d.lastTown = town.id;
          const r = story.dispatch("enterTown", town);
          if (r && typeof r.then === "function") pending.push(r);
        }
        if (!town) d.lastTown = null;
        if (town && state.visitTown(town.id)) log.push(`visit:${town.id}`);
      }
      const e = map.entityAt(x, y);
      if (e?.type === "item" && !state.hasFoundItem(e.ref.id)) { state.findItem(e.ref.id, e.ref.item, e.ref.count || 1); log.push(`item:${e.ref.id}`); }
      const door = map.doorAt?.(x, y);
      if (door) { d.useDoor(door); story.poll(); return null; }
      story.poll();
      const trig = story.triggerAt(map.id, x, y);
      if (trig) { pending.push(trig.run()); log.push(`trigger:${trig.id}`); return { trigger: trig.id }; }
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
        if (spot?.trigger) return { trigger: spot.trigger, path };
        if (spot && stopOnSpot) return { spotted: spot.traveller, path };
        if (map !== w.world) return { path }; // a door moved us
      }
      return { path };
    },
    canWalkTo(x, y, opts = {}) { const p = pos(); return !!findPath(walker(), p.x, p.y, x, y, { maxNodes: 200000, ...opts }); },
    walkToTown(id) { const f = world.flyPointById(id); return d.walkTo(f.x, f.y); },
    face(e) { return d.walkTo(e.x, e.y, { adjacent: true }); },

    useDoor(door) {
      const r = story.dispatch("door", door);
      if (r && typeof r.then === "function") { pending.push(r); return; }
      const to = door.doorTo || door.to;
      d.setMap(maps[to.map], to.x, to.y, to.dir);
      log.push(`door:${to.map}`);
      const trig = story.triggerAt(to.map, to.x, to.y);
      if (trig) pending.push(trig.run());
    },
    /** Bump a door building (or step on a doormat) to go through. */
    door(b) { if (map === world) d.face({ x: b.x + Math.floor(b.w / 2), y: b.y + b.h - 1 }); d.useDoor(b); },

    /** Seeded battle with the packed carry-on; the same loss rules as main.js. */
    fight(id, spec, { soft = false } = {}) {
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
      } else if (soft) {
        state.restoreAll();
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

    // ── story ──
    said: [], answers: [], lastTown: null,
    async settle() { while (pending.length) await pending.shift(); story.poll(); },
    /** Find what `id` names on this map: a story actor, npc, prop, sign (title) or building (name / action). */
    find(id) {
      const a = story.actors(map.id).find((x) => x.id === id);
      if (a) return { kind: "actor", ref: a };
      const hid = story.hidden();
      const n = map.npcs.find((x) => x.id === id && !hid.has(x.id));
      if (n) return { kind: "npc", ref: n };
      const p = (map.props || []).find((x) => x.id === id);
      if (p) return { kind: "prop", ref: p };
      const sg = map.signs.find((x) => x.title === id);
      if (sg) return { kind: "sign", ref: sg };
      const b = map.buildings.find((x) => x.name === id || x.action === id);
      if (b) return { kind: "building", ref: b };
      return null;
    },
    /** Walk up to `id` and interact; the scene runs (await d.settle()). */
    talk(id) {
      const t = d.find(id);
      if (!t) throw new Error(`nothing called ${id} on ${map.id}`);
      const ref = t.ref;
      if (t.kind === "building") d.face({ x: ref.x + Math.floor(ref.w / 2), y: ref.y + ref.h - 1 });
      else d.face(ref);
      const r = story.dispatch(t.kind, ref);
      if (!r) throw new Error(`${t.kind} ${id}: no story handler`);
      if (typeof r.then === "function") pending.push(r);
      log.push(`talk:${id}`);
      return d.settle();
    },
  };
  // The mock runtime: what main.js's createRuntime() does, minus the DOM
  const ui = {
    async say(lines) { for (const l of [].concat(lines)) d.said.push(String(l)); },
    async ask(line) { d.said.push(String(line)); return d.answers.length ? d.answers.shift() : 0; },
    async banner(id) { log.push(`banner:${id}`); },
    toast() {}, passiveName: () => "",
    async fight(foeId, { id = foeId, soft = false } = {}) {
      const spec = FOES[foeId] || config.duelists[foeId];
      const res = d.fight(id, spec, { soft });
      if (res.outcome === "won") state.addXp(spec.xp || 0);
      return res.outcome;
    },
    async minigame(id, opts = {}) {
      if (id === "hoop") return { won: true, score: 100 };
      const mod = await import(`../public/travels/js/minigames/${id}.js`);
      const r = mod.solve(opts);
      assert.ok(r.won, `${id} solve() wins`);
      log.push(`minigame:${id}`);
      return { won: true, score: r.score || 100 };
    },
    async magnet(momentId) {
      const m = story.moment(momentId) || magnetByMoment(momentId);
      if (m) { state.collect(m.id); log.push(`magnet:${m.id}`); }
      return m;
    },
    async stamp(keeperId) { const st = stampByKeeper(keeperId); if (st && !state.hasStamp(st.id)) state.addStamp(st.id); state.defeatDuelist(keeperId, 0); log.push(`stamp:${keeperId}`); },
    grant(id) { state.grantAbility(id); },
    learn(id) { if (id === "skyline_focus") state.defeatDuelist("tower_ace", 0); else state.learnMove(id); },
    heal() { state.restoreAll(); },
    hurt(n) { return state.damageHp(n); },
    xp(n) { state.addXp(n); },
    items(list) { for (const [id, n] of list) { const have = state.bagCount(id); if (have < n) state.addItem(id, n - have); } },
    respawn(town) {
      if (town === "ottawa") { const r = maps.house.restStops[0]; state.setRespawn({ map: "house", x: r.x, y: r.y + 1, dir: "down", town }); return; }
      const r = world.restStops.find((x) => x.town === town);
      if (r) state.setRespawn({ map: "world", x: r.x, y: r.y + 1, dir: "up", town });
    },
    async goto(mapId, x, y, dir) { d.setMap(maps[mapId] || world, x, y, dir); },
    async flight(town, at = null) {
      const fp = world.flyPointById(town);
      if (at?.map && at.map !== "world") d.setMap(maps[at.map], at.x, at.y, at.dir);
      else d.setMap(world, fp.x, fp.y, "down");
      state.visitTown(town);
      log.push(`flight:${town}`);
    },
    async walk() {}, face() {}, async emote() {}, async wait() {},
    atmosphere(p) { if (p) log.push(`atmosphere:${p}`); },
    async screen(lines) { for (const l of lines) d.said.push(String(l)); },
    async fridge(tab = "magnets") { log.push(tab === "magnets" ? "fridge" : `fridge:${tab}`); },
    // Set pieces: a timed run is played along a real A* path at walking pace
    // (planRun: the same rules main.js ticks), a beam is aimed at the figure
    async run(spec, text) {
      const m = maps[spec.map] || world;
      const w = createWalker(m, story.walkerOptions(m));
      const pts = [spec.start, ...(spec.checkpoints || [])];
      const g = spec.goal;
      const path = [{ x: spec.start.x, y: spec.start.y }];
      for (let i = 1; i <= pts.length; i++) {
        const from = path[path.length - 1];
        const to = i < pts.length ? pts[i] : null;
        const leg = to ? findPath(w, from.x, from.y, to.x, to.y, { maxNodes: 200000 })
          : findPath(w, from.x, from.y, Math.floor((g.x0 + g.x1) / 2), g.y0, { maxNodes: 200000 });
        assert.ok(leg, `${spec.id}: a path exists`);
        path.push(...leg);
      }
      const r = planRun(spec, path, d.runPace || 150);
      log.push(`run:${spec.id}:${r.won ? "won" : r.reason}`);
      d.said.push(text.title);
      assert.ok(r.won, `${spec.id}: walking the route at a walking pace wins (${r.reason} at ${r.at}ms)`);
      const end = path[r.step];
      d.setMap(m, end.x, end.y, "up");
      return { won: true, fails: 0 };
    },
    async beam(spec, text) {
      const fig = spec.spots.find((x) => x.figure);
      const light = { ...spec.light, angle: Math.atan2(fig.y - spec.light.y, fig.x - spec.light.x) };
      assert.ok(inLight(light, fig.x, fig.y), "the beam can light the figure");
      for (const x of spec.spots.filter((s) => !s.figure)) assert.ok(!inLight(light, x.x, x.y), `aimed at the figure, ${x.id} stays dark`);
      log.push("beam:won");
      d.said.push(text.title);
      return { won: true, fails: 0 };
    },
    steal(ids) { const t = state.steal(ids); log.push(`steal:${t.length}`); return t; },
    restore(ids) { return state.restoreStolen(ids); },
    visibility() {}, sound() {}, camera() {},
    async drive(label, mapId, x, y, dir) { d.setMap(maps[mapId] || world, x, y, dir); log.push(`drive:${x},${y}`); },
    async photo(spotId) { const sp = world.photoSpots.find((p) => p.id === spotId); state.savePhoto({ spotId, title: sp.subject, city: sp.city, zone: sp.city, x: sp.x, y: sp.y, theme: "night", at: 1 }); log.push(`photo:${spotId}`); },
    refresh() {},
  };
  story.setRuntime(ui);
  story.poll(); // like main.js on boot: steps already satisfied by the save count as done
  d.ui = ui;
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
    assert.equal(d.story.legacy, false, "once the Prologue is built the story never drops back to legacy mode");
    assert.equal(d.story.frontier, true, "int1 has no module here: the story waits at the frontier");
  });
});

// ─────────────────────────────────────────────────────────────
// PHASE 2 — the real chapters, played through the story engine with the
// mock runtime: every walk is a real A* path with the abilities and seals
// of that moment (reachability), every battle a seeded simulation with the
// packed carry-on, every minigame proven winnable by its solve().
const story2 = (save = null) => createDriver({ modules: CHAPTER_MODULES, frontier: FRONTIER, save });

/** Walk to (x, y); scenes that trigger on the way play out first. */
async function go(d, x, y, opts = {}) {
  for (let k = 0; k < 12; k++) {
    const r = d.walkTo(x, y, { stopOnSpot: false, ...opts });
    const before = d.pos;
    await d.settle();
    if (!r.trigger) return r;
    const p = d.pos;
    if (p.map !== before.map || Math.abs(p.x - before.x) + Math.abs(p.y - before.y) > 1) return r; // the scene moved Youssef
    if (opts.adjacent ? Math.abs(p.x - x) + Math.abs(p.y - y) === 1 : p.x === x && p.y === y) return r;
  }
  throw new Error(`never reached ${x},${y}`);
}
/** Talk until `done()` (a lost battle wakes Youssef at the rest stop: walk back). */
async function until(d, id, done, { answers = [], back = null } = {}) {
  for (let k = 0; k < 8; k++) {
    d.answers.push(...answers);
    if (back && d.map.id !== back.map) await back.go();
    await d.talk(id);
    d.answers.length = 0;
    if (done()) return k + 1;
  }
  throw new Error(`${id}: never done`);
}
const outOfHouse = async (d) => { if (d.map.id === "house") { const m = maps.house.doors[0]; await go(d, m.x, m.y); } };

describe("Phase 2: Prologue → Chapter 1 → Delayed, played on foot through the story", () => {
  test("a fresh save plays the whole slice into Chapter 2", { timeout: 240000 }, async () => {
    const d = story2();
    assert.equal(d.story.legacy, false, "the story is on");
    await d.story.begin(); await d.settle();
    assert.ok(d.log.includes("banner:prologue"));
    assert.equal(d.map.id, "house", "the Prologue starts at home");

    // ── PROLOGUE: the house ──
    assert.equal(d.story.currentStep().id, "fridge");
    await d.talk("fridge");
    assert.ok(d.story.isStepDone("fridge", "prologue"));
    // the door won't let you leave with the list unfinished
    const mat = maps.house.doors[0];
    d.walkTo(mat.x, mat.y); await d.settle();
    assert.equal(d.map.id, "house", "packing list first");
    for (const p of ["shelf", "desk", "table"]) await d.talk(p);
    assert.ok(d.story.isStepDone("items", "prologue"));
    await d.talk("counter");
    assert.ok(d.story.isStepDone("list", "prologue"));
    await go(d, mat.x, mat.y);
    assert.equal(d.map, world);
    assert.ok(d.story.isStepDone("outside", "prologue"));
    // the Pacific is sealed for now; Toronto (the side quest) is open
    assert.equal(d.canWalkTo(world.flyPointById("vancouver").x, world.flyPointById("vancouver").y), false);
    assert.equal(d.canWalkTo(world.flyPointById("toronto").x, world.flyPointById("toronto").y), true);
    assert.equal(d.story.hasAbility("fly"), false);
    // no Phase 1 campaign leaks: sticker capsules and the old Tower Ace are not in the story world
    assert.ok(d.story.hidden().has("tower_ace") && d.story.hidden().has("tide_warden") && d.story.hidden().has("layover_grunts"));

    // ── the hoop (optional, one shot) + Parliament Hill postcard ──
    d.answers.push(0); await d.talk("hoop");
    assert.ok(d.story.flag("p:hoop"));
    const ps = world.photoSpots.find((p) => p.id === "photo_ottawa");
    await go(d, ps.x, ps.y);
    d.state.savePhoto({ spotId: ps.id, title: ps.subject, city: ps.city, zone: ps.city, x: ps.x, y: ps.y, at: 1 });
    d.story.poll();
    assert.ok(d.story.isStepDone("parliament", "prologue"));

    // ── Atlas: passport, boarding pass, Travel Style ──
    d.answers.push(1); await d.talk("prof");
    assert.equal(d.story.flag("travel_style"), "road");
    assert.ok(d.said.some((l) => l.includes("yellowed corner of an old boarding pass")), "Atlas's past is seeded");
    assert.equal(resolveCarryOn({ state: d.state, config }).passive?.name, config.firstArcPassives.atlantic.name, "the road → Open-Road Tempo");

    // ── Lab Mate: whiteboard + practice bout (a loss wakes you at home: walk back) ──
    const lab = world.npcs.find((n) => n.id === "graph_colleague");
    await until(d, "graph_colleague", () => !!d.story.flag("p:lab"), { back: { map: "world", go: async () => outOfHouse(d) } });
    assert.ok(d.log.includes("minigame:whiteboard"));
    assert.ok(lab);
    // ── Tower Ace: soft battle, Atlas heals ──
    await d.talk("ace");
    assert.ok(d.story.flag("p:ace"));
    assert.equal(d.state.hp, d.state.maxHp, "Atlas heals you after");

    // ── the terminal: Dee, Lay, the goose, Item 47, board ──
    d.answers.push(0);
    await go(d, 147, 78);
    assert.ok(d.story.flag("lens_cap_taken"), "the goose takes Item 47");
    assert.ok(d.story.isComplete("prologue"));
    assert.ok(d.story.hasAbility("flash"), "the Prologue grants Flash");

    // ── CHAPTER 1 ──
    assert.equal(d.story.currentId, "ch1");
    assert.ok(d.log.includes("flight:vancouver") && d.log.includes("banner:ch1"));
    assert.equal(world.townAt(d.pos.x, d.pos.y)?.id, "vancouver");
    const vanBench = { map: "world", go: async () => {} };
    if (!d.story.flag("c1:audit")) await until(d, "dee", () => !!d.story.flag("c1:audit"), { answers: [0], back: vanBench });
    assert.ok(d.said.some((l) => l.startsWith("DEE: Now boarding:")), "the original motto");
    assert.ok(d.story.flag("lens_cap_missing"));
    // seawall lap → VANCOUVER magnet
    d.answers.push(0); await d.talk("STANLEY PARK SEAWALL");
    assert.ok(d.state.has("vancouver"), "VANCOUVER magnet");
    // three boards
    await d.talk("vendor");
    d.walkToTown("nanaimo"); await d.settle();
    await d.talk("Departure Bay Ferry");
    // Keeper 1: the Bar Judge
    await until(d, "bar_judge", () => !!d.story.flag("c1:judge"), { answers: [0] });
    assert.ok(d.state.hasStamp("bar_judge") && d.story.hasAbility("second_stomach"));
    assert.ok(d.state.has("nanaimo"), "NANAIMO magnet");
    d.walkToTown("victoria"); await d.settle();
    await d.talk("seal");
    assert.ok(d.story.isStepDone("boards", "ch1"), "three boards");
    // Cathedral Grove → Tofino
    const tof = world.flyPointById("tofino");
    await go(d, tof.x, tof.y);
    assert.ok(d.log.includes("trigger:c1_grove") && d.log.includes("atmosphere:grove_fog"));
    assert.ok(d.story.isStepDone("grove", "ch1"));
    // LOCALS ONLY: wax, sets, the plunge (the one battle) → paddle out
    await d.talk("local1");
    await d.talk("local2");
    await until(d, "local3", () => !!d.story.flag("c1:plunge"), { answers: [0, 0] });
    assert.ok(d.story.isStepDone("locals", "ch1"));
    if (d.pos.x !== 4) { d.answers.push(0); await d.talk("local2"); }
    assert.deepEqual([d.pos.x, d.pos.y], [4, 80], "out on the sandbar");
    // Keeper 2: the Tide Warden
    for (let k = 0; k < 8 && !d.story.flag("c1:warden"); k++) {
      if (d.pos.x > 4) { d.answers.push(0); await d.talk("local2"); }
      d.answers.push(0); await d.talk("warden");
    }
    assert.ok(d.state.hasStamp("tide_warden") && d.story.hasAbility("surf"));
    assert.ok(d.state.has("tofino"), "TOFINO magnet");
    // the bonfire memory → fly home
    d.answers.push(0);
    await go(d, 7, 84);
    assert.ok(d.log.includes("atmosphere:bonfire_night") && d.log.includes("photo:photo_tofino"));
    assert.ok(d.said.includes("TIDE WARDEN: Keep the fire low when the wind turns."));
    assert.ok(d.story.isComplete("ch1"));

    // ── INTERLUDE: DELAYED ──
    assert.equal(d.story.currentId, "int1");
    assert.equal(d.map.id, "house");
    assert.ok(d.said.includes("Vancouver, Nanaimo, Tofino. Three magnets snap onto the fridge with a clack."));
    await outOfHouse(d);
    await go(d, 145, 81);
    assert.ok(d.story.flag("i:market"));
    await go(d, 146, 78);
    assert.ok(d.said.includes("LT. FINAL CALL: Attention passengers. There are no passengers."));
    assert.ok(d.said.includes("Beside you, Prof. Atlas goes completely still for one second."));
    assert.ok(d.story.isComplete("int1"));
    assert.ok(d.story.hasAbility("min_cut") && d.story.hasAbility("fly"));

    // ── Chapter 2 is built: the car leaves the driveway straight away ──
    assert.equal(d.story.currentId, "ch2");
    assert.equal(d.story.frontier, false);
    assert.ok(d.said.includes("CREW: Motion denied. Track four stays."), "the playlist vote");
    assert.ok(d.log.includes("banner:ch2"));
    assert.equal(world.townAt(d.pos.x, d.pos.y)?.id, "montreal", "the car drops the crew in Montréal");
    assert.equal(d.story.regionState("maritimes"), "open", "the road east opens");
    assert.equal(d.story.currentStep().id, "bagels");
    d.fly("tofino");
    assert.equal(world.townAt(d.pos.x, d.pos.y)?.id, "tofino", "fly to any town walked into");
    assert.equal(d.story.hasAbility("ferry_pass"), false, "no legacy kit");
  });

  test("the long way home: Route 1 on foot through the Rockies ends Chapter 1", { timeout: 120000 }, async () => {
    const d = story2(buildWarpSave("c1-bonfire", { world, maps }));
    d.answers.push(1); // WALK ROUTE 1
    await go(d, 7, 84);
    assert.ok(d.story.flag("c1:walk"));
    assert.equal(d.story.currentId, "ch1");
    const ott = world.flyPointById("ottawa");
    await go(d, ott.x, ott.y);
    assert.ok(d.story.isComplete("ch1"), "walking into Ottawa ends the chapter");
    assert.equal(d.story.currentId, "int1");
    assert.equal(d.story.currentStep().id, "fridge");
  });

  test("side quest: the EdgeWalk dare in Toronto", { timeout: 60000 }, async () => {
    const d = story2(buildWarpSave("ch-side_toronto", { world, maps }));
    assert.ok(d.story.sideActive("side_toronto"));
    assert.equal(d.story.tracker().kind, "side", "in Toronto the HUD follows the side quest");
    d.state.addItem("croissant", -9); d.state.addItem("mint_tea", -9);
    d.answers.push(0); await d.talk("toronto_friend");
    assert.ok(d.state.bagCount("croissant") >= 3 && d.state.bagCount("mint_tea") >= 3, "the food crawl refills snacks");
    d.door(world.buildings.find((b) => b.door === "cn_tower"));
    await d.settle();
    assert.equal(d.map.id, "cn_tower", "the ring is its own map");
    assert.ok(d.story.isStepDone("tower", "side_toronto"));
    d.answers.push(0); await d.talk("ring_ace");
    assert.ok(d.story.isComplete("side_toronto"));
    assert.ok(resolveCarryOn({ state: d.state, config }).moves.some((m) => m.id === "skyline_focus"), "SKYLINE FOCUS");
    // back down
    const mat = maps.cn_tower.doors[0];
    await go(d, mat.x, mat.y);
    assert.equal(d.map, world);
  });

  test("every story warp lands on a reachable tile with a reachable next target", () => {
    for (const id of ["ch-prologue", "ch-ch1", "ch-int1", "ch-side_toronto", "ch-ch2", "p-lab", "p-ace", "p-terminal", "c1-judge", "c1-grove", "c1-locals", "c1-warden", "c1-bonfire", "i-tape", "cn-ring",
      "c2-bagels", "c2-quebec", "c2-detour", "c2-hill", "c2-tide", "c2-fog", "c2-gale", "ch-int2", "i2-fridge", "ch-ch3"]) {
      const d = story2(buildWarpSave(id, { world, maps }));
      const m = d.map;
      assert.ok(!d.walker.isSolid(d.pos.x, d.pos.y), `${id}: stands on a walkable tile`);
      const t = d.story.tracker();
      assert.ok(t && (t.text || t.kind === "frontier"), `${id}: the HUD says what's next`);
      if (t.target && (t.target.map || "world") === m.id) {
        assert.ok(d.canWalkTo(t.target.x, t.target.y, { adjacent: true }) || d.canWalkTo(t.target.x, t.target.y), `${id}: ${t.text} is reachable`);
      }
    }
  });
});

// ─────────────────────────────────────────────────────────────
// PHASE 3a — Chapter 2 (the Atlantic Road) and the Empty Fridge, played
// from an end-of-Phase-2 save (the story sitting at the driveway).
/** Walk an A* path that treats some tiles as walls (Magnetic Hill's gravel). */
async function goAvoiding(d, x, y, avoid) {
  const w = d.walker;
  const guard = { ...w, isSolid: (tx, ty) => w.isSolid(tx, ty) || avoid(tx, ty) };
  const p = d.pos;
  const path = findPath(guard, p.x, p.y, x, y, { maxNodes: 200000 });
  assert.ok(path, `a safe path to ${x},${y}`);
  for (const s of path) {
    const r = d.arrive(s.x, s.y);
    if (r?.trigger) { await d.settle(); return r; }
  }
  await d.settle();
  return null;
}
const gravel = (x, y) => maps.magnetic_hill.groundAt(x, y) === G.GRAVEL;
const duelist = async (d, id) => {
  const du = world.duelists.find((x) => x.id === id);
  d.face(du);
  const r = d.story.dispatch("duelist", du);
  assert.ok(r, `${id}: the story owns this duel`);
  await r; await d.settle();
};

describe("Phase 3a: Chapter 2 → the Empty Fridge, on foot through the story", () => {
  test("an end-of-Phase-2 save drives east, plays every beat, and ends at the Chapter 3 frontier", { timeout: 240000 }, async () => {
    const d = story2(buildWarpSave("ch-ch2", { world, maps }));
    assert.equal(d.story.currentId, "ch2");
    assert.equal(d.story.frontier, false);
    assert.equal(d.story.currentStep().id, "depart", "the save picks up at the car");
    const startMagnets = d.state.collectedCount;

    // ── the car: "Track four stays" ──
    await d.talk("c2_crew");
    assert.ok(d.said.includes("CREW: Five friends, one car, one playlist on repeat. Vote to skip?"));
    assert.ok(d.said.includes("CREW: Motion denied. Track four stays."));
    assert.ok(d.log.includes("banner:ch2"));
    assert.equal(world.townAt(d.pos.x, d.pos.y)?.id, "montreal");
    assert.equal(d.story.areaAt("world", d.pos.x, d.pos.y)?.atmosphere, "autumn", "Montréal in October");

    // ── Montréal: warm bagels over three bridges ──
    await d.talk("montreal_baker");
    assert.ok(d.log.includes("run:bagels:won"), "three bridges, then the crew, before the bagels cool");
    assert.ok(d.said.includes("Cross all three Lachine Canal bridges before the bagels cool."));
    assert.ok(d.state.has("montreal"), "MONTRÉAL magnet");

    // ── the Maritime Road refuses until Québec is done ──
    await go(d, 195, 91);
    assert.ok(d.said.includes("CREW: Québec first! We promised the old walls a visit."));
    assert.ok(!d.story.flag("c2:detour"));

    // ── Québec: the tout, three doors, three phrases ──
    await go(d, 191, 47);
    assert.ok(d.said.includes("GATE TOUT: Official detour map! Twenty bucks. Nobody gets past the rampart without one."));
    assert.ok(d.said.includes("LOCAL: Don't pay him. Knock on three doors, learn three greetings, walk right in."));
    // the walls are whole: no way in but the gate (the tout stands in it)
    assert.equal(d.canWalkTo(191, 40), false, "no back way into the old city");
    await d.talk("c2_tout");
    assert.ok(!d.story.flag("c2:quebec"), "no doors knocked: no gate");
    for (const name of ["Rue Sous-le-Fort", "Rue du Cul-de-Sac", "Rue Champlain"]) await d.talk(name);
    assert.ok(d.said.includes("RESIDENT: Bonjour! And \"Merci bien\" seals any door."));
    await d.talk("c2_tout");
    assert.ok(d.log.includes("minigame:phrases"));
    assert.ok(d.said.includes("GATE TOUT: Wait - you actually speak to people here? Fine, go through."));
    assert.ok(d.state.has("quebec_city"), "QUÉBEC CITY magnet");
    assert.ok(d.canWalkTo(world.flyPointById("quebec_city").x, world.flyPointById("quebec_city").y), "inside the walls");

    // ── the lying detour signs ──
    const mon = world.flyPointById("moncton");
    await go(d, mon.x, mon.y);
    assert.ok(d.log.includes("minigame:detour"));
    assert.ok(d.said.includes("LAB MATE (TEXT): It's a cycle. Find the edge that isn't on it."));
    assert.ok(d.said.includes("CREW: Wait. Didn't we pass that exact moose statue twenty minutes ago?"));
    assert.ok(d.story.flag("c2:detour"));
    await go(d, mon.x, mon.y);

    // ── Magnetic Hill: inverted, gravel rolls you back (hint after 2, tow after 3) ──
    const hill = world.buildings.find((b) => b.door === "magnetic_hill");
    d.door(hill); await d.settle();
    assert.equal(d.map.id, "magnetic_hill");
    assert.ok(maps.magnetic_hill.invertControls && maps.magnetic_hill.noClickWalk);
    assert.ok(d.said.includes("LAB MATE (HINT): Controls are inverted here. Push opposite where you want to step."));
    assert.ok(d.said.includes("Magnetic Hill: park in neutral and your car rolls UPHILL. Physics is on holiday."), "the owner's line stays");
    d.arrive(5, 9); await d.settle();
    assert.deepEqual([d.pos.x, d.pos.y], [6, 9], "gravel: back to the bottom");
    d.arrive(7, 9); await d.settle();
    assert.ok(d.said.includes(d.said.find((l) => l.startsWith("LAB MATE (HINT): Stay on the grey road"))), "a hint after two slips");
    // the third slip offers the tow — decline, climb it properly
    d.answers.push(0);
    d.arrive(5, 9); await d.settle();
    assert.ok(d.said.includes("CREW: Want a tow up the hill? We brought rope. Why did we bring rope?"), "a skip after three");
    for (let k = 0; k < 8 && !d.story.flag("c2:magnetist"); k++) {
      if (d.map.id !== "magnetic_hill") { d.door(hill); await d.settle(); }
      await goAvoiding(d, 6, 2, gravel);
    }
    assert.ok(d.state.hasStamp("magnetist") && d.story.hasAbility("dowse"), "POLARITY STAMP → Dowse");
    assert.ok(d.said.includes("MAGNETIST: One warning, traveller. A man in linen was here buying up every magnet rack."));
    assert.equal(d.map, world, "back out on the hill road");

    // ── Aya ──
    await d.talk("aya");
    assert.ok(d.said.includes("AYA: YOUSSEF! Five friends, one car, and somehow everyone still talking!"));
    assert.ok(d.story.flag("c2:aya"));

    // ── Hopewell: the tide cave ──
    const stairs = world.buildings.find((b) => b.door === "tide_cave");
    for (let k = 0; k < 8 && !d.story.flag("c2:tide"); k++) {
      if (d.map.id !== "tide_cave") { d.door(stairs); await d.settle(); }
      assert.equal(d.map.id, "tide_cave");
      d.answers.push(0);
      await go(d, 7, 17);
    }
    assert.ok(d.said.includes("DEE: Now boarding: a scenic four-hour detour."), "motto variant 3");
    assert.ok(d.log.includes("run:tide:won"), "the Fundy tide, raced at a walking pace");
    assert.ok(d.state.has("moncton"), "MONCTON magnet");
    assert.equal(d.map, world);

    // ── Halifax in fog ──
    const hal = world.flyPointById("halifax");
    await go(d, hal.x, hal.y);
    assert.ok(d.said.includes("LAB MATE (HINT): Wait for the Citadel noon gun. It clears the fog for one beat."));
    const area = d.story.areaAt("world", d.pos.x, d.pos.y);
    assert.equal(area?.id, "c2_fog");
    assert.equal(area.visibility.mode, "fog");
    assert.ok(area.visibility.lights.some((l) => l.kind === "beam"), "the lighthouse beam turns in the fog");
    await d.talk("lighthouse");
    assert.ok(!d.story.flag("c2:beam"), "the noon gun first");
    await d.story.dispatch("pulse", "noon_gun"); await d.settle();
    assert.ok(d.said.includes("BOOM! The noon gun cracks the fog. The second lantern sits on bare rocks."));
    for (let k = 0; k < 8 && !d.story.flag("c2:lantern"); k++) {
      if (d.map.id !== "world" || world.townAt(d.pos.x, d.pos.y)?.id !== "halifax") await go(d, hal.x, hal.y);
      d.answers.push(0);
      await d.talk("lighthouse");
    }
    assert.ok(d.log.includes("beam:won"));
    assert.ok(d.said.includes("OLD LANTERN: Now hold on, friend! Just guiding folk to a lovely forty-dollar roll."));
    assert.equal(d.story.areaAt("world", hal.x, hal.y), null, "the fog lifts");

    // ── the Gale Captain → the first wave → the drive home ──
    d.answers.push(0, 0, 0, 0, 1);
    for (let k = 0; k < 8 && !d.story.flag("c2:gale"); k++) {
      if (d.map.id !== "world" || world.townAt(d.pos.x, d.pos.y)?.id !== "halifax") await go(d, hal.x, hal.y);
      await duelist(d, "gale_captain");
    }
    assert.ok(d.state.hasStamp("gale_captain") && d.story.hasAbility("ferry_pass"));
    assert.ok(d.said.includes("GALE CAPTAIN: ATLANTIC STAMP's yours. That's your ferry pass to Lisbon."));
    assert.ok(d.state.has("halifax"), "HALIFAX magnet");
    assert.ok(d.said.includes("CREW: Gone in ten minutes. Worth every crumb.") || d.said.some((l) => l.startsWith("CREW: Correct choice") || l.startsWith("CREW: Bold.")), "the snack stop");
    assert.ok(d.story.isComplete("ch2"), "Chapter 2 done");
    assert.equal(d.state.collectedCount, startMagnets + 4, "four Chapter 2 magnets");

    // ── INTERLUDE: THE EMPTY FRIDGE ──
    assert.equal(d.story.currentId, "int2");
    assert.ok(d.log.includes("banner:int2"));
    const house = world.buildings.find((b) => b.door === "house");
    d.door(house); await d.settle();
    assert.ok(d.said.includes("The front door is ajar. The kitchen light is off."));
    assert.equal(d.map.id, "house");
    const before = { count: d.state.collectedCount, moves: resolveCarryOn({ state: d.state, config }).moves.map((m) => m.id) };
    await d.talk("fridge");
    assert.ok(d.log.includes("steal:7"));
    assert.equal(d.state.collectedCount, before.count - 7, "seven magnets leave the fridge (and the HUD / Stickerdex count)");
    for (const id of ["vancouver", "nanaimo", "tofino", "montreal", "quebec_city", "moncton", "halifax"]) {
      assert.equal(d.state.has(id), false, `${id} is gone`);
      assert.ok(d.state.knows(id) && d.state.isStolen(id), `${id}: stolen, still remembered`);
    }
    assert.deepEqual(resolveCarryOn({ state: d.state, config }).moves.map((m) => m.id), before.moves, "learned moves stay usable");
    assert.ok(d.said.includes('Taped to the door on heavy cream stock: "Acquired for the collection. C."'));
    assert.ok(d.said.includes("On the floor: one grey-and-white goose feather."));
    await d.talk("i2_lab");
    assert.ok(d.said.includes("LAB MATE: Thought so. He took the magnets. He can't take the trips."));
    assert.ok(d.said.includes("PROF. ATLAS: Go get your fridge back, YOUSSEF."));
    assert.ok(d.story.isComplete("int2"));

    // ── the Chapter 3 frontier ──
    assert.equal(d.story.currentId, "ch3");
    assert.equal(d.story.frontier, true);
    assert.match(d.story.tracker().title, /RIVIERA/);
    assert.ok(d.story.flag("ticket:ams"), "the Amsterdam ticket");
    assert.equal(d.story.regionState("france"), "sealed");
    await outOfHouse(d);
    await d.talk("f3_atlas");
    // Chapter 3 gives the seven back
    assert.equal(d.state.restoreStolen().length, 7);
    assert.equal(d.state.collectedCount, before.count);
  });

  test("a reload in the middle of the tide race restarts it from the cave mouth", async () => {
    const d = story2({ ...buildWarpSave("c2-tide", { world, maps }), pos: { x: 7, y: 9, dir: "up", map: "tide_cave" } });
    d.story.setFlag("c2:cave_seen"); d.story.setFlag("c2:cave_fight");
    const r = d.story.resume();
    assert.ok(r, "the tide comes back in");
    await r; await d.settle();
    assert.ok(d.said.includes("The tide is coming back in! The water is already at the cave mouth - run!"));
    assert.ok(d.state.has("moncton") && d.story.flag("c2:tide"));
  });

  test("a reload in the Halifax fog is still foggy; a calm save resumes nothing", () => {
    const d = story2(buildWarpSave("c2-fog", { world, maps }));
    assert.equal(d.story.areaAt("world", d.pos.x, d.pos.y)?.id, "c2_fog");
    assert.equal(d.story.resume(), null);
  });

  test("the tide is a real race: a hesitant walker is caught, the bagels go cold for a dawdler", async () => {
    const d = story2(buildWarpSave("c2-tide", { world, maps }));
    d.runPace = 260; // much slower than walking
    await assert.rejects(d.ui.run(TIDE_RUN, { title: "T" }), /walking the route/);
    d.runPace = 400;
    await assert.rejects(d.ui.run(BAGELS_RUN, { title: "B" }), /walking the route/);
  });
});
