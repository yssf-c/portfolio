// ═══════════════════════════════════════════════
// POSTGAME — every line of the free roam after the final card
// (js/story/postgame.js) and of the journal (js/game/journal.js +
// js/ui/menu.js): Keeper rematches at home, the friendly bout at gate
// B22, the Collector on the road, Fate in Summer '28, the lightkeeper,
// the long walk home through the Rockies, the three Great Sights,
// mastery stars and the in-game achievements.
//
// Lines marked // notes are the script notes' Postgame section, verbatim.
// Lines marked // new were written for Phase 6 and are the dialogue
// editor's to rewrite. Same format as every chapter file:
// 'SPEAKER: text' (no speaker = narrator); arrays are pages.
// ═══════════════════════════════════════════════

export const POSTGAME_STORY_TEXT = {
  // The first quiet beat after the final card: one notice, a beat later
  notice: ['NARRATOR: The world is still open. Old friends are back at their posts, and a few things only show up at night.'], // new
  atlas: [
    'PROF. ATLAS: Ah, YOUSSEF. Back from the long way round.', // new
    'PROF. ATLAS: The Keepers are home again, and I hear someone is waiting at gate B22. Now... the night sky is worth a look, too.', // new
  ],
  later: 'NARRATOR: Maybe later.', // new
  rematch: ['REMATCH', 'NOT NOW'], // new

  // ── Keeper rematches at home (teasers: the notes, verbatim) ──
  keepers: {
    bar_judge: { ask: 'BAR JUDGE: New recipe. Tell me if the custard hits 10/10.', after: 'BAR JUDGE: 10/10. Do not tell the other bakeries.' }, // ask: notes · after: new
    tide_warden: { ask: 'TIDE WARDEN: Swell\'s twice as big today, grom. Paddle out?', after: 'TIDE WARDEN: Not bad, grom. Not bad at all.' }, // ask: notes · after: new
    magnetist: { ask: 'MAGNETIST: Still know which way is uphill? Prove it.', after: 'MAGNETIST: Downhill was uphill all along. You knew that.' }, // ask: notes · after: new
    gale_captain: { ask: 'GALE CAPTAIN: Fresh gale off the harbour. Care for a rematch, sailor?', after: 'GALE CAPTAIN: Ha! Fair winds, sailor.' }, // ask: notes · after: new
    canal_racer: { ask: 'CANAL RACER: Fresh tyres, fresh legs. Once more round the canal ring?', after: 'CANAL RACER: *TRING TRING!* Respect. Again.' }, // ask: notes · after: new
    el_arquitecto: { ask: 'EL ARQUITECTO: New scaffolding\'s up. Care to test the angles?', after: 'EL ARQUITECTO: Thirty-three, every way you add it. Good.' }, // ask: notes · after: new
    gorge_guardian: { ask: 'GORGE GUARDIAN: The gorge doesn\'t get any shallower. Ready?', after: 'GORGE GUARDIAN: Not even a wobble. Again.' }, // ask: notes · after: new
    atlas_mirage: { ask: 'ATLAS MIRAGE: The sun is lower now. The mirage is stronger. Shall we?', after: 'ATLAS MIRAGE: Marhba. Both shores, still real.' }, // ask: notes · after: new
  },

  // ── Gate B22: a friendly bout with Director Standby (the notes) ──
  standby: {
    ask: 'STANDBY: Gate B22 is open today. Friendly match while the next flight boards?', // notes
    later: 'STANDBY: The gate stays open. Take your time.', // new
    after: 'STANDBY: Boarding now. Have a safe flight.', // new
  },

  // ── The Collector, travelling now (the notes: "name one street" pays off) ──
  collector: {
    ask: [
      'COLLECTOR: Don\'t laugh. I bought a train pass. My shoes are muddy. I hate it.', // notes
      'COLLECTOR: ...though the bakery on Rue du Petit-Champlain was... acceptable.', // notes
    ],
    later: 'COLLECTOR: Fine. I will be here. Walking. Apparently.', // new
    after: 'COLLECTOR: Rue du Petit-Champlain. I can name a street now. Write that down.', // new
  },

  // ── Summer '28: Fate on the plateau (the notes) ──
  fate: {
    ask: 'RIVAL FATE: Another year on the clock. Care to see how far you\'ve come?', // notes
    later: 'RIVAL FATE: The clock is patient. So am I.', // new
    after: 'RIVAL FATE: Keep moving. The map is bigger than twenty-two cities.', // notes (Fate's defeat line)
  },
  cog: {
    guideUp: ['MOUNTAIN GUIDE: The cog runs to the top all summer. Up to the plateau?'], // new
    upChoices: ['RIDE UP', 'NOT NOW'], // new
    up: 'COG RAILWAY TO THE JUNGFRAUJOCH...', // new (travel card)
    guideDown: ['MOUNTAIN GUIDE: Last car down leaves when you do. Ready?'], // new
    downChoices: ['RIDE DOWN', 'STAY'], // new
    down: 'COG RAILWAY DOWN TO INTERLAKEN...', // new (travel card)
    fenced: 'NARRATOR: The ice fields are roped off for the season. The cog runs from the summit.', // new
  },

  // ── The lightkeeper on the mid-Atlantic isle (the notes) ──
  lightkeeper: [
    'LIGHTKEEPER: Rare to see boots out here. Halfway between Halifax and Lisbon.', // notes
    'LIGHTKEEPER: Sit by the lamp. Every crossing deserves a quiet mile in the middle.', // notes
  ],
  lightkeeperAgain: ['LIGHTKEEPER: The lamp is still lit. Sit as long as you like.'], // new

  // ── The long walk home through the Rockies (Route 1) ──
  walk: {
    pass: 'NARRATOR: Route 1 climbs into the pass. No flight this time. The long way home.', // new
    louise: 'NARRATOR: Lake Louise, flat and green below the ice. You stop for a while. Nobody is counting.', // new
    through: 'NARRATOR: Through the Rockies. Farmland ahead, and somewhere past it, a driveway.', // new
    home: [
      'NARRATOR: Ottawa, on foot, from the Pacific. The fridge hums when you come in.', // new
      'NARRATOR: Some roads are worth walking twice.', // new
    ],
  },

  // ── The three Great Sights (night theme only; the notes' lines) ──
  sights: {
    aurora: 'NARRATOR: Green ribbons fold over black spruce. Shutter open four seconds. Silence.', // notes
    orca: 'NARRATOR: A dorsal fin taller than your board breaks silver moonlight. One click.', // notes
    sahara: 'NARRATOR: No streetlamps for a hundred miles. The sky looks close enough to touch.', // notes
    dayAurora: 'NARRATOR: Just spruce and grey sky. Locals say the show starts after dark.', // new
    dayOrca: 'NARRATOR: Flat water, a few gulls. The harbour talk is that the big one surfaces at night.', // new
    daySahara: 'NARRATOR: Heat and sand, and nothing else. Out here the show starts after dark.', // new
    again: 'NARRATOR: Still there. You leave the camera in the bag this time.', // new
  },


  sightToast: (name) => `GREAT SIGHT: ${name} — a gold page in the Field Guide`, // new

  // ── Mastery stars ──
  mastered: (region) => `★ ${region} MASTERED — every photo, traveller and sighting`, // new
};

