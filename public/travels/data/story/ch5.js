// ═══════════════════════════════════════════════
// CHAPTER 5 · NEW YORK — AT THE BUZZER — every line.
// Lines are 'SPEAKER: text' (no speaker = narrator).
// Editor's script (neon-script-notes, "Chapter 5: New
// York - At the Buzzer") lines are verbatim; lines
// marked "new" fill the gaps between its beats. The
// ushers', Lt. Final Call's and Director Standby's
// battle lines live in data/story/foes.js (verbatim).
// Standby never uses an exclamation mark. No jokes
// after her admission. Narration never names a key.
// Real teams, players and arenas stay unnamed: "the
// Arena", "the home team".
// Chapter logic: js/story/ch5.js
// ═══════════════════════════════════════════════

export const CH5_TEXT = {
  // ── Ottawa: off to New York ──
  aceGo: [
    'TOWER ACE: Bag packed? Good. Flight\'s boarding, and I\'m in the window seat.', // new
  ],
  goAsk: 'Fly to New York with Tower Ace?', // new
  goChoices: ['LET\'S GO', 'ONE MINUTE'],
  goLater: ['TOWER ACE: One minute. Then I\'m eating your peanuts.'], // new
  flightLabel: 'OTTAWA → NEW YORK', // new

  // ── Tourist hour ──
  arrive: ['Night falls on Manhattan. Every window is lit, every street hums, and the air smells like hot pretzels.'], // new
  sliceSign: ['SIGN: ONE-DOLLAR SLICE - Rest stop. Fold it down the middle.'],
  slice: ['You fold it down the middle. Grease runs to the elbow. Worth it.'], // new
  ace40: ['TOWER ACE: Forty minutes to tip-off! Hear there\'s one souvenir cart the Collector missed.'],
  aceSubway: ['TOWER ACE: Subway\'s right there. I\'ll hold our place outside the Arena. Don\'t be late.'], // new
  lab: ['LAB MATE (TEXT): It\'s Dijkstra. Take the express.'],
  subwayAsk: 'Plan the ride to the souvenir cart and back?', // new
  subwayChoices: ['READ THE MAP', 'NOT YET'],
  subwayLater: ['The subway map waits at the top of the stairs. The clock does not.'], // new
  subwayDone: ['The trains rattle on underneath the street. You have what you came for.'], // new
  cartEarly: ['A souvenir cart, shuttered for now. A sign on the umbrella: BACK AFTER THE NEXT TRAIN.'], // new
  vendor: ['VENDOR: Last New York magnet on the island. Kid in linen walked right past me.'],
  magnet: ['NARRATOR: NEW YORK magnet earned! Learned BUZZER BEATER.'],
  back: ['Back up the stairs with minutes to spare. Tower Ace is waving two tickets at the Arena doors.'], // new
  aceDoors: ['TOWER ACE: Cutting it close! I love it. Section 112, let\'s go.'], // new
  arenaEarly: ['TOWER ACE: Tickets are scanned at the door, and I\'m not going in without a magnet hunter. Cart first!'], // new
  vendorAfter: ['VENDOR: That was the last one. Kid in linen\'s gonna be mad.'], // new

  // ── Tip-off ──
  seatHint: ['Section 112. Your seats are on the aisle, two rows up from the floor.'], // new
  tipoff: ['NARRATOR: Section 112. Organ swelling, sneakers squeaking, twenty thousand voices loud.'],
  tipoffBand: ['The band hits the horns on every home-team bucket. The whole row stands up, sits down, stands up again.'], // new
  possession: ['TOWER ACE: Possession fourteen. Home team\'s up four. Best weekend idea I ever had.'],
  possession2: ['TOWER ACE: Fifteen. Sixteen. They\'re running the same play twice and it\'s working.'], // new
  firstQuarter: [
    'NARRATOR: Suddenly every jumbotron in the arena cuts to black. Then a soft chime.',
  ],
  standbyScreen: [
    'DIRECTOR STANDBY: Good evening. All departures worldwide are now on ground stop.',
    'DIRECTOR STANDBY: For your comfort, the exits are locked.',
    'DIRECTOR STANDBY: Please remain seated. Indefinitely.',
  ],
  groundStop: ['On every screen in the bowl, one word. On every phone in the row, the same word. Somewhere outside, every board in the square turns red with it.'], // new
  boards: ['GROUND STOP. PARIS - CANCELLED.'], // new
  collectorSpot: ['TOWER ACE: Look up at the owner\'s box! That linen suit - it\'s the Collector!'],
  collector: ['COLLECTOR: My invoice is settled. Terrible seats anyway. Goodnight.'],
  collectorGone: ['The linen suit is gone before the screens come back. He never stays for anything.'], // new
  aceGo2: ['TOWER ACE: Come on! Control room\'s past the concourse. Let\'s get your flight back.'],
  doorsLocked: ['The doors are locked. The crowd sits in the half dark, phones up, waiting for someone to tell them anything.'], // new
  aceFollow: ['Tower Ace is right behind you.'], // new

  // ── The concourse: the ushers ──
  concourse: ['The concourse is empty but for the smell of popcorn and three figures in usher blazers by the staff door.'], // new
  ushers: [
    'DEE: Now boarding: nobody, anywhere, tonight.',
    'LAY: Please remain in section 112 until next Tuesday.',
    'CARRY-ON: HONK.',
  ],
  ushersAsk: 'The ushers are blocking the staff door. Battle them?', // new
  ushersChoices: ['TICKETS, PLEASE', 'NOT YET'],
  ushersLater: ['DEE: Take your time! We have all night. Literally. That is the policy.'], // new
  ushersAgain: 'DEE: Back for more? Please show your no-ticket.', // new
  ushersDown: [
    'DEE: Gate change! All staff to Terminal B!',
    'LAY: We\'re in a basketball arena, Dee! There\'s no Terminal B!',
    'CARRY-ON: *drops lanyard on the floor, walks cleanly out the side door*',
  ],
  lanyard: ['A tiny staff lanyard lies on the floor. The staff door is open.'], // new
  staffDoorShut: ['STAFF ONLY. Three ushers are standing in the way.'], // new
  stand: ['A warm pretzel from the concession stand. Back on your feet.'], // new (the concourse rest stop)
  standEarly: ['The concession stand smells like butter and salt. The line is twenty people long.'], // new
  merch: ['Home-team jerseys, foam fingers, a bobblehead of nobody in particular.'], // new
  streetLocked: ['The street doors are chained from the outside. Every exit sign is dark.'], // new
  tunnelsLocked: ['The door back to the concourse has sealed behind you. The only way is forward.'], // new

  // ── The service tunnels: shot-clock rooms ──
  tunnels: ['Concrete, pipes, and a red shot clock bolted over every door. Each door only opens from a switch inside its own room.'], // new
  tunnelLab: ['LAB MATE (TEXT): Shortest path under a deadline. Ignore side rooms; hit switches on the line.'],
  tunnelAce: ['TOWER ACE: Clock\'s running! Twenty-four seconds to the catwalk door - move!'],
  tunnelRule: ['Step on a switch plate to light it. When every lit plate in the room is green, the door opens. When the shot clock runs out, the buzzer sends you back to the room\'s door.'], // new
  shot: {
    title: 'SERVICE TUNNELS',
    info: (room, total, sec) => `ROOM ${Math.min(room + 1, total)}/${total}  :${String(Math.max(0, sec)).padStart(2, '0')}`, // new
    switchOn: (n, total) => `Switch ${n} of ${total}. Click.`, // new
    decoy: 'Click. Nothing happens. A side room.', // new
    room: (i, total) => `Through! Room ${i + 1} of ${total}. Clock reset.`, // new
    buzzer: ['BZZZT. The shot clock hits zero and the door seals. Back to the start of the room.'], // new
    caught: ['BZZZT. Back to the start of the room.'], // new
    hint: ['LAB MATE (HINT): Every plate you need is on the way between the doors; the side rooms are dead ends. Plates first, then the door. And run.'], // new
    skipAsk: 'Let Tower Ace call out the switches?', // new
    retry: 'TRY AGAIN',
    skip: 'FOLLOW ACE',
    skipLines: ['TOWER ACE: Left plate! Now the door! Go, go, go!', 'He counts every second out loud. You make it with one to spare.'], // new
  },
  tunnelsDone: ['The last door rolls up onto a steel ladder. Above it: the catwalk.'], // new
  tunnelsBack: ['The tunnel doors are all open now. The shot clocks read 00.'], // new

  // ── The catwalk ──
  console: ['Faders, monitors, a coffee gone cold. Every monitor shows the same word.'], // new
  boardLook: ['The scoreboard hangs over centre court, every face of it red.'], // new
  boardGreen: ['The scoreboard is green now. Nobody is looking at it.'], // new
  catwalk: ['Steel grating, forty metres up. Far below, the court glows under the scoreboard, and a single figure stands at centre court.'], // new
  catwalkAce: ['TOWER ACE: That\'s her. Don\'t look down. Okay, I looked down. Control booth\'s at the end.'], // new

  // ── The control room: Lt. Final Call ──
  booth: ['LT. FINAL CALL: Attention passengers. Unauthorized entry in broadcast booth.'],
  boothAsk: 'Lt. Final Call stands between you and the master switch. Battle?', // new
  boothChoices: ['BOARD NOW', 'NOT YET'],
  boothLater: ['LT. FINAL CALL: Remain where you are. An announcement will follow.'], // new
  boothAgain: 'LT. FINAL CALL: This is a repeat announcement. Battle?', // new
  boothDown: ['LT. FINAL CALL: ...announcement cancelled. Gate override is... on centre court.'],
  switchLocked: ['The master switch has a keyhole and a sticker: OVERRIDE AT GATE. The gate, apparently, is centre court.'], // new
  boothAce: ['TOWER ACE: Centre court. Of course it is. Ladder\'s right there.'], // new

  // ── Centre court: Director Standby ──
  court: ['NARRATOR: You step onto the hardwood under the glowing scoreboard. Standby waits alone.'],
  standby: [
    'DIRECTOR STANDBY: You ran across an arena just to keep a boarding pass.',
    'DIRECTOR STANDBY: A trip never taken can never be cancelled. I am doing them a kindness.',
  ],
  standbyAsk: 'Face Director Standby?', // new
  standbyChoices: ['FACE HER', 'NOT YET'],
  standbyLater: ['DIRECTOR STANDBY: Take your time. Everyone does.'], // new
  standbyAgain: 'DIRECTOR STANDBY: Again. If you must.', // new
  standbyAce: ['TOWER ACE: I\'m right here. Shot clock\'s on her side, so play the clock.'], // new (before the fight)
  defeat: [
    'NARRATOR: The buzzer sounds. Slowly, the arena doors unlatch. The crowd files out.',
    'NARRATOR: Standby looks up at the dark scoreboard. Her voice is very small.',
    'DIRECTOR STANDBY: Gate B22. Rabat. Thirty years ago.',
    'DIRECTOR STANDBY: They cancelled it at the door, and I never rebooked.',
    'NARRATOR: She walks to the control booth alone and flips the master switch.',
    'NARRATOR: Every board on Earth blinks green. PARIS - ON TIME.',
  ],

  // ── The quiet beat ──
  quiet: [
    'NARRATOR: Midnight. The stands are empty. Staff roll cables along the far baseline.',
    'NARRATOR: The scoreboard resets to 00:00. Flight back to Ottawa isn\'t until morning.',
    'NARRATOR: Ace scoops up a stray game ball by the bench and bounces it once.',
    'TOWER ACE: First to eleven. Then we fly.',
  ],
  ball: ['A game ball, scuffed, still warm from somebody\'s hands.'], // new
  playAsk: 'First to eleven?', // new
  playChoices: ['CHECK IT UP', 'IN A MINUTE'],
  playLater: ['TOWER ACE: Take your minute. The court\'s not going anywhere.'], // new
  prompt: ['NARRATOR: Hold to rise. Release at the top of the arc.'],
  aceResume: (me, ace) => [`TOWER ACE: ${me} - ${ace}. Your ball.`], // new
  tenAll: ['TOWER ACE: Ten all. Game point. Show me what you\'ve got!'],
  gamePoint: [
    'NARRATOR: You plant your back foot and rise for the shot.',
    'NARRATOR: The arena lights go out, one bank at a time.',
    'NARRATOR: On the scoreboard, a golden hourglass turns over.',
    'NARRATOR: RIVAL FATE stands at half court.',
  ],
  // the re-staged duel: only its opening narration changes (js/ui/duel.js run({ opening }))
  duelOpening: 'The court goes silent. Something is standing between you and Paris.',

  // ── The clinic: wake-up (short and plain) ──
  wake: [
    'DR. SAMI: Easy, you\'re awake - welcome back, YOUSSEF.',
    'DR. SAMI: You ruptured your Achilles tendon. Surgery went cleanly.',
    'DR. SAMI: Walking boot stays on. No running. Summer 2026 is off.',
  ],
};

