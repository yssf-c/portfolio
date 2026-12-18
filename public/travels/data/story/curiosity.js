// ═══════════════════════════════════════════════
// CURIOSITY — every line of the NOTES log (js/game/curiosity.js +
// js/ui/menu.js NOTES tab) and the five optional mysteries threaded
// through the world (js/story/curiosity.js + js/story/curio/*).
//
// Nothing here is required to finish the story. Every clue is a thing
// you can walk past. The only key to any of it is what you know:
// a pattern, a time, a name, a place. Knowing it is enough.
//
// Clue fields
//   mystery   which thread it belongs to
//   title     short card title in the log (shown once found)
//   place     where it was found (shown once found)
//   text      what Youssef wrote down (shown once found)
//   rumor     the faint card shown BEFORE it is found, once a found
//             clue points at it (`leads`) or it is a `seed`
//   leads     clue ids this one points the player toward
//   key       true = needed to solve the mystery (default true)
//   seed      true = its rumor shows from the start of the thread's
//             `opens` chapter, with no other clue found
//
// Same format as every story file: 'SPEAKER: text' lines for scenes
// (no speaker = narrator); arrays are pages.
// ═══════════════════════════════════════════════

export const NOTES_TEXT = {
  tab: 'NOTES',
  empty: 'Nothing written down yet. Some things in this world are worth a second look.',
  intro: 'Things noticed on the way. Faint cards are leads: someone mentioned it, or something pointed there.',
  found: 'NOTED',
  solved: 'SOLVED',
  lead: 'LEAD',
  count: (n, total) => `${n} of ${total}`,
  newBadge: 'NEW',
  toastLead: 'New lead in NOTES',
  toastSolved: 'A thread comes together',
};

export const MYSTERIES = [
  {
    id: 'route96',
    title: 'The Cartographer\'s Route',
    opens: 'prologue',
    teaser: 'Someone scratched a small compass rose into Ottawa long before you were born.',
    solved: 'Summer 1996. Atlas and S. walked half a Grand Continental in ink and planned the other half in pencil. She flew home to work one more month. Her flight back to meet him was cancelled at Gate B22. He waited at the Hassan Tower for a year. Your 2027 itinerary is the pencil half.',
  },
  {
    id: 'goose',
    title: 'Carry-On\'s Pockets',
    opens: 'prologue',
    teaser: 'The goose took your lens cap. It did not look sorry.',
    solved: 'Carry-On is not a thief. She keeps one thing from every place she is dragged to, and she brings it home. Home is a nest under a bridge on the Rideau Canal.',
  },
  {
    id: 'lantern',
    title: 'The False Light',
    opens: 'ch2',
    teaser: 'The Wreckers\' lantern blinks the same way every time.',
    solved: 'Long, short, short, long. The Wreckers did not invent the false light. They inherited it from an older crew on the Pacific, and the first thing that crew ever kept is still in a sea cave under Cox Bay.',
  },
  {
    id: 'clocks',
    title: 'The Stopped Clocks',
    opens: 'ch5',
    teaser: 'The arena clock stopped when the lights went out. It is not the only one.',
    solved: '9:47 PM. Every clock you looked at after the court went dark stopped at the minute the tendon went. On the Top of Europe you wound one back up, and Fate noticed.',
  },
  {
    id: 'tally',
    title: 'Ace\'s Count',
    opens: 'side_toronto',
    teaser: 'Tower Ace counts everything. Even the waiting.',
    solved: 'Five skylines, five little tallies, all in the same red marker. Ace was always there first. He was always still there when you arrived.',
  },
];

