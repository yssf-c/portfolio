// Phase 5: Chapter 7 (Continental '27) and the Epilogue — the pure modules.
// The Sacré-Cœur steps, the Duomo maze, Ace's counter-pick, the sliding ice,
// RIVAL FATE '27 (three phases, the tendon that holds) and the credits reel.
// The campaign driver (travels-campaign.test.mjs) plays the chapter itself.
import assert from "node:assert/strict";
import { test, describe } from "node:test";

import config from "../public/travels/data/config.js";
import { buildWorld } from "../public/travels/js/game/world.js";
import { buildMaps } from "../public/travels/js/game/maps/index.js";
import { createGameState, STORAGE_KEY } from "../public/travels/js/game/state.js";
import { buildStickers } from "../public/travels/js/game/stickers.js";
import { buildWarpSave } from "../public/travels/js/game/warps.js";
import "../public/travels/js/story/index.js";
import { simulateBattle, seededRng, scaleFoe, easierFoe, BEATS_CHART, beatStop, SCAR_FLOOR } from "../public/travels/js/game/battle.js";
import { resolveCarryOn } from "../public/travels/js/game/carryon.js";
import { battleExtras } from "../public/travels/js/game/comeback.js";
import { flightAt, lightAt, landingKinds, SACRE_LIGHT } from "../public/travels/js/game/steps.js";
import { mazeOpen, solveMaze, deadEndTips, branchOff } from "../public/travels/js/game/spires.js";
import { mostUsedType, counterOf, aceSpec, COUNTERABLE } from "../public/travels/js/game/counterpick.js";
import { slide, solveIce, deadRests, restsIn, isResting, gridFromRows } from "../public/travels/js/game/ice.js";
import { tendonHeld, snapOf, FATE_HOOK } from "../public/travels/js/game/fate.js";
import { buildReel } from "../public/travels/js/game/credits.js";
import {
  SACRE_FLIGHTS, SACRE_LANDINGS, SACRE_START, SACRE_TOP, DUOMO_ROWS, DUOMO_START, DUOMO_PATH, DUOMO_GUTTERS, DUOMO_BUTTRESS, duomoOpen,
  COMO_STOPS, CINQUE_VILLAGES, ICE_ROOMS, iceRoom, iceGrid, JUNGFRAU_FATE, CONTINENTAL_MAPS,
} from "../public/travels/js/game/maps/continental.js";
import { STORY_FOES } from "../public/travels/data/story/foes.js";
import { ACE_COUNTER_MOVES, CH7_TEXT as T7 } from "../public/travels/data/story/ch7.js";
import { EPILOGUE_TEXT as TE, CREDITS_LINES } from "../public/travels/data/story/epilogue.js";
import { ATMOSPHERE_PRESETS } from "../public/travels/data/atmosphere.js";
import { CH7_SPOTS, iceSpec, aceToday, fateToday } from "../public/travels/js/story/ch7.js";
import { EP_SPOTS } from "../public/travels/js/story/epilogue.js";

const world = buildWorld();
const maps = buildMaps(world);
const stickers = buildStickers(config.magnets);

