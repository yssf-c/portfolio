// Phase 1 foundations: the 384×208 world and its routes, abilities and the
// walker, the story engine, maps + doors, save v2 + v1 migration, route
// travellers, rest stops and debug warps. Pure modules only (no DOM).
// Run: node --test scripts/travels-foundations.test.mjs
import assert from "node:assert/strict";
import { test, describe } from "node:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import config from "../public/travels/data/config.js";
import { buildWorld, floodFrom, canReachOrFace, WORLD_W, WORLD_H, REGIONS, REGION_IDS, TOWNS } from "../public/travels/js/game/world.js";
import { finalizeWorld } from "../public/travels/js/game/world/finalize.js";
import { createCanvas, tileHash } from "../public/travels/js/game/world/canvas.js";
import { buildAtlas, upscale, ATLAS_W, ATLAS_H, SCALE } from "../public/travels/js/game/world/geography.js";
import { carve, carveCost } from "../public/travels/js/game/world/routes.js";
import { G, O, GATE_OBJECTS } from "../public/travels/js/game/tiles.js";
import { findPath } from "../public/travels/js/game/pathfinding.js";
import { ABILITIES, LEGACY_KIT, gateAbility, createWalker, flyTargets, isSurfTile } from "../public/travels/js/game/abilities.js";
import { createStory, REGION_STATES, LEGACY_SEALED } from "../public/travels/js/game/story.js";
import { CHAPTERS, MAIN_LINE } from "../public/travels/data/story/chapters.js";
import { CHAPTER_MODULES, registerChapter } from "../public/travels/js/story/index.js";
import { createLegacyTracker } from "../public/travels/js/story/legacy.js";
import { buildMaps, doorstep } from "../public/travels/js/game/maps/index.js";
import { createGameState, SAVE_VERSION, STORAGE_KEY, PHOTOS_STORAGE_KEY, MAP_IDS, DEFAULT_TITLE } from "../public/travels/js/game/state.js";
import { buildStickers } from "../public/travels/js/game/stickers.js";
import { spotted, approachPath, findSpotter, opposite } from "../public/travels/js/game/travellers.js";
import { warpIds, warpById, buildWarpSave, registerWarp, prior } from "../public/travels/js/game/warps.js";
import { STAMPS, stampByKeeper } from "../public/travels/data/stamps.js";
import { MAGNET_TABLE, magnetByMoment } from "../public/travels/data/magnets.js";
import { FOES } from "../public/travels/data/foes.js";
import * as WORLD_TEXT from "../public/travels/data/story/world.js";

const ROOT = join(import.meta.dirname, "..", "public", "travels");
const world = buildWorld();
const maps = buildMaps(world);
const stickers = buildStickers(config.magnets);

function memoryStorage(seed = {}) {
  const m = new Map(Object.entries(seed));
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), dump: () => m };
}
const isWalkable = (x, y, mapId = "world") => { const m = maps[mapId]; return !!m && m.inBounds(x, y) && !m.isSolid(x, y); };
const newState = (storage = memoryStorage()) => createGameState({
  storage, stickers, spawn: world.spawn, isWalkable,
  sideQuests: config.sideQuests, inventory: config.inventory, wildlife: config.wildlife, arcs: config.arcs, duelistIds: Object.keys(config.duelists),
});
const legacyWalker = (w = world) => createWalker(w, { has: (a) => LEGACY_KIT.includes(a), canEnter: (r) => !LEGACY_SEALED.includes(r) });

