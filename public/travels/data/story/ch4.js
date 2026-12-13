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
  start: ['Train to Barcelona, boarding on the Nice platform.'],
  racer: [
    'CANAL RACER: There\'s your train. Barcelona by golden hour, if the driver feels like it.',
    'CANAL RACER: Seven magnets, one fridge, zero list. Tot ziens, tourist!',
  ],
  trainAsk: 'Board the train to Barcelona?',
  trainChoices: ['ALL ABOARD', 'NOT YET'],
  trainLater: ['CANAL RACER: It leaves when it leaves. *TRING TRING!*'],
  trainLabel: 'NICE → BARCELONA',
  ride: ['Bay after bay slides past the glass. Nobody is chasing anyone. Light goes long and gold.'],

  // ── Barcelona: arrival + the first sighting ──
  arrive: ['Golden hour, low over terracotta roofs. On one of them, a figure in indigo is watching you.'],
  glance: ['You glance away. Look back: the signpost points the wrong way, and the roof is empty.'],
  signSwapped: ['SIGN: BARCELONA. ◀ Bunkers del Carmel · Camí de Ronda ▼', 'That pointed the other way a minute ago. The Basílica hasn\'t moved, at least.'],
  signBack: ['The signpost points the right way again. As if it always had.'],

  // ── Keeper 6: El Arquitecto and the façade ──
  arq: [
    'EL ARQUITECTO: You came by train. Good. Trains teach patience.',
    'EL ARQUITECTO: More than a century of scaffolding, and still nobody rushes a keystone.',
    'EL ARQUITECTO: There is a square carved in my façade. Sixteen stones. Some have fallen out.',
  ],
  squareSign: ['SIGN: BASÍLICA FAÇADE - Four by four. Every row, column, and diagonal sums to 33.'],
  squareLab: ['LAB MATE (TEXT): Find the row with three numbers first. Subtract from 33. Chain it.'],
  squareAsk: 'Carve the missing stones?',
  squareChoices: ['PICK UP THE CHISEL', 'NOT YET'],
  squareLater: ['EL ARQUITECTO: The stones have waited a century. They can wait for you.'],
  squareWon: ['EL ARQUITECTO: Thirty-three, in every line. Stone respects patience.'],
  arqFight: ['EL ARQUITECTO: Now. A building is a fight with gravity that never ends. Shall we?'],
  arqAgain: 'EL ARQUITECTO: The scaffolding is up. Again?',
  arqChoices: ['BRACE YOURSELF', 'LATER'],
  triangulate: ['Triangulate unlocked. Your minimap now pins the nearest unfound sight.'],
  arqAfter: ['EL ARQUITECTO: The locals picnic at the Bunkers at golden hour. Go. Buildings are better from above.'],
  arqDone: ['EL ARQUITECTO: Still unfinished. Still standing. That is the whole trick.'],

  // ── The Bunkers del Carmel picnic ──
  bunkersEarly: ['BUNKERS LOCAL: Up here now? The concrete\'s an oven. Fix the old man\'s façade first.'],
  bunkersUp: ['BUNKERS LOCAL: You fixed the façade? Then you\'ve earned the best seat in the city. Come up.'],
  picnic: [
    'Tomato bread, olives, cold water passed hand to hand. The whole city goes amber below.',
    'Somewhere down there a crane turns on the Basílica. Nobody up here is checking a list.',
  ],
  bunkersAfter: ['BUNKERS LOCAL: Málaga next? Find the Gorge Guardian on the Caminito. Tell him it still creaks.'],

  // ── Keeper 7: the Gorge Guardian and the Caminito del Rey ──
  guardianEarly: ['GORGE GUARDIAN: The Caminito is not going anywhere. Neither am I. Finish Barcelona first.'],
  guardian: ['GORGE GUARDIAN: A walker from the coast. The Caminito is inland. I\'ll take you up.', 'GORGE GUARDIAN: Clip in before you look down. The gorge is pretty. The floor is not.'],
  caminitoSign: ['SIGN: CAMINITO DEL REY - One tile wide. Hold to clip in when the wind howls.'],
  caminitoRule: [
    'GORGE GUARDIAN: Borrowed harness. Hold the A button to clip in: safe, but you stay put.',
    'GORGE GUARDIAN: Hear the whistle, clip in for the gust. Walk the lull. Ledges stay safe.',
  ],
  caminitoAsk: 'Walk the planks?',
  caminitoChoices: ['CLIP IN AND GO', 'NOT YET'],
  caminitoLater: ['GORGE GUARDIAN: The planks will wait. The wind will not stop.'],
  gorge: {
    title: 'CAMINITO DEL REY',
    info: (n, total) => `ANCHORS ${n}/${total}`,
    checkpoint: (n, total) => `Anchor ${n} of ${total}. Out of the wind.`,
    wind: { calm: 'Calm. Walk.', warn: 'A whistle down the gorge...', gust: 'GUST! Hold the A button!' },
    blown: ['The gust catches you mid-step. The harness snaps taut and swings you back to the anchor.'],
    caught: ['Your boot finds air between two planks. The harness holds. Back to the anchor.'],
    hint: ['LAB MATE (HINT): Listen for the whistle. Clip in on the gust, walk on the lull.'],
    skipAsk: 'Let the Gorge Guardian walk you across on a short rope?',
    retry: 'TRY AGAIN',
    skip: 'TAKE THE ROPE',
    skipLines: ['GORGE GUARDIAN: Step where I step. Clip when I clip. There.'],
  },
  acrossGorge: ['Across the gorge, on an impossible ledge: indigo and saffron. You blink. Bare rock.'],
  guardianEnd: ['GORGE GUARDIAN: Steady hands on the wire. Most people grip it white the whole way. Now, a bout.'],
  guardianAgain: 'GORGE GUARDIAN: Clip in. Again?',
  guardianChoices: ['ON THE CABLE', 'LATER'],
  gorgeStamp: ['GORGE STAMP. Clip-In unlocked, and the MÁLAGA magnet.'],
  guardianAfter: ['GORGE GUARDIAN: Nerja\'s down the coast. Rent a kayak. The Maro falls only face the sea.'],
  guardianDone: ['GORGE GUARDIAN: Go on. The strait is waiting.'],

  // ── Nerja: the kayak to the Maro waterfall ──
  kayakEarly: ['KAYAK HIRE: Cove\'s choppy this morning. Walk the gorge first. The sea will calm down by then.'],
  kayak: ['KAYAK HIRE: One kayak, one paddle, one waterfall. Follow the buoys round the cliffs to Maro.'],
  kayakAsk: 'Paddle to the Maro waterfall?',
  kayakChoices: ['PADDLE OUT', 'NOT YET'],
  kayakLater: ['KAYAK HIRE: The sea will still be here. Probably.'],
  kayakStart: ['Sea spray cold on your knees. Ahead, the Maro waterfall pours straight into the sea.'],
  kayakRun: {
    title: 'TO THE MARO FALLS',
    info: (n, total) => `BUOYS ${n}/${total}`,
    checkpoint: (n, total) => (n < total ? `Buoy ${n} of ${total}. On round the stacks.` : 'Last buoy. Now the falls.'),
    caught: ['A wave turns you round. Back to the beach.'],
    hint: ['Follow the red buoys, then paddle under the falls.'],
    skipAsk: 'Ride in behind a fishing boat?',
    retry: 'KEEP PADDLING',
    skip: 'FOLLOW THE BOAT',
    skipLines: ['A fishing boat putters past and waves you into its wake.'],
  },
  fallsMagnet: ['Tucked behind the curtain of water: the NERJA magnet.'],
  cliffFigure: ['High above the falls, a figure in indigo and saffron waves. The spray lifts. Empty cliff.'],
  paddleBack: ['Back on Nerja beach, arms aching. Frigiliana sits up the hill: white lanes, blue doors.'],
  kayakDone: ['KAYAK HIRE: You found it? Behind the water? Most people just take a photo.'],

  // ── Frigiliana: the blue doors ──
  frigiliana: ['Up in Frigiliana, every white lane has blue doors. Behind one of them, a tea house hums.'],
  doors: {
    sea: ['A blue door the colour of the sea at noon. Locked. A cat sleeps on the step.'],
    sky: ['A blue door the colour of the sky at dusk. Washing hangs above it. No answer.'],
    corn: ['A blue door the colour of cornflowers. A note on it says BACK AFTER THE SIESTA.'],
    tile: ['A blue door the colour of a Tangier tile. Somebody inside is practising the guitar.'],
    deep: ['A blue door the colour of deep water. Behind it, an old radio has the football on.'],
  },
  doorHint: ['One door is darker than the rest: indigo, with a saffron knocker. Mint drifts from under it.'],
  doorOpens: ['Down the lane, the indigo door swings open on its own. Mint steam curls out.'],
  teaHouse: [
    'The door opens untouched. Brass lamps, cushions, mint tea already poured. Nobody inside.',
    'You sit. The tea is exactly right. Time does something soft and slow.',
  ],
  painted: ['You rest, step outside, and look back. Just a blue door, painted on solid stone.'],
  chalk: ['On the step: a sprig of mint, and a chalk arrow pointing south. Across the sea.'],
  paintedAgain: ['A blue door, painted on solid stone. Very convincing. Very painted.'],

  // ── Across the strait: Tangier at noon ──
  tangier: ['Tangier. Fourteen kilometres from Europe. At noon the Kasbah walls are white enough to hurt.'],
  gateShut: ['The Kasbah gate is shut. Up on the wall, a figure in indigo and saffron, shading his eyes.'],
  gate: ['ATLAS MIRAGE: Two continents below, and you arrive at noon? Too bright. Come back at dusk.'],
  gateAgain: ['The Kasbah gate is shut. The sun is still high.'],

  // ── Larache: the memory with Old Friend ──
  friend: ['OLD FRIEND: Marhba, YOUSSEF. You took the long way across the strait. Good.', 'OLD FRIEND: Come south to Larache while the sun drops. The short way never has a story in it.'],
  walkSouth: ['The coast road south. Two hours of talk that feel like ten minutes.'],
  walkLabel: 'TANGIER → LARACHE',
  fish: ['OLD FRIEND: Grilled fish at the port first. Then you pour the atay yourself.'],
  fishEat: ['Grilled sardines, bread, salt, lemon. Boats knock the jetty. Nobody checks a clock.'],
  teaStall: ['OLD FRIEND: Hold to lift the pot. Height makes the foam. Don\'t splash your shoes!'],
  teaAsk: 'Pour the atay?',
  teaChoices: ['LIFT THE POT', 'NOT YET'],
  teaLater: ['OLD FRIEND: The tea can steep. So can you.'],
  teaWon: ['OLD FRIEND: Perfect foam! That\'s Larache. Take the magnet off the tray.'],
  laracheMagnet: ['The LARACHE magnet, warm from the tray. Time moves differently here.'],
  friendNorth: ['OLD FRIEND: North before dark. The Caves of Hercules. The sea glows through the rock.'],
  friendDone: ['OLD FRIEND: Go on, go on. Tangier at dusk. I\'ll keep a glass warm.'],

  // ── The Caves of Hercules ──
  caveEarly: ['Caves of Hercules. Cool air breathing out of the dark. Later: Old Friend is waiting.'],
  caveEnter: ['Pitch dark inside the sea cave. Your camera flash lights three steps at a time.'],
  caveRule: ['Flash with the A button or the camera button. Step in a tide pool and you reset to the fork.'],
  cave: {
    title: 'CAVES OF HERCULES',
    info: (n, total) => `FORKS ${n}/${total}`,
    checkpoint: (n, total) => `Fork ${n} of ${total}. Dry rock.`,
    fell: ['Splash. A tide pool, knee-deep and freezing. You wade back to the last fork.'],
    caught: ['The dark turns you round. When the flash fires, you\'re back at the last fork.'],
    hint: ['LAB MATE (HINT): Flash at each fork, count the steps, follow the sound of surf.'],
    skipAsk: 'Follow the fisherman\'s lantern instead?',
    retry: 'TRY AGAIN',
    skip: 'FOLLOW THE LANTERN',
    skipLines: ['A fisherman with a lantern steps out of the dark. "This way." He knows every pool by name.'],
  },
  africa: ['Ahead, the Atlantic glows blue through an opening shaped like Africa.'],
  caveOut: ['Back in open air, the sun has dropped. The Kasbah walls have turned from white to rose.'],
  caveDone: ['The Caves of Hercules. The sea is still breathing in and out of the rock.'],

  // ── Keeper 8: the Kasbah at dusk ──
  kasbahEarly: ['The Kasbah gate is shut. Not yet dusk.'],
  dusk: ['Dusk settles on the Kasbah. Every lane loops back to the gate.'],
  kasbahLab: ['LAB MATE (TEXT): It\'s a directed loop with one exit. Follow a local signal, not the walls.'],
  cue: ['Mint steam drifts left from a kettle. A medina cat trots straight toward it.'],
  cue2: ['The steam curls right. The cat goes with it.'],
  cue3: ['Steam again, drifting right. The cat is already on its way.'],
  loop: ['The lane bends, and bends, and opens onto... the Kasbah gate. Again.'],
  loopAgain: ['Back at the gate. The cat is sitting by the steam, washing a paw.'],
  loopHint: ['A kettle steams at every turn. Follow the mint steam. The cat always takes the real lane.'],
  loopSkipAsk: 'Follow the boy selling mint up to the wall?',
  loopSkipChoices: ['FIND IT MYSELF', 'FOLLOW HIM'],
  loopSkip: ['A boy carrying mint grins and runs ahead. Left, right, right, up the steps. "The wall!"'],
  wall: ['Up on the Kasbah wall, both shores in view: Spain gold on the horizon, Africa underfoot.'],
  mirageAgain: 'ATLAS MIRAGE: The sun is lower now. Again?',
  mirageChoices: ['SEE CLEARLY', 'LATER'],
  passport: ['The eighth stamp. Your passport is full.'],
  hassan: [
    'ATLAS MIRAGE: Before you go. Look south, past the sandstorm. Toward Rabat.',
    'ATLAS MIRAGE: Thirty years ago, a cartographer sat by the Hassan Tower every sunset.',
    'ATLAS MIRAGE: A whole year he waited, for someone whose flight was cancelled at the gate.',
    'ATLAS MIRAGE: Funny old friend of mine. Still keeps a seat warm for her, I think.',
  ],
  prayer: ['The call to prayer starts somewhere below. Atlas Mirage watches the south until it ends.'],
  sandstorm: ['A wall of sand across the road south to Rabat. You can taste it from here. Not yet.'],
  sandAgain: ['Still sand. Still not yet.'],
  mirageDone: ['ATLAS MIRAGE: Both shores are real. Go home, traveller. Rest. The road keeps.'],

  // ── Misc ──
  ferryClosed: ['FERRY CAPTAIN: Lisbon run\'s still laid up. Take the train, friend. Everyone does.'],
};

