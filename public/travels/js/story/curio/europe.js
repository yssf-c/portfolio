// ═══════════════════════════════════════════════
// CURIOSITY — EUROPE (see js/story/curiosity.js for the shape).
// Clue cards: data/story/curiosity.js. Lines said on the spot:
// data/story/curio_europe.js. Art: js/game/pixelart/curio_europe.js.
//
//   The Cartographer's Route
//     r96_port       the mooring pile at the Iberian ferry pier (Iberia open)
//     r96_barcelona  two roses on the Bunkers lookout wall (Iberia open)
//     r96_lucerne    the old map held up at Lucerne's lakefront (Chapter 7,
//                    after the summit, only if you have the leather case)
//   Carry-On's Pockets
//     g_bell         Amsterdam, the end of a canal bridge (Chapter 3+)
//     g_key          Frigiliana, a doorstep (Chapter 4+): talk to her
//   Ace's Count
//     t_eiffel       the café leg of the Eiffel Tower (Chapter 3+)
//     t_duomo        behind a spire by the Duomo terrace (Chapter 7)
//     t_summit       the summit rail, Jungfraujoch (Chapter 7)
//   The Stopped Clocks
//     c_lucerne      the oldest clock, on the old wall: 9:46, moving
//     c_summit       the observatory clock, 9:47: wind it (curio:clocks_wound)
//
// Every clock placed here after Chapter 5 stands at 9:47 until the summit
// clock is wound, then runs (Lucerne's runs a minute early either way).
// Not written down, just there: the café chessboard (it moves on between
// chapters), the RÉSERVÉ card where the rope stood (2027), and the
// station clock at the bottom of the Jungfraujoch.
//
// Chapter 7 calls fateNoticed / clocksRun around RIVAL FATE's last duel.
// Flags: curio:clocks_wound curio:fate_noticed curio:clocks_run curio:key_down
// ═══════════════════════════════════════════════

import { CURIO_EUROPE as L } from '../../../data/story/curio_europe.js';
import { CURIO_SCENES } from '../../../data/story/curiosity.js';
import { note, knows, after, reached } from './kit.js';
import { play } from '../kit.js';

export const WOUND = 'curio:clocks_wound';

/** Where everything is (world tiles unless a map is named). The tests walk to each. */
export const EU = {
  portPile: { map: 'world', x: 246, y: 126 },        // in the water at the pier's lip
  bunkers: { map: 'world', x: 292, y: 111 },         // the lookout wall, a step west of the picnic
  lakefront: { map: 'world', x0: 329, y0: 47, x1: 333, y1: 48 },
  gooseAms: { map: 'world', x: 316, y: 16, dir: 'right' }, // beside the south end of the seventh bridge
  gooseAmsOff: ['left', 'left', 'left', 'down', 'down'],
  gooseFrig: { map: 'frigiliana', x: 14, y: 8, dir: 'down' }, // the step of the house with no front door
  // where she sets the key down: on the step beside her, or the lane below (never under Youssef)
  keyAt: { w: { map: 'frigiliana', x: 13, y: 8, dir: 'left' }, s: { map: 'frigiliana', x: 14, y: 9, dir: 'down' } },
  eiffel: { map: 'world', x: 285, y: 46 },           // just east of the café leg's foot
  cafeTable: { map: 'world', x: 293, y: 46 },
  rope: { map: 'world', x: 286, y: 49 },              // where the velvet rope stood in Chapter 3
  duomo: { map: 'duomo', x: 6, y: 1 },                // the spire on the terrace's west side
  sphinx: { map: 'jungfrau', x: 2, y: 0 },            // the observatory wall, three tiles of the cloud edge
  summitClock: { map: 'jungfrau', x: 3, y: 0 },
  rail: { map: 'jungfrau', x0: 5, x1: 13, y: 0, gap: 8 }, // open where RIVAL FATE stands (he leaves that way)
  summitTally: { map: 'jungfrau', x: 6, y: 0 },
  stationClock: { map: 'jungfrau', x: 5, y: 24 },     // on the rock beside the station roof
  lucerneClock: { map: 'world', x: 332, y: 42 },      // the old wall above the town
};

const wound = (c) => !!c.flag(WOUND);
const iberiaOpen = (c) => !!c.story.canEnter?.('iberia');
const franceOpen = (c) => !!c.story.canEnter?.('france');
const ch3 = (c) => reached(c, 'ch3');
const ch4 = (c) => reached(c, 'ch4');
const ch7 = (c) => reached(c, 'ch7');
const inCh7 = (c) => c.story.currentId === 'ch7';