// ─────────────────────────────────────────────────────────────
describe("world: 384×208, regions, towns and routes", () => {
  test("size, determinism and a region for every land tile", () => {
    assert.equal(world.w, WORLD_W);
    assert.equal(world.h, WORLD_H);
    assert.equal(WORLD_W, ATLAS_W * SCALE);
    assert.equal(WORLD_H, ATLAS_H * SCALE);
    const again = buildWorld();
    assert.deepEqual(again.ground, world.ground);
    assert.deepEqual(again.objects, world.objects);
    assert.deepEqual(again.items, world.items);
    assert.deepEqual(again.travellers, world.travellers);
    let land = 0, tagged = 0;
    for (let y = 0; y < world.h; y++) for (let x = 0; x < world.w; x++) {
      if (world.groundAt(x, y) === G.DEEP) continue;
      land++;
      if (world.regionAt(x, y)) tagged++;
    }
    assert.ok(tagged / land > 0.99, `only ${tagged}/${land} tiles have a region`);
  });

  test("every region has a look descriptor (palette / weather / time)", () => {
    assert.deepEqual(REGION_IDS, REGIONS.map((r) => r.id));
    for (const r of REGIONS) {
      assert.ok(r.look && r.look.palette && r.look.weather && r.look.time, `${r.id} look`);
      assert.equal(world.looks[r.id], r.look);
    }
  });

  test("every town is a rect inside the world, with a fly point and a rest stop", () => {
    assert.ok(TOWNS.length >= 25);
    for (const t of world.towns) {
      assert.ok(t.x0 >= 0 && t.y0 >= 0 && t.x1 < world.w && t.y1 < world.h, t.id);
      const rest = world.restStops.find((r) => r.town === t.id) || maps.house.restStops.find((r) => r.town === t.id);
      const fly = world.flyPoints.find((f) => (f.town || f.id) === t.id);
      if (fly) assert.ok(rest, `${t.id} has a fly point but no rest stop`);
    }
    // Every fly-point town has a rest stop (bench / café table / the house bed)
    for (const f of world.flyPoints) {
      const town = f.town || f.id;
      assert.ok(world.restStops.some((r) => r.town === town) || maps.house.restStops.some((r) => r.town === town), `no rest stop in ${town}`);
    }
  });

  test("routes are numbered, carry tall grass, a side path to a hidden item and a gated shortcut", () => {
    assert.ok(world.routes.length >= 20);
    const nums = world.routes.map((r) => r.num);
    assert.equal(new Set(nums).size, nums.length, "route numbers are unique");
    for (const r of world.routes) {
      assert.ok(Number.isInteger(r.num) && r.num > 0, `${r.id} number`);
      const items = world.items.filter((i) => i.route === r.id);
      assert.ok(items.some((i) => i.hidden), `${r.id} has no hidden item`);
      assert.ok(r.shortcut && ["min_cut", "clip_in", "surf", "ferry_pass"].includes(r.shortcut.gate), `${r.id} has no gated shortcut`);
      // a pocket shortcut always guards a visible cache
      if (r.shortcut.kind === "pocket") assert.ok(items.some((i) => i.gated === r.shortcut.gate), `${r.id} pocket has no cache`);
    }
    let tall = 0;
    for (let i = 0; i < world.ground.length; i++) if (world.ground[i] === G.TALL) tall++;
    assert.ok(tall > 400, `only ${tall} tall-grass tiles`);
  });

  test("gated caches sit behind their gate: unreachable without the ability, reachable with it", () => {
    const all = createWalker(world, { has: () => true, canEnter: () => true });
    const seenAll = floodFrom(world, world.spawn.x, world.spawn.y, all.isSolid);
    const caches = world.items.filter((i) => i.gated && i.route !== "route_27"); // NY is sealed in legacy mode anyway
    assert.ok(caches.length >= 20);
    const byGate = new Map();
    for (const c of caches) byGate.set(c.gated, [...(byGate.get(c.gated) || []), c]);
    for (const [gate, list] of byGate) {
      const without = createWalker(world, { has: (a) => a !== gate, canEnter: () => true });
      const seenWithout = floodFrom(world, world.spawn.x, world.spawn.y, without.isSolid);
      for (const c of list) {
        assert.ok(seenAll[c.y * world.w + c.x], `${c.id} unreachable even with every ability`);
        assert.ok(!seenWithout[c.y * world.w + c.x], `${c.id} reachable without ${gate}`);
      }
    }
  });

  test("route travellers stand beside their road, facing it, with a real foe", () => {
    assert.ok(world.travellers.length >= 1);
    for (const t of world.travellers) {
      assert.ok(FOES[t.foe], `${t.id} foe`);
      assert.equal(world.entityAt(t.x, t.y)?.type, "traveller");
      assert.ok(world.travellerById(t.id) === t);
      // something walkable lies within sight
      const seen = [];
      for (let k = 1; k <= t.sight; k++) {
        const d = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[t.dir];
        seen.push(!world.isSolid(t.x + d[0] * k, t.y + d[1] * k));
      }
      assert.ok(seen.some(Boolean), `${t.id} stares at a wall`);
    }
  });

  test("canvas helpers: at() translates, tileHash is stable", () => {
    const c = createCanvas(20, 10);
    const sub = c.at(5, 2);
    sub.setG(1, 1, G.SAND);
    assert.equal(c.getG(6, 3), G.SAND);
    assert.equal(tileHash(3, 4), tileHash(3, 4));
    assert.notEqual(tileHash(3, 4), tileHash(4, 3));
  });

  test("atlas upscales ×2 and keeps coasts", () => {
    const atlas = buildAtlas();
    assert.equal(atlas.W, ATLAS_W);
    const up = upscale(atlas, ATLAS_W * 2, ATLAS_H * 2);
    assert.equal(up.W, ATLAS_W * 2);
    let same = 0, n = 0;
    for (let y = 0; y < ATLAS_H; y += 3) for (let x = 0; x < ATLAS_W; x += 3) {
      n++;
      if ((atlas.getG(x, y) === G.DEEP) === (up.getG(x * 2, y * 2) === G.DEEP)) same++;
    }
    assert.ok(same / n > 0.9, `coastline drifted: ${same}/${n}`);
  });

  test("route carving prefers roads and refuses walls", () => {
    const c = createCanvas(30, 10);
    c.rect(0, 0, 29, 9, (x, y) => c.setG(x, y, G.GRASS));
    const blocked = new Uint8Array(30 * 10);
    for (let y = 0; y < 9; y++) blocked[y * 30 + 15] = 1; // a wall with one gap at y=9
    const tiles = carve(c, blocked, [[2, 2], [27, 2]]);
    assert.ok(tiles.some(([x, y]) => x === 15 && y === 9), "goes round through the gap");
    assert.equal(carveCost(c, blocked, 15, 3), Infinity);
    assert.equal(c.getG(2, 2), G.PATH, "carved tiles become road");
    assert.ok(carveCost(c, blocked, 2, 2) < carveCost(c, blocked, 20, 5), "existing road is cheaper than grass");
  });
});

