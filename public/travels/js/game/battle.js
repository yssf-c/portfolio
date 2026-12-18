// ═══════════════════════════════════════════════
// BATTLE — pure battle maths for duel.battle().
// No DOM, no storage, no Math.random: every roll
// comes from the injected `rng` (0 ≤ r < 1), so a
// seeded rng replays a battle exactly (tests, the
// campaign driver). ui/duel.js animates the events.
//
// Duels v2 — "The Kit" (data/techniques.js is the catalog; this file only
// reads the fields a technique carries, it imports nothing):
//   MOMENTUM   10 pips, 3 at the start. +2 at the end of every round (ready
//              for the next pick), +1 the first time each turn a hit lands
//              on a weakness, +1 when a guarded hit lands on Youssef. Every
//              technique has a `cost` 0–8; CATCH BREATH (BREATH_INDEX, not a
//              slot) skips the attack for +3 MO and ×0.75 damage that round.
//   COOLDOWNS  `cooldown: n` — after use the slot rests for n turns.
//   INTENT     at the end of every round (and at the start) the foe commits
//              its next action and says so: an 'intent' event with a weight
//              tag LIGHT | HEAVY | HEAL | GUARD | HEX | CHARGE (the countdown
//              clock's strike is a CHARGE). The foe AI (foePlan) is weighted
//              and seeded from the battle state (never the battle rng).
//   COMPOSURE  foes have composure pips and a weak list (spec.composure,
//              spec.weak; derived from the type chart when missing). Every
//              hit of a weak type takes a pip (and reveals that weakness);
//              at 0 the foe BREAKS: FLUSTERED, its committed action is lost,
//              it takes ×1.5 until the end of the next round, then composure
//              refills. spec.revealed: weaknesses known from earlier fights.
//   LINKS      `link: { after, bonus }` — if the technique used last turn
//              matches `after` (a TYPE, a technique id, or a tag: guard,
//              heal, breath, boost, multi, hex, priority) the bonus applies:
//              power (+share), cost (−n), hits (+n), inflict, reveal, crit,
//              refund (MO back after use).
//   RANKS      a raw technique may carry `ranks: [null, {II}, {III}]` and a
//              `rank` (or `uses`, the career count): Rank II at 8 uses, III
//              at 20, merged over the base. battleResult().uses counts this
//              battle's uses by technique id.
//   EXPIRY     boost and guard fade at the end of the next round if unused.
//
// API
//   TYPES, TYPE_ALIASES, STATUS_TURNS, tuning consts (MO_*, BREATH_*, …)
//   canonicalType(t)                      → 'WAVE' | … | original
//   typeMultiplier(atk, def, {year})      → 1.5 | 1 | 0.67
//   effectiveness(mult)                   → 'strong' | 'weak' | 'neutral'
//   normalizeMove(raw, i)                 → move object (see contract below)
//   rankOf(uses) / atRank(raw, rank)      → 1..3 / the raw technique at that rank
//   weightOf(move, moves)                 → the intent tag a foe move shows
//   scaleFoe(spec, playerLevel)           → spec copy (level / maxHp scaled)
//   easierFoe(spec)                       → spec copy (−3 levels, ×0.75 HP)
//   registerBattleHook(id, hooks)         → per-foe scripted hooks
//   copyLoadout(moves, factor)            → the player's moves as a foe's, scaled
//   createBattle({ player, foe, rng, memory, year }) → battle state `b`
//     player: { name, level, hp, maxHp, moves[≤7: six techniques + a snack],
//               passive?, blockTypes?, traits? }
//     foe:    a battle spec (config.duelists / data/foes.js shape)
//   startEvents(b)                        → onStart events + the first intent
//   availableMoves(b)                     → [{ move, index, ppLeft, usable, reason, mult, eff,
//                                            cost, baseCost, cooldown, cooldownLeft,
//                                            linkReady, link, rank, weak, snack }]
//   battleView(b)                         → everything the duel screen draws (see below)
//   foeIntent(b)                          → { move, index, weight, … } | null
//   linkReady(b, i) / effectiveCost(b, i) / cooldownLeft(b, i)
//   playerLocked(b)                       → 'recharge' | 'queued' | null (no pick this turn)
//   resolveTurn(b, moveIndex)             → events[] (one full round; BREATH_INDEX = catch
//                                           your breath; every move blocked → STRUGGLE, or a
//                                           breath when only momentum / cooldowns block)
//   chooseFoeMove(b)                      → foe move index (counts toward the heal cap)
//   battleOver(b)                         → null | 'won' | 'lost'
//   battleResult(b)                       → { outcome, remainingHp, turns, opener, typeUsage,
//                                            beat, uses, revealed, breaks, breaths }
//   expectedDamage(b, who, move, opts)    → rough average damage (AI / policy)
//   countdownLeft(b)                      → null | { left, total, move, label } (the clock)
//   POLICIES { sensible, average, careless }, defaultPolicy (= sensible)
//   simulateBattle({ player, foe, policy, rng, maxTurns, year, memory })
//                                         → { outcome, turns, events, battle }
//   lucidPeek(b) / lucidReady(b) / lucidView(b)   LUCID (Chapter 6): once per
//                                           battle, see the foe's next TWO intents
//                                           and every weakness
//
// Phase 4b, player options: player.blockTypes ['WAVE', …] — moves of those
// types are refused ('seated': the walking boot); player.traits — 'scar_tissue'
// (once per battle, a hit that would take Youssef from above a quarter of his
// HP to below it stops at a quarter: event { kind: 'trait', trait, hp }) and
// 'lucid' (lucidPeek).
//
// Move contract: id, label (or name), type (WAVE GRIT GEAR SPEED GRAPH DELAY
// SOUL FATE MIXED), power, hits (1–5), crit (0–1), heal, healFull,
// effect / effects[] ('dazzle' | 'boost' | 'pierce' | 'guard'), chance
// (effect probability), pp, priority, counter, escalate, powerRange [lo,hi],
// fixed, drain, desperation, regen {hp,turns}, recharge, cleanse, ramp,
// inflict ('delayed' | 'jetlag' | 'redtape', or { status, chance }),
// inflictChance, steal ('boost': if the target is boosted, the boost moves to
// the user), strip ('boost' | 'guard': the target's is cancelled, nobody gets
// it), copied (a copy made by copyLoadout), veil (turns: a decoy takes attacks
// aimed at the user except a GEAR (camera) move, which sees through it, lands
// in full and lifts the veil; it fades by itself after `veil` rounds; Youssef's
// own veil — FALSE LIGHT — is spent on the first attack it fools), desc, line.
// v2: cost (0–8), cooldown (0–5), link, ranks / rank / uses, reveal (n | 'all':
// SCOUT, show weaknesses), interrupt (a priority strike that cancels a LIGHT
// or HEX intent), mark (the next hit crits and counts as a weakness hit),
// resetCooldowns, repeatLast (the technique used last turn, again, free),
// oncePerDuel, snack (the snack slot: keeps its PP), weight (a foe move's
// intent tag, overriding the derived one).
//
// Events (all carry `kind`; `who` is 'player' | 'foe'):
//   use {who, move, index}        a move goes off (index BREATH_INDEX: CATCH BREATH)
//   hit {who, target, damage, hp, crit, mult, eff, hitNo, hits, counter?, weak?, flustered?}
//   miss {who, move, reason: 'dazzled' | 'decoy'}  ('decoy': hit the veil's double)
//   heal {who, amount, hp, source: 'move'|'drain'|'regen'|'passive'|'phase'}
//   effect {who, target, effect: 'boost'|'guard'|'dazzle'|'cleanse'|'recharge'|'veil'
//          |'breath'|'interrupt'|'mark'|'reset'|'repeat', stolen?, turns?, failed?, cancelled?}
//   status {who, status: 'veil', on: false, seen?}   the veil lifts (seen: a camera move saw through)
//   status {who, status, on: true|false, turns, expired?, stripped?}
//                                 status ∈ delayed | jetlag | redtape | boost | guard | dazed
//                                 | regen | veil | flustered
//   queued {who, move}            DELAYED: the pick lands next turn
//   blocked {who, move, index, reason: 'pp'|'redtape'|'seated'|'mo'|'cooldown'|'spent'|'nothing'}
//                                 refused pick (not a turn)
//   rest {who, reason?}           recharge turn (reason 'flustered' | 'interrupted': a lost action)
//   line {who?, text}             hook / phase / countdown narration / spec.barks
//   phase {index, name, type, line, hp, max}
//   clock {left, total, move, label}   a countdown's visible clock: foe turns left
//   faint {who}
//   snap {who, move, from, to, stop, max}   the scripted beat (spec.beat)
//   intent {who: 'foe', move, index, weight, label, type, queued?, skip?, reason?, clock?, next?}
//                                 the foe's committed next action (round end / start)
//   momentum {who: 'player', value, delta, reason: 'turn'|'weak'|'guard'|'breath'|'spend'|'refund',
//            perfect?}           MO changed (value = the new total)
//   composure {who: 'foe', value, max, delta, type?, refill?}
//   break {who: 'foe', foe, composure, turns}   composure hit 0: FLUSTERED
//   reveal {who: 'foe', type, by: 'hit'|'scout'|'lucid'}   a weakness is known
//   link {who, tech, index, after, bonus}   a LINK fired (the technique after a match)
//   cooldown {who, tech, index, left}   a slot starts resting (left = n) or is ready (0)
//
// battleView(b):
//   { round, over,
//     player: { hp, max, mo, moMax, boost, guard, veil, mark, breathing, dazed, status, lastTech },
//     slots: availableMoves(b),
//     breath: { index, usable, gain, mul },
//     foe: { name, type, hp, max, composure, composureMax, flustered, weak: [{ type, revealed }],
//            revealed: [types], intent, intentNext, guard, boost, veil, status },
//     lucid: { ready, used } }
//
// Phase 5 (Chapter 7), foe options:
//   spec.favour { ids: [moveId…], mul }  the player's moves with these ids hit /
//                                 heal / regen `mul`× harder (Fate's hourglass
//                                 makes time moves stronger); a beat's `then`
//                                 can clear it (favour: null)
//   spec.weakTo ['GRIT', …]       attack types that are always super effective
//                                 against the foe (a beat's `then` can set it)
//   spec.beat { at, move, held, lines, then }   one scripted strike: until it has
//                                 gone off the foe can't drop below `at` of its
//                                 HP; once it is at or below, its next action is
//                                 `move` whatever else is going on (no miss, no
//                                 recharge, no FLUSTERED skip, no interrupt).
//                                 The strike leaves Youssef at a quarter of his
//                                 HP (or a sliver under where he was, if lower)
//                                 — SCAR TISSUE holds, reserved for this beat.
//                                 Then `then` applies { name?, type?, moves?,
//                                 weakTo?, weak?, composure?, favour?, countdown?,
//                                 line?, foeHp? } (the fight's last phase)
// ═══════════════════════════════════════════════

export const TYPES = ['WAVE', 'GRIT', 'GEAR', 'SPEED', 'GRAPH', 'DELAY', 'SOUL', 'FATE', 'MIXED'];

// Old flavour labels → canonical battle types (older saves / content)
export const TYPE_ALIASES = {
  TIDE: 'WAVE', SOLAR: 'WAVE', WIND: 'WAVE', ATAY: 'SOUL', SNACK: 'SOUL', SHIELD: 'SOUL', SOS: 'SOUL',
  CRIT: 'SPEED', AIR: 'SPEED', SOUND: 'GEAR', GLASS: 'GEAR', HEIGHT: 'GRIT', SAND: 'GRIT', PLAN: 'GRAPH',
};

// a beats BEATS[a]
const BEATS = { WAVE: 'GRIT', GRIT: 'GEAR', GEAR: 'WAVE', SPEED: 'GRAPH', GRAPH: 'DELAY', DELAY: 'SPEED' };
/** The two type triangles (attack type → the type it beats). */
export const BEATS_CHART = Object.freeze({ ...BEATS });
export const STRONG_MUL = 1.5;
export const WEAK_MUL = 0.67;

