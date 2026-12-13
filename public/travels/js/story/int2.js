// ═══════════════════════════════════════════════
// INTERLUDE · THE EMPTY FRIDGE (Ottawa, night) — chapter logic.
// Text: data/story/int2.js
//
// The drive home ends on the driveway at night → the front door is
// ajar → the fridge is bare: the seven magnets leave the fridge, the HUD
// count and the Stickerdex (state.steal; the moves they taught stay) →
// the goose feather, the calling card → Lab Mate and Prof. Atlas: the
// moves still work, the watermark, the Amsterdam ticket → the Chapter 3
// frontier. Chapter 3 gives the seven back (state.restoreStolen).
// ═══════════════════════════════════════════════

import { INT2_TEXT as T, INT2_STEPS as S } from '../../data/story/int2.js';
import { play, at } from './kit.js';
import { STOLEN_BY_COLLECTOR } from './ch2.js';
import { CH2_TEXT } from '../../data/story/ch2.js';

const inInt2 = (c) => c.story.currentId === 'int2';
const f = (c, k) => !!c.flag(k);
export const INT2_SPOTS = { lab: { x: 4, y: 6 }, atlas: { x: 7, y: 6 }, driveway: { x: 135, y: 73 } };
const P = INT2_SPOTS;

async function doorScene(ui, c) {
  await ui.say(T.door);
  c.setFlag('i2:door');
  await ui.goto('house', 5, 6, 'up');
}

async function fridgeScene(ui, c) {
  if (f(c, 'i2:fridge')) { await ui.say(T.fridgeAgain); await ui.fridge(); return; }
  await ui.say(T.fridge);
  ui.music?.('SILENT'); // music: stop on the steal, hold through the bare fridge
  ui.steal(STOLEN_BY_COLLECTOR);
  await ui.fridge();
  c.setFlag('i2:fridge');
  ui.music?.(null); // music: the feather enters 06's B
  await ui.say(T.feather);
  await ui.say(T.card);
  c.setFlag('i2:clues');
  await ui.wait(400);
  await ui.say(T.arrive2);
  c.setFlag('i2:friends_here');
  ui.refresh();
}

async function friendsScene(ui, c) {
  await ui.say(T.lab);
  await ui.fridge('carryon');
  await ui.say(T.movesCheck);
  await ui.say(T.lab2);
  await ui.say(T.atlas);
  c.setFlag('ticket:ams');
  ui.toast('🎫', T.ticket[0]);
  await ui.say(T.labBye);
  c.setFlag('i2:atlas'); // last step: the Chapter 3 frontier takes over
}

export default {
  id: 'int2',

  steps: [
    { id: 'door', label: S.door, target: at(133, 76), done: (c) => f(c, 'i2:door') },
    { id: 'fridge', label: S.fridge, target: at(10, 3, 'house'), done: (c) => f(c, 'i2:fridge') },
    { id: 'friends', label: S.friends, target: at(P.lab.x + 1, P.lab.y, 'house'), done: (c) => f(c, 'i2:atlas') },
  ],

  actors: [
    { id: 'i2_lab', map: 'house', ...P.lab, dir: 'right', look: 'researcher', name: 'LAB MATE', when: (c) => inInt2(c) && f(c, 'i2:friends_here') },
    { id: 'i2_atlas', map: 'house', ...P.atlas, dir: 'left', look: 'guide', name: 'PROF. ATLAS', when: (c) => inInt2(c) && f(c, 'i2:friends_here') },
  ],

  // Atlas and Lab Mate come to the house instead of their usual spots
  hides: (c) => (inInt2(c) ? ['prof', 'graph_colleague'] : []),

  // Night over Ottawa (and inside the house) for the whole interlude
  areas: [
    { id: 'i2_night', map: 'world', x0: 100, y0: 50, x1: 170, y1: 100, atmosphere: 'ottawa_night', when: inInt2 },
    { id: 'i2_house', map: 'house', x0: 0, y0: 0, x1: 11, y1: 8, atmosphere: 'ottawa_night', when: inInt2 },
  ],

  onStart: (c) => play(c, async (ui) => {
    ui.respawn('ottawa');
    await ui.banner('int2');
    await ui.say(T.arrive);
  }),

  hooks: {
    door(c, ref) {
      if (ref.door === 'house' && !f(c, 'i2:door')) return play(c, (ui) => doorScene(ui, c));
      return false;
    },
    prop(c, ref) {
      if (ref.id === 'fridge' && f(c, 'i2:door')) return play(c, (ui) => fridgeScene(ui, c));
      if (!f(c, 'i2:fridge') && f(c, 'i2:door') && c.state.map === 'house') return play(c, (ui) => ui.say(T.look));
      return false;
    },
    actor(c, a) {
      if (a.id === 'i2_lab' || a.id === 'i2_atlas') return play(c, (ui) => friendsScene(ui, c));
      return false;
    },
    npc(c, npc) {
      if (npc.id === 'ferry') return play(c, (ui) => ui.say(CH2_TEXT.ferryClosed));
      return false;
    },
  },
};
