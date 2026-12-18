// ═══════════════════════════════════════════════
// EPILOGUE — chapter logic. Text: data/story/epilogue.js. The reel:
// js/game/credits.js (pure) played by js/ui/credits.js.
//
//   Rabat       the camera holds on the bench facing the Hassan Tower, no
//               Youssef in the frame: Prof. Atlas with the yellowed pass,
//               Director Standby in a gate agent's coat walking up. Three
//               lines, nothing else.
//   Credits     over the player's own A7III postcards, in the order taken
//   Ottawa      the full fridge, one outline with no city; a knock: the
//               crew, Tower Ace, Prof. Atlas and Lab Mate with a handmade
//               OTTAWA magnet → HOMEWARD BOUND; the croissant, handed over
//   Driveway    Ace tosses the ball; the hoop says nothing; hold and
//               release: it always goes in. The last input of the game.
//   Final card  "Some stories are worth finishing late."
//   Free roam   home in Ottawa, the whole world open, every ability,
//               Fly anywhere visited (the postgame frontier's stand-in)
//
// Quiet from the bench to the final card: no toasts, no level-up fanfare
// (ui.quiet); the bench and the credits hide the HUD and Youssef
// (ui.cinema). After the credits the quiet keeps the HUD (and the HOME card
// in it) on screen: ui.quiet(true, { hud: true }). Flags: ep:start ep:bench ep:credits ep:fridge ep:knock
// ep:ball ep:done
// ═══════════════════════════════════════════════

import { EPILOGUE_TEXT as T, EPILOGUE_STEPS as S } from '../../data/story/epilogue.js';
import { ABILITIES } from '../../data/abilities.js';
import { play, at } from './kit.js';
import { hold, look, back, framed, reduced } from './direct.js';

const inEp = (c) => c.story.currentId === 'epilogue';
const KEEP_HUD = { hud: true }; // after the credits: quiet, with the HUD on screen
const f = (c, k) => !!c.flag(k);
/** The friends are in the house (from the knock until they all go out to the driveway). */
const home = (c) => inEp(c) && f(c, 'ep:door') && !f(c, 'ep:knock');

export const EP_SPOTS = {
  bench: { x: 254, y: 199 },
  atlas: { x: 253, y: 199, dir: 'right' },
  standby: { x: 255, y: 202, dir: 'up' },
  standbySeat: { x: 255, y: 200 },
  hidden: { x: 260, y: 195, dir: 'right' },     // Youssef, out of the frame (the photo spot)
  fridge: { x: 10, y: 3, dir: 'up' },
  homeIn: { x: 5, y: 6, dir: 'up' },
  crew: { x: 4, y: 6, dir: 'right' },
  lab: { x: 5, y: 5, dir: 'right' },
  ace: { x: 6, y: 6, dir: 'up' },
  prof: { x: 7, y: 6, dir: 'up' },
  matL: { x: 5, y: 7 }, matR: { x: 6, y: 7 },  // the doormat, where each one steps in
  driveway: { x: 132, y: 72, dir: 'left' },
  aceDrive: { x: 134, y: 72, dir: 'left' },
  hoop: { x: 131, y: 71 },
  shot: { x: 131, y: 72, dir: 'up' },
  tower: { x: 261.5, y: 193.5 },                // the Hassan Tower, in the last sun
  benchView: { x: 254.5, y: 199.5 },            // the frame on the bench
  door: { x: 5.5, y: 6.5 },                     // the house door, from inside
};
const P = EP_SPOTS;
const HOME_REST = { map: 'house', x: 2, y: 3, dir: 'down', town: 'ottawa' };

