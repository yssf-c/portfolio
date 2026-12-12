// Phase 3b (Chapter 3, the Riviera): unit tests for the new pure systems —
// the Euler canal ring, real chess legality (the café and CONCIERGE-9),
// sight-cone stealth, the foe built from the player's loadout, and photo
// judging — plus the placements the chapter depends on.
import assert from "node:assert/strict";
import { test, describe } from "node:test";

import config from "../public/travels/data/config.js";
import { buildWorld } from "../public/travels/js/game/world.js";
import { buildMaps } from "../public/travels/js/game/maps/index.js";
import { createWalker } from "../public/travels/js/game/abilities.js";
import { findPath } from "../public/travels/js/game/pathfinding.js";
import { degrees, oddBanks, isConnected, hasEulerPath, eulerPath, createCrossing, crossArrive, crossReset, isRaised, bridgeAt } from "../public/travels/js/game/euler.js";
import { START, parse, onBoard, knightTargets, isLegal, whyIllegal, legalMoves, applyMove, inCheck, fromList, moveLabel } from "../public/travels/js/game/chess.js";
import { guardAt, sees, spotter, coneTiles, lineClear, beatOf, period, planStealth, sightSolidOf } from "../public/travels/js/game/stealth.js";
import { viewfinder, aimFrame, inFrame, judgeShot, judgeAny, subjectsAt, GOLDEN } from "../public/travels/js/game/photo.js";
import { copyLoadout, simulateBattle, seededRng } from "../public/travels/js/game/battle.js";
import { planRun } from "../public/travels/js/game/setpiece.js";
import * as cafe from "../public/travels/js/minigames/cafe.js";
import * as concierge from "../public/travels/js/minigames/concierge.js";
import { CANAL_RING, RED_CARPET, STAKEOUT, PIER_GUARDS, CORRIDOR_RUN, DECK_RUN, SWIM_RUN } from "../public/travels/js/story/ch3.js";
import { CORRIDOR_GUARDS, CORRIDOR_START, CORRIDOR_GOAL, YACHT_GUARDS, YACHT_ENTRY, YACHT_GOAL, CASINO_ENTRY, CASINO_STAFF, CONCIERGE_AT, COLLECTOR_AT } from "../public/travels/js/game/maps/monaco.js";
import { STORY_FOES } from "../public/travels/data/story/foes.js";
import { CH3_TEXT } from "../public/travels/data/story/ch3.js";

const world = buildWorld();
const maps = buildMaps(world);

