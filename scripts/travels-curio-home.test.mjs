// CURIO · HOME — the Ottawa and Toronto secrets of the curiosity layer
// (public/travels/js/story/curio/home.js): every clue the part awards is
// listed, every spot / prop sits on a real tile you can walk up to, the
// canal nook is built right, and each secret opens and closes with the
// chapter it belongs to. Run: node --test scripts/travels-curio-home.test.mjs
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { buildWorld, floodFrom } from '../public/travels/js/game/world.js';
import { buildMaps } from '../public/travels/js/game/maps/index.js';
import { createWalker } from '../public/travels/js/game/abilities.js';
import { G, groundSolid } from '../public/travels/js/game/tiles.js';
import { createStory } from '../public/travels/js/game/story.js';
import { createNotes } from '../public/travels/js/game/curiosity.js';
import { CHAPTER_MODULES, FRONTIER } from '../public/travels/js/story/index.js';
import { CURIOSITY } from '../public/travels/js/story/curiosity.js';
import home, { HOME_SPOTS as H, nestStage, clocksStopped, aceCountDue } from '../public/travels/js/story/curio/home.js';
import { MAIN_LINE } from '../public/travels/data/story/chapters.js';
import { CLUES, CURIO_SCENES } from '../public/travels/data/story/curiosity.js';
import { CURIO_HOME_TEXT } from '../public/travels/data/story/curio_home.js';
import { DECAL_ART } from '../public/travels/js/game/pixelart/curio.js';

const src = (p) => readFileSync(new URL(`../public/travels/${p}`, import.meta.url), 'utf8');
const world = buildWorld();
const maps = buildMaps(world);
const mapOf = (id) => (id === 'world' ? world : maps[id]);

// Where a player can stand on each map without any ability (no surf, no clip-in)
const START = { world: [140, 74], house: [5, 6], cn_tower: [7, 8] }; // Ottawa's plaza, the doormat, the elevator
const reach = new Map();
function reachable(mapId) {
  if (!reach.has(mapId)) {
    const m = mapOf(mapId);
    const w = createWalker(m, { has: () => false });
    reach.set(mapId, { w, seen: floodFrom(m, ...START[mapId], w.isSolid), m });
  }
  return reach.get(mapId);
}
/** A walkable, reachable tile beside (x, y) to face it from, or null. */
function faceFrom(mapId, x, y) {
  const { w, seen, m } = reachable(mapId);
  for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
    const nx = x + dx, ny = y + dy;
    if (m.inBounds(nx, ny) && !w.isSolid(nx, ny) && seen[ny * m.w + nx]) return { x: nx, y: ny };
  }
  return null;
}

// ── A story at any point of the campaign, with a recording runtime ──
function at(chapter, flags = {}, { pos = { map: 'world', x: 140, y: 74 }, injury = 'none' } = {}) {
  const completed = MAIN_LINE.slice(0, MAIN_LINE.indexOf(chapter));
  if (MAIN_LINE.indexOf(chapter) > 0) completed.push('side_toronto');
  const state = {
    data: { story: { chapter, done: {}, flags: { 'story:begun': true, ...flags }, completed }, pos },
    get story() { return this.data.story; },
    get map() { return this.data.pos.map; },
    injuryStage: injury,
    snappedPhotosSet: new Set(),
    hasVisitedTown: () => false,
    touch() {},
  };
  const story = createStory({ state, modules: CHAPTER_MODULES, frontier: FRONTIER, layers: [CURIOSITY] });
  const notes = createNotes({ story });
  const said = [], noted = [];
  const ui = {
    async say(lines) { for (const l of [].concat(lines)) said.push(String(l)); },
    async ask() { return 0; },
    async wait() {}, async walk() {}, async emote() {}, face() {}, refresh() {}, toast() {}, letterbox() {}, camera() {}, sound() {},
    night: () => false,
    async note(id) { noted.push(id); return notes.learn(id); },
    async flight() {}, async goto() {}, heal() {}, music() {}, fridge() {},
  };
  story.setRuntime(ui);
  return { story, state, said, noted, notes, ui };
}
const spotOf = (id) => home.spots.find((s) => s.id === id);
const live = (s, id) => !!s.story.spotAt(spotOf(id).map, spotOf(id).x, spotOf(id).y);
const decalIds = (s, map) => s.story.decals(map).map((d) => d.id);
const actorIds = (s, map) => s.story.actors(map).map((a) => a.id);
const runSpot = async (s, id) => { const sp = s.story.spotAt(spotOf(id).map, spotOf(id).x, spotOf(id).y); assert.ok(sp, `${id} is live`); await sp.run(); };
const prop = (s, map, id) => s.story.dispatch('prop', mapOf(map).props.find((p) => p.id === id));
const PRE = ['p:fridge', 'p:list', 'p:outside', 'p:atlas', 'p:lab', 'p:ace']; // the Prologue up to the terminal

