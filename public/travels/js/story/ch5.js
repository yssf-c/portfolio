// ═══════════════════════════════════════════════
// CHAPTER 5 · NEW YORK — AT THE BUZZER — chapter logic.
// Text: data/story/ch5.js (foes: data/story/foes.js)
//
//   Ottawa: Tower Ace at the terminal (where the Night Before left him)
//   → the flight → tourist hour: the one-dollar slice (rest stop), the
//   subway map (js/minigames/subway.js, a weighted shortest path under a
//   40-minute clock) → the souvenir cart, the NEW YORK magnet (BUZZER
//   BEATER) → the Arena: section 112, tip-off, the first quarter → every
//   screen cuts to Director Standby, GROUND STOP, the doors lock, the
//   Collector leaves the owner's box → with Ace following (js/game/
//   follower.js): the concourse ushers (Dee, Lay, Carry-On), the service
//   tunnels (three 24-second shot-clock rooms, js/game/shotclock.js), the
//   catwalk, Lt. Final Call in the booth → centre court: Director Standby
//   (two phases, the FINAL BOARDING CALL clock) → her admission, the
//   boards go green → silence: 00:00, one game with Ace to eleven
//   (js/minigames/shootaround.js, stops at ten all) → game point: the
//   lights go out bank by bank, an hourglass, RIVAL FATE at half court →
//   the scripted duel (js/ui/duel.js run(), only its opening line re-set)
//   → blackout → the Ottawa clinic, the walking boot.
//
// The injury happens ONLY here, through ui.fate() (main.js), which refuses
// unless state.injuryStage is still 'none'. The old Paris-sticker ambush
// and the terminal's BOARD FLIGHT are legacy-campaign only.
//
// Flags (story.flags): c5:fly c5:ace40 c5:slice c5:subway c5:cart c5:doors
// c5:tipoff c5:quarter c5:lockdown c5:ushers_met c5:ushers c5:tunnels_seen
// c5:room (number) c5:tunnels c5:catwalk c5:booth_met c5:booth c5:court
// c5:standby_met c5:standby c5:quiet c5:score ('me-ace') c5:eleven
// c5:gamepoint c5:fate c5:opener (the duel's Turn-1 move id) c5:wake
// ═══════════════════════════════════════════════

import { CH5_TEXT as T, CH5_STEPS as S, CH5_LABELS as L } from '../../data/story/ch5.js';
import { CH2_TEXT } from '../../data/story/ch2.js';
import { NY_SPOTS as NY } from '../game/world/regions/newyork.js';
import {
  CONCOURSE_ENTRY, CONCOURSE_BOWL, CONCOURSE_STAFF, USHERS_AT, ARENA_ENTRY, SECTION_112, SEAT_AISLE, OWNERS_BOX, CENTRE,
  COURT_IN, LIGHT_BANKS, SCOREBOARD_AT, TUNNEL_ENTRY, TUNNEL_ROOMS, TUNNEL_TOP, CATWALK_ENTRY, CATWALK_MID, FINAL_CALL_AT, BOOTH_IN,
} from '../game/maps/arena.js';
import { play, at } from './kit.js';
import { sandstormTrigger } from './ch4.js';

const inCh5 = (c) => c.story.currentId === 'ch5';
const f = (c, k) => !!c.flag(k);
const before = (c, k) => inCh5(c) && !f(c, k);

export const CH5_SPOTS = {
  ace: { x: 144, y: 77 },              // where the Night Before left Tower Ace (the terminal doors)
  aceCourt: { x: 13, y: 17 },          // Ace by the bench after the arena empties
  fate: { x: 16, y: 12 },              // RIVAL FATE at centre court, under the dead scoreboard
  shot: { x: 16, y: 15, dir: 'up' },   // where Youssef rises for the shot
  standRest: { x: 3, y: 2, dir: 'up' }, // the concourse concession stand (the arena's rest stop)
};
const P = CH5_SPOTS;
const ARENA_MAPS = ['concourse', 'arena', 'tunnels', 'catwalk'];
const ACE_LOOK = 'duelist_ace';
const SLICE_REST = { map: 'world', x: NY.slice.x, y: NY.slice.y + 1, dir: 'up', town: 'newyork' };
const STAND_REST = { map: 'concourse', ...P.standRest, town: 'newyork' };