export const BASE_CRIT = 1 / 16;
export const CRIT_MUL = 1.5;
export const BOOST_MUL = 1.35;
export const PIERCE_MUL = 1.2;
export const GUARD_MUL = 0.5;
export const PASSIVE_MUL = 1.15;   // passive 'wave_boost' (WAVE moves)
export const PASSIVE_CRIT = 0.15;  // passive 'crit_boost'
export const REGEN_HP = 6;         // passive 'regen', end of each turn
export const FOE_DAZE_MISS = 0.45;
export const ME_DAZE_MISS = 0.3;
export const JETLAG_MUL = 0.75;
export const MIN_DMG_ME = 8;
export const MIN_DMG_FOE = 4;
export const FOE_MAX_HEALS = 2;
export const MAX_HITS = 5;
export const STATUS_TURNS = { delayed: 2, jetlag: 2, redtape: 3 };
export const STATUSES = Object.keys(STATUS_TURNS);
export const EFFECTS = ['dazzle', 'boost', 'pierce', 'guard'];

// ── Duels v2 ──
export const MO_MAX = 10;
export const MO_START = 3;
export const MO_TURN = 2;          // end of every round: ready for the next pick
export const MO_WEAK = 1;          // the first weakness hit each turn
export const MO_GUARD = 1;         // a guarded hit lands on Youssef (he read it right)
export const BREATH_MO = 3;        // CATCH BREATH: on top of the round's +2
export const BREATH_MUL = 0.75;    // …and the round's hits land softer
export const MAX_COST = 8;
export const MAX_COOLDOWN = 5;
export const FLUSTER_MUL = 1.5;
export const FLUSTER_ROUNDS = 2;   // the break round and the next
export const DEFAULT_COMPOSURE = 3;
export const RANK_AT = Object.freeze([0, 8, 20]); // uses for Rank I / II / III
export const PACK_SLOTS = 6;       // technique slots
export const PACK_MAX = 7;         // + the snack slot
export const WEIGHTS = Object.freeze(['LIGHT', 'HEAVY', 'HEAL', 'GUARD', 'HEX', 'CHARGE']);
export const INTERRUPTIBLE = Object.freeze(['LIGHT', 'HEX']);
export const HEAVY_AT = 22;        // a foe attack this big (power × hits) is HEAVY
export const LINK_TAGS = Object.freeze(['guard', 'heal', 'breath', 'boost', 'multi', 'hex', 'priority']);
export const BREATH_INDEX = -3;
const HARD_BLOCKS = ['pp', 'redtape', 'seated', 'spent', 'nothing'];

const num = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);
const upper = (v, d) => String(v == null || v === '' ? d : v).toUpperCase();
const clamp01 = (v) => Math.max(0, Math.min(1, num(v, 1)));
const clampInt = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.round(num(v))));

export function canonicalType(t) {
  const u = upper(t, 'NORMAL');
  return TYPE_ALIASES[u] || u;
}

/** Attack type vs defending type. SOUL is never resisted; FATE resists everything in 2026. */
export function typeMultiplier(atk, def, { year = '2026' } = {}) {
  const a = canonicalType(atk);
  const d = def == null ? null : canonicalType(def);
  if (!d) return 1;
  let m = 1;
  if (d === 'FATE') m = year === '2026' ? WEAK_MUL : 1;
  else if (BEATS[a] === d) m = STRONG_MUL;
  else if (BEATS[d] === a) m = WEAK_MUL;
  if (a === 'SOUL') m = Math.max(1, m);
  return m;
}

export function effectiveness(mult) {
  if (mult > 1.001) return 'strong';
  if (mult < 0.999) return 'weak';
  return 'neutral';
}

/** `crit` may be true (+25%), a 0–1 chance, or a percentage. */
function critBonus(c) {
  if (c === true) return 0.25;
  const n = num(c);
  if (n <= 0) return 0;
  return Math.min(0.9, n > 1 ? n / 100 : n);
}

// ── Ranks ──
/** Career uses → Rank 1 (I), 2 (II, at 8 uses) or 3 (III, at 20). */
export function rankOf(uses) {
  const n = Math.max(0, Math.floor(num(uses)));
  return n >= RANK_AT[2] ? 3 : n >= RANK_AT[1] ? 2 : 1;
}
/** A raw technique at `rank`: ranks[1] (Rank II) and then ranks[2] (Rank III) merged over the base. */
export function atRank(m, rank) {
  if (!m || typeof m !== 'object') return m;
  const r = Math.max(1, Math.min(3, Math.floor(num(rank, 1))));
  let out = { ...m };
  const list = Array.isArray(m.ranks) ? m.ranks : [];
  for (let k = 1; k < r; k++) if (list[k] && typeof list[k] === 'object') out = { ...out, ...list[k] };
  out.rank = r;
  delete out.ranks;
  return out;
}

function normInflict(m) {
  const raw = m?.inflict;
  if (raw && typeof raw === 'object') {
    return { status: STATUSES.includes(raw.status) ? raw.status : null, chance: raw.chance === undefined ? 1 : clamp01(raw.chance) };
  }
  return { status: STATUSES.includes(raw) ? raw : null, chance: m?.inflictChance === undefined ? 1 : clamp01(m.inflictChance) };
}

function normLink(l) {
  if (!l || typeof l !== 'object' || l.after == null || l.after === '') return null;
  const raw = String(l.after);
  const canon = canonicalType(raw);
  const after = raw === raw.toUpperCase() && TYPES.includes(canon) ? canon : raw;
  const bo = l.bonus && typeof l.bonus === 'object' ? l.bonus : {};
  const inf = typeof bo.inflict === 'object' && bo.inflict ? bo.inflict.status : bo.inflict;
  return {
    after,
    bonus: {
      power: Math.max(0, Math.min(2, num(bo.power))),
      cost: Math.min(0, Math.max(-MAX_COST, Math.round(num(bo.cost)))),
      hits: Math.max(0, Math.min(MAX_HITS - 1, Math.round(num(bo.hits)))),
      inflict: STATUSES.includes(inf) ? inf : null,
      reveal: bo.reveal === 'all' ? 99 : Math.max(0, Math.round(num(bo.reveal))),
      crit: Math.max(0, Math.min(0.9, num(bo.crit))),
      refund: Math.max(0, Math.min(MO_MAX, Math.round(num(bo.refund)))),
    },
  };
}

/** Sanitise one move (player or foe) into the full contract shape. */
export function normalizeMove(raw, i = 0) {
  // a technique that knows its rank (or its career uses) is merged at that rank first
  const m = raw && Array.isArray(raw.ranks) ? atRank(raw, raw.rank ?? rankOf(raw.uses)) : raw;
  // effect / effects, or the contract's boolean flags (pierce: true, guard: true, …)
  const list = [...(Array.isArray(m?.effects) ? m.effects : []), m?.effect, ...EFFECTS.filter((e) => m?.[e] === true)].filter((e) => EFFECTS.includes(e));
  const effects = [...new Set(list)];
  const range = Array.isArray(m?.powerRange) && m.powerRange.length === 2
    ? [Math.max(0, num(m.powerRange[0])), Math.max(0, num(m.powerRange[1]))].sort((a, b) => a - b) : null;
  const regen = m?.regen && num(m.regen.hp) > 0 ? { hp: Math.round(num(m.regen.hp)), turns: Math.max(1, Math.round(num(m.regen.turns, 3))) } : null;
  const inf = normInflict(m);
  const weight = WEIGHTS.includes(upper(m?.weight, '')) ? upper(m.weight, '') : null;
  return {
    id: String(m?.id ?? `move${i}`),
    label: upper(m?.label ?? m?.name, 'STRUGGLE'),
    type: canonicalType(m?.type),
    power: Math.max(0, Math.round(num(m?.power))),
    heal: Math.max(0, Math.round(num(m?.heal))),
    healFull: !!m?.healFull,
    hits: Math.min(MAX_HITS, Math.max(1, Math.floor(num(m?.hits, 1)))),
    crit: critBonus(m?.crit),
    effect: effects[0] || null,
    effects,
    chance: m?.chance === undefined ? 1 : Math.max(0, Math.min(1, num(m.chance, 1))),
    synergy: !!m?.synergy,
    pp: Number.isInteger(m?.pp) && m.pp > 0 ? m.pp : null,
    priority: !!m?.priority || !!m?.interrupt,
    counter: Math.max(0, Math.min(1, num(m?.counter))),
    escalate: Math.max(0, num(m?.escalate)),
    powerRange: range,
    fixed: num(m?.fixed) > 0 ? Math.round(num(m.fixed)) : 0,
    drain: Math.max(0, Math.min(1, num(m?.drain))),
    desperation: !!m?.desperation,
    regen,
    recharge: !!m?.recharge,
    cleanse: !!m?.cleanse,
    ramp: Math.max(0, num(m?.ramp)),
    inflict: inf.status,
    inflictChance: inf.chance,
    steal: m?.steal === 'boost' ? 'boost' : null,
    strip: m?.strip === 'boost' || m?.strip === 'guard' ? m.strip : null,
    copied: !!m?.copied,
    veil: Math.max(0, Math.min(4, Math.round(num(m?.veil)))),
    // ── v2 ──
    cost: clampInt(m?.cost, 0, MAX_COST),
    cooldown: clampInt(m?.cooldown, 0, MAX_COOLDOWN),
    link: normLink(m?.link),
    rank: Math.max(1, Math.min(3, Math.floor(num(m?.rank, 1)))),
    reveal: m?.reveal === 'all' ? 99 : clampInt(m?.reveal, 0, 9),
    interrupt: !!m?.interrupt,
    mark: !!m?.mark,
    resetCooldowns: !!m?.resetCooldowns,
    repeatLast: !!m?.repeatLast,
    oncePerDuel: !!m?.oncePerDuel,
    snack: !!m?.snack,
    weight,
    desc: m?.desc ? String(m.desc) : '',
    line: m?.line ?? null,
  };
}

const isAttack = (m) => m.power > 0 || m.fixed > 0 || !!m.powerRange;
const isHealMove = (m) => m.heal > 0 || m.healFull || !!m.regen;
const hasGuard = (m) => m.effects.includes('guard');

/**
 * The intent tag a foe move shows (spec move `weight` overrides): HEAL, GUARD
 * (guard / veil), CHARGE (a boost wind-up, or the clock's strike at plan
 * time), HEX (a status / dazzle / strip with little behind it), HEAVY (a big
 * hit: power × hits ≥ HEAVY_AT, or near the top of its moveset), else LIGHT.
 */
export function weightOf(move, moves = []) {
  const m = move?.effects ? move : normalizeMove(move);
  if (m.weight) return m.weight;
  if (isHealMove(m) && !isAttack(m)) return 'HEAL';
  if (!isAttack(m)) {
    if (hasGuard(m) || m.veil) return 'GUARD';
    if (m.effects.includes('boost') && !m.inflict && !m.steal && !m.strip) return 'CHARGE';
    return 'HEX';
  }
  const total = (m.fixed || (m.powerRange ? (m.powerRange[0] + m.powerRange[1]) / 2 : m.power)) * m.hits;
  const hex = !!(m.inflict || m.strip || m.steal || m.effects.includes('dazzle'));
  if (m.recharge) return 'HEAVY';
  if (hex && total < 18) return 'HEX';
  let top = 0;
  for (const x of moves || []) {
    const n = x?.effects ? x : normalizeMove(x);
    if (isAttack(n)) top = Math.max(top, (n.fixed || (n.powerRange ? (n.powerRange[0] + n.powerRange[1]) / 2 : n.power)) * n.hits);
  }
  if (total >= HEAVY_AT || (top > 0 && total >= 16 && total >= top * 0.85)) return 'HEAVY';
  return 'LIGHT';
}

/** Type multiplier of `m` against `them`, honouring a foe's weakTo (spec.weakTo / a beat's then). */
function typeMulVs(b, m, them) {
  const base = typeMultiplier(m.type, them.type, { year: b.year });
  return them.weakTo?.includes(m.type) ? Math.max(base, STRONG_MUL) : base;
}
/** spec.favour: this player move is boosted right now. */
const favoured = (b, who, m) => who === 'player' && !!b.favour && b.favour.ids.includes(m.id);

/** MIRAGE VEIL: does the decoy take this attack? (camera / GEAR moves see through it) */
export const veilBlocks = (move) => canonicalType(move?.type) !== 'GEAR';

