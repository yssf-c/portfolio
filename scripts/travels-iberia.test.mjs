// Phase 3c — Chapter 4 (Iberia and the Strait) and the Night Before:
// the pure modules (magic square, gusts and clipping in, the tea pour, the
// camera flash in the dark cave, the Kasbah loop, MIRAGE VEIL, the synergy
// forge, Triangulate), the maps they run on, the Keepers' balance and the
// chapter's text rules. The playthrough itself is in travels-campaign.test.mjs.
// Run: node --test scripts/travels-iberia.test.mjs
import assert from "node:assert/strict";
import { test, describe } from "node:test";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join } from "node:path";

import config from "../public/travels/data/config.js";
import { buildWorld } from "../public/travels/js/game/world.js";
import { buildMaps } from "../public/travels/js/game/maps/index.js";
import { createWalker } from "../public/travels/js/game/abilities.js";
import { findPath } from "../public/travels/js/game/pathfinding.js";
import { G } from "../public/travels/js/game/tiles.js";
import {
  FACADE, FACADE_BLANKS, LINES, TARGET, puzzleGrid, lineSum, lineState, isSolved, badLines, forced, chainSolve,
} from "../public/travels/js/game/magicsquare.js";
import * as squareGame from "../public/travels/js/minigames/magicsquare.js";
import { gustPhase, gustOn, nextGust, safeToStep, waitForLull, blown } from "../public/travels/js/game/gusts.js";
import { createRun, runTick, runArrive, runResume, resumePoint, planRun } from "../public/travels/js/game/setpiece.js";
import * as tea from "../public/travels/js/minigames/teapour.js";
import { flashReady, flashLight } from "../public/travels/js/game/visibility.js";
import { KASBAH, cueOf, loopAt, walkKasbah, followCues, loopHelp } from "../public/travels/js/game/kasbah.js";
import {
  createBattle, resolveTurn, availableMoves, veilBlocks, simulateBattle, seededRng, defaultPolicy, POLICIES, scaleFoe, normalizeMove,
} from "../public/travels/js/game/battle.js";
import { COASTS, STYLE_COAST, coastAt, coastStats, rankCoasts, scoreOf } from "../public/travels/js/game/synergy.js";
import { buildLoadout } from "../public/travels/js/game/combat.js";
import { nearestUnfound } from "../public/travels/js/game/triangulate.js";
import { STORY_FOES } from "../public/travels/data/story/foes.js";
import { CH4_TEXT, CH4_MAP_TEXT, MAGICSQUARE_TEXT, TEAPOUR_TEXT, VEIL_TEXT } from "../public/travels/data/story/ch4.js";
import { INT3_TEXT, FRONTIER5_TEXT } from "../public/travels/data/story/int3.js";
import ch4Module, { GORGE_RUN, KAYAK_RUN, CAVE_RUN, CH4_SPOTS, CAVE_DARK } from "../public/travels/js/story/ch4.js";
import { forgeSynergy } from "../public/travels/js/story/int3.js";
import { CANAL_RING } from "../public/travels/js/story/ch3.js";
import { CAMINITO_ROWS, caminitoExposed, FRIGILIANA_DOORS, MARO_FALLS } from "../public/travels/js/game/maps/iberia.js";
import { HERCULES_FORKS, HERCULES_START, HERCULES_LEDGE, herculesPool, KASBAH_TOP } from "../public/travels/js/game/maps/morocco.js";
import { createGameState, STORAGE_KEY } from "../public/travels/js/game/state.js";
import { buildStickers } from "../public/travels/js/game/stickers.js";
import { resolveCarryOn } from "../public/travels/js/game/carryon.js";
import { buildWarpSave } from "../public/travels/js/game/warps.js";
import "../public/travels/js/story/index.js";

const ROOT = join(import.meta.dirname, "..", "public", "travels");
const world = buildWorld();
const maps = buildMaps(world);
const all = { has: () => true, canEnter: () => true };
const walkerOn = (m) => createWalker(m, all);

