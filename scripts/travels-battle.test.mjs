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
} from "../public/travels/js/game/battle.js";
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
    const s = startEvents(b);
    assert.deepEqual(s, [{ kind: "line", text: "hello" }]);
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
    const s = startEvents(b);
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
    assert.deepEqual(startEvents(createBattle({ player: me([]), foe: dummyFoe({ rememberOpener: true }), rng: MID })), []);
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
