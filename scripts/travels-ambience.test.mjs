// Ambience (js/game/ambience/*): the quiet bed per place, footsteps by
// ground, the small world life (pooled, capped, off with reduced motion)
// and the five linger spots. Pure logic, plus the soundscape against a
// counting fake of Web Audio (one graph, built once; nothing per update).
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

import {
  BEDS, BED_IDS, LAYERS, REGION_BED, TOWN_BED, MAP_BED, TRAM_TOWNS, bedFor, mixFor, moodLevel, MOOD_LEVEL,
  SURFACES, surfaceFor, LIFE_CAPS, lifeAllowed, birdFor, PERCH_GROUND,
} from "../public/travels/js/game/ambience/beds.js";
import { createSoundscape, LAYER_GAIN } from "../public/travels/js/game/ambience/soundscape.js";
import { createLife } from "../public/travels/js/game/ambience/life.js";
import { LINGER_SPOTS, LINGER_S, lingerSpotAt, createLinger } from "../public/travels/js/game/ambience/linger.js";
import { G, O } from "../public/travels/js/game/tiles.js";
import { buildWorld } from "../public/travels/js/game/world.js";
import { buildMaps } from "../public/travels/js/game/maps/index.js";
import { TOWNS, REGION_IDS } from "../public/travels/js/game/world/index.js";
import { MAP_IDS } from "../public/travels/js/game/state.js";
import { CURIOSITY } from "../public/travels/js/story/curiosity.js";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "public", "travels");
const world = buildWorld();
const maps = buildMaps(world);
const mapOf = (id) => (id === "world" ? world : maps[id]);

