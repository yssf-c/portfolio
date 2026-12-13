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

export const INT1_SPOTS = {
  market: { dee: { x: 145, y: 79 }, lay: { x: 146, y: 79 }, goose: { x: 147, y: 80 }, x0: 141, y0: 79, x1: 148, y1: 82 },
  terminal: { atlas: { x: 143, y: 77 }, lab: { x: 144, y: 78 }, x0: 143, y0: 76, x1: 149, y1: 78 },
};
const P = INT1_SPOTS;
const inInt1 = (c) => c.story.currentId === 'int1';

async function fridgeScene(ui, c) {
  await ui.say(T.fridge);
  await ui.fridge();
  c.setFlag('i:fridge');
}

async function marketScene(ui, c) {
  await ui.say(T.market);
  await ui.say(T.flyer);
  await Promise.all([
    ui.walk('i_dee', ['up', 'right', 'right', 'up', 'up'], { hide: true }),
    ui.walk('i_lay', ['up', 'right', 'up', 'up', 'up'], { hide: true }),
    ui.walk('i_goose', ['right', 'up', 'up', 'up', 'up', 'up'], { hide: true }),
  ]);
  await ui.say(T.marketGone);
  c.setFlag('i:market');
}

async function terminalScene(ui, c) {
  if (!c.flag('i:terminal')) {
    ui.musicOnce?.('int1:terminal', { id: '03', at: 'B' }); // music: 03's B once, at the next bar
    await ui.say(T.terminal);
    await ui.say(T.screenOn);
    await ui.screen(T.screen);
    await ui.face('i_atlas', 'up');
    await ui.say(T.still);
    await ui.wait(600);
    await ui.say(T.atlas);
    c.setFlag('i:terminal');
    await ui.say(T.lab);
  } else if (await ui.ask(T.tapeRetry, T.tapeChoices) !== 0) return;
  const r = await ui.minigame('redtape');
  if (!r.won) return;
  await ui.say(T.minCut);
  ui.grant('min_cut');
  await ui.say(T.fly.slice(0, 1));
  ui.grant('fly');
  await ui.say(T.fly.slice(1));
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
      await ui.say(T.home);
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