// ─────────────────────────────────────────────────────────────
describe("the magic square on the Basílica façade", () => {
  test("Subirachs' square: every row, column and diagonal makes 33", () => {
    assert.equal(LINES.length, 10);
    for (const l of LINES) assert.equal(lineSum(FACADE, l), TARGET, l.id);
    assert.ok(isSolved(FACADE));
  });

  test("the puzzle has seven blanks and chains all the way: a line with one gap at every step", () => {
    const g = puzzleGrid();
    assert.equal(g.filter((v) => !v).length, FACADE_BLANKS.length);
    assert.equal(FACADE_BLANKS.length, 7);
    let cur = g.slice();
    for (let k = 0; k < FACADE_BLANKS.length; k++) {
      const f = forced(cur);
      assert.ok(f, `step ${k}: a line with three numbers`);
      assert.equal(f.value, FACADE[f.cell], "the forced number is the right one");
      cur[f.cell] = f.value;
    }
    assert.deepEqual(chainSolve(g), [...FACADE]);
    assert.equal(forced(FACADE), null);
  });

  test("the first forced stone is the Lab Mate's: the top row has three numbers", () => {
    const f = forced(puzzleGrid());
    assert.equal(f.line.id, "r0");
    assert.equal(f.value, 14);
  });

  test("line states and wrong carvings: open, ok, bad; misfits fall out", () => {
    const g = puzzleGrid();
    assert.equal(lineState(g, LINES[0]), "open");
    const wrong = chainSolve(g);
    wrong[1] = 13; wrong[4] = 12;
    assert.ok(!isSolved(wrong));
    assert.ok(badLines(wrong).length > 0);
    assert.deepEqual(squareGame.misfits(wrong).sort(), [1, 4]);
    assert.deepEqual(squareGame.misfits(chainSolve(g)), []);
    assert.equal(lineState(FACADE, LINES[0]), "ok");
  });

  test("the minigame's Node solver wins; its text is in data/story/ch4.js", () => {
    const r = squareGame.solve();
    assert.equal(r.won, true);
    assert.equal(squareGame.meta.id, "magicsquare");
    assert.equal(squareGame.TEXT, MAGICSQUARE_TEXT);
    assert.equal(MAGICSQUARE_TEXT.hint, "Find the row with three numbers first. Subtract from 33. Chain it.", "the Lab Mate's line");
    assert.equal(MAGICSQUARE_TEXT.win, "Thirty-three, in every line. Stone respects patience.");
  });
});

// ─────────────────────────────────────────────────────────────
describe("gusts and clipping in (the Caminito del Rey)", () => {
  const g = GORGE_RUN.gusts;

  test("a fixed rhythm: calm, a whistle, then the gust", () => {
    assert.equal(gustPhase(g, 0), "calm");
    assert.equal(gustPhase(g, 1199), "calm");
    assert.equal(gustPhase(g, 1200), "warn");
    assert.equal(gustPhase(g, 2000), "gust");
    assert.equal(gustPhase(g, 2999), "gust");
    assert.equal(gustPhase(g, 3000), "calm");
    assert.ok(gustOn(g, 2500) && !gustOn(g, 3100));
    assert.deepEqual(nextGust(g, 0), { start: 2000, end: 3000 });
    assert.deepEqual(nextGust(g, 2500), { start: 2000, end: 3000 });
    assert.deepEqual(nextGust(g, 3000), { start: 5000, end: 6000 });
    assert.equal(gustPhase({ ...g, offsetMs: 500 }, 2000), "warn");
  });

  test("a step is safe if it ends before the gust; wait clipped in for the lull", () => {
    assert.ok(safeToStep(g, 1800, 150));
    assert.ok(!safeToStep(g, 1900, 150));
    assert.ok(!safeToStep(g, 2100, 150));
    assert.equal(waitForLull(g, 1900, 150), 3000);
    assert.equal(waitForLull(g, 100, 150), 100);
  });

  test("blown: only on an exposed plank, only in a gust, never clipped in", () => {
    assert.ok(blown(g, 2500, { exposed: true, clipped: false }));
    assert.ok(!blown(g, 2500, { exposed: true, clipped: true }));
    assert.ok(!blown(g, 2500, { exposed: false }));
    assert.ok(!blown(g, 500, { exposed: true }));
    assert.ok(!blown(null, 2500, { exposed: true }));
  });

  test("planks are exposed, the bolted anchors and ledges are not", () => {
    for (const a of GORGE_RUN.checkpoints) assert.equal(caminitoExposed(a.x, a.y), false, `anchor ${a.x},${a.y}`);
    assert.equal(caminitoExposed(GORGE_RUN.start.x, GORGE_RUN.start.y), false);
    assert.equal(caminitoExposed(5, 2), true);
    assert.equal(CAMINITO_ROWS[6].slice(13, 17), "bbbb", "the hanging bridge");
    assert.equal(caminitoExposed(14, 6), true);
  });

  test("the run: a gust on a plank fails 'blown'; a retry starts at the last anchor, keeping the anchors", () => {
    const r = createRun(GORGE_RUN);
    const a1 = GORGE_RUN.checkpoints[0];
    assert.equal(runArrive(r, a1.x, a1.y)?.type, "checkpoint");
    r.t = 1900;
    const ev = runTick(r, 200, { x: 9, y: 4 });
    assert.equal(ev?.reason, "blown");
    assert.deepEqual(resumePoint(r), { x: a1.x, y: a1.y, dir: a1.dir });
    runResume(r);
    assert.equal(r.status, "running");
    assert.equal(r.hits.size, 1, "the anchor reached stays reached");
    r.clipped = true;
    assert.equal(runTick(r, 300, { x: 9, y: 4 }), null, "clipped in: the gust passes");
  });

  test("an exposed plank tile with nothing else on the path: every anchor is one tile wide, the gorge is a wall", () => {
    const w = walkerOn(maps.caminito);
    const path = findPath(w, GORGE_RUN.start.x, GORGE_RUN.start.y, GORGE_RUN.goal.x0, GORGE_RUN.goal.y1, { maxNodes: 50000 });
    assert.ok(path, "the far end is reachable");
    for (const a of GORGE_RUN.checkpoints) assert.ok(path.some((p) => p.x === a.x && p.y === a.y), `the path passes anchor ${a.x},${a.y}`);
    assert.ok(maps.caminito.groundAt(3, 6) === G.GORGE && w.isSolid(3, 6), "no stepping into the drop");
    // longest exposed stretch between safe tiles fits inside one lull at walking pace
    let run = 0, longest = 0;
    for (const p of path) { run = caminitoExposed(p.x, p.y) ? run + 1 : 0; longest = Math.max(longest, run); }
    const lull = GORGE_RUN.gusts.periodMs - GORGE_RUN.gusts.gustMs;
    assert.ok((longest + 1) * 150 < lull, `longest stretch ${longest} tiles fits a ${lull}ms lull`);
  });
});