export const CH5_STEPS = {
  fly: 'Fly to New York with Tower Ace',
  cart: 'Find the souvenir cart the Collector missed',
  tipoff: 'Take your seats in section 112',
  ushers: 'Get past the ushers on the concourse',
  tunnels: 'Cross the service tunnels before the buzzer',
  booth: 'Take the control room',
  standby: 'Face Director Standby at centre court',
  eleven: 'One game with Ace. First to eleven',
  fate: 'Game point',
};

export const CH5_LABELS = {
  ace: 'Meet Tower Ace at the Ottawa Air Terminal',
  ace40: 'Talk to Tower Ace outside the Arena',
  subway: 'Take the subway to the souvenir cart',
  cart: 'Find the souvenir cart',
  back: 'Back to the Arena before tip-off',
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
  arena: { title: 'THE ARENA', text: 'THE ARENA. Tonight: the home team. Doors at seven.' }, // new
  subway: { title: 'SUBWAY', text: 'SUBWAY. Uptown & Downtown. The map is at the top of the stairs.' }, // new
  stateLine: 'NEW YORK STATE LINE. Manhattan straight ahead.', // new (Phase 1 sign, now open)
  arenaDoor: 'The Arena', // building name
  pretzel: ['A pretzel cart steams on the corner. The man inside is watching the game on a tiny screen.'], // new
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
  instructions: 'Plan a round trip: the Arena to the souvenir cart at PARK SOUTH and back, in forty minutes or less. Pick each next stop; changing lines costs three minutes; the cart takes five.', // new
  hint: 'Blue local is 6 stops; red express skips 4. Transfer once at Midtown.',
  skip: 'A conductor leans out of the express. "Cart? Red to Midtown, blue one stop. Same back. Go."', // new
  speaker: 'LAB MATE (TEXT)',
  ready: 'It\'s Dijkstra. Take the express.',
  next: 'NEXT STOP', // new
  undo: 'BACK ONE', // new
  clear: 'START OVER', // new
  go: 'RIDE IT', // new
  clock: (m) => `${m} MIN`, // new
  budget: (b) => `TIP-OFF IN ${b} MIN`, // new
  via: (line) => `via ${line}`, // new
  late: (m) => `That's ${m} minutes. Tip-off would be long gone. Try a faster way.`, // new
  noCart: 'That trip never reaches the cart at PARK SOUTH.', // new
  notHome: 'You still have to get back to the Arena before tip-off.', // new
  win: (m) => `${m} minutes, door to door. The express it is.`, // new
};

