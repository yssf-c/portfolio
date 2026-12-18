// Phase 2 minigames: pure logic of whiteboard, seawall, bakery, wax, sets,
// redtape and edgewalk, plus the frame's attempt rules and the text table.
// Every module is imported directly: none may touch the DOM at import time.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { typeMultiplier } from '../public/travels/js/game/battle.js';
import * as TEXTS from '../public/travels/data/story/minigames.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'travels');
const src = (p) => readFileSync(join(ROOT, p), 'utf8');

const frame = await import('../public/travels/js/minigames/frame.js');
const whiteboard = await import('../public/travels/js/minigames/whiteboard.js');
const seawall = await import('../public/travels/js/minigames/seawall.js');
const bakery = await import('../public/travels/js/minigames/bakery.js');
const wax = await import('../public/travels/js/minigames/wax.js');
const sets = await import('../public/travels/js/minigames/sets.js');
const redtape = await import('../public/travels/js/minigames/redtape.js');
const edgewalk = await import('../public/travels/js/minigames/edgewalk.js');

const MODULES = { whiteboard, seawall, bakery, wax, sets, redtape, edgewalk };
const SEEDS = Array.from({ length: 40 }, (_, i) => i + 1);

// ── contract ──
test('every minigame exports meta / TEXT / run / solve with the agreed ids', () => {
  for (const [id, m] of Object.entries(MODULES)) {
    assert.equal(m.meta.id, id);
    assert.equal(typeof m.run, 'function', `${id}.run`);
    assert.equal(typeof m.solve, 'function', `${id}.solve`);
    for (const k of ['title', 'instructions', 'hint']) assert.ok(m.TEXT[k], `${id}.TEXT.${k}`);
    assert.equal(m.TEXT.id, id);
  }
  assert.equal(seawall.meta.dpad, true);
  assert.equal(wax.meta.dpad, true);
});

test('solve() of every minigame wins', () => {
  for (const [id, m] of Object.entries(MODULES)) {
    const r = m.solve({ seed: 7 });
    assert.equal(r.won, true, `${id}.solve()`);
  }
});

test('player-facing text never names a keyboard key', () => {
  const banned = /\b(space ?bar|space|shift|enter|escape|esc|arrow keys?|wasd|ctrl|tab key)\b/i;
  const walk = (v, path) => {
    if (typeof v === 'string') assert.ok(!banned.test(v), `${path}: "${v}"`);
    else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) walk(x, `${path}.${k}`);
  };
  for (const [name, t] of Object.entries(TEXTS)) walk(t, name);
});

test('minigame modules keep the DOM inside run() and never start their own rAF loop', () => {
  for (const id of Object.keys(MODULES)) {
    const s = src(`js/minigames/${id}.js`);
    assert.ok(!/requestAnimationFrame/.test(s), `${id} uses requestAnimationFrame`);
    assert.ok(/ctx\.attempts\.fail\(\)/.test(s), `${id} never calls attempts.fail()`);
    assert.ok(/ctx\.attempts\.succeed\(\)/.test(s), `${id} never calls attempts.succeed()`);
  }
});

// ── frame ──
test('createAttempts: hint after 2 fails, skip after 3, reset clears', () => {
  const a = frame.createAttempts();
  assert.equal(frame.HINT_AFTER, 2);
  assert.equal(frame.SKIP_AFTER, 3);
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
});

test('frame exposes directional input', () => {
  assert.deepEqual(frame.DIRS, ['up', 'down', 'left', 'right']);
  assert.equal(frame.DIR_KEYS.ArrowLeft, 'left');
  assert.equal(frame.DIR_KEYS.KeyD, 'right');
  const s = src('js/minigames/frame.js');
  for (const k of ['onDir:', 'onDirRelease:', 'dir(d)', 'meta?.dpad']) assert.ok(s.includes(k), k);
});