// ─────────────────────────────────────────────────────────────
describe("euler: the canal ring", () => {
  const konigsberg = { banks: ["n", "s", "i", "e"], bridges: [
    { a: "n", b: "i" }, { a: "n", b: "i" }, { a: "s", b: "i" }, { a: "s", b: "i" }, { a: "n", b: "e" }, { a: "s", b: "e" }, { a: "i", b: "e" },
  ] };

  test("Königsberg has four odd banks and no walk; Amsterdam has two", () => {
    assert.equal(oddBanks(konigsberg).length, 4);
    assert.equal(hasEulerPath(konigsberg), false);
    assert.equal(eulerPath(konigsberg, "n"), null);
    const g = CANAL_RING.graph;
    assert.equal(g.bridges.length, 7, "seven bridges");
    assert.deepEqual(degrees(g), { outer: 5, heren: 5, keizer: 4 });
    assert.deepEqual(oddBanks(g).sort(), ["heren", "outer"]);
    assert.ok(isConnected(g) && hasEulerPath(g));
  });

  test("an Euler path starts on an odd bank and uses every bridge once", () => {
    const g = CANAL_RING.graph;
    assert.equal(eulerPath(g, "keizer"), null, "not from an even bank");
    const p = eulerPath(g, "outer");
    assert.equal(new Set(p).size, 7);
    let bank = "outer";
    for (const i of p) { const b = g.bridges[i]; assert.ok(b.a === bank || b.b === bank, "each bridge leaves the bank you're on"); bank = b.a === bank ? b.b : b.a; }
    assert.equal(bank, "heren", "ends on the other odd bank");
  });

  test("the crossing tracker: a step back is no crossing, crossed bridges rise, stranded is a fail", () => {
    const g = CANAL_RING.graph;
    const st = createCrossing(g);
    const b1 = g.bridges[0];
    crossArrive(st, b1.x, b1.y - 1);
    assert.equal(crossArrive(st, b1.x, b1.y), null);
    assert.equal(crossArrive(st, b1.x, b1.y - 1), null, "turned back: not a crossing");
    assert.equal(isRaised(st, b1.x, b1.y), false);
    crossArrive(st, b1.x, b1.y);
    const ev = crossArrive(st, b1.x, b1.y + 1);
    assert.equal(ev.type, "cross");
    assert.equal(ev.bank, "heren");
    assert.ok(isRaised(st, b1.x, b1.y));
    assert.equal(bridgeAt(g, b1.x, b1.y), 0);
    // play outer→heren→outer→heren: heren keeps two bridges to keizer — then strand on keizer? (5,4 → b4 b6 b7...)
    crossReset(st);
    assert.equal(st.used.size, 0);
    // starting on keizer (even): b4 to heren, b1 outer, b2 heren, b5 keizer, b6 outer, b3 heren → heren has nothing left
    const walk = [[3, "keizer"], [0, "heren"], [1, "outer"], [4, "heren"], [5, "keizer"], [2, "outer"]];
    let last = null;
    for (const [i, from] of walk) {
      const b = g.bridges[i];
      const near = from === b.a ? b.y - 1 : b.y + 1, far = from === b.a ? b.y + 1 : b.y - 1;
      crossArrive(st, b.x, near); crossArrive(st, b.x, b.y); last = crossArrive(st, b.x, far);
    }
    assert.equal(last.type, "fail");
    assert.equal(last.reason, "stuck");
  });

  test("an Euler order wins with a 'win' event (not a 'cross')", () => {
    const g = CANAL_RING.graph;
    const st = createCrossing(g);
    let bank = "outer", last = null;
    for (const i of eulerPath(g, "outer")) {
      const b = g.bridges[i];
      const near = bank === b.a ? b.y - 1 : b.y + 1, far = bank === b.a ? b.y + 1 : b.y - 1;
      crossArrive(st, b.x, near); crossArrive(st, b.x, b.y); last = crossArrive(st, b.x, far);
      bank = bank === b.a ? b.b : b.a;
    }
    assert.equal(last.type, "win");
    assert.equal(last.n, 7);
  });

  test("the bridges sit on real canal crossings in Amsterdam, and the start is on the outer bank", () => {
    // the legacy Canal Racer duelist (317,13) is hidden by the chapter until the ring is done
    const racer = world.duelists.find((x) => x.id === "canal_racer");
    const w = createWalker(world, { has: () => true, ignore: (x, y) => x === racer.x && y === racer.y });
    for (const b of CANAL_RING.graph.bridges) {
      assert.ok(!w.isSolid(b.x, b.y), `${b.id} is walkable`);
      assert.ok(!w.isSolid(b.x, b.y - 1) && !w.isSolid(b.x, b.y + 1), `${b.id}: both banks walkable`);
      assert.equal(CANAL_RING.closed(b.x, b.y), false, `${b.id} is open during the puzzle`);
    }
    const s = CANAL_RING.start;
    assert.ok(s.y < 9, "the sign stands north of the first canal: the outer bank");
    assert.equal(CANAL_RING.closed(s.x, s.y), false);
  });
});

