// ═══════════════════════════════════════════════
// FRONTIER — what the game shows while the story stands at a chapter
// that isn't built yet. One stand-in per chapter it can meet:
//
//   ch2  the crew is still loading the car in Ottawa (Phase 2's stop)
//   ch3  after the Empty Fridge: Prof. Atlas waits at the Ottawa Air
//        Terminal with the Amsterdam ticket (Phase 3a's stop)
//
// The world stays open (fly to any town walked into, rematches,
// wildlife, postcards) and the next chapter's regions stay sealed. When
// js/story/<chapter>.js is registered in js/story/index.js the story
// engine stops using this module for it — nothing else to remove.
// Text: data/story/int1.js (FRONTIER_TEXT), data/story/int2.js (FRONTIER3_TEXT).
// ═══════════════════════════════════════════════

import { FRONTIER_TEXT as T2 } from '../../data/story/int1.js';
import { FRONTIER3_TEXT as T3 } from '../../data/story/int2.js';
import { CH2_TEXT } from '../../data/story/ch2.js';
import { play, at } from './kit.js';

const CREW = { x: 135, y: 72 }; // the driveway, beside the hoop
const ATLAS = { x: 143, y: 77 }; // the Ottawa Air Terminal doors
const at2 = (c) => c.story.frontier && c.story.currentId === 'ch2';
const at3 = (c) => c.story.frontier && c.story.currentId === 'ch3';

export default {
  id: 'frontier',
  steps: [],

  actors: [
    { id: 'crew_car', map: 'world', ...CREW, dir: 'left', look: 'crew', name: 'CREW', when: at2 },
    { id: 'f3_atlas', map: 'world', ...ATLAS, dir: 'right', look: 'guide', name: 'PROF. ATLAS', when: at3 },
  ],

  hides: (c) => (at3(c) ? ['prof'] : []),

  tracker: (c) => (c.story.currentId === 'ch3'
    ? { title: T3.tracker.title, text: T3.tracker.text, target: at(ATLAS.x + 1, ATLAS.y) }
    : { title: T2.tracker.title, text: T2.tracker.text, target: at(CREW.x - 1, CREW.y) }),

  onStart: (c) => play(c, async (ui) => {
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
      if (a.id === 'f3_atlas') {
        return play(c, async (ui) => {
          await ui.say(c.flag('f3:atlas') ? T3.atlasAgain : T3.atlas);
          c.setFlag('f3:atlas');
        });
      }
      return false;
    },
    npc(c, npc) {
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
