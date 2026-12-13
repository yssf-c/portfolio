// ═══════════════════════════════════════════════
// INTERLUDE · DELAYED — and the FRONTIER (what the
// player sees while Chapter 2 isn't built yet).
// Chapter logic: js/story/int1.js, js/story/frontier.js
// ═══════════════════════════════════════════════

export const INT1_TEXT = {
  home: ['Home. The air inside has been standing still for a week.'],
  fridge: ['Vancouver. Nanaimo. Tofino. Each magnet pulls the last inch out of your fingers. Clack.', 'One short row, top left. The rest of the door is still white.'],
  fridgeHint: ['Fridge first. Three magnets are still in your pocket.'],
  walkedIn: ['Ottawa. Your legs have opinions about Route 1.'],

  market: [
    'DEE: Now boarding: your own living room.',
    'LAY: Please fold your tray table and stay home. Free brochure.',
    'CARRY-ON: HONK.',
  ],
  flyer: ['STAYCATION FLYER: "Why go anywhere? Everywhere is DELAYED." One goose footprint, dead centre.'],
  marketGone: ['They scatter flyers and jog for the terminal. The goose does not jog.'],

  terminal: ['Red tape criss-crosses the terminal doors. Every line on the board reads DELAYED.'],
  screenOn: ['The big departure screen flickers. A uniform with a stopwatch fills the frame.'],
  screen: [
    'LT. FINAL CALL: Attention passengers. There are no passengers.',
    'LT. FINAL CALL: All flights are held for your comfort. Home is the safest itinerary.',
  ],
  still: ['Beside you, Prof. Atlas goes completely still for one second.'],
  atlas: ['PROF. ATLAS: ...hm. Nonsense. Nobody stays home forever.'],
  lab: [
    'LAB MATE: Hey! Look at how they wrapped the red tape around the terminal.',
    'LAB MATE: It\'s a flow network. Find the bottleneck edge - snip there and it all drops.',
  ],
  minCut: ['You learned MIN-CUT. Red tape anywhere can now be cut.'],
  fly: [
    'PROF. ATLAS: Splendid. And now the boards are back up, take this.',
    'Prof. Atlas hands over FLY. Any town you\'ve walked into is one hop away.',
    'PROF. ATLAS: The next road runs east, by car. The east half of my map is embarrassingly blank.',
    'PROF. ATLAS: Also, your friends are outside. Honking.',
  ],
  tapeRetry: 'LAB MATE: Want another look at the network?',
  tapeChoices: ['SNIP THE TAPE', 'LATER'],
  atlasWait: ['PROF. ATLAS: The terminal, YOUSSEF. Something is wrong with the boards.'],
  labWait: ['LAB MATE: Saw your fridge photo. Spacing\'s uneven. Anyway, come look at this tape.'],
};

export const INT1_STEPS = {
  fridge: 'Put the magnets on the fridge',
  market: 'Something\'s up at ByWard Market',
  terminal: 'Check the Ottawa Air Terminal',
  tape: 'Cut the red tape with Lab Mate',
};

// ── The frontier: Chapter 2 hasn't been built yet ──
export const FRONTIER_TEXT = {
  tracker: {
    title: 'CHAPTER 2 · THE ATLANTIC ROAD',
    text: 'The crew is still packing the car. Explore, fly anywhere you\'ve been.',
  },
  crew: [
    'CREW: Car\'s loaded. Mostly. Somebody packed four coolers and no maps.',
    'CREW: The road east isn\'t open yet - we roll out the moment it is.',
    'CREW: Till then? Fly to Tofino. Lap the seawall. Ace says he\'s on the CN Tower. Outside it.',
  ],
  crewAgain: ['CREW: Still loading. Track four is non-negotiable, by the way.'],
  atlas: ['PROF. ATLAS: The road east always opens. Until then, revisit the roads you know.'],
  lab: ['LAB MATE: Q.E.D. when you\'re back. Bring croissants.'],
  sealed: 'The road east is still closed. The crew is loading the car.',
};
