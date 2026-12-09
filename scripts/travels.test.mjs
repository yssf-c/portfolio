// Unit tests for the /travels overworld (public/travels).
// Run: node --test scripts/travels.test.mjs
import assert from "node:assert/strict";
import { test, describe } from "node:test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import config from "../public/travels/data/config.js";
import { buildWorld, floodFrom, canReachOrFace, STICKER_SPOTS, WORLD_W, WORLD_H } from "../public/travels/js/game/world.js";
import { G, groundSolid } from "../public/travels/js/game/tiles.js";
import { findPath } from "../public/travels/js/game/pathfinding.js";
import { buildStickers, stickerId } from "../public/travels/js/game/stickers.js";
import { createGameState, levelForXp, xpToNext, XP_REWARD, STORAGE_KEY } from "../public/travels/js/game/state.js";
import { isInteractive } from "../public/travels/js/game/engine.js";
import { plural, nearestFly } from "../public/travels/js/ui/menu.js";

const ROOT = join(import.meta.dirname, "..", "public", "travels");
const world = buildWorld();
const stickers = buildStickers(config.magnets);
const seen = floodFrom(world, world.spawn.x, world.spawn.y);

function memoryStorage() {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
    dump: () => m,
  };
}
const throwingStorage = {
  getItem() { throw new Error("SecurityError"); },
  setItem() { throw new Error("QuotaExceededError"); },
  removeItem() { throw new Error("SecurityError"); },
};
const newState = (storage = memoryStorage()) =>
  createGameState({ storage, stickers, spawn: world.spawn, isWalkable: (x, y) => !world.isSolid(x, y) });

// Path validity helper: consecutive, 4-connected, never through solid tiles
function assertValidPath(start, path) {
  let prev = start;
  for (const step of path) {
    assert.equal(Math.abs(step.x - prev.x) + Math.abs(step.y - prev.y), 1, `non-adjacent step ${JSON.stringify(prev)}→${JSON.stringify(step)}`);
    assert.ok(!world.isSolid(step.x, step.y), `path crosses solid tile ${step.x},${step.y}`);
    prev = step;
  }
}

describe("sticker data", () => {
  test("there are 22 stickers: 15 visited + 7 upcoming 2026", () => {
    assert.equal(config.magnets.length, 22);
    assert.equal(stickers.filter((s) => s.status === "visited").length, 15);
    assert.equal(stickers.filter((s) => s.status === "planned").length, 7);
  });

  test("every sticker maps to an existing .webp asset", () => {
    for (const m of config.magnets) {
      assert.match(m.image, /^[a-z_]+\.webp$/);
      assert.ok(existsSync(join(ROOT, "assets", m.image)), `missing asset ${m.image}`);
    }
  });

  test("every asset in assets/ is used by exactly one sticker", () => {
    const ids = new Set(config.magnets.map((m) => stickerId(m.image)));
    assert.equal(ids.size, 22);
    assert.deepEqual(new Set(STICKER_SPOTS.map((s) => s.id)), ids);
  });

  test("every sticker has a memory, quest and region", () => {
    const questNames = new Set(config.quests.map((q) => q.name));
    for (const s of stickers) {
      assert.ok(s.memory.length > 20, `${s.id} needs a memory`);
      assert.ok(questNames.has(s.quest), `${s.id} quest "${s.quest}" not in config.quests`);
      assert.ok(["CANADA", "EUROPE", "AFRICA"].includes(s.region));
    }
  });
});

