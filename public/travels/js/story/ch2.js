// ═══════════════════════════════════════════════
// CHAPTER 2 · THE ATLANTIC ROAD — chapter logic.
// Text: data/story/ch2.js
//
// The car (Ottawa driveway: "Track four stays") → Montréal: warm
// bagels over the three Lachine Canal bridges (a timed run on the
// map) → Québec City: the gate tout, three Lower Town doors, three
// phrases (minigame) → the Maritime Road: lying detour signs (the
// detour minigame) → Moncton: Magnetic Hill (inverted controls, the
// Magnetist, POLARITY FLIP, Dowse) → Aya's kettle → Hopewell: the
// Wreckers' tide cave, Dee & Lay, then the Fundy tide races you back
// up the seabed (timed terrain) → Halifax in fog: the noon gun, the
// lighthouse beam, Old Lantern → the Gale Captain → the first wave →
// the snack stop and the drive home (hand-off to the Empty Fridge).
//
// Reusable systems used here: js/game/setpiece.js + terrain.js (ui.run),
// js/game/visibility.js (module `areas` + ui.beam).
// ═══════════════════════════════════════════════

import { CH2_TEXT as T, CH2_STEPS as S, CH2_LABELS as L } from '../../data/story/ch2.js';
import { play, at, count } from './kit.js';
import { isHillGravel, HILL_ENTRY } from '../game/maps/magnetic_hill.js';
import { CAVE_RUN_START, CAVE_GOAL } from '../game/maps/tide_cave.js';

// ── Where everything stands (world tiles unless noted) ──
export const CH2_SPOTS = {
  driveway: { crew: { x: 135, y: 72 }, car: { x: 134, y: 72 }, stand: { x: 135, y: 73 } },
  montreal: { arrive: { x: 177, y: 80 }, crew: { x: 183, y: 74 }, baker: { x: 173, y: 82 } },
  bagels: {
    start: { x: 172, y: 83, dir: 'up' },
    bridges: [{ x: 172, y: 78 }, { x: 176, y: 78 }, { x: 180, y: 78 }],
    goal: { x0: 181, y0: 73, x1: 184, y1: 76 },
    timeMs: 5500,
  },
  quebec: {
    tout: { x: 191, y: 45 }, local: { x: 188, y: 47 }, inside: { x: 191, y: 43 }, outside: { x: 191, y: 47 },
    lower: { x0: 185, y0: 46, x1: 197, y1: 47 }, walls: { x0: 185, y0: 31, x1: 197, y1: 44 },
    doors: { 1: { x: 186, y: 47 }, 2: { x: 189, y: 47 }, 3: { x: 193, y: 47 } },
  },
  road: { band: { x0: 176, y0: 90, x1: 230, y1: 93 }, back: { x: 185, y: 85 }, moncton: { x: 203, y: 101 } },
  moncton: { hill: { x: 203, y: 107 }, aya: { x: 207, y: 109 }, stairs: { x: 194, y: 129 } },
  hill: { magnetist: { x: 6, y: 1 }, top: { x0: 1, y0: 1, x1: 11, y1: 2 } },
  cave: { dee: { x: 6, y: 20 }, lay: { x: 8, y: 20 }, goose: { x: 7, y: 21 }, fight: { x0: 2, y0: 17, x1: 12, y1: 21 } },
  halifax: {
    area: { x0: 196, y0: 138, x1: 228, y1: 160 },
    lamp: { x: 213, y: 150 }, lighthouse: { x: 212, y: 151 }, falseLight: { x: 216, y: 155 },
    figure: { x: 222, y: 146 }, cone: { x: 216, y: 146 }, gale: { x: 212, y: 148 }, beach: { x: 208, y: 154 },
  },
  home: { x: 135, y: 73 },
};
const P = CH2_SPOTS;
export const STOLEN_BY_COLLECTOR = ['vancouver', 'nanaimo', 'tofino', 'montreal', 'quebec_city', 'moncton', 'halifax'];

const inCh2 = (c) => c.story.currentId === 'ch2';
const f = (c, k) => !!c.flag(k);
const DOORS = ['c2:door1', 'c2:door2', 'c2:door3'];

