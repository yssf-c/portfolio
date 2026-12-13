// ═══════════════════════════════════════════════
// CHAPTER 2 · THE ATLANTIC ROAD — every line.
// Lines are 'SPEAKER: text' (no speaker = narrator).
// Editor's script (neon-script-notes) lines are verbatim;
// lines marked "new" fill the gaps between its beats.
// Chapter logic: js/story/ch2.js
// ═══════════════════════════════════════════════

export const CH2_TEXT = {
  // ── The car (Ottawa driveway → Montréal) ──
  carIntro: ['Car loaded. Mostly. Five friends, four coolers, zero maps.'],
  vote: 'CREW: Five friends, one car, one playlist on repeat. Vote to skip?',
  voteChoices: ['SKIP IT', 'KEEP IT'],
  voteSkip: ['CREW: Motion denied. Track four stays. Track four always stays.'],
  voteKeep: ['CREW: Unanimous, then. Track four stays.', 'CREW: Wait. You voted to KEEP it? Who are you?'],
  drive: 'DRIVING TO MONTRÉAL…',
  arriveMontreal: [
    'Montréal. Maple leaves skate down the canal like they have somewhere to be.',
    'CREW: Bagels first. Then Québec. Then the ocean. Then, apparently, more bagels.',
  ],
  crewWait: ['CREW: Car\'s parked by the basilica. Bring the bagels warm or don\'t come back.'],

  // ── Montréal: warm bagels over three bridges ──
  baker: ['BAGEL BAKER: Salut, Youssef! Sesame, out of the wood oven. Get them there warm.', 'BAGEL BAKER: Cold bagel, wasted metro ticket. That\'s the rule.'],
  bagelsRule: ['Cross all three Lachine Canal bridges before the bagels cool.'],
  bagelsWon: ['Still steaming. The MONTRÉAL magnet is yours.'],
  bagelsRun: {
    title: 'WARM BAGELS',
    info: (n, total) => `BRIDGES ${n}/${total}`,
    checkpoint: (n, total) => `Bridge ${n} of ${total}!`,
    timeout: ['The bag stops steaming. The baker sighs and slides a fresh one across the counter.'],
    caught: ['You lose your line on the bridge. By the time you find it, the bagels are cold.'],
    hint: ['BAGEL BAKER: Over a bridge, back over the next, over the last. Zig-zag, mon ami.'],
    skipAsk: 'BAGEL BAKER: Want me to run them over in the van?',
    retry: 'RUN AGAIN',
    skip: 'TAKE THE VAN',
    skipLines: ['BAGEL BAKER: Hop in. Nobody needs to know.'],
  },
  bagelsAgain: 'BAGEL BAKER: Fresh batch is out. Ready to run?',
  bagelsChoices: ['RUN THEM OVER', 'NOT YET'],
  crewBagels: ['CREW: Warm! Still warm! You are forgiven for everything.', 'CREW: Hide two in the glovebox. They don\'t make it to Drummondville otherwise.', 'CREW: Québec next. Up the river, through the old gate.'],

  // ── Québec City ──
  local: ['LOCAL: Don\'t pay him. Knock on three doors, learn three greetings, walk right in.'],
  door1: ['RESIDENT: Bonjour! Always start with bonjour.'],
  door2: ['RESIDENT: Bonjour! Then "S\'il vous plaît", with a smile.'],
  door3: ['RESIDENT: Bonjour! And "Merci bien" closes any deal.'],
  doorAgain: ['RESIDENT: Bonjour encore. You know the words now.'],
  doorOrder: ['Nobody answers yet. Talk to the local by the gate first.'],
  tout: ['GATE TOUT: Official detour map! Twenty bucks. Nobody gets past the rampart without one.'],
  toutWait: ['GATE TOUT: Map or no gate, pal.', 'A local by the road shakes their head at you. Talk to them first.'],
  toutDoors: (n) => [`GATE TOUT: Still no map? Still no gate. (${n} of 3 greetings learned.)`],
  toutTry: 'GATE TOUT: So? You want through, or you want a map?',
  toutChoices: ['TALK TO HIM', 'NOT YET'],
  toutBackDoor: ['GATE TOUT: Hey! Nobody sneaks in the back way. Out you go. Through MY gate.'],
  gateWon: ['GATE TOUT: Wait. You actually talk to people here? ...Fine. Go through.'],
  quebecMagnet: ['Behind the stone walls: the QUÉBEC CITY magnet.'],
  crewQuebec: ['CREW: Now east. Moncton, then the ocean. Car\'s on the Maritime Road.'],

  // ── The lying detour signs (Route 8) ──
  notYet: ['CREW: Québec first. We promised the old walls a visit.'],
  detourSign: ['SIGN: SCENIC SHORTCUT -> BEST LOBSTER ROLLS (ONLY $40!)'],
  detourMoose: ['CREW: Wait. Didn\'t we pass that exact moose statue twenty minutes ago?'],
  detourLab: ['LAB MATE (TEXT): It\'s a cycle. Find the edge that isn\'t on it.'],
  detourWon: ['The overgrown lane spits the car out onto clean asphalt. MONCTON 12 KM.'],
  detourLater: ['CREW: Fine. We\'ll sit here and stare at the moose. It stares back.'],
  wreckerChart: ['Taped to the last sign: a Wrecker\'s chart. A seabed cave at Hopewell Rocks, circled twice.'],

  // ── Keeper 3: the Magnetist, Magnetic Hill ──
  hillInfo: ['Magnetic Hill: park in neutral and your car rolls UPHILL. Physics is on holiday.'],
  hillEnter: ['LAB MATE (HINT): Controls are inverted here. Push opposite where you want to step.'],
  hillGravel: ['The gravel shifts. The hill pulls you all the way back down. Funny hill.'],
  hillHint: ['LAB MATE (HINT): Stay on the grey road. Pressing down climbs. Left goes right.'],
  hillSkipAsk: 'CREW: Want a tow up the hill? We brought rope. Why did we bring rope?',
  hillSkipChoices: ['ONE MORE TRY', 'TAKE THE TOW'],
  hillTow: ['The crew hauls you up the hill on a tow rope. Very dignified.'],
  hillLater: ['The hill can wait. It isn\'t going anywhere. Probably.'],
  magnetist: ['MAGNETIST: Neutral gear, hands off the wheel. If your brain complains, ignore it.', 'MAGNETIST: Everything here pulls the wrong way, if you let it.'],
  magnetistWon: ['Dowse unlocked. Your passport hums near hidden things.'],
  magnetistWarn: [
    'MAGNETIST: A warning, traveller. A man in linen came through, buying every magnet rack.',
    'MAGNETIST: A magnet pulls you back to a place. Collect enough and you hold every route.',
    'MAGNETIST: Someone wants every route on one shelf. Go see Aya. Her kettle\'s on.',
  ],
  magnetistAgain: ['MAGNETIST: Go see Aya. And keep your compass where I can\'t borrow it.'],
  magnetistBeforeDetour: ['The doors are locked. The crew is still stuck behind a moose somewhere.'],

  // ── Aya (Moncton) ──
  ayaKeep: [
    'AYA: Youssef! Five friends, one car, and somehow everyone\'s still talking!',
  ],
  ayaNew: [
    'AYA: You drove all the way out and brought me no bagels? Bold. Sit down anyway.',
    'AYA: Hopewell Rocks is south of here. Tide\'s out. You\'ve got a few hours on the ocean floor.',
  ],
  ayaHeal: ['Tea, a biscuit, a long sit. Aya refills your mug before you notice it\'s empty.'],
  ayaAgain: ['AYA: The tide waits for nobody. Hopewell is just south. Text me when you\'re dry.'],
  ayaBeforeHill: ['AYA: Youssef! Five friends, one car, and somehow everyone\'s still talking!', 'AYA: Go roll up Magnetic Hill first. I\'ll put the kettle on.'],

  // ── Hopewell Rocks: the tide cave ──
  stairsEarly: ['The tide is still in. Water slaps the bottom step. Come back after Moncton.'],
  stairsDown: ['A Wrecker\'s chart marks a cave on the seabed. The tide is already climbing.'],
  caveInside: ['Inside: stacked suitcases, lost cameras, and orange cones everywhere.'],
  caveWreckers: [
    'DEE: Now boarding: a scenic four-hour detour.',
    'LAY: Please mind the rising tide and our cones. Wait. My boots are wet.',
    'CARRY-ON: HONK.',
  ],
  caveAgain: 'DEE: Back for more? The tide isn\'t getting any lower.',
  caveChoices: ['FIGHT', 'NOT YET'],
  caveWon: ['LAY: Carry-On already swam out without us!', 'Water pours in across the seabed. Run for the stairs.'],
  tideRun: {
    title: 'THE FUNDY TIDE',
    info: () => 'RUN FOR THE STAIRS',
    timeout: ['You waited one gap too long. The bay closes it, and pushes you back to the cave mouth.'],
    caught: ['A wave of cold Fundy water takes your feet out from under you. Back to the cave mouth.'],
    hint: ['LAB MATE (TEXT): Gaps alternate sides. Commit to each gap early. The water won\'t wait.'],
    skipAsk: 'CREW: We can see you from the cliff! Grab the rope?',
    retry: 'RUN AGAIN',
    skip: 'GRAB THE ROPE',
    skipLines: ['The crew hauls you up the cliff, dripping and laughing.'],
  },
  tideBack: ['The tide is coming back in. The water is already at the cave mouth. Run.'],
  tideWon: ['You grab the Wreckers\' manifest and sprint up the red rocks. The MONCTON magnet is yours.'],
  caveCalm: ['The sea has the cave now. Gulls are judging you from the stacks.'],
  tideDry: ['You sit on the top stair, soaked, a towel from the rail round your shoulders. HP restored.'],

  // ── Halifax in fog: Old Lantern ──
  halifaxFog: ['Halifax. Harbour fog so thick you can taste the salt. Out past the pier, two lights blink.'],
  fogHint: ['LAB MATE (HINT): Wait for the Citadel noon gun. It clears the fog for one beat.'],
  noonGun: ['BOOM. The noon gun cracks the fog open. The second lantern sits on bare rocks.'],
  lighthouseEarly: ['The lighthouse door is open, but which light is real? Wait for the noon gun first.'],
  lighthouseClimb: ['You climb the spiral stairs. The great lamp turns on its gears. You take the handle.'],
  beamGuide: ['Sweep the beam left and right (or tap to aim). Press the A button when it hits someone.'],
  beam: {
    title: 'THE REAL LIGHT',
    info: 'SWEEP THE PIER',
    nothing: 'Just fog.',
    timeout: ['The lamp gutters. Oil\'s gone. You top it up and start again.'],
    decoy: {
      cone: ['A Wreckers\' cone. It does not blink. It is a cone.'],
      lantern: ['The false lantern on its rocks. Light on light, nobody home.'],
      trap: ['A lobster trap. Forty dollars, probably.'],
      default: ['Nothing there but fog.'],
    },
    hint: ['LAB MATE (TEXT): Someone hiding blinks when the light hits them. Watch the pier, past the turnstile.'],
    skipAsk: 'GALE CAPTAIN (FROM BELOW): Want me to fire a flare over the pier?',
    retry: 'KEEP LOOKING',
    skip: 'FIRE THE FLARE',
    skipLines: ['A red flare arcs over the harbour and lands at the end of the pier. Someone yelps.'],
  },
  beamWon: ['You swing the real beam across the pier. A figure in a hood blinks.', 'Past the end of the pier, someone else is standing very still. Then they aren\'t.'],
  lantern: [
    'OLD LANTERN: Hold on, now. I was only guiding folk to a lovely forty-dollar roll.',
    'OLD LANTERN: Fog belongs to them that know the buoys. That\'s all. Hospitality.',
  ],
  lanternAgain: 'OLD LANTERN: Back for another detour, friend?',
  lanternChoices: ['FIGHT', 'NOT YET'],
  fogLifts: ['The fog peels off the harbour like a lid. The gulls immediately complain.'],
  fogChowder: ['A harbour cook hands you a paper cup of chowder "for the lighthouse hero". HP restored.'],

  // ── Keeper 4: the Gale Captain ──
  galeEarly: ['GALE CAPTAIN: Fog\'s too thick for a duel. Somebody\'s playing with the lights. Find them.'],
  gale: ['GALE CAPTAIN: You flushed out Old Lantern before I did? Fair enough. Show me your footing.'],
  galeTide: ['GALE CAPTAIN: Been to Hopewell yet? Fundy moves the whole bay twice a day. Go see it first.'],
  galeStamp: ['GALE CAPTAIN: The ATLANTIC STAMP\'s yours. That\'s your ferry pass to Lisbon.'],
  galeAgain: 'GALE CAPTAIN: Ready for the Atlantic?',
  galeChoices: ['DUEL', 'NOT YET'],

  // ── Memory: Halifax surf ──
  surf: [
    'The fog lifts. The Gale Captain slides a battered board across the sand.',
    'GALE CAPTAIN: Three tries. Don\'t look at your feet.',
  ],
  surfPaddle: 'The set is rolling in.',
  surfChoices: ['PADDLE', 'PADDLE HARDER', 'POP UP'],
  surfRide: ['Wipeout one. Wipeout two. On three, you pop up and ride it all the way in.'],
  surfMagnet: ['You paddle straight back out for a second session. The HALIFAX magnet is yours.'],

  // ── The drive home ──
  driveHome: 'CREW: Eight hours back to Ottawa. Gas station stop. You\'re buying.',
  snackChoices: ['DILL PICKLE CHIPS', 'MAPLE COOKIES', 'GAS-STATION HOT DOG'],
  snack: [
    ['CREW: Correct. You keep the aux cord until Québec.'],
    ['CREW: Gone in ten minutes. Worth every crumb.'],
    ['CREW: Bold. All windows down for the next hundred kilometres.'],
  ],
  driveOttawa: 'DRIVING HOME TO OTTAWA…',

  // ── Misc ──
  ferryClosed: ['FERRY CAPTAIN: The Lisbon run\'s laid up for now, friend. Come back with a ticket east.'],
  crewRoad: ['CREW: Moncton is that way. Past the moose. Do not trust the moose.'],
};

export const CH2_STEPS = {
  depart: 'Get in the car',
  bagels: 'Get warm bagels in Montréal',
  quebec: 'Get through the Québec City gate',
  detour: 'Drive the Maritime Road east',
  magnetist: 'Climb Magnetic Hill',
  aya: 'Visit Aya in Moncton',
  tide: 'Find the cave at Hopewell Rocks',
  lantern: 'Find the real light in the fog',
  gale: 'Duel the Gale Captain',
  home: 'Ride home to Ottawa',
};

export const CH2_LABELS = {
  quebecLocal: 'Talk to the local by the gate',
  quebecDoors: (n) => `Knock on Lower Town doors (${n}/3)`,
  quebecTout: 'Get past the gate tout',
  crewBagels: 'Bring the crew the bagels',
  noonGun: 'Wait for the noon gun',
  lighthouse: 'Climb up and sweep the beam',
  surf: 'Meet the Gale Captain on the beach',
};