// ─────────────────────────────────────────────────────────────
describe("no soft-locks: everything the current game needs is reachable on foot / ferry", () => {
  const walk = legacyWalker();
  const seen = floodFrom(world, world.spawn.x, world.spawn.y, walk.isSolid);
  const face = (x, y) => canReachOrFace(world, seen, x, y, walk.isSolid);

  test("with the legacy kit only: stickers, NPCs, duelists, signs, ferries, photo spots, rest stops, fly points", () => {
    for (const s of world.stickers) assert.ok(seen[s.y * world.w + s.x], `sticker ${s.id}`);
    for (const n of world.npcs) assert.ok(face(n.x, n.y), `npc ${n.id}`);
    for (const d of world.duelists) assert.ok(face(d.x, d.y), `duelist ${d.id}`);
    for (const s of world.signs) {
      if (world.regionAt(s.x, s.y) === "newyork") continue; // sealed in legacy mode
      assert.ok(face(s.x, s.y), `sign ${s.title}`);
    }
    for (const f of world.ferries) assert.ok(face(f.x, f.y) && seen[f.to.y * world.w + f.to.x], `ferry ${f.dest}`);
    for (const p of world.photoSpots) assert.ok(seen[p.y * world.w + p.x], `photo ${p.id}`);
    for (const r of world.restStops.filter((x) => !x.map || x.map === "world")) assert.ok(face(r.x, r.y), `rest ${r.id}`);
    for (const f of world.flyPoints) assert.ok(seen[f.y * world.w + f.x], `fly ${f.id}`);
    for (const t of world.travellers) assert.ok(face(t.x, t.y), `traveller ${t.id}`);
    for (const b of world.buildings.filter((b) => (b.info || b.door) && world.regionAt(b.x, b.y + b.h) !== "newyork")) {
      assert.ok(face(b.x + Math.floor(b.w / 2), b.y + b.h - 1), `building ${b.name}`);
    }
  });

  test("every hidden (non-gated) route item is reachable with the legacy kit", () => {
    for (const i of world.items.filter((x) => !x.gated && world.regionAt(x.x, x.y) !== "newyork")) {
      assert.ok(seen[i.y * world.w + i.x], `${i.id} unreachable`);
    }
  });

  test("New York is sealed in legacy mode, and its border explains itself", () => {
    const ny = world.zones.find((z) => z.name === "NEW YORK");
    assert.ok(ny);
    let inside = 0;
    for (let y = ny.y0; y <= ny.y1; y++) for (let x = ny.x0; x <= ny.x1; x++) if (seen[y * world.w + x]) inside++;
    assert.equal(inside, 0, "no New York tile is reachable while sealed");
    // walking into the seal says why
    let sealedWhy = null;
    for (let y = ny.y0; y <= ny.y1 && !sealedWhy; y++) for (let x = ny.x0; x <= ny.x1 && !sealedWhy; x++) {
      const w = walk.why(x, y);
      if (w?.kind === "sealed") sealedWhy = w;
    }
    assert.equal(sealedWhy?.region, "newyork");
    assert.ok(WORLD_TEXT.GATE_TEXT.sealed.newyork);
  });

  test("the house interior: door in, door out, fridge + bed reachable", () => {
    const house = maps.house;
    const hw = legacyWalker(house);
    const s2 = floodFrom(house, house.entry.x, house.entry.y, hw.isSolid);
    for (const d of house.doors) assert.ok(s2[d.y * house.w + d.x], "doormat reachable");
    for (const p of house.props) assert.ok(canReachOrFace(house, s2, p.x, p.y, hw.isSolid), `prop ${p.id}`);
    for (const r of house.restStops) assert.ok(canReachOrFace(house, s2, r.x, r.y, hw.isSolid), "bed");
    for (const d of house.doors) assert.ok(seen[d.to.y * world.w + d.to.x], "the door leads to a reachable doorstep");
  });
});