// ── Set-piece specs (plain data: the Node driver plays the same ones) ──
export const BAGELS_RUN = {
  id: 'bagels', map: 'world', start: P.bagels.start, timeMs: P.bagels.timeMs,
  checkpoints: P.bagels.bridges, goal: P.bagels.goal,
};
export const TIDE_RUN = {
  id: 'tide', map: 'tide_cave', start: CAVE_RUN_START, goal: CAVE_GOAL,
  terrain: { kind: 'sweep', axis: 'y', from: 21, to: 3, delayMs: 1500, stepMs: 400, tile: 'water' },
};
export const HALIFAX_FOG = {
  mode: 'fog', density: 0.86, sight: 2.5,
  lights: [
    { id: 'lighthouse', kind: 'beam', x: P.halifax.lamp.x, y: P.halifax.lamp.y, angle: 0, spread: 0.42, length: 11, spin: 0.7 },
    { id: 'false_light', kind: 'point', x: P.halifax.falseLight.x, y: P.halifax.falseLight.y, r: 1.4, glow: true, color: '#ffb050' },
  ],
  pulses: [{ id: 'noon_gun', periodMs: 16000, offsetMs: 7000, durMs: 2600, clear: 0.92 }],
};
export const BEAM = {
  light: { id: 'lighthouse', kind: 'beam', x: P.halifax.lamp.x, y: P.halifax.lamp.y, angle: Math.PI, spread: 0.32, length: 13 },
  spots: [
    { id: 'lantern', ...P.halifax.falseLight },
    { id: 'cone', ...P.halifax.cone },
    { id: 'figure', ...P.halifax.figure, figure: true },
  ],
  timeMs: 30000,
  focus: { x: 217, y: 150 },
};

// ── Camera grammar (Chapters 2–4 and their interludes share it) ──
// Every first-time beat is staged in the world, never on a card: the bars
// come in, the camera glides to what matters and holds a breath before the
// line, people walk in and turn to whoever is talking, and the camera is
// home and the bars gone before a duel, a minigame or a set piece starts.
// Repeat visits ("again", "done", "early") stay one plain line.

/** Where Youssef stands (the saved position the engine keeps current). */
export const here = (c) => c.state?.data?.pos || {};
/** The way from a to b, for ui.face. */
export function toward(a, b) {
  const dx = (b?.x ?? 0) - (a?.x ?? 0), dy = (b?.y ?? 0) - (a?.y ?? 0);
  if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? 'right' : 'left';
  return dy < 0 ? 'up' : 'down';
}
/** Glide the camera to tile (x, y), then hold a breath there. */
export async function lookAt(ui, x, y, { ms = 900, hold = 350 } = {}) {
  await ui.pan(x, y, { ms });
  if (hold) await ui.wait(hold);
}
/** A framed beat: the bars in, fn, then the camera home and the bars out (always). */
export async function framed(ui, fn, { home = 650 } = {}) {
  ui.letterbox(true);
  try { return await fn(); } finally { await ui.panBack({ ms: home }); ui.letterbox(false); }
}
/** A blink: the frame shuts for a beat while fn changes the world (a figure there, then not). */
export async function blink(ui, fn, { shut = 110, open = 280 } = {}) {
  await ui.fade(shut);
  try { await fn(); await ui.wait(90); } finally { await ui.unfade(open); }
}
/**
 * Youssef walks a few tiles in a cutscene (each tile next to the last). The
 * runtime's own guide when it has one; else the Arena's two-tile glide
 * (main.js seatArena, which ends facing up), then `dir`. Headless: nothing.
 */
export async function stroll(ui, tiles, dir = null, { pause = 0 } = {}) {
  if (typeof ui.guide === 'function') for (const t of tiles) await ui.guide?.(t.x, t.y);
  else if (typeof ui.seatArena === 'function') {
    for (let i = 0; i < tiles.length; i += 2) {
      if (i && pause) await ui.wait(pause); // a hesitant walk: two steps, a stop
      await ui.seatArena([tiles[i + 1] || tiles[i], tiles[i]]);
    }
  }
  if (dir) ui.face('player', dir);
}

// ── Beats ──
async function departScene(ui, c) {
  ui.toast('🚗', T.carIntro[0]);
  await ui.goto('world', P.driveway.stand.x, P.driveway.stand.y, 'up');
  let v = 0;
  await framed(ui, async () => {
    // the car first, then the crew turning round from the boot
    await lookAt(ui, P.driveway.car.x, P.driveway.car.y, { ms: 800, hold: 300 });
    await ui.say(T.carIntro);
    ui.face('c2_crew', 'down');
    await ui.wait(250);
    v = await ui.ask(T.vote, T.voteChoices);
    await ui.say(v === 0 ? T.voteSkip : T.voteKeep);
    // the crew piles in; the engine turns over
    await ui.walk('c2_crew', ['left'], { hide: true });
    ui.sound('horn');
    await ui.wait(350);
  });
  await ui.drive(T.drive, 'world', P.montreal.arrive.x, P.montreal.arrive.y, 'up');
  // flagged as soon as the car lands, so a reload in Montréal never sends you back to the driveway
  c.setFlag('c2:depart');
  ui.respawn('montreal');
  await ui.banner('ch2');
  await framed(ui, async () => {
    // the canal and its three bridges, then the bakery the crew is pointing at
    await lookAt(ui, P.bagels.bridges[1].x, P.bagels.bridges[1].y, { ms: 1100, hold: 400 });
    await ui.say(T.arriveMontreal.slice(0, 1));
    await lookAt(ui, P.montreal.baker.x, P.montreal.baker.y, { ms: 800, hold: 250 });
    await ui.say(T.arriveMontreal.slice(1));
  });
}