// ── whiteboard ──
test('whiteboard: the board chart matches battle.js', () => {
  for (const tri of whiteboard.TRIANGLES) {
    for (let i = 0; i < 3; i++) {
      const a = tri[i], b = tri[(i + 1) % 3];
      assert.equal(whiteboard.beats(a), b);
      assert.ok(typeMultiplier(a, b) > 1, `${a} > ${b}`);
      assert.ok(typeMultiplier(b, a) < 1, `${b} < ${a}`);
    }
  }
  assert.deepEqual(whiteboard.TRIANGLES.map((t) => t.join('>')), ['WAVE>GRIT>GEAR', 'SPEED>GRAPH>DELAY']);
  assert.ok(typeMultiplier('SOUL', 'WAVE') >= 1, 'SOUL never resisted');
});

test('whiteboard: six questions, one right card each, wrong answers re-queue', () => {
  for (const seed of SEEDS) {
    const qs = whiteboard.makeQuestions(seed);
    assert.equal(qs.length, 6);
    assert.deepEqual(new Set(qs.map((q) => q.attacker)), new Set(whiteboard.BOARD_TYPES));
    for (const q of qs) {
      assert.equal(q.choices.length, 3);
      assert.equal(new Set(q.choices).size, 3);
      assert.equal(q.choices.filter((c) => typeMultiplier(q.attacker, c) > 1).length, 1);
      assert.ok(!q.choices.includes(q.attacker));
      assert.ok(whiteboard.checkAnswer(q, q.answer));
    }
  }
  const b = whiteboard.createBoard(3);
  const q0 = whiteboard.currentQuestion(b);
  const wrong = q0.choices.find((c) => c !== q0.answer);
  assert.equal(whiteboard.answer(b, wrong).correct, false);
  assert.equal(b.queue.length, 6);
  assert.equal(b.queue.at(-1), q0);
  let guard = 20;
  while (!b.done && guard--) whiteboard.answer(b, whiteboard.currentQuestion(b).answer);
  assert.equal(b.done, true);
  assert.equal(b.drawn.size, 6);
  assert.equal(b.wrong, 1);
});

test('whiteboard: protected Lab Mate lines are verbatim', () => {
  const L = TEXTS.WHITEBOARD_TEXT.lines;
  assert.equal(TEXTS.WHITEBOARD_TEXT.speaker, 'LAB MATE');
  assert.equal(L.intro, 'Combat here is just two triangles. Six types, zero guesswork.');
  assert.equal(L.tri1, 'Wave wears down Grit. Grit outlasts Gear. Gear freezes Wave.');
  assert.equal(L.tri2, 'Speed blitzes Graph. Graph re-routes Delay. Delay stalls Speed.');
  assert.equal(L.outro, "It's a planar graph with two faces. You'll like it.");
  assert.match(L.soul, /SOUL/);
});

// ── seawall ──
test('seawall: deterministic for a seed', () => {
  const run = (seed) => {
    const sim = seawall.createSeawall(seed);
    const input = { left: false, right: false };
    for (let i = 0; i < 1500; i++) {
      input.left = i % 97 === 0; input.right = i % 61 === 0;
      seawall.step(sim, 16, input);
    }
    return JSON.stringify(sim);
  };
  assert.equal(run(5), run(5));
  assert.notEqual(JSON.stringify(seawall.makeCourse(5)), JSON.stringify(seawall.makeCourse(6)));
});

test('seawall: every course has three joggers and a free lane per row', () => {
  for (const seed of SEEDS) {
    const c = seawall.makeCourse(seed);
    assert.equal(c.filter((o) => o.kind === 'jogger').length, 3);
    const rows = new Map();
    for (const o of c) rows.set(o.row, [...(rows.get(o.row) || []), o]);
    for (const row of rows.values()) assert.ok(row.length < seawall.LANES, 'a row blocks every lane');
  }
});

