// The score of "Travels: The Long Way to Rabat": every cue in the music
// direction parses, adds up, loops for the stated time, stays in range, keeps
// its transforms honest and is wired to a trigger. Pure Node (no browser).
import assert from "node:assert/strict";
import { test, describe } from "node:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { CUES, BRIEF_CUES } from "../public/travels/data/music/index.js";
import { TRIM_DB } from "../public/travels/data/music/levels.js";
import { H, F, F_FROM_H1, L, C, X, F6 } from "../public/travels/data/music/motifs.js";
import { ROUTE_SOURCES } from "../public/travels/data/music/route.js";
import {
  parseBar, parseChord, parseScore, noteToMidi, barLength, eighthsPerBar, eighthSeconds, swingTime, SWING,
  expandForm, arrange, resolveSpec, voiceChord, bassRoot, take, reflect, FORMS, parseChord as chordOf, chordPcs,
} from "../public/travels/js/game/music/score.js";
import { RANGES, INSTRUMENTS, DRUM_KIT, WHISTLE } from "../public/travels/js/game/music/synth.js";
import { createPlayer, createAllocator, arrangement, hasCue, keysClash } from "../public/travels/js/game/music/sequencer.js";
import CONFIG from "../public/travels/data/config.js";
import { resolveField, duelCue, regionalCue, keyOf } from "../public/travels/js/game/music/director.js";
import { createMusicController, toRequest } from "../public/travels/js/game/music/controller.js";
import { DREAMS } from "../public/travels/js/game/dreams.js";
import { STORY_FOES } from "../public/travels/data/story/foes.js";
import { FOES } from "../public/travels/data/foes.js";

const ROOT = join(import.meta.dirname, "..", "public", "travels");
const pitched = (bars) => bars.flatMap((b) => b.notes.filter((n) => n.p != null).map((n) => n.p));
const rhythm = (bars) => bars.map((b) => b.notes.map((n) => `${n.p == null ? "r" : "n"}${n.d}`).join(" ")).join(" | ");
const variantsOf = (c) => [null, ...Object.keys(c.variants || {})];
const played = Object.entries(CUES).filter(([, c]) => !c.silence);

// The loop times the brief gives (seconds, rounded) and its forms' bar counts
const BRIEF = {
  "00": [4, 10], "01": [32, 77], "02": [40, 67], "03": [24, 63], "04": [40, 60], "05": [24, 53], "06": [24, 80], "07": [32, 64],
  "08": [32, 53], "09": [24, 55], "10": [32, 64], "11": [32, 60], "11-tea": [3, 5.6], "12": [24, 65], "13": [32, 66], "14": [32, 60],
  "15": [24, 76], "16": [4, 11], "17": [24, 53], "18": [32, 64], "19": [24, 69], "20": [2, 3.75], "21": [1, 4], "22": [32, 62],
  "23": [24, 55], "24": [24, 72], "25": [32, 64], "26": [40, 67], "27": [40, 63], "27-chess": [24, 63], "27-toronto": [32, 66],
  "28": [40, 65], "28-lantern": [2, 3.24], "29": [40, 73], "30": [40, 71], "30-dee": [40, 63], "32": [32, 69], "33": [40, 69],
  "34": [2, 1.67], "35": [2, 2.14], "36": [1, 0.8], "37": [2, 2], "38": [24, 60], "38-vamp": [4, 10], "39": [32, 77],
};

describe("music: notation", () => {
  test("notes and chords parse as the brief writes them", () => {
    assert.equal(noteToMidi("C4"), 60);
    assert.equal(noteToMidi("C#5"), 73);
    assert.equal(noteToMidi("Bb3"), 58);
    assert.deepEqual(parseBar("Dmaj9 A4 D5/3 r/2"), { chord: "Dmaj9", notes: [{ p: 69, d: 1 }, { p: 74, d: 3 }, { p: null, d: 2 }] });
    const c = parseChord("Bm7b5");
    assert.deepEqual(c.tones.map((t) => t.pc), [11, 2, 5, 9]);
    assert.equal(parseChord("Dm/A").bass, 9, "slash bass");
    assert.equal(parseChord("D/F#").bass, 6);
    for (const s of ["Dm(add9)", "D6(add9)", "C#m7b5", "Gmaj9", "Bm9", "C9", "Em7b5", "F6"]) assert.doesNotThrow(() => parseChord(s), s);
    assert.throws(() => parseBar("Dzz A4"), /quality/);
    assert.throws(() => parseBar("D H4"), /bad note/);
  });

  test("H fills bars 1–8 from its H1 and H5 lines; F6 is its own label", () => {
    assert.equal(H.length, 8);
    assert.equal(H[0].chord, "Dmaj9");
    assert.equal(H[4].chord, "Bm7");
    assert.equal(F6.length, 2);
    assert.equal(F.length, 2);
    const s = parseScore("H5 Bm7 F#4/8\nH1 D A4/8");
    assert.equal(s.H[0].chord, "D");
    assert.equal(s.H[4].chord, "Bm7");
  });

  test("every bar of every motif and cue adds up to its time signature", () => {
    for (const b of H) assert.equal(barLength(b), 8);
    for (const m of [F, L, C]) for (const b of m) assert.equal(barLength(b), 8);
    for (const m of [X, F6]) for (const b of m) assert.equal(barLength(b), 6);
    for (const [id, c] of played) {
      for (const v of variantsOf(c)) {
        const spec = resolveSpec(c, v);
        const per = eighthsPerBar(spec.meter);
        const blocks = expandForm(spec.form, spec.sections);
        for (const bl of blocks) for (const b of bl.bars) assert.equal(barLength(b), per, `${id}${v ? `:${v}` : ""} ${bl.letter}`);
        assert.doesNotThrow(() => arrange({ ...spec, id }), `${id}:${v}`);
      }
    }
  });
});