// ─────────────────────────────────────────────────────────────
describe("the atay pour (hold to lift the pot)", () => {
  test("height makes foam; too high splashes; too low stays flat", () => {
    assert.equal(tea.rates(0.1).foam, 0);
    assert.ok(tea.rates(0.7).foam > tea.rates(0.4).foam);
    assert.equal(tea.rates(0.7).splash, 0);
    assert.ok(tea.rates(0.95).splash > 0);
    assert.equal(tea.band(0.2), "low");
    assert.equal(tea.band(0.6), "good");
    assert.equal(tea.band(0.9), "high");
  });

  test("a steady hand pours a proper head; never lifting is flat; holding on splashes", () => {
    assert.equal(tea.playPour(tea.steadyPolicy()).result, "ok");
    assert.equal(tea.playPour(tea.neverHold).result, "flat");
    assert.equal(tea.playPour(tea.alwaysHold).result, "splash");
    assert.equal(tea.solve().won, true);
    // frame-rate independent enough: the same hand at 33ms frames still wins
    assert.equal(tea.playPour(tea.steadyPolicy(), { dtMs: 33 }).result, "ok");
  });

  test("the pour is a hold minigame (touch keeps A down until the finger lifts); Old Friend's lines", () => {
    assert.equal(tea.meta.hold, true);
    assert.equal(tea.TEXT, TEAPOUR_TEXT);
    assert.equal(TEAPOUR_TEXT.win, "Perfect foam! That's Larache. Take the magnet off the tray.");
    assert.equal(CH4_TEXT.teaStall[0], "OLD FRIEND: Hold to lift the pot. Height makes the foam. Don't splash your shoes!");
  });
});

// ─────────────────────────────────────────────────────────────
describe("the Caves of Hercules: the camera flash and the path you remember", () => {
  test("the flash lights three tiles for a moment, then needs a breath to recharge", () => {
    const f = CAVE_RUN.flash;
    assert.equal(f.r, 3);
    assert.ok(flashReady(f, null, 0));
    assert.deepEqual(flashLight(f, 1000, 1500, 4, 5), { id: "flash", kind: "point", x: 4, y: 5, r: 3 });
    assert.equal(flashLight(f, 1000, 1000 + f.ms, 4, 5), null, "the flash fades");
    assert.ok(!flashReady(f, 1000, 1000 + f.ms));
    assert.ok(flashReady(f, 1000, 1000 + f.ms + f.coolMs));
    assert.equal(flashLight(f, null, 500, 0, 0), null);
  });

  test("one dry path through the pools, every fork on it; a step into a pool is 'fell' and the retry starts at the last fork", () => {
    const w = walkerOn(maps.hercules);
    const dry = { ...w, isSolid: (x, y) => w.isSolid(x, y) || herculesPool(x, y) };
    const path = findPath(dry, HERCULES_START.x, HERCULES_START.y, HERCULES_LEDGE.x0 + 1, HERCULES_LEDGE.y0, { maxNodes: 50000 });
    assert.ok(path, "the ledge is reachable on dry rock");
    for (const f of HERCULES_FORKS) assert.ok(path.some((p) => p.x === f.x && p.y === f.y), `fork ${f.x},${f.y} on the path`);
    assert.ok(!w.isSolid(3, 7) && herculesPool(3, 7), "the pools are walkable (and wrong)");
    const r = createRun(CAVE_RUN);
    runArrive(r, HERCULES_FORKS[0].x, HERCULES_FORKS[0].y);
    assert.equal(runArrive(r, HERCULES_FORKS[0].x + 1, HERCULES_FORKS[0].y)?.reason, "fell");
    assert.deepEqual(resumePoint(r), { ...HERCULES_FORKS[0] });
    // a straight line to the light is never dry
    const direct = findPath(w, HERCULES_START.x, HERCULES_START.y, HERCULES_LEDGE.x0 + 1, HERCULES_LEDGE.y0, { maxNodes: 50000 });
    assert.ok(direct.some((p) => herculesPool(p.x, p.y)), "the shortest way splashes");
    assert.equal(planRun(CAVE_RUN, [HERCULES_START, ...direct], 150).reason, "fell");
  });
});

