// ═══════════════════════════════════════════════
// DUEL — GBA-style battle screen, two modes:
//
// run()    the scripted story battle:
//          YOUSSEF vs RIVAL FATE (SUMMER '26 GUARDIAN).
//   Turn 1  player picks a move → strong hit (the
//           4 earned Arc moves when `moves` is passed)
//   Turn 2  RIVAL FATE uses ACHILLES SNAP → crit,
//           HP 100 → 15, status INJURED
//   Turn 3  player picks a gritty move → the heel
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
// ═══════════════════════════════════════════════

import { el, clear, svgIcon } from './dom.js';
import { TURN_TEXT } from '../../data/story/foes.js';
import { VEIL_TEXT } from '../../data/story/ch4.js';
import { BOOT_BATTLE_TEXT as BOOT } from '../../data/story/ch6.js';
import {
  normalizeMove, createBattle, startEvents, resolveTurn, availableMoves, playerLocked, lucidReady, lucidPeek,
  battleOver, battleResult, scaleFoe, canonicalType, typeMultiplier, countdownLeft, veilBlocks, STRUGGLE,
  STRONG_MUL, BOOST_MUL, PASSIVE_MUL, JETLAG_MUL, PIERCE_MUL, GUARD_MUL, MIN_DMG_ME, ME_DAZE_MISS, FOE_DAZE_MISS, STATUS_TURNS,
} from '../game/battle.js';
import { duelistPoses, lookFrameCanvas } from '../game/sprites.js';
import { scene, artDuelist } from '../game/art/core.js';
import { DUEL_RIG, duelSoles, setDuelBoardDetached, duelBoardCanvas } from '../game/art/duelists.js';
import { pickVenue, paintVenue, paintGround, stageMarks } from './venues.js';

const GUARD_MS = 180;       // a held key from the overworld can't skip frame 1
const SHUTTER_MS = 420;     // battle-flash intro length
const CHAR_MS = 18;         // typewriter speed
const CLOSE_MS = 240;       // §8 exit
const HP_TICK_MS = 33;      // HP drain step
const INTRO_MS = 760;       // entrance (320) + settle (140) + rail reveal + slack
const CANCEL = Symbol('duel-cancel');

const KEY_LEFT = ['ArrowLeft', 'KeyA'];
const KEY_RIGHT = ['ArrowRight', 'KeyD'];
const KEY_UP = ['ArrowUp', 'KeyW'];
const KEY_DOWN = ['ArrowDown', 'KeyS'];
const KEY_CONFIRM = ['Space', 'Enter', 'NumpadEnter', 'KeyZ', 'KeyE'];
const KEY_CANCEL = ['Escape', 'KeyX'];

const FOE = { name: 'Rival Fate', level: 26, sub: "Summer '26" }; // display strings (G4: mixed case)

// Turn 1: confident pre-trip moves. Escape moves the cursor to `cautious`
// (a second press picks it), so it never commits a move by accident.
const MOVES_T1 = [
  { id: 'flight', label: 'BOOK FLIGHT', type: 'AIR', line: (c) => `Ticket confirmed. Window seat, straight through to ${c}.` },
  { id: 'gear', label: 'PACK A7III', type: 'GEAR', line: () => `Batteries full, lens clean, strap over the shoulder.` },
  { id: 'route', label: 'PLOT ROUTE', type: 'GRAPH', line: () => `Seven stops on the list. Every train timed to the minute.` },
  { id: 'sprint', label: 'SPRINT AHEAD', type: 'SPEED', line: () => `First step off the baseline. Clean, fast, effortless.` },
];
const CAUTIOUS_T1 = 2;
const FRAME_MS = 400;       // the foe's two-frame idle flicker

// Turn 3: injured moves — none of them can win this one.
const MOVES_T3 = [
  { id: 'push', label: 'PUSH THROUGH', type: 'GRIT', tried: (n) => `${n} tries to push off…` },
  { id: 'stand', label: 'TRY TO STAND', type: 'GRIT', tried: (n) => `${n} tries to stand…` },
  { id: 'help', label: 'CALL FOR HELP', type: 'SOS', tried: (n) => `${n} calls out, tries one step…` },
  { id: 'defer', label: "DEFER TO '27", type: 'PLAN', tried: (n) => `${n} tests the foot once more…` },
];
const CAUTIOUS_T3 = 3;

// ── battle() presentation (the maths lives in game/battle.js) ──
const NO_PP_LINE = 'No uses left for this battle!';
const RED_TAPE_LINE = 'RED TAPE! The same move twice in a row? Denied.';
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
// The status names as the rules call them; the rail sets them in sentence case (statusWord)
const STATUS_TAG = { // [name, trigger note when untimed]
  boost: ['BOOST', ' · next attack'], guard: ['GUARD', ' · next hit'], dazed: ['DAZED', ' · next attack'],
  delayed: ['DELAYED', ''], jetlag: ['JET-LAG', ''], redtape: ['RED TAPE', ''], regen: ['REGEN', ''], veil: ['VEIL', ''],
};
const statusWord = (k) => { const w = STATUS_TAG[k][0].toLowerCase(); return w[0].toUpperCase() + w.slice(1); };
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

const reducedMotion = () =>
  typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

const hpLevel = (v) => (v > 50 ? 'hi' : v > 20 ? 'mid' : 'low');
const upper = (v, d) => String(v == null || v === '' ? d : v).toUpperCase();
const num = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);
const typeClass = (type) => `t-${String(type).toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;

/**
 * G4: names and moves are stored as all-caps display strings ("TRAIL DASH",
 * "TIDE WARDEN"); the duel sets them in mixed case. Words with digits
 * (A7III, '27, 356M) and known abbreviations keep their capitals, hyphenated
 * parts are capitalised each, short joining words stay lower case. A string
 * the writer already set in mixed case is returned untouched.
 */
const KEEP_CAPS = new Set(['A7III', 'PP', 'HP', 'XP', 'NYC', 'PA', 'OK', 'UK', 'USA', 'TV', 'DJ', 'ID']);
const SMALL_WORDS = new Set(['of', 'the', 'to', 'and', 'in', 'on', 'at', 'for', 'a', 'an', 'by', 'de', 'du', 'la', 'le', 'el', 'into', 'vs', 'or']);
export function disp(v) {
  const str = String(v ?? '');
  if (!str || /\p{Ll}/u.test(str)) return str;
  return str.split(' ').map((w, wi) => w.split(/([-/])/).map((part) => {
    const core = part.replace(/[^\p{L}\p{N}]/gu, '');
    if (!core || /\d/.test(core) || KEEP_CAPS.has(core)) return part;
    const lo = part.toLowerCase();
    if (wi > 0 && SMALL_WORDS.has(core.toLowerCase())) return lo;
    return lo.replace(/\p{L}/u, (c) => c.toUpperCase());
  }).join('')).join(' ');
}

// ── HD stage: symbols, forecast and contact marks (§8) ──
// Original pictograms on the 24 grid (2.25 round stroke, currentColor).
const ICON = {
  caret: 'M9 6l6 6-6 6',
  check: 'M5 12.5l4.2 4.2L19 7',
  next: 'M6.5 9.5 12 15l5.5-5.5',
  up: 'M12 19V6M6.5 11.5 12 6l5.5 5.5',
  down: 'M12 5v13M6.5 12.5 12 18l5.5-5.5',
};
/** Type pictograms: shape and word always identify the type. */
export const TYPE_ICON = {
  WAVE: ['M3 18c3.2 0 4.6-2.2 5.6-5.4C9.9 8.6 12.6 6 16 6c2.6 0 4.5 1.6 4.5 3.9 0 1.8-1.3 3-2.9 3-1.5 0-2.5-1-2.5-2.3', 'M3 21h18'], // curling breaker
  GRIT: ['M2.8 19.5 8 10.2l3 3.9 3.4-7.6 6.8 13Z', 'M7.2 16.4h4.6M12.6 13h3.2'], // layered crag
  GEAR: ['M12 3.8a8.2 8.2 0 1 0 0 16.4 8.2 8.2 0 0 0 0-16.4Z', 'M12 3.8l2.4 6.6M20.2 12l-6.6 2.4M12 20.2l-2.4-6.6M3.8 12l6.6-2.4'], // camera iris
  SPEED: ['M3.5 9.2c5.4 0 9.6-1.2 17-4.6', 'M3.5 16.4c6.2 0 10.6-1.6 17-5.6'], // two swept lane stripes
  GRAPH: ['M6.2 14.8a2.2 2.2 0 1 0 0 4.4 2.2 2.2 0 0 0 0-4.4ZM12 4.3a2.2 2.2 0 1 0 0 4.4 2.2 2.2 0 0 0 0-4.4ZM17.8 12.8a2.2 2.2 0 1 0 0 4.4 2.2 2.2 0 0 0 0-4.4Z', 'M7.3 15 10.9 8.5M13.3 8.3l3.4 4.8M8.4 16.9l7.2-1.6'], // three joined nodes
  DELAY: ['M3.5 7.5h11.8l5.2 5.2v4.8H3.5Z', 'M15.3 7.5v5.2h5.2M8.5 10v1.4M8.5 13.8v1.4'], // folded late ticket
  SOUL: ['M6.5 10.5h11l-1.5 9a1.2 1.2 0 0 1-1.2 1H9.2a1.2 1.2 0 0 1-1.2-1Z', 'M10 7.5c-.9-1 .9-2.2 0-3.4M14 7.5c-.9-1 .9-2.2 0-3.4'], // steaming glass
  FATE: ['M6 3.5h12M6 20.5h12', 'M7.2 3.5c0 5 4.8 5.8 4.8 8.5s-4.8 3.5-4.8 8.5M16.8 3.5c0 5-4.8 5.8-4.8 8.5s4.8 3.5 4.8 8.5'], // pinched hourglass
  MIXED: ['M12 20.5 3.6 9.2a10.6 10.6 0 0 1 16.8 0Z', 'M12 20.5V5.4'], // split fan
};
/** Status marks: boost rising bar, guard folded umbrella, dazed orbit, delayed trailing ticket,
 *  jet-lag tilted dial, red tape crossed strip, regen sprout, veil double contour. */
const STATUS_ICON = {
  boost: ['M4.5 19.5h3.6v-4.2H4.5ZM10.2 19.5h3.6v-8.4h-3.6ZM15.9 19.5h3.6V6.5h-3.6Z'],
  guard: ['M12 3.5v14.2a2.3 2.3 0 0 1-4.6 0', 'M12 3.5 8.6 13h6.8Z'],
  dazed: ['M2.8 12.6c0-2.4 4.1-4.4 9.2-4.4s9.2 2 9.2 4.4-4.1 4.4-9.2 4.4-9.2-2-9.2-4.4Z', 'M17.2 7.4a1.6 1.6 0 1 0 0 .1'],
  delayed: ['M8.2 7.6h11.3v8.8H8.2Z', 'M2.5 10h3.4M3.6 14h2.3M13.8 9.8v4.4'],
  jetlag: ['M12 3.8a8.2 8.2 0 1 0 0 16.4 8.2 8.2 0 0 0 0-16.4Z', 'M12 12l4.2-3.6M12 12l-1.6 2.6'],
  redtape: ['M3.2 8.2l17.6 7.6M3.2 15.8l17.6-7.6'],
  regen: ['M12 20.5v-8.6', 'M12 11.9c0-3.3 2.2-5.6 6.4-5.6 0 3.3-2.2 5.6-6.4 5.6ZM12 14.6c0-2.8-1.9-4.6-5.4-4.6 0 2.8 1.9 4.6 5.4 4.6Z'],
  veil: ['M6.8 19.5v-2.6a3.6 3.6 0 0 1 7.2 0v2.6M10.4 10.6a2.8 2.8 0 1 0 0-5.6 2.8 2.8 0 0 0 0 5.6Z', 'M16.4 6.8a2.8 2.8 0 0 1 0 5.2M17.6 19.5v-2.6a3.6 3.6 0 0 0-2-3.2'],
  injured: ['M5 14.8 14.8 5a3.1 3.1 0 0 1 4.4 4.4L9.4 19.2A3.1 3.1 0 0 1 5 14.8Z', 'M9.6 10.4l4 4'],
};
/** Type colours on paper (§8); ink on brass and paper on dark come from CSS. */
const TYPE_COLOUR = { WAVE: '#147D9A', GRIT: '#AF5338', GEAR: '#3960A5', SPEED: '#B44E22', GRAPH: '#674BA2', DELAY: '#963D63', SOUL: '#267355', FATE: '#503D74', MIXED: '#365A69' };
const canonical = (t) => { const c = canonicalType(t); return TYPE_ICON[c] ? c : 'MIXED'; };
const typeWord = (t) => { const c = canonicalType(t); return c ? c[0] + c.slice(1).toLowerCase() : ''; };
const typeMark = (t) => el('span', { class: `dh-typemark ${typeClass(canonical(t))}` }, svgIcon(TYPE_ICON[canonical(t)], { size: 20, cls: 'dh-ico' }), el('span', { class: 'dh-typeword', text: typeWord(t) }));
const statusTag = (kind, text) => el('span', { class: `dh-tag is-${kind}` }, svgIcon(STATUS_ICON[kind] || STATUS_ICON.dazed, { size: 16, width: 2.4, cls: 'dh-ico' }), el('span', { text }));
const REASON_SHORT = { pp: 'No uses left', redtape: 'Red tape', seated: 'Seated', recharge: 'Resting', queued: 'Locked' };
const PICK_CUE = { touch: 'Tap a move to see what it does', pointer: 'Click or press Enter to use' };
const fmtCue = (label) => `Tap ${label} again to use it`;

/** battle.js levelMul (kept private there); mirrored for the forecast only. */
const levelMul = (lv) => 0.9 + Math.min(40, Math.max(1, lv)) * 0.015;
function typeMulVs(b, m, them) {
  const base = typeMultiplier(m.type, them.type, { year: b.year });
  return them.weakTo?.includes(m.type) ? Math.max(base, STRONG_MUL) : base;
}
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

/** The move's power right now, as resolveTurn will compute it (no roll: a range stays a range). */
function powerNow(b, m) {
  const me = b.player;
  const round = b.round + 1; // resolveTurn counts the round before anyone acts
  const fav = b.favour && b.favour.ids.includes(m.id) ? b.favour.mul : 1;
  const one = (p0) => {
    let p = p0 + (m.escalate ? m.escalate * (me.uses[m.id] || 0) : 0) + (m.ramp ? m.ramp * round : 0);
    if (m.desperation) p = Math.round(p * (1 + (1 - me.hp / me.max) * 1.5));
    if (fav !== 1) p = Math.round(p * fav);
    return p;
  };
  return m.powerRange ? [one(m.powerRange[0]), one(m.powerRange[1])] : [one(m.power), one(m.power)];
}

// Some clocks specify only a move id. Use its authored name everywhere.
function clockLabel(foe, clock) {
  const move = foe.moves.find((m) => m.id === clock.move);
  return disp(clock.label || move?.label || clock.move.replaceAll('_', ' ').toUpperCase());
}

/**
 * §8 forecast contract: three lines from live state, in order. Reads only:
 * availableMoves, playerLocked, countdownLeft, visible statuses, the public
 * queue and a committed LUCID read. Never chooseFoeMove, resolveTurn,
 * lucidPeek or the rng.
 * @returns {{ name: string, lines: [string, string, string] }}
 */
export function forecast(b, i) {
  const p = b.player, f = b.foe;
  const av = availableMoves(b);
  const a = av[i];
  const m = a?.move;
  if (!m) return { name: '', lines: ['', '', ''] };
  const T = typeWord(m.type);
  const attack = m.power > 0 || m.fixed > 0 || !!m.powerRange;
  const stuck = av.every((x) => !x.usable) && !playerLocked(b);
  const fav = b.favour && b.favour.ids.includes(m.id) ? b.favour.mul : 1;

  // 1 · type versus target, edge or decoy, power and hits, or heal
  let l1;
  if (attack) {
    const mult = typeMulVs(b, m, f);
    const head = f.type ? `${T} into ${typeWord(f.type)}` : T;
    if (f.veil > 0 && veilBlocks(m)) l1 = `${T} into the decoy · no damage`;
    else if (m.fixed) l1 = `${head} · ${m.fixed} damage${p.dazed ? ' if it lands' : ''}`;
    else {
      let mul = mult;
      if (p.boost) mul *= BOOST_MUL;
      if (p.passive?.kind === 'wave_boost' && m.type === 'WAVE') mul *= PASSIVE_MUL;
      if (p.status.jetlag > 0) mul *= JETLAG_MUL;
      if (m.effects.includes('pierce')) mul *= PIERCE_MUL;
      else if (f.guard) mul *= GUARD_MUL;
      const [plo, phi] = powerNow(b, m);
      const lv = levelMul(p.level);
      const lo = Math.max(MIN_DMG_ME, Math.round(plo * lv * mul * 0.9)) * m.hits;
      const hi = Math.max(MIN_DMG_ME, Math.round(phi * lv * mul * 1.1)) * m.hits;
      const edge = mult > 1.001 ? ' ×1.5' : mult < 0.999 ? ' ×0.67' : '';
      const pw = plo === phi ? `${plo}` : `${plo}–${phi}`;
      // read from live values: power now, then the damage range a landed hit would do (never a promise it lands)
      l1 = `${head}${edge} · ${m.hits > 1 ? `${m.hits} × ${pw}` : pw} power · ≈${lo === hi ? lo : `${lo}–${hi}`} damage`;
    }
  } else if (m.healFull || m.heal > 0) {
    const amt = m.healFull ? p.max - p.hp : Math.min(p.max - p.hp, Math.round(m.heal * fav));
    l1 = amt > 0 ? `${T} · restores ${amt} HP` : `${T} · your HP is already full`;
  } else if (m.regen) l1 = `${T} · +${Math.round(m.regen.hp * fav)} HP a turn for ${plural(m.regen.turns, 'turn')}`;
  else l1 = `${T} · no damage`;

  // 2 · effect and timing, with duration and reason
  const fx = [];
  if (a.reason === 'redtape') fx.push(`Red tape · you can't repeat ${disp(m.label)} this turn`);
  else if (a.reason === 'seated') fx.push(BOOT.seated);
  else if (a.reason === 'pp') fx.push('No uses left this battle');
  if (stuck) fx.splice(0, fx.length, `Every move is blocked · Struggle goes off instead (${STRUGGLE.power} power)`);
  if (!a.reason && p.status.delayed > 0) fx.push(`Queues · ${disp(m.label)} lands next turn`);
  if (!a.reason) {
    if (m.priority) fx.push('Goes first');
    if (attack && f.veil > 0 && !veilBlocks(m)) fx.push('Sees through the veil and lifts it');
    if (attack && p.dazed) fx.push(`You're dazzled · ${Math.round(ME_DAZE_MISS * 100)}% chance this misses`);
    if (attack && f.guard && !m.effects.includes('pierce')) fx.push('Their guard halves this');
    if (m.effects.includes('pierce')) fx.push('Pierce · ignores their guard');
    if (m.effects.includes('dazzle')) fx.push(`${m.chance < 1 ? `${Math.round(m.chance * 100)}% to dazzle` : 'Dazzle'} · ${Math.round(FOE_DAZE_MISS * 100)}% miss chance on their next attack`);
    if (m.effects.includes('boost')) fx.push(`Boost · your next attack ×${BOOST_MUL}`);
    if (m.effects.includes('guard')) fx.push(m.counter > 0 ? 'Guard · halves the next hit, sends half back' : 'Guard · halves the next hit you take');
    if (m.inflict) {
      const n = STATUS_TURNS[m.inflict];
      const what = { delayed: `Delayed ${plural(n, 'turn')} · their moves land a turn late`, jetlag: `Jet-lag ${plural(n, 'turn')} · their attacks −25%`, redtape: `Red tape ${plural(n, 'turn')} · they can't repeat a move` }[m.inflict];
      fx.push(m.inflictChance < 1 ? `${Math.round(m.inflictChance * 100)}%: ${what}` : what);
    }
    if (m.regen && (attack || m.heal)) fx.push(`Regen · +${m.regen.hp} HP a turn for ${plural(m.regen.turns, 'turn')}`);
    if (m.drain > 0) fx.push(`Drain · heals you ${Math.round(m.drain * 100)}% of the damage`);
    if (m.cleanse) fx.push('Clears daze, delay and jet-lag');
    if (m.veil) fx.push(`Veil ${plural(m.veil, 'turn')} · a decoy takes their attacks`);
    if (m.steal === 'boost') fx.push(f.boost ? 'Takes their boost' : 'Would take a boost (they have none)');
    if (m.strip === 'boost') fx.push(f.boost ? 'Cancels their boost' : 'Cancels a boost (they have none)');
    if (m.recharge) fx.push('Recharge · you rest next turn');
    if (m.escalate) fx.push(`+${m.escalate} power each use`);
    if (m.ramp) fx.push(`+${m.ramp} power every round`);
    if (m.desperation) fx.push('Stronger the lower your HP');
    if (m.crit > 0) fx.push(`${Math.round((m.crit + 1 / 16) * 100)}% critical chance`);
    if (fav > 1) fx.push(`The hourglass favours it ×${fav}`);
    if (m.heal > 0 && attack) fx.push(`Then restores up to ${Math.round(m.heal * fav)} HP`);
  }
  if (!fx.length && m.desc) fx.push(m.desc);
  const l2 = fx.slice(0, 2).join(' · ');

  // 3 · the next known event: a landing or a clock first, then a seen move, else hidden
  let l3 = 'Their move is hidden';
  const c = countdownLeft(b);
  const cd = (b.cd || { spec: b.spec?.countdown }).spec;
  if (p.status.delayed > 0 && p.queued !== null && p.moves[p.queued]) l3 = `Lands now · ${disp(p.moves[p.queued].label)}`;
  else if (c) l3 = c.left === 1 && cd?.warn ? String(cd.warn) : `${clockLabel(f, c)} · ${c.left === 1 ? 'goes off on their next turn' : `${c.left} foe turns`}`;
  else if (b.foeNext != null && f.moves[b.foeNext]) l3 = `They'll use ${disp(f.moves[b.foeNext].label)} (you read it)`;
  else if (f.recharge) l3 = 'They rest next turn';
  else if (f.queued !== null && f.moves[f.queued]) l3 = `Queued · their ${disp(f.moves[f.queued].label)} lands this turn`;
  return { name: disp(m.label), lines: [l1, l2, l3] };
}

