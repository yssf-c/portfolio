// ═══════════════════════════════════════════════
// WORLD BUILDER — the 384×208 overworld, assembled in passes:
//
//   1. geography   natural layer (atlas painted at 192×104, upscaled ×2)
//   2. towns       each region's towns: the atlas ground under the town is
//                  stamped first, then the original town code runs in its
//                  own local coordinates, offset by the town's T
//   3. extras      region-specific hand-built scenery (isle, New York…)
//   4. routes      numbered roads carved between towns + tall grass,
//                  side paths with hidden items, gated shortcuts
//   5. entities    signs / NPCs / duelists / stickers / photo spots /
//                  rest stops / travellers / items, translated to world
//   6. finalize    collision grid, lookups, per-tile region index
//
// Deterministic and DOM-free: the browser and the tests build the same
// world. Region modules live in ./regions/<id>.js.
// ═══════════════════════════════════════════════

import { G, O, groundSolid } from '../tiles.js';
import { tileHash } from './canvas.js';
import { buildAtlas, upscale, stamp, SCALE } from './geography.js';
import { carve, grassPatch } from './routes.js';
import { finalizeWorld } from './finalize.js';
import { region as pacific } from './regions/pacific.js';
import { region as rockies } from './regions/rockies.js';
import { region as ontario } from './regions/ontario.js';
import { region as maritimes } from './regions/maritimes.js';
import { region as atlantic } from './regions/atlantic.js';
import { region as iberia } from './regions/iberia.js';
import { region as france } from './regions/france.js';
import { region as benelux } from './regions/benelux.js';
import { region as alps } from './regions/alps.js';
import { region as morocco } from './regions/morocco.js';
import { region as newyork } from './regions/newyork.js';

export const WORLD_W = 384;
export const WORLD_H = 208;

export const REGIONS = [pacific, rockies, ontario, maritimes, atlantic, iberia, france, benelux, alps, morocco, newyork];
export const REGION_IDS = REGIONS.map((r) => r.id);
export const regionById = (id) => REGIONS.find((r) => r.id === id) || null;

// Canonical orders (kept from the original map so menus and the
// Stickerdex list places the same way)
const STICKER_ORDER = ['vancouver', 'nanaimo', 'tofino', 'montreal', 'quebec_city', 'moncton', 'halifax', 'amsterdam', 'paris', 'interlaken', 'lucerne', 'lake_como', 'milan', 'la_spezia', 'cannes', 'nice', 'monaco', 'barcelona', 'malaga', 'nerja', 'larache', 'rabat'];
const FLY_ORDER = ['ottawa', 'vancouver', 'nanaimo', 'tofino', 'victoria', 'toronto', 'montreal', 'quebec_city', 'moncton', 'halifax', 'port', 'paris', 'amsterdam', 'interlaken', 'lucerne', 'lake_como', 'milan', 'la_spezia', 'cannes', 'nice', 'monaco', 'barcelona', 'malaga', 'nerja', 'tangier', 'larache', 'rabat'];
const NPC_ORDER = ['prof', 'graph_colleague', 'toronto_friend', 'montreal_baker', 'cyclist', 'surfer', 'captain_v', 'physio', 'aya', 'ferry', 'amsterdam_rider', 'paris_barista', 'nice_snorkeler', 'bcn_picnicker', 'chef', 'hiker', 'alpine', 'friend_ma', 'rabat_storyteller'];
const DUELIST_ORDER = ['tide_warden', 'gale_captain', 'gorge_guardian', 'atlas_mirage', 'tower_ace', 'canal_racer'];
const PHOTO_ORDER = ['photo_ottawa', 'photo_tofino', 'photo_paris', 'photo_nerja', 'photo_tangier', 'photo_rabat'];
const byOrder = (order) => (a, b) => {
  const ia = order.indexOf(a.id), ib = order.indexOf(b.id);
  return (ia < 0 ? 999 : ia) - (ib < 0 ? 999 : ib);
};

export const TOWNS = REGIONS.flatMap((r) => r.towns.map((t) => ({ ...t, region: r.id })));
export const townById = (id) => TOWNS.find((t) => t.id === id) || null;
const tr = (t, e) => ({ ...e, x: e.x + t.T[0], y: e.y + t.T[1] });

// Sticker placements in world coordinates (id = asset basename)
export const STICKER_SPOTS = TOWNS.flatMap((t) => (t.stickers || []).map((s) => tr(t, s))).sort(byOrder(STICKER_ORDER));