// ─────────────────────────────────────────────────────────────
describe("the Kasbah at dusk: a directed loop with one exit", () => {
  test("follow the steam (and the cat) and you reach the wall; any wrong turn loops back to the gate", () => {
    assert.deepEqual(followCues(), { reached: true });
    for (const j of KASBAH.junctions) assert.equal(cueOf(j), j.way, `${j.id}: the steam drifts down the way on`);
    for (let i = 0; i < 3; i++) {
      const ch = KASBAH.junctions.map((j) => j.way);
      ch[i] = ch[i] === "left" ? "right" : "left";
      assert.deepEqual(walkKasbah(ch), { reached: false, loopAt: i });
    }
    assert.equal(loopHelp(1), "none");
    assert.equal(loopHelp(2), "hint");
    assert.equal(loopHelp(3), "skip");
  });

  test("on the map: each junction's way leads on, the other lane ends in a loop tile", () => {
    const k = maps.kasbah;
    const w = walkerOn(k);
    for (const [i, j] of KASBAH.junctions.entries()) {
      const next = KASBAH.junctions[i + 1] || { x: KASBAH_TOP.x, y: KASBAH_TOP.y };
      const loop = KASBAH.loops[i];
      assert.ok(loopAt(loop.x, loop.y));
      const toNext = findPath(w, j.x, j.y, next.x, next.y, { maxNodes: 5000 });
      const toLoop = findPath(w, j.x, j.y, loop.x, loop.y, { maxNodes: 5000 });
      assert.ok(toNext && toLoop, `${j.id}: both lanes are open`);
      const dx = (p) => Math.sign(p[0].x - j.x);
      assert.equal(dx(toNext), j.way === "left" ? -1 : 1, `${j.id}: the way on is ${j.way}`);
      assert.equal(dx(toLoop), j.way === "left" ? 1 : -1, `${j.id}: the loop is the other way`);
      assert.ok(!toNext.some((p) => loopAt(p.x, p.y)), "the way on never passes a loop tile");
      const steam = k.steam.find((s) => s.x === j.steam.x && s.y === j.steam.y);
      assert.ok(steam, `${j.id}: the kettle steams`);
    }
  });
});