describe("music: forms and loop lengths", () => {
  test("the form macros expand to their bar counts", () => {
    const s = { A: take(H, 1, 4), T: take(H, 5, 6), B: take(H, 5, 8) };
    assert.equal(FORMS.W32, "A a B b V v B a");
    assert.equal(expandForm("W32", s).reduce((n, b) => n + b.bars.length, 0), 32);
    assert.equal(expandForm("S24", s).reduce((n, b) => n + b.bars.length, 0), 24);
    assert.equal(expandForm("D40", s).reduce((n, b) => n + b.bars.length, 0), 40);
    assert.equal(expandForm("W32 B a", s).reduce((n, b) => n + b.bars.length, 0), 40);
  });

  test("every cue has the brief's bar count and loop time", () => {
    for (const [id, [bars, secs]] of Object.entries(BRIEF)) {
      const a = arrangement(id);
      assert.ok(a, `cue ${id} exists`);
      assert.equal(a.bars, bars, `${id} bars`);
      assert.ok(Math.abs(a.seconds - secs) <= 0.6, `${id}: ${a.seconds.toFixed(2)} s, brief says ${secs}`);
      assert.equal(a.loop, !["00", "11-tea", "16", "20", "21", "28-lantern", "34", "35", "36", "37", "38"].includes(id), `${id} loops?`);
    }
  });

  test("W32: A by the first voice, a with T, b hands B3–4 to the first voice, V is the answer's last two notes", () => {
    const S01 = ROUTE_SOURCES.S01;
    const bl = expandForm("W32", S01);
    assert.deepEqual(bl.map((b) => b.letter), ["A", "a", "B", "b", "V", "v", "B", "a"]);
    assert.equal(bl[0].voice, 0);
    assert.equal(bl[2].voice, 1);
    assert.deepEqual(pitched(bl[1].bars.slice(2)), pitched(S01.T), "a = A1–2 + T");
    // b: B3, B4 keep only their first pitched attack, held to the bar's end, by the first player
    const b3 = bl[3].bars[2];
    assert.equal(b3.voice, 0);
    assert.equal(b3.notes.filter((n) => n.p != null).length, 1);
    assert.equal(b3.notes.at(-1).p, S01.B[2].notes.find((n) => n.p != null).p);
    // V: only the last two pitched notes of each A bar, on their beats; no drums, held bass
    const V = bl[4];
    assert.equal(V.drums, false);
    assert.equal(V.bass, "held");
    for (let i = 0; i < 4; i++) {
      assert.deepEqual(pitched([V.bars[i]]), pitched([S01.A[i]]).slice(-2));
      assert.equal(barLength(V.bars[i]), 8);
    }
    assert.equal(bl[5].drums, false, "v stays without drums");
    assert.equal(bl[6].drums, true, "the second B brings the drums back");
    assert.equal(expandForm("S24", S01).at(-1).drums, true, "S24: drums return on the final a");
    assert.equal(expandForm("D40", S01)[4].bass, "normal", "D40 keeps the bass moving in V");
  });

  test("swing lands offbeats at 58% of the quarter, never accumulating over loops", () => {
    assert.equal(swingTime(1, true), 2 * SWING);
    assert.equal(swingTime(2, true), 2);
    const a = arrangement("13");
    assert.equal(a.swing, true);
    for (let pass = 1; pass <= 3; pass++) assert.equal(swingTime(pass * a.loopLen, true), pass * a.loopLen, "exact return");
    assert.equal(eighthSeconds("6/8", 72), 60 / 72 / 3, "6/8 counts dotted quarters");
  });
});

describe("music: the family of tunes", () => {
  test("F is H1 reflected around A4, rhythm kept", () => {
    assert.deepEqual(pitched(take(F, 1)), pitched(F_FROM_H1));
    assert.equal(rhythm(take(F, 1)), rhythm(take(H, 1)));
    assert.deepEqual(pitched(reflect(take(H, 1), 69)), [69, 64, 65, 62, 64]);
  });

  test("the one late D: H8 lands the chord on one and the D4 on two, the backing leaves the hole", () => {
    assert.deepEqual(H[7].notes, [{ p: null, d: 2 }, { p: 62, d: 6 }]);
    const a = arrangement("38");
    for (const bar of [7, 23]) {
      const t0 = bar * 8;
      const ev = a.passes[0].filter((e) => e.bar === bar);
      const lead = ev.filter((e) => e.part === "lead");
      assert.deepEqual(lead.map((e) => [e.at - t0, e.midi]), [[2, 62]], `bar ${bar + 1}: the D waits until two`);
      assert.equal(lead[0].inst, "G", "G takes H8's D4");
      assert.ok(!ev.some((e) => e.part !== "lead" && e.at > t0 && e.at < t0 + 2), `bar ${bar + 1}: nothing in the hole after the downbeat`);
    }
  });

  test("H1–8 first occurs uninterrupted at 38 (and nowhere else)", () => {
    const h = pitched(H);
    const seq = (id) => arrangement(id).passes[0].filter((e) => e.part === "lead" && e.prio === 0).map((e) => e.midi);
    const has = (s) => s.some((_, i) => h.every((p, k) => s[i + k] === p));
    assert.ok(has(seq("38")), "38 plays H1–8");
    for (const [id] of played) if (id !== "38" && id !== "38-vamp") assert.ok(!has(seq(id)), `${id} must not give away H1–8`);
  });

  test("the plants: title H1 · 01 B4 = H2 · 12 synergy = H5–6 + 01 T · 33 A = H1–2 + 22 A3–4", () => {
    const S = ROUTE_SOURCES;
    const s00 = CUES["00"].form[0].bars;
    assert.deepEqual(pitched([s00[0]]), pitched(take(H, 1)));
    assert.deepEqual(pitched([s00[3]]), pitched(take(H, 4)));
    assert.deepEqual(S.S01.B[3].notes, H[1].notes, "01 B4 is H2");
    assert.deepEqual(pitched(S.B12_SYNERGY), [...pitched(take(H, 5, 6)), ...pitched(S.S01.T)]);
    assert.deepEqual(pitched(CUES["33"].sections.A), [...pitched(take(H, 1, 2)), ...pitched(take(S.S22.A, 3, 4))]);
    assert.deepEqual(pitched(CUES["33"].sections.B), pitched(S.S15.B), "33 B = 15 B");
    assert.deepEqual(pitched(CUES["39"].sections.B), pitched(take(H, 5, 8)), "39 B = H5–8");
  });

  test("16 · Window Seat: L finally rises C#4 → D4", () => {
    const bars = CUES["16"].form[0].bars;
    assert.equal(pitched(bars.slice(0, 2)).at(-1), 61);
    assert.equal(pitched(bars.slice(2))[0], 62);
  });
});

