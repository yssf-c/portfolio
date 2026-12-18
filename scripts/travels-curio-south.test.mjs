// The curiosity layer's south part: Morocco and New York (js/story/curio/south.js).
// The Cartographer's route ends here (Tangier, Rabat), the stopped clocks start
// here (the arena, the dream), Ace's catwalk tally, and Dee explaining the goose.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import SOUTH, { SOUTH_SPOTS as P, rabatOpen, dreamNY, teaMemory } from '../public/travels/js/story/curio/south.js';
import { CURIOSITY } from '../public/travels/js/story/curiosity.js';
import { CLUES } from '../public/travels/data/story/curiosity.js';
import { CURIO_SOUTH_TEXT as T } from '../public/travels/data/story/curio_south.js';
import { createStory } from '../public/travels/js/game/story.js';
import { CHAPTER_MODULES, FRONTIER } from '../public/travels/js/story/index.js';
import { CHAPTERS } from '../public/travels/data/story/chapters.js';
import { buildWorld } from '../public/travels/js/game/world/index.js';
import { buildMaps } from '../public/travels/js/game/maps/index.js';
import { G } from '../public/travels/js/game/tiles.js';
import { DECAL_ART } from '../public/travels/js/game/pixelart/curio.js';
import { strokeRects } from '../public/travels/js/game/pixelart/curio_south.js';

const world = buildWorld();
const maps = { ...buildMaps(world), world };
const MAIN = CHAPTERS.filter((c) => c.kind !== 'side').map((c) => c.id);
const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

/** A real story standing in `chapter` with these flags (every earlier main chapter complete). */
function storyAt(chapter, flags = {}) {
  const completed = MAIN.slice(0, MAIN.indexOf(chapter));
  const state = { data: { story: { chapter, done: {}, flags: { ...flags }, completed } }, get story() { return this.data.story; }, touch() {} };
  const story = createStory({ state, modules: CHAPTER_MODULES, frontier: FRONTIER, layers: [CURIOSITY] });
  const log = [];
  const ui = new Proxy({}, {
    get: (_, k) => (k === 'then' ? undefined : (...a) => {
      log.push([k, ...a]);
      if (k === 'note') story.setFlag(`cu:${a[0]}`, 1);
      return k === 'ask' ? 0 : undefined;
    }),
  });
  story.setRuntime(ui);
  const said = () => log.filter(([k]) => k === 'say').flatMap(([, l]) => l);
  const notes = () => log.filter(([k]) => k === 'note').map(([, id]) => id);
  return { story, state, log, said, notes };
}
const ctxOf = (s) => ({ story: s.story, state: s.state, flag: s.story.flag, setFlag: s.story.setFlag, ui: s.story.runtime });

/** Tiles reachable on foot from (x, y): not solid, no world entity. */
function reach(map, x, y) {
  const seen = new Set([y * map.w + x]);
  const q = [[x, y]];
  while (q.length) {
    const [cx, cy] = q.pop();
    for (const [dx, dy] of Object.values(DIRS)) {
      const nx = cx + dx, ny = cy + dy, k = ny * map.w + nx;
      if (seen.has(k) || map.isSolid(nx, ny) || map.entityAt(nx, ny)) continue;
      seen.add(k); q.push([nx, ny]);
    }
  }
  return (tx, ty) => seen.has(ty * map.w + tx);
}
const START = {
  world: [256, 198], // Rabat's fly point; Tangier is checked from its own below
  arena: [16, 23],
  catwalk: [1, 4],
};

describe('Curio south: clues', () => {
  test('the part lists the six clues it can award, every one real, every awarded one listed', () => {
    const ids = new Set(CLUES.map((c) => c.id));
    assert.deepEqual([...SOUTH.clues].sort(), ['c_arena', 'c_dream', 'g_dee', 'r96_rabat', 'r96_tangier', 't_catwalk']);
    for (const id of SOUTH.clues) assert.ok(ids.has(id), id);
    const src = readFileSync(new URL('../public/travels/js/story/curio/south.js', import.meta.url), 'utf8');
    for (const [, id] of src.matchAll(/note\(c, '([a-z0-9_]+)'\)/g)) assert.ok(SOUTH.clues.includes(id), `awards unlisted ${id}`);
    for (const id of SOUTH.clues) assert.ok(CURIOSITY.clues.includes(id), `${id} in the merged layer`);
  });

  test('every decal kind it uses is drawable, the new kinds included', () => {
    for (const d of SOUTH.decals) assert.ok(DECAL_ART[d.kind], `${d.id}: ${d.kind}`);
    for (const k of ['strokes', 'wallclock', 'girder']) assert.equal(typeof DECAL_ART[k], 'function', k);
  });
});

