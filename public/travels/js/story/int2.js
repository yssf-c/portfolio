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
import { STOLEN_BY_COLLECTOR, framed, lookAt, stroll, toward, here } from './ch2.js';
import { CH2_TEXT } from '../../data/story/ch2.js';

const inInt2 = (c) => c.story.currentId === 'int2';
const f = (c, k) => !!c.flag(k);
export const INT2_SPOTS = {
  lab: { x: 4, y: 6 }, atlas: { x: 7, y: 6 }, driveway: { x: 135, y: 73 },
  car: { x: 134, y: 72 }, door: { x: 133, y: 71 }, fridge: { x: 10, y: 2 },
  // Lab Mate and Prof. Atlas come in over the doormat (house tiles)
  mat: { lab: { x: 5, y: 7 }, atlas: { x: 6, y: 7 } },
};
const P = INT2_SPOTS;
// from the doormat to the fridge, slowly (house tiles; ends in front of the fridge, facing it)
const WALK_IN = [{ x: 5, y: 5 }, { x: 6, y: 5 }, { x: 7, y: 5 }, { x: 7, y: 4 }, { x: 8, y: 4 }, { x: 9, y: 4 }, { x: 10, y: 4 }, { x: 10, y: 3 }];
/** The kitchen with the light off: the porch lamp at the door, and the fridge door too white. */
export const DARK_KITCHEN = {
  mode: 'dark', density: 0.9, sight: 1.2,
  lights: [
    { id: 'fridge', kind: 'point', x: P.fridge.x, y: P.fridge.y, r: 1.6, color: '#e9eefb' },
    { id: 'porch', kind: 'point', x: 5.5, y: 7, r: 1.3, color: '#ffd8a0' },
  ],
};
// true only while the two of them walk in from the door (the actors swap to their spots after)
let arriving = false;

// The crew drops Youssef off and the car pulls away; the camera finds his front door.
async function arriveScene(ui, c) {
  await framed(ui, async () => {
    await ui.wait(300);
    ui.sound('horn');
    await ui.wait(200);
    ui.sound('horn');
    await ui.say(T.arrive.slice(0, 1));
    await ui.walk('i2_car', ['right', 'right', 'right', 'right'], { ms: 200, hide: true });
    c.setFlag('i2:alone');
    await ui.wait(500);
    await ui.say(T.arrive.slice(1));
    await lookAt(ui, P.door.x, P.door.y - 1, { ms: 1000, hold: 600 });
  }, { home: 800 });
}

// The door: it was never locked. The music stops; inside, the camera finds the fridge first.
async function doorScene(ui, c) {
  ui.music?.('SILENT'); // music: stop at the door, hold through the bare fridge
  ui.face('player', 'up');
  await ui.wait(500);
  await ui.say(T.door.slice(0, 1));
  ui.sound('bump');
  await ui.wait(400);
  await ui.say(T.door.slice(1));
  c.setFlag('i2:door');
  // the magnets are already gone when he walks in (the fridge is drawn bare from here)
  ui.steal(STOLEN_BY_COLLECTOR);
  await ui.goto('house', 5, 6, 'up');
  // the kitchen is dark (an area, so a reload is dark too): the only light is the fridge door
  ui.refresh();
  await framed(ui, async () => {
    await ui.wait(700);
    await stroll(ui, WALK_IN, 'up', { pause: 380 });
    await ui.wait(500);
    await lookAt(ui, P.fridge.x, P.fridge.y, { ms: 900, hold: 700 });
    await ui.say(T.fridge.slice(0, 1));
  }, { home: 700 });
}

