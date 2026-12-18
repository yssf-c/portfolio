// ═══════════════════════════════════════════════
// LINGER — five real scenic spots that reward standing still. No quest, no
// UI, no flag: stand 20 s at one and the score thins to the bed, the camera
// leans a little toward the view (half the way, ≤ 3 tiles), and something small happens (a sparrow
// lands on Youssef's head at Lake Como, an alpine chough walks up at the
// Jungfraujoch, gulls pass over Cox Bay, pigeons settle round him on the
// Hassan Tower esplanade, a sparrow keeps him company by the Rideau locks).
// Any input, a scene or a menu ends it, and everything eases back.
//
// The spots sit beside, never on, the curiosity layer's tiles and the
// tiles you inspect them from (js/story/curio/*: the Rideau lock gates and
// reeds at 142–145, 63–65; the Rabat rose and strokes at 255–256,199, read
// from row 198–199; the Sphinx rail on the Jungfraujoch's row 0).
// ═══════════════════════════════════════════════

/** Seconds of standing still before a spot answers. */
export const LINGER_S = 20;

/**
 * map + area (tiles, inclusive) · look: the view the camera leans toward ·
 * reward: perch (a bird on his head) · walkup (birds land beside him) ·
 * flyby (gulls over the water).
 */
export const LINGER_SPOTS = [
  // the Villa Carlotta garden, the lake below (Chapter 7's slow ferry)
  { id: 'como', map: 'como', x0: 1, y0: 3, x1: 7, y1: 4, look: { x: 12, y: 7 }, reward: 'perch', bird: 'sparrow' },
  // the summit plateau over the sea of cloud
  { id: 'jungfrau', map: 'jungfrau', x0: 1, y0: 2, x1: 15, y1: 3, look: { x: 8, y: 0 }, reward: 'walkup', bird: 'chough', count: 1 },
  // the wide sand of Cox Bay, Tofino
  { id: 'coxbay', map: 'world', x0: 6, y0: 75, x1: 11, y1: 86, look: { x: 2, y: 80 }, reward: 'flyby', bird: 'gull' },
  // the Hassan Tower esplanade, Rabat
  { id: 'rabat', map: 'world', x0: 251, y0: 196, x1: 262, y1: 197, look: { x: 261, y: 194 }, reward: 'walkup', bird: 'pigeon', count: 3 },
  // the east bank of the Rideau Canal's last lock, Ottawa
  { id: 'rideau', map: 'world', x0: 146, y0: 62, x1: 148, y1: 65, look: { x: 143, y: 59 }, reward: 'perch', bird: 'sparrow' },
];

/** The linger spot at a tile, or null. */
export function lingerSpotAt(mapId, x, y) {
  for (let i = 0; i < LINGER_SPOTS.length; i++) {
    const s = LINGER_SPOTS[i];
    if (s.map === mapId && x >= s.x0 && x <= s.x1 && y >= s.y0 && y <= s.y1) return s;
  }
  return null;
}

/**
 * The controller. Call tick(dt, o) once per frame with
 *   o = { mapId, player, free (no scene, menu or dialogue), held (input) }.
 * It calls hooks.begin(spot) after LINGER_S still seconds, hooks.end(spot)
 * when anything moves or the game takes over.
 */
export function createLinger(hooks) {
  let still = 0, spot = null, active = null;
  let tx = -1, ty = -1, dir = null, map = null;
  let spent = null; // the spot already answered on this visit (leave it to re-arm)
  return {
    tick(dt, o) {
      const p = o.player;
      const moved = p.moving || p.x !== tx || p.y !== ty || p.dir !== dir || o.mapId !== map;
      tx = p.x; ty = p.y; dir = p.dir; map = o.mapId;
      if (moved) spot = lingerSpotAt(o.mapId, p.x, p.y);
      if (spent && spot !== spent) spent = null;
      if (active && (moved || o.held || !o.free)) {
        const s = active;
        active = null;
        hooks.end?.(s, { moved, free: o.free });
      }
      if (moved || o.held || !o.free || !spot) { still = 0; return; }
      still += dt;
      if (!active && spot !== spent && still >= LINGER_S) {
        active = spot; spent = spot;
        hooks.begin?.(spot);
      }
    },
    get active() { return active; },
    get still() { return still; },
    /** Drop an active linger without its end effects (the map went away). */
    reset() { active = null; still = 0; spent = null; },
  };
}
