// ═══════════════════════════════════════════════
// MAPS — every map the player can stand on.
//   world  the 384×208 overworld (js/game/world/)
//   house     Youssef's House interior (./house.js)
//   cn_tower  the CN Tower EdgeWalk ring, Toronto (./cntower.js)
//   magnetic_hill  the Magnetist's slope, Moncton (./magnetic_hill.js)
//   tide_cave the Hopewell seabed + Wreckers' cave (./tide_cave.js)
//   casino · staff_corridor · yacht   the Monaco job, Chapter 3 (./monaco.js)
// Add an interior: write maps/<id>.js returning finalizeWorld({...}) with
// `doors` back out, give the overworld building `door: '<id>'`, and
// register it below. Map ids are saved in state.pos.map / respawn.map
// (add the id to MAP_IDS in state.js).
// ═══════════════════════════════════════════════

import { buildWorld } from '../world.js';
import { buildHouse } from './house.js';
import { buildCnTower } from './cntower.js';
import { buildMagneticHill } from './magnetic_hill.js';
import { buildTideCave } from './tide_cave.js';
import { buildCasino, buildCorridor, buildYacht } from './monaco.js';

/** Overworld tile in front of a building's door (centre bottom). */
export function doorstep(b) {
  return { x: b.x + Math.floor(b.w / 2), y: b.y + b.h, dir: 'down' };
}

export function buildMaps(world = buildWorld()) {
  const house = world.buildings.find((b) => b.door === 'house');
  const maps = { world };
  if (house) {
    maps.house = buildHouse({ exit: doorstep(house) });
    house.doorTo = { map: 'house', ...maps.house.entry };
  }
  const tower = world.buildings.find((b) => b.door === 'cn_tower');
  if (tower) {
    maps.cn_tower = buildCnTower({ exit: doorstep(tower) });
    tower.doorTo = { map: 'cn_tower', ...maps.cn_tower.entry };
  }
  for (const [id, build] of [['magnetic_hill', buildMagneticHill], ['tide_cave', buildTideCave]]) {
    const b = world.buildings.find((x) => x.door === id);
    if (!b) continue;
    maps[id] = build({ exit: doorstep(b) });
    b.doorTo = { map: id, ...maps[id].entry };
  }
  // Monaco: the casino door leads to the floor; the staff corridor and the
  // yacht are only reached from inside (the yacht's quay steps out by the pier)
  const casino = world.buildings.find((x) => x.door === 'casino');
  if (casino) {
    maps.casino = buildCasino({ exit: doorstep(casino) });
    casino.doorTo = { map: 'casino', ...maps.casino.entry };
    maps.staff_corridor = buildCorridor();
    maps.yacht = buildYacht({ exit: { x: casino.x + 2, y: casino.y + 11, dir: 'down' } });
  }
  return maps;
}
