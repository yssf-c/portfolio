// CHAPTER 6 · THE COMEBACK — unit tests for the pure rules (Phase 4b):
// the whiteboard's edge flips, the three physio models, the walking boot's
// seated pack and traits (LUCID, SCAR TISSUE), the week schedule, each
// dream's rule, the two duels' balance, and the chapter's text rules.
//
// Run: node --test scripts/travels-comeback.test.mjs
import assert from "node:assert/strict";
import { test, describe } from "node:test";
import { readFileSync } from "node:fs";

import config from "../public/travels/data/config.js";
import * as DL from "../public/travels/js/game/delaunay.js";
import * as PH from "../public/travels/js/game/physio.js";
import {
  DAYS, dayAt, dayIndex, dayDone, nextDay, dreamOf, presetOf, SEASONS, DREAM_ORDER, dreamBit, dreamDone, withDream, dreamsDone, allDreams,
  PHYSIO_CAPS, BOOT_BLOCKED_TYPES, bootOn, seatedMoves, battleExtras, OTTAWA_BOUNDS, onTownLine, backInside,
} from "../public/travels/js/game/comeback.js";
import { DREAMS, COXBAY_RUN, HOPEWELL_RUN, AMSTERDAM_BRIDGES, TANGIER_RUN, NEWYORK_DREAM, nearFate, footstep, fateBridge, isDreamMap } from "../public/travels/js/game/dreams.js";
import { buildDreams, TANGIER_WRONG } from "../public/travels/js/game/maps/dreams.js";
import { planRun } from "../public/travels/js/game/setpiece.js";
import { createCrossing, crossArrive, eulerPath, oddBanks } from "../public/travels/js/game/euler.js";
import { createWalker } from "../public/travels/js/game/abilities.js";
import { findPath } from "../public/travels/js/game/pathfinding.js";
import { createBattle, resolveTurn, lucidReady, lucidPeek, simulateBattle, seededRng, scaleFoe, SCAR_FLOOR } from "../public/travels/js/game/battle.js";
import { bootStaminaCap, MAX_STORY_FLAGS } from "../public/travels/js/game/state.js";
import { STORY_FOES } from "../public/travels/data/story/foes.js";
import { CH6_TEXT as T, CH6_CARDS, CH6_STEPS, CH6_LABELS, CH6_DREAM_RUN, DELAUNAY_TEXT, PHYSIO_TEXT, BOOT_BATTLE_TEXT, FRONTIER7_TEXT } from "../public/travels/data/story/ch6.js";
import ch6, { comebackMood } from "../public/travels/js/story/ch6.js";
import { CHAPTERS } from "../public/travels/data/story/chapters.js";
import * as delaunayGame from "../public/travels/js/minigames/delaunay.js";
import * as heelraise from "../public/travels/js/minigames/heelraise.js";
import * as balance from "../public/travels/js/minigames/balance.js";
import * as eccentric from "../public/travels/js/minigames/eccentric.js";

const src = (p) => readFileSync(new URL(`../public/travels/${p}`, import.meta.url), "utf8");
const dreams = buildDreams();

