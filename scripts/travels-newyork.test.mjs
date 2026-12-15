// Phase 4a — Chapter 5 (New York): unit tests for the new pure modules
// (subway, shot clock, follower, the game to eleven, the battle clock and
// CANCELLATION), the Arena maps, extra magnets / tripYear in state, the
// Chapter 5 foes' balance, and the chapter's text rules.
import assert from "node:assert/strict";
import { test, describe } from "node:test";
import { readFileSync, statSync } from "node:fs";
import { join } from "node:path";

import config from "../public/travels/data/config.js";
import { buildWorld } from "../public/travels/js/game/world.js";
import { buildMaps } from "../public/travels/js/game/maps/index.js";
import { createWalker } from "../public/travels/js/game/abilities.js";
import { findPath } from "../public/travels/js/game/pathfinding.js";
import { hops, neighbours, shortest, rideTime, judgeTrip, solveTrip } from "../public/travels/js/game/subway.js";
import { SHOT_CLOCK_MS, createShotClock, scTick, scArrive, scRestart, scClosed, scSeconds, scLeft, scRoom } from "../public/travels/js/game/shotclock.js";
import { createFollower, behindTile, placeFollower, followStep, followTick } from "../public/travels/js/game/follower.js";
import { createRun, runTick, runArrive, resumePoint, planRun } from "../public/travels/js/game/setpiece.js";
import * as shoot from "../public/travels/js/minigames/shootaround.js";
import * as subwayGame from "../public/travels/js/minigames/subway.js";
import {
  createBattle, startEvents, resolveTurn, countdownLeft, simulateBattle, seededRng, defaultPolicy, availableMoves, normalizeMove, scaleFoe,
} from "../public/travels/js/game/battle.js";
import { STORY_FOES } from "../public/travels/data/story/foes.js";
import { SUBWAY_NET, CH5_TEXT, SUBWAY_TEXT, SHOOT_TEXT, FRONTIER6_TEXT, CH5_WORLD_TEXT, CH5_MAP_TEXT } from "../public/travels/data/story/ch5.js";
import {
  TUNNEL_ROOMS, TUNNEL_ENTRY, TUNNEL_TOP, SECTION_112, SEAT_AISLE, CENTRE, COURT_IN, ARENA_ENTRY, CONCOURSE_ENTRY, CONCOURSE_STAFF,
  USHERS_AT, CATWALK_ENTRY, FINAL_CALL_AT, MASTER_SWITCH, OWNERS_BOX, LIGHT_BANKS,
} from "../public/travels/js/game/maps/arena.js";
import { createGameState, STORAGE_KEY } from "../public/travels/js/game/state.js";
import { buildStickers } from "../public/travels/js/game/stickers.js";
import { resolveCarryOn } from "../public/travels/js/game/carryon.js";
import { buildWarpSave } from "../public/travels/js/game/warps.js";
import "../public/travels/js/story/index.js";
import "../public/travels/js/story/warps.js";
import { MAGNET_TABLE, magnetTally } from "../public/travels/data/magnets.js";
import { tunnelRun, courtLights, parseScore, DARK_COURT } from "../public/travels/js/story/ch5.js";

const ROOT = join(import.meta.dirname, "..", "public", "travels");
const world = buildWorld();
const maps = buildMaps(world);
const stickers = buildStickers(config.magnets);
const mem = (seed = {}) => { const m = new Map(Object.entries(seed)); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };
const newState = (save = null) => {
  const st = createGameState({ storage: mem(save ? { [STORAGE_KEY]: JSON.stringify(save) } : {}), stickers, spawn: world.spawn, isWalkable: () => true,
    sideQuests: config.sideQuests, inventory: config.inventory, wildlife: config.wildlife, arcs: config.arcs, duelistIds: Object.keys(config.duelists) });
  st.load();
  return st;
};

