// ═══════════════════════════════════════════════
// TECHNIQUES — the Kit (Duels v2). Every move Youssef
// can pack, with what it costs (momentum, 0–8), how
// long it rests (cooldown, 0–5 of his turns), what it
// links after, how it grows (Rank II at 8 career uses,
// Rank III at 20) and where it comes from.
//
// Fields keep the meaning js/game/battle.js gives them
// (normalizeMove): power · hits · heal · healFull ·
// fixed · powerRange · crit · effect/effects ('dazzle'
// 'boost' 'pierce' 'guard') · chance (dazzle odds) ·
// priority · counter · escalate · ramp · drain ·
// desperation · recharge · regen · cleanse, plus v2:
//   inflict { status: 'delayed'|'jetlag'|'redtape', chance }
//   steal 'boost' · strip 'guard'|'boost' · veil n
//   reveal n|'all' · interrupt · mark · resetCooldowns
//   repeatLast · oncePerDuel · snack (the snack slot,
//   keeps PP) · builtin (CATCH BREATH: never a slot)
//   link { after: TYPE | techId | tag, bonus: { power,
//     cost, hits, inflict, reveal, crit, refund } }
//     tags: guard · heal · breath · boost · multi · hex · priority
//   ranks [null, RankII, RankIII]: absolute values merged
//     over the base (III is merged over II)
//   source { kind, ref, hint, need? }: kind is starter ·
//     keeper · ace · magnet · route · curio · quest ·
//     synergy · arc · bag. js/game/carryon.js
//     knownTechniques() reads it to build the binder.
//
// Ids are save data (state.techUses, carryOn.slots):
// never rename one.
// ═══════════════════════════════════════════════

