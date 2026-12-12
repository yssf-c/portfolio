// ═══════════════════════════════════════════════
// INTERLUDE · DELAYED — and the FRONTIER (what the
// player sees while Chapter 2 isn't built yet).
// Chapter logic: js/story/int1.js, js/story/frontier.js
// ═══════════════════════════════════════════════

export const INT1_TEXT = {
  home: ['Home. The house smells like nobody has been in it for a week.'],
  fridge: ['Vancouver, Nanaimo, Tofino. Three magnets snap onto the fridge with a clack.'],
  fridgeHint: ['The fridge first. You have magnets to put up.'],
  walkedIn: ['Ottawa. Your legs have opinions about Route 1.'],

  market: [
    'DEE: Now boarding: your own living room.',
    'LAY: Please fold your tray table and stay home. Free brochure!',
    'CARRY-ON: HONK.',
  ],
  flyer: ['STAYCATION FLYER: "Why go anywhere? Everywhere is DELAYED." There is a goose footprint on it.'],
  marketGone: ['They scatter flyers and run for the terminal.'],

  terminal: ['Red tape criss-crosses the terminal doors. Every line on the board reads DELAYED.'],
  screenOn: ['The big departure screen flickers on. A stern officer fills the frame.'],
  screen: [
    'LT. FINAL CALL: Attention passengers. There are no passengers.',
    'LT. FINAL CALL: All flights are held for your comfort. Cancelled at the door is kinder.',
  ],
  still: ['Beside you, Prof. Atlas goes completely still for one second.'],
  atlas: ['PROF. ATLAS: ...hm. Nonsense. Nobody stays home forever.'],
  lab: [
    'LAB MATE: Hey! Look at how they wrapped the red tape around the terminal.',
    'LAB MATE: It\'s a flow network. Find the bottleneck edge - snip there and it all drops.',
  ],
  minCut: ['You learned MIN-CUT! Red tape anywhere can now be severed.'],
  fly: [
    'PROF. ATLAS: Splendid! And since the boards are back up, take this.',
    'Prof. Atlas handed over FLY! Reach any town you have walked into.',
    'PROF. ATLAS: Next road runs east by car. Your friends are already honking outside.',
  ],
  tapeRetry: 'LAB MATE: Want another look at the network?',
  tapeChoices: ['SNIP THE TAPE', 'LATER'],
  atlasWait: ['PROF. ATLAS: The terminal, YOUSSEF. Something is wrong with the boards.'],
  labWait: ['LAB MATE: Come look at this tape. It\'s beautiful. In a terrible way.'],
};

export const INT1_STEPS = {
  fridge: 'Put the magnets on the fridge',
  market: 'Something is going on at ByWard Market',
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
    'CREW: Till then? Fly back to Tofino. Lap the seawall. Bother Ace in Toronto. We\'ll honk.',
  ],
  crewAgain: ['CREW: Still loading. Track four is non-negotiable, by the way.'],
  atlas: ['PROF. ATLAS: The road east will open. It always does. Go see the places you\'ve already been while you wait.'],
  lab: ['LAB MATE: Q.E.D. when you\'re back. Bring croissants.'],
  sealed: 'The road east is still closed. The crew is loading the car.',
};