async function bagelsScene(ui, c) {
  if (!f(c, 'c2:baker')) {
    await ui.say(T.baker);
    await framed(ui, async () => {
      // the route: three bridges over the Lachine Canal, the crew on the far bank
      for (const b of P.bagels.bridges) await lookAt(ui, b.x, b.y, { ms: 520, hold: 120 });
      await lookAt(ui, P.montreal.crew.x, P.montreal.crew.y, { ms: 700, hold: 200 });
      await ui.say(T.bagelsRule);
    });
    c.setFlag('c2:baker');
  } else if (await ui.ask(T.bagelsAgain, T.bagelsChoices) !== 0) return;
  const r = await ui.run(BAGELS_RUN, T.bagelsRun);
  if (!r?.won) return;
  await ui.say(T.bagelsWon);
  await ui.magnet('montreal_bagels');
  ui.face('c2_crew_mtl', toward(P.montreal.crew, here(c)));
  await ui.wait(250);
  await ui.say(T.crewBagels.slice(0, 2));
  // the crew heads for the car with the bag; Québec is up the river
  const off = ui.walk('c2_crew_mtl', ['up', 'up', 'up'], { hide: true });
  await ui.say(T.crewBagels.slice(2));
  await off;
  c.setFlag('c2:bagels');
}

async function lowerTownScene(ui, c) {
  await framed(ui, async () => {
    // the rampart gate, its self-appointed keeper, then the local who knows better
    await lookAt(ui, P.quebec.tout.x, P.quebec.tout.y - 1, { ms: 900, hold: 300 });
    await ui.say(T.tout);
    await lookAt(ui, P.quebec.local.x, P.quebec.local.y, { ms: 600, hold: 150 });
    ui.face('c2_local', toward(P.quebec.local, here(c)));
    await ui.say(T.local);
    // the three doors along the Lower Town
    for (const k of [1, 2, 3]) await lookAt(ui, P.quebec.doors[k].x, P.quebec.doors[k].y, { ms: 480, hold: 120 });
  });
  c.setFlag('c2:local');
}

async function knock(ui, c, n) {
  const k = `c2:door${n}`;
  if (f(c, k)) { await ui.say(T.doorAgain); return; }
  // two knocks, a beat, the latch
  ui.sound('bump');
  await ui.wait(220);
  ui.sound('bump');
  await ui.wait(520);
  await ui.say(T[`door${n}`]);
  c.setFlag(k);
}

async function gateScene(ui, c) {
  if (!f(c, 'c2:local')) { await lowerTownScene(ui, c); return; }
  const n = count(c, DOORS);
  if (n < 3) { await ui.say(T.toutDoors(n)); return; }
  if (!f(c, 'c2:gate_open')) {
    if (await ui.ask(T.toutTry, T.toutChoices) !== 0) return;
    const r = await ui.minigame('phrases');
    if (!r?.won) return;
    c.setFlag('c2:gate_open'); // a reload from here on finds the gate open
    await ui.say(T.gateWon);
    // he steps aside; Youssef walks through the gate himself
    await ui.walk('c2_tout', ['left', 'left'], { hide: true });
    const p = here(c);
    if (p.x === P.quebec.tout.x && p.y === P.quebec.tout.y + 1) {
      await stroll(ui, [{ x: P.quebec.tout.x, y: P.quebec.tout.y }, { x: P.quebec.tout.x, y: P.quebec.tout.y - 1 }], 'up');
    }
  }
  await ui.goto('world', P.quebec.inside.x, P.quebec.inside.y, 'up');
  ui.respawn('quebec_city');
  await ui.say(T.quebecMagnet);
  await ui.magnet('quebec_phrases');
  await ui.say(T.crewQuebec);
  c.setFlag('c2:quebec');
}

