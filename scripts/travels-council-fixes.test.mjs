// Review fixes (the council pass on t3/travels-curiosity): each test pins one
// bug the reviewers found, against the real engine / state / story modules
// rather than hand-shaped mocks — the gap that let these through.
//
// Run: node --test scripts/travels-council-fixes.test.mjs
import { test, describe } from "node:test";
import assert from "node:assert/strict";

import { createBattle, availableMoves, resolveTurn, normalizeMove } from "../public/travels/js/game/battle.js";
import { kitFoe } from "../public/travels/js/ui/duel.js";
import { TECH } from "../public/travels/data/techniques.js";
import { packHasFree, costAt } from "../public/travels/js/game/carryon.js";
import { packReport, repackSlot } from "../public/travels/js/game/kit.js";
import { createGameState, STORAGE_KEY } from "../public/travels/js/game/state.js";
import { createStory } from "../public/travels/js/game/story.js";
import { CHAPTER_MODULES, FRONTIER } from "../public/travels/js/story/index.js";
import { CURIOSITY } from "../public/travels/js/story/curiosity.js";
import { createNotes } from "../public/travels/js/game/curiosity.js";
import { CANADA_FLAGS } from "../public/travels/js/story/curio/canada.js";
import { WOUND } from "../public/travels/js/story/curio/europe.js";
import { dayIndex } from "../public/travels/js/game/comeback.js";
import { createTransitions } from "../public/travels/js/ui/transitions.js";

const me = (moves, extra = {}) => ({ name: "YOUSSEF", level: 10, hp: 100, maxHp: 100, moves, ...extra });
const foe = (extra = {}) => ({
  id: "dummy", name: "DUMMY", level: 10, maxHp: 500, type: "MIXED",
  moves: [{ id: "poke", label: "POKE", type: "MIXED", power: 4 }, { id: "jab", label: "JAB", type: "MIXED", power: 6 }], ...extra,
});
const MID = () => 0.5;

describe("duel screen reads the real engine", () => {
  test("composure: the gems show f.comp (current), not f.composure (the full count)", () => {
    const b = createBattle({ player: me([TECH.a7iii_flash]), foe: foe({ composure: 3, weak: ["GEAR", "WAVE"] }), rng: MID });
    assert.equal(b.foe.composure, 3);
    b.foe.comp = 1;
    const k = kitFoe(b);
    assert.equal(k.composure, 1);
    assert.equal(k.max, 3);
    b.foe.comp = 0; b.foe.flustered = 1;
    assert.equal(kitFoe(b).composure, 0, "after a BREAK the gems are empty, not refilled");
  });

  test("LUCID: the committed second intent (b.intentNext, an index) shows as THEN", () => {
    const b = createBattle({ player: me([TECH.a7iii_flash]), foe: foe(), rng: MID });
    b.intent = { index: 0, id: "poke", weight: "LIGHT" };
    b.intentNext = 1;
    const it = kitFoe(b).intent;
    assert.ok(it, "an intent");
    assert.ok(it.next, "a second intent");
    assert.equal(it.next.label, "JAB");
  });
});

describe("PENCIL LINE never re-runs a once-per-duel technique", () => {
  test("after HOMEWARD BOUND there is nothing to trace", () => {
    const b = createBattle({ player: me([TECH.homeward_bound, TECH.pencil_line]), foe: foe(), rng: MID });
    b.player.lastTech = b.player.moves[0];
    const pencil = availableMoves(b).find((a) => a.move?.id === "pencil_line" || a.id === "pencil_line");
    assert.ok(pencil, "pencil line listed");
    assert.equal(pencil.usable, false);
    assert.equal(pencil.reason, "nothing");
  });
});

describe("cleanse clears RED TAPE too", () => {
  test("a cleansing move ends redtape and says so", () => {
    const cleanse = normalizeMove({ id: "calm", label: "CALM", type: "SOUL", heal: 5, cleanse: true });
    const b = createBattle({ player: me([cleanse]), foe: foe(), rng: MID });
    b.player.status.redtape = 2;
    const events = resolveTurn(b, 0);
    assert.equal(b.player.status.redtape, 0);
    assert.ok(events.some((e) => e.kind === "status" && e.status === "redtape" && e.on === false));
  });
});

