// Duels v2 "The Kit" — the collection side: the binder (js/game/kit.js
// kitBinder / techFacts), the pack editor's rules (packReport / repackSlot),
// the foe pages (foeBook + state.foeLog), the learning moment (techSeen,
// createKitWatch) and the first duel's three-line lesson (withLesson).
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

import {
  kitBinder, techFacts, effectWords, packReport, repackSlot, foeBook, foeIndex, freshTechniques, newTechText,
  createKitWatch, withLesson, LESSON_FLAG, KIT_GROUPS, rankProgress,
} from "../public/travels/js/game/kit.js";
import { TECHNIQUES, TECH, TECH_KINDS } from "../public/travels/data/techniques.js";
import { knownTechniques, packHasFree, resolveCarryOn } from "../public/travels/js/game/carryon.js";
import { solvedFlag } from "../public/travels/js/game/curiosity.js";
import { createGameState } from "../public/travels/js/game/state.js";
import { notesKey } from "../public/travels/js/game/battle.js";
import { KIT_TEXT, DUEL_LESSON } from "../public/travels/data/story/kit.js";
import { STORY_FOES } from "../public/travels/data/story/foes.js";
import { POSTGAME_FOES } from "../public/travels/data/story/postgameFoes.js";
import config from "../public/travels/data/config.js";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../public/travels");
const src = (p) => readFileSync(join(ROOT, p), "utf8");

function fakeState({ collected = [], flags = {}, completed = [], uses = {}, seen = [], arcOrder = [], stamps = [], log = {}, notes = {}, defeated = [] } = {}) {
  const set = new Set(collected);
  return {
    collectedSet: set,
    has: (id) => set.has(id),
    knows: (id) => set.has(id),
    arcOrder,
    isArcCleared: (id) => arcOrder.includes(id),
    story: { flags, completed },
    techUses: uses,
    techSeen: [...seen],
    kitViewed: 0,
    stamps,
    hasStamp: (id) => stamps.includes(id),
    foeLog: log,
    foeNotes: notes,
    hasDefeated: (id) => defeated.includes(id),
    seeTech(ids) { for (const id of ids) if (!this.techSeen.includes(id)) this.techSeen.push(id); },
    viewKit() { this.kitViewed = this.techSeen.length; },
  };
}

describe("Kit binder", () => {
  test("every technique in the catalog has a card (72), grouped by source kind with counts", () => {
    const b = kitBinder({ state: fakeState(), config });
    assert.equal(b.total, TECHNIQUES.length);
    assert.equal(b.total, 72);
    assert.deepEqual(b.groups.map((g) => g.kind), [...TECH_KINDS]);
    assert.deepEqual(KIT_GROUPS, [...TECH_KINDS]);
    for (const g of b.groups) {
      assert.equal(g.total, g.cards.length);
      assert.equal(g.have, g.cards.filter((c) => c.known).length);
      assert.ok(KIT_TEXT.groups[g.kind], `${g.kind} has a label`);
    }
    assert.equal(b.groups.find((g) => g.kind === "curio").label, "Secrets");
    // a new save: the four starters and CATCH BREATH
    assert.equal(b.have, 5);
    assert.deepEqual(b.groups.find((g) => g.kind === "starter").cards.map((c) => c.known), [true, true, true, true, true]);
  });

  test("unknown cards are silhouettes with their source hint; Secrets are ??? with no type until solved", () => {
    const b = kitBinder({ state: fakeState(), config });
    for (const c of b.byId.values()) {
      if (c.known) continue;
      assert.equal(c.cost, null, `${c.id}: no stats while unknown`);
      assert.equal(c.desc, "");
      assert.ok(c.hint.length > 5, `${c.id} has a hint`);
      if (c.kind === "curio") { assert.equal(c.name, "???"); assert.equal(c.type, null); assert.ok(c.secret); }
      else { assert.equal(c.name, TECH[c.id].name); assert.equal(c.type, TECH[c.id].type); assert.ok(!c.secret); }
    }
    const solved = kitBinder({ state: fakeState({ flags: { [solvedFlag("goose")]: true } }), config }).byId.get("honk");
    assert.ok(solved.known);
    assert.equal(solved.name, "HONK");
    assert.equal(solved.cost, TECH.honk.cost);
  });

  test("a known card shows cost, cooldown and rank at its rank, with uses toward the next", () => {
    const st = fakeState({ collected: ["vancouver"], uses: { a7iii_flash: 9, seawall_sprint: 3, trail_dash: 25 } });
    const b = kitBinder({ state: st, config });
    const flash = b.byId.get("a7iii_flash");
    assert.equal(flash.rank, 2);
    assert.equal(flash.cost, 0, "Rank II A7III FLASH is free");
    assert.equal(flash.need, 20);
    const sea = b.byId.get("seawall_sprint");
    assert.ok(sea.known);
    assert.deepEqual([sea.rank, sea.uses, sea.need], [1, 3, 8]);
    assert.deepEqual([b.byId.get("trail_dash").rank, b.byId.get("trail_dash").need], [3, null]);
    assert.equal(b.byId.get("catch_breath").builtin, true);
    assert.deepEqual(rankProgress(TECH.sugar_rush, 50), { rank: 1, uses: 50, need: null, next: null, ranks: false });
  });

  test("once a synergy is forged, the other five say only one gets forged", () => {
    const arcs = (config.arcs || []).filter((a) => !a.act && a.kind !== "act").map((a) => a.id);
    const st = fakeState({ arcOrder: arcs.slice(0, 3) });
    const known = knownTechniques({ state: st, config });
    const forged = TECHNIQUES.filter((t) => t.source.kind === "synergy" && known.includes(t.id));
    if (!forged.length) return; // config without three arcs: nothing to forge
    const g = kitBinder({ state: st, config, known }).groups.find((x) => x.kind === "synergy");
    for (const c of g.cards.filter((x) => !x.known)) assert.equal(c.hint, KIT_TEXT.synergyTaken);
  });
});

