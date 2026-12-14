// ═══════════════════════════════════════════════
// ART CORE — the HD pipeline's shared contracts.
//
// Owner A (renderer and integration). Every art module under
// js/game/art/ registers its drawings here; the renderer, the sprite
// facade and main.js read them back. Nothing in this file draws a
// finished picture: it holds the units, the framing maths, the
// camera model, the caches, the registries, the surface baker, the
// fallback inventory and the per-frame scene context.
//
// Units (art direction §1):
//   A  = art pixels at the 64-per-tile master   (4 A = 1 L)
//   L  = logical world units, TILE = 16 per tile (positions, bounds, saves)
//   px = CSS pixels
// Coordinates go right and down. A surface's art is authored in A;
// its placement is in L; the screen is in px (× backing density).
//
// This module is pure at import time (no DOM): canvases are only made
// when a surface is baked, through setCanvasFactory() (tests) or the
// browser's document.
// ═══════════════════════════════════════════════

import { tileHash } from '../world/canvas.js';

export const TILE_L = 16;
export const A_PER_TILE = 64;
export const A_PER_L = A_PER_TILE / TILE_L; // 4
export const PAD_A = 2;                     // transparent padding around every baked cutout
export const RASTERS = [64, 96, 128];       // raster tiers for cutouts (source px per tile)
export const GROUND_RASTER = 64;            // static ground (48 on the low tiers)
export const CHUNK_TILES = 8;               // ground chunk side, tiles
export const CHUNK_BLEED_A = 2;             // bleed around each chunk, A

export const aToL = (a) => a / A_PER_L;
export const lToA = (l) => l * A_PER_L;
export { tileHash };

// ═══ FRAMING (§1 Framing) ═══

/** Column targets by CSS width; linear between anchors, held at the ends. */
export const COLUMN_ANCHORS = [[320, 9], [390, 10], [700, 15], [1024, 19], [1280, 22], [1920, 28]];
export const MAX_FIELD_TILE = 76;
export const MIN_FIT_TILE = 26;
export const MAX_ROOM_TILE = 80;
export const ROOM_MATTE = '#10263C';
export const OCEAN_BLEED = '#20558E';

export function targetColumns(cssW) {
  const a = COLUMN_ANCHORS;
  if (cssW <= a[0][0]) return a[0][1];
  for (let i = 1; i < a.length; i++) {
    if (cssW <= a[i][0]) {
      const [w0, c0] = a[i - 1], [w1, c1] = a[i];
      return c0 + ((cssW - w0) / (w1 - w0)) * (c1 - c0);
    }
  }
  return a[a.length - 1][1];
}

/** Outdoor tile size in CSS px: min(width / columns, height / 9, 76). */
export function fieldTileCss(cssW, cssH) {
  return Math.min(cssW / targetColumns(cssW), cssH / 9, MAX_FIELD_TILE);
}

/** A small sealed room fitted whole into the free rectangle (null: too small, scroll instead). */
export function roomTileCss(freeW, freeH, roomW, roomH) {
  const t = Math.min(MAX_ROOM_TILE, freeW / (roomW + 0.5), freeH / (roomH + 0.5));
  return t >= MIN_FIT_TILE ? t : null;
}

/** Tile size that fits a tile rectangle (inclusive bounds + margin) into the free rect. */
export function fitTileCss(freeW, freeH, wTiles, hTiles, { maxTile = MAX_FIELD_TILE, minTile = MIN_FIT_TILE } = {}) {
  const t = Math.min(maxTile, freeW / Math.max(1e-6, wTiles), freeH / Math.max(1e-6, hTiles));
  return Math.max(minTile, t);
}

/**
 * World backing density: min(device DPR, 3, √(3,200,000 / CSS area)), then the
 * tier's cap (tier 2 → 2, tier 3 → 1.5). Never below 1 unless the DPR is.
 */
export function backingDensity(dpr, cssW, cssH, tier = 0) {
  const area = Math.max(1, cssW * cssH);
  let d = Math.min(dpr || 1, 3, Math.sqrt(3200000 / area));
  if (tier >= 3) d = Math.min(d, 1.5);
  else if (tier >= 2) d = Math.min(d, 2);
  return Math.max(Math.min(1, dpr || 1), d);
}

/** Backing size, rounded once. */
export function backingSize(cssW, cssH, density) {
  return [Math.max(1, Math.round(cssW * density)), Math.max(1, Math.round(cssH * density))];
}

/** Smallest raster tier at least as large as the projected tile (device px), else the largest. */
export function rasterFor(projectedTilePx) {
  for (const r of RASTERS) if (r >= projectedTilePx) return r;
  return RASTERS[RASTERS.length - 1];
}

/**
 * Play area: the unobstructed rectangle after safe insets and current controls.
 * reserve = { top, right, bottom, left } in CSS px (already including insets).
 * Returns the rectangle and its midpoint (where the hero is aimed).
 */
