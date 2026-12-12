// ═══════════════════════════════════════════════
// CHAPTER 4 · IBERIA AND THE STRAIT — every line.
// Lines are 'SPEAKER: text' (no speaker = narrator).
// Editor's script (neon-script-notes, "Chapter 4:
// Iberia and the Strait") lines are verbatim; lines
// marked "new" fill the gaps between its beats. The
// Gorge Guardian's and Atlas Mirage's battle lines stay
// in data/config.js as written (Lines to Protect); the
// BUNKERS LOCAL's own line stays in the world data.
// Narration never names a key: "the A button", "the
// camera button".
// Chapter logic: js/story/ch4.js
// ═══════════════════════════════════════════════

export const CH4_TEXT = {
  // ── Nice: the train ──
  start: ['The train to Barcelona is boarding on the Nice platform.'], // new
  racer: [
    'CANAL RACER: There\'s your train. Barcelona by golden hour, if the driver feels like it.', // new
    'CANAL RACER: Seven magnets, one fridge, zero list. Tot ziens, tourist!', // (Phase 3b frontier line)
  ],
  trainAsk: 'Board the train to Barcelona?', // new
  trainChoices: ['ALL ABOARD', 'NOT YET'],
  trainLater: ['CANAL RACER: It leaves when it leaves. *TRING TRING!*'], // new
  trainLabel: 'NICE → BARCELONA', // new
  ride: ['The coast slides past the window, bay after bay. Nobody is chasing anyone. The light goes long and gold.'], // new

  // ── Barcelona: arrival + the first sighting ──
  arrive: ['NARRATOR: Golden hour hangs low over terracotta roofs. A figure in indigo watches from above.'],
  glance: ['NARRATOR: You glance away. The signpost now points backwards. The rooftop is empty.'],
  signSwapped: ['SIGN: BARCELONA. ◀ Bunkers del Carmel · Camí de Ronda ▼', 'It definitely pointed the other way a minute ago. The Basílica is still right there, though.'], // new
  signBack: ['The signpost points the right way again. As if it always had.'], // new

  // ── Keeper 6: El Arquitecto and the façade ──
  arq: [
    'EL ARQUITECTO: You came by train. Good. Trains teach patience.', // new
    'EL ARQUITECTO: My façade has a square carved in it. Sixteen stones. Some have fallen out.', // new
  ],
  squareSign: ['SIGN: BASÍLICA FAÇADE - Four by four. Every row, column, and diagonal sums to 33.'],
  squareLab: ['LAB MATE (TEXT): Find the row with three numbers first. Subtract from 33. Chain it.'],
  squareAsk: 'Carve the missing stones?', // new
  squareChoices: ['PICK UP THE CHISEL', 'NOT YET'],
  squareLater: ['EL ARQUITECTO: The stones have waited a century. They can wait for you.'], // new
  squareWon: ['EL ARQUITECTO: Thirty-three, in every line. Stone respects patience.'],
  arqFight: ['EL ARQUITECTO: Now. A building is a fight with gravity that never ends. Shall we?'], // new
  arqAgain: 'EL ARQUITECTO: The scaffolding is up. Again?', // new
  arqChoices: ['BRACE YOURSELF', 'LATER'],
  triangulate: ['NARRATOR: Triangulate unlocked! Your minimap now pins the nearest unfound sight.'],
  arqAfter: ['EL ARQUITECTO: The locals picnic at the Bunkers at golden hour. Go. Buildings are better from above.'], // new
  arqDone: ['EL ARQUITECTO: Still unfinished. Still standing. That is the whole trick.'], // new

  // ── The Bunkers del Carmel picnic ──
  bunkersEarly: ['BUNKERS LOCAL: Golden hour is better earned. Fix the old man\'s façade first.'], // new
  bunkersUp: ['BUNKERS LOCAL: You fixed the façade? Then you have earned the best seat in the city. Come up.'], // new
  picnic: [
    'Bread rubbed with tomato, olives, a bottle of cold water passed hand to hand. The whole city goes amber below.', // new
    'Somewhere down there a crane turns on the Basílica. Nobody up here is checking a list.', // new
  ],
  bunkersAfter: ['BUNKERS LOCAL: Málaga next? The Gorge Guardian walks the Caminito every evening. Tell him the planks still creak.'], // new

  // ── Keeper 7: the Gorge Guardian and the Caminito del Rey ──
  guardianEarly: ['GORGE GUARDIAN: The Caminito is not going anywhere. Neither am I. Finish Barcelona first.'], // new
  guardian: ['GORGE GUARDIAN: A walker from the coast. The Caminito is inland. I will take you up.'], // new
  caminitoSign: ['SIGN: CAMINITO DEL REY - One tile wide. Hold to clip in when the wind howls.'],
  caminitoRule: [
    'GORGE GUARDIAN: A borrowed harness. Hold the A button and you are clipped to the cable: safe, but you cannot walk.', // new
    'GORGE GUARDIAN: The wind keeps a rhythm. A whistle, then the gust. Walk on the lull. The bolted ledges are always safe.', // new
  ],
  caminitoAsk: 'Walk the planks?', // new
  caminitoChoices: ['CLIP IN AND GO', 'NOT YET'],
  caminitoLater: ['GORGE GUARDIAN: The planks will wait. The wind will not stop.'], // new
  gorge: {
    title: 'CAMINITO DEL REY',
    info: (n, total) => `ANCHORS ${n}/${total}`, // new
    checkpoint: (n, total) => `Anchor ${n} of ${total}. Out of the wind.`, // new
    wind: { calm: 'Calm. Walk.', warn: 'A whistle down the gorge...', gust: 'GUST! Hold the A button!' }, // new
    blown: ['The gust catches you mid-step. The harness line snaps taut and swings you back to the last anchor.'], // new
    caught: ['The gust catches you mid-step. The harness line snaps taut and swings you back to the last anchor.'], // new
    hint: ['LAB MATE (HINT): Listen for the whistle. Clip in on the gust, walk on the lull.'],
    skipAsk: 'Let the Gorge Guardian walk you across on a short rope?', // new
    retry: 'TRY AGAIN',
    skip: 'TAKE THE ROPE',
    skipLines: ['GORGE GUARDIAN: Step where I step. Clip when I clip. There.'], // new
  },
  acrossGorge: ['NARRATOR: Across the gorge, on a ledge nobody could reach, a figure in indigo and saffron. You blink. Bare rock.'], // new
  guardianEnd: ['GORGE GUARDIAN: You walked it. Now show me the same balance with your fists up.'], // new
  guardianAgain: 'GORGE GUARDIAN: Clip in. Again?', // new
  guardianChoices: ['ON THE CABLE', 'LATER'],
  gorgeStamp: ['NARRATOR: GORGE STAMP earned! Clip-In unlocked, plus the MÁLAGA magnet.'],
  guardianAfter: ['GORGE GUARDIAN: Nerja is along the coast. Rent a kayak. The waterfall at Maro only shows itself from the sea.'], // new
  guardianDone: ['GORGE GUARDIAN: Go on. The strait is waiting.'], // new

  // ── Nerja: the kayak to the Maro waterfall ──
  kayakEarly: ['KAYAK HIRE: Kayaks are for after the gorge. Everyone says so. I say so.'], // new
  kayak: ['KAYAK HIRE: One kayak, one paddle, one waterfall. Follow the buoys round the cliffs to Maro.'], // new
  kayakAsk: 'Paddle to the Maro waterfall?', // new
  kayakChoices: ['PADDLE OUT', 'NOT YET'],
  kayakLater: ['KAYAK HIRE: The sea will still be here. Probably.'], // new
  kayakStart: ['NARRATOR: Sea spray cold on your knees. The Maro waterfall pours straight into the sea.'],
  kayakRun: {
    title: 'TO THE MARO FALLS',
    info: (n, total) => `BUOYS ${n}/${total}`, // new
    checkpoint: (n, total) => (n < total ? `Buoy ${n} of ${total}. On round the stacks.` : 'Last buoy. Now the falls.'), // new
    caught: ['A wave turns you round. Back to the beach.'], // new (no fail in this run)
    hint: ['Follow the red buoys, then paddle under the falls.'], // new
    skipAsk: 'Ride in behind a fishing boat?', // new
    retry: 'KEEP PADDLING',
    skip: 'FOLLOW THE BOAT',
    skipLines: ['A fishing boat putters past and waves you into its wake.'], // new
  },
  fallsMagnet: ['NARRATOR: Tucked behind the curtain of water: the NERJA magnet.'],
  cliffFigure: ['NARRATOR: High on the cliff above the falls, a figure in indigo and saffron waves. Spray drifts across. The cliff is empty.'], // new
  paddleBack: ['You paddle back to Nerja beach, arms aching, grinning. Frigiliana is up the hill: white lanes, blue doors.'], // new
  kayakDone: ['KAYAK HIRE: You found it? Behind the water? Most people just take a photo.'], // new

  // ── Frigiliana: the blue doors ──
  frigiliana: ['NARRATOR: Up in Frigiliana, every white lane has blue doors. Behind one, a tea house hums.'],
  doors: {
    sea: ['A blue door the colour of the sea at noon. Locked. A cat sleeps on the step.'], // new
    sky: ['A blue door the colour of the sky at dusk. Washing hangs above it. No answer.'], // new
    corn: ['A blue door the colour of cornflowers. A note on it says BACK AFTER THE SIESTA.'], // new
    tile: ['A blue door the colour of a Tangier tile. Somebody inside is practising the guitar.'], // new
    deep: ['A blue door the colour of deep water. Behind it, an old radio has the football on.'], // new
  },
  doorHint: ['One door is darker than the rest: indigo, with a saffron knocker. Mint drifts from under it.'], // new
  doorOpens: ['Down the lane, the indigo door swings open on its own. Mint steam curls out.'], // new
  teaHouse: [
    'The indigo door opens before you knock. Low cushions, brass lamps, a glass of mint tea already poured. Nobody behind the counter.', // new
    'You sit. The tea is exactly right. Time does something soft and slow.', // new
  ],
  painted: ['NARRATOR: You rest, step outside, and look back. Just a painted blue door on solid stone.'],
  chalk: ['On the step: a sprig of mint, and a chalk arrow pointing south. Across the sea.'], // new
  paintedAgain: ['A blue door, painted on solid stone. Very convincing. Very painted.'], // new

  // ── Across the strait: Tangier at noon ──
  tangier: ['The bridge comes down in Tangier. Africa, fourteen kilometres from Europe. The Kasbah walls glare white at noon.'], // new
  gateShut: ['The Kasbah gate is shut. Up on the wall, a figure in indigo and saffron, shading his eyes.'], // new
  gate: ['ATLAS MIRAGE: Two continents below, and you arrive at noon? Too bright. Come back at dusk.'],
  gateAgain: ['The Kasbah gate is shut. The sun is still high.'], // new

  // ── Larache: the memory with Old Friend ──
  friend: ['OLD FRIEND: Marhba, YOUSSEF! Come south to Larache while the sun drops.'],
  walkSouth: ['The coast road south. Two hours of talk that feel like ten minutes.'], // new
  walkLabel: 'TANGIER → LARACHE', // new
  fish: ['OLD FRIEND: Grilled fish at the port first. Then you pour the atay yourself.'],
  fishEat: ['Sardines off the grill, bread, salt, lemon. The boats knock against the jetty. Nobody looks at a clock.'], // new
  teaStall: ['OLD FRIEND: Hold to lift the pot. Height makes the foam. Don\'t splash your shoes!'],
  teaAsk: 'Pour the atay?', // new
  teaChoices: ['LIFT THE POT', 'NOT YET'],
  teaLater: ['OLD FRIEND: The tea can steep. So can you.'], // new
  teaWon: ['OLD FRIEND: Perfect foam! That\'s Larache. Take the magnet off the tray.'],
  laracheMagnet: ['NARRATOR: LARACHE magnet earned! Time moves differently here.'],
  friendNorth: ['OLD FRIEND: Go back north before dark. The Caves of Hercules first: you will want to see the sea from inside the rock.'], // new
  friendDone: ['OLD FRIEND: Go on, go on. Tangier at dusk. I will keep a glass warm.'], // new

  // ── The Caves of Hercules ──
  caveEarly: ['The Caves of Hercules. Cool air breathes out of the dark. Later, maybe: the sun is still high and Old Friend is waiting.'], // new
  caveEnter: ['NARRATOR: Pitch dark inside the sea cave. Your camera flash lights three tiles at a time.'],
  caveRule: ['Press the A button or the camera button to fire the flash. The tide pools are black glass: step in one and you wade back to the last fork.'], // new
  cave: {
    title: 'CAVES OF HERCULES',
    info: (n, total) => `FORKS ${n}/${total}`, // new
    checkpoint: (n, total) => `Fork ${n} of ${total}. Dry rock.`, // new
    fell: ['Splash! A tide pool, knee-deep and freezing. You wade back to the last fork.'], // new
    caught: ['Splash! A tide pool, knee-deep and freezing. You wade back to the last fork.'], // new
    hint: ['LAB MATE (HINT): Flash at each fork, count the steps, follow the sound of surf.'],
    skipAsk: 'Follow the fisherman\'s lantern instead?', // new
    retry: 'TRY AGAIN',
    skip: 'FOLLOW THE LANTERN',
    skipLines: ['A fisherman with a lantern appears out of the dark. "This way, this way." He knows every pool by name.'], // new
  },
  africa: ['NARRATOR: Ahead, the Atlantic glows blue through an opening shaped just like Africa.'],
  caveOut: ['Back out in the light, the sun has dropped. The Kasbah walls have gone from white to gold to rose.'], // new
  caveDone: ['The Caves of Hercules. The sea is still breathing in and out of the rock.'], // new

  // ── Keeper 8: the Kasbah at dusk ──
  kasbahEarly: ['The Kasbah gate is shut. Not yet dusk.'], // new
  dusk: ['NARRATOR: Dusk settles on the Kasbah. Every lane loops back to the gate.'],
  kasbahLab: ['LAB MATE (TEXT): It\'s a directed loop with one exit. Follow a local signal, not the walls.'],
  cue: ['NARRATOR: Warm mint steam drifts left. A medina cat trots straight toward it.'],
  cue2: ['The steam curls right. The cat goes with it.'], // new
  cue3: ['Steam again, drifting right. The cat is already on its way.'], // new
  loop: ['The lane bends, and bends, and opens onto... the Kasbah gate. Again.'], // new
  loopAgain: ['Back at the gate. The cat is sitting by the steam, washing a paw.'], // new
  loopHint: ['At every turn, a kettle steams on a brazier in a doorway. The steam drifts down the lane that goes on, and the cat always goes the same way.'], // new
  loopSkipAsk: 'Follow the boy selling mint up to the wall?', // new
  loopSkipChoices: ['FIND IT MYSELF', 'FOLLOW HIM'],
  loopSkip: ['A boy with an armful of mint grins and runs ahead. Left, right, right, up the steps. "The wall! The wall!"'], // new
  wall: ['On the wall above the strait, both continents in view: Spain gold on the horizon, Africa under your feet.'], // new
  mirageAgain: 'ATLAS MIRAGE: The sun is lower now. Again?', // new
  mirageChoices: ['SEE CLEARLY', 'LATER'],
  passport: ['NARRATOR: Eighth stamp earned! Your passport is full.'],
  hassan: [
    'ATLAS MIRAGE: Wait before you go. Look south past the sandstorm, toward Rabat.',
    'ATLAS MIRAGE: Thirty years ago, a cartographer sat by the Hassan Tower every sunset.',
    'ATLAS MIRAGE: One full year he waited for a flight that was cancelled at the gate.',
    'ATLAS MIRAGE: Funny old friend of mine. Still keeps her seat warm, I think.',
  ],
  prayer: ['The call to prayer starts somewhere below. Atlas Mirage watches the south until it ends.'], // new
  sandstorm: ['NARRATOR: Thick sand blocks the road south to Rabat. Not yet.'],
  sandAgain: ['Thick sand blocks the road south to Rabat. Not yet.'], // (the script's line, again)
  mirageDone: ['ATLAS MIRAGE: Both shores are real. Go home, traveller. Rest. The road keeps.'], // new

  // ── Misc ──
  ferryClosed: ['FERRY CAPTAIN: Lisbon run\'s still laid up. Take the train, friend, everyone does.'], // new
};