export const CH4_STEPS = {
  train: 'Take the train to Barcelona',
  facade: 'Solve the Basílica façade',
  arquitecto: 'Face El Arquitecto',
  bunkers: 'Picnic at the Bunkers del Carmel',
  gorge: 'Walk the Caminito del Rey',
  kayak: 'Kayak to the Maro waterfall',
  frigiliana: 'Find the tea house in Frigiliana',
  gate: 'Cross the strait to Tangier',
  fish: 'Go south to Larache',
  tea: 'Pour the atay in Larache',
  cave: 'Explore the Caves of Hercules',
  kasbah: 'Climb the Kasbah at dusk',
  south: 'Look south from the wall',
};

export const CH4_LABELS = {
  racer: 'Meet the Canal Racer in Nice',
  arq: 'Meet El Arquitecto at the Basílica',
  bunkers: 'Find the Bunkers local',
  guardian: 'Meet the Gorge Guardian in Málaga',
  planks: 'Cross the planks',
  kayakHire: 'Find the kayak hire on the beach',
  frigiliana: 'Up the steps to Frigiliana',
  teaHouse: 'Find the figure\'s blue door',
  tangier: 'Cross the Strait Bridge to Tangier',
  friend: 'Find Old Friend by the Kasbah gate',
  fish: 'Eat at the Larache port',
  cave: 'North to the Caves of Hercules',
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
  title: 'THE BASILICA FAÇADE',
  instructions: 'Fill the empty stones so every row, column and diagonal makes 33. Pick a stone, then its number. Line sums show at the edges.',
  hint: 'Find the row with three numbers first. Subtract from 33. Chain it.',
  skip: 'El Arquitecto taps the stones with his set square, one by one. "Like this. And this."',
  speaker: 'EL ARQUITECTO',
  ready: 'Sixteen stones. Some have fallen. Thirty-three in every line.',
  pick: 'Which number for this stone?',
  placed: (n) => `Carved: ${n}.`,
  wrong: ['Not every line makes 33. The stones that don\'t fit fall out again.', 'One line is off. The loose stones drop out.', 'Stone doesn\'t guess. Add each line again.'],
  win: 'Thirty-three, in every line. Stone respects patience.',
  clear: 'CLEAR',
  numbers: 'NUMBERS',
};

