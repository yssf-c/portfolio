// ═══════════════════════════════════════════════
// CARRY-ON — the pack Youssef takes into a duel
// (Duels v2 "The Kit"): six technique slots and one
// snack slot. Pure & deterministic (no DOM, no storage):
//
//  knownTechniques() → every technique id he has learned
//                      (data/techniques.js source.need,
//                      plus state.knownTech / learnedMoveIds
//                      and the legacy auto loadout)
//  learnedMoves()    → those techniques as packable copies
//                      (no snacks, no CATCH BREATH)
//  learnedSnacks()   → the snacks he can put in the snack slot
//  autoPack()        → the smart pack: ≥3 types, one 0-cost,
//                      one heal (none of the small ones when the
//                      snack covers healing and the foe doesn't
//                      hit hard), one multi-hit breaker; for a
//                      known duel, one cheap attack the foe fears
//  hitsHard()        → does a foe hit hard enough for two heals?
//  foeFears()        → the types a foe fears: its type's counter
//                      on the chart + the weaknesses in his notes
//  resolveCarryOn()  → { auto, moves[6 + snack], slots, snack,
//                      passive, synergy } (pass `foe` at fight
//                      time: auto mode then packs for that duel)
//  sanitizeSlots()   → ≤ 6 unique, known technique ids
//
// state.carryOn is { auto, slots: string[≤6], snack: id|null }.
// Each packed technique carries its rank (state.techUses) so
// battle.normalizeMove merges its Rank II / III perks.
// ═══════════════════════════════════════════════

import { buildLoadout } from './combat.js';
import { rankOf, atRank, BEATS_CHART, canonicalType, notesKey, levelMul } from './battle.js';
import { TECH, TECHNIQUES } from '../../data/techniques.js';
import { solvedFlag } from './curiosity.js';

export const CARRY_SLOTS = 6;        // technique slots (the snack slot is extra)
export const SNACK_SLOT = CARRY_SLOTS + 1;

const fn = (v) => typeof v === 'function';
const arr = (v) => (Array.isArray(v) ? v : []);

/** The saved carry-on choice, defaulted safely. */
export function carryOnOf(state) {
  const c = state?.carryOn;
  return {
    auto: c?.auto !== false,
    slots: Array.isArray(c?.slots) ? c.slots.filter((s) => typeof s === 'string') : [],
    snack: typeof c?.snack === 'string' ? c.snack : null,
  };
}

// A magnet's move stays learned even while the Collector has the magnet
// itself (state.knows: ever collected; state.has: on the fridge right now)
function magnetCollected(state, id) {
  if (fn(state?.knows)) return !!state.knows(id);
  if (fn(state?.has)) return !!state.has(id);
  return !!state?.collectedSet?.has?.(id);
}

const storyFlag = (state, k) => !!state?.story?.flags?.[k];
const chapterDone = (state, id) => arr(state?.story?.completed).includes(id);
const bagHas = (state, id) => (fn(state?.bagCount) ? Number(state.bagCount(id)) > 0 : false);
const photoCount = (state) => Math.max(state?.snappedPhotosSet?.size || 0, arr(state?.photos).length);
const stampOf = (state, id) => (fn(state?.hasStamp) ? !!state.hasStamp(id) : arr(state?.stamps).includes(id));
const beat = (state, id) => (fn(state?.hasDefeated) ? !!state.hasDefeated(id) : false);
const beatTraveller = (state, id) => (fn(state?.hasDefeatedTraveller) ? !!state.hasDefeatedTraveller(id) : arr(state?.defeatedTravellers).includes(id));
const arcDone = (state, id) => (fn(state?.isArcCleared) ? !!state.isArcCleared(id) : arr(state?.arcOrder).includes(id));
const learnedIds = (state) => arr(state?.learnedMoveIds);

/** One `source.need` clause (see data/techniques.js). */
function needMet(state, need, ctx) {
  if (!need || typeof need !== 'object') return false;
  if (Array.isArray(need.any)) return need.any.some((n) => needMet(state, n, ctx));
  if (need.photos) return photoCount(state) >= need.photos;
  if (need.quest) return fn(state?.isQuestDone) && !!state.isQuestDone(need.quest);
  if (need.learned) return learnedIds(state).includes(need.learned);
  if (need.arc) return arcDone(state, need.arc);
  if (need.magnet) return magnetCollected(state, need.magnet);
  if (need.bag) return arr(need.bag).some((id) => bagHas(state, id));
  if (need.flag) return storyFlag(state, need.flag);
  if (need.flags) return arr(need.flags).every((k) => storyFlag(state, k));
  if (need.chapter) return chapterDone(state, need.chapter);
  if (need.defeated) return beat(state, need.defeated);
  if (need.stamp) return stampOf(state, need.stamp);
  if (need.travellers) return arr(need.travellers).length > 0 && need.travellers.every((id) => beatTraveller(state, id));
  if (need.solved) return storyFlag(state, solvedFlag(need.solved));
  if (need.synergy) return ctx.synergyKey === need.synergy;
  return false;
}