// ─────────────────────────────────────────────────────────────
describe("the subway (js/game/subway.js): a weighted shortest path under a clock", () => {
  const N = SUBWAY_NET;
  test("hops run both ways with their minutes; neighbours span every line", () => {
    const h = hops(N);
    assert.ok(h.some((x) => x.a === "arena" && x.b === "midtown" && x.line === "red" && x.mins === 7));
    assert.ok(h.some((x) => x.a === "midtown" && x.b === "arena" && x.line === "red" && x.mins === 7));
    assert.deepEqual(neighbours(N, "arena").sort(), ["chelsea", "midtown"]);
  });
  test("Dijkstra takes the express and changes once at Midtown (the hint, verbatim)", () => {
    const s = shortest(N, "arena", "park");
    assert.deepEqual(s.path, ["arena", "midtown", "park"]);
    assert.deepEqual(s.lines, ["red", "blue"]);
    assert.equal(s.mins, 7 + N.transfer + 4);
    assert.equal(SUBWAY_TEXT.hint, "Blue local is 6 stops; red express skips 4. Transfer once at Midtown.");
  });
  test("judging a trip: the right reasons, and only the express both ways fits forty", () => {
    const best = solveTrip(N);
    assert.equal(best.mins, 33);
    assert.ok(best.mins <= N.budget);
    assert.deepEqual(judgeTrip(N, best.path).ok, true);
    const local = ["arena", "chelsea", "flatiron", "gramercy", "murray", "midtown", "park", "midtown", "murray", "gramercy", "flatiron", "chelsea", "arena"];
    const r = judgeTrip(N, local);
    assert.equal(r.ok, false);
    assert.equal(r.reason, "late", `the local both ways is ${r.mins} minutes`);
    assert.equal(judgeTrip(N, ["arena", "park"]).reason, "route", "no such hop");
    assert.equal(judgeTrip(N, ["arena", "midtown", "arena"]).reason, "cart");
    assert.equal(judgeTrip(N, ["arena", "midtown", "park"]).reason, "home");
    // the crosstown is a trap: slower than the express plus the change
    const green = judgeTrip(N, ["arena", "chelsea", "park", "midtown", "arena"]);
    assert.ok(green.mins > best.mins);
  });
  test("rideTime picks the cheapest lines for a station sequence (a change costs minutes)", () => {
    const t = rideTime(N, ["arena", "midtown", "park"]);
    assert.equal(t.mins, 14);
    assert.equal(rideTime(N, ["arena", "park"]), null);
  });
  test("the map is legible: no two station names overlap, all on the 280x166 board, the express is not drawn over the local", () => {
    const box = (st) => {
      const [dx, dy, align] = st.l || [7, 0, "left"];
      const w = st.name.length * 6, x = st.x + dx, y = st.y + dy;
      const x0 = align === "left" ? x : align === "right" ? x - w : x - w / 2;
      return { x0, x1: x0 + w, y0: y - 3, y1: y + 3, id: st.id };
    };
    const boxes = N.stations.map(box);
    for (const b of boxes) assert.ok(b.x0 >= 0 && b.x1 <= 280 && b.y0 >= 10 && b.y1 <= 150, `${b.id} on the board`);
    for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i], b = boxes[j];
      assert.ok(a.x1 <= b.x0 || b.x1 <= a.x0 || a.y1 <= b.y0 || b.y1 <= a.y0, `${a.id} / ${b.id} labels overlap`);
    }
    // the red express Arena → Midtown is not collinear with the blue stations between them
    const st = Object.fromEntries(N.stations.map((x) => [x.id, x]));
    const [A, M] = [st.arena, st.midtown];
    const off = (p) => Math.abs((M.x - A.x) * (p.y - A.y) - (M.y - A.y) * (p.x - A.x)) / Math.hypot(M.x - A.x, M.y - A.y);
    for (const id of ["chelsea", "flatiron", "gramercy", "murray"]) assert.ok(off(st[id]) > 8, `${id} sits off the express`);
  });
  test("the minigame's solve() wins with the optimum", () => {
    const r = subwayGame.solve();
    assert.ok(r.won);
    assert.equal(subwayGame.planMinutes(N, solveTrip(N).path), 33);
    assert.ok(subwayGame.planDone(N, solveTrip(N).path));
    assert.equal(subwayGame.meta.dpad, true);
  });
});

