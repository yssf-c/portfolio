// ═══════════════════════════════════════════════
// DIRECTION B — Chapters 2–4 and their interludes staged like film scenes.
// A recording runtime plays each re-staged beat through the chapter's own
// hooks and checks the grammar: the camera goes to what matters before the
// line, the bars and the camera are home before a duel / minigame / set
// piece / map cut takes over, every scene ends with both home, the reveals
// happen in the right order, and the repeat lines stay one plain beat.
// ═══════════════════════════════════════════════
import test, { describe } from "node:test";
import assert from "node:assert/strict";

import ch2, { stroll, toward, CH2_SPOTS } from "../public/travels/js/story/ch2.js";
import int2, { INT2_SPOTS, DARK_KITCHEN } from "../public/travels/js/story/int2.js";
import ch3 from "../public/travels/js/story/ch3.js";
import ch4 from "../public/travels/js/story/ch4.js";
import int3 from "../public/travels/js/story/int3.js";
import { CH2_TEXT as T2 } from "../public/travels/data/story/ch2.js";
import { INT2_TEXT as TI2 } from "../public/travels/data/story/int2.js";
import { CH3_TEXT as T3 } from "../public/travels/data/story/ch3.js";
import { CH4_TEXT as T4 } from "../public/travels/data/story/ch4.js";
import { INT3_TEXT as TI3 } from "../public/travels/data/story/int3.js";
import { COLLECTOR_AT } from "../public/travels/js/game/maps/monaco.js";
import { CAMINITO_FIGURE, MARO_FIGURE } from "../public/travels/js/game/maps/iberia.js";

// what takes the screen away from the map: the bars and the camera must be home first
const TAKEOVER = new Set(["fight", "minigame", "run", "bridges", "shoot", "beam", "drive", "flight", "magnet", "stamp", "fridge", "goto"]);

/** A runtime that records every call and checks the staging grammar as it goes. */
function recorder(ctxRef, { extra = {} } = {}) {
  const log = [];
  const said = [];
  const bad = [];
  let bars = false;
  let away = false;
  const note = (fn, args) => {
    if (TAKEOVER.has(fn)) {
      if (away) bad.push(`${fn} with the camera away`);
      // a map cut may sit inside a held fade (the Hassan Tower story), the rest never under the bars
      if (bars && fn !== "goto") bad.push(`${fn} under the letterbox`);
    }
    log.push({ fn, args, bars, away });
  };
  const ui = new Proxy({}, {
    get(_, fn) {
      if (fn in extra) return extra[fn];
      if (fn === "then") return undefined;
      return (...args) => {
        note(fn, args);
        switch (fn) {
          case "say": for (const l of [].concat(args[0])) said.push(String(l)); return Promise.resolve();
          case "ask": said.push(String(args[0])); return Promise.resolve(0);
          case "letterbox": bars = !!args[0]; return undefined;
          case "pan": away = true; return Promise.resolve();
          case "camera": away = args[0] != null; return Promise.resolve();
          case "panBack": away = false; return Promise.resolve();
          case "fight": return Promise.resolve("won");
          case "minigame": case "run": case "bridges": case "shoot": case "beam": return Promise.resolve({ won: true });
          case "goto": case "drive": case "flight": {
            const [m, x, y] = fn === "drive" ? [args[1], args[2], args[3]] : fn === "goto" ? args : ["world", null, null];
            if (x != null) ctxRef.pos = { x, y, map: m };
            return Promise.resolve();
          }
          case "place": ctxRef.pos = { ...ctxRef.pos, x: args[0], y: args[1] }; return Promise.resolve();
          case "steal": case "restore": return [];
          case "coastStats": return {};
          case "passiveName": return "";
          case "refresh": case "toast": case "face": case "sound": case "shake": case "music": case "respawn": case "heal": case "visibility": return undefined;
          default: return Promise.resolve();
        }
      };
    },
  });
  return { ui, log, said, bad, get bars() { return bars; }, get away() { return away; } };
}

