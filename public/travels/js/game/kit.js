// ═══════════════════════════════════════════════
// THE KIT — the collection side of Duels v2. Pure,
// deterministic, no DOM (js/ui/fridge.js draws it):
//
//  kitBinder()     → every technique in data/techniques.js as a
//                    card, grouped by source kind with counts:
//                    known ones in full, unknown ones as a
//                    silhouette with their source hint, Secrets
//                    (curio) fully hidden until their mystery is
//                    solved
//  techFacts()     → one technique in plain words (stats, effects,
//                    link, rank perks)
//  packReport()    → what a pack covers: attack types, the 0-cost
//                    rule, heal / breaker / scout
//  repackSlot()    → a hand-packed slot change, refused when it
//                    would leave no free technique (packHasFree)
//  foeBook()       → one page per foe met: composure, weaknesses
//                    found so far (unknown ones counted, not named),
//                    times beaten
//  freshTechniques → the learning moment: techniques known now but
//                    never announced (state.techSeen)
//  withLesson()    → the first duel's three-line lesson (momentum,
//                    intent, BREAK) on a foe spec, once per save
// ═══════════════════════════════════════════════

import { TECHNIQUES, TECH, TECH_KINDS } from '../../data/techniques.js';
import { FOES } from '../../data/foes.js';
import { knownTechniques, CARRY_SLOTS, packHasFree, packSlot, costAt } from './carryon.js';
import { rankOf, atRank, RANK_AT, weakList, notesKey, canonicalType, STATUS_TURNS } from './battle.js';
import { KIT_TEXT as K, DUEL_LESSON } from '../../data/story/kit.js';

const arr = (v) => (Array.isArray(v) ? v : []);
const fn = (v) => typeof v === 'function';
const fmt = (s, vars = {}) => String(s ?? '').replace(/\{(\w+)\}/g, (_, k) => (k in vars ? String(vars[k]) : `{${k}}`));
const pct = (v) => `${Math.round(Number(v) * 100)}%`;

/** The binder's group order (the data's kinds; Secrets = curio). */
export const KIT_GROUPS = Object.freeze([...TECH_KINDS]);
export const LESSON_FLAG = 'kit:lesson';

/** Career uses for `id` (0 when none). */
export function usesOf(state, id) {
  const n = fn(state?.techUseCount) ? state.techUseCount(id) : state?.techUses?.[id];
  return Math.max(0, Math.floor(Number(n) || 0));
}

/** { rank, uses, need, next } — need: uses for the next rank (null at the top or for a technique that never ranks). */
export function rankProgress(t, uses) {
  if (!t || !Array.isArray(t.ranks)) return { rank: 1, uses, need: null, next: null, ranks: false };
  const rank = rankOf(uses);
  return rank >= 3 ? { rank, uses, need: null, next: null, ranks: true } : { rank, uses, need: RANK_AT[rank], next: rank + 1, ranks: true };
}

// ── plain words ──
const STATUS_WORDS = {
  delayed: 'delays their next move a turn',
  jetlag: `jet-lags them (they hit ×0.75 for ${STATUS_TURNS.jetlag} turns)`,
  redtape: `ties them in red tape (no repeats for ${STATUS_TURNS.redtape} turns)`,
};
const AFTER_TAGS = { guard: 'a guard', heal: 'a heal', breath: 'CATCH BREATH', boost: 'a boost', multi: 'a multi-hit', hex: 'a status move', priority: 'a priority move' };
function afterWords(after) {
  const k = String(after || '');
  if (AFTER_TAGS[k]) return AFTER_TAGS[k];
  if (TECH[k]) return TECH[k].name;
  return `a ${canonicalType(k)} technique`;
}
/** "+50% power, 2 MO back" */
export function bonusWords(bonus) {
  const b = bonus && typeof bonus === 'object' ? bonus : {};
  const out = [];
  if (b.power) out.push(`+${pct(b.power)} power`);
  if (b.cost) out.push(`${Math.abs(b.cost)} MO cheaper`);
  if (b.hits) out.push(`+${b.hits} hit${b.hits === 1 ? '' : 's'}`);
  if (b.inflict) out.push(STATUS_WORDS[typeof b.inflict === 'object' ? b.inflict.status : b.inflict] || 'a status');
  if (b.reveal) out.push('reveals a weakness');
  if (b.crit) out.push(`+${pct(b.crit)} crit`);
  if (b.refund) out.push(`${b.refund} MO back`);
  return out.join(', ');
}
const effs = (m) => [...arr(m.effects), m.effect].filter(Boolean);

