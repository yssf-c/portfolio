// ═══════════════════════════════════════════════
// CHAPTER 7 · CONTINENTAL '27 — chapter logic.
// Text: data/story/ch7.js. Maps: js/game/maps/continental.js. Rules:
// js/game/steps.js (the five flights), js/game/spires.js (the Duomo roof),
// js/game/counterpick.js (Ace's counter), js/game/ice.js (the plateau),
// js/game/fate.js (the rematch).
//
// Summer 2027, by train, in the real order; each stop pays one thing off:
//
//   Ottawa terminal  Dee, Lay and Carry-On working baggage: Item 47 comes back
//   Paris            the rope is gone, a croissant for Lab Mate; five flights
//                    up Sacré-Cœur (a bench or a traveller on each landing);
//                    Le Grand Maître at sunset → PARIS (SICILIAN DEFENCE)
//   Milan            the Duomo roof (a maze of spires, a set-piece run);
//                    Tower Ace counter-picks the trip's favourite type →
//                    "Four-zero." → MILAN (SPIRE)
//   Lake Como        no battles: the slow ferry, three villa postcards, the
//                    top deck → LAKE COMO (SLOW FERRY)
//   Cinque Terre     five villages, five Keepers, a swim between each, the
//                    Bar Judge's gelato → LA SPEZIA (FIVE VILLAGES)
//   Jungfraujoch     the cog railway, two fields of sliding ice, the silent
//                    summit: RIVAL FATE, Summer '27 (three phases) → "You are
//                    a year late." → the hood → INTERLAKEN (TOP OF EUROPE)
//   Lucerne          every plank of the Chapel Bridge, slowly → LUCERNE
//                    (CHAPEL BRIDGE); the lake steamer; the flight south
//   Rabat            the sandstorm has lifted; the Storyteller; the last cyan
//                    magnet at the Hassan Tower → RABAT (UNFINISHED MINARET)
//                    → the final photo (photo_rabat) → the Epilogue
//
// Flags (story.flags): c7:start c7:platform c7:paris c7:top c7:painter
// c7:busker c7:gm c7:milan c7:roof c7:ace c7:como_in c7:ferry (0…4) c7:deck
// c7:como c7:spezia c7:k1…c7:k5 c7:cinque c7:alps c7:jungfrau c7:ice1 c7:ice2
// c7:summit c7:fate_won c7:fate c7:down c7:bridge_on ('w' | 'e') c7:lucerne c7:larache
// c7:storm c7:rabat_in c7:story c7:rabat; lens_cap_returned
// ═══════════════════════════════════════════════

import config from '../../data/config.js';
import { CH7_TEXT as T, CH7_STEPS as S, CH7_LABELS as L, ACE_COUNTER_MOVES } from '../../data/story/ch7.js';
import { STORY_FOES } from '../../data/story/foes.js';
import { resolveCarryOn } from '../game/carryon.js';
import { aceSpec } from '../game/counterpick.js';
import { fateSpec } from '../game/fate.js';
import { flightAt, lightAt } from '../game/steps.js';
import { solveIce, deadRests } from '../game/ice.js';
import {
  SACRE_FLIGHTS, SACRE_LANDINGS, SACRE_START, SACRE_GM, SACRE_TOP,
  DUOMO_START, DUOMO_ACE, DUOMO_GOAL, DUOMO_BUTTRESS, duomoGutter,
  COMO_STOPS, CINQUE_VILLAGES, CINQUE_START, CINQUE_JUDGE, CINQUE_CONDUCTOR,
  JUNGFRAU_START, JUNGFRAU_GUIDE, JUNGFRAU_FATE, JUNGFRAU_SUMMIT, ICE_ROOMS, iceRoom, iceGrid, buildJungfrau,
} from '../game/maps/continental.js';
import { play, at } from './kit.js';
import { hold, look, back, framed, toward, dirTo, night } from './direct.js';
import { sandstormTrigger } from './ch4.js';
import { fateNoticed, clocksRun } from './curio/europe.js';

const inCh7 = (c) => c.story.currentId === 'ch7';
const f = (c, k) => !!c.flag(k);
const ferryAt = (c) => Math.max(0, Math.min(COMO_STOPS.length - 1, Math.floor(Number(c.flag('c7:ferry')) || 0)));
const photoTaken = (c, id) => !!c.state.snappedPhotosSet?.has?.(id) || (c.state.data.photos || []).some((p) => p.spotId === id);
const keeperDone = (c, i) => f(c, `c7:k${i + 1}`);
const keepersDone = (c) => CINQUE_VILLAGES.every((_, i) => keeperDone(c, i));

/** Overworld points (real tiles: tests/travels-continental.test.mjs checks they're walkable). */
export const CH7_SPOTS = {
  terminal: { x: 147, y: 78, dir: 'up' },
  dee: { x: 149, y: 77, dir: 'left' }, lay: { x: 150, y: 77, dir: 'left' }, goose: { x: 151, y: 77, dir: 'left' },
  parisSteps: { x0: 294, y0: 36, x1: 297, y1: 38 },   // the path north of the plaza, up to Montmartre
  parisConductor: { x: 290, y: 50, dir: 'down' },
  duomoDoor: { x: 365, y: 82, dir: 'up' },
  milanConductor: { x: 369, y: 86, dir: 'left' },
  milan: { x: 365, y: 86, dir: 'down' },
  interlaken: { x: 326, y: 73, dir: 'down' },
  guide: { x: 324, y: 73 },
  lucerne: { x: 330, y: 51, dir: 'up' },
  bridgeW: { x: 331, y: 46 }, bridgeE: { x: 341, y: 46 }, bridge: { x0: 332, y0: 46, x1: 340, y1: 46 },
  steamer: { x: 342, y: 46, dir: 'left' },
  larache: { x: 256, y: 182, dir: 'down' },
  storm: { x0: 240, y0: 187, x1: 383, y1: 188 },
  storyteller: { x: 260, y: 194 },
  magnet: { x: 261, y: 197, dir: 'down' },
  tower: { x: 261.5, y: 193 },                        // the top of the unfinished minaret
  duomoTop: { x: 364.5, y: 79 },                      // the Duomo's roof line, from the piazza
};
const P = CH7_SPOTS;
const SACRE_REST = { map: 'sacrecoeur', x: SACRE_START.x, y: SACRE_START.y, dir: 'up', town: 'paris' };
const DUOMO_REST = { map: 'duomo', x: DUOMO_ACE.x, y: DUOMO_ACE.y + 1, dir: 'up', town: 'milan' };
const CINQUE_REST = (i) => {
  const v = CINQUE_VILLAGES[i];
  return { map: 'cinque', x: v.keeper.x - (v.keeper.dir === 'left' ? 1 : 0), y: v.keeper.y + (v.keeper.dir === 'left' ? 0 : 1), dir: 'right', town: 'la_spezia' };
};
const SUMMIT_REST = { map: 'jungfrau', x: 12, y: 3, dir: 'up', town: 'interlaken' };

