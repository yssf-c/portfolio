// Direction A: the Prologue, Chapter 1, Delayed and the EdgeWalk dare are
// staged like film scenes (js/story/stagecraft.js). These tests run every
// re-staged beat against a recording runtime and check the contract a
// director cares about: the bars always lift, the camera always comes home,
// nobody walks through Youssef, nothing modal opens behind the bars, the
// lines are the same lines (from data/story) in the same order, the same
// flags get set, and replays stay one line long.
import test, { describe } from "node:test";
import assert from "node:assert/strict";
import { directed, route, toward, youAt } from "../public/travels/js/story/stagecraft.js";
import prologue from "../public/travels/js/story/prologue.js";
import ch1, { CH1_SPOTS, fireWalks, FIRE_FACE } from "../public/travels/js/story/ch1.js";
import int1, { INT1_SPOTS } from "../public/travels/js/story/int1.js";
import toronto, { RING_ACE } from "../public/travels/js/story/side_toronto.js";
import { PROLOGUE_TEXT } from "../public/travels/data/story/prologue.js";
import { CH1_TEXT } from "../public/travels/data/story/ch1.js";
import { INT1_TEXT } from "../public/travels/data/story/int1.js";
import { TORONTO_TEXT } from "../public/travels/data/story/side_toronto.js";

const MOVES = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };
const MODAL = ["fight", "minigame", "flight", "goto", "photo", "stamp", "magnet"];

/** Every string in a text table (and the SIGN: form the scripts build from it). */
function linesOf(...tables) {
  const out = new Set();
  const walk = (v) => {
    if (typeof v === "string") { out.add(v); out.add(`SIGN: ${v}`); } else if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === "object") Object.values(v).forEach(walk);
  };
  tables.forEach(walk);
  return out;
}
const KNOWN = linesOf(PROLOGUE_TEXT, CH1_TEXT, INT1_TEXT, TORONTO_TEXT);

/** A recording runtime + story context. `starts` are where walked actors stand. */
function rig({ chapter, flags = {}, pos = { x: 0, y: 0 }, answers = [], starts = {}, map = "world" } = {}) {
  const f = { ...flags };
  const log = [];
  const said = [];
  const walked = {}; // id → tiles visited
  const at = { ...starts };
  let bars = false;
  let panned = false;
  const problems = [];
  const st = { data: { pos: { ...pos, map } }, map, snappedPhotosSet: new Set(), hasVisitedTown: () => true };
  const ui = new Proxy({
    say: async (l) => { for (const s of [].concat(l)) said.push(String(s)); },
    ask: async (l) => { said.push(String(l)); return answers.length ? answers.shift() : 0; },
    letterbox: (on) => { bars = !!on; log.push(`bars:${bars}`); },
    pan: async (x, y) => { panned = true; log.push(`pan:${x},${y}`); },
    panBack: async () => { panned = false; log.push("pan:back"); },
    walk: async (id, steps) => {
      let p = at[id] ? { ...at[id] } : null;
      for (const d of steps) {
        if (!p) break;
        p = { x: p.x + MOVES[d][0], y: p.y + MOVES[d][1] };
        (walked[id] ||= []).push(p);
      }
      if (p) at[id] = p;
      log.push(`walk:${id}:${steps.length}`);
    },
    screen: async (l) => { for (const s of [].concat(l)) said.push(String(s)); log.push("screen"); },
    fight: async () => "won",
    minigame: async () => ({ won: true }),
    hurt: () => 0,
    passiveName: () => "",
  }, {
    get(t, k) {
      if (k in t) {
        if (!MODAL.includes(k)) return t[k];
        return (...a) => { if (bars) problems.push(`${k} behind the bars`); if (panned) problems.push(`${k} with the camera away`); log.push(k); return t[k](...a); };
      }
      if (k === "then") return undefined;
      return (...a) => {
        if (MODAL.includes(k)) {
          if (bars) problems.push(`${k} behind the bars`);
          if (panned) problems.push(`${k} with the camera away`);
        }
        log.push(String(k));
        if (k === "sound" && a[0]) log.push(String(a[0]));
        if (k === "flight" || k === "goto") st.data.pos = { x: a[1] ?? 0, y: a[2] ?? 0 };
        return Promise.resolve();
      };
    },
  });
  const story = { currentId: chapter, poll: () => null, isComplete: () => true };
  const c = { ui, story, state: st, flag: (k) => f[k], setFlag: (k, v = true) => { f[k] = v; } };
  return { c, ui, f, log, said, walked, at, problems, get bars() { return bars; }, get panned() { return panned; } };
}