test('seawall: the careful runner beats sunset on every seed, passing all three joggers', () => {
  for (const seed of SEEDS) {
    const sim = seawall.playSeawall(seed);
    assert.equal(sim.won, true, `seed ${seed}`);
    assert.equal(sim.passed, 3);
    assert.ok(sim.finishMs >= 20000 && sim.finishMs <= 90000);
  }
});

test('seawall: running blind down one lane mostly loses', () => {
  const wins = SEEDS.filter((s) => seawall.playSeawall(s, () => null).won).length;
  assert.ok(wins < SEEDS.length / 3, `${wins} blind wins`);
});

// ── bakery ──
test('bakery: every puzzle has exactly one solution and it is the hidden answer', () => {
  for (const seed of SEEDS) {
    const p = bakery.makePuzzle(seed);
    assert.equal(new Set(p.bakeries).size, 3);
    assert.equal(p.clues.length, 3);
    assert.equal(p.clues.filter((c) => c.kind === 'above').length, 2);
    assert.equal(p.clues.filter((c) => c.kind === 'herring').length, 1);
    const sols = bakery.solutions(p);
    assert.equal(sols.length, 1, `seed ${seed}`);
    assert.deepEqual(sols[0], p.answer);
    assert.equal(bakery.checkRanking(p, p.answer).ok, true);
    for (const c of p.clues) assert.ok(!/\{\w+\}/.test(bakery.clueText(p, c)));
  }
});

test('bakery: wrong rankings are rejected and the Judge names the swapped pair', () => {
  const p = bakery.makePuzzle(11);
  const [a, b, c] = p.answer;
  const r = bakery.checkRanking(p, [b, a, c]);
  assert.equal(r.ok, false);
  assert.deepEqual(r.mistake, { ahead: b, behind: a });
  const words = TEXTS.BAKERY_TEXT.numbers;
  assert.equal(bakery.judgeLine(r.mistake), `Wrong! Put bakery ${words[b]} ahead of ${words[a]}? The argument continues.`);
  assert.equal(bakery.judgeLine(null), 'Wrong! Put bakery two ahead of three? The argument continues.');
  assert.equal(bakery.checkRanking(p, [0, 0, 1]).ok, false);
  assert.equal(bakery.checkRanking(p, [0, 1]).ok, false);
  let wrongs = 0;
  for (const perm of [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]]) if (!bakery.checkRanking(p, perm).ok) wrongs++;
  assert.equal(wrongs, 5);
});

test('bakery: protected lines', () => {
  const T = TEXTS.BAKERY_TEXT;
  assert.equal(T.right, 'Base crumb firm, custard level, dark glaze crisp. Correct.');
  assert.equal(T.sign, 'NANAIMO TASTING TRAIL - Three bakeries. Three clues. Rank them cleanly.');
  assert.equal(T.hint, 'Treat it as a total order on 3 nodes. Two inequalities fix the chain.');
  assert.equal(T.hintSpeaker, 'LAB MATE (TEXT)');
});

// ── wax ──
test('wax: even clockwise or counter-clockwise circles coat the deck with no blobs', () => {
  for (const ring of [wax.RING, wax.RING.slice().reverse()]) {
    const w = wax.createWax();
    let t = 0;
    for (let k = 0; !w.done && k < 300; k++) { wax.waxStep(w, ring[k % 4], t); t += 380; }
    assert.equal(w.won, true);
    assert.equal(w.blobs, 0);
    assert.ok(t >= 15000 && t <= 40000, `${t} ms`);
  }
});

