// Phase 1 systems: carry-on, minigame frame attempts, the driveway hoop,
// the systems text table and source hygiene for the fridge / frame / hoop.
// Pure modules only: nothing here needs a DOM.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import config from '../public/travels/data/config.js';
import { buildLoadout, mainArcs } from '../public/travels/js/game/combat.js';
import { MAGNET_TABLE, MAGNET_MOVES, QUEST_MOVES } from '../public/travels/data/magnets.js';
import {
  CARRY_SLOTS, carryOnOf, learnedMoves, resolveCarryOn, sanitizeSlots, packSlot,
} from '../public/travels/js/game/carryon.js';
import { FRIDGE_TEXT, MINIGAME_TEXT, HOOP_TEXT } from '../public/travels/data/story/systems.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'travels');
const src = (p) => readFileSync(join(ROOT, p), 'utf8');

// frame.js / hoop.js import dom.js, which only touches `document` when el() runs
const { createAttempts, HINT_AFTER, SKIP_AFTER } = await import('../public/travels/js/minigames/frame.js');
const hoop = await import('../public/travels/js/minigames/hoop.js');

// ── fake state (independent of state.js) ──
function fakeState({ collected = [], arcOrder = [], bag = {}, photos = 0, snapped = 0, quests = [], carryOn, learned = [] } = {}) {
  const set = new Set(collected);
  return {
    collectedSet: set,
    has: (id) => set.has(id),
    arcOrder,
    bagCount: (id) => bag[id] || 0,
    photos: Array.from({ length: photos }, (_, i) => `p${i}`),
    snappedPhotosSet: new Set(Array.from({ length: snapped }, (_, i) => `s${i}`)),
    isQuestDone: (id) => quests.includes(id),
    isArcCleared: (id) => arcOrder.includes(id),
    carryOn,
    learnedMoveIds: learned,
  };
}

const arcIds = mainArcs(config).map((a) => a.id);
const STATES = [
  fakeState(),
  fakeState({ collected: ['vancouver', 'tofino'], bag: { paella: 1 }, snapped: 1 }),
  fakeState({ arcOrder: arcIds.slice(0, 1), photos: 3, collected: ['tower_ace'] }),
  fakeState({ arcOrder: arcIds.slice(0, 2), quests: ['proper_triangulation'], bag: { mint_tea: 2 } }),
  fakeState({ arcOrder: arcIds.slice(), collected: MAGNET_TABLE.map((m) => m.id), photos: 5 }),
];

// ── carry-on ──
test('carry-on: auto mode equals buildLoadout exactly', () => {
  for (const state of STATES) {
    const lo = buildLoadout({ state, config });
    const res = resolveCarryOn({ state, config });
    assert.equal(res.auto, true);
    assert.deepEqual(res.moves, lo.moves);
    assert.deepEqual(res.passive, lo.passive);
    assert.deepEqual(res.synergy, lo.synergy);
    // explicit auto:true behaves the same
    state.carryOn = { auto: true, slots: ['seawall_sprint'] };
    assert.deepEqual(resolveCarryOn({ state, config }).moves, lo.moves);
  }
});

test('carry-on: carryOnOf defaults to auto with no slots', () => {
  assert.deepEqual(carryOnOf({}), { auto: true, slots: [] });
  assert.deepEqual(carryOnOf({ carryOn: { auto: false, slots: ['a', 3, 'b'] } }), { auto: false, slots: ['a', 'b'] });
});

test('carry-on: learnedMoves includes the move of every collected magnet, no duplicates', () => {
  const state = fakeState({ collected: ['vancouver', 'halifax', 'monaco'], learned: ['patience'] });
  const learned = learnedMoves({ state, config });
  const ids = learned.map((m) => m.id);
  for (const mid of ['vancouver', 'halifax', 'monaco']) {
    const row = MAGNET_TABLE.find((r) => r.id === mid);
    assert.ok(ids.includes(row.move), `${mid} should teach ${row.move}`);
  }
  assert.ok(!ids.includes(MAGNET_TABLE.find((r) => r.id === 'paris').move), 'uncollected magnet move must not be learned');
  assert.ok(ids.includes('patience'), 'quest move learned');
  assert.equal(new Set(ids).size, ids.length);
  for (const m of buildLoadout({ state, config }).moves) assert.ok(ids.includes(m.id), 'auto moves are always learned');
  for (const m of learned) assert.equal(m.slot, undefined);
});

test('carry-on: every collected magnet with the full fridge is packable', () => {
  const state = fakeState({ collected: MAGNET_TABLE.map((m) => m.id), learned: Object.keys(QUEST_MOVES) });
  const ids = new Set(learnedMoves({ state, config }).map((m) => m.id));
  for (const row of MAGNET_TABLE) if (MAGNET_MOVES[row.move]) assert.ok(ids.has(row.move), row.move);
  for (const q of Object.keys(QUEST_MOVES)) assert.ok(ids.has(q));
});