// ── Level scaling ──
export function scaleFoe(spec, playerLevel) {
  if (!spec || !spec.scale) return spec;
  const base = Math.max(1, Math.floor(num(spec.level, 1)));
  const lo = num(spec.scale.min, base), hi = num(spec.scale.max, base + 10);
  const want = Math.floor(num(playerLevel, base)) + num(spec.scale.offset, 0);
  const level = Math.max(1, Math.max(lo, Math.min(hi, want)));
  const maxHp = Math.round(num(spec.maxHp, 100) * (1 + 0.04 * Math.max(0, level - base)));
  return { ...spec, level, maxHp };
}

/** After three losses to the same foe: a gentler attempt. */
export function easierFoe(spec) {
  if (!spec) return spec;
  return {
    ...spec,
    level: Math.max(1, Math.floor(num(spec.level, 1)) - 3),
    maxHp: Math.max(20, Math.round(num(spec.maxHp, 100) * 0.75)),
    easier: true,
  };
}

// ── Scripted hooks ──
const HOOKS = new Map();
export function registerBattleHook(id, hooks) {
  if (typeof id !== 'string' || !id || !hooks || typeof hooks !== 'object') return false;
  HOOKS.set(id, hooks);
  return true;
}
export const battleHook = (id) => HOOKS.get(id) || null;

function makeSide(who, o) {
  const max = Math.max(1, Math.round(num(o.maxHp, 100)));
  const moves = o.moves.map(normalizeMove);
  return {
    who,
    name: upper(o.name, who === 'player' ? 'YOUSSEF' : 'RIVAL'),
    level: Math.max(1, Math.floor(num(o.level, 1))),
    hp: Math.max(1, Math.min(max, Math.round(num(o.hp, max)))),
    max,
    type: o.type ? canonicalType(o.type) : null,
    moves,
    pp: moves.map((m) => (m.pp ? m.pp : null)),
    passive: o.passive || null,
    boost: false, guard: false, counter: 0, dazed: false, veil: 0, veilOnce: false,
    boostAge: 0, guardAge: 0,
    status: { delayed: 0, jetlag: 0, redtape: 0 },
    queued: null, lastMove: -1, recharge: false, regen: null,
    uses: {},
    blockTypes: Array.isArray(o.blockTypes) ? o.blockTypes.map(canonicalType) : [],
    traits: new Set(Array.isArray(o.traits) || o.traits instanceof Set ? o.traits : []),
    scarUsed: false, lucidUsed: false,
    // v2 (the player's side uses these; a foe's stay at rest)
    mo: 0, cool: moves.map(() => 0), spent: new Set(), lastTech: null, nowTech: null,
    breath: false, mark: false, weakTurn: false,
  };
}

export const SCAR_FLOOR = 0.25;
// SCAR TISSUE: the repaired tendon holds once per battle (Phase 4b)
function scarHold(target, d, events, who) {
  if (who !== 'player' || !target.traits?.has('scar_tissue') || target.scarUsed) return d;
  const floor = Math.ceil(target.max * SCAR_FLOOR);
  if (target.hp <= floor || target.hp - d >= floor) return d;
  target.scarUsed = true;
  events.push({ kind: 'trait', who: 'player', trait: 'scar_tissue', hp: floor });
  return target.hp - floor;
}

/**
 * A foe built from the player's own carry-on (the Collector): the same moves,
 * same types and effects, every number scaled by `factor` (power, heal, fixed
 * damage, power range, regen, escalate, ramp). Each copy is flagged `copied`
 * (spec.copyLine narrates it when used). Full heals become half heals.
 * A copy has no cost or cooldown (foes don't keep momentum).
 */
export function copyLoadout(moves, factor = 0.5) {
  const k = Math.max(0, num(factor, 0.5));
  const sc = (v) => Math.round(num(v) * k);
  return (moves || []).filter(Boolean).map((raw, i) => {
    const m = raw.label && raw.effects ? raw : normalizeMove(raw, i);
    return {
      ...m,
      id: `copy_${m.id}`,
      power: sc(m.power), heal: m.healFull ? 50 : sc(m.heal), healFull: false, fixed: sc(m.fixed),
      escalate: sc(m.escalate), ramp: sc(m.ramp),
      powerRange: m.powerRange ? m.powerRange.map(sc) : undefined,
      regen: m.regen ? { hp: Math.max(1, sc(m.regen.hp)), turns: m.regen.turns } : null,
      cost: 0, cooldown: 0, link: null, oncePerDuel: false, repeatLast: false, resetCooldowns: false,
      copied: true,
    };
  });
}

const DEFAULT_PLAYER_MOVES = [
  { id: 'stride', label: 'QUICK STRIDE', type: 'SPEED', power: 24 },
  { id: 'flash', label: 'A7III FLASH', type: 'GEAR', power: 14, effect: 'dazzle' },
  { id: 'route', label: 'PLOT ROUTE', type: 'GRAPH', effect: 'boost' },
  { id: 'snack', label: 'TRAIL SNACK', type: 'SOUL', heal: 25 },
];
const DEFAULT_FOE_MOVES = [{ id: 'tackle', label: 'TACKLE', type: 'NORMAL', power: 16 }];

// Built-in commands
export const STRUGGLE_INDEX = -2;
export const STRUGGLE = normalizeMove({ id: 'struggle', label: 'STRUGGLE', type: 'MIXED', power: 12 });
export const CATCH_BREATH = normalizeMove({
  id: 'catch_breath', label: 'CATCH BREATH', type: 'SOUL', cost: 0,
  desc: 'Skip the attack: +3 momentum, and this round\'s hits land softer.',
});

const moveAt = (side, i) => (i === STRUGGLE_INDEX ? STRUGGLE : i === BREATH_INDEX ? CATCH_BREATH : side.moves[i]);

// ── Composure (v2) ──
/** A spec's weak list: spec.weak, else the type that beats it on the chart. */
export function weakList(spec) {
  if (Array.isArray(spec?.weak)) return [...new Set(spec.weak.map(canonicalType).filter((t) => TYPES.includes(t)))].slice(0, 4);
  const t = spec?.type ? canonicalType(spec.type) : null;
  return Object.keys(BEATS).filter((x) => BEATS[x] === t);
}
/** spec.weakWhy: { TYPE: 'why this lands' } (a Keeper's or boss's surprise). */
const whyOf = (spec) => {
  const out = {};
  if (spec?.weakWhy && typeof spec.weakWhy === 'object') for (const [t, line] of Object.entries(spec.weakWhy)) if (typeof line === 'string' && line) out[canonicalType(t)] = line;
  return out;
};
const composureOf = (spec) => (num(spec?.composure) > 0 ? clampInt(spec.composure, 1, 9) : DEFAULT_COMPOSURE);

/** A small deterministic hash (the foe AI's roll: never the battle rng). */
function hashStr(s) {
  let h = 2166136261;
  for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
}

export function createBattle({ player = {}, foe = {}, rng = Math.random, memory = {}, year = '2026' } = {}) {
  const pMoves = (Array.isArray(player.moves) && player.moves.length ? player.moves : DEFAULT_PLAYER_MOVES).filter(Boolean).slice(0, PACK_MAX);
  const p = makeSide('player', { ...player, moves: pMoves.length ? pMoves : DEFAULT_PLAYER_MOVES });
  p.lucidUsed = false;
  p.passive = player.passive && player.passive.name ? { name: upper(player.passive.name, 'TRAVELER'), desc: player.passive.desc ? String(player.passive.desc) : '', kind: player.passive.kind || null } : null;
  p.mo = clampInt(player.mo ?? MO_START, 0, MO_MAX);
  let fMoves = Array.isArray(foe.moves) && foe.moves.length ? foe.moves.filter(Boolean) : DEFAULT_FOE_MOVES;
  if (foe.copyLoadout) fMoves = copyLoadout(p.moves, num(foe.copyLoadout.factor, 0.5));
  const f = makeSide('foe', {
    name: foe.name, level: foe.level, maxHp: foe.maxHp, hp: foe.maxHp, type: foe.type, moves: fMoves,
  });
  f.title = foe.title ? upper(foe.title, '') : '';
  f.weakTo = Array.isArray(foe.weakTo) ? foe.weakTo.map(canonicalType) : null;
  f.weights = f.moves.map((m) => weightOf(m, f.moves));
  f.composure = composureOf(foe);
  f.comp = f.composure;
  f.weak = weakList(foe);
  f.weakWhy = whyOf(foe);
  f.revealed = new Set((Array.isArray(foe.revealed) ? foe.revealed : []).map(canonicalType).filter((t) => TYPES.includes(t)));
  f.flustered = 0;
  f.skip = false;
  const beat = foe.beat && num(foe.beat.at) > 0 && num(foe.beat.at) < 1 && foe.beat.move ? foe.beat : null;
  if (beat) p.scarUsed = true; // SCAR TISSUE is kept for the beat
  const hookIds = Array.isArray(foe.hooks) ? foe.hooks : foe.hooks ? [foe.hooks] : [];
  const phases = (Array.isArray(foe.phases) ? foe.phases : [])
    .filter((ph) => ph && num(ph.at) > 0 && num(ph.at) < 1)
    .slice().sort((a, b) => num(b.at) - num(a.at));
  return {
    rng: typeof rng === 'function' ? rng : Math.random,
    year: year === '2027' ? '2027' : '2026',
    memory: memory && typeof memory === 'object' ? memory : {},
    spec: foe,
    player: p, foe: f,
    turns: 0, round: 0, foeTurns: 0,
    foeHeals: 0, foeIdx: 0, lastFoe: null, foeHist: [],
    phases, phaseIdx: -1,
    hooks: hookIds.map((id) => HOOKS.get(id)).filter(Boolean),
    usage: {}, opener: null, over: null, started: false,
    cd: null, clockKey: '',
    favour: foe.favour && Array.isArray(foe.favour.ids) ? { ids: foe.favour.ids.map(String), mul: Math.max(1, num(foe.favour.mul, 1.5)) } : null,
    beat: beat ? { ...beat, move: normalizeMove(beat.move), fired: false } : null,
    // v2
    intent: null, intentNext: null, cancelled: false, foeActed: false,
    aiSeed: hashStr(`${foe.id || ''}:${foe.name || ''}`),
    breaks: 0, breaths: 0,
  };
}

function runHooks(b, name, events, extra = {}) {
  const ctx = { b, player: b.player, foe: b.foe, rng: b.rng, memory: b.memory, emit: (e) => events.push(e), ...extra };
  for (const h of b.hooks) {
    if (typeof h[name] === 'function') {
      try { h[name](ctx); } catch { /* a broken hook never breaks the battle */ }
    }
  }
  return ctx;
}

/** onStart: data hooks (rememberOpener) + registered hooks + the first intent. Call once before the first pick. */
export function startEvents(b) {
  const events = [];
  if (b.started) return events;
  b.started = true;
  const ro = b.spec.rememberOpener;
  if (ro && b.memory.opener) {
    const label = String(b.memory.openerLabel || b.memory.opener).toUpperCase().replace(/_/g, ' ');
    const tpl = typeof ro === 'object' && ro.line ? String(ro.line) : 'You opened with {move} last time. I remember.';
    events.push({ kind: 'line', who: 'foe', text: tpl.replace('{move}', label) });
  }
  runHooks(b, 'onStart', events);
  clockEvents(b, events);
  ensureIntent(b);
  emitIntent(b, events);
  return events;
}

