// ═══════════════════════════════════════════════
// DUEL — GBA-style battle screen, two modes:
//
// run()    the scripted story battle (Chapter 5's game
//          point): YOUSSEF vs RIVAL FATE, SUMMER '26, on
//          the Duels v2 screen (kit, MO, the intent bubble).
//   Turn 1  player picks a card → a hit (the 4 earned Arc
//           moves when `moves` is passed); Fate's intent is
//           ??? with an hourglass clock
//   Turn 2  the push-off: the frame holds, one crack, the
//           sound drops out (audio.hush); ACHILLES SNAP,
//           HP 100 → 15, INJURED; then the kit, the MO bar
//           and Fate's gems drain away one at a time
//   Turn 3  bare choices (no types, no costs) → the heel
//           gives out → blackout → resolves 'injured'
//
// battle() a real, playable turn-based battle against
//          an Arc boss / rival / wild foe. The rules (types,
//          effects, statuses, phases, foe AI) live in the pure
//          game/battle.js; battle() animates its events →
//          resolves { outcome, remainingHp, turns, opener, typeUsage }.
//
// Built only with el()/clear() — text via textContent. Every
// beat advances on Space/Enter/click after a tiny
// guard, action lines auto-advance, Escape never
// soft-locks, and a polite live region (inside the
// modal, so it's never inert) announces each line once.
// Every timer lives in one cancellable set (no rAF loop).
//
// Duels v2 "The Kit" (battle(); run() borrows its panel and HUD):
// up to 6 technique cards + CATCH BREATH + the snack (+ LUCID)
// in one stable panel that stays on screen (dimmed) while the
// round plays; MOMENTUM pips under Youssef's HP; COMPOSURE
// pips + WEAK slots under the foe's; the foe's INTENT bubble
// (which also carries a countdown clock as a CHARGE); the
// BREAK shatter. Everything is read through kitSlot / kitFoe /
// kitMomentum below, which accept a missing field: with the
// pre-v2 engine the screen draws exactly what it did before.
// ═══════════════════════════════════════════════

import { el, clear } from './dom.js';
import {
  makeDuelBackdropHi, makeYoussefBackSpriteHi, makeRivalSpriteHi,
  makeDuelistSpriteHi, makeTrainerBattleSpriteHi, resolveDuelVenue,
} from '../game/pixelart.js';
import { makeDuelUiArtHi } from '../game/pixelart/duels.js';
import { TURN_TEXT } from '../../data/story/foes.js';
import { VEIL_TEXT } from '../../data/story/ch4.js';
import { BOOT_BATTLE_TEXT as BOOT } from '../../data/story/ch6.js';
import { FATE26_TEXT as FATE26 } from '../../data/story/ch5.js';
// A namespace import: v2 exports (CATCH_BREATH_INDEX, MOMENTUM_MAX, foeIntent…)
// may not exist yet, and a missing named import would fail the whole module.
import * as BX from '../game/battle.js';

const GUARD_MS = 180;       // a held key from the overworld can't skip frame 1
const SHUTTER_MS = 420;     // battle-flash intro length
const CHAR_MS = 18;         // typewriter speed
const CLOSE_MS = 420;       // final fade before resolving
const HP_TICK_MS = 33;      // HP drain step
const INTRO_MS = 760;       // slide-in (0.5s) + HUD fade (0.35s + 0.35s delay) + slack
const CANCEL = Symbol('duel-cancel');
const MAX_SLOTS = 7;        // Duels v2: 6 technique slots + 1 snack

const KEY_LEFT = ['ArrowLeft', 'KeyA'];
const KEY_RIGHT = ['ArrowRight', 'KeyD'];
const KEY_UP = ['ArrowUp', 'KeyW'];
const KEY_DOWN = ['ArrowDown', 'KeyS'];
const KEY_CONFIRM = ['Space', 'Enter', 'NumpadEnter', 'KeyZ', 'KeyE'];
const KEY_CANCEL = ['Escape', 'KeyX'];

const FOE = { name: 'RIVAL FATE', level: 26, sub: "SUMMER '26" };

// Turn 1: confident pre-trip moves (cards with an MO cost on the v2 screen).
// Escape moves the cursor to the cautious card (a second press picks it).
const MOVES_T1 = [
  { id: 'flight', label: 'BOOK FLIGHT', type: 'AIR', cost: 2, line: (c) => `Ticket confirmed. Window seat, straight through to ${c}.` },
  { id: 'gear', label: 'PACK A7III', type: 'GEAR', cost: 1, line: () => `Batteries full, lens clean, strap over the shoulder.` },
  { id: 'route', label: 'PLOT ROUTE', type: 'GRAPH', cost: 0, line: () => `Seven stops on the list. Every train timed to the minute.` },
  { id: 'sprint', label: 'SPRINT AHEAD', type: 'SPEED', cost: 3, line: () => `First step off the baseline. Clean, fast, effortless.` },
];
const FRAME_MS = 400;       // the foe's two-frame idle flicker

// Turn 3: injured moves — none of them can win this one.
const MOVES_T3 = [
  { id: 'push', label: 'PUSH THROUGH', type: 'GRIT', tried: (n) => `${n} tries to push off…` },
  { id: 'stand', label: 'TRY TO STAND', type: 'GRIT', tried: (n) => `${n} tries to stand…` },
  { id: 'help', label: 'CALL FOR HELP', type: 'SOS', tried: (n) => `${n} calls out, tries one step…` },
  { id: 'defer', label: "DEFER TO '27", type: 'PLAN', tried: (n) => `${n} tests the foot once more…` },
];
const CAUTIOUS_T3 = 3;
// The snap, staged on the v2 screen (run() only). Every beat keeps its
// length under reduced motion; only the movement goes (no plant, rise,
// buckle or fall, and the fades become cuts).
const SNAP = {
  mo: 3,            // momentum at the start (battle.js MO_START)
  turnMo: 2,        // + each round end (MO_TURN)
  breathMo: 3,      // CATCH BREATH's extra (BREATH_MO)
  comp: 8,          // RIVAL FATE's composure: a boss's gems, never touched
  foeHp: 70,        // Turn 1 gives "a step of ground. Only one."
  plantMs: 230,     // the push-off plays this far (plant, the first frame of the rise)…
  holdMs: 1300,     // …then the frame holds: the crack, then nothing
  cutAfter: 0.12,   // the crack sounds this long (s) before the sound drops out
  hpMs: 1700,       // the bar falls without a tick of sound
  cardMs: 110,      // the drain: one card…
  moMs: 70,         // …one MO cell…
  gemMs: 95,        // …one composure gem at a time
  partMs: 260,      // the pause between the kit, the MO bar and the gems
  hudMs: 380,       // the HUD boxes, foe first
  blackMs: 1800,    // the fade to black before the last line
};

// ── battle() presentation (the maths lives in game/battle.js) ──
const HEAVY_FRAC = 0.22;    // a hit this big (of max HP) shakes the screen
const NO_PP_LINE = 'No uses left for this battle!';
const RED_TAPE_LINE = 'RED TAPE! The same move twice in a row? Denied.';
// Duels v2 presentation
const USE_MS = 500;         // "X goes for Y!" auto-advance (was 1100); its result is appended under it
const KIT_CHAR_MS = 12;     // battle() typewriter (the story duel keeps CHAR_MS)
const NOTE_MAX = 96;        // routine lines batched into one box up to this many characters
const TICK_MS = 55;         // momentum / composure cells tick in this far apart
const FREEZE_MS = 120;      // the BREAK freeze-frame
const BREAK_SFX = 'break';  // the composure-shatter sting (audio.js)
const NO_MO_LINE = 'Not enough momentum for that one yet.';
const COOL_LINE = 'Still cooling down from last time.';
const ONCE_LINE = 'Already used this duel.';
const NOTHING_LINE = 'Nothing to trace yet. Use another technique first.';
const REFUSED_LINE = { momentum: NO_MO_LINE, mo: NO_MO_LINE, cost: NO_MO_LINE, cooldown: COOL_LINE, cd: COOL_LINE, once: ONCE_LINE, used: ONCE_LINE, spent: ONCE_LINE, nothing: NOTHING_LINE };
const BREATH_DESC = 'Skip the attack: 3 extra MO this turn (5 in all) and 25% less damage taken this round.';
// Type-triangle reactions, taken in turn so a long fight never repeats one back to back
const STRONG_LINES = ['Clean read! Right through the opening!', 'Caught them off-balance!', 'Right on the seam!'];
const WEAK_LINES = ['They saw it coming. Barely a dent.', 'Didn\'t stick. Wrong match-up.', 'Shrugged off.'];
const EFFECT_NOTE = {
  dazzle: 'Dazzles the foe: 45% chance its next attack misses!',
  boost: 'Powers up your next attack ×1.35!',
  pierce: 'Ignores guard and hits extra hard!',
  guard: 'Halves the next hit you take!',
};
const INFLICT_NOTE = {
  delayed: 'Inflicts DELAYED: the foe\'s moves land a turn late.',
  jetlag: 'Inflicts JET-LAG: foe attacks −25% for 2 turns.',
  redtape: 'Inflicts RED TAPE: no same move twice in a row.',
};
const STATUS_TAG = {
  flustered: ['FLUSTERED', 'fluster'],
  boost: ['ATK+', 'buff'], guard: ['GUARD', 'guard'], dazed: ['DAZED', 'daze'],
  delayed: ['DELAYED', 'delayed'], jetlag: ['JET-LAG', 'jetlag'], redtape: ['RED TAPE', 'redtape'], regen: ['REGEN', 'regen'],
  veil: ['VEIL', 'guard'],
};
const EFF_HINT = { strong: '▲ STRONG', weak: '▼ WEAK', decoy: '✕ DECOY', sees: '◎ SEES TRUE' };
// Used when battle() is called without moves / a foe without moves
const DEFAULT_BATTLE_MOVES = [
  { id: 'stride', label: 'QUICK STRIDE', type: 'SPEED', power: 24 },
  { id: 'flash', label: 'A7III FLASH', type: 'GEAR', power: 14, effect: 'dazzle' },
  { id: 'route', label: 'PLOT ROUTE', type: 'GRAPH', effect: 'boost' },
  { id: 'snack', label: 'TRAIL SNACK', type: 'SOUL', heal: 25 },
];

// ── Fallback pixel sprites (drawn on a canvas, never markup) ──
const PALETTE = {
  K: '#14101e', P: '#5a3a8a', Q: '#3e2866', R: '#ff4a3a', G: '#f2c23e',
  S: '#e8b48a', C: '#d8483c', B: '#3a6ad0', N: '#24304a', T: '#2f8a7a', O: '#d08a1c',
};
// RIVAL FATE: a hooded spectre with burning eyes and a golden hourglass
const FATE_PX = [
  '.....KKKKKK.....',
  '....KPPPPPPK....',
  '...KPPPPPPPPK...',
  '..KPPKKKKKKPPK..',
  '..KPKKKKKKKKPK..',
  '..KPKRKKKKRKPK..',
  '..KPKKKKKKKKPK..',
  '..KQPKKKKKKPQK..',
  '.KQPPPPPPPPPPQK.',
  '.KQPPGGPPGGPPQK.',
  'KQPPPPGGGGPPPPQK',
  'KQPPPPPGGPPPPPQK',
  'KQPPPPGGGGPPPPQK',
  '.KQPPGGPPGGPPQK.',
  '..KQKQKQQKQKQK..',
  '...K.K.KK.K.K...',
];
// YOUSSEF fallback: a tiny capped trainer
const TRAINER_PX = [
  '...KKKK...',
  '..KCCCCK..',
  '.KCCCCCCK.',
  '.KKKKKKKK.',
  '..KSSSSK..',
  '..KSKKSK..',
  '..KSSSSK..',
  '.KKBBBBKK.',
  'KSKBBBBKSK',
  'KSKBBBBKSK',
  '.KKBBBBKK.',
  '..KNNNNK..',
  '..KNKKNK..',
  '.KKK..KKK.',
];
// Arc boss / rival fallback: a teal-capped trainer in an orange jacket
const RIVAL_PX = [
  '...KKKK...',
  '..KTTTTK..',
  '.KTTTTTTK.',
  'KKKKKKKKK.',
  '..KSSSSK..',
  '..KSKKSK..',
  '..KSSSSK..',
  '.KKOOOOKK.',
  'KSKOOOOKSK',
  'KSKOOOOKSK',
  '.KKOOOOKK.',
  '..KNNNNK..',
  '..KNKKNK..',
  '.KKK..KKK.',
];

function pixelCanvas(rows, cls) {
  const c = el('canvas', { class: cls, width: rows[0].length, height: rows.length, 'aria-hidden': 'true' });
  const g = c.getContext ? c.getContext('2d') : null;
  if (g) {
    rows.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        const col = PALETTE[row[x]];
        if (!col) continue;
        g.fillStyle = col;
        g.fillRect(x, y, 1, 1);
      }
    });
  }
  return c;
}

/** Copy a caller's sprite into our own canvas (so we never steal their node). */
function spriteFrom(src, fallback, cls) {
  const w = src && (src.width || src.naturalWidth || 0);
  const h = src && (src.height || src.naturalHeight || 0);
  if (w > 0 && h > 0) {
    const c = el('canvas', { class: cls, width: w, height: h, 'aria-hidden': 'true' });
    try {
      const g = c.getContext('2d');
      if (g) {
        g.imageSmoothingEnabled = false;
        g.drawImage(src, 0, 0);
        return c;
      }
    } catch { /* tainted / unsupported source: fall back below */ }
  }
  return pixelCanvas(fallback, `${cls} is-fallback`);
}

const reducedMotion = () =>
  typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