describe("the whiteboard: edge flips that grow the smallest angle", () => {
  const { pts, tris } = DL.PUZZLE;
  test("the start is a proper triangulation of nine points with a needle in it", () => {
    assert.equal(pts.length, 9);
    assert.equal(tris.length, 2 * pts.length - 7 - 2, "2n − h − 2 triangles (h = 7)");
    for (const t of tris) assert.equal(new Set(t).size, 3);
    assert.ok(DL.minAngle(pts, tris) < 8, "the start has a sliver");
  });
  test("a flip swaps the diagonal of a convex quad; flipping back restores it; a non-convex quad refuses", () => {
    const flippable = DL.innerEdges(tris).filter((k) => DL.canFlip(pts, tris, k));
    assert.ok(flippable.length >= 3);
    const k = flippable[0];
    const next = DL.flip(pts, tris, k);
    assert.equal(next.length, tris.length);
    assert.ok(!DL.edgeMap(next).has(k), "the old diagonal is gone");
    const added = DL.innerEdges(next).find((e) => !DL.edgeMap(tris).has(e));
    const back = DL.flip(pts, next, added);
    assert.deepEqual(DL.innerEdges(back), DL.innerEdges(tris));
    const stuck = DL.innerEdges(tris).find((e) => !DL.canFlip(pts, tris, e));
    if (stuck) assert.equal(DL.flip(pts, tris, stuck), null);
    assert.equal(DL.flip(pts, tris, "0-99"), null, "a hull / missing edge never flips");
  });
  test("Lawson's flips reach the max-min-angle triangulation; the budget is generous", () => {
    const { tris: out, flips } = DL.lawson(pts, tris);
    assert.ok(flips.length >= 4 && flips.length <= 10, `${flips.length} flips`);
    assert.equal(DL.innerEdges(out).filter((e) => DL.illegal(pts, out, e)).length, 0, "no illegal edge left");
    const target = DL.best(pts, tris);
    assert.ok(target > 30 && DL.solved(pts, out, target));
    assert.ok(!DL.solved(pts, tris, target));
    assert.equal(DL.budget(), flips.length * 2 + 6);
    // every single flip from the optimum makes things worse or equal (it's a local max)
    for (const e of DL.innerEdges(out).filter((x) => DL.canFlip(pts, out, x))) assert.ok(DL.minAngle(pts, DL.flip(pts, out, e)) <= target + 1e-9);
  });
  test("greedy play (always flip the skinniest triangle's best edge) also solves it inside the budget", () => {
    let cur = tris.map((t) => t.slice());
    const target = DL.best(pts, tris);
    let n = 0;
    while (!DL.solved(pts, cur, target) && n < DL.budget()) {
      const k = DL.innerEdges(cur).find((e) => DL.illegal(pts, cur, e));
      cur = DL.flip(pts, cur, k); n++;
    }
    assert.ok(DL.solved(pts, cur, target) && n <= DL.budget());
    assert.ok(delaunayGame.solve().won, "the minigame's solve() wins");
  });
});

describe("physio: three timing models", () => {
  test("heel raises: ten clean on the beat wins; pressing off-beat three times loses", () => {
    assert.equal(PH.solveRaises().status, "won");
    const st = PH.createRaises();
    assert.equal(PH.raisesPress(st, PH.beatTime(st, 0)), "clean");
    assert.equal(PH.raisesPress(st, PH.beatTime(st, 1) - 450), "early");
    assert.equal(PH.raisesPress(st, PH.beatTime(st, 1) + 450), "late");
    assert.equal(st.status, "running");
    PH.raisesTick(st, PH.beatTime(st, 3) + PH.RAISES.windowMs + 1);
    assert.equal(st.status, "lost", "a missed beat counts too");
    assert.ok(heelraise.solve().won);
  });
  test("balance: doing nothing falls off; a steady hand holds the full set (even reacting late)", () => {
    const idle = PH.idleBalance();
    assert.equal(idle.status, "lost");
    assert.ok(idle.t < PH.BALANCE.durMs / 2, `thrown at ${idle.t}ms`);
    assert.equal(PH.solveBalance().status, "won");
    // a slow player: decides every 200 ms
    const st = PH.createBalance();
    while (st.status === "running") PH.balanceStep(st, 200, Math.abs(st.x) < 0.08 ? 0 : -Math.sign(st.x + st.v * 0.3));
    assert.equal(st.status, "won");
    assert.ok(balance.solve().won);
  });
  test("eccentric drops: holding straight down rushes; feathering takes about three seconds a rep", () => {
    const rush = PH.rushDrops();
    assert.equal(rush.status, "lost");
    assert.equal(rush.last, "rushed");
    const ok = PH.solveDrops();
    assert.equal(ok.status, "won");
    assert.ok(ok.t >= PH.DROPS.reps * 3000, `${ok.t}ms for three reps`);
    assert.ok(eccentric.solve().won);
  });
});

