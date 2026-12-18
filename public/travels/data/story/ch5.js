// ═══════════════════════════════════════════════
// CHAPTER 5 · NEW YORK — AT THE BUZZER — every line.
// Lines are 'SPEAKER: text' (no speaker = narrator).
// The ushers', Lt. Final Call's and Director
// Standby's battle lines live in data/story/foes.js.
// Standby never uses an exclamation mark. No jokes
// after her admission. Narration never names a key.
// Real teams, players and arenas stay unnamed: "the
// Arena", "the home team".
// Chapter logic: js/story/ch5.js
// ═══════════════════════════════════════════════

export const CH5_TEXT = {
  // ── Ottawa: off to New York ──
  aceGo: [
    'TOWER ACE: Bag packed? Good. Flight\'s boarding, and the window seat is legally mine.',
  ],
  goAsk: 'Fly to New York with Tower Ace?',
  goChoices: ['LET\'S GO', 'ONE MINUTE'],
  goLater: ['TOWER ACE: One minute. After that, your pretzels are mine.'],
  flightLabel: 'OTTAWA → NEW YORK',

  // ── Tourist hour ──
  arrive: ['Manhattan at night. Every window lit, steam from the grates, pretzels on every corner.'],
  sliceSign: ['SIGN: ONE-DOLLAR SLICE - Rest stop. Fold it down the middle.'],
  slice: ['You fold it down the middle. Grease runs to your elbow. Worth it.'],
  ace40: ['TOWER ACE: Forty minutes to tip-off! And word is there\'s one souvenir cart the Collector missed.'],
  aceSubway: ['TOWER ACE: Subway\'s right there. I\'ll hold our place outside the Arena. Don\'t be late.'],
  lab: ['LAB MATE (TEXT): It\'s Dijkstra. Take the express.'],
  subwayAsk: 'Plan the ride to the souvenir cart and back?',
  subwayChoices: ['READ THE MAP', 'NOT YET'],
  subwayLater: ['The subway map is at the top of the stairs. The tip-off clock is everywhere.'],
  subwayDone: ['The trains rattle on under the street. You have what you came for.'],
  cartEarly: ['A souvenir cart, shuttered for now. A sign on the umbrella: BACK AFTER THE NEXT TRAIN.'],
  vendor: ['VENDOR: Last New York magnet on the island. Linen-suit guy walked right past it. Didn\'t even look.'],
  magnet: ['The NEW YORK magnet. And a new move: BUZZER BEATER.'],
  back: ['Back up the stairs with minutes to spare. Ace is waving two tickets at the Arena doors.'],
  aceDoors: ['TOWER ACE: Cutting it close! Love it. Section 112, go go go.'],
  arenaEarly: ['TOWER ACE: I\'m not walking in there without a magnet hunter. Cart first!'],
  vendorAfter: ['VENDOR: That was the last one. Linen suit\'s gonna be furious.'],

  // ── Tip-off ──
  seatHint: ['Section 112. Your seats are on the aisle, two rows up from the floor.'],
  tipoff: ['Section 112. Organ swelling, sneakers squeaking, twenty thousand people all talking at once.'],
  tipoffBand: ['Horns blast on every home-team bucket. The whole row jumps up, sits, jumps up again.'],
  possession: ['TOWER ACE: Possession fourteen. Home team\'s up four. Best weekend idea I ever had.'],
  possession2: ['TOWER ACE: They just ran the same play twice. It worked twice. I\'m stealing it.'],
  firstQuarter: [
    'Every screen in the Arena cuts to black. Then a soft two-note chime, the kind airports use.',
  ],
  standbyScreen: [
    'DIRECTOR STANDBY: Good evening. All departures, worldwide, are now on ground stop.',
    'DIRECTOR STANDBY: For your comfort, the exits are locked.',
    'DIRECTOR STANDBY: Please remain seated. Indefinitely.',
  ],
  groundStop: ['The screens go red, bank by bank. Every phone in the row lights up. Same two words.'],
  boards: ['GROUND STOP. Under it, the departures roll past and flip, row by row. PARIS - CANCELLED.'],
  collectorSpot: ['TOWER ACE: The owner\'s box. Linen suit. That\'s the Collector!'],
  collector: ['COLLECTOR: My invoice is settled. Dreadful sightlines anyway. Goodnight.'],
  collectorGone: ['The linen suit is gone before the screens come back. He never stays for the second half.'],
  aceGo2: ['TOWER ACE: Come on. Control room\'s past the concourse. We\'re getting your flight back.'],
  doorsLocked: ['The exits are locked. Twenty thousand people in the half-dark, faces lit blue by phones.'],
  aceFollow: ['Tower Ace is right behind you.'],

  // ── The concourse: the ushers ──
  concourse: ['An empty concourse. The PA hums with nothing to say. Three usher blazers by the staff door.'],
  ushers: [
    'DEE: Now boarding: nobody, anywhere, tonight.',
    'LAY: Please remain in section 112 until next Tuesday. Or the one after.',
    'CARRY-ON: *stares at your bag, then at the sizer, then at your bag*',
  ],
  ushersAsk: 'The ushers are blocking the staff door. Battle them?',
  ushersChoices: ['TICKETS, PLEASE', 'NOT YET'],
  ushersLater: ['DEE: Take your time! We have all night. Literally. It\'s in the policy.'],
  ushersAgain: 'DEE: Back again? Please present your no-ticket.',
  ushersDown: [
    'DEE: Gate change! All staff to Terminal B!',
    'LAY: We\'re in a basketball arena, Dee! There\'s no Terminal B!',
    'CARRY-ON: *drops lanyard on the floor, walks cleanly out the side door*',
  ],
  lanyard: ['A tiny staff lanyard on the floor. Goose-sized. The staff door swings open.'],
  staffDoorShut: ['STAFF ONLY. Three ushers in the way, all smiling.'],
  stand: ['A warm pretzel from the concession stand. Back on your feet.'],
  standEarly: ['The concession stand smells like butter and salt. The line is twenty deep and not moving.'],
  merch: ['Home-team jerseys, foam fingers, a bobblehead of nobody in particular.'],
  streetLocked: ['The street doors are chained from outside. Every exit sign is dark.'],
  tunnelsLocked: ['The door to the concourse has sealed behind you. Forward, then.'],

  // ── The service tunnels: shot-clock rooms ──
  tunnels: ['Concrete, pipes, a red shot clock over every door. Switch plates in each room open the next.'],
  tunnelLab: ['LAB MATE (TEXT): Shortest path under a deadline. Ignore side rooms; hit switches on the line.'],
  tunnelAce: ['TOWER ACE: Clock\'s running! Twenty-four seconds a room. Move!'],
  tunnelRule: ['Light every real switch plate to open the door. Hit zero and the room resets.'],
  shot: {
    title: 'SERVICE TUNNELS',
    info: (room, total, sec) => `ROOM ${Math.min(room + 1, total)}/${total}  :${String(Math.max(0, sec)).padStart(2, '0')}`,
    switchOn: (n, total) => `Switch ${n} of ${total}. Click.`,
    decoy: 'Click. Nothing happens. A side room.',
    room: (i, total) => `Through! Room ${i + 1} of ${total}. Clock reset.`,
    buzzer: ['BZZZT. The shot clock hits zero and the door seals. Back to the start of the room.'],
    caught: ['A side-room door slams behind you. By the time it opens, the clock has reset.'],
    hint: ['LAB MATE (HINT): Every real plate sits on the main line. Skip side rooms. Plates, door, run.'],
    skipAsk: 'Let Tower Ace call out the switches?',
    retry: 'TRY AGAIN',
    skip: 'FOLLOW ACE',
    skipLines: ['TOWER ACE: Left plate! Now the door! Go, go, go!', 'He counts every second out loud, badly. You make it with one to spare.'],
  },
  tunnelsDone: ['The last door rolls up on a steel ladder. Above it, the catwalk.'],
  tunnelsBack: ['The tunnel doors all hang open now. Every shot clock reads 00.'],

  // ── The catwalk ──
  console: ['Faders, monitors, a coffee gone cold. Every monitor shows the same two words.'],
  boardLook: ['The scoreboard hangs over centre court, red on all four faces.'],
  boardGreen: ['The scoreboard is green now. Nobody is looking at it.'],
  catwalk: ['Steel grating, forty metres up. Far below, one figure on centre court, perfectly still.'],
  catwalkAce: ['TOWER ACE: That\'s her. Don\'t look down. Okay, I looked down. Booth\'s at the end.'],

  // ── The control room: Lt. Final Call ──
  booth: ['LT. FINAL CALL: Attention! Unauthorised entry in the booth! Boarding is closing! Closed!'],
  boothAsk: 'Lt. Final Call is between you and the master switch. Battle?',
  boothChoices: ['BOARD NOW', 'NOT YET'],
  boothLater: ['LT. FINAL CALL: Remain where you are! An announcement will follow! Shortly! Possibly!'],
  boothAgain: 'LT. FINAL CALL: This is a repeat announcement! Battle?',
  boothDown: ['LT. FINAL CALL: ...announcement cancelled. Gate override is... on centre court.'],
  switchLocked: ['A keyhole in the master switch. Sticker: OVERRIDE AT GATE. Here, the gate is centre court.'],
  boothAce: ['TOWER ACE: Centre court. Of course it is. Ladder\'s right there.'],

  // ── Centre court: Director Standby ──
  court: ['You step onto the hardwood under the red scoreboard. Standby is waiting alone, hands folded.'],
  standby: [
    'DIRECTOR STANDBY: You ran across an arena to keep a boarding pass.',
    'DIRECTOR STANDBY: A trip never taken can never be cancelled. I am doing them a kindness.',
  ],
  standbyAsk: 'Face Director Standby?',
  standbyChoices: ['FACE HER', 'NOT YET'],
  standbyLater: ['DIRECTOR STANDBY: Take your time. Everyone does.'],
  standbyAgain: 'DIRECTOR STANDBY: Again. If you must.',
  standbyAce: ['TOWER ACE: I\'m right here. The clock\'s on her side, so play the clock.'],
  defeat: [
    'The buzzer. One by one, the Arena doors unlatch. The crowd files out, blinking.',
    'Standby looks up at the dark scoreboard. When she speaks, her voice is very small.',
    'DIRECTOR STANDBY: Gate B22. Rabat. Thirty years ago.',
    'DIRECTOR STANDBY: They cancelled it at the door, and I never rebooked.',
    'She walks to the control booth alone and turns the key.',
    'Every board on Earth blinks green. PARIS - ON TIME.',
  ],

  // ── The quiet beat ──
  quiet: [
    'Midnight. The stands are empty. Staff roll cables along the far baseline.',
    'The scoreboard resets to 00:00. The flight home isn\'t until morning.',
    'Ace scoops a stray ball off the bench and bounces it once. The sound fills the building.',
    'TOWER ACE: First to eleven. Then we fly.',
  ],
  ball: ['A game ball, scuffed, still warm from somebody\'s hands. Court dust in the grooves.'],
  playAsk: 'First to eleven?',
  playChoices: ['CHECK IT UP', 'IN A MINUTE'],
  playLater: ['TOWER ACE: Take your minute. The court\'s not going anywhere. Neither is your losing record.'],
  prompt: ['Hold to rise. Let go at the top.'],
  aceResume: (me, ace) => [`TOWER ACE: ${me} - ${ace}. Your ball.`],
  tenAll: ['TOWER ACE: Ten all. Your ball.'],
  gamePoint: [
    'You plant your back foot and rise for the shot.',
    'The lights go out, one bank at a time.',
    'On the scoreboard, a golden hourglass turns over.',
    'RIVAL FATE is standing at half court. You did not hear it arrive.',
  ],
  // the re-staged duel: only its opening narration changes (js/ui/duel.js run({ opening }))
  duelOpening: 'The court goes silent. Something is standing between you and Paris.',

  // ── The clinic: wake-up (short and plain) ──
  wake: [
    'DR. SAMI: Easy, Youssef. You\'re in Ottawa.',
    'DR. SAMI: You tore your Achilles. The surgery went well.',
    'DR. SAMI: Keep the boot on. No running. The trip will have to wait.',
  ],
};

