// Story tiles: modules and layers may open tiles the map draws solid
// (openTiles) and close tiles the map leaves open (blockTiles), by flag.
// story.walkerOptions() merges them across every module and layer, and
// createWalker() honours them (blocks win; region seals still hold).
import assert from "node:assert/strict";
import { test, describe } from "node:test";

import { createStory } from "../public/travels/js/game/story.js";
import { createWalker } from "../public/travels/js/game/abilities.js";
import { G, O } from "../public/travels/js/game/tiles.js";

// an 8×6 map: a wall of rock along row 2, everything else sand
function makeMap(id = "m") {
  const rock = (x, y) => y === 2;
  return {
    id, w: 8, h: 6,
    inBounds: (x, y) => x >= 0 && y >= 0 && x < 8 && y < 6,
    groundAt: (x, y) => (rock(x, y) ? G.MOUNTAIN : G.SAND),
    objectAt: () => O.NONE,
    entityAt: () => null,
    isSolid: (x, y) => rock(x, y),
    regionAt: (x) => (x === 7 ? "sealed_place" : "here"),
  };
}

function makeStory({ chapterTiles = {}, layerTiles = {} } = {}) {
  const state = { data: {}, get story() { return this.data.story; }, touch() {} };
  const chapters = [{ id: "a", title: "A" }, { id: "b", title: "B" }];
  const modules = {
    a: { id: "a", steps: [{ id: "s1", label: "x" }], ...chapterTiles },
    b: { id: "b", steps: [{ id: "s1", label: "y" }] },
  };
  const layer = { id: "layer", layer: true, ...layerTiles };
  const story = createStory({ state, chapters, modules, layers: [layer], regions: ["here", "sealed_place"] });
  return story;
}
const walkerOf = (story, map) => createWalker(map, { ...story.walkerOptions(map), canEnter: (r) => r !== "sealed_place" });

describe("story tiles: openTiles / blockTiles", () => {
  test("no module declares any: the map decides", () => {
    const story = makeStory();
    const map = makeMap();
    const w = walkerOf(story, map);
    assert.ok(w.isSolid(3, 2) && !w.isSolid(3, 3));
    assert.equal(story.walkerOptions(map).open, null);
    assert.deepEqual(story.tilesFor("openTiles", "m"), []);
  });

  test("a layer opens a rock tile once its flag is set (and only on its own map)", () => {
    const story = makeStory({ layerTiles: { openTiles: (c) => (c.flag("rock_open") ? [{ map: "m", x: 3, y: 2 }, { map: "other", x: 4, y: 2 }] : []) } });
    const map = makeMap();
    assert.ok(walkerOf(story, map).isSolid(3, 2), "shut before the flag");
    story.setFlag("rock_open");
    const w = walkerOf(story, map);
    assert.ok(!w.isSolid(3, 2), "open after the flag");
    assert.equal(w.why(3, 2), null);
    assert.ok(w.isSolid(4, 2), "a tile opened on another map stays rock here");
    assert.ok(!walkerOf(story, makeMap("other")).isSolid(4, 2), "...and opens there");
  });

  test("a chapter blocks open ground by flag; blocks win over opens; modules merge", () => {
    const story = makeStory({
      chapterTiles: { blockTiles: (c) => (c.flag("barrier") ? [{ map: "m", x: 1, y: 4 }, { map: "m", x: 3, y: 2 }] : []) },
      layerTiles: { openTiles: () => [{ map: "m", x: 3, y: 2 }, { map: "m", x: 5, y: 2 }] },
    });
    const map = makeMap();
    let w = walkerOf(story, map);
    assert.ok(!w.isSolid(1, 4) && !w.isSolid(3, 2) && !w.isSolid(5, 2));
    story.setFlag("barrier");
    w = walkerOf(story, map);
    assert.ok(w.isSolid(1, 4), "the barrier is down");
    assert.deepEqual(w.why(1, 4), { kind: "solid" });
    assert.ok(w.isSolid(3, 2), "a block beats an open on the same tile");
    assert.ok(!w.isSolid(5, 2), "the other opened tile is still open");
  });

  test("an opened tile still respects a sealed region", () => {
    const story = makeStory({ layerTiles: { openTiles: () => [{ map: "m", x: 7, y: 2 }] } });
    const w = walkerOf(story, makeMap());
    assert.equal(w.why(7, 2)?.kind, "sealed");
  });

  test("bad rows are ignored; a chapter's `opens` (its regions) is not a tile list", () => {
    const story = makeStory({
      chapterTiles: { opens: ["somewhere"], openTiles: () => [null, { map: "m", x: 1.5, y: 2 }, { map: "m", x: 2, y: 2 }] },
    });
    assert.deepEqual(story.tilesFor("openTiles", "m"), [{ map: "m", x: 2, y: 2 }]);
    assert.deepEqual(story.tilesFor("opens", "m"), [], "the region list is never read as tiles");
  });
});
