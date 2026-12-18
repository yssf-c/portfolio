// ═══════════════════════════════════════════════
// MAPS — every map the player can stand on.
//   world  the 384×208 overworld (js/game/world/)
//   house     Youssef's House interior (./house.js)
//   cn_tower  the CN Tower EdgeWalk ring, Toronto (./cntower.js)
//   magnetic_hill  the Magnetist's slope, Moncton (./magnetic_hill.js)
//   tide_cave the Hopewell seabed + Wreckers' cave (./tide_cave.js)
//   casino · staff_corridor · yacht   the Monaco job, Chapter 3 (./monaco.js)
//   caminito · maro · frigiliana      Chapter 4, Iberia (./iberia.js)
//   hercules · kasbah                 Chapter 4, Tangier (./morocco.js)
//   concourse · arena · tunnels · catwalk   Chapter 5, the Arena, New York (./arena.js)
//   dream_coxbay · dream_hopewell · dream_amsterdam · dream_tangier   Chapter 6, the fridge dreams (./dreams.js)
//   sacrecoeur · duomo · como · cinque · jungfrau   Chapter 7, Continental '27 (./continental.js)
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
import { buildCaminito, buildMaro, buildFrigiliana } from './iberia.js';
import { buildHercules, buildKasbah } from './morocco.js';
import { buildConcourse, buildArena, buildTunnels, buildCatwalk } from './arena.js';
import { buildDreams } from './dreams.js';
import { buildSacreCoeur, buildDuomo, buildComo, buildCinque, buildJungfrau } from './continental.js';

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
  // Chapter 4. Frigiliana is a door in Nerja's white houses; the rest are
  // reached by the story (the Gorge Guardian, the kayak hire, the cave mouth,
  // the Kasbah gate at dusk) and each steps back out beside where it began.
  const frig = world.buildings.find((x) => x.door === 'frigiliana');
  if (frig) {
    maps.frigiliana = buildFrigiliana({ exit: doorstep(frig) });
    frig.doorTo = { map: 'frigiliana', ...maps.frigiliana.entry };
  }
  const guardian = world.duelistById?.('gorge_guardian');
  maps.caminito = buildCaminito({ exit: guardian ? { x: guardian.x - 1, y: guardian.y + 1, dir: 'up' } : { x: 264, y: 146, dir: 'up' } });
  const nerja = world.signs.find((x) => x.title === 'NERJA');
  maps.maro = buildMaro({ exit: nerja ? { x: nerja.x + 1, y: nerja.y - 1, dir: 'right' } : { x: 284, y: 142, dir: 'right' } });
  const cave = world.buildings.find((x) => x.name === 'Caves of Hercules');
  maps.hercules = buildHercules({ exit: cave ? doorstep(cave) : { x: 250, y: 162, dir: 'down' } });
  const kasbah = world.buildings.find((x) => x.name === 'Tangier Kasbah');
  maps.kasbah = buildKasbah({ exit: kasbah ? doorstep(kasbah) : { x: 259, y: 160, dir: 'down' } });
  // Chapter 5: the Arena's doors open on the concourse; the bowl, the tunnels
  // and the catwalk are reached from inside
  const arena = world.buildings.find((x) => x.door === 'arena');
  maps.concourse = buildConcourse({ exit: arena ? doorstep(arena) : { x: 188, y: 129, dir: 'down' } });
  if (arena) arena.doorTo = { map: 'concourse', ...maps.concourse.entry };
  maps.arena = buildArena();
  maps.tunnels = buildTunnels();
  maps.catwalk = buildCatwalk();
  // Chapter 6: the dreams have no doors (they end by waking)
  Object.assign(maps, buildDreams());
  // Chapter 7: each is reached by the story (the steps north of Paris, the
  // Duomo's door, a train or a ferry) and steps back out into its town
  const fp = (id, dx = 0, dy = 0, fx = 0, fy = 0) => {
    const f = world.flyPoints?.find((p) => p.id === id || p.town === id);
    return f ? { x: f.x + dx, y: f.y + dy, dir: 'down' } : { x: fx, y: fy, dir: 'down' };
  };
  const duomo = world.buildings.find((x) => x.name === 'Duomo');
  maps.sacrecoeur = buildSacreCoeur({ exit: { x: 294, y: 40, dir: 'down' } });
  maps.duomo = buildDuomo({ exit: duomo ? doorstep(duomo) : { x: 365, y: 82, dir: 'down' } });
  maps.como = buildComo({ exit: fp('lake_como', 0, 0, 361, 55) });
  maps.cinque = buildCinque({ exit: fp('la_spezia', 0, 0, 368, 110) });
  maps.jungfrau = buildJungfrau({ exit: fp('interlaken', 0, 0, 326, 73) });
  return maps;
}