const dirTo = (dx, dy) => (Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
/** Youssef and a story actor at (x, y) turn to each other. */
function faceEachOther(ui, c, id, x, y) {
  const pos = c.state?.data?.pos;
  if (!pos || (pos.x === x && pos.y === y)) return;
  ui.face?.('player', dirTo(x - pos.x, y - pos.y));
  ui.face?.(id, dirTo(pos.x - x, pos.y - y));
}

/** A mark you look at: the lines and the note the first time, a short line after. */
const look = (clue, first, again) => (c) => play(c, async (ui) => {
  if (knows(c, clue)) { await ui.say(again); return; }
  await ui.say(first);
  await note(c, clue);
});

// ── Carry-On ──
async function bellScene(ui, c) {
  const g = EU.gooseAms;
  faceEachOther(ui, c, 'eu_goose_ams', g.x, g.y);
  await ui.say(L.bell);
  await ui.wait?.(350);
  ui.sound?.('bell'); // once
  await ui.wait?.(650);
  await note(c, 'g_bell'); // the bell leaves the cobbles: she has it
  await ui.say(L.bellGone);
  await ui.walk?.('eu_goose_ams', EU.gooseAmsOff, { hide: true });
}
async function keyScene(ui, c) {
  const g = EU.gooseFrig;
  const pos = c.state?.data?.pos;
  const side = pos && pos.x === EU.keyAt.s.x && pos.y === EU.keyAt.s.y ? 'w' : 's';
  await ui.say(L.key);
  c.setFlag('curio:key_down', side);
  ui.face?.('eu_goose_frig', EU.keyAt[side].dir);
  await ui.wait?.(500);
  await ui.say(L.keyDown);
  await ui.wait?.(700);
  c.setFlag('curio:key_down', false);
  ui.face?.('eu_goose_frig', g.dir);
  await ui.say(L.keyUp);
  await note(c, 'g_key');
}

// ── Lucerne: the pencil line ──
async function lucerneScene(ui, c) {
  ui.face?.('player', 'right');
  await ui.wait?.(300);
  await ui.say(L.lucerneStop);
  ui.camera?.(336, 46, { slow: true }); // out over the lake and the bridge
  await ui.wait?.(900);
  await ui.emote?.('!');
  await ui.say(L.lucerneSee);
  await note(c, 'r96_lucerne');
  ui.camera?.(null);
}

// ── The clocks ──
async function windScene(ui, c) {
  if (wound(c)) { await ui.say(L.windAgain); return; }
  if (await ui.ask(CURIO_SCENES.windAsk, CURIO_SCENES.windChoices) !== 0) { await ui.say(L.leave); return; }
  await ui.say(L.wound);
  c.setFlag(WOUND, true); // the face starts moving from where it stood
  ui.sound?.('tick');
  await ui.wait?.(1000);
  ui.sound?.('tick');
  await ui.wait?.(1000);
  await note(c, 'c_summit');
  // wound after the duel (a later visit): the towns below start at once
  if (c.flag('c7:fate')) await clocksRun(ui, c);
}

/** Chapter 7, just before RIVAL FATE's last duel: he noticed the clock. */
export async function fateNoticed(ui, c) {
  if (!wound(c) || c.flag('curio:fate_noticed')) return;
  c.setFlag('curio:fate_noticed', true);
  await ui.say(CURIO_SCENES.fateNoticed);
}

/** Chapter 7, after the duel is won: the camera finds the clock, then the towns below. */
export async function clocksRun(ui, c) {
  if (!wound(c) || c.flag('curio:clocks_run')) return;
  c.setFlag('curio:clocks_run', true);
  const k = EU.summitClock;
  ui.camera?.(k.x, k.y + 1, { slow: true });
  await ui.wait?.(800);
  ui.sound?.('tick');
  await ui.wait?.(500);
  ui.sound?.('tick');
  await ui.wait?.(400);
  await ui.say(CURIO_SCENES.clocksRun);
  ui.camera?.(null);
}

function chessLine(c) {
  if (after(c, 'ch7')) return L.chess[3];
  if (ch7(c)) return L.chess[2];
  if (reached(c, 'ch5')) return L.chess[1];
  return L.chess[0];
}

// a clock decal pair: stopped at 9:47 (the second hand at 23) until the summit is wound
const clockPair = (id, at, face) => [
  { id: `${id}_stopped`, ...at, kind: 'dial', face, h: 9, m: 47, s: 23, when: (c) => ch7(c) && !wound(c) },
  { id: `${id}_running`, ...at, kind: 'dial', face, h: 9, m: 47, s: 23, running: true, when: (c) => ch7(c) && wound(c) },
];
const railTiles = [];
for (let x = EU.rail.x0; x <= EU.rail.x1; x++) {
  if (x === EU.rail.gap) continue;
  railTiles.push({ id: `eu_rail_${x}`, map: EU.rail.map, x, y: EU.rail.y, kind: 'rail', end: x === EU.rail.x1 || x === EU.rail.gap - 1, when: ch7 });
}

export default {
  // a reload between winding the clock and writing it down (js/story/curiosity.js repair)
  repairs: [[WOUND, 'c_summit']],
  clues: ['r96_port', 'r96_barcelona', 'r96_lucerne', 'g_bell', 'g_key', 't_eiffel', 't_duomo', 't_summit', 'c_lucerne', 'c_summit'],

  spots: [
    { id: 'eu_port_pile', ...EU.portPile, when: iberiaOpen, run: look('r96_port', L.port, L.portAgain) },
    { id: 'eu_bunkers', ...EU.bunkers, when: iberiaOpen, run: look('r96_barcelona', L.bunkers, L.bunkersAgain) },
    { id: 'eu_eiffel', ...EU.eiffel, when: ch3, run: look('t_eiffel', L.eiffel, L.eiffelAgain) },
    // the roof's run is over before the tally answers (nothing pauses the gutters)
    { id: 'eu_duomo', ...EU.duomo, when: (c) => ch7(c) && (!inCh7(c) || !!c.flag('c7:roof')), run: look('t_duomo', L.duomo, L.duomoAgain) },
    { id: 'eu_summit_tally', ...EU.summitTally, when: ch7, run: look('t_summit', L.summitRail, L.summitRailAgain) },
    { id: 'eu_lucerne_clock', ...EU.lucerneClock, when: ch7, run: look('c_lucerne', L.lucerneClock, L.lucerneClockAgain) },
    { id: 'eu_summit_clock', ...EU.summitClock, when: ch7, run: (c) => play(c, (ui) => windScene(ui, c)) },
    // not written down
    { id: 'eu_station_clock', ...EU.stationClock, when: ch7, run: (c) => play(c, (ui) => ui.say(wound(c) ? L.stationRuns : L.station)) },
    { id: 'eu_cafe_chess', ...EU.cafeTable, when: franceOpen, run: (c) => play(c, (ui) => ui.say(chessLine(c))) },
    { id: 'eu_rope_card', ...EU.rope, when: ch7, run: (c) => play(c, (ui) => ui.say(L.card)) },
  ],

  triggers: [
    // Lucerne's lakefront, the morning after the summit (or any time after): the old map against the new
    { id: 'eu_lakefront', ...EU.lakefront,
      when: (c) => ch7(c) && (!inCh7(c) || !!c.flag('c7:down')) && knows(c, 'r96_case') && !knows(c, 'r96_lucerne'),
      run: (c) => play(c, (ui) => lucerneScene(ui, c)) },
  ],

  actors: [
    { id: 'eu_goose_ams', ...EU.gooseAms, look: 'goose', name: 'CARRY-ON', when: (c) => ch3(c) && !knows(c, 'g_bell') },
    // she stays on her step until both the key and the nest are known (found the nest first? the key is still here)
    { id: 'eu_goose_frig', ...EU.gooseFrig, look: 'goose', name: 'CARRY-ON', when: (c) => ch4(c) && !(knows(c, 'g_nest') && knows(c, 'g_key')) },
  ],

  decals: [
    { id: 'eu_port_rose', ...EU.portPile, kind: 'bollard' },
    { id: 'eu_bunkers_roses', ...EU.bunkers, kind: 'rose', second: true },
    { id: 'eu_ams_bell', ...EU.gooseAms, kind: 'bell', ax: 25, ay: 25, when: (c) => ch3(c) && !knows(c, 'g_bell') },
    { id: 'eu_frig_key_w', ...EU.keyAt.w, kind: 'bluekey', ax: 18, ay: 25, when: (c) => c.flag('curio:key_down') === 'w' },
    { id: 'eu_frig_key_s', ...EU.keyAt.s, kind: 'bluekey', ax: 10, ay: 3, when: (c) => c.flag('curio:key_down') === 's' },
    { id: 'eu_eiffel_tally', ...EU.eiffel, kind: 'leg_tally', when: ch3 },
    { id: 'eu_card', ...EU.rope, kind: 'card', when: ch7 },
    { id: 'eu_duomo_tally', ...EU.duomo, kind: 'spire_tally', when: ch7 },
    { id: 'eu_sphinx', ...EU.sphinx, kind: 'sphinx' },
    ...railTiles,
    { id: 'eu_summit_marker', ...EU.summitTally, kind: 'tally', count: 5, when: ch7 },
    ...clockPair('eu_summit_clock', EU.summitClock, 'white'),
    ...clockPair('eu_station_clock', EU.stationClock, 'white'),
    // Lucerne's: the minute before, going round and round; once the summit is wound it runs on, a minute early
    { id: 'eu_lucerne_loop', ...EU.lucerneClock, kind: 'dial', face: 'old', h: 9, m: 46, s: 0, loop: true, when: (c) => ch7(c) && !wound(c) },
    { id: 'eu_lucerne_run', ...EU.lucerneClock, kind: 'dial', face: 'old', h: 9, m: 46, s: 0, running: true, when: (c) => ch7(c) && wound(c) },
  ],

  hooks: {
    actor(c, a) {
      if (a.id === 'eu_goose_ams') return play(c, (ui) => bellScene(ui, c));
      if (a.id === 'eu_goose_frig') return play(c, (ui) => (knows(c, 'g_key') ? ui.say(L.keyAgain) : keyScene(ui, c)));
      return false;
    },
  },
};
