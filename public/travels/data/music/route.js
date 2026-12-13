// ═══════════════════════════════════════════════
// CUE SHEET · THE ROUTE (00–25) — title, every chapter and interlude, the
// places with their own tune, and the five nights. Melodies are the music
// direction's own bars; the band is named the way the brief names it:
// voices = [first voice (A), second voice (B)], comp = chord instruments,
// bass style, one drum string per bar (one char per eighth, see score.js).
//
// Instruments: P thumbed string (Pgut / Poud / Pmute colours) · K felt
// electric piano · G glass · W whistle · R reed (Racc accordion, Rnasal) ·
// O compact organ · S dark strings · bass (thumbed triangle).
// ═══════════════════════════════════════════════

import { parseScore, take, cat, tag, mapPitch, withChords, mapChords, reverseBars, snagFirst, shortToRests } from '../../js/game/music/score.js';
import { H, L, C, X, F, F6 } from './motifs.js';

const S = parseScore;
const noteIs = (p, name) => p % 12 === name;

// ── 00 · Forty-six, forty-seven — the title, expectant ──
const T00 = S('00 Gmaj7 B4/2 D5/2 F#4/3 r | Em7 G4/3 E4 B4/2 r/2')['00'];

// ── 01 · Countertop ──
const S01 = S(`
A D F#4/2 A4 B4 r A4 D5/2 | G B4/3 G4 D4/2 r/2 | Em7 E4 G4/2 B4 D5/2 B4 G4 | A7 A4/3 E4 C#4/2 r/2
T G6 B4/2 G4 A4 B4/2 E4/2 | D F#4/3 E4 D4/3 r
B F#m7 C#5/2 A4/2 E5/3 C#5 | Gmaj7 D5/2 B4 A4 G4/3 r | Em7 G4/2 E4 G4 D5/2 E5 D5 | Bm7 B4/3 A4 F#4/2 r/2
`);

// ── 02 · Wax on the Rail ──
const S02 = S(`
A G D4 G4/2 A4 B4/2 | F C5/2 A4 F4/2 r | C E4 G4/2 C5 B4 G4 | G B4/3 A4 G4/2
T Am A4/2 C5 E5/2 C5 | Dm D5/3 A4/2 r
B Em B4/2 G4 E4/3 | F A4 C5/2 D5 C5 A4 | C G4/2 E4 G4/2 C5 | Dm A4/2 F4 D4/2 r
`);

// ── 03 · Please Remain ──
const S03 = S(`
A Dm F4 A4 r A4 D5/2 A4/2 | Bb F4/3 D4 Bb3/2 r/2 | Gm D4 G4 Bb4/2 A4 G4 D4/2 | A7 E4/2 r C#4 E4/3 r
T Bb F4/2 Bb4/2 D5/3 C5 | A7 C#5/2 A4/2 E4/2 r/2
`);
S03.B = cat(L, tag(L, { inst: 'R', db: -2 })); // B = L twice, second on low R at pitch

// ── 04 · Three Bridges, Still Warm ──
const S04 = S(`
A Em E4 G4 B4 B4/2 A4 | A C#5/2 A4 E4/2 r | Dmaj7 F#4 A4 D5 C#5/2 A4 | Em B4/3 G4 E4 r
T G D5/2 B4 A4 G4 B4 | A A4/3 E4/2 r
B Bm F#4/3 B4/2 D5 | C#m7b5 E5/2 C#5 B4 G4 E4 | D D4 F#4 A4 F#4 A4 D5 | Bm D5/3 F#4/2 r
`);

// ── 05 · False Light — A = X twice (echo second on P), B = 04 A darkened ──
const S05 = {
  A: cat(X, tag(X, { inst: 'P' })),
  B: mapChords(mapPitch(take(S04.A, 1, 4), (p) => (noteIs(p, 1) ? p - 1 : p)), (c) => ({ A: 'Am', Dmaj7: 'D7' }[c] || c)),
};

