// ═══════════════════════════════════════════════
// SIDE QUEST · THE EDGEWALK DARE (Toronto) — every line.
// Chapter logic: js/story/side_toronto.js
// ═══════════════════════════════════════════════

export const TORONTO_TEXT = {
  squad: ['SQUAD MATE: Still can\'t believe we did the EdgeWalk. 356 m up, hands-free!'],
  crawlAsk: 'SQUAD MATE: Food crawl first? Tacos, dumplings, churros. Your snack bag looks sad.',
  crawlChoices: ['LET\'S EAT', 'TO THE TOWER'],
  crawl: ['Tacos. Dumplings. Churros. A second round of churros "for the road".'],
  refilled: 'Snack bag refilled.',
  crawlDone: ['SQUAD MATE: Bag\'s full. Now go beat Ace before he finds someone new to brag to.'],
  tower: ['SQUAD MATE: Ace is up the CN Tower. Of course he is. Take the elevator.'],
  squadAfter: ['SQUAD MATE: Kensington\'s always here. The churro guy knows your name now.'],

  ringEnter: ['356 metres up, outside the glass. Streetcars the size of staples. The wind wants a word.'],
  ace: ['TOWER ACE: Leaning back, hands-free, 356 metres up. I\'ve done this ring twice. Race you?'],
  ace2: 'TOWER ACE: Full ring, into the wind. Beat my clock and I\'ll teach you my best move.',
  raceChoices: ['RACE HIM', 'CATCH MY BREATH'],
  breath: ['TOWER ACE: Take your time. The wind isn\'t going anywhere. Neither am I.'],
  lose: ['TOWER ACE: Still got the record! Shake out the knees and run it back.'],
  win: ['TOWER ACE: Clean run. Didn\'t even grab the rail on gust three.', 'TOWER ACE: Still. My bag weighs less than yours. That counts for something.'],
  reward: ['TOWER ACE: Fine. SKYLINE FOCUS. Eyes on the far point, never your feet.', 'You learned SKYLINE FOCUS. It packs into your first slot.'],
  aceAfter: ['TOWER ACE: That was a race, not a bout. The scoreboard doesn\'t move. I checked.'],
  elevator: ['The elevator hums back down to Front Street. Your knees arrive a second later.'],
};

export const TORONTO_STEPS = {
  squad: 'Meet Squad Mate in Kensington',
  tower: 'Go up the CN Tower',
  race: 'Beat Ace round the EdgeWalk',
};
