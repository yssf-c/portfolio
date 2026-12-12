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
  start: ['Amsterdam ticket in hand. Prof. Atlas is waiting at the Air Terminal.'], // new
  atlas: [
    'PROF. ATLAS: There you are. The Amsterdam flight is boarding - window seat, naturally.', // new
    'PROF. ATLAS: He bought his magnets from a list. You bought yours by going. Now... off you go.', // new
  ],

  // ── Amsterdam: every rack empty ──
  arrive: ['Amsterdam. Bicycles everywhere, tulips everywhere. And every souvenir rack in the city is empty.'], // new (bible)
  shopkeeper: [
    'SHOPKEEPER: Empty racks! A man in a linen suit bought every magnet in town last week.',
    'SHOPKEEPER: Didn\'t even ask what the canal was called. Just checked a list.',
  ],
  shopAgain: ['SHOPKEEPER: Not one magnet left. I am thinking of selling the empty hooks.'], // new
  rack: ['An empty souvenir rack. Just hooks, and a tag on the last one: "SOLD. C."'], // new

  // ── Keeper 5: the canal ring (Euler) ──
  ringSign: ['SIGN: JORDAAN CANAL RING - Cross every bridge exactly once to reach the lock.'],
  ringLab: ['LAB MATE (TEXT): Königsberg had no solution. Amsterdam does. Count the odd vertices.'],
  ringRule: ['Seven bridges. Each drawbridge rises behind you once you cross it. Get stranded and the keeper lowers them all again.'], // new
  ringAsk: 'Cross the canal ring now?', // new
  ringChoices: ['CROSS THE BRIDGES', 'NOT YET'],
  ringLater: ['The bridges can wait. The bicycles cannot. Mind the red lane.'], // new
  bridges: {
    title: 'THE CANAL RING',
    info: (n, total) => `BRIDGES ${n}/${total}`,
    checkpoint: (n, total) => `Bridge ${n} of ${total} - it rises behind you.`, // new
    stuck: ['Stranded. Every bridge off this bank is already up. The bridge keeper sighs and lowers them all again.'], // new
    hint: ['LAB MATE (HINT): Start at a bank with an odd number of bridges. Never backtrack.'],
    skipAsk: 'CANAL RACER (FROM A BRIDGE): *TRING TRING!* Want me to ride the route? Follow my back wheel.', // new
    retry: 'TRY AGAIN',
    skip: 'FOLLOW HER WHEEL',
    skipLines: ['You follow the Canal Racer\'s back wheel over all seven bridges. She never looks back once.'], // new
  },
  ringWon: ['The last drawbridge rises behind you. Somewhere by the lock, a bicycle bell rings.'], // new
  racerEarly: ['CANAL RACER: *TRING TRING!* Racing? Bridges first. All seven. Once each.'], // new
  racerAgain: 'CANAL RACER: Again? Red lane\'s still mine.', // new
  racerChoices: ['RACE', 'NOT YET'],
  racerWon: ['CANAL RACER: That linen guy cleaned out my favourite shop too. Need a getaway rider?'],
  stamp: ['CANAL STAMP earned! Bicycle unlocked, plus the AMSTERDAM magnet.'],
  racerMagnet: ['CANAL RACER: Last Amsterdam magnet in the city. Kept it in my saddlebag. Yours.'], // new (bible: her last Amsterdam magnet)
  racerPlan: [
    'CANAL RACER: I ride south ahead of you. Find me at the Monaco harbour when it is time to leave fast.', // new
    'Bicycle: double speed on roads and paths. Paris is south, down the North Sea Road.', // new
  ],

  // ── Paris, passing through ──
  rope: ['A cyan magnet glints behind a velvet rope reading "RÉSERVÉ".', 'Paris is on the list for another summer. The rope stays up.'], // 2nd line new
  cafeEarly: ['CAFÉ REGULAR: A heist? Not without a getaway rider. Amsterdam first, mon ami.'], // new
  cafe: ['CAFÉ REGULAR: A heist in Monaco? Sit. We plan this over the Sicilian.'],
  cafePlan: [
    'CAFÉ REGULAR: Your bishop goes in by the front door. Cannes hands out the gala invitations.', // new
    'CAFÉ REGULAR: Your rook watches from high ground. Castle Hill, in Nice. Learn the guards.', // new
    'CAFÉ REGULAR: Your knight goes in by sea. The Cove Snorkeler swims like a fish.', // new
    'CAFÉ REGULAR: Always watch the knight forks. Bots hate a quiet defence.',
  ],
  cafeAgain: ['CAFÉ REGULAR: Cannes, then Nice, then Monaco. And watch the knights. Chapeau, mon ami.'], // new
  cafeLater: ['CAFÉ REGULAR: The board will keep. The espresso will not.'], // new
  ace: ['TOWER ACE: Wait - nobody told me there was a race to the Riviera!'],
  aceAgain: 'TOWER ACE: Rematch under the tower? Loser still buys croissants.', // new
  aceChoices: ['RACE HIM', 'NOT YET'],
  aceAfter: ['TOWER ACE: Croissants are on me. I counted. Obviously.'], // new
  aceLater: ['TOWER ACE: I\'ll be right here. Under 330 metres of iron. Counting.'], // new

  // ── Cannes: the red-carpet photo contest ──
  judgeEarly: ['JUDGE: Contest entries only, monsieur. Come back with a camera and a plan.'], // new
  judge: [
    'JUDGE: Welcome to La Croisette! First prize: one seat at the Monaco gala.',
    'JUDGE: Three frames on your camera. A yacht. A palm at golden hour. Someone not posing.',
  ],
  shootGuide: ['Walk about and point the camera: the gold frame shows what goes in the shot. Snap with the A button or the camera button.'], // new
  judgeAgain: 'JUDGE: A fresh roll? The sun is back at noon.', // new
  judgeChoices: ['ENTER', 'NOT YET'],
  shoot: {
    title: 'THE RED-CARPET BRIEF',
    info: (left) => `${left} BRIEF${left === 1 ? '' : 'S'} LEFT`, // new
    briefs: { yacht: 'A YACHT', palm: 'A PALM AT GOLDEN HOUR', candid: 'SOMEONE NOT POSING' },
    got: {
      yacht: 'JUDGE: A yacht, whole and level. Frame one.', // new
      palm: 'JUDGE: Palm, gold light. Magnifique.', // new
      candid: 'JUDGE: Now THAT is a real face.', // new
    },
    reasons: {
      empty: 'JUDGE: Pretty. Not on the brief.', // new
      cut: 'JUDGE: You cut it off. Step back.', // new
      posing: 'JUDGE: Posing! Everyone on that carpet is posing.', // new
      light: 'JUDGE: A palm at noon? Flat light. Wait for the gold.', // new
      apart: 'JUDGE: Pretty. Not on the brief.', // new
    },
    golden: 'The light turns gold.', // new
    timeout: ['The sun slips into the sea. The judge collects the cameras and calls a fresh round at noon.'], // new
    hint: ['LAB MATE (HINT): Check behind the velvet rope for a tired worker eating lunch.'],
    skipAsk: 'JUDGE: Shall I choose three from your roll myself? Nobody need know.', // new
    retry: 'NEW ROLL',
    skip: 'LET HIM CHOOSE',
    skipLines: ['The judge squints at your roll, mutters, and picks three. One of them is mostly thumb. He picks it anyway.'], // new
  },
  judgeWon: ['JUDGE: Real light, zero staged smiles. The invitation - and CANNES magnet - are yours.'],
  invite: 'GALA INVITATION', // new
  judgeDone: ['JUDGE: Enjoy the gala. The valets in Monaco will want to see that invitation.'], // new
  starlet: ['STARLET: Left side. No - my other left side.'], // new
  starlet2: ['STARLET: Is that a real camera? How vintage. Shoot me from below.'], // new
  worker: ['WORKER: Twelve-hour shift rolling out a carpet. This is my first sandwich.'], // new

  // ── Nice: the stakeout and the swim ──
  castleSign: ['SIGN: CASTLE HILL - Sunset lookout over the Baie des Anges.'],
  stakeoutEarly: ['The view is lovely. You have no idea yet what you are looking for. Paris first.'], // new
  stakeout: [
    'From the top of Castle Hill you can see along the coast, right into the Monaco harbour.', // new
    'The Collector\'s yacht, moored at the end of a long pier. Two guards walk it.', // new
  ],
  stakeoutGuide: ['Move the telephoto frame with the d-pad, or tap where to aim. Snap the handover, when both guards meet.'], // new
  shots: {
    title: 'THE STAKEOUT',
    info: () => 'CATCH THE HANDOVER', // new
    reasons: {
      empty: 'Lovely water. No guards in that frame.', // new
      apart: 'One guard. The rotation needs both of them, at the handover.', // new
      cut: 'Lovely water. No guards in that frame.', // new
    },
    timeout: ['The sun drops behind the hill and the pier lights come on. Tomorrow, then. You settle in again.'], // new
    hint: ['LAB MATE (HINT): They meet near the middle of the pier. Aim there first, then wait.'], // new
    skipAsk: 'COVE SNORKELER (TEXT): I watch those two every day. Want my notes?', // new
    retry: 'KEEP WATCHING',
    skip: 'TAKE THE NOTES',
    skipLines: ['The Cove Snorkeler texts you a photo of the handover, timestamped to the second.'], // new
  },
  stakeoutWon: ['Through the telephoto lens: two guards switch posts every twelve seconds.'],
  niceMagnet: ['You earned the NICE magnet!'],
  snorkelerMeet: ['COVE SNORKELER: Want to swim to that hull unseen? Meet me at Paloma Beach.'],
  snorkelerEarly: ['COVE SNORKELER: Swim lessons? Sure. Watch the yacht from Castle Hill first, so you know what you\'re swimming to.'], // new
  paloma: ['COVE SNORKELER: Clear water, steady kick, stay under the jetty shadow. Easy.'],
  swimRule: ['Touch the three buoys and come back to the sand before your breath runs out.'], // new
  swimAgain: 'COVE SNORKELER: Again? Long kicks this time.', // new
  swimChoices: ['SWIM', 'NOT YET'],
  swim: {
    title: 'PALOMA BEACH',
    info: (n, total) => `BUOYS ${n}/${total}`,
    checkpoint: (n, total) => `Buoy ${n} of ${total}.`, // new
    timeout: ['Out of breath. You surface, splutter, and paddle back to the sand.'], // new
    caught: ['Out of breath. You surface, splutter, and paddle back to the sand.'], // new
    hint: ['COVE SNORKELER: Long kicks. Any order. Nearest buoy first, then back to the sand.'], // new
    skipAsk: 'COVE SNORKELER: Want to hold my fins and draft behind me?', // new
    retry: 'SWIM AGAIN',
    skip: 'DRAFT BEHIND',
    skipLines: ['You hold on to her fins and kick. It counts. She says it counts.'], // new
  },
  swimWon: ['COVE SNORKELER: See? You swim like you mean it. The hull will be easy.'], // new

  // ── Monaco: the valets ──
  valet: [
    'DEE: Now boarding: the VIP waitlist.',
    'LAY: Please leave your keys, bags, and hopes at valet.',
    'CARRY-ON: HONK.',
  ],
  valetNoInvite: ['DEE: Invitation only, sir. Per procedure. Check the lanyard!', 'LAY: And the gala list. And probably a bow tie.'], // new
  valetNotReady: ['CANAL RACER (TEXT): Not yet. A job needs every piece - the invitation, the guards, the swim.'], // new
  valetAgain: 'DEE: Back again? Per procedure, we must object.', // new
  valetChoices: ['FIGHT', 'NOT YET'],
  valetGone: ['Carry-On waddles off down the hill with every valet key in Monaco. Nobody stops it.'], // new

  // ── Monaco, room 1: the casino floor ──
  casino: ['The casino floor. Chandeliers, green felt, and a booking bot in a bow tie behind the guest list.'], // new
  concierge: [
    'CONCIERGE-9: GREETINGS, GUEST. YOUR NAME IS NOT ON THE GALA LEDGER.',
    'CONCIERGE-9: ACCESS GRANTED ONLY UPON DEFEATING CONCIERGE-9 AT CHESS.',
  ],
  conciergeAgain: 'CONCIERGE-9: A REMATCH, GUEST?', // new
  conciergeChoices: ['PLAY', 'NOT YET'],
  conciergeWon: ['You\'re on the list! MONACO magnet earned.'],
  conciergeAfter: ['CONCIERGE-9: GUEST, THE GALA IS ON THE YACHT. PLEASE USE THE STAFF CORRIDOR. MIND THE STAFF.'], // new
  conciergeDone: ['CONCIERGE-9: ENJOY THE GALA, GUEST. THE STAFF CORRIDOR IS TO YOUR RIGHT.'], // new
  staffLocked: ['STAFF ONLY. The door is locked, and the guest list does not know you yet.'], // new
  slots: ['A slot machine. It has a little magnet of Monaco glued to it. Somebody missed one.'], // new
  felt: ['Green felt, a stack of chips and a sign: "NO PHOTOGRAPHY". You keep the camera down. For now.'], // new

  // ── Monaco, room 2: the staff corridor ──
  corridor: ['The staff corridor. Two guards, one rhythm. You know it from the photos.'], // new: the stakeout pays off
  corridorRule: ['Stay out of the yellow light. If a guard sees you, you are walked back to this door.'], // new
  corridorRun: {
    title: 'STAFF CORRIDOR',
    info: (beat) => `ROTATION ${beat}/4`, // new
    caught: ['GUARD: Guests are not permitted back here, sir. This way, please.', 'You are walked, very politely, back to the door.'], // new
    timeout: ['GUARD: Guests are not permitted back here, sir. This way, please.'], // new
    hint: ['LAB MATE (HINT): Sight cones repeat on a 4-beat period. Wait in the alcove, dash on 3.'],
    skipAsk: 'CANAL RACER (TEXT): I can ring my bell under the window and pull them away. Want a distraction?', // new
    retry: 'TRY AGAIN',
    skip: 'RING THE BELL',
    skipLines: ['*TRING TRING!* Both guards turn to the window. You walk straight through.'], // new
  },
  corridorWon: ['The harbour door. Salt air. The yacht is right there, and so is the water.'], // new

  // ── Monaco, room 3: the yacht and the vault ──
  quay: ['COVE SNORKELER (TEXT): Steady kick. Stay under the jetty shadow.'], // new: the swim lesson pays off
  deckRule: ['A deckhand stands at the head of the gangway, watching it. Only the gangway.'], // new
  deckRun: {
    title: 'THE COLLECTOR\'S YACHT', // new
    info: () => 'REACH THE VAULT DOOR', // new
    caught: ['DECKHAND: Crew only on the gangway, sir. Back to the quay, please.'], // new
    timeout: ['DECKHAND: Crew only on the gangway, sir. Back to the quay, please.'], // new
    hint: ['COVE SNORKELER (TEXT): Not the gangway. Swim round the top of the lane and climb up the bow.'], // new
    skipAsk: 'COVE SNORKELER (TEXT): Want me to splash about off the stern and keep him busy?', // new
    retry: 'SWIM IT',
    skip: 'MAKE A SPLASH',
    skipLines: ['A loud splash off the stern. The deckhand leans over the rail, and you walk straight up the gangway.'], // new
  },
  hull: ['You haul yourself up the hull and drip quietly onto the deck.'], // new
  vault: ['Thousands of magnets sit behind glass, alphabetised from A to Z. Untouched.'],
  collector: [
    'COLLECTOR: Do not breathe on the glass. You are fogging Prague.',
    'COLLECTOR: Your seven had charming little scratches. Very authentic. Acquired.',
  ],
  ownEveryCity: 'COLLECTOR: I own every city in the world.',
  streetChoices: ['NAME ONE STREET', 'GIVE THEM BACK'],
  nameStreet: ['COLLECTOR: ...', 'COLLECTOR: Streets are for pedestrians. I have the complete set.'],
  giveBack: ['COLLECTOR: Returns are not accepted. All sales are final.'], // new
  collectorAgain: 'COLLECTOR: Back to browse? Hands where I can catalogue them.', // new
  collectorChoices: ['FIGHT', 'NOT YET'],
  restored: [
    'The glass case swings open. Seven magnets, still scratched: Vancouver, Nanaimo, Tofino, Montréal, Québec, Moncton, Halifax.', // new
    'Behind you the vault door yawns open, and the sea breeze starts carrying the rest of the collection back toward the shops.', // new (bible)
  ],
  collectorGone: ['The vault is empty. A single price tag flutters on the floor.'], // new

  // ── Memory: the Promenade at dusk ──
  pocket: ['Seven warm magnets rattle in your pocket. Nobody is chasing you.'],
  hopOn: ['CANAL RACER: Hop on! Sea breeze is blowing the whole collection back to the shops.'],
  rideGuide: ['Ride the Promenade back to Nice. No timer. No guards. Just the road.'], // new
  rideEnd: [
    'Dusk turns the Promenade pink. One last bell ring along the water.',
    'CANAL RACER: *TRING TRING!*',
  ],
  rideAgain: ['CANAL RACER: Nice is that way. Along the water. Take your time - nobody\'s chasing.'], // new

  corridorBack: ['The casino door has locked behind you. Staff only, both ways.'], // new
  yachtAgain: ['The Collector\'s yacht, rocking gently. The deckhand is still watching the gangway.'], // new

  // ── Misc ──
  ferryClosed: ['FERRY CAPTAIN: The Lisbon run\'s still laid up, friend. You came by plane anyway.'], // new
};

