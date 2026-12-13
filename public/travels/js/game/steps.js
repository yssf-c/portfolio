// ═══════════════════════════════════════════════
// THE SACRÉ-CŒUR STEPS — five flights (Chapter 7, Paris).
// Pure (no DOM). The map (js/game/maps/continental.js)
// stacks five flights of stone steps with a landing after
// each; every landing has a bench (rest, no cost) or a
// traveller (a short, optional bout). The light warms as
// Youssef climbs: afternoon on the first flights, gold
// halfway, sunset at the top where Le Grand Maître plays.
//
//   flightAt(flights, y)  → 1…n for a step row, 0 below the first, n+1 on top
//   lightAt(k, n)         → the atmosphere preset for flight k (of n)
//   landingKinds(landings) → 'bench' | 'traveller' per landing (each is one)
// ═══════════════════════════════════════════════

export const SACRE_LIGHT = ['sacre_afternoon', 'sacre_golden', 'sacre_sunset'];

/** flights: [{ y0, y1 }] bottom-up (rows of steps). */
export function flightAt(flights, y) {
  if (!flights.length) return 0;
  if (y > flights[0].y1) return 0;
  for (let i = 0; i < flights.length; i++) {
    const f = flights[i];
    if (y >= f.y0 && y <= f.y1) return i + 1;
    const next = flights[i + 1];
    if (next && y < f.y0 && y > next.y1) return i + 1; // the landing above flight i+1
  }
  return flights.length + 1;
}

/** The light for flight k of n: afternoon, then gold, then sunset at the top. */
export function lightAt(k, n = 5) {
  if (k <= Math.floor(n * 0.4)) return SACRE_LIGHT[0];
  if (k <= Math.floor(n * 0.8)) return SACRE_LIGHT[1];
  return SACRE_LIGHT[2];
}

export function landingKinds(landings) {
  return landings.map((l) => (l.traveller ? 'traveller' : l.bench ? 'bench' : null));
}
