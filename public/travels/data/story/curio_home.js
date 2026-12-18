// ═══════════════════════════════════════════════
// CURIO · HOME — the lines of the Ottawa and Toronto secrets
// (js/story/curio/home.js). The clue cards themselves and the shared
// scenes (the nest, Atlas's route, Ace's count, the postcard) live in
// data/story/curiosity.js; this file holds the staging lines around
// them and the small one-offs that never reach NOTES.
//
// Same format as every story file: 'SPEAKER: text' (no speaker =
// narrator); arrays are pages.
// ═══════════════════════════════════════════════

export const CURIO_HOME_TEXT = {
  // ── Ottawa plaza: Prof. Atlas's bench (r96_plaza) ──
  bench: [
    'Prof. Atlas\'s bench. The paint is worn through on the left, where he always sits.',
    'Under the seat, scratched into the paving stone: a small compass rose. An A in the north arm.',
    'Beside it, in the same careful hand: YOW 06·96.',
  ],
  // the bench again, once the rose is in NOTES: a view worth sitting for
  sit: ['You sit on Atlas\'s bench for a while. The locks, the Hill, the river going by.'],
  sitNight: ['You sit for a while. The Peace Tower clock is lit, and the river is black and very quiet.'],
  sitBoot: ['You sit on Atlas\'s bench and stretch the boot out. The river does not need anything from you today.'],
  sitGone: ['His bench. Somebody should keep it warm until he is back.'],

  // ── The terminal: where Carry-On stood (g_cap, for saves from before the log) ──
  capFeather: [
    'A grey-and-white feather on the pavement, right where the goose stood.',
    'The clip on your camera strap is still empty. Item 47 walked out of here.',
  ],

  // ── Home: the kitchen floor after the fridge was emptied (g_feather) ──
  feather: [
    'You pick up the feather by the fridge. Grey and white, the quill still stiff.',
    'A Canada goose was in your kitchen. Seven magnets went to the Collector. Not one went with her.',
  ],

  // ── Home: the nightstand and its alarm clock (c_bedside) ──
  nightstand: 'NIGHTSTAND',
  alarmEarly: ['Your alarm clock. Set for 6:10. Flights leave early.'],
  alarmStopped: [
    'The alarm clock on the nightstand blinks 9:47. 9:47. 9:47.',
    'You pull the plug out of the wall. It keeps blinking.',
  ],
  alarmStoppedAgain: ['9:47. 9:47. 9:47. The plug is still on the floor.'],
  alarmRunning: ['The alarm clock shows the right time again. It has since the Top of Europe.'],
  // wound before you ever looked at it (c_bedside)
  alarmRunningFirst: [
    'The alarm clock shows the right time. Its plug is on the floor beside it, pulled out.',
    'You remember now. All through the boot weeks it blinked 9:47, plugged in or not, and you stopped looking at it.',
  ],

  // ── The clinic window (c_clinic) ──
  clinicWindow: 'CLINIC WINDOW',
  clinicEarly: ['Through the window: a waiting room, a rack of pamphlets about ankles, and a clock with the right time.'],
  clinicStopped: [
    'Through the window, over the waiting room chairs, the clock says 9:47. The second hand is not moving.',
    'DR. SAMI: New battery last week. It just will not go.',
  ],
  clinicStoppedAgain: ['The waiting room clock still says 9:47.'],
  clinicRunning: [
    'The waiting room clock is going again.',
    'DR. SAMI: Fixed itself. I have decided not to ask.',
  ],
  // wound before anyone looked: Dr. Sami still tells you when it stopped (c_clinic)
  clinicRunningFirst: [
    'The waiting room clock is going again. Dr. Sami taps the glass as you pass.',
    'DR. SAMI: Sat at 9:47 for weeks. New battery, nothing. Then one morning it was just going.',
    'DR. SAMI: I have decided not to ask.',
  ],

  // ── The Rideau Canal, under the plaza (g_nest) ──
  // before Chapter 4 is done: somebody is building something (no NOTES)
  nestBuild: [
    ['Down where the canal runs under the plaza: a few sticks, laid in a careful ring on the ledge.', 'Nobody home.'],
    ['The ring of sticks under the plaza has a floor now. Somebody has been busy.', 'Nobody home.'],
    ['The nest under the plaza is bigger again. Woven through it: a strip of red lanyard.', 'Nobody home.'],
    ['The nest is deep enough to sit in now, and lined with something soft. It is waiting for something.', 'Nobody home.'],
  ],
  nestSame: ['The nest under the plaza. Nobody home.'],
  // the full nest, before Chapter 7's terminal (she is not done with the lens cap)
  nestKeep: [
    'She nudges the lens cap toward you with her beak. When you reach for it, she nudges it back.',
    'Not yet. She sits back down on everything else.',
  ],
  // the full nest, after the cap came home at the terminal
  nestEmpty: [
    'In the middle of the nest, a small round hollow, polished smooth.',
    'She looks at the lens cap on your strap, then sits back down on everything else.',
  ],

  // ── The CN Tower ring (t_cn) ──
  cnTally: [
    'Low on the railing post, where nobody looks, in red marker:',
    'ACE. Two tally strokes, and a third, smaller. Under it: WAITED FOR YOU.',
  ],
  cnTallyAgain: ['ACE. Three red strokes. WAITED FOR YOU.'],

  // ── Payoffs (postgame) ──
  atlasLeave: 'He folds the map along its old creases and walks toward the terminal without looking back.',
  postcardFind: [
    'A postcard, pinned to the wall beside the fridge. Lab Mate must have brought the mail in.',
    'On the front, a lake. On the back:',
  ],
  postcardAgain: ['The postcard from Lucerne. The lake on the front really is pencil blue.'],
  aceMark: 'He uncaps a red marker, crouches, and draws one more stroke on the driveway.',
  aceSix: ['ACE. A gate of five, and one more, still a little wet.'],
};