export const CH4_STEPS = {
  train: 'Take the train from Nice to Barcelona',
  facade: 'Solve the façade of the Basílica',
  arquitecto: 'Face El Arquitecto',
  bunkers: 'Picnic at the Bunkers del Carmel',
  gorge: 'Walk the Caminito del Rey, Málaga',
  kayak: 'Kayak to the Maro waterfall, Nerja',
  frigiliana: 'Find the tea house in Frigiliana',
  gate: 'Cross the strait to the Tangier Kasbah',
  fish: 'Go south to Larache with Old Friend',
  tea: 'Pour the atay at the Larache tea stall',
  cave: 'Explore the Caves of Hercules, Tangier',
  kasbah: 'Climb the Kasbah at dusk',
  south: 'Look south from the wall',
};

export const CH4_LABELS = {
  racer: 'Meet the Canal Racer on the Nice platform',
  arq: 'Meet El Arquitecto at the Basílica',
  bunkers: 'Find the Bunkers local in Barcelona',
  guardian: 'Meet the Gorge Guardian in Málaga',
  planks: 'Cross the planks',
  kayakHire: 'Find the kayak hire on Nerja beach',
  frigiliana: 'Up the steps to Frigiliana',
  teaHouse: 'Find the figure\'s blue door',
  tangier: 'Cross the Strait Bridge to Tangier',
  friend: 'Talk to Old Friend at the Kasbah gate',
  fish: 'Eat at the Larache port with Old Friend',
  cave: 'Back north to the Caves of Hercules',
  kasbah: 'Through the Kasbah gate at dusk',
  wall: 'Find the way up to the wall',
};