const ottawa = townById('ottawa');
export const SPAWN = { x: 70 + ottawa.T[0], y: 43 + ottawa.T[1] };
// Where Youssef wakes up after RIVAL FATE's duel: the cobbled apron right
// under the Ottawa Ortho Clinic's door, next to DR. SAMI.
export const CLINIC_SPAWN = { x: 71 + ottawa.T[0], y: 51 + ottawa.T[1], dir: 'right' };

// Region of a world tile when no town claims it: the atlas rules
function regionByAtlas(ax, ay) {
  if (ax < 37) return 'pacific';
  if (ax <= 48) return 'rockies';
  if (ax <= 107) {
    if (ax >= 76 && ax <= 95 && ay >= 56 && ay <= 80) return 'newyork';
    if (ax >= 87 && ay <= 28) return 'maritimes';
    return ax >= 91 ? 'maritimes' : 'ontario';
  }
  if (ax <= 123) return 'atlantic';
  if (ay >= 77) return 'morocco';
  if (ay < 17 && ax >= 137) return 'benelux';
  if (ax >= 156 && ay <= 47) return 'alps';
  if (ax >= 178 && ay <= 60) return 'alps';
  if (ay >= 54 || (ax <= 135 && ay >= 48)) return ax >= 151 && ay <= 59 ? 'france' : 'iberia';
  return 'france';
}