describe('Curio south: places', () => {
  test('Tangier keeps a stub of sea wall over the strait; the bridge landing stays open', () => {
    for (let x = 254; x <= 256; x++) assert.equal(world.groundAt(x, 158), G.WALL, `wall at ${x},158`);
    assert.ok(!world.isSolid(257, 158), 'the bridge landing');
    assert.ok(!world.isSolid(257, 157), 'the bridge itself');
  });

  test('every spot is faced from a real tile you can walk to', () => {
    const tangier = reach(world, 257, 162);
    const rabat = reach(world, ...START.world);
    const arena = reach(maps.arena, ...START.arena);
    const catwalk = reach(maps.catwalk, ...START.catwalk);
    const check = (name, at, can) => {
      const m = maps[at.map];
      const [dx, dy] = DIRS[at.from.dir];
      assert.deepEqual([at.from.x + dx, at.from.y + dy], [at.x, at.y], `${name}: facing ${at.from.dir} from its tile hits the spot`);
      assert.ok(!m.isSolid(at.from.x, at.from.y) && !m.entityAt(at.from.x, at.from.y), `${name}: stand tile is walkable`);
      assert.ok(can(at.from.x, at.from.y), `${name}: stand tile is reachable`);
      assert.ok(!m.entityAt(at.x, at.y), `${name}: nothing solid answers before the spot`);
    };
    check('tangier', P.tangierWall, tangier);
    check('rabat rose', P.rabatRose, rabat);
    check('rabat strokes', P.rabatStrokes, rabat);
    check('arena clock', P.arenaClock, arena);
    check('catwalk tally', P.catwalkTally, catwalk);
    // the dream's six clocks: the side walls, each faced from the stands or the floor
    for (const [x, y] of P.dreamClocks) {
      assert.equal(maps.arena.groundAt(x, y), G.INWALL, `dream clock ${x},${y} is on the wall`);
      const fx = x === 0 ? 1 : x - 1;
      assert.ok(arena(fx, y), `dream clock ${x},${y}: ${fx},${y} reachable`);
    }
    // the bench the rose is cut into is the Epilogue's
    assert.equal(world.entityAt(254, 199)?.type, 'rest');
  });

  test('actors stand on open tiles', () => {
    for (const a of SOUTH.actors) {
      assert.ok(!world.isSolid(a.x, a.y) && !world.entityAt(a.x, a.y), `${a.id} at ${a.x},${a.y}`);
    }
  });
});

describe('Curio south: when', () => {
  const spot = (s, map, x, y) => s.story.spotAt(map, x, y)?.id || null;
  const decalAt = (s, map, x, y) => s.story.decals(map).filter((d) => d.x === x && d.y === y).map((d) => d.id);

  test('the Tangier rose: from Chapter 4 on', () => {
    assert.equal(spot(storyAt('ch3'), 'world', 255, 158), null);
    assert.equal(spot(storyAt('ch4'), 'world', 255, 158), 'cs_tangier_wall');
    assert.equal(spot(storyAt('postgame'), 'world', 255, 158), 'cs_tangier_wall');
  });

  test('Rabat: only when Youssef can stand there', () => {
    assert.ok(!rabatOpen(ctxOf(storyAt('ch4'))), 'behind the sandstorm in Chapter 4');
    assert.ok(!rabatOpen(ctxOf(storyAt('ch7'))), 'Chapter 7 before the flight south');
    assert.ok(rabatOpen(ctxOf(storyAt('ch7', { 'c7:larache': true }))), 'Chapter 7, the sky over Rabat clear');
    assert.ok(!rabatOpen(ctxOf(storyAt('epilogue', { 'c7:larache': true }))), 'the Epilogue bench is a held shot');
    assert.ok(rabatOpen(ctxOf(storyAt('postgame', { 'c7:larache': true }))), 'the free roam');
    assert.equal(spot(storyAt('ch7', { 'c7:larache': true }), 'world', 256, 199), 'cs_rabat_strokes');
    // the marks are always drawn: the Epilogue's camera holds on them
    assert.deepEqual(decalAt(storyAt('epilogue'), 'world', 255, 199), ['cd_rabat_rose']);
    assert.deepEqual(decalAt(storyAt('epilogue'), 'world', P.strokesAt.x, P.strokesAt.y), ['cd_rabat_strokes']);
  });

  test('the arena clock: keeps time before the fall, 9:47 after, runs once wound; the dream has its own', () => {
    const { x, y } = P.arenaClock;
    assert.deepEqual(decalAt(storyAt('ch5'), 'arena', x, y), ['cd_arena_live']);
    assert.equal(spot(storyAt('ch5'), 'arena', x, y), null, 'nothing to note while it keeps time');
    const pg = storyAt('postgame', { 'c5:fate': true });
    assert.deepEqual(decalAt(pg, 'arena', x, y), ['cd_arena_stopped']);
    assert.equal(pg.story.decals('arena').find((d) => d.id === 'cd_arena_stopped').kind, 'clock');
    assert.equal(spot(pg, 'arena', x, y), 'cs_arena_clock');
    pg.story.setFlag('curio:clocks_wound', true);
    const run = pg.story.decals('arena').filter((d) => d.x === x && d.y === y);
    assert.deepEqual(run.map((d) => [d.id, d.kind, d.running]), [['cd_arena_running', 'clock', true]]);
    const dream = storyAt('ch6', { 'c5:fate': true, 'c6:dreaming': 'newyork' });
    assert.ok(dreamNY(ctxOf(dream)));
    assert.deepEqual(decalAt(dream, 'arena', x, y), ['cd_dream_33_12']);
    assert.equal(dream.story.decals('arena').filter((d) => d.mode === 'dream').length, 6);
    assert.equal(spot(dream, 'arena', x, y), 'cs_dream_33_12');
    assert.equal(spot(dream, 'arena', 0, 7), 'cs_dream_0_7');
    const awake = storyAt('ch6', { 'c5:fate': true });
    assert.equal(awake.story.decals('arena').filter((d) => d.mode === 'dream').length, 0, 'no dream clocks awake');
  });

  test('the crew waits at the terminal in the free roam only; the cat after Chapter 4', () => {
    const ids = (s) => s.story.actors('world').filter((a) => a.id.startsWith('cu_')).map((a) => a.id).sort();
    assert.deepEqual(ids(storyAt('ch4')), []);
    assert.deepEqual(ids(storyAt('ch5')), ['cu_cat']);
    assert.deepEqual(ids(storyAt('ch7')), ['cu_cat']);
    assert.deepEqual(ids(storyAt('postgame')), ['cu_cat', 'cu_dee', 'cu_lay']);
  });
});