// ─────────────────────────────────────────────────────────────
describe("abilities + walker", () => {
  test("ten abilities, each a flag; gated ones explain themselves", () => {
    assert.equal(ABILITIES.length, 10);
    assert.deepEqual([...LEGACY_KIT].sort(), ["ferry_pass", "flash", "fly"]);
    for (const id of ["min_cut", "surf", "clip_in", "ferry_pass"]) assert.ok(ABILITIES.find((a) => a.id === id).blocked, id);
  });

  test("gateAbility maps every gate tile to its ability", () => {
    const found = new Map();
    for (let y = 0; y < world.h; y++) for (let x = 0; x < world.w; x++) {
      const a = gateAbility(world, x, y);
      if (a) found.set(a, (found.get(a) || 0) + 1);
    }
    for (const a of ["min_cut", "clip_in", "surf", "ferry_pass"]) assert.ok(found.get(a) > 0, `no ${a} gate`);
    assert.ok(GATE_OBJECTS.has ? GATE_OBJECTS.has(O.REDTAPE) : Object.values(GATE_OBJECTS).length);
  });

  test("walker: abilities open gates, seals close regions, why() says which", () => {
    const tape = [];
    for (let y = 0; y < world.h && !tape.length; y++) for (let x = 0; x < world.w; x++) if (world.objectAt(x, y) === O.REDTAPE) { tape.push([x, y]); break; }
    const [tx, ty] = tape[0];
    const none = createWalker(world, { has: () => false });
    const cut = createWalker(world, { has: (a) => a === "min_cut" });
    assert.ok(none.isSolid(tx, ty));
    assert.deepEqual(none.why(tx, ty), { kind: "ability", ability: "min_cut" });
    assert.equal(cut.isSolid(tx, ty), false);
    const sealed = createWalker(world, { has: () => true, canEnter: (r) => r !== "ontario" });
    assert.equal(sealed.why(world.spawn.x, world.spawn.y)?.kind, "sealed");
    assert.equal(none.why(-1, 0).kind, "solid");
  });

  test("surf tiles are shallow water only", () => {
    let surf = 0;
    for (let y = 0; y < world.h; y++) for (let x = 0; x < world.w; x++) if (isSurfTile(world, x, y)) { surf++; assert.equal(world.groundAt(x, y), G.WATER); }
    assert.ok(surf > 0);
  });

  test("flyTargets: only towns walked into (fly-anywhere is gone)", () => {
    assert.deepEqual(flyTargets(world, { visited: [] }), []);
    const t = flyTargets(world, { visited: ["ottawa", "halifax"] });
    assert.deepEqual(t.map((f) => f.town || f.id).sort(), ["halifax", "ottawa"]);
    assert.equal(flyTargets(world, { allTowns: true }).length, world.flyPoints.length);
  });

  test("main.js gates Fly on the ability and visited towns (no teleport anywhere)", () => {
    const main = readFileSync(join(ROOT, "js", "main.js"), "utf8");
    const fb = main.slice(main.indexOf("function flyBlock"), main.indexOf("function flyTo"));
    assert.match(fb, /story\.hasAbility\('fly'\)/);
    assert.match(fb, /state\.hasVisitedTown\?\.\(fp\.town \|\| fp\.id\)/);
    assert.match(main, /canFly: \(fp\) => flyBlock\(fp\)/);
    const ft = main.slice(main.indexOf("function flyTo"), main.indexOf("// ── 6."));
    assert.match(ft, /const why = flyBlock\(fp\);/);
  });
});

