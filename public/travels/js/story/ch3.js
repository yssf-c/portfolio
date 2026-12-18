// ═══════════════════════════════════════════════
// CHAPTER 3 · THE RIVIERA — chapter logic.
// Text: data/story/ch3.js
//
// Ottawa: Prof. Atlas at the Air Terminal, the Amsterdam flight →
// Amsterdam: every souvenir rack empty, the shopkeeper, the Jordaan canal
// ring (cross all seven bridges exactly once: js/game/euler.js), Keeper 5
// the Canal Racer, the CANAL stamp (Bicycle) and her last Amsterdam
// magnet → Paris: the Café Regular plans the job over the Sicilian
// (cafe minigame), a cyan magnet behind a rope, Tower Ace under the
// Eiffel Tower → Cannes: the red-carpet photo brief (js/game/photo.js) →
// Nice: the Castle Hill stakeout (telephoto on the yacht pier, the guards'
// handover), the swim lesson at Paloma Beach → Monaco: Dee & Lay on valet,
// the casino floor and CONCIERGE-9 (concierge minigame), the staff
// corridor (sight cones, js/game/stealth.js), the yacht (swim, don't take
// the gangway), the vault and the Collector (he copies the four moves
// Youssef carries at half power) → the seven magnets come home → the
// Promenade at dusk on a bicycle, nobody chasing (hand-off to Chapter 4).
//
// Every recruited piece pays off in Monaco: the invitation (Cannes) gets
// past the valets, the stakeout photos are the corridor's rotation, the
// swim lesson is the way onto the yacht, the Café Regular's chess beats
// the concierge, and the Canal Racer is the getaway (and the corridor's
// distraction if you take the skip).
// ═══════════════════════════════════════════════

import { CH3_TEXT as T, CH3_STEPS as S, CH3_LABELS as L } from '../../data/story/ch3.js';
import { play, at } from './kit.js';
import { G } from '../game/tiles.js';
import {
  CASINO_ENTRY, CASINO_STAFF, CONCIERGE_AT, CORRIDOR_START, CORRIDOR_GOAL, CORRIDOR_GUARDS, CORRIDOR_BEAT,
  YACHT_ENTRY, YACHT_QUAY, YACHT_GOAL, YACHT_GUARDS, COLLECTOR_AT, VAULT_FLOOR,
} from '../game/maps/monaco.js';
import { STOLEN_BY_COLLECTOR, framed, lookAt, toward, here } from './ch2.js';

// ── Where everything stands (world tiles unless noted) ──
export const CH3_SPOTS = {
  ottawa: { atlas: { x: 143, y: 77 }, stand: { x: 144, y: 77 } },
  amsterdam: {
    arrive: { x: 312, y: 17 }, shopkeeper: { x: 310, y: 17 }, racks: [{ x: 309, y: 17 }, { x: 311, y: 17 }],
    sign: { x: 312, y: 8 }, start: { x: 313, y: 8, dir: 'down' }, racer: { x: 318, y: 11 },
    ring: { x0: 300, y0: 4, x1: 326, y1: 19 }, canals: { x0: 305, y0: 9, x1: 321, y1: 15 },
  },
  paris: { cafe: { x: 294, y: 46 }, eiffel: { x0: 281, y0: 47, x1: 285, y1: 48 }, ace: { x: 284, y: 48 }, rope: { x: 286, y: 49 } },
  cannes: {
    judge: { x: 309, y: 104 }, start: { x: 309, y: 105, dir: 'down' },
    starlets: [{ x: 311, y: 102 }, { x: 311, y: 104 }], worker: { x: 315, y: 102 }, ropes: [{ x: 314, y: 102 }, { x: 314, y: 103 }],
    palms: [{ x: 310, y: 108 }, { x: 314, y: 108 }], yacht: { x: 314, y: 112 },
    area: { x0: 303, y0: 98, x1: 320, y1: 112 },
  },
  nice: {
    castle: { x: 332, y: 101 }, snorkeler: { x: 330, y: 109 }, paloma: { x: 339, y: 108 },
    swimStart: { x: 338, y: 109, dir: 'down' }, buoys: [{ x: 335, y: 111 }, { x: 341, y: 112 }, { x: 338, y: 113 }],
    sand: { x0: 335, y0: 109, x1: 342, y1: 109 }, rideEnd: { x0: 326, y0: 101, x1: 334, y1: 107 }, racer: { x: 328, y: 105 },
  },
  monaco: {
    door: { x: 345, y: 101 }, dee: { x: 345, y: 101 }, lay: { x: 346, y: 101 }, goose: { x: 344, y: 101 },
    harbour: { x: 346, y: 110 }, racer: { x: 347, y: 110 },
  },
};
const P = CH3_SPOTS;

const inCh3 = (c) => c.story.currentId === 'ch3';
const f = (c, k) => !!c.flag(k);
const inRect = (r, x, y) => x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1;

