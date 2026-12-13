// ═══════════════════════════════════════════════
// CUE SHEET · DUELS AND PUNCTUATION (26–37) — the battle themes, the
// scripted silence, Fate's two years, and the four one-shot jingles.
// Same conventions as route.js.
// ═══════════════════════════════════════════════

import { parseScore, take, cat, tag } from '../../js/game/music/score.js';
import { H, L, C, F } from './motifs.js';
import { ROUTE_SOURCES } from './route.js';

const S = parseScore;
const { S07, S15, S22, T16 } = ROUTE_SOURCES;

// ── 26 · Room for Two ──
const S26 = S(`
A G B4 B4 r G4 D5/2 B4 A4 | Em G4/2 E4 G4 B4/3 r | C E5 D5 C5/2 r G4 A4 C5 | D7 F#4/2 A4 C5 D5/2 r/2
T Am E5 C5/2 B4 A4 E4 G4 A4 | D7 D5/3 C5 A4/2 r/2
B Bm F#4/2 D4 F#4 B4/2 A4 F#4 | C E4 G4 C5/2 E5/3 r | Am C5 A4 r E4 A4/2 G4 E4 | D7 F#4 A4 C5 A4 D5/3 r
`);

// ── 27 · Counts Everything — B = 26 B, T = 26 T ──
const S27 = S('A G D4 G4 B4 D5 r B4 D5/2 | C E5/2 E5 D5 C5/2 G4/2 | Em B4 E5/2 D5 B4 G4 E4 G4 | D A4/2 F#4 A4 D5/2 r/2');
S27.T = S26.T;
S27.B = S26.B;

// ── 28 · Ink Still Wet ──
const S28 = S(`
A Dm D5/2 A4 F4 r E4 F4 A4 | Bb Bb4/3 F4 D4 F4 Bb4 D5 | Gm G4 Bb4 D5/2 G5/2 F5 D5 | A7 C#5/2 E5 C#5 A4/2 r/2
T C G4 C5 E5/2 D5 C5 G4 E4 | A7 A4/2 G4 E4 C#4/3 r
B F A4/3 C5 F5/2 E5 C5 | C/E G4/2 E4 G4 C5/2 r E5 | Gm D5/2 Bb4 G4 D4 G4 Bb4 D5 | A7 E5/3 G4 A4/2 r/2
`);

// ── 29 · Half Value — A = C plus 07 A3–4, T = 07 T, B = 07 B ──
// The answering two bars of each B go to alternating Pacific W and Atlantic R at half velocity
const S29 = { A: cat(C, take(S07.A, 3, 4)), T: S07.T, B: S07.B };

// ── 30 · Gate B22 — A = L then 28 A3–4, T = 28 T ──
const B30 = S('B Bb F4/2 D4 F4 Bb4/3 A4 | Gm G4/2 D5/2 Bb4/3 r | Dm/A A4/2 A4 r F4/3 E4 | A7 E4/2 G4/2 C#4/3 r').B;
const S30 = { A: cat(L, take(S28.A, 3, 4)), T: S28.T, B: B30 };

// ── 32 · Three Grains — A = F then these two bars ──
const S32 = S(`
A Bb D5/2 Bb4/2 F4/3 D4 | A7 E4/3 G4 C#4/2 r/2
B Gm G4/3 D4 Bb3/2 D4/2 | Dm F4/2 A4 C5 A4/3 r | Em7b5 Bb4 G4/2 E4 D4/2 G4/2 | A7 A4/4 r/4
`);
S32.A = cat(F, S32.A);

// ── 33 · Still Standing — A = H1–2 then 22 A3–4, T = 22 T, B = 15 B ──
const S33 = { A: cat(take(H, 1, 2), take(S22.A, 3, 4)), T: S22.T, B: S15.B };

// ── One-shots: each line contains the whole piece ──
const J = S(`
34 G6 B4 E5 D5 B4 | D F#5 D5/3
35 Em7 B4 G4 E4/2 | Bm F#4/3 r
36 G6 B4 E5 D5/2
37 A7 r E4 G4 C#5 | D D5/2 A4 D5
`);

const jingle = (o) => ({ loop: false, jingle: true, dry: true, drums: null, ...o });

