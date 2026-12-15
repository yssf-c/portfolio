// DIRECTION-C: Chapter 6, Chapter 7, the Epilogue and the postgame's first
// beat, staged like film scenes (js/story/direct.js). These tests read the
// order of the beats through a logging runtime: time passes under black (the
// move always between a fade and an unfade), people walk in rather than pop
// in, the bars always leave and the camera always comes home.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createStory } from '../public/travels/js/game/story.js';
import { CHAPTER_MODULES, FRONTIER } from '../public/travels/js/story/index.js';
import { CURIOSITY } from '../public/travels/js/story/curiosity.js';
import { framed, night, hold, dirTo } from '../public/travels/js/story/direct.js';
import { CH6_SPOTS } from '../public/travels/js/story/ch6.js';
import { EP_SPOTS } from '../public/travels/js/story/epilogue.js';
import { CH6_TEXT as T6 } from '../public/travels/data/story/ch6.js';
import { CH7_TEXT as T7 } from '../public/travels/data/story/ch7.js';
import { EPILOGUE_TEXT as TE } from '../public/travels/data/story/epilogue.js';
import { JUNGFRAU_FATE } from '../public/travels/js/game/maps/continental.js';
import { NEWYORK_DREAM } from '../public/travels/js/game/dreams.js';
import postgame from '../public/travels/js/story/postgame.js';

const src = (p) => readFileSync(new URL(`../public/travels/${p}`, import.meta.url), 'utf8');

function makeStory(chapter, flags = {}, { map = 'world', pos = { x: 0, y: 0 } } = {}) {
  const state = {
    map, injuryStage: 'boot', learnedMoveIds: [],
    data: { pos: { ...pos } }, get story() { return this.data.story; }, touch() {},
    has: () => false, bagCount: () => 0,
  };
  const story = createStory({ state, modules: CHAPTER_MODULES, frontier: FRONTIER, layers: [CURIOSITY] });
  story.jumpTo(chapter);
  story.setFlag('story:begun', true);
  for (const [k, v] of Object.entries(flags)) story.setFlag(k, v);
  const log = [];
  const said = [];
  let bars = false;
  const ui = {
    async say(lines) { for (const l of [].concat(lines)) { said.push(String(l)); log.push(`say:${l}`); } },
    async ask(line) { said.push(String(line)); log.push(`ask:${line}`); return 0; },
    async walk(id, steps, o) { log.push(`walk:${id}:${steps.join('-')}${o?.hide ? ':hide' : ''}`); },
    face(id, dir) { log.push(`face:${id}:${dir}`); },
    async emote(k) { log.push(`emote:${k}`); },
    async wait() {},
    sound(id) { log.push(`sound:${id}`); },
    async pan(x, y) { log.push(`pan:${x},${y}`); },
    async panBack() { log.push('pan:back'); },
    async camera(x) { if (x == null) log.push('pan:back'); },
    async fade() { log.push('fade'); }, async unfade() { log.push('unfade'); },
    letterbox(on) { bars = !!on; log.push(`bars:${bars}`); },
    get bars() { return bars; },
    async goto(m, x, y, dir) { state.map = m; state.data.pos = { x, y, dir }; log.push(`goto:${m}:${x},${y}`); },
    async place(x, y) { state.data.pos = { x, y }; log.push(`place:${x},${y}`); },
    async card(c) { log.push(`card:${c?.name}`); },
    refresh() { log.push('refresh'); }, heal() {}, respawn() {}, quiet() {}, music(k) { log.push(`music:${k}`); },
    atmosphere() {}, decor(o) { log.push(`decor:${JSON.stringify(o)}`); }, dream() {}, pace() {},
    async fight(id) { log.push(`fight:${id}`); return 'won'; },
    async magnet(id) { log.push(`magnet:${id}`); },
    async drive() { log.push('drive'); }, async flight(t) { log.push(`flight:${t}`); },
    async run() { return { won: true }; }, async bridges() { return { won: true }; },
    async minigame(id) { log.push(`minigame:${id}`); return { won: true }; },
    async cinema(on) { log.push(`cinema:${on}`); }, async credits() { log.push('credits'); },
    async finalCard(t) { log.push(`finalCard:${t}`); },
    async photo(id) { log.push(`photo:${id}`); }, async banner(id) { log.push(`banner:${id}`); },
    grant() {}, learn() {}, items() {}, comeback() {}, bootOff() { state.injuryStage = 'recovered'; log.push('boot:off'); },
    toast(...a) { log.push(`toast:${a.join(' ')}`); },
  };
  story.setRuntime(ui);
  return { state, story, ui, log, said };
}
const at = (log, entry) => log.indexOf(entry);
const actor = (s, map, id) => s.story.actors(map).find((a) => a.id === id);

