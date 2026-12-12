// ═══════════════════════════════════════════════
// PROLOGUE · 47 ITEMS — every line of the chapter.
// Lines are 'SPEAKER: text' (no speaker = narrator).
// The editor's script (neon-script-notes) in voices;
// key names are never spoken (build spec ruling 7).
// Chapter logic: js/story/prologue.js
// ═══════════════════════════════════════════════

export const PROLOGUE_TEXT = {
  wake: [
    'Morning light on the fridge. Twenty-two faint outlines wait on the door.',
    'Packing list on the counter: 47 items. Forty-four crossed off.',
  ],

  fridge: ['Twenty-two empty outlines. Every one of them a city you mean to stick here.'],
  fridgeAgain: ['Still empty. Not for long.'],

  counter: ['Packing list on the counter: 47 items. Forty-four crossed off.', 'Three left to grab: trail runners by the shelf, the camera on the desk, the chess set on the table.'],
  counterDone: ['Item 47: Spare lens cap. Already clipped to the strap.', 'That\'s the list. All 47.'],
  runners: ['Item 45: Trail Runners. Hold the run button to run.'],
  camera: ['Item 46: Your camera, battery full. Press the camera button at viewpoints to snap a postcard.'],
  chess: ['Travel chess set. Magnetic board. Does nothing yet.'],
  itemsLeft: (n) => `${n} more on the list.`,
  notYet: ['The list says three more items first. Trail runners, camera, chess set.'],

  door: ['Out the door. Ottawa smells like cut grass and jet fuel.'],

  hoopAsk: 'The driveway hoop. Rusty rim, crooked net. Take one shot?',
  hoopChoices: ['TAKE THE SHOT', 'MAYBE LATER'],
  hoopMade: ['Clean off the rim and in. Good omen.'],
  hoopMissed: ['Back iron. Good thing this is a travel trip.'],
  hoopDone: ['The hoop creaks. One shot was the deal.'],

  parliament: ['Parliament Hill. Stand on the viewfinder and snap it with the camera button.'],
  postcard: ['A postcard of home. The first page of the album.'],

  atlas: [
    'PROF. ATLAS: Ah, YOUSSEF! Ready to put real cities over those empty outlines?',
    'PROF. ATLAS: Here. A fresh passport. Eight empty boxes, one stamp per Keeper.',
    'A yellowed corner of an old boarding pass sticks out of Atlas\'s coat.',
    'PROF. ATLAS: Hm? Oh, just an old receipt. Never mind that.',
  ],
  styleAsk: 'PROF. ATLAS: Tell me, YOUSSEF. What kind of traveller are you?',
  styleChoices: ['I GO FOR THE WATER', 'I GO FOR THE ROAD', 'I GO FOR THE TABLE'],
  style: {
    water: ['PROF. ATLAS: Splendid! Salt air suits you. Wave moves hit harder.'],
    road: ['PROF. ATLAS: Ah, the open highway! Your strikes will find sharper angles.'],
    table: ['PROF. ATLAS: A wise answer. Good food and tea steady you every turn.'],
  },
  stylePassive: (name) => `Travel Style: ${name}. It rides along in every battle.`,
  atlasLab: ['PROF. ATLAS: Stop by the Graph Lab before the terminal. Your lab mate is waving.'],
  atlasAfter: ['PROF. ATLAS: The Graph Lab first, then the terminal. West is waiting.'],
  atlasAfterLab: ['PROF. ATLAS: Somebody walked up from Toronto to see you off. Loudly.'],
  atlasLater: ['PROF. ATLAS: Gate 4, YOUSSEF. The Air Terminal, east side of the plaza.'],

  lab: [
    'LAB MATE: YOUSSEF! Before you fly, humour me. One quick proof on the whiteboard.',
  ],
  labFight: ['LAB MATE: Practice bout? Winner gets bragging rights. Loser brings croissants.'],
  labWon: ['LAB MATE: Q.E.D. Clean proof! Now go collect data. And bring croissants.'],
  labLost: ['LAB MATE: Counter-example found. Rest up and run the proof again.'],
  labAfter: ['LAB MATE: Q.E.D. when you\'re back. Bring croissants.'],
  labBusy: ['LAB MATE: Atlas first! He\'s got your passport.'],

  ace: [
    'TOWER ACE: Yo! Walked up from Toronto just to beat you to the terminal.',
    'TOWER ACE: First flight\'s west, right? Bet I clear the coast faster than you.',
  ],
  aceWon: ['TOWER ACE: One-zero to you. I\'m counting. See you at the next skyline!'],
  aceLost: ['TOWER ACE: One-zero to me! Don\'t sweat it - Atlas has tea on the plaza.'],
  aceHeal: ['PROF. ATLAS: Splendid footwork, both of you! Here, catch your breath before boarding.'],
  aceAfter: ['TOWER ACE: I\'m heading home to Toronto. Come up the CN Tower sometime. If you dare.'],
  aceWait: ['TOWER ACE: Lab first? Fine. I\'ll stretch.'],

  terminal: [
    'Two figures in hi-vis vests peer up at the departures board.',
    'A Canada goose in a tiny lanyard stands beside them, nodding once.',
    'DEE: Looks tight. Too tight.',
    'LAY: I\'ll just tap the refresh button.',
    'CARRY-ON: HONK.',
    'The goose steps neatly past your bag. Something clicks off your camera.',
    'They stroll out. One line on the board flips from ON TIME to DELAYED.',
  ],
  boardAsk: 'Flight to Vancouver is boarding at Gate 4. Head west?',
  boardChoices: ['BOARD FLIGHT', 'WAIT A MINUTE'],
  boardWait: ['Take your time. Gate 4 holds for you. Just talk to the terminal when you\'re ready.'],
  squadEarly: ['SQUAD MATE: You fly out today? Go! When you\'re back, the CN Tower is waiting. Tower Ace says nobody beats his EdgeWalk time.'],
  terminalEarly: ['OTTAWA AIR TERMINAL. Gate 4 boards later today. Atlas wanted to see you first.'],

  signs: {
    ottawa: 'OTTAWA - HOME TOWN. Parliament Hill ahead. Graph Lab west. Clinic south.',
    terminal: 'OTTAWA AIR TERMINAL - Departures: VANCOUVER (BOARDING). PARIS (2026).',
  },
};

/** HUD steps, in order. */
export const PROLOGUE_STEPS = {
  fridge: 'Check the fridge',
  items: (n) => `Pack the last three items (${n}/3)`,
  list: 'Tick off the packing list on the counter',
  outside: 'Head out the front door',
  parliament: 'Snap a postcard of Parliament Hill',
  atlas: 'Meet Prof. Atlas on the plaza',
  lab: 'Visit Lab Mate at the Graph Lab',
  ace: 'Someone is waiting on the plaza',
  terminal: 'Head to the Ottawa Air Terminal',
};