describe("Kit: plain words", () => {
  test("every technique reads in plain words at every rank (no undefined, NaN or raw field names)", () => {
    for (const t of TECHNIQUES) {
      for (const uses of [0, 8, 20]) {
        const f = techFacts(t, uses);
        assert.ok(f.lines.length >= 1, `${t.id} says something`);
        const all = [...f.lines, f.link, ...f.perks.map((p) => p.text)].join(" ");
        assert.doesNotMatch(all, /undefined|NaN|\[object|null/, `${t.id}: ${all}`);
        if (Array.isArray(t.ranks)) assert.ok(f.perks.length >= 1, `${t.id} lists its rank perks`);
        assert.equal(f.perks.filter((p) => p.reached).length, Math.max(0, f.progress.rank - 1));
      }
    }
  });

  test("the v2 effects each have words", () => {
    const has = (m, re) => assert.match(effectWords(m).join(" "), re);
    has({ interrupt: true }, /Cancels a LIGHT or HEX/);
    has({ veil: 2 }, /decoy/);
    has({ mark: true }, /crits and counts as a weakness/);
    has({ resetCooldowns: true }, /cooldown/);
    has({ repeatLast: true }, /Repeats your last/);
    has({ reveal: "all" }, /every weakness/);
    has({ inflict: { status: "jetlag", chance: 0.6 } }, /60% chance: jet-lags/);
    has({ steal: "boost", strip: "guard" }, /Steals their boost.*guard down/);
    assert.match(techFacts(TECH.canal_cadence, 0).link, /^Link: after a SPEED technique, 2 MO back\.$/);
    assert.match(techFacts(TECH.carry_on_only, 0).link, /CATCH BREATH/);
  });
});

describe("Kit: the pack editor's rules", () => {
  test("packReport: type coverage and the free / heal / breaker / scout checks", () => {
    const r = packReport(["trail_dash", "graph_shortcut", "a7iii_flash", "second_wind", "shutter_burst", "sugar_rush"]);
    assert.deepEqual(r.types, ["SPEED", "GRAPH", "GEAR"]);
    assert.deepEqual([r.free, r.heal, r.breaker, r.scout], [true, true, true, true]);
    assert.ok(!r.ids.includes("sugar_rush"), "a snack is not a slot");
    const bare = packReport(["second_wind"]);
    assert.deepEqual([bare.free, bare.breaker, bare.types.length], [false, false, 0]);
  });

  test("repackSlot refuses to push out the last 0-cost technique, says which, allows the rest", () => {
    const pack = ["trail_dash", "a7iii_flash", "second_wind"];
    const no = repackSlot(pack, 0, "seawall_sprint");
    assert.deepEqual(no, { ok: false, reason: "free", lost: "trail_dash" });
    const yes = repackSlot(pack, 1, "seawall_sprint");
    assert.ok(yes.ok);
    assert.deepEqual(yes.slots, ["trail_dash", "seawall_sprint", "second_wind"]);
    assert.ok(packHasFree(yes.slots));
    // swapping the free one into another slot keeps it packed
    assert.ok(repackSlot(pack, 2, "trail_dash").ok);
    // a free one for a free one is fine
    assert.ok(repackSlot(pack, 0, "graph_shortcut").ok);
    assert.equal(repackSlot(pack, 0, "sugar_rush").ok, false, "snacks never take a slot");
    assert.equal(repackSlot(pack, 6, "trail_dash").ok, false);
    assert.match(KIT_TEXT.needFree, /\{name\}/);
  });
});

describe("Kit: foe pages", () => {
  test("every foe has a page key; a rematch files under its original", () => {
    const idx = foeIndex(config);
    for (const spec of Object.values(POSTGAME_FOES)) if (spec.notesOf) assert.ok(idx.has(spec.notesOf), spec.notesOf);
    assert.equal(idx.get("collector").id, "collector", "the original wins over the rematch");
    for (const id of Object.keys(STORY_FOES)) assert.ok(idx.has(notesKey(STORY_FOES[id])), id);
  });

  test("met foes only; found weaknesses named, the rest counted; times beaten from the log (or a recorded win)", () => {
    assert.equal(foeBook({ state: fakeState(), config }).met, 0);
    const st = fakeState({ log: { lab_mate: { met: 2, won: 1 }, magnetist: { met: 1, won: 0 } }, notes: { magnetist: ["WAVE"] }, defeated: ["tide_warden"] });
    const book = foeBook({ state: st, config });
    const by = Object.fromEntries(book.pages.map((p) => [p.key, p]));
    assert.deepEqual(Object.keys(by).sort(), ["lab_mate", "magnetist", "tide_warden"]);
    assert.equal(by.lab_mate.wins, 1);
    assert.equal(by.lab_mate.composure, 2);
    assert.deepEqual(by.lab_mate.weak.map((w) => w.revealed), [false, false]);
    assert.equal(by.magnetist.wins, 0);
    const wave = by.magnetist.weak.find((w) => w.type === "WAVE");
    assert.ok(wave.revealed);
    assert.match(wave.why, /downhill/, "the surprise line shows once found");
    assert.equal(by.magnetist.weak.find((w) => w.type === "GRIT").why, null, "a hidden one stays quiet");
    assert.equal(by.tide_warden.wins, 1, "an older save's recorded win counts");
    assert.equal(book.found, 1);
    assert.equal(book.total, book.pages.reduce((n, p) => n + p.weak.length, 0));
  });
});

describe("Kit: learning moments", () => {
  test("the first check on a save is a silent baseline; later ones return only what is new", () => {
    const st = fakeState();
    const first = freshTechniques({ state: st, config });
    assert.deepEqual(first.fresh, []);
    assert.ok(first.baseline.includes("trail_dash"));
    assert.ok(!first.baseline.includes("catch_breath"));
    st.seeTech(first.baseline);
    st.collectedSet.add("vancouver");
    const next = freshTechniques({ state: st, config });
    assert.deepEqual(next, { baseline: [], fresh: ["seawall_sprint"] });
  });

  test("the card says NEW TECHNIQUE · NAME and points to the Kit; a batch is one card", () => {
    assert.equal(newTechText(["honk"]), "NEW TECHNIQUE · HONK · in the Kit");
    assert.equal(newTechText(["honk", "red_marker", "wind_back"]), "NEW TECHNIQUES · HONK, RED MARKER +1 · in the Kit");
    assert.equal(newTechText([]), "");
  });

  test("createKitWatch: one check per burst of pokes, waits while held, announces once", () => {
    const st = fakeState();
    const timers = [];
    const timer = (fn) => { timers.push(fn); return timers.length; };
    let held = false;
    const said = [];
    const w = createKitWatch({ state: st, config, held: () => held, announce: (ids) => said.push(ids), timer });
    w.poke(); w.poke(); w.poke();
    assert.equal(timers.length, 1, "pokes coalesce");
    timers.shift()();
    assert.deepEqual(said, [], "the baseline is silent");
    assert.ok(st.techSeen.length >= 4);
    assert.equal(st.kitViewed, st.techSeen.length, "and wears no NEW in the binder");
    st.story.flags[solvedFlag("goose")] = true;
    held = true;
    w.poke();
    timers.shift()();
    assert.deepEqual(said, [], "nothing under a scene");
    assert.equal(timers.length, 1, "it tries again");
    held = false;
    timers.shift()();
    assert.deepEqual(said, [["honk"]]);
    w.poke();
    timers.shift()();
    assert.deepEqual(said, [["honk"]], "never twice");
  });
});

describe("Kit: the save", () => {
  const mem = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };
  const fresh = (storage) => createGameState({ storage, stickers: [], spawn: { x: 1, y: 1 } });
  test("techSeen, kitViewed and foeLog survive a reload; junk does not", () => {
    const storage = mem();
    const st = fresh(storage);
    assert.deepEqual([st.techSeen, st.kitViewed, st.foeLog], [[], 0, {}]);
    assert.equal(st.seeTech(["trail_dash", "honk", "honk", "Bad!"]), 2);
    st.viewKit();
    assert.equal(st.kitViewed, 2);
    assert.equal(st.seeTech("red_marker"), 1);
    st.logFoe("lab_mate", true);
    st.logFoe("lab_mate", false);
    st.logFoe("BAD KEY", true);
    assert.ok(st.save({ force: true }));
    const back = fresh(storage);
    assert.ok(back.load());
    assert.deepEqual(back.techSeen, ["trail_dash", "honk", "red_marker"]);
    assert.equal(back.kitViewed, 2);
    assert.deepEqual(back.foeLog, { lab_mate: { met: 2, won: 1 } });
  });
});