test('wax: fast, slow, reversed, skipped and uneven strokes blob', () => {
  const play = (dirs, gaps) => {
    const w = wax.createWax();
    let t = 0;
    return dirs.map((d, i) => { t += gaps[i] ?? 350; return wax.waxStep(w, d, t); });
  };
  assert.deepEqual(play(['up', 'right'], [0, 80]), ['start', 'fast']);
  assert.deepEqual(play(['up', 'right'], [0, 1200]), ['start', 'slow']);
  assert.deepEqual(play(['up', 'right'], [0, 2000]), ['start', 'rest']);
  assert.deepEqual(play(['up', 'right', 'down', 'right'], [0, 350, 350, 350]), ['start', 'smooth', 'smooth', 'reverse']);
  assert.deepEqual(play(['up', 'down'], [0, 350]), ['start', 'skip']);
  assert.deepEqual(play(['up', 'right', 'down', 'left'], [0, 200, 200, 700]), ['start', 'smooth', 'smooth', 'uneven']);
  // too many blobs ends the try
  const w = wax.createWax({ maxBlobs: 2 });
  let t = 0;
  for (let i = 0; i < 4; i++) { wax.waxStep(w, 'up', t); t += 350; }
  assert.equal(w.lost, true);
  assert.equal(w.won, false);
  assert.equal(wax.quadrant(5, 1), 'right');
  assert.equal(wax.quadrant(-1, -5), 'up');
});

// ── sets ──
test('sets: schedule is pure; waves come in threes then a lull', () => {
  const o = {};
  assert.deepEqual(sets.waveAt(12345, 3, o), sets.waveAt(12345, 3, {}));
  for (const seed of [1, 2, 9]) {
    for (let k = 0; k < 5; k++) {
      const b = [0, 1, 2].map((i) => sets.breakTime(k, i, seed));
      assert.equal(sets.waveAt(b[1] + 10, seed).phase, 'impact');
      assert.equal(sets.waveAt(b[1] + 10, seed).i, 1);
      assert.equal(sets.waveAt(b[0] - 100, seed).phase, 'approach');
      const lullT = b[2] + sets.IMPACT_MS + 100;
      assert.equal(sets.isLull(lullT, seed), true);
      assert.equal(sets.isLull(b[1], seed), false);
      // the gap inside a set is too short to cross the zone, the lull is long enough
      assert.ok(b[1] - b[0] < (sets.SANDBAR - 1) * sets.STEP_MS);
      const lull = sets.breakTime(k + 1, 0, seed) - (b[2] + sets.IMPACT_MS);
      assert.ok(lull > (sets.SANDBAR - 1) * sets.STEP_MS + 1000, `lull ${lull}`);
    }
  }
});

test('sets: waiting for the lull wins clean; rushing gets knocked back', () => {
  for (const seed of SEEDS) {
    const sim = sets.playSets(seed);
    assert.equal(sim.won, true);
    assert.equal(sim.knocks, 0);
  }
  const rush = sets.playSets(4, () => true);
  assert.ok(rush.knocks >= 1);
  const a = sets.playSets(8, () => true), b = sets.playSets(8, () => true);
  assert.deepEqual(a, b);
  assert.equal(TEXTS.SETS_TEXT.win, 'You actually waited for the lull. Respect.');
});

// ── redtape ──
const G = (n, edges, source = 0, sink = n - 1) => ({ nodes: Array.from({ length: n }, (_, i) => ({ id: String(i), x: i * 10, y: 0 })), edges, source, sink });

