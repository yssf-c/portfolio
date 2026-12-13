// ═══════════════════════════════════════════════
// MINIGAME TEXT — every player-facing line for the
// Phase 2 minigames (js/minigames/<id>.js). One
// export per minigame; the frame reads title /
// instructions / hint / skip, the rest are status
// lines the game swaps in. {placeholders} go
// through frame.fmt(). Never name keyboard keys:
// say "A", "left/right", "tap".
// ═══════════════════════════════════════════════

// ── Prologue: Lab Mate's whiteboard ──
export const WHITEBOARD_TEXT = {
  id: 'whiteboard',
  title: 'THE WHITEBOARD',
  instructions: 'Finish each arrow on the board. Tap a type card, or choose with left/right and press the A button.',
  hint: 'Each triangle runs one way round. Wave wears down Grit, Grit outlasts Gear, Gear freezes Wave. Speed, Graph, Delay go the same way.',
  skip: "Lab Mate caps the marker: 'Fine. I'll finish the board. Take a photo.'",
  speaker: 'LAB MATE',
  lines: {
    intro: 'Combat here is just two triangles. Six types, zero guesswork.',
    tri1: 'Wave wears down Grit. Grit outlasts Gear. Gear freezes Wave.',
    tri2: 'Speed blitzes Graph. Graph re-routes Delay. Delay stalls Speed.',
    outro: "It's a planar graph with two faces. You'll like it.",
    soul: 'And SOUL? Nothing resists SOUL. Ever.',
  },
  verbs: {
    WAVE: 'wears down', GRIT: 'outlasts', GEAR: 'freezes',
    SPEED: 'blitzes', GRAPH: 're-routes', DELAY: 'stalls',
  },
  question: '{a} {verb} ...?',
  progress: 'Arrows drawn: {n}/6',
  right: 'Squeak. {a} {verb} {b}. Arrow drawn.',
  wrong: "Not quite. {a} doesn't {verbBase} {b}. Back of the queue.",
  verbBase: {
    WAVE: 'wear down', GRIT: 'outlast', GEAR: 'freeze',
    SPEED: 'blitz', GRAPH: 're-route', DELAY: 'stall',
  },
  done: 'Board complete. Two triangles, six arrows.',
  cardLabel: 'Answer {t}',
};

// ── Vancouver: SEAWALL SPRINT ──
export const SEAWALL_TEXT = {
  id: 'seawall',
  title: 'SEAWALL SPRINT',
  instructions: 'Lap the loop before sunset! Switch lanes with left/right (or tap the left/right half). Dodge puddles, cyclists and the goose.',
  hint: 'Watch the far end of the path. Change lanes early, then settle. Cyclists come at you fast, and the goose hops once when you get close.',
  skip: 'A passing jogger: "Loop is a loop, friend. You were basically done."',
  ready: 'Stanley Park seawall. Rain mist. Sun dropping.',
  go: 'GO! Lap the loop before sunset!',
  joggers: 'Joggers passed: {n}/3',
  passed: 'Clean pass. One jogger behind you.',
  boxed: 'Boxed in behind a jogger. Change lanes!',
  hits: {
    puddle: ['SPLASH. Puddle. Shoes soaked through.', 'Puddle. Your socks will remember this.', 'Splash. The seawall wins that one.'],
    cyclist: ['Bell! A cyclist clips your elbow.', 'Ring-ring. Too late. Clipped.', 'A bell, a blur, a sore elbow.'],
    goose: ['HONK. The goose wins this round.', 'The goose holds its ground. You don\'t.', 'HONK. You lose a step and some dignity.'],
  },
  goose: 'The goose has seen you. It is planning something.',
  sunset: 'The sun touched the water. Lap not done.',
  retry: 'Back to the start line. The mist doesn\'t care.',
  win: 'Lap done with sun to spare. The seawall nods.',
  lanes: ['Water side', 'Middle', 'Park side'],
};