export function buildWorld() {
  const W = WORLD_W, H = WORLD_H;
  // ── 1. geography ──
  const atlasNat = buildAtlas();
  const atlasTown = buildAtlas({ townWater: true });
  const c = upscale(atlasNat, W, H);
  const regionIndex = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) regionIndex[y * W + x] = REGION_IDS.indexOf(regionByAtlas(x >> 1, y >> 1));

  // ── 2. towns ──
  const townRects = [];
  for (const r of REGIONS) {
    const ri = REGION_IDS.indexOf(r.id);
    for (const t of r.towns) {
      const [tx, ty] = t.T;
      stamp(c, atlasTown, t.rect, tx, ty);
      t.build(c.at(tx, ty));
      const [x0, y0, x1, y1] = t.rect;
      townRects.push({ id: t.id, x0: x0 + tx, y0: y0 + ty, x1: x1 + tx, y1: y1 + ty });
      for (let y = y0 + ty; y <= y1 + ty; y++) for (let x = x0 + tx; x <= x1 + tx; x++) if (c.inB(x, y)) regionIndex[y * W + x] = ri;
    }
  }

  // ── 3. extras ──
  const ctx = { townById, regionIndex, regionIds: REGION_IDS, W, H };
  for (const r of REGIONS) r.extras?.(c, ctx);

  // Building footprints are never carved through
  const blockedMask = new Uint8Array(W * H);
  for (const b of c.buildings) for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) if (c.inB(x, y)) blockedMask[y * W + x] = 1;
  // nor through entity tiles (signs, NPCs…) — collected first
  const ents = collectEntities();
  for (const e of [...ents.signs, ...ents.npcs, ...ents.duelists, ...ents.restStops.filter((r) => !r.map)]) blockedMask[e.y * W + e.x] = 1;

  // ── 4. routes ──
  const routes = [];
  const inTown = (x, y, pad = 0) => townRects.some((t) => x >= t.x0 - pad && x <= t.x1 + pad && y >= t.y0 - pad && y <= t.y1 + pad);
  const roadMask = new Uint8Array(W * H);
  const all = REGIONS.flatMap((r) => (r.routes || []).map((rt) => ({ ...rt, region: r.id, gateDefault: r.gate })));
  // carve every road first, so the extras never cut across a later road
  for (const rt of all) {
    rt.tiles = carve(c, blockedMask, rt.points, { id: rt.id, width: rt.width || 1, pier: !!rt.pier, salt: rt.num || 0 });
    for (const [x, y] of rt.tiles) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (c.inB(x + dx, y + dy)) roadMask[(y + dy) * W + x + dx] = 1;
  }
  const ROADG = new Set([G.PATH, G.COBBLE, G.PLAZA, G.BRIDGE_H, G.BRIDGE_V, G.PIER, G.CARPET]);
  const roadMask2 = (x, y) => ROADG.has(c.getG(x, y));
  for (const rt of all) {
    const tiles = rt.tiles;
    const ri = REGION_IDS.indexOf(rt.region);
    const items = ['mint_tea', 'croissant', 'stroopwafel', 'espeto', 'paella', 'surf_wax'];
    // tall grass: two patches along the road (or the route's own list)
    const grass = rt.grass || (rt.pier ? [] : [0.3, 0.62].map((f) => { const [x, y] = tiles[Math.floor(tiles.length * f)]; return [x, y, 3.2, 2.4]; }));
    for (const [gx, gy, rx, ry] of grass) if (!inTown(gx, gy, 2)) grassPatch(c, gx, gy, rx, ry);
    // side path to a hidden item
    const side = rt.side || ([autoSpur(c, tiles, 0.46, 7, inTown, roadMask, blockedMask)].filter(Boolean).map((points) => ({ points })));
    side.forEach((s, k) => {
      carve(c, blockedMask, s.points, { id: `${rt.id}:side` });
      const [ix, iy] = s.points[s.points.length - 1];
      ents.items.push({ id: s.id || `${rt.id}_item${k ? k + 1 : ''}`, x: ix, y: iy, item: s.item || items[(rt.num + k) % items.length], count: s.count || 1, hidden: s.hidden !== false, route: rt.id });
    });
    // one ability-gated shortcut (explicit) or gated pocket (auto)
    let shortcut = null;
    if (rt.shortcut) {
      const sc = rt.shortcut;
      if (sc.band) paintBand(c, sc.gate, sc.band);
      if (sc.points) carve(c, blockedMask, sc.points, { id: `${rt.id}:shortcut` });
      placeGate(c, sc.gate, sc.at, sc.span || 1, sc.dir || 'h');
      shortcut = { kind: 'shortcut', gate: sc.gate, x: sc.at[0], y: sc.at[1] };
    } else if (!rt.pier) {
      shortcut = autoPocket(c, tiles, rt.gate || rt.gateDefault || 'min_cut', inTown, roadMask, blockedMask);
      if (shortcut) ents.items.push({ id: `${rt.id}_cache`, x: shortcut.cache[0], y: shortcut.cache[1], item: items[(rt.num + 3) % items.length], count: 2, hidden: false, route: rt.id, gated: shortcut.gate });
    }
    rt.extras?.(c);
    for (const [x, y] of tiles) if (!inTown(x, y)) regionIndex[y * W + x] = ri;
    routes.push({ id: rt.id, num: rt.num, name: rt.name, region: rt.region, from: rt.from, to: rt.to, length: tiles.length,
      tiles: tiles.filter((_, k) => k % 3 === 0), shortcut });
    // route signposts snap to the roadside nearest their authored spot
    for (const s of rt.signs || []) {
      const dist = ([x, y]) => Math.abs(x - s.x) + Math.abs(y - s.y);
      const near = [...tiles.filter(([x, y]) => !inTown(x, y)).sort((a, b) => dist(a) - dist(b)), ...tiles.filter(([x, y]) => inTown(x, y)).sort((a, b) => dist(a) - dist(b))];
      let pos = { x: s.x, y: s.y };
      for (const [bx, by] of near) {
        const opts = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => [bx + dx, by + dy])
          .filter(([x, y]) => OPEN.has(c.getG(x, y)) && !roadMask2(x, y) && !blockedMask[y * W + x] && !c.getO(x, y))
          .sort((a, b) => dist(a) - dist(b));
        if (opts.length) { pos = { x: opts[0][0], y: opts[0][1] }; break; }
      }
      ents.signs.push({ ...s, ...pos, route: rt.id });
    }
    // travellers stand beside the road, facing it
    for (const tv of rt.travellers || []) {
      const k = Math.floor(tiles.length * (tv.at ?? 0.5));
      const [x, y] = tiles[k];
      const [nx] = tiles[Math.min(tiles.length - 1, k + 1)];
      const vertical = nx === x;
      const s = tv.side || 1;
      const px = vertical ? x + 2 * s : x, py = vertical ? y : y + 2 * s;
      const dir = vertical ? (s > 0 ? 'left' : 'right') : (s > 0 ? 'up' : 'down');
      c.setO(px, py, O.NONE);
      if (groundSolid(c.getG(px, py))) c.setG(px, py, G.PATH);
      ents.travellers.push({ region: rt.region, route: rt.id, sight: 4, ...tv, x: px, y: py, dir });
    }
  }

  // ── 5. entities: keep their tiles open and walkable-adjacent ──
  for (const e of [...ents.signs, ...ents.npcs, ...ents.duelists, ...ents.photoSpots, ...ents.travellers, ...ents.items]) {
    c.setO(e.x, e.y, O.NONE);
    if (groundSolid(c.getG(e.x, e.y))) c.setG(e.x, e.y, G.PATH);
  }
  for (const s of ents.stickers) {
    c.setO(s.x, s.y, O.NONE);
    if (groundSolid(c.getG(s.x, s.y))) c.setG(s.x, s.y, G.COBBLE);
  }
  for (const r of ents.restStops) {
    if (r.map) continue;
    if (!c.getO(r.x, r.y)) c.setO(r.x, r.y, r.kind === 'cafe' ? O.CAFE_TABLE : O.BENCH);
  }
  for (const f of ents.flyPoints) {
    c.setO(f.x, f.y, O.NONE);
    if (groundSolid(c.getG(f.x, f.y))) c.setG(f.x, f.y, G.PATH);
  }
  for (const f of ents.ferries) { c.setO(f.x, f.y, O.NONE); c.setG(f.x, f.y, G.WATER); }
  c.setO(SPAWN.x, SPAWN.y, O.NONE);
  c.setO(CLINIC_SPAWN.x, CLINIC_SPAWN.y, O.NONE);

  const world = finalizeWorld({
    id: 'world', name: 'OVERWORLD', w: W, h: H, ground: c.ground, objects: c.objects, buildings: c.buildings,
    ...ents, routes, towns: townRects,
    spawn: { ...SPAWN }, clinicSpawn: { ...CLINIC_SPAWN },
    regionIndex, regionIds: REGION_IDS,
    looks: Object.fromEntries(REGIONS.map((r) => [r.id, r.look])),
  });
  world.townAt = (x, y) => townRects.find((t) => x >= t.x0 && x <= t.x1 && y >= t.y0 && y <= t.y1) || null;
  world.flyPointById = (id) => world.flyPoints.find((f) => f.id === id) || null;
  return world;
}

