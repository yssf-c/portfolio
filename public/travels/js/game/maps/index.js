// ═══════════════════════════════════════════════
// MAPS — every map the player can stand on.
//   world  the 384×208 overworld (js/game/world/)
//   house     Youssef's House interior (./house.js)
//   cn_tower  the CN Tower EdgeWalk ring, Toronto (./cntower.js)
// Add an interior: write maps/<id>.js returning finalizeWorld({...}) with
// `doors` back out, give the overworld building `door: '<id>'`, and
// register it below. Map ids are saved in state.pos.map / respawn.map
// (add the id to MAP_IDS in state.js).
// ═══════════════════════════════════════════════

import { buildWorld } from '../world.js';
import { buildHouse } from './house.js';
import { buildCnTower } from './cntower.js';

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
  return maps;
}