test('redtape: min-cut is correct on hand-made graphs', () => {
  assert.equal(redtape.minCutSize(G(2, [[0, 1]])), 1);
  assert.equal(redtape.minCutSize(G(2, [[0, 1], [0, 1], [0, 1]])), 3);
  assert.equal(redtape.minCutSize(G(4, [[0, 1], [0, 2], [1, 3], [2, 3]])), 2);
  assert.equal(redtape.minCutSize(G(4, [[0, 1], [1, 2], [2, 3], [0, 2]])), 1);
  assert.equal(redtape.minCutSize(G(3, [[0, 1]])), 0); // already disconnected
  const k4 = G(4, [[0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [2, 3]]);
  assert.equal(redtape.minCutSize(k4), 3);
  assert.equal(redtape.minCutSize(G(3, [[0, 1, 5], [1, 2, 2]])), 2); // capacities
  const diamond = G(4, [[0, 1], [0, 2], [1, 3], [2, 3]]);
  assert.equal(redtape.separates(diamond, [0, 1]), true);
  assert.equal(redtape.separates(diamond, [0, 3]), true);
  assert.equal(redtape.separates(diamond, [0, 2]), false);
  assert.equal(redtape.isMinCut(diamond, [2, 3]), true);
  assert.equal(redtape.isMinCut(diamond, [0, 1, 2]), false);
});

test('redtape: round 1 has a single bottleneck, round 2 a unique cut of two', () => {
  const [r1, r2] = redtape.ROUNDS;
  assert.equal(redtape.minCutSize(r1), 1);
  assert.equal(redtape.allMinCuts(r1).length, 1);
  assert.equal(redtape.minCutSize(r2), 2);
  assert.equal(redtape.allMinCuts(r2).length, 1);
  assert.ok(r2.nodes.length > r1.nodes.length);
  const [cut] = redtape.allMinCuts(r1);
  assert.equal(redtape.judgeCut(r1, cut), 'win');
  const other = [0];
  assert.equal(redtape.judgeCut(r1, other), 'spent');
  assert.equal(redtape.judgeCut(r2, [0]), 'open');
  assert.equal(redtape.judgeCut(r2, [0, 1, 2]), 'over'); // all three crowd tapes: separates, but 3 > 2
  const e = r1.edges[cut[0]];
  const a = r1.nodes[e[0]], b = r1.nodes[e[1]];
  assert.equal(redtape.nearestEdge(r1, (a.x + b.x) / 2, (a.y + b.y) / 2), cut[0]);
  assert.equal(redtape.nearestEdge(r1, 0, 0, 2), -1);
  const T = TEXTS.REDTAPE_TEXT;
  assert.equal(T.lines.intro, 'Hey! Look at how they wrapped the red tape around the terminal.');
  assert.equal(T.lines.teach, "It's a flow network. Find the bottleneck edge - snip there and it all drops.");
  assert.equal(T.hint, 'Look for the single narrow tape joining the two halves. Cut that edge.');
});

// ── edgewalk ──
test('edgewalk: deterministic; solve() beats par, careless never-brace does not', () => {
  assert.deepEqual(edgewalk.playEdgewalk(3), edgewalk.playEdgewalk(3));
  for (const seed of SEEDS) {
    const good = edgewalk.solve({ seed });
    assert.equal(good.won, true, `seed ${seed}`);
    assert.ok(good.finishMs < edgewalk.PAR_MS);
    const careless = edgewalk.playEdgewalk(seed, edgewalk.carelessPolicy);
    assert.equal(careless.won, false, `careless won seed ${seed}`);
    assert.ok(careless.wobbles > 0);
    // a human reacting in a quarter second still makes it
    assert.equal(edgewalk.playEdgewalk(seed, edgewalk.reactPolicy(250)).won, true);
  }
  assert.equal(edgewalk.PAR_MS, 35000);
  assert.equal(edgewalk.solve({ seed: 1, parMs: 15000 }).won, false);
  assert.equal(edgewalk.clock(35000), '0:35.0');
  assert.equal(TEXTS.EDGEWALK_TEXT.lose, 'Still got the record! Shake out the knees and run it back.');
});

test('edgewalk: gusts are telegraphed before they blow', () => {
  const g = edgewalk.makeGusts(2);
  assert.ok(g.length > 10);
  for (const t of g.slice(0, 10)) {
    assert.equal(edgewalk.gustPhase(g, t - edgewalk.WARN_MS / 2), 'warn');
    assert.equal(edgewalk.gustPhase(g, t + 10), 'gust');
  }
  assert.equal(edgewalk.gustPhase(g, 0), 'calm');
});