describe('Curio south: scenes', () => {
  const run = async (s, map, x, y) => { await s.story.spotAt(map, x, y).run(); };

  test('Tangier: noted once', async () => {
    const s = storyAt('ch4');
    await run(s, 'world', 255, 158);
    await run(s, 'world', 255, 158);
    assert.deepEqual(s.notes(), ['r96_tangier']);
    assert.deepEqual(s.said().slice(-1), T.tangierAgain);
  });

  test('Rabat: the held beat, the tower, the note; everything put back after', async () => {
    const s = storyAt('postgame', { 'c7:larache': true });
    await run(s, 'world', 255, 199);
    assert.deepEqual(s.notes(), ['r96_rabat']);
    const k = s.log.map(([name, ...a]) => `${name}:${JSON.stringify(a[0] ?? null)}`);
    assert.ok(k.includes('music:"SILENT"') && k.includes('sound:"gust"') && k.includes('letterbox:true'));
    const cam = s.log.filter(([name]) => name === 'camera');
    assert.deepEqual(cam[0].slice(1, 3), [P.tower.x, P.tower.y]);
    assert.deepEqual(cam.at(-1).slice(1), [null], 'the camera comes home');
    assert.ok(k.lastIndexOf('letterbox:false') > k.indexOf('note:"r96_rabat"'));
    assert.equal(k.filter((x) => x.startsWith('music:')).at(-1), 'music:null', 'the music comes back');
    assert.ok(!s.said().includes(T.rabatThirtieth[0]), 'the 30th only means something after Tangier');
    // with Tangier in the notes, one more line; and a second look is short
    const t = storyAt('postgame', { 'c7:larache': true, 'cu:r96_tangier': 2 });
    await run(t, 'world', 256, 199);
    assert.ok(t.said().includes(T.rabatThirtieth[0]));
    const before = t.log.length;
    await run(t, 'world', 256, 199);
    assert.deepEqual(t.log.slice(before).filter(([n]) => n === 'say').flatMap(([, l]) => l), T.rabatAgain);
  });

  test('the arena clock: stopped, or wound before anyone looked', async () => {
    const s = storyAt('postgame', { 'c5:fate': true });
    await run(s, 'arena', 33, 12);
    assert.deepEqual(s.notes(), ['c_arena']);
    assert.deepEqual(s.said(), T.arenaClock);
    const w = storyAt('postgame', { 'c5:fate': true, 'curio:clocks_wound': true });
    await run(w, 'arena', 33, 12);
    assert.deepEqual(w.notes(), ['c_arena']);
    assert.deepEqual(w.said(), T.arenaClockRunning);
  });

  test('the dream clocks tick, and the dream is noted', async () => {
    const s = storyAt('ch6', { 'c5:fate': true, 'c6:dreaming': 'newyork' });
    await run(s, 'arena', 0, 12);
    assert.deepEqual(s.notes(), ['c_dream']);
    assert.equal(s.log.filter(([n, id]) => n === 'sound' && id === 'tick').length, 3);
  });

  test('the catwalk tally', async () => {
    const s = storyAt('ch5', { 'c5:tunnels': true });
    await run(s, 'catwalk', P.catwalkTally.x, P.catwalkTally.y);
    assert.deepEqual(s.notes(), ['t_catwalk']);
  });

  test('Dee explains only once two of the goose\'s finds are in the notes', async () => {
    const dee = SOUTH.actors.find((a) => a.id === 'cu_dee');
    const s = storyAt('postgame', { 'cu:g_cap': 2 });
    await s.story.dispatch('actor', dee);
    assert.deepEqual(s.notes(), []);
    assert.deepEqual(s.said(), T.crewIdle.dee);
    s.story.setFlag('cu:g_bell', 2);
    await s.story.dispatch('actor', SOUTH.actors.find((a) => a.id === 'cu_lay'));
    assert.deepEqual(s.notes(), ['g_dee']);
    assert.ok(s.said().includes(CLUES.find((c) => c.id === 'g_dee').text), 'Dee says the clue');
  });

  test('the unlogged ones: the cat, the slice after New York, Old Friend once', async () => {
    const s = storyAt('postgame', { 'c4:tea': true });
    s.state.data.minigames = { teapour: { plays: 3, wins: 1, best: 30 } };
    await s.story.dispatch('actor', SOUTH.actors.find((a) => a.id === 'cu_cat'));
    assert.deepEqual(s.said(), T.cat);
    await s.story.dispatch('prop', { id: 'c5_slice' });
    assert.ok(s.said().includes(T.slice[0]));
    assert.ok(s.log.some(([n]) => n === 'heal'));
    const r = s.story.dispatch('npc', { id: 'friend_ma' });
    assert.ok(r, 'Old Friend remembers, the first time');
    await r;
    assert.ok(s.said().includes(T.friendTea.few[0]));
    assert.equal(s.story.dispatch('npc', { id: 'friend_ma' }), false, 'then his own lines (and his gift)');
    assert.equal(s.notes().length, 0, 'none of these are written down');
    // Chapter 5 owns the slice while it runs
    const c5 = storyAt('ch5', { 'c5:fly': true });
    await c5.story.dispatch('prop', { id: 'c5_slice' });
    assert.ok(!c5.said().includes(T.slice[0]));
    assert.equal(teaMemory({ data: {} }), 'first');
    assert.equal(teaMemory({ data: { minigames: { teapour: { plays: 6 } } } }), 'many');
  });
});