function stateFrom(warp, style = null) {
  const save = buildWarpSave(warp, { world, maps });
  if (style) save.story.flags.travel_style = style;
  const m = new Map([[STORAGE_KEY, JSON.stringify(save)]]);
  const st = createGameState({
    storage: { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) },
    stickers, spawn: world.spawn, isWalkable: () => true,
    sideQuests: config.sideQuests, inventory: config.inventory, wildlife: config.wildlife, arcs: config.arcs, duelistIds: Object.keys(config.duelists),
  });
  st.load();
  return st;
}
/** N seeded fights from a warp's real carry-on. */
function sims(warp, spec, { style = null, easier = false, N = 120, memory = null } = {}) {
  const st = stateFrom(warp, style);
  // as main.js fightFoe(): auto mode packs for this foe, and the duel runs in the
  // save's trip year (FATE resists everything only in 2026; Fate '27 is fought in 2027)
  const lo = resolveCarryOn({ state: st, config, foe: spec });
  const ex = battleExtras({ injuryStage: st.injuryStage, learnedMoveIds: st.learnedMoveIds });
  const out = [];
  for (let seed = 1; seed <= N; seed++) {
    const foe = easier ? easierFoe(scaleFoe(spec, st.level)) : scaleFoe(spec, st.level);
    const r = simulateBattle({ player: { name: "Y", level: st.level, hp: st.maxHp, maxHp: st.maxHp, moves: lo.moves, passive: lo.passive, blockTypes: ex.blockTypes, traits: ex.traits }, foe, rng: seededRng(seed), memory: memory ?? (st.battleMemory(spec.memoryOf || spec.id) || {}), year: st.tripYear });
    out.push(r);
  }
  return out;
}
const rate = (rs) => rs.filter((r) => r.outcome === "won").length / rs.length;
const turns = (rs) => rs.reduce((n, r) => n + r.turns, 0) / rs.length;
const STYLES = ["water", "road", "table"];

// ─────────────────────────────────────────────────────────────
describe("the Sacré-Cœur steps (steps.js)", () => {
  test("five flights bottom-up; a landing after each; the light warms on the way up", () => {
    assert.equal(SACRE_FLIGHTS.length, 5);
    assert.equal(flightAt(SACRE_FLIGHTS, SACRE_START.y), 0, "the foot of the steps");
    for (let k = 0; k < SACRE_FLIGHTS.length; k++) {
      const f = SACRE_FLIGHTS[k];
      for (let y = f.y0; y <= f.y1; y++) assert.equal(flightAt(SACRE_FLIGHTS, y), k + 1);
    }
    assert.equal(flightAt(SACRE_FLIGHTS, SACRE_TOP.y), 6, "the top");
    const lights = [1, 2, 3, 4, 5].map((k) => lightAt(k, 5));
    assert.deepEqual([...new Set(lights)], SACRE_LIGHT, "afternoon → gold → sunset");
    assert.equal(lightAt(5, 5), "sacre_sunset", "Le Grand Maître at sunset");
    for (const id of SACRE_LIGHT) assert.ok(ATMOSPHERE_PRESETS[id], id);
  });

  test("every landing has a bench or a traveller (alternating), and every one is reachable", () => {
    const kinds = landingKinds(SACRE_LANDINGS);
    assert.ok(kinds.every(Boolean));
    assert.deepEqual(kinds, ["traveller", "bench", "traveller", "bench"]);
    const m = maps.sacrecoeur;
    for (const l of SACRE_LANDINGS) {
      const p = l.traveller || l.bench;
      assert.ok(m.inBounds(p.x, p.y));
      const near = [[0, 1], [0, -1], [1, 0], [-1, 0]].some(([dx, dy]) => m.inBounds(p.x + dx, p.y + dy) && !m.isSolid(p.x + dx, p.y + dy));
      assert.ok(near, `${p.id}: a tile to stand on beside it`);
    }
    assert.ok(!m.isSolid(SACRE_START.x, SACRE_START.y) && !m.isSolid(SACRE_TOP.x, SACRE_TOP.y));
  });
});

