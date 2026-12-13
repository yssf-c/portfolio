// ═══════════════════════════════════════════════
// BATTLE — pure battle maths for duel.battle().
// No DOM, no storage, no Math.random: every roll
// comes from the injected `rng` (0 ≤ r < 1), so a
// seeded rng replays a battle exactly (tests, the
// campaign driver). ui/duel.js animates the events.
//
// API
//   TYPES, TYPE_ALIASES, STATUS_TURNS, tuning consts
//   canonicalType(t)                      → 'WAVE' | … | original
//   typeMultiplier(atk, def, {year})      → 1.5 | 1 | 0.67
//   effectiveness(mult)                   → 'strong' | 'weak' | 'neutral'
//   normalizeMove(raw, i)                 → move object (see contract below)
//   scaleFoe(spec, playerLevel)           → spec copy (level / maxHp scaled)
//   easierFoe(spec)                       → spec copy (−3 levels, ×0.75 HP)
//   registerBattleHook(id, hooks)         → per-foe scripted hooks
//   copyLoadout(moves, factor)            → the player's moves as a foe's, scaled
//                                           (spec.copyLoadout { factor } does it in createBattle)
//   createBattle({ player, foe, rng, memory, year }) → battle state `b`
//     player: { name, level, hp, maxHp, moves[], passive?, type? }
//     foe:    a battle spec (config.duelists / data/foes.js shape)
//     memory: { opener? } read by rememberOpener hooks
//   startEvents(b)                        → events emitted by onStart hooks
//   availableMoves(b)                     → [{ move, index, ppLeft, usable, reason, mult, eff }]
//   playerLocked(b)                       → 'recharge' | 'queued' | null (no pick this turn)
//   resolveTurn(b, moveIndex)             → events[] (one full round; ignored while locked;
//                                           every move blocked → STRUGGLE, so nobody is stuck)
//   chooseFoeMove(b)                      → foe move (counts toward the heal cap)
//   battleOver(b)                         → null | 'won' | 'lost'
//   battleResult(b)                       → { outcome, remainingHp, turns, opener, typeUsage }
//   expectedDamage(b, who, move)          → rough average damage (AI / policy)
//   countdownLeft(b)                      → null | { left, total, move, label } (the clock)
//   simulateBattle({ player, foe, policy, rng, maxTurns, year, memory })
//                                         → { outcome, turns, events, battle }
//   lucidPeek(b) / lucidReady(b)          LUCID (Phase 4b): once per battle, see
//                                           (and commit) the foe's next move first
//
// Phase 4b, player options: player.blockTypes ['WAVE', …] — moves of those
// types are refused ('seated': the walking boot); player.traits — 'scar_tissue'
// (once per battle, a hit that would take Youssef from above a quarter of his
// HP to below it stops at a quarter: event { kind: 'trait', trait, hp }) and
// 'lucid' (lucidPeek).
//
// Move contract: id, label, type (WAVE GRIT GEAR SPEED GRAPH DELAY SOUL
// FATE MIXED), power, hits (1–5), crit (0–1), heal, healFull,
// effect / effects[] ('dazzle' | 'boost' | 'pierce' | 'guard'), chance
// (effect probability), pp, priority, counter, escalate, powerRange [lo,hi],
// fixed, drain, desperation, regen {hp,turns}, recharge, cleanse, ramp,
// inflict ('delayed' | 'jetlag' | 'redtape'), inflictChance, steal ('boost':
// if the target is boosted, the boost moves to the user), strip ('boost':
// the target's boost is cancelled, nobody gets it), copied (a copy
// made by copyLoadout), veil (turns: MIRAGE VEIL — a decoy takes every
// attack aimed at the user except a GEAR (camera) move, which sees through
// it, lands in full and lifts the veil; it fades by itself after `veil`
// rounds), desc, line.
//
// Events (all carry `kind`; `who` is 'player' | 'foe'):
//   use {who, move, index}        a move goes off
//   hit {who, target, damage, hp, crit, mult, eff, hitNo, hits, counter?}
//   miss {who, move, reason: 'dazzled' | 'decoy'}  ('decoy': hit the MIRAGE VEIL double)
//   heal {who, amount, hp, source: 'move'|'drain'|'regen'|'passive'|'phase'}
//   effect {who, target, effect: 'boost'|'guard'|'dazzle'|'cleanse'|'recharge'|'veil', stolen?, turns?}
//   status {who, status: 'veil', on: false, seen?}   the veil lifts (seen: a camera move saw through)
//   status {who, status, on: true|false, turns}
//   queued {who, move}            DELAYED: the pick lands next turn
//   blocked {who, move, reason: 'pp'|'redtape'|'seated'}   refused pick (not a turn)
//   rest {who}                    recharge turn
//   line {who?, text}             hook / phase / countdown narration / spec.barks
//   phase {index, name, type, line, hp, max}
//   clock {left, total, move, label}   a countdown's visible clock (spec.countdown
//                                 or a phase's own countdown): foe turns left
//   faint {who}
//   snap {who, move, from, to, stop, max}   a scripted beat (spec.beat): the
//                                 2026 strike again — the HP bar heads for `to`
//                                 and stops at `stop` (then a trait event)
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
//                                 recharge). The strike leaves Youssef at a
//                                 quarter of his HP (or a sliver under where he
//                                 was, if lower) — SCAR TISSUE holds, reserved
//                                 for this beat. Then `then` applies { name?,
//                                 type?, moves?, weakTo?, favour?, countdown?,
//                                 line?, foeHp? } (the fight's last phase;
//                                 foeHp: the foe's HP falls to this share)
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

