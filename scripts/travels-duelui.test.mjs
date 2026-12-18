// Duels v2 "The Kit" — the battle SCREEN (js/ui/duel.js + css/duel.css +
// the v2 UI pixel art in pixelart/duels.js). The engine is built in parallel,
// so the screen reads it through small pure readers that tolerate a missing
// field: these tests pin both sides — v2 state drawn right, pre-v2 state drawn
// exactly as before (no MO row, no composure, no intent).
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "public", "travels");
const read = (...p) => readFileSync(join(ROOT, ...p), "utf8");
const DUEL = read("js", "ui", "duel.js");
const CSS = read("css", "duel.css");
const HTML = read("index.html");

const UI = await import(new URL("../public/travels/js/ui/duel.js", import.meta.url).href);
const BATTLE = await import(new URL("../public/travels/js/game/battle.js", import.meta.url).href);
const ART = await import(new URL("../public/travels/js/game/pixelart/duels.js", import.meta.url).href);
const { kitMomentum, kitSlot, kitFoe, normIntent, guessWeight, bonusWords, techWords, navTarget, kitCautious, breathIndex, WEIGHTS } = UI;

const FOE_MOVES = [
  { id: "tow_line", label: "TOW LINE", type: "WAVE", power: 18 },
  { id: "thermos", label: "THERMOS BREAK", type: "SOUL", heal: 20 },
  { id: "foghorn", label: "FOGHORN", type: "DELAY", power: 10, inflict: "delayed" },
];
const fakeV2 = (over = {}) => ({
  player: {
    momentum: 6, momentumMax: 10, cooldowns: [0, 2, 0],
    moves: [
      { id: "trail_dash", label: "TRAIL DASH", type: "SPEED", power: 18, cost: 0, rank: 2 },
      { id: "golden_hour", label: "GOLDEN HOUR", type: "GEAR", power: 40, cost: 5, cooldown: 2, link: { after: "GEAR", bonus: { power: 0.5 } } },
      { id: "trail_snack", label: "TRAIL SNACK", type: "SOUL", heal: 25, pp: 1, snack: true },
    ],
    ...over.player,
  },
  foe: {
    name: "HARBOUR PILOT", moves: FOE_MOVES,
    composure: 2, composureMax: 3, weak: ["GEAR", "WAVE", "SOUL"], revealed: ["WAVE"],
    intent: { move: 0, weight: "HEAVY" },
    ...over.foe,
  },
});

