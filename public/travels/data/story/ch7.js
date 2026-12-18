// ═══════════════════════════════════════════════
// CHAPTER 7 · CONTINENTAL '27 — every line of text.
// Logic: js/story/ch7.js. Maps: js/game/maps/continental.js.
// House voice, no key names, no brands. Kept word for word: "You are a
// year late.", "Then you are right on time.", the Storyteller's line.
// ═══════════════════════════════════════════════

export const CH7_TEXT = {
  // ── The terminal, summer 2027 ──
  card: { name: 'SUMMER 2027', sub: 'OTTAWA AIR TERMINAL' },
  platform: [
    'DEE: Now boarding: Paris, on time, Gate 4.',
    'LAY: Your bag cleared the sizer. Really! We checked it twice. Out of habit.',
    'CARRY-ON: *waddles forward, very formal*',
    'The goose sets something tiny in your palm. Item 47: your spare lens cap, polished.',
    'DEE: She kept it all winter. Have a good trip, sir. Genuinely.',
  ],
  platformAgain: ['LAY: Paris! Go! We\'ll mind the carousel. Somebody has to.'],

  // ── Paris ──
  parisArrive: ['Paris again. The velvet rope is gone.', 'You pocket a croissant for Lab Mate. It will not survive the trip.'],
  sacreSign: 'SACRÉ-CŒUR - Five flights of stone steps. Take a bench whenever you like.',
  bench: ['You sit a minute and listen. Bells, scooters, someone practising scales. The light turns gold.'],
  benchAgain: ['The bench is still warm. The roofs below have gone from grey to gold to pink.'],
  painter: ['PAINTER: You climb like someone counting steps. Sit. A quick round while the light changes?'],
  painterChoices: ['QUICK ROUND', 'JUST RESTING'],
  painterAfter: ['PAINTER: I\'ll paint you into the crowd. Little figure, halfway up, not hurrying.'],
  busker: ['BUSKER: I play one song per landing. You\'re two landings in. One round, or the song?'],
  buskerChoices: ['ONE ROUND', 'JUST THE SONG'],
  buskerAfter: ['BUSKER: Off you go. The top step is the best seat in Paris, and it\'s free.'],
  restLater: ['You nod and keep climbing, at your own pace.'],
  gmHello: ['LE GRAND MAÎTRE: And the ankle. A whole surgery, and still you took the steps. Chapeau.', 'LE GRAND MAÎTRE: Sit. And this time, mon ami, watch the knight forks.'],
  gmAsk: 'LE GRAND MAÎTRE: The board is set. Shall we?',
  gmChoices: ['PLAY', 'NOT YET'],
  gmLater: ['LE GRAND MAÎTRE: The sun will wait a little. Not long. It has other appointments.'],
  gmAfter: ['LE GRAND MAÎTRE: A good game. Go. The night train leaves from the boulevard.'],
  stepsDown: ['You take the steps down slowly, one flight at a time. The city lights come on as you go.'],

  // ── Trains ──
  conductor: {
    milan: 'CONDUCTOR: Night train to Milan. Your seat faces forward. Sleep if you can.',
    como: 'CONDUCTOR: Lake Como, forty minutes. Sit on the left. Trust me.',
    spezia: 'CONDUCTOR: La Spezia. You\'ll smell the sea before you see the station.',
    alps: 'CONDUCTOR: Interlaken. Change at the border, then up into the snow.',
    notYet: 'CONDUCTOR: Your train isn\'t called yet. Enjoy the city.',
    // the Milan conductor, for a traveller who walked (or flew) off mid-day
    backComo: 'CONDUCTOR: Left the lake early? The ferry\'s still running. Back you go.',
    backCinque: 'CONDUCTOR: The coast isn\'t finished with you. Back to the villages?',
  },
  conductorAsk: 'Board the train?',
  conductorChoices: ['BOARD', 'NOT YET'],
  ride: {
    milan: 'NIGHT TRAIN TO MILAN', como: 'TRAIN TO LAKE COMO', backComo: 'BACK TO LAKE COMO', backCinque: 'BACK TO THE CINQUE TERRE', spezia: 'TRAIN TO LA SPEZIA', alps: 'TRAIN TO INTERLAKEN',
    cogUp: 'COG RAILWAY TO JUNGFRAUJOCH', cogDown: 'COG RAILWAY DOWN', steamer: 'LAKE STEAMER', ferry: 'FERRY',
    larache: 'FLIGHT TO LARACHE',
  },

  // ── Milan ──
  duomoIn: ['White marble spires, a whole forest of them, over the piazza. Up there, someone waves.'],
  duomoIdle: ['The roof is quiet now. The gold Madonnina keeps watch over the pigeons.'],
  aceHello: ['TOWER ACE: Told you! Top of the next skyline. Been up here ten minutes.', 'TOWER ACE: ...You actually came. Whole ocean, whole year.'],
  aceAsk: 'TOWER ACE: Four-zero or three-one. Your call.',
  aceChoices: ['BRING IT', 'NOT YET'],
  aceLater: ['TOWER ACE: I\'ll be right here. On a roof. Where else would I be.'],
  aceAfter: ['TOWER ACE: Good game. See you at home. Save some legs for the Alps.'],

  // ── Lake Como ──
  comoSign: 'LAKE COMO FERRY - Slow boat across the water. No rush. Really, none.',
  captain: ['CAPTAIN: Three villas, three postcards. Top deck. Let the legs rest.'],
  captainAsk: 'Board the ferry?',
  captainChoices: ['ALL ABOARD', 'NOT YET'],
  captainWait: ['CAPTAIN: Take your postcard first. I\'ll wait. It\'s a slow boat.'],
  captainNext: ['CAPTAIN: Next villa. Mind the step.'],
  villaArrive: (name) => `${name}. Gardens all the way down to the water, and one spot made for a postcard.`,
  passenger: ['PASSENGER: Long trip? Funny. It\'s always the slow days I remember.'],
  comoDone: ['Pastel towns slide past under the peaks. Green water, white wake. The LAKE COMO magnet.'],
  villas: [
    { id: 'como_villa1', name: 'Villa Carlotta', subject: 'Villa Carlotta' },
    { id: 'como_villa2', name: 'Villa del Balbianello', subject: 'Villa del Balbianello' },
    { id: 'como_villa3', name: 'Villa Monastero', subject: 'Villa Monastero' },
  ],

  // ── The Cinque Terre ──
  ranger: ['RANGER: Five villages, lemon trees all the way. Where the path runs out, you swim.'],
  rangerAsk: 'Walk the trail?',
  rangerChoices: ['LET\'S GO', 'NOT YET'],
  barJudge: ['BAR JUDGE: Pistachio gelato: 9.8. Your friends flew in ahead of you. I scored their landings.'],
  barJudgeAgain: ['BAR JUDGE: Still a 9.8. I don\'t give tens. Nobody gets a ten.'],
  keeperWait: (name) => `${name}: One round first. Then you swim.`,
  keeperDone: (name) => `${name}: Go on. The water\'s warm.`,
  cinqueTrain: ['CONDUCTOR: The mountain train leaves from the last village. Interlaken by evening.'],

  // ── Jungfraujoch ──
  guide: ['MOUNTAIN GUIDE: Healed Achilles? Good. Take the cog train up. Save the legs for the snow.'],
  guideAsk: 'Ride the cog railway up?',
  guideChoices: ['UP WE GO', 'NOT YET'],
  guideAfter: ['MOUNTAIN GUIDE: Lucerne next? Walk the old bridge. Slowly. It\'s older than you think.'],
  jungfrauSign: 'JUNGFRAUJOCH - TOP OF EUROPE. Snow in July.',
  iceIn: ['Bare blue ice ahead, rocks frozen into it. The snow at the edge crunches under your boots.'],
  summit: ['A silent white plateau. The clouds are below you. Rival Fate stands in the snow, waiting.'],
  fateAsk: 'RIVAL FATE waits.',
  fateChoices: ['STEP FORWARD', 'NOT YET'],
  fateLater: ['Fate doesn\'t move. Neither does the snow.'],
  fateWoke: ['You get your breath back in the snow. Fate hasn\'t moved.'],
  yearLate: 'RIVAL FATE: You are a year late.',
  yearChoices: ['I KNOW', 'WORTH IT'],
  rightOnTime: ['RIVAL FATE: Then you are right on time.'],
  hood: [
    'It sets the hourglass down in the snow and lowers its hood.',
    'Underneath is Youssef, in a walking boot. The one who never rebooked.',
  ],
  gone: ['He nods once, steps back into the snow, and is gone.', 'One set of footprints on the plateau. Yours. The INTERLAKEN magnet.'],
  cogDown: ['The cog railway clicks down through the snow, tooth by tooth.'],

  // ── Lucerne ──
  bridgeOn: ['Old timber, warm under your shoes. You take the whole Chapel Bridge without hurrying once.'],
  bridgeDone: ['The lake steamer whistles once across the water. The LUCERNE magnet.'],
  steamer: ['CAPTAIN: Last crossing of the morning. Then the airport bus, and south.'],
  steamerAsk: 'Take the steamer?',
  steamerChoices: ['ALL ABOARD', 'NOT YET'],
  steamerWait: ['CAPTAIN: Walk the bridge first. We sail when you\'re done.'],

  // ── Rabat ──
  larache: ['Larache again. Grilled fish on the port. The road south runs along the sea.'],
  storm: ['South of Larache, the sandstorm has gone. Nothing but clear sky over the Atlantic.'],
  storyteller: [
    'STORYTELLER: مرحبا بيك يا يوسف',
    'STORYTELLER: You made it. Come sit a minute.',
  ],
  storytellerAgain: ['STORYTELLER: Started in 1195, stopped halfway. Eight hundred years, still standing. Go and look.'],
  magnet: ['At the foot of the unfinished Hassan Tower, the last magnet.'],
  magnetDone: ['The RABAT magnet, warm from the sun. You raise the camera for one last shot.'],

  // ── The ice rooms (set piece text: the shared hint / skip rule) ──
  ice: {
    title: 'THE ICE PLATEAU',
    info: (room, total) => `Ice field ${room} of ${total}. Slide until a rock stops you.`,
    back: ['The ice carries you all the way back to the edge. Smoothly. Insultingly.'],
    stuck: ['You slide into a drift with no way out. Back to the edge.'],
    hint: ['LAB MATE (TEXT): Ice tiles slide until a rock stops you. Work backwards from the exit.'],
    hintMove: (dir) => `From the edge, the first push goes ${({ up: 'straight up the ice', down: 'back down', left: 'to the left', right: 'to the right' })[dir] || dir}.`,
    skipAsk: 'The guide offers a rope line across. Take it?',
    retry: 'TRY AGAIN',
    skip: 'TAKE THE ROPE',
    skipLines: ['You clip onto the guide\'s rope and shuffle across the ice.'],
  },
  // ── The Duomo roof (set piece text) ──
  roof: {
    title: 'THE DUOMO ROOF',
    info: (n, total) => (n >= total ? 'Up to the Madonnina.' : 'Find the way up between the spires.'),
    checkpoint: () => 'The halfway buttress. Ace is somewhere above, whistling.',
    fell: ['The walkway ends at a gutter and open air. Back to the last buttress.'],
    caught: ['A warden waves you off a closed walkway. Back to the stairs.'],
    hint: ['TOWER ACE: (calling down) Keep the gold statue in front of you! When in doubt, go toward her!'],
    skipAsk: 'A roof warden points out the walkway. Follow her?',
    retry: 'FIND IT MYSELF',
    skip: 'FOLLOW HER',
    skipLines: ['The warden walks you between the spires to the terrace stair.'],
  },
};

