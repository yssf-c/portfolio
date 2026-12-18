// TRANSITIONS — the staging between moments in /travels: the story runtime's
// camera and cut verbs (js/ui/transitions.js), the toast line that waits out
// scenes (js/ui/toast.js), and source checks that main.js never moves Youssef
// outside a transition helper, that every chapter gets one title card, and
// that every new runtime verb is documented and mocked.
//
// Run: node --test scripts/travels-transitions.test.mjs
import assert from "node:assert/strict";
import { test, describe } from "node:test";
import { readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

import { createTransitions, EASE } from "../public/travels/js/ui/transitions.js";
import { MAIN_LINE } from "../public/travels/js/game/story.js";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "public", "travels");
const read = (...p) => readFileSync(join(ROOT, ...p), "utf8");
const MAIN = read("js", "main.js");
const tick = () => new Promise((r) => setImmediate(r));

// ── a fake engine / renderer / veil the runtime can drive ──
function rig({ panTo = false, shake = false, reduced = false } = {}) {
  const log = [];
  let t = 0;
  const player = { x: 10, y: 10, px: 160, py: 160, dir: "down", frame: 2 };
  const cam = { x: 0, y: 0, vw: 320, vh: 240 };
  const engine = {
    player,
    focus: null,
    paused: 0,
    setFocus(f) { this.focus = f; log.push(f ? "focus" : "focus:null"); },
    teleport(x, y, dir) { player.x = x; player.y = y; player.px = x * 16; player.py = y * 16; player.dir = dir; log.push(`teleport:${x},${y},${dir}`); },
    async withPause(fn) { this.paused++; log.push("pause"); try { return await fn(); } finally { this.paused--; log.push("unpause"); } },
  };
  if (panTo) engine.panTo = (x, y, o) => { log.push(x === null ? `panTo:null:${y.ms}` : `panTo:${x},${y}:${o.ms}:${o.ease}`); return Promise.resolve(true); };
  if (shake) engine.shake = (s, ms) => log.push(`engine-shake:${s}:${ms}`);
  const renderer = {
    cam,
    follow(px, py, dt, snap) { if (snap) { cam.x = px + 8 - cam.vw / 2; cam.y = py + 8 - cam.vh / 2; } },
  };
  const veil = {
    async fade(ms) { log.push(`fade:${ms}`); },
    async unfade(ms) { log.push(`unfade:${ms}`); },
  };
  // start the camera on the player
  renderer.follow(player.px, player.py, 0, true);
  const fx = createTransitions({
    engine, renderer, veil, tile: 16,
    wait: async (ms) => { log.push(`wait:${ms}`); },
    now: () => t,
    reducedMotion: () => reduced,
    shakeFallback: (s, ms) => log.push(`css-shake:${s}:${ms}`),
    afterPlace: (x, y) => log.push(`after:${x},${y}`),
  });
  const centre = () => ({ px: cam.x + cam.vw / 2 - 8, py: cam.y + cam.vh / 2 - 8 });
  return { fx, engine, renderer, log, player, cam, centre, step: (ms) => { t += ms; fx.tick(); } };
}