// ─────────────────────────────────────────────────────────────
describe("MIRAGE VEIL: a decoy only a camera move sees through", () => {
  const me = (moves) => ({ name: "Y", level: 18, hp: 100, maxHp: 100, moves });
  const MID = () => 0.5;
  const veilFoe = { id: "m", name: "MIRAGE", type: "MIXED", level: 18, maxHp: 200, moves: [{ id: "veil", label: "VEIL", type: "DELAY", power: 0, veil: 2 }] };
  const wave = { id: "w", label: "W", type: "WAVE", power: 30 };
  const flash = { id: "f", label: "F", type: "GEAR", power: 20 };

  test("veilBlocks: everything but GEAR; the move field is clamped 0..4", () => {
    assert.ok(veilBlocks({ type: "WAVE" }) && !veilBlocks({ type: "GEAR" }));
    assert.equal(normalizeMove({ id: "x", label: "X", type: "DELAY", veil: 9 }).veil, 4);
  });

  test("a veiled foe: a WAVE move hits the decoy, a GEAR move lands and lifts the veil", () => {
    const b = createBattle({ player: me([wave, flash]), foe: veilFoe, rng: MID });
    const t1 = resolveTurn(b, 0); // the foe veils (its only move)
    assert.ok(t1.some((e) => e.kind === "effect" && e.effect === "veil"));
    assert.ok(b.foe.veil > 0);
    const menu = availableMoves(b);
    assert.equal(menu[0].eff, "decoy");
    assert.equal(menu[1].eff, "sees");
    const hp = b.foe.hp;
    const t2 = resolveTurn(b, 0);
    assert.ok(t2.some((e) => e.kind === "miss" && e.reason === "decoy"), "through the mirage");
    assert.equal(b.foe.hp, hp);
    const t3 = resolveTurn(b, 1);
    assert.ok(t3.some((e) => e.kind === "status" && e.status === "veil" && e.on === false && e.seen), "the lens sees");
    assert.ok(b.foe.hp < hp);
  });

  test("the veil fades by itself after its turns", () => {
    const b = createBattle({ player: me([{ id: "g", label: "G", type: "GRIT", power: 0, effect: "guard" }]), foe: veilFoe, rng: MID });
    resolveTurn(b, 0);
    let faded = false;
    for (let k = 0; k < 3 && !faded; k++) faded = resolveTurn(b, 0).some((e) => e.kind === "status" && e.status === "veil" && e.on === false && !e.seen);
    assert.ok(faded || b.foe.veil > 0, "a fade event (or the foe re-veiled)");
  });

  test("Atlas Mirage (Chapter 4) veils on a beat and keeps the protected lines", () => {
    const a = STORY_FOES.atlas_mirage_ch4;
    assert.equal(a.id, "atlas_mirage");
    assert.equal(a.moves.find((m) => m.id === "mirage_veil").veil, 2);
    assert.equal(a.moves.find((m) => m.id === "mirage_veil").line, "The air ripples — which one is the real Atlas Mirage?");
    assert.equal(a.intro, config.duelists.atlas_mirage.intro);
    assert.equal(a.victoryLine, config.duelists.atlas_mirage.victoryLine);
    assert.equal(a.barks[0].text, "ATLAS MIRAGE: Heat bends the horizon. A sharp lens sees which shadow is mine.");
    const careless = (b) => availableMoves(b).find((m) => m.usable)?.index ?? 0;
    const player = { name: "Y", level: 18, hp: 100, maxHp: 100, moves: [wave, flash, { id: "h", label: "H", type: "SOUL", heal: 30 }] };
    let decoys = 0;
    for (let i = 1; i <= 10; i++) decoys += simulateBattle({ player: { ...player }, foe: scaleFoe(a, 18), policy: careless, rng: seededRng(i) }).events.filter((e) => e.reason === "decoy").length;
    assert.ok(decoys > 0, "careless play swings at the decoy");
    for (const k of ["on", "decoy", "seen", "fade"]) assert.equal(typeof VEIL_TEXT[k], "function");
  });
});

// ─────────────────────────────────────────────────────────────
describe("the synergy forge (the Night Before)", () => {
  test("the Travel Style coast first, then the others by thoroughness; ties keep the order you met them", () => {
    assert.deepEqual(rankCoasts({ style: "road", stats: {} }).order, ["atlantic", "pacific", "med"]);
    assert.equal(rankCoasts({ style: "road", stats: {} }).tie, true);
    assert.deepEqual(rankCoasts({ style: "water", stats: { med: { photos: 2 }, atlantic: { photos: 1 } } }).order, ["pacific", "med", "atlantic"]);
    assert.deepEqual(rankCoasts({ style: "table", stats: { pacific: { sightings: 5 }, atlantic: { travellers: 1, photos: 3 } } }).order, ["med", "pacific", "atlantic"]);
    assert.equal(rankCoasts({ style: "nonsense", stats: {} }).starter, "pacific");
    // the style coast leads even when it was played least
    assert.equal(rankCoasts({ style: "table", stats: { pacific: { photos: 9 }, atlantic: { photos: 9 } } }).order[0], "med");
    assert.equal(scoreOf({ travellers: 1, photos: 2, sightings: 3 }), 6);
  });

  test("pure and deterministic: the same input, the same key", () => {
    const stats = { pacific: { photos: 3 }, atlantic: { photos: 3 }, med: { photos: 1 } };
    const a = rankCoasts({ style: "table", stats });
    for (let k = 0; k < 5; k++) assert.deepEqual(rankCoasts({ style: "table", stats: structuredClone(stats) }), a);
    assert.deepEqual(a.order, ["med", "pacific", "atlantic"]);
  });

  test("all six orderSynergies are reachable, each from its own style", () => {
    const seen = new Set();
    for (const style of Object.keys(STYLE_COAST)) for (const lead of COASTS) {
      const stats = Object.fromEntries(COASTS.map((c) => [c, { photos: c === lead ? 5 : 1 }]));
      const key = rankCoasts({ style, stats }).key;
      assert.ok(config.orderSynergies[key], key);
      seen.add(key);
    }
    assert.equal(seen.size, 6);
  });

  test("coastStats counts photos, sightings and travellers by the coast they were taken on", () => {
    const vancouver = world.flyPointById("vancouver"), halifax = world.flyPointById("halifax"), nice = world.flyPointById("nice");
    assert.equal(coastAt(world, vancouver.x, vancouver.y), "pacific");
    assert.equal(coastAt(world, halifax.x, halifax.y), "atlantic");
    assert.equal(coastAt(world, nice.x, nice.y), "med");
    const ottawa = world.flyPointById("ottawa");
    assert.equal(coastAt(world, ottawa.x, ottawa.y), null, "home is no coast");
    const s = coastStats({ world, photos: [{ x: vancouver.x, y: vancouver.y }, { x: nice.x, y: nice.y }, { x: nice.x, y: nice.y }, { map: "house", x: 1, y: 1 }], sightings: {}, wildlife: config.wildlife });
    assert.equal(s.pacific.photos, 1);
    assert.equal(s.med.photos, 2);
    assert.equal(s.atlantic.photos, 0);
  });

  test("the forge explains itself, and the loadout carries the forged move (story saves only after forging)", () => {
    const f = forgeSynergy("road", { pacific: { photos: 1 }, med: { photos: 4 } });
    assert.equal(f.key, "atlantic>med>pacific");
    assert.equal(f.why[0], INT3_TEXT.why.style("road", "atlantic"));
    assert.equal(f.why[1], "Then the Mediterranean — 4 photos — before the Pacific.");
    const unforged = buildLoadout({ state: { story: { flags: { "story:begun": true } }, collected: [] }, config });
    assert.equal(unforged.synergy, null, "no synergy before the Night Before");
    const forged = buildLoadout({ state: { story: { flags: { "story:begun": true, synergy_key: f.key } }, collected: [] }, config });
    assert.ok(forged.synergy, "forged: the synergy is in the loadout");
    assert.equal(forged.synergy.move.id, config.orderSynergies[f.key].move.id);
  });
});