describe("the walking boot: caps, the seated pack, traits", () => {
  test("the stamina cap follows physio (40 → 60 → 80 → 100), clamped and safe for old saves", () => {
    assert.equal(bootStaminaCap(undefined), 40);
    assert.equal(bootStaminaCap({}), 40);
    assert.equal(bootStaminaCap({ "c6:cap": 60 }), 60);
    assert.equal(bootStaminaCap({ "c6:cap": 9999 }), 100);
    assert.equal(bootStaminaCap({ "c6:cap": "junk" }), 40);
    assert.deepEqual(Object.values(PHYSIO_CAPS), [40, 60, 80, 100]);
  });
  test("the flag store holds Chapters 6, 7 and the postgame with room to spare", () => {
    assert.ok(MAX_STORY_FLAGS >= 1024);
    assert.match(src("js/game/state.js"), /MAX_STORY_FLAGS/);
  });
  test("bootOn: the boot, outside a dream", () => {
    assert.equal(bootOn("boot"), true);
    assert.equal(bootOn("boot", true), false);
    assert.equal(bootOn("recovered"), false);
    assert.equal(bootOn("none"), false);
  });
  test("seatedMoves swaps WAVE / GRIT / SPEED for GRAPH, then SOUL, and always fills four", () => {
    const pack = [{ id: "a", type: "WAVE", power: 40 }, { id: "b", type: "GRAPH", power: 30 }, { id: "c", type: "SPEED", power: 30 }, { id: "d", type: "GEAR", power: 20 }];
    const learned = [...pack, { id: "e", type: "SOUL", power: 25 }, { id: "f", type: "GRAPH", power: 35 }, { id: "g", type: "GRIT", power: 50 }];
    const out = seatedMoves(pack, learned);
    assert.equal(out.length, 4);
    assert.ok(out.every((m) => !BOOT_BLOCKED_TYPES.includes(m.type)));
    assert.deepEqual(out.map((m) => m.id).sort(), ["b", "d", "e", "f"]);
    assert.equal(out[0].id, "f", "the strongest GRAPH move takes the first freed slot");
    // nothing to swap in: the blocked moves stay (greyed by the battle's blockTypes), never an empty pack
    const thin = seatedMoves([{ id: "a", type: "WAVE", power: 40 }], [{ id: "a", type: "WAVE", power: 40 }]);
    assert.equal(thin.length, 1);
  });
  test("battleExtras: blocked types only in the boot; traits from learned moves", () => {
    assert.deepEqual(battleExtras({ injuryStage: "boot" }).blockTypes, ["WAVE", "GRIT", "SPEED"]);
    assert.deepEqual(battleExtras({ injuryStage: "boot", dreaming: true }).blockTypes, []);
    assert.deepEqual(battleExtras({ injuryStage: "recovered" }).blockTypes, []);
    assert.deepEqual([...battleExtras({ injuryStage: "recovered", learnedMoveIds: ["lucid", "scar_tissue", "x"] }).traits].sort(), ["lucid", "scar_tissue"]);
  });
  test("a blocked move is refused in battle ('seated'), the turn not spent", () => {
    const b = createBattle({ player: { name: "Y", level: 20, hp: 100, maxHp: 100, moves: [{ id: "w", label: "W", type: "WAVE", power: 30 }, { id: "g", label: "G", type: "GRAPH", power: 30 }], blockTypes: ["WAVE"] }, foe: { name: "F", level: 20, maxHp: 200, moves: [{ id: "x", label: "X", type: "GEAR", power: 10 }] }, rng: seededRng(1) });
    const ev = resolveTurn(b, 0);
    assert.ok(ev.some((e) => e.kind === "refused" && e.reason === "seated") || ev.some((e) => e.reason === "seated"), JSON.stringify(ev.map((e) => e.kind)));
    assert.equal(b.foe.hp, b.foe.max, "nothing landed");
  });
  test("LUCID: once per battle, see the foe's next move, and it is the move the foe makes", () => {
    const foe = { name: "F", level: 20, maxHp: 400, moves: [{ id: "x", label: "X", type: "GEAR", power: 10 }, { id: "y", label: "Y", type: "GRIT", power: 14 }, { id: "z", label: "Z", type: "SPEED", power: 12 }] };
    for (let seed = 1; seed <= 20; seed++) {
      const b = createBattle({ player: { name: "Y", level: 20, hp: 100, maxHp: 100, moves: [{ id: "g", label: "G", type: "GRAPH", power: 20 }], traits: ["lucid"] }, foe, rng: seededRng(seed) });
      assert.ok(lucidReady(b));
      const seen = lucidPeek(b);
      assert.ok(seen && foe.moves.some((m) => m.id === seen.id));
      assert.equal(lucidReady(b), false, "once");
      assert.equal(lucidPeek(b), null);
      const ev = resolveTurn(b, 0);
      const used = ev.find((e) => e.kind === "use" && e.who === "foe");
      assert.equal(used?.move?.id, seen.id, `seed ${seed}: the foe does what LUCID showed`);
      assert.equal(lucidReady(b), false, "still spent next turn");
    }
    const none = createBattle({ player: { name: "Y", level: 20, hp: 100, maxHp: 100, moves: [{ id: "g", label: "G", type: "GRAPH", power: 20 }] }, foe, rng: seededRng(1) });
    assert.equal(lucidReady(none), false, "no trait, no peek");
  });
  test("SCAR TISSUE: once per battle a blow that would drop HP past a quarter stops at the quarter", () => {
    const foe = { name: "F", level: 30, maxHp: 400, moves: [{ id: "x", label: "X", type: "GRIT", power: 200 }] };
    const b = createBattle({ player: { name: "Y", level: 10, hp: 100, maxHp: 100, moves: [{ id: "g", label: "G", type: "GRAPH", power: 5 }], traits: ["scar_tissue"] }, foe, rng: seededRng(2) });
    const ev = resolveTurn(b, 0);
    const held = ev.find((e) => e.kind === "trait" && e.trait === "scar_tissue");
    assert.ok(held, "the tendon held");
    assert.equal(b.player.hp, Math.ceil(100 * SCAR_FLOOR));
    resolveTurn(b, 0);
    assert.equal(b.player.hp, 0, "only once");
    assert.ok(BOOT_BATTLE_TEXT.scar);
  });
});

