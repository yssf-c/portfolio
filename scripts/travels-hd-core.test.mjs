// HD pipeline foundation (Owner A): units, framing numbers from the art
// direction §1, the camera's exact inverse, follow + lead, chunk cache
// eviction, the tier controller, surface metadata and the fallback inventory.
// Pure: canvases are a recording stub, nothing touches the DOM.
// Run: node --test scripts/travels-hd-core.test.mjs
import assert from "node:assert/strict";
import { test, describe } from "node:test";

import * as Art from "../public/travels/js/game/art/core.js";
import { G, O } from "../public/travels/js/game/tiles.js";

// ── a canvas stub: every 2D method is a no-op, gradients accept stops ──
function stubCanvas(w = 1, h = 1) {
  const noop = () => {};
  const grad = { addColorStop: noop };
  const ctx = new Proxy({ imageSmoothingEnabled: true, globalAlpha: 1 }, {
    get(t, k) {
      if (k in t) return t[k];
      if (k === "createLinearGradient" || k === "createRadialGradient") return () => grad;
      if (k === "getImageData" || k === "createImageData") return (x, y, iw = 1, ih = 1) => ({ data: new Uint8ClampedArray(iw * ih * 4), width: iw, height: ih });
      return noop;
    },
    set(t, k, v) { t[k] = v; return true; },
  });
  return { width: w, height: h, getContext: () => ctx };
}
Art.setCanvasFactory(stubCanvas);
const near = (a, b, eps = 1e-6, msg = "") => assert.ok(Math.abs(a - b) <= eps, `${msg} ${a} ≉ ${b}`);

describe("units", () => {
  test("4 A = 1 L, 64 A per 16 L tile", () => {
    assert.equal(Art.A_PER_L, 4);
    assert.equal(Art.A_PER_TILE, 64);
    assert.equal(Art.aToL(64), 16);
    assert.equal(Art.lToA(16), 64);
  });
});

describe("framing (§1 Framing 1–5)", () => {
  test("column targets interpolate between the width anchors and hold at the ends", () => {
    assert.equal(Art.targetColumns(300), 9);
    assert.equal(Art.targetColumns(390), 10);
    assert.equal(Art.targetColumns(1280), 22);
    assert.equal(Art.targetColumns(2560), 28);
    near(Art.targetColumns(545), 12.5, 1e-9, "halfway 390→700");
  });
  test("39 px tile at 390×844 and 58.18 px at 1280×800; capped at 76", () => {
    near(Art.fieldTileCss(390, 844), 39, 1e-9);
    near(Art.fieldTileCss(1280, 800), 58.1818, 1e-3);
    assert.equal(Art.fieldTileCss(3000, 2000), 76);
    // height-limited: never more than 9 rows
    near(Art.fieldTileCss(1280, 360), 40, 1e-9);
  });
  test("backing density: 390×844 at DPR 3 is 1170×2532; large displays cap the world buffer only", () => {
    const d = Art.backingDensity(3, 390, 844);
    assert.equal(d, 3);
    assert.deepEqual(Art.backingSize(390, 844, d), [1170, 2532]);
    assert.equal(Art.backingDensity(1, 1280, 800), 1);
    near(Art.backingDensity(2, 1280, 800), Math.sqrt(3200000 / (1280 * 800)), 1e-9, "√(3.2M / area)");
    assert.equal(Art.backingDensity(3, 390, 844, 2), 2, "tier 2 caps at 2");
    assert.equal(Art.backingDensity(3, 390, 844, 3), 1.5, "tier 3 caps at 1.5");
  });
  test("a projected 117 px tile uses the 128 raster, a 58 px tile the 64 raster", () => {
    assert.equal(Art.rasterFor(39 * 3), 128);
    assert.equal(Art.rasterFor(58.18), 64);
    assert.equal(Art.rasterFor(80), 96);
    assert.equal(Art.rasterFor(300), 128);
  });
  test("phone roaming reserves aim the hero at (195, 388); desktop at the centre", () => {
    const a = Art.playArea(390, 844, Art.PHONE_RESERVE);
    assert.equal(a.aimX, 195);
    assert.equal(a.aimY, 388);
    const d = Art.playArea(1280, 800);
    assert.deepEqual([d.aimX, d.aimY], [640, 400]);
  });
  test("small rooms: Ottawa's 12×9 house fits whole; too small → null (scroll)", () => {
    near(Art.roomTileCss(390, 844 - 108 - 176, 12, 9), 390 / 12.5, 1e-9);
    assert.equal(Art.roomTileCss(1280, 800, 12, 9), 80);
    assert.equal(Art.roomTileCss(390, 560, 22, 6), null);
  });
  test("stakeout-style fit: lesser of 42, width / 20, height / 15, floor configurable", () => {
    near(Art.fitTileCss(390 - 24, 844, 20, 15, { maxTile: 42, minTile: 0 }), 18.3, 1e-9);
    assert.equal(Art.fitTileCss(1280, 800, 20, 15, { maxTile: 42, minTile: 0 }), 42);
    assert.equal(Art.fitTileCss(200, 200, 40, 40), Art.MIN_FIT_TILE, "never below 26 by default");
  });
});

