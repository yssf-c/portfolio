// Phase 2 atmosphere + art: region weather data, presets, resolveAtmosphere
// precedence, new tile codes, new LOOKS / battle sprites (drawn against a
// stub canvas), and renderer wiring (source checks).
// Run: node --test scripts/travels-atmosphere.test.mjs
import assert from "node:assert/strict";
import { test, describe } from "node:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import {
  resolveAtmosphere, overrideLayers, regionFromLook, parseColor, PRESET_IDS, PALETTE_REGION,
} from "../public/travels/js/game/atmosphere.js";
import { REGION_ATMOSPHERE, ATMOSPHERE_PRESETS, ATMOSPHERE_DEFAULTS } from "../public/travels/data/atmosphere.js";
import { REGIONS, REGION_IDS } from "../public/travels/js/game/world/index.js";
import { G, G_COUNT, O, TALL_OBJECTS, objectSolid, groundSolid } from "../public/travels/js/game/tiles.js";
import * as Sprites from "../public/travels/js/game/sprites.js";

const ROOT = join(import.meta.dirname, "..", "public", "travels");
const read = (...p) => readFileSync(join(ROOT, ...p), "utf8");

// ── Minimal 2D canvas stub: records every fillRect so drawings can be bounds-checked ──
function stubCanvas(w, h) {
  const rects = [];
  const ctx = {
    rects, fillStyle: "#000", strokeStyle: "#000", globalAlpha: 1, globalCompositeOperation: "source-over", imageSmoothingEnabled: false, lineWidth: 1,
    fillRect(x, y, rw, rh) { rects.push([x, y, rw, rh, this.fillStyle]); },
    clearRect() {}, drawImage() {}, save() {}, restore() {}, translate() {}, scale() {}, setTransform() {},
    beginPath() {}, moveTo() {}, lineTo() {}, closePath() {}, fill() {}, stroke() {}, arc() {}, ellipse() {}, rect() {},
    getImageData(x, y, iw, ih) { return { data: new Uint8ClampedArray(iw * ih * 4), width: iw, height: ih }; },
    createImageData(iw, ih) { return { data: new Uint8ClampedArray(iw * ih * 4), width: iw, height: ih }; },
    putImageData() {},
    createRadialGradient() { return { addColorStop() {} }; },
    createLinearGradient() { return { addColorStop() {} }; },
  };
  return { width: w, height: h, getContext: () => ctx, _ctx: ctx };
}
function withStubDocument(fn) {
  const saved = globalThis.document;
  const made = [];
  globalThis.document = { createElement: () => { const c = stubCanvas(0, 0); made.push(c); return c; } };
  try { return fn(made); } finally { globalThis.document = saved; }
}

