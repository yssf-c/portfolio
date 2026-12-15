// ═══════════════════════════════════════════════
// INTERLUDE · DELAYED (Ottawa) — chapter logic.
// Text: data/story/int1.js
//
// Home: the three magnets clack onto the fridge → ByWard Market: Dee &
// Lay hand out staycation flyers (motto variant 2) → the terminal: red
// tape, every flight DELAYED, LT. FINAL CALL on the big screen, Atlas
// goes still → Lab Mate's red-tape graph puzzle teaches MIN-CUT → Atlas
// hands over FLY → the crew honks outside (the hand-off to Chapter 2).
// ═══════════════════════════════════════════════

import { INT1_TEXT as T, INT1_STEPS as S } from '../../data/story/int1.js';
import { play, at } from './kit.js';
import { directed, route, toward, youAt, PACE } from './stagecraft.js';

export const INT1_SPOTS = {
  market: { dee: { x: 145, y: 79 }, lay: { x: 146, y: 79 }, goose: { x: 147, y: 80 }, x0: 141, y0: 79, x1: 148, y1: 82 },
  terminal: { atlas: { x: 143, y: 77 }, lab: { x: 144, y: 78 }, x0: 143, y0: 76, x1: 149, y1: 78 },
};
const P = INT1_SPOTS;
// the terminal as a set
const SET = { fridge: { x: 10, y: 3 }, doors: { x: 147, y: 75 }, door: { x: 147, y: 76 }, board: { x: 145, y: 74 } };

/** Dee and Lay jog for the terminal door; the goose follows at its own pace. Never through Youssef. */
function marketExits(me) {
  const m = P.market;
  const door = (from) => route(from, [{ x: from.x, y: 78 }, { x: SET.door.x, y: 78 }, { x: SET.door.x, y: 77 }, SET.door], [me])
    || route(from, [{ x: 149, y: from.y }, { x: 149, y: 77 }, { x: SET.door.x, y: 77 }, SET.door], [me])
    || route(from, [{ x: from.x, y: 84 }]);
  return { dee: door(m.dee), lay: door(m.lay), goose: door(m.goose) };
}
const inInt1 = (c) => c.story.currentId === 'int1';

async function fridgeScene(ui, c) {
  await directed(ui, async (cam) => {
    // the camera drifts to the fridge while the magnets come out of the pocket
    const look = cam.to(SET.fridge.x - 1, SET.fridge.y + 1, 1200);
    await ui.say(T.fridge.slice(0, 1));
    await look;
    ui.sound?.('thud'); // clack
    await ui.wait(250);
    await ui.say(T.fridge.slice(1));
    cam.bars(false);
    await ui.fridge();
    await cam.home(600);
  });
  c.setFlag('i:fridge');
}

async function marketScene(ui, c) {
  await directed(ui, async (cam) => {
    const me = youAt(c);
    if (me) for (const id of ['i_dee', 'i_lay', 'i_goose']) ui.face(id, toward(P.market[id.slice(2)], me));
    await ui.say(T.market.slice(0, 1));
    ui.sound?.('swipe'); // a flyer, held out
    await ui.say(T.market.slice(1, 2));
    await ui.say(T.market.slice(2));
    await ui.wait(300);
    await ui.say(T.flyer);
    await ui.wait(250);
    // they scatter for the terminal while the line plays; the goose does not jog
    const out = marketExits(me);
    const going = Promise.all([
      ui.walk('i_dee', out.dee, { ms: PACE.jog, hide: true }),
      ui.wait(450).then(() => ui.walk('i_lay', out.lay, { ms: PACE.jog, hide: true })),
      ui.wait(900).then(() => ui.walk('i_goose', out.goose, { ms: PACE.waddle, hide: true })),
    ]);
    const follow = ui.wait(300).then(() => cam.to(SET.door.x - 1, SET.door.y + 2.5, 1500)); // after them, to the doors
    await ui.say(T.marketGone);
    await Promise.all([going, follow]);
    await ui.wait(250);
    await cam.home(900);
  });
  c.setFlag('i:market');
}

async function terminalScene(ui, c) {
  if (!c.flag('i:terminal')) {
    await directed(ui, async (cam) => {
      ui.musicOnce?.('int1:terminal', { id: '03', at: 'B' }); // music: 03's B once, at the next bar
      // the doors and the board, red tape on both
      const look = cam.to(SET.doors.x - 1, SET.doors.y, 1300);
      await ui.say(T.terminal);
      await look;
      await ui.wait(300);
      // the big screen wakes: a push in on it, a flicker, then the face
      await cam.to(SET.board.x, SET.board.y, 700);
      ui.sound?.('bump');
      ui.shake?.(1, 200);
      await ui.say(T.screenOn);
      await ui.screen(T.screen);
      // after the broadcast: no music, and Atlas, who has stopped moving
      ui.music?.('SILENT');
      await cam.to(P.terminal.atlas.x + 1, P.terminal.atlas.y, 1000);
      ui.face('i_atlas', 'up');
      await ui.say(T.still);
      await ui.wait(900);
      const me = youAt(c);
      if (me) ui.face('i_atlas', toward(P.terminal.atlas, me));
      await ui.wait(250);
      await ui.say(T.atlas);
      ui.music?.(null);
      c.setFlag('i:terminal');
      // Lab Mate has been looking at the tape the whole time
      if (me) ui.face('i_lab', toward(P.terminal.lab, me));
      await ui.say(T.lab.slice(0, 1));
      ui.face('i_lab', 'up');
      const tape = cam.to(SET.doors.x - 1, SET.doors.y + 0.5, 900);
      await ui.say(T.lab.slice(1));
      await tape;
      await cam.home(800);
    });
  } else if (await ui.ask(T.tapeRetry, T.tapeChoices) !== 0) return;
  const r = await ui.minigame('redtape');
  if (!r.won) return;
  await directed(ui, async () => {
    await ui.wait(300);
    await ui.say(T.minCut);
    ui.grant('min_cut');
    const me = youAt(c);
    if (me) { ui.face('i_atlas', toward(P.terminal.atlas, me)); ui.face('i_lab', toward(P.terminal.lab, me)); }
    await ui.wait(300);
    await ui.say(T.fly.slice(0, 1));
    ui.grant('fly');
    await ui.say(T.fly.slice(1, 3));
    // outside, a car horn: the crew
    await ui.wait(350);
    ui.sound?.('horn');
    await ui.wait(300);
    ui.face('i_atlas', 'down');
    await ui.say(T.fly.slice(3));
  });
  c.setFlag('i:tape'); // last step: the frontier (Chapter 2's car) takes over
}

