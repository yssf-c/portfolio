// ═══════════════════════════════════════════════
// CURIOSITY · CANADA — the secrets between Vancouver and Halifax.
// Text: data/story/curio_canada.js (lead-ins, one-offs) and
// data/story/curiosity.js (clue cards, CURIO_SCENES). Art:
// js/game/pixelart/curio_canada.js. Every piece is optional.
//
// Carry-On's Pockets
//   g_token   Vancouver, beside Granville Market (Ch1, once Dee & Lay are
//             audited): she looks at you, keeps the ferry token, walks
//   g_bagel   Montréal, the Lachine Canal bank (after the tide cave in
//             Ch2): she looks over her shoulder, then swims off with it
// The Cartographer's Route
//   r96_pier  Halifax, the bollard where the ferry ties up (Ch2 on)
//   r96_case  Tofino, behind the lamp in the Cox Bay sea cave
// The False Light
//   l_log     Halifax lighthouse, once the fog is gone (Old Lantern beaten)
//   l_ledger  Hopewell tide cave, the hoard (after the tide race)
//   l_lamp    the Cox Bay sea cave (js/game/world/regions/pacific.js
//             COX_CAVE): the lamp asks four times; LONG SHORT SHORT
//             LONG opens the rock. From the end of Chapter 2 on.
// Three small things that go in no log: the Victoria seal remembers you,
// the raccoon's hollow in Cathedral Grove, and the LOCALS ONLY sign.
// ═══════════════════════════════════════════════

import { CLUES, CURIO_SCENES as S } from '../../../data/story/curiosity.js';
import { CURIO_CANADA_TEXT as T } from '../../../data/story/curio_canada.js';
import { COX_CAVE } from '../../game/world/regions/pacific.js';
import { COX_FX } from '../../game/pixelart/curio_canada.js';
import { play } from '../kit.js';
import { note, knows, after, reached, spot } from './kit.js';

// ── Where (world tiles unless noted) ──
export const CANADA_SPOTS = {
  vancouver: {
    goose: { x: 60, y: 53 },                       // tucked between Granville Market and the ridge
    near: [{ x0: 59, y0: 54, x1: 60, y1: 55 }, { x0: 60, y0: 51, x1: 60, y1: 52 }],
    away: { up: ['up', 'up', 'up', 'up'], down: ['down', 'down', 'down'] },
  },
  montreal: {
    goose: { x: 170, y: 77 },                      // the west end of the Lachine Canal bank
    near: [{ x0: 168, y0: 76, x1: 172, y1: 77 }],
    away: { east: ['down', 'right', 'right', 'right'], west: ['down', 'left'] },
  },
  halifax: { bollard: { x: 215, y: 145 } },        // where the ferry ties up (faced from the pier)
  hoard: { map: 'tide_cave', x: 12, y: 20 },        // the luggage in the Wreckers' hoard
  grove: { x: 22, y: 78 },                         // a cedar on the Pacific Rim Hwy
  cox: COX_CAVE,
};
const P = CANADA_SPOTS;
const L = COX_CAVE.lamp, D = COX_CAVE.door, NOOK = COX_CAVE.nook, IN = COX_CAVE.inside;

// ── State ──
const F = {
  token: 'cuc:token',     // Carry-On took the ferry token (Vancouver)
  bagel: 'cuc:bagel',     // ...and the bagel (Montréal)
  open: 'cuc:cox_open',   // the rock behind the lamp is open
  case: 'cuc:cox_case',   // the map is out of the suitcase
  hollow: 'cuc:hollow',   // the raccoon's shelf, seen once
};
export const CANADA_FLAGS = F;
const f = (c, k) => !!c.flag(k);
const ID = { van: 'cuc_goose_van', mtl: 'cuc_goose_mtl' };

// Chapter 2 keeps her in the tide cave with Dee & Lay until that fight
const inTideCave = (c) => c.story.currentId === 'ch2' && !f(c, 'c2:cave_fight');
export const gooseAtMarket = (c) => reached(c, 'ch1') && (f(c, 'c1:audit') || after(c, 'ch1')) && !inTideCave(c) && !f(c, F.token);
export const gooseAtCanal = (c) => (f(c, 'c2:cave_fight') || after(c, 'ch2')) && !f(c, F.bagel);
const lighthouseOpen = (c) => f(c, 'c2:lantern') || after(c, 'ch2');
const hoardOpen = (c) => f(c, 'c2:tide') || after(c, 'ch2');
const isOpen = (c) => f(c, F.open);

const clueText = (id) => CLUES.find((x) => x.id === id)?.text || '';
const dirTo = (from, to) => {
  const dx = to.x - from.x, dy = to.y - from.y;
  return Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down');
};
const playerAt = (c) => c.state?.data?.pos || null;

