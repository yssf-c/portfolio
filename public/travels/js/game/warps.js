// ═══════════════════════════════════════════════
// DEBUG WARPS — `?warp=<id>` builds a canned, consistent save
// for a point in the game and starts there. The warp save
// lives in memory only (the real save is untouched) until the
// player chooses KEEP THIS SAVE.
//
// Later chapters register their own canned states:
//
//   registerWarp('ch2', { label: 'Chapter 2 start', build: (ctx) => ({ …save fields… }) });
//
// `build(ctx)` returns a partial save (same fields as state.data). ctx:
// { world, maps, chapters, prior(chapterId) } — `prior` computes the
// stamps / magnets / abilities / completed chapters a player would hold
// on reaching that chapter, so every chapter gets a warp for free.
// Pure (no DOM).
// ═══════════════════════════════════════════════

import { CHAPTERS, MAIN_LINE } from '../../data/story/chapters.js';
import { STAMPS } from '../../data/stamps.js';
import { LEGACY_MAGNET_IDS } from '../../data/magnets.js';

const REGISTRY = new Map();

export function registerWarp(id, spec) {
  if (!/^[a-z0-9_-]{1,40}$/.test(id) || !spec || typeof spec.build !== 'function') throw new Error(`bad warp ${id}`);
  REGISTRY.set(id, { id, label: spec.label || id, build: spec.build, notes: spec.notes || '' });
}
export const warpIds = () => [...REGISTRY.keys()];
export const warpById = (id) => REGISTRY.get(id) || null;

/** What a player holds on reaching chapter `id` (everything earlier on the main line). */
export function prior(id) {
  const k = MAIN_LINE.indexOf(id);
  const before = k < 0 ? [] : MAIN_LINE.slice(0, k);
  const chs = before.map((c) => CHAPTERS.find((x) => x.id === c));
  const stamps = chs.flatMap((c) => c.stamps || []);
  return {
    completed: before,
    stamps,
    magnets: chs.flatMap((c) => c.magnets || []).filter((m) => LEGACY_MAGNET_IDS.includes(m)),
    abilities: [...new Set([...chs.flatMap((c) => c.grants || []), ...stamps.map((s) => STAMPS.find((x) => x.id === s)?.ability).filter(Boolean)])],
  };
}

/** Build a warp save (a plain object for state.load via in-memory storage). */
export function buildWarpSave(id, { world, maps = {} } = {}) {
  const w = REGISTRY.get(id);
  if (!w) return null;
  const ctx = { world, maps, chapters: CHAPTERS, prior };
  const save = { version: 2, introSeen: true, ...w.build(ctx) };
  return save;
}

/** The nearest walkable tile to (x, y) (spiral search), for robust warp spots. */
export function nearestWalkable(world, x, y, max = 8) {
  for (let r = 0; r <= max; r++) {
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      if (world.inBounds(x + dx, y + dy) && !world.isSolid(x + dx, y + dy)) return { x: x + dx, y: y + dy };
    }
  }
  return { x: world.spawn.x, y: world.spawn.y };
}
/** A tile just outside a traveller's sight line, facing it (one step in is spotted). */
function besideSight(world, t) {
  const d = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[t.dir];
  const k = (t.sight || 4) + 1;
  const p = nearestWalkable(world, t.x + d[0] * k, t.y + d[1] * k, 3);
  const dir = { up: 'down', down: 'up', left: 'right', right: 'left' }[t.dir];
  return { ...p, dir };
}

const flyAt = (world, town) => {
  const f = world.flyPoints.find((p) => p.id === town || p.town === town);
  return f ? { x: f.x, y: f.y } : world.spawn;
};

// ── Built-in warps (Phase 1) ──
registerWarp('start', {
  label: 'Fresh game (Prologue, legacy mode)',
  build: ({ world }) => ({ pos: { ...world.spawn, dir: 'down' } }),
});
registerWarp('house', {
  label: "Inside Youssef's House",
  build: ({ maps }) => ({ pos: { ...(maps.house?.entry || { x: 5, y: 6 }), dir: 'up', map: 'house' } }),
});
registerWarp('route5', {
  label: 'Trans-Canada East, next to the Backpacker',
  build: ({ world }) => {
    const t = world.travellerById('route_backpacker');
    return { pos: besideSight(world, t), visitedTowns: ['ottawa'] };
  },
});
registerWarp('layover', {
  label: 'Highway 416, in sight of Team Layover (two-phase battle)',
  build: ({ world }) => {
    const t = world.travellerById('layover_grunts');
    return { pos: besideSight(world, t), visitedTowns: ['ottawa', 'toronto'] };
  },
});
registerWarp('europe', {
  label: 'Lisbon port, Atlantic crossed, all Canadian towns visited',
  build: ({ world }) => ({
    pos: { ...flyAt(world, 'port'), dir: 'down' },
    visitedTowns: ['ottawa', 'vancouver', 'nanaimo', 'tofino', 'victoria', 'toronto', 'montreal', 'quebec_city', 'moncton', 'halifax', 'port'],
    collected: ['vancouver', 'nanaimo', 'tofino', 'montreal', 'quebec_city', 'moncton', 'halifax'],
    defeatedDuelists: ['tide_warden', 'gale_captain', 'tower_ace'],
    stamps: ['tide_warden', 'gale_captain'],
  }),
});
registerWarp('hoop', {
  label: 'Driveway, facing the hoop',
  build: ({ world }) => {
    const h = world.props.find((p) => p.id === 'hoop');
    return { pos: { ...nearestWalkable(world, h.x, h.y + 1, 2), dir: 'up' } };
  },
});
// One warp per chapter: the chapter's own region, with everything before it
for (const ch of CHAPTERS) {
  registerWarp(`ch-${ch.id}`, {
    label: `${ch.banner?.name || ch.title} (start)`,
    notes: ch.built ? '' : 'chapter not built: lands in legacy mode with prior rewards',
    build: ({ world }) => {
      const p = prior(ch.id);
      const town = { ontario: 'ottawa', pacific: 'vancouver', maritimes: 'montreal', france: 'paris', benelux: 'amsterdam', iberia: 'port', morocco: 'tangier', alps: 'lucerne', newyork: 'ottawa', atlantic: 'halifax' }[ch.region] || 'ottawa';
      return {
        pos: { ...flyAt(world, town), dir: 'down' },
        story: { chapter: ch.kind === 'side' ? 'prologue' : ch.id, done: {}, flags: {}, completed: p.completed },
        stamps: p.stamps, collected: p.magnets, abilities: p.abilities, visitedTowns: [town],
      };
    },
  });
}

