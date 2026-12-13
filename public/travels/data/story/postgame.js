// ═══════════════════════════════════════════════
// POSTGAME — every line of the free roam after the final card
// (js/story/postgame.js) and of the journal (js/game/journal.js +
// js/ui/menu.js): Keeper rematches at home, the friendly bout at gate
// B22, the Collector on the road, Fate in Summer '28, the lightkeeper,
// the long walk home through the Rockies, the three Great Sights,
// mastery stars and the in-game achievements.
//
// Same format as every chapter file: 'SPEAKER: text' (no speaker =
// narrator); arrays are pages.
// ═══════════════════════════════════════════════

export const POSTGAME_STORY_TEXT = {
  // The first quiet beat after the final card: one notice, a beat later
  notice: ['Old friends are back. Some sights only show at night.'],
  atlas: [
    'PROF. ATLAS: YOUSSEF. Back from the long way round.',
    'PROF. ATLAS: The Keepers are home, and someone is waiting at Gate B22. And look up after dark.',
  ],
  later: 'Another time.',
  rematch: ['REMATCH', 'NOT NOW'],

  // ── Keeper rematches at home (teasers: the notes, verbatim) ──
  keepers: {
    bar_judge: { ask: 'BAR JUDGE: New recipe. Tell me if the custard hits 10/10.', after: 'BAR JUDGE: 10/10. Do not tell the other bakeries. They\'ll riot.' },
    tide_warden: { ask: 'TIDE WARDEN: Swell\'s twice as big today, grom. Paddle out?', after: 'TIDE WARDEN: Not bad, grom. Not bad at all.' },
    magnetist: { ask: 'MAGNETIST: Still know which way is uphill? Prove it.', after: 'MAGNETIST: Downhill was uphill all along. You knew that. You always knew.' },
    gale_captain: { ask: 'GALE CAPTAIN: Fresh gale off the harbour. Care for a rematch, sailor?', after: 'GALE CAPTAIN: Ha! You still read a gust before it lands. Fair winds.' },
    canal_racer: { ask: 'CANAL RACER: Fresh tyres, fresh legs. Once more round the canal ring?', after: 'CANAL RACER: *TRING TRING!* Respect. Same time next summer.' },
    el_arquitecto: { ask: 'EL ARQUITECTO: New scaffolding\'s up. Care to test the angles?', after: 'EL ARQUITECTO: Thirty-three, every way you add it. Good.' },
    gorge_guardian: { ask: 'GORGE GUARDIAN: The gorge doesn\'t get any shallower. Ready?', after: 'GORGE GUARDIAN: Not even a wobble. The planks approve.' },
    atlas_mirage: { ask: 'ATLAS MIRAGE: The sun is lower now. The mirage is stronger. Shall we?', after: 'ATLAS MIRAGE: Marhba. Both shores, still real.' },
  },

  // ── Gate B22: a friendly bout with Director Standby (the notes) ──
  standby: {
    ask: 'STANDBY: Gate B22 is open today. Friendly match while the next flight boards?',
    later: 'STANDBY: The gate stays open. Take your time. I mean it this time.',
    after: 'STANDBY: Boarding now. Have a safe flight. On time.',
  },

  // ── The Collector, travelling now (the notes: "name one street" pays off) ──
  collector: {
    ask: [
      'COLLECTOR: Don\'t laugh. I bought a train pass. My shoes are muddy. I hate it.',
      'COLLECTOR: ...though the bakery on Rue du Petit-Champlain was... acceptable.',
    ],
    later: 'COLLECTOR: Fine. I will be here. Walking. Apparently that\'s what one does.',
    after: 'COLLECTOR: Rue du Petit-Champlain. I can name a street now. Write that down.',
  },

  // ── Summer '28: Fate on the plateau (the notes) ──
  fate: {
    ask: 'RIVAL FATE: Another year on the clock. Care to see how far you\'ve come?',
    later: 'RIVAL FATE: The clock is patient. So am I.',
    after: 'RIVAL FATE: Keep moving. The map is bigger than twenty-two cities.',
  },
  cog: {
    guideUp: ['MOUNTAIN GUIDE: The cog runs to the top all summer. Up to the plateau?'],
    upChoices: ['RIDE UP', 'NOT NOW'],
    up: 'COG RAILWAY TO JUNGFRAUJOCH',
    guideDown: ['MOUNTAIN GUIDE: Last car down leaves when you do. Ready?'],
    downChoices: ['RIDE DOWN', 'STAY'],
    down: 'COG RAILWAY DOWN TO INTERLAKEN',
    fenced: 'The ice fields are roped off for the season. The cog runs from the summit.',
  },

  // ── The lightkeeper on the mid-Atlantic isle (the notes) ──
  lightkeeper: [
    'LIGHTKEEPER: Rare to see boots out here. Halfway between Halifax and Lisbon.',
    'LIGHTKEEPER: Sit by the lamp. Every crossing deserves a quiet mile in the middle.',
  ],
  lightkeeperAgain: ['LIGHTKEEPER: The lamp is still lit. Sit as long as you like.'],

  // ── The long walk home through the Rockies (Route 1) ──
  walk: {
    pass: 'Route 1 climbs into the pass. No flight this time. The long way home.',
    louise: 'Lake Louise, impossibly green below the ice. You stop for a while. Nobody is counting.',
    through: 'Through the Rockies. Prairie ahead, and somewhere past it, a driveway with a hoop.',
    home: [
      'Ottawa, on foot, from the Pacific. The fridge hums when you come in.',
      'Some roads are worth walking twice.',
    ],
  },

  // ── The three Great Sights (night theme only; the notes' lines) ──
  sights: {
    aurora: 'Green ribbons fold over black spruce. Shutter open four seconds. Silence.',
    orca: 'A dorsal fin taller than your board breaks silver moonlight. One click.',
    sahara: 'No streetlamps for a hundred miles. The sky looks close enough to touch.',
    dayAurora: 'Just spruce and grey sky. Locals say the show starts after dark.',
    dayOrca: 'Flat water, a few gulls. Harbour talk says the big one only surfaces at night.',
    daySahara: 'Heat shimmer and bare dunes. Wait until the lamps go out and the stars come down.',
    again: 'Still there. This time you leave the camera in the bag and just look.',
  },


  sightToast: (name) => `GREAT SIGHT: ${name} — a gold page in the Field Guide`,

  // ── Mastery stars ──
  mastered: (region) => `★ ${region} MASTERED — every photo, traveller and sighting`,
};