// ─────────────────────────────────────────────────────────────
describe("story engine", () => {
  const mk = (modules = {}) => { const st = newState(); st.load(); return { st, story: createStory({ state: st, modules, regions: REGION_IDS }) }; };

  test("the full chapter list is registered as data, unbuilt chapters marked", () => {
    assert.ok(CHAPTERS.length >= 12);
    assert.equal(MAIN_LINE[0], "prologue");
    for (const c of CHAPTERS) {
      assert.ok(c.id && c.title && c.banner?.name, c.id);
      assert.equal(typeof c.built, "boolean");
      assert.ok(Number.isInteger(c.phase) && c.phase >= 2, `${c.id} phase`);
      for (const r of [c.region, ...(c.opens || [])].filter(Boolean)) assert.ok(REGION_IDS.includes(r), `${c.id} region ${r}`);
      for (const s of c.stamps || []) assert.ok(STAMPS.some((x) => x.id === s), `${c.id} stamp ${s}`);
    }
    // Phase 2 built the Prologue, Chapter 1, the Delayed interlude and the Toronto side quest;
    // Phase 3a adds Chapter 2 and the Empty Fridge; Phase 3b adds Chapter 3 (the Riviera);
    // Phase 3c adds Chapter 4 (Iberia and the Strait) and the Night Before; Phase 4a adds Chapter 5 (New York);
    // Phase 4b adds Chapter 6 (the comeback); Phase 5 adds Chapter 7 (Continental '27) and the Epilogue;
    // Phase 6 adds the postgame
    assert.deepEqual(Object.keys(CHAPTER_MODULES), ["prologue", "ch1", "int1", "side_toronto", "ch2", "int2", "ch3", "ch4", "int3", "ch5", "ch6", "ch7", "epilogue", "postgame"]);
    for (const id of Object.keys(CHAPTER_MODULES)) assert.equal(CHAPTERS.find((c) => c.id === id).built, true, id);
  });

  test("legacy mode: unbuilt chapter → all regions open except New York, legacy kit on", () => {
    const { story } = mk();
    assert.equal(story.currentId, "prologue");
    assert.equal(story.legacy, true);
    for (const r of REGION_IDS) assert.equal(story.regionState(r), r === "newyork" ? "sealed" : "open", r);
    for (const a of LEGACY_KIT) assert.ok(story.hasAbility(a), a);
    assert.equal(story.hasAbility("surf"), false);
    assert.ok(REGION_STATES.includes("mastered"));
  });

  test("stamps grant their ability; stored grants count too", () => {
    const { st, story } = mk();
    assert.equal(story.hasAbility("surf"), false);
    st.addStamp("tide_warden");
    assert.equal(story.hasAbility("surf"), true);
    st.grantAbility("bicycle");
    assert.equal(story.hasAbility("bicycle"), true);
    assert.equal(stampByKeeper("gale_captain").ability, "ferry_pass");
  });

  test("a built chapter: steps, flags, completion, grants, banners and seals (Prologue expressed as data + module)", () => {
    const events = [];
    const prologue = {
      id: "prologue",
      steps: [
        { id: "wake", label: "Get out of bed" },
        { id: "fridge", label: "Check the fridge", done: (ctx) => !!ctx.flag("fridge_seen"), target: { map: "house", x: 10, y: 3 } },
        { id: "out", label: "Head outside", done: (ctx) => ctx.state.hasVisitedTown("ottawa") },
      ],
      onStart: () => events.push("start"),
      onComplete: () => events.push("done"),
      hooks: { npc: (ctx, npc) => (npc.id === "prof" ? (ctx.setFlag("met_prof"), true) : false) },
    };
    const ch1 = { id: "ch1", steps: [{ id: "a", label: "Surf" }], onStart: () => events.push("ch1") };
    const { st, story } = mk({ prologue, ch1 });
    story.onEvent((t, p) => events.push(`${t}:${p.completed || p.step || p.k || ""}`));
    assert.equal(story.legacy, false);
    // sealed: only the prologue's regions are open
    assert.equal(story.regionState("ontario"), "open");
    assert.equal(story.regionState("pacific"), "sealed");
    assert.equal(story.hasAbility("fly"), false, "no legacy kit once the story is real");
    assert.equal(story.tracker().text, "Get out of bed");
    assert.equal(story.tracker().title, "PROLOGUE · 47 ITEMS");
    assert.equal(story.dispatch("npc", { id: "prof" }), true);
    assert.equal(story.flag("met_prof"), true);
    assert.equal(story.dispatch("npc", { id: "aya" }), false);
    assert.equal(story.poll(), null, "wake has no predicate");
    story.completeStep("wake");
    assert.equal(story.poll(), null, "fridge not seen yet");
    story.setFlag("fridge_seen");
    assert.equal(story.poll().done, true);
    assert.deepEqual(story.tracker().target, null);
    st.visitTown("ottawa");
    const r = story.poll();
    assert.equal(r.chapterDone, true);
    assert.equal(r.next, "ch1");
    assert.equal(r.banner.name, CHAPTERS.find((c) => c.id === "ch1").banner.name);
    assert.equal(story.currentId, "ch1");
    assert.ok(story.isComplete("prologue"));
    assert.equal(story.hasAbility("flash"), true, "prologue grants flash");
    assert.equal(story.regionState("pacific"), "open", "ch1 opens the Pacific");
    assert.ok(events.includes("done") && events.includes("ch1"));
    assert.ok(events.includes("chapter:prologue"));
    // saved in the v2 record
    assert.deepEqual(st.story.completed, ["prologue"]);
    assert.equal(st.story.chapter, "ch1");
  });

  test("region states: cleared when its chapters are done, mastered by flag", () => {
    const { story } = mk({ prologue: { id: "prologue", steps: [{ id: "x", label: "x" }] } });
    story.completeStep("x");
    assert.equal(story.regionState("ontario"), "open", "int1/side chapters still own Ontario");
    story.setFlag("mastered:ontario");
    assert.equal(story.regionState("ontario"), "mastered");
  });

  test("jumpTo (warps) marks earlier chapters complete; moments award magnets once", () => {
    const { story } = mk();
    assert.ok(story.jumpTo("ch2"));
    assert.deepEqual(story.outline().filter((c) => c.state === "done").map((c) => c.id), MAIN_LINE.slice(0, MAIN_LINE.indexOf("ch2")));
    const withMoment = MAGNET_TABLE.find((m) => m.moment);
    assert.ok(withMoment, "the magnet table has moment-earned magnets");
    assert.equal(magnetByMoment(withMoment.moment), withMoment);
    let wired = 0;
    story.wireMoment(withMoment.moment, () => wired++);
    assert.equal(story.moment(withMoment.moment), withMoment);
    assert.equal(story.moment(withMoment.moment), null, "earned once");
    assert.equal(wired, 2);
  });

  test("legacy tracker wraps the old campaign guide", () => {
    const st = newState(); st.load();
    const t = createLegacyTracker({ state: st, config, world })();
    assert.ok(t && t.text && t.title);
    const story = createStory({ state: st, legacyTracker: createLegacyTracker({ state: st, config, world }) });
    assert.equal(story.tracker().kind, "legacy");
  });

  test("registerChapter validates", () => {
    assert.throws(() => registerChapter({}));
  });
});

