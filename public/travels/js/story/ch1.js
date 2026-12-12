// ═══════════════════════════════════════════════
// CHAPTER 1 · THE PACIFIC CROSSING — chapter logic.
// Text: data/story/ch1.js
//
// YVR Carousel 2 (Dee & Lay, the lens cap) → three surfboards (Granville
// Market stall · Departure Bay carousel · the Fisherman's Wharf seal) ·
// the seawall lap (VANCOUVER magnet) · Keeper 1, the Bar Judge (door
// puzzle + CUSTARD LAYER, CUSTARD STAMP, NANAIMO magnet, Second Stomach) ·
// Cathedral Grove in fog (the raccoon) · LOCALS ONLY: wax, sets, the
// plunge (the one battle) · Keeper 2, the Tide Warden on the sandbar
// (SWELL STAMP → Surf, TOFINO magnet) · the bonfire memory · home.
// ═══════════════════════════════════════════════

import { CH1_TEXT as T, CH1_STEPS as S } from '../../data/story/ch1.js';
import { play, at, count } from './kit.js';

// Pacific (world tiles)
export const CH1_SPOTS = {
  landing: { x: 54, y: 48 },              // Vancouver fly point
  carousel: { dee: { x: 52, y: 44 }, lay: { x: 53, y: 44 }, goose: { x: 54, y: 44 }, crew: { x: 55, y: 47 } },
  vendor: { x: 58, y: 54 },               // below Granville Market
  seal: { x: 39, y: 123 },                // end of the Fisherman's Wharf pier
  judge: { x: 29, y: 43 },                // beside the Nanaimo Bakery door
  grove: { x0: 14, y0: 76, x1: 28, y1: 84 },
  locals: { l1: { x: 8, y: 79 }, l2: { x: 6, y: 81 }, l3: { x: 7, y: 83 } },
  crewCox: { x: 10, y: 83 },
  sandbar: { player: { x: 4, y: 80 }, warden: { x: 3, y: 80 } },
  beach: { x: 6, y: 80 },
  bonfire: { x0: 5, y0: 83, x1: 10, y1: 87 },
  // a ring around the fire at (8,85): nobody stands directly on top of or behind the flames
  fire: { crew: { x: 9, y: 85 }, warden: { x: 9, y: 84 }, l1: { x: 7, y: 86 }, l2: { x: 9, y: 86 }, l3: { x: 8, y: 87 } },
};
const P = CH1_SPOTS;
const BOARDS = ['c1:board1', 'c1:board2', 'c1:board3'];
const boards = (c) => count(c, BOARDS);
const TESTS = ['c1:wax', 'c1:sets', 'c1:plunge'];
const tests = (c) => count(c, TESTS);
const inCh1 = (c) => c.story.currentId === 'ch1';
const audited = (c) => !!c.flag('c1:audit');

async function audit(ui, c) {
  if (!c.flag('c1:arrived')) { await ui.say(T.arrive); c.setFlag('c1:arrived'); }
  else if (await ui.ask(T.auditAgain, T.auditChoices) !== 0) return;
  const r = await ui.fight('dee_lay', { town: 'vancouver' });
  if (r !== 'won') return;
  c.setFlag('c1:audit');
  // the battle said "Gate change! Run for Terminal B!" / "We don't even HAVE a Terminal B!"
  await Promise.all([
    ui.walk('dee', ['left', 'left', 'left', 'up', 'up', 'up', 'up'], { hide: true }),
    ui.walk('lay', ['left', 'left', 'left', 'left', 'up', 'up', 'up', 'up'], { hide: true }),
  ]);
  await ui.say(T.auditWon.slice(2, 3));
  await ui.walk('goose', ['left', 'left', 'left', 'left', 'left', 'up', 'up', 'up', 'up'], { hide: true });
  c.setFlag('lens_cap_missing');
  await ui.say(T.auditWon.slice(3));
}

async function gotBoard(ui, c, flag, lines) {
  await ui.say(lines);
  c.setFlag(flag);
  const n = boards(c);
  ui.toast('🏄', T.boardGot(n));
  if (n === 3) await ui.say(T.boardsAll);
}

async function barJudge(ui, c) {
  if (c.flag('c1:judge')) { await ui.say(T.judgeLater); return; }
  if (!c.flag('c1:trail')) {
    await ui.say(['SIGN: ' + T.trailSign, ...T.judgeIntro]);
    const r = await ui.minigame('bakery');
    if (!r.won) return;
    await ui.say(T.judgeRight);
    c.setFlag('c1:trail');
  } else if (await ui.ask(T.judgeRetry, T.judgeRetryChoices) !== 0) return;
  const r = await ui.fight('bar_judge', { town: 'nanaimo' }); // intro + 9.5/10 verdict are battle lines
  if (r !== 'won') return;
  await ui.stamp('bar_judge');
  await ui.say(T.stomach);
  await ui.magnet('nanaimo_stamp');
  c.setFlag('c1:judge');
}