const T = [
  // ── Starters (Prologue) ──
  {
    id: 'trail_dash', name: 'TRAIL DASH', type: 'SPEED', cost: 0, cooldown: 0, power: 18,
    ranks: [null, { power: 20 }, { power: 20, crit: 0.15 }],
    source: { kind: 'starter', ref: 'prologue', hint: 'Packed since the Prologue.' },
    desc: 'Free opener. Always affordable.', line: 'Trail runners on. A quick dash straight in.',
  },
  {
    id: 'graph_shortcut', name: 'GRAPH SHORTCUT', type: 'GRAPH', cost: 0, cooldown: 0, power: 20, effect: 'pierce',
    ranks: [null, { power: 22 }, { power: 22, link: { after: 'GRAPH', bonus: { crit: 0.3 } } }],
    source: { kind: 'starter', ref: 'prologue', hint: 'From the uOttawa lab.' },
    desc: 'Free. Shortest path: ignores guard.', line: 'Dijkstra says this is the shortest path.',
  },
  {
    id: 'a7iii_flash', name: 'A7III FLASH', type: 'GEAR', cost: 1, cooldown: 0, power: 16, effect: 'dazzle', chance: 0.4, reveal: 1,
    ranks: [null, { cost: 0 }, { cost: 0, chance: 0.6 }],
    source: { kind: 'starter', ref: 'prologue', hint: 'The camera was always in the bag.' },
    desc: 'Scouts one weakness. May dazzle.', line: 'The A7III flash pops right in their eyes.',
  },
  {
    id: 'second_wind', name: 'SECOND WIND', type: 'SOUL', cost: 1, cooldown: 3, heal: 22,
    ranks: [null, { heal: 26 }, { heal: 26, cleanse: true }],
    source: { kind: 'starter', ref: 'prologue', hint: 'Packed since the Prologue.' },
    desc: 'Heal 22. Rests three turns.', line: 'Deep breath. Plant the feet. Ready for anything.',
  },
  {
    id: 'catch_breath', name: 'CATCH BREATH', type: 'SOUL', cost: 0, cooldown: 0, builtin: true,
    source: { kind: 'starter', ref: 'builtin', hint: 'Always there. Not a slot.' },
    desc: 'Skip the attack: +3 extra momentum, take less this round.', line: 'Hands on knees. In through the nose.',
  },

  // ── Quests and the camera ──
  {
    id: 'shutter_burst', name: 'SHUTTER BURST', type: 'GEAR', cost: 3, cooldown: 1, power: 8, hits: 3, effect: 'dazzle', chance: 0.3, // Duels v2: cost 1 → 2 (packed in every duel and the top pick Prologue–Ch7; 24 dmg/MO beat everything); 2 → 3 (Ch1–2 momentum: at 2 it, A7III and the free hits never spent more than the +2 a turn, so the bar sat full)
    ranks: [null, { power: 9 }, { power: 9, reveal: 1 }],
    source: { kind: 'quest', ref: 'photo:1', hint: 'Snap your first photo spot.', need: { photos: 1 } },
    desc: 'Three quick frames. A breaker. May dazzle.', line: 'Ten frames a second. Click-click-click.',
  },
  {
    id: 'min_cut', name: 'MIN-CUT FINISHER', type: 'GRAPH', cost: 2, cooldown: 0, power: 30, effect: 'pierce', strip: 'guard',
    ranks: [null, { cost: 1 }, { cost: 1, crit: 0.2 }],
    source: { kind: 'quest', ref: 'proper_triangulation', hint: 'Finish the Proper Triangulation quest.', need: { quest: 'proper_triangulation' } },
    desc: 'Cuts through guard and knocks it down.', line: 'Find the minimum cut, and sever it. Q.E.D.',
  },
  {
    id: 'tight_bound', name: 'TIGHT BOUND', type: 'GRAPH', cost: 1, cooldown: 0, power: 22, effect: 'pierce', crit: 0.2,
    ranks: [null, { power: 25 }, { power: 25, link: { after: 'GRAPH', bonus: { refund: 1 } } }],
    source: { kind: 'quest', ref: 'ch6', hint: 'Learned on the comeback.', need: { learned: 'tight_bound' } },
    desc: 'Pierces guard, likes to crit.', line: 'Minimum feature size: pushed to the tightest bound.',
  },
  {
    id: 'heel_drop', name: 'HEEL DROP', type: 'GRIT', cost: 1, cooldown: 1, power: 20, effect: 'guard',
    link: { after: 'guard', bonus: { power: 0.5 } },
    ranks: [null, { power: 23 }, { power: 23, counter: 0.3 }],
    source: { kind: 'quest', ref: 'ch6', hint: 'Learned on the comeback.', need: { learned: 'heel_drop' } },
    desc: 'Hit, then guard. Links after a guard.', line: 'Three seconds down. Hold the heel. Guard up.',
  },
  {
    id: 'patience', name: 'PATIENCE', type: 'DELAY', cost: 1, cooldown: 0, power: 10, ramp: 8,
    ranks: [null, { ramp: 9 }, { ramp: 9, inflict: { status: 'delayed', chance: 0.25 } }],
    source: { kind: 'quest', ref: 'ch6', hint: 'Learned on the comeback.', need: { learned: 'patience' } },
    desc: 'Grows every round the duel lasts.', line: 'Week by week. The quiet work adds up.',
  },

  // ── Arc rewards (also the Tofino, Moncton and Málaga magnets) ──
  {
    id: 'cox_bay_swell', name: 'COX BAY SWELL', type: 'WAVE', cost: 4, cooldown: 0, power: 36, effect: 'dazzle', chance: 0.6, // Ch2's momentum sink: 3/30 → 4/36 (two turns' income: bank for it)
    ranks: [null, { cost: 3 }, { cost: 3, link: { after: 'WAVE', bonus: { power: 0.3 } } }],
    source: { kind: 'arc', ref: 'pacific', hint: 'The Tide Warden guards it in Tofino.', need: { any: [{ arc: 'pacific' }, { magnet: 'tofino' }] } },
    desc: 'Heavy surf. Often dazzles.', line: 'A wall of freezing Cox Bay whitewater crashes down.',
  },
  {
    id: 'fundy_tidebreak', name: 'FUNDY TIDEBREAK', type: 'WAVE', cost: 3, cooldown: 0, power: 18, hits: 2,
    ranks: [null, { power: 20 }, { power: 20, inflict: { status: 'delayed', chance: 0.3 } }],
    source: { kind: 'arc', ref: 'atlantic', hint: 'A tide cave near Moncton.', need: { any: [{ arc: 'atlantic' }, { magnet: 'moncton' }] } },
    desc: 'Strikes twice.', line: 'The Bay of Fundy surges in, and surges back.',
  },
  {
    id: 'caminito_strike', name: 'CAMINITO STRIKE', type: 'GRIT', cost: 3, cooldown: 0, power: 34, effect: 'pierce',
    ranks: [null, { power: 38 }, { power: 38, strip: 'guard' }],
    source: { kind: 'arc', ref: 'med', hint: 'One plank wide, near Málaga.', need: { any: [{ arc: 'med' }, { magnet: 'malaga' }] } },
    desc: 'Heavy, pierces guard.', line: 'No wobble on the cliff planks. Straight through their guard.',
  },

  // ── Order synergies (forged the night before) ──
  {
    id: 'double_ocean', name: 'DOUBLE OCEAN', type: 'WAVE', cost: 5, cooldown: 2, power: 22, hits: 2,
    ranks: [null, { cost: 4 }, { cost: 4, link: { after: 'WAVE', bonus: { hits: 1 } } }],
    source: { kind: 'synergy', ref: 'pacific>atlantic>med', hint: 'Forged from one order of the three coasts.' },
    desc: 'Two oceans at once. Strikes twice.', line: 'Two oceans arrive at once, one from each coast.',
  },
  {
    id: 'solar_riptide', name: 'SOLAR RIPTIDE', type: 'WAVE', cost: 4, cooldown: 2, power: 36, effect: 'dazzle', chance: 0.6,
    ranks: [null, { cost: 3 }, { cost: 3, power: 40 }],
    source: { kind: 'synergy', ref: 'pacific>med>atlantic', hint: 'Forged from one order of the three coasts.' },
    desc: 'Heavy, often dazzles.', line: 'Mediterranean glare on a Pacific riptide.',
  },
  {
    id: 'road_rush', name: 'ROAD TRIP RUSH', type: 'SPEED', cost: 4, cooldown: 2, power: 32, effect: 'boost',
    ranks: [null, { cost: 3 }, { cost: 3, power: 35 }],
    source: { kind: 'synergy', ref: 'atlantic>pacific>med', hint: 'Forged from one order of the three coasts.' },
    desc: 'Fast strike, boosts the next.', line: 'Trans-Canada momentum, one playlist on repeat.',
  },
  {
    id: 'strait_breaker', name: 'STRAIT BREAKER', type: 'GRIT', cost: 5, cooldown: 2, power: 40, effect: 'pierce',
    ranks: [null, { cost: 4 }, { cost: 4, strip: 'guard' }],
    source: { kind: 'synergy', ref: 'atlantic>med>pacific', hint: 'Forged from one order of the three coasts.' },
    desc: 'Breaks through any guard.', line: 'The Halifax pier and the Strait of Gibraltar, in one swing.',
  },
  {
    id: 'medina_tempest', name: 'MEDINA TEMPEST', type: 'SOUL', cost: 4, cooldown: 2, power: 26, heal: 12,
    ranks: [null, { cost: 3 }, { cost: 3, heal: 16 }],
    source: { kind: 'synergy', ref: 'med>pacific>atlantic', hint: 'Forged from one order of the three coasts.' },
    desc: 'Hits, then heals 12.', line: 'Mint-tea focus turns into a coastal storm.',
  },
  {
    id: 'horizon_gambit', name: 'HORIZON GAMBIT', type: 'SPEED', cost: 5, cooldown: 2, power: 34, crit: 0.65,
    ranks: [null, { cost: 4 }, { cost: 4, crit: 0.75 }],
    source: { kind: 'synergy', ref: 'med>atlantic>pacific', hint: 'Forged from one order of the three coasts.' },
    desc: 'High critical chance.', line: 'Golden-hour timing, Larache to Tofino.',
  },

  // ── Magnet signatures (data/magnets.js MAGNET_TABLE) ──
  {
    id: 'seawall_sprint', name: 'SEAWALL SPRINT', type: 'SPEED', cost: 1, cooldown: 0, power: 20, priority: true,
    link: { after: 'guard', bonus: { hits: 1 } },
    ranks: [null, { power: 22 }, { power: 22, crit: 0.15 }],
    source: { kind: 'magnet', ref: 'vancouver', hint: 'Lap the Vancouver seawall before sunset.' },
    desc: 'Always first. Twice after a guard.', line: 'Full tilt round Stanley Park before anyone blinks.',
  },
  {
    id: 'rampart', name: 'RAMPART', type: 'GRIT', cost: 1, cooldown: 1, effect: 'guard', counter: 0.5,
    ranks: [null, { counter: 0.6 }, { counter: 0.7 }],
    source: { kind: 'magnet', ref: 'quebec_city', hint: 'Three phrases at a Québec gate.' },
    desc: 'Guard, then send back half of what you blocked.', line: 'Behind Québec\'s stone walls. Take the hit, send half back.',
  },
  {
    id: 'first_wave', name: 'FIRST WAVE', type: 'WAVE', cost: 1, cooldown: 0, power: 16, escalate: 8,
    ranks: [null, { power: 18 }, { power: 18, escalate: 10 }],
    source: { kind: 'magnet', ref: 'halifax', hint: 'Stand up on your first wave in Nova Scotia.' },
    desc: 'Stronger every time you use it in a duel.', line: 'Paddle hard, pop up clean, then paddle straight back out.',
  },
  {
    id: 'canal_cadence', name: 'CANAL CADENCE', type: 'SPEED', cost: 2, cooldown: 0, power: 26, effect: 'boost',
    link: { after: 'SPEED', bonus: { refund: 2 } },
    ranks: [null, { power: 28 }, { power: 28, priority: true }],
    source: { kind: 'magnet', ref: 'amsterdam', hint: 'The Canal Racer\'s stamp, Amsterdam.' },
    desc: 'Hits and boosts the next. Refunds 2 after SPEED.', line: 'Tring tring. Full Jordaan cadence.',
  },
  {
    id: 'red_carpet', name: 'RED CARPET', type: 'GEAR', cost: 2, cooldown: 1, power: 10, hits: 3, effect: 'dazzle', chance: 0.35,
    ranks: [null, { cost: 1 }, { cost: 1, reveal: 1 }],
    source: { kind: 'magnet', ref: 'cannes', hint: 'A red-carpet photo brief in Cannes.' },
    desc: 'Three flashbulbs. A breaker. May dazzle.', line: 'Flash, flash, flash. Nobody gets a candid.',
  },
  {
    id: 'golden_hour', name: 'GOLDEN HOUR', type: 'GEAR', cost: 3, cooldown: 1, power: 26, effect: 'dazzle', chance: 0.5,
    link: { after: 'GEAR', bonus: { power: 0.5 } },
    ranks: [null, { power: 30 }, { power: 30, reveal: 1 }],
    source: { kind: 'magnet', ref: 'nice', hint: 'Castle Hill, Nice. Or a full album.', need: { any: [{ magnet: 'nice' }, { photos: 3 }] } },
    desc: 'Big backlit hit. +50% after a GEAR technique.', line: 'Golden backlight, f/1.8, perfect exposure.',
  },
  {
    id: 'high_roller', name: 'HIGH ROLLER', type: 'GRAPH', cost: 2, cooldown: 0, powerRange: [10, 50],
    ranks: [null, { powerRange: [14, 50] }, { powerRange: [18, 54] }],
    source: { kind: 'magnet', ref: 'monaco', hint: 'Beat a chess robot in Monaco.' },
    desc: 'Rolls anywhere from 10 to 50.', line: 'Chips on black at the Monaco felt. The wheel spins.',
  },
  {
    id: 'magic_square', name: 'MAGIC SQUARE', type: 'GRAPH', cost: 3, cooldown: 0, fixed: 33,
    ranks: [null, { cost: 2 }, { cost: 2, fixed: 36 }],
    source: { kind: 'magnet', ref: 'barcelona', hint: 'El Arquitecto\'s stamp, Barcelona.' },
    desc: 'Always exactly 33.', line: 'Every row, column and diagonal locks to thirty-three.',
  },
  {
    id: 'maro_cascade', name: 'MARO CASCADE', type: 'WAVE', cost: 2, cooldown: 0, power: 24, drain: 0.5,
    ranks: [null, { drain: 0.6 }, { drain: 0.6, cleanse: true }],
    source: { kind: 'magnet', ref: 'nerja', hint: 'Kayak under the Maro waterfall.' },
    desc: 'Hit and heal half of it back.', line: 'Fresh waterfall off the Nerja cliffs, straight into salt sea.',
  },
  {
    id: 'buzzer_beater', name: 'BUZZER BEATER', type: 'SPEED', cost: 1, cooldown: 0, power: 18, desperation: true,
    ranks: [null, { power: 20 }, { power: 20, priority: true }],
    source: { kind: 'magnet', ref: 'new_york', hint: 'The one New York cart the Collector missed.' },
    desc: 'Hits harder the lower your HP.', line: 'Three, two, one. High off the glass.',
  },
  {
    id: 'sicilian_defence', name: 'SICILIAN DEFENCE', type: 'GRAPH', cost: 2, cooldown: 2, effects: ['guard', 'boost'],
    ranks: [null, { cooldown: 1 }, { cooldown: 1, counter: 0.3 }],
    source: { kind: 'magnet', ref: 'paris', hint: 'Top of the Sacré-Cœur steps.' },
    desc: 'Guard and boost in one turn.', line: '1. e4 c5. Quiet at the café table, sharp on the counter.',
  },
  {
    id: 'spire', name: 'SPIRE', type: 'GRIT', cost: 2, cooldown: 0, power: 26, crit: 0.5,
    ranks: [null, { power: 29 }, { power: 29, crit: 0.65 }],
    source: { kind: 'magnet', ref: 'milan', hint: 'Beat Ace on the Duomo roof.' },
    desc: 'High critical chance.', line: 'A forest of white marble spires, and one sharp point.',
  },
  {
    id: 'slow_ferry', name: 'SLOW FERRY', type: 'SOUL', cost: 3, cooldown: 4, regen: { hp: 15, turns: 3 },
    ranks: [null, { cost: 2 }, { cost: 2, cleanse: true }],
    source: { kind: 'magnet', ref: 'lake_como', hint: 'Finish a ferry day on Lake Como.' },
    desc: 'Heal 15 a turn for three turns.', line: 'Top deck on Lake Como. Let the villas drift past.',
  },
  {
    id: 'five_villages', name: 'FIVE VILLAGES', type: 'GRIT', cost: 4, cooldown: 2, power: 8, hits: 5,
    ranks: [null, { power: 9 }, { power: 9, link: { after: 'GRIT', bonus: { cost: -2 } } }],
    source: { kind: 'magnet', ref: 'la_spezia', hint: 'All five Cinque Terre villages.' },
    desc: 'Five quick hits. The best breaker there is.', line: 'Riomaggiore, Manarola, Corniglia, Vernazza, Monterosso.',
  },
  {
    id: 'top_of_europe', name: 'TOP OF EUROPE', type: 'GRIT', cost: 5, cooldown: 3, power: 58, recharge: true,
    ranks: [null, { power: 62 }, { power: 62, effect: 'pierce' }],
    source: { kind: 'magnet', ref: 'interlaken', hint: 'Jungfraujoch.' },
    desc: 'The biggest hit there is. Then you rest a turn.', line: 'Snow in July at 3,454 metres. Everything goes white.',
  },
  {
    id: 'chapel_bridge', name: 'CHAPEL BRIDGE', type: 'SOUL', cost: 1, cooldown: 2, cleanse: true, effect: 'guard',
    ranks: [null, { cooldown: 1 }, { cooldown: 1, heal: 10 }],
    source: { kind: 'magnet', ref: 'lucerne', hint: 'Walk the Chapel Bridge in Lucerne.' },
    desc: 'Clears dazzle and delay, then guards.', line: 'Warm timber planks over the Reuss. Clear head, steady footing.',
  },
  {
    id: 'unfinished_minaret', name: 'UNFINISHED MINARET', type: 'SOUL', cost: 1, cooldown: 0, power: 12, ramp: 6,
    ranks: [null, { ramp: 7 }, { ramp: 7, cost: 0 }],
    source: { kind: 'magnet', ref: 'rabat', hint: 'The foot of the Hassan Tower, Rabat.' },
    desc: 'Grows every round the duel lasts.', line: 'Eight centuries at Hassan Tower. Stronger every turn.',
  },
  {
    id: 'homeward_bound', name: 'HOMEWARD BOUND', type: 'SOUL', cost: 6, cooldown: 0, healFull: true, oncePerDuel: true,
    ranks: [null, { cost: 5 }, { cost: 4 }],
    source: { kind: 'magnet', ref: 'ottawa', hint: 'The epilogue.' },
    desc: 'Full heal, once per duel.', line: 'Homemade magnet on the kitchen door. Full strength.',
  },

  // ── Snacks (the snack slot: free, PP per duel) ──
  {
    id: 'sugar_rush', name: 'SUGAR RUSH', type: 'SOUL', cost: 0, cooldown: 0, heal: 15, effect: 'boost', pp: 3, snack: true,
    source: { kind: 'magnet', ref: 'nanaimo', hint: 'The Bar Judge\'s stamp, Nanaimo.' },
    desc: 'Heal 15 and boost the next strike.', line: 'Crumb, custard, dark glaze. Pure Nanaimo fuel.',
  },
  {
    id: 'wood_fired', name: 'WOOD-FIRED', type: 'SOUL', cost: 0, cooldown: 0, heal: 30, pp: 2, snack: true,
    source: { kind: 'magnet', ref: 'montreal', hint: 'Warm bagels over three Montréal bridges.' },
    desc: 'Heal 30.', line: 'Still steaming off the Montréal wood fire.',
  },
  {
    id: 'larache_atay', name: 'LARACHE ATAY', type: 'SOUL', cost: 0, cooldown: 0, heal: 34, effect: 'boost', pp: 2, snack: true,
    source: { kind: 'magnet', ref: 'larache', hint: 'Pour the tea with an old friend in Larache.', need: { any: [{ magnet: 'larache' }, { arc: 'med' }] } },
    desc: 'Heal 34 and boost the next attack.', line: 'Sweet nana mint poured from shoulder height. Foam to the rim.',
  },
  {
    id: 'paella_feast', name: 'PAELLA FEAST', type: 'SOUL', cost: 0, cooldown: 0, heal: 38, pp: 2, snack: true,
    source: { kind: 'bag', ref: 'paella', hint: 'Carry a paella in the Bag.', need: { bag: ['paella'] } },
    desc: 'Heal 38.', line: 'A pan of saffron paella the size of a table.',
  },
  {
    id: 'espeto_grill', name: 'ESPETO GRILL', type: 'SOUL', cost: 0, cooldown: 0, heal: 30, pp: 2, snack: true,
    source: { kind: 'bag', ref: 'espeto', hint: 'Carry an espeto in the Bag.', need: { bag: ['espeto'] } },
    desc: 'Heal 30.', line: 'Sardines charred over olive wood, right on the beach.',
  },
  {
    id: 'mint_tea_sip', name: 'MINT TEA SIP', type: 'SOUL', cost: 0, cooldown: 0, heal: 26, effect: 'boost', pp: 2, snack: true,
    source: { kind: 'bag', ref: 'mint_tea', hint: 'Carry mint tea in the Bag.', need: { bag: ['mint_tea'] } },
    desc: 'Heal 26 and boost.', line: 'A warm glass of Larache mint tea. Sweet and sharp.',
  },
  {
    id: 'cafe_snack', name: 'CAFÉ SNACK', type: 'SOUL', cost: 0, cooldown: 0, heal: 24, pp: 2, snack: true,
    source: { kind: 'bag', ref: 'pastry', hint: 'Carry a croissant or a stroopwafel.', need: { bag: ['croissant', 'stroopwafel'] } },
    desc: 'Heal 24.', line: 'A quick pastry bite between rounds.',
  },

  // ── Tower Ace (six meetings) ──
  {
    id: 'stair_count', name: 'STAIR COUNT', type: 'SPEED', cost: 1, cooldown: 0, power: 9, hits: 2,
    ranks: [null, { power: 10 }, { power: 10, link: { after: 'SPEED', bonus: { hits: 1 } } }],
    source: { kind: 'ace', ref: 'prologue', hint: 'Meet Ace for the first time.', need: { flag: 'ace:prologue' } },
    desc: 'Two quick steps. Cheap breaker.', line: 'Counting the steps out loud, like Ace does.',
  },
  {
    id: 'skyline_focus', name: 'SKYLINE FOCUS', type: 'SPEED', cost: 2, cooldown: 0, power: 24, crit: 0.3,
    ranks: [null, { crit: 0.4 }, { crit: 0.4, effect: 'pierce' }],
    source: { kind: 'ace', ref: 'toronto', hint: 'Beat Ace at the top of Toronto.', need: { any: [{ defeated: 'tower_ace' }, { chapter: 'side_toronto' }] } },
    desc: 'Sharp critical strike.', line: 'EdgeWalk nerves. A pinpoint strike.',
  },
  {
    id: 'eiffel_stairs', name: 'EIFFEL STAIRS', type: 'SPEED', cost: 1, cooldown: 0, power: 14, escalate: 6,
    ranks: [null, { escalate: 7 }, { escalate: 7, cost: 0 }],
    source: { kind: 'ace', ref: 'c3', hint: 'Race Ace up the Eiffel Tower.', need: { flag: 'c3:ace' } },
    desc: 'Stronger every time you use it in a duel.', line: 'Six hundred and seventy-four steps. Keep counting.',
  },
  {
    id: 'window_seat', name: 'WINDOW SEAT', type: 'SPEED', cost: 2, cooldown: 2, power: 10, priority: true, effect: 'boost',
    ranks: [null, { power: 13 }, { power: 13, cooldown: 1 }],
    source: { kind: 'ace', ref: 'int3', hint: 'The night before the big flight.', need: { chapter: 'int3' } },
    desc: 'First in line, and boosts the next.', line: 'Boarding group one. Window seat. Head start.',
  },
  {
    id: 'speed_chess', name: 'SPEED CHESS', type: 'SPEED', cost: 1, cooldown: 0, power: 16,
    link: { after: 'GRAPH', bonus: { hits: 1 } },
    ranks: [null, { power: 18 }, { power: 18, inflict: { status: 'redtape', chance: 0.3 } }],
    source: { kind: 'ace', ref: 'c6', hint: 'A game of chess with Ace, sitting down.', need: { flag: 'c6:chess' } },
    desc: 'Strikes twice right after a GRAPH technique.', line: 'Thirty seconds on the clock. Move, tap, move.',
  },
  {
    id: 'rooftop_sprint', name: 'ROOFTOP SPRINT', type: 'SPEED', cost: 3, cooldown: 2, power: 30, priority: true, crit: 0.25,
    ranks: [null, { power: 33 }, { power: 33, cost: 2 }],
    source: { kind: 'ace', ref: 'c7', hint: 'Beat Ace on a cathedral roof.', need: { flag: 'c7:ace' } },
    desc: 'Heavy, always first, likes to crit.', line: 'Across the Duomo terraces, spire to spire.',
  },

  // ── Keepers (each stamp teaches one) ──
  {
    id: 'clean_finish', name: 'CLEAN FINISH', type: 'SOUL', cost: 4, cooldown: 0, power: 34, // Ch1's momentum sink: 2/24 → 4/34 (the Bar Judge's finisher, worth saving for)
    link: { after: 'heal', bonus: { power: 0.5 } },
    ranks: [null, { power: 38 }, { power: 38, cleanse: true }],
    source: { kind: 'keeper', ref: 'bar_judge', hint: 'The Keeper in Nanaimo judges it.', need: { stamp: 'bar_judge' } },
    desc: 'Scored on the finish. +50% right after a heal.', line: 'Clean layers, clean cut, clean finish.',
  },
  {
    id: 'read_the_set', name: 'READ THE SET', type: 'WAVE', cost: 1, cooldown: 1, power: 14, effect: 'guard',
    ranks: [null, { power: 16 }, { power: 16, counter: 0.3 }],
    source: { kind: 'keeper', ref: 'tide_warden', hint: 'The Keeper in Tofino reads the water.', need: { stamp: 'tide_warden' } },
    desc: 'Hit, then hold: guards the next blow.', line: 'Let three waves go. Take the fourth.',
  },
  {
    id: 'pole_shift', name: 'POLE SHIFT', type: 'GEAR', cost: 2, cooldown: 2, power: 12, steal: 'boost', strip: 'guard', reveal: 1,
    ranks: [null, { cooldown: 1 }, { cooldown: 1, power: 16 }],
    source: { kind: 'keeper', ref: 'magnetist', hint: 'The Keeper in Moncton flips it.', need: { stamp: 'magnetist' } },
    desc: 'Steals a boost, drops a guard, shows a weakness.', line: 'Magnetic Hill rolls the wrong way again.',
  },
  {
    id: 'sea_legs', name: 'SEA LEGS', type: 'WAVE', cost: 1, cooldown: 0, power: 18, cleanse: true,
    ranks: [null, { power: 20 }, { power: 20, effect: 'guard' }],
    source: { kind: 'keeper', ref: 'gale_captain', hint: 'The Keeper in Halifax has them.', need: { stamp: 'gale_captain' } },
    desc: 'Hit and shake off dazzle and delay.', line: 'Feet wide, knees soft. The deck can do what it likes.',
  },
  {
    id: 'red_lane', name: 'RED LANE', type: 'SPEED', cost: 1, cooldown: 0, power: 11, hits: 2, priority: true,
    ranks: [null, { power: 12 }, { power: 12, hits: 3 }],
    source: { kind: 'keeper', ref: 'canal_racer', hint: 'The Keeper in Amsterdam rides it.', need: { stamp: 'canal_racer' } },
    desc: 'Two quick hits. Goes first.', line: 'Bell once, bell twice, down the red lane.',
  },
  {
    id: 'measure_twice', name: 'MEASURE TWICE', type: 'GRAPH', cost: 2, cooldown: 3, reveal: 'all', effect: 'boost',
    ranks: [null, { cost: 1 }, { cost: 1, cooldown: 2 }],
    source: { kind: 'keeper', ref: 'el_arquitecto', hint: 'The Keeper in Barcelona draws it.', need: { stamp: 'el_arquitecto' } },
    desc: 'Shows every weakness and boosts the next hit.', line: 'Measure twice. The Sagrada Família is still measuring.',
  },
  {
    id: 'one_plank_wide', name: 'ONE PLANK WIDE', type: 'GRIT', cost: 4, cooldown: 2, power: 36, effect: 'pierce',
    link: { after: 'guard', bonus: { cost: -2 } },
    ranks: [null, { power: 40 }, { power: 40, crit: 0.2 }],
    source: { kind: 'keeper', ref: 'gorge_guardian', hint: 'The Keeper of the gorge near Málaga.', need: { stamp: 'gorge_guardian' } },
    desc: 'Heavy, pierces guard. Costs 2 less after a guard.', line: 'Eyes on the next plank. Not down.',
  },
  {
    id: 'mint_steam', name: 'MINT STEAM', type: 'SOUL', cost: 2, cooldown: 3, cleanse: true, regen: { hp: 10, turns: 3 },
    ranks: [null, { regen: { hp: 12, turns: 3 } }, { regen: { hp: 12, turns: 3 }, effect: 'guard' }],
    source: { kind: 'keeper', ref: 'atlas_mirage', hint: 'The Keeper of the Strait pours it.', need: { stamp: 'atlas_mirage' } },
    desc: 'Clears your head, heals 10 a turn for three.', line: 'Steam off a glass of mint tea. The shimmer settles.',
  },

  // ── Route tips (beat the travellers of a region) ──
  {
    id: 'carry_on_only', name: 'CARRY-ON ONLY', type: 'SPEED', cost: 0, cooldown: 0, power: 15,
    link: { after: 'breath', bonus: { power: 0.5 } },
    ranks: [null, { power: 17 }, { power: 17, link: { after: 'breath', bonus: { power: 0.5, crit: 0.3 } } }],
    source: { kind: 'route', ref: 'ontario', hint: 'Beat every traveller on the Ontario roads.', need: { travellers: ['route_backpacker', 'layover_grunts'] } },
    desc: 'Free. +50% right after you catch your breath.', line: 'Nothing checked. Nothing lost.',
  },
  {
    id: 'layers', name: 'LAYERS', type: 'GRIT', cost: 1, cooldown: 2, effect: 'guard', counter: 0.3,
    ranks: [null, { counter: 0.4 }, { counter: 0.4, regen: { hp: 6, turns: 2 } }],
    source: { kind: 'route', ref: 'pacific', hint: 'Finish the Pacific chapter.', need: { chapter: 'ch1' } },
    desc: 'Guard and hit back a little.', line: 'Rain shell, fleece, base layer. Tofino in one outfit.',
  },
  {
    id: 'tide_table', name: 'TIDE TABLE', type: 'WAVE', cost: 2, cooldown: 2, power: 16, inflict: { status: 'delayed' },
    ranks: [null, { power: 19 }, { power: 19, cost: 1 }],
    source: { kind: 'route', ref: 'maritimes', hint: 'Finish the Maritimes chapter.', need: { chapter: 'ch2' } },
    desc: 'Hits and DELAYS the foe\'s plan a turn.', line: 'Read the tide table. Arrive when the water leaves.',
  },
  {
    id: 'exact_change', name: 'EXACT CHANGE', type: 'GRAPH', cost: 2, cooldown: 2, power: 14, inflict: { status: 'redtape' },
    ranks: [null, { power: 17 }, { power: 17, link: { after: 'GRAPH', bonus: { refund: 1 } } }],
    source: { kind: 'route', ref: 'benelux', hint: 'Finish the Amsterdam and Riviera chapter.', need: { chapter: 'ch3' } },
    desc: 'Ties them in RED TAPE: no repeats.', line: 'Coins counted out on the tram step, one by one.',
  },
  {
    id: 'siesta', name: 'SIESTA', type: 'SOUL', cost: 2, cooldown: 3, heal: 18, effect: 'boost',
    ranks: [null, { heal: 22 }, { heal: 22, cleanse: true }],
    source: { kind: 'route', ref: 'iberia', hint: 'Finish the Iberia chapter.', need: { chapter: 'ch4' } },
    desc: 'Heal 18 and boost the next hit.', line: 'Shutters down from two to five. Back up sharp.',
  },
  {
    id: 'subway_transfer', name: 'SUBWAY TRANSFER', type: 'DELAY', cost: 2, cooldown: 2, power: 18, inflict: { status: 'jetlag', chance: 0.6 },
    ranks: [null, { inflict: { status: 'jetlag', chance: 0.8 } }, { inflict: { status: 'jetlag', chance: 1 } }],
    source: { kind: 'route', ref: 'newyork', hint: 'Finish the New York chapter.', need: { chapter: 'ch5' } },
    desc: 'Hits, often leaves them JET-LAGGED.', line: 'Uptown 1 to the downtown A. Wrong platform, on purpose.',
  },
  {
    id: 'sketchbook', name: 'SKETCHBOOK', type: 'SOUL', cost: 1, cooldown: 0, power: 14, reveal: 1,
    ranks: [null, { power: 16 }, { power: 16, reveal: 2 }],
    source: { kind: 'route', ref: 'france', hint: 'Beat the painter and the busker at Montmartre.', need: { flags: ['c7:painter', 'c7:busker'] } },
    desc: 'Sketch them: shows one weakness.', line: 'Five quick lines at the Place du Tertre. Got the likeness.',
  },
  {
    id: 'sentiero', name: 'SENTIERO', type: 'GRIT', cost: 1, cooldown: 0, power: 13, hits: 2,
    ranks: [null, { power: 14 }, { power: 14, link: { after: 'GRIT', bonus: { hits: 1 } } }],
    source: { kind: 'route', ref: 'italy', hint: 'Walk all five Cinque Terre villages.', need: { flag: 'c7:cinque' } },
    desc: 'Two steady hits. A breaker.', line: 'Cliff path, stone steps, the sea on the left the whole way.',
  },
  {
    id: 'swiss_timing', name: 'SWISS TIMING', type: 'SPEED', cost: 2, cooldown: 2, power: 16, interrupt: true,
    ranks: [null, { cost: 1 }, { cost: 1, power: 20 }],
    source: { kind: 'route', ref: 'alps', hint: 'Finish the Continental chapter.', need: { chapter: 'ch7' } },
    desc: 'Goes first and cancels a LIGHT or HEX move.', line: 'The train leaves at 09:02. Not 09:03.',
  },

  // ── Curiosity (solve a NOTES mystery) ──
  {
    id: 'pencil_line', name: 'PENCIL LINE', type: 'GRAPH', cost: 0, cooldown: 4, repeatLast: true,
    ranks: [null, { cooldown: 3 }, { cooldown: 2 }],
    source: { kind: 'curio', ref: 'route96', hint: 'A route someone drew and never finished.', need: { solved: 'route96' } },
    desc: 'Repeat your last technique, free.', line: 'Trace the same line again. Harder this time.',
  },
  {
    id: 'honk', name: 'HONK', type: 'DELAY', cost: 2, cooldown: 3, power: 8, interrupt: true,
    ranks: [null, { cooldown: 2 }, { cooldown: 2, power: 12 }],
    source: { kind: 'curio', ref: 'goose', hint: 'Somebody knows where the goose goes.', need: { solved: 'goose' } },
    desc: 'Goes first and cancels a LIGHT or HEX move.', line: 'One honk, learned from the best.',
  },
  {
    id: 'false_light', name: 'FALSE LIGHT', type: 'GEAR', cost: 4, cooldown: 4, veil: 2,
    ranks: [null, { cost: 3 }, { cost: 3, cooldown: 3 }],
    source: { kind: 'curio', ref: 'lantern', hint: 'A lantern that should not be lit.', need: { solved: 'lantern' } },
    desc: 'Their next attack hits a decoy.', line: 'A second lamp in the wrong window.',
  },
  {
    id: 'wind_back', name: 'WIND BACK', type: 'DELAY', cost: 5, cooldown: 0, resetCooldowns: true, oncePerDuel: true,
    ranks: [null, { cost: 4 }, { cost: 3 }],
    source: { kind: 'curio', ref: 'clocks', hint: 'Clocks that do not agree.', need: { solved: 'clocks' } },
    desc: 'Every cooldown back to ready. Once per duel.', line: 'Turn the crown back a few minutes. Nobody saw.',
  },
  {
    id: 'red_marker', name: 'RED MARKER', type: 'GRAPH', cost: 3, cooldown: 3, mark: true,
    ranks: [null, { cost: 2 }, { cost: 2, reveal: 1 }],
    source: { kind: 'curio', ref: 'tally', hint: 'Someone has been keeping count.', need: { solved: 'tally' } },
    desc: 'Mark them: your next hit crits and counts as a weakness.', line: 'Circle it in red. Underline twice.',
  },
];

