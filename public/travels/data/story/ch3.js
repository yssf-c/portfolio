// ═══════════════════════════════════════════════
// CHAPTER 3 · THE RIVIERA — every line.
// Lines are 'SPEAKER: text' (no speaker = narrator).
// Editor's script (neon-script-notes, "Chapter 3: The
// Riviera") lines are verbatim; lines marked "new" fill
// the gaps between its beats. Lines to Protect are
// verbatim ("Königsberg…", "I own every city in the
// world." / NAME ONE STREET / "...").
// Chapter logic: js/story/ch3.js
// ═══════════════════════════════════════════════

export const CH3_TEXT = {
  // ── Ottawa: the flight east ──
  start: ['Amsterdam ticket in hand. Atlas is at the Air Terminal.'],
  atlas: [
    'PROF. ATLAS: There you are. Amsterdam is boarding. Window seat, naturally.',
    'PROF. ATLAS: He bought his magnets from a list. You bought yours by going. Off you go.',
  ],

  // ── Amsterdam: every rack empty ──
  arrive: ['Amsterdam. Bike bells from every direction. Every souvenir rack in town is empty.'],
  shopkeeper: [
    'SHOPKEEPER: Empty racks! A man in a linen suit bought every magnet in town last week.',
    'SHOPKEEPER: Didn\'t even ask what the canal was called. Just checked a list.',
  ],
  shopAgain: ['SHOPKEEPER: Not one magnet left. I\'m thinking of selling the empty hooks.'],
  rack: ['An empty souvenir rack. Just hooks, and a tag on the last one: "SOLD. C."'],

  // ── Keeper 5: the canal ring (Euler) ──
  ringSign: ['SIGN: JORDAAN CANAL RING - Cross every bridge exactly once to reach the lock.'],
  ringLab: ['LAB MATE (TEXT): Königsberg had no solution. Amsterdam does. Count the odd vertices.'],
  ringRule: ['Seven bridges. Each one rises behind you. Get stranded and the keeper lowers them all again.'],
  ringAsk: 'Cross the canal ring now?',
  ringChoices: ['CROSS THE BRIDGES', 'NOT YET'],
  ringLater: ['The bridges can wait. The bicycles can\'t. Mind the red lane.'],
  bridges: {
    title: 'THE CANAL RING',
    info: (n, total) => `BRIDGES ${n}/${total}`,
    checkpoint: (n, total) => `Bridge ${n} of ${total}. It rises behind you.`,
    stuck: ['Stranded. Every bridge off this bank is up. The keeper sighs and lowers them all again.'],
    hint: ['LAB MATE (HINT): Start at a bank with an odd number of bridges. Never backtrack.'],
    skipAsk: 'CANAL RACER (FROM A BRIDGE): *TRING TRING!* Lost? Follow my back wheel.',
    retry: 'TRY AGAIN',
    skip: 'FOLLOW HER WHEEL',
    skipLines: ['You follow the Canal Racer\'s back wheel over all seven bridges. She never once looks back.'],
  },
  ringWon: ['The last drawbridge rises behind you. Somewhere by the lock, a bicycle bell rings.'],
  racerEarly: ['CANAL RACER: *TRING TRING!* Red lane is MY lane. Bridges first. All seven. Once each.'],
  racerAgain: 'CANAL RACER: Again? Red lane\'s still mine.',
  racerChoices: ['RACE', 'NOT YET'],
  racerWon: ['CANAL RACER: Clean line, no wobble. That linen guy cleaned out my favourite shop too.', 'CANAL RACER: You need a getaway rider? You need a getaway rider.'],
  stamp: ['CANAL STAMP. Bicycle unlocked, and the AMSTERDAM magnet.'],
  racerMagnet: ['CANAL RACER: Last Amsterdam magnet in the city. Kept it in my saddlebag. Yours.'],
  racerPlan: [
    'CANAL RACER: I\'ll ride south ahead. Find me at Monaco harbour when you need a fast exit.',
    'Bicycle: double speed on roads and paths. Paris is south, down the North Sea Road.',
  ],

  // ── Paris, passing through ──
  rope: ['A cyan magnet glints behind a velvet rope reading "RÉSERVÉ".', 'Paris is on the list for another summer. The rope stays up.'],
  cafeEarly: ['CAFÉ REGULAR: A heist? Not without a getaway rider. Amsterdam first, mon ami.'],
  cafe: ['CAFÉ REGULAR: A heist in Monaco? Sit down. Nobody steals anything properly before the Sicilian.'],
  cafePlan: [
    'CAFÉ REGULAR: Bishop: the front door. Cannes hands out the gala invitations.',
    'CAFÉ REGULAR: Rook: the high ground. Castle Hill, in Nice. Learn the guards.',
    'CAFÉ REGULAR: Knight: the sea. The Cove Snorkeler will teach you to swim like one.',
    'CAFÉ REGULAR: Always watch the knight forks. Bots hate a quiet defence.',
  ],
  cafeAgain: ['CAFÉ REGULAR: Cannes, Nice, Monaco. Bishop, rook, knight. Now go.'],
  cafeLater: ['CAFÉ REGULAR: The board will keep. The espresso will not.'],
  ace: ['TOWER ACE: Wait - nobody told me there was a race to the Riviera!'],
  aceAgain: 'TOWER ACE: Rematch under the tower? Loser still buys croissants.',
  aceChoices: ['RACE HIM', 'NOT YET'],
  aceAfter: ['TOWER ACE: Fine. Croissants on me. The scoreboard is updated. Mentally.'],
  aceLater: ['TOWER ACE: I\'ll be right here, under 330 metres of iron. Counting.'],

  // ── Cannes: the red-carpet photo contest ──
  judgeEarly: ['JUDGE: Contest entries only, monsieur. Come back with a camera and a plan.'],
  judge: [
    'JUDGE: La Croisette, monsieur. First prize: one seat at the Monaco gala.',
    'JUDGE: Three frames. A yacht. A palm at golden hour. Someone who isn\'t posing.',
  ],
  shootGuide: ['Frame the shot inside the gold brackets. Snap with the A button or the camera button.'],
  judgeAgain: 'JUDGE: A fresh roll? The sun is back at noon.',
  judgeChoices: ['ENTER', 'NOT YET'],
  shoot: {
    title: 'THE RED-CARPET BRIEF',
    info: (left) => `${left} BRIEF${left === 1 ? '' : 'S'} LEFT`,
    briefs: { yacht: 'A YACHT', palm: 'A PALM AT GOLDEN HOUR', candid: 'SOMEONE NOT POSING' },
    got: {
      yacht: 'JUDGE: A yacht, whole and level. Frame one.',
      palm: 'JUDGE: Palm, gold light. Magnifique.',
      candid: 'JUDGE: Now THAT is a real face.',
    },
    reasons: {
      empty: 'JUDGE: Pretty. Not on the brief.',
      cut: 'JUDGE: You cut it off. Step back.',
      posing: 'JUDGE: Posing! Everyone on that carpet is posing.',
      light: 'JUDGE: A palm at noon? Flat light. Wait for the gold.',
      apart: 'JUDGE: Pretty. Not on the brief.',
    },
    golden: 'The light turns gold.',
    timeout: ['The sun slips into the sea. The judge collects the cameras and calls a fresh round at noon.'],
    hint: ['LAB MATE (HINT): Check behind the velvet rope for a tired worker eating lunch.'],
    skipAsk: 'JUDGE: Shall I choose three from your roll myself? Nobody need know.',
    retry: 'NEW ROLL',
    skip: 'LET HIM CHOOSE',
    skipLines: ['The judge squints at your roll and picks three. One is mostly thumb. He picks it anyway.'],
  },
  judgeWon: ['JUDGE: Real light. Not one staged smile. The invitation is yours, and the CANNES magnet.'],
  invite: 'GALA INVITATION',
  judgeDone: ['JUDGE: Enjoy the gala. The valets in Monaco will want to see that invitation.'],
  starlet: ['STARLET: Left side. No. My other left side.'],
  starlet2: ['STARLET: Is that a real camera? How vintage. Shoot me from below.'],
  worker: ['WORKER: Twelve hours rolling out a carpet. This is my first sandwich.'],

  // ── Nice: the stakeout and the swim ──
  castleSign: ['SIGN: CASTLE HILL - Sunset lookout over the Baie des Anges.'],
  stakeoutEarly: ['A good view, and no idea yet what to watch for. The plan is still in Paris.'],
  stakeout: [
    'From the top of Castle Hill the coast runs east, all the way into Monaco harbour.',
    'The Collector\'s yacht, at the end of a long pier. Two guards walk it. Watch the rhythm.',
  ],
  stakeoutGuide: ['Aim the telephoto frame, or tap a spot. Snap the handover when both guards meet.'],
  shots: {
    title: 'THE STAKEOUT',
    info: () => 'CATCH THE HANDOVER',
    reasons: {
      empty: 'Lovely water. No guards in that frame.',
      apart: 'One guard. The rotation needs both of them, at the handover.',
      cut: 'Half a guard. Wait until they\'re both in the frame.',
    },
    timeout: ['The sun drops behind the hill and the pier lights come on. Tomorrow, then.'],
    hint: ['LAB MATE (HINT): They meet near the middle of the pier. Aim there first, then wait.'],
    skipAsk: 'COVE SNORKELER (TEXT): I swim past those two every day. Want my notes?',
    retry: 'KEEP WATCHING',
    skip: 'TAKE THE NOTES',
    skipLines: ['The Cove Snorkeler texts you a photo of the handover, timestamped to the second.'],
  },
  stakeoutWon: ['Through the long lens: two guards, switching posts every twelve seconds. Like a metronome.'],
  niceMagnet: ['The NICE magnet is yours.'],
  snorkelerMeet: ['COVE SNORKELER: Three decks and no watchmen below the waterline. Meet me at Paloma Beach.'],
  snorkelerEarly: ['COVE SNORKELER: Swim lessons? Watch the yacht from Castle Hill first. Know the target.'],
  paloma: ['COVE SNORKELER: Clear water, steady kick, stay under the jetty shadow. Easy.'],
  swimRule: ['Touch the three buoys and come back to the sand before your breath runs out.'],
  swimAgain: 'COVE SNORKELER: Again? Long kicks this time.',
  swimChoices: ['SWIM', 'NOT YET'],
  swim: {
    title: 'PALOMA BEACH',
    info: (n, total) => `BUOYS ${n}/${total}`,
    checkpoint: (n, total) => `Buoy ${n} of ${total}.`,
    timeout: ['Out of breath. You surface, splutter, and paddle back to the sand.'],
    caught: ['A swell rolls you off your line. Salt up the nose. Back to the sand.'],
    hint: ['COVE SNORKELER: Long kicks. Any order. Nearest buoy first, then back to the sand.'],
    skipAsk: 'COVE SNORKELER: Want to hold my fins and draft behind me?',
    retry: 'SWIM AGAIN',
    skip: 'DRAFT BEHIND',
    skipLines: ['You hold on to her fins and kick. It counts. She says it counts.'],
  },
  swimWon: ['COVE SNORKELER: See? You swim like you mean it. The hull will be easy.'],

  // ── Monaco: the valets ──
  valet: [
    'DEE: Now boarding: the VIP waitlist.',
    'LAY: Please leave your keys, your bags, and your hopes with the valet.',
    'CARRY-ON: HONK.',
  ],
  valetNoInvite: ['DEE: Invitation only, sir. Per procedure. Check the lanyard!', 'LAY: And the gala list. And probably a bow tie.'],
  valetNotReady: ['CANAL RACER (TEXT): Not yet. A job needs every piece: the invitation, the guards, the swim.'],
  valetAgain: 'DEE: Back again? Per procedure, we must object.',
  valetChoices: ['FIGHT', 'NOT YET'],
  valetGone: ['Carry-On waddles off down the hill with every valet key in Monaco. Nobody stops it.'],

  // ── Monaco, room 1: the casino floor ──
  casino: ['The casino floor. Chandeliers, green felt, and a bot in a bow tie guarding the guest list.'],
  concierge: [
    'CONCIERGE-9: Welcome to the velvet table. Regrettably, your name is not on the gala ledger.',
    'CONCIERGE-9: Guests may earn a place with one game of chess. For your comfort, I play Black.',
  ],
  conciergeAgain: 'CONCIERGE-9: Another game, valued guest? The board has been freshly polished.',
  conciergeChoices: ['PLAY', 'NOT YET'],
  conciergeWon: ['You\'re on the list. The MONACO magnet is yours.'],
  conciergeAfter: ['CONCIERGE-9: The gala is aboard the yacht. Kindly use the staff corridor. Mind the staff.'],
  conciergeDone: ['CONCIERGE-9: Enjoy the gala. The staff corridor is to your right, and does not exist.'],
  staffLocked: ['STAFF ONLY. Locked. The guest list doesn\'t know you yet.'],
  slots: ['A slot machine with a tiny Monaco magnet glued to it. Somebody missed one.'],
  felt: ['Green felt, a stack of chips, a sign: "NO PHOTOGRAPHY". You keep the camera down. For now.'],

  // ── Monaco, room 2: the staff corridor ──
  corridor: ['The staff corridor. Two guards, one rhythm. You know it from the photos.'],
  corridorRule: ['Yellow light means eyes. Move on the turn. Get seen and it\'s back to this door.'],
  corridorRun: {
    title: 'STAFF CORRIDOR',
    info: (beat) => `ROTATION ${beat}/4`,
    caught: ['GUARD: Guests are not permitted back here, sir. This way, please.', 'You are walked, very politely, back to the door.'],
    timeout: ['GUARD: Still back here, sir? The rotation has noticed. This way, please.'],
    hint: ['LAB MATE (HINT): Sight cones repeat on a 4-beat period. Wait in the alcove, dash on 3.'],
    skipAsk: 'CANAL RACER (TEXT): I can ring my bell under the window. Want a distraction?',
    retry: 'TRY AGAIN',
    skip: 'RING THE BELL',
    skipLines: ['*TRING TRING!* Both guards turn to the window. You walk straight through.'],
  },
  corridorWon: ['The harbour door. Salt air. The yacht is right there, and so is the water.'],

  // ── Monaco, room 3: the yacht and the vault ──
  quay: ['COVE SNORKELER (TEXT): Steady kick. Stay under the jetty shadow.'],
  deckRule: ['One deckhand at the head of the gangway. He watches the gangway. Only the gangway.'],
  deckRun: {
    title: 'THE COLLECTOR\'S YACHT',
    info: () => 'REACH THE VAULT DOOR',
    caught: ['DECKHAND: Crew only on the gangway, sir. Back to the quay, please.'],
    timeout: ['DECKHAND: You\'ve been treading water a long time, sir. Back to the quay.'],
    hint: ['COVE SNORKELER (TEXT): Not the gangway. Swim round the top of the lane and climb the bow.'],
    skipAsk: 'COVE SNORKELER (TEXT): Want me to splash about off the stern and keep him busy?',
    retry: 'SWIM IT',
    skip: 'MAKE A SPLASH',
    skipLines: ['A loud splash off the stern. The deckhand leans over the rail. You stroll up the gangway.'],
  },
  hull: ['You haul yourself up the hull and drip, quietly, onto the deck.'],
  vault: ['Thousands of magnets behind glass, alphabetised A to Z. Not one of them has a scratch.'],
  collector: [
    'COLLECTOR: Please don\'t breathe on the glass. You are fogging Prague.',
    'COLLECTOR: Your seven had charming little scratches. Excellent provenance. Acquired.',
  ],
  ownEveryCity: 'COLLECTOR: I own every city in the world.',
  streetChoices: ['NAME ONE STREET', 'GIVE THEM BACK'],
  nameStreet: ['COLLECTOR: ...', 'COLLECTOR: Streets are for pedestrians. I have the complete set.'],
  giveBack: ['COLLECTOR: Returns are not accepted. The shelf alignment is final.'],
  collectorAgain: 'COLLECTOR: Back to browse? Hands where I can catalogue them.',
  collectorChoices: ['FIGHT', 'NOT YET'],
  restored: [
    'The case swings open. Vancouver to Halifax, all seven, every scratch still there.',
    'Behind you the vault stands open. The sea breeze carries the collection back to the shops.',
    'On the desk, a shipping manifest. One line is yours: PARIS, SUMMER 2026. Copied to: STANDBY.',
  ],
  collectorGone: ['The vault is empty. A single price tag flutters on the floor.'],

  // ── Memory: the Promenade at dusk ──
  pocket: ['Seven warm magnets rattle in your pocket. Nobody is chasing you.'],
  hopOn: ['CANAL RACER: Hop on! Sea breeze is blowing the whole collection back to the shops.'],
  rideGuide: ['Ride the Promenade back to Nice. No timer. No guards. Just the road.'],
  rideEnd: [
    'Dusk turns the Promenade pink. One last bell ring along the water.',
    'CANAL RACER: *TRING TRING!*',
  ],
  rideAgain: ['CANAL RACER: Nice is that way, along the water. No trams out here. Enjoy the coast.'],

  corridorBack: ['The casino door has locked behind you. Staff only, both ways.'],
  yachtAgain: ['The Collector\'s yacht, rocking gently. The deckhand is still watching the gangway.'],

  // ── Misc ──
  ferryClosed: ['FERRY CAPTAIN: The Lisbon run\'s still laid up, friend. You came by plane anyway.'],
};