// ── The game-point duel on the Duels v2 screen (js/ui/duel.js run()) ──
// The story duel's own turn lines stay in duel.js (tests pin them); these
// are the card details and the few lines the restaging adds. Nothing here
// names the injury before it happens.
export const FATE26_TEXT = {
  // Turn 1 / 2 cards: the detail strip under a focused card
  cards: {
    flight: 'Window seat, straight through. The trip starts here.',
    gear: 'Camera packed, batteries full. Every shot of the summer.',
    route: 'Every connection planned before the first one.',
    sprint: 'First step off the baseline. All of it on one push.',
  },
  // Turn 3: what is left (no types, no costs)
  hurt: {
    push: 'Weight onto the foot.',
    stand: 'Up off the hardwood.',
    help: 'Ace is somewhere close.',
    defer: 'Not this summer.',
  },
  intent: '???',          // RIVAL FATE's plan, unreadable until the clock runs out
  // Turn 2 with CATCH BREATH picked: the push-off comes anyway
  breathPush: (n) => `${n} catches a breath and pushes off.`,
};

export const CH5_STEPS = {
  fly: 'Fly to New York with Ace',
  cart: 'Find the last souvenir cart',
  tipoff: 'Find your seats in section 112',
  ushers: 'Get past the concourse ushers',
  tunnels: 'Beat the clock in the tunnels',
  booth: 'Take the control room',
  standby: 'Face Director Standby',
  eleven: 'First to eleven with Ace',
  fate: 'Game point',
};