describe("Duels v2 screen: engine readers (v2 state)", () => {
  test("momentum: value + max, clamped; absent → null", () => {
    assert.deepEqual(kitMomentum(fakeV2()), { value: 6, max: 10 });
    assert.deepEqual(kitMomentum({ player: { mo: 14 } }), { value: 10, max: 10 }, "alias .mo, clamped to the max");
    assert.deepEqual(kitMomentum({ player: { momentum: 3 } }, { MOMENTUM_MAX: 12 }), { value: 3, max: 12 }, "engine constant");
    assert.equal(kitMomentum({ player: {} }), null);
  });

  test("a slot: cost, cooldown left/total, link ready, rank, snack, refusal kinds", () => {
    const b = fakeV2();
    const a = { move: b.player.moves[1], cost: 3, cooldownLeft: 2, linkReady: true, rank: 3, reason: "cooldown" };
    const s = kitSlot(b, a, 1);
    assert.equal(s.cost, 3, "the row's cost (a link discount) wins over the move's");
    assert.equal(s.cdLeft, 2);
    assert.equal(s.cdTotal, 2);
    assert.equal(s.link, true);
    assert.equal(s.rank, 3);
    assert.equal(s.cooling, true);
    assert.equal(s.short, false);
    const t = kitSlot(b, { move: b.player.moves[1], reason: "momentum" }, 1);
    assert.equal(t.cost, 5, "falls back to move.cost");
    assert.equal(t.cdLeft, 2, "falls back to b.player.cooldowns[i]");
    assert.equal(t.short, true);
    assert.equal(kitSlot(b, { move: b.player.moves[2] }, 2).snack, true);
    assert.equal(kitSlot(b, { move: b.player.moves[0], rank: 9 }, 0).rank, 3, "rank clamps to III");
    assert.equal(kitSlot(b, { move: b.player.moves[0], linked: true }, 0).link, true, "alias .linked");
  });

  test("the foe: composure, weak slots (only revealed types shown), flustered, intent", () => {
    const f = kitFoe(fakeV2());
    assert.equal(f.composure, 2);
    assert.equal(f.max, 3);
    assert.deepEqual(f.weak, [{ type: null, known: false }, { type: "WAVE", known: true }, { type: null, known: false }],
      "an unrevealed weakness never leaks its type");
    assert.equal(f.flustered, false);
    assert.equal(f.intent.label, "TOW LINE");
    assert.equal(f.intent.weight, "HEAVY");
    assert.equal(f.intent.type, "WAVE");
    const g = kitFoe(fakeV2({ foe: { weak: [{ type: "GEAR", revealed: true }, null], revealed: undefined, flustered: 2 } }));
    assert.deepEqual(g.weak, [{ type: "GEAR", known: true }, { type: null, known: false }]);
    assert.equal(g.flustered, true);
    const viaFn = kitFoe(fakeV2({ foe: { intent: undefined } }), { foeIntent: () => ({ move: "foghorn", weight: "CHARGE", left: 2 }) });
    assert.equal(viaFn.intent.label, "FOGHORN");
    assert.equal(viaFn.intent.turns, 2, "left → turns");
  });

  test("intents: by index, id or object; weight guessed when untagged; LUCID's second; cancelled", () => {
    const b = fakeV2();
    assert.equal(normIntent({ move: "thermos" }, b).weight, "HEAL");
    assert.equal(normIntent({ move: b.foe.moves[2] }, b).weight, "LIGHT", "a 10-power hit with a status is still a hit");
    assert.equal(normIntent({ move: 1, weight: "guard" }, b).weight, "GUARD", "tags are case-insensitive");
    assert.equal(normIntent({ move: "mystery_move" }, b).label, "MYSTERY MOVE");
    const two = normIntent({ move: 0, weight: "LIGHT", next: { move: 1, weight: "HEAL", next: { move: 2 } } }, b);
    assert.equal(two.next.label, "THERMOS BREAK");
    assert.equal(two.next.next, null, "only two deep");
    assert.equal(normIntent({ move: 0, cancelled: true }, b).cancelled, true);
    assert.equal(normIntent(null, b), null);
    assert.equal(guessWeight({ power: 0, effect: "guard" }), "GUARD");
    assert.equal(guessWeight({ power: 0, inflict: "jetlag" }), "HEX");
    assert.equal(guessWeight({ power: 16, hits: 2 }), "HEAVY");
    for (const w of WEIGHTS) assert.equal(normIntent({ move: 0, weight: w }, b).weight, w);
  });

  test("plain words: power, cost, cooldown, link (never key names)", () => {
    const b = fakeV2();
    const m = b.player.moves[1];
    const s = kitSlot(b, { move: m, linkReady: true }, 1);
    const w = techWords(m, s, { eff: "strong", foe: "HARBOUR PILOT", moves: b.player.moves });
    assert.match(w, /Power 40\./);
    assert.match(w, /Costs 5 MO\./);
    assert.match(w, /Cooldown 2 turns\./);
    assert.match(w, /Link: after a GEAR move, \+50% power\. Ready now\./);
    assert.match(w, /Strong against HARBOUR PILOT\./);
    assert.doesNotMatch(techWords(m, s, { eff: "strong", short: true }), /Strong against/, "the card already shows ▲ STRONG");
    assert.equal(bonusWords({ power: 0.5, refund: 2, hits: 1 }), "+50% power, 2 MO back, +1 hit");
    assert.equal(bonusWords({ inflict: { status: "jetlag" } }), "inflicts JET-LAG");
    const KEY = /\b(Space|Enter|Esc|Escape|WASD|arrow keys?|press [A-Z]\b|keyboard)\b/;
    assert.doesNotMatch(w, KEY);
  });

  test("CATCH BREATH exists only when the engine exports its index", () => {
    assert.equal(breathIndex({}), null);
    assert.equal(breathIndex({ CATCH_BREATH_INDEX: -3 }), -3);
    assert.equal(breathIndex({ BREATH_INDEX: "breath" }), "breath");
  });
});

describe("Duels v2 screen: the real v2 engine feeds the screen", () => {
  const b = BATTLE.createBattle({
    player: { name: "YOUSSEF", level: 10, moves: [{ id: "a", label: "A", type: "SPEED", power: 20 }, { id: "s", label: "SNACK", type: "SOUL", heal: 20, pp: 1 }] },
    foe: { name: "F", level: 10, maxHp: 100, moves: FOE_MOVES },
    rng: () => 0.5,
  });
  test("momentum starts at 3 of 10; every slot reads cleanly", () => {
    assert.deepEqual(kitMomentum(b, BATTLE), { max: 10, value: 3 });
    for (const a of BATTLE.availableMoves(b)) {
      const s = kitSlot(b, a, a.index);
      assert.equal(s.cooling, false);
      assert.ok(s.cdLeft === 0);
    }
  });
  test("a LUCID peek (b.foeNext) shows up as the intent", () => {
    const c = BATTLE.createBattle({ player: { traits: ["lucid"], moves: [{ id: "a", label: "A", type: "SPEED", power: 20 }] }, foe: { name: "F", maxHp: 100, moves: FOE_MOVES }, rng: () => 0.5 });
    BATTLE.lucidPeek(c);
    const it = kitFoe(c, BATTLE).intent;
    assert.ok(it && FOE_MOVES.some((m) => m.label === it.label));
  });
});