export const CH3_STEPS = {
  fly: 'Meet Atlas at the Air Terminal',
  shop: 'Find a magnet in Amsterdam',
  ring: 'Cross every bridge exactly once',
  racer: 'Race the Canal Racer',
  cafe: 'Plan the job at the Paris café',
  ace: 'Head south past the Eiffel Tower',
  cannes: 'Win the Cannes photo contest',
  stakeout: 'Watch the yacht from Castle Hill',
  swim: 'Swim lesson at Paloma Beach',
  valet: 'Get past the casino valets',
  chess: 'Get on the gala list',
  corridor: 'Slip through the staff corridor',
  collector: 'Find the Collector on his yacht',
  ride: 'Ride the Promenade at dusk',
};

export const CH3_LABELS = {
  shop: 'Ask at the souvenir shop',
  ringSign: 'Read the sign by the Herengracht',
  racerLock: 'Find the Canal Racer by the lock',
  snorkeler: 'Find the Cove Snorkeler in Nice',
  paloma: 'Meet the Snorkeler at Paloma Beach',
  concierge: 'Beat CONCIERGE-9 at chess',
  staffDoor: 'Through the staff door',
  rideNice: 'Ride the Promenade back to Nice',
  hopOn: 'Find the Canal Racer at the harbour',
};

// ── The frontier: Chapter 4 hasn't been built yet ──
export const FRONTIER4_TEXT = {
  tracker: {
    title: 'CHAPTER 4 · IBERIA AND THE STRAIT',
    text: 'The train from Nice to Barcelona. Not boarding yet.',
  },
  racer: [
    'CANAL RACER: Train to Barcelona leaves when it leaves. I\'m riding home the long way.',
    'CANAL RACER: Seven magnets, one fridge, zero list. Tot ziens, tourist!',
  ],
  racerAgain: ['CANAL RACER: *TRING TRING!* Still here? The platform\'s that way.'],
};