// ── 06 · Seven Clean Squares ──
const S06 = S(`
A Am E4/3 r A4/2 C5/2 | Fmaj7 E5/2 C5/2 r/3 A4 | Dm F4/2 D4/3 r A4/2 | E7 G#4/4 r/4
T Fmaj7 A4/3 G4 E4/2 C4/2 | E7 B3/3 r G#3/3 r
`);
// On the feather: B = C twice, the last repeat omits its second copy (rest four eighths there)
const C_LAST = [{ ...C[0], notes: [...C[0].notes.slice(0, 4).map((n) => ({ ...n })), { p: null, d: 4 }] }, { ...C[1], notes: C[1].notes.map((n) => ({ ...n })) }];
const B06_FEATHER = cat(C, C_LAST);

// ── 07 · Seven Raised Bridges ──
const S07 = S(`
A Am r E4 A4 C5/2 B4 A4 E4 | Dm F4/2 A4 r D5/3 C5 | G7 B4 D5 r B4 G4/2 A4 B4 | C E5/3 D5 C5/2 r/2
T Bm7b5 D5 F5/2 D5 B4/2 A4 F4 | E7 E4/2 G#4 B4 E5/2 r/2
B Fmaj7 A4/3 C5 E5/2 C5 A4 | C/G G4/2 E4 G4 C5/3 r | Dm F4 A4 D5/2 F5/2 E5 D5 | E7 B4/3 G#4 E4/2 r/2
`);

// ── 08 · The Rope ──
const S08 = S(`
A C r/2 E4 G4 C5/2 | Am E5/3 D5 C5 A4 | Dm F4/2 A4 D5 F5/2 | G7 B4/3 A4 G4/2
T F A4/2 C5/2 A4 F4 | C G4/2 E4 C5/3
B Em B4/3 G4 E4/2 | Am A4 C5 E5 D5 C5/2 | D7 F#4/2 A4 D5 C5/2 | G7 B4/2 G4/2 r/2
`);
// In 2027: fill A1's rest with G4/2, and let G double the last C5
const S08_2027 = { ...S08, A: [{ ...S08.A[0], notes: [{ p: 67, d: 2 }, ...S08.A[0].notes.slice(1).map((n) => ({ ...n }))], double: [{ inst: 'G', db: -6, only: 72 }] }, ...take(S08.A, 2, 4)] };

// ── 09 · Alphabetical — A = C then 07 A3–4, B = 07 B ──
const S09 = { A: cat(C, take(S07.A, 3, 4)), B: take(S07.B, 1, 4) };

// ── 10 · Thirty-three ──
const S10 = S(`
A Dm A4/3 F4 E4 D4 | C G4 E4/2 G4 C5/2 | Bb D5/2 C5 Bb4 A4 F4 | A7 E4/2 C#4 E4 A4/2
T Gm Bb4 D5 Bb4 G4 D4 G4 | Dm F4 E4 D4/4
B F C5/2 A4 F4 A4/2 | Gm G4 Bb4 D5/2 E5 D5 | Dm/A A4/2 F4 D4 F4 A4 | A7 G4/3 E4 C#4/2
`);
// T in three groups of two against the bass in two groups of three
S10.T = S10.T.map((b) => ({ ...b, notes: b.notes.map((n, i) => ({ ...n, v: i % 2 ? 0.72 : 1 })) }));
S10.T[1].notes = [{ p: 65, d: 1, v: 1 }, { p: 64, d: 1, v: 0.72 }, { p: 62, d: 4, v: 1 }];

// ── 11 · Tea on the Other Shore ──
const S11 = S(`
A Dm D4 A4 G4 F4/2 E4 | G G4/2 B4 D5/2 B4 | C C5 G4/2 E4 G4 A4 | Dm F4/3 E4 D4/2
T Em B4/2 A4 G4 E4 G4 | Dm A4/3 D4/2 r
B F A4 C5/2 A4 F4 A4 | G B4/2 D5 E5 D5 B4 | Am C5/3 B4 A4 E4 | Dm F4/2 E4 D4/2 r
TEA G6 G4/2 B4 D5/2 E5 | G D5 B4 r/4 | A7 C#5/3 B4 A4/2
`);