// ── Usability ──
const linkTag = (tag, m) => {
  switch (tag) {
    case 'guard': return hasGuard(m);
    case 'heal': return isHealMove(m);
    case 'breath': return m.id === CATCH_BREATH.id;
    case 'boost': return m.effects.includes('boost');
    case 'multi': return m.hits >= 2;
    case 'hex': return !!(m.inflict || m.strip || m.steal || m.effects.includes('dazzle'));
    case 'priority': return !!m.priority;
    default: return false;
  }
};
/** Does the technique used last turn (`last`) satisfy `link.after`? */
function linkMatches(link, last) {
  if (!link || !last) return false;
  const a = link.after;
  if (TYPES.includes(a)) return last.id !== CATCH_BREATH.id && last.id !== STRUGGLE.id && last.type === a;
  if (LINK_TAGS.includes(a)) return linkTag(a, last);
  return last.id === a;
}
/** Slot i's LINK is lit: the technique used last turn matches its `after`. */
export function linkReady(b, i) {
  const m = b.player.moves[i];
  return !!m?.link && linkMatches(m.link, b.player.lastTech);
}
/** What slot i costs right now (a LINK's cost bonus taken off). */
export function effectiveCost(b, i) {
  const m = b.player.moves[i];
  if (!m) return 0;
  return Math.max(0, m.cost + (linkReady(b, i) ? m.link.bonus.cost : 0));
}
/** Turns slot i still rests (0: ready). */
export const cooldownLeft = (b, i) => Math.max(0, b.player.cool[i] || 0);
/** PENCIL LINE's target: the technique used last turn, if it can be traced. */
function repeatTarget(b) {
  const last = b.player.lastTech;
  if (!last || last.repeatLast || last.oncePerDuel || last.id === CATCH_BREATH.id || last.id === STRUGGLE.id) return -1;
  const k = b.player.moves.findIndex((m) => m.id === last.id);
  // a once-per-duel technique (HOMEWARD BOUND, WIND BACK) can't be traced twice
  return k >= 0 && b.player.moves[k].oncePerDuel ? -1 : k;
}

function blockReason(b, side, i) {
  const m = side.moves[i];
  if (!m) return 'pp';
  if (Number.isInteger(side.pp[i]) && side.pp[i] <= 0) return 'pp';
  if (side.status.redtape > 0 && side.lastMove === i) return 'redtape';
  if (side.blockTypes?.length && side.blockTypes.includes(m.type)) return 'seated';
  if (side.who !== 'player') return null;
  if (m.oncePerDuel && side.spent.has(i)) return 'spent';
  if (m.repeatLast && repeatTarget(b) < 0) return 'nothing';
  if (side.cool[i] > 0) return 'cooldown';
  if (effectiveCost(b, i) > side.mo) return 'mo';
  return null;
}

/** LUCID is held and unused. */
export function lucidReady(b) {
  const p = b.player;
  return !b.over && !!p.traits?.has('lucid') && !p.lucidUsed;
}
/**
 * LUCID (once per battle): the foe's next TWO intents are committed and shown,
 * and every weakness is revealed. → the first move (the one it makes next) | null
 */
export function lucidPeek(b) {
  if (!lucidReady(b)) return null;
  b.player.lucidUsed = true;
  ensureIntent(b);
  const it = b.intent;
  if (b.intentNext == null && it && !it.skip) {
    const k = foePlan(b, { ahead: 1, last: it.index, hist: [it.index, ...b.foeHist].slice(0, 3) });
    if (k != null && b.foe.moves[k]) b.intentNext = k;
  }
  for (const t of b.foe.weak) b.foe.revealed.add(t);
  if (beatDue(b)) return b.beat.move; // the beat goes off whatever LUCID sees
  return it && it.index != null ? b.foe.moves[it.index] || null : null;
}
/** What LUCID showed: { intents: [intent, next], weak: [types] } (null before it is used). */
export function lucidView(b) {
  if (!b.player.lucidUsed) return null;
  const f = b.foe;
  const next = b.intentNext != null && f.moves[b.intentNext]
    ? { move: f.moves[b.intentNext], index: b.intentNext, weight: weightNow(b, b.intentNext, 1) } : null;
  return { intents: [foeIntent(b), next].filter(Boolean), weak: [...f.weak] };
}

/** Why the player can't pick this turn: 'recharge' | 'queued' (a DELAYED move lands) | null. */
export function playerLocked(b) {
  const s = b.player;
  if (s.recharge) return 'recharge';
  if (s.queued !== null && s.status.delayed <= 0) return 'queued';
  return null;
}

export function availableMoves(b) {
  const s = b.player;
  const locked = playerLocked(b);
  return s.moves.map((move, index) => {
    const reason = locked || blockReason(b, s, index);
    const mult = isAttack(move) ? typeMulVs(b, move, b.foe) : 1;
    // a veil up: attacks hit the decoy, camera (GEAR) attacks see through it
    const veiled = b.foe.veil > 0 && isAttack(move);
    const eff = veiled ? (veilBlocks(move) ? 'decoy' : 'sees') : isAttack(move) ? effectiveness(mult) : 'neutral';
    const lr = linkReady(b, index);
    return {
      move, index, ppLeft: s.pp[index], usable: !reason, reason, mult, eff,
      cost: effectiveCost(b, index), baseCost: move.cost,
      cooldown: move.cooldown, cooldownLeft: cooldownLeft(b, index),
      linkReady: lr, link: move.link,
      rank: move.rank, snack: move.snack,
      weak: isAttack(move) && b.foe.weak.includes(move.type) && b.foe.revealed.has(move.type),
    };
  });
}

export function battleOver(b) { return b.over; }

// ── Damage ──
function movePower(b, me, m, link) {
  let power = m.power;
  if (m.powerRange) power = Math.round(m.powerRange[0] + b.rng() * (m.powerRange[1] - m.powerRange[0]));
  if (m.escalate) power += m.escalate * (me.uses[m.id] || 0);
  if (m.ramp) power += m.ramp * b.round;
  if (m.desperation) power = Math.round(power * (1 + (1 - me.hp / me.max) * 1.5));
  if (favoured(b, me.who, m)) power = Math.round(power * b.favour.mul);
  if (link?.bonus.power) power = Math.round(power * (1 + link.bonus.power));
  return power;
}

/** Damage scales with the attacker's level (×0.915 at Lv 1 … ×1.5 at Lv 40). */
export const levelMul = (lv) => 0.9 + Math.min(40, Math.max(1, lv)) * 0.015;

/**
 * Rough average damage of `move` by `who` right now (AI + sim policy).
 * opts.link: count a lit LINK's power / hits bonus.
 */
export function expectedDamage(b, who, move, { link = false } = {}) {
  const me = b[who], them = b[who === 'player' ? 'foe' : 'player'];
  const m = move.label && move.effects ? move : normalizeMove(move);
  if (them.veil > 0 && isAttack(m) && veilBlocks(m)) return 0; // it would only hit the decoy
  if (m.fixed) return m.fixed * (link && m.link ? 1 + m.link.bonus.hits : 1) * (who === 'player' && them.flustered > 0 ? FLUSTER_MUL : 1);
  if (!isAttack(m)) return 0;
  let power = m.powerRange ? (m.powerRange[0] + m.powerRange[1]) / 2 : m.power;
  if (m.escalate) power += m.escalate * (me.uses[m.id] || 0);
  if (m.ramp) power += m.ramp * Math.max(1, b.round + 1);
  if (m.desperation) power *= 1 + (1 - me.hp / me.max) * 1.5;
  if (favoured(b, who, m)) power *= b.favour.mul;
  let hits = m.hits;
  if (link && m.link) { power *= 1 + m.link.bonus.power; hits = Math.min(MAX_HITS, hits + m.link.bonus.hits); }
  let mul = typeMulVs(b, m, them);
  if (me.boost) mul *= BOOST_MUL;
  if (me.status.jetlag > 0) mul *= JETLAG_MUL;
  if (m.effects.includes('pierce')) mul *= PIERCE_MUL;
  else if (them.guard) mul *= GUARD_MUL;
  if (who === 'player' && them.flustered > 0) mul *= FLUSTER_MUL;
  if (who === 'foe' && them.breath) mul *= BREATH_MUL;
  return power * hits * levelMul(me.level) * mul;
}

// ── Momentum ──
function gainMo(b, n, reason, events, extra = {}) {
  const p = b.player;
  const before = p.mo;
  p.mo = Math.max(0, Math.min(MO_MAX, p.mo + n));
  events.push({ kind: 'momentum', who: 'player', value: p.mo, delta: p.mo - before, reason, ...extra });
}

/** A pick is paid when it is made (a DELAYED pick is paid when it queues): PP, momentum, cooldown, once-per-duel. */
function pay(b, who, i, events) {
  const me = b[who];
  const m = moveAt(me, i);
  if (!m || i < 0) return;
  if (Number.isInteger(me.pp[i])) me.pp[i]--;
  if (who !== 'player') return;
  const cost = effectiveCost(b, i);
  if (cost > 0) {
    me.mo = Math.max(0, me.mo - cost);
    events.push({ kind: 'momentum', who, value: me.mo, delta: -cost, reason: 'spend', move: m });
  }
  if (m.cooldown > 0) {
    me.cool[i] = m.cooldown + 1; // this round's tick brings it to `cooldown`
    events.push({ kind: 'cooldown', who, tech: m, index: i, left: m.cooldown });
  }
  if (m.oncePerDuel) me.spent.add(i);
}

// ── Composure ──
function reveal(b, type, by, events) {
  const f = b.foe;
  if (!f.weak.includes(type) || f.revealed.has(type)) return false;
  f.revealed.add(type);
  events.push({ kind: 'reveal', who: 'foe', type, by, why: f.weakWhy[type] || null });
  return true;
}
/** SCOUT: show up to n hidden weaknesses (in list order). */
function scout(b, n, events) {
  let k = 0;
  for (const t of b.foe.weak) {
    if (k >= n) break;
    if (reveal(b, t, 'scout', events)) k++;
  }
  return k;
}
/** One player hit landed on the foe: weakness bookkeeping. */
function weakHit(b, type, events, forced, alive = true) {
  const f = b.foe, p = b.player;
  const isWeak = f.weak.includes(type);
  if (!isWeak && !forced) return false;
  if (isWeak) reveal(b, type, 'hit', events);
  if (!p.weakTurn) { p.weakTurn = true; gainMo(b, MO_WEAK, 'weak', events, { type }); }
  if (!alive || f.flustered > 0 || f.comp <= 0) return true;
  f.comp--;
  events.push({ kind: 'composure', who: 'foe', value: f.comp, max: f.composure, delta: -1, type });
  if (f.comp <= 0) breakFoe(b, events);
  return true;
}
function breakFoe(b, events) {
  const f = b.foe;
  f.flustered = FLUSTER_ROUNDS;
  f.skip = true; // its next action is lost (this round's, or the next if it already acted)
  if (!b.foeActed && b.intent && b.intent.index != null && isHealMove(f.moves[b.intent.index] || {}) && b.foeHeals > 0) b.foeHeals--;
  b.breaks++;
  events.push({ kind: 'break', who: 'foe', foe: f.name, composure: f.composure, turns: FLUSTER_ROUNDS });
  events.push({ kind: 'status', who: 'foe', status: 'flustered', on: true, turns: FLUSTER_ROUNDS });
}
/** A phase (or a beat's then) may bring a new weak list / composure: the pips refill. */
function newForm(b, ph) {
  const f = b.foe;
  if (!ph || !(Array.isArray(ph.weak) || num(ph.composure) > 0)) return;
  if (Array.isArray(ph.weak)) { f.weak = weakList(ph); f.weakWhy = { ...f.weakWhy, ...whyOf(ph) }; }
  if (num(ph.composure) > 0) f.composure = composureOf(ph);
  if (f.flustered <= 0) f.comp = f.composure;
}

