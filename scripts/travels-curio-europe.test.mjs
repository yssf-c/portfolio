// The European secrets of the curiosity layer (js/story/curio/europe.js):
// every clue it can award, every spot on a real tile you can walk up to,
// the chapter gates, the summit clock's wind flag and the two RIVAL FATE
// beats it adds to Chapter 7.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { CLUES, CURIO_SCENES } from '../public/travels/data/story/curiosity.js';
import { CURIO_EUROPE } from '../public/travels/data/story/curio_europe.js';
import { createNotes, clueFlag } from '../public/travels/js/game/curiosity.js';
import { CURIOSITY } from '../public/travels/js/story/curiosity.js';
import EUROPE, { EU, WOUND, fateNoticed, clocksRun } from '../public/travels/js/story/curio/europe.js';
import { createStory } from '../public/travels/js/game/story.js';
import { CHAPTER_MODULES, FRONTIER } from '../public/travels/js/story/index.js';
import { MAP_IDS } from '../public/travels/js/game/state.js';
import { DECAL_ART } from '../public/travels/js/game/pixelart/curio.js';
import EU_ART from '../public/travels/js/game/pixelart/curio_europe.js';
import { buildWorld } from '../public/travels/js/game/world.js';
import { buildMaps } from '../public/travels/js/game/maps/index.js';
import { CANAL_RING } from '../public/travels/js/story/ch3.js';
import { FRIGILIANA_DOORS } from '../public/travels/js/game/maps/iberia.js';
import { JUNGFRAU_FATE } from '../public/travels/js/game/maps/continental.js';

const maps = buildMaps(buildWorld());
const SRC = readFileSync(new URL('../public/travels/js/story/curio/europe.js', import.meta.url), 'utf8');
const CH7 = readFileSync(new URL('../public/travels/js/story/ch7.js', import.meta.url), 'utf8');

function makeStory(chapter = 'prologue') {
  const state = { data: { pos: { x: 0, y: 0 } }, get story() { return this.data.story; }, touch() {} };
  const story = createStory({ state, modules: CHAPTER_MODULES, frontier: FRONTIER, layers: [CURIOSITY] });
  story.jumpTo(chapter);
  const notes = createNotes({ story });
  const said = [];
  const log = [];
  const ui = {
    async say(lines) { for (const l of [].concat(lines)) said.push(String(l)); },
    async ask(line) { said.push(String(line)); return ui.answers.length ? ui.answers.shift() : 0; },
    answers: [],
    async note(id) { log.push(`note:${id}`); return notes.learn(id); },
    async walk(id, steps, opts) { log.push(`walk:${id}:${steps.join('-')}:${!!opts?.hide}`); },
    face(id, dir) { log.push(`face:${id}:${dir}`); },
    async emote(k) { log.push(`emote:${k}`); },
    async wait() {},
    sound(id) { log.push(`sound:${id}`); },
    camera(x, y) { log.push(x == null ? 'camera:off' : `camera:${x},${y}`); },
    refresh() {}, heal() {}, respawn() {}, quiet() {}, place() {},
    async fight(id) { log.push(`fight:${id}`); return 'won'; },
    async magnet(id) { log.push(`magnet:${id}`); },
    async drive() { log.push('drive'); },
  };
  story.setRuntime(ui);
  return { state, story, notes, said, log, ui };
}
const spotById = (id) => EUROPE.spots.find((s) => s.id === id);
const decalsAt = (story, map, x, y) => story.decals(map).filter((d) => d.x === x && d.y === y);
const N4 = [[0, -1], [0, 1], [-1, 0], [1, 0]];

/** Every tile reachable on foot (no surf, no ability) from (x, y). */
function reach(m, x, y) {
  const seen = new Set([y * m.w + x]);
  const q = [[x, y]];
  while (q.length) {
    const [cx, cy] = q.pop();
    for (const [dx, dy] of N4) {
      const nx = cx + dx, ny = cy + dy, k = ny * m.w + nx;
      if (!m.inBounds(nx, ny) || seen.has(k) || m.isSolid(nx, ny)) continue;
      seen.add(k); q.push([nx, ny]);
    }
  }
  return seen;
}
// where you arrive on each map (the town's fly point, or the interior's entry)
const ENTRY = {
  'world:port': maps.world.flyPoints.find((p) => p.id === 'port'),
  'world:barcelona': maps.world.flyPoints.find((p) => p.id === 'barcelona'),
  'world:paris': maps.world.flyPoints.find((p) => p.id === 'paris'),
  'world:amsterdam': maps.world.flyPoints.find((p) => p.id === 'amsterdam'),
  'world:lucerne': maps.world.flyPoints.find((p) => p.id === 'lucerne'),
};
const SPOT_FROM = {
  eu_port_pile: 'world:port', eu_bunkers: 'world:barcelona', eu_eiffel: 'world:paris', eu_cafe_chess: 'world:paris',
  eu_rope_card: 'world:paris', eu_lucerne_clock: 'world:lucerne',
};

