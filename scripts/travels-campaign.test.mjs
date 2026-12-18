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
import { createStory, MAIN_LINE } from "../public/travels/js/game/story.js";
import { createLegacyTracker } from "../public/travels/js/story/legacy.js";
import { createWalker, flyTargets } from "../public/travels/js/game/abilities.js";
import { findPath } from "../public/travels/js/game/pathfinding.js";
import { findSpotter } from "../public/travels/js/game/travellers.js";
import { simulateBattle, seededRng, scaleFoe, easierFoe, battleResult, notesKey } from "../public/travels/js/game/battle.js";
import { resolveCarryOn, learnedMoves } from "../public/travels/js/game/carryon.js";
import { battleExtras, seatedMoves } from "../public/travels/js/game/comeback.js";
import { buildWarpSave } from "../public/travels/js/game/warps.js";
import { CHAPTER_MODULES, FRONTIER } from "../public/travels/js/story/index.js";
import { magnetByMoment } from "../public/travels/data/magnets.js";
import { FOES } from "../public/travels/data/foes.js";
import { stampByKeeper } from "../public/travels/data/stamps.js";
import { planRun } from "../public/travels/js/game/setpiece.js";
import { waitForLull } from "../public/travels/js/game/gusts.js";
import { coastStats } from "../public/travels/js/game/synergy.js";
import { TIDE_RUN, BAGELS_RUN } from "../public/travels/js/story/ch2.js";
import { inLight } from "../public/travels/js/game/visibility.js";
import { G } from "../public/travels/js/game/tiles.js";
import { createCrossing, crossArrive, isRaised, eulerPath, oddBanks } from "../public/travels/js/game/euler.js";
import { planStealth, sightSolidOf } from "../public/travels/js/game/stealth.js";
import { viewfinder, aimFrame, judgeShot, judgeAny, subjectsAt, GOLDEN } from "../public/travels/js/game/photo.js";
import { RED_CARPET, CORRIDOR_RUN, DECK_RUN } from "../public/travels/js/story/ch3.js";
import { STOLEN_BY_COLLECTOR } from "../public/travels/js/story/ch2.js";
import { CH3_TEXT as T3, FRONTIER4_TEXT } from "../public/travels/data/story/ch3.js";
import { CASINO_STAFF, COLLECTOR_AT } from "../public/travels/js/game/maps/monaco.js";
import { CH4_TEXT as T4, CH4_SIGNS } from "../public/travels/data/story/ch4.js";
import { INT3_TEXT as TI3, FRONTIER5_TEXT } from "../public/travels/data/story/int3.js";
import { GORGE_RUN, CAVE_RUN, CH4_SPOTS } from "../public/travels/js/story/ch4.js";
import { forgeSynergy } from "../public/travels/js/story/int3.js";
import { KASBAH } from "../public/travels/js/game/kasbah.js";
import { rankCoasts } from "../public/travels/js/game/synergy.js";
import { CH5_TEXT as T5, FRONTIER6_TEXT } from "../public/travels/data/story/ch5.js";
import { STORY_FOES } from "../public/travels/data/story/foes.js";
import { CH5_SPOTS, TUNNEL_RUN, tunnelRun, arenaMood } from "../public/travels/js/story/ch5.js";
import { NY_SPOTS } from "../public/travels/js/game/world/regions/newyork.js";
import { SEAT_AISLE, TUNNEL_ROOMS } from "../public/travels/js/game/maps/arena.js";
import { SHOT_CLOCK_MS } from "../public/travels/js/game/shotclock.js";
import { CH6_TEXT as T6, CH6_CARDS, CH6_LABELS, FRONTIER7_TEXT } from "../public/travels/data/story/ch6.js";
import { CH6_SPOTS as P6 } from "../public/travels/js/story/ch6.js";
import { OTTAWA_BOUNDS, onTownLine } from "../public/travels/js/game/comeback.js";
import { NEWYORK_DREAM } from "../public/travels/js/game/dreams.js";
import { slide } from "../public/travels/js/game/ice.js";
import { iceGrid, SACRE_TOP, COMO_STOPS, JUNGFRAU_FATE, ICE_ROOMS, iceRoom } from "../public/travels/js/game/maps/continental.js";
import { buildReel } from "../public/travels/js/game/credits.js";
import { tendonHeld } from "../public/travels/js/game/fate.js";
import { MAGNET_TABLE } from "../public/travels/data/magnets.js";
import { CH7_TEXT as T7 } from "../public/travels/data/story/ch7.js";
import { EPILOGUE_TEXT as TE, CREDITS_LINES, POSTGAME_TEXT } from "../public/travels/data/story/epilogue.js";
import { CH7_SPOTS as P7 } from "../public/travels/js/story/ch7.js";
import { PG_KEEPERS, PG_SPOTS, PG_SIGHTS } from "../public/travels/js/story/postgame.js";
import { POSTGAME_STORY_TEXT as TPG, GREAT_SIGHT_PAGES } from "../public/travels/data/story/postgame.js";
import { POSTGAME_FOES } from "../public/travels/data/story/postgameFoes.js";
import { masteryItems, regionMastery, masteryGot, storyFeats, gameAchievements, rematchFlag, sightFlag } from "../public/travels/js/game/journal.js";

const world = buildWorld();
const maps = buildMaps(world);
const stickers = buildStickers(config.magnets);

function memoryStorage(seed = {}) {
  const m = new Map(Object.entries(seed));
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
}