describe('Curio south: art', () => {
  const rec = () => {
    const calls = [];
    return { calls, g: { set fillStyle(c) { calls.push(['c', c]); }, fillRect: (...a) => calls.push(a), drawImage: () => calls.push(['img']) } };
  };

  test('365 strokes in groups of five, inside the two tiles beside the rose', () => {
    let down = 0, across = 0, maxX = 0, maxY = 0;
    const groups = strokeRects(365, 8, (x, y, w, h, k) => {
      if (k === 'down') down++;
      if (k === 'across') across++;
      maxX = Math.max(maxX, x + w); maxY = Math.max(maxY, y + h);
    });
    assert.equal(groups, 73);
    assert.equal(down, 292);
    assert.equal(across, 73 * 7);
    const d = SOUTH.decals.find((x) => x.id === 'cd_rabat_strokes');
    assert.equal(d.count, 365);
    assert.ok(maxX + (d.ox || 0) <= 64 && maxY + (d.oy || 0) <= 64, 'within 2×2 tiles (64 art px)');
  });

  test('the dream clock ticks without moving; the live clock keeps time and holds short of 9:47', () => {
    const draw = (d, t) => { const r = rec(); DECAL_ART.wallclock(r.g, 0, 0, t, d); return JSON.stringify(r.calls); };
    const dream = { kind: 'wallclock', mode: 'dream', x: 0, y: 0 };
    assert.notEqual(draw(dream, 2.05), draw(dream, 2.5), 'the tick');
    assert.equal(draw(dream, 2.5), draw(dream, 7.5), 'and back where it was');
    const live = { kind: 'wallclock', mode: 'live', from: 21, x: 0, y: 0 };
    assert.notEqual(draw(live, 0), draw(live, 600), 'it keeps time');
    assert.equal(draw(live, 5 * 3600), draw(live, 6 * 3600), 'and holds a breath short of 9:47');
  });

  test('girders and strokes draw without a canvas (Node: the direct path)', () => {
    const r = rec();
    DECAL_ART.girder(r.g, 0, 0, 0, { span: 3, tally: true });
    DECAL_ART.strokes(r.g, 0, 0, 0, { count: 365, cols: 8 });
    assert.ok(r.calls.length > 300);
  });
});