// ── The lamp: LONG = 0, SHORT = 1 (CURIO_SCENES.lampChoices) ──
export const LAMP_SIGNAL = [0, 1, 1, 0];
export const lampAnswer = (seq) => Array.isArray(seq) && seq.length === LAMP_SIGNAL.length && seq.every((k, i) => k === LAMP_SIGNAL[i]);
const LAMP_MS = { long: 950, short: 320, gap: 280 };

// Visibility specs for the cave scene (built once; the renderer only reads them)
const lampLight = (r) => ({ id: 'cox_lamp', kind: 'point', x: L.x, y: L.y, r, glow: true, color: '#ffd070' });
const dark = (density, lights = []) => ({ mode: 'dark', density, sight: 1.2, fixedSight: true, lights });
// The cave itself is dark while you stand in it (a story area): daylight
// through the mouth, Youssef's own few feet, and the lamp once it burns
const mouthLight = { id: 'cox_mouth', kind: 'point', x: COX_CAVE.mouth.x, y: COX_CAVE.mouth.y, r: 1.3 };
const CAVE_DARK = 0.74;
const DRY = { rain: 0, mist: 0, clouds: 0 };
// the burning lamp lights the chamber, not the rock behind it (no glow
// square: the lamp decal draws its own flame, and the roof may be over it)
const lampBurning = { id: 'cox_lamp', kind: 'point', x: L.x, y: L.y + 0.6, r: 1.8 };
const CAVE = {
  shut: { ...dark(CAVE_DARK, [mouthLight]), sight: 1.3 },
  lit: { ...dark(CAVE_DARK, [mouthLight, lampBurning]), sight: 1.3 },
};
const V = {
  dim: [dark(0.78, [mouthLight]), dark(0.82), dark(0.86)],
  dark: dark(0.86),
  lit: dark(0.86, [lampLight(2.1)]),
  hold: dark(0.8, [lampLight(2.4), { id: 'cox_rock', kind: 'point', x: D.x, y: D.y, r: 1.1 }]),
  lift: [dark(0.82, [lampLight(2)]), dark(0.78, [mouthLight, lampBurning])],
  back: [dark(0.82, [mouthLight]), dark(0.78, [mouthLight])],
};

// ── Carry-On's Pockets ──
async function tokenBeat(ui, c) {
  if (f(c, F.token)) return;
  const G = P.vancouver.goose;
  const me = playerAt(c) || { x: G.x, y: G.y + 1 };
  const toMe = dirTo(G, me);
  ui.face?.('player', dirTo(me, G));
  // she has noticed you before you have noticed her
  ui.face?.(ID.van, toMe);
  await ui.wait?.(450);
  await ui.say(T.token);
  ui.face?.(ID.van, 'right');              // a glance down at the token by her foot
  await ui.wait?.(320);
  c.setFlag(F.token);                      // the token leaves the ground
  ui.sound?.('tick');
  ui.face?.(ID.van, toMe);                 // and she looks straight at you
  await ui.wait?.(750);
  const away = me.y > G.y ? P.vancouver.away.up : P.vancouver.away.down;
  await Promise.all([ui.walk?.(ID.van, away, { hide: true }), ui.say(T.tokenGone)]);
  await note(c, 'g_token');
}

async function bagelBeat(ui, c) {
  if (f(c, F.bagel)) return;
  const G = P.montreal.goose;
  const me = playerAt(c) || { x: G.x, y: G.y - 1 };
  ui.face?.('player', dirTo(me, G));
  // she keeps her back to you, and lets you stand there a while
  await ui.wait?.(650);
  await ui.say(T.bagel);
  ui.face?.(ID.mtl, dirTo(G, me));         // one look over her shoulder
  await ui.wait?.(700);
  ui.face?.(ID.mtl, 'down');
  await ui.wait?.(300);
  c.setFlag(F.bagel);                      // she has it
  ui.sound?.('land');                      // and slides into the canal
  const away = me.x > G.x ? P.montreal.away.west : P.montreal.away.east;
  await Promise.all([ui.walk?.(ID.mtl, away, { hide: true }), ui.say(T.bagelGone)]);
  await note(c, 'g_bagel');
}

// ── Clue scenes: a lead-in, then what Youssef writes down ──
async function clueScene(ui, c, id, lead, again) {
  if (knows(c, id)) { await ui.say(again); return; }
  await ui.say(lead);
  await ui.say([clueText(id)]);
  await note(c, id);
}

// ── The Cox Bay sea cave ──
async function flash(ui, long) {
  ui.sound?.('tick');
  COX_FX.lamp = true;
  ui.visibility?.(V.lit);
  await ui.wait?.(long ? LAMP_MS.long : LAMP_MS.short);
  COX_FX.lamp = false;
  ui.visibility?.(V.dark);
  ui.sound?.('blip');
  await ui.wait?.(LAMP_MS.gap);
}

