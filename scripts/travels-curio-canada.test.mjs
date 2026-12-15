// Curiosity · Canada: Carry-On's two Canadian pockets, the Halifax rose,
// the keeper's log, Old Lantern's ledger, and the Cox Bay sea cave
// (js/story/curio/canada.js). Every clue is listed and reachable, every
// mark sits on a real tile you can walk up to, the chapters gate them,
// and the lamp only opens to LONG SHORT SHORT LONG.
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { buildWorld } from "../public/travels/js/game/world.js";
import { buildMaps } from "../public/travels/js/game/maps/index.js";
import { createWalker } from "../public/travels/js/game/abilities.js";
import { createStory } from "../public/travels/js/game/story.js";
import { CHAPTER_MODULES, FRONTIER } from "../public/travels/js/story/index.js";
import { CURIOSITY } from "../public/travels/js/story/curiosity.js";
import { createNotes, clueFlag } from "../public/travels/js/game/curiosity.js";
import { CLUES, CURIO_SCENES } from "../public/travels/data/story/curiosity.js";
import { CURIO_CANADA_TEXT } from "../public/travels/data/story/curio_canada.js";
import CANADA, { CANADA_SPOTS, CANADA_FLAGS, LAMP_SIGNAL, lampAnswer } from "../public/travels/js/story/curio/canada.js";
import { COX_CAVE } from "../public/travels/js/game/world/regions/pacific.js";
import CANADA_DECALS, { COX_FX } from "../public/travels/js/game/pixelart/curio_canada.js";
import { DECAL_ART } from "../public/travels/js/game/pixelart/curio.js";

const ROOT = join(import.meta.dirname, "..", "public", "travels");
const world = buildWorld();
const maps = { ...buildMaps(world), world };
const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/** Tiles reachable on foot from (x, y), with every ability, outside `sealed` regions. */
function reach(map, x, y, sealed = []) {
  const w = createWalker(map, { has: () => true, canEnter: (r) => !sealed.includes(r) });
  const seen = new Set([y * map.w + x]);
  const q = [[x, y]];
  while (q.length) {
    const [cx, cy] = q.pop();
    for (const [dx, dy] of N4) {
      const nx = cx + dx, ny = cy + dy, k = ny * map.w + nx;
      if (seen.has(k) || w.isSolid(nx, ny)) continue;
      seen.add(k); q.push([nx, ny]);
    }
  }
  return (tx, ty) => seen.has(ty * map.w + tx);
}
const fly = (id) => world.flyPointById(id);
const fromTown = (id, sealed) => { const f = fly(id); return reach(world, f.x, f.y, sealed); };

function makeStory() {
  const state = { data: { pos: { x: 0, y: 0, map: "world" } }, get story() { return this.data.story; }, touch() {}, injuryStage: "none" };
  const story = createStory({ state, modules: CHAPTER_MODULES, frontier: FRONTIER, layers: [CURIOSITY] });
  const notes = createNotes({ story });
  const said = [], noted = [], answers = [];
  const ui = {
    async say(lines) { for (const l of [].concat(lines)) said.push(String(l)); },
    async ask(line) { said.push(String(line)); return answers.length ? answers.shift() : 0; },
    async note(id) { noted.push(id); return notes.learn(id); },
    async walk() {}, face() {}, async wait() {}, sound() {}, camera() {}, visibility() {}, letterbox() {}, refresh() {}, toast() {},
    async beam() { return { won: false }; },
  };
  story.setRuntime(ui);
  return { state, story, said, noted, answers, ui };
}
const at = (s, ch, flags = {}) => { s.story.jumpTo(ch); for (const [k, v] of Object.entries(flags)) s.story.setFlag(k, v); return s; };
const actorIds = (s) => s.story.actors("world").map((a) => a.id);
const decalIds = (s, map = "world") => s.story.decals(map).map((d) => d.id);

