// ═══════════════════════════════════════════════
// CHAPTER 2 · THE ATLANTIC ROAD — every line.
// Lines are 'SPEAKER: text' (no speaker = narrator).
// Editor's script (neon-script-notes) lines are verbatim;
// lines marked "new" fill the gaps between its beats.
// Chapter logic: js/story/ch2.js
// ═══════════════════════════════════════════════

export const CH2_TEXT = {
  // ── The car (Ottawa driveway → Montréal) ──
  carIntro: ['The car is loaded. Mostly. Five friends, four coolers, zero maps.'], // new
  vote: 'CREW: Five friends, one car, one playlist on repeat. Vote to skip?',
  voteChoices: ['SKIP IT', 'KEEP IT'],
  voteSkip: ['CREW: Motion denied. Track four stays.'],
  voteKeep: ['CREW: Motion denied. Track four stays.', 'CREW: ...Nobody even asked you to agree, but thank you.'], // 2nd line new
  drive: 'DRIVING TO MONTRÉAL…',
  arriveMontreal: [
    'Montréal. Maple leaves skate down the canal like they have somewhere to be.', // new
    'CREW: First stop, bagels. Then Québec. Then the ocean. Go, go, go!', // new
  ],
  crewWait: ['CREW: Car\'s parked by the basilica. Bring the bagels warm or don\'t come back.'], // new

  // ── Montréal: warm bagels over three bridges ──
  baker: ['BAGEL BAKER: Salut Youssef! Sesame, straight from the wood fire. Deliver them warm!'],
  bagelsRule: ['Cross all three Lachine Canal bridges before the bagels cool.'],
  bagelsWon: ['Still steaming. You earned the MONTRÉAL magnet!'],
  bagelsRun: {
    title: 'WARM BAGELS',
    info: (n, total) => `BRIDGES ${n}/${total}`,
    checkpoint: (n, total) => `Bridge ${n} of ${total}!`,
    timeout: ['The bagels went cold. The baker sighs and slides a fresh bag across the counter.'], // new
    caught: ['The bagels went cold. The baker sighs and slides a fresh bag across the counter.'],
    hint: ['BAGEL BAKER: Over a bridge, back over the next one, over the last. Zig-zag, mon ami!'], // new
    skipAsk: 'BAGEL BAKER: Want me to drive them over in my van instead?', // new
    retry: 'RUN AGAIN',
    skip: 'TAKE THE VAN',
    skipLines: ['BAGEL BAKER: Hop in. Nobody needs to know.'], // new
  },
  bagelsAgain: 'BAGEL BAKER: Fresh batch is out. Ready to run?', // new
  bagelsChoices: ['RUN THEM OVER', 'NOT YET'],
  crewBagels: ['CREW: Warm! Still warm! You are forgiven for everything.', 'CREW: Québec next. Up Route 138, through the old gate.'], // new

  // ── Québec City ──
  local: ['LOCAL: Don\'t pay him. Knock on three doors, learn three greetings, walk right in.'],
  door1: ['RESIDENT: Bonjour! Always start with bonjour.'],
  door2: ['RESIDENT: Bonjour! Try "S\'il vous plaît" with a smile.'],
  door3: ['RESIDENT: Bonjour! And "Merci bien" seals any door.'],
  doorAgain: ['RESIDENT: Bonjour encore! You know the words now.'], // new
  doorOrder: ['Nobody answers yet. The LOCAL by the gate gave you a better idea first.'], // new
  tout: ['GATE TOUT: Official detour map! Twenty bucks. Nobody gets past the rampart without one.'],
  toutWait: ['GATE TOUT: Map or no gate, pal.', 'A LOCAL by the road shakes their head at you. Talk to them first.'], // new
  toutDoors: (n) => [`GATE TOUT: Map or no gate. (You have knocked on ${n} of 3 doors.)`], // new
  toutTry: 'GATE TOUT: So? You want through, or you want a map?', // new
  toutChoices: ['TALK TO HIM', 'NOT YET'],
  toutBackDoor: ['GATE TOUT: Hey! Nobody sneaks in the back way. Out you go - through MY gate.'], // new
  gateWon: ['GATE TOUT: Wait - you actually speak to people here? Fine, go through.'],
  quebecMagnet: ['Behind the stone walls, you earned the QUÉBEC CITY magnet!'],
  crewQuebec: ['CREW: Now east. Moncton, then the ocean. The car\'s on the Maritime Road.'], // new

  // ── The lying detour signs (Route 8) ──
  notYet: ['CREW: Québec first! We promised the old walls a visit.'], // new
  detourSign: ['SIGN: SCENIC SHORTCUT -> BEST LOBSTER ROLLS (ONLY $40!)'],
  detourMoose: ['CREW: Wait. Didn\'t we pass that exact moose statue twenty minutes ago?'],
  detourLab: ['LAB MATE (TEXT): It\'s a cycle. Find the edge that isn\'t on it.'],
  detourWon: ['The overgrown lane spits the car out onto clean asphalt. MONCTON 12 KM.'], // new
  detourLater: ['CREW: Fine, we\'ll sit here and stare at the moose. Come back when you\'re ready.'], // new
  wreckerChart: ['Taped to the last lying sign: a Wrecker\'s chart. A cave on the seabed at Hopewell Rocks, circled twice.'], // new

  // ── Keeper 3: the Magnetist, Magnetic Hill ──
  hillInfo: ['Magnetic Hill: park in neutral and your car rolls UPHILL. Physics is on holiday.'], // owner text (building info)
  hillEnter: ['LAB MATE (HINT): Controls are inverted here. Push opposite where you want to step.'],
  hillGravel: ['The gravel shifts. The hill pulls you all the way back down. Funny hill.'], // new
  hillHint: ['LAB MATE (HINT): Stay on the grey road. Pressing down climbs. Left goes right.'], // new
  hillSkipAsk: 'CREW: Want a tow up the hill? We brought rope. Why did we bring rope?', // new
  hillSkipChoices: ['ONE MORE TRY', 'TAKE THE TOW'],
  hillTow: ['The crew hauls you up the hill on a tow rope. Dignified.'], // new
  hillLater: ['The hill can wait. It is not going anywhere. Probably.'], // new
  magnetist: ['MAGNETIST: Funny hill, isn\'t it? Everything pulls the wrong way if you let it.'],
  magnetistWon: ['Dowse unlocked! Your passport hums near hidden things.'],
  magnetistWarn: [
    'MAGNETIST: One warning, traveller. A man in linen was here buying up every magnet rack.',
    'MAGNETIST: A magnet pulls you back to a place. Map enough of them and you map every route.',
    'MAGNETIST: Someone wants that map to close every road. Go see Aya - her kettle\'s on.',
  ],
  magnetistAgain: ['MAGNETIST: Go see Aya. And keep your compass where I can\'t borrow it.'], // new
  magnetistBeforeDetour: ['The doors are locked. The crew is still stuck behind a moose somewhere.'], // new

  // ── Aya (Moncton) ──
  ayaKeep: [
    'AYA: YOUSSEF! Five friends, one car, and somehow everyone still talking!',
  ],
  ayaNew: [
    'AYA: The kettle\'s on. Sit. You look like a hill tried to eat you.', // new
    'AYA: Hopewell Rocks? Just south of here. Tide\'s going out - you\'ve got a few hours on the ocean floor.', // new
  ],
  ayaHeal: ['Tea, a biscuit, a long sit. You feel completely restored.'], // new
  ayaAgain: ['AYA: Tide waits for nobody. Hopewell is just south of here.'], // new
  ayaBeforeHill: ['AYA: YOUSSEF! Five friends, one car, and somehow everyone still talking!', 'AYA: Go roll up Magnetic Hill first. I\'ll put the kettle on.'], // 2nd line new

  // ── Hopewell Rocks: the tide cave ──
  stairsEarly: ['The tide is still in. Water slaps the bottom step. Come back after Moncton.'], // new
  stairsDown: ['A Wrecker\'s chart marks a cave on the seabed. The tide is already climbing.'],
  caveInside: ['Inside: stacked suitcases, lost cameras, and orange cones everywhere.'],
  caveWreckers: [
    'DEE: Now boarding: a scenic four-hour detour.',
    'LAY: Please mind the rising tide and our cones. Wait - my boots are wet.',
    'CARRY-ON: HONK.',
  ],
  caveAgain: 'DEE: Back for more? The tide isn\'t getting any lower.', // new
  caveChoices: ['FIGHT', 'NOT YET'],
  caveWon: ['LAY: The goose already swam out without us!', 'Water rushes in over the seabed. Run for the stairs!'], // 2nd line new
  tideRun: {
    title: 'THE FUNDY TIDE',
    info: () => 'RUN FOR THE STAIRS',
    timeout: ['The tide catches your ankles and sweeps you back to the cave mouth.'], // new
    caught: ['The tide catches your ankles and sweeps you back to the cave mouth.'], // new
    hint: ['LAB MATE (TEXT): Gaps alternate sides. Commit to each gap early - the water won\'t wait.'], // new
    skipAsk: 'CREW: We can see you from the cliff! Grab the rope?', // new
    retry: 'RUN AGAIN',
    skip: 'GRAB THE ROPE',
    skipLines: ['The crew hauls you up the cliff, dripping and laughing.'], // new
  },
  tideBack: ['The tide is coming back in! The water is already at the cave mouth - run!'], // new (after a reload)
  tideWon: ['You grab the Wreckers\' manifest and sprint up the red rocks. MONCTON magnet earned!'],
  caveCalm: ['The sea has the cave now. Gulls are judging you from the stacks.'], // new
  tideDry: ['You sit on the top stair, soaked, until your hands stop shaking. Somebody left a towel on the rail. HP restored.'], // new: a heal before Halifax

  // ── Halifax in fog: Old Lantern ──
  halifaxFog: ['Halifax. Fog thick as chowder. Somewhere out there, two lights blink.'], // new
  fogHint: ['LAB MATE (HINT): Wait for the Citadel noon gun. It clears the fog for one beat.'],
  noonGun: ['BOOM! The noon gun cracks the fog. The second lantern sits on bare rocks.'],
  lighthouseEarly: ['The lighthouse door is open, but which light is real? Wait for the noon gun first.'], // new
  lighthouseClimb: ['You climb the spiral stairs. The great lamp turns on its gears, and you take the handle.'], // new
  beamGuide: ['Swing the beam left and right (or tap where it should shine), then signal with the A button when it lights the culprit.'], // new
  beam: {
    title: 'THE REAL LIGHT',
    info: 'SWEEP THE PIER',
    nothing: 'Just fog.',
    timeout: ['The lamp gutters - its oil runs dry. You top it up and start again.'], // new
    decoy: {
      cone: ['A Wreckers\' cone. It does not blink. It is a cone.'], // new
      lantern: ['The false lantern on its rocks. Light on light, nobody home.'], // new
      trap: ['A lobster trap. Forty dollars, probably.'], // new
      default: ['Nothing there but fog.'], // new
    },
    hint: ['LAB MATE (TEXT): Someone hiding blinks when the light hits them. Watch the pier, past the turnstile.'], // new
    skipAsk: 'GALE CAPTAIN (FROM BELOW): Want me to fire a flare over the pier?', // new
    retry: 'KEEP LOOKING',
    skip: 'FIRE THE FLARE',
    skipLines: ['A red flare arcs over the harbour and lands at the end of the pier. Someone yelps.'], // new
  },
  beamWon: ['You swing the real lighthouse beam across the pier. A hooded figure blinks.'],
  lantern: [
    'OLD LANTERN: Now hold on, friend! Just guiding folk to a lovely forty-dollar roll.',
    'OLD LANTERN: Hospitality, that\'s all! Nobody leaves the Maritimes empty-handed.',
  ],
  lanternAgain: 'OLD LANTERN: Back for another detour, friend?', // new
  lanternChoices: ['FIGHT', 'NOT YET'],
  fogLifts: ['The fog peels back off the harbour like a lid. Somewhere, a gull applauds.'], // new
  fogChowder: ['A harbour cook hands you a paper cup of chowder "for the lighthouse hero". HP restored.'], // new: a heal before the Keeper

  // ── Keeper 4: the Gale Captain ──
  galeEarly: ['GALE CAPTAIN: Fog\'s too thick for a fair duel. Somebody\'s playing games with the harbour lights - find them.'], // new
  gale: ['GALE CAPTAIN: You flushed out Old Lantern before I did? Well I\'ll be.'],
  galeTide: ['GALE CAPTAIN: Been down to Hopewell yet? Nobody crosses MY Atlantic before they\'ve raced the Fundy tide.'], // new
  galeStamp: ['GALE CAPTAIN: ATLANTIC STAMP\'s yours. That\'s your ferry pass to Lisbon.'],
  galeAgain: 'GALE CAPTAIN: Ready for the Atlantic?', // new
  galeChoices: ['DUEL', 'NOT YET'],

  // ── Memory: Halifax surf ──
  surf: [
    'The fog lifts. Gale Captain slides a battered board across the sand.',
    'GALE CAPTAIN: Three tries. Don\'t look at your feet.',
  ],
  surfPaddle: 'The set is rolling in.', // new
  surfChoices: ['PADDLE', 'PADDLE HARDER', 'POP UP'],
  surfRide: ['Wipeout one. Wipeout two. On three, you pop up and ride it clean.'],
  surfMagnet: ['You paddle straight back out for a second session. HALIFAX magnet earned!'],

  // ── The drive home ──
  driveHome: 'CREW: Eight hours back to Ottawa. Gas station stop. You\'re buying.',
  snackChoices: ['DILL PICKLE CHIPS', 'MAPLE COOKIES', 'QUESTIONABLE HOT DOG'],
  snack: [
    ['CREW: Correct choice. You keep aux privileges until Québec.'],
    ['CREW: Gone in ten minutes. Worth every crumb.'],
    ['CREW: Bold. All windows down for the next hundred kilometres.'],
  ],
  driveOttawa: 'DRIVING HOME TO OTTAWA…',

  // ── Misc ──
  ferryClosed: ['FERRY CAPTAIN: The Lisbon run\'s laid up for the season, friend. Come back when you\'ve a ticket east.'], // new
  crewRoad: ['CREW: Moncton is that way. Past the moose. Do not trust the moose.'], // new
};

export const CH2_STEPS = {
  depart: 'Get in the car in the driveway',
  bagels: 'Grab warm bagels at the Montréal bakery',
  quebec: 'Get through the Québec City gate',
  detour: 'Drive the Maritime Road east to Moncton',
  magnetist: 'Climb Magnetic Hill to the Magnetist',
  aya: 'Visit Aya in Moncton',
  tide: 'Find the Wreckers\' cave at Hopewell Rocks',
  lantern: 'Find the real light in the Halifax fog',
  gale: 'Duel the Gale Captain',
  home: 'Ride home to Ottawa',
};

export const CH2_LABELS = {
  quebecLocal: 'Talk to the local below the Québec gate',
  quebecDoors: (n) => `Knock on Lower Town doors (${n}/3)`,
  quebecTout: 'Get past the gate tout',
  crewBagels: 'Bring the bagels to the crew by the basilica',
  noonGun: 'Wait for the Citadel noon gun',
  lighthouse: 'Climb the lighthouse and sweep the beam',
  surf: 'Meet the Gale Captain on the beach',
};
