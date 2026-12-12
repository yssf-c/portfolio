// ═══════════════════════════════════════════════
// CHAPTER 1 · THE PACIFIC CROSSING — every line.
// Lines are 'SPEAKER: text' (no speaker = narrator).
// Chapter logic: js/story/ch1.js
// ═══════════════════════════════════════════════

export const CH1_TEXT = {
  // ── Arrival: Vancouver baggage claim ──
  arrive: [
    'CREW: Youssef! Finally! Bad news - none of our surfboards came off the plane.',
    'Two baggage handlers in hi-vis vests block Carousel 2. A goose guards a cart.',
    'DEE: Now boarding: none of your luggage.',
    'LAY: Please proceed to Carousel Zero. Indefinitely.',
    'CARRY-ON: HONK.',
    'DEE: Per policy, oversized boards have been... redistributed for safety.',
    'LAY: One\'s at Granville Market, one\'s at the Nanaimo ferry, one\'s in Victoria!',
    'DEE: Lay! You don\'t read the manifest out loud!',
  ],
  auditWon: [
    'DEE: Gate change! Run for Terminal B!',
    'LAY: We don\'t even HAVE a Terminal B!',
    'CARRY-ON: *taps lanyard, waddles calmly behind them*',
    'You check your camera strap. Item 47, the spare lens cap, is gone.',
    'CREW: Forget the cap - help us grab those three boards! Meet you at Cox Bay.',
  ],
  auditLost: ['DEE: Audit complete. You failed it. Please re-queue at Carousel 2.'],
  auditAgain: 'DEE: Back for a second audit? Carousel 2 is OPEN.',
  auditChoices: ['AUDIT THEM', 'NOT YET'],
  crewHint: ['CREW: Granville Market, the Nanaimo ferry, and Victoria. Then Cox Bay. Go go go!'],
  crewReady: ['CREW: Boards are here! Now get past the Locals.'],
  crewBoards: (n) => `CREW: ${n} of 3 boards! Keep going - we'll wax them at Cox Bay.`,

  // ── The three boards ──
  board1: ['VENDOR: Your board? Two guys in vests tried to trade it for a salmon pie.', 'VENDOR: I said no. It\'s behind the stall. Take it.'],
  board2: ['A surfboard circles Carousel 1 alone, wearing a "FRAGILE" sticker.', 'You lift it off on the second lap.'],
  board3: ['A harbour seal snores on the third board. It rolls off with a sigh.'],
  boardGot: (n) => `SURFBOARD ${n}/3 recovered!`,
  boardsAll: ['All three boards. The crew will be at Cox Bay, past Cathedral Grove on the Pacific Rim Highway.'],
  vendorAfter: ['VENDOR: Salmon pie, though. You sure?'],
  sealAfter: ['The seal opens one eye, decides you are not fish, and goes back to sleep.'],
  ferryAfter: ['Carousel 1 turns, empty. The FRAGILE sticker stayed behind.'],

  // ── Stanley Park seawall ──
  seawallSign: 'STANLEY PARK SEAWALL - Lap the loop before sunset!',
  seawallAsk: 'Run the seawall lap?',
  seawallChoices: ['RUN THE LAP', 'NOT NOW'],
  seawallMood: ['Rain mist, cedar smell, mountains on one side and ocean on the other.'],
  seawallDone: ['Lap complete before dusk! You earned the VANCOUVER magnet.'],
  seawallAgain: ['The seawall is yours. The joggers wave as they pass.'],
  seawallMiss: ['The sun touches the water first. Catch your breath and run it again.'],

  // ── Keeper 1: the Bar Judge (Nanaimo) ──
  trailSign: 'NANAIMO TASTING TRAIL - Three bakeries. Three clues. Rank them cleanly.',
  judgeIntro: ['BAR JUDGE: Before you taste anything, you rank. Three bakeries. Three clue cards. Go.'],
  judgeRight: ['BAR JUDGE: Base crumb firm, custard level, dark glaze crisp. Correct.'],
  judgeFight: ['BAR JUDGE: Good palate. Let\'s see if you handle a heavy custard layer.'],
  judgeWon: ['BAR JUDGE: 9.5 out of 10. Clean finish. Take the NANAIMO stamp and magnet.'],
  stomach: ['Second Stomach unlocked! Snacks now heal 25% more.'],
  judgeLater: ['BAR JUDGE: Still 9.5. Nobody gets a ten.'],
  judgeRetry: 'BAR JUDGE: The tasting continues. Ready?',
  judgeRetryChoices: ['TASTE AGAIN', 'NOT YET'],

  // ── Cathedral Grove ──
  groveSign: 'CATHEDRAL GROVE - Old-growth cedars. Mind the fog and your zippers.',
  grove: [
    'Trunks wider than houses. Fog drops visibility to three paces.',
  ],
  raccoon: ['Something tugs your backpack. A raccoon bolts into the ferns with a granola wrapper.'],

  // ── Cox Bay: the Locals ──
  localsSign: 'LOCALS ONLY. (Hand-painted on driftwood.)',
  needBoards: ['LOCAL 1: No board, no paddle-out. Go find yours first, tourist.'],
  local1: ['LOCAL 1: Tourist? Three tests before you paddle past this line.', 'LOCAL 1: First: wax the deck in even circles. No blobs.'],
  local1Pass: ['LOCAL 1: Smooth coat. Fine. Go talk to the lookout.'],
  local1After: ['LOCAL 1: Coat\'s still smooth. Go on.'],
  local1Retry: ['LOCAL 1: Blobs. Scrape it off and do it again.'],
  local2Wait: ['LOCAL 2: Wax first. Then talk to me.'],
  local2: ['LOCAL 2: Second: watch the sets. Step to the sandbar between breaks.'],
  local2Pass: ['LOCAL 2: You actually waited for the lull. Respect.'],
  local2After: ['LOCAL 2: Sets are rolling in threes. You know that now.'],
  local2Retry: ['LOCAL 2: Washed back in. Watch the water, not me.'],
  local3Wait: ['LOCAL 3: One test at a time.'],
  local3Ask: 'LOCAL 3: Last one. Eleven-degree water. No wetsuit. Still want in?',
  local3Choices: ['JUMP IN', 'MAYBE NOT'],
  local3No: ['LOCAL 3: Thought so. Come back when you\'re brave.'],
  splash: ['SPLASH! 11C Pacific water. Your soul briefly leaves your body.'],
  plungeHp: (n) => `The cold takes ${n} HP.`,
  local3Pass: ['LOCAL 3: Teeth chattering, still standing. Go see Tide Warden on the bar.'],
  local3After: ['LOCAL 3: The bar. Go. She\'s waiting.'],
  paddleAsk: 'Paddle out to the sandbar?',
  paddleChoices: ['PADDLE OUT', 'NOT YET'],
  paddle: ['You time the lull and paddle out to the sandbar.'],

  // ── Keeper 2: the Tide Warden on the sandbar ──
  warden: ['TIDE WARDEN: Three tests. You passed all of them. The Locals don\'t say that out loud.'],
  wardenAsk: 'TIDE WARDEN: Ready?',
  wardenChoices: ['READY', 'PADDLE BACK'],
  wardenBack: ['You paddle back to the beach. The bar will still be here.'],
  wardenWon: ['TIDE WARDEN: SWELL STAMP\'s yours. Surf shallow water any time you like.'],
  wardenAfter: ['TIDE WARDEN: Fire\'s going up the beach. Go on. You earned it.'],

  // ── Memory: the Cox Bay bonfire ──
  bonfireCall: ['CREW: YOUSSEF! Bonfire! Down the beach, by the rocks!'],
  bonfire: [
    'Night settles over Cox Bay. More stars than Ottawa has ever seen.',
    'CREW: Marshmallows are burnt. Hands are numb. Best trip yet.',
  ],
  locals: ['The three Locals walk up out of the dark, drop an armful of dry driftwood, and sit.'],
  wardenFire: ['TIDE WARDEN: Keep the fire low when the wind turns.'],
  camera: ['Nobody mentions the sign. You raise your camera.'],
  bonfireAfter: ['The fire pops. Somebody is still telling the plunge story.'],

  // ── The way home ──
  homeAsk: 'CREW: Flight home leaves tonight. Or... somebody could take the long way.',
  homeChoices: ['FLY HOME', 'WALK ROUTE 1'],
  walkHome: ['CREW: Through the Rockies? On foot? ...Send us pictures. Route 1 starts east of Vancouver.'],
  flyHome: ['CREW: Window seat. You earned it.'],
  rockiesSign: 'ROUTE 1 - ROCKY MOUNTAIN PASS. Lake Louise ahead. Watch for goats.',
  crewHome: ['CREW: Ottawa\'s east. Way east. Route 1 starts at Vancouver.'],
};

/** HUD steps. */
export const CH1_STEPS = {
  audit: 'Get the boards back from Dee & Lay',
  boards: (n) => `Find the three surfboards (${n}/3)`,
  seawall: 'Lap the Stanley Park seawall',
  bar_judge: 'Pass the Nanaimo tasting trail',
  grove: 'Take the Pacific Rim Hwy through Cathedral Grove',
  locals: (n) => `Pass the Locals' three tests (${n}/3)`,
  warden: 'Paddle out to the Tide Warden',
  bonfire: 'Join the crew at the Cox Bay bonfire',
  home: 'Head home to Ottawa',
};