async function sputter(ui) {
  for (const ms of [90, 60, 140]) {
    COX_FX.lamp = true; ui.visibility?.(V.lit); await ui.wait?.(ms);
    COX_FX.lamp = false; ui.visibility?.(V.dark); await ui.wait?.(110);
  }
}

async function rockOpens(ui, c) {
  COX_FX.lamp = true;
  ui.visibility?.(V.hold);
  await ui.say([S.lampOpen[0]]);
  ui.camera?.(D.x, D.y, { slow: true });
  ui.sound?.('heavy'); await ui.wait?.(420);
  ui.sound?.('heavy'); await ui.wait?.(300);
  ui.sound?.('boom');
  COX_FX.swing = true; COX_FX.at = -1;     // the first frame that draws it open starts the swing
  c.setFlag(F.open);
  await ui.wait?.(1500);
  await ui.say([S.lampOpen[1]]);
  await note(c, 'l_lamp');
}

async function lampScene(ui, c) {
  if (isOpen(c)) { await ui.say(T.lampLit); return; }
  // before the Atlantic Road, nobody has shown you the signal yet
  if (!after(c, 'ch2')) { await ui.say(S.lampNoIdea); return; }
  ui.letterbox?.(true);
  ui.camera?.(L.x, L.y, { slow: true });
  try {
    for (const v of V.dim) { ui.visibility?.(v); await ui.wait?.(170); }
    await ui.say(T.lampFind);
    const seq = [];
    for (let i = 0; i < LAMP_SIGNAL.length; i++) {
      const k = await ui.ask(S.lampAsk, S.lampChoices);
      if (k !== 0 && k !== 1) return;     // walked away from the lever
      seq.push(k);
      await flash(ui, k === 0);
    }
    if (!lampAnswer(seq)) { await sputter(ui); await ui.say(S.lampWrong); return; }
    await rockOpens(ui, c);
  } finally {
    COX_FX.lamp = false;
    // the dark eases back to the cave's own (with the lamp burning, if it
    // opened), then the story area takes over again on the same frame
    for (const v of isOpen(c) ? V.lift : V.back) { ui.visibility?.(v); await ui.wait?.(170); }
    ui.visibility?.(null);
    ui.refresh?.();
    ui.camera?.(null);
    ui.letterbox?.(false);
  }
}

async function caseScene(ui, c) {
  if (f(c, F.case)) { await ui.say(T.caseAgain); return; }
  await ui.say(T.case);
  await ui.say([clueText('r96_case')]);
  c.setFlag(F.case);
  await ui.say(T.caseTake);
  await note(c, 'r96_case');
}

// ── The small things ──
const inBoot = (c) => c.state?.injuryStage === 'boot';

async function hollowScene(ui, c) {
  if (f(c, F.hollow)) { await ui.say(T.hollowAgain); return; }
  await ui.say(T.hollow);
  c.setFlag(F.hollow);
}

// the cave's floor tiles in shadow, and the roof over the chamber (world tiles)
const SHADE = [];
for (let y = 90; y <= 91; y++) for (let x = IN.x0; x <= IN.x1; x++) {
  SHADE.push({ id: `cuc_shade_${x}_${y}`, map: 'world', x, y, kind: 'cox_shade', l: x === IN.x0, r: x === IN.x1, t: y === 90 });
}
const LIFT = { x0: IN.x0, x1: IN.x1, y: COX_CAVE.mouth.y };
const ROOF = [];
for (let y = IN.y0; y <= IN.y1; y++) for (let x = IN.x0; x <= IN.x1; x++) {
  ROOF.push({ id: `cuc_roof_${x}_${y}`, map: 'world', x, y, kind: 'cox_roof', layer: 'air', lift: LIFT, edge: y === IN.y1 });
}
const OPENED = [{ map: 'world', x: D.x, y: D.y }];
const NONE = [];

const near = (rects, when, run, id) => rects.map((r, k) => ({ id: `${id}${k}`, map: 'world', ...r, when, run }));

