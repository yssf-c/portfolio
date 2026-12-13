// ═══════════════════════════════════════════════
// FRONTIER — what the game shows while the story stands at a chapter
// that isn't built yet. One stand-in per chapter it can meet:
//
//   ch2  the crew is still loading the car in Ottawa (Phase 2's stop)
//   ch3  after the Empty Fridge: Prof. Atlas waits at the Ottawa Air
//        Terminal with the Amsterdam ticket (Phase 3a's stop)
//   ch4  after the Riviera: the Canal Racer on the Nice Promenade, the
//        train to Barcelona not boarding yet (Phase 3b's stop)
//   ch5  after the Night Before: Tower Ace at the Ottawa Air Terminal,
//        the New York flight not boarding yet (Phase 3c's stop)
//   ch7  after the comeback: Summer 2027 is booked; the Paris flight is on
//        the board, boarding opens in summer (Phase 4b's stop). Silent: no
//        toast at the hand-off, only the HUD line and the terminal board.
//   ch7  (Phase 4b's stop, gone since Phase 5 registered js/story/ch7.js)
//   postgame  after the Epilogue's final card: free roam, home in Ottawa,
//        the whole world open, every ability (the epilogue granted them),
//        Fly anywhere visited. The terminal board and Dr. Sami say so; Tower
//        Ace stays on the driveway. No sandstorm. (Phase 5's stop.)
//   ch6  (Phase 4a's stop, gone since Phase 4b registered js/story/ch6.js:)
//        after New York: Youssef wakes at the Ottawa clinic in the
//        walking boot. The boot rules are state's own
//        (injuryStage 'boot': HP floor, stamina cap 40, no running, no
//        trainer duels — main.js); this stand-in keeps the clinic, Dr. Sami
//        and the terminal from running the legacy comeback flow (no
//        'recovered', no 2027 rebooking: Chapter 6 owns those).
//
// The world stays open (fly to any town walked into, rematches,
// wildlife, postcards) and the next chapter's regions stay sealed. When
// js/story/<chapter>.js is registered in js/story/index.js the story
// engine stops using this module for it — nothing else to remove.
// Text: data/story/int1.js (FRONTIER_TEXT), data/story/int2.js (FRONTIER3_TEXT),
// data/story/ch3.js (FRONTIER4_TEXT), data/story/int3.js (FRONTIER5_TEXT),
// data/story/ch5.js (FRONTIER6_TEXT).
// From Chapter 5 on the frontier also keeps the sandstorm on the road to
// Rabat (js/story/ch4.js sandstormTrigger) — Morocco stays open by air.
// ═══════════════════════════════════════════════

import { FRONTIER_TEXT as T2 } from '../../data/story/int1.js';
import { FRONTIER3_TEXT as T3 } from '../../data/story/int2.js';
import { CH2_TEXT } from '../../data/story/ch2.js';
import { FRONTIER4_TEXT as T4 } from '../../data/story/ch3.js';
import { FRONTIER5_TEXT as T5 } from '../../data/story/int3.js';
import { FRONTIER6_TEXT as T6 } from '../../data/story/ch5.js';
import { FRONTIER7_TEXT as T7 } from '../../data/story/ch6.js';
import { POSTGAME_TEXT as TP, EPILOGUE_TEXT as TE } from '../../data/story/epilogue.js';
import { sandstormTrigger } from './ch4.js';
import { play, at } from './kit.js';

const CREW = { x: 135, y: 72 }; // the driveway, beside the hoop
const ATLAS = { x: 143, y: 77 }; // the Ottawa Air Terminal doors
const at2 = (c) => c.story.frontier && c.story.currentId === 'ch2';
const at3 = (c) => c.story.frontier && c.story.currentId === 'ch3';
const RACER = { x: 328, y: 105 }; // the Nice Promenade, where the dusk ride ended
const at4 = (c) => c.story.frontier && c.story.currentId === 'ch4';
const ACE = { x: 144, y: 77 }; // beside the Ottawa Air Terminal doors
const at5 = (c) => c.story.frontier && c.story.currentId === 'ch5';
const at6 = (c) => c.story.frontier && c.story.currentId === 'ch6';
const HOME = { x: 133, y: 72 }; // the front door: "go home and rest"
const at7 = (c) => c.story.frontier && c.story.currentId === 'ch7';
const GATE = { x: 147, y: 77 }; // the Ottawa Air Terminal's doorstep
const atPost = (c) => c.story.frontier && c.story.currentId === 'postgame';
const DRIVEWAY = { x: 132, y: 72 };
// Rabat waits for Chapter 7: the sandstorm holds on every frontier past Chapter 4
const PAST4 = ['ch5', 'ch6', 'ch7'];