async function detourScene(ui, c) {
  if (!f(c, 'c2:quebec')) {
    await ui.say(T.notYet);
    await ui.goto('world', P.road.back.x, P.road.back.y, 'up');
    return;
  }
  if (!f(c, 'c2:moose')) {
    await framed(ui, async () => {
      // up the road: the first of the signs, and a moose you have definitely seen before
      const p = here(c);
      await lookAt(ui, (p.x ?? 195) + 5, p.y ?? 91, { ms: 900, hold: 300 });
      await ui.say(T.detourSign);
      await ui.panBack({ ms: 600 });
      await ui.emote('?');
      await ui.say(T.detourMoose);
      await ui.say(T.detourLab);
    });
    c.setFlag('c2:moose');
  }
  const r = await ui.minigame('detour');
  if (!r?.won) {
    await ui.say(T.detourLater);
    await ui.goto('world', P.road.back.x, P.road.back.y, 'up');
    return;
  }
  await ui.goto('world', P.road.moncton.x, P.road.moncton.y, 'down');
  c.setFlag('c2:detour'); // set on arrival: a reload in Moncton keeps the road solved
  ui.respawn('moncton');
  await framed(ui, async () => {
    await ui.say(T.detourWon);
    // Moncton below, Magnetic Hill at its edge
    await lookAt(ui, P.moncton.hill.x, P.moncton.hill.y, { ms: 1000, hold: 400 });
    await ui.say(T.wreckerChart);
  });
}

async function hillDoor(ui, c) {
  if (!f(c, 'c2:detour')) { await ui.say(T.magnetistBeforeDetour); return; }
  if (!f(c, 'c2:hill_info')) { await ui.say(T.hillInfo); c.setFlag('c2:hill_info'); }
  await ui.goto('magnetic_hill', HILL_ENTRY.x, HILL_ENTRY.y, HILL_ENTRY.dir);
  if (!f(c, 'c2:magnetist') && !f(c, 'c2:hill_in')) {
    // up the grey road to the Magnetist at the top, then down to your feet
    await framed(ui, async () => {
      await lookAt(ui, P.hill.magnetist.x, P.hill.magnetist.y + 1, { ms: 1200, hold: 500 });
    });
    await ui.say(T.hillEnter);
    c.setFlag('c2:hill_in');
  }
}

async function gravelScene(ui, c) {
  const fails = (Number(c.flag('c2:hill_fails')) || 0) + 1;
  c.setFlag('c2:hill_fails', fails);
  ui.sound?.('bump');
  ui.shake(1, 220);
  await ui.say(T.hillGravel);
  if (fails >= 3) {
    const k = await ui.ask(T.hillSkipAsk, T.hillSkipChoices);
    if (k === 1) {
      await ui.say(T.hillTow);
      await ui.goto('magnetic_hill', P.hill.magnetist.x, P.hill.magnetist.y + 1, 'up');
      await magnetistScene(ui, c);
      return;
    }
  } else if (fails >= 2) await ui.say(T.hillHint);
  // the hill pulls him back down: a short dip on the same map
  await ui.place(HILL_ENTRY.x, HILL_ENTRY.y, HILL_ENTRY.dir);
}

async function magnetistScene(ui, c) {
  if (f(c, 'c2:magnetist')) { await ui.say(T.magnetistAgain); return; }
  ui.face('c2_magnetist', toward(P.hill.magnetist, here(c)));
  await ui.wait(300);
  await ui.say(T.magnetist);
  if (await ui.fight('magnetist', { town: 'moncton' }) !== 'won') return;
  await ui.wait(350);
  await ui.stamp('magnetist');
  await ui.say(T.magnetistWon);
  await framed(ui, async () => {
    // the warning: he looks away down the hill before he says it
    ui.face('c2_magnetist', 'down');
    await ui.wait(600);
    await ui.say(T.magnetistWarn.slice(0, 2));
    ui.face('c2_magnetist', toward(P.hill.magnetist, here(c)));
    await ui.wait(300);
    await ui.say(T.magnetistWarn.slice(2));
  });
  c.setFlag('c2:magnetist');
  await ui.goto('world', P.moncton.hill.x, P.moncton.hill.y, 'down');
}

async function ayaScene(ui, c) {
  if (!f(c, 'c2:magnetist')) { await ui.say(T.ayaBeforeHill); return; }
  if (f(c, 'c2:aya')) { await ui.say(T.ayaAgain); return; }
  await ui.say(T.ayaKeep);
  await ui.say(T.ayaNew.slice(0, 1));
  await framed(ui, async () => {
    // she points south: the stairs down to the Hopewell seabed
    await lookAt(ui, P.moncton.stairs.x, P.moncton.stairs.y - 2, { ms: 1300, hold: 300 });
    await ui.say(T.ayaNew.slice(1));
  }, { home: 900 });
  await ui.wait(250);
  ui.heal();
  await ui.say(T.ayaHeal);
  c.setFlag('c2:aya');
}

