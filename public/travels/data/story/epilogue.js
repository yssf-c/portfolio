// ═══════════════════════════════════════════════
// EPILOGUE — every line of text. Logic: js/story/epilogue.js.
// The editor's script (scratchpad neon-script-notes.md, Epilogue);
// `// new` marks lines written for this build. The bench's three lines,
// "You never buy a magnet of where you live." and the final card are
// protected, verbatim.
// ═══════════════════════════════════════════════

export const EPILOGUE_TEXT = {
  // ── Rabat, the bench: only the three protected lines (the staging shows
  // the rest: the camera on the bench, Prof. Atlas with the yellowed pass,
  // Director Standby in a gate agent's coat walking up the path) ──
  late: 'PROF. ATLAS: You\'re late.',
  seat: 'STANDBY: Thirty years. Is the seat taken?',
  kept: 'PROF. ATLAS: I kept it.',

  // ── Ottawa, home ──
  homeCard: { name: 'OTTAWA', sub: 'HOME' }, // new
  fridge: [
    'NARRATOR: The fridge is full. Twenty-two cities, every outline covered.',
    'NARRATOR: Wait. One faint outline sits in the bottom corner, with no name under it.',
  ],
  knock: ['NARRATOR: A knock at the front door. The crew, Tower Ace, Lab Mate, and Prof. Atlas stand outside.'],
  magnet: 'CREW: You never buy a magnet of where you live. So we made you one.',
  magnetDone: ['NARRATOR: OTTAWA magnet earned! Learned HOMEWARD BOUND.'],
  croissant: [
    'LAB MATE: Also - did you remember my Paris croissant?',
    'NARRATOR: You hand over a slightly squished paper bag. Lab Mate beams.',
  ],
  outside: ['TOWER ACE: Driveway. One shot. Then we eat.'], // new

  // ── The driveway (the last input) ──
  driveway: [
    'NARRATOR: Evening light on the driveway. Tower Ace tosses you the basketball.',
    'NARRATOR: The hoop that said "Not yet" all winter says nothing.',
    'NARRATOR: Hold, and release at the top of the arc.',
  ],
  shotLater: ['TOWER ACE: Take your time. The hoop isn\'t going anywhere.'], // new
  finalCard: 'Some stories are worth finishing late.',

  // ── Free roam after the card ──
  roam: ['NARRATOR: Home in Ottawa. The whole map is still out there, and the camera has plenty of battery.'], // new
  fridgeAfter: ['NARRATOR: Every outline covered. Ottawa in the bottom corner, where it was all along.'], // new
  crewAfter: ['LAB MATE: Q.E.D. Now go collect more data.'], // new
  aceAfter: ['TOWER ACE: Rematch any time. I\'m not counting anymore. Four-zero.'], // new
  atlasAfter: ['PROF. ATLAS: The world is still open. Go see it.'], // new
};

export const EPILOGUE_STEPS = {
  bench: 'The bench by the Hassan Tower', // new
  credits: 'The credits', // new
  fridge: 'Home: the fridge', // new
  door: 'Someone is at the door', // new
  hoop: 'The driveway hoop', // new
};

/**
 * The credits: one line per frame, over the player's own postcards in the
 * order they were taken (js/game/credits.js). The game is the owner's; the
 * cast are the game's own characters (no invented real people).
 */
export const CREDITS_LINES = [
  'TRAVEL JOURNAL', // new
  'A game by Youssef Chouay', // new
  'Story, code, maps and pixels: Youssef Chouay', // new
  'Every postcard shot on the A7III', // new
  'PROF. ATLAS', // new
  'TOWER ACE', // new
  'LAB MATE', // new
  'THE CREW', // new
  'DEE, LAY & CARRY-ON', // new
  'THE KEEPERS: Bar Judge · Tide Warden · Magnetist · Gale Captain · Canal Racer · El Arquitecto · Gorge Guardian · Atlas Mirage', // new
  'THE COLLECTOR · LT. FINAL CALL · DIRECTOR STANDBY', // new
  'DR. SAMI, and every physio session', // new
  'LE GRAND MAÎTRE', // new
  'THE STORYTELLER OF RABAT', // new
  'RIVAL FATE', // new
  'Twenty-two cities. Two summers. One tendon.', // new
  'Thank you for playing.', // new
];
export const CREDITS_TITLE = 'CREDITS'; // new

/** The free-roam stand-in after the final card (js/story/frontier.js, until the postgame lands). */
export const POSTGAME_TEXT = {
  tracker: { title: 'HOME · OTTAWA', text: 'The world is still open. Fly anywhere you have been.' }, // new
  terminal: ['NARRATOR: The departures board flips through every city you have been. Fly anywhere: the map is yours.'], // new
  sami: ['DR. SAMI: Cleared, and staying cleared. Go on - the world is still open.'], // new
};
