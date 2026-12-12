// ═══════════════════════════════════════════════
// CARRY-ON — the four moves Youssef takes into a
// battle. Pure & deterministic (no DOM, no storage):
//
//  learnedMoves()   → every move the player may pack:
//                     the current auto loadout, the
//                     move of every collected magnet,
//                     and quest moves (state.learnedMoveIds)
//  resolveCarryOn() → { auto, moves[4], passive, synergy }
//                     auto (default) = buildLoadout()
//                     exactly; manual = the chosen
//                     slots, refilled from auto-pack
//  sanitizeSlots()  → ≤ 4 unique, known move ids
//
// state.carryOn is { auto: boolean, slots: string[] }
// (state.js defaults it to { auto: true, slots: [] }).
// ═══════════════════════════════════════════════

import { buildLoadout } from './combat.js';
import { MAGNET_TABLE, MAGNET_MOVES, QUEST_MOVES } from '../../data/magnets.js';

export const CARRY_SLOTS = 4;

const fn = (v) => typeof v === 'function';

/** The saved carry-on choice, defaulted safely. */
export function carryOnOf(state) {
  const c = state?.carryOn;
  return {
    auto: c?.auto !== false,
    slots: Array.isArray(c?.slots) ? c.slots.filter((s) => typeof s === 'string') : [],
  };
}

// A magnet's move stays learned even while the Collector has the magnet
// itself (state.knows: ever collected; state.has: on the fridge right now)
function magnetCollected(state, id) {
  if (fn(state?.knows)) return !!state.knows(id);
  if (fn(state?.has)) return !!state.has(id);
  return !!state?.collectedSet?.has?.(id);
}

/**
 * Every move the player may pack, unique by id, each tagged with `source`.
 * Order: the auto loadout first (slot order), then magnet moves (fridge
 * order), then quest moves.
 * @returns {object[]} fresh copies (safe to mutate)
 */
export function learnedMoves({ state, config } = {}) {
  const out = [];
  const seen = new Set();
  const add = (m, source, extra = {}) => {
    if (!m || !m.id || seen.has(m.id)) return;
    seen.add(m.id);
    const copy = { ...m, ...extra, source: m.source || source };
    delete copy.slot;
    out.push(copy);
  };
  const lo = buildLoadout({ state, config });
  for (const m of lo.moves) add(m, 'Auto-pack');
  for (const row of MAGNET_TABLE) {
    if (!magnetCollected(state, row.id)) continue;
    const m = MAGNET_MOVES[row.move];
    if (m) add(m, `${row.id.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())} magnet`, { magnet: row.id });
  }
  const quest = Array.isArray(state?.learnedMoveIds) ? state.learnedMoveIds : [];
  for (const id of quest) if (QUEST_MOVES[id]) add(QUEST_MOVES[id], 'Quest');
  return out;
}

/** ≤ CARRY_SLOTS unique ids that exist in `learned` (array of moves or ids). */
export function sanitizeSlots(slots, learned) {
  const known = new Set((Array.isArray(learned) ? learned : []).map((m) => (typeof m === 'string' ? m : m?.id)).filter(Boolean));
  const out = [];
  for (const s of Array.isArray(slots) ? slots : []) {
    if (typeof s !== 'string' || !known.has(s) || out.includes(s)) continue;
    out.push(s);
    if (out.length >= CARRY_SLOTS) break;
  }
  return out;
}

/**
 * The live carry-on.
 * @returns {{auto:boolean, moves:object[], passive:object|null, synergy:object|null}}
 */
// Food moves Second Stomach (the Bar Judge's stamp) makes heal 25% more
export const SNACK_MOVES = new Set(['cafe_snack', 'mint_tea_sip', 'paella_feast', 'espeto_grill', 'larache_atay', 'sugar_rush']);
export const SECOND_STOMACH_BATTLE = 1.25;
function withStomach(state, out) {
  if (!(fn(state?.hasAbility) && state.hasAbility('second_stomach'))) return out;
  out.moves = out.moves.map((m) => (m && SNACK_MOVES.has(m.id) && m.heal > 0 ? { ...m, heal: Math.round(m.heal * SECOND_STOMACH_BATTLE), stomach: true } : m));
  return out;
}

export function resolveCarryOn({ state, config } = {}) {
  return withStomach(state, resolveCarryOnRaw({ state, config }));
}

function resolveCarryOnRaw({ state, config } = {}) {
  const lo = buildLoadout({ state, config });
  const choice = carryOnOf(state);
  if (choice.auto) return { auto: true, moves: lo.moves, passive: lo.passive, synergy: lo.synergy };

  const learned = learnedMoves({ state, config });
  const byId = new Map(learned.map((m) => [m.id, m]));
  const picked = [];
  // Keep slot positions: a bad / missing slot is refilled below
  const raw = choice.slots.slice(0, CARRY_SLOTS);
  const valid = new Set(sanitizeSlots(raw, learned));
  const used = new Set();
  for (let i = 0; i < CARRY_SLOTS; i++) {
    const id = raw[i];
    if (id && valid.has(id) && !used.has(id)) {
      used.add(id);
      picked[i] = { ...byId.get(id), slot: i + 1 };
    }
  }
  // Refill holes from auto-pack (then anything else learned), never duplicating
  const fillers = [...lo.moves, ...learned];
  for (let i = 0; i < CARRY_SLOTS; i++) {
    if (picked[i]) continue;
    const f = fillers.find((m) => m && !used.has(m.id));
    if (!f) continue;
    used.add(f.id);
    picked[i] = { ...f, slot: i + 1 };
  }
  return { auto: false, moves: picked.filter(Boolean), passive: lo.passive, synergy: lo.synergy };
}

/**
 * Put `moveId` into slot `index` (0-based) of a manual carry-on, starting
 * from the current resolved moves. Returns the new slot id list (pure).
 * A move already packed elsewhere swaps places with the slot's old move.
 */
export function packSlot(currentIds, index, moveId) {
  const ids = Array.from({ length: CARRY_SLOTS }, (_, i) => currentIds?.[i] ?? null);
  if (index < 0 || index >= CARRY_SLOTS || typeof moveId !== 'string') return ids.filter(Boolean);
  const from = ids.indexOf(moveId);
  if (from >= 0 && from !== index) ids[from] = ids[index];
  ids[index] = moveId;
  return ids.filter(Boolean);
}
