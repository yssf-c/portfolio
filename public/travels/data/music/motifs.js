// ═══════════════════════════════════════════════
// THE FAMILY OF TUNES — the motifs every cue borrows from, exactly as the
// music direction writes them (scratchpad music-direction.md, "The family
// of tunes"). Read each bar as chord then melody; a bare note or `r` is one
// eighth, `/3` three eighths; C4 = MIDI 60.
// ═══════════════════════════════════════════════

import { parseScore, take, reflect } from '../../js/game/music/score.js';

/** H · Late — D major 4/4 96. The whole trip waits for its last D, one beat late. */
export const H = parseScore(`
H1 Dmaj9 A4 D5/3 C#5 E5/2 D5 | Bm7 B4/3 A4 F#4/2 r/2 | G6 G4/2 B4 D5/2 E5 D5 B4 | A7 C#5/3 B4 A4/2 r/2
H5 Bm7 F#4 B4/3 A4 D5/2 C#5 | Gmaj7 B4/2 A4 G4 F#4/3 r | Em7 G4 B4/2 A4 G4/2 E4/2 | D6 r/2 D4/6
`).H;
// H8: the final D6 arrives on one, the singer waits until two; the backing keeps that hole empty
H[7].hole = [0, 2];
// The safe shells under H (the music director's review, order 10), wherever H is quoted:
// H1 lets the tune supply C# and E; H5 releases its D4 before the final C#5 (the arranger does that)
['F#3 A3', 'A3 D4', 'B3 E4', 'G3 C#4', 'A3 D4', 'B3 D4', 'G3 D4'].forEach((sh, i) => { H[i].shell = sh.split(' '); });
// H8 belongs to the chime (order 4): held D2, S [F#3 B3], one soft P F#3 on one, nothing after the downbeat but G
H[7].late = { s: ['F#3', 'B3'], p: 'one', bass: 'held', drums: null };

export const MOTIFS = parseScore(`
F Dm(add9) A4 E4/3 F4 D4/2 E4 | Am7 G4/3 A4 C5/2 r/2
L Dm A4/2 A4 r F4/3 E4 | A7 E4/2 G4/2 C#4/3 r
C Am E5 C5 B4 r E5 C5 B4 r | E7 G#4/2 B4 E5/2 D5 B4/2
X Em B4/3 E5/2 B4 | B7 A4/3 D#5/2 A4
F6 Dm(add9) A4 E4/2 F4 D4 E4 | Am7 G4/2 A4 C5/2 r
`);

/** F · The other Youssef: H1 reflected around A4, rhythm kept (the test checks it). */
export const F = MOTIFS.F;
export const F_FROM_H1 = reflect(take(H, 1), 69);
/** L · Layover / Standby — a courteous double chime, a queue that stops one semitone short. */
export const L = MOTIFS.L;
/** C · Collector — the same three notes shelved twice, the second copy at half velocity. */
export const C = MOTIFS.C.map((bar, i) => (i === 0
  ? { ...bar, notes: bar.notes.map((n, k) => (k >= 4 ? { ...n, v: 0.5 } : { ...n })) }
  : { ...bar, notes: bar.notes.map((n) => ({ ...n })) }));
/** X · Old Lantern — E minor 6/8, the beacon answers a fourth with a tritone. */
export const X = MOTIFS.X;
/** F compressed to 6/8 for the dreams. */
export const F6 = MOTIFS.F6;
