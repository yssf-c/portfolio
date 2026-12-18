// ═══════════════════════════════════════════════
// POSTGAME — the free roam after the final card. Everything here is
// optional; nothing gates anything else.
//
//   notice        one toast, a beat after the final card (and once after a
//                 reload if the beat was missed)
//   rematches     the eight Keepers at their home posts, at the postgame
//                 level (data/story/postgameFoes.js pg_<keeper>), a new line
//                 each before and after (data/story/postgame.js)
//   gate B22      a friendly bout with Director Standby at the Ottawa Air
//                 Terminal (soft: a loss costs nothing)
//   the Collector in Québec's Lower Town, travelling now, with moves of
//                 his own ("name one street" pays off)
//   SUMMER '28    the Mountain Guide in Interlaken runs the cog to the
//                 summit; Fate waits on the plateau (optional superboss).
//                 The ice fields are roped off: the summit is the whole visit.
//   lightkeeper   on the mid-Atlantic isle
//   the long walk home   Route 1 through the Rockies, eastbound: the pass,
//                 Lake Louise, the far side, then Ottawa on foot
//   Great Sights  three night-only sights (site theme set to night): the
//                 aurora from Québec's north wall, the orca matriarch off
//                 Victoria (on the board), the Sahara starfield past the
//                 Atlas oasis. Each is a gold Field Guide page; two unlock
//                 the owner's achievements (js/game/journal.js).
// Mastery stars are counted in main.js (checkAutoQuests → markMastery).
// Every line: data/story/postgame.js.
// ═══════════════════════════════════════════════

import { POSTGAME_STORY_TEXT as T, GREAT_SIGHT_PAGES } from '../../data/story/postgame.js';
import { POSTGAME_TEXT as TP, EPILOGUE_TEXT as TE } from '../../data/story/epilogue.js';
import { sightFlag, rematchFlag } from '../game/journal.js';
import { play } from './kit.js';
import { hold, look, back } from './direct.js';
import { aceCountDue, homeHides } from './curio/home.js';

const inPg = (c) => c.story.currentId === 'postgame';
const f = (c, k) => !!c.flag(k);
const night = (c) => !!c.ui?.night?.();

/** The eight Keepers at home: where each stands and the foe they field. */
export const PG_KEEPERS = [
  { keeper: 'bar_judge', map: 'world', x: 29, y: 43, dir: 'down', look: 'bar_judge', name: 'BAR JUDGE', town: 'nanaimo' },
  { keeper: 'tide_warden', map: 'world', x: 10, y: 81, dir: 'left', look: 'duelist_tide', name: 'TIDE WARDEN', town: 'tofino' },
  { keeper: 'magnetist', map: 'magnetic_hill', x: 6, y: 1, dir: 'down', look: 'magnetist', name: 'MAGNETIST', town: 'moncton' },
  { keeper: 'gale_captain', map: 'world', x: 212, y: 148, dir: 'up', look: 'duelist_gale', name: 'GALE CAPTAIN', town: 'halifax' },
  { keeper: 'canal_racer', map: 'world', x: 317, y: 13, dir: 'left', look: 'duelist_racer', name: 'CANAL RACER', town: 'amsterdam' },
  { keeper: 'el_arquitecto', map: 'world', x: 294, y: 116, dir: 'down', look: 'duelist_arq', name: 'EL ARQUITECTO', town: 'barcelona' },
  { keeper: 'gorge_guardian', map: 'world', x: 265, y: 145, dir: 'left', look: 'duelist_gorge', name: 'GORGE GUARDIAN', town: 'malaga' },
  { keeper: 'atlas_mirage', map: 'world', x: 259, y: 181, dir: 'left', look: 'duelist_atlas', name: 'ATLAS MIRAGE', town: 'larache' },
];

export const PG_SPOTS = {
  standby: { map: 'world', x: 149, y: 77, dir: 'left' }, // gate B22, beside the terminal doors
  collector: { map: 'world', x: 190, y: 46, dir: 'down' }, // Québec's Lower Town, by the water
  lightkeeper: { map: 'world', x: 229, y: 133, dir: 'down' }, // the mid-Atlantic isle
  fate: { map: 'jungfrau', x: 8, y: 1, dir: 'down' },
  summit: { map: 'jungfrau', x: 8, y: 3, dir: 'up' }, // where the cog leaves you, facing Fate
  guideTop: { map: 'jungfrau', x: 11, y: 3, dir: 'left' },
  rope: { map: 'jungfrau', x: 12, y: 4 }, // the only way off the summit rows: roped off
  valley: { map: 'world', x: 326, y: 74, dir: 'down' }, // Interlaken, below the cog
};

/** The free roam's first shot: over the house roof, up the street toward the terminal. */
const PG_OPEN = { x: 136, y: 67 };

/** The Great Sights: a rect you walk (or paddle) into after dark. */
export const PG_SIGHTS = {
  aurora: { map: 'world', x0: 185, y0: 31, x1: 197, y1: 33, atmosphere: 'aurora_night' }, // Québec's north wall
  orca: { map: 'world', x0: 24, y0: 129, x1: 34, y1: 134, atmosphere: 'orca_night', surf: true }, // off Victoria
  sahara: { map: 'world', x0: 320, y0: 186, x1: 340, y1: 196, atmosphere: 'sahara_stars' }, // past the Atlas oasis
};