describe('direct.js: the bars always leave, the camera always comes home, the black always lifts', () => {
  test('framed() and night() clean up even when the beat throws', async () => {
    const s = makeStory('ch6');
    await assert.rejects(framed(s.ui, async () => { throw new Error('mid-beat'); }));
    assert.equal(s.ui.bars, false);
    assert.ok(s.log.includes('pan:back'));
    s.log.length = 0;
    await assert.rejects(night(s.ui, async () => { throw new Error('in the dark'); }));
    assert.deepEqual(s.log.filter((l) => l === 'fade' || l === 'unfade'), ['fade', 'unfade']);
    await hold({}, 100); // a runtime without wait is fine
    assert.equal(dirTo({ x: 0, y: 0 }, { x: 3, y: 1 }), 'right');
    assert.equal(dirTo({ x: 0, y: 0 }, { x: 0, y: -2 }), 'up');
  });
});

describe('Chapter 6: time passes under black; Ace walks in; the dreams fade in and are cut off', () => {
  test('going to bed: the move to the bedside happens between the fade and the unfade (never an iris on the same spot)', async () => {
    const s = makeStory('ch6', { 'c6:start': true, 'c6:day': 0, 'c6:home': true, 'c6:eve': true, 'c6:fridge0': true }, { map: 'house', pos: { x: 2, y: 3 } });
    await s.story.dispatch('rest', { map: 'house', id: 'ottawa' });
    const fade = at(s.log, 'fade'), go = s.log.findIndex((l) => l.startsWith('goto:house')), unfade = at(s.log, 'unfade');
    assert.ok(fade >= 0 && fade < go && go < unfade, s.log.join(' | '));
    assert.ok(at(s.log, `say:${T6.sixDays[0]}`) > go && at(s.log, `say:${T6.sixDays[0]}`) < unfade, '"Six days." is read on the black');
    assert.ok(at(s.log, 'card:SIX DAYS LATER') > unfade, 'the card on the morning light');
  });

  test('Week 2: the knock, Ace outside the door, one step in onto the mat; then across to the table', async () => {
    const s = makeStory('ch6', { 'c6:start': true, 'c6:day': 2 }, { map: 'house', pos: { x: 2, y: 3 } });
    assert.equal(actor(s, 'house', 'c6_ace'), undefined, 'nobody at the door before the knock');
    await s.story.resume();
    const P = CH6_SPOTS;
    assert.ok(s.log.filter((l) => l === 'sound:bump').length >= 2, 'two raps');
    assert.ok(at(s.log, `say:${T6.w2wake[1]}`) < at(s.log, 'walk:c6_ace:up'));
    const ace = actor(s, 'house', 'c6_ace');
    assert.deepEqual([ace.x, ace.y], [P.acePorch.x, P.acePorch.y], 'he stands where his step ended');
    s.state.data.pos = { x: P.acePorch.x, y: P.acePorch.y - 1 };
    await s.story.dispatch('actor', ace);
    assert.ok(s.log.some((l) => /^walk:c6_ace:up-left-left-left-up$/.test(l)), 'he crosses the room to the table');
    const table = actor(s, 'house', 'c6_ace_table');
    assert.deepEqual([table.x, table.y], [P.aceTable.x, P.aceTable.y]);
    assert.ok(s.said.includes(T6.acePorch[0]) && s.said.includes(T6.ace[0]) && s.said.includes(T6.aceBoard[0]));
  });

  test('Dream 5: Youssef reaches Fate, they face each other in silence, and the wake cuts in before a word', async () => {
    const s = makeStory('ch6', { 'c6:start': true, 'c6:day': 8, 'c6:eve': true, 'c6:dreaming': 'newyork', 'c6:ball': true, 'c6:dreams': 15 }, { map: 'arena', pos: { x: 9, y: 12 } });
    const trig = s.story.triggerAt('arena', NEWYORK_DREAM.near.x0, NEWYORK_DREAM.fate.y);
    assert.ok(trig, 'the near trigger');
    await trig.run();
    const near = s.log.findIndex((l) => l.startsWith(`pan:${NEWYORK_DREAM.fate.x + 1}`));
    const fade = s.log.indexOf('fade', near);
    assert.ok(near >= 0 && fade > near);
    assert.ok(!s.log.slice(near, fade).some((l) => l.startsWith('say:')), 'nobody speaks');
    assert.ok(at(s.log, `say:${T6.dreams.newyork.wake[0]}`) > at(s.log, 'unfade'), 'the wake line in the bedroom');
    assert.equal(s.state.map, 'house');
    assert.equal(s.story.flag('c6:dreaming'), false);
  });

  test('the counter: the yellowed pass is on the counter for its lines and struck after', async () => {
    const s = makeStory('ch6', { 'c6:start': true, 'c6:day': 9, 'c6:sami': true }, { pos: { x: 145, y: 77 } });
    await s.story.dispatch('actor', actor(s, 'world', 'c6_agent'));
    const on = s.log.findIndex((l) => l.startsWith('decor:{"pass":{'));
    assert.ok(on >= 0 && on < at(s.log, `say:${T6.yellowed[0]}`));
    assert.ok(s.log.lastIndexOf('decor:{"pass":null}') > at(s.log, `say:${T6.reissued[0]}`));
    assert.ok(s.story.flag('trip:2027'));
  });
});