describe('Curio Europe: clues', () => {
  test('lists every clue it awards, each a real clue placed in Europe', () => {
    const want = ['r96_port', 'r96_barcelona', 'r96_lucerne', 'g_bell', 'g_key', 't_eiffel', 't_duomo', 't_summit', 'c_lucerne', 'c_summit'];
    assert.deepEqual([...EUROPE.clues].sort(), [...want].sort());
    const byId = new Map(CLUES.map((c) => [c.id, c]));
    for (const id of EUROPE.clues) assert.ok(byId.has(id), `unknown clue ${id}`);
    // every note(c, '...') in the module is a listed clue, and every listed clue is noted somewhere
    const noted = new Set([...SRC.matchAll(/note\(c, '([a-z0-9_]+)'\)|look\('([a-z0-9_]+)'/g)].map((m) => m[1] || m[2]));
    for (const id of noted) assert.ok(EUROPE.clues.includes(id), `${id} is awarded but not listed`);
    for (const id of EUROPE.clues) assert.ok(noted.has(id), `${id} is listed but never awarded`);
  });

  test('the scene lines exist and read as story lines', () => {
    for (const [k, v] of Object.entries(CURIO_EUROPE)) {
      for (const l of [v].flat(2)) {
        assert.equal(typeof l, 'string', k);
        assert.ok(!/\b(press|space ?bar|enter key|the a button)\b/i.test(l), `${k}: no key names`);
      }
    }
    assert.equal(CURIO_EUROPE.chess.length, 4);
    assert.ok(CURIO_SCENES.windChoices[0] && CURIO_SCENES.fateNoticed.length && CURIO_SCENES.clocksRun.length);
  });
});

describe('Curio Europe: placement', () => {
  test('every spot is on a real map, has nothing standing on it, and can be faced from a reachable tile', () => {
    for (const sp of EUROPE.spots) {
      assert.ok(MAP_IDS.includes(sp.map), `${sp.id}: map ${sp.map}`);
      const m = maps[sp.map];
      assert.ok(m.inBounds(sp.x, sp.y), `${sp.id}: in bounds`);
      // (stickers are off once the story runs: the engine ignores them)
      const e = m.entityAt(sp.x, sp.y);
      assert.ok(!e || e.type === 'sticker', `${sp.id}: a ${e?.type} on the tile would answer A instead`);
      const from = SPOT_FROM[sp.id] ? ENTRY[SPOT_FROM[sp.id]] : m.entry;
      assert.ok(from, `${sp.id}: an entry`);
      const ok = reach(m, from.x, from.y);
      const faces = N4.map(([dx, dy]) => [sp.x + dx, sp.y + dy]).filter(([x, y]) => m.inBounds(x, y) && !m.isSolid(x, y) && ok.has(y * m.w + x));
      assert.ok(faces.length, `${sp.id} (${sp.map} ${sp.x},${sp.y}): no reachable tile to face it from`);
    }
  });

  test('marks on walls sit on solid tiles; the lakefront and both geese are on walkable ground', () => {
    const solid = (p) => maps[p.map].isSolid(p.x, p.y);
    for (const p of [EU.portPile, EU.bunkers, EU.duomo, EU.summitClock, EU.summitTally, EU.stationClock, EU.lucerneClock, EU.cafeTable]) assert.ok(solid(p), `${p.map} ${p.x},${p.y} is a wall / post / prop`);
    for (const p of [EU.gooseAms, EU.gooseFrig, EU.keyAt.w, EU.keyAt.s, EU.eiffel, EU.rope]) assert.ok(!solid(p), `${p.map} ${p.x},${p.y} is open ground`);
    const w = maps.world, r = EU.lakefront;
    let open = 0;
    for (let y = r.y0; y <= r.y1; y++) for (let x = r.x0; x <= r.x1; x++) if (!w.isSolid(x, y)) open++;
    assert.ok(open >= 4, 'the lakefront has room to walk onto');
  });

  test('the geese never stand in the way: not on a canal bridge or its ends, not in front of a Frigiliana door', () => {
    const g = EU.gooseAms;
    for (const b of CANAL_RING.graph.bridges) {
      for (const [x, y] of [[b.x, b.y], [b.x, b.y - 1], [b.x, b.y + 1]]) assert.ok(!(g.x === x && g.y === y), `goose on bridge ${b.id}`);
    }
    // her walk off stays on open ground
    let x = g.x, y = g.y;
    const D = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };
    for (const s of EU.gooseAmsOff) { x += D[s][0]; y += D[s][1]; assert.ok(!maps.world.isSolid(x, y), `the walk off crosses ${x},${y}`); }
    const f = EU.gooseFrig;
    for (const d of FRIGILIANA_DOORS) assert.ok(!(f.x === d.x && f.y === d.y + 1), `goose on the step of the ${d.id} door`);
  });

  test('decals use drawable kinds; the summit rail leaves RIVAL FATE his way out', () => {
    for (const d of EUROPE.decals) assert.ok(DECAL_ART[d.kind], `${d.id}: kind ${d.kind}`);
    for (const k of Object.keys(EU_ART)) assert.equal(DECAL_ART[k], EU_ART[k], `${k} merged into DECAL_ART`);
    assert.ok(!EUROPE.decals.some((d) => d.map === 'jungfrau' && d.kind === 'rail' && d.x === JUNGFRAU_FATE.x), 'no rail where Fate walks off');
  });

  test('every art kind draws with finite fillRects and never throws', () => {
    let calls = 0;
    const g = { set fillStyle(v) { assert.equal(typeof v, 'string'); }, fillRect(x, y, w, h) { calls++; assert.ok([x, y, w, h].every(Number.isFinite)); } };
    for (const [k, fn] of Object.entries(EU_ART)) for (const t of [0, 1.5, 61.2]) fn(g, 32, 48, t, { x: 2, y: 3, h: 9, m: 47, s: 23, running: k === 'dial' && t > 1 });
    assert.ok(calls > 100);
  });
});