// ── Set-piece specs (plain data: the Node driver plays the same ones) ──
const A = P.amsterdam;
export const CANAL_RING = {
  id: 'canal_ring', map: 'world', start: A.start,
  graph: {
    banks: ['outer', 'heren', 'keizer'],
    bridges: [
      { id: 'b1', x: 309, y: 9, a: 'outer', b: 'heren', axis: 'v' },
      { id: 'b2', x: 313, y: 9, a: 'outer', b: 'heren', axis: 'v' },
      { id: 'b3', x: 317, y: 9, a: 'outer', b: 'heren', axis: 'v' },
      { id: 'b4', x: 313, y: 12, a: 'heren', b: 'keizer', axis: 'v' },
      { id: 'b5', x: 317, y: 12, a: 'heren', b: 'keizer', axis: 'v' },
      { id: 'b6', x: 313, y: 15, a: 'keizer', b: 'outer', axis: 'v' },
      { id: 'b7', x: 317, y: 15, a: 'keizer', b: 'outer', axis: 'v' },
    ],
  },
  // no swimming the canals mid-puzzle, and no wandering off the ring: every
  // water tile inside the ring is held solid (no surfing while it runs;
  // Phase 3c: the harbour inlet in the north-west corner was still open)
  closed: (x, y, world) => !inRect(A.ring, x, y) || (!CANAL_BRIDGE.has(`${x},${y}`)
    && ((inRect(A.canals, x, y) && WATER_IN_RING(x, y)) || isWaterTile(world, x, y))),
};
const CANAL_BRIDGE = new Set(CANAL_RING.graph.bridges.map((b) => `${b.x},${b.y}`));
// the canal rows and the ring's two ends (everything else in the rect is land)
function WATER_IN_RING(x, y) { return y === 9 || y === 12 || y === 15 || x === 305 || x === 321; }
function isWaterTile(world, x, y) { const g = world?.groundAt?.(x, y); return g === G.WATER || g === G.DEEP; }

const C = P.cannes;
export const RED_CARPET = {
  id: 'red_carpet', mode: 'walk', map: 'world', start: C.start, sunMs: 70000,
  frame: { w: 5, h: 4, gap: 1 },
  briefs: [{ id: 'yacht', need: 'yacht' }, { id: 'palm', need: 'palm', golden: true }, { id: 'candid', need: 'person', candid: true }],
  subjects: [
    { id: 'yacht', kind: 'yacht', ...C.yacht },
    ...C.palms.map((p, i) => ({ id: `palm${i}`, kind: 'palm', x: p.x, y: p.y - 1, h: 2 })),
    ...C.starlets.map((p, i) => ({ id: `starlet${i}`, kind: 'person', ...p, posing: true })),
    { id: 'worker', kind: 'person', ...C.worker, posing: false },
  ],
  closed: (x, y) => !inRect(C.area, x, y),
};

// the yacht pier in Monaco, seen from Castle Hill: two guards walk it and
// meet in the middle (the handover) every six seconds
export const PIER_GUARDS = [
  { id: 'pier_1', look: 'guard', kind: 'patrol', path: [[346, 111], [346, 113]], stepMs: 2000, wait: 2000 },
  { id: 'pier_2', look: 'guard', kind: 'patrol', path: [[347, 113], [347, 111]], stepMs: 2000, wait: 2000 },
];
export const STAKEOUT = {
  id: 'stakeout', mode: 'aim', map: 'world', timeMs: 40000,
  aim: { x: 341, y: 109 }, bounds: { x0: 334, y0: 103, x1: 351, y1: 115 }, frame: { w: 3, h: 3 },
  guards: PIER_GUARDS,
  briefs: [{ id: 'handover', need: 'guard', together: 2 }],
};

const N = P.nice;
export const SWIM_RUN = {
  id: 'paloma', map: 'world', start: N.swimStart, timeMs: 10000,
  checkpoints: N.buoys, goal: N.sand, marker: 'buoy',
};

export const CORRIDOR_RUN = {
  id: 'corridor', map: 'staff_corridor', start: CORRIDOR_START, goal: CORRIDOR_GOAL,
  guards: CORRIDOR_GUARDS, beatMs: CORRIDOR_BEAT,
  closed: (x, y) => (x === 0 && y === 2) || (x === 21 && y === 2),
};
export const DECK_RUN = {
  id: 'deck', map: 'yacht', start: YACHT_QUAY, goal: YACHT_GOAL, guards: YACHT_GUARDS,
  closed: (x, y) => x === 0 && (y === 5 || y === 6),
};

// ── Beats ──
async function flyScene(ui, c) {
  await ui.say(T.atlas);
  await ui.flight('amsterdam');
  c.setFlag('c3:fly'); // landed: a reload in Amsterdam never sends you back to the terminal
  ui.respawn('amsterdam');
  await ui.banner('ch3');
  // the camera finds the racks before the line does: hooks, and nothing on them
  await framed(ui, async () => {
    await lookAt(ui, A.shopkeeper.x, A.shopkeeper.y - 1, { ms: 900, hold: 500 });
    await ui.say(T.arrive);
  });
}

async function shopScene(ui, c) {
  if (f(c, 'c3:shop')) { await ui.say(T.shopAgain); return; }
  await ui.say(T.shopkeeper.slice(0, 1));
  await framed(ui, async () => {
    // "didn't even ask what the canal was called": the canal, and its sign
    await lookAt(ui, A.sign.x, A.sign.y + 1, { ms: 1100, hold: 300 });
    await ui.say(T.shopkeeper.slice(1));
  });
  c.setFlag('c3:shop');
}