// ── Old Friend's tea stall (js/minigames/teapour.js) ──
export const TEAPOUR_TEXT = {
  id: 'teapour',
  title: 'THE ATAY POUR',
  instructions: 'Hold the A button (or hold the glass) to lift the pot; let go to lower it. Stay in the green: high enough to foam, low enough not to splash.',
  hint: 'Little lifts. Hold until the pot reaches the green, let go, hold again.',
  skip: 'Old Friend takes the pot. "Watch the wrist, not the glass." A perfect head of foam.',
  speaker: 'OLD FRIEND',
  ready: 'The glass is waiting. Lift when you\'re ready.',
  pouring: 'Steady... watch the foam.',
  win: 'Perfect foam! That\'s Larache. Take the magnet off the tray.',
  splash: ['Your shoes! Lower, lower. Again.', 'Whoa. Easy on your sneakers.', 'Tea on the tray, tea on the floor. Lower.'],
  flat: ['Flat as the sea at dawn. Higher! Again.', 'Too low. That\'s tea with no crown.', 'Higher wrist, steadier stream.'],
  again: 'Fresh glass. Go on.',
  pot: 'POT',
  foam: 'FOAM',
};

// ── MIRAGE VEIL in battle (js/ui/duel.js) ──
export const VEIL_TEXT = {
  on: (n) => `${n} splits into two shimmering shapes! Only a camera move can tell which is real.`,
  decoy: (label) => `${label} passed straight through a mirage!`,
  seen: (n) => `Click! The lens sees which shadow is real. The veil around ${n} breaks!`,
  fade: (n) => `The heat settles. ${n}'s double fades.`,
  menuDecoy: 'Would hit the decoy',
  menuSees: 'A camera move sees through the veil',
};