/** The Great Sights as Field Guide pages (js/ui/menu.js): name, where, clue (shown until found). */
export const GREAT_SIGHT_PAGES = [
  { id: 'aurora', name: 'Aurora over Northern Québec', icon: '🌌', where: 'Québec City, the north wall', clue: 'Climb to Québec City\'s north wall on a clear night.', achievement: 'Aurora Hunter' }, // new
  { id: 'orca', name: 'The Orca Matriarch', icon: '🐋', where: 'Off Victoria', clue: 'Paddle out past Victoria\'s harbour, after dark.', achievement: null }, // new
  { id: 'sahara', name: 'The Sahara Starfield', icon: '✨', where: 'Past the Atlas oasis', clue: 'Walk east past the Atlas oasis, out into the dunes, after dark.', achievement: 'Sahara Nightwalker' }, // new
];

/** Region names for the journal and mastery toasts (js/game/world/regions ids). */
export const REGION_NAMES = {
  pacific: 'PACIFIC', rockies: 'ROCKIES', ontario: 'ONTARIO', maritimes: 'QUÉBEC & MARITIMES', atlantic: 'ATLANTIC',
  iberia: 'IBERIA', france: 'FRANCE & RIVIERA', benelux: 'AMSTERDAM', alps: 'ALPS & ITALY', morocco: 'MOROCCO', newyork: 'NEW YORK',
}; // new

