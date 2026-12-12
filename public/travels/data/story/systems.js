// ═══════════════════════════════════════════════
// SYSTEMS TEXT — every player-facing line of the
// Phase 1 overlays (the fridge Stickerdex, the
// carry-on, the passport, the minigame frame and
// the driveway hoop). Logic references these keys;
// an editor can rewrite any line here without
// touching code. `{name}`-style placeholders are
// filled by fmt() in the UI.
// ═══════════════════════════════════════════════

export const FRIDGE_TEXT = {
  title: 'THE FRIDGE',
  subtitle: "Youssef's fridge door, Ottawa",
  subtitleReadOnly: 'Travel pouch',
  close: 'Close',
  tabs: { magnets: 'MAGNETS', carryon: 'CARRY-ON', passport: 'PASSPORT' },
  tabsShort: { magnets: 'MAG', carryon: 'BAG', passport: 'PASS' },
  // Magnets tab
  magnetsCount: '{have} of {total} magnets on the door',
  magnetMissing: 'An empty outline. Something belongs here.',
  magnetMissingPlanned: 'A cyan outline: a trip still to come.',
  // Magnets the Collector took (the Empty Fridge; Chapter 3 brings them back)
  magnetStolen: 'A clean square where the magnet hung, and a grey feather. You remember every one of these trips. The fridge does not.',
  stolenLabel: 'TAKEN',
  stolenOutline: '{city} · taken',
  ottawaOutline: 'An outline in the bottom corner, with no city under it.',
  ottawaOutlineDetail: 'You never noticed this one. There is no name written under it.',
  earnedBy: 'Earned by: {how}',
  // The two magnets that have no sticker on the old map
  extraMagnets: {
    new_york: { city: 'New York', country: 'USA', region: 'NORTH AMERICA', area: 'Manhattan', memory: 'One souvenir cart on a Manhattan corner, the only one the Collector missed. Bought on the run.' },
    ottawa: { city: 'Ottawa', country: 'CANADA', region: 'CANADA', area: 'Home', memory: 'Home. The last magnet goes on the door where the first trip started.' },
  },
  outlineLabel: '?',
  magnetAlt: '{city} fridge magnet',
  teaches: 'Teaches',
  notYet: 'Not on the fridge yet.',
  newMagnet: 'New magnet',
  selectHint: 'Pick a magnet to read its memory.',
  // Carry-on tab
  carryTitle: 'Four moves fit in the carry-on.',
  autoLabel: 'AUTO-PACK',
  autoOn: 'ON',
  autoOff: 'OFF',
  autoOnNote: 'Auto-pack follows your trip: arcs, postcards, rivals and snacks choose your four moves.',
  autoOffNote: 'Packing by hand. Pick a slot, then a move to put in it.',
  slot: 'SLOT {n}',
  emptySlot: 'Empty',
  pickSlot: 'Pick a slot to repack.',
  pickMove: 'Choose a move for slot {n}.',
  learnedTitle: 'Moves you know',
  noLearned: 'Your magnets and quests will teach you more moves.',
  readOnlyNote: 'Edit at the fridge or any rest stop.',
  packed: 'Packed {move} into slot {n}.',
  autoToggledOn: 'Auto-pack is on.',
  autoToggledOff: 'Auto-pack is off. The carry-on is yours to pack.',
  inSlot: 'packed',
  // Passport tab
  passportTitle: 'Eight empty boxes, one per Keeper.',
  stampEarned: '{keeper} · {town}',
  stampEmpty: 'A Keeper waits in {town}.',
  stampsCount: '{have} of 8 stamps',
  abilitiesTitle: 'Field abilities',
  abilityHeld: 'Held',
  abilityNotHeld: 'Not yet',
  // Keyboard help
  keysHelp: 'Arrows move · Enter picks · Tab switches · Esc closes',
};

// Stickerdex line for a sticker whose magnet the Collector holds (the Empty Fridge → Chapter 3)
export const DEX_STOLEN_TEXT = 'Taken by the Collector. You still remember the trip; the magnet is gone.';

export const MINIGAME_TEXT = {
  hint: 'HINT',
  skip: 'SKIP',
  quit: 'QUIT',
  tries: 'Tries: {n}',
  hintReady: 'A hint is ready if you want it.',
  skipReady: 'Stuck? You can skip this one.',
  skipped: 'Skipped. It counts, and nobody has to know.',
};

export const HOOP_TEXT = {
  id: 'hoop',
  title: 'THE DRIVEWAY HOOP',
  instructions: 'Hold the A button, release at the top of the arc.',
  ready: 'Square up to the hoop.',
  charging: 'Rising…',
  hint: 'Let go when the meter touches the gold band at the top.',
  skip: "Tower Ace texts: 'Just shoot. It's going in.'",
  results: {
    swish: 'SWISH. Nothing but net.',
    'rim-in': 'Off the rim… and in!',
    'rim-out': 'It rattles round the rim and falls out.',
    short: 'Short. The ball barely reaches the rim.',
    long: 'Long. It clangs off the back of the board.',
  },
  win: 'The net snaps. That one is going in the group chat.',
  lastTry: 'One shot left.',
  outOfShots: 'That was the shot. Some other day.',
};
