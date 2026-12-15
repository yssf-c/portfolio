// ═══════════════════════════════════════════════
// CURIOSITY · SOUTH — Morocco and New York (see js/story/curiosity.js
// for the shape). Lines: data/story/curio_south.js; clue text:
// data/story/curiosity.js. Art: js/game/pixelart/curio_south.js.
//
//   r96_tangier  the rose on the stub of old sea wall over the strait,
//                west of the bridge landing in Tangier (world 255,158;
//                face it from 255,159). Chapter 4 on.
//   r96_rabat    the rose at the end of the bench that faces the Hassan
//                Tower (the Epilogue's bench, world 254,199) and the 365
//                strokes beside it (255,199 · 256,199). Standing there is
//                possible from Chapter 7's flight south (c7:larache) until
//                the Rabat photo, and in the free roam after the Epilogue.
//                The held beat: no music, the wind, the camera drifts to
//                the tower.
//   c_arena      the wall clock behind the east basket (arena 33,12; face
//                it from 32,12). Before the fall it keeps time; from the
//                fall (c5:fate) it is stopped at 9:47; once the summit clock
//                is wound (curio:clocks_wound) it runs. The arena is only
//                walked again in the free roam (NY reopens), so that is when
//                it can be noted.
//   c_dream      Chapter 6's New York dream (the arena, dark): six clocks on
//                the side walls, all 9:47, ticking in place.
//   t_catwalk    Ace's red marker on a cross-beam under the catwalk
//                (catwalk 19,3; face it from 19,4).
//   g_dee        the free roam: Dee and Lay working baggage at the Ottawa
//                terminal. With two of the goose's finds in NOTES, Dee
//                explains. (In Chapters 5 and 7 the chapter owns the crew.)
//   unlogged     the medina cat at the Tangier tea table (after Chapter 4);
//                the dollar slice after New York; Old Friend in Larache
//                remembers the tea pour, once.
// ═══════════════════════════════════════════════

import { note, knows, after, reached } from './kit.js';
import { play } from '../kit.js';
import { CURIO_SOUTH_TEXT as T } from '../../../data/story/curio_south.js';
import { CLUES } from '../../../data/story/curiosity.js';

const f = (c, k) => !!c.flag(k);
const cur = (c) => c.story.currentId;

// ── When each place can be stood in ──
/** Rabat is behind the sandstorm until Chapter 7's flight south; the
 *  Epilogue's bench is a held shot; the free roam has it all. */
export const rabatOpen = (c) => (cur(c) === 'ch7' && f(c, 'c7:larache')) || cur(c) === 'postgame' || (cur(c) === 'epilogue' && f(c, 'ep:done'));
/** Chapter 6's last dream is the arena, dark. */
export const dreamNY = (c) => cur(c) === 'ch6' && c.flag('c6:dreaming') === 'newyork';
/** After the fall the arena clock says 9:47, until the summit clock is wound. */
export const wound = (c) => f(c, 'curio:clocks_wound');
const fallen = (c) => f(c, 'c5:fate');

export const SOUTH_SPOTS = {
  tangierWall: { map: 'world', x: 255, y: 158, from: { x: 255, y: 159, dir: 'up' } },
  rabatRose: { map: 'world', x: 255, y: 199, from: { x: 255, y: 198, dir: 'down' } },
  rabatStrokes: { map: 'world', x: 256, y: 199, from: { x: 257, y: 199, dir: 'left' } },
  strokesAt: { x: 256, y: 198 }, // the block of strokes: two tiles square, the rose at its foot
  tower: { x: 262, y: 194.5 }, // the camera's mark: the Hassan Tower's face
  arenaClock: { map: 'arena', x: 33, y: 12, from: { x: 32, y: 12, dir: 'right' } },
  dreamClocks: [[0, 7], [0, 12], [0, 18], [33, 7], [33, 12], [33, 18]],
  catwalkTally: { map: 'catwalk', x: 19, y: 3, from: { x: 19, y: 4, dir: 'up' } },
  catwalkGirders: [4, 9, 19, 24],
  cat: { map: 'world', x: 261, y: 164, dir: 'left' },     // beside the Kasbah tea table
  lay: { map: 'world', x: 150, y: 77, dir: 'down' },      // the terminal, beside gate B22
  dee: { map: 'world', x: 151, y: 77, dir: 'down' },
};
const P = SOUTH_SPOTS;

// ── The goose: Dee's line is the clue's own text ──
const GOOSE_FINDS = CLUES.filter((x) => x.mystery === 'goose' && x.id !== 'g_dee' && x.id !== 'g_nest').map((x) => x.id);
export const gooseFound = (c) => GOOSE_FINDS.filter((id) => knows(c, id)).length;
const DEE_LINE = CLUES.find((x) => x.id === 'g_dee')?.text;

