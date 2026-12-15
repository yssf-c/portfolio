// ═══════════════════════════════════════════════
// CURIO ART — EUROPE. The marks js/story/curio/europe.js leaves in the
// world (merged into DECAL_ART by curio.js; drawn by js/ui/curiodecor.js
// on the ground layer, under people and props).
// Style A: fillRect on the 2x art grid (one art pixel = half a world
// pixel), dark-slate outline, no smoothing, no gradients. Nothing here
// allocates per frame: plain numbers and fixed colour strings.
//
//   bollard      a salt-grey mooring pile at the pier's lip, a tiny rose
//                and a line of scratches on it (the Iberian ferry port)
//   bell         a chrome bicycle bell on the cobbles (Amsterdam)
//   bluekey      a small blue key on a doorstep (Frigiliana)
//   leg_tally    red marker at the foot of the Eiffel Tower's café leg
//   spire_tally  red marker peeking out behind a Duomo spire
//   card         a little RÉSERVÉ card wedged between cobbles (Paris, 2027)
//   sphinx       the observatory wall at the edge of the Jungfraujoch
//                plateau, three tiles wide, drawn from its left tile
//   rail         one tile of the summit rail along the edge of the cloud
//   dial         a clock with a second hand: d.h, d.m, d.s (stopped),
//                d.running (moves from where it stood when it first
//                ran), d.loop (the second hand goes round, the minute
//                never turns over), d.face 'white' | 'old'
// ═══════════════════════════════════════════════

const INK = '#1a1a24';
const p = (g, c, x, y, w = 1, h = 1) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
// art-pixel rect: (ax, ay) in half world pixels from the tile's corner
const a = (g, c, px, py, ax, ay, aw = 1, ah = 1) => p(g, c, px + ax / 2, py + ay / 2, aw / 2, ah / 2);

const RED = '#c8283c';
const TAU = Math.PI * 2;

/** A mooring pile at the top of a water tile, against the pier above it. */
function bollard(g, px, py, t) {
  // the waterline ripple first (it sways a pixel, slowly)
  const sway = Math.sin(t * 1.6) > 0 ? 1 : 0;
  a(g, '#cfe3f0', px, py, 8 + sway, 21, 6, 1); a(g, '#cfe3f0', px, py, 18 - sway, 21, 6, 1);
  a(g, '#9fc0dc', px, py, 10, 22, 12, 1);
  // the pile: outline, wood, a darker right side, an iron band
  a(g, INK, px, py, 11, 0, 10, 21);
  a(g, '#7d6a58', px, py, 12, 0, 8, 20);
  a(g, '#5e4e40', px, py, 17, 0, 3, 20);
  a(g, '#9a8672', px, py, 12, 0, 2, 20);
  a(g, '#3a3f4e', px, py, 12, 4, 8, 2);
  a(g, '#5c6274', px, py, 12, 4, 2, 1);
  // salt crust low on the wood
  a(g, '#b9b2a6', px, py, 13, 17, 2, 1); a(g, '#b9b2a6', px, py, 16, 18, 3, 1);
  // the rose, scratched in pale (a plus with a heavier centre)
  const s = '#d8ccb8';
  a(g, s, px, py, 15, 8, 1, 5); a(g, s, px, py, 13, 10, 5, 1); a(g, '#efe6d6', px, py, 15, 10, 1, 1);
  // and under it a second, smaller line of writing
  a(g, s, px, py, 13, 14, 2, 1); a(g, s, px, py, 16, 14, 3, 1);
}

/** A chrome bicycle bell on the ground (d.ax/d.ay move it inside the tile). */
function bell(g, px, py, t, d) {
  const x = d.ax ?? 23, y = d.ay ?? 24;
  a(g, INK, px, py, x, y + 1, 7, 4); a(g, INK, px, py, x + 1, y, 5, 1); a(g, INK, px, py, x + 2, y - 1, 3, 1);
  a(g, '#c3cad6', px, py, x + 1, y + 1, 5, 3);
  a(g, '#eef2f7', px, py, x + 1, y + 1, 2, 1); a(g, '#ffffff', px, py, x + 2, y, 1, 1);
  a(g, '#7f8899', px, py, x + 4, y + 2, 2, 2);
  a(g, '#3a3f4e', px, py, x + 6, y + 3, 2, 1); // the thumb lever
  // a rare glint, so it reads as metal from a step away
  if ((t % 4.3) < 0.18) a(g, '#ffffff', px, py, x + 3, y - 2, 1, 1);
}

