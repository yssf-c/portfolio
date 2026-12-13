// ═══════════════════════════════════════════════
// MAGNETS → MOVES (bible: "Magnets and the moves
// they teach"). Every magnet is earned by a story
// MOMENT (`moment` id). A chapter module wires a
// moment with story.wireMoment(id) and awards it
// with story.moment(id); until its chapter is built
// the magnet's legacy sticker capsule on the map is
// how it is earned (see js/game/story.js).
//
// Collecting a magnet teaches its move (`move` id
// in MAGNET_MOVES). Moves use the battle contract
// documented in js/game/battle.js:
//   type      WAVE | GRIT | GEAR | SPEED | GRAPH | DELAY | SOUL | FATE
//   power, hits, crit (0–1), heal, effect / effects
//   ('dazzle' | 'boost' | 'pierce' | 'guard'), chance,
//   pp, priority, counter, escalate, powerRange, fixed,
//   drain, desperation, regen {hp,turns}, recharge,
//   cleanse, ramp, healFull, inflict, inflictChance.
// The six "Existing move" entries keep the numbers
// they have today in config.arcMoves / combat.js.
// ═══════════════════════════════════════════════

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

export const MAGNET_MOVES = {
  seawall_sprint: { id: 'seawall_sprint', label: 'SEAWALL SPRINT', type: 'SPEED', power: 20, priority: true,
    desc: 'Always strikes first.', line: 'Full speed round the seawall, before anyone else moves!' },
  sugar_rush: { id: 'sugar_rush', label: 'SUGAR RUSH', type: 'SOUL', heal: 15, effect: 'boost', pp: 3,
    desc: 'Heal 15, next attack boosted.', line: 'One Nanaimo bar. Custard power!' },
  cox_bay_swell: { id: 'cox_bay_swell', label: 'COX BAY SWELL', type: 'WAVE', power: 30, effect: 'dazzle',
    desc: 'A freezing Pacific set rolls in — big hit + dazzles the foe!', line: 'A wall of ice-cold Cox Bay surf crashes down!' },
  wood_fired: { id: 'wood_fired', label: 'WOOD-FIRED', type: 'SOUL', heal: 30, pp: 2,
    desc: 'Heal 30.', line: 'A sesame bagel straight off the wood fire.' },
  rampart: { id: 'rampart', label: 'RAMPART', type: 'GRIT', effect: 'guard', counter: 0.5,
    desc: 'Guard, then return half of what you blocked.', line: 'Behind the old stone walls of Québec!' },
  fundy_tidebreak: { id: 'fundy_tidebreak', label: 'FUNDY TIDEBREAK', type: 'WAVE', power: 18, hits: 2,
    desc: 'The highest tides on Earth surge in and out — strikes twice!', line: 'The Bay of Fundy rushes in… and rushes in again!' },
  first_wave: { id: 'first_wave', label: 'FIRST WAVE', type: 'WAVE', power: 16, escalate: 8,
    desc: 'Stronger each time you use it in a battle.', line: 'Paddle, pop up… and back out for another!' },
  canal_cadence: { id: 'canal_cadence', label: 'CANAL CADENCE', type: 'SPEED', power: 26, effect: 'boost',
    desc: 'Amsterdam bike pace — hits and powers up next move.', line: '*TRING TRING!* Full Jordaan cadence!' },
  red_carpet: { id: 'red_carpet', label: 'RED CARPET', type: 'GEAR', power: 10, hits: 3, effect: 'dazzle', chance: 0.35,
    desc: 'Three flashbulb hits, may dazzle.', line: 'Flash! Flash! Flash! Over here!' },
  golden_hour: { id: 'golden_hour', label: 'GOLDEN HOUR', type: 'GEAR', power: 26, effect: 'dazzle',
    desc: 'Master A7III shot — blinds foe & hits hard!', line: 'Golden-hour backlight, f/1.8, perfect exposure — blinding!' },
  high_roller: { id: 'high_roller', label: 'HIGH ROLLER', type: 'GRAPH', powerRange: [10, 50],
    desc: 'Power rolls anywhere from 10 to 50.', line: 'All in on black. The wheel spins…' },
  magic_square: { id: 'magic_square', label: 'MAGIC SQUARE', type: 'GRAPH', fixed: 33,
    desc: 'Always exactly 33 damage.', line: 'Every row, every column: thirty-three.' },
  caminito_strike: { id: 'caminito_strike', label: 'CAMINITO STRIKE', type: 'GRIT', power: 34, effect: 'pierce',
    desc: '100 m up a gorge wall, zero fear — pierces any guard!', line: 'Fearless footwork straight off the Caminito del Rey!' },
  maro_cascade: { id: 'maro_cascade', label: 'MARO CASCADE', type: 'WAVE', power: 24, drain: 0.5,
    desc: 'Hit, heal half the damage dealt.', line: 'The Maro waterfall pours straight into the sea!' },
  larache_atay: { id: 'larache_atay', label: 'LARACHE ATAY', type: 'SOUL', heal: 34, effect: 'boost', pp: 2,
    desc: 'Mint tea poured high — heals 34 HP & boosts next attack!', line: 'Nana mint tea poured from a great height. Pure focus!' },
  buzzer_beater: { id: 'buzzer_beater', label: 'BUZZER BEATER', type: 'SPEED', power: 18, desperation: true,
    desc: 'Stronger the lower your HP is.', line: 'Three… two… one… it’s up!' },
  sicilian_defence: { id: 'sicilian_defence', label: 'SICILIAN DEFENCE', type: 'GRAPH', effects: ['guard', 'boost'],
    desc: 'Guard and boost in one turn.', line: '1. e4 c5. Solid, and sharp.' },
  spire: { id: 'spire', label: 'SPIRE', type: 'GRIT', power: 26, crit: 0.5,
    desc: 'High critical chance.', line: 'A forest of marble spires — and one sharp point.' },
  slow_ferry: { id: 'slow_ferry', label: 'SLOW FERRY', type: 'SOUL', regen: { hp: 15, turns: 3 }, pp: 2,
    desc: 'Heal 15 a turn for three turns.', line: 'The ferry takes its time across the lake.' },
  five_villages: { id: 'five_villages', label: 'FIVE VILLAGES', type: 'GRIT', power: 8, hits: 5,
    desc: 'Five small hits.', line: 'Riomaggiore, Manarola, Corniglia, Vernazza, Monterosso!' },
  top_of_europe: { id: 'top_of_europe', label: 'TOP OF EUROPE', type: 'GRIT', power: 52, recharge: true,
    desc: 'The biggest hit in the game, then rest a turn.', line: 'Snow in July, 3,454 metres up!' },
  chapel_bridge: { id: 'chapel_bridge', label: 'CHAPEL BRIDGE', type: 'SOUL', cleanse: true, effect: 'guard',
    desc: 'Clears dazzle and delay, then guards.', line: 'Every plank of the old bridge, no rush.' },
  unfinished_minaret: { id: 'unfinished_minaret', label: 'UNFINISHED MINARET', type: 'SOUL', power: 12, ramp: 6,
    desc: 'Power grows every turn the battle lasts.', line: 'Eight centuries, and still the reason people come.' },
  homeward_bound: { id: 'homeward_bound', label: 'HOMEWARD BOUND', type: 'SOUL', healFull: true, pp: 1,
    desc: 'Full heal, once per battle.', line: 'You never buy a magnet of where you live.' },
};

// Quest moves taught outside the magnets (bible: "Quest moves on top of
// these"). GRAPH SHORTCUT, MIN-CUT FINISHER and SKYLINE FOCUS already live
// in combat.js; the rest arrive with later chapters.
export const QUEST_MOVES = {
  tight_bound: { id: 'tight_bound', label: 'TIGHT BOUND', type: 'GRAPH', power: 22, effect: 'pierce', crit: 0.2,
    desc: 'A tight logarithmic bound — never misses its mark.', line: 'Minimum feature size: as large as it can be.' },
  heel_drop: { id: 'heel_drop', label: 'HEEL DROP', type: 'GRIT', power: 20, effect: 'guard',
    desc: 'Slow eccentric strength: hit, then guard.', line: 'Slow down… and hold.' },
  patience: { id: 'patience', label: 'PATIENCE', type: 'DELAY', power: 10, ramp: 8,
    desc: 'Stronger the longer the battle lasts.', line: 'Week after week. It adds up.' },
};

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
