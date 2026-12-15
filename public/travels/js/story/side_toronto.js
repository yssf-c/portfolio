// ═══════════════════════════════════════════════
// SIDE QUEST · THE EDGEWALK DARE (Toronto) — optional, any time after
// the Prologue. Squad Mate's Kensington Market food crawl refills the
// bag → the CN Tower elevator (door → the `cn_tower` interior map) →
// Tower Ace on the EdgeWalk ring: a timed walk against the wind against
// his clock → SKYLINE FOCUS. Text: data/story/side_toronto.js
// ═══════════════════════════════════════════════

import { TORONTO_TEXT as T, TORONTO_STEPS as S } from '../../data/story/side_toronto.js';
import { play, at } from './kit.js';
import { directed, toward, youAt } from './stagecraft.js';

export const RING_ACE = { x: 10, y: 3 }; // cn_tower map (js/game/maps/cntower.js)
const CN_TOWER = { x: 114, y: 130 };     // the tower on the Toronto skyline (world)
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
    { id: 't_ring', map: 'cn_tower', x0: 0, y0: 0, x1: 40, y1: 40, once: true, run: (c) => play(c, async (ui) => {
      c.setFlag('t:tower');
      await directed(ui, async (cam) => {
        // out of the lift into the wind; the camera finds Ace on the far side of the ring
        await ui.wait(400);
        ui.sound?.('gust');
        const look = cam.to(RING_ACE.x - 1, RING_ACE.y + 1, 1400);
        await ui.say(T.ringEnter);
        await look;
        await ui.wait(300);
        await cam.home(900);
      });
    }) },
  ],

  hooks: {
    npc(c, npc) {
      if (npc.id !== 'toronto_friend') return false;
      return play(c, async (ui) => {
        if (c.flag('t:squad')) { await ui.say(c.flag('t:won') ? T.squadAfter : T.tower); return; }
        await directed(ui, async (cam) => {
          await ui.say(T.squad);
          const k = await ui.ask(T.crawlAsk, T.crawlChoices);
          if (k === 0) {
            await ui.say(T.crawl);
            // the crawl passes in one dip: tacos, dumplings, churros, then back on the street
            await ui.fade?.(450);
            ui.sound?.('eat');
            await ui.wait(500);
            ui.sound?.('eat');
            ui.items(SNACKS);
            ui.heal({ quiet: true });
            await ui.unfade?.(600);
            ui.toast('🌮', T.refilled);
            await ui.say(T.crawlDone);
          }
          // either way: the camera points up the street at the tower
          const look = cam.to(CN_TOWER.x, CN_TOWER.y, 1300);
          if (k !== 0) await ui.say(T.tower);
          await look;
          await ui.wait(500);
          await cam.home(900);
        });
        c.setFlag('t:squad');
      });
    },
    actor(c, a) {
      if (a.id !== 'ring_ace') return false;
      return play(c, async (ui) => {
        if (c.flag('t:won')) { await ui.say(T.aceAfter); return; }
        let race = false;
        await directed(ui, async (cam) => {
          const me = youAt(c);
          if (me) ui.face('ring_ace', toward(RING_ACE, me));
          await ui.say(T.ace);
          race = await ui.ask(T.ace2, T.raceChoices) === 0;
          if (!race) return;
          ui.sound?.('gust'); // the wind picks up as he steps to the line
          ui.face('ring_ace', 'right');
          await ui.wait(500);
          cam.bars(false);
        });
        if (!race) { await ui.say(T.breath); return; }
        const r = await ui.minigame('edgewalk');
        if (!r.won) { await ui.say(T.lose); return; }
        await directed(ui, async () => {
          await ui.wait(400);
          const me = youAt(c);
          if (me) ui.face('ring_ace', toward(RING_ACE, me));
          await ui.say(T.win);
          await ui.wait(300);
          await ui.say(T.reward.slice(0, 1));
          ui.face('ring_ace', 'up'); // eyes on the far point
          await ui.wait(450);
          ui.learn('skyline_focus');
          await ui.say(T.reward.slice(1));
          if (me) ui.face('ring_ace', toward(RING_ACE, me));
        });
        c.setFlag('t:won');
      });
    },
  },
};