/** Play one hook of a chapter module with these flags; → the recording. */
async function scene(mod, flags, call, { pos = { x: 0, y: 0, map: "world" }, chapter = mod.id, extra } = {}) {
  const f = { ...flags };
  const ref = { pos: { ...pos } };
  const rec = recorder(ref, { extra });
  const ctx = {
    ui: rec.ui,
    story: { currentId: chapter, poll: () => null, currentStep: () => null, flag: (k) => f[k] },
    state: { get data() { return { pos: ref.pos }; }, get map() { return ref.pos.map || "world"; }, collectedCount: 15 },
    flag: (k) => f[k],
    setFlag: (k, v = true) => { f[k] = v; rec.log.push({ fn: "flag", args: [k, v], bars: rec.bars, away: rec.away }); },
  };
  const r = call(ctx);
  assert.ok(r && typeof r.then === "function", "the hook claims the beat (returns play(...))");
  await r;
  return { ...rec, flags: f, ctx };
}

const idx = (rec, pred) => rec.log.findIndex(pred);
const saidAt = (rec, line) => idx(rec, (e) => (e.fn === "say" || e.fn === "ask") && [].concat(e.args[0]).includes(line));
const flagAt = (rec, k) => idx(rec, (e) => e.fn === "flag" && e.args[0] === k);
const panTo = (rec, x, y) => idx(rec, (e) => e.fn === "pan" && e.args[0] === x && e.args[1] === y);
function ends(rec, name) {
  assert.deepEqual(rec.bad, [], `${name}: ${rec.bad.join(", ")}`);
  assert.equal(rec.bars, false, `${name}: the letterbox is off at the end`);
  assert.equal(rec.away, false, `${name}: the camera is home at the end`);
}