// ── Intent ──
/** The foe's committed action this round (or the next, between rounds). */
export function foeIntent(b) {
  const it = b.intent;
  if (!it) return null;
  const m = it.index != null ? b.foe.moves[it.index] || null : null;
  return { ...it, move: m, label: m?.label || '', type: m?.type || null };
}
/** The weight a foe move shows when committed `ahead` rounds from now (the clock's strike is a CHARGE). */
function weightNow(b, k, ahead = 0) {
  const f = b.foe;
  const m = f.moves[k];
  if (!m) return null;
  const c = clockAt(b, ahead);
  if (c && c.left === 1 && isAttack(m) && (m.id === c.move || m.label === upper(c.move, ''))) return 'CHARGE';
  const w = f.weights[k] || weightOf(m, f.moves);
  // a move that grows (ramp / escalate) shows HEAVY once it hits like one
  if (w === 'LIGHT' && (m.ramp || m.escalate) && expectedDamage(b, 'foe', m) >= b.player.max * 0.3) return 'HEAVY';
  return w;
}
function ensureIntent(b) {
  if (b.intent || b.over) return;
  const f = b.foe;
  if (f.skip) { b.intent = { index: null, id: null, weight: null, skip: true, reason: 'flustered' }; return; }
  if (f.recharge) { b.intent = { index: null, id: null, weight: null, skip: true, reason: 'recharge' }; return; }
  if (f.queued !== null) {
    b.intent = { index: f.queued, id: f.moves[f.queued]?.id ?? null, weight: weightNow(b, f.queued), queued: true };
    return;
  }
  let k = null;
  const nx = b.intentNext;
  b.intentNext = null;
  if (nx != null && f.moves[nx] && !blockReason(b, f, nx)) {
    k = nx;
    if (isHealMove(f.moves[k])) b.foeHeals++;
  } else k = chooseFoeMove(b);
  b.intent = { index: k, id: f.moves[k]?.id ?? null, weight: weightNow(b, k) };
}
function emitIntent(b, events) {
  const it = foeIntent(b);
  if (!it) return;
  const c = countdownLeft(b);
  const next = b.intentNext != null && b.foe.moves[b.intentNext]
    ? { move: b.foe.moves[b.intentNext], index: b.intentNext, weight: weightNow(b, b.intentNext, 1) } : null;
  events.push({ kind: 'intent', who: 'foe', ...it, ...(c ? { clock: c } : {}), ...(next ? { next } : {}) });
}
/** An interrupt lands before the foe acts: a LIGHT or HEX intent is cancelled. */
function tryInterrupt(b, events) {
  const it = b.intent;
  const ok = !b.foeActed && !!it && it.index != null && INTERRUPTIBLE.includes(it.weight) && !beatDue(b) && !b.foe.skip;
  if (ok) {
    b.cancelled = true;
    if (isHealMove(b.foe.moves[it.index] || {}) && b.foeHeals > 0) b.foeHeals--;
  }
  events.push({ kind: 'effect', who: 'player', target: 'foe', effect: 'interrupt', failed: !ok, cancelled: ok ? b.foe.moves[it.index] || null : null, weight: it?.weight || null });
}

// ── One action ──
function act(b, who, i, events, how = null) {
  const me = b[who];
  const foeKey = who === 'player' ? 'foe' : 'player';
  const them = b[foeKey];
  const m = moveAt(me, i);
  if (!m) return;
  const isP = who === 'player';
  if (i === BREATH_INDEX) {
    me.lastMove = i;
    events.push({ kind: 'use', who, move: m, index: i });
    me.breath = true;
    me.nowTech = m;
    b.breaths++;
    events.push({ kind: 'effect', who, target: who, effect: 'breath', mul: BREATH_MUL });
    gainMo(b, BREATH_MO, 'breath', events);
    return;
  }
  const link = isP && i >= 0 && how !== 'repeat' && m.link && linkMatches(m.link, me.lastTech) ? m.link : null;
  me.lastMove = i;
  events.push({ kind: 'use', who, move: m, index: i, ...(how ? { [how]: true } : {}) });
  if (link) events.push({ kind: 'link', who, tech: m, index: i, after: link.after, bonus: link.bonus });
  if (isP) me.nowTech = m;
  // A copied move (spec.copyLoadout): the narrator says why it lands so softly
  // (spec.copyLine, at most spec.copyLineTimes times, default 2)
  if (m.copied && b.spec.copyLine) {
    b.copyLines = (b.copyLines || 0) + 1;
    if (b.copyLines <= num(b.spec.copyLineTimes, 2)) events.push({ kind: 'line', who: 'narrator', text: String(b.spec.copyLine) });
  }

  if (isP) {
    b.usage[m.type] = (b.usage[m.type] || 0) + 1;
    if (!b.opener) b.opener = m.id;
  }

  // PENCIL LINE: the technique used last turn goes again, free (its own cost, cooldown and PP untouched)
  if (m.repeatLast) {
    me.uses[m.id] = (me.uses[m.id] || 0) + 1;
    const k = isP ? repeatTarget(b) : -1;
    events.push({ kind: 'effect', who, target: who, effect: 'repeat', failed: k < 0, move: k >= 0 ? me.moves[k] : null });
    if (k >= 0) act(b, who, k, events, 'repeat');
    return;
  }

  if (m.interrupt && isP) tryInterrupt(b, events);

  if (isAttack(m)) {
    if (me.dazed) {
      me.dazed = false;
      events.push({ kind: 'status', who, status: 'dazed', on: false });
      if (b.rng() < (isP ? ME_DAZE_MISS : FOE_DAZE_MISS)) {
        events.push({ kind: 'miss', who, move: m, reason: 'dazzled' });
        me.uses[m.id] = (me.uses[m.id] || 0) + 1;
        if (m.recharge) me.recharge = true;
        return;
      }
    }
    if (them.veil > 0) {
      if (veilBlocks(m)) {
        events.push({ kind: 'miss', who, move: m, reason: 'decoy' });
        me.uses[m.id] = (me.uses[m.id] || 0) + 1;
        if (m.recharge) me.recharge = true;
        // Youssef's own veil (FALSE LIGHT) fools one attack, then it is gone
        if (them.veilOnce) { them.veil = 0; them.veilOnce = false; events.push({ kind: 'status', who: foeKey, status: 'veil', on: false, spent: true }); }
        return;
      }
      them.veil = 0; them.veilOnce = false; // a camera move sees which shadow is real
      events.push({ kind: 'status', who: foeKey, status: 'veil', on: false, seen: true });
    }
    const typeMul = typeMulVs(b, m, them);
    let mul = typeMul;
    if (me.boost) { mul *= BOOST_MUL; me.boost = false; events.push({ kind: 'status', who, status: 'boost', on: false }); }
    if (isP && me.passive?.kind === 'wave_boost' && m.type === 'WAVE') mul *= PASSIVE_MUL;
    if (me.status.jetlag > 0) mul *= JETLAG_MUL;
    const pierce = m.effects.includes('pierce');
    if (pierce) mul *= PIERCE_MUL;
    let guarded = false, counter = 0;
    if (them.guard) {
      them.guard = false;
      events.push({ kind: 'status', who: foeKey, status: 'guard', on: false, pierced: pierce });
      if (!pierce) { mul *= GUARD_MUL; guarded = true; counter = them.counter; }
      them.counter = 0;
    }
    if (!isP && them.breath) mul *= BREATH_MUL;
    const critP = BASE_CRIT + m.crit + (isP && me.passive?.kind === 'crit_boost' ? PASSIVE_CRIT : 0) + (link ? link.bonus.crit : 0);
    const power = movePower(b, me, m, link);
    const hits = Math.min(MAX_HITS, m.hits + (link ? link.bonus.hits : 0));
    const minD = isP ? MIN_DMG_ME : MIN_DMG_FOE;
    let total = 0, blocked = 0;
    for (let k = 0; k < hits && them.hp > 0; k++) {
      const marked = isP && me.mark;
      if (marked) me.mark = false;
      const crit = !m.fixed && (marked || b.rng() < critP);
      const fl = isP && them.flustered > 0;
      let d;
      if (m.fixed) d = Math.round(m.fixed * (fl ? FLUSTER_MUL : 1));
      else {
        const raw = power * levelMul(me.level) * mul * (fl ? FLUSTER_MUL : 1) * (crit ? CRIT_MUL : 1) * (0.9 + b.rng() * 0.2);
        d = Math.max(minD, Math.round(raw));
        if (guarded) blocked += Math.round(raw / GUARD_MUL) - Math.round(raw);
      }
      d = scarHold(them, d, events, foeKey);
      d = beatFloor(b, them, d);
      them.hp = Math.max(0, them.hp - d);
      total += d;
      const weak = isP && b.foe.weak.includes(m.type);
      events.push({ kind: 'hit', who, target: foeKey, move: m, damage: d, hp: them.hp, max: them.max, crit, mult: typeMul, eff: effectiveness(typeMul), hitNo: k + 1, hits, guarded, ...(weak || marked ? { weak: true } : {}), ...(fl ? { flustered: true } : {}) });
      if (isP) weakHit(b, m.type, events, marked, them.hp > 0);
    }
    me.uses[m.id] = (me.uses[m.id] || 0) + 1;
    if (m.recharge) me.recharge = true;
    // a guarded hit landed on Youssef: he read it right
    if (!isP && guarded && them.hp > 0) gainMo(b, MO_GUARD, 'guard', events, { perfect: b.intent?.weight === 'HEAVY' || b.intent?.weight === 'CHARGE' });
    // RAMPART-style counter: half of what the guard soaked comes back
    if (counter > 0 && blocked > 0 && me.hp > 0 && them.hp > 0) {
      const back = beatFloor(b, me, Math.max(1, Math.round(blocked * counter)));
      me.hp = Math.max(0, me.hp - back);
      events.push({ kind: 'hit', who: foeKey, target: who, move: null, damage: back, hp: me.hp, max: me.max, crit: false, mult: 1, eff: 'neutral', hitNo: 1, hits: 1, counter: true });
    }
    if (m.drain > 0 && total > 0 && me.hp > 0) {
      const to = Math.min(me.max, me.hp + Math.round(total * m.drain));
      const gained = to - me.hp;
      me.hp = to;
      events.push({ kind: 'heal', who, amount: gained, hp: me.hp, max: me.max, source: 'drain' });
    }
    if (them.hp <= 0 || me.hp <= 0) return;
  } else {
    me.uses[m.id] = (me.uses[m.id] || 0) + 1;
    if (m.recharge) me.recharge = true;
  }

  // ── Secondary effects ──
  if (m.cleanse) {
    const had = me.dazed || me.status.delayed > 0 || me.status.jetlag > 0 || me.status.redtape > 0;
    if (me.dazed) { me.dazed = false; events.push({ kind: 'status', who, status: 'dazed', on: false }); }
    for (const s of ['delayed', 'jetlag', 'redtape']) if (me.status[s] > 0) { me.status[s] = 0; events.push({ kind: 'status', who, status: s, on: false }); }
    events.push({ kind: 'effect', who, target: who, effect: 'cleanse', had });
  }
  if (m.healFull || m.heal > 0) {
    const to = m.healFull ? me.max : Math.min(me.max, me.hp + Math.round(m.heal * (favoured(b, who, m) ? b.favour.mul : 1)));
    const gained = to - me.hp;
    me.hp = to;
    events.push({ kind: 'heal', who, amount: gained, hp: me.hp, max: me.max, source: 'move', move: m });
  }
  if (m.veil) {
    me.veil = m.veil;
    me.veilOnce = isP;
    events.push({ kind: 'effect', who, target: who, effect: 'veil', turns: m.veil });
  }
  if (m.regen) {
    me.regen = { ...m.regen, hp: Math.round(m.regen.hp * (favoured(b, who, m) ? b.favour.mul : 1)) };
    events.push({ kind: 'status', who, status: 'regen', on: true, turns: m.regen.turns });
  }
  if (m.strip === 'boost' && them.boost) {
    them.boost = false;
    events.push({ kind: 'status', who: foeKey, status: 'boost', on: false, stripped: true });
  }
  if (m.strip === 'guard' && them.guard) {
    them.guard = false; them.counter = 0;
    events.push({ kind: 'status', who: foeKey, status: 'guard', on: false, stripped: true });
  }
  if (m.steal === 'boost' && them.boost) {
    them.boost = false;
    events.push({ kind: 'status', who: foeKey, status: 'boost', on: false });
    me.boost = true; me.boostAge = 0;
    events.push({ kind: 'effect', who, target: who, effect: 'boost', stolen: true });
  }
  const lucky = m.chance >= 1 || b.rng() < m.chance;
  for (const e of m.effects) {
    if (e === 'pierce') continue;
    if (e === 'dazzle' && !lucky) continue;
    if (e === 'boost') { me.boost = true; me.boostAge = 0; events.push({ kind: 'effect', who, target: who, effect: 'boost' }); }
    else if (e === 'guard') { me.guard = true; me.guardAge = 0; me.counter = m.counter; events.push({ kind: 'effect', who, target: who, effect: 'guard', counter: m.counter }); }
    else if (e === 'dazzle') { them.dazed = true; events.push({ kind: 'effect', who, target: foeKey, effect: 'dazzle' }); }
  }
  if (m.inflict && (m.inflictChance >= 1 || b.rng() < m.inflictChance)) inflict(them, m.inflict, events, who, foeKey);
  if (link?.bonus.inflict && them.status[link.bonus.inflict] <= 0) inflict(them, link.bonus.inflict, events, who, foeKey);
  if (isP) {
    const n = m.reveal + (link ? link.bonus.reveal : 0);
    if (n > 0) scout(b, n, events);
    if (m.mark) { me.mark = true; events.push({ kind: 'effect', who, target: foeKey, effect: 'mark' }); }
    if (m.resetCooldowns) {
      events.push({ kind: 'effect', who, target: who, effect: 'reset' });
      me.cool.forEach((c, k) => { if (c > 0) { me.cool[k] = 0; events.push({ kind: 'cooldown', who, tech: me.moves[k], index: k, left: 0 }); } });
    }
    if (link?.bonus.refund) gainMo(b, link.bonus.refund, 'refund', events, { move: m });
  }
}

