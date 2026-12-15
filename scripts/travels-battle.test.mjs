// Battle maths (public/travels/js/game/battle.js): type chart, every move
// field, statuses, phases, hooks, scaling and full simulated battles.
// Run: node --test scripts/travels-battle.test.mjs
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

import {
  TYPES, typeMultiplier, effectiveness, canonicalType, normalizeMove, createBattle, startEvents,
  resolveTurn, availableMoves, playerLocked, chooseFoeMove, battleOver, battleResult, simulateBattle,
  scaleFoe, easierFoe, registerBattleHook, seededRng, STATUS_TURNS, JETLAG_MUL, BOOST_MUL, GUARD_MUL,
  PIERCE_MUL, CRIT_MUL, BASE_CRIT, MIN_DMG_ME, MIN_DMG_FOE, FOE_MAX_HEALS, REGEN_HP, PASSIVE_MUL,
  PASSIVE_CRIT, FOE_DAZE_MISS, ME_DAZE_MISS, STRUGGLE_INDEX,
  // Duels v2 — the Kit
  MO_START, MO_TURN, MO_MAX, BREATH_INDEX, BREATH_MO, BREATH_MUL, FLUSTER_MUL, FLUSTER_ROUNDS, RANK_AT, WEIGHTS,
  rankOf, atRank, weightOf, weakList, battleView, foeIntent, notesKey, cooldownLeft, linkReady, effectiveCost,
  BEATS_CHART, LINK_TAGS, MAX_COST, MAX_COOLDOWN,
} from "../public/travels/js/game/battle.js";
import { TECHNIQUES, TECH, TECH_KINDS, SNACKS, SLOT_TECHNIQUES, countByKind } from "../public/travels/data/techniques.js";
import { autoPack, foeFears, CARRY_SLOTS } from "../public/travels/js/game/carryon.js";
import { createGameState } from "../public/travels/js/game/state.js";
import config from "../public/travels/data/config.js";
import { STORY_FOES } from "../public/travels/data/story/foes.js";
import { POSTGAME_FOES } from "../public/travels/data/story/postgameFoes.js";
import { FOES } from "../public/travels/data/foes.js";
import { MAGNET_MOVES, QUEST_MOVES } from "../public/travels/data/magnets.js";
import { buildLoadout } from "../public/travels/js/game/combat.js";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "public", "travels");
const BATTLE_SRC = readFileSync(join(ROOT, "js", "game", "battle.js"), "utf8");
const COMBAT_SRC = readFileSync(join(ROOT, "js", "game", "combat.js"), "utf8");

// rng that replays a fixed list (then repeats the last value)
const seq = (...vals) => { let i = 0; return () => vals[Math.min(i++, vals.length - 1)]; };
const MID = () => 0.5; // no crits (0.5 > crit chance), ×1.0 variance, no daze miss

const dummyFoe = (extra = {}) => ({
  id: "dummy", name: "DUMMY", level: 10, maxHp: 500, type: "MIXED",
  moves: [{ id: "poke", label: "POKE", type: "MIXED", power: 0 }], ...extra,
});
const me = (moves, extra = {}) => ({ name: "YOUSSEF", level: 10, hp: 100, maxHp: 100, moves, ...extra });
const hitsOf = (events, who = "player") => events.filter((e) => e.kind === "hit" && e.who === who && !e.counter);
const levelMul = (lv) => 0.9 + Math.min(40, Math.max(1, lv)) * 0.015;

describe("type chart", () => {
  const BEATS = { WAVE: "GRIT", GRIT: "GEAR", GEAR: "WAVE", SPEED: "GRAPH", GRAPH: "DELAY", DELAY: "SPEED" };
  test("9 canonical types", () => {
    assert.deepEqual(TYPES, ["WAVE", "GRIT", "GEAR", "SPEED", "GRAPH", "DELAY", "SOUL", "FATE", "MIXED"]);
  });

  test("full 9×9 matrix (2026 and 2027)", () => {
    for (const year of ["2026", "2027"]) {
      for (const a of TYPES) {
        for (const d of TYPES) {
          let want = 1;
          if (d === "FATE") want = year === "2026" ? 0.67 : 1;
          else if (BEATS[a] === d) want = 1.5;
          else if (BEATS[d] === a) want = 0.67;
          if (a === "SOUL") want = Math.max(1, want);
          assert.equal(typeMultiplier(a, d, { year }), want, `${a}→${d} (${year})`);
        }
      }
    }
  });

  test("triangles: WAVE>GRIT>GEAR>WAVE and SPEED>GRAPH>DELAY>SPEED; cross-triangle neutral", () => {
    assert.equal(typeMultiplier("WAVE", "GRIT"), 1.5);
    assert.equal(typeMultiplier("GRIT", "GEAR"), 1.5);
    assert.equal(typeMultiplier("GEAR", "WAVE"), 1.5);
    assert.equal(typeMultiplier("GRIT", "WAVE"), 0.67);
    assert.equal(typeMultiplier("SPEED", "GRAPH"), 1.5);
    assert.equal(typeMultiplier("GRAPH", "DELAY"), 1.5);
    assert.equal(typeMultiplier("DELAY", "SPEED"), 1.5);
    assert.equal(typeMultiplier("SPEED", "DELAY"), 0.67);
    for (const a of ["WAVE", "GRIT", "GEAR"]) for (const d of ["SPEED", "GRAPH", "DELAY"]) {
      assert.equal(typeMultiplier(a, d), 1);
      assert.equal(typeMultiplier(d, a), 1);
    }
  });

  test("SOUL is never resisted, MIXED defends neutral, FATE resists all in 2026 only", () => {
    for (const d of TYPES) assert.ok(typeMultiplier("SOUL", d, { year: "2026" }) >= 1, `SOUL→${d}`);
    for (const a of TYPES) assert.equal(typeMultiplier(a, "MIXED"), 1, `${a}→MIXED`);
    for (const a of TYPES.filter((t) => t !== "SOUL")) {
      assert.equal(typeMultiplier(a, "FATE", { year: "2026" }), 0.67);
      assert.equal(typeMultiplier(a, "FATE", { year: "2027" }), 1);
    }
    assert.equal(typeMultiplier("WAVE", null), 1, "no defending type = neutral");
  });

  test("effectiveness labels and old flavour aliases", () => {
    assert.equal(effectiveness(1.5), "strong");
    assert.equal(effectiveness(0.67), "weak");
    assert.equal(effectiveness(1), "neutral");
    assert.equal(canonicalType("TIDE"), "WAVE");
    assert.equal(canonicalType("atay"), "SOUL");
    assert.equal(canonicalType("CRIT"), "SPEED");
    assert.equal(canonicalType("GLASS"), "GEAR");
  });
});