// ── Nanaimo: the Bar Judge's door ──
export const BAKERY_TEXT = {
  id: 'bakery',
  title: 'NANAIMO TASTING TRAIL',
  sign: 'NANAIMO TASTING TRAIL - Three bakeries. Three clues. Rank them cleanly.',
  instructions: 'Rank the three Nanaimo bars, best first. Tap a bakery, or pick with left/right and press the A button. Tap a placed bar (or press up) to undo.',
  hint: 'Treat it as a total order on 3 nodes. Two inequalities fix the chain.',
  hintSpeaker: 'LAB MATE (TEXT)',
  skip: 'The Bar Judge sighs and slides the door open. "Fine. Eat the evidence."',
  judge: 'BAR JUDGE',
  bakeryLabel: 'BAKERY {n}',
  numbers: ['one', 'two', 'three'],
  rankLabels: ['1ST', '2ND', '3RD'],
  clueLabel: 'CLUE {n}',
  pick: 'Pick the best bar.',
  next: 'Now the {rank}.',
  judging: 'The Bar Judge chews. Slowly.',
  wrong: 'Wrong! Put bakery {a} ahead of {b}? The argument continues.',
  right: 'Base crumb firm, custard level, dark glaze crisp. Correct.',
  above: [
    '{a} beat {b} in a blind taste test.',
    'Nobody on the trail ranks {b} above {a}.',
    'The custard at {a} outclasses the custard at {b}.',
  ],
  below: [
    '{b} comes in behind {a}. Ask anyone.',
    'The glaze cracked at {b}. Not at {a}.',
  ],
  herrings: [
    '{x} has the longest line on the trail. Lines are not a ranking.',
    '{x} uses coconut from a very serious supplier.',
    '{x} cuts its bars into perfect squares. The Judge is unmoved.',
    'The owner at {x} says theirs is the original. Every owner says that.',
  ],
  names: [
    'Harbourside Crumb', 'Bastion Bakehouse', 'Departure Bay Ovens', 'Old City Sweets',
    'Newcastle Island Pantry', 'Commercial Street Bakery', 'Swy-a-Lana Squares', 'Long Lake Larder',
  ],
};

// ── Tofino, Local 1: wax the deck ──
export const WAX_TEXT = {
  id: 'wax',
  title: 'LOCAL 1: WAX THE DECK',
  instructions: 'Wax the deck in even circles — no blobs. Circle the directions (up, right, down, left) on a steady beat, or rub circles on the board.',
  hint: 'Keep one direction of turn and one steady beat, about two presses a second. Never double back.',
  skip: 'Local 1 grabs the wax. "Whatever. It will hold for today."',
  speaker: 'LOCAL 1',
  line: 'First: wax the deck in even circles. No blobs.',
  ready: 'Cox Bay. Board on the sand. Wax in hand. Local 1 watching.',
  smooth: 'Smooth.',
  blobs: {
    fast: ['Too fast. Blob.', 'Rushed it. Blob.', 'Slow down. That\'s a blob.'],
    slow: ['Too slow. The wax drags into a blob.', 'Dragging. Blob.'],
    reverse: ['You reversed. Blob.', 'Wrong way round. Blob.'],
    skip: ['That skipped a side. Blob.', 'Missed a side. Blob.'],
    uneven: ['Uneven beat. Blob.', 'Off the beat. Blob.'],
  },
  rest: 'Pause. Pick the circle back up.',
  tooMany: ['Too many blobs. Scrape it off and start over.', 'Lumpy as gravel. Scrape it, start over.', 'That deck is a relief map now. Scrape and start over.'],
  coverage: 'Coat: {pct}%  Blobs: {b}/{max}',
  win: 'Smooth coat. Fine. Don\'t get excited. Go talk to the lookout.',
};

// ── Tofino, Local 2: read the sets ──
export const SETS_TEXT = {
  id: 'sets',
  title: 'LOCAL 2: READ THE SETS',
  instructions: 'Second: watch the sets. Step to the sandbar between breaks. Press A (or tap) to take a step.',
  hint: 'Count them in: the waves come in threes, then it goes calm. Start walking right after the third one breaks.',
  skip: 'Local 2 waves you over. "Just get out here. Before you drown on dry land."',
  speaker: 'LOCAL 2',
  line: 'Second: watch the sets. Step to the sandbar between breaks.',
  ready: 'Stand on the beach. Watch the water first.',
  incoming: 'Set coming in...',
  lull: 'Lull. Go!',
  knocked: ['WHUMP. Knocked back to the beach.', 'Third wave, not the lull. Back to the sand.', 'Sneakers soaked. Local 2 doesn\'t even look up.', 'Mainland timing. The set wins. Again.'],
  steps: 'Steps: {n}/{total}',
  win: 'You actually waited for the lull. Respect.',
};