export const CH3_STEPS = {
  fly: 'Meet Prof. Atlas at the Air Terminal',
  shop: 'Find a magnet in Amsterdam',
  ring: 'Cross every canal bridge exactly once',
  racer: 'Race the Canal Racer',
  cafe: 'Plan the job at the Paris café',
  ace: 'Head south past the Eiffel Tower',
  cannes: 'Win the Cannes photo contest',
  stakeout: 'Watch the yacht from Castle Hill, Nice',
  swim: 'Swim lesson at Paloma Beach',
  valet: 'Get past the valets at the Monaco casino',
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
  paloma: 'Meet the Cove Snorkeler at Paloma Beach',
  concierge: 'Beat CONCIERGE-9 at chess',
  staffDoor: 'Through the staff door',
  rideNice: 'Ride the Promenade back to Nice',
  hopOn: 'Meet the Canal Racer at the harbour',
};

// ── The frontier: Chapter 4 hasn't been built yet ──
export const FRONTIER4_TEXT = {
  tracker: {
    title: 'CHAPTER 4 · IBERIA AND THE STRAIT',
    text: 'The train from Nice to Barcelona. Not boarding yet.', // new
  },
  racer: [
    'CANAL RACER: Train to Barcelona leaves when it leaves. I\'m riding home the long way.', // new
    'CANAL RACER: Seven magnets, one fridge, zero list. Tot ziens, tourist!', // new
  ],
  racerAgain: ['CANAL RACER: *TRING TRING!* Still here? The platform\'s that way.'], // new
};