async function fridgeScene(ui, c) {
  if (f(c, 'i2:fridge')) { await ui.say(T.fridgeAgain); await ui.fridge(); return; }
  ui.music?.('SILENT'); // (a reload in the house lands here with the music on)
  ui.steal(STOLEN_BY_COLLECTOR); // nothing more to take if the door already did
  await ui.say(f(c, 'i2:door') ? T.fridge.slice(1) : T.fridge);
  await ui.fridge();
  c.setFlag('i2:fridge');
  ui.music?.(null); // music: the feather enters 06's B
  await framed(ui, async () => {
    // down at the floor, then up to eye level
    ui.face('player', 'down');
    await ui.wait(700);
    await ui.say(T.feather);
    ui.face('player', 'up');
    await ui.wait(600);
    await ui.say(T.card);
    c.setFlag('i2:clues');
    await ui.wait(700);
    // footsteps on the porch, the door, and the two of them in the doorway
    for (let i = 0; i < 3; i++) { ui.sound('step'); await ui.wait(220); }
    await lookAt(ui, 5.5, 6, { ms: 900, hold: 0 });
    ui.sound('bump');
    arriving = true;
    c.setFlag('i2:friends_here'); // the dark area ends: somebody finds the switch
    ui.refresh();
    ui.sound('blip');
    await ui.say(T.arrive2);
    await Promise.all([
      ui.walk('i2_lab_in', ['up', 'left'], { ms: 230 }),
      ui.walk('i2_atlas_in', ['up', 'right'], { ms: 230 }),
    ]);
  }, { home: 800 }).finally(() => { arriving = false; ui.refresh(); });
}

async function friendsScene(ui, c) {
  const at = here(c);
  ui.face('i2_lab', toward(P.lab, at));
  ui.face('i2_atlas', toward(P.atlas, at));
  await ui.say(T.lab);
  await ui.fridge('carryon');
  await ui.say(T.movesCheck);
  await ui.say(T.lab2);
  await framed(ui, async () => {
    await ui.wait(400);
    await ui.say(T.atlas.slice(0, 2));
    c.setFlag('ticket:ams');
    ui.toast('🎫', T.ticket[0]);
    // the bare fridge, held a moment, then back to Atlas for the last word
    await lookAt(ui, P.fridge.x, P.fridge.y, { ms: 1100, hold: 500 });
    await ui.say(T.atlas.slice(2, 3));
    await ui.panBack({ ms: 900 });
    await ui.wait(600);
    await ui.say(T.atlas.slice(3));
  });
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
    // the crew's car on the driveway until it pulls away
    { id: 'i2_car', map: 'world', ...P.car, dir: 'left', look: 'car', name: 'THE CAR', still: true, when: (c) => inInt2(c) && !f(c, 'i2:alone') && !f(c, 'i2:door') },
    { id: 'i2_lab', map: 'house', ...P.lab, dir: 'right', look: 'researcher', name: 'LAB MATE', when: (c) => inInt2(c) && f(c, 'i2:friends_here') && !arriving },
    { id: 'i2_atlas', map: 'house', ...P.atlas, dir: 'left', look: 'guide', name: 'PROF. ATLAS', when: (c) => inInt2(c) && f(c, 'i2:friends_here') && !arriving },
    { id: 'i2_lab_in', map: 'house', ...P.mat.lab, dir: 'up', look: 'researcher', name: 'LAB MATE', when: (c) => inInt2(c) && arriving },
    { id: 'i2_atlas_in', map: 'house', ...P.mat.atlas, dir: 'up', look: 'guide', name: 'PROF. ATLAS', when: (c) => inInt2(c) && arriving },
  ],

  // Atlas and Lab Mate come to the house instead of their usual spots
  hides: (c) => (inInt2(c) ? ['prof', 'graph_colleague'] : []),

  // Night over Ottawa (and inside the house) for the whole interlude
  areas: [
    { id: 'i2_night', map: 'world', x0: 100, y0: 50, x1: 170, y1: 100, atmosphere: 'ottawa_night', when: inInt2 },
    // (the first area that matches wins: the dark kitchen before the plain night)
    { id: 'i2_dark', map: 'house', x0: 0, y0: 0, x1: 11, y1: 8, atmosphere: 'ottawa_night', visibility: DARK_KITCHEN, when: (c) => inInt2(c) && f(c, 'i2:door') && !f(c, 'i2:friends_here') },
    { id: 'i2_house', map: 'house', x0: 0, y0: 0, x1: 11, y1: 8, atmosphere: 'ottawa_night', when: inInt2 },
  ],

  onStart: (c) => play(c, async (ui) => {
    ui.respawn('ottawa');
    ui.refresh(); // the crew's car is still on the driveway
    await ui.banner('int2');
    await arriveScene(ui, c);
  }),

  // A reload between the fridge and the knock: the fridge already says it's
  // done, so the friends are let in (the clues, the light) without the beat
  repair(c) {
    if (!inInt2(c) || !f(c, 'i2:fridge') || f(c, 'i2:friends_here')) return;
    c.setFlag('i2:clues');
    c.setFlag('i2:friends_here');
  },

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
