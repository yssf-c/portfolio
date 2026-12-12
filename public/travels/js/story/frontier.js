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
//
// The world stays open (fly to any town walked into, rematches,
// wildlife, postcards) and the next chapter's regions stay sealed. When
// js/story/<chapter>.js is registered in js/story/index.js the story
// engine stops using this module for it — nothing else to remove.
// Text: data/story/int1.js (FRONTIER_TEXT), data/story/int2.js (FRONTIER3_TEXT),
// data/story/ch3.js (FRONTIER4_TEXT), data/story/int3.js (FRONTIER5_TEXT).
// From Chapter 5 on the frontier also keeps the sandstorm on the road to
// Rabat (js/story/ch4.js sandstormTrigger) — Morocco stays open by air.
// ═══════════════════════════════════════════════

import { FRONTIER_TEXT as T2 } from '../../data/story/int1.js';
import { FRONTIER3_TEXT as T3 } from '../../data/story/int2.js';
import { CH2_TEXT } from '../../data/story/ch2.js';
import { FRONTIER4_TEXT as T4 } from '../../data/story/ch3.js';
import { FRONTIER5_TEXT as T5 } from '../../data/story/int3.js';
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
// Rabat waits for Chapter 7: the sandstorm holds on every frontier past Chapter 4
const PAST4 = ['ch5', 'ch6'];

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
    if (c.story.currentId === 'ch5') return { title: T5.tracker.title, text: T5.tracker.text, target: at(ACE.x + 1, ACE.y) };
    if (c.story.currentId === 'ch4') return { title: T4.tracker.title, text: T4.tracker.text, target: at(RACER.x + 1, RACER.y) };
    return c.story.currentId === 'ch3'
      ? { title: T3.tracker.title, text: T3.tracker.text, target: at(ATLAS.x + 1, ATLAS.y) }
      : { title: T2.tracker.title, text: T2.tracker.text, target: at(CREW.x - 1, CREW.y) };
  },

  onStart: (c) => play(c, async (ui) => {
    if (c.story.currentId === 'ch5') { ui.toast('🎟', T5.tracker.text); return; }
    if (c.story.currentId === 'ch4') { ui.toast('🚆', T4.tracker.text); return; }
    if (c.story.currentId === 'ch3') { ui.toast('🎫', T3.tracker.text); return; }
    await ui.emote('music');
    ui.toast('🚗', T2.tracker.text);
  }),

  hooks: {
    actor(c, a) {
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
      if (c.story.currentId === 'ch5') return false;
      if (c.story.currentId === 'ch4') return npc.id === 'ferry' ? play(c, (ui) => ui.say(CH2_TEXT.ferryClosed)) : false;
      const three = c.story.currentId === 'ch3';
      if (npc.id === 'prof') return play(c, (ui) => ui.say(three ? T3.atlasAgain : T2.atlas));
      if (npc.id === 'graph_colleague') return play(c, (ui) => ui.say(three ? T3.lab : T2.lab));
      if (npc.id === 'ferry' && three) return play(c, (ui) => ui.say(CH2_TEXT.ferryClosed));
      return false;
    },
    prop(c, ref) {
      if (ref.id === 'fridge' && c.story.currentId === 'ch3') return play(c, async (ui) => { await ui.say(T3.fridge); await ui.fridge(); });
      return false;
    },
  },
};