// ─────────────────────────────────────────────────────────────
describe("the shot clock (js/game/shotclock.js) and its rooms on the map", () => {
  const rooms = [
    { id: "a", entry: { x: 0, y: 0, dir: "right" }, exit: { x0: 5, y0: 0, x1: 5, y1: 0 }, door: [{ x: 4, y: 0 }], switches: [{ x: 2, y: 0 }], decoys: [{ x: 2, y: 1 }], ms: SHOT_CLOCK_MS },
    { id: "b", entry: { x: 5, y: 0, dir: "right" }, exit: { x0: 9, y0: 0, x1: 9, y1: 0 }, door: [{ x: 8, y: 0 }], switches: [{ x: 6, y: 0 }, { x: 7, y: 0 }], decoys: [], ms: SHOT_CLOCK_MS },
  ];
  test("24 seconds a room; the buzzer is an event, not a crash", () => {
    const sc = createShotClock(rooms);
    assert.equal(scSeconds(sc), 24);
    assert.equal(scTick(sc, 23999), null);
    assert.equal(scSeconds(sc), 1);
    const ev = scTick(sc, 2);
    assert.equal(ev?.type, "buzzer");
    scRestart(sc);
    assert.equal(scLeft(sc), SHOT_CLOCK_MS);
  });
  test("switches open this room's door; decoys do nothing; later doors stay shut; the last exit wins", () => {
    const sc = createShotClock(rooms);
    assert.ok(scClosed(sc, 4, 0) && scClosed(sc, 8, 0));
    assert.equal(scArrive(sc, 2, 1)?.type, "decoy");
    assert.equal(scArrive(sc, 5, 0), null, "the exit does nothing while the door is shut");
    assert.deepEqual(scArrive(sc, 2, 0), { type: "switch", n: 1, total: 1, index: 0 });
    assert.equal(scArrive(sc, 2, 0), null, "a plate counts once");
    assert.ok(!scClosed(sc, 4, 0) && scClosed(sc, 8, 0));
    scTick(sc, 9000);
    assert.deepEqual(scArrive(sc, 5, 0), { type: "room", index: 1 });
    assert.equal(scRoom(sc).id, "b");
    assert.equal(scSeconds(sc), 24, "a new room, a fresh clock");
    scArrive(sc, 6, 0); scArrive(sc, 7, 0);
    assert.equal(scArrive(sc, 9, 0)?.type, "win");
  });
  test("a buzzer restarts the room the player is in, with its plates off (the rooms before stay cleared)", () => {
    const sc = createShotClock(rooms, { from: 1 });
    assert.equal(scRoom(sc).id, "b");
    scArrive(sc, 6, 0);
    scTick(sc, SHOT_CLOCK_MS + 1);
    scRestart(sc);
    assert.equal(sc.pressed.size, 0);
    assert.equal(scRoom(sc).id, "b");
  });
  test("composed into a set-piece run: spec.rooms, fail 'buzzer', resume at the room's entry", () => {
    const run = createRun({ id: "t", map: "x", start: rooms[0].entry, rooms }, {});
    assert.equal(runArrive(run, 2, 0)?.type, "switch");
    assert.equal(runArrive(run, 5, 0)?.type, "room");
    const f = runTick(run, SHOT_CLOCK_MS + 10, { x: 5, y: 0 });
    assert.equal(f?.reason, "buzzer");
    assert.deepEqual(resumePoint(run), rooms[1].entry);
  });
});

describe("the service tunnels (maps/arena.js TUNNEL_ROOMS)", () => {
  const w = createWalker(maps.tunnels, {});
  const shut = (i, open) => (x, y) => TUNNEL_ROOMS.some((r, k) => k >= i && !(k === i && open) && r.door.some((t) => t.x === x && t.y === y));
  test("three rooms; each one walkable door to switches to door inside its 24 s, with room to spare but not a stroll", () => {
    assert.equal(TUNNEL_ROOMS.length, 3);
    let total = [];
    for (let i = 0; i < TUNNEL_ROOMS.length; i++) {
      const r = TUNNEL_ROOMS[i];
      let cur = r.entry, steps = 0;
      for (const [to, open] of [...r.switches.map((t) => [t, false]), [{ x: r.exit.x0, y: r.exit.y0 }, true]]) {
        const ww = { ...w, isSolid: (x, y) => w.isSolid(x, y) || shut(i, open)(x, y) };
        const p = findPath(ww, cur.x, cur.y, to.x, to.y, { maxNodes: 100000 });
        assert.ok(p, `room ${i + 1}: a path to ${to.x},${to.y}`);
        steps += p.length; cur = to;
      }
      total.push(steps);
      assert.ok(steps * 150 <= r.ms * 0.8, `room ${i + 1}: ${steps} steps walk in ${(steps * 0.15).toFixed(1)} s (24 s clock)`);
      assert.ok(steps * 150 >= r.ms * 0.3, `room ${i + 1}: the clock still matters (${steps} steps)`);
      assert.equal(r.ms, SHOT_CLOCK_MS);
    }
    assert.ok(total[2] >= total[0], "the rooms get longer");
  });
  test("side rooms hold the decoys and are dead ends off the line", () => {
    for (const r of TUNNEL_ROOMS) {
      for (const dcy of r.decoys) {
        assert.ok(!w.isSolid(dcy.x, dcy.y), "a decoy plate sits on the floor");
        assert.ok(!r.switches.some((s) => s.x === dcy.x && s.y === dcy.y));
      }
    }
    assert.ok(TUNNEL_ROOMS.reduce((n, r) => n + r.decoys.length, 0) >= 8);
  });
  test("the whole chain plays at a walk, and dawdling a room out is a buzzer", () => {
    const path = [{ ...TUNNEL_ENTRY }];
    for (let i = 0; i < 3; i++) {
      const r = TUNNEL_ROOMS[i];
      for (const [to, open] of [...r.switches.map((t) => [t, false]), [{ x: r.exit.x0, y: r.exit.y0 }, true]]) {
        const cur = path[path.length - 1];
        path.push(...findPath({ ...w, isSolid: (x, y) => w.isSolid(x, y) || shut(i, open)(x, y) }, cur.x, cur.y, to.x, to.y, { maxNodes: 100000 }));
      }
    }
    assert.ok(planRun(tunnelRun(0), path, 150).won);
    assert.equal(planRun(tunnelRun(0), path, 400).reason, "buzzer", "a stroll runs the clock out");
    assert.ok(findPath(w, TUNNEL_TOP.x, TUNNEL_TOP.y, TUNNEL_ROOMS[2].entry.x, TUNNEL_ROOMS[2].entry.y), "the ladder is past the last room");
  });
});