// ─────────────────────────────────────────────────────────────
describe("maps + doors", () => {
  test("the house: 12×9 interior, entry, doors back to the world doorstep", () => {
    const h = maps.house;
    assert.equal(h.id, "house");
    assert.equal(h.interior, true);
    assert.ok(MAP_IDS.includes("house"));
    assert.ok(!h.isSolid(h.entry.x, h.entry.y));
    const b = world.buildings.find((x) => x.door === "house");
    assert.ok(b, "Youssef's house has a door");
    assert.deepEqual(b.doorTo, { map: "house", ...h.entry });
    const step = doorstep(b);
    for (const d of h.doors) {
      assert.equal(d.to.map, "world");
      assert.deepEqual([d.to.x, d.to.y], [step.x, step.y]);
      assert.equal(h.doorAt(d.x, d.y), d);
    }
    assert.ok(!world.isSolid(step.x, step.y), "the doorstep is walkable");
    assert.ok(h.props.some((p) => p.action === "fridge"));
    assert.equal(h.restStops[0].town, "ottawa");
  });

  test("pathfinding is map-aware (inside the house)", () => {
    const h = maps.house;
    const p = findPath(h, h.entry.x, h.entry.y, h.doors[0].x, h.doors[0].y);
    assert.ok(p && p.length >= 1);
    assert.equal(findPath(h, h.entry.x, h.entry.y, 0, 0), null);
  });

  test("finalizeWorld builds lookups for any small map", () => {
    const w = 4, h = 3;
    const m = finalizeWorld({ id: "t", w, h, ground: new Uint8Array(w * h).fill(G.FLOOR), objects: new Uint8Array(w * h), buildings: [], signs: [], npcs: [], duelists: [], ferries: [], stickers: [], props: [{ id: "p", x: 1, y: 1, name: "P" }], doors: [{ x: 0, y: 2, to: { map: "world", x: 1, y: 1 } }] });
    assert.equal(m.entityAt(1, 1).type, "prop");
    assert.ok(m.isSolid(1, 1));
    assert.ok(m.doorAt(0, 2));
    assert.equal(m.isSolid(0, 2), false);
  });
});