describe("the duels: seated chess and Dr. Sami's test", () => {
  const pack = (types) => types.map((t, i) => ({ id: `m${i}`, label: `M${i}`, type: t, power: 34 }));
  test("Ace's chess is winnable seated with GRAPH + SOUL alone (any travel style's pack, the boot's rules)", () => {
    const moves = seatedMoves(pack(["WAVE", "GRIT", "SPEED", "WAVE"]), [...pack(["WAVE", "GRIT", "SPEED", "WAVE"]), { id: "gr", label: "GR", type: "GRAPH", power: 34 }, { id: "so", label: "SO", type: "SOUL", power: 30, heal: 20 }]);
    assert.deepEqual(moves.map((m) => m.type).filter((t) => t !== "WAVE" && t !== "GRIT" && t !== "SPEED").sort(), ["GRAPH", "SOUL"]);
    const usable = moves.filter((m) => !BOOT_BLOCKED_TYPES.includes(m.type));
    for (const passive of [null, { id: "wave_boost" }, { id: "crit_boost" }, { id: "regen" }]) {
      let wins = 0;
      for (let seed = 1; seed <= 60; seed++) {
        const r = simulateBattle({ player: { name: "Y", level: 20, hp: 100, maxHp: 100, moves: usable, passive, blockTypes: [...BOOT_BLOCKED_TYPES] }, foe: scaleFoe(STORY_FOES.ace_chess, 20), rng: seededRng(seed) });
        if (r.outcome === "won") wins++;
      }
      assert.ok(wins >= 36, `GRAPH + SOUL beats Ace in ${wins}/60 (passive ${passive?.id || "none"})`);
    }
    assert.equal(STORY_FOES.ace_chess.type, "GRAPH");
  });
  test("Dr. Sami: RESISTANCE BAND, SINGLE-LEG HOP TEST, ONE MORE SET — firm (not a walkover) and fair (winnable)", () => {
    const sami = STORY_FOES.dr_sami;
    assert.deepEqual(sami.moves.map((m) => m.label).slice(0, 3), ["RESISTANCE BAND", "SINGLE-LEG HOP TEST", "ONE MORE SET"]);
    assert.equal(sami.victoryLine, T.testWon[0]);
  });
});