/** The scene ended clean: bars up, camera home, nothing modal behind the bars, only known lines. */
function clean(r, label) {
  assert.deepEqual(r.problems, [], `${label}: ${r.problems.join("; ")}`);
  assert.equal(r.bars, false, `${label}: the bars lift at the end`);
  assert.equal(r.panned, false, `${label}: the camera comes home`);
  for (const l of r.said) assert.ok(KNOWN.has(l), `${label}: "${l}" is a data/story line`);
}
const inOrder = (said, lines, label) => {
  let i = 0;
  for (const l of said) if (l === lines[i]) i++;
  assert.equal(i, lines.length, `${label}: every line, in order (stopped at "${lines[i]}")`);
};
const never = (tiles = [], tile, label) => {
  for (const t of tiles) assert.ok(!(t.x === tile.x && t.y === tile.y), `${label}: steps onto ${tile.x},${tile.y}`);
};

describe("stagecraft", () => {
  test("route keeps off the avoid tiles, trying x-first then y-first, else null", () => {
    assert.deepEqual(route({ x: 0, y: 0 }, [{ x: 2, y: 1 }]), ["right", "right", "down"]);
    assert.deepEqual(route({ x: 0, y: 0 }, [{ x: 2, y: 1 }], [{ x: 1, y: 0 }]), ["down", "right", "right"]);
    assert.equal(route({ x: 0, y: 0 }, [{ x: 2, y: 0 }], [{ x: 1, y: 0 }]), null);
    assert.deepEqual(route({ x: 3, y: 3 }, [{ x: 3, y: 3 }]), []);
    assert.equal(toward({ x: 5, y: 5 }, { x: 5, y: 2 }), "up");
    assert.equal(toward({ x: 5, y: 5 }, { x: 9, y: 6 }), "right");
    assert.deepEqual(youAt({ state: { data: { pos: { x: 4, y: 7 } } } }), { x: 4, y: 7 });
    assert.equal(youAt({ state: {} }), null);
  });

  test("directed: bars in, and out again with the camera home even when a beat throws", async () => {
    const r = rig();
    await assert.rejects(directed(r.ui, async (cam) => { await cam.to(3, 3); throw new Error("beat"); }));
    assert.equal(r.bars, false);
    assert.equal(r.panned, false);
    const q = rig();
    await directed(q.ui, async (cam) => { await cam.home(); cam.bars(false); });
    assert.ok(!q.log.includes("pan:back"), "no glide home when the camera never left");
    assert.equal(q.log.filter((l) => l === "bars:false").length, 1, "lifted once, not twice");
  });
});