function collectEntities() {
  const out = { signs: [], npcs: [], duelists: [], photoSpots: [], stickers: [], flyPoints: [], zones: [], restStops: [], ferries: [], travellers: [], items: [], doors: [], props: [] };
  for (const r of REGIONS) {
    for (const t of r.towns) {
      for (const s of t.signs || []) out.signs.push({ ...tr(t, s), town: t.id });
      for (const n of t.npcs || []) out.npcs.push({ ...tr(t, n), town: t.id });
      for (const d of t.duelists || []) out.duelists.push({ ...tr(t, d), town: t.id });
      for (const p of t.photos || []) out.photoSpots.push(tr(t, p));
      for (const p of t.props || []) out.props.push({ ...tr(t, p), town: t.id });
      for (const s of t.stickers || []) out.stickers.push(tr(t, s));
      if (t.fly) out.flyPoints.push({ ...tr(t, t.fly), town: t.id });
      if (t.zone) {
        const [name, sub, x0, y0, x1, y1, continent] = t.zone;
        out.zones.push(zone(name, sub, x0 + t.T[0], y0 + t.T[1], x1 + t.T[0], y1 + t.T[1], continent));
      }
      if (t.rest) out.restStops.push(t.rest.map ? { id: t.id, town: t.id, region: r.id, ...t.rest } : { id: t.id, town: t.id, region: r.id, ...tr(t, t.rest), dir: t.rest.dir || 'down' });
    }
    for (const s of r.signs || []) out.signs.push(s);
    for (const p of r.props || []) out.props.push({ region: r.id, ...p });
    for (const n of r.npcs || []) out.npcs.push(n);
    for (const f of r.ferries || []) out.ferries.push(f);
    for (const tv of r.travellers || []) out.travellers.push({ region: r.id, ...tv });
    for (const z of r.zones || []) out.zones.push(zone(...z));
  }
  out.npcs.sort(byOrder(NPC_ORDER));
  out.duelists.sort(byOrder(DUELIST_ORDER));
  out.photoSpots.sort(byOrder(PHOTO_ORDER));
  out.stickers.sort(byOrder(STICKER_ORDER));
  out.flyPoints.sort(byOrder(FLY_ORDER));
  out.zones.sort((a, b) => a.area - b.area);
  return out;
}

