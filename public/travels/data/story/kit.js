// ═══════════════════════════════════════════════
// THE KIT — every word the Kit binder, the pack
// editor, the foe pages, the NEW TECHNIQUE card and
// the first-duel lesson say (js/ui/fridge.js KIT
// tab, js/game/kit.js, js/main.js). Flat and short.
// ═══════════════════════════════════════════════

export const KIT_TEXT = {
  // the three views inside the fridge's KIT tab
  views: { pack: 'PACK', binder: 'BINDER', foes: 'FOES' },
  viewsLabel: 'Kit sections',
  // ── pack ──
  packTitle: 'Six techniques and one snack go in the carry-on.',
  autoLabel: 'AUTO-PACK',
  autoOn: 'ON',
  autoOff: 'OFF',
  autoOnNote: 'Auto-pack picks a free opener, a heal, a breaker and a spread of types. At a duel it also packs one answer for that foe.',
  autoOffNote: 'Packing by hand. Pick a slot, then a technique for it.',
  readOnlyNote: 'Look only. Repack at a rest stop or at the fridge at home.',
  slot: 'SLOT {n}',
  snackSlot: 'SNACK',
  snackAuto: 'Auto: the best snack you carry',
  noSnack: 'No snack yet. Food from the road fills this slot.',
  emptySlot: 'Empty',
  pickSlot: 'Pick a slot to repack.',
  pickTech: 'Choose a technique for slot {n}.',
  pickSnack: 'Choose the snack.',
  packed: '{name} is in slot {n}.',
  snackPacked: '{name} is the snack.',
  snackAutoSet: 'The snack is packed for you again.',
  needFree: 'One free technique has to stay packed. {name} is the last one.',
  autoToggledOn: 'Auto-pack is on.',
  autoToggledOff: 'Auto-pack is off. The carry-on is yours to pack.',
  inSlot: 'IN {n}',
  choiceTitle: 'Techniques you know',
  snackTitle: 'Snacks you carry',
  coverage: 'Types it can hit with',
  coverageNone: 'No attacks packed.',
  checks: { free: 'FREE OPENER', heal: 'HEAL', breaker: 'BREAKER', scout: 'SCOUT' },
  checkOn: 'packed',
  checkOff: 'missing',
  // ── binder ──
  binderCount: '{have} / {total} techniques',
  all: 'ALL',
  groups: {
    starter: 'Starters', keeper: 'Keepers', ace: 'Ace', magnet: 'Magnets', route: 'Route tips',
    curio: 'Secrets', quest: 'Quest', synergy: 'Synergy', arc: 'Arc', bag: 'Bag',
  },
  groupCount: '{have} / {total}',
  secretName: '???',
  secretType: '?',
  unknownTag: 'NOT YET',
  builtinTag: 'BUILT IN',
  snackTag: 'SNACK',
  newTag: 'NEW',
  free: 'FREE',
  cost: '{n} MO',
  cooldown: 'CD {n}',
  rank: ['I', 'II', 'III'],
  rankName: 'Rank {r}',
  usesTo: '{uses} / {need} uses to Rank {r}',
  usesTop: '{uses} uses · top rank',
  usesNone: 'Snacks and CATCH BREATH never rank up.',
  rankPerks: 'Rank {r}: {what}',
  linkLine: 'Link: after {after}, {bonus}.',
  whereFrom: 'From: {where}',
  packedIn: 'In your pack, slot {n}.',
  packedSnack: 'In your pack, the snack.',
  notPacked: 'Not packed.',
  selectHint: 'Pick a card to read it.',
  secretDetail: 'A secret. Somewhere a mystery is still open.',
  unknownDetail: 'Not learned yet.',
  synergyTaken: 'Another order of the three coasts. Only one gets forged.',
  // ── foes ──
  foesCount: '{met} foes met · {found} / {total} weaknesses found',
  foesNone: 'Nobody yet. The first duel fills this page.',
  composure: 'COMPOSURE',
  weakTo: 'WEAK TO',
  unknownWeak: '?',
  beaten: 'Beaten {n}×',
  notBeaten: 'Not beaten yet',
  foeAria: '{name}. Composure {c}. Weak to {weak}. {beaten}.',
  weakAriaHidden: '{n} still unknown',
  // ── learning moments ──
  newOne: 'NEW TECHNIQUE · {name} · in the Kit',
  newMany: 'NEW TECHNIQUES · {names} · in the Kit',
  newIcon: '✦',
  menuNew: '{n} new in the Kit',
  openKit: 'OPEN THE KIT',
};

// The first duel teaches the three new ideas once: momentum (said with the
// foe's intro), intent (after the first round) and the BREAK (when it
// happens, or after round two). Lab Mate teaches it in the Prologue; a save
// that is already past him hears it from the narrator at its next duel.
export const DUEL_LESSON = {
  labMate: [
    'LAB MATE: The gold cells are momentum. Two more every turn; big techniques cost more.',
    'LAB MATE: The bubble over me is my next move. Guard a HEAVY, out-hit a HEAL.',
    'LAB MATE: Weak hits crack the gems by my name. Empty them and I BREAK: I lose a turn.',
  ],
  narrator: [
    'The gold cells are momentum. Two more every turn; big techniques cost more.',
    'The bubble over a foe is its next move. Guard a HEAVY, out-hit a HEAL.',
    'Weak hits crack the gems by its name. Empty them and it BREAKS: it loses a turn.',
  ],
};
