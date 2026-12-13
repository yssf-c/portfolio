// ═══════════════════════════════════════════════
// CHAPTER 6 · THE COMEBACK — every line of text.
// Logic: js/story/ch6.js. Script: the editor's notes,
// Chapter 6, with the rulings applied (no pep talks:
// Dr. Sami counts reps, Ace says one true thing, the
// hoop says two words; the dreams get one line on
// arrival and one on waking).
// Narration never names a key: "the run button".
// ═══════════════════════════════════════════════

export const CH6_STEPS = {
  w0: 'Walk home.',
  w0b: 'The departures board at the terminal.',
  w2: 'Someone is at the door.',
  w4: 'The Graph Lab.',
  w6: 'Physio at the clinic.',
  w8: 'Physio at the clinic.',
  w10: 'Physio at the clinic.',
  w13: 'The fridge.',
  w14: 'Dr. Sami, at the clinic.',
  rebook: 'The terminal counter.',
};

export const CH6_LABELS = {
  home: 'Walk home.',
  fridge: 'The fridge.',
  bed: 'Bed.',
  board: 'The departures board at the terminal.',
  door: 'Someone is at the door.',
  table: 'The kitchen table.',
  lab: 'The Graph Lab.',
  clinic: 'Physio at the clinic.',
  jogger: 'Physio at the clinic.',
  photo: 'Parliament Hill.',
  test: 'Dr. Sami, at the clinic.',
  counter: 'The terminal counter.',
  bonfire: 'The bonfire.',
  car: 'The car.',
  bridges: 'Every bridge, once.',
  gate: 'Up.',
  ball: 'The ball.',
  fate: 'Fate.',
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
  plan: [
    'DR. SAMI: Here\'s the plan. Home. Rest, ice, elevate. Boot on, no running.',
    'DR. SAMI: Then physio here: heel raises, balance, slow drops. Week fourteen, a hop test.',
    'DR. SAMI: Pass that, and the terminal can rebook you for SUMMER 2027.',
  ],
  walkHome: ['Fourteen steps home. No music. Just the boot, thudding, one side at a time.'],
  // the owner's lines (main.js homeRecovery), verbatim
  homeRest: [
    'Home. Foot up on two pillows, ice pack going warm. You cancel the 2026 flights one by one.',
    'Each one asks if you\'re sure. You are.',
    'Your phone keeps buzzing: Aya, the Pacific crew, family in Morocco, the lab.',
    'Nobody says anything wise. They just keep texting. It helps more than wise would.',
  ],
  fridge: ['Sixteen magnets. Seven empty outlines. The Rabat one, right at eye level from the couch.'],
  fridgeAgain: ['Sixteen magnets. Seven outlines. Same as yesterday.'],
  bedEarly: ['Not tired yet. Just bored, which is worse.'],
  bedFridge: ['The fridge hums in the dark. You know its whole song by now.'],
  sleep: ['Lights out. The ceiling fan ticks round in the same slow circle.'],
  sixDays: ['Six days. The day the Paris flight leaves.'],
  board: ['SIGN: DEPARTURES - PARIS (DEPARTED).'],
  hoop: ['Not yet.'],
  evening: ['Five o\'clock. The lamp clicks on before you notice the sun has gone.'],
  night: ['Boot off by the bed. The plastic shell still holds the shape of your shin.'],

  // ── Week 2 ──
  w2wake: ['Pillows. Ice pack. Orange leaves going past the window sideways. A knock at the door.'],
  acePorch: ['Tower Ace is on the porch, holding a Paris boarding pass. Not torn.'],
  ace: ['TOWER ACE: I got as far as the gate. It\'s not a race if you\'re not in it.'],
  aceBoard: ['TOWER ACE: Clear the table. I\'m sitting down too, so you can\'t blame the boot. Where\'s the chess set?'],
  chessSet: ['The pocket magnetic chess set. It has seen some things. Tonight, it sees Ace.'],
  chessAsk: 'Sit down to play?',
  chessChoices: ['PLAY', 'IN A MINUTE'],
  chessLater: ['TOWER ACE: Board\'s set. I\'ll wait. I\'m very good at waiting now.'],
  chessLost: ['TOWER ACE: Checkmate. Okay, three-zero. I\'m coming back next week.'],
  chessWon: ['Ace tips his king over and sets the pieces up again without a word.'],
  aceLeaves: ['He leaves the boarding pass on the table. Neither of you mentions it.'],
  aceAfter: ['TOWER ACE: Next week. Same table.'],

  // ── Week 4 ──
  labHello: ['LAB MATE: Brought croissants. Figured your hands still work, even if the rest doesn\'t.'],
  labBoard: ['LAB MATE: I\'m stuck on a triangulation. Flip the edges until the skinniest angle gets fatter.'],
  labAsk: 'Pick up a marker?',
  labChoices: ['FLIP EDGES', 'LATER'],
  labLater: ['LAB MATE: The board\'s not going anywhere. Neither are the croissants. Well. One of them.'],
  labSolved: ['LAB MATE: Tight bound. Clean as ever.'],
  labAfter: ['LAB MATE: Q.E.D. when you\'re back. Bring croissants.'],

  // ── Weeks 6, 8, 10: physio ──
  physio1: ['DR. SAMI: Week six. Swelling\'s down. Seated heel raises, on the beat. Ten clean.'],
  physio1Late: ['DR. SAMI: Week seven. Swelling\'s back down. Same as last time. Ten clean.'],
  physio1Pass: ['DR. SAMI: Good. Stamina cap goes up to 60.'],
  physio2: ['DR. SAMI: Week eight. Canal\'s frozen outside. One leg. Hold the centre.'],
  physio2Pass: ['DR. SAMI: Steady. Stamina cap, 80.'],
  physio3: ['DR. SAMI: Week ten. Eccentric drops. Three seconds down, every time. Don\'t rush them.'],
  physio3Pass: ['DR. SAMI: That\'s it. Unstrap the boot. You won\'t need it back.'],
  physioAsk: 'Start the set?',
  physioChoices: ['START', 'IN A MINUTE'],
  physioLater: ['DR. SAMI: No rush.'],
  grudge: ['DR. SAMI: Achilles tendons hold grudges.'],
  bootOff: [
    'The boot comes off. Your running shoes weigh nothing at all.',
    'Outside, the snow is sliding off Parliament Hill. Your first photo since New York.',
  ],
  photoDone: ['The first photo since New York. Slightly crooked. You keep it.'],
  setback: ['DR. SAMI: You ran on it, didn\'t you. Add a week.'],
  // the canal jogger (Week 6, optional)
  jogger: ['JOGGER: Gorgeous morning on the canal! Pavement\'s dry. Fancy a slow one?'],
  jogChoices: ['SURE, JUST A SLOW ONE', 'DOCTOR SAYS NO'],
  jogYes: ['It feels almost normal for four strides. Then the heel says no.'],
  jogNo: ['JOGGER: Fair. See you out here in the spring!'],

  // ── Week 13 / 14 ──
  w13: ['Thirteen weeks. You carry your own mug to the sink without thinking about the floor.'],
  w14: ['DR. SAMI: Week fourteen. Tulips are up outside. One last test, then I sign.'],
  testAsk: 'Ready for the test?',
  testChoices: ['READY', 'IN A MINUTE'],
  testWon: ['DR. SAMI: Clean hop. Both sides match. You\'re cleared.', 'DR. SAMI: Go rebook your flight. And warm up first.'],
  testAgain: ['DR. SAMI: Again. Warm up first this time.'],
  cleared: ['DR. SAMI: Summer 2027. Paris, the Alps, Rabat.', 'DR. SAMI: Send me a postcard from Jungfraujoch. And warm up first.'],

  // ── Rebooking ──
  agentUniform: ['The agent behind the counter wears a plain blue uniform now. No badge with a title on it.'],
  agent: ['GATE AGENT: Rebooking? Same route, summer 2027. Window seat. No change fee.'],
  rebookAsk: 'Rebook for Summer 2027?',
  rebookChoices: ['REBOOK', 'NOT YET'],
  rebookLater: ['GATE AGENT: Whenever you\'re ready.'],
  yellowed: [
    'She slides a second boarding pass across the counter. Yellowed, soft at the folds.',
    'GATE AGENT: This one is thirty years old. Ask your professor whether it\'s still valid.',
  ],
  reissued: ['2026, crossed out. In clean new ink: SUMMER 2027 - THE GRAND CONTINENTAL.'],

  // ── The boot's rules ──
  run: 'The heel says no.',
  leave: ['DR. SAMI: Easy. Route 1 will still be there.'],
  fly: 'The boot stays on the ground.',
  noDuel: 'Not in the boot.',
  duel: ['Not in the boot.'],
  learned: (label) => `Learned ${label}.`,
  // clinic / terminal / Ace when nothing is due there today
  clinicIdle: ['DR. SAMI: Not today. Rest, ice, elevate. Go home.'],
  terminalIdle: ['The departures board flips and clicks. You are not on any of the flights.'],
  arena: ['The Arena is dark. Chains on the doors. The season goes on without you.'],
  labIdle: ['LAB MATE: Q.E.D. when you\'re back. Bring croissants.'],
  tableIdle: ['The chess set, folded shut. Ace is ahead on games. You are ahead on excuses.'],
  passIdle: ['A Paris boarding pass. Not torn. Ace\'s idea of a get-well card.'],
  fridgeDay: ['Sixteen magnets. Seven outlines. The fridge hums.'],

  // ── The dreams: one line on arrival, one on waking ──
  dreams: {
    coxbay: {
      arrive: ['You touch the Tofino magnet. No boot. Whales swim slowly through a sky full of stars.'],
      wake: ['You wake to the hum of your own fridge. The boot is beside the bed.'],
    },
    hopewell: {
      arrive: ['You touch the Moncton magnet. The tide is coming in from above, out of the clouds.'],
      wake: ['Fate stands on the lighthouse, watching. You wake with cold fingers.'],
    },
    amsterdam: {
      arrive: ['You touch the Amsterdam magnet. The canals run overhead. Bikes tick past upside down.'],
      wake: ['Every bridge, once. Fate is waiting on the next arch. You wake knowing the route by heart.'],
    },
    tangier: {
      arrive: ['You touch the Larache magnet. The two shores have traded places. Africa is to the north.'],
      wake: ['One step is heavier than the other. You put the heel down flat. Morning light on the carpet.'],
    },
    newyork: {
      arrive: ['You touch the New York magnet. The Arena, empty and orange. The ball bounces once, then stops dead.'],
      run: 'The run button does nothing.',
      wake: ['You wake before a word is spoken. Your pulse is loud in the pillow.'],
    },
  },
};