describe("world map", () => {
  test("has the expected dimensions", () => {
    assert.equal(world.w, WORLD_W);
    assert.equal(world.h, WORLD_H);
    assert.equal(world.ground.length, WORLD_W * WORLD_H);
    assert.ok(WORLD_W >= 84 && WORLD_H >= 52);
  });

  test("spawn tile is walkable and inside Ottawa", () => {
    assert.ok(!world.isSolid(world.spawn.x, world.spawn.y));
    assert.equal(world.cityZoneAt(world.spawn.x, world.spawn.y)?.name, "OTTAWA");
  });

  test("each sticker sits on walkable ground in its own town", () => {
    for (const s of world.stickers) {
      assert.ok(!world.isSolid(s.x, s.y), `${s.id} is on a solid tile`);
      assert.ok(!groundSolid(world.groundAt(s.x, s.y)));
      assert.equal(world.entityAt(s.x, s.y)?.type, "sticker");
      assert.ok(world.cityZoneAt(s.x, s.y), `${s.id} is outside any town zone`);
    }
  });

  test("BFS: all 22 stickers are reachable on foot from the Ottawa spawn", () => {
    for (const s of world.stickers) assert.ok(seen[s.y * world.w + s.x], `${s.id} unreachable`);
  });

  test("BFS: every NPC, sign and ferry can be faced from a reachable tile", () => {
    for (const n of world.npcs) assert.ok(canReachOrFace(world, seen, n.x, n.y), `NPC ${n.id} unreachable`);
    for (const s of world.signs) assert.ok(canReachOrFace(world, seen, s.x, s.y), `sign ${s.title} unreachable`);
    for (const f of world.ferries) assert.ok(canReachOrFace(world, seen, f.x, f.y), "ferry unreachable");
    assert.ok(world.npcs.length >= 8 && world.npcs.length <= 10, `expected 8–10 NPCs, got ${world.npcs.length}`);
    assert.ok(world.npcs.some((n) => n.name === "AYA"), "Aya lives in Moncton");
  });

  test("the Ferry Captain dispatches a real ferry by index (no hardcoded boat)", () => {
    const captain = world.npcs.find((n) => n.id === "ferry");
    assert.ok(captain && !("ferry" in captain), "use ferryIndex, not ferry: true");
    assert.ok(Number.isInteger(captain.ferryIndex));
    const boat = world.ferries[captain.ferryIndex];
    assert.ok(boat, "ferryIndex points at a ferry");
    assert.equal(boat.dest, "EUROPE");
    for (const n of world.npcs) if ("ferryIndex" in n) assert.ok(world.ferries[n.ferryIndex], `${n.id} ferryIndex out of range`);
  });

  test("isInteractive: NPCs, signs, ferries and buildings with info — never stickers or bare walls", () => {
    const npc = world.npcs[0], sign = world.signs[0], ferry = world.ferries[0];
    assert.ok(isInteractive(world.entityAt(npc.x, npc.y)));
    assert.ok(isInteractive(world.entityAt(sign.x, sign.y)));
    assert.ok(isInteractive(world.entityAt(ferry.x, ferry.y)));
    const withInfo = world.buildings.find((b) => b.info);
    const bare = world.buildings.find((b) => !b.info);
    assert.ok(isInteractive(world.entityAt(withInfo.x, withInfo.y)));
    if (bare) assert.equal(isInteractive(world.entityAt(bare.x, bare.y)), false);
    const st = world.stickers[0];
    assert.equal(isInteractive(world.entityAt(st.x, st.y)), false);
    assert.equal(isInteractive(null), false);
  });

  test("BFS: every Fly destination and ferry landing is walkable and reachable", () => {
    for (const f of world.flyPoints) {
      assert.ok(!world.isSolid(f.x, f.y), `fly point ${f.id} is solid`);
      assert.ok(seen[f.y * world.w + f.x], `fly point ${f.id} unreachable`);
    }
    for (const f of world.ferries) assert.ok(seen[f.to.y * world.w + f.to.x], "ferry landing unreachable");
    for (const s of stickers) assert.ok(world.flyPoints.some((f) => f.id === s.id), `no fly point for ${s.id}`);
  });

  test("the Atlantic can be crossed on foot (pier + isle)", () => {
    const halifax = world.flyPoints.find((f) => f.id === "halifax");
    const port = world.flyPoints.find((f) => f.id === "port");
    const path = findPath(world, halifax.x, halifax.y, port.x, port.y);
    assert.ok(path, "no walking route across the Atlantic");
    assert.ok(path.some((p) => world.groundAt(p.x, p.y) === G.PIER), "route should use the pier");
  });

  test("world generation is deterministic", () => {
    const again = buildWorld();
    assert.deepEqual(again.ground, world.ground);
    assert.deepEqual(again.objects, world.objects);
  });
});

