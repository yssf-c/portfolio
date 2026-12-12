// ═══════════════════════════════════════════════
// SIDE QUEST · THE EDGEWALK DARE (Toronto) — every line.
// Chapter logic: js/story/side_toronto.js
// ═══════════════════════════════════════════════

export const TORONTO_TEXT = {
  squad: ['SQUAD MATE: Still can\'t believe we did the EdgeWalk. 356 m up, hands-free!'],
  crawlAsk: 'SQUAD MATE: Food crawl first? Tacos, dumplings, churros - refill your snacks!',
  crawlChoices: ['LET\'S EAT', 'STRAIGHT TO THE TOWER'],
  crawl: ['Tacos. Dumplings. Churros. A second round of churros "for the road".'],
  refilled: 'Snacks refilled!',
  crawlDone: ['SQUAD MATE: Bag\'s full again. Now go beat Ace before he starts bragging.'],
  tower: ['SQUAD MATE: Ace is up the CN Tower. Of course he is. Take the elevator.'],
  squadAfter: ['SQUAD MATE: Kensington\'s always here. The churro guy knows your name now.'],

  ringEnter: ['356 metres up. The wind is doing its best to have a conversation with you.'],
  ace: ['TOWER ACE: 356 metres up, leaning back, hands-free. I did the EdgeWalk TWICE. Race you?'],
  ace2: 'TOWER ACE: Full ring, into the wind. Beat my clock and I\'ll teach you my best move.',
  raceChoices: ['RACE HIM', 'CATCH MY BREATH'],
  breath: ['TOWER ACE: Take your time. The wind isn\'t going anywhere. Neither am I.'],
  lose: ['TOWER ACE: Still got the record! Shake out the knees and run it back.'],
  win: ['TOWER ACE: Okay, okay — you\'ve got a head for heights. See you at the top of the next skyline.'],
  reward: ['TOWER ACE: SKYLINE FOCUS is yours.', 'You learned SKYLINE FOCUS! It packs into your first slot.'],
  aceAfter: ['TOWER ACE: Two-zero? No. That was a race, not a bout. Still one-zero. I\'m counting.'],
  elevator: ['The elevator hums back down to Front Street.'],
};

export const TORONTO_STEPS = {
  squad: 'Meet Squad Mate at Kensington Market',
  tower: 'Ride up the CN Tower',
  race: 'Beat Tower Ace around the EdgeWalk ring',
};