export default {
  id: 'frontier',
  steps: [],

  actors: [
    { id: 'crew_car', map: 'world', ...CREW, dir: 'left', look: 'crew', name: 'CREW', when: at2 },
    { id: 'f3_atlas', map: 'world', ...ATLAS, dir: 'right', look: 'guide', name: 'PROF. ATLAS', when: at3 },
    { id: 'f4_racer', map: 'world', ...RACER, dir: 'right', look: 'duelist_racer', name: 'CANAL RACER', when: at4 },
    { id: 'f5_ace', map: 'world', ...ACE, dir: 'right', look: 'duelist_ace', name: 'TOWER ACE', when: at5 },
  ],

  triggers: [sandstormTrigger('f_sandstorm', (c) => c.story.frontier && PAST4.includes(c.story.currentId))],

  hides: (c) => (at3(c) ? ['prof'] : []),

  tracker: (c) => {
    if (c.story.currentId === 'postgame') return { title: TP.tracker.title, text: TP.tracker.text, target: null };
    if (c.story.currentId === 'ch7') return { title: T7.tracker.title, text: T7.tracker.text, target: at(GATE.x, GATE.y) };
    if (c.story.currentId === 'ch6') return { title: T6.tracker.title, text: T6.tracker.text, target: at(HOME.x, HOME.y) };
    if (c.story.currentId === 'ch5') return { title: T5.tracker.title, text: T5.tracker.text, target: at(ACE.x + 1, ACE.y) };
    if (c.story.currentId === 'ch4') return { title: T4.tracker.title, text: T4.tracker.text, target: at(RACER.x + 1, RACER.y) };
    return c.story.currentId === 'ch3'
      ? { title: T3.tracker.title, text: T3.tracker.text, target: at(ATLAS.x + 1, ATLAS.y) }
      : { title: T2.tracker.title, text: T2.tracker.text, target: at(CREW.x - 1, CREW.y) };
  },

  onStart: (c) => play(c, async (ui) => {
    if (c.story.currentId === 'postgame') return; // after the final card: nothing pops up
    if (c.story.currentId === 'ch7') return; // the hand-off is silent: the rebooking scene was the beat
    if (c.story.currentId === 'ch6') { ui.toast('🩹', T6.tracker.text); return; }
    if (c.story.currentId === 'ch5') { ui.toast('🎟', T5.tracker.text); return; }
    if (c.story.currentId === 'ch4') { ui.toast('🚆', T4.tracker.text); return; }
    if (c.story.currentId === 'ch3') { ui.toast('🎫', T3.tracker.text); return; }
    await ui.emote('music');
    ui.toast('🚗', T2.tracker.text);
  }),

  hooks: {
    actor(c, a) {
      if (atPost(c) && a.id === 'ep_ace') return play(c, (ui) => ui.say(TE.aceAfter));
      if (a.id === 'crew_car') {
        return play(c, async (ui) => {
          await ui.say(c.flag('f:crew') ? T2.crewAgain : T2.crew);
          c.setFlag('f:crew');
        });
      }
      if (a.id === 'f5_ace') {
        return play(c, async (ui) => {
          await ui.say(c.flag('f5:ace') ? T5.aceAgain : T5.ace);
          c.setFlag('f5:ace');
        });
      }
      if (a.id === 'f4_racer') {
        return play(c, async (ui) => {
          await ui.say(c.flag('f4:racer') ? T4.racerAgain : T4.racer);
          c.setFlag('f4:racer');
        });
      }
      if (a.id === 'f3_atlas') {
        return play(c, async (ui) => {
          await ui.say(c.flag('f3:atlas') ? T3.atlasAgain : T3.atlas);
          c.setFlag('f3:atlas');
        });
      }
      return false;
    },
    npc(c, npc) {
      if (atPost(c)) return npc.id === 'physio' ? play(c, (ui) => ui.say(TP.sami)) : false;
      if (at7(c) && npc.id === 'physio') return play(c, (ui) => ui.say(T7.sami));
      if (at7(c)) return false;
      // Dr. Sami: no legacy physio clearance — the comeback is Chapter 6's
      if (at6(c) && npc.id === 'physio') return play(c, (ui) => ui.say(T6.sami));
      if (c.story.currentId === 'ch5' || at6(c)) return false;
      if (c.story.currentId === 'ch4') return npc.id === 'ferry' ? play(c, (ui) => ui.say(CH2_TEXT.ferryClosed)) : false;
      const three = c.story.currentId === 'ch3';
      if (npc.id === 'prof') return play(c, (ui) => ui.say(three ? T3.atlasAgain : T2.atlas));
      if (npc.id === 'graph_colleague') return play(c, (ui) => ui.say(three ? T3.lab : T2.lab));
      if (npc.id === 'ferry' && three) return play(c, (ui) => ui.say(CH2_TEXT.ferryClosed));
      return false;
    },
    building(c, b) {
      if (atPost(c)) return b.action === 'terminal' ? play(c, (ui) => ui.say(TP.terminal)) : false;
      if (at7(c) && b.action === 'terminal') return play(c, (ui) => ui.say(T7.board));
      if (!at6(c)) return false;
      if (b.action === 'clinic') return play(c, (ui) => ui.say(T6.sami));
      if (b.action === 'terminal') return play(c, (ui) => ui.say(T6.terminal));
      if (b.door === 'arena') return play(c, (ui) => ui.say(T6.arena));
      return false;
    },
    door(c, ref) {
      if (at6(c) && ref.door === 'arena') return play(c, (ui) => ui.say(T6.arena));
      return false;
    },
    prop(c, ref) {
      if (ref.id === 'fridge' && c.story.currentId === 'ch3') return play(c, async (ui) => { await ui.say(T3.fridge); await ui.fridge(); });
      return false;
    },
  },
};