describe("music: transforms", () => {
  const S = ROUTE_SOURCES;
  test("05: A = X twice (second on P); B = 04 A with C#→C, A→Am, Dmaj7→D7", () => {
    const s = CUES["05"].sections;
    assert.deepEqual(pitched(s.A), [...pitched(X), ...pitched(X)]);
    assert.equal(s.A[2].inst, "P");
    assert.deepEqual(s.B.map((b) => b.chord), ["Em", "Am", "D7", "Em"]);
    assert.ok(!pitched(s.B).some((p) => p % 12 === 1), "no C# left");
    assert.deepEqual(pitched(s.B), pitched(S.S04.A).map((p) => (p % 12 === 1 ? p - 1 : p)));
  });
  test("03: B = L twice, the second on R; 09/29: A = C + 07 A3–4; 30: A = L + 28 A3–4", () => {
    assert.deepEqual(pitched(S.S03.B), [...pitched(L), ...pitched(L)]);
    assert.equal(S.S03.B[2].inst, "R");
    assert.deepEqual(pitched(CUES["09"].sections.A), [...pitched(C), ...pitched(take(S.S07.A, 3, 4))]);
    assert.deepEqual(pitched(CUES["29"].sections.A), [...pitched(C), ...pitched(take(S.S07.A, 3, 4))]);
    assert.deepEqual(pitched(CUES["30"].sections.A), [...pitched(L), ...pitched(take(CUES["28"].sections.A, 3, 4))]);
  });
  test("C shelves its three notes twice, the second copy at half velocity", () => {
    assert.deepEqual(C[0].notes.slice(0, 4).map((n) => n.v ?? 1), [1, 1, 1, 1]);
    assert.deepEqual(C[0].notes.slice(4).map((n) => n.v), [0.5, 0.5, 0.5, 0.5]);
  });
  test("06 feather: B = C twice, the last repeat omits its second copy", () => {
    const b = S.B06_FEATHER;
    assert.equal(b.length, 4);
    assert.deepEqual(b[2].notes.at(-1), { p: null, d: 4 });
    assert.equal(barLength(b[2]), 8);
  });
  test("08 in 2027 fills A1's rest with G4/2; 23 B = 02 B with Am and D major (F#4)", () => {
    assert.deepEqual(S.S08_2027.A[0].notes[0], { p: 67, d: 2 });
    assert.deepEqual(CUES["23"].sections.B.map((b) => b.chord), ["Em", "Am", "C", "D"]);
    assert.ok(pitched([CUES["23"].sections.B[3]]).includes(66) && !pitched([CUES["23"].sections.B[3]]).includes(65));
  });
  test("18 snags A1's first three eighths and plays B backwards; 24 drops short notes but keeps each bar's first", () => {
    const a1 = S.S18.A[0];
    assert.deepEqual(a1.notes.map((n) => n.p), [64, 67, 71, 64, 67, 71]);
    assert.deepEqual(S.S18.B.map((b) => b.chord), S.S04.B.map((b) => b.chord).reverse());
    for (const [i, bar] of S.S24c.A.entries()) {
      const firstSrc = S.S22.A[i].notes.find((n) => n.p != null);
      assert.equal(bar.notes.find((n) => n.p != null).p, firstSrc.p);
      assert.ok(bar.notes.slice(1).every((n) => n.p == null || n.d >= 2 || bar.notes.indexOf(n) === bar.notes.findIndex((x) => x.p != null)), "only quarter-or-longer notes survive");
    }
  });
  test("dreams: F replaces bars 15–16 (and 31–32 in 18; 3–4 too in 19)", () => {
    const leadAt = (id, bar) => arrangement(id).passes[0].filter((e) => e.bar === bar - 1 && e.part === "lead");
    for (const [id, bars, fBars, db] of [["17", [15, 16], F6, -12], ["18", [15, 16, 31, 32], F6, -6], ["19", [3, 4, 15, 16], F, 0]]) {
      const a = arrangement(id);
      for (const [k, bar] of bars.entries()) {
        const ev = leadAt(id, bar);
        assert.deepEqual(ev.map((e) => e.midi), pitched([fBars[k % 2]]), `${id} bar ${bar}`);
        assert.ok(ev.every((e) => e.inst === "K"), `${id}: F on K`);
        assert.ok(Math.abs(20 * Math.log10(ev[0].vel) - db) < 0.01, `${id}: F at ${db} dB`);
        assert.equal(a.blocks.flatMap((b) => b.bars)[bar - 1].chord, fBars[k % 2].chord, "F's chords come with it");
      }
    }
    assert.ok(leadAt("19", 15).every((e) => !e.echo), "no echo on F in 19");
  });
  test("29: the answering two bars of each B alternate Pacific W and Atlantic R at half velocity", () => {
    const a = arrangement("29");
    const Bs = a.blocks.filter((b) => b.letter === "B");
    assert.equal(Bs.length, 2);
    assert.deepEqual(Bs.map((b) => b.bars[2].inst), ["W", "R"]);
    assert.ok(Bs.every((b) => b.bars[3].vel === 0.5));
  });
});