export function playArea(cssW, cssH, reserve = {}) {
  const left = reserve.left || 0, right = reserve.right || 0;
  const top = reserve.top || 0, bottom = reserve.bottom || 0;
  const w = Math.max(1, cssW - left - right), h = Math.max(1, cssH - top - bottom);
  return { left, top, w, h, aimX: left + w / 2, aimY: top + h / 2 };
}

/** The phone roaming reserves of §1 Framing 4 (390×844, zero insets → 108 top, 176 bottom). */
export const PHONE_RESERVE = { top: 108, bottom: 176 };

// ═══ CAMERA (§1 Framing 3) ═══

export const FOLLOW_TAU_MS = 82;
export const LEAD_TILES = 0.55;
export const LEAD_DELAY_MS = 180;
export const LEAD_RELEASE_MS = 160;
export const AIM_EASE_MS = 180;

/**
 * The shared world → backing transform. Only the translation is rounded,
 * once, to a device pixel; scale stays exact. Every consumer (ground, art,
 * taps, projected overlays) uses this same pair.
 * @param {number} camX world L at the backing's left edge (unrounded)
 * @param {number} k    backing px per L
 */
export function cameraTransform(camX, camY, k, out = { k: 1, e: 0, f: 0 }) {
  out.k = k;
  out.e = Math.round(-camX * k);
  out.f = Math.round(-camY * k);
  return out;
}
/** Backing px → world L (exact inverse of worldToBacking). */
export function backingToWorld(bx, by, tr) { return [(bx - tr.e) / tr.k, (by - tr.f) / tr.k]; }
/** World L → backing px. */
export function worldToBacking(wx, wy, tr) { return [wx * tr.k + tr.e, wy * tr.k + tr.f]; }

/**
 * Exponential follow with a travel lead. Pure: pass the model back in.
 * m = { x, y, leadX, leadY, travelMs, init }
 * o = { tx, ty (L, the focus point that should sit on the aim), dt (s), moving, dx, dy (unit
 *   travel direction), frozen (puzzles / speech: lead held), snap (a cut) }
 */
export function createFollow() { return { x: 0, y: 0, leadX: 0, leadY: 0, travelMs: 0, init: false }; }
export function stepFollow(m, o) {
  const dtMs = Math.max(0, (o.dt || 0) * 1000);
  const leadMax = LEAD_TILES * TILE_L;
  if (!o.frozen) {
    if (o.moving) m.travelMs += dtMs; else m.travelMs = 0;
    const want = o.moving && m.travelMs >= LEAD_DELAY_MS;
    const gx = want ? (o.dx || 0) * leadMax : 0, gy = want ? (o.dy || 0) * leadMax : 0;
    const rate = (leadMax / LEAD_RELEASE_MS) * dtMs; // linear: full lead in / out over 160 ms
    m.leadX += Math.max(-rate, Math.min(rate, gx - m.leadX));
    m.leadY += Math.max(-rate, Math.min(rate, gy - m.leadY));
  }
  if (o.snap) { m.leadX = 0; m.leadY = 0; m.travelMs = 0; }
  const tx = o.tx + m.leadX, ty = o.ty + m.leadY;
  if (o.snap || !m.init) { m.x = tx; m.y = ty; m.init = true; return m; }
  const a = 1 - Math.exp(-dtMs / FOLLOW_TAU_MS);
  m.x += (tx - m.x) * a;
  m.y += (ty - m.y) * a;
  if (Math.abs(tx - m.x) < 0.01) m.x = tx;
  if (Math.abs(ty - m.y) < 0.01) m.y = ty;
  return m;
}

/**
 * One axis of the view's top-left (L) so the focus sits on the aim point,
 * respecting world limits; a world narrower than the view is centred in the
 * play area instead.
 * @param focus L · aimCss px (aim offset from the canvas edge) · s CSS px per L
 * viewCss canvas extent px · worldL world extent L · areaStartCss/areaLenCss play area
 */
export function viewAxis(focus, aimCss, s, viewCss, worldL, areaStartCss, areaLenCss) {
  const vw = viewCss / s;
  if (worldL * s <= areaLenCss) return worldL / 2 - (areaStartCss + areaLenCss / 2) / s;
  const t = focus - aimCss / s;
  if (worldL <= vw) return worldL / 2 - vw / 2;
  return Math.max(0, Math.min(worldL - vw, t));
}

// ═══ PERFORMANCE TIERS (§1 Frame budget) ═══

export const TIERS = [
  { id: 0, decor: 1, reflections: true, densityCap: 3, groundRaster: 64, halo: true, castShadows: true, pools: 8 },
  { id: 1, decor: 0.5, reflections: false, densityCap: 3, groundRaster: 64, halo: true, castShadows: true, pools: 8 },
  { id: 2, decor: 0.5, reflections: false, densityCap: 2, groundRaster: 48, halo: false, castShadows: true, pools: 4 },
  { id: 3, decor: 0.5, reflections: false, densityCap: 1.5, groundRaster: 48, halo: false, castShadows: false, pools: 4 },
];