async function ringScene(ui, c) {
  if (!f(c, 'c3:shop')) { await ui.say(T.ringSign); return; }
  if (!f(c, 'c3:ring_read')) {
    await ui.say(T.ringSign);
    await framed(ui, async () => {
      // the ring from above: three banks, seven bridges, the lock at the far end
      await lookAt(ui, 313, 12, { ms: 1000, hold: 300 });
      await ui.say(T.ringLab);
      await lookAt(ui, A.racer.x, A.racer.y, { ms: 800, hold: 250 });
      await ui.say(T.ringRule);
    });
    c.setFlag('c3:ring_read');
  } else await ui.say(T.ringSign);
  if (await ui.ask(T.ringAsk, T.ringChoices) !== 0) { await ui.say(T.ringLater); return; }
  const r = await ui.bridges(CANAL_RING, T.bridges);
  if (!r?.won) return;
  c.setFlag('c3:ring');
  await framed(ui, async () => {
    // by the lock, a bell: the camera goes to find who rang it
    ui.sound('bell');
    await lookAt(ui, A.racer.x, A.racer.y, { ms: 900, hold: 250 });
    await ui.say(T.ringWon);
  });
  ui.refresh();
}

async function racerScene(ui, c) {
  if (!f(c, 'c3:ring')) { await ui.say(T.racerEarly); return; }
  if (f(c, 'c3:racer_met') && await ui.ask(T.racerAgain, T.racerChoices) !== 0) return;
  if (!f(c, 'c3:racer_met')) { ui.sound('bell'); await ui.wait(300); }
  c.setFlag('c3:racer_met');
  if (await ui.fight('canal_racer_ch3', { id: 'canal_racer', town: 'amsterdam' }) !== 'won') return;
  await ui.wait(350);
  await ui.say(T.racerWon);
  await ui.stamp('canal_racer');
  await ui.say(T.stamp);
  await ui.say(T.racerMagnet);
  await ui.magnet('amsterdam_stamp');
  ui.heal();
  await ui.say(T.racerPlan.slice(0, 1));
  // she rides off south ahead of him; the bell fades down the lane
  ui.sound('bell');
  await ui.walk('c3_racer', ['down', 'down', 'down', 'down', 'down'], { ms: 140, hide: true });
  await ui.say(T.racerPlan.slice(1));
  c.setFlag('c3:racer');
}

async function cafeScene(ui, c) {
  if (!f(c, 'c3:racer')) { await ui.say(T.cafeEarly); return; }
  if (f(c, 'c3:cafe')) { await ui.say(T.cafeAgain); return; }
  await ui.say(T.cafe);
  const r = await ui.minigame('cafe');
  if (!r?.won) { await ui.say(T.cafeLater); return; }
  // the plan, one piece at a time, a click of the board between them
  await framed(ui, async () => {
    for (let i = 0; i < T.cafePlan.length; i++) {
      ui.sound('cursor');
      await ui.wait(i ? 260 : 450);
      await ui.say(T.cafePlan.slice(i, i + 1));
    }
  });
  c.setFlag('c3:cafe');
  ui.respawn('paris');
}

// Under the Eiffel Tower: up the iron first, then down to who is waiting at its feet.
async function aceScene(ui, c) {
  if (!f(c, 'c3:ace_met')) {
    await framed(ui, async () => {
      await ui.emote('!');
      await lookAt(ui, 283, 44, { ms: 1000, hold: 350 });
      await lookAt(ui, P.paris.ace.x, P.paris.ace.y, { ms: 700, hold: 150 });
      ui.face('c3_ace', toward(P.paris.ace, here(c)));
      await ui.wait(250);
      await ui.say(T.ace);
    }, { home: 500 });
    c.setFlag('c3:ace_met');
  } else if (await ui.ask(T.aceAgain, T.aceChoices) !== 0) { await ui.say(T.aceLater); return; }
  if (await ui.fight('ace_paris', { town: 'paris' }) !== 'won') return;
  await ui.wait(350);
  await ui.say(T.aceAfter);
  // he goes for croissants
  await ui.walk('c3_ace', ['left', 'left', 'up', 'up'], { hide: true });
  c.setFlag('c3:ace');
  ui.heal();
}

async function judgeScene(ui, c) {
  if (!f(c, 'c3:ace')) { await ui.say(T.judgeEarly); return; }
  if (f(c, 'c3:cannes')) { await ui.say(T.judgeDone); return; }
  if (!f(c, 'c3:judge_met')) {
    await ui.say(T.judge.slice(0, 1));
    await framed(ui, async () => {
      // the brief, as he says it: the yacht off the beach, the palms, the carpet
      await lookAt(ui, C.yacht.x, C.yacht.y - 1, { ms: 1100, hold: 250 });
      await ui.say(T.judge.slice(1));
      await lookAt(ui, C.starlets[0].x + 1, C.starlets[0].y + 1, { ms: 900, hold: 250 });
    });
    await ui.say(T.shootGuide);
    c.setFlag('c3:judge_met');
  } else if (await ui.ask(T.judgeAgain, T.judgeChoices) !== 0) return;
  ui.respawn('cannes');
  const r = await ui.shoot(RED_CARPET, T.shoot);
  if (!r?.won) return;
  await ui.wait(300);
  await ui.say(T.judgeWon);
  await ui.magnet('cannes_photo_brief');
  c.setFlag('c3:cannes');
}