describe("Prologue", () => {
  const PRO = (extra = []) => Object.fromEntries(["p:fridge", "p:item:runners", "p:item:camera", "p:item:chess", "p:list", "p:outside", "p:parliament", ...extra].map((k) => [k, true]));
  const T = PROLOGUE_TEXT;

  test("the wake beat and the Hill", async () => {
    const r = rig({ chapter: "prologue" });
    await prologue.onStart(r.c);
    clean(r, "onStart");
    assert.ok(r.log.includes("banner"), "the title card first");
    inOrder(r.said, T.wake, "wake");
    const h = rig({ chapter: "prologue", pos: { x: 139, y: 68 } });
    await prologue.triggers.find((t) => t.id === "p_parliament").run(h.c);
    clean(h, "parliament");
    assert.ok(h.log.some((l) => l.startsWith("pan:139,64")), "the camera looks up at the Peace Tower first");
    inOrder(h.said, T.parliament, "parliament");
  });

  test("Atlas: the yellowed corner gets its quiet beat, then the camera finds Lab Mate", async () => {
    const r = rig({ chapter: "prologue", flags: PRO(), pos: { x: 138, y: 71 }, answers: [2] });
    await prologue.hooks.npc(r.c, { id: "prof" });
    clean(r, "atlas");
    assert.equal(r.f["p:atlas"], true);
    assert.equal(r.f.travel_style, "table");
    inOrder(r.said, [...T.atlas, T.styleAsk, ...T.style.table, ...T.atlasLab], "atlas");
    const corner = r.log.indexOf("wait", r.log.indexOf("bars:true"));
    assert.ok(corner > 0, "a held beat before the boarding pass");
    // a second talk is one line, no bars
    const again = rig({ chapter: "prologue", flags: PRO(["p:atlas"]) });
    await prologue.hooks.npc(again.c, { id: "prof" });
    assert.deepEqual(again.said, T.atlasAfter);
    assert.ok(!again.log.includes("bars:true"));
  });

  test("Lab Mate: after the proof, the camera goes to find Tower Ace on the plaza", async () => {
    const r = rig({ chapter: "prologue", flags: PRO(["p:atlas"]), pos: { x: 136, y: 75 } });
    await prologue.hooks.npc(r.c, { id: "graph_colleague" });
    clean(r, "lab");
    assert.ok(r.f["p:lab"] && r.f["p:whiteboard"]);
    const fight = r.log.indexOf("fight");
    assert.ok(r.log.findIndex((l, i) => i > fight && l === "pan:141,71.5") > 0, "a look at Ace after the win");
  });

  for (const pos of [{ x: 141, y: 72 }, { x: 140, y: 71 }, { x: 142, y: 71 }, { x: 141, y: 70 }]) {
    test(`Tower Ace on the plaza (Youssef at ${pos.x},${pos.y}): into the duel and out, then off the plaza round him`, async () => {
      const r = rig({ chapter: "prologue", flags: PRO(["p:atlas", "p:whiteboard", "p:lab"]), pos, starts: { ace: { x: 141, y: 71 } } });
      await prologue.hooks.actor(r.c, { id: "ace" });
      clean(r, "ace");
      assert.equal(r.f["p:ace"], true);
      assert.equal(r.f["ace:prologue"], "won");
      inOrder(r.said, [...T.ace, ...T.aceHeal, ...T.aceAfter], "ace");
      assert.ok(r.log.indexOf("heal") > r.log.indexOf("fight"), "Atlas heals after the duel");
      never(r.walked.ace, pos, "Ace's exit");
      assert.ok(r.at.ace.y >= 76, "Ace walks out of frame");
    });
  }

  const TERMINAL_TILES = [];
  for (let x = 143; x <= 149; x++) for (const y of [77, 78]) if (!(x === 144 && y === 77) && !(x === 145 && y === 77) && !(x <= 144 && y === 78) && !(x === 146 && y === 78)) TERMINAL_TILES.push({ x, y });
  test("the terminal: the goose takes Item 47, they leave for Gate 4 round Youssef, the board flips in silence", async () => {
    for (const pos of TERMINAL_TILES) {
      const r = rig({ chapter: "prologue", flags: PRO(["p:atlas", "p:lab", "p:ace"]), pos, answers: [1],
        starts: { dee: { x: 144, y: 77 }, lay: { x: 145, y: 77 }, goose: { x: 146, y: 78 } } });
      await prologue.triggers.find((t) => t.id === "p_terminal").run(r.c);
      clean(r, `terminal at ${pos.x},${pos.y}`);
      assert.ok(r.f["p:goose"] && r.f.lens_cap_taken, "the same flags");
      inOrder(r.said, [...T.terminal, T.boardAsk, ...T.boardWait], `terminal at ${pos.x},${pos.y}`);
      for (const id of ["dee", "lay", "goose"]) never(r.walked[id], pos, `${id} at ${pos.x},${pos.y}`);
      assert.ok((r.walked.goose || []).length > 0, "the goose walks off");
      const flip = r.log.lastIndexOf("bump");
      const gone = r.log.map((l, i) => (l.startsWith("walk:") ? i : -1)).reduce((a, b) => Math.max(a, b), -1);
      assert.ok(flip > gone, "the board flips after they leave");
      assert.ok(r.log.lastIndexOf("music", flip) > gone, "the music drops out for the flip");
    }
  });

  test("the terminal on a second visit is just the question (the flight is outside the bars)", async () => {
    const r = rig({ chapter: "prologue", flags: PRO(["p:atlas", "p:lab", "p:ace", "p:goose"]), answers: [0] });
    await prologue.hooks.building(r.c, { action: "terminal" });
    clean(r, "terminal again");
    assert.ok(!r.log.includes("bars:true"));
    assert.ok(r.log.includes("flight") && r.f["p:board"]);
  });
});