function inflict(them, status, events, by, target) {
  const turns = STATUS_TURNS[status];
  them.status[status] = turns;
  events.push({ kind: 'status', who: target, status, on: true, turns, by });
}

/** One side's turn, honouring recharge and DELAYED. */
function takeTurn(b, who, i, events) {
  const me = b[who];
  if (me.recharge) {
    me.recharge = false;
    events.push({ kind: 'rest', who });
    return;
  }
  if (me.status.delayed > 0) {
    const landing = me.queued;
    me.queued = i;
    events.push({ kind: 'queued', who, move: moveAt(me, i) });
    pay(b, who, i, events); // the queued pick is spent now…
    if (landing !== null) act(b, who, landing, events, 'landed');
    return;
  }
  if (me.queued !== null) {
    // DELAYED wore off: the queued move lands and takes this turn
    const landing = me.queued;
    me.queued = null;
    act(b, who, landing, events, 'landed');
    return;
  }
  pay(b, who, i, events);
  act(b, who, i, events);
}

// ── The scripted beat (spec.beat) ──
/** Until the beat has gone off, the foe can't be taken below `at` of its HP. */
function beatFloor(b, target, d) {
  if (!b.beat || b.beat.fired || target.who !== 'foe') return d;
  const floor = Math.max(1, Math.floor(num(b.beat.at) * target.max));
  return Math.max(0, Math.min(d, target.hp - floor));
}
/** The beat is due: the foe is at or below its threshold and hasn't struck. */
export const beatDue = (b) => !!b.beat && !b.beat.fired && b.foe.hp <= num(b.beat.at) * b.foe.max;
/** Where the beat leaves Youssef: a quarter of his HP, or a sliver under where he is if already lower. */
export function beatStop(hp, max) {
  const floor = Math.ceil(max * SCAR_FLOOR);
  if (hp > floor) return floor;
  return Math.max(1, hp - Math.max(1, Math.round(max * 0.03)));
}
function setMoves(b, list) {
  const f = b.foe;
  // a DELAYED foe's queued pick indexes the old list: it follows its move by
  // id into the new one, or is dropped (the way a committed intent is)
  const queuedId = f.queued != null ? f.moves[f.queued]?.id ?? null : null;
  f.moves = list.map(normalizeMove);
  if (f.queued != null) { const k = queuedId ? f.moves.findIndex((m) => m.id === queuedId) : -1; f.queued = k >= 0 ? k : null; }
  f.pp = f.moves.map((m) => (m.pp ? m.pp : null));
  f.weights = f.moves.map((m) => weightOf(m, f.moves));
  f.lastMove = -1; b.foeIdx = 0; b.lastFoe = null; b.foeHist = [];
  b.intentNext = null;
}
function fireBeat(b, events) {
  const bt = b.beat, p = b.player, f = b.foe;
  bt.fired = true;
  f.recharge = false; f.queued = null; f.dazed = false; f.skip = false;
  events.push({ kind: 'use', who: 'foe', move: bt.move, index: -1, beat: true });
  const from = p.hp;
  const stop = beatStop(p.hp, p.max);
  p.hp = stop;
  events.push({ kind: 'snap', who: 'foe', move: bt.move, from, to: Math.min(from, Math.round(p.max * 0.15)), stop, max: p.max });
  for (const t of [].concat(bt.lines || [])) events.push({ kind: 'line', who: 'narrator', text: String(t) });
  p.scarUsed = true;
  events.push({ kind: 'trait', who: 'player', trait: 'scar_tissue', hp: stop, line: bt.held ? String(bt.held) : '' });
  const th = bt.then || {};
  if (th.name) f.name = upper(th.name, f.name);
  if (th.type) f.type = canonicalType(th.type);
  if (Array.isArray(th.moves) && th.moves.length) setMoves(b, th.moves);
  if ('weakTo' in th) f.weakTo = Array.isArray(th.weakTo) ? th.weakTo.map(canonicalType) : null;
  newForm(b, th);
  // the strike cost the foe too: its HP falls to this share of max (never rises)
  if (num(th.foeHp) > 0 && num(th.foeHp) < 1) f.hp = Math.min(f.hp, Math.max(1, Math.round(num(th.foeHp) * f.max)));
  if ('favour' in th) b.favour = th.favour && Array.isArray(th.favour.ids) ? { ids: th.favour.ids.map(String), mul: Math.max(1, num(th.favour.mul, 1.5)) } : null;
  if (th.countdown === null) b.cd = { spec: null, base: b.foeTurns };
  else if (th.countdown && th.countdown.move) b.cd = { spec: th.countdown, base: b.foeTurns };
  events.push({ kind: 'phase', index: b.phases.length, name: f.name, type: f.type, line: th.line ? String(th.line) : '', hp: f.hp, max: f.max, beat: true });
  runHooks(b, 'onPhase', events, { phase: th, index: b.phases.length, beat: true });
}

function checkFaint(b, events) {
  if (b.over) return true;
  if (b.foe.hp <= 0) { events.push({ kind: 'faint', who: 'foe' }); b.over = 'won'; runHooks(b, 'onEnd', events, { outcome: 'won' }); return true; }
  if (b.player.hp <= 0) { events.push({ kind: 'faint', who: 'player' }); b.over = 'lost'; runHooks(b, 'onEnd', events, { outcome: 'lost' }); return true; }
  return false;
}

function checkPhase(b, events) {
  const f = b.foe;
  for (let k = b.phaseIdx + 1; k < b.phases.length; k++) {
    const ph = b.phases[k];
    if (f.hp <= 0 || f.hp > num(ph.at) * f.max) break;
    b.phaseIdx = k;
    if (ph.name) f.name = upper(ph.name, f.name);
    if (ph.type) f.type = canonicalType(ph.type);
    if (Array.isArray(ph.moves) && ph.moves.length) setMoves(b, ph.moves);
    newForm(b, ph);
    if (ph.heal) {
      const to = ph.heal === true ? f.max : Math.min(f.max, f.hp + Math.round(num(ph.heal)));
      const gained = to - f.hp;
      f.hp = to;
      if (gained > 0) events.push({ kind: 'heal', who: 'foe', amount: gained, hp: f.hp, max: f.max, source: 'phase' });
    }
    if (ph.countdown === null) b.cd = { spec: null, base: b.foeTurns };
    else if (ph.countdown && ph.countdown.move) b.cd = { spec: ph.countdown, base: b.foeTurns };
    events.push({ kind: 'phase', index: k, name: f.name, type: f.type, line: ph.line ? String(ph.line) : '', hp: f.hp, max: f.max });
    const extra = Array.isArray(b.spec.phaseLines) ? b.spec.phaseLines[k] : null;
    for (const t of [].concat(extra || [])) events.push({ kind: 'line', who: 'foe', text: String(t) });
    runHooks(b, 'onPhase', events, { phase: ph, index: k });
  }
}

// ── Foe AI v2 (foePlan): weighted, seeded from the battle state ──
export function chooseFoeMove(b) {
  const i = foePlan(b);
  const m = b.foe.moves[i];
  if (m && (m.heal > 0 || m.healFull)) b.foeHeals++; // every heal counts toward FOE_MAX_HEALS
  return i;
}

