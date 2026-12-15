// ═══════════════════════════════════════════════
// INTERLUDE · THE NIGHT BEFORE (Ottawa, early summer) — chapter logic.
// Text: data/story/int3.js
//
// The flight home from Tangier → the fridge: fifteen magnets, seven cyan
// outlines, eight stamps → the synergy move is forged (js/game/synergy.js:
// the Prologue Travel Style coast first, then the other two coasts ranked
// by how thoroughly they were played; story flag `synergy_key`, read by
// js/game/combat.js) and the narrator says why → the departure board,
// PARIS ON TIME in six days → Tower Ace and two tickets to New York → the
// Chapter 5 frontier.
// ═══════════════════════════════════════════════

import config from '../../data/config.js';
import { INT3_TEXT as T, INT3_STEPS as S } from '../../data/story/int3.js';
import { play, at } from './kit.js';
import { rankCoasts } from '../game/synergy.js';
import { sandstormTrigger } from './ch4.js';
import { framed, lookAt, toward, here } from './ch2.js';

const inInt3 = (c) => c.story.currentId === 'int3';
const f = (c, k) => !!c.flag(k);
export const INT3_SPOTS = { ace: { x: 144, y: 77 }, terminal: { x: 147, y: 77 }, door: { x: 133, y: 71 } };
const P = INT3_SPOTS;
const ALL_MAGNETS = 22;

/** The forge, pure: style flag + coast stats → { key, style, move, why: [lines] }. */
export function forgeSynergy(style, stats) {
  const r = rankCoasts({ style, stats });
  const syn = config.orderSynergies[r.key];
  const [first, a, b] = r.order;
  const why = [
    T.why.style(style, first),
    T.why.rank(a, stats?.[a], b, stats?.[b]),
    ...(r.tie ? [T.why.tie(a, b)] : []),
  ];
  return { key: r.key, order: r.order, style: syn.style, move: syn.move, why };
}

async function fridgeScene(ui, c) {
  if (f(c, 'i3:home')) {
    await ui.say(T.fridgeAgain);
    const k = c.flag('synergy_key');
    const syn = config.orderSynergies[k];
    if (syn) await ui.say([T.why.already(syn.style, syn.move.label)]);
    return;
  }
  const n = c.state.collectedCount ?? 15;
  await ui.wait(400);
  await ui.say(n === 15 ? T.fridge : [T.fridgeCount(n, Math.max(0, ALL_MAGNETS - n))]);
  await ui.fridge();
  await framed(ui, async () => {
    // the passport on the counter, page by page, then the why
    ui.sound('stamp');
    await ui.wait(500);
    await ui.say(T.passport);
    const forged = forgeSynergy(c.flag('travel_style'), ui.coastStats?.() || {});
    for (const line of forged.why) { await ui.wait(350); await ui.say([line]); }
    c.setFlag('synergy_key', forged.key); // music: the forged key lands on 12's B
    ui.refresh();
    await ui.wait(700);
    ui.sound?.('confirm');
    await ui.emote('!');
    await ui.say([T.why.forged(forged.style, forged.move.label)]);
    ui.toast('✦', `${forged.style}: ${forged.move.label}`);
  });
  c.setFlag('i3:home');
  ui.refresh();
}

async function boardScene(ui, c) {
  if (f(c, 'i3:board')) { await ui.say(T.boardAgain); return; }
  await framed(ui, async () => {
    // up at the board; a beat; the phone buzzes
    await lookAt(ui, P.terminal.x, P.terminal.y - 2, { ms: 800, hold: 400 });
    await ui.say(T.board.slice(0, 1));
    await ui.panBack({ ms: 500 });
    ui.sound('blip');
    await ui.wait(400);
    await ui.say(T.board.slice(1));
  }, { home: 400 });
  c.setFlag('i3:board');
}

async function aceScene(ui, c) {
  if (!f(c, 'i3:board')) await boardScene(ui, c);
  ui.face('i3_ace', toward(P.ace, here(c)));
  await ui.say(T.ace);
  await ui.wait(450);
  await ui.ask(T.aceAsk, T.aceChoices); // either answer is a yes
  await ui.say(T.aceYes);
  c.setFlag('ticket:nyc');
  c.setFlag('i3:ace'); // last step: the Chapter 5 frontier takes over
}

export default {
  id: 'int3',

  steps: [
    { id: 'home', label: S.home, target: at(10, 3, 'house'), done: (c) => f(c, 'i3:home') },
    { id: 'board', label: S.board, target: at(P.terminal.x, P.terminal.y), done: (c) => f(c, 'i3:board') },
    { id: 'ace', label: S.ace, target: at(P.ace.x + 1, P.ace.y), done: (c) => f(c, 'i3:ace') },
  ],

  actors: [
    { id: 'i3_ace', map: 'world', ...P.ace, dir: 'right', look: 'duelist_ace', name: 'TOWER ACE', when: (c) => inInt3(c) && f(c, 'i3:home') },
  ],

  areas: [
    { id: 'i3_summer', map: 'world', x0: 100, y0: 50, x1: 170, y1: 100, atmosphere: 'ottawa_summer', when: inInt3 },
  ],

  // Morocco is still open from the air: the road to Rabat is still sand
  triggers: [sandstormTrigger('i3_sandstorm', inInt3)],

  onStart: (c) => play(c, async (ui) => {
    await ui.flight('ottawa');
    ui.respawn('ottawa');
    await ui.banner('int3');
    // home: the long light, and the camera down the street to his front door
    await framed(ui, async () => {
      await ui.wait(300);
      await lookAt(ui, P.door.x, P.door.y - 1, { ms: 1500, hold: 400 });
      await ui.say(T.arrive);
    }, { home: 1200 });
  }),

  hooks: {
    prop(c, ref) {
      if (ref.id === 'fridge') return play(c, (ui) => fridgeScene(ui, c));
      return false;
    },
    building(c, b) {
      if (b.action === 'terminal' && f(c, 'i3:home')) return play(c, (ui) => boardScene(ui, c));
      return false;
    },
    actor(c, a) {
      if (a.id === 'i3_ace') return play(c, (ui) => aceScene(ui, c));
      return false;
    },
    npc(c, npc) {
      if (npc.id === 'ferry') return play(c, (ui) => ui.say(T.ferryClosed));
      return false;
    },
  },
};