describe("canonical move types in content", () => {
  const all = [
    ...Object.values(config.arcMoves),
    ...Object.values(config.orderSynergies).map((s) => s.move),
    ...Object.values(config.duelists).flatMap((d) => d.moves),
    ...Object.values(MAGNET_MOVES), ...Object.values(QUEST_MOVES),
    ...Object.values(FOES).flatMap((f) => [...f.moves, ...(f.phases || []).flatMap((p) => p.moves || [])]),
  ];

  test("every battle move uses one of the 9 types", () => {
    for (const m of all) assert.ok(TYPES.includes(m.type), `${m.id}: ${m.type}`);
    for (const [, t] of COMBAT_SRC.matchAll(/type: '([A-Z]+)'/g)) assert.ok(TYPES.includes(t), `combat.js ${t}`);
  });

  test("the agreed mapping", () => {
    const d = config.duelists;
    const type = (spec, id) => spec.moves.find((m) => m.id === id).type;
    assert.equal(config.arcMoves.fundy_tidebreak.type, "WAVE");
    assert.equal(config.orderSynergies["med>pacific>atlantic"].move.type, "SOUL");
    assert.equal(type(d.gorge_guardian, "gorge_gust"), "SPEED");
    assert.equal(type(d.gorge_guardian, "canyon_echo"), "GRIT");
    assert.equal(type(d.gale_captain, "fundy_squall"), "WAVE");
    assert.equal(type(d.gale_captain, "foghorn"), "GEAR");
    assert.equal(type(d.atlas_mirage, "sirocco"), "GRIT");
    assert.equal(type(d.atlas_mirage, "mirage_veil"), "DELAY");
    assert.equal(type(d.tower_ace, "skyline_glare"), "GEAR");
    assert.deepEqual(
      Object.fromEntries(Object.entries(d).map(([k, v]) => [k, v.type])),
      { tide_warden: "WAVE", gale_captain: "WAVE", gorge_guardian: "GRIT", atlas_mirage: "MIXED", tower_ace: "SPEED", canal_racer: "SPEED" },
    );
  });

  test("every move in config / magnets / combat / foes normalizes cleanly", () => {
    const lo = buildLoadout({ state: {}, config });
    for (const raw of [...all, ...lo.moves]) {
      const m = normalizeMove(raw);
      assert.equal(m.id, raw.id);
      assert.equal(m.label, raw.label);
      assert.ok(TYPES.includes(m.type));
      assert.ok(m.hits >= 1 && m.hits <= 5);
      assert.ok(m.crit >= 0 && m.crit < 1);
      assert.ok(m.power >= 0 && m.heal >= 0);
      for (const e of m.effects) assert.ok(["dazzle", "boost", "pierce", "guard"].includes(e));
      if (raw.effect) assert.ok(m.effects.includes(raw.effect), `${raw.id} keeps its effect`);
      if (raw.pp !== undefined) assert.equal(m.pp, raw.pp);
    }
  });
});