// ── Set pieces (plain data: the Node driver plays the same ones) ──
export const TUNNEL_RUN = {
  id: 'tunnels', map: 'tunnels', start: TUNNEL_ENTRY, rooms: TUNNEL_ROOMS,
  closed: (x) => x === 0, // the door back to the concourse seals behind you
};
/** The tunnels from room `from` (a reload mid-chain starts in the room it left off in). */
export function tunnelRun(from = 0, onRoom = null) {
  const k = Math.max(0, Math.min(TUNNEL_ROOMS.length - 1, Math.floor(Number(from) || 0)));
  return { ...TUNNEL_RUN, start: TUNNEL_ROOMS[k].entry, fromRoom: k, onRoom };
}
/** Game point: the four light banks over the court; `on` of them still lit. */
export function courtLights(on = LIGHT_BANKS.length) {
  return {
    mode: 'dark', density: 0.9, sight: 1.5, fixedSight: true,
    lights: [
      ...LIGHT_BANKS.slice(0, Math.max(0, on)).map((b, i) => ({ id: `bank${i}`, kind: 'point', x: b.x, y: b.y, r: 8, color: 'rgba(255,244,214,0.9)' })),
      { id: 'board', kind: 'point', x: CENTRE.x, y: CENTRE.y - 1, r: 2.5, color: 'rgba(242,194,62,0.8)' },
    ],
  };
}
export const DARK_COURT = courtLights(0);

/** 'me-ace' → { me, ace } (the saved score of the game to eleven). */
export function parseScore(v) {
  const m = /^(\d{1,2})-(\d{1,2})$/.exec(String(v || ''));
  return m ? { me: Math.min(10, +m[1]), ace: Math.min(10, +m[2]) } : { me: 0, ace: 0 };
}

// ── The Arena's mood, derived from the flags (re-applied after every beat,
// door and reload): Ace following, the crowd, the scoreboard, the music ──
export function arenaMood(c) {
  const g = (k) => f(c, k);
  const live = inCh5(c);
  const follower = live && g('c5:doors') && !g('c5:standby') ? ACE_LOOK : null;
  let crowd = 0;
  if (live && g('c5:doors') && !g('c5:standby')) crowd = g('c5:tipoff') && !g('c5:quarter') ? 2 : 1;
  let board = null;
  if (live && !g('c5:fate')) {
    const sc = parseScore(c.flag('c5:score'));
    if (!g('c5:tipoff')) board = { mode: 'clock', text: '12:00', me: 0, ace: 0 };
    else if (!g('c5:quarter')) board = { mode: 'clock', text: '07:12', me: 24, ace: 20 };
    else if (!g('c5:standby')) board = { mode: 'standby' };
    else if (g('c5:gamepoint')) board = { mode: 'hourglass' };
    else if (g('c5:quiet')) board = { mode: 'clock', text: '00:00', me: sc.me, ace: sc.ace };
    else board = { mode: 'green' };
  }
  // silence: the screens cut out (until the doors lock), then from Standby's fall to the clinic
  const silent = live && ((g('c5:quarter') && !g('c5:lockdown')) || (g('c5:standby') && !g('c5:wake')));
  return { follower, crowd, board, music: silent ? 'SILENT' : null, quiet: live && g('c5:standby') && !g('c5:wake') };
}
function applyMood(ui, c) {
  const m = arenaMood(c);
  ui.follower?.(ARENA_MAPS.includes(c.state.map) || c.state.map === 'world' ? m.follower : null);
  ui.crowd?.(m.crowd);
  ui.board?.(m.board);
  ui.music?.(m.music);
  ui.quiet?.(m.quiet);
}
// the mood is applied as a beat starts (a reload lands mid-beat) and again as it ends
const scene = (c, fn) => play(c, async (ui) => { applyMood(ui, c); try { await fn(ui, c); } finally { applyMood(ui, c); } });
async function go(ui, c, map, p) { await ui.goto(map, p.x, p.y, p.dir || 'down'); applyMood(ui, c); }

// ── Ottawa → New York ──
async function departScene(ui, c) {
  await ui.say(T.aceGo);
  if (await ui.ask(T.goAsk, T.goChoices) !== 0) { await ui.say(T.goLater); return; }
  await ui.drive(T.flightLabel, 'world', NY.arrive.x, NY.arrive.y, NY.arrive.dir, { vehicle: 'plane' });
  c.setFlag('c5:fly'); // landed: a reload in Manhattan never sends you back to Ottawa
  ui.respawn(SLICE_REST);
  applyMood(ui, c);
  await ui.banner('ch5');
  await ui.say(T.arrive);
  await aceScene(ui, c);
}

async function aceScene(ui, c) {
  if (!f(c, 'c5:ace40')) {
    await ui.say(T.ace40);
    await ui.say(T.aceSubway);
    await ui.say(T.lab);
    c.setFlag('c5:ace40');
    return;
  }
  if (!f(c, 'c5:cart')) { await ui.say(T.aceSubway); return; }
  await doorsScene(ui, c);
}

async function sliceScene(ui, c) {
  await ui.say(f(c, 'c5:slice') ? T.slice : [...T.sliceSign, ...T.slice]);
  ui.heal();
  ui.respawn(SLICE_REST);
  c.setFlag('c5:slice');
}

async function subwayScene(ui, c) {
  if (f(c, 'c5:cart')) { await ui.say(T.subwayDone); return; }
  if (!f(c, 'c5:ace40')) { await aceScene(ui, c); return; }
  if (await ui.ask(T.subwayAsk, T.subwayChoices) !== 0) { await ui.say(T.subwayLater); return; }
  const r = await ui.minigame('subway');
  if (!r?.won) { await ui.say(T.subwayLater); return; }
  c.setFlag('c5:subway');
  await ui.goto('world', NY.atCart.x, NY.atCart.y, NY.atCart.dir);
  await vendorScene(ui, c);
}