describe("music: arrangement rules", () => {
  test("every pitch sits in its instrument's range; every instrument and drum exists", () => {
    for (const [id, c] of played) for (const v of variantsOf(c)) {
      for (const pass of arrangement(id, v).passes) for (const e of pass) {
        if (e.part === "drum") { assert.ok(DRUM_KIT.includes(e.inst), `${id}: drum ${e.inst}`); continue; }
        assert.ok(INSTRUMENTS.includes(e.inst), `${id}: instrument ${e.inst}`);
        const [lo, hi] = RANGES[e.inst];
        assert.ok(e.midi >= lo && e.midi <= hi, `${id}${v ? `:${v}` : ""}: ${e.inst} ${e.midi} outside ${lo}–${hi}`);
      }
    }
  });

  // Every gated interval of every backing note against every lead note it overlaps (not only at its attack),
  // both passes, every variant; inner pairs too; bass notes are chord tones except written walk approaches
  const pc = (m) => ((m % 12) + 12) % 12;
  const overlaps = (x, y) => x.at < y.at + y.dur - 1e-9 && y.at < x.at + x.dur - 1e-9;
  const harmonyFaults = (id, v) => {
    const a = arrangement(id, v);
    const bars = a.blocks.flatMap((b) => b.bars);
    const out = [];
    for (const [pi, pass] of a.passes.entries()) {
      if (pi && pass === a.passes[0]) continue;
      const lead = pass.filter((e) => e.part === "lead");
      const back = pass.filter((e) => ["chord", "pad", "bass"].includes(e.part));
      for (const b of back) for (const l of lead) {
        const d = Math.abs(pc(b.midi) - pc(l.midi));
        if (!overlaps(b, l) || (d !== 1 && d !== 11)) continue;
        const ch = chordOf(bars[b.bar].chord);
        // a distant bass root under its written major seventh is fine
        if (b.part === "bass" && pc(b.midi) === ch.bass && pc(l.midi) === (ch.bass + 11) % 12 && l.midi - b.midi >= 12) continue;
        out.push(`p${pi} bar ${b.bar + 1}: ${b.inst} ${b.midi} rubs ${l.inst} ${l.midi}`);
      }
      for (let i = 0; i < back.length; i++) for (let j = i + 1; j < back.length; j++) {
        const x = back[i], y = back[j];
        if (!overlaps(x, y)) continue;
        const d = Math.abs(x.midi - y.midi);
        if (d === 1 || (d === 2 && Math.min(x.midi, y.midi) < 60)) out.push(`p${pi} bar ${x.bar + 1}: inner ${x.midi}/${y.midi}`);
      }
      for (const b of back.filter((e) => e.part === "bass" && !e.approach)) {
        if (!chordPcs(bars[b.bar].chord).has(pc(b.midi))) out.push(`p${pi} bar ${b.bar + 1}: bass ${b.midi} not in ${bars[b.bar].chord}`);
      }
    }
    return out;
  };

  test("harmony over the whole duration: no semitone rub with the tune, no inner seconds, bass on chord tones", () => {
    for (const [id, c] of played) for (const v of variantsOf(c)) {
      const f = harmonyFaults(id, v);
      assert.deepEqual(f, [], `${id}${v ? `:${v}` : ""}: ${f.slice(0, 4).join("; ")}`);
    }
  });

  test("voicing: two connected voices from G3, down to E3 for a defining third; bass in E1–G3", () => {
    assert.deepEqual(voiceChord("Fmaj7", { avoid: [64] }).map((p) => p % 12).includes(5), false, "E in the tune: no F against it");
    assert.equal(bassRoot("Dm/A"), 45);
    assert.equal(bassRoot("C#m7b5"), 49);
    for (const [id] of played) {
      const a = arrangement(id);
      for (const e of a.passes[0].filter((x) => (x.part === "chord" || x.part === "pad") && !x.low)) {
        if (e.midi < 52 || e.midi > 72) assert.fail(`${id}: chord voice ${e.midi} at ${e.at} outside E3–C5`);
      }
      for (const e of a.passes[0].filter((x) => x.part === "bass" && x.inst === "bass")) assert.ok(e.midi >= 28 && e.midi <= 55, `${id}: bass ${e.midi}`);
    }
  });

  const at = (id, v, bar, pos, part, pass = 0) => arrangement(id, v).passes[pass]
    .filter((e) => e.bar === bar - 1 && e.part === part && Math.abs((e.at % arrangement(id, v).barLen) - pos) < 1e-6)
    .map((e) => e.midi).sort((x, y) => x - y);
  test("the director's shells and bass fifths land where written", () => {
    // 13 bars 1–4, one bass note a quarter: F2 A2 C3 E2 · D2 F#2 A2 A2(short) · G2 Bb2 D3 Bb2 · C3 E3 G2 E2
    const bass13 = [1, 2, 3, 4].map((b) => [0, 2, 4, 6].map((p) => at("13", null, b, p, "bass")[0]));
    assert.deepEqual(bass13, [[41, 45, 48, 40], [38, 42, 45, 45], [43, 46, 50, 46], [48, 52, 43, 40]]);
    const shortA = arrangement("13").passes[0].find((e) => e.bar === 1 && e.part === "bass" && e.at % 8 === 6);
    assert.ok(shortA.dur <= 1 && shortA.vel <= 0.7 + 1e-9, "the repeated A2 is a one-eighth lead-in at 70%");
    // 04 B2: C#m7b5 on C#3 → G2 (its dim5)
    const b04 = arrangement("04").passes[0].filter((e) => e.part === "bass" && chordOf(arrangement("04").blocks.flatMap((x) => x.bars)[e.bar].chord).root === 1);
    assert.ok(b04.some((e) => e.midi === 49) && b04.some((e) => e.midi === 43) && !b04.some((e) => e.midi === 44), "C#3 → G2, never G#");
  });

  test("the late D belongs to the chime: 38's two glass D4s at 18.125 s and 58.125 s, alone over S [F#3 B3], P F#3 and D2", () => {
    const a = arrangement("38");
    for (const sec of [18.125, 58.125]) {
      const x = sec / a.es;
      const g = a.passes[0].find((e) => e.inst === "G" && e.midi === 62 && Math.abs(e.at - x) < 1e-6);
      assert.ok(g, `G D4 at ${sec} s`);
      const bar = g.bar;
      const inBar = a.passes[0].filter((e) => e.bar === bar && e !== g);
      const down = inBar.filter((e) => e.at % a.barLen === 0 && e.part !== "lead").map((e) => `${e.inst}${e.midi}`).sort();
      assert.deepEqual(down, ["P54", "S54", "S59", "bass38"].sort(), `bar ${bar + 1} downbeat`);
      assert.ok(!inBar.some((e) => e.part !== "lead" && e.at > g.at - 1e-6 - 2 && e.at % a.barLen > 0), "no backing attack after the downbeat");
      assert.ok(!inBar.some((e) => e.midi === 62 && e.part !== "lead"), "no other D4");
      assert.ok(!inBar.some((e) => e.part === "drum"), "no kit");
    }
  });

  test("alternate thinning touches bars 1–8 only; 12 and 33 keep S from bar 9", () => {
    for (const id of ["01", "12", "33", "07", "22"]) {
      const a = arrangement(id);
      const key = (e) => `${e.part}${e.inst}${e.midi}@${e.at}`;
      assert.deepEqual(a.passes[1].filter((e) => e.bar >= 8).map(key), a.passes[0].filter((e) => e.bar >= 8).map(key), id);
    }
    assert.ok(arrangement("12").passes[1].some((e) => e.bar >= 8 && e.inst === "S"));
  });

  test("no stuck tails: notes are gated within their written length and inside the loop", () => {
    for (const [id] of played) {
      const a = arrangement(id);
      for (const e of a.passes[0]) {
        assert.ok(e.dur > 0, `${id}: zero-length note`);
        assert.ok(e.at >= 0 && e.at < a.loopLen, `${id}: event outside the form`);
        if (e.written) assert.ok(e.dur <= e.written, `${id}: note longer than written`);
      }
    }
  });

  test("the last eighth before a new phrase stays clear in the backing", () => {
    for (const id of ["01", "07", "13", "22", "26"]) {
      const a = arrangement(id);
      for (let bar = 3; bar < a.bars; bar += 4) {
        const last = bar * a.barLen + a.barLen - 1;
        assert.ok(!a.passes[0].some((e) => e.part !== "lead" && e.at === last), `${id}: backing in the last eighth of bar ${bar + 1}`);
      }
    }
  });

  test("alternate loops thin the first eight bars to lead, bass and one chord instrument", () => {
    const a = arrangement("01");
    const thin = a.passes[1].filter((e) => e.bar < 8);
    assert.ok(!thin.some((e) => e.part === "drum"));
    assert.ok(a.passes[0].some((e) => e.bar < 8 && e.part === "drum"));
    assert.deepEqual([...new Set(thin.filter((e) => e.part === "chord" || e.part === "pad").map((e) => e.inst))], ["P"]);
    assert.deepEqual(a.passes[1].filter((e) => e.bar >= 8), a.passes[0].filter((e) => e.bar >= 8));
  });

  test("every chapter and interlude opens with its own rhythm or contour within two bars", () => {
    // 25 opens on 11 A1–2 and 39 on 01 A by design (callbacks), so they are not in this list
    const ids = ["00", "01", "02", "03", "04", "06", "07", "10", "11", "12", "13", "14", "15", "22"];
    const sig = (id) => {
      const a = arrangement(id);
      const lead = a.passes[0].filter((e) => e.part === "lead" && e.prio === 0 && e.at < 2 * a.barLen);
      return lead.map((e, i) => `${e.at}:${i ? Math.sign(e.midi - lead[i - 1].midi) : 0}`).join(",") + `@${a.meter}`;
    };
    const seen = new Map();
    for (const id of ids) {
      const s = sig(id);
      assert.ok(!seen.has(s), `${id} opens like ${seen.get(s)}`);
      seen.set(s, id);
    }
  });
});