test('carry-on: sanitizeSlots keeps ≤4 unique known ids', () => {
  const learned = ['a', 'b', 'c', 'd', 'e'].map((id) => ({ id }));
  assert.deepEqual(sanitizeSlots(['a', 'a', 'zzz', 'b', 7, 'c', 'd', 'e'], learned), ['a', 'b', 'c', 'd']);
  assert.deepEqual(sanitizeSlots(null, learned), []);
  assert.deepEqual(sanitizeSlots(['a'], ['a']), ['a']);
  assert.equal(sanitizeSlots(['a', 'b', 'c', 'd', 'e'], learned).length, CARRY_SLOTS);
});

test('carry-on: manual slots are honoured, refilled from auto, never duplicated', () => {
  const state = fakeState({ collected: ['vancouver', 'halifax'] });
  const lo = buildLoadout({ state, config });
  state.carryOn = { auto: false, slots: ['first_wave', 'seawall_sprint'] };
  const res = resolveCarryOn({ state, config });
  assert.equal(res.auto, false);
  assert.equal(res.moves.length, 4);
  assert.equal(res.moves[0].id, 'first_wave');
  assert.equal(res.moves[1].id, 'seawall_sprint');
  const ids = res.moves.map((m) => m.id);
  assert.equal(new Set(ids).size, 4);
  assert.deepEqual(ids.slice(2), lo.moves.map((m) => m.id).slice(0, 2));
  assert.deepEqual(res.moves.map((m) => m.slot), [1, 2, 3, 4]);

  // unknown / duplicate / unlearned ids are dropped and refilled
  state.carryOn = { auto: false, slots: ['nope', 'first_wave', 'first_wave', 'spire'] };
  const r2 = resolveCarryOn({ state, config });
  const ids2 = r2.moves.map((m) => m.id);
  assert.equal(ids2.length, 4);
  assert.equal(new Set(ids2).size, 4);
  assert.equal(ids2[1], 'first_wave');
  assert.ok(!ids2.includes('spire'), 'a move from an uncollected magnet cannot be packed');
  assert.ok(!ids2.includes('nope'));

  // empty manual list = the auto loadout
  state.carryOn = { auto: false, slots: [] };
  assert.deepEqual(resolveCarryOn({ state, config }).moves.map((m) => m.id), lo.moves.map((m) => m.id));
  // resolved moves are copies: mutating them doesn't touch the move tables
  state.carryOn = { auto: false, slots: ['first_wave'] };
  resolveCarryOn({ state, config }).moves[0].power = 999;
  assert.notEqual(MAGNET_MOVES.first_wave.power, 999);
});

test('carry-on: packSlot swaps a move already packed elsewhere', () => {
  assert.deepEqual(packSlot(['a', 'b', 'c', 'd'], 1, 'x'), ['a', 'x', 'c', 'd']);
  assert.deepEqual(packSlot(['a', 'b', 'c', 'd'], 0, 'c'), ['c', 'b', 'a', 'd']);
  assert.deepEqual(packSlot(['a', 'b', 'c', 'd'], 2, 'c'), ['a', 'b', 'c', 'd']);
  assert.deepEqual(packSlot(['a', 'b', 'c', 'd'], 9, 'x'), ['a', 'b', 'c', 'd']);
});

// ── minigame frame ──
test('minigame: hint after 2 failures, skip after 3', () => {
  assert.equal(HINT_AFTER, 2);
  assert.equal(SKIP_AFTER, 3);
  const a = createAttempts();
  assert.equal(a.fails, 0);
  assert.equal(a.canHint, false);
  assert.equal(a.canSkip, false);
  a.fail();
  assert.equal(a.canHint, false);
  a.fail();
  assert.equal(a.canHint, true);
  assert.equal(a.canSkip, false);
  a.fail();
  assert.equal(a.canSkip, true);
  a.succeed();
  assert.equal(a.won, true);
  a.reset();
  assert.equal(a.fails, 0);
  assert.equal(a.canHint, false);
  const custom = createAttempts({ hintAfter: 1, skipAfter: 1 });
  custom.fail();
  assert.ok(custom.canHint && custom.canSkip);
  let changes = 0;
  createAttempts({ onChange: () => changes++ }).fail().fail().succeed();
  assert.equal(changes, 3);
});

// ── hoop ──
test('hoop: meter rises 0 → 1 → 0 over one period and repeats', () => {
  const P = 1000;
  assert.equal(hoop.meterAt(0, { period: P }), 0);
  assert.equal(hoop.meterAt(P / 4, { period: P }), 0.5);
  assert.equal(hoop.meterAt(P / 2, { period: P }), 1);
  assert.equal(hoop.meterAt((3 * P) / 4, { period: P }), 0.5);
  assert.ok(hoop.meterAt(P - 1, { period: P }) < 0.01);
  assert.equal(hoop.meterAt(P + P / 4, { period: P }), 0.5);
  let prev = -1;
  for (let t = 0; t <= P / 2; t += 10) { const v = hoop.meterAt(t, { period: P }); assert.ok(v >= prev); prev = v; }
  for (let t = P / 2; t < P; t += 10) { const v = hoop.meterAt(t, { period: P }); assert.ok(v <= prev); prev = v; }
  for (let t = 0; t < 5000; t += 37) { const v = hoop.meterAt(t); assert.ok(v >= 0 && v <= 1); }
  assert.equal(hoop.meterAt(-50), 0);
});