const num = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);
const upper = (v, d) => String(v == null || v === '' ? d : v).toUpperCase();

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

/** Sanitise one move (player or foe) into the full contract shape. */
export function normalizeMove(m, i = 0) {
  const list = [...(Array.isArray(m?.effects) ? m.effects : []), m?.effect].filter((e) => EFFECTS.includes(e));
  const effects = [...new Set(list)];
  const range = Array.isArray(m?.powerRange) && m.powerRange.length === 2
    ? [Math.max(0, num(m.powerRange[0])), Math.max(0, num(m.powerRange[1]))].sort((a, b) => a - b) : null;
  const regen = m?.regen && num(m.regen.hp) > 0 ? { hp: Math.round(num(m.regen.hp)), turns: Math.max(1, Math.round(num(m.regen.turns, 3))) } : null;
  return {
    id: String(m?.id ?? `move${i}`),
    label: upper(m?.label, 'STRUGGLE'),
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
    priority: !!m?.priority,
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
    inflict: STATUSES.includes(m?.inflict) ? m.inflict : null,
    inflictChance: m?.inflictChance === undefined ? 1 : Math.max(0, Math.min(1, num(m.inflictChance, 1))),
    steal: m?.steal === 'boost' ? 'boost' : null,
    strip: m?.strip === 'boost' ? 'boost' : null,
    copied: !!m?.copied,
    veil: Math.max(0, Math.min(4, Math.round(num(m?.veil)))),
    desc: m?.desc ? String(m.desc) : '',
    line: m?.line ?? null,
  };
}

const isAttack = (m) => m.power > 0 || m.fixed > 0 || !!m.powerRange;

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
    boost: false, guard: false, counter: 0, dazed: false, veil: 0,
    status: { delayed: 0, jetlag: 0, redtape: 0 },
    queued: null, lastMove: -1, recharge: false, regen: null,
    uses: {},
    blockTypes: Array.isArray(o.blockTypes) ? o.blockTypes.map(canonicalType) : [],
    traits: new Set(Array.isArray(o.traits) || o.traits instanceof Set ? o.traits : []),
    scarUsed: false, lucidUsed: false,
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

