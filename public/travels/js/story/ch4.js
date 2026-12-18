// ═══════════════════════════════════════════════
// CHAPTER 4 · IBERIA AND THE STRAIT — chapter logic.
// Text: data/story/ch4.js
//
// Nice: the Canal Racer sees Youssef onto the train → Barcelona at golden
// hour: a figure in indigo on a rooftop, the signpost turned round →
// Keeper 6 El Arquitecto: the façade's magic square (js/game/magicsquare.js),
// the battle, the MAGIC SQUARE stamp (Triangulate) and the Barcelona magnet
// → the picnic at the Bunkers → Málaga: Keeper 7 the Gorge Guardian walks
// Youssef up to the Caminito del Rey (one-tile planks, gusts on a rhythm,
// hold the A button to clip in: js/game/gusts.js), the figure across the
// gorge, the battle at the far end, the GORGE stamp (Clip-In) and the Málaga
// magnet → Nerja: the kayak round the cliffs to the Maro waterfall (the
// Nerja magnet behind the falls, the figure on the cliff) → Frigiliana:
// six blue doors, one indigo; the tea house, then a painted door on solid
// stone and a chalk arrow south → the Strait Bridge to Tangier at noon: the
// Kasbah gate shut, Atlas Mirage on the wall ("come back at dusk") → Old
// Friend: the coast road south to Larache, grilled fish at the port, the
// atay pour (js/minigames/teapour.js) and the Larache magnet → back north:
// the Caves of Hercules in the dark, lit three tiles at a time by the
// camera flash → the Kasbah at dusk: three junctions, the wrong lanes loop
// back to the gate (js/game/kasbah.js), the mint steam and the medina cat
// show the way → Keeper 8 Atlas Mirage on the wall (MIRAGE VEIL: a decoy
// only a camera move sees through), the eighth stamp, the full passport →
// the Hassan Tower story → the sandstorm on the road south: "Not yet."
//
// The trickster never costs progress: every sighting is scenery, the
// swapped signpost still names the right places, the painted door has
// already given its rest, and every Kasbah loop ends at the gate.
// ═══════════════════════════════════════════════

import { CH4_TEXT as T, CH4_STEPS as S, CH4_LABELS as L, CH4_SIGNS } from '../../data/story/ch4.js';
import { play, at } from './kit.js';
import { framed, lookAt, blink, toward, here } from './ch2.js';
import {
  CAMINITO_START, CAMINITO_ANCHORS, CAMINITO_GOAL, CAMINITO_GUARDIAN, CAMINITO_FIGURE, caminitoExposed,
  MARO_START, MARO_BUOYS, MARO_FALLS, MARO_FIGURE, FRIGILIANA_DOORS,
} from '../game/maps/iberia.js';
import {
  HERCULES_START, HERCULES_FORKS, HERCULES_LEDGE, HERCULES_OPENING, herculesPool, KASBAH_ATLAS, KASBAH_TOP,
} from '../game/maps/morocco.js';
import { KASBAH, loopHelp } from '../game/kasbah.js';

// ── Where everything stands (world tiles unless noted) ──
export const CH4_SPOTS = {
  nice: { racer: { x: 328, y: 105 } },
  bcn: {
    arrive: { x: 299, y: 117, dir: 'left' }, arq: { x: 294, y: 116 }, roof: { x: 300, y: 113 },
    local: { x: 299, y: 119 }, picnic: { x: 295, y: 110, dir: 'down' },
  },
  malaga: { guardian: { x: 265, y: 145 } },
  nerja: { hire: { x: 284, y: 141 }, frig: { x: 278, y: 135 } },
  tangier: { kasbah: { x: 258, y: 158 }, roof: { x: 259, y: 158 }, friend: { x: 256, y: 161 }, cave: { x: 249, y: 160 } },
  larache: { arrive: { x: 253, y: 181, dir: 'left' }, friend: { x: 252, y: 181 }, stall: { x: 255, y: 177 } },
  // the road south out of Larache: every way to Rabat crosses these rows
  sand: { band: { x0: 240, y0: 187, x1: 383, y1: 188 }, back: { x: 253, y: 184, dir: 'up' }, edge: { x: 253, y: 186, dir: 'down' } },
};
const P = CH4_SPOTS;
// the BARCELONA signpost the trickster turns round, and the Basílica's façade (world tiles)
const SIGNPOST = { x: 301, y: 118 };
const BASILICA = { x: 294, y: 113 };

const inCh4 = (c) => c.story.currentId === 'ch4';
const f = (c, k) => !!c.flag(k);
const before = (c, k) => inCh4(c) && !f(c, k);

// ── The sandstorm on the road to Rabat ──
// Rabat is Chapter 7's. Any chapter that leaves Morocco open (this one, the
// interlude, the frontier, Chapters 5 and 6) adds this trigger: walking into
// the band turns Youssef back to Larache. Nothing is lost.
export function sandstormTrigger(id, when) {
  return {
    id, map: 'world', ...P.sand.band, when,
    run: (c) => play(c, async (ui) => {
      await ui.say(T.sandAgain);
      await ui.goto('world', P.sand.back.x, P.sand.back.y, P.sand.back.dir);
    }),
  };
}
export const SANDSTORM_AREA = { x0: 240, y0: 186, x1: 383, y1: 207 };