/**
 * Tier controller (pure). feed(intervalMs, workMs, active) every frame;
 * onCut() at a covered map change returns the tier to apply now.
 * Down: 60 consecutive active frames averaging > 18 ms → tier 1 at once;
 * further steps are queued for the next covered change. Up: one tier at a
 * cut after 10 s with work under 15 ms.
 */
export function createTierController(start = 0, { locked = false } = {}) {
  const c = { tier: start, pending: start, locked, run: 0, sum: 0, goodMs: 0, slow: 0, log: [] };
  c.feed = (intervalMs, workMs, active = true) => {
    if (c.locked || !active || !(intervalMs > 0)) { c.run = 0; c.sum = 0; c.slow = 0; return c.tier; }
    if (intervalMs > 100) {
      // one long frame is a hitch (tab switch, GC); three in a row are the device (E-3)
      c.slow = (c.slow || 0) + 1;
      if (c.slow < 3) return c.tier;
      intervalMs = Math.min(intervalMs, 250);
    } else c.slow = 0;
    c.run++; c.sum += intervalMs;
    if (workMs < 15) c.goodMs += intervalMs; else c.goodMs = 0;
    // a clearly slow device (> 2× budget) is judged after 20 frames, not 60
    const need = c.sum / c.run > 36 ? 20 : 60;
    if (c.run >= need) {
      const avg = c.sum / c.run;
      c.run = 0; c.sum = 0;
      if (avg > 18) {
        c.goodMs = 0;
        if (c.tier === 0) { c.tier = 1; c.pending = Math.max(c.pending, 1); c.log.push({ at: 'frame', tier: 1, avg }); }
        else if (c.pending < 3) { c.pending = Math.max(c.pending, c.tier) + 1; c.log.push({ at: 'queued', tier: c.pending, avg }); }
        // far over budget: do not wait for a covered cut (it may be minutes away)
        if (avg > 36 && c.pending > c.tier) { c.tier = c.pending; c.log.push({ at: 'now', tier: c.tier, avg }); }
      }
    }
    return c.tier;
  };
  c.onCut = () => {
    if (c.locked) return c.tier;
    if (c.pending > c.tier) c.tier = c.pending;
    else if (c.tier > 0 && c.goodMs >= 10000) { c.tier--; c.pending = c.tier; c.goodMs = 0; c.log.push({ at: 'cut', tier: c.tier, restored: true }); }
    return c.tier;
  };
  c.set = (t) => { c.tier = c.pending = Math.max(0, Math.min(3, t | 0)); c.run = c.sum = c.goodMs = 0; return c.tier; };
  return c;
}

// ═══ CACHES (§1 Frame budget) ═══

export const MiB = 1024 * 1024;
export const BUDGET = { ground: 28 * MiB, actors: 20 * MiB, effects: 8 * MiB };

/** LRU by bytes. onEvict(key, value) is called for every dropped entry. */
export class LruCache {
  constructor(budget, onEvict = null) { this.budget = budget; this.onEvict = onEvict; this.map = new Map(); this.bytes = 0; }
  get size() { return this.map.size; }
  has(key) { return this.map.has(key); }
  get(key) {
    const e = this.map.get(key);
    if (!e) return undefined;
    this.map.delete(key); this.map.set(key, e); // most recent last
    return e.value;
  }
  peek(key) { return this.map.get(key)?.value; }
  set(key, value, bytes = 0, pinned = null) {
    if (this.map.has(key)) this.delete(key);
    this.map.set(key, { value, bytes });
    this.bytes += bytes;
    this.trim(pinned);
    return value;
  }
  /** Drop least-recently-used entries until under budget (never the newest or a pinned key). */
  trim(pinned = null) {
    for (const [k] of this.map) {
      if (this.bytes <= this.budget || this.map.size <= 1) break;
      if (pinned && pinned(k)) continue;
      this.delete(k);
    }
  }
  delete(key) {
    const e = this.map.get(key);
    if (!e) return false;
    this.map.delete(key);
    this.bytes -= e.bytes;
    this.onEvict?.(key, e.value);
    return true;
  }
  clear(filter = null) { for (const k of [...this.map.keys()]) if (!filter || filter(k)) this.delete(k); }
  keys() { return [...this.map.keys()]; }
}

/** Bytes of one ground chunk at a raster (8×8 tiles + 2 A bleed each side). */
export function chunkBytes(raster = GROUND_RASTER) {
  const side = chunkCanvasSide(raster);
  return side * side * 4;
}
export function chunkCanvasSide(raster = GROUND_RASTER) {
  return CHUNK_TILES * raster + 2 * Math.ceil(CHUNK_BLEED_A * raster / A_PER_TILE);
}
/** Chunks needed to cover a view (tiles) plus one ring for the walking edge. */
export function chunksForView(viewTilesW, viewTilesH) {
  const cw = Math.ceil(viewTilesW / CHUNK_TILES) + 1, ch = Math.ceil(viewTilesH / CHUNK_TILES) + 1;
  return { visible: cw * ch, withEdge: (cw + 1) * (ch + 1) };
}

// ═══ CANVAS FACTORY ═══