export function createBattle({ player = {}, foe = {}, rng = Math.random, memory = {}, year = '2026' } = {}) {
  const pMoves = (Array.isArray(player.moves) && player.moves.length ? player.moves : DEFAULT_PLAYER_MOVES).filter(Boolean).slice(0, 4);
  const p = makeSide('player', { ...player, moves: pMoves.length ? pMoves : DEFAULT_PLAYER_MOVES });
  p.lucidUsed = false;
  p.passive = player.passive && player.passive.name ? { name: upper(player.passive.name, 'TRAVELER'), desc: player.passive.desc ? String(player.passive.desc) : '', kind: player.passive.kind || null } : null;
  let fMoves = Array.isArray(foe.moves) && foe.moves.length ? foe.moves.filter(Boolean) : DEFAULT_FOE_MOVES;
  if (foe.copyLoadout) fMoves = copyLoadout(p.moves, num(foe.copyLoadout.factor, 0.5));
  const f = makeSide('foe', {
    name: foe.name, level: foe.level, maxHp: foe.maxHp, hp: foe.maxHp, type: foe.type, moves: fMoves,
  });
  f.title = foe.title ? upper(foe.title, '') : '';
  f.weakTo = Array.isArray(foe.weakTo) ? foe.weakTo.map(canonicalType) : null;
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
    foeHeals: 0, foeIdx: 0, lastFoe: null, foeNext: null,
    phases, phaseIdx: -1,
    hooks: hookIds.map((id) => HOOKS.get(id)).filter(Boolean),
    usage: {}, opener: null, over: null, started: false,
    cd: null, clockKey: '',
    favour: foe.favour && Array.isArray(foe.favour.ids) ? { ids: foe.favour.ids.map(String), mul: Math.max(1, num(foe.favour.mul, 1.5)) } : null,
    beat: beat ? { ...beat, move: normalizeMove(beat.move), fired: false } : null,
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

/** onStart: data hooks (rememberOpener) + registered hooks. Call once before the first pick. */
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
  return events;
}

// ── Usability ──
function blockReason(side, i) {
  const m = side.moves[i];
  if (!m) return 'pp';
  if (Number.isInteger(side.pp[i]) && side.pp[i] <= 0) return 'pp';
  if (side.status.redtape > 0 && side.lastMove === i) return 'redtape';
  if (side.blockTypes?.length && side.blockTypes.includes(m.type)) return 'seated';
  return null;
}

/** LUCID is held and unused, and the foe will pick a move this round. */
export function lucidReady(b) {
  const p = b.player, f = b.foe;
  if (b.over || !p.traits?.has('lucid') || p.lucidUsed || b.foeNext != null) return false;
  return !(f.recharge || (f.queued !== null && f.status.delayed <= 0));
}
/** LUCID: commit the foe's next move now and show it (once per battle). → move | null */
export function lucidPeek(b) {
  if (!lucidReady(b)) return null;
  b.player.lucidUsed = true;
  if (beatDue(b)) return b.beat.move; // the beat goes off whatever LUCID sees
  b.foeNext = chooseFoeMove(b);
  return b.foe.moves[b.foeNext] || null;
}

/** Why the player can't pick this turn: 'recharge' | 'queued' (a DELAYED move lands) | null. */
export function playerLocked(b) {
  const s = b.player;
  if (s.recharge) return 'recharge';
  if (s.queued !== null && s.status.delayed <= 0) return 'queued';
  return null;
}

// Last resort when every move is spent / taped: nobody is ever stuck.
export const STRUGGLE_INDEX = -2;
export const STRUGGLE = normalizeMove({ id: 'struggle', label: 'STRUGGLE', type: 'MIXED', power: 12 });

export function availableMoves(b) {
  const s = b.player;
  const locked = playerLocked(b);
  return s.moves.map((move, index) => {
    const reason = locked || blockReason(s, index);
    const mult = isAttack(move) ? typeMulVs(b, move, b.foe) : 1;
    // MIRAGE VEIL up: attacks hit the decoy, camera (GEAR) attacks see through it
    const veiled = b.foe.veil > 0 && isAttack(move);
    const eff = veiled ? (veilBlocks(move) ? 'decoy' : 'sees') : isAttack(move) ? effectiveness(mult) : 'neutral';
    return { move, index, ppLeft: s.pp[index], usable: !reason, reason, mult, eff };
  });
}

export function battleOver(b) { return b.over; }

// ── Damage ──
function movePower(b, me, m) {
  let power = m.power;
  if (m.powerRange) power = Math.round(m.powerRange[0] + b.rng() * (m.powerRange[1] - m.powerRange[0]));
  if (m.escalate) power += m.escalate * (me.uses[m.id] || 0);
  if (m.ramp) power += m.ramp * b.round;
  if (m.desperation) power = Math.round(power * (1 + (1 - me.hp / me.max) * 1.5));
  if (favoured(b, me.who, m)) power = Math.round(power * b.favour.mul);
  return power;
}

const levelMul = (lv) => 0.9 + Math.min(40, Math.max(1, lv)) * 0.015;