// ── Set-piece specs (plain data: the Node driver plays the same ones) ──
export const DUOMO_RUN = {
  id: 'duomo_roof', map: 'duomo', start: DUOMO_START, checkpoints: DUOMO_BUTTRESS ? [DUOMO_BUTTRESS] : [], goal: DUOMO_GOAL,
  hazard: duomoGutter, resume: 'checkpoint',
};
// the plateau's own tiles (the same builder the game's map uses): the ice rules read them
let plateau = null;
const jungfrau = () => plateau || (plateau = buildJungfrau({ exit: { x: 0, y: 0, dir: 'down' } }));
/** The ice set piece for room i (on the jungfrau map's tiles). */
export function iceSpec(i, world = jungfrau()) {
  const r = iceRoom(i);
  const grid = iceGrid(world);
  const exit = r.exitAt;
  const inGoal = (x, y) => y <= exit.y; // through the gap at the top: the snow beyond
  return {
    index: i, total: ICE_ROOMS.length, entry: r.entryAt, exit, bounds: r.bounds, inGoal,
    dead: deadRests(grid, r.bounds, inGoal),
    solution: solveIce(grid, r.entryAt, inGoal) || [],
  };
}

// ── The mood: the light on the steps, the quiet over the plateau ──
const sacreArea = (k) => {
  const fl = SACRE_FLIGHTS[k - 1];
  const above = SACRE_FLIGHTS[k];
  const y0 = above ? above.y1 + 1 : 0;
  const below = SACRE_FLIGHTS[k - 2];
  const y1 = k === 1 ? 36 : below.y0 - 1;
  return { id: `c7_sacre${k}`, map: 'sacrecoeur', x0: 0, y0: Math.min(y0, fl.y0), x1: 14, y1, atmosphere: lightAt(k, SACRE_FLIGHTS.length), when: inCh7 };
};

// ── Ottawa: the platform ──
// Week 14 to summer is the chapter's first cut: the frame goes to black on
// the counter and comes up at the terminal gate in July (the card on the
// summer light). Then the platform is played in one held shot of the trio;
// Carry-On waddles out of the line to hand Item 47 over in person.
async function startScene(ui, c) {
  if (f(c, 'c7:start')) return;
  c.setFlag('c7:start');
  const pos = c.state.data?.pos || {};
  const there = c.state.map === 'world' && pos.x === P.terminal.x && pos.y === P.terminal.y;
  if (!there) {
    await night(ui, async () => {
      await ui.goto('world', P.terminal.x, P.terminal.y, P.terminal.dir);
      ui.refresh?.();
    }, { out: 800, dark: 500, in: 1300 });
  } else ui.refresh?.();
  await ui.card(T.card);
  await platformScene(ui, c);
}

async function platformScene(ui, c) {
  if (f(c, 'c7:platform')) { await ui.say(T.platformAgain); return; }
  await framed(ui, async () => {
    toward(ui, c, P.dee.x, P.dee.y);
    await look(ui, P.lay.x, P.lay.y, 900);
    await hold(ui, 450);
    await ui.say(T.platform.slice(0, 1));
    await ui.say(T.platform.slice(1, 2));
    await hold(ui, 300);
    // the goose steps out of the line and comes over, very formal
    const p = c.state.data?.pos || P.terminal;
    const steps = gooseRoute(P.goose, p);
    const walk = ui.walk?.('c7_goose', steps, { ms: 300 });
    await ui.say(T.platform.slice(2, 3));
    await walk;
    toward(ui, c, p.x + 1, p.y);
    await hold(ui, 400);
    await ui.say(T.platform.slice(3, 4));
    c.setFlag('lens_cap_returned');
    c.setFlag('lens_cap_missing', false);
    await ui.emote?.('!');
    await hold(ui, 300);
    await ui.say(T.platform.slice(4));
    await hold(ui, 500);
  }, { home: 600 });
  c.setFlag('c7:platform');
  await ui.flight('paris');
  await parisScene(ui, c);
}
/** Carry-On's waddle from her place in the line to the tile beside Youssef (visual steps, no path needed). */
function gooseRoute(from, to) {
  const out = [];
  let x = from.x, y = from.y;
  const tx = to.x + 1, ty = to.y;
  if (y < ty) { out.push('down'); y++; }
  while (x > tx && out.length < 8) { out.push('left'); x--; }
  while (y < ty && out.length < 9) { out.push('down'); y++; }
  while (y > ty && out.length < 9) { out.push('up'); y--; }
  return out;
}

async function parisScene(ui, c) {
  if (f(c, 'c7:paris')) return;
  c.setFlag('c7:paris');
  ui.respawn('paris');
  await ui.banner('ch7');
  await hold(ui, 500);
  await ui.say(T.parisArrive.slice(0, 1));
  await hold(ui, 400);
  await ui.say(T.parisArrive.slice(1));
  ui.items([['croissant', Math.max(1, (c.state.bagCount?.('croissant') || 0))]]);
}

// ── Sacré-Cœur ──
// The first time at the foot of the steps the camera tilts up all five
// flights to the café at the top (where he is already waiting), and back.
async function stepsIn(ui, c) {
  await ui.goto('sacrecoeur', SACRE_START.x, SACRE_START.y, SACRE_START.dir);
  if (f(c, 'c7:steps_seen')) return;
  c.setFlag('c7:steps_seen');
  await framed(ui, async () => {
    await hold(ui, 400);
    await look(ui, SACRE_START.x, SACRE_TOP.y, 2600);
    await hold(ui, 1000);
  }, { home: 1700 });
}
async function topScene(ui, c) {
  if (f(c, 'c7:top')) return;
  c.setFlag('c7:top');
  await framed(ui, async () => {
    toward(ui, c, SACRE_GM.x, SACRE_GM.y);
    await look(ui, SACRE_GM.x, SACRE_GM.y + 0.5, 800);
    await hold(ui, 600);
    await ui.say(T.gmHello.slice(0, 1));
    await hold(ui, 400);
    await ui.say(T.gmHello.slice(1));
  });
}
async function benchScene(ui, c, id) {
  ui.heal?.({ quiet: true });
  await ui.say(f(c, `c7:${id}`) ? T.benchAgain : T.bench);
  c.setFlag(`c7:${id}`);
}
async function travellerScene(ui, c, land) {
  const t = land.traveller;
  const key = t.id === 'c7_painter' ? 'painter' : 'busker';
  if (f(c, `c7:${key}`)) { await ui.say(T[`${key}After`]); return; }
  if (await ui.ask(T[key][0], T[`${key}Choices`]) !== 0) { await ui.say(T.restLater); return; }
  if (await ui.fight(t.foe, { soft: true }) !== 'won') return;
  c.setFlag(`c7:${key}`);
  await ui.say(T[`${key}After`]);
}
async function gmScene(ui, c) {
  if (f(c, 'c7:gm')) { await ui.say(T.gmAfter); return; }
  if (!f(c, 'c7:top')) { c.setFlag('c7:top'); await ui.say(T.gmHello); }
  toward(ui, c, SACRE_GM.x, SACRE_GM.y);
  if (await ui.ask(T.gmAsk, T.gmChoices) !== 0) { await ui.say(T.gmLater); return; }
  ui.respawn(SACRE_REST);
  ui.heal?.({ quiet: true });
  await hold(ui, 300);
  if (await ui.fight('grand_maitre', { town: 'paris' }) !== 'won') return;
  await hold(ui, 600); // the board, the city going gold below
  await ui.magnet('paris_sacre_coeur');
  ui.items([['croissant', Math.max(3, (c.state.bagCount?.('croissant') || 0))]]);
  c.setFlag('c7:gm');
  ui.respawn('paris');
  await ui.say(T.gmAfter);
}