/** Has Youssef learned technique `t`? (by its source) */
function sourceMet(state, t, ctx) {
  const s = t.source || {};
  if (s.need) return needMet(state, s.need, ctx);
  switch (s.kind) {
    case 'starter': return true;
    case 'magnet': return magnetCollected(state, s.ref);
    case 'synergy': return ctx.synergyKey === s.ref;
    case 'keeper': return stampOf(state, s.ref);
    default: return false;
  }
}

/**
 * Every technique id Youssef knows, in catalog order (snacks included,
 * CATCH BREATH never). Sources: the catalog's `source.need`, explicit
 * unlocks (state.knownTech), quest moves (state.learnedMoveIds) and the
 * legacy auto loadout (so nothing a save could pack before is lost).
 */
export function knownTechniques({ state, config } = {}) {
  const lo = buildLoadout({ state, config });
  const ctx = { synergyKey: lo.synergy?.orderKey || null };
  const extra = new Set([...arr(state?.knownTech), ...learnedIds(state), ...lo.moves.map((m) => m.id)]);
  const out = [];
  for (const t of TECHNIQUES) {
    if (t.builtin) continue;
    if (extra.has(t.id) || sourceMet(state, t, ctx)) out.push(t.id);
  }
  return out;
}

/** Career uses → { rank, uses } for technique `id`. */
function rankInfo(state, id) {
  const raw = state?.techUses;
  const uses = Math.max(0, Math.floor(Number(fn(state?.techUseCount) ? state.techUseCount(id) : raw?.[id]) || 0));
  return { uses, rank: rankOf(uses) };
}

/** A fresh, packable copy of a technique: at its rank, `source` a display string, `kit` the catalog source. */
export function techMove(state, id, legacy = null) {
  const t = TECH[id];
  if (!t) return legacy ? { ...legacy } : null;   // a move outside the Kit (tests, mods) passes through
  const { uses, rank: r } = rankInfo(state, id);
  const rank = Array.isArray(t.ranks) ? r : 1;   // snacks and CATCH BREATH never rank up
  // the catalog is the truth; a legacy loadout move only lends its tags
  const base = { ...t };
  if (legacy?.synergy) base.synergy = true;
  if (legacy?.arc) base.arc = legacy.arc;
  const label = typeof legacy?.source === 'string' && legacy.source ? legacy.source : displaySource(t);
  return { ...base, rank, uses, source: label, kit: t.source, label: t.name, name: t.name };
}

const KIND_LABEL = { starter: 'Starter', keeper: 'Keeper', ace: 'Tower Ace', magnet: 'magnet', route: 'Route tip', curio: 'Curiosity', quest: 'Quest', synergy: 'Synergy', arc: 'Arc', bag: 'Bag' };
const title = (s) => String(s || '').replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
function displaySource(t) {
  const s = t.source || {};
  if (s.kind === 'magnet') return `${title(s.ref)} magnet`;
  if (s.kind === 'keeper') return `Keeper: ${title(s.ref)}`;
  return KIND_LABEL[s.kind] || 'Kit';
}

/**
 * Every technique the player may put in a slot (snacks and CATCH BREATH
 * excluded), as fresh copies tagged with `source`. Order: the legacy auto
 * loadout first, then the catalog order.
 * @returns {object[]}
 */
export function learnedMoves({ state, config } = {}) {
  const known = knownTechniques({ state, config });
  const lo = buildLoadout({ state, config });
  const out = [];
  const seen = new Set();
  const add = (id, legacy) => {
    const t = TECH[id];
    if (!t || t.snack || t.builtin || seen.has(id)) return;
    seen.add(id);
    const m = techMove(state, id, legacy);
    delete m.slot;
    out.push(m);
  };
  for (const m of lo.moves) add(m.id, m);
  for (const id of known) add(id, null);
  return out;
}