// ─────────────────────────────────────────────────────────────
describe("save v2 + v1 migration", () => {
  test("SAVE_VERSION is 2 and new fields round-trip", () => {
    assert.equal(SAVE_VERSION, 2);
    const store = memoryStorage();
    const a = newState(store); a.load();
    a.setPos(5, 6, "up", "house");
    a.addStamp("tide_warden");
    a.grantAbility("bicycle");
    a.visitTown("ottawa");
    a.setRespawn({ map: "house", x: 2, y: 3, dir: "up", town: "ottawa" });
    a.recordLoss("route_backpacker");
    a.findItem("route_2_item", "stroopwafel", 1);
    a.defeatTraveller("layover_grunts", 10);
    a.rememberBattle("layover_grunts", { opener: "trail_run", typeUsage: { GRIT: 2 } });
    a.setCarryOn({ auto: false, slots: ["trail_run"] });
    a.recordMinigame("hoop", { won: true, score: 90 });
    a.save({ force: true });
    const raw = JSON.parse(store.dump().get(STORAGE_KEY));
    assert.equal(raw.version, 2);
    const b = newState(store); b.load();
    assert.equal(b.map, "house");
    assert.deepEqual(b.data.pos, { x: 5, y: 6, dir: "up", map: "house" });
    assert.ok(b.hasStamp("tide_warden"));
    assert.ok(b.abilities.includes("bicycle"));
    assert.ok(b.hasVisitedTown("ottawa"));
    assert.equal(b.respawn.map, "house");
    assert.equal(b.lossCount("route_backpacker"), 1);
    assert.ok(b.hasFoundItem("route_2_item"));
    assert.ok(b.hasDefeatedTraveller("layover_grunts"));
    assert.equal(b.battleMemory("layover_grunts").opener, "trail_run");
    assert.equal(b.typeUsage.GRIT, 2);
    assert.deepEqual(b.minigameRecord("hoop"), { plays: 1, wins: 1, best: 90 });
  });

  test("an invalid position on a map falls back to the spawn", () => {
    const store = memoryStorage({ [STORAGE_KEY]: JSON.stringify({ version: 2, pos: { x: 0, y: 0, dir: "up", map: "house" } }) });
    const st = newState(store); st.load();
    assert.equal(st.map, "world");
    assert.deepEqual([st.data.pos.x, st.data.pos.y], [world.spawn.x, world.spawn.y]);
    const bad = memoryStorage({ [STORAGE_KEY]: JSON.stringify({ version: 2, pos: { x: 3, y: 3, map: "atlantis" } }) });
    const s2 = newState(bad); s2.load();
    assert.equal(s2.map, "world");
  });

  test("v1 saves migrate: postcards, candid photos, sightings, settings, titles kept; story at the Prologue", () => {
    const photo = { id: "p1", zone: "PARIS", spotId: null, thumb: null, title: "x", t: 1 };
    const v1 = {
      version: 1, introSeen: true, collected: ["nice", "paris"], xp: 900, pos: { x: 57, y: 34, dir: "left" },
      settings: { muted: true, music: false, autoRun: true },
      spotsSnapped: ["photo_paris"], candidZones: ["PARIS"],
      sightings: { raccoon: { seen: true, photographed: true, befriended: false } },
      titles: ["Digital Nomad", "Shutterbug"], equippedTitle: "Shutterbug",
      defeatedDuelists: ["tide_warden"], flags: ["campaign_brief"],
    };
    const store = memoryStorage({ [STORAGE_KEY]: JSON.stringify(v1), [PHOTOS_STORAGE_KEY]: JSON.stringify([photo]) });
    const st = newState(store); st.load();
    assert.equal(st.data.migratedFrom, 1);
    assert.equal(st.setting("muted"), true);
    assert.equal(st.setting("autoRun"), true);
    assert.deepEqual(st.data.spotsSnapped, ["photo_paris"]);
    assert.ok(st.data.candidZones.length >= 1);
    assert.equal(st.data.photos.length, 1);
    assert.ok(st.sighting("raccoon")?.photographed);
    assert.ok(st.titles.includes("Shutterbug"));
    assert.equal(st.data.equippedTitle, "Shutterbug");
    assert.equal(st.story.chapter, "prologue");
    assert.deepEqual(st.story.completed, []);
    assert.equal(st.data.collected.length, 0, "the story restarts: stickers are re-earned");
    assert.deepEqual([st.data.pos.x, st.data.pos.y], [world.spawn.x, world.spawn.y], "the old 192×104 position is meaningless");
    assert.ok(st.titles.includes(DEFAULT_TITLE));
  });

  test("corrupt or unknown saves become a fresh game", () => {
    for (const raw of ["{nope", JSON.stringify([1, 2]), JSON.stringify({ version: 99, collected: ["nice"] }), JSON.stringify("str"), JSON.stringify(null)]) {
      const st = newState(memoryStorage({ [STORAGE_KEY]: raw }));
      st.load();
      assert.equal(st.data.collected.length, 0, raw);
      assert.equal(st.story.chapter, "prologue", raw);
      assert.equal(st.data.version, 2, raw);
    }
  });
});

// ─────────────────────────────────────────────────────────────
describe("travellers: line of sight", () => {
  const solidAt = (set) => (x, y) => set.has(`${x},${y}`);
  const t = { id: "t", x: 5, y: 5, dir: "right", sight: 4 };

  test("sees straight ahead within range, blocked by solids", () => {
    assert.equal(spotted(t, 8, 5, () => false), 3);
    assert.equal(spotted(t, 10, 5, () => false), 0, "out of range");
    assert.equal(spotted(t, 5, 8, () => false), 0, "not in the facing line");
    assert.equal(spotted(t, 8, 5, solidAt(new Set(["7,5"]))), 0, "a tree blocks the view");
  });

  test("approach path walks up to the tile next to the player", () => {
    assert.deepEqual(approachPath(t, 8, 5), [[6, 5], [7, 5]]);
    assert.deepEqual(approachPath(t, 6, 5), []);
    assert.equal(opposite("right"), "left");
  });

  test("findSpotter skips beaten travellers", () => {
    const a = { ...t, id: "a" }, b = { ...t, id: "b", y: 4, dir: "down" };
    assert.equal(findSpotter([a, b], 7, 5, () => false)?.traveller.id, "a");
    assert.equal(findSpotter([a, b], 7, 5, () => false, (id) => id === "a"), null);
    assert.equal(findSpotter([a, b], 5, 6, () => false, (id) => id === "a")?.traveller.id, "b");
  });

  test("the real route travellers can spot a player on their road", () => {
    const walk = legacyWalker();
    for (const tv of world.travellers) {
      const d = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[tv.dir];
      let hit = null;
      for (let k = 1; k <= tv.sight && !hit; k++) {
        const x = tv.x + d[0] * k, y = tv.y + d[1] * k;
        if (!walk.isSolid(x, y)) hit = [x, y];
      }
      assert.ok(hit, `${tv.id} sees nothing walkable`);
      assert.equal(findSpotter(world.travellers, hit[0], hit[1], walk.isSolid)?.traveller.id, tv.id);
    }
  });
});