async function local1(ui, c) {
  if (boards(c) < 3) { await ui.say(T.needBoards); return; }
  if (c.flag('c1:wax')) { await ui.say(T.local1After); return; }
  await ui.say(T.local1);
  const r = await ui.minigame('wax');
  if (!r.won) { await ui.say(T.local1Retry); return; }
  await ui.say(T.local1Pass);
  c.setFlag('c1:wax');
}

async function paddleOut(ui, c) {
  if (await ui.ask(T.paddleAsk, T.paddleChoices) !== 0) return;
  await ui.say(T.paddle);
  await ui.goto('world', P.sandbar.player.x, P.sandbar.player.y, 'left');
}

async function local2(ui, c) {
  if (!c.flag('c1:wax')) { await ui.say(T.local2Wait); return; }
  if (c.flag('c1:sets')) {
    await ui.say(T.local2After);
    if (c.flag('c1:plunge') && !c.flag('c1:warden')) await paddleOut(ui, c);
    return;
  }
  await ui.say(T.local2);
  const r = await ui.minigame('sets');
  if (!r.won) { await ui.say(T.local2Retry); return; }
  await ui.say(T.local2Pass);
  c.setFlag('c1:sets');
}

async function local3(ui, c) {
  if (!c.flag('c1:sets')) { await ui.say(T.local3Wait); return; }
  if (c.flag('c1:plunge')) {
    await ui.say(T.local3After);
    if (!c.flag('c1:warden')) await paddleOut(ui, c);
    return;
  }
  if (await ui.ask(T.local3Ask, T.local3Choices) !== 0) { await ui.say(T.local3No); return; }
  await ui.say(T.splash);
  const lost = ui.hurt(15);
  if (lost) ui.toast('🥶', T.plungeHp(lost));
  const r = await ui.fight('local_plunge', { town: 'tofino' });
  if (r !== 'won') return; // "Teeth chattering, still standing." is the battle's victory line
  c.setFlag('c1:plunge');
  await paddleOut(ui, c);
}

async function warden(ui, c) {
  if (c.flag('c1:warden')) { await ui.say(T.wardenAfter); return; }
  await ui.say(T.warden);
  if (await ui.ask(T.wardenAsk, T.wardenChoices) !== 0) {
    await ui.say(T.wardenBack);
    await ui.goto('world', P.beach.x, P.beach.y, 'right');
    return;
  }
  const r = await ui.fight('tide_warden_ch1', { id: 'tide_warden', town: 'tofino' });
  if (r !== 'won') return;
  await ui.say(T.wardenWon);
  await ui.stamp('tide_warden');
  await ui.magnet('tofino_stamp');
  c.setFlag('c1:warden');
  await ui.say(T.bonfireCall);
  await ui.goto('world', P.beach.x, P.beach.y + 2, 'down');
}

async function bonfire(ui, c) {
  ui.atmosphere('bonfire_night', { map: 'world', x0: 0, y0: 66, x1: 30, y1: 96 });
  await ui.say(T.bonfire);
  c.setFlag('c1:fire_locals'); // the Locals walk up to the fire
  ui.refresh();
  await ui.say(T.locals);
  await ui.say(T.wardenFire);
  await ui.say(T.camera);
  await ui.photo('photo_tofino');
  c.setFlag('c1:bonfire');
  await homeChoice(ui, c);
}

async function homeChoice(ui, c) {
  const k = await ui.ask(T.homeAsk, T.homeChoices);
  if (k === 0) {
    await ui.say(T.flyHome);
    ui.atmosphere(null);
    await ui.flight('ottawa', { map: 'house', x: 5, y: 6, dir: 'up' });
    c.setFlag('c1:home'); // last step: on to the Delayed interlude
  } else {
    await ui.say(T.walkHome);
    c.setFlag('c1:walk');
  }
}

const atFire = (c) => !!c.flag('c1:fire_locals');