// ── Every re-staged beat, played once each ──
const ALL = [
  ["ch2 · the car and Montréal", ch2, {}, (c) => ch2.hooks.actor(c, { id: "c2_crew" })],
  ["ch2 · the bagel bridges", ch2, { "c2:depart": true }, (c) => ch2.hooks.npc(c, { id: "montreal_baker" })],
  ["ch2 · the Lower Town", ch2, { "c2:depart": true, "c2:bagels": true }, (c) => ch2.triggers.find((t) => t.id === "c2_lower_town").run(c)],
  ["ch2 · the knock", ch2, { "c2:local": true }, (c) => ch2.hooks.building(c, { knock: 1 })],
  ["ch2 · the rampart gate", ch2, { "c2:bagels": true, "c2:local": true, "c2:door1": true, "c2:door2": true, "c2:door3": true }, (c) => ch2.hooks.actor(c, { id: "c2_tout" }), { x: 191, y: 46 }],
  ["ch2 · the lying signs", ch2, { "c2:depart": true, "c2:quebec": true }, (c) => ch2.triggers.find((t) => t.id === "c2_road").run(c), { x: 195, y: 91 }],
  ["ch2 · Magnetic Hill", ch2, { "c2:detour": true }, (c) => ch2.hooks.door(c, { door: "magnetic_hill" })],
  ["ch2 · the gravel", ch2, { "c2:detour": true }, (c) => ch2.triggers.find((t) => t.id === "c2_gravel").run(c), { x: 6, y: 9, map: "magnetic_hill" }],
  ["ch2 · the Magnetist", ch2, { "c2:detour": true }, (c) => ch2.hooks.actor(c, { id: "c2_magnetist" }), { x: 6, y: 2, map: "magnetic_hill" }],
  ["ch2 · Aya's kettle", ch2, { "c2:magnetist": true }, (c) => ch2.hooks.npc(c, { id: "aya" })],
  ["ch2 · down to the seabed", ch2, { "c2:aya": true }, (c) => ch2.hooks.door(c, { door: "tide_cave" })],
  ["ch2 · the hoard and the tide", ch2, { "c2:aya": true, "c2:hoard": true }, (c) => ch2.triggers.find((t) => t.id === "c2_cave").run(c), { x: 7, y: 18, map: "tide_cave" }],
  ["ch2 · Halifax in fog", ch2, { "c2:aya": true }, (c) => ch2.hooks.enterTown(c, { id: "halifax" })],
  ["ch2 · the noon gun", ch2, { "c2:aya": true }, (c) => ch2.hooks.pulse(c, "noon_gun")],
  ["ch2 · the false light and Old Lantern", ch2, { "c2:aya": true, "c2:noon": true }, (c) => ch2.hooks.building(c, { action: "lighthouse" })],
  ["ch2 · the Gale Captain and the surf", ch2, { "c2:lantern": true, "c2:tide": true }, (c) => ch2.hooks.duelist(c, { id: "gale_captain" })],
  ["int2 · the drop-off", int2, {}, (c) => int2.onStart(c)],
  ["int2 · the open door", int2, {}, (c) => int2.hooks.door(c, { door: "house" }), { x: 133, y: 71 }],
  ["int2 · the bare fridge", int2, { "i2:door": true }, (c) => int2.hooks.prop(c, { id: "fridge" }), { x: 10, y: 3, map: "house" }],
  ["int2 · the ticket", int2, { "i2:door": true, "i2:fridge": true, "i2:friends_here": true }, (c) => int2.hooks.actor(c, { id: "i2_atlas" }), { x: 6, y: 6, map: "house" }],
  ["ch3 · Amsterdam's empty racks", ch3, {}, (c) => ch3.hooks.actor(c, { id: "c3_atlas" })],
  ["ch3 · the shopkeeper", ch3, { "c3:fly": true }, (c) => ch3.hooks.actor(c, { id: "c3_shopkeeper" })],
  ["ch3 · the canal ring", ch3, { "c3:fly": true, "c3:shop": true }, (c) => ch3.hooks.sign(c, { title: "JORDAAN" })],
  ["ch3 · the Canal Racer", ch3, { "c3:ring": true }, (c) => ch3.hooks.actor(c, { id: "c3_racer" })],
  ["ch3 · the Paris café", ch3, { "c3:racer": true }, (c) => ch3.hooks.npc(c, { id: "paris_barista" })],
  ["ch3 · Ace under the tower", ch3, { "c3:cafe": true }, (c) => ch3.triggers.find((t) => t.id === "c3_eiffel").run(c), { x: 281, y: 48 }],
  ["ch3 · the Cannes brief", ch3, { "c3:ace": true }, (c) => ch3.hooks.actor(c, { id: "c3_judge" })],
  ["ch3 · the Nice stakeout", ch3, { "c3:cannes": true }, (c) => ch3.hooks.building(c, { name: "Castle Hill" })],
  ["ch3 · the snorkeler", ch3, { "c3:stakeout": true }, (c) => ch3.hooks.npc(c, { id: "nice_snorkeler" })],
  ["ch3 · Paloma Beach", ch3, { "c3:snork": true }, (c) => ch3.hooks.actor(c, { id: "c3_paloma" })],
  ["ch3 · the valets", ch3, { "c3:cannes": true, "c3:stakeout": true, "c3:swim": true }, (c) => ch3.hooks.actor(c, { id: "c3_dee" })],
  ["ch3 · the casino floor", ch3, { "c3:valet": true }, (c) => ch3.hooks.door(c, { door: "casino" })],
  ["ch3 · CONCIERGE-9", ch3, { "c3:valet": true }, (c) => ch3.hooks.actor(c, { id: "c3_concierge" })],
  ["ch3 · corridor, yacht, vault, getaway", ch3, { "c3:chess": true }, (c) => ch3.hooks.door(c, { gate: "c3_staff" })],
  ["ch3 · the ride at dusk", ch3, { "c3:collector": true }, (c) => ch3.triggers.find((t) => t.id === "c3_ride_end").run(c)],
  ["ch4 · the train and the roof", ch4, {}, (c) => ch4.hooks.actor(c, { id: "c4_racer" })],
  ["ch4 · El Arquitecto", ch4, { "c4:train": true, "c4:glance": true }, (c) => ch4.hooks.actor(c, { id: "c4_arq" })],
  ["ch4 · the Bunkers", ch4, { "c4:arq": true }, (c) => ch4.hooks.npc(c, { id: "bcn_picnicker", name: "BUNKERS LOCAL", lines: ["x"] })],
  ["ch4 · the gorge", ch4, { "c4:bunkers": true }, (c) => ch4.hooks.actor(c, { id: "c4_guardian" })],
  ["ch4 · the Maro falls", ch4, { "c4:gorge": true }, (c) => ch4.hooks.actor(c, { id: "c4_hire" })],
  ["ch4 · the third blue door", ch4, { "c4:kayak": true, "c4:wrong": 2 }, (c) => ch4.hooks.actor(c, { id: "c4_door_sea" }), { x: 3, y: 4, map: "frigiliana" }],
  ["ch4 · Frigiliana's tea house", ch4, { "c4:kayak": true }, (c) => ch4.hooks.actor(c, { id: "c4_door_figure" }), { x: 17, y: 3, map: "frigiliana" }],
  ["ch4 · over the strait", ch4, {}, (c) => ch4.hooks.enterTown(c, { id: "tangier" })],
  ["ch4 · the Kasbah gate at noon", ch4, { "c4:tangier": true }, (c) => ch4.hooks.building(c, { name: "Tangier Kasbah" }), { x: 258, y: 160 }],
  ["ch4 · Larache", ch4, { "c4:gate": true, "c4:larache": true }, (c) => ch4.hooks.actor(c, { id: "c4_friend_port" })],
  ["ch4 · the Caves of Hercules", ch4, { "c4:tea": true }, (c) => ch4.hooks.building(c, { action: "cave" })],
  ["ch4 · the Kasbah at dusk", ch4, { "c4:gate": true, "c4:cave": true }, (c) => ch4.hooks.building(c, { name: "Tangier Kasbah" })],
  ["ch4 · Atlas Mirage's tale", ch4, { "c4:cave": true }, (c) => ch4.hooks.actor(c, { id: "c4_atlas_wall" }), { x: 15, y: 3, map: "kasbah" }],
  ["int3 · home", int3, {}, (c) => int3.onStart(c)],
  ["int3 · the forge", int3, {}, (c) => int3.hooks.prop(c, { id: "fridge" }), { x: 10, y: 3, map: "house" }],
  ["int3 · the board and Ace", int3, { "i3:home": true }, (c) => int3.hooks.actor(c, { id: "i3_ace" }), { x: 145, y: 77 }],
];