async function vendorScene(ui, c) {
  if (f(c, 'c5:cart')) { await ui.say(T.vendorAfter); return; }
  if (!f(c, 'c5:subway')) { await ui.say(T.cartEarly); return; }
  await ui.say(T.vendor);
  await ui.magnet('nyc_souvenir_cart');
  await ui.say(T.magnet);
  c.setFlag('c5:cart');
  await ui.say(T.back);
  await ui.goto('world', NY.back.x, NY.back.y, NY.back.dir);
}

/** The Arena doors: Ace and two tickets. */
async function doorsScene(ui, c) {
  if (!f(c, 'c5:cart')) { await ui.say(T.arenaEarly); return; }
  if (!f(c, 'c5:doors')) { await ui.say(T.aceDoors); c.setFlag('c5:doors'); }
  await go(ui, c, 'concourse', CONCOURSE_ENTRY);
}

// ── Tip-off and the first quarter ──
async function tipoffScene(ui, c, resumed = false) {
  if (f(c, 'c5:lockdown')) return;
  if (resumed) await go(ui, c, 'arena', SEAT_AISLE);
  try {
    ui.letterbox?.(true);
    // 1. Sit down in Section 112 with Tower Ace before tip-off begins!
    if (ui.seatArena) await ui.seatArena(SECTION_112, SEAT_AISLE);
    else ui.face?.('player', SEAT_AISLE.dir);

    if (!f(c, 'c5:tipoff')) {
      c.setFlag('c5:tipoff');
      applyMood(ui, c); // the crowd on its feet, the clock running
      // Hold a brief beat in Section 112 so we see Youssef & Ace settled in their seats
      ui.board({ mode: 'clock', text: '12:00', me: 0, ace: 0 });
      await ui.wait(550);
      // Start live 5v5 basketball on the real hardwood court & dolly UP from seats to centre court!
      ui.arenaShow?.({ mode: 'tipoff' });
      ui.camera(CENTRE.x, CENTRE.y, { slow: true });
      await ui.wait(1150); // Steadicam pan arrives right on the jump ball!
      ui.sound('horn');
      // Track the fast-break RIGHT so the actual right hoop & swish play out right in frame!
      ui.camera(22, CENTRE.y, { slow: true });
      await ui.wait(2150);
      ui.board({ mode: 'clock', text: '11:48', me: 2, ace: 0 });
      await ui.say(T.tipoff);
      ui.sound('horn');
      await ui.say(T.tipoffBand);
      // Pan back across midcourt for Play 2 (steal -> outlet -> corner three into the right hoop!)
      ui.camera(19, CENTRE.y, { slow: true });
      ui.board({ mode: 'clock', text: '07:12', me: 24, ace: 20 });
      await ui.wait(800);
      ui.camera(22, CENTRE.y, { slow: true });
      await ui.wait(700);
      await ui.say(T.possession);
      await ui.say(T.possession2);
    }

    // 2. Mid-play blackout: players freeze mid-stride on the hardwood, lights dim, screens cut to black!
    c.setFlag('c5:quarter');
    ui.arenaShow?.({ mode: 'freeze' });
    ui.board({ mode: 'dark' });
    ui.crowd(1);
    ui.music('SILENT');
    ui.visibility(courtLights(2));
    await ui.wait(700);
    await ui.say(T.firstQuarter);

    // 3. Camera glides tight onto the centre-hung Jumbotron -> TV static glitch, crimson hijack & slamming shutters IN-WORLD!
    ui.camera(SCOREBOARD_AT.x, SCOREBOARD_AT.y - 0.5, { slow: true });
    await ui.wait(700);
    ui.board({ mode: 'static' });
    ui.sound('bump');
    await ui.wait(650);
    ui.sound('select');
    ui.board({ mode: 'standby' });
    ui.arenaShow?.({ mode: 'lockdown_fx', shutters: false });
    await ui.wait(500);
    ui.arenaShow?.({ mode: 'lockdown_fx', shutters: true });
    await ui.wait(420);
    ui.sound('bump');
    await ui.wait(550);
    await ui.screen(T.standbyScreen, 'standby');
    ui.board({ mode: 'ground' });
    await ui.say(T.groundStop);
    await ui.say(T.boards);

    // 4. Camera smoothly glides UP to the Owner's Box to catch the Collector leaving!
    ui.arenaShow?.({ mode: 'freeze' });
    ui.visibility(null);
    ui.refresh(); // the linen suit appears
    ui.camera(OWNERS_BOX.x, OWNERS_BOX.y + 2, { slow: true });
    await ui.wait(900);
    await ui.say(T.collectorSpot);
    await ui.say(T.collector);
    await ui.walk('c5_collector', ['left', 'left', 'left'], { hide: true });
    await ui.say(T.collectorGone);

    // 5. Glide smoothly back DOWN to Section 112 -> step back into aisle -> return control!
    ui.board({ mode: 'standby' });
    ui.arenaShow?.(null);
    ui.camera(null);
    await ui.wait(850);
    if (ui.seatArena) await ui.seatArena(null, SEAT_AISLE);
    ui.letterbox?.(false);
    await ui.say(T.aceGo2);
    c.setFlag('c5:lockdown'); // Ace follows from here; the street doors are chained
    ui.respawn(STAND_REST);
  } finally {
    ui.arenaShow?.(null);
    ui.visibility(null);
    ui.camera(null);
    ui.letterbox?.(false);
  }
}