let canvasFactory = null;
/** Tests inject (w, h) → canvas; the browser default uses document.createElement. */
export function setCanvasFactory(fn) { canvasFactory = fn; }
export function newCanvas(w, h) {
  const c = canvasFactory ? canvasFactory(w, h) : document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h));
  const ctx = c.getContext('2d');
  if (ctx) { ctx.imageSmoothingEnabled = true; if ('imageSmoothingQuality' in ctx) ctx.imageSmoothingQuality = 'high'; }
  return [c, ctx];
}

// ═══ SCENE CONTEXT (§2) ═══
// One shared object, updated by the renderer once per frame (no allocation).
// Art may read it while drawing live layers; bakes must not depend on
// per-frame fields (time, night): night looks come from emissive masks.

export const SUN = { x: 0.42, y: 0.28, capA: [58, 39] };
export const CAST = { color: '#213858', day: 0.23, cloudy: 0.14, night: 0.09, mergeCap: 0.32 };
export const CONTACT = { color: [20, 36, 60], stops: [[0, 0.43], [0.48, 0.21], [1, 0]] };
export const SUN_LENGTH = { noon: 0.65, day: 1, sunset: 1.45, indoors: 0.45 };

export const scene = {
  t: 0, dt: 0,
  tileCss: 32,          // CSS px per tile
  k: 2,                 // backing px per L (the world transform's scale)
  density: 1,           // backing px per CSS px
  raster: 64,           // cutout raster tier in use (64/96/128)
  groundRaster: 64,     // ground raster (64, or 48 on low tiers)
  tier: 0,
  decor: 1,             // decorative count multiplier (tier 1+: 0.5)
  reflections: true,    // secondary reflections allowed
  reducedMotion: false,
  night: 0,             // 0 day … 1 full night (eased)
  interior: false,
  sealed: false,        // a sealed room (no weather, no sun)
  mapId: 'world',
  region: null,
  atmosphere: null,     // the resolved atmosphere (js/game/atmosphere.js)
  sun: { x: SUN.x, y: SUN.y, len: 1 },  // shadow vector per L of standing height = (x, y) × len
  cast: { color: CAST.color, alpha: CAST.day },
  touch: false,
};

// ═══ REGISTRIES ═══
// One map per kind. Art modules call register*() at import; the renderer
// and the facade look up with art*(). Registering twice replaces (last wins).

const REG = {
  ground: new Map(), edge: new Map(), object: new Map(), building: new Map(), landmark: new Map(),
  look: new Map(), animal: new Map(), vehicle: new Map(), duelist: new Map(), portrait: new Map(),
  light: new Map(), lightSource: new Map(), cue: new Map(),
};
const HOOKS = { sun: null, grade: null, weather: null, decorate: null, light: null };
let regVersion = 0;
/** Bumped on every registration; caches keyed on it rebuild. */
export const registryVersion = () => regVersion;

function req(spec, kind, id, ...fields) {
  if (!spec || typeof spec !== 'object') throw new TypeError(`[art] ${kind} ${id}: spec must be an object`);
  for (const f of fields) if (spec[f] == null) throw new TypeError(`[art] ${kind} ${id}: missing ${f}`);
}
function put(kind, id, spec) { REG[kind].set(id, spec); regVersion++; return spec; }

/**
 * GROUND (Owner B · terrain.js). One painter per ground code.
 * spec = { base(ctx, t), edge?(ctx, t), priority?, animate?, front? }
 *   ctx is in A with the origin at the tile's top-left; 64 A per side.
 *   t is a TileContext (see makeTileContext).
 */
export function registerGround(code, spec) { req(spec, 'ground', code, 'base'); return put('ground', code, { priority: 10, ...spec }); }
/**
 * EDGE (Owner B · shores.js). A transition painter run in the edge pass for
 * every tile where applies(t) is true, after all bases, by priority.
 * spec = { priority, applies(t) → bool, draw(ctx, t) }
 */
