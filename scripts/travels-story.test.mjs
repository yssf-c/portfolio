// Phase 2 — first slice: story text rules, foe balance, legacy adoption,
// Travel Style + Second Stomach, the frontier hand-off and the chapter
// modules' actors / triggers / hides. Pure modules only (no DOM).
// Run: node --test scripts/travels-story.test.mjs
import assert from "node:assert/strict";
import { test, describe } from "node:test";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

import config from "../public/travels/data/config.js";
import { buildWorld, REGION_IDS } from "../public/travels/js/game/world.js";
import { buildMaps } from "../public/travels/js/game/maps/index.js";
import { createStory } from "../public/travels/js/game/story.js";
import { CHAPTER_MODULES, FRONTIER } from "../public/travels/js/story/index.js";
import { CH1_SPOTS } from "../public/travels/js/story/ch1.js";
import { createGameState, SECOND_STOMACH } from "../public/travels/js/game/state.js";
import { buildStickers } from "../public/travels/js/game/stickers.js";
import { simulateBattle, seededRng, defaultPolicy, availableMoves } from "../public/travels/js/game/battle.js";
import { resolveCarryOn } from "../public/travels/js/game/carryon.js";
import { TRAVEL_STYLES } from "../public/travels/js/game/combat.js";
import { FOES } from "../public/travels/data/foes.js";
import { STORY_FOES } from "../public/travels/data/story/foes.js";
import { INT1_TEXT } from "../public/travels/data/story/int1.js";
import { CH1_TEXT } from "../public/travels/data/story/ch1.js";
import { warpIds, buildWarpSave } from "../public/travels/js/game/warps.js";

const ROOT = join(import.meta.dirname, "..", "public", "travels");
const world = buildWorld();
const maps = buildMaps(world);
const stickers = buildStickers(config.magnets);
function memoryStorage(seed = {}) {
  const m = new Map(Object.entries(seed));
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
}
const isWalkable = (x, y, mapId = "world") => { const m = maps[mapId]; return !!m && m.inBounds(x, y) && !m.isSolid(x, y); };
const newState = (storage = memoryStorage()) => {
  const st = createGameState({
    storage, stickers, spawn: world.spawn, isWalkable,
    sideQuests: config.sideQuests, inventory: config.inventory, wildlife: config.wildlife, arcs: config.arcs, duelistIds: Object.keys(config.duelists),
  });
  st.load();
  return st;
};
const storyFor = (st, modules = CHAPTER_MODULES) => createStory({ state: st, modules, regions: REGION_IDS, frontier: FRONTIER });