// ── The concourse: the ushers ──
async function ushersScene(ui, c) {
  if (f(c, 'c5:ushers')) { await ui.say(T.lanyard); return; }
  if (!f(c, 'c5:ushers_met')) {
    await ui.say(T.concourse);
    await ui.say(T.ushers);
    c.setFlag('c5:ushers_met');
  }
  if (await ui.ask(f(c, 'c5:ushers_tried') ? T.ushersAgain : T.ushersAsk, T.ushersChoices) !== 0) { await ui.say(T.ushersLater); return; }
  c.setFlag('c5:ushers_tried');
  ui.respawn(STAND_REST);
  if (await ui.fight('ushers_ny') !== 'won') return;
  await ui.say(T.ushersDown.slice(1)); // Dee's "Gate change!" closes the battle itself
  c.setFlag('c5:ushers');
  await ui.say(T.lanyard);
}

async function standScene(ui, c) {
  if (!f(c, 'c5:lockdown')) { await ui.say(T.standEarly); return; }
  await ui.say(T.stand);
  ui.heal();
  ui.respawn(STAND_REST);
}

// ── The service tunnels: three shot-clock rooms ──
async function tunnelsScene(ui, c, resumed = false) {
  if (f(c, 'c5:tunnels')) return;
  if (!f(c, 'c5:tunnels_seen')) {
    await ui.say(T.tunnels);
    await ui.say(T.tunnelLab);
    await ui.say(T.tunnelRule);
    c.setFlag('c5:tunnels_seen');
  } else if (resumed) await ui.say(T.tunnelRule);
  await ui.say(T.tunnelAce);
  const from = Number(c.flag('c5:room')) || 0;
  const r = await ui.run(tunnelRun(from, (i) => c.setFlag('c5:room', i)), T.shot);
  if (!r?.won) return;
  c.setFlag('c5:tunnels');
  await ui.say(T.tunnelsDone);
  await go(ui, c, 'catwalk', CATWALK_ENTRY);
  await catwalkScene(ui, c);
}

async function catwalkScene(ui, c) {
  if (f(c, 'c5:catwalk')) return;
  await ui.say(T.catwalk);
  c.setFlag('c5:catwalk');
}

// ── The booth: Lt. Final Call ──
async function boothScene(ui, c) {
  if (f(c, 'c5:booth')) { await ui.say(T.boothAce); return; }
  if (!f(c, 'c5:booth_met')) { await ui.say(T.booth); c.setFlag('c5:booth_met'); }
  if (await ui.ask(f(c, 'c5:booth_tried') ? T.boothAgain : T.boothAsk, T.boothChoices) !== 0) { await ui.say(T.boothLater); return; }
  c.setFlag('c5:booth_tried');
  ui.respawn(STAND_REST);
  if (await ui.fight('final_call') !== 'won') return;
  c.setFlag('c5:booth');
  ui.refresh();
  await ui.say(T.switchLocked);
  await ui.say(T.boothAce);
}

// ── Centre court: Director Standby ──
async function courtScene(ui, c) {
  await go(ui, c, 'arena', COURT_IN);
  if (!f(c, 'c5:court')) { await ui.say(T.court); c.setFlag('c5:court'); }
}

async function standbyScene(ui, c) {
  if (f(c, 'c5:standby')) return;
  if (!f(c, 'c5:standby_met')) {
    await ui.say(T.standby);
    await ui.say(T.standbyAce);
    c.setFlag('c5:standby_met');
    if (await ui.ask(T.standbyAsk, T.standbyChoices) !== 0) { await ui.say(T.standbyLater); return; }
  } else if (await ui.ask(T.standbyAgain, T.standbyChoices) !== 0) { await ui.say(T.standbyLater); return; }
  ui.respawn(STAND_REST);
  if (await ui.fight('director_standby', { calm: true }) !== 'won') return;
  // The buzzer. From here on: no music, no toasts, no fanfare
  ui.music('SILENT');
  ui.quiet(true);
  ui.sound('horn');
  await ui.say(T.defeat.slice(0, 1));
  ui.crowd(0);
  ui.board({ mode: 'dark' });
  await ui.wait(600);
  await ui.say(T.defeat.slice(1, 4));
  const walk = ui.walk('c5_standby', ['right', 'right', 'right', 'right', 'up', 'up', 'up', 'up'], { hide: true });
  await ui.say(T.defeat.slice(4, 5));
  await walk;
  ui.board({ mode: 'green' });
  await ui.say(T.defeat.slice(5));
  c.setFlag('c5:standby'); // Ace stops following; he walks over to the bench
  applyMood(ui, c);
  ui.refresh();
  await ui.wait(900);
  await quietScene(ui, c);
}