/** The Great Sights as Field Guide pages (js/ui/menu.js): name, where, clue (shown until found). */
export const GREAT_SIGHT_PAGES = [
  { id: 'aurora', name: 'Aurora over Northern Québec', icon: '🌌', where: 'Québec City, the north wall', clue: 'Climb to Québec City\'s north wall on a clear night.', achievement: 'Aurora Hunter' },
  { id: 'orca', name: 'The Orca Matriarch', icon: '🐋', where: 'Off Victoria', clue: 'Paddle out past Victoria\'s harbour, after dark.', achievement: null },
  { id: 'sahara', name: 'The Sahara Starfield', icon: '✨', where: 'Past the Atlas oasis', clue: 'Walk east past the Atlas oasis, out into the dunes, after dark.', achievement: 'Sahara Nightwalker' },
];

/** Region names for the journal and mastery toasts (js/game/world/regions ids). */
export const REGION_NAMES = {
  pacific: 'PACIFIC', rockies: 'ROCKIES', ontario: 'ONTARIO', maritimes: 'QUÉBEC & MARITIMES', atlantic: 'ATLANTIC',
  iberia: 'IBERIA', france: 'FRANCE & RIVIERA', benelux: 'AMSTERDAM', alps: 'ALPS & ITALY', morocco: 'MOROCCO', newyork: 'NEW YORK',
};