/** The scripted story duel has no battle state: name the type, say what is known. */
function scriptedForecast(m) {
  const d = m.desc || (m.power !== undefined ? moveDetail(m) : '');
  return { name: disp(m.label), lines: [`${typeWord(m.type)} · opening move`, d, 'Their move is hidden'] };
}

/** 3–7 small opaque marks of one type inside a square of side s (toward = −1: left). */
function drawMarks(g, type, s, toward, crit) {
  const col = TYPE_COLOUR[type] || TYPE_COLOUR.MIXED;
  const paper = '#FFFDF2', ink = '#142C46';
  const n = crit ? 7 : 5;
  const c = s / 2;
  const r = (k) => ((Math.sin(k * 12.9898 + s) * 43758.5453) % 1 + 1) % 1;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  const blob = (x, y, rx, ry, rot, fill, edge) => {
    g.save(); g.translate(x, y); g.rotate(rot);
    g.beginPath(); g.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    if (edge) { g.strokeStyle = edge; g.lineWidth = s * 0.02; g.stroke(); }
    g.fillStyle = fill; g.fill(); g.restore();
  };
  switch (type) {
    case 'WAVE': // three curling breakers with paper foam caps
      for (let k = 0; k < Math.min(n, 4); k++) {
        const x = c + (k - 1.5) * s * 0.2 * toward, y = c + (r(k) - 0.5) * s * 0.4;
        const rr = s * (0.09 + r(k + 3) * 0.05);
        g.strokeStyle = col; g.lineWidth = s * 0.05;
        g.beginPath(); g.arc(x, y, rr, Math.PI * 0.9, Math.PI * 2.2); g.stroke();
        blob(x + rr * 0.9, y - rr * 0.2, rr * 0.35, rr * 0.25, 0, paper, col);
      }
      break;
    case 'GRIT': // kicked grit: irregular chips
      for (let k = 0; k < n + 1; k++) {
        const x = c + (r(k) - 0.5) * s * 0.75, y = c + (r(k + 9) - 0.3) * s * 0.6;
        const q = s * (0.04 + r(k + 4) * 0.05);
        g.fillStyle = k % 3 ? col : '#7A4B33';
        g.beginPath(); g.moveTo(x - q, y); g.lineTo(x - q * 0.2, y - q); g.lineTo(x + q, y - q * 0.3); g.lineTo(x + q * 0.4, y + q * 0.8); g.closePath(); g.fill();
      }
      break;
    case 'GEAR': // an aperture sweeping shut: blades round the contact
      for (let k = 0; k < 6; k++) {
        const a0 = (k / 6) * Math.PI * 2 + 0.3;
        g.fillStyle = k % 2 ? col : mixHex(col, paper, 0.25);
        g.beginPath();
        g.moveTo(c + Math.cos(a0) * s * 0.42, c + Math.sin(a0) * s * 0.42);
        g.lineTo(c + Math.cos(a0 + 1.05) * s * 0.42, c + Math.sin(a0 + 1.05) * s * 0.42);
        g.lineTo(c + Math.cos(a0 + 0.7) * s * 0.16, c + Math.sin(a0 + 0.7) * s * 0.16);
        g.closePath(); g.fill();
      }
      break;
    case 'SPEED': // two swept trails ending at the contact
      g.strokeStyle = col; g.lineWidth = s * 0.06;
      for (const dy of [-0.12, 0.12]) {
        g.beginPath(); g.moveTo(c - toward * s * 0.45, c + dy * s + s * 0.08); g.quadraticCurveTo(c - toward * s * 0.1, c + dy * s, c + toward * s * 0.08, c + dy * s - s * 0.06); g.stroke();
      }
      blob(c + toward * s * 0.12, c, s * 0.05, s * 0.05, 0, paper, col);
      break;
    case 'GRAPH': { // three nodes joining
      const pts = [[c - s * 0.25, c + s * 0.15], [c, c - s * 0.22], [c + s * 0.25, c + s * 0.1]];
      g.strokeStyle = col; g.lineWidth = s * 0.035;
      g.beginPath(); g.moveTo(...pts[0]); g.lineTo(...pts[1]); g.lineTo(...pts[2]); g.closePath(); g.stroke();
      for (const [x, y] of pts) blob(x, y, s * 0.06, s * 0.06, 0, col, paper);
      break;
    }
    case 'DELAY': // a ticket folding
      g.save(); g.translate(c, c); g.rotate(-0.25 * toward);
      g.fillStyle = paper; g.strokeStyle = col; g.lineWidth = s * 0.03;
      g.beginPath(); g.rect(-s * 0.26, -s * 0.13, s * 0.36, s * 0.26); g.fill(); g.stroke();
      g.fillStyle = col;
      g.beginPath(); g.moveTo(s * 0.1, -s * 0.13); g.lineTo(s * 0.26, -s * 0.02); g.lineTo(s * 0.26, s * 0.13); g.lineTo(s * 0.1, s * 0.13); g.closePath(); g.fill();
      g.restore();
      break;
    case 'SOUL': // steam lifting
      g.strokeStyle = col; g.lineWidth = s * 0.045;
      for (let k = 0; k < 3; k++) {
        const x = c + (k - 1) * s * 0.16;
        g.beginPath(); g.moveTo(x, c + s * 0.3); g.bezierCurveTo(x - s * 0.1, c + s * 0.12, x + s * 0.1, c, x - s * 0.02, c - s * 0.25); g.stroke();
      }
      break;
    case 'FATE': // sand transferring
      for (let k = 0; k < 7; k++) blob(c + (r(k) - 0.5) * s * 0.5, c + (k / 7 - 0.5) * s * 0.7, s * 0.03, s * 0.03, 0, k % 2 ? '#C9A45C' : col, null);
      break;
    default: // a few short wedges
      for (let k = 0; k < 4; k++) {
        const a0 = (k / 4) * Math.PI * 2 + 0.6;
        g.strokeStyle = k % 2 ? col : ink; g.lineWidth = s * 0.05;
        g.beginPath(); g.moveTo(c + Math.cos(a0) * s * 0.16, c + Math.sin(a0) * s * 0.16); g.lineTo(c + Math.cos(a0) * s * 0.36, c + Math.sin(a0) * s * 0.36); g.stroke();
      }
  }
  if (crit) { // a crit adds two short ink ticks, still inside the action
    g.strokeStyle = ink; g.lineWidth = s * 0.04;
    for (const a0 of [-0.9, 2.2]) { g.beginPath(); g.moveTo(c + Math.cos(a0) * s * 0.3, c + Math.sin(a0) * s * 0.3); g.lineTo(c + Math.cos(a0) * s * 0.46, c + Math.sin(a0) * s * 0.46); g.stroke(); }
  }
}
/**
 * The move in flight, drawn once across a w×h band from the attacker's hand
 * (dir +1: left to right) to the receiver: Speed's two swept lane stripes,
 * Wave's curling ribbon, Graph's joined nodes, Fate's falling sand, and two
 * tapered strokes for the rest. Opaque type colour with a paper core.
 */
