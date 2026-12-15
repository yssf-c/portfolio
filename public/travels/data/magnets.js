// ═══════════════════════════════════════════════
// MAGNETS → MOVES (bible: "Magnets and the moves
// they teach"). Every magnet is earned by a story
// MOMENT (`moment` id). A chapter module wires a
// moment with story.wireMoment(id) and awards it
// with story.moment(id); until its chapter is built
// the magnet's legacy sticker capsule on the map is
// how it is earned (see js/game/story.js).
//
// Collecting a magnet teaches its move (`move` id).
// Duels v2: every move is a technique in
// data/techniques.js (the battle contract is in
// js/game/battle.js); MAGNET_MOVES / QUEST_MOVES
// below are views onto that catalog.
// ═══════════════════════════════════════════════

import { TECH } from './techniques.js';

export const MAGNET_TABLE = [
  // Canada
  { id: 'vancouver',   moment: 'vancouver_seawall',  earnedBy: 'Lap the seawall before sunset',        move: 'seawall_sprint',  chapter: 'ch1' },
  { id: 'nanaimo',     moment: 'nanaimo_stamp',      earnedBy: "The Bar Judge's stamp",                move: 'sugar_rush',      chapter: 'ch1' },
  { id: 'tofino',      moment: 'tofino_stamp',       earnedBy: "Tide Warden's stamp",                  move: 'cox_bay_swell',   chapter: 'ch1' },
  { id: 'montreal',    moment: 'montreal_bagels',    earnedBy: 'Warm bagels over three bridges',       move: 'wood_fired',      chapter: 'ch2' },
  { id: 'quebec_city', moment: 'quebec_phrases',     earnedBy: 'Three phrases, one gate',              move: 'rampart',         chapter: 'ch2' },
  { id: 'moncton',     moment: 'moncton_tide_cave',  earnedBy: 'Reach the tide cave and get out',      move: 'fundy_tidebreak', chapter: 'ch2' },
  { id: 'halifax',     moment: 'halifax_first_wave', earnedBy: 'Stand up on your first wave',          move: 'first_wave',      chapter: 'ch2' },
  // Europe and Morocco
  { id: 'amsterdam',   moment: 'amsterdam_stamp',    earnedBy: "Canal Racer's stamp",                  move: 'canal_cadence',   chapter: 'ch3' },
  { id: 'cannes',      moment: 'cannes_photo_brief', earnedBy: 'Win the red-carpet photo brief',       move: 'red_carpet',      chapter: 'ch3' },
  { id: 'nice',        moment: 'nice_stakeout',      earnedBy: 'The stakeout on Castle Hill',          move: 'golden_hour',     chapter: 'ch3' },
  { id: 'monaco',      moment: 'monaco_chess',       earnedBy: 'Beat CONCIERGE-9 at chess',            move: 'high_roller',     chapter: 'ch3' },
  { id: 'barcelona',   moment: 'barcelona_stamp',    earnedBy: "El Arquitecto's stamp",                move: 'magic_square',    chapter: 'ch4' },
  { id: 'malaga',      moment: 'malaga_stamp',       earnedBy: "Gorge Guardian's stamp",               move: 'caminito_strike', chapter: 'ch4' },
  { id: 'nerja',       moment: 'nerja_waterfall',    earnedBy: 'Kayak under the Maro waterfall',       move: 'maro_cascade',    chapter: 'ch4' },
  { id: 'larache',     moment: 'larache_tea',        earnedBy: 'Pour the tea with Old Friend',         move: 'larache_atay',    chapter: 'ch4' },
  // The getaway
  { id: 'new_york',    moment: 'nyc_souvenir_cart',  earnedBy: 'The one cart the Collector missed',    move: 'buzzer_beater',   chapter: 'ch5', isNew: true },
  // The Grand Continental, 2027
  { id: 'paris',       moment: 'paris_sacre_coeur',  earnedBy: 'Top of the Sacré-Cœur steps',          move: 'sicilian_defence', chapter: 'ch7' },
  { id: 'milan',       moment: 'milan_duomo',        earnedBy: 'Beat Ace on the Duomo roof',           move: 'spire',           chapter: 'ch7' },
  { id: 'lake_como',   moment: 'como_ferry_day',     earnedBy: 'Finish the ferry day',                 move: 'slow_ferry',      chapter: 'ch7' },
  { id: 'la_spezia',   moment: 'cinque_terre',       earnedBy: 'All five villages',                    move: 'five_villages',   chapter: 'ch7' },
  { id: 'interlaken',  moment: 'jungfraujoch',       earnedBy: 'Jungfraujoch',                         move: 'top_of_europe',   chapter: 'ch7' },
  { id: 'lucerne',     moment: 'chapel_bridge',      earnedBy: 'Walk the Chapel Bridge',               move: 'chapel_bridge',   chapter: 'ch7' },
  { id: 'rabat',       moment: 'hassan_tower',       earnedBy: 'Foot of the Hassan Tower',             move: 'unfinished_minaret', chapter: 'ch7' },
  { id: 'ottawa',      moment: 'epilogue_ottawa',    earnedBy: 'The epilogue',                         move: 'homeward_bound',  chapter: 'epilogue', isNew: true },
];

// The magnets that exist as stickers today (22) — the two new ones need art
// (assets/new_york.webp, assets/ottawa.webp) from a later phase.
export const LEGACY_MAGNET_IDS = MAGNET_TABLE.filter((m) => !m.isNew).map((m) => m.id);

// Duels v2: the moves themselves live in the technique catalog
// (data/techniques.js: cost, cooldown, link, ranks). These tables point at
// it so the fridge, the magnet toast and the story all read one truth.
export const MAGNET_MOVES = Object.freeze(Object.fromEntries(
  MAGNET_TABLE.filter((r) => r.move && TECH[r.move]).map((r) => [r.move, TECH[r.move]]),
));

// Quest moves taught outside the magnets (bible: "Quest moves on top of
// these"). GRAPH SHORTCUT, MIN-CUT FINISHER and SKYLINE FOCUS are starters /
// Keeper techniques in the catalog; these three arrive with Chapter 6.
export const QUEST_MOVES = Object.freeze({ tight_bound: TECH.tight_bound, heel_drop: TECH.heel_drop, patience: TECH.patience });

/**
 * How many magnets are on the fridge door, out of how many slots. The ONE
 * count the fridge (Stickerdex) and the HUD both show. `has(id)` is "on the
 * door right now" (state.has: collected and not stolen).
 */
export function magnetTally(has) {
  let have = 0;
  for (const m of MAGNET_TABLE) if (has(m.id)) have++;
  return { have, total: MAGNET_TABLE.length };
}

export const magnetFor = (id) => MAGNET_TABLE.find((m) => m.id === id) || null;
export const magnetByMoment = (moment) => MAGNET_TABLE.find((m) => m.moment === moment) || null;
export const moveForMagnet = (id) => {
  const m = magnetFor(id);
  return m ? MAGNET_MOVES[m.move] || null : null;
};

// Presentation only. Save data and completion always use the full table.
export function visibleMagnets(has, home = false) {
  return MAGNET_TABLE.filter(row => !row.isNew || has(row.id) || (home && row.id === 'ottawa'));
}
