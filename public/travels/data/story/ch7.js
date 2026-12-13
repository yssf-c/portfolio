// ═══════════════════════════════════════════════
// CHAPTER 7 · CONTINENTAL '27 — every line of text.
// Logic: js/story/ch7.js. Maps: js/game/maps/continental.js.
// Lines marked `// new` are written for this build (house voice, no key
// names, no brands); everything else is the editor's script
// (scratchpad neon-script-notes.md, Chapter 7). Protected lines are
// verbatim: "The repaired tendon held!", "You are a year late.", "Then you
// are right on time.", the Storyteller's line, the keepers' lines.
// ═══════════════════════════════════════════════

export const CH7_TEXT = {
  // ── The terminal, summer 2027 ──
  card: { name: 'SUMMER 2027', sub: 'OTTAWA AIR TERMINAL' }, // new
  platform: [
    'DEE: Now boarding: Paris, on time, track four.',
    'LAY: Your bags are already on the rack. Really! We checked twice.',
    'CARRY-ON: Honk.',
    'NARRATOR: The goose sets something tiny in your palm. Item 47: your spare lens cap.',
    'DEE: He kept it polished all winter. Have a good trip, sir.',
  ],
  platformAgain: ['LAY: Paris! Go! We\'ll mind the carousel.'], // new

  // ── Paris ──
  parisArrive: ['NARRATOR: The velvet rope is gone. You pocket a croissant for Lab Mate later.'],
  sacreSign: 'SACRÉ-CŒUR - Five flights of stone steps. Take a bench whenever you like.',
  bench: ['NARRATOR: You sit for a minute. Paris spreads out a little further below you.'], // new
  benchAgain: ['NARRATOR: The bench is still warm from the sun.'], // new
  painter: ['PAINTER: Steep, these steps. Want a quick round while you catch your breath?'], // new
  painterChoices: ['QUICK ROUND', 'JUST RESTING'], // new
  painterAfter: ['PAINTER: I\'ll paint you into the crowd. Little figure, halfway up.'], // new
  busker: ['BUSKER: One song for the climb? Or one round?'], // new
  buskerChoices: ['ONE ROUND', 'JUST THE SONG'], // new
  buskerAfter: ['BUSKER: Off you go. The top has the best seat in Paris.'], // new
  restLater: ['NARRATOR: You nod and keep climbing at your own pace.'], // new
  gmHello: ['LE GRAND MAÎTRE: Ah, and the ankle! A whole surgery, and still you climb. Chapeau, mon ami.'],
  gmAsk: 'LE GRAND MAÎTRE: The board is set. Shall we?', // new
  gmChoices: ['PLAY', 'NOT YET'], // new
  gmLater: ['LE GRAND MAÎTRE: The sun will wait a little. Not long.'], // new
  gmAfter: ['LE GRAND MAÎTRE: Go. The night train leaves from the boulevard.'], // new
  stepsDown: ['NARRATOR: You take the steps back down slowly, one flight at a time.'], // new

  // ── Trains ──
  conductor: {
    milan: 'CONDUCTOR: Night train to Milan. Your seat faces forward.', // new
    como: 'CONDUCTOR: Lake Como, forty minutes. Window seat on the lake side.', // new
    spezia: 'CONDUCTOR: La Spezia, along the coast. You will see the sea before the station.', // new
    alps: 'CONDUCTOR: Interlaken. Change at the border, then up into the snow.', // new
    notYet: 'CONDUCTOR: Your train isn\'t called yet. Enjoy the city.', // new
  },
  conductorAsk: 'Board the train?', // new
  conductorChoices: ['BOARD', 'NOT YET'], // new
  ride: {
    milan: 'NIGHT TRAIN TO MILAN', como: 'TRAIN TO LAKE COMO', spezia: 'TRAIN TO LA SPEZIA', alps: 'TRAIN TO INTERLAKEN', // new
    cogUp: 'COG RAILWAY TO JUNGFRAUJOCH', cogDown: 'COG RAILWAY DOWN', steamer: 'LAKE STEAMER', ferry: 'FERRY', // new
    larache: 'FLIGHT TO LARACHE', // new
  },

  // ── Milan ──
  duomoIn: ['NARRATOR: White marble spires rise like a forest above the piazza.'],
  duomoIdle: ['NARRATOR: The roof is quiet now. The Madonnina keeps watch.'], // new
  aceHello: ['TOWER ACE: Told you! Top of the next skyline. Been waiting up here ten minutes.'],
  aceAsk: 'TOWER ACE: Four-zero or three-one. Your call.', // new
  aceChoices: ['BRING IT', 'NOT YET'], // new
  aceLater: ['TOWER ACE: I\'ll be right here. Not like I\'m going anywhere. Literally.'], // new
  aceAfter: ['TOWER ACE: See you at home, champ. Save some legs for the Alps.'],

  // ── Lake Como ──
  comoSign: 'LAKE COMO FERRY - Slow boat across the water. No rush.',
  captain: ['CAPTAIN: Three villas, three postcards. Sit on the top deck and let the legs rest.'],
  captainAsk: 'Board the ferry?', // new
  captainChoices: ['ALL ABOARD', 'NOT YET'], // new
  captainWait: ['CAPTAIN: Take your postcard first. I\'ll wait. Slow boat.'], // new
  captainNext: ['CAPTAIN: Next villa. Mind the step.'], // new
  villaArrive: (name) => `NARRATOR: ${name}. Gardens down to the water, and a spot made for a postcard.`, // new
  passenger: ['PASSENGER: Long trip? Funny how the quiet days are the ones you remember best.'],
  comoDone: ['NARRATOR: Pastel towns slide past under the peaks. LAKE COMO magnet earned.'],
  villas: [
    { id: 'como_villa1', name: 'Villa Carlotta', subject: 'Villa Carlotta' }, // new
    { id: 'como_villa2', name: 'Villa del Balbianello', subject: 'Villa del Balbianello' }, // new
    { id: 'como_villa3', name: 'Villa Monastero', subject: 'Villa Monastero' }, // new
  ],

  // ── The Cinque Terre ──
  ranger: ['RANGER: Cinque Terre trail. Five villages, five coves. Where the path runs out, you swim.'], // new
  rangerAsk: 'Walk the trail?', // new
  rangerChoices: ['LET\'S GO', 'NOT YET'], // new
  barJudge: ['BAR JUDGE: Gelato stand\'s open! Pistachio gets a 9.8. Your friends flew in ahead.'],
  barJudgeAgain: ['BAR JUDGE: Still a 9.8. I don\'t hand out tens.'], // new
  keeperWait: (name) => `${name}: One round first, then you swim.`, // new
  keeperDone: (name) => `${name}: Go on, the water\'s warm.`, // new
  cinqueTrain: ['CONDUCTOR: The mountain train leaves from the last village. Interlaken by evening.'], // new

  // ── Jungfraujoch ──
  guide: ['MOUNTAIN GUIDE: Your Achilles is healed? Take the cogwheel train up. Save it for the snow.'],
  guideAsk: 'Ride the cog railway up?', // new
  guideChoices: ['UP WE GO', 'NOT YET'], // new
  guideAfter: ['MOUNTAIN GUIDE: Lucerne next? Walk the old bridge. Slowly.'], // new
  jungfrauSign: 'JUNGFRAUJOCH - TOP OF EUROPE. Snow in July.',
  iceIn: ['NARRATOR: The plateau ahead is bare blue ice, rocks frozen into it.'], // new
  summit: ['NARRATOR: Silent white plateau. Clouds below your boots. Rival Fate stands still, waiting.'],
  fateAsk: 'RIVAL FATE waits.', // new
  fateChoices: ['STEP FORWARD', 'NOT YET'], // new
  fateLater: ['NARRATOR: Fate doesn\'t move. Neither does the snow.'], // new
  fateWoke: ['NARRATOR: You catch your breath in the snow. Fate hasn\'t moved.'], // new
  yearLate: 'RIVAL FATE: You are a year late.',
  yearChoices: ['I KNOW', 'WORTH IT'],
  rightOnTime: ['RIVAL FATE: Then you are right on time.'],
  hood: [
    'NARRATOR: It turns the hourglass over and lowers its hood.',
    'NARRATOR: Underneath is Youssef, in a walking boot - the version who never rebooked.',
  ],
  gone: ['NARRATOR: He nods once, steps back into the snow, and is gone. INTERLAKEN magnet earned.'],
  cogDown: ['NARRATOR: The cog railway clicks down through the snow, tooth by tooth.'], // new

  // ── Lucerne ──
  bridgeOn: ['NARRATOR: Timber planks warm under your shoes. Every step of the Chapel Bridge, unhurried.'],
  bridgeDone: ['NARRATOR: The lake steamer whistles once. Crisp alpine air. LUCERNE magnet earned.'],
  steamer: ['CAPTAIN: Last crossing of the morning. Then the airport bus, and south.'], // new
  steamerAsk: 'Take the steamer?', // new
  steamerChoices: ['ALL ABOARD', 'NOT YET'], // new
  steamerWait: ['CAPTAIN: Walk the bridge first. We sail when you\'re done.'], // new

  // ── Rabat ──
  larache: ['NARRATOR: Larache again. The road south runs along the sea.'], // new
  storm: ['NARRATOR: South of Larache, the sandstorm is gone. Clear sky over the Atlantic.'],
  storyteller: [
    'STORYTELLER: A tendon torn, a summer lost, a year of patience — and still you came. That is the best kind of story.', // protected, verbatim
  ],
  storytellerAgain: ['STORYTELLER: Go on. The tower has waited eight hundred years. It can wait for you to look.'], // new
  magnet: ['NARRATOR: At the foot of the unfinished Hassan Tower sits the last cyan magnet.'],
  magnetDone: ['NARRATOR: RABAT magnet earned! You raise your camera for one final shot.'],

  // ── The ice rooms (set piece text: the shared hint / skip rule) ──
  ice: {
    title: 'THE ICE PLATEAU', // new
    info: (room, total) => `Ice field ${room} of ${total}. Slide until a rock stops you.`, // new
    back: ['NARRATOR: The ice carries you all the way back to the edge.'], // new
    stuck: ['NARRATOR: You slide into a drift with no way on. Back to the edge.'], // new
    hint: ['LAB MATE: Ice tiles slide until a rock stops you. Work backwards from the exit.'],
    hintMove: (dir) => `NARRATOR: From the edge, the first push goes ${({ up: 'straight up the ice', down: 'back down', left: 'to the left', right: 'to the right' })[dir] || dir}.`, // new
    skipAsk: 'The guide offers a rope line across. Take it?', // new
    retry: 'TRY AGAIN', // new
    skip: 'TAKE THE ROPE', // new
    skipLines: ['NARRATOR: You clip onto the guide\'s rope and shuffle across the ice.'], // new
  },
  // ── The Duomo roof (set piece text) ──
  roof: {
    title: 'THE DUOMO ROOF', // new
    info: (n, total) => (n >= total ? 'Up to the Madonnina.' : 'Find the way up between the spires.'), // new
    checkpoint: () => 'The halfway buttress. Ace is somewhere above.', // new
    fell: ['NARRATOR: The walkway ends at a gutter and open air. Back to the last buttress.'], // new
    caught: ['NARRATOR: Back to the stairs.'], // new
    hint: ['TOWER ACE: (calling down) Keep the gold statue ahead of you! When in doubt, go toward it.'], // new
    skipAsk: 'A roof warden points out the walkway. Follow her?', // new
    retry: 'FIND IT MYSELF', // new
    skip: 'FOLLOW HER', // new
    skipLines: ['NARRATOR: The warden walks you between the spires to the terrace stair.'], // new
  },
};