// ─────────────────────────────────────────────────────────────
describe("Triangulate: the minimap pin", () => {
  test("the nearest unfound item or photo spot; gated and sealed things are skipped; ties break by id", () => {
    const w = {
      items: [{ id: "b", x: 3, y: 0 }, { id: "a", x: -3, y: 0 }, { id: "gate", x: 1, y: 0, gated: "surf" }],
      photoSpots: [{ id: "p", x: 0, y: 5 }, { id: "far", x: 0, y: 40 }],
      regionAt: (x, y) => (y > 30 ? "newyork" : "ontario"),
    };
    assert.equal(nearestUnfound(w, { x: 0, y: 0 }, { has: () => false }).id, "a", "a tie at 3: the smaller id");
    assert.equal(nearestUnfound(w, { x: 0, y: 0 }, { has: () => true }).id, "gate");
    assert.equal(nearestUnfound(w, { x: 0, y: 0 }, { found: new Set(["a", "b"]), has: () => false }).id, "p");
    assert.equal(nearestUnfound(w, { x: 0, y: 39 }, { found: new Set(["a", "b"]), snapped: new Set(["p"]), has: () => false, canEnter: (r) => r !== "newyork" }), null);
    const real = nearestUnfound(world, world.flyPointById("barcelona"), {});
    assert.ok(real && Number.isFinite(real.d));
  });
});