describe('Curio home: the part', () => {
  test('lists every clue it awards, and only clues of Ottawa / Toronto', () => {
    const code = src('js/story/curio/home.js');
    const awarded = new Set([...code.matchAll(/(?:note|found)\((?:ui, )?c, '([a-z0-9_]+)'/g)].map((m) => m[1]));
    awarded.add('g_cap'); // the Prologue's terminal scene notes it (js/story/prologue.js)
    assert.deepEqual([...awarded].sort(), [...home.clues].sort());
    for (const id of home.clues) {
      const c = CLUES.find((x) => x.id === id);
      assert.ok(c, `${id} is a clue`);
      assert.match(c.place, /Ottawa|Toronto/, `${id} is a home clue`);
    }
    assert.match(src('js/story/prologue.js'), /ui\.note\?\.\('g_cap'\)/, 'the lens cap is noted where the goose takes it');
  });

  test('every decal kind draws; lines are in data, not code', () => {
    for (const d of home.decals) assert.equal(typeof DECAL_ART[d.kind], 'function', `${d.id}: ${d.kind}`);
    for (const k of Object.keys(CURIO_HOME_TEXT)) assert.ok(CURIO_HOME_TEXT[k], k);
    const strings = [...src('js/story/curio/home.js').matchAll(/'([^'\n]{41,})'/g)].map((m) => m[1]);
    assert.deepEqual(strings.filter((s) => /[.!?]$/.test(s)), []);
  });

  test('decals draw on a canvas without throwing, stopped and running', () => {
    const g = { fillStyle: '', fillRect() {} };
    for (const d of home.decals) for (const t of [0, 1.3, 7.9]) DECAL_ART[d.kind](g, d.x * 16, d.y * 16, t, d);
  });
});

describe('Curio home: on the map', () => {
  test('every spot sits on a real tile with nothing on it, and a reachable tile to face it from', () => {
    for (const sp of home.spots) {
      const m = mapOf(sp.map);
      assert.ok(m.inBounds(sp.x, sp.y), `${sp.id} in bounds`);
      assert.equal(m.entityAt(sp.x, sp.y), null, `${sp.id}: an entity would answer A first`);
      assert.ok(faceFrom(sp.map, sp.x, sp.y), `${sp.id} can be faced from a reachable tile`);
    }
  });

  test('the nightstand and the clinic window are props you can walk up to', () => {
    const ns = maps.house.props.find((p) => p.id === 'nightstand');
    assert.deepEqual([ns.x, ns.y], [H.nightstand.x, H.nightstand.y]);
    assert.ok(faceFrom('house', ns.x, ns.y));
    const win = world.props.find((p) => p.id === 'clinic_window');
    assert.deepEqual([win.x, win.y], [H.clinicWindow.x, H.clinicWindow.y]);
    assert.equal(world.entityAt(win.x, win.y).type, 'prop', 'the window answers as a prop, not the clinic');
    assert.ok(world.buildings.some((b) => b.action === 'clinic' && win.x >= b.x && win.x < b.x + b.w && win.y >= b.y && win.y < b.y + b.h), 'on the clinic');
    assert.ok(faceFrom('world', win.x, win.y));
  });

  test('the Rideau Canal runs from the river to the plaza; the nest ledge is solid even to a surfer', () => {
    const c = H.canal;
    for (let y = c.y0; y <= c.y1; y++) for (let x = c.x0; x <= c.x1; x++) {
      const g = world.groundAt(x, y);
      if (x === H.nest.x && y === H.nest.y) continue;
      assert.equal(g, G.WATER, `canal ${x},${y}`);
    }
    assert.equal(world.groundAt(c.x0, c.y0 - 1), G.WATER, 'joins the Ottawa River');
    assert.equal(world.groundAt(H.nest.x, H.nest.y), G.WALL);
    assert.ok(groundSolid(world.groundAt(H.nest.x, H.nest.y)));
    const surfer = createWalker(world, { has: () => true });
    assert.ok(surfer.isSolid(H.nest.x, H.nest.y), 'nobody stands on the nest');
    // the plaza edge below the canal is the bridge it runs under
    for (let x = c.x0; x <= c.x1; x++) assert.equal(world.groundAt(x, c.y1 + 1), G.COBBLE);
    // Parliament, the NRC lab and the plaza are untouched
    for (const b of world.buildings.filter((b) => (b.x >= 130 && b.x <= 149 && b.y >= 61 && b.y <= 84))) {
      for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) assert.ok(x < c.x0 || x > c.x1 || y < c.y0 || y > c.y1, `${b.name} clear of the canal`);
    }
  });

  test('the actors stand where the walker can see them, and the goose never blocks the way in', () => {
    for (const a of home.actors) assert.ok(mapOf(a.map).inBounds(a.x, a.y), a.id);
    assert.ok(faceFrom('world', H.nest.x, H.nest.y), 'the nest (and the goose on it) can be faced');
    assert.ok(faceFrom('world', H.atlas.x, H.atlas.y), 'Atlas at his bench can be faced');
  });
});