/** What a technique does, sentence by sentence (at the given rank). */
export function effectWords(m) {
  if (!m) return [];
  const out = [];
  const hits = Math.max(1, Number(m.hits) || 1);
  if (m.fixed > 0) out.push(`Deals ${m.fixed} fixed damage.`);
  else if (Array.isArray(m.powerRange)) out.push(`Power ${m.powerRange[0]} to ${m.powerRange[1]}, a roll.`);
  else if (m.power > 0) out.push(hits > 1 ? `Power ${m.power}, ${hits} hits.` : `Power ${m.power}.`);
  if (m.healFull) out.push('Heals to full.');
  else if (m.heal > 0) out.push(`Heals ${m.heal} HP.`);
  if (m.regen) out.push(`Heals ${m.regen.hp} a turn for ${m.regen.turns} turns.`);
  if (m.drain) out.push(`Heals ${pct(m.drain)} of the damage dealt.`);
  if (m.priority) out.push('Goes first.');
  if (m.crit) out.push(`${pct(m.crit)} crit chance.`);
  const fx = effs(m);
  if (fx.includes('pierce')) out.push('Ignores guard.');
  if (fx.includes('dazzle')) out.push(m.chance === undefined || m.chance >= 1 ? 'Dazzles.' : `${pct(m.chance)} chance to dazzle.`);
  if (fx.includes('boost')) out.push('Boosts your next hit.');
  if (fx.includes('guard')) out.push(m.counter ? `Guards, and sends ${pct(m.counter)} of a guarded hit back.` : 'Guards: the next hit is halved.');
  else if (m.counter) out.push(`Sends ${pct(m.counter)} of a guarded hit back.`);
  if (m.escalate) out.push(`+${m.escalate} power each time you use it in a duel.`);
  if (m.ramp) out.push(`+${m.ramp} power every round the duel lasts.`);
  if (m.desperation) out.push('Hits harder the lower your HP.');
  if (m.recharge) out.push('Needs a turn to recover after.');
  if (m.inflict) {
    const st = typeof m.inflict === 'object' ? m.inflict.status : m.inflict;
    const chance = typeof m.inflict === 'object' && m.inflict.chance !== undefined ? Number(m.inflict.chance) : 1;
    const w = STATUS_WORDS[st];
    if (w) out.push(chance < 1 ? `${pct(chance)} chance: ${w}.` : `${w[0].toUpperCase()}${w.slice(1)}.`);
  }
  if (m.steal === 'boost') out.push('Steals their boost.');
  if (m.strip === 'guard') out.push('Knocks their guard down.');
  else if (m.strip === 'boost') out.push('Cancels their boost.');
  if (m.veil) out.push('Their next attack hits a decoy.');
  if (m.reveal === 'all') out.push('Reveals every weakness.');
  else if (m.reveal > 1) out.push(`Reveals ${m.reveal} weaknesses.`);
  else if (m.reveal) out.push('Reveals a weakness.');
  if (m.interrupt) out.push('Cancels a LIGHT or HEX intent.');
  if (m.mark) out.push('Marks them: your next hit crits and counts as a weakness.');
  if (m.resetCooldowns) out.push('Every cooldown back to ready.');
  if (m.repeatLast) out.push('Repeats your last technique for free.');
  if (m.cleanse) out.push('Clears your statuses.');
  if (m.oncePerDuel) out.push('Once per duel.');
  if (m.snack) out.push(`${m.pp || 2} uses a duel.`);
  return out;
}