// ── Trains (each conductor knows the next stop) ──
const TRAINS = {
  milan: { ready: (c) => f(c, 'c7:gm') && !f(c, 'c7:milan'), dest: () => ({ map: 'world', ...P.milan }), line: 'milan', ride: 'milan', go: (ui) => ui.drive(T.ride.milan, 'world', P.milan.x, P.milan.y, P.milan.dir, { vehicle: 'train', town: 'milan' }), then: milanScene },
  como: { ready: (c) => f(c, 'c7:ace') && !f(c, 'c7:como_in'), dest: () => ({ map: 'como', ...COMO_STOPS[0].land }), line: 'como', go: (ui) => ui.drive(T.ride.como, 'como', COMO_STOPS[0].land.x, COMO_STOPS[0].land.y, COMO_STOPS[0].land.dir, { vehicle: 'train', town: 'lake_como' }), then: comoScene },
  spezia: { ready: (c) => f(c, 'c7:como') && !f(c, 'c7:spezia'), dest: () => ({ map: 'cinque', ...CINQUE_START }), line: 'spezia', go: (ui) => ui.drive(T.ride.spezia, 'cinque', CINQUE_START.x, CINQUE_START.y, CINQUE_START.dir, { vehicle: 'train', town: 'la_spezia' }), then: speziaScene },
  alps: { ready: (c) => f(c, 'c7:cinque') && !f(c, 'c7:alps'), dest: () => ({ map: 'world', ...P.interlaken }), line: 'alps', go: (ui) => ui.drive(T.ride.alps, 'world', P.interlaken.x, P.interlaken.y, P.interlaken.dir, { vehicle: 'train', town: 'interlaken' }), then: alpsScene },
};
// Como's and the Cinque Terre's doormats (and Fly) put Youssef back on the
// world map with no way in: the Milan conductor stays on the platform until
// the Alps and takes him back to wherever the day was left.
async function milanConductorScene(ui, c) {
  if (!f(c, 'c7:como_in')) return trainScene(ui, c, 'como');
  if (f(c, 'c7:como') && !f(c, 'c7:spezia')) return trainScene(ui, c, 'spezia');
  const lake = !f(c, 'c7:como');
  await ui.say(lake ? T.conductor.backComo : T.conductor.backCinque);
  if (await ui.ask(T.conductorAsk, T.conductorChoices) !== 0) return;
  if (lake) {
    const st = COMO_STOPS[ferryAt(c)].land;
    await ui.drive(T.ride.backComo, 'como', st.x, st.y, st.dir, { vehicle: 'train', town: 'lake_como' });
  } else {
    await ui.drive(T.ride.backCinque, 'cinque', CINQUE_START.x, CINQUE_START.y, CINQUE_START.dir, { vehicle: 'train', town: 'la_spezia' });
  }
}
async function trainScene(ui, c, id) {
  const tr = TRAINS[id];
  if (!tr.ready(c)) { await ui.say(T.conductor.notYet); return; }
  await ui.say(T.conductor[tr.line]);
  if (await ui.ask(T.conductorAsk, T.conductorChoices) !== 0) return;
  await tr.go(ui);
  await tr.then(ui, c);
}

// ── Milan ──
// Off the night train: the camera climbs the Duomo's front to the roof line,
// where someone small is waving.
async function milanScene(ui, c) {
  c.setFlag('c7:milan');
  ui.respawn('milan');
  await framed(ui, async () => {
    await hold(ui, 300);
    await look(ui, P.duomoTop.x, P.duomoTop.y, 1500);
    await hold(ui, 400);
    await ui.say(T.duomoIn);
    await hold(ui, 500);
  }, { home: 1200 });
}
async function roofScene(ui, c) {
  if (c.state.map !== 'duomo') await ui.goto('duomo', DUOMO_START.x, DUOMO_START.y, DUOMO_START.dir);
  if (f(c, 'c7:roof')) return;
  const r = await ui.run(DUOMO_RUN, T.roof);
  if (r?.skipped) await ui.goto('duomo', DUOMO_ACE.x, DUOMO_ACE.y + 1, 'up');
  c.setFlag('c7:roof');
  ui.refresh?.();
}
/** Ace's spec for today: the counter to the trip's favourite type. */
export function aceToday(state) {
  let packTypes = [];
  try { packTypes = resolveCarryOn({ state, config }).moves.map((m) => m.type); } catch { /* the default order */ }
  return aceSpec(STORY_FOES.ace_spire, { usage: state.typeUsage || {}, packTypes, moves: ACE_COUNTER_MOVES });
}
async function aceScene(ui, c) {
  if (f(c, 'c7:ace')) { await ui.say(T.aceAfter); return; }
  ui.face?.('c7_ace', dirTo(DUOMO_ACE, c.state.data?.pos || DUOMO_ACE));
  if (!f(c, 'c7:ace_hi')) {
    c.setFlag('c7:ace_hi');
    await framed(ui, async () => {
      await look(ui, DUOMO_ACE.x, DUOMO_ACE.y + 0.5, 600);
      await ui.say(T.aceHello.slice(0, 1));
      await hold(ui, 900); // the joke lands; then the true thing
      await ui.say(T.aceHello.slice(1));
      await hold(ui, 400);
    }, { home: 500 });
  }
  if (await ui.ask(T.aceAsk, T.aceChoices) !== 0) { await ui.say(T.aceLater); return; }
  ui.respawn(DUOMO_REST);
  ui.heal?.({ quiet: true });
  if (await ui.fight('ace_spire', { town: 'milan', spec: aceToday(c.state) }) !== 'won') return;
  await hold(ui, 500);
  await ui.magnet('milan_duomo');
  c.setFlag('c7:ace');
  ui.respawn('milan');
  await ui.say(T.aceAfter);
  await hold(ui, 400);
  await ui.goto('world', P.duomoDoor.x, P.duomoDoor.y, 'down');
}

// ── Lake Como ──
// Lake Como from the pier: the camera drifts out over the water to the first
// villa (where the ferry goes) and comes slowly back.
async function comoScene(ui, c) {
  c.setFlag('c7:como_in');
  c.setFlag('c7:ferry', 0);
  ui.respawn({ map: 'como', ...COMO_STOPS[0].land, town: 'lake_como' });
  await framed(ui, async () => {
    await hold(ui, 400);
    const v = COMO_STOPS[1].villa;
    await look(ui, (v.x + COMO_STOPS[0].land.x) / 2, v.y + 3, 2000);
    await hold(ui, 900);
  }, { home: 1600 });
}
async function captainScene(ui, c) {
  const i = ferryAt(c);
  const stop = COMO_STOPS[i];
  if (stop.photo && !photoTaken(c, stop.id)) { await ui.say(T.captainWait); return; }
  if (i === 0) { await ui.say(T.captain); if (await ui.ask(T.captainAsk, T.captainChoices) !== 0) return; }
  else await ui.say(T.captainNext);
  const n = i + 1;
  const next = COMO_STOPS[n];
  await ui.drive(T.ride.ferry, 'como', next.land.x, next.land.y, next.land.dir, { vehicle: 'boat' });
  c.setFlag('c7:ferry', n);
  ui.refresh?.();
  if (next.villa) await ui.say(T.villaArrive(T.villas[n - 1].name));
}
async function villaPhoto(ui, c, stop) {
  if (photoTaken(c, stop.id)) return;
  await ui.photo(stop.id);
}
async function deckScene(ui, c) {
  if (f(c, 'c7:como')) return;
  await ui.say(T.passenger);
  c.setFlag('c7:deck');
  await ui.say(T.comoDone);
  await ui.magnet('como_ferry_day');
  await ui.drive(T.ride.ferry, 'como', COMO_STOPS[0].land.x, COMO_STOPS[0].land.y, COMO_STOPS[0].land.dir, { vehicle: 'boat' });
  c.setFlag('c7:ferry', 0);
  c.setFlag('c7:como');
}