/** Route 1, eastbound (the long walk home): each line once, in order. */
const WALK = [
  { id: 'pass', x: 66, line: T.walk.pass, after: null },
  { id: 'louise', x: 88, line: T.walk.louise, after: 'pass' },
  { id: 'through', x: 101, line: T.walk.through, after: 'louise' },
];
const walkFlag = (id) => `pg:walk:${id}`;

const keeperActor = (k) => ({ id: `pg_${k.keeper}`, map: k.map, x: k.x, y: k.y, dir: k.dir, look: k.look, name: k.name, when: inPg });

async function rematchScene(ui, c, k) {
  const L = T.keepers[k.keeper];
  if (await ui.ask(L.ask, T.rematch) !== 0) { await ui.say(T.later); return; }
  const r = await ui.fight(`pg_${k.keeper}`, { town: k.town });
  if (r !== 'won') return;
  c.setFlag(rematchFlag(k.keeper));
  await ui.say(L.after);
}

async function standbyScene(ui, c) {
  if (await ui.ask(T.standby.ask, T.rematch) !== 0) { await ui.say(T.standby.later); return; }
  const r = await ui.fight('pg_standby', { soft: true });
  if (r !== 'won') return;
  c.setFlag('pg:standby');
  await ui.say(T.standby.after);
}

async function collectorScene(ui, c) {
  await ui.say(T.collector.ask.slice(0, -1));
  if (await ui.ask(T.collector.ask[T.collector.ask.length - 1], T.rematch) !== 0) { await ui.say(T.collector.later); return; }
  const r = await ui.fight('pg_collector', { town: 'quebec_city' });
  if (r !== 'won') return;
  c.setFlag('pg:collector');
  await ui.say(T.collector.after);
}

async function cogUp(ui, c) {
  await ui.say(T.cog.guideUp.slice(0, -1));
  if (await ui.ask(T.cog.guideUp[T.cog.guideUp.length - 1], T.cog.upChoices) !== 0) return;
  const s = PG_SPOTS.summit;
  await ui.drive(T.cog.up, s.map, s.x, s.y, s.dir, { vehicle: 'train' });
  c.setFlag('pg:summit');
}
async function cogDown(ui) {
  await ui.say(T.cog.guideDown.slice(0, -1));
  if (await ui.ask(T.cog.guideDown[T.cog.guideDown.length - 1], T.cog.downChoices) !== 0) return;
  const v = PG_SPOTS.valley;
  await ui.drive(T.cog.down, v.map, v.x, v.y, v.dir, { vehicle: 'train' });
}

async function fateScene(ui, c) {
  if (await ui.ask(T.fate.ask, T.rematch) !== 0) { await ui.say(T.fate.later); return; }
  const r = await ui.fight('fate_2028', { town: 'interlaken' });
  if (r !== 'won') return;
  c.setFlag('pg:fate28');
  await ui.say(T.fate.after);
}

async function sightScene(ui, c, id) {
  const page = GREAT_SIGHT_PAGES.find((p) => p.id === id);
  if (f(c, sightFlag(id))) return;
  if (!night(c)) {
    // once per visit is plenty: the day line plays the first time only
    if (f(c, `pg:day:${id}`)) return;
    c.setFlag(`pg:day:${id}`);
    await ui.say(T.sights[`day${id[0].toUpperCase()}${id.slice(1)}`]);
    return;
  }
  ui.sightMusic?.(id); // music: the local tune on G, no percussion, until the postcard closes
  try {
    await ui.say(T.sights[id]);
    await ui.sight?.(page);
  } finally { ui.sightMusic?.(null); }
  c.setFlag(sightFlag(id));
  ui.toast('📷', T.sightToast(page.name));
}

