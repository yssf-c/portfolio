// ═══════════════════════════════════════════════
// SHOT-CLOCK ROOMS — a chain of rooms, each played
// against its own clock (24 seconds in the arena's
// service tunnels). Inside a room, switches on the
// line open its exit; side switches are decoys that
// do nothing but cost time. Reaching the exit moves
// to the next room and resets the clock. The buzzer
// (the clock running out) sends Youssef back to the
// entry of the room he is in, not the whole chain.
// Pure (no DOM). js/game/setpiece.js composes it
// into a set-piece run as spec.rooms, so the HUD,
// the hint / skip rule and planRun all apply.
//
// room = {
//   id,
//   entry: { x, y, dir },        where the room starts (and a buzzer retry)
//   exit:  { x0, y0, x1, y1 },   the door out; stepping in it clears the room
//   door?: [{ x, y }],           tiles held shut until every switch is on
//   switches?: [{ x, y }],       on the line: all must be pressed (any order)
//   decoys?:   [{ x, y }],       side-room switches: they click, nothing opens
//   ms?,                         the clock (default 24 000)
// }
//
// API
//   createShotClock(rooms, { from = 0 })  → sc (in room `from`, clock full)
//   scTick(sc, dtMs)     → null | { type: 'buzzer', room }
//   scArrive(sc, x, y)   → null | { type: 'switch', n, total } | { type: 'decoy' }
//                          | { type: 'room', index } (entered the next room) | { type: 'win' }
//   scRestart(sc)        clock full, this room's switches off (after a buzzer)
//   scClosed(sc, x, y)   a door tile still shut (this room's, or any later room's)
//   scLeft(sc)           ms left on this room's clock
//   scSeconds(sc)        whole seconds left, rounded up (the shot clock's digits)
//   scRoom(sc)           the current room
// ═══════════════════════════════════════════════

export const SHOT_CLOCK_MS = 24000;

const inBox = (b, x, y) => !!b && x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1;
const at = (list, x, y) => (list || []).findIndex((p) => p.x === x && p.y === y);

export function createShotClock(rooms, { from = 0 } = {}) {
  const list = Array.isArray(rooms) ? rooms.filter(Boolean) : [];
  const start = Math.max(0, Math.min(list.length - 1, Math.floor(Number(from)) || 0));
  return { rooms: list, room: start, t: 0, pressed: new Set(), status: 'running', buzzers: 0 };
}

export const scRoom = (sc) => sc.rooms[sc.room] || null;
const msOf = (room) => (room && room.ms > 0 ? room.ms : SHOT_CLOCK_MS);
export const scLeft = (sc) => Math.max(0, msOf(scRoom(sc)) - sc.t);
export const scSeconds = (sc) => Math.ceil(scLeft(sc) / 1000);

const opened = (sc) => sc.pressed.size >= (scRoom(sc)?.switches || []).length;

export function scRestart(sc) {
  sc.t = 0;
  sc.pressed = new Set();
  if (sc.status !== 'won') sc.status = 'running';
  return sc;
}

export function scTick(sc, dtMs) {
  if (sc.status !== 'running' || !scRoom(sc)) return null;
  sc.t += Math.max(0, dtMs);
  if (sc.t >= msOf(scRoom(sc))) {
    sc.status = 'buzzer';
    sc.buzzers++;
    return { type: 'buzzer', room: sc.room };
  }
  return null;
}

export function scArrive(sc, x, y) {
  if (sc.status !== 'running') return null;
  const room = scRoom(sc);
  if (!room) return null;
  const sw = at(room.switches, x, y);
  if (sw >= 0) {
    if (sc.pressed.has(sw)) return null;
    sc.pressed.add(sw);
    return { type: 'switch', n: sc.pressed.size, total: room.switches.length, index: sw };
  }
  if (at(room.decoys, x, y) >= 0) return { type: 'decoy' };
  if (inBox(room.exit, x, y) && opened(sc)) {
    if (sc.room >= sc.rooms.length - 1) { sc.status = 'won'; return { type: 'win' }; }
    sc.room++;
    sc.t = 0;
    sc.pressed = new Set();
    return { type: 'room', index: sc.room };
  }
  return null;
}

/** A door tile still shut: this room's until its switches are on, every later room's. */
export function scClosed(sc, x, y) {
  for (let i = sc.room; i < sc.rooms.length; i++) {
    const r = sc.rooms[i];
    if (at(r.door, x, y) < 0) continue;
    if (i > sc.room) return true;
    return !opened(sc);
  }
  return false;
}