describe("camera", () => {
  test("only the translation is rounded, and the inverse is exact", () => {
    for (let i = 0; i < 200; i++) {
      const k = 1 + Math.random() * 14, camX = Math.random() * 6000, camY = Math.random() * 3000;
      const tr = Art.cameraTransform(camX, camY, k);
      assert.equal(tr.k, k);
      assert.ok(Number.isInteger(tr.e) && Number.isInteger(tr.f));
      const wx = camX + Math.random() * 400, wy = camY + Math.random() * 300;
      const [bx, by] = Art.worldToBacking(wx, wy, tr);
      const [rx, ry] = Art.backingToWorld(bx, by, tr);
      near(rx, wx, 1e-7); near(ry, wy, 1e-7);
    }
  });
  test("a tap at a tile's on-screen centre maps back to that tile, after any resize", () => {
    for (const [cssW, cssH, dpr] of [[390, 844, 3], [1280, 800, 1], [740, 360, 2], [320, 568, 2]]) {
      const d = Art.backingDensity(dpr, cssW, cssH);
      const [bw] = Art.backingSize(cssW, cssH, d);
      const k = (Art.fieldTileCss(cssW, cssH) / 16) * (bw / cssW);
      const tr = Art.cameraTransform(2117.37, 1093.11, k);
      for (const [tx, ty] of [[133, 72], [140, 75], [134, 69]]) {
        const [bx, by] = Art.worldToBacking(tx * 16 + 8, ty * 16 + 8, tr);
        const cssX = bx / (bw / cssW), cssY = by / (bw / cssW);
        const [wx, wy] = Art.backingToWorld(cssX * (bw / cssW), cssY * (bw / cssW), tr);
        assert.deepEqual([Math.floor(wx / 16), Math.floor(wy / 16)], [tx, ty], `${cssW}×${cssH}`);
      }
    }
  });
  test("exponential follow (82 ms), lead after 180 ms of travel, released over 160 ms", () => {
    const m = Art.createFollow();
    Art.stepFollow(m, { tx: 0, ty: 0, dt: 0.016 });
    assert.equal(m.x, 0);
    Art.stepFollow(m, { tx: 100, ty: 0, dt: 0.082 });
    near(m.x, 100 * (1 - Math.exp(-1)), 1e-6, "one time constant");
    // travel right: no lead before 180 ms, full 0.55 tile after the ramp
    const f = Art.createFollow();
    Art.stepFollow(f, { tx: 0, ty: 0, dt: 0 });
    for (let t = 0; t < 170; t += 10) Art.stepFollow(f, { tx: 0, ty: 0, dt: 0.01, moving: true, dx: 1, dy: 0 });
    assert.equal(f.leadX, 0, "no lead before 180 ms");
    for (let t = 0; t < 400; t += 10) Art.stepFollow(f, { tx: 0, ty: 0, dt: 0.01, moving: true, dx: 1, dy: 0 });
    near(f.leadX, 0.55 * 16, 1e-9, "full lead");
    for (let t = 0; t < 80; t += 10) Art.stepFollow(f, { tx: 0, ty: 0, dt: 0.01, moving: false });
    near(f.leadX, 0.55 * 16 / 2, 1e-9, "half released at 80 ms");
    for (let t = 0; t < 100; t += 10) Art.stepFollow(f, { tx: 0, ty: 0, dt: 0.01, moving: false });
    assert.equal(f.leadX, 0, "released by 160 ms");
    // frozen holds the lead; a cut snaps and clears it
    const g = Art.createFollow();
    for (let t = 0; t < 600; t += 10) Art.stepFollow(g, { tx: 0, ty: 0, dt: 0.01, moving: true, dx: 0, dy: 1 });
    Art.stepFollow(g, { tx: 0, ty: 0, dt: 0.2, moving: false, frozen: true });
    near(g.leadY, 8.8, 1e-9, "frozen in speech");
    Art.stepFollow(g, { tx: 50, ty: 60, dt: 0.016, snap: true });
    assert.deepEqual([g.x, g.y, g.leadX, g.leadY], [50, 60, 0, 0]);
  });
  test("viewAxis clamps to the world, and centres a room smaller than the play area in it", () => {
    const s = 39 / 16;
    assert.equal(Art.viewAxis(10, 195, s, 390, 6144, 0, 390), 0, "clamped at the west edge");
    near(Art.viewAxis(3000, 195, s, 390, 6144, 0, 390), 3000 - 195 / s, 1e-9);
    // a 12-tile room at 31.2 px fills 374 px of a 390 px area: centred in the area
    const rs = 31.2 / 16, x = Art.viewAxis(50, 195, rs, 390, 192, 0, 390);
    near(x * rs, (192 * rs - 390) / 2, 1e-9);
  });
});