describe("transitions runtime (js/ui/transitions.js)", () => {
  test("ease curves start at 0, end at 1 and inOut is symmetric", () => {
    for (const [name, f] of Object.entries(EASE)) {
      assert.equal(f(0), 0, name);
      assert.equal(f(1), 1, name);
    }
    assert.ok(Math.abs(EASE.inOut(0.25) + EASE.inOut(0.75) - 1) < 1e-9);
    assert.ok(EASE.inOut(0.1) < 0.1 && EASE.out(0.1) > 0.1);
  });

  test("pan (no engine.panTo yet): the camera glides on rendered frames and the promise resolves on arrival", async () => {
    const r = rig();
    let arrived = false;
    const p = r.fx.pan(20, 10, { ms: 1000 }).then(() => { arrived = true; });
    const f = r.engine.focus;
    assert.ok(f, "the engine follows a focus object");
    const xs = [];
    for (let i = 0; i < 10; i++) { r.step(100); xs.push(r.centre().px); assert.equal(r.engine.focus, f, "one focus object, moved in place (no per-frame allocation)"); }
    await p;
    assert.ok(arrived);
    assert.equal(r.centre().px, 320, "lands exactly on tile 20");
    for (let i = 1; i < xs.length; i++) assert.ok(xs[i] >= xs[i - 1], "never goes backwards");
    assert.ok(xs[0] - 160 < xs[5] - xs[4], "eases in (the first step is smaller than a middle one)");
    assert.ok(r.fx.panning === false);
  });

  test("panBack returns to Youssef, then hands the camera back (focus null)", async () => {
    const r = rig();
    const go = r.fx.pan(30, 4, { ms: 400 });
    for (let i = 0; i < 5; i++) r.step(100);
    await go;
    const back = r.fx.panBack({ ms: 500 });
    r.player.px += 16; // he can still be moving: the glide aims at where he is
    for (let i = 0; i < 6; i++) r.step(100);
    await back;
    assert.equal(r.engine.focus, null);
    assert.equal(r.centre().px, r.player.px);
    assert.equal(r.centre().py, r.player.py);
  });

  test("a newer pan takes over from wherever the camera is (the older promise settles)", async () => {
    const r = rig();
    let first = null;
    const a = r.fx.pan(40, 10, { ms: 1000 }).then((v) => { first = v; });
    r.step(300);
    const mid = r.centre().px;
    const b = r.fx.pan(10, 30, { ms: 500 });
    await a;
    assert.equal(first, false, "interrupted, not arrived");
    r.step(1);
    assert.ok(Math.abs(r.centre().px - mid) < 2, "no jump: the new pan starts at the old pan's spot");
    for (let i = 0; i < 6; i++) r.step(100);
    await b;
    assert.equal(r.centre().py, 480);
  });

  test("the engine's camera contract wins when it exists: panTo(x, y, { ms, ease }) / panTo(null, { ms })", async () => {
    const r = rig({ panTo: true });
    await r.fx.pan(5, 6, { ms: 700, ease: "out" });
    await r.fx.panBack({ ms: 300 });
    await r.fx.camera(7, 8, { slow: true });
    await r.fx.camera(null);
    assert.deepEqual(r.log.filter((l) => l.startsWith("panTo")), ["panTo:5,6:700:out", "panTo:null:300", "panTo:7,8:1400:inOut", "panTo:null:450"]);
  });

  test("camera(x, y, opts) keeps the old call: quick by default, the slow dolly with { slow }, returns the arrival promise", async () => {
    const r = rig();
    const p = r.fx.camera(12, 10);
    assert.ok(p && typeof p.then === "function", "awaitable");
    r.step(449);
    assert.ok(r.fx.panning);
    r.step(2);
    await p;
    const q = r.fx.camera(20, 10, { slow: true });
    r.step(1000);
    assert.ok(r.fx.panning, "the slow dolly takes 1.4 s");
    r.step(401);
    await q;
  });

  test("reduced motion: a pan is a cut and a shake is skipped", async () => {
    const r = rig({ reduced: true });
    await r.fx.pan(30, 30, { ms: 900 });
    assert.equal(r.centre().px, 480);
    assert.ok(!r.fx.panning);
    r.fx.shake(3, 200);
    assert.ok(!r.log.some((l) => l.includes("shake")));
  });

  test("shake: the engine's own when it has one, else the canvas fallback", () => {
    const a = rig({ shake: true });
    a.fx.shake(3, 250);
    assert.ok(a.log.includes("engine-shake:3:250"));
    const b = rig();
    b.fx.shake();
    assert.ok(b.log.includes("css-shake:2:280"));
  });

  test("place(x, y, dir) is fade → teleport (standing frame) → unfade, with Youssef held still", async () => {
    const r = rig();
    await r.fx.place(3, 4, "up");
    const seq = r.log.filter((l) => /^(pause|unpause|fade|teleport|after|unfade)/.test(l));
    assert.deepEqual(seq, ["pause", "fade:180", "teleport:3,4,up", "after:3,4", "unfade:260", "unpause"]);
    assert.equal(r.player.frame, 0);
  });

  test("place keeps the facing when no dir is given", async () => {
    const r = rig();
    r.player.dir = "left";
    await r.fx.place(1, 1);
    assert.ok(r.log.includes("teleport:1,1,left"));
  });

  test("dip always comes back from black, even if the middle throws", async () => {
    const r = rig();
    await assert.rejects(r.fx.dip(() => { throw new Error("boom"); }));
    assert.ok(r.log.includes("unfade:320"));
    assert.equal(r.engine.paused, 0);
  });

  test("an establishing shot: hold(x, y) is on the landmark at once; glideHome lands on Youssef; skip() lands it now", async () => {
    const r = rig();
    r.fx.hold(40, 2);
    assert.equal(r.centre().px, 640, "the first frame is already the landmark");
    const g = r.fx.glideHome({ hold: 50, ms: 1000 });
    await tick(); await new Promise((res) => setTimeout(res, 60)); // the beat on the landmark
    r.step(300);
    assert.ok(r.fx.panning);
    r.fx.skip();
    assert.equal(await g, true);
    assert.equal(r.engine.focus, null);
    assert.equal(r.centre().px, r.player.px, "skipped: on Youssef at once");
  });

  test("skipping during the landmark beat cuts straight to Youssef", async () => {
    const r = rig();
    r.fx.hold(40, 2);
    const g = r.fx.glideHome({ hold: 5000, ms: 1000 });
    r.fx.skip();
    assert.equal(await g, false);
    assert.equal(r.centre().px, r.player.px);
  });
});