// ── Set-piece specs (plain data: the Node driver plays the same ones) ──
export const GORGE_GUSTS = { periodMs: 3000, warnMs: 800, gustMs: 1000 };
export const GORGE_RUN = {
  id: 'caminito', map: 'caminito', start: CAMINITO_START, checkpoints: CAMINITO_ANCHORS, goal: CAMINITO_GOAL,
  marker: 'anchor', gusts: GORGE_GUSTS, exposed: caminitoExposed, resume: 'checkpoint',
  closed: (x, y) => x <= 2 && y === 2, // no stepping back off the path mid-walk
};
export const KAYAK_RUN = {
  id: 'maro', map: 'maro', start: MARO_START, checkpoints: MARO_BUOYS, goal: MARO_FALLS, marker: 'buoy',
};
export const CAVE_FLASH = { r: 3, ms: 1200, coolMs: 600 };
/** The cave before / between flashes (a story area, so a reload is dark too). */
export const CAVE_DARK = { mode: 'dark', density: 1, sight: 0.5, fixedSight: true, lights: [] };
export const CAVE_RUN = {
  id: 'hercules', map: 'hercules', start: HERCULES_START, checkpoints: HERCULES_FORKS, goal: HERCULES_LEDGE,
  flash: CAVE_FLASH, dark: { sight: 0.5 }, hazard: herculesPool, resume: 'checkpoint',
  closed: (x, y) => y >= 14, // the way out stays behind you until the ledge
};

// ── Beats ──
// The trickster is always in the distance: the camera goes to him, holds,
// and he is gone the moment you look away (or the frame blinks).
let friendWalking = false; // Old Friend walking up the street (the actor swaps to his spot after)

async function trainScene(ui, c) {
  if (f(c, 'c4:train')) return;
  await ui.say(c.flag('f4:racer') ? T.racer.slice(0, 1) : T.racer);
  if (await ui.ask(T.trainAsk, T.trainChoices) !== 0) { await ui.say(T.trainLater); return; }
  ui.sound('bell');
  await ui.wait(300);
  await ui.say(T.ride);
  await ui.drive(T.trainLabel, 'world', P.bcn.arrive.x, P.bcn.arrive.y, P.bcn.arrive.dir, { vehicle: 'train', town: 'barcelona' });
  await arriveScene(ui, c);
}

// Barcelona: the train in (or the walk in, for a save that came over the hills)
async function arriveScene(ui, c) {
  c.setFlag('c4:train');
  c.story.poll(); // (Phase 6) the tracker moves on under the banner, not after the scene
  ui.respawn('barcelona');
  ui.refresh(); // the figure on the rooftop
  await ui.banner('ch4');
  await framed(ui, async () => {
    // up to the roofs: someone is already looking down at him
    await ui.wait(300);
    ui.face('player', 'up');
    await lookAt(ui, P.bcn.roof.x, P.bcn.roof.y + 1, { ms: 1300, hold: 500 });
    await ui.emote('!');
    await ui.say(T.arrive);
    // he glances away; when he looks back the roof is empty and the sign has turned
    await ui.panBack({ ms: 500 });
    ui.face('player', 'right');
    c.setFlag('c4:glance');
    ui.refresh();
    await ui.wait(700);
    await lookAt(ui, P.bcn.roof.x, P.bcn.roof.y + 1, { ms: 450, hold: 450 });
    await lookAt(ui, SIGNPOST.x, SIGNPOST.y, { ms: 600, hold: 200 });
    await ui.say(T.glance);
  }, { home: 700 });
}

async function arqScene(ui, c) {
  if (f(c, 'c4:arq')) { await ui.say(T.arqDone); return; }
  if (!f(c, 'c4:train')) await arriveScene(ui, c);
  if (!f(c, 'c4:facade')) {
    if (!f(c, 'c4:arq_met')) {
      await ui.say(T.arq.slice(0, 1));
      await framed(ui, async () => {
        // the scaffolding, then the square in the stone
        await lookAt(ui, BASILICA.x, BASILICA.y - 1, { ms: 1100, hold: 300 });
        await ui.say(T.arq.slice(1));
        await lookAt(ui, BASILICA.x, BASILICA.y + 1, { ms: 500, hold: 200 });
        await ui.say(T.squareSign);
      });
      await ui.say(T.squareLab);
      c.setFlag('c4:arq_met');
    } else await ui.say(T.squareSign);
    if (await ui.ask(T.squareAsk, T.squareChoices) !== 0) { await ui.say(T.squareLater); return; }
    const r = await ui.minigame('magicsquare');
    if (!r?.won) return;
    await ui.say(T.squareWon);
    c.setFlag('c4:facade');
    await ui.wait(300);
    await ui.say(T.arqFight);
  } else if (await ui.ask(T.arqAgain, T.arqChoices) !== 0) return;
  if (await ui.fight('el_arquitecto', { town: 'barcelona' }) !== 'won') return;
  await ui.wait(350);
  await ui.stamp('el_arquitecto');
  await ui.say(T.triangulate);
  await ui.magnet('barcelona_stamp');
  ui.heal();
  c.setFlag('c4:arq'); // the signpost turns back
  await ui.say(T.arqAfter);
  await framed(ui, async () => {
    await lookAt(ui, SIGNPOST.x, SIGNPOST.y, { ms: 800, hold: 300 });
    await ui.say(T.signBack);
  });
}

async function bunkersScene(ui, c, npc) {
  const own = npc?.lines?.length ? [`${npc.name || 'BUNKERS LOCAL'}: ${npc.lines[0]}`] : [];
  if (f(c, 'c4:bunkers')) { await ui.say(own.length ? own : T.bunkersAfter); return; }
  if (!f(c, 'c4:arq')) { await ui.say([...own, ...T.bunkersEarly]); return; }
  await ui.say([...own, ...T.bunkersUp]);
  await ui.goto('world', P.bcn.picnic.x, P.bcn.picnic.y, P.bcn.picnic.dir);
  await framed(ui, async () => {
    // the city below going amber, then the crane on the Basílica
    await lookAt(ui, P.bcn.picnic.x + 3, P.bcn.picnic.y + 5, { ms: 1400, hold: 400 });
    await ui.say(T.picnic.slice(0, 1));
    await lookAt(ui, BASILICA.x, BASILICA.y - 1, { ms: 1100, hold: 400 });
    await ui.say(T.picnic.slice(1));
    await ui.wait(600);
  }, { home: 1000 });
  ui.heal();
  c.setFlag('c4:bunkers');
  await ui.say(T.bunkersAfter);
}