// ─────────────────────────────────────────────────────────────
describe("the follower (js/game/follower.js)", () => {
  test("stands behind Youssef, or the nearest free tile, or on his own tile", () => {
    assert.deepEqual(behindTile(5, 5, "up"), { x: 5, y: 6 });
    const f = createFollower({ look: "duelist_ace", x: 5, y: 5 });
    placeFollower(f, 5, 5, "up", () => false);
    assert.deepEqual([f.x, f.y], [5, 6]);
    placeFollower(f, 5, 5, "up", (x, y) => x === 5 && y === 6);
    assert.ok(Math.abs(f.x - 5) + Math.abs(f.y - 5) >= 1 && !(f.x === 5 && f.y === 6), "a free tile nearby");
    placeFollower(f, 5, 5, "up", (x, y) => !(x === 5 && y === 5));
    assert.deepEqual([f.x, f.y], [5, 5], "boxed in: shares his tile, never stuck");
  });
  test("walks into the tile he just left, glides, and snaps back after a door", () => {
    const f = placeFollower(createFollower({}), 5, 5, "right", () => false);
    assert.deepEqual([f.x, f.y], [4, 5]);
    followStep(f, 5, 5, 150); // he stepped 5,5 → 6,5
    assert.deepEqual([f.x, f.y, f.dir], [5, 5, "right"]);
    followTick(f, 50);
    assert.ok(f.fx > 4 && f.fx < 5 && f.frame !== 0);
    followTick(f, 120);
    assert.deepEqual([f.fx, f.frame], [5, 0]);
    followStep(f, 20, 20, 150);
    assert.deepEqual([f.x, f.y, f.fx], [20, 20, 20], "too far: it reappears");
  });
  test("the engine wires it (never solid) and the runtime exposes it", () => {
    const eng = readFileSync(join(ROOT, "js/game/engine.js"), "utf8");
    assert.match(eng, /setFollower\(look\)/);
    assert.match(eng, /followStep\(follower, player\.x, player\.y, dur\)/);
    const main = readFileSync(join(ROOT, "js/main.js"), "utf8");
    assert.match(main, /follower\(look\) \{ engine\.setFollower\(look \|\| null\); \}/);
  });
});

// ─────────────────────────────────────────────────────────────
describe("one game with Ace (js/minigames/shootaround.js)", () => {
  test("release at the top of the arc: swish; too soon short, too late long, landing a travel", () => {
    assert.equal(shoot.judgeRelease(shoot.APEX_MS), "swish");
    assert.equal(shoot.judgeRelease(shoot.APEX_MS - 300), "early");
    assert.equal(shoot.judgeRelease(shoot.APEX_MS + 300), "late");
    assert.equal(shoot.judgeRelease(shoot.JUMP_MS + 1), "travel");
    assert.ok(["make", "rim"].includes(shoot.judgeRelease(shoot.APEX_MS + 80, 90)));
  });
  test("Ace scores too: the game always reaches ten all and never eleven, however Youssef shoots", () => {
    for (const policy of [() => shoot.APEX_MS, () => shoot.APEX_MS + 60, (g) => (g.shots % 3 ? shoot.APEX_MS : 0)]) {
      const g = shoot.playGame(policy);
      assert.ok(g, "it reaches ten all");
      assert.deepEqual([g.me, g.ace], [10, 10]);
    }
    // Ace never takes ten before Youssef
    const g = shoot.createGame();
    for (let k = 0; k < 60 && !shoot.isTenAll(g); k++) {
      if (shoot.whoShoots(g) === "me") { shoot.playerShot(g, shoot.APEX_MS); if (!shoot.isTenAll(g)) shoot.aceShot(g); } else shoot.aceShot(g);
      assert.ok(!(g.ace === 10 && g.me < 10));
      assert.ok(Math.abs(g.me - g.ace) <= 2, "it stays close");
    }
  });
  test("misses widen the window (a gentle assist); a saved score resumes", () => {
    const g = shoot.createGame();
    const w0 = shoot.windowOf(g);
    shoot.playerShot(g, 0);
    assert.ok(shoot.windowOf(g) > w0 - 40);
    assert.equal(g.streakMiss, 1);
    const r = shoot.solve({ from: { me: 7, ace: 6 } });
    assert.ok(r.won);
    assert.deepEqual([r.me, r.ace], [10, 10]);
    assert.equal(shoot.meta.hold, true);
    assert.deepEqual(parseScore("7-6"), { me: 7, ace: 6 });
    assert.deepEqual(parseScore("junk"), { me: 0, ace: 0 });
  });
  test("no toasts, banners or confetti inside the game (a quiet minigame)", () => {
    const src = readFileSync(join(ROOT, "js/minigames/shootaround.js"), "utf8");
    assert.doesNotMatch(src, /showToast|confetti|levelUp|banner/);
  });
});