describe("damage roll & move fields", () => {
  test("base roll: power × level × type × variance, crit ×1.5", () => {
    const foe = dummyFoe({ type: "GRIT" });
    const b = createBattle({ player: me([{ id: "w", label: "W", type: "WAVE", power: 20 }]), foe, rng: MID });
    const [h] = hitsOf(resolveTurn(b, 0));
    assert.equal(h.damage, Math.round(20 * levelMul(10) * 1.5));
    assert.equal(h.eff, "strong");
    assert.equal(h.mult, 1.5);
    // crit: first roll < BASE_CRIT
    const c = createBattle({ player: me([{ id: "w", label: "W", type: "MIXED", power: 20 }]), foe: dummyFoe(), rng: seq(0, 0.5) });
    const [hc] = hitsOf(resolveTurn(c, 0));
    assert.equal(hc.crit, true);
    assert.equal(hc.damage, Math.round(20 * levelMul(10) * CRIT_MUL));
    assert.equal(BASE_CRIT, 1 / 16);
  });

  test("minimum damage: 8 for YOUSSEF, 4 for the foe", () => {
    const b = createBattle({
      player: me([{ id: "t", label: "T", type: "MIXED", power: 1 }], { level: 1 }),
      foe: dummyFoe({ level: 1, moves: [{ id: "t", label: "T", type: "MIXED", power: 1 }] }), rng: MID,
    });
    const ev = resolveTurn(b, 0);
    assert.equal(hitsOf(ev, "player")[0].damage, MIN_DMG_ME);
    assert.equal(hitsOf(ev, "foe")[0].damage, MIN_DMG_FOE);
  });

  test("hits up to 5, healFull, heal, drain", () => {
    const b = createBattle({
      player: me([
        { id: "five", label: "FIVE", type: "MIXED", power: 8, hits: 5 },
        { id: "home", label: "HOME", type: "SOUL", healFull: true, pp: 1 },
        { id: "drain", label: "DRAIN", type: "MIXED", power: 30, drain: 0.5 },
      ], { hp: 40 }),
      foe: dummyFoe(), rng: MID,
    });
    assert.equal(hitsOf(resolveTurn(b, 0)).length, 5);
    resolveTurn(b, 1);
    assert.equal(b.player.hp, 100);
    assert.equal(b.player.pp[1], 0);
    b.player.hp = 50;
    const ev = resolveTurn(b, 2);
    const dealt = hitsOf(ev)[0].damage;
    const heal = ev.find((e) => e.kind === "heal" && e.source === "drain");
    assert.equal(heal.amount, Math.round(dealt * 0.5));
  });

  test("fixed, powerRange, escalate, ramp, desperation", () => {
    const moves = [
      { id: "sq", label: "SQ", type: "GRAPH", fixed: 33 },
      { id: "roll", label: "ROLL", type: "MIXED", powerRange: [10, 50] },
      { id: "esc", label: "ESC", type: "MIXED", power: 16, escalate: 8 },
      { id: "ramp", label: "RAMP", type: "MIXED", power: 12, ramp: 6 },
    ];
    const b = createBattle({ player: me(moves), foe: dummyFoe({ type: "DELAY" }), rng: MID });
    assert.equal(hitsOf(resolveTurn(b, 0))[0].damage, 33, "fixed ignores type & level");
    // powerRange: roll 0.99 → power 50, then no crit (0.99), variance ×1.0 (0.5)
    const r = createBattle({ player: me(moves), foe: dummyFoe(), rng: seq(0.99, 0.99, 0.5) });
    assert.equal(hitsOf(resolveTurn(r, 1))[0].damage, Math.round(Math.round(10 + 0.99 * 40) * levelMul(10)));
    const e = createBattle({ player: me(moves), foe: dummyFoe(), rng: MID });
    const d1 = hitsOf(resolveTurn(e, 2))[0].damage;
    const d2 = hitsOf(resolveTurn(e, 0 + 2))[0].damage;
    assert.equal(d1, Math.round(16 * levelMul(10)));
    assert.equal(d2, Math.round(24 * levelMul(10)), "escalate +8 per previous use");
    const p = createBattle({ player: me(moves), foe: dummyFoe(), rng: MID });
    assert.equal(hitsOf(resolveTurn(p, 3))[0].damage, Math.round((12 + 6) * levelMul(10)), "ramp counts rounds");
    const des = createBattle({ player: me([{ id: "bz", label: "BZ", type: "MIXED", power: 18, desperation: true }], { hp: 25 }), foe: dummyFoe(), rng: MID });
    assert.equal(hitsOf(resolveTurn(des, 0))[0].damage, Math.round(Math.round(18 * (1 + 0.75 * 1.5)) * levelMul(10)));
  });

  test("boost ×1.35 (consumed), pierce ×1.2 through guard, guard ×0.5 + counter", () => {
    const b = createBattle({
      player: me([
        { id: "up", label: "UP", type: "MIXED", effect: "boost" },
        { id: "hit", label: "HIT", type: "MIXED", power: 20 },
        { id: "pierce", label: "PIERCE", type: "MIXED", power: 20, effect: "pierce" },
        { id: "wall", label: "WALL", type: "GRIT", effect: "guard", counter: 0.5 },
      ]),
      foe: dummyFoe({ moves: [{ id: "g", label: "G", type: "MIXED", effect: "guard" }] }), rng: MID,
    });
    resolveTurn(b, 0); // boost; foe guards
    assert.equal(b.player.boost, true);
    assert.equal(b.foe.guard, true);
    const ev = resolveTurn(b, 1);
    assert.equal(hitsOf(ev)[0].damage, Math.round(20 * levelMul(10) * BOOST_MUL * GUARD_MUL));
    assert.equal(b.player.boost, false);
    // foe guards again (rotation skips a redundant guard only when already guarding)
    const ev2 = resolveTurn(b, 2);
    const h = hitsOf(ev2)[0];
    assert.ok(ev2.some((e) => e.kind === "status" && e.status === "guard" && e.pierced));
    assert.equal(h.damage, Math.round(20 * levelMul(10) * PIERCE_MUL));
    // counter: the foe hits YOUSSEF's guard, half of what was blocked comes back
    const c = createBattle({
      player: me([{ id: "wall", label: "WALL", type: "GRIT", effect: "guard", counter: 0.5 }]),
      foe: dummyFoe({ moves: [{ id: "slam", label: "SLAM", type: "MIXED", power: 30 }] }), rng: MID,
    });
    const evc = resolveTurn(c, 0);
    const foeHit = hitsOf(evc, "foe")[0];
    const raw = 30 * levelMul(10);
    assert.equal(foeHit.damage, Math.round(raw * GUARD_MUL));
    const back = evc.find((e) => e.kind === "hit" && e.counter);
    assert.ok(back, "counter hit fired");
    assert.equal(back.who, "player");
    assert.equal(back.damage, Math.round((Math.round(raw) - Math.round(raw * GUARD_MUL)) * 0.5));
  });

  test("dazzle with chance, daze miss rates 45% foe / 30% player", () => {
    assert.equal(FOE_DAZE_MISS, 0.45);
    assert.equal(ME_DAZE_MISS, 0.3);
    const flash = { id: "f", label: "F", type: "GEAR", power: 10, effect: "dazzle", chance: 0.35 };
    // effect roll 0.9 ≥ 0.35 → no dazzle
    const no = createBattle({ player: me([flash]), foe: dummyFoe(), rng: seq(0.5, 0.5, 0.9) });
    resolveTurn(no, 0);
    assert.equal(no.foe.dazed, false);
    const yes = createBattle({ player: me([flash]), foe: dummyFoe(), rng: seq(0.5, 0.5, 0.1) });
    resolveTurn(yes, 0);
    assert.equal(yes.foe.dazed, true);
    // dazed foe: roll 0.44 < 0.45 → miss
    const m = createBattle({
      player: me([{ id: "f", label: "F", type: "GEAR", power: 10, effect: "dazzle" }]),
      foe: dummyFoe({ moves: [{ id: "s", label: "S", type: "MIXED", power: 20 }] }), rng: seq(0.5, 0.5, 0.44),
    });
    const ev = resolveTurn(m, 0);
    assert.ok(ev.some((e) => e.kind === "miss" && e.who === "foe"));
    // dazed player: 0.29 → miss, 0.31 → hit
    const p = createBattle({
      player: me([{ id: "s", label: "S", type: "MIXED", power: 20 }]),
      foe: dummyFoe({ moves: [{ id: "f", label: "F", type: "GEAR", power: 0, effect: "dazzle" }] }), rng: seq(0.5, 0.5, 0.29),
    });
    resolveTurn(p, 0);
    assert.equal(p.player.dazed, true);
    assert.ok(resolveTurn(p, 0).some((e) => e.kind === "miss" && e.who === "player"));
  });

  test("priority moves go first; recharge skips the next turn", () => {
    const b = createBattle({
      player: me([{ id: "slow", label: "SLOW", type: "MIXED", power: 10 }]),
      foe: dummyFoe({ moves: [{ id: "quick", label: "QUICK", type: "MIXED", power: 10, priority: true }] }), rng: MID,
    });
    const first = resolveTurn(b, 0).find((e) => e.kind === "use");
    assert.equal(first.who, "foe");
    const r = createBattle({
      player: me([{ id: "big", label: "BIG", type: "GRIT", power: 52, recharge: true }, { id: "x", label: "X", type: "MIXED", power: 5 }]),
      foe: dummyFoe(), rng: MID,
    });
    resolveTurn(r, 0);
    assert.equal(playerLocked(r), "recharge");
    assert.ok(availableMoves(r).every((a) => !a.usable && a.reason === "recharge"));
    const ev = resolveTurn(r, 1);
    assert.ok(ev.some((e) => e.kind === "rest" && e.who === "player"));
    assert.ok(!ev.some((e) => e.kind === "use" && e.who === "player"));
    assert.equal(playerLocked(r), null);
  });

  test("regen {hp, turns}, passive regen, cleanse", () => {
    const b = createBattle({ player: me([{ id: "ferry", label: "F", type: "SOUL", regen: { hp: 15, turns: 3 }, pp: 2 }, { id: "p", label: "P", type: "MIXED", power: 1 }], { hp: 20 }), foe: dummyFoe(), rng: MID });
    resolveTurn(b, 0);
    assert.equal(b.player.hp, 35);
    resolveTurn(b, 1);
    resolveTurn(b, 1);
    assert.equal(b.player.hp, 65);
    assert.equal(b.player.regen, null);
    resolveTurn(b, 1);
    assert.equal(b.player.hp, 65, "regen ended after 3 turns");
    const pr = createBattle({ player: me([{ id: "p", label: "P", type: "MIXED", power: 1 }], { hp: 50, passive: { name: "CALM", kind: "regen" } }), foe: dummyFoe(), rng: MID });
    resolveTurn(pr, 0);
    assert.equal(pr.player.hp, 50 + REGEN_HP);
    const c = createBattle({
      player: me([{ id: "bridge", label: "B", type: "SOUL", cleanse: true, effect: "guard" }]),
      foe: dummyFoe(), rng: MID,
    });
    c.player.dazed = true; c.player.status.jetlag = 2; c.player.status.delayed = 2;
    const ev = resolveTurn(c, 0);
    // delayed queues the pick instead; cleanse lands next turn
    assert.ok(ev.some((e) => e.kind === "queued"));
    resolveTurn(c, 0);
    assert.equal(c.player.dazed, false);
    assert.equal(c.player.status.jetlag, 0);
  });

  test("passives: wave_boost ×1.15 on WAVE only, crit_boost +15%", () => {
    assert.equal(PASSIVE_MUL, 1.15);
    assert.equal(PASSIVE_CRIT, 0.15);
    const wave = { id: "w", label: "W", type: "WAVE", power: 20 };
    const speed = { id: "s", label: "S", type: "SPEED", power: 20 };
    const p = { name: "SALT", kind: "wave_boost" };
    const b = createBattle({ player: me([wave, speed], { passive: p }), foe: dummyFoe(), rng: MID });
    assert.equal(hitsOf(resolveTurn(b, 0))[0].damage, Math.round(20 * levelMul(10) * PASSIVE_MUL));
    assert.equal(hitsOf(resolveTurn(b, 1))[0].damage, Math.round(20 * levelMul(10)));
    // crit_boost: roll 0.2 < 1/16 + 0.15 → crit
    const c = createBattle({ player: me([speed], { passive: { name: "ROAD", kind: "crit_boost" } }), foe: dummyFoe(), rng: seq(0.2, 0.5) });
    assert.equal(hitsOf(resolveTurn(c, 0))[0].crit, true);
  });

  test("PP: spent moves are refused (no turn), struggle when everything is spent", () => {
    const b = createBattle({ player: me([{ id: "h", label: "H", type: "SOUL", heal: 10, pp: 1 }]), foe: dummyFoe(), rng: MID });
    resolveTurn(b, 0);
    const turns = b.turns;
    const ev = resolveTurn(b, 0);
    // the only move is spent → STRUGGLE so nobody is stuck
    assert.ok(ev.some((e) => e.kind === "use" && e.move.id === "struggle"));
    assert.equal(b.turns, turns + 1);
    const two = createBattle({ player: me([{ id: "h", label: "H", type: "SOUL", heal: 10, pp: 1 }, { id: "x", label: "X", type: "MIXED", power: 5 }]), foe: dummyFoe(), rng: MID });
    resolveTurn(two, 0);
    const t2 = two.turns;
    const refused = resolveTurn(two, 0);
    assert.deepEqual(refused.map((e) => e.kind), ["blocked"]);
    assert.equal(refused[0].reason, "pp");
    assert.equal(two.turns, t2, "a refused pick is not a turn");
    assert.equal(STRUGGLE_INDEX, -2);
  });
});