function zone(name, sub, x0, y0, x1, y1, continent) {
  return { name, sub, x0, y0, x1, y1, continent, area: (x1 - x0 + 1) * (y1 - y0 + 1) };
}

const NATURAL = new Set([O.NONE, O.PINE, O.OAK, O.PALM, O.SNOWPINE, O.ROCK, O.BUSH, O.OLIVE]);
const OPEN = new Set([G.GRASS, G.GRASS_DARK, G.DRY, G.SNOW, G.DESERT, G.SAND, G.FLOWERS, G.TALL]);
// A tile free for new scenery: open land, not a road or town, not built
function freeTile(c, x, y, inTown, roadMask, blockedMask) {
  if (!c.inB(x, y) || x < 2 || y < 2 || x >= c.W - 2 || y >= c.H - 2) return false;
  const i = y * c.W + x;
  return OPEN.has(c.getG(x, y)) && NATURAL.has(c.getO(x, y)) && !roadMask[i] && !blockedMask[i] && !inTown(x, y, 1);
}
const perp = (tiles, k) => {
  const [x0, y0] = tiles[Math.max(0, k - 2)], [x1, y1] = tiles[Math.min(tiles.length - 1, k + 2)];
  return Math.abs(x1 - x0) >= Math.abs(y1 - y0) ? [0, 1] : [1, 0];
};

// Side path: from the road (nearest fraction f first), `len` tiles out to a
// dead end. Every road tile and both sides are tried, long spurs first.
function autoSpur(c, tiles, f, len, inTown, roadMask, blockedMask) {
  const order = tiles.map((_, k) => k).sort((a, b) => Math.abs(a / tiles.length - f) - Math.abs(b / tiles.length - f));
  for (let L = len; L >= 4; L--) {
    for (const k of order) {
      const [x, y] = tiles[k];
      const [px, py] = perp(tiles, k);
      for (const s of [1, -1]) {
        let ok = true;
        for (let d = 2; d <= L && ok; d++) ok = freeTile(c, x + px * s * d, y + py * s * d, inTown, roadMask, blockedMask);
        if (ok) return [[x, y], [x + px * s * L, y + py * s * L]];
      }
    }
  }
  // fallback: any free nook within 10 tiles (carved as a winding footpath)
  for (const k of order) {
    const [x, y] = tiles[k];
    for (let r = 4; r <= 10; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      let ok = true;
      for (let yy = -1; yy <= 1 && ok; yy++) for (let xx = -1; xx <= 1 && ok; xx++) ok = freeTile(c, x + dx + xx, y + dy + yy, inTown, roadMask, blockedMask);
      if (ok) return [[x, y], [x + dx, y + dy]];
    }
  }
  return null;
}

// Gated pocket: a short spur from the road to a gate; behind it a small
// ringed clearing (fence, cliff or pond — by ability) with a cache.
function ringFree(c, cx, cy, inTown, roadMask, blockedMask) {
  for (let yy = cy - 3; yy <= cy + 3; yy++) for (let xx = cx - 3; xx <= cx + 3; xx++) if (!freeTile(c, xx, yy, inTown, roadMask, blockedMask)) return false;
  return true;
}
// The 7×7 ring itself: a fence (min-cut), a cliff (clip-in) or a pond (surf)
function buildRing(c, gate, cx, cy) {
  for (let yy = cy - 3; yy <= cy + 3; yy++) for (let xx = cx - 3; xx <= cx + 3; xx++) {
    const edge = Math.abs(xx - cx) === 3 || Math.abs(yy - cy) === 3;
    const pond = Math.abs(xx - cx) >= 2 || Math.abs(yy - cy) >= 2;
    c.setO(xx, yy, O.NONE);
    if (gate === 'surf') { if (pond) c.setG(xx, yy, G.WATER); else c.setG(xx, yy, G.SAND); }
    else if (edge) { if (gate === 'clip_in') c.setG(xx, yy, G.CLIFF); else c.setO(xx, yy, O.FENCE); }
    else if (c.getG(xx, yy) === G.TALL) c.setG(xx, yy, G.GRASS);
  }
}
function finishPocket(c, gate, gx, gy, cx, cy) {
  if (gate !== 'surf') { // the pond ring is its own gate (two water tiles to the islet)
    placeGate(c, gate, [gx, gy], 1, 'h');
    if (gate === 'min_cut') c.setG(gx, gy, G.PATH);
  }
  return { kind: 'pocket', gate, x: gx, y: gy, cache: [cx, cy] };
}

