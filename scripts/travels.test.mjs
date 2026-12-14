// Unit tests for the /travels overworld (public/travels).
// Run: node --test scripts/travels.test.mjs
import assert from "node:assert/strict";
import { test, describe } from "node:test";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

import config from "../public/travels/data/config.js";
import { buildWorld, floodFrom, canReachOrFace, STICKER_SPOTS, WORLD_W, WORLD_H, CLINIC_SPAWN } from "../public/travels/js/game/world.js";
import { G, groundSolid } from "../public/travels/js/game/tiles.js";
import { createWalker, LEGACY_KIT } from "../public/travels/js/game/abilities.js";
import { LEGACY_SEALED } from "../public/travels/js/game/story.js";
import { findPath } from "../public/travels/js/game/pathfinding.js";
import { buildStickers, stickerId, stickerMemory, plannedTag } from "../public/travels/js/game/stickers.js";
import {
  createGameState, levelForXp, xpToNext, XP_REWARD, STORAGE_KEY, PHOTOS_STORAGE_KEY,
  DEFAULT_TITLE, MAX_STAT, MAX_ITEM, MAX_CANDID_PHOTOS, MIN_HP, INJURY_STAGES, BOOT_MAX_STAMINA,
} from "../public/travels/js/game/state.js";
import { isInteractive, createEngine } from "../public/travels/js/game/engine.js";
import { plural, nearestFly, haversineKm } from "../public/travels/js/ui/menu.js";
import { buildLoadout, getNextCampaignStep, describeDirection, mainArcs, grandArc, focusArc } from "../public/travels/js/game/combat.js";