describe("statuses: DELAYED, JET-LAG, RED TAPE", () => {
  test("durations", () => {
    assert.deepEqual(STATUS_TURNS, { delayed: 2, jetlag: 2, redtape: 3 });
  });

  test("JET-LAG: attacks −25% for 2 turns", () => {
    assert.equal(JETLAG_MUL, 0.75);
    const b = createBattle({
      player: me([{ id: "s", label: "S", type: "MIXED", power: 20 }]),
      foe: dummyFoe({ moves: [{ id: "lag", label: "LAG", type: "DELAY", power: 0, inflict: "jetlag" }] }), rng: MID,
    });
    const full = Math.round(20 * levelMul(10));
    const ev1 = resolveTurn(b, 0); // player hits, then foe inflicts jet-lag
    assert.equal(hitsOf(ev1)[0].damage, full);
    assert.ok(ev1.some((e) => e.kind === "status" && e.status === "jetlag" && e.on && e.who === "player"));
    assert.equal(b.player.status.jetlag, 1, "ticked once at end of round");
    assert.equal(hitsOf(resolveTurn(b, 0))[0].damage, Math.round(20 * levelMul(10) * JETLAG_MUL));
  });

  test("RED TAPE: same move twice in a row is refused for 3 turns", () => {
    const b = createBattle({
      player: me([{ id: "a", label: "A", type: "MIXED", power: 5 }, { id: "b", label: "B", type: "MIXED", power: 5 }]),
      foe: dummyFoe({ moves: [{ id: "tape", label: "TAPE", type: "GRAPH", power: 0, inflict: "redtape" }] }), rng: MID,
    });
    resolveTurn(b, 0);
    assert.ok(b.player.status.redtape > 0);
    assert.equal(availableMoves(b)[0].reason, "redtape");
    assert.equal(availableMoves(b)[1].usable, true);
    const ev = resolveTurn(b, 0);
    assert.deepEqual(ev.map((e) => e.kind), ["blocked"]);
    assert.equal(ev[0].reason, "redtape");
    resolveTurn(b, 1);
    assert.equal(availableMoves(b)[1].reason, "redtape");
    assert.equal(availableMoves(b)[0].usable, true);
  });

  test("DELAYED: the pick lands one turn late, then a catch-up turn", () => {
    const b = createBattle({
      player: me([{ id: "a", label: "A", type: "MIXED", power: 10 }, { id: "b", label: "B", type: "MIXED", power: 10 }]),
      foe: dummyFoe(), rng: MID,
    });
    b.player.status.delayed = 2;
    const t1 = resolveTurn(b, 0);
    assert.ok(t1.some((e) => e.kind === "queued" && e.move.id === "a"));
    assert.ok(!t1.some((e) => e.kind === "use" && e.who === "player"));
    const t2 = resolveTurn(b, 1);
    assert.equal(t2.find((e) => e.kind === "use" && e.who === "player").move.id, "a");
    assert.ok(t2.some((e) => e.kind === "queued" && e.move.id === "b"));
    assert.equal(b.player.status.delayed, 0);
    assert.equal(playerLocked(b), "queued", "B lands next turn without a pick");
    const t3 = resolveTurn(b, -1);
    assert.equal(t3.find((e) => e.kind === "use" && e.who === "player").move.id, "b");
    assert.equal(playerLocked(b), null);
  });

  test("foes suffer statuses too (inflict on a foe)", () => {
    const b = createBattle({
      player: me([{ id: "hold", label: "HOLD", type: "DELAY", power: 8, inflict: "delayed" }]),
      foe: dummyFoe({ moves: [{ id: "s", label: "S", type: "MIXED", power: 10 }] }), rng: MID,
    });
    const ev = resolveTurn(b, 0);
    assert.ok(ev.some((e) => e.kind === "queued" && e.who === "foe"));
    assert.ok(!hitsOf(ev, "foe").length);
  });

  test("inflictChance rolls", () => {
    const m = { id: "x", label: "X", type: "DELAY", power: 0, inflict: "jetlag", inflictChance: 0.3 };
    const no = createBattle({ player: me([m]), foe: dummyFoe(), rng: seq(0.9) });
    resolveTurn(no, 0);
    assert.equal(no.foe.status.jetlag, 0);
    const yes = createBattle({ player: me([m]), foe: dummyFoe(), rng: seq(0.1) });
    resolveTurn(yes, 0);
    assert.ok(yes.foe.status.jetlag > 0);
  });
});

describe("foe AI", () => {
  test("heals when low, at most FOE_MAX_HEALS times", () => {
    assert.equal(FOE_MAX_HEALS, 2);
    const b = createBattle({
      player: me([{ id: "p", label: "P", type: "MIXED", power: 1 }]),
      foe: dummyFoe({ maxHp: 100, moves: [{ id: "s", label: "S", type: "MIXED", power: 5 }, { id: "h", label: "H", type: "SOUL", heal: 5 }] }), rng: MID,
    });
    let heals = 0;
    for (let k = 0; k < 8; k++) {
      b.foe.hp = 20;
      if (b.foe.moves[chooseFoeMove(b)].id === "h") heals++;
    }
    assert.equal(heals, FOE_MAX_HEALS);
  });

  test("respects red tape", () => {
    const b = createBattle({
      player: me([{ id: "p", label: "P", type: "MIXED", power: 1 }]),
      foe: dummyFoe({ moves: [{ id: "a", label: "A", type: "MIXED", power: 30 }, { id: "b", label: "B", type: "MIXED", power: 5 }] }), rng: MID,
    });
    b.foe.status.redtape = 2;
    b.foe.lastMove = 0;
    b.player.hp = 1; // would normally go for the strongest finisher
    assert.equal(chooseFoeMove(b), 1);
  });
});

describe("steal: boost (POLARITY FLIP)", () => {
  const flip = { id: "flip", label: "POLARITY FLIP", type: "GEAR", power: 0, steal: "boost" };
  test("normalizeMove keeps only steal: 'boost'", () => {
    assert.equal(normalizeMove(flip).steal, "boost");
    assert.equal(normalizeMove({ ...flip, steal: "hp" }).steal, null);
  });
  test("moves a boost from the target to the user", () => {
    const b = createBattle({
      player: me([{ id: "pump", label: "PUMP", type: "GRAPH", effect: "boost" }]),
      foe: dummyFoe({ moves: [flip] }), rng: MID,
    });
    const ev = resolveTurn(b, 0);
    assert.equal(b.player.boost, false, "player's boost was taken");
    assert.equal(b.foe.boost, true, "and the foe holds it now");
    assert.ok(ev.some((e) => e.kind === "effect" && e.who === "foe" && e.effect === "boost" && e.stolen));
  });
  test("does nothing against an unboosted target, and the foe prefers it when you boost", () => {
    const b = createBattle({
      player: me([{ id: "p", label: "P", type: "MIXED", power: 1 }]),
      foe: dummyFoe({ moves: [{ id: "a", label: "A", type: "GEAR", power: 10 }, flip] }), rng: MID,
    });
    assert.equal(chooseFoeMove(b), 0, "no boost to steal: attack");
    b.player.boost = true;
    assert.equal(chooseFoeMove(b), 1, "boost on the table: flip it");
  });
});