describe('Chapter 7: the summit exchange is one held frame; Fate walks off while the line is read', () => {
  test('after the win: the question, the hood comes down between its two lines, the walk-off, then the magnet', async () => {
    const F = JUNGFRAU_FATE;
    const s = makeStory('ch7', { 'c7:start': true, 'c7:platform': true, 'c7:paris': true, 'c7:summit': true }, { map: 'jungfrau', pos: { x: F.x, y: F.y + 1 } });
    await s.story.dispatch('actor', actor(s, 'jungfrau', 'c7_fate'));
    const L = (l) => at(s.log, `say:${l}`);
    assert.ok(at(s.log, 'fight:fate_2027') < at(s.log, `ask:${T7.yearLate}`));
    assert.ok(L(T7.hood[0]) < L(T7.hood[1]));
    assert.ok(s.log.some((l) => l === 'walk:c7_fate_hood:up-up:hide'));
    assert.ok(at(s.log, 'walk:c7_fate_hood:up-up:hide') < L(T7.gone[0]), 'the walk starts as the line is read');
    assert.ok(L(T7.gone[1]) < at(s.log, 'magnet:jungfraujoch'));
    assert.ok(s.story.flag('c7:fate'));
    // the bars are off before the magnet card
    assert.ok(s.log.lastIndexOf('bars:false') < at(s.log, 'magnet:jungfraujoch'));
  });

  test('the platform: Carry-On waddles over before Item 47 changes hands', async () => {
    const s = makeStory('ch7', { 'c7:start': true }, { pos: { x: 147, y: 78 } });
    await s.story.dispatch('actor', actor(s, 'world', 'c7_dee'));
    const w = s.log.findIndex((l) => l.startsWith('walk:c7_goose:'));
    assert.ok(w >= 0 && w < at(s.log, `say:${T7.platform[3]}`));
    assert.ok(s.story.flag('lens_cap_returned') && s.log.includes('flight:paris'));
  });
});