async function guardianScene(ui, c) {
  if (f(c, 'c4:gorge')) { await ui.say(T.guardianDone); return; }
  if (!f(c, 'c4:bunkers')) { await ui.say(T.guardianEarly); return; }
  if (f(c, 'c4:planks')) { await guardianFight(ui, c); return; }
  if (!f(c, 'c4:guardian_met')) {
    await ui.say(T.guardian);
    c.setFlag('c4:guardian_met');
  }
  if (await ui.ask(T.caminitoAsk, T.caminitoChoices) !== 0) { await ui.say(T.caminitoLater); return; }
  ui.respawn('malaga');
  await ui.goto('caminito', CAMINITO_START.x, CAMINITO_START.y, CAMINITO_START.dir);
  // up on the path: along the planks to the far ledge (and, across the gorge, someone watching)
  await framed(ui, async () => {
    await ui.wait(300);
    await lookAt(ui, CAMINITO_ANCHORS[1].x, CAMINITO_ANCHORS[1].y + 1, { ms: 1100, hold: 150 });
    await lookAt(ui, CAMINITO_GOAL.x0 - 2, CAMINITO_GOAL.y1 + 1, { ms: 1100, hold: 400 });
  }, { home: 1100 });
  await ui.say(T.caminitoSign);
  if (!f(c, 'c4:harness')) { await ui.say(T.caminitoRule); c.setFlag('c4:harness'); }
  await planksScene(ui, c);
}

async function planksScene(ui, c) {
  const r = await ui.run(GORGE_RUN, T.gorge);
  if (!r?.won) { await ui.goto('world', P.malaga.guardian.x - 1, P.malaga.guardian.y + 1, 'up'); return; }
  await framed(ui, async () => {
    // across the gorge, on a ledge nobody could reach; a blink, and bare rock
    await lookAt(ui, CAMINITO_FIGURE.x, CAMINITO_FIGURE.y - 1, { ms: 1200, hold: 600 });
    await ui.say(T.acrossGorge);
    await blink(ui, () => { c.setFlag('c4:planks'); ui.refresh(); }); // the figure on the far ledge is gone
    await ui.wait(600);
  }, { home: 1000 });
  await guardianFight(ui, c, true);
}

async function guardianFight(ui, c, first = false) {
  if (first) { ui.face('c4_guardian_end', 'down'); await ui.wait(250); await ui.say(T.guardianEnd); }
  else if (await ui.ask(T.guardianAgain, T.guardianChoices) !== 0) return;
  if (await ui.fight('gorge_guardian_ch4', { id: 'gorge_guardian', town: 'malaga' }) !== 'won') return;
  await ui.wait(350);
  await ui.stamp('gorge_guardian');
  await ui.say(T.gorgeStamp);
  await ui.magnet('malaga_stamp');
  ui.heal();
  c.setFlag('c4:gorge');
  await ui.say(T.guardianAfter);
  if (c.state.map === 'caminito') await ui.goto('world', P.malaga.guardian.x - 1, P.malaga.guardian.y + 1, 'up');
}

async function kayakScene(ui, c) {
  if (f(c, 'c4:kayak')) { await ui.say(T.kayakDone); return; }
  if (!f(c, 'c4:gorge')) { await ui.say(T.kayakEarly); return; }
  await ui.say(T.kayak);
  if (await ui.ask(T.kayakAsk, T.kayakChoices) !== 0) { await ui.say(T.kayakLater); return; }
  ui.respawn('nerja');
  await ui.goto('maro', MARO_START.x, MARO_START.y, MARO_START.dir);
  await framed(ui, async () => {
    // round the stacks, the falls pouring straight into the sea
    await lookAt(ui, MARO_FALLS.x0, MARO_FALLS.y0, { ms: 1500, hold: 300 });
    await ui.say(T.kayakStart);
  }, { home: 1100 });
  await paddleScene(ui, c);
}

async function paddleScene(ui, c) {
  const r = await ui.run(KAYAK_RUN, T.kayakRun);
  if (!r?.won) return;
  await ui.magnet('nerja_waterfall');
  await ui.say(T.fallsMagnet);
  await framed(ui, async () => {
    // up the falls to the cliff: he waves; the spray lifts; nobody
    await lookAt(ui, MARO_FIGURE.x, MARO_FIGURE.y + 1, { ms: 1100, hold: 600 });
    await ui.say(T.cliffFigure);
    await blink(ui, () => { c.setFlag('c4:kayak'); ui.refresh(); });
    await ui.wait(600);
  }, { home: 900 });
  await ui.say(T.paddleBack);
  await ui.goto('world', P.nerja.hire.x, P.nerja.hire.y + 1, 'up');
}

async function doorScene(ui, c, id) {
  if (id === 'figure') { await teaHouseScene(ui, c); return; }
  await ui.say(T.doors[id] || T.doors.sea);
  if (f(c, 'c4:frig') || !f(c, 'c4:kayak')) return;
  const n = (Number(c.flag('c4:wrong')) || 0) + 1;
  c.setFlag('c4:wrong', n);
  if (n === 2) await ui.say(T.doorHint);
  if (n >= 3) {
    await ui.say(T.doorOpens);
    await framed(ui, async () => { await lookAt(ui, 17, 2, { ms: 900, hold: 800 }); }, { home: 800 });
  }
}