describe("atmosphere data", () => {
  test("every region (world.looks) has an atmosphere entry, and nothing extra", () => {
    const looks = Object.fromEntries(REGIONS.map((r) => [r.id, r.look]));
    for (const id of Object.keys(looks)) assert.ok(REGION_ATMOSPHERE[id], `no REGION_ATMOSPHERE.${id}`);
    for (const id of Object.keys(REGION_ATMOSPHERE)) assert.ok(REGION_IDS.includes(id), `unknown region ${id}`);
  });

  test("every look palette maps to a known region", () => {
    for (const r of REGIONS) {
      const id = PALETTE_REGION[r.look.palette];
      assert.ok(id && REGION_ATMOSPHERE[id], `palette ${r.look.palette} (${r.id}) has no fallback region`);
    }
  });

  test("the Pacific reads as rain, mist and a cold, darker dusk", () => {
    const a = resolveAtmosphere({ regionId: "pacific" });
    assert.ok(a.rain >= 0.4 && a.mist >= 0.4, "drizzle + mist");
    assert.equal(a.time, "dusk");
    const [r, g, b, k] = a.grade;
    assert.ok(g > r && b > r && k > 0.2, "cool blue-green grade");
    assert.ok(a.overlayCss, "darkening wash");
    assert.ok(a.wind !== 0);
  });

  test("Ontario is neutral; the Rockies crisp and cold", () => {
    const on = resolveAtmosphere({ regionId: "ontario" });
    assert.equal(on.rain, 0); assert.equal(on.mist, 0); assert.equal(on.gradeCss, null);
    const rk = resolveAtmosphere({ regionId: "rockies" });
    assert.equal(rk.rain, 0);
    assert.ok(rk.grade[2] >= rk.grade[0], "cold (blue) grade");
  });

  test("presets exist with the scene-defining fields", () => {
    for (const id of ["bonfire_night", "grove_fog", "storm", "clear_dusk"]) assert.ok(ATMOSPHERE_PRESETS[id], id);
    assert.deepEqual(PRESET_IDS, Object.keys(ATMOSPHERE_PRESETS));
    const bn = resolveAtmosphere({ regionId: "pacific", override: "bonfire_night" });
    assert.equal(bn.night, 1); assert.equal(bn.stars, true); assert.equal(bn.rain, 0);
    const gf = resolveAtmosphere({ override: "grove_fog" });
    assert.ok(gf.sight >= 3 && gf.sight <= 4, "a few tiles of sight");
    assert.ok(gf.fog > 0 && gf.mist > 0.5);
    const st = resolveAtmosphere({ override: "storm" });
    assert.equal(st.rain, 1); assert.equal(st.lightning, true);
    assert.equal(resolveAtmosphere({ override: "clear_day" }).night, 0);
  });

  test("every data entry only uses known fields with sane ranges", () => {
    const known = new Set(Object.keys(ATMOSPHERE_DEFAULTS));
    for (const [id, e] of [...Object.entries(REGION_ATMOSPHERE), ...Object.entries(ATMOSPHERE_PRESETS)]) {
      for (const k of Object.keys(e)) assert.ok(known.has(k), `${id}.${k} is not an atmosphere field`);
      for (const k of ["rain", "mist", "fog", "clouds"]) if (k in e) assert.ok(e[k] >= 0 && e[k] <= 1, `${id}.${k}`);
      if ("wind" in e) assert.ok(e.wind >= -1 && e.wind <= 1, `${id}.wind`);
      for (const k of ["grade", "wash"]) if (e[k]) assert.ok(Array.isArray(e[k]) && e[k].length === 4, `${id}.${k} is [r,g,b,a]`);
    }
  });
});

