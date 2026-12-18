// ═══════════════════════════════════════════════
// CUE SHEET · THE ANSWER (38–39) — the credits, where H1–8 is heard whole
// for the first time, and home after the trip.
// ═══════════════════════════════════════════════

import { take, tag } from '../../js/game/music/score.js';
import { H } from './motifs.js';
import { ROUTE_SOURCES } from './route.js';

const { S01, S22 } = ROUTE_SOURCES;

// 38 · The Seat I Kept — 24 bars once (60 s at 96), then a vamp on H5–8
// H1–4 on K, H5–7 on W, G takes H8's D4; P broken chords and held S throughout.
// Then 01 A + 22 A on P → R over rolling bass, brushed kit.
// H1–8 again with W, moving S and low P, percussion out at H7, G again over D6 at H8.
// The second H (bars 17–23) keeps W clear: each S dyad starts on the first H's shell and moves one note on 4
const MOVE_TO = ['F#3 E4', 'F#3 D4', 'G3 E4', 'G3 E4', 'A3 F#4', 'F#3 B3', 'B3 D4'];
const moving = (bars, from) => bars.map((b, i) => (b.late ? b : { ...b, move: [b.shell, MOVE_TO[from + i].split(' ')] }));
const AGAIN = [{ inst: 'S', style: 'moving', pad: true }, { inst: 'P', style: 'lowroot' }];
const CREDITS = [
  { letter: 'H1', bars: tag(take(H, 1, 4), { inst: 'K' }), drums: false, comp: true },
  { letter: 'H5', bars: [...tag(take(H, 5, 7), { inst: 'W' }), ...tag(take(H, 8), { inst: 'G' })], drums: false, comp: true },
  // bars 9–16: no competing arpeggio or string bed — P, then R, over rolling bass and brush
  { letter: '01A', bars: tag(take(S01.A, 1, 4), { inst: 'P' }), drums: true, comp: [], bass: 'rolling', section: 'band' },
  { letter: '22A', bars: tag(take(S22.A, 1, 4), { inst: 'R' }), drums: true, comp: [], bass: 'rolling', section: 'band' },
  { letter: 'H1b', bars: moving(tag(take(H, 1, 4), { inst: 'W' }), 0), drums: true, comp: AGAIN, section: 'again' },
  { letter: 'H5b', bars: [...moving([...tag(take(H, 5), { inst: 'W' }), ...tag(take(H, 6), { inst: 'W' }), ...tag(take(H, 7), { inst: 'W', noDrums: true })], 4), ...tag(take(H, 8), { inst: 'G', noDrums: true })], drums: true, comp: AGAIN, section: 'again' },
];

export const FINALE = {
  '38': {
    title: 'The Seat I Kept', meter: '4/4', tempo: 96, loop: false, loopSec: 60, then: '38-vamp',
    voices: ['K', 'W'], comp: [{ inst: 'P', style: 'broken' }, { inst: 'S', style: 'held', pad: true }], bass: { style: 'held' },
    drums: { pattern: '..b...b.' },
    form: CREDITS,
  },
  '38-vamp': {
    // If still rolling, vamp H5–8 on K and S every 10 s, no drums
    title: 'The Seat I Kept (vamp)', meter: '4/4', tempo: 96, loop: true, loopSec: 10, thin: false,
    voices: ['K', 'K'], comp: [{ inst: 'S', style: 'held', pad: true }], bass: { style: 'held' }, drums: null,
    form: [{ bars: take(H, 5, 8), drums: false }],
  },
  '39': {
    // 01 A/T, B = H5–8, W → K, P and 11's skin lightly on 1 and 3
    title: 'Bottom Corner', meter: '4/4', tempo: 100, form: 'W32', loopSec: 77,
    sections: { A: S01.A, T: S01.T, B: take(H, 5, 8) },
    voices: ['W', 'K'], comp: [{ inst: 'P', style: 'offbeats' }], bass: { style: 'default' },
    // 11's doum on 1 and 3 at −6 dB; on H8 a light doum on one, P [F#3 B3], the pulse back on three
    drums: { pattern: 'D...D...', db: -6 },
    lateMode: { p: 'pulse', drums: 'd...D...' },
  },
};
