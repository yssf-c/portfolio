// ═══════════════════════════════════════════════
// CURIOSITY PART · HOME — the secrets of Ottawa and Toronto
// (shape: js/story/curiosity.js). Clue cards and the shared scenes live
// in data/story/curiosity.js; the lines around them in
// data/story/curio_home.js. Art: js/game/pixelart/curio_home.js.
//
//   r96_plaza   the compass rose under Prof. Atlas's plaza bench (always)
//   g_cap       the terminal: a feather where Carry-On stood (saves from
//               before the log; new games note it in the Prologue scene)
//   g_feather   the goose feather on the kitchen floor (from the Empty Fridge on)
//   g_nest      the nest on the canal ledge under the plaza. It is built
//               chapter by chapter; once Chapter 4 is done she is home
//   c_bedside   the alarm clock on the nightstand: 9:47 from Chapter 5's end
//               until the summit clock is wound ('curio:clocks_wound')
//   c_clinic    the waiting-room clock, through the clinic's left window
//   t_cn        Ace's red marker low on a CN Tower railing post
//
// Payoffs (postgame): Prof. Atlas at his bench once the route is solved
// (he takes the old map, then leaves for the terminal; a postcard from
// Lucerne turns up beside the fridge) and Tower Ace on the driveway once
// the count is solved (js/story/postgame.js hands ep_ace over, see
// aceCountDue). One-offs that never reach NOTES: the nest growing, and
// the bench as a place to sit.
// ═══════════════════════════════════════════════

import { CURIO_SCENES as S } from '../../../data/story/curiosity.js';
import { CURIO_HOME_TEXT as T } from '../../../data/story/curio_home.js';
import { play } from '../kit.js';
import { note, knows, solved, after, spot } from './kit.js';

// ── Where everything is ──
export const HOME_SPOTS = {
  bench: { map: 'world', x: 142, y: 68 },        // Atlas's bench, top of the plaza (a BENCH object)
  capFeather: { map: 'world', x: 146, y: 78 },   // where Carry-On stood at the terminal (Prologue)
  feather: { map: 'house', x: 10, y: 4 },        // the kitchen floor, below the fridge
  nightstand: { map: 'house', x: 3, y: 2 },      // a prop (js/game/maps/house.js)
  postcard: { map: 'house', x: 11, y: 3 },       // the wall beside the fridge (faced from 10,3)
  canal: { map: 'world', x0: 143, y0: 62, x1: 144, y1: 66 }, // the Rideau Canal's last lock (ontario.js)
  nest: { map: 'world', x: 144, y: 66 },         // the stone ledge under the plaza's edge
  gooseOut: { map: 'world', x: 143, y: 66 },     // in the water, in the plaza's shadow
  clinicWindow: { map: 'world', x: 140, y: 80 }, // a prop on the clinic's left window
  cnPost: { map: 'cn_tower', x: 12, y: 1 },      // a railing post on the ring (faced from 12,2)
  atlas: { map: 'world', x: 141, y: 68 },        // Atlas beside his bench (postgame payoff)
  aceMarkL: { map: 'world', x: 133, y: 72 },     // Ace's sixth stroke, left or right of him
  aceMarkR: { map: 'world', x: 135, y: 72 },
};
const H = HOME_SPOTS;

const f = (c, k) => !!c.flag(k);
const inPg = (c) => c.story.currentId === 'postgame';
const wound = (c) => f(c, 'curio:clocks_wound');
/** Every clock Youssef looks at stopped at 9:47: from Chapter 5's end until the summit clock is wound. */
export const clocksStopped = (c) => after(c, 'ch5') && !wound(c);
/** How far the nest has come: 0 nothing yet · 1–4 being built · 5 home, with the collection. */
export function nestStage(c) {
  if (after(c, 'ch4')) return 5;
  if (after(c, 'ch3')) return 4;
  if (after(c, 'ch2')) return 3;
  if (after(c, 'ch1')) return 2;
  return f(c, 'lens_cap_taken') ? 1 : 0;
}
const capHome = (c) => !f(c, 'lens_cap_returned'); // Chapter 7's terminal gives it back, polished
const atlasWaiting = (c) => inPg(c) && solved(c, 'route96') && !f(c, 'curio:atlas_route');
const atlasGone = (c) => inPg(c) && f(c, 'curio:atlas_route');
/** postgame.js asks before it answers Tower Ace on the driveway: the count, once. */
export const aceCountDue = (c) => inPg(c) && solved(c, 'tally') && !f(c, 'curio:ace_count');
/** World people this part hides: Prof. Atlas, while he waits at his bench and after he has gone. */
export const homeHides = (c) => (atlasWaiting(c) || atlasGone(c) ? ['prof'] : []);
const cnOpen = (c) => !!c.story.sideActive?.('side_toronto') || after(c, 'side_toronto');