test('hoop: judge bands', () => {
  const c = 0.8, w = 0.05;
  const j = (v) => hoop.judgeShot(v, { center: c, sweet: w });
  assert.equal(j(0.8), 'swish');
  assert.equal(j(0.84), 'swish');
  assert.equal(j(0.76), 'swish');
  assert.equal(j(0.88), 'rim-in');
  assert.equal(j(0.72), 'rim-in');
  assert.equal(j(0.94), 'rim-out');
  assert.equal(j(0.66), 'rim-out');
  assert.equal(j(0.3), 'short');
  assert.equal(j(0), 'short');
  assert.equal(j(1.0), 'long');
  assert.ok(hoop.isMade('swish') && hoop.isMade('rim-in'));
  assert.ok(!hoop.isMade('rim-out') && !hoop.isMade('short') && !hoop.isMade('long'));
  // default band is reachable on the meter
  assert.equal(hoop.judgeShot(hoop.SWEET_CENTER), 'swish');
  assert.ok(hoop.SWEET_CENTER + hoop.SWEET_WIDTH <= 1);
  // every result has a line
  for (const r of ['swish', 'rim-in', 'rim-out', 'short', 'long']) assert.ok(HOOP_TEXT.results[r], r);
  assert.equal(hoop.meta.id, 'hoop');
  assert.equal(typeof hoop.run, 'function');
});

// ── text keys ──
function usedKeys(code, name) {
  const keys = new Set();
  for (const m of code.matchAll(new RegExp(`\\b${name}\\.([a-zA-Z_][\\w]*)`, 'g'))) keys.add(m[1]);
  return keys;
}

test('every systems text key used by the UI exists', () => {
  const checks = [
    ['js/ui/fridge.js', 'T', FRIDGE_TEXT],
    ['js/minigames/frame.js', 'MINIGAME_TEXT', MINIGAME_TEXT],
    ['js/minigames/hoop.js', 'T', HOOP_TEXT],
    ['js/minigames/hoop.js', 'HOOP_TEXT', HOOP_TEXT],
  ];
  for (const [file, name, table] of checks) {
    const keys = usedKeys(src(file), name);
    assert.ok(keys.size > 0, `${file} uses ${name}`);
    for (const k of keys) assert.ok(k in table, `${file}: ${name}.${k} missing from data/story/systems.js`);
  }
  for (const t of ['magnets', 'carryon', 'passport']) {
    assert.ok(FRIDGE_TEXT.tabs[t] && FRIDGE_TEXT.tabsShort[t]);
  }
  for (const id of MAGNET_TABLE.filter((m) => m.isNew).map((m) => m.id)) assert.ok(FRIDGE_TEXT.extraMagnets[id]?.city, id);
});

test('overlay sources never use innerHTML / insertAdjacentHTML', () => {
  for (const f of ['js/ui/fridge.js', 'js/minigames/frame.js', 'js/minigames/hoop.js', 'js/game/carryon.js', 'data/story/systems.js']) {
    const code = src(f);
    assert.ok(!/innerHTML|outerHTML|insertAdjacentHTML|document\.write/.test(code), `${f} builds DOM with el()`);
  }
});

test('frame.js documents the minigame contract', () => {
  const code = src('js/minigames/frame.js');
  assert.match(code, /export const meta = \{ id/);
  assert.match(code, /export async function run\(ctx\)/);
});

test('overlays.css covers phones and reduced motion', () => {
  const css = src('css/overlays.css');
  assert.match(css, /prefers-reduced-motion/);
  assert.match(css, /max-width:\s*640px/);
  assert.match(css, /min-height:\s*40px/);
});

test("minigame attempts: a mashed failure within the gap doesn't count again; hint and skip still arrive", async () => {
  const { createAttempts, FAIL_GAP_MS } = await import("../public/travels/js/minigames/frame.js");
  let t = 0;
  const a = createAttempts({ minGapMs: FAIL_GAP_MS, now: () => t });
  a.fail(); t += 500; a.fail(); t += 500; a.fail();
  assert.equal(a.fails, 1, "three fails in a second count once");
  t += FAIL_GAP_MS; a.fail(); t += FAIL_GAP_MS; a.fail();
  assert.ok(a.canHint && a.canSkip, "spaced failures still bring the hint and the skip (no soft-lock)");
  assert.ok(FAIL_GAP_MS * 2 >= 7000, "SKIP can't come up in under ~8 s of mashing");
});