// ── Interlude "Delayed": the Ottawa terminal ──
export const REDTAPE_TEXT = {
  id: 'redtape',
  title: 'RED TAPE: MIN-CUT',
  instructions: 'Snip tape so the CROWD cannot reach the GATE, in as few snips as possible. Tap a tape, or pick with left/right and press the A button.',
  hint: 'Look for the single narrow tape joining the two halves. Cut that edge.',
  hint2: 'Two tapes carry everything across the middle. Snip both, and nothing else.',
  skip: 'An agent lifts the barrier. "Oh, the delayed flight? Go ahead. It isn\'t going anywhere."',
  speaker: 'LAB MATE',
  lines: {
    intro: 'Hey! Look at how they wrapped the red tape around the terminal.',
    teach: "It's a flow network. Find the bottleneck edge - snip there and it all drops.",
    round2: 'Again, bigger. Same idea: cut where the flow is thinnest.',
  },
  crowd: 'CROWD',
  gate: 'GATE',
  round: 'ROUND {n}/2',
  snips: 'Snips: {n}/{min}',
  snip: 'Snip.',
  unsnip: 'Taped back up.',
  tooMany: ['Too many snips, and the crowd still gets through. Re-taped.', 'Lots of snipping. Wrong tapes. The crowd squeezes past. Re-taped.', 'The crowd finds the tape you left. Re-taped.'],
  overCut: ['Blocked, yes, but you snipped more tape than needed. Re-taped.', 'It holds. It also took one snip too many. Re-taped.', 'Blocked. Lab Mate counts the snips and sighs. Re-taped.'],
  roundWin: 'Clean cut. The tape drops.',
  reset: 'RE-TAPE',
  resetDone: 'Re-taped. Try again.',
  edgeLabel: 'Tape {n}',
  win: 'Minimum cut. The whole line drops at once.',
};

// ── Toronto side quest: CN Tower EdgeWalk ──
export const EDGEWALK_TEXT = {
  id: 'edgewalk',
  title: 'EDGEWALK: 356 M',
  instructions: "Hold the A button to walk the ring. When the flag snaps, let go to brace. Beat Tower Ace's clock.",
  hint: 'Watch the flag, not the clock. The moment it flicks, let go. Walk again once the gust has passed.',
  skip: 'Tower Ace unclips you. "Ring is a ring. I will call it a tie. Today."',
  speaker: 'TOWER ACE',
  ready: 'Harness clipped. 356 metres up. Wind from the lake.',
  you: 'YOU',
  ace: 'ACE',
  warn: 'Flag snaps! Gust coming!',
  gust: 'GUST!',
  braced: 'Braced. Let it pass.',
  wobble: ['Wobble! The gust shoves you back.', 'The wind leans on you. One step lost.', 'Gust. Harness taut, one step back.'],
  walking: 'Walking the edge. Toy streetcars, far below...',
  lose: 'Still got the record! Shake out the knees and run it back.',
  win: "New record. Tower Ace stares at the clock. 'Run it back. Now.'",
};

// ── Chapter 2, Québec City: THE RAMPART GATE (js/minigames/phrases.js) ──
// Three exchanges with the Gate Tout. Each round: his line, three things
// Youssef could say. `answers[i]` is the right one for round i; the rest
// are the wrong options for that round (order is shuffled per attempt).
export const PHRASES_TEXT = {
  id: 'phrases',
  title: 'THE RAMPART GATE',
  instructions: 'Talk your way through the gate. Pick what to say: tap a line, or choose with up/down and press the A button.',
  hint: 'Bonjour first, always. Then please, with a smile. Then thanks. It is the middle of the day.',
  skip: 'A local leans in and whispers the words for you. The tout sighs and steps aside.',
  speaker: 'GATE TOUT',
  rounds: [
    {
      tout: 'Official detour map! Twenty bucks. Nobody gets past the rampart without one.',
      answer: 'Bonjour!',
      wrong: ['Bonsoir!', 'Twenty bucks?!'],
    },
    {
      tout: '...Bonjour. So. You want through, or you want a map?',
      answer: "S'il vous plaît. The gate?",
      wrong: ['Just let me in.', "I'll take the map."],
    },
    {
      tout: 'Wait - you actually speak to people here? Fine, go through.',
      answer: 'Merci bien!',
      wrong: ['Finally.', 'Bonjour!'],
    },
  ],
  reactions: {
    'Bonsoir!': 'Bonsoir? The sun is straight up, friend. Twenty bucks.',
    'Twenty bucks?!': 'Twenty. Bucks. Official.',
    'Just let me in.': 'Ah, the direct approach. Map, twenty bucks.',
    "I'll take the map.": 'Excellent choice. Twenty bucks. ...No? Then back of the line.',
    'Finally.': 'Finally? Now it is twenty-five.',
    'Bonjour!': 'Bonjour again? We already did bonjour.',
  },
  progress: 'Phrases used: {n}/3',
  right: 'The tout blinks.',
  restart: 'Start again from the top. Bonjour first.',
  done: 'He steps aside, muttering about the map business.',
  optionLabel: 'Say: {t}',
};