export const DUELS = {
  '26': {
    title: 'Room for Two', meter: '4/4', tempo: 144, form: 'D40', loopSec: 67, sections: S26, duel: true,
    voices: ['P', 'W'], comp: [{ inst: 'K', style: 'backbeat' }], bass: { style: 'springy' },
    drums: { pattern: '...r...r' },
    variants: { locals: { echo: { eighths: 1 }, echoVoice: 1 } }, // the single eighth tap on the answering W only
  },
  '27': {
    title: 'Counts Everything', meter: '4/4', tempo: 152, form: 'D40', loopSec: 63, sections: S27, duel: true,
    voices: ['O', 'W'], comp: [{ inst: 'P', style: 'offbeats' }], bass: { style: 'default' },
    drums: { pattern: '......R.' },
  },
  '27-chess': {
    title: 'Counts Everything (chess)', meter: '4/4', tempo: 92, form: 'S24', loopSec: 63, sections: S27, duel: true,
    voices: ['K', 'P'], comp: [], bass: { style: 'default' }, drums: null, thin: 'vary', varyBass2: true,
  },
  '27-toronto': {
    title: 'Counts Everything (Toronto field)', meter: '4/4', tempo: 116, form: 'W32', loopSec: 66, sections: S27,
    voices: ['P', 'W'], comp: [], bass: { style: 'default' }, drums: null, thin: 'vary', varyBass2: true,
  },
  '28': {
    title: 'Ink Still Wet', meter: '4/4', tempo: 148, form: 'D40', loopSec: 65, sections: S28, duel: true,
    voices: ['R', 'P'], comp: [{ inst: 'S', style: 'short' }], bass: { style: '332' },
    drums: { pattern: 'K..K..r.' },
    // each Keeper's home chapter lead on A (11's P for Mirage, 15's K for Sami)
    variants: Object.fromEntries(['W', 'R', 'P', 'Pgut', 'Poud', 'K'].map((v) => [`lead-${v}`, { voices: [v, 'P'] }])),
  },
  '28-lantern': {
    // X on R and S, 6/8 at dotted quarter 74, once; then one Em stab on the following quarter at 148, then 28's A
    title: 'Ink Still Wet (Old Lantern preface)', meter: '6/8', tempo: 74, loop: false, loopSec: 3.24, duel: true, then: '28',
    voices: ['R', 'R'], comp: [{ inst: 'S', style: 'held', pad: true }], bass: { style: 'held' }, drums: null,
    form: [{ bars: S('X Em B4/3 E5/2 B4 | B7 A4/3 D#5/2 A4').X, drums: false }],
    // S [E3 G3 B3 E4], one quarter at 148 (405.4 ms slot, 90% gate), in the audio clock, then 28 A
    stab: { notes: [52, 55, 59, 64], inst: 'S', vel: 0.35, seconds: 60 / 148 },
  },
  '29': {
    title: 'Half Value', meter: '4/4', tempo: 132, form: 'D40', loopSec: 73, sections: S29, duel: true,
    voices: ['G', 'K'], comp: [{ inst: 'P', style: 'offbeats', brittle: true }], bass: { style: 'short' },
    drums: { pattern: '..b...b.' },
    answerB: [{ inst: 'W', vel: 0.5 }, { inst: 'R', vel: 0.5 }],
    // pg: both borrowed B3–4 answers become 07's P at full velocity (C's half-velocity copy stays)
    variants: { pg: { voices: ['P', 'K'], answerB: [{ inst: 'P', vel: 1 }] } },
  },
  '30': {
    title: 'Gate B22', meter: '4/4', tempo: 136, form: 'D40', loopSec: 71, sections: S30, duel: true,
    voices: ['G', 'R'], comp: [{ inst: 'O', style: 'clipped' }], bass: { style: 'pulse' },
    drums: { pattern: '..r...r.' },
    variants: {
      thin: { voices: ['G', 'G'], comp: [], drums: null },
      pg: { voices: ['K', 'G'], sections: { ...S30, T: T16 } },
    },
  },
  '30-dee': {
    title: 'Gate B22 (Dee & Lay)', meter: '4/4', tempo: 152, form: 'D40', loopSec: 63, sections: S30, duel: true,
    voices: ['Rnasal', 'R'], comp: [{ inst: 'P', style: 'short' }], bass: { style: '332' }, // nasal R on A, regular R on B
    drums: { pattern: '......r.' },
  },
  '32': {
    title: 'Three Grains', meter: '4/4', tempo: 112, form: 'W32', loopSec: 69, sections: S32, duel: true,
    voices: ['K', 'W'], comp: [{ inst: 'S', style: 'held', pad: true }], bass: { style: 'default' },
    drums: { pattern: 'L.L.L...', db: -4 },
    variants: { y2028: { double: [{ inst: 'P', db: -6, voice: 0 }], drums: { pattern: 'L.L.L.r.', db: -4 } } },
  },
  '33': {
    title: 'Still Standing', meter: '4/4', tempo: 140, form: 'D40', loopSec: 69, sections: S33, duel: true,
    // H1–2's two safe dyads, then short S offbeats and the brush from bar 3
    voices: ['W', 'K'], comp: [{ inst: 'P', style: 'broken' }, { inst: 'S', style: 'held', pad: true, untilBar: 2, then: 'offbeats', thenClipped: true }], bass: { style: 'stride' },
    drums: { pattern: '..b...b.', fromBar: 2 },
  },
  '34': jingle({ title: 'Your Turn', meter: '2/4', tempo: 144, loopSec: 1.67, voices: ['R', 'G'], comp: [{ inst: 'P', style: 'downbeat' }], bass: null,
    form: [{ bars: [J['34'][0], { ...J['34'][1], voice: 1 }], drums: false }] }),
  '35': jingle({ title: 'Catch Your Breath', meter: '2/4', tempo: 112, loopSec: 2.14, voices: ['K', 'K'], comp: [{ inst: 'S', style: 'held' }], bass: null,
    form: [{ bars: J['35'], drums: false }] }),
  '36': jingle({ title: 'Pocket', meter: '2/4', tempo: 150, loopSec: 0.8, voices: ['G', 'G'], comp: [], bass: { style: 'pluckG3', inst: 'P' },
    form: [{ bars: J['36'], drums: false }] }),
  '37': jingle({ title: 'Fresh Ink', meter: '2/4', tempo: 120, loopSec: 2, voices: ['P', 'G'], comp: [{ inst: 'K', style: 'downbeat' }], bass: null,
    drums: { pattern: 'r...' },
    form: [{ bars: [J['37'][0], { ...J['37'][1], voice: 1 }], drums: true }] }),
};

export const DUEL_SOURCES = { S26, S27, S28, S29, S30, S32, S33, J, tag };