// ── Rabat, the bench ──
// One unbroken shot. The shutter of the last photo hands over; Youssef and
// the HUD step out of frame under a dip, and the frame opens on the tower in
// the sunset. The camera comes slowly down to the bench, where Prof. Atlas
// sits alone; Director Standby walks up the path; three lines, with room
// between them; she sits; the camera holds on the two of them; the sunset
// goes to black, and the credits come up out of the black.
async function benchScene(ui, c) {
  if (f(c, 'ep:bench')) return;
  c.setFlag('ep:start');
  ui.quiet?.(true);
  ui.music?.('SILENT'); // (Phase 6) the bench: no music, only the city
  ui.respawn(HOME_REST);
  await ui.wait?.(1); // the chapter card (CH7 COMPLETE · EPILOGUE) finishes first
  ui.letterbox?.(true);
  ui.atmosphere?.('rabat_sunset');
  ui.refresh?.();
  const toTower = look(ui, P.tower.x, P.tower.y, 900);
  await ui.cinema?.(true); // under the dip: the camera lands on the tower
  await toTower;
  await hold(ui, 1500);
  await look(ui, P.benchView.x, P.benchView.y, 2800); // down the minaret, across the square, to the bench
  await hold(ui, 1300); // Atlas, alone, the pass on his knee
  await ui.walk?.('ep_standby', ['up', 'up'], { ms: 640 });
  ui.face?.('ep_standby', 'left');
  ui.face?.('ep_atlas', 'right');
  await hold(ui, 900);
  await ui.say(T.late);
  await hold(ui, 800);
  await ui.say(T.seat);
  await hold(ui, 700);
  ui.decor?.({ pass: P.bench });
  await hold(ui, 900);
  await ui.say(T.kept);
  await hold(ui, 500);
  await ui.walk?.('ep_standby', ['up'], { ms: 700 }); // she sits
  ui.face?.('ep_standby', 'down');
  ui.face?.('ep_atlas', 'down');
  await hold(ui, 2000); // the two of them and the tower; nothing else
  c.setFlag('ep:bench');
  await ui.fade?.(reduced() ? 200 : 2200);
  // under the black: the bench is struck
  ui.decor?.({ pass: null });
  await back(ui, 0);
  ui.atmosphere?.(null);
  ui.letterbox?.(false);
  await creditsScene(ui, c, { dark: true });
}

async function creditsScene(ui, c, { dark = false } = {}) {
  if (f(c, 'ep:credits')) return;
  ui.music?.('SILENT'); // (Phase 6) the Epilogue is silent from the bench to the final card
  if (!dark) await ui.cinema?.(true);
  ui.quiet?.(true);
  await hold(ui, 600);
  await ui.credits?.();
  c.setFlag('ep:credits');
  await homeScene(ui, c, { dark });
}

// Home: still black from the reel; the move happens in the dark and the
// house comes up with Youssef back in frame at his own door.
async function homeScene(ui, c, { dark = false } = {}) {
  ui.quiet?.(true, KEEP_HUD);
  if (dark) {
    await ui.goto('house', P.homeIn.x, P.homeIn.y, P.homeIn.dir);
    ui.heal?.({ quiet: true });
    ui.refresh?.();
    await hold(ui, 500);
    await ui.cinema?.(false); // Youssef and the HUD back as the frame comes up
    await ui.unfade?.(1200); // (cinema's own dip has already lifted the black; this is a no-op then)
  } else {
    await ui.goto('house', P.homeIn.x, P.homeIn.y, P.homeIn.dir);
    await ui.cinema?.(false);
    ui.heal?.({ quiet: true });
    ui.refresh?.();
  }
  await hold(ui, 600);
  await ui.card(T.homeCard);
}

async function fridgeScene(ui, c) {
  if (f(c, 'ep:knock')) { await ui.say(T.fridgeAfter); await ui.fridge?.(); return; }
  ui.letterbox?.(true);
  try {
    await look(ui, P.fridge.x, P.fridge.y - 0.5, 600);
    await hold(ui, 900);
    await ui.say(T.fridge);
    await hold(ui, 400);
  } finally { ui.letterbox?.(false); }
  await ui.fridge?.();
  c.setFlag('ep:fridge');
  await knockScene(ui, c);
}

// The knock: two raps, Youssef turns, the camera finds the door, and they
// come in two by two off the doormat — nobody pops in.
async function knockScene(ui, c) {
  if (f(c, 'ep:knock')) return;
  ui.quiet?.(true, KEEP_HUD);
  await framed(ui, async () => {
    await hold(ui, 700);
    ui.sound?.('bump');
    await hold(ui, 300);
    ui.sound?.('bump');
    await hold(ui, 400);
    ui.face?.('player', 'down');
    await look(ui, P.door.x, P.door.y, 900);
    await ui.say(T.knock);
    c.setFlag('ep:in1', false); // (a replay after a reload starts from the mat again)
    c.setFlag('ep:in2', false);
    c.setFlag('ep:door'); // the crew and Lab Mate on the mat
    ui.refresh?.();
    await Promise.all([
      ui.walk?.('ep_crew', ['left', 'up'], { ms: 380 }),
      ui.walk?.('ep_lab', ['up', 'up', 'left'], { ms: 380 }),
    ]);
    c.setFlag('ep:in1'); // Ace and Prof. Atlas behind them
    ui.refresh?.();
    await Promise.all([
      ui.walk?.('ep_ace_home', ['up'], { ms: 420 }),
      ui.walk?.('ep_prof_home', ['right', 'right', 'up'], { ms: 380 }),
    ]);
    c.setFlag('ep:in2');
    ui.refresh?.();
    await look(ui, 5.5, 5, 700);
    await hold(ui, 500);
    await ui.say(T.magnet);
  }, { home: 500 });
  await ui.magnet('epilogue_ottawa', { calm: true });
  await ui.say(T.magnetDone);
  await hold(ui, 500);
  await ui.say(T.croissant.slice(0, 1));
  await hold(ui, 400);
  await ui.say(T.croissant.slice(1));
  if ((c.state.bagCount?.('croissant') || 0) > 0) c.state.useItem?.('croissant');
  await hold(ui, 500);
  await ui.say(T.outside);
  c.setFlag('ep:knock');
  // out the door together: the evening light is on the driveway when the iris opens
  ui.atmosphere?.('driveway_evening');
  await ui.goto('world', P.driveway.x, P.driveway.y, P.driveway.dir);
  await hold(ui, 400);
  await framed(ui, async () => {
    await look(ui, P.hoop.x, P.hoop.y, 900);
    await hold(ui, 900);
  }, { home: 700 });
}