describe("A* pathfinding", () => {
  test("finds a valid path between regions (Ottawa → Larache)", () => {
    const larache = world.stickers.find((s) => s.id === "larache");
    const path = findPath(world, world.spawn.x, world.spawn.y, larache.x, larache.y);
    assert.ok(path && path.length > 50);
    assertValidPath(world.spawn, path);
    assert.deepEqual(path.at(-1), { x: larache.x, y: larache.y });
  });

  test("routes around water, trees and buildings (Pacific ferry bridge)", () => {
    const tofino = world.stickers.find((s) => s.id === "tofino");
    const vancouver = world.stickers.find((s) => s.id === "vancouver");
    const path = findPath(world, tofino.x, tofino.y, vancouver.x, vancouver.y);
    assert.ok(path);
    assertValidPath(tofino, path);
    assert.ok(path.some((p) => world.groundAt(p.x, p.y) === G.BRIDGE_H), "should cross the strait by bridge");
  });

  test("returns null for a solid target and for unreachable islands", () => {
    // Open ocean in the far south-west corner
    assert.ok(world.isSolid(1, 78));
    assert.equal(findPath(world, world.spawn.x, world.spawn.y, 1, 78), null);
    // Out of bounds
    assert.equal(findPath(world, world.spawn.x, world.spawn.y, -5, 3), null);
  });

  test("adjacent mode stops next to an NPC so Youssef can talk", () => {
    const aya = world.npcs.find((n) => n.id === "aya");
    const path = findPath(world, world.spawn.x, world.spawn.y, aya.x, aya.y, { adjacent: true });
    assert.ok(path && path.length);
    const end = path.at(-1);
    assert.equal(Math.abs(end.x - aya.x) + Math.abs(end.y - aya.y), 1);
    assertValidPath(world.spawn, path);
  });

  test("returns [] when already at the goal", () => {
    assert.deepEqual(findPath(world, world.spawn.x, world.spawn.y, world.spawn.x, world.spawn.y), []);
  });

  test("works on a tiny hand-made grid", () => {
    const rows = ["S.#..", ".##.#", "...#G"];
    const grid = { w: 5, h: 3, isSolid: (x, y) => rows[y][x] === "#" };
    assert.equal(findPath(grid, 0, 0, 4, 2), null, "G is walled off");
    const open = ["S.#..", ".##..", "....G"];
    const grid2 = { w: 5, h: 3, isSolid: (x, y) => open[y][x] === "#" };
    const p = findPath(grid2, 0, 0, 4, 2);
    assert.equal(p.length, 6);
  });
});

