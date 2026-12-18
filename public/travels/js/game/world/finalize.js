// ═══════════════════════════════════════════════
// FINALIZE — collision grid + lookup helpers shared by every map
// (the overworld and interiors). Pure.
// ═══════════════════════════════════════════════

import { G, O, groundSolid, objectSolid } from '../tiles.js';

export function finalizeWorld(world) {
  const { w, h, ground, objects, buildings } = world;
  const blocked = new Uint8Array(w * h);
  const entityAt = new Map();
  for (let i = 0; i < w * h; i++) {
    if (groundSolid(ground[i]) || objectSolid(objects[i])) blocked[i] = 1;
  }
  for (const b of buildings) {
    for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) {
      if (x >= 0 && y >= 0 && x < w && y < h) {
        blocked[y * w + x] = 1;
        entityAt.set(y * w + x, { type: 'building', ref: b });
      }
    }
  }
  for (const k of ['signs', 'npcs', 'duelists', 'ferries', 'stickers', 'photoSpots', 'restStops', 'travellers', 'items', 'doors', 'flyPoints', 'props']) world[k] = world[k] || [];
  const solidEntity = (type, list) => { for (const e of list) { blocked[e.y * w + e.x] = 1; entityAt.set(e.y * w + e.x, { type, ref: e }); } };
  solidEntity('sign', world.signs);
  solidEntity('npc', world.npcs);
  solidEntity('duelist', world.duelists);
  solidEntity('ferry', world.ferries);
  solidEntity('rest', world.restStops.filter((r) => !r.map || r.map === world.id));
  solidEntity('traveller', world.travellers);
  solidEntity('prop', world.props);
  for (const s of world.stickers) {
    blocked[s.y * w + s.x] = 0;
    entityAt.set(s.y * w + s.x, { type: 'sticker', ref: s });
  }
  for (const it of world.items) {
    blocked[it.y * w + it.x] = 0;
    if (!entityAt.has(it.y * w + it.x)) entityAt.set(it.y * w + it.x, { type: 'item', ref: it });
  }
  const doorAt = new Map(world.doors.map((d) => [d.y * w + d.x, d]));
  const photoAt = new Map(world.photoSpots.map((p) => [p.y * w + p.x, p]));

  world.blocked = blocked;
  world.photoSpotAt = (x, y) => photoAt.get(y * w + x) || null;
  world.doorAt = (x, y) => doorAt.get(y * w + x) || null;
  world.inBounds = (x, y) => x >= 0 && y >= 0 && x < w && y < h;
  world.isSolid = (x, y) => !world.inBounds(x, y) || blocked[y * w + x] === 1;
  world.groundAt = (x, y) => (world.inBounds(x, y) ? ground[y * w + x] : (world.outside ?? G.DEEP));
  world.objectAt = (x, y) => (world.inBounds(x, y) ? objects[y * w + x] : O.NONE);
  world.entityAt = (x, y) => entityAt.get(y * w + x) || null;
  world.zones = world.zones || [];
  world.zoneAt = (x, y) => world.zones.find((z) => x >= z.x0 && x <= z.x1 && y >= z.y0 && y <= z.y1) || null;
  world.cityZoneAt = (x, y) => world.zones.find((z) => z.area < 400 && x >= z.x0 && x <= z.x1 && y >= z.y0 && y <= z.y1) || null;
  world.regionZoneAt = (x, y) => world.zones.find((z) => z.area >= 400 && x >= z.x0 && x <= z.x1 && y >= z.y0 && y <= z.y1) || null;
  world.continentAt = (x, y) => {
    const z = world.cityZoneAt(x, y) || world.regionZoneAt(x, y);
    return z ? z.continent : null;
  };
  world.duelistById = (id) => world.duelists.find((d) => d.id === id) || null;
  world.travellerById = (id) => world.travellers.find((t) => t.id === id) || null;
  world.restStopById = (id) => world.restStops.find((r) => r.id === id) || null;
  const regionIndex = world.regionIndex;
  const regionIds = world.regionIds || [];
  world.regionAt = (x, y) => (regionIndex && world.inBounds(x, y) ? regionIds[regionIndex[y * w + x]] || null : (world.region || null));
  return world;
}

// BFS from a tile over walkable ground. `isSolid` defaults to the map's
// own grid; pass a walker's isSolid to account for abilities and seals.
export function floodFrom(world, sx, sy, isSolid = world.isSolid) {
  const { w, h } = world;
  const seen = new Uint8Array(w * h);
  if (isSolid(sx, sy)) return seen;
  const q = new Int32Array(w * h);
  let tail = 0;
  q[tail++] = sy * w + sx;
  seen[sy * w + sx] = 1;
  for (let head = 0; head < tail; head++) {
    const i = q[head];
    const x = i % w, y = (i / w) | 0;
    for (let d = 0; d < 4; d++) {
      const nx = x + (d === 0 ? 1 : d === 1 ? -1 : 0), ny = y + (d === 2 ? 1 : d === 3 ? -1 : 0);
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      const ni = ny * w + nx;
      if (seen[ni] || isSolid(nx, ny)) continue;
      seen[ni] = 1;
      q[tail++] = ni;
    }
  }
  return seen;
}

// True when (x,y) is walkable-reached, or a solid tile with a reached neighbour
export function canReachOrFace(world, seen, x, y, isSolid = world.isSolid) {
  const w = world.w;
  if (!isSolid(x, y)) return seen[y * w + x] === 1;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const nx = x + dx, ny = y + dy;
    if (world.inBounds(nx, ny) && seen[ny * w + nx]) return true;
  }
  return false;
}