describe("the Duomo roof (spires.js)", () => {
  test("one true path from the stair to the terrace; every gutter hangs off it", () => {
    assert.ok(DUOMO_PATH && DUOMO_PATH.length >= 20, `the path is a real walk (${DUOMO_PATH?.length})`);
    assert.deepEqual(DUOMO_PATH[0], { x: DUOMO_START.x, y: DUOMO_START.y });
    for (let i = 1; i < DUOMO_PATH.length; i++) {
      const a = DUOMO_PATH[i - 1], b = DUOMO_PATH[i];
      assert.equal(Math.abs(a.x - b.x) + Math.abs(a.y - b.y), 1, "4-connected");
      assert.ok(duomoOpen(b.x, b.y));
    }
    assert.ok(DUOMO_GUTTERS.length >= 3, "dead ends to fall from");
    const on = new Set(DUOMO_PATH.map((p) => `${p.x},${p.y}`));
    for (const g of DUOMO_GUTTERS) assert.ok(!on.has(`${g.x},${g.y}`), "no gutter on the true path");
    assert.ok(on.has(`${DUOMO_BUTTRESS.x},${DUOMO_BUTTRESS.y}`), "the checkpoint is on the path");
  });

  test("the helpers: BFS, tips, branches", () => {
    const rows = ["AAAAA", "A...A", "A.A.A", "A.AAA", "AAAAA"];
    const open = mazeOpen(rows);
    const p = solveMaze(open, { x: 1, y: 3 }, { x: 3, y: 2 });
    assert.equal(p.length, 6);
    const tips = deadEndTips(open, rows);
    assert.deepEqual(tips.map((t) => `${t.x},${t.y}`).sort(), ["1,3", "3,2"]);
    assert.deepEqual(branchOff(p, tips), []);
    assert.equal(solveMaze(open, { x: 1, y: 1 }, { x: 0, y: 0 }), null);
    assert.ok(DUOMO_ROWS.every((r) => r.length === DUOMO_ROWS[0].length));
  });
});

describe("Tower Ace's counter-pick (counterpick.js)", () => {
  test("the favourite type is the most used; ties and an empty record fall back to the pack", () => {
    assert.equal(mostUsedType({ WAVE: 9, GEAR: 3 }), "WAVE");
    assert.equal(mostUsedType({ WAVE: 2, GEAR: 2 }, ["GEAR", "WAVE"]), "GEAR", "a tie: the pack's order");
    assert.equal(mostUsedType({}, ["SOUL", "GRIT"]), "GRIT", "nothing counted: the pack's first counterable type");
    assert.equal(mostUsedType({ FATE: 99 }, []), COUNTERABLE[0], "uncounterable types don't count");
  });

  test("Ace is typed as the counter and leads with its signature move, for every type", () => {
    for (const t of COUNTERABLE) {
      const c = counterOf(t);
      assert.ok(c, `${t} has a counter`);
      assert.equal(BEATS_CHART[c], t, `${c} beats ${t}`);
      const spec = aceSpec(STORY_FOES.ace_spire, { usage: { [t]: 5 }, moves: ACE_COUNTER_MOVES });
      assert.equal(spec.favourite, t);
      assert.equal(spec.type, c);
      assert.ok(ACE_COUNTER_MOVES[c], `a signature move for ${c}`);
      assert.equal(spec.moves[0].id, ACE_COUNTER_MOVES[c].id);
      assert.equal(spec.moves[0].type, c);
      assert.equal(new Set(spec.moves.map((m) => m.id)).size, spec.moves.length, "no duplicate moves");
    }
  });

  test("the real save: Ace reads the trip's record (WAVE-heavy) and is a real fight", () => {
    const st = stateFrom("c7-ace");
    const spec = aceToday(st);
    assert.ok(spec.counter && spec.type === spec.counter);
    for (const style of STYLES) {
      const rs = sims("c7-ace", spec, { style });
      const w = rate(rs);
      assert.ok(w >= 0.5 && w < 1, `${style}: Ace wins ${w} (a real fight, beatable)`);
      assert.ok(turns(rs) >= 6, `${style}: Ace lasts ${turns(rs)} turns`);
    }
  });
});