describe("multi-phase foes & hooks", () => {
  test("Team Layover: phase 2 at 50% swaps name, type and moves", () => {
    const spec = FOES.layover_grunts;
    const b = createBattle({ player: me([{ id: "big", label: "BIG", type: "GRAPH", fixed: 70 }]), foe: spec, rng: MID });
    assert.equal(b.foe.type, "DELAY");
    const ev = resolveTurn(b, 0);
    const ph = ev.find((e) => e.kind === "phase");
    assert.ok(ph, "phase event");
    assert.equal(ph.name, "CARRY-ON");
    assert.equal(ph.type, "SPEED");
    assert.equal(ph.line, "CARRY-ON: HONK.");
    assert.ok(ev.some((e) => e.kind === "line" && e.text === "DEE: Carry-On, show him the sizer!"), "phaseLines");
    assert.equal(b.foe.type, "SPEED");
    assert.ok(b.foe.moves.some((m) => m.id === "honk"));
    // never twice
    assert.equal(resolveTurn(b, 0).filter((e) => e.kind === "phase").length, 0);
  });

  test("Team Layover phase 1 moves inflict DELAYED and RED TAPE; lines match the brief", () => {
    const spec = FOES.layover_grunts;
    assert.ok(spec.moves.some((m) => m.label === "HOLD MUSIC" && m.inflict === "delayed"));
    assert.ok(spec.moves.some((m) => m.label === "RED TAPE" && m.inflict === "redtape"));
    // ruling 6: the original "Now boarding" motto, never the borrowed one
    assert.deepEqual(spec.introLines, ["DEE: Now boarding: none of your luggage.", "LAY: Please proceed to Carousel Zero. Indefinitely."]);
    assert.equal(spec.afterDefeat, "LAY: We don't even HAVE a Terminal B!");
    assert.ok(!JSON.stringify(spec).match(/prepare for trouble|double-booking|agaaain/i));
    for (const k of ["id", "name", "title", "type", "level", "maxHp", "xp", "intro", "victoryLine", "defeatLine", "rematchLine", "moves"]) {
      assert.ok(spec[k] !== undefined && FOES.route_backpacker[k] !== undefined, k);
    }
    assert.equal(FOES.route_backpacker.type, "GRIT");
    assert.deepEqual(FOES.route_backpacker.scale, { min: 5, max: 18, offset: -1 });
  });

  test("registered hooks: onStart / onTurnStart / beforeFoeMove / afterMove / onPhase / onEnd", () => {
    const seen = [];
    registerBattleHook("test_all", {
      onStart: ({ emit }) => { seen.push("start"); emit({ kind: "line", text: "hello" }); },
      onTurnStart: () => seen.push("turn"),
      beforeFoeMove: () => seen.push("foe"),
      afterMove: ({ who }) => seen.push(`after:${who}`),
      onPhase: () => seen.push("phase"),
      onEnd: ({ outcome }) => seen.push(`end:${outcome}`),
    });
    const b = createBattle({
      player: me([{ id: "big", label: "BIG", type: "GRAPH", fixed: 30 }]),
      foe: dummyFoe({ maxHp: 50, hooks: "test_all", phases: [{ at: 0.5, line: "half!" }] }), rng: MID,
    });
    // v2: startEvents also commits the round-1 intent (UI telegraph)
    const s = startEvents(b);
    assert.equal(s.at(-1).kind, "intent");
    assert.deepEqual(s.filter((e) => e.kind !== "intent"), [{ kind: "line", text: "hello" }]);
    resolveTurn(b, 0);
    resolveTurn(b, 0);
    assert.deepEqual(seen, ["start", "turn", "after:player", "phase", "foe", "after:foe", "turn", "after:player", "end:won"]);
    assert.equal(battleOver(b), "won");
  });

  test("a throwing hook never breaks the battle", () => {
    registerBattleHook("test_throw", { onTurnStart: () => { throw new Error("boom"); } });
    const b = createBattle({ player: me([{ id: "p", label: "P", type: "MIXED", power: 5 }]), foe: dummyFoe({ hooks: ["test_throw"] }), rng: MID });
    assert.doesNotThrow(() => resolveTurn(b, 0));
  });

  test("countdown: the named move fires on the Nth foe turn", () => {
    const b = createBattle({
      player: me([{ id: "p", label: "P", type: "MIXED", power: 1 }]),
      foe: dummyFoe({
        countdown: { turns: 3, move: "boom", line: "3… 2… 1…" },
        moves: [{ id: "tick", label: "TICK", type: "MIXED", power: 1 }, { id: "boom", label: "BOOM", type: "MIXED", power: 40 }],
      }),
      rng: MID,
    });
    const used = [];
    for (let k = 0; k < 3; k++) used.push(resolveTurn(b, 0).find((e) => e.kind === "use" && e.who === "foe").move.id);
    assert.equal(used[2], "boom");
  });

  test("copyLoadout: the foe mirrors YOUSSEF's moves at half power", () => {
    const moves = [{ id: "a", label: "A", type: "WAVE", power: 30 }, { id: "h", label: "H", type: "SOUL", heal: 20 }];
    const b = createBattle({ player: me(moves), foe: dummyFoe({ copyLoadout: { factor: 0.5 } }), rng: MID });
    assert.deepEqual(b.foe.moves.map((m) => [m.label, m.type, m.power, m.heal]), [["A", "WAVE", 15, 0], ["H", "SOUL", 0, 10]]);
  });

  test("rememberOpener reads memory.opener; result records opener + typeUsage", () => {
    const b = createBattle({
      player: me([{ id: "w", label: "W", type: "WAVE", power: 10 }, { id: "g", label: "G", type: "GEAR", power: 10 }]),
      foe: dummyFoe({ rememberOpener: true }), rng: MID, memory: { opener: "cox_bay_swell" },
    });
    const s = startEvents(b).filter((e) => e.kind !== "intent");
    assert.equal(s.length, 1);
    assert.match(s[0].text, /COX BAY SWELL/);
    resolveTurn(b, 1);
    resolveTurn(b, 0);
    resolveTurn(b, 1);
    const r = battleResult(b);
    assert.equal(r.opener, "g");
    assert.deepEqual(r.typeUsage, { GEAR: 2, WAVE: 1 });
    assert.equal(r.turns, 3);
    // no memory → silent
    assert.deepEqual(startEvents(createBattle({ player: me([]), foe: dummyFoe({ rememberOpener: true }), rng: MID })).filter((e) => e.kind !== "intent"), []);
  });
});

describe("scaling", () => {
  test("scaleFoe clamps to scale.min/max with offset, ~4% HP per level", () => {
    const spec = FOES.route_backpacker;
    assert.equal(scaleFoe(spec, 1).level, 5);
    assert.equal(scaleFoe(spec, 12).level, 11);
    assert.equal(scaleFoe(spec, 40).level, 18);
    assert.equal(scaleFoe(spec, 12).maxHp, Math.round(70 * (1 + 0.04 * 5)));
    assert.equal(scaleFoe(spec, 1).maxHp, 70, "never shrinks below base");
    assert.equal(scaleFoe(config.duelists.tide_warden, 30), config.duelists.tide_warden, "no scale → unchanged");
  });

  test("easierFoe: −3 levels, ×0.75 HP", () => {
    const e = easierFoe(config.duelists.tide_warden);
    assert.equal(e.level, config.duelists.tide_warden.level - 3);
    assert.equal(e.maxHp, Math.round(config.duelists.tide_warden.maxHp * 0.75));
    assert.equal(e.easier, true);
  });
});