/** Status / event cue colours (§8 status hues on paper). */
const CUE_COLOUR = {
  boost: '#B44E22', stripped: '#B44E22', guard: '#3960A5', dazed: '#674BA2', delayed: '#963D63', queued: '#963D63',
  jetlag: '#503D74', redtape: '#B83B31', regen: '#267355', heal: '#267355', veil: '#365A69', cleanse: '#147D9A', rest: '#365A69',
};
/**
 * One cue mark in an s×s box: the status's own icon drawn large (paper
 * keyline under an ink stroke), or a small arrangement for the events that
 * have no icon (heal crosses, cleanse wipes, rest breaths, red tape strip).
 */
function drawCue(g, kind, s, toward, type) {
  const ink = kind === 'phase' ? (TYPE_COLOUR[canonical(type)] || TYPE_COLOUR.MIXED) : (CUE_COLOUR[kind] || '#365A69');
  const paper = '#F4F0E8';
  g.lineCap = 'round'; g.lineJoin = 'round';
  const stroke = (draw, w) => { g.strokeStyle = paper; g.lineWidth = w + 3.2; draw(); g.stroke(); g.strokeStyle = ink; g.lineWidth = w; draw(); g.stroke(); };
  const icon = (paths, k = 1, dx = 0, dy = 0) => {
    const sc = (s * k) / 24, ox = (s - s * k) / 2 + dx, oy = (s - s * k) / 2 + dy;
    g.save(); g.translate(ox, oy); g.scale(sc, sc);
    const w = 2.4;
    for (const d of paths) { const p = new Path2D(d); g.strokeStyle = paper; g.lineWidth = w + 3.2 / sc; g.stroke(p); }
    for (const d of paths) { const p = new Path2D(d); g.strokeStyle = ink; g.lineWidth = w; g.stroke(p); }
    g.restore();
  };
  switch (kind) {
    case 'heal': // three crosses, staggered, the middle one largest
      for (const [x, y, k] of [[0.5, 0.45, 0.34], [0.2, 0.7, 0.22], [0.8, 0.72, 0.22]]) {
        const r = s * k / 2;
        stroke(() => { g.beginPath(); g.moveTo(s * x - r, s * y); g.lineTo(s * x + r, s * y); g.moveTo(s * x, s * y - r); g.lineTo(s * x, s * y + r); }, Math.max(3, s * 0.07));
      }
      break;
    case 'cleanse': // three short wipes leaning away
      for (let k = 0; k < 3; k++) stroke(() => { g.beginPath(); g.moveTo(s * 0.18, s * (0.34 + k * 0.16)); g.lineTo(s * 0.82, s * (0.26 + k * 0.16)); }, Math.max(2.5, s * 0.05));
      break;
    case 'rest': // three breaths, shortening as they rise
      for (let k = 0; k < 3; k++) {
        const r = s * (0.2 - k * 0.045), x = s * (0.5 + toward * k * 0.08), y = s * (0.78 - k * 0.24);
        stroke(() => { g.beginPath(); g.arc(x, y, r, Math.PI * 1.15, Math.PI * 1.85); }, Math.max(2.5, s * 0.05));
      }
      break;
    case 'redtape': // a broad strip across the torso, its ends cut on the bias
      g.save(); g.translate(s / 2, s / 2); g.rotate(-0.42 * toward);
      g.fillStyle = paper; g.fillRect(-s * 0.48, -s * 0.09, s * 0.96, s * 0.18);
      g.fillStyle = ink; g.beginPath(); g.moveTo(-s * 0.46, -s * 0.07); g.lineTo(s * 0.42, -s * 0.07); g.lineTo(s * 0.46, s * 0.07); g.lineTo(-s * 0.42, s * 0.07); g.closePath(); g.fill();
      g.fillStyle = paper; for (let k = -2; k <= 2; k++) g.fillRect(k * s * 0.16 - s * 0.02, -s * 0.012, s * 0.04, s * 0.024);
      g.restore();
      break;
    case 'stripped': // the boost bars with a stroke through them
      icon(STATUS_ICON.boost, 0.8);
      stroke(() => { g.beginPath(); g.moveTo(s * 0.14, s * 0.84); g.lineTo(s * 0.86, s * 0.16); }, Math.max(2.5, s * 0.06));
      break;
    case 'queued':
      icon(STATUS_ICON.delayed, 0.84);
      break;
    case 'phase':
      icon(TYPE_ICON[canonical(type)] || TYPE_ICON.MIXED, 0.92);
      break;
    default:
      if (STATUS_ICON[kind]) icon(STATUS_ICON[kind], 0.84);
  }
}
function drawTrail(g, type, w, h, dir) {
  const col = TYPE_COLOUR[type] || TYPE_COLOUR.MIXED;
  const paper = '#FFFDF2';
  const X = (t) => (dir > 0 ? t * w : w - t * w);
  g.lineCap = 'round';
  g.lineJoin = 'round';
  const stroke = (pts, wd, c) => {
    g.strokeStyle = c; g.lineWidth = wd;
    g.beginPath(); g.moveTo(X(pts[0][0]), pts[0][1] * h);
    for (let i = 1; i < pts.length - 1; i += 2) g.quadraticCurveTo(X(pts[i][0]), pts[i][1] * h, X(pts[i + 1][0]), pts[i + 1][1] * h);
    g.stroke();
  };
  // a tapered stripe: a filled sliver thin at the tail, full at the head
  const sliver = (y0, y1, bow, wd) => {
    g.fillStyle = col;
    g.beginPath();
    g.moveTo(X(0.02), y0 * h);
    g.quadraticCurveTo(X(0.5), (y0 + y1) / 2 * h + bow * h, X(0.97), y1 * h - wd / 2);
    g.quadraticCurveTo(X(1), y1 * h, X(0.97), y1 * h + wd / 2);
    g.quadraticCurveTo(X(0.5), (y0 + y1) / 2 * h + bow * h + wd * 0.45, X(0.02), y0 * h + 0.6);
    g.closePath(); g.fill();
    g.fillStyle = paper;
    g.beginPath();
    g.moveTo(X(0.45), (y0 + y1) / 2 * h + bow * h + wd * 0.12);
    g.quadraticCurveTo(X(0.75), y1 * h - wd * 0.05 + bow * h * 0.4, X(0.94), y1 * h);
    g.quadraticCurveTo(X(0.75), y1 * h + wd * 0.12 + bow * h * 0.4, X(0.45), (y0 + y1) / 2 * h + bow * h + wd * 0.2);
    g.closePath(); g.fill();
  };
  const wd = Math.max(4, h * 0.16);
  switch (type) {
    case 'SPEED': sliver(0.30, 0.38, -0.06, wd); sliver(0.70, 0.62, 0.05, wd * 0.85); break;
    case 'WAVE': {
      const pts = [[0, 0.7]];
      for (let i = 1; i <= 8; i++) pts.push([i / 8, i % 2 ? 0.28 : 0.62]);
      stroke(pts, wd * 0.9, col);
      stroke(pts.map(([x, y]) => [x, y - 0.06]), wd * 0.3, paper);
      break;
    }
    case 'GRAPH': {
      const n = 5;
      const P = Array.from({ length: n }, (_, i) => [i / (n - 1) * 0.94 + 0.03, i % 2 ? 0.3 : 0.66]);
      g.strokeStyle = col; g.lineWidth = wd * 0.4;
      g.beginPath(); P.forEach(([x, y], i) => (i ? g.lineTo(X(x), y * h) : g.moveTo(X(x), y * h))); g.stroke();
      for (const [x, y] of P) { g.fillStyle = col; g.beginPath(); g.arc(X(x), y * h, wd * 0.62, 0, Math.PI * 2); g.fill(); g.fillStyle = paper; g.beginPath(); g.arc(X(x), y * h, wd * 0.26, 0, Math.PI * 2); g.fill(); }
      break;
    }
    case 'FATE': case 'SOUL':
      for (let i = 0; i < 7; i++) { g.fillStyle = i % 2 ? '#C9A45C' : col; g.beginPath(); g.arc(X(0.08 + i * 0.13), h * (0.5 + Math.sin(i * 1.7) * 0.22), wd * (0.32 + (i / 7) * 0.3), 0, Math.PI * 2); g.fill(); }
      break;
    default: sliver(0.36, 0.44, -0.05, wd * 0.9); sliver(0.64, 0.58, 0.04, wd * 0.7);
  }
}
function mixHex(a, b, t) {
  const p = (h) => [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16));
  const x = p(a), y = p(b);
  return `rgb(${x.map((v, k) => Math.round(v + (y[k] - v) * t)).join(',')})`;
}

/** Sanitise one move object (player or foe) into the battle.js move shape. */
const normMove = (m, i) => normalizeMove(m, i);

/** One-line tactical readout: "2×22 WAVE · Strikes twice!" ('' when there's nothing to say). */
function moveDetail(m) {
  if (!m.power && !m.heal && !m.healFull && !m.fixed && !m.powerRange && !m.effect && !m.regen && !m.inflict && !m.desc) return '';
  const bits = [];
  if (m.fixed > 0) bits.push(`${m.fixed} FIXED ${m.type}`);
  else if (m.powerRange) bits.push(`${m.powerRange[0]}–${m.powerRange[1]} ${m.type}`);
  else if (m.power > 0) bits.push(`${m.hits > 1 ? `${m.hits}×` : ''}${m.power} ${m.type}`);
  else bits.push(m.type);
  if (m.healFull) bits.push('FULL HP');
  else if (m.heal > 0) bits.push(`+${m.heal} HP`);
  if (m.priority) bits.push('FIRST');
  const note = m.desc || EFFECT_NOTE[m.effect] || INFLICT_NOTE[m.inflict]
    || (m.hits > 1 ? (m.hits === 2 ? 'Strikes twice!' : `Strikes ${m.hits} times!`) : '')
    || (m.crit > 0 ? 'High critical-hit ratio!' : '')
    || (m.regen ? `Heals ${m.regen.hp} a turn for ${m.regen.turns} turns.` : '')
    || (m.heal > 0 && !m.power ? 'Restores HP.' : '');
  if (note) bits.push(note);
  return bits.join(' · ');
}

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