// The last input of the game. Before it: Ace, the bounce pass. After it: the
// ball drops through, a beat of nothing, the evening goes slowly to black,
// and the final card is read on the black. Free roam comes up out of it.
async function hoopScene(ui, c) {
  if (f(c, 'ep:done')) return;
  if (!f(c, 'ep:knock')) return;
  ui.quiet?.(true, KEEP_HUD);
  ui.atmosphere?.('driveway_evening');
  if (!f(c, 'ep:ball')) {
    ui.face?.('ep_ace', 'left');
    await hold(ui, 400);
    await ui.say(T.driveway);
    c.setFlag('ep:ball');
  }
  const r = await ui.minigame('hoop', { cantMiss: true, need: 1, quiet: true });
  if (!r?.won) { await ui.say(T.shotLater); return; }
  await hold(ui, 1200); // the net, then nothing
  await ui.fade?.(reduced() ? 200 : 2000);
  await ui.finalCard?.(T.finalCard);
  // free roam: home, the whole world open, every ability (set in the dark)
  for (const a of ABILITIES) if (!c.story.hasAbility?.(a.id)) ui.grant(a.id);
  ui.respawn('ottawa');
  ui.heal?.({ quiet: true });
  c.setFlag('ep:done');
  ui.quiet?.(false);
  ui.music?.(null); // free roam: the map's own music again
  ui.atmosphere?.(null);
  await hold(ui, 500);
  await ui.unfade?.(reduced() ? 200 : 1800);
}