describe("simulated battles", () => {
  const lo = buildLoadout({ state: {}, config });
  const player = { name: "YOUSSEF", level: 12, hp: 100, maxHp: 100, moves: lo.moves, passive: lo.passive };
  // story foes are balanced for the level Youssef meets them at
  // (scripts/travels-story.test.mjs), not for a generic level 12; the postgame's
  // for the end of the story (scripts/travels-balance.test.mjs)
  const specs = { ...config.duelists, ...Object.fromEntries(Object.entries(FOES).filter(([id]) => !STORY_FOES[id] && !POSTGAME_FOES[id])) };

  for (const [id, spec] of Object.entries(specs)) {
    test(`a level-12 YOUSSEF can beat ${id} within 15 turns`, () => {
      let wins = 0;
      const N = 40;
      for (let k = 1; k <= N; k++) {
        const r = simulateBattle({ player, foe: scaleFoe(spec, 12), rng: seededRng(k), maxTurns: 15 });
        if (r.outcome === "won") { wins++; assert.ok(r.turns <= 15); }
      }
      assert.ok(wins / N >= 0.5, `${id}: won ${wins}/${N}`);
      const one = simulateBattle({ player, foe: scaleFoe(spec, 12), rng: seededRng(7), maxTurns: 15 });
      assert.ok(["won", "lost", "timeout"].includes(one.outcome));
      assert.ok(one.events.length > 0);
    });
  }

  test("seeded battles replay exactly", () => {
    const a = simulateBattle({ player, foe: FOES.layover_grunts, rng: seededRng(42) });
    const b = simulateBattle({ player, foe: FOES.layover_grunts, rng: seededRng(42) });
    assert.deepEqual(a.events.map((e) => [e.kind, e.damage, e.hp]), b.events.map((e) => [e.kind, e.damage, e.hp]));
  });

  test("RIVAL FATE-type foes are tough in 2026, fair in 2027", () => {
    const fate = { id: "fate", name: "FATE", type: "FATE", level: 26, maxHp: 140, moves: [{ id: "snap", label: "SNAP", type: "FATE", power: 22 }] };
    const hit = { id: "h", label: "H", type: "WAVE", power: 30 };
    const y26 = createBattle({ player: me([hit]), foe: fate, rng: MID, year: "2026" });
    const y27 = createBattle({ player: me([hit]), foe: fate, rng: MID, year: "2027" });
    assert.ok(hitsOf(resolveTurn(y26, 0))[0].damage < hitsOf(resolveTurn(y27, 0))[0].damage);
  });
});

describe("battle.js stays pure", () => {
  test("no DOM, storage, innerHTML or Math.random calls", () => {
    const code = BATTLE_SRC.replace(/\/\/.*$/gm, "");
    assert.doesNotMatch(code, /\b(document|window|localStorage|sessionStorage|navigator)\b/);
    assert.doesNotMatch(code, /innerHTML|outerHTML|insertAdjacentHTML/);
    assert.doesNotMatch(code, /Math\.random\(\)/, "randomness is injected (default reference only)");
    assert.doesNotMatch(code, /^import /m, "no imports: loads anywhere");
  });

  test("duel.js drives battles through battle.js", () => {
    const DUEL = readFileSync(join(ROOT, "js", "ui", "duel.js"), "utf8");
    assert.match(DUEL, /from '\.\.\/game\/battle\.js'/);
    assert.match(DUEL, /resolveTurn\(b, i\)/);
    assert.match(DUEL, /rng = Math\.random, memory = \{\}, year = '2026'/);
    assert.match(DUEL, /EFF_HINT = \{ strong: '▲ STRONG', weak: '▼ WEAK'(, decoy: '✕ DECOY', sees: '◎ SEES TRUE')? \}/); // Ch 4: MIRAGE VEIL hints
    for (const k of ["DELAYED", "JET-LAG", "RED TAPE"]) assert.ok(DUEL.includes(`'${k}'`), k);
  });
});

// ─────────────────────────────────────────────────────────────
// Duels v2 — the Kit: momentum, cooldowns, intents, composure, links, ranks,
// the duel screen's view, the catalog, foe-aware packing and the save fields.
describe("Duels v2: momentum and CATCH BREATH", () => {
  const jab = { id: "jab", label: "JAB", type: "MIXED", power: 10, cost: 0 };
  const big = { id: "haymaker", label: "HAYMAKER", type: "MIXED", power: 30, cost: 6 };
  test("starts at 3, +2 a round, a pick it can't afford is refused (not a turn)", () => {
    const b = createBattle({ player: me([jab, big]), foe: dummyFoe(), rng: MID });
    startEvents(b);
    assert.equal(b.player.mo, MO_START);
    let ev = resolveTurn(b, 1);
    assert.deepEqual(ev.map((e) => e.kind), ["blocked"]);
    assert.equal(ev[0].reason, "mo");
    assert.equal(b.turns, 0);
    ev = resolveTurn(b, 0);
    const mo = ev.filter((e) => e.kind === "momentum");
    assert.deepEqual(mo.map((e) => e.reason), ["turn"], "a free jab spends nothing");
    assert.equal(b.player.mo, MO_START + MO_TURN);
  });
  test("CATCH BREATH: +3 on top of the round's +2, capped at 10; the round's hits land ×0.75", () => {
    const foe = dummyFoe({ moves: [{ id: "shove", label: "SHOVE", type: "MIXED", power: 20 }] });
    const b = createBattle({ player: me([jab, big], { hp: 500, maxHp: 500 }), foe, rng: MID });
    startEvents(b);
    const plain = hitsOf(resolveTurn(b, 0), "foe")[0].damage;
    const ev = resolveTurn(b, BREATH_INDEX);
    assert.ok(ev.some((e) => e.kind === "effect" && e.effect === "breath"));
    assert.ok(ev.some((e) => e.kind === "momentum" && e.reason === "breath" && e.delta === BREATH_MO));
    assert.equal(b.player.mo, Math.min(MO_MAX, MO_START + MO_TURN + BREATH_MO + MO_TURN));
    const soft = hitsOf(ev, "foe")[0].damage;
    assert.ok(Math.abs(soft - plain * BREATH_MUL) <= 1, `${soft} ≈ ${plain} × ${BREATH_MUL}`);
    // now the haymaker is affordable: spent when picked
    const spend = resolveTurn(b, 1).find((e) => e.kind === "momentum" && e.reason === "spend");
    assert.equal(spend.delta, -6);
    assert.equal(battleResult(b).breaths, 1);
  });
  test("everything unaffordable → a breath, never a stuck turn", () => {
    const b = createBattle({ player: me([big]), foe: dummyFoe(), rng: MID });
    startEvents(b);
    const ev = resolveTurn(b, 0);
    assert.ok(ev.some((e) => e.kind === "use" && e.index === BREATH_INDEX));
    assert.equal(b.turns, 1);
  });
});

describe("Duels v2: cooldowns", () => {
  test("a slot rests `cooldown` turns after use and says when it is back", () => {
    const rest = { id: "rester", label: "RESTER", type: "MIXED", power: 10, cooldown: 2 };
    const jab = { id: "jab", label: "JAB", type: "MIXED", power: 10 };
    const b = createBattle({ player: me([rest, jab]), foe: dummyFoe(), rng: MID });
    startEvents(b);
    const ev = resolveTurn(b, 0);
    assert.ok(ev.some((e) => e.kind === "cooldown" && e.index === 0 && e.left === 2));
    assert.equal(cooldownLeft(b, 0), 2);
    assert.equal(resolveTurn(b, 0)[0].reason, "cooldown");
    resolveTurn(b, 1);
    assert.equal(cooldownLeft(b, 0), 1);
    const back = resolveTurn(b, 1);
    assert.ok(back.some((e) => e.kind === "cooldown" && e.index === 0 && e.left === 0));
    assert.ok(resolveTurn(b, 0).some((e) => e.kind === "use" && e.index === 0));
  });
});