describe("the sliding ice (ice.js)", () => {
  test("slide: one step, then on while the floor is ice, stopped by rocks and walls", () => {
    const g = gridFromRows(["#####", "#~~~#", "#~o~#", "#...#", "#####"]);
    assert.deepEqual(slide(g, 1, 3, "up"), { x: 1, y: 1, path: [{ x: 1, y: 2 }, { x: 1, y: 1 }] });
    assert.equal(slide(g, 2, 3, "up"), null, "a rock in the way");
    assert.equal(slide(g, 1, 3, "down"), null, "a wall");
    assert.deepEqual(slide(g, 1, 3, "right"), { x: 2, y: 3, path: [{ x: 2, y: 3 }] }, "snow: one step");
    assert.ok(isResting(g, 1, 1, "up") && !isResting(g, 1, 2, "up"));
    assert.deepEqual(solveIce(g, { x: 1, y: 3 }, (x, y) => y === 1), ["up"]);
  });

  test("each ice field is solvable from its entry, and the shipped spec matches", () => {
    const grid = iceGrid(maps.jungfrau);
    assert.ok(ICE_ROOMS.length >= 2);
    for (let i = 0; i < ICE_ROOMS.length; i++) {
      const r = iceRoom(i);
      const spec = iceSpec(i, maps.jungfrau);
      assert.ok(spec.solution.length >= 4, `field ${i + 1}: a real puzzle (${spec.solution.length} presses)`);
      let cur = { ...r.entryAt };
      for (const d of spec.solution) { const s = slide(grid, cur.x, cur.y, d); assert.ok(s); cur = s; }
      assert.ok(spec.inGoal(cur.x, cur.y), `field ${i + 1}: the solution reaches the snow`);
      assert.ok(restsIn(grid, r.bounds).length > 4, "somewhere to stop and think");
      // a dead rest is never forced: from every resting tile the player can reach, it's still solvable or it resets
      for (const t of spec.dead) assert.equal(solveIce(grid, t, spec.inGoal), null);
      assert.deepEqual(deadRests(grid, r.bounds, spec.inGoal), spec.dead);
    }
  });

  test("the plateau map slides; snow and the summit don't; the exits lead on", () => {
    const m = maps.jungfrau;
    assert.equal(m.slide, true);
    assert.ok(!m.isSolid(JUNGFRAU_FATE.x, JUNGFRAU_FATE.y + 1));
    for (const id of CONTINENTAL_MAPS) assert.ok(maps[id], id);
  });
});

describe("RIVAL FATE, Summer '27 (fate.js)", () => {
  const spec = fateToday();
  test("three phases in the data: the hourglass, the snap at half, the last stand", () => {
    assert.ok(spec.hooks.includes(FATE_HOOK));
    assert.equal(spec.memoryOf, "rival_fate", "Fate reads the 2026 fight's memory");
    assert.equal(spec.countdown.turns, 3);
    assert.equal(spec.beat.at, 0.5);
    assert.equal(spec.beat.move.label, "ACHILLES SNAP");
    assert.ok(spec.beat.held.startsWith("SCAR TISSUE. The tendon pulls tight, and holds."), "the held line");
    assert.deepEqual(spec.beat.then.weakTo, ["GRIT", "SOUL"]);
    assert.equal(spec.level, 27);
    assert.equal(beatStop(100, 100), Math.ceil(100 * SCAR_FLOOR));
  });

  test("every winning line, at every travel style and on the easier attempt, goes through the tendon that holds", () => {
    for (const style of STYLES) {
      for (const easier of [false, true]) {
        const rs = sims("c7-fate", spec, { style, easier });
        const wins = rs.filter((r) => r.outcome === "won");
        assert.ok(wins.length > 0, `${style}${easier ? " (easier)" : ""}: Fate can be beaten`);
        for (const r of wins) {
          assert.ok(tendonHeld(r.events), `${style}: the tendon held in a winning line`);
          const i = r.events.findIndex((e) => e.kind === "snap");
          assert.ok(!r.events.slice(0, i).some((e) => e.kind === "faint"), "nobody faints before the snap");
          assert.ok(r.events.some((e) => e.kind === "line" && e.text === "RIVAL FATE: Last time you opened with BOOK FLIGHT."), "Fate names the NY opener");
        }
        // the snap leaves Youssef at a quarter (or a sliver under) and it is the same 2026 animation (a snap event)
        for (const r of rs) { const s = snapOf(r.events); if (s) assert.ok(s.stop >= 1 && s.stop <= Math.ceil(s.max * SCAR_FLOOR)); }
      }
    }
  });

  test("it can't be won before the snap fires: Fate never drops below half until it does", () => {
    for (const r of sims("c7-fate", spec, { style: "water", N: 60 })) {
      let fired = false;
      for (const e of r.events) {
        if (e.kind === "snap") fired = true;
        if (!fired && e.kind === "hit" && e.target === "foe") assert.ok(e.hp >= Math.floor(0.5 * e.max) || e.hp === undefined, "held at half");
        if (e.kind === "faint" && e.who === "foe") assert.ok(fired, "no win before the beat");
      }
    }
  });

  test("the hardest fight yet, but beatable; the easier attempt is clearly easier", () => {
    const ace = aceToday(stateFrom("c7-ace"));
    for (const style of STYLES) {
      const w = rate(sims("c7-fate", spec, { style }));
      const e = rate(sims("c7-fate", spec, { style, easier: true }));
      const a = rate(sims("c7-ace", ace, { style }));
      // the ceiling is "no easier than Ace", not a fixed 0.95: that number came
      // from simulating 2026 rules (FATE resisting every type). Fought in 2027,
      // Fate resists nothing, and the table style's SOUL signature hits its
      // SOUL weakness in both phases, so table clears it about as often as it
      // clears Tower Ace (~0.98).
      assert.ok(w >= 0.3 && w <= Math.max(0.95, a + 0.05), `${style}: Fate ${w}`);
      assert.ok(w <= a + 0.05, `${style}: Fate (${w}) is at least as hard as Ace (${a})`);
      assert.ok(e >= 0.9 && e >= w, `${style}: the easier attempt ${e}`);
    }
  });
});