const CANADA = {
  clues: ['g_token', 'g_bagel', 'r96_pier', 'r96_case', 'l_log', 'l_ledger', 'l_lamp'],

  spots: [
    spot('cuc_hfx_rose', 'world', P.halifax.bollard.x, P.halifax.bollard.y,
      (c) => play(c, (ui) => clueScene(ui, c, 'r96_pier', T.pier, T.pierAgain)), (c) => reached(c, 'ch2')),
    spot('cuc_hoard_ledger', P.hoard.map, P.hoard.x, P.hoard.y,
      (c) => play(c, (ui) => clueScene(ui, c, 'l_ledger', T.ledger, T.ledgerAgain)), hoardOpen),
    spot('cuc_cox_lamp', 'world', L.x, L.y, (c) => play(c, (ui) => lampScene(ui, c))),
    spot('cuc_cox_case', 'world', NOOK.x, NOOK.y, (c) => play(c, (ui) => caseScene(ui, c)), isOpen),
    spot('cuc_grove_hollow', 'world', P.grove.x, P.grove.y, (c) => play(c, (ui) => hollowScene(ui, c)), (c) => f(c, 'c1:grove')),
  ],

  // Carry-On reacts when you come near, before you say a word
  triggers: [
    ...near(P.vancouver.near, gooseAtMarket, (c) => play(c, (ui) => tokenBeat(ui, c)), 'cuc_near_van'),
    ...near(P.montreal.near, gooseAtCanal, (c) => play(c, (ui) => bagelBeat(ui, c)), 'cuc_near_mtl'),
  ],

  actors: [
    { id: ID.van, map: 'world', ...P.vancouver.goose, dir: 'left', look: 'goose', name: 'CARRY-ON', when: gooseAtMarket },
    { id: ID.mtl, map: 'world', ...P.montreal.goose, dir: 'down', look: 'goose', name: 'CARRY-ON', when: gooseAtCanal },
  ],

  decals: [
    { id: 'cuc_token', map: 'world', ...P.vancouver.goose, kind: 'goose_token', when: gooseAtMarket },
    { id: 'cuc_bagel', map: 'world', ...P.montreal.goose, kind: 'goose_bagel', when: gooseAtCanal },
    { id: 'cuc_bollard', map: 'world', ...P.halifax.bollard, kind: 'hfx_bollard' },
    // the sea cave: the back wall, the shadowed floor and the mouth (ground)
    { id: 'cuc_wall_l', map: 'world', ...L, kind: 'cox_wall' },
    { id: 'cuc_wall_r', map: 'world', ...D, kind: 'cox_wall', when: (c) => !isOpen(c) },
    ...SHADE,
    { id: 'cuc_mouth', map: 'world', ...COX_CAVE.mouth, kind: 'cox_mouth', when: (c) => !isOpen(c) },
    { id: 'cuc_mouth_lit', map: 'world', ...COX_CAVE.mouth, kind: 'cox_mouth', lit: true, when: isOpen },
    { id: 'cuc_lamp', map: 'world', ...L, kind: 'cox_lamp', when: (c) => !isOpen(c) },
    { id: 'cuc_lamp_lit', map: 'world', ...L, kind: 'cox_lamp', lit: true, when: isOpen },
    { id: 'cuc_rock', map: 'world', ...D, kind: 'cox_door', when: (c) => !isOpen(c) },
    { id: 'cuc_rock_open', map: 'world', ...D, kind: 'cox_door', open: true, when: isOpen },
    { id: 'cuc_case', map: 'world', ...NOOK, kind: 'cox_nook', when: (c) => isOpen(c) && !f(c, F.case) },
    { id: 'cuc_case_empty', map: 'world', ...NOOK, kind: 'cox_nook', empty: true, when: (c) => f(c, F.case) },
    // ...and the rock over it all (air): the roof that hides the chamber
    // until you walk in under its overhang
    ...ROOF,
  ],

  // the rock behind the lamp, once it has swung open, is a passage
  openTiles: (c) => (isOpen(c) ? OPENED : NONE),

  areas: [
    // dark and dry under the rock (the drizzle stops at the mouth)
    { id: 'cuc_cox_dark', map: 'world', ...IN, atmosphere: DRY, visibility: (c) => (isOpen(c) ? CAVE.lit : CAVE.shut) },
  ],

  hooks: {
    actor(c, a) {
      if (a.id === ID.van) return play(c, (ui) => tokenBeat(ui, c));
      if (a.id === ID.mtl) return play(c, (ui) => bagelBeat(ui, c));
      // Chapter 1 owns the seal while it lasts; afterwards it remembers you
      if (a.id === 'seal' && c.story.currentId !== 'ch1') return play(c, (ui) => ui.say(inBoot(c) ? T.sealBoot : T.seal));
      return false;
    },
    building(c, b) {
      if (b.action === 'lighthouse' && lighthouseOpen(c)) return play(c, (ui) => clueScene(ui, c, 'l_log', T.log, T.logAgain));
      return false;
    },
    sign(c, s) {
      if (s.title === 'LOCALS ONLY' && f(c, 'c1:bonfire')) return play(c, (ui) => ui.say([T.localsSign, ...T.localsAdded]));
      return false;
    },
  },
};

// A reload inside a scene that already set its flag but had not yet written
// the clue down: the clue goes into NOTES quietly (js/story/curiosity.js repair)
CANADA.repairs = [[F.token, 'g_token'], [F.bagel, 'g_bagel'], [F.open, 'l_lamp'], [F.case, 'r96_case']];

export default CANADA;