describe("the pack rule counts costs at rank", () => {
  const rankII = (id) => (id === "a7iii_flash" ? 2 : 1);
  test("Rank II A7III FLASH is the free technique", () => {
    assert.equal(TECH.a7iii_flash.cost, 1);
    assert.equal(costAt("a7iii_flash", rankII), 0);
    assert.equal(packHasFree(["a7iii_flash"]), false);
    assert.equal(packHasFree(["a7iii_flash"], rankII), true);
    assert.equal(packReport(["a7iii_flash"], rankII).free, true);
  });
  test("a hand repack keeps working when the only free one is free by rank", () => {
    const other = Object.keys(TECH).find((id) => !TECH[id].snack && !TECH[id].builtin && TECH[id].cost > 0 && id !== "a7iii_flash");
    const r = repackSlot(["a7iii_flash"], 1, other, rankII);
    assert.equal(r.ok, true);
  });
});

describe("save: old packs, snacks, a held position", () => {
  const mem = (seed = {}) => { const m = new Map(Object.entries(seed)); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };
  const fresh = (storage, extra = {}) => createGameState({ storage, stickers: [], spawn: { x: 1, y: 1 }, ...extra });
  const saveOf = (data) => {
    const storage = mem();
    const st = fresh(storage);
    Object.assign(st.data, data);
    st.save({ force: true });
    return storage;
  };

  test("a pre-v2 hand pack moves its snack into the snack slot", () => {
    const storage = saveOf({});
    // the stored carryOn the way a pre-v2 save had it: the snack among the slots, no snack field
    const raw = JSON.parse(storage.getItem(STORAGE_KEY));
    raw.carryOn = { auto: false, slots: ["a7iii_flash", "sugar_rush", "trail_dash"] };
    storage.setItem(STORAGE_KEY, JSON.stringify(raw));
    const back = fresh(storage);
    back.load();
    assert.equal(back.carryOn.snack, "sugar_rush");
    assert.deepEqual(back.carryOn.slots, ["a7iii_flash", "trail_dash"]);
  });

  test("in the walking boot after physio (c6:cap 80), a reload keeps 80 stamina (no early 40 clamp)", () => {
    const storage = saveOf({});
    const raw = JSON.parse(storage.getItem(STORAGE_KEY));
    raw.injuryStage = "boot";
    raw.stamina = 80;
    raw.story = { ...(raw.story || {}), flags: { ...(raw.story?.flags || {}), "c6:cap": 80 } };
    storage.setItem(STORAGE_KEY, JSON.stringify(raw));
    const back = fresh(storage);
    back.load();
    assert.equal(back.data.stamina, 80);
    raw.stamina = 95;
    storage.setItem(STORAGE_KEY, JSON.stringify(raw));
    const again = fresh(storage);
    again.load();
    assert.equal(again.data.stamina, 80, "still capped by the physio cap");
  });

  test("a v2 save that chose no snack keeps it that way", () => {
    const storage = saveOf({});
    const raw = JSON.parse(storage.getItem(STORAGE_KEY));
    raw.carryOn = { auto: false, slots: ["a7iii_flash", "sugar_rush"], snack: null };
    storage.setItem(STORAGE_KEY, JSON.stringify(raw));
    const back = fresh(storage);
    back.load();
    assert.equal(back.carryOn.snack, null);
  });

  test("snacks never announce a rank-up", () => {
    const st = fresh(mem());
    assert.deepEqual(st.addTechUses({ sugar_rush: 25 }), []);
    assert.equal(st.techUseCount("sugar_rush"), 25);
  });

  test("a position solid on the bare map is held, then restored once the story vouches for it", () => {
    const storage = saveOf({ pos: { x: 4, y: 89, dir: "up" } });
    const back = fresh(storage, { isWalkable: () => false });
    back.load();
    assert.notDeepEqual({ x: back.data.pos.x, y: back.data.pos.y }, { x: 4, y: 89 });
    assert.equal(back.reclaimPos((x, y, m) => x === 4 && y === 89 && m === "world"), true);
    assert.equal(back.data.pos.x, 4);
    assert.equal(back.data.pos.y, 89);
    assert.equal(back.reclaimPos(() => true), false, "only once");
  });

  test("a held position the story doesn't open stays dropped", () => {
    const storage = saveOf({ pos: { x: 4, y: 89, dir: "up" } });
    const back = fresh(storage, { isWalkable: () => false });
    back.load();
    assert.equal(back.reclaimPos(() => false), false);
    assert.notEqual(back.data.pos.y, 89);
  });
});