describe("caches and budgets (§1 Frame budget)", () => {
  test("an 8×8 chunk at 64 is about 1 MiB; 28 MiB holds a phone view plus its walking edge", () => {
    const b = Art.chunkBytes(64);
    assert.ok(b > Art.MiB && b < 1.1 * Art.MiB, String(b));
    assert.ok(Art.chunkBytes(48) < 0.6 * Art.MiB);
    const { withEdge } = Art.chunksForView(10, 21.6);
    assert.ok(withEdge * b <= Art.BUDGET.ground, `${withEdge} chunks`);
  });
  test("LRU evicts least-recently-used by bytes, never a pinned key", () => {
    const dropped = [];
    const c = new Art.LruCache(3000, (k) => dropped.push(k));
    c.set("a", 1, 1000); c.set("b", 2, 1000); c.set("c", 3, 1000);
    c.get("a");                      // a is now the most recent
    c.set("d", 4, 1000);             // over budget: b goes
    assert.deepEqual(dropped, ["b"]);
    assert.equal(c.bytes, 3000);
    c.set("e", 5, 1000, (k) => k === "c"); // c is pinned (visible this frame): a goes instead
    assert.deepEqual(dropped, ["b", "a"]);
    assert.ok(c.has("c") && c.has("d") && c.has("e"));
    c.delete("c");
    assert.equal(c.bytes, 2000);
    c.clear();
    assert.equal(c.size, 0);
    assert.equal(c.bytes, 0);
  });
});