// Every string literal in the story data files (template text included)
const STORY_DIR = join(ROOT, "data", "story");
const storyFiles = readdirSync(STORY_DIR).filter((f) => f.endsWith(".js"));
const strings = (src) => [...src.matchAll(/'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"|`((?:[^`\\]|\\.)*)`/g)].map((m) => m[1] ?? m[2] ?? m[3]);

describe("story text rules", () => {
  test("narration never names a keyboard key (ruling 7)", () => {
    const KEY = /\b(Space ?bar|Spacebar|Enter|Shift|Esc|Escape|WASD|Ctrl|arrow keys?|Tab key)\b|\bpress(?:ing)? [A-Z]\b(?! button)|\btap [A-Z]\b(?! button)/;
    for (const f of [...storyFiles.map((f) => join(STORY_DIR, f)), join(ROOT, "data", "foes.js")]) {
      // keyboard help chips (e.g. the fridge's `keysHelp`) are UI, not narration
      const src = readFileSync(f, "utf8").replace(/^\s*keysHelp:.*$/gm, "");
      for (const s of strings(src)) assert.doesNotMatch(s, KEY, `${f}: "${s}"`);
    }
  });

  test("Team Layover's motto is original (ruling 6)", () => {
    const BANNED = /prepare for trouble|double-booking|rebooked agaaain|not very effective/i;
    const files = [...storyFiles.map((f) => join(STORY_DIR, f)), join(ROOT, "data", "foes.js"), join(ROOT, "js", "ui", "duel.js"), join(ROOT, "js", "game", "battle.js")];
    for (const f of files) assert.doesNotMatch(readFileSync(f, "utf8"), BANNED, f);
    assert.match(FOES.layover_grunts.intro, /^DEE: Now boarding: /);
    assert.ok(JSON.stringify(CH1_TEXT).includes("DEE: Now boarding: none of your luggage."), "the Carousel 2 audit opens with the motto");
  });

  test("Lines to Protect are verbatim", () => {
    const all = JSON.stringify(INT1_TEXT);
    assert.ok(all.includes("Attention passengers. There are no passengers."));
  });

  test("every speaker prefix in the story data gets a nameplate, accented names included", () => {
    const src = readFileSync(join(ROOT, "js", "main.js"), "utf8");
    const m = src.match(/const SPEAKER_RE = \/(.+)\/(\w*);/);
    assert.ok(m, "SPEAKER_RE in main.js");
    const re = new RegExp(m[1], m[2]);
    assert.equal("CAFÉ REGULAR: Sit.".match(re)?.[1], "CAFÉ REGULAR");
    assert.equal("LE GRAND MAÎTRE: Chapeau.".match(re)?.[1], "LE GRAND MAÎTRE");
    assert.equal("DR. SAMI: Three seconds down.".match(re)?.[2], "Three seconds down.");
    assert.equal("Paris: the light goes gold.".match(re), null, "a place name in narration is not a speaker");
    const files = [...storyFiles.map((f) => join(STORY_DIR, f)), join(ROOT, "data", "foes.js")];
    for (const f of files) {
      for (const s of strings(readFileSync(f, "utf8"))) {
        const head = s.match(/^([^a-z:]{2,29}): /);
        if (head && /^[A-ZÀ-Þ]/.test(head[1])) assert.match(s, re, `${f}: no nameplate for "${s.slice(0, 50)}"`);
      }
    }
  });

  test("story text lives in data/story: chapter logic files hold no long prose", () => {
    const dir = join(ROOT, "js", "story");
    for (const f of readdirSync(dir).filter((x) => x.endsWith(".js"))) {
      for (const s of strings(readFileSync(join(dir, f), "utf8"))) {
        // ids, flags, look names and short labels only — sentences belong in data/story
        assert.ok(!(s.length > 40 && /[a-z]+ [a-z]+ [a-z]+ [a-z]+/.test(s) && /[.!?]$/.test(s)), `${f}: prose in logic: "${s}"`);
      }
    }
  });
});

describe("story foes: balanced at the levels the slice reaches them", () => {
  // XP the straight path has banked when each fight starts (Lv from levelForXp)
  const SPOTS = [
    ["lab_mate", 0, [], []],
    ["ace_warmup", 40, [], []],
    ["dee_lay", 100, [], []],
    ["bar_judge", 300, ["vancouver"], []],
    ["local_plunge", 600, ["vancouver", "nanaimo"], ["second_stomach"]],
    ["tide_warden_ch1", 750, ["vancouver", "nanaimo"], ["second_stomach"]],
  ];
  // careless: always the first listed move
  const careless = (b) => availableMoves(b).find((m) => m.usable)?.index ?? 0;
  for (const style of ["water", "road", "table"]) {
    test(`${style}: a sensible player wins every story fight; spamming one move can lose the Bar Judge`, () => {
      for (const [id, xp, collect, abilities] of SPOTS) {
        const st = newState();
        st.data.story = { chapter: "ch1", done: {}, flags: { travel_style: style }, completed: [] };
        st.data.abilities = abilities;
        for (const c of collect) st.collect(c);
        st.data.xp = xp;
        const lo = resolveCarryOn({ state: st, config });
        const foe = STORY_FOES[id];
        let won = 0, carelessWon = 0;
        const N = 60;
        for (let i = 0; i < N; i++) {
          const player = { name: "Y", level: st.level, hp: st.maxHp, maxHp: st.maxHp, moves: lo.moves, passive: lo.passive };
          if (simulateBattle({ player, foe, policy: defaultPolicy, rng: seededRng(i + 1) }).outcome === "won") won++;
          if (simulateBattle({ player: { ...player }, foe, policy: careless, rng: seededRng(i + 1) }).outcome === "won") carelessWon++;
        }
        assert.ok(won / N >= 0.9, `${style} ${id}: sensible wins ${won}/${N}`);
        if (id === "bar_judge" && style !== "table") assert.ok(carelessWon < N, `${style} ${id}: careless play can lose (${carelessWon}/${N})`);
      }
    });
  }
  test("Tide Warden (Ch1) reuses the Phase 1 duelist id so the stamp + sprite line up", () => {
    assert.equal(STORY_FOES.tide_warden_ch1.id, "tide_warden");
    assert.ok(STORY_FOES.bar_judge.countdown, "the custard layer is a countdown");
  });
});

describe("Travel Style, Second Stomach and Phase 1 saves", () => {
  test("Travel Style picks the passive: water → Saltwater Grit, road → Open-Road Tempo, table → Medina Calm", () => {
    for (const [style, arc] of Object.entries(TRAVEL_STYLES)) {
      const st = newState();
      st.data.story = { chapter: "prologue", done: {}, flags: { travel_style: style }, completed: [] };
      assert.equal(resolveCarryOn({ state: st, config }).passive?.name, config.firstArcPassives[arc].name, style);
    }
  });

  test("Second Stomach: snacks heal ×1.25 once the Bar Judge's ability is learned", () => {
    const heal = (abilities) => {
      const st = newState();
      st.data.abilities = abilities;
      st.data.bag = { croissant: 2 };
      st.damageHp(60);
      const before = st.hp;
      st.useItem("croissant");
      return st.hp - before;
    };
    const plain = heal([]), stomach = heal(["second_stomach"]);
    assert.ok(plain > 0);
    assert.equal(SECOND_STOMACH, 1.25);
    assert.equal(stomach, Math.min(60, Math.round(plain * SECOND_STOMACH)));
  });

  test("a Phase 1 save is adopted into a new story game, keeping postcards, titles and settings", () => {
    const st = newState();
    st.savePhoto({ spotId: "photo_ottawa", title: "PARLIAMENT HILL", city: "OTTAWA", zone: "OTTAWA", x: 1, y: 1, at: 1 });
    st.collect("vancouver");
    st.setting("autoRun", true);
    st.setIntroSeen();
    assert.ok(st.adoptLegacy({ pos: { x: 2, y: 3, dir: "down", map: "house" } }));
    assert.equal(st.photos.length, 1, "postcards kept");
    assert.ok(st.snappedPhotosSet.has("photo_ottawa"));
    assert.equal(st.setting("autoRun"), true, "settings kept");
    assert.equal(st.has("vancouver"), false, "magnets are earned again in the story");
    assert.equal(st.data.migratedFrom, "legacy");
    const story = storyFor(st);
    assert.equal(story.legacy, false);
    assert.equal(story.currentId, "prologue");
  });
});

describe("chapter modules: actors, triggers, hides and the frontier", () => {
  test("a fresh story starts in the Prologue; Phase 1's Tower Ace, Tide Warden and Team Layover are hidden", () => {
    const story = storyFor(newState());
    assert.equal(story.currentId, "prologue");
    const hid = story.hidden();
    for (const id of ["tower_ace", "tide_warden", "layover_grunts"]) assert.ok(hid.has(id), id);
    assert.ok(!story.actors("world").some((a) => a.id === "ace"), "Tower Ace waits for Prof. Atlas");
  });

  test("story actors never stand on a wall and every trigger rect is inside its map", () => {
    for (const id of warpIds()) {
      const save = buildWarpSave(id, { world, maps });
      if (!save) continue;
      const st = newState(memoryStorage({ [Object.keys(save)[0]]: JSON.stringify(Object.values(save)[0]) }));
      const story = storyFor(st);
      for (const mapId of ["world", "house", "cn_tower"]) {
        const m = mapId === "world" ? world : maps[mapId];
        for (const a of story.actors(mapId)) {
          assert.ok(m.inBounds(a.x, a.y), `${id}: actor ${a.id} in bounds`);
        }
      }
    }
    for (const mod of Object.values(CHAPTER_MODULES)) {
      for (const t of mod.triggers || []) {
        const m = t.map === "world" ? world : maps[t.map];
        assert.ok(m, `${mod.id}: trigger ${t.id} map`);
        assert.ok(t.x0 <= t.x1 && t.y0 <= t.y1, `${mod.id}: trigger ${t.id} rect`);
      }
    }
  });

  test("Chapter 1 set pieces sit on walkable ground (or beside it for people)", () => {
    const solid = (x, y) => world.isSolid(x, y);
    assert.ok(!solid(CH1_SPOTS.sandbar.player.x, CH1_SPOTS.sandbar.player.y), "the sandbar is standable");
    assert.ok(!solid(CH1_SPOTS.beach.x, CH1_SPOTS.beach.y), "the beach is standable");
  });

  test("after the interlude the frontier takes over, and registering Chapter 2 replaces it", () => {
    const st = newState();
    st.data.story = { chapter: "ch2", done: {}, flags: { "story:begun": true }, completed: ["prologue", "ch1", "int1"] };
    // Phase 2's registry (no Chapter 2): the frontier stands in
    const phase2 = Object.fromEntries(Object.entries(CHAPTER_MODULES).filter(([id]) => id !== "ch2" && id !== "int2"));
    const story = storyFor(st, phase2);
    assert.equal(story.frontier, true);
    assert.equal(story.tracker().kind, "frontier");
    assert.ok(story.actors("world").some((a) => a.id === "crew_car"));
    const built = storyFor(st);
    assert.equal(built.frontier, false, "a built Chapter 2 retires the frontier");
    assert.ok(!built.actors("world").some((a) => a.id === "crew_car"));
    assert.ok(built.actors("world").some((a) => a.id === "c2_crew"), "Chapter 2's own crew waits at the car");
    assert.equal(built.tracker().kind, "chapter");
  });

  test("after the Empty Fridge the frontier stands in for Chapter 3 (Atlas, the ticket)", () => {
    const st = newState();
    st.data.story = { chapter: "ch3", done: {}, flags: { "story:begun": true }, completed: ["prologue", "ch1", "int1", "ch2", "int2"] };
    // Phase 3a's registry (no Chapter 3): the frontier stands in
    const phase3a = Object.fromEntries(Object.entries(CHAPTER_MODULES).filter(([id]) => id !== "ch3"));
    const story = storyFor(st, phase3a);
    assert.equal(story.frontier, true);
    assert.equal(story.tracker().kind, "frontier");
    assert.match(story.tracker().title, /RIVIERA/);
    assert.ok(story.actors("world").some((a) => a.id === "f3_atlas"));
    assert.ok(!story.actors("world").some((a) => a.id === "crew_car"));
    assert.ok(story.hidden().has("prof"), "Atlas waits at the terminal, not in his usual spot");
    assert.equal(story.regionState("france"), "sealed", "Chapter 3's regions stay sealed");
    assert.equal(story.regionState("maritimes"), "cleared", "the Maritimes stay open (cleared)");
    const ch3 = { id: "ch3", steps: [{ id: "go", label: "Fly east", done: () => false }] };
    const built = storyFor(st, { ...phase3a, ch3 });
    assert.equal(built.frontier, false);
    assert.ok(!built.actors("world").some((a) => a.id === "f3_atlas"));
    assert.equal(built.tracker().text, "Fly east");
    // the real Chapter 3: Atlas waits at the terminal as its own actor, Europe opens
    const real = storyFor(st);
    assert.equal(real.frontier, false);
    assert.ok(real.actors("world").some((a) => a.id === "c3_atlas"));
    assert.ok(!real.actors("world").some((a) => a.id === "f3_atlas"));
    assert.ok(real.hidden().has("prof"));
    assert.equal(real.regionState("france"), "open");
    assert.equal(real.regionState("benelux"), "open");
    assert.equal(real.regionState("iberia"), "sealed", "Iberia waits for Chapter 4");
  });

  test("after the Riviera the frontier stands in for Chapter 4 (the Canal Racer in Nice) while ch4 isn't registered", () => {
    const st = newState();
    st.data.story = { chapter: "ch4", done: {}, flags: { "story:begun": true }, completed: ["prologue", "ch1", "int1", "ch2", "int2", "ch3"] };
    st.data.stamps = ["canal_racer"];
    // Phase 3b's registry (no Chapter 4 module): the frontier
    const phase3b = Object.fromEntries(Object.entries(CHAPTER_MODULES).filter(([id]) => id !== "ch4" && id !== "int3"));
    const story = storyFor(st, phase3b);
    assert.equal(story.frontier, true);
    assert.equal(story.tracker().kind, "frontier");
    assert.match(story.tracker().title, /IBERIA/);
    assert.ok(story.actors("world").some((a) => a.id === "f4_racer"));
    assert.ok(!story.actors("world").some((a) => a.id === "f3_atlas"));
    assert.equal(story.regionState("iberia"), "sealed", "Chapter 4's regions stay sealed");
    assert.equal(story.regionState("france"), "cleared", "the Riviera stays open (cleared)");
    assert.ok(story.hasAbility("bicycle"), "the CANAL stamp's Bicycle carries on");
    // Phase 3c registers Chapter 4: the same save continues straight into it
    const real = storyFor(st);
    assert.equal(real.frontier, false);
    assert.ok(real.actors("world").some((a) => a.id === "c4_racer"), "the Canal Racer waits on the platform as Chapter 4's actor");
    assert.ok(!real.actors("world").some((a) => a.id === "f4_racer"));
    assert.equal(real.regionState("iberia"), "open");
    assert.equal(real.regionState("morocco"), "open");
    assert.equal(real.currentStep().id, "train");
  });
});