describe("ambience: which bed plays where", () => {
  test("every map, town and region has a bed, and every table key is real", () => {
    for (const id of MAP_IDS) if (id !== "world") assert.ok(BEDS[MAP_BED[id]], `map ${id} has a bed`);
    const towns = TOWNS.map((t) => t.id);
    for (const id of towns) assert.ok(BEDS[TOWN_BED[id]], `town ${id} has a bed`);
    for (const id of REGION_IDS) assert.ok(BEDS[REGION_BED[id]], `region ${id} has a bed`);
    for (const k of Object.keys(TOWN_BED)) assert.ok(towns.includes(k), `TOWN_BED.${k} is a town`);
    for (const k of Object.keys(MAP_BED)) assert.ok(MAP_IDS.includes(k), `MAP_BED.${k} is a map`);
    for (const k of TRAM_TOWNS) assert.ok(towns.includes(k) || MAP_IDS.includes(k), `tram town ${k}`);
    for (const id of BED_IDS) for (const k of Object.keys(BEDS[id])) {
      if (typeof BEDS[id][k] === "number") assert.ok(LAYERS.includes(k), `${id}.${k} is a layer`);
    }
  });

  test("a map beats a town, a town beats its region, an unknown interior is a room", () => {
    assert.equal(bedFor({ map: "jungfrau", town: "paris", region: "france" }), "summit");
    assert.equal(bedFor({ map: "world", town: "tofino", region: "pacific" }), "coast");
    assert.equal(bedFor({ map: "world", town: null, region: "pacific" }), "forest");
    assert.equal(bedFor({ map: "somewhere_new", interior: true }), "room");
    assert.equal(bedFor({}), "forest");
  });

  test("the brief's places get the brief's sounds", () => {
    const layerOf = (bed, env) => mixFor(bed, env);
    // wind at the Jungfraujoch
    assert.ok(layerOf(bedFor({ map: "jungfrau" }), {}).wind > 0.8);
    // surf at Tofino / Cox Bay and Cinque Terre (with open sea near)
    for (const where of [{ town: "tofino" }, { map: "cinque" }]) {
      assert.ok(layerOf(bedFor(where), { deep: 1 }).surf > 0.4, JSON.stringify(where));
    }
    // city hum in Paris and Milan
    for (const town of ["paris", "milan"]) assert.ok(layerOf(bedFor({ town }), {}).hum > 0.5, town);
    // lake lap at Como and Lucerne (a lake map laps even over deep water)
    for (const where of [{ map: "como" }, { town: "lucerne" }, { town: "lake_como" }]) {
      const m = layerOf(bedFor(where), { deep: 1, shallow: 0.5 });
      assert.ok(m.lap > 0.4, JSON.stringify(where));
      assert.equal(m.surf, 0, "a lake does not surf");
    }
    // crickets at night only; birds by day only
    const night = mixFor("forest", { night: 1 }), day = mixFor("forest", { night: 0 });
    assert.ok(night.crickets > 0.5 && day.crickets === 0);
    assert.ok(day.birds > 0.5 && night.birds === 0);
  });

  test("rain hushes birds and insects; indoors never hears rain; water scales with how much is near", () => {
    const wet = mixFor("med", { rain: 1, night: 0 });
    assert.equal(wet.birds, 0);
    assert.equal(wet.cicadas, 0);
    assert.equal(wet.rain, 1);
    assert.equal(mixFor("house", { rain: 1 }).rain, 0);
    assert.ok(mixFor("coast", { deep: 0.2 }).surf < mixFor("coast", { deep: 0.9 }).surf);
    assert.equal(mixFor("coast", { deep: 0 }).surf, 0);
    for (const bed of BED_IDS) {
      const m = mixFor(bed, { night: 0.5, rain: 0.2, wind: 1, deep: 1, shallow: 1 });
      for (const k of LAYERS) assert.ok(m[k] >= 0 && m[k] <= 1, `${bed}.${k} = ${m[k]}`);
    }
  });

  test("mixFor writes into the object it is given (no allocation on the control step)", () => {
    const out = {};
    assert.equal(mixFor("city", { night: 0.3 }, out), out);
    assert.equal(mixFor("lake", { night: 0.9 }, out), out);
    assert.deepEqual(Object.keys(out).sort(), [...LAYERS].sort());
    for (const k of LAYERS) assert.ok(LAYER_GAIN[k] > 0, `gain for ${k}`);
  });

  test("the bed ducks under the score and dialogue, and goes quiet for a duel, a transit, mute", () => {
    assert.equal(moodLevel("duel"), 0);
    assert.equal(moodLevel("transit"), 0);
    assert.equal(moodLevel("off"), 0);
    assert.ok(moodLevel("directed") > 0 && moodLevel("directed") < moodLevel("score"));
    assert.ok(moodLevel("score") < moodLevel("quiet"));
    assert.ok(moodLevel("score", { dialog: true }) < moodLevel("score"));
    assert.ok(moodLevel("score", { linger: true }) > moodLevel("score"), "a linger lifts the bed as the score thins");
    assert.equal(moodLevel("duel", { linger: true }), 0, "nothing lifts a silence that must hold");
    for (const k of Object.keys(MOOD_LEVEL)) assert.ok(MOOD_LEVEL[k] >= 0 && MOOD_LEVEL[k] <= 1);
  });
});

describe("ambience: footsteps follow the ground", () => {
  test("the brief's surfaces", () => {
    assert.equal(surfaceFor(G.GRASS), "grass");
    assert.equal(surfaceFor(G.COBBLE), "stone");
    assert.equal(surfaceFor(G.BRIDGE_H), "wood");
    assert.equal(surfaceFor(G.BRIDGE_V), "wood");
    assert.equal(surfaceFor(G.SAND), "sand");
    assert.equal(surfaceFor(G.SNOW), "snow");
    assert.equal(surfaceFor(G.POOL), "splash", "shallow water splashes");
    assert.equal(surfaceFor(G.SEABED), "splash");
    assert.equal(surfaceFor(G.GRASS, true), "paddle", "surfing paddles whatever is under");
  });

  test("every ground id maps to a known surface (dirt when nothing fits)", () => {
    for (const [name, g] of Object.entries(G)) assert.ok(SURFACES.includes(surfaceFor(g)), name);
    assert.equal(surfaceFor(9999), "dirt");
  });

  test("audio.js plays a sound for every surface and throttles steps", () => {
    const src = readFileSync(join(ROOT, "js/game/audio.js"), "utf8");
    for (const s of SURFACES) if (s !== "dirt") assert.ok(src.includes(`case '${s}'`), `step sound for ${s}`);
    assert.match(src, /STEP_GAP\s*=\s*0\.0[5-9]/, "a minimum gap between steps");
  });
});