async function teaHouseScene(ui, c) {
  if (f(c, 'c4:frig')) { await ui.say(T.paintedAgain); return; }
  if (!f(c, 'c4:kayak')) { await ui.say(T.doors.deep); return; }
  await ui.say(T.teaHouse);
  // time goes soft: a long dissolve, and the door is paint when the light comes back
  await ui.fade(900);
  c.setFlag('c4:frig'); // the door is paint on stone now
  ui.refresh();
  await ui.wait(700);
  ui.face('player', 'up');
  await ui.unfade(1200);
  ui.heal();
  await ui.wait(300);
  await ui.say(T.painted);
  await framed(ui, async () => {
    // the chalk arrow: south, across the sea
    ui.face('player', 'down');
    await ui.wait(400);
    await lookAt(ui, 17, 9, { ms: 1100, hold: 400 });
    await ui.say(T.chalk);
  }, { home: 900 });
}

// Over the strait: Europe behind him, the Kasbah walls ahead
async function tangierScene(ui, c) {
  c.setFlag('c4:tangier');
  await framed(ui, async () => {
    const p = here(c);
    await lookAt(ui, p.x ?? P.tangier.kasbah.x, (p.y ?? P.tangier.kasbah.y) - 5, { ms: 1000, hold: 300 });
    await lookAt(ui, P.tangier.kasbah.x + 0.5, P.tangier.kasbah.y, { ms: 1100, hold: 300 });
    await ui.say(T.tangier);
  }, { home: 900 });
}

async function gateScene(ui, c) {
  if (f(c, 'c4:gate')) { await ui.say(T.gateAgain); return; }
  if (!f(c, 'c4:tangier')) await tangierScene(ui, c);
  await framed(ui, async () => {
    // the shut gate, then up the wall to who is on it
    await lookAt(ui, P.tangier.roof.x, P.tangier.roof.y + 1, { ms: 900, hold: 400 });
    await ui.say(T.gateShut);
    await ui.say(T.gate);
    await ui.wait(300);
  }, { home: 800 });
  c.setFlag('c4:gate'); // Old Friend comes up the street
  ui.respawn('tangier');
  friendWalking = true;
  ui.refresh();
  try {
    await ui.wait(300);
    await ui.walk('c4_friend_in', ['up', 'up', 'up'], { ms: 260 });
  } finally { friendWalking = false; ui.refresh(); }
  ui.face('c4_friend', toward(P.tangier.friend, here(c)));
  await ui.say(T.friend);
}

async function friendScene(ui, c) {
  await ui.say(T.friend);
  await ui.say(T.walkSouth);
  await ui.drive(T.walkLabel, 'world', P.larache.arrive.x, P.larache.arrive.y, P.larache.arrive.dir, { vehicle: 'car', town: 'larache' });
  c.setFlag('c4:larache');
  ui.respawn('larache');
  ui.refresh();
  await ui.wait(300);
  await ui.say(T.fish);
}

async function fishScene(ui, c) {
  if (f(c, 'c4:tea')) { await ui.say(T.friendDone); return; }
  if (!f(c, 'c4:fish')) {
    await ui.say(T.fish);
    ui.sound('eat');
    await ui.wait(500);
    await ui.say(T.fishEat);
    ui.heal();
    c.setFlag('c4:fish');
  }
  await framed(ui, async () => {
    await lookAt(ui, P.larache.stall.x, P.larache.stall.y + 1, { ms: 900, hold: 250 });
    await ui.say(T.teaStall);
  });
}

async function teaScene(ui, c) {
  if (f(c, 'c4:tea') || !f(c, 'c4:fish')) return false;
  await ui.say(T.teaStall);
  if (await ui.ask(T.teaAsk, T.teaChoices) !== 0) { await ui.say(T.teaLater); return true; }
  ui.music?.('11-tea'); // music: TEA once, then 11's A again
  const r = await ui.minigame('teapour');
  ui.music?.(null);
  if (!r?.won) return true;
  await ui.say(T.teaWon);
  await ui.magnet('larache_tea');
  await ui.say(T.laracheMagnet);
  c.setFlag('c4:tea');
  await ui.say(T.friendNorth);
  return true;
}

async function caveScene(ui, c) {
  if (f(c, 'c4:cave')) { await ui.say(T.caveDone); return; }
  if (!f(c, 'c4:tea')) { await ui.say(T.caveEarly); return; }
  ui.respawn('tangier');
  await ui.goto('hercules', HERCULES_START.x, HERCULES_START.y, HERCULES_START.dir);
  await darkScene(ui, c);
}

async function darkScene(ui, c) {
  await ui.say(T.caveEnter);
  await ui.say(T.caveRule);
  const r = await ui.run(CAVE_RUN, T.cave);
  if (!r?.won) return;
  await framed(ui, async () => {
    // the opening, and the Atlantic through it
    await lookAt(ui, HERCULES_OPENING.x, HERCULES_OPENING.y, { ms: 1000, hold: 500 });
    await ui.say(T.africa);
    await ui.wait(800);
  }, { home: 700 });
  c.setFlag('c4:cave'); // dusk falls on Tangier
  await ui.goto('world', P.tangier.cave.x, P.tangier.cave.y + 2, 'down');
  ui.refresh();
  await framed(ui, async () => {
    // the Kasbah walls gone rose
    await lookAt(ui, P.tangier.kasbah.x + 0.5, P.tangier.kasbah.y, { ms: 1400, hold: 400 });
    await ui.say(T.caveOut);
  }, { home: 1100 });
}

async function kasbahDoor(ui, c) {
  if (!f(c, 'c4:gate') || !f(c, 'c4:cave')) { await gateScene(ui, c); return; }
  if (f(c, 'c4:mirage')) { await ui.say(T.mirageDone); return; }
  // a second try after a lost battle: Youssef remembers the way up
  if (f(c, 'c4:wall_met')) {
    await ui.goto('kasbah', KASBAH_TOP.x, KASBAH_TOP.y, KASBAH_TOP.dir);
    await wallScene(ui, c);
    return;
  }
  await ui.goto('kasbah', KASBAH.gate.x, KASBAH.gate.y, KASBAH.gate.dir);
  if (!f(c, 'c4:dusk')) {
    await framed(ui, async () => {
      // up the lanes to the wall at the top, then back down to the gate
      await lookAt(ui, KASBAH_TOP.x, KASBAH_TOP.y + 2, { ms: 1600, hold: 500 });
      await ui.say(T.dusk);
    }, { home: 1200 });
    await ui.say(T.kasbahLab);
    c.setFlag('c4:dusk');
  }
  await firstCue(ui, c);
}