async function stairsDoor(ui, c) {
  if (!f(c, 'c2:aya')) { await ui.say(T.stairsEarly); return; }
  const first = !f(c, 'c2:tide') && !f(c, 'c2:stairs');
  if (first) { await ui.say(T.stairsDown); c.setFlag('c2:stairs'); }
  await ui.goto('tide_cave', 7, 2, 'down');
  if (f(c, 'c2:tide')) { await ui.say(T.caveCalm); return; }
  if (first) {
    // down the seabed to the cave mouth: the hoard, and who is sitting on it
    await framed(ui, async () => {
      await lookAt(ui, P.cave.goose.x, P.cave.goose.y - 2, { ms: 1500, hold: 450 });
      await ui.say(T.caveInside);
      c.setFlag('c2:hoard');
    }, { home: 1000 });
  }
}

async function caveScene(ui, c) {
  if (!f(c, 'c2:cave_seen')) {
    if (!f(c, 'c2:hoard')) await ui.say(T.caveInside);
    await framed(ui, async () => {
      await lookAt(ui, P.cave.goose.x, P.cave.goose.y - 1, { ms: 600, hold: 200 });
      ui.face('c2_dee', 'up'); ui.face('c2_lay', 'up');
      await ui.say(T.caveWreckers.slice(0, 2));
      ui.sound('blip');
      await ui.say(T.caveWreckers.slice(2));
    }, { home: 450 });
    c.setFlag('c2:cave_seen');
  } else if (await ui.ask(T.caveAgain, T.caveChoices) !== 0) {
    await ui.goto('tide_cave', 7, 15, 'up');
    return;
  }
  if (await ui.fight('dee_lay_cave', { town: 'moncton' }) !== 'won') return;
  await ui.wait(300);
  // the goose leaves first; the Wreckers go after it; then the sea comes in
  const goose = ui.walk('c2_goose', ['left', 'left', 'down', 'down'], { hide: true });
  await ui.say(T.caveWon.slice(0, 1));
  await goose;
  await Promise.all([
    ui.walk('c2_dee', ['left', 'left', 'down', 'down'], { hide: true }),
    ui.walk('c2_lay', ['right', 'right', 'down', 'down'], { hide: true }),
  ]);
  ui.sound('splash');
  ui.shake(2, 360);
  await ui.say(T.caveWon.slice(1));
  c.setFlag('c2:cave_fight');
  await tideRun(ui, c);
}

async function tideRun(ui, c) {
  const r = await ui.run(TIDE_RUN, T.tideRun);
  if (!r?.won) return;
  await ui.say(T.tideWon);
  await ui.magnet('moncton_tide_cave');
  c.setFlag('c2:tide');
  await ui.goto('world', P.moncton.stairs.x, P.moncton.stairs.y, 'down');
  ui.heal(); // Halifax (and Old Lantern) is next: arrive at full strength
  await ui.wait(400);
  await ui.say(T.tideDry);
}

/** Halifax in fog, first time in: the two lights out past the pier, then the gun on the hill. */
async function fogScene(ui, c) {
  await framed(ui, async () => {
    await ui.wait(400);
    await lookAt(ui, P.halifax.lamp.x, P.halifax.lamp.y, { ms: 1300, hold: 300 });
    await ui.say(T.halifaxFog.slice(0, 1));
    await lookAt(ui, P.halifax.falseLight.x, P.halifax.falseLight.y, { ms: 700, hold: 500 });
  }, { home: 900 });
  await ui.say(T.fogHint);
  c.setFlag('c2:halifax');
}

async function noonScene(ui, c) {
  // the gun on Citadel Hill, the fog torn open, the camera out to the rocks while it lasts
  ui.sound('boom');
  ui.shake(3, 420);
  await framed(ui, async () => {
    await lookAt(ui, P.halifax.falseLight.x, P.halifax.falseLight.y, { ms: 700, hold: 150 });
    await ui.say(T.noonGun);
  }, { home: 800 });
  c.setFlag('c2:noon');
}

async function lighthouseScene(ui, c) {
  if (!f(c, 'c2:noon')) { await ui.say(T.lighthouseEarly); return; }
  if (!f(c, 'c2:beam')) {
    // up the spiral: footsteps, then the lamp
    for (let i = 0; i < 4; i++) { ui.sound('step'); await ui.wait(170); }
    await ui.say(T.lighthouseClimb);
    await ui.say(T.beamGuide);
    const r = await ui.beam(BEAM, T.beam);
    if (!r?.won) return;
    await framed(ui, async () => {
      // the hood in the beam; past the pier, someone else; back to the hood, who walks over
      await lookAt(ui, P.halifax.figure.x, P.halifax.figure.y, { ms: 700, hold: 300 });
      await ui.say(T.beamWon.slice(0, 1));
      await lookAt(ui, P.halifax.figure.x + 4, P.halifax.figure.y - 1, { ms: 900, hold: 500 });
      await ui.say(T.beamWon.slice(1));
      await lookAt(ui, P.halifax.figure.x - 2, P.halifax.figure.y + 1, { ms: 800, hold: 100 });
      const walk = ui.walk('c2_lantern', ['left', 'left', 'down', 'left'], { ms: 260 });
      await ui.say(T.lantern.slice(0, 1));
      await walk;
      await ui.say(T.lantern.slice(1));
    });
    c.setFlag('c2:beam');
  } else if (await ui.ask(T.lanternAgain, T.lanternChoices) !== 0) return;
  if (await ui.fight('old_lantern', { town: 'halifax' }) !== 'won') return;
  c.setFlag('c2:lantern');
  await ui.wait(400);
  await framed(ui, async () => {
    // the lid comes off the harbour: out over the water while it clears
    await ui.pan(P.halifax.falseLight.x, P.halifax.falseLight.y - 3, { ms: 1200 });
    ui.refresh(); // the fog area ends with the flag: lift it now, under the line that says so
    await ui.wait(500);
    await ui.say(T.fogLifts);
  }, { home: 900 });
  ui.heal(); // the Gale Captain is next door: walk up to him at full strength
  await ui.say(T.fogChowder);
}