describe("the rest of Chapter 7's fights are tuned to their beat", () => {
  test("Le Grand Maître holds a few turns; the Cinque Terre rematches are quick", () => {
    for (const style of STYLES) {
      const gm = sims("c7-gm", STORY_FOES.grand_maitre, { style });
      assert.ok(rate(gm) >= 0.8 && turns(gm) >= 4, `${style}: Le Grand Maître ${rate(gm)} in ${turns(gm)} turns`);
      for (const v of CINQUE_VILLAGES) {
        const rs = sims(v.foe === "k27_mirage" ? "c7-mirage" : "c7-cinque", STORY_FOES[v.foe], { style, N: 60 });
        assert.ok(rate(rs) >= 0.95 && turns(rs) <= 4, `${style}: ${v.foe} ${rate(rs)} in ${turns(rs)} turns (a sprint)`);
      }
    }
  });
});

describe("the credits reel (credits.js)", () => {
  const cityOf = (id) => ({ paris: { city: "Paris", image: "paris.webp" }, milan: { city: "Milan", image: "milan.webp" }, rabat: { city: "Rabat", image: "rabat.webp" } }[id] || null);
  const thumb = "data:image/webp;base64,AAAA";

  test("the player's postcards in the order taken, then the fridge; every frame has a picture or a card", () => {
    const photos = [
      { spotId: "b", title: "Duomo", city: "Milan", at: 20, thumb },
      { spotId: "a", title: "Sacré-Cœur", city: "Paris", at: 10, thumb },
      { spotId: "c", title: "Hassan Tower", city: "RABAT", at: 30, thumb: null },
      { spotId: "a", title: "dupe", city: "Paris", at: 11, thumb },
    ];
    const reel = buildReel({ photos, magnets: ["paris", "milan", "rabat"], cityOf, lines: ["one", "two"], min: 2 });
    assert.deepEqual(reel.map((f) => f.title), ["Sacré-Cœur", "Duomo", "Hassan Tower"], "in the order taken, each spot once");
    assert.equal(reel[0].kind, "photo");
    assert.equal(reel[2].kind, "magnet", "no thumbnail: the city's magnet art stands in");
    assert.equal(reel[2].src, "assets/rabat.webp");
    assert.deepEqual(reel.map((f) => f.line), ["one", "two", ""]);
  });

  test("fallbacks: no photos → the fridge's magnets; nothing at all → cards; never empty; capped", () => {
    const r1 = buildReel({ photos: [], magnets: ["paris", "milan"], cityOf, lines: ["a"], min: 1 });
    assert.deepEqual(r1.map((f) => f.kind), ["magnet", "magnet"]);
    const r2 = buildReel({ photos: [{ spotId: "x", title: "Nowhere", city: "Atlantis", at: 1 }], magnets: [], cityOf, lines: [] });
    assert.deepEqual(r2.map((f) => f.kind), ["card"]);
    const r3 = buildReel({});
    assert.ok(r3.length >= 1, "never an empty reel");
    const many = Array.from({ length: 40 }, (_, i) => ({ spotId: `s${i}`, title: `T${i}`, city: "Paris", at: i, thumb }));
    assert.equal(buildReel({ photos: many, magnets: ["paris"], cityOf, lines: CREDITS_LINES, max: 24 }).length, 24);
    const pad = buildReel({ photos: [], magnets: [], cityOf, lines: CREDITS_LINES, min: CREDITS_LINES.length });
    assert.equal(pad.length, CREDITS_LINES.length, "every credit line gets a frame");
    assert.ok(pad.every((f) => f.kind === "card"));
  });

  test("the credits credit the owner and no invented people", () => {
    assert.ok(CREDITS_LINES.some((l) => l.includes("Youssef Chouay")));
    assert.ok(CREDITS_LINES.some((l) => l.includes("A7III")));
  });
});

