// ═══════════════════════════════════════════════
// EPILOGUE — every line of text. Logic: js/story/epilogue.js.
// Kept word for word: the bench's three lines, "You never buy a magnet
// of where you live." and the final card.
// ═══════════════════════════════════════════════

export const EPILOGUE_TEXT = {
  // ── Rabat, the bench: only the three protected lines (the staging shows
  // the rest: the camera on the bench, Prof. Atlas with the yellowed pass,
  // Director Standby in a gate agent's coat walking up the path) ──
  late: 'PROF. ATLAS: You\'re late.',
  seat: 'STANDBY: Thirty years. Is the seat taken?',
  kept: 'PROF. ATLAS: I kept it.',

  // ── Ottawa, home ──
  homeCard: { name: 'OTTAWA', sub: 'HOME' },
  fridge: ['One outline left. No name underneath.'],
  knock: ['A knock. The crew, Tower Ace, Lab Mate and Prof. Atlas on the step, all hiding something.'],
  magnet: 'CREW: You never buy a magnet of where you live. So we made you one.',
  magnetDone: ['The OTTAWA magnet. It fits the outline exactly. New move: HOMEWARD BOUND.'],
  croissant: [
    'LAB MATE: Also. Did you remember my Paris croissant?',
    'You hand over a very squished paper bag. Lab Mate beams anyway.',
  ],
  outside: ['TOWER ACE: One shot. Then we eat.'],

  // ── The driveway (the last input) ──
  driveway: ['Evening light on the driveway. Ace bounce-passes you the ball.'],
  shotLater: ['TOWER ACE: Take your time. You\'re good at that now.'],
  finalCard: 'Some stories are worth finishing late.',

  // ── Free roam after the card ──
  roam: ['Home in Ottawa. The whole map is still out there, and the camera battery is full.'],
  fridgeAfter: ['Every outline covered. Ottawa in the bottom corner, where it was all along.'],
  crewAfter: ['LAB MATE: Q.E.D. Now go collect more data. And croissants.'],
  aceAfter: ['TOWER ACE: Rematch any time. I\'m not counting anymore. (Four-zero.)'],
  atlasAfter: ['PROF. ATLAS: The world is still open. Go see it. Text me when you land.'],
};

export const EPILOGUE_STEPS = {
  bench: 'The bench by the Hassan Tower',
  credits: 'The credits',
  fridge: 'Home: the fridge',
  door: 'Someone is at the door',
  hoop: 'The driveway hoop',
};

/**
 * The credits: one line per frame, over the player's own postcards in the
 * order they were taken (js/game/credits.js). The game is the owner's; the
 * cast are the game's own characters (no invented real people).
 */
export const CREDITS_LINES = [
  'THE LONG WAY TO RABAT',
  'A game by Youssef Chouay',
  'Story, code, maps & pixels — Youssef Chouay',
  'Every postcard shot on the A7III',
  'PROF. ATLAS — Keeper of the map',
  'TOWER ACE — Skyline scoreboard',
  'LAB MATE — Proofs & croissants',
  'THE CREW — Five friends, one car',
  'DEE, LAY & CARRY-ON — Unlicensed baggage audit',
  'CONCIERGE-9 — Grandmaster of the ninth file',
  'KEEPERS — Bar Judge · Tide Warden · Magnetist · Gale Captain',
  'Canal Racer · El Arquitecto · Gorge Guardian · Atlas Mirage',
  'DR. SAMI — Fourteen weeks, no shortcuts',
  'THE COLLECTOR · LT. FINAL CALL · DIRECTOR STANDBY',
  'LE GRAND MAÎTRE · STORYTELLER OF RABAT · RIVAL FATE',
  'Twenty-two cities. Two summers. One tendon.',
  'Thank you for playing.',
];
export const CREDITS_TITLE = 'CREDITS'; // new

/** The free-roam stand-in after the final card (js/story/frontier.js, until the postgame lands). */
export const POSTGAME_TEXT = {
  tracker: { title: 'HOME · OTTAWA', text: 'The world is still open. Fly anywhere you\'ve been.' },
  terminal: ['The departures board flips through every city you\'ve been. Pick one.'],
  sami: ['DR. SAMI: Cleared, and staying cleared. Warm up first.'],
};