// a world stub: grass everywhere, water in the right half, oaks on every third row
function stubWorld({ interior = false } = {}) {
  return {
    id: "stub", w: 40, h: 30, interior,
    inBounds: (x, y) => x >= 0 && y >= 0 && x < 40 && y < 30,
    groundAt: (x) => (x >= 20 ? G.WATER : G.GRASS),
    objectAt: (x, y) => (y % 3 === 2 && x < 20 ? O.OAK : O.NONE),
    isSolid: (x) => x >= 20,
    buildings: [{ style: "na", x: 3, y: 4, w: 3, h: 2 }, { style: "na", x: 9, y: 4, w: 3, h: 2 }, { style: "na", x: 14, y: 8, w: 3, h: 2 }],
  };
}
function lifeEnv(over = {}) {
  return {
    bed: "coast", birdy: 1, gulls: true, night: 0, rain: 0, wind: 0.25, reduced: false, running: false,
    view: { x: 0, y: 0, w: 40 * 16, h: 30 * 16 }, world: stubWorld(), player: { x: 2, y: 20, px: 32, py: 320 },
    occupied: () => false, ...over,
  };
}
function countingParticles() {
  const n = { smoke: 0, petal: 0 };
  return { n, smoke() { n.smoke++; }, petal() { n.petal++; } };
}

