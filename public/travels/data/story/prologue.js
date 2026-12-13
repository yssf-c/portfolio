// ═══════════════════════════════════════════════
// PROLOGUE · 47 ITEMS — every line of the chapter.
// Lines are 'SPEAKER: text' (no speaker = narrator).
// The editor's script (neon-script-notes) in voices;
// key names are never spoken (build spec ruling 7).
// Chapter logic: js/story/prologue.js
// ═══════════════════════════════════════════════

export const PROLOGUE_TEXT = {
  wake: ['Forty-seven things on the list. Three still lying around the house.'],

  fridge: ['Twenty-two outlines on cold white steel. You know where the first one goes.'],
  fridgeAgain: ['Still white. Cold under your palm. Not for long.'],

  counter: ['Forty-four items crossed off, in three different pens.', 'Three to go: runners by the shelf, camera on the desk, chess set on the table.'],
  counterDone: ['Item 47: spare lens cap. Already clipped to the camera strap.', 'That\'s the list. All 47, one bag.'],
  runners: ['Item 45: trail runners, laced loose. Hold the run button to run.'],
  camera: ['Item 46: the A7III. Battery full, strap frayed at one lug.', 'At any viewpoint, the camera button turns the view into a postcard.'],
  chess: ['Travel chess set. Magnetic board, one pawn that never quite sticks. Does nothing yet.'],
  itemsLeft: (n) => `${n} more on the list.`,
  notYet: ['The list isn\'t done. Runners, camera, chess set: not all in the bag yet.'],

  door: ['Out the door. Ottawa smells like cut grass and jet fuel.'],

  hoopAsk: 'The driveway hoop. Orange rim, crooked net. One shot before the airport?',
  hoopChoices: ['TAKE THE SHOT', 'MAYBE LATER'],
  hoopMade: ['Up on your toes, release. Net only.'],
  hoopMissed: ['Back iron. The ball rolls under the car. You have a plane to catch.'],
  hoopDone: ['One shot was the deal. The hoop will keep.'],

  parliament: ['Parliament Hill. Stand on the viewfinder and use the camera button.'],
  postcard: ['A postcard of home. Page one of the album.'],

  atlas: [
    'PROF. ATLAS: There you are. I\'ve had the west-coast pins out since breakfast.',
    'PROF. ATLAS: Eight spaces. One stamp per Keeper. Go on, put your name in it.',
    'The yellowed corner of an old boarding pass sticks out of Atlas\'s coat pocket.',
    'PROF. ATLAS: Hm? Old receipt. Never mind that.',
  ],
  styleAsk: 'PROF. ATLAS: One question for the file. What kind of traveller are you?',
  styleChoices: ['I GO FOR THE WATER', 'I GO FOR THE ROAD', 'I GO FOR THE TABLE'],
  style: {
    water: ['PROF. ATLAS: Water. Good. Salt air suits you, and WAVE moves will hit harder.'],
    road: ['PROF. ATLAS: The road. Then your strikes will find the sharper angles.'],
    table: ['PROF. ATLAS: The table. Wise. Good food and tea will steady you every turn.'],
  },
  stylePassive: (name) => `Travel Style: ${name}. It rides along in every battle.`,
  atlasLab: ['PROF. ATLAS: Graph Lab before the terminal. Your lab mate has been waving for a while.'],
  atlasAfter: ['PROF. ATLAS: Lab first, then the terminal. The west coast will keep.'],
  atlasAfterLab: ['PROF. ATLAS: Someone came all the way from Toronto to see you off. Loudly.'],
  atlasLater: ['PROF. ATLAS: Gate 4. The Air Terminal, east side of the plaza. Go on.'],

  lab: ['LAB MATE: One proof before you go. Loser brings croissants.'],
  labFight: ['LAB MATE: Whiteboard checked. Now run the proof live.'],
  labWon: ['LAB MATE: Q.E.D. Clean. Go collect data. I\'ll take an almond croissant.'],
  labLost: ['LAB MATE: Counter-example found. Rest, then run the proof again.'],
  labAfter: ['LAB MATE: Send data. Croissants can come later. Not much later.'],
  labBusy: ['LAB MATE: Atlas first. He has your passport, and opinions.'],

  ace: [
    'TOWER ACE: Came up from Toronto just to beat you to the terminal.',
    'TOWER ACE: One backpack, zero bag fees. I\'ll beat you to the next skyline, too.',
  ],
  aceWon: ['TOWER ACE: One-zero you. I\'m keeping score. See you at the next skyline.'],
  aceLost: ['TOWER ACE: One-zero me. Don\'t sulk. Atlas brought tea.'],
  aceHeal: ['PROF. ATLAS: Lovely footwork, both of you. Sit. Drink something before boarding.'],
  aceAfter: ['TOWER ACE: I\'m off home. Come up the CN Tower sometime. The outside of it.'],
  aceWait: ['TOWER ACE: Lab first? Fine. I\'ll stretch.'],

  terminal: [
    'Two figures in hi-vis vests squint up at the departures board.',
    'A Canada goose in a tiny lanyard stands between them, reading it too.',
    'DEE: Looks tight. Too tight.',
    'LAY: I\'ll just tap refresh.',
    'CARRY-ON: HONK.',
    'The goose steps past your bag. Something clicks off your camera strap.',
    'They stroll off. One line on the board flips from ON TIME to DELAYED.',
  ],
  boardAsk: 'Vancouver, boarding at Gate 4. Head west?',
  boardChoices: ['BOARD FLIGHT', 'WAIT A MINUTE'],
  boardWait: ['Gate 4 isn\'t going anywhere. Come back to the terminal door when you\'re ready.'],
  squadEarly: ['SQUAD MATE: Flying out today? Go. And when you\'re back, beat Ace\'s EdgeWalk time.'],
  terminalEarly: ['OTTAWA AIR TERMINAL. Gate 4 boards later today. Atlas wanted a word first.'],

  signs: {
    ottawa: 'OTTAWA - HOME. Parliament Hill ahead. Graph Lab west. Clinic south.',
    terminal: 'OTTAWA AIR TERMINAL - Departures: VANCOUVER (BOARDING). PARIS (2026).',
  },
};

/** HUD steps, in order. */
export const PROLOGUE_STEPS = {
  fridge: 'Check the fridge',
  items: (n) => `Pack the last three items (${n}/3)`,
  list: 'Tick off the packing list',
  outside: 'Head out the front door',
  parliament: 'Snap Parliament Hill',
  atlas: 'Meet Prof. Atlas on the plaza',
  lab: 'Find Lab Mate at the Graph Lab',
  ace: 'Someone is waiting on the plaza',
  terminal: 'Head to the Air Terminal',
};