// ── The Cinque Terre ──
// The Cinque Terre: the camera runs the coast from the first village to the
// fifth (the whole day ahead, every swim), then back to the station.
async function speziaScene(ui, c) {
  c.setFlag('c7:spezia');
  ui.respawn({ map: 'cinque', ...CINQUE_START, town: 'la_spezia' });
  await framed(ui, async () => {
    await hold(ui, 400);
    const last = CINQUE_VILLAGES[CINQUE_VILLAGES.length - 1].keeper;
    await look(ui, last.x, CINQUE_START.y - 2, 3000);
    await hold(ui, 700);
  }, { home: 2200 });
}
async function judgeScene(ui, c) {
  await ui.say(f(c, 'c7:judge') ? T.barJudgeAgain : T.barJudge);
  c.setFlag('c7:judge');
  ui.heal?.({ quiet: true });
}
async function keeperScene(ui, c, i) {
  if (keeperDone(c, i)) return;
  const v = CINQUE_VILLAGES[i];
  ui.respawn(CINQUE_REST(i));
  ui.heal?.({ quiet: true });
  if (await ui.fight(v.foe, { town: 'la_spezia' }) !== 'won') return;
  c.setFlag(`c7:k${i + 1}`);
  ui.refresh?.();
  if (i === CINQUE_VILLAGES.length - 1) {
    await ui.magnet('cinque_terre');
    c.setFlag('c7:cinque');
    await ui.say(T.cinqueTrain);
  }
}

// ── Interlaken, the Jungfraujoch ──
async function alpsScene(ui, c) {
  c.setFlag('c7:alps');
  ui.respawn('interlaken');
}
async function guideScene(ui, c) {
  if (f(c, 'c7:fate')) { await ui.say(T.guideAfter); return; }
  await ui.say(T.guide);
  if (await ui.ask(T.guideAsk, T.guideChoices) !== 0) return;
  await ui.drive(T.ride.cogUp, 'jungfrau', JUNGFRAU_START.x, JUNGFRAU_START.y, JUNGFRAU_START.dir, { vehicle: 'train' });
  c.setFlag('c7:jungfrau');
  ui.respawn({ map: 'jungfrau', ...JUNGFRAU_START, town: 'interlaken' });
  await ui.say(T.iceIn);
}
async function iceScene(ui, c, i) {
  const flag = `c7:ice${i + 1}`;
  if (f(c, flag)) return;
  const spec = iceSpec(i);
  const r = await ui.ice(spec, T.ice);
  if (r?.won) c.setFlag(flag);
}
// The summit: silence first, then the camera finds Fate standing in the snow
// before a word is written.
async function summitScene(ui, c) {
  if (f(c, 'c7:summit')) return;
  c.setFlag('c7:summit');
  ui.respawn(SUMMIT_REST);
  ui.music?.('SILENT'); // only the wind
  try {
    await framed(ui, async () => {
      await hold(ui, 500);
      ui.sound?.('gust');
      await look(ui, JUNGFRAU_FATE.x, JUNGFRAU_FATE.y + 0.5, 1900);
      await hold(ui, 1100);
      await ui.say(T.summit);
      await hold(ui, 500);
    }, { home: 1500 });
  } finally { ui.music?.(null); }
}
/** RIVAL FATE as fought today (three losses: the easier attempt keeps every beat). */
export function fateToday() {
  return fateSpec(STORY_FOES.fate_2027); // the easier attempt is main.js's (easierFoe keeps the beat)
}
// The rematch. In: a step forward, the wind, the shutter (the duel itself —
// ACHILLES SNAP replayed and survived — is the battle's, js/ui/duel.js).
// Out: the two of them a step apart in one frame, the question, a long beat,
// the hood, and Fate walks back into the snow while the line is read.
async function fateScene(ui, c) {
  if (f(c, 'c7:fate')) return;
  if (!f(c, 'c7:summit')) { c.setFlag('c7:summit'); await ui.say(T.summit); }
  // c7:fate_won: the duel is won (and its XP paid) the moment it ends, so a
  // reload during the exchange replays the exchange, never the fight
  if (!f(c, 'c7:fate_won')) {
    toward(ui, c, JUNGFRAU_FATE.x, JUNGFRAU_FATE.y);
    if (await ui.ask(T.fateAsk, T.fateChoices) !== 0) { await ui.say(T.fateLater); return; }
    ui.respawn(SUMMIT_REST);
    ui.heal?.({ quiet: true });
    // the camera stays on Youssef (a loss wakes him at the rest stop with the frame on him)
    ui.letterbox?.(true);
    try {
      await hold(ui, 700);
      ui.sound?.('gust');
      await hold(ui, 600);
    } finally { ui.letterbox?.(false); }
    await fateNoticed(ui, c); // the curiosity layer: only if the summit clock was wound
    if (await ui.fight('fate_2027', { town: 'interlaken', calm: true, spec: fateToday() }) !== 'won') return;
    c.setFlag('c7:fate_won');
  }
  // the protected exchange: nothing else on screen
  ui.quiet?.(true);
  ui.music?.('SILENT');
  ui.letterbox?.(true);
  try {
    // a step apart on the snow, so both of them are in frame for the exchange
    const p = c.state.data?.pos || {};
    const F = JUNGFRAU_FATE;
    const here = c.state.map === 'jungfrau';
    if (here && p.x === F.x && p.y === F.y + 1 && ui.seatArena) {
      // toe to toe after the duel: Youssef takes one step back on the snow and faces Fate
      await ui.seatArena([{ x: F.x, y: F.y + 2 }, { x: F.x, y: F.y + 2 }]);
    } else if (!(here && p.x === F.x && p.y === F.y + 2)) {
      // beside Fate (or further off): walk round to the spot below; a dip only if there is no way
      const walked = here ? await ui.guide?.(F.x, F.y + 2) : false;
      if (!walked) await ui.place?.(F.x, F.y + 2, 'up');
    }
    ui.face?.('player', 'up');
    await look(ui, F.x, F.y + 1, 500);
    await hold(ui, 1100);
    await ui.ask(T.yearLate, T.yearChoices); // either answer: the same reply
    await hold(ui, 700);
    await ui.say(T.rightOnTime);
    await hold(ui, 1100);
    await ui.say(T.hood.slice(0, 1));
    await hold(ui, 300);
    c.setFlag('c7:hood');
    ui.refresh?.(); // the hood comes down
    await hold(ui, 1300);
    await ui.say(T.hood.slice(1));
    await hold(ui, 900);
    const walk = ui.walk?.('c7_fate_hood', ['up', 'up'], { ms: 760, hide: true });
    await ui.say(T.gone.slice(0, 1));
    await walk;
    await hold(ui, 1000); // the empty snow
    await ui.say(T.gone.slice(1));
    c.setFlag('c7:fate');
  } finally {
    ui.letterbox?.(false);
    ui.quiet?.(false);
  }
  await back(ui, 900);
  ui.music?.(null);
  await descend(ui, c);
}