describe("ambience: small world life", () => {
  test("caps are small and fixed", () => {
    assert.ok(LIFE_CAPS.birds <= 8 && LIFE_CAPS.gulls <= 3 && LIFE_CAPS.ripples <= 6);
    assert.ok(LIFE_CAPS.smokePerSec <= 6 && LIFE_CAPS.leavesPerSec <= 2);
  });

  test("pools never grow past their caps, whatever asks for more", () => {
    const particles = countingParticles();
    const life = createLife({ particles });
    const env = lifeEnv();
    life.update(1 / 60, env);
    for (let i = 0; i < 20; i++) life.land("sparrow", 100 + i, 100, 4);
    for (let i = 0; i < 10; i++) life.gullPass(env.view, env.world, false, 3);
    for (let i = 0; i < 2000; i++) life.update(1 / 60, env);
    const c = life.counts;
    assert.ok(c.birds <= LIFE_CAPS.birds, `birds ${c.birds}`);
    assert.ok(c.gulls <= LIFE_CAPS.gulls, `gulls ${c.gulls}`);
    assert.ok(c.ripples <= LIFE_CAPS.ripples, `ripples ${c.ripples}`);
    assert.equal(life.birds.length, LIFE_CAPS.birds, "the bird pool is the cap, filled once");
    // ~33 s: smoke and leaves are metered per second
    assert.ok(particles.n.smoke > 0 && particles.n.smoke <= LIFE_CAPS.smokePerSec * 34, `smoke ${particles.n.smoke}`);
    assert.ok(particles.n.petal > 0 && particles.n.petal <= LIFE_CAPS.leavesPerSec * 34 * 1.5, `leaves ${particles.n.petal}`);
  });

  test("birds scatter when Youssef walks near, sooner when he runs", () => {
    const life = createLife({ particles: countingParticles() });
    const env = lifeEnv();
    life.update(1 / 60, env); // the first step adopts the map (and clears)
    life.land("sparrow", 160, 200, 2);
    for (let i = 0; i < 180; i++) life.update(1 / 60, env); // they land
    assert.ok(life.birds.some((b) => b.state === 2), "on the ground");
    // walk up beside them
    env.player = { x: 9, y: 11, px: 150, py: 186 };
    life.update(1 / 60, env);
    assert.ok(life.birds.every((b) => b.state !== 2), "none left on the ground");
  });

  test("reduced motion: no birds, gulls, ripples, smoke or leaves", () => {
    for (const k of ["birds", "gulls", "ripples", "smoke", "leaves", "flicker", "perch"]) {
      assert.equal(lifeAllowed(k, true), false, k);
      assert.equal(lifeAllowed(k, false), true, k);
    }
    const particles = countingParticles();
    const life = createLife({ particles });
    const env = lifeEnv({ reduced: true });
    life.update(1 / 60, env);
    life.land("sparrow", 100, 100, 3);
    for (let i = 0; i < 1200; i++) life.update(1 / 60, env);
    assert.deepEqual(life.counts, { birds: 0, gulls: 0, ripples: 0 });
    assert.equal(particles.n.smoke + particles.n.petal, 0);
    assert.equal(life.perch("sparrow", env.player, { onHead: true }), false, "no linger bird either");
  });

  test("night windows: about one in four lives (TV, asleep, fire); still with reduced motion", () => {
    const life = createLife({ particles: countingParticles() });
    life.update(1 / 60, lifeEnv());
    const wins = [];
    for (let i = 0; i < 400; i++) wins.push({ x: (i * 37) % 900 + 0.5, y: Math.floor(i / 9) * 23 + 3, w: 3, h: 4 });
    let living = 0, tv = 0, off = 0;
    for (const w of wins) {
      let changes = false;
      for (let t = 0; t < 80; t += 0.7) {
        const g = life.windowLife.glow(w, t), k = life.windowLife.tv(w, t);
        assert.ok(g >= 0 && g <= 1.2 && k >= 0 && k <= 0.4);
        if (g !== 1 || k > 0) changes = true;
        if (g === 0) { off++; break; }
      }
      if (changes) living++;
      if (life.windowLife.tv(w, 1) > 0) tv++;
    }
    assert.ok(living > 400 * 0.15 && living < 400 * 0.4, `living ${living}`);
    assert.ok(tv > 0 && off > 0);
    // reduced motion: every window just glows
    const still = createLife({ particles: countingParticles() });
    still.update(1 / 60, lifeEnv({ reduced: true }));
    for (const w of wins) { assert.equal(still.windowLife.glow(w, 3.3), 1); assert.equal(still.windowLife.tv(w, 3.3), 0); }
    // drawn inside the renderer's own window pass (no composite switch of ours)
    const r = readFileSync(join(ROOT, "js/game/renderer.js"), "utf8");
    assert.match(r, /setWindowLife\(/);
    assert.ok(!/globalCompositeOperation/.test(readFileSync(join(ROOT, "js/game/ambience/life.js"), "utf8")));
  });

  test("no birds at night or in the rain; no smoke indoors", () => {
    for (const over of [{ night: 1 }, { rain: 1 }]) {
      const life = createLife({ particles: countingParticles() });
      const env = lifeEnv(over);
      for (let i = 0; i < 1800; i++) life.update(1 / 60, env);
      assert.equal(life.counts.birds, 0, JSON.stringify(over));
    }
    const particles = countingParticles();
    const life = createLife({ particles });
    const env = lifeEnv({ world: stubWorld({ interior: true }) });
    for (let i = 0; i < 600; i++) life.update(1 / 60, env);
    assert.equal(particles.n.smoke, 0);
  });

  test("bird kinds suit the place, and land only on open ground", () => {
    assert.equal(birdFor("summit", G.SNOW), "chough");
    assert.equal(birdFor("coast", G.GRASS), "gull");
    assert.equal(birdFor("forest", G.SAND), "gull");
    assert.equal(birdFor("city", G.GRASS), "pigeon");
    assert.equal(birdFor("forest", G.GRASS), "sparrow");
    for (const g of [G.WATER, G.DEEP, G.WALL, G.CLIFF, G.VOID]) assert.ok(!PERCH_GROUND.has(g));
  });
});

describe("ambience: linger spots", () => {
  test("at most five, each on the brief's places, on real walkable tiles", () => {
    assert.ok(LINGER_SPOTS.length >= 1 && LINGER_SPOTS.length <= 5);
    assert.equal(LINGER_S, 20);
    const ids = LINGER_SPOTS.map((s) => s.id);
    assert.equal(new Set(ids).size, ids.length);
    for (const s of LINGER_SPOTS) {
      const m = mapOf(s.map);
      assert.ok(m, `${s.id}: map ${s.map}`);
      let open = 0;
      for (let y = s.y0; y <= s.y1; y++) for (let x = s.x0; x <= s.x1; x++) {
        assert.ok(m.inBounds(x, y), `${s.id} ${x},${y} in bounds`);
        if (!m.isSolid(x, y)) open++;
      }
      assert.ok(open >= 6, `${s.id}: room to stand (${open})`);
      assert.ok(m.inBounds(s.look.x, s.look.y), `${s.id}: look in bounds`);
      assert.ok(["perch", "walkup", "flyby"].includes(s.reward), s.id);
    }
    assert.equal(world.townAt(LINGER_SPOTS.find((s) => s.id === "coxbay").x0, 80)?.id, "tofino");
    assert.equal(world.townAt(255, 197)?.id, "rabat");
    assert.equal(world.townAt(147, 63)?.id, "ottawa");
  });

  test("they sit beside the curiosity layer, never on it", () => {
    const spots = CURIOSITY.spots, decals = CURIOSITY.decals, triggers = CURIOSITY.triggers;
    for (const L of LINGER_SPOTS) {
      const inside = (x, y) => x >= L.x0 && x <= L.x1 && y >= L.y0 && y <= L.y1;
      for (const s of spots) if (s.map === L.map) {
        for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
          assert.ok(!inside(s.x + dx, s.y + dy), `${L.id} overlaps spot ${s.id} (or the tile it is read from)`);
        }
      }
      for (const d of decals) if (d.map === L.map) assert.ok(!inside(d.x, d.y), `${L.id} overlaps decal ${d.id}`);
      for (const t of triggers) if (t.map === L.map) {
        assert.ok(t.x1 < L.x0 || t.x0 > L.x1 || t.y1 < L.y0 || t.y0 > L.y1, `${L.id} overlaps trigger ${t.id}`);
      }
    }
  });

  test("lingerSpotAt finds a spot by tile", () => {
    const s = LINGER_SPOTS[0];
    assert.equal(lingerSpotAt(s.map, s.x0, s.y0), s);
    assert.equal(lingerSpotAt("nowhere", s.x0, s.y0), null);
  });

  test("20 s still answers once; any input or a scene ends it; leaving re-arms it", () => {
    const s = LINGER_SPOTS.find((q) => q.map === "como");
    const log = [];
    const L = createLinger({ begin: (q) => log.push(["begin", q.id]), end: (q, o) => log.push(["end", q.id, o.moved]) });
    const p = { x: s.x0, y: s.y0, dir: "down", moving: false };
    const o = { mapId: "como", player: p, free: true, held: false };
    const run = (secs) => { for (let t = 0; t < secs; t += 0.1) L.tick(0.1, o); };
    run(19);
    assert.equal(log.length, 0, "not yet");
    run(1.5);
    assert.deepEqual(log, [["begin", "como"]]);
    assert.equal(L.active, s);
    o.held = true; L.tick(0.1, o); o.held = false;
    assert.deepEqual(log.at(-1), ["end", "como", false]);
    run(30);
    assert.equal(log.length, 2, "spent until he leaves the spot");
    p.x = 20; p.y = 12; L.tick(0.1, o); // off the spot
    p.x = s.x0; p.y = s.y0; L.tick(0.1, o);
    run(21);
    assert.deepEqual(log.at(-1), ["begin", "como"], "re-armed");
    o.free = false; L.tick(0.1, o);
    assert.equal(log.at(-1)[0], "end", "a scene takes over");
    o.free = true;
    // a scene / menu in the middle of the wait resets the clock
    p.x = 20; L.tick(0.1, o); p.x = s.x0; L.tick(0.1, o);
    run(15); o.free = false; L.tick(0.1, o); o.free = true; run(15);
    assert.equal(log.at(-1)[0], "end", "15 + 15 s with a scene between is not 20 s still");
  });
});