describe("Curio Canada: clues", () => {
  test("the part lists exactly its seven clues, all real", () => {
    assert.deepEqual([...CANADA.clues].sort(), ["g_bagel", "g_token", "l_ledger", "l_lamp", "l_log", "r96_case", "r96_pier"].sort());
    const known = new Set(CLUES.map((c) => c.id));
    for (const id of CANADA.clues) assert.ok(known.has(id), id);
    for (const id of CANADA.clues) assert.ok(CURIOSITY.clues.includes(id), `${id} reaches the merged layer`);
  });

  test("every listed clue is actually awarded by a scene", async () => {
    const s = at(makeStory(), "ch3", { "c1:grove": true });
    s.state.data.pos = { x: 59, y: 55 };
    await s.story.triggerAt("world", 59, 55).run();                          // Vancouver: the token
    s.state.data.pos = { x: 171, y: 76 };
    await s.story.triggerAt("world", 171, 76).run();                         // Montréal: the bagel
    await s.story.spotAt("world", CANADA_SPOTS.halifax.bollard.x, CANADA_SPOTS.halifax.bollard.y).run();
    await s.story.dispatch("building", { action: "lighthouse" });
    await s.story.spotAt("tide_cave", CANADA_SPOTS.hoard.x, CANADA_SPOTS.hoard.y).run();
    s.answers.push(...LAMP_SIGNAL);
    await s.story.spotAt("world", COX_CAVE.lamp.x, COX_CAVE.lamp.y).run();
    await s.story.spotAt("world", COX_CAVE.nook.x, COX_CAVE.nook.y).run();
    assert.deepEqual([...s.noted].sort(), [...CANADA.clues].sort());
    for (const id of CANADA.clues) assert.ok(s.story.flag(clueFlag(id)), `${id} written in NOTES`);
  });
});

describe("Curio Canada: places", () => {
  test("the Cox Bay sea cave: walkable chamber, solid lamp and rock, reachable from Tofino", () => {
    const r = fromTown("tofino");
    for (const [x, y] of COX_CAVE.floor) {
      assert.ok(!world.isSolid(x, y), `cave floor ${x},${y} walkable`);
      assert.ok(r(x, y), `cave floor ${x},${y} reachable from Tofino`);
    }
    for (const t of [COX_CAVE.lamp, COX_CAVE.door]) {
      assert.ok(world.isSolid(t.x, t.y), `${t.x},${t.y} is wall`);
      assert.ok(r(t.x, t.y + 1), `${t.x},${t.y} faced from the chamber`);
    }
    assert.equal(world.regionAt(COX_CAVE.mouth.x, COX_CAVE.mouth.y), "pacific");
    // the beach still runs past the rocks: the bonfire end and the south end connect
    assert.ok(r(6, 96) && r(7, 84), "the Cox Bay sand is not cut in two");
  });

  test("every spot is faced from a tile you can walk to (Halifax without the Atlantic)", () => {
    const starts = { world: null, tide_cave: maps.tide_cave.entry };
    const reachers = {
      world: (x, y) => ["vancouver", "montreal", "halifax", "tofino", "victoria"].some((t) => fromTown(t, ["atlantic"])(x, y)),
      tide_cave: reach(maps.tide_cave, starts.tide_cave.x, starts.tide_cave.y),
    };
    for (const sp of CANADA.spots) {
      const m = maps[sp.map];
      assert.ok(m && m.inBounds(sp.x, sp.y), `${sp.id} on a real map`);
      // a tile the story opens (the passage behind the lamp) counts once it is open
      const opened = (x, y) => (CANADA.openTiles?.({ flag: () => true }) || []).some((t) => t.map === sp.map && t.x === x && t.y === y)
        && N4.some(([dx, dy]) => !m.isSolid(x + dx, y + dy) && reachers[sp.map](x + dx, y + dy));
      const faces = N4.map(([dx, dy]) => [sp.x + dx, sp.y + dy]).filter(([x, y]) => (!m.isSolid(x, y) && reachers[sp.map](x, y)) || opened(x, y));
      assert.ok(faces.length, `${sp.id}: some reachable tile faces it`);
    }
    // the bollard is on the Maritimes side of the pier (the Atlantic opens only in the postgame)
    assert.equal(world.regionAt(CANADA_SPOTS.halifax.bollard.x, CANADA_SPOTS.halifax.bollard.y), "maritimes");
  });

  test("Carry-On stands on open ground and her approach rects are walkable and reachable", () => {
    for (const a of CANADA.actors) {
      assert.ok(!world.isSolid(a.x, a.y), `${a.id} on walkable ground`);
      assert.equal(a.look, "goose");
    }
    for (const t of CANADA.triggers) {
      let ok = 0;
      for (let y = t.y0; y <= t.y1; y++) for (let x = t.x0; x <= t.x1; x++) if (!world.isSolid(x, y) && fromTown(x > 100 ? "montreal" : "vancouver")(x, y)) ok++;
      assert.ok(ok > 0, `${t.id}: a reachable tile`);
    }
    // the Vancouver approach leaves the vendor's own front tile alone (the board quest)
    assert.ok(!CANADA.triggers.some((t) => 58 >= t.x0 && 58 <= t.x1 && 55 >= t.y0 && 55 <= t.y1), "talking to the vendor is not an approach");
  });

  test("decals use drawable kinds and the art draws (with and without motion)", () => {
    const g = { fillStyle: "", calls: 0, fillRect() { this.calls++; } };
    for (const d of CANADA.decals) {
      assert.ok(DECAL_ART[d.kind], `${d.id}: kind ${d.kind}`);
      for (const t of [0, 1.3, 7.9]) DECAL_ART[d.kind](g, d.x * 16, d.y * 16, t, d);
    }
    assert.ok(g.calls > 100);
    for (const k of Object.keys(CANADA_DECALS)) assert.equal(DECAL_ART[k], CANADA_DECALS[k], `${k} merged into DECAL_ART`);
    // the rock swing runs once on screen, and reduced motion (t = 0) just opens it
    COX_FX.swing = true; COX_FX.at = -1;
    DECAL_ART.cox_door(g, 0, 0, 10, { open: true });
    assert.equal(COX_FX.at, 10);
    DECAL_ART.cox_door(g, 0, 0, 12, { open: true });
    assert.equal(COX_FX.swing, false, "the swing finishes");
    COX_FX.swing = true; COX_FX.at = -1;
    DECAL_ART.cox_door(g, 0, 0, 0, { open: true });
    assert.equal(COX_FX.swing, false, "reduced motion: open at once");
  });
});