describe("a reload cut off mid-scene is repaired", () => {
  function makeStory({ learned = [], injury = "none" } = {}) {
    const state = {
      data: { pos: { x: 0, y: 0, map: "world" } }, get story() { return this.data.story; }, touch() {},
      injuryStage: injury, learnedMoveIds: learned, map: "world",
    };
    const story = createStory({ state, modules: CHAPTER_MODULES, frontier: FRONTIER, layers: [CURIOSITY] });
    const calls = [];
    const ui = new Proxy({}, { get: (_, k) => (...a) => { calls.push([k, ...a]); if (k === "learn") learned.push(a[0]); if (k === "bootOff") state.injuryStage = "recovered"; return Promise.resolve(); } });
    story.setRuntime(ui);
    story.setFlag("story:begun", true);
    return { state, story, calls, notes: createNotes({ story }) };
  }

  test("curio: a flag set without its clue gets the clue (Cox Bay suitcase, the token, the lamp, the summit clock)", () => {
    const s = makeStory();
    s.story.jumpTo("ch3");
    for (const f of [CANADA_FLAGS.case, CANADA_FLAGS.token, CANADA_FLAGS.open, WOUND]) s.story.setFlag(f, true);
    s.story.resume();
    for (const id of ["r96_case", "g_token", "l_lamp", "c_summit"]) assert.ok(s.notes.found(id), id);
  });

  test("curio: a clue never touched stays unfound", () => {
    const s = makeStory();
    s.story.jumpTo("ch3");
    s.story.resume();
    assert.equal(s.notes.found("r96_case"), false);
  });

  test("Chapter 6: chess won, the evening never came → it is evening (the bed works)", () => {
    const s = makeStory({ injury: "boot" });
    s.story.jumpTo("ch6");
    s.story.setFlag("c6:start", true);
    s.story.setFlag("c6:day", dayIndex("w2"));
    s.story.setFlag("c6:chess", true);
    s.story.resume();
    assert.equal(s.story.flag("c6:eve"), true);
  });

  test("Chapter 6: physio 3 won, the boot still on → it comes off", () => {
    const s = makeStory({ injury: "boot" });
    s.story.jumpTo("ch6");
    s.story.setFlag("c6:start", true);
    s.story.setFlag("c6:day", dayIndex("w10"));
    s.story.setFlag("c6:physio3", true);
    s.story.resume();
    assert.ok(s.calls.some(([k]) => k === "bootOff"));
    assert.equal(s.story.flag("c6:boot_off"), true);
    assert.ok(!s.story.flag("c6:eve"), "Week 10's errand is the photo: not evening yet");
  });

  test("Chapter 6: all five dreams, LUCID missing → learned", () => {
    const learned = [];
    const s = makeStory({ learned });
    s.story.jumpTo("ch6");
    s.story.setFlag("c6:start", true);
    s.story.setFlag("c6:day", dayIndex("w14"));
    s.story.setFlag("c6:dreams", 31);
    s.story.resume();
    assert.ok(learned.includes("lucid"));
  });

  test("Chapter 6: nothing to repair → nothing changes", () => {
    const learned = [];
    const s = makeStory({ learned, injury: "boot" });
    s.story.jumpTo("ch6");
    s.story.setFlag("c6:start", true);
    s.story.setFlag("c6:day", dayIndex("w2"));
    s.story.resume();
    assert.ok(!s.story.flag("c6:eve"));
    assert.equal(learned.length, 0);
    assert.ok(!s.calls.some(([k]) => k === "bootOff"));
  });
});