describe("Duels v2 screen: input", () => {
  // a 3-column grid of 6 + a bottom row of 2 (desktop), in screen pixels
  const R = (x, y, w = 100, h = 50) => ({ x, y, w, h });
  const desk = [R(0, 0), R(110, 0), R(220, 0), R(0, 60), R(110, 60), R(220, 60), R(0, 120, 160, 40), R(170, 120, 160, 40)];
  test("arrows move by geometry: same row / column first, nothing past the edge", () => {
    assert.equal(navTarget(desk, 0, 1, 0), 1);
    assert.equal(navTarget(desk, 2, 1, 0), -1);
    assert.equal(navTarget(desk, 1, 0, 1), 4);
    assert.equal(navTarget(desk, 4, 0, 1), 6, "down from the middle card lands on the nearer bottom button");
    assert.equal(navTarget(desk, 5, 0, 1), 7);
    assert.equal(navTarget(desk, 7, 0, -1), 5, "up from the right bottom button: the card above it");
    assert.equal(navTarget(desk, 6, -1, 0), -1);
  });
  test("Escape's cautious target: a usable guard, then CATCH BREATH, then a heal — never a spent card", () => {
    const mv = (o) => ({ kind: "move", usable: true, move: { power: 10, ...o } });
    assert.equal(kitCautious([mv({}), mv({ effect: "guard", power: 0 }), { kind: "breath", usable: true }]), 1);
    assert.equal(kitCautious([mv({}), mv({ effect: "guard", power: 0, x: 1 }), { kind: "breath", usable: true }].map((s, i) => (i === 1 ? { ...s, usable: false } : s))), 2);
    assert.equal(kitCautious([mv({}), mv({ heal: 20, power: 0 })]), 1);
    assert.equal(kitCautious([{ ...mv({}), usable: false }, mv({})]), 1);
  });
  test("Escape still never commits; arrows/WASD, Space/Enter/Z/E; Tab cycles", () => {
    assert.match(DUEL, /const KEY_CANCEL = \['Escape', 'KeyX'\];/);
    assert.match(DUEL, /const KEY_CONFIRM = \['Space', 'Enter', 'NumpadEnter', 'KeyZ', 'KeyE'\];/);
    assert.match(DUEL, /if \(b\.active !== b\.cautious\) moveCursor\(b\.cautious\);\s*else pickNow\(b\.cautious\);/);
    assert.match(DUEL, /navTarget\(rects, b\.active, d\[0\], d\[1\]\)/);
    assert.match(DUEL, /kitCautious\(view\.slots\)/);
    // a touch tap first focuses (the detail strip explains it), a second tap commits
    assert.match(DUEL, /if \(e\.pointerType === 'touch' && beat\?\.active !== i\) moveCursor\(i\);\s*else pickNow\(i\);/);
    // the card's index is read from the card (renderKit reorders them), not the build-time k
    assert.match(DUEL, /beat\?\.btns\?\.indexOf\?\.\(e\.currentTarget\)/);
  });
});

