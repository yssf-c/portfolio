// The five curiosity mysteries can be finished in ANY order (js/story/curio/*).
//
// A clue must never be lost because another one was found first (the nest
// before the blue key, the summit clock wound before the clinic was seen,
// the Chapter 6 dream missed). From a real free-roam save (the
// `ch-postgame` warp), the sweep plays every live curiosity source (spots,
// step-on triggers, story actors, props, buildings, the bed) until nothing
// new turns up, while holding one clue back: any source that would write
// that clue is skipped. Then that clue must still be findable.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import { CURIOSITY } from '../public/travels/js/story/curiosity.js';
import { CLUES, MYSTERIES, CURIO_SCENES } from '../public/travels/data/story/curiosity.js';
import { LAMP_SIGNAL } from '../public/travels/js/story/curio/canada.js';
import { createStory } from '../public/travels/js/game/story.js';
import { createNotes } from '../public/travels/js/game/curiosity.js';
import { CHAPTER_MODULES, FRONTIER } from '../public/travels/js/story/index.js';
import '../public/travels/js/story/warps.js';
import { buildWarpSave } from '../public/travels/js/game/warps.js';
import { buildWorld } from '../public/travels/js/game/world/index.js';
import { buildMaps } from '../public/travels/js/game/maps/index.js';

const world = buildWorld();
const maps = { ...buildMaps(world), world };
const BASE = buildWarpSave('ch-postgame', { world, maps });
const MAP_IDS = Object.keys(maps);

/** A real story on the free-roam save with these story flags; a recording ui. */
function storyWith(flags) {
  const data = JSON.parse(JSON.stringify(BASE));
  data.story.flags = { ...flags };
  data.pos = data.pos || { x: 0, y: 0, map: 'world' };
  const state = { data, get story() { return this.data.story; }, touch() {}, injuryStage: 'none' };
  const story = createStory({ state, modules: CHAPTER_MODULES, frontier: FRONTIER, layers: [CURIOSITY] });
  const noted = [];
  const notes = createNotes({ story });
  let lamp = 0;
  const ui = new Proxy({}, {
    get: (_, k) => (k === 'then' ? undefined : (...a) => {
      if (k === 'note') { noted.push(a[0]); return Promise.resolve(notes.learn(a[0])); } // as main.js ui.note
      // the lamp wants its signal; every other question takes its first answer (WIND IT, yes)
      if (k === 'ask') return a[0] === CURIO_SCENES.lampAsk ? LAMP_SIGNAL[lamp++ % LAMP_SIGNAL.length] : 0;
      return undefined;
    }),
  });
  story.setRuntime(ui);
  return { story, state, noted };
}
const ctxOf = (s) => ({ story: s.story, state: s.state, flag: s.story.flag, setFlag: s.story.setFlag, ui: s.story.runtime });

/** Every live curiosity source right now, each as { key, run(s) } (s: a storyWith()). */
function sources(s) {
  const c = ctxOf(s);
  const out = [];
  for (const sp of CURIOSITY.spots) if (!sp.when || sp.when(c)) out.push({ key: `spot:${sp.id}`, run: (t) => sp.run(ctxOf(t)) });
  for (const tr of CURIOSITY.triggers) {
    if (tr.once && s.story.flag(`trigger:${tr.id}`)) continue;
    if (!tr.when || tr.when(c)) out.push({ key: `trigger:${tr.id}`, run: (t) => tr.run(ctxOf(t)) });
  }
  for (const id of MAP_IDS) {
    const m = maps[id];
    for (const a of s.story.actors(id)) out.push({ key: `actor:${a.id}`, run: (t) => t.story.dispatch('actor', a) });
    for (const p of m.props || []) out.push({ key: `prop:${id}:${p.id}`, run: (t) => t.story.dispatch('prop', p) });
    for (const b of m.buildings || []) if (b.action) out.push({ key: `building:${id}:${b.action}:${b.x},${b.y}`, run: (t) => t.story.dispatch('building', b) });
    for (const r of m.restStops || []) out.push({ key: `rest:${id}:${r.id}`, run: (t) => t.story.dispatch('rest', r) });
  }
  return out;
}

/** What a source would write in NOTES if it ran now (a throwaway copy of the story). */
async function wouldNote(flags, src) {
  const t = storyWith(flags);
  try { await src.run(t); } catch { /* a chapter scene that needs the real runtime: it notes nothing */ }
  return t.noted;
}