/** Signs the trickster turns round (title → swapped text while swapped). */
export const CH4_SIGNS = {
  BARCELONA: 'BARCELONA.\n◀ Bunkers del Carmel · Camí de Ronda ▼',
};

// ── map names (js/game/maps/iberia.js, morocco.js) ──
export const CH4_MAP_TEXT = {
  caminito: 'CAMINITO DEL REY', caminitoSub: 'THE KING\'S LITTLE PATH',
  maro: 'MARO COVE', maroSub: 'NERJA · BY KAYAK',
  frigiliana: 'FRIGILIANA', frigilianaSub: 'WHITE LANES, BLUE DOORS', house: 'White house',
  hercules: 'CAVES OF HERCULES', herculesSub: 'TANGIER',
  kasbah: 'THE KASBAH', kasbahSub: 'TANGIER AT DUSK',
};

// ── El Arquitecto's façade (js/minigames/magicsquare.js) ──
export const MAGICSQUARE_TEXT = {
  id: 'magicsquare',
  title: 'THE BASILICA FAÇADE', // (the pixel font has no Í)
  instructions: 'Fill the empty stones so every row, column and diagonal makes 33. Pick a stone, then pick its number. The sums show at the ends of each line.', // new
  hint: 'Find the row with three numbers first. Subtract from 33. Chain it.',
  skip: 'El Arquitecto taps the stones with his set square, one by one. "Like this. And this."', // new
  speaker: 'EL ARQUITECTO',
  ready: 'Sixteen stones. Some have fallen. Thirty-three in every line.', // new
  pick: 'Which number for this stone?', // new
  placed: (n) => `Carved: ${n}.`, // new
  wrong: 'Not every line makes 33. The stones that do not fit fall out again.', // new
  win: 'Thirty-three, in every line. Stone respects patience.',
  clear: 'CLEAR',
  numbers: 'NUMBERS',
};