const hpLevel = (v) => (v > 50 ? 'hi' : v > 20 ? 'mid' : 'low');
const upper = (v, d) => String(v == null || v === '' ? d : v).toUpperCase();
const num = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);
const typeClass = (type) => `t-${String(type).toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;

/** Sanitise one move object (player or foe) into the battle.js move shape. */
const normMove = (m, i) => BX.normalizeMove(m, i);

/** Escape's target: the defensive / safest move (guard → pure heal → dazzle → fallback). */
function safestIndex(moves, fallback) {
  const find = (fn) => moves.findIndex(fn);
  for (const i of [
    find((m) => m.effect === 'guard'),
    find((m) => m.heal > 0 && !m.power),
    find((m) => m.heal > 0),
    find((m) => m.effect === 'dazzle'),
  ]) if (i >= 0) return i;
  return Math.max(0, Math.min(moves.length - 1, fallback));
}

/** Story Turn 1: the player's 4 earned Arc moves (padded with defaults), or null. */
function storyMoves(moves) {
  if (!Array.isArray(moves)) return null;
  const list = moves.filter((m) => m && m.label).slice(0, 4).map((raw, i) => {
    const m = normMove(raw, i);
    const line = raw.line;
    m.line = typeof line === 'function' ? (c) => String(line(c))
      : line ? () => String(line)
        : (c) => `${m.label}. The road to ${c} opens up.`;
    return m;
  });
  if (!list.length) return null;
  for (const d of MOVES_T1) if (list.length < 4 && !list.some((m) => m.id === d.id)) list.push(d);
  return list;
}

// ═══ Duels v2 "The Kit": what the screen reads from the engine ═══
// Every reader takes the battle state `b` (and an availableMoves() row) and
// tolerates a missing field, so the same screen runs on the pre-v2 engine.
//
// Player  b.player.momentum (or .mo) 0…max · max: b.player.momentumMax | E.MOMENTUM_MAX | 10
// Slot    availableMoves row a / move m:  cost  a.cost | m.cost
//         cooldown left  a.cooldownLeft | a.cdLeft | b.player.cooldowns[i]   (total: m.cooldown)
//         link ready     a.linkReady | a.linked | a.link === true            (rule: m.link {after, bonus})
//         rank 1–3       a.rank | m.rank        snack slot: m.snack | m.slot === 'snack' | m.source.kind === 'snack'
//         refusals       a.reason 'momentum'|'mo'|'cost' (short of MO) · 'cooldown'|'cd' · 'once'|'used'
// Breath  resolveTurn(b, E.CATCH_BREATH_INDEX | E.BREATH_INDEX) — the button exists only when one is exported
// Foe     b.foe.composure / composureMax (| maxComposure) · b.foe.weak [type | {type, revealed}] +
//         b.foe.revealed (| known) [types] · b.foe.flustered (turns or true | status.flustered)
// Intent  b.foe.intent | b.intent | E.foeIntent(b) → {move (object | index | id), label?, type?,
//         weight: LIGHT|HEAVY|HEAL|GUARD|HEX|CHARGE, turns? (| left), next? (LUCID's second), cancelled?} · b.foe.intentNext
// Events  intent {move, weight, turns?} · momentum {who, value, delta} · break {foe} · reveal {type}
//         link {tech, bonus?} · cooldown {tech, left} · composure {value, max} (optional; else hit.composure
//         or hit.weakHit) · status {status: 'flustered', on} — plus every pre-v2 event
export const WEIGHTS = ['LIGHT', 'HEAVY', 'HEAL', 'GUARD', 'HEX', 'CHARGE'];
const WEIGHT_WORD = {
  LIGHT: 'a light hit', HEAVY: 'a heavy hit', HEAL: 'a heal', GUARD: 'a guard', HEX: 'a status hex', CHARGE: 'a wind-up',
};
const KIT_MO_MAX = 10;
const ROMAN = ['', 'I', 'II', 'III'];
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const firstNum = (...vs) => { for (const v of vs) if (isNum(v)) return v; return null; };
const clampN = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const UP = (v) => String(v ?? '').toUpperCase();
const typeSet = (v) => new Set((v instanceof Set ? [...v] : Array.isArray(v) ? v : []).map(UP));
const REASON_MO = ['momentum', 'mo', 'cost'];
const REASON_CD = ['cooldown', 'cd', 'cooling'];
const REASON_ONCE = ['once', 'used', 'spent'];

/** Engine index for CATCH BREATH, or null when this engine has none. */
export function breathIndex(E = BX) {
  const v = E.CATCH_BREATH_INDEX ?? E.BREATH_INDEX;
  return v === undefined || v === null ? null : v;
}

/** Momentum { value, max } or null (pre-v2 engine: no momentum, no MO row). */
export function kitMomentum(b, E = BX) {
  const p = b?.player;
  const v = firstNum(p?.momentum, p?.mo);
  if (v === null) return null;
  const max = Math.max(1, Math.round(firstNum(p.momentumMax, E.MOMENTUM_MAX) ?? KIT_MO_MAX));
  return { value: clampN(Math.round(v), 0, max), max };
}

/** One technique slot's v2 state. Absent fields → null / 0 / false (drawn as today). */
export function kitSlot(b, a, i) {
  const m = a?.move || b?.player?.moves?.[i] || {};
  const p = b?.player || {};
  const cost = firstNum(a?.cost, m.cost);
  const cdLeft = Math.max(0, firstNum(a?.cooldownLeft, a?.cdLeft, p.cooldowns?.[i]) ?? 0);
  const rank = firstNum(a?.rank, m.rank);
  const reason = a?.reason || null;
  return {
    cost: cost === null ? null : Math.max(0, Math.round(cost)),
    cdLeft, cdTotal: Math.max(0, firstNum(m.cooldown) ?? 0),
    link: !!(a?.linkReady || a?.linked || a?.link === true),
    rank: rank === null ? 0 : clampN(Math.floor(rank), 1, 3),
    snack: !!(m.snack || m.slot === 'snack' || m.source?.kind === 'snack'),
    reason,
    short: REASON_MO.includes(reason),
    cooling: REASON_CD.includes(reason) || cdLeft > 0,
    once: REASON_ONCE.includes(reason),
  };
}

/** A move's weight when the engine didn't tag it (pre-v2 / LUCID peeks). */
export function guessWeight(m) {
  if (!m) return 'LIGHT';
  if ((m.heal > 0 || m.healFull || m.regen) && !(m.power > 0)) return 'HEAL';
  const fx = Array.isArray(m.effects) ? m.effects : m.effect ? [m.effect] : [];
  if (fx.includes('guard') || m.veil) return 'GUARD';
  if (m.inflict && !(m.power > 0)) return 'HEX';
  const dmg = (m.fixed || m.power || (m.powerRange ? m.powerRange[1] : 0)) * Math.max(1, m.hits || 1);
  return dmg >= 30 ? 'HEAVY' : 'LIGHT';
}

/** Any intent-shaped object (state, event, LUCID peek, clock) → { label, type, weight, turns, id, next } | null. */
export function normIntent(r, b, depth = 0) {
  if (!r || typeof r !== 'object') return null;
  const moves = b?.foe?.moves || [];
  let mv = r.move ?? r.moveIndex ?? r.index ?? null;
  if (isNum(mv)) mv = moves[mv] || null;
  else if (typeof mv === 'string') mv = moves.find((m) => m.id === mv) || { id: mv, label: UP(mv).replace(/_/g, ' ') };
  const label = UP(r.label || mv?.label || mv?.name || '');
  const weight = WEIGHTS.includes(UP(r.weight)) ? UP(r.weight) : guessWeight(mv);
  if (!label && !mv) return null;
  // LUCID's second intent: the engine commits it as b.intentNext (a move index)
  const committed = isNum(b?.intentNext) && b.intentNext >= 0 ? { move: b.intentNext } : null;
  const nextRaw = depth ? null : (r.next ?? b?.foe?.intentNext ?? committed);
  return {
    label: label || '???',
    type: r.type || mv?.type || null,
    weight,
    turns: firstNum(r.turns, r.left, r.turnsLeft),
    id: String(mv?.id || label),
    cancelled: !!r.cancelled,
    next: nextRaw ? normIntent(nextRaw, b, 1) : null,
  };
}

/** The foe's v2 state: composure, weak slots, flustered, committed intent. */
export function kitFoe(b, E = BX) {
  const f = b?.foe;
  if (!f) return null;
  // the engine keeps the current gems in f.comp and the full count in
  // f.composure (battleView renames them composure / composureMax)
  const live = isNum(f.comp);
  const composure = live ? f.comp : firstNum(f.composure);
  const max = firstNum(f.composureMax, f.maxComposure, live ? f.composure : null) ?? composure;
  const revealed = typeSet(f.revealed ?? f.known);
  const raw = Array.isArray(f.weak) ? f.weak : null;
  const weak = raw ? raw.map((w) => {
    const type = typeof w === 'string' ? UP(w) : w?.type ? UP(w.type) : null;
    const known = !!type && ((w && typeof w === 'object' && !!(w.revealed || w.known)) || revealed.has(type));
    return { type: known ? type : null, known };
  }) : null;
  const fl = f.flustered ?? f.status?.flustered;
  // (pre-v2: a LUCID peek commits b.foeNext, a move index — shown as the intent too)
  let intent = f.intent ?? b.intent ?? (isNum(b.foeNext) && b.foeNext >= 0 ? { move: b.foeNext } : null);
  if (!intent && typeof E.foeIntent === 'function') {
    try { intent = E.foeIntent(b); } catch { intent = null; }
  }
  return {
    composure: composure === null ? null : Math.max(0, Math.round(composure)),
    max: max === null ? null : Math.max(1, Math.round(max)),
    weak,
    flustered: fl === true || (isNum(fl) && fl > 0),
    intent: normIntent(intent, b),
  };
}

const AFTER_WORD = { guard: 'a guard', heal: 'a heal' };
const BONUS_WORDS = {
  power: (v) => `+${Math.round(v * 100)}% power`,
  cost: (v) => `${Math.abs(v)} MO cheaper`,
  hits: (v) => `+${v} hit${v === 1 ? '' : 's'}`,
  inflict: (v) => `inflicts ${STATUS_TAG[typeof v === 'object' ? v.status : v]?.[0] || UP(v?.status || v)}`,
  reveal: () => 'reveals a weakness',
  crit: () => 'sharper crits',
  refund: (v) => `${v} MO back`,
};
/** "+50% power, 2 MO back" from a link bonus. */
export function bonusWords(bonus) {
  if (!bonus || typeof bonus !== 'object') return '';
  return Object.entries(bonus).filter(([k, v]) => BONUS_WORDS[k] && v).map(([k, v]) => BONUS_WORDS[k](v)).join(', ');
}
function afterWords(after, moves) {
  const k = String(after || '');
  if (AFTER_WORD[k]) return AFTER_WORD[k];
  if (BX.TYPES?.includes?.(UP(k)) || /^[A-Z]+$/.test(k)) return `a ${UP(k)} move`;
  const m = (moves || []).find((x) => x?.id === k);
  return m ? m.label : UP(k).replace(/_/g, ' ');
}
const turnsWord = (n) => `${n} turn${n === 1 ? '' : 's'}`;

/** The focused technique, in plain words (detail strip + aria label). */
export function techWords(m, s, { eff = 'neutral', foe = 'the foe', moves = [], short = false } = {}) {
  const bits = [];
  if (s?.cooling && s.cdLeft > 0) bits.push(`Cooling down: ready in ${turnsWord(s.cdLeft)}.`);
  if (m.fixed > 0) bits.push(`Deals ${m.fixed} fixed damage.`);
  else if (m.powerRange) bits.push(`Power ${m.powerRange[0]} to ${m.powerRange[1]}.`);
  else if (m.power > 0) bits.push(`Power ${m.power}${m.hits > 1 ? `, hits ${m.hits} times` : ''}.`);
  if (m.healFull) bits.push('Restores all HP.');
  else if (m.heal > 0) bits.push(`Restores ${m.heal} HP.`);
  if (m.priority) bits.push('Goes first.');
  const note = m.desc || EFFECT_NOTE[m.effect] || INFLICT_NOTE[typeof m.inflict === 'object' ? m.inflict?.status : m.inflict]
    || (m.regen ? `Heals ${m.regen.hp} a turn for ${m.regen.turns} turns.` : '');
  if (note) bits.push(note);
  if (s?.cost !== null && s?.cost !== undefined && !s.short) bits.push(s.cost > 0 ? `Costs ${s.cost} MO.` : 'Free to use.');
  if (s?.cdTotal > 0) bits.push(`Cooldown ${turnsWord(s.cdTotal)}.`);
  if (m.link && typeof m.link === 'object') {
    const bw = bonusWords(m.link.bonus);
    bits.push(`Link: after ${afterWords(m.link.after, moves)}${bw ? `, ${bw}` : ''}.${s?.link ? ' Ready now.' : ''}`);
  }
  // (the card already shows ▲ STRONG / ▼ WEAK: the short form is for the strip)
  if (!short && eff === 'strong') bits.push(`Strong against ${foe}.`);
  else if (!short && eff === 'weak') bits.push(`Weak against ${foe}.`);
  return bits.join(' ');
}

/**
 * Arrow-key target by geometry (any grid shape): left / right stay on the
 * row; up / down take the nearest button that way, favouring the same
 * column. −1: none (no wrap).
 */
export function navTarget(rects, from, dx, dy) {
  const a = rects[from];
  if (!a) return -1;
  const ax = a.x + a.w / 2, ay = a.y + a.h / 2;
  let best = -1, score = Infinity;
  rects.forEach((r, i) => {
    if (i === from || !r || !(r.w > 0)) return;
    if (dx && !(r.y < a.y + a.h && r.y + r.h > a.y)) return; // left / right stay on the row
    const cx = r.x + r.w / 2 - ax, cy = r.y + r.h / 2 - ay;
    const along = dx ? cx * dx : cy * dy;
    if (along <= 2) return;
    const s = along + Math.abs(dx ? cy : cx) * 2.5;
    if (s < score) { score = s; best = i; }
  });
  return best;
}

/** Escape's target in the kit: a usable guard → CATCH BREATH → a pure heal → a heal → a dazzle → the first usable. */
export function kitCautious(slots) {
  const ok = (s) => s.usable;
  const find = (fn) => slots.findIndex((s) => ok(s) && fn(s));
  for (const i of [
    find((s) => s.kind === 'move' && (s.move.effect === 'guard' || s.move.effects?.includes?.('guard'))),
    find((s) => s.kind === 'breath'),
    find((s) => s.kind === 'move' && s.move.heal > 0 && !s.move.power),
    find((s) => s.kind === 'move' && s.move.heal > 0),
    find((s) => s.kind === 'move' && s.move.effect === 'dazzle'),
  ]) if (i >= 0) return i;
  return Math.max(0, slots.findIndex(ok));
}

// The v2 art, once per page, as CSS custom properties (data URLs)
let artVars = null;
function duelArtVars() {
  if (artVars) return artVars;
  artVars = {};
  try {
    const art = makeDuelUiArtHi();
    const url = (c) => `url("${c.toDataURL()}")`;
    for (const k of ['pipOn', 'pipOff', 'moOn', 'moOff', 'shard0', 'shard1', 'shard2']) artVars[`--art-${k}`] = url(art[k]);
    for (const w of WEIGHTS) artVars[`--art-i-${w.toLowerCase()}`] = url(art.intent[w]);
  } catch { /* headless: flat CSS fallbacks */ }
  return artVars;
}

export function createDuel(root, audio, cutscene = null) {
  root.hidden = true;

  // Polite live region, rebuilt inside each .duel-screen: outside an
  // aria-modal dialog VoiceOver / Safari treat it as inert.
  let live = null;
  const announce = (msg) => { if (live) live.textContent = msg; };

  let resolveRun = null;   // settles the current run() / battle() promise
  let fallback = null;     // what an interrupted run settles with
  let token = 0;           // bumps on every run / finish; stale scripts bail out
  let lastFocus = null;
  const waiters = new Set();
  const timers = new Set();

  // Per-run DOM refs
  let ui = null;
  // Current interactive beat
  let beat = null;         // { kind: 'say'|'pick', ... }
  let beatAt = 0;
  // After the 2026 snap the duel makes no sound of its own: no typing blips,
  // no cursor, no select (audio.hush cuts everything else)
  let mute = false;

  // ── async plumbing ──
  function wait(executor) {
    return new Promise((res) => {
      const done = (v) => { if (!waiters.has(done)) return; waiters.delete(done); res(v); };
      waiters.add(done);
      executor(done);
    });
  }
  function later(fn, ms) {
    const id = setTimeout(() => { timers.delete(id); fn(); }, ms);
    timers.add(id);
    return id;
  }
  const sleep = (ms) => wait((done) => later(done, ms));
  function cancelAll() {
    for (const id of timers) clearTimeout(id);
    timers.clear();
    for (const done of [...waiters]) done(CANCEL);
    beat = null;
  }

  /** Restart a one-shot CSS animation class on a node. */
  function pulse(node, cls, ms) {
    if (!node) return;
    node.classList.remove(cls);
    void node.offsetWidth; // reflow so the animation replays
    node.classList.add(cls);
    later(() => node.classList.remove(cls), ms);
  }

  // ── HP bars (absolute HP; percentages only drive the colour) ──
  function paintHp(side, v) {
    const s = ui[side];
    const hp = Math.max(0, Math.min(s.max, v));
    const pct = s.max > 0 ? (hp / s.max) * 100 : 0;
    s.fill.style.width = `${pct}%`;
    s.bar.dataset.level = hpLevel(pct);
    s.bar.setAttribute('aria-valuenow', String(Math.round(hp)));
    if (s.num) s.num.textContent = `${Math.round(hp)}/${s.max}`;
    s.hp = hp;
  }
  function drainHp(side, to, ms = 900, stopAt = null) {
    const from = ui[side].hp;
    // stopAt: drain toward `to` on the same curve, but halt there (Chapter 7's held tendon)
    const halt = stopAt != null && stopAt > to ? stopAt : null;
    if (reducedMotion() || ms <= 0) { paintHp(side, halt ?? to); return Promise.resolve(); }
    // Timer-driven (not rAF) so a hidden tab or a paused frame loop can
    // never stall the battle; ~30 fps steps read as a handheld HP tick.
    return wait((done) => {
      const t0 = performance.now();
      const frame = () => {
        const k = Math.min(1, (performance.now() - t0) / ms);
        // ease-out, stepped to whole HP so the counter ticks like a handheld
        const v = Math.round(from + (to - from) * (1 - (1 - k) * (1 - k)));
        if (halt != null && v <= halt) { paintHp(side, halt); done(); return; }
        paintHp(side, v);
        if (k < 1) later(frame, HP_TICK_MS);
        else done();
      };
      frame();
    });
  }

  // ── Narration ──
  /** from: msg[0…from) is already on screen (the kit appends a result under its "goes for" line). */
  function say(msg, { auto = 0, from = 0 } = {}) {
    audio.narration?.(true); // −3 dB under duel text, held across adjoining lines
    return wait((done) => {
      const instant = reducedMotion();
      const charMs = ui.kit ? KIT_CHAR_MS : CHAR_MS;
      const stopMul = ui.kit ? 3 : 5;
      if (ui.kit) idleKit();
      else ui.moves.hidden = true;
      ui.cmd.classList.remove('is-choosing');
      ui.next.hidden = true;
      announce(msg.slice(from));
      let shown = instant ? msg.length : Math.max(0, Math.min(msg.length, from));
      ui.text.textContent = msg.slice(0, shown);
      const b = { kind: 'say', typed: instant, done };
      beat = b;
      beatAt = performance.now();
      focusScreen();

      const finishTyping = () => {
        if (beat !== b) return;
        b.typed = true;
        ui.text.textContent = msg;
        ui.next.hidden = !!auto;
        if (auto) later(() => { if (beat === b) { beat = null; done(); } }, auto);
      };
      b.skip = finishTyping;
      const tick = () => {
        if (beat !== b || b.typed) return;
        shown = Math.min(msg.length, shown + 1);
        ui.text.textContent = msg.slice(0, shown);
        if (!mute && shown % 3 === 1 && msg[shown - 1] !== ' ') audio.play('blip');
        if (shown < msg.length) later(tick, /[.!…]/.test(msg[shown - 1]) ? charMs * stopMul : charMs);
        else finishTyping();
      };
      if (instant) finishTyping(); else later(tick, 40);
    });
  }

  // ── Move menu ──
  function paintMoves() {
    const b = beat;
    if (!b || b.kind !== 'pick') return;
    b.btns.forEach((btn, i) => {
      const on = i === b.active;
      btn.classList.toggle('is-active', on);
      btn.tabIndex = on ? 0 : -1;
    });
    // Move Detail strip follows the cursor (visual only — each button's label carries it)
    if (b.kit) {
      const d = b.details[b.active];
      ui.detailH.textContent = d?.head || '';
      ui.detailB.textContent = d?.body || '';
    } else if (b.details) {
      const d = b.details[b.active];
      ui.desc.textContent = d ? `${b.labels[b.active]} · ${d}` : b.labels[b.active];
    }
  }
  function moveCursor(i, { focus = true, sound = true } = {}) {
    const b = beat;
    if (!b || b.kind !== 'pick' || i === b.active) return;
    b.active = (i + b.btns.length) % b.btns.length;
    if (sound && !mute) audio.play('cursor');
    paintMoves();
    if (focus) b.btns[b.active]?.focus({ preventScroll: true });
  }
  function pickNow(i) {
    const b = beat;
    if (!b || b.kind !== 'pick') return;
    if (performance.now() - beatAt < GUARD_MS) return;
    // The kit refuses a cooling / unaffordable card on the spot (the detail strip
    // says why) — unless nothing is usable, when the engine's STRUGGLE takes over
    if (b.kit && b.refuse?.[i]) {
      if (i !== b.active) moveCursor(i, { sound: false });
      if (!mute) audio.play('bump');
      pulse(b.btns[i], 'is-nope', 320);
      return;
    }
    b.active = i;
    paintMoves();
    beat = null;
    if (!mute) audio.play('select');
    b.done(i);
  }

  // ── The Kit (battle): technique cards + CATCH BREATH + snack + LUCID ──
  // One stable panel: built before the first line, dimmed (inert) while the
  // round plays, live again for each pick — the layout never jumps.

  /** Cost pips / FREE / cooldown badge for one card. */
  // How hard a card hits, at a glance: "34", "8×3", "+22" (a heal), "12–30" (a range)
  function powerNode(m) {
    let text = '';
    let kind = 'hit';
    if (m.fixed > 0) text = String(m.fixed);
    else if (m.powerRange) text = `${m.powerRange[0]}–${m.powerRange[1]}`;
    else if (m.power > 0) text = m.hits > 1 ? `${m.power}×${m.hits}` : String(m.power);
    else if (m.healFull) { text = 'FULL'; kind = 'heal'; }
    else if (m.heal > 0) { text = `+${m.heal}`; kind = 'heal'; }
    if (!text) return null;
    return el('span', { class: `duel-tech-pow px is-${kind}`, 'aria-hidden': 'true', text });
  }

  function costNode(s) {
    if (s.cooling && s.cdLeft > 0) return el('span', { class: 'duel-tech-cd px', 'aria-hidden': 'true', text: `CD ${s.cdLeft}` });
    if (s.cost === null) return null;
    if (s.cost === 0) return el('span', { class: 'duel-tech-free px', 'aria-hidden': 'true', text: 'FREE' });
    return el('span', { class: 'duel-tech-pips', 'aria-hidden': 'true', dataset: { cost: String(s.cost) } },
      Array.from({ length: Math.min(8, s.cost) }, () => el('i')));
  }

  /**
   * Cards for every slot. slot: { kind: 'move'|'breath'|'lucid', index, move, a, s, usable }.
   * → { btns, details: [{head, body}], refuse: bool[] }
   */
  function renderKit(slots, { foeName = '', mo = null, moves = [] } = {}) {
    clear(ui.kitGrid);
    clear(ui.kitRow);
    const anyUsable = slots.some((x) => x.usable);
    const details = [];
    const refuse = [];
    const wire = kitWire;
    const caret = kitCaret;
    const btns = slots.map((x, k) => {
      if (x.kind === 'breath') {
        details.push({ head: 'CATCH BREATH', body: x.desc });
        refuse.push(false);
        return el('button', {
          type: 'button', class: 'duel-move duel-tech is-breath', dataset: { move: 'breath' },
          'aria-label': `CATCH BREATH. ${x.desc}`, ...wire(k),
        }, caret(), el('span', { class: 'duel-move-lbl px', text: 'CATCH BREATH' }),
        el('span', { class: 'duel-move-meta', 'aria-hidden': 'true' },
          el('span', { class: 'duel-tech-pill is-mo px', text: '+3 MO' }),
          el('span', { class: 'duel-tech-pill px', text: '−25% DMG' })));
      }
      if (x.kind === 'lucid') {
        details.push({ head: BOOT.lucidBtn, body: BOOT.lucidDesc });
        refuse.push(false);
        return el('button', {
          type: 'button', class: 'duel-move duel-tech is-lucid', dataset: { move: 'lucid' },
          'aria-label': `${BOOT.lucidBtn}. ${BOOT.lucidDesc}`, ...wire(k),
        }, caret(), el('span', { class: 'duel-move-lbl px', text: BOOT.lucidBtn }),
        el('span', { class: 'duel-move-meta', 'aria-hidden': 'true' }, el('span', { class: 'duel-tech-pill px', text: 'ONCE' })));
      }
      const m = x.move;
      const s = x.s;
      const a = x.a || {};
      const eff = a.eff || 'neutral';
      const reason = a.reason || null;
      const pp = m.pp && Number.isInteger(a.ppLeft) ? `PP ${a.ppLeft}/${m.pp}` : '';
      const why = reason === 'redtape' ? TURN_TEXT.repeat
        : reason === 'seated' ? BOOT.seated
          : reason === 'pp' ? TURN_TEXT.empty
            : s.short ? `Needs ${s.cost} MO${mo ? `, you have ${mo.value}` : ''}.`
              : s.once ? ONCE_LINE
                : reason === 'nothing' ? NOTHING_LINE
                  : '';
      const words = { eff, foe: foeName || 'the foe', moves };
      const body = [why, techWords(m, s, { ...words, short: true })].filter(Boolean).join(' ');
      const spoken = [why, techWords(m, s, words)].filter(Boolean).join(' ');
      const head = [m.label, m.type, s.rank ? `RANK ${ROMAN[s.rank]}` : '', s.link ? 'LINK' : '', pp].filter(Boolean).join(' · ');
      details.push({ head, body });
      refuse.push(!x.usable && anyUsable);
      const spent = !x.usable;
      const hint = EFF_HINT[eff] ? el('span', { class: `duel-move-eff px is-${eff}`, text: EFF_HINT[eff] }) : null;
      return el('button', {
        type: 'button',
        class: `duel-move duel-tech ${typeClass(m.type)}${spent ? ' is-spent' : ''}${reason === 'redtape' ? ' is-taped' : ''}`
          + `${s.cooling ? ' is-cool' : ''}${s.short ? ' is-short' : ''}${s.link ? ' is-link' : ''}${s.snack ? ' is-snack' : ''}`,
        'aria-label': `${m.label}, ${m.type} technique${s.rank ? `, rank ${s.rank}` : ''}${s.link ? ', link ready' : ''}${pp ? `, ${pp}` : ''}. ${spoken}${spent ? ' Not usable now.' : ''}`,
        'aria-disabled': spent ? 'true' : null,
        dataset: { move: m.id, eff, index: String(x.index) },
        ...wire(k),
      },
      caret(),
      el('span', { class: 'duel-move-lbl px', text: m.label }),
      s.rank ? el('span', { class: 'duel-tech-rank px', 'aria-hidden': 'true', dataset: { rank: String(s.rank) }, text: ROMAN[s.rank] } ) : null,
      el('span', { class: 'duel-move-meta', 'aria-hidden': 'true' },
        el('span', { class: 'duel-move-type px', text: m.type }), powerNode(m), hint,
        pp ? el('span', { class: 'duel-move-pp px', text: `${a.ppLeft}/${m.pp}` }) : null),
      costNode(s),
      s.link ? el('span', { class: 'duel-tech-link px', 'aria-hidden': 'true', text: 'LINK' }) : null);
    });
    btns.forEach((btn, k) => (slots[k].kind === 'move' && !slots[k].s.snack ? ui.kitGrid : ui.kitRow).append(btn));
    ui.kitGrid.dataset.n = String(ui.kitGrid.childElementCount);
    ui.kitRow.hidden = !ui.kitRow.firstChild;
    // keyboard / Tab order follows what the eye sees: the grid, then the bottom row
    const order = [...ui.kitGrid.children, ...ui.kitRow.children];
    const idx = order.map((n) => btns.indexOf(n));
    return {
      btns: idx.map((k) => btns[k]), details: idx.map((k) => details[k]), refuse: idx.map((k) => refuse[k]),
      slots: idx.map((k) => slots[k]),
    };
  }

  /** Pointer wiring for the k-th card (hover focuses; a touch focuses first, a second tap commits). */
  function kitWire(k) {
    // the card's place in the pick (renderKit reorders the cards for the eye:
    // the grid, then the bottom row), looked up from the card itself
    const at = (e) => { const i = beat?.btns?.indexOf?.(e.currentTarget) ?? -1; return i >= 0 ? i : k; };
    return {
      onpointerenter: (e) => { if (e.pointerType !== 'touch') moveCursor(at(e), { focus: false }); },
      onclick: (e) => {
        e.stopPropagation();
        if (beat?.kind !== 'pick') { advance(); return; }
        const i = at(e);
        if (e.pointerType === 'touch' && beat?.active !== i) moveCursor(i);
        else pickNow(i);
      },
    };
  }
  const kitCaret = () => el('span', { class: 'duel-caret', 'aria-hidden': 'true', text: '▶' });

  /**
   * The 2026 duel's Turn 3: what is left after the snap. Plain cards (a name
   * and nothing else) where the kit was; the drained bottom row keeps its
   * space, so nothing moves. → a renderKit-shaped view.
   */
  function renderBare(list, words = {}) {
    clear(ui.kitGrid);
    const details = [];
    const btns = list.map((m, k) => {
      const body = words[m.id] || '';
      details.push({ head: m.label, body });
      return el('button', {
        type: 'button', class: 'duel-move duel-tech is-bare', dataset: { move: m.id },
        'aria-label': `${m.label}.${body ? ` ${body}` : ''}`, ...kitWire(k),
      }, kitCaret(), el('span', { class: 'duel-move-lbl px', text: m.label }));
    });
    ui.kitGrid.append(...btns);
    ui.kitGrid.dataset.n = String(btns.length);
    ui.kitRow.inert = true;
    return { btns, details, refuse: btns.map(() => false), slots: list };
  }

  /** Narration time: the panel stays, dimmed and inert (clicks fall through to advance). */
  function idleKit() {
    ui.moves.hidden = !ui.kitGrid.firstChild;
    ui.moves.classList.add('is-idle');
    ui.moves.inert = true;
    ui.text.hidden = false;
    ui.detail.hidden = true;
    for (const n of ui.moves.querySelectorAll('.is-active')) n.classList.remove('is-active');
  }

  /** → index into `slots` as reordered by renderKit (see the `slots` it hands back). */
  function pickKit(view, prompt, cautious, start, ariaPrompt = prompt) {
    audio.narration?.(false);
    return wait((done) => {
      const { btns, details, refuse } = view;
      ui.kitHead.textContent = prompt;
      ui.moves.setAttribute('aria-label', ariaPrompt);
      ui.moves.classList.remove('is-idle');
      ui.moves.inert = false;
      ui.moves.hidden = false;
      ui.text.hidden = true;
      ui.detail.hidden = false;
      ui.next.hidden = true;
      ui.cmd.classList.add('is-choosing');
      const active = Math.max(0, Math.min(btns.length - 1, start | 0));
      beat = { kind: 'pick', kit: true, btns, active, cautious, done, details, refuse, labels: [] };
      beatAt = performance.now();
      paintMoves();
      btns[active].focus({ preventScroll: true });
    });
  }

  // Narration owns focus on the dialog itself (a hidden move button can't hold it)
  function focusScreen() {
    if (ui && document.activeElement !== ui.screen) ui.screen.focus({ preventScroll: true });
  }

  // ── Input ──
  function advance() {
    const b = beat;
    if (!b) return;
    if (performance.now() - beatAt < GUARD_MS) return;
    if (b.kind === 'pick') { pickNow(b.active); return; }
    if (!b.typed) { b.skip(); return; }
    beat = null;
    if (!mute) audio.play('cursor');
    b.done();
  }
  function cancelKey() {
    const b = beat;
    if (!b) return;
    if (b.kind === 'pick') {
      // First press only moves the cursor to the cautious move; a second confirms
      if (b.active !== b.cautious) moveCursor(b.cautious);
      else pickNow(b.cautious);
    } else advance();
  }

  // Keep focus inside the dialog even if something else grabs it
  function onFocusIn(e) {
    if (!resolveRun || !ui || root.contains(e.target)) return;
    const b = beat;
    if (b && b.kind === 'pick') b.btns[b.active]?.focus({ preventScroll: true });
    else ui.screen.focus({ preventScroll: true });
  }

  // ── Build ──
  function hudBox(side, name, level, sub, max, passive, type = null) {
    const fill = el('i', { class: 'duel-hp-fill' });
    const bar = el('span', {
      class: 'duel-hp-bar', role: 'meter', 'aria-valuemin': '0', 'aria-valuemax': String(max), 'aria-valuenow': String(max),
      'aria-label': `${name} HP`, dataset: { level: 'hi' },
    }, fill);
    const numEl = side === 'player' ? el('span', { class: 'duel-hp-num px', text: `${max}/${max}` }) : null;
    const status = el('span', { class: 'duel-status px', hidden: true, text: side === 'player' ? 'INJURED' : '' });
    const nameEl = el('span', { class: 'duel-hud-name px', text: name });
    const typeEl = type ? el('span', { class: `duel-hud-type px ${typeClass(type)}`, 'aria-label': `${type} type`, text: type }) : null;
    const box = el('div', { class: `duel-hud ${side}` },
      el('div', { class: 'duel-hud-row' },
        nameEl,
        status,
        el('span', { class: 'duel-hud-lv px', text: `LV ${level}` })),
      sub || typeEl ? el('div', { class: 'duel-hud-sub px' }, typeEl, sub ? el('span', { text: sub }) : null) : null,
      passive ? el('div', {
        class: 'duel-passive px', title: passive.desc || null,
        'aria-label': `Traveler style: ${passive.name}${passive.desc ? `. ${passive.desc}` : ''}`,
        text: `★ ${passive.name}`,
      }) : null,
      el('div', { class: 'duel-hp' },
        el('span', { class: 'duel-hp-tag px', 'aria-hidden': 'true', text: 'HP' }),
        bar),
      numEl);
    return { box, fill, bar, num: numEl, status, nameEl, typeEl, hp: max, max };
  }

  /** MOMENTUM: 10 cells under Youssef's HP (hidden until the engine reports momentum). */
  function moRow(max) {
    const pips = Array.from({ length: max }, () => el('i', { class: 'duel-mo-pip' }));
    const numEl = el('span', { class: 'duel-mo-num px', 'aria-hidden': 'true', text: '0' });
    const row = el('div', {
      class: 'duel-mo', role: 'meter', hidden: true,
      'aria-label': 'Momentum', 'aria-valuemin': '0', 'aria-valuemax': String(max), 'aria-valuenow': '0',
    },
    el('span', { class: 'duel-mo-tag px', 'aria-hidden': 'true', text: 'MO' }),
    el('span', { class: 'duel-mo-pips', 'aria-hidden': 'true' }, pips),
    numEl);
    return { row, pips, num: numEl, value: 0, max };
  }

  /** COMPOSURE gems + WEAK slots under the foe's HP (each hidden until reported). */
  function foeKitRow(name) {
    const comp = el('span', {
      class: 'duel-comp', role: 'meter', hidden: true,
      'aria-label': `${name} composure`, 'aria-valuemin': '0', 'aria-valuemax': '0', 'aria-valuenow': '0',
    });
    const weak = el('span', { class: 'duel-weak', role: 'img', hidden: true, 'aria-label': '' },
      el('span', { class: 'duel-weak-tag px', 'aria-hidden': 'true', text: 'WEAK' }));
    const row = el('div', { class: 'duel-foekit', hidden: true }, comp, weak);
    return { row, comp, weak, pips: [], slots: [], value: null, max: 0 };
  }

  /** The foe's INTENT bubble over its head (a countdown clock is a CHARGE intent). */
  function intentBubble() {
    const ico = el('i', { class: 'duel-intent-ico', 'aria-hidden': 'true' });
    const name = el('span', { class: 'duel-intent-name px' });
    const weight = el('span', { class: 'duel-intent-w px' });
    const type = el('span', { class: 'duel-intent-type px', hidden: true });
    const clock = el('span', { class: 'duel-clock px', hidden: true },
      el('b', { class: 'duel-clock-n' }), el('small', { class: 'duel-clock-l', text: 'LEFT' }));
    const next = el('span', { class: 'duel-intent-next px', hidden: true });
    const box = el('div', { class: 'duel-intent', role: 'img', hidden: true, 'aria-label': '' },
      ico,
      el('span', { class: 'duel-intent-body' }, name, el('span', { class: 'duel-intent-tags' }, weight, type), next),
      clock);
    return { box, ico, name, weight, type, clock, next };
  }

  function build({ playerName, level, rivalCanvas, playerCanvas, foe, me, passive, title, foePx, venue = '', kit = false }) {
    clear(root);
    const foeHud = hudBox('foe', foe.name, foe.level, foe.sub, foe.max, null, foe.type || null);
    const meHud = hudBox('player', playerName, level, null, me.max, passive);
    const mo = moRow(KIT_MO_MAX);
    const fk = foeKitRow(foe.name);
    meHud.box.append(mo.row);
    foeHud.box.append(fk.row);
    const intent = intentBubble();
    // rivalCanvas: one canvas, or [frame0, frame1] for a two-frame idle
    const frames = (Array.isArray(rivalCanvas) ? rivalCanvas : [rivalCanvas]).filter(Boolean);
    const foeSprite = spriteFrom(frames[0], foePx, 'duel-sprite');
    const foeMon = el('div', { class: 'duel-mon foe' }, foeSprite);
    // Upgrade tiny 16×20 overworld player sprite to 64×64 GBA/DS Pokémon back-sprite
    let pSrc = playerCanvas;
    if (pSrc && (pSrc.width || 0) <= 24) {
      try { pSrc = makeYoussefBackSpriteHi(); } catch { /* headless fallback */ }
    }
    const meMon = el('div', { class: 'duel-mon player' }, spriteFrom(pSrc, TRAINER_PX, 'duel-sprite'));

    const isNight = typeof document !== 'undefined' && document.documentElement.getAttribute('data-theme') !== 'day';
    const bgCanvas = makeDuelBackdropHi(venue, isNight);
    bgCanvas.className = 'duel-bg';
    bgCanvas.setAttribute('aria-hidden', 'true');
    const arena = el('div', { class: `duel-arena has-pixel-bg ${venue}` },
      el('span', { class: 'duel-sky', 'aria-hidden': 'true' }, bgCanvas),
      el('span', { class: 'duel-plat foe', 'aria-hidden': 'true' }),
      el('span', { class: 'duel-plat player', 'aria-hidden': 'true' }),
      foeMon, meMon, foeHud.box, meHud.box, intent.box,
      el('span', { class: 'duel-linkpop px', 'aria-hidden': 'true', hidden: true, text: 'LINK' }),
      el('span', { class: 'duel-redflash', 'aria-hidden': 'true' }),
      el('span', { class: 'duel-banner px', 'aria-hidden': 'true', hidden: true }),
      el('span', { class: 'duel-blackout', 'aria-hidden': 'true' }));

    const text = el('p', { class: 'duel-text', 'aria-hidden': 'true' });
    const next = el('span', { class: 'duel-next', 'aria-hidden': 'true', text: '▼', hidden: true });
    // Kit: the narration box doubles as the focused technique's detail strip
    const detailH = el('p', { class: 'duel-detail-h px', 'aria-hidden': 'true' });
    const detailB = el('p', { class: 'duel-detail-b', 'aria-hidden': 'true' });
    const detail = el('div', { class: 'duel-detail', hidden: true }, detailH, detailB);
    const box = el('div', { class: 'duel-box' }, text, kit ? detail : null, next);
    const desc = el('p', { class: 'duel-desc', 'aria-hidden': 'true', hidden: true });
    const kitHead = el('p', { class: 'duel-kit-head px', 'aria-hidden': 'true' });
    const kitGrid = el('div', { class: 'duel-kit-grid' });
    const kitRow = el('div', { class: 'duel-kit-row', hidden: true });
    const moves = el('div', { class: `duel-moves${kit ? ' duel-kit is-idle' : ''}`, role: 'group', hidden: true },
      kit ? [kitHead, kitGrid, kitRow] : null);
    const cmd = el('div', { class: `duel-cmd${kit ? ' is-kit' : ''}` }, box, moves);

    const titleId = 'duel-title';
    const screen = el('div', {
      class: `duel-screen${kit ? ' is-kit' : ''}`, role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': titleId, tabindex: '-1',
    },
    el('h2', { class: 'sr-only', id: titleId, text: `${title}: ${playerName} versus ${foe.name}` }),
    arena, cmd);
    if (kit) for (const [k, v] of Object.entries(duelArtVars())) screen.style.setProperty(k, v);
    live = el('p', { class: 'sr-only', 'aria-live': 'polite', 'aria-atomic': 'true' });
    screen.append(live);

    // Click / tap anywhere on the battle (but not a move button) advances narration
    screen.addEventListener('click', () => { if (beat && beat.kind === 'say') advance(); });

    const shutter = el('div', { class: 'duel-shutter', 'aria-hidden': 'true' },
      Array.from({ length: 8 }, (_, i) => el('i', { style: { '--i': String(i) } })));

    root.append(screen, shutter);
    ui = {
      screen, arena, cmd, box, text, next, moves, desc, shutter, foeMon, meMon, foe: foeHud, player: meHud,
      banner: arena.querySelector('.duel-banner'),
      linkpop: arena.querySelector('.duel-linkpop'),
      clock: intent.clock,
      kit, detail, detailH, detailB, kitHead, kitGrid, kitRow, mo, fk, intent,
    };
    paintHp('foe', foe.hp);
    paintHp('player', me.hp);
    animateFoe(foeSprite, frames, foePx);
  }

  /** Alternate the foe's two frames (timers die with cancelAll / finish). */
  function animateFoe(target, frames, foePx) {
    if (frames.length < 2 || reducedMotion() || target.classList.contains('is-fallback')) return;
    const alt = spriteFrom(frames[1], foePx, 'duel-sprite');
    if (alt.classList.contains('is-fallback') || alt.width !== target.width || alt.height !== target.height) return;
    const base = spriteFrom(frames[0], foePx, 'duel-sprite'); // a detached copy of frame 0
    const g = target.getContext('2d');
    if (!g) return;
    g.imageSmoothingEnabled = false;
    let k = 0;
    const tick = () => {
      if (!ui || ui.foeMon.firstChild !== target) return;
      if (ui.still) { later(tick, FRAME_MS); return; } // a held frame holds the foe too
      k ^= 1;
      g.clearRect(0, 0, target.width, target.height);
      g.drawImage(k ? alt : base, 0, 0);
      later(tick, FRAME_MS);
    };
    later(tick, FRAME_MS);
  }

  // ── Shared script pieces ──
  /** Wrap a script promise: bail out on cancel / a newer run. */
  const stepper = (t) => async (p) => {
    const v = await p;
    if (t !== token || v === CANCEL) throw CANCEL;
    return v;
  };
  // Animations run alongside narration; mark them handled now, await them later
  const side = (fn) => { const p = fn(); p.catch(() => {}); return p; };

  /** Intro: dark-gold shutter wipe + battle cue, then both sides slide in. */
  async function intro(step) {
    audio.play('battleStart');
    if (!reducedMotion()) {
      ui.shutter.classList.add('is-on');
      await step(sleep(SHUTTER_MS));
    }
    ui.shutter.hidden = true;
    ui.arena.classList.add('is-in');
    // Drop the slide-in once it has played (0.35s delay + 0.35s HUD), so a later
    // one-shot pulse (lunge / heal / buff) can never re-trigger the intro animation
    const arena = ui.arena;
    later(() => arena.classList.remove('is-in'), INTRO_MS);
  }

  async function close(step, value) {
    audio.narration?.(false);
    root.classList.add('is-closing');
    await step(sleep(reducedMotion() ? 0 : CLOSE_MS));
    finish(value);
  }

  // ── Story script (run): Chapter 5's game point on the Duels v2 screen ──
  // The same three turns as ever, staged with the kit, the MO bar and the
  // intent bubble every other duel has taught by now — so that losing them
  // reads. The snap itself is the push-off: no lunge from RIVAL FATE.
  async function script(t, opts) {
    const step = stepper(t);
    const name = opts.playerName;
    const city = opts.city;
    const rm = reducedMotion;
    const pause = (ms) => step(sleep(ms));
    const moves1 = opts.moves || MOVES_T1;
    let mo = SNAP.mo;

    // RIVAL FATE's plan: unreadable, on an hourglass that runs out at the push-off
    const plan = (turns, label = FATE26.intent, type = null) => ({ id: 'fate26', label, type, weight: 'CHARGE', turns, next: null });
    const costOf = (m, i) => (isNum(m.cost) ? clampN(Math.round(m.cost), 0, 8) : MOVES_T1[i]?.cost ?? 1);
    const slotsNow = () => [
      ...moves1.map((m, i) => {
        const cost = costOf(m, i);
        const short = cost > mo;
        const move = m.desc || !FATE26.cards[m.id] ? m : { ...m, desc: FATE26.cards[m.id] };
        return {
          kind: 'move', index: i, move, a: { reason: short ? 'mo' : null },
          s: { cost, cdLeft: 0, cdTotal: 0, link: false, rank: 0, snack: false, reason: short ? 'mo' : null, short, cooling: false, once: false },
          usable: !short,
        };
      }),
      { kind: 'breath', usable: true, desc: BREATH_DESC },
    ];
    const kitNow = () => renderKit(slotsNow(), { foeName: FOE.name, mo: { value: mo, max: KIT_MO_MAX }, moves: moves1 });
    async function turnPick() {
      const view = kitNow();
      const prompt = `${name}'s move.`;
      const k = await step(pickKit(view, prompt, kitCautious(view.slots), 0, `${prompt} Momentum ${mo} of ${KIT_MO_MAX}. ${FOE.name}'s plan can't be read.`));
      return view.slots[k];
    }
    const setMo = (v) => { mo = clampN(v, 0, KIT_MO_MAX); paintMo(mo); };
    const gone = (node) => node?.classList.add('is-gone');

    /** The push-off: plant, the first frame of the rise… and the frame holds. */
    async function snap() {
      ui.text.textContent = '';
      ui.next.hidden = true;
      if (!rm()) {
        ui.meMon.classList.add('is-pushoff');
        await pause(SNAP.plantMs);
      }
      // the held frame: everything stops, one crack, then the sound drops out
      ui.still = true;
      ui.arena.classList.add('is-held');
      pulse(ui.meMon, 'is-snapflash', 90);
      audio.play('heelSnap');
      audio.hush?.(true, { delay: SNAP.cutAfter, fade: 0.04 });
      mute = true;
      announce('A crack.');
      // the hourglass runs out: the plan has a name now
      paintIntent(plan(1, 'ACHILLES SNAP', 'FATE'), FOE.name, { animate: false });
      ui.intent.box.classList.remove('is-last');
      ui.intent.box.classList.add('is-named');
      ui.intent.clock.querySelector('.duel-clock-n').textContent = '00';
      await pause(SNAP.holdMs);
      // the frame lets go: the foot gives, the colour goes, the bar falls in silence
      ui.arena.classList.remove('is-held');
      ui.still = false;
      ui.arena.classList.add('is-drained');
      ui.meMon.classList.remove('is-pushoff');
      if (!rm()) ui.meMon.classList.add('is-buckle');
      const fall = drainHp('player', 15, SNAP.hpMs);
      later(() => {
        if (t !== token) return;
        ui.player.status.hidden = false;
        ui.player.box.classList.add('is-injured');
      }, rm() ? 0 : 700);
      await step(say(`${FOE.name} goes for ACHILLES SNAP.`, { auto: rm() ? 1100 : 1500 }));
      await step(say(`A crack like a broomstick breaking. You turn to see who kicked your heel.`));
      await step(fall);
      ui.player.status.hidden = false;
      ui.player.box.classList.add('is-injured');
    }

    /** The UI drains away in order: the kit, the MO bar, Fate's gems, the plan. */
    async function drainUi() {
      for (const card of [...ui.kitGrid.children, ...ui.kitRow.children]) { gone(card); await pause(SNAP.cardMs); }
      gone(ui.moves); // the panel's frame goes too; its space stays (nothing below jumps)
      await pause(SNAP.partMs);
      for (let v = ui.mo.value; v > 0; v--) {
        ui.mo.pips[v - 1]?.classList.remove('is-on');
        ui.mo.num.textContent = String(v - 1);
        await pause(SNAP.moMs);
      }
      ui.mo.value = 0;
      ui.mo.row.setAttribute('aria-valuenow', '0');
      gone(ui.mo.row);
      await pause(SNAP.partMs);
      for (const gem of [...ui.fk.pips].reverse()) { gone(gem); await pause(SNAP.gemMs); }
      gone(ui.fk.row);
      await pause(SNAP.partMs);
      gone(ui.intent.box);
      await pause(SNAP.partMs * 2);
    }

    try {
      // the panel, MO and Fate's gems are drawn before the first line (no jump at the first pick)
      kitNow();
      idleKit();
      paintMo(mo, { animate: false });
      paintComp(SNAP.comp, SNAP.comp, { animate: false });
      paintWeak([{ type: null, known: false }, { type: null, known: false }], { animate: false });
      ui.fk.weak.setAttribute('aria-label', `${FOE.name}: weaknesses unknown`);
      await intro(step);

      // Chapter 5 re-sets only this opening line (the dark court); the rest is unchanged
      await step(say(opts.opening || `The road to ${city} goes quiet. Someone is standing in it.`));
      await step(say(`${FOE.name} steps onto the court.`));
      paintIntent(plan(2), FOE.name);
      await pause(rm() ? 300 : 520);

      // ── Turn 1: the 4 earned Arc moves when given, else the classic set ──
      const s1 = await turnPick();
      const breath1 = s1.kind === 'breath';
      const m1 = breath1 ? { id: 'breath', label: 'CATCH BREATH', type: 'SOUL', heal: 1 } : s1.move;
      // Fate remembers the opener (Chapter 7 quotes it back)
      try { opts.onOpener?.({ id: m1.id, label: m1.label, type: m1.type }); } catch { /* a reporter never breaks the duel */ }
      if (!breath1) setMo(mo - s1.s.cost);
      if (m1.synergy) {
        audio.play('buff');
        pulse(ui.meMon, 'duel-buff', 900);
        await step(say(`Arc synergy. Every road so far is behind ${m1.label}.`, { auto: rm() ? 700 : 1300 }));
      }
      if (m1.heal > 0 && !m1.power) {
        // A heal / non-damaging pick doesn't "hit" Rival Fate: it's a prep turn
        audio.play('buff');
        pulse(ui.meMon, 'duel-buff', 900);
        if (breath1) setMo(mo + SNAP.breathMo);
        await step(say(`${name} goes for ${m1.label}.`, { auto: rm() ? 700 : 1150 }));
        await step(say(`${name} takes a breath. ${city} is one flight away.`));
        await step(say(`${FOE.name} watches. Then moves.`));
      } else {
        const attack = side(async () => {
          pulse(ui.meMon, 'is-lunge', 320);
          await step(sleep(rm() ? 0 : 260));
          audio.play('hit');
          pulse(ui.foeMon, 'is-flash', 520);
          await step(drainHp('foe', SNAP.foeHp, 800));
        });
        await step(say(`${name} goes for ${m1.label}.`, { auto: rm() ? 700 : 1150 }));
        await step(say(m1.line(city)));
        await attack;
        await step(say(`${FOE.name} gives a step of ground. Only one.`));
      }
      // the round ends: momentum comes in, the hourglass turns once
      setMo(mo + SNAP.turnMo);
      paintIntent(plan(1), FOE.name);
      await pause(rm() ? 300 : 480);

      // ── Turn 2: whatever is picked, this is the push-off ──
      // (nothing is spent: the move never happens)
      const s2 = await turnPick();
      await step(say(s2.kind === 'breath' ? FATE26.breathPush(name) : `${name} goes for ${s2.move.label}.`, { auto: rm() ? 700 : 760 }));
      await snap();
      await drainUi();
      await step(say(`Nobody there. The foot won't push. ${city} is very far away.`));

      // ── Turn 3: what is left ──
      const bare = renderBare(MOVES_T3, FATE26.hurt);
      ui.moves.classList.remove('is-gone');
      const i3 = await step(pickKit(bare, `${name}'s move.`, CAUTIOUS_T3, 0));
      const m3 = MOVES_T3[i3];
      pulse(ui.meMon, 'is-wobble', 700);
      await step(say(`${name} goes for ${m3.label}.`, { auto: rm() ? 600 : 950 }));
      const fall = drainHp('player', 0, 900);
      ui.meMon.classList.remove('is-buckle');
      ui.meMon.classList.add('is-faint');
      await step(say(`${m3.tried(name)} the heel gives nothing back. Summer 2026 is over.`));
      await step(fall);
      for (const card of ui.kitGrid.children) { gone(card); await pause(SNAP.cardMs); }
      gone(ui.moves);
      gone(ui.foe.box);
      await pause(SNAP.hudMs);
      gone(ui.player.box);
      await pause(SNAP.hudMs);
      await step(say(`Ace is down on the baseline beside you. "Don't move. I've got your bag."`));

      // ── Blackout: a slow fade, then the only sound after the snap ──
      audio.duelOutcome?.('lost'); // scripted: the score stays out, no result tune
      audio.play('faint');         // (held back by the hush; kept for a duel that never snapped)
      root.classList.add('is-blackout', 'is-snapout');
      ui.text.textContent = '';
      await pause(rm() ? 400 : SNAP.blackMs);
      audio.hush?.(false, { fade: 0.6 });
      audio.play('boarding'); // far above: a terminal chime, very quiet
      await step(say(`Far above, final boarding for ${city}. Your next flight goes home to Ottawa.`, { auto: 3200 }));
      await close(step, 'injured');
    } catch (e) {
      if (e !== CANCEL) { // never leave the player stuck behind a broken battle
        if (t === token) finish();
        throw e;
      }
    }
  }

  // ── Kit painters (engine state → HUD; each animates only what changed) ──
  /** MOMENTUM cells: gained cells tick in one by one (with a tick sound), spent ones blink out. */
  function paintMo(value, { animate = true } = {}) {
    const m = ui?.mo;
    if (!m) return;
    const v = clampN(Math.round(num(value)), 0, m.max);
    const from = m.shown ? m.value : v;
    m.shown = true;
    m.value = v;
    m.row.hidden = false;
    m.row.setAttribute('aria-valuenow', String(v));
    m.row.setAttribute('aria-valuetext', `${v} of ${m.max}`);
    m.num.textContent = String(v);
    m.row.classList.toggle('is-low', v <= 1);
    m.row.classList.toggle('is-full', v >= m.max);
    const anim = animate && from !== v && !reducedMotion();
    for (const p of m.pips) p.classList.remove('is-fill', 'is-spend');
    if (anim) void m.row.offsetWidth; // one reflow so the one-shots replay
    m.pips.forEach((p, k) => {
      const on = k < v;
      const was = k < from;
      p.classList.toggle('is-on', on);
      if (!anim || on === was) return;
      p.style.animationDelay = `${(on ? k - from : from - 1 - k) * TICK_MS}ms`;
      p.classList.add(on ? 'is-fill' : 'is-spend');
    });
    if (animate && v > from) {
      for (let k = 0; k < v - from; k++) later(() => audio.play('tick'), reducedMotion() ? 0 : k * TICK_MS);
      audio.duelEvent?.('momentum');
    }
  }

  /** COMPOSURE gems: a lost gem cracks out, a refill ticks back in. */
  function paintComp(value, max, { animate = true } = {}) {
    const k = ui?.fk;
    if (!k || !isNum(value)) return;
    const mx = Math.max(1, Math.round(num(max, value) || 1));
    if (mx !== k.max) {
      clear(k.comp);
      k.pips = Array.from({ length: mx }, () => el('i', { class: 'duel-comp-pip' }));
      k.comp.append(...k.pips);
      k.max = mx;
      k.value = null;
      k.comp.setAttribute('aria-valuemax', String(mx));
    }
    const v = clampN(Math.round(value), 0, mx);
    const from = k.value ?? v;
    k.value = v;
    k.row.hidden = false;
    k.comp.hidden = false;
    k.comp.setAttribute('aria-valuenow', String(v));
    k.comp.setAttribute('aria-valuetext', v ? `${v} of ${mx}` : 'broken');
    if (v > 0) k.comp.classList.remove('is-broken');
    const anim = animate && from !== v && !reducedMotion();
    for (const p of k.pips) p.classList.remove('is-crack', 'is-fill');
    if (anim) void k.comp.offsetWidth;
    k.pips.forEach((p, i) => {
      const on = i < v;
      const was = i < from;
      p.classList.toggle('is-on', on);
      if (!anim || on === was) return;
      p.style.animationDelay = on ? `${(i - from) * TICK_MS}ms` : '0ms';
      p.classList.add(on ? 'is-fill' : 'is-crack');
    });
  }

  /** WEAK slots: `?` until found; a found type flips in (kept in the order it was found). */
  function paintWeak(list, { animate = true } = {}) {
    const k = ui?.fk;
    if (!k || !Array.isArray(list) || !list.length) return;
    k.row.hidden = false;
    k.weak.hidden = false;
    // a new phase can swap the weaknesses without changing how many there are
    // (Dee & Lay's CARRY-ON, Fate '27's last stand): a shown type that is no
    // longer on the list means the slots start over
    const types = list.map((w) => (w.type ? UP(w.type) : null));
    const stale = (k.known || []).some((t) => !types.includes(t));
    if (k.slots.length !== list.length || stale) {
      for (const s of k.slots) s.remove();
      k.slots = list.map(() => el('span', { class: 'duel-weak-slot px', 'aria-hidden': 'true', text: '?' }));
      k.weak.append(...k.slots);
      k.known = [];
      // nothing found in this set yet: the old phase's types leave the label too
      k.weak.setAttribute('aria-label', `Weaknesses: ${list.length} still unknown`);
    }
    for (const w of list) if (w.known && !k.known.includes(w.type)) revealWeak(w.type, { animate });
  }
  function revealWeak(type, { animate = true } = {}) {
    const k = ui?.fk;
    const t = UP(type);
    if (!k || !t || k.known?.includes(t)) return false;
    const slot = k.slots[k.known.length];
    k.known.push(t);
    if (slot) {
      slot.textContent = t;
      slot.className = `duel-weak-slot px is-known ${typeClass(t)}`;
      if (animate && !reducedMotion()) pulse(slot, 'is-reveal', 600);
    }
    const unknown = Math.max(0, k.slots.length - k.known.length);
    k.weak.setAttribute('aria-label', `Weak to ${k.known.join(', ')}${unknown ? `, ${unknown} still unknown` : ''}`);
    return true;
  }

  /** The INTENT bubble. Same intent → no re-slide; a new one slides in. */
  function paintIntent(it, foeName, { animate = true, cancelled = false, round = null } = {}) {
    const I = ui?.intent;
    if (!I) return;
    if (!it) { I.box.hidden = true; I.key = ''; return; }
    // the round is part of it: the same move picked again next turn is a new
    // plan (last turn's spent / crossed-out marks must not carry over)
    const key = `${round ?? ''}|${it.id}|${it.weight}|${it.next?.id || ''}`;
    const fresh = key !== I.key || I.box.hidden;
    I.key = key;
    I.box.hidden = false;
    I.box.dataset.weight = it.weight;
    I.ico.dataset.weight = it.weight.toLowerCase();
    I.name.textContent = it.label;
    I.weight.textContent = it.weight;
    I.type.hidden = !it.type;
    I.type.textContent = it.type || '';
    I.type.className = `duel-intent-type px${it.type ? ` ${typeClass(it.type)}` : ''}`;
    const turns = isNum(it.turns) && it.turns > 0 ? it.turns : null;
    I.clock.hidden = !turns;
    I.clock.querySelector('.duel-clock-n').textContent = turns ? String(turns).padStart(2, '0') : '';
    I.box.classList.toggle('is-last', turns === 1);
    I.next.hidden = !it.next;
    I.next.textContent = it.next ? `THEN ${it.next.label}` : '';
    const off = cancelled || it.cancelled || (!fresh && I.box.classList.contains('is-cancelled'));
    I.box.classList.toggle('is-cancelled', !!off);
    if (fresh) I.box.classList.remove('is-spent');
    I.box.setAttribute('aria-label', `${foeName} ${off ? 'had planned' : 'intends'} ${it.label}${it.type ? `, ${it.type} type` : ''}: ${WEIGHT_WORD[it.weight]}`
      + `${turns ? `, in ${turnsWord(turns)}` : ''}${it.next ? `. Then ${it.next.label}` : ''}${off ? '. Cancelled' : ''}`);
    if (fresh && animate) {
      pulse(I.box, 'is-in', 420);
      audio.play('blip');
    }
  }
  function cancelIntent(foeName) {
    const I = ui?.intent;
    if (!I || I.box.hidden) return;
    I.box.classList.add('is-cancelled');
    I.box.classList.remove('is-spent');
    I.box.setAttribute('aria-label', `${foeName}'s plan is cancelled`);
  }

  /** BREAK: gems shatter into shards, a 120 ms freeze-frame, the foe staggers, the intent is crossed out. */
  async function breakFx(step, foeName) {
    const k = ui.fk;
    audio.play(BREAK_SFX);
    audio.duelEvent?.('break');
    if (k && !reducedMotion()) {
      const host = k.comp;
      const shards = [];
      k.pips.forEach((pip, i) => {
        for (let j = 0; j < 3; j++) {
          const s = el('i', { class: `duel-shard s${(i + j) % 3}`, 'aria-hidden': 'true' });
          s.style.left = `${pip.offsetLeft + 3}px`;
          s.style.top = `${pip.offsetTop + 3}px`;
          s.style.setProperty('--dx', `${(j - 1) * 12 + ((i * 7) % 5) - 2}px`);
          s.style.setProperty('--dy', `${-8 - ((i + j * 3) % 4) * 5}px`);
          s.style.setProperty('--dr', `${(j - 1) * 90}deg`);
          shards.push(s);
        }
      });
      host.append(...shards);
      later(() => { for (const s of shards) s.remove(); }, 720);
    }
    if (k) { paintComp(0, k.max, { animate: false }); k.comp.classList.add('is-broken'); }
    cancelIntent(foeName);
    if (!reducedMotion()) {
      ui.arena.classList.add('is-freeze');
      await step(sleep(FREEZE_MS));
      ui.arena.classList.remove('is-freeze');
    }
    pulse(ui.foeMon, 'is-stagger', 720);
    pulse(ui.arena, 'is-shake', 560);
  }

  function linkPop() {
    const n = ui?.linkpop;
    if (!n) return;
    n.hidden = false;
    pulse(n, 'is-on', 900);
    later(() => { n.hidden = true; }, 900);
  }

  /** A `cooldown` event mid-round: the dimmed card shows its new count straight away. */
  function paintCardCd(id, left) {
    const btn = id ? [...ui.kitGrid.children, ...ui.kitRow.children].find((n) => n.dataset.move === id) : null;
    if (!btn) return;
    btn.classList.toggle('is-cool', left > 0);
    btn.querySelector('.duel-tech-pips, .duel-tech-free, .duel-tech-cd')?.remove();
    if (left > 0) btn.append(el('span', { class: 'duel-tech-cd px', 'aria-hidden': 'true', text: `CD ${left}` }));
  }

  // ── Playable battle script (battle) ──
  // game/battle.js resolves each round into events; this only animates and
  // narrates them, in order. Statuses shown on the HUD follow the events.
  // Pacing: routine lines queue up and are said together, auto-advancing;
  // key lines (crits, BREAK, phases, story lines) wait for the player.
  async function battleScript(t, o, b, E = BX) {
    const step = stepper(t);
    const P = o.playerName;
    const F = o.foe;
    const auto = () => (reducedMotion() ? 700 : 1100);
    const sayUseMs = () => (reducedMotion() ? 500 : USE_MS);
    const readMs = (msg) => (reducedMotion() ? 900 : Math.max(800, Math.min(2000, 350 + msg.length * 16)));
    const nameOf = (who) => (who === 'player' ? P : b.foe.name);
    const monOf = (who) => (who === 'player' ? ui.meMon : ui.foeMon);
    const disp = { player: {}, foe: {} };
    const kit = { clock: null };
    let effN = 0; // STRONG_LINES / WEAK_LINES rotation

    function syncStatus() {
      for (const who of ['player', 'foe']) {
        const s = disp[who];
        const tags = Object.keys(STATUS_TAG).filter((k) => s[k]).map((k) => STATUS_TAG[k]);
        const node = ui[who].status;
        node.textContent = tags.map((x) => x[0]).join(' ');
        node.dataset.kind = tags.length ? tags[0][1] : '';
        node.hidden = !tags.length;
      }
    }
    const lineOf = (m, who) => {
      if (!m || !m.line) return '';
      try {
        return typeof m.line === 'function'
          ? String(m.line(nameOf(who === 'player' ? 'foe' : 'player'), nameOf(who)) || '') : String(m.line);
      } catch { return ''; }
    };

    const pend = [];
    const note = (msg) => { if (msg) pend.push(String(msg)); };
    // the box holds 3 lines: measure how many characters fit on one (monospace)
    let cpl = 0;
    const perLine = () => {
      if (cpl) return cpl;
      const w = ui.text.clientWidth;
      const px = parseFloat(getComputedStyle(ui.text).fontSize) || 14;
      cpl = w > 0 ? Math.max(20, Math.floor(w / (px * 0.6))) : 60;
      return cpl;
    };
    const linesOf = (t) => t.split('\n').reduce((n, p) => n + Math.max(1, Math.ceil(p.length / perLine())), 0);
    let useLine = ''; // the "goes for" line still on screen, which a result can join
    async function flushNotes() {
      while (pend.length) {
        let msg = pend.shift();
        while (pend.length && msg.length + 1 + pend[0].length <= NOTE_MAX) msg += ` ${pend.shift()}`;
        const keep = useLine && ui.text.textContent === useLine && linesOf(`${useLine}\n${msg}`) <= 3 ? useLine : '';
        useLine = '';
        if (keep) await step(say(`${keep}\n${msg}`, { auto: readMs(msg), from: keep.length + 1 }));
        else await step(say(msg, { auto: readMs(msg) }));
      }
    }
    async function keyLine(msg, opts) {
      await flushNotes();
      // a crit / BREAK right after its "goes for" line joins it too, when it fits
      const keep = useLine && ui.text.textContent === useLine && !opts && linesOf(`${useLine}\n${msg}`) <= 3 ? useLine : '';
      useLine = '';
      await step(say(keep ? `${keep}\n${msg}` : msg, keep ? { from: keep.length + 1 } : opts));
    }
    const sayAll = async (msgs) => { for (const msg of msgs) await keyLine(msg); };

    const clockIntent = () => (kit.clock ? {
      label: UP(kit.clock.label || kit.clock.move).replace(/_/g, ' '), type: null, weight: 'CHARGE',
      turns: kit.clock.left, id: `clock:${kit.clock.move}`, next: null,
    } : null);
    function showIntent(it, animate = true) {
      let x = it;
      if (x && x.weight === 'CHARGE' && !isNum(x.turns) && kit.clock) x = { ...x, turns: kit.clock.left };
      paintIntent(x || (disp.foe.flustered ? null : clockIntent()), b.foe.name, { animate, round: b.round ?? null });
    }
    /** Engine state → HUD (MO, composure, weak slots, flustered, intent). */
    function reconcile(animate) {
      const mo = kitMomentum(b, E);
      if (mo) {
        if (mo.max !== ui.mo.max) { const r = moRow(mo.max); ui.mo.row.replaceWith(r.row); ui.mo = r; }
        paintMo(mo.value, { animate });
      }
      const kf = kitFoe(b, E);
      if (!kf) return;
      if (kf.composure !== null) paintComp(kf.composure, kf.max, { animate });
      if (kf.weak) paintWeak(kf.weak, { animate });
      if (kf.flustered !== !!disp.foe.flustered) { disp.foe.flustered = kf.flustered; syncStatus(); }
      if (kf.intent) showIntent(kf.intent, animate);
      else if (disp.foe.flustered && !ui.intent.box.hidden) cancelIntent(b.foe.name); // the plan stays crossed out
      else showIntent(null, animate);
    }

    // The move being narrated: its flavour / crit / effectiveness lines are
    // said once its hits have landed (before any secondary effect).
    let cur = null;
    async function flush() {
      if (!cur) return;
      const c = cur;
      cur = null;
      note(c.link);
      note(lineOf(c.move, c.who));
      const tail = [];
      if (c.hits) {
        if (c.hits > 1) tail.push(`${c.hits} hits in a row!`);
        if (c.eff === 'strong') tail.push(STRONG_LINES[effN++ % STRONG_LINES.length]);
        else if (c.eff === 'weak') tail.push(WEAK_LINES[effN++ % WEAK_LINES.length]);
        if (c.guardNote) tail.push(c.guardNote);
      }
      if (c.crits) await keyLine([c.crits > 1 ? 'Two perfect hits!' : 'A perfect hit!', ...tail].join(' '));
      else for (const x of tail) note(x);
    }

    const STATUS_ON = {
      delayed: (n) => `${n} is DELAYED. Every move now lands a turn late.`,
      jetlag: (n) => `${n} has JET-LAG. Attacks 25% weaker for 2 turns.`,
      redtape: (n) => `${n} is tangled in RED TAPE. No same move twice in a row.`,
    };
    const STATUS_OFF = {
      delayed: (n) => `${n} is back on schedule!`,
      jetlag: (n) => `${n}'s body clock catches up. JET-LAG gone.`,
      redtape: (n) => `${n} cut through the RED TAPE!`,
    };
    const techId = (x) => (x && typeof x === 'object' ? x.id : isNum(x) ? b.player.moves[x]?.id : x) || '';

    async function play(events) {
      for (const [index, e] of events.entries()) {
        const who = e.who;
        const n = who ? nameOf(who) : '';
        switch (e.kind) {
          case 'use': {
            await flush();
            await flushNotes();
            const m = e.move;
            if (e.beat) { cur = null; break; } // the beat's strike is told by its 'snap' event
            if (who === 'foe' && ui.intent && !ui.intent.box.hidden && !ui.intent.box.classList.contains('is-cancelled')) {
              ui.intent.box.classList.add('is-spent'); // the plan goes off
            }
            if (who === 'player' && m.synergy) {
              audio.play('buff');
              pulse(ui.meMon, 'duel-buff', 900);
            }
            cur = { who, move: m, hits: 0, crits: 0, eff: 'neutral', guardNote: '', link: '' };
            if (m.power > 0 || m.fixed > 0 || m.powerRange) pulse(monOf(who), 'is-lunge', 320);
            useLine = `${n} goes for ${m.label}!`;
            await step(say(useLine, { auto: sayUseMs() }));
            break;
          }
          case 'hit': {
            if (e.counter) {
              await flush();
              audio.play('hit');
              pulse(monOf(e.target), 'is-flash', 520);
              await step(drainHp(e.target, e.hp, 380));
              note(`${n} struck back from behind the guard!`);
              break;
            }
            if (!cur || cur.who !== who) cur = { who, move: e.move, hits: 0, crits: 0, eff: 'neutral', guardNote: '', link: '' };

            audio.play(e.crit ? 'critHit' : 'hit');
            pulse(monOf(e.target), 'is-flash', 520);
            if (e.crit) pulse(ui.arena, 'is-crit', 640);
            if (e.damage * e.hits >= ui[e.target].max * HEAVY_FRAC && (e.crit || who === 'foe')) pulse(ui.arena, 'is-shake', 560);
            // a weakness hit chips one composure gem (the engine's count wins when it sends one)
            if (e.target === 'foe' && ui.fk.value !== null) {
              if (isNum(e.composure)) paintComp(e.composure, ui.fk.max);
              else if (e.weakHit && ui.fk.value > 0) paintComp(ui.fk.value - 1, ui.fk.max);
            }
            const next = events[index + 1];
            if (next?.kind !== 'hit' || next.counter || next.target !== e.target) {
              await step(drainHp(e.target, e.hp, 380));
            }
            cur.hits++;
            if (e.crit) cur.crits++;
            cur.eff = e.eff;
            break;
          }
          case 'miss':
            cur = null;
            if (e.reason === 'decoy') {
              audio.play('bump');
              pulse(monOf(e.who === 'player' ? 'foe' : 'player'), 'is-wobble', 700);
              note(VEIL_TEXT.decoy(e.move.label));
              break;
            }
            note(`${n} is still seeing spots. The swing goes wide.`);
            break;
          case 'status': {
            const s = e.status;
            if (s === 'guard' && !e.on && cur) {
              cur.guardNote = e.pierced
                ? `${cur.move.label} pierced right through ${n}'s guard!`
                : `${n}'s guard softened the blow!`;
            }
            disp[who][s] = !!e.on;
            syncStatus();
            if (s === 'flustered') {
              if (!e.on) {
                await flush();
                note(`${n} pulls itself together.`);
              }
              break;
            }
            if (s === 'boost' && e.stripped) {
              await flush();
              audio.play('bump');
              pulse(monOf(who), 'is-wobble', 700);
              note(`${n}'s wind-up goes nowhere. Power-up gone.`);
              break;
            }
            if (s === 'veil') {
              monOf(who).classList.remove('is-veiled');
              await flush();
              if (e.seen) await keyLine(VEIL_TEXT.seen(n));
              else note(VEIL_TEXT.fade(n));
              break;
            }
            if (STATUS_ON[s]) {
              await flush();
              if (e.on) {
                audio.play('bump');
                pulse(monOf(who), 'is-wobble', 700);
                note(STATUS_ON[s](n));
              } else {
                note(STATUS_OFF[s](n));
              }
            } else if (s === 'regen' && e.on) {
              await flush();
              audio.play('heal');
              note(`${n} settles in. HP comes back for ${e.turns} turns.`);
            }
            break;
          }
          case 'effect': {
            await flush();
            if (e.effect === 'boost') {
              disp[who].boost = true;
              audio.play('buff');
              pulse(monOf(who), 'duel-buff', 900);
              syncStatus();
              note(e.stolen ? `${n} flipped the charge and took the power-up!` : `${n}'s next attack is powered up!`);
            } else if (e.effect === 'guard') {
              disp[who].guard = true;
              audio.play('shield');
              pulse(monOf(who), 'duel-shield', 900);
              syncStatus();
              note(e.counter > 0
                ? `${n} braced! Next hit halved, half sent back.`
                : `${n} braced for impact! The next hit will be halved.`);
            } else if (e.effect === 'dazzle') {
              disp[e.target].dazed = true;
              audio.play('shutter');
              pulse(monOf(e.target), 'is-flash', 520);
              syncStatus();
              note(`${nameOf(e.target)} is dazzled. The next swing could go wide.`);
            } else if (e.effect === 'veil') {
              disp[who].veil = true;
              audio.play('shield');
              monOf(who).classList.add('is-veiled');
              syncStatus();
              await keyLine(VEIL_TEXT.on(n));
            } else if (e.effect === 'cleanse') {
              Object.assign(disp[who], { dazed: false, delayed: false, jetlag: false, redtape: false });
              syncStatus();
              audio.play('buff');
              pulse(monOf(who), 'duel-buff', 900);
              note(e.had ? `${n} shook off every delay, daze and red tape!` : `${n} is calm and clear-headed.`);
            } else if (e.effect === 'breath') {
              audio.play('shield');
              pulse(monOf(who), 'duel-shield', 900);
              note(`${n} catches their breath and reads the next swing.`);
            } else if (e.effect === 'interrupt') {
              if (e.failed) note(`Too late to cut in. ${nameOf(e.target)} is already moving.`);
              else {
                audio.play('hit');
                cancelIntent(nameOf(e.target));
                note(`Cut in! ${nameOf(e.target)}'s ${e.cancelled?.label ? UP(e.cancelled.label) : 'move'} is called off.`);
              }
            } else if (e.effect === 'mark') {
              pulse(monOf(e.target), 'is-flash', 420);
              note(`${nameOf(e.target)} is circled in red. The next hit crits.`);
            } else if (e.effect === 'reset') {
              audio.play('buff');
              pulse(monOf(who), 'duel-buff', 900);
              note(`${n}'s techniques are all ready again.`);
            } else if (e.effect === 'repeat') {
              note(e.failed ? 'Nothing to trace.' : `${n} traces ${e.move?.label ? UP(e.move.label) : 'it'} again, free.`);
            }
            break;
          }
          case 'heal': {
            await flush();
            const food = e.source === 'move' && /SNACK|FEAST|GRILL|WOOD|SUGAR|MIX|STROOPWAFEL/.test(e.move?.label || '');
            audio.play(e.source === 'passive' ? 'select' : food ? 'eat' : 'heal');
            pulse(monOf(who), 'duel-hit-heal', 800);
            pulse(ui[who].box, 'duel-hit-heal', 800);
            await step(drainHp(who, e.hp, e.source === 'passive' ? 500 : 700));
            if (e.source === 'passive') note(`${o.passive?.name || 'Your traveler style'} restored ${e.amount} HP!`);
            else if (e.source === 'drain') note(`${n} drained ${e.amount} HP!`);
            else if (e.source === 'regen') note(`${n} recovered ${e.amount} HP.`);
            else note(e.amount > 0 ? `${n} restored ${e.amount} HP!` : `${n}'s HP is already full!`);
            break;
          }
          case 'clock': {
            // A countdown: the intent bubble shows it as a CHARGE with the turns left
            kit.clock = e.left > 0 ? { left: e.left, move: e.move, label: e.label } : null;
            const curIt = kitFoe(b, E)?.intent;
            showIntent(curIt && curIt.weight === 'CHARGE' ? { ...curIt, turns: curIt.turns ?? e.left } : curIt);
            if (e.left > 0) {
              pulse(ui.clock, 'is-tick', 500);
              announce(`${e.label || e.move}: ${e.left} turn${e.left === 1 ? '' : 's'} left.`);
            }
            break;
          }
          case 'intent': {
            // the foe commits its next action at the end of the round: the bubble slides in
            const it = normIntent(e.intent && typeof e.intent === 'object' ? e.intent : e, b);
            if (it) showIntent(it);
            break;
          }
          case 'momentum':
            if (who !== 'foe') {
              const v = isNum(e.value) ? e.value : (ui.mo.value || 0) + num(e.delta);
              paintMo(v);
            }
            break;
          case 'composure':
            if (isNum(e.value)) paintComp(e.value, isNum(e.max) ? e.max : ui.fk.max);
            break;
          case 'reveal': {
            const ty = UP(e.type);
            if (revealWeak(ty)) {
              audio.play('select');
              note(`Weak spot found: ${ty}.`);
            }
            break;
          }
          case 'link': {
            linkPop();
            audio.play('select');
            const bw = bonusWords(e.bonus);
            const line = `LINK!${bw ? ` ${bw[0].toUpperCase()}${bw.slice(1)}.` : ''}`;
            if (cur && cur.who !== 'foe') cur.link = line;
            else note(line);
            break;
          }
          case 'cooldown':
            paintCardCd(techId(e.tech), num(e.left));
            break;
          case 'break': {
            // the big one: shatter → freeze → stagger → FLUSTERED, then the move's own lines
            await flushNotes();
            const plan = ui.intent && !ui.intent.box.hidden ? ui.intent.name.textContent : '';
            await breakFx(step, b.foe.name);
            disp.foe.flustered = true;
            syncStatus();
            await keyLine(`${b.foe.name} loses composure. FLUSTERED!${plan ? ` ${plan} falls apart.` : ''}`);
            break;
          }
          case 'queued':
            await flush();
            note(`${n} is DELAYED — ${e.move.label} is queued for next turn!`);
            break;
          case 'rest':
            await flush();
            pulse(monOf(who), 'is-wobble', 700);
            note(e.reason === 'interrupted' ? `${n} lost the moment. Nothing comes.`
              : who === 'foe' && (e.reason === 'flustered' || disp.foe.flustered) ? `${n} is too flustered to act.`
                : `${n} is catching their breath.`);
            break;
          case 'line':
            await flush();
            await keyLine(String(e.text));
            break;
          case 'snap': {
            // Chapter 7: the 2026 ACHILLES SNAP, beat for beat (lunge, crit,
            // shake, flash, the bar draining toward where it went last
            // summer)... then the bar stops where the tendon holds
            audio.duelEvent?.('snap'); // the score cuts in 35 ms and stays out through the drain
            await flush();
            await flushNotes();
            cur = null;
            const snap = side(async () => {
              pulse(ui.foeMon, 'is-lunge', 320);
              await step(sleep(reducedMotion() ? 0 : 280));
              audio.play('critHit');
              pulse(ui.arena, 'is-shake', 560);
              pulse(ui.arena, 'is-crit', 640);
              pulse(ui.meMon, 'is-flash', 560);
              await step(drainHp('player', e.to, 1000, e.stop));
            });
            await step(say(`${b.foe.name} goes for ${e.move.label}.`, { auto: reducedMotion() ? 700 : 1350 }));
            if (e.move.line) await step(say(lineOf(e.move, 'foe')));
            await snap;
            paintHp('player', e.stop);
            await step(sleep(420));
            break;
          }
          case 'trait':
            await flush();
            if (e.trait === 'scar_tissue') {
              await flushNotes();
              audio.play('shield');
              audio.duelEvent?.('scar'); // after the shield: 33 · Still Standing
              pulse(ui.meMon, 'duel-shield', 900);
              await keyLine(e.line || BOOT.scar);
            }
            break;
          case 'phase': {
            await flush();
            await flushNotes();
            audio.play('buff');
            audio.duelEvent?.('phase');
            pulse(ui.foeMon, 'duel-buff', 900);
            pulse(ui.arena, 'is-phase', 900);
            ui.foe.nameEl.textContent = e.name;
            if (ui.foe.typeEl && e.type) {
              ui.foe.typeEl.textContent = e.type;
              ui.foe.typeEl.className = `duel-hud-type px ${typeClass(e.type)}`;
              ui.foe.typeEl.setAttribute('aria-label', `${e.type} type`);
            }
            ui.foe.bar.setAttribute('aria-label', `${e.name} HP`);
            if (ui.banner) {
              // a scripted beat is a phase of its own (Fate '27: the hourglass, the snap, the last stand)
              ui.banner.textContent = `PHASE ${e.index + 2 + (e.beat ? 1 : 0)} · ${e.name}`;
              ui.banner.hidden = false;
              pulse(ui.banner, 'is-on', reducedMotion() ? 1200 : 1800);
              const banner = ui.banner;
              later(() => { banner.hidden = true; }, reducedMotion() ? 1200 : 1800);
            }
            if (e.line) await keyLine(e.line);
            // a beat's last stand can cost the foe (then.foeHp): the bar falls to it
            if (e.beat && Number.isFinite(e.hp)) await step(drainHp('foe', e.hp, 700));
            if (!e.beat) note(`${e.name} is now ${e.type} type!`);
            break;
          }
          default:
            break; // 'faint' is narrated once the round is over
        }
      }
      await flush();
      await flushNotes();
    }

    // The slots this turn: techniques (the 7th is the snack), CATCH BREATH, LUCID
    const breath = breathIndex(E);
    const breathDesc = E.CATCH_BREATH?.desc || BREATH_DESC;
    let av = [];
    const spent = (i) => !av[i]?.usable;
    function slotsNow() {
      av = E.availableMoves(b);
      const slots = av.map((a, i) => ({ kind: 'move', index: i, move: a.move || b.player.moves[i], a, s: kitSlot(b, a, i), usable: !spent(i) }));
      if (slots.length > 6 && !slots.some((x) => x.s.snack)) slots[slots.length - 1].s.snack = true;
      if (breath !== null) slots.push({ kind: 'breath', usable: true, desc: breathDesc });
      if (E.lucidReady(b)) slots.push({ kind: 'lucid', usable: true });
      return slots;
    }
    const kitView = () => renderKit(slotsNow(), { foeName: b.foe.name, mo: kitMomentum(b, E), moves: b.player.moves });

    let lastPick = '';
    try {
      // the panel and the HUD extras are drawn before the first line (no jump at the first pick)
      kitView();
      reconcile(false);
      await intro(step);
      const opening = Array.isArray(F.introLines) && F.introLines.length ? F.introLines : F.intro ? [F.intro] : [];
      await sayAll(opening.map(String));
      await keyLine(F.title ? `${F.name} (${F.title}) challenges you!` : `${F.name} challenges you!`);
      await play(E.startEvents(b));

      while (!E.battleOver(b)) {
        // RECHARGE / a DELAYED move landing: no pick this turn
        if (E.playerLocked(b)) { await play(E.resolveTurn(b, -1)); reconcile(true); continue; }
        reconcile(true);
        const view = kitView();
        const it = kitFoe(b, E)?.intent;
        const queued = b.player.moves[b.player.queued];
        const prompt = queued ? TURN_TEXT.queued(queued.label) : `${P}'s move.`;
        const mo = kitMomentum(b, E);
        ui.moves.dataset.mo = mo ? String(mo.value) : '';
        const start = Math.max(0, view.slots.findIndex((x) => (x.kind === 'move' ? x.move.id : x.kind) === lastPick));
        const k = await step(pickKit(view, prompt, kitCautious(view.slots), start,
          `${prompt}${mo ? ` Momentum ${mo.value} of ${mo.max}.` : ''}${it ? ` ${b.foe.name} intends ${it.label}, ${WEIGHT_WORD[it.weight]}.` : ''}`));
        const slot = view.slots[k];
        if (slot.kind === 'lucid') {
          const m = E.lucidPeek(b);
          audio.play('buff');
          reconcile(true);
          if (m) await keyLine(BOOT.lucid(b.foe.name, m.label));
          continue;
        }
        lastPick = slot.kind === 'move' ? slot.move.id : slot.kind;
        const i = slot.kind === 'breath' ? breath : slot.index;
        const events = E.resolveTurn(b, i);
        const refused = events.find((e) => e.kind === 'blocked');
        if (refused?.reason === 'seated') { // the walking boot (Chapter 6): not a turn either
          audio.play('bump');
          await step(say(BOOT.seated, { auto: auto() }));
          continue;
        }
        if (REFUSED_LINE[refused?.reason]) { // v2: short of momentum / still cooling down
          audio.play('bump');
          await step(say(REFUSED_LINE[refused.reason], { auto: auto() }));
          continue;
        }
        if (refused) { // a refused pick is not a turn: nothing was spent
          audio.play('bump');
          await step(say(refused.reason === 'redtape' ? RED_TAPE_LINE : NO_PP_LINE, { auto: auto() }));
          continue;
        }
        await play(events);
      }

      audio.duelOutcome?.(E.battleOver(b) === 'won' ? 'won' : 'lost'); // once, before the out-of-steam line, muted or not
      if (E.battleOver(b) === 'won') {
        ui.foeMon.classList.add('is-faint');
        paintIntent(null, b.foe.name);
        if (!F.quietWin) await step(say(`${b.foe.name} is out of steam!`, { auto: reducedMotion() ? 700 : 1200 }));
        // quietWin (Chapter 7's Fate): no fanfare, the scene after says what matters
        if (!F.quietWin) {
          audio.play('victory');
          ui.arena.classList.add('is-victory');
        }
        await step(say(F.victoryLine || `${F.name} calls it. Your round.`));
        if (F.afterDefeat && F.afterDefeat !== F.victoryLine) await step(say(F.afterDefeat));
      } else {
        ui.meMon.classList.add('is-faint');
        audio.play('faint');
        root.classList.add('is-blackout');
        await step(say(F.defeatLine || `${P} has to sit this one out.`));
      }
      await close(step, E.battleResult(b));
    } catch (e) {
      if (e !== CANCEL) {
        if (t === token) finish();
        throw e;
      }
    }
  }

  function finish(value) {
    if (!resolveRun) return;
    audio.narration?.(false);
    if (mute) audio.hush?.(false, { fade: 0.6 }); // the 2026 snap's silence never outlives the duel
    mute = false;
    audio.duelEnd?.(); // the field returns only after closing (win, loss, retry or interruption)
    const result = value !== undefined ? value : fallback ? fallback() : 'injured';
    token++;
    cancelAll();
    document.removeEventListener('focusin', onFocusIn, true);
    root.classList.remove('is-open', 'is-blackout', 'is-closing', 'is-snapout');
    root.hidden = true;
    clear(root);
    ui = null;
    live = null;
    const r = resolveRun;
    resolveRun = null;
    fallback = null;
    const f = lastFocus;
    lastFocus = null;
    if (f && f.focus && f.isConnected) f.focus({ preventScroll: true });
    r(result);
  }

  /** Shared open: settle any battle in progress, build, focus, start the script. */
  function open(buildOpts, settle, start) {
    if (resolveRun) {
      // Re-entered while open: settle the old promise, keep the original focus target
      token++;
      cancelAll();
      const r = resolveRun;
      const fb = fallback;
      resolveRun = null;
      fallback = null;
      r(fb ? fb() : 'injured');
    } else {
      lastFocus = document.activeElement;
    }
    const t = ++token;
    fallback = settle;
    if (mute) audio.hush?.(false);
    mute = false;
    root.classList.remove('is-blackout', 'is-closing', 'is-snapout');
    build(buildOpts);
    root.hidden = false;
    void root.offsetWidth; // flush so the fade-in transition runs
    root.classList.add('is-open');
    document.addEventListener('focusin', onFocusIn, true);
    ui.screen.focus({ preventScroll: true });
    beatAt = performance.now();
    const p = new Promise((r) => { resolveRun = r; });
    start(t).catch(() => { /* finish() already freed the player */ });
    return p;
  }

  /**
   * The scripted Achilles story battle.
   * @param {object} [opts]
   * @param {string} [opts.playerName]
   * @param {number} [opts.level]
   * @param {string} [opts.city] the sticker city whose road gets blocked
   * @param {HTMLCanvasElement|null} [opts.playerCanvas]
   * @param {HTMLCanvasElement|HTMLCanvasElement[]|null} [opts.rivalCanvas] one frame, or [frame0, frame1]
   * @param {Array<{id:string,label:string,type:string,line?:string|function,synergy?:boolean}>} [opts.moves]
   *   the player's 4 earned Arc moves for Turn 1 (defaults to the classic set)
   * @param {string} [opts.opening] replaces only the first narration line
   * @param {(m:{id:string,label:string,type:string}) => void} [opts.onOpener] told the Turn-1 pick
   * @returns {Promise<'injured'>}
   */
  async function run({ playerName = 'YOUSSEF', level = 1, city = 'PARIS', playerCanvas = null, rivalCanvas = null, moves = null, opening = '', onOpener = null } = {}) {
    const opts = {
      opening: typeof opening === 'string' ? opening : '',
      onOpener: typeof onOpener === 'function' ? onOpener : null,
      playerName: upper(playerName, 'YOUSSEF'),
      level: Math.max(1, Math.floor(Number(level)) || 1),
      city: upper(city, 'PARIS'),
      playerCanvas, rivalCanvas,
      moves: storyMoves(moves),
    };
    let storyRival = rivalCanvas;
    if (typeof document !== 'undefined') {
      try { storyRival = [makeRivalSpriteHi(0), makeRivalSpriteHi(1)]; } catch { /* fallback */ }
    }
    if (cutscene?.vs) {
      await cutscene.vs({
        playerName: opts.playerName,
        foeName: FOE.name,
        foeSub: FOE.sub,
        foeType: 'FATE',
        foeCanvas: Array.isArray(storyRival) ? storyRival[0] : storyRival,
      });
    }
    audio.duelStart?.(null, { scripted: true }); // 31 · Not Yet: the silence is the cue
    return open({
      ...opts,
      rivalCanvas: storyRival,
      title: 'Story battle', venue: 'court',
      foe: { name: FOE.name, level: FOE.level, sub: FOE.sub, type: 'FATE', max: 100, hp: 100 },
      me: { max: 100, hp: 100 },
      passive: null,
      foePx: FATE_PX,
      kit: true,
    }, () => 'injured', (t) => script(t, opts));
  }

  /**
   * A real, playable turn-based battle (Arc bosses, rivals, wild foes).
   * The rules live in game/battle.js; this animates its events.
   * @param {object} [opts]
   * @param {string} [opts.playerName]
   * @param {number} [opts.level]
   * @param {number} [opts.hp] starting HP (clamped to 1…maxHp)
   * @param {number} [opts.maxHp]
   * @param {object[]} [opts.moves] up to 4 moves (battle.js move contract)
   * @param {{name:string,desc?:string,kind:'wave_boost'|'crit_boost'|'regen'}|null} [opts.passive]
   * @param {object} [opts.foe] a battle spec (config.duelists / data/foes.js shape)
   * @param {HTMLCanvasElement|null} [opts.playerCanvas]
   * @param {HTMLCanvasElement|HTMLCanvasElement[]|null} [opts.foeCanvas] one frame, or [frame0, frame1]
   * @param {() => number} [opts.rng] injected randomness (defaults to Math.random)
   * @param {{opener?:string, openerLabel?:string}} [opts.memory] what the foe remembers (rememberOpener)
   * @param {'2026'|'2027'} [opts.year] FATE resists everything in 2026
   * @param {boolean} [opts.scale] apply foe.scale against `level` (default true)
   * @returns {Promise<{outcome:'won'|'lost', remainingHp:number, turns:number, opener:string|null,
   *   typeUsage:Object<string,number>, interrupted?:true}>}
   *   (an interrupted battle — re-entry or an internal error — settles as
   *   { outcome: 'lost', remainingHp: <current HP>, turns, interrupted: true })
   */
  async function battle({
    playerName = 'YOUSSEF', level = 1, hp = 100, maxHp = 100, moves = [], passive = null,
    foe = {}, playerCanvas = null, foeCanvas = null,
    rng = Math.random, memory = {}, year = '2026', scale = true, blockTypes = [], traits = [],
    engine = null,
  } = {}) {
    // engine: a battle.js-shaped module (tests / the fake-battle driver); the real one by default
    const E = engine && typeof engine.createBattle === 'function' && typeof engine.resolveTurn === 'function' ? engine : BX;
    const max = Math.max(1, Math.round(num(maxHp, 100)));
    const lv = Math.max(1, Math.floor(Number(level)) || 1);
    const spec = scale && foe?.scale ? E.scaleFoe(foe, lv) : (foe || {});
    // 6 technique slots + the snack (the engine decides how many it keeps)
    const list = (Array.isArray(moves) && moves.length ? moves : DEFAULT_BATTLE_MOVES).filter(Boolean).slice(0, MAX_SLOTS);
    const startHp = Math.max(1, Math.min(max, Math.round(num(hp, max))));
    const b = E.createBattle({
      player: { name: playerName, level: lv, hp: startHp, maxHp: max, moves: list.length ? list : DEFAULT_BATTLE_MOVES, passive, blockTypes, traits },
      foe: spec, rng, memory, year,
    });
    const o = {
      playerName: b.player.name,
      level: lv,
      moves: b.player.moves,
      passive: b.player.passive,
      foe: {
        id: String(spec?.id ?? 'rival'),
        name: b.foe.name,
        title: b.foe.title,
        type: b.foe.type,
        level: b.foe.level,
        intro: spec?.intro ? String(spec.intro) : '',
        introLines: Array.isArray(spec?.introLines) ? spec.introLines.filter(Boolean).map(String) : null,
        victoryLine: spec?.victoryLine ? String(spec.victoryLine) : '',
        afterDefeat: spec?.afterDefeat ? String(spec.afterDefeat) : '',
        defeatLine: spec?.defeatLine ? String(spec.defeatLine) : '',
        quietWin: !!spec?.quietWin,
      },
    };
    o.cautious = safestIndex(o.moves, o.moves.length - 1);
    audio.duelStart?.(o.foe.id, { shutter: reducedMotion() ? 0.05 : SHUTTER_MS / 1000, quietWin: o.foe.quietWin }); // its theme lands on the shutter reveal
    let rivalSrc = foeCanvas;
    let isNamedDuelist = false;
    if (typeof document !== 'undefined') {
      try {
        const hi0 = makeDuelistSpriteHi(spec?.id, 0) || makeDuelistSpriteHi(spec?.sprite, 0);
        if (hi0) {
          const hiKey = makeDuelistSpriteHi(spec?.id, 0) ? spec?.id : spec?.sprite;
          rivalSrc = [hi0, makeDuelistSpriteHi(hiKey, 1)];
          isNamedDuelist = true;
        } else if (spec?.trainerLook) {
          rivalSrc = [makeTrainerBattleSpriteHi(spec.trainerLook, 0), makeTrainerBattleSpriteHi(spec.trainerLook, 1)];
        }
      } catch { /* fallback to caller canvas */ }
    }
    if (cutscene?.vs && isNamedDuelist) {
      await cutscene.vs({
        playerName: o.playerName,
        foeName: o.foe.name,
        foeSub: o.foe.title,
        foeType: o.foe.type || 'SPEED',
        foeCanvas: Array.isArray(rivalSrc) ? rivalSrc[0] : rivalSrc,
      });
    }
    const venue = resolveDuelVenue(spec);
    return open({
      playerName: o.playerName, level: o.level, playerCanvas, rivalCanvas: rivalSrc,
      title: 'Battle', venue,
      foe: { name: o.foe.name, level: o.foe.level, sub: o.foe.title, type: o.foe.type, max: b.foe.max, hp: b.foe.max },
      me: { max, hp: startHp },
      passive: o.passive,
      foePx: RIVAL_PX,
      kit: true,
    }, () => ({
      ...E.battleResult(b), outcome: 'lost', remainingHp: Math.max(0, Math.round(b.player.hp)), interrupted: true,
    }), (t) => battleScript(t, o, b, E));
  }

  // Tapping the dim backdrop doesn't steal focus or select text
  root.addEventListener('pointerdown', (e) => { if (e.target === root) e.preventDefault(); });
  root.addEventListener('click', (e) => { if (e.target === root && beat && beat.kind === 'say') advance(); });

  return {
    get open() { return !!resolveRun; },
    run,
    battle,
    confirm() { if (resolveRun) advance(); },
    back() { if (resolveRun) cancelKey(); },
    onKey(e) {
      if (!resolveRun) return false;
      const c = e.code;
      const b = beat;
      if (c === 'Tab') {
        e.preventDefault();
        if (b && b.kind === 'pick') moveCursor(b.active + (e.shiftKey ? -1 : 1));
        else ui?.screen.focus({ preventScroll: true });
        return true;
      }
      if (b && b.kind === 'pick' && b.kit) {
        // the kit's grid changes shape with the screen: move by geometry
        const d = KEY_LEFT.includes(c) ? [-1, 0] : KEY_RIGHT.includes(c) ? [1, 0] : KEY_UP.includes(c) ? [0, -1] : KEY_DOWN.includes(c) ? [0, 1] : null;
        if (d) {
          e.preventDefault();
          const rects = b.btns.map((n) => { const r = n.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; });
          const j = navTarget(rects, b.active, d[0], d[1]);
          if (j >= 0) moveCursor(j);
          return true;
        }
      }
      if (KEY_CONFIRM.includes(c)) { e.preventDefault(); if (!e.repeat) this.confirm(); return true; }
      if (KEY_CANCEL.includes(c)) { e.preventDefault(); if (!e.repeat) this.back(); return true; }
      return true; // swallow everything else while the battle is up
    },
  };
}