/** The snacks he can put in the snack slot (fresh copies). */
export function learnedSnacks({ state, config } = {}) {
  return knownTechniques({ state, config }).filter((id) => TECH[id]?.snack).map((id) => techMove(state, id));
}

/** ≤ CARRY_SLOTS unique ids that exist in `learned` (array of moves or ids); snacks never take a slot. */
export function sanitizeSlots(slots, learned) {
  const known = new Set((Array.isArray(learned) ? learned : []).map((m) => (typeof m === 'string' ? m : m?.id)).filter(Boolean));
  const out = [];
  for (const s of Array.isArray(slots) ? slots : []) {
    if (typeof s !== 'string' || !known.has(s) || out.includes(s) || TECH[s]?.snack || TECH[s]?.builtin) continue;
    out.push(s);
    if (out.length >= CARRY_SLOTS) break;
  }
  return out;
}

// ── Auto-pack v2 ──
const avgPower = (m) => (m.fixed || (Array.isArray(m.powerRange) ? (m.powerRange[0] + m.powerRange[1]) / 2 : Number(m.power) || 0));
const effList = (m) => [...arr(m.effects), m.effect].filter(Boolean);
const isHeal = (m) => (Number(m.heal) || 0) > 0 || !!m.healFull || !!m.regen;
const isAttack = (m) => avgPower(m) > 0;
/** HP a heal gives back over the duel (a regen counted in full; a full heal is "a lot"). */
const healTotal = (m) => (m.healFull ? 999 : (Number(m.heal) || 0) + (m.regen ? (Number(m.regen.hp) || 0) * (Number(m.regen.turns) || 0) : 0));
// a slot heal no bigger than this × the snack's heal only repeats the snack
const SMALL_HEAL = 1.2;
// a foe whose biggest blow (power × hits at its level; a countdown strike
// ×1.15, as the duel reads a CHARGE) takes at least this much of Youssef's
// 100 HP in one go, and more than the snack heals back, is worth a second
// heal beside the snack (below that, the slot is worth more as an attack:
// measured on Fate '27, a SLOW FERRY in place of an attack cost a sensible
// player a third of the wins)
export const TWO_HEALS_AT = 40;

/** How much a technique is worth in a typical duel (higher is better): damage, then utility, less its cost. */
export function techValue(raw) {
  const m = raw?.ranks ? atRank(raw, raw.rank || 1) : raw;
  if (!m) return 0;
  const hits = Math.max(1, Number(m.hits) || 1);
  const fx = effList(m);
  let v = avgPower(m) * hits * (1 + (Number(m.crit) || 0) * 0.5);
  if (fx.includes('pierce')) v *= 1.08;
  if (m.escalate) v += m.escalate * 1.5;
  if (m.ramp) v += m.ramp * 2.5;
  if (m.drain) v += avgPower(m) * m.drain * 0.5;
  if (m.desperation) v += 4;
  if (m.recharge) v *= 0.6;
  if (hits > 1) v += 3 * (hits - 1);                         // breaker value
  if (m.heal) v += m.heal * 0.7;
  if (m.healFull) v += 30;
  if (m.regen) v += m.regen.hp * m.regen.turns * 0.6;
  if (fx.includes('boost')) v += 8;
  if (fx.includes('guard')) v += 6 + (Number(m.counter) || 0) * 10;
  if (fx.includes('dazzle')) v += 6 * (m.chance === undefined ? 1 : m.chance);
  if (m.reveal) v += m.reveal === 'all' ? 9 : 5;
  if (m.inflict) v += 7;
  if (m.steal || m.strip) v += 4;
  if (m.cleanse) v += 3;
  if (m.priority) v += 2;
  if (m.interrupt) v += 6;
  if (m.mark) v += 9;
  if (m.veil) v += 9;
  if (m.repeatLast) v += 10;
  if (m.resetCooldowns) v += 6;
  if (m.link) v += 3;
  v -= (Number(m.cost) || 0) * 2.2 + (Number(m.cooldown) || 0) * 1.2;
  return Math.round(v * 10) / 10;
}

/**
 * The smart auto-pack: up to 6 technique ids from `known`, deterministic.
 * Roles first: the story signature (synergy / arc reward) or the best big
 * hit (cost ≥ 4) to spend momentum on, one free attack (the pack rule) and
 * a second free attack when it adds a type, one heal, one multi-hit
 * breaker, a cheap scout, a cheap guard (each role leaning to a type the
 * pack doesn't cover yet); then the best by value, preferring new types
 * until four are covered.
 * @param {string[]} known technique ids (non-snacks are used)
 * @param {{signature?:string|null, rankOfId?:(id:string)=>number}} opts
 */