/** The HUD line for each step (what to do next, never a key name). */
export const CH7_STEPS = {
  platform: 'Dee and Lay at the terminal gate',
  sacre: 'Climb the steps of Sacré-Cœur',
  gm: 'Le Grand Maître, at the top',
  milan: 'Night train to Milan',
  duomo: 'Climb onto the Duomo roof',
  ace: 'Tower Ace, under the Madonnina',
  como: 'Train to Lake Como',
  ferry: 'The ferry captain on the pier',
  villas: 'Photograph the three villas',
  spezia: 'Train to La Spezia',
  trail: 'The ranger at the trailhead',
  villages: 'Five villages, five old friends',
  alps: 'Mountain train to Interlaken',
  guide: 'The guide at the cog railway',
  ice: 'Cross the ice plateau',
  fate: 'RIVAL FATE, at the top of Europe',
  down: 'The cog railway back down',
  bridge: 'Walk the Chapel Bridge in Lucerne',
  steamer: 'The steamer by the water tower',
  south: 'South from Larache to Rabat',
  tower: 'The foot of the Hassan Tower',
};

export const CH7_LABELS = {
  villa: (name) => `Photograph ${name}`,
  backToFerry: 'Back to the ferry captain',
  deck: 'The top deck',
  keeper: (name) => `${name}, next village`,
  gelato: 'The gelato stand',
  storyteller: 'The storyteller by the tower',
};