describe("Curio Canada: chapter gating", () => {
  test("Carry-On reaches the market after the Ch1 audit, hides in the tide cave in Ch2, then the canal", () => {
    const s = at(makeStory(), "prologue");
    assert.ok(!actorIds(s).includes("cuc_goose_van"), "not in the Prologue");
    at(s, "ch1");
    assert.ok(!actorIds(s).includes("cuc_goose_van"), "still at Carousel 2 before the audit");
    s.story.setFlag("c1:audit");
    assert.ok(actorIds(s).includes("cuc_goose_van") && decalIds(s).includes("cuc_token"), "at the market after the audit");
    at(s, "ch2");
    assert.ok(!actorIds(s).includes("cuc_goose_van") && !actorIds(s).includes("cuc_goose_mtl"), "Ch2: she is with Dee & Lay in the cave");
    s.story.setFlag("c2:cave_fight");
    assert.ok(actorIds(s).includes("cuc_goose_van") && actorIds(s).includes("cuc_goose_mtl"), "after the cave fight: market and canal");
  });

  test("once she has walked off with it, she is gone for good", async () => {
    const s = at(makeStory(), "ch3");
    s.state.data.pos = { x: 60, y: 51 };
    await s.story.dispatch("actor", { id: "cuc_goose_van" });
    assert.ok(s.story.flag(CANADA_FLAGS.token));
    assert.ok(!actorIds(s).includes("cuc_goose_van") && !decalIds(s).includes("cuc_token"));
    assert.equal(s.story.triggerAt("world", 60, 52), null, "the approach no longer fires");
    assert.ok(s.said.includes(CURIO_CANADA_TEXT.token[0]));
  });

  test("Halifax and Hopewell open with Chapter 2's beats; the lighthouse waits for the fog to lift", async () => {
    const s = at(makeStory(), "ch1");
    assert.equal(s.story.spotAt("world", CANADA_SPOTS.halifax.bollard.x, CANADA_SPOTS.halifax.bollard.y), null, "no rose before Ch2");
    at(s, "ch2", { "c2:aya": true });
    assert.ok(s.story.spotAt("world", CANADA_SPOTS.halifax.bollard.x, CANADA_SPOTS.halifax.bollard.y), "the rose from Ch2");
    assert.equal(s.story.spotAt("tide_cave", CANADA_SPOTS.hoard.x, CANADA_SPOTS.hoard.y), null, "the ledger waits for the tide race");
    s.story.setFlag("c2:noon");
    const climb = s.story.dispatch("building", { action: "lighthouse" });
    assert.ok(climb, "Chapter 2 still owns the lighthouse climb");
    await climb.catch?.(() => {});
    assert.ok(!s.noted.includes("l_log"), "the log is not handed out during the climb");
    s.story.setFlag("c2:tide");
    assert.ok(s.story.spotAt("tide_cave", CANADA_SPOTS.hoard.x, CANADA_SPOTS.hoard.y), "the ledger after the tide race");
    s.story.setFlag("c2:lantern");
    await s.story.dispatch("building", { action: "lighthouse" });
    assert.ok(s.noted.includes("l_log"), "the log once Old Lantern is beaten");
    // and on any later visit
    const later = at(makeStory(), "ch5");
    await later.story.dispatch("building", { action: "lighthouse" });
    assert.ok(later.noted.includes("l_log"));
  });

  test("the seal remembers you after Chapter 1 (and notices the boot); the sign gets its postscript", async () => {
    const s = at(makeStory(), "ch3", { "c1:bonfire": true });
    await s.story.dispatch("actor", { id: "seal" });
    assert.ok(s.said.includes(CURIO_CANADA_TEXT.seal[0]));
    s.state.injuryStage = "boot";
    await s.story.dispatch("actor", { id: "seal" });
    assert.ok(s.said.includes(CURIO_CANADA_TEXT.sealBoot[0]));
    await s.story.dispatch("sign", { title: "LOCALS ONLY" });
    assert.ok(s.said.includes(CURIO_CANADA_TEXT.localsAdded[0]));
    assert.equal(s.noted.length, 0, "the small things go in no log");
  });
});

