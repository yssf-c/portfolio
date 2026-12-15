// ═══════════════════════════════════════════════
// THE COMEBACK — Chapter 6's pure rules (no DOM):
//
//   DAYS / dayIndex / nextDay      the week schedule: each week is one short
//                                  day ended by going to bed (Week 7 only
//                                  exists after the canal jog)
//   SEASONS / seasonOf             which season (atmosphere preset) a day wears
//   PHYSIO_CAPS / capAfter         the stamina cap the walking boot allows
//   BOOT_BLOCKED_TYPES / seatedMoves   the boot's battle rule: WAVE, GRIT and
//                                  SPEED stay in the bag; the pack is refilled
//                                  from what is left (GRAPH, SOUL, …)
//   battleExtras(state)            { blockTypes, traits } for a battle
//   dreamBit / dreamsDone          the five dreams as one number flag
//
// js/story/ch6.js plays it; main.js and the Node campaign driver both build
// battles through battleExtras + seatedMoves, so they can't drift apart.
// ═══════════════════════════════════════════════

/** One entry per day. `task` names the flag that ends the day's errand. */
export const DAYS = Object.freeze([
  { id: 'w0', week: 0, season: 'summer', task: 'c6:home' },
  { id: 'w0b', week: 0, season: 'summer', task: 'c6:board' },
  { id: 'w2', week: 2, season: 'autumn', task: 'c6:chess', dream: 'coxbay' },
  { id: 'w4', week: 4, season: 'bare', task: 'c6:tri', dream: 'hopewell' },
  { id: 'w6', week: 6, season: 'snow', task: 'c6:physio1', dream: 'amsterdam', jog: true },
  { id: 'w7', week: 7, season: 'snow', task: 'c6:physio1', setback: true },
  { id: 'w8', week: 8, season: 'snow', task: 'c6:physio2', dream: 'tangier' },
  { id: 'w10', week: 10, season: 'thaw', task: 'c6:photo' },
  { id: 'w13', week: 13, season: 'thaw', task: null, night: true, dream: 'newyork' },
  { id: 'w14', week: 14, season: 'tulips', task: 'c6:rebook' },
].map(Object.freeze));

export const SEASONS = Object.freeze({
  summer: 'ottawa_late_summer',
  autumn: 'ottawa_leaves',
  bare: 'ottawa_bare',
  snow: 'ottawa_snow',
  thaw: 'ottawa_thaw',
  tulips: 'ottawa_tulips',
});

export const dayIndex = (id) => DAYS.findIndex((d) => d.id === id);
/** The day at index n (clamped; non-numbers → the first day). */
export function dayAt(n) {
  const i = Math.floor(Number(n));
  return DAYS[Number.isFinite(i) ? Math.max(0, Math.min(DAYS.length - 1, i)) : 0];
}
export const seasonOf = (n) => dayAt(n).season;
export const presetOf = (n) => SEASONS[seasonOf(n)];

/** The day's errand is done (a night-only day always is). `flag(k)` reads story flags. */
export function dayDone(n, flag) {
  const d = dayAt(n);
  if (!d.task) return true;
  if (d.jog && flag('c6:jog') === 'yes') return true; // the jog ends the day early
  return !!flag(d.task);
}

/** The index of the day after `n`: Week 7 only after the jog (one week lost, nothing else). */
export function nextDay(n, flag) {
  let i = dayIndex(dayAt(n).id) + 1;
  while (i < DAYS.length && DAYS[i].setback && flag('c6:jog') !== 'yes') i++;
  return Math.min(i, DAYS.length - 1);
}

/** The dream a day's night holds, or null (Week 6's dream waits even after the jog). */
export const dreamOf = (n) => dayAt(n).dream || null;

// ── The dreams (story flag 'c6:dreams' is a bitmask) ──
export const DREAM_ORDER = Object.freeze(['coxbay', 'hopewell', 'amsterdam', 'tangier', 'newyork']);
export const dreamBit = (id) => { const i = DREAM_ORDER.indexOf(id); return i < 0 ? 0 : 1 << i; };
export const dreamDone = (mask, id) => (Number(mask) & dreamBit(id)) !== 0;
export const withDream = (mask, id) => (Number(mask) || 0) | dreamBit(id);
export const dreamsDone = (mask) => DREAM_ORDER.filter((id) => dreamDone(mask, id)).length;
export const allDreams = (mask) => dreamsDone(mask) === DREAM_ORDER.length;