describe('Curio home: gated by the story', () => {
  test('the Prologue: the bench is there from the start; the nest and the feathers are not', async () => {
    const s = at('prologue', Object.fromEntries(PRE.map((k) => [k, true])));
    assert.ok(live(s, 'cu_bench'));
    assert.equal(nestStage({ flag: s.story.flag, story: s.story }), 0);
    for (const id of ['cu_nest', 'cu_cap_feather', 'cu_feather', 'cu_postcard', 'cu_ace_six_l']) assert.ok(!live(s, id), id);
    assert.ok(live(s, 'cu_cn_post') === false, 'the CN Tower ring opens after the Prologue');
    await runSpot(s, 'cu_bench');
    assert.deepEqual(s.noted, ['r96_plaza']);
    assert.ok(s.said.some((l) => l.includes('YOW 06·96')));
    // the second look is the view, not the clue again
    await runSpot(s, 'cu_bench');
    assert.deepEqual(s.noted, ['r96_plaza']);
    assert.ok(s.said.includes(CURIO_HOME_TEXT.sit[0]));
  });

  test('the Prologue terminal notes the lens cap as the goose takes it', async () => {
    const s = at('prologue', Object.fromEntries(PRE.map((k) => [k, true])), { pos: { map: 'world', x: 147, y: 77 } });
    const goose = s.story.actors('world').find((a) => a.id === 'goose');
    assert.ok(goose, 'Carry-On at the terminal');
    await s.story.dispatch('actor', goose);
    assert.ok(s.noted.includes('g_cap'));
    assert.ok(s.story.flag('lens_cap_taken'));
    assert.ok(!live(s, 'cu_cap_feather'), 'already noted: no feather spot for a new game');
  });

  test('a save from before the log: the feather at the terminal gives the lens cap', async () => {
    const s = at('ch1', { lens_cap_taken: true });
    assert.ok(live(s, 'cu_cap_feather'));
    assert.ok(decalIds(s, 'world').includes('cu_cap_feather_mark'));
    await runSpot(s, 'cu_cap_feather');
    assert.deepEqual(s.noted, ['g_cap']);
    assert.ok(!decalIds(s, 'world').includes('cu_cap_feather_mark'), 'picked up');
  });

  test('the nest grows chapter by chapter and only opens once Chapter 4 is done', async () => {
    const stages = { ch1: 1, int1: 2, ch2: 2, int2: 3, ch3: 3, ch4: 4, int3: 5, ch7: 5 };
    for (const [ch, n] of Object.entries(stages)) {
      const s = at(ch, { lens_cap_taken: true });
      const c = { flag: s.story.flag, story: s.story };
      assert.equal(nestStage(c), n, ch);
      const nests = s.story.decals('world').filter((d) => d.kind === 'nest');
      assert.equal(nests.length, 1, `${ch}: one nest`);
      assert.equal(nests[0].stage, n);
    }
    const early = at('ch4', { lens_cap_taken: true });
    await runSpot(early, 'cu_nest');
    assert.deepEqual(early.noted, [], 'nothing to note while she is building');
    assert.deepEqual(early.said, CURIO_HOME_TEXT.nestBuild[3]);
    early.said.length = 0;
    await runSpot(early, 'cu_nest');
    assert.deepEqual(early.said, CURIO_HOME_TEXT.nestSame, 'the same nest twice: nobody home');
  });

  test('the nest after Chapter 4: Carry-On comes out, keeps the cap until Chapter 7, then sits on the nest', async () => {
    const s = at('int3', { lens_cap_taken: true });
    assert.ok(s.story.decals('world').some((d) => d.kind === 'nest' && d.cap));
    await runSpot(s, 'cu_nest');
    assert.deepEqual(s.noted, ['g_nest']);
    assert.ok(s.said.includes(CURIO_SCENES.nest[0]) && s.said.includes(CURIO_SCENES.nest[1]));
    assert.ok(s.said.includes(CURIO_HOME_TEXT.nestKeep[0]));
    assert.ok(!s.story.flag('lens_cap_returned'), 'Chapter 7\'s terminal still gives it back');
    assert.ok(!s.story.flag('curio:goose_out'));
    assert.deepEqual(actorIds(s, 'world').filter((id) => id.startsWith('cu_goose')), ['cu_goose']);
    assert.ok(!live(s, 'cu_nest') || s.story.actors('world').some((a) => a.x === H.nest.x && a.y === H.nest.y), 'she sits on it now');
    s.said.length = 0;
    await s.story.dispatch('actor', s.story.actors('world').find((a) => a.id === 'cu_goose'));
    assert.deepEqual(s.said, CURIO_SCENES.nestRepeat);
    // found after the cap came home: the hollow, no cap
    const late = at('postgame', { lens_cap_taken: true, lens_cap_returned: true });
    assert.ok(late.story.decals('world').some((d) => d.kind === 'nest' && d.stage === 5 && !d.cap));
    await runSpot(late, 'cu_nest');
    assert.ok(late.said.includes(CURIO_HOME_TEXT.nestEmpty[0]));
  });

  test('the kitchen feather: from the Empty Fridge on, until it is picked up', async () => {
    assert.ok(!live(at('int2', { 'i2:door': true }), 'cu_feather'), 'not before the fridge is emptied');
    const s = at('int2', { 'i2:door': true, 'i2:fridge': true });
    assert.ok(decalIds(s, 'house').includes('cu_feather_mark'));
    await runSpot(s, 'cu_feather');
    assert.deepEqual(s.noted, ['g_feather']);
    assert.ok(!decalIds(s, 'house').includes('cu_feather_mark'));
    assert.ok(live(at('ch6', { 'i2:fridge': true }), 'cu_feather'), 'still on the floor for a player who missed it');
  });

  test('the clocks: running before Chapter 5 ends, 9:47 after, running again once wound', async () => {
    const before = at('ch5');
    assert.ok(!clocksStopped({ flag: before.story.flag, story: before.story }));
    assert.deepEqual(decalIds(before, 'house').filter((id) => id.startsWith('cu_alarm')), ['cu_alarm_run']);
    await prop(before, 'house', 'nightstand');
    await prop(before, 'world', 'clinic_window');
    assert.deepEqual(before.noted, []);
    assert.deepEqual(before.said, [...CURIO_HOME_TEXT.alarmEarly, ...CURIO_HOME_TEXT.clinicEarly]);

    const s = at('ch6', {}, { injury: 'boot' });
    assert.deepEqual(decalIds(s, 'house').filter((id) => id.startsWith('cu_alarm')), ['cu_alarm_stop']);
    await prop(s, 'house', 'nightstand');
    await prop(s, 'world', 'clinic_window');
    assert.deepEqual(s.noted, ['c_bedside', 'c_clinic']);
    assert.ok(s.said.some((l) => l.includes('9:47')));

    const after = at('postgame', { 'curio:clocks_wound': true });
    assert.deepEqual(decalIds(after, 'house').filter((id) => id.startsWith('cu_alarm')), ['cu_alarm_run']);
    const run = after.story.decals('house').find((d) => d.id === 'cu_alarm_run');
    assert.equal(run.running, true);
    // wound before the clinic was ever seen: Dr. Sami still tells the minute (never locked out)
    await prop(after, 'world', 'clinic_window');
    assert.deepEqual(after.said, CURIO_HOME_TEXT.clinicRunningFirst);
    assert.deepEqual(after.noted, ['c_clinic']);
    await prop(after, 'world', 'clinic_window');
    assert.deepEqual(after.said.slice(CURIO_HOME_TEXT.clinicRunningFirst.length), CURIO_HOME_TEXT.clinicRunning);
    assert.deepEqual(after.noted, ['c_clinic']);
  });

  test('Ace\'s tally on the CN Tower ring opens with the EdgeWalk dare', async () => {
    assert.ok(!live(at('prologue'), 'cu_cn_post'));
    const s = at('ch1');
    assert.ok(live(s, 'cu_cn_post'));
    assert.ok(decalIds(s, 'cn_tower').includes('cu_cn_tally'));
    const d = s.story.decals('cn_tower').find((x) => x.id === 'cu_cn_tally');
    assert.ok(!reachable('cn_tower').w.isSolid(d.x, d.y), 'the marks sit on the glass at the foot of the post');
    await runSpot(s, 'cu_cn_post');
    assert.deepEqual(s.noted, ['t_cn']);
  });
});

