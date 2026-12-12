// ═══════════════════════════════════════════════
// THE LOOPING KASBAH (Chapter 4, Tangier at dusk) —
// three junctions on the way up to the wall. At each,
// one lane climbs on; the other bends round and drops
// you back at the gate (a directed loop with one exit).
// The way on is the lane the mint steam drifts down,
// and the medina cat trots the same way. Two loops
// bring the hint, a third the skip (the shared rule).
// Pure data + logic (no DOM): js/game/maps/morocco.js
// draws the lanes from KASBAH, js/story/ch4.js runs the
// cat, the steam and the loop triggers, the tests walk it.
// ═══════════════════════════════════════════════

import { HINT_AFTER, SKIP_AFTER } from '../minigames/frame.js';

export const KASBAH = Object.freeze({
  gate: { x: 11, y: 18, dir: 'up' },     // just inside the gate (where a loop drops you)
  wall: { x0: 13, y0: 2, x1: 17, y1: 3 }, // the rampart above the strait
  junctions: [
    // way: the lane that climbs on · approach: the tile before the junction
    // (the cat moves when you step on it) · steam: the brazier niche + drift
    { id: 'j1', x: 11, y: 17, way: 'left', approach: { x: 11, y: 18 }, steam: { x: 10, y: 18, drift: -1 }, cat: { x: 10, y: 17 } },
    { id: 'j2', x: 7, y: 12, way: 'right', approach: { x: 7, y: 13 }, steam: { x: 8, y: 13, drift: 1 }, cat: { x: 8, y: 12 } },
    { id: 'j3', x: 11, y: 8, way: 'right', approach: { x: 11, y: 9 }, steam: { x: 12, y: 9, drift: 1 }, cat: { x: 12, y: 8 } },
  ],
  // the end of each wrong lane: stepping here loops you back to the gate
  loops: [{ x: 15, y: 14, from: 'j1' }, { x: 3, y: 9, from: 'j2' }, { x: 7, y: 5, from: 'j3' }],
});

/** The lane the steam drifts down (and the cat takes) at a junction. */
export const cueOf = (j) => (j.steam.drift < 0 ? 'left' : 'right');

/** Is (x, y) the end of a wrong lane (a loop back to the gate)? */
export const loopAt = (x, y, k = KASBAH) => k.loops.find((l) => l.x === x && l.y === y) || null;

/**
 * Walk the Kasbah making a choice at each junction ('left' | 'right').
 * → { reached: true } or { reached: false, loopAt: junction index }
 */
export function walkKasbah(choices, k = KASBAH) {
  for (let i = 0; i < k.junctions.length; i++) {
    if (choices[i] !== k.junctions[i].way) return { reached: false, loopAt: i };
  }
  return { reached: true };
}

/** Following the cues always reaches the wall. */
export const followCues = (k = KASBAH) => walkKasbah(k.junctions.map(cueOf), k);

/** After n loops: 'none' | 'hint' | 'skip' (hint after 2, skip after 3). */
export const loopHelp = (n) => (n >= SKIP_AFTER ? 'skip' : n >= HINT_AFTER ? 'hint' : 'none');