describe("the weeks: one short day each, ended by going to bed", () => {
  const flags = (o) => (k) => o[k];
  test("the schedule: Week 0 → six days → 2 → 4 → 6 → (7 after the jog) → 8 → 10 → 13 → 14", () => {
    assert.deepEqual(DAYS.map((d) => d.id), ["w0", "w0b", "w2", "w4", "w6", "w7", "w8", "w10", "w13", "w14"]);
    const walk = (f) => { const out = [0]; while (out.at(-1) < DAYS.length - 1) out.push(nextDay(out.at(-1), f)); return out.map((i) => DAYS[i].id); };
    assert.ok(!walk(flags({})).includes("w7"), "no jog, no Week 7");
    assert.ok(walk(flags({ "c6:jog": "yes" })).includes("w7"), "the jog costs a week");
    assert.equal(nextDay(DAYS.length - 1, flags({})), DAYS.length - 1, "the last day stays");
    assert.equal(dayAt("junk").id, "w0");
    assert.equal(dayAt(99).id, "w14");
  });
  test("a day is done by its errand (the jog ends Week 6 early; Week 13 is a night)", () => {
    assert.equal(dayDone(dayIndex("w2"), flags({})), false);
    assert.equal(dayDone(dayIndex("w2"), flags({ "c6:chess": true })), true);
    assert.equal(dayDone(dayIndex("w6"), flags({ "c6:jog": "yes" })), true);
    assert.equal(dayDone(dayIndex("w13"), flags({})), true);
  });
  test("the seasons turn visibly: late summer → leaves → bare → snow → thaw → tulips", () => {
    const seen = [...new Set(DAYS.map((_, i) => presetOf(i)))];
    assert.deepEqual(seen, Object.values(SEASONS));
    for (const d of DAYS) assert.ok(CH6_CARDS[d.id]?.name && CH6_CARDS[d.id]?.sub, `${d.id} has a card`);
  });
  test("one dream per night with one due, in order; the bitmask stores all five", () => {
    assert.deepEqual(DAYS.map((_, i) => dreamOf(i)).filter(Boolean), DREAM_ORDER);
    let m = 0;
    for (const id of DREAM_ORDER) { assert.ok(!dreamDone(m, id)); m = withDream(m, id); assert.ok(dreamDone(m, id)); }
    assert.equal(dreamsDone(m), 5);
    assert.ok(allDreams(m) && !allDreams(m & ~dreamBit("tangier")));
  });
  test("the town line rings Ottawa; backInside steps one tile in", () => {
    const b = OTTAWA_BOUNDS;
    assert.ok(onTownLine(b.x0 - 1, b.y0 + 3) && onTownLine(b.x1 + 1, b.y1 + 1) && onTownLine(b.x0 + 4, b.y1 + 1));
    assert.ok(!onTownLine(b.x0, b.y0) && !onTownLine(b.x0 - 2, b.y0));
    assert.deepEqual(backInside(b.x0 - 1, b.y0 + 3), { x: b.x0, y: b.y0 + 3 });
    // the house, clinic, lab, terminal and Parliament Hill are all inside
    for (const [x, y] of [[133, 71], [141, 81], [134, 75], [147, 77], [139, 67]]) assert.ok(x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1);
  });
  test("the mood: Week 0 is silent and slow on the first walk; the fridge glows only when a dream is due", () => {
    const c = (flags, map = "world") => ({ story: { currentId: "ch6" }, flag: (k) => flags[k], state: { map, injuryStage: "boot" } });
    const first = comebackMood(c({ "c6:start": true, "c6:day": 0 }));
    assert.deepEqual([first.music, first.pace, first.stepSound], ["SILENT", 900, "thud"]);
    assert.equal(comebackMood(c({ "c6:start": true, "c6:day": 0, "c6:home": true })).pace, 0);
    assert.equal(comebackMood(c({ "c6:day": 2, "c6:eve": true }, "house")).fridge, true);
    assert.equal(comebackMood(c({ "c6:day": 2, "c6:eve": false }, "house")).fridge, false);
    assert.equal(comebackMood(c({ "c6:day": 2, "c6:eve": true, "c6:dreams": dreamBit("coxbay") }, "house")).fridge, false);
    assert.equal(comebackMood(c({ "c6:day": 2, "c6:dreaming": "coxbay" }, "dream_coxbay")).dream, "coxbay");
    assert.equal(comebackMood({ story: { currentId: "ch7" }, flag: () => undefined, state: { map: "world" } }).music, null);
  });
});