// ── 12 · Six Sleeps ──
const S12 = S(`
A D6 A4/3 F#4 B4/2 A4/2 | Em7 G4 E4/2 G4 B4/3 r | Gmaj9 D5/3 B4 A4/2 G4/2 | A7 E4/2 G4/2 C#4/3 r
T Bm9 F#4 A4/2 D5 C#5/2 B4/2 | Gmaj9 A4/2 G4 F#4 G4/3 r
`);
const B12_SYNERGY = cat(take(H, 5, 6), S01.T); // H5–6 then 01 T

// ── 13 · Transfer at Midnight ──
const S13 = S(`
A F6 r C4 F4 r A4/2 C5 A4 | D7 F#4 A4 C5/2 r A4 F#4/2 | Gm7 G4/2 Bb4 D5/2 C5 Bb4 G4 | C7 E4/3 G4 Bb4/2 r/2
T Gm7 D5/2 Bb4 G4 r D4 F4 G4 | C9 Bb4/2 G4/2 E4/3 r
B Bbmaj7 F5/3 D5 C5 Bb4 A4 F4 | Am7 E4/2 G4 A4 C5/3 r | Gm7 Bb4 G4/2 D4 F4 G4 Bb4 D5 | C7 E5/2 D5 Bb4 G4/2 r/2
`);

// ── 14 · Section 112 ──
const S14 = S(`
A Dm D4/2 r A4 A4 C5 D5/2 | Bb F4/2 r F4 Bb4/2 D5/2 | C E5 D5 C5/2 G4/2 r G4 | Dm A4/3 F4 D4/2 r/2
T Gm G4/2 D5 D5 r Bb4 G4/2 | A7 A4/2 E4 G4 C#5/2 r/2
B Gm Bb4/3 D5 G4/2 r D4 | Dm F4/3 A4 D5/2 r A4 | Bb Bb4 F4 Bb4 D5/2 C5 Bb4 F4 | A7 E4/2 G4/2 A4/3 r
`);

// ── 15 · One More Tile ──
const S15 = S(`
A D6(add9) F#4/3 r E4/2 D4/2 | Bm7 r/2 F#4 A4 B4/3 r | Gmaj7 G4/3 r F#4/2 D4/2 | A7 E4/4 r/4
T Em7 G4 B4/2 A4 G4/2 E4/2 | D6 r/8
B Bm7 F#4 B4/3 A4 D5/2 C#5 | Gmaj7 B4/2 A4 G4 F#4/3 r | Em7 E4/3 G4 B4/2 D5/2 | A7 C#5/4 A4/2 r/2
`);

// 15 T2 (`D6 r/8`): rehab leaves its hole: held D2, [F#3 B3] where S plays, nothing else in the bar
S15.T[1].late = { s: ['F#3', 'B3'], p: null, bass: 'held', drums: null };

// ── 16 · Window Seat — G plays L over K, then these two bars ──
const T16 = S('16 D D4/4 F#4/2 A4/2 | Gmaj7 B4/3 A4 G4/3 r')['16'];

// ── 22 · The Green Board (24 derives from it, so it lives here) ──
const S22 = S(`
A D F#4 A4 D5/2 r C#5 D5 F#5 | A E5/3 C#5 A4/2 E4/2 | Bm D4 F#4 B4/2 A4 D5/2 B4 | G G4/3 B4 D5/2 r/2
T Em7 E5/2 D5 B4 G4/2 E4 G4 | A7 A4/3 G4 E4/2 r/2
B G6 B4/2 G4 D5/2 B4 A4 G4 | D/F# F#4/2 A4 D5 F#5/3 r | Em7 E5/2 B4 G4 D5/2 B4 G4 | A7 C#5/2 B4 A4 E4/3 r
`);

