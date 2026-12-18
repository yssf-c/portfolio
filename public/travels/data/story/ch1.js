// ═══════════════════════════════════════════════
// CHAPTER 1 · THE PACIFIC CROSSING — every line.
// Lines are 'SPEAKER: text' (no speaker = narrator).
// Chapter logic: js/story/ch1.js
// ═══════════════════════════════════════════════

export const CH1_TEXT = {
  // ── Arrival: Vancouver baggage claim ──
  arrive: [
    'CREW: Youssef! Finally. Bad news: not one of our surfboards came off the plane.',
    'Two baggage handlers in hi-vis vests block Carousel 2. A goose in a lanyard guards a cart.',
    'DEE: Now boarding: none of your luggage.',
    'LAY: Please proceed to Carousel Zero. Indefinitely.',
    'CARRY-ON: HONK.',
    'DEE: Per policy, oversized boards have been... redistributed. For safety.',
    'LAY: Technically they cleared oversized. I just leaned on the scale until they didn\'t.',
    'LAY: One\'s at Granville Market, one\'s at the Nanaimo ferry, one\'s in Victoria.',
    'DEE: Lay! You don\'t read the manifest out loud!',
  ],
  auditWon: [
    'DEE: Gate change! Run for Terminal B!',
    'LAY: We don\'t even HAVE a Terminal B!',
    'CARRY-ON: *nudges lanyard with its beak, waddles out without hurrying*',
    'You check your camera strap. Item 47, the spare lens cap, is gone.',
    'CREW: Forget the cap. Help us get the boards back. We\'ll meet you at Cox Bay.',
  ],
  auditLost: ['DEE: Audit complete. You failed. Please re-queue at Carousel 2.'],
  auditAgain: 'DEE: Back for a second audit? Carousel 2 is OPEN. Briefly.',
  auditChoices: ['AUDIT THEM', 'NOT YET'],
  crewHint: ['CREW: Granville Market, the Nanaimo ferry, Victoria. Then Cox Bay. Go!'],
  crewReady: ['CREW: All three boards. Now we just have to get past the Locals.'],
  crewBoards: (n) => `CREW: ${n} of 3 boards. Keep going. We'll wax them at Cox Bay.`,

  // ── The three boards ──
  board1: ['VENDOR: Your board? Two guys in vests tried to swap it for a salmon pie.', 'VENDOR: I said no. It\'s behind the stall. Take it.'],
  board2: ['A surfboard rides Carousel 1 alone, wearing a FRAGILE sticker like a medal.', 'You lift it off on the second lap.'],
  board3: ['A harbour seal is asleep on the third board. It rolls off with a long sigh.'],
  boardGot: (n) => `Surfboard ${n}/3 recovered.`,
  boardsAll: ['All three boards. The crew\'s at Cox Bay, past Cathedral Grove on the Pacific Rim Hwy.'],
  vendorAfter: ['VENDOR: Salmon pie, though. Final offer.'],
  sealAfter: ['The seal opens one eye, decides you are not fish, and goes back to sleep.'],
  ferryAfter: ['Carousel 1 turns, empty. The FRAGILE sticker stayed behind.'],

  // ── Stanley Park seawall ──
  seawallSign: 'STANLEY PARK SEAWALL - Mind the bikes. Mind the goose. Lap it before sunset.',
  seawallAsk: 'Run the seawall lap?',
  seawallChoices: ['RUN THE LAP', 'NOT NOW'],
  seawallMood: ['Rain mist off the inlet, wet cedar, and mountains half-erased in cloud.', 'Somewhere behind you a bike bell starts ringing, and keeps ringing.'],
  seawallDone: ['Lap done before dusk. The VANCOUVER magnet is yours.'],
  seawallAgain: ['The seawall is yours now. Joggers nod as they pass.'],
  seawallMiss: ['The sun gets to the water first. Breathe. Run it again.'],

  // ── Keeper 1: the Bar Judge (Nanaimo) ──
  trailSign: 'NANAIMO TASTING TRAIL - Three bakeries. Three clues. Rank them cleanly.',
  judgeIntro: ['BAR JUDGE: You do not taste before you rank. Three bakeries. Three clue cards. Begin.'],
  judgeRight: ['BAR JUDGE: Base crumb firm, custard level, dark glaze crisp. Correct.'],
  judgeFight: ['BAR JUDGE: A palate. Fine. Now let\'s see you get through a heavy custard layer.'],
  judgeWon: ['BAR JUDGE: Nine and a half. Not a crumb out of place. Still not a ten.', 'BAR JUDGE: The NANAIMO stamp and magnet. Don\'t let it go to your head.'],
  stomach: ['Second Stomach unlocked. Snacks now heal 25% more.'],
  judgeLater: ['BAR JUDGE: Still nine and a half. Nobody gets a ten. Nobody.'],
  judgeRetry: 'BAR JUDGE: The tasting continues. Ready?',
  judgeRetryChoices: ['TASTE AGAIN', 'NOT YET'],

  // ── Cathedral Grove ──
  groveSign: 'CATHEDRAL GROVE - Old growth. Stay on the trail. Mind your zippers.',
  grove: [
    'Trunks wider than houses. Fog drops visibility to three paces.',
    'Somewhere up there, the tops of these trees are having a sunnier day.',
  ],
  raccoon: ['Something tugs your backpack. A raccoon bolts into the ferns with your granola wrapper.'],

  // ── Cox Bay: the Locals ──
  localsSign: 'LOCALS ONLY. Hand-painted on driftwood. Repainted every spring.',
  needBoards: ['LOCAL 1: No board, no paddle-out. Go find yours, sneakers.'],
  local1: ['LOCAL 1: Clean sneakers. Mainland. Three tests before you paddle past this line.', 'LOCAL 1: First: wax the deck in even circles. No blobs.'],
  local1Pass: ['LOCAL 1: Smooth coat. Fine. Don\'t get excited. Go talk to the lookout.'],
  local1After: ['LOCAL 1: Coat\'s still smooth. Stop admiring it.'],
  local1Retry: ['LOCAL 1: Blobs. Scrape it off. Again.'],
  local2Wait: ['LOCAL 2: Wax first. Then we talk.'],
  local2: ['LOCAL 2: Second: watch the sets. Step to the sandbar between breaks.'],
  local2Pass: ['LOCAL 2: You actually waited for the lull. Respect.'],
  local2After: ['LOCAL 2: Sets roll in threes. You know that now. Half the mainland never does.'],
  local2Retry: ['LOCAL 2: Washed back in. Watch the water, not me.'],
  local3Wait: ['LOCAL 3: One test at a time. Nobody here is in a hurry.'],
  local3Ask: 'LOCAL 3: Last one. Eleven-degree water, no wetsuit. Still want in?',
  local3Choices: ['JUMP IN', 'MAYBE NOT'],
  local3No: ['LOCAL 3: Thought so. The water will still be here.'],
  splash: ['SPLASH. Eleven-degree Pacific. Your soul leaves your body and comes back annoyed.'],
  plungeHp: (n) => `The cold takes ${n} HP.`,
  local3Pass: ['LOCAL 3: Teeth chattering, still standing. Go see the Tide Warden on the bar.'],
  local3After: ['LOCAL 3: The bar. Go. She\'s waiting.'],
  paddleAsk: 'Paddle out to the sandbar?',
  paddleChoices: ['PADDLE OUT', 'NOT YET'],
  paddle: ['You wait for the lull, then paddle out to the sandbar.'],

  // ── Keeper 2: the Tide Warden on the sandbar ──
  warden: ['TIDE WARDEN: You waited out the big set instead of sprinting into the foam.', 'TIDE WARDEN: The Locals won\'t say it out loud, so I will. Good eye.'],
  wardenAsk: 'TIDE WARDEN: Ready?',
  wardenChoices: ['READY', 'PADDLE BACK'],
  wardenBack: ['You paddle back to the beach. The bar will still be here.'],
  wardenWon: ['TIDE WARDEN: The SWELL STAMP\'s yours. Shallow water is yours too, any time.'],
  wardenAfter: ['TIDE WARDEN: Fire\'s going up the beach. Go on. You can stay.'],

  // ── Memory: the Cox Bay bonfire ──
  bonfireCall: ['CREW: Youssef! Fire\'s lit! Down the beach, by the rocks!'],
  bonfire: [
    'Night comes down over Cox Bay. More stars than Ottawa has ever shown you.',
    'CREW: Marshmallows burnt. Hands numb. Best trip yet.',
  ],
  locals: ['The three Locals walk up out of the dark, drop an armful of dry driftwood, and sit.'],
  wardenFire: ['TIDE WARDEN: Keep the fire low when the wind turns.'],
  camera: ['Nobody mentions the sign. You raise your camera.'],
  bonfireAfter: ['The fire pops. Somebody is still telling the plunge story, louder each time.'],

  // ── The way home ──
  homeAsk: 'CREW: Flight home leaves tonight. Or... somebody could take the long way.',
  homeChoices: ['FLY HOME', 'WALK ROUTE 1'],
  walkHome: ['CREW: Through the Rockies? On foot? ...Send pictures. Route 1 starts east of Vancouver.'],
  flyHome: ['CREW: Window seat. You earned it. Ace will be furious.'],
  rockiesSign: 'ROUTE 1 - ROCKY MOUNTAIN PASS. Lake Louise ahead. Watch for goats.',
  crewHome: ['CREW: Ottawa\'s east. Way east. Route 1 starts at Vancouver.'],
};

/** HUD steps. */
export const CH1_STEPS = {
  audit: 'Get the boards back from Dee & Lay',
  boards: (n) => `Find the three surfboards (${n}/3)`,
  seawall: 'Lap the Stanley Park seawall',
  bar_judge: 'Pass the Nanaimo tasting trail',
  grove: 'Drive through Cathedral Grove',
  locals: (n) => `Pass the Locals' three tests (${n}/3)`,
  warden: 'Paddle out to the Tide Warden',
  bonfire: 'Join the crew at the bonfire',
  home: 'Head home to Ottawa',
};