export function registerEdge(id, spec) { req(spec, 'edge', id, 'applies', 'draw'); return put('edge', id, { priority: 10, ...spec }); }
/** OBJECT (Owner C · plants.js, props.js). spec = ArtSpec. id = an O code. */
export function registerObject(id, spec) { req(spec, 'object', id, 'size', 'pivot', 'draw'); return put('object', id, spec); }
/** BUILDING STYLE (Owner C · buildings.js). spec = BuildingSpec. id = building.style. */
export function registerBuildingStyle(style, spec) { req(spec, 'building', style, 'draw'); return put('building', style, spec); }
/** LANDMARK (Owner C · buildings.js): one named building (building.landmark ?? building.id ?? name). */
export function registerLandmark(id, spec) { req(spec, 'landmark', id, 'draw'); return put('landmark', id, spec); }
/** LOOK (Owner D · people.js). A LOOKS key's field sheet. spec = LookSpec. */
export function registerLook(key, spec) { req(spec, 'look', key, 'draw'); return put('look', key, { cell: [64, 80], pivot: [32, 80], pad: 8, frames: 3, ...spec }); }
/** ANIMAL (Owner D · animals.js). A LOOKS `kind` (goose, raccoon…) or a look key. spec = LookSpec. */
export function registerAnimal(kind, spec) { req(spec, 'animal', kind, 'draw'); return put('animal', kind, { cell: [64, 80], pivot: [32, 80], pad: 8, frames: 3, ...spec }); }
/** VEHICLE (Owner C · transit.js): 'car' | 'train' | 'plane' | 'ferry' | 'boat' | 'kayak' | 'surfboard' | … spec = ArtSpec. */
export function registerVehicle(id, spec) { req(spec, 'vehicle', id, 'size', 'pivot', 'draw'); return put('vehicle', id, spec); }
/** DUELLIST (Owner D · duelists.js). Battle figure masters. spec = DuelistSpec. */
export function registerDuelist(id, spec) { req(spec, 'duelist', id, 'draw'); return put('duelist', id, { size: [320, 480], pivot: [160, 480], poses: ['rest', 'gather', 'follow', 'recoil'], ...spec }); }
/** PORTRAIT (Owner D · portraits.js). Speech / card busts. spec = { size, draw(ctx, a), expressions? } */
export function registerPortrait(look, spec) { req(spec, 'portrait', look, 'size', 'draw'); return put('portrait', look, spec); }
/** LIGHT KIND (Owner E · light.js). spec = LightSpec (pool, halo, flicker). */
export function registerLight(kind, spec) { req(spec, 'light', kind, 'pool'); return put('light', kind, spec); }
/** Which object codes / building windows emit which light kind. offset in A from the object's pivot. */
export function registerLightSource(objectId, kind, offsetA = [0, 0]) { return put('lightSource', objectId, { kind, offset: offsetA }); }
/** CUE (Owner C props / D emotes): 'prompt' | 'prompt_photo' | 'duel' | 'duel_done' | 'marker' | 'item' | 'capsule_visited' | 'capsule_planned' | 'emote:!' | … spec = ArtSpec. */
export function registerCue(id, spec) { req(spec, 'cue', id, 'size', 'pivot', 'draw'); return put('cue', id, spec); }

/** Sun hook (Owner E): (atmosphere, scene) → { len, alpha } overriding the shadow length / cast opacity. */
export function registerSunHook(fn) { HOOKS.sun = fn; regVersion++; }
/** Grade pass (Owner E): (ctx, view, scene) → draws the time-of-day grade in place of the built-in one. Return false to fall back. */
export function registerGradePass(fn) { HOOKS.grade = fn; regVersion++; }
/** Weather pass (Owner E): (ctx, view, scene) → draws mist / rain / snow / stars in place of the built-in ones. Return false to fall back. */
export function registerWeatherPass(fn) { HOOKS.weather = fn; regVersion++; }
/**
 * Light model (Owner E): registering one retires the renderer's legacy night
 * (navy fill, the player / pickup / photo / duellist holes, per-pane circles
 * and the additive glow pass; midpass order A/F 1). Every pass is optional:
 *   ground(ctx, view, lights, scene)   after ground, marks and set-piece floors, before
 *                                      the shadow pass and any body: the receiving-ground
 *                                      response (lamp and fire pools on the ground)
 *   exposure(ctx, view, lights, scene) after weather and grade: the night exposure, once
 *   after(ctx, view, lights, scene)    after the emissive masks, before stars, rain,
 *                                      scripted apertures and cues
 * ctx carries the world transform (L); view is the weather/grade view. lights =
 * { lamps, bonfires, windows, near, nearN, player: { x, y } }: lamps / bonfires are
 * { x, y, kind, seed? } in world L, windows { x, y, w, h, hd, lighthouse } in L,
 * near[0..nearN) are lamp indices nearest the player (the tier's pool budget).
 * From exposure onward, actors[0..actorN) and props[0..propN) hold this frame’s
 * surfaces. actorX/Y and propX/Y are world pivots in L. propKind is 1 for
 * buildings and 2 for tall objects. Both counts start at zero in ground.
 * Indoors the passes still run (scene.interior / scene.sealed tell you where).
 */
export function registerLightModel(model) { HOOKS.light = model || null; regVersion++; }
export const hooks = HOOKS;

export const artGround = (code) => REG.ground.get(code) || null;
export const artEdges = () => REG.edge;
export const artObject = (id) => REG.object.get(id) || null;
export const artBuilding = (b) => (b && ((b.landmark != null && REG.landmark.get(b.landmark)) || (b.id != null && REG.landmark.get(b.id)) || REG.building.get(b.style))) || null;
export const artLook = (key, kind = null) => REG.look.get(key) || (kind && REG.animal.get(kind)) || REG.animal.get(key) || null;
export const artVehicle = (id) => REG.vehicle.get(id) || null;
export const artDuelist = (id) => REG.duelist.get(id) || null;
export const artPortrait = (look) => REG.portrait.get(look) || null;
export const artLight = (kind) => REG.light.get(kind) || null;
export const artLightSource = (objectId) => REG.lightSource.get(objectId) || null;
export const artCue = (id) => REG.cue.get(id) || null;
export const registered = (kind) => [...(REG[kind]?.keys() || [])];