describe("resolveAtmosphere precedence", () => {
  test("defaults when nothing is known", () => {
    const a = resolveAtmosphere();
    assert.equal(a.rain, 0); assert.equal(a.night, null); assert.equal(a.gradeCss, null); assert.equal(a.preset, null);
  });

  test("region beats the look; the look's palette is the fallback", () => {
    const pac = { palette: "rainforest", weather: "drizzle", time: "day", tint: null };
    assert.equal(resolveAtmosphere({ look: pac }).regionId, "pacific");
    assert.equal(resolveAtmosphere({ regionId: "ontario", look: pac }).rain, 0, "s.region wins over look");
    assert.equal(regionFromLook({ palette: "desert" }), "morocco");
    // a region with no data yet falls back to its look's weather
    const unknown = resolveAtmosphere({ regionId: "yukon", look: { weather: "drizzle", time: "day" } });
    assert.ok(unknown.rain > 0);
  });

  test("override beats region: partial objects merge, preset ids replace", () => {
    assert.equal(resolveAtmosphere({ regionId: "pacific", override: { rain: 0 } }).rain, 0);
    assert.ok(resolveAtmosphere({ regionId: "pacific", override: { rain: 0 } }).mist > 0, "partial keeps the rest");
    const s = resolveAtmosphere({ regionId: "pacific", override: "clear_dusk" });
    assert.equal(s.rain, 0); assert.equal(s.mist, 0); assert.equal(s.preset, "clear_dusk");
    const tweaked = resolveAtmosphere({ regionId: "ontario", override: { preset: "storm", wind: 0.2 } });
    assert.equal(tweaked.rain, 1); assert.equal(tweaked.wind, 0.2); assert.equal(tweaked.preset, "storm");
    assert.equal(overrideLayers("nope"), null, "unknown preset ids are ignored");
    assert.equal(resolveAtmosphere({ regionId: "pacific", override: "nope" }).regionId, "pacific");
  });

  test("night: null follows the theme; presets force it", () => {
    assert.equal(resolveAtmosphere({ regionId: "pacific", themeNight: true }).nightTarget, 1);
    assert.equal(resolveAtmosphere({ regionId: "pacific", themeNight: false }).nightTarget, 0);
    assert.equal(resolveAtmosphere({ override: "bonfire_night", themeNight: false }).nightTarget, 1);
    assert.equal(resolveAtmosphere({ override: "clear_day", themeNight: true }).nightTarget, 0);
  });

  test("look.tint is folded into the overlay (and dropped by scene presets)", () => {
    const look = { palette: "temperate", tint: "rgba(170,190,220,0.05)" };
    assert.equal(resolveAtmosphere({ regionId: "ontario", look }).overlayCss, "rgba(170,190,220,0.05)");
    const pac = resolveAtmosphere({ regionId: "pacific", look: { palette: "rainforest", tint: "rgba(60,110,120,0.06)" } });
    assert.equal(pac.tint, "rgba(60,110,120,0.06)");
    const wash = REGION_ATMOSPHERE.pacific.wash[3];
    const [, , , A] = parseColor(pac.overlayCss);
    assert.ok(Math.abs(A - (1 - (1 - wash) * (1 - 0.06))) < 0.002, "wash + tint composite alpha");
    assert.equal(resolveAtmosphere({ regionId: "pacific", look, override: "storm" }).tint, null);
    assert.equal(resolveAtmosphere({ look: { tint: "hsl(1 2% 3%)" } }).tintCss, "hsl(1 2% 3%)", "unparseable tints still draw");
  });

  test("interiors get no weather", () => {
    const a = resolveAtmosphere({ regionId: "pacific", override: "storm", interior: true });
    for (const k of ["rain", "mist", "fog", "sight"]) assert.equal(a[k], 0, k);
    assert.equal(a.gradeCss, null); assert.equal(a.overlayCss, null); assert.equal(a.lightning, false);
  });

  test("atmosphere.js is pure (no DOM / storage / randomness)", () => {
    const code = read("js", "game", "atmosphere.js").replace(/\/\/.*$/gm, "");
    assert.doesNotMatch(code, /\b(document|window|localStorage|Math\.random|Date\.now)\b/);
  });
});