// After the duel: the summit magnet, the cog railway down, Lucerne. Every
// step is safe to run twice (clocksRun and the magnet only happen once), so
// a reload anywhere in here (c7:fate saved, c7:down not yet) replays it.
async function descend(ui, c) {
  await clocksRun(ui, c); // the curiosity layer: only if the summit clock was wound
  await ui.magnet('jungfraujoch', { calm: true });
  ui.refresh?.();
  await ui.say(T.cogDown);
  await ui.drive(T.ride.cogDown, 'world', P.lucerne.x, P.lucerne.y, P.lucerne.dir, { vehicle: 'train', town: 'lucerne' });
  c.setFlag('c7:down');
  ui.respawn('lucerne');
  ui.refresh?.(); // Lucerne's morning light
}

// ── Lucerne ──
async function bridgeOn(ui, c, x) {
  if (f(c, 'c7:lucerne') || c.flag('c7:bridge_on')) return;
  c.setFlag('c7:bridge_on', x <= (P.bridge.x0 + P.bridge.x1) / 2 ? 'w' : 'e');
  ui.pace?.(260);
  await ui.say(T.bridgeOn);
}
async function bridgeEnd(ui, c, side) {
  const from = c.flag('c7:bridge_on');
  if (!from || f(c, 'c7:lucerne')) return;
  ui.pace?.(0);
  if (from === side) { c.setFlag('c7:bridge_on', false); return; } // walked back off the same end
  c.setFlag('c7:bridge_on', false);
  await ui.say(T.bridgeDone);
  await ui.magnet('chapel_bridge');
  c.setFlag('c7:lucerne');
}
async function steamerScene(ui, c) {
  if (!f(c, 'c7:lucerne')) { await ui.say(T.steamerWait); return; }
  await ui.say(T.steamer);
  if (await ui.ask(T.steamerAsk, T.steamerChoices) !== 0) return;
  await ui.drive(T.ride.steamer, 'world', P.lucerne.x, P.lucerne.y, 'down', { vehicle: 'boat' });
  await hold(ui, 500); // the far shore, one breath, then the airport
  await ui.flight('larache', { map: 'world', ...P.larache });
  c.setFlag('c7:larache');
  ui.respawn('larache');
  ui.refresh?.(); // the sky over Rabat clears
  await hold(ui, 600);
  await ui.say(T.larache);
}

// ── Rabat ──
// South of Larache: the road opens; the camera runs ahead down the coast
// where the sandstorm stood, to the clear sky.
async function stormScene(ui, c) {
  if (f(c, 'c7:storm')) return;
  c.setFlag('c7:storm');
  const p = c.state.data?.pos || P.storyteller;
  await framed(ui, async () => {
    await look(ui, p.x, p.y + 5, 1500);
    await hold(ui, 500);
    await ui.say(T.storm);
  }, { home: 1100 });
}
async function storytellerScene(ui, c) {
  if (f(c, 'c7:story')) { await ui.say(T.storytellerAgain); return; }
  toward(ui, c, P.storyteller.x, P.storyteller.y);
  await hold(ui, 500);
  await ui.say(T.storyteller.slice(0, 1));
  await hold(ui, 700);
  await ui.say(T.storyteller.slice(1));
  c.setFlag('c7:story');
}
// The last magnet: the camera tilts up the unfinished tower in the late sun
// and comes back down to the magnet on the pavement.
async function magnetScene(ui, c) {
  if (f(c, 'c7:rabat')) return;
  if (!c.state.has?.('rabat')) {
    await framed(ui, async () => {
      await look(ui, P.tower.x, P.tower.y, 1700);
      await hold(ui, 900);
      await look(ui, P.magnet.x, P.magnet.y, 1200);
      await hold(ui, 300);
      await ui.say(T.magnet);
    }, { home: 700 });
  } else await ui.say(T.magnet);
  await ui.magnet('hassan_tower');
  ui.refresh?.(); // the magnet leaves the pavement
  await ui.say(T.magnetDone);
  ui.quiet?.(true); // from the last shot on, nothing pops up: the Epilogue's bench follows (it lifts the quiet at the very end)
  ui.music?.('SILENT'); // music: fade to zero at the framing; the shutter alone hands over to the bench
  await hold(ui, 700);
  await ui.photo('photo_rabat', { calm: true });
  c.setFlag('c7:rabat'); // the last step: the Epilogue takes over (the bench)
}

const villaTrigger = (stop) => ({
  id: `c7_${stop.id}`, map: 'como', x0: stop.photo.x, y0: stop.photo.y, x1: stop.photo.x, y1: stop.photo.y,
  when: (c) => inCh7(c) && !photoTaken(c, stop.id), run: (c) => play(c, (ui) => villaPhoto(ui, c, stop)),
});
const iceTrigger = (i) => {
  const r = iceRoom(i);
  return {
    id: `c7_ice${i + 1}`, map: 'jungfrau', x0: r.entryAt.x, y0: r.entryAt.y, x1: r.entryAt.x, y1: r.entryAt.y,
    when: (c) => inCh7(c) && !f(c, `c7:ice${i + 1}`), run: (c) => play(c, (ui) => iceScene(ui, c, i)),
  };
};