/** The journal (menu Quests tab, story mode) and the Trainer card. */
export const JOURNAL_TEXT = {
  storyHead: 'THE LONG WAY TO RABAT', // new
  storySub: 'Your story so far · chapters in order', // new
  next: 'NEXT', // new
  done: '✓ DONE', // new
  current: '★ NOW', // new
  ahead: '· AHEAD', // new
  optional: 'SIDE QUEST', // new
  unknown: '? ? ?', // new: a chapter not reached yet stays unnamed
  regionsHead: 'MASTERY STARS', // new
  regionsSub: 'Every photo spot, traveller and wild sighting in a region earns its star', // new
  regionSealed: 'not open yet', // new
  regionNone: 'nothing to master here', // new
  left: (p, t, s) => [p ? `${p} photo${p === 1 ? '' : 's'}` : '', t ? `${t} traveller${t === 1 ? '' : 's'}` : '', s ? `${s} sighting${s === 1 ? '' : 's'}` : ''].filter(Boolean).join(' · ') + ' to go', // new
  sightsHead: 'GREAT SIGHTS', // new
  sightsSub: 'Visible only at night', // new
  sideHead: 'SIDE QUESTS', // new
  sideSub: (n, t) => `${n}/${t} cleared · from people you meet along the way`, // new
  stampsHead: 'PASSPORT STAMPS', // new
  movesHead: 'CARRY-ON', // new
  styleKicker: 'TRAVEL STYLE', // new
  synergyKicker: 'SYNERGY MOVE', // new
  synergyWhy: (style, move) => `Forged from how you travelled: ${style}. ${move} rides in your carry-on.`, // new
  noSynergy: 'Your synergy move is forged later, from how you travel.', // new
  magnets: 'MAGNETS', // new
  magnetsStat: 'Magnets on the Fridge', // new
  mapRegion: (name, have, total, mastered) => (total ? `${mastered ? '★' : '☆'} ${name} · mastery ${have}/${total}` : `${name}`), // new
  achievementInGame: 'Unlocked in-game', // new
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
  full_passport: { icon: '🛂', name: 'Full Passport', description: 'Earn all eight Keeper stamps' }, // new (replaces Arc Champion)
  home_turf: { icon: '🏅', name: 'Home Turf', description: 'Beat all eight Keepers again at home' }, // new (replaces Rival Slayer)
  stickerdex: { icon: '🏆', name: 'Stickerdex Master', description: 'Put all 24 magnets on the fridge' }, // the feat's name, story count
  canada: { icon: '🍁', name: 'Canada Complete', description: 'Collect all 7 Canadian magnets' }, // the feat's name, story wording
  europe: { icon: '🏰', name: 'Europe Complete', description: 'Collect all 13 European magnets' }, // the feat's name, story wording
  morocco: { icon: '🕌', name: 'Morocco Complete', description: 'Collect both Moroccan magnets' }, // the feat's name, story wording
  first: { icon: '⭐', name: 'First Sticker', description: 'Put your first magnet on the fridge' }, // the feat's name, story wording
  mastery: { icon: '★', name: 'Mastery', description: 'Earn every region\'s mastery star' }, // new
  sights: { icon: '🌌', name: 'Great Sights', description: 'Photograph all three Great Sights' }, // new
  summer28: { icon: '⏳', name: 'Summer \'28', description: 'Beat Rival Fate on the plateau, a year on' }, // new
};