// ─────────────────────────────────────────────────────────────
describe("the battle clock and CANCELLATION (js/game/battle.js)", () => {
  const player = { name: "Y", level: 19, hp: 100, maxHp: 100, moves: [
    { id: "hit", label: "HIT", type: "GRAPH", power: 20 },
    { id: "pump", label: "PUMP", type: "SOUL", effect: "boost" },
    { id: "wall", label: "WALL", type: "GRIT", effect: "guard" },
  ] };
  test("a visible countdown: clock events count the foe's turns down and the move fires on zero", () => {
    const b = createBattle({ player, foe: STORY_FOES.director_standby, rng: seededRng(1) });
    const ev0 = startEvents(b);
    const c0 = ev0.find((e) => e.kind === "clock");
    assert.deepEqual([c0.left, c0.total, c0.label], [3, 3, "FINAL BOARDING CALL"]);
    const lefts = [];
    let fired = 0;
    for (let k = 0; k < 6 && !b.over; k++) {
      const ev = resolveTurn(b, 2);
      for (const e of ev) {
        if (e.kind === "clock" && e.left) lefts.push(e.left);
        if (e.kind === "use" && e.who === "foe" && e.move.id === "final_boarding") fired++;
      }
    }
    assert.ok(fired >= 1, "FINAL BOARDING CALL goes off on the clock");
    assert.ok(lefts.includes(1), "the last tick is shown");
  });
  test("countdown.only: the move never fires early as a finisher (the clock never lies)", () => {
    for (let seed = 1; seed <= 30; seed++) {
      const b = createBattle({ player: { ...player, hp: 12 }, foe: STORY_FOES.director_standby, rng: seededRng(seed) });
      startEvents(b);
      const c = countdownLeft(b);
      const ev = resolveTurn(b, 0);
      const used = ev.find((e) => e.kind === "use" && e.who === "foe");
      if (c.left > 1) assert.notEqual(used?.move?.id, "final_boarding", `seed ${seed}`);
    }
  });
  test("phase two restarts the clock with its own countdown; CANCELLATION strips a boost", () => {
    const b = createBattle({ player: { ...player, hp: 999, maxHp: 999 }, foe: STORY_FOES.director_standby, rng: seededRng(3) });
    startEvents(b);
    let ph = null, after = [];
    for (let k = 0; k < 40 && !b.over; k++) {
      const ev = resolveTurn(b, 0);
      if (ph) after.push(...ev.filter((e) => e.kind === "clock"));
      ph = ph || ev.find((e) => e.kind === "phase");
      if (ph && after.length) break;
    }
    assert.ok(ph, "phase two");
    assert.equal(ph.line, STORY_FOES.director_standby.phases[0].line);
    assert.ok(after.length && after.every((e) => e.total === 3), "phase two runs its own three-turn clock");
    assert.ok(b.foe.moves.some((m) => m.strip === "boost"));
    assert.ok(b.foe.moves.some((m) => m.inflict === "delayed"), "STANDBY delays a pick");
    const strip = normalizeMove({ id: "x", label: "X", type: "DELAY", power: 5, strip: "boost" });
    assert.equal(strip.strip, "boost");
    // a boosted player gets the boost cancelled (nobody keeps it)
    const b2 = createBattle({ player, foe: { name: "S", level: 10, maxHp: 400, type: "DELAY", moves: [{ id: "cancel", label: "CANCELLATION", type: "DELAY", power: 4, strip: "boost" }] }, rng: seededRng(2) });
    startEvents(b2);
    const e2 = resolveTurn(b2, 1);
    assert.ok(e2.some((e) => e.kind === "status" && e.status === "boost" && e.on === false && e.stripped), JSON.stringify(e2.map((e) => e.kind)));
    assert.equal(b2.player.boost, false);
    assert.equal(b2.foe.boost, false);
  });
  test("the duel HUD draws the clock; duel.run keeps its turns and gains only an opening line + the opener", () => {
    const duel = readFileSync(join(ROOT, "js/ui/duel.js"), "utf8");
    assert.match(duel, /case 'clock':/);
    assert.match(duel, /duel-clock/);
    assert.equal((duel.match(/audio\.play\('battleStart'\)/g) || []).length, 1);
    assert.match(duel, /opts\.opening \|\| `The road to \$\{city\} goes quiet\. Someone is standing in it\.`/);
    assert.match(duel, /`\$\{FOE\.name\} steps onto the court\.`/);
    assert.doesNotMatch(duel, /wants to battle|super effective|blacked out|fainted/);
    assert.match(duel, /goes for ACHILLES SNAP\./);
    assert.match(duel, /tries to push off…/);
    assert.match(duel, /opts\.onOpener\?\.\(/);
  });
});

// ─────────────────────────────────────────────────────────────
describe("Chapter 5 foes: Director Standby is the hardest fight so far, and falls to sensible play", () => {
  const careless = (b) => availableMoves(b).find((m) => m.usable)?.index ?? 0;
  // Duels v2 (deliberate change): the clock's strike is a CHARGE intent the
  // duel shows, and the sensible policy guards it or heals ahead of it on its
  // own. (v1 needed a wrapper that grabbed the first heal-or-guard on the last
  // tick; in a six-slot pack that is often the weakest answer.)
  const clockwise = defaultPolicy;
  // Duels v2: a real save reaches the Arena with its techniques ranked up. The
  // warp save starts every count at zero, so bank the career uses a straight
  // playthrough has by now (recorded by the balance harness; a lower bound:
  // one win per story fight, no route trainers, no retries).
  const CH5_USES = { graph_shortcut: 35, read_the_set: 20, shutter_burst: 15, a7iii_flash: 15, fundy_tidebreak: 14, paella_feast: 12, trail_dash: 8, canal_cadence: 8 };
  const rate = (foe, policy, style) => {
    const save = buildWarpSave("ch-ch5", { world, maps });
    save.story.flags.travel_style = style;
    const st = newState(save);
    st.collect("new_york");
    st.addTechUses(CH5_USES);
    foe = scaleFoe(foe, st.level);
    const lo = resolveCarryOn({ state: st, config });
    let won = 0, turns = 0;
    for (let i = 0; i < 60; i++) {
      const r = simulateBattle({ player: { name: "Y", level: st.level, hp: st.maxHp, maxHp: st.maxHp, moves: lo.moves, passive: lo.passive }, foe, policy, rng: seededRng(i + 1) });
      if (r.outcome === "won") { won++; turns += r.turns; }
    }
    return { win: won / 60, turns: turns / Math.max(1, won) };
  };
  for (const style of ["water", "road", "table"]) {
    test(`${style}: playing the clock wins; Standby outlasts every earlier boss; the ushers and the booth are fair`, () => {
      const s = rate(STORY_FOES.director_standby, clockwise, style);
      assert.ok(s.win >= 0.8, `clock-aware play wins ${s.win}`);
      assert.ok(s.turns >= 6.5, `a finale, not a walkover (${s.turns.toFixed(1)} rounds)`);
      const col = rate(STORY_FOES.collector, defaultPolicy, style);
      assert.ok(s.turns > col.turns, "longer than the Collector");
      assert.ok(rate(STORY_FOES.ushers_ny, careless, style).win >= 0.5, "the ushers are never a wall");
      assert.ok(rate(STORY_FOES.final_call, defaultPolicy, style).win >= 0.85, "Lt. Final Call falls to sensible play");
    });
  }
  test("silence holds: a calm win has no confetti or level-up fanfare; a reload resumes the story before the welcome toast; the blackout covers the move to the clinic", () => {
    const main = readFileSync(join(ROOT, "js/main.js"), "utf8");
    assert.match(main, /if \(!calm\) \{ particles\.confetti\(p\.x, p\.y\); levelUp\(r\); \}/);
    assert.match(main, /resumeStory\(\); setTimeout\(\(\) => showToast\('📍', config\.site\.welcomeMessage/);
    const fate = main.slice(main.indexOf("async fate("), main.indexOf("const hooks = {"));
    // the court goes to black (the veil), the injury and the move happen on black, then it lifts
    assert.ok(fate.indexOf("fx.fade(") > 0 && fate.indexOf("fx.fade(") < fate.indexOf("setInjuryStage('boot')") && fate.indexOf("setInjuryStage('boot')") < fate.indexOf("fx.unfade("));
    assert.equal((fate.match(/setInjuryStage\(/g) || []).length, 1);
  });
  test("the protected lines are the foes' own", () => {
    assert.equal(STORY_FOES.ushers_ny.intro, "DEE: Ushers on duty! Tickets, please! Actually, no tickets allowed!");
    assert.equal(STORY_FOES.ushers_ny.barks[0].text, "LAY: Wait, is that the kid from Vancouver AND Monaco? Small world!");
    assert.equal(STORY_FOES.final_call.intro, "LT. FINAL CALL: Final call for Youssef. Proceeding to involuntary cancellation.");
    assert.equal(STORY_FOES.final_call.barks[0].text, "LT. FINAL CALL: Your turn has been delayed due to operational congestion.");
    assert.equal(STORY_FOES.director_standby.intro, "DIRECTOR STANDBY: Please stow your expectations. This flight will not depart.");
    assert.equal(STORY_FOES.director_standby.barks[0].text, "DIRECTOR STANDBY: Twenty-four seconds on the clock. Every plan expires.");
    assert.equal(STORY_FOES.director_standby.phases[0].line, "DIRECTOR STANDBY: Delayed. Rescheduled. Wouldn't it hurt less to stop waiting?");
    const standbyText = JSON.stringify(STORY_FOES.director_standby) + JSON.stringify([CH5_TEXT.standby, CH5_TEXT.standbyScreen, CH5_TEXT.defeat.filter((l) => l.startsWith("DIRECTOR"))]);
    assert.doesNotMatch(standbyText.replace(/"DIRECTOR STANDBY: [^"]*"/g, (m) => m).match(/DIRECTOR STANDBY: [^"]*/g).join(" "), /!/, "Standby never uses an exclamation mark");
  });
});

// ─────────────────────────────────────────────────────────────
describe("the Arena maps", () => {
  const w = (m) => createWalker(maps[m], {});
  test("the bowl: section 112 off the south aisle, the court from the ladder, the owner's box up top", () => {
    const a = w("arena");
    assert.ok(findPath(a, ARENA_ENTRY.x, ARENA_ENTRY.y, SEAT_AISLE.x, SEAT_AISLE.y), "the aisle to our seats");
    assert.ok(SECTION_112.every((s) => maps.arena.crowdGap.has(s.y * maps.arena.w + s.x)), "our two seats stay empty in the crowd");
    assert.ok(findPath(a, COURT_IN.x, COURT_IN.y, CENTRE.x, CENTRE.y + 1), "centre court");
    assert.ok(a.isSolid(OWNERS_BOX.x, OWNERS_BOX.y + 2), "the box is out of reach");
    assert.equal(LIGHT_BANKS.length, 4);
  });
  test("the concourse: the ushers stand in front of the staff door; the bowl and the street are doors", () => {
    const c = w("concourse");
    assert.ok(findPath(c, CONCOURSE_ENTRY.x, CONCOURSE_ENTRY.y, CONCOURSE_STAFF.x - 1, CONCOURSE_STAFF.y));
    const staff = maps.concourse.doors.find((d) => d.gate === "c5_staff");
    assert.ok(USHERS_AT.some((u) => Math.abs(u.x - staff.x) + Math.abs(u.y - staff.y) === 1));
    assert.deepEqual(maps.concourse.doors.map((d) => d.gate).sort(), ["c5_bowl", "c5_staff", "c5_street"]);
  });
  test("the catwalk: one way along, Lt. Final Call between the booth door and the switch, a ladder down", () => {
    const k = w("catwalk");
    assert.ok(findPath(k, CATWALK_ENTRY.x, CATWALK_ENTRY.y, FINAL_CALL_AT.x - 1, FINAL_CALL_AT.y));
    assert.ok(findPath(k, CATWALK_ENTRY.x, CATWALK_ENTRY.y, MASTER_SWITCH.x, MASTER_SWITCH.y + 1));
    assert.ok(k.isSolid(5, 2), "the drop is solid");
    assert.deepEqual(maps.catwalk.doors.map((d) => d.gate).sort(), ["c5_court", "c5_down"]);
  });
  test("game point: four banks over the court go out one at a time; the dark keeps the scoreboard and Youssef", () => {
    assert.equal(courtLights(4).lights.filter((l) => l.id.startsWith("bank")).length, 4);
    assert.equal(DARK_COURT.lights.filter((l) => l.id.startsWith("bank")).length, 0);
    assert.ok(DARK_COURT.lights.some((l) => l.id === "board"));
    assert.ok(DARK_COURT.sight > 0);
  });
});

// ─────────────────────────────────────────────────────────────
describe("state: the NEW YORK magnet and the year", () => {
  test("an extra magnet: collected once, XP once, kept through a reload, no Stickerdex count change", () => {
    const st = newState();
    const before = st.collectedCount;
    const r = st.collect("new_york");
    assert.ok(r.isNew && r.extra && r.xp > 0);
    assert.ok(st.has("new_york") && st.knows("new_york"));
    assert.equal(st.collectedCount, before);
    assert.equal(st.collect("new_york").isNew, false);
    const raw = JSON.parse(JSON.stringify(st.data));
    const st2 = newState({ ...raw, extraMagnets: ["new_york", "bogus", "new_york"] });
    assert.deepEqual(st2.data.extraMagnets, ["new_york"]);
    assert.equal(magnetTally((id) => st2.has(id)).have, 1);
    assert.ok(MAGNET_TABLE.find((m) => m.id === "new_york").isNew);
  });
  test("tripYear: in the story it is still 2026 after the injury; 2027 only at the Chapter 6 rebooking", () => {
    const st = newState(buildWarpSave("c5-clinic", { world, maps }));
    assert.equal(st.injuryStage, "boot");
    assert.equal(st.tripYear, "2026");
    st.data.story.flags["trip:2027"] = true;
    assert.equal(st.tripYear, "2027");
    // legacy saves (no story) keep the old rule
    const legacy = newState({ collected: [], injuryStage: "boot" });
    assert.equal(legacy.tripYear, "2027");
  });
});

// ─────────────────────────────────────────────────────────────
describe("Chapter 5 text and art", () => {
  const files = ["data/story/ch5.js", "js/minigames/subway.js", "js/minigames/shootaround.js", "js/story/ch5.js", "js/game/maps/arena.js"];
  const all = files.map((f) => readFileSync(join(ROOT, f), "utf8")).join("\n");
  test("narration never names a keyboard key", () => {
    const KEY = /\b(Space|Spacebar|Enter|Shift|Esc|Escape|WASD|arrow keys?|the [A-Z] key|press [A-Z]\b|keyboard)\b/;
    const strings = JSON.stringify([CH5_TEXT, SUBWAY_TEXT, SHOOT_TEXT, FRONTIER6_TEXT, CH5_WORLD_TEXT, CH5_MAP_TEXT], (k, v) => (typeof v === "function" ? v.toString() : v));
    assert.doesNotMatch(strings, KEY);
  });
  test("no real teams, players, leagues or arenas: 'the Arena', 'the home team'", () => {
    const REAL = /\b(NBA|Knicks|Nets|Madison Square|MSG|Barclays|Garden|Lakers|Celtics|Raptors|Jordan|LeBron|Brunson|Spalding|Nike|Wilson)\b/i;
    assert.doesNotMatch(all, REAL);
    assert.ok(CH5_WORLD_TEXT.arenaDoor === "The Arena");
  });
  test("the script's lines are verbatim", () => {
    assert.equal(CH5_TEXT.lab[0], "LAB MATE (TEXT): It's Dijkstra. Take the express.");
    assert.equal(CH5_TEXT.standbyScreen[2], "DIRECTOR STANDBY: Please remain seated. Indefinitely.");
    assert.equal(CH5_TEXT.standby[1], "DIRECTOR STANDBY: A trip never taken can never be cancelled. I am doing them a kindness.");
    assert.equal(CH5_TEXT.defeat[2], "DIRECTOR STANDBY: Gate B22. Rabat. Thirty years ago.");
    assert.equal(CH5_TEXT.defeat[3], "DIRECTOR STANDBY: They cancelled it at the door, and I never rebooked.");
    assert.equal(CH5_TEXT.quiet[3], "TOWER ACE: First to eleven. Then we fly.");
    assert.equal(CH5_TEXT.wake[0], "DR. SAMI: Easy, Youssef. You're in Ottawa.");
    assert.equal(CH5_TEXT.wake[1], "DR. SAMI: You tore your Achilles. The surgery went well.");
    assert.equal(CH5_TEXT.duelOpening, "The court goes silent. Something is standing between you and Paris.");
  });
  test("no jokes after the admission: the lines after it are plain (no exclamation marks, Ace's ten-all call included)", () => {
    const after = [...CH5_TEXT.defeat.slice(4), ...CH5_TEXT.quiet, ...CH5_TEXT.ball, ...CH5_TEXT.prompt, ...CH5_TEXT.gamePoint, ...CH5_TEXT.tenAll, CH5_TEXT.duelOpening, ...CH5_TEXT.wake];
    for (const l of after) assert.doesNotMatch(l, /!/, l);
    assert.equal(CH5_TEXT.tenAll[0], "TOWER ACE: Ten all. Your ball.");
  });
  test("the NEW YORK fridge magnet: a navy-framed pixel-art sticker about 220×170", () => {
    const p = join(ROOT, "assets", "new_york.webp");
    const st = statSync(p);
    assert.ok(st.size > 600 && st.size < 60000, `${st.size} bytes`);
    const buf = readFileSync(p);
    assert.equal(buf.toString("ascii", 0, 4), "RIFF");
    assert.equal(buf.toString("ascii", 8, 12), "WEBP");
  });
});