const ROOT = join(import.meta.dirname, "..", "public", "travels");
const world = buildWorld();
const stickers = buildStickers(config.magnets);
// Phase 1: fly-anywhere is gone and gates need abilities, so "reachable"
// means reachable on foot / pier with what the current game hands out — the
// legacy kit (flash · fly · ferry pass), New York still sealed.
const walker = createWalker(world, { has: (a) => LEGACY_KIT.includes(a), canEnter: (r) => !LEGACY_SEALED.includes(r) });
const seen = floodFrom(world, world.spawn.x, world.spawn.y, walker.isSolid);
const canFace = (x, y) => canReachOrFace(world, seen, x, y, walker.isSolid);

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
    assert.ok(!walker.isSolid(step.x, step.y), `path crosses solid tile ${step.x},${step.y}`);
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
    for (const n of world.npcs) assert.ok(canFace(n.x, n.y), `NPC ${n.id} unreachable`);
    // Phase 4a: New York's own signs stand inside the region, sealed in legacy mode
    for (const s of world.signs.filter((x) => world.regionAt(x.x, x.y) !== "newyork")) assert.ok(canFace(s.x, s.y), `sign ${s.title} unreachable`);
    for (const f of world.ferries) assert.ok(canFace(f.x, f.y), "ferry unreachable");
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
    const path = findPath(walker, halifax.x, halifax.y, port.x, port.y);
    assert.ok(path, "no walking route across the Atlantic");
    // …but only with the ferry pass (or a board to paddle round the harbour turnstile)
    const noPass = createWalker(world, { has: (a) => a !== "ferry_pass" && a !== "surf", canEnter: () => true });
    assert.equal(findPath(noPass, halifax.x, halifax.y, port.x, port.y, { maxNodes: 60000 }), null, "the pier needs the ferry pass");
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
    const path = findPath(walker, world.spawn.x, world.spawn.y, larache.x, larache.y);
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

  test("region completion bonus fires exactly once, then Full Fridge", () => {
    const st = newState();
    const morocco = stickers.filter((s) => s.region === "AFRICA");
    assert.equal(st.collect(morocco[0].id).regionCompleted, null);
    const done = st.collect(morocco[1].id);
    assert.equal(done.regionCompleted, "AFRICA");
    assert.equal(done.xp, XP_REWARD.planned + XP_REWARD.region);
    assert.deepEqual(st.regionProgress("AFRICA"), { have: 2, total: 2 });
    for (const s of stickers) st.collect(s.id);
    assert.equal(st.collectedCount, 22);
    assert.ok(st.feats().find((f) => f.name === "Full Fridge").unlocked);
    assert.ok(st.feats().find((f) => f.name === "Canada Complete").unlocked);
    assert.deepEqual(st.statusProgress("visited"), { have: 15, total: 15 });
  });

  test("a save made before the Fridge rename still shows the full-fridge feat", () => {
    // Feats are worked out from the save's collected ids, never stored by name,
    // so a save written while the feat was called "Stickerdex Master" loads straight into "Full Fridge".
    const storage = memoryStorage();
    const st = newState(storage);
    for (const s of stickers) st.collect(s.id);
    st.save({ force: true });
    const saved = [...storage.dump().values()].join("\n");
    assert.ok(saved.length > 0, "something was saved");
    assert.ok(!saved.includes("Stickerdex") && !saved.includes("Full Fridge"), "no feat name is written into the save");
    const reloaded = newState(storage);
    assert.equal(reloaded.load(), true);
    assert.equal(reloaded.collectedCount, 22);
    const feat = reloaded.feats().find((f) => f.name === "Full Fridge");
    assert.ok(feat?.unlocked, "the old save shows Full Fridge, unlocked");
    assert.ok(!reloaded.feats().some((f) => /Stickerdex/.test(f.name)), "no feat keeps the old name");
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
    a.setPos(116, 66, "left");
    a.discover("NICE");
    a.save();
    const b = newState(storage);
    assert.equal(b.load(), true);
    assert.ok(b.has("nice"));
    assert.deepEqual(b.data.pos, { x: 116, y: 66, dir: "left" });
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
  test("self-hosts its OFL fonts (no external font host), never CSS @import", () => {
    assert.doesNotMatch(html, /fonts\.googleapis\.com|fonts\.gstatic\.com/);
    const tokens = readFileSync(join(ROOT, "css", "tokens.css"), "utf8");
    assert.match(tokens, /@font-face \{\s*font-family: 'Nunito Sans';[\s\S]*?NunitoSans-var\.woff2/);
    assert.match(tokens, /@font-face \{\s*font-family: 'Noto Naskh Arabic';[\s\S]*?NotoNaskhArabic-var\.woff2/);
    for (const f of ["NunitoSans-var.woff2", "NotoNaskhArabic-var.woff2", "OFL-NunitoSans.txt", "OFL-NotoNaskhArabic.txt"]) {
      assert.ok(readdirSync(join(ROOT, "assets", "fonts")).includes(f), `assets/fonts/${f}`);
    }
    for (const css of ["tokens.css", "game.css", "menu.css", "overlays.css"]) assert.doesNotMatch(readFileSync(join(ROOT, "css", css), "utf8"), /Press Start 2P/);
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
  test("sound, music, camera & theme buttons use original 24-grid SVG icons, not emoji", () => {
    const icons = { "btn-sound": 2, "btn-music": 2, "btn-theme": 2, "btn-camera": 1 };
    for (const [id, n] of Object.entries(icons)) {
      const m = html.match(new RegExp(`<button id="${id}"[\\s\\S]*?</button>`));
      assert.ok(m, id);
      assert.doesNotMatch(m[0], /🔊|🔇|🌙|☀|📷|🎵|♪/u, `${id} still uses emoji`);
      const svgs = m[0].match(/<svg [^>]*>/g) || [];
      assert.equal(svgs.length, n, `${id} has ${n} state icon(s)`);
      for (const svg of svgs) {
        assert.match(svg, /viewBox="0 0 24 24"/, `${id} svg is on the 24 grid`);
        assert.match(svg, /stroke="currentColor"|fill="currentColor"/, `${id} svg follows the theme colour`);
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
    assert.match(engine, /collected: stickersOn\(\) \? state\.collectedSet : ALL_COLLECTED/);
  });
  test("one render loop: no per-frame Set allocations or a second rAF loop", () => {
    const main = readFileSync(join(ROOT, "js", "main.js"), "utf8");
    const engine = readFileSync(join(ROOT, "js", "game", "engine.js"), "utf8");
    for (const src of [main, engine]) assert.doesNotMatch(src, /new Set\(state\.data\.collected\)/);
    assert.doesNotMatch(main, /requestAnimationFrame\(minimapLoop\)/);
    assert.match(main, /createEngine\(\{[^}]*onFrame/);
    assert.match(engine, /onFrame\?\.\(/);
  });
  test("the debug handle is only exposed with ?debug (or a ?warp debug save)", () => {
    const main = readFileSync(join(ROOT, "js", "main.js"), "utf8");
    const i = main.indexOf("'__travels'");
    assert.ok(i > 0);
    assert.match(main, /const params = new URLSearchParams\(window\.location\.search\);/);
    assert.match(main.slice(Math.max(0, i - 260), i), /if \(params\.has\('debug'\) \|\| warpId\)/);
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
    // Stand on the Paris spot facing the Eiffel Tower (looked up, never hardcoded)
    const paris = world.photoSpots.find((p) => p.id === "photo_paris");
    const state = {
      data: { pos: { x: paris.x, y: paris.y, dir: paris.dir } },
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
        assert.ok(canFace(b.x + Math.floor(b.w / 2), b.y + b.h - 1), `${b.name} can't be faced`);
      }
      if (n) {
        assert.equal(n.questId, q.id, `${n.id} advances the wrong quest`);
        assert.ok(canFace(n.x, n.y), `${n.id} can't be faced`);
      }
      const auto = AUTO_STEPS.includes(st.id);
      if (auto) assert.match(MAIN_SRC, new RegExp(`advanceQuest\\('${q.id}', '${st.id}'`), `${st.id} milestone missing in main.js`);
      const cb = q.id === "the_comeback" ? COMEBACK.get(st.id) : null;
      if (cb) {
        assert.ok(canFace(cb.x + Math.floor(cb.w / 2), cb.y + cb.h - 1), `${cb.name} can't be faced`);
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
      // the score's other nodes (room, echo, limiter, pan, organ / reed waves)
      createConvolver() { return node({ buffer: null, normalize: true }); }
      createDelay() { return node({ delayTime: param() }); }
      createDynamicsCompressor() { return node({ threshold: param(), knee: param(), ratio: param(), attack: param(), release: param() }); }
      createStereoPanner() { return node({ pan: param() }); }
      createPeriodicWave() { return {}; }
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
      const musicOut = log.gains.find((g) => g.to === master);
      assert.ok(musicOut, "the score feeds the master bus");
      const duck = log.gains.find((g) => g.to === musicOut);
      assert.ok(duck, "through one duck gain");
      const buses = () => log.gains.filter((g) => g.to === duck);
      assert.equal(buses().length, 1, "one music bus (run) while playing");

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
    assert.ok(canFace(door.x, door.y), "clinic door can be faced");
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
    // Phase 4b: physio raises the boot's cap (story flag c6:cap, never under BOOT_MAX_STAMINA)
    assert.match(STATE_SRC, /const staCap = \(\) => \(data\.injuryStage === 'boot' \? Math\.min\(MAX_STAT, bootStaminaCap\(data\.story\?\.flags\)\) : MAX_STAT\);/);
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
    const run = async (state, answer, story = { legacy: true }) => {
      const log = { duel: [], asked: [], said: [] };
      const dialogue = {
        say: async (m) => { log.said.push(m); },
        ask: async (m, opts) => { log.asked.push([m, opts]); return answer; },
      };
      const achillesDuel = async (s) => { log.duel.push(s.city); };
      const noop = () => {};
      const terminalVisit = new Function("state", "stickers", "dialogue", "achillesDuel", "audio", "playerTop", "particles", "advanceQuest", "menu", "story",
        `${SRC}\nreturn terminalVisit;`)(state, stickers, dialogue, achillesDuel, { play: noop }, () => ({ x: 0, y: 0 }), { confetti: noop }, noop, { refresh: noop }, story);
      await terminalVisit({ info: "Departures board", info2027: "2027 board" }, "OTTAWA AIR TERMINAL");
      return log;
    };
    const yes = await run(st, 0);
    assert.deepEqual(yes.asked.map(([m, o]) => [m, o]), [["Board the Summer 2026 Grand Continental departure?", ["BOARD FLIGHT", "NOT YET"]]]);
    assert.deepEqual(yes.duel, ["Paris"], "RIVAL FATE ambushes the Paris departure");
    const no = await run(st, 1);
    assert.deepEqual(no.duel, [], "NOT YET keeps the save untouched");
    // Phase 4a: in story mode RIVAL FATE waits for Chapter 5's dark court, never the terminal
    const storyMode = await run(st, 0, { legacy: false });
    assert.deepEqual([storyMode.asked.length, storyMode.duel.length], [0, 0], "the story never boards into the old duel");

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
    // the menu preview and the collect fanfare (the fridge shows its own detail since the HD redraw)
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

// ═══════════════════════════════════════════════
// PLAYABLE ARCS, ADAPTIVE BATTLES & REALISTIC WORLD
// ═══════════════════════════════════════════════

const ARC_IDS = ["pacific", "atlantic", "med"];
const PERMS = [
  ["pacific", "atlantic", "med"], ["pacific", "med", "atlantic"],
  ["atlantic", "pacific", "med"], ["atlantic", "med", "pacific"],
  ["med", "pacific", "atlantic"], ["med", "atlantic", "pacific"],
];
const arcCfg = (id) => config.arcs.find((a) => a.id === id);
const campaignState = (storage = memoryStorage(), extra = {}) =>
  rpgState(storage, { arcs: config.arcs, duelistIds: Object.keys(config.duelists), ...extra });
/** Clear one arc the way play does: (mid-)boss duels, then every arc sticker. */
function clearArc(st, id) {
  const a = arcCfg(id);
  if (a.midBossId) st.defeatDuelist(a.midBossId, config.duelists[a.midBossId].xp);
  st.defeatDuelist(a.bossId, config.duelists[a.bossId].xp);
  let last = null;
  for (const sid of a.stickers) last = st.collect(sid);
  return last;
}
const ids = (lo) => lo.moves.map((m) => m.id);

describe("realistic 384×208 world & the 6 duelists", () => {
  test("dimensions and a deterministic build (entities included)", () => {
    assert.equal(WORLD_W, 384);
    assert.equal(WORLD_H, 208);
    assert.equal(world.ground.length, 384 * 208);
    const again = buildWorld();
    assert.deepEqual(again.blocked, world.blocked);
    assert.deepEqual(again.duelists, world.duelists);
    assert.deepEqual(again.flyPoints, world.flyPoints);
    assert.deepEqual(again.photoSpots, world.photoSpots);
  });

  test("entity counts: 22 stickers, 19 NPCs, 6 duelists, 2 ferries, 27 fly points, 6 photo spots", () => {
    assert.equal(world.stickers.length, 22);
    assert.equal(world.npcs.length, 19);
    assert.equal(world.duelists.length, 6);
    assert.equal(world.ferries.length, 2);
    assert.equal(world.flyPoints.length, 27);
    assert.equal(new Set(world.flyPoints.map((f) => f.id)).size, 27);
    assert.equal(world.photoSpots.length, 6);
    assert.ok(world.signs.length >= 20);
  });

  test("no two entities, photo spots, fly points or CLINIC_SPAWN share a tile; all are reachable", () => {
    const pts = [
      ...world.stickers.map((e) => [`sticker:${e.id}`, e]),
      ...world.npcs.map((e) => [`npc:${e.id}`, e]),
      ...world.duelists.map((e) => [`duelist:${e.id}`, e]),
      ...world.signs.map((e, i) => [`sign:${i}`, e]),
      ...world.ferries.map((e) => [`ferry:${e.dest}`, e]),
      ...world.photoSpots.map((e) => [`photo:${e.id}`, e]),
      ["clinicSpawn", CLINIC_SPAWN],
      ["spawn", world.spawn],
    ];
    const at = new Map();
    for (const [name, e] of pts) {
      const k = `${e.x},${e.y}`;
      assert.ok(!at.has(k), `${name} overlaps ${at.get(k)} at ${k}`);
      at.set(k, name);
      if (world.regionAt(e.x, e.y) === "newyork") continue; // sealed in legacy mode (Phase 4a's signs)
      assert.ok(canFace(e.x, e.y), `${name} can't be reached or faced from spawn`);
    }
    // Fly points are landing tiles: walkable, reachable, never on a blocking entity
    for (const f of world.flyPoints) {
      assert.ok(seen[f.y * world.w + f.x], `fly ${f.id} unreachable`);
      const e = world.entityAt(f.x, f.y);
      assert.ok(!e || e.type === "sticker", `fly ${f.id} lands on a ${e?.type}`);
    }
    for (const f of world.ferries) assert.ok(seen[f.to.y * world.w + f.to.x], `ferry ${f.dest} landing unreachable`);
    assert.ok(seen[CLINIC_SPAWN.y * world.w + CLINIC_SPAWN.x], "CLINIC_SPAWN unreachable");
  });

  test("ferries: one eastbound to EUROPE, one westbound to HALIFAX, each landing on its own continent", () => {
    assert.deepEqual(world.ferries.map((f) => f.dest).sort(), ["EUROPE", "HALIFAX"]);
    const east = world.ferries.find((f) => f.dest === "EUROPE");
    const west = world.ferries.find((f) => f.dest === "HALIFAX");
    assert.equal(world.continentAt(east.to.x, east.to.y), "EUROPE");
    assert.equal(world.continentAt(west.to.x, west.to.y), "CANADA");
    assert.equal(world.cityZoneAt(west.to.x, west.to.y)?.name, "HALIFAX");
  });

  test("every duelist: a config spec, a town, solid + faceable, an interactive 'duelist' entity", () => {
    const expectTown = {
      tide_warden: "TOFINO", gale_captain: "HALIFAX", gorge_guardian: "MÁLAGA",
      atlas_mirage: "LARACHE", tower_ace: "TORONTO", canal_racer: "AMSTERDAM",
    };
    assert.deepEqual(new Set(world.duelists.map((d) => d.id)), new Set(Object.keys(config.duelists)));
    for (const d of world.duelists) {
      const spec = config.duelists[d.id];
      assert.ok(spec, `${d.id} has no config.duelists spec`);
      assert.equal(spec.id, d.id);
      assert.equal(spec.arc, d.arc);
      assert.equal(spec.role, d.role);
      assert.equal(spec.moves.length, 4, `${d.id} needs 4 moves`);
      assert.ok(spec.maxHp > 0 && spec.xp > 0 && spec.level > 0);
      assert.equal(world.cityZoneAt(d.x, d.y)?.name, expectTown[d.id]);
      assert.ok(world.isSolid(d.x, d.y), `${d.id} must block movement`);
      const e = world.entityAt(d.x, d.y);
      assert.equal(e?.type, "duelist");
      assert.equal(e.ref, d);
      assert.ok(isInteractive(e));
      assert.equal(world.duelistById(d.id), d);
      assert.ok(["up", "down", "left", "right"].includes(d.dir));
    }
    assert.equal(world.duelistById("nobody"), null);
  });

  test("every arc boss / mid-boss exists in the world, on its arc's continent", () => {
    const continent = { pacific: "CANADA", atlantic: "CANADA", med: ["EUROPE", "AFRICA"] };
    for (const a of mainArcs(config)) {
      for (const id of [a.bossId, a.midBossId].filter(Boolean)) {
        const d = world.duelistById(id);
        assert.ok(d, `${a.id} boss ${id} missing`);
        assert.equal(config.duelists[id].arc, a.id);
        assert.ok([].concat(continent[a.id]).includes(world.continentAt(d.x, d.y)), `${id} on the wrong continent`);
      }
    }
  });

  test("every wildlife region has ≥6 reachable tall-grass tiles", () => {
    for (const region of new Set(config.wildlife.map((w) => w.region))) {
      let n = 0;
      for (let y = 0; y < world.h; y++) for (let x = 0; x < world.w; x++) {
        if (world.groundAt(x, y) === G.TALL && seen[y * world.w + x] && world.regionZoneAt(x, y)?.name === region) n++;
      }
      assert.ok(n >= 6, `${region} has only ${n} reachable tall-grass tiles`);
    }
  });

  test("config.flyGeo covers exactly the 27 fly points with valid [lon, lat]", () => {
    assert.deepEqual(new Set(Object.keys(config.flyGeo)), new Set(world.flyPoints.map((f) => f.id)));
    for (const [id, [lon, lat]] of Object.entries(config.flyGeo)) {
      assert.ok(lon >= -180 && lon <= 180 && lat >= -90 && lat <= 90, id);
    }
    // Western points sit further west in game space too (the map is roughly geographic)
    const fp = (id) => world.flyPoints.find((f) => f.id === id);
    assert.ok(fp("tofino").x < fp("ottawa").x && fp("ottawa").x < fp("halifax").x && fp("halifax").x < fp("paris").x);
    assert.ok(fp("amsterdam").y < fp("paris").y && fp("paris").y < fp("barcelona").y && fp("barcelona").y < fp("rabat").y);
  });

  test("world.continentAt: towns, regions and the open sea", () => {
    const fp = (id) => world.flyPoints.find((f) => f.id === id);
    assert.equal(world.continentAt(fp("ottawa").x, fp("ottawa").y), "CANADA");
    assert.equal(world.continentAt(fp("tofino").x, fp("tofino").y), "CANADA");
    assert.equal(world.continentAt(fp("paris").x, fp("paris").y), "EUROPE");
    assert.equal(world.continentAt(fp("barcelona").x, fp("barcelona").y), "EUROPE");
    assert.equal(world.continentAt(fp("larache").x, fp("larache").y), "AFRICA");
    assert.equal(world.continentAt(fp("rabat").x, fp("rabat").y), "AFRICA");
    assert.equal(world.continentAt(232, 100), null, "mid-Atlantic is open sea");
    for (const z of world.zones) assert.ok(z.continent === null || ["CANADA", "EUROPE", "AFRICA", "USA"].includes(z.continent), z.name);
    // Every sticker's continent matches its Stickerdex region
    for (const s of stickers) {
      const w = world.stickers.find((x) => x.id === s.id);
      assert.equal(world.continentAt(w.x, w.y), s.region, s.id);
    }
  });

  test("the 4 arcs cover all 22 stickers exactly once", () => {
    const all = config.arcs.flatMap((a) => a.stickers);
    assert.equal(all.length, 22);
    assert.deepEqual(new Set(all), new Set(stickers.map((s) => s.id)));
    assert.deepEqual(grandArc(config).stickers.slice().sort(), stickers.filter((s) => s.status === "planned").map((s) => s.id).sort(),
      "Act IV is exactly the 7 cyan 2026 stickers");
    for (const a of config.arcs) assert.ok(world.flyPoints.some((f) => f.id === a.startFly), `${a.id} startFly`);
  });
});

describe("adaptive combat: buildLoadout", () => {
  test("return shape: 4 slotted moves, passive, synergy, order, badges", () => {
    const st = campaignState(); st.load();
    const lo = buildLoadout({ state: st, config });
    assert.deepEqual(Object.keys(lo).sort(), ["badges", "moves", "order", "passive", "synergy"]);
    assert.equal(lo.moves.length, 4);
    lo.moves.forEach((m, i) => {
      assert.equal(m.slot, i + 1);
      assert.ok(m.id && m.label && m.type && typeof m.source === "string" && m.source.length, `slot ${i + 1}`);
      assert.ok((m.power ?? 0) > 0 || (m.heal ?? 0) > 0, `${m.id} does something`);
    });
    assert.equal(lo.passive, null);
    assert.equal(lo.synergy, null);
    assert.deepEqual(lo.order, []);
    assert.equal(lo.badges.length, 4);
    for (const b of lo.badges) {
      assert.deepEqual(Object.keys(b).sort(), ["badge", "color", "earned", "id", "name", "order"]);
      assert.equal(b.earned, false);
      assert.equal(b.order, null);
    }
    assert.deepEqual(ids(lo), ["trail_dash", "graph_shortcut", "a7iii_flash", "paella_feast"]);
  });

  test("never throws without a state / config", () => {
    const lo = buildLoadout();
    assert.equal(lo.moves.length, 4);
    assert.deepEqual(ids(lo), ["trail_dash", "graph_shortcut", "a7iii_flash", "second_wind"]);
    assert.equal(buildLoadout({ state: {}, config: {} }).moves.length, 4);
  });

  test("all 6 arc orders → 6 distinct synergy moves & styles, distinct decks after 2 and 3 arcs", () => {
    const styles = new Set(), synergies = new Set(), after1 = new Map(), after2 = new Set(), endgame = new Set();
    for (const perm of PERMS) {
      const st = campaignState(); st.load();
      for (let i = 0; i < 3; i++) {
        const r = clearArc(st, perm[i]);
        assert.equal(r.clearedArc?.id, perm[i], `${perm.join(">")}: arc ${perm[i]} should clear on its last sticker`);
        const lo = buildLoadout({ state: st, config });
        assert.equal(new Set(ids(lo)).size, 4, `${perm.join(">")} after ${i + 1}: duplicate move ${ids(lo)}`);
        if (i === 0) {
          // After one arc: the deck depends only on which arc came first
          const key = ids(lo).join();
          if (after1.has(perm[0])) assert.equal(after1.get(perm[0]), key);
          after1.set(perm[0], key);
          assert.equal(lo.moves[0].id, config.arcMoves[arcCfg(perm[0]).rewardMove].id, "first arc fills the signature slot");
          assert.equal(lo.passive.kind, config.firstArcPassives[perm[0]].kind);
        }
        if (i === 1) {
          after2.add(ids(lo).join());
          assert.equal(lo.moves[1].id, config.arcMoves[arcCfg(perm[1]).rewardMove].id, "second arc fills the tactical slot");
        }
      }
      assert.deepEqual([...st.arcOrder], perm);
      assert.equal(st.act4Unlocked, true);
      const lo = buildLoadout({ state: st, config });
      assert.equal(lo.synergy.orderKey, perm.join(">"));
      assert.equal(lo.synergy.style, config.orderSynergies[perm.join(">")].style);
      assert.equal(lo.moves[0].id, lo.synergy.move.id);
      assert.equal(lo.moves[0].synergy, true);
      assert.equal(lo.moves[0].slot, 1);
      assert.equal(lo.moves[3].id, "larache_atay", "the Med arc always brings the atay heal");
      assert.equal(new Set(ids(lo)).size, 4);
      assert.ok(lo.badges.filter((b) => b.id !== "grand").every((b) => b.earned));
      assert.deepEqual(lo.badges.filter((b) => b.id !== "grand").map((b) => b.order), ["pacific", "atlantic", "med"].map((id) => perm.indexOf(id) + 1));
      styles.add(lo.synergy.style);
      synergies.add(lo.synergy.move.id);
      endgame.add(ids(lo).join());
    }
    assert.equal(styles.size, 6, "6 distinct Traveler Styles");
    assert.equal(synergies.size, 6, "6 distinct Synergy Moves");
    assert.equal(new Set(after1.values()).size, 3, "3 distinct decks after the first arc (one per opener)");
    assert.equal(after2.size, 6, "6 distinct decks after two arcs");
    assert.equal(endgame.size, 6, "6 distinct endgame decks");
  });

  test("med → pacific → atlantic forges MEDINA TEMPEST (Nomad Reversed)", () => {
    const st = campaignState(); st.load();
    for (const id of ["med", "pacific", "atlantic"]) clearArc(st, id);
    const lo = buildLoadout({ state: st, config });
    assert.equal(lo.synergy.style, "Nomad Reversed");
    assert.equal(lo.moves[0].label, "MEDINA TEMPEST");
    assert.equal(lo.passive.kind, "regen");
  });

  test("Sony A7III postcards evolve slot 3: 0 → FLASH, 1 → SHUTTER BURST, 3+ → GOLDEN HOUR", () => {
    const st = campaignState(); st.load();
    const slot3 = () => buildLoadout({ state: st, config }).moves[2].id;
    assert.equal(slot3(), "a7iii_flash");
    const spots = world.photoSpots;
    st.savePhoto({ spotId: spots[0].id, title: spots[0].subject, city: spots[0].city, zone: spots[0].city });
    assert.equal(slot3(), "shutter_burst");
    st.savePhoto({ spotId: spots[1].id, title: spots[1].subject, city: spots[1].city, zone: spots[1].city });
    assert.equal(slot3(), "shutter_burst");
    st.savePhoto({ spotId: spots[2].id, title: spots[2].subject, city: spots[2].city, zone: spots[2].city });
    assert.equal(slot3(), "golden_hour");
    // Three candid postcards count as a full album too
    const st2 = campaignState(); st2.load();
    for (const z of ["A", "B", "C"]) st2.savePhoto({ title: `candid ${z}`, zone: z });
    assert.equal(buildLoadout({ state: st2, config }).moves[2].id, "golden_hour");
  });

  test("Bag snacks evolve slot 4: paella → espeto → mint tea → café → second wind; the Med arc overrides", () => {
    const st = campaignState(); st.load();
    const slot4 = () => buildLoadout({ state: st, config }).moves[3].id;
    const drain = (id) => st.removeItem(id, 99);
    assert.equal(slot4(), "paella_feast");
    drain("paella");
    assert.equal(slot4(), "espeto_grill");
    drain("espeto");
    assert.equal(slot4(), "mint_tea_sip");
    drain("mint_tea");
    assert.equal(slot4(), "cafe_snack");
    drain("croissant");
    assert.equal(slot4(), "cafe_snack", "stroopwafels count as a café snack");
    drain("stroopwafel");
    assert.equal(slot4(), "second_wind");
    st.addItem("croissant", 1);
    assert.equal(slot4(), "cafe_snack");
    clearArc(st, "med");
    assert.equal(slot4(), "larache_atay");
  });

  test("rival perks & Proper Triangulation: tower_ace, canal_racer, MIN-CUT FINISHER", () => {
    const st = campaignState(); st.load();
    const lo = () => buildLoadout({ state: st, config });
    st.defeatDuelist("tower_ace", 10);
    assert.deepEqual(ids(lo()).slice(0, 2), ["skyline_focus", "graph_shortcut"]);
    st.defeatDuelist("canal_racer", 10);
    assert.deepEqual(ids(lo()).slice(0, 2), ["skyline_focus", "canal_cadence"]);
    for (const s of sideQuests.find((q) => q.id === "proper_triangulation").steps) st.completeStep("proper_triangulation", s.id);
    assert.ok(st.isQuestDone("proper_triangulation"));
    assert.deepEqual(ids(lo()).slice(0, 2), ["skyline_focus", "min_cut"]);
    assert.equal(lo().moves[1].label, "MIN-CUT FINISHER");
    // One arc in: the arc move takes the signature slot, never duplicated
    clearArc(st, "pacific");
    assert.deepEqual(ids(lo()).slice(0, 2), ["cox_bay_swell", "min_cut"]);
    // Second arc: its reward move takes the tactical slot
    clearArc(st, "atlantic");
    assert.deepEqual(ids(lo()).slice(0, 2), ["cox_bay_swell", "fundy_tidebreak"]);
  });

  test("tower_ace after exactly one arc moves SKYLINE FOCUS to the tactical slot", () => {
    const st = campaignState(); st.load();
    st.defeatDuelist("tower_ace", 10);
    clearArc(st, "atlantic");
    assert.deepEqual(ids(buildLoadout({ state: st, config })).slice(0, 2), ["fundy_tidebreak", "skyline_focus"]);
  });

  test("property: no combination of arcs, rivals, quest, photos and bag ever yields a duplicate move", () => {
    const orders = [[], ...ARC_IDS.map((a) => [a]), ...PERMS.map((p) => p.slice(0, 2)), ...PERMS];
    const flags = [];
    for (let i = 0; i < 16; i++) flags.push({ ace: !!(i & 1), racer: !!(i & 2), tri: !!(i & 4), photos: (i & 8) ? 3 : 0 });
    const bags = [{}, { paella: 1 }, { espeto: 1 }, { mint_tea: 1 }, { croissant: 1 }];
    let n = 0;
    for (const order of orders) for (const f of flags) for (const b of bags) {
      const defeated = new Set([f.ace && "tower_ace", f.racer && "canal_racer"].filter(Boolean));
      const fake = {
        arcOrder: order,
        hasDefeated: (id) => defeated.has(id),
        isArcCleared: (id) => order.includes(id),
        isQuestDone: (id) => f.tri && id === "proper_triangulation",
        snappedPhotosSet: new Set(Array.from({ length: f.photos }, (_, k) => `p${k}`)),
        photos: [],
        bagCount: (id) => b[id] || 0,
        has: () => false,
      };
      const lo = buildLoadout({ state: fake, config });
      assert.equal(new Set(ids(lo)).size, 4, `${order.join(">")} ${JSON.stringify(f)} ${JSON.stringify(b)} → ${ids(lo)}`);
      lo.moves.forEach((m, i) => assert.equal(m.slot, i + 1));
      n++;
    }
    assert.ok(n > 1000);
  });

  test("buildLoadout hands out copies: mutating a move never leaks into config or the next call", () => {
    const st = campaignState(); st.load();
    for (const id of PERMS[0]) clearArc(st, id);
    const a = buildLoadout({ state: st, config });
    a.moves.forEach((m) => { m.label = "HACKED"; m.slot = 99; });
    const b = buildLoadout({ state: st, config });
    assert.ok(b.moves.every((m) => m.label !== "HACKED"));
    assert.equal(config.orderSynergies["pacific>atlantic>med"].move.label, "DOUBLE OCEAN");
    assert.equal(config.orderSynergies["pacific>atlantic>med"].move.slot, undefined);
    assert.equal(config.arcMoves.cox_bay_swell.slot, undefined);
  });

  test("every arc / synergy move and duelist move is a valid duel.battle() move", () => {
    const EFFECTS = [undefined, "dazzle", "boost", "pierce", "guard"];
    const all = [
      ...Object.values(config.arcMoves),
      ...Object.values(config.orderSynergies).map((s) => s.move),
      ...Object.values(config.duelists).flatMap((d) => d.moves),
    ];
    for (const m of all) {
      assert.ok(m.id && m.label && m.type, JSON.stringify(m));
      assert.ok(EFFECTS.includes(m.effect), `${m.id} effect ${m.effect}`);
      assert.ok((m.power ?? 0) >= 0 && (m.heal ?? 0) >= 0);
      if (m.hits !== undefined) assert.ok(Number.isInteger(m.hits) && m.hits >= 1 && m.hits <= 5);
      assert.ok(["WAVE", "GRIT", "GEAR", "SPEED", "GRAPH", "DELAY", "SOUL", "FATE", "MIXED"].includes(m.type), `${m.id} type ${m.type}`);
      if (m.crit !== undefined) assert.ok(m.crit > 0 && m.crit < 1);
    }
    for (const k of Object.keys(config.firstArcPassives)) assert.ok(ARC_IDS.includes(k));
    for (const p of Object.values(config.firstArcPassives)) assert.ok(["wave_boost", "crit_boost", "regen"].includes(p.kind));
    assert.deepEqual(new Set(Object.keys(config.orderSynergies)), new Set(PERMS.map((p) => p.join(">"))));
  });
});

describe("campaign guidance: getNextCampaignStep & describeDirection", () => {
  test("describeDirection: 8-point compass in screen space + Manhattan distance", () => {
    assert.deepEqual(describeDirection(0, 0, 10, 0), { dir: "EAST", dist: 10, text: "EAST · 10 tiles" });
    assert.equal(describeDirection(0, 0, -7, 0).dir, "WEST");
    assert.equal(describeDirection(0, 0, 0, -5).dir, "NORTH");
    assert.equal(describeDirection(0, 0, 0, 5).dir, "SOUTH");
    assert.equal(describeDirection(0, 0, -5, -5).dir, "NORTH-WEST");
    assert.equal(describeDirection(0, 0, 5, -5).dir, "NORTH-EAST");
    assert.equal(describeDirection(0, 0, 5, 5).dir, "SOUTH-EAST");
    assert.equal(describeDirection(0, 0, -5, 5).dir, "SOUTH-WEST");
    assert.deepEqual(describeDirection(3, 3, 4, 3), { dir: null, dist: 1, text: "RIGHT HERE" });
    assert.equal(describeDirection(3, 3, 3, 3).text, "RIGHT HERE");
    assert.equal(describeDirection(0, 0, 9, -3).dist, 12);
  });

  test("Acts I–III: the active arc's nearest sticker, then its (mid-)boss", () => {
    const st = campaignState(); st.load();
    let step = getNextCampaignStep({ state: st, world, config });
    assert.equal(step.arc.id, "pacific");
    assert.equal(step.kind, "sticker");
    assert.ok(arcCfg("pacific").stickers.some((id) => world.stickers.find((s) => s.id === id && s.x === step.targetX && s.y === step.targetY)));
    assert.equal(step.isAct4, false);
    assert.equal(step.done, false);
    // Switch focus to the Med arc
    assert.ok(st.setActiveArc("med"));
    assert.equal(focusArc({ state: st, config }).id, "med");
    step = getNextCampaignStep({ state: st, world, config });
    assert.equal(step.arc.id, "med");
    // Collect every Med sticker: the mid-boss comes before the boss
    for (const id of arcCfg("med").stickers) st.collect(id);
    step = getNextCampaignStep({ state: st, world, config });
    assert.equal(step.kind, "duelist");
    assert.match(step.label, /^Defeat GORGE GUARDIAN in Málaga$/);
    const gg = world.duelistById("gorge_guardian");
    assert.deepEqual([step.targetX, step.targetY], [gg.x, gg.y]);
    st.defeatDuelist("gorge_guardian", 1);
    step = getNextCampaignStep({ state: st, world, config });
    assert.match(step.label, /^Defeat ATLAS MIRAGE in Larache$/);
    const r = st.defeatDuelist("atlas_mirage", 1);
    assert.equal(r.clearedArc.id, "med");
    // Med cleared → guidance moves on to the first open arc
    step = getNextCampaignStep({ state: st, world, config });
    assert.equal(step.arc.id, "pacific");
    assert.equal(st.activeArc, "pacific", "the tracker follows on when the active arc clears");
  });

  test("the nearest target is picked from the saved position", () => {
    const st = campaignState(); st.load();
    st.setActiveArc("pacific");
    const tofino = world.stickers.find((s) => s.id === "tofino");
    st.setPos(tofino.x + 1, tofino.y, "left");
    assert.equal(getNextCampaignStep({ state: st, world, config }).targetName, "Tofino");
    const van = world.stickers.find((s) => s.id === "vancouver");
    st.setPos(van.x, van.y + 1, "up");
    assert.equal(getNextCampaignStep({ state: st, world, config }).targetName, "Vancouver");
  });

  test("Act IV: unlocked → the nearest cyan sticker", () => {
    const st = campaignState(); st.load();
    for (const id of ARC_IDS) clearArc(st, id);
    const step = getNextCampaignStep({ state: st, world, config });
    assert.equal(step.isAct4, true);
    assert.equal(step.arc.id, "grand");
    assert.equal(step.kind, "sticker");
    assert.match(step.label, /^Act IV unlocked! Step onto the .+ 2026 sticker$/);
    assert.ok(grandArc(config).stickers.some((id) => world.stickers.find((s) => s.id === id && s.x === step.targetX)));
  });

  test("Act IV part 2: boot → rest → physio → rebook → 2027 stickers → done", () => {
    const st = campaignState(); st.load();
    for (const id of ARC_IDS) clearArc(st, id);
    const door = (action) => {
      const b = world.buildings.find((x) => x.action === action);
      return [b.x + Math.floor(b.w / 2), b.y + b.h];
    };
    const at = () => getNextCampaignStep({ state: st, world, config });
    st.setInjuryStage("boot");
    let s = at();
    assert.equal(s.kind, "building");
    assert.match(s.label, /Rest & ice/);
    assert.deepEqual([s.targetX, s.targetY], door("house"));
    st.completeStep("the_comeback", "rehab_rest");
    s = at();
    assert.match(s.label, /physio at Ottawa Ortho Clinic/);
    assert.deepEqual([s.targetX, s.targetY], door("clinic"));
    st.setInjuryStage("recovered");
    s = at();
    assert.match(s.label, /Rebook the Grand Continental for 2027/);
    assert.deepEqual([s.targetX, s.targetY], door("terminal"));
    st.completeStep("the_comeback", "rebook_2027");
    s = at();
    assert.equal(s.kind, "sticker");
    assert.match(s.label, /2027 sticker \(0\/7\)$/);
    for (const id of grandArc(config).stickers) st.collect(id);
    s = at();
    assert.equal(s.done, true);
    assert.equal(s.kind, "done");
    assert.equal(s.targetX, null);
    // Every door is a walkable, reachable tile
    for (const a of ["house", "clinic", "terminal"]) {
      const [x, y] = door(a);
      assert.ok(!world.isSolid(x, y) && seen[y * world.w + x], `${a} door unreachable`);
    }
  });
});

describe("campaign state (state.js)", () => {
  test("a fresh save: active arc pacific, nothing cleared, Act IV locked", () => {
    const st = campaignState(); st.load();
    assert.equal(st.activeArc, "pacific");
    assert.deepEqual([...st.arcOrder], []);
    assert.equal(st.act4Unlocked, false);
    assert.equal(st.defeatedDuelistsSet.size, 0);
    assert.deepEqual(st.arcProgress("med"), {
      stickersHave: 0, stickersTotal: 8, bossDefeated: false, midBossDefeated: false, hasMidBoss: true, cleared: false, orderIndex: -1,
    });
    assert.equal(st.arcProgress("pacific").midBossDefeated, true, "no mid-boss counts as beaten");
  });

  test("setActiveArc validates ids, refuses 'grand' while locked, persists and emits once", () => {
    const store = memoryStorage();
    const st = campaignState(store); st.load();
    let emits = 0;
    st.onChange(() => emits++);
    assert.equal(st.setActiveArc("grand"), false);
    assert.equal(st.setActiveArc("bogus"), false);
    assert.equal(st.setActiveArc(undefined), false);
    assert.equal(emits, 0);
    assert.equal(st.setActiveArc("atlantic"), true);
    assert.equal(emits, 1);
    assert.equal(st.setActiveArc("atlantic"), true, "re-selecting is a no-op success");
    assert.equal(emits, 1);
    st.save();
    const again = campaignState(store); again.load();
    assert.equal(again.activeArc, "atlantic");
  });

  test("defeatDuelist is idempotent; unknown ids are refused", () => {
    const st = campaignState(); st.load();
    const xp0 = st.xp;
    const set0 = st.defeatedDuelistsSet;
    assert.equal(st.defeatedDuelistsSet, set0, "cached instance between reads");
    const r = st.defeatDuelist("tower_ace", 140);
    assert.equal(r.isNew, true);
    assert.equal(r.xp, 140);
    assert.equal(r.clearedArc, null);
    assert.equal(st.xp, xp0 + 140);
    assert.ok(st.hasDefeated("tower_ace"));
    assert.ok(st.defeatedDuelistsSet.has("tower_ace"));
    assert.equal(st.defeatedDuelistsSet, st.defeatedDuelistsSet);
    const again = st.defeatDuelist("tower_ace", 140);
    assert.equal(again.isNew, false);
    assert.equal(again.xp, 0);
    assert.equal(st.xp, xp0 + 140, "no XP twice");
    assert.equal(st.data.defeatedDuelists.length, 1);
    for (const bad of ["fake_trainer", "<script>", "", 42, null, "a".repeat(41)]) {
      const u = st.defeatDuelist(bad, 999);
      assert.equal(u.isNew, false);
      assert.equal(u.unknown, true, String(bad));
    }
    assert.equal(st.xp, xp0 + 140);
    // Negative / NaN XP never subtracts
    assert.equal(st.defeatDuelist("canal_racer", -50).xp, 0);
    assert.equal(st.defeatDuelist("gale_captain", NaN).xp, 0);
  });

  test("an arc clears once: +150 XP bonus, whichever comes last (boss or sticker)", () => {
    assert.equal(XP_REWARD.arc, 150);
    // Boss last
    const a = campaignState(); a.load();
    for (const id of arcCfg("pacific").stickers) assert.equal(a.collect(id).clearedArc, null);
    const xp = a.xp;
    const r = a.defeatDuelist("tide_warden", 220);
    assert.equal(r.clearedArc.id, "pacific");
    assert.equal(r.xp, 220 + 150);
    assert.equal(a.xp, xp + 370);
    assert.ok(a.isArcCleared("pacific"));
    assert.equal(a.arcProgress("pacific").cleared, true);
    assert.equal(a.arcProgress("pacific").orderIndex, 0);
    // Sticker last
    const b = campaignState(); b.load();
    b.defeatDuelist("gale_captain", 0);
    const [last, ...rest] = arcCfg("atlantic").stickers.slice().reverse();
    for (const id of rest) assert.equal(b.collect(id).clearedArc, null);
    const before = b.xp;
    const c = b.collect(last);
    assert.equal(c.clearedArc.id, "atlantic");
    assert.equal(b.xp - before, c.xp);
    assert.ok(c.xp >= XP_REWARD.arc);
    // The Med arc also needs its mid-boss
    const m = campaignState(); m.load();
    for (const id of arcCfg("med").stickers) m.collect(id);
    assert.equal(m.defeatDuelist("atlas_mirage", 0).clearedArc, null, "boss without the mid-boss isn't a clear");
    assert.equal(m.defeatDuelist("gorge_guardian", 0).clearedArc.id, "med");
  });

  test("arcOrder keeps the real clear order through save/load; Act IV opens on the third", () => {
    const store = memoryStorage();
    const st = campaignState(store); st.load();
    clearArc(st, "atlantic");
    assert.equal(st.act4Unlocked, false);
    clearArc(st, "med");
    assert.equal(st.act4Unlocked, false);
    assert.equal(st.setActiveArc("grand"), false);
    clearArc(st, "pacific");
    assert.equal(st.act4Unlocked, true);
    assert.equal(st.activeArc, "grand", "the tracker moves on to Act IV");
    assert.equal(st.setActiveArc("grand"), true);
    st.save();
    const again = campaignState(store); again.load();
    assert.deepEqual([...again.arcOrder], ["atlantic", "med", "pacific"]);
    assert.equal(again.act4Unlocked, true);
    assert.equal(again.activeArc, "grand");
    assert.equal(again.defeatedDuelistsSet.size, 4);
  });

  test("Arc Champion & Rival Slayer feats", () => {
    const st = campaignState(); st.load();
    const feat = (n) => st.feats().find((f) => f.name === n);
    assert.equal(feat("Arc Champion").unlocked, false);
    assert.equal(feat("Rival Slayer").unlocked, false);
    for (const id of ARC_IDS) clearArc(st, id);
    assert.equal(feat("Arc Champion").unlocked, true);
    assert.equal(feat("Rival Slayer").unlocked, false, "4 bosses aren't all 6 duelists");
    st.defeatDuelist("tower_ace", 0);
    st.defeatDuelist("canal_racer", 0);
    assert.equal(feat("Rival Slayer").unlocked, true);
  });

  test("legacy saves: Act IV stays open for Achilles / 2027 saves and full-Act-IV Stickerdexes", () => {
    const load = (raw) => {
      const store = memoryStorage();
      store.setItem(STORAGE_KEY, JSON.stringify(raw));
      const st = campaignState(store); st.load();
      return st;
    };
    const base = { version: 2, collected: [], xp: 0 };
    const boot = load({ ...base, injuryStage: "boot" });
    assert.equal(boot.act4Unlocked, true, "a save in the walking boot is never re-locked");
    assert.equal(load({ ...base, injuryStage: "recovered" }).act4Unlocked, true);
    const allGrand = load({ ...base, collected: grandArc(config).stickers.slice() });
    assert.equal(allGrand.act4Unlocked, true, "a legacy save holding every cyan sticker stays unlocked");
    const pre = load({ ...base, collected: ["vancouver"] });
    assert.equal(pre.act4Unlocked, false);
    assert.deepEqual([...pre.arcOrder], []);
    assert.equal(pre.activeArc, "pacific");
    assert.equal(pre.defeatedDuelistsSet.size, 0);
  });

  test("save/load sanitizes tampered campaign fields", () => {
    const store = memoryStorage();
    store.setItem(STORAGE_KEY, JSON.stringify({
      version: 2, collected: [], xp: 0,
      arcOrder: ["med", "med", "grand", "nope", 7, null, "pacific"],
      defeatedDuelists: ["tower_ace", "tower_ace", "<img onerror>", "made_up", 3, "a".repeat(80)],
      activeArc: "grand",
    }));
    const st = campaignState(store); st.load();
    assert.deepEqual([...st.arcOrder], ["med", "pacific"], "only main arcs, unique, order kept");
    assert.deepEqual([...st.defeatedDuelistsSet], ["tower_ace"]);
    assert.equal(st.activeArc, "atlantic", "a locked 'grand' falls back to the first open arc");
    store.setItem(STORAGE_KEY, JSON.stringify({ version: 2, collected: [], xp: 0, activeArc: { evil: true }, arcOrder: "pacific", defeatedDuelists: "tower_ace" }));
    st.load();
    assert.deepEqual([...st.arcOrder], []);
    assert.equal(st.defeatedDuelistsSet.size, 0);
    assert.equal(st.activeArc, "pacific");
  });

  test("load heals an arc that is complete but missing from arcOrder (bonus never paid twice)", () => {
    const store = memoryStorage();
    store.setItem(STORAGE_KEY, JSON.stringify({
      version: 2, collected: arcCfg("pacific").stickers.slice(), xp: 500, defeatedDuelists: ["tide_warden"], arcOrder: [],
    }));
    const st = campaignState(store); st.load();
    assert.deepEqual([...st.arcOrder], ["pacific"]);
    assert.equal(st.xp, 500, "healing never re-pays the arc bonus");
    assert.equal(st.activeArc, "atlantic");
  });

  test("reset clears the campaign; load replaces the cached defeated Set", () => {
    const store = memoryStorage();
    const st = campaignState(store); st.load();
    clearArc(st, "pacific");
    st.save();
    const before = st.defeatedDuelistsSet;
    st.load();
    assert.notEqual(st.defeatedDuelistsSet, before, "load re-syncs the cached Set");
    assert.ok(st.defeatedDuelistsSet.has("tide_warden"));
    st.reset();
    assert.deepEqual([...st.arcOrder], []);
    assert.equal(st.defeatedDuelistsSet.size, 0);
    assert.equal(st.activeArc, "pacific");
    assert.equal(st.act4Unlocked, false);
  });
});

describe("geographic map helper (menu.js)", () => {
  const g = config.flyGeo;
  test("haversineKm matches real great-circle distances", () => {
    const near = (a, b, tol) => assert.ok(Math.abs(a - b) <= tol, `${a} km vs ≈${b} km`);
    near(haversineKm(g.ottawa, g.paris), 5650, 60);
    near(haversineKm(g.ottawa, g.vancouver), 3550, 60);
    near(haversineKm(g.malaga, g.tangier), 160, 25);
    assert.equal(haversineKm(g.ottawa, g.ottawa), 0);
    assert.equal(haversineKm(g.paris, g.ottawa), haversineKm(g.ottawa, g.paris), "symmetric");
    assert.ok(Number.isInteger(haversineKm(g.tofino, g.rabat)));
    near(haversineKm([0, 0], [180, 0]), Math.round(Math.PI * 6371), 1);
  });
});

describe("cross-module wiring: arcs, duels, renderer, minimap", () => {
  const read = (...p) => readFileSync(join(ROOT, ...p), "utf8");
  const MENU = read("js", "ui", "menu.js");
  const ENGINE = read("js", "game", "engine.js");
  const RENDERER = read("js", "game", "renderer.js");
  const MINIMAP = read("js", "ui", "minimap.js");
  const DUEL = read("js", "ui", "duel.js");
  const COMBAT = read("js", "game", "combat.js");

  test("main.js builds state with the arcs + duelist ids and passes onSelectArc once", () => {
    assert.match(MAIN_SRC, /createGameState\(\{[\s\S]*?arcs,\s*duelistIds: Object\.keys\(duelSpecs\)/);
    assert.equal((MAIN_SRC.match(/onSelectArc:/g) || []).length, 1);
    // The menu defers to main.js when onSelectArc is given (no double setActiveArc / sound)
    const sel = MENU.slice(MENU.indexOf("function selectArc"), MENU.indexOf("function loadoutOf"));
    assert.match(sel, /if \(onSelectArc\) onSelectArc\(id\);\s*else if \(state\.setActiveArc/);
  });

  test("duel.run() gets the loadout moves; duel.battle() gets moves, passive, the foe spec and both canvases", () => {
    const story = MAIN_SRC.slice(MAIN_SRC.indexOf("async function achillesDuel"), MAIN_SRC.indexOf("// ── 11b."));
    assert.match(story, /const loadout = buildLoadout\(\{ state, config \}\)/);
    assert.match(story, /duel\.run\(\{[\s\S]*moves: loadout\.moves/);
    const enc = MAIN_SRC.slice(MAIN_SRC.indexOf("async function duelistEncounter"), MAIN_SRC.indexOf("const BUILDING_ACTIONS"));
    // Every battle goes through fightFoe(): the packed carry-on, the foe spec, memory + year
    const fight = MAIN_SRC.slice(MAIN_SRC.indexOf("async function fightFoe"), MAIN_SRC.indexOf("async function battleLost"));
    for (const k of ["const lo = resolveCarryOn({ state, config });", "moves: lo.moves", "passive: lo.passive", "foe,", "hp: state.hp", "maxHp: state.maxHp", "memory: state.battleMemory(spec.memoryOf || id) || {}", "year: state.tripYear", "foeCanvas,"]) {
      assert.ok(fight.includes(k), `duel.battle() is missing ${k}`);
    }
    assert.ok(enc.includes("await fightFoe(d.id, spec, [makeDuelistSprite(d.id, 0), makeDuelistSprite(d.id, 1)])"));
    assert.match(enc, /if \(!res \|\| res\.interrupted\) return;/);
    assert.match(enc, /state\.defeatDuelist\(d\.id, spec\.xp \|\| 0\)/);
    assert.match(DUEL, /function battle\(\{\s*playerName = 'YOUSSEF', level = 1, hp = 100, maxHp = 100, moves = \[\], passive = null,\s*foe = \{\}, playerCanvas = null, foeCanvas = null,/);
    assert.match(DUEL, /function run\(\{ playerName = 'YOUSSEF', level = 1, city = 'PARIS', playerCanvas = null, rivalCanvas = null, moves = null, opening = '', onOpener = null \} = \{\}\)/);
  });

  test("the Act IV gate runs before RIVAL FATE on a cyan sticker", () => {
    const col = MAIN_SRC.slice(MAIN_SRC.indexOf("async collect(sticker)"), MAIN_SRC.indexOf("async duelist(d)"));
    const gate = col.indexOf("if (!state.act4Unlocked) { await act4Gate(); return; }");
    assert.ok(gate > 0, "collect() must gate Act IV");
    assert.ok(gate < col.indexOf("await achillesDuel(sticker)"));
    assert.match(col, /if \(res\.clearedArc\) await celebrateArcCleared\(res\.clearedArc\)/);
  });

  test("engine → renderer: duelists + the cached defeated Set; engine routes A to hooks.duelist", () => {
    assert.equal((ENGINE.match(/defeatedDuelists: state\.defeatedDuelistsSet/g) || []).length, 2, "render + renderCleanFrame");
    assert.match(ENGINE, /case 'duelist': \{[\s\S]*?hooks\.duelist\?\.\(entity\.ref\)/);
    assert.match(MAIN_SRC, /async duelist\(d\) \{\s*if \(await storyHandles\('duelist', d\)\) return;\s*await duelistEncounter\(d\);/);
    assert.match(RENDERER, /const defeated = s\.defeatedDuelists \|\| EMPTY_SET;/);
    assert.match(RENDERER, /drawDuelBadge\(d, t, defeated\.has\(d\.id\)\)/);
    assert.match(RENDERER, /flip = f\.dest === 'HALIFAX'/);
    assert.match(RENDERER, /PROMPT_LIFT = \{[^}]*duelist:/);
  });

  test("every duelist sprite key exists, and the minimap draws undefeated duelists at MINI_SCALE 2", () => {
    const SPRITES = read("js", "game", "sprites.js");
    for (const d of world.duelists) assert.match(SPRITES, new RegExp(`\\n\\s+${d.sprite}: \\{`), `missing sprite ${d.sprite}`);
    assert.match(MINIMAP, /export const MINI_SCALE = 2;/);
    assert.match(MAIN_SRC, /minimap\.draw\(engine\.player, state\.collectedSet, now \/ 1000, state\.defeatedDuelistsSet, mmExtras\)/);
    assert.match(MINIMAP, /for \(const d of world\.duelists \|\| \[\]\) if \(!beaten\?\.has\?\.\(d\.id\)\) blip\(d\);/);
    // the 384×208 world is shown through a 192×104-tile window at 2px/tile
    assert.match(MINIMAP, /export const VIEW_W = 192;/);
    assert.match(MINIMAP, /export const VIEW_H = 104;/);
    assert.equal(WORLD_W, 384);
    assert.equal(WORLD_H, 208);
  });

  test("the debug handle exposes buildLoadout() and campaignStep()", () => {
    assert.match(MAIN_SRC, /buildLoadout: \(\) => buildLoadout\(\{ state, config \}\)/);
    assert.match(MAIN_SRC, /campaignStep: \(\) => getNextCampaignStep\(\{ state, world, config \}\)/);
  });

  test("combat.js is pure: no DOM, storage, randomness or innerHTML", () => {
    const code = COMBAT.replace(/\/\/.*$/gm, "");
    assert.doesNotMatch(code, /\b(document|window|localStorage|Math\.random|innerHTML|Date\.now)\b/);
  });

  test("config.arcs[].color matches the menu's --arc palette (night theme)", () => {
    const css = read("css", "menu.css");
    for (const a of config.arcs) {
      const cls = a.lockedUntilAllThree ? "arc-continental" : `arc-${a.id}`;
      const m = css.match(new RegExp(`^\\.${cls} \\{ --arc: (#[0-9a-f]{6}); \\}`, "m"));
      assert.ok(m, `menu.css has no .${cls} colour`);
      assert.equal(a.color.toLowerCase(), m[1], `${a.id} colour drifted from .${cls}`);
    }
  });

  test("the Trainer badge case and buildLoadout agree: a badge needs the whole arc, not just the boss", () => {
    const bc = MENU.slice(MENU.indexOf("function renderBadgeCase"), MENU.indexOf("function renderChronicles"));
    assert.match(bc, /const got = prog\.cleared;/);
    const st = campaignState(); st.load();
    st.defeatDuelist("tide_warden", 0);
    const pac = buildLoadout({ state: st, config }).badges.find((b) => b.id === "pacific");
    assert.equal(pac.earned, false, "boss beaten but stickers missing → no badge yet");
  });
});

describe("battle SFX & page shell", () => {
  const AUDIO = readFileSync(join(ROOT, "js", "game", "audio.js"), "utf8");
  const DUEL = readFileSync(join(ROOT, "js", "ui", "duel.js"), "utf8");
  const BATTLE_SFX = ["buff", "shield", "victory"];

  test("buff, shield and victory exist in the synth and the duel plays them", () => {
    for (const n of BATTLE_SFX) {
      assert.match(AUDIO, new RegExp(`\\n\\s+${n}: \\(\\) =>`), `audio has no '${n}'`);
      assert.match(DUEL, new RegExp(`audio\\.play\\('${n}'\\)`), `'${n}' is never played`);
    }
    assert.match(AUDIO, /DUCK = \{[^}]*victory: [\d.]+/, "the victory fanfare ducks the BGM");
  });

  test("buff, shield and victory play through a fake AudioContext without throwing", async () => {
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
      ({ audio } = await import(new URL("../public/travels/js/game/audio.js?battle-sfx", import.meta.url).href));
      audio.setMusicEnabled?.(false);
      audio.unlock();
      await new Promise((r) => setTimeout(r, 0));
      for (const n of BATTLE_SFX) {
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

  test("combat.js is covered by the shell checks: no innerHTML, no rAF loop, no per-frame Set", () => {
    const files = readdirSync(join(ROOT, "js"), { recursive: true }).filter((f) => f.endsWith(".js"));
    assert.ok(files.includes(join("game", "combat.js")));
    for (const f of files) {
      const code = readFileSync(join(ROOT, "js", f), "utf8").replace(/\/\/.*$/gm, "");
      assert.doesNotMatch(code, /\.(innerHTML|outerHTML)\b|insertAdjacentHTML|document\.write/, f);
    }
    const main = MAIN_SRC.slice(MAIN_SRC.indexOf("function onFrame"), MAIN_SRC.indexOf("let booted"));
    assert.doesNotMatch(main, /new (Set|Map)\(/);
    // paintCampaignDir runs every 100 ms: it must stay allocation-light and DOM-lazy
    const paint = MAIN_SRC.slice(MAIN_SRC.indexOf("function paintCampaignDir"), MAIN_SRC.indexOf("function updateCampaign"));
    assert.doesNotMatch(paint, /new (Set|Map)\(|getNextCampaignStep/);
    assert.match(paint, /if \(!force && key === dirFrom\) return;/);
    const draw = readFileSync(join(ROOT, "js", "ui", "minimap.js"), "utf8");
    const body = draw.slice(draw.indexOf("draw(player"));
    assert.match(body, /Array\.isArray\(defeatedDuelists\) \? new Set/, "only legacy array callers pay for a Set");
  });
});

// ═══ Wave 4B: balance, copy, legacy guidance, coastlines & HUD polish ═══
describe("Wave 4B: battle balance & move copy", () => {
  const DUEL = readFileSync(join(ROOT, "js", "ui", "duel.js"), "utf8");
  const BATTLE = readFileSync(join(ROOT, "js", "game", "battle.js"), "utf8");
  const COMBAT = readFileSync(join(ROOT, "js", "game", "combat.js"), "utf8");
  const MAIN = readFileSync(join(ROOT, "js", "main.js"), "utf8");
  const MENU = readFileSync(join(ROOT, "js", "ui", "menu.js"), "utf8");

  test("passive copy matches the code: +15% crit (PASSIVE_CRIT) and TIDE moves are WAVE type", () => {
    // The battle maths moved to game/battle.js; the old flavour types were folded into WAVE
    const crit = Number(BATTLE.match(/export const PASSIVE_CRIT = ([\d.]+);/)[1]);
    assert.equal(crit, 0.15);
    const pct = Number(config.firstArcPassives.atlantic.desc.match(/\+(\d+)% critical/)[1]);
    assert.equal(pct / 100, crit, "the Atlantic passive text states the real crit bonus");
    assert.equal(config.firstArcPassives.atlantic.kind, "crit_boost");
    assert.match(BATTLE, /passive\?\.kind === 'wave_boost' && m\.type === 'WAVE'/, "Saltwater Grit boosts WAVE moves");
    assert.match(BATTLE, /TIDE: 'WAVE', SOLAR: 'WAVE'/, "older TIDE / SOLAR labels still count as WAVE");
    assert.equal(config.arcMoves.fundy_tidebreak.type, "WAVE");
    const mul = Number(BATTLE.match(/export const PASSIVE_MUL = ([\d.]+);/)[1]);
    assert.match(config.firstArcPassives.pacific.desc, new RegExp(`\\+${Math.round((mul - 1) * 100)}% damage`));
  });

  test("every slot-4 recovery move is capped at pp: 2 per battle (SECOND WIND: heal 22, no guard)", () => {
    const heals = [...COMBAT.matchAll(/^ {2}(\w+): \{\n([\s\S]*?)\n {2}\},/gm)].filter(([, , body]) => /\bheal: \d+/.test(body));
    assert.ok(heals.length >= 6, "LARACHE ATAY, PAELLA, ESPETO, MINT TEA, CAFÉ SNACK, SECOND WIND");
    for (const [, id, body] of heals) assert.match(body, /\bpp: 2\b/, `${id} has pp: 2`);
    const sw = COMBAT.match(/second_wind: \{\n([\s\S]*?)\n {2}\},/)[1];
    assert.match(sw, /heal: 22/);
    assert.doesNotMatch(sw, /effect: 'guard'/, "no stacked guard on top of the heal");
    // …and the live loadout carries them
    const st = campaignState(); st.load();
    const s4 = buildLoadout({ state: st, config }).moves[3];
    assert.ok(s4.heal > 0 && !s4.power, "slot 4 is the recovery slot");
    assert.equal(s4.pp, 2);
    clearArc(st, "med");
    const atay = buildLoadout({ state: st, config }).moves[3];
    assert.equal(atay.id, "larache_atay");
    assert.equal(atay.pp, 2);
  });

  test("MEDINA TEMPEST is strong but not immortal: power 26, heal 12", () => {
    const m = config.orderSynergies["med>pacific>atlantic"].move;
    assert.equal(m.power, 26);
    assert.equal(m.heal, 12);
  });

  test("battle(): PP tracked per move, shown as PP x/y, spent moves refused with a bump", () => {
    // Rules live in game/battle.js (covered numerically in travels-battle.test.mjs)
    assert.match(BATTLE, /pp: Number\.isInteger\(m\?\.pp\) && m\.pp > 0 \? m\.pp : null/, "normalizeMove keeps a positive integer pp");
    assert.match(BATTLE, /pp: moves\.map\(\(m\) => \(m\.pp \? m\.pp : null\)\)/, "uses left per move index");
    assert.match(DUEL, /`PP \$\{ppLeft\[i\]\}\/\$\{m\.pp\}`/);
    assert.match(DUEL, /const NO_PP_LINE = 'No uses left for this battle!';/);
    const loop = DUEL.slice(DUEL.indexOf("const spent = (i) =>"), DUEL.indexOf("await play(events);"));
    assert.match(loop, /if \(refused\) \{[^\n]*\n\s*audio\.play\('bump'\);\s*await step\(say\(refused\.reason === 'redtape' \? RED_TAPE_LINE : NO_PP_LINE/);
    const turn = BATTLE.slice(BATTLE.indexOf("export function resolveTurn"), BATTLE.indexOf("export function battleResult"));
    assert.ok(turn.indexOf("b.turns++") > turn.indexOf("kind: 'blocked'"), "a refused pick is not a turn");
    assert.ok(BATTLE.indexOf("me.pp[i]--") > 0, "PP is only spent when a move actually goes off");
  });

  test("foe AI: every heal (emergency or rotation) counts, capped at 2 per battle", () => {
    // The foe AI moved to game/battle.js (chooseFoeMove → foePlan)
    assert.match(BATTLE, /export const FOE_MAX_HEALS = 2;/);
    const ai = BATTLE.slice(BATTLE.indexOf("export function chooseFoeMove"), BATTLE.indexOf("function endOfRound"));
    assert.match(ai, /const i = foePlan\(b\);[\s\S]*?b\.foeHeals\+\+/, "one counter for every heal the foe uses");
    assert.match(ai, /const healsLeft = b\.foeHeals < FOE_MAX_HEALS;/);
    assert.match(ai, /isHeal\(m\) && \(f\.hp >= f\.max \* 0\.8 \|\| !healsLeft\)/, "rotation skips heals once the cap is hit");
    assert.doesNotMatch(ai.slice(ai.indexOf("function foePlan(")), /foeHeals\+\+/, "foePlan never double-counts");
  });

  test("battle intro + Rival Fate's turn 1 heal / prep line", () => {
    assert.match(DUEL, /`\$\{F\.name\} \(\$\{F\.title\}\) challenges you!`/);
    assert.doesNotMatch(DUEL, /wants to battle!`\)\);\n\n {6}for/, "no 'TITLE NAME wants to battle!' in battle()");
    assert.match(DUEL, /if \(m1\.heal > 0 && !m1\.power\) \{[\s\S]*?takes a breath\. \$\{city\} is one flight away\./);
  });

  test("boss victory lines praise without handing over the badge early", () => {
    for (const id of ["tide_warden", "gale_captain", "atlas_mirage"]) {
      const line = config.duelists[id].victoryLine;
      assert.ok(line.length > 20);
      assert.doesNotMatch(line, /BADGE|badge/, `${id} leaves the badge to celebrateArcCleared`);
    }
  });

  test("arc-clearing boss wins: celebrateArcCleared announces the move & +150 XP, never twice", () => {
    const win = MAIN.slice(MAIN.indexOf("const r = state.defeatDuelist(d.id"), MAIN.indexOf("// Lost: a cozy regroup"));
    assert.match(win, /const duelXp = r\.clearedArc \? Math\.max\(0, r\.xp - XP_REWARD\.arc\) : r\.xp;/);
    assert.match(win, /if \(!r\.clearedArc\) for \(const m of newMoves\(before, after\)\)/);
    assert.match(win, /if \(r\.clearedArc\) await celebrateArcCleared\(r\.clearedArc\);/);
    const cel = MAIN.slice(MAIN.indexOf("async function celebrateArcCleared"), MAIN.indexOf("async function act4Gate"));
    assert.match(cel, /\+\$\{XP_REWARD\.arc\} XP arc bonus/);
    assert.match(cel, /ORDER SYNERGY MOVE: .*SIGNATURE slot \(Slot 1\)/);
    assert.match(cel, /state\.arcOrder\.length >= campaignArcs\.length && state\.injuryStage !== 'none'/, "no second ACT IV UNLOCKED for saves past the Achilles story");
    assert.match(MENU, /fuses your journey into a signature Synergy Move in Slot 1/);
    assert.doesNotMatch(MENU, /a 4th move/);
  });

  test("losing a battle respawns at the last rest stop with full HP; 3 losses offer an easier try", () => {
    // Phase 1 replaces the old "max(pre-battle HP, 35)" regroup (build spec: losses)
    const enc = MAIN.slice(MAIN.indexOf("async function duelistEncounter"), MAIN.indexOf("const BUILDING_ACTIONS"));
    const lost = MAIN.slice(MAIN.indexOf("async function battleLost"), MAIN.indexOf("async function earnStamp"));
    assert.match(enc, /await battleLost\(d\.id, name, spec\.defeatLine, speaker\);/);
    assert.match(lost, /const losses = state\.recordLoss\(id\);/);
    assert.match(lost, /const r = respawnPoint\(\);/);
    assert.match(lost, /engine\.setMap\(mapOf\(r\.map\) \|\| world, r\.x, r\.y, r\.dir\);\s*state\.restoreAll\(\);/);
    assert.match(lost, /if \(losses >= 3 && !state\.hasFlag\(easierFlag\(id\)\)\)/);
    assert.match(MAIN, /const foe = easier \? easierFoe\(scaleFoe\(spec, state\.level\)\) : spec;/);
    assert.doesNotMatch(enc, /state\.healHp\(60 - state\.hp\)/);
    assert.doesNotMatch(MAIN, /LOSS_HP_FLOOR/);
  });

  test("every move & foe type has its own pill colour", () => {
    const css = readFileSync(join(ROOT, "css", "game.css"), "utf8");
    const types = new Set();
    for (const d of Object.values(config.duelists)) for (const m of d.moves) types.add(m.type);
    for (const m of Object.values(config.arcMoves)) types.add(m.type);
    for (const s of Object.values(config.orderSynergies)) types.add(s.move.type);
    for (const [, t] of COMBAT.matchAll(/type: '([A-Z]+)'/g)) types.add(t);
    for (const t of types) assert.match(css, new RegExp(`\\.t-${t.toLowerCase()} \\{ --type: #[0-9a-f]{6}; \\}`), `.t-${t.toLowerCase()}`);
  });
});

describe("Wave 4B: Prof. Atlas & legacy saves", () => {
  const MAIN = readFileSync(join(ROOT, "js", "main.js"), "utf8");

  test("healed + rebooked legacy saves are guided through open Arcs I–III (honouring the active arc)", () => {
    const st = campaignState(); st.load();
    st.setInjuryStage("boot");
    let s = getNextCampaignStep({ state: st, world, config });
    assert.equal(s.isAct4, true, "the boot always comes first");
    st.completeStep("the_comeback", "rehab_rest");
    st.setInjuryStage("recovered");
    s = getNextCampaignStep({ state: st, world, config });
    assert.match(s.label, /Rebook the Grand Continental for 2027/, "not rebooked yet: the comeback comes first");
    st.completeStep("the_comeback", "rebook_2027");
    s = getNextCampaignStep({ state: st, world, config });
    assert.equal(s.isAct4, false);
    assert.equal(s.arc.id, "pacific");
    assert.ok(st.setActiveArc("med"));
    s = getNextCampaignStep({ state: st, world, config });
    assert.equal(s.arc.id, "med", "SET ACTIVE ARC is respected");
    for (const id of ARC_IDS) clearArc(st, id);
    s = getNextCampaignStep({ state: st, world, config });
    assert.equal(s.isAct4, true, "every arc done → back to the 2027 stickers");
    assert.match(s.label, /2027 sticker/);
  });

  test("Prof. Atlas: full briefing once (atlas_briefed), then a 1-line check-in + the arc picker", () => {
    const brief = MAIN.slice(MAIN.indexOf("const atlasBriefed"), MAIN.indexOf("/** Badge, reward move"));
    assert.match(brief, /state\.hasFlag\('atlas_briefed'\)/);
    assert.match(brief, /state\.setFlag\('atlas_briefed'\)/);
    assert.match(brief, /state\.injuryStage === 'none' \|\| openArcs\(\)\.length > 0/, "the picker survives the Achilles story while arcs remain");
    assert.match(brief, /if \(!atlasHasCampaignTalk\(\)\) return;/);
    assert.match(brief, /dialogue\.ask\('Which arc will you follow\?'/);
    assert.match(MAIN, /const atlasCheckIn = story\.legacy && npc\.id === 'prof' && atlasBriefed\(\) && atlasHasCampaignTalk\(\);\s*if \(!atlasCheckIn\) await dialogue\.say\(npcLines\(npc\), npc\.name\);/);
  });
});

describe("Wave 4B: coastlines, minimap & HUD contrast", () => {
  const inRing = ([x, y], ring) => {
    let c = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i], [xj, yj] = ring[j];
      if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
    }
    return c;
  };

  test("all 27 fly pins sit on land (inside a continent, outside every lake)", () => {
    const pins = Object.entries(config.flyGeo);
    assert.equal(pins.length, 27);
    for (const [id, p] of pins) {
      assert.ok(config.continents.some((ring) => inRing(p, ring)), `${id} ${p} is on land`);
      assert.ok(!(config.lakes || []).some((ring) => inRing(p, ring)), `${id} ${p} is not in a lake`);
    }
  });

  test("coastline rings are well-formed [lon, lat] polygons; the Eurasia & North America outlines never cross themselves", () => {
    const crosses = (a, b, c, d) => {
      const o = (p, q, r) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]));
      return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0;
    };
    for (const ring of [...config.continents, ...config.lakes]) {
      assert.ok(ring.length >= 4);
      for (const [lon, lat] of ring) assert.ok(Math.abs(lon) <= 180 && Math.abs(lat) <= 90);
    }
    // The two big detailed outlines (the ones every map view shows)
    const big = config.continents.filter((r) => r.length > 150);
    assert.ok(big.length >= 2);
    for (const r of [...big, ...config.lakes]) {
      for (let i = 0; i < r.length - 1; i++) {
        for (let j = i + 2; j < r.length - 1; j++) {
          if (i === 0 && j === r.length - 2) continue;
          assert.ok(!crosses(r[i], r[i + 1], r[j], r[j + 1]), `edges ${i} and ${j} cross`);
        }
      }
    }
    // Key coasts are water just offshore
    const sea = [[-4.42, 36.5], [7.26, 43.55], [-5.6, 35.95], [-63.5, 44.3], [-126.3, 49.0], [-123.6, 49.25], [-85, 60], [-82, 43.6]];
    for (const p of sea) {
      const land = config.continents.some((r) => inRing(p, r)) && !config.lakes.some((r) => inRing(p, r));
      assert.ok(!land, `${p} is water`);
    }
  });

  test("the menu map is drawn as vector land (lakes cut out) at device density, with no per-pixel pass", () => {
    const menu = readFileSync(join(ROOT, "js", "ui", "menu.js"), "utf8");
    const geo = menu.slice(menu.indexOf("function renderGeoCanvas"), menu.indexOf("function declutter"));
    assert.match(geo, /pathOf\(config\.continents \|\| \[\]\)/);
    assert.match(geo, /pathOf\(config\.lakes \|\| \[\]\)/);
    assert.match(geo, /globalCompositeOperation = 'destination-out'/);
    assert.doesNotMatch(geo, /getImageData|putImageData/, "no per-pixel raster pass");
    assert.match(menu, /const geoScale = \(\) =>/);
    assert.match(menu, /width: '12px', height: '12px'/, "WORLD pins are 12px");
    const css = readFileSync(join(ROOT, "css", "menu.css"), "utf8");
    assert.match(css, /button\.pin::before \{ content: ''; position: absolute; inset: -5px;/, "≥20px hit area");
  });

  test("the minimap is the HD 176×96 desktop map, hidden indoors and on phones", () => {
    const css = readFileSync(join(ROOT, "css", "game.css"), "utf8");
    const sizes = [...css.matchAll(/\.minimap canvas \{ width: (\d+)px; height: (\d+)px;/g)].map((m) => [Number(m[1]), Number(m[2])]);
    assert.deepEqual(sizes, [[176, 96]]);
    assert.ok(Math.abs(176 / 96 - 384 / 208) < 0.02, "the 384×208 backing still fits the box");
    assert.match(css, /\.minimap\.is-indoor \{ display: none; \}/);
    const phone = css.slice(css.indexOf("@media (max-width: 700px) {\n  .hud-tl"));
    assert.match(phone, /\.hud-br \{ display: none; \}/, "no radar over phone terrain");
    const mm = readFileSync(join(ROOT, "js", "ui", "minimap.js"), "utf8");
    assert.match(mm, /classList\.toggle\('is-indoor', indoor\)/);
  });

  test("day theme: quest-tracker arc name & compass meet AA contrast on #fcf8ee", () => {
    const css = readFileSync(join(ROOT, "css", "game.css"), "utf8");
    const lum = (hex) => {
      const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
        .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
      return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
    };
    const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
    for (const sel of ["qt-arc-name", "qt-dir"]) {
      const m = css.match(new RegExp(`\\[data-theme="day"\\] \\.${sel} \\{[^}]*color: (#[0-9a-f]{6})`));
      assert.ok(m, `${sel} has a day colour`);
      assert.ok(ratio(m[1], "#fcf8ee") >= 4.5, `${sel} ${m[1]} ≥ 4.5:1`);
    }
  });
});