// ── Old Friend's tea stall (js/minigames/teapour.js) ──
export const TEAPOUR_TEXT = {
  id: 'teapour',
  title: 'THE ATAY POUR',
  instructions: 'Hold the A button (or press and hold the glass) to lift the pot; let go and it sinks. Keep it in the green: high enough to foam, low enough not to splash.', // new
  hint: 'Little lifts. Hold until the pot reaches the green, let go, hold again.', // new
  skip: 'Old Friend takes the pot. "Watch the wrist, not the glass." A perfect head of foam.', // new
  speaker: 'OLD FRIEND',
  ready: 'The glass is waiting. Lift when you are ready.', // new
  pouring: 'Steady... watch the foam.', // new
  win: 'Perfect foam! That\'s Larache. Take the magnet off the tray.',
  splash: 'Your shoes! Lower, lower. Again.', // new
  flat: 'Flat as the sea at dawn. Higher! Again.', // new
  again: 'Fresh glass. Go on.', // new
  pot: 'POT',
  foam: 'FOAM',
};

// ── MIRAGE VEIL in battle (js/ui/duel.js) ──
export const VEIL_TEXT = {
  on: (n) => `${n} splits into two shimmering shapes! Only a camera move can tell which is real.`, // new
  decoy: (label) => `${label} passed straight through a mirage!`, // new
  seen: (n) => `Click! The lens sees which shadow is real. The veil around ${n} breaks!`, // new
  fade: (n) => `The heat settles. ${n}'s double fades.`, // new
  menuDecoy: 'Would hit the decoy', // new
  menuSees: 'A camera move sees through the veil', // new
};