/** The fields a rank changes, in a few words ("cost 0, 60% dazzle"). */
function perkWords(base, perk) {
  const out = [];
  for (const [k, v] of Object.entries(perk || {})) {
    if (JSON.stringify(base[k]) === JSON.stringify(v)) continue;
    if (k === 'cost') out.push(v === 0 ? 'free' : `costs ${v}`);
    else if (k === 'cooldown') out.push(v === 0 ? 'no cooldown' : `cooldown ${v}`);
    else if (k === 'power') out.push(`power ${v}`);
    else if (k === 'powerRange') out.push(`power ${v[0]} to ${v[1]}`);
    else if (k === 'fixed') out.push(`${v} fixed damage`);
    else if (k === 'heal') out.push(`heals ${v}`);
    else if (k === 'hits') out.push(`${v} hits`);
    else if (k === 'crit') out.push(`${pct(v)} crit`);
    else if (k === 'chance') out.push(`${pct(v)} dazzle`);
    else if (k === 'counter') out.push(`counters ${pct(v)}`);
    else if (k === 'escalate') out.push(`+${v} power a use`);
    else if (k === 'ramp') out.push(`+${v} power a round`);
    else if (k === 'drain') out.push(`drains ${pct(v)}`);
    else if (k === 'regen') out.push(`heals ${v.hp} a turn`);
    else if (k === 'link') out.push(`links after ${afterWords(v.after)} (${bonusWords(v.bonus)})`);
    else out.push(effectWords({ [k]: v }).join(' ').replace(/\.$/, '').toLowerCase() || k);
  }
  return out.join(', ');
}

/**
 * One technique in plain words at its current rank.
 * @returns {{ id, name, type, cost, cooldown, lines:string[], link:string, perks:string[], progress }}
 */
export function techFacts(t, uses = 0) {
  if (!t) return null;
  const prog = rankProgress(t, uses);
  const m = prog.ranks ? atRank(t, prog.rank) : { ...t, rank: 1 };
  const lines = effectWords(m);
  if (t.builtin && t.desc) lines.unshift(t.desc);
  const link = m.link ? fmt(K.linkLine, { after: afterWords(m.link.after), bonus: bonusWords(m.link.bonus) }) : '';
  const perks = [];
  if (prog.ranks) {
    let before = { ...t };
    t.ranks.forEach((p, i) => {
      if (!p) return;
      const w = perkWords(before, p);
      before = { ...before, ...p };
      if (w) perks.push({ rank: i + 1, text: fmt(K.rankPerks, { r: K.rank[i], what: w }), reached: prog.rank > i });
    });
  }
  return { id: t.id, name: t.name, type: t.type, cost: Number(m.cost) || 0, cooldown: Number(m.cooldown) || 0, lines, link, perks, progress: prog, desc: t.desc || '' };
}

// ── the binder ──
const KIND_WHERE = (t) => {
  const s = t.source || {};
  const title = (x) => String(x || '').replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  if (s.kind === 'magnet') return `${title(s.ref)} magnet`;
  if (s.kind === 'keeper') return `${title(s.ref)}'s stamp`;
  return K.groups[s.kind] || 'The Kit';
};

/**
 * Every technique as a binder card, grouped by source kind.
 * @param {{state:object, config:object, known?:string[], synergyKey?:string|null}} opts
 * @returns {{ have:number, total:number, groups:{kind,label,have,total,cards:object[]}[], byId:Map }}
 */
export function kitBinder({ state, config, known = null } = {}) {
  const knownIds = new Set(known || knownTechniques({ state, config }));
  for (const t of TECHNIQUES) if (t.builtin) knownIds.add(t.id); // CATCH BREATH is always there
  const forged = TECHNIQUES.some((t) => t.source?.kind === 'synergy' && knownIds.has(t.id));
  const groups = KIT_GROUPS.map((kind) => ({ kind, label: K.groups[kind] || kind, have: 0, total: 0, cards: [] }));
  const byKind = new Map(groups.map((g) => [g.kind, g]));
  const byId = new Map();
  for (const t of TECHNIQUES) {
    const g = byKind.get(t.source?.kind);
    if (!g) continue;
    const isKnown = knownIds.has(t.id);
    const secret = !isKnown && t.source.kind === 'curio';
    const uses = isKnown ? usesOf(state, t.id) : 0;
    const prog = rankProgress(t, uses);
    const m = isKnown && prog.ranks ? atRank(t, prog.rank) : t;
    const card = {
      id: t.id, kind: g.kind, known: isKnown, secret,
      name: secret ? K.secretName : t.name,
      type: secret ? null : t.type,
      cost: isKnown ? Number(m.cost) || 0 : null,
      cooldown: isKnown ? Number(m.cooldown) || 0 : null,
      rank: prog.rank, uses, need: prog.need, ranks: prog.ranks,
      snack: !!t.snack, builtin: !!t.builtin,
      hint: !isKnown && g.kind === 'synergy' && forged ? K.synergyTaken : (t.source?.hint || ''),
      where: KIND_WHERE(t),
      desc: isKnown ? t.desc || '' : '',
    };
    g.cards.push(card);
    g.total++;
    if (isKnown) g.have++;
    byId.set(t.id, card);
  }
  const have = groups.reduce((n, g) => n + g.have, 0);
  const total = groups.reduce((n, g) => n + g.total, 0);
  return { have, total, groups, byId };
}