describe('Curio home: postgame payoffs', () => {
  test('Prof. Atlas waits at his bench once the route is solved, takes the map once, then is away; a postcard turns up', async () => {
    const plain = at('postgame');
    assert.ok(!actorIds(plain, 'world').includes('cu_atlas'));
    assert.ok(!plain.story.hidden().has('prof'));

    const s = at('postgame', { 'cu-solved:route96': true }, { pos: { map: 'world', x: H.atlas.x, y: H.atlas.y + 1 } });
    assert.ok(actorIds(s, 'world').includes('cu_atlas'));
    assert.ok(s.story.hidden().has('prof'), 'one Atlas at a time');
    assert.ok(!live(s, 'cu_postcard'));
    const r = s.story.dispatch('actor', s.story.actors('world').find((a) => a.id === 'cu_atlas'));
    assert.ok(r && typeof r.then === 'function', 'the layer claims him');
    await r;
    for (const l of CURIO_SCENES.atlasRoute) assert.ok(s.said.includes(l), l);
    assert.ok(s.story.flag('curio:atlas_route'));
    assert.ok(!actorIds(s, 'world').includes('cu_atlas'));
    assert.ok(s.story.hidden().has('prof'), 'he has gone to the counter');
    assert.ok(live(s, 'cu_postcard'));
    assert.ok(decalIds(s, 'house').includes('cu_postcard_mark'));
    s.said.length = 0;
    await runSpot(s, 'cu_postcard');
    assert.ok(s.said.includes(CURIO_SCENES.postcard));
    // the bench remembers him
    s.story.setFlag('cu:r96_plaza', 2);
    s.said.length = 0;
    await runSpot(s, 'cu_bench');
    assert.deepEqual(s.said, CURIO_HOME_TEXT.sitGone);
  });

  test('Tower Ace counts once the tally is solved: postgame hands him over, once', async () => {
    const plain = at('postgame', { 'ep:knock': true });
    const ace = () => plain.story.actors('world').find((a) => a.id === 'ep_ace');
    assert.ok(ace(), 'Ace on the driveway');
    await plain.story.dispatch('actor', ace());
    assert.equal(plain.said.length, 1, 'his usual line');

    const s = at('postgame', { 'ep:knock': true, 'cu-solved:tally': true }, { pos: { map: 'world', x: 133, y: 72 } });
    assert.ok(aceCountDue({ flag: s.story.flag, story: s.story }));
    await s.story.dispatch('actor', s.story.actors('world').find((a) => a.id === 'ep_ace'));
    for (const l of CURIO_SCENES.aceCount) assert.ok(s.said.includes(l), l);
    assert.equal(s.story.flag('curio:ace_count'), 'r', 'the stroke goes where Youssef is not standing');
    assert.ok(decalIds(s, 'world').includes('cu_ace_six_r_mark'));
    assert.ok(faceFrom('world', H.aceMarkR.x, H.aceMarkR.y));
    s.said.length = 0;
    await s.story.dispatch('actor', s.story.actors('world').find((a) => a.id === 'ep_ace'));
    assert.equal(s.said.length, 1, 'then his usual line again');
  });
});