describe("Chapter 1", () => {
  const T = CH1_TEXT;
  const P = CH1_SPOTS;

  test("Carousel 2: the crew, then the camera on the carousel; after the audit the goose leaves on camera", async () => {
    const r = rig({ chapter: "ch1", pos: { x: 54, y: 48 }, starts: { dee: P.carousel.dee, lay: P.carousel.lay, goose: P.carousel.goose } });
    await ch1.hooks.actor(r.c, { id: "dee" });
    clean(r, "audit");
    assert.ok(r.f["c1:arrived"] && r.f["c1:audit"] && r.f.lens_cap_missing);
    inOrder(r.said, [...T.arrive, ...T.auditWon.slice(2)], "audit");
    const again = rig({ chapter: "ch1", flags: { "c1:arrived": true }, answers: [1] });
    await ch1.hooks.actor(again.c, { id: "dee" });
    assert.deepEqual(again.said, [T.auditAgain], "a second visit is the question only");
  });

  test("Bar Judge: the trail, a breath of silence, the duel, the stamp", async () => {
    const r = rig({ chapter: "ch1", pos: { x: 29, y: 44 } });
    await ch1.hooks.actor(r.c, { id: "bar_judge" });
    clean(r, "judge");
    assert.ok(r.f["c1:trail"] && r.f["c1:judge"]);
    inOrder(r.said, [`SIGN: ${T.trailSign}`, ...T.judgeIntro, ...T.judgeRight, ...T.stomach], "judge");
    const fight = r.log.indexOf("fight");
    assert.ok(r.log.lastIndexOf("music", fight) > r.log.indexOf("minigame"), "the music drops out before the Keeper duel");
  });

  test("Cathedral Grove: the fog first, a look up, then the raccoon", async () => {
    const r = rig({ chapter: "ch1", pos: { x: 21, y: 80 } });
    await ch1.triggers.find((t) => t.id === "c1_grove").run(r.c);
    clean(r, "grove");
    assert.ok(r.f["c1:grove"]);
    assert.ok(r.log.indexOf("atmosphere") < r.log.indexOf("wait"), "the fog rolls in before the first line");
    inOrder(r.said, [`SIGN: ${T.groveSign}`, ...T.grove, ...T.raccoon], "grove");
  });

  test("Locals: the nod at the lookout; the plunge splashes before its line; the paddle out shows the bar first", async () => {
    const r = rig({ chapter: "ch1", flags: { "c1:board1": true, "c1:board2": true, "c1:board3": true }, pos: { x: 9, y: 79 } });
    await ch1.hooks.actor(r.c, { id: "local1" });
    clean(r, "local1");
    assert.ok(r.f["c1:wax"]);
    assert.ok(r.log.some((l) => l.startsWith("pan:7,81")), "the camera finds Local 2");
    const p = rig({ chapter: "ch1", flags: { "c1:wax": true, "c1:sets": true }, pos: { x: 8, y: 83 }, answers: [0, 0] });
    await ch1.hooks.actor(p.c, { id: "local3" });
    clean(p, "plunge");
    assert.ok(p.f["c1:plunge"]);
    assert.ok(p.log.indexOf("hurt") < p.log.indexOf("shake") && p.log.indexOf("shake") >= 0, "the splash, then the shake");
    assert.ok(p.said.indexOf(T.splash[0]) > -1);
    assert.ok(p.log.indexOf("pan:4,80") < p.log.indexOf("goto"), "the sandbar is shown before the cut");
    assert.deepEqual(p.c.state.data.pos, { x: 4, y: 80 }, "out on the sandbar");
  });

  test("the Tide Warden: quiet before the duel; after it she wades in and the crew goes to the fire before anyone is swapped", async () => {
    const me = { x: 4, y: 80 };
    const r = rig({ chapter: "ch1", flags: { "c1:plunge": true }, pos: me, answers: [0], starts: { warden: P.sandbar.warden, crew_cox: P.crewCox } });
    await ch1.hooks.actor(r.c, { id: "warden" });
    clean(r, "warden");
    assert.ok(r.f["c1:warden"]);
    inOrder(r.said, [...T.warden, T.wardenAsk, ...T.wardenWon, ...T.bonfireCall], "warden");
    assert.deepEqual(r.at.warden, P.wardenBeach, "the Warden ends where her beach post is");
    assert.deepEqual(r.at.crew_cox, P.fire.crew, "the crew ends at its fire post");
    never(r.walked.warden, me, "the Warden's wade");
    never(r.walked.crew_cox, P.flames, "the crew");
    const refresh = r.log.indexOf("refresh");
    assert.ok(refresh > r.log.lastIndexOf("walk:warden:" + r.walked.warden.length), "the swap happens after the walk");
    assert.ok(r.log.indexOf("stamp") > -1 && r.log.indexOf("goto") > refresh);
    // paddling back is outside the bars
    const back = rig({ chapter: "ch1", flags: { "c1:plunge": true }, pos: me, answers: [1] });
    await ch1.hooks.actor(back.c, { id: "warden" });
    clean(back, "warden back");
    assert.ok(back.log.includes("goto") && !back.f["c1:warden"]);
  });

  test("the bonfire: everyone in a ring round the fire, facing it", () => {
    const seats = Object.entries(P.fire);
    const key = (t) => `${t.x},${t.y}`;
    assert.equal(new Set(seats.map(([, t]) => key(t))).size, seats.length, "one seat each");
    for (const [id, t] of seats) {
      const d = Math.hypot(t.x - P.flames.x, t.y - P.flames.y);
      assert.ok(d >= 1 && d <= 2, `${id} sits by the fire (${d})`);
      // facing the fire: the step it faces brings it no further from the flames
      const [dx, dy] = MOVES[FIRE_FACE[id]];
      assert.ok(Math.hypot(t.x + dx - P.flames.x, t.y + dy - P.flames.y) < d, `${id} faces the fire`);
    }
    // all round it, not lined up: seats on both sides and above and below the flames
    assert.ok(seats.some(([, t]) => t.x < P.flames.x) && seats.some(([, t]) => t.x > P.flames.x));
    assert.ok(seats.some(([, t]) => t.y < P.flames.y) && seats.some(([, t]) => t.y > P.flames.y));
    const cols = {};
    for (const [, t] of seats) cols[t.x] = (cols[t.x] || 0) + 1;
    assert.ok(Math.max(...Object.values(cols)) <= 2, "never three in one column");
    // Youssef's seat is the camera spot, so the photo needs no walk
    assert.deepEqual(P.fire.you, { x: 7, y: 85 });
    // the actors at the fire face it too
    for (const [id, seat] of [["crew_fire", "crew"], ["warden_fire", "warden"], ["local1_fire", "l1"], ["local2_fire", "l2"], ["local3_fire", "l3"]]) {
      const a = ch1.actors.find((x) => x.id === id);
      assert.deepEqual({ x: a.x, y: a.y }, P.fire[seat], id);
      assert.equal(a.dir, FIRE_FACE[seat], `${id} faces the fire`);
    }
  });

  test("the bonfire: night falls, Youssef takes his seat, the Locals and the Warden walk up to theirs, nobody through the fire, a prop or Youssef", async () => {
    const MOVES2 = MOVES;
    const blocked = [P.flames, { x: 10, y: 84 }, { x: 6, y: 87 }, { x: 7, y: 81 }];
    const check = (me) => {
      for (const w of fireWalks(me)) {
        let p = { ...w.from };
        for (const d of w.steps) {
          p = { x: p.x + MOVES2[d][0], y: p.y + MOVES2[d][1] };
          for (const b of blocked) assert.ok(!(p.x === b.x && p.y === b.y), `${w.id} walks through ${b.x},${b.y}`);
          assert.ok(!(p.x === me.x && p.y === me.y), `${w.id} walks through Youssef at ${me.x},${me.y}`);
        }
        assert.deepEqual(p, w.to, `${w.id} reaches its seat`);
      }
    };
    check(P.fire.you);
    // and from wherever he stands if the runtime cannot walk him (no ui.guide)
    for (let x = 5; x <= 10; x++) {
      for (const y of [83, 84]) {
        if (Object.values(P.fire).some((t) => t.x === x && t.y === y) || [P.flames, { x: 10, y: 84 }].some((t) => t.x === x && t.y === y)) continue;
        check({ x, y });
      }
    }
    const me = { x: 6, y: 83 };
    const r = rig({ chapter: "ch1", flags: { "c1:warden": true }, pos: me, answers: [0],
      starts: { local1: P.locals.l1, local2: P.locals.l2, local3: P.locals.l3, warden_beach: P.wardenBeach } });
    await ch1.triggers.find((t) => t.id === "c1_bonfire").run(r.c);
    clean(r, "bonfire");
    const guide = r.log.indexOf("guide");
    assert.ok(guide > -1 && guide < r.log.findIndex((l) => l.startsWith("walk:")), "Youssef sits down before the others walk up");
    for (const id of ["local1", "local2", "local3", "warden_beach"]) never(r.walked[id], P.fire.you, id);
    for (const [id, seat] of [["local1", "l1"], ["local2", "l2"], ["local3", "l3"], ["warden_beach", "warden"]]) assert.deepEqual(r.at[id], P.fire[seat], `${id} seated`);
    assert.ok(r.f["c1:fire_locals"] && r.f["c1:bonfire"] && r.f["c1:home"]);
    inOrder(r.said, [...T.bonfire, ...T.locals, ...T.wardenFire, ...T.camera, T.homeAsk, ...T.flyHome], "bonfire");
    assert.ok(r.log.indexOf("atmosphere") < r.log.indexOf("pan:8,84.5"), "night first, then the camera on the fire");
    assert.ok(r.log.indexOf("refresh") > r.log.indexOf("walk:warden_beach:" + r.walked.warden_beach.length), "seated after they arrive");
  });

  test("the Warden on the beach is the same Keeper (her line, never a second duel)", async () => {
    const r = rig({ chapter: "ch1", flags: { "c1:warden": true } });
    await ch1.hooks.actor(r.c, { id: "warden_beach" });
    assert.deepEqual(r.said, T.wardenAfter);
    const post = ch1.actors.find((a) => a.id === "warden_beach");
    const c = (f) => ({ story: { currentId: "ch1" }, flag: (k) => !!f[k] });
    assert.ok(post.when(c({ "c1:warden": true })) && !post.when(c({ "c1:warden": true, "c1:fire_locals": true })) && !post.when(c({})));
  });
});