// ── The quiet beat ──
async function quietScene(ui, c) {
  if (!f(c, 'c5:quiet')) {
    await ui.say(T.quiet.slice(0, 1));
    c.setFlag('c5:quiet');
    applyMood(ui, c); // 00:00
    await ui.say(T.quiet.slice(1));
    await ui.say(T.ball);
  }
  await elevenScene(ui, c);
}

// ── One game with Ace ──
async function elevenScene(ui, c) {
  if (f(c, 'c5:eleven')) { await gamePointScene(ui, c); return; }
  if (await ui.ask(T.playAsk, T.playChoices) !== 0) { await ui.say(T.playLater); return; }
  const from = parseScore(c.flag('c5:score'));
  if (from.me || from.ace) await ui.say(T.aceResume(from.me, from.ace));
  else await ui.say(T.prompt);
  await ui.minigame('shootaround', {
    from,
    onScore: (me, ace) => { c.setFlag('c5:score', `${me}-${ace}`); ui.board({ mode: 'clock', text: '00:00', me, ace }); },
  });
  c.setFlag('c5:score', '10-10');
  c.setFlag('c5:eleven');
  applyMood(ui, c);
  await ui.say(T.tenAll);
  await gamePointScene(ui, c);
}

// ── Game point ──
async function gamePointScene(ui, c) {
  if (f(c, 'c5:fate')) return;
  c.setFlag('c5:gamepoint', false); // a replay starts with the lights on
  ui.visibility(null);
  await ui.goto('arena', P.shot.x, P.shot.y, P.shot.dir);
  applyMood(ui, c);
  try {
    ui.letterbox?.(true);
    // 1. Frame Youssef, the empty midnight court, and the 00:00 scoreboard
    ui.camera(CENTRE.x, CENTRE.y + 1.5, { slow: true });
    ui.arenaShow?.({ mode: 'gamepoint_dribble', phase: 'dribble' });
    await ui.wait(950); // watch the basketball bounce twice on the quiet court!
    ui.arenaShow?.({ mode: 'gamepoint_dribble', phase: 'rise' });
    await ui.say(T.gamePoint.slice(0, 1));

    // 2. Lights cut out one bank at a time — camera shifts reactively toward each dying bank!
    ui.arenaShow?.({ mode: 'gamepoint_dribble', phase: 'still' });
    ui.visibility(courtLights(LIGHT_BANKS.length));
    await ui.say(T.gamePoint.slice(1, 2));
    const bankFocus = [
      { x: 13.5, y: 11 },
      { x: 18.5, y: 11 },
      { x: 18.5, y: 14 },
      { x: 16, y: 12.5 },
    ];
    for (let on = LIGHT_BANKS.length - 1; on >= 0; on--) {
      const bf = bankFocus[LIGHT_BANKS.length - 1 - on];
      if (bf) ui.camera(bf.x, bf.y, { slow: true });
      await ui.wait(280);
      ui.sound('bump');
      ui.visibility(courtLights(on));
      await ui.wait(520);
    }

    // 3. Slow camera tilt UP onto the dark overhead scoreboard -> golden hourglass turns IN-WORLD!
    ui.camera(SCOREBOARD_AT.x, SCOREBOARD_AT.y - 0.5, { slow: true });
    await ui.wait(800);
    ui.board({ mode: 'hourglass' });
    ui.arenaShow?.({ mode: 'fate_hourglass' });
    ui.sound('select');
    await ui.wait(950);
    await ui.say(T.gamePoint.slice(2, 3));

    // 4. Smooth camera glide down to frame scoreboard, half court & Youssef -> rift & lightning manifest Rival Fate IN-WORLD!
    ui.camera(CENTRE.x, CENTRE.y + 1.2, { slow: true });
    await ui.wait(550);
    ui.arenaShow?.({ mode: 'fate_arrive' });
    await ui.wait(680);
    ui.sound('critHit');
    c.setFlag('c5:gamepoint'); // RIVAL FATE appears inside the lightning strike right on centre court!
    ui.refresh();
    await ui.wait(750);
    ui.arenaShow?.({ mode: 'fate_aura' });
    await ui.wait(450);
    await ui.say(T.gamePoint.slice(3));
  } finally {
    ui.letterbox?.(false);
    ui.camera(null);
    ui.arenaShow?.(null);
  }
  await fateScene(ui, c);
}

async function fateScene(ui, c) {
  if (!f(c, 'c5:fate')) {
    const res = await ui.fate({ opening: T.duelOpening });
    // null only if the injury already happened (a reload between the duel and
    // the flag): the boot stays, nothing fires twice
    if (res?.opener?.id) c.setFlag('c5:opener', res.opener.id);
    c.setFlag('c5:fate');
  }
  await wakeScene(ui, c);
}