export const CH5_LABELS = {
  ace: 'Meet Tower Ace at the terminal',
  ace40: 'Find Tower Ace outside the Arena',
  subway: 'Take the subway to the cart',
  cart: 'Find the souvenir cart',
  back: 'Back to the Arena by tip-off',
  seats: 'Find your seats in section 112',
  concourse: 'Out to the concourse',
  ushers: 'The ushers by the staff door',
  tunnels: 'Through the staff door',
  catwalk: 'Up to the catwalk',
  booth: 'The control booth',
  court: 'Down to centre court',
  ball: 'Pick up the stray ball',
  clinic: 'Wake up',
};

// ── map names (js/game/maps/arena.js) ──
export const CH5_MAP_TEXT = {
  arena: 'THE ARENA', arenaSub: 'SECTION 112',
  concourse: 'THE CONCOURSE', concourseSub: 'THE ARENA · LEVEL 1',
  tunnels: 'SERVICE TUNNELS', tunnelsSub: 'THE ARENA · STAFF ONLY',
  catwalk: 'THE CATWALK', catwalkSub: 'THE ARENA · ABOVE THE COURT',
};

// World signs / people in New York (js/game/world/regions/newyork.js)
export const CH5_WORLD_TEXT = {
  slice: { title: 'ONE-DOLLAR SLICE', text: 'ONE-DOLLAR SLICE - Rest stop. Fold it down the middle.' },
  arena: { title: 'THE ARENA', text: 'THE ARENA. Tonight: the home team. Doors at seven. No re-entry.' },
  subway: { title: 'SUBWAY', text: 'SUBWAY. Uptown & Downtown. The map is at the top of the stairs.' },
  stateLine: 'NEW YORK STATE LINE. Manhattan straight ahead.',
  arenaDoor: 'The Arena',
  pretzel: ['A pretzel cart steams on the corner. Inside, the vendor watches the game on a tiny phone.'],
};