describe("new tile codes", () => {
  test("ground codes are unique, contiguous and G_COUNT matches", () => {
    const vals = Object.values(G);
    assert.equal(new Set(vals).size, vals.length);
    assert.equal(G_COUNT, Math.max(...vals) + 1);
    assert.equal(G_COUNT, vals.length);
    assert.equal(G.GLASS, 29);
    assert.equal(groundSolid(G.GLASS), false, "the glass floor is walkable");
  });

  test("object codes are unique; the new ones are exact, solid, and tall where needed", () => {
    const vals = Object.values(O);
    assert.equal(new Set(vals).size, vals.length);
    assert.deepEqual([O.CEDAR, O.CAROUSEL, O.DRIFTWOOD, O.SCREEN, O.RAILING], [34, 35, 36, 37, 38]);
    for (const o of [O.CEDAR, O.CAROUSEL, O.DRIFTWOOD, O.SCREEN, O.RAILING]) assert.ok(objectSolid(o));
    assert.ok(TALL_OBJECTS.has(O.CEDAR)); assert.ok(TALL_OBJECTS.has(O.SCREEN));
    assert.ok(!TALL_OBJECTS.has(O.CAROUSEL)); assert.ok(!TALL_OBJECTS.has(O.DRIFTWOOD));
  });

  test("chapter 2 grounds: exact ids, all walkable", () => {
    assert.deepEqual([G.SEABED, G.CAVE, G.ASPHALT, G.GRAVEL], [30, 31, 32, 33]);
    for (const g of [G.SEABED, G.CAVE, G.ASPHALT, G.GRAVEL]) assert.equal(groundSolid(g), false, `ground ${g} walkable`);
  });

  test("chapter 2 objects: exact ids, solid, tall where needed", () => {
    assert.deepEqual([O.MAPLE, O.CONE, O.LUGGAGE, O.LANTERN, O.MOOSE], [39, 40, 41, 42, 43]);
    for (const o of [O.MAPLE, O.CONE, O.LUGGAGE, O.LANTERN, O.MOOSE]) assert.ok(objectSolid(o));
    for (const o of [O.MAPLE, O.LANTERN, O.MOOSE]) assert.ok(TALL_OBJECTS.has(o), `object ${o} is tall`);
    assert.ok(!TALL_OBJECTS.has(O.CONE)); assert.ok(!TALL_OBJECTS.has(O.LUGGAGE));
  });
});