// ─────────────────────────────────────────────────────────────
describe("chess: legality for the café and CONCIERGE-9", () => {
  test("squares and the start position", () => {
    assert.deepEqual(parse("a1"), { f: 0, r: 0 });
    assert.equal(onBoard("h8"), true);
    assert.equal(onBoard("h9"), false);
    assert.equal(legalMoves(START, "w").length, 20, "twenty legal first moves");
    assert.deepEqual(knightTargets("a1").sort(), ["b3", "c2"]);
  });

  test("illegal moves say why", () => {
    assert.equal(whyIllegal(START, { from: "e2", to: "e5" }, "w"), "shape");
    assert.equal(whyIllegal(START, { from: "e7", to: "e5" }, "w"), "not_yours");
    assert.equal(whyIllegal(START, { from: "e4", to: "e5" }, "w"), "no_piece");
    assert.equal(whyIllegal(START, { from: "g1", to: "h9" }, "w"), "off_board");
    const pinned = fromList({ e1: "K", e2: "N", e8: "r", a8: "k" });
    assert.equal(whyIllegal(pinned, { from: "e2", to: "c3" }, "w"), "check", "a pinned knight stays put");
    assert.ok(inCheck(fromList({ e1: "K", e8: "r", a8: "k" }), "w"));
    assert.ok(isLegal(START, { from: "g1", to: "f3" }, "w"));
    assert.equal(moveLabel(START, { from: "g1", to: "f3" }), "KNIGHT TO F3");
  });

  test("the café: 1. e4 c5 is the Sicilian; the drill knight has five legal squares", () => {
    const b = cafe.afterE4();
    assert.equal(cafe.answerOpening(b, { from: "c7", to: "c5" }), "right");
    assert.equal(cafe.answerOpening(b, { from: "e7", to: "e5" }), "wrong");
    assert.equal(cafe.answerOpening(b, { from: "c7", to: "c4" }), "illegal");
    assert.deepEqual(cafe.knightSquares(), ["d4", "e5", "g1", "g5", "h4"]);
    const d = cafe.createDrill();
    assert.equal(cafe.tapDrill(d, "d4").ok, true);
    const miss = cafe.tapDrill(d, "e2");
    assert.equal(miss.reset, true, "a wrong tap clears the found squares");
    assert.equal(d.found.size, 0);
    assert.equal(cafe.solve().won, true);
  });

  test("CONCIERGE-9: two legal moves, then the knight lands on h9", () => {
    let b = { ...concierge.POSITION };
    assert.ok(concierge.botLegal(b, 0));
    b = concierge.botMove(b, 0).board;
    b = applyMove(b, legalMoves(b, "w")[0]);
    assert.ok(concierge.botLegal(b, 1), "Nh5-g7 is a real knight move");
    b = concierge.botMove(b, 1).board;
    b = applyMove(b, legalMoves(b, "w")[0]);
    assert.equal(concierge.botLegal(b, 2), false);
    assert.equal(whyIllegal(b, concierge.BOT_MOVES[2], "b"), "off_board");
    const r = concierge.botMove(b, 2);
    assert.equal(r.legal, false);
    assert.deepEqual(r.ghost, { piece: "n", sq: "h9" });
    assert.equal(concierge.judgeCall(false, true), "won");
    assert.equal(concierge.judgeCall(true, true), "objection");
    assert.equal(concierge.judgeCall(false, false), "fooled");
    assert.equal(concierge.judgeCall(true, false), "continue");
    assert.deepEqual(concierge.solve().calls, ["play", "play", "call"]);
  });
});