/** Rough average damage of `move` by `who` right now (AI + sim policy). */
export function expectedDamage(b, who, move) {
  const me = b[who], them = b[who === 'player' ? 'foe' : 'player'];
  const m = move.label ? move : normalizeMove(move);
  if (m.fixed) return m.fixed;
  if (!isAttack(m)) return 0;
  if (them.veil > 0 && veilBlocks(m)) return 0; // it would only hit the decoy
  let power = m.powerRange ? (m.powerRange[0] + m.powerRange[1]) / 2 : m.power;
  if (m.escalate) power += m.escalate * (me.uses[m.id] || 0);
  if (m.ramp) power += m.ramp * b.round;
  if (m.desperation) power *= 1 + (1 - me.hp / me.max) * 1.5;
  if (favoured(b, who, m)) power *= b.favour.mul;
  let mul = typeMulVs(b, m, them);
  if (me.boost) mul *= BOOST_MUL;
  if (me.status.jetlag > 0) mul *= JETLAG_MUL;
  if (m.effects.includes('pierce')) mul *= PIERCE_MUL;
  else if (them.guard) mul *= GUARD_MUL;
  return power * m.hits * levelMul(me.level) * mul;
}

// ── One action ──
function act(b, who, i, events) {
  const me = b[who];
  const foeKey = who === 'player' ? 'foe' : 'player';
  const them = b[foeKey];
  const m = i === STRUGGLE_INDEX ? STRUGGLE : me.moves[i];
  if (!m) return;
  if (Number.isInteger(me.pp[i])) me.pp[i]--;
  me.lastMove = i;
  events.push({ kind: 'use', who, move: m, index: i });
  // A copied move (spec.copyLoadout): the narrator says why it lands so softly
  // (spec.copyLine, at most spec.copyLineTimes times, default 2)
  if (m.copied && b.spec.copyLine) {
    b.copyLines = (b.copyLines || 0) + 1;
    if (b.copyLines <= num(b.spec.copyLineTimes, 2)) events.push({ kind: 'line', who: 'narrator', text: String(b.spec.copyLine) });
  }

  if (who === 'player') {
    b.usage[m.type] = (b.usage[m.type] || 0) + 1;
    if (!b.opener) b.opener = m.id;
  }

  if (isAttack(m)) {
    if (me.dazed) {
      me.dazed = false;
      events.push({ kind: 'status', who, status: 'dazed', on: false });
      if (b.rng() < (who === 'player' ? ME_DAZE_MISS : FOE_DAZE_MISS)) {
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
        return;
      }
      them.veil = 0; // a camera move sees which shadow is real
      events.push({ kind: 'status', who: foeKey, status: 'veil', on: false, seen: true });
    }
    const typeMul = typeMulVs(b, m, them);
    let mul = typeMul;
    if (me.boost) { mul *= BOOST_MUL; me.boost = false; events.push({ kind: 'status', who, status: 'boost', on: false }); }
    if (who === 'player' && me.passive?.kind === 'wave_boost' && m.type === 'WAVE') mul *= PASSIVE_MUL;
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
    const critP = BASE_CRIT + m.crit + (who === 'player' && me.passive?.kind === 'crit_boost' ? PASSIVE_CRIT : 0);
    const power = movePower(b, me, m);
    const minD = who === 'player' ? MIN_DMG_ME : MIN_DMG_FOE;
    let total = 0, blocked = 0;
    for (let k = 0; k < m.hits && them.hp > 0; k++) {
      const crit = !m.fixed && b.rng() < critP;
      let d;
      if (m.fixed) d = m.fixed;
      else {
        const raw = power * levelMul(me.level) * mul * (crit ? CRIT_MUL : 1) * (0.9 + b.rng() * 0.2);
        d = Math.max(minD, Math.round(raw));
        if (guarded) blocked += Math.round(raw / GUARD_MUL) - Math.round(raw);
      }
      d = scarHold(them, d, events, foeKey);
      d = beatFloor(b, them, d);
      them.hp = Math.max(0, them.hp - d);
      total += d;
      events.push({ kind: 'hit', who, target: foeKey, move: m, damage: d, hp: them.hp, max: them.max, crit, mult: typeMul, eff: effectiveness(typeMul), hitNo: k + 1, hits: m.hits, guarded });
    }
    me.uses[m.id] = (me.uses[m.id] || 0) + 1;
    if (m.recharge) me.recharge = true;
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
    const had = me.dazed || me.status.delayed > 0 || me.status.jetlag > 0;
    me.dazed = false;
    for (const s of ['delayed', 'jetlag']) if (me.status[s] > 0) { me.status[s] = 0; events.push({ kind: 'status', who, status: s, on: false }); }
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
  if (m.steal === 'boost' && them.boost) {
    them.boost = false;
    events.push({ kind: 'status', who: foeKey, status: 'boost', on: false });
    me.boost = true;
    events.push({ kind: 'effect', who, target: who, effect: 'boost', stolen: true });
  }
  const lucky = m.chance >= 1 || b.rng() < m.chance;
  for (const e of m.effects) {
    if (e === 'pierce') continue;
    if (e === 'dazzle' && !lucky) continue;
    if (e === 'boost') { me.boost = true; events.push({ kind: 'effect', who, target: who, effect: 'boost' }); }
    else if (e === 'guard') { me.guard = true; me.counter = m.counter; events.push({ kind: 'effect', who, target: who, effect: 'guard', counter: m.counter }); }
    else if (e === 'dazzle') { them.dazed = true; events.push({ kind: 'effect', who, target: foeKey, effect: 'dazzle' }); }
  }
  if (m.inflict && (m.inflictChance >= 1 || b.rng() < m.inflictChance)) {
    const turns = STATUS_TURNS[m.inflict];
    them.status[m.inflict] = turns;
    events.push({ kind: 'status', who: foeKey, status: m.inflict, on: true, turns, by: who });
  }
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
    events.push({ kind: 'queued', who, move: me.moves[i] });
    if (Number.isInteger(me.pp[i])) me.pp[i]--; // the queued pick is spent now…
    if (landing !== null) landMove(b, who, landing, events);
    return;
  }
  if (me.queued !== null) {
    // DELAYED wore off: the queued move lands and takes this turn
    const landing = me.queued;
    me.queued = null;
    landMove(b, who, landing, events);
    return;
  }
  act(b, who, i, events);
}