describe('Curio Europe: gates', () => {
  test('nothing shows before its chapter; each opens on time', () => {
    const at = (story, id) => { const s = spotById(id); return !!story.spotAt(s.map, s.x, s.y); };
    const pro = makeStory('prologue').story;
    for (const s of EUROPE.spots) assert.ok(!at(pro, s.id), `${s.id} hidden in the prologue`);
    assert.equal(pro.actors('world').filter((a) => a.id.startsWith('eu_')).length, 0);
    const c3 = makeStory('ch3').story;
    assert.ok(at(c3, 'eu_eiffel') && at(c3, 'eu_cafe_chess'));
    assert.ok(c3.actors('world').some((a) => a.id === 'eu_goose_ams'));
    assert.ok(!c3.actors('frigiliana').some((a) => a.id === 'eu_goose_frig'), 'Frigiliana goose waits for Chapter 4');
    assert.ok(!at(c3, 'eu_lucerne_clock') && !at(c3, 'eu_duomo'));
    const c4 = makeStory('ch4').story;
    assert.ok(at(c4, 'eu_port_pile') && at(c4, 'eu_bunkers'), 'Iberia is open in Chapter 4');
    assert.ok(c4.actors('frigiliana').some((a) => a.id === 'eu_goose_frig'));
    const c7 = makeStory('ch7').story;
    for (const id of ['eu_lucerne_clock', 'eu_summit_clock', 'eu_summit_tally', 'eu_station_clock', 'eu_rope_card']) assert.ok(at(c7, id), `${id} in Chapter 7`);
    assert.ok(!at(c7, 'eu_duomo'), 'the Duomo tally waits until the roof run is over');
    c7.setFlag('c7:roof', true);
    assert.ok(at(c7, 'eu_duomo'));
  });

  test('the pencil line in Lucerne needs the leather case, Chapter 7 and the walk down from the summit', () => {
    const { story } = makeStory('ch7');
    const r = EU.lakefront;
    const trig = () => story.triggerAt('world', r.x0 + 2, r.y0);
    assert.equal(trig(), null);
    story.setFlag('c7:down', true);
    assert.equal(trig(), null, 'not without the case');
    story.setFlag(clueFlag('r96_case'), 2);
    assert.equal(trig()?.id, 'eu_lakefront');
    story.setFlag(clueFlag('r96_lucerne'), 1);
    assert.equal(trig(), null, 'once');
    const early = makeStory('ch6').story;
    early.setFlag(clueFlag('r96_case'), 2);
    assert.equal(early.triggerAt('world', r.x0 + 2, r.y0), null);
  });

  test('clocks: Lucerne runs a minute early either way; the others stand at 9:47 until the summit is wound', () => {
    const { story } = makeStory('ch7');
    const one = (p) => { const ds = decalsAt(story, p.map, p.x, p.y).filter((d) => d.kind === 'dial'); assert.equal(ds.length, 1); return ds[0]; };
    for (const p of [EU.summitClock, EU.stationClock]) assert.deepEqual([one(p).h, one(p).m, !!one(p).running], [9, 47, false]);
    assert.deepEqual([one(EU.lucerneClock).m, !!one(EU.lucerneClock).loop], [46, true]);
    story.setFlag(WOUND, true);
    for (const p of [EU.summitClock, EU.stationClock]) assert.equal(one(p).running, true);
    assert.equal(one(EU.lucerneClock).running, true);
    assert.equal(one(EU.lucerneClock).m, 46);
    // every 9:47 clock in the part has both rows
    const dials = EUROPE.decals.filter((d) => d.kind === 'dial' && d.m === 47);
    for (const d of dials) assert.ok(dials.some((o) => o !== d && o.x === d.x && o.y === d.y && o.map === d.map && !!o.running !== !!d.running), `${d.id} has a pair`);
  });
});