// ── Scenes ──
async function tangierScene(ui, c) {
  if (knows(c, 'r96_tangier')) { await ui.say(T.tangierAgain); return; }
  await ui.say(T.tangier);
  await note(c, 'r96_tangier');
}

// The route's last mark. Held: no music, the wind off the Atlantic, the
// camera leaves Youssef and drifts to the tower, and only then the note.
async function rabatScene(ui, c) {
  if (knows(c, 'r96_rabat')) { await ui.say(T.rabatAgain); return; }
  ui.music?.('SILENT');
  try {
    await ui.say(T.rabat);
    ui.letterbox?.(true);
    await ui.wait?.(600);
    ui.sound?.('gust');
    await ui.wait?.(1500);
    await ui.say(T.rabatCount);
    await ui.wait?.(700);
    ui.camera?.(P.tower.x, P.tower.y, { slow: true });
    await ui.wait?.(2400);
    ui.sound?.('gust');
    await ui.wait?.(900);
    if (knows(c, 'r96_tangier')) {
      await ui.say(T.rabatThirtieth);
      await ui.wait?.(800);
    }
    await note(c, 'r96_rabat');
    await ui.wait?.(1800);
  } finally {
    ui.camera?.(null);
    ui.letterbox?.(false);
    ui.music?.(null);
  }
}

async function arenaClockScene(ui, c) {
  if (knows(c, 'c_arena')) { await ui.say(wound(c) ? T.arenaClockAgainRunning : T.arenaClockAgain); return; }
  await ui.say(wound(c) ? T.arenaClockRunning : T.arenaClock);
  await note(c, 'c_arena');
}

async function dreamClockScene(ui, c) {
  if (knows(c, 'c_dream')) { await ui.say(T.dreamClockAgain); return; }
  await ui.say(T.dreamClock.slice(0, 1));
  for (let i = 0; i < 3; i++) { ui.sound?.('tick'); await ui.wait?.(560); }
  await ui.say(T.dreamClock.slice(1));
  await note(c, 'c_dream');
}

/** Missed the dream clocks in Chapter 6: once the arena clock is known, the
 *  bed at home brings that dream back, once (then the bed is a bed again). */
export const dreamReturns = (c, ref) => ref?.kind === 'bed' && after(c, 'ch6') && knows(c, 'c_arena') && !knows(c, 'c_dream');
async function dreamReturnScene(ui, c) {
  ui.music?.('SILENT');
  await ui.fade?.(900);
  try {
    await ui.say(T.dreamReturn);
    for (let i = 0; i < 3; i++) { ui.sound?.('tick'); await ui.wait?.(560); }
    await ui.say(T.dreamClock.slice(1));
  } finally {
    ui.music?.(null);
    await ui.unfade?.(1400);
  }
  ui.heal?.();
  await ui.say(T.dreamWake);
  await note(c, 'c_dream');
}

async function catwalkScene(ui, c) {
  if (knows(c, 't_catwalk')) { await ui.say(T.catwalkAgain); return; }
  await ui.say(T.catwalk);
  await note(c, 't_catwalk');
}

async function crewScene(ui, c, who) {
  if (knows(c, 'g_dee')) { await ui.say(T.deeAgain); return; }
  if (gooseFound(c) < 2) { await ui.say(T.crewIdle[who]); return; }
  ui.face?.('cu_lay', 'right');
  await ui.say(T.deeAsk);
  ui.face?.('cu_lay', P.lay.dir);
  await ui.wait?.(400);
  await ui.say([DEE_LINE]);
  ui.face?.('cu_lay', 'right');
  ui.face?.('cu_dee', 'left');
  await ui.say(T.deeAfter);
  ui.face?.('cu_lay', P.lay.dir);
  ui.face?.('cu_dee', P.dee.dir);
  await note(c, 'g_dee');
}

/** How the tea went, from the minigame record (plays of the pour). */
export function teaMemory(state) {
  const plays = Number(state?.data?.minigames?.teapour?.plays) || 1;
  return plays <= 1 ? 'first' : plays <= 3 ? 'few' : 'many';
}
async function friendScene(ui, c) {
  c.setFlag('curio:friend_tea', true);
  await ui.say([T.friendHello, ...T.friendTea[teaMemory(c.state)]]);
}

// ── Rows ──
const spotRow = (id, at, run, when) => ({ id, map: at.map, x: at.x, y: at.y, run: (c) => play(c, (ui) => run(ui, c)), ...(when ? { when } : {}) });