// A queued move already paid its PP when it was queued
function landMove(b, who, i, events) {
  const me = b[who];
  const saved = me.pp[i];
  if (Number.isInteger(saved)) me.pp[i] = saved + 1;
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
function fireBeat(b, events) {
  const bt = b.beat, p = b.player, f = b.foe;
  bt.fired = true;
  f.recharge = false; f.queued = null; f.dazed = false;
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
  if (Array.isArray(th.moves) && th.moves.length) {
    f.moves = th.moves.map(normalizeMove);
    f.pp = f.moves.map((m) => (m.pp ? m.pp : null));
    f.lastMove = -1; b.foeIdx = 0; b.lastFoe = null;
  }
  if ('weakTo' in th) f.weakTo = Array.isArray(th.weakTo) ? th.weakTo.map(canonicalType) : null;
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
    if (Array.isArray(ph.moves) && ph.moves.length) {
      f.moves = ph.moves.map(normalizeMove);
      f.pp = f.moves.map((m) => (m.pp ? m.pp : null));
      f.lastMove = -1; b.foeIdx = 0; b.lastFoe = null;
    }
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

// ── Foe AI (today's foePlan, now status / pp aware) ──
export function chooseFoeMove(b) {
  const i = foePlan(b);
  const m = b.foe.moves[i];
  if (m && (m.heal > 0 || m.healFull)) b.foeHeals++; // every heal counts toward FOE_MAX_HEALS
  return i;
}

function foePlan(b) {
  const f = b.foe, p = b.player;
  const ms = f.moves;
  // Scripted countdown: the Nth foe turn uses the countdown move. With
  // countdown.only the move is kept for the clock alone (the visible clock
  // never lies: it can't go off early as a finisher).
  const clock = countdownLeft(b);
  const clockMove = (m) => !!clock && (m.id === clock.move || m.label === upper(clock.move, ''));
  if (clock && clock.left === 1) {
    const k = ms.findIndex(clockMove);
    if (k >= 0) return k;
  }
  const only = !!(clock && (b.cd || { spec: b.spec.countdown }).spec?.only);
  const usable = (k) => !blockReason(f, k) && !(only && clockMove(ms[k]));
  const idx = (pred) => ms.findIndex((m, k) => usable(k) && pred(m));
  const healsLeft = b.foeHeals < FOE_MAX_HEALS;
  const isHeal = (m) => m.heal > 0 || m.healFull;
  const pureHeal = idx((m) => isHeal(m) && !m.power);
  if (pureHeal >= 0 && f.hp < f.max * 0.35 && healsLeft) return pureHeal;
  const est = (m) => expectedDamage(b, 'foe', m) * 0.9;
  const dmg = ms.map((m, k) => k).filter((k) => usable(k) && isAttack(ms[k]));
  const strongest = dmg.slice().sort((a, c) => est(ms[c]) - est(ms[a]))[0];
  if (strongest !== undefined && p.hp <= est(ms[strongest]) && !f.dazed) return strongest;
  const thief = idx((m) => m.steal === 'boost' || m.strip === 'boost');
  if (thief >= 0 && p.boost && !f.dazed) return thief;
  const guard = idx((m) => m.effects.includes('guard') && !m.power);
  if (guard >= 0 && p.boost && !f.guard && b.lastFoe !== guard) return guard;
  const redundant = (m, k) => !isAttack(m) && (
    k === b.lastFoe
    || (m.effects.includes('guard') && f.guard)
    || (m.effects.includes('boost') && f.boost)
    || ((m.steal === 'boost' || m.strip === 'boost') && !p.boost && !m.power)
    || (m.effects.includes('dazzle') && p.dazed)
    || (m.inflict && p.status[m.inflict] > 0)
    || (m.veil && f.veil > 0)
    || (isHeal(m) && (f.hp >= f.max * 0.8 || !healsLeft)));
  for (let k = 0; k < ms.length; k++) {
    const j = (b.foeIdx + k) % ms.length;
    if (!usable(j) || redundant(ms[j], j)) continue;
    b.foeIdx = (j + 1) % ms.length;
    return j;
  }
  if (strongest !== undefined) return strongest;
  const any = ms.findIndex((m, k) => usable(k) && !(isHeal(m) && !m.power && !healsLeft));
  return any >= 0 ? any : 0;
}

// ── The countdown clock ──
// spec.countdown { move, turns, repeat?, label?, warn?, only? } (or a phase's own
// countdown, which restarts the clock from that phase; countdown: null in a
// phase stops it). The move fires on the clock's Nth foe turn; `left` counts
// the foe turns until then, 1 meaning "fires on the foe's next turn".
export function countdownLeft(b) {
  const active = b.cd || (b.spec.countdown ? { spec: b.spec.countdown, base: 0 } : null);
  const cd = active?.spec;
  if (!cd || !cd.move) return null;
  const n = Math.max(1, Math.floor(num(cd.turns, 3)));
  const k = Math.max(0, b.foeTurns - active.base);
  const left = cd.repeat ? n - (k % n) : n - k;
  if (left <= 0) return null;
  return { left, total: n, move: String(cd.move), label: cd.label ? String(cd.label) : '' };
}

function clockEvents(b, events) {
  const c = countdownLeft(b);
  const key = c ? `${c.left}/${c.total}/${c.move}` : '';
  if (key === (b.clockKey || '')) return;
  b.clockKey = key;
  events.push(c ? { kind: 'clock', ...c } : { kind: 'clock', left: 0, total: 0, move: '', label: '' });
  const cd = (b.cd || { spec: b.spec.countdown }).spec;
  if (c && c.left === 1 && cd?.warn) events.push({ kind: 'line', who: 'foe', text: String(cd.warn) });
}

function endOfRound(b, events) {
  const p = b.player;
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
      if (s.veil === 0) events.push({ kind: 'status', who, status: 'veil', on: false });
    }
    for (const st of STATUSES) {
      if (s.status[st] > 0) {
        s.status[st]--;
        if (s.status[st] === 0) events.push({ kind: 'status', who, status: st, on: false });
      }
    }
  }
}