// ── the toast line: a minimal DOM for js/ui/dom.js ──
class FakeNode {
  constructor(tag) { this.tag = tag; this.children = []; this.className = ""; this.textContent = ""; this.attrs = {}; this.style = {}; this.dataset = {}; this.firstChild = null; }
  get classList() {
    const list = () => this.className.split(/\s+/).filter(Boolean);
    const add = (...c) => { this.className = [...new Set([...list(), ...c])].join(" "); };
    const remove = (...c) => { this.className = list().filter((x) => !c.includes(x)).join(" "); };
    return {
      add,
      remove,
      contains: (c) => list().includes(c),
      toggle: (c, on) => { if (on ?? !list().includes(c)) add(c); else remove(c); },
    };
  }
  setAttribute(k, v) { this.attrs[k] = v; }
  addEventListener() {}
  append(...c) { this.children.push(...c); this.firstChild = this.children[0] || null; }
  removeChild(c) { this.children = this.children.filter((x) => x !== c); this.firstChild = this.children[0] || null; }
}
globalThis.Node = FakeNode;
globalThis.document = { createElement: (t) => new FakeNode(t), createTextNode: (t) => { const n = new FakeNode("#text"); n.textContent = t; return n; } };

describe("toast line (js/ui/toast.js)", async () => {
  const T = await import("../public/travels/js/ui/toast.js");
  const root = new FakeNode("div");
  T.initToast(root);
  const shown = () => root.children.find((c) => c.className === "toast-text")?.textContent || null;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  test("held under a scene: a new toast waits; it plays a beat after the scene ends", async () => {
    T.setToastHeld(true);
    T.showToast("✎", "NOTED · a clue", 200);
    assert.equal(shown(), null, "nothing under the dialogue / letterbox");
    assert.deepEqual(T.toastQueue(), ["NOTED · a clue"]);
    T.setToastHeld(false);
    assert.equal(shown(), null, "not in the same frame the scene ends");
    await sleep(450);
    assert.equal(shown(), "NOTED · a clue");
    await sleep(260);
  });

  test("a toast on screen when a scene starts steps out and comes back first with its time left", async () => {
    await sleep(400);
    T.showToast("★", "first", 3000);
    T.showToast("★", "second", 200);
    await sleep(30);
    assert.equal(shown(), "first");
    T.setToastHeld(true);
    assert.ok(!root.classList.contains("is-on"), "gone while the scene plays");
    assert.deepEqual(T.toastQueue(), ["first", "second"]);
    T.setToastHeld(false);
    await sleep(420);
    assert.equal(shown(), "first");
    T.setToastHeld(true); // clean up for the next test
    T.setToastQuiet(true); T.setToastQuiet(false);
    T.setToastHeld(false);
  });

  test("setToastHeld is idempotent (main.js calls it every frame)", () => {
    T.setToastHeld(true); T.setToastHeld(true);
    assert.equal(T.toastHeld(), true);
    T.setToastHeld(false); T.setToastHeld(false);
    assert.equal(T.toastHeld(), false);
  });

  test("story quiet still drops everything", () => {
    T.setToastHeld(true);
    T.showToast("x", "dropped", 100);
    T.setToastQuiet(true);
    assert.deepEqual(T.toastQueue(), []);
    T.showToast("x", "also dropped", 100);
    assert.deepEqual(T.toastQueue(), []);
    T.setToastQuiet(false);
    T.setToastHeld(false);
  });
});