describe("transitions with the engine's panTo camera", () => {
  function rig() {
    let pending = null;
    const engine = {
      player: { x: 10, y: 10, px: 160, py: 160 },
      setFocus() {},
      panTo(x) { return new Promise((r) => { pending = { r, back: x == null }; }); },
      get panning() { return !!pending; },
      settlePan() { if (!pending) return false; const p = pending; pending = null; p.r(true); return true; },
    };
    const renderer = { cam: { x: 0, y: 0, vw: 320, vh: 240 }, follow() {} };
    const fx = createTransitions({ engine, renderer, veil: null, tile: 16, wait: async () => {}, now: () => 0, reducedMotion: () => false });
    return { fx, engine };
  }

  test("panning reports the engine's glide; settle() lands it", async () => {
    const { fx, engine } = rig();
    const p = fx.pan(20, 20, { ms: 900 });
    assert.equal(fx.panning, true);
    fx.settle();
    assert.equal(engine.panning, false);
    assert.equal(await p, true);
  });

  test("skip() lands an arrival's glide home", async () => {
    const { fx, engine } = rig();
    const p = fx.panBack({ ms: 1000 });
    assert.equal(engine.panning, true);
    fx.skip();
    assert.equal(engine.panning, false);
    assert.equal(await p, true);
  });
});