describe("Direction B: every re-staged beat keeps the grammar", () => {
  for (const [name, mod, flags, call, pos] of ALL) {
    test(name, async () => {
      const rec = await scene(mod, flags, call, { pos: pos ? { map: "world", ...pos } : undefined });
      ends(rec, name);
      // staged: something moves, waits, sounds or frames between the lines (not a wall of text)
      const staging = rec.log.filter((e) => ["letterbox", "pan", "walk", "wait", "sound", "shake", "face", "fade", "emote"].includes(e.fn));
      assert.ok(staging.length >= 2, `${name}: staged (${rec.log.map((e) => e.fn).join(" ")})`);
    });
  }
});

describe("Direction B: the reveals land in order", () => {
  test("the car: the camera on the car before the first line; the crew piles in before the drive", async () => {
    const r = await scene(ch2, {}, (c) => ch2.hooks.actor(c, { id: "c2_crew" }));
    const car = CH2_SPOTS.driveway.car;
    assert.ok(panTo(r, car.x, car.y) > -1 && panTo(r, car.x, car.y) < saidAt(r, T2.carIntro[0]));
    const walk = idx(r, (e) => e.fn === "walk" && e.args[0] === "c2_crew");
    assert.ok(walk > -1 && walk < idx(r, (e) => e.fn === "drive"));
    // Montréal: the canal on screen for the canal line, the bakery for the bagels line
    const b = CH2_SPOTS.bagels.bridges[1];
    assert.ok(panTo(r, b.x, b.y) < saidAt(r, T2.arriveMontreal[0]));
    assert.ok(saidAt(r, T2.arriveMontreal[0]) < saidAt(r, T2.arriveMontreal[1]));
  });

  test("the noon gun: the boom and the shake before the line; the camera on the rocks", async () => {
    const r = await scene(ch2, { "c2:aya": true }, (c) => ch2.hooks.pulse(c, "noon_gun"));
    const boom = idx(r, (e) => e.fn === "sound" && e.args[0] === "boom");
    const fl = CH2_SPOTS.halifax.falseLight;
    assert.ok(boom > -1 && boom < panTo(r, fl.x, fl.y) && panTo(r, fl.x, fl.y) < saidAt(r, T2.noonGun[0]));
    assert.ok(idx(r, (e) => e.fn === "shake") > -1);
    assert.equal(r.flags["c2:noon"], true);
  });

  test("Old Lantern walks in after the beam finds him; the fog lifts under its own line", async () => {
    const r = await scene(ch2, { "c2:aya": true, "c2:noon": true }, (c) => ch2.hooks.building(c, { action: "lighthouse" }));
    const walk = idx(r, (e) => e.fn === "walk" && e.args[0] === "c2_lantern");
    assert.ok(saidAt(r, T2.beamWon[1]) < walk && walk < saidAt(r, T2.lantern[1]));
    const lifted = flagAt(r, "c2:lantern");
    const refresh = idx(r, (e, i) => i > lifted && e.fn === "refresh");
    assert.ok(lifted > -1 && refresh > lifted && refresh < saidAt(r, T2.fogLifts[0]));
  });

  test("the open door: silence first, the magnets already gone, a slow walk in, the camera on the bare fridge before the line", async () => {
    const r = await scene(int2, {}, (c) => int2.hooks.door(c, { door: "house" }), { pos: { x: 133, y: 71, map: "world" }, extra: { seatArena: async () => {}, guide: undefined } });
    const silent = idx(r, (e) => e.fn === "music" && e.args[0] === "SILENT");
    const steal = idx(r, (e) => e.fn === "steal");
    const inside = idx(r, (e) => e.fn === "goto" && e.args[0] === "house");
    const fridge = panTo(r, INT2_SPOTS.fridge.x, INT2_SPOTS.fridge.y);
    const line = saidAt(r, TI2.fridge[0]);
    assert.ok(silent > -1 && silent < saidAt(r, TI2.door[0]), "the music stops at the door");
    assert.ok(steal > -1 && steal < inside, "the fridge is bare before he walks in");
    assert.ok(inside < fridge && fridge < line, "the camera finds the fridge, then the line");
    assert.ok(r.flags["i2:door"]);
    // the rest of the fridge lines wait for the player to touch it
    assert.equal(r.said.filter((l) => TI2.fridge.includes(l)).length, 1);
  });

  test("the kitchen is dark from the door until somebody finds the switch (an area, so a reload is dark too)", () => {
    const area = int2.areas.find((a) => a.id === "i2_dark");
    const first = int2.areas.findIndex((a) => a.map === "house");
    assert.equal(int2.areas[first], area, "the dark kitchen is the first house area (the first match wins)");
    const c = (fl) => ({ story: { currentId: "int2" }, flag: (k) => !!fl[k] });
    assert.equal(area.when(c({})), false);
    assert.equal(area.when(c({ "i2:door": true })), true);
    assert.equal(area.when(c({ "i2:door": true, "i2:friends_here": true })), false);
    assert.equal(DARK_KITCHEN.mode, "dark");
    assert.ok(DARK_KITCHEN.lights.some((l) => l.x === INT2_SPOTS.fridge.x && l.y === INT2_SPOTS.fridge.y), "the fridge is the light");
  });

  test("the fridge: the rest of its lines, the feather (looking down), the card (looking up), then the two of them walk in", async () => {
    let during = null;
    const actorsOn = (f) => int2.actors.filter((a) => a.when({ story: { currentId: "int2" }, flag: (k) => !!f[k] })).map((a) => a.id).sort();
    const r = await scene(int2, { "i2:door": true }, (c) => int2.hooks.prop(c, { id: "fridge" }), {
      pos: { x: 10, y: 3, map: "house" },
      extra: { walk: async (id) => { if (id === "i2_lab_in") during = actorsOn({ "i2:door": true, "i2:fridge": true, "i2:friends_here": true }); } },
    });
    assert.deepEqual(r.said.filter((l) => TI2.fridge.includes(l)), TI2.fridge.slice(1));
    const down = idx(r, (e) => e.fn === "face" && e.args[0] === "player" && e.args[1] === "down");
    const up = idx(r, (e, i) => i > down && e.fn === "face" && e.args[0] === "player" && e.args[1] === "up");
    assert.ok(down > -1 && down < saidAt(r, TI2.feather[0]) && saidAt(r, TI2.feather[0]) < up && up < saidAt(r, TI2.card[0]));
    assert.deepEqual(during, ["i2_atlas_in", "i2_lab_in"], "walking in from the doormat");
    assert.deepEqual(actorsOn({ "i2:door": true, "i2:friends_here": true }), ["i2_atlas", "i2_lab"], "then at their spots");
    for (const [a, b] of [["i2_lab_in", "i2_lab"], ["i2_atlas_in", "i2_atlas"]]) {
      const from = int2.actors.find((x) => x.id === a), to = int2.actors.find((x) => x.id === b);
      const steps = a === "i2_lab_in" ? [[0, -1], [-1, 0]] : [[0, -1], [1, 0]];
      const end = steps.reduce((p, [dx, dy]) => ({ x: p.x + dx, y: p.y + dy }), from);
      assert.deepEqual(end, { x: to.x, y: to.y }, `${a} walks onto ${b}'s tile (no pop)`);
    }
  });

  test("the ticket: the camera goes to the bare fridge for the narrator's line, then back to Atlas after a beat", async () => {
    const r = await scene(int2, { "i2:fridge": true, "i2:friends_here": true }, (c) => int2.hooks.actor(c, { id: "i2_lab" }), { pos: { x: 6, y: 6, map: "house" } });
    const fr = panTo(r, INT2_SPOTS.fridge.x, INT2_SPOTS.fridge.y);
    assert.ok(fr > -1 && fr < saidAt(r, TI2.atlas[2]));
    const back = idx(r, (e, i) => i > saidAt(r, TI2.atlas[2]) && e.fn === "panBack");
    assert.ok(back > -1 && back < saidAt(r, TI2.atlas[3]));
    assert.ok(r.flags["ticket:ams"] && r.flags["i2:atlas"]);
  });

  test("the vault: silence, the cases, his back to us, he turns, then the Lines to Protect", async () => {
    const col = ch3.actors.find((a) => a.id === "c3_collector");
    assert.equal(col.dir, "up", "he stands facing his cases");
    const r = await scene(ch3, { "c3:deck": true }, (c) => ch3.hooks.actor(c, { id: "c3_collector" }), { pos: { x: 13, y: 5, map: "yacht" } });
    const silent = idx(r, (e) => e.fn === "music" && e.args[0] === "SILENT");
    const cases = panTo(r, COLLECTOR_AT.x, COLLECTOR_AT.y - 1);
    const turn = idx(r, (e) => e.fn === "face" && e.args[0] === "c3_collector" && e.args[1] === "down");
    assert.ok(silent > -1 && silent < cases && cases < saidAt(r, T3.vault[0]));
    assert.ok(saidAt(r, T3.vault[0]) < turn && turn < saidAt(r, T3.collector[0]));
    assert.ok(saidAt(r, T3.collector[1]) < saidAt(r, T3.ownEveryCity));
    // the manifest line in its own silence; then the harbour at dusk with the bell
    const manifest = saidAt(r, T3.restored[2]);
    const hush = idx(r, (e, i) => i > saidAt(r, T3.restored[1]) && e.fn === "music" && e.args[0] === "SILENT");
    assert.ok(hush > -1 && hush < manifest);
    const harbour = idx(r, (e) => e.fn === "goto" && e.args[0] === "world");
    assert.ok(flagAt(r, "c3:collector") < harbour && harbour < saidAt(r, T3.hopOn[0]));
    assert.ok(idx(r, (e, i) => i > harbour && e.fn === "sound" && e.args[0] === "bell") > -1);
  });

  test("the trickster: on camera, then gone while the camera looks away or the frame blinks", async () => {
    // Barcelona: the roof empties while the camera is home
    const r = await scene(ch4, { "c4:train": false }, (c) => ch4.hooks.actor(c, { id: "c4_racer" }));
    const glance = flagAt(r, "c4:glance");
    assert.ok(saidAt(r, T4.arrive[0]) < glance && r.log[glance].away === false, "the figure vanishes off camera");
    assert.ok(glance < saidAt(r, T4.glance[0]));
    // the gorge and the Maro cliff: the line on the figure, a blink, the empty ledge
    for (const [name, flags, id, flag, line, at] of [
      ["gorge", { "c4:bunkers": true }, "c4_guardian", "c4:planks", T4.acrossGorge[0], CAMINITO_FIGURE],
      ["cliff", { "c4:gorge": true }, "c4_hire", "c4:kayak", T4.cliffFigure[0], MARO_FIGURE],
    ]) {
      const g = await scene(ch4, flags, (c) => ch4.hooks.actor(c, { id }));
      const fade = idx(g, (e, i) => i > saidAt(g, line) && e.fn === "fade");
      const set = flagAt(g, flag);
      const unfade = idx(g, (e, i) => i > set && e.fn === "unfade");
      assert.ok(panTo(g, at.x, at.y - 1) > -1 || panTo(g, at.x, at.y + 1) > -1, `${name}: the camera on the figure`);
      assert.ok(saidAt(g, line) < fade && fade < set && set < unfade, `${name}: line, blink, gone`);
    }
  });

  test("the strait: Old Friend walks up the street onto his own tile", async () => {
    const r = await scene(ch4, { "c4:tangier": true }, (c) => ch4.hooks.building(c, { name: "Tangier Kasbah" }), { pos: { x: 258, y: 160 } });
    const walk = r.log.find((e) => e.fn === "walk" && e.args[0] === "c4_friend_in");
    assert.ok(walk);
    const from = ch4.actors.find((a) => a.id === "c4_friend_in"), to = ch4.actors.find((a) => a.id === "c4_friend");
    assert.deepEqual({ x: from.x, y: from.y - walk.args[1].length }, { x: to.x, y: to.y });
    assert.ok(walk.args[1].every((d) => d === "up"));
    assert.ok(r.flags["c4:gate"]);
  });

  test("the Hassan Tower story: one line at a time under the bars, a long fade to the road south, the sand", async () => {
    const r = await scene(ch4, { "c4:mirage": true }, (c) => ch4.hooks.actor(c, { id: "c4_atlas_wall" }), { pos: { x: 15, y: 3, map: "kasbah" } });
    const lines = T4.hassan.map((l) => saidAt(r, l));
    assert.ok(lines.every((k, i) => k > -1 && (i === 0 || k > lines[i - 1])));
    const fade = idx(r, (e) => e.fn === "fade");
    const cut = idx(r, (e) => e.fn === "goto" && e.args[0] === "world");
    const unfade = idx(r, (e) => e.fn === "unfade");
    assert.ok(saidAt(r, T4.prayer[0]) < fade && fade < cut && cut < unfade && unfade < saidAt(r, T4.sandstorm[0]));
    assert.ok(flagAt(r, "c4:south") > saidAt(r, T4.sandstorm[0]));
  });

  test("the forge: the why line by line, the key set (12's B lands) before the forged line", async () => {
    const r = await scene(int3, {}, (c) => int3.hooks.prop(c, { id: "fridge" }), { pos: { x: 10, y: 3, map: "house" } });
    const key = flagAt(r, "synergy_key");
    const forged = idx(r, (e) => e.fn === "say" && /^SYNERGY: /.test([].concat(e.args[0])[0]));
    assert.ok(key > -1 && key < forged);
    assert.ok(r.said.includes(TI3.passport[0]));
  });
});