// ── The walking boot ──
export const PHYSIO_CAPS = Object.freeze({ start: 40, physio1: 60, physio2: 80, physio3: 100 });
export const BOOT_BLOCKED_TYPES = Object.freeze(['WAVE', 'GRIT', 'SPEED']);
export const TRAITS = Object.freeze(['scar_tissue', 'lucid']);

/** The boot rules hold: in the boot and not dreaming. */
export const bootOn = (stage, dreaming = false) => stage === 'boot' && !dreaming;

/**
 * The battle pack in the boot: carry-on techniques of a blocked type are
 * swapped for the strongest allowed ones Youssef knows (GRAPH and SOUL
 * first), slot by slot. A blocked move only stays (greyed) when nothing
 * allowed is left. The snack rides along untouched, and the pack keeps a
 * 0-cost technique (Duels v2 pack rule). Pure: returns new arrays;
 * `learned` is every technique he may pack.
 */
export const SEATED_SLOTS = 6;
export function seatedMoves(moves, learned = [], blocked = BOOT_BLOCKED_TYPES, size = SEATED_SLOTS) {
  const no = new Set(blocked);
  const all = (moves || []).filter(Boolean);
  const snack = all.filter((m) => m.snack);
  const pack = all.filter((m) => !m.snack);
  if (!no.size) return [...pack.slice(0, size), ...snack];
  const used = new Set(pack.filter((m) => !no.has(m.type)).map((m) => m.id));
  const rank = (m) => (m.type === 'GRAPH' ? 2 : m.type === 'SOUL' ? 1 : 0) * 1000 + (Number(m.power) || 0) + (m.heal ? 15 : 0);
  const spare = (learned || []).filter((m) => m && !m.snack && !m.builtin && !no.has(m.type) && !used.has(m.id)).sort((a, b) => rank(b) - rank(a));
  const out = pack.map((m) => {
    if (!no.has(m.type)) return m;
    const s = spare.shift();
    return s ? { ...s, slot: m.slot } : m;
  });
  // a short pack is topped up too
  while (out.length < size && spare.length) out.push(spare.shift());
  const seated = out.slice(0, size);
  // the pack rule: an allowed 0-cost technique (GRAPH SHORTCUT, usually)
  const free = (m) => m && !no.has(m.type) && (Number(m.cost) || 0) === 0;
  if (seated.length && seated.some((m) => m.cost !== undefined) && !seated.some(free)) {
    const z = spare.find(free) || (learned || []).find((m) => free(m) && !m.snack && !seated.some((x) => x.id === m.id));
    if (z) seated[seated.length - 1] = { ...z, slot: seated[seated.length - 1].slot };
  }
  return [...seated, ...snack];
}

/** Battle options from state: the boot's blocked types and the traits Youssef has learned. */
export function battleExtras({ injuryStage = 'none', learnedMoveIds = [], dreaming = false } = {}) {
  return {
    blockTypes: bootOn(injuryStage, dreaming) ? [...BOOT_BLOCKED_TYPES] : [],
    traits: TRAITS.filter((t) => (learnedMoveIds || []).includes(t)),
  };
}

// ── Ottawa's town line (the boot's leash) ──
export const OTTAWA_BOUNDS = Object.freeze({ x0: 130, y0: 61, x1: 149, y1: 84 });
/** A tile just outside the town: stepping there in the boot turns you round. */
export function onTownLine(x, y, b = OTTAWA_BOUNDS) {
  const ring = (x === b.x0 - 1 || x === b.x1 + 1) ? (y >= b.y0 - 1 && y <= b.y1 + 1)
    : (y === b.y0 - 1 || y === b.y1 + 1) ? (x >= b.x0 - 1 && x <= b.x1 + 1) : false;
  return ring;
}
/** The tile inside the town one step back from the line. */
export function backInside(x, y, b = OTTAWA_BOUNDS) {
  return { x: Math.max(b.x0, Math.min(b.x1, x)), y: Math.max(b.y0, Math.min(b.y1, y)) };
}