describe("new art", () => {
  const NEW_LOOKS = ["dee", "lay", "goose", "local1", "local2", "local3", "bar_judge", "crew", "raccoon", "seal", "vendor"];
  const NEW_DUELISTS = ["lab_mate", "dee_lay", "bar_judge", "local3"];

  test("LOOKS has the new keys (and the originals)", () => {
    for (const k of NEW_LOOKS) assert.ok(Sprites.LOOKS[k], k);
    for (const k of ["youssef", "researcher", "grunt", "surfer", "doctor", "youssef_boot"]) assert.ok(Sprites.LOOKS[k], k);
    for (const k of ["goose", "raccoon", "seal"]) assert.ok(Sprites.LOOKS[k].kind, `${k} is non-humanoid`);
  });

  test("every new look builds a 3×4 sheet; creatures stay inside their 16×20 frame", () => {
    withStubDocument((made) => {
      for (const k of NEW_LOOKS) {
        made.length = 0;
        const sheet = Sprites.makeCharacterSheet(k);
        assert.equal(sheet.width, Sprites.CHAR_W * 3);
        assert.equal(sheet.height, Sprites.CHAR_H * 4);
        if (!Sprites.LOOKS[k].kind) continue;
        const frames = made.filter((c) => c.width === Sprites.CHAR_W && c.height === Sprites.CHAR_H);
        assert.equal(frames.length, 12, `${k}: 12 frames`);
        for (const f of frames) {
          assert.ok(f._ctx.rects.length > 5, `${k}: frame drawn`);
          for (const [x, y, w, h] of f._ctx.rects) {
            assert.ok(x >= 0 && y >= 0 && x + w <= 16 && y + h <= 20, `${k}: rect ${x},${y},${w},${h} outside the frame`);
          }
        }
      }
    });
  });

  test("the new battle sprites and LT. FINAL CALL draw", () => {
    withStubDocument(() => {
      for (const id of NEW_DUELISTS) for (const f of [0, 1]) {
        const c = Sprites.makeDuelistSprite(id, f);
        assert.equal(c.width, 32); assert.equal(c.height, 32);
        assert.ok(c._ctx.rects.length > 40, `${id} frame ${f} drawn (not the RIVAL FATE fallback)`);
      }
      for (let fr = 0; fr < 30; fr++) {
        const c = Sprites.makeFinalCallScreen(fr);
        assert.equal(c.width, 64); assert.equal(c.height, 48);
      }
      const objs = Sprites.makeObjectSprites();
      for (const o of [O.CEDAR, O.CAROUSEL, O.DRIFTWOOD, O.SCREEN, O.RAILING]) assert.ok(objs[o], `object sprite ${o}`);
      assert.ok(objs[O.CEDAR].width > objs[O.PINE].width && objs[O.CEDAR].height > objs[O.PINE].height, "the cedar dwarfs a pine");
      const c = stubCanvas(16, 16);
      Sprites.drawGround(c._ctx, G.GLASS, 0, 0, 12345, 0);
      assert.ok(c._ctx.rects.length > 10, "glass floor drawn");
      assert.ok(!c._ctx.rects.some(([, , , , col]) => col === Sprites.drawGround.toString()), "sanity");
    });
  });

  const CH2_LOOKS = ["magnetist", "old_lantern", "tout", "resident", "wrecker", "peeper", "cone", "car"];
  const CH2_DUELISTS = ["magnetist", "old_lantern", "wrecker", "peeper"];

  test("chapter 2 looks build sheets; cone + car are creatures inside their frame", () => {
    assert.equal(Sprites.LOOKS.cone.kind, "cone"); assert.equal(Sprites.LOOKS.car.kind, "car");
    withStubDocument((made) => {
      for (const k of CH2_LOOKS) {
        made.length = 0;
        const sheet = Sprites.makeCharacterSheet(k);
        assert.equal(sheet.width, Sprites.CHAR_W * 3); assert.equal(sheet.height, Sprites.CHAR_H * 4);
        const frames = made.filter((c) => c.width === Sprites.CHAR_W && c.height === Sprites.CHAR_H);
        assert.equal(frames.length, 12, `${k}: 12 frames`);
        for (const f of frames) {
          assert.ok(f._ctx.rects.length > 5, `${k}: frame drawn`);
          if (!Sprites.LOOKS[k].kind) continue; // humanoid hats may bob 1px above the frame (clipped), like the originals
          for (const [x, y, w, h] of f._ctx.rects) {
            assert.ok(x >= 0 && y >= 0 && x + w <= 16 && y + h <= 20, `${k}: rect ${x},${y},${w},${h} outside the frame`);
          }
        }
      }
    });
  });

  test("chapter 2 battle sprites, hasDuelistSprite, objects, grounds, stairs + car", () => {
    withStubDocument(() => {
      for (const id of CH2_DUELISTS) {
        assert.equal(Sprites.hasDuelistSprite(id), true, id);
        for (const f of [0, 1]) {
          const c = Sprites.makeDuelistSprite(id, f);
          assert.equal(c.width, 32); assert.equal(c.height, 32);
          assert.ok(c._ctx.rects.length > 40, `${id} frame ${f} drawn (not the RIVAL FATE fallback)`);
          for (const [x, y, w, h] of c._ctx.rects) assert.ok(x >= 0 && y >= 0 && x + w <= 32 && y + h <= 32, `${id}: rect ${x},${y},${w},${h} outside 32×32`);
        }
      }
      for (const id of ["tout", "resident", "cone", "car", "rival_fate", "nope"]) assert.equal(Sprites.hasDuelistSprite(id), false, id);
      const objs = Sprites.makeObjectSprites();
      for (const o of [O.MAPLE, O.CONE, O.LUGGAGE, O.LANTERN, O.MOOSE]) {
        assert.ok(objs[o], `object sprite ${o}`);
        assert.ok(objs[o].width <= 16, `object ${o} fits a tile wide`);
      }
      assert.ok(objs[O.MAPLE].height >= objs[O.OAK].height, "the maple stands as tall as an oak");
      assert.ok(objs[O.MOOSE].height > 16 && objs[O.LANTERN].height > 16, "moose + lantern are tall");
      for (const g of [G.SEABED, G.CAVE, G.ASPHALT, G.GRAVEL]) for (const seed of [1, 777, 12345]) {
        const c = stubCanvas(16, 16);
        Sprites.drawGround(c._ctx, g, 0, 0, seed, seed & 1);
        assert.ok(c._ctx.rects.length > 10, `ground ${g} drawn`);
        assert.notEqual(c._ctx.rects[0][4], "#4aa2ec", `ground ${g} is not the water fallback`);
        for (const [x, y, w, h] of c._ctx.rects) assert.ok(x >= 0 && y >= 0 && x + w <= 16 && y + h <= 16, `ground ${g}: rect ${x},${y},${w},${h} outside the tile`);
      }
      const st = Sprites.makeBuilding({ style: "stairs", w: 2, h: 2 });
      assert.equal(st.canvas.width, 32); assert.equal(st.canvas.height, 32);
      assert.ok(st.canvas._ctx.rects.length > 40, "stairs drawn (not the default box)");
      const car = Sprites.makeCar();
      assert.equal(car.width, 24); assert.equal(car.height, 16);
    });
  });

  test("the fly overlay has a road-trip car mode", () => {
    const fly = read("js", "ui", "fly.js");
    assert.match(fly, /import \{ makeCar(, makeTrain)? \} from '\.\.\/game\/sprites\.js';/);
    assert.match(fly, /vehicle === 'car'/);
    assert.match(fly, /is-road/);
    const css = read("css", "game.css");
    assert.match(css, /\.fly\.is-road \{/);
    assert.match(css, /\.fly-plane\.is-car \{/);
    assert.match(css, /prefers-reduced-motion: reduce\) \{\s*\/\* Road trip/);
  });

  test("duel trainer battle sprites keep their ids in DUELIST_DRAW", () => {
    const src = read("js", "game", "sprites.js");
    for (const id of [...NEW_DUELISTS, ...CH2_DUELISTS]) assert.match(src, new RegExp(`\\n  ${id}\\(p, f\\) \\{`), id);
    assert.match(src, /export function hasDuelistSprite\(id\) \{ return !!DUELIST_DRAW\[id\]; \}/);
    assert.match(src, /export function makeFinalCallScreen\(frame = 0\)/);
  });
});

describe("renderer wiring", () => {
  const R = read("js", "game", "renderer.js");
  const body = (name) => {
    const i = R.indexOf(`function ${name}(`);
    assert.ok(i > 0, `${name} exists`);
    const j = R.indexOf("\n  }\n", i);
    return R.slice(i, j);
  };

  test("setAtmosphere(override), the s.region input and the resolver", () => {
    assert.match(R, /import \{ resolveAtmosphere \} from '\.\/atmosphere\.js';/);
    assert.match(R, /setAtmosphere\(override = null\) \{/);
    assert.match(R, /typeof s\.region === 'string' \? s\.region : null/);
    assert.match(R, /world\.regionAt\(s\.player\.x, s\.player\.y\)/);
    assert.match(R, /const targetNight = atmo\.night != null \? atmo\.night : themeNight;/);
    assert.match(R, /prefers-reduced-motion: reduce/);
  });

  test("the per-frame atmosphere paths allocate nothing", () => {
    for (const fn of ["drawRain", "drawMist", "drawStars", "drawSightFog", "drawGrade", "drawLightning"]) {
      const b = body(fn);
      assert.doesNotMatch(b, /new [A-Z]|\.map\(|\.filter\(|\.slice\(|`|=>/, `${fn} allocates per frame`);
    }
    // resolveAtmosphere only runs when an input changes
    const u = body("updateAtmosphere");
    assert.match(u, /if \(atmoDirty \|\| region !== atmoRegion \|\| look !== atmoLook \|\| interior !== atmoInterior\)/);
    assert.match(R, /const rainX = new Float32Array\(RAIN_MAX\)/);
  });

  test("interiors skip the weather", () => {
    assert.match(R, /if \(!world\.interior\) \{\s*if \(lv\.mist > 0\.01\) drawMist/);
    assert.match(R, /resolveAtmosphere\(\{ regionId: region, look, override: atmoOverride, interior, openAir: !!world\.gradeable \}\)/);
  });
});
