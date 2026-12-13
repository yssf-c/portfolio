// ═══════════════════════════════════════════════
// INTERLUDE · THE NIGHT BEFORE — and the FRONTIER for
// Chapter 5 (what the player sees while it isn't built).
// Chapter logic: js/story/int3.js, js/story/frontier.js
// ═══════════════════════════════════════════════

const COAST = { pacific: 'the Pacific', atlantic: 'the Atlantic', med: 'the Mediterranean' };
const STYLE = { water: 'I GO FOR THE WATER', road: 'I GO FOR THE ROAD', table: 'I GO FOR THE TABLE' };
const count = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
// at most two counts, joined in plain words (photos first, then sightings or rivals, whichever is bigger)
const tally = (s) => {
  const parts = [];
  if (s?.photos) parts.push(count(s.photos, 'photo'));
  const other = [s?.sightings ? count(s.sightings, 'sighting') : '', s?.travellers ? count(s.travellers, 'rival') : ''];
  if ((s?.travellers || 0) > (s?.sightings || 0)) other.reverse();
  parts.push(...other.filter(Boolean));
  return parts.length ? parts.slice(0, 2).join(' and ') : 'just passing through';
};

export const INT3_TEXT = {
  arrive: ['Ottawa, early summer. Long light, cut grass, kayaks on the canal. Home, for a few days.'],
  door: ['Your front door. Locked, this time. You check it twice anyway.'],
  fridge: ['Fifteen magnets on the fridge. Seven cyan outlines left. One of them is shaped like Rabat.'],
  fridgeCount: (n, left) => `${n} magnets on the fridge. ${left} cyan outlines left.`,
  passport: ['Eight stamps. The passport is full, and every page of it adds up to one move.'],
  // why this move: the Travel Style coast first, then the other two by how much was done on each
  why: {
    style: (style, coast) => (style
      ? `You told Prof. Atlas "${STYLE[style] || style}". So ${COAST[coast]} leads.`
      : `${COAST[coast].replace(/^t/, 'T')} leads. That is where the trip began.`),
    rank: (a, sa, b, sb) => `Then ${COAST[a]} — ${tally(sa)} — before ${COAST[b]}.`, // sb stays in the signature (js/story/int3.js passes it)
    tie: (a, b) => `${COAST[a].replace(/^t/, 'T')} and ${COAST[b]} came out even, so they stay in the order you met them.`,
    forged: (style, move) => `SYNERGY: ${style.toUpperCase()}. ${move} joins your moves.`,
    already: (style, move) => `Your synergy: ${style.toUpperCase()}. ${move}.`,
  },
  fridgeAgain: ['Fifteen magnets, seven outlines. The empty ones look patient. Rabat looks the most patient.'],
  board: ['Departure board: PARIS - ON TIME - 6 DAYS.', 'PROF. ATLAS (TEXT): Text me from Paris. And don\'t lose your charger on the plane.'],
  boardAgain: ['PARIS - ON TIME - 6 DAYS. Still says so. You check anyway.'],
  ace: [
    'TOWER ACE: Six days to Paris. Which means one free weekend.',
    'TOWER ACE: Two seats, section 112, New York, tomorrow night. My treat. Don\'t make it weird.',
  ],
  aceAsk: 'TOWER ACE: Small getaway before the big one. Back by Monday. You in?',
  aceChoices: ['I\'M IN', 'PACKING MY BAG'],
  aceYes: ['TOWER ACE: Knew it. Dibs on the window seat.'],
  aceEarly: ['TOWER ACE: Go home first, drop your bag. I\'ll be here. I\'m always here.'],
  ferryClosed: ['FERRY CAPTAIN: No boats tonight, friend. Go home. Sleep in your own bed for once.'],
};

export const INT3_STEPS = {
  home: 'Go home to the fridge',
  board: 'Check the departure board',
  ace: 'Talk to Tower Ace',
};

// ── The frontier: Chapter 5 hasn't been built yet ──
export const FRONTIER5_TEXT = {
  tracker: {
    title: 'CHAPTER 5 · AT THE BUZZER',
    text: 'Two seats, section 112. The New York flight isn\'t boarding yet.',
  },
  ace: [
    'TOWER ACE: Gate says delayed. Not Team Layover delayed. Regular delayed.',
    'TOWER ACE: Go wander. I\'ll text you the second they call us.',
  ],
  aceAgain: ['TOWER ACE: Still delayed. Window seat is still mine.'],
};