// ── Chapter 2, the Maritime Road: THE DETOUR (js/minigames/detour.js) ──
// A road map seen from above. Painted DETOUR arrows at every junction point
// round one loop; follow them and you are back at the moose statue. The
// way out is the one road that is not on the loop: an overgrown dirt lane.
export const DETOUR_TEXT = {
  id: 'detour',
  title: 'THE DETOUR',
  instructions: 'Drive junction to junction. Pick a road (or tap it). The painted arrows point the way — do they mean it?',
  hint: "Lab Mate: Ignore painted arrows. Look for the overgrown dirt lane heading east.",
  skip: "Lab Mate texts a screenshot of the map with one road circled. 'There. The one with grass on it.'",
  labmate: "LAB MATE (TEXT): It's a cycle. Find the edge that isn't on it.",
  places: {
    moose: 'MOOSE STATUE',
    lobster: 'LOBSTER ROLLS $40',
    gift: 'GIFT SHOP (NO EXIT)',
    lookout: 'SCENIC LOOKOUT',
    chowder: 'CHOWDER HUT',
    gas: 'GAS & BAIT',
    moncton: 'MONCTON',
    dead: 'ROAD CLOSED',
  },
  sign: 'DETOUR',
  start: 'The car rolls up to a junction. A painted arrow says DETOUR.',
  arrive: '{place}.',
  lobster: 'A forty-dollar lobster roll. The crew splits one. It is very good. It was forty dollars.',
  deadEnd: 'Cones across the road. ROAD CLOSED. U-turn.',
  looped: "CREW: Wait. Didn't we pass that exact moose statue twenty minutes ago?",
  lane: 'The car bumps onto an overgrown dirt lane. Grass brushes the doors. No signs at all.',
  won: 'The lane spills out onto the road to Moncton. No arrows. No cones.',
  roadLabel: 'Take the road {dir}',
  dirs: { up: 'north', down: 'south', left: 'west', right: 'east' },
};

// ── Chapter 3, Paris: THE CAFÉ BOARD (js/minigames/cafe.js) ──
// The Café Regular plans the Monaco job over a chess set: first the
// Sicilian (1. e4 c5), then the knight drill (every square the knight
// on f3 can jump to). Teaches the L that CONCIERGE-9 later breaks.
export const CAFE_TEXT = {
  id: 'cafe',
  title: 'THE CAFÉ BOARD',
  instructions: 'Play Black. Tap a piece, then tap where it goes. Or steer the cursor and press the A button.',
  hint: 'The Sicilian is the c-pawn: c7 to c5. A knight jumps in an L: two squares one way, one across. It hops over anything in between.',
  skip: 'The Café Regular moves the pieces for you, slowly, explaining each one. You nod a lot.',
  speaker: 'CAFÉ REGULAR',
  lines: {
    e4: 'Bonjour. I open: pawn to e4. Now you. The Sicilian, if you please.',
    sicilianWrong: 'Non, non. Too quiet. The Sicilian is the c-pawn, two squares.',
    sicilianRight: 'c5. Sharp. Now I play knight to f3.',
    knight: 'Watch the knight. Tap every square it can jump to from f3.',
    knightRight: 'Oui. That one.',
    knightWrong: 'A knight never lands there. Two one way, one across. Again.',
    knightDone: 'Every square. Remember it: the knight sees the board in L-shapes. Bots forget.',
  },
  progress: 'Knight squares: {n}/{total}',
  done: 'Chapeau, mon ami.',
  squareLabel: 'Square {sq}',
};

// ── Chapter 3, Monaco: CONCIERGE-9 (js/minigames/concierge.js) ──
// The casino's booking bot plays Black and moves first. Two of its moves
// are legal (one is a knight hopping over pawns, which looks wrong and
// isn't); the third sends a knight to H9, off the board. Call that one.
export const CONCIERGE_TEXT = {
  id: 'concierge',
  title: 'CONCIERGE-9',
  instructions: 'The bot moves first. After each of its moves, call it out if it is illegal, or play on with any move of yours.',
  hint: 'Knights jump in an L and may hop over pieces: that is legal. What no piece may do is leave the board.',
  skip: 'Carry-On waddles past and honks at the bot until it apologises. The ledger updates itself.',
  speaker: 'CONCIERGE-9',
  callChoice: 'CALL THE ILLEGAL MOVE',
  playChoice: 'PLAY ON',
  bot: {
    verified: '{move}. Verified, with our compliments.',
    h9: 'KNIGHT TO H9. A complimentary square, exclusively for Platinum guests.',
  },
  yourMove: 'Your move, valued guest.',
  objection: 'That move was legal. Your objection is logged, and declined, with warmth.',
  playOn: 'Thank you for your flexibility. Checkmate, in zero moves. Enjoy your stay.',
  called: 'My apologies. The ninth file appears to be closed for renovation.',
  restart: 'A fresh board, compliments of the house. The house moves first.',
  squareLabel: 'Square {sq}',
};
