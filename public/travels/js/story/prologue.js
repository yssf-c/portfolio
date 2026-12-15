// ═══════════════════════════════════════════════
// PROLOGUE · 47 ITEMS (Ottawa) — chapter logic.
// Text: data/story/prologue.js
//
// House: fridge → three items (trail runners on the shelf, camera on the
// desk, chess set on the table) → packing list on the counter → out the
// door. Ottawa: Parliament Hill postcard → Prof. Atlas (passport, the
// yellowed boarding-pass corner, Travel Style) → Lab Mate (type-chart
// whiteboard + practice bout) → Tower Ace on the plaza (can't lose badly)
// → the terminal: Dee, Lay and the goose, Item 47 goes missing → board.
// ═══════════════════════════════════════════════

import { PROLOGUE_TEXT as T, PROLOGUE_STEPS as S } from '../../data/story/prologue.js';
import { play, at, count } from './kit.js';

const ITEMS = [
  { id: 'runners', prop: 'shelf', x: 4, y: 3, text: T.runners },
  { id: 'camera', prop: 'desk', x: 6, y: 3, text: T.camera },
  { id: 'chess', prop: 'table', x: 3, y: 5, text: T.chess },
];
const itemFlags = ITEMS.map((i) => `p:item:${i.id}`);
const items = (c) => count(c, itemFlags);

// Ottawa (world tiles)
const ACE = { x: 141, y: 71 };
const TERMINAL = { x: 147, y: 77 };
export const PROLOGUE_SPOTS = { ACE, TERMINAL, atlas: { x: 138, y: 71 }, lab: { x: 135, y: 76 }, parliament: { x: 139, y: 67 } };

async function terminalScene(ui, c) {
  if (!c.flag('p:goose')) {
    await ui.say(T.terminal.slice(0, 5));
    await ui.walk('goose', ['left', 'left']);
    await ui.emote('!');
    await ui.say(T.terminal.slice(5, 6));
    c.setFlag('lens_cap_taken');
    ui.note?.('g_cap'); // NOTES: Carry-On's Pockets begins here
    await Promise.all([
      ui.walk('dee', ['down', 'down', 'down', 'down'], { hide: true }),
      ui.walk('lay', ['down', 'down', 'down', 'down'], { hide: true }),
      ui.walk('goose', ['down', 'down', 'down', 'down', 'down'], { hide: true }),
    ]);
    await ui.say(T.terminal.slice(6));
    c.setFlag('p:goose');
  }
  const k = await ui.ask(T.boardAsk, T.boardChoices);
  if (k !== 0) { await ui.say(T.boardWait); return; }
  await ui.flight('vancouver');
  c.setFlag('p:board'); // last step: the chapter ends, Chapter 1's onStart takes over
}