export function createDuel(root, audio) {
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

  /**
   * Restart a one-shot CSS class on a node. Attacks no longer come through
   * here: exchange() runs them on one clock. A flash is a lone contact (a
   * dazzle, a counter), and there is no screen shake (§8).
   */
  function pulse(node, cls, ms) {
    if (!node) return;
    if (cls === 'is-flash') { contact(sideOf(node)); return; }
    if (cls === 'is-shake' || cls === 'is-lunge') return;       // §8: no whole-screen shake; lunges live in exchange()
    if (cls === 'is-crit') { if (ui) ui.crit = true; return; } // a crit spends more marks, no flash wash
    node.classList.remove(cls);
    void node.offsetWidth; // reflow so the animation replays
    node.classList.add(cls);
    later(() => node.classList.remove(cls), ms);
  }

  // ── Figures on the stage ──
  const sideOf = (node) => (ui && node === ui.meMon ? 'player' : 'foe');
  const otherSide = (side) => (side === 'player' ? 'foe' : 'player');
  /** Owner D's rig for this figure (read only), or null for looks and legacy art. */
  const rigOf = (f) => (f && f.poses && DUEL_RIG.SKEL[f.id] && DUEL_RIG.DUEL[f.id]) ? { skel: DUEL_RIG.SKEL[f.id], duel: DUEL_RIG.DUEL[f.id] } : null;

  /**
   * Swap a figure to one of its HD poses and stand it so the rear heel stays
   * where it was planted (G2: no whole-body slide). `squash` (CSS px) presses
   * the figure down onto its soles for the receiver's contact. A board that
   * stands in the sand (the Warden's longboard) is its own grounded object
   * (gate-1 04), so no pose, squash or heel shift ever reaches it.
   */
  function pose(side, name, { squash = 0 } = {}) {
    const f = ui?.figs?.[side];
    if (!f || !f.poses || !f.poses[name]) return;
    if (f.pose === name && f.squash === squash) return;
    f.pose = name;
    f.squash = squash;
    paintPose(f);
    standFigure(f);
    paintGroundNow();
  }
  /** Vertical compression about the soles for a squash of f.squash CSS px. */
  const squashK = (f) => (f.squash > 0 && f.box ? Math.max(0.9, 1 - f.squash / f.box.ay) : 1);
  function paintPose(f) {
    const src = f.poses[f.pose] || f.poses.rest;
    f.el.dataset.pose = f.pose;
    const W = f.el.width, H = f.el.height;
    const k = squashK(f);
    f.g.clearRect(0, 0, W, H);
    const footY = f.box ? f.box.ay * (H / f.box.h) : H;
    f.g.save();
    f.g.translate(0, footY);
    f.g.scale(1, k);
    f.g.drawImage(src, 0, -footY, W, H);
    f.g.restore();
  }
  /** Rear-heel pin: shift (CSS px) that keeps the rear ankle of `pose` over the rest pose's. */
  function heelShift(f) {
    const rig = rigOf(f);
    if (!rig || !f.kA) return 0;
    const rest = rig.skel.rest, cur = rig.skel[f.pose] || rest;
    return rig.duel.s * (rest.nA[0] - cur.nA[0]) * f.kA;
  }
  function standFigure(f) {
    const wrap = f.el.parentNode;
    f.dx = heelShift(f);
    if (ui?.layout?.[f.side]) ui.layout[f.side].dx = f.dx;
    if (wrap) wrap.style.transform = f.dx ? `translateX(${f.dx.toFixed(1)}px)` : '';
  }
  // Keep the defeated pose on its mark for the knockout line and the exit.
  function defeat(side) {
    const f = ui.figs[side];
    if (f.poses?.defeat) pose(side, 'defeat');
    else f.el.parentNode.classList.add('is-faint');
  }

  /**
   * G1 · one clock for a resolved ordinary attack (§8 motion):
   *   0     gather (attacker's gather pose)
   *   110   travel (follow-through pose, the move's trail leaves the hand)
   *   260   contact: trail reaches the receiver, receiver recoils and is
   *         pressed 4 px, the move's marks, hit audio, and the HP change
   *         (lost segment 100 ms, then 280 ms catch-up) all start together
   *   325   follow-through released
   *   500   both figures back at rest
   * A miss travels and recovers with no contact. Returns a promise that
   * settles once the HP change and the recovery have both finished.
   * @param {'player'|'foe'} att
   * @param {{type?:string, crit?:boolean, hp?:number|null, stop?:number|null, drainMs?:number, contactAt?:number, sound?:string, miss?:boolean, hurt?:boolean}} o
   */
  function exchange(att, { type = 'MIXED', crit = false, hp = null, stop = null, drainMs = 380, contactAt = 260, sound = 'hit', miss = false, hurt = false } = {}) {
    const rec = otherSide(att);
    const t = token;
    const rm = reducedMotion();
    const T = canonical(type);
    if (ui) {
      ui.fxType = T;
      ui.clock0 = performance.now();
      root.dataset.strike = String(Math.round(ui.clock0)); // capture harnesses time frames from the real gather
    }
    return wait((done) => {
      let left = (miss || hp == null) ? 1 : 2;
      const one = () => { if (--left <= 0) done(); };
      const at = (ms, fn) => later(() => { if (t === token && ui) fn(); }, rm ? 0 : ms);
      if (!rm) {
        pose(att, 'gather');
        at(110, () => { pose(att, 'follow'); trail(att, T, contactAt - 110); });
      }
      at(contactAt, () => {
        if (!miss) {
          if (sound === 'critHit') audio.play('critHit'); else audio.play(sound);
          marks(rec, T, crit);
          if (!rm) pose(rec, 'recoil', { squash: 4 });
          if (hp != null) drainHp(rec, hp, drainMs, stop).then(one, one);
        }
      });
      at(325, () => { if (ui?.trail) ui.trail.classList.remove('is-on'); });
      at(rm ? 0 : 500, () => {
        pose(att, 'rest');
        pose(rec, hurt ? 'hurt' : 'rest');
        one();
      });
    });
  }
  /** A lone contact (dazzle flash, guard counter): marks, a short recoil, no strike. */
  function contact(side) {
    const t = token;
    marks(side, ui?.fxType || 'MIXED', !!ui?.crit);
    if (ui) ui.crit = false;
    if (reducedMotion()) return;
    pose(side, 'recoil', { squash: 4 });
    later(() => { if (t === token) pose(side, 'rest'); }, 240);
  }

  /**
   * The move travelling (110 → contact): its trail drawn once between the
   * attacker's hand and the receiver's torso, uncovered from the hand in
   * three steps so it reaches the receiver exactly at contact.
   */
  function trail(att, type, ms) {
    if (!ui?.trail || !ui.layout) return;
    const A = ui.layout[att], R = ui.layout[otherSide(att)];
    if (!A || !R) return;
    const dpr = ui.layout.dpr;
    const dir = att === 'player' ? 1 : -1;
    const x0 = A.x + (A.dx || 0) + dir * A.h * 0.22, x1 = R.x + (R.dx || 0) - dir * R.h * 0.08;
    const y = (A.y - A.h * 0.56 + R.y - R.h * 0.56) / 2;
    const w = Math.max(8, Math.abs(x1 - x0)), h = Math.max(24, Math.min(A.h, R.h) * 0.3);
    const c = ui.trail;
    c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
    c.style.width = `${w}px`; c.style.height = `${h}px`;
    c.style.left = `${Math.round(Math.min(x0, x1))}px`; c.style.top = `${Math.round(y - h / 2)}px`;
    const g = c.getContext('2d');
    if (!g) return;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    drawTrail(g, type, w, h, dir);
    c.dataset.dir = dir > 0 ? 'r' : 'l';
    const steps = [0.34, 0.68, 1];
    const t = token;
    steps.forEach((k, i) => later(() => {
      if (t !== token || !ui) return;
      c.style.setProperty('--reach', `${Math.round((1 - k) * 100)}%`);
      if (i === 0) c.classList.add('is-on');
    }, Math.round((ms / steps.length) * i)));
  }

  /** 3–7 small opaque marks drawn inside the action, at the receiver's torso. */
  function marks(side, type, crit) {
    if (!ui?.fx || !ui.layout) return;
    const L = ui.layout[side];
    if (!L) return;
    const fx = ui.fx;
    const s = Math.round(L.h * 0.42);
    const dpr = ui.layout.dpr;
    fx.width = Math.round(s * dpr);
    fx.height = Math.round(s * dpr);
    fx.style.width = `${s}px`;
    fx.style.height = `${s}px`;
    const toward = side === 'foe' ? -1 : 1;     // marks lean back toward the attacker
    fx.style.left = `${Math.round(L.x + (L.dx || 0) - s / 2 + toward * L.h * 0.08)}px`;
    fx.style.top = `${Math.round(L.y - L.h * 0.58 - s / 2)}px`;
    const g = fx.getContext('2d');
    if (g) {
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, s, s);
      drawMarks(g, canonical(type), s, toward, crit);
    }
    fx.classList.remove('is-on');
    void fx.offsetWidth;
    fx.classList.add('is-on');
    later(() => fx.classList.remove('is-on'), reducedMotion() ? 160 : 65 + 175 + 60);
  }

  /**
   * A status, effect or turn event shown on the stage: one flat opaque mark
   * (ink in the status colour on a paper keyline, never a glow) that rises a
   * few pixels off the figure and fades (900 ms; a fade alone with reduced
   * motion). Several may stand at once; each removes itself.
   */
  function stageCue(side, kind, { type = null } = {}) {
    if (!ui?.layout || !ui.fx?.parentNode) return;
    const L = ui.layout[side];
    if (!L) return;
    const dpr = ui.layout.dpr;
    const s = Math.round(Math.max(30, Math.min(64, L.h * 0.2)));
    const toward = side === 'foe' ? -1 : 1;
    const cx = L.x + (L.dx || 0);
    // where the mark stands: over the head, in front of the torso, or at the feet
    const at = {
      guard: [toward * L.h * 0.2, -L.h * 0.55], redtape: [0, -L.h * 0.55], regen: [toward * -L.h * 0.12, -L.h * 0.14],
      heal: [toward * -L.h * 0.16, -L.h * 0.6], cleanse: [0, -L.h * 0.62], rest: [toward * L.h * 0.12, -L.h * 0.92],
    }[kind] || [0, -L.h * 1.08];
    const big = kind === 'redtape' ? 1.9 : kind === 'heal' || kind === 'cleanse' ? 1.3 : 1;
    const S = Math.round(s * big);
    const c = el('canvas', { class: 'dh-cuefx', 'aria-hidden': 'true' });
    c.width = Math.round(S * dpr); c.height = Math.round(S * dpr);
    c.style.width = `${S}px`; c.style.height = `${S}px`;
    c.style.left = `${Math.round(cx + at[0] - S / 2)}px`;
    c.style.top = `${Math.round(L.y + at[1] - S / 2)}px`;
    const g = c.getContext('2d');
    if (g) { g.setTransform(dpr, 0, 0, dpr, 0, 0); drawCue(g, kind, S, toward, type); }
    ui.fx.parentNode.insertBefore(c, ui.fx);
    later(() => c.remove(), reducedMotion() ? 700 : 900);
  }

  // ── HP meters (absolute HP; percentages only drive the colour) ──
  function paintHp(side, v, { lost = false } = {}) {
    const s = ui[side];
    const hp = Math.max(0, Math.min(s.max, v));
    const pct = s.max > 0 ? (hp / s.max) * 100 : 0;
    s.fill.style.transition = 'none';
    s.fill.style.width = `${pct}%`;
    if (!lost) s.lost.style.width = `${pct}%`;
    s.bar.dataset.level = hpLevel(pct);
    s.bar.setAttribute('aria-valuenow', String(Math.round(hp)));
    s.bar.setAttribute('aria-valuetext', `${Math.round(hp)} of ${s.max}`);
    if (s.num) s.num.textContent = `${Math.round(hp)}/${s.max}`;
    s.hp = hp;
  }
  /**
   * §8 / order 17: the fill moves over 100 ms, a solid lost-health segment holds 100 ms
   * then catches up over 280 ms; the number counts on the same clock.
   */
  function drainHp(side, to, ms = 900, stopAt = null) {
    const s = ui[side];
    const from = s.hp;
    // stopAt: drain toward `to` on the same curve, but halt there (Chapter 7's held tendon)
    const halt = stopAt != null && stopAt > to ? stopAt : null;
    const end = halt ?? to;
    const pctOf = (v) => `${s.max > 0 ? (Math.max(0, Math.min(s.max, v)) / s.max) * 100 : 0}%`;
    if (reducedMotion() || ms <= 0) { s.fill.style.transition = 'none'; paintHp(side, end); return Promise.resolve(); }
    // gate-1 12 / order 17: the fill edge moves to the new value over 100 ms
    // (so it is visibly moving just after contact), the solid lost segment
    // holds those 100 ms, then catches up over 280 ms; the number counts on
    // the same 380 ms clock. A heal grows the fill over 280 ms.
    const loss = end < from;
    s.lost.style.transition = 'none';
    s.lost.style.width = pctOf(loss ? from : end);
    s.fill.style.transition = 'none';
    s.fill.style.width = pctOf(from);
    void s.fill.offsetWidth;
    s.lost.style.transition = '';
    s.fill.style.transition = `width ${loss ? 100 : 280}ms linear`;
    s.fill.style.width = pctOf(end);
    s.bar.dataset.level = hpLevel(s.max > 0 ? (end / s.max) * 100 : 0);
    if (loss) later(() => { if (ui && ui[side] === s) s.lost.style.width = pctOf(end); }, 100);
    const dur = Math.min(ms, 380);
    const num = (v) => {
      s.bar.setAttribute('aria-valuenow', String(Math.round(v)));
      s.bar.setAttribute('aria-valuetext', `${Math.round(v)} of ${s.max}`);
      if (s.num) s.num.textContent = `${Math.round(v)}/${s.max}`;
      s.hp = v;
    };
    return wait((done) => {
      const t0 = performance.now();
      const frame = () => {
        if (!ui || ui[side] !== s) { done(); return; }
        const k = Math.min(1, (performance.now() - t0) / dur);
        const v = Math.round(from + (to - from) * (1 - (1 - k) * (1 - k)));
        if (halt != null && v <= halt) { num(halt); done(); return; }
        num(v);
        if (k < 1) later(frame, HP_TICK_MS);
        else { num(end); done(); }
      };
      frame();
    });
  }

  // ── Narration ──
  /**
   * One narration line. `instant` sets the whole line at once (gate-1 12: a
   * move's use line is complete at gather, before the hit lands).
   */
  function say(msg, { auto = 0, instant: whole = false } = {}) {
    audio.narration?.(true); // −3 dB under duel text, held across adjoining lines
    return wait((done) => {
      const instant = whole || reducedMotion();
      ui.moves.hidden = true;
      ui.cmd.classList.remove('is-choosing');
      ui.box.hidden = false;
      ui.next.hidden = true;
      announce(msg);
      let shown = instant ? msg.length : 0;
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
        if (shown % 3 === 1 && msg[shown - 1] !== ' ') audio.play('blip');
        if (shown < msg.length) later(tick, /[.!…]/.test(msg[shown - 1]) ? CHAR_MS * 5 : CHAR_MS);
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
      btn.classList.toggle('is-armed', on && b.armed === i);
      btn.tabIndex = on ? 0 : -1;
    });
    // The preview follows the cursor (visual only: each button's label carries it)
    const f = b.forecasts?.[b.active];
    clear(ui.desc);
    if (f) {
      ui.desc.append(
        el('span', { class: 'dh-fc-name', text: f.name }),
        ...f.lines.filter(Boolean).map((line, k) => el('span', { class: `dh-fc-line is-${k + 1}`, text: line })));
    }
    if (ui.cue) {
      const armed = b.armed === b.active;
      ui.cue.textContent = armed ? fmtCue(b.labels[b.active]) : b.touch ? PICK_CUE.touch : PICK_CUE.pointer;
      ui.cue.classList.toggle('is-armed', armed);
    }
  }
  function moveCursor(i, { focus = true, sound = true } = {}) {
    const b = beat;
    if (!b || b.kind !== 'pick' || i === b.active) return;
    b.active = (i + b.btns.length) % b.btns.length;
    if (b.armed !== null && b.armed !== b.active) b.armed = null;
    if (sound) audio.play('cursor');
    paintMoves();
    if (focus) b.btns[b.active]?.focus({ preventScroll: true });
  }
  /** Touch: the first tap arms and previews (any tile, the highlighted one too); the second commits. */
  function arm(i) {
    const b = beat;
    if (!b || b.kind !== 'pick') return;
    b.touch = true;
    const moved = b.active !== i;
    b.active = i;
    b.armed = i;
    audio.play('cursor');
    paintMoves();
    if (moved) b.btns[i]?.focus({ preventScroll: true });
  }
  function disarm() {
    const b = beat;
    if (!b || b.kind !== 'pick' || b.armed === null) return;
    b.armed = null;
    paintMoves();
  }
  function pickNow(i) {
    const b = beat;
    if (!b || b.kind !== 'pick') return;
    if (performance.now() - beatAt < GUARD_MS) return;
    b.active = i;
    paintMoves();
    beat = null;
    audio.play('select');
    b.done(i);
  }
  /** One tile: label (two lines), type pictogram + word, uses left, type edge. */
  function moveTile(m, i, { pp, eff, mult, reason, label, onTap }) {
    const spent = !!reason;
    const edge = eff === 'strong' || eff === 'weak'
      ? el('span', { class: `dh-edge is-${eff}`, 'aria-hidden': 'true' }, svgIcon(eff === 'strong' ? ICON.up : ICON.down, { size: 16, width: 2.5, cls: 'dh-ico' }), `×${eff === 'strong' ? '1.5' : '0.67'}`)
      : eff === 'decoy' || eff === 'sees'
        ? el('span', { class: `dh-edge is-${eff}`, 'aria-hidden': 'true', text: eff === 'decoy' ? 'Decoy' : 'Sees true' })
        : null;
    return el('button', {
      type: 'button', class: `duel-move ${typeClass(m.type)}${spent ? ' is-spent' : ''}${reason === 'redtape' ? ' is-taped' : ''}`,
      'aria-label': label,
      'aria-disabled': spent ? 'true' : null,
      dataset: { move: m.id, eff },
      onpointerenter: e => { if (e.pointerType === 'mouse') moveCursor(i, { focus: false }); },
      onclick: onTap,
    },
    el('span', { class: 'duel-caret', 'aria-hidden': 'true' }, svgIcon(ICON.caret, { size: 12, width: 2.6, cls: 'dh-ico' })),
    el('span', { class: 'duel-move-lbl', text: disp(m.label) }),
    el('span', { class: 'duel-move-meta', 'aria-hidden': 'true' },
      typeMark(m.type),
      el('span', { class: 'duel-move-pp', text: pp }),
      edge,
      spent ? el('span', { class: 'dh-why', text: REASON_SHORT[reason] || REASON_SHORT.pp }) : null),
    el('span', { class: 'dh-check', 'aria-hidden': 'true' }, svgIcon(ICON.check, { size: 16, width: 2.6, cls: 'dh-ico' })));
  }

  /**
   * @param {number[]|null} [ppLeft] uses left per move index (null / non-number = unlimited)
   * @param {Array<{eff:'strong'|'weak'|'neutral',reason:string|null}>|null} [info]
   *   battle.js availableMoves(): type effectiveness vs the foe + why a move is refused
   * @param {object|null} [b] the live battle (read only: the forecast never rolls or resolves)
   */
  function pick(moves, prompt, cautious, start = 0, ppLeft = null, info = null, foeName = '', lucid = false, b = null) {
    audio.narration?.(false); // decisions get the full score back
    return wait((done) => {
      clear(ui.moves);
      const ppOf = (m, i) => (m.pp && Array.isArray(ppLeft) && Number.isInteger(ppLeft[i]) ? `PP ${ppLeft[i]}/${m.pp}` : '');
      const effOf = (i) => (info && info[i] ? info[i].eff : 'neutral');
      const effText = (i) => (effOf(i) === 'strong' ? `Strong against ${foeName || 'the foe'}`
        : effOf(i) === 'weak' ? `Weak against ${foeName || 'the foe'}`
          : effOf(i) === 'decoy' ? VEIL_TEXT.menuDecoy : effOf(i) === 'sees' ? VEIL_TEXT.menuSees : '');
      const details = moves.map((m, i) => {
        const reason = info?.[i]?.reason;
        if (reason === 'redtape') return TURN_TEXT.repeat;
        if (reason === 'seated') return BOOT.seated;
        if (reason === 'pp') return TURN_TEXT.empty;
        const d = m.power !== undefined ? moveDetail(m) : '';
        const bits = [ppOf(m, i), EFF_HINT[effOf(i)] || '', d].filter(Boolean);
        return bits.join(' · ');
      });
      // §8 forecast: computed once per decision from live state, never by resolving anything
      const forecasts = moves.map((m, i) => (b ? forecast(b, i) : scriptedForecast(m)));
      const btns = moves.map((m, i) => {
        const pp = ppOf(m, i) || (m.pp ? `PP ${m.pp}/${m.pp}` : '∞');
        const reason = info && info[i] ? info[i].reason : null;
        const spentPp = !!ppOf(m, i) && ppLeft[i] <= 0;
        const why = reason === 'redtape' ? '. Blocked by red tape this turn' : reason === 'seated' ? `. ${BOOT.seated}` : spentPp || reason === 'pp' ? '. No uses left' : '';
        const f = forecasts[i];
        const label = `${disp(m.label)}, ${typeWord(m.type)} move${effText(i) ? `. ${effText(i)}` : ''}. ${pp === '∞' ? 'Unlimited uses' : pp}${why}. ${f.lines.filter(Boolean).map((x) => x.replace(/[.!]+$/, '')).join('. ')}`;
        return moveTile(m, i, {
          pp, eff: effOf(i), reason: reason || (spentPp ? 'pp' : null), label,
          onTap: e => {
            e.stopPropagation();
            const cur = beat;
            if (!cur || cur.kind !== 'pick') return;
            const touch = e.pointerType === 'touch' || e.pointerType === 'pen' || lastPointer === 'touch';
            if (touch && cur.armed !== i) arm(i);
            else pickNow(i);
          },
        });
      });
      // LUCID (Chapter 6): once per battle, see the foe's next move first
      if (lucid) {
        const i = btns.length;
        details.push(BOOT.lucidDesc);
        forecasts.push({ name: disp(BOOT.lucidBtn), lines: [BOOT.lucidDesc, 'Spends your once-per-battle read. Not a turn.', ''] });
        btns.push(el('button', {
          type: 'button', class: 'duel-move is-lucid',
          'aria-label': `${disp(BOOT.lucidBtn)}. ${BOOT.lucidDesc}`,
          dataset: { move: 'lucid' },
          onpointerenter: e => { if (e.pointerType === 'mouse') moveCursor(i, { focus: false }); },
          onclick: e => {
            e.stopPropagation();
            const cur = beat;
            if (!cur || cur.kind !== 'pick') return;
            const touch = e.pointerType === 'touch' || e.pointerType === 'pen' || lastPointer === 'touch';
            if (touch && cur.armed !== i) arm(i);
            else pickNow(i);
          },
        },
        el('span', { class: 'duel-caret', 'aria-hidden': 'true' }, svgIcon(ICON.caret, { size: 12, width: 2.6, cls: 'dh-ico' })),
        el('span', { class: 'duel-move-lbl', text: disp(BOOT.lucidBtn) }),
        el('span', { class: 'duel-move-meta', 'aria-hidden': 'true' }, el('span', { class: 'duel-move-pp', text: 'Once per battle' })),
        el('span', { class: 'dh-check', 'aria-hidden': 'true' }, svgIcon(ICON.check, { size: 16, width: 2.6, cls: 'dh-ico' }))));
      }
      ui.desc.hidden = false;
      ui.moves.classList.add('has-desc');
      ui.moves.classList.toggle('has-lucid', !!lucid);
      ui.promptEl.textContent = prompt;
      ui.moves.append(ui.promptEl, ui.desc, ...btns, ui.cue);
      ui.moves.setAttribute('aria-label', prompt);
      ui.text.textContent = prompt;
      ui.next.hidden = true;
      ui.box.hidden = true;
      ui.moves.hidden = false;
      ui.cmd.classList.add('is-choosing');
      // No live announcement here: focusing the move button reads the
      // group's prompt + the move label, so the prompt is heard once.
      const active = Math.max(0, Math.min(btns.length - 1, start | 0));
      beat = {
        kind: 'pick', btns, active, cautious, done, armed: null,
        touch: lastPointer === 'touch' || lastPointer === 'pen' || (!lastPointer && !!window.matchMedia?.('(pointer: coarse)').matches),
        details, forecasts, labels: [...moves.map((m) => disp(m.label)), ...(lucid ? [disp(BOOT.lucidBtn)] : [])],
      };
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
    audio.play('cursor');
    b.done();
  }
  function cancelKey() {
    const b = beat;
    if (!b) return;
    if (b.kind === 'pick') {
      b.armed = null;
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
  // An automatic encounter can open before the first pointer event.
  let lastPointer = null;
  const onPointerDown = (e) => { lastPointer = e.pointerType || 'mouse'; };
  const onBlur = () => disarm();       // §8: clear the armed state on blur
  let relayoutAt = 0;
  const onResize = () => {
    const t = token;
    clearTimeout(relayoutAt);
    timers.delete(relayoutAt);
    relayoutAt = later(() => { if (t === token && ui) layoutStage(); }, 120);
  };

  // ── Build ──
  function hudBox(side, name, level, sub, max, passive, type = null) {
    const lost = el('i', { class: 'dh-lost' });
    const fill = el('i', { class: 'dh-fill' });
    const bar = el('span', {
      class: 'dh-meter', role: 'meter', 'aria-valuemin': '0', 'aria-valuemax': String(max), 'aria-valuenow': String(max),
      'aria-label': `${name} HP`, dataset: { level: 'hi' },
    }, lost, fill, el('i', { class: 'dh-notch' }));
    const numEl = side === 'player' ? el('span', { class: 'duel-hp-num', text: `${max}/${max}` }) : null;
    // Status tags (syncStatus fills them); the story duel starts with a hidden "Injured"
    const status = el('span', { class: 'dh-tags', hidden: true });
    if (side === 'player') status.append(statusTag('injured', 'Injured'));
    const nameEl = el('span', { class: 'dh-name', text: name });
    const typeEl = type ? el('span', { class: `dh-type ${typeClass(type)}`, 'aria-label': `${typeWord(type)} type` }, typeMark(type)) : null;
    const box = el('div', { class: `dh-side ${side}` },
      el('div', { class: 'dh-row' }, nameEl, el('span', { class: 'dh-lv', text: `Lv ${level}` })),
      el('div', { class: 'dh-row dh-sub' },
        typeEl,
        sub ? el('span', { class: 'dh-title', text: sub }) : null,
        passive ? el('span', {
          class: 'dh-passive', title: passive.desc || null,
          'aria-label': `Traveler style: ${disp(passive.name)}${passive.desc ? `. ${passive.desc}` : ''}`,
          text: disp(passive.name),
        }) : null,
        status),
      el('div', { class: 'dh-row dh-hp' }, el('span', { class: 'dh-hp-tag', 'aria-hidden': 'true', text: 'HP' }), bar, numEl));
    return { box, fill, lost, bar, num: numEl, status, nameEl, typeEl, hp: max, max };
  }

  /**
   * A figure for the stage. Order: Owner D's duellist poses (320×480 A
   * masters) → D's walking look turned inward (interim, re-baked at stage
   * density) → the caller's canvas (legacy pixel art, nearest upscale).
   */
  function figureFor(side, src, fallbackPx, foeId, looks = []) {
    // A battle id names an encounter. Its sprite can be a different, shared rig.
    const id = side === 'player' ? (src?.hd?.id || foeId) :
      [...looks, foeId, src?.hd?.id].find((key) => artDuelist(key)) || foeId;
    const el0 = el('canvas', { class: 'dh-sprite', 'aria-hidden': 'true' });
    const cands = side === 'player' ? [src?.hd?.look, 'youssef'] : [...looks, foeId && `duelist_${foeId.split('_')[0]}`, foeId && `duelist_${foeId.split('_').pop()}`, foeId];
    let look = null;
    for (const k of cands.filter(Boolean)) {
      try { if (lookFrameCanvas(k, side === 'player' ? 'right' : 'left', 0, { raster: 64 })?.hd) { look = k; break; } } catch { /* not a look */ }
    }
    return { side, id, src, fallbackPx, look, el: el0, g: el0.getContext ? el0.getContext('2d') : null, poses: null, pose: 'rest', squash: 0, dx: 0, kA: 0, legacy: !src?.hd, lookCache: null };
  }

  /** The foe's head box in stage fractions, from the opaque pixels of its current pose. */
  function headClear(f, L, w, h, dpr) {
    const fallback = { x0: (L.x - L.h * 0.2) / w, x1: (L.x + L.h * 0.22) / w, y: (L.y - L.h * 0.86) / h };
    if (!f?.el?.width || !f.box || !f.g) return fallback;
    try {
      const cw = f.el.width, ch = f.el.height;
      const band = Math.min(ch, Math.ceil(ch * 0.3));
      const px = f.g.getImageData(0, 0, cw, band).data;
      let top = -1;
      for (let y = 0; y < band && top < 0; y++) for (let x = 0; x < cw; x++) if (px[(y * cw + x) * 4 + 3] > 40) { top = y; break; }
      if (top < 0) return fallback;
      const headH = Math.min(band, top + Math.round(L.h * dpr * 0.17));
      let x0 = cw, x1 = -1;
      for (let y = top; y < headH; y++) for (let x = 0; x < cw; x++) if (px[(y * cw + x) * 4 + 3] > 40) { if (x < x0) x0 = x; if (x > x1) x1 = x; }
      const left = L.x + (L.dx || 0) - f.box.ax, topCss = L.y - f.box.ay;
      return { x0: (left + x0 / dpr - 6) / w, x1: (left + x1 / dpr + 6) / w, y: (topCss + top / dpr + 8) / h, top: (topCss + top / dpr) / h };
    } catch { return fallback; }
  }

  /** Size the stage, paint the venue once, stand both figures on their marks. */
  function layoutStage() {
    if (!ui) return;
    const r = ui.stage.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return;
    const phone = window.innerWidth <= 700;
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    const m = stageMarks(phone);
    const lay = { dpr, w: r.width, h: r.height };
    for (const side of ['player', 'foe']) {
      const mk = m[side];
      let hh = r.height * mk.h;
      if (phone) hh = Math.min(hh, r.width * (side === 'player' ? 0.53 : 0.50));
      // Keep the wider Layover pair and its props inside the right edge.
      const master = artDuelist(ui.figs[side].id);
      if (master && master.size[0] > 480) hh = Math.min(hh, (r.width * (1 - mk.x) - 6) * 480 / (master.size[0] / 2 - 64));
      lay[side] = { x: r.width * mk.x, y: r.height * mk.y, h: hh, dx: 0 };
    }
    ui.layout = lay;
    for (const side of ['player', 'foe']) {
      const L = lay[side];
      // short stages: keep both faces, fall back to waist-up below 190 px (§8)
      placeFigure(ui.figs[side], L.x, L.y, L.h, dpr, r.height < 190);
      L.dx = ui.figs[side].dx || 0;
    }
    // gate-1 13: clear sky behind the foe's head: the head width plus 6 px a
    // side, down to 8 px below the highest hair tip, measured from the pose
    const sizeKey = `${Math.round(r.width)}x${Math.round(r.height)}@${dpr}`;
    if (ui.clearKey !== sizeKey || !ui.clear) { ui.clearKey = sizeKey; ui.clear = headClear(ui.figs.foe, lay.foe, r.width, r.height, dpr); }
    const clear = ui.clear;
    const key = `${Math.round(r.width)}x${Math.round(r.height)}@${dpr}:${ui.night}:${clear.x0.toFixed(3)}:${clear.y.toFixed(3)}`;
    if (ui.venueKey !== key) {
      ui.venueKey = key;
      paintVenue(ui.venueCanvas, ui.venue, { w: r.width * dpr, h: r.height * dpr, night: ui.night, clear, dpr, marks: m });
    }
    paintGroundNow();
  }

  /**
   * Ground under the figures from their current silhouettes (G2): contact
   * under each sole, the cast projected down-right from the feet, and on wet
   * sand a short broken reflection. Repainted whenever a pose changes.
   */
  function paintGroundNow() {
    if (!ui?.layout) return;
    const lay = ui.layout, dpr = lay.dpr;
    const figs = [];
    for (const side of ['player', 'foe']) {
      const f = ui.figs[side];
      if (!f.box) continue;
      const L = lay[side];
      L.dx = f.dx || 0;
      const x = (L.x + L.dx) * dpr;
      // gate-1 03: D's fitted soles, under the same pivot, scale, heel shift and compression as the figure
      const sA = f.poses && duelSoles(f.id, f.pose);
      const k = squashK(f);
      const soles = sA && sA.map((o) => ({
        x: x + o.dx * f.kA * dpr,
        y: (L.y - (480 - o.y) * f.kA * k) * dpr,
        rx: o.rx * f.kA * dpr, ry: o.ry * f.kA * k * dpr,
      }));
      figs.push({ canvas: f.el, x, y: L.y * dpr, w: f.box.w * dpr, h: f.box.h * dpr, ax: f.box.ax * dpr, ay: f.box.ay * dpr, stand: L.h * dpr, foot: L.h * 0.3 * dpr, soles });
      // gate-1 04: the board stands in the sand on its own pivot, with its own cast and reflection
      const bd = f.board;
      if (bd && bd.box) {
        const bx = bd.x * dpr;
        figs.push({ canvas: bd.el, x: bx, y: L.y * dpr, w: bd.box.w * dpr, h: bd.box.h * dpr, ax: bd.box.ax * dpr, ay: bd.box.ay * dpr, stand: bd.box.ay * 0.92 * dpr, foot: 30 * f.kA * dpr, soles: [{ x: bx, y: L.y * dpr - f.kA * dpr, rx: 30 * f.kA * dpr, ry: 6 * f.kA * dpr }] });
      }
    }
    paintGround(ui.groundCanvas, figs, { id: ui.venue, w: lay.w * dpr, h: lay.h * dpr, night: ui.night, dpr });
  }

  /**
   * gate-1 04: the Warden's longboard as its own object at figure density:
   * pivot [40, 470] on the same floor line, offsetA (signed, +112 A for the
   * left-facing Warden) from the figure's pivot. It never squashes or shifts.
   */
  function placeBoard(f, x, y, bakeH, scale, dpr) {
    const wrap = f.boardEl;
    if (!wrap) return;
    let c = null;
    try { c = duelBoardCanvas(f.id, bakeH); } catch { c = null; }
    if (!c || !c.hd) { wrap.hidden = true; f.board = null; return; }
    const hd = c.hd;
    const cv = wrap.firstChild;
    cv.width = Math.round(c.width * scale);
    cv.height = Math.round(c.height * scale);
    const g = cv.getContext('2d');
    if (g) { g.imageSmoothingEnabled = true; g.clearRect(0, 0, cv.width, cv.height); g.drawImage(c, 0, 0, cv.width, cv.height); }
    const k = hd.pxPerA * scale / dpr;
    const box = { w: cv.width / dpr, h: cv.height / dpr, ax: hd.pivot.x * k, ay: hd.pivot.y * k };
    const bx = x + hd.offsetA * f.kA;
    f.board = { el: cv, box, x: bx };
    wrap.hidden = false;
    wrap.style.left = `${bx - box.ax}px`;
    wrap.style.top = `${y - box.ay}px`;
    cv.style.width = `${box.w}px`;
    cv.style.height = `${box.h}px`;
  }

  function placeFigure(f, x, y, hh, dpr, waist) {
    const src = f.src;
    // HD: bake every pose at the device height (Owner D's registry)
    const bakeH = Math.round(hh * dpr * 1.02);
    if (artDuelist(f.id)) {
      try {
        // gate-1 04: a duellist with a board bakes without it; the stage grounds the board itself
        if (DUEL_RIG.DUEL[f.id]?.board) setDuelBoardDetached(true);
        const poses = duelistPoses(f.id, bakeH);
        if (poses && poses.rest) { f.poses = poses; f.legacy = false; }
      } catch { f.poses = null; }
    }
    let base = f.poses ? f.poses[f.pose] || f.poses.rest : src;
    if (!f.poses && f.look) {
      // D's walking look, turned inward, baked so 80 A of figure ≈ the stage height
      const raster = Math.min(512, Math.ceil((64 * hh * dpr) / 80 / 16) * 16);
      if (!f.lookCache || f.lookCache.raster !== raster) {
        try { f.lookCache = { raster, canvas: lookFrameCanvas(f.look, f.side === 'player' ? 'right' : 'left', 0, { raster }) }; } catch { f.lookCache = null; }
      }
      if (f.lookCache?.canvas?.hd) base = f.lookCache.canvas;
    }
    if (base && base.hd) {
      const hd = base.hd;
      const cw = base.width, ch = base.height;
      // canvas px → device px: the figure's height above its feet (pad excluded) fills hh
      // D-4: a walking-sheet cell carries 16 A of padding under the feet
      const tall = hd.pivot.y - (hd.look ? 16 : 2);
      const scale = (hh * dpr) / (tall * hd.pxPerA);
      // a walking-sheet cell can carry the next row's hair in its bottom pad: stop 3 A under the feet
      const ch2 = hd.look ? Math.min(ch, (hd.pivot.y + 3) * hd.pxPerA) : ch;
      f.el.width = Math.round(cw * scale);
      f.el.height = Math.round(ch2 * scale);
      f.g.imageSmoothingEnabled = true;
      const w = f.el.width / dpr, h = f.el.height / dpr;
      const ax = hd.pivot.x * hd.pxPerA * scale / dpr, ay = hd.pivot.y * hd.pxPerA * scale / dpr;
      f.box = { w, h, ax, ay };
      f.kA = hd.pxPerA * scale / dpr; // CSS px per art pixel, independent of master width
      if (f.poses) {
        paintPose(f);
        placeBoard(f, x, y, bakeH, scale, dpr);
      } else {
        f.g.clearRect(0, 0, f.el.width, f.el.height);
        f.g.drawImage(base, 0, 0, cw, ch2, 0, 0, f.el.width, f.el.height);
      }
    } else {
      // legacy pixel art: one integer-ish nearest upscale so it stays crisp until D's art lands
      const c = base && base.width ? base : pixelCanvas(f.fallbackPx, 'dh-tmp');
      const k = Math.max(1, Math.round((hh * dpr) / c.height));
      f.el.width = c.width * k;
      f.el.height = c.height * k;
      f.g.imageSmoothingEnabled = false;
      f.g.clearRect(0, 0, f.el.width, f.el.height);
      f.g.drawImage(c, 0, 0, f.el.width, f.el.height);
      const w = f.el.width / dpr, h = f.el.height / dpr;
      f.box = { w, h, ax: w / 2, ay: h };
      f.el.classList.add('is-legacy');
    }
    const wrap = f.el.parentNode;
    if (wrap) {
      wrap.style.left = `${x - f.box.ax}px`;
      wrap.style.top = `${y - f.box.ay}px`;
      wrap.style.width = `${f.box.w}px`;
      wrap.style.height = `${f.box.h}px`;
      wrap.classList.toggle('is-waist', !!waist);
    }
    f.el.style.width = `${f.box.w}px`;
    f.el.style.height = `${f.box.h}px`;
    standFigure(f);
  }

  function build({ playerName, playerId = 'youssef', level, rivalCanvas, playerCanvas, foe, me, passive, title, foePx, venue = '', foeId = '', foeLooks = [] }) {
    clear(root);
    root.classList.add('is-hd');
    const foeHud = hudBox('foe', disp(foe.name), foe.level, disp(foe.sub), foe.max, null, foe.type || null);
    const meHud = hudBox('player', disp(playerName), level, null, me.max, passive);
    // rivalCanvas: one canvas, or [frame0, frame1] for a two-frame idle
    const frames = (Array.isArray(rivalCanvas) ? rivalCanvas : [rivalCanvas]).filter(Boolean);
    const figs = { player: figureFor('player', playerCanvas, TRAINER_PX, playerId), foe: figureFor('foe', frames[0] || null, foePx, foeId, foeLooks) };
    const foeMon = el('div', { class: 'dh-fig foe' }, figs.foe.el);
    const meMon = el('div', { class: 'dh-fig player' }, figs.player.el);
    // a prop that stands in the ground beside a figure (gate-1 04), behind both figures
    for (const sd of ['player', 'foe']) figs[sd].boardEl = el('div', { class: `dh-board ${sd}`, 'aria-hidden': 'true', hidden: true }, el('canvas', { class: 'dh-sprite' }));
    const venueCanvas = el('canvas', { class: 'dh-venue', 'aria-hidden': 'true' });
    const groundCanvas = el('canvas', { class: 'dh-ground', 'aria-hidden': 'true' });
    const fx = el('canvas', { class: 'dh-fx', 'aria-hidden': 'true' });
    const trailC = el('canvas', { class: 'dh-trail', 'aria-hidden': 'true' });

    const clock = el('span', { class: 'duel-clock', 'aria-hidden': 'true', hidden: true },
      el('b', { class: 'duel-clock-n' }), el('small', { class: 'duel-clock-l' }));
    const rail = el('div', { class: 'dh-rail' }, meHud.box, clock, foeHud.box);
    const stage = el('div', { class: 'dh-stage' },
      venueCanvas, groundCanvas, figs.foe.boardEl, figs.player.boardEl, foeMon, meMon, trailC, fx,
      el('span', { class: 'duel-banner', 'aria-hidden': 'true', hidden: true }),
      el('span', { class: 'duel-blackout', 'aria-hidden': 'true' }));

    const text = el('p', { class: 'duel-text', 'aria-hidden': 'true' });
    const next = el('span', { class: 'duel-next', 'aria-hidden': 'true', hidden: true }, svgIcon(ICON.next, { size: 16, width: 2.6, cls: 'dh-ico' }));
    const box = el('div', { class: 'duel-box' }, text, next);
    const promptEl = el('p', { class: 'dh-prompt', 'aria-hidden': 'true' });
    const desc = el('p', { class: 'duel-desc', 'aria-hidden': 'true', hidden: true });
    const cue = el('p', { class: 'dh-cue', 'aria-hidden': 'true' });
    const moves = el('div', { class: 'duel-moves', role: 'group', hidden: true });
    const cmd = el('div', { class: 'duel-cmd' }, box, moves);

    const titleId = 'duel-title';
    const screen = el('div', {
      class: 'duel-screen', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': titleId, tabindex: '-1',
    },
    el('h2', { class: 'sr-only', id: titleId, text: `${title}: ${disp(playerName)} versus ${disp(foe.name)}` }),
    rail, stage, cmd);
    live = el('p', { class: 'sr-only', 'aria-live': 'polite', 'aria-atomic': 'true' });
    screen.append(live);

    // Click / tap anywhere on the battle (but not a move button) advances narration
    screen.addEventListener('click', () => { if (beat && beat.kind === 'say') advance(); });

    const shutter = el('div', { class: 'duel-shutter', 'aria-hidden': 'true' },
      el('i', { class: 'dh-half is-top' }), el('i', { class: 'dh-half is-bottom' }));

    root.append(screen, shutter);
    // the venue keeps the world's hour (the interface theme is independent of it, order 08)
    const night = scene.night > 0.5;
    ui = {
      screen, arena: stage, stage, cmd, box, text, next, moves, desc, cue, promptEl, shutter, foeMon, meMon, foe: foeHud, player: meHud,
      banner: stage.querySelector('.duel-banner'),
      clock,
      figs, fx, trail: trailC, venueCanvas, groundCanvas, night, clock0: 0,
      venue: pickVenue({ foeId, venue }),
      venueKey: '', layout: null, fxType: 'MIXED', crit: false,
    };
    root.dataset.venue = ui.venue.split(':')[0];
    paintHp('foe', foe.hp);
    paintHp('player', me.hp);
    animateFoe(figs.foe, frames, foePx);
  }

  /** Alternate the foe's two legacy frames (timers die with cancelAll / finish). */
  function animateFoe(fig, frames, foePx) {
    if (frames.length < 2 || reducedMotion()) return;
    const a = frames[0], b = frames[1];
    if (!a || !b || a.width !== b.width || a.height !== b.height || a.hd || b.hd) return;
    let k = 0;
    const tick = () => {
      if (!ui || ui.figs.foe !== fig || fig.poses || fig.look) return;
      k ^= 1;
      fig.src = k ? b : a;
      const L = ui.layout?.foe;
      if (L) placeFigure(fig, L.x, L.y, L.h, ui.layout.dpr, false);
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

  /**
   * Intro (§8): an ink shutter shaped like two ticket halves closes over the
   * field (180 ms), the venue swaps in while covered (80 ms), the halves part
   * and both figures enter from 7% beyond their marks (320 ms), then settle
   * (140 ms) and the rail appears.
   */
  async function intro(step) {
    audio.play('battleStart');
    if (!reducedMotion()) {
      root.classList.add('is-covering');
      ui.shutter.classList.add('is-on');
      await step(sleep(180 + 80));
      root.classList.remove('is-covering');
      layoutStage();
      ui.arena.classList.add('is-in');
      await step(sleep(SHUTTER_MS - 260));
    } else {
      layoutStage();
    }
    ui.shutter.hidden = true;
    // Drop the entrance once it has played, so a later one-shot class
    // (lunge / heal / buff) can never re-trigger it
    const arena = ui.arena;
    later(() => arena.classList.remove('is-in'), INTRO_MS);
  }

  async function close(step, value) {
    audio.narration?.(false);
    root.classList.add('is-closing');
    await step(sleep(reducedMotion() ? 0 : CLOSE_MS));
    finish(value);
  }

  // ── Story script (run) ──
  async function script(t, opts) {
    const step = stepper(t);
    const name = disp(opts.playerName);
    const city = disp(opts.city);
    try {
      await intro(step);

      // Chapter 5 re-sets only this opening line (the dark court); the rest is unchanged
      await step(say(opts.opening || `The road to ${city} goes quiet. Someone is standing in it.`));
      await step(say(`${FOE.name} steps onto the court.`));

      // ── Turn 1: the 4 earned Arc moves when given, else the classic set ──
      const moves1 = opts.moves || MOVES_T1;
      const cautious1 = opts.moves ? safestIndex(opts.moves, CAUTIOUS_T1) : CAUTIOUS_T1;
      const i1 = await step(pick(moves1, `${name}'s move.`, cautious1));
      const m1 = moves1[i1];
      // Fate remembers the opener (Chapter 7 quotes it back)
      try { opts.onOpener?.({ id: m1.id, label: m1.label, type: m1.type }); } catch { /* a reporter never breaks the duel */ }
      if (m1.synergy) {
        audio.play('buff');
        pulse(ui.meMon, 'duel-buff', 900);
        await step(say(`Arc synergy. Every road so far is behind ${disp(m1.label)}.`, { auto: reducedMotion() ? 700 : 1300 }));
      }
      if (m1.heal > 0 && !m1.power) {
        // A heal / non-damaging pick doesn't "hit" Rival Fate: it's a prep turn
        audio.play('buff');
        pulse(ui.meMon, 'duel-buff', 900);
        await step(say(`${name} goes for ${disp(m1.label)}.`, { instant: true, auto: reducedMotion() ? 700 : 1150 }));
        await step(say(`${name} takes a breath. ${city} is one flight away.`));
        await step(say(`${FOE.name} watches. Then moves.`));
      } else {
        const attack = side(() => step(exchange('player', { type: m1.type, hp: 34, drainMs: 800 })));
        await step(say(`${name} goes for ${disp(m1.label)}.`, { instant: true, auto: reducedMotion() ? 700 : 1150 }));
        await step(say(m1.line(city)));
        await attack;
        await step(say(`${FOE.name} gives a step of ground. Only one.`));
      }

      // ── Turn 2: ACHILLES SNAP ──
      later(() => { // the Injured tag lands with the drain, after contact
        if (t !== token || !ui) return;
        ui.player.status.hidden = false;
        ui.player.box.classList.add('is-injured');
      }, reducedMotion() ? 0 : 880);
      const snap = side(() => step(exchange('foe', { type: 'FATE', crit: true, sound: 'critHit', hp: 15, drainMs: 1000, contactAt: 280, hurt: true })));
      await step(say(`${FOE.name} goes for ACHILLES SNAP.`, { instant: true, auto: reducedMotion() ? 700 : 1350 }));
      await step(say(`A crack like a broomstick breaking. You turn to see who kicked your heel.`));
      await snap;
      ui.player.status.hidden = false;
      ui.player.box.classList.add('is-injured');
      await step(say(`Nobody there. The foot won't push. ${city} is very far away.`));

      // ── Turn 3 ──
      const i3 = await step(pick(MOVES_T3, `${name}'s move.`, CAUTIOUS_T3));
      const m3 = MOVES_T3[i3];
      pulse(ui.meMon, 'is-wobble', 700);
      await step(say(`${name} goes for ${disp(m3.label)}.`, { instant: true, auto: reducedMotion() ? 600 : 950 }));
      const fall = drainHp('player', 0, 900);
      defeat('player');
      await step(say(`${m3.tried(name)} the heel gives nothing back. Summer 2026 is over.`));
      await step(fall);
      await step(say(`Ace is down on the baseline beside you. "Don't move. I've got your bag."`));

      // ── Blackout ──
      audio.duelOutcome?.('lost'); // scripted: the score stays out, no result tune
      audio.play('faint');
      root.classList.add('is-blackout');
      await step(say(`Far above, final boarding for ${city}. Your next flight goes home to Ottawa.`, { auto: 3200 }));
      await close(step, 'injured');
    } catch (e) {
      if (e !== CANCEL) { // never leave the player stuck behind a broken battle
        if (t === token) finish();
        throw e;
      }
    }
  }

  // ── Playable battle script (battle) ──
  // game/battle.js resolves each round into events; this only animates and
  // narrates them, in order. Statuses shown on the HUD follow the events.
  async function battleScript(t, o, b) {
    const step = stepper(t);
    const P = disp(o.playerName);
    const F = o.foe;
    const auto = () => (reducedMotion() ? 700 : 1100);
    const nameOf = (who) => (who === 'player' ? P : disp(b.foe.name));
    const monOf = (who) => (who === 'player' ? ui.meMon : ui.foeMon);
    const hud = { player: {}, foe: {} };
    let effN = 0; // STRONG_LINES / WEAK_LINES rotation

    // Status tags on the rail: icon + word, numeric turns when timed, "next …" for triggers
    function syncStatus() {
      for (const who of ['player', 'foe']) {
        const s = hud[who];
        const side = b[who];
        const turns = { delayed: side.status.delayed, jetlag: side.status.jetlag, redtape: side.status.redtape, regen: side.regen?.turns || 0, veil: side.veil };
        const node = ui[who].status;
        clear(node);
        for (const k of Object.keys(STATUS_TAG)) {
          if (!s[k]) continue;
          const n = turns[k];
          node.append(statusTag(k, `${statusWord(k)}${n > 0 ? ` ${n}` : STATUS_TAG[k][1]}`));
        }
        node.hidden = !node.childNodes.length;
      }
    }
    const lineOf = (m, who) => {
      if (!m || !m.line) return '';
      try {
        return typeof m.line === 'function'
          ? String(m.line(nameOf(who === 'player' ? 'foe' : 'player'), nameOf(who)) || '') : String(m.line);
      } catch { return ''; }
    };
    const sayAll = async (msgs) => { for (const msg of msgs) await step(say(msg)); };

    // The move being narrated: its flavour / crit / effectiveness lines are
    // said once its hits have landed (before any secondary effect).
    let cur = null;
    let pending = null; // exchange() already playing the current move's hits
    async function flush() {
      if (!cur) return;
      const c = cur;
      cur = null;
      const msgs = [];
      const flavour = lineOf(c.move, c.who);
      if (flavour) msgs.push(flavour);
      if (c.hits) {
        if (c.crits) msgs.push(c.crits > 1 ? 'Two perfect hits!' : 'A perfect hit!');
        if (c.hits > 1) msgs.push(`${c.hits} hits in a row!`);
        if (c.eff === 'strong') msgs.push(STRONG_LINES[effN++ % STRONG_LINES.length]);
        else if (c.eff === 'weak') msgs.push(WEAK_LINES[effN++ % WEAK_LINES.length]);
        if (c.guardNote) msgs.push(c.guardNote);
      }
      await sayAll(msgs);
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

    async function play(events) {
      for (const [index, e] of events.entries()) {
        const who = e.who;
        const n = who ? nameOf(who) : '';
        switch (e.kind) {
          case 'use': {
            await flush();
            const m = e.move;
            if (e.beat) { cur = null; break; } // the beat's strike is told by its 'snap' event
            if (who === 'player' && m.synergy) {
              audio.play('buff');
              pulse(ui.meMon, 'duel-buff', 900);
              stageCue('player', 'boost');
            }
            cur = { who, move: m, hits: 0, crits: 0, eff: 'neutral', guardNote: '' };
            ui.fxType = canonical(m.type);
            if (m.power > 0 || m.fixed > 0 || m.powerRange) {
              // G1: this move's own hits (adjacent, coalesced) land on one clock with the strike
              const run = [];
              let missed = false;
              for (let k = index + 1; k < events.length; k++) {
                const x = events[k];
                if (x.kind === 'hit' && !x.counter && x.who === who) { run.push(x); continue; }
                if (x.kind === 'miss' && x.who === who) { missed = true; break; }
                if (!run.length && (x.kind === 'status' || x.kind === 'line' || x.kind === 'trait')) continue;
                break;
              }
              if (run.length) {
                const last = run[run.length - 1];
                pending = { hits: new Set(run), last, p: exchange(who, { type: m.type, crit: run.some((h) => h.crit), sound: run.some((h) => h.crit) ? 'critHit' : 'hit', hp: last.hp }) };
                pending.p.catch(() => {});
              } else if (missed) side(() => exchange(who, { type: m.type, miss: true }));
            }
            await step(say(`${n} goes for ${disp(m.label)}!`, { instant: true, auto: auto() }));
            break;
          }
          case 'hit': {
            if (e.counter) {
              await flush();
              audio.play('hit');
              pulse(monOf(e.target), 'is-flash', 520);
              await step(drainHp(e.target, e.hp, 380));
              await step(say(`${n} struck back from behind the guard!`));
              break;
            }
            if (!cur || cur.who !== who) cur = { who, move: e.move, hits: 0, crits: 0, eff: 'neutral', guardNote: '' };

            if (pending && pending.hits.has(e)) {
              // already animated by exchange(): wait for its HP change once, at the last hit
              if (e === pending.last) { const p = pending.p; pending = null; await step(p); }
            } else {
              audio.play(e.crit ? 'critHit' : 'hit');
              if (e.crit) pulse(ui.arena, 'is-crit', 640);
              pulse(monOf(e.target), 'is-flash', 520);
              const next = events[index + 1];
              if (next?.kind !== 'hit' || next.counter || next.target !== e.target) {
                await step(drainHp(e.target, e.hp, 380));
              }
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
              stageCue(e.who === 'player' ? 'foe' : 'player', 'veil');
              await step(say(VEIL_TEXT.decoy(disp(e.move.label))));
              break;
            }
            stageCue(who, 'dazed');
            await step(say(`${n} is still seeing spots. The swing goes wide.`));
            break;
          case 'status': {
            const s = e.status;
            if (s === 'guard' && !e.on && cur) {
              cur.guardNote = e.pierced
                ? `${disp(cur.move.label)} pierced right through ${n}'s guard!`
                : `${n}'s guard softened the blow!`;
            }
            hud[who][s] = !!e.on;
            syncStatus();
            if (s === 'boost' && e.stripped) {
              await flush();
              audio.play('bump');
              pulse(monOf(who), 'is-wobble', 700);
              stageCue(who, 'stripped');
              await step(say(`${n}'s wind-up goes nowhere. Power-up gone.`));
              break;
            }
            if (s === 'veil') {
              monOf(who).classList.remove('is-veiled');
              await flush();
              await step(say(e.seen ? VEIL_TEXT.seen(n) : VEIL_TEXT.fade(n), { auto: e.seen ? 0 : auto() }));
              break;
            }
            if (STATUS_ON[s]) {
              await flush();
              if (e.on) {
                audio.play('bump');
                pulse(monOf(who), 'is-wobble', 700);
                stageCue(who, s);
                await step(say(STATUS_ON[s](n)));
              } else {
                await step(say(STATUS_OFF[s](n), { auto: auto() }));
              }
            } else if (s === 'regen' && e.on) {
              await flush();
              audio.play('heal');
              stageCue(who, 'regen');
              await step(say(`${n} settles in. HP comes back for ${e.turns} turns.`));
            }
            break;
          }
          case 'effect': {
            await flush();
            if (e.effect === 'boost') {
              hud[who].boost = true;
              audio.play('buff');
              pulse(monOf(who), 'duel-buff', 900);
              stageCue(who, 'boost');
              syncStatus();
              await step(say(e.stolen ? `${n} flipped the charge and took the power-up!` : `${n}'s next attack is powered up!`));
            } else if (e.effect === 'guard') {
              hud[who].guard = true;
              audio.play('shield');
              pulse(monOf(who), 'duel-shield', 900);
              stageCue(who, 'guard');
              syncStatus();
              await step(say(e.counter > 0
                ? `${n} braced! Next hit halved, half sent back.`
                : `${n} braced for impact! The next hit will be halved.`));
            } else if (e.effect === 'dazzle') {
              hud[e.target].dazed = true;
              audio.play('shutter');
              pulse(monOf(e.target), 'is-flash', 520);
              stageCue(e.target, 'dazed');
              syncStatus();
              await step(say(`${nameOf(e.target)} is dazzled. The next swing could go wide.`));
            } else if (e.effect === 'veil') {
              hud[who].veil = true;
              audio.play('shield');
              monOf(who).classList.add('is-veiled');
              stageCue(who, 'veil');
              syncStatus();
              await step(say(VEIL_TEXT.on(n)));
            } else if (e.effect === 'cleanse') {
              Object.assign(hud[who], { dazed: false, delayed: false, jetlag: false });
              syncStatus();
              audio.play('buff');
              pulse(monOf(who), 'duel-buff', 900);
              stageCue(who, 'cleanse');
              await step(say(e.had ? `${n} shook off every delay and daze!` : `${n} is calm and clear-headed.`));
            }
            break;
          }
          case 'heal': {
            await flush();
            const food = e.source === 'move' && /SNACK|FEAST|GRILL|WOOD|SUGAR|MIX|STROOPWAFEL/.test(e.move?.label || '');
            audio.play(e.source === 'passive' ? 'select' : food ? 'eat' : 'heal');
            pulse(monOf(who), 'duel-hit-heal', 800);
            pulse(ui[who].box, 'duel-hit-heal', 800);
            if (e.amount > 0) stageCue(who, 'heal');
            await step(drainHp(who, e.hp, e.source === 'passive' ? 500 : 700));
            if (e.source === 'passive') {
              await step(say(`${disp(o.passive?.name) || 'Your traveler style'} restored ${e.amount} HP!`, { auto: reducedMotion() ? 700 : 1200 }));
            } else if (e.source === 'drain') {
              await step(say(`${n} drained ${e.amount} HP!`));
            } else if (e.source === 'regen') {
              await step(say(`${n} recovered ${e.amount} HP.`, { auto: auto() }));
            } else {
              await step(say(e.amount > 0 ? `${n} restored ${e.amount} HP!` : `${n}'s HP is already full!`));
            }
            break;
          }
          case 'clock': {
            // A countdown on a visible clock: foe turns until its move fires
            const c = ui.clock;
            if (!c) break;
            c.hidden = !(e.left > 0);
            if (e.left > 0) {
              c.querySelector('.duel-clock-n').textContent = String(e.left).padStart(2, '0');
              const label = clockLabel(b.foe, e);
              c.querySelector('.duel-clock-l').textContent = label;
              c.classList.toggle('is-last', e.left === 1);
              pulse(c, 'is-tick', 500);
              if (live) live.textContent = `${label}: ${e.left} turn${e.left === 1 ? '' : 's'} left.`;
            }
            break;
          }
          case 'queued':
            await flush();
            stageCue(who, 'queued');
            await step(say(`${n} is DELAYED — ${disp(e.move.label)} is queued for next turn!`));
            break;
          case 'rest':
            await flush();
            pulse(monOf(who), 'is-wobble', 700);
            stageCue(who, 'rest');
            await step(say(`${n} is catching their breath.`));
            break;
          case 'line':
            await flush();
            await step(say(String(e.text)));
            break;
          case 'snap': {
            // Chapter 7: the 2026 ACHILLES SNAP, beat for beat (lunge, crit,
            // shake, flash, the bar draining toward where it went last
            // summer)... then the bar stops where the tendon holds
            audio.duelEvent?.('snap'); // the score cuts in 35 ms and stays out through the drain
            await flush();
            cur = null;
            const snap = side(() => step(exchange('foe', { type: e.move?.type || 'FATE', crit: true, sound: 'critHit', hp: e.to, stop: e.stop, drainMs: 1000, contactAt: 280 })));
            await step(say(`${nameOf('foe')} goes for ${disp(e.move.label)}.`, { instant: true, auto: reducedMotion() ? 700 : 1350 }));
            if (e.move.line) await step(say(lineOf(e.move, 'foe')));
            await snap;
            paintHp('player', e.stop);
            await step(sleep(420));
            break;
          }
          case 'trait':
            await flush();
            if (e.trait === 'scar_tissue') {
              audio.play('shield');
              audio.duelEvent?.('scar'); // after the shield: 33 · Still Standing
              pulse(ui.meMon, 'duel-shield', 900);
              stageCue('player', 'guard');
              await step(say(e.line || BOOT.scar));
            }
            break;
          case 'phase': {
            await flush();
            audio.play('buff');
            audio.duelEvent?.('phase');
            pose('foe', 'phase');
            pulse(ui.arena, 'is-phase', 900);
            stageCue('foe', 'phase', { type: e.type });
            ui.foe.nameEl.textContent = disp(e.name);
            if (ui.foe.typeEl && e.type) {
              clear(ui.foe.typeEl);
              ui.foe.typeEl.append(typeMark(e.type));
              ui.foe.typeEl.className = `dh-type ${typeClass(e.type)}`;
              ui.foe.typeEl.setAttribute('aria-label', `${typeWord(e.type)} type`);
            }
            ui.foe.bar.setAttribute('aria-label', `${disp(e.name)} HP`);
            if (ui.banner) {
              // a scripted beat is a phase of its own (Fate '27: the hourglass, the snap, the last stand)
              ui.banner.textContent = `Phase ${e.index + 2 + (e.beat ? 1 : 0)} · ${disp(e.name)}`;
              ui.banner.hidden = false;
              pulse(ui.banner, 'is-on', reducedMotion() ? 1200 : 1800);
              const banner = ui.banner;
              later(() => { banner.hidden = true; }, reducedMotion() ? 1200 : 1800);
            }
            if (e.line) await step(say(e.line));
            // a beat's last stand can cost the foe (then.foeHp): the bar falls to it
            if (e.beat && Number.isFinite(e.hp)) await step(drainHp('foe', e.hp, 700));
            if (!e.beat) await step(say(`${disp(e.name)} is now ${typeWord(e.type)} type!`, { auto: auto() }));
            pose('foe', 'rest');
            break;
          }
          default:
            break; // 'faint' is narrated once the round is over
        }
      }
      await flush();
    }

    let lastPick = 0;
    try {
      await intro(step);
      const opening = Array.isArray(F.introLines) && F.introLines.length ? F.introLines : F.intro ? [F.intro] : [];
      await sayAll(opening.map(String));
      {
        const F = { name: disp(o.foe.name), title: disp(o.foe.title) }; // the challenge line in mixed case
        await step(say(F.title ? `${F.name} (${F.title}) challenges you!` : `${F.name} challenges you!`));
      }
      await play(startEvents(b));

      const spent = (i) => !availableMoves(b)[i]?.usable;
      while (!battleOver(b)) {
        // RECHARGE / a DELAYED move landing: no pick this turn
        if (playerLocked(b)) { await play(resolveTurn(b, -1)); continue; }
        const av = availableMoves(b);
        // Escape's cautious move falls back to the first usable one once it's spent / taped
        const cautious = spent(o.cautious) ? Math.max(0, av.findIndex((a) => a.usable)) : o.cautious;
        const canLucid = lucidReady(b);
        const queued = b.player.moves[b.player.queued];
        const prompt = queued ? TURN_TEXT.queued(disp(queued.label)) : `${P}'s move.`;
        syncStatus();
        const i = await step(pick(o.moves, prompt, cautious, lastPick, b.player.pp, av, disp(b.foe.name), canLucid, b));
        if (canLucid && i === o.moves.length) {
          const m = lucidPeek(b);
          audio.play('buff');
          if (m) await step(say(BOOT.lucid(disp(b.foe.name), disp(m.label))));
          continue;
        }
        lastPick = i;
        const events = resolveTurn(b, i);
        const refused = events.find((e) => e.kind === 'blocked');
        if (refused?.reason === 'seated') { // the walking boot (Chapter 6): not a turn either
          audio.play('bump');
          await step(say(BOOT.seated, { auto: auto() }));
          continue;
        }
        if (refused) { // a refused pick is not a turn: nothing was spent
          audio.play('bump');
          await step(say(refused.reason === 'redtape' ? RED_TAPE_LINE : NO_PP_LINE, { auto: auto() }));
          continue;
        }
        await play(events);
      }

      audio.duelOutcome?.(battleOver(b) === 'won' ? 'won' : 'lost'); // once, before the knockout line, muted or not
      if (battleOver(b) === 'won') {
        defeat('foe');
        if (!F.quietWin) await step(say(`${nameOf('foe')} is out of steam!`, { auto: reducedMotion() ? 700 : 1200 }));
        // quietWin (Chapter 7's Fate): no fanfare, the scene after says what matters
        if (!F.quietWin) {
          audio.play('victory');
          ui.arena.classList.add('is-victory');
        }
        await step(say(F.victoryLine || `${disp(F.name)} calls it. Your round.`));
        if (F.afterDefeat && F.afterDefeat !== F.victoryLine) await step(say(F.afterDefeat));
      } else {
        defeat('player');
        audio.play('faint');
        root.classList.add('is-blackout');
        await step(say(F.defeatLine || `${P} has to sit this one out.`));
      }
      await close(step, battleResult(b));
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
    audio.duelEnd?.(); // the field returns only after closing (win, loss, retry or interruption)
    const result = value !== undefined ? value : fallback ? fallback() : 'injured';
    token++;
    cancelAll();
    document.removeEventListener('focusin', onFocusIn, true);
    document.removeEventListener('pointerdown', onPointerDown, true);
    window.removeEventListener('blur', onBlur);
    window.removeEventListener('resize', onResize);
    root.classList.remove('is-open', 'is-blackout', 'is-closing', 'is-covering');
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
    root.classList.remove('is-blackout', 'is-closing');
    build(buildOpts);
    root.hidden = false;
    void root.offsetWidth; // flush so the fade-in transition runs
    root.classList.add('is-open');
    document.addEventListener('focusin', onFocusIn, true);
    document.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('blur', onBlur);
    window.addEventListener('resize', onResize);
    layoutStage();
    ui.screen.focus({ preventScroll: true });
    beatAt = performance.now();
    const p = new Promise((r) => { resolveRun = r; });
    start(t).catch((e) => { if (e instanceof Error) console.error('duel script', e); /* finish() already freed the player */ });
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
  function run({ playerName = 'YOUSSEF', level = 1, city = 'PARIS', playerCanvas = null, rivalCanvas = null, moves = null, opening = '', onOpener = null } = {}) {
    const opts = {
      opening: typeof opening === 'string' ? opening : '',
      onOpener: typeof onOpener === 'function' ? onOpener : null,
      playerName: upper(playerName, 'YOUSSEF'),
      level: Math.max(1, Math.floor(Number(level)) || 1),
      city: upper(city, 'PARIS'),
      playerCanvas, rivalCanvas,
      moves: storyMoves(moves),
    };
    audio.duelStart?.(null, { scripted: true }); // 31 · Not Yet: the silence is the cue
    return open({
      ...opts,
      title: 'Story battle', venue: 'court', foeId: 'rival_fate',
      foe: { name: FOE.name, level: FOE.level, sub: FOE.sub, max: 100, hp: 100 },
      me: { max: 100, hp: 100 },
      passive: null,
      foePx: FATE_PX,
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
   * @param {string} [opts.venue] a venue id from ui/venues.js (default: picked from the foe, map and region)
   * @returns {Promise<{outcome:'won'|'lost', remainingHp:number, turns:number, opener:string|null,
   *   typeUsage:Object<string,number>, interrupted?:true}>}
   *   (an interrupted battle — re-entry or an internal error — settles as
   *   { outcome: 'lost', remainingHp: <current HP>, turns, interrupted: true })
   */
  function battle({
    playerName = 'YOUSSEF', level = 1, hp = 100, maxHp = 100, moves = [], passive = null,
    foe = {}, playerCanvas = null, foeCanvas = null,
    rng = Math.random, memory = {}, year = '2026', scale = true, blockTypes = [], traits = [], venue = '',
  } = {}) {
    const max = Math.max(1, Math.round(num(maxHp, 100)));
    const lv = Math.max(1, Math.floor(Number(level)) || 1);
    const spec = scale && foe?.scale ? scaleFoe(foe, lv) : (foe || {});
    const list = (Array.isArray(moves) && moves.length ? moves : DEFAULT_BATTLE_MOVES).filter(Boolean).slice(0, 4);
    const startHp = Math.max(1, Math.min(max, Math.round(num(hp, max))));
    const b = createBattle({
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
    return open({
      playerName: o.playerName, level: o.level, playerCanvas, rivalCanvas: foeCanvas,
      // Older callers pass a walking frame without a duel id.
      playerId: blockTypes.length ? 'youssef_boot' : traits.includes('scar_tissue') || spec.id === 'dr_sami' ? 'youssef_recovered' : 'youssef',
      title: 'Battle', venue: venue || (spec?.id === 'fate_2027' ? 'summit' : ''), foeId: o.foe.id, foeLooks: [spec?.sprite, spec?.look].filter(Boolean),
      foe: { name: o.foe.name, level: o.foe.level, sub: o.foe.title, type: o.foe.type, max: b.foe.max, hp: b.foe.max },
      me: { max, hp: startHp },
      passive: o.passive,
      foePx: RIVAL_PX,
    }, () => ({
      ...battleResult(b), outcome: 'lost', remainingHp: Math.max(0, Math.round(b.player.hp)), interrupted: true,
    }), (t) => battleScript(t, o, b));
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
      if (b && b.kind === 'pick') {
        const n = b.btns.length;
        const row = b.active >> 1, col = b.active & 1;
        // a fifth button (LUCID) sits on its own row under the 2×2 grid
        if (n > 4) {
          if (b.active === 4) {
            if (KEY_UP.includes(c)) { e.preventDefault(); moveCursor(2); return true; }
            if (KEY_DOWN.includes(c)) { e.preventDefault(); moveCursor(0); return true; }
            if (KEY_LEFT.includes(c) || KEY_RIGHT.includes(c)) { e.preventDefault(); return true; }
          } else if (KEY_DOWN.includes(c) && row === 1) { e.preventDefault(); moveCursor(4); return true; }
        }
        if (KEY_LEFT.includes(c) || KEY_RIGHT.includes(c)) { e.preventDefault(); moveCursor(Math.min(n - 1, row * 2 + (col ^ 1))); return true; }
        if (KEY_UP.includes(c) || KEY_DOWN.includes(c)) { e.preventDefault(); moveCursor(Math.min(n - 1, (row ^ 1) * 2 + col)); return true; }
      }
      if (KEY_CONFIRM.includes(c)) { e.preventDefault(); if (!e.repeat) this.confirm(); return true; }
      if (KEY_CANCEL.includes(c)) { e.preventDefault(); if (!e.repeat) this.back(); return true; }
      return true; // swallow everything else while the battle is up
    },
  };
}