/** The catalog: frozen, each with `label` (what the UI and older readers show) = name. */
export const TECHNIQUES = Object.freeze(T.map((t) => Object.freeze({ ...t, label: t.name })));
export const TECH = Object.freeze(Object.fromEntries(TECHNIQUES.map((t) => [t.id, t])));
export const techById = (id) => TECH[id] || null;
export const TECH_KINDS = Object.freeze(['starter', 'keeper', 'ace', 'magnet', 'route', 'curio', 'quest', 'synergy', 'arc', 'bag']);
export const isSnack = (t) => !!t?.snack;
export const isBuiltin = (t) => !!t?.builtin;
/** Packable techniques (not snacks, not CATCH BREATH). */
export const SLOT_TECHNIQUES = Object.freeze(TECHNIQUES.filter((t) => !t.snack && !t.builtin));
export const SNACKS = Object.freeze(TECHNIQUES.filter((t) => t.snack));

/** Fresh, mutable copy of a technique for a battle pack (null if unknown). */
export function techCopy(id, extra = {}) {
  const t = TECH[id];
  if (!t) return null;
  return { ...t, ...extra };
}

/** { kind: count } across the packable techniques (and snacks under their own kind). */
export function countByKind(list = TECHNIQUES) {
  const out = {};
  for (const t of list) if (!t.builtin) out[t.source.kind] = (out[t.source.kind] || 0) + 1;
  return out;
}