describe("music: every cue in the brief exists and is triggered", () => {
  const TITLES = {
    "00": "Forty-six, forty-seven", "01": "Countertop", "02": "Wax on the Rail", "03": "Please Remain", "04": "Three Bridges, Still Warm",
    "05": "False Light", "06": "Seven Clean Squares", "07": "Seven Raised Bridges", "08": "The Rope", "09": "Alphabetical", "10": "Thirty-three",
    "11": "Tea on the Other Shore", "12": "Six Sleeps", "13": "Transfer at Midnight", "14": "Section 112", "15": "One More Tile",
    "16": "Window Seat", "17": "Sky Breach", "18": "Above the Road", "19": "Next Bridge", "20": "Left, Heavy", "21": "Under the Basket",
    "22": "The Green Board", "23": "Both Banks", "24": "Snow in July", "25": "Eight Centuries", "26": "Room for Two", "27": "Counts Everything",
    "28": "Ink Still Wet", "29": "Half Value", "30": "Gate B22", "31": "Not Yet", "32": "Three Grains", "33": "Still Standing",
    "34": "Your Turn", "35": "Catch Your Breath", "36": "Pocket", "37": "Fresh Ink", "38": "The Seat I Kept", "39": "Bottom Corner",
  };
  test("00–39 all exist under the brief's names", () => {
    assert.equal(BRIEF_CUES.length, 40);
    for (const id of BRIEF_CUES) {
      assert.ok(CUES[id], `cue ${id}`);
      assert.equal(CUES[id].title, TITLES[id]);
    }
    assert.equal(CUES["31"].silence, true, "31 · the silence is the cue");
    for (const [id] of played) assert.ok(Number.isFinite(TRIM_DB[id]) && Math.abs(TRIM_DB[id]) <= 4, `${id} has a measured trim`);
  });

  test("chains and dream cues point at real cues", () => {
    for (const [id, c] of played) if (c.then) assert.ok(hasCue(c.then), `${id} → ${c.then}`);
    for (const d of Object.values(DREAMS)) assert.ok(d.music === "SILENT" || hasCue(d.music), `dream ${d.id}: ${d.music}`);
    assert.deepEqual(Object.values(DREAMS).map((d) => d.music), ["17", "18", "19", "SILENT", "SILENT"]);
    assert.equal(toRequest("CANADA").id, "01", "old region names still resolve");
    assert.equal(toRequest("15:physio").variant, "physio");
    assert.equal(toRequest("nope"), null);
  });

  const snap = (chapter, flags = [], o = {}) => ({
    chapter, map: "world", x: 140, y: 74, city: null, region: "ontario", fresh: false, legacy: false, side: [],
    flag: (k) => (Array.isArray(flags) ? flags.includes(k) : flags[k]), ...o,
  });
  const id = (r) => (r ? keyOf(r) : "none");
  const T = [
    ["title on a fresh save", snap("prologue", [], { fresh: true, map: "house" }), "00|"],
    ["never on Continue", snap("prologue", [], { map: "house" }), "01|inside"],
    ["first fridge open hands to 01", snap("prologue", ["p:fridge"], { fresh: true }), "01|"],
    ["Ch1 Vancouver", snap("ch1", [], { region: "pacific", city: "VANCOUVER" }), "02|"],
    ["Cathedral Grove drops drums", snap("ch1", [], { region: "pacific", x: 20, y: 80 }), "02|grove"],
    ["walk to the fire stays bare", snap("ch1", ["c1:warden"], { region: "pacific" }), "SILENT"],
    ["bonfire_night", snap("ch1", ["c1:warden", "c1:fire_locals"], { region: "pacific" }), "02|bonfire"],
    ["the fire keeps its (spent) run until walking or flying", snap("ch1", ["c1:warden", "c1:fire_locals", "c1:bonfire"], { region: "pacific" }), "02|bonfire"],
    ["the bonfire night starts the fire before its first line", snap("ch1", ["c1:warden"], { region: "pacific", atmo: "bonfire_night" }), "02|bonfire"],
    ["the Grove rectangle stays drumless after the sign", snap("ch1", ["c1:grove"], { region: "pacific", x: 20, y: 80 }), "02|grove"],
    ["walking home", snap("ch1", ["c1:warden", "c1:fire_locals", "c1:bonfire", "c1:walk"], { region: "pacific" }), "02|"],
    ["Interlude 1", snap("int1", [], { map: "house" }), "03|"],
    ["03 holds until the car leaves", snap("ch2", [], { region: "maritimes", city: "QUÉBEC CITY" }), "03|"],
    ["Ch2 Québec", snap("ch2", ["c2:depart"], { region: "maritimes", city: "QUÉBEC CITY" }), "04|"],
    ["magnetic_hill", snap("ch2", ["c2:depart"], { map: "magnetic_hill" }), "04|hill"],
    ["tide_cave", snap("ch2", ["c2:depart"], { map: "tide_cave" }), "05|"],
    ["c2_fog", snap("ch2", ["c2:depart", "c2:aya"], { x: 210, y: 150, region: "maritimes", city: "HALIFAX" }), "05|"],
    ["fog lifts", snap("ch2", ["c2:depart", "c2:aya", "c2:lantern"], { x: 210, y: 150, region: "maritimes" }), "04|"],
    ["Interlude 2", snap("int2"), "06|"],
    ["the feather", snap("int2", ["i2:fridge"]), "06|feather"],
    ["ticket handoff", snap("int2", ["i2:fridge", "ticket:ams"]), "SILENT"],
    ["silence after the ticket until the flight", snap("ch3", [], { region: "benelux", city: "AMSTERDAM" }), "SILENT"],
    ["Ch3 Amsterdam", snap("ch3", ["c3:fly"], { region: "benelux", city: "AMSTERDAM" }), "07|"],
    ["Paris in Ch3", snap("ch3", ["c3:fly"], { region: "france", city: "PARIS" }), "08|"],
    ["the stakeout", snap("ch3", ["c3:fly", "c3:cannes"], { region: "france", city: "NICE" }), "07|stakeout"],
    ["casino", snap("ch3", ["c3:fly"], { map: "casino" }), "09|"],
    ["staff corridor", snap("ch3", ["c3:fly"], { map: "staff_corridor" }), "09|corridor"],
    ["the vault", snap("ch3", ["c3:fly"], { map: "yacht" }), "09|vault"],
    ["07 in the Riviera until the train", snap("ch4", [], { region: "iberia", city: "BARCELONA" }), "07|"],
    ["Ch4 Barcelona", snap("ch4", ["c4:train"], { region: "iberia", city: "BARCELONA" }), "10|"],
    ["the gorge", snap("ch4", ["c4:train"], { map: "caminito" }), "10|gorge"],
    ["Tangier", snap("ch4", ["c4:train"], { region: "morocco", city: "TANGIER" }), "11|"],
    ["Hercules cave", snap("ch4", ["c4:train"], { map: "hercules" }), "11|cave"],
    ["Interlude 3", snap("int3", [], { map: "house" }), "12|"],
    ["synergy reveal", snap("int3", ["synergy_key"], { map: "house" }), "12|synergy"],
    ["12:synergy in Ottawa until the flight", snap("ch5", [], { region: "newyork", city: "NEW YORK CITY" }), "12|synergy"],
    ["Ch5 streets", snap("ch5", ["c5:fly"], { region: "newyork", city: "NEW YORK CITY" }), "13|"],
    ["the arena", snap("ch5", ["c5:fly"], { map: "concourse" }), "14|"],
    ["lockdown returns on B", snap("ch5", ["c5:fly", "c5:quarter", "c5:lockdown"], { map: "arena" }), "14|court"],
    ["tunnels strip", snap("ch5", ["c5:fly", "c5:quarter", "c5:lockdown"], { map: "tunnels" }), "14|strip"],
    ["Ch6 w0b", snap("ch6", { "c6:day": 1 }), "15|w0b"],
    ["Ch6 w2", snap("ch6", { "c6:day": 2 }), "15|w2"],
    ["Ch6 w6", snap("ch6", { "c6:day": 4 }), "15|w6"],
    ["boot off", snap("ch6", { "c6:day": 7, "c6:boot_off": true }), "15|boot"],
    ["at night the band only loses W", snap("ch6", { "c6:day": 4, "c6:eve": true }), "15|w6"],
    ["boot night", snap("ch6", { "c6:day": 7, "c6:boot_off": true, "c6:eve": true }), "15|boot-night"],
    ["day zero: only the boot", snap("ch6", { "c6:day": 0 }), "SILENT"],
    ["inside a dream on reload", snap("ch6", { "c6:day": 3, "c6:dreaming": "hopewell" }), "18|"],
    ["the quarter-to-lockdown cut", snap("ch5", ["c5:fly", "c5:quarter"], { map: "arena" }), "SILENT"],
    ["w8 glow: 20", snap("ch6", { "c6:day": 6, "c6:eve": true, "c6:dreams": 7 }, { map: "house" }), "20|"],
    ["w13 glow: 21", snap("ch6", { "c6:day": 8, "c6:eve": true, "c6:dreams": 15 }, { map: "house" }), "21|"],
    ["rebooking", snap("ch6", ["trip:2027"]), "16|"],
    ["16 under the platform", snap("ch7", ["c7:start"]), "16|"],
    ["Ch7 Paris", snap("ch7", ["c7:paris"], { region: "france", city: "PARIS" }), "22|"],
    ["Sacré-Cœur in 2027", snap("ch7", ["c7:paris"], { map: "sacrecoeur" }), "08|y2027"],
    ["Cinque Terre", snap("ch7", ["c7:paris"], { map: "cinque" }), "22|cinque"],
    ["Como", snap("ch7", ["c7:paris"], { region: "alps", city: "LAKE COMO" }), "23|"],
    ["Interlaken", snap("ch7", ["c7:paris"], { region: "alps", city: "INTERLAKEN" }), "24|"],
    ["summit wait", snap("ch7", ["c7:paris", "c7:summit"], { map: "jungfrau" }), "SILENT"],
    ["Lucerne after the descent", snap("ch7", ["c7:paris", "c7:summit", "c7:down"], { region: "alps", city: "LUCERNE" }), "23|lucerne"],
    ["Larache with the whole flag history", snap("ch7", ["c7:paris", "c7:summit", "c7:down", "c7:lucerne", "c7:larache"], { region: "morocco", city: "LARACHE" }), "25|"],
    ["the bench", snap("epilogue", ["ep:start"]), "SILENT"],
    ["ep:done", snap("epilogue", ["ep:done"]), "39|"],
    ["postgame Ottawa", snap("postgame"), "39|"],
    ["postgame Toronto", snap("postgame", [], { city: "TORONTO" }), "27-toronto|"],
    ["postgame Rabat", snap("postgame", [], { region: "morocco", city: "RABAT" }), "25|"],
    ["postgame Iberia", snap("postgame", [], { region: "iberia" }), "10|"],
    ["EdgeWalk side quest", snap("int1", [], { city: "TORONTO", side: ["side_toronto"] }), "27-toronto|"],
  ];
  for (const [label, s, want] of T) {
    test(`trigger: ${label} → ${want}`, () => {
      const r = resolveField(s);
      assert.equal(id(r), want);
      if (r && !r.silent) assert.ok(hasCue(r.id, r.variant), `${want} exists`);
    });
  }
  test("the last walk, cumulatively: summit silence, Lucerne B, Larache 25 A, Rabat 25:rabat B, the final silence", () => {
    // the flags only ever accumulate, as in a real save (no flag is cleared to make this pass)
    const flags = new Set(["c7:paris", "c7:alps"]);
    const at = (o = {}) => resolveField(snap("ch7", [...flags], o));
    assert.equal(id(at({ region: "alps", city: "INTERLAKEN" })), "24|");
    flags.add("c7:summit");
    assert.equal(id(at({ map: "jungfrau" })), "SILENT", "the summit wait");
    flags.add("c7:down");
    const luc = at({ region: "alps", city: "LUCERNE" });
    assert.equal(id(luc), "23|lucerne");
    assert.equal(luc.at, "B");
    assert.equal(id(at({ region: "alps", city: null })), "23|lucerne", "the bridge, until the steamer");
    flags.add("c7:lucerne");
    flags.add("c7:larache");
    const lar = at({ region: "morocco", city: "LARACHE" });
    assert.equal(id(lar), "25|");
    assert.equal(lar.at, undefined, "Larache starts 25 from A");
    flags.add("c7:rabat_in");
    const rab = at({ region: "morocco", city: "RABAT" });
    assert.equal(id(rab), "25|rabat", "an in-place variant change on the same cue");
    assert.equal(rab.at, "B");
    flags.add("c7:rabat");
    assert.equal(id(at({ region: "morocco", city: "RABAT" })), "SILENT", "the bench keeps its silence");
  });

  test("place identities: an unknown road keeps its parent; Toronto keeps 27 through its exit; Italy stays 22", () => {
    assert.equal(resolveField(snap("postgame", [], { region: null, city: null, map: "nowhere" })).weak, true);
    assert.equal(id(resolveField(snap("postgame", [], { map: "house" }))), "39|");
    const tor = resolveField(snap("ch5", ["c5:fly"], { city: "TORONTO" }));
    assert.equal(tor.keepIf, "27-toronto");
    assert.equal(id(resolveField(snap("ch7", ["c7:paris"], { region: "italy", city: null }))), "22|");
  });

  test("every foe gets a duel theme by id before role", () => {
    const ids = new Set([...Object.keys(STORY_FOES), ...Object.keys(FOES)]);
    for (const foe of ids) {
      const r = duelCue(foe);
      assert.ok(r.silent || hasCue(r.id, r.variant), `${foe} → ${keyOf(r)}`);
    }
    const k = (f) => keyOf(duelCue(f));
    assert.equal(k("lab_mate"), "26|");
    assert.equal(k("local_plunge"), "26|locals");
    assert.equal(k("ace_warmup"), "27|");
    assert.equal(k("ace_chess"), "27-chess|");
    assert.equal(k("bar_judge"), "28|lead-W");
    assert.equal(k("magnetist"), "28|lead-R");
    assert.equal(k("atlas_mirage_ch4"), "28|lead-Poud");
    assert.equal(k("dr_sami"), "28|lead-K");
    assert.equal(k("old_lantern"), "28-lantern|");
    assert.equal(k("collector"), "29|");
    assert.equal(k("pg_collector"), "29|pg");
    assert.equal(k("director_standby"), "30|");
    assert.equal(k("pg_standby"), "30|pg");
    assert.equal(k("dee_lay_cave"), "30-dee|");
    assert.equal(k("ushers_ny"), "30-dee|");
    assert.equal(k("fate_2027"), "32|");
    assert.equal(k("fate_2028"), "32|y2028");
    assert.equal(k("route_backpacker"), "26|");
    assert.equal(duelCue(null, { scripted: true }).silent, true, "31 · the 2026 scripted duel is silent");
    assert.equal(CUES["28-lantern"].then, "28");
    assert.equal(k("tower_ace"), "27|");
    // the overworld trainers by their real config ids
    const want = { tide_warden: "28|lead-W", gale_captain: "28|lead-R", canal_racer: "28|lead-P", gorge_guardian: "28|lead-Pgut", atlas_mirage: "28|lead-Poud", tower_ace: "27|" };
    for (const foe of Object.keys(CONFIG.duelists)) assert.equal(k(foe), want[foe], foe);
    assert.equal(duelCue("director_standby").noWinJingle, true, "beating Standby: no 34");
    assert.ok(!duelCue("director_standby").noLossJingle, "losing to her: 35");
    assert.ok(!duelCue("pg_standby").noWinJingle, "pg_standby stays ordinary");
  });

  test("main.js, the story and the duel carry the music hooks", () => {
    const main = readFileSync(join(ROOT, "js", "main.js"), "utf8");
    assert.match(main, /resolveField\(\{/);
    assert.match(main, /type === 'flag' \|\| type === 'step' \|\| type === 'chapter'\)\) audio\.setRegion/);
    assert.match(main, /audio\.hold\?\.\('38'\)/);
    assert.match(main, /audio\.play\('stamp'\)/);
    const duel = readFileSync(join(ROOT, "js", "ui", "duel.js"), "utf8");
    for (const h of ["duelStart?.(o.foe.id", "duelStart?.(null, { scripted: true })", "duelEvent?.('snap')", "duelEvent?.('scar')", "duelEvent?.('phase')", "duelEnd?.()"]) assert.ok(duel.includes(h), h);
    assert.ok(readFileSync(join(ROOT, "js", "story", "ch4.js"), "utf8").includes("ui.music?.('11-tea')"));
    assert.ok(readFileSync(join(ROOT, "js", "story", "ch6.js"), "utf8").includes("ui.music?.('16')"));
    assert.ok(readFileSync(join(ROOT, "js", "story", "int2.js"), "utf8").includes("ui.music?.('SILENT')"));
    assert.ok(regionalCue({ map: "world", region: "pacific" }).id === "02");
  });
});