// ── One game with Ace (js/minigames/shootaround.js) ──
export const SHOOT_TEXT = {
  id: 'shootaround',
  title: 'FIRST TO ELEVEN',
  instructions: 'Hold to rise. Release at the top of the arc. Ace shoots after you. First to eleven.', // (the script's prompt) + new
  hint: 'Count it: rise, top, let go. The ball leaves your hands right as you stop going up.', // new
  skip: 'Ace feeds you the ball, and the ball keeps finding the net.', // new
  speaker: 'TOWER ACE',
  ready: 'Your ball. Check.', // new
  you: 'YOU',
  ace: 'ACE',
  spots: ['ELBOW', 'WING', 'TOP OF THE KEY', 'CORNER', 'BASELINE'], // new
  made: ['Bucket.', 'Nothing but net.', 'Count it.', 'Rattled in.'], // new
  missed: { early: 'Short. You let go on the way up.', late: 'Long. You held it on the way down.', rim: 'In and out.', travel: 'You came down with it.' }, // new
  aceMade: ['Ace: bucket.', 'Ace from the wing: good.', 'Ace banks it in.'], // new
  aceMissed: ['Ace: off the rim.', 'Ace: short.'], // new
  tenAll: 'Ten all. Game point.', // new
};

// ── The stopping point: Chapter 6 isn't built yet ──
export const FRONTIER6_TEXT = {
  tracker: {
    title: 'CHAPTER 6 · THE COMEBACK',
    text: 'Walking boot on. Fourteen weeks to go. The next part of the story isn\'t written yet.', // new
  },
  sami: ['DR. SAMI: One step at a time, YOUSSEF. Go home and rest. I\'ll see you for physio.'], // new
  arena: ['The Arena is dark. Chains on the doors. The season goes on without you.'], // new
  terminal: ['The departures board is still green. You are not on any of the flights.'], // new
  run: ['The heel says no.'], // new
};