/** The HUD line for each step (what to do next, never a key name). */
export const CH7_STEPS = {
  platform: 'Dee and Lay are at the terminal gate', // new
  sacre: 'Climb the Sacré-Cœur steps (north of the Eiffel Tower)', // new
  gm: 'Le Grand Maître, at the top of the steps', // new
  milan: 'Night train to Milan: the conductor on the boulevard', // new
  duomo: 'Climb onto the Duomo roof', // new
  ace: 'Tower Ace, under the Madonnina', // new
  como: 'Train to Lake Como: the conductor in the piazza', // new
  ferry: 'The ferry captain on the Como pier', // new
  villas: 'Photograph the villas (the camera spots), then back to the ferry', // new
  spezia: 'Train to La Spezia: the conductor on the lakefront', // new
  trail: 'The ranger at the start of the Cinque Terre trail', // new
  villages: 'Five villages, five old friends', // new
  alps: 'The mountain train from the last village', // new
  guide: 'The mountain guide in Interlaken (the cog railway)', // new
  ice: 'Cross the ice plateau', // new
  fate: 'RIVAL FATE, at the top of Europe', // new
  down: 'The cog railway back down', // new
  bridge: 'Walk the Chapel Bridge in Lucerne', // new
  steamer: 'The lake steamer by the water tower', // new
  south: 'Walk south from Larache to Rabat', // new
  tower: 'The foot of the Hassan Tower', // new
};