describe("main.js: every move is staged", () => {
  // the helpers a move may live in (moveTo is the one place that calls the engine)
  const fnBody = (name) => {
    const i = MAIN.indexOf(`function ${name}(`);
    assert.ok(i >= 0, `${name} exists`);
    const open = MAIN.indexOf(") {", i) + 2; // past any default-parameter braces
    let depth = 0;
    for (let k = open; k < MAIN.length; k++) {
      if (MAIN[k] === "{") depth++;
      else if (MAIN[k] === "}" && --depth === 0) return MAIN.slice(i, k + 1);
    }
    return "";
  };
  const code = MAIN.replace(/\/\/.*$/gm, "").replace(/\/\*[\s\S]*?\*\//g, "");

  test("engine.setMap / engine.teleport appear only inside moveTo (no deliberate exceptions left)", () => {
    const calls = [...code.matchAll(/engine\.(setMap|teleport)\(/g)];
    const mover = fnBody("moveTo");
    assert.equal(calls.length, 2, "one setMap and one teleport, both in moveTo");
    for (const m of calls) assert.ok(mover.includes(m[0]), `${m[0]} lives in moveTo`);
  });

  test("moveTo is only called under a cover: the iris, the travel theater, a dip or black", () => {
    const covers = ["doorway", "travel", "stepToSpot", "battleLost", "achillesDuel", "fate", "onReset", "flyTo", "flight", "drive", "ferry"];
    const lines = code.split("\n");
    const callers = lines.map((l, i) => [l, i]).filter(([l]) => /\bmoveTo\(/.test(l) && !/function moveTo/.test(l));
    assert.ok(callers.length >= 8);
    for (const [l, i] of callers) {
      const ctx = lines.slice(Math.max(0, i - 40), i + 1).join("\n");
      const covered = /cutscene\.wipe\(|fly\.run\(|travel\(|fx\.(dip|fade)\(/.test(ctx);
      assert.ok(covered, `moveTo on line ${i + 1} is under a cover: ${l.trim()}`);
      assert.ok(covers.some((c) => ctx.includes(c)), `line ${i + 1} sits in a known transition`);
    }
  });

  test("fly.run only inside travel(); cutscene.wipe only inside doorway(); no ad-hoc .blackout divs", () => {
    assert.equal([...code.matchAll(/fly\.run\(/g)].length, 1);
    assert.ok(fnBody("travel").includes("fly.run("));
    assert.equal([...code.matchAll(/cutscene\.wipe\(/g)].length, 1);
    assert.ok(fnBody("doorway").includes("cutscene.wipe("));
    assert.doesNotMatch(code, /className = 'blackout'/);
  });

  test("set pieces move Youssef only through relocate (a sweep), never a bare teleport", () => {
    const sp = read("js", "ui", "setpiece.js").replace(/\/\/.*$/gm, "");
    const calls = [...sp.matchAll(/engine\.teleport\(/g)];
    assert.equal(calls.length, 1);
    const i = sp.indexOf("function relocate(");
    assert.ok(i >= 0 && sp.indexOf("engine.teleport(", i) - i < 300, "the one teleport is relocate's");
    assert.match(MAIN, /sweep: \(fn\) => veil\.sweep\(fn\)/);
  });

  test("a battle closes the shutter on the way in and opens it on the way out; a loss drains to black", () => {
    const fight = fnBody("fightFoe");
    assert.ok(fight.indexOf("battleIn()") < fight.indexOf("duel.battle(") && fight.indexOf("duel.battle(") < fight.indexOf("await battleOut()"));
    const lost = fnBody("battleLost");
    assert.ok(lost.indexOf("fx.fade(") < lost.indexOf("moveTo(") && lost.indexOf("moveTo(") < lost.indexOf("fx.unfade("));
    assert.ok(lost.indexOf("fx.unfade(") < lost.indexOf("LOSS_TEXT.woke"), "the line comes once the frame is back");
  });

  test("the first landing in a town opens on its landmark and glides down; later trips land normally", () => {
    const tr = fnBody("travel");
    assert.match(tr, /const first = !!town && !state\.hasVisitedTown\?\.\(town\)/);
    assert.match(tr, /if \(first\) shot = holdEstablishing\(town\)/);
    assert.match(tr, /if \(shot\) await establish\(\)/);
    assert.match(fnBody("establish"), /fx\.glideHome\(\{ hold: 140, ms: 1000 \}\)/);
  });
});

describe("chapter beats", () => {
  const handoff = (() => {
    const m = MAIN.match(/const CARD_AT_HANDOFF = new Set\(\[([^\]]*)\]\)/);
    assert.ok(m, "main.js lists the chapters whose title plays at the hand-off");
    return new Set([...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1]));
  })();
  const storyDir = join(ROOT, "js", "story");
  const sources = Object.fromEntries(readdirSync(storyDir).filter((f) => f.endsWith(".js")).map((f) => [f, readFileSync(join(storyDir, f), "utf8")]));

  test("every main-line chapter but the postgame gets a title card: its own ui.banner call, or the hand-off", () => {
    for (const id of MAIN_LINE.filter((c) => c !== "postgame")) {
      const own = Object.values(sources).some((src) => src.includes(`ui.banner('${id}')`));
      assert.ok(own || handoff.has(id), `${id} has a title card`);
    }
  });

  test("the hand-off list only names chapters that do not ask for their title at once", () => {
    for (const id of handoff) {
      assert.ok(MAIN_LINE.includes(id), `${id} is a main-line chapter`);
      const file = Object.entries(sources).find(([, src]) => new RegExp(`id: '${id}'`).test(src));
      assert.ok(file, `${id} has a module`);
      // Chapter 6 asks only on a resumed save (a reload): the card is the hand-off's otherwise
      const calls = (file[1].match(new RegExp(`ui\\.banner\\('${id}'\\)`, "g")) || []).length;
      assert.ok(calls === 0 || /if \(resumed\) await ui\.banner/.test(file[1]), `${id} would show its title twice`);
    }
  });

  test("the scene's first beats wait for a card in progress (GATED)", () => {
    const m = MAIN.match(/const GATED = \[([\s\S]*?)\];/);
    assert.ok(m);
    const gated = new Set([...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1]));
    for (const k of ["say", "ask", "wait", "walk", "goto", "flight", "drive", "fight", "photo", "card", "cutscene", "place", "fade"]) assert.ok(gated.has(k), k);
    assert.ok(!gated.has("banner"), "banner joins the card instead of waiting for it");
    assert.ok(!gated.has("toast"), "a toast is held by the toast line, not the gate");
  });

  test("no title card on the chapter event itself any more (it used to fire over the old scene and again on arrival)", () => {
    const ev = MAIN.slice(MAIN.indexOf("story.onEvent((type, p) =>"), MAIN.indexOf("// The pixel SVG icons"));
    assert.doesNotMatch(ev, /type === 'chapter'[^\n]*showChapterBanner/);
    assert.match(ev, /startChapterBeat\(p\.chapter, next\)/);
  });
});

describe("the runtime verbs are documented and mocked", () => {
  const kit = read("js", "story", "kit.js");
  const mock = readFileSync(join(ROOT, "..", "..", "scripts", "travels-campaign.test.mjs"), "utf8");
  for (const verb of ["pan", "panBack", "shake", "fade", "unfade", "place", "camera", "cinema", "letterbox"]) {
    test(`${verb}: in the kit.js header, main.js's runtime and the campaign mock`, () => {
      assert.match(kit, new RegExp(`//.*\\b${verb}\\(`), `kit.js documents ${verb}`);
      assert.match(MAIN, new RegExp(`\\n    (async )?${verb}(\\(|: )`), `main.js runtime has ${verb}`);
      assert.match(mock, new RegExp(`\\b${verb}\\(`), `the mock has ${verb}`);
    });
  }
});

describe("exits are short and flat", () => {
  const css = read("css", "game.css") + read("css", "menu.css") + read("css", "overlays.css");
  test("dialogue, menu and fridge leave in ≤ 160 ms and respect reduced motion", () => {
    assert.match(css, /\.dialogue\.is-closing \.dlg-box, \.dialogue\.is-closing \.dlg-choices \{ animation: dlgOut 0\.14s/);
    assert.match(css, /\.menu\.is-closing \{ opacity: 0; transition: opacity 0\.14s/);
    assert.match(css, /\.fridge\.is-closing \{ opacity: 0; transition-duration: 0\.14s/);
    assert.match(read("js", "ui", "dialogue.js"), /const CLOSE_MS = 140;/);
    const reduced = css.slice(css.indexOf("TRANSITIONS — js/ui/veil.js"));
    assert.match(reduced, /prefers-reduced-motion: reduce[\s\S]*dlg-box[\s\S]*fadeOutOnly/);
  });
  test("the veil and the chapter card are flat (no gradients, no glow)", () => {
    const game = read("css", "game.css");
    const block = game.slice(game.indexOf("TRANSITIONS — js/ui/veil.js"));
    assert.doesNotMatch(block, /gradient|box-shadow|text-shadow|filter:/);
  });
});