export default {
  id: 'postgame',
  steps: [],
  // the whole map is open: the mid-Atlantic isle included
  opens: ['pacific', 'rockies', 'ontario', 'maritimes', 'atlantic', 'iberia', 'france', 'benelux', 'alps', 'morocco', 'newyork'],

  actors: [
    ...PG_KEEPERS.map(keeperActor),
    { id: 'pg_standby', ...PG_SPOTS.standby, look: 'standby', name: 'DIRECTOR STANDBY', when: inPg },
    { id: 'pg_collector', ...PG_SPOTS.collector, look: 'collector', name: 'THE COLLECTOR', when: inPg },
    { id: 'pg_lightkeeper', ...PG_SPOTS.lightkeeper, look: 'captain', name: 'LIGHTKEEPER', when: inPg },
    { id: 'pg_fate', ...PG_SPOTS.fate, look: 'fate', name: 'RIVAL FATE', still: true, when: inPg },
    { id: 'pg_guide_top', ...PG_SPOTS.guideTop, look: 'alpine', name: 'MOUNTAIN GUIDE', when: inPg },
  ],

  // the world duelists stand down: their Keepers wait as story actors above
  hides: (c) => (inPg(c) ? ['gale_captain', 'gorge_guardian', 'atlas_mirage', 'canal_racer', ...homeHides(c)] : []),

  triggers: [
    // the summit rows connect to the ice fields through one gap: roped off
    { id: 'pg_rope', map: PG_SPOTS.rope.map, x0: PG_SPOTS.rope.x, y0: PG_SPOTS.rope.y, x1: PG_SPOTS.rope.x, y1: PG_SPOTS.rope.y, when: inPg,
      run: (c) => play(c, async (ui) => { await ui.say(T.cog.fenced); await ui.goto(PG_SPOTS.rope.map, PG_SPOTS.rope.x, PG_SPOTS.rope.y - 1, 'up'); }) },
    ...WALK.map((w) => ({
      id: `pg_walk_${w.id}`, map: 'world', x0: w.x, y0: 50, x1: w.x, y1: 105, // a line across the whole band, road or not
      when: (c) => inPg(c) && !f(c, walkFlag(w.id)) && (!w.after || f(c, walkFlag(w.after))),
      run: (c) => play(c, async (ui) => { c.setFlag(walkFlag(w.id)); await ui.say(w.line); }),
    })),
    ...Object.entries(PG_SIGHTS).map(([id, s]) => ({
      id: `pg_sight_${id}`, map: s.map, x0: s.x0, y0: s.y0, x1: s.x1, y1: s.y1,
      when: (c) => inPg(c) && !f(c, sightFlag(id)) && (night(c) || !f(c, `pg:day:${id}`)),
      run: (c) => play(c, (ui) => sightScene(ui, c, id)),
    })),
  ],

  // the sights only exist after dark (the site's night theme)
  areas: Object.entries(PG_SIGHTS).map(([id, s]) => ({
    id: `pg_${id}`, map: s.map, x0: s.x0 - 4, y0: s.y0 - 4, x1: s.x1 + 4, y1: s.y1 + 4, atmosphere: s.atmosphere,
    when: (c) => inPg(c) && night(c),
  })),

  tracker: () => ({ title: TP.tracker.title, text: TP.tracker.text, target: null }),

  // Out of the final card's black: the driveway in the evening. The camera
  // eases up off Youssef over the house and the street (the whole map is
  // open now), holds, and comes home; the bars go; a beat; one notice, then
  // nothing else pops up.
  onStart: (c) => play(c, async (ui) => {
    ui.letterbox?.(true);
    try {
      await hold(ui, 700);
      await look(ui, PG_OPEN.x, PG_OPEN.y, 2200);
      await hold(ui, 1100);
    } finally {
      await back(ui, 1600);
      ui.letterbox?.(false);
    }
    await hold(ui, 900);
    c.setFlag('pg:notice');
    ui.toast('🗺', T.notice[0].replace(/^NARRATOR: /, ''));
  }),
  onResume: (c) => {
    if (f(c, 'pg:notice')) return null;
    return play(c, async (ui) => { c.setFlag('pg:notice'); ui.toast('🗺', T.notice[0].replace(/^NARRATOR: /, '')); });
  },

  hooks: {
    actor(c, a) {
      if (a.id === 'ep_ace' && !aceCountDue(c)) return play(c, (ui) => ui.say(TE.aceAfter)); // the count (curio/home.js) answers once
      const k = PG_KEEPERS.find((x) => a.id === `pg_${x.keeper}`);
      if (k) return play(c, (ui) => rematchScene(ui, c, k));
      if (a.id === 'pg_standby') return play(c, (ui) => standbyScene(ui, c));
      if (a.id === 'pg_collector') return play(c, (ui) => collectorScene(ui, c));
      if (a.id === 'pg_fate') return play(c, (ui) => fateScene(ui, c));
      if (a.id === 'pg_guide_top') return play(c, (ui) => cogDown(ui));
      if (a.id === 'pg_lightkeeper') {
        return play(c, async (ui) => {
          await ui.say(f(c, 'pg:lightkeeper') ? T.lightkeeperAgain : T.lightkeeper);
          c.setFlag('pg:lightkeeper');
          ui.heal?.();
        });
      }
      return false;
    },
    npc(c, npc) {
      if (npc.id === 'physio') return play(c, (ui) => ui.say(TP.sami));
      if (npc.id === 'prof') return play(c, (ui) => ui.say(T.atlas));
      if (npc.id === 'alpine') return play(c, (ui) => cogUp(ui, c));
      return false;
    },
    building(c, b) {
      if (b.action === 'terminal') return play(c, (ui) => ui.say(TP.terminal));
      return false;
    },
    enterTown(c, town) {
      // the long walk ends at home: Ottawa, on foot, from the Pacific
      const id = typeof town === 'string' ? town : town?.id;
      if (id !== 'ottawa' || !f(c, walkFlag('through')) || f(c, 'pg:walk:home')) return false;
      return play(c, async (ui) => { c.setFlag('pg:walk:home'); await ui.say(T.walk.home); });
    },
  },
};
