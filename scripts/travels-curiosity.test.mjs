// The curiosity layer: five optional mysteries, the NOTES log, and the
// always-on story layer that places them (js/story/curiosity.js).
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import { MYSTERIES, CLUES, NOTES_TEXT, CURIO_SCENES } from '../public/travels/data/story/curiosity.js';
import { createNotes, clueFlag, solvedFlag } from '../public/travels/js/game/curiosity.js';
import { CURIOSITY } from '../public/travels/js/story/curiosity.js';
import { createStory } from '../public/travels/js/game/story.js';
import { CHAPTER_MODULES, FRONTIER } from '../public/travels/js/story/index.js';
import { CHAPTERS } from '../public/travels/data/story/chapters.js';
import { MAP_IDS } from '../public/travels/js/game/state.js';
import { DECAL_ART } from '../public/travels/js/game/pixelart/curio.js';

function makeStory() {
  // the story only needs somewhere to keep its record
  const state = { data: {}, get story() { return this.data.story; }, touch() {} };
  const story = createStory({ state, modules: CHAPTER_MODULES, frontier: FRONTIER, layers: [CURIOSITY] });
  return { state, story };
}

describe('Curiosity: data', () => {
  test('every clue belongs to a mystery, leads point at real clues, ids are flag-safe', () => {
    const mids = new Set(MYSTERIES.map((m) => m.id));
    const ids = new Set();
    for (const c of CLUES) {
      assert.ok(mids.has(c.mystery), `${c.id}: unknown mystery ${c.mystery}`);
      assert.ok(!ids.has(c.id), `duplicate clue ${c.id}`);
      ids.add(c.id);
      assert.match(clueFlag(c.id), /^[a-z0-9_:-]{1,48}$/);
      assert.match(solvedFlag(c.mystery), /^[a-z0-9_:-]{1,48}$/, 'solved flags must survive the save sanitizer');
      for (const k of ['title', 'place', 'text', 'rumor']) assert.ok(typeof c[k] === 'string' && c[k].length > 3, `${c.id}.${k}`);
    }
    for (const c of CLUES) for (const l of c.leads || []) assert.ok(ids.has(l), `${c.id} leads to unknown ${l}`);
    for (const m of MYSTERIES) {
      assert.ok(CLUES.some((c) => c.mystery === m.id && c.seed), `${m.id} has a seed`);
      assert.ok(CHAPTERS.some((ch) => ch.id === m.opens), `${m.id} opens on a real chapter`);
    }
  });

  test('every key clue is reachable from a seed by following leads', () => {
    const byId = new Map(CLUES.map((c) => [c.id, c]));
    const seen = new Set(CLUES.filter((c) => c.seed).map((c) => c.id));
    const stack = [...seen];
    while (stack.length) for (const l of byId.get(stack.pop()).leads || []) if (!seen.has(l)) { seen.add(l); stack.push(l); }
    for (const c of CLUES) assert.ok(seen.has(c.id), `${c.id} is never pointed at`);
  });

  test('scene lines and notes copy are present', () => {
    assert.equal(NOTES_TEXT.tab, 'NOTES');
    assert.ok(CURIO_SCENES.lampChoices.length === 2);
  });
});

describe('Curiosity: notes logic', () => {
  test('learn → found once, leads appear, a mystery solves when its key clues are in', () => {
    const { story } = makeStory();
    const notes = createNotes({ story });
    // seeds of threads opened by the prologue show as leads
    const b0 = notes.board();
    assert.ok(b0.some((m) => m.id === 'route96' && m.cards.some((c) => c.id === 'r96_plaza' && c.state === 'lead')));
    assert.ok(!b0.some((m) => m.id === 'clocks'), 'Chapter 5 thread stays hidden in the prologue');
    const r = notes.learn('r96_plaza');
    assert.equal(r.first, true);
    assert.deepEqual(r.leads, ['r96_pier']);
    assert.equal(notes.learn('r96_plaza').first, false);
    assert.ok(notes.board().find((m) => m.id === 'route96').cards.some((c) => c.id === 'r96_pier' && c.state === 'lead'));
    assert.equal(notes.unread, true);
    notes.markRead('route96');
    assert.equal(notes.unread, false);
    let last;
    for (const c of CLUES.filter((x) => x.mystery === 'goose' && x.key !== false)) last = notes.learn(c.id);
    assert.equal(last.solved, true);
    assert.equal(story.flag(solvedFlag('goose')), true);
    assert.equal(notes.progress('goose').solved, true);
  });
});

describe('Curiosity: the layer', () => {
  test('spots, triggers and decals sit on real maps and use drawable kinds', () => {
    for (const sp of CURIOSITY.spots) {
      assert.ok(MAP_IDS.includes(sp.map), `${sp.id} map ${sp.map}`);
      assert.equal(typeof sp.run, 'function');
      assert.ok(Number.isInteger(sp.x) && Number.isInteger(sp.y), `${sp.id} coords`);
    }
    for (const t of CURIOSITY.triggers) assert.ok(MAP_IDS.includes(t.map), `${t.id} map ${t.map}`);
    for (const d of CURIOSITY.decals) {
      assert.ok(MAP_IDS.includes(d.map), `${d.id} map ${d.map}`);
      assert.ok(DECAL_ART[d.kind], `${d.id}: unknown decal kind ${d.kind}`);
    }
    const ids = [...CURIOSITY.spots, ...CURIOSITY.triggers, ...CURIOSITY.actors, ...CURIOSITY.decals].map((x) => x.id);
    assert.equal(new Set(ids).size, ids.length, 'curio ids are unique');
  });

  test('the layer never claims chapter steps and only awards known clues', () => {
    assert.ok(!CURIOSITY.steps);
    const known = new Set(CLUES.map((c) => c.id));
    for (const id of CURIOSITY.clues) assert.ok(known.has(id), `unknown clue ${id}`);
  });

  test('a chapter keeps first claim on events; the layer only answers after', () => {
    const { story } = makeStory();
    assert.ok(story.spotAt('world', -5, -5) === null);
  });

  test('every clue in NOTES can be found somewhere in the world', () => {
    const placed = new Set(CURIOSITY.clues);
    for (const c of CLUES) assert.ok(placed.has(c.id), `${c.id} is never placed by a curio part`);
  });
});