/**
 * Resolve one full round. A refused pick (no PP / red tape) returns a single
 * 'blocked' event and is not a turn. moveIndex −1 is only valid while the
 * player must rest (recharge).
 */
export function resolveTurn(b, moveIndex) {
  const events = [];
  if (b.over) return events;
  if (!b.started) events.push(...startEvents(b));
  const p = b.player;
  const resting = !!playerLocked(b);
  if (!resting) {
    const reason = blockReason(p, moveIndex);
    if (reason) {
      const stuck = p.moves.every((_, k) => blockReason(p, k));
      if (!stuck) return [...events, { kind: 'blocked', who: 'player', move: p.moves[moveIndex] || null, index: moveIndex, reason }];
      moveIndex = STRUGGLE_INDEX;
    }
  }
  b.turns++;
  b.round++;
  runHooks(b, 'onTurnStart', events);

  const f = b.foe;
  const foeLocked = () => f.recharge || (f.queued !== null && f.status.delayed <= 0);
  let pre = null;
  // LUCID committed the foe's move before the pick (it stands, whatever happens)
  const seenId = b.foeNext != null ? f.moves[b.foeNext]?.id : null;
  if (b.foeNext != null && !foeLocked()) pre = b.foeNext;
  else if (!foeLocked() && f.moves.some((m) => m.priority)) pre = chooseFoeMove(b);
  b.foeNext = null;
  const playerMove = resting ? null : moveIndex === STRUGGLE_INDEX ? STRUGGLE : p.moves[moveIndex];
  const foeFirst = pre !== null && f.moves[pre]?.priority && !(playerMove?.priority) && f.status.delayed === 0;

  const foeAct = () => {
    if (b.over) return;
    let fi = pre;
    // a phase change mid-round swapped the foe's moves: the move LUCID showed still goes off if it can
    if (seenId && f.moves[fi]?.id !== seenId) { const k = f.moves.findIndex((m) => m.id === seenId); fi = k >= 0 ? k : null; }
    if (beatDue(b)) {
      fireBeat(b, events);
      b.foeTurns++;
      runHooks(b, 'afterMove', events, { who: 'foe', beat: true });
      checkFaint(b, events);
      return;
    }
    if (fi === null && !foeLocked()) fi = chooseFoeMove(b);
    runHooks(b, 'beforeFoeMove', events, { moveIndex: fi });
    takeTurn(b, 'foe', fi ?? 0, events);
    b.lastFoe = fi;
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
  if (!b.over) clockEvents(b, events);
  return events;
}

// Data-driven mid-battle lines (spec.barks), each said once:
//   { turn: n, text }      after round n
//   { hp: 0.5, text }      once the foe is at or below that share of HP
//   { strong: true, text } the first time Youssef lands a super-effective hit
//   { who: 'foe' | 'player' } optional speaker side (default foe)
function barks(b, events) {
  const list = Array.isArray(b.spec.barks) ? b.spec.barks : null;
  if (!list) return;
  b.barked = b.barked || new Set();
  const strongHit = events.some((e) => e.kind === 'hit' && e.who === 'player' && e.eff === 'strong');
  list.forEach((k, i) => {
    if (!k || b.barked.has(i)) return;
    const due = (k.turn && b.round >= k.turn)
      || (k.hp && b.foe.hp <= b.foe.max * k.hp)
      || (k.strong && strongHit);
    if (!due) return;
    b.barked.add(i);
    events.push({ kind: 'line', who: k.who || 'foe', text: String(k.text) });
  });
}

export function battleResult(b) {
  return {
    outcome: b.over === 'won' ? 'won' : 'lost',
    remainingHp: b.over === 'won' ? Math.max(1, Math.round(b.player.hp)) : 0,
    turns: b.turns,
    opener: b.opener,
    typeUsage: { ...b.usage },
    beat: b.beat ? !!b.beat.fired : null,
  };
}

/** Default policy: heal under 35%, else the best expected-damage usable move. */
export function defaultPolicy(b) {
  const av = availableMoves(b).filter((a) => a.usable);
  if (!av.length) return 0;
  const p = b.player;
  if (p.hp < p.max * 0.35) {
    const h = av.find((a) => (a.move.heal > 0 || a.move.healFull || a.move.regen) && !a.move.power);
    if (h) return h.index;
  }
  let best = av[0], bestD = -1;
  for (const a of av) {
    const d = expectedDamage(b, 'player', a.move);
    if (d > bestD) { best = a; bestD = d; }
  }
  return best.index;
}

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