// ─────────────────────────────────────────────────────────────
describe("stealth: sight cones", () => {
  const open = () => false;
  const post = (dirs, extra = {}) => ({ id: "g", kind: "post", x: 5, y: 5, dirs, beatMs: 1000, cone: { length: 4, spread: 1.1 }, ...extra });

  test("a post guard turns on the beat and sees inside its cone only", () => {
    const g = post(["right", "left"]);
    assert.equal(guardAt(g, 0).dir, "right");
    assert.equal(guardAt(g, 1500).dir, "left");
    assert.ok(sees(g, 0, 8, 5, open), "straight ahead");
    assert.ok(!sees(g, 0, 10, 5, open), "beyond the cone's length");
    assert.ok(!sees(g, 0, 3, 5, open), "behind");
    assert.ok(sees(g, 1500, 3, 5, open), "after the turn");
    assert.ok(sees(g, 0, 6, 4, open) && sees(g, 0, 6, 6, open), "the two diagonals ahead");
    assert.ok(!sees(g, 0, 5, 3, open), "not to the side");
    assert.ok(coneTiles(g, 0, open).some((t) => t.x === 8 && t.y === 5));
  });

  test("walls block sight, and a wall corner hides a diagonal", () => {
    const g = post(["right"]);
    const wall = (x, y) => x === 7 && y === 5;
    assert.ok(!sees(g, 0, 8, 5, wall), "behind a wall");
    assert.equal(lineClear(5, 5, 8, 5, wall), false);
    const corner = (x, y) => (x === 6 && y === 5) || (x === 5 && y === 4);
    assert.ok(!sees(g, 0, 6, 4, corner), "a diagonal tucked behind two corners");
  });

  test("patrols ping-pong at their step pace; beats and periods", () => {
    const g = { id: "p", kind: "patrol", path: [[0, 0], [2, 0]], stepMs: 100, wait: 0 };
    assert.deepEqual([guardAt(g, 0).x, guardAt(g, 100).x, guardAt(g, 200).x, guardAt(g, 300).x], [0, 1, 2, 1]);
    assert.equal(guardAt(g, 50).dir, "right");
    assert.equal(guardAt(g, 250).dir, "left");
    assert.equal(beatOf(0, 900), 1);
    assert.equal(beatOf(1000, 900), 2);
    assert.equal(beatOf(3700, 900), 1);
    assert.ok(period([g]) > 0);
    assert.equal(spotter([g], 0, 1, 0, open)?.id, "p");
  });

  test("the staff corridor and the yacht deck each have a route that waits for the gap", () => {
    for (const [name, spec, start, goal] of [["corridor", CORRIDOR_RUN, CORRIDOR_START, CORRIDOR_GOAL], ["deck", DECK_RUN, YACHT_ENTRY, null]]) {
      const m = maps[spec.map];
      const w = createWalker(m, { has: () => true });
      const isSolid = (x, y) => w.isSolid(x, y) || !!spec.closed?.(x, y);
      for (const pace of [150, 120, 90]) {
        const route = planStealth({ start: spec.start, goal: spec.goal, guards: spec.guards, isSolid, stepMs: pace, maxSteps: 600 });
        assert.ok(route, `${name}: a route at ${pace}ms a step`);
        const r = planRun(spec, route, pace, { isSolid: sightSolidOf(m) });
        assert.ok(r.won, `${name}: the route is never seen at ${pace}ms (${r.reason})`);
      }
      assert.ok(start && (goal || spec.goal));
    }
    assert.equal(CORRIDOR_RUN.guards, CORRIDOR_GUARDS);
    assert.equal(DECK_RUN.guards, YACHT_GUARDS);
  });

  test("being seen is 'caught' (back to the door), and walls stop sight but water doesn't", () => {
    const route = [];
    for (let x = CORRIDOR_START.x; x <= 20; x++) route.push({ x, y: 2 });
    const r = planRun(CORRIDOR_RUN, route, 150, { isSolid: sightSolidOf(maps.staff_corridor) });
    assert.equal(r.won, false);
    assert.equal(r.reason, "caught");
    const y = maps.yacht;
    const s = sightSolidOf(y);
    assert.equal(s(4, 6), false, "the harbour water");
    assert.equal(s(0, 0) || s(9, 2) || s(17, 0), true, "some wall on the yacht");
  });
});