function autoPocket(c, tiles, gate, inTown, roadMask, blockedMask) {
  // 1) straight off the road: every road tile (late in the route first), both sides, 6–10 out
  const order = tiles.map((_, k) => k).sort((a, b) => Math.abs(a / tiles.length - 0.78) - Math.abs(b / tiles.length - 0.78));
  for (const dist of [7, 6, 8, 9, 10]) for (const k of order) for (const s of [1, -1]) {
    const [x, y] = tiles[k];
    const [px, py] = perp(tiles, k);
    const cx = x + px * s * dist, cy = y + py * s * dist;
    if (!ringFree(c, cx, cy, inTown, roadMask, blockedMask)) continue;
    let ok = true;
    for (let d = 2; d <= dist - 4 && ok; d++) ok = freeTile(c, x + px * s * d, y + py * s * d, inTown, roadMask, blockedMask);
    if (!ok) continue;
    buildRing(c, gate, cx, cy);
    for (let d = 1; d <= dist - 4; d++) {
      const sx = x + px * s * d, sy = y + py * s * d;
      if (!OPEN.has(c.getG(sx, sy)) && c.getG(sx, sy) !== G.PATH) continue;
      c.setG(sx, sy, G.PATH); c.setO(sx, sy, O.NONE);
    }
    return finishPocket(c, gate, cx - px * s * 3, cy - py * s * 3, cx, cy);
  }
  // 2) anywhere within 14 tiles of the road, joined by a carved footpath
  for (const k of order) {
    const [x, y] = tiles[k];
    for (let r = 6; r <= 14; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      const cx = x + dx, cy = y + dy;
      if (!ringFree(c, cx, cy, inTown, roadMask, blockedMask)) continue;
      // gate on the ring side facing the road
      const sides = [[3, 0], [-3, 0], [0, 3], [0, -3]].sort((a, b) =>
        (Math.abs(cx + a[0] - x) + Math.abs(cy + a[1] - y)) - (Math.abs(cx + b[0] - x) + Math.abs(cy + b[1] - y)));
      const [sx, sy] = sides[0];
      const gx = cx + sx, gy = cy + sy;
      const ox = gx + Math.sign(sx), oy = gy + Math.sign(sy);
      buildRing(c, gate, cx, cy);
      const mark = [];
      for (let yy = cy - 3; yy <= cy + 3; yy++) for (let xx = cx - 3; xx <= cx + 3; xx++) { const i = yy * c.W + xx; if (!blockedMask[i]) { blockedMask[i] = 1; mark.push(i); } }
      let carved = true;
      try { carve(c, blockedMask, [[x, y], [ox, oy]], { id: 'pocket' }); } catch { carved = false; }
      for (const i of mark) blockedMask[i] = 0;
      if (!carved) continue; // (the ring stays as scenery; try elsewhere)
      return finishPocket(c, gate, gx, gy, cx, cy);
    }
  }
  return null;
}

// Paint an obstacle band for an explicit shortcut (skips road tiles)
function paintBand(c, gate, [x0, y0, x1, y1]) {
  c.rect(x0, y0, x1, y1, (x, y) => {
    const g = c.getG(x, y);
    if (g === G.PATH || g === G.COBBLE || g === G.PLAZA || g === G.BRIDGE_H || g === G.BRIDGE_V || g === G.PIER) return;
    c.setO(x, y, O.NONE);
    if (gate === 'clip_in') c.setG(x, y, G.CLIFF);
    else if (gate === 'surf') c.setG(x, y, G.WATER);
    else c.setO(x, y, O.FENCE);
  });
}

// Gate tiles for ability shortcuts
function placeGate(c, gate, [x, y], span, dir) {
  for (let k = 0; k < span; k++) {
    const gx = dir === 'h' ? x + k : x, gy = dir === 'h' ? y : y + k;
    if (gate === 'min_cut') { c.setO(gx, gy, O.REDTAPE); }
    else if (gate === 'clip_in') { c.setG(gx, gy, G.LADDER); c.setO(gx, gy, O.NONE); }
    else if (gate === 'surf') { c.setG(gx, gy, G.WATER); c.setO(gx, gy, O.NONE); }
    else if (gate === 'ferry_pass') { c.setO(gx, gy, O.TURNSTILE); }
  }
}

export { tileHash, SCALE };