export const CLUES = [
  // ── The Cartographer's Route ─────────────────────────────────
  {
    id: 'r96_plaza', mystery: 'route96', seed: true,
    title: 'A rose on the plaza', place: 'Ottawa, the plaza',
    rumor: 'Prof. Atlas sits on the same plaza bench every morning. Look at it closely.',
    text: 'A compass rose scratched under the bench: four points, an A in the north arm. Beside it, YOW 06·96.',
    leads: ['r96_pier'],
  },
  {
    id: 'r96_pier', mystery: 'route96',
    title: 'Salt on the rose', place: 'Halifax, the pier',
    rumor: 'If he left Ottawa in June 1996 heading east, he left by sea.',
    text: 'The same rose on a pier bollard, worn by salt. HFX 06·96. Under it, small: SHIP, NOT PLANE. CHEAPER. SLOWER. FINE.',
    leads: ['r96_case', 'r96_port'],
  },
  {
    id: 'r96_case', mystery: 'route96',
    title: 'A leather case', place: 'Tofino, the sea cave at Cox Bay',
    rumor: 'A case tagged A. ATLAS was lost on the road in 1996. Wreckers keep what travellers lose.',
    text: 'Tagged A. ATLAS, RABAT. Inside, a folded map of Europe: Lisbon to Tangier inked in, and a second line in pencil. Paris, Milan, Como, the coast, the Alps, Lucerne. Two initials on the flap: A and S.',
    leads: ['r96_barcelona', 'r96_lucerne'],
  },
  {
    id: 'r96_port', mystery: 'route96',
    title: 'Two of them', place: 'Iberia, the ferry port',
    rumor: 'A ship from Halifax lands where the Atlantic ferry lands now.',
    text: 'The rose on a mooring post. LIS 07·96. Under it, in a second hand: SHE TOOK THE WINDOW.',
    leads: ['r96_barcelona'],
  },
  {
    id: 'r96_barcelona', mystery: 'route96',
    title: 'A and S', place: 'Barcelona, the Bunkers',
    rumor: 'Somewhere high over Barcelona, two people watched a sunset in July 1996.',
    text: 'Two roses scratched side by side on the lookout wall. One has an A in the north arm. The other has an S.',
    leads: ['r96_tangier'],
  },
  {
    id: 'r96_tangier', mystery: 'route96',
    title: 'The 30th', place: 'Tangier, the Kasbah wall',
    rumor: 'The inked route ends across the strait, in August.',
    text: 'One rose, alone again. TNG 08·96. SHE FLIES IN FROM OTTAWA ON THE 30TH. GATE B22. I WILL TAKE THE LONG WAY DOWN THE COAST AND MEET HER.',
    leads: ['r96_rabat'],
  },
  {
    id: 'r96_lucerne', mystery: 'route96', key: false,
    title: 'The pencil line', place: 'Lucerne, the lake',
    rumor: 'The pencil half of the old map ends in Lucerne. So does part of yours.',
    text: 'Holding the old map up against the 2027 itinerary: Paris, Milan, Como, the coast, the Alps, Lucerne. The same line. You have been walking his pencil.',
  },
  {
    id: 'r96_rabat', mystery: 'route96',
    title: 'Three hundred and sixty-five', place: 'Rabat, the Hassan Tower',
    rumor: 'Someone waited at the Hassan Tower every sunset for a year. Waiting leaves marks.',
    text: 'The rose on the paving by the bench that faces the tower. Beside it, rows of small strokes in groups of five. Three hundred and sixty-five of them.',
  },

  // ── Carry-On's Pockets ───────────────────────────────────────
  {
    id: 'g_cap', mystery: 'goose', seed: true,
    title: 'The lens cap', place: 'Ottawa, the terminal',
    rumor: 'The goose with the lanyard took your lens cap at the terminal.',
    text: 'Carry-On took the lens cap and walked, not ran, out of the terminal. Geese do not need lens caps.',
    leads: ['g_token'],
  },
  {
    id: 'g_token', mystery: 'goose',
    title: 'A ferry token', place: 'Vancouver, the market',
    rumor: 'Dee and Lay are baggage handlers in Vancouver. Where they work, the goose wanders.',
    text: 'Carry-On, under a market stall, with a brass ferry token in her beak. She looked straight at you and kept it.',
    leads: ['g_bagel'],
  },
  {
    id: 'g_bagel', mystery: 'goose',
    title: 'One bagel', place: 'Montréal, the canal',
    rumor: 'A bakery in Montréal reported one sesame bagel missing. Only one.',
    text: 'Carry-On on the canal bank with a single sesame bagel, uneaten. She is not hungry. She is collecting.',
    leads: ['g_feather'],
  },
  {
    id: 'g_feather', mystery: 'goose',
    title: 'A feather by the fridge', place: 'Ottawa, home',
    rumor: 'Whoever emptied the fridge left something behind.',
    text: 'A goose feather on the kitchen floor. The Collector paid. The goose did the job, and did not take a single magnet for herself.',
    leads: ['g_bell'],
  },
  {
    id: 'g_bell', mystery: 'goose',
    title: 'A bicycle bell', place: 'Amsterdam, the canal ring',
    rumor: 'Amsterdam has more bicycles than people, and one bicycle lost its bell.',
    text: 'Carry-On at the end of a bridge with a chrome bicycle bell. She rang it, once, with her beak. On purpose.',
    leads: ['g_key'],
  },
  {
    id: 'g_key', mystery: 'goose',
    title: 'A blue key', place: 'Frigiliana, the white lanes',
    rumor: 'Every door in Frigiliana is a different blue. One of them cannot be locked any more.',
    text: 'Carry-On on a step with a small blue key. When you got close, she set it down, looked at it, and picked it back up.',
    leads: ['g_dee'],
  },
  {
    id: 'g_dee', mystery: 'goose', key: false,
    title: 'Dee explains', place: 'with the crew',
    rumor: 'Dee and Lay have known that goose longer than they have known each other. Ask them.',
    text: 'DEE: She keeps one thing from every job. Not to sell. She takes them home. Lay thinks home is a canal. I think home is wherever the bread is.',
    leads: ['g_nest'],
  },
  {
    id: 'g_nest', mystery: 'goose',
    title: 'The nest', place: 'Ottawa, under the canal bridge',
    rumor: 'Canada geese go back to the water they were born on. A goose from Ottawa would go back to the canal.',
    text: 'Under the bridge on the Rideau Canal: a nest of lanyard and sticks. A ferry token, a bagel gone hard as wood, a bicycle bell, a blue key. In the middle, a hollow worn exactly the size of your lens cap.',
  },

  // ── The False Light ──────────────────────────────────────────
  {
    id: 'l_log', mystery: 'lantern', seed: true,
    title: 'The keeper\'s log', place: 'Halifax, the lighthouse',
    rumor: 'The real lighthouse keeps a logbook. Keepers write down every light they see.',
    text: 'Keeper\'s log, last page: THE FALSE LIGHT AGAIN. LONG, SHORT, SHORT, LONG. NOT A WARNING. A SIGNATURE.',
    leads: ['l_ledger'],
  },
  {
    id: 'l_ledger', mystery: 'lantern',
    title: 'Old Lantern\'s ledger', place: 'Hopewell, the tide cave hoard',
    rumor: 'A crew that steals for a living keeps books. Somewhere in the hoard is the ledger.',
    text: 'First page of the ledger, older ink than the rest: LEARNED THE LIGHT FROM THE WEST COAST CREW. THEIR FIRST HAUL STILL SITS IN THE CAVE AT TOFINO, IN THE SEA CAVE UNDER COX BAY, BEHIND THE LAMP. SAME SIGNAL OPENS IT.',
    leads: ['l_lamp'],
  },
  {
    id: 'l_lamp', mystery: 'lantern',
    title: 'The lamp in the cave', place: 'Tofino, the sea cave at Cox Bay',
    rumor: 'Under the cliffs at Cox Bay there is a sea cave with an old lamp in it. It has one shutter lever.',
    text: 'Long, short, short, long. The lamp answered, and the rock behind it was never rock. Behind it: the West Coast crew\'s first haul. One suitcase, from 1996.',
    leads: ['r96_case'],
  },

  // ── The Stopped Clocks ───────────────────────────────────────
  {
    id: 'c_arena', mystery: 'clocks', seed: true,
    title: 'The arena clock', place: 'New York, the Arena',
    rumor: 'When the lights came back on in the Arena, nobody looked at the wall clock.',
    text: 'The wall clock behind the basket. The second hand is not moving. 9:47 PM.',
    leads: ['c_clinic', 'c_bedside'],
  },
  {
    id: 'c_clinic', mystery: 'clocks',
    title: 'The clinic clock', place: 'Ottawa, the clinic',
    rumor: 'Dr. Sami complains about the clock in the waiting room.',
    text: 'The waiting room clock says 9:47. DR. SAMI: New battery last week. It just will not go.',
    leads: ['c_dream'],
  },
  {
    id: 'c_bedside', mystery: 'clocks', key: false,
    title: 'The bedside clock', place: 'Ottawa, home',
    rumor: 'You have not looked at your own alarm clock since New York.',
    text: 'The alarm clock on the nightstand blinks 9:47, 9:47, 9:47. Unplugging it does nothing.',
  },
  {
    id: 'c_dream', mystery: 'clocks',
    title: 'The dream clocks', place: 'the New York dream',
    rumor: 'In the last dream, the empty arena is quieter than it should be. Listen for ticking.',
    text: 'In the dream every clock in the arena says 9:47, and every one of them is ticking. They tick and do not move.',
    leads: ['c_lucerne'],
  },
  {
    id: 'c_lucerne', mystery: 'clocks',
    title: 'One minute early', place: 'Lucerne, the old wall',
    rumor: 'Lucerne\'s oldest clock is allowed to strike a minute before all the others. It always has been.',
    text: 'The oldest clock in Lucerne says 9:46 and is moving. One minute before. Whatever stopped the others has not caught this one.',
    leads: ['c_summit'],
  },
  {
    id: 'c_summit', mystery: 'clocks',
    title: 'The summit clock', place: 'Jungfraujoch, the observatory',
    rumor: 'There is a clock at the Top of Europe. If it is stopped too, maybe it can be wound.',
    text: 'Stopped at 9:47, like the others. You wound it. It ticked once, then again, then kept going.',
  },

  // ── Ace's Count ──────────────────────────────────────────────
  {
    id: 't_cn', mystery: 'tally', seed: true,
    title: 'Red marker, 356 m', place: 'Toronto, the CN Tower ring',
    rumor: 'Tower Ace walked the EdgeWalk twice. He would have left proof.',
    text: 'On the railing post, in red marker: ACE. Then two tally strokes, and a third, smaller: WAITED FOR YOU.',
    leads: ['t_eiffel'],
  },
  {
    id: 't_eiffel', mystery: 'tally',
    title: 'Red marker, Paris', place: 'Paris, under the Eiffel Tower',
    rumor: 'Ace said he was racing you to Paris. Racers mark the finish line.',
    text: 'Under the tower, on the leg nearest the café: ACE, a little red tally, and the date. He got there first, and he stayed.',
    leads: ['t_catwalk'],
  },
  {
    id: 't_catwalk', mystery: 'tally',
    title: 'Red marker, the catwalk', place: 'New York, the catwalk',
    rumor: 'Ace counted every possession out loud. He counted the catwalk too.',
    text: 'On a catwalk beam above the court: ACE, a tally, and WE ARE LATE FOR TIP-OFF. Underlined twice.',
    leads: ['t_duomo'],
  },
  {
    id: 't_duomo', mystery: 'tally',
    title: 'Red marker, the Duomo', place: 'Milan, the Duomo roof',
    rumor: 'Ace said: see you at the top of the next skyline. The Duomo roof is the next skyline.',
    text: 'Behind a spire: ACE, a tally, and DON\'T TELL HIM I WAITED A YEAR.',
    leads: ['t_summit'],
  },
  {
    id: 't_summit', mystery: 'tally',
    title: 'Red marker, the top', place: 'Jungfraujoch, the summit',
    rumor: 'There is one skyline left above all the others.',
    text: 'On the summit rail, the last one: ACE, five tallies in a gate, and SKYLINES WAITED AT: 5. WORTH IT: 5.',
  },
];

