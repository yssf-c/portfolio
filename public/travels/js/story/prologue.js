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
import { directed, route, toward, youAt, PACE } from './stagecraft.js';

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
// The plaza as a set: where the camera looks and where people go
const SET = {
  peaceTower: { x: 139, y: 64 },          // Parliament Hill, over the viewfinder
  prof: { x: 138, y: 70 },                // Prof. Atlas's post on the plaza
  labMate: { x: 135, y: 75 },             // waving outside the Graph Lab
  board: { x: 145, y: 74 },               // the departures board by the terminal
  door: { x: 147, y: 76 },                // Gate 4: the terminal door
  dee: { x: 144, y: 77 }, lay: { x: 145, y: 77 }, goose: { x: 146, y: 78 },
};

/** Dee, Lay and the goose leave for Gate 4 (or round Youssef if he blocks the door). */
function exits(me) {
  const avoid = [me];
  const door = (from, via) => route(from, [...via, { x: SET.door.x, y: SET.door.y + 1 }, SET.door], avoid);
  // round him to the south: its own column first, then any open one
  const south = (from, x) => [from.x, x, 149, 143].map((col) => route(from, [{ x: col, y: from.y }, { x: col, y: 83 }], avoid)).find(Boolean)
    || route(from, [{ x, y: 83 }]);
  return {
    dee: door(SET.dee, []) || south(SET.dee, 145),
    lay: door(SET.lay, []) || south(SET.lay, 146),
  };
}

/** The goose comes round to stand beside Youssef's bag: its steps there and the tile it ends on. */
function gooseToBag(me) {
  const g = SET.goose;
  if (!me || Math.abs(me.x - g.x) + Math.abs(me.y - g.y) <= 1) return { steps: [], at: g };
  const side = me.x === g.x ? { x: me.x, y: me.y + Math.sign(g.y - me.y) } : { x: me.x + Math.sign(g.x - me.x), y: me.y };
  const steps = route(g, [side], [me, SET.dee, SET.lay]) || [];
  return { steps, at: steps.length ? side : g };
}

async function terminalScene(ui, c) {
  if (!c.flag('p:goose')) {
    await directed(ui, async (cam) => {
      const me = youAt(c) || TERMINAL;
      // establish: the board, the two vests under it, the goose reading along
      const look = cam.to(SET.board.x, SET.board.y + 1.5, 1100);
      await ui.say(T.terminal.slice(0, 2));
      await look;
      await cam.home(700);
      ui.face('dee', 'right');
      await ui.say(T.terminal.slice(2, 3));
      ui.face('lay', 'left');
      ui.sound?.('blip');
      await ui.say(T.terminal.slice(3, 4));
      // the goose turns round: it has seen the bag
      ui.face('goose', toward(SET.goose, me));
      await ui.wait(300);
      await ui.say(T.terminal.slice(4, 5));
      const g = gooseToBag(me);
      await ui.walk('goose', g.steps, { ms: PACE.waddle });
      ui.face('goose', toward(g.at, me));
      await ui.wait(250);
      ui.sound?.('tick');
      await ui.emote('!');
      await ui.say(T.terminal.slice(5, 6));
      c.setFlag('lens_cap_taken');
      ui.note?.('g_cap'); // NOTES: Carry-On's Pockets begins here
      // they stroll off to Gate 4, the goose last and in no hurry
      const out = exits(me);
      ui.face('dee', 'down'); ui.face('lay', 'down');
      const goose = route(g.at, [{ x: SET.door.x, y: SET.door.y + 1 }, SET.door], [me]) || route(g.at, [{ x: g.at.x, y: 83 }]);
      await Promise.all([
        ui.walk('dee', out.dee, { ms: PACE.stroll, hide: true }),
        ui.walk('lay', out.lay, { ms: PACE.stroll, hide: true }),
        ui.wait(500).then(() => ui.walk('goose', goose, { ms: PACE.waddle, hide: true })),
      ]);
      // then the board: a beat of quiet, one line flips
      ui.music?.('SILENT');
      await cam.to(SET.board.x, SET.board.y + 1, 900);
      await ui.wait(350);
      ui.sound?.('bump');
      await ui.say(T.terminal.slice(6));
      ui.music?.(null);
      await cam.home(800);
      c.setFlag('p:goose');
    });
  }
  const k = await ui.ask(T.boardAsk, T.boardChoices);
  if (k !== 0) { await ui.say(T.boardWait); return; }
  await ui.flight('vancouver');
  c.setFlag('p:board'); // last step: the chapter ends, Chapter 1's onStart takes over
}