const arenaClockRows = [
  // before the fall it keeps time (Chapter 5): about twenty past nine at tip-off
  { id: 'cd_arena_live', map: 'arena', x: P.arenaClock.x, y: P.arenaClock.y, kind: 'wallclock', mode: 'live', from: 21, when: (c) => !fallen(c) },
  // the minute the tendon went
  { id: 'cd_arena_stopped', map: 'arena', x: P.arenaClock.x, y: P.arenaClock.y, kind: 'clock', when: (c) => fallen(c) && !wound(c) && !dreamNY(c) },
  { id: 'cd_arena_running', map: 'arena', x: P.arenaClock.x, y: P.arenaClock.y, kind: 'clock', running: true, when: (c) => fallen(c) && wound(c) && !dreamNY(c) },
];
// in the dream every clock in the arena reads 9:47, the arena's own among them
const dreamClockRows = P.dreamClocks.map(([x, y]) => ({ id: `cd_dream_${x}_${y}`, map: 'arena', x, y, kind: 'wallclock', mode: 'dream', when: dreamNY }));

const girderRows = P.catwalkGirders.flatMap((x) => [
  { id: `cd_girder_n${x}`, map: 'catwalk', x, y: 1, kind: 'girder', span: 3, ...(x === P.catwalkTally.x ? { tally: true } : {}) },
  { id: `cd_girder_s${x}`, map: 'catwalk', x, y: 5, kind: 'girder', span: 2 },
]);

const SOUTH = {
  clues: ['r96_tangier', 'r96_rabat', 'c_arena', 'c_dream', 't_catwalk', 'g_dee'],

  spots: [
    spotRow('cs_tangier_wall', P.tangierWall, tangierScene, (c) => reached(c, 'ch4')),
    spotRow('cs_rabat_rose', P.rabatRose, rabatScene, rabatOpen),
    spotRow('cs_rabat_strokes', P.rabatStrokes, rabatScene, rabatOpen),
    spotRow('cs_arena_clock', P.arenaClock, arenaClockScene, (c) => fallen(c) && !dreamNY(c)),
    ...P.dreamClocks.map(([x, y]) => spotRow(`cs_dream_${x}_${y}`, { map: 'arena', x, y }, dreamClockScene, dreamNY)),
    spotRow('cs_catwalk_tally', P.catwalkTally, catwalkScene),
  ],

  triggers: [],

  actors: [
    { id: 'cu_cat', ...P.cat, look: 'cat', name: 'MEDINA CAT', still: true, when: (c) => after(c, 'ch4') },
    { id: 'cu_lay', ...P.lay, look: 'lay', name: 'LAY', when: (c) => cur(c) === 'postgame' },
    { id: 'cu_dee', ...P.dee, look: 'dee', name: 'DEE', when: (c) => cur(c) === 'postgame' },
  ],

  decals: [
    { id: 'cd_tangier_rose', map: 'world', x: P.tangierWall.x, y: P.tangierWall.y, kind: 'rose', color: '#8a7f8c' },
    // the bench's rose and the year of evenings beside it (always there; the Epilogue's shot holds on them)
    { id: 'cd_rabat_rose', map: 'world', x: P.rabatRose.x, y: P.rabatRose.y, kind: 'rose', color: '#7a4a3a' },
    { id: 'cd_rabat_strokes', map: 'world', x: P.strokesAt.x, y: P.strokesAt.y, kind: 'strokes', count: 365, cols: 8, ox: 1, oy: 3 },
    ...arenaClockRows,
    ...dreamClockRows,
    ...girderRows,
  ],

  hooks: {
    actor(c, a) {
      if (a.id === 'cu_cat') return play(c, (ui) => ui.say(T.cat));
      if (a.id === 'cu_dee' || a.id === 'cu_lay') return play(c, (ui) => crewScene(ui, c, a.id === 'cu_dee' ? 'dee' : 'lay'));
      return false;
    },
    // the dollar slice, after New York (Chapter 5 owns it while it runs)
    prop(c, ref) {
      if (ref?.id !== 'c5_slice' || !after(c, 'ch5')) return false;
      return play(c, async (ui) => { await ui.say(T.slice); ui.heal?.(); });
    },
    // the bed at home: the arena dream, once more, for whoever missed it
    rest(c, ref) {
      if (!dreamReturns(c, ref)) return false;
      return play(c, (ui) => dreamReturnScene(ui, c));
    },
    // Old Friend in Larache, once, after Chapter 4's tea; his own lines (and his gift) after that
    npc(c, npc) {
      if (npc?.id !== 'friend_ma' || !after(c, 'ch4') || !f(c, 'c4:tea') || f(c, 'curio:friend_tea')) return false;
      return play(c, (ui) => friendScene(ui, c));
    },
  },
};

export default SOUTH;