async function galeScene(ui, c) {
  if (!f(c, 'c2:gale')) {
    if (!f(c, 'c2:lantern') || !f(c, 'c2:tide')) { await ui.say(f(c, 'c2:lantern') ? T.galeTide : T.galeEarly); return; }
    if (!f(c, 'c2:gale_met')) { await ui.wait(250); await ui.say(T.gale); c.setFlag('c2:gale_met'); }
    else if (await ui.ask(T.galeAgain, T.galeChoices) !== 0) return;
    if (await ui.fight('gale_captain_ch2', { id: 'gale_captain', town: 'halifax' }) !== 'won') return;
    await ui.wait(350);
    await ui.stamp('gale_captain');
    await ui.say(T.galeStamp);
    c.setFlag('c2:gale');
  }
  if (!f(c, 'c2:surf')) await surfScene(ui, c);
  if (!f(c, 'c2:home')) await driveHome(ui, c);
}

async function surfScene(ui, c) {
  await ui.goto('world', P.halifax.beach.x, P.halifax.beach.y, 'down');
  await framed(ui, async () => {
    // a memory: the camera out past the break, where the sets roll in
    await lookAt(ui, P.halifax.beach.x, P.halifax.beach.y + 3, { ms: 1200, hold: 300 });
    await ui.say(T.surf);
    for (let i = 0; i < 3; i++) {
      await ui.ask(T.surfPaddle, T.surfChoices);
      ui.sound?.('splash');
      if (i < 2) { ui.shake(1, 200); await ui.emote('shiver'); }
    }
    await ui.say(T.surfRide);
  }, { home: 1000 });
  await ui.magnet('halifax_first_wave');
  await ui.say(T.surfMagnet);
  c.setFlag('c2:surf');
}

async function driveHome(ui, c) {
  const k = await ui.ask(T.driveHome, T.snackChoices);
  await ui.say(T.snack[k] || T.snack[0]);
  await ui.drive(T.driveOttawa, 'world', P.home.x, P.home.y, 'up');
  c.setFlag('c2:home'); // last step: the Empty Fridge takes over
}