// ── the pack ──
const isAttack = (t) => (Number(t?.power) || 0) > 0 || (Number(t?.fixed) || 0) > 0 || Array.isArray(t?.powerRange);
const isHeal = (t) => (Number(t?.heal) || 0) > 0 || !!t?.healFull || !!t?.regen;

/**
 * What a list of packed technique ids covers.
 * @returns {{ types:string[], free:boolean, heal:boolean, breaker:boolean, scout:boolean, ids:string[] }}
 */
export function packReport(ids, rankOfId = null) {
  const list = arr(ids).map((id) => TECH[id]).filter((t) => t && !t.snack && !t.builtin);
  const types = [];
  for (const t of list) if (isAttack(t) && !types.includes(t.type)) types.push(t.type);
  return {
    ids: list.map((t) => t.id),
    types,
    free: packHasFree(list.map((t) => t.id), rankOfId),
    heal: list.some(isHeal),
    breaker: list.some((t) => (t.hits || 1) > 1 && isAttack(t)),
    scout: list.some((t) => !!t.reveal),
  };
}

/**
 * Put `techId` in slot `index` (0-based) of a hand pack.
 * → { ok:true, slots } or { ok:false, reason:'free', lost } when the change
 *   would leave no 0-cost technique (lost: the free one it would push out).
 */
export function repackSlot(currentIds, index, techId, rankOfId = null) {
  const t = TECH[techId];
  if (!t || t.snack || t.builtin || index < 0 || index >= CARRY_SLOTS) return { ok: false, reason: 'invalid' };
  const next = packSlot(currentIds, index, techId);
  if (!packHasFree(next, rankOfId) && packHasFree(currentIds, rankOfId)) {
    const lost = arr(currentIds).find((id) => TECH[id] && !TECH[id].snack && costAt(id, rankOfId) === 0 && !next.includes(id)) || null;
    return { ok: false, reason: 'free', lost };
  }
  return { ok: true, slots: next };
}

// ── foe pages ──
/** Every foe spec by its notes key (the original, never a rematch, wins). */
export function foeIndex(config) {
  const out = new Map();
  const add = (spec, own) => {
    if (!spec || typeof spec !== 'object' || !spec.name) return;
    const key = notesKey(spec);
    const prev = out.get(key);
    if (!prev || (own && prev.id !== key)) out.set(key, spec);
  };
  for (const spec of Object.values(FOES)) add(spec, notesKey(spec) === spec.id);
  for (const spec of Object.values(config?.duelists || {})) add(spec, notesKey(spec) === spec.id);
  return out;
}

/**
 * One page per foe met: name, title, type, composure, weaknesses (found
 * ones named, the rest '?'), times beaten.
 * Met = a fight in state.foeLog, any notes, or a recorded win (older saves).
 */