describe("performance tiers", () => {
  test("60 slow frames → tier 1 now; further steps wait for a covered cut; recovery after 10 s good", () => {
    const t = Art.createTierController(0);
    for (let i = 0; i < 59; i++) t.feed(20, 17);
    assert.equal(t.tier, 0);
    t.feed(20, 17);
    assert.equal(t.tier, 1, "halve decorations at once");
    for (let i = 0; i < 60; i++) t.feed(20, 17);
    assert.equal(t.tier, 1, "density waits for a cut");
    assert.equal(t.onCut(), 2);
    for (let i = 0; i < 700; i++) t.feed(16.7, 9);
    assert.equal(t.onCut(), 1, "one tier back after 10 s under 15 ms");
    // hitches (> 100 ms) and inactive frames never count
    const u = Art.createTierController(0);
    for (let i = 0; i < 200; i++) u.feed(i % 2 ? 250 : 20, 5, i % 3 !== 0);
    assert.equal(u.tier, 0);
    const locked = Art.createTierController(2, { locked: true });
    for (let i = 0; i < 300; i++) locked.feed(40, 30);
    assert.equal(locked.onCut(), 2);
  });
  test("tier table keeps the essentials at every level", () => {
    assert.equal(Art.TIERS.length, 4);
    assert.deepEqual(Art.TIERS.map((t) => t.groundRaster), [64, 64, 48, 48]);
    assert.deepEqual(Art.TIERS.map((t) => t.decor), [1, 0.5, 0.5, 0.5]);
  });
});

describe("surfaces", () => {
  test("bake: bounds in L come from size + pivot, not from the canvas", () => {
    const s = Art.bake({ size: [128, 156], pivot: [64, 150], draw() {} }, { raster: 128 });
    assert.equal(s.canvas.width, (128 + 4) * 2, "2 A padding, raster 128 = 2 px per A");
    assert.equal(s.pxPerA, 2);
    near(s.bounds.x, -(64 + 2) / 4); near(s.bounds.y, -(150 + 2) / 4);
    near(s.bounds.w, 132 / 4); near(s.bounds.h, 160 / 4);
    // the same art at 64 has identical world bounds
    const s64 = Art.bake({ size: [128, 156], pivot: [64, 150], draw() {} }, { raster: 64 });
    assert.deepEqual(s64.bounds, s.bounds);
  });
  test("legacy fallback keeps the old placement: a 16×26 sprite on its tile's bottom-centre", () => {
    const legacy = { width: 16, height: 26 };
    const s = Art.legacySurface(legacy, [8, 26], { raster: 64 });
    assert.ok(s.fallback);
    // drawn top-left = pivot + bounds (+ the 2 A padding) = the old (x·16, y·16 + 16 − 26)
    near(s.bounds.x + 2 / 4, -8); near(s.bounds.y + 2 / 4, -26);
    near(s.bounds.w - 4 / 4, 16); near(s.bounds.h - 4 / 4, 26);
  });
  test("character sheets: 64×80 cells, pivot (32, 80) lands on (px + 8, py + 16)", () => {
    const sh = Art.bakeSheet({ cell: [64, 80], pivot: [32, 80], pad: 8, frames: 3, draw() {} }, { raster: 64 });
    assert.equal(sh.cells.length, 4);
    assert.equal(sh.cells[0].length, 3);
    const c = sh.cells[2][1];
    near(c.bounds.x, -(8 + 32) / 4); near(c.bounds.y, -(8 + 80) / 4);
    // the 16×20 L destination of the old sprite sits inside the padded bounds
    near(c.bounds.x + 2, -8); near(c.bounds.y + 2, -20);
    const legacy = Art.legacySheet({ width: 48, height: 80 }, 16, 20, 3, 4, [8, 20], { raster: 64 });
    near(legacy.cells[1][2].bounds.x + 0.5, -8); near(legacy.cells[1][2].bounds.y + 0.5, -20);
  });
  test("four-beat walkers: reach on the first half of a step, pass on the second", () => {
    const five = { frames: 5 };
    assert.equal(Art.poseColumn(five, 1, { moving: true, k: 0.2, parity: true }), Art.POSE.LEFT);
    assert.equal(Art.poseColumn(five, 0, { moving: true, k: 0.7, parity: true }), Art.POSE.PASS_L);
    assert.equal(Art.poseColumn(five, 2, { moving: true, k: 0.3, parity: false }), Art.POSE.RIGHT);
    assert.equal(Art.poseColumn({ frames: 3 }, 2, { moving: true, k: 0.3, parity: false }), 2, "3-column looks keep the engine frame");
  });
});