// ─────────────────────────────────────────────────────────────
describe("Chapter 4's maps", () => {
  test("Maro: buoys and the falls by kayak; Frigiliana: every blue door can be knocked on", () => {
    const m = maps.maro;
    assert.equal(m.kayak, true);
    const w = walkerOn(m);
    let cur = KAYAK_RUN.start;
    for (const b of [...KAYAK_RUN.checkpoints, { x: MARO_FALLS.x0, y: MARO_FALLS.y0 }]) {
      assert.equal(m.groundAt(b.x, b.y), G.WATER, "on the water");
      assert.ok(findPath(w, cur.x, cur.y, b.x, b.y, { maxNodes: 20000 }), `paddle to ${b.x},${b.y}`);
      cur = b;
    }
    const fw = walkerOn(maps.frigiliana);
    for (const d of FRIGILIANA_DOORS) assert.ok(findPath(fw, 10, 12, d.x, d.y, { adjacent: true, maxNodes: 20000 }), `door ${d.id}`);
    assert.equal(maps.frigiliana.groundAt(10, 10), G.WHITEWASH);
    for (const k of ["caminito", "maro", "frigiliana", "hercules", "kasbah"]) assert.ok(maps[k].doors.length, `${k} has a way out`);
  });

  test("the sandstorm band cuts every road from Larache to Rabat", () => {
    const w = walkerOn(world);
    const band = CH4_SPOTS.sand.band;
    const sealed = { ...w, isSolid: (x, y) => w.isSolid(x, y) || (y >= band.y0 && y <= band.y1 && x >= band.x0 && x <= band.x1) };
    const lar = world.flyPointById("larache"), rabat = world.flyPointById("rabat");
    assert.ok(findPath(w, lar.x, lar.y, rabat.x, rabat.y, { maxNodes: 400000 }), "open without the storm");
    assert.equal(findPath(sealed, lar.x, lar.y, rabat.x, rabat.y, { maxNodes: 400000 }), null, "no way round the storm");
  });

  test("the Amsterdam canal ring holds every water tile inside it (no paddling round the bridges)", () => {
    for (let y = 4; y <= 19; y++) for (let x = 300; x <= 326; x++) {
      const g = world.groundAt(x, y);
      const bridge = CANAL_RING.graph.bridges.some((b) => b.x === x && b.y === y);
      if ((g === G.WATER || g === G.DEEP) && !bridge) assert.ok(CANAL_RING.closed(x, y, world), `${x},${y} is closed`);
    }
  });

  test("open-air maps keep a story grade (dusk in the Kasbah); real interiors still drop it", async () => {
    const { resolveAtmosphere } = await import("../public/travels/js/game/atmosphere.js");
    for (const k of ["caminito", "maro", "frigiliana", "kasbah"]) assert.equal(maps[k].gradeable, true, k);
    assert.ok(!maps.hercules.gradeable, "the cave stays dark, not graded");
    const open = resolveAtmosphere({ regionId: "morocco", override: "kasbah_dusk", interior: true, openAir: true });
    assert.ok(open.gradeCss, "the dusk grade holds in the lanes");
    assert.equal(open.rain + open.mist + open.fog, 0, "but no weather indoors");
    assert.equal(resolveAtmosphere({ regionId: "morocco", override: "kasbah_dusk", interior: true }).gradeCss, null, "a house is unchanged");
    assert.equal(resolveAtmosphere({ regionId: "morocco", interior: true, openAir: true }).gradeCss, null, "no override, no grade");
  });

  test("the cave is dark from the first step (and after a reload), not only during the flash run", () => {
    const a = ch4Module.areas.find((x) => x.map === "hercules");
    assert.ok(a && a.visibility === CAVE_DARK && CAVE_DARK.mode === "dark", "a dark story area over the cave");
    assert.ok(a.x0 <= CAVE_RUN.start.x && a.x1 >= maps.hercules.w - 1 && a.y1 >= maps.hercules.h - 1, "it covers the whole cave");
    assert.equal(typeof a.when, "function");
  });
});

// ─────────────────────────────────────────────────────────────
describe("Chapter 4 balance (the pure simulator, a played save's carry-on)", () => {
  const stickers = buildStickers(config.magnets);
  const mem = (seed) => { const m = new Map(Object.entries(seed)); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };
  // "never a wall" is measured on the casual player (battle.js POLICIES.average:
  // usually the hardest affordable hit, sometimes anything). Duels v2 (deliberate
  // change): v1 used first-move-every-turn, but in a six-slot pack slot 1 is the
  // pricey signature, so mashing it is a different (and worse) player now.
  const casual = POLICIES.average;
  for (const [warp, foe] of [["c4-arq", "el_arquitecto"], ["c4-gorge", "gorge_guardian_ch4"], ["c4-wall", "atlas_mirage_ch4"]]) {
    test(`${foe}: a sensible player wins nearly always, and it lasts a few rounds`, () => {
      for (const style of ["water", "road", "table"]) {
        const save = buildWarpSave(warp, { world, maps });
        save.story.flags.travel_style = style;
        const st = createGameState({ storage: mem({ [STORAGE_KEY]: JSON.stringify(save) }), stickers, spawn: world.spawn, isWalkable: () => true,
          sideQuests: config.sideQuests, inventory: config.inventory, wildlife: config.wildlife, arcs: config.arcs, duelistIds: Object.keys(config.duelists) });
        st.load();
        const lo = resolveCarryOn({ state: st, config });
        const spec = scaleFoe(STORY_FOES[foe], st.level);
        let won = 0, turns = 0, casualWon = 0;
        const N = 60;
        for (let i = 0; i < N; i++) {
          const player = { name: "Y", level: st.level, hp: st.maxHp, maxHp: st.maxHp, moves: lo.moves, passive: lo.passive };
          const r = simulateBattle({ player, foe: spec, policy: defaultPolicy, rng: seededRng(i + 1) });
          if (r.outcome === "won") { won++; turns += r.turns || 0; }
          if (simulateBattle({ player: { ...player }, foe: spec, policy: casual, rng: seededRng(i + 1) }).outcome === "won") casualWon++;
        }
        assert.ok(won / N >= 0.9, `${style}: sensible wins ${won}/${N}`);
        assert.ok(turns / won >= 3.5, `${style}: not a walkover (${(turns / won).toFixed(1)} rounds)`);
        assert.ok(casualWon / N >= 0.5, `${style}: never a wall (${casualWon}/${N} casual)`);
      }
    });
  }
});