async function stakeoutScene(ui, c) {
  await ui.say(T.castleSign);
  if (!f(c, 'c3:cannes')) { await ui.say(T.stakeoutEarly); return; }
  if (f(c, 'c3:stakeout')) return;
  // from the top of the hill, east along the coast to the pier, slowly
  await framed(ui, async () => {
    await ui.say(T.stakeout.slice(0, 1));
    await lookAt(ui, P.monaco.harbour.x, P.monaco.harbour.y + 1, { ms: 2200, hold: 500 });
    await ui.say(T.stakeout.slice(1));
  }, { home: 1200 });
  await ui.say(T.stakeoutGuide);
  ui.respawn('nice');
  const r = await ui.shoot(STAKEOUT, T.shots);
  if (!r?.won) return;
  await ui.say(T.stakeoutWon);
  await ui.magnet('nice_stakeout');
  c.setFlag('c3:stakeout');
}

async function snorkelerScene(ui, c) {
  if (!f(c, 'c3:stakeout')) { await ui.say(T.snorkelerEarly); return; }
  await framed(ui, async () => {
    await ui.say(T.snorkelerMeet);
    // Paloma Beach, round the headland
    await lookAt(ui, N.paloma.x, N.paloma.y, { ms: 1100, hold: 500 });
  }, { home: 900 });
  c.setFlag('c3:snork');
}

async function swimScene(ui, c) {
  if (f(c, 'c3:swim')) { await ui.say(T.swimWon); return; }
  if (!f(c, 'c3:swim_met')) {
    await ui.say(T.paloma);
    await framed(ui, async () => {
      // the three buoys out in the bay
      for (const b of N.buoys) await lookAt(ui, b.x, b.y, { ms: 520, hold: 140 });
      await ui.say(T.swimRule);
    });
    c.setFlag('c3:swim_met');
  } else if (await ui.ask(T.swimAgain, T.swimChoices) !== 0) return;
  const r = await ui.run(SWIM_RUN, T.swim);
  if (!r?.won) return;
  await ui.say(T.swimWon);
  c.setFlag('c3:swim');
  ui.heal(); // Monaco is next: Dee & Lay on valet
}

async function valetScene(ui, c) {
  if (f(c, 'c3:valet')) return;
  if (!f(c, 'c3:cannes')) { await ui.say(T.valetNoInvite); return; }
  if (!f(c, 'c3:stakeout') || !f(c, 'c3:swim')) { await ui.say(T.valet); await ui.say(T.valetNotReady); return; }
  if (!f(c, 'c3:valet_met')) {
    await framed(ui, async () => {
      // the casino steps: the uniforms, then who is inside them
      await lookAt(ui, P.monaco.lay.x, P.monaco.lay.y - 1, { ms: 700, hold: 300 });
      await ui.say(T.valet.slice(0, 2));
      ui.sound('blip');
      await ui.say(T.valet.slice(2));
    }, { home: 450 });
    c.setFlag('c3:valet_met');
  } else if (await ui.ask(T.valetAgain, T.valetChoices) !== 0) return;
  if (await ui.fight('dee_lay_valet', { town: 'monaco' }) !== 'won') return;
  await ui.wait(300);
  // the goose takes the keys and the hill; the Wreckers give chase
  const keys = ui.walk('c3_goose', ['down', 'down', 'down', 'down'], { ms: 200, hide: true });
  await ui.say(T.valetGone);
  await keys;
  await Promise.all([
    ui.walk('c3_dee', ['down', 'down', 'down', 'down'], { ms: 170, hide: true }),
    ui.walk('c3_lay', ['down', 'down', 'down', 'down'], { ms: 170, hide: true }),
  ]);
  c.setFlag('c3:valet');
  ui.heal();
}

async function casinoDoor(ui, c) {
  await ui.goto('casino', CASINO_ENTRY.x, CASINO_ENTRY.y, CASINO_ENTRY.dir);
  if (!f(c, 'c3:casino_in')) {
    // up the red aisle to the bot in the bow tie
    await framed(ui, async () => {
      await lookAt(ui, CONCIERGE_AT.x, CONCIERGE_AT.y, { ms: 1100, hold: 300 });
      await ui.say(T.casino);
    }, { home: 800 });
    c.setFlag('c3:casino_in');
  }
}