export default {
  id: 'prologue',

  steps: [
    { id: 'fridge', label: S.fridge, target: at(10, 3, 'house'), done: (c) => !!c.flag('p:fridge') },
    { id: 'items', label: (c) => S.items(items(c)),
      target: (c) => { const i = ITEMS.find((it) => !c.flag(`p:item:${it.id}`)); return i ? at(i.x, i.y, 'house') : null; },
      done: (c) => items(c) === ITEMS.length },
    { id: 'list', label: S.list, target: at(9, 3, 'house'), done: (c) => !!c.flag('p:list') },
    { id: 'outside', label: S.outside, target: at(5, 7, 'house'), done: (c) => !!c.flag('p:outside') },
    { id: 'parliament', label: S.parliament, target: at(139, 67), done: (c) => !!c.state.snappedPhotosSet?.has('photo_ottawa') || !!c.flag('p:parliament') },
    { id: 'atlas', label: S.atlas, target: at(138, 71), done: (c) => !!c.flag('p:atlas') },
    { id: 'lab', label: S.lab, target: at(135, 76), done: (c) => !!c.flag('p:lab') },
    { id: 'ace', label: S.ace, target: at(ACE.x, ACE.y + 1), done: (c) => !!c.flag('p:ace') },
    { id: 'terminal', label: S.terminal, target: at(TERMINAL.x, TERMINAL.y), done: (c) => !!c.flag('p:board') },
  ],

  actors: [
    { id: 'ace', map: 'world', ...ACE, dir: 'left', look: 'duelist_ace', name: 'TOWER ACE',
      when: (c) => c.story.currentId === 'prologue' && !!c.flag('p:atlas') && !c.flag('p:ace') },
    { id: 'dee', map: 'world', x: 144, y: 77, dir: 'up', look: 'dee', name: 'DEE',
      when: (c) => c.story.currentId === 'prologue' && !!c.flag('p:ace') && !c.flag('p:goose') },
    { id: 'lay', map: 'world', x: 145, y: 77, dir: 'up', look: 'lay', name: 'LAY',
      when: (c) => c.story.currentId === 'prologue' && !!c.flag('p:ace') && !c.flag('p:goose') },
    { id: 'goose', map: 'world', x: 146, y: 78, dir: 'left', look: 'goose', name: 'CARRY-ON',
      when: (c) => c.story.currentId === 'prologue' && !!c.flag('p:ace') && !c.flag('p:goose') },
  ],

  // World people the story owns elsewhere (any chapter): Tower Ace lives
  // in the CN Tower side quest, the Tide Warden on the Cox Bay sandbar,
  // and Team Layover only hit the Toronto road once Chapter 1 is done.
  hides: (c) => ['tower_ace', 'tide_warden', ...(c.story.isComplete('ch1') ? [] : ['layover_grunts'])],

  triggers: [
    { id: 'p_terminal', map: 'world', x0: 143, y0: 77, x1: 149, y1: 78, when: (c) => !!c.flag('p:ace') && !c.flag('p:goose'),
      run: (c) => play(c, (ui) => terminalScene(ui, c)) },
    { id: 'p_parliament', map: 'world', x0: 136, y0: 67, x1: 142, y1: 68, once: true,
      when: (c) => !c.state.snappedPhotosSet?.has('photo_ottawa'),
      run: (c) => play(c, (ui) => ui.say(T.parliament)) },
  ],

  onStart: (c) => play(c, async (ui) => {
    await ui.banner('prologue');
    if (ui.guideToHouse) await ui.guideToHouse();
    else await ui.goto('house', 2, 3, 'down');
    await ui.say(T.wake);
  }),

  hooks: {
    prop(c, ref) {
      if (ref.id === 'fridge' && !c.flag('p:fridge')) {
        return play(c, async (ui) => { await ui.say(T.fridge); ui.music?.('01:inside'); try { await ui.fridge(); c.setFlag('p:fridge'); } finally { ui.music?.(null); } });
      }
      const item = ITEMS.find((i) => i.prop === ref.id);
      if (item && !c.flag(`p:item:${item.id}`)) {
        return play(c, async (ui) => {
          await ui.say(item.text);
          c.setFlag(`p:item:${item.id}`);
          const left = ITEMS.length - items(c);
          if (left) ui.toast('🎒', T.itemsLeft(left));
        });
      }
      if (ref.id === 'counter' && !c.flag('p:list')) {
        return play(c, async (ui) => {
          if (items(c) < ITEMS.length) { await ui.say(T.counter); return; }
          await ui.say(T.counterDone);
          c.setFlag('p:list');
        });
      }
      if (ref.id === 'hoop') {
        return play(c, async (ui) => {
          if (c.flag('p:hoop')) { await ui.say(T.hoopDone); return; }
          const k = await ui.ask(T.hoopAsk, T.hoopChoices);
          if (k !== 0) return;
          const r = await ui.minigame('hoop', { attempts: 1, need: 1 });
          c.setFlag('p:hoop');
          c.setFlag('hoop:first', r.won && !r.skipped ? 'made' : 'missed');
          await ui.say(r.won && !r.skipped ? T.hoopMade : T.hoopMissed);
        });
      }
      return false;
    },

    door(c, ref) {
      const to = ref.doorTo || ref.to;
      if (to?.map !== 'world' || c.state.map !== 'house') return false;
      if (!c.flag('p:list')) return play(c, (ui) => ui.say(T.notYet));
      if (!c.flag('p:outside')) c.setFlag('p:outside');
      return false; // walk out as usual
    },

    npc(c, npc) {
      // the EdgeWalk dare opens after the Prologue: until then, no spoilers
      if (npc.id === 'toronto_friend') return play(c, (ui) => ui.say(T.squadEarly));
      if (npc.id === 'prof') {
        return play(c, async (ui) => {
          if (!c.flag('p:atlas')) {
            await ui.say(T.atlas);
            const k = await ui.ask(T.styleAsk, T.styleChoices);
            const style = ['water', 'road', 'table'][k] || 'water';
            c.setFlag('travel_style', style);
            await ui.say(T.style[style]);
            ui.toast('🧭', T.stylePassive(ui.passiveName?.() || style));
            await ui.say(T.atlasLab);
            c.setFlag('p:atlas');
            return;
          }
          await ui.say(!c.flag('p:lab') ? T.atlasAfter : !c.flag('p:ace') ? T.atlasAfterLab : T.atlasLater);
        });
      }
      if (npc.id === 'graph_colleague') {
        return play(c, async (ui) => {
          if (!c.flag('p:atlas')) { await ui.say(T.labBusy); return; }
          if (c.flag('p:lab')) { await ui.say(T.labAfter); return; }
          if (!c.flag('p:whiteboard')) {
            await ui.say(T.lab);
            await ui.minigame('whiteboard');
            c.setFlag('p:whiteboard'); // the chart is taught even if skipped
          }
          // the battle itself says the intro / victory lines (data/story/foes.js)
          const r = await ui.fight('lab_mate', { town: 'ottawa' });
          if (r === 'won') c.setFlag('p:lab');
        });
      }
      return false;
    },

    actor(c, a) {
      if (a.id === 'ace') {
        return play(c, async (ui) => {
          if (!c.flag('p:lab')) { await ui.say(T.aceWait); return; }
          await ui.say(T.ace);
          const r = await ui.fight('ace_warmup', { soft: true }); // win or lose, the story goes on
          c.setFlag('ace:prologue', r === 'won' ? 'won' : 'lost');
          await ui.say(T.aceHeal);
          ui.heal();
          await ui.say(T.aceAfter);
          await ui.walk('ace', ['down', 'down', 'down', 'down', 'down'], { hide: true });
          c.setFlag('p:ace');
        });
      }
      if (['dee', 'lay', 'goose'].includes(a.id)) return play(c, (ui) => terminalScene(ui, c));
      return false;
    },

    building(c, b) {
      if (b.action !== 'terminal') return false;
      return play(c, async (ui) => {
        if (!c.flag('p:ace')) { await ui.say(T.terminalEarly); return; }
        await terminalScene(ui, c);
      });
    },

    sign(c, s) {
      if (s.title === 'OTTAWA') return play(c, (ui) => ui.say(['SIGN: ' + T.signs.ottawa]));
      return false;
    },
  },
};