// ─────────────────────────────────────────────────────────────
describe("battle: a foe built from the player's loadout", () => {
  const mine = [
    { id: "stride", label: "QUICK STRIDE", type: "SPEED", power: 24 },
    { id: "flash", label: "A7III FLASH", type: "GEAR", power: 14, effect: "dazzle" },
    { id: "feast", label: "FEAST", type: "TABLE", heal: 40 },
    { id: "swell", label: "SWELL", type: "WATER", power: 30 },
  ];

  test("copyLoadout: the same four moves at half power, flagged as copies", () => {
    const c = copyLoadout(mine, 0.5);
    assert.equal(c.length, 4);
    assert.deepEqual(c.map((m) => m.id), ["copy_stride", "copy_flash", "copy_feast", "copy_swell"]);
    assert.deepEqual(c.map((m) => m.type), mine.map((m) => m.type));
    assert.equal(c[0].power, 12);
    assert.equal(c[3].power, 15);
    assert.equal(c[2].heal, 20);
    assert.ok(c.every((m) => m.copied));
    assert.equal(copyLoadout([], 0.5).length, 0);
  });

  test("the Collector fights with your moves and the narrator calls them hollow, at most twice", () => {
    const col = STORY_FOES.collector;
    assert.equal(col.copyLoadout.factor, 0.5);
    assert.equal(col.copyLine, "No weight behind it. He has never been there.", "protected line");
    assert.match(col.afterDefeat, /routing ledger/, "he sold Director Standby the routing ledger");
    for (let seed = 1; seed <= 10; seed++) {
      const r = simulateBattle({ player: { name: "Y", level: 15, hp: 100, maxHp: 100, moves: mine }, foe: col, rng: seededRng(seed) });
      const uses = r.events.filter((e) => e.kind === "use" && e.who === "foe");
      assert.ok(uses.length > 0);
      assert.ok(uses.every((e) => e.move.copied && mine.some((m) => `copy_${m.id}` === e.move.id)), "only copies of Youssef's moves");
      const lines = r.events.filter((e) => e.kind === "line" && e.text === col.copyLine).length;
      assert.ok(lines >= 1 && lines <= 2, `the copy line, ${lines} times`);
    }
  });

  test("the Chapter 3 foes keep their protected lines", () => {
    assert.ok(config.duelists.canal_racer.intro.includes("Red lane is MY lane. Three bridges, two canals, one winner. Go!"));
    assert.ok(STORY_FOES.canal_racer_ch3.victoryLine.includes("Respect, tourist. Real respect."));
    assert.equal(STORY_FOES.ace_paris.victoryLine, "TOWER ACE: Okay, okay — you've got a head for heights. See you at the top of the next skyline.");
  });
});