// ── 23 · Both Banks — B = 02 B with bar 2 on Am, bar 4 on D major (F4→F#4) ──
const S23 = S(`
A G B4/3 D5 B4 G4 | Am C5/2 A4 E4/3 | Em G4 B4/2 E5/2 D5 | D A4/3 F#4/2 r
T C E5/3 C5 G4 E4 | G D4/2 B4 G4/3
`);
S23.B = mapPitch(withChords(take(S02.B, 1, 4), [null, 'Am', null, 'D']), (p, i) => (i === 3 && p === 65 ? 66 : p));

// ── 25 · Eight Centuries — A = 11 A1–2 then these two bars ──
const S25 = S(`
A G B4/2 D5 E5 D5 B4 | D A4/3 F#4/2 r
T Em G4 B4/2 A4 G4 E4 | A7 C#4/3 E4/2 r
B D A4 D5/2 C#5 E5 D5 | Bm B4/2 A4 F#4/2 r | G G4/2 B4 D5/2 B4 | A7 E5/3 C#5/2 r
`);
S25.A = cat(take(S11.A, 1, 2), S25.A);

// ── The five nights: F replaces bars 15–16 (and 31–32 in 18), chords and all ──
/** A copy of a cue's sections with F (or F6) dropped into the given bars of the expanded form. */
const withF = (barsF, opts) => tag(barsF, { voice: 0, ...opts });

// 18's radio snags: A1 repeats its first three eighths in its second half; B plays backwards
const S18 = { A: [snagFirst(S04.A[0], 3, 6), ...take(S04.A, 2, 4)], T: S04.T, B: reverseBars(S04.B) };

// 24: 22 with every pitched note shorter than a quarter turned to rest, except each bar's first attack
const S24c = { A: shortToRests(S22.A), T: shortToRests(S22.T), B: shortToRests(S22.B) };