export default {
  id: 'ch2',

  steps: [
    { id: 'depart', label: S.depart, target: at(P.driveway.stand.x, P.driveway.stand.y), done: (c) => f(c, 'c2:depart') },
    { id: 'bagels', label: S.bagels, target: at(P.montreal.baker.x - 1, P.montreal.baker.y), done: (c) => f(c, 'c2:bagels') },
    { id: 'quebec', label: S.quebec, target: at(P.quebec.outside.x, P.quebec.outside.y), done: (c) => f(c, 'c2:quebec') },
    { id: 'detour', label: S.detour, target: at(195, 91), done: (c) => f(c, 'c2:detour') },
    { id: 'magnetist', label: S.magnetist, target: at(P.moncton.hill.x, P.moncton.hill.y), done: (c) => f(c, 'c2:magnetist') },
    { id: 'aya', label: S.aya, target: at(P.moncton.aya.x, P.moncton.aya.y + 1), done: (c) => f(c, 'c2:aya') },
    { id: 'tide', label: S.tide, target: at(P.moncton.stairs.x, P.moncton.stairs.y), done: (c) => f(c, 'c2:tide') },
    { id: 'lantern', label: S.lantern, target: at(P.halifax.lighthouse.x, P.halifax.lighthouse.y), done: (c) => f(c, 'c2:lantern') },
    { id: 'gale', label: S.gale, target: at(P.halifax.gale.x - 1, P.halifax.gale.y), done: (c) => f(c, 'c2:gale') },
    { id: 'home', label: S.home, target: at(P.halifax.gale.x - 1, P.halifax.gale.y), done: (c) => f(c, 'c2:home') },
  ],

  /** Sub-steps the HUD should name inside a beat. */
  tracker(c) {
    const st = c.story.currentStep();
    if (!st) return null;
    if (st.id === 'bagels' && f(c, 'c2:baker')) return { text: S.bagels, target: at(P.montreal.baker.x - 1, P.montreal.baker.y) };
    if (st.id === 'quebec' && f(c, 'c2:bagels')) {
      if (!f(c, 'c2:local')) return { text: L.quebecLocal, target: at(P.quebec.outside.x, P.quebec.outside.y) };
      const n = count(c, DOORS);
      if (n < 3) {
        const next = [1, 2, 3].find((k) => !f(c, `c2:door${k}`));
        return { text: L.quebecDoors(n), target: at(P.quebec.doors[next].x, P.quebec.doors[next].y) };
      }
      return { text: L.quebecTout, target: at(P.quebec.tout.x, P.quebec.tout.y + 1) };
    }
    if (st.id === 'lantern' && !f(c, 'c2:noon')) return { text: L.noonGun, target: at(205, 146) };
    if (st.id === 'lantern') return { text: L.lighthouse, target: at(P.halifax.lighthouse.x, P.halifax.lighthouse.y) };
    if (st.id === 'home' && f(c, 'c2:gale') && !f(c, 'c2:surf')) return { text: L.surf, target: at(P.halifax.gale.x - 1, P.halifax.gale.y) };
    return null;
  },

  actors: [
    { id: 'c2_crew', map: 'world', ...P.driveway.crew, dir: 'left', look: 'crew', name: 'CREW', when: (c) => inCh2(c) && !f(c, 'c2:depart') },
    { id: 'c2_car', map: 'world', ...P.driveway.car, dir: 'left', look: 'car', name: 'THE CAR', still: true, when: (c) => inCh2(c) && !f(c, 'c2:depart') },
    { id: 'c2_crew_mtl', map: 'world', ...P.montreal.crew, dir: 'left', look: 'crew', name: 'CREW', when: (c) => inCh2(c) && f(c, 'c2:depart') && !f(c, 'c2:bagels') },
    { id: 'c2_tout', map: 'world', ...P.quebec.tout, dir: 'down', look: 'tout', name: 'GATE TOUT', when: (c) => inCh2(c) && f(c, 'c2:bagels') && !f(c, 'c2:quebec') },
    { id: 'c2_local', map: 'world', ...P.quebec.local, dir: 'right', look: 'resident', name: 'LOCAL', when: (c) => inCh2(c) && f(c, 'c2:bagels') && !f(c, 'c2:quebec') },
    { id: 'c2_magnetist', map: 'magnetic_hill', ...P.hill.magnetist, dir: 'down', look: 'magnetist', name: 'MAGNETIST' },
    { id: 'c2_dee', map: 'tide_cave', ...P.cave.dee, dir: 'up', look: 'dee', name: 'DEE', when: (c) => inCh2(c) && !f(c, 'c2:cave_fight') },
    { id: 'c2_lay', map: 'tide_cave', ...P.cave.lay, dir: 'up', look: 'lay', name: 'LAY', when: (c) => inCh2(c) && !f(c, 'c2:cave_fight') },
    { id: 'c2_goose', map: 'tide_cave', ...P.cave.goose, dir: 'up', look: 'goose', name: 'CARRY-ON', when: (c) => inCh2(c) && !f(c, 'c2:cave_fight') },
    { id: 'c2_cone', map: 'world', ...P.halifax.cone, dir: 'down', look: 'cone', name: 'CONE', still: true, when: (c) => inCh2(c) && f(c, 'c2:aya') && !f(c, 'c2:lantern') },
    { id: 'c2_lantern', map: 'world', ...P.halifax.figure, dir: 'left', look: 'old_lantern', name: 'OLD LANTERN', when: (c) => inCh2(c) && f(c, 'c2:aya') && !f(c, 'c2:lantern') },
  ],

  // Halifax in fog until Old Lantern is beaten: the veil, the turning
  // lighthouse, the false light on the rocks and the noon gun's pulse
  areas: [
    { id: 'c2_autumn', map: 'world', x0: 150, y0: 20, x1: 205, y1: 89, atmosphere: 'autumn', when: (c) => inCh2(c) && f(c, 'c2:depart') },
    { id: 'c2_fog', map: 'world', ...P.halifax.area, atmosphere: 'harbour_fog', visibility: HALIFAX_FOG, when: (c) => inCh2(c) && f(c, 'c2:aya') && !f(c, 'c2:lantern') },
  ],

  triggers: [
    { id: 'c2_lower_town', map: 'world', ...P.quebec.lower, once: true,
      when: (c) => inCh2(c) && f(c, 'c2:bagels') && !f(c, 'c2:local'), run: (c) => play(c, (ui) => lowerTownScene(ui, c)) },
    { id: 'c2_back_door', map: 'world', ...P.quebec.walls,
      when: (c) => inCh2(c) && f(c, 'c2:bagels') && !f(c, 'c2:quebec') && !f(c, 'c2:gate_open'),
      run: (c) => play(c, async (ui) => { await ui.say(T.toutBackDoor); await ui.goto('world', P.quebec.outside.x, P.quebec.outside.y, 'up'); }) },
    { id: 'c2_road', map: 'world', ...P.road.band,
      when: (c) => inCh2(c) && f(c, 'c2:depart') && !f(c, 'c2:detour'), run: (c) => play(c, (ui) => detourScene(ui, c)) },
    { id: 'c2_gravel', map: 'magnetic_hill', x0: 0, y0: 0, x1: 12, y1: 11, tiles: (x, y) => isHillGravel(x, y),
      when: (c) => inCh2(c) && !f(c, 'c2:magnetist'), run: (c) => play(c, (ui) => gravelScene(ui, c)) },
    { id: 'c2_hill_top', map: 'magnetic_hill', ...P.hill.top,
      when: (c) => inCh2(c) && !f(c, 'c2:magnetist'), run: (c) => play(c, (ui) => magnetistScene(ui, c)) },
    { id: 'c2_cave', map: 'tide_cave', ...P.cave.fight,
      when: (c) => inCh2(c) && f(c, 'c2:aya') && !f(c, 'c2:cave_fight'), run: (c) => play(c, (ui) => caveScene(ui, c)) },
  ],

  onStart: (c) => play(c, (ui) => departScene(ui, c)),

  // A reload in the middle of the tide race: the water comes back in
  onResume(c) {
    if (!inCh2(c) || c.state.map !== 'tide_cave' || !f(c, 'c2:cave_fight') || f(c, 'c2:tide')) return null;
    return play(c, async (ui) => { await ui.say(T.tideBack); await tideRun(ui, c); });
  },

  hooks: {
    actor(c, a) {
      if (a.id === 'c2_crew' || a.id === 'c2_car') return play(c, (ui) => departScene(ui, c));
      if (a.id === 'c2_crew_mtl') return play(c, (ui) => ui.say(T.crewWait));
      if (a.id === 'c2_tout') return play(c, (ui) => gateScene(ui, c));
      if (a.id === 'c2_local') return play(c, (ui) => (f(c, 'c2:local') ? ui.say(T.local) : lowerTownScene(ui, c)));
      if (a.id === 'c2_magnetist') return play(c, (ui) => magnetistScene(ui, c));
      if (a.id === 'c2_dee' || a.id === 'c2_lay' || a.id === 'c2_goose') return play(c, (ui) => caveScene(ui, c));
      if (a.id === 'c2_lantern' || a.id === 'c2_cone') return play(c, (ui) => (f(c, 'c2:beam') ? lighthouseScene(ui, c) : ui.say(T.beam.decoy.default)));
      return false;
    },
    npc(c, npc) {
      if (npc.id === 'montreal_baker' && f(c, 'c2:depart') && !f(c, 'c2:bagels')) return play(c, (ui) => bagelsScene(ui, c));
      if (npc.id === 'aya') return play(c, (ui) => ayaScene(ui, c));
      if (npc.id === 'ferry') return play(c, (ui) => ui.say(T.ferryClosed));
      return false;
    },
    building(c, b) {
      if (b.knock && f(c, 'c2:local') && !f(c, 'c2:quebec')) return play(c, (ui) => knock(ui, c, b.knock));
      if (b.action === 'lighthouse' && f(c, 'c2:aya') && !f(c, 'c2:lantern')) return play(c, (ui) => lighthouseScene(ui, c));
      return false;
    },
    door(c, ref) {
      if (ref.door === 'magnetic_hill') return play(c, (ui) => hillDoor(ui, c));
      if (ref.door === 'tide_cave') return play(c, (ui) => stairsDoor(ui, c));
      return false;
    },
    duelist(c, d) {
      if (d.id === 'gale_captain') return play(c, (ui) => galeScene(ui, c));
      return false;
    },
    enterTown(c, town) {
      if (town.id === 'halifax' && f(c, 'c2:aya') && !f(c, 'c2:halifax') && !f(c, 'c2:lantern')) {
        return play(c, (ui) => fogScene(ui, c));
      }
      return false;
    },
    // The noon gun (a visibility pulse in the Halifax fog area)
    pulse(c, id) {
      if (id === 'noon_gun' && f(c, 'c2:aya') && !f(c, 'c2:noon')) return play(c, (ui) => noonScene(ui, c));
      return false;
    },
  },
};
