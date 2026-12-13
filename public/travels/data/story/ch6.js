// ═══════════════════════════════════════════════
// CHAPTER 6 · THE COMEBACK — every line of text.
// Logic: js/story/ch6.js. Script: the editor's notes,
// Chapter 6, with the rulings applied (no pep talks:
// Dr. Sami counts reps, Ace says one true thing, the
// hoop says two words; the dreams get one line on
// arrival and one on waking). "Lines to Protect" are
// verbatim; `// new` marks lines written for the build.
// Narration never names a key: "the run button".
// ═══════════════════════════════════════════════

export const CH6_STEPS = {
  w0: 'Walk home.', // new
  w0b: 'The departures board at the terminal.', // new
  w2: 'Someone is at the door.', // new
  w4: 'The Graph Lab.', // new
  w6: 'Physio at the clinic.', // new
  w8: 'Physio at the clinic.', // new
  w10: 'Physio at the clinic.', // new
  w13: 'The fridge.', // new
  w14: 'Dr. Sami, at the clinic.', // new
  rebook: 'The terminal counter.', // new
};

export const CH6_LABELS = {
  home: 'Walk home.', // new
  fridge: 'The fridge.', // new
  bed: 'Bed.', // new
  board: 'The departures board at the terminal.', // new
  door: 'Someone is at the door.', // new
  table: 'The kitchen table.', // new
  lab: 'The Graph Lab.', // new
  clinic: 'Physio at the clinic.', // new
  jogger: 'Physio at the clinic.', // new
  photo: 'Parliament Hill.', // new
  test: 'Dr. Sami, at the clinic.', // new
  counter: 'The terminal counter.', // new
  bonfire: 'The bonfire.', // new
  car: 'The car.', // new
  bridges: 'Every bridge, once.', // new
  gate: 'Up.', // new
  ball: 'The ball.', // new
  fate: 'Fate.', // new
};

// Week cards (the two-line banner, like a chapter's)
export const CH6_CARDS = {
  w0: { name: 'WEEK 0', sub: 'LATE SUMMER' },
  w0b: { name: 'SIX DAYS LATER', sub: 'LATE SUMMER' },
  w2: { name: 'WEEK 2', sub: 'THE LEAVES TURN' },
  w4: { name: 'WEEK 4', sub: 'BARE TREES' },
  w6: { name: 'WEEK 6', sub: 'SNOW' },
  w7: { name: 'WEEK 7', sub: 'SNOW' },
  w8: { name: 'WEEK 8', sub: 'SNOW' },
  w10: { name: 'WEEK 10', sub: 'THE THAW' },
  w13: { name: 'WEEK 13', sub: 'THE NIGHT BEFORE' },
  w14: { name: 'WEEK 14', sub: 'TULIPS' },
};