describe("Direction B: repeat visits stay one plain beat", () => {
  const PLAIN = [
    ["the knock again", ch2, { "c2:local": true, "c2:door1": true }, (c) => ch2.hooks.building(c, { knock: 1 }), T2.doorAgain[0]],
    ["the Magnetist again", ch2, { "c2:magnetist": true }, (c) => ch2.hooks.actor(c, { id: "c2_magnetist" }), T2.magnetistAgain[0]],
    ["Aya again", ch2, { "c2:magnetist": true, "c2:aya": true }, (c) => ch2.hooks.npc(c, { id: "aya" }), T2.ayaAgain[0]],
    ["the fridge again", int2, { "i2:door": true, "i2:fridge": true }, (c) => int2.hooks.prop(c, { id: "fridge" }), TI2.fridgeAgain[0]],
    ["the shopkeeper again", ch3, { "c3:fly": true, "c3:shop": true }, (c) => ch3.hooks.actor(c, { id: "c3_shopkeeper" }), T3.shopAgain[0]],
    ["the empty vault", ch3, { "c3:collector": true }, (c) => ch3.hooks.prop(c, { kind: "vault" }), T3.collectorGone[0]],
    ["El Arquitecto, done", ch4, { "c4:arq": true }, (c) => ch4.hooks.actor(c, { id: "c4_arq" }), T4.arqDone[0]],
    ["the painted door", ch4, { "c4:frig": true }, (c) => ch4.hooks.actor(c, { id: "c4_door_painted" }), T4.paintedAgain[0]],
    ["the gate again", ch4, { "c4:gate": true }, (c) => ch4.hooks.actor(c, { id: "c4_fig_wall" }), T4.gateAgain[0]],
    ["the board again", int3, { "i3:home": true, "i3:board": true }, (c) => int3.hooks.building(c, { action: "terminal" }), TI3.boardAgain[0]],
  ];
  for (const [name, mod, flags, call, line] of PLAIN) {
    test(name, async () => {
      const r = await scene(mod, flags, call);
      assert.ok(r.said.includes(line));
      assert.ok(!r.log.some((e) => ["letterbox", "pan", "wait", "fade", "walk"].includes(e.fn)), `${name}: ${r.log.map((e) => e.fn).join(" ")}`);
    });
  }
});