// ═══ TILE CONTEXT (ground painters) ═══

/**
 * The context handed to ground and edge painters. One object is reused per
 * chunk build (do not keep it). Fields:
 *   x, y        tile coordinates · g ground code · A 64
 *   seed        integer seed from the world position (the old drawGround seed)
 *   hash(salt)  deterministic [0,1) per tile and salt (tileHash)
 *   at(dx, dy)  neighbour ground code (outside the map: the map's `outside` code)
 *   obj(dx, dy) neighbour object code
 *   wx, wy      the tile's top-left in world A (x*64, y*64): seed noise from these for seamless fields
 *   map, region, world
 */
export function makeTileContext(world) {
  const t = {
    x: 0, y: 0, g: 0, A: A_PER_TILE, seed: 0, wx: 0, wy: 0, world, map: world?.id || 'world', region: null,
    hash(salt = 0) { return tileHash(t.x, t.y, salt); },
    at(dx, dy) { return world.groundAt(t.x + dx, t.y + dy); },
    obj(dx, dy) { return world.objectAt ? world.objectAt(t.x + dx, t.y + dy) : 0; },
    set(x, y) {
      t.x = x; t.y = y; t.g = world.groundAt(x, y);
      t.seed = (x * 73856093) ^ (y * 19349663);
      t.wx = x * A_PER_TILE; t.wy = y * A_PER_TILE;
      t.region = world.regionAt ? world.regionAt(x, y) : (world.region || null);
      return t;
    },
  };
  return t;
}

// ═══ SURFACES ═══
//
// A Surface is a baked cutout plus the metadata that places it:
//   canvas, sx, sy, sw, sh   source rectangle in canvas px
//   pxPerA                   canvas px per A
//   pivot  { x, y }          A, inside the source rect (ground contact)
//   bounds { x, y, w, h }    L, the drawn rect relative to the world pivot
//   emissive                 canvas | null (same rect), lit additively at night
//   shadow                   { contact: [rxA, ryA] | null, cast: bool } | null
//   fallback                 true when drawn from the legacy pixel art
//   anchors                  { name: [xA, yA] } pivot-relative extra points (board face, windows…)
// World width comes from bounds, never from the source width.

/** Make the surface metadata for a canvas region. */
export function surface(canvas, { sx = 0, sy = 0, sw = canvas.width, sh = canvas.height, pxPerA = 1, pivot, emissive = null, shadow = null, fallback = false, anchors = null, key = '' }) {
  const bounds = {
    x: aToL(-pivot.x), y: aToL(-pivot.y),
    w: aToL(sw / pxPerA), h: aToL(sh / pxPerA),
  };
  return { canvas, sx, sy, sw, sh, pxPerA, pivot: { x: pivot.x, y: pivot.y }, bounds, emissive, shadow, fallback, anchors, key, silhouette: null };
}

/**
 * Bake an ArtSpec into a surface.
 * ArtSpec = { size: [wA, hA], pivot: [xA, yA], draw(ctx, a), emissive?(ctx, a), variants?, frames?, fps?, shadow?, anchors? }
 * a = { variant, frame, seed, raster, A: 64, ...extra }
 */
export function bake(spec, { variant = 0, frame = 0, seed = 0, raster = 64, extra = null, key = '' } = {}) {
  const size = typeof spec.size === 'function' ? spec.size(extra || {}) : spec.size;
  const pivot = typeof spec.pivot === 'function' ? spec.pivot(extra || {}) : spec.pivot;
  const sc = raster / A_PER_TILE;
  const w = size[0] + PAD_A * 2, h = size[1] + PAD_A * 2;
  const [c, ctx] = newCanvas(w * sc, h * sc);
  const a = { variant, frame, seed, raster, A: A_PER_TILE, size, ...(extra || {}) };
  ctx.save(); ctx.scale(sc, sc); ctx.translate(PAD_A, PAD_A);
  const out = spec.draw(ctx, a) || null;
  ctx.restore();
  let em = null;
  if (spec.emissive) {
    let ectx;
    [em, ectx] = newCanvas(w * sc, h * sc);
    ectx.save(); ectx.scale(sc, sc); ectx.translate(PAD_A, PAD_A);
    spec.emissive(ectx, a);
    ectx.restore();
  }
  const anchors = out?.anchors || (typeof spec.anchors === 'function' ? spec.anchors(a) : spec.anchors) || null;
  const s = surface(c, {
    pxPerA: sc, pivot: { x: pivot[0] + PAD_A, y: pivot[1] + PAD_A }, emissive: em,
    shadow: spec.shadow === undefined ? { contact: [Math.min(26, size[0] * 0.26), Math.min(8, size[0] * 0.075)], cast: true } : spec.shadow,
    anchors, key,
  });
  if (out?.windows) s.windows = out.windows; // building windows (A, pivot-relative)
  s.bytes = c.width * c.height * 4 * (em ? 2 : 1);
  return s;
}