/** Play everything live until nothing changes, never writing `held`. → the story */
async function sweep(held) {
  const s = storyWith(BASE.story.flags);
  for (let round = 0; round < 12; round++) {
    const before = JSON.stringify(s.state.data.story.flags);
    for (const src of sources(s)) {
      const flags = s.state.data.story.flags;
      if (held && (await wouldNote(flags, src)).includes(held)) continue;
      try { await src.run(s); } catch { /* as above */ }
    }
    if (JSON.stringify(s.state.data.story.flags) === before) break;
  }
  return s;
}

describe('Curiosity: any order', () => {
  test('a full sweep of the free roam finds every clue and solves all five mysteries', async () => {
    const s = await sweep(null);
    const missing = CLUES.filter((c) => !s.story.flag(`cu:${c.id}`)).map((c) => c.id);
    assert.deepEqual(missing, [], `never found: ${missing.join(', ')}`);
    for (const m of MYSTERIES) assert.ok(s.story.flag(`cu-solved:${m.id}`), `${m.id} solved`);
  });

  for (const clue of CLUES) {
    test(`${clue.id} can still be found after everything else`, async () => {
      const s = await sweep(clue.id);
      assert.ok(!s.story.flag(`cu:${clue.id}`), 'held back');
      let found = false;
      for (const src of sources(s)) {
        if ((await wouldNote(s.state.data.story.flags, src)).includes(clue.id)) { found = true; break; }
      }
      assert.ok(found, `${clue.id} is locked out once the rest is found`);
    });
  }
});

describe('Polish: the dream comes back, the summit clears the HUD, walks not snaps', () => {
  test('the bed at home brings the arena dream back once, only after Chapter 6 and only with the arena clock known', async () => {
    const { dreamReturns } = await import('../public/travels/js/story/curio/south.js');
    const bed = maps.house.restStops.find((r) => r.kind === 'bed');
    assert.ok(bed, 'the house has its bed');
    const s = storyWith({ ...BASE.story.flags });
    const c = ctxOf(s);
    assert.ok(!dreamReturns(c, bed), 'not before the arena clock is known');
    s.story.setFlag('cu:c_arena', 1);
    assert.ok(dreamReturns(c, bed));
    assert.ok(!dreamReturns(c, { kind: 'inn' }), 'only the bed');
    await s.story.dispatch('rest', bed);
    assert.deepEqual(s.noted, ['c_dream']);
    assert.equal(s.story.dispatch('rest', bed), false, 'once: then the bed is a bed again');
  });

  test('Jungfraujoch has sky headroom above row 0 and the renderer lets the camera use it', async () => {
    const { readFileSync } = await import('node:fs');
    assert.ok(maps.jungfrau.headroom >= 4, 'row 0 (rail, clock, tally) clears the phone HUD and its NEXT line');
    assert.match(maps.jungfrau.voidColor, /^#[0-9a-f]{6}$/i);
    const r = readFileSync(new URL('../public/travels/js/game/renderer.js', import.meta.url), 'utf8');
    assert.match(r, /Math\.max\(-\(world\.headroom \|\| 0\) \* TILE,/);
    assert.match(r, /world\.voidColor \|\|/);
  });

  test('scenes walk Youssef where they used to slide or dip him', async () => {
    const { readFileSync } = await import('node:fs');
    const src = (f) => readFileSync(new URL(`../public/travels/js/${f}`, import.meta.url), 'utf8');
    const seat = src('main.js').match(/async seatArena\(seats, aisle\) \{[\s\S]*?\n {4}\},/)[0];
    assert.ok(seat.indexOf('engine.guideTo(aisle.x, aisle.y') >= 0 && seat.indexOf('engine.guideTo') < seat.indexOf('engine.glideSteps'), 'to the aisle on foot first, then into the seats');
    assert.match(src('main.js'), /const ok = await engine\.guideTo\(x, y[\s\S]{0,120}return ok;/, 'ui.guide says whether he got there');
    assert.match(src('story/ch6.js'), /if \(!\(await ui\.guide\?\.\(b\.x, b\.y\)\)\) await ui\.place\?\.\(b\.x, b\.y\);/, 'the town line: a step back, a dip only if blocked');
    assert.match(src('story/ch7.js'), /const walked = here \? await ui\.guide\?\.\(F\.x, F\.y \+ 2\) : false;/);
  });
});
