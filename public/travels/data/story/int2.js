// ═══════════════════════════════════════════════
// INTERLUDE · THE EMPTY FRIDGE — and the FRONTIER for
// Chapter 3 (what the player sees while it isn't built).
// Editor's script lines are verbatim; "new" lines fill gaps.
// Chapter logic: js/story/int2.js, js/story/frontier.js
// ═══════════════════════════════════════════════

export const INT2_TEXT = {
  arrive: ['Ottawa, late. The crew honks twice and pulls away. The street goes quiet.', 'Highway hum still in your ears. Keys already in your hand.'],
  door: ['The key turns, but the deadbolt doesn\'t click. It was never locked.', 'The door swings in on its own. The kitchen light is off.'],
  doorHint: ['Your front door. You definitely locked it.'],
  fridge: [
    'In the dark, the fridge door looks too white.',
    'Seven pale rectangles where the magnets were. Dust round the edges, clean steel inside.',
    'You touch one. It\'s cooler than the paint around it.',
  ],
  fridgeAgain: ['Seven pale rectangles. You keep looking anyway.'],
  feather: ['On the floor by the fridge: one grey-and-white goose feather.'],
  card: ['At exact eye level, a cream card, held on with neat strips of museum tape.', '"Seven pieces, acquired for the collection. The kilometres were not required. C."'],
  look: ['Something else is here. Look around the kitchen.'],
  arrive2: ['Footsteps on the porch. Lab Mate and Prof. Atlas, out of breath.'],
  lab: ['LAB MATE: Window latch is fine. Back door too. So it was the front, and it was tidy.', 'LAB MATE: Open your carry-on. Are your moves still there?'],
  movesCheck: ['You run through your moves. Every one of them is still there.'],
  lab2: ['LAB MATE: Thought so. He took the magnets. He can\'t take the trips.'],
  atlas: [
    'PROF. ATLAS: This card has a watermark. A casino crest. Monaco.',
    'PROF. ATLAS: Here. Your Amsterdam ticket. The Riviera is on the way down.',
    'You look at the bare fridge. Those were yours. You walked for every one of them.',
    'PROF. ATLAS: Then go and get them back, YOUSSEF.',
  ],
  ticket: ['AMSTERDAM TICKET. YOW → AMS.'],
  labBye: ['LAB MATE: I\'ll lock up behind you. Properly. Bring croissants.'],
  waitAtlas: ['PROF. ATLAS: Stay put, YOUSSEF. We\'re on our way over.'],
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
    'PROF. ATLAS: The Amsterdam flight isn\'t boarding yet. Soon.',
    'PROF. ATLAS: Until then, the Maritimes are open. The Collector isn\'t going anywhere.',
  ],
  atlasAgain: ['PROF. ATLAS: Ticket in your pocket? Good. We board when the board says so.'],
  lab: ['LAB MATE: Q.E.D. when you\'re back. Bring croissants.'],
  fridge: ['Seven pale rectangles on the fridge door. You\'ll fill them again.'],
};