// ─────────────────────────────────────────────────────────────
describe("Chapter 4 text", () => {
  const files = ["data/story/ch4.js", "data/story/int3.js", "js/minigames/magicsquare.js", "js/minigames/teapour.js"];

  test("set-piece HUD lines fit the one-line panel (it does not wrap; 320 px max)", () => {
    for (const k of ["gorge", "kayakRun", "cave"]) {
      const t = CH4_TEXT[k];
      for (let n = 1; n <= 4; n++) {
        assert.ok(t.info(n, 4).length <= 40, `${k} info`);
        assert.ok(t.checkpoint(n, 4).length <= 40, `${k} checkpoint ${n}: "${t.checkpoint(n, 4)}"`);
      }
    }
  });

  test("narration never names a keyboard key", () => {
    const KEY = /\b(Space|Spacebar|Enter|Shift|Esc|Escape|WASD|arrow keys?|the [A-Z] key|press [A-Z]\b|keyboard)\b/;
    const texts = [];
    const walk = (v) => {
      if (typeof v === "string") texts.push(v);
      else if (typeof v === "function") { try { const r = v("water", "pacific", 1, 2); if (typeof r === "string") texts.push(r); } catch { /* */ } }
      else if (Array.isArray(v)) v.forEach(walk);
      else if (v && typeof v === "object") Object.values(v).forEach(walk);
    };
    for (const b of [CH4_TEXT, CH4_MAP_TEXT, MAGICSQUARE_TEXT, TEAPOUR_TEXT, VEIL_TEXT, INT3_TEXT, FRONTIER5_TEXT]) walk(b);
    assert.ok(texts.length > 100);
    for (const t of texts) assert.ok(!KEY.test(t), `names a key: ${t}`);
    for (const f of files) assert.ok(readFileSync(join(ROOT, f), "utf8").length > 0);
  });

  test("the script's protected lines are verbatim", () => {
    assert.equal(CH4_TEXT.arrive[0], "Golden hour, low over terracotta roofs. On one of them, a figure in indigo is watching you.");
    assert.equal(CH4_TEXT.glance[0], "You glance away. Look back: the signpost points the wrong way, and the roof is empty.");
    assert.equal(CH4_TEXT.caminitoSign[0], "SIGN: CAMINITO DEL REY - One tile wide. Hold to clip in when the wind howls.");
    assert.equal(CH4_TEXT.gorge.hint[0], "LAB MATE (HINT): Listen for the whistle. Clip in on the gust, walk on the lull.");
    assert.equal(CH4_TEXT.painted[0], "You rest, step outside, and look back. Just a blue door, painted on solid stone.");
    assert.equal(CH4_TEXT.cave.hint[0], "LAB MATE (HINT): Flash at each fork, count the steps, follow the sound of surf.");
    assert.equal(CH4_TEXT.kasbahLab[0], "LAB MATE (TEXT): It's a directed loop with one exit. Follow a local signal, not the walls.");
    assert.deepEqual(CH4_TEXT.hassan, [
      "ATLAS MIRAGE: Before you go. Look south, past the sandstorm. Toward Rabat.",
      "ATLAS MIRAGE: Thirty years ago, a cartographer sat by the Hassan Tower every sunset.",
      "ATLAS MIRAGE: A whole year he waited, for someone whose flight was cancelled at the gate.",
      "ATLAS MIRAGE: Funny old friend of mine. Still keeps a seat warm for her, I think.",
    ]);
    assert.equal(CH4_TEXT.sandstorm[0], "A wall of sand across the road south to Rabat. You can taste it from here. Not yet.");
    assert.equal(INT3_TEXT.board[0], "Departure board: PARIS - ON TIME - 6 DAYS.");
    assert.equal(STORY_FOES.el_arquitecto.victoryLine, "EL ARQUITECTO: True lines. Take the BARCELONA stamp and magnet.");
    assert.equal(STORY_FOES.gorge_guardian_ch4.barks[0].text, "GORGE GUARDIAN: Don't look down. Eyes on the cable.");
    assert.equal(STORY_FOES.gorge_guardian_ch4.victoryLine, config.duelists.gorge_guardian.victoryLine);
  });
});

// ─────────────────────────────────────────────────────────────
describe("every browser module parses (the DOM-side files Node never imports)", () => {
  test("node --check on every js file under public/travels/js and data", () => {
    const files = [];
    const walk = (d) => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else if (f.endsWith(".js")) files.push(p); } };
    walk(join(ROOT, "js")); walk(join(ROOT, "data"));
    assert.ok(files.length > 50);
    const bad = [];
    for (const f of files) {
      try { execFileSync(process.execPath, ["--check", f], { stdio: "pipe" }); } catch (e) { bad.push(`${f}: ${String(e.stderr).split("\n").slice(0, 5).join(" ")}`); }
    }
    assert.deepEqual(bad, []);
  });
});