/** Ace's lead move for each counter type (the Duomo roof): he brought the exact counter. */
export const ACE_COUNTER_MOVES = {
  WAVE: { id: 'ace_rooftop_rain', label: 'ROOFTOP RAIN', type: 'WAVE', power: 24, line: 'TOWER ACE: Gutters full. Hope you brought a towel.' },
  GRIT: { id: 'ace_marble_wall', label: 'MARBLE WALL', type: 'GRIT', power: 24, line: 'TOWER ACE: Six hundred years of marble. Try going through it.' },
  GEAR: { id: 'ace_long_lens', label: 'LONG LENS', type: 'GEAR', power: 24, line: 'TOWER ACE: Borrowed a lens. Yours is better. Mine is longer.' },
  SPEED: { id: 'ace_spire_sprint', label: 'SPIRE SPRINT', type: 'SPEED', power: 24, line: 'TOWER ACE: Ten minutes up here. I know every gutter.' },
  GRAPH: { id: 'ace_roof_plan', label: 'ROOF PLAN', type: 'GRAPH', power: 24, line: 'TOWER ACE: Mapped the whole roof. Shortest path, right at you.' },
  DELAY: { id: 'ace_long_wait', label: 'TEN-MINUTE WAIT', type: 'DELAY', power: 20, inflict: 'delayed', inflictChance: 0.35, line: 'TOWER ACE: Been waiting. Your turn to wait.' },
};

export const CH7_MAP_TEXT = {
  sacrecoeur: 'SACRÉ-CŒUR', sacreSub: 'MONTMARTRE',
  duomo: 'DUOMO ROOF', duomoSub: 'MILANO',
  como: 'LAKE COMO', comoSub: 'THE SLOW FERRY',
  cinque: 'CINQUE TERRE', cinqueSub: 'FIVE VILLAGES',
  jungfrau: 'JUNGFRAUJOCH', jungfrauSub: 'TOP OF EUROPE',
  basilica: 'Sacré-Cœur',
  basilicaInfo: 'The white basilica on top of Montmartre. The doors are open; the view is outside.',
  station: 'Jungfraujoch Station',
  stationInfo: 'The highest railway station in Europe. The cog train waits for its next run.',
  villa: 'Villa', villaInfo: 'A villa garden running down to the lake.',
  village: 'Village house', villageInfo: 'Pastel walls, green shutters, washing on a line.',
  gelato: 'GELATO',
};