/** The tracker's next thing, map by map. */
function next(c) {
  const map = c.state.map;
  if (!f(c, 'c7:platform')) return { text: S.platform, target: at(P.dee.x, P.dee.y) };
  if (!f(c, 'c7:gm')) {
    if (map === 'sacrecoeur') return { text: f(c, 'c7:top') ? S.gm : S.sacre, target: at(SACRE_TOP.x, SACRE_TOP.y, 'sacrecoeur') };
    return { text: S.sacre, target: at(295, 37) };
  }
  if (!f(c, 'c7:milan')) return { text: S.milan, target: at(P.parisConductor.x, P.parisConductor.y + 1) };
  if (!f(c, 'c7:ace')) {
    if (map === 'duomo') return { text: f(c, 'c7:roof') ? S.ace : S.duomo, target: f(c, 'c7:roof') ? at(DUOMO_ACE.x, DUOMO_ACE.y + 1, 'duomo') : at(DUOMO_GOAL.x0 + 2, DUOMO_GOAL.y0, 'duomo') };
    return { text: S.duomo, target: at(P.duomoDoor.x, P.duomoDoor.y) };
  }
  if (!f(c, 'c7:como_in')) return { text: S.como, target: at(P.milanConductor.x - 1, P.milanConductor.y) };
  if (!f(c, 'c7:como')) {
    const i = ferryAt(c), stop = COMO_STOPS[i];
    if (map !== 'como') return { text: S.ferry, target: at(P.milanConductor.x - 1, P.milanConductor.y) };
    if (stop.passenger) return { text: L.deck, target: at(stop.passenger.x - 1, stop.passenger.y, 'como') };
    if (stop.photo && !photoTaken(c, stop.id)) return { text: L.villa(T.villas[i - 1].name), target: at(stop.photo.x, stop.photo.y, 'como') };
    return { text: i === 0 ? S.ferry : L.backToFerry, target: at(stop.captain.x, stop.captain.y + (i === 0 ? 1 : 0), 'como') };
  }
  if (!f(c, 'c7:spezia')) return { text: S.spezia, target: map === 'como' ? at(17, 13, 'como') : at(P.milanConductor.x - 1, P.milanConductor.y) };
  if (!f(c, 'c7:cinque')) {
    if (map !== 'cinque') return { text: S.villages, target: at(P.milanConductor.x - 1, P.milanConductor.y) };
    const k = CINQUE_VILLAGES.findIndex((_, i) => !keeperDone(c, i));
    if (k < 0) return { text: S.alps, target: at(CINQUE_CONDUCTOR.x, CINQUE_CONDUCTOR.y + 1, 'cinque') }; // all five: the magnet, then the train
    const v = CINQUE_VILLAGES[k];
    return { text: L.keeper(v.name), target: at(v.keeper.x, v.keeper.y, 'cinque') };
  }
  if (!f(c, 'c7:alps')) return { text: S.alps, target: map === 'cinque' ? at(CINQUE_CONDUCTOR.x, CINQUE_CONDUCTOR.y + 1, 'cinque') : at(P.milanConductor.x - 1, P.milanConductor.y) };
  if (!f(c, 'c7:fate')) {
    if (map !== 'jungfrau') return { text: S.guide, target: at(P.guide.x + 1, P.guide.y) };
    if (!f(c, 'c7:ice1')) return { text: S.ice, target: at(iceRoom(0).exitAt.x, iceRoom(0).exitAt.y, 'jungfrau') };
    if (!f(c, 'c7:ice2')) return { text: S.ice, target: at(iceRoom(1).exitAt.x, iceRoom(1).exitAt.y, 'jungfrau') };
    return { text: S.fate, target: at(JUNGFRAU_FATE.x, JUNGFRAU_FATE.y + 1, 'jungfrau') };
  }
  if (!f(c, 'c7:lucerne')) return { text: S.bridge, target: at(c.flag('c7:bridge_on') === 'e' ? P.bridgeW.x : P.bridgeE.x, P.bridgeE.y) };
  if (!f(c, 'c7:larache')) return { text: S.steamer, target: at(P.steamer.x - 1, P.steamer.y) };
  if (!f(c, 'c7:rabat_in')) return { text: S.south, target: at(253, 196) };
  if (!f(c, 'c7:story')) return { text: L.storyteller, target: at(P.storyteller.x, P.storyteller.y + 1) };
  return { text: S.tower, target: at(P.magnet.x - 1, P.magnet.y) };
}