const pos = (c) => c.state?.data?.pos || { x: 0, y: 0 };
function toward(from, to) {
  const dx = to.x - from.x, dy = to.y - from.y;
  if (Math.abs(dx) >= Math.abs(dy)) return dx < 0 ? 'left' : 'right';
  return dy < 0 ? 'up' : 'down';
}

/** A found thing: a beat on it, the lines, then NOTED. */
async function found(ui, c, id, lines, beat = 350) {
  await ui.wait?.(beat);
  await ui.say(lines);
  await note(c, id);
}

// ── Ottawa: the bench ──
async function benchScene(ui, c) {
  if (!knows(c, 'r96_plaza')) { await found(ui, c, 'r96_plaza', T.bench); return; }
  // a view worth sitting for: the camera drifts up over the locks to the river
  const line = atlasGone(c) ? T.sitGone : c.state?.injuryStage === 'boot' ? T.sitBoot : ui.night?.() ? T.sitNight : T.sit;
  ui.letterbox?.(true);
  ui.face?.('player', 'up');
  ui.camera?.(H.bench.x, H.bench.y - 4, { slow: true });
  await ui.wait?.(1400);
  await ui.say(line);
  await ui.wait?.(600);
  ui.camera?.(null);
  ui.letterbox?.(false);
}

// ── Ottawa: the canal ──
async function nestScene(ui, c) {
  const stage = nestStage(c);
  if (stage < 5) {
    const seen = Number(c.flag('curio:nest_seen')) || 0;
    await ui.wait?.(300);
    await ui.say(stage > seen ? T.nestBuild[stage - 1] : T.nestSame);
    c.setFlag('curio:nest_seen', stage);
    return;
  }
  const cap = capHome(c);
  ui.letterbox?.(true);
  ui.camera?.(H.nest.x - 0.5, H.nest.y - 0.5, { slow: true });
  await ui.wait?.(500);
  await ui.say(S.nest.slice(0, 1)); // something honks from under the bridge
  // she paddles out of the plaza's shadow
  c.setFlag('curio:goose_out');
  ui.refresh?.();
  await ui.wait?.(350);
  await ui.walk('cu_goose_out', ['up']);
  ui.face?.('cu_goose_out', 'right');
  await ui.wait?.(250);
  await ui.say(S.nest.slice(1, 2)); // HONK
  await ui.say(cap ? T.nestKeep.slice(0, 1) : T.nestEmpty.slice(0, 1));
  await ui.walk('cu_goose_out', ['down', 'right']); // back onto the nest
  ui.face?.('cu_goose_out', 'down');
  await ui.say(cap ? T.nestKeep.slice(1) : T.nestEmpty.slice(1));
  await note(c, 'g_nest');
  c.setFlag('curio:goose_out', false); // the nest actor (cu_goose) takes her place, same tile
  ui.camera?.(null);
  ui.letterbox?.(false);
}

// ── Home: the nightstand ──
async function alarmScene(ui, c) {
  if (clocksStopped(c)) {
    if (!knows(c, 'c_bedside')) { await found(ui, c, 'c_bedside', T.alarmStopped, 500); return; }
    await ui.say(T.alarmStoppedAgain);
    return;
  }
  if (wound(c) && after(c, 'ch5') && !knows(c, 'c_bedside')) { await found(ui, c, 'c_bedside', T.alarmRunningFirst, 500); return; }
  await ui.say(wound(c) ? T.alarmRunning : T.alarmEarly);
}

// ── Ottawa: the clinic window ──
async function clinicScene(ui, c) {
  if (clocksStopped(c)) {
    if (!knows(c, 'c_clinic')) { await found(ui, c, 'c_clinic', T.clinicStopped, 500); return; }
    await ui.say(T.clinicStoppedAgain);
    return;
  }
  // wound before anyone looked through the window: Dr. Sami still knows the minute
  if (wound(c) && after(c, 'ch5') && !knows(c, 'c_clinic')) { await found(ui, c, 'c_clinic', T.clinicRunningFirst, 500); return; }
  await ui.say(wound(c) ? T.clinicRunning : T.clinicEarly);
}