export default {
  id: 'epilogue',
  opens: [],

  steps: [
    { id: 'bench', label: S.bench, target: null, done: (c) => f(c, 'ep:bench') },
    { id: 'credits', label: S.credits, target: null, done: (c) => f(c, 'ep:credits') },
    { id: 'fridge', label: S.fridge, target: at(P.fridge.x, P.fridge.y, 'house'), done: (c) => f(c, 'ep:fridge') },
    { id: 'door', label: S.door, target: null, done: (c) => f(c, 'ep:knock') },
    { id: 'hoop', label: S.hoop, target: at(P.shot.x, P.shot.y), done: (c) => f(c, 'ep:done') },
  ],

  tracker(c) {
    if (!inEp(c)) return null;
    if (!f(c, 'ep:credits')) return { text: '', target: null }; // the bench and the reel: no chatter
    if (!f(c, 'ep:fridge')) return { text: S.fridge, target: c.state.map === 'house' ? at(P.fridge.x, P.fridge.y, 'house') : at(133, 71) };
    if (!f(c, 'ep:knock')) return { text: S.door, target: null };
    return { text: S.hoop, target: at(P.shot.x, P.shot.y) };
  },

  actors: [
    // the bench: Prof. Atlas, and Director Standby walking up
    { id: 'ep_atlas', map: 'world', ...P.atlas, look: 'guide', name: 'PROF. ATLAS', still: true, when: (c) => inEp(c) && !f(c, 'ep:bench') },
    { id: 'ep_standby', map: 'world', ...P.standby, look: 'standby', name: 'STANDBY', still: true, when: (c) => inEp(c) && !f(c, 'ep:bench') },
    // home: the knock. They come in off the doormat two by two (ep:door →
    // ep:in1 → ep:in2): each stands where its walk ends, so nobody jumps
    { id: 'ep_crew', map: 'house', ...P.matL, dir: 'up', look: 'crew', name: 'CREW', when: (c) => home(c) && !f(c, 'ep:in1') },
    { id: 'ep_crew', map: 'house', ...P.crew, look: 'crew', name: 'CREW', when: (c) => home(c) && f(c, 'ep:in1') },
    { id: 'ep_lab', map: 'house', ...P.matR, dir: 'up', look: 'researcher', name: 'LAB MATE', when: (c) => home(c) && !f(c, 'ep:in1') },
    { id: 'ep_lab', map: 'house', ...P.lab, look: 'researcher', name: 'LAB MATE', when: (c) => home(c) && f(c, 'ep:in1') },
    { id: 'ep_ace_home', map: 'house', ...P.matR, dir: 'up', look: 'duelist_ace', name: 'TOWER ACE', when: (c) => home(c) && f(c, 'ep:in1') && !f(c, 'ep:in2') },
    { id: 'ep_ace_home', map: 'house', ...P.ace, look: 'duelist_ace', name: 'TOWER ACE', when: (c) => home(c) && f(c, 'ep:in2') },
    { id: 'ep_prof_home', map: 'house', ...P.matL, dir: 'right', look: 'guide', name: 'PROF. ATLAS', when: (c) => home(c) && f(c, 'ep:in1') && !f(c, 'ep:in2') },
    { id: 'ep_prof_home', map: 'house', ...P.prof, look: 'guide', name: 'PROF. ATLAS', when: (c) => home(c) && f(c, 'ep:in2') },
    // the driveway (and after: the crew stays for dinner on the lawn)
    { id: 'ep_ace', map: 'world', ...P.aceDrive, look: 'duelist_ace', name: 'TOWER ACE', when: (c) => f(c, 'ep:knock') },
  ],

  areas: [
    { id: 'ep_drive', map: 'world', x0: 126, y0: 64, x1: 140, y1: 78, atmosphere: 'driveway_evening', when: (c) => inEp(c) && f(c, 'ep:knock') },
    { id: 'ep_home', map: 'house', x0: 0, y0: 0, x1: 11, y1: 8, atmosphere: 'ottawa_home', when: (c) => inEp(c) && f(c, 'ep:credits') },
  ],

  // the Rabat photo hands straight over to the bench
  onStart: (c) => play(c, benchScene),

  // a reload: the bench plays again (it is short), the reel rolls again,
  // the house waits at its door, the driveway at the hoop
  onResume(c) {
    if (!inEp(c)) return null;
    if (!f(c, 'ep:done')) c.ui?.music?.('SILENT'); // a reload stays as quiet as the scene
    if (!f(c, 'ep:bench')) {
      return play(c, async (ui) => { await ui.goto('world', P.hidden.x, P.hidden.y, P.hidden.dir); await benchScene(ui, c); });
    }
    if (!f(c, 'ep:credits')) return play(c, creditsScene);
    return null;
  },

  // a reload while the crew walked in: they go back off the mat (both door
  // tiles free), and the fridge knocks them in again
  repair(c) {
    if (!inEp(c) || !f(c, 'ep:door') || f(c, 'ep:knock')) return;
    for (const k of ['ep:door', 'ep:in1', 'ep:in2']) c.setFlag(k, false);
  },

  hooks: {
    prop(c, ref) {
      if (!inEp(c)) return false;
      if (ref.id === 'fridge' && f(c, 'ep:credits')) return play(c, fridgeScene);
      if (ref.id === 'hoop' && f(c, 'ep:knock')) return play(c, hoopScene);
      if (ref.id === 'hoop') return play(c, async () => {}); // nothing yet: the crew is coming
      return false;
    },
    actor(c, a) {
      if (!inEp(c)) return false;
      if (a.id === 'ep_ace') return f(c, 'ep:done') ? play(c, (ui) => ui.say(T.aceAfter)) : play(c, hoopScene);
      if (a.id === 'ep_atlas' || a.id === 'ep_standby') return play(c, async () => {});
      return false;
    },
    door(c, ref) {
      if (!inEp(c)) return false;
      // the knock comes before anyone leaves the house
      if (c.state.map === 'house' && f(c, 'ep:credits') && !f(c, 'ep:knock') && ref.to?.map === 'world') {
        return play(c, (ui) => (f(c, 'ep:fridge') ? knockScene(ui, c) : ui.say(T.fridge.slice(0, 1))));
      }
      return false;
    },
    rest(c) {
      if (!inEp(c) || f(c, 'ep:knock')) return false;
      return play(c, (ui) => ui.say(T.fridge.slice(0, 1)));
    },
  },
};