/** Tower Ace walks off the plaza, round Youssef, out of frame. */
function aceExit(me) {
  const col = me && me.x > ACE.x ? ACE.x - 1 : ACE.x + 1;
  return route(ACE, [{ x: col, y: ACE.y }, { x: col, y: 77 }], [me]) || route(ACE, [{ x: ACE.x, y: 77 }]);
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
      run: (c) => play(c, (ui) => directed(ui, async (cam) => {
        // the Hill first, then the line, then back down to the viewfinder
        await cam.to(SET.peaceTower.x, SET.peaceTower.y, 1000);
        await ui.wait(250);
        await ui.say(T.parliament);
        await cam.home(800);
      })) },
  ],

  onStart: (c) => play(c, async (ui) => {
    await ui.banner('prologue');
    if (ui.guideToHouse) await ui.guideToHouse();
    else await ui.goto('house', 2, 3, 'down');
    // inside: a breath, then a look round the room at what's still out
    await directed(ui, async () => {
      await ui.wait(450);
      await ui.say(T.wake);
      ui.face('player', 'right'); // runners on the shelf, the camera on the desk
      await ui.wait(380);
      ui.face('player', 'down'); // the chess set on the table
      await ui.wait(300);
    });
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
            await directed(ui, async (cam) => {
              await ui.say(T.atlas.slice(0, 2));
              // the yellowed corner: a beat of quiet before anyone notices it
              await ui.wait(450);
              await ui.say(T.atlas.slice(2, 3));
              await ui.wait(250);
              await ui.say(T.atlas.slice(3));
              const k = await ui.ask(T.styleAsk, T.styleChoices);
              const style = ['water', 'road', 'table'][k] || 'water';
              c.setFlag('travel_style', style);
              await ui.say(T.style[style]);
              ui.toast('🧭', T.stylePassive(ui.passiveName?.() || style));
              // "your lab mate has been waving": the camera finds him
              const look = cam.to(SET.labMate.x, SET.labMate.y, 1100);
              await ui.say(T.atlasLab);
              await look;
              await ui.wait(300);
              await cam.home(900);
            });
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
            await ui.wait(300); // off the whiteboard, a breath, then the proof runs live
          }
          // the battle itself says the intro / victory lines (data/story/foes.js)
          const r = await ui.fight('lab_mate', { town: 'ottawa' });
          if (r !== 'won') return;
          c.setFlag('p:lab');
          // "someone is waiting on the plaza": the camera goes and finds him
          await directed(ui, async (cam) => {
            await ui.wait(350);
            await cam.to(ACE.x, ACE.y + 0.5, 1300);
            ui.face('ace', 'left');
            await ui.wait(500);
            ui.face('ace', 'down');
            await ui.wait(450);
            await cam.home(1000);
          });
        });
      }
      return false;
    },

    actor(c, a) {
      if (a.id === 'ace') {
        return play(c, async (ui) => {
          if (!c.flag('p:lab')) { await ui.say(T.aceWait); return; }
          await directed(ui, async (cam) => {
            const me = youAt(c);
            if (me) ui.face('ace', toward(ACE, me));
            await ui.say(T.ace.slice(0, 1));
            ui.face('ace', 'right'); // a look at the terminal he means to beat you to
            await ui.wait(400);
            if (me) ui.face('ace', toward(ACE, me));
            await ui.say(T.ace.slice(1));
            await ui.wait(300);
            cam.bars(false); // into the duel
            const r = await ui.fight('ace_warmup', { soft: true }); // win or lose, the story goes on
            c.setFlag('ace:prologue', r === 'won' ? 'won' : 'lost');
            cam.bars(true);
            await ui.wait(400);
            // Atlas calls them over: the camera turns to him, the tea does the rest
            const look = cam.to(SET.prof.x + 1, SET.prof.y + 0.5, 900);
            await ui.say(T.aceHeal);
            await look;
            ui.heal();
            await ui.wait(500);
            await cam.home(800);
            await ui.say(T.aceAfter);
            await ui.walk('ace', aceExit(youAt(c) || me), { ms: PACE.stroll, hide: true });
            await ui.wait(200);
          });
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