export function autoPack(known, { signature = null, rankOfId = null, fears = [], snackHeal = 0, hardHitter = false } = {}) {
  // each technique at the rank it has reached (Rank II A7III FLASH is free, …)
  const all = arr(known).map((id) => TECH[id]).filter((t) => t && !t.snack && !t.builtin)
    .map((t) => ({ ...atRank(t, rankOfId ? rankOfId(t.id) : 1), id: t.id }));
  // the snack already heals: a small slot heal (SECOND WIND, MINT STEAM…)
  // only repeats it, and the snack is the bigger heal so it goes first; the
  // slot is worth an attack instead, unless the foe hits hard enough to need
  // two heals. (Kept as a last resort when nothing else fills the slots.)
  const small = (t) => snackHeal > 0 && !hardHitter && isHeal(t) && !isAttack(t) && healTotal(t) <= snackHeal * SMALL_HEAL;
  const spare = all.filter(small);
  const pool = all.filter((t) => !small(t));
  const val = new Map(pool.map((t) => [t.id, techValue(t)]));
  const best = (list) => list.slice().sort((a, b) => (val.get(b.id) - val.get(a.id)) || (a.id < b.id ? -1 : 1))[0] || null;
  const picked = [];
  const take = (t) => { if (t && !picked.includes(t) && picked.length < CARRY_SLOTS) picked.push(t); };
  const free = () => pool.filter((t) => !picked.includes(t));

  // within a role, an attack of a type the pack doesn't cover yet wins when it
  // is close in value (type coverage beats a few points: foes resist types)
  const pick = (list) => {
    const all = best(list);
    const covered = new Set(picked.filter(isAttack).map((t) => t.type));
    const fresh = best(list.filter((t) => isAttack(t) && !covered.has(t.type)));
    return fresh && all && val.get(fresh.id) >= val.get(all.id) * 0.8 ? fresh : all;
  };
  const cost = (t) => Number(t.cost) || 0;
  const multi = (t) => (t.hits || 1) > 1 && isAttack(t);
  const zeroAtk = (t) => cost(t) === 0 && isAttack(t);
  // 1 · the momentum sink: the story signature, else the best big hit
  if (signature) take(pool.find((t) => t.id === signature));
  if (!picked.some((t) => cost(t) >= 4 && isAttack(t))) take(pick(free().filter((t) => cost(t) >= 4 && isAttack(t))));
  // 2 · the pack rule: a free attack, and a second one when it brings a type
  //     the pack has no attack of yet (a free move the foe resists shouldn't
  //     be the only one, but a free copy of the signature's type is no help)
  take(pick(free().filter(zeroAtk)) || best(free().filter((t) => cost(t) === 0)));
  const freeTypes = new Set(picked.filter(zeroAtk).map((t) => t.type));
  const atkTypes = new Set(picked.filter(isAttack).map((t) => t.type));
  if (freeTypes.size === 1) take(best(free().filter((t) => zeroAtk(t) && !atkTypes.has(t.type))));
  // 3 · one heal (the snack is that heal unless the foe hits hard), 4 · one multi-hit breaker
  if (!picked.some(isHeal) && !(snackHeal > 0 && !hardHitter)) take(best(free().filter(isHeal)));
  if (!picked.some(multi)) take(pick(free().filter(multi)));
  // 5 · a scout (reveal) when cheap, 6 · a guard for the HEAVY intents
  //     (one that also hits, if he has one)
  if (!picked.some((t) => t.reveal)) take(pick(free().filter((t) => t.reveal && cost(t) <= 2)));
  const guards = (t) => effList(t).includes('guard') && cost(t) <= 2;
  if (!picked.some(guards)) take(best(free().filter((t) => guards(t) && isAttack(t))) || best(free().filter(guards)));
  // fill: best value, a new type first until four types are covered,
  // never more than two heals or two pure-utility techniques
  while (picked.length < CARRY_SLOTS) {
    const types = new Set(picked.filter(isAttack).map((t) => t.type));
    const heals = picked.filter((t) => isHeal(t) && !isAttack(t)).length;
    const utils = picked.filter((t) => !isAttack(t) && !isHeal(t)).length;
    const ok = free().filter((t) => !(isHeal(t) && !isAttack(t) && heals >= 2) && !(!isAttack(t) && !isHeal(t) && utils >= 2));
    if (!ok.length) break;
    const fresh = ok.filter((t) => isAttack(t) && !types.has(t.type));
    take(types.size < 4 && fresh.length ? best(fresh) : best(ok));
  }
  while (picked.length < CARRY_SLOTS && spare.some((t) => !picked.includes(t))) take(best(spare.filter((t) => !picked.includes(t))));
  // 7 · packing for a known duel: one cheap attack (cost ≤ 3) of a type the
  //     foe fears, if he knows one. Out goes the weakest attack whose type
  //     another packed attack already covers (never the signature, never
  //     the last free attack).
  const fear = arr(fears);
  const answers = (t) => isAttack(t) && fear.includes(t.type) && cost(t) <= 3;
  if (fear.length && !picked.some(answers)) {
    const answer = best(free().filter(answers));
    if (answer) {
      const sig = signature ? picked.find((t) => t.id === signature) : null;
      const lastFree = picked.filter(zeroAtk).length <= 1;
      const out = picked.filter((t) => t !== sig && isAttack(t) && !(zeroAtk(t) && lastFree));
      const dup = out.filter((t) => picked.some((o) => o !== t && isAttack(o) && o.type === t.type));
      const victim = (dup.length ? dup : out).slice().sort((a, b) => (val.get(a.id) - val.get(b.id)) || (a.id < b.id ? -1 : 1))[0];
      if (picked.length < CARRY_SLOTS) picked.push(answer);
      else if (victim) picked[picked.indexOf(victim)] = answer;
    }
  }
  return picked.map((t) => t.id);
}

