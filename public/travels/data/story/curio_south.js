// ═══════════════════════════════════════════════
// CURIOSITY · SOUTH — the lines for Morocco and New York
// (js/story/curio/south.js places them; clue text itself
// lives in data/story/curiosity.js).
//
// Same format as every story file: 'SPEAKER: text' lines
// (no speaker = narrator); arrays are pages.
// ═══════════════════════════════════════════════

export const CURIO_SOUTH_TEXT = {
  // ── Tangier: the old sea wall by the bridge landing (r96_tangier) ──
  tangier: [
    'Low on the old sea wall, under a crust of salt: a compass rose, facing the strait.',
    'Only one rose this time. Under it, small capitals, cut deep.',
  ],
  tangierAgain: ['The rose looks out over the strait. TNG 08·96.'],

  // ── Rabat: the bench that faces the Hassan Tower (r96_rabat) ──
  rabat: [
    'A compass rose, scratched into the stone at the end of the bench. An A in the north arm.',
    'Beside it, small strokes in rows. Four down, one across. Four down, one across.',
  ],
  rabatCount: ['You count them. It takes a while.'],
  // only if the Tangier rose is in the notes
  rabatThirtieth: ['She was meant to land on the 30th.'],
  rabatAgain: ['Three hundred and sixty-five. You do not count them again.'],

  // ── New York: the wall clock behind the east basket (c_arena) ──
  arenaClock: ['The clock on the wall behind the basket. The second hand is not moving.'],
  // wound before it was ever looked at: it runs, and the log explains
  arenaClockRunning: [
    'The clock behind the basket is running. A maintenance log is taped under it.',
    'STOPPED 9:47 PM. NEW BATTERY, NO CHANGE. NEW CLOCK, NO CHANGE. STARTED AGAIN BY ITSELF.',
  ],
  arenaClockAgain: ['9:47. Still.'],
  arenaClockAgainRunning: ['The clock behind the basket keeps time again. A minute slow, maybe.'],

  // ── The New York dream (c_dream) ──
  dreamClock: [
    'A clock on the wall, in the dark. 9:47.',
    'Tick. Tick. Tick.',
    'The second hand jumps forward every time, and every time it is back where it started.',
  ],
  dreamClockAgain: ['Tick. 9:47. Tick. 9:47.'],
  // missed in Chapter 6: the home bed brings the arena dream back once (c_dream)
  dreamReturn: [
    'You sleep, and the arena comes back. Dark, empty, quieter than it should be.',
    'Every clock on its walls says 9:47.',
  ],
  dreamWake: ['You wake up. It takes a moment to remember which year it is.'],

  // ── The catwalk: Ace's beam (t_catwalk) ──
  catwalk: ['Red marker on a cross-beam, right where you would grab it to steady yourself.'],
  catwalkAgain: ['WE ARE LATE FOR TIP-OFF. Underlined twice. He was not wrong.'],

  // ── The crew at the Ottawa terminal, after it all (g_dee) ──
  crewIdle: {
    dee: ['DEE: Carousel 2, on time, nothing missing. We have never been so bored.'],
    lay: ['LAY: Carry-On has the day off. She does not tell us where she goes.'],
  },
  // two or more of the goose's finds in the notes: Dee explains
  deeAsk: [
    'LAY: He has been following the goose, Dee. Look at his face. Tell him.',
    'DEE: Fine.',
  ],
  deeAfter: [
    'LAY: It is a canal.',
    'DEE: It is wherever the bread is.',
  ],
  deeAgain: ['DEE: One thing from every job. Do not tell her I told you.'],

  // ── Small things that are not written down ──
  // the medina cat from the Kasbah, at the Tangier tea table (after Chapter 4)
  cat: [
    'The medina cat from the Kasbah, asleep in the sun by the tea table.',
    'It opens one eye, checks which way you are facing, and closes it again.',
  ],
  // the dollar slice, after New York
  slice: ['The one-dollar slice costs a dollar fifty now. Under the price, in marker: SORRY.'],
  // Old Friend in Larache remembers the tea pour (once)
  friendHello: 'OLD FRIEND: Youssef. Sit. I was telling them about the tea.',
  friendTea: {
    first: ['OLD FRIEND: First try, from the full height. The stall man pretends he does not remember. He remembers.'],
    few: ['OLD FRIEND: You needed a few goes. The last pour had a proper head of foam. That is the one I tell people about.'],
    many: ['OLD FRIEND: Half the pot on the table before you got it. The stall man kept the stain. He points it out to tourists.'],
  },
};