// Set-piece text for the dreams (js/ui/setpiece.js): almost wordless
export const CH6_DREAM_RUN = {
  coxbay: {
    title: 'COX BAY', info: () => '', checkpoint: () => '',
    caught: ['Stars wash over your feet. The beach starts again.'],
    hint: ['Hold the run button.'],
    skipAsk: 'Let the dream carry you?',
    retry: 'AGAIN', skip: 'LET IT',
    skipLines: ['The sand runs under you by itself.'],
  },
  hopewell: {
    title: 'HOPEWELL', info: () => '', checkpoint: () => '',
    caught: ['The tide closes over your head. The lighthouse again.'],
    hint: ['Hold the run button. Go round the stacks on the open side.'],
    skipAsk: 'Let the dream carry you?',
    retry: 'AGAIN', skip: 'LET IT',
    skipLines: ['The car finds you on the seabed.'],
  },
  amsterdam: {
    title: 'AMSTERDAM', info: (n, total) => `${n}/${total}`, checkpoint: () => '',
    stuck: ['Stranded mid-canal. The bridges fold back down.'],
    hint: ['Up is down. Start where the bridges are odd.'],
    skipAsk: 'Let the dream carry you?',
    retry: 'AGAIN', skip: 'LET IT',
    skipLines: ['The bridges cross themselves.'],
  },
  tangier: {
    title: 'TANGIER', info: () => '', checkpoint: () => '',
    fell: ['The lane bends back to the strait.'],
    hint: ['Follow the lamps.'],
    skipAsk: 'Let the dream carry you?',
    retry: 'AGAIN', skip: 'LET IT',
    skipLines: ['The lanes straighten.'],
  },
};