describe("Duels v2 screen: source contract", () => {
  test("namespace import (a missing v2 export can't break the module); the engine is injectable", () => {
    assert.match(DUEL, /import \* as BX from '\.\.\/game\/battle\.js';/);
    assert.match(DUEL, /engine = null,/);
    assert.match(DUEL, /E\.resolveTurn\(b, i\)/);
  });
  test("every v2 event is handled", () => {
    for (const k of ["intent", "momentum", "break", "reveal", "link", "cooldown", "composure", "clock"]) {
      assert.ok(DUEL.includes(`case '${k}':`), k);
    }
    assert.match(DUEL, /if \(s === 'flustered'\)/);
  });
  test("pacing: faster use lines, routine lines batched and auto-advanced, key lines wait", () => {
    const use = Number(DUEL.match(/const USE_MS = (\d+);/)[1]);
    assert.ok(use < 1100, "the 'goes for' line is quicker than before");
    assert.match(DUEL, /const NOTE_MAX = \d+;/);
    assert.match(DUEL, /async function flushNotes\(\)/);
    assert.match(DUEL, /if \(c\.crits\) await keyLine\(/, "crits keep their own beat");
    assert.match(DUEL, /await keyLine\(`\$\{b\.foe\.name\} loses composure\. FLUSTERED!/, "BREAK keeps its own beat");
    assert.match(DUEL, /if \(e\.line\) await keyLine\(e\.line\);/, "phase lines keep their own beat");
  });
  test("BREAK: shards, a 120 ms freeze-frame, the stagger, the crossed-out intent", () => {
    assert.match(DUEL, /const FREEZE_MS = 120;/);
    assert.match(DUEL, /classList\.add\('is-freeze'\)/);
    assert.match(DUEL, /pulse\(ui\.foeMon, 'is-stagger', 720\)/);
    assert.match(DUEL, /cancelIntent\(foeName\)/);
    assert.match(CSS, /\.duel-shard \{/);
    assert.match(CSS, /\.duel-intent\.is-cancelled::before/);
  });
  test("still no innerHTML, rAF loop or setInterval; the EFF_HINT literal is unchanged", () => {
    const code = DUEL.replace(/\/\/.*$/gm, "");
    assert.doesNotMatch(code, /\.(innerHTML|outerHTML)\b|insertAdjacentHTML/);
    assert.doesNotMatch(DUEL, /requestAnimationFrame|setInterval\(/);
    assert.match(DUEL, /const EFF_HINT = \{ strong: '▲ STRONG', weak: '▼ WEAK', decoy: '✕ DECOY', sees: '◎ SEES TRUE' \};/);
  });
});

describe("Duels v2 screen: every card shows how hard it hits", () => {
  test("power chip on the card: 34, 8×3, +22 for a heal, a range, fixed damage", () => {
    const src = read("js", "ui", "duel.js");
    assert.match(src, /function powerNode\(m\)/);
    assert.match(src, /m\.hits > 1 \? `\$\{m\.power\}×\$\{m\.hits\}` : String\(m\.power\)/);
    assert.match(src, /text = `\+\$\{m\.heal\}`; kind = 'heal';/);
    assert.match(src, /el\('span', \{ class: 'duel-move-type px', text: m\.type \}\), powerNode\(m\), hint,/);
    const css = read("css", "duel.css");
    assert.match(css, /\.duel-tech-pow \{/);
    assert.doesNotMatch(css.match(/\.duel-tech-pow[^}]*\}/g).join(""), /gradient|shadow/, "flat chip");
  });
});

describe("Duels v2 screen: stylesheet & art", () => {
  test("duel.css is linked once, right after the other stylesheets", () => {
    assert.equal((HTML.match(/href="css\/duel\.css"/g) || []).length, 1);
    assert.match(HTML, /<link rel="stylesheet" href="css\/overlays\.css">\n\s*<link rel="stylesheet" href="css\/duel\.css">/);
  });
  test("flat UI: no gradients, glow, glare or text glow", () => {
    const css = CSS.replace(/\/\*[\s\S]*?\*\//g, "");
    assert.doesNotMatch(css, /gradient\(/);
    assert.doesNotMatch(css, /drop-shadow|text-shadow:(?!\s*none)/);
    // every box-shadow layer is hard-edged: its blur (3rd length) is 0
    for (const [, val] of css.matchAll(/box-shadow:\s*([^;}]+)/g)) {
      if (val.trim() === "none") continue;
      for (const layer of val.split(/,(?![^(]*\))/)) {
        const lens = layer.replace(/rgba?\([^)]*\)|var\([^)]*\)|#[0-9a-f]+|inset/gi, "").trim().split(/\s+/).filter(Boolean);
        assert.ok(lens.length < 3 || /^0(px)?$/.test(lens[2]), `blurred shadow: ${layer.trim()}`);
      }
    }
  });
  test("prefers-reduced-motion stills every new animation", () => {
    const rm = CSS.slice(CSS.lastIndexOf("@media (prefers-reduced-motion: reduce) {\n  .duel-mo-pip"));
    for (const k of [".duel-mo-pip.is-fill", ".duel-comp-pip.is-crack", ".duel-weak-slot.is-reveal", ".duel-intent.is-in", ".duel-mon.foe.is-stagger", ".duel-linkpop.is-on"]) {
      assert.ok(rm.includes(k), k);
    }
    assert.match(rm, /\.duel-shard \{ display: none; \}/);
    assert.match(DUEL, /if \(!reducedMotion\(\)\) \{\s*ui\.arena\.classList\.add\('is-freeze'\);/);
  });
  test("v2 art: every grid is rectangular, uses the palette, and every intent weight has an icon", () => {
    const { UI_PAL, UI_ART, UI_INTENT } = ART.DUEL_UI_ART;
    for (const [k, rows] of Object.entries({ ...UI_ART, ...UI_INTENT })) {
      const w = rows[0].length;
      for (const row of rows) {
        assert.equal(row.length, w, `${k} row width`);
        for (const ch of row) assert.ok(ch === "." || UI_PAL[ch], `${k}: '${ch}'`);
      }
      assert.ok(rows.join("").includes("K"), `${k} has the dark-slate outline`);
    }
    assert.deepEqual(Object.keys(UI_INTENT).sort(), [...WEIGHTS].sort());
    for (const rows of Object.values(UI_INTENT)) assert.deepEqual([rows.length, rows[0].length], [12, 12]);
    for (const w of WEIGHTS) assert.match(CSS, new RegExp(`\\.duel-intent-ico\\[data-weight="${w.toLowerCase()}"\\]`));
    assert.doesNotMatch(read("js", "game", "pixelart", "duels.js").slice(read("js", "game", "pixelart", "duels.js").indexOf("DUELS v2")), /createLinearGradient|createRadialGradient|\.arc\(|shadowBlur/);
  });
});

// ─────────────────────────────────────────────────────────────
// The 2026 snap (Chapter 5's game point) on the v2 screen
describe("the 2026 snap: staged on the kit screen", () => {
  const script = DUEL.slice(DUEL.indexOf("async function script(t, opts)"), DUEL.indexOf("// ── Kit painters"));
  const AUDIO = read("js", "game", "audio.js");
  test("run() opens the kit screen with MO, Fate's gems and an unreadable CHARGE intent", () => {
    const run = DUEL.slice(DUEL.indexOf("async function run("), DUEL.indexOf("async function battle("));
    assert.match(run, /kit: true/);
    assert.match(script, /paintComp\(SNAP\.comp, SNAP\.comp/);
    assert.match(script, /weight: 'CHARGE'/);
    assert.match(script, /FATE26\.intent/);
  });
  test("the push-off: a held frame, one crack, then the sound drops out; nothing lunges at Youssef", () => {
    const snap = script.slice(script.indexOf("async function snap()"), script.indexOf("async function drainUi()"));
    assert.ok(snap.indexOf("is-held") < snap.indexOf("audio.play('heelSnap')"));
    assert.ok(snap.indexOf("audio.play('heelSnap')") < snap.indexOf("audio.hush?.(true"));
    assert.match(snap, /mute = true/);
    assert.doesNotMatch(snap, /pulse\(ui\.foeMon, 'is-lunge'/, "RIVAL FATE never moves");
    assert.match(snap, /'ACHILLES SNAP'/);
  });
  test("the UI drains in order (kit, MO, composure, intent), never all at once", () => {
    const drain = script.slice(script.indexOf("async function drainUi()"), script.indexOf("try {"));
    const at = (s) => drain.indexOf(s);
    assert.ok(at("ui.kitGrid.children") < at("ui.mo.pips") && at("ui.mo.pips") < at("ui.fk.pips") && at("ui.fk.pips") < at("gone(ui.intent.box)"));
    for (const k of ["SNAP.cardMs", "SNAP.moMs", "SNAP.gemMs"]) assert.ok(drain.includes(k), k);
  });
  test("the hush never outlives the duel; audio.hush holds every effect back", () => {
    const fin = DUEL.slice(DUEL.indexOf("function finish(value)"), DUEL.indexOf("function open("));
    assert.match(fin, /if \(mute\) audio\.hush\?\.\(false/);
    assert.match(AUDIO, /if \(muted \|\| hushed \|\| !SOUNDS\[name\]/);
    assert.match(AUDIO, /\n\s+heelSnap: \(\) =>/);
    assert.match(AUDIO, /\n\s+boarding: \(\) =>/);
  });
  test("reduced motion: the same beats, no movement and no white strobe", () => {
    assert.match(CSS, /\.duel-mon\.player\.is-pushoff, \.duel-arena \.duel-mon\.player\.is-buckle \{ animation: none; \}/);
    assert.match(CSS, /\.is-snapflash \.duel-sprite \{ filter: none; \}/);
    assert.match(script, /if \(!rm\(\)\) \{\s*ui\.meMon\.classList\.add\('is-pushoff'\)/);
    assert.match(script, /await pause\(SNAP\.holdMs\)/, "the hold is kept under reduced motion");
  });
});