// ── a counting fake of Web Audio ──
function fakeAudio() {
  const made = { nodes: 0 };
  const param = (v = 0) => ({
    value: v, events: 0,
    setValueAtTime(x) { this.events++; this.value = x; }, linearRampToValueAtTime(x) { this.events++; this.value = x; },
    exponentialRampToValueAtTime(x) { this.events++; this.value = x; }, setTargetAtTime(x) { this.events++; this.value = x; },
    cancelScheduledValues() {},
  });
  const node = (extra = {}) => {
    made.nodes++;
    return { connect(n) { return n; }, disconnect() {}, start() {}, stop() {}, ...extra };
  };
  const ctx = {
    currentTime: 0, sampleRate: 8000, state: "running",
    createGain: () => node({ gain: param(1) }),
    createBiquadFilter: () => node({ type: "", frequency: param(350), Q: param(1) }),
    createOscillator: () => node({ type: "", frequency: param(440) }),
    createBufferSource: () => node({ buffer: null, loop: false }),
    createBuffer: (ch, len) => { const d = new Float32Array(len); return { getChannelData: () => d }; },
  };
  return { ctx, made, link: { ctx, out: node({ gain: param(1) }) } };
}
const ENV = { bed: "coast", night: 0, rain: 0, wind: 0, deep: 1, shallow: 0, mood: "quiet", dialog: false, linger: false, tram: false };