/** A small blue key lying on a doorstep. */
function bluekey(g, px, py, t, d) {
  const x = d.ax ?? 12, y = d.ay ?? 26;
  a(g, INK, px, py, x, y, 5, 5); a(g, INK, px, py, x + 5, y + 1, 7, 3); a(g, INK, px, py, x + 9, y + 4, 3, 2);
  a(g, '#2f62b8', px, py, x + 1, y + 1, 3, 3); a(g, '#f6f3ec', px, py, x + 2, y + 2, 1, 1); // the bow, with its hole
  a(g, '#2f62b8', px, py, x + 5, y + 2, 6, 1); a(g, '#2f62b8', px, py, x + 10, y + 3, 1, 2);
  a(g, '#5d8ad6', px, py, x + 1, y + 1, 1, 1);
}

/** Red marker at the very foot of the Eiffel leg (the tile just right of it). */
function legTally(g, px, py) {
  // ACE, three tiny blocks, low against the iron
  a(g, RED, px, py, 1, 17, 2, 2); a(g, RED, px, py, 4, 17, 2, 2); a(g, RED, px, py, 7, 17, 2, 2);
  a(g, RED, px, py, 3, 21, 1, 6);                 // one tally
  a(g, '#a8202f', px, py, 1, 29, 2, 1); a(g, '#a8202f', px, py, 4, 29, 1, 1); a(g, '#a8202f', px, py, 6, 29, 3, 1); // the date
}

/** Red marker on the back of a Duomo spire, peeking out at its top corner. */
function spireTally(g, px, py) {
  a(g, RED, px, py, 24, 2, 2, 1); a(g, RED, px, py, 27, 2, 2, 1); a(g, RED, px, py, 30, 2, 1, 1); // ACE
  a(g, RED, px, py, 26, 4, 1, 5);                                                          // a tally
  a(g, '#a8202f', px, py, 24, 10, 6, 1);                                                    // and a line of words
}

/** A little card wedged between cobbles: RÉSERVÉ, face up, a corner lifted. */
function card(g, px, py) {
  a(g, INK, px, py, 12, 20, 9, 6);
  a(g, '#f4efe2', px, py, 13, 21, 7, 4);
  a(g, '#d6cfbf', px, py, 13, 24, 7, 1);
  a(g, RED, px, py, 14, 22, 5, 1);
  a(g, '#ffffff', px, py, 19, 21, 1, 1);
}

/** The Sphinx observatory's wall and dome at the plateau's edge (3 tiles). */
function sphinx(g, px, py) {
  // the dome, low on the east end of the roof
  a(g, INK, px, py, 72, 0, 14, 1); a(g, INK, px, py, 69, 1, 20, 6);
  a(g, '#d7dde6', px, py, 73, 0, 12, 1); a(g, '#d7dde6', px, py, 70, 1, 18, 5);
  a(g, '#f2f5f9', px, py, 71, 1, 5, 2); a(g, '#aab3c0', px, py, 82, 1, 6, 5);
  a(g, '#3a4458', px, py, 78, 1, 2, 5); // the slit
  // the wall: concrete, a lit cap, a darker foot where it meets the snow
  a(g, INK, px, py, 3, 5, 90, 27);
  a(g, '#8f98a6', px, py, 4, 6, 88, 25);
  a(g, '#c9d1dc', px, py, 4, 6, 88, 2);
  a(g, '#6b7380', px, py, 4, 28, 88, 3);
  // seams between the poured sections
  a(g, '#7c8593', px, py, 30, 8, 1, 20); a(g, '#7c8593', px, py, 65, 8, 1, 20);
  // frosted windows either side of the clock
  for (let i = 0; i < 4; i++) {
    const wx = i < 2 ? 9 + i * 10 : 70 + (i - 2) * 10;
    a(g, '#3a4458', px, py, wx, 13, 6, 6);
    a(g, '#7d93b4', px, py, wx + 1, 14, 2, 1);
    a(g, '#f4f8fc', px, py, wx, 13, 6, 1);
  }
}