export const CH6_TEXT = {
  // ── Week 0 ──
  // the owner's line (world.js, Dr. Sami's bootLines), after CH5_TEXT.wake
  plan: ['DR. SAMI: Plan: go home to rest, ice and elevate, then come back here for physio. After that, the Ottawa Air Terminal can rebook you for SUMMER 2027.'],
  walkHome: ['Fourteen tiles home. No music. Just the slow thud of the boot.'],
  // the owner's lines (main.js homeRecovery), verbatim
  homeRest: [
    'Home in Ottawa with your foot propped up on pillows and an ice pack. Cancelling the 2026 flights stung…',
    'Your phone buzzes nonstop — Aya, the Pacific crew, family in Morocco, and your lab mates all checking in. Rest restored some strength!',
  ],
  fridge: ['Sixteen magnets. Seven empty cyan outlines.'],
  fridgeAgain: ['Sixteen magnets. Seven outlines.'], // new
  bedEarly: ['Not tired yet.'], // new
  bedFridge: ['The fridge hums in the dark.'], // new
  sleep: ['You sleep.'], // new
  sixDays: ['Six days.'], // new
  board: ['SIGN: DEPARTURES - PARIS (DEPARTED).'],
  hoop: ['Not yet.'],
  evening: ['That evening.'], // new
  night: ['Dark out. Tomorrow.'], // new

  // ── Week 2 ──
  w2wake: ['Pillows. Ice pack. Leaves blowing past the window. A knock at the door.'],
  acePorch: ['Tower Ace stands on the porch holding an untorn Paris boarding pass.'],
  ace: ['TOWER ACE: I got as far as the gate. It\'s not a race if you\'re not in it.'],
  aceBoard: ['TOWER ACE: Clear the table. Where\'s that magnetic chess set?'],
  chessSet: ['The travel chess set from the packing list. Forty-seven items, and this one finally gets used.'], // new
  chessAsk: 'Sit down to play?', // new
  chessChoices: ['PLAY', 'IN A MINUTE'], // new
  chessLater: ['TOWER ACE: Board\'s set. I\'ll wait.'], // new
  chessLost: ['TOWER ACE: Checkmate. Okay, three-zero. I\'m coming back next week.'],
  chessWon: ['Ace tips his king over and sets the pieces up again without a word.'], // new
  aceLeaves: ['He leaves the boarding pass on the table.'], // new
  aceAfter: ['TOWER ACE: Next week. Same table.'], // new

  // ── Week 4 ──
  labHello: ['LAB MATE: Good to see you upright. Figured your hands still work fine.'],
  labBoard: ['LAB MATE: Stuck on a triangulation on the board. Flip edges to grow the smallest feature.'],
  labAsk: 'Pick up a marker?', // new
  labChoices: ['FLIP EDGES', 'LATER'], // new
  labLater: ['LAB MATE: The board\'s not going anywhere. Neither am I.'], // new
  labSolved: ['LAB MATE: Tight bound. Clean as ever.'],
  labAfter: ['LAB MATE: Q.E.D. when you\'re back. Bring croissants.'],

  // ── Weeks 6, 8, 10: physio ──
  physio1: ['DR. SAMI: Week six. Swelling\'s down. Seated heel raises on the beat. Ten clean.'],
  physio1Late: ['DR. SAMI: Week seven. Swelling\'s down again. Seated heel raises on the beat. Ten clean.'],
  physio1Pass: ['DR. SAMI: Good. Stamina cap up to 60.'],
  physio2: ['DR. SAMI: Week eight. Canal\'s frozen outside. Hold centre on one leg.'],
  physio2Pass: ['DR. SAMI: Steady. Stamina cap 80.'],
  physio3: ['DR. SAMI: Week ten. Slow eccentric drops. Three seconds down. Don\'t rush.'],
  physio3Pass: ['DR. SAMI: That\'s it. Unstrap the boot.'],
  physioAsk: 'Start the set?', // new
  physioChoices: ['START', 'IN A MINUTE'], // new
  physioLater: ['DR. SAMI: No rush.'],
  grudge: ['DR. SAMI: Achilles tendons hold grudges.'],
  bootOff: [
    'The walking boot comes off. Your running shoes feel impossibly light.',
    'Outside, snow melts off Parliament Hill. First photo since New York.',
  ],
  photoDone: ['The first photo since New York.'], // new
  setback: ['DR. SAMI: ...a light jog. One week back on the wedge. Worth it?'],
  // the canal jogger (Week 6, optional)
  jogger: ['JOGGER: Nice morning on the canal! Fancy a light jog?'],
  jogChoices: ['SURE, JUST A SLOW ONE', 'DOCTOR SAYS NO'],
  jogYes: ['Four strides. The heel says no.'], // new
  jogNo: ['JOGGER: Fair enough. See you in the spring!'],

  // ── Week 13 / 14 ──
  w13: ['The night before the test.'], // new
  w14: ['DR. SAMI: Week fourteen. Tulips are up. One last check before I sign your clearance.'],
  testAsk: 'Ready for the test?', // new
  testChoices: ['READY', 'IN A MINUTE'], // new
  testWon: ['DR. SAMI: Twelve-plus weeks and not one skipped session. You\'re cleared.', 'DR. SAMI: Go rebook your flight. And warm up first.'],
  testAgain: ['DR. SAMI: Again. Warm up first.'], // new
  cleared: ['DR. SAMI: Summer 2027: Paris, the Alps, Rabat. Send me a postcard from Jungfraujoch, and warm up first!'],

  // ── Rebooking ──
  agentUniform: ['The agent behind the counter wears a plain blue uniform now.'],
  agent: ['GATE AGENT: Rebooking? Summer 2027. Window seat. No change fee.'],
  rebookAsk: 'Rebook for Summer 2027?', // new
  rebookChoices: ['REBOOK', 'NOT YET'], // new
  rebookLater: ['GATE AGENT: Whenever you\'re ready.'], // new
  yellowed: [
    'She slides a second, yellowed boarding pass across the counter.',
    'GATE AGENT: This one is thirty years old. Ask your professor if it\'s still valid.',
  ],
  reissued: ['BOARDING PASS REISSUED: SUMMER 2027 - THE GRAND CONTINENTAL.'],

  // ── The boot's rules ──
  run: 'The heel says no.',
  leave: ['DR. SAMI: Easy. Route 1 will still be there.'],
  fly: 'The boot stays on the ground.', // new
  noDuel: 'Not in the boot.', // new
  duel: ['Not in the boot.'], // new
  learned: (label) => `Learned ${label}.`,
  // clinic / terminal / Ace when nothing is due there today
  clinicIdle: ['DR. SAMI: Not today. Rest, ice, elevate.'], // new
  terminalIdle: ['The departures board flips. You are not on any of the flights.'], // new
  arena: ['The Arena is dark. Chains on the doors. The season goes on without you.'],
  labIdle: ['LAB MATE: Q.E.D. when you\'re back. Bring croissants.'],
  tableIdle: ['The chess set, folded shut.'], // new
  passIdle: ['An untorn Paris boarding pass.'], // new
  fridgeDay: ['Sixteen magnets. Seven outlines.'], // new

  // ── The dreams: one line on arrival, one on waking ──
  dreams: {
    coxbay: {
      arrive: ['You touch the Tofino magnet. No boot. Whales drift across a starry sky.'],
      wake: ['You wake in Ottawa. The boot sits beside the bed.'],
    },
    hopewell: {
      arrive: ['You touch the Moncton magnet. The tide pours down from the clouds.'],
      wake: ['On the lighthouse above, Fate stands still. You wake to morning light.'],
    },
    amsterdam: {
      arrive: ['You touch the Amsterdam magnet. Canals flow overhead; bikes hum upside down.'],
      wake: ['Every bridge crossed once. Fate waits on the next arch. You wake.'],
    },
    tangier: {
      arrive: ['You touch the Larache magnet. The two shores have traded places.'],
      wake: ['One step is heavier than the other. You wake before turning round.'],
    },
    newyork: {
      arrive: ['You touch the New York magnet. The arena is empty. The ball sits at your feet.'],
      run: 'The run button does nothing.',
      wake: ['You wake before a word is spoken.'],
    },
  },
};