describe("Curio Canada: the lamp", () => {
  test("only LONG, SHORT, SHORT, LONG is the signal", () => {
    assert.deepEqual(CURIO_SCENES.lampChoices, ["LONG", "SHORT"]);
    assert.ok(lampAnswer([0, 1, 1, 0]));
    for (const bad of [[0, 0, 0, 0], [1, 1, 1, 1], [1, 0, 0, 1], [0, 1, 0, 1], [0, 1, 1], [0, 1, 1, 0, 0], [], null]) assert.ok(!lampAnswer(bad), JSON.stringify(bad));
    // every one of the 16 four-flash signals but one fails
    let right = 0;
    for (let n = 0; n < 16; n++) if (lampAnswer([3, 2, 1, 0].map((b) => (n >> b) & 1))) right++;
    assert.equal(right, 1);
  });

  test("before Chapter 2 is done the lamp does nothing, and asks nothing", async () => {
    const s = at(makeStory(), "ch2", { "c2:lantern": true });
    await s.story.spotAt("world", COX_CAVE.lamp.x, COX_CAVE.lamp.y).run();
    assert.deepEqual(s.said, CURIO_SCENES.lampNoIdea);
    assert.ok(!s.story.flag(CANADA_FLAGS.open));
  });

  test("a wrong signal leaves the rock shut; the right one opens it, then the suitcase", async () => {
    const s = at(makeStory(), "ch3");
    const lamp = () => s.story.spotAt("world", COX_CAVE.lamp.x, COX_CAVE.lamp.y);
    assert.equal(s.story.spotAt("world", COX_CAVE.nook.x, COX_CAVE.nook.y), null, "no suitcase behind solid rock");
    const walker = () => createWalker(world, s.story.walkerOptions(world));
    assert.ok(walker().isSolid(COX_CAVE.door.x, COX_CAVE.door.y), "the rock is shut");
    assert.ok(decalIds(s).includes("cuc_rock") && !decalIds(s).includes("cuc_rock_open"));
    s.answers.push(1, 0, 0, 1);
    await lamp().run();
    assert.equal(s.said.filter((l) => l === CURIO_SCENES.lampAsk).length, 4, "asked four times");
    assert.ok(s.said.includes(CURIO_SCENES.lampWrong[0]));
    assert.ok(!s.story.flag(CANADA_FLAGS.open) && !s.noted.includes("l_lamp"));
    s.answers.push(...LAMP_SIGNAL);
    await lamp().run();
    assert.ok(s.story.flag(CANADA_FLAGS.open));
    assert.ok(s.said.includes(CURIO_SCENES.lampOpen[1]));
    assert.ok(s.noted.includes("l_lamp"));
    assert.ok(decalIds(s).includes("cuc_rock_open") && decalIds(s).includes("cuc_lamp_lit") && decalIds(s).includes("cuc_case"));
    // the rock that swung open is a passage you can walk into; the ledge is still rock
    assert.ok(!walker().isSolid(COX_CAVE.door.x, COX_CAVE.door.y), "the passage opens");
    assert.ok(walker().isSolid(COX_CAVE.nook.x, COX_CAVE.nook.y), "the ledge stays solid (faced from the passage)");
    assert.equal(s.story.spotAt("world", COX_CAVE.door.x, COX_CAVE.door.y), null, "nothing to inspect in the passage itself");
    // the lamp burns on, and asks no more
    const asked = s.said.length;
    await lamp().run();
    assert.deepEqual(s.said.slice(asked), CURIO_CANADA_TEXT.lampLit);
    // the suitcase
    await s.story.spotAt("world", COX_CAVE.nook.x, COX_CAVE.nook.y).run();
    assert.ok(s.noted.includes("r96_case") && s.story.flag(CANADA_FLAGS.case));
    assert.ok(decalIds(s).includes("cuc_case_empty") && !decalIds(s).includes("cuc_case"));
  });

  test("anyone who guesses the signal gets in, notes or no notes", async () => {
    const s = at(makeStory(), "ch5");
    assert.ok(!s.story.flag(clueFlag("l_log")) && !s.story.flag(clueFlag("l_ledger")));
    s.answers.push(...LAMP_SIGNAL);
    await s.story.spotAt("world", COX_CAVE.lamp.x, COX_CAVE.lamp.y).run();
    assert.ok(s.story.flag(CANADA_FLAGS.open));
  });
});

