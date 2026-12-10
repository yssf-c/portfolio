// Unit tests for the /travels overworld (public/travels).
// Run: node --test scripts/travels.test.mjs
import assert from "node:assert/strict";
import { test, describe } from "node:test";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

import config from "../public/travels/data/config.js";
import { buildWorld, floodFrom, canReachOrFace, STICKER_SPOTS, WORLD_W, WORLD_H, CLINIC_SPAWN } from "../public/travels/js/game/world.js";
import { G, groundSolid } from "../public/travels/js/game/tiles.js";
import { findPath } from "../public/travels/js/game/pathfinding.js";
import { buildStickers, stickerId, stickerMemory, plannedTag } from "../public/travels/js/game/stickers.js";
import {
  createGameState, levelForXp, xpToNext, XP_REWARD, STORAGE_KEY, PHOTOS_STORAGE_KEY,
  DEFAULT_TITLE, MAX_STAT, MAX_ITEM, MAX_CANDID_PHOTOS, MIN_HP, INJURY_STAGES, BOOT_MAX_STAMINA,
} from "../public/travels/js/game/state.js";
import { isInteractive, createEngine } from "../public/travels/js/game/engine.js";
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
    assert.equal(world.npcs.length, 19, `expected 19 NPCs, got ${world.npcs.length}`);
    assert.equal(new Set(world.npcs.map((n) => n.id)).size, 19, "NPC ids are unique");
    assert.equal(new Set(world.npcs.map((n) => `${n.x},${n.y}`)).size, 19, "no two NPCs share a tile");
    for (const name of ["AYA", "LAB MATE", "PROF. ATLAS", "MÁLAGA CHEF", "STORYTELLER", "DR. SAMI"]) {
      assert.ok(world.npcs.some((n) => n.name === name), `${name} is missing`);
    }
    assert.equal(world.cityZoneAt(world.npcs.find((n) => n.name === "AYA").x, world.npcs.find((n) => n.name === "AYA").y)?.name, "MONCTON", "Aya lives in Moncton");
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
  test("sound, music, camera & theme buttons use crisp pixel SVG icons, not emoji", () => {
    const icons = { "btn-sound": 2, "btn-music": 2, "btn-theme": 2, "btn-camera": 1 };
    for (const [id, n] of Object.entries(icons)) {
      const m = html.match(new RegExp(`<button id="${id}"[\\s\\S]*?</button>`));
      assert.ok(m, id);
      assert.doesNotMatch(m[0], /🔊|🔇|🌙|☀|📷|🎵|♪/u, `${id} still uses emoji`);
      const svgs = m[0].match(/<svg [^>]*>/g) || [];
      assert.equal(svgs.length, n, `${id} has ${n} state icon(s)`);
      for (const svg of svgs) {
        assert.match(svg, /shape-rendering="crispEdges"/, `${id} svg is crisp`);
        assert.match(svg, /fill="currentColor"/, `${id} svg follows the theme colour`);
        assert.match(svg, /aria-hidden="true"/);
      }
      assert.match(m[0], /aria-hidden="true"/);
      assert.match(m[0], /aria-label="/);
    }
  });
  const JS_DIR = join(ROOT, "js");
  const jsFiles = readdirSync(JS_DIR, { recursive: true }).filter((f) => f.endsWith(".js"));
  const read = (...p) => readFileSync(join(ROOT, ...p), "utf8");
  test("no innerHTML / outerHTML / insertAdjacentHTML / document.write in any JS file", () => {
    assert.ok(jsFiles.length >= 20, `found ${jsFiles.length} JS files`);
    for (const f of [...jsFiles.map((x) => join("js", x)), join("data", "config.js")]) {
      const code = read(f).replace(/\/\/.*$/gm, "");
      assert.doesNotMatch(code, /\.(innerHTML|outerHTML)\b|insertAdjacentHTML|document\.write/, f);
    }
  });
  test("zero CSS @import in any stylesheet", () => {
    for (const css of readdirSync(join(ROOT, "css"))) assert.doesNotMatch(read("css", css), /@import/, css);
  });
  test("a single rAF loop: only the engine re-schedules itself", () => {
    const loops = [];
    for (const f of jsFiles) {
      for (const m of read("js", f).matchAll(/requestAnimationFrame\(([a-zA-Z_$][\w$]*)\)/g)) loops.push(`${f}:${m[1]}`);
    }
    assert.deepEqual([...new Set(loops)], ["game/engine.js:frame"], "every other rAF must be a one-shot arrow callback");
  });
  test("no per-frame new Set(...) in main.js onFrame, the engine or the renderer", () => {
    const main = read("js", "main.js");
    const onFrame = main.slice(main.indexOf("function onFrame"), main.indexOf("let booted"));
    assert.ok(onFrame.length > 50);
    assert.doesNotMatch(onFrame, /new (Set|Map)\(/);
    assert.match(onFrame, /minimap\.draw\(engine\.player, state\.collectedSet/);
    assert.doesNotMatch(read("js", "game", "engine.js"), /new Set\(/);
    for (const line of read("js", "game", "renderer.js").split("\n")) {
      if (line.includes("new Set(")) assert.match(line, /^const [A-Z_]+ = new Set\(/, `renderer allocates a Set outside module scope: ${line.trim()}`);
    }
    const engine = read("js", "game", "engine.js");
    assert.match(engine, /snappedPhotos: state\.snappedPhotosSet/);
    assert.match(engine, /collected: state\.collectedSet/);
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

// ═══════════════════════════════════════════════
// Overworld RPG layer: photo spots, side quests,
// wildlife, HP/STA, the bag, the A7III album and
// legacy-save hydration.
// ═══════════════════════════════════════════════

const sideQuests = config.sideQuests;
const wildlife = config.wildlife;
const consumables = config.inventory.filter((i) => i.type === "Consumable");
const rpgState = (storage = memoryStorage(), extra = {}) =>
  createGameState({
    storage, stickers, spawn: world.spawn, isWalkable: (x, y) => !world.isSolid(x, y),
    sideQuests, inventory: config.inventory, wildlife, ...extra,
  });
const MAIN_SRC = readFileSync(join(ROOT, "js", "main.js"), "utf8");
// Steps completed by milestone checks in main.js (checkAutoQuests), not by an entity
const AUTO_STEPS = ["first_sticker", "see_hopewell", "cross_atlantic", "three_continents", "discover_18", "sightings_5"];

describe("A7III photo spots", () => {
  const roll = sideQuests.find((q) => q.id === "a7iii_roll");

  test("6 spots: walkable, BFS-reachable, inside a town zone, never on an entity", () => {
    assert.equal(world.photoSpots.length, 6);
    assert.equal(new Set(world.photoSpots.map((p) => p.id)).size, 6);
    for (const p of world.photoSpots) {
      assert.ok(!world.isSolid(p.x, p.y), `${p.id} is solid`);
      assert.ok(seen[p.y * world.w + p.x], `${p.id} unreachable from spawn`);
      const town = world.cityZoneAt(p.x, p.y);
      assert.ok(town, `${p.id} is outside every town zone`);
      assert.equal(town.name.normalize("NFD").replace(/[̀-ͯ]/g, ""), p.city, `${p.id} sits in ${town.name}, not ${p.city}`);
      assert.equal(world.entityAt(p.x, p.y), null, `${p.id} overlaps an entity`);
      assert.equal(world.photoSpotAt(p.x, p.y), p);
      assert.ok(["up", "down", "left", "right"].includes(p.dir));
      assert.ok(p.subject && p.city, `${p.id} needs a subject + city for the postcard`);
    }
  });

  test("spots match the 6 steps of a7iii_roll one-to-one", () => {
    assert.deepEqual(world.photoSpots.map((p) => p.id), roll.steps.map((s) => s.id));
    for (const p of world.photoSpots) assert.equal(p.questId, "a7iii_roll");
  });

  test("snapping every spot through savePhoto + completeStep finishes the roll exactly once", () => {
    const st = rpgState();
    st.load();
    for (const p of world.photoSpots) {
      const r = st.savePhoto({ spotId: p.id, title: p.subject, city: p.city, zone: p.city });
      assert.ok(r.isNewSpot);
      assert.equal(r.xp, XP_REWARD.photoSpot);
      st.completeStep("a7iii_roll", p.id);
    }
    assert.ok(st.isQuestDone("a7iii_roll"));
    assert.ok(st.titles.includes(roll.titleReward));
    assert.ok(st.feats().find((f) => f.name === "A7III Shutterbug").unlocked);
    const again = st.savePhoto({ spotId: "photo_ottawa", title: "Parliament Hill" });
    assert.equal(again.isNewSpot, false);
    assert.equal(again.xp, 0, "re-shooting a spot is free");
    assert.equal(st.photos.filter((p) => p.spotId === "photo_ottawa").length, 1, "one postcard per iconic spot");
  });

  test("main.js records the quest step before showing the postcard and backfills snapped spots", () => {
    const snap = MAIN_SRC.slice(MAIN_SRC.indexOf("async function snapPhoto"));
    assert.ok(snap.indexOf("state.completeStep(questId, spot.id)") < snap.indexOf("camera.showPostcard"), "step must persist before awaiting the card");
    assert.match(MAIN_SRC, /snappedPhotosSet\.has\(spot\.id\)\) advanceQuest\(/);
  });
});

describe("engine: photo-spot interaction", () => {
  function fakeEngine(snapped) {
    globalThis.document ??= { addEventListener() {}, visibilityState: "hidden" };
    const calls = [];
    const state = {
      data: { pos: { x: 99, y: 18, dir: "up" } },
      snappedPhotosSet: new Set(snapped), collectedSet: new Set(),
      has: () => false, setting: () => false, setPos() {}, step() {},
    };
    const noop = () => {};
    const engine = createEngine({
      world, state,
      renderer: { follow: noop, render: noop, view: () => ({ x: 0, y: 0, w: 1, h: 1 }), night: 0 },
      particles: new Proxy({}, { get: () => noop }),
      input: { clear: noop, current: () => null, running: false },
      audio: { play: noop },
      hooks: { photoSpot: (s) => calls.push(["photo", s.id]), building: (b) => calls.push(["building", b.name]) },
    });
    return { engine, calls };
  }

  test("A on an unsnapped spot facing a landmark takes the photo (matches the camera prompt)", async () => {
    const { engine, calls } = fakeEngine([]);
    engine.interact();
    await new Promise((r) => setTimeout(r, 0));
    assert.deepEqual(calls, [["photo", "photo_paris"]]);
  });

  test("once snapped, A reads the landmark it faces instead", async () => {
    const { engine, calls } = fakeEngine(["photo_paris"]);
    engine.interact();
    await new Promise((r) => setTimeout(r, 0));
    assert.deepEqual(calls, [["building", "Eiffel Tower"]]);
  });
});

describe("side quests", () => {
  test("7 quests (6 side + the hidden comeback) with unique ids, unique valid steps, positive XP and a title reward", () => {
    assert.equal(sideQuests.length, 7);
    assert.equal(new Set(sideQuests.map((q) => q.id)).size, 7);
    assert.deepEqual(sideQuests.filter((q) => q.hiddenUntilInjured).map((q) => q.id), ["the_comeback"], "only The Comeback hides until the duel");
    const allSteps = sideQuests.flatMap((q) => q.steps.map((s) => s.id));
    assert.equal(new Set(allSteps).size, allSteps.length, "step ids are globally unique");
    for (const q of sideQuests) {
      assert.ok(q.name && q.giver && q.summary && q.region, `${q.id} metadata`);
      assert.ok(Number.isInteger(q.xp) && q.xp > 0, `${q.id} xp`);
      assert.ok(typeof q.titleReward === "string" && q.titleReward.length > 2, `${q.id} title`);
      assert.ok(q.steps.length >= 3, `${q.id} steps`);
      for (const st of q.steps) { assert.match(st.id, /^[a-z0-9_]+$/); assert.ok(st.label.length > 8); }
    }
    assert.equal(new Set(sideQuests.map((q) => q.titleReward)).size, 7, "every quest grants a distinct title");
  });

  test("every step is reachable in normal play: an entity flag, a comeback building, a photo spot or a milestone check", () => {
    const BUILDING_FLAGS = new Map(world.buildings.filter((b) => b.flag).map((b) => [b.flag, b]));
    // The Comeback: buildings tag the step they advance with `comeback`
    // (Youssef's House also keeps its ottawa_launch flag), and main.js
    // advances each one by hand once Youssef is in the walking boot
    const COMEBACK = new Map(world.buildings.filter((b) => b.comeback).map((b) => [b.comeback, b]));
    assert.deepEqual([...COMEBACK.values()].map((b) => b.action).sort(), ["clinic", "house", "terminal"]);
    const NPC_FLAGS = new Map(world.npcs.filter((n) => n.flag).map((n) => [n.flag, n]));
    const SPOTS = new Set(world.photoSpots.map((p) => p.id));
    for (const q of sideQuests) for (const st of q.steps) {
      const b = BUILDING_FLAGS.get(st.id), n = NPC_FLAGS.get(st.id);
      if (b) {
        assert.ok(canReachOrFace(world, seen, b.x + Math.floor(b.w / 2), b.y + b.h - 1), `${b.name} can't be faced`);
      }
      if (n) {
        assert.equal(n.questId, q.id, `${n.id} advances the wrong quest`);
        assert.ok(canReachOrFace(world, seen, n.x, n.y), `${n.id} can't be faced`);
      }
      const auto = AUTO_STEPS.includes(st.id);
      if (auto) assert.match(MAIN_SRC, new RegExp(`advanceQuest\\('${q.id}', '${st.id}'`), `${st.id} milestone missing in main.js`);
      const cb = q.id === "the_comeback" ? COMEBACK.get(st.id) : null;
      if (cb) {
        assert.ok(canReachOrFace(world, seen, cb.x + Math.floor(cb.w / 2), cb.y + cb.h - 1), `${cb.name} can't be faced`);
        assert.match(MAIN_SRC, new RegExp(`advanceQuest\\('the_comeback', '${st.id}'\\)`), `${st.id} never advanced in main.js`);
      }
      if (b && q.id === "the_comeback") assert.equal(b.comeback, st.id, `${b.name} flag and comeback disagree`);
      else if (b) assert.equal(b.questId, q.id, `${b.name} advances the wrong quest`);
      assert.ok(b || n || cb || SPOTS.has(st.id) || auto, `${q.id}/${st.id} can never be completed`);
    }
    // The plunge is a YES/NO choice (surf shack + surfer), not a plain flag
    assert.match(MAIN_SRC, /advanceQuest\('pacific_crew', 'tofino_plunge'\)/);
    // Every building action has a handler in main.js
    for (const b of world.buildings.filter((x) => x.action)) assert.match(MAIN_SRC, new RegExp(`async ${b.action}\\(b, name\\)`), `no BUILDING_ACTIONS.${b.action}`);
  });

  test("milestone targets exist in the world: Hopewell Rocks, 18+ zones, 3 continents", () => {
    const hopewell = world.zones.find((z) => z.name === "HOPEWELL ROCKS");
    assert.ok(hopewell, "HOPEWELL ROCKS zone");
    let reachable = 0;
    for (const z of world.zones) {
      let ok = false;
      for (let y = z.y0; y <= z.y1 && !ok; y++) for (let x = z.x0; x <= z.x1 && !ok; x++) ok = !!seen[y * world.w + x];
      if (ok) reachable++;
    }
    assert.ok(reachable >= 18, `only ${reachable} zones reachable for discover_18`);
    for (const t of ["OTTAWA", "PARIS", "RABAT"]) assert.ok(world.zones.some((z) => z.name === t));
  });

  test("completing every step awards XP once, unlocks the title and auto-advances the tracker", () => {
    const st = rpgState();
    st.load();
    assert.equal(st.activeQuestId, sideQuests[0].id, "a fresh save tracks the first quest");
    const visible = sideQuests.filter((q) => !q.hiddenUntilInjured);
    const comeback = sideQuests.find((q) => q.id === "the_comeback");
    for (const [i, q] of visible.entries()) {
      const xp0 = st.xp;
      let last;
      for (const s of q.steps) {
        last = st.completeStep(q.id, s.id);
        assert.ok(last.stepNew);
        assert.equal(st.isStepDone(q.id, s.id), true);
      }
      assert.ok(last.questCompleted);
      assert.equal(last.xp, q.xp);
      assert.equal(last.titleUnlocked, q.titleReward);
      assert.equal(st.xp - xp0, q.xp, "quest XP paid exactly once");
      const dup = st.completeStep(q.id, q.steps[0].id);
      assert.equal(dup.stepNew, false);
      assert.equal(dup.xp, 0);
      assert.equal(st.xp - xp0, q.xp, "re-completing a step pays nothing");
      assert.ok(st.isQuestDone(q.id));
      assert.deepEqual(st.questProgress(q.id), { done: q.steps.length, total: q.steps.length, completed: true, nextStep: null });
      assert.equal(st.activeQuestId, visible[i + 1]?.id ?? null, "tracker moves to the next open (visible) quest");
    }
    assert.equal(st.completedQuestCount, 6);
    assert.equal(st.titles.length, 7);
    assert.ok(st.feats().find((f) => f.name === "Graph Theorist").unlocked);
    // Before RIVAL FATE's duel The Comeback stays hidden: never tracked, locked
    assert.equal(st.activeQuestId, null, "the hidden comeback is skipped by the tracker");
    const locked = st.completeStep("the_comeback", "rehab_rest");
    assert.equal(locked.stepNew, false);
    assert.equal(locked.locked, true);
    assert.equal(st.setActiveQuest("the_comeback"), false);
    // The duel reveals and pins it; it's then completable like any quest
    assert.ok(st.setInjuryStage("boot"));
    assert.equal(st.activeQuestId, "the_comeback");
    const xp0 = st.xp;
    st.completeStep("the_comeback", "rehab_rest");
    st.setInjuryStage("recovered");
    st.completeStep("the_comeback", "rehab_physio");
    const last = st.completeStep("the_comeback", "rebook_2027");
    assert.ok(last.questCompleted);
    assert.equal(last.titleUnlocked, comeback.titleReward);
    assert.equal(st.xp - xp0, comeback.xp);
    assert.equal(st.activeQuestId, null);
    assert.equal(st.completedQuestCount, 7);
    assert.equal(st.titles.length, 8);
    assert.ok(st.feats().find((f) => f.name === "Achilles Reborn").unlocked);
  });

  test("setActiveQuest validates ids, and completing an untracked quest keeps the current one", () => {
    const st = rpgState();
    st.load();
    assert.equal(st.setActiveQuest("nope"), false);
    assert.equal(st.setActiveQuest("pacific_crew"), true);
    for (const s of sideQuests[0].steps) st.completeStep("ottawa_launch", s.id);
    assert.equal(st.activeQuestId, "pacific_crew");
    assert.equal(st.completeStep("pacific_crew", "not_a_step").stepNew, false);
    assert.equal(st.setActiveQuest(null), true);
    assert.equal(st.activeQuestId, null);
  });

  test("quest progress, titles and the tracked quest survive a save/load round-trip", () => {
    const storage = memoryStorage();
    const a = rpgState(storage);
    a.load();
    a.completeStep("maritime_road", "visit_aya");
    for (const s of sideQuests[0].steps) a.completeStep("ottawa_launch", s.id);
    a.equipTitle("Homeward Bound");
    a.setActiveQuest("maritime_road");
    a.save();
    const b = rpgState(storage);
    b.load();
    assert.ok(b.isStepDone("maritime_road", "visit_aya"));
    assert.ok(b.isQuestDone("ottawa_launch"));
    assert.equal(b.equippedTitle, "Homeward Bound");
    assert.equal(b.activeQuestId, "maritime_road");
  });

  test("equipTitle only accepts earned titles", () => {
    const st = rpgState();
    st.load();
    assert.equal(st.equippedTitle, DEFAULT_TITLE);
    assert.equal(st.equipTitle("Graph Theorist"), false);
    assert.equal(st.equippedTitle, DEFAULT_TITLE);
  });
});

describe("wildlife field guide", () => {
  test("29 creatures with unique ids covering all 9 regions, each with complete lines", () => {
    assert.equal(wildlife.length, 29);
    assert.equal(new Set(wildlife.map((w) => w.id)).size, 29);
    const regions = new Set(wildlife.map((w) => w.region));
    assert.equal(regions.size, 9);
    for (const w of wildlife) {
      for (const k of ["id", "region", "emoji", "name", "intro", "photoLine", "snackLine", "waveLine"]) {
        assert.ok(typeof w[k] === "string" && w[k].length > 0, `${w.id}.${k}`);
      }
      assert.equal(w.name, w.name.toUpperCase(), `${w.id} name is upper-case`);
    }
  });

  test("every wildlife region is a real overworld region with reachable tall grass", () => {
    const tall = new Map();
    for (let y = 0; y < world.h; y++) for (let x = 0; x < world.w; x++) {
      if (world.groundAt(x, y) !== G.TALL || !seen[y * world.w + x]) continue;
      const r = world.regionZoneAt(x, y)?.name;
      tall.set(r, (tall.get(r) || 0) + 1);
    }
    for (const r of new Set(wildlife.map((w) => w.region))) {
      assert.ok(world.zones.some((z) => z.name === r), `${r} is not a zone`);
      const need = wildlife.filter((w) => w.region === r).length;
      assert.ok((tall.get(r) || 0) >= need, `${r}: ${tall.get(r) || 0} reachable tall-grass tiles for ${need} creatures`);
    }
  });

  test("recordSighting updates sightings, sightingCount, legacy encounters and XP idempotently", () => {
    const st = rpgState();
    st.load();
    const wave = st.recordSighting("raccoon", "wave");
    assert.deepEqual([wave.isNew, wave.xp], [true, XP_REWARD.sightingWave]);
    assert.deepEqual(st.sighting("raccoon"), { seen: true, photographed: false, befriended: false });
    assert.equal(st.sightingCount, 1);
    assert.deepEqual(st.data.encounters, ["raccoon"]);

    const photo = st.recordSighting("raccoon", "photo");
    assert.deepEqual([photo.isNew, photo.xp], [false, XP_REWARD.sightingPhoto]);
    const photo2 = st.recordSighting("raccoon", "photo");
    assert.equal(photo2.xp, XP_REWARD.grass, "repeat photos drop to the grass reward");
    const snack = st.recordSighting("raccoon", "snack");
    assert.equal(snack.xp, XP_REWARD.sightingSnack);
    assert.equal(st.recordSighting("raccoon", "snack").xp, XP_REWARD.grass);
    assert.deepEqual(st.sighting("raccoon"), { seen: true, photographed: true, befriended: true });
    assert.equal(st.sightingCount, 1, "same creature never double-counts");
    assert.equal(st.data.encounters.length, 1, "legacy encounter list stays unique");
    assert.equal(st.xp, XP_REWARD.sightingWave + XP_REWARD.sightingPhoto + XP_REWARD.grass + XP_REWARD.sightingSnack + XP_REWARD.grass);

    const bad = st.recordSighting("dragon", "photo");
    assert.ok(bad.unknown);
    assert.equal(bad.xp, 0);
    assert.equal(st.sighting("dragon"), null);

    for (const id of ["elk", "pika", "puffin", "camel"]) st.recordSighting(id);
    assert.equal(st.sightingCount, 5);
    assert.ok(MAIN_SRC.includes("state.sightingCount >= 5"));
  });
});

describe("HP, stamina & the bag", () => {
  test("stamina drains, recovers and clamps; restoreAll refills both", () => {
    const st = rpgState();
    st.load();
    assert.deepEqual([st.hp, st.maxHp, st.stamina, st.maxStamina], [MAX_STAT, MAX_STAT, MAX_STAT, MAX_STAT]);
    assert.equal(st.drainStamina(30), 70);
    assert.equal(st.drainStamina(500), 0, "never below 0");
    assert.equal(st.drainStamina(-20), 0, "negative drain is ignored");
    assert.equal(st.recoverStamina(12.5), 12.5, "returns the real gain");
    assert.equal(st.recoverStamina(1e6), MAX_STAT - 12.5, "only the gain up to max");
    assert.equal(st.stamina, MAX_STAT, "never above max");
    assert.equal(st.recoverStamina(5), 0, "nothing gained at full");
    st.drainStamina(60);
    st.data.hp = 10;
    st.restoreAll();
    assert.deepEqual([st.hp, st.stamina], [MAX_STAT, MAX_STAT]);
  });

  test("consumables start at their config count; key items have no live stack", () => {
    const st = rpgState();
    st.load();
    for (const c of consumables) assert.equal(st.bagCount(c.id), c.count, c.id);
    assert.equal(st.bagCount("passport"), 0);
    for (const c of consumables) assert.ok(Number.isFinite(c.hp) && Number.isFinite(c.stamina) && c.useText, `${c.id} gameplay data`);
  });

  test("useItem heals, spends one item, and fails cleanly when full, empty or unknown", () => {
    const st = rpgState();
    st.load();
    const full = st.useItem("mint_tea");
    assert.deepEqual([full.ok, full.reason], [false, "full"]);
    assert.equal(st.bagCount("mint_tea"), 5, "a full trainer doesn't waste tea");

    st.data.hp = 50;
    st.drainStamina(90);
    const r = st.useItem("mint_tea");
    assert.ok(r.ok);
    assert.deepEqual([r.hpDelta, r.staminaDelta], [25, 30]);
    assert.deepEqual([st.hp, st.stamina], [75, 40]);
    assert.equal(st.bagCount("mint_tea"), 4);

    st.data.hp = 99;
    const capped = st.useItem("paella");
    assert.equal(capped.hpDelta, 1, "heal is capped at max HP");
    assert.equal(st.bagCount("paella"), 0);
    const empty = st.useItem("paella");
    assert.deepEqual([empty.ok, empty.reason, empty.hpDelta, empty.staminaDelta], [false, "empty", 0, 0]);
    assert.equal(st.bagCount("paella"), 0, "never negative");

    assert.equal(st.useItem("passport").reason, "unknown", "key items can't be eaten");
    assert.equal(st.useItem("ghost_item").reason, "unknown");
  });

  test("addItem caps at MAX_ITEM, ignores unknown ids, and removeItem floors at 0", () => {
    const st = rpgState();
    st.load();
    assert.equal(st.addItem("croissant", 2), 5);
    assert.equal(st.addItem("croissant", 100), MAX_ITEM);
    assert.equal(st.addItem("unicorn", 1), 0);
    assert.equal(st.bagCount("unicorn"), 0);
    assert.equal(st.removeItem("croissant", 50), 0);
    assert.equal(st.addItem("mint_tea", 2.9), 7, "fractions are floored");
  });

  test("the bag, HP and stamina persist through save/load (and tampered values clamp)", () => {
    const storage = memoryStorage();
    const a = rpgState(storage);
    a.load();
    a.data.hp = 42;
    a.drainStamina(33);
    a.addItem("espeto", 2);
    a.save();
    const b = rpgState(storage);
    b.load();
    assert.deepEqual([b.hp, b.stamina, b.bagCount("espeto")], [42, 67, 5]);

    const raw = JSON.parse(storage.getItem(STORAGE_KEY));
    raw.hp = 9999; raw.stamina = -5; raw.bag = { mint_tea: 999, croissant: "lots", unicorn: 3 };
    storage.setItem(STORAGE_KEY, JSON.stringify(raw));
    const c = rpgState(storage);
    c.load();
    assert.deepEqual([c.hp, c.stamina], [MAX_STAT, 0]);
    assert.equal(c.bagCount("mint_tea"), MAX_ITEM);
    assert.equal(c.bagCount("croissant"), 3, "garbage falls back to the default stack");
    assert.equal(c.bagCount("unicorn"), 0);
  });
});

describe("A7III postcard album", () => {
  const thumb = `data:image/webp;base64,${"A".repeat(4000)}`;

  test("snappedPhotosSet is a cached instance: same object between changes, new one after", () => {
    const st = rpgState();
    st.load();
    const s0 = st.snappedPhotosSet;
    assert.ok(s0 instanceof Set);
    assert.equal(st.snappedPhotosSet, s0, "no per-frame allocation");
    st.recoverStamina(1); st.drainStamina(1); st.step();
    assert.equal(st.snappedPhotosSet, s0, "unrelated changes keep the same Set");
    st.savePhoto({ spotId: "photo_tofino", title: "Bonfire", thumb });
    const s1 = st.snappedPhotosSet;
    assert.ok(s1.has("photo_tofino"));
    assert.equal(st.snappedPhotosSet, s1);
  });

  test("candid postcards: XP once per zone, capped at MAX_CANDID_PHOTOS (oldest dropped)", () => {
    let t = 1000;
    const st = rpgState(memoryStorage(), { now: () => t++ });
    st.load();
    const first = st.savePhoto({ title: "Candid · OTTAWA", zone: "OTTAWA" });
    assert.equal(first.xp, XP_REWARD.photoCandid);
    assert.equal(st.savePhoto({ title: "again", zone: "OTTAWA" }).xp, 0, "no shutter farming");
    for (let i = 0; i < 20; i++) st.savePhoto({ title: `c${i}`, zone: `Z${i}` });
    const candid = st.photos.filter((p) => !p.spotId);
    assert.equal(candid.length, MAX_CANDID_PHOTOS);
    assert.equal(candid.at(-1).title, "c19", "newest kept");
    assert.ok(!candid.some((p) => p.title === "Candid · OTTAWA"), "oldest dropped");
    assert.equal(new Set(st.photos.map((p) => p.id)).size, st.photos.length, "unique ids");
  });

  test("deletePhoto removes a postcard but the spot stays snapped", () => {
    const st = rpgState();
    st.load();
    const { photo } = st.savePhoto({ spotId: "photo_rabat", title: "Hassan Tower", thumb });
    const c = st.savePhoto({ title: "candid", zone: "RABAT" }).photo;
    assert.equal(st.deletePhoto(c.id), true);
    assert.equal(st.deletePhoto(c.id), false, "second delete is a no-op");
    assert.equal(st.deletePhoto(photo.id), true);
    assert.equal(st.photos.length, 0);
    assert.ok(st.snappedPhotosSet.has("photo_rabat"), "spot progress is never lost");
  });

  test("savePhoto sanitizes input (bad thumbs, long strings, junk)", () => {
    const st = rpgState();
    st.load();
    const { photo } = st.savePhoto({ title: "x".repeat(500), thumb: "javascript:alert(1)", x: 1.5, theme: "neon" });
    assert.equal(photo.title.length, 80);
    assert.equal(photo.thumb, null);
    assert.equal(photo.x, 0);
    assert.equal(photo.theme, "night");
    assert.equal(st.savePhoto(null).photo?.thumb ?? null, null);
  });

  test("QuotaExceededError: thumbnails are stripped from the written copy and progress still persists", () => {
    const LIMIT = 9000;
    const m = new Map();
    const tiny = {
      getItem: (k) => (m.has(k) ? m.get(k) : null),
      setItem: (k, v) => { if (String(v).length > LIMIT) { const e = new Error("quota"); e.name = "QuotaExceededError"; throw e; } m.set(k, String(v)); },
      removeItem: (k) => m.delete(k),
    };
    const st = rpgState(tiny);
    st.load();
    st.savePhoto({ title: "old candid", zone: "A", thumb });
    st.savePhoto({ title: "new candid", zone: "B", thumb });
    st.savePhoto({ spotId: "photo_paris", title: "Eiffel Tower", thumb });
    st.completeStep("a7iii_roll", "photo_paris");
    assert.equal(st.save(), true, "save succeeds by dropping pictures");
    assert.ok(st.photos.every((p) => p.thumb), "in-memory album keeps every thumbnail this session");

    const back = rpgState(tiny);
    back.load();
    assert.equal(back.photos.length, 3, "every postcard entry survives");
    assert.ok(back.snappedPhotosSet.has("photo_paris"));
    assert.ok(back.isStepDone("a7iii_roll", "photo_paris"));
    assert.ok(back.photos.some((p) => !p.thumb), "some thumbs were stripped to fit");
  });

  test("a throwing storage still lets the album work in memory", () => {
    const st = rpgState(throwingStorage);
    st.load();
    const r = st.savePhoto({ spotId: "photo_nerja", title: "Maro", thumb });
    assert.ok(r.isNewSpot);
    assert.equal(st.save(), false);
    assert.equal(st.photos.length, 1);
  });
});

describe("legacy v1 save hydration", () => {
  test("a pre-RPG save loads every new field with defaults and keeps all progress", () => {
    const storage = memoryStorage();
    const legacy = {
      collected: ["ottawa", "paris", "larache", "nope"].filter((id) => stickers.some((s) => s.id === id)).concat(["not_a_sticker"]),
      xp: 777,
      pos: { x: world.spawn.x, y: world.spawn.y, dir: "left" },
      discovered: ["OTTAWA", "HOPEWELL ROCKS", "PARIS"],
      encounters: ["Some old grass line", "Another"],
      settings: { muted: true, autoRun: true },
    };
    storage.setItem(STORAGE_KEY, JSON.stringify(legacy));
    const st = rpgState(storage);
    assert.doesNotThrow(() => st.load());
    // old progress
    assert.deepEqual(st.data.collected, legacy.collected.filter((id) => id !== "not_a_sticker"));
    assert.equal(st.xp, 777);
    assert.deepEqual(st.data.pos, legacy.pos);
    assert.deepEqual(st.data.discovered, legacy.discovered);
    assert.equal(st.data.encounters.length, 2);
    assert.equal(st.setting("muted"), true);
    assert.equal(st.setting("autoRun"), true);
    // new fields
    assert.equal(st.setting("music"), true);
    assert.equal(st.setting("hudQuest"), true);
    assert.deepEqual([st.hp, st.stamina], [MAX_STAT, MAX_STAT]);
    for (const c of consumables) assert.equal(st.bagCount(c.id), c.count);
    assert.deepEqual(st.photos, []);
    assert.equal(st.snappedPhotosSet.size, 0);
    assert.equal(st.sightingCount, 0);
    assert.deepEqual(st.titles, [DEFAULT_TITLE]);
    assert.equal(st.equippedTitle, DEFAULT_TITLE);
    assert.equal(st.activeQuestId, sideQuests[0].id, "tracker picks the first open quest");
    assert.equal(st.completedQuestCount, 0);
    assert.equal(st.hasFlag("gift_chef"), false);
    // new systems work on the hydrated save
    assert.ok(st.recordSighting("raccoon", "wave").isNew);
    assert.ok(st.savePhoto({ spotId: "photo_ottawa", title: "Parliament Hill" }).isNewSpot);
    assert.ok(st.completeStep("ottawa_launch", "check_house").stepNew);
    assert.equal(st.save(), true);
    const again = rpgState(storage);
    again.load();
    assert.equal(again.data.collected.length, st.data.collected.length);
    assert.ok(again.isStepDone("ottawa_launch", "check_house"));
  });

  test("an activeQuestId pointing at a finished quest re-targets the next open one", () => {
    const storage = memoryStorage();
    storage.setItem(STORAGE_KEY, JSON.stringify({
      questSteps: { ottawa_launch: ["check_house", "visit_uottawa", "first_sticker"] },
      activeQuestId: "ottawa_launch",
    }));
    const st = rpgState(storage);
    st.load();
    assert.ok(st.isQuestDone("ottawa_launch"), "all steps done ⇒ quest counts as complete");
    assert.ok(st.titles.includes("Homeward Bound"), "its title is granted on load");
    assert.equal(st.activeQuestId, "pacific_crew");
  });
});

describe("cross-module wiring", () => {
  const MENU_SRC = readFileSync(join(ROOT, "js", "ui", "menu.js"), "utf8");
  test("menu reads the tracked quest from state.activeQuestId", () => {
    assert.match(MENU_SRC, /state\.activeQuestId/);
    assert.doesNotMatch(MENU_SRC, /state\.activeQuest\b(?!Id)/);
  });
  test("TRACK ON HUD has a single owner (no double setActiveQuest / sound / toast)", () => {
    const fn = MENU_SRC.slice(MENU_SRC.indexOf("function trackQuest"), MENU_SRC.indexOf("function renderSideQuests"));
    assert.match(fn, /if \(onTrackQuest\) onTrackQuest\(id\);\s*else /);
    assert.match(MAIN_SRC, /onTrackQuest: \(questId\) => \{\s*if \(!state\.setActiveQuest\(questId\)\) return;/);
  });
  test("every menu callback is provided by main.js", () => {
    const sig = MENU_SRC.match(/export function createMenu\(\{([^}]*)\}\)/)[1];
    for (const cb of sig.split(",").map((s) => s.trim()).filter((s) => /^on[A-Z]/.test(s))) {
      assert.match(MAIN_SRC, new RegExp(`\\b${cb}: `), `main.js never passes ${cb}`);
    }
  });
  test("every overlay referenced by main.js exists in index.html", () => {
    const html = readFileSync(join(ROOT, "index.html"), "utf8");
    const ids = [...MAIN_SRC.matchAll(/\$\('#([a-z-]+)'\)/g)].map((m) => m[1]);
    for (const id of new Set(ids)) assert.match(html, new RegExp(`id="${id}"`), `#${id} missing from index.html`);
    for (const id of ["btn-camera", "btn-music", "quest-tracker", "encounter", "camera-fx"]) assert.ok(ids.includes(id), id);
  });
  test("every sound main.js plays exists in the synth", () => {
    const audioSrc = readFileSync(join(ROOT, "js", "game", "audio.js"), "utf8");
    const jsDir = join(ROOT, "js");
    const files = readdirSync(jsDir, { recursive: true }).filter((f) => f.endsWith(".js"));
    const names = new Set();
    for (const f of files) for (const m of readFileSync(join(jsDir, f), "utf8").matchAll(/(?:audio\.play|cozy)\('([a-zA-Z]+)'/g)) names.add(m[1]);
    for (const n of ["questStart", "questDone", "photoSpot", "shutter", "eat", "splash", "horn"]) names.add(n);
    for (const n of names) assert.match(audioSrc, new RegExp(`\\n\\s+${n}: \\(\\)`), `audio has no '${n}' sound`);
  });
  test("every particle & emote main.js / engine.js uses exists", () => {
    const particles = readFileSync(join(ROOT, "js", "game", "particles.js"), "utf8");
    const renderer = readFileSync(join(ROOT, "js", "game", "renderer.js"), "utf8");
    const engine = readFileSync(join(ROOT, "js", "game", "engine.js"), "utf8");
    for (const src of [MAIN_SRC, engine]) for (const m of src.matchAll(/particles\.([a-zA-Z]+)\(/g)) {
      assert.match(particles, new RegExp(`\\n\\s+${m[1]}\\(`), `particles.${m[1]} missing`);
    }
    for (const m of MAIN_SRC.matchAll(/showEmote\('([^']+)'/g)) {
      assert.ok(renderer.includes(`case '${m[1]}'`) || m[1] === "?", `emote '${m[1]}' not drawn`);
    }
  });
  test("tall-grass encounters draw from the region the player is standing in", () => {
    assert.match(MAIN_SRC, /wildlife\.filter\(\(w\) => w\.region === region\)/);
    const regions = new Set(world.zones.map((z) => z.name));
    for (const w of wildlife) assert.ok(regions.has(w.region));
  });
});

describe("save hygiene: dirty flag & separate photo album", () => {
  const thumb = `data:image/webp;base64,${"B".repeat(3000)}`;
  const countingStorage = () => {
    const storage = memoryStorage();
    const writes = [];
    const set = storage.setItem;
    storage.setItem = (k, v) => { writes.push(k); set(k, v); };
    return { storage, writes };
  };

  test("postcards live under PHOTOS_STORAGE_KEY; the progress save never carries thumbnails", () => {
    const { storage, writes } = countingStorage();
    const a = rpgState(storage);
    a.load();
    a.savePhoto({ spotId: "photo_ottawa", title: "Parliament Hill", thumb });
    const main = JSON.parse(storage.getItem(STORAGE_KEY));
    assert.ok(!("photos" in main), "main save has no album");
    assert.deepEqual(main.spotsSnapped, ["photo_ottawa"], "lightweight spot progress stays in the main save");
    const album = JSON.parse(storage.getItem(PHOTOS_STORAGE_KEY));
    assert.equal(album.length, 1);
    assert.equal(album[0].thumb, thumb);

    writes.length = 0;
    a.collect("nice");
    assert.deepEqual(writes, [STORAGE_KEY], "progress changes never re-serialize pictures");
    writes.length = 0;
    const c = a.savePhoto({ title: "candid", zone: "OTTAWA" }).photo;
    assert.ok(writes.includes(PHOTOS_STORAGE_KEY));
    writes.length = 0;
    a.deletePhoto(c.id);
    assert.ok(writes.includes(PHOTOS_STORAGE_KEY), "deleting a postcard rewrites the album");

    const b = rpgState(storage);
    b.load();
    assert.equal(b.photos.length, 1);
    assert.equal(b.photos[0].thumb, thumb);
    assert.ok(b.snappedPhotosSet.has("photo_ottawa"));
    assert.ok(b.has("nice"));

    b.reset();
    assert.deepEqual(JSON.parse(storage.getItem(PHOTOS_STORAGE_KEY)), [], "reset empties the album");
    assert.equal(b.photos.length, 0);
  });

  test("dirty flag: an idle autosave does zero work; setPos only dirties on a real move", () => {
    const { storage, writes } = countingStorage();
    const st = rpgState(storage);
    st.load();
    st.setPos(world.spawn.x, world.spawn.y, "down");
    assert.equal(st.dirty, false, "same position & facing is not a change");
    assert.equal(st.save(), true, "a clean save is a successful no-op");
    assert.equal(writes.length, 0);
    st.recoverStamina(5);
    assert.equal(st.dirty, false, "recovering at full stamina changes nothing");

    st.setPos(world.spawn.x, world.spawn.y, "left");
    assert.equal(st.dirty, true);
    assert.equal(st.save(), true);
    assert.deepEqual(writes, [STORAGE_KEY]);
    assert.equal(st.dirty, false);
    writes.length = 0;
    for (let i = 0; i < 5; i++) st.save();
    assert.equal(writes.length, 0, "repeated autosaves while idle write nothing");

    assert.equal(st.save({ force: true }), true, "SAVE GAME always writes");
    assert.deepEqual(writes, [STORAGE_KEY], "…but still not the album");
  });

  test("a failed write stays dirty so the next save retries", () => {
    let fail = true;
    const m = new Map();
    const flaky = {
      getItem: (k) => (m.has(k) ? m.get(k) : null),
      setItem: (k, v) => { if (fail) throw new Error("quota"); m.set(k, v); },
      removeItem: (k) => m.delete(k),
    };
    const st = rpgState(flaky);
    st.load();
    st.collect("rabat");
    assert.equal(st.dirty, true);
    assert.equal(st.save(), false);
    fail = false;
    assert.equal(st.save(), true);
    assert.equal(st.dirty, false);
    assert.ok(JSON.parse(m.get(STORAGE_KEY)).collected.includes("rabat"));
  });

  test("legacy saves with raw.photos in the main key migrate to the album key on load", () => {
    const storage = memoryStorage();
    storage.setItem(STORAGE_KEY, JSON.stringify({
      collected: ["paris"], xp: 120, spotsSnapped: ["photo_paris"],
      photos: [
        { id: "p1", spotId: "photo_paris", title: "Eiffel Tower", city: "PARIS", zone: "PARIS", thumb, at: 1 },
        { id: "p2", spotId: null, title: "Candid", zone: "OTTAWA", thumb: null, at: 2 },
      ],
    }));
    const st = rpgState(storage);
    assert.equal(st.load(), true);
    assert.equal(st.photos.length, 2, "every legacy postcard survives");
    assert.ok(st.snappedPhotosSet.has("photo_paris"));
    const main = JSON.parse(storage.getItem(STORAGE_KEY));
    assert.ok(!("photos" in main), "main key no longer stores the album");
    assert.equal(main.xp, 120);
    const album = JSON.parse(storage.getItem(PHOTOS_STORAGE_KEY));
    assert.deepEqual(album.map((p) => p.id), ["p1", "p2"]);
    assert.equal(album[0].thumb, thumb);

    const again = rpgState(storage);
    again.load();
    assert.equal(again.photos.length, 2, "reloads from the album key");
    assert.equal(again.dirty, false, "an already-migrated save loads clean");
  });
});

describe("HP: a cozy travel stat", () => {
  test("damageHp clamps HP to [MIN_HP, 100], persists and never game-overs", () => {
    assert.equal(MIN_HP, 15);
    const storage = memoryStorage();
    const st = rpgState(storage);
    st.load();
    assert.equal(st.damageHp(15), 15);
    assert.equal(st.hp, 85);
    assert.equal(st.damageHp(1000), 70, "only drops to the floor");
    assert.equal(st.hp, MIN_HP);
    assert.equal(st.damageHp(5), 0, "already at the floor");
    assert.equal(st.hp, MIN_HP);
    assert.equal(st.damageHp(-20), 0, "negative damage never heals");
    assert.equal(st.damageHp(Number.NaN), 0);
    assert.equal(st.hp, MIN_HP);
    const back = rpgState(storage);
    back.load();
    assert.equal(back.hp, MIN_HP, "damage is saved");
  });

  test("useItem genuinely restores HP & stamina after a knock", () => {
    const st = rpgState();
    st.load();
    st.damageHp(100);
    st.drainStamina(90);
    const tea = config.inventory.find((i) => i.id === "mint_tea");
    const r = st.useItem("mint_tea");
    assert.ok(r.ok);
    assert.deepEqual([r.hpDelta, r.staminaDelta], [tea.hp, tea.stamina]);
    assert.deepEqual([st.hp, st.stamina], [MIN_HP + tea.hp, 10 + tea.stamina]);
  });

  test("main.js wires the plunge, feisty critters and empty-stamina trails to damageHp", () => {
    assert.match(MAIN_SRC, /state\.damageHp\(PLUNGE_HP\)/);
    assert.match(MAIN_SRC, /const PLUNGE_HP = 15;/);
    assert.match(MAIN_SRC, /creature\.feisty && /);
    assert.match(MAIN_SRC, /g !== G\.DESERT && g !== G\.SNOW/);
    assert.match(MAIN_SRC, /state\.stamina > 0/);
  });
});

describe("wildlife snacks are honest", () => {
  test("every creature declares a boolean acceptsSnack (feisty is an optional line)", () => {
    for (const w of wildlife) {
      assert.equal(typeof w.acceptsSnack, "boolean", `${w.id}.acceptsSnack`);
      if ("feisty" in w) assert.ok(typeof w.feisty === "string" && w.feisty.length > 0, `${w.id}.feisty`);
    }
    for (const id of ["bald_eagle", "mountain_goat", "elk", "puffin", "dolphin", "camel", "marmot", "white_stork"]) {
      assert.equal(wildlife.find((w) => w.id === id).acceptsSnack, false, `${id} shouldn't be fed`);
    }
    for (const id of ["raccoon", "chipmunk", "poutine", "bike_bell", "paris_pigeon", "stray_cat", "gecko"]) {
      assert.equal(wildlife.find((w) => w.id === id).acceptsSnack, true, `${id} loves a snack`);
    }
    assert.equal(wildlife.find((w) => w.id === "puffin").emoji, "🐦");
  });

  test("sightingXpPreview matches what recordSighting actually grants", () => {
    const st = rpgState();
    st.load();
    for (const [id, action, canFeed] of [
      ["raccoon", "wave", true], ["raccoon", "photo", true], ["raccoon", "photo", true],
      ["raccoon", "snack", true], ["raccoon", "snack", true],
      ["chipmunk", "snack", true], ["elk", "photo", false], ["elk", "wave", false],
    ]) {
      const preview = st.sightingXpPreview(id, { canFeed });
      assert.equal(st.recordSighting(id, action).xp, preview[action], `${id}/${action}`);
    }
    const declined = st.sightingXpPreview("bald_eagle", { canFeed: false });
    assert.equal(declined.snack, declined.wave, "a declined snack pays like a wave");
    assert.equal(st.recordSighting("bald_eagle", "wave").xp, declined.snack);
  });

  test("main.js only spends a snack (and befriends) when the creature accepts it", () => {
    const fn = MAIN_SRC.slice(MAIN_SRC.indexOf("async function wildEncounter"));
    assert.match(fn, /const feeds = !!snack && acceptsSnack;/);
    assert.match(fn, /choice === 'snack' && feeds\) \{\s*state\.removeItem\(snack\.id, 1\);/);
    assert.equal((fn.match(/state\.removeItem\(/g) || []).length, 1, "no other code path spends a snack");
    assert.match(fn, /action = 'wave';/);
    assert.match(fn, /state\.recordSighting\(creature\.id, action\)/);
    assert.match(fn, /encounter\.show\(creature, \{[^}]*xp, acceptsSnack/);
  });
});

describe("engine: overlays opened mid-step", () => {
  // A tall-grass tile with a free walkable neighbour to step in from
  function grassApproach() {
    for (let y = 1; y < world.h - 1; y++) for (let x = 2; x < world.w - 1; x++) {
      if (world.groundAt(x, y) !== G.TALL || !seen[y * world.w + x] || world.entityAt(x, y) || world.photoSpotAt(x, y)) continue;
      if (world.isSolid(x - 1, y) || world.entityAt(x - 1, y)) continue;
      return { from: { x: x - 1, y }, to: { x, y } };
    }
    throw new Error("no tall grass found");
  }

  function drive({ blockMidStep = false, queue = null }) {
    const savedDoc = globalThis.document;
    const savedRaf = globalThis.requestAnimationFrame;
    const savedCaf = globalThis.cancelAnimationFrame;
    let pending = null;
    globalThis.document = { addEventListener() {}, visibilityState: "visible" };
    globalThis.requestAnimationFrame = (fn) => { pending = fn; return 1; };
    globalThis.cancelAnimationFrame = () => { pending = null; };
    const { from, to } = grassApproach();
    const calls = { grass: 0, terrain: 0, queued: 0, cleared: 0 };
    let blocked = false;
    let held = { dir: "right", order: 1, heldMs: 500 };
    const noop = () => {};
    try {
      const state = {
        data: { pos: { x: from.x, y: from.y, dir: "right" } },
        snappedPhotosSet: new Set(), collectedSet: new Set(),
        has: () => true, setting: () => false, setPos() {}, step() {},
      };
      const engine = createEngine({
        world, state,
        renderer: { follow: noop, render: noop, view: () => ({ x: 0, y: 0, w: 1, h: 1 }), night: 0 },
        particles: new Proxy({}, { get: () => noop }),
        input: { clear: () => { calls.cleared++; held = null; }, current: () => held, running: false },
        audio: { play: noop },
        hooks: { grass: () => calls.grass++, terrain: () => calls.terrain++ },
        blocked: () => blocked,
      });
      engine.start();
      let t = performance.now();
      const tick = () => { t += 40; const fn = pending; pending = null; fn?.(t); };
      tick(); // starts the step
      assert.equal(engine.player.moving, true, "a step is in progress");
      // The key is let go mid-step, except in the afterStep case, which must
      // halt the walk on its own even with the arrow still held down
      if (!queue) held = null;
      if (blockMidStep) blocked = true;
      if (queue) engine.afterStep(() => { calls.queued++; queue(() => { blocked = true; }); });
      for (let i = 0; i < 10 && engine.player.moving; i++) tick();
      engine.stop();
      return { engine, calls, to };
    } finally {
      globalThis.document = savedDoc;
      globalThis.requestAnimationFrame = savedRaf;
      globalThis.cancelAnimationFrame = savedCaf;
    }
  }

  test("a normal step into tall grass rolls for an encounter", () => {
    const { engine, calls, to } = drive({});
    assert.deepEqual([engine.player.x, engine.player.y], [to.x, to.y]);
    assert.equal(calls.grass, 1);
  });

  test("arrive() while blocked() (menu opened mid-step) never triggers a grass encounter", () => {
    const { engine, calls, to } = drive({ blockMidStep: true });
    assert.deepEqual([engine.player.x, engine.player.y], [to.x, to.y], "the step still lands");
    assert.equal(calls.grass, 0, "no encounter hidden behind the menu");
    assert.equal(engine.player.moving, false);
  });

  test("afterStep: a camera / menu press mid-step fires on landing and halts the walk", () => {
    const { engine, calls, to } = drive({ queue: (block) => block() });
    assert.equal(calls.queued, 1, "queued action ran exactly once");
    assert.ok(calls.cleared >= 1, "held keys were released so the walk stops");
    assert.equal(calls.grass, 0, "the queued action wins over a grass roll");
    assert.deepEqual([engine.player.x, engine.player.y], [to.x, to.y]);
    assert.equal(engine.player.moving, false);
  });

  test("main.js defers the menu and the camera to afterStep while moving", () => {
    assert.match(MAIN_SRC, /if \(engine\.player\.moving\) \{ engine\.afterStep\(\(\) => openMenu\(tab\)\); return; \}/);
    assert.match(MAIN_SRC, /if \(engine\.player\.moving\) \{ engine\.afterStep\(\(\) => takePhoto\(\)\); return; \}/);
    assert.doesNotMatch(MAIN_SRC, /pendingPhoto/);
  });
});

describe("audio: safe start / stop / visibility", () => {
  function fakeAudioContext() {
    const log = { resumes: 0, suspends: 0, gains: [], filters: [], ctx: null };
    const param = (v = 0) => ({
      value: v, lastRamp: null,
      setValueAtTime(x) { this.value = x; },
      linearRampToValueAtTime(x) { this.value = x; this.lastRamp = x; },
      exponentialRampToValueAtTime(x) { this.value = x; },
      cancelScheduledValues() {},
    });
    const node = (extra = {}) => ({
      to: null, gone: false,
      connect(n) { this.to = n; return n; },
      disconnect() { this.gone = true; },
      ...extra,
    });
    class Ctx {
      constructor() {
        this.state = "suspended"; this.currentTime = 0; this.sampleRate = 8000; this.destination = node();
        log.ctx = this;
      }
      createGain() { const g = node({ gain: param(1) }); log.gains.push(g); return g; }
      createOscillator() { return node({ type: "", frequency: param(), start() {}, stop() {} }); }
      createBiquadFilter() { const f = node({ type: "", frequency: param(), Q: param() }); log.filters.push(f); return f; }
      createBufferSource() { return node({ buffer: null, start() {}, stop() {} }); }
      createBuffer(_c, len) { const d = new Float32Array(len); return { getChannelData: () => d }; }
      resume() { log.resumes++; this.state = "running"; return Promise.resolve(); }
      suspend() { log.suspends++; this.state = "suspended"; return Promise.resolve(); }
    }
    return { Ctx, log };
  }
  const flush = (ms = 0) => new Promise((r) => setTimeout(r, ms));

  test("rapid music toggles never double the BGM; mute ramps; hidden tabs suspend", async () => {
    const saved = { window: globalThis.window, document: globalThis.document };
    const { Ctx, log } = fakeAudioContext();
    let onVis = null;
    const doc = { visibilityState: "visible", addEventListener(type, fn) { if (type === "visibilitychange") onVis = fn; } };
    globalThis.window = { AudioContext: Ctx };
    globalThis.document = doc;
    let audio;
    try {
      ({ audio } = await import(new URL("../public/travels/js/game/audio.js?audio-test", import.meta.url).href));
      assert.equal(typeof onVis, "function", "listens for visibility changes");
      assert.doesNotThrow(() => audio.setRegion("CANADA"));
      assert.doesNotThrow(() => audio.play("step"), "playing before unlock is a safe no-op");

      audio.unlock();
      await flush();
      assert.equal(log.resumes, 1);
      assert.equal(log.ctx.state, "running");
      const master = log.gains[0];
      const filter = log.filters.find((f) => f.to === master);
      assert.ok(filter, "music filter feeds the master bus");
      const buses = () => log.gains.filter((g) => g.to === filter);
      assert.equal(buses().length, 1, "one music bus while playing");

      for (let i = 0; i < 3; i++) { audio.setMusicEnabled(false); audio.setMusicEnabled(true); }
      assert.equal(buses().length, 4, "every restart builds a fresh bus");
      await flush(100);
      const live = buses().filter((b) => !b.gone);
      assert.equal(live.length, 1, "retired buses are disconnected — no doubled notes");
      assert.equal(live[0], buses().at(-1));

      audio.setMuted(true);
      assert.equal(master.gain.lastRamp, 0, "mute glides to 0 instead of jumping");
      audio.setMuted(false);
      assert.equal(master.gain.lastRamp, 0.5, "unmute glides back up");

      doc.visibilityState = "hidden";
      onVis();
      assert.equal(log.suspends, 1, "hidden tab suspends the context");
      await flush(100);
      assert.equal(buses().filter((b) => !b.gone).length, 0, "and silences the music bus");
      doc.visibilityState = "visible";
      onVis();
      await flush();
      assert.equal(log.resumes, 2, "visible again resumes when unmuted");
      assert.equal(buses().filter((b) => !b.gone).length, 1, "music restarts on a fresh bus");

      audio.setMuted(true);
      doc.visibilityState = "hidden"; onVis();
      doc.visibilityState = "visible"; onVis();
      await flush();
      assert.equal(log.resumes, 2, "stays suspended while muted");
      audio.setMuted(false);
      await flush();
      assert.equal(log.resumes, 3, "unmuting resumes the context");

      log.ctx.state = "interrupted"; // iOS phone call / Siri
      audio.unlock();
      await flush();
      assert.equal(log.resumes, 4, "unlock recovers an interrupted context");
      assert.equal(log.ctx.state, "running");
    } finally {
      audio?.setMusicEnabled(false);
      await flush(80);
      globalThis.window = saved.window;
      globalThis.document = saved.document;
    }
  });
});

// ═══════════════════════════════════════════════
// The Comeback (2026 → 2027): RIVAL FATE's duel,
// the Achilles tear, the walking boot, rehab and
// the 2027 rebooking.
// ═══════════════════════════════════════════════

describe("achilles arc: world", () => {
  const clinic = world.buildings.find((b) => b.name === "Ottawa Ortho Clinic");
  const terminal = world.buildings.find((b) => b.name === "Ottawa Air Terminal");
  const house = world.buildings.find((b) => b.name === "Youssef's House");
  const sami = world.npcs.find((n) => n.id === "physio");

  test("Ottawa Ortho Clinic is an action building in Ottawa that can be faced on foot", () => {
    assert.ok(clinic, "clinic exists");
    assert.equal(clinic.action, "clinic");
    assert.equal(clinic.comeback, "rehab_physio");
    assert.ok(clinic.info.length > 10);
    const door = { x: clinic.x + Math.floor(clinic.w / 2), y: clinic.y + clinic.h - 1 };
    assert.ok(canReachOrFace(world, seen, door.x, door.y), "clinic door can be faced");
    assert.equal(world.cityZoneAt(door.x, door.y + 1)?.name, "OTTAWA", "the clinic apron is inside Ottawa");
  });

  test("CLINIC_SPAWN is walkable, BFS-reachable, in Ottawa, entity-free and faces DR. SAMI", () => {
    const sp = world.clinicSpawn;
    assert.deepEqual(sp, { ...CLINIC_SPAWN });
    assert.ok(!world.isSolid(sp.x, sp.y), "spawn is walkable");
    assert.ok(seen[sp.y * world.w + sp.x], "spawn is reachable from the Ottawa spawn");
    assert.equal(world.cityZoneAt(sp.x, sp.y)?.name, "OTTAWA");
    assert.equal(world.entityAt(sp.x, sp.y), null, "nothing sits on the wake-up tile");
    assert.ok(findPath(world, sp.x, sp.y, world.spawn.x, world.spawn.y), "a path leads home");
    assert.ok(sami, "DR. SAMI exists");
    assert.equal(sami.name, "DR. SAMI");
    assert.equal(sami.questId, "the_comeback");
    assert.equal(Math.abs(sami.x - sp.x) + Math.abs(sami.y - sp.y), 1, "DR. SAMI stands next to the wake-up tile");
    const DIR = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
    const [dx, dy] = DIR[sp.dir];
    assert.deepEqual([sp.x + dx, sp.y + dy], [sami.x, sami.y], "Youssef wakes up facing DR. SAMI");
    assert.equal(world.entityAt(sami.x, sami.y)?.type, "npc");
    for (const k of ["lines", "bootLines", "recoveredLines"]) assert.ok(Array.isArray(sami[k]) && sami[k].length >= 2, `DR. SAMI ${k}`);
  });

  test("Ottawa Air Terminal rebooks 2027 and Youssef's House hosts the rest step", () => {
    assert.equal(terminal.action, "terminal");
    assert.equal(terminal.comeback, "rebook_2027");
    assert.match(terminal.info2027, /2027/);
    assert.doesNotMatch(terminal.info2027, /2026/);
    assert.equal(house.action, "house");
    assert.equal(house.comeback, "rehab_rest");
    assert.equal(house.flag, "check_house", "the house keeps its Ottawa Launchpad step");
    for (const b of [clinic, terminal, house]) assert.match(MAIN_SRC, new RegExp(`async ${b.action}\\(b, name\\)`));
  });

  test("every planned sticker has a 2027 memory", () => {
    for (const s of stickers.filter((x) => x.status === "planned")) {
      assert.ok(s.memory2027 && s.memory2027.length > 10, `${s.id} memory2027`);
    }
    for (const s of stickers.filter((x) => x.status === "visited")) assert.equal(typeof s.memory2027, "string");
  });
});

describe("achilles arc: state machine", () => {
  test("a fresh save: stage 'none', trip 2026, The Comeback hidden", () => {
    const st = rpgState();
    st.load();
    assert.deepEqual(INJURY_STAGES, ["none", "boot", "recovered"]);
    assert.equal(st.injuryStage, "none");
    assert.equal(st.isInjured, false);
    assert.equal(st.tripYear, "2026");
    assert.equal(st.isQuestHidden("the_comeback"), true);
    assert.equal(st.isQuestHidden("ottawa_launch"), false);
    assert.equal(st.isQuestHidden("nope"), false);
    assert.equal(st.feats().find((f) => f.name === "Achilles Reborn"), undefined, "no spoiler before the duel");
  });

  test("completeStep is locked before the duel and pays nothing", () => {
    const st = rpgState();
    st.load();
    const xp0 = st.xp;
    for (const step of ["rehab_rest", "rehab_physio", "rebook_2027"]) {
      const r = st.completeStep("the_comeback", step);
      assert.equal(r.stepNew, false);
      assert.equal(r.locked, true);
      assert.equal(st.isStepDone("the_comeback", step), false);
    }
    assert.equal(st.xp, xp0);
    assert.equal(st.setActiveQuest("the_comeback"), false);
  });

  test("setInjuryStage rejects unknown and unchanged stages", () => {
    const st = rpgState();
    st.load();
    assert.equal(st.setInjuryStage("zombie"), false);
    assert.equal(st.setInjuryStage("none"), false);
    assert.equal(st.setInjuryStage(undefined), false);
    assert.equal(st.injuryStage, "none");
  });

  test("'boot': HP drops to MIN_HP, stamina caps at BOOT_MAX_STAMINA, The Comeback is pinned", () => {
    const st = rpgState();
    st.load();
    let emits = 0;
    st.onChange(() => emits++);
    assert.ok(st.setInjuryStage("boot"));
    assert.ok(emits >= 1, "emits");
    assert.equal(st.hp, MIN_HP);
    assert.equal(MIN_HP, 15);
    assert.equal(st.stamina, BOOT_MAX_STAMINA);
    assert.ok(BOOT_MAX_STAMINA <= 40);
    assert.equal(st.isInjured, true);
    assert.equal(st.tripYear, "2027");
    assert.equal(st.isQuestHidden("the_comeback"), false);
    assert.equal(st.activeQuestId, "the_comeback");
    assert.equal(st.setInjuryStage("boot"), false, "unchanged");
    // A low stamina is never raised by the boot
    const low = rpgState();
    low.load();
    low.drainStamina(90);
    low.setInjuryStage("boot");
    assert.equal(low.stamina, 10);
  });

  test("'boot' or 'recovered' both let comeback steps complete; 'recovered' restores HP & STA", () => {
    const st = rpgState();
    st.load();
    st.setInjuryStage("boot");
    assert.ok(st.completeStep("the_comeback", "rehab_rest").stepNew, "boot allows steps");
    assert.ok(st.completeStep("the_comeback", "rehab_physio").stepNew);
    assert.ok(st.setInjuryStage("recovered"));
    assert.deepEqual([st.hp, st.stamina], [MAX_STAT, MAX_STAT]);
    assert.equal(st.isInjured, false);
    assert.equal(st.tripYear, "2027");
    assert.equal(st.feats().find((f) => f.name === "Achilles Reborn").unlocked, false, "not until the rebooking");
    const done = st.completeStep("the_comeback", "rebook_2027");
    assert.ok(done.stepNew, "recovered allows steps");
    assert.ok(done.questCompleted);
    assert.equal(done.titleUnlocked, "Achilles Reborn");
    assert.ok(st.feats().find((f) => f.name === "Achilles Reborn").unlocked);
  });

  test("Achilles Reborn needs both the recovery and the finished quest", () => {
    const st = rpgState();
    st.load();
    st.setInjuryStage("boot");
    for (const s of ["rehab_rest", "rehab_physio", "rebook_2027"]) st.completeStep("the_comeback", s);
    assert.ok(st.isQuestDone("the_comeback"));
    assert.equal(st.feats().find((f) => f.name === "Achilles Reborn").unlocked, false, "still in the boot");
    st.setInjuryStage("recovered");
    assert.ok(st.feats().find((f) => f.name === "Achilles Reborn").unlocked);
  });

  test("healHp clamps to [0, MAX_STAT], persists, emits and returns the real gain", () => {
    const storage = memoryStorage();
    const st = rpgState(storage);
    st.load();
    st.setInjuryStage("boot");
    let emits = 0;
    st.onChange(() => emits++);
    assert.equal(st.healHp(35), 35);
    assert.equal(st.hp, MIN_HP + 35);
    assert.equal(emits, 1);
    assert.equal(JSON.parse(storage.getItem(STORAGE_KEY)).hp, MIN_HP + 35, "written to storage right away");
    assert.equal(st.dirty, false, "nothing left unsaved");
    assert.equal(st.healHp(1000), MAX_STAT - (MIN_HP + 35), "clamped at MAX_STAT");
    assert.equal(st.hp, MAX_STAT);
    emits = 0;
    for (const n of [5, 0, -20, NaN, Infinity, undefined, "10"]) assert.equal(st.healHp(n), 0, `healHp(${n})`);
    assert.equal(emits, 0, "a no-op heal never emits");
    assert.equal(st.hp, MAX_STAT);
  });

  test("main.js rests via healHp + recoverStamina (no raw state.data.hp writes)", () => {
    const rest = MAIN_SRC.slice(MAIN_SRC.indexOf("async function homeRecovery"), MAIN_SRC.indexOf("async function clinicVisit"));
    assert.match(rest, /state\.healHp\(REST_HP\)/);
    assert.match(rest, /state\.recoverStamina\(REST_STA\)/);
    assert.match(MAIN_SRC, /const REST_HP = 35;/);
    assert.match(MAIN_SRC, /const REST_STA = 20;/);
    assert.doesNotMatch(MAIN_SRC, /\.hp\s*=[^=]/, "main.js never assigns HP directly");
  });

  test("main.js story order: physio step before the stage flip; battleStart cue played once (by the duel)", () => {
    const clinic = MAIN_SRC.slice(MAIN_SRC.indexOf("async function clinicVisit"), MAIN_SRC.indexOf("async function terminalVisit"));
    assert.ok(clinic.indexOf("advanceQuest('the_comeback', 'rehab_physio')") < clinic.indexOf("state.setInjuryStage('recovered')"));
    const duelFn = MAIN_SRC.slice(MAIN_SRC.indexOf("async function achillesDuel"), MAIN_SRC.indexOf("const BUILDING_ACTIONS"));
    assert.doesNotMatch(duelFn, /audio\.play\('battleStart'\)/, "duel.run() owns the battleStart cue");
    const DUEL_SRC = readFileSync(join(ROOT, "js", "ui", "duel.js"), "utf8");
    assert.equal([...DUEL_SRC.matchAll(/audio\.play\('battleStart'\)/g)].length, 1);
    assert.match(duelFn, /state\.setInjuryStage\('boot'\)/);
    assert.match(duelFn, /engine\.teleport\(spot\.x, spot\.y, spot\.dir\)/);
  });

  test("'none' again (debug / new game) re-targets a tracked comeback", () => {
    const st = rpgState();
    st.load();
    st.setInjuryStage("boot");
    assert.equal(st.activeQuestId, "the_comeback");
    st.setInjuryStage("none");
    assert.notEqual(st.activeQuestId, "the_comeback");
    assert.equal(st.isQuestHidden("the_comeback"), true);
  });

  test("stage, steps and tracker survive save/load; bad or missing stages sanitize to 'none'", () => {
    const storage = memoryStorage();
    const a = rpgState(storage);
    a.load();
    a.setInjuryStage("boot");
    a.completeStep("the_comeback", "rehab_rest");
    a.healHp(35);
    a.save({ force: true });
    const b = rpgState(storage);
    b.load();
    assert.equal(b.injuryStage, "boot");
    assert.equal(b.isInjured, true);
    assert.equal(b.tripYear, "2027");
    assert.equal(b.hp, MIN_HP + 35);
    assert.ok(b.isStepDone("the_comeback", "rehab_rest"));
    assert.equal(b.activeQuestId, "the_comeback");
    b.setInjuryStage("recovered");
    const c = rpgState(storage);
    c.load();
    assert.equal(c.injuryStage, "recovered");

    for (const bad of ["zombie", 7, null, { stage: "boot" }, "BOOT"]) {
      const s2 = memoryStorage();
      s2.setItem(STORAGE_KEY, JSON.stringify({ injuryStage: bad, activeQuestId: "the_comeback", questSteps: { the_comeback: ["rehab_rest"] } }));
      const st = rpgState(s2);
      assert.doesNotThrow(() => st.load());
      assert.equal(st.injuryStage, "none", `stage ${JSON.stringify(bad)}`);
      assert.notEqual(st.activeQuestId, "the_comeback", "a hidden quest is never restored as tracked");
    }
  });

  test("a legacy save without injuryStage loads as 'none' with trip 2026", () => {
    const storage = memoryStorage();
    storage.setItem(STORAGE_KEY, JSON.stringify({ collected: ["ottawa"], xp: 120, settings: { muted: false } }));
    const st = rpgState(storage);
    st.load();
    assert.equal(st.injuryStage, "none");
    assert.equal(st.tripYear, "2026");
    assert.equal(st.isQuestHidden("the_comeback"), true);
    assert.equal(st.xp, 120);
  });
});

describe("achilles arc: candid XP can't be re-farmed (candidZones)", () => {
  test("deleting a candid postcard never makes its zone pay again", () => {
    let t = 1;
    const storage = memoryStorage();
    const st = rpgState(storage, { now: () => t++ });
    st.load();
    const first = st.savePhoto({ title: "Candid", zone: "OTTAWA" });
    assert.equal(first.xp, XP_REWARD.photoCandid);
    assert.ok(st.deletePhoto(first.photo.id));
    assert.equal(st.photos.length, 0);
    assert.equal(st.savePhoto({ title: "Again", zone: "OTTAWA" }).xp, 0, "no XP after delete");
    // …and across a reload
    st.save({ force: true });
    const b = rpgState(storage, { now: () => t++ });
    b.load();
    for (const p of [...b.photos]) b.deletePhoto(p.id);
    assert.equal(b.savePhoto({ title: "Reload", zone: "OTTAWA" }).xp, 0, "candidZones persist");
    assert.equal(b.savePhoto({ title: "New", zone: "PARIS" }).xp, XP_REWARD.photoCandid);
  });

  test("evicting a postcard past the 12-photo cap never makes its zone pay again", () => {
    let t = 1;
    const st = rpgState(memoryStorage(), { now: () => t++ });
    st.load();
    st.savePhoto({ title: "Ottawa", zone: "OTTAWA" });
    for (let i = 0; i < MAX_CANDID_PHOTOS; i++) st.savePhoto({ title: `z${i}`, zone: `Z${i}` });
    assert.ok(!st.photos.some((p) => p.zone === "OTTAWA"), "the Ottawa postcard was evicted");
    const xp0 = st.xp;
    assert.equal(st.savePhoto({ title: "Ottawa again", zone: "OTTAWA" }).xp, 0);
    assert.equal(st.xp, xp0);
  });

  test("old saves hydrate candidZones from their candid photos (spot shots don't count)", () => {
    let t = 1;
    const storage = memoryStorage();
    storage.setItem(STORAGE_KEY, JSON.stringify({ xp: 50 }));
    storage.setItem(PHOTOS_STORAGE_KEY, JSON.stringify([
      { id: "a", title: "Candid", zone: "PARIS" },
      { id: "b", title: "Eiffel", zone: "NICE", spotId: "photo_paris" },
    ]));
    const st = rpgState(storage, { now: () => t++ });
    st.load();
    assert.ok(st.data.candidZones.includes("PARIS"));
    assert.ok(!st.data.candidZones.includes("NICE"));
    assert.equal(st.savePhoto({ title: "x", zone: "PARIS" }).xp, 0, "already paid for PARIS");
    assert.equal(st.savePhoto({ title: "y", zone: "NICE" }).xp, XP_REWARD.photoCandid, "a spot shot never pre-pays candid XP");
  });

  test("tampered candidZones sanitize to unique strings", () => {
    const storage = memoryStorage();
    storage.setItem(STORAGE_KEY, JSON.stringify({ candidZones: ["OTTAWA", "OTTAWA", 4, null, "x".repeat(200)] }));
    const st = rpgState(storage);
    st.load();
    assert.deepEqual(st.data.candidZones, ["OTTAWA", "x".repeat(40)]);
  });
});

describe("achilles arc: engine walking-boot mechanics", () => {
  const ENGINE_SRC = readFileSync(join(ROOT, "js", "game", "engine.js"), "utf8");
  const ms = (name) => Number(ENGINE_SRC.match(new RegExp(`const ${name} = (\\d+);`))[1]);
  const WALK = ms("WALK_MS"), RUN = ms("RUN_MS"), BOOT = ms("BOOT_WALK_MS"), HINT = ms("BOOT_HINT_MS");

  // Two free, plain tiles in the Ottawa plaza to pace back and forth on
  const A = { x: world.spawn.x, y: world.spawn.y };
  const B = { x: A.x + 1, y: A.y };

  function drive({ injured, shift = false, autoRun = false, walkTo = null, ms: total = 600, holdKeys = true }) {
    const saved = {
      document: globalThis.document, raf: globalThis.requestAnimationFrame, caf: globalThis.cancelAnimationFrame,
      perf: Object.getOwnPropertyDescriptor(globalThis, "performance"),
    };
    let pending = null;
    let clock = 10_000;
    globalThis.document = { addEventListener() {}, visibilityState: "visible" };
    globalThis.requestAnimationFrame = (fn) => { pending = fn; return 1; };
    globalThis.cancelAnimationFrame = () => { pending = null; };
    Object.defineProperty(globalThis, "performance", { value: { now: () => clock }, configurable: true, writable: true });
    const log = { durs: [], drains: 0, recovers: 0, hints: 0 };
    const noop = () => {};
    let held = holdKeys && !walkTo ? { dir: "right", order: 1, heldMs: 500 } : null;
    try {
      const state = {
        data: { pos: { x: A.x, y: A.y, dir: "right" } },
        snappedPhotosSet: new Set(), collectedSet: new Set(),
        isInjured: injured,
        has: () => true, setting: (k) => (k === "autoRun" ? autoRun : false), setPos() {}, step() {},
        drainStamina: () => { log.drains++; return 50; },
        recoverStamina: () => { log.recovers++; return 50; },
      };
      const engine = createEngine({
        world, state,
        renderer: { follow: noop, render: noop, view: () => ({ x: 0, y: 0, w: 1, h: 1 }), night: 0 },
        particles: new Proxy({}, { get: () => noop }),
        input: { clear: noop, current: () => held, running: shift },
        audio: { play: noop },
        hooks: { bootRun: () => log.hints++ },
      });
      engine.start();
      if (walkTo) assert.ok(engine.walkTo(walkTo.x, walkTo.y), "route found");
      let t = 0;
      while (t < total) {
        t += 20; clock += 20;
        // Pace A ⇄ B: aim the held arrow from where the current step lands
        const p = engine.player;
        if (held) held = { ...held, dir: (p.moving ? p.toX : p.x) === A.x ? "right" : "left" };
        const fn = pending; pending = null; fn?.(clock);
        if (p.moving && p.t === 0) log.durs.push(p.dur);
        assert.ok(walkTo || [A.x, B.x].includes(p.x), "stays on the pacing tiles");
      }
      engine.stop();
      return log;
    } finally {
      globalThis.document = saved.document;
      globalThis.requestAnimationFrame = saved.raf;
      globalThis.cancelAnimationFrame = saved.caf;
      Object.defineProperty(globalThis, "performance", saved.perf);
    }
  }

  test("the pacing tiles are free plaza ground", () => {
    for (const p of [A, B]) {
      assert.ok(!world.isSolid(p.x, p.y));
      assert.equal(world.entityAt(p.x, p.y), null);
      assert.notEqual(world.groundAt(p.x, p.y), G.TALL);
    }
    assert.ok(BOOT > WALK && WALK > RUN, "boot pace is the slowest");
  });

  test("control: healthy + Shift runs fast and drains stamina", () => {
    const log = drive({ injured: false, shift: true });
    assert.ok(log.durs.length >= 2);
    assert.ok(log.durs.every((d) => d === RUN), `durs ${log.durs}`);
    assert.ok(log.drains >= 2);
    assert.equal(log.hints, 0);
  });

  test("in the boot, Shift never runs: every step is BOOT_WALK_MS and stamina never drains", () => {
    const log = drive({ injured: true, shift: true });
    assert.ok(log.durs.length >= 2);
    assert.ok(log.durs.every((d) => d === BOOT), `durs ${log.durs}`);
    assert.equal(log.drains, 0, "no stamina drain in the boot");
    assert.ok(log.recovers > 0, "stamina still recovers while walking");
  });

  test("in the boot, a long click-to-walk route never jogs", () => {
    const goal = { x: world.clinicSpawn.x, y: world.clinicSpawn.y }; // home plaza → clinic
    const route = findPath(world, A.x, A.y, goal.x, goal.y);
    assert.ok(route && route.length > 7, "a long route");
    const healthy = drive({ injured: false, walkTo: goal });
    assert.equal(healthy.durs[0], RUN, "healthy long routes jog for free");
    assert.equal(healthy.drains, 0, "…without stamina cost");
    const booted = drive({ injured: true, walkTo: goal });
    assert.ok(booted.durs.length >= 2);
    assert.ok(booted.durs.every((d) => d === BOOT), `durs ${booted.durs}`);
    assert.equal(booted.hints, 0, "walking never nags");
  });

  test("bootRun is throttled: Shift hints every BOOT_HINT_MS, auto-run hints once per boot", () => {
    const span = Math.round(HINT * 2.5);
    const shiftLog = drive({ injured: true, shift: true, ms: span });
    assert.ok(shiftLog.durs.length > 10, "many steps taken");
    assert.equal(shiftLog.hints, 3, `Shift held for ${span}ms → a hint at 0, ${HINT}+ and ${2 * HINT}+ ms`);
    const autoLog = drive({ injured: true, autoRun: true, ms: span });
    assert.ok(autoLog.durs.length > 10);
    assert.ok(autoLog.durs.every((d) => d === BOOT));
    assert.equal(autoLog.hints, 1, "auto-run: a single hint");
    const walkLog = drive({ injured: true, ms: span });
    assert.equal(walkLog.hints, 0, "plain walking never hints");
  });
});

describe("achilles arc: audio, page shell & UI wiring", () => {
  const html = readFileSync(join(ROOT, "index.html"), "utf8");
  const AUDIO_SRC = readFileSync(join(ROOT, "js", "game", "audio.js"), "utf8");
  const DUEL_SRC = readFileSync(join(ROOT, "js", "ui", "duel.js"), "utf8");
  const MENU_SRC = readFileSync(join(ROOT, "js", "ui", "menu.js"), "utf8");
  const NEW_SFX = ["battleStart", "hit", "critHit", "faint", "heal"];

  test("the new SFX exist in the synth and are all played somewhere", () => {
    for (const n of NEW_SFX) assert.match(AUDIO_SRC, new RegExp(`\\n\\s+${n}: \\(\\) =>`), `audio has no '${n}'`);
    const played = MAIN_SRC + DUEL_SRC;
    for (const n of NEW_SFX) assert.match(played, new RegExp(`audio\\.play\\('${n}'\\)`), `'${n}' is never played`);
  });

  test("the new SFX play through a real (fake) AudioContext without throwing", async () => {
    const saved = { window: globalThis.window, document: globalThis.document };
    const param = () => ({ value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, cancelScheduledValues() {}, setTargetAtTime() {} });
    const node = (extra = {}) => ({ connect(n) { return n; }, disconnect() {}, ...extra });
    let made = 0;
    class Ctx {
      constructor() { this.state = "suspended"; this.currentTime = 0; this.sampleRate = 8000; this.destination = node(); }
      createGain() { made++; return node({ gain: param() }); }
      createOscillator() { made++; return node({ type: "", frequency: param(), detune: param(), start() {}, stop() {} }); }
      createBiquadFilter() { return node({ type: "", frequency: param(), Q: param() }); }
      createBufferSource() { made++; return node({ buffer: null, start() {}, stop() {}, playbackRate: param() }); }
      createBuffer(_c, len) { const d = new Float32Array(len); return { getChannelData: () => d }; }
      resume() { this.state = "running"; return Promise.resolve(); }
      suspend() { this.state = "suspended"; return Promise.resolve(); }
    }
    globalThis.window = { AudioContext: Ctx };
    globalThis.document = { visibilityState: "visible", addEventListener() {} };
    let audio;
    try {
      ({ audio } = await import(new URL("../public/travels/js/game/audio.js?achilles-sfx", import.meta.url).href));
      audio.setMusicEnabled?.(false);
      audio.unlock();
      await new Promise((r) => setTimeout(r, 0));
      for (const n of NEW_SFX) {
        const before = made;
        assert.doesNotThrow(() => audio.play(n), n);
        assert.ok(made > before, `'${n}' builds audio nodes`);
      }
    } finally {
      audio?.setMusicEnabled?.(false);
      await new Promise((r) => setTimeout(r, 50));
      globalThis.window = saved.window;
      globalThis.document = saved.document;
    }
  });

  test("#duel and #pill-status exist; the BOOT pill starts hidden", () => {
    assert.match(html, /id="duel"/);
    assert.match(html, /<span id="pill-status" class="pill-status px" hidden>BOOT<\/span>/);
    assert.match(MAIN_SRC, /\$\('#duel'\)/);
    assert.match(MAIN_SRC, /pillStatus\.hidden = !injured/);
    assert.match(MAIN_SRC, /const injured = !!state\.isInjured;/, "the pill only follows the walking boot");
  });

  test("duel.js builds its DOM safely (no innerHTML) and the arc never adds a second rAF loop", () => {
    const code = DUEL_SRC.replace(/\/\/.*$/gm, "");
    assert.doesNotMatch(code, /\.(innerHTML|outerHTML)\b|insertAdjacentHTML|document\.write/);
    assert.doesNotMatch(DUEL_SRC, /requestAnimationFrame\([a-zA-Z_$][\w$]*\)/);
    assert.doesNotMatch(DUEL_SRC, /setInterval\(/);
  });

  test("menu and main.js gate the cyan stickers the same way", () => {
    // Locked from the duel until the 2027 rebooking, in both the Stickerdex and the overworld
    assert.match(MENU_SRC, /const plannedLocked = \(state\) => !!state\.injuryStage && state\.injuryStage !== 'none' && \(!!state\.isInjured \|\| !isRebooked\(state\)\);/);
    assert.match(MENU_SRC, /isStepDone\?\.\('the_comeback', 'rebook_2027'\)/);
    assert.match(MAIN_SRC, /if \(state\.injuryStage === 'boot' \|\| !state\.isStepDone\('the_comeback', 'rebook_2027'\)\) \{/);
    assert.match(MENU_SRC, /const visibleQuests = \(state, list\) => list\.filter\(\(q\) => !state\.isQuestHidden\?\.\(q\.id\)\);/);
  });
});

// ═══════════════════════════════════════════════
// Wave 3C review fixes: boot stamina cap, spoiler-free
// feats, honest 2027 copy, legacy-save duel, duel polish
// ═══════════════════════════════════════════════
describe("achilles arc: review fixes", () => {
  const DUEL_SRC = readFileSync(join(ROOT, "js", "ui", "duel.js"), "utf8");
  const MENU_SRC = readFileSync(join(ROOT, "js", "ui", "menu.js"), "utf8");
  const MODAL_SRC = readFileSync(join(ROOT, "js", "ui", "stickerModal.js"), "utf8");
  const STATE_SRC = readFileSync(join(ROOT, "js", "game", "state.js"), "utf8");
  const GAME_CSS = readFileSync(join(ROOT, "css", "game.css"), "utf8");
  const MENU_CSS = readFileSync(join(ROOT, "css", "menu.css"), "utf8");
  const slice = (from, to) => {
    const a = MAIN_SRC.indexOf(from), b = MAIN_SRC.indexOf(to, a + 1);
    assert.ok(a >= 0 && b > a, `main.js slice ${from} → ${to}`);
    return MAIN_SRC.slice(a, b);
  };
  // The real lines2027 / redate2027 / RECOVERY_CHEER from main.js, run against a fake state
  const NPC_SRC = slice("const RECOVERY_CHEER = {", "function npcLines(");
  const npcHelpers = (fake) => new Function("state", `${NPC_SRC}\nreturn { lines2027, redate2027, RECOVERY_CHEER };`)(fake);
  const planned = stickers.filter((s) => s.status === "planned");

  test("Achilles Reborn is hidden at 'none' and visible (locked) from the duel on", () => {
    const st = rpgState();
    st.load();
    assert.ok(!st.feats().some((f) => f.name === "Achilles Reborn"));
    assert.ok(!st.feats().some((f) => /🦿/.test(f.icon)), "no prosthetic-leg icon");
    st.setInjuryStage("boot");
    const f = st.feats().find((x) => x.name === "Achilles Reborn");
    assert.ok(f, "visible once injured");
    assert.equal(f.unlocked, false);
    assert.equal(f.icon, "🩹");
    st.setInjuryStage("recovered");
    assert.ok(st.feats().some((x) => x.name === "Achilles Reborn"));
  });

  test("BOOT_MAX_STAMINA is a real cap for maxStamina, recoverStamina, useItem and restoreAll", () => {
    const st = rpgState();
    st.load();
    st.setInjuryStage("boot");
    assert.equal(st.maxStamina, BOOT_MAX_STAMINA);
    assert.equal(st.stamina, BOOT_MAX_STAMINA);
    assert.equal(st.recoverStamina(50), 0, "already at the boot cap");
    st.drainStamina(30);
    assert.equal(st.recoverStamina(1e6), 30, "returns the real gain");
    assert.equal(st.stamina, BOOT_MAX_STAMINA, "never above the boot cap");

    // useItem: a stamina snack only fills up to the cap
    const snack = consumables.find((i) => (i.stamina || 0) > 0);
    assert.ok(snack, "a stamina consumable exists");
    st.drainStamina(BOOT_MAX_STAMINA - 5);
    if (st.bagCount(snack.id) <= 0) st.addItem(snack.id, 1);
    const r = st.useItem(snack.id);
    assert.ok(r.ok);
    assert.equal(r.staminaDelta, Math.min(snack.stamina, BOOT_MAX_STAMINA - 5));
    assert.ok(st.stamina <= BOOT_MAX_STAMINA);

    // restoreAll: full HP, stamina only to the boot cap
    st.drainStamina(100);
    st.restoreAll();
    assert.deepEqual([st.hp, st.stamina], [MAX_STAT, BOOT_MAX_STAMINA]);

    // Dr. Sami takes the boot off → back to 100/100
    st.setInjuryStage("recovered");
    assert.equal(st.maxStamina, MAX_STAT);
    assert.equal(st.stamina, MAX_STAT);
    st.drainStamina(80);
    assert.equal(st.recoverStamina(1e6), 80);
    assert.equal(st.stamina, MAX_STAT);
  });

  test("a stamina-full item is refused (not wasted) at the boot cap", () => {
    const st = rpgState();
    st.load();
    st.setInjuryStage("boot");
    st.restoreAll();
    const staOnly = consumables.find((i) => (i.stamina || 0) > 0 && !(i.hp > 0));
    if (!staOnly) return;
    if (st.bagCount(staOnly.id) <= 0) st.addItem(staOnly.id, 1);
    const before = st.bagCount(staOnly.id);
    const r = st.useItem(staOnly.id);
    assert.equal(r.ok, false);
    assert.equal(r.reason, "full");
    assert.equal(st.bagCount(staOnly.id), before);
  });

  test("a save loaded in the boot is clamped to BOOT_MAX_STAMINA", () => {
    const storage = memoryStorage();
    storage.setItem(STORAGE_KEY, JSON.stringify({ injuryStage: "boot", stamina: 95, hp: 50 }));
    const st = rpgState(storage);
    st.load();
    assert.equal(st.stamina, BOOT_MAX_STAMINA);
    assert.equal(st.maxStamina, BOOT_MAX_STAMINA);
    assert.match(STATE_SRC, /const staCap = \(\) => \(data\.injuryStage === 'boot' \? BOOT_MAX_STAMINA : MAX_STAT\);/);
  });

  test("homeRecovery's toast reports only the real HP / STA gains", () => {
    const rest = slice("async function homeRecovery", "async function clinicVisit");
    assert.match(rest, /const staGain = Math\.round\(state\.recoverStamina\(REST_STA\)\);/);
    assert.match(rest, /const hpGain = Math\.round\(state\.healHp\(REST_HP\)\);/);
    assert.doesNotMatch(rest, /\+\$\{REST_HP\}|\+\$\{REST_STA\}/, "never the nominal amounts");
  });

  test("lines2027: re-dated from the duel on, but the recovery cheer waits for 'recovered'", () => {
    const fake = { tripYear: "2026", injuryStage: "none" };
    const { lines2027, RECOVERY_CHEER } = npcHelpers(fake);
    const npc = { id: "paris_barista" };
    const lines = ["Summer 2026, you say?"];
    assert.deepEqual(lines2027(npc, lines), lines, "untouched before the duel");

    Object.assign(fake, { tripYear: "2027", injuryStage: "boot" });
    assert.deepEqual(lines2027(npc, lines), ["Summer 2027, you say?"], "re-dated, but no 'healed' cheer in the boot");
    assert.deepEqual(lines2027({ id: "random" }, ["See you in 2026"]), ["See you in 2027"]);

    fake.injuryStage = "recovered";
    assert.deepEqual(lines2027(npc, lines), ["Summer 2027, you say?", RECOVERY_CHEER.paris_barista]);
    assert.deepEqual(lines2027({ id: "random" }, ["hi"]), ["hi"], "no cheer for NPCs without one");
  });

  test("hooks.building re-dates every 2026 landmark to 2027 after the duel", () => {
    const fake = { tripYear: "2027", injuryStage: "boot" };
    const { redate2027 } = npcHelpers(fake);
    const dated = world.buildings.filter((b) => /2026/.test(b.info || "") && !b.action?.startsWith("terminal"));
    const names = dated.map((b) => b.name);
    for (const n of ["Eiffel Tower", "Boulangerie", "Alpine Chalet", "Lakeside Villa", "Duomo", "Hassan Tower"]) assert.ok(names.includes(n), `${n} mentions 2026`);
    for (const b of dated) {
      const info = redate2027(b.info);
      assert.doesNotMatch(info, /2026/, b.name);
      assert.match(info, /2027/, b.name);
    }
    fake.tripYear = "2026";
    assert.equal(redate2027("Summer 2026"), "Summer 2026", "untouched before the duel");
    const bld = slice("async building(raw)", "async ferry(");
    assert.match(bld, /state\.tripYear === '2027'/);
    assert.match(bld, /info: redate2027\(raw\.info\)/);
    assert.match(bld, /await action\(b, name\)/, "actions (e.g. the Boulangerie) get the re-dated building");
  });

  test("a legacy save with all 7 planned stickers can still board into the duel at the Air Terminal", async () => {
    // A pre-arc save: every sticker collected, no injuryStage field at all
    const storage = memoryStorage();
    storage.setItem(STORAGE_KEY, JSON.stringify({ collected: stickers.map((s) => s.id), introSeen: true }));
    const st = rpgState(storage);
    st.load();
    assert.equal(st.injuryStage, "none");
    assert.equal(planned.length, 7);
    assert.ok(planned.every((s) => st.has(s.id)));

    const SRC = slice("async function terminalVisit", "/** Act 1");
    const run = async (state, answer) => {
      const log = { duel: [], asked: [], said: [] };
      const dialogue = {
        say: async (m) => { log.said.push(m); },
        ask: async (m, opts) => { log.asked.push([m, opts]); return answer; },
      };
      const achillesDuel = async (s) => { log.duel.push(s.city); };
      const noop = () => {};
      const terminalVisit = new Function("state", "stickers", "dialogue", "achillesDuel", "audio", "playerTop", "particles", "advanceQuest", "menu",
        `${SRC}\nreturn terminalVisit;`)(state, stickers, dialogue, achillesDuel, { play: noop }, () => ({ x: 0, y: 0 }), { confetti: noop }, noop, { refresh: noop });
      await terminalVisit({ info: "Departures board", info2027: "2027 board" }, "OTTAWA AIR TERMINAL");
      return log;
    };
    const yes = await run(st, 0);
    assert.deepEqual(yes.asked.map(([m, o]) => [m, o]), [["Board the Summer 2026 Grand Continental departure?", ["BOARD FLIGHT", "NOT YET"]]]);
    assert.deepEqual(yes.duel, ["Paris"], "RIVAL FATE ambushes the Paris departure");
    const no = await run(st, 1);
    assert.deepEqual(no.duel, [], "NOT YET keeps the save untouched");

    // A normal pre-duel save (cyan stickers still out there) just reads the board
    const fresh = rpgState();
    fresh.load();
    const normal = await run(fresh, 0);
    assert.deepEqual([normal.asked.length, normal.duel.length], [0, 0]);

    // After rebooking, the celebration counts what is really left
    assert.match(SRC, /const left = stickers\.filter\(\(s\) => s\.status === 'planned' && !state\.has\(s\.id\)\)\.length;/);
    assert.doesNotMatch(SRC, /All 7 cyan/);
  });

  test("the legacy duel can still reach Achilles Reborn", () => {
    const storage = memoryStorage();
    storage.setItem(STORAGE_KEY, JSON.stringify({ collected: stickers.map((s) => s.id) }));
    const st = rpgState(storage);
    st.load();
    st.setInjuryStage("boot");
    st.completeStep("the_comeback", "rehab_rest");
    st.completeStep("the_comeback", "rehab_physio");
    st.setInjuryStage("recovered");
    const done = st.completeStep("the_comeback", "rebook_2027");
    assert.ok(done.questCompleted);
    assert.ok(st.feats().find((f) => f.name === "Achilles Reborn").unlocked);
  });

  test("sticker memories never say 'Rebooked' before the rebooking", () => {
    const paris = planned.find((s) => s.id === "paris");
    assert.equal(stickerMemory(paris, { tripYear: "2026" }), paris.memory);
    const pending = stickerMemory(paris, { tripYear: "2027", rebooked: false });
    assert.doesNotMatch(pending, /Rebooked|2026/);
    assert.match(pending, /Postponed to Summer 2027 \(pending rebook\)/);
    assert.equal(stickerMemory(paris, { tripYear: "2027", rebooked: true }), paris.memory2027);
    for (const s of planned) assert.doesNotMatch(stickerMemory(s, { tripYear: "2027" }), /2026|Rebooked/, s.city);
    const visited = stickers.find((s) => s.status === "visited");
    assert.equal(stickerMemory(visited, { tripYear: "2027", rebooked: true }), visited.memory);
    assert.deepEqual([plannedTag("2026", false), plannedTag("2027", false), plannedTag("2027", true)], ["UPCOMING 2026", "POSTPONED 2027", "PLANNED 2027"]);
    // Both the Stickerdex and the sticker card use the shared helper + the rebook flag
    assert.match(MENU_SRC, /stickerMemory\(s, \{ tripYear: yr, rebooked \}\)/);
    assert.match(MODAL_SRC, /stickerMemory\(sticker, \{ tripYear: year, rebooked \}\)/);
    assert.equal([...MAIN_SRC.matchAll(/stickerModal\.show\([^)]*rebooked: state\.isStepDone\('the_comeback', 'rebook_2027'\)/g)].length, 2);
    assert.match(MENU_SRC, /isRebooked\(state\) \? '☆ RESCHEDULED · 2027' : '☆ POSTPONED · 2027'/);
  });

  test("respectful icons: no prosthetic leg, no 'Titanium Grit'", () => {
    for (const [n, src] of [["main", MAIN_SRC], ["menu", MENU_SRC], ["state", STATE_SRC]]) {
      assert.doesNotMatch(src, /🦿/, n);
      assert.doesNotMatch(src, /Titanium/, n);
    }
    assert.match(MENU_SRC, /emoji: '🥾', name: 'Walking Boot'/);
    assert.match(MENU_SRC, /emoji: '🩹', name: 'Achilles Grit'/);
    assert.match(MAIN_SRC, /showToast\('🩹', BOOT_RUN_HINT/);
  });

  test("Dr. Sami: a crisp 3-line wake-up, then one-line reminders until the rebooking", () => {
    const sami = world.npcs.find((n) => n.id === "physio");
    assert.equal(sami.bootLines.length, 3);
    assert.ok(sami.recoveredLines.length >= 1);
    const duelFn = slice("async function achillesDuel", "const BUILDING_ACTIONS");
    assert.match(duelFn, /sami\?\.bootLines/);
    const lines = slice("case 'physio':", "case 'prof':");
    assert.match(lines, /isStepDone\('the_comeback', 'rebook_2027'\)\s*\? npc\.recoveredLines/);
    assert.match(lines, /Head to the (Ottawa )?Air Terminal to rebook 2027!/);
    assert.doesNotMatch(lines, /npc\.bootLines/, "the long talk plays once, at the wake-up");
  });

  test("city lists name all seven 2027 stops", () => {
    const terminal = world.buildings.find((b) => b.action === "terminal");
    const grand = config.quests.find((q) => q.rescheduledNarrative);
    for (const city of ["Paris", "Milan", "Lake Como", "La Spezia", "Interlaken", "Lucerne", "Rabat"]) {
      assert.match(terminal.info2027, new RegExp(city.toUpperCase()), `terminal: ${city}`);
      assert.match(grand.rescheduledNarrative, new RegExp(city), `narrative: ${city}`);
    }
  });

  test("duel: two-frame RIVAL FATE + back-facing Youssef", () => {
    const duelFn = slice("async function achillesDuel", "const BUILDING_ACTIONS");
    assert.match(duelFn, /rivalCanvas: \[makeRivalSprite\(0\), makeRivalSprite\(1\)\]/);
    assert.match(MAIN_SRC, /const makePlayerDuelCanvas = \(\) => playerFrameCanvas\(playerSheet, 1\);/);
    assert.match(MAIN_SRC, /drawImage\(sheet, 0, row \* CHAR_H, CHAR_W, CHAR_H/);
    assert.match(DUEL_SRC, /Array\.isArray\(rivalCanvas\)/);
    assert.match(DUEL_SRC, /const FRAME_MS = 400;/);
    assert.match(DUEL_SRC, /reducedMotion\(\)/);
    assert.match(DUEL_SRC, /later\(tick, FRAME_MS\)/, "timers live in the cancellable set");
  });

  test("duel a11y & keys: live region inside the modal, Escape never commits a move", () => {
    assert.doesNotMatch(DUEL_SRC, /'Backspace'/);
    assert.match(DUEL_SRC, /const KEY_CANCEL = \['Escape', 'KeyX'\];/);
    assert.match(DUEL_SRC, /screen\.append\(live\)/);
    assert.doesNotMatch(DUEL_SRC, /root\.parentNode \|\| document\.body\)\.append\(live\)/);
    assert.doesNotMatch(DUEL_SRC, /Choose a move:/, "no duplicate announcement on pick");
    assert.match(DUEL_SRC, /if \(b\.active !== b\.cautious\) moveCursor\(b\.cautious\);\s*else pickNow\(b\.cautious\);/);
  });

  test("CSS polish: the duel scrolls on short viewports; no dead .recovering rule", () => {
    assert.match(GAME_CSS, /\.duel-screen \{[^}]*margin: auto;/);
    assert.doesNotMatch(MENU_CSS, /\.tc-status\.recovering/);
  });
});