describe("registries + fallback inventory", () => {
  test("inventory lists what is still legacy, and drops ids once art registers", () => {
    Art._resetForTests();
    Art.declareUniverse("ground", [G.GRASS, G.COBBLE]);
    Art.declareUniverse("object", [O.OAK, O.LAMP]);
    let inv = Art.fallbackInventory();
    assert.equal(inv.remaining, 4);
    assert.deepEqual(inv.ground.missing.sort(), [G.GRASS, G.COBBLE].sort());
    Art.registerGround(G.COBBLE, { base() {} });
    Art.registerObject(O.OAK, { size: [8, 8], pivot: [4, 8], draw() {} });
    Art.noteFallback("object", O.LAMP);
    inv = Art.fallbackInventory();
    assert.equal(inv.remaining, 2);
    assert.deepEqual(inv.ground.missing, [G.GRASS]);
    assert.deepEqual(inv.object.seen, [O.LAMP]);
    assert.throws(() => Art.registerObject(O.PINE, { draw() {} }), /missing size/);
    Art._resetForTests();
  });
  test("every art module registers its worked example and each one bakes", async () => {
    Art._resetForTests();
    const mods = ["terrain", "shores", "plants", "props", "buildings", "transit", "people", "animals", "portraits", "duelists", "light"];
    // fresh module instances: append a query so the registrations run again
    for (const m of mods) await import(`../public/travels/js/game/art/${m}.js?t=${Date.now()}`);
    assert.ok(Art.artGround(G.COBBLE), "terrain: COBBLE");
    assert.ok(Art.registered("edge").includes("beach"), "shores: beach");
    assert.ok(Art.artObject(O.OAK) && Art.artObject(O.LAMP), "plants: OAK, props: LAMP");
    assert.ok(Art.artBuilding({ style: "na" }), "buildings: na");
    assert.ok(Art.artVehicle("surfboard"), "transit: surfboard");
    assert.ok(Art.artLook("hiker") && Art.artLook("goose_lookalike", "goose"), "people: hiker, animals: goose by kind");
    assert.ok(Art.artPortrait("hiker") && Art.artDuelist("example_duelist"), "portraits, duelists");
    assert.ok(Art.artLight("lamp") && Art.artLightSource(O.LAMP), "light: lamp");
    // bake each with the stub canvas: no throw, sane metadata
    const t = Art.makeTileContext({ id: "t", groundAt: () => G.SAND, objectAt: () => 0 });
    t.set(10, 10);
    const ctx = stubCanvas().getContext();
    Art.artGround(G.COBBLE).base(ctx, t);
    for (const e of Art.artEdges().values()) { e.applies(t); e.draw(ctx, t); }
    for (const id of [O.OAK, O.LAMP]) assert.ok(Art.bake(Art.artObject(id), { variant: 1 }).bounds.h > 0);
    const b = { x: 132, y: 68, w: 3, h: 3, style: "na", variant: 0 };
    const spec = Art.artBuilding(b);
    const s = Art.bake({ ...spec, size: [192, 192], pivot: [0, 192] }, { extra: { b, w: 3, h: 3, variant: 0 } });
    assert.ok(s.emissive, "lit windows mask");
    assert.ok(spec.windows({ b, w: 3, h: 3, variant: 0 }).every((w) => w.y < 0), "windows are pivot-relative (above the baseline)");
    assert.ok(Art.bakeSheet(Art.artLook("hiker"), { look: { skin: "#E8B890" } }).cells[3][2]);
    assert.ok(Art.bakeSheet(Art.artLook("x", "goose")).cells[0][0]);
    assert.ok(Art.bake(Art.artVehicle("surfboard")).bounds.w > 0);
    const d = Art.artDuelist("example_duelist");
    for (const pose of d.poses) assert.ok(Art.bake(d, { extra: { pose } }).bounds.h > 100);
    Art._resetForTests();
  });
});