// Drum strings (one char per eighth): K skin · k soft skin · L low skin · b brush · r rim ·
// R double rim · t tap · T light tap · D hand-drum low · c clap · '+' layers two strings
export const ROUTE = {
  '00': {
    title: 'Forty-six, forty-seven', meter: '4/4', tempo: 96, loop: false, loopSec: 10,
    voices: ['G', 'K'], comp: [{ inst: 'S', style: 'dyads' }], bass: null,
    form: [{ bars: [
      ...tag(take(H, 1), { shell: ['D4', 'F#4'] }),
      ...tag(T00, { voice: 1 }).map((b, i) => ({ ...b, shell: [['G3', 'B3'], ['G3', 'D4']][i] })),
      ...tag(take(H, 4), { shell: ['G3', 'C#4'] }),
    ], drums: false }],
  },
  '01': {
    title: 'Countertop', meter: '4/4', tempo: 100, form: 'W32', loopSec: 77, sections: S01,
    voices: ['K', 'W'], comp: [{ inst: 'P', style: 'offbeats' }], bass: { style: 'default' },
    drums: { pattern: '..b...b.', db: -3 },
    variants: {
      inside: { voices: ['K', 'K'], comp: [{ inst: 'P', style: 'roots', db: 2 }], bass: null, drums: null },
    },
  },
  '02': {
    title: 'Wax on the Rail', meter: '6/8', tempo: 72, form: 'W32 B a', loopSec: 67, sections: S02,
    voices: ['W', 'P'], echo: { eighths: 1 }, comp: [{ inst: 'S', style: 'held', pad: true }], bass: { style: 'default' },
    drums: { pattern: 'k....r+b.....' },
    variants: {
      grove: { drums: null },
      bonfire: { loop: false, voices: ['P', 'P'], comp: [], bass: { style: 'held' }, drums: null, echo: null, form: 'A a' },
    },
  },
  '03': {
    title: 'Please Remain', meter: '4/4', tempo: 92, form: 'S24', loopSec: 63, sections: S03,
    voices: ['P', 'G'], comp: [{ inst: 'K', style: 'offbeats', clipped: true, dry: true }], bass: { style: 'default' },
    drums: { pattern: '......r.' }, clipped: [],
  },
  '04': {
    title: 'Three Bridges, Still Warm', meter: '6/8', tempo: 80, form: 'W32 B a', loopSec: 60, sections: S04,
    voices: ['R', 'W'], comp: [{ inst: 'P', style: 'upstrokes' }], bass: { style: 'default' },
    drums: { pattern: '...r..' },
    variants: { hill: { bass: { style: 'fifthroot' } } },
  },
  '05': {
    title: 'False Light', meter: '6/8', tempo: 54, form: 'S24', loopSec: 53, sections: S05,
    voices: ['R', 'G'], comp: [{ inst: 'S', style: 'held', pad: true }], bass: { style: 'single' }, drums: null, quiet: true, thin: 'vary',
  },
  '06': {
    title: 'Seven Clean Squares', meter: '4/4', tempo: 72, form: 'S24', loopSec: 80, sections: { ...S06, B: take(S06.A, 1, 4) },
    voices: ['K', 'G'], comp: [{ inst: 'S', style: 'held', pad: true, db: -8 }], bass: { style: 'held', only: ['B', 'b'] }, drums: null, quiet: true,
    thin: 'vary', bLastTwo: true, // before the feather: b1–2 only the last two attacks of each bar
    // on the feather C1 holds [E3 A3] under the descending E–C–B
    variants: { feather: { sections: { ...S06, B: B06_FEATHER }, bLastTwo: false, shells: { 9: ['E3', 'A3'], 11: ['E3', 'A3'], 13: ['E3', 'A3'], 15: ['E3', 'A3'] } } },
  },
  '07': {
    title: 'Seven Raised Bridges', meter: '4/4', tempo: 120, form: 'W32', loopSec: 64, sections: S07,
    voices: ['P', 'R'], comp: [{ inst: 'K', style: 'synco' }], bass: { style: 'short' },
    drums: { pattern: '..b...b.' },
    variants: { stakeout: { drums: null } },
  },
  '08': {
    title: 'The Rope', meter: '3/4', tempo: 108, form: 'W32', loopSec: 53, sections: S08,
    voices: ['Racc', 'W'], comp: [{ inst: 'P', style: 'waltz' }], bass: { style: 'waltz' }, drums: null, thin: 'vary', varyP: 4,
    variants: { y2027: { sections: S08_2027 } },
  },
  '09': {
    title: 'Alphabetical', meter: '4/4', tempo: 104, form: 'S24', loopSec: 55, sections: S09,
    voices: ['G', 'P'], comp: [{ inst: 'K', style: 'offbeats', clipped: true }], bass: { style: 'default' },
    drums: { pattern: '...r....' },
    variants: {
      corridor: { voices: ['P', 'P'], comp: [], drums: null },
      vault: {},
    },
  },
  '10': {
    title: 'Thirty-three', meter: '3/4', tempo: 90, form: 'W32', loopSec: 64, sections: S10,
    voices: ['Pgut', 'W'], comp: [{ inst: 'S', style: 'held', pad: true }], bass: { style: 'default' },
    drums: { pattern: 'L....t' },
    variants: { gorge: { voices: ['Pgut', 'Pgut'], drums: { pattern: 'L.....' } } },
  },
  '11': {
    title: 'Tea on the Other Shore', meter: '6/8', tempo: 64, form: 'W32', loopSec: 60, sections: S11,
    voices: ['Poud', 'R'], comp: [], bass: { style: 'drone' },
    drums: { pattern: ['D.tDtT', 'D.tDtT', 'D.tDtT', 'D.tDtT+c.c.c.'] },
    variants: { cave: { voices: ['Poud', 'Poud'], comp: [], bass: null, drums: null } },
  },
  '11-tea': {
    title: 'TEA', meter: '6/8', tempo: 64, loop: false, loopSec: 5.6, then: '11',
    voices: ['P', 'P'], comp: [{ inst: 'S', style: 'held', pad: true }], bass: null, drums: null, // P over S only
    form: [{ bars: S11.TEA, drums: false }],
  },
  '12': {
    title: 'Six Sleeps', meter: '4/4', tempo: 88, form: 'S24', loopSec: 65, sections: { ...S12, B: take(S12.A, 1, 4) },
    voices: ['K', 'W'], comp: [{ inst: 'P', style: 'rocking' }, { inst: 'S', style: 'held', pad: true }], bass: { style: 'default' }, drums: null,
    bLastTwo: true, // before the reveal
    variants: { synergy: { sections: { ...S12, B: B12_SYNERGY }, bLastTwo: false } },
  },
  '13': {
    title: 'Transfer at Midnight', meter: '4/4', tempo: 116, swing: true, form: 'W32', loopSec: 66, sections: S13,
    voices: ['K', 'O'], comp: [{ inst: 'R', style: 'punch' }], bass: { style: 'walk' }, scale: [5, 7, 9, 10, 0, 2, 4],
    drums: { pattern: '..b...b.' },
  },
  '14': {
    title: 'Section 112', meter: '4/4', tempo: 128, form: 'W32', loopSec: 60, sections: S14,
    voices: ['O', 'P'], comp: [{ inst: 'K', style: 'stabs' }], bass: { style: 'octave' },
    drums: { pattern: 'K.c..Kc.' },
    variants: {
      strip: { voices: ['P', 'P'], comp: [], drums: { pattern: '..r...r.' } },
      court: {},
    },
  },
  '15': {
    title: 'One More Tile', meter: '4/4', tempo: 76, form: 'S24', loopSec: 76, sections: S15, quiet: true,
    voices: ['K', 'K'], comp: [], bass: { style: 'held' }, drums: null,
    variants: {
      w0b: {},
      w2: { voices: ['K', 'P'] },
      w6: { voices: ['K', 'P'], comp: [{ inst: 'S', style: 'held', pad: true }] },
      boot: { voices: ['K', 'W'], comp: [{ inst: 'P', style: 'broken' }, { inst: 'S', style: 'held', pad: true }], bass: { style: 'default' } },
      // at night only W leaves the band the week has earned (w0b, w2 and w6 have none to lose)
      'boot-night': { voices: ['K', 'K'], comp: [{ inst: 'P', style: 'broken' }, { inst: 'S', style: 'held', pad: true }], bass: { style: 'default' } },
      physio: { mute: true, comp: [{ inst: 'S', style: 'held', pad: true, db: -4 }], bass: null },
    },
  },
  '16': {
    title: 'Window Seat', meter: '4/4', tempo: 88, loop: false, loopSec: 11,
    voices: ['G', 'G'], comp: [{ inst: 'K', style: 'held' }], bass: { style: 'held' }, drums: null, bareBars: [0], // the first double chime alone
    form: [{ bars: [...L, ...T16], drums: false }],
  },
  // ── Five nights ──
  '17': {
    title: 'Sky Breach', meter: '6/8', tempo: 54, form: 'S24', loopSec: 53, sections: S02, dream: 1,
    voices: ['G', 'W'], comp: [{ inst: 'S', style: 'held', pad: true }], bass: { style: 'held' }, drums: null,
    echo: { eighths: 3, dream: 1 },
    thin: 'vary',
    replace: [{ at: 15, bars: withF(F6, { inst: 'K', db: -12 }) }], // F6 far away, with the night's one dark tap
  },
  '18': {
    title: 'Above the Road', meter: '6/8', tempo: 60, form: 'W32', loopSec: 64, sections: S18, dream: 2,
    voices: ['K', 'R'], comp: [{ inst: 'S', style: 'held', pad: true }], bass: { style: 'held' }, drums: null,
    echo: { eighths: 3, dream: 2 }, thin: 'vary',
    replace: [{ at: 15, bars: withF(F6, { inst: 'K', db: -6 }) }, { at: 31, bars: withF(F6, { inst: 'K', db: -6 }) }],
  },
  '19': {
    title: 'Next Bridge', meter: '4/4', tempo: 84, form: 'S24', loopSec: 69, sections: S07, dream: 3,
    voices: ['G', 'K'], comp: [], bass: { style: 'p24', inst: 'P' }, drums: null, clipped: ['K'],
    echo: { eighths: 3, dream: 3 }, dryVoices: [1], thin: 'vary', varyS: false, varyBass2: true,
    // F at full lead level, close and dry (no room, no echo), normal 90% gates
    replace: [{ at: 3, bars: withF(F, { inst: 'K', noEcho: true, dry: true, gate: 0.9 }) }, { at: 15, bars: withF(F, { inst: 'K', noEcho: true, dry: true, gate: 0.9 }) }],
  },
  '20': {
    title: 'Left, Heavy', meter: '6/8', tempo: 64, loop: false, loopSec: 3.75, hardLimit: 3.75, dream: 4,
    voices: ['Pmute', 'Pmute'], comp: [], bass: { style: 'held', inst: 'Pmute', db: -3 }, drums: null,
    form: [{ bars: take(S11.A, 1, 2), drums: false }],
  },
  '21': {
    title: 'Under the Basket', meter: '4/4', tempo: 60, loop: false, loopSec: 4, hardLimit: 4, dream: 5,
    voices: ['K', 'K'], comp: [], bass: { style: 'held' }, drums: null,
    form: [{ bars: take(F, 1), drums: false }],
  },
  // ── The trip that happened ──
  '22': {
    title: 'The Green Board', meter: '4/4', tempo: 124, form: 'W32', loopSec: 62, sections: S22,
    voices: ['W', 'R'], comp: [{ inst: 'P', style: 'alt' }], bass: { style: 'onethree' },
    drums: { pattern: 'bTbTbTbT' },
    variants: { cinque: { voices: ['R', 'W'], drums: { pattern: 'bTcTbTcT' } } },
  },
  '23': {
    title: 'Both Banks', meter: '6/8', tempo: 52, form: 'S24', loopSec: 55, sections: S23,
    voices: ['P', 'W'], comp: [{ inst: 'S', style: 'held', pad: true }], bass: { style: 'default' }, drums: null, thin: 'vary',
    variants: { lucerne: { voices: ['K', 'W'], startAt: 'B' } },
  },
  '24': {
    title: 'Snow in July', meter: '4/4', tempo: 80, form: 'S24', loopSec: 72, sections: S24c,
    voices: ['G', 'W'], comp: [{ inst: 'S', style: 'held', pad: true }], bass: { style: 'held' }, drums: null, thin: 'vary',
  },
  '25': {
    title: 'Eight Centuries', meter: '6/8', tempo: 60, form: 'W32', loopSec: 64, sections: S25,
    voices: ['P', 'W'], comp: [{ inst: 'S', style: 'held', pad: true }], bass: { style: 'default' },
    drums: { pattern: 'D.tDtT', db: -6, only: ['B', 'b'] }, thin: 'vary',
    shells: { 9: ['F#3', 'A3'], 25: ['F#3', 'A3'] }, // B1: [F#3 A3]
    variants: { rabat: { voices: ['P', 'K'], drums: null, startAt: 'B' } },
  },
};

export const ROUTE_SOURCES = { S01, S02, S03, S04, S05, S06, S07, S08, S10, S11, S12, S13, S14, S15, S22, S23, S25, T00, T16, B06_FEATHER, B12_SYNERGY, S08_2027, S18, S24c };