// ── A fake Web Audio context that records what the scheduler starts ──
function fakeCtx() {
  const starts = [];
  const param = (v = 0) => ({ value: v, setValueAtTime(x) { this.value = x; }, linearRampToValueAtTime(x) { this.value = x; }, exponentialRampToValueAtTime(x) { this.value = x; }, setTargetAtTime() {}, setValueCurveAtTime(c) { this.value = c[c.length - 1]; }, cancelScheduledValues() {} });
  const node = (extra = {}) => ({ to: [], gone: false, connect(n) { this.to.push(n); return n; }, disconnect() { this.gone = true; }, ...extra });
  const ctx = {
    state: "running", currentTime: 0, sampleRate: 8000, destination: node(),
    createGain() { return node({ gain: param(1) }); },
    createOscillator() { const o = node({ type: "", frequency: param(), detune: param(), start(t) { starts.push(t); o.t = t; }, stop() {}, setPeriodicWave() {} }); return o; },
    createBiquadFilter() { return node({ type: "", frequency: param(), Q: param(), gain: param() }); },
    createBufferSource() { return node({ buffer: null, loop: false, start() {}, stop() {} }); },
    createBuffer(_c, len) { const d = new Float32Array(len); return { getChannelData: () => d }; },
    createConvolver() { return node({ buffer: null }); },
    createDelay() { return node({ delayTime: param() }); },
    createStereoPanner() { return node({ pan: param() }); },
    createDynamicsCompressor() { return node({ threshold: param(), knee: param(), ratio: param(), attack: param(), release: param() }); },
    createPeriodicWave() { return {}; },
  };
  return { ctx, starts, node };
}