export function foeBook({ state, config } = {}) {
  const index = foeIndex(config);
  const log = state?.foeLog || {};
  const notes = state?.foeNotes || {};
  const beatIds = new Set(arr(state?.defeatedDuelists));
  const won = (spec) => beatIds.has(spec.id) || (fn(state?.hasDefeated) && state.hasDefeated(spec.id));
  const keyWins = new Map();
  for (const spec of Object.values(FOES)) if (won(spec)) keyWins.set(notesKey(spec), true);
  for (const spec of Object.values(config?.duelists || {})) if (won(spec)) keyWins.set(notesKey(spec), true);
  const pages = [];
  let found = 0, total = 0;
  for (const [key, spec] of index) {
    const entry = log[key];
    const have = arr(notes[key]);
    if (!entry && !have.length && !keyWins.has(key)) continue;
    const weak = weakList(spec);
    const why = spec.weakWhy && typeof spec.weakWhy === 'object' ? spec.weakWhy : {};
    const slots = weak.map((type) => ({ type, revealed: have.includes(type), why: have.includes(type) ? why[type] || null : null }));
    const wins = Math.max(Number(entry?.won) || 0, keyWins.has(key) ? 1 : 0);
    const composure = Number(spec.composure) > 0 ? Math.min(9, Math.round(spec.composure)) : 3;
    found += slots.filter((s) => s.revealed).length;
    total += slots.length;
    pages.push({ key, name: spec.name, title: spec.title || '', type: canonicalType(spec.type), composure, weak: slots, wins, fought: Math.max(Number(entry?.met) || 0, wins, have.length ? 1 : 0) });
  }
  return { pages, met: pages.length, found, total };
}

// ── learning moments ──
/**
 * Techniques known now that were never announced. The first call on a save
 * (state.techSeen empty) returns { baseline } instead: everything already
 * known is marked seen without a card, so an old save is not flooded.
 */
export function freshTechniques({ state, config, known = null } = {}) {
  const ids = (known || knownTechniques({ state, config })).filter((id) => TECH[id] && !TECH[id].builtin);
  const seen = new Set(arr(state?.techSeen));
  if (!seen.size) return { baseline: ids, fresh: [] };
  return { baseline: [], fresh: ids.filter((id) => !seen.has(id)) };
}

/** The NEW TECHNIQUE card text for a batch of ids (one line). */
export function newTechText(ids) {
  const names = arr(ids).map((id) => TECH[id]?.name).filter(Boolean);
  if (!names.length) return '';
  if (names.length === 1) return fmt(K.newOne, { name: names[0] });
  const shown = names.slice(0, 2).join(', ') + (names.length > 2 ? ` +${names.length - 2}` : '');
  return fmt(K.newMany, { names: shown });
}

// ── the first-duel lesson ──
/**
 * The foe spec with the three lesson lines added, or the spec unchanged when
 * the lesson was given (flag), or the duel is a scripted beat.
 * Lab Mate says it himself; anyone else's duel gets the narrator.
 */
export function withLesson(spec, { taught = false } = {}) {
  if (taught || !spec || typeof spec !== 'object' || spec.beat || spec.lesson === false) return spec;
  const lines = spec.id === 'lab_mate' ? DUEL_LESSON.labMate : DUEL_LESSON.narrator;
  const intro = Array.isArray(spec.introLines) && spec.introLines.length ? spec.introLines : spec.intro ? [spec.intro] : [];
  return {
    ...spec,
    introLines: [...intro, lines[0]],
    barks: [
      ...arr(spec.barks),
      { turn: 1, text: lines[1] },
      { turn: 2, break: true, text: lines[2] },
    ],
  };
}

/**
 * The learning-moment watcher (main.js pokes it on every state / story
 * change). A poke schedules one check; while `held()` (a scene, a duel, a
 * dialogue) it waits and tries again, so the card never plays under a
 * scene. The first check on a save only records what is already known.
 * @param {{state:object, config:object, held?:()=>boolean, announce:(ids:string[])=>void,
 *          delay?:number, retry?:number, timer?:Function}} deps
 */
export function createKitWatch({ state, config, held = () => false, announce, delay = 600, retry = 1200, timer = setTimeout }) {
  let pending = null;
  function run() {
    pending = null;
    if (held()) { pending = timer(run, retry); return; }
    const { baseline, fresh } = freshTechniques({ state, config });
    if (baseline.length) { state.seeTech?.(baseline); state.viewKit?.(); return; } // what he already knew is not NEW
    if (!fresh.length) return;
    state.seeTech?.(fresh);
    announce?.(fresh);
  }
  return {
    poke() { if (pending === null) pending = timer(run, delay); },
    run,
    get pending() { return pending !== null; },
  };
}