/**
 * A surface from a legacy pixel-art canvas: upscaled ×(raster/16) nearest so
 * the old art keeps its crisp blocks, with the same placement as before.
 * pivotL = the legacy pivot in the legacy canvas's own pixels (L).
 */
export function legacySurface(legacy, pivotL, { raster = 64, sx = 0, sy = 0, sw = legacy.width, sh = legacy.height, shadow = null, key = '', anchorsL = null } = {}) {
  const sc = raster / A_PER_TILE;            // canvas px per A
  const up = A_PER_L * sc;                    // canvas px per legacy px
  const pad = Math.ceil(PAD_A * sc);
  const [c, ctx] = newCanvas(sw * up + pad * 2, sh * up + pad * 2);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(legacy, sx, sy, sw, sh, pad, pad, sw * up, sh * up);
  const pivot = { x: pad / sc + pivotL[0] * A_PER_L, y: pad / sc + pivotL[1] * A_PER_L };
  let anchors = null;
  if (anchorsL) { anchors = {}; for (const k in anchorsL) anchors[k] = [(anchorsL[k][0] - pivotL[0]) * A_PER_L, (anchorsL[k][1] - pivotL[1]) * A_PER_L]; }
  const s = surface(c, { pxPerA: sc, pivot, fallback: true, shadow, key, anchors });
  s.bytes = c.width * c.height * 4;
  return s;
}

/** Draw a surface with its pivot at world (wx, wy) L. ctx carries the world transform. */
export function drawSurface(ctx, s, wx, wy, flipX = false) {
  const b = s.bounds;
  if (!flipX) { ctx.drawImage(s.canvas, s.sx, s.sy, s.sw, s.sh, wx + b.x, wy + b.y, b.w, b.h); return; }
  ctx.save();
  ctx.translate(wx, wy); ctx.scale(-1, 1);
  ctx.drawImage(s.canvas, s.sx, s.sy, s.sw, s.sh, b.x, b.y, b.w, b.h);
  ctx.restore();
}

/** The surface's alpha silhouette (baked once, lazily), filled with one colour, at half resolution. */
export function silhouetteOf(s, color = CAST.color) {
  if (s.silhouette) return s.silhouette;
  const half = 0.5;
  const w = Math.max(1, Math.ceil(s.sw * half)), h = Math.max(1, Math.ceil(s.sh * half));
  const pad = 3; // the 3 A expanded fringe lives in this margin (in half-res px ≈ 3 A at raster 64 × 0.5 … close enough)
  const [c, ctx] = newCanvas(w + pad * 2, h + pad * 2);
  // fringe: the cutout shifted around a ring at 20%, then the core at 80%
  ctx.globalAlpha = 0.25;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.drawImage(s.canvas, s.sx, s.sy, s.sw, s.sh, pad + Math.cos(a) * pad, pad + Math.sin(a) * pad, w, h);
  }
  ctx.globalAlpha = 1;
  ctx.drawImage(s.canvas, s.sx, s.sy, s.sw, s.sh, pad, pad, w, h);
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.globalCompositeOperation = 'source-over';
  s.silhouette = { canvas: c, scale: half, pad };
  return s.silhouette;
}

// ═══ CHARACTER SHEETS ═══

/** Sheet rows, in the engine's order. */
export const DIRS4 = ['down', 'up', 'left', 'right'];

/**
 * Bake a LookSpec into one sheet canvas: rows = DIRS4, columns = spec.frames.
 * LookSpec = { cell: [64, 80], pivot: [32, 80], pad: 8, frames: 3 | 5, mirrorRight?, blink?, shadow?,
 *   draw(ctx, { dir, frame, look, A, raster }) }   — ctx in A, origin at the cell's top-left.
 * → { canvas, cells[row][col] (surfaces), bytes }
 */
export function bakeSheet(spec, { raster = 64, look = null, key = '' } = {}) {
  const [cw, ch] = spec.cell, pad = spec.pad ?? 8, cols = spec.frames || 3;
  const sc = raster / A_PER_TILE;
  const fw = cw + pad * 2, fh = ch + pad * 2;
  const [c, ctx] = newCanvas(fw * cols * sc, fh * DIRS4.length * sc);
  const shadow = spec.shadow === undefined ? { contact: [14, 5], cast: true } : spec.shadow;
  const cells = [];
  DIRS4.forEach((dir, row) => {
    const r = [];
    for (let col = 0; col < cols; col++) {
      ctx.save();
      ctx.scale(sc, sc);
      ctx.translate(col * fw + pad, row * fh + pad);
      if (dir === 'right' && spec.mirrorRight) { ctx.translate(cw, 0); ctx.scale(-1, 1); spec.draw(ctx, { dir: 'left', frame: col, look, A: A_PER_TILE, raster, mirrored: true }); }
      else spec.draw(ctx, { dir, frame: col, look, A: A_PER_TILE, raster });
      ctx.restore();
      r.push(surface(c, { sx: col * fw * sc, sy: row * fh * sc, sw: fw * sc, sh: fh * sc, pxPerA: sc, pivot: { x: pad + spec.pivot[0], y: pad + spec.pivot[1] }, shadow, key }));
    }
    cells.push(r);
  });
  return { canvas: c, cells, bytes: c.width * c.height * 4 };
}