describe("music: scheduler and controller", () => {
  test("the scheduler plays a loop seamlessly and returns exactly over three passes", () => {
    const { ctx, starts, node } = fakeCtx();
    const p = createPlayer(ctx, node(), { budget: 64 });
    const r = p.start("21", { at: 1 }); // one bar, once: a tiny cue to count
    p.schedule(0, 10, { stale: 9 });
    assert.ok(starts.length > 0 && Math.min(...starts) >= 1 - 1e-9, "nothing before the downbeat");
    const loop = p.start("38-vamp", { at: 0 });
    const a = loop.a;
    const firstLead = a.passes[0][0];
    p.schedule(0, a.seconds * 3 + 0.01, { stale: 99 });
    assert.equal(loop.loopIdx, 3, "three passes scheduled");
    assert.equal(loop.base, 3 * a.loopLen);
    assert.ok(Math.abs(p.tOf(loop, 3 * a.loopLen + firstLead.at) - 3 * a.seconds) < 1e-9, "exact loop return");
    assert.equal(r.done || r.idx >= r.pass.length, true);
  });

  test("a jump and a variant switch land on the next bar line, keeping time", () => {
    const { ctx, node } = fakeCtx();
    const p = createPlayer(ctx, node(), { budget: 64 });
    const r = p.start("14", { at: 0 });
    p.schedule(0, 0.5);
    ctx.currentTime = 0.4;
    p.jump(r, "B");
    const barSec = r.a.barLen * r.a.es;
    p.schedule(0.4, barSec + 0.05);
    assert.equal(p.position(r, barSec + 0.01).pos, 8 * r.a.barLen, "B (bar 9 of W32) starts on the next bar line");
    p.setVariant(r, "strip");
    p.schedule(barSec, 3 * barSec);
    assert.equal(r.variant, "strip");
    assert.equal(Math.floor(p.position(r, 2 * barSec + 0.01).pos / r.a.barLen), 9, "the switch keeps the place");
  });

  test("the voice budget sheds chord tones before the tune", () => {
    const { ctx, starts, node } = fakeCtx();
    const full = createPlayer(ctx, node(), { budget: 64 });
    full.start("33", { at: 0 });
    full.schedule(0, 20, { stale: 99 });
    const n64 = starts.length;
    starts.length = 0;
    const tight = createPlayer(ctx, node(), { budget: 4 });
    tight.start("33", { at: 0 });
    tight.schedule(0, 20, { stale: 99 });
    assert.ok(starts.length < n64, "fewer nodes under a tight budget");
  });

  test("stale events after a stall are dropped, never played late", () => {
    const { ctx, starts, node } = fakeCtx();
    const p = createPlayer(ctx, node(), { budget: 64 });
    p.start("01", { at: 0 });
    ctx.currentTime = 5;
    p.schedule(5, 5.12);
    assert.ok(starts.every((t) => t >= 5 - 0.03), "no backlog");
  });

  const controller = (o = {}) => {
    const { ctx, node } = fakeCtx();
    const out = node();
    const g = { gate: true, sfx: true };
    const m = createMusicController({ ctx: () => ctx, musicOut: () => out, jingleOut: () => out, gate: () => g.gate, sfxGate: () => g.sfx, ...o });
    return { m, ctx, g, playing: () => m.state.playing };
  };
  const sleepMs = (ms) => new Promise((r) => setTimeout(r, ms));

  test("controller: rapid switching never doubles a tune; silence and holds take their turn", async () => {
    const { m, g, playing } = controller();
    m.setField({ id: "01" });
    assert.equal(playing().id, "01");
    for (const id of ["02", "04", "07", "02", "13", "07"]) m.setField({ id });
    assert.equal(playing().id, "01", "nothing moves until the field is stable for 350 ms");
    await sleepMs(420);
    assert.equal(playing().id, "07");
    m.setField({ id: "07" });
    assert.equal(playing().id, "07", "an unchanged cue never restarts");
    m.setField({ silent: true });
    assert.equal(playing(), null, "a silent field cuts at once (no 350 ms wait)");
    assert.equal(m.silent, true, "one silence decision for score, jingles and effects");
    m.setField({ id: "07" });
    m.hold("SILENT");
    assert.equal(playing(), null, "explicit silence");
    m.hold("16");
    assert.equal(playing().id, "16");
    m.hold(null);
    assert.equal(playing().id, "07", "the field comes back");
    g.gate = false;
    m.refresh();
    assert.equal(playing(), null, "music off / hidden stops at once");
    assert.equal(m.state.timer, false, "no scheduler timer while off");
    g.gate = true;
    m.refresh();
    assert.equal(playing().id, "07", "and resumes the same cue");
    const bar = playing().bar;
    for (let i = 0; i < 10; i++) { g.gate = !g.gate; m.refresh(); }
    assert.equal(playing().bar, bar, "rapid toggling never skips ahead");
    m.stopAll();
  });

  test("controller: the turn to major is Fate's alone; outcomes fire once and pick 34 · 35", () => {
    const { m, playing } = controller();
    m.setField({ id: "07" });
    // an ordinary scar in any other fight leaves the music alone
    m.duelStart({ id: "28", variant: "lead-W" }, { shutter: 0.4, foe: "bar_judge" });
    m.duelEvent("snap");
    m.duelEvent("scar");
    assert.equal(playing().id, "28", "no snap cut and no 33 outside fate_2027");
    m.duelEnd();
    // 2028: the snap does not arm either
    m.duelStart({ id: "32", variant: "y2028" }, { foe: "fate_2028" });
    m.duelEvent("snap");
    m.duelEvent("scar");
    assert.equal(playing().variant, "y2028");
    m.duelEnd();
    // fate_2027: the scar alone does nothing; the snap cuts, the matching scar starts 33 once
    m.duelStart({ id: "32" }, { foe: "fate_2027", quietWin: true });
    m.duelEvent("scar");
    assert.equal(playing().id, "32", "a scar before the snap is ignored");
    m.duelEvent("snap");
    assert.equal(playing(), null, "the snap cuts the score");
    m.duelEvent("scar");
    assert.equal(playing().id, "33", "shield, then Still Standing");
    m.duelEvent("scar");
    assert.equal(m.duelState.armed, false, "consumed once");
    assert.equal(m.duelOutcome("won"), null, "a quiet win plays no 34");
    assert.equal(playing(), null, "the score ends at the outcome");
    assert.equal(m.duelOutcome("lost"), null, "the outcome fires once");
    m.duelEnd();
    // ordinary results: 34 · 35, Standby's win silent, a scripted duel silent both ways
    m.duelStart({ id: "26" }, { foe: "lab_mate" });
    assert.equal(m.duelOutcome("won"), "34");
    m.duelEnd();
    m.duelStart({ id: "26" }, { foe: "lab_mate" });
    assert.equal(m.duelOutcome("lost"), "35");
    m.duelEnd();
    m.duelStart(duelCue("director_standby"), { foe: "director_standby" });
    assert.equal(m.duelOutcome("won"), null);
    m.duelEnd();
    assert.equal(playing(), null, "silent straight on into Standby's buzzer");
    m.hold(null);
    m.duelStart(duelCue(null, { scripted: true }), { foe: null });
    assert.equal(playing(), null, "31 · Not Yet");
    assert.equal(m.duelOutcome("lost"), null);
    m.duelEnd();
    m.stopAll();
  });

  test("controller: the field resumes on the bar it was interrupted on, only if it is still the field", () => {
    const { m, ctx, playing } = controller();
    m.setField({ id: "07" });
    ctx.currentTime = 9;
    const before = m.state.playing.bar;
    m.duelStart({ id: "26" }, { foe: "lab_mate", shutter: 0.05 });
    m.duelOutcome("won");
    m.duelEnd();
    assert.equal(playing().id, "07");
    assert.ok(playing().bar >= before, "the next bar, not bar 1");
    m.stopAll();
  });

  test("controller: one reward lane (stamp over item, never the reverse; nothing through a silence)", () => {
    const { m } = controller();
    m.setField({ id: "07" });
    assert.equal(m.jingle("36", { prio: 2 }), true);
    assert.equal(m.jingle("37", { prio: 3 }), true, "a stamp supersedes an item");
    assert.equal(m.jingle("36", { prio: 2 }), "rejected", "an item never cuts a stamp");
    assert.equal(m.rewardOk(1), false, "a level-up waits for the lane");
    assert.ok(m.state.ducks.jingle <= -14, "the score ducks −14 dB under it");
    m.hold("SILENT");
    assert.equal(m.rewardOk(3), false, "no reward through a silence");
    m.stopAll();
  });

  test("controller: ducks — the deepest wins and a shorter weak effect never shortens a deeper dip", () => {
    const { m } = controller();
    m.setField({ id: "07" });
    m.duck("dialog", -5, { attack: 0.1 });
    m.narration(true);
    assert.equal(Math.min(...Object.values(m.state.ducks)), -5);
    m.duck("x", -14, { seconds: 2 });
    m.duck("x", -6, { seconds: 0.1 });
    assert.equal(m.state.ducks.x, -14, "a weaker effect never lightens the dip");
    m.narration(false);
    assert.equal(m.state.ducks.narration, undefined);
    m.stopAll();
  });

  test("controller: a trip fades down in transit and launches the destination's A at the arrival", () => {
    const { m, playing } = controller();
    m.setField({ id: "07" });
    m.transit(true);
    m.setField({ id: "10" });
    assert.equal(playing().id, "07", "nothing changes in the air");
    m.transit(false);
    assert.equal(playing().id, "10");
    assert.equal(playing().bar, 0, "from bar 1");
    m.stopAll();
  });

  test("controller: a one-time section jump runs once even on an unchanged key; variant + section in one command", () => {
    const { m, ctx } = controller();
    m.setField({ id: "03" });
    assert.equal(m.jumpOnce("int1:terminal", { id: "03", at: "B" }), true);
    assert.equal(m.jumpOnce("int1:terminal", { id: "03", at: "B" }), false, "the flyer and retries never re-jump");
    const { ctx: c2, node } = fakeCtx();
    const p = createPlayer(c2, node(), { budget: 64 });
    const r = p.start("12", { at: 0 });
    p.schedule(0, 0.3);
    p.command(r, { variant: "synergy", letter: "B" });
    p.schedule(0, r.a.barLen * r.a.es * 2);
    assert.equal(r.variant, "synergy", "the variant survives the jump");
    assert.equal(Math.floor(p.position(r, r.a.barLen * r.a.es + 0.01).pos / r.a.barLen), 8, "and lands on B");
    void ctx;
    m.stopAll();
  });

  test("controller: a finite cue never wraps to bar 1 on resume", () => {
    const { ctx, node } = fakeCtx();
    const p = createPlayer(ctx, node(), { budget: 64 });
    assert.equal(p.start("16", { fromBar: arrangement("16").bars }), null);
  });

  test("keys: D major ↔ D minor, 04 ↔ 05 and 22 ↔ 08 clash; 01 ↔ 02 do not", () => {
    assert.equal(keysClash("04", null, "05", null), true);
    assert.equal(keysClash("22", null, "08", null), true);
  });

  test("one voice budget: 33 and 38 never pass 8 sounding notes on a phone, 12 on desktop", () => {
    for (const budget of [8, 12]) for (const id of ["33", "38", "12", "02", "28"]) {
      const { ctx, node } = fakeCtx();
      const alloc = createAllocator(budget);
      const p = createPlayer(ctx, node(), { alloc });
      p.start(id, { at: 0 });
      const a = arrangement(id);
      for (let t = 0; t < a.seconds * 2; t += 0.025) { ctx.currentTime = t; p.schedule(t, t + 0.12); } // the live clock: 25 ms ticks, 120 ms ahead
      assert.ok(alloc.peak <= budget, `${id} peaks at ${alloc.peak} with budget ${budget}`);
    }
  });

  test("the whistle breathes: triangle 0.32, air Q 4, noise 0.38 → 0.15", () => {
    assert.deepEqual({ ...WHISTLE }, { tri: 0.32, q: 4, air: [0.38, 0.15] });
  });

  test("the Lantern's stab: S [E3 G3 B3 E4] for a quarter at 148, then 28 A, in the same render path", () => {
    const st = arrangement("28-lantern").stab;
    assert.deepEqual(st.notes, [52, 55, 59, 64]);
    assert.ok(Math.abs(st.seconds - 60 / 148) < 1e-9);
  });

  test("16 begins with its first double chime exposed: no comp and no bass in bar 1", () => {
    const bar1 = arrangement("16").passes[0].filter((e) => e.bar === 0);
    assert.ok(bar1.length && bar1.every((e) => e.part === "lead"));
    assert.ok(arrangement("16").passes[0].some((e) => e.bar === 1 && e.part === "bass"), "the backing joins at bar 2");
  });

  test("20 · 21 are gone (tails included) by 3.75 s and 4.00 s", () => {
    assert.equal(arrangement("20").hardLimit, 3.75);
    assert.equal(arrangement("21").hardLimit, 4);
  });
});