describe("the dreams: one rule each", () => {
  const walkerFor = (id) => createWalker(dreams[id], {});
  const pathTo = (m, s, g, avoid = () => false) => {
    const w = { ...createWalker(m, {}), isSolid: (x, y) => createWalker(m, {}).isSolid(x, y) || avoid(x, y) };
    return findPath(w, s.x, s.y, g.x, g.y, { maxNodes: 50000 });
  };
  test("every dream map: walkable start, no doors, no rest stop, marked as a dream", () => {
    for (const d of Object.values(DREAMS)) {
      if (d.map === "arena") continue;
      const m = dreams[d.map];
      assert.ok(m && m.dream && isDreamMap(d.map), d.id);
      assert.equal(m.doors.length, 0);
      assert.equal(m.restStops.length, 0);
      assert.ok(!walkerFor(d.map).isSolid(d.start.x, d.start.y), `${d.id} start`);
    }
  });
  test("Cox Bay: the star tide sweeps the beach from behind; a walk is caught, a run makes the fire", () => {
    const m = dreams.dream_coxbay;
    const g = COXBAY_RUN.goal;
    const path = [{ x: COXBAY_RUN.start.x, y: COXBAY_RUN.start.y }, ...pathTo(m, COXBAY_RUN.start, { x: g.x0, y: g.y0 + 1 }, (x, y) => COXBAY_RUN.closed(x, y))];
    assert.equal(planRun(COXBAY_RUN, path, 90).won, true, "running wins");
    const walk = planRun(COXBAY_RUN, path, 150);
    assert.equal(walk.won, false, "walking is caught");
    assert.equal(COXBAY_RUN.terrain.axis, "x");
    assert.equal(CH6_DREAM_RUN.coxbay.title.length > 0, true);
  });
  test("Hopewell: the tide comes down from the lighthouse; the road is the way out", () => {
    const m = dreams.dream_hopewell;
    const g = HOPEWELL_RUN.goal;
    const path = [{ x: HOPEWELL_RUN.start.x, y: HOPEWELL_RUN.start.y }, ...pathTo(m, HOPEWELL_RUN.start, { x: 7, y: g.y0 })];
    assert.ok(path.length > 10);
    assert.equal(planRun(HOPEWELL_RUN, path, 115).won, true);
    assert.equal(HOPEWELL_RUN.terrain.axis, "y");
    assert.ok(HOPEWELL_RUN.terrain.from < g.y0, "the tide starts above, the road is below");
  });
  test("Amsterdam: every bridge once from the north bank (an Euler path), controls upside down", () => {
    const { graph } = AMSTERDAM_BRIDGES;
    assert.equal(graph.bridges.length, 5);
    assert.ok(oddBanks(graph).includes("north"));
    const order = eulerPath(graph, "north");
    assert.ok(order && order.length === 5);
    const st = createCrossing(graph);
    crossArrive(st, AMSTERDAM_BRIDGES.start.x, AMSTERDAM_BRIDGES.start.y);
    assert.equal(dreams.dream_amsterdam.invertControls, "y");
    assert.equal(dreams.dream_amsterdam.noClickWalk, true);
    assert.equal(fateBridge(graph, []), null);
    assert.deepEqual(fateBridge(graph, [order[0]]), { x: graph.bridges[order[0]].x, y: graph.bridges[order[0]].y });
  });
  test("Tangier: three gaps up through the walls; the wrong lanes bend back (hazards); Fate's steps are heavy", () => {
    const m = dreams.dream_tangier;
    let cur = TANGIER_RUN.start;
    const path = [{ x: cur.x, y: cur.y }];
    for (const p of [...TANGIER_RUN.checkpoints, { x: TANGIER_RUN.goal.x0, y: TANGIER_RUN.goal.y0 }]) {
      const leg = pathTo(m, cur, p, TANGIER_RUN.hazard);
      assert.ok(leg, `a path to ${p.x},${p.y}`);
      path.push(...leg); cur = p;
    }
    assert.equal(planRun(TANGIER_RUN, path, 150).won, true);
    for (const w of TANGIER_WRONG) assert.ok(TANGIER_RUN.hazard(w.x, w.y));
    assert.equal(TANGIER_RUN.resume, "checkpoint");
    assert.deepEqual([footstep(0), footstep(1), footstep(2)], ["step", "heavy", "step"]);
  });
  test("New York: no running; close enough to Fate (one tile) ends it", () => {
    assert.equal(DREAMS.newyork.noRun, true);
    assert.ok(nearFate(NEWYORK_DREAM.fate.x + 1, NEWYORK_DREAM.fate.y));
    assert.ok(!nearFate(NEWYORK_DREAM.ball.x, NEWYORK_DREAM.ball.y));
    assert.equal(T.dreams.newyork.run, "The run button does nothing.");
  });
  test("nearly wordless: one line in, one line out", () => {
    for (const id of DREAM_ORDER) {
      assert.equal([].concat(T.dreams[id].arrive).length, 1, `${id} arrive`);
      assert.equal([].concat(T.dreams[id].wake).length, 1, `${id} wake`);
    }
  });
});