// Set-piece text for the dreams (js/ui/setpiece.js): almost wordless
export const CH6_DREAM_RUN = {
  coxbay: {
    title: 'COX BAY', info: () => '', checkpoint: () => '',
    caught: ['The stars wash over your feet. The beach starts again.'], // new
    hint: ['Hold the run button.'], // new
    skipAsk: 'Let the dream carry you?', // new
    retry: 'AGAIN', skip: 'LET IT', // new
    skipLines: ['The sand runs under you by itself.'], // new
  },
  hopewell: {
    title: 'HOPEWELL', info: () => '', checkpoint: () => '',
    caught: ['The tide closes over you. The lighthouse again.'], // new
    hint: ['Hold the run button. Go round the stacks on the open side.'], // new
    skipAsk: 'Let the dream carry you?', // new
    retry: 'AGAIN', skip: 'LET IT', // new
    skipLines: ['The car finds you on the seabed.'], // new
  },
  amsterdam: {
    title: 'AMSTERDAM', info: (n, total) => `${n}/${total}`, checkpoint: () => '',
    stuck: ['Stranded. The bridges come back down.'], // new
    hint: ['Up is down. Start where the bridges are odd.'], // new
    skipAsk: 'Let the dream carry you?', // new
    retry: 'AGAIN', skip: 'LET IT', // new
    skipLines: ['The bridges cross themselves.'], // new
  },
  tangier: {
    title: 'TANGIER', info: () => '', checkpoint: () => '',
    fell: ['The lane bends back to the strait.'], // new
    hint: ['Follow the lamps.'], // new
    skipAsk: 'Let the dream carry you?', // new
    retry: 'AGAIN', skip: 'LET IT', // new
    skipLines: ['The lanes straighten.'], // new
  },
};

