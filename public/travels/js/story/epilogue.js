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
// (ui.cinema). Flags: ep:start ep:bench ep:credits ep:fridge ep:knock
// ep:ball ep:done
// ═══════════════════════════════════════════════

import { EPILOGUE_TEXT as T, EPILOGUE_STEPS as S } from '../../data/story/epilogue.js';
import { ABILITIES } from '../../data/abilities.js';
import { play, at } from './kit.js';

const inEp = (c) => c.story.currentId === 'epilogue';
const f = (c, k) => !!c.flag(k);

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
  driveway: { x: 132, y: 72, dir: 'left' },
  aceDrive: { x: 134, y: 72, dir: 'left' },
  hoop: { x: 131, y: 71 },
  shot: { x: 131, y: 72, dir: 'up' },
};
const P = EP_SPOTS;
const HOME_REST = { map: 'house', x: 2, y: 3, dir: 'down', town: 'ottawa' };

async function benchScene(ui, c) {
  if (f(c, 'ep:bench')) return;
  c.setFlag('ep:start');
  ui.quiet?.(true);
  ui.music?.('SILENT'); // (Phase 6) the bench: no music, only the city
  ui.respawn(HOME_REST);
  ui.cinema?.(true);
  ui.refresh?.();
  ui.atmosphere?.('rabat_sunset');
  ui.camera?.(P.bench.x, P.bench.y);
  await ui.wait?.(1600);
  await ui.walk?.('ep_standby', ['up', 'up'], { ms: 620 });
  ui.face?.('ep_standby', 'left');
  await ui.wait?.(700);
  await ui.say(T.late);
  await ui.say(T.seat);
  ui.decor?.({ pass: P.bench });
  await ui.say(T.kept);
  await ui.wait?.(1400);
  c.setFlag('ep:bench');
  ui.decor?.({ pass: null });
  await ui.wake?.();
  ui.camera?.(null);
  ui.atmosphere?.(null);
  await creditsScene(ui, c);
}

async function creditsScene(ui, c) {
  if (f(c, 'ep:credits')) return;
  ui.music?.('SILENT'); // (Phase 6) the Epilogue is silent from the bench to the final card
  ui.cinema?.(true);
  ui.quiet?.(true);
  await ui.credits?.();
  c.setFlag('ep:credits');
  await homeScene(ui, c);
}

async function homeScene(ui, c) {
  await ui.goto('house', P.homeIn.x, P.homeIn.y, P.homeIn.dir);
  ui.cinema?.(false);
  ui.heal?.({ quiet: true });
  ui.refresh?.();
  await ui.card(T.homeCard);
}

async function fridgeScene(ui, c) {
  if (f(c, 'ep:knock')) { await ui.say(T.fridgeAfter); await ui.fridge?.(); return; }
  await ui.say(T.fridge);
  await ui.fridge?.();
  c.setFlag('ep:fridge');
  await knockScene(ui, c);
}

async function knockScene(ui, c) {
  if (f(c, 'ep:knock')) return;
  ui.quiet?.(true);
  ui.sound?.('bump');
  await ui.wait?.(300);
  ui.sound?.('bump');
  await ui.say(T.knock);
  c.setFlag('ep:door'); // the crew comes in
  ui.refresh?.();
  ui.face?.('player', 'down');
  await ui.say(T.magnet);
  await ui.magnet('epilogue_ottawa', { calm: true });
  await ui.say(T.magnetDone);
  await ui.say(T.croissant);
  if ((c.state.bagCount?.('croissant') || 0) > 0) c.state.useItem?.('croissant');
  await ui.say(T.outside);
  c.setFlag('ep:knock');
  await ui.goto('world', P.driveway.x, P.driveway.y, P.driveway.dir);
  ui.atmosphere?.('driveway_evening');
}

async function hoopScene(ui, c) {
  if (f(c, 'ep:done')) return;
  if (!f(c, 'ep:knock')) return;
  ui.quiet?.(true);
  ui.atmosphere?.('driveway_evening');
  if (!f(c, 'ep:ball')) {
    await ui.say(T.driveway);
    c.setFlag('ep:ball');
  }
  const r = await ui.minigame('hoop', { cantMiss: true, need: 1, quiet: true });
  if (!r?.won) { await ui.say(T.shotLater); return; }
  await ui.finalCard?.(T.finalCard);
  // free roam: home, the whole world open, every ability
  for (const a of ABILITIES) if (!c.story.hasAbility?.(a.id)) ui.grant(a.id);
  ui.respawn('ottawa');
  ui.heal?.({ quiet: true });
  c.setFlag('ep:done');
  ui.quiet?.(false);
  ui.music?.(null); // free roam: the map's own music again
  ui.atmosphere?.(null);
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
    // home: the knock
    { id: 'ep_crew', map: 'house', ...P.crew, look: 'crew', name: 'CREW', when: (c) => inEp(c) && f(c, 'ep:door') && !f(c, 'ep:knock') },
    { id: 'ep_lab', map: 'house', ...P.lab, look: 'researcher', name: 'LAB MATE', when: (c) => inEp(c) && f(c, 'ep:door') && !f(c, 'ep:knock') },
    { id: 'ep_ace_home', map: 'house', ...P.ace, look: 'duelist_ace', name: 'TOWER ACE', when: (c) => inEp(c) && f(c, 'ep:door') && !f(c, 'ep:knock') },
    { id: 'ep_prof_home', map: 'house', ...P.prof, look: 'guide', name: 'PROF. ATLAS', when: (c) => inEp(c) && f(c, 'ep:door') && !f(c, 'ep:knock') },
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
