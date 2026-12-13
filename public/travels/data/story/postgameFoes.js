// ═══════════════════════════════════════════════
// POSTGAME FOES — the optional battles after the final card
// (js/story/postgame.js). Same spec shape as data/foes.js; merged into
// FOES there. Tuned with the balance harness against the end-of-story
// carry-on of each Travel Style (see the Phase 6 log):
//   Keeper rematches  pg_<keeper>   their own fight, at the postgame level
//   pg_standby        the friendly bout at gate B22 (soft: a loss costs nothing)
//   pg_collector      the Collector with moves of his own now
//   fate_2028         SUMMER '28, the optional superboss on the plateau
// Lines marked // new are Phase 6's (the dialogue editor's to rewrite);
// every other line is the Keeper's own (their rematch line is their intro).
// ═══════════════════════════════════════════════

import { STORY_FOES } from './foes.js';

const LEVEL = 28; // the postgame Keepers' level (the story ends around Lv 26)

/** A Keeper's own fight, grown to the postgame: HP ×hp, every move ×pow, heals ×heal. */
function rematch(baseId, keeperId, { hp, pow, heal = pow, xp = 420 }) {
  const base = STORY_FOES[baseId];
  const grow = (m) => ({ ...m, ...(m.power ? { power: Math.round(m.power * pow) } : {}), ...(m.heal ? { heal: Math.round(m.heal * heal) } : {}) });
  return {
    ...base,
    id: `pg_${keeperId}`, role: 'keeper', level: LEVEL, scale: null,
    maxHp: Math.round(base.maxHp * hp), xp,
    intro: base.rematchLine || base.intro,
    moves: base.moves.map(grow),
    ...(base.phases ? { phases: base.phases.map((p) => ({ ...p, ...(p.moves ? { moves: p.moves.map(grow) } : {}) })) } : {}),
    sprite: base.sprite || keeperId,
  };
}

export const POSTGAME_FOES = {
  pg_bar_judge: rematch('bar_judge', 'bar_judge', { hp: 2.7, pow: 1.1 }),
  pg_tide_warden: rematch('tide_warden_ch1', 'tide_warden', { hp: 1.75, pow: 1.25 }),
  pg_magnetist: rematch('magnetist', 'magnetist', { hp: 2.16, pow: 0.77 }),
  pg_gale_captain: rematch('gale_captain_ch2', 'gale_captain', { hp: 1.6, pow: 0.77 }),
  pg_canal_racer: rematch('canal_racer_ch3', 'canal_racer', { hp: 1.68, pow: 0.7, heal: 1.4 }),
  pg_el_arquitecto: rematch('el_arquitecto', 'el_arquitecto', { hp: 1.62, pow: 0.9 }),
  pg_gorge_guardian: rematch('gorge_guardian_ch4', 'gorge_guardian', { hp: 1.43, pow: 0.8 }),
  pg_atlas_mirage: rematch('atlas_mirage_ch4', 'atlas_mirage', { hp: 1.5, pow: 1.1, heal: 1.3 }),

  // Gate B22: a friendly match while the next flight boards. No sad half.
  pg_standby: {
    ...STORY_FOES.director_standby,
    id: 'pg_standby', level: LEVEL, maxHp: 345, xp: 300, phases: undefined,
    moves: STORY_FOES.director_standby.moves.map((m) => (m.power ? { ...m, power: Math.round(m.power * 0.9) } : m)),
    intro: 'DIRECTOR STANDBY: Friendly rules. Nobody misses a flight today.', // new
    victoryLine: 'The gate agent calls the next row. DIRECTOR STANDBY is smiling.', // new
    defeatLine: 'DIRECTOR STANDBY: Good game. The gate stays open.', // new
    rematchLine: 'DIRECTOR STANDBY: Another? The next flight boards in ten.', // new
    barks: [{ turn: 1, text: 'DIRECTOR STANDBY: Twenty-four seconds on the clock. Use them.' }], // new
  },

  // The Collector on the road: no vault, no copies. His own moves, his own muddy shoes.
  pg_collector: {
    id: 'pg_collector', name: 'THE COLLECTOR', title: 'ON THE ROAD', type: 'MIXED', role: 'trainer',
    level: 26, maxHp: 300, xp: 380, sprite: 'collector',
    intro: 'COLLECTOR: No catalogue. No vault. Just me and a rail pass. Don\'t laugh.', // new
    victoryLine: 'COLLECTOR: Fine. FINE. The bakery was better than the vault.', // new
    defeatLine: 'Out-walked by the Collector, of all people. Rest up in the Lower Town.', // new
    rematchLine: 'COLLECTOR: Again? My shoes are already ruined.', // new
    barks: [{ turn: 2, text: 'COLLECTOR: Rue du Petit-Champlain. Ha. I can NAME it.' }], // new
    moves: [
      { id: 'rail_pass', label: 'RAIL PASS', type: 'SPEED', power: 22, line: 'The Collector waves a rail pass like a warrant.' }, // new
      { id: 'muddy_shoes', label: 'MUDDY SHOES', type: 'GRIT', power: 26, line: 'He stamps. Mud everywhere. He looks horrified.' }, // new
      { id: 'street_names', label: 'STREET NAMES', type: 'GRAPH', power: 14, effect: 'dazzle', chance: 0.3, line: 'He recites every street he can name. It is a short list, said very loudly.' }, // new
      { id: 'paper_bag', label: 'PAPER BAG', type: 'SOUL', power: 0, heal: 30, line: 'A pastry from the bakery on Rue du Petit-Champlain. He eats it slowly.' }, // new
    ],
  },

  // SUMMER '28 — Fate, a year on. No Achilles beat this time: just the clock.
  fate_2028: {
    ...STORY_FOES.fate_2027,
    id: 'fate_2028', title: "SUMMER '28", role: 'boss', level: 32, maxHp: 400, xp: 1200, beat: null,
    intro: 'RIVAL FATE: No snap this time. Just the clock, and you.', // new
    victoryLine: 'The hourglass tips over in the snow and stays there. Fate laughs, once.', // new
    defeatLine: 'Snow, silence, the station below. Fate is still on the plateau. So is next summer.', // new
    rematchLine: 'RIVAL FATE: Again. The clock is patient.', // new
    barks: [{ hp: 0.5, text: 'RIVAL FATE: Still here. A year made you stubborn.' }], // new
    countdown: { move: 'hourglass', turns: 3, repeat: true, label: 'HOURGLASS', only: true },
    moves: [
      { id: 'sand_fall', label: 'SAND FALL', type: 'FATE', power: 13, line: 'Sand pours down out of a clear sky.' },
      { id: 'wrong_turn', label: 'WRONG TURN', type: 'FATE', power: 9, effect: 'dazzle', chance: 0.3, line: 'Every path on the plateau looks the same for a moment.' },
      { id: 'long_way', label: 'THE LONG WAY', type: 'FATE', power: 12, line: 'Fate stretches the road out under your feet.' },
      { id: 'hourglass', label: 'HOURGLASS', type: 'FATE', power: 22, line: 'The last grain drops. Time lands all at once.' },
    ],
  },
};