// ── Postgame: Prof. Atlas and the old map ──
async function atlasScene(ui, c) {
  const me = pos(c);
  const back = toward(H.atlas, me);
  ui.letterbox?.(true);
  ui.camera?.(H.atlas.x + 0.5, H.atlas.y + 1, { slow: true });
  await ui.wait?.(700);
  await ui.say(S.atlasRoute.slice(0, 1)); // you hand him the old map
  ui.face?.('cu_atlas', back);
  await ui.wait?.(450);
  await ui.say(S.atlasRoute.slice(1, 4));
  ui.face?.('cu_atlas', 'up'); // back to the view, the map on his knee
  await ui.say(S.atlasRoute.slice(4, 5)); // he inks over the pencil, city by city
  await ui.wait?.(1500);
  ui.face?.('cu_atlas', back);
  await ui.wait?.(300);
  await ui.say(S.atlasRoute.slice(5));
  await ui.say([T.atlasLeave]);
  // off to the terminal counter, around Youssef if he is standing below
  const below = me.x === H.atlas.x && me.y === H.atlas.y + 1;
  const steps = [...(below ? ['left'] : []), ...Array(9).fill('down'), ...Array(below ? 7 : 6).fill('right')];
  await ui.walk('cu_atlas', steps, { hide: true });
  c.setFlag('curio:atlas_route');
  ui.camera?.(null);
  ui.letterbox?.(false);
}

async function postcardScene(ui, c) {
  await ui.wait?.(300);
  if (f(c, 'curio:postcard')) { await ui.say(T.postcardAgain); return; }
  await ui.say([...T.postcardFind, S.postcard]);
  c.setFlag('curio:postcard');
}

// ── Postgame: Tower Ace's count ──
async function aceScene(ui, c) {
  const me = pos(c);
  // the sixth stroke goes on whichever side Youssef is not standing on
  const side = me.x === H.aceMarkL.x && me.y === H.aceMarkL.y ? 'r' : 'l';
  const ace = { x: 134, y: 72 };
  ui.letterbox?.(true);
  ui.camera?.(ace.x, ace.y, { slow: true });
  await ui.wait?.(500);
  await ui.say(S.aceCount.slice(0, 2));
  ui.face?.('ep_ace', side === 'l' ? 'left' : 'right');
  await ui.wait?.(600);
  await ui.say([T.aceMark]);
  ui.sound?.('note');
  c.setFlag('curio:ace_count', side);
  await ui.wait?.(700);
  ui.face?.('ep_ace', toward(ace, me));
  await ui.say(S.aceCount.slice(2));
  ui.camera?.(null);
  ui.letterbox?.(false);
}

// ── Toronto: the railing post ──
async function cnScene(ui, c) {
  if (!knows(c, 't_cn')) { await found(ui, c, 't_cn', T.cnTally); return; }
  await ui.say(T.cnTallyAgain);
}

const scene = (fn) => (c) => play(c, (ui) => fn(ui, c));
const markWhen = (side) => (c) => c.flag('curio:ace_count') === side;

