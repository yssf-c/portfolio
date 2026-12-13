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
  expandForm, arrange, resolveSpec, voiceChord, bassRoot, take, reflect, FORMS,
} from "../public/travels/js/game/music/score.js";
import { RANGES, INSTRUMENTS, DRUM_KIT } from "../public/travels/js/game/music/synth.js";
import { createPlayer, arrangement, hasCue } from "../public/travels/js/game/music/sequencer.js";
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

  test("harmony: chord voices G3–C5, no semitone rub against the sounding tune, bass in E1–G3", () => {
    assert.deepEqual(voiceChord("Fmaj7", { avoid: [64] }).map((p) => p % 12).includes(5), false, "E in the tune: no F against it");
    assert.equal(bassRoot("Dm/A"), 45);
    assert.equal(bassRoot("C#m7b5"), 49);
    for (const [id] of played) {
      const a = arrangement(id);
      const ev = a.passes[0];
      const lead = ev.filter((e) => e.part === "lead" && e.prio === 0);
      for (const e of ev.filter((x) => (x.part === "chord" || x.part === "pad") && !x.low)) {
        if (e.midi < 55 || e.midi > 72) assert.fail(`${id}: chord voice ${e.midi} at ${e.at} outside G3–C5`);
        const sounding = lead.filter((l) => e.at >= l.at && e.at < l.at + l.written);
        for (const l of sounding) {
          const d = Math.abs(l.midi - e.midi) % 12;
          assert.ok(d !== 1 && d !== 11, `${id}: ${e.inst} ${e.midi} rubs ${l.midi} at eighth ${e.at}`);
        }
      }
      for (const e of ev.filter((x) => x.part === "bass" && x.inst === "bass")) assert.ok(e.midi >= 28 && e.midi <= 55, `${id}: bass ${e.midi}`);
    }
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
    ["rest until walking home", snap("ch1", ["c1:warden", "c1:fire_locals", "c1:bonfire"], { region: "pacific" }), "SILENT"],
    ["walking home", snap("ch1", ["c1:warden", "c1:fire_locals", "c1:bonfire", "c1:walk"], { region: "pacific" }), "02|"],
    ["Interlude 1", snap("int1", [], { map: "house" }), "03|"],
    ["Ch2 Québec", snap("ch2", [], { region: "maritimes", city: "QUÉBEC CITY" }), "04|"],
    ["magnetic_hill", snap("ch2", [], { map: "magnetic_hill" }), "04|hill"],
    ["tide_cave", snap("ch2", [], { map: "tide_cave" }), "05|"],
    ["c2_fog", snap("ch2", ["c2:aya"], { x: 210, y: 150, region: "maritimes", city: "HALIFAX" }), "05|"],
    ["fog lifts", snap("ch2", ["c2:aya", "c2:lantern"], { x: 210, y: 150, region: "maritimes" }), "04|"],
    ["Interlude 2", snap("int2"), "06|"],
    ["the feather", snap("int2", ["i2:fridge"]), "06|feather"],
    ["ticket handoff", snap("int2", ["i2:fridge", "ticket:ams"]), "SILENT"],
    ["Ch3 Amsterdam", snap("ch3", [], { region: "benelux", city: "AMSTERDAM" }), "07|"],
    ["Paris in Ch3", snap("ch3", [], { region: "france", city: "PARIS" }), "08|"],
    ["the stakeout", snap("ch3", ["c3:cannes"], { region: "france", city: "NICE" }), "07|stakeout"],
    ["casino", snap("ch3", [], { map: "casino" }), "09|"],
    ["staff corridor", snap("ch3", [], { map: "staff_corridor" }), "09|corridor"],
    ["the vault", snap("ch3", [], { map: "yacht" }), "09|vault"],
    ["Ch4 Barcelona", snap("ch4", [], { region: "iberia", city: "BARCELONA" }), "10|"],
    ["the gorge", snap("ch4", [], { map: "caminito" }), "10|gorge"],
    ["Tangier", snap("ch4", [], { region: "morocco", city: "TANGIER" }), "11|"],
    ["Hercules cave", snap("ch4", [], { map: "hercules" }), "11|cave"],
    ["Interlude 3", snap("int3", [], { map: "house" }), "12|"],
    ["synergy reveal", snap("int3", ["synergy_key"], { map: "house" }), "12|synergy"],
    ["Ch5 streets", snap("ch5", [], { region: "newyork", city: "NEW YORK CITY" }), "13|"],
    ["the arena", snap("ch5", [], { map: "concourse" }), "14|"],
    ["lockdown returns on B", snap("ch5", ["c5:lockdown"], { map: "arena" }), "14|court"],
    ["tunnels strip", snap("ch5", ["c5:lockdown"], { map: "tunnels" }), "14|strip"],
    ["Ch6 w0b", snap("ch6", { "c6:day": 1 }), "15|w0b"],
    ["Ch6 w2", snap("ch6", { "c6:day": 2 }), "15|w2"],
    ["Ch6 w6", snap("ch6", { "c6:day": 4 }), "15|w6"],
    ["boot off", snap("ch6", { "c6:day": 7, "c6:boot_off": true }), "15|boot"],
    ["at night", snap("ch6", { "c6:day": 4, "c6:eve": true }), "15|night"],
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
    ["Larache", snap("ch7", ["c7:paris", "c7:summit", "c7:down", "c7:lucerne", "c7:larache"], { region: "morocco", city: "LARACHE" }), "SILENT"],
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
  test("Larache before the story ends plays 25; Rabat arrival jumps to B", () => {
    const base = ["c7:paris", "c7:summit", "c7:down", "c7:lucerne"];
    const s = snap("ch7", [...base, "c7:larache"], { region: "morocco", city: "LARACHE" });
    // the summit silence only lasts until Lucerne: here the trip is south already
    s.flag = (k) => [...base, "c7:larache"].includes(k) && k !== "c7:summit";
    assert.equal(id(resolveField(s)), "25|");
    const r = resolveField({ ...s, flag: (k) => ["c7:paris", "c7:rabat_in"].includes(k) });
    assert.equal(id(r), "25|rabat");
    assert.equal(r.at, "B");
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

  test("controller: rapid switching never doubles a tune; silence, duels and holds take their turn", async () => {
    const { ctx, node } = fakeCtx();
    const out = node();
    let gate = true;
    const m = createMusicController({ ctx: () => ctx, musicOut: () => out, jingleOut: () => out, gate: () => gate, sfxGate: () => true });
    const runs = () => m.state;
    m.setField({ id: "01" });
    assert.equal(runs().playing.id, "01");
    for (const id of ["02", "04", "07", "02", "13", "07"]) m.setField({ id });
    assert.equal(runs().playing.id, "01", "nothing moves until the field is stable for 350 ms");
    await new Promise((r) => setTimeout(r, 420));
    assert.equal(runs().playing.id, "07");
    m.setField({ id: "07" });
    assert.equal(runs().playing.id, "07", "an unchanged cue never restarts");
    m.hold("SILENT");
    assert.equal(runs().playing, null, "explicit silence");
    m.hold("16");
    assert.equal(runs().playing.id, "16");
    m.hold(null);
    assert.equal(runs().playing.id, "07", "the field comes back");
    m.duelStart({ id: "28", variant: "lead-W" }, { shutter: 0.4 });
    assert.equal(runs().playing.id, "28");
    m.duelEvent("snap");
    assert.equal(runs().playing, null, "the snap cuts the score");
    m.duelEvent("scar");
    assert.equal(runs().playing.id, "33", "shield, then Still Standing");
    m.duelOutcome();
    assert.equal(runs().playing, null, "the score ends at the outcome");
    m.duelEnd();
    assert.equal(runs().playing.id, "07", "back to the field after closing");
    gate = false;
    m.refresh();
    assert.equal(runs().playing, null, "music off / hidden stops at once");
    assert.equal(runs().timer, false, "no scheduler timer while off");
    gate = true;
    m.refresh();
    assert.equal(runs().playing.id, "07", "and resumes the same cue");
    const bar = runs().playing.bar;
    for (let i = 0; i < 10; i++) { gate = !gate; m.refresh(); }
    assert.equal(runs().playing.bar, bar, "rapid toggling never skips ahead");
    m.stopAll();
  });
});