// ─────────────────────────────────────────────────────────────
describe("photo: judging the frame", () => {
  const yacht = { id: "y", kind: "yacht", x: 10, y: 10, w: 3, h: 1 };
  const palm = { id: "p", kind: "palm", x: 4, y: 4, h: 2 };
  const star = { id: "s", kind: "person", x: 20, y: 20, posing: true };
  const worker = { id: "w", kind: "person", x: 22, y: 20, posing: false };
  const subs = [yacht, palm, star, worker];

  test("frames: the viewfinder sits in front of you; full, part or out", () => {
    const fr = viewfinder(5, 5, "right", { w: 5, h: 4, gap: 1 });
    assert.ok(fr.x0 > 5, "in front, not on top of you");
    assert.equal(inFrame({ x0: 10, y0: 10, x1: 12, y1: 10 }, yacht), "full");
    assert.equal(inFrame({ x0: 10, y0: 10, x1: 11, y1: 10 }, yacht), "part");
    assert.equal(inFrame({ x0: 0, y0: 0, x1: 1, y1: 1 }, yacht), null);
    assert.deepEqual(aimFrame(5, 5, { w: 3, h: 3 }), { x0: 4, y0: 4, x1: 6, y1: 6 });
  });

  test("the reasons: cut, light, posing, empty, apart", () => {
    assert.equal(judgeShot({ x0: 10, y0: 10, x1: 11, y1: 10 }, subs, { need: "yacht" }).reason, "cut");
    assert.ok(judgeShot({ x0: 9, y0: 9, x1: 13, y1: 11 }, subs, { need: "yacht" }).ok);
    const pf = { x0: 3, y0: 3, x1: 5, y1: 6 };
    assert.equal(judgeShot(pf, subs, { need: "palm", golden: true }, { light: 0.2 }).reason, "light");
    assert.ok(judgeShot(pf, subs, { need: "palm", golden: true }, { light: GOLDEN }).ok);
    assert.equal(judgeShot({ x0: 19, y0: 19, x1: 23, y1: 21 }, subs, { need: "person", candid: true }).reason, "posing", "a starlet photobombs");
    assert.ok(judgeShot({ x0: 21, y0: 19, x1: 23, y1: 21 }, subs, { need: "person", candid: true }).ok);
    assert.equal(judgeShot({ x0: 0, y0: 0, x1: 1, y1: 1 }, subs, { need: "yacht" }).reason, "empty");
    const guards = [{ kind: "guard", x: 1, y: 1 }, { kind: "guard", x: 4, y: 1 }];
    assert.equal(judgeShot({ x0: 0, y0: 0, x1: 5, y1: 2 }, guards, { need: "guard", together: 2 }).reason, "apart");
    assert.equal(judgeAny({ x0: 3, y0: 3, x1: 5, y1: 6 }, subs, [{ id: "a", need: "yacht" }, { id: "b", need: "palm", golden: true }]).reason, "light", "the nearly-right failure is reported");
  });

  test("the stakeout: the pier guards meet twice a period, and only then is the shot good", () => {
    let good = 0, bad = 0;
    for (let t = 0; t < 12000; t += 500) {
      const s = subjectsAt(STAKEOUT, t).filter((x) => x.kind === "guard");
      assert.equal(s.length, PIER_GUARDS.length);
      const ok = judgeShot(aimFrame(346, 112, STAKEOUT.frame), s, STAKEOUT.briefs[0]).ok;
      if (ok) good++; else bad++;
    }
    assert.ok(good > 0 && bad > 0, `the handover is a moment (${good} good, ${bad} bad)`);
  });

  test("the red carpet: every brief has somewhere to be shot from inside Cannes", () => {
    const w = createWalker(world, { has: () => true });
    const subs0 = subjectsAt(RED_CARPET, 0);
    for (const b of RED_CARPET.briefs) {
      let found = false;
      for (let y = 96; y <= 114 && !found; y++) for (let x = 300; x <= 322 && !found; x++) {
        if (w.isSolid(x, y) || RED_CARPET.closed(x, y)) continue;
        for (const dir of ["up", "down", "left", "right"]) if (judgeShot(viewfinder(x, y, dir, RED_CARPET.frame), subs0, b, { light: 1 }).ok) found = true;
      }
      assert.ok(found, `${b.id} can be shot`);
    }
  });
});

// ─────────────────────────────────────────────────────────────
describe("the chapter's places", () => {
  test("Monaco's three rooms: entries, staff door, concierge and the Collector are reachable", () => {
    const c = maps.casino, k = createWalker(c, {});
    assert.ok(findPath(k, CASINO_ENTRY.x, CASINO_ENTRY.y, CONCIERGE_AT.x, CONCIERGE_AT.y, { adjacent: true }));
    assert.ok(findPath(k, CASINO_ENTRY.x, CASINO_ENTRY.y, CASINO_STAFF.x, CASINO_STAFF.y));
    const y = maps.yacht, yw = createWalker(y, { has: () => true });
    assert.ok(findPath(yw, YACHT_ENTRY.x, YACHT_ENTRY.y, YACHT_GOAL.x0, YACHT_GOAL.y0), "quay to vault door");
    assert.ok(findPath(yw, YACHT_GOAL.x0, YACHT_GOAL.y0, COLLECTOR_AT.x, COLLECTOR_AT.y, { adjacent: true }));
    assert.ok(c.doors.length >= 2 && maps.staff_corridor.doors.length >= 2 && y.doors.length >= 2);
  });

  test("the swim: three buoys in the sea off Paloma Beach", () => {
    assert.equal(SWIM_RUN.checkpoints.length, 3);
    assert.equal(SWIM_RUN.marker, "buoy");
  });

  test("the chapter's player-facing text lives in data and never names a keyboard key", () => {
    const all = JSON.stringify(CH3_TEXT);
    assert.doesNotMatch(all, /\b(arrow keys?|space ?bar|enter key|WASD|press [A-Z] key|the [ZX] key|escape key)\b/i);
  });
});