async function conciergeScene(ui, c) {
  if (f(c, 'c3:chess')) { await ui.say(T.conciergeDone); return; }
  if (!f(c, 'c3:concierge_met')) { await ui.say(T.concierge); c.setFlag('c3:concierge_met'); }
  else if (await ui.ask(T.conciergeAgain, T.conciergeChoices) !== 0) return;
  const r = await ui.minigame('concierge');
  if (!r?.won) return;
  await ui.say(T.conciergeWon);
  await ui.magnet('monaco_chess');
  await framed(ui, async () => {
    // a white glove towards the door that does not exist
    await lookAt(ui, CASINO_STAFF.x, CASINO_STAFF.y - 1, { ms: 800, hold: 200 });
    await ui.say(T.conciergeAfter);
  });
  c.setFlag('c3:chess');
}

async function staffDoor(ui, c) {
  if (!f(c, 'c3:chess')) {
    await ui.say(T.staffLocked);
    await ui.goto('casino', CASINO_STAFF.x, CASINO_STAFF.y, CASINO_STAFF.dir);
    return;
  }
  await ui.goto('staff_corridor', CORRIDOR_START.x, CORRIDOR_START.y, CORRIDOR_START.dir);
  if (!f(c, 'c3:corridor')) await corridorScene(ui, c);
}

async function corridorScene(ui, c, resumed = false) {
  if (!f(c, 'c3:corridor_seen')) {
    // the hall in one look: the patrol, the post in the alcove, the harbour door at the end
    await framed(ui, async () => {
      await ui.say(T.corridor);
      await lookAt(ui, 9, 2.5, { ms: 700, hold: 250 });
      await lookAt(ui, CORRIDOR_GOAL.x0 - 2, 3, { ms: 700, hold: 350 });
    }, { home: 800 });
    await ui.say(T.corridorRule);
    c.setFlag('c3:corridor_seen');
  } else if (resumed) await ui.say(T.corridorRule);
  const r = await ui.run(CORRIDOR_RUN, T.corridorRun);
  if (!r?.won) return;
  await ui.say(T.corridorWon);
  c.setFlag('c3:corridor');
  await ui.goto('yacht', YACHT_ENTRY.x, YACHT_ENTRY.y, YACHT_ENTRY.dir);
  await deckScene(ui, c);
}

async function deckScene(ui, c) {
  if (f(c, 'c3:deck')) return;
  // the quay, the gangway and the one man watching it
  await framed(ui, async () => {
    await ui.say(T.quay);
    await lookAt(ui, YACHT_GUARDS[0].x - 2, YACHT_GUARDS[0].y, { ms: 900, hold: 250 });
    await ui.say(T.deckRule);
  }, { home: 700 });
  const r = await ui.run(DECK_RUN, T.deckRun);
  if (!r?.won) return;
  await ui.say(T.hull);
  c.setFlag('c3:deck');
  // at the vault door: the reveal plays from where he stands
  const p = here(c);
  if (!(p.x === COLLECTOR_AT.x && (p.y === YACHT_GOAL.y0 || p.y === COLLECTOR_AT.y + 1))) {
    await ui.goto('yacht', COLLECTOR_AT.x, COLLECTOR_AT.y + 1, 'up');
  }
  await collectorScene(ui, c);
}

async function collectorScene(ui, c) {
  if (f(c, 'c3:collector')) { await ui.say(T.collectorGone); return; }
  if (!f(c, 'c3:collector_met')) {
    let k = 0;
    await framed(ui, async () => {
      // the vault: the cases first, the man with his back to us second
      ui.music('SILENT');
      ui.face('player', 'up');
      await lookAt(ui, COLLECTOR_AT.x, COLLECTOR_AT.y - 1, { ms: 1500, hold: 700 });
      await ui.say(T.vault);
      await ui.wait(700);
      ui.face('c3_collector', 'down');
      await ui.wait(500);
      await ui.say(T.collector);
      await ui.wait(800);
      k = await ui.ask(T.ownEveryCity, T.streetChoices);
      await ui.say(k === 0 ? T.nameStreet : T.giveBack);
    }, { home: 700 });
    ui.music(null);
    c.setFlag('c3:collector_met');
  } else if (await ui.ask(T.collectorAgain, T.collectorChoices) !== 0) return;
  ui.respawn('monaco');
  if (await ui.fight('collector', { town: 'monaco' }) !== 'won') return;
  ui.restore(STOLEN_BY_COLLECTOR);
  await framed(ui, async () => {
    await ui.wait(400);
    await lookAt(ui, COLLECTOR_AT.x, COLLECTOR_AT.y - 1, { ms: 700, hold: 200 });
    ui.sound('itemGet');
    await ui.say(T.restored.slice(0, 2));
    // the manifest, in silence
    ui.music('SILENT');
    await ui.panBack({ ms: 600 });
    await ui.wait(700);
    await ui.say(T.restored.slice(2));
    await ui.wait(400);
  });
  ui.music(null);
  c.setFlag('c3:collector'); // the magnets are home: a reload from here is on the Promenade
  ui.heal();
  // the getaway: out of the vault at dusk, a bell on the quay
  await ui.goto('world', P.monaco.harbour.x, P.monaco.harbour.y, 'right');
  ui.refresh(); // the dusk area and the Canal Racer at the harbour
  await framed(ui, async () => {
    await ui.wait(500);
    await ui.say(T.pocket);
    ui.sound('bell');
    ui.face('c3_racer_harbour', 'left');
    await ui.wait(400);
    await ui.say(T.hopOn);
    // west along the Promenade, all the way to Nice
    await lookAt(ui, N.racer.x + 6, N.racer.y + 2, { ms: 2200, hold: 600 });
  }, { home: 1400 });
  await ui.say(T.rideGuide);
}