// ─────────────────────────────────────────────────────────────
describe("debug warps", () => {
  test("built-in ids + one per chapter", () => {
    const ids = warpIds();
    for (const id of ["start", "house", "route5", "layover", "europe", "hoop"]) assert.ok(ids.includes(id), id);
    for (const c of CHAPTERS) assert.ok(ids.includes(`ch-${c.id}`), c.id);
    assert.throws(() => registerWarp("Bad Id", { build: () => ({}) }));
  });

  test("every warp builds a v2 save that loads onto a walkable tile of its map", () => {
    for (const id of warpIds()) {
      const save = buildWarpSave(id, { world, maps });
      assert.equal(save.version, 2, id);
      const st = newState(memoryStorage({ [STORAGE_KEY]: JSON.stringify(save) }));
      st.load();
      const m = maps[st.map];
      assert.ok(m, id);
      assert.ok(!m.isSolid(st.data.pos.x, st.data.pos.y), `${id} lands on a solid tile`);
      if (save.pos?.map) assert.equal(st.map, save.pos.map, `${id} map kept`);
      else assert.deepEqual([st.data.pos.x, st.data.pos.y], [save.pos.x, save.pos.y], `${id} position kept`);
    }
  });

  test("chapter warps carry what came before (prior)", () => {
    const p = prior("ch2");
    assert.ok(p.completed.includes("prologue") && p.completed.includes("ch1"));
    assert.ok(p.stamps.includes("tide_warden"));
    assert.ok(p.abilities.includes("surf"));
    const save = buildWarpSave("ch-ch2", { world, maps });
    assert.equal(save.story.chapter, "ch2");
    assert.equal(warpById("ch-ch2").label.length > 0, true);
  });

  test("the layover warp starts in sight of Team Layover", () => {
    const save = buildWarpSave("layover", { world, maps });
    const walk = legacyWalker();
    const t = world.travellerById("layover_grunts");
    // one step towards the traveller's sightline reaches it
    const path = findPath(walk, save.pos.x, save.pos.y, t.x, t.y, { adjacent: true, maxNodes: 5000 });
    assert.ok(path, "the traveller is reachable from the warp");
    assert.ok(path.length <= 12);
  });
});

// ─────────────────────────────────────────────────────────────
describe("story text lives in data/story", () => {
  test("Phase 1 systems text is keyed data", () => {
    for (const k of ["HOUSE_TEXT", "REST_TEXT", "LOSS_TEXT", "GATE_TEXT", "FLY_TEXT", "TRAVELLER_TEXT", "ITEM_TEXT", "STAMP_TEXT", "TOWN_TEXT", "LEGACY_TEXT", "WARP_TEXT"]) {
      assert.ok(WORLD_TEXT[k] && typeof WORLD_TEXT[k] === "object", k);
    }
    assert.match(WORLD_TEXT.LOSS_TEXT.woke("Ottawa"), /Full HP\. Nothing lost\./);
  });

  test("main.js wires doors, gates, rest stops, travellers, items and the fridge", () => {
    const main = readFileSync(join(ROOT, "js", "main.js"), "utf8");
    for (const h of ["async door(ref)", "blocked(x, y, why)", "arrived(x, y)", "async rest(ref)", "async prop(ref)", "async traveller(ref, opts)", "mapChanged(next)"]) {
      assert.ok(main.includes(h), `hook ${h}`);
    }
    assert.match(main, /walkerFor/);
    assert.match(main, /fridge\.show\('magnets'\)/);
    assert.match(main, /minigame\.run\(hoopGame/);
    assert.match(main, /minigame\.tick\(now\)/);
    assert.match(main, /state\.setRespawn\(/);
    assert.match(main, /earnStamp\(d\.id\)/);
    const html = readFileSync(join(ROOT, "index.html"), "utf8");
    assert.match(html, /id="fridge"/);
    assert.match(html, /id="minigame"/);
    assert.match(html, /css\/overlays\.css/);
  });
});