/** The foe AI's roll: a hash of the battle state (deterministic, and the battle rng stays untouched). */
function aiRoll(b, salt = 0) {
  const p = b.player, f = b.foe;
  let h = (b.aiSeed ^ Math.imul(b.round + 1, 0x9e3779b1) ^ Math.imul(b.foeTurns + 7, 0x85ebca6b)
    ^ Math.imul(f.hp + 13, 0xc2b2ae35) ^ Math.imul(p.hp + 31, 0x27d4eb2f) ^ Math.imul(p.mo + 3, 0x165667b1) ^ Math.imul(salt + 5, 0x7feb352d)) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

// How recently each move went off shapes the odds (last turn ×0.2, two ago
// ×0.5, three ago ×0.8): over a fight the moveset rotates about as evenly as
// the specs were tuned for, and the situation tilts each pick.
const RECENT = [0.2, 0.5, 0.8];
function foePlan(b, { ahead = 0, last = b.lastFoe, hist = b.foeHist } = {}) {
  const f = b.foe, p = b.player;
  const ms = f.moves;
  if (!ms.length) return 0;
  // Scripted countdown: the Nth foe turn uses the countdown move. With
  // countdown.only the move is kept for the clock alone (the visible clock
  // never lies: it can't go off early as a finisher).
  const clock = clockAt(b, ahead);
  const clockMove = (m) => !!clock && (m.id === clock.move || m.label === upper(clock.move, ''));
  if (clock && clock.left === 1) {
    const k = ms.findIndex(clockMove);
    if (k >= 0) return k;
  }
  const only = !!(clock && (b.cd || { spec: b.spec.countdown }).spec?.only);
  const usable = (k) => !blockReason(b, f, k) && !(only && clockMove(ms[k])) && !(ahead && k === last && f.status.redtape > 0);
  const idx = (pred) => ms.findIndex((m, k) => usable(k) && pred(m));
  const healsLeft = b.foeHeals < FOE_MAX_HEALS;
  const pureHeal = idx((m) => isHealMove(m) && !m.power);
  if (pureHeal >= 0 && f.hp < f.max * 0.35 && healsLeft) return pureHeal;
  const est = (m) => expectedDamage(b, 'foe', m) * 0.9;
  const dmg = ms.map((m, k) => k).filter((k) => usable(k) && isAttack(ms[k]));
  const strongest = dmg.slice().sort((a, c) => est(ms[c]) - est(ms[a]))[0];
  if (strongest !== undefined && p.hp <= est(ms[strongest]) && !f.dazed) {
    // the finisher, though rarely the same move twice in a row
    if (strongest !== last) return strongest;
    const alt = dmg.find((k) => k !== last && p.hp <= est(ms[k]));
    if (alt !== undefined) return alt;
  }
  const thief = idx((m) => m.steal === 'boost' || m.strip === 'boost');
  if (thief >= 0 && p.boost && !f.dazed) return thief;
  const redundant = (m) => !isAttack(m) && (
    (hasGuard(m) && f.guard)
    || (m.effects.includes('boost') && f.boost)
    || ((m.steal === 'boost' || m.strip === 'boost') && !p.boost && !m.power)
    || (m.effects.includes('dazzle') && p.dazed)
    || (m.inflict && p.status[m.inflict] > 0)
    || (m.veil && f.veil > 0)
    || (isHealMove(m) && (f.hp >= f.max * 0.8 || !healsLeft)));
  // weigh what is left
  const top = strongest !== undefined ? Math.max(1, est(ms[strongest])) : 12;
  const scores = ms.map((m, k) => {
    if (!usable(k) || redundant(m)) return 0;
    const w = f.weights[k] || 'LIGHT';
    // even odds across the moveset (specs were tuned for a rotation), then
    // the situational nudges
    let s = top * (isAttack(m) ? 0.85 + 0.15 * Math.min(1, est(m) / top) : 0.8);
    if (w === 'HEAVY') s *= p.guard ? 0.35 : f.comp <= 1 && f.flustered === 0 ? 0.8 : 1.15;
    else if (w === 'HEX') s *= p.boost ? 2 : 1;
    else if (w === 'GUARD') s *= (p.mo >= 8 || p.boost) && !f.guard ? 1.5 : 0.7;
    else if (w === 'CHARGE') s = f.boost ? 0 : s;
    else if (w === 'HEAL') s *= f.hp < f.max * 0.6 ? 1.2 : 0.35;
    const ago = (hist || []).indexOf(k);
    if (ago >= 0) s *= RECENT[ago];
    else if (k === last) s *= RECENT[0];
    if (m.inflict === 'redtape' && p.lastTech && p.status.redtape <= 0) s *= 1.2;
    if (isAttack(m) && p.veil > 0 && veilBlocks(m)) s *= 0.15; // the decoy would take it
    return Math.max(0, s);
  });
  const sum = scores.reduce((x, y) => x + y, 0);
  if (sum > 0) {
    let r = aiRoll(b, ahead) * sum;
    for (let k = 0; k < ms.length; k++) {
      if (scores[k] <= 0) continue;
      r -= scores[k];
      if (r < 0) return k;
    }
  }
  if (strongest !== undefined) return strongest;
  const any = ms.findIndex((m, k) => usable(k) && !(isHealMove(m) && !m.power && !healsLeft));
  return any >= 0 ? any : 0;
}

// ── The countdown clock ──
// spec.countdown { move, turns, repeat?, label?, warn?, only? } (or a phase's own
// countdown, which restarts the clock from that phase; countdown: null in a
// phase stops it). The move fires on the clock's Nth foe turn; `left` counts
// the foe turns until then, 1 meaning "fires on the foe's next turn".
function clockAt(b, ahead = 0) {
  const active = b.cd || (b.spec.countdown ? { spec: b.spec.countdown, base: 0 } : null);
  const cd = active?.spec;
  if (!cd || !cd.move) return null;
  const n = Math.max(1, Math.floor(num(cd.turns, 3)));
  const k = Math.max(0, b.foeTurns + ahead - active.base);
  const left = cd.repeat ? n - (k % n) : n - k;
  if (left <= 0) return null;
  return { left, total: n, move: String(cd.move), label: cd.label ? String(cd.label) : '' };
}
export const countdownLeft = (b) => clockAt(b, 0);

function clockEvents(b, events) {
  const c = countdownLeft(b);
  const key = c ? `${c.left}/${c.total}/${c.move}` : '';
  if (key === (b.clockKey || '')) return;
  b.clockKey = key;
  events.push(c ? { kind: 'clock', ...c } : { kind: 'clock', left: 0, total: 0, move: '', label: '' });
  const cd = (b.cd || { spec: b.spec.countdown }).spec;
  if (c && c.left === 1 && cd?.warn) events.push({ kind: 'line', who: 'foe', text: String(cd.warn) });
}

/** Boost and guard fade at the end of the next round if unused. */
function expire(b, s, who, events) {
  if (s.boost) {
    if (s.boostAge >= 1) { s.boost = false; events.push({ kind: 'status', who, status: 'boost', on: false, expired: true }); }
    else s.boostAge = 1;
  }
  if (s.guard) {
    if (s.guardAge >= 1) { s.guard = false; s.counter = 0; events.push({ kind: 'status', who, status: 'guard', on: false, expired: true }); }
    else s.guardAge = 1;
  }
}

function endOfRound(b, events) {
  const p = b.player, f = b.foe;
  if (p.passive?.kind === 'regen' && p.hp < p.max && p.hp > 0) {
    const to = Math.min(p.max, p.hp + REGEN_HP);
    events.push({ kind: 'heal', who: 'player', amount: to - p.hp, hp: to, max: p.max, source: 'passive' });
    p.hp = to;
  }
  for (const who of ['player', 'foe']) {
    const s = b[who];
    if (s.regen && s.hp > 0) {
      const to = Math.min(s.max, s.hp + s.regen.hp);
      if (to > s.hp) events.push({ kind: 'heal', who, amount: to - s.hp, hp: to, max: s.max, source: 'regen' });
      s.hp = to;
      s.regen.turns--;
      if (s.regen.turns <= 0) { s.regen = null; events.push({ kind: 'status', who, status: 'regen', on: false }); }
    }
    if (s.veil > 0) {
      s.veil--;
      if (s.veil === 0) { s.veilOnce = false; events.push({ kind: 'status', who, status: 'veil', on: false }); }
    }
    for (const st of STATUSES) {
      if (s.status[st] > 0) {
        s.status[st]--;
        if (s.status[st] === 0) events.push({ kind: 'status', who, status: st, on: false });
      }
    }
    expire(b, s, who, events);
  }
  // FLUSTERED wears off at the end of the round after the break: composure refills
  if (f.flustered > 0) {
    f.flustered--;
    if (f.flustered === 0) {
      f.comp = f.composure;
      events.push({ kind: 'status', who: 'foe', status: 'flustered', on: false });
      events.push({ kind: 'composure', who: 'foe', value: f.comp, max: f.composure, delta: f.composure, refill: true });
    }
  }
  // cooldowns tick; a slot that comes back says so
  p.cool.forEach((c, k) => {
    if (c > 0) {
      p.cool[k] = c - 1;
      if (c - 1 === 0) events.push({ kind: 'cooldown', who: 'player', tech: p.moves[k], index: k, left: 0 });
    }
  });
  p.breath = false;
  p.lastTech = p.nowTech;
  p.nowTech = null;
}

/**
 * Resolve one full round. A refused pick (no PP / red tape / not enough
 * momentum / resting) returns a single 'blocked' event and is not a turn.
 * moveIndex −1 is only valid while the player must rest (recharge / a queued
 * move landing); BREATH_INDEX catches your breath.
 */
export function resolveTurn(b, moveIndex) {
  const events = [];
  if (b.over) return events;
  if (!b.started) events.push(...startEvents(b));
  const p = b.player;
  const resting = !!playerLocked(b);
  if (!resting && moveIndex !== BREATH_INDEX) {
    const reason = blockReason(b, p, moveIndex);
    if (reason) {
      const reasons = p.moves.map((_, k) => blockReason(b, p, k));
      const stuck = reasons.every(Boolean);
      if (!stuck) return [...events, { kind: 'blocked', who: 'player', move: p.moves[moveIndex] || null, index: moveIndex, reason }];
      // nobody is ever stuck: short of momentum / waiting on cooldowns → catch your breath; else STRUGGLE
      moveIndex = reasons.some((r) => !HARD_BLOCKS.includes(r)) ? BREATH_INDEX : STRUGGLE_INDEX;
    }
  }
  b.turns++;
  b.round++;
  b.foeActed = false;
  b.cancelled = false;
  p.weakTurn = false;
  runHooks(b, 'onTurnStart', events);

  const f = b.foe;
  ensureIntent(b);
  const it = b.intent;
  const playerMove = resting ? null : moveAt(p, moveIndex);
  const intentMove = it && it.index != null && !it.queued ? f.moves[it.index] : null;
  const foeFirst = !!intentMove?.priority && !(playerMove?.priority) && f.status.delayed === 0 && !f.skip;

  const foeAct = () => {
    if (b.over) return;
    b.foeActed = true;
    if (beatDue(b)) {
      fireBeat(b, events);
      b.foeTurns++;
      runHooks(b, 'afterMove', events, { who: 'foe', beat: true });
      checkFaint(b, events);
      return;
    }
    // FLUSTERED or interrupted: the committed action is lost (the clock still turns)
    if (f.skip || b.cancelled) {
      const why = f.skip ? 'flustered' : 'interrupted';
      f.skip = false;
      if (it?.queued) f.queued = null;
      events.push({ kind: 'rest', who: 'foe', reason: why });
      b.foeTurns++;
      return;
    }
    let fi = null;
    if (it && it.index != null && !it.queued) {
      fi = it.index;
      // a phase change mid-round swapped the foe's moves: the committed move still goes off if it can
      if (it.id && f.moves[fi]?.id !== it.id) { const k = f.moves.findIndex((m) => m.id === it.id); fi = k >= 0 ? k : null; }
    }
    const locked = f.recharge || (f.queued !== null && f.status.delayed <= 0);
    if (fi === null && !locked) fi = chooseFoeMove(b);
    runHooks(b, 'beforeFoeMove', events, { moveIndex: fi });
    takeTurn(b, 'foe', fi ?? 0, events);
    b.lastFoe = fi;
    if (fi !== null) { b.foeHist.unshift(fi); if (b.foeHist.length > 3) b.foeHist.length = 3; }
    b.foeTurns++;
    runHooks(b, 'afterMove', events, { who: 'foe' });
    checkPhase(b, events);
    checkFaint(b, events);
  };
  const playerAct = () => {
    if (b.over) return;
    takeTurn(b, 'player', moveIndex, events);
    runHooks(b, 'afterMove', events, { who: 'player' });
    checkPhase(b, events);
    checkFaint(b, events);
  };
  if (foeFirst) { foeAct(); playerAct(); } else { playerAct(); foeAct(); }
  if (!b.over) barks(b, events);
  if (!b.over) {
    endOfRound(b, events);
    checkFaint(b, events);
  }
  if (!b.over) {
    gainMo(b, MO_TURN, 'turn', events);
    clockEvents(b, events);
    b.intent = null;
    ensureIntent(b);
    emitIntent(b, events);
  }
  return events;
}

// Data-driven mid-battle lines (spec.barks), each said once:
//   { turn: n, text }      after round n
//   { hp: 0.5, text }      once the foe is at or below that share of HP
//   { strong: true, text } the first time Youssef lands a super-effective hit
//   { break: true, text }  the first time Youssef breaks the foe's composure
//   { who: 'foe' | 'player' } optional speaker side (default foe)
function barks(b, events) {
  const list = Array.isArray(b.spec.barks) ? b.spec.barks : null;
  if (!list) return;
  b.barked = b.barked || new Set();
  const strongHit = events.some((e) => e.kind === 'hit' && e.who === 'player' && e.eff === 'strong');
  const broke = events.some((e) => e.kind === 'break');
  list.forEach((k, i) => {
    if (!k || b.barked.has(i)) return;
    const due = (k.turn && b.round >= k.turn)
      || (k.hp && b.foe.hp <= b.foe.max * k.hp)
      || (k.strong && strongHit)
      || (k.break && broke);
    if (!due) return;
    b.barked.add(i);
    events.push({ kind: 'line', who: k.who || 'foe', text: String(k.text) });
  });
}

export function battleResult(b) {
  const uses = {};
  for (const [id, n] of Object.entries(b.player.uses)) if (id !== STRUGGLE.id && id !== CATCH_BREATH.id && n > 0) uses[id] = n;
  const foeId = notesKey(b.spec);
  return {
    outcome: b.over === 'won' ? 'won' : 'lost',
    remainingHp: b.over === 'won' ? Math.max(1, Math.round(b.player.hp)) : 0,
    turns: b.turns,
    opener: b.opener,
    typeUsage: { ...b.usage },
    beat: b.beat ? !!b.beat.fired : null,
    uses,
    revealed: b.foe.revealed.size ? { [foeId]: [...b.foe.revealed] } : {},
    breaks: b.breaks,
    breaths: b.breaths,
  };
}

/** The save key a foe's revealed weaknesses live under (a rematch shares its original's: spec.notesOf). */
export function notesKey(spec) {
  return String(spec?.notesOf || spec?.id || 'foe');
}

/** Everything the duel screen draws, in one read. */
export function battleView(b) {
  const p = b.player, f = b.foe;
  return {
    round: b.round,
    over: b.over,
    player: {
      hp: p.hp, max: p.max, mo: p.mo, moMax: MO_MAX,
      boost: p.boost, guard: p.guard, veil: p.veil, mark: p.mark, breathing: p.breath, dazed: p.dazed,
      status: { ...p.status }, lastTech: p.lastTech ? p.lastTech.id : null,
    },
    slots: availableMoves(b),
    breath: { index: BREATH_INDEX, usable: !b.over && !playerLocked(b), gain: BREATH_MO + MO_TURN, mul: BREATH_MUL },
    foe: {
      name: f.name, type: f.type, hp: f.hp, max: f.max,
      composure: f.comp, composureMax: f.composure, flustered: f.flustered,
      weak: f.weak.map((type) => ({ type, revealed: f.revealed.has(type), why: f.revealed.has(type) ? f.weakWhy[type] || null : null })),
      revealed: [...f.revealed],
      intent: foeIntent(b),
      intentNext: b.intentNext != null && f.moves[b.intentNext] ? { move: f.moves[b.intentNext], index: b.intentNext, weight: weightNow(b, b.intentNext, 1) } : null,
      guard: f.guard, boost: f.boost, veil: f.veil, status: { ...f.status },
    },
    lucid: { ready: lucidReady(b), used: !!p.lucidUsed },
  };
}

// ── Policies (the balance harness, the campaign driver, simulateBattle) ──
const usableNow = (b) => availableMoves(b).filter((a) => a.usable);
const PROBE_TYPES = ['WAVE', 'GRIT', 'GEAR', 'SPEED', 'GRAPH', 'DELAY', 'SOUL'];
/** How hard the committed intent would hit Youssef (0 for anything that isn't an attack). */
function intentThreat(b) {
  const it = foeIntent(b);
  if (beatDue(b) || !it || !it.move || it.skip) return 0;
  return expectedDamage(b, 'foe', it.move) * (it.weight === 'CHARGE' ? 1.15 : 1.05);
}
function maxThreat(b) {
  let t = 0;
  for (const m of b.foe.moves) t = Math.max(t, expectedDamage(b, 'foe', m));
  return t * 1.1;
}
/** Composure the move would take off (revealed weaknesses + the chart's arrows the player can read). */
function breakValue(b, a) {
  const f = b.foe, m = a.move;
  if (!isAttack(m) || f.flustered > 0 || f.comp <= 0) return { pips: 0, breaks: false };
  const known = f.revealed.has(m.type) || (f.weak.includes(m.type) && BEATS[m.type] === f.type);
  if (!known && !b.player.mark) return { pips: 0, breaks: false };
  const hits = Math.min(MAX_HITS, m.hits + (a.linkReady && m.link ? m.link.bonus.hits : 0));
  const pips = known ? hits : 1;
  return { pips: Math.min(pips, f.comp), breaks: pips >= f.comp };
}

/**
 * The sensible player: finishes, heals in time, guards a HEAVY / CHARGE it can
 * see coming, breaks composure with weak-type multi-hits, follows its LINKs,
 * values momentum (cheap hits while saving, signatures when they pay) and
 * catches its breath when nothing affordable is worth the turn.
 */
function sensible(b) {
  const p = b.player, f = b.foe;
  const av = usableNow(b);
  if (!av.length) return BREATH_INDEX;
  const atk = (a) => isAttack(a.move);
  const dmg = (a) => expectedDamage(b, 'player', a.move, { link: a.linkReady });
  // 1. it goes down this turn: the cheapest attack that does it
  const kills = av.filter((a) => atk(a) && dmg(a) >= f.hp && !beatFloorBlocks(b));
  if (kills.length) return kills.sort((x, y) => x.cost - y.cost || dmg(y) - dmg(x))[0].index;
  const threat = intentThreat(b);
  const heals = av.filter((a) => isHealMove(a.move) && !(a.move.power > 0 && a.move.heal < 15));
  // 2. heal before the next hit could put him down (or when low)
  // (a quiet round, when the foe heals / guards / is broken, is the time to do it)
  const healAmt = (m) => (m.healFull ? 999 : m.heal + (m.regen ? m.regen.hp * 2 : 0));
  // the smallest heal that refills most of what's missing (a slot heal before
  // the snack: the snack's PP is the scarce one); else the biggest there is
  const bestHeal = () => {
    const gap = (p.max - p.hp) * 0.7;
    const enough = heals.filter((a) => healAmt(a.move) >= gap).sort((x, y) => (x.move.snack ? 1 : 0) - (y.move.snack ? 1 : 0) || healAmt(x.move) - healAmt(y.move));
    return (enough[0] || heals.sort((x, y) => healAmt(y.move) - healAmt(x.move))[0]).index;
  };
  if (heals.length && p.hp < p.max * 0.75 && (p.hp <= threat + 4 || p.hp < p.max * 0.38 || (threat === 0 && p.hp < p.max * 0.5))) return bestHeal();
  const it = foeIntent(b);
  // 2b. read the clock past a DELAY: a pick made while DELAYED lands a round
  // late, so a delay just before the clock strikes has to be answered now
  const c = countdownLeft(b);
  const clockMove = c && c.left === 2 ? f.moves.find((m) => m.id === c.move) : null;
  if (clockMove && !beatDue(b)) {
    const strike = expectedDamage(b, 'foe', clockMove) * 1.15;
    if (p.status.delayed > 0) {
      const g = av.filter((a) => hasGuard(a.move)).sort((x, y) => x.cost - y.cost)[0];
      if (g && strike >= p.max * 0.15) return g.index;
      if (heals.length && p.hp <= strike + 4) return bestHeal();
    } else if (it?.move?.inflict === 'delayed' && heals.length && p.hp <= threat + strike + 4 && p.hp < p.max * 0.9) return bestHeal();
  }
  // 3. read the intent: a big hit is coming → guard it (a smaller one is weighed below;
  // an interrupt for a small one isn't worth slots)
  const bigHit = threat >= p.max * 0.3 || (threat >= p.max * 0.15 && p.hp - threat < p.max * 0.4);
  if (it && (it.weight === 'HEAVY' || it.weight === 'CHARGE') && bigHit && !p.guard) {
    const g = av.filter((a) => hasGuard(a.move)).sort((x, y) => dmg(y) - dmg(x) || x.cost - y.cost)[0];
    if (g) return g.index;
  }
  if (it && INTERRUPTIBLE.includes(it.weight) && threat >= p.max * 0.12) {
    const cut = av.find((a) => a.move.interrupt);
    if (cut) return cut.index;
  }
  // 4. score what is left
  const raw = Math.max(1, ...av.map((a) => dmg(a)));
  const capWaste = p.mo + MO_TURN > MO_MAX;
  // momentum about to overflow is free; plenty of it is cheap (and a full bar
  // only makes the foe raise its guard)
  const moValue = capWaste ? 0 : p.mo >= 7 ? 1.6 : 3.2;
  const pipValue = (raw * (FLUSTER_MUL - 1) * FLUSTER_ROUNDS + maxThreat(b) * 0.6) / Math.max(1, f.composure);
  // hidden weaknesses (the duel screen shows how many): an untried type may be one,
  // and finding it pays a pip on every hit for the rest of the fight
  const hidden = f.weak.filter((t) => !f.revealed.has(t) && BEATS[t] !== f.type).length;
  const untried = (t) => !b.usage[t] && !f.revealed.has(t) && BEATS[t] !== f.type && PROBE_TYPES.includes(t);
  const unknown = hidden ? PROBE_TYPES.filter(untried).length : 0;
  const probeValue = unknown && f.comp > 0 && !f.flustered ? (hidden / unknown) * pipValue * (1 + 0.5 * Math.min(4, f.hp / raw)) : 0;
  let best = null, bestS = -Infinity;
  for (const a of av) {
    const m = a.move;
    let s = dmg(a);
    const bv = breakValue(b, a);
    // a break is worth a lost foe action and a round or two at ×1.5: spread over the pips
    s += bv.pips * pipValue + (bv.breaks ? intentThreat(b) * 0.5 : 0);
    if (probeValue && atk(a) && untried(m.type)) s += probeValue;
    if (m.effects.includes('boost') && !p.boost && f.hp > raw * 1.5) s += raw * 0.35;
    if (m.reveal && f.weak.some((t) => !f.revealed.has(t))) s += raw * 0.25;
    if (m.inflict && f.status[m.inflict] <= 0) s += m.inflict === 'delayed' ? threat * 0.6 : m.inflict === 'jetlag' ? raw * 0.15 : raw * 0.08;
    if (m.effects.includes('dazzle') && !f.dazed) s += threat * 0.25;
    if (m.mark && !p.mark) s += raw * 0.4;
    if (m.repeatLast) { const k = repeatTarget(b); s = k >= 0 ? expectedDamage(b, 'player', p.moves[k]) + raw * 0.1 : -1; }
    if (m.resetCooldowns) s = p.cool.filter((c) => c > 0).length >= 2 ? raw * 0.8 : -1;
    // a heal is worth the HP it actually puts back; a renewable slot heal
    // (cooldown, no PP) tops up in a quiet round, the snack waits for need
    if (isHealMove(m) && !atk(a)) s = m.snack || m.healFull ? (p.hp < p.max * 0.5 ? (m.healFull ? p.max - p.hp : healAmt(m)) * 0.8 : -1)
      : p.hp < p.max * 0.65 ? Math.min(healAmt(m), p.max - p.hp) * 1.15 : -1;
    if (hasGuard(m) && !p.guard) {
      const saved = threat * (1 - GUARD_MUL) * (p.hp - threat < p.max * 0.5 ? 1.3 : 1);
      s = atk(a) ? s + saved : threat > 0 ? saved : -1;
    }
    if (m.veil && !atk(a)) s = threat * 0.8;
    if (m.oncePerDuel && !isHealMove(m)) s *= f.hp > f.max * 0.4 ? 1 : 0.7;
    s -= a.cost * moValue;
    if (s > bestS) { bestS = s; best = a; }
  }
  // 5. nothing worth the turn and momentum low: bank it
  const pricey = p.moves.some((m, k) => m.cost > p.mo && p.cool[k] === 0 && isAttack(m));
  if (pricey && p.mo <= 3 && bestS < raw * 0.45 && f.hp > raw * 2) return BREATH_INDEX;
  // 5b. …or bank it for the big one: a technique this turn's pick would leave
  // out of reach next turn, which CATCH BREATH puts in reach, worth more than
  // this turn's pick (the breath round's softer hits count too)
  if (best && f.hp > raw * 1.5 && !f.flustered) {
    const after = p.mo - best.cost + MO_TURN, banked = p.mo + MO_TURN + BREATH_MO;
    let gain = 0;
    for (const a of availableMoves(b)) {
      if (a.reason !== 'mo' || !atk(a) || a.cost <= after || a.cost > banked) continue;
      gain = Math.max(gain, dmg(a) + breakValue(b, a).pips * pipValue - dmg(best));
    }
    if (gain > 0 && gain + threat * (1 - BREATH_MUL) > bestS) return BREATH_INDEX;
  }
  return best ? best.index : av[0].index;
}
const beatFloorBlocks = (b) => !!b.beat && !b.beat.fired;

/** Usually the hardest affordable hit, sometimes anything; heals only when very low; reads nothing. */
function average(b) {
  const av = usableNow(b);
  if (!av.length) return BREATH_INDEX;
  const heals = av.filter((a) => isHealMove(a.move) && !a.move.power);
  if (heals.length && b.player.hp < b.player.max * 0.25 && b.rng() < 0.8) return heals[0].index;
  if (b.rng() < 0.3) return av[Math.floor(b.rng() * av.length)].index;
  let best = av[0], bd = -1;
  for (const a of av) {
    const d = expectedDamage(b, 'player', a.move);
    if (d > bd) { bd = d; best = a; }
  }
  return best.index;
}
/** The first usable technique every turn. */
function careless(b) {
  const av = usableNow(b);
  return av.length ? av[0].index : BREATH_INDEX;
}

export const POLICIES = Object.freeze({ sensible, average, careless });
/** Default policy: the sensible player. */
export const defaultPolicy = sensible;

export function simulateBattle({ player, foe, policy = defaultPolicy, rng = Math.random, maxTurns = 40, year = '2026', memory = {} } = {}) {
  const b = createBattle({ player, foe, rng, year, memory });
  const events = [...startEvents(b)];
  let guard = 0;
  while (!b.over && b.turns < maxTurns && guard++ < maxTurns * 4) {
    const i = playerLocked(b) ? -1 : policy(b);
    events.push(...resolveTurn(b, i));
  }
  return { outcome: b.over || 'timeout', turns: b.turns, events, battle: b };
}

/** Deterministic mulberry32 rng for tests and the campaign driver. */
export function seededRng(seed = 1) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