describe("game state", () => {
  test("level curve is monotonic and levelForXp is consistent", () => {
    assert.deepEqual(levelForXp(0), { level: 1, into: 0, need: xpToNext(1) });
    assert.equal(levelForXp(xpToNext(1)).level, 2);
    assert.equal(levelForXp(xpToNext(1) - 1).level, 1);
    let prev = 0;
    for (let l = 1; l < 20; l++) { assert.ok(xpToNext(l) > prev); prev = xpToNext(l); }
  });

  test("collecting a sticker grants XP once (no duplicate XP)", () => {
    const st = newState();
    const first = st.collect("montreal");
    assert.equal(first.isNew, true);
    assert.equal(first.xp, XP_REWARD.visited);
    const xp = st.xp;
    const again = st.collect("montreal");
    assert.equal(again.isNew, false);
    assert.equal(again.xp, 0);
    assert.equal(st.xp, xp);
    assert.equal(st.collectedCount, 1);
    assert.equal(st.collect("not-a-city").isNew, false);
  });

  test("planned (cyan) stickers give the 2026 reward", () => {
    const st = newState();
    assert.equal(st.collect("paris").xp, XP_REWARD.planned);
  });

  test("level-up is reported when XP crosses a threshold", () => {
    const st = newState();
    const r1 = st.collect("montreal"); // 60 xp, still LV1 (needs 80)
    assert.equal(r1.leveledUp, false);
    const r2 = st.collect("halifax"); // 120 xp → LV2
    assert.equal(r2.leveledUp, true);
    assert.equal(r2.level, 2);
  });

  test("region completion bonus fires exactly once, then Stickerdex Master", () => {
    const st = newState();
    const morocco = stickers.filter((s) => s.region === "AFRICA");
    assert.equal(st.collect(morocco[0].id).regionCompleted, null);
    const done = st.collect(morocco[1].id);
    assert.equal(done.regionCompleted, "AFRICA");
    assert.equal(done.xp, XP_REWARD.planned + XP_REWARD.region);
    assert.deepEqual(st.regionProgress("AFRICA"), { have: 2, total: 2 });
    for (const s of stickers) st.collect(s.id);
    assert.equal(st.collectedCount, 22);
    assert.ok(st.feats().find((f) => f.name === "Stickerdex Master").unlocked);
    assert.ok(st.feats().find((f) => f.name === "Canada Complete").unlocked);
    assert.deepEqual(st.statusProgress("visited"), { have: 15, total: 15 });
  });

  test("allComplete is reported on the 22nd sticker", () => {
    const st = newState();
    let res;
    for (const s of stickers) res = st.collect(s.id);
    assert.equal(res.allComplete, true);
    assert.ok(res.xp >= XP_REWARD.all);
  });

  test("saves and reloads progress through storage", () => {
    const storage = memoryStorage();
    const a = newState(storage);
    a.collect("nice");
    a.setPos(57, 34, "left");
    a.discover("NICE");
    a.save();
    const b = newState(storage);
    assert.equal(b.load(), true);
    assert.ok(b.has("nice"));
    assert.deepEqual(b.data.pos, { x: 57, y: 34, dir: "left" });
    assert.equal(b.xp, a.xp);
    assert.ok(JSON.parse(storage.dump().get(STORAGE_KEY)).collected.includes("nice"));
  });

  test("corrupt or tampered saves are sanitized", () => {
    const storage = memoryStorage();
    storage.setItem(STORAGE_KEY, JSON.stringify({ collected: ["nice", "nice", "atlantis"], xp: -50, pos: { x: 0, y: 0 } }));
    const st = newState(storage);
    st.load();
    assert.deepEqual(st.data.collected, ["nice"]);
    assert.equal(st.xp, 0);
    assert.deepEqual({ x: st.data.pos.x, y: st.data.pos.y }, world.spawn, "solid saved position falls back to spawn");
    storage.setItem(STORAGE_KEY, "{not json");
    const st2 = newState(storage);
    assert.equal(st2.load(), false);
    assert.equal(st2.collectedCount, 0);
  });

  test("a throwing localStorage never breaks the game", () => {
    const st = newState(throwingStorage);
    assert.doesNotThrow(() => st.load());
    const r = st.collect("tofino");
    assert.equal(r.isNew, true);
    assert.equal(st.save(), false);
    assert.doesNotThrow(() => st.reset());
    assert.equal(st.collectedCount, 0);
    const none = newState(null);
    assert.doesNotThrow(() => { none.load(); none.collect("rabat"); none.save(); });
  });

  test("collectedSet is cached and stays in sync on load, collect and reset", () => {
    const storage = memoryStorage();
    const st = newState(storage);
    const empty = st.collectedSet;
    assert.ok(empty instanceof Set);
    assert.equal(empty.size, 0);
    assert.equal(st.collectedSet, empty, "same instance between reads (no per-frame allocation)");
    st.collect("nice");
    st.collect("rabat");
    assert.deepEqual([...st.collectedSet].sort(), ["nice", "rabat"]);
    assert.equal(st.collectedSet, st.collectedSet);
    st.collect("nice"); // duplicate is a no-op
    assert.equal(st.collectedSet.size, 2);
    assert.ok(st.has("rabat") && !st.has("paris"));

    const b = newState(storage);
    assert.equal(b.collectedSet.size, 0, "fresh state starts empty before load");
    b.load();
    assert.deepEqual([...b.collectedSet].sort(), ["nice", "rabat"]);
    assert.ok(b.has("nice"));

    b.reset();
    assert.equal(b.collectedSet.size, 0);
    assert.equal(b.has("nice"), false);
    b.collect("paris"); // (autosaves)
    assert.ok(b.collectedSet.has("paris"));
    storage.setItem(STORAGE_KEY, "{broken");
    b.load();
    assert.equal(b.collectedSet.size, 0, "a failed load clears the cached set too");
  });

  test("reset clears progress but keeps settings", () => {
    const st = newState();
    st.setting("muted", true);
    st.collect("lucerne");
    st.reset();
    assert.equal(st.collectedCount, 0);
    assert.equal(st.xp, 0);
    assert.equal(st.setting("muted"), true);
  });
});