function railPost(g, px, py, x, c, hi) {
  a(g, INK, px, py, x - 1, 13, 4, 19); a(g, c, px, py, x, 14, 2, 17); a(g, hi, px, py, x, 14, 1, 17);
}
/** One tile of the summit rail along the edge of the cloud. */
function rail(g, px, py, t, d) {
  const c = '#3a3f4e', hi = '#6e7488';
  // two posts and a top bar, with a lower bar under it
  a(g, INK, px, py, 0, 13, 32, 4);
  a(g, c, px, py, 0, 14, 32, 2); a(g, hi, px, py, 0, 14, 32, 1);
  a(g, INK, px, py, 0, 22, 32, 2); a(g, c, px, py, 0, 22, 32, 1);
  railPost(g, px, py, 3, c, hi);
  railPost(g, px, py, d.end ? 27 : 19, c, hi);
  // frost along the top bar
  a(g, '#f4f8fc', px, py, 6, 13, 4, 1); a(g, '#f4f8fc', px, py, 21, 13, 5, 1);
}

// ── the clocks ──
function hand(g, px, py, ang, len, w, c) {
  const s = Math.sin(ang), co = Math.cos(ang);
  for (let i = 1; i <= len; i++) {
    const x = Math.round(16 + s * i), y = Math.round(16 - co * i);
    a(g, c, px, py, x - (w >> 1), y - (w >> 1), w, w);
  }
}
/** A clock face with a second hand. Stopped (d.h:d.m, d.s), running, or
 *  looping (the minute never turns over). A running clock starts from the
 *  minute it stood at the first time it is drawn running (d.t0). */
function dial(g, px, py, t, d) {
  const old = d.face === 'old';
  const rim = old ? '#c99a3a' : INK, face = old ? '#24305a' : '#f4efe2', ink = old ? '#e8c25a' : INK;
  // the round face (a stepped octagon on the art grid)
  a(g, rim, px, py, 11, 5, 10, 1); a(g, rim, px, py, 11, 26, 10, 1);
  a(g, rim, px, py, 5, 11, 1, 10); a(g, rim, px, py, 26, 11, 1, 10);
  a(g, rim, px, py, 7, 7, 4, 4); a(g, rim, px, py, 21, 7, 4, 4); a(g, rim, px, py, 7, 21, 4, 4); a(g, rim, px, py, 21, 21, 4, 4);
  a(g, rim, px, py, 6, 9, 2, 2); a(g, rim, px, py, 24, 9, 2, 2); a(g, rim, px, py, 6, 21, 2, 2); a(g, rim, px, py, 24, 21, 2, 2);
  a(g, rim, px, py, 9, 6, 2, 2); a(g, rim, px, py, 21, 6, 2, 2); a(g, rim, px, py, 9, 24, 2, 2); a(g, rim, px, py, 21, 24, 2, 2);
  a(g, face, px, py, 8, 9, 16, 14); a(g, face, px, py, 9, 8, 14, 16); a(g, face, px, py, 11, 6, 10, 20); a(g, face, px, py, 6, 11, 20, 10);
  if (old) { a(g, INK, px, py, 4, 11, 1, 10); a(g, INK, px, py, 27, 11, 1, 10); a(g, INK, px, py, 11, 4, 10, 1); a(g, INK, px, py, 11, 27, 10, 1); }
  // twelve, three, six, nine
  a(g, ink, px, py, 15, 7, 2, 2); a(g, ink, px, py, 23, 15, 2, 2); a(g, ink, px, py, 15, 23, 2, 2); a(g, ink, px, py, 7, 15, 2, 2);
  // the time
  let sec = d.s || 0, min = d.m, hr = d.h;
  if (d.running || d.loop) {
    if (d.t0 == null) d.t0 = t; // first frame it runs: it starts from where it stood
    const run = Math.max(0, t - d.t0) + sec;
    sec = Math.floor(run) % 60;
    if (!d.loop) { const m = d.m + Math.floor(run / 60); min = m % 60; hr = d.h + Math.floor(m / 60); }
  }
  const mAng = ((min + sec / 60) / 60) * TAU;
  const hAng = (((hr % 12) + min / 60) / 12) * TAU;
  hand(g, px, py, hAng, 5, 2, ink);
  hand(g, px, py, mAng, 8, 2, old ? '#f2d98a' : '#3a3a52');
  hand(g, px, py, (sec / 60) * TAU, 8, 1, RED);
  a(g, RED, px, py, 15, 15, 2, 2);
}

export default {
  bollard, bell, bluekey, card, sphinx, rail, dial,
  leg_tally: legTally,
  spire_tally: spireTally,
};