export default {
  id: 'ch7',
  opens: ['alps', 'france', 'morocco'],

  steps: [
    { id: 'platform', label: S.platform, target: at(P.dee.x, P.dee.y), done: (c) => f(c, 'c7:platform') },
    { id: 'sacre', label: S.sacre, target: at(295, 37), done: (c) => f(c, 'c7:top') || f(c, 'c7:gm') },
    { id: 'gm', label: S.gm, target: at(SACRE_TOP.x, SACRE_TOP.y, 'sacrecoeur'), done: (c) => f(c, 'c7:gm') },
    { id: 'milan', label: S.milan, target: at(P.parisConductor.x, P.parisConductor.y + 1), done: (c) => f(c, 'c7:milan') },
    { id: 'duomo', label: S.duomo, target: at(P.duomoDoor.x, P.duomoDoor.y), done: (c) => f(c, 'c7:roof') },
    { id: 'ace', label: S.ace, target: at(DUOMO_ACE.x, DUOMO_ACE.y + 1, 'duomo'), done: (c) => f(c, 'c7:ace') },
    { id: 'ferry', label: S.ferry, target: null, done: (c) => f(c, 'c7:como') },
    { id: 'villages', label: S.villages, target: null, done: (c) => f(c, 'c7:cinque') },
    { id: 'alps', label: S.alps, target: null, done: (c) => f(c, 'c7:alps') },
    { id: 'ice', label: S.ice, target: null, done: (c) => f(c, 'c7:ice2') },
    { id: 'fate', label: S.fate, target: at(JUNGFRAU_FATE.x, JUNGFRAU_FATE.y + 1, 'jungfrau'), done: (c) => f(c, 'c7:fate') },
    { id: 'bridge', label: S.bridge, target: at(P.bridgeE.x, P.bridgeE.y), done: (c) => f(c, 'c7:lucerne') },
    { id: 'south', label: S.south, target: at(253, 196), done: (c) => f(c, 'c7:rabat_in') },
    { id: 'tower', label: S.tower, target: at(P.magnet.x - 1, P.magnet.y), done: (c) => f(c, 'c7:rabat') },
  ],

  tracker(c) { return inCh7(c) ? next(c) : null; },

  actors: [
    // Ottawa: the redeemed trio, working baggage
    { id: 'c7_dee', map: 'world', ...P.dee, look: 'dee', name: 'DEE', when: (c) => inCh7(c) && !f(c, 'c7:platform') },
    { id: 'c7_lay', map: 'world', ...P.lay, look: 'lay', name: 'LAY', when: (c) => inCh7(c) && !f(c, 'c7:platform') },
    { id: 'c7_goose', map: 'world', ...P.goose, look: 'goose', name: 'CARRY-ON', when: (c) => inCh7(c) && !f(c, 'c7:platform') },
    // Sacré-Cœur
    ...SACRE_LANDINGS.filter((l) => l.traveller).map((l) => ({ id: l.traveller.id, map: 'sacrecoeur', x: l.traveller.x, y: l.traveller.y, dir: l.traveller.dir, look: l.traveller.look, name: l.traveller.id === 'c7_painter' ? 'PAINTER' : 'BUSKER', when: inCh7 })),
    { id: 'c7_gm', map: 'sacrecoeur', ...SACRE_GM, look: 'barista', name: 'LE GRAND MAÎTRE', when: inCh7 },
    // the trains
    { id: 'c7_conductor_paris', map: 'world', ...P.parisConductor, look: 'worker', name: 'CONDUCTOR', when: (c) => inCh7(c) && f(c, 'c7:gm') && !f(c, 'c7:milan') },
    { id: 'c7_conductor_milan', map: 'world', ...P.milanConductor, look: 'worker', name: 'CONDUCTOR', when: (c) => inCh7(c) && f(c, 'c7:ace') && !f(c, 'c7:alps') },
    { id: 'c7_conductor_como', map: 'como', x: 17, y: 14, dir: 'up', look: 'worker', name: 'CONDUCTOR', when: (c) => inCh7(c) && f(c, 'c7:como') && !f(c, 'c7:spezia') },
    { id: 'c7_conductor_cinque', map: 'cinque', ...CINQUE_CONDUCTOR, look: 'worker', name: 'CONDUCTOR', when: (c) => inCh7(c) && !f(c, 'c7:alps') },
    // Milan: Ace under the Madonnina
    { id: 'c7_ace', map: 'duomo', ...DUOMO_ACE, look: 'duelist_ace', name: 'TOWER ACE', when: (c) => inCh7(c) && !f(c, 'c7:ace') },
    // Lake Como: the captain at the current stop, the passenger on deck
    ...COMO_STOPS.filter((s) => s.captain).map((s, i) => ({ id: `c7_captain${i}`, map: 'como', ...s.captain, look: 'captain', name: 'CAPTAIN', when: (c) => inCh7(c) && !f(c, 'c7:como') && ferryAt(c) === i })),
    { id: 'c7_passenger', map: 'como', ...COMO_STOPS[4].passenger, look: 'backpacker', name: 'PASSENGER', when: (c) => inCh7(c) && !f(c, 'c7:como') },
    // the Cinque Terre
    { id: 'c7_judge', map: 'cinque', ...CINQUE_JUDGE, look: 'bar_judge', name: 'BAR JUDGE', when: inCh7 },
    ...CINQUE_VILLAGES.map((v, i) => ({ id: `c7_keeper${i + 1}`, map: 'cinque', ...v.keeper, look: v.look, name: v.name, when: (c) => inCh7(c) && !keeperDone(c, i) })),
    // the Jungfraujoch: the guide at the station, Fate at the top (still)
    { id: 'c7_guide_top', map: 'jungfrau', ...JUNGFRAU_GUIDE, look: 'alpine', name: 'MOUNTAIN GUIDE', when: inCh7 },
    { id: 'c7_fate', map: 'jungfrau', ...JUNGFRAU_FATE, look: 'fate', name: 'RIVAL FATE', still: true, when: (c) => inCh7(c) && !f(c, 'c7:hood') },
    { id: 'c7_fate_hood', map: 'jungfrau', ...JUNGFRAU_FATE, look: 'fate_unhooded', name: 'YOUSSEF', still: true, when: (c) => inCh7(c) && f(c, 'c7:hood') && !f(c, 'c7:fate') },
    // Lucerne: the steamer captain at the far end of the bridge
    { id: 'c7_steamer', map: 'world', ...P.steamer, look: 'captain', name: 'CAPTAIN', when: (c) => inCh7(c) && f(c, 'c7:down') && !f(c, 'c7:larache') },
    // Rabat: the last cyan magnet at the foot of the tower
    { id: 'c7_magnet', map: 'world', ...P.magnet, look: 'magnet_cyan', name: 'RABAT', still: true, when: (c) => inCh7(c) && f(c, 'c7:larache') && !f(c, 'c7:rabat') && !c.state.has?.('rabat') },
  ],

  areas: [
    ...SACRE_FLIGHTS.map((_, i) => sacreArea(i + 1)),
    { id: 'c7_duomo', map: 'duomo', x0: 0, y0: 0, x1: 18, y1: 16, atmosphere: 'duomo_noon', when: inCh7 },
    { id: 'c7_como', map: 'como', x0: 0, y0: 0, x1: 25, y1: 15, atmosphere: 'como_calm', when: inCh7 },
    { id: 'c7_cinque', map: 'cinque', x0: 0, y0: 0, x1: 43, y1: 13, atmosphere: 'cinque_noon', when: inCh7 },
    { id: 'c7_jungfrau_still', map: 'jungfrau', ...JUNGFRAU_SUMMIT, atmosphere: 'jungfrau_still', when: inCh7 },
    { id: 'c7_jungfrau', map: 'jungfrau', x0: 0, y0: 4, x1: 16, y1: 28, atmosphere: 'jungfrau_snow', when: inCh7 },
    { id: 'c7_lucerne', map: 'world', x0: 318, y0: 38, x1: 346, y1: 56, atmosphere: 'lucerne_morning', when: (c) => inCh7(c) && f(c, 'c7:down') },
    { id: 'c7_rabat', map: 'world', x0: 240, y0: 186, x1: 270, y1: 207, atmosphere: 'rabat_clear', when: (c) => inCh7(c) && f(c, 'c7:larache') },
  ],

  triggers: [
    // the sandstorm holds until the flight south (then it's gone: one line)
    sandstormTrigger('c7_sandstorm', (c) => inCh7(c) && !f(c, 'c7:larache')),
    { id: 'c7_storm_gone', map: 'world', ...P.storm, when: (c) => inCh7(c) && f(c, 'c7:larache') && !f(c, 'c7:storm'), run: (c) => play(c, (ui) => stormScene(ui, c)) },
    // Paris: the path north of the plaza climbs to Montmartre
    { id: 'c7_montmartre', map: 'world', ...P.parisSteps, when: (c) => inCh7(c) && f(c, 'c7:paris') && !f(c, 'c7:gm'), run: (c) => play(c, (ui) => stepsIn(ui, c)) },
    // the top of the steps
    { id: 'c7_top', map: 'sacrecoeur', x0: 1, y0: 4, x1: 13, y1: 6, when: (c) => inCh7(c) && !f(c, 'c7:top'), run: (c) => play(c, (ui) => topScene(ui, c)) },
    // the three villa postcards
    ...COMO_STOPS.filter((s) => s.photo).map(villaTrigger),
    // the ice fields and the summit
    ...ICE_ROOMS.map((_, i) => iceTrigger(i)),
    { id: 'c7_summit', map: 'jungfrau', ...JUNGFRAU_SUMMIT, when: (c) => inCh7(c) && !f(c, 'c7:summit'), run: (c) => play(c, (ui) => summitScene(ui, c)) },
    // the Chapel Bridge, end to end
    { id: 'c7_bridge', map: 'world', ...P.bridge, when: (c) => inCh7(c) && f(c, 'c7:down') && !f(c, 'c7:lucerne') && !c.flag('c7:bridge_on'),
      run: (c) => play(c, (ui) => bridgeOn(ui, c, c.state.data.pos?.x ?? P.bridge.x0)) },
    { id: 'c7_bridge_w', map: 'world', x0: P.bridgeW.x, y0: P.bridgeW.y, x1: P.bridgeW.x, y1: P.bridgeW.y, when: (c) => inCh7(c) && !!c.flag('c7:bridge_on'), run: (c) => play(c, (ui) => bridgeEnd(ui, c, 'w')) },
    { id: 'c7_bridge_e', map: 'world', x0: P.bridgeE.x, y0: P.bridgeE.y, x1: P.bridgeE.x, y1: P.bridgeE.y, when: (c) => inCh7(c) && !!c.flag('c7:bridge_on'), run: (c) => play(c, (ui) => bridgeEnd(ui, c, 'e')) },
  ],

  // Chapter 6's rebooking hands straight over (the terminal, Summer 2027)
  onStart: (c) => play(c, startScene),

  // A reload: an end-of-Phase-4b save starts the chapter at the terminal;
  // on the roof the run starts again from the stair; on the ice, from the
  // room's edge; a slow bridge walk starts again from its end
  onResume(c) {
    if (!inCh7(c)) return null;
    if (!f(c, 'c7:start')) return play(c, startScene);
    if (!f(c, 'c7:platform')) return play(c, platformScene);
    if (!f(c, 'c7:paris')) return play(c, parisScene);
    // Fate beaten on the summit, the way down never finished (a reload in the
    // magnet card or the ride): the descent plays again, Lucerne at its end
    if (f(c, 'c7:fate') && !f(c, 'c7:down')) return play(c, (ui) => descend(ui, c));
    const map = c.state.map;
    // A ride lands Youssef (and a pagehide saves where) before the scene sets
    // what the arrival means: standing on a ride's landing tile without it,
    // the arrival is finished — otherwise the conductor behind him says "not
    // yet" and the one ahead never appears
    const pos = c.state.data?.pos || {};
    // the saved tile (c.savedAt), not the live one: the world runs a beat before this
    const was = c.savedAt || { map, ...pos };
    // (and still on that map: a doormat stepped in the boot beat leaves the arrival unset)
    const landed = (d) => map === d.map && was.map === d.map && was.x === d.x && was.y === d.y;
    for (const tr of Object.values(TRAINS)) if (tr.ready(c) && landed(tr.dest())) return play(c, (ui) => tr.then(ui, c));
    if (map === 'jungfrau' && f(c, 'c7:alps') && !f(c, 'c7:jungfrau')) {
      return play(c, async (ui) => { c.setFlag('c7:jungfrau'); ui.respawn({ map: 'jungfrau', ...JUNGFRAU_START, town: 'interlaken' }); });
    }
    if (map === 'como' && f(c, 'c7:como_in') && !f(c, 'c7:como')) {
      // the passenger's last word heard, the ferry back never docked
      if (f(c, 'c7:deck')) {
        return play(c, async (ui) => {
          await ui.magnet('como_ferry_day'); // a no-op if the card was already taken
          const pier = COMO_STOPS[0].land;
          if (!landed({ map: 'como', ...pier })) await ui.goto('como', pier.x, pier.y, pier.dir);
          c.setFlag('c7:ferry', 0);
          c.setFlag('c7:como');
        });
      }
      // a ferry hop landed at a villa, the stop never written: the captain there waits
      const k = COMO_STOPS.findIndex((st) => landed({ map: 'como', ...st.land }));
      if (k > ferryAt(c)) { c.setFlag('c7:ferry', k); return play(c, async (ui) => { ui.refresh?.(); }); }
    }
    // the fifth keeper beaten, the CINQUE TERRE magnet never taken (a reload in its card)
    if (keepersDone(c) && !f(c, 'c7:cinque')) {
      return play(c, async (ui) => { await ui.magnet('cinque_terre'); c.setFlag('c7:cinque'); await ui.say(T.cinqueTrain); });
    }
    if (map === 'duomo' && !f(c, 'c7:roof')) return play(c, async (ui) => { await ui.goto('duomo', DUOMO_START.x, DUOMO_START.y, DUOMO_START.dir); await roofScene(ui, c); });
    if (map === 'jungfrau') {
      for (let i = 0; i < ICE_ROOMS.length; i++) {
        const b = iceRoom(i).bounds;
        if (!f(c, `c7:ice${i + 1}`) && pos.x >= b.x0 && pos.x <= b.x1 && pos.y >= b.y0 && pos.y <= b.y1) {
          return play(c, async (ui) => { const e = iceRoom(i).entryAt; await ui.goto('jungfrau', e.x, e.y, e.dir); await iceScene(ui, c, i); });
        }
      }
      // won, but the exchange never finished (a reload mid-scene): it plays again
      // from the question, without the duel (c7:fate_won)
      if (f(c, 'c7:hood') && !f(c, 'c7:fate')) { c.setFlag('c7:hood', false); }
      // (the actors refreshed first: the boot spawned the unhooded Fate if c7:hood was saved)
      if (f(c, 'c7:fate_won') && !f(c, 'c7:fate')) return play(c, async (ui) => { ui.refresh?.(); await fateScene(ui, c); });
    }
    if (c.flag('c7:bridge_on')) { c.setFlag('c7:bridge_on', false); return play(c, async (ui) => ui.pace?.(0)); }
    // the RABAT magnet taken but the last photo never shot (a reload mid-scene): finish it
    if (c.state.has?.('rabat') && f(c, 'c7:larache') && !f(c, 'c7:rabat')) return play(c, magnetScene);
    return null;
  },

  hooks: {
    actor(c, a) {
      if (!inCh7(c)) return false;
      switch (a.id) {
        case 'c7_dee': case 'c7_lay': case 'c7_goose': return play(c, platformScene);
        case 'c7_painter': return play(c, (ui) => travellerScene(ui, c, SACRE_LANDINGS[0]));
        case 'c7_busker': return play(c, (ui) => travellerScene(ui, c, SACRE_LANDINGS[2]));
        case 'c7_gm': return play(c, gmScene);
        case 'c7_conductor_paris': return play(c, (ui) => trainScene(ui, c, 'milan'));
        case 'c7_conductor_milan': return play(c, (ui) => milanConductorScene(ui, c));
        case 'c7_conductor_como': return play(c, (ui) => trainScene(ui, c, 'spezia'));
        case 'c7_conductor_cinque': return play(c, (ui) => (keepersDone(c) ? trainScene(ui, c, 'alps') : ui.say(T.conductor.notYet)));
        case 'c7_ace': return f(c, 'c7:roof') ? play(c, aceScene) : play(c, (ui) => ui.say(T.aceLater));
        case 'c7_passenger': return ferryAt(c) === 4 ? play(c, deckScene) : play(c, (ui) => ui.say(T.passenger));
        case 'c7_judge': return play(c, judgeScene);
        case 'c7_guide_top': return play(c, (ui) => ui.say(f(c, 'c7:fate') ? T.guideAfter : T.iceIn));
        case 'c7_fate': return play(c, fateScene);
        case 'c7_fate_hood': return play(c, fateScene);
        case 'c7_steamer': return play(c, steamerScene);
        case 'c7_magnet': return play(c, magnetScene);
        default: break;
      }
      if (/^c7_captain\d$/.test(a.id)) return play(c, captainScene);
      const k = /^c7_keeper(\d)$/.exec(a.id);
      if (k) return play(c, (ui) => keeperScene(ui, c, Number(k[1]) - 1));
      return false;
    },
    prop(c, ref) {
      if (!inCh7(c)) return false;
      if (ref.id === 'c7_bench2' || ref.id === 'c7_bench4') return play(c, (ui) => benchScene(ui, c, ref.id.slice(3)));
      if (ref.id === 'c7_cafe') return play(c, gmScene);
      return false;
    },
    building(c, b) {
      if (!inCh7(c)) return false;
      if (b.name === 'Duomo' && f(c, 'c7:milan') && !f(c, 'c7:ace')) return play(c, roofScene);
      if (b.action === 'terminal' && !f(c, 'c7:platform')) return play(c, platformScene);
      return false;
    },
    door(c, ref) {
      if (!inCh7(c)) return false;
      // the duomo's stair down mid-run is the run's own start tile; nothing else to stop
      return false;
    },
    npc(c, npc) {
      if (!inCh7(c)) return false;
      if (npc.id === 'alpine' && f(c, 'c7:alps') && !f(c, 'c7:fate')) return play(c, guideScene);
      if (npc.id === 'rabat_storyteller' && f(c, 'c7:larache')) return play(c, storytellerScene);
      return false;
    },
    enterTown(c, town) {
      if (!inCh7(c)) return false;
      if (town.id === 'rabat' && f(c, 'c7:larache') && !f(c, 'c7:rabat_in')) { c.setFlag('c7:rabat_in'); c.story.poll(); }
      return false;
    },
  },
};
