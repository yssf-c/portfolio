// ═══════════════════════════════════════════════
// FRONTIER — what the game shows while the story stands at a chapter
// that isn't built yet (Chapter 2 after Phase 2). In fiction: the crew
// is still loading the car in Ottawa; the world stays open (fly to any
// town walked into, rematches, wildlife, postcards) and the next
// chapter's regions stay sealed. When js/story/ch2.js is registered in
// js/story/index.js the story engine stops using this module — nothing
// else to remove. Text: data/story/int1.js (FRONTIER_TEXT).
// ═══════════════════════════════════════════════

import { FRONTIER_TEXT as T } from '../../data/story/int1.js';
import { play, at } from './kit.js';

const CREW = { x: 135, y: 72 }; // the driveway, beside the hoop

export default {
  id: 'frontier',
  steps: [],

  actors: [
    { id: 'crew_car', map: 'world', ...CREW, dir: 'left', look: 'crew', name: 'CREW', when: (c) => c.story.frontier },
  ],

  tracker: () => ({ title: T.tracker.title, text: T.tracker.text, target: at(CREW.x - 1, CREW.y) }),

  onStart: (c) => play(c, async (ui) => {
    await ui.emote('music');
    ui.toast('🚗', T.tracker.text);
  }),

  hooks: {
    actor(c, a) {
      if (a.id !== 'crew_car') return false;
      return play(c, async (ui) => {
        await ui.say(c.flag('f:crew') ? T.crewAgain : T.crew);
        c.setFlag('f:crew');
      });
    },
    npc(c, npc) {
      if (npc.id === 'prof') return play(c, (ui) => ui.say(T.atlas));
      if (npc.id === 'graph_colleague') return play(c, (ui) => ui.say(T.lab));
      return false;
    },
  },
};
