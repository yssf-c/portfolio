// ═══════════════════════════════════════════════
// INTERLUDE · THE EMPTY FRIDGE — and the FRONTIER for
// Chapter 3 (what the player sees while it isn't built).
// Editor's script lines are verbatim; "new" lines fill gaps.
// Chapter logic: js/story/int2.js, js/story/frontier.js
// ═══════════════════════════════════════════════

export const INT2_TEXT = {
  arrive: ['Ottawa, late. The crew honks twice and pulls away. The street is very quiet.'], // new
  door: ['The front door is ajar. The kitchen light is off.'],
  doorHint: ['Your front door. You definitely locked it.'], // new
  fridge: ['The fridge is bare. Seven magnets gone. Seven pale outlines back.'],
  fridgeAgain: ['Seven pale outlines. You keep looking anyway.'], // new
  feather: ['On the floor: one grey-and-white goose feather.'],
  card: ['Taped to the door on heavy cream stock: "Acquired for the collection. C."'],
  look: ['Something else must be here. Look around the kitchen.'], // new
  arrive2: ['Footsteps on the porch. Lab Mate and Prof. Atlas, out of breath.'], // new
  lab: ['LAB MATE: Hold on. Try your moves on the whiteboard. Still there?'],
  movesCheck: ['You run through your moves. Every one of them is still there.'], // new
  lab2: ['LAB MATE: Thought so. He took the magnets. He can\'t take the trips.'],
  atlas: [
    'PROF. ATLAS: Look at the watermark on this card. A casino crest. Monaco.',
    'PROF. ATLAS: Here - your Amsterdam ticket. The Riviera is on the way.',
    'PROF. ATLAS: Go get your fridge back, YOUSSEF.',
  ],
  ticket: ['You got the AMSTERDAM TICKET! YOW → AMS.'], // new
  labBye: ['LAB MATE: Q.E.D. when you\'re back. Bring croissants.'],
  waitAtlas: ['PROF. ATLAS: Stay put, YOUSSEF. We\'re on our way over.'], // new
};

export const INT2_STEPS = {
  door: 'Something is wrong at home',
  fridge: 'Check the fridge',
  clues: 'Look around the kitchen',
  friends: 'Talk to Lab Mate and Prof. Atlas',
};

// ── The frontier: Chapter 3 hasn't been built yet ──
export const FRONTIER3_TEXT = {
  tracker: {
    title: 'CHAPTER 3 · THE RIVIERA',
    text: 'Amsterdam ticket in hand. The flight east isn\'t boarding yet.',
  },
  atlas: [
    'PROF. ATLAS: The Amsterdam flight isn\'t boarding yet. Soon.', // new
    'PROF. ATLAS: Until then, the Maritimes are open - and the Collector is not getting any further ahead of us than he is.', // new
  ],
  atlasAgain: ['PROF. ATLAS: Ticket in your pocket? Good. We board when the board says so.'], // new
  lab: ['LAB MATE: Q.E.D. when you\'re back. Bring croissants.'],
  fridge: ['Seven pale outlines on the fridge door. You will put them back.'], // new
};