describe("Delayed", () => {
  const T = INT1_TEXT;
  const M = INT1_SPOTS.market;

  test("home: a beat in the still air, the camera drifts to the fridge, the fridge opens outside the bars", async () => {
    const r = rig({ chapter: "int1", map: "house", pos: { x: 5, y: 6 } });
    r.c.state.map = "house";
    await int1.onStart(r.c);
    assert.deepEqual(r.problems.filter((p) => !p.startsWith("fridge")), []);
    assert.equal(r.bars, false);
    assert.equal(r.panned, false, "the camera comes home after the fridge");
    assert.ok(r.f["i:fridge"]);
    inOrder(r.said, [...T.home, ...T.fridge], "home");
    assert.ok(r.log.indexOf("fridge") > r.log.lastIndexOf("bars:false"), "the fridge after the bars lift");
  });

  test("ByWard Market: they face you, the flyer, then they jog for the terminal round you and the camera follows", async () => {
    for (let x = 141; x <= 148; x++) {
      for (let y = 80; y <= 82; y++) {
        const me = { x, y };
        if ([M.goose].some((t) => t.x === x && t.y === y)) continue;
        const r = rig({ chapter: "int1", flags: { "i:fridge": true }, pos: me, starts: { i_dee: M.dee, i_lay: M.lay, i_goose: M.goose } });
        await int1.triggers.find((t) => t.id === "i_market").run(r.c);
        clean(r, `market at ${x},${y}`);
        assert.ok(r.f["i:market"]);
        for (const id of ["i_dee", "i_lay", "i_goose"]) never(r.walked[id], me, `${id} at ${x},${y}`);
        inOrder(r.said, [...T.market, ...T.flyer, ...T.marketGone], "market");
      }
    }
  });

  test("the terminal: doors, a push in on the screen, Lt. Final Call, silence on Atlas, then the tape", async () => {
    const r = rig({ chapter: "int1", flags: { "i:fridge": true, "i:market": true }, pos: { x: 146, y: 78 } });
    await int1.triggers.find((t) => t.id === "i_terminal").run(r.c);
    clean(r, "terminal");
    assert.ok(r.f["i:terminal"] && r.f["i:tape"]);
    inOrder(r.said, [...T.terminal, ...T.screenOn, ...T.screen, ...T.still, ...T.atlas, ...T.lab, ...T.minCut, ...T.fly], "terminal");
    const screen = r.log.indexOf("screen");
    assert.ok(r.log.indexOf("pan:145,74") < screen, "the push in lands before the face");
    assert.ok(r.log.indexOf("music", screen) > screen && r.log.indexOf("music", screen) < r.log.indexOf("minigame"), "the music drops out for Atlas's stillness");
    assert.ok(r.log.lastIndexOf("horn") > r.log.indexOf("minigame"), "the crew honks outside");
    const again = rig({ chapter: "int1", flags: { "i:fridge": true, "i:market": true, "i:terminal": true }, answers: [1] });
    await int1.hooks.actor(again.c, { id: "i_lab" });
    assert.deepEqual(again.said, [T.tapeRetry], "a retry is the question only");
  });
});