describe("ambience: the soundscape", () => {
  test("waits for a running context; one graph, built once; no nodes per control step", () => {
    const s = createSoundscape();
    assert.equal(s.update(null, ENV), false, "no context yet: nothing");
    assert.equal(s.state.built, false);
    const { ctx, made, link } = fakeAudio();
    s.update(link, ENV);
    const built = made.nodes;
    assert.ok(s.state.built && built > 10);
    // a city at night, then a lake, then the summit: crossfades, no new nodes
    // (gulls and trams are the only one-shots, and they are rare)
    const envs = [{ ...ENV, bed: "forest", night: 1 }, { ...ENV, bed: "lake", shallow: 1 }, { ...ENV, bed: "house" }, { ...ENV, bed: "summit" }];
    let t = 0;
    for (const env of envs) for (let i = 0; i < 40; i++) { t += 0.25; ctx.currentTime = t; s.update(link, env); }
    assert.equal(made.nodes, built, "no allocation on the control step");
    assert.ok(s.state.levels.wind > 0, "the summit's wind is up");
  });

  test("silent under a duel and asleep after a while; wakes on the next place", () => {
    const s = createSoundscape();
    const { ctx, link } = fakeAudio();
    s.update(link, ENV);
    assert.equal(s.state.connected, true);
    for (let i = 1; i <= 40; i++) { ctx.currentTime = i * 0.25; s.update(link, { ...ENV, mood: "duel" }); }
    assert.equal(s.state.bus, 0);
    assert.equal(s.state.connected, false, "disconnected: costs nothing");
    ctx.currentTime += 0.25;
    s.update(link, ENV);
    assert.equal(s.state.connected, true);
    assert.ok(s.state.bus > 0);
  });
});

describe("ambience: wiring", () => {
  test("main.js wires it once, through the decor and the engine's frame", () => {
    const main = readFileSync(join(ROOT, "js/main.js"), "utf8");
    assert.equal((main.match(/createAmbience\(/g) || []).length, 1);
    assert.match(main, /composeDecor\([^)]*ambience\.decor\)/);
    assert.match(main, /ambience\.frame\(now\)/);
    assert.ok(!/requestAnimationFrame/.test(readFileSync(join(ROOT, "js/game/ambience/index.js"), "utf8")));
  });

  test("the hot paths allocate nothing (no literals, arrays or Sets in update / draw)", () => {
    const life = readFileSync(join(ROOT, "js/game/ambience/life.js"), "utf8");
    const body = (src, name, next) => src.slice(src.indexOf(name), src.indexOf(next, src.indexOf(name)));
    for (const [name, next] of [["update(dt, env)", "gullPass("], ["ground(g)", "air(g)"], ["air(g)", "windowLife: {"]]) {
      const b = body(life, name, next);
      assert.ok(b.length > 50, name);
      assert.ok(!/new (Set|Map|Array)\(|\[\s*\]|\.map\(|\.filter\(/.test(b), `${name} allocates`);
    }
  });
});