/** The journal (menu Quests tab, story mode) and the Trainer card. */
export const JOURNAL_TEXT = {
  storyHead: 'THE LONG WAY TO RABAT',
  storySub: 'Your story so far · chapters in order',
  next: 'NEXT',
  done: '✓ DONE',
  current: '★ NOW',
  ahead: '· AHEAD',
  optional: 'SIDE QUEST',
  unknown: '? ? ?',
  regionsHead: 'MASTERY STARS',
  regionsSub: 'Every photo spot, traveller and wild sighting in a region earns its star',
  regionSealed: 'not open yet',
  regionNone: 'just passing through',
  left: (p, t, s) => [p ? `${p} photo${p === 1 ? '' : 's'}` : '', t ? `${t} traveller${t === 1 ? '' : 's'}` : '', s ? `${s} sighting${s === 1 ? '' : 's'}` : ''].filter(Boolean).join(' · ') + ' to go',
  sightsHead: 'GREAT SIGHTS',
  sightsSub: 'Visible only at night',
  sideHead: 'SIDE QUESTS',
  sideSub: (n, t) => `${n}/${t} cleared · from people you meet along the way`,
  stampsHead: 'PASSPORT STAMPS',
  movesHead: 'CARRY-ON',
  styleKicker: 'TRAVEL STYLE',
  synergyKicker: 'SYNERGY MOVE',
  synergyWhy: (style, move) => `Forged from how you travelled: ${style}. ${move} rides in your carry-on.`,
  noSynergy: 'Your synergy move is forged later, from how you travel.',
  magnets: 'MAGNETS',
  magnetsStat: 'Magnets on the Fridge',
  mapRegion: (name, have, total, mastered) => (total ? `${mastered ? '★' : '☆'} ${name} · mastery ${have}/${total}` : `${name}`),
  achievementInGame: 'Unlocked in-game',
};

/** Icons for the owner's achievements once the game unlocks them (config.js keeps 🔒 for locked). */
export const ACHIEVEMENT_ICONS = {
  'Summit Seeker': '⛰️', 'La Dolce Vita': '🍝', 'Cinque Terre': '🏘️', 'Silk Road': '🚆', 'Aurora Hunter': '🌌', 'Sahara Nightwalker': '🐪',
};

/**
 * Story feats on the Trainer card (story mode). The legacy feats that
 * describe the old three-arc campaign are replaced by these two; the rest
 * keep their names. `id` matches js/game/journal.js storyFeats.
 */
export const STORY_FEATS_TEXT = {
  full_passport: { icon: '🛂', name: 'Full Passport', description: 'Earn all eight Keeper stamps' },
  home_turf: { icon: '🏅', name: 'Home Turf', description: 'Beat all eight Keepers again at home' },
  stickerdex: { icon: '🏆', name: 'Stickerdex Master', description: 'Put all 24 magnets on the fridge' }, // the feat's name, story count
  canada: { icon: '🍁', name: 'Canada Complete', description: 'Collect all 7 Canadian magnets' }, // the feat's name, story wording
  europe: { icon: '🏰', name: 'Europe Complete', description: 'Collect all 13 European magnets' }, // the feat's name, story wording
  morocco: { icon: '🕌', name: 'Morocco Complete', description: 'Collect both Moroccan magnets' }, // the feat's name, story wording
  first: { icon: '⭐', name: 'First Sticker', description: 'Put your first magnet on the fridge' }, // the feat's name, story wording
  mastery: { icon: '★', name: 'Mastery', description: 'Earn every region\'s mastery star' },
  sights: { icon: '🌌', name: 'Great Sights', description: 'Photograph all three Great Sights' },
  summer28: { icon: '⏳', name: 'Summer \'28', description: 'Beat Rival Fate on the plateau, a year on' },
};