// Minigame text (js/minigames/delaunay.js, js/minigames/physio.js)
export const DELAUNAY_TEXT = {
  title: 'THE WHITEBOARD',
  instructions: 'Tap an inner edge to flip it. Make the smallest angle as large as it can be.',
  keys: 'Pick an edge, then A (or tap) flips it.',
  status: (now, flips, left) => `SMALLEST ANGLE ${now}° · FLIPS ${flips} · ${left} LEFT`,
  cantFlip: 'That one can\'t flip: the four corners don\'t make a convex shape.',
  wiped: 'Too many flips. Lab Mate wipes the board.',
  won: 'As large as it can be.',
  hint: 'LAB MATE (HINT): Spot the skinniest triangle. Flip its shared diagonal to widen the angle.',
  skip: 'LAB MATE: Want me to flip it? Watch.',
};

export const PHYSIO_TEXT = {
  raises: {
    title: 'HEEL RAISES',
    instructions: 'Seated. Press A (or tap) on every beat. Ten clean.',
    status: (reps, misses) => `CLEAN ${reps}/10 · MISSED ${misses}/3`,
    clean: ['Clean.', 'Good rep.', 'Heel steady. Good.', 'One more just like that.'], early: ['Early.', 'Wait for it.'], late: ['Late.', 'Bit behind. Listen.'], missed: 'Missed.', off: 'Off the beat.',
    lost: 'DR. SAMI: Three off. From one again.',
    hint: 'DR. SAMI (HINT): Watch the dot. Press when it lands on the line.',
    skip: 'DR. SAMI: I\'ll count them for you. Go.',
  },
  balance: {
    title: 'BALANCE BOARD',
    instructions: 'One leg. Lean left and right to keep the board in the band.',
    status: (s) => `HOLD ${s}s`,
    lost: 'DR. SAMI: Foot down. Again.',
    hint: 'DR. SAMI (HINT): Small leans, early. Lean against the tilt before it grows.',
    skip: 'DR. SAMI: Hand on the rail. That counts.',
  },
  drops: {
    title: 'ECCENTRIC DROPS',
    instructions: 'Hold A (or touch) to lower the heel. Let go to brake. Stay under the red line.',
    status: (rep) => `REP ${rep}/3`,
    clean: ['Three seconds. Clean.', 'Slow on the drop. Good.', 'Knee soft, heel steady. Good.'],
    lost: 'DR. SAMI: Rushed it. Count to three. Again.',
    hint: 'DR. SAMI (HINT): Hold, let go, hold. Never let the needle reach the line.',
    skip: 'DR. SAMI: I\'ll guide the heel. Slowly.',
  },
};