describe("menu helpers", () => {
  test("plural() picks singular / plural and formats big numbers", () => {
    assert.equal(plural(0, "step"), "0 steps");
    assert.equal(plural(1, "step"), "1 step");
    assert.equal(plural(2, "place"), "2 places");
    assert.equal(plural(1, "encounter"), "1 encounter");
    assert.equal(plural(1234, "step"), `${(1234).toLocaleString()} steps`);
    assert.equal(plural(3, "city", "cities"), "3 cities");
  });

  test("nearestFly() opens the map on the fly point closest to Youssef", () => {
    assert.equal(nearestFly(world.flyPoints, world.spawn.x, world.spawn.y).id, "ottawa");
    for (const f of world.flyPoints) assert.equal(nearestFly(world.flyPoints, f.x, f.y).id, f.id);
    const larache = world.flyPoints.find((f) => f.id === "larache");
    assert.equal(nearestFly(world.flyPoints, larache.x + 1, larache.y).id, "larache");
  });
});

describe("page shell", () => {
  const html = readFileSync(join(ROOT, "index.html"), "utf8");
  test("has SEO metadata, canonical and favicons", () => {
    assert.match(html, /<meta name="description"/);
    assert.match(html, /<link rel="canonical" href="https:\/\/youssefchouay\.com\/travels">/);
    assert.match(html, /property="og:title"/);
    assert.match(html, /name="twitter:card"/);
    for (const icon of ["/favicon.ico", "/favicon-light.svg", "/favicon-dark.svg", "/apple-touch-icon.png"]) assert.ok(html.includes(icon), icon);
  });
  test("loads fonts with <link>, never CSS @import", () => {
    assert.match(html, /fonts\.googleapis\.com\/css2\?family=Press\+Start\+2P/);
    for (const css of ["tokens.css", "game.css", "menu.css"]) {
      assert.doesNotMatch(readFileSync(join(ROOT, "css", css), "utf8"), /@import/);
    }
  });
  test("shares the portfolio's large Open Graph image", () => {
    assert.match(html, /<meta property="og:image" content="https:\/\/youssefchouay\.com\/opengraph-image">/);
    assert.match(html, /<meta name="twitter:image" content="https:\/\/youssefchouay\.com\/opengraph-image">/);
    assert.match(html, /<meta name="twitter:card" content="summary_large_image">/);
    assert.doesNotMatch(html, /og:image:alt" content="Pixel-art Amsterdam/);
  });
  test("sound & theme buttons use crisp pixel SVG icons, not emoji", () => {
    for (const id of ["btn-sound", "btn-theme"]) {
      const m = html.match(new RegExp(`<button id="${id}"[\\s\\S]*?</button>`));
      assert.ok(m, id);
      assert.doesNotMatch(m[0], /🔊|🔇|🌙|☀/u, `${id} still uses emoji`);
      assert.equal((m[0].match(/<svg /g) || []).length, 2, `${id} has both state icons`);
      assert.match(m[0], /shape-rendering="crispEdges"/);
      assert.match(m[0], /fill="currentColor"/);
      assert.match(m[0], /aria-hidden="true"/);
      assert.match(m[0], /aria-label="/);
    }
  });
  test("one render loop: no per-frame Set allocations or a second rAF loop", () => {
    const main = readFileSync(join(ROOT, "js", "main.js"), "utf8");
    const engine = readFileSync(join(ROOT, "js", "game", "engine.js"), "utf8");
    for (const src of [main, engine]) assert.doesNotMatch(src, /new Set\(state\.data\.collected\)/);
    assert.doesNotMatch(main, /requestAnimationFrame\(minimapLoop\)/);
    assert.match(main, /createEngine\(\{[^}]*onFrame/);
    assert.match(engine, /onFrame\?\.\(/);
  });
  test("the debug handle is only exposed with ?debug", () => {
    const main = readFileSync(join(ROOT, "js", "main.js"), "utf8");
    const i = main.indexOf("'__travels'");
    assert.ok(i > 0);
    assert.match(main.slice(Math.max(0, i - 260), i), /new URLSearchParams\(window\.location\.search\)\.has\('debug'\)/);
  });
  test("the legacy draft page is gone", () => {
    assert.ok(!existsSync(join(ROOT, "draft3-adventure-journal.html")));
  });
  test("weather data is never written with innerHTML", () => {
    const src = readFileSync(join(ROOT, "js", "ui", "weather.js"), "utf8") + readFileSync(join(ROOT, "js", "ui", "menu.js"), "utf8");
    assert.doesNotMatch(src, /innerHTML/);
    assert.match(src, /AbortSignal\.timeout\(5000\)/);
  });
});