export default {
  clues: ['r96_plaza', 'g_cap', 'g_feather', 'g_nest', 'c_bedside', 'c_clinic', 't_cn'],

  spots: [
    spot('cu_bench', H.bench.map, H.bench.x, H.bench.y, scene(benchScene)),
    spot('cu_cap_feather', H.capFeather.map, H.capFeather.x, H.capFeather.y,
      scene((ui, c) => found(ui, c, 'g_cap', T.capFeather)),
      (c) => f(c, 'lens_cap_taken') && !knows(c, 'g_cap')),
    spot('cu_feather', H.feather.map, H.feather.x, H.feather.y,
      scene((ui, c) => found(ui, c, 'g_feather', T.feather, 500)),
      (c) => f(c, 'i2:fridge') && !knows(c, 'g_feather')),
    spot('cu_nest', H.nest.map, H.nest.x, H.nest.y, scene(nestScene), (c) => nestStage(c) >= 1),
    spot('cu_postcard', H.postcard.map, H.postcard.x, H.postcard.y, scene(postcardScene), (c) => f(c, 'curio:atlas_route')),
    spot('cu_cn_post', H.cnPost.map, H.cnPost.x, H.cnPost.y, scene(cnScene), cnOpen),
    spot('cu_ace_six_l', H.aceMarkL.map, H.aceMarkL.x, H.aceMarkL.y, scene((ui) => ui.say(T.aceSix)), markWhen('l')),
    spot('cu_ace_six_r', H.aceMarkR.map, H.aceMarkR.x, H.aceMarkR.y, scene((ui) => ui.say(T.aceSix)), markWhen('r')),
  ],

  triggers: [],

  actors: [
    // Carry-On paddling out of the shadow (only during the nest scene), then at home on the nest
    { id: 'cu_goose_out', ...H.gooseOut, dir: 'up', look: 'goose', name: 'CARRY-ON', when: (c) => f(c, 'curio:goose_out') && !knows(c, 'g_nest') },
    { id: 'cu_goose', ...H.nest, dir: 'down', look: 'goose', name: 'CARRY-ON', when: (c) => knows(c, 'g_nest') },
    // Prof. Atlas at his bench, looking out over the locks, until he has the map
    { id: 'cu_atlas', ...H.atlas, dir: 'up', look: 'guide', name: 'PROF. ATLAS', still: true, when: atlasWaiting },
  ],

  // Atlas stands at his bench while the route waits for him, then he is away on it
  // (js/story/curiosity.js does not merge part hides yet: postgame.js asks homeHides)
  hides: (c) => homeHides(c),

  decals: [
    // Ottawa
    { id: 'cu_rose_plaza', ...H.bench, kind: 'benchRose' },
    { id: 'cu_cap_feather_mark', ...H.capFeather, kind: 'feather', when: (c) => f(c, 'lens_cap_taken') && !knows(c, 'g_cap') },
    { id: 'cu_lock_l', map: 'world', x: 143, y: 63, kind: 'lockgate', side: 'l' },
    { id: 'cu_lock_r', map: 'world', x: 144, y: 63, kind: 'lockgate', side: 'r' },
    { id: 'cu_reeds_1', map: 'world', x: 142, y: 64, kind: 'reeds', side: 'r' },
    { id: 'cu_reeds_2', map: 'world', x: 145, y: 65, kind: 'reeds', side: 'l' },
    { id: 'cu_canal_shade', ...H.gooseOut, kind: 'canalShade' },
    ...[1, 2, 3, 4].map((s) => ({ id: `cu_nest_${s}`, ...H.nest, kind: 'nest', stage: s, when: (c) => nestStage(c) === s })),
    { id: 'cu_nest_cap', ...H.nest, kind: 'nest', stage: 5, cap: true, when: (c) => nestStage(c) === 5 && capHome(c) },
    { id: 'cu_nest_full', ...H.nest, kind: 'nest', stage: 5, cap: false, when: (c) => nestStage(c) === 5 && !capHome(c) },
    { id: 'cu_nest_ledge', ...H.nest, kind: 'nest', stage: 0, when: (c) => nestStage(c) === 0 },
    { id: 'cu_ace_six_l_mark', ...H.aceMarkL, kind: 'aceSix', when: markWhen('l') },
    { id: 'cu_ace_six_r_mark', ...H.aceMarkR, kind: 'aceSix', when: markWhen('r') },
    // Home
    { id: 'cu_feather_mark', ...H.feather, kind: 'feather', when: (c) => f(c, 'i2:fridge') && !knows(c, 'g_feather') },
    { id: 'cu_alarm_run', ...H.nightstand, kind: 'alarm', running: true, when: (c) => !clocksStopped(c) },
    { id: 'cu_alarm_stop', ...H.nightstand, kind: 'alarm', running: false, when: clocksStopped },
    { id: 'cu_postcard_mark', ...H.postcard, kind: 'postcard', when: (c) => f(c, 'curio:atlas_route') },
    // Toronto: the marks sit at the foot of the post, on the glass
    { id: 'cu_cn_tally', map: 'cn_tower', x: H.cnPost.x, y: H.cnPost.y + 1, kind: 'cnTally', when: cnOpen },
  ],

  hooks: {
    actor(c, a) {
      if (a.id === 'cu_goose') return play(c, (ui) => ui.say(S.nestRepeat));
      if (a.id === 'cu_goose_out') return play(c, (ui) => nestScene(ui, c));
      if (a.id === 'cu_atlas' && atlasWaiting(c)) return play(c, (ui) => atlasScene(ui, c));
      if (a.id === 'ep_ace' && aceCountDue(c)) return play(c, (ui) => aceScene(ui, c));
      return false;
    },
    prop(c, ref) {
      if (ref.id === 'nightstand') return play(c, (ui) => alarmScene(ui, c));
      if (ref.id === 'clinic_window') return play(c, (ui) => clinicScene(ui, c));
      return false;
    },
  },
};