// ── The subway map (js/minigames/subway.js, js/game/subway.js) ──
// Blue local: six stops Arena → Park South, four minutes a hop. Red express:
// Arena → Midtown non-stop (skips four), seven minutes, on to Uptown.
// Green crosstown: Chelsea → Park South, fifteen minutes. Changing lines costs
// three; five minutes at the cart. Only the express, both ways, fits forty.
export const SUBWAY_NET = {
  start: 'arena', goal: 'park', budget: 40, transfer: 3, dwell: 5,
  // map positions on a 280x166 board; l = where the name sits ([dx, dy, align])
  stations: [
    { id: 'arena', name: 'ARENA', x: 16, y: 126, l: [-8, 12, 'left'] },
    { id: 'chelsea', name: 'CHELSEA', x: 66, y: 126, l: [0, 12, 'center'] },
    { id: 'flatiron', name: 'FLATIRON', x: 118, y: 126, l: [0, 12, 'center'] },
    { id: 'gramercy', name: 'GRAMERCY', x: 170, y: 126, l: [0, 12, 'center'] },
    { id: 'murray', name: 'MURRAY HILL', x: 200, y: 100, l: [7, 0, 'left'] },
    { id: 'midtown', name: 'MIDTOWN', x: 200, y: 70, l: [-7, -10, 'right'] },
    { id: 'park', name: 'PARK SOUTH', x: 200, y: 26, l: [7, 0, 'left'] },
    { id: 'uptown', name: 'UPTOWN', x: 250, y: 46, l: [0, -10, 'center'] },
  ],
  lines: [
    { id: 'blue', name: 'BLUE LOCAL', color: '#3a8ad0', stops: ['arena', 'chelsea', 'flatiron', 'gramercy', 'murray', 'midtown', 'park'], mins: 4 },
    { id: 'red', name: 'RED EXPRESS', color: '#e04a3a', stops: ['arena', 'midtown', 'uptown'], mins: [7, 8] },
    // the crosstown runs up the west side and along the top (drawn through `via`)
    { id: 'green', name: 'GREEN CROSSTOWN', color: '#4ab85a', stops: ['chelsea', 'park'], mins: 15, via: [[66, 126], [66, 26], [200, 26]] },
  ],
};