export default {
  id: 'int1',

  steps: [
    { id: 'fridge', label: S.fridge, target: at(10, 3, 'house'), done: (c) => !!c.flag('i:fridge') },
    { id: 'market', label: S.market, target: at(145, 80), done: (c) => !!c.flag('i:market') },
    { id: 'terminal', label: S.terminal, target: at(146, 77), done: (c) => !!c.flag('i:terminal') },
    { id: 'tape', label: S.tape, target: at(P.terminal.lab.x + 1, P.terminal.lab.y), done: (c) => !!c.flag('i:tape') },
  ],

  actors: [
    { id: 'i_dee', map: 'world', ...P.market.dee, dir: 'left', look: 'dee', name: 'DEE', when: (c) => inInt1(c) && !c.flag('i:market') },
    { id: 'i_lay', map: 'world', ...P.market.lay, dir: 'left', look: 'lay', name: 'LAY', when: (c) => inInt1(c) && !c.flag('i:market') },
    { id: 'i_goose', map: 'world', ...P.market.goose, dir: 'left', look: 'goose', name: 'CARRY-ON', when: (c) => inInt1(c) && !c.flag('i:market') },
    { id: 'i_atlas', map: 'world', ...P.terminal.atlas, dir: 'right', look: 'guide', name: 'PROF. ATLAS', when: (c) => inInt1(c) && !!c.flag('i:market') },
    { id: 'i_lab', map: 'world', ...P.terminal.lab, dir: 'right', look: 'researcher', name: 'LAB MATE', when: (c) => inInt1(c) && !!c.flag('i:market') },
  ],

  // Atlas and Lab Mate wait at the terminal instead of their usual spots
  hides: (c) => (inInt1(c) && c.flag('i:market') ? ['prof', 'graph_colleague'] : []),

  triggers: [
    { id: 'i_market', map: 'world', x0: P.market.x0, y0: P.market.y0, x1: P.market.x1, y1: P.market.y1,
      when: (c) => inInt1(c) && !!c.flag('i:fridge') && !c.flag('i:market'), run: (c) => play(c, (ui) => marketScene(ui, c)) },
    { id: 'i_terminal', map: 'world', x0: P.terminal.x0, y0: P.terminal.y0, x1: P.terminal.x1, y1: P.terminal.y1,
      when: (c) => inInt1(c) && !!c.flag('i:market') && !c.flag('i:terminal'), run: (c) => play(c, (ui) => terminalScene(ui, c)) },
  ],

  onStart: (c) => play(c, async (ui) => {
    ui.respawn('ottawa');
    await ui.banner('int1');
    if (c.state.map === 'house') {
      // a beat in the still air before the first line
      await directed(ui, async () => {
        await ui.wait(500);
        await ui.say(T.home);
        ui.face('player', 'up');
        await ui.wait(300);
      });
      await fridgeScene(ui, c);
    } else {
      await ui.say(T.walkedIn);
    }
  }),

  hooks: {
    prop(c, ref) {
      if (ref.id === 'fridge' && !c.flag('i:fridge')) return play(c, (ui) => fridgeScene(ui, c));
      return false;
    },
    actor(c, a) {
      if (a.id === 'i_dee' || a.id === 'i_lay' || a.id === 'i_goose') {
        return play(c, async (ui) => { if (!c.flag('i:fridge')) await ui.say(T.fridgeHint); else await marketScene(ui, c); });
      }
      if (a.id === 'i_lab') return play(c, (ui) => terminalScene(ui, c));
      if (a.id === 'i_atlas') return play(c, (ui) => (c.flag('i:terminal') ? ui.say(T.labWait) : terminalScene(ui, c)));
      return false;
    },
    npc(c, npc) {
      if (npc.id === 'prof') return play(c, (ui) => ui.say(T.atlasWait));
      if (npc.id === 'graph_colleague') return play(c, (ui) => ui.say(T.labWait));
      return false;
    },
    building(c, b) {
      if (b.action === 'terminal' && c.flag('i:market')) return play(c, (ui) => terminalScene(ui, c));
      return false;
    },
  },
};