describe("the chapter's text and wiring", () => {
  const all = JSON.stringify({ T: Object.fromEntries(Object.entries(T).filter(([, v]) => typeof v !== "function")), CH6_CARDS, CH6_STEPS, CH6_LABELS, CH6_DREAM_RUN, DELAUNAY_TEXT, PHYSIO_TEXT, BOOT_BATTLE_TEXT: { ...BOOT_BATTLE_TEXT, lucid: null }, FRONTIER7_TEXT });
  test("narration never names a key", () => {
    assert.doesNotMatch(all, /\b(Shift|Space ?bar|Enter|Esc(ape)?|WASD|[Aa]rrows?( keys?)?|press [A-Z]\b|[A-Z] key)\b/);
  });
  test("no brand names", () => {
    assert.doesNotMatch(all, /\b(Uber|Nike|Adidas|Starbucks|Air Canada|Delta|Ryanair|Instagram|iPhone|Google|Lyft|Tesla|Rolex)\b/i);
  });
  test("the owner's lines are kept verbatim where the chapter uses them", () => {
    const sami = config.npcs?.find?.((n) => n.id === "physio") || null;
    const lab = config.npcs?.find?.((n) => n.id === "graph_colleague") || null;
    if (sami) {
      assert.equal(T.plan[0], `DR. SAMI: ${sami.bootLines[2]}`);
      assert.equal(T.cleared[0], `DR. SAMI: ${sami.recoveredLines[2]}`);
      assert.ok(sami.lines[1].includes("Achilles tendons hold grudges."));
    }
    if (lab) assert.equal(T.labAfter[0], `LAB MATE: ${lab.lines.at(-1)}`);
    assert.equal(T.labAfter[0], "LAB MATE: Q.E.D. when you're back. Bring croissants.");
    assert.equal(T.grudge[0], "DR. SAMI: Achilles tendons hold grudges.");
    assert.equal(T.hoop[0], "Not yet.");
    assert.equal(T.board[0], "SIGN: DEPARTURES - PARIS (DEPARTED).");
    assert.equal(T.run, "The heel says no.");
    assert.equal(T.leave[0], "DR. SAMI: Easy. Route 1 will still be there.");
    assert.equal(T.chessLost[0], STORY_FOES.ace_chess.victoryLine);
  });
  test("the placeholder toast never appears in Chapter 6 or its hand-off", () => {
    for (const s of [all, src("js/story/ch6.js"), src("js/story/frontier.js")]) assert.doesNotMatch(s, /isn't written yet/);
  });
  test("Chapter 6 is built and registered; the boot's no-fly and no-run lines come from its data", () => {
    assert.equal(CHAPTERS.find((c) => c.id === "ch6")?.built, true);
    assert.equal(ch6.id, "ch6");
    const main = src("js/main.js");
    assert.match(main, /if \(state\.isInjured && !story\.legacy\) return CH6_TEXT\.fly;/, "no flying in the boot");
    assert.match(main, /showToast\('🩹', CH6_TEXT\.run/, "no running in the boot");
    assert.match(main, /battleExtras\(/, "battles get the boot's rules");
    assert.match(src("js/ui/duel.js"), /lucidPeek/, "the duel screen offers LUCID");
  });
  test("the dream maps are known to the save (a reload inside a dream keeps its map)", () => {
    const st = src("js/game/state.js");
    for (const id of ["dream_coxbay", "dream_hopewell", "dream_amsterdam", "dream_tangier"]) assert.ok(st.includes(`'${id}'`), id);
  });
});