export const SUBWAY_TEXT = {
  id: 'subway',
  title: 'THE SUBWAY MAP',
  instructions: 'Plan a round trip from the Arena to PARK SOUTH and back in 40 minutes. Transfers cost 3 min; the cart takes 5.',
  hint: 'Blue local is 6 stops; red express skips 4. Transfer once at Midtown.',
  skip: 'A conductor leans out of the express. "Cart? Red to Midtown, blue one stop up. Same back. Go."',
  speaker: 'LAB MATE (TEXT)',
  ready: 'It\'s Dijkstra. Take the express.',
  next: 'NEXT STOP',
  undo: 'BACK ONE',
  clear: 'START OVER',
  go: 'RIDE IT',
  clock: (m) => `${m} MIN`,
  budget: (b) => `TIP-OFF IN ${b} MIN`,
  via: (line) => `via ${line}`,
  late: (m) => `That's ${m} minutes. You'd miss the whole first half. Find a faster way.`,
  noCart: 'That trip never reaches the cart at PARK SOUTH.',
  notHome: 'You still have to get back to the Arena before tip-off.',
  win: (m) => `${m} minutes, door to door. Express both ways.`,
};

// ── One game with Ace (js/minigames/shootaround.js) ──
export const SHOOT_TEXT = {
  id: 'shootaround',
  title: 'FIRST TO ELEVEN',
  instructions: 'Hold to rise. Release at the top of the arc. Ace shoots after you. First to eleven.',
  hint: 'Count it: rise, top, let go. The ball leaves your hands right as you stop going up.',
  skip: 'Ace feeds you the ball, trash-talking every pass, and it keeps finding the net.',
  speaker: 'TOWER ACE',
  ready: 'Your ball. Check it up.',
  you: 'YOU',
  ace: 'ACE',
  spots: ['ELBOW', 'WING', 'TOP OF THE KEY', 'CORNER', 'BASELINE'],
  made: ['Bucket.', 'Nothing but net.', 'Count it.', 'Rattled in. Still counts.'],
  missed: { early: 'Short. You let go on the way up.', late: 'Long. You held it on the way down.', rim: 'In and out. Rude.', travel: 'You came down with it. Ace calls travel, loudly.' },
  aceMade: ['Ace: bucket.', 'Ace from the wing: good.', 'Ace banks it in and calls glass after.', 'Ace swears that one was a three.'],
  aceMissed: ['Ace: off the rim.', 'Ace: short.', 'Ace: airball. He blames the air conditioning.'],
  tenAll: 'Ten all. Your ball.',
};

// ── The stopping point: Chapter 6 isn't built yet ──
export const FRONTIER6_TEXT = {
  tracker: {
    title: 'CHAPTER 6 · THE COMEBACK',
    text: 'Walking boot on. Fourteen weeks to go. The next part of the story isn\'t written yet.',
  },
  sami: ['DR. SAMI: Go home and rest, Youssef. I\'ll see you for physio.'],
  arena: ['The Arena is dark. Chains on the doors. The season goes on without you.'],
  terminal: ['The departures board is green again. You are not on any of the flights.'],
  run: ['The heel says no.'],
};