describe("Duels v2: intents", () => {
  const moves = [
    { id: "poke", type: "GRIT", power: 8 },
    { id: "slam", type: "GRIT", power: 30 },
    { id: "patch", type: "GRIT", heal: 20 },
    { id: "brace", type: "GRIT", effect: "guard" },
    { id: "wind_up", type: "GRIT", effect: "boost" },
    { id: "trip", type: "DELAY", power: 6, inflict: "delayed" },
    { id: "tagged", type: "GRIT", power: 8, weight: "CHARGE" },
  ];
  test("weightOf: LIGHT / HEAVY / HEAL / GUARD / CHARGE / HEX, and spec overrides", () => {
    assert.deepEqual(moves.map((m) => weightOf(m, moves)), ["LIGHT", "HEAVY", "HEAL", "GUARD", "CHARGE", "HEX", "CHARGE"]);
    for (const w of moves.map((m) => weightOf(m, moves))) assert.ok(WEIGHTS.includes(w));
  });
  test("the foe commits before the pick and then does exactly that", () => {
    const foe = dummyFoe({ type: "GRIT", moves: moves.slice(0, 6), maxHp: 2000 });
    const b = createBattle({ player: me([{ id: "jab", type: "MIXED", power: 6 }], { hp: 999, maxHp: 999 }), foe, rng: seededRng(7) });
    const first = startEvents(b).filter((e) => e.kind === "intent");
    assert.equal(first.length, 1);
    assert.ok(WEIGHTS.includes(first[0].weight));
    let committed = foeIntent(b), seen = new Set();
    for (let r = 0; r < 12; r++) {
      const ev = resolveTurn(b, 0);
      const used = ev.find((e) => e.kind === "use" && e.who === "foe");
      assert.equal(used.move.id, committed.move.id, `round ${r + 1}: did what it said`);
      seen.add(committed.weight);
      const next = ev.filter((e) => e.kind === "intent");
      assert.equal(next.length, 1, "one intent at every round end");
      committed = foeIntent(b);
      assert.equal(next[0].move.id, committed.move.id);
    }
    assert.ok(seen.size >= 3, `a mixed plan: ${[...seen]}`);
  });
});

describe("Duels v2: composure, weaknesses and the break", () => {
  const splash = { id: "splash", label: "SPLASH", type: "WAVE", power: 10, hits: 2 };
  const jab = { id: "jab", label: "JAB", type: "MIXED", power: 10 };
  const foe = () => dummyFoe({ id: "rock", type: "GRIT", composure: 2, weak: ["WAVE", "GEAR"], weakWhy: { GEAR: "He stops for photos." },
    moves: [{ id: "shove", label: "SHOVE", type: "GRIT", power: 10 }] });
  test("weakList: spec.weak, else the type that beats it on the chart", () => {
    assert.deepEqual(weakList({ type: "GRIT" }), ["WAVE"]);
    assert.deepEqual(weakList({ type: "SPEED", weak: ["delay", "gear", "nope"] }), ["DELAY", "GEAR"]);
    for (const [atk, def] of Object.entries(BEATS_CHART)) assert.ok(weakList({ type: def }).includes(atk));
  });
  test("weak hits take pips, reveal the weakness and earn one pip of momentum; 0 pips → FLUSTERED, its action is lost", () => {
    const b = createBattle({ player: me([splash, jab]), foe: foe(), rng: MID });
    startEvents(b);
    assert.equal(b.foe.comp, 2);
    const ev = resolveTurn(b, 0);
    assert.deepEqual(ev.filter((e) => e.kind === "composure").map((e) => e.value), [1, 0]);
    assert.deepEqual(ev.filter((e) => e.kind === "reveal").map((e) => [e.type, e.by]), [["WAVE", "hit"]]);
    assert.equal(ev.filter((e) => e.kind === "momentum" && e.reason === "weak").length, 1, "once a turn");
    const brk = ev.find((e) => e.kind === "break");
    assert.equal(brk.turns, FLUSTER_ROUNDS);
    assert.ok(ev.some((e) => e.kind === "rest" && e.who === "foe" && e.reason === "flustered"));
    assert.ok(!ev.some((e) => e.kind === "use" && e.who === "foe"));
    // the next round still takes ×1.5, then composure refills
    const before = hitsOf(resolveTurn(createBattle({ player: me([jab]), foe: foe(), rng: MID }), 0))[0].damage;
    const ev2 = resolveTurn(b, 1);
    assert.equal(hitsOf(ev2)[0].damage, Math.round(10 * levelMul(10) * FLUSTER_MUL), `×1.5 (a plain jab: ${before})`);
    assert.ok(ev2.some((e) => e.kind === "composure" && e.refill && e.value === 2));
    assert.equal(battleResult(b).breaks, 1);
    assert.deepEqual(battleResult(b).revealed, { rock: ["WAVE"] });
  });
  test("battleView: the duel screen's one read (hidden weaknesses stay hidden, a surprise says why)", () => {
    const b = createBattle({ player: me([splash, jab]), foe: { ...foe(), revealed: ["GEAR"] }, rng: MID });
    startEvents(b);
    const v = battleView(b);
    assert.deepEqual(Object.keys(v).sort(), ["breath", "foe", "lucid", "over", "player", "round", "slots"]);
    assert.equal(v.player.mo, MO_START);
    assert.equal(v.player.moMax, MO_MAX);
    assert.equal(v.breath.index, BREATH_INDEX);
    assert.equal(v.slots.length, 2);
    for (const k of ["cost", "cooldownLeft", "linkReady", "rank", "weak", "usable"]) assert.ok(k in v.slots[0], k);
    assert.deepEqual(v.foe.weak, [{ type: "WAVE", revealed: false, why: null }, { type: "GEAR", revealed: true, why: "He stops for photos." }]);
    assert.equal(v.foe.composure, 2);
    assert.equal(v.foe.composureMax, 2);
    assert.ok(WEIGHTS.includes(v.foe.intent.weight));
  });
  test("notesKey: a rematch reads its original's notes", () => {
    assert.equal(notesKey({ id: "pg_tide_warden", notesOf: "tide_warden_ch1" }), "tide_warden_ch1");
    assert.equal(notesKey({ id: "magnetist" }), "magnetist");
  });
  test("every foe has composure and a weak list; Keepers and bosses carry a surprise with its reason", () => {
    const all = [["story", STORY_FOES], ["foes", FOES], ["duelists", config.duelists], ["postgame", POSTGAME_FOES]];
    let surprises = 0;
    for (const [src, table] of all) {
      for (const [id, f] of Object.entries(table)) {
        if (!f || !Array.isArray(f.moves)) continue;
        assert.ok(Number.isInteger(f.composure) && f.composure >= 1 && f.composure <= 9, `${src}/${id}: composure ${f.composure}`);
        assert.ok(Array.isArray(f.weak) && f.weak.length >= 1, `${src}/${id}: weak list`);
        assert.deepEqual(weakList(f), f.weak.map(canonicalType), `${src}/${id}: weak types are canonical`);
        const why = Object.keys(f.weakWhy || {});
        if (f.composure >= 4) assert.ok(why.length >= 1, `${src}/${id}: a Keeper / boss surprise`);
        for (const t of why) {
          assert.ok(f.weak.includes(t), `${src}/${id}: ${t} is on the weak list`);
          assert.notEqual(BEATS_CHART[t], canonicalType(f.type), `${src}/${id}: ${t} is a surprise, not the chart`);
          surprises++;
        }
      }
    }
    assert.ok(surprises >= 20, `${surprises} surprises`);
  });
});