// Small scenes the mysteries play when they come together (written for
// js/story/curio/*). Lines only; the staging lives in the modules.
export const CURIO_SCENES = {
  // The goose's nest: shown when the nest is found
  nest: [
    'Something honks from under the bridge.',
    'CARRY-ON: HONK.',
    'She nudges the lens cap toward you with her beak, then sits back down on everything else.',
  ],
  nestRepeat: ['CARRY-ON: Honk.'],
  // The lamp in the Tofino tide cave. The choice is asked four times.
  lampAsk: 'The lamp has one shutter lever. How long do you hold it open?',
  lampChoices: ['LONG', 'SHORT'],
  lampWrong: ['The lamp flickers and goes dark. Nothing moves.'],
  lampNoIdea: ['An old lamp with a shutter lever. It does nothing on its own.'],
  lampOpen: [
    'The light holds. Somewhere behind the rock, something heavy shifts.',
    'The back wall swings open on a hinge someone oiled thirty years ago.',
  ],
  // Rabat, the route complete: Atlas, in the postgame
  atlasRoute: [
    'You hand Prof. Atlas the old map.',
    'PROF. ATLAS: Where did you... no. I know where. Tofino.',
    'PROF. ATLAS: The ink is ours. The pencil was hers. We were going to do the pencil part together.',
    'PROF. ATLAS: You did it for us. In order, even.',
    'He takes out a pen and inks over the pencil line, slowly, city by city.',
    'PROF. ATLAS: Summer \'28 is not booked yet. I should ask someone at the counter.',
  ],
  // A postcard on the fridge after atlasRoute
  postcard: 'LUCERNE. FINALLY. THE LAKE IS EXACTLY AS BLUE AS THE PENCIL. A & S.',
  // The summit clock before the final duel (Jungfraujoch)
  windAsk: 'A clock on the observatory wall, stopped at 9:47. Wind it?',
  windChoices: ['WIND IT', 'LEAVE IT'],
  fateNoticed: [
    'RIVAL FATE: You wound the clock.',
    'RIVAL FATE: Everyone else just waits for me to leave.',
  ],
  // After the final duel, when the clock was wound
  clocksRun: ['Far below, in every town you have walked through, the clocks start again.'],
  // Ace, after the count is complete (postgame, Ottawa plaza)
  aceCount: [
    'TOWER ACE: You found them. All five.',
    'TOWER ACE: Don\'t make it weird.',
    'TOWER ACE: ...Six, now. I waited for you to find them.',
  ],
};