/**
 * The legacy 3×4 pixel sheet as fallback surfaces (one upscaled canvas, nearest),
 * same placement: pivotL is the cell's ground point in legacy px ([8, 20] for 16×20).
 */
export function legacySheet(sheet, cellW, cellH, cols, rows, pivotL, { raster = 64, shadow = null, key = '' } = {}) {
  const sc = raster / A_PER_TILE, up = A_PER_L * sc, pad = Math.ceil(PAD_A * sc);
  const fw = cellW * up + pad * 2, fh = cellH * up + pad * 2;
  const [c, ctx] = newCanvas(fw * cols, fh * rows);
  ctx.imageSmoothingEnabled = false;
  const cells = [];
  for (let row = 0; row < rows; row++) {
    const r = [];
    for (let col = 0; col < cols; col++) {
      ctx.drawImage(sheet, col * cellW, row * cellH, cellW, cellH, col * fw + pad, row * fh + pad, cellW * up, cellH * up);
      r.push(surface(c, { sx: col * fw, sy: row * fh, sw: fw, sh: fh, pxPerA: sc, pivot: { x: pad / sc + pivotL[0] * A_PER_L, y: pad / sc + pivotL[1] * A_PER_L }, fallback: true, shadow, key }));
    }
    cells.push(r);
  }
  return { canvas: c, cells, bytes: c.width * c.height * 4 };
}

// ═══ POSES (§6) ═══

/** Sheet columns for a look: 0 neutral, 1 left contact, 2 right contact; with beats also 3 pass-after-left, 4 pass-after-right. */
export const POSE = { NEUTRAL: 0, LEFT: 1, RIGHT: 2, PASS_L: 3, PASS_R: 4 };
/**
 * Which sheet column to draw. frame is the engine's (0/1/2); step = { moving, k, parity }
 * for four-beat looks (reach on the first half, pass on the second).
 */
export function poseColumn(spec, frame, step = null, t = 0, seed = 0) {
  if (spec && spec.frames >= 5 && step && step.moving) {
    if (step.k < 0.5) return step.parity ? POSE.LEFT : POSE.RIGHT;
    return step.parity ? POSE.PASS_L : POSE.PASS_R;
  }
  if (spec && spec.blink != null && frame === 0 && !(step && step.moving)) {
    const period = 3.8 + tileHash(seed, 1, 77) * 2.6;
    if (((t + tileHash(seed, 2, 78) * period) % period) < 0.1) return spec.blink;
  }
  return frame;
}

// ═══ FALLBACK INVENTORY + DEBUG ═══

/** Debug switches (?hd=tint,list or window.__travels.hd.debug({...})). */
export const debug = { tint: false, list: false, freeze: null, noShadows: false, noLight: false };
const universe = { ground: new Set(), object: new Set(), building: new Set(), look: new Set(), animal: new Set(), vehicle: new Set(), duelist: new Set(), cue: new Set() };
const seenFallback = { ground: new Set(), object: new Set(), building: new Set(), look: new Set(), vehicle: new Set(), duelist: new Set(), cue: new Set() };

/** Declare the ids that must eventually have art (the renderer and facade fill this from tiles.js / LOOKS / maps). */
export function declareUniverse(kind, ids) { const u = universe[kind]; if (u) for (const id of ids) u.add(id); }
/** Record that something was just drawn from the legacy fallback. */
export function noteFallback(kind, id) { const s = seenFallback[kind]; if (s && !s.has(id)) s.add(id); }

const KIND_REG = { ground: 'ground', object: 'object', building: 'building', look: 'look', animal: 'animal', vehicle: 'vehicle', duelist: 'duelist', cue: 'cue' };
/**
 * What is still drawn from legacy art.
 * → { [kind]: { total, done, missing: [...ids], seen: [...ids drawn from fallback this session] }, remaining }
 */
export function fallbackInventory() {
  const out = {};
  let remaining = 0;
  for (const kind of Object.keys(universe)) {
    const reg = REG[KIND_REG[kind]];
    const ids = [...universe[kind]];
    const has = (id) => {
      if (reg.has(id)) return true;
      if (kind === 'look') return REG.animal.has(id);
      if (kind === 'building') return REG.landmark.has(id);
      return false;
    };
    const missing = ids.filter((id) => !has(id));
    remaining += missing.length;
    out[kind] = { total: ids.length, done: ids.length - missing.length, missing, seen: [...(seenFallback[kind] || [])] };
  }
  out.remaining = remaining;
  return out;
}
/** Test helper: forget the universe and every registration. */
export function _resetForTests() {
  for (const k in REG) REG[k].clear();
  for (const k in universe) universe[k].clear();
  for (const k in seenFallback) seenFallback[k].clear();
  HOOKS.sun = HOOKS.grade = HOOKS.weather = HOOKS.decorate = null;
  regVersion++;
}