describe("Direction B: the camera grammar helpers", () => {
  test("stroll: the runtime's guide when it has one, else two-tile glides, then the facing", async () => {
    const tiles = [{ x: 1, y: 0 }, { x: 2, y: 0 }, { x: 2, y: 1 }, { x: 2, y: 2 }];
    const calls = [];
    await stroll({ guide: async (x, y) => calls.push(["guide", x, y]), face: (...a) => calls.push(["face", ...a]) }, tiles, "down");
    assert.deepEqual(calls, [["guide", 1, 0], ["guide", 2, 0], ["guide", 2, 1], ["guide", 2, 2], ["face", "player", "down"]]);
    calls.length = 0;
    await stroll({ seatArena: async (s) => calls.push(["seat", s.map((t) => `${t.x},${t.y}`).join(" ")]), wait: async (ms) => calls.push(["wait", ms]), face: (...a) => calls.push(["face", ...a]) }, tiles, "up", { pause: 300 });
    // seatArena([y, a]) glides to a, then y: each pair in walking order
    assert.deepEqual(calls, [["seat", "2,0 1,0"], ["wait", 300], ["seat", "2,2 2,1"], ["face", "player", "up"]]);
    calls.length = 0;
    await stroll({ face: (...a) => calls.push(["face", ...a]) }, tiles, "left");
    assert.deepEqual(calls, [["face", "player", "left"]], "headless: only the facing");
  });

  test("the walk into the house is a chain of neighbouring floor tiles ending in front of the fridge", async () => {
    const tiles = [];
    await scene(int2, {}, (c) => int2.hooks.door(c, { door: "house" }), { extra: { guide: undefined, seatArena: async ([b, a]) => tiles.push(a, b) } });
    let prev = { x: 5, y: 6 };
    for (const t of tiles) { assert.equal(Math.abs(t.x - prev.x) + Math.abs(t.y - prev.y), 1, `${t.x},${t.y} is next to ${prev.x},${prev.y}`); prev = t; }
    assert.deepEqual(prev, { x: INT2_SPOTS.fridge.x, y: INT2_SPOTS.fridge.y + 1 });
  });

  test("toward", () => {
    assert.equal(toward({ x: 0, y: 0 }, { x: 3, y: 1 }), "right");
    assert.equal(toward({ x: 0, y: 0 }, { x: -3, y: 1 }), "left");
    assert.equal(toward({ x: 0, y: 0 }, { x: 0, y: -2 }), "up");
    assert.equal(toward({ x: 0, y: 0 }, { x: 1, y: 2 }), "down");
  });
});