// ── The clinic ──
async function wakeScene(ui, c) {
  if (f(c, 'c5:wake')) return;
  await ui.wait(700);
  await ui.say(T.wake);
  ui.respawn('ottawa');
  c.setFlag('c5:wake'); // the last step: the Chapter 6 stand-in takes over
  ui.music(null);
  ui.quiet(false);
}

export default {
  id: 'ch5',
  opens: ['newyork'],

  steps: [
    { id: 'fly', label: S.fly, target: at(P.ace.x + 1, P.ace.y), done: (c) => f(c, 'c5:fly') },
    { id: 'cart', label: S.cart, target: at(NY.subway.x, NY.subway.y + 1), done: (c) => f(c, 'c5:cart') },
    { id: 'tipoff', label: S.tipoff, target: at(SEAT_AISLE.x, SEAT_AISLE.y, 'arena'), done: (c) => f(c, 'c5:lockdown') },
    { id: 'ushers', label: S.ushers, target: at(CONCOURSE_STAFF.x, CONCOURSE_STAFF.y, 'concourse'), done: (c) => f(c, 'c5:ushers') },
    { id: 'tunnels', label: S.tunnels, target: at(TUNNEL_TOP.x, TUNNEL_TOP.y, 'tunnels'), done: (c) => f(c, 'c5:tunnels') },
    { id: 'booth', label: S.booth, target: at(BOOTH_IN.x, BOOTH_IN.y, 'catwalk'), done: (c) => f(c, 'c5:booth') },
    { id: 'standby', label: S.standby, target: at(CENTRE.x, CENTRE.y + 1, 'arena'), done: (c) => f(c, 'c5:standby') },
    { id: 'eleven', label: S.eleven, target: at(P.aceCourt.x + 1, P.aceCourt.y, 'arena'), done: (c) => f(c, 'c5:eleven') },
    { id: 'fate', label: S.fate, target: at(P.shot.x, P.shot.y, 'arena'), done: (c) => f(c, 'c5:wake') },
  ],

  /** Sub-steps the HUD should name inside a beat. */
  tracker(c) {
    const st = c.story.currentStep();
    if (!st) return null;
    const map = c.state.map;
    const inside = ARENA_MAPS.includes(map);
    if (st.id === 'fly') return { text: L.ace, target: at(P.ace.x + 1, P.ace.y) };
    if (st.id === 'cart' && !f(c, 'c5:ace40')) return { text: L.ace40, target: at(NY.aceDoors.x, NY.aceDoors.y + 1) };
    if (st.id === 'cart') return { text: L.subway, target: at(NY.subway.x, NY.subway.y + 1) };
    if (st.id === 'tipoff' && !inside) return { text: L.back, target: at(NY.aceDoors.x + 1, NY.aceDoors.y) };
    if (st.id === 'tipoff' && map === 'concourse') return { text: L.seats, target: at(CONCOURSE_BOWL.x, CONCOURSE_BOWL.y, 'concourse') };
    if (st.id === 'tipoff') return { text: L.seats, target: at(SEAT_AISLE.x, SEAT_AISLE.y, 'arena') };
    if (st.id === 'ushers' && map === 'arena') return { text: L.concourse, target: at(ARENA_ENTRY.x, ARENA_ENTRY.y + 1, 'arena') };
    if (st.id === 'ushers') return { text: L.ushers, target: at(CONCOURSE_STAFF.x, CONCOURSE_STAFF.y, 'concourse') };
    if (st.id === 'tunnels' && map !== 'tunnels') return { text: L.tunnels, target: at(CONCOURSE_STAFF.x, CONCOURSE_STAFF.y, 'concourse') };
    if (st.id === 'booth' && map !== 'catwalk') return { text: L.catwalk, target: at(TUNNEL_TOP.x, TUNNEL_TOP.y, 'tunnels') };
    if (st.id === 'booth') return { text: L.booth, target: at(BOOTH_IN.x, BOOTH_IN.y, 'catwalk') };
    if (st.id === 'standby' && map === 'catwalk') return { text: L.court, target: at(36, 5, 'catwalk') };
    if (st.id === 'eleven') return { text: L.ball, target: at(P.aceCourt.x + 1, P.aceCourt.y, 'arena') };
    if (st.id === 'fate' && map === 'world') return { text: L.clinic, target: at(P.ace.x, P.ace.y) };
    return null;
  },

  actors: [
    // Ottawa: Tower Ace by the terminal doors, two tickets (the Phase 3c stopping point)
    { id: 'c5_ace', map: 'world', ...P.ace, dir: 'right', look: ACE_LOOK, name: 'TOWER ACE', when: (c) => before(c, 'c5:fly') },
    // Manhattan
    { id: 'c5_ace_ny', map: 'world', ...NY.aceDoors, dir: 'down', look: ACE_LOOK, name: 'TOWER ACE', when: (c) => inCh5(c) && f(c, 'c5:fly') && !f(c, 'c5:doors') },
    { id: 'c5_vendor', map: 'world', ...NY.vendor, dir: 'right', look: 'vendor', name: 'VENDOR', when: (c) => inCh5(c) && f(c, 'c5:fly') },
    // the Arena
    { id: 'c5_collector', map: 'arena', ...OWNERS_BOX, dir: 'down', look: 'collector', name: 'THE COLLECTOR', when: (c) => inCh5(c) && f(c, 'c5:quarter') && !f(c, 'c5:lockdown') },
    { id: 'c5_dee', map: 'concourse', ...USHERS_AT[0], dir: 'left', look: 'dee', name: 'DEE', when: (c) => inCh5(c) && f(c, 'c5:lockdown') && !f(c, 'c5:ushers') },
    { id: 'c5_lay', map: 'concourse', ...USHERS_AT[1], dir: 'left', look: 'lay', name: 'LAY', when: (c) => inCh5(c) && f(c, 'c5:lockdown') && !f(c, 'c5:ushers') },
    { id: 'c5_goose', map: 'concourse', ...USHERS_AT[2], dir: 'left', look: 'goose', name: 'CARRY-ON', when: (c) => inCh5(c) && f(c, 'c5:lockdown') && !f(c, 'c5:ushers') },
    { id: 'c5_final_call', map: 'catwalk', ...FINAL_CALL_AT, dir: 'left', look: 'final_call', name: 'LT. FINAL CALL', when: (c) => before(c, 'c5:booth') },
    { id: 'c5_standby', map: 'arena', ...CENTRE, dir: 'down', look: 'standby', name: 'DIRECTOR STANDBY', when: (c) => inCh5(c) && f(c, 'c5:booth') && !f(c, 'c5:standby') },
    { id: 'c5_ace_court', map: 'arena', ...P.aceCourt, dir: 'right', look: ACE_LOOK, name: 'TOWER ACE', when: (c) => inCh5(c) && f(c, 'c5:standby') && !f(c, 'c5:fate') },
    { id: 'c5_fate', map: 'arena', ...P.fate, dir: 'down', look: 'fate', name: 'RIVAL FATE', still: true, when: (c) => inCh5(c) && f(c, 'c5:gamepoint') && !f(c, 'c5:fate') },
  ],

  areas: [
    // game point: the court stays dark through a reload (the scene re-lights it to replay)
    { id: 'c5_dark', map: 'arena', x0: 0, y0: 0, x1: 33, y1: 25, visibility: DARK_COURT, when: (c) => inCh5(c) && f(c, 'c5:gamepoint') && !f(c, 'c5:fate') },
  ],

  triggers: [
    // Morocco is still open from the air: the road to Rabat is still sand
    sandstormTrigger('c5_sandstorm', inCh5),
    { id: 'c5_seat', map: 'arena', x0: SEAT_AISLE.x, y0: SEAT_AISLE.y, x1: SEAT_AISLE.x, y1: SEAT_AISLE.y,
      when: (c) => inCh5(c) && f(c, 'c5:doors') && !f(c, 'c5:lockdown'), run: (c) => scene(c, tipoffScene) },
    { id: 'c5_catwalk_mid', map: 'catwalk', ...CATWALK_MID, once: true,
      when: (c) => inCh5(c) && f(c, 'c5:tunnels'), run: (c) => scene(c, (ui) => ui.say(T.catwalkAce)) },
    { id: 'c5_booth', map: 'catwalk', x0: BOOTH_IN.x, y0: BOOTH_IN.y, x1: BOOTH_IN.x, y1: BOOTH_IN.y,
      when: (c) => inCh5(c) && !f(c, 'c5:booth_met'), run: (c) => scene(c, boothScene) },
  ],

  // The Phase 3c save already stands at this chapter (the frontier ran its
  // onStart), so Tower Ace waits at the terminal as an actor; a run straight
  // out of the Night Before gets the same scene at once.
  onStart: (c) => scene(c, departScene),

  // A reload mid-chapter: re-apply the Arena's mood; restart a set piece from
  // its own beginning (the tunnels from the room they left off in, the game
  // from its saved score, game point from the top); after the blackout, wake
  onResume(c) {
    if (!inCh5(c)) return null;
    const map = c.state.map;
    const stage = c.state.injuryStage;
    if (stage && stage !== 'none' && !f(c, 'c5:wake')) {
      return scene(c, async (ui) => { if (!f(c, 'c5:fate')) c.setFlag('c5:fate'); await wakeScene(ui, c); });
    }
    if (map === 'tunnels' && f(c, 'c5:ushers') && !f(c, 'c5:tunnels')) {
      return scene(c, async (ui) => {
        const k = Math.max(0, Math.min(TUNNEL_ROOMS.length - 1, Number(c.flag('c5:room')) || 0));
        const e = TUNNEL_ROOMS[k].entry;
        await go(ui, c, 'tunnels', e);
        await tunnelsScene(ui, c, true);
      });
    }
    if (map === 'arena' && f(c, 'c5:eleven') && !f(c, 'c5:fate')) return scene(c, gamePointScene);
    if (map === 'arena' && f(c, 'c5:quiet') && !f(c, 'c5:eleven')) return scene(c, elevenScene);
    if (map === 'arena' && f(c, 'c5:standby') && !f(c, 'c5:quiet')) return scene(c, quietScene);
    if (map === 'arena' && f(c, 'c5:quarter') && !f(c, 'c5:lockdown')) return scene(c, (ui) => tipoffScene(ui, c, true));
    return scene(c, async () => {});
  },

  hooks: {
    actor(c, a) {
      if (!inCh5(c)) return false;
      if (a.id === 'c5_ace') return scene(c, departScene);
      if (a.id === 'c5_ace_ny') return scene(c, aceScene);
      if (a.id === 'c5_vendor') return scene(c, vendorScene);
      if (a.id === 'c5_dee' || a.id === 'c5_lay' || a.id === 'c5_goose') return scene(c, ushersScene);
      if (a.id === 'c5_final_call') return scene(c, boothScene);
      if (a.id === 'c5_standby') return scene(c, standbyScene);
      if (a.id === 'c5_ace_court') return scene(c, elevenScene);
      if (a.id === 'c5_fate') return scene(c, fateScene);
      if (a.id === 'c5_collector') return scene(c, (ui) => ui.say(T.collector));
      return false;
    },
    prop(c, ref) {
      if (!inCh5(c)) return false;
      if (ref.id === 'c5_slice') return scene(c, sliceScene);
      if (ref.id === 'c5_subway') return scene(c, subwayScene);
      if (ref.id === 'c5_cart') return scene(c, vendorScene);
      if (ref.id.startsWith('c5_food_')) return scene(c, standScene);
      if (ref.id === 'c5_merch') return scene(c, (ui) => ui.say(T.merch));
      if (ref.id.startsWith('c5_seat')) return f(c, 'c5:lockdown') ? scene(c, (ui) => ui.say(T.seatHint)) : scene(c, tipoffScene);
      if (ref.id === 'c5_board') return scene(c, (ui) => ui.say(f(c, 'c5:standby') ? T.boardGreen : T.boardLook));
      if (ref.id === 'c5_switch') return scene(c, (ui) => ui.say(f(c, 'c5:standby') ? T.boardGreen : f(c, 'c5:booth') ? [...T.switchLocked, ...T.boothAce] : T.booth));
      if (ref.id.startsWith('c5_console_')) return scene(c, (ui) => ui.say(T.console));
      return false;
    },
    building(c, b) {
      if (!inCh5(c)) return false;
      if (b.door === 'arena' && !f(c, 'c5:cart')) return scene(c, (ui) => ui.say(T.arenaEarly));
      return false;
    },
    door(c, ref) {
      if (!inCh5(c)) return false;
      if (ref.door === 'arena') return scene(c, doorsScene);
      switch (ref.gate) {
        case 'c5_street':
          if (f(c, 'c5:standby')) return scene(c, (ui) => ui.say(T.quiet.slice(3)));
          if (f(c, 'c5:lockdown')) return scene(c, (ui) => ui.say(T.streetLocked));
          return scene(c, (ui) => go(ui, c, 'world', { x: NY.back.x, y: NY.back.y, dir: 'down' }));
        case 'c5_bowl': return scene(c, (ui) => go(ui, c, 'arena', ARENA_ENTRY));
        case 'c5_aisle': return scene(c, (ui) => go(ui, c, 'concourse', CONCOURSE_BOWL));
        case 'c5_staff':
          if (!f(c, 'c5:lockdown')) return scene(c, (ui) => ui.say(T.staffDoorShut.slice(0, 1)));
          if (!f(c, 'c5:ushers')) return scene(c, ushersScene);
          return scene(c, async (ui) => { await go(ui, c, 'tunnels', TUNNEL_ENTRY); await tunnelsScene(ui, c); });
        case 'c5_tunnels_back':
          if (!f(c, 'c5:tunnels')) return scene(c, (ui) => ui.say(T.tunnelsLocked));
          return scene(c, (ui) => go(ui, c, 'concourse', CONCOURSE_STAFF));
        case 'c5_up':
          if (!f(c, 'c5:tunnels')) return scene(c, (ui) => ui.say(T.tunnelsLocked));
          return scene(c, async (ui) => { await go(ui, c, 'catwalk', CATWALK_ENTRY); await catwalkScene(ui, c); });
        case 'c5_down': return scene(c, (ui) => go(ui, c, 'tunnels', { ...TUNNEL_TOP, dir: 'left' }));
        case 'c5_court':
          if (!f(c, 'c5:booth')) return scene(c, boothScene);
          return scene(c, courtScene);
        default: return false;
      }
    },
    npc(c, npc) {
      if (!inCh5(c)) return false;
      if (npc.id === 'ferry') return scene(c, (ui) => ui.say(CH2_TEXT.ferryClosed));
      return false;
    },
  },
};