describe("the INTENT bubble starts fresh every round", () => {
  test("the same move picked again next turn is a new plan (no stale spent / crossed-out marks)", async () => {
    const { readFileSync } = await import("node:fs");
    const DUEL = readFileSync(new URL("../public/travels/js/ui/duel.js", import.meta.url), "utf8");
    assert.match(DUEL, /const key = `\$\{round \?\? ''\}\|\$\{it\.id\}/);
    assert.match(DUEL, /paintIntent\([^\n]*round: b\.round \?\? null \}\)/);
  });
});

describe("Chapter 7: a reload between beating Fate and the way down", () => {
  test("the descent replays: the summit magnet, the cog railway, c7:down (Lucerne opens)", async () => {
    const state = { data: { pos: { x: 0, y: 0, map: "jungfrau" } }, get story() { return this.data.story; }, touch() {}, injuryStage: "recovered", learnedMoveIds: [], map: "jungfrau", has: () => false };
    const story = createStory({ state, modules: CHAPTER_MODULES, frontier: FRONTIER, layers: [CURIOSITY] });
    const calls = [];
    story.setRuntime(new Proxy({}, { get: (_, k) => (...a) => { calls.push([k, ...a]); return Promise.resolve(k === "ask" ? 0 : undefined); } }));
    story.setFlag("story:begun", true);
    story.jumpTo("ch7");
    for (const f of ["c7:start", "c7:platform", "c7:paris", "c7:hood", "c7:fate"]) story.setFlag(f, true);
    const r = story.resume();
    assert.ok(r, "a scene to replay");
    await r;
    assert.ok(calls.some(([k, id]) => k === "magnet" && id === "jungfraujoch"));
    assert.ok(calls.some(([k, , map]) => k === "drive" && map === "world"));
    assert.equal(story.flag("c7:down"), true);
  });
});

describe("round 3 sweep: reloads mid-scene in Interlude 2, Chapter 4 and Chapter 7", async () => {
  const { CH7_SPOTS } = await import("../public/travels/js/story/ch7.js");
  const { COMO_STOPS, CINQUE_START, CINQUE_VILLAGES } = await import("../public/travels/js/game/maps/continental.js");
  function rig(chapter, flags, { map = "world", pos = { x: 0, y: 0 } } = {}) {
    const state = {
      data: { pos: { ...pos, map } }, get story() { return this.data.story; }, touch() {},
      injuryStage: "recovered", learnedMoveIds: [], map, has: () => false,
    };
    const story = createStory({ state, modules: CHAPTER_MODULES, frontier: FRONTIER, layers: [CURIOSITY] });
    const calls = [];
    story.setRuntime(new Proxy({}, { get: (_, k) => (...a) => { calls.push([k, ...a]); return Promise.resolve(k === "ask" ? 0 : undefined); } }));
    story.setFlag("story:begun", true);
    story.jumpTo(chapter);
    for (const [k, v] of Object.entries(flags)) story.setFlag(k, v);
    return { story, calls };
  }
  const C7 = { "c7:start": true, "c7:platform": true, "c7:paris": true };

  test("Interlude 2: fridge done, friends never knocked → they're here", async () => {
    const { story } = rig("int2", { "i2:door": true, "i2:fridge": true }, { map: "house" });
    await story.resume();
    assert.equal(story.flag("i2:friends_here"), true);
    assert.equal(story.flag("i2:clues"), true);
  });

  test("Chapter 4: Mirage beaten, reloaded out on the sand → the hinge replays to c4:south", async () => {
    const { story, calls } = rig("ch4", { "c4:gate": true, "c4:cave": true, "c4:mirage": true }, { map: "world" });
    const r = story.resume();
    assert.ok(r);
    await r;
    assert.ok(calls.some(([k, m]) => k === "goto" && m === "kasbah"));
    assert.equal(story.flag("c4:south"), true);
  });

  test("Chapter 7: fifth keeper beaten, magnet card cut off → CINQUE TERRE and the Alps train", async () => {
    const ks = Object.fromEntries(CINQUE_VILLAGES.map((_, i) => [`c7:k${i + 1}`, true]));
    const { story, calls } = rig("ch7", { ...C7, "c7:spezia": true, ...ks }, { map: "cinque", pos: { x: 1, y: 1 } });
    await story.resume();
    assert.ok(calls.some(([k, id]) => k === "magnet" && id === "cinque_terre"));
    assert.equal(story.flag("c7:cinque"), true);
  });

  test("Chapter 7: landed in Interlaken, c7:alps unset → the arrival finishes", async () => {
    const ks = Object.fromEntries(CINQUE_VILLAGES.map((_, i) => [`c7:k${i + 1}`, true]));
    const { story } = rig("ch7", { ...C7, "c7:spezia": true, ...ks, "c7:cinque": true }, { map: "world", pos: CH7_SPOTS.interlaken });
    await story.resume();
    assert.equal(story.flag("c7:alps"), true);
  });

  test("Chapter 7: landed at La Spezia, c7:spezia unset → the arrival finishes", async () => {
    const { story } = rig("ch7", { ...C7, "c7:como": true }, { map: "cinque", pos: CINQUE_START });
    await story.resume();
    assert.equal(story.flag("c7:spezia"), true);
  });

  test("Chapter 7: the passenger heard, the ferry back cut off → docked, c7:como", async () => {
    const { story, calls } = rig("ch7", { ...C7, "c7:como_in": true, "c7:deck": true, "c7:ferry": 4 }, { map: "como", pos: COMO_STOPS[0].land });
    await story.resume();
    assert.ok(calls.some(([k, id]) => k === "magnet" && id === "como_ferry_day"), "the SLOW FERRY magnet is not lost");
    assert.equal(story.flag("c7:como"), true);
    assert.equal(Number(story.flag("c7:ferry")), 0);
  });

  test("Chapter 7: a ferry hop landed at villa 2 with the stop unwritten → the captain there takes over", async () => {
    const { story } = rig("ch7", { ...C7, "c7:como_in": true, "c7:ferry": 1 }, { map: "como", pos: COMO_STOPS[2].land });
    await story.resume();
    assert.equal(Number(story.flag("c7:ferry")), 2);
  });

  test("Chapter 7: standing somewhere ordinary changes nothing", async () => {
    const { story } = rig("ch7", { ...C7, "c7:como_in": true, "c7:ferry": 1 }, { map: "como", pos: { x: -5, y: -5 } });
    await story.resume();
    assert.equal(Number(story.flag("c7:ferry")), 1);
    assert.ok(!story.flag("c7:como"));
  });
});

describe("round 5: reset, the epilogue's doormat, missing sounds", async () => {
  const { readFileSync } = await import("node:fs");
  const read = (p) => readFileSync(new URL(`../public/travels/${p}`, import.meta.url), "utf8");

  test("Reset Progress: no persist writes the old map / tile over the fresh save while the page reloads", () => {
    const MAIN = read("js/main.js");
    assert.match(MAIN, /resetting = true; state\.save\(\{ force: true \}\)/);
    assert.match(MAIN, /const persist = \(\) => \{\s*if \(resetting\) return;/);
  });

  test("Epilogue: a reload while the crew walked in clears the doormat (the fridge knocks again)", () => {
    const state = { data: { pos: { x: 2, y: 3, map: "house" } }, get story() { return this.data.story; }, touch() {}, injuryStage: "recovered", learnedMoveIds: [], map: "house" };
    const story = createStory({ state, modules: CHAPTER_MODULES, frontier: FRONTIER, layers: [CURIOSITY] });
    story.setRuntime(new Proxy({}, { get: () => () => Promise.resolve() }));
    story.setFlag("story:begun", true);
    story.jumpTo("epilogue");
    for (const k of ["ep:start", "ep:bench", "ep:credits", "ep:fridge", "ep:door", "ep:in1"]) story.setFlag(k, true);
    story.resume();
    for (const k of ["ep:door", "ep:in1", "ep:in2"]) assert.ok(!story.flag(k), k);
  });

  test("every SFX name the minigames and the fridge play exists", () => {
    const AUDIO = read("js/game/audio.js");
    for (const k of ["confirm", "open"]) assert.match(AUDIO, new RegExp(`\\n  ${k}: \\(\\) =>`), k);
  });
});

describe("a held position is judged by the game's real walker", async () => {
  const { readFileSync } = await import("node:fs");
  test("abilities (SURF, ladders, gates) and story opens both count: main.js reclaims with createWalker(story.walkerOptions)", () => {
    const MAIN = readFileSync(new URL("../public/travels/js/main.js", import.meta.url), "utf8");
    assert.match(MAIN, /state\.reclaimPos\([\s\S]{0,200}!createWalker\(map, story\.walkerOptions\(map\)\)\.isSolid\(x, y\)/);
  });
});

describe("a reload on water starts on the board", async () => {
  const { G } = await import("../public/travels/js/game/tiles.js");
  const { createEngine } = await import("../public/travels/js/game/engine.js");
  const boot = (ground) => {
    globalThis.document ??= { addEventListener() {}, visibilityState: "hidden" };
    const world = {
      id: "sea", w: 20, h: 20, npcs: [], duelists: [], travellers: [], stickers: [], buildings: [], signs: [], ferries: [],
      groundAt: () => ground, objectAt: () => 0, entityAt: () => null,
      inBounds: (x, y) => x >= 0 && y >= 0 && x < 20 && y < 20, isSolid: () => false,
      cityZoneAt: () => null, regionZoneAt: () => null,
    };
    const noop = () => {};
    return createEngine({
      world,
      state: { data: { pos: { x: 5, y: 5, dir: "down" } }, snappedPhotosSet: new Set(), collectedSet: new Set(), has: () => false, setting: () => false, setPos() {}, step() {} },
      renderer: { cam: { x: 0, y: 0, vw: 200, vh: 120 }, camTarget: () => ({ x: 0, y: 0 }), follow: noop, setCam: noop, render: noop, view: () => ({ x: 0, y: 0, w: 200, h: 120 }) },
      input: { clear: noop, suspend: noop, resume: noop, waiting: false, current: () => null, anyHeld: () => false, running: false },
      particles: new Proxy({}, { get: () => noop }), audio: { play: noop }, hooks: {},
    });
  };
  test("player.surfing is set from the tile at boot", () => {
    assert.equal(boot(G.WATER).player.surfing, true);
    assert.equal(boot(G.GRASS).player.surfing, false);
  });
});

describe("round 9 (Astra): leaving mid-day, the boot beat, Fate's exchange", async () => {
  const { COMO_STOPS, CINQUE_START, CINQUE_VILLAGES } = await import("../public/travels/js/game/maps/continental.js");
  function rig(flags, { map = "world", pos = { x: 0, y: 0 } } = {}) {
    const state = {
      data: { pos: { ...pos, map } }, get story() { return this.data.story; }, touch() {},
      injuryStage: "recovered", learnedMoveIds: [], map, has: () => false,
    };
    const story = createStory({ state, modules: CHAPTER_MODULES, frontier: FRONTIER, layers: [CURIOSITY] });
    const calls = [];
    story.setRuntime(new Proxy({}, { get: (_, k) => (...a) => { calls.push([k, ...a]); return Promise.resolve(k === "ask" ? 0 : k === "fight" ? "won" : undefined); } }));
    story.setFlag("story:begun", true);
    story.jumpTo("ch7");
    for (const [k, v] of Object.entries({ "c7:start": true, "c7:platform": true, "c7:paris": true, ...flags })) story.setFlag(k, v);
    return { story, calls };
  }
  const conductor = (story) => story.actors("world").find((a) => a.id === "c7_conductor_milan");

  test("walked (or flew) off Lake Como mid-ferry: the Milan conductor rides back to the stop he left", async () => {
    const { story, calls } = rig({ "c7:ace": true, "c7:como_in": true, "c7:ferry": 2 });
    const a = conductor(story);
    assert.ok(a, "the Milan conductor is still on the platform");
    await story.dispatch("actor", a);
    const st = COMO_STOPS[2].land;
    assert.ok(calls.some(([k, , m, x, y]) => k === "drive" && m === "como" && x === st.x && y === st.y));
  });

  test("walked off the Cinque Terre before the Alps train: back to the station", async () => {
    const { story, calls } = rig({ "c7:ace": true, "c7:como_in": true, "c7:como": true, "c7:spezia": true, "c7:k1": true });
    await story.dispatch("actor", conductor(story));
    assert.ok(calls.some(([k, , m, x, y]) => k === "drive" && m === "cinque" && x === CINQUE_START.x && y === CINQUE_START.y));
    const ks = Object.fromEntries(CINQUE_VILLAGES.map((_, i) => [`c7:k${i + 1}`, true]));
    const after = rig({ "c7:ace": true, "c7:como": true, "c7:spezia": true, ...ks, "c7:cinque": true, "c7:alps": true });
    assert.equal(conductor(after.story), undefined, "gone once the Alps train is taken");
  });

  test("a step during the boot fade: the landing is judged from the saved tile (savedAt)", async () => {
    const { story } = rig({ "c7:como": true }, { map: "cinque", pos: { x: CINQUE_START.x + 1, y: CINQUE_START.y } });
    await story.resume({ savedAt: { map: "cinque", x: CINQUE_START.x, y: CINQUE_START.y } });
    assert.equal(story.flag("c7:spezia"), true);
  });

  test("Fate beaten, reloaded mid-exchange: the exchange replays without a rematch (no second XP)", async () => {
    const { story, calls } = rig({ "c7:alps": true, "c7:jungfrau": true, "c7:summit": true, "c7:fate_won": true, "c7:hood": true }, { map: "jungfrau", pos: { x: -5, y: -5 } });
    const r = story.resume();
    assert.ok(r, "the exchange plays again");
    await r;
    assert.ok(!calls.some(([k]) => k === "fight"), "no rematch");
    const ix = (k) => calls.findIndex(([n]) => n === k);
    assert.ok(ix("refresh") >= 0 && ix("refresh") < ix("ask"), "Fate is hooded again before the question");
    assert.equal(story.flag("c7:fate"), true);
    assert.equal(story.flag("c7:down"), true);
  });

  test("a doormat stepped in the boot beat: the arrival stays unset (no scene on the wrong map)", async () => {
    const { story } = rig({ "c7:como": true }, { map: "world", pos: { x: 368, y: 110 } });
    await story.resume({ savedAt: { map: "cinque", x: CINQUE_START.x, y: CINQUE_START.y } });
    assert.ok(!story.flag("c7:spezia"));
  });

  test("the duel marks c7:fate_won the moment it is won", async () => {
    const { readFileSync } = await import("node:fs");
    const CH7 = readFileSync(new URL("../public/travels/js/story/ch7.js", import.meta.url), "utf8");
    assert.match(CH7, /ui\.fight\('fate_2027'[^\n]*\n\s*c\.setFlag\('c7:fate_won'\)/);
  });
});