describe("Duels v2: links and ranks", () => {
  test("a LINK lights after its match: cheaper, harder, and says so", () => {
    const setup = { id: "setup", label: "SETUP", type: "GRIT", power: 10 };
    const fin = { id: "fin", label: "FINISHER", type: "MIXED", power: 20, cost: 4, link: { after: "GRIT", bonus: { cost: -4, power: 0.5 } } };
    const b = createBattle({ player: me([setup, fin], { mo: 0 }), foe: dummyFoe(), rng: MID });
    startEvents(b);
    assert.equal(linkReady(b, 1), false);
    assert.equal(effectiveCost(b, 1), 4);
    resolveTurn(b, 0);
    assert.equal(linkReady(b, 1), true);
    assert.equal(effectiveCost(b, 1), 0);
    const ev = resolveTurn(b, 1);
    assert.ok(ev.some((e) => e.kind === "link" && e.after === "GRIT"));
    assert.ok(!ev.some((e) => e.kind === "momentum" && e.reason === "spend"));
    assert.equal(hitsOf(ev)[0].damage, Math.round(20 * 1.5 * levelMul(10)));
    assert.equal(linkReady(b, 1), false, "the finisher isn't GRIT: the link is spent");
  });
  test("every catalog link names a type, a tag or a technique", () => {
    for (const t of TECHNIQUES.filter((x) => x.link)) {
      const a = t.link.after;
      assert.ok(TYPES.includes(a) || LINK_TAGS.includes(a) || TECH[a], `${t.id}: link after ${a}`);
      assert.ok(normalizeMove(t).link, `${t.id}: the link normalizes`);
    }
  });
  test("ranks: II at 8 uses, III at 20, merged over the base", () => {
    assert.deepEqual(RANK_AT, [0, 8, 20]);
    assert.deepEqual([0, 7, 8, 19, 20, 999].map(rankOf), [1, 1, 2, 2, 3, 3]);
    const raw = { id: "t", type: "WAVE", power: 10, cost: 2, ranks: [null, { power: 14 }, { cost: 1 }] };
    assert.deepEqual([1, 2, 3].map((r) => [atRank(raw, r).power, atRank(raw, r).cost, atRank(raw, r).rank]), [[10, 2, 1], [14, 2, 2], [14, 1, 3]]);
    assert.equal(normalizeMove({ ...raw, uses: 20 }).rank, 3);
    assert.equal(normalizeMove({ ...raw, uses: 20 }).cost, 1);
    const ranked = TECHNIQUES.filter((t) => Array.isArray(t.ranks));
    assert.ok(ranked.length >= SLOT_TECHNIQUES.length * 0.8, `${ranked.length} techniques rank up`);
    for (const t of ranked) assert.equal(normalizeMove({ ...t, uses: 20 }).rank, 3, t.id);
  });
  test("battleResult counts this battle's uses by technique (never STRUGGLE or a breath)", () => {
    const jab = { id: "jab", label: "JAB", type: "MIXED", power: 10 };
    const b = createBattle({ player: me([jab]), foe: dummyFoe(), rng: MID });
    startEvents(b);
    resolveTurn(b, 0); resolveTurn(b, BREATH_INDEX); resolveTurn(b, 0);
    assert.deepEqual(battleResult(b).uses, { jab: 2 });
  });
});

describe("Duels v2: the catalog (data/techniques.js)", () => {
  test("unique ids, a known source for each, sane costs and cooldowns, every one normalizes", () => {
    assert.ok(TECHNIQUES.length >= 70, `${TECHNIQUES.length} techniques`);
    assert.equal(new Set(TECHNIQUES.map((t) => t.id)).size, TECHNIQUES.length);
    for (const t of TECHNIQUES) {
      assert.ok(TECH_KINDS.includes(t.source?.kind), `${t.id}: source ${t.source?.kind}`);
      assert.ok(t.source.hint, `${t.id}: the Kit says where it comes from`);
      const m = normalizeMove(t);
      assert.ok(m.cost >= 0 && m.cost <= MAX_COST && m.cooldown >= 0 && m.cooldown <= MAX_COOLDOWN, t.id);
      assert.ok(TYPES.includes(m.type), `${t.id}: ${m.type}`);
    }
    const counts = countByKind();
    assert.equal(Object.values(counts).reduce((a, n) => a + n, 0), TECHNIQUES.filter((t) => !t.builtin).length);
    for (const k of TECH_KINDS) assert.ok(counts[k] >= 3, `${k}: ${counts[k]}`);
    assert.ok(SLOT_TECHNIQUES.filter((t) => !t.cost && t.power > 0).length >= 3, "free attacks for the pack rule");
  });
  test("snacks carry their PP and no cost", () => {
    assert.ok(SNACKS.length >= 3);
    for (const s of SNACKS) {
      assert.ok(s.pp >= 1 && s.pp <= 3, `${s.id}: pp ${s.pp}`);
      assert.ok(!s.cost, `${s.id}: free`);
      assert.ok(normalizeMove(s).snack);
    }
  });
});

describe("Duels v2: packing for the duel at hand", () => {
  test("foeFears: the chart's answer first, then what his notes have revealed", () => {
    assert.deepEqual(foeFears({ type: "GRIT" }), ["WAVE"]);
    assert.deepEqual(foeFears({ type: "GRIT", revealed: ["gear"] }, ["SOUL", "FATE"]), ["WAVE", "SOUL", "GEAR"]);
    assert.deepEqual(foeFears(null), []);
  });
  test("autoPack takes one cheap answer to a feared type, keeps the signature and a free attack", () => {
    const known = SLOT_TECHNIQUES.map((t) => t.id);
    const plain = autoPack(known);
    assert.equal(plain.length, CARRY_SLOTS);
    const types = new Set(plain.map((id) => TECH[id]).filter((t) => t.power > 0).map((t) => canonicalType(t.type)));
    const missing = ["WAVE", "GRIT", "GEAR", "SPEED", "GRAPH", "DELAY", "SOUL"].find((t) => !types.has(t)
      && SLOT_TECHNIQUES.some((x) => canonicalType(x.type) === t && x.power > 0 && (x.cost || 0) <= 3));
    assert.ok(missing, "some type is left out of the generic pack");
    const sig = plain[0];
    const packed = autoPack(known, { signature: sig, fears: [missing] });
    assert.equal(packed.length, CARRY_SLOTS);
    assert.equal(packed[0], sig);
    assert.ok(packed.some((id) => canonicalType(TECH[id].type) === missing && TECH[id].power > 0 && (TECH[id].cost || 0) <= 3), `answers ${missing}`);
    assert.ok(packed.some((id) => !TECH[id].cost && TECH[id].power > 0), "a free attack stays");
  });
});

describe("Duels v2: the save (techUses, knownTech, foeNotes)", () => {
  const mem = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };
  const fresh = (storage) => createGameState({ storage, stickers: [], spawn: { x: 1, y: 1 } });
  test("addTechUses reports rank-ups; addFoeNotes merges; both survive a reload, junk does not", () => {
    const storage = mem();
    const st = fresh(storage);
    assert.deepEqual(st.addTechUses({ a7iii_flash: 7 }), []);
    assert.deepEqual(st.addTechUses({ a7iii_flash: 1, jab: 25, "bad id!": 9, neg: -2 }), [{ id: "a7iii_flash", rank: 2 }, { id: "jab", rank: 3 }]);
    assert.equal(st.techUseCount("a7iii_flash"), 8);
    assert.equal(st.addFoeNotes({ magnetist: ["WAVE", "WAVE", "nope"] }), 1);
    assert.equal(st.addFoeNotes({ magnetist: ["GRIT"] }), 1);
    assert.deepEqual(st.foeNotesOf("magnetist"), ["WAVE", "GRIT"]);
    assert.ok(st.learnTech("trail_dash"));
    assert.ok(!st.learnTech("trail_dash"));
    assert.ok(st.save({ force: true }));
    const back = fresh(storage);
    assert.ok(back.load());
    assert.equal(back.techUseCount("a7iii_flash"), 8);
    assert.equal(back.techUseCount("bad id!"), 0);
    assert.deepEqual(back.foeNotesOf("magnetist"), ["WAVE", "GRIT"]);
    assert.ok(back.knowsTech("trail_dash"));
    assert.deepEqual(back.carryOn, { auto: true, slots: [], snack: null });
  });
});