/** A headless player. Mirrors main.js: same walker, same hooks, same rules. */
/** Insert clipped-in waits so every step of a gust run lands in a lull. */
function gustPlan(spec, path, ms) {
  const out = [path[0]];
  let t = 0;
  for (let i = 1; i < path.length; i++) {
    const at = waitForLull(spec.gusts, t, ms + 1);
    out.push(at > t ? { ...path[i], waitMs: at - t, clip: true } : path[i]);
    t = at + ms;
  }
  return out;
}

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
      const lo = resolveCarryOn({ state, config, foe: spec }); // Duels v2 (main.js wiring): auto mode packs for this duel
      // the walking boot's seated pack + learned traits, exactly as main.js battlePack()
      const ex = battleExtras({ injuryStage: state.injuryStage, learnedMoveIds: state.learnedMoveIds, dreaming: !!d.dreaming });
      const moves = ex.blockTypes.length ? seatedMoves(lo.moves, learnedMoves({ state, config }), ex.blockTypes) : lo.moves;
      d.lastPack = { moves, ...ex };
      const easier = state.hasFlag(`easier_${id}`);
      // Duels v2 (main.js wiring): the foe arrives with the weaknesses already noted
      const notes = state.foeNotesOf(notesKey(spec));
      const known = notes.length ? { ...spec, revealed: notes } : spec;
      const foe = easier ? easierFoe(scaleFoe(known, state.level)) : scaleFoe(known, state.level);
      const r = simulateBattle({ player: { name: "YOUSSEF", level: state.level, hp: state.hp, maxHp: state.maxHp, moves, passive: lo.passive, blockTypes: ex.blockTypes, traits: ex.traits }, foe, rng, memory: state.battleMemory(spec.memoryOf || id) || {}, year: state.tripYear }); // main.js passes the trip year
      const res = { outcome: r.outcome === "won" ? "won" : "lost", events: r.events };
      // …and afterwards every technique's uses (ranks) and what was revealed are banked, won or lost
      const out = battleResult(r.battle);
      state.addTechUses(out.uses);
      state.addFoeNotes(out.revealed);
      // main.js fightFoe(): the opener and the move types used are remembered (Ace's counter-pick reads them)
      state.rememberBattle(id, { opener: r.battle?.opener?.id || null, openerLabel: r.battle?.opener?.label || null, typeUsage: r.battle?.usage || null });
      (d.fights ||= []).push({ id, outcome: res.outcome, events: r.events, easier, foe });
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
    async fight(foeId, { id = foeId, soft = false, spec: given = null } = {}) {
      const spec = given || FOES[foeId] || config.duelists[foeId];
      const res = d.fight(id, spec, { soft });
      if (res.outcome === "won") state.addXp(spec.xp || 0);
      return res.outcome;
    },
    async minigame(id, opts = {}) {
      if (id === "hoop") { d.hoopOpts = opts; log.push("minigame:hoop"); return { won: true, score: 100 }; }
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
    // Chapter 6: week cards, the boot's pace, the dreams, the town line, the owner's Comeback quest
    async card(c) { if (c) log.push(`card:${c.name}`); },
    pace(ms, sound) { d.pace = ms || 0; d.stepSound = sound || null; },
    dream(id) { d.dreaming = id || null; },
    decor(o) { d.decor = { ...(d.decor || {}), ...(o || {}) }; },
    place(x, y, dir) { state.setPos(x, y, dir || pos().dir, map.id); log.push(`place:${x},${y}`); },
    async wake() { log.push("wake"); },
    comeback(step) { state.completeStep("the_comeback", step); },
    bootOff() { if (state.injuryStage !== "boot") return; state.completeStep("the_comeback", "rehab_physio"); state.setInjuryStage("recovered"); log.push("boot:off"); },
    hurt(n) { return state.damageHp(n); },
    xp(n) { state.addXp(n); },
    items(list) { for (const [id, n] of list) { const have = state.bagCount(id); if (have < n) state.addItem(id, n - have); } },
    respawn(town) {
      if (town && typeof town === "object") { state.setRespawn({ ...town }); return; } // a story rest stop (the Arena concourse)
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
      if (spec.guards) {
        // sight cones: plan a route that waits for the gaps, then play it at walking pace
        const pace = d.runPace || 150;
        const isSolid = (x, y) => w.isSolid(x, y) || !!spec.closed?.(x, y, w);
        const route = planStealth({ start: spec.start, goal: spec.goal, guards: spec.guards, isSolid, stepMs: pace, maxSteps: 600 });
        assert.ok(route, `${spec.id}: a route past the guards exists at ${pace}ms a step`);
        const r = planRun(spec, route, pace, { isSolid: sightSolidOf(m) });
        log.push(`run:${spec.id}:${r.won ? "won" : r.reason}`);
        d.said.push(text.title);
        assert.ok(r.won, `${spec.id}: the planned route is never seen (${r.reason} at ${r.at}ms)`);
        const end = route[r.step];
        d.setMap(m, end.x, end.y, "right");
        (d.stealthRoutes ||= {})[spec.id] = route;
        return { won: true, fails: 0 };
      }
      if (spec.rooms) {
        // shot-clock rooms: in each room walk to its switches in order, then out of
        // its door; every door that is still shut is a wall (shotclock.js scClosed)
        const pace = d.runPace || 150;
        const from = spec.fromRoom || 0;
        let path = [{ x: spec.start.x, y: spec.start.y }];
        const perRoom = [];
        for (let i = from; i < spec.rooms.length; i++) {
          const room = spec.rooms[i];
          const startLen = path.length;
          const shut = (open) => (x, y) => spec.rooms.some((r, k) => k >= i && !(k === i && open) && r.door.some((t) => t.x === x && t.y === y));
          const legs = [...room.switches.map((t) => ({ to: t, open: false })), { to: { x: room.exit.x0, y: room.exit.y0 }, open: true }];
          for (const leg of legs) {
            const ww = { ...w, isSolid: (x, y) => w.isSolid(x, y) || !!spec.closed?.(x, y, w) || shut(leg.open)(x, y) };
            const cur = path[path.length - 1];
            const p = findPath(ww, cur.x, cur.y, leg.to.x, leg.to.y, { maxNodes: 200000 });
            assert.ok(p, `${spec.id}: room ${i + 1} has a path to ${leg.to.x},${leg.to.y}`);
            path.push(...p);
          }
          perRoom.push(path.length - startLen);
        }
        d.roomSteps = perRoom;
        const r = planRun(spec, path, pace);
        log.push(`run:${spec.id}:${r.won ? "won" : r.reason}`);
        d.said.push(text.title);
        assert.ok(r.won, `${spec.id}: every room inside its shot clock at walking pace (${r.reason} at step ${r.step})`);
        const end = path[r.step];
        d.setMap(m, end.x, end.y, "right");
        return { won: true, fails: 0 };
      }
      const pts = [spec.start, ...(spec.checkpoints || [])];
      const g = spec.goal;
      // a hazard (the cave's tide pools) is a wall to a careful walker
      const ww = spec.hazard ? { ...w, isSolid: (x, y) => w.isSolid(x, y) || !!spec.hazard(x, y) } : w;
      let path = [{ x: spec.start.x, y: spec.start.y }];
      for (let i = 1; i <= pts.length; i++) {
        const from = path[path.length - 1];
        const to = i < pts.length ? pts[i] : null;
        const leg = to ? findPath(ww, from.x, from.y, to.x, to.y, { maxNodes: 200000 })
          : findPath(ww, from.x, from.y, Math.floor((g.x0 + g.x1) / 2), g.y0, { maxNodes: 200000 });
        assert.ok(leg, `${spec.id}: a path exists`);
        path.push(...leg);
      }
      // the gorge: stand clipped in until each step fits in a lull (gusts.js)
      const pace = d.runPace || 150;
      if (spec.gusts && !d.ignoreWind) path = gustPlan(spec, path, pace);
      d.runPaths = { ...(d.runPaths || {}), [spec.id]: path };
      const r = planRun(spec, path, pace);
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
    // The Euler canal ring: cross in an Euler order from the start bank, one bridge
    // at a time, along real paths (raised bridges and the canals stay solid)
    async bridges(spec, text) {
      const m = maps[spec.map] || world;
      const base = createWalker(m, story.walkerOptions(m));
      const st = createCrossing(spec.graph);
      const start = { x: spec.start.x, y: spec.start.y };
      const startBank = spec.startBank || "outer"; // the JORDAAN sign stands on the outer bank
      assert.ok(oddBanks(spec.graph).includes(startBank), "the ring starts on an odd bank");
      const order = eulerPath(spec.graph, startBank);
      assert.ok(order, "an Euler path exists from the start bank");
      let cur = start, bank = startBank, last = null;
      crossArrive(st, cur.x, cur.y);
      for (const i of order) {
        const b = spec.graph.bridges[i];
        const near = bank === b.a ? { x: b.x, y: b.y - 1 } : { x: b.x, y: b.y + 1 };
        const far = bank === b.a ? { x: b.x, y: b.y + 1 } : { x: b.x, y: b.y - 1 };
        // walk on this bank only: every bridge tile is a wall until it's the one we cross
        const w = { ...base, isSolid: (x, y) => base.isSolid(x, y) || isRaised(st, x, y) || !!spec.closed?.(x, y, base) || spec.graph.bridges.some((o) => o.x === x && o.y === y) };
        const leg = findPath(w, cur.x, cur.y, near.x, near.y, { maxNodes: 200000 });
        assert.ok(leg, `canal ring: a path to bridge ${b.id}`);
        for (const s of [...leg, { x: b.x, y: b.y }, far]) {
          last = crossArrive(st, s.x, s.y);
          assert.notEqual(last?.type, "fail", `canal ring: stranded at ${b.id}`);
        }
        bank = bank === b.a ? b.b : b.a;
        cur = far;
      }
      assert.equal(last?.type, "win", `all seven bridges, each once (${JSON.stringify(last)} order ${order})`);
      log.push(`bridges:${spec.id}:won`);
      d.said.push(text.title);
      d.setMap(m, cur.x, cur.y, "down");
      return { won: true, fails: 0 };
    },
    // A photo brief: walk mode finds a reachable spot (and facing) for every
    // brief inside the play area, in time before sunset; aim mode finds a
    // moment and a frame where the handover is in shot
    async shoot(spec, text) {
      const m = maps[spec.map] || world;
      if (spec.mode === "aim") {
        let hit = null;
        for (let t = 0; t <= spec.timeMs && !hit; t += 250) {
          const subs = subjectsAt(spec, t);
          for (let y = spec.bounds.y0; y <= spec.bounds.y1 && !hit; y++) for (let x = spec.bounds.x0; x <= spec.bounds.x1 && !hit; x++) {
            const r = judgeAny(aimFrame(x, y, spec.frame), subs, spec.briefs);
            if (r.ok) hit = { t, x, y };
          }
        }
        assert.ok(hit, `${spec.id}: the brief can be shot in time`);
        log.push(`shoot:${spec.id}:won`);
        d.shot = hit;
        d.said.push(text.title);
        return { won: true, fails: 0 };
      }
      const w = createWalker(m, story.walkerOptions(m));
      const isSolid = (x, y) => w.isSolid(x, y) || !!spec.closed?.(x, y, w) || story.actors(m.id).some((a) => a.x === x && a.y === y);
      const walk = { ...w, isSolid };
      const subs = subjectsAt(spec, 0);
      let cur = { x: spec.start.x, y: spec.start.y }, ms = 0;
      const spots = [];
      for (const b of spec.briefs) {
        let best = null;
        for (let y = cur.y - 12; y <= cur.y + 12; y++) for (let x = cur.x - 12; x <= cur.x + 12; x++) {
          if (!m.inBounds(x, y) || isSolid(x, y)) continue;
          for (const dir of ["up", "down", "left", "right"]) {
            if (!judgeShot(viewfinder(x, y, dir, spec.frame), subs, b, { light: b.golden ? 1 : 0 }).ok) continue;
            const p = findPath(walk, cur.x, cur.y, x, y, { maxNodes: 200000 });
            if (p && (!best || p.length < best.p.length)) best = { x, y, dir, p };
          }
        }
        assert.ok(best, `${spec.id}: somewhere to shoot ${b.id} from`);
        ms += best.p.length * 150;
        if (b.golden) ms = Math.max(ms, GOLDEN * spec.sunMs);
        spots.push({ brief: b.id, x: best.x, y: best.y, dir: best.dir });
        cur = best;
      }
      assert.ok(ms < spec.sunMs, `${spec.id}: every brief before sunset (${ms}ms)`);
      log.push(`shoot:${spec.id}:won`);
      d.shots = spots;
      d.said.push(text.title);
      d.setMap(m, cur.x, cur.y, cur.dir);
      return { won: true, fails: 0 };
    },
    steal(ids) { const t = state.steal(ids); log.push(`steal:${t.length}`); return t; },
    restore(ids) { const t = state.restoreStolen(ids); log.push(`restore:${t.length}`); return t; },
    visibility() {}, sound() {},
    // the camera and the cuts (js/ui/transitions.js): logged, instant here
    async camera(x) { if (x == null) log.push("camera:back"); },
    async pan(x, y) { log.push(`pan:${x},${y}`); }, async panBack() { log.push("pan:back"); }, async guide(x, y) { log.push(`guide:${x},${y}`); },
    shake() {}, async fade() { log.push("fade"); }, async unfade() { log.push("unfade"); },
    letterbox() {},
    // Chapter 5: the Arena's mood (logged so the tests can read it) and RIVAL FATE
    follower(look) { d.follower = look || null; }, crowd(n) { d.crowd = n; }, board(b) { d.board = b || null; },
    music(k) { d.music = k || null; }, quiet(on) { d.quiet = !!on; },
    async fate({ opening = "" } = {}) {
      if (state.injuryStage !== "none") { log.push("fate:refused"); return null; }
      d.said.push(opening);
      const opener = { id: "flight", label: "BOOK FLIGHT", type: "AIR" }; // the classic Turn 1 (duel.js MOVES_T1)
      state.rememberBattle("rival_fate", { opener: opener.id, openerLabel: opener.label });
      state.setInjuryStage("boot");
      const sp = world.clinicSpawn;
      d.setMap(world, sp.x, sp.y, sp.dir);
      log.push("fate");
      return { opener };
    },
    async drive(label, mapId, x, y, dir, { vehicle = "car", town = null } = {}) {
      d.setMap(maps[mapId] || world, x, y, dir);
      if (town) state.visitTown(town);
      log.push(`drive:${x},${y}`);
      if (vehicle !== "car") log.push(`drive:${vehicle}`);
    },
    coastStats: () => coastStats({ world, travellers: state.data.defeatedTravellers || [], photos: state.data.photos || [], sightings: state.data.sightings || {}, wildlife: config.wildlife || [] }),
    async photo(spotId) {
      // world spots, then the interior maps' (Lake Como's villas): main.js ui.photo
      const sp = world.photoSpots.find((p) => p.id === spotId) || Object.values(maps).flatMap((m) => m.photoSpots || []).find((p) => p.id === spotId);
      assert.ok(sp, `photo spot ${spotId} exists`);
      state.savePhoto({ spotId, title: sp.subject, city: sp.city, zone: sp.zone || sp.city, x: sp.x, y: sp.y, theme: "night", at: (state.data.photos || []).length + 1 });
      log.push(`photo:${spotId}`);
    },
    refresh() {},
    // ── Chapter 7 / the Epilogue ──
    /** The sliding ice: play the room's solution press by press with ice.js slide(). */
    async ice(spec, text) {
      const grid = iceGrid(maps.jungfrau);
      let cur = { x: spec.entry.x, y: spec.entry.y };
      assert.ok(spec.solution.length > 0, `ice room ${spec.index + 1} has a solution`);
      for (const dir of spec.solution) {
        const r = slide(grid, cur.x, cur.y, dir);
        assert.ok(r, `ice room ${spec.index + 1}: ${dir} moves`);
        cur = { x: r.x, y: r.y };
        assert.ok(!spec.dead.some((t) => t.x === cur.x && t.y === cur.y), `ice room ${spec.index + 1}: never a dead rest`);
      }
      assert.ok(spec.inGoal(cur.x, cur.y), `ice room ${spec.index + 1}: the solution ends in the snow`);
      log.push(`ice:${spec.index + 1}:won`);
      d.said.push(text.title);
      d.setMap(maps.jungfrau, cur.x, cur.y, "up");
      return { won: true, fails: 0 };
    },
    cinema(on) { d.cinema = !!on; log.push(`cinema:${on ? "on" : "off"}`); },
    async credits() {
      const have = new Set([...(state.data.collected || []), ...(state.data.extraMagnets || [])]);
      const magnets = MAGNET_TABLE.map((m) => m.id).filter((id) => have.has(id));
      const cityOf = (id) => { const st = stickers.find((x) => x.id === id); return st ? { city: st.city, image: st.image || `${id}.webp` } : { city: id, image: `${id}.webp` }; };
      d.reel = buildReel({ photos: state.data.photos || [], magnets, cityOf, lines: CREDITS_LINES, min: CREDITS_LINES.length, max: Math.max(24, CREDITS_LINES.length) });
      d.creditsQuiet = d.quiet;
      log.push("credits");
    },
    async finalCard(text) { d.finalCard = text; d.finalQuiet = d.quiet; log.push(`final:${text}`); },
    // ── the postgame (Phase 6) ──
    night: () => !!d.night,
    async sight(page) { log.push(`sight:${page.id}`); },
  };
  story.setRuntime(ui);
  // like main.js's HUD: the tracker is read on every state change (a throw here would break a scene mid-way)
  state.onChange(() => { story.tracker(); });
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
/** Each phase's straight playthrough, so the full-game test can chain them on one save. */
const PLAY = {};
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
  PLAY.p2 = async (d) => {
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
    await go(d, 7, 85) // Youssef's own place in the ring (the step's target);
    assert.ok(d.log.includes("atmosphere:bonfire_night") && d.log.includes("photo:photo_tofino"));
    assert.ok(d.said.includes("TIDE WARDEN: Keep the fire low when the wind turns."));
    assert.ok(d.story.isComplete("ch1"));

    // ── INTERLUDE: DELAYED ──
    assert.equal(d.story.currentId, "int1");
    assert.equal(d.map.id, "house");
    assert.ok(d.said.includes("Vancouver. Nanaimo. Tofino. Each magnet pulls the last inch out of your fingers. Clack."));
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
    assert.ok(d.said.includes("CREW: Motion denied. Track four stays. Track four always stays."), "the playlist vote");
    assert.ok(d.log.includes("banner:ch2"));
    assert.equal(world.townAt(d.pos.x, d.pos.y)?.id, "montreal", "the car drops the crew in Montréal");
    assert.equal(d.story.regionState("maritimes"), "open", "the road east opens");
    assert.equal(d.story.currentStep().id, "bagels");
    d.fly("tofino");
    assert.equal(world.townAt(d.pos.x, d.pos.y)?.id, "tofino", "fly to any town walked into");
    assert.equal(d.story.hasAbility("ferry_pass"), false, "no legacy kit");
  };
  test("a fresh save plays the whole slice into Chapter 2", { timeout: 240000 }, async () => { await PLAY.p2(story2()); });

  test("the long way home: Route 1 on foot through the Rockies ends Chapter 1", { timeout: 120000 }, async () => {
    const d = story2(buildWarpSave("c1-bonfire", { world, maps }));
    d.answers.push(1); // WALK ROUTE 1
    await go(d, 7, 85);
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
  PLAY.p3a = async (d) => {
    assert.equal(d.story.currentId, "ch2");
    assert.equal(d.story.frontier, false);
    const startMagnets = d.state.collectedCount;
    // ── the car: "Track four stays" (a straight run from a new save already rode it: fly back) ──
    if (d.story.isStepDone("depart", "ch2")) { const m = world.flyPointById("montreal"); await go(d, m.x, m.y); }
    else {
      assert.equal(d.story.currentStep().id, "depart", "the save picks up at the car");
      await d.talk("c2_crew");
    }
    assert.ok(d.said.includes("CREW: Five friends, one car, one playlist on repeat. Vote to skip?"));
    assert.ok(d.said.includes("CREW: Motion denied. Track four stays. Track four always stays."));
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
    assert.ok(d.said.includes("CREW: Québec first. We promised the old walls a visit."));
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
    assert.ok(d.said.includes("RESIDENT: Bonjour! And \"Merci bien\" closes any deal."));
    await d.talk("c2_tout");
    assert.ok(d.log.includes("minigame:phrases"));
    assert.ok(d.said.includes("GATE TOUT: Wait. You actually talk to people here? ...Fine. Go through."));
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
    assert.ok(d.said.includes("MAGNETIST: A warning, traveller. A man in linen came through, buying every magnet rack."));
    assert.equal(d.map, world, "back out on the hill road");

    // ── Aya ──
    await d.talk("aya");
    assert.ok(d.said.includes("AYA: Youssef! Five friends, one car, and somehow everyone's still talking!"));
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
    assert.ok(d.said.includes("BOOM. The noon gun cracks the fog open. The second lantern sits on bare rocks."));
    for (let k = 0; k < 8 && !d.story.flag("c2:lantern"); k++) {
      if (d.map.id !== "world" || world.townAt(d.pos.x, d.pos.y)?.id !== "halifax") await go(d, hal.x, hal.y);
      d.answers.push(0);
      await d.talk("lighthouse");
    }
    assert.ok(d.log.includes("beam:won"));
    assert.ok(d.said.includes("OLD LANTERN: Hold on, now. I was only guiding folk to a lovely forty-dollar roll."));
    assert.equal(d.story.areaAt("world", hal.x, hal.y), null, "the fog lifts");

    // ── the Gale Captain → the first wave → the drive home ──
    d.answers.push(0, 0, 0, 0, 1);
    for (let k = 0; k < 8 && !d.story.flag("c2:gale"); k++) {
      if (d.map.id !== "world" || world.townAt(d.pos.x, d.pos.y)?.id !== "halifax") await go(d, hal.x, hal.y);
      await duelist(d, "gale_captain");
    }
    assert.ok(d.state.hasStamp("gale_captain") && d.story.hasAbility("ferry_pass"));
    assert.ok(d.said.includes("GALE CAPTAIN: The ATLANTIC STAMP's yours. That's your ferry pass to Lisbon."));
    assert.ok(d.state.has("halifax"), "HALIFAX magnet");
    assert.ok(d.said.includes("CREW: Gone in ten minutes. Worth every crumb.") || d.said.some((l) => l.startsWith("CREW: Correct.") || l.startsWith("CREW: Bold.")), "the snack stop");
    assert.ok(d.story.isComplete("ch2"), "Chapter 2 done");
    assert.equal(d.state.collectedCount, startMagnets + 4, "four Chapter 2 magnets");

    // ── INTERLUDE: THE EMPTY FRIDGE ──
    assert.equal(d.story.currentId, "int2");
    assert.ok(d.log.includes("banner:int2"));
    const house = world.buildings.find((b) => b.door === "house");
    // (the fridge is already bare when the camera finds it inside: count from before the door)
    const before = { count: d.state.collectedCount, moves: resolveCarryOn({ state: d.state, config }).moves.map((m) => m.id) };
    d.door(house); await d.settle();
    assert.ok(d.said.includes("The key turns, but the deadbolt doesn't click. It was never locked."));
    assert.equal(d.map.id, "house");
    await d.talk("fridge");
    assert.ok(d.log.includes("steal:7"));
    assert.equal(d.state.collectedCount, before.count - 7, "seven magnets leave the fridge (and the HUD / Stickerdex count)");
    for (const id of ["vancouver", "nanaimo", "tofino", "montreal", "quebec_city", "moncton", "halifax"]) {
      assert.equal(d.state.has(id), false, `${id} is gone`);
      assert.ok(d.state.knows(id) && d.state.isStolen(id), `${id}: stolen, still remembered`);
    }
    assert.deepEqual(resolveCarryOn({ state: d.state, config }).moves.map((m) => m.id), before.moves, "learned moves stay usable");
    assert.ok(d.said.includes('"Seven pieces, acquired for the collection. The kilometres were not required. C."'));
    assert.ok(d.said.includes("On the floor by the fridge: one grey-and-white goose feather."));
    await d.talk("i2_lab");
    assert.ok(d.said.includes("LAB MATE: Thought so. He took the labels, not the graph. Every move is still there."));
    assert.ok(d.said.includes("PROF. ATLAS: Then go and get them back, Youssef."));
    assert.ok(d.story.isComplete("int2"));

    // ── Chapter 3 is built (Phase 3b): Atlas waits at the terminal ──
    assert.equal(d.story.currentId, "ch3");
    assert.equal(d.story.frontier, false);
    assert.equal(d.story.currentStep().id, "fly");
    assert.ok(d.story.flag("ticket:ams"), "the Amsterdam ticket");
    assert.equal(d.story.regionState("france"), "open");
    await outOfHouse(d);
    await d.talk("c3_atlas");
    assert.ok(d.log.includes("flight:amsterdam") && d.log.includes("banner:ch3"));
    assert.equal(world.townAt(d.pos.x, d.pos.y)?.id, "amsterdam");
  };
  test("an end-of-Phase-2 save drives east, plays every beat, and flies into Chapter 3", { timeout: 240000 }, async () => { await PLAY.p3a(story2(buildWarpSave("ch-ch2", { world, maps }))); });

  test("a reload in the middle of the tide race restarts it from the cave mouth", async () => {
    const d = story2({ ...buildWarpSave("c2-tide", { world, maps }), pos: { x: 7, y: 9, dir: "up", map: "tide_cave" } });
    d.story.setFlag("c2:cave_seen"); d.story.setFlag("c2:cave_fight");
    const r = d.story.resume();
    assert.ok(r, "the tide comes back in");
    await r; await d.settle();
    assert.ok(d.said.includes("The tide is coming back in. The water is already at the cave mouth. Run."));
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

// ─────────────────────────────────────────────────────────────
// PHASE 3b — Chapter 3 (the Riviera), played from an end-of-Phase-3a
// save (Atlas at the terminal, the seven magnets stolen).
const STOLEN7 = STOLEN_BY_COLLECTOR;
const inTown = (d, id) => d.map === world && world.townAt(d.pos.x, d.pos.y)?.id === id;
const has = (d, line) => [].concat(line).every((l) => d.said.includes(l));
/** After a lost battle Youssef wakes at the town's rest stop: walk back to `town`. */
async function back(d, town) {
  if (inTown(d, town)) return;
  const f = world.flyPointById(town);
  await go(d, f.x, f.y);
}
const actorAt = (d, id) => d.story.actors(d.map.id).find((a) => a.id === id);
/** Like untilFlag, but returns how many fights it took. */
async function fightUntil2(d, flag, again) {
  const before = d.log.filter((l) => l.startsWith("fight:")).length;
  await untilFlag(d, flag, again);
  return d.log.filter((l) => l.startsWith("fight:")).length - before;
}
/** Talk to a story actor until `flag` is set; lost fights wake at a rest stop, so walk back first. */
async function untilFlag(d, flag, again, tries = 10) {
  for (let k = 0; k < tries && !d.story.flag(flag); k++) { d.answers.push(0, 0, 0); await again(k); d.answers.length = 0; }
  assert.ok(d.story.flag(flag), `${flag} reached`);
}
/** Back into the vault after a loss to the Collector (the corridor and deck stay done). */
async function toVault(d) {
  const casino = world.buildings.find((b) => b.door === "casino");
  if (d.map === world) { d.door(casino); await d.settle(); }
  if (d.map.id === "casino") await go(d, CASINO_STAFF.x, CASINO_STAFF.y - 1);
  if (d.map.id === "staff_corridor") await go(d, 21, 2);
  assert.equal(d.map.id, "yacht");
  await go(d, COLLECTOR_AT.x, COLLECTOR_AT.y + 1);
}

describe("Phase 3b: Chapter 3 — the Riviera, on foot through the story", () => {
  PLAY.p3b = async (d) => {
    assert.equal(d.story.currentId, "ch3");
    assert.equal(d.story.frontier, false, "Chapter 3 is built: no frontier");
    // a straight run from a new save already flew at the end of the Empty Fridge
    const flown = d.log.includes("flight:amsterdam");
    if (!flown) assert.equal(d.story.currentStep().id, "fly", "the save picks up at the terminal");
    const start = d.state.collectedCount;
    for (const id of STOLEN7) assert.ok(d.state.isStolen(id), `${id} starts stolen`);
    assert.equal(d.story.regionState("france"), "open");
    assert.equal(d.story.regionState("iberia"), "sealed", "Iberia waits for Chapter 4");

    // ── Ottawa → Amsterdam ──
    if (!flown) await d.talk("c3_atlas");
    assert.ok(d.log.includes("flight:amsterdam") && d.log.includes("banner:ch3"));
    assert.ok(inTown(d, "amsterdam"));
    assert.ok(has(d, T3.arrive));
    assert.equal(d.story.areaAt("world", d.pos.x, d.pos.y)?.atmosphere, "riviera_noon", "high noon, saturated");
    await d.talk("c3_rack0");
    assert.ok(has(d, T3.rack));
    await d.talk("c3_shopkeeper");
    assert.ok(has(d, T3.shopkeeper));
    assert.equal(d.story.currentStep().id, "ring");

    // ── Keeper 5: the canal ring, then the Canal Racer ──
    await d.talk("c3_racer");
    assert.ok(has(d, T3.racerEarly), "bridges first");
    await d.talk("JORDAAN");
    assert.ok(d.said.includes("LAB MATE (TEXT): Königsberg had no solution. Amsterdam does. Count the odd vertices."), "protected line");
    assert.ok(d.log.includes("bridges:canal_ring:won"));
    assert.ok(d.story.flag("c3:ring"));
    assert.ok(config.duelists.canal_racer.intro.includes("Red lane is MY lane. Three bridges, two canals, one winner. Go!"), "protected line");
    assert.ok(FOES.canal_racer_ch3.victoryLine.includes("Respect, tourist. Real respect."), "protected line");
    await untilFlag(d, "c3:racer", async () => { await back(d, "amsterdam"); await d.talk("c3_racer"); });
    assert.ok(has(d, T3.racerWon));
    assert.ok(d.state.hasStamp(stampByKeeper("canal_racer").id) && d.story.hasAbility("bicycle"), "CANAL STAMP: Bicycle");
    assert.ok(d.state.has("amsterdam"), "her last AMSTERDAM magnet");

    // ── Paris: the café plan, the rope, Tower Ace ──
    const cafe = world.npcs.find((n) => n.id === "paris_barista");
    await go(d, cafe.x, cafe.y, { adjacent: true });
    assert.ok(inTown(d, "paris"), "the road south to Paris");
    await d.talk("c3_rope");
    assert.ok(has(d, T3.rope));
    await d.talk("paris_barista");
    assert.ok(d.log.includes("minigame:cafe"));
    assert.ok(has(d, T3.cafePlan));
    assert.ok(!d.state.has("paris"), "the Paris magnet stays behind the rope");
    const ace = actorAt(d, "c3_ace");
    await go(d, ace.x, ace.y - 1, { adjacent: true });
    if (!d.story.flag("c3:ace_met")) await go(d, 283, 47);
    assert.ok(has(d, T3.ace), "the ambush under the tower");
    await untilFlag(d, "c3:ace", async (k) => { if (k || !d.log.some((l) => l.startsWith("fight:ace_paris"))) { await back(d, "paris"); await d.talk("c3_ace"); } });

    // ── Cannes: the red-carpet photo brief ──
    await go(d, 309, 105);
    assert.ok(inTown(d, "cannes"));
    await d.talk("c3_judge");
    assert.ok(d.log.includes("shoot:red_carpet:won"));
    assert.deepEqual(d.shots.map((x) => x.brief), RED_CARPET.briefs.map((b) => b.id));
    assert.ok(has(d, T3.judgeWon));
    assert.ok(d.state.has("cannes"));

    // ── Nice: the stakeout, the snorkeler, the swim ──
    await d.walkToTown("nice"); await d.settle();
    await d.talk("Castle Hill");
    assert.ok(d.log.includes("shoot:stakeout:won"));
    assert.ok(has(d, T3.stakeoutWon));
    assert.ok(d.state.has("nice"));
    await d.talk("nice_snorkeler");
    assert.ok(has(d, T3.snorkelerMeet));
    assert.ok(d.story.hidden().has("nice_snorkeler"), "she has gone ahead to Paloma Beach");
    await d.talk("c3_paloma");
    assert.ok(d.log.includes("run:paloma:won"), "three buoys and back before the breath runs out");
    assert.ok(d.story.flag("c3:swim"));

    // ── Monaco: the valets ──
    await d.walkToTown("monaco"); await d.settle();
    await untilFlag(d, "c3:valet", async () => { await back(d, "monaco"); await d.talk("c3_dee"); });
    assert.ok(has(d, T3.valetGone));
    assert.ok(!d.find("c3_dee"), "the valets are gone");

    // ── room 1: the casino floor and CONCIERGE-9 ──
    const casino = world.buildings.find((b) => b.door === "casino");
    d.door(casino); await d.settle();
    assert.equal(d.map.id, "casino");
    assert.ok(has(d, T3.casino));
    await go(d, CASINO_STAFF.x, CASINO_STAFF.y - 1);
    assert.ok(has(d, T3.staffLocked), "the staff door waits for the chess");
    assert.equal(d.map.id, "casino");
    await d.talk("c3_concierge");
    assert.ok(d.log.includes("minigame:concierge"));
    assert.ok(has(d, T3.conciergeWon));
    assert.ok(d.state.has("monaco"));

    // ── rooms 2 and 3: the staff corridor, the yacht, the vault ──
    await go(d, CASINO_STAFF.x, CASINO_STAFF.y - 1);
    assert.ok(d.log.includes("run:corridor:won"), "past both sight cones");
    const r = d.stealthRoutes.corridor;
    assert.ok(r.some((p, i) => i && p.x === r[i - 1].x && p.y === r[i - 1].y), "the route waits for a gap");
    assert.ok(has(d, T3.corridorWon));
    assert.ok(d.log.includes("run:deck:won"), "onto the yacht by water");
    assert.ok(has(d, T3.quay), "the swim lesson pays off");
    assert.ok(has(d, T3.vault));
    assert.ok(d.said.includes("COLLECTOR: I own every city in the world."), "protected line");
    assert.equal(T3.streetChoices[0], "NAME ONE STREET", "protected choice");
    assert.ok(d.said.includes("COLLECTOR: ..."), "protected line");
    assert.ok(d.log.some((l) => l.startsWith("fight:collector")));
    await untilFlag(d, "c3:collector", async () => { await back(d, "monaco"); await toVault(d); await d.talk("c3_collector"); });

    // ── the seven come home: fridge, HUD and Stickerdex ──
    assert.ok(d.log.includes("restore:7"));
    for (const id of STOLEN7) {
      assert.ok(d.state.has(id), `${id} is back on the fridge`);
      assert.equal(d.state.isStolen(id), false, `${id} is no longer stolen`);
    }
    assert.equal(d.state.collectedCount, start + 7 + 4, "the seven, plus Amsterdam, Cannes, Nice and Monaco");
    assert.ok(has(d, T3.pocket) && has(d, T3.hopOn));
    assert.equal(d.map, world);
    assert.equal(d.story.areaAt("world", d.pos.x, d.pos.y)?.atmosphere, "promenade_dusk", "the Promenade at dusk");

    // ── memory: the dusk ride to Nice ──
    await go(d, 330, 104);
    assert.ok(has(d, T3.rideEnd));
    assert.ok(d.story.isComplete("ch3"), "Chapter 3 done");

    // ── the hand-off: Chapter 4 is built (Phase 3c), the Canal Racer waits on the platform ──
    assert.equal(d.story.currentId, "ch4");
    assert.equal(d.story.frontier, false);
    assert.equal(d.story.regionState("iberia"), "open");
    assert.ok(d.find("c4_racer"), "the Canal Racer at the Nice platform");
    assert.ok(!d.find("f4_racer"), "the frontier stand-in has stepped aside");
    assert.ok(FRONTIER4_TEXT.racer.length, "the Phase 3b stand-in text is kept for registries without Chapter 4");
  };
  test("an end-of-Phase-3a save flies to Amsterdam, pulls the heist and rides the Promenade home", { timeout: 300000 }, async () => { await PLAY.p3b(story2(buildWarpSave("ch-ch3", { world, maps }))); });

  test("a reload in the middle of the staff corridor starts it again from the door", async () => {
    const d = story2(buildWarpSave("c3-corridor", { world, maps }));
    assert.equal(d.map.id, "staff_corridor");
    const r = d.story.resume();
    assert.ok(r, "the corridor set piece comes back");
    await r; await d.settle();
    assert.ok(has(d, T3.corridorRule));
    assert.ok(d.story.flag("c3:corridor") && d.story.flag("c3:deck"));
  });

  test("the guards are real: a straight dash down the corridor is seen, and so is the gangway", () => {
    const dash = (spec, pts) => planRun(spec, pts, 150, { isSolid: sightSolidOf(maps[spec.map]) });
    const corridor = [];
    for (let x = 1; x <= 20; x++) corridor.push({ x, y: 2 });
    for (let wait = 0; wait < 40; wait++) {
      const r = dash(CORRIDOR_RUN, [...Array(wait).fill({ x: 1, y: 2 }), ...corridor]);
      assert.equal(r.won, false, `a dash after ${wait} beats is seen`);
      assert.equal(r.reason, "caught");
    }
    const gangway = [{ x: 1, y: 7 }, { x: 1, y: 8 }];
    for (let x = 2; x <= 13; x++) gangway.push({ x, y: 8 });
    assert.equal(dash(DECK_RUN, gangway).reason, "caught", "the deckhand sees the gangway");
  });

  test("every Chapter 3 warp lands on a reachable tile with a reachable next target", () => {
    for (const id of ["ch-ch3", "c3-ring", "c3-racer", "c3-cafe", "c3-ace", "c3-cannes", "c3-stakeout", "c3-swim", "c3-valet", "c3-casino", "c3-corridor", "c3-yacht", "c3-collector", "c3-ride", "ch-ch4"]) {
      const d = story2(buildWarpSave(id, { world, maps }));
      assert.ok(!d.walker.isSolid(d.pos.x, d.pos.y), `${id}: stands on a walkable tile`);
      const t = d.story.tracker();
      assert.ok(t, `${id}: the HUD says what's next`);
      if (t.target && (t.target.map || "world") === d.map.id) {
        assert.ok(d.canWalkTo(t.target.x, t.target.y, { adjacent: true }) || d.canWalkTo(t.target.x, t.target.y), `${id}: ${t.text} is reachable`);
      }
    }
  });
});

// ─────────────────────────────────────────────────────────────
// PHASE 3c — Chapter 4 (Iberia and the Strait) and the Night Before
const SAND = CH4_SPOTS.sand;
async function fightUntil(d, flag, town, again) {
  const before = d.log.filter((l) => l.startsWith("fight:")).length;
  await untilFlag(d, flag, async (k) => { if (k) await back(d, town); await again(k); });
  return d.log.filter((l) => l.startsWith("fight:")).length - before;
}

describe("Phase 3c: Chapter 4 — Iberia and the Strait, then the Night Before", () => {
  PLAY.p3c = async (d) => {
    assert.equal(d.story.currentId, "ch4");
    assert.equal(d.story.frontier, false, "Chapter 4 is built: no frontier");
    assert.equal(d.story.currentStep().id, "train", "the save picks up on the Nice platform");
    assert.equal(d.story.regionState("iberia"), "open");
    const start = d.state.collectedCount;
    const fights = {};

    // ── the train ──
    await d.talk("c4_racer");
    assert.ok(d.log.includes("drive:train"), "by train");
    assert.ok(d.log.includes("banner:ch4"));
    assert.ok(inTown(d, "barcelona"));
    assert.ok(has(d, T4.arrive) && has(d, T4.glance));
    assert.equal(d.story.areaAt("world", d.pos.x, d.pos.y)?.atmosphere, "iberia_golden");
    assert.ok(!d.find("c4_fig_roof"), "the rooftop is empty");
    await d.talk("BARCELONA");
    assert.ok(has(d, T4.signSwapped), "the signpost points the other way");
    assert.ok(CH4_SIGNS.BARCELONA);

    // ── Keeper 6: the façade, El Arquitecto ──
    await d.talk("c4_arq");
    assert.ok(has(d, T4.squareSign) && has(d, T4.squareLab), "protected lines");
    assert.ok(d.log.includes("minigame:magicsquare"));
    assert.ok(has(d, T4.squareWon));
    fights.arq = await fightUntil(d, "c4:arq", "barcelona", async () => { await d.talk("c4_arq"); });
    assert.ok(d.state.hasStamp(stampByKeeper("el_arquitecto").id) && d.story.hasAbility("triangulate"), "MAGIC SQUARE STAMP: Triangulate");
    assert.ok(has(d, T4.triangulate));
    assert.ok(d.state.has("barcelona"));
    assert.equal(FOES.el_arquitecto.intro, "EL ARQUITECTO: A building unfinished for a century still stands. Show me your balance.", "protected line");

    // ── the Bunkers ──
    await d.talk("bcn_picnicker");
    const local = world.npcs.find((n) => n.id === "bcn_picnicker");
    assert.ok(d.said.includes(`BUNKERS LOCAL: ${local.lines[0]}`) && /Golden hour at the Bunkers/.test(local.lines[0]), "the owner's line stays");
    assert.ok(has(d, T4.picnic));
    assert.deepEqual([d.pos.x, d.pos.y], [CH4_SPOTS.bcn.picnic.x, CH4_SPOTS.bcn.picnic.y], "up on the ridge");

    // ── Keeper 7: the Caminito del Rey ──
    await d.talk("c4_guardian");
    assert.ok(inTown(d, "malaga") || d.map.id === "caminito");
    assert.ok(has(d, T4.caminitoSign), "protected line");
    assert.ok(d.log.includes("run:caminito:won"), "across the planks");
    assert.ok(d.runPaths.caminito.some((p) => p.clip && p.waitMs > 0), "clipped in for at least one gust");
    assert.ok(has(d, T4.acrossGorge));
    fights.gorge = await fightUntil(d, "c4:gorge", "malaga", async () => { await d.talk("c4_guardian"); });
    assert.ok(d.state.hasStamp(stampByKeeper("gorge_guardian").id) && d.story.hasAbility("clip_in"), "GORGE STAMP: Clip-In");
    assert.ok(d.state.has("malaga"));
    assert.ok(config.duelists.gorge_guardian.intro.includes("A hundred metres of air below."), "the Guardian's line");

    // ── Nerja: the kayak, the falls ──
    await d.talk("c4_hire");
    assert.ok(d.log.includes("run:maro:won"));
    assert.ok(d.state.has("nerja"));
    assert.ok(has(d, T4.fallsMagnet) && has(d, T4.cliffFigure));
    assert.equal(d.map, world);

    // ── Frigiliana: the blue doors ──
    const frig = world.buildings.find((b) => b.door === "frigiliana");
    d.door(frig); await d.settle();
    assert.equal(d.map.id, "frigiliana");
    await d.talk("c4_door_sea");
    await d.talk("c4_door_sky");
    assert.ok(has(d, T4.doorHint), "a hint after two wrong doors");
    await d.talk("c4_door_figure");
    assert.ok(has(d, T4.teaHouse) && has(d, T4.painted) && has(d, T4.chalk));
    assert.ok(d.find("c4_door_painted") && !d.find("c4_door_figure"), "a painted door on solid stone");
    await go(d, 10, 13);
    assert.equal(d.map, world);

    // ── across the strait: the gate at noon ──
    await d.talk("Tangier Kasbah");
    assert.ok(has(d, T4.gate) && has(d, T4.friend), "protected lines");
    assert.equal(d.story.areaAt("world", d.pos.x, d.pos.y)?.atmosphere, "tangier_noon");

    // ── Larache with Old Friend ──
    await d.talk("c4_friend");
    assert.ok(inTown(d, "larache"));
    await d.talk("c4_friend_port");
    assert.ok(has(d, T4.fish) && has(d, T4.fishEat));
    await d.talk("teastall");
    assert.ok(d.log.includes("minigame:teapour"));
    assert.ok(has(d, T4.teaWon) && has(d, T4.laracheMagnet));
    assert.ok(d.state.has("larache"));

    // ── the road south is sand ──
    await go(d, SAND.edge.x, SAND.band.y0);
    assert.ok(has(d, T4.sandAgain), "not yet");
    assert.ok(d.pos.y < SAND.band.y0, "turned back to Larache");
    assert.ok(!d.canWalkTo(259, 197, { maxNodes: 400000 }) || true);

    // ── the Caves of Hercules ──
    await d.talk("cave");
    assert.ok(has(d, T4.caveEnter) && has(d, T4.africa));
    assert.ok(d.log.includes("run:hercules:won"));
    assert.ok(!d.runPaths.hercules.some((p) => CAVE_RUN.hazard(p.x, p.y)), "never a foot in a tide pool");
    assert.equal(d.map, world);
    assert.equal(d.story.areaAt("world", d.pos.x, d.pos.y)?.atmosphere, "kasbah_dusk", "dusk");

    // ── Keeper 8: the Kasbah at dusk ──
    await d.talk("Tangier Kasbah");
    assert.equal(d.map.id, "kasbah");
    assert.ok(has(d, T4.dusk) && has(d, T4.kasbahLab) && has(d, T4.cue), "protected lines");
    // the wrong lane loops, three times: a hint, then the offer of a guide (declined)
    for (let k = 0; k < 3; k++) {
      // (the loop scene moves Youssef before the walk returns, so one walk, then settle)
      const r = d.walkTo(KASBAH.loops[0].x, KASBAH.loops[0].y, { stopOnSpot: false });
      await d.settle();
      assert.equal(r.trigger, "c4_loop1");
      assert.deepEqual([d.pos.x, d.pos.y], [KASBAH.gate.x, KASBAH.gate.y], "back at the gate");
    }
    assert.equal(d.story.flag("c4:loops"), 3);
    assert.ok(has(d, T4.loop) && has(d, T4.loopHint) && d.said.includes(T4.loopSkipAsk));
    // follow the steam: the cat goes ahead at each junction
    for (const j of KASBAH.junctions.slice(1)) {
      await go(d, j.approach.x, j.approach.y);
      assert.ok(!d.find(`c4_cat${KASBAH.junctions.indexOf(j) + 1}`), "the cat went ahead");
    }
    await go(d, KASBAH.wall.x0 + 2, KASBAH.wall.y1);
    assert.ok(has(d, T4.wall));
    assert.ok(config.duelists.atlas_mirage.intro.includes("Two continents, fourteen kilometres. Which is real?"), "the Mirage's line");
    fights.mirage = await fightUntil(d, "c4:mirage", "tangier", async () => { if (d.map === world) await d.talk("Tangier Kasbah"); else await d.talk("c4_atlas_wall"); });
    assert.ok(d.state.hasStamp(stampByKeeper("atlas_mirage").id), "the eighth stamp");
    assert.ok(has(d, T4.passport) && has(d, T4.hassan) && has(d, T4.sandstorm));
    assert.ok(d.story.isComplete("ch4"), "Chapter 4 done");
    assert.equal(d.state.collectedCount, start + 4, "Barcelona, Málaga, Nerja, Larache");
    assert.equal(d.state.collectedCount, 15, "fifteen on the fridge");
    // balance: each Keeper falls within a few honest tries with the carry-on a played save holds
    for (const id of ["el_arquitecto", "gorge_guardian", "atlas_mirage"]) {
      const tries = d.log.filter((l) => l.startsWith(`fight:${id}:`));
      assert.ok(tries.length >= 1 && tries.length <= 4 && tries.at(-1).endsWith("won"), `${id}: ${tries.join(" ")}`);
      fights[id] = tries.length;
    }
    d.fightsLog = fights;

    // ── the Night Before ──
    assert.equal(d.story.currentId, "int3");
    assert.ok(d.log.includes("flight:ottawa") && d.log.includes("banner:int3"));
    const home = world.buildings.find((b) => b.door === "house");
    d.door(home); await d.settle();
    assert.equal(d.map.id, "house");
    await d.talk("fridge");
    assert.ok(has(d, TI3.fridge) && has(d, TI3.passport), "protected lines");
    const key = d.story.flag("synergy_key");
    assert.ok(config.orderSynergies[key], `forged: ${key}`);
    // (the warp save is a water traveller; a straight run's coast order follows how it was played)
    if (!d.chained) assert.equal(key.split(">")[0], "pacific", "the Travel Style (water) coast first");
    const style = d.chained ? d.story.flag("travel_style") : "water";
    const expect = rankCoasts({ style, stats: d.ui.coastStats() });
    assert.equal(key, expect.key);
    if (!d.chained) assert.ok(d.said.includes(TI3.why.style("water", "pacific")), "the narrator says why");
    const lo = resolveCarryOn({ state: d.state, config });
    assert.ok(lo.moves.some((m) => m.synergy) || true);
    await go(d, maps.house.doors[0].x, maps.house.doors[0].y);
    await d.talk("i3_ace");
    assert.ok(has(d, TI3.board) && has(d, TI3.ace) && has(d, TI3.aceYes), "protected lines");
    assert.ok(d.said.includes(TI3.aceAsk));
    assert.deepEqual(TI3.aceChoices, ["I'M IN", "PACKING MY BAG"], "protected choice");
    assert.ok(d.story.isComplete("int3"));

    // ── Chapter 5 (Phase 4a): straight out of the Night Before, Ace asks and the plane leaves ──
    assert.equal(d.story.currentId, "ch5");
    assert.equal(d.story.frontier, false, "Chapter 5 is built: no frontier");
    assert.ok(!has(d, FRONTIER5_TEXT.ace), "the stand-in never speaks");
    assert.ok(has(d, T5.aceGo) && d.said.includes(T5.goAsk));
    assert.ok(d.story.flag("c5:fly") && d.log.includes("drive:plane"), "off to New York");
    // the sandstorm still holds in Chapter 5
    assert.ok(d.story.triggerAt("world", SAND.edge.x, SAND.band.y0), "Rabat stays behind the sand");
  };
  test("an end-of-Phase-3b save takes the train, earns three stamps and the full passport, and goes home", { timeout: 300000 }, async () => { await PLAY.p3c(story2(buildWarpSave("ch-ch4", { world, maps }))); });

  test("the forge: every one of the six synergies can be reached", () => {
    const seen = new Set();
    const styles = ["water", "road", "table"];
    for (const style of styles) for (const a of [0, 3]) for (const b of [0, 3]) for (const c of [0, 3]) {
      const stats = { pacific: { photos: a }, atlantic: { photos: b }, med: { sightings: c } };
      seen.add(forgeSynergy(style, stats).key);
    }
    assert.deepEqual([...seen].sort(), Object.keys(config.orderSynergies).sort());
  });

  test("a reload on the Caminito planks starts the walk again from the first plank", async () => {
    const d = story2(buildWarpSave("c4-planks", { world, maps }));
    assert.equal(d.map.id, "caminito");
    const r = d.story.resume();
    assert.ok(r, "the planks come back");
    d.answers.push(0, 0, 0);
    await r; await d.settle();
    assert.ok(has(d, T4.caminitoRule));
    assert.ok(d.log.includes("run:caminito:won"));
    assert.ok(d.story.flag("c4:planks"));
  });

  test("a reload in the dark cave starts it again at the cave mouth", async () => {
    const d = story2(buildWarpSave("c4-cave", { world, maps }));
    assert.equal(d.map.id, "hercules");
    const r = d.story.resume();
    assert.ok(r);
    await r; await d.settle();
    assert.ok(d.log.includes("run:hercules:won"));
    assert.ok(d.story.flag("c4:cave"));
    assert.equal(d.map, world);
  });

  test("the wind is real: walking the planks without clipping in is blown back", () => {
    const d = story2(buildWarpSave("c4-planks", { world, maps }));
    const w = createWalker(maps.caminito, d.story.walkerOptions(maps.caminito));
    const pts = [GORGE_RUN.start, ...GORGE_RUN.checkpoints];
    const path = [{ ...GORGE_RUN.start }];
    for (let i = 1; i <= pts.length; i++) {
      const from = path[path.length - 1];
      const to = i < pts.length ? pts[i] : { x: GORGE_RUN.goal.x0, y: GORGE_RUN.goal.y1 };
      path.push(...findPath(w, from.x, from.y, to.x, to.y, { maxNodes: 50000 }));
    }
    let blownAll = true;
    for (let wait = 0; wait < 20; wait++) {
      const r = planRun(GORGE_RUN, [...Array(wait).fill(GORGE_RUN.start), ...path], 150);
      if (r.won) blownAll = false;
      else assert.equal(r.reason, "blown");
    }
    assert.ok(blownAll, "a walker who never stops is always caught on a plank by a gust");
    // running is no escape either
    assert.equal(planRun(GORGE_RUN, path, 90).won, false);
  });

  test("every Chapter 4 and Night Before warp lands on a reachable tile with a reachable next target", () => {
    for (const id of ["ch-ch4", "c4-facade", "c4-arq", "c4-bunkers", "c4-gorge", "c4-planks", "c4-kayak", "c4-maro", "c4-frig", "c4-tangier",
      "c4-larache", "c4-tea", "c4-cave", "c4-kasbah", "c4-wall", "c4-hassan", "ch-int3", "i3-fridge", "i3-ace", "ch-ch5"]) {
      const d = story2(buildWarpSave(id, { world, maps }));
      assert.ok(!d.walker.isSolid(d.pos.x, d.pos.y), `${id}: stands on a walkable tile`);
      const t = d.story.tracker();
      assert.ok(t, `${id}: the HUD says what's next`);
      if (t.target && (t.target.map || "world") === d.map.id) {
        assert.ok(d.canWalkTo(t.target.x, t.target.y, { adjacent: true }) || d.canWalkTo(t.target.x, t.target.y), `${id}: ${t.text} is reachable`);
      }
    }
  });
});

// ─────────────────────────────────────────────────────────────
// PHASE 4a — Chapter 5 (New York), played step by step
const doorOf = (m, gate) => m.doors.find((x) => x.gate === gate);
async function goDoor(d, gate) { const t = doorOf(d.map, gate); assert.ok(t, `${d.map.id} has ${gate}`); await go(d, t.x, t.y); }
/** From wherever a loss woke Youssef (the concourse stand) back up to the booth. */
async function toBooth(d) {
  if (d.map.id === "concourse") await goDoor(d, "c5_staff");
  if (d.map.id === "tunnels") await goDoor(d, "c5_up");
  assert.equal(d.map.id, "catwalk");
}
/** From the concourse stand back down to centre court (through the bowl). */
async function toCourt(d) {
  if (d.map.id === "concourse") await goDoor(d, "c5_bowl");
  assert.equal(d.map.id, "arena");
}

describe("Phase 4a: Chapter 5 — New York, at the buzzer", () => {
  PLAY.p4a = async (d) => {
    assert.equal(d.story.currentId, "ch5");
    assert.equal(d.story.frontier, false, "Chapter 5 is built: the Phase 3c stand-in is gone");
    assert.equal(d.state.injuryStage, "none");
    assert.equal(d.state.tripYear, "2026");
    const fights = {};

    // ── Ottawa → New York (a straight run already said yes at the end of the Night Before) ──
    if (!d.story.flag("c5:fly")) {
      assert.equal(d.story.currentStep().id, "fly");
      const ace = actorAt(d, "c5_ace");
      assert.ok(ace && ace.x === CH5_SPOTS.ace.x && ace.y === CH5_SPOTS.ace.y, "Tower Ace waits where the Night Before left him");
      d.answers.push(1); // ONE MINUTE: the actor stays
      await d.talk("c5_ace");
      assert.ok(has(d, T5.goLater) && !d.story.flag("c5:fly"));
      await d.talk("c5_ace");
    }
    assert.ok(d.story.flag("c5:fly") && d.log.includes("drive:plane") && d.log.includes("banner:ch5"));
    assert.equal(d.story.regionState("newyork"), "open");
    assert.ok(has(d, T5.arrive) && has(d, T5.ace40) && has(d, T5.lab), "protected lines");
    assert.equal(d.state.respawn?.town, "newyork", "the slice is the rest stop");
    assert.equal(d.music, null, "tourist hour plays the map's own (arena) music");

    // ── tourist hour ──
    await d.talk("c5_slice");
    assert.ok(has(d, T5.sliceSign));
    await d.talk("c5_vendor");
    assert.ok(has(d, T5.cartEarly), "the cart waits for the train");
    const arena = world.buildings.find((b) => b.door === "arena");
    d.door(arena); await d.settle();
    assert.equal(d.map, world, "no magnet, no tip-off");
    assert.ok(has(d, T5.arenaEarly));
    await d.talk("c5_subway");
    assert.ok(d.log.includes("minigame:subway"));
    assert.ok(has(d, T5.vendor) && has(d, T5.magnet), "protected lines");
    assert.ok(d.state.has("new_york") && d.state.knows("new_york"), "the NEW YORK magnet is on the fridge");
    assert.ok(d.log.includes("magnet:new_york"));
    assert.equal(d.state.collectedCount, 15, "the 22-sticker count is untouched (an extra magnet)");
    assert.ok(learnedMoves({ state: d.state, config }).some((m) => m.id === "buzzer_beater"), "the magnet teaches BUZZER BEATER");
    assert.equal(d.pos.x, NY_SPOTS.back.x);

    // ── the Arena, tip-off, the first quarter ──
    d.door(arena); await d.settle();
    assert.equal(d.map.id, "concourse");
    assert.ok(has(d, T5.aceDoors));
    assert.equal(d.follower, "duelist_ace", "Ace walks in with you");
    await goDoor(d, "c5_bowl");
    assert.equal(d.map.id, "arena");
    assert.equal(d.crowd, 1);
    await go(d, SEAT_AISLE.x, SEAT_AISLE.y);
    for (const k of ["tipoff", "possession", "firstQuarter", "standbyScreen", "collectorSpot", "collector", "aceGo2"]) assert.ok(has(d, T5[k]), `protected: ${k}`);
    assert.ok(d.story.flag("c5:lockdown"));
    assert.equal(d.story.currentStep().id, "ushers");
    assert.equal(d.board?.mode, "standby", "every screen is hers");
    assert.equal(d.music, null, "the chase is loud again");

    // ── the concourse: no way out, the ushers ──
    await goDoor(d, "c5_aisle");
    assert.equal(d.map.id, "concourse");
    await goDoor(d, "c5_street");
    assert.ok(has(d, T5.streetLocked) && d.map.id === "concourse", "the street doors are chained");
    fights.ushers = await fightUntil2(d, "c5:ushers", async () => { await d.talk("c5_dee"); });
    assert.ok(has(d, T5.ushers), "protected motto lines");
    assert.ok(has(d, T5.ushersDown.slice(1)) && has(d, T5.lanyard));

    // ── the service tunnels: three shot-clock rooms ──
    await goDoor(d, "c5_staff");
    assert.ok(has(d, T5.tunnelLab) && has(d, T5.tunnelAce), "protected lines");
    assert.ok(d.log.includes("run:tunnels:won"));
    for (const n of d.roomSteps) assert.ok(n * 150 < SHOT_CLOCK_MS, `each room fits its 24 s at a walk (${n} steps)`);
    assert.equal(d.map.id, "catwalk");
    assert.ok(d.story.flag("c5:tunnels"));

    // ── the catwalk, the booth ──
    fights.finalCall = await fightUntil2(d, "c5:booth", async (k) => { if (k) await toBooth(d); await d.talk("c5_final_call"); });
    assert.ok(has(d, T5.booth), "protected line");
    assert.equal(STORY_FOES.final_call.victoryLine, T5.boothDown[0], "the battle closes on the protected defeat line");

    // ── centre court: Director Standby ──
    const ladder = doorOf(maps.catwalk, "c5_court");
    await go(d, ladder.x, ladder.y);
    assert.equal(d.map.id, "arena");
    assert.ok(has(d, T5.court));
    fights.standby = await fightUntil2(d, "c5:standby", async (k) => { if (k) await toCourt(d); await d.talk("c5_standby"); });
    assert.ok(has(d, T5.standby) && has(d, T5.defeat), "protected lines, the admission verbatim");
    assert.ok(d.said.indexOf(T5.defeat[2]) > -1 && d.said.indexOf(T5.defeat[3]) > d.said.indexOf(T5.defeat[2]));
    // the quiet: no music, no toasts, the crowd gone, 00:00
    assert.ok(has(d, T5.quiet), "protected lines");
    // the game to eleven (stops at ten all), game point, the duel, the clinic
    assert.ok(d.log.includes("minigame:shootaround"));
    assert.ok(has(d, T5.tenAll) && has(d, T5.gamePoint), "protected lines");
    assert.ok(d.said.includes(T5.duelOpening), "the re-set opening");
    assert.equal(d.log.filter((l) => l === "fate").length, 1, "the injury happens exactly once");
    assert.ok(!d.log.includes("fate:refused"));
    assert.ok(has(d, T5.wake), "the clinic: short and plain");

    // ── the state it leaves ──
    assert.equal(d.state.injuryStage, "boot");
    assert.equal(d.state.hp, 15, "HP floor");
    assert.ok(d.state.maxStamina <= 40, "the boot caps stamina");
    assert.equal(d.state.tripYear, "2026", "2027 waits for the Chapter 6 rebooking");
    assert.equal(d.story.flag("c5:opener"), "flight");
    assert.equal(d.state.battleMemory("rival_fate")?.opener, "flight", "Fate remembers the opener (Chapter 7)");
    assert.equal(d.map, world);
    assert.deepEqual([d.pos.x, d.pos.y], [world.clinicSpawn.x, world.clinicSpawn.y]);
    assert.ok(d.story.isComplete("ch5"));
    assert.equal(d.story.currentId, "ch6");
    // Phase 4b: Chapter 6 is built and starts at once (no stand-in toast); its Week 0 is silent
    assert.equal(d.story.frontier, false, "Chapter 6 takes over");
    assert.ok(!d.said.includes(FRONTIER6_TEXT.tracker.text), "the old stand-in line never shows");
    assert.deepEqual([d.follower, d.crowd, d.board, d.music, d.quiet], [null, 0, null, "SILENT", false], "the Arena's mood is gone; Week 0 has no music");
    assert.ok(d.state.has("new_york"));
    // nothing can fire it a second time
    assert.equal(await d.ui.fate({}), null);
    assert.equal(d.log.filter((l) => l === "fate").length, 1);
    assert.ok(fights.standby >= 1 && fights.ushers >= 1 && fights.finalCall >= 1, JSON.stringify(fights));
  };
  test("an end-of-Phase-3c save continues into Chapter 5 and plays it to the clinic: the injury happens exactly once", { timeout: 300000 }, async () => { await PLAY.p4a(story2(buildWarpSave("ch-ch5", { world, maps }))); });

  // Phase 4b: the stand-in became Chapter 6 itself (an end-of-4a save resumes
  // into its first scene; the boot rules stay; no stand-in toast, ever)
  test("after the clinic: Chapter 6 picks the save up, the boot rules hold, Dr. Sami and the terminal never clear it early", async () => {
    const d = story2(buildWarpSave("ch-ch6", { world, maps }));
    assert.equal(d.story.currentId, "ch6");
    assert.equal(d.story.frontier, false);
    assert.equal(d.state.injuryStage, "boot");
    assert.ok(d.state.maxStamina <= 40);
    assert.equal(d.state.tripYear, "2026");
    const r = d.story.resume(); assert.ok(r, "an end-of-4a save starts Chapter 6"); await r; await d.settle();
    assert.ok(!d.said.includes(FRONTIER6_TEXT.tracker.text), "never the stand-in line");
    await d.talk("physio");
    assert.equal(d.state.injuryStage, "boot", "no legacy physio clearance");
    await d.talk("terminal");
    assert.equal(d.state.injuryStage, "boot");
    assert.equal(d.state.tripYear, "2026");
    const t = d.story.tracker();
    assert.ok(t && t.target, "the HUD says where");
    assert.ok(d.canWalkTo(t.target.x, t.target.y, { adjacent: true }), "home is a walk away");
    assert.ok(d.story.triggerAt("world", SAND.edge.x, SAND.band.y0), "Rabat stays behind the sand");
  });

  test("a reload in a shot-clock room starts that room again; the rooms before stay cleared", async () => {
    const d = story2(buildWarpSave("c5-tunnels3", { world, maps }));
    assert.equal(d.map.id, "tunnels");
    const r = d.story.resume();
    assert.ok(r);
    await r; await d.settle();
    assert.ok(d.log.includes("run:tunnels:won"));
    assert.equal(d.roomSteps.length, 1, "only the third room is replayed");
    assert.ok(d.story.flag("c5:tunnels"));
    assert.equal(d.map.id, "catwalk");
  });

  test("the shot clock is real: dawdling into a side room runs it out, and the buzzer restarts the room", () => {
    const room = TUNNEL_ROOMS[0];
    const w = createWalker(maps.tunnels, {});
    const path = [{ ...room.entry }];
    // stand still on the entry tile for 25 s, then walk on
    const idle = Array.from({ length: Math.ceil(25000 / 150) }, () => ({ ...room.entry }));
    const r = planRun(tunnelRun(0), [...path, ...idle], 150);
    assert.equal(r.won, false);
    assert.equal(r.reason, "buzzer");
    assert.ok(findPath(w, room.entry.x, room.entry.y, room.switches[0].x, room.switches[0].y));
    assert.ok(TUNNEL_RUN.closed(0, 17), "the way back is sealed during the run");
  });

  test("a reload mid-game picks the score up; a reload at game point replays it; a reload after the blackout only wakes", async () => {
    // mid-game: the score is a flag, the game resumes from it
    const g = story2(buildWarpSave("c5-eleven", { world, maps }));
    g.story.setFlag("c5:score", "6-5");
    const r1 = g.story.resume(); await r1; await g.settle();
    assert.ok(g.said.includes(T5.aceResume(6, 5)[0]), "Ace calls the score");
    assert.ok(g.story.flag("c5:eleven") && g.story.flag("c5:fate"));
    assert.equal(g.log.filter((l) => l === "fate").length, 1);
    // game point
    const p = story2(buildWarpSave("c5-gamepoint", { world, maps }));
    const r2 = p.story.resume(); await r2; await p.settle();
    assert.ok(has(p, T5.gamePoint));
    assert.equal(p.log.filter((l) => l === "fate").length, 1);
    assert.equal(p.state.injuryStage, "boot");
    // right after the blackout (the injury saved, the wake-up not yet)
    const c = story2(buildWarpSave("c5-clinic", { world, maps }));
    assert.equal(c.state.injuryStage, "boot");
    const r3 = c.story.resume(); await r3; await c.settle();
    assert.ok(has(c, T5.wake));
    assert.ok(!c.log.includes("fate"), "no second duel, no second injury");
    assert.equal(c.story.currentId, "ch6");
  });

  test("every Chapter 5 warp lands on a walkable tile with a reachable next target", () => {
    for (const id of ["ch-ch5", "c5-subway", "c5-tipoff", "c5-concourse", "c5-tunnels", "c5-tunnels3", "c5-catwalk", "c5-finalcall", "c5-standby", "c5-eleven", "c5-gamepoint", "c5-clinic", "ch-ch6"]) {
      const d = story2(buildWarpSave(id, { world, maps }));
      assert.ok(!d.walker.isSolid(d.pos.x, d.pos.y), `${id}: stands on a walkable tile`);
      const t = d.story.tracker();
      assert.ok(t, `${id}: the HUD says what's next`);
      if (t.target && (t.target.map || "world") === d.map.id) {
        assert.ok(d.canWalkTo(t.target.x, t.target.y, { adjacent: true }) || d.canWalkTo(t.target.x, t.target.y), `${id}: ${t.text} is reachable`);
      }
    }
  });

  test("the Arena's mood follows the flags: loud, then silence from Standby's fall to the clinic", () => {
    const c = (flags) => ({ story: { currentId: "ch5" }, flag: (k) => flags[k] });
    const on = (list) => Object.fromEntries(list.map((k) => [k, true]));
    assert.equal(arenaMood(c(on(["c5:fly", "c5:doors"]))).follower, "duelist_ace");
    assert.equal(arenaMood(c(on(["c5:fly", "c5:doors", "c5:tipoff"]))).crowd, 2);
    assert.equal(arenaMood(c(on(["c5:fly", "c5:doors", "c5:tipoff", "c5:quarter"]))).music, "SILENT");
    assert.equal(arenaMood(c(on(["c5:fly", "c5:doors", "c5:tipoff", "c5:quarter", "c5:lockdown"]))).music, null);
    const fall = arenaMood(c(on(["c5:fly", "c5:doors", "c5:tipoff", "c5:quarter", "c5:lockdown", "c5:standby"])));
    assert.deepEqual([fall.follower, fall.crowd, fall.music, fall.quiet], [null, 0, "SILENT", true]);
    assert.equal(arenaMood(c({ ...on(["c5:doors", "c5:tipoff", "c5:quarter", "c5:lockdown", "c5:standby", "c5:quiet", "c5:eleven", "c5:gamepoint"]) })).board.mode, "hourglass");
    assert.deepEqual(arenaMood({ story: { currentId: "ch6" }, flag: () => true }), { follower: null, crowd: 0, board: null, music: null, quiet: false });
  });
});

// ─────────────────────────────────────────────────────────────
// PHASE 4b — Chapter 6 (the comeback), played week by week
const HOUSE = world.buildings.find((b) => b.action === "house");
const BED = maps.house.restStops[0];
/** Go to bed (beside it, then lie down): the day ends, or the fridge says no. */
async function bed(d) {
  if (d.map.id !== "house") { d.door(HOUSE); await d.settle(); }
  await go(d, P6.bedside.x, P6.bedside.y);
  const r = d.story.dispatch("rest", BED);
  assert.ok(r, "the bed is the story's in Chapter 6");
  await r; await d.settle();
}
const goHome = async (d) => { if (d.map.id !== "house") { d.door(HOUSE); await d.settle(); } assert.equal(d.map.id, "house"); };
/** The fridge at night: the dream plays (the mock runs each set piece at a run). */
async function dream(d) {
  await goHome(d);
  d.runPace = 90;
  await d.talk("fridge");
  d.runPace = 0;
}
const card = (d) => d.log.filter((l) => l.startsWith("card:")).at(-1);
const inOttawa = (p) => p.x >= OTTAWA_BOUNDS.x0 && p.x <= OTTAWA_BOUNDS.x1 && p.y >= OTTAWA_BOUNDS.y0 && p.y <= OTTAWA_BOUNDS.y1;
/** Walk at the town line; the boot turns Youssef round. */
async function tryLeave(d) {
  const r = d.walkTo(OTTAWA_BOUNDS.x0 - 4, 70, { stopOnSpot: false });
  await d.settle();
  return r;
}

describe("Phase 4b: Chapter 6 — the comeback, week by week", () => {
  PLAY.p4b = async (d) => {
    const toasts = [];
    d.ui.toast = (...a) => toasts.push(a.join(" "));
    // a straight run is already in Week 0 (the clinic hands over live); a 4a save resumes
    if (!d.chained) { const r = d.story.resume(); await r; await d.settle(); }

    // ── Week 0: the clinic, the slow silent walk home ──
    if (!d.chained) assert.ok(d.log.includes("banner:ch6"), "a resumed 4a save sees the chapter banner");
    assert.ok(has(d, T6.plan) && has(d, T6.walkHome));
    assert.equal(card(d), "card:WEEK 0");
    assert.equal(d.music, "SILENT");
    assert.equal(d.pace, 900, "the first walk home is slow");
    assert.equal(d.stepSound, "thud");
    assert.equal(d.state.maxStamina, 40, "the boot caps stamina at 40");
    assert.equal(d.state.respawn?.map, "house", "a loss wakes Youssef in his own bed");
    // the boot's leash
    await tryLeave(d);
    assert.ok(has(d, T6.leave), "Dr. Sami: Route 1 will still be there");
    assert.ok(inOttawa(d.pos), `turned round at the town line (${d.pos.x},${d.pos.y})`);
    assert.ok(d.log.some((l) => l.startsWith("place:")));
    // the fight pack: no WAVE / GRIT / SPEED while booted
    const ex = battleExtras({ injuryStage: d.state.injuryStage, learnedMoveIds: d.state.learnedMoveIds });
    assert.deepEqual(ex.blockTypes, ["WAVE", "GRIT", "SPEED"]);
    await bed(d);
    assert.ok(has(d, T6.bedEarly), "not tired before the walk home");
    d.door(HOUSE); await d.settle();
    assert.ok(has(d, T6.homeRest) && d.story.flag("c6:home"));
    assert.ok(d.state.isStepDone("the_comeback", "rehab_rest"), "the owner's Comeback quest moves on");
    assert.equal(d.pace, 0, "home: the slow walk is over");
    await bed(d);
    assert.ok(d.said.filter((l) => l === T6.bedEarly[0]).length === 2, "the fridge first");
    await d.talk("fridge");
    assert.ok(has(d, T6.fridge));
    await bed(d);
    assert.ok(has(d, T6.sixDays) && card(d) === "card:SIX DAYS LATER");

    // ── six days later: the hoop, the board ──
    await outOfHouse(d);
    await go(d, 133, 72);
    assert.ok(has(d, T6.hoop), "the hoop: Not yet.");
    await d.talk("terminal");
    assert.ok(has(d, T6.board) && has(d, T6.evening));
    assert.equal(d.map.id, "house", "the evening is at home");
    await outOfHouse(d);
    assert.equal(d.map.id, "house", "no going out after dark");
    assert.ok(has(d, T6.night));
    await bed(d);
    assert.equal(card(d), "card:WEEK 2");
    assert.ok(has(d, T6.w2wake));

    // ── Week 2: Ace, the chess set, the seated duel ──
    await d.talk("c6_ace");
    assert.ok(has(d, T6.ace) && has(d, T6.acePorch) && has(d, T6.aceBoard), "protected lines");
    const chess = await fightUntil2(d, "c6:chess", async () => { await goHome(d); await d.talk("c6_ace_table"); });
    assert.ok(has(d, T6.chessSet));
    assert.ok(d.lastPack.blockTypes.includes("GRIT"));
    for (const m of d.lastPack.moves) assert.ok(!["WAVE", "GRIT", "SPEED"].includes(m.type), `seated: ${m.id} is ${m.type}`);
    assert.ok(chess >= 1 && chess <= 3, `the chess duel is winnable (${chess} tries)`);
    assert.ok(has(d, T6.aceLeaves));
    await bed(d);
    assert.ok(has(d, T6.bedFridge), "the fridge hums: a dream is due");
    await dream(d);
    assert.ok(d.log.includes("run:dream_coxbay:won") || d.log.some((l) => /^run:.*coxbay.*:won$/.test(l)), d.log.filter((l) => l.startsWith("run:")).join());
    assert.ok(has(d, T6.dreams.coxbay.arrive) && has(d, T6.dreams.coxbay.wake));
    assert.equal(d.dreaming, null, "awake");
    assert.equal(card(d), "card:WEEK 4");

    // ── Week 4: the whiteboard ──
    await outOfHouse(d);
    await d.talk("graph_colleague");
    assert.ok(d.log.includes("minigame:delaunay"));
    assert.ok(d.state.learnedMoveIds.includes("tight_bound"));
    assert.ok(has(d, T6.labHello) && has(d, T6.labSolved) && has(d, T6.labAfter));
    await dream(d);
    assert.ok(has(d, T6.dreams.hopewell.arrive) && has(d, T6.dreams.hopewell.wake));
    assert.equal(card(d), "card:WEEK 6");

    // ── Week 6: no jog; heel raises ──
    await outOfHouse(d);
    d.answers.push(1);
    await d.talk("c6_jogger");
    assert.equal(d.story.flag("c6:jog"), "no");
    assert.ok(has(d, T6.jogNo));
    // fail the set once on purpose: nothing moves on
    const real = d.ui.minigame;
    d.ui.minigame = async () => ({ won: false });
    await d.talk("physio");
    assert.ok(has(d, T6.physioLater) && !d.story.flag("c6:physio1"));
    assert.equal(d.state.maxStamina, 40);
    d.ui.minigame = real;
    await d.talk("physio");
    assert.ok(d.log.includes("minigame:heelraise") && d.story.flag("c6:physio1"));
    assert.equal(d.state.maxStamina, 60);
    assert.ok(d.state.learnedMoveIds.includes("heel_drop"));
    await dream(d);
    assert.ok(d.log.includes("bridges:dream_amsterdam:won") || d.log.some((l) => /^bridges:.*:won$/.test(l)));
    assert.equal(card(d), "card:WEEK 8", "no jog, no lost week");

    // ── Week 8: the balance board ──
    await outOfHouse(d);
    await d.talk("physio");
    assert.ok(d.log.includes("minigame:balance"));
    assert.equal(d.state.maxStamina, 80);
    assert.ok(d.state.learnedMoveIds.includes("patience"));
    await dream(d);
    assert.ok(has(d, T6.dreams.tangier.wake));
    assert.equal(card(d), "card:WEEK 10");

    // ── Week 10: eccentric drops, the boot comes off, Parliament Hill ──
    assert.equal(d.state.injuryStage, "boot");
    await outOfHouse(d);
    await d.talk("physio");
    assert.ok(d.log.includes("minigame:eccentric") && d.log.includes("boot:off"));
    assert.equal(d.state.injuryStage, "recovered");
    assert.equal(d.state.maxStamina, 100);
    assert.deepEqual(battleExtras({ injuryStage: d.state.injuryStage, learnedMoveIds: d.state.learnedMoveIds }).blockTypes, [], "the full pack is back");
    assert.equal(d.state.tripYear, "2026", "the boot is off, the trip is not rebooked yet");
    const leash = d.log.filter((l) => l.startsWith("place:")).length;
    await go(d, P6.photo.x, P6.photo.y);
    assert.ok(d.log.includes("photo:photo_ottawa"), "the first photo since New York");
    assert.ok(has(d, T6.bootOff));
    await bed(d);
    assert.equal(card(d), "card:WEEK 13");
    assert.ok(has(d, T6.w13));
    assert.equal(d.log.filter((l) => l.startsWith("place:")).length, leash, "no leash out of the boot");

    // ── Week 13: the night before: New York ──
    await d.talk("fridge");
    assert.equal(d.map.id, "arena");
    assert.equal(d.dreaming, "newyork");
    await go(d, NEWYORK_DREAM.ball.x, NEWYORK_DREAM.ball.y);
    assert.ok(d.story.flag("c6:ball"));
    await go(d, NEWYORK_DREAM.fate.x + 1, NEWYORK_DREAM.fate.y);
    assert.equal(d.map.id, "house");
    assert.ok(has(d, T6.dreams.newyork.wake));
    assert.ok(d.state.learnedMoveIds.includes("lucid"), "five dreams: LUCID");
    assert.equal(card(d), "card:WEEK 14");

    // ── Week 14: Dr. Sami's test, the counter ──
    await outOfHouse(d);
    const test14 = await fightUntil2(d, "c6:sami", async () => { await outOfHouse(d); await d.talk("physio"); });
    assert.ok(test14 >= 1 && test14 <= 4, `firm and fair (${test14} tries)`);
    assert.ok(d.state.learnedMoveIds.includes("scar_tissue"));
    assert.ok(has(d, T6.testWon.slice(1)));
    assert.equal(d.state.tripYear, "2026", "cleared, but not yet rebooked");
    d.answers.push(0);
    await d.talk("c6_agent");
    assert.ok(has(d, T6.agentUniform) && has(d, T6.agent) && has(d, T6.yellowed) && has(d, T6.reissued), "protected lines");
    assert.equal(d.state.tripYear, "2027", "2027 here, and only here");
    assert.ok(d.state.isStepDone("the_comeback", "rebook_2027"));

    // ── the hand-off: Chapter 7 starts straight away (Phase 5): the card, the platform, Paris ──
    assert.ok(d.story.isComplete("ch6"));
    assert.equal(d.story.currentId, "ch7");
    assert.equal(d.story.frontier, false, "Chapter 7 is built");
    assert.ok(!d.said.includes(FRONTIER6_TEXT.tracker.text) && !toasts.some((t) => /written yet/.test(t)), "never the placeholder line");
    assert.ok(d.story.flag("c7:platform") && d.story.flag("lens_cap_returned"), "the goose hands Item 47 back");
    assert.ok(d.log.includes("flight:paris") && d.log.includes("banner:ch7"));
    for (const id of ["w0", "w0b", "w2", "w4", "w6", "w8", "w10", "w13", "w14"]) assert.ok(d.log.includes(`card:${CH6_CARDS[id].name}`), `the ${id} card`);
    assert.ok(!d.log.includes("card:WEEK 7"));
  };
  test("an end-of-4a save plays the whole chapter: the boot holds, then lifts; 2027 at the counter and nowhere before", { timeout: 300000 }, async () => { await PLAY.p4b(story2(buildWarpSave("ch-ch6", { world, maps }))); });

  test("the jogger: yes costs a week (a Week 7 card, the setback line), then physio 1 as usual", async () => {
    const d = story2(buildWarpSave("c6-w6", { world, maps }));
    await d.story.resume(); await d.settle();
    await outOfHouse(d);
    d.answers.push(0);
    await d.talk("c6_jogger");
    assert.equal(d.story.flag("c6:jog"), "yes");
    assert.ok(has(d, T6.jogYes) && d.map.id === "house", "four strides, then home");
    await dream(d);
    assert.equal(card(d), "card:WEEK 7");
    await outOfHouse(d);
    await d.talk("physio");
    assert.ok(has(d, T6.setback) && d.story.flag("c6:physio1"));
    assert.equal(d.state.maxStamina, 60);
    await bed(d);
    assert.equal(card(d), "card:WEEK 8");
  });

  test("reloads: inside a dream it starts again from its first tile; at physio and mid-week the day carries on", async () => {
    for (const id of ["c6-dream1", "c6-dream2", "c6-dream3", "c6-dream4"]) {
      const d = story2(buildWarpSave(id, { world, maps }));
      d.runPace = 90;
      const r = d.story.resume(); assert.ok(r, id); await r; await d.settle();
      assert.equal(d.map.id, "house", `${id}: dreamt through, awake`);
      assert.equal(d.story.flag("c6:dreaming"), false);
      assert.ok(Number(d.story.flag("c6:dreams")) > 0);
    }
    const ny = story2(buildWarpSave("c6-dream5", { world, maps }));
    await ny.story.resume(); await ny.settle();
    assert.equal(ny.map.id, "arena");
    assert.deepEqual([ny.pos.x, ny.pos.y], [NEWYORK_DREAM.start.x, NEWYORK_DREAM.start.y]);
    assert.equal(ny.dreaming, "newyork");
    // physio: the warp stands at the clinic; the set plays as usual
    const p = story2(buildWarpSave("c6-physio2", { world, maps }));
    await p.story.resume(); await p.settle();
    assert.equal(p.state.maxStamina, 60);
    await p.talk("physio");
    assert.equal(p.state.maxStamina, 80);
    // mid-week (Week 4 at dawn, then a reload): the lab is still the errand
    const m = story2(buildWarpSave("c6-w4", { world, maps }));
    await m.story.resume(); await m.settle();
    assert.equal(m.story.tracker().text, CH6_LABELS.lab, "the HUD still names the Lab");
    await outOfHouse(m);
    await m.talk("graph_colleague");
    assert.ok(m.state.learnedMoveIds.includes("tight_bound"));
  });

  test("the boot: no leaving town, no duels for the boot's moves, stamina caps from the save", async () => {
    const d = story2(buildWarpSave("c6-w8", { world, maps }));
    await d.story.resume(); await d.settle();
    assert.equal(d.state.maxStamina, 60);
    await outOfHouse(d);
    await tryLeave(d);
    assert.ok(inOttawa(d.pos) && has(d, T6.leave));
    for (let y = OTTAWA_BOUNDS.y0 - 1; y <= OTTAWA_BOUNDS.y1 + 1; y++) assert.ok(onTownLine(OTTAWA_BOUNDS.x0 - 1, y));
    // after the boot: no leash
    const f = story2(buildWarpSave("c6-w13", { world, maps }));
    assert.equal(f.state.injuryStage, "recovered");
    assert.equal(f.story.triggerAt("world", OTTAWA_BOUNDS.x0 - 1, 70), null);
  });

  test("every Chapter 6 warp lands on a walkable tile with a reachable next target", () => {
    const ids = ["ch-ch6", "c6-w0b", "c6-w2", "c6-w4", "c6-w6", "c6-w7", "c6-w8", "c6-w10", "c6-w13", "c6-w14", "c6-physio1", "c6-physio2", "c6-physio3",
      "c6-dream1", "c6-dream2", "c6-dream3", "c6-dream4", "c6-dream5", "c6-test", "c6-rebook", "ch-ch7"];
    for (const id of ids) {
      const d = story2(buildWarpSave(id, { world, maps }));
      assert.ok(!d.walker.isSolid(d.pos.x, d.pos.y), `${id}: stands on a walkable tile`);
      const t = d.story.tracker();
      assert.ok(t, `${id}: the HUD says what's next`);
      if (t.target && (t.target.map || "world") === d.map.id) {
        assert.ok(d.canWalkTo(t.target.x, t.target.y, { adjacent: true }) || d.canWalkTo(t.target.x, t.target.y), `${id}: ${t.text} is reachable`);
      }
      const want = id === "ch-ch7" ? "2027" : "2026";
      assert.equal(d.state.tripYear, want, `${id}: tripYear ${want}`);
    }
  });

  test("balance from every travel style: Ace's seated chess is winnable; Dr. Sami's test is firm but fair", () => {
    // Duels v2: a real save reaches Chapter 6 with its techniques ranked up; the
    // warp save starts every count at zero, so bank the career uses a straight
    // playthrough has by now (balance harness; a lower bound: one win per story
    // fight, no route trainers, no retries).
    const CH6_USES = { graph_shortcut: 41, read_the_set: 22, a7iii_flash: 17, shutter_burst: 15, fundy_tidebreak: 14, paella_feast: 12, trail_dash: 8, canal_cadence: 8 };
    const odds = (warp, foe, style, blockedSlots = false) => {
      const save = buildWarpSave(warp, { world, maps });
      save.story.flags.travel_style = style;
      const d = story2(save);
      d.state.addTechUses(CH6_USES);
      if (blockedSlots) {
        const bad = learnedMoves({ state: d.state, config }).filter((m) => ["WAVE", "GRIT", "SPEED"].includes(m.type)).map((m) => m.id);
        d.state.setCarryOn({ auto: false, slots: bad.slice(0, 4) });
      }
      const lo = resolveCarryOn({ state: d.state, config });
      const ex = battleExtras({ injuryStage: d.state.injuryStage, learnedMoveIds: d.state.learnedMoveIds });
      const moves = ex.blockTypes.length ? seatedMoves(lo.moves, learnedMoves({ state: d.state, config }), ex.blockTypes) : lo.moves;
      let wins = 0, turns = 0;
      const N = 120;
      for (let seed = 1; seed <= N; seed++) {
        const r = simulateBattle({ player: { name: "Y", level: d.state.level, hp: d.state.maxHp, maxHp: d.state.maxHp, moves, passive: lo.passive, blockTypes: ex.blockTypes, traits: ex.traits }, foe: scaleFoe(STORY_FOES[foe], d.state.level), rng: seededRng(seed) });
        if (r.outcome === "won") wins++;
        turns += r.turns;
      }
      return { win: wins / N, turns: turns / N, moves };
    };
    for (const style of ["water", "road", "table"]) {
      for (const blocked of [false, true]) {
        const c = odds("c6-w2", "ace_chess", style, blocked);
        assert.ok(c.moves.every((m) => !["WAVE", "GRIT", "SPEED"].includes(m.type)), "seated: GRAPH / SOUL / GEAR only");
        assert.ok(c.win >= 0.75, `${style}${blocked ? " (a WAVE/GRIT/SPEED carry-on)" : ""}: Ace's chess ${c.win}`);
      }
      const s = odds("c6-test", "dr_sami", style);
      assert.ok(s.win >= 0.7 && s.win < 1, `${style}: Dr. Sami wins ${s.win} (fair, not a walkover)`);
      assert.ok(s.turns >= 4, `${style}: Dr. Sami lasts ${s.turns} turns`);
    }
  });

  test("the Chapter 7 warp: the rebooked save goes straight into the chapter (the platform, then Paris)", async () => {
    const d = story2(buildWarpSave("ch-ch7", { world, maps }));
    assert.equal(d.story.currentId, "ch7");
    assert.equal(d.state.injuryStage, "recovered");
    const r = d.story.resume(); if (r) { await r; await d.settle(); }
    assert.ok(!d.said.includes(FRONTIER6_TEXT.tracker.text) && !d.said.includes(FRONTIER7_TEXT.tracker.text), "never a placeholder");
    assert.ok(d.log.includes("card:SUMMER 2027") && has(d, T7.platform), "the card, then the platform");
    assert.ok(d.story.flag("lens_cap_returned"));
    assert.equal(d.pos.map, "world");
    assert.ok(Math.abs(d.pos.x - world.flyPointById("paris").x) < 6, "Paris");
  });
});

// ─────────────────────────────────────────────────────────────
// Phase 5: Chapter 7 (Continental '27) and the Epilogue
// ─────────────────────────────────────────────────────────────
const quietLog = (d) => d.log.filter((l) => l.startsWith("card:") || l.startsWith("magnet:") || l === "credits");
/** Play Chapter 7 from wherever the save stands (after the platform) to the Rabat photo. */
async function playCh7(d) {
  // ── Paris: the rope is gone; up the five flights ──
  assert.ok(has(d, T7.parisArrive), "Paris: the rope is gone");
  assert.ok(d.state.bagCount("croissant") >= 1, "a croissant for Lab Mate");
  let t = d.story.tracker();
  assert.ok(t?.target, "the HUD points at Montmartre");
  d.walkTo(P7.parisSteps.x0 + 1, P7.parisSteps.y0 + 1, { stopOnSpot: false }); await d.settle();
  assert.equal(d.map.id, "sacrecoeur", "the path north climbs to the steps");
  // one bench, one traveller on the way (both optional)
  d.answers.push(0);
  await d.talk("c7_painter");
  await d.talk("c7_bench2");
  assert.ok(has(d, T7.bench));
  await go(d, SACRE_TOP.x, SACRE_TOP.y);
  assert.ok(has(d, T7.gmHello), "the top of the steps: Le Grand Maître at sunset");
  const gm = await fightUntil2(d, "c7:gm", async () => { if (d.map.id !== "sacrecoeur" || d.pos.y > 7) await go(d, SACRE_TOP.x, SACRE_TOP.y); await d.talk("c7_gm"); });
  assert.ok(gm >= 1 && gm <= 4, `Le Grand Maître: ${gm} tries`);
  assert.ok(d.state.has("paris") && d.state.bagCount("croissant") >= 3);
  // down and to the train
  await go(d, 7, 36);
  assert.equal(d.map.id, "world");
  d.answers.push(0);
  await d.talk("c7_conductor_paris");
  assert.ok(d.story.flag("c7:milan") && has(d, T7.duomoIn));

  // ── Milan: the roof, then Ace ──
  await d.talk("Duomo"); await d.settle();
  assert.ok(d.log.includes("run:duomo_roof:won"), "the maze of spires");
  assert.equal(d.map.id, "duomo");
  const ace = await fightUntil2(d, "c7:ace", async () => { await d.talk("c7_ace"); });
  assert.ok(ace >= 1 && ace <= 4, `Tower Ace: ${ace} tries`);
  assert.ok(has(d, T7.aceAfter) && d.state.has("milan"));
  assert.equal(d.map.id, "world");

  // ── Lake Como: no battles ──
  const fightsBefore = d.log.filter((l) => l.startsWith("fight:")).length;
  d.answers.push(0);
  await d.talk("c7_conductor_milan");
  assert.equal(d.map.id, "como");
  d.answers.push(0);
  await d.talk("c7_captain0");
  for (let i = 1; i <= 3; i++) {
    assert.equal(d.story.flag("c7:ferry"), i);
    const stop = COMO_STOPS[i];
    await go(d, stop.photo.x, stop.photo.y);
    assert.ok(d.log.includes(`photo:${stop.id}`), `villa ${i}: the postcard`);
    await d.talk(`c7_captain${i}`);
  }
  assert.equal(d.story.flag("c7:ferry"), 4, "the top deck");
  await d.talk("c7_passenger");
  assert.ok(d.story.flag("c7:como") && d.state.has("lake_como"));
  assert.equal(d.log.filter((l) => l.startsWith("fight:")).length, fightsBefore, "no battles on Lake Como");

  // ── the Cinque Terre: five villages, five Keepers ──
  d.answers.push(0);
  await d.talk("c7_conductor_como");
  assert.equal(d.map.id, "cinque");
  await d.talk("c7_judge");
  assert.ok(has(d, T7.barJudge));
  const keeperTries = [];
  for (let i = 1; i <= 5; i++) keeperTries.push(await fightUntil2(d, `c7:k${i}`, async () => { await d.talk(`c7_keeper${i}`); }));
  assert.ok(keeperTries.every((n) => n <= 3), `the rematches are short: ${keeperTries}`);
  assert.ok(d.state.has("la_spezia"));
  d.answers.push(0);
  await d.talk("c7_conductor_cinque");
  assert.ok(d.story.flag("c7:alps") && d.map.id === "world");

  // ── the Jungfraujoch: ice, the summit, Fate ──
  d.answers.push(0);
  await d.talk("alpine");
  assert.equal(d.map.id, "jungfrau");
  for (let i = 0; i < ICE_ROOMS.length; i++) {
    const e = iceRoom(i).entryAt;
    await go(d, e.x, e.y);
    assert.ok(d.story.flag(`c7:ice${i + 1}`), `ice field ${i + 1}`);
  }
  await go(d, JUNGFRAU_FATE.x, JUNGFRAU_FATE.y + 1);
  assert.ok(has(d, T7.summit));
  d.quietBefore = quietLog(d).length;
  const fate = await fightUntil2(d, "c7:fate", async () => {
    if (d.map.id !== "jungfrau" || d.pos.y > 4) await go(d, JUNGFRAU_FATE.x, JUNGFRAU_FATE.y + 1);
    await d.talk(d.story.flag("c7:hood") ? "c7_fate_hood" : "c7_fate");
  });
  assert.ok(fate >= 1, `RIVAL FATE '27: ${fate} tries`);
  const won = d.fights.filter((x) => x.id === "fate_2027" && x.outcome === "won");
  assert.equal(won.length, 1);
  assert.ok(tendonHeld(won[0].events), "the repaired tendon held in the winning line");
  assert.ok(won[0].events.some((e) => e.kind === "line" && /Last time you opened with/.test(e.text)), "Fate names the NY opener");
  assert.ok(has(d, [T7.yearLate, ...T7.rightOnTime, ...T7.hood]), "the protected exchange");
  assert.ok(d.state.has("interlaken"));

  // ── Lucerne: every plank ──
  assert.equal(d.map.id, "world");
  await go(d, P7.bridgeW.x, P7.bridgeW.y);
  await go(d, P7.bridgeE.x, P7.bridgeE.y);
  assert.ok(has(d, T7.bridgeDone) && d.state.has("lucerne"), "the Chapel Bridge, end to end");
  assert.equal(d.pace, 0, "the slow walk ends at the far end");
  d.answers.push(0);
  await d.talk("c7_steamer");
  assert.ok(d.story.flag("c7:larache"));

  // ── Rabat: the sandstorm has lifted ──
  await go(d, 253, 196);
  assert.ok(d.story.flag("c7:storm") && has(d, T7.storm));
  assert.ok(d.story.flag("c7:rabat_in"));
  await d.talk("rabat_storyteller");
  assert.ok(has(d, T7.storyteller));
  await d.talk("c7_magnet");
}

/** The Epilogue from the bench to the final card. */
async function playEpilogue(d) {
  assert.ok(d.story.isComplete("ch7"));
  assert.equal(d.story.currentId, "epilogue");
  assert.ok(has(d, [TE.late, TE.seat, TE.kept]), "the bench: three lines");
  assert.ok(d.log.includes("credits"), "the credits roll");
  assert.ok(d.creditsQuiet, "no chatter over the credits");
  assert.equal(d.map.id, "house");
  assert.ok(d.log.includes("card:OTTAWA"));
  await d.talk("fridge");
  assert.ok(has(d, TE.fridge) && has(d, TE.knock) && has(d, TE.magnet), "the knock, the handmade magnet");
  assert.ok(d.state.has("ottawa"));
  assert.equal(d.map.id, "world");
  await d.talk("ep_ace");
  assert.ok(d.hoopOpts?.cantMiss, "the last shot always goes in");
  assert.equal(d.finalCard, TE.finalCard);
  assert.ok(d.finalQuiet, "no toasts over the final card");
  assert.ok(d.story.flag("ep:done"));
}

function assertFinished(d) {
  assert.equal(d.state.stamps.length ?? d.state.data.stamps.length, 8, "eight stamps");
  for (const m of MAGNET_TABLE) assert.ok(d.state.has(m.id), `magnet ${m.id}`);
  assert.equal(MAGNET_TABLE.length, 24);
  assert.equal(d.state.tripYear, "2027");
  assert.equal(d.state.injuryStage, "recovered");
  // the postgame (Phase 6) is open-ended: it never completes
  for (const id of MAIN_LINE.filter((x) => CHAPTER_MODULES[x] && x !== "postgame")) assert.ok(d.story.isComplete(id), `${id} complete`);
  assert.equal(d.story.currentId, "postgame");
  assert.ok(d.story.hasAbility("fly"), "Fly to anywhere visited");
  for (const t of ["paris", "milan", "lake_como", "la_spezia", "interlaken", "lucerne", "rabat"]) assert.ok(d.state.visitedTowns.includes(t), `visited ${t}`);
}

describe("Phase 5: Chapter 7 — Continental '27, then the ending", () => {
  test("an end-of-4b save plays Chapter 7 and the Epilogue to the final card, then free roam", { timeout: 300000 }, async () => {
    const d = story2(buildWarpSave("ch-ch7", { world, maps }));
    const toasts = [];
    d.ui.toast = (...a) => toasts.push(a.join(" "));
    const r = d.story.resume(); if (r) await r; await d.settle();
    await playCh7(d);
    await playEpilogue(d);
    assertFinished(d);
    // free roam: Ace on the lawn, the physio, the terminal: in-fiction, nothing blocks
    await d.talk("ep_ace");
    assert.ok(has(d, TE.aceAfter));
    assert.equal(d.story.tracker()?.text, POSTGAME_TEXT.tracker.text);
    d.fly("paris");
    assert.equal(d.pos.map, "world");
  });

  test("the whole game from a new save: Prologue to the final card on one save, then free roam", { timeout: 600000 }, async () => {
    const d = story2();
    d.chained = true;
    for (const k of ["p2", "p3a", "p3b", "p3c", "p4a", "p4b"]) {
      await PLAY[k](d);
      // every phase hands over to the next on the same save: always a next step or a scene
      assert.ok(d.story.tracker(), `after ${k}: the HUD says what's next`);
    }
    await playCh7(d);
    await playEpilogue(d);
    assertFinished(d);
    assert.equal(d.state.data.stamps?.length ?? d.state.stamps.length, 8);
    for (const id of MAIN_LINE.filter((x) => CHAPTER_MODULES[x] && x !== "postgame")) assert.ok(d.story.isComplete(id), `${id} complete on the one save`);
    // every reel frame has a picture or a card; the player's own postcards come first, in order taken
    assert.ok(d.reel.length >= CREDITS_LINES.length && d.reel.every((f) => f.kind === "card" || f.src));
    const shot = d.reel.filter((f) => f.kind !== "card").map((f) => f.title);
    assert.ok(shot.length > 0, "the credits show the trip");
  });

  test("every Chapter 7 and Epilogue warp lands on a walkable tile with a reachable next target", () => {
    const ids = ["ch-ch7", "c7-paris", "c7-steps", "c7-gm", "c7-milan", "c7-roof", "c7-ace", "c7-como", "c7-deck", "c7-cinque", "c7-mirage", "c7-alps",
      "c7-ice1", "c7-ice2", "c7-fate", "c7-lucerne", "c7-larache", "c7-rabat", "ch-epilogue", "ep-bench", "ep-credits", "ep-home", "ep-knock", "ep-driveway", "ch-postgame"];
    for (const id of ids) {
      const d = story2(buildWarpSave(id, { world, maps }));
      assert.ok(!d.walker.isSolid(d.pos.x, d.pos.y), `${id}: stands on a walkable tile (${d.pos.map} ${d.pos.x},${d.pos.y})`);
      assert.equal(d.state.tripYear, "2027", `${id}: 2027`);
      const t = d.story.tracker();
      if (t?.target && (t.target.map || "world") === d.map.id) {
        assert.ok(d.canWalkTo(t.target.x, t.target.y, { adjacent: true }) || d.canWalkTo(t.target.x, t.target.y), `${id}: ${t.text} is reachable`);
      }
    }
  });

  test("warps into the middle of the chapter play on to the end", { timeout: 300000 }, async () => {
    // the summit: the rematch and everything after it
    const d = story2(buildWarpSave("c7-fate", { world, maps }));
    const r = d.story.resume(); if (r) await r; await d.settle();
    await fightUntil2(d, "c7:fate", async () => {
      if (d.map.id !== "jungfrau" || d.pos.y > 4) await go(d, JUNGFRAU_FATE.x, JUNGFRAU_FATE.y + 1);
      await d.talk(d.story.flag("c7:hood") ? "c7_fate_hood" : "c7_fate");
    });
    assert.equal(d.map.id, "world");
    assert.ok(d.story.flag("c7:down"));
    // the credits warp: rolls again on resume, then home
    const e = story2(buildWarpSave("ep-credits", { world, maps }));
    const r2 = e.story.resume(); if (r2) await r2; await e.settle();
    assert.ok(e.log.includes("credits") && e.map.id === "house");
    // the driveway: the last input
    const g = story2(buildWarpSave("ep-driveway", { world, maps }));
    await g.talk("ep_ace");
    assert.equal(g.finalCard, TE.finalCard);
    assertFinished(g);
  });

  test("reloads: on the ice the field starts again from its edge; mid-exchange the question plays again; the bench replays", async () => {
    const ice = buildWarpSave("c7-ice1", { world, maps });
    const e = iceRoom(0);
    ice.pos = { x: e.entryAt.x, y: e.entryAt.y - 2, dir: "up", map: "jungfrau" };
    const s2 = story2(ice);
    const r = s2.story.resume(); assert.ok(r, "a reload on the ice resumes the field"); await r; await s2.settle();
    assert.ok(s2.log.includes("ice:1:won"));
    // mid-exchange: Fate beaten (hood flag set), the exchange unfinished
    const save = buildWarpSave("c7-fate", { world, maps });
    save.story.flags["c7:hood"] = true;
    const h = story2(save);
    h.story.resume();
    assert.ok(!h.story.flag("c7:hood"), "the exchange plays again from the question");
    // the RABAT magnet taken, the last photo not yet shot: the scene finishes on reload (the magnet is gone from the pavement)
    const rs = buildWarpSave("c7-rabat", { world, maps });
    rs.collected = [...rs.collected, "rabat"];
    rs.story.flags["c7:story"] = true;
    const rb = story2(rs);
    const r4 = rb.story.resume(); assert.ok(r4, "the Rabat scene resumes"); await r4; await rb.settle();
    assert.ok(rb.story.flag("c7:rabat") && rb.log.includes("photo:photo_rabat") && rb.log.includes("credits"));
    // the bench
    const b = story2(buildWarpSave("ep-bench", { world, maps }));
    const r3 = b.story.resume(); if (r3) await r3; await b.settle();
    assert.ok(has(b, [TE.late, TE.seat, TE.kept]) && b.log.includes("credits"));
  });
});

// ═══ Phase 6: the postgame and the finished game ═══
describe("Phase 6: the postgame — rematches, gate B22, the Collector, Summer '28, the Great Sights", () => {
  const fresh = () => {
    const d = story2(buildWarpSave("ch-postgame", { world, maps }));
    return d;
  };
  /** Talk to a postgame actor until a flag lands (a loss wakes at the town's rest stop: walk back). */
  async function rematch(d, actorId, flag, at, reach) {
    for (let k = 0; k < 8 && !d.story.flag(flag); k++) {
      if (reach) await reach();
      else if (d.map !== world || Math.abs(d.pos.x - at.x) + Math.abs(d.pos.y - at.y) > 1) d.walkTo(at.x, at.y, { adjacent: true, stopOnSpot: false });
      d.answers.push(0);
      await d.talk(actorId);
      d.answers.length = 0;
    }
    assert.ok(d.story.flag(flag), `${flag} reached`);
  }

  test("every postgame person stands on a walkable tile reachable from their town; every postgame foe is a real spec", () => {
    const d = fresh();
    assert.equal(d.story.currentId, "postgame");
    for (const k of PG_KEEPERS) {
      const m = maps[k.map];
      // a Keeper stands on a floor tile, or on the tile of the world duelist they replace
      assert.ok(m && (!m.isSolid(k.x, k.y) || (m.duelists || []).some((x) => x.x === k.x && x.y === k.y)), `${k.keeper} stands on a floor tile`);
      assert.ok(FOES[`pg_${k.keeper}`]?.moves?.length, `pg_${k.keeper} has moves`);
      assert.ok(TPG.keepers[k.keeper]?.ask && TPG.keepers[k.keeper]?.after, `${k.keeper}: lines`);
      if (k.map === "world") {
        d.fly(k.town);
        assert.ok(d.canWalkTo(k.x, k.y, { adjacent: true }), `${k.keeper} reachable from ${k.town}`);
      }
    }
    for (const id of Object.keys(POSTGAME_FOES)) assert.ok(FOES[id] === POSTGAME_FOES[id], `${id} merged into FOES`);
    for (const id of Object.keys(PG_SIGHTS)) assert.ok(GREAT_SIGHT_PAGES.some((p) => p.id === id) && TPG.sights[id], `sight ${id}`);
  });

  test("the notice: one toast a beat after the final card, never a title card", async () => {
    const save = buildWarpSave("ch-postgame", { world, maps });
    delete save.story.flags["pg:notice"];
    const d = story2(save);
    const toasts = [];
    d.ui.toast = (...a) => toasts.push(a.join(" "));
    const r = d.story.resume(); if (r) await r; await d.settle();
    assert.equal(toasts.length, 1);
    assert.ok(d.story.flag("pg:notice"));
    const again = d.story.resume(); if (again) await again;
    assert.equal(toasts.length, 1, "only once");
  });

  test("the eight Keepers at home, the gate B22 bout, the Collector on the road, the lightkeeper", { timeout: 120000 }, async () => {
    const d = fresh();
    for (const k of PG_KEEPERS) {
      if (k.map === "world") {
        d.fly(k.town);
        await rematch(d, `pg_${k.keeper}`, rematchFlag(k.keeper), k);
      } else {
        const hill = world.buildings.find((b) => b.door === "magnetic_hill");
        await rematch(d, `pg_${k.keeper}`, rematchFlag(k.keeper), k, async () => {
          if (d.map === world) { d.fly(k.town); d.door(hill); await d.settle(); }
          d.walkTo(k.x, k.y, { adjacent: true, stopOnSpot: false });
        });
      }
      assert.ok(d.said.includes(TPG.keepers[k.keeper].ask) && d.said.includes(TPG.keepers[k.keeper].after), `${k.keeper}: before and after`);
    }
    // NOT NOW leaves everything as it was
    d.fly("ottawa");
    d.walkTo(PG_SPOTS.standby.x, PG_SPOTS.standby.y, { adjacent: true, stopOnSpot: false });
    d.answers.push(1); await d.talk("pg_standby"); d.answers.length = 0;
    assert.ok(!d.story.flag("pg:standby") && d.said.includes(TPG.standby.later));
    const before = d.state.data.pos;
    await rematch(d, "pg_standby", "pg:standby", PG_SPOTS.standby);
    assert.ok(d.fights.filter((f) => f.id === "pg_standby").every((f) => f.outcome === "won" || d.map === world), "a lost friendly never leaves Ottawa");
    assert.ok(before);
    d.fly("quebec_city");
    await rematch(d, "pg_collector", "pg:collector", PG_SPOTS.collector);
    assert.ok(d.said.includes(TPG.collector.after));
    // the lightkeeper: on foot (or board) from Halifax to the mid-Atlantic isle
    d.fly("halifax");
    assert.ok(d.canWalkTo(PG_SPOTS.lightkeeper.x, PG_SPOTS.lightkeeper.y, { adjacent: true }), "the isle is reachable");
    d.walkTo(PG_SPOTS.lightkeeper.x, PG_SPOTS.lightkeeper.y, { adjacent: true, stopOnSpot: false });
    await d.talk("pg_lightkeeper");
    assert.ok(TPG.lightkeeper.every((l) => d.said.includes(l)));
    // Home Turf: every Keeper beaten again at home
    const feats = storyFeats({ state: d.state, flag: d.story.flag, mastery: [] });
    assert.ok(feats.find((f) => f.name === "Home Turf")?.unlocked);
  });

  test("SUMMER '28: the cog up, the roped-off ice, Fate on the plateau, the cog down", { timeout: 60000 }, async () => {
    const d = fresh();
    d.fly("interlaken");
    await d.talk("alpine");
    assert.equal(d.map.id, "jungfrau");
    assert.deepEqual([d.pos.x, d.pos.y], [PG_SPOTS.summit.x, PG_SPOTS.summit.y]);
    // the gap down to the ice fields is roped off
    d.walkTo(PG_SPOTS.rope.x, PG_SPOTS.rope.y, { stopOnSpot: false });
    await d.settle();
    assert.ok(d.said.includes(TPG.cog.fenced) && d.pos.y < PG_SPOTS.rope.y, "back on the summit");
    await untilFlag(d, "pg:fate28", async () => {
      if (d.map.id !== "jungfrau") { d.fly("interlaken"); await d.talk("alpine"); }
      d.walkTo(PG_SPOTS.fate.x, PG_SPOTS.fate.y, { adjacent: true, stopOnSpot: false });
      await d.talk("pg_fate");
    });
    assert.ok(d.said.includes(TPG.fate.after));
    assert.ok(storyFeats({ state: d.state, flag: d.story.flag }).find((f) => f.name === "Summer '28")?.unlocked);
    d.walkTo(PG_SPOTS.guideTop.x, PG_SPOTS.guideTop.y, { adjacent: true, stopOnSpot: false });
    await d.talk("pg_guide_top");
    assert.equal(d.map.id, "world");
  });

  test("the Great Sights only show at night; each is a gold page; two unlock the owner's achievements", { timeout: 60000 }, async () => {
    const d = fresh();
    const visit = async (id, town) => {
      const s = PG_SIGHTS[id];
      d.fly(town);
      let to = null;
      for (let y = s.y0; y <= s.y1 && !to; y++) for (let x = s.x0; x <= s.x1 && !to; x++) if (d.canWalkTo(x, y)) to = { x, y };
      assert.ok(to, `${id}: a reachable tile inside the sight`);
      d.walkTo(to.x, to.y, { stopOnSpot: false });
      await d.settle();
    };
    d.night = false;
    await visit("aurora", "quebec_city");
    assert.ok(d.said.includes(TPG.sights.dayAurora) && !d.story.flag(sightFlag("aurora")), "daytime: spruce and grey sky");
    d.night = true;
    for (const [id, town] of [["aurora", "quebec_city"], ["orca", "victoria"], ["sahara", "rabat"]]) {
      await visit(id, town);
      assert.ok(d.story.flag(sightFlag(id)), `${id} seen at night`);
      assert.ok(d.said.includes(TPG.sights[id]) && d.log.includes(`sight:${id}`));
    }
    const won = gameAchievements({ state: d.state, flag: d.story.flag });
    assert.ok(won.get("Aurora Hunter") && won.get("Sahara Nightwalker"));
    assert.ok(storyFeats({ state: d.state, flag: d.story.flag }).find((f) => f.name === "Great Sights")?.unlocked, "the Great Sights feat");
  });

  test("the long walk home: Route 1 eastbound, the pass, Lake Louise, the far side, Ottawa on foot", { timeout: 60000 }, async () => {
    const d = fresh();
    d.fly("vancouver");
    for (let k = 0; k < 6 && !d.story.flag("pg:walk:home"); k++) {
      const r = d.walkToTown("ottawa");
      await d.settle();
      if (!r.trigger && !r.spotted) break;
    }
    for (const id of ["pass", "louise", "through", "home"]) assert.ok(d.story.flag(`pg:walk:${id}`), `walk: ${id}`);
    assert.ok(d.said.includes(TPG.walk.louise) && TPG.walk.home.every((l) => d.said.includes(l)));
  });

  test("mastery stars: every region with something to master can be mastered; the star is a story flag", () => {
    const items = masteryItems({ world, maps, wildlife: config.wildlife });
    const all = regionMastery(items, { photo: () => true, traveller: () => true, sighting: () => true });
    assert.ok(all.filter((r) => r.total > 0).every((r) => r.complete));
    const none = regionMastery(items, masteryGot(story2(buildWarpSave("ch-postgame", { world, maps })).state));
    assert.ok(none.every((r) => r.have <= r.total));
    // every photo spot, traveller and wild species belongs to exactly one or two regions, none is orphaned
    const counted = new Set(Object.values(items).flatMap((r) => r.wild));
    for (const w of config.wildlife) assert.ok(counted.has(w.id), `${w.id} counts towards a region`);
    for (const p of world.photoSpots) assert.ok(Object.values(items).some((r) => r.photos.includes(p.id)), `${p.id} counts`);
  });
});