export const CH7_LABELS = {
  villa: (name) => `Photograph ${name} (the camera spot)`, // new
  backToFerry: 'Back to the ferry captain', // new
  deck: 'The top deck', // new
  keeper: (name) => `${name}, in the next village`, // new
  gelato: 'The gelato stand', // new
  storyteller: 'The storyteller by the tower', // new
};

/** Ace's lead move for each counter type (the Duomo roof): he brought the exact counter. */
export const ACE_COUNTER_MOVES = {
  WAVE: { id: 'ace_rooftop_rain', label: 'ROOFTOP RAIN', type: 'WAVE', power: 24, line: 'TOWER ACE: Gutters full. Hope you brought a towel.' }, // new
  GRIT: { id: 'ace_marble_wall', label: 'MARBLE WALL', type: 'GRIT', power: 24, line: 'TOWER ACE: Six hundred years of marble. Try going through it.' }, // new
  GEAR: { id: 'ace_long_lens', label: 'LONG LENS', type: 'GEAR', power: 24, line: 'TOWER ACE: Borrowed a lens. Yours is better. Mine is longer.' }, // new
  SPEED: { id: 'ace_spire_sprint', label: 'SPIRE SPRINT', type: 'SPEED', power: 24, line: 'TOWER ACE: Ten minutes up here. I know every gutter.' }, // new
  GRAPH: { id: 'ace_roof_plan', label: 'ROOF PLAN', type: 'GRAPH', power: 24, line: 'TOWER ACE: Mapped the whole roof. Shortest path, right at you.' }, // new
  DELAY: { id: 'ace_long_wait', label: 'TEN-MINUTE WAIT', type: 'DELAY', power: 20, inflict: 'delayed', inflictChance: 0.35, line: 'TOWER ACE: Been waiting. Your turn to wait.' }, // new
};

export const CH7_MAP_TEXT = {
  sacrecoeur: 'SACRÉ-CŒUR', sacreSub: 'MONTMARTRE', // new
  duomo: 'DUOMO ROOF', duomoSub: 'MILANO', // new
  como: 'LAKE COMO', comoSub: 'THE SLOW FERRY', // new
  cinque: 'CINQUE TERRE', cinqueSub: 'FIVE VILLAGES', // new
  jungfrau: 'JUNGFRAUJOCH', jungfrauSub: 'TOP OF EUROPE', // new
  basilica: 'Sacré-Cœur', // new
  basilicaInfo: 'The white basilica on top of Montmartre. The doors are open; the view is outside.', // new
  station: 'Jungfraujoch Station', // new
  stationInfo: 'The highest railway station in Europe. The cog train waits for its next run.', // new
  villa: 'Villa', villaInfo: 'A villa garden running down to the lake.', // new
  village: 'Village house', villageInfo: 'Pastel walls, green shutters, washing on a line.', // new
  gelato: 'GELATO', // new
};