async function rideEnd(ui, c) {
  await framed(ui, async () => {
    // out over the water as it goes pink, one last bell
    await lookAt(ui, N.racer.x + 2, N.racer.y + 5, { ms: 1400, hold: 500 });
    await ui.say(T.rideEnd.slice(0, 1));
    ui.sound('bell');
    await ui.wait(300);
    await ui.say(T.rideEnd.slice(1));
    await ui.wait(500);
  }, { home: 1100 });
  c.setFlag('c3:ride'); // last step: the chapter is complete
}

const before = (c, k) => inCh3(c) && !f(c, k);

export default {
  id: 'ch3',
  // only the Low Countries and France: Iberia's Keepers wait for Chapter 4
  opens: ['benelux', 'france'],

  steps: [
    { id: 'fly', label: S.fly, target: at(P.ottawa.stand.x, P.ottawa.stand.y), done: (c) => f(c, 'c3:fly') },
    { id: 'shop', label: S.shop, target: at(A.shopkeeper.x, A.shopkeeper.y + 1), done: (c) => f(c, 'c3:shop') },
    { id: 'ring', label: S.ring, target: at(A.sign.x + 1, A.sign.y), done: (c) => f(c, 'c3:ring') },
    { id: 'racer', label: S.racer, target: at(A.racer.x - 1, A.racer.y), done: (c) => f(c, 'c3:racer') },
    { id: 'cafe', label: S.cafe, target: at(P.paris.cafe.x - 1, P.paris.cafe.y + 1), done: (c) => f(c, 'c3:cafe') },
    { id: 'ace', label: S.ace, target: at(P.paris.ace.x, P.paris.ace.y), done: (c) => f(c, 'c3:ace') },
    { id: 'cannes', label: S.cannes, target: at(C.judge.x, C.judge.y + 1), done: (c) => f(c, 'c3:cannes') },
    { id: 'stakeout', label: S.stakeout, target: at(N.castle.x, N.castle.y), done: (c) => f(c, 'c3:stakeout') },
    { id: 'swim', label: S.swim, target: at(N.snorkeler.x, N.snorkeler.y - 1), done: (c) => f(c, 'c3:swim') },
    { id: 'valet', label: S.valet, target: at(P.monaco.door.x, P.monaco.door.y + 1), done: (c) => f(c, 'c3:valet') },
    { id: 'chess', label: S.chess, target: at(P.monaco.door.x, P.monaco.door.y), done: (c) => f(c, 'c3:chess') },
    { id: 'corridor', label: S.corridor, target: at(CASINO_STAFF.x, CASINO_STAFF.y, 'casino'), done: (c) => f(c, 'c3:corridor') },
    { id: 'collector', label: S.collector, target: at(COLLECTOR_AT.x, COLLECTOR_AT.y + 2, 'yacht'), done: (c) => f(c, 'c3:collector') },
    { id: 'ride', label: S.ride, target: at(N.racer.x + 1, N.racer.y), done: (c) => f(c, 'c3:ride') },
  ],

  /** Sub-steps the HUD should name inside a beat. */
  tracker(c) {
    const st = c.story.currentStep();
    if (!st) return null;
    const map = c.state.map;
    if (st.id === 'ring' && !f(c, 'c3:ring_read')) return { text: L.ringSign, target: at(A.sign.x + 1, A.sign.y) };
    if (st.id === 'racer') return { text: L.racerLock, target: at(A.racer.x - 1, A.racer.y) };
    if (st.id === 'swim' && f(c, 'c3:snork')) return { text: L.paloma, target: at(N.paloma.x, N.paloma.y + 1) };
    if (st.id === 'swim') return { text: L.snorkeler, target: at(N.snorkeler.x, N.snorkeler.y - 1) };
    if (st.id === 'chess' && map === 'casino') return { text: L.concierge, target: at(CONCIERGE_AT.x, CONCIERGE_AT.y + 1, 'casino') };
    if (st.id === 'corridor' && map === 'casino') return { text: L.staffDoor, target: at(CASINO_STAFF.x, CASINO_STAFF.y, 'casino') };
    if (st.id === 'corridor' && map !== 'staff_corridor') return { text: S.corridor, target: at(P.monaco.door.x, P.monaco.door.y) };
    if (st.id === 'collector' && map !== 'yacht') return { text: S.collector, target: at(P.monaco.door.x, P.monaco.door.y) };
    if (st.id === 'ride') return { text: L.rideNice, target: at(N.racer.x + 1, N.racer.y) };
    return null;
  },

  actors: [
    { id: 'c3_atlas', map: 'world', ...P.ottawa.atlas, dir: 'right', look: 'guide', name: 'PROF. ATLAS', when: (c) => before(c, 'c3:fly') },
    { id: 'c3_shopkeeper', map: 'world', ...A.shopkeeper, dir: 'down', look: 'shopkeeper', name: 'SHOPKEEPER', when: (c) => inCh3(c) && f(c, 'c3:fly') },
    ...A.racks.map((r, i) => ({ id: `c3_rack${i}`, map: 'world', ...r, dir: 'down', look: 'rack', name: 'SOUVENIR RACK', still: true, when: (c) => inCh3(c) && f(c, 'c3:fly') })),
    { id: 'c3_racer', map: 'world', ...A.racer, dir: 'left', look: 'duelist_racer', name: 'CANAL RACER', when: (c) => before(c, 'c3:racer') && f(c, 'c3:fly') },
    { id: 'c3_rope', map: 'world', ...P.paris.rope, dir: 'down', look: 'velvet', name: 'VELVET ROPE', still: true, when: inCh3 },
    { id: 'c3_ace', map: 'world', ...P.paris.ace, dir: 'down', look: 'duelist_ace', name: 'TOWER ACE', when: (c) => before(c, 'c3:ace') && f(c, 'c3:cafe') },
    { id: 'c3_judge', map: 'world', ...C.judge, dir: 'right', look: 'judge', name: 'JUDGE', when: inCh3 },
    ...C.starlets.map((p, i) => ({ id: `c3_starlet${i}`, map: 'world', ...p, dir: i ? 'up' : 'down', look: 'starlet', name: 'STARLET', when: inCh3 })),
    { id: 'c3_worker', map: 'world', ...C.worker, dir: 'left', look: 'worker', name: 'CARPET WORKER', when: inCh3 },
    ...C.ropes.map((p, i) => ({ id: `c3_crope${i}`, map: 'world', ...p, dir: 'down', look: 'rope', name: 'VELVET ROPE', still: true, when: inCh3 })),
    { id: 'c3_paloma', map: 'world', ...N.paloma, dir: 'down', look: 'snorkeler', name: 'COVE SNORKELER', when: (c) => inCh3(c) && f(c, 'c3:snork') },
    { id: 'c3_dee', map: 'world', ...P.monaco.dee, dir: 'down', look: 'dee', name: 'DEE', when: (c) => before(c, 'c3:valet') },
    { id: 'c3_lay', map: 'world', ...P.monaco.lay, dir: 'down', look: 'lay', name: 'LAY', when: (c) => before(c, 'c3:valet') },
    { id: 'c3_goose', map: 'world', ...P.monaco.goose, dir: 'down', look: 'goose', name: 'CARRY-ON', when: (c) => before(c, 'c3:valet') },
    { id: 'c3_concierge', map: 'casino', ...CONCIERGE_AT, dir: 'down', look: 'concierge', name: 'CONCIERGE-9', when: inCh3 },
    // his back to the door, facing his cases, until he is spoken to
    { id: 'c3_collector', map: 'yacht', ...COLLECTOR_AT, dir: 'up', look: 'collector', name: 'THE COLLECTOR', when: (c) => before(c, 'c3:collector') },
    { id: 'c3_racer_harbour', map: 'world', ...P.monaco.racer, dir: 'left', look: 'duelist_racer', name: 'CANAL RACER', when: (c) => inCh3(c) && f(c, 'c3:collector') && !f(c, 'c3:ride') },
    { id: 'c3_racer_nice', map: 'world', ...N.racer, dir: 'right', look: 'duelist_racer', name: 'CANAL RACER', when: (c) => inCh3(c) && f(c, 'c3:collector') },
  ],

  // the Atlas npc stands at the terminal instead of his office; the Canal
  // Racer duels by the lock as a story actor; the Cove Snorkeler moves to Paloma
  hides: (c) => {
    if (!inCh3(c)) return [];
    const out = [];
    if (!f(c, 'c3:fly')) out.push('prof');
    if (!f(c, 'c3:racer')) out.push('canal_racer');
    if (f(c, 'c3:snork') && !f(c, 'c3:swim')) out.push('nice_snorkeler');
    return out;
  },

  // High noon on the Riviera until the vault opens; then the Promenade at dusk
  areas: [
    { id: 'c3_noon', map: 'world', x0: 272, y0: 0, x1: 356, y1: 118, atmosphere: 'riviera_noon', when: (c) => inCh3(c) && f(c, 'c3:fly') && !f(c, 'c3:collector') },
    { id: 'c3_dusk', map: 'world', x0: 300, y0: 94, x1: 356, y1: 118, atmosphere: 'promenade_dusk', when: (c) => inCh3(c) && f(c, 'c3:collector') && !f(c, 'c3:ride') },
  ],

  triggers: [
    { id: 'c3_eiffel', map: 'world', ...P.paris.eiffel, once: true,
      when: (c) => inCh3(c) && f(c, 'c3:cafe') && !f(c, 'c3:ace') && !f(c, 'c3:ace_met'), run: (c) => play(c, (ui) => aceScene(ui, c)) },
    { id: 'c3_vault', map: 'yacht', ...VAULT_FLOOR,
      when: (c) => inCh3(c) && f(c, 'c3:deck') && !f(c, 'c3:collector') && !f(c, 'c3:collector_met'), run: (c) => play(c, (ui) => collectorScene(ui, c)) },
    { id: 'c3_ride_end', map: 'world', ...N.rideEnd,
      when: (c) => inCh3(c) && f(c, 'c3:collector') && !f(c, 'c3:ride'), run: (c) => play(c, (ui) => rideEnd(ui, c)) },
  ],

  onStart: (c) => play(c, async (ui) => { ui.toast('🎫', T.start[0]); }),

  // A reload mid-heist: the corridor (or the deck) starts again from its door
  onResume(c) {
    if (!inCh3(c)) return null;
    const map = c.state.map;
    if (map === 'staff_corridor' && f(c, 'c3:chess') && !f(c, 'c3:corridor')) {
      return play(c, async (ui) => {
        await ui.goto('staff_corridor', CORRIDOR_START.x, CORRIDOR_START.y, CORRIDOR_START.dir);
        await corridorScene(ui, c, true);
      });
    }
    if (map === 'yacht' && f(c, 'c3:corridor') && !f(c, 'c3:deck')) {
      return play(c, async (ui) => { await ui.goto('yacht', YACHT_QUAY.x, YACHT_QUAY.y, YACHT_QUAY.dir); await deckScene(ui, c); });
    }
    return null;
  },

  hooks: {
    actor(c, a) {
      if (!inCh3(c)) return false;
      if (a.id === 'c3_atlas') return play(c, (ui) => flyScene(ui, c));
      if (a.id === 'c3_shopkeeper') return play(c, (ui) => shopScene(ui, c));
      if (a.id.startsWith('c3_rack')) return play(c, (ui) => ui.say(T.rack));
      if (a.id === 'c3_racer') return play(c, (ui) => racerScene(ui, c));
      if (a.id === 'c3_rope') return play(c, (ui) => ui.say(T.rope));
      if (a.id === 'c3_ace') return play(c, (ui) => aceScene(ui, c));
      if (a.id === 'c3_judge') return play(c, (ui) => judgeScene(ui, c));
      if (a.id === 'c3_starlet0') return play(c, (ui) => ui.say(T.starlet));
      if (a.id === 'c3_starlet1') return play(c, (ui) => ui.say(T.starlet2));
      if (a.id === 'c3_worker') return play(c, (ui) => ui.say(T.worker));
      if (a.id.startsWith('c3_crope')) return play(c, (ui) => ui.say(T.worker));
      if (a.id === 'c3_paloma') return play(c, (ui) => swimScene(ui, c));
      if (a.id === 'c3_dee' || a.id === 'c3_lay' || a.id === 'c3_goose') return play(c, (ui) => valetScene(ui, c));
      if (a.id === 'c3_concierge') return play(c, (ui) => conciergeScene(ui, c));
      if (a.id === 'c3_collector') return play(c, (ui) => collectorScene(ui, c));
      if (a.id === 'c3_racer_harbour') return play(c, (ui) => ui.say(T.rideAgain));
      if (a.id === 'c3_racer_nice') return play(c, (ui) => (f(c, 'c3:ride') ? ui.say(T.rideAgain) : rideEnd(ui, c)));
      return false;
    },
    npc(c, npc) {
      if (!inCh3(c)) return false;
      if (npc.id === 'prof') return play(c, (ui) => ui.say(T.start));
      if (npc.id === 'paris_barista' && !f(c, 'c3:cafe')) return play(c, (ui) => cafeScene(ui, c));
      if (npc.id === 'paris_barista') return play(c, (ui) => ui.say(T.cafeAgain));
      if (npc.id === 'nice_snorkeler' && !f(c, 'c3:snork')) return play(c, (ui) => snorkelerScene(ui, c));
      if (npc.id === 'ferry') return play(c, (ui) => ui.say(T.ferryClosed));
      return false;
    },
    sign(c, s) {
      if (inCh3(c) && s.title === 'JORDAAN' && !f(c, 'c3:ring')) return play(c, (ui) => ringScene(ui, c));
      return false;
    },
    building(c, b) {
      if (inCh3(c) && b.name === 'Castle Hill') return play(c, (ui) => stakeoutScene(ui, c));
      return false;
    },
    prop(c, ref) {
      if (!inCh3(c)) return false;
      if (ref.kind === 'slot') return play(c, (ui) => ui.say(T.slots));
      if (ref.kind === 'felt') return play(c, (ui) => ui.say(T.felt));
      if (ref.kind === 'vault') return play(c, (ui) => ui.say(f(c, 'c3:collector') ? T.collectorGone : T.vault));
      return false;
    },
    door(c, ref) {
      if (!inCh3(c)) return false;
      if (ref.door === 'casino') return play(c, (ui) => (f(c, 'c3:valet') ? casinoDoor(ui, c) : valetScene(ui, c)));
      if (ref.gate === 'c3_staff') return play(c, (ui) => staffDoor(ui, c));
      if (ref.gate === 'c3_corridor_out' && f(c, 'c3:corridor') && !f(c, 'c3:deck')) {
        return play(c, async (ui) => { await ui.goto('yacht', YACHT_ENTRY.x, YACHT_ENTRY.y, YACHT_ENTRY.dir); await deckScene(ui, c); });
      }
      return false;
    },
  },
};
