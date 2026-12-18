// ═══════════════════════════════════════════════
// CURIOSITY · CANADA — the lines the Canadian secrets need beyond the
// clue cards (data/story/curiosity.js). Logic: js/story/curio/canada.js.
// Same format as every story file: 'SPEAKER: text', no speaker = narrator.
// When a clue is found, the scene reads the clue's own text aloud (it is
// what Youssef writes down), so these are only the lead-ins and the
// small one-off moments that go in no log.
// ═══════════════════════════════════════════════

export const CURIO_CANADA_TEXT = {
  // ── Carry-On's Pockets ──
  // Vancouver, under a market stall: she sees you, keeps it, walks
  token: ['Carry-On, tucked in round the side of the market stalls, standing guard over a brass ferry token.'],
  tokenGone: ['She does not hurry. Geese with somewhere to be never do.'],
  // Montréal, the Lachine Canal bank: she would rather not discuss it
  bagel: ['Carry-On, on the canal bank, with one sesame bagel. Not a bite out of it.'],
  bagelGone: ['She slips into the canal and paddles off toward the bridge, the bagel held clear of the water.'],

  // ── The Cartographer's Route ──
  // Halifax: the bollard where the ferry ties up
  pier: ['A timber bollard where the ferry ties up. Something is scratched into the face, under the salt.'],
  pierAgain: ['The rose on the bollard. HFX 06·96. The salt has had thirty years at it.'],

  // ── The False Light ──
  // Halifax: the real lighthouse, once the fog is gone
  log: ['The lighthouse door is on the latch now. By the stairs to the lamp room, the keeper\'s logbook lies open.'],
  logAgain: ['The keeper\'s logbook. Every light ever seen from here, in pencil. The last page is still in capitals.'],
  // Hopewell: the Wreckers' hoard in the tide cave
  ledger: ['Wedged between two suitcases: a ledger bound in sailcloth, every page in neat columns.'],
  ledgerAgain: ['Old Lantern\'s ledger. The first page is still the oldest ink in the hoard.'],
  // Tofino: the sea cave at Cox Bay
  lampFind: ['An old ship\'s lamp on a shelf of rock, its glass gone white with salt.'],
  lampLit: ['The lamp burns low and steady. Someone left it full.'],
  case: ['Behind where the rock was: a leather suitcase on a dry ledge, above the tide line.'],
  caseTake: ['You take the map. The case can stay. It is good at waiting.'],
  caseAgain: ['The suitcase, open and empty. The tag still says RABAT.'],

  // ── Small things, logged nowhere ──
  // Victoria, the Fisherman's Wharf seal, after Chapter 1
  seal: [
    'The harbour seal is asleep where the third board was. It opens one eye.',
    'It shifts over half a body length. For a seal, that is a speech.',
  ],
  // ...and while you are in the walking boot
  sealBoot: [
    'The seal looks at your walking boot for a long moment, then at its own flippers.',
    'It shuffles over to make room. You are one of them now.',
  ],
  // Cathedral Grove: where the raccoon went
  hollow: [
    'At the foot of the cedar, a hollow the size of a backpack.',
    'Inside: your granola wrapper, folded into a neat square, on top of four others.',
  ],
  hollowAgain: ['Five wrappers, folded square. The raccoon keeps a tidy shelf.'],
  // Cox Bay, after the bonfire: the sign has been repainted
  localsSign: 'SIGN: LOCALS ONLY. Hand-painted on driftwood.',
  localsAdded: ['Under it, in newer paint and smaller letters: AND SNEAKERS.'],
};
