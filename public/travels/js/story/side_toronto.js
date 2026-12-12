// ═══════════════════════════════════════════════
// SIDE QUEST · THE EDGEWALK DARE (Toronto) — optional, any time after
// the Prologue. Squad Mate's Kensington Market food crawl refills the
// bag → the CN Tower elevator (door → the `cn_tower` interior map) →
// Tower Ace on the EdgeWalk ring: a timed walk against the wind against
// his clock → SKYLINE FOCUS. Text: data/story/side_toronto.js
// ═══════════════════════════════════════════════

import { TORONTO_TEXT as T, TORONTO_STEPS as S } from '../../data/story/side_toronto.js';
import { play, at } from './kit.js';

export const RING_ACE = { x: 10, y: 3 }; // cn_tower map (js/game/maps/cntower.js)
const SNACKS = [['croissant', 3], ['mint_tea', 3], ['stroopwafel', 2]];
const inToronto = (c) => c.state.map === 'cn_tower' || c.state.hasVisitedTown?.('toronto') && isNearToronto(c);
function isNearToronto(c) {
  const p = c.state.data?.pos;
  return !!p && (p.map || 'world') === 'world' && p.x >= 100 && p.x <= 128 && p.y >= 120 && p.y <= 152;
}

export default {
  id: 'side_toronto',

  steps: [
    { id: 'squad', label: S.squad, target: at(112, 134), done: (c) => !!c.flag('t:squad') },
    { id: 'tower', label: S.tower, target: at(114, 133), done: (c) => !!c.flag('t:tower') || c.state.map === 'cn_tower' },
    { id: 'race', label: S.race, target: at(RING_ACE.x, RING_ACE.y + 1, 'cn_tower'), done: (c) => !!c.flag('t:won') },
  ],

  /** The HUD shows this quest while Youssef is in Toronto or up the tower. */
  focus: (c) => inToronto(c),

  actors: [
    { id: 'ring_ace', map: 'cn_tower', ...RING_ACE, dir: 'down', look: 'duelist_ace', name: 'TOWER ACE', when: (c) => c.story.isComplete('prologue') },
  ],

  triggers: [
    { id: 't_ring', map: 'cn_tower', x0: 0, y0: 0, x1: 40, y1: 40, once: true, run: (c) => play(c, async (ui) => { c.setFlag('t:tower'); await ui.say(T.ringEnter); }) },
  ],

  hooks: {
    npc(c, npc) {
      if (npc.id !== 'toronto_friend') return false;
      return play(c, async (ui) => {
        if (c.flag('t:squad')) { await ui.say(c.flag('t:won') ? T.squadAfter : T.tower); return; }
        await ui.say(T.squad);
        const k = await ui.ask(T.crawlAsk, T.crawlChoices);
        if (k === 0) {
          await ui.say(T.crawl);
          ui.items(SNACKS);
          ui.heal();
          ui.toast('🌮', T.refilled);
          await ui.say(T.crawlDone);
        } else {
          await ui.say(T.tower);
        }
        c.setFlag('t:squad');
      });
    },
    actor(c, a) {
      if (a.id !== 'ring_ace') return false;
      return play(c, async (ui) => {
        if (c.flag('t:won')) { await ui.say(T.aceAfter); return; }
        await ui.say(T.ace);
        if (await ui.ask(T.ace2, T.raceChoices) !== 0) { await ui.say(T.breath); return; }
        const r = await ui.minigame('edgewalk');
        if (!r.won) { await ui.say(T.lose); return; }
        await ui.say(T.win);
        ui.learn('skyline_focus');
        await ui.say(T.reward);
        c.setFlag('t:won');
      });
    },
  },
};