/**
 * The types worth bringing to a duel with `foe`: whatever beats its type on
 * the chart (the duel shows the type), then the weaknesses already noted
 * (`notes`, from state.foeNotesOf, or foe.revealed). Deterministic.
 */
const FEARABLE = ['WAVE', 'GRIT', 'GEAR', 'SPEED', 'GRAPH', 'DELAY', 'SOUL'];
export function foeFears(foe, notes = []) {
  if (!foe || typeof foe !== 'object') return [];
  const type = canonicalType(foe.type);
  const out = Object.keys(BEATS_CHART).filter((a) => BEATS_CHART[a] === type);
  for (const t of [...arr(notes), ...arr(foe.revealed)].map(canonicalType)) if (FEARABLE.includes(t) && !out.includes(t)) out.push(t);
  return out;
}

/**
 * Does `foe` hit hard enough that a slot heal earns its place beside the
 * snack? Its biggest blow (power × hits × its level's multiplier, phases
 * included; a countdown strike ×1.15) reaches `at` (TWO_HEALS_AT, or the
 * snack's heal when that is bigger). No foe (menus): no.
 */
export function hitsHard(foe, at = TWO_HEALS_AT) {
  if (!foe || typeof foe !== 'object') return false;
  const clock = foe.countdown?.move || null;
  const lv = levelMul(Number(foe.level) || 1);
  const moves = [...arr(foe.moves), ...arr(foe.phases).flatMap((p) => arr(p?.moves))];
  return moves.some((m) => m && avgPower(m) * Math.max(1, Number(m.hits) || 1) * lv * (m.id === clock ? 1.15 : 1) >= at);
}

/** The auto snack: the biggest heal (atay > paella > …), deterministic. */
export function autoSnack(knownSnacks) {
  const list = arr(knownSnacks).map((id) => TECH[id]).filter((t) => t?.snack);
  list.sort((a, b) => ((b.heal || 0) + (effList(b).includes('boost') ? 10 : 0)) - ((a.heal || 0) + (effList(a).includes('boost') ? 10 : 0)) || (a.id < b.id ? -1 : 1));
  return list[0]?.id || null;
}

// Food moves Second Stomach (the Bar Judge's stamp) makes heal 25% more
export const SNACK_MOVES = new Set(TECHNIQUES.filter((t) => t.snack).map((t) => t.id));
export const SECOND_STOMACH_BATTLE = 1.25;
function withStomach(state, out) {
  if (!(fn(state?.hasAbility) && state.hasAbility('second_stomach'))) return out;
  const fed = (m) => (m && SNACK_MOVES.has(m.id) && m.heal > 0 ? { ...m, heal: Math.round(m.heal * SECOND_STOMACH_BATTLE), stomach: true } : m);
  out.moves = out.moves.map(fed);
  out.snack = fed(out.snack);
  return out;
}