describe('Curio Europe: scenes', () => {
  test('winding the summit clock sets the flag and notes c_summit; leaving it does neither', async () => {
    const s1 = makeStory('ch7');
    s1.ui.answers.push(1);
    await s1.story.spotAt('jungfrau', EU.summitClock.x, EU.summitClock.y).run();
    assert.ok(!s1.story.flag(WOUND));
    assert.ok(!s1.log.includes('note:c_summit'));
    assert.ok(s1.said.includes(CURIO_SCENES.windAsk));
    const s2 = makeStory('ch7');
    s2.ui.answers.push(0);
    await s2.story.spotAt('jungfrau', EU.summitClock.x, EU.summitClock.y).run();
    assert.equal(s2.story.flag(WOUND), true);
    assert.ok(s2.log.includes('note:c_summit'));
    assert.ok(s2.notes.found('c_summit'));
    assert.ok(!s2.said.some((l) => CURIO_SCENES.clocksRun.includes(l)), 'before the duel, the towns wait for the duel');
    // asked again: it is ticking, nothing more is asked
    const before = s2.said.length;
    await s2.story.spotAt('jungfrau', EU.summitClock.x, EU.summitClock.y).run();
    assert.ok(!s2.said.slice(before).includes(CURIO_SCENES.windAsk));
  });

  test('Chapter 7: Fate notices the wound clock before the duel; the clocks run after it; neither without the wind', async () => {
    const run = async (wind) => {
      const s = makeStory('ch7');
      s.state.map = 'jungfrau';
      s.story.setFlag('c7:summit', true);
      if (wind) s.story.setFlag(WOUND, true);
      const r = s.story.dispatch('actor', { id: 'c7_fate' });
      assert.ok(r && typeof r.then === 'function', 'Fate answers');
      await r;
      return s;
    };
    const plain = await run(false);
    assert.ok(plain.log.includes('fight:fate_2027'));
    assert.ok(!plain.said.some((l) => CURIO_SCENES.fateNoticed.includes(l) || CURIO_SCENES.clocksRun.includes(l)));
    const s = await run(true);
    const said = s.said;
    const noticed = said.indexOf(CURIO_SCENES.fateNoticed[0]);
    const runs = said.indexOf(CURIO_SCENES.clocksRun[0]);
    assert.ok(noticed >= 0 && runs > noticed, 'both beats, in order');
    const fightAt = s.log.indexOf('fight:fate_2027'), magnetAt = s.log.indexOf('magnet:jungfraujoch');
    assert.ok(fightAt >= 0 && magnetAt > fightAt);
    assert.ok(s.log.indexOf('camera:3,1') > fightAt && s.log.indexOf('camera:3,1') < magnetAt, 'the camera finds the clock between the win and the magnet');
    assert.ok(s.story.flag('c7:fate'));
    // they play once
    const again = makeStory('ch7');
    again.story.setFlag(WOUND, true);
    await fateNoticed(again.ui, { flag: again.story.flag, setFlag: again.story.setFlag });
    await fateNoticed(again.ui, { flag: again.story.flag, setFlag: again.story.setFlag });
    await clocksRun(again.ui, { flag: again.story.flag, setFlag: again.story.setFlag });
    await clocksRun(again.ui, { flag: again.story.flag, setFlag: again.story.setFlag });
    assert.equal(again.said.filter((l) => l === CURIO_SCENES.fateNoticed[0]).length, 1);
    assert.equal(again.said.filter((l) => l === CURIO_SCENES.clocksRun[0]).length, 1);
    // the ch7 edits are guarded calls, nothing else
    assert.match(CH7, /await fateNoticed\(ui, c\);[^\n]*\n\s+if \(await ui\.fight\('fate_2027'/);
    assert.match(CH7, /await clocksRun\(ui, c\);[^\n]*\n\s+await ui\.magnet\('jungfraujoch'/);
  });

  test('Amsterdam: Carry-On rings the bell once, notes g_bell and waddles off hidden', async () => {
    const s = makeStory('ch3');
    s.state.data.pos = { x: EU.gooseAms.x - 1, y: EU.gooseAms.y };
    assert.ok(decalsAt(s.story, 'world', EU.gooseAms.x, EU.gooseAms.y).some((d) => d.kind === 'bell'));
    await s.story.dispatch('actor', { id: 'eu_goose_ams' });
    assert.equal(s.log.filter((l) => l.startsWith('sound:')).length, 1, 'rung once');
    assert.ok(s.log.includes('note:g_bell'));
    assert.ok(s.log.some((l) => l.startsWith('walk:eu_goose_ams:') && l.endsWith(':true')));
    assert.ok(!s.story.actors('world').some((a) => a.id === 'eu_goose_ams'), 'gone');
    assert.ok(!decalsAt(s.story, 'world', EU.gooseAms.x, EU.gooseAms.y).some((d) => d.kind === 'bell'), 'she took the bell');
  });

  test('Frigiliana: she sets the key down (never under Youssef), looks at it, picks it back up', async () => {
    for (const from of [EU.keyAt.s, EU.keyAt.w]) {
      const s = makeStory('ch4');
      s.state.data.pos = { x: from.x, y: from.y };
      const seen = [];
      s.story.onEvent((type, p) => { if (type === 'flag' && p.k === 'curio:key_down') seen.push(p.v); });
      await s.story.dispatch('actor', { id: 'eu_goose_frig' });
      assert.equal(seen.length, 2);
      const side = seen[0];
      assert.ok(side === 'w' || side === 's');
      assert.ok(!(EU.keyAt[side].x === from.x && EU.keyAt[side].y === from.y), 'the key lands beside Youssef, not under him');
      assert.equal(seen[1], false);
      assert.ok(s.log.includes('note:g_key'));
      // she stays on her step until the nest; after the key, a short line
      assert.ok(s.story.actors('frigiliana').some((a) => a.id === 'eu_goose_frig'));
      await s.story.dispatch('actor', { id: 'eu_goose_frig' });
      assert.ok(s.said.includes(CURIO_EUROPE.keyAgain[0]));
    }
  });

  test('Lucerne: the staged beat stops, looks out over the lake, notes the pencil line', async () => {
    const s = makeStory('ch7');
    s.story.setFlag('c7:down', true);
    s.story.setFlag(clueFlag('r96_case'), 2);
    await s.story.triggerAt('world', EU.lakefront.x0, EU.lakefront.y0).run();
    assert.ok(s.log.includes('emote:!'));
    assert.ok(s.log.includes('note:r96_lucerne'));
    assert.equal(s.log[s.log.length - 1], 'camera:off');
    assert.ok(s.said.includes(CURIO_EUROPE.lucerneSee[0]));
  });

  test('the café chessboard moves on between chapters', async () => {
    const lines = [];
    for (const ch of ['ch3', 'ch5', 'ch7', 'postgame']) {
      const s = makeStory(ch);
      await s.story.spotAt('world', EU.cafeTable.x, EU.cafeTable.y).run();
      lines.push(s.said[0]);
    }
    assert.equal(new Set(lines).size, 4);
  });
});