describe("Curio Canada: the sea cave reads as a cave", () => {
  test("dark and dry while you stand inside; the lamp lights it once it burns", () => {
    const s = at(makeStory(), "ch3");
    const inside = s.story.areaAt("world", 3, 90);
    assert.equal(inside?.id, "cuc_cox_dark");
    assert.equal(inside.visibility.mode, "dark");
    assert.equal(inside.atmosphere.rain, 0, "no drizzle under the rock");
    assert.ok(!inside.visibility.lights.some((l) => l.id === "cox_lamp"), "the lamp is cold");
    assert.equal(s.story.areaAt("world", COX_CAVE.mouth.x, COX_CAVE.mouth.y), null, "the mouth is still daylight");
    assert.equal(s.story.areaAt("world", 4, 93), null);
    s.story.setFlag(CANADA_FLAGS.open);
    assert.ok(s.story.areaAt("world", 4, 89).visibility.lights.some((l) => l.id === "cox_lamp"), "the lamp burns on");
  });

  test("the roof covers the chamber from outside and lifts as Youssef walks in under it", async () => {
    const { roofLift } = await import("../public/travels/js/game/pixelart/curio_canada.js");
    const roof = CANADA.decals.filter((d) => d.kind === "cox_roof");
    for (let y = COX_CAVE.inside.y0; y <= COX_CAVE.inside.y1; y++) for (let x = COX_CAVE.inside.x0; x <= COX_CAVE.inside.x1; x++) {
      assert.ok(roof.some((d) => d.x === x && d.y === y && d.layer === "air"), `roof over ${x},${y}`);
    }
    const L = roof[0].lift, T = 16;
    const v = (x, y) => ({ px: x * T, py: y * T });
    assert.equal(roofLift(v(4, 93), L), 0, "on the sand: roof on");
    assert.equal(roofLift(v(4, 92), L), 0, "in the mouth: under the overhang");
    assert.equal(roofLift(v(4, 91.5), L), 0.5, "walking in: half lifted");
    assert.equal(roofLift(v(3, 90), L), 1);
    assert.equal(roofLift(v(4, 89), L), 1, "in the passage");
    assert.equal(roofLift(v(6, 90), L), 0, "beside the rock");
    assert.equal(roofLift(null, L), 0);
  });
});

describe("Curio Canada: text", () => {
  test("lines live in data/story; the logic holds no prose; no key names", () => {
    const strings = (src) => [...src.matchAll(/'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"|`((?:[^`\\]|\\.)*)`/g)].map((m) => m[1] ?? m[2] ?? m[3]);
    for (const s of strings(readFileSync(join(ROOT, "js", "story", "curio", "canada.js"), "utf8"))) {
      assert.ok(!(s.length > 40 && /[a-z]+ [a-z]+ [a-z]+ [a-z]+/.test(s) && /[.!?]$/.test(s)), `prose in logic: "${s}"`);
    }
    const KEY = /\b(Space ?bar|Spacebar|Enter|Shift|Esc|Escape|WASD|Ctrl|arrow keys?|Tab key)\b|\bpress(?:ing)? [A-Z]\b|\btap [A-Z]\b/;
    for (const [k, v] of Object.entries(CURIO_CANADA_TEXT)) {
      for (const line of [].concat(v)) {
        assert.ok(typeof line === "string" && line.length > 3, k);
        assert.doesNotMatch(line, KEY, k);
        assert.ok(!/!!|!\s*$/.test(line), `${k}: no exclamations`);
      }
    }
  });
});