export default {
  id: 'ch1',

  steps: [
    { id: 'audit', label: S.audit, target: at(P.carousel.lay.x, P.carousel.lay.y + 1), done: audited },
    { id: 'seawall', label: S.seawall, target: at(49, 45), done: (c) => !!c.flag('c1:seawall') },
    { id: 'boards', label: (c) => S.boards(boards(c)),
      target: (c) => (!c.flag('c1:board1') ? at(P.vendor.x, P.vendor.y + 1) : !c.flag('c1:board2') ? at(34, 42) : at(P.seal.x - 1, P.seal.y)),
      done: (c) => boards(c) === 3 },
    { id: 'bar_judge', label: S.bar_judge, target: at(P.judge.x, P.judge.y + 1), done: (c) => !!c.flag('c1:judge') },
    { id: 'grove', label: S.grove, target: at(21, 80), done: (c) => !!c.flag('c1:grove') || c.state.hasVisitedTown('tofino') },
    { id: 'locals', label: (c) => S.locals(tests(c)),
      target: (c) => (!c.flag('c1:wax') ? at(P.locals.l1.x + 1, P.locals.l1.y) : !c.flag('c1:sets') ? at(P.locals.l2.x + 1, P.locals.l2.y) : at(P.locals.l3.x + 1, P.locals.l3.y)),
      done: (c) => tests(c) === 3 },
    { id: 'warden', label: S.warden, target: at(P.sandbar.player.x, P.sandbar.player.y), done: (c) => !!c.flag('c1:warden') },
    { id: 'bonfire', label: S.bonfire, target: at(7, 84), done: (c) => !!c.flag('c1:bonfire') },
    { id: 'home', label: S.home, target: at(140, 74), done: (c) => !!c.flag('c1:home') },
  ],

  actors: [
    // Carousel 2
    { id: 'dee', map: 'world', ...P.carousel.dee, dir: 'down', look: 'dee', name: 'DEE', when: (c) => inCh1(c) && !audited(c) },
    { id: 'lay', map: 'world', ...P.carousel.lay, dir: 'down', look: 'lay', name: 'LAY', when: (c) => inCh1(c) && !audited(c) },
    { id: 'goose', map: 'world', ...P.carousel.goose, dir: 'down', look: 'goose', name: 'CARRY-ON', when: (c) => inCh1(c) && !audited(c) },
    { id: 'crew', map: 'world', ...P.carousel.crew, dir: 'left', look: 'crew', name: 'CREW', when: (c) => inCh1(c) && boards(c) < 3 },
    // The three boards
    { id: 'vendor', map: 'world', ...P.vendor, dir: 'up', look: 'vendor', name: 'VENDOR', when: (c) => c.story.isComplete('prologue') },
    { id: 'seal', map: 'world', ...P.seal, dir: 'left', look: 'seal', name: 'HARBOUR SEAL', still: true, when: (c) => c.story.isComplete('prologue') },
    // Keeper 1
    { id: 'bar_judge', map: 'world', ...P.judge, dir: 'down', look: 'bar_judge', name: 'BAR JUDGE', when: (c) => c.story.isComplete('prologue') },
    // Cox Bay: the Locals on the beach (then at the fire)
    { id: 'local1', map: 'world', ...P.locals.l1, dir: 'down', look: 'local1', name: 'LOCAL 1', when: (c) => !atFire(c) && c.story.isComplete('prologue') },
    { id: 'local2', map: 'world', ...P.locals.l2, dir: 'left', look: 'local2', name: 'LOCAL 2', when: (c) => !atFire(c) && c.story.isComplete('prologue') },
    { id: 'local3', map: 'world', ...P.locals.l3, dir: 'right', look: 'local3', name: 'LOCAL 3', when: (c) => !atFire(c) && c.story.isComplete('prologue') },
    { id: 'crew_cox', map: 'world', ...P.crewCox, dir: 'left', look: 'crew', name: 'CREW', when: (c) => inCh1(c) && audited(c) && !c.flag('c1:warden') },
    // Keeper 2 on the sandbar
    { id: 'warden', map: 'world', ...P.sandbar.warden, dir: 'right', look: 'duelist_tide', name: 'TIDE WARDEN', when: (c) => !c.flag('c1:warden') && c.story.isComplete('prologue') },
    // The bonfire
    { id: 'crew_fire', map: 'world', ...P.fire.crew, dir: 'left', look: 'crew', name: 'CREW', when: (c) => !!c.flag('c1:warden') },
    { id: 'warden_fire', map: 'world', ...P.fire.warden, dir: 'left', look: 'duelist_tide', name: 'TIDE WARDEN', when: atFire },
    { id: 'local1_fire', map: 'world', ...P.fire.l1, dir: 'right', look: 'local1', name: 'LOCAL 1', when: atFire },
    { id: 'local2_fire', map: 'world', ...P.fire.l2, dir: 'left', look: 'local2', name: 'LOCAL 2', when: atFire },
    { id: 'local3_fire', map: 'world', ...P.fire.l3, dir: 'up', look: 'local3', name: 'LOCAL 3', when: atFire },
  ],

  triggers: [
    // Cathedral Grove: fog, old cedars, a raccoon
    { id: 'c1_grove', map: 'world', ...P.grove, when: (c) => inCh1(c) && !c.flag('c1:grove'),
      run: (c) => play(c, async (ui) => {
        ui.atmosphere('grove_fog', { map: 'world', ...P.grove });
        await ui.say(['SIGN: ' + T.groveSign, ...T.grove]);
        await ui.emote('!');
        await ui.say(T.raccoon);
        ui.toast('🦝', 'Granola bar: gone.');
        c.setFlag('c1:grove');
      }) },
    // The bonfire, once the stamp is earned
    { id: 'c1_bonfire', map: 'world', ...P.bonfire, when: (c) => inCh1(c) && !!c.flag('c1:warden') && !c.flag('c1:bonfire'),
      run: (c) => play(c, (ui) => bonfire(ui, c)) },
  ],

  onStart: (c) => play(c, async (ui) => {
    ui.respawn('vancouver');
    await ui.banner('ch1');
    if (!audited(c)) await audit(ui, c);
  }),

  hooks: {
    actor(c, a) {
      switch (a.id) {
        case 'dee': case 'lay': case 'goose': return play(c, (ui) => audit(ui, c));
        case 'crew': return play(c, (ui) => ui.say(audited(c) ? T.crewHint : T.arrive.slice(0, 1)));
        case 'crew_cox': return play(c, (ui) => ui.say(boards(c) < 3 ? [T.crewBoards(boards(c))] : T.crewReady));
        case 'vendor': return play(c, async (ui) => {
          if (!audited(c) || c.flag('c1:board1')) { await ui.say(T.vendorAfter); return; }
          await gotBoard(ui, c, 'c1:board1', T.board1);
        });
        case 'seal': return play(c, async (ui) => {
          if (!audited(c) || c.flag('c1:board3')) { await ui.say(T.sealAfter); return; }
          await gotBoard(ui, c, 'c1:board3', T.board3);
        });
        case 'bar_judge': return play(c, (ui) => barJudge(ui, c));
        case 'local1': return play(c, (ui) => local1(ui, c));
        case 'local2': return play(c, (ui) => local2(ui, c));
        case 'local3': return play(c, (ui) => local3(ui, c));
        case 'warden': return play(c, (ui) => warden(ui, c));
        case 'crew_fire': return play(c, async (ui) => {
          if (!c.flag('c1:bonfire')) { await bonfire(ui, c); return; }
          if (!inCh1(c)) { await ui.say(T.bonfireAfter); return; }
          await homeChoice(ui, c);
        });
        case 'warden_fire': return play(c, (ui) => ui.say(T.wardenFire));
        case 'local1_fire': case 'local2_fire': case 'local3_fire': return play(c, (ui) => ui.say(T.bonfireAfter));
        default: return false;
      }
    },

    building(c, b) {
      if (b.name === 'Departure Bay Ferry' && audited(c)) {
        return play(c, async (ui) => {
          if (c.flag('c1:board2')) { await ui.say(T.ferryAfter); return; }
          await gotBoard(ui, c, 'c1:board2', T.board2);
        });
      }
      if (b.action === 'bakery') return play(c, (ui) => barJudge(ui, c));
      return false;
    },

    sign(c, s) {
      if (s.title === 'STANLEY PARK SEAWALL') {
        return play(c, async (ui) => {
          if (c.flag('c1:seawall')) { await ui.say(T.seawallAgain); return; }
          await ui.say(['SIGN: ' + T.seawallSign, ...T.seawallMood]);
          if (await ui.ask(T.seawallAsk, T.seawallChoices) !== 0) return;
          const r = await ui.minigame('seawall');
          if (!r.won) { await ui.say(T.seawallMiss); return; }
          await ui.say(T.seawallDone);
          await ui.magnet('vancouver_seawall');
          c.setFlag('c1:seawall');
        });
      }
      if (s.title === 'LOCALS ONLY') return play(c, (ui) => ui.say(['SIGN: ' + T.localsSign]));
      if (s.title === 'CATHEDRAL GROVE') return play(c, (ui) => ui.say(['SIGN: ' + T.groveSign]));
      if (s.route === 'route_1' && s.title?.startsWith('ROUTE 1')) return play(c, (ui) => ui.say(['SIGN: ' + T.rockiesSign]));
      return false;
    },

    enterTown(c, town) {
      // Walking Route 1 home ends the chapter at the Ottawa town line
      if (town.id === 'ottawa' && c.flag('c1:bonfire') && !c.flag('c1:home')) return play(c, async () => { c.setFlag('c1:home'); });
      return false;
    },
  },
};