// The first junction is right inside the gate: the steam drifts, the cat goes
async function firstCue(ui, c) {
  for (const k of ['c4:cat1', 'c4:cat2', 'c4:cat3']) c.setFlag(k, false);
  ui.refresh();
  await ui.say(T.cue);
  await catWalks(ui, c, 0);
}

async function catWalks(ui, c, i) {
  const j = KASBAH.junctions[i];
  const way = j.way;
  await ui.walk(`c4_cat${i + 1}`, [way, way, way], { hide: true });
  c.setFlag(`c4:cat${i + 1}`);
}

async function cueScene(ui, c, i) {
  await ui.say(i === 1 ? T.cue2 : T.cue3);
  await catWalks(ui, c, i);
}

async function loopScene(ui, c) {
  const n = (Number(c.flag('c4:loops')) || 0) + 1;
  c.setFlag('c4:loops', n);
  await ui.goto('kasbah', KASBAH.gate.x, KASBAH.gate.y, KASBAH.gate.dir);
  await ui.say(n === 1 ? T.loop : T.loopAgain);
  const help = loopHelp(n);
  if (help === 'skip') {
    if (await ui.ask(T.loopSkipAsk, T.loopSkipChoices) === 1) {
      await ui.say(T.loopSkip);
      await ui.goto('kasbah', KASBAH_TOP.x, KASBAH_TOP.y, KASBAH_TOP.dir);
      await wallScene(ui, c);
      return;
    }
    await ui.say(T.loopHint);
  } else if (help === 'hint') await ui.say(T.loopHint);
  await firstCue(ui, c);
}

async function wallScene(ui, c) {
  if (f(c, 'c4:mirage')) { await hassanScene(ui, c); return; }
  if (!f(c, 'c4:wall_met')) {
    await framed(ui, async () => {
      // both shores: north over the strait first, then the man on the wall
      await lookAt(ui, KASBAH_ATLAS.x + 1, 0, { ms: 1100, hold: 500 });
      await ui.say(T.wall);
      await lookAt(ui, KASBAH_ATLAS.x, KASBAH_ATLAS.y, { ms: 600, hold: 150 });
      ui.face('c4_atlas_wall', toward(KASBAH_ATLAS, here(c)));
      await ui.wait(400);
    }, { home: 500 });
    c.setFlag('c4:wall_met');
  } else if (await ui.ask(T.mirageAgain, T.mirageChoices) !== 0) return;
  ui.respawn('tangier');
  if (await ui.fight('atlas_mirage_ch4', { id: 'atlas_mirage', town: 'tangier' }) !== 'won') return;
  await ui.wait(400);
  await ui.stamp('atlas_mirage');
  await ui.say(T.passport);
  ui.heal();
  c.setFlag('c4:mirage');
  await hassanScene(ui, c);
}

// The hinge. Quiet: one line at a time, room between them, no music cue.
async function hassanScene(ui, c) {
  ui.letterbox(true);
  try {
    ui.face('c4_atlas_wall', 'up');
    await ui.wait(600);
    // he looks out; the camera goes with him, past the wall
    await lookAt(ui, KASBAH_ATLAS.x, KASBAH_ATLAS.y - 2, { ms: 1400, hold: 300 });
    for (const line of T.hassan) {
      await ui.say([line]);
      await ui.wait(500);
    }
    await ui.wait(900);
    await ui.say(T.prayer);
    await ui.wait(1200);
    // a long fade, and the road south
    await ui.fade(900);
    await ui.panBack({ ms: 0 });
    await ui.goto('world', P.sand.edge.x, P.sand.edge.y, P.sand.edge.dir);
    await ui.wait(400);
    await ui.unfade(1300);
    await lookAt(ui, P.sand.edge.x, P.sand.edge.y + 3, { ms: 1100, hold: 500 });
    await ui.say(T.sandstorm);
    await ui.wait(500);
    await ui.panBack({ ms: 900 });
  } finally { ui.letterbox(false); }
  c.setFlag('c4:south'); // last step: the chapter is complete
}