describe("The EdgeWalk dare", () => {
  const T = TORONTO_TEXT;

  test("Squad Mate: the crawl passes in a dip; then the camera points up at the tower", async () => {
    for (const k of [0, 1]) {
      const r = rig({ chapter: "ch2", pos: { x: 112, y: 134 }, answers: [k] });
      await toronto.hooks.npc(r.c, { id: "toronto_friend" });
      clean(r, `squad ${k}`);
      assert.ok(r.f["t:squad"]);
      inOrder(r.said, k === 0 ? [...T.squad, T.crawlAsk, ...T.crawl, ...T.crawlDone] : [...T.squad, T.crawlAsk, ...T.tower], "squad");
      if (k === 0) assert.ok(r.log.indexOf("fade") < r.log.indexOf("items") && r.log.indexOf("items") < r.log.indexOf("unfade"), "the bag fills in the dark");
      assert.ok(r.log.some((l) => l.startsWith("pan:114,130")), "the tower");
    }
  });

  test("the ring: the wind, Ace across the ring, the race outside the bars, the lesson after", async () => {
    const e = rig({ chapter: "ch2", map: "cn_tower", pos: { x: 7, y: 8 } });
    await toronto.triggers.find((t) => t.id === "t_ring").run(e.c);
    clean(e, "ring");
    assert.ok(e.f["t:tower"]);
    assert.ok(e.log.some((l) => l.startsWith(`pan:${RING_ACE.x - 1},`)));
    const r = rig({ chapter: "ch2", map: "cn_tower", pos: { x: 10, y: 4 }, answers: [0] });
    await toronto.hooks.actor(r.c, { id: "ring_ace" });
    clean(r, "race");
    assert.ok(r.f["t:won"] && r.log.includes("learn"));
    inOrder(r.said, [...T.ace, T.ace2, ...T.win, ...T.reward], "race");
    const no = rig({ chapter: "ch2", map: "cn_tower", answers: [1] });
    await toronto.hooks.actor(no.c, { id: "ring_ace" });
    clean(no, "not yet");
    assert.ok(!no.log.includes("minigame") && no.said.includes(T.breath[0]));
  });
});