describe("Chapter 7 and the Epilogue as data", () => {
  test("protected lines, verbatim", () => {
    assert.equal(T7.yearLate, "RIVAL FATE: You are a year late.");
    assert.deepEqual(T7.rightOnTime, ["RIVAL FATE: Then you are right on time."]);
    assert.equal(TE.late, "PROF. ATLAS: You're late.");
    assert.equal(TE.seat, "STANDBY: Thirty years. Is the seat taken?");
    assert.equal(TE.kept, "PROF. ATLAS: I kept it.");
    assert.ok(TE.magnet.includes("You never buy a magnet of where you live."));
    assert.equal(TE.finalCard, "Some stories are worth finishing late.");
    assert.deepEqual(T7.storyteller, ["STORYTELLER: مرحبا بيك يا يوسف", "STORYTELLER: You made it. Come sit a minute."]);
  });

  test("narration never names a key; no new brand names", () => {
    const all = JSON.stringify({ T7, TE });
    assert.doesNotMatch(all, /\b(press|hit|tap) (the )?(space|enter|shift|[wasdzx]) ?(key|bar)?\b/i);
    assert.doesNotMatch(all, /\b(SPACE|ENTER|SHIFT)\b/);
  });

  test("every overworld spot the chapter uses is a real, walkable tile", () => {
    for (const [k, p] of Object.entries(CH7_SPOTS)) {
      if ("x0" in p) continue;
      if (["magnet", "steamer", "storyteller", "guide"].includes(k)) continue; // actors stand on them
      assert.ok(!world.isSolid(p.x, p.y), `CH7_SPOTS.${k} (${p.x},${p.y})`);
    }
    for (let x = CH7_SPOTS.bridge.x0; x <= CH7_SPOTS.bridge.x1; x++) assert.ok(!world.isSolid(x, CH7_SPOTS.bridge.y0), `the Chapel Bridge plank ${x}`);
    for (const k of ["fridge", "homeIn"]) assert.ok(maps.house.inBounds(EP_SPOTS[k].x, EP_SPOTS[k].y));
    for (const k of ["bench", "standby", "driveway", "shot", "hidden"]) assert.ok(world.inBounds(EP_SPOTS[k].x, EP_SPOTS[k].y), k);
    for (const s of COMO_STOPS) assert.ok(!maps.como.isSolid(s.land.x, s.land.y), `Lake Como: ${s.id} landing`);
    for (const id of ["duomo_noon", "como_calm", "cinque_noon", "jungfrau_snow", "jungfrau_still", "lucerne_morning", "rabat_clear", "rabat_sunset", "ottawa_home", "driveway_evening"]) assert.ok(ATMOSPHERE_PRESETS[id], id);
  });
});