export default {
  id: 'ch4',
  // Iberia and Morocco open; Rabat stays behind the sandstorm until Chapter 7
  opens: ['iberia', 'morocco'],

  steps: [
    { id: 'train', label: S.train, target: at(P.nice.racer.x + 1, P.nice.racer.y), done: (c) => f(c, 'c4:train') },
    { id: 'facade', label: S.facade, target: at(P.bcn.arq.x, P.bcn.arq.y + 1), done: (c) => f(c, 'c4:facade') },
    { id: 'arquitecto', label: S.arquitecto, target: at(P.bcn.arq.x, P.bcn.arq.y + 1), done: (c) => f(c, 'c4:arq') },
    { id: 'bunkers', label: S.bunkers, target: at(P.bcn.local.x, P.bcn.local.y + 1), done: (c) => f(c, 'c4:bunkers') },
    { id: 'gorge', label: S.gorge, target: at(P.malaga.guardian.x - 1, P.malaga.guardian.y), done: (c) => f(c, 'c4:gorge') },
    { id: 'kayak', label: S.kayak, target: at(P.nerja.hire.x, P.nerja.hire.y + 1), done: (c) => f(c, 'c4:kayak') },
    { id: 'frigiliana', label: S.frigiliana, target: at(P.nerja.frig.x, P.nerja.frig.y + 2), done: (c) => f(c, 'c4:frig') },
    { id: 'gate', label: S.gate, target: at(P.tangier.kasbah.x, P.tangier.kasbah.y + 2), done: (c) => f(c, 'c4:gate') },
    { id: 'fish', label: S.fish, target: at(P.tangier.friend.x, P.tangier.friend.y + 1), done: (c) => f(c, 'c4:fish') },
    { id: 'tea', label: S.tea, target: at(P.larache.stall.x, P.larache.stall.y + 2), done: (c) => f(c, 'c4:tea') },
    { id: 'cave', label: S.cave, target: at(P.tangier.cave.x, P.tangier.cave.y + 2), done: (c) => f(c, 'c4:cave') },
    { id: 'kasbah', label: S.kasbah, target: at(P.tangier.kasbah.x, P.tangier.kasbah.y + 2), done: (c) => f(c, 'c4:mirage') },
    { id: 'south', label: S.south, target: at(KASBAH_TOP.x, KASBAH_TOP.y, 'kasbah'), done: (c) => f(c, 'c4:south') },
  ],

  /** Sub-steps the HUD should name inside a beat. */
  tracker(c) {
    const st = c.story.currentStep();
    if (!st) return null;
    const map = c.state.map;
    if (st.id === 'train') return { text: L.racer, target: at(P.nice.racer.x + 1, P.nice.racer.y) };
    if (st.id === 'facade' && !f(c, 'c4:arq_met')) return { text: L.arq, target: at(P.bcn.arq.x, P.bcn.arq.y + 1) };
    if (st.id === 'bunkers') return { text: L.bunkers, target: at(P.bcn.local.x, P.bcn.local.y + 1) };
    if (st.id === 'gorge' && map === 'caminito' && !f(c, 'c4:planks')) return { text: L.planks, target: at(CAMINITO_GOAL.x0, CAMINITO_GOAL.y1, 'caminito') };
    if (st.id === 'gorge' && map === 'caminito') return { text: S.gorge, target: at(CAMINITO_GUARDIAN.x, CAMINITO_GUARDIAN.y + 1, 'caminito') };
    if (st.id === 'gorge' && !f(c, 'c4:guardian_met')) return { text: L.guardian, target: at(P.malaga.guardian.x - 1, P.malaga.guardian.y) };
    if (st.id === 'kayak' && map !== 'maro') return { text: L.kayakHire, target: at(P.nerja.hire.x, P.nerja.hire.y + 1) };
    if (st.id === 'frigiliana' && map === 'frigiliana') return { text: L.teaHouse, target: at(17, 3, 'frigiliana') };
    if (st.id === 'frigiliana') return { text: L.frigiliana, target: at(P.nerja.frig.x, P.nerja.frig.y + 2) };
    if (st.id === 'gate' && !f(c, 'c4:tangier')) return { text: L.tangier, target: at(P.tangier.kasbah.x, P.tangier.kasbah.y + 2) };
    if (st.id === 'fish' && !f(c, 'c4:larache')) return { text: L.friend, target: at(P.tangier.friend.x, P.tangier.friend.y + 1) };
    if (st.id === 'fish') return { text: L.fish, target: at(P.larache.friend.x + 1, P.larache.friend.y) };
    if (st.id === 'cave' && map !== 'hercules') return { text: L.cave, target: at(P.tangier.cave.x, P.tangier.cave.y + 2) };
    if (st.id === 'kasbah' && map === 'kasbah' && f(c, 'c4:wall_met')) return { text: S.kasbah, target: at(KASBAH_ATLAS.x, KASBAH_ATLAS.y + 1, 'kasbah') };
    if (st.id === 'kasbah' && map === 'kasbah') {
      // the next junction whose cat hasn't gone ahead yet, then the wall
      const k = KASBAH.junctions.findIndex((j, i) => !f(c, `c4:cat${i + 1}`));
      const j = KASBAH.junctions[k];
      return { text: L.wall, target: j ? at(j.approach.x, j.approach.y, 'kasbah') : at(KASBAH_TOP.x, KASBAH_TOP.y, 'kasbah') };
    }
    if (st.id === 'kasbah') return { text: L.kasbah, target: at(P.tangier.kasbah.x, P.tangier.kasbah.y + 2) };
    return null;
  },

  actors: [
    { id: 'c4_racer', map: 'world', ...P.nice.racer, dir: 'right', look: 'duelist_racer', name: 'CANAL RACER', when: (c) => before(c, 'c4:train') },
    // the trickster, always somewhere in the distance
    { id: 'c4_fig_roof', map: 'world', ...P.bcn.roof, dir: 'left', look: 'duelist_atlas', name: 'A FIGURE IN INDIGO', still: true, when: (c) => inCh4(c) && f(c, 'c4:train') && !f(c, 'c4:glance') },
    { id: 'c4_fig_gorge', map: 'caminito', ...CAMINITO_FIGURE, dir: 'up', look: 'duelist_atlas', name: 'A FIGURE IN INDIGO', still: true, when: (c) => before(c, 'c4:planks') },
    { id: 'c4_fig_cliff', map: 'maro', ...MARO_FIGURE, dir: 'down', look: 'duelist_atlas', name: 'A FIGURE IN INDIGO', still: true, when: (c) => before(c, 'c4:kayak') },
    { id: 'c4_fig_wall', map: 'world', ...P.tangier.roof, dir: 'down', look: 'duelist_atlas', name: 'ATLAS MIRAGE', still: true, when: (c) => inCh4(c) && f(c, 'c4:tangier') && !f(c, 'c4:cave') },
    // the Keepers and the locals
    { id: 'c4_arq', map: 'world', ...P.bcn.arq, dir: 'down', look: 'duelist_arq', name: 'EL ARQUITECTO', when: inCh4 },
    { id: 'c4_guardian', map: 'world', ...P.malaga.guardian, dir: 'left', look: 'duelist_gorge', name: 'GORGE GUARDIAN', when: inCh4 },
    { id: 'c4_guardian_end', map: 'caminito', ...CAMINITO_GUARDIAN, dir: 'down', look: 'duelist_gorge', name: 'GORGE GUARDIAN', when: (c) => inCh4(c) && f(c, 'c4:planks') && !f(c, 'c4:gorge') },
    { id: 'c4_hire', map: 'world', ...P.nerja.hire, dir: 'down', look: 'snorkeler', name: 'KAYAK HIRE', when: inCh4 },
    ...FRIGILIANA_DOORS.filter((d) => d.id !== 'figure').map((d) => ({ id: `c4_door_${d.id}`, map: 'frigiliana', x: d.x, y: d.y, dir: 'down', look: d.look, name: 'BLUE DOOR', still: true, when: inCh4 })),
    { id: 'c4_door_figure', map: 'frigiliana', x: 17, y: 2, dir: 'down', look: 'door_figure', name: 'INDIGO DOOR', still: true, when: (c) => before(c, 'c4:frig') },
    { id: 'c4_door_painted', map: 'frigiliana', x: 17, y: 2, dir: 'down', look: 'door_painted', name: 'PAINTED DOOR', still: true, when: (c) => inCh4(c) && f(c, 'c4:frig') },
    { id: 'c4_friend', map: 'world', ...P.tangier.friend, dir: 'right', look: 'local', name: 'OLD FRIEND', when: (c) => inCh4(c) && f(c, 'c4:gate') && !f(c, 'c4:larache') && !friendWalking },
    // (only while he walks up the street to his spot)
    { id: 'c4_friend_in', map: 'world', x: P.tangier.friend.x, y: P.tangier.friend.y + 3, dir: 'up', look: 'local', name: 'OLD FRIEND', when: (c) => inCh4(c) && friendWalking },
    { id: 'c4_friend_port', map: 'world', ...P.larache.friend, dir: 'right', look: 'local', name: 'OLD FRIEND', when: (c) => inCh4(c) && f(c, 'c4:larache') },
    ...KASBAH.junctions.map((j, i) => ({ id: `c4_cat${i + 1}`, map: 'kasbah', ...j.cat, dir: j.way, look: 'cat', name: 'MEDINA CAT', still: true, when: (c) => inCh4(c) && !f(c, `c4:cat${i + 1}`) })),
    { id: 'c4_atlas_wall', map: 'kasbah', ...KASBAH_ATLAS, dir: 'down', look: 'duelist_atlas', name: 'ATLAS MIRAGE', when: inCh4 },
  ],

  // the Keepers duel as story actors; Old Friend walks with Youssef
  hides: (c) => (inCh4(c) ? ['gorge_guardian', 'atlas_mirage', 'friend_ma'] : []),

  // Golden hour over Iberia; Tangier at noon until the cave, then dusk; the
  // sandstorm south of Larache
  areas: [
    { id: 'c4_golden', map: 'world', x0: 240, y0: 100, x1: 340, y1: 151, atmosphere: 'iberia_golden', when: (c) => inCh4(c) && f(c, 'c4:train') },
    { id: 'c4_noon', map: 'world', x0: 240, y0: 152, x1: 270, y1: 175, atmosphere: 'tangier_noon', when: (c) => inCh4(c) && !f(c, 'c4:cave') },
    { id: 'c4_dusk', map: 'world', x0: 240, y0: 152, x1: 270, y1: 175, atmosphere: 'kasbah_dusk', when: (c) => inCh4(c) && f(c, 'c4:cave') },
    { id: 'c4_larache', map: 'world', x0: 240, y0: 176, x1: 270, y1: 185, atmosphere: 'iberia_golden', when: inCh4 },
    { id: 'c4_sand', map: 'world', ...SANDSTORM_AREA, atmosphere: 'sandstorm', when: inCh4 },
    { id: 'c4_kasbah', map: 'kasbah', x0: 0, y0: 0, x1: 22, y1: 19, atmosphere: 'kasbah_dusk', when: inCh4 },
    { id: 'c4_maro', map: 'maro', x0: 0, y0: 0, x1: 23, y1: 14, atmosphere: 'iberia_golden', when: inCh4 },
    { id: 'c4_frig', map: 'frigiliana', x0: 0, y0: 0, x1: 19, y1: 13, atmosphere: 'iberia_golden', when: inCh4 },
    { id: 'c4_caminito', map: 'caminito', x0: 0, y0: 0, x1: 26, y1: 12, atmosphere: 'iberia_golden', when: inCh4 },
    // the cave is dark from the first step in (and after a reload), not only
    // once the flash run starts: the intro lines must not show the maze
    { id: 'c4_cave', map: 'hercules', x0: 0, y0: 0, x1: 40, y1: 40, visibility: CAVE_DARK, when: (c) => inCh4(c) && !f(c, 'c4:cave') },
  ],

  triggers: [
    sandstormTrigger('c4_sandstorm', (c) => inCh4(c) && !f(c, 'c4:south')),
    // the Kasbah: the cat at the next junction, and the ends of the wrong lanes
    ...KASBAH.junctions.slice(1).map((j, k) => ({
      id: `c4_cue${k + 2}`, map: 'kasbah', x0: j.approach.x, y0: j.approach.y, x1: j.approach.x, y1: j.approach.y,
      when: (c) => inCh4(c) && !f(c, 'c4:mirage') && !f(c, `c4:cat${k + 2}`),
      run: (c) => play(c, (ui) => cueScene(ui, c, k + 1)),
    })),
    ...KASBAH.loops.map((l, k) => ({
      id: `c4_loop${k + 1}`, map: 'kasbah', x0: l.x, y0: l.y, x1: l.x, y1: l.y,
      when: (c) => inCh4(c) && !f(c, 'c4:mirage'),
      run: (c) => play(c, (ui) => loopScene(ui, c)),
    })),
    { id: 'c4_wall', map: 'kasbah', x0: KASBAH.wall.x0, y0: KASBAH.wall.y1, x1: KASBAH.wall.x1, y1: KASBAH.wall.y1,
      when: (c) => inCh4(c) && !f(c, 'c4:wall_met'), run: (c) => play(c, (ui) => wallScene(ui, c)) },
  ],

  onStart: (c) => play(c, async (ui) => { ui.toast('🚆', T.start[0]); }),

  // A reload mid-set-piece: the planks, the kayak, the cave and the Kasbah
  // start again from their own beginning (each is under a minute)
  onResume(c) {
    if (!inCh4(c)) return null;
    const map = c.state.map;
    if (map === 'caminito' && f(c, 'c4:guardian_met') && !f(c, 'c4:planks')) {
      return play(c, async (ui) => {
        await ui.goto('caminito', CAMINITO_START.x, CAMINITO_START.y, CAMINITO_START.dir);
        await ui.say(T.caminitoRule);
        await planksScene(ui, c);
      });
    }
    if (map === 'maro' && f(c, 'c4:gorge') && !f(c, 'c4:kayak')) {
      return play(c, async (ui) => { await ui.goto('maro', MARO_START.x, MARO_START.y, MARO_START.dir); await paddleScene(ui, c); });
    }
    if (map === 'hercules' && f(c, 'c4:tea') && !f(c, 'c4:cave')) {
      return play(c, async (ui) => { await ui.goto('hercules', HERCULES_START.x, HERCULES_START.y, HERCULES_START.dir); await darkScene(ui, c); });
    }
    // the Mirage beaten, the road south never seen (a reload on the wall, or
    // already out on the sand during the sandstorm line): the hinge plays again
    // from the wall — the Kasbah door says "done" once c4:mirage is set
    if (f(c, 'c4:mirage') && !f(c, 'c4:south')) {
      return play(c, async (ui) => { await ui.goto('kasbah', KASBAH_TOP.x, KASBAH_TOP.y, KASBAH_TOP.dir); await hassanScene(ui, c); });
    }
    if (map === 'kasbah' && f(c, 'c4:cave') && !f(c, 'c4:mirage') && !f(c, 'c4:wall_met')) {
      return play(c, async (ui) => { await ui.goto('kasbah', KASBAH.gate.x, KASBAH.gate.y, KASBAH.gate.dir); await firstCue(ui, c); });
    }
    return null;
  },

  hooks: {
    actor(c, a) {
      if (!inCh4(c)) return false;
      if (a.id === 'c4_racer') return play(c, (ui) => trainScene(ui, c));
      if (a.id === 'c4_fig_roof') return play(c, (ui) => ui.say(T.glance));
      if (a.id === 'c4_fig_gorge' || a.id === 'c4_fig_cliff') return play(c, (ui) => ui.say(a.id === 'c4_fig_gorge' ? T.acrossGorge : T.cliffFigure));
      if (a.id === 'c4_fig_wall') return play(c, (ui) => gateScene(ui, c));
      if (a.id === 'c4_arq') return play(c, (ui) => arqScene(ui, c));
      if (a.id === 'c4_guardian') return play(c, (ui) => guardianScene(ui, c));
      if (a.id === 'c4_guardian_end') return play(c, (ui) => guardianFight(ui, c));
      if (a.id === 'c4_hire') return play(c, (ui) => kayakScene(ui, c));
      if (a.id === 'c4_door_painted') return play(c, (ui) => ui.say(T.paintedAgain));
      if (a.id.startsWith('c4_door_')) return play(c, (ui) => doorScene(ui, c, a.id.slice(8)));
      if (a.id === 'c4_friend') return play(c, (ui) => friendScene(ui, c));
      if (a.id === 'c4_friend_port') return play(c, (ui) => fishScene(ui, c));
      if (a.id.startsWith('c4_cat')) return play(c, (ui) => ui.say(T.loopHint.slice(0, 1)));
      if (a.id === 'c4_atlas_wall') return play(c, (ui) => wallScene(ui, c));
      return false;
    },
    npc(c, npc) {
      if (!inCh4(c)) return false;
      if (npc.id === 'bcn_picnicker') return play(c, (ui) => bunkersScene(ui, c, npc));
      if (npc.id === 'ferry') return play(c, (ui) => ui.say(T.ferryClosed));
      return false;
    },
    sign(c, s) {
      if (!inCh4(c)) return false;
      // the trickster turned it round: it still names the right places
      if (CH4_SIGNS[s.title] && f(c, 'c4:glance') && !f(c, 'c4:arq')) return play(c, (ui) => ui.say(T.signSwapped));
      return false;
    },
    building(c, b) {
      if (!inCh4(c)) return false;
      if (b.name === 'Basílica') return play(c, (ui) => arqScene(ui, c));
      if (b.name === 'Tangier Kasbah') return play(c, (ui) => kasbahDoor(ui, c));
      if (b.action === 'cave') return play(c, (ui) => caveScene(ui, c));
      if (b.action === 'teastall' && f(c, 'c4:fish') && !f(c, 'c4:tea')) return play(c, (ui) => teaScene(ui, c));
      if (b.action === 'teastall' && f(c, 'c4:larache') && !f(c, 'c4:fish')) return play(c, (ui) => fishScene(ui, c));
      return false;
    },
    enterTown(c, town) {
      if (!inCh4(c)) return false;
      if (town.id === 'barcelona' && !f(c, 'c4:train')) return play(c, (ui) => arriveScene(ui, c));
      if (town.id === 'tangier' && !f(c, 'c4:tangier')) return play(c, (ui) => tangierScene(ui, c));
      return false;
    },
  },
};