describe("Kit: the first duel's lesson", () => {
  test("three short lines, momentum → intent → BREAK, no key names, no wall", () => {
    for (const lines of [DUEL_LESSON.labMate, DUEL_LESSON.narrator]) {
      assert.equal(lines.length, 3);
      assert.match(lines[0], /momentum/);
      assert.match(lines[1], /next move/);
      assert.match(lines[2], /BREAK/);
      for (const l of lines) {
        assert.ok(l.replace(/^[A-Z ]+: /, "").length <= 96, `fits one battle box: ${l}`);
        assert.doesNotMatch(l, /\b(press|space|enter|key|tap|click)\b/i);
      }
    }
    for (const l of DUEL_LESSON.labMate) assert.match(l, /^LAB MATE: /);
  });

  test("Lab Mate teaches it in the Prologue: his first duel is the Prologue's first fight", () => {
    const pro = src("js/story/prologue.js");
    const fights = [...pro.matchAll(/ui\.fight\('(\w+)'/g)].map((m) => m[1]);
    assert.equal(fights[0], "lab_mate");
    const s = withLesson(STORY_FOES.lab_mate);
    assert.deepEqual(s.introLines, [STORY_FOES.lab_mate.intro, DUEL_LESSON.labMate[0]]);
    const added = s.barks.slice(STORY_FOES.lab_mate.barks.length);
    assert.deepEqual(added, [{ turn: 1, text: DUEL_LESSON.labMate[1] }, { turn: 2, break: true, text: DUEL_LESSON.labMate[2] }]);
    assert.notEqual(s.barks, STORY_FOES.lab_mate.barks, "the data is never mutated");
    assert.equal(STORY_FOES.lab_mate.introLines, undefined);
  });

  test("once taught, never again; a scripted beat is left alone; anyone else gets the narrator", () => {
    const spec = STORY_FOES.dee_lay;
    assert.equal(withLesson(spec, { taught: true }), spec);
    assert.equal(withLesson({ ...spec, beat: { at: 0.5 } }).barks, spec.barks);
    assert.equal(withLesson(spec).introLines.at(-1), DUEL_LESSON.narrator[0]);
    assert.equal(LESSON_FLAG, "kit:lesson");
  });

  test("main.js gives the lesson in fightFoe, sets the flag after, logs the foe", () => {
    const main = src("js/main.js");
    const fight = main.slice(main.indexOf("async function fightFoe("), main.indexOf("async function battleLost("));
    assert.match(fight, /withLesson\(spec, \{ taught: state\.hasFlag\(LESSON_FLAG\) \}\)/);
    assert.match(fight, /if \(lesson !== spec\) state\.setFlag\(LESSON_FLAG\)/);
    assert.match(fight, /state\.logFoe\?\.\(notesKey\(spec\), res\.outcome === 'won'\)/);
    assert.match(fight, /addTechUses/, "rank-up toasts stay");
    assert.match(main, /createKitWatch\(/);
    assert.match(main, /state\.onChange\(\(\) => kitWatch\.poke\(\)\)/);
    assert.match(main, /story\.onEvent\(\(\) => kitWatch\.poke\(\)\)/);
    assert.match(main, /fridge\.show\('carryon', \{ editable: false, view: 'binder' \}\)/);
    assert.match(main, /await fridge\.show\('carryon'\)/, "rest stops open the Kit to repack");
  });
});

describe("Kit: UI wiring and style", () => {
  test("every KIT_TEXT key the panel and the menu use exists", () => {
    const keys = (code, name) => new Set([...code.matchAll(new RegExp(`\\b${name}\\.([a-zA-Z_]\\w*)`, "g"))].map((m) => m[1]));
    for (const [file, name] of [["js/ui/kitpanel.js", "K"], ["js/game/kit.js", "K"], ["js/ui/menu.js", "KT"]]) {
      const used = keys(src(file), name);
      assert.ok(used.size > 0, file);
      for (const k of used) assert.ok(k in KIT_TEXT, `${file}: ${name}.${k}`);
    }
  });

  test("the fridge's KIT tab is the kit panel; the tab id stays 'carryon' for the story", () => {
    const fr = src("js/ui/fridge.js");
    assert.match(fr, /export const FRIDGE_TABS = \['magnets', 'carryon', 'passport'\]/);
    assert.match(fr, /kit\.render\(body, \{ editable \}\)/);
    assert.match(fr, /if \(tab === 'carryon' && kit\.back\(\)\) return;/);
    assert.doesNotMatch(src("js/ui/kitpanel.js"), /innerHTML|insertAdjacentHTML/);
  });

  test("the panel enforces the 0-cost rule through repackSlot and says why", () => {
    const kp = src("js/ui/kitpanel.js");
    assert.match(kp, /repackSlot\(ids, selSlot, id, rankLookup\(state\)\)/);
    assert.match(kp, /packReport\(ids, rankLookup\(state\)\)/);
    assert.match(kp, /K\.needFree/);
    assert.match(kp, /K\.readOnlyNote/);
    assert.match(kp, /role: 'switch'/);
  });

  test("kit.css is flat, linked once after duel.css, phone-first and reduced-motion aware", () => {
    const css = src("css/kit.css").replace(/\/\*[\s\S]*?\*\//g, "");
    assert.doesNotMatch(css, /gradient|glow|drop-shadow|text-shadow|box-shadow:\s*0 0 \d+px/);
    assert.match(css, /max-width:\s*640px/);
    assert.match(css, /prefers-reduced-motion/);
    const html = src("index.html");
    assert.equal(html.match(/css\/kit\.css/g)?.length, 1);
    assert.match(html, /href="css\/duel\.css">\n\s*<link rel="stylesheet" href="css\/kit\.css">/);
  });

  test("the pack the panel shows is the live carry-on (a 0-cost technique always in it)", () => {
    const st = fakeState({ collected: ["vancouver", "halifax", "monaco"] });
    const res = resolveCarryOn({ state: st, config });
    assert.ok(packReport(res.slots.map((m) => m.id)).free);
  });
});