/**
 * The live carry-on: six techniques (slot 1–6) then the snack (slot 7).
 * Auto mode (default) = autoPack(); manual = the chosen slots, holes
 * refilled from the auto pack. A pack always holds a 0-cost technique.
 * `foe` (optional, the duel's spec at fight time): auto mode then also packs
 * one cheap attack the foe fears (foeFears: its chart counter + the notes).
 * @returns {{auto:boolean, moves:object[], slots:object[], snack:object|null, passive:object|null, synergy:object|null}}
 */
export function resolveCarryOn({ state, config, foe = null } = {}) {
  return withStomach(state, resolveCarryOnRaw({ state, config, foe }));
}

function resolveCarryOnRaw({ state, config, foe = null } = {}) {
  const lo = buildLoadout({ state, config });
  const choice = carryOnOf(state);
  const known = knownTechniques({ state, config });
  const legacy = new Map(lo.moves.map((m) => [m.id, m]));
  const rankOfId = (id) => rankInfo(state, id).rank;
  // the story signature: the forged synergy, else the first arc's reward
  const signature = lo.synergy?.move?.id || lo.moves.find((m) => m?.arc && TECH[m.id])?.id || null;
  // at fight time (main.js passes the foe) auto mode packs for that duel
  const notes = foe && fn(state?.foeNotesOf) ? state.foeNotesOf(notesKey(foe)) : [];
  // the snack the duel will carry (chosen, else the auto one), as fed through Second Stomach
  const snacks = known.filter((id) => TECH[id]?.snack);
  const snackId = choice.snack && snacks.includes(choice.snack) ? choice.snack : autoSnack(snacks);
  const stomach = fn(state?.hasAbility) && state.hasAbility('second_stomach') ? SECOND_STOMACH_BATTLE : 1;
  const snackHeal = snackId ? Math.round((TECH[snackId].heal || 0) * stomach) : 0;
  const auto = autoPack(known, { signature, rankOfId, fears: foeFears(foe, notes), snackHeal, hardHitter: hitsHard(foe, Math.max(TWO_HEALS_AT, snackHeal + 1)) });

  let ids;
  if (choice.auto) ids = auto;
  else {
    const learned = known.filter((id) => !TECH[id]?.snack);
    const raw = choice.slots.slice(0, CARRY_SLOTS);
    const valid = new Set(sanitizeSlots(raw, learned));
    const used = new Set();
    const slots = [];
    for (let i = 0; i < CARRY_SLOTS; i++) {
      const id = raw[i];
      if (id && valid.has(id) && !used.has(id)) { used.add(id); slots[i] = id; }
    }
    const fillers = [...auto, ...learned];
    for (let i = 0; i < CARRY_SLOTS; i++) {
      if (slots[i]) continue;
      const f = fillers.find((id) => !used.has(id));
      if (!f) continue;
      used.add(f);
      slots[i] = f;
    }
    ids = slots.filter(Boolean);
    // the 0-cost rule: swap the last slot for the best free technique
    // (at each technique's rank, the way autoPack and the duel see it)
    if (ids.length && !packHasFree(ids, rankOfId)) {
      const zero = auto.find((id) => costAt(id, rankOfId) === 0) || learned.find((id) => costAt(id, rankOfId) === 0);
      if (zero) ids[ids.length - 1] = zero;
    }
  }
  const techs = ids.map((id, i) => ({ ...techMove(state, id, legacy.get(id) || null), slot: i + 1 }));

  const snack = snackId ? { ...techMove(state, snackId), slot: SNACK_SLOT } : null;
  const moves = snack ? [...techs, snack] : techs;
  return { auto: choice.auto, moves, slots: techs, snack, passive: lo.passive, synergy: lo.synergy };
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

/** A technique's momentum cost at the rank it has reached (Rank II A7III FLASH is free). */
export function costAt(id, rankOfId = null) {
  const t = TECH[id];
  if (!t) return 0;
  const r = rankOfId && Array.isArray(t.ranks) ? rankOfId(id) : 1;
  return Number(atRank(t, r)?.cost) || 0;
}
/** `state`'s rank lookup for costAt / packHasFree (id → 1..3). */
export const rankLookup = (state) => (id) => rankInfo(state, id).rank;

/** Does this list of ids satisfy the pack rule (a 0-cost technique, at its rank)? */
export const packHasFree = (ids, rankOfId = null) => arr(ids).some((id) => TECH[id] && !TECH[id].snack && costAt(id, rankOfId) === 0);
