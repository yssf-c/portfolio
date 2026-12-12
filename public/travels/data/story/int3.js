// ═══════════════════════════════════════════════
// INTERLUDE · THE NIGHT BEFORE — and the FRONTIER for
// Chapter 5 (what the player sees while it isn't built).
// Editor's script lines are verbatim; "new" lines fill gaps.
// Chapter logic: js/story/int3.js, js/story/frontier.js
// ═══════════════════════════════════════════════

const COAST = { pacific: 'the Pacific', atlantic: 'the Atlantic', med: 'the Mediterranean' };
const STYLE = { water: 'I GO FOR THE WATER', road: 'I GO FOR THE ROAD', table: 'I GO FOR THE TABLE' };
const tally = (s) => {
  const parts = [];
  if (s?.photos) parts.push(`${s.photos} photo${s.photos === 1 ? '' : 's'}`);
  if (s?.sightings) parts.push(`${s.sightings} sighting${s.sightings === 1 ? '' : 's'}`);
  if (s?.travellers) parts.push(`${s.travellers} traveller${s.travellers === 1 ? '' : 's'} beaten`);
  return parts.length ? parts.join(', ') : 'just passing through';
};

export const INT3_TEXT = {
  arrive: ['Ottawa in early summer. Long light, cut grass, the canal full of kayaks. Home, for a few days.'], // new
  door: ['Your front door. Locked, this time. You check twice anyway.'], // new
  fridge: ['NARRATOR: Fifteen magnets on the fridge. Seven cyan outlines left.'],
  fridgeCount: (n, left) => `NARRATOR: ${n} magnets on the fridge. ${left} cyan outlines left.`, // (the script's line, counted)
  passport: ['NARRATOR: Eight stamps fill the passport. Your journey forges its signature synergy move.'],
  // why this move: the Travel Style coast first, then the other two by how much was done on each
  why: {
    style: (style, coast) => (style
      ? `You told Prof. Atlas "${STYLE[style] || style}". So ${COAST[coast]} comes first.`
      : `${COAST[coast].replace(/^t/, 'T')} comes first: it is where the trip began.`), // new
    rank: (a, sa, b, sb) => `Then the coast you lived in most: ${COAST[a]} (${tally(sa)}). Then ${COAST[b]} (${tally(sb)}).`, // new
    tie: (a, b) => `${COAST[a].replace(/^t/, 'T')} and ${COAST[b]} came out even, so they keep the order you first met them.`, // new
    forged: (style, move) => `SYNERGY FORGED: ${style.toUpperCase()}. ${move} joins your moves.`, // new
    already: (style, move) => `Your synergy: ${style.toUpperCase()}. ${move}.`, // new
  },
  fridgeAgain: ['Fifteen magnets, seven outlines. The empty ones look patient.'], // new
  board: ['NARRATOR: Departure board: PARIS - ON TIME - 6 DAYS.'],
  boardAgain: ['PARIS - ON TIME - 6 DAYS. It still says so.'], // new
  ace: [
    'TOWER ACE: Six days to Paris! Which means we have one free weekend.',
    'TOWER ACE: Two seats, section 112, New York, tomorrow night. My treat.',
  ],
  aceAsk: 'TOWER ACE: Small getaway before the big one. Back by Monday. You in?',
  aceChoices: ['I\'M IN', 'PACKING MY BAG'],
  aceYes: ['TOWER ACE: That\'s what I like to hear. Dibs on the window seat.'],
  aceEarly: ['TOWER ACE: Hey! Go home first, drop your bag. I\'ll be here. I\'m always here.'], // new
  ferryClosed: ['FERRY CAPTAIN: No boats tonight, friend. Go home. Sleep.'], // new
};

export const INT3_STEPS = {
  home: 'Go home to the fridge',
  board: 'Check the departure board at the Ottawa Air Terminal',
  ace: 'Talk to Tower Ace',
};

// ── The frontier: Chapter 5 hasn't been built yet ──
export const FRONTIER5_TEXT = {
  tracker: {
    title: 'CHAPTER 5 · AT THE BUZZER',
    text: 'Two seats, section 112. The New York flight isn\'t boarding yet.', // new
  },
  ace: [
    'TOWER ACE: Gate says delayed. Not Team Layover delayed, just regular delayed.', // new
    'TOWER ACE: Go wander. I\'ll text you the second they call us.', // new
  ],
  aceAgain: ['TOWER ACE: Still delayed. Window seat is still mine.'], // new
};