describe('The Epilogue: the bench is one shot; the friends come in off the mat; the final card is read on black', () => {
  test('the bench: tower, then the bench, Standby walks up, three lines, she sits, then black before the credits', async () => {
    const s = makeStory('epilogue', {}, { pos: { x: 260, y: 195 } });
    await s.story.resume();
    const P = EP_SPOTS;
    assert.ok(at(s.log, `pan:${P.tower.x},${P.tower.y}`) < at(s.log, `pan:${P.benchView.x},${P.benchView.y}`));
    assert.ok(at(s.log, 'walk:ep_standby:up-up') < at(s.log, `say:${TE.late}`));
    assert.ok(at(s.log, `say:${TE.kept}`) < at(s.log, 'walk:ep_standby:up'));
    assert.ok(at(s.log, 'fade') < at(s.log, 'credits'), 'the credits come up out of the black');
    assert.ok(at(s.log, 'goto:house:5,6') > at(s.log, 'credits') && at(s.log, 'goto:house:5,6') < at(s.log, 'cinema:false'));
  });

  test('the knock: two by two off the doormat, each standing where its walk ends', async () => {
    const s = makeStory('epilogue', { 'ep:start': true, 'ep:bench': true, 'ep:credits': true, 'ep:fridge': true }, { map: 'house', pos: { x: 10, y: 3 } });
    const P = EP_SPOTS;
    let seen = null;
    s.ui.refresh = () => {
      if (!seen && s.story.flag('ep:door')) seen = actor(s, 'house', 'ep_crew');
      s.log.push('refresh');
    };
    await s.story.dispatch('door', { to: { map: 'world' } });
    assert.deepEqual([seen.x, seen.y], [P.matL.x, P.matL.y], 'the crew starts on the mat');
    assert.ok(s.log.includes('walk:ep_crew:left-up') && s.log.includes('walk:ep_lab:up-up-left'));
    assert.ok(s.log.includes('walk:ep_ace_home:up') && s.log.includes('walk:ep_prof_home:right-right-up'));
    // the walks end on the standing spots
    const end = (from, steps) => steps.reduce((p, d) => ({ x: p.x + (d === 'right') - (d === 'left'), y: p.y + (d === 'down') - (d === 'up') }), from);
    assert.deepEqual(end(P.matL, ['left', 'up']), { x: P.crew.x, y: P.crew.y });
    assert.deepEqual(end(P.matR, ['up', 'up', 'left']), { x: P.lab.x, y: P.lab.y });
    assert.deepEqual(end(P.matR, ['up']), { x: P.ace.x, y: P.ace.y });
    assert.deepEqual(end(P.matL, ['right', 'right', 'up']), { x: P.prof.x, y: P.prof.y });
    assert.ok(s.story.flag('ep:knock') && s.state.map === 'world');
    assert.ok(s.said.includes(TE.magnet));
  });

  test('the last shot: the fade comes before the final card and lifts after free roam is set', async () => {
    const s = makeStory('epilogue', { 'ep:start': true, 'ep:bench': true, 'ep:credits': true, 'ep:fridge': true, 'ep:door': true, 'ep:knock': true, 'ep:ball': true });
    await s.story.dispatch('prop', { id: 'hoop' });
    assert.ok(at(s.log, 'fade') < at(s.log, `finalCard:${TE.finalCard}`) && at(s.log, `finalCard:${TE.finalCard}`) < at(s.log, 'unfade'));
    assert.ok(s.story.flag('ep:done'));
  });

  test('the postgame opens on a held look over the house, then one notice', async () => {
    const s = makeStory('postgame');
    await postgame.onStart({ story: s.story, ui: s.ui, state: s.state, flag: s.story.flag, setFlag: s.story.setFlag });
    assert.ok(at(s.log, 'bars:true') < at(s.log, 'pan:back') && at(s.log, 'pan:back') < at(s.log, 'bars:false'));
    assert.ok(s.log.findIndex((l) => l.startsWith('toast:')) > at(s.log, 'bars:false'));
    assert.ok(s.story.flag('pg:notice'));
  });
});

test('the staged chapters keep their text in data/story and use the shared staging helpers', () => {
  for (const f of ['js/story/ch6.js', 'js/story/ch7.js', 'js/story/epilogue.js', 'js/story/postgame.js']) {
    assert.match(src(f), /from '\.\/direct\.js'/, f);
  }
  const d = src('js/story/direct.js');
  assert.doesNotMatch(d, /requestAnimationFrame|new Set\(/);
});