// Minigame text (js/minigames/delaunay.js, js/minigames/physio.js)
export const DELAUNAY_TEXT = {
  title: 'THE WHITEBOARD',
  instructions: 'Tap an inner edge to flip it. Make the smallest angle as large as it can be.', // new
  keys: 'Pick an edge, then A (or tap) flips it.', // new
  status: (now, flips, left) => `SMALLEST ANGLE ${now}° · FLIPS ${flips} · ${left} LEFT`, // new
  cantFlip: 'That one can\'t flip: the four corners don\'t make a convex shape.', // new
  wiped: 'Too many flips. LAB MATE wipes the board.', // new
  won: 'As large as it can be.', // new
  hint: 'LAB MATE (HINT): Spot the skinniest triangle. Flip its shared diagonal to widen the angle.',
  skip: 'LAB MATE: Want me to flip it? Watch.', // new
};

export const PHYSIO_TEXT = {
  raises: {
    title: 'HEEL RAISES',
    instructions: 'Seated. Press A (or tap) on every beat. Ten clean.', // new
    status: (reps, misses) => `CLEAN ${reps}/10 · MISSED ${misses}/3`, // new
    clean: 'Clean.', early: 'Early.', late: 'Late.', missed: 'Missed.', off: 'Off the beat.', // new
    lost: 'DR. SAMI: Three off. Again from one.', // new
    hint: 'DR. SAMI (HINT): Watch the dot. Press when it lands on the line.', // new
    skip: 'DR. SAMI: I\'ll count them for you. Go.', // new
  },
  balance: {
    title: 'BALANCE BOARD',
    instructions: 'One leg. Lean left and right to keep the board in the band.', // new
    status: (s) => `HOLD ${s}s`, // new
    lost: 'DR. SAMI: Foot down. Again.', // new
    hint: 'DR. SAMI (HINT): Small leans, early. Lean against the tilt before it grows.', // new
    skip: 'DR. SAMI: Hand on the rail. That counts.', // new
  },
  drops: {
    title: 'ECCENTRIC DROPS',
    instructions: 'Hold A (or touch) to lower the heel. Let go to brake. Stay under the red line.', // new
    status: (rep) => `REP ${rep}/3`, // new
    clean: 'Three seconds. Clean.', // new
    lost: 'DR. SAMI: Rushed. Again.', // new
    hint: 'DR. SAMI (HINT): Hold, let go, hold. Never let the needle reach the line.', // new
    skip: 'DR. SAMI: I\'ll guide the heel. Slowly.', // new
  },
};

// Battle lines (js/ui/duel.js): the boot, LUCID, SCAR TISSUE
export const BOOT_BATTLE_TEXT = {
  seated: 'Not in the boot.', // new
  lucidBtn: 'LUCID', // new
  lucidDesc: 'See the foe\'s next move (once per battle)', // new
  lucid: (foe, move) => `LUCID: ${foe} will use ${move}.`, // new
  scar: 'SCAR TISSUE. The tendon holds.', // new
};

export const CH6_MAP_TEXT = {
  dream: 'A DREAM', // new
  coxbay: 'COX BAY', hopewell: 'HOPEWELL ROCKS', amsterdam: 'AMSTERDAM', tangier: 'TANGIER',
};

// The Chapter 7 stand-in (js/story/frontier.js): silent until the hand-off
export const FRONTIER7_TEXT = {
  tracker: { title: 'CHAPTER 7 · CONTINENTAL \'27', text: 'Paris, summer 2027. Boarding opens in summer.' }, // new
  board: ['SIGN: DEPARTURES - PARIS - SUMMER 2027 - ON TIME.', 'Boarding opens in summer. The boarding pass stays in your pocket.'], // new
  sami: ['DR. SAMI: Summer 2027: Paris, the Alps, Rabat. Send me a postcard from Jungfraujoch, and warm up first!'],
  fridge: ['Sixteen magnets. Seven outlines, waiting for summer.'], // new
};