// Battle lines (js/ui/duel.js): the boot, LUCID, SCAR TISSUE
export const BOOT_BATTLE_TEXT = {
  seated: 'The boot locks your ankle. You can\'t plant for that move.',
  lucidBtn: 'LUCID',
  lucidDesc: 'See the foe\'s next move (once per battle)',
  lucid: (foe, move) => `You read ${foe} half a beat early: ${move} is coming.`,
  scar: 'SCAR TISSUE. The tendon pulls tight, and holds.',
};

export const CH6_MAP_TEXT = {
  dream: 'A DREAM',
  coxbay: 'COX BAY', hopewell: 'HOPEWELL ROCKS', amsterdam: 'AMSTERDAM', tangier: 'TANGIER',
};

// The Chapter 7 stand-in (js/story/frontier.js): silent until the hand-off
export const FRONTIER7_TEXT = {
  tracker: { title: 'CHAPTER 7 · CONTINENTAL \'27', text: 'Paris, summer 2027. Boarding opens in summer.' },
  board: ['SIGN: DEPARTURES - PARIS - SUMMER 2027 - ON TIME.', 'Boarding opens in summer. The boarding pass stays in your pocket.'],
  sami: ['DR. SAMI: Summer 2027. Paris, the Alps, Rabat. Send me a postcard from Jungfraujoch.'],
  fridge: ['Sixteen magnets. Seven outlines, waiting for summer.'],
};
