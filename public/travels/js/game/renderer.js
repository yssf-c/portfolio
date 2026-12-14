import { drawSight } from './sights.js';
// ═══════════════════════════════════════════════
// RENDERER — HD 2D canvas renderer (art direction §1, §2).
// The simulation stays on the 16-unit logical grid (L); art is authored at
// 64 A per tile and placed through surfaces that carry logical bounds and a
// pivot (js/game/art/core.js). One shared world transform (exact scale,
// translation rounded once to a device pixel) serves drawing, taps and
// projected overlays alike. Smoothing on; no integer zoom.
//  1. ground: 8×8-tile chunks rasterised at 64 (48 low tier) per tile,
//     LRU-cached by bytes, blitted on shared device-pixel boundaries
//  2. animated ground (water glints, tall grass, falls)
//  3. ground shadows: contact ovals + cast silhouettes along the sun vector
//  4. y-sorted objects, buildings, characters (feet-sorted)
//  5. particles · atmosphere (grade, night mask at ¼ res, emissive cores) · weather
//  6. gameplay cues (badges, prompt) above the lighting
// Anything without new art is drawn from the legacy pixel sprite through
// the same pipeline (right size, place and order), flagged as fallback.
// ═══════════════════════════════════════════════

import { G, O, TILE, TALL_OBJECTS } from './tiles.js';
import { tileHash } from './world.js';
import { resolveAtmosphere } from './atmosphere.js';
import { beamAngle, veilAt } from './visibility.js';
import * as Sprites from './sprites.js';
import {
  makeCanvas, drawGround, drawEdges, makeWaterGlints, makeObjectSprites, makeCapsule,
  makeSign, makeFerry, makeBuilding, makeCharacterSheet, CHAR_W, CHAR_H, DIRS, LOOKS,
} from './sprites.js';
import * as Art from './art/core.js';
import {
  A_PER_TILE, A_PER_L, CHUNK_TILES, LruCache, MiB, BUDGET, chunkCanvasSide, chunksForView,
  newCanvas, legacySurface, drawSurface, silhouetteOf, bake, scene, debug as hdDebug, noteFallback,
  artGround, artEdges, artObject, artBuilding, artLook, artVehicle, artCue, artLight, artLightSource,
  makeTileContext, registryVersion, poseColumn, hooks as artHooks, CONTACT, CAST, SUN, SUN_LENGTH,
} from './art/core.js';
// Art modules register on import (one per owner; see contracts.md)
import './art/terrain.js';
import './art/shores.js';
import './art/plants.js';
import './art/props.js';
import './art/buildings.js';
import './art/transit.js';
import './art/people.js';
import './art/animals.js';
import './art/portraits.js';
import './art/duelists.js';
import './art/light.js';

const WATER_OBJECTS = new Set([O.BOAT, O.YACHT, O.WHALE, O.SEASTACK]);
const O_BONFIRE = O.BONFIRE ?? 20;
// Shared fallback so render() never allocates a Set per frame
const EMPTY_SET = new Set();
const EMPTY_LIST = [];

// Drifting daytime cloud shadows: deterministic lobe shapes + motion
const CLOUD_RGB = 'rgb(20,35,70)';
const CLOUD_LOBES = [[0, 0, 28, 12], [-22, 4, 18, 9], [22, 3, 20, 10], [6, -7, 16, 8]];
const CLOUDS = [
  { x: 0.08, y: 0.16, s: 1.0, v: 5.0 },
  { x: 0.40, y: 0.52, s: 1.3, v: 3.8 },
  { x: 0.68, y: 0.26, s: 0.8, v: 6.2 },
  { x: 0.22, y: 0.80, s: 1.1, v: 4.4 },
  { x: 0.86, y: 0.66, s: 0.9, v: 5.4 },
];
const CLOUD_ALPHA = 0.085;
// Atmosphere
const RAIN_MAX = 280;        // preallocated rain pool (scaled by density + view size)
const RAIN_REF_AREA = 400 * 230; // world px² of a desktop view at full density
const RAIN_LENS = [5, 7, 10];
const MIST_RGB = 'rgb(214,230,234)';
const FOG_RGB = [176, 194, 190];
const FOG_CSS = 'rgb(176,194,190)';
const MIST_SPACING = 38;     // world px between mist bands
const STAR_N = 64;

// Pixel glyphs (row strings, 'X' = on)
const EMOTE_QUESTION = ['.XXXX.', 'XX..XX', '....XX', '..XXX.', '..XX..', '......', '..XX..'];
const EMOTE_HEART = ['.XX.XX.', 'XXXXXXX', 'XXXXXXX', '.XXXXX.', '..XXX..', '...X...'];
const EMOTE_CAMERA = ['..XXX...', 'XXXXXXXX', 'XX....XX', 'XX....XX', 'XX....XX', 'XXXXXXXX'];
const EMOTE_CAMERA_LENS = ['........', '......X.', '..XXXX..', '..X..X..', '..XXXX..', '........'];
const EMOTE_WAVE = ['.XX...XX', 'X..X.X..', '....X...'];
const EMOTE_NOTE = ['...XX..', '...X.X.', '...X..X', '...X...', '.XXX...', 'XXXX...', '.XX....'];
// Duel-challenge badge: crossed swords (blades + gold hilts) and a calm ✓
const DUEL_BLADES = ['X.....X', '.X...X.', '..X.X..', '...X...', '..X.X..', '.......', '.......'];
const DUEL_HILTS = ['.......', '.......', '.......', '.......', '.......', 'XX...XX', 'X.....X'];
const DUEL_CHECK = ['.....X', '....XX', 'X..XX.', 'XXXX..', '.XX...'];

const DIR_ROW = { down: 0, up: 1, left: 2, right: 3 };
const SHADOW_MAX = 512;      // casters per frame (preallocated)
const EMISSIVE_MAX = 256;    // emissive surfaces per frame
const ACT_MAX = 64;          // people sampled by the light model
const PROP_MAX = 64;         // roofs and crowns sampled by the light model
// gate-1 06: render-only offsets (L) for the seated bonfire group, so the silhouettes separate.
// Positions, triggers and facing are untouched; casts, contacts and E's actor samples follow the moved pivot.
// A units → L: ÷ A_PER_L (4). Warden (−13,−4) A, Crew (+9,0) A, Local 2 (−5,+5) A.
const SEAT_NUDGE = Object.freeze({
  warden_fire: [-13 / 4, -4 / 4],
  crew_fire: [9 / 4, 0],
  local2_fire: [-5 / 4, 5 / 4],
});
const POOL_MAX = 16;         // warm light pools per frame
const SPEC_BUDGET_MS = 1.5;  // speculative chunk work per frame
const FALLBACK_TINT = 'rgba(255,0,200,0.28)';
const PERSON_CONTACT = [14, 5]; // A radii under a walker (§2: 0.52 / 0.15 of base width)

export function createRenderer(canvas, initialWorld) {
  const ctx = canvas.getContext('2d', { alpha: false });
  let world = initialWorld;
  let W = world.w * TILE, H = world.h * TILE;
  // The world buffer can sit below device density (§1 Framing 2): let the
  // browser interpolate it, never pixel-double it
  if (canvas.style) canvas.style.imageRendering = 'auto';

  // ── Debug + tier switches: ?hd=tint,list,noshadow,nolight · ?tier=0..3 (locks the tier) ──
  const params = typeof location !== 'undefined' && location.search ? new URLSearchParams(location.search) : null;
  const hdFlags = ((params && params.get('hd')) || '').split(',');
  if (hdFlags.includes('tint')) hdDebug.tint = true;
  if (hdFlags.includes('list')) hdDebug.list = true;
  if (hdFlags.includes('noshadow')) hdDebug.noShadows = true;
  if (hdFlags.includes('nolight')) hdDebug.noLight = true;
  const frozen = hdFlags.find((f) => f.startsWith('freeze='));
  if (frozen) hdDebug.freeze = Number(frozen.slice(7)) || 0;
  const tierParam = params && params.get('tier');
  const tiers = Art.createTierController(tierParam != null ? Number(tierParam) || 0 : 0, { locked: tierParam != null });
  const applyTier = () => {
    const T = Art.TIERS[tiers.tier];
    scene.tier = T.id; scene.decor = T.decor; scene.reflections = T.reflections;
    scene.groundRaster = T.groundRaster;
  };
  applyTier();

  // ── Static ground: 8×8-tile chunks at the ground raster, one byte-budget LRU ──
  // Keys are numbers (no per-frame strings): world serial, raster, chunk x/y.
  const groundCache = new LruCache(BUDGET.ground);
  const worldSerials = new WeakMap();
  let worldSerial = 0, wid = 0;
  const ckey = (cx, cy) => ((wid * 2 + (scene.groundRaster === 48 ? 1 : 0)) * 64 + cy) * 64 + cx;
  let frameNo = 0;
  const pinVisible = (k) => { const c = groundCache.peek(k); return !!c && c.seen === frameNo; };
  let tileCtx = makeTileContext(world);
  let edgeList = [], edgeVer = -1;
  let job = null; // speculative chunk being built a row at a time
  let terrainOverlay = null;   // set piece: { covers(x, y), color? }
  let spOverlay = null;        // set piece drawing: { ground(ctx, view, t), figures(t), top(ctx, view, t) }
  // Chapter 6: a story's own scenery layer (the dreams' skies, the fridge's
  // glow): { ground, figures, air, top } like a set piece's, never cleared by one
  let decor = null;
  let board = null;            // the Arena scoreboard face (setBoard), null = the sprite's own
  let crowd = 0;               // the Arena crowd on the seats: 0 empty · 1 seated · 2 on its feet
  let vis = null;              // set piece: visibility spec (fog / dark + lights)
  const vc = { cx0: 0, cy0: 0, cx1: -1, cy1: -1 }; // visible chunk range
  function edgePasses() {
    if (edgeVer === registryVersion()) return edgeList;
    const list = [];
    for (let g = 0; g < 64; g++) { const a = artGround(g); if (a && a.edge) list.push({ priority: a.priority, ground: g, draw: a.edge, applies: null }); }
    for (const e of artEdges().values()) list.push({ priority: e.priority, ground: -1, draw: e.draw, applies: e.applies });
    list.sort((a, b) => a.priority - b.priority);
    edgeList = list; edgeVer = registryVersion();
    return list;
  }
  function newChunk(cx, cy) {
    const R = scene.groundRaster, side = chunkCanvasSide(R);
    const [c, cctx] = newCanvas(side, side);
    const tw = Math.min(CHUNK_TILES, world.w - cx * CHUNK_TILES), th = Math.min(CHUNK_TILES, world.h - cy * CHUNK_TILES);
    return { canvas: c, ctx: cctx, cx, cy, tw, th, R, bleed: (side - CHUNK_TILES * R) / 2, pass: 0, row: 0, done: false, seen: 0, world };
  }
  /** One unit of chunk work (a row of tiles, ring included, in the current pass). True when finished. */
  function chunkStep(ch) {
    if (ch.world !== world) { ch.done = true; return true; } // a job orphaned by a map cut
    const list = edgePasses();
    const nPass = 2 + list.length + (hdDebug.tint ? 1 : 0); // base · edges by priority · legacy edges · tint
    const x0 = ch.cx * CHUNK_TILES - 1, y0 = ch.cy * CHUNK_TILES - 1;
    const x1 = ch.cx * CHUNK_TILES + ch.tw, y1 = ch.cy * CHUNK_TILES + ch.th;
    const y = y0 + ch.row, p = ch.pass;
    const c = ch.ctx, sc = ch.R / A_PER_TILE, t = tileCtx;
    c.setTransform(sc, 0, 0, sc, ch.bleed - ch.cx * CHUNK_TILES * ch.R, ch.bleed - ch.cy * CHUNK_TILES * ch.R);
    if (y >= 0 && y < world.h) for (let x = Math.max(0, x0); x <= Math.min(world.w - 1, x1); x++) {
      t.set(x, y);
      const art = artGround(t.g);
      if (p === 0) {
        c.save();
        if (art) { c.translate(t.wx, t.wy); art.base(c, t); } else {
          c.scale(A_PER_L, A_PER_L);
          drawGround(c, t.g, x * TILE, y * TILE, t.seed, 0);
          noteFallback('ground', t.g);
        }
        c.restore();
      } else if (p <= list.length) {
        const e = list[p - 1];
        if (e.ground >= 0 ? e.ground === t.g : e.applies(t)) { c.save(); c.translate(t.wx, t.wy); e.draw(c, t); c.restore(); }
      } else if (p === list.length + 1) {
        if (!art) { c.save(); c.scale(A_PER_L, A_PER_L); drawEdges(c, world, x, y); c.restore(); }
      } else if (!art) { c.fillStyle = FALLBACK_TINT; c.fillRect(t.wx, t.wy, A_PER_TILE, A_PER_TILE); }
    }
    ch.row++;
    if (ch.row > y1 - y0) { ch.row = 0; ch.pass++; }
    if (ch.pass >= nPass) { ch.done = true; c.setTransform(1, 0, 0, 1, 0, 0); return true; }
    return false;
  }
  function chunkAt(cx, cy, sync) {
    const key = ckey(cx, cy);
    let ch = groundCache.get(key);
    if (!ch) { ch = newChunk(cx, cy); groundCache.set(key, ch, ch.canvas.width * ch.canvas.height * 4, pinVisible); }
    if (sync) { ch.seen = frameNo; while (!ch.done) chunkStep(ch); }
    return ch;
  }
  /** Drop cached ground (after a tile changes, e.g. a gate opening): the tile's chunk and any neighbour sharing its edge. */
  function invalidate(x, y) {
    job = null;
    if (x === undefined) { groundCache.clear(); return; }
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const cx = Math.floor((x + dx) / CHUNK_TILES), cy = Math.floor((y + dy) / CHUNK_TILES);
      if (cx >= 0 && cy >= 0) groundCache.delete(ckey(cx, cy));
    }
  }
  /** The next chunk worth building ahead: the ring around the view, travel direction first. */
  function nextSpeculative() {
    const dx = Math.sign(fm.leadX), dy = Math.sign(fm.leadY);
    for (let pass = 0; pass < 2; pass++) {
      for (let cy = vc.cy0 - 1; cy <= vc.cy1 + 1; cy++) for (let cx = vc.cx0 - 1; cx <= vc.cx1 + 1; cx++) {
        if (cx >= vc.cx0 && cx <= vc.cx1 && cy >= vc.cy0 && cy <= vc.cy1) continue;
        if (cx < 0 || cy < 0 || cx * CHUNK_TILES >= world.w || cy * CHUNK_TILES >= world.h) continue;
        if (pass === 0 && !((dx > 0 && cx > vc.cx1) || (dx < 0 && cx < vc.cx0) || (dy > 0 && cy > vc.cy1) || (dy < 0 && cy < vc.cy0))) continue;
        const ch = groundCache.peek(ckey(cx, cy));
        if (ch && ch.done) continue;
        return ch || chunkAt(cx, cy, false);
      }
    }
    return null;
  }
  /** At most 1.5 ms of speculative chunk work this frame. */
  function speculate() {
    const t0 = performance.now();
    let worked = false;
    while (performance.now() - t0 < SPEC_BUDGET_MS) {
      if (!job || job.done) { job = nextSpeculative(); if (!job) break; }
      chunkStep(job);
      worked = true;
    }
    return worked;
  }

  // ── Art surfaces: baked art and legacy fallbacks, one byte-budget LRU ──
  const actorCache = new LruCache(BUDGET.actors);
  const legacyObjSurf = new Map(); // legacy canvas → fallback surface (small, cleared on raster change)
  const upTiles = new Map();       // legacy 16×16 animated frame → upscaled canvas
  let surfRaster = 0;
  function rasterChanged() { actorCache.clear(); legacyObjSurf.clear(); upTiles.clear(); sheets.clear(); }
  function legacyObject(spr, o) {
    let s = legacyObjSurf.get(spr);
    if (!s) {
      s = legacySurface(spr, [8 - Math.floor((16 - spr.width) / 2), spr.height], {
        raster: scene.raster, shadow: TALL_OBJECTS.has(o) ? { contact: null, cast: true } : null,
      });
      legacyObjSurf.set(spr, s);
    }
    return s;
  }
  /** The surface for object code o at tile (x, y): registered art, else the legacy sprite. */
  function objectSurface(o, x, y, t, legacy) {
    const spec = artObject(o);
    if (spec) {
      const variants = spec.variants || 1, frames = spec.frames || 1;
      const h = tileHash(x, y, 31);
      const v = variants > 1 ? Math.floor(h * variants) : 0;
      const f = frames > 1 ? Math.floor((reducedMotion ? 0 : t) * (spec.fps || 8) + (spec.desync === false ? 0 : h * frames)) % frames : 0;
      // C1-1: an optional regional species (0–63) joins the cache key and reaches the bake as a.kind
      const kd = spec.kind ? (spec.kind({ region: world.regionAt ? world.regionAt(x, y) : (world.region || null), map: world.id || null, x, y, world }) | 0) & 63 : 0;
      const key = o * 4096 + v * 64 + f + kd * 16777216;
      let s = actorCache.get(key);
      if (!s) { s = bake(spec, { variant: v, frame: f, seed: v, raster: scene.raster, extra: kd ? { kind: kd } : null }); actorCache.set(key, s, s.bytes); }
      return s;
    }
    noteFallback('object', o);
    return legacy ? legacyObject(legacy, o) : null;
  }
  // Reuse the same regional description for sizing, windows, the bake and live layers.
  // Its identity is also the surface key, so a building reused on another map gets fresh art.
  const buildingArgs = new WeakMap();
  function buildingSpecArgs(b) {
    const region = world.regionAt ? world.regionAt(b.x, b.y) : (world.region || null);
    let args = buildingArgs.get(b);
    if (!args || args.region !== region || args.map !== world.id) {
      args = { b, w: b.w, h: b.h, variant: b.variant || 0, style: b.style, region, map: world.id };
      buildingArgs.set(b, args);
    }
    return args;
  }
  function buildingSize(spec, args) {
    if (spec.size) return typeof spec.size === 'function' ? spec.size(args) : spec.size;
    return [args.w * A_PER_TILE, args.h * A_PER_TILE + (spec.extraTop || 0)];
  }
  /** Surface for a building: its landmark / style art, else the legacy sprite. Pivot = the footprint's bottom-left. */
  function buildingSurface(b) {
    const args = buildingSpecArgs(b);
    let s = actorCache.get(args);
    if (s) return s;
    const spec = artBuilding(b);
    if (spec) {
      const size = buildingSize(spec, args);
      s = bake({ ...spec, size, pivot: spec.pivot ? (typeof spec.pivot === 'function' ? spec.pivot(args) : spec.pivot) : [0, size[1]] },
        { raster: scene.raster, extra: args, variant: args.variant });
      if (spec.shadow === undefined) s.shadow = { contact: null, cast: true };
    } else {
      noteFallback('building', b.style);
      const spr = buildingSprites.get(b);
      s = legacySurface(spr.canvas, [0, b.h * TILE], { raster: scene.raster, shadow: { contact: null, cast: true } });
    }
    actorCache.set(args, s, s.bytes);
    return s;
  }
  // Character sheets: look → { spec, cells[row][col], fallback }
  const sheets = new Map();
  function sheetFor(look) {
    let sh = sheets.get(look);
    if (sh) return sh;
    const L = LOOKS[look];
    const spec = artLook(look, L && L.kind);
    if (spec) sh = { spec, ...Art.bakeSheet(spec, { raster: scene.raster, look: L || null, key: look }) };
    else sh = { spec: null, ...Art.legacySheet(sheet(look), CHAR_W, CHAR_H, 3, 4, [8, 20], { raster: scene.raster, shadow: { contact: PERSON_CONTACT, cast: true } }) };
    sheets.set(look, sh);
    return sh;
  }
  function upTile(c16) {
    let u = upTiles.get(c16);
    if (!u) {
      const R = scene.raster;
      let uc;
      [u, uc] = newCanvas(R * c16.width / TILE, R * c16.height / TILE);
      uc.imageSmoothingEnabled = false;
      uc.drawImage(c16, 0, 0, u.width, u.height);
      upTiles.set(c16, u);
    }
    return u;
  }
  // Live ground animation (registered `animate`): cached per code, variant, frame
  const animCache = new Map();
  function animTile(g, spec, x, y, t) {
    const an = spec.animate;
    const v = an.variants > 1 ? Math.floor(tileHash(x, y, 41) * an.variants) : 0;
    const f = Math.floor((reducedMotion ? 0 : t) * (an.fps || 6) + tileHash(x, y, 42) * an.frames) % an.frames;
    const key = g * 4096 + v * 64 + f;
    let c = animCache.get(key);
    if (!c) {
      const R = scene.raster, sc = R / A_PER_TILE;
      let cc;
      [c, cc] = newCanvas(R, R);
      cc.scale(sc, sc);
      tileCtx.set(x, y);
      an.draw(cc, tileCtx, f, v);
      animCache.set(key, c);
    }
    return c;
  }

  // Legacy animated tile frames (fallbacks until Owner B registers `animate`)
  const tallFrames = [0, 1].map((f) => { const [c, c2] = makeCanvas(16, 16); drawGround(c2, G.TALL, 0, 0, 1, f); return c; });
  const fallFrames = [0, 1, 2, 3].map((f) => { const [c, c2] = makeCanvas(16, 16); drawGround(c2, G.WATERFALL, 0, 0, 1, f); return c; });
  const flowerFrames = new Map();
  const glints = makeWaterGlints();

  const objects = makeObjectSprites();
  const capsules = { visited: makeCapsule('visited'), planned: makeCapsule('planned') };
  const signSprite = makeSign();
  const ferrySprite = makeFerry();
  const legacySheets = {};
  const sheet = (look) => (legacySheets[look] ||= makeCharacterSheet(look));
  const buildingSpriteCache = new Map(); // building → legacy sprite (kept across map switches)
  let buildingSprites = new Map();
  let bonfireFrames = null;
  if (typeof Sprites.makeBonfireFrames === 'function') {
    try {
      const f = Sprites.makeBonfireFrames();
      if (Array.isArray(f) && f.length) bonfireFrames = f;
    } catch { bonfireFrames = null; }
  }
  const clouds = CLOUDS.map(makeCloudShadow);
  // Every id the fallback inventory must eventually cover
  Art.declareUniverse('ground', Object.values(G));
  Art.declareUniverse('object', Object.keys(objects).map(Number).filter((o) => o > 0));
  Art.declareUniverse('look', Object.keys(LOOKS));
  Art.declareUniverse('vehicle', ['car', 'train', 'plane', 'ferry', 'boat', 'kayak', 'surfboard']);
  Art.declareUniverse('cue', ['prompt', 'prompt_photo', 'duel', 'duel_done', 'item', 'capsule_visited', 'capsule_planned', 'marker', 'photo_spot', 'emote:!', 'emote:?', 'emote:heart', 'emote:camera', 'emote:shiver', 'emote:music']);

  // ── Atmosphere: region weather, colour grade, forced time of day ──
  // Resolved only when its inputs change (region, look, override, map);
  // per frame only plain numbers are eased and preallocated pools drawn.
  const mq = typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  let reducedMotion = !!(mq && mq.matches);
  if (mq) {
    const onMq = (e) => { reducedMotion = !!e.matches; };
    if (mq.addEventListener) mq.addEventListener('change', onMq);
    else if (mq.addListener) mq.addListener(onMq);
  }
  let atmoOverride = null, atmoDirty = true, atmoInstant = true;
  let atmoRegion = null, atmoLook = null, atmoInterior = false;
  let atmo = resolveAtmosphere({});
  let prevGrade = null, prevWash = null, prevTint = null, gradeMix = 1;
  const lv = { rain: 0, mist: 0, fog: 0, sightK: 0, sightR: 0, wind: 0, clouds: 1, stars: 0, depth: 0.66 };
  let flash = 0, flashCool = 3, lastOx = NaN, lastOy = NaN;
  const rainX = new Float32Array(RAIN_MAX), rainY = new Float32Array(RAIN_MAX), rainV = new Float32Array(RAIN_MAX);
  const rainLand = new Float32Array(RAIN_MAX), rainS = new Float32Array(RAIN_MAX), rainK = new Uint8Array(RAIN_MAX);
  let rainSprites = makeRainSprites(0);
  const splashSprite = makeSplash();
  const mistBands = [0, 1, 2].map(makeMistBand);
  let fogHole = null;
  const starU = new Float32Array(STAR_N), starV = new Float32Array(STAR_N), starP = new Float32Array(STAR_N);
  for (let i = 0; i < STAR_N; i++) { starU[i] = tileHash(i, 7, 91) * 4096; starV[i] = tileHash(i, 11, 92) * 4096; starP[i] = 0.6 + tileHash(i, 3, 93) * 2.4; }

  // ── Per-map indexes (rebuilt by setWorld, cached per map id) ──
  let photoSpots, byRow, npcRows, npcDirty, duelRows, duelDirty, lamps, bonfires, windows;
  const mapCache = new Map();
  function sealedRoom(w) { return !!w.interior && !w.sky && (w.outside === G.INWALL); }
  function loadWorld(next) {
    world = next;
    W = world.w * TILE; H = world.h * TILE;
    if (!worldSerials.has(world)) worldSerials.set(world, ++worldSerial);
    wid = worldSerials.get(world);
    tileCtx = makeTileContext(world);
    job = null;
    animCache.clear();
    scene.mapId = world.id || 'world';
    scene.interior = !!world.interior;
    scene.sealed = sealedRoom(world);
    const cached = mapCache.get(world.id || 'world');
    if (cached && cached.world === world) {
      ({ photoSpots, byRow, npcRows, npcDirty, duelRows, duelDirty, lamps, bonfires, windows, buildingSprites } = cached);
      return;
    }
    buildingSprites = new Map(world.buildings.map((b) => {
      let spr = buildingSpriteCache.get(b);
      if (!spr) { spr = makeBuilding(b); buildingSpriteCache.set(b, spr); }
      return [b, spr];
    }));
    Art.declareUniverse('building', world.buildings.map((b) => b.style));
    photoSpots = Array.isArray(world.photoSpots) ? world.photoSpots : [];
    // Index everything by the row it stands on (for painter's order)
    byRow = Array.from({ length: world.h }, () => []);
    for (const b of world.buildings) byRow[b.y + b.h - 1].push({ kind: 'building', b });
    for (const s of world.signs) byRow[s.y].push({ kind: 'sign', s });
    for (const f of world.ferries) byRow[f.y].push({ kind: 'ferry', f });
    for (const s of world.stickers) byRow[s.y].push({ kind: 'sticker', s });
    for (const it of world.items || []) if (!it.hidden) byRow[it.y].push({ kind: 'item', it });
    // Reused per-frame NPC row buckets (no per-frame Map/array churn)
    npcRows = Array.from({ length: world.h }, () => []);
    npcDirty = [];
    // …and the same for duel trainers + route travellers
    duelRows = Array.from({ length: world.h }, () => []);
    duelDirty = [];
    // Light sources (world L): registered emitters (light.js), else lamps / bonfires
    lamps = [];
    bonfires = [];
    for (let y = 0; y < world.h; y++) for (let x = 0; x < world.w; x++) {
      const o = world.objectAt(x, y);
      if (!o) continue;
      const src = artLightSource(o);
      const kind = src ? src.kind : o === O.LAMP ? 'lamp' : o === O_BONFIRE ? 'bonfire' : null;
      if (!kind) continue;
      const off = src ? src.offset : null;
      const lx = x * TILE + 8 + (off ? off[0] / A_PER_L : 0);
      if (kind === 'bonfire') bonfires.push({ x: lx, y: off ? y * TILE + 16 + off[1] / A_PER_L : y * TILE + 9, seed: (x * 7 + y * 13) % 10, kind });
      else lamps.push({ x: lx, y: off ? y * TILE + 16 + off[1] / A_PER_L : y * TILE - 8, r: 44, kind });
    }
    windows = [];
    for (const b of world.buildings) {
      const spec = artBuilding(b);
      if (spec) {
        const wins = typeof spec.windows === 'function' ? spec.windows(buildingSpecArgs(b)) : null;
        const bx = b.x * TILE, by = (b.y + b.h) * TILE;
        if (wins) for (const w of wins) windows.push({ x: bx + w.x / A_PER_L, y: by + w.y / A_PER_L, w: w.w / A_PER_L, h: w.h / A_PER_L, lighthouse: b.style === 'lighthouse', hd: true });
        continue;
      }
      const spr = buildingSprites.get(b);
      for (const w of spr.windows) windows.push({ x: b.x * TILE + w.x, y: b.y * TILE + w.y, w: w.w, h: w.h, lighthouse: b.style === 'lighthouse' });
    }
    mapCache.set(world.id || 'world', { world, photoSpots, byRow, npcRows, npcDirty, duelRows, duelDirty, lamps, bonfires, windows, buildingSprites });
  }
  loadWorld(world);
  let found = EMPTY_SET; // picked-up route items (render skips them)

  // Screen-space buffers: night mask + set-piece veil at ¼ backing, cast shadows at ½
  let [light, lctx] = makeCanvas(64, 64);
  let [shadowBuf, sctx] = newCanvas(64, 64);
  // Contact shadow: one radial (§2: #14243C 43 / 21 / 0 % at 0 / 48 / 100 %)
  const contactSprite = (() => {
    const [c, cc] = newCanvas(64, 64);
    const g = cc.createRadialGradient(32, 32, 0, 32, 32, 32);
    for (const [at, a] of CONTACT.stops) g.addColorStop(at, 'rgba(' + CONTACT.color.join(',') + ',' + a + ')');
    cc.fillStyle = g; cc.fillRect(0, 0, 64, 64);
    return c;
  })();

  // ── Camera + framing (§1 Framing) ──
  // cam: x, y = world L at the canvas's top-left (unrounded); zoom = backing px per L
  const cam = { x: 0, y: 0, zoom: 3, vw: 0, vh: 0, dpr: 1, cssW: 0, cssH: 0, tileCss: 32, density: 1, room: false };
  const tr = { k: 3, e: 0, f: 0 };   // the shared transform (translation rounded once)
  const fm = Art.createFollow();
  let reserve = { top: 0, right: 0, bottom: 0, left: 0 };
  let area = Art.playArea(1, 1);
  const aim = { x: 0, y: 0, init: false };
  let leadFrozen = false;
  let framing = null; // { fit: {x0,y0,x1,y1}, maxTile, minTile, center: true } or null
  let night = document.documentElement.getAttribute('data-theme') !== 'day' ? 1 : 0;

  function computeFraming() {
    area = Art.playArea(cam.cssW, cam.cssH, reserve);
    let tile = Art.fieldTileCss(cam.cssW, cam.cssH);
    cam.room = false;
    if (framing && framing.fit) {
      const f = framing.fit, m = framing.margin ?? 0;
      tile = Art.fitTileCss(area.w, area.h, f.x1 - f.x0 + 1 + m * 2, f.y1 - f.y0 + 1 + m * 2, framing);
    } else if (scene.sealed) {
      const rt = Art.roomTileCss(area.w, area.h, world.w, world.h);
      // a sealed room fits whole when it can stay near field scale; long corridors keep field scale and follow
      if (rt && rt >= tile * 0.75) { tile = rt; cam.room = true; }
    }
    cam.tileCss = tile;
    const ratio = canvas.width / Math.max(1, cam.cssW);
    cam.zoom = (tile / TILE) * ratio;
    cam.vw = canvas.width / cam.zoom;
    cam.vh = canvas.height / cam.zoom;
    scene.tileCss = tile; scene.k = cam.zoom; scene.density = ratio;
    const raster = Art.rasterFor(cam.zoom * TILE);
    if (raster !== surfRaster) { surfRaster = raster; scene.raster = raster; rasterChanged(); }
    const cv = chunksForView(cam.vw / TILE, cam.vh / TILE);
    groundCache.budget = Math.max(BUDGET.ground, cv.withEdge * Art.chunkBytes(scene.groundRaster));
    groundCache.trim();
  }

  function resize() {
    const rect = canvas.getBoundingClientRect ? canvas.getBoundingClientRect() : null;
    const cssW = (rect && rect.width) || canvas.clientWidth || window.innerWidth;
    const cssH = (rect && rect.height) || canvas.clientHeight || window.innerHeight;
    const dpr = window.devicePixelRatio || 1;
    const density = Art.backingDensity(dpr, cssW, cssH, tiers.tier);
    const [bw, bh] = Art.backingSize(cssW, cssH, density);
    if (canvas.width !== bw) canvas.width = bw;
    if (canvas.height !== bh) canvas.height = bh;
    cam.cssW = cssW; cam.cssH = cssH; cam.density = density; cam.dpr = bw / cssW;
    computeFraming();
    [light, lctx] = newCanvas(Math.ceil(bw / 4), Math.ceil(bh / 4));
    [shadowBuf, sctx] = newCanvas(Math.ceil(bw / 2), Math.ceil(bh / 2));
    veil = null;
    ctx.imageSmoothingEnabled = true;
    if ('imageSmoothingQuality' in ctx) ctx.imageSmoothingQuality = 'high';
  }

  /**
   * Point the camera: focus (px, py) is a walker's top-left in L (its tile centre
   * is aimed). motion = { moving, dx, dy } feeds the travel lead.
   */
  function follow(px, py, dt, snap = false, motion = null) {
    if (!cam.cssW) return;
    const s = cam.tileCss / TILE;
    // speech / controls change the play area: the aim eases there over ~180 ms
    if (!aim.init || snap || reducedMotion) { aim.x = area.aimX; aim.y = area.aimY; aim.init = true; }
    else { const a = 1 - Math.exp(-(dt * 1000) / (Art.AIM_EASE_MS / 3)); aim.x += (area.aimX - aim.x) * a; aim.y += (area.aimY - aim.y) * a; }
    let fx = px + 8, fy = py + 8;
    if (framing && framing.fit && framing.center !== false) {
      const f = framing.fit;
      fx = ((f.x0 + f.x1 + 1) / 2) * TILE; fy = ((f.y0 + f.y1 + 1) / 2) * TILE;
    }
    Art.stepFollow(fm, {
      tx: fx, ty: fy, dt, snap: snap || reducedMotion,
      moving: !!(motion && motion.moving), dx: motion ? motion.dx : 0, dy: motion ? motion.dy : 0,
      frozen: leadFrozen || !!(framing && framing.fit),
    });
    cam.x = Art.viewAxis(fm.x, aim.x, s, cam.cssW, W, area.left, area.w);
    cam.y = Art.viewAxis(fm.y, aim.y, s, cam.cssH, H, area.top, area.h);
    Art.cameraTransform(cam.x, cam.y, cam.zoom, tr);
  }

  /** CSS client coordinates → world L, through the exact inverse of the drawing transform. */
  function clientToWorld(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const bx = (clientX - rect.left) * (canvas.width / (rect.width || 1));
    const by = (clientY - rect.top) * (canvas.height / (rect.height || 1));
    const [wx, wy] = Art.backingToWorld(bx, by, tr);
    return { x: wx, y: wy };
  }
  /** World L → CSS client coordinates (projected clues, cones, crops, cursors). */
  function worldToClient(wx, wy) {
    const rect = canvas.getBoundingClientRect();
    const [bx, by] = Art.worldToBacking(wx, wy, tr);
    return { x: rect.left + bx * ((rect.width || 1) / canvas.width), y: rect.top + by * ((rect.height || 1) / canvas.height) };
  }
  function screenToTile(clientX, clientY) {
    const p = clientToWorld(clientX, clientY);
    return { x: Math.floor(p.x / TILE), y: Math.floor(p.y / TILE) };
  }
  // The view's world origin: exactly what the transform draws (no second rounding)
  const offX = () => -tr.e / tr.k;
  const offY = () => -tr.f / tr.k;

  // ── Drawing helpers on the shared world transform ──
  let tNow = 0;
  function tintFallback(s, wx, wy) {
    if (!hdDebug.tint || !s.fallback) return;
    ctx.fillStyle = FALLBACK_TINT;
    ctx.fillRect(wx + s.bounds.x, wy + s.bounds.y, s.bounds.w, s.bounds.h);
  }
  // emissive surfaces seen this frame (drawn after the night mask)
  const emS = new Array(EMISSIVE_MAX), emX = new Float32Array(EMISSIVE_MAX), emY = new Float32Array(EMISSIVE_MAX);
  let emN = 0;
  // people drawn this frame (surface + pivot), for light.js's fire-facing rim (E-2)
  const actS = new Array(ACT_MAX), actX = new Float32Array(ACT_MAX), actY = new Float32Array(ACT_MAX);
  let actN = 0;
  // roofs and tall crowns drawn this frame, for light.js's cool sky plane at night (E-5; 1 building, 2 tree)
  const prpS = new Array(PROP_MAX), prpX = new Float32Array(PROP_MAX), prpY = new Float32Array(PROP_MAX), prpK = new Uint8Array(PROP_MAX);
  let prpN = 0;
  function put(s, wx, wy, flipX = false, scaleY = 1) {
    if (scaleY !== 1) {
      ctx.save();
      ctx.translate(wx, wy);
      ctx.scale(1, scaleY);
      drawSurface(ctx, s, 0, 0, flipX);
      ctx.restore();
    } else {
      drawSurface(ctx, s, wx, wy, flipX);
    }
    if (s.emissive && emN < EMISSIVE_MAX) { emS[emN] = s; emX[emN] = wx; emY[emN] = wy; emN++; }
    tintFallback(s, wx, wy);
  }
  function drawChar(look, dir, frame, px, py, bob = 0, step = null) {
    const sh = sheetFor(look);
    const row = DIR_ROW[dir] ?? 0;
    const cells = sh.cells[row];
    const seed = px * 7 + py;
    const col = Math.min(cells.length - 1, sh.spec ? poseColumn(sh.spec, frame, step, tNow, seed) : frame);
    const s = cells[col];
    if (s.fallback) noteFallback('look', look);
    const wx = px + 8, wy = py + 16 + bob;
    let scaleY = 1;
    const br = sh.spec?.breath;
    if (br && frame === 0 && !(step && step.moving) && !reducedMotion && !s.fallback) {
      const crownA = Math.max(40, -s.bounds.y * A_PER_L);
      const phase = tileHash(seed, 3, 79);
      scaleY = 1 + (br.amp / crownA) * Math.sin(Math.PI * 2 * (tNow / br.period + phase));
    }
    put(s, wx, wy, false, scaleY);
    if (actN < ACT_MAX) { actS[actN] = s; actX[actN] = wx; actY[actN] = wy; actN++; }
  }

  // ── Ground shadows (§2): contact ovals now, cast silhouettes into a ½-res buffer ──
  let castN = 0;
  function contact(rxA, ryA, wx, wy) {
    const rx = rxA / A_PER_L, ry = ryA / A_PER_L;
    ctx.drawImage(contactSprite, wx - rx, wy - ry, rx * 2, ry * 2);
  }
  function castShadow(s, wx, wy) {
    if (!s.shadow || hdDebug.noShadows) return;
    if (s.shadow.contact) contact(s.shadow.contact[0], s.shadow.contact[1], wx, wy);
    if (!s.shadow.cast || !Art.TIERS[scene.tier].castShadows || castN >= SHADOW_MAX) return;
    const sil = silhouetteOf(s);
    const hL = Math.max(1, -s.bounds.y);
    const len = scene.sun.len;
    const shx = Math.min(SUN.x * len, SUN.capA[0] / A_PER_L / hL), shy = Math.min(SUN.y * len, SUN.capA[1] / A_PER_L / hL);
    const q = tr.k / 2;
    const perPx = 1 / (sil.scale * s.pxPerA * A_PER_L); // silhouette px → L
    sctx.setTransform(q, 0, -shx * q, -shy * q, wx * q + tr.e / 2, wy * q + tr.f / 2);
    sctx.drawImage(sil.canvas, s.bounds.x - sil.pad * perPx, s.bounds.y - sil.pad * perPx, sil.canvas.width * perPx, sil.canvas.height * perPx);
    castN++;
  }
  function beginShadows() {
    castN = 0;
    sctx.setTransform(1, 0, 0, 1, 0, 0);
    sctx.clearRect(0, 0, shadowBuf.width, shadowBuf.height);
  }
  function endShadows() {
    if (!castN) return;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = scene.cast.alpha;
    ctx.drawImage(shadowBuf, 0, 0, canvas.width, canvas.height);
    ctx.restore();
  }
  /** Sun length + cast opacity for this frame (§2), unless light.js supplies a sun hook. */
  function updateSun() {
    const a = atmo || {};
    let len = scene.interior && !world.sky ? SUN_LENGTH.indoors : SUN_LENGTH.day;
    const id = String(a.preset || a.id || '');
    if (/dusk|sunset|golden/.test(id)) len = SUN_LENGTH.sunset;
    else if (/noon/.test(id)) len = SUN_LENGTH.noon;
    let alpha = night > 0.5 ? CAST.night : (lv.rain > 0.2 || lv.fog > 0.2 || lv.mist > 0.35) ? CAST.cloudy : CAST.day;
    if (artHooks.sun) {
      const r = artHooks.sun(atmo, scene);
      if (r) { if (r.len != null) len = r.len; if (r.alpha != null) alpha = r.alpha; }
    }
    scene.sun.len = len; scene.cast.alpha = alpha;
  }

  /**
   * @param {object} s scene: { t, dt, player, npcs, collected:Set, particles, marker, emote, prompt,
   *   snappedPhotos?:Set<photoSpot.id>, injured?:boolean, duelists?:object[], defeatedDuelists?:Set<id> }
   *   duelists: duel trainers ({ x, y, dir, look }); undefeated ones wear a
   *   bobbing crossed-swords challenge badge, defeated ones a calm ✓
   *   injured: draws Youssef in the walking boot (state.isInjured)
   *   emote: '!' | '?' | 'heart' | 'camera' | 'shiver' | 'music'
   *   prompt.kind: 'npc' | 'duelist' | 'sign' | 'ferry' | 'building' | 'photo'
   */
  function render(s) {
    const t = s.t;
    tNow = t;
    frameNo++;
    updateAtmosphere(s);
    const themeNight = document.documentElement.getAttribute('data-theme') !== 'day' ? 1 : 0;
    const targetNight = atmo.night != null ? atmo.night : themeNight;
    night += (targetNight - night) * Math.min(1, s.dt * 3);
    if (Math.abs(targetNight - night) < 0.01) night = targetNight;
    scene.t = t; scene.dt = s.dt; scene.night = night; scene.reducedMotion = reducedMotion;
    scene.atmosphere = atmo; scene.region = atmoRegion;
    updateSun();
    emN = 0;
    for (let i = 0; i < actN; i++) actS[i] = null;
    actN = 0;
    for (let i = 0; i < prpN; i++) prpS[i] = null;
    prpN = 0;

    const ox = offX(), oy = offY();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = world.interior ? Art.ROOM_MATTE : Art.OCEAN_BLEED;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingEnabled = true;

    const x0 = Math.max(0, Math.floor(ox / TILE) - 1), y0 = Math.max(0, Math.floor(oy / TILE) - 1);
    const x1 = Math.min(world.w - 1, Math.ceil((ox + cam.vw) / TILE) + 1);
    const y1 = Math.min(world.h - 1, Math.ceil((oy + cam.vh) / TILE) + 1);

    // 1. ground: each chunk on its own device-pixel rectangle, so neighbours share exact edges
    const cpx = CHUNK_TILES * TILE;
    vc.cx0 = Math.max(0, Math.floor(ox / cpx)); vc.cy0 = Math.max(0, Math.floor(oy / cpx));
    vc.cx1 = Math.min(Math.ceil(world.w / CHUNK_TILES) - 1, Math.floor((ox + cam.vw) / cpx));
    vc.cy1 = Math.min(Math.ceil(world.h / CHUNK_TILES) - 1, Math.floor((oy + cam.vh) / cpx));
    for (let cy = vc.cy0; cy <= vc.cy1; cy++) for (let cx = vc.cx0; cx <= vc.cx1; cx++) {
      const ch = chunkAt(cx, cy, true);
      const lx0 = cx * cpx, ly0 = cy * cpx;
      const dx0 = Math.round(lx0 * tr.k + tr.e), dy0 = Math.round(ly0 * tr.k + tr.f);
      const dx1 = Math.round((lx0 + ch.tw * TILE) * tr.k + tr.e), dy1 = Math.round((ly0 + ch.th * TILE) * tr.k + tr.f);
      ctx.drawImage(ch.canvas, ch.bleed, ch.bleed, ch.tw * ch.R, ch.th * ch.R, dx0, dy0, dx1 - dx0, dy1 - dy0);
    }
    ctx.setTransform(tr.k, 0, 0, tr.k, tr.e, tr.f);

    // 2. animated ground
    const tallF = Math.floor(t * 2.2) % 2;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const g = world.groundAt(x, y);
      const ga = artGround(g);
      if (ga) {
        if (ga.animate) ctx.drawImage(animTile(g, ga, x, y, t), x * TILE, y * TILE, TILE, TILE);
        continue;
      }
      if (g === G.WATER || g === G.DEEP) {
        const h = tileHash(x, y, 3);
        if (h < 0.55 * scene.decor) ctx.drawImage(upTile(glints[(Math.floor(t * 2 + h * 8)) % 4]), x * TILE, y * TILE, TILE, TILE);
      } else if (g === G.TALL) {
        ctx.drawImage(upTile(tallFrames[(tallF + ((x + y) & 1)) % 2]), x * TILE, y * TILE, TILE, TILE);
      } else if (g === G.WATERFALL) {
        ctx.drawImage(upTile(fallFrames[Math.floor(t * 8) % 4]), x * TILE, y * TILE, TILE, TILE);
      } else if (g === G.FLOWERS && Math.floor(t * 1.5 + x) % 2) {
        const key = (x * 73856093) ^ (y * 19349663);
        let fc = flowerFrames.get(key);
        if (!fc) { const [c, c2] = makeCanvas(16, 16); drawGround(c2, G.FLOWERS, 0, 0, key, 1); fc = c; flowerFrames.set(key, fc); }
        ctx.drawImage(upTile(fc), x * TILE, y * TILE, TILE, TILE);
      }
    }

    // Photo spots are drawn in the cue pass (gate-1 15: above the grade and the night, so paper stays paper)
    const quietMarks = !!(s.clean || s.locked); // a saved crop or a scripted (locked) scene: no roaming marks

    // Click-to-walk marker (on the ground)
    if (s.marker && !s.clean) {
      const m = s.marker, a = 1 - m.age / m.life;
      const bounce = Math.abs(Math.sin(t * 8)) * 2;
      ctx.globalAlpha = Math.max(0, a);
      if (!cue('marker', m.x * TILE + 8, m.y * TILE + 16 - bounce)) {
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        ctx.fillRect(m.x * TILE + 1, m.y * TILE + 1, 14, 14);
        ctx.fillStyle = '#f2c23e';
        const cx = m.x * TILE + 8, cy = m.y * TILE + 2 - Math.round(bounce);
        ctx.fillRect(cx - 3, cy, 7, 2); ctx.fillRect(cx - 2, cy + 2, 5, 1); ctx.fillRect(cx - 1, cy + 3, 3, 1); ctx.fillRect(cx, cy + 4, 1, 1);
      }
      ctx.globalAlpha = 1;
    }

    // 2b. timed terrain (a set piece's rising tide): covered tiles + a foam front
    if (terrainOverlay) drawTerrainOverlay(x0, y0, x1, y1, t);
    const spView = spOverlay ? { map: world.id, x0, y0, x1, y1, ox, oy, w: cam.vw, h: cam.vh, tile: TILE, scene } : null;
    if (spOverlay?.ground) spOverlay.ground(ctx, spView, reducedMotion ? 0 : t);
    const dView = decor ? { x0, y0, x1, y1, ox, oy, w: cam.vw, h: cam.vh, tile: TILE, map: world.id, scene } : null;
    if (decor?.ground) decor.ground(ctx, dView, reducedMotion ? 0 : t);
    // 2c. light model (light.js): the receiving-ground response goes down before any body
    const lm = hdDebug.noLight ? null : artHooks.light;
    const lView = lm ? lightsFor(ox, oy, s) : null;
    if (lm && lm.ground) lm.ground(ctx, weatherView(ox, oy), lView, scene);

    // 3. bucket the people by the row they stand on
    const player = s.player;
    const playerRow = Math.min(world.h - 1, Math.ceil(player.py / TILE - 0.001));
    for (let i = 0; i < npcDirty.length; i++) npcRows[npcDirty[i]].length = 0;
    npcDirty.length = 0;
    for (const n of s.npcs) {
      const row = npcRows[n.y];
      if (!row) continue;
      if (!row.length) npcDirty.push(n.y);
      row.push(n);
    }
    for (let i = 0; i < duelDirty.length; i++) duelRows[duelDirty[i]].length = 0;
    duelDirty.length = 0;
    const duelists = s.duelists || EMPTY_LIST;
    for (let i = 0; i < duelists.length; i++) {
      const d = duelists[i];
      const row = duelRows[d.y];
      if (!row) continue;
      if (!row.length) duelDirty.push(d.y);
      row.push(d);
    }
    const travellers = s.travellers || EMPTY_LIST;
    for (let i = 0; i < travellers.length; i++) {
      const d = travellers[i];
      const ty = Math.round(d.y + (d.oy || 0));
      const row = duelRows[ty];
      if (!row) continue;
      if (!row.length) duelDirty.push(ty);
      row.push(d);
    }
    // set-piece figures (guards on their rounds) sort in with the people
    const spFigs = spOverlay?.figures ? spOverlay.figures(t) : EMPTY_LIST;
    const dFigs = decor?.figures ? decor.figures(t, world.id) : EMPTY_LIST;
    const figs = dFigs.length ? [...spFigs, ...dFigs] : spFigs;
    for (let i = 0; i < figs.length; i++) {
      const d = figs[i];
      const ty = Math.round(d.y);
      const row = duelRows[ty];
      if (!row) continue;
      if (!row.length) duelDirty.push(ty);
      row.push(d);
    }
    const yEnd = Math.min(world.h - 1, y1 + 6);
    const playerLook = s.injured ? 'youssef_boot' : 'youssef';
    const pStep = player.moving ? stepInfo(player) : null;

    // 3a. ground shadows for everything about to be drawn (before any body)
    beginShadows();
    for (let y = y0; y <= yEnd; y++) {
      for (let x = x0; x <= x1; x++) {
        const o = world.objectAt(x, y);
        if (!o) continue;
        const spr = o === O_BONFIRE ? null : (o === O.FRIDGE && world.fridgeBare && objects[O.FRIDGE_BARE]) || objects[o];
        const sf = objectSurface(o, x, y, t, spr);
        if (sf) castShadow(sf, x * TILE + 8, y * TILE + 16);
      }
      for (const e of byRow[y]) if (e.kind === 'building') {
        const b = e.b;
        if (b.x * TILE > ox + cam.vw + 64 || (b.x + b.w) * TILE < ox - 64) continue;
        castShadow(buildingSurface(b), b.x * TILE, (b.y + b.h) * TILE);
      }
      const ns = npcRows[y];
      if (ns.length) for (const n of ns) castShadow(sheetFor(n.look).cells[DIR_ROW[n.dir] ?? 0][0], n.x * TILE + 8, n.y * TILE + 16);
      const ds = duelRows[y];
      if (ds.length) for (let i = 0; i < ds.length; i++) { const d = ds[i], nd = SEAT_NUDGE[d.id]; castShadow(sheetFor(d.look).cells[DIR_ROW[d.dir] ?? 0][0], (d.x + (d.ox || 0)) * TILE + 8 + (nd ? nd[0] : 0), (d.y + (d.oy || 0)) * TILE + 16 + (nd ? nd[1] : 0)); }
      if (y === playerRow && !player.hidden && !player.surfing) castShadow(sheetFor(playerLook).cells[DIR_ROW[player.dir] ?? 0][0], player.px + 8, player.py + 16);
    }
    endShadows();

    // 3b. y-sorted world (feet order)
    for (let y = y0; y <= yEnd; y++) {
      for (let x = x0; x <= x1; x++) {
        const o = world.objectAt(x, y);
        if (!o) continue;
        if (o === O_BONFIRE && !artObject(o)) {
          if (bonfireFrames) {
            const bf = bonfireFrames[Math.floor(t * 6) % bonfireFrames.length];
            put(legacyObject(bf, o), x * TILE + 8, y * TILE + 16);
          } else if (objects[o]) {
            put(legacyObject(objects[o], o), x * TILE + 8, y * TILE + 16);
          } else drawBonfireFallback(x * TILE, y * TILE, t);
          continue;
        }
        const legacy = (o === O.FRIDGE && world.fridgeBare && objects[O.FRIDGE_BARE]) || objects[o];
        const spr = objectSurface(o === O.FRIDGE && world.fridgeBare && artObject(O.FRIDGE_BARE) ? O.FRIDGE_BARE : o, x, y, t, legacy);
        if (!spr) continue;
        let dy = 0;
        if (WATER_OBJECTS.has(o) && !reducedMotion) dy = Math.sin(t * 2 + x);
        put(spr, x * TILE + 8, y * TILE + 16 + dy);
        if (prpN < PROP_MAX && !spr.fallback && spr.bounds && spr.bounds.h > 20) { prpS[prpN] = spr; prpX[prpN] = x * TILE + 8; prpY[prpN] = y * TILE + 16 + dy; prpK[prpN] = 2; prpN++; }
        const spec = artObject(o);
        if (spec && spec.live) live(spec, x * TILE + 8, y * TILE + 16 + dy, t, x, y);
        if (o === O.SEAT && crowd > 0) drawFan(x, y, t);
        else if (o === O.SCOREBOARD && board) {
          // legacy board offsets are relative to the old sprite's top-left; registered art names that point
          const ba = spr.anchors && spr.anchors.boardOrigin;
          if (ba) drawBoard(x * TILE + 8 + ba[0] / A_PER_L, y * TILE + 16 + ba[1] / A_PER_L, t);
          else if (legacy) drawBoard(x * TILE + Math.floor((16 - legacy.width) / 2), y * TILE + 16 - legacy.height, t);
        }
      }
      for (const e of byRow[y]) {
        if (e.kind === 'building') {
          const b = e.b;
          if (b.x * TILE > ox + cam.vw + 64 || (b.x + b.w) * TILE < ox - 64) continue;
          const bs = buildingSurface(b);
          put(bs, b.x * TILE, (b.y + b.h) * TILE);
          if (prpN < PROP_MAX) { prpS[prpN] = bs; prpX[prpN] = b.x * TILE; prpY[prpN] = (b.y + b.h) * TILE; prpK[prpN] = 1; prpN++; }
          const spec = artBuilding(b);
          if (spec && spec.live) live(spec, b.x * TILE, (b.y + b.h) * TILE, t, b.x, b.y, buildingSpecArgs(b));
          else if (!spec && b.style === 'windmill') drawWindmillSails(b, t);
        } else if (e.kind === 'sign') {
          drawSign(e.s);
        } else if (e.kind === 'ferry') {
          const f = e.f, flip = f.dest === 'HALIFAX'; // the westbound boat faces home
          const bob = reducedMotion ? 0 : Math.sin(t * 1.6);
          const vs = vehicleSurface('ferry', ferrySprite, [8, 24]);
          put(vs, f.x * TILE + 8, f.y * TILE + 16 + bob, flip);
        } else if (e.kind === 'sticker') {
          const st = e.s;
          if (s.collected.has(st.id)) continue;
          drawCapsule(st, t);
        } else if (e.kind === 'item') {
          if (found.has(e.it.id)) continue;
          drawItemBall(e.it, t);
        }
      }
      const ns = npcRows[y];
      // x-cull people well off screen (rows are already y-culled), so the light model's cast list is the visible cast
      if (ns.length) for (const n of ns) { const nx = n.x * TILE; if (nx > ox + cam.vw + 64 || nx < ox - 64) continue; drawChar(n.look, n.dir, 0, nx, n.y * TILE, n.bob || 0); }
      const ds = duelRows[y];
      if (ds.length) for (let i = 0; i < ds.length; i++) {
        const d = ds[i], nd = SEAT_NUDGE[d.id], dx = (d.x + (d.ox || 0)) * TILE + (nd ? nd[0] : 0);
        if (dx > ox + cam.vw + 64 || dx < ox - 64) continue;
        drawChar(d.look, d.dir, d.frame || 0, dx, (d.y + (d.oy || 0)) * TILE + (nd ? nd[1] : 0));
      }
      if (y === playerRow && !player.hidden) {
        // Surf: a board (or Nerja's kayak) under Youssef on shallow water
        if (player.surfing) drawRide(player, t);
        // Walking boot while the Achilles heals (sheet() caches it once)
        drawChar(playerLook, player.dir, player.frame, player.px, player.py, 0, pStep);
        // Tall grass hides Youssef's feet
        if (!player.moving && world.groundAt(player.x, player.y) === G.TALL) {
          const tg = artGround(G.TALL);
          if (tg && tg.front) { ctx.save(); ctx.translate(player.x * TILE, player.y * TILE); ctx.scale(1 / A_PER_L, 1 / A_PER_L); tileCtx.set(player.x, player.y); tg.front(ctx, tileCtx, tallF); ctx.restore(); }
          else if (!tg) {
            const u = upTile(tallFrames[(tallF + ((player.x + player.y) & 1)) % 2]);
            ctx.drawImage(u, 0, u.height * 9 / 16, u.width, u.height * 7 / 16, player.x * TILE, player.y * TILE + 9, 16, 7);
          }
        }
        if (s.emote) drawEmote(s.emote, player, t);
      }
    }

    // 3c. soft cloud shadows drifting over the daytime world
    if (night < 0.65 && lv.clouds > 0.02) drawClouds(ox, oy, reducedMotion ? 0 : t);

    // 4. particles
    s.particles.draw(ctx, { x: ox, y: oy, w: cam.vw, h: cam.vh });
    if (decor?.air) decor.air(ctx, dView, reducedMotion ? 0 : t);

    // 5. atmosphere + lighting: mist & fog, colour grade (region tint folded
    //    in), night, emissive cores, then rain / lightning / stars on top
    const wView = artHooks.weather || artHooks.grade ? weatherView(ox, oy) : null;
    const ownWeather = !!(artHooks.weather && !world.interior && artHooks.weather(ctx, wView, scene) !== false);
    if (ownWeather) { /* light.js drew mist / fog / sight fog */ } else if (!world.interior) {
      if (lv.mist > 0.01) drawMist(ox, oy, reducedMotion ? 0 : t);
      if (lv.fog > 0.01) { ctx.globalAlpha = lv.fog * 0.45; ctx.fillStyle = FOG_CSS; ctx.fillRect(ox, oy, cam.vw, cam.vh); ctx.globalAlpha = 1; }
      if (lv.sightK > 0.01 && fogHole) drawSightFog(ox, oy, s.player);
    }
    if (!(artHooks.grade && artHooks.grade(ctx, wView, scene) !== false)) drawGrade(ox, oy);
    if (lm) {
      // light.js owns the night: no legacy navy fill, holes or additive pass (midpass A/F 1)
      // gate-1 01: publish the cast drawn this frame (lightsFor ran before the bodies filled the arrays)
      lView.actorN = actN;
      lView.propN = prpN;
      if (lm.exposure) lm.exposure(ctx, weatherView(ox, oy), lView, scene);
      if (night > 0.01) drawEmissive();
      if (lm.after) lm.after(ctx, weatherView(ox, oy), lView, scene);
    } else {
      if (night > 0.01 && !world.interior && !hdDebug.noLight) drawNight(ox, oy, t, s);
      if (night > 0.01) drawEmissive();
    }
    if (!world.interior && !ownWeather) {
      if (lv.stars > 0.01 && night > 0.3) drawStars(ox, oy, reducedMotion ? 0 : t);
      if (atmoOverride) drawSight(ctx, atmoOverride, ox, oy, cam.vw, cam.vh, reducedMotion ? 0 : t);
      drawRain(ox, oy, reducedMotion ? 0 : s.dt);
      if (atmo.lightning && !reducedMotion) drawLightning(ox, oy, s.dt);
    } else if (!world.interior && atmoOverride) drawSight(ctx, atmoOverride, ox, oy, cam.vw, cam.vh, reducedMotion ? 0 : t);
    if (world.dark) drawDark(ox, oy, s);
    if (vis) drawVisibility(ox, oy, s);
    if (spOverlay?.top) spOverlay.top(ctx, spView, t);
    if (decor?.top) decor.top(ctx, dView, reducedMotion ? 0 : t);

    // 6. photo cues, duel badges + interact prompt (above the lighting so they read at night too)
    const defeated = s.defeatedDuelists || EMPTY_SET;
    const p = s.prompt;
    // Photo spots: a stationary 22 px paper camera on the tile centre (gate-1 15). Drawn after the grade
    // and the light model so the paper and ink keep the prompt's colours at night; skipped while a body
    // stands on the spot or just south of it (that body's head would sit under the mark).
    if (!quietMarks && photoSpots.length) {
      const snapped = s.snappedPhotos || EMPTY_SET;
      for (let i = 0; i < photoSpots.length; i++) {
        const ps = photoSpots[i];
        if (ps.x < x0 || ps.x > x1 || ps.y < y0 || ps.y > y1) continue;
        if (spotOccupied(ps.x, ps.y, s)) continue;
        drawPhotoSpot(ps, t, snapped.has(ps.id));
      }
    }
    if (!quietMarks) for (let i = 0; i < duelists.length; i++) {
      const d = duelists[i];
      if (d.x < x0 || d.x > x1 || d.y < y0 || d.y > y1) continue;
      // the "···" bubble takes the badge's place while Youssef faces the trainer
      if (p && p.kind === 'duelist' && p.x === d.x && p.y === d.y) continue;
      drawDuelBadge(d, t, defeated.has(d.id));
    }
    if (p && !s.clean) drawPrompt(p, s, playerLook, figs);

    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  /** Walk-cycle phase for four-beat looks (reused object: no allocation). */
  const stepObj = { moving: false, k: 0, parity: false };
  function stepInfo(pl) {
    stepObj.moving = !!pl.moving && !pl.sliding;
    stepObj.k = pl.dur ? Math.min(1, pl.t / pl.dur) : 0;
    stepObj.parity = !!pl.parity;
    return stepObj;
  }
  /** A spec's live layer (fire, sails, flags): ctx in A with the origin on the pivot. */
  function live(spec, wx, wy, t, x, y, extra = null) {
    ctx.save();
    ctx.translate(wx, wy);
    ctx.scale(1 / A_PER_L, 1 / A_PER_L);
    spec.live(ctx, { t: reducedMotion ? 0 : t, x, y, scene, ...(extra || null) });
    ctx.restore();
  }
  /** A registered cue (prompt, badge, emote…) at a world pivot; false → caller draws the legacy one. */
  function cue(id, wx, wy) {
    const spec = artCue(id);
    if (!spec) { noteFallback('cue', id); return false; }
    const key = scene.raster === 64 ? id : id + '@' + scene.raster;
    let s = actorCache.get(key);
    if (!s) { s = bake(spec, { raster: scene.raster }); actorCache.set(key, s, s.bytes); }
    if (spec.screen) {
      // authored at the desktop tile (58.18 px): held at constant CSS size on every screen
      const k = 58.18 / (cam.tileCss || 58.18);
      ctx.save(); ctx.translate(wx, wy); ctx.scale(k, k); drawSurface(ctx, s, 0, 0); ctx.restore();
    } else drawSurface(ctx, s, wx, wy);
    return true;
  }
  const vehicleSurfs = new Map();
  /** Vehicle art (transit.js) or the legacy sprite with pivot pivotL. */
  function vehicleSurface(id, legacy, pivotL) {
    const spec = artVehicle(id);
    let s = vehicleSurfs.get(id);
    if (s && s.raster === scene.raster) return s;
    if (spec) s = bake(spec, { raster: scene.raster });
    else { noteFallback('vehicle', id); s = legacy ? legacySurface(legacy, pivotL, { raster: scene.raster, shadow: null }) : null; }
    if (s) s.raster = scene.raster;
    vehicleSurfs.set(id, s);
    return s;
  }
  function drawSign(sg) {
    const s = objectSurfaceForSign();
    put(s, sg.x * TILE + 8, sg.y * TILE + 14);
  }
  let signSurf = null;
  function objectSurfaceForSign() {
    const spec = artCue('sign');
    if (signSurf && signSurf.raster === scene.raster) return signSurf;
    signSurf = spec ? bake(spec, { raster: scene.raster }) : legacySurface(signSprite, [8, 16], { raster: scene.raster, shadow: null });
    if (!spec) noteFallback('cue', 'sign');
    signSurf.raster = scene.raster;
    return signSurf;
  }
  /** Surfboard / kayak under Youssef (registered vehicles 'surfboard' / 'kayak', else the legacy strokes). */
  function drawRide(player, t) {
    const id = world.kayak ? 'kayak' : 'surfboard';
    const spec = artVehicle(id);
    const wx = player.px + 8, wy = player.py + 16;
    if (spec) { put(vehicleSurface(id, null, null), wx, wy); if (spec.live) live(spec, wx, wy, t, player.x, player.y); return; }
    noteFallback('vehicle', id);
    const bx = player.px, by = player.py + 10;
    if (world.kayak) {
      // Nerja (Chapter 4): a yellow sea kayak and a double paddle instead of the board
      ctx.fillStyle = '#c89a1a'; ctx.fillRect(bx - 1, by + 3, 18, 4);
      ctx.fillStyle = '#f2c23e'; ctx.fillRect(bx, by + 2, 16, 4);
      ctx.fillStyle = '#3a3a48'; ctx.fillRect(bx + 5, by + 2, 6, 2);
      const sw = reducedMotion ? 0 : (Math.sin(t * 6) > 0 ? 1 : -1);
      ctx.fillStyle = '#5a5e6a'; ctx.fillRect(bx - 3, by + 1 + sw, 22, 1);
      ctx.fillStyle = '#e8742a'; ctx.fillRect(bx - 4, by + sw, 3, 3); ctx.fillRect(bx + 17, by + 2 - sw, 3, 3);
      ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fillRect(bx - 2, by + 7, 20, 1);
    } else {
      ctx.fillStyle = '#f8f0d8'; ctx.fillRect(bx + 1, by + 2, 14, 4);
      ctx.fillStyle = '#f06848'; ctx.fillRect(bx + 2, by + 3, 12, 1);
      ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fillRect(bx - 1, by + 6, 18, 1);
    }
  }
  /** Night: emissive cores (lit windows, lamp glass) over the darkness, respecting visibility. */
  function drawEmissive() {
    if (!emN) return;
    ctx.globalAlpha = Math.min(1, night);
    for (let i = 0; i < emN; i++) {
      const s = emS[i], b = s.bounds;
      ctx.drawImage(s.emissive, s.sx, s.sy, s.sw, s.sh, emX[i] + b.x, emY[i] + b.y, b.w, b.h);
      emS[i] = null;
    }
    ctx.globalAlpha = 1;
  }
  const poolD = new Float32Array(POOL_MAX), poolI = new Int32Array(POOL_MAX);
  /** The light sources handed to a light model (reused object: no allocation). */
  const lightsView = { lamps: [], bonfires: [], windows: [], near: poolI, nearN: 0, player: { x: 0, y: 0 }, world: null, actors: actS, actorX: actX, actorY: actY, actorN: 0, props: prpS, propX: prpX, propY: prpY, propKind: prpK, propN: 0 };
  function lightsFor(ox, oy, s) {
    lightsView.lamps = lamps; lightsView.bonfires = bonfires; lightsView.windows = windows;
    lightsView.world = world; lightsView.actorN = 0; lightsView.propN = 0; // bodies not drawn yet: render() sets actorN = actN just before exposure (gate-1 01)
    const px = s.player.px + 8, py = s.player.py + 8;
    lightsView.player.x = px; lightsView.player.y = py;
    const maxPools = Math.min(POOL_MAX, scene.touch ? Art.TIERS[scene.tier].pools : Art.TIERS[scene.tier].pools * 2);
    lightsView.nearN = nearestLamps(px, py, maxPools);
    return lightsView;
  }
  /** The view handed to light.js passes: world L rect + the shared transform. */
  const wv = { ox: 0, oy: 0, w: 0, h: 0, tile: TILE, k: 1, e: 0, f: 0, canvasW: 0, canvasH: 0, cssPerBacking: 1 };
  function weatherView(ox, oy) {
    wv.ox = ox; wv.oy = oy; wv.w = cam.vw; wv.h = cam.vh; wv.k = tr.k; wv.e = tr.e; wv.f = tr.f;
    wv.canvasW = canvas.width; wv.canvasH = canvas.height; wv.cssPerBacking = 1 / (cam.dpr || 1);
    return wv;
  }

  // A fan in an Arena seat (Chapter 5): home-team colours, arms up on the loud beats
  const FAN_SHIRTS = ['#c8283c', '#f4f4f4', '#1e2a5a', '#c8283c', '#f2c23e', '#3a3a46'];
  const FAN_SKIN = ['#d9a070', '#a87048', '#f0c8a0', '#6a4a30', '#c88a5c'];
  function drawFan(x, y, t) {
    const h = tileHash(x, y, 120);
    if (h > 0.9 || world.crowdGap?.has(y * world.w + x)) return; // the odd empty seat (and ours)
    const px = x * TILE, py = y * TILE;
    const loud = crowd > 1 && !reducedMotion;
    const up = loud && Math.sin(t * 7 + h * 20) > 0.2;
    const bob = (x + y) % 2 + (loud ? Math.round(Math.abs(Math.sin(t * 5 + h * 9))) : 0);
    ctx.fillStyle = FAN_SHIRTS[Math.floor(h * 60) % FAN_SHIRTS.length];
    ctx.fillRect(px + 4, py + 2 - bob, 8, 7);
    ctx.fillStyle = FAN_SKIN[Math.floor(h * 97) % FAN_SKIN.length];
    ctx.fillRect(px + 5, py - 3 - bob, 6, 5);
    if (up) { ctx.fillRect(px + 2, py - 5 - bob, 2, 6); ctx.fillRect(px + 12, py - 5 - bob, 2, 6); }
    if (h < 0.16) {
      ctx.fillStyle = h < 0.08 ? '#f2c23e' : '#c44850';
      ctx.fillRect(px + 3, py + 2 - bob, 10, 2);
      ctx.fillRect(px + (h < 0.08 ? 4 : 10), py + 4 - bob, 2, 4);
    }
    ctx.fillStyle = '#1a1410'; ctx.fillRect(px + 5, py - 3 - bob, 6, 1);
  }

  // The Arena scoreboard's face (Chapter 5). Sprite-relative: the big screen
  // is (8,12) 32×12, the score panels (9,25) and (27,25) 12×5, the shot clock (22,25).
  const GLYPHS = {
    0: '111101101101111', 1: '010110010010111', 2: '111001111100111', 3: '111001111001111', 4: '101101111001001',
    5: '111100111001111', 6: '111100111101111', 7: '111001001010010', 8: '111101111101111', 9: '111101111001111',
    ':': '000010000010000', ' ': '000000000000000', A: '010101111101101', B: '110101110101110', C: '011100100100011',
    D: '110101101101110', E: '111100110100111', G: '011100101101011', I: '111010010010111', L: '100100100100111',
    M: '101111111101101', N: '110101101101101', O: '010101101101010', P: '110101110100100', R: '110101110101101',
    S: '011100010001110', T: '111010010010010', U: '101101101101111', Y: '101101010010010', W: '101101111111101',
  };
  function boardText(str, x, y, color) {
    ctx.fillStyle = color;
    let cx = x;
    for (const ch of String(str)) {
      const g = GLYPHS[ch] || GLYPHS[' '];
      const w = ch === ':' ? 1 : 3;
      for (let i = 0; i < 15; i++) if (g[i] === '1') ctx.fillRect(cx + (ch === ':' ? 0 : i % 3), y + Math.floor(i / 3), 1, 1);
      cx += w + 1;
    }
  }
  const textW = (str) => [...String(str)].reduce((n, ch) => n + (ch === ':' ? 2 : 4), 0) - 1;
  function drawBoard(bx, by, t) {
    const b = board;
    const scr = (fill) => { ctx.fillStyle = fill; ctx.fillRect(bx + 8, by + 12, 32, 12); };
    const centre = (str, row, color) => boardText(str, bx + 8 + Math.floor((32 - textW(str)) / 2), by + 12 + row, color);
    if (b.mode === 'dark') {
      ctx.fillStyle = '#06060a';
      ctx.fillRect(bx + 6, by + 6, 36, 30);
      return;
    }
    if (b.mode === 'standby') { scr('#3a0a10'); centre('STANDBY', 4, (reducedMotion || Math.sin(t * 6) > -0.4) ? '#ff5a3c' : '#7a1a1a'); }
    else if (b.mode === 'ground') { scr('#3a0a10'); centre('GROUND', 1, '#ff5a3c'); centre('STOP', 7, '#ff5a3c'); }
    else if (b.mode === 'green') { scr('#0a2a14'); centre('ON', 1, '#5fe07a'); centre('TIME', 7, '#5fe07a'); }
    else if (b.mode === 'hourglass') {
      scr('#0a0a12');
      // an hourglass that turns over, slowly
      const turn = reducedMotion ? 0 : Math.floor(t / 2.4) % 2;
      const cx = bx + 24, cy = by + 13;
      ctx.fillStyle = '#c8ccd4';
      ctx.fillRect(cx - 4, cy, 9, 1); ctx.fillRect(cx - 4, cy + 9, 9, 1);
      for (let i = 0; i < 4; i++) { ctx.fillRect(cx - 3 + i, cy + 1 + i, 1, 1); ctx.fillRect(cx + 3 - i, cy + 1 + i, 1, 1); ctx.fillRect(cx - 3 + i, cy + 8 - i, 1, 1); ctx.fillRect(cx + 3 - i, cy + 8 - i, 1, 1); }
      ctx.fillStyle = '#f2c23e';
      const top = turn ? 6 : 2, bot = turn ? 2 : 6; // sand rows: top bulb vs bottom bulb
      for (let i = 0; i < 3; i++) if (i < top / 2) ctx.fillRect(cx - 2 + i, cy + 1 + (2 - i) + 0, 5 - i * 2, 1);
      for (let i = 0; i < 3; i++) if (i < bot / 2) ctx.fillRect(cx - 2 + i, cy + 8 - (2 - i), 5 - i * 2, 1);
      ctx.fillRect(cx, cy + 4, 1, 2);
    } else if (b.mode === 'clock') { scr('#0a0a12'); centre(b.text || '00:00', 4, '#ff5a3c'); }
    else if (b.mode === 'score') { scr('#0a0a12'); centre(b.text || '', 4, '#f2c23e'); }
    if (b.me != null || b.ace != null) {
      const two = (n) => String(Math.max(0, Math.min(99, n | 0))).padStart(2, '0');
      ctx.fillStyle = '#0a0a12'; ctx.fillRect(bx + 9, by + 25, 12, 5); ctx.fillRect(bx + 27, by + 25, 12, 5);
      boardText(two(b.me ?? 0), bx + 10, by + 25, '#ff5a3c');
      boardText(two(b.ace ?? 0), bx + 28, by + 25, '#ff5a3c');
    }
    if (b.shot != null) { ctx.fillStyle = '#0a0a12'; ctx.fillRect(bx + 22, by + 25, 4, 5); boardText(String(b.shot).slice(-1), bx + 22, by + 25, '#f2c23e'); }
  }

  // Visible route item: a little travel-pouch on the ground
  function drawItemBall(it, t) {
    const px = it.x * TILE, py = it.y * TILE + Math.round(Math.sin(t * 3 + it.x) * 1);
    if (cue('item', px + 8, py + 14)) return;
    ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.fillRect(px + 4, py + 12, 8, 2);
    ctx.fillStyle = '#c84a3a'; ctx.fillRect(px + 4, py + 6, 8, 6);
    ctx.fillStyle = '#e8b060'; ctx.fillRect(px + 4, py + 8, 8, 1);
    ctx.fillStyle = '#f8f0d8'; ctx.fillRect(px + 5, py + 6, 2, 1);
  }

  // ═══ SET PIECES: timed terrain + reduced visibility ═══

  // Covered tiles drawn as moving sea water; a foam line wherever a covered
  // tile meets a dry one (the tide's front, the edge of a flooded rock)
  function drawTerrainOverlay(x0, y0, x1, y1, t) {
    // E-6: light.js draws the timed terrain in HD when it can (returns false to decline)
    if (Art.hooks.terrainOverlay && Art.hooks.terrainOverlay(ctx, terrainOverlay, { x0, y0, x1, y1, t: reducedMotion ? 0 : t, scene }) !== false) return;
    const cov = terrainOverlay.covers;
    const deep = terrainOverlay.color || '#2f6fb8';
    const ph = reducedMotion ? 0 : t;
    const stars = terrainOverlay.style === 'stars';
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      if (!cov(x, y)) continue;
      const px = x * TILE, py = y * TILE;
      if (stars) { drawStarTile(px, py, x, y, ph, cov); continue; }
      ctx.fillStyle = deep;
      ctx.fillRect(px, py, TILE, TILE);
      ctx.fillStyle = 'rgba(140,200,240,0.55)';
      const w = Math.floor((Math.sin(ph * 2.4 + x * 0.9 + y * 1.7) + 1) * 3);
      ctx.fillRect(px + 2 + w, py + 4, 5, 1);
      ctx.fillRect(px + 8 - w, py + 11, 5, 1);
      ctx.fillStyle = '#eef6ff';
      const bob = Math.round(Math.sin(ph * 4 + x) * 1);
      if (!cov(x, y - 1)) ctx.fillRect(px, py + bob, TILE, 2);
      if (!cov(x, y + 1)) ctx.fillRect(px, py + TILE - 2, TILE, 1);
      if (!cov(x - 1, y)) ctx.fillRect(px, py, 1, TILE);
      if (!cov(x + 1, y)) ctx.fillRect(px + TILE - 1, py, 1, TILE);
    }
  }

  // A dream's tide made of stars: deep night water full of points of light
  function drawStarTile(px, py, x, y, ph, cov) {
    ctx.fillStyle = '#141a4a';
    ctx.fillRect(px, py, TILE, TILE);
    for (let k = 0; k < 3; k++) {
      const h = tileHash(x, y, 11 + k);
      const on = (Math.sin(ph * (1.5 + h * 3) + h * 20) + 1) / 2;
      ctx.fillStyle = on > 0.6 ? '#ffffff' : on > 0.3 ? '#cfd8ff' : '#6f7ccf';
      ctx.fillRect(px + Math.floor(h * 14) + 1, py + Math.floor(tileHash(x, y, 21 + k) * 14) + 1, 1, 1);
    }
    ctx.fillStyle = 'rgba(200,214,255,0.8)';
    if (!cov(x + 1, y)) ctx.fillRect(px + TILE - 2, py + ((Math.floor(ph * 3) + y) % 4) * 4, 2, 2);
  }

  // The veil: a screen-sized layer of fog (or darkness) with holes cut out
  // for Youssef's sight, point lights and beams (js/game/visibility.js
  // decides what is lit; this only draws the same spec)
  let veil = null, veilCtx = null;
  function drawVisibility(ox, oy, s) {
    // E-6: light.js draws the veil, the beam on the ground and point-light pools (no air glow) when it can
    if (Art.hooks.visibility && Art.hooks.visibility(ctx, vis, { ox, oy, w: cam.vw, h: cam.vh, tMs: (s.t || 0) * 1000, player: s.player, flash: !!s.flash, scene, view: weatherView(ox, oy) }) !== false) return;
    const spec = vis;
    const tMs = (s.t || 0) * 1000;
    // ¼-resolution screen buffer on the shared transform (coordinates below are world − (lx, ly))
    const vw = Math.ceil(canvas.width / 4), vh = Math.ceil(canvas.height / 4);
    if (!veil || veil.width !== vw || veil.height !== vh) [veil, veilCtx] = newCanvas(vw, vh);
    const v = veilCtx;
    const lx = Math.floor(ox), ly = Math.floor(oy);
    const dark = spec.mode === 'dark';
    v.setTransform(1, 0, 0, 1, 0, 0);
    v.globalCompositeOperation = 'source-over';
    v.clearRect(0, 0, vw, vh);
    v.globalAlpha = veilAt(spec, tMs);
    v.fillStyle = dark ? '#05060c' : FOG_CSS;
    v.fillRect(0, 0, vw, vh);
    v.globalAlpha = 1;
    v.globalCompositeOperation = 'destination-out';
    const q = tr.k / 4;
    v.setTransform(q, 0, 0, q, (tr.e + lx * tr.k) / 4, (tr.f + ly * tr.k) / 4);
    const hole = (cx, cy, r) => {
      const g = v.createRadialGradient(cx, cy, r * 0.45, cx, cy, r);
      g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      v.fillStyle = g;
      v.fillRect(cx - r, cy - r, r * 2, r * 2);
    };
    const sight = (spec.sight || 0) + (s.flash && dark && !spec.fixedSight ? 2 : 0);
    if (sight > 0) hole(s.player.px + 8 - lx, s.player.py + 8 - ly, sight * TILE + 8);
    const beams = [];
    for (const l of spec.lights || []) {
      const cx = l.x * TILE + 8 - lx, cy = l.y * TILE + 8 - ly;
      if (l.kind === 'point') hole(cx, cy, (l.r || 1) * TILE + 8);
      else if (l.kind === 'beam') {
        const a = beamAngle(l, tMs), half = (l.spread || 0.3) / 2, len = (l.length || 8) * TILE + 8;
        beams.push({ cx, cy, a, half, len });
        const g = v.createRadialGradient(cx, cy, 0, cx, cy, len);
        g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.8, 'rgba(0,0,0,0.9)'); g.addColorStop(1, 'rgba(0,0,0,0)');
        v.fillStyle = g;
        v.beginPath(); v.moveTo(cx, cy); v.arc(cx, cy, len, a - half, a + half); v.closePath(); v.fill();
        hole(cx, cy, TILE * 1.5);
      }
    }
    v.globalCompositeOperation = 'source-over';
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(veil, 0, 0, vw * 4, vh * 4);
    ctx.restore();
    // warm glow on top: the beam itself, and the lamps
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const b of beams) {
      ctx.globalAlpha = 0.16;
      ctx.fillStyle = '#ffe9a8';
      ctx.beginPath(); ctx.moveTo(b.cx + lx, b.cy + ly); ctx.arc(b.cx + lx, b.cy + ly, b.len, b.a - b.half, b.a + b.half); ctx.closePath(); ctx.fill();
    }
    for (const l of spec.lights || []) {
      if (l.kind !== 'point' || !l.glow) continue;
      const flick = reducedMotion ? 1 : 0.8 + 0.2 * Math.sin(tMs / 90 + l.x);
      ctx.globalAlpha = 0.35 * flick;
      ctx.fillStyle = l.color || '#ffd070';
      ctx.fillRect(l.x * TILE + 4, l.y * TILE - 2, 8, 8);
    }
    ctx.restore();
  }

  // Dark maps: black everywhere but a small radius (wide with Flash)
  function drawDark(ox, oy, s) {
    const r = s.flash ? 72 : 20;
    const cx = s.player.px + 8, cy = s.player.py + 6;
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.94)';
    ctx.beginPath();
    ctx.rect(ox, oy, cam.vw, cam.vh);
    ctx.arc(cx, cy, r, 0, Math.PI * 2, true);
    ctx.fill('evenodd');
    ctx.restore();
  }

  function drawCapsule(st, t) {
    if (cue(st.status === 'planned' ? 'capsule_planned' : 'capsule_visited', st.x * TILE + 8, st.y * TILE + 14)) return;
    const color = st.status === 'planned' ? '76,210,228' : '242,194,62';
    const px = st.x * TILE, py = st.y * TILE;
    // beacon ring expanding from the base
    const ph = (t * 0.8 + st.order * 0.13) % 1;
    ctx.strokeStyle = `rgba(${color},${(1 - ph) * 0.8})`;
    ctx.lineWidth = 1;
    const rx = 3 + ph * 10, ry = 1.5 + ph * 4;
    ctx.beginPath();
    ctx.ellipse(px + 8, py + 13, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
    // glow + shadow
    ctx.fillStyle = `rgba(${color},0.25)`;
    ctx.fillRect(px + 2, py + 12, 12, 3);
    const bob = Math.round(Math.sin(t * 3 + st.order) * 1.5) - 3;
    ctx.drawImage(capsules[st.status === 'planned' ? 'planned' : 'visited'], px, py + bob);
  }

  // ── Cloud shadows ──
  // Each cloud is pre-painted once as a solid silhouette (a soft 50% rim
  // around an opaque core, stepped in 2px rows for a pixel look); per frame
  // it is a single blit at low globalAlpha.
  function makeCloudShadow(c) {
    const lobes = CLOUD_LOBES.map(([lx, ly, rx, ry]) => [lx * c.s, ly * c.s, rx * c.s, ry * c.s]);
    let ex = 0, ey = 0;
    for (const [lx, ly, rx, ry] of lobes) { ex = Math.max(ex, Math.abs(lx) + rx); ey = Math.max(ey, Math.abs(ly) + ry); }
    const pad = 6;
    const w = Math.ceil(ex + pad) * 2, h = Math.ceil(ey + pad) * 2;
    const paint = (grow) => {
      const [cv, cc] = makeCanvas(w, h);
      cc.fillStyle = CLOUD_RGB;
      for (const [lx, ly, rx0, ry0] of lobes) {
        const rx = rx0 + grow, ry = ry0 + grow * 0.6;
        for (let yy = -Math.floor(ry / 2) * 2; yy <= ry; yy += 2) {
          const hw = Math.round(rx * Math.sqrt(Math.max(0, 1 - (yy / ry) * (yy / ry))) / 2) * 2;
          if (hw > 0) cc.fillRect(Math.round(w / 2 + lx - hw), Math.round(h / 2 + ly + yy), hw * 2, 2);
        }
      }
      return cv;
    };
    const [canvasOut, octx] = makeCanvas(w, h);
    octx.globalAlpha = 0.5;
    octx.drawImage(paint(5), 0, 0);
    octx.globalAlpha = 1;
    octx.drawImage(paint(0), 0, 0);
    return { canvas: canvasOut, w, h, x: c.x, y: c.y, v: c.v };
  }

  function drawClouds(ox, oy, t) {
    // fade out smoothly as dusk falls instead of popping off at the threshold
    const a = CLOUD_ALPHA * lv.clouds * (1 - night) * Math.min(1, (0.65 - night) / 0.15);
    if (a <= 0.002) return;
    ctx.globalAlpha = a;
    for (let i = 0; i < clouds.length; i++) {
      const c = clouds[i];
      const span = W + c.w * 2;
      const cx = Math.round(((c.x * W + t * c.v) % span) - c.w);
      const spanY = H + c.h;
      let cy = (c.y * H + Math.sin(t * 0.05 + i * 1.7) * 6 + t * c.v * 0.12) % spanY;
      if (cy < 0) cy += spanY;
      const yy = Math.round(cy - c.h / 2);
      if (cx > ox + cam.vw || cx + c.w < ox || yy > oy + cam.vh || yy + c.h < oy) continue;
      ctx.drawImage(c.canvas, cx, yy);
    }
    ctx.globalAlpha = 1;
  }

  // ── Field marks in CSS px (midpass A/F 2): flat paper, 2 px ink, never pulsing ──
  // Colours are the shell's fixed speech tokens (tokens.css), read once.
  const tokenOr = (name, fb) => {
    try { return (typeof getComputedStyle === 'function' && getComputedStyle(document.documentElement).getPropertyValue(name).trim()) || fb; } catch { return fb; }
  };
  let markPaper = null, markInk = null;
  function markColours() {
    if (!markPaper) { markPaper = tokenOr('--speech-bg', '#FFFDF2'); markInk = tokenOr('--speech-fg', '#142C46'); }
  }
  /** Rounded rect path in the current (backing) space. */
  function rrect(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.arcTo(x + w, y, x + w, y + r, r);
    c.lineTo(x + w, y + h - r); c.arcTo(x + w, y + h, x + w - r, y + h, r);
    c.lineTo(x + r, y + h); c.arcTo(x, y + h, x, y + h - r, r);
    c.lineTo(x, y + r); c.arcTo(x, y, x + r, y, r);
    c.closePath();
  }
  /** One-line camera glyph centred on (cx, cy), w wide, in backing px (u = backing per CSS px). */
  function cameraGlyph(c, cx, cy, w, u, lens = true) {
    const h = w * 0.64, x = cx - w / 2, y = cy - h / 2 + w * 0.06;
    c.beginPath();
    // body with the viewfinder hump on top
    const hx = cx - w * 0.2, hw = w * 0.34, hh = w * 0.14, r = w * 0.14;
    c.moveTo(x + r, y); c.lineTo(hx, y); c.lineTo(hx + hw * 0.18, y - hh); c.lineTo(hx + hw * 0.82, y - hh); c.lineTo(hx + hw, y);
    c.lineTo(x + w - r, y); c.arcTo(x + w, y, x + w, y + r, r);
    c.lineTo(x + w, y + h - r); c.arcTo(x + w, y + h, x + w - r, y + h, r);
    c.lineTo(x + r, y + h); c.arcTo(x, y + h, x, y + h - r, r);
    c.lineTo(x, y + r); c.arcTo(x, y, x + r, y, r);
    c.closePath();
    c.fill(); c.stroke();
    if (!lens) return;
    c.beginPath(); c.arc(cx, y + h / 2, w * 0.2, 0, Math.PI * 2); c.stroke();
  }
  // ── Photo spots: a stationary 22 px paper camera on the true tile centre; a check once captured ──
  /** Is a body on (x, y) or (x, y + 1)? (player by its live position, people by tile + walk offset) */
  function occ(list, x, y) {
    for (let i = 0; i < list.length; i++) {
      const d = list[i], dx = Math.round(d.x + (d.ox || 0)), dy = Math.round(d.y + (d.oy || 0));
      if (dx === x && (dy === y || dy === y + 1)) return true;
    }
    return false;
  }
  function spotOccupied(x, y, s) {
    const pl = s.player;
    if (pl && !pl.hidden) {
      const px = Math.round(pl.px / TILE), py = Math.round(pl.py / TILE);
      if (px === x && (py === y || py === y + 1)) return true;
    }
    return occ(s.npcs || EMPTY_LIST, x, y) || occ(s.duelists || EMPTY_LIST, x, y) || occ(s.travellers || EMPTY_LIST, x, y);
  }
  function drawPhotoSpot(ps, t, done) {
    markColours();
    const u = cam.dpr || 1;
    const cx = (ps.x * TILE + 8) * tr.k + tr.e, cy = (ps.y * TILE + 8) * tr.k + tr.f;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.fillStyle = markPaper; ctx.strokeStyle = markInk; ctx.lineWidth = 2 * u;
    if (done) ctx.globalAlpha = 0.72;
    cameraGlyph(ctx, cx, cy, 22 * u, u, !done);
    if (done) {
      // the shot is in the album: a check where the lens was
      const ly = cy + 22 * u * 0.06;
      ctx.beginPath(); ctx.moveTo(cx - 3.8 * u, ly + 0.2 * u); ctx.lineTo(cx - 1.1 * u, ly + 2.9 * u); ctx.lineTo(cx + 4 * u, ly - 2.6 * u);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Simple animated fire used only if sprites.js has no bonfire art
  function drawBonfireFallback(px, py, t) {
    const f = Math.floor(t * 6) % 2;
    ctx.fillStyle = '#6a4228';
    ctx.fillRect(px + 3, py + 12, 10, 2); ctx.fillRect(px + 5, py + 11, 6, 1);
    ctx.fillStyle = '#e8602c';
    ctx.fillRect(px + 5, py + 7 + f, 6, 4 - f); ctx.fillRect(px + 7, py + 4 + f, 2, 3);
    ctx.fillStyle = '#ffd050';
    ctx.fillRect(px + 6, py + 9, 4, 2); ctx.fillRect(px + 7 + f, py + 7, 1, 2);
  }

  function drawWindmillSails(b, t) {
    const cx = b.x * TILE + b.w * 8 + 1, cy = b.y * TILE + 11;
    ctx.fillStyle = '#f4ecd8';
    const a = t * 0.8;
    for (let k = 0; k < 4; k++) {
      const ang = a + (k * Math.PI) / 2;
      for (let r = 2; r < 13; r++) ctx.fillRect(Math.round(cx + Math.cos(ang) * r) - 1, Math.round(cy + Math.sin(ang) * r) - 1, 2, 2);
    }
    ctx.fillStyle = '#5a3a2a';
    ctx.fillRect(cx - 2, cy - 2, 3, 3);
  }

  // Paint a row-string pixel mask ('X' = on) at (x, y)
  function mask(rows, x, y, color) {
    ctx.fillStyle = color;
    for (let r = 0; r < rows.length; r++) {
      const row = rows[r];
      let run = -1;
      for (let c = 0; c <= row.length; c++) {
        const on = c < row.length && row.charCodeAt(c) === 88;
        if (on && run < 0) run = c;
        else if (!on && run >= 0) { ctx.fillRect(x + run, y + r, c - run, 1); run = -1; }
      }
    }
  }

  // Emote bubble over Youssef's head: '!', '?', 'heart', 'camera', 'shiver', 'music'
  function drawEmote(emote, player, t = 0) {
    const shake = emote === 'shiver' ? (Math.floor(t * 18) % 2) : 0;
    const x = Math.round(player.px) + 4 + shake, y = Math.round(player.py) - 16;
    if (cue('emote:' + emote, x + 4, y + 12)) return;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x - 1, y, 10, 10);
    ctx.fillStyle = '#1a1a24';
    ctx.fillRect(x - 2, y + 1, 1, 8); ctx.fillRect(x + 9, y + 1, 1, 8); ctx.fillRect(x, y - 1, 8, 1); ctx.fillRect(x, y + 10, 8, 1);
    ctx.fillRect(x + 3, y + 11, 2, 1);
    switch (emote) {
      case '!':
        ctx.fillStyle = '#e83c3c'; ctx.fillRect(x + 3, y + 2, 2, 4); ctx.fillRect(x + 3, y + 7, 2, 1);
        break;
      case 'heart': {
        const beat = Math.floor(t * 4) % 4 === 0 ? 0 : 1; // little heartbeat
        mask(EMOTE_HEART, x, y + 2 - beat + 1, '#f05a8c');
        ctx.fillStyle = '#ffffff'; ctx.fillRect(x + 1, y + 3 - beat + 1, 1, 1);
        break;
      }
      case 'camera': {
        mask(EMOTE_CAMERA, x, y + 2, '#2a2a36');
        mask(EMOTE_CAMERA_LENS, x, y + 2, '#f2c23e');
        const flash = (t % 1.2) < 0.15;
        ctx.fillStyle = '#1a1a24';
        ctx.fillRect(x + 3, y + 5, 1, 1);
        ctx.fillStyle = flash ? '#ffffff' : '#6ab0e8';
        ctx.fillRect(x + 4, y + 5, 1, 1);
        if (flash) { ctx.fillStyle = '#ffffff'; ctx.fillRect(x + 6, y + 3, 1, 1); }
        break;
      }
      case 'shiver':
        mask(EMOTE_WAVE, x, y + 2, '#3cc8e8');
        mask(EMOTE_WAVE, x, y + 6, '#8ae4f6');
        break;
      case 'music': {
        const hop = Math.floor(t * 4) % 2;
        mask(EMOTE_NOTE, x + 1, y + 1 + hop, '#e0a224');
        break;
      }
      default: // '?'
        mask(EMOTE_QUESTION, x + 1, y + 2, '#e0a224');
    }
  }

  // Crimson-gold crossed swords bobbing over a trainer still up for a duel;
  // a small green ✓ (no aura) once beaten
  function drawDuelBadge(d, t, done) {
    const px = d.x * TILE, py = d.y * TILE;
    if (cue(done ? 'duel_done' : 'duel', px + 8, py - 2 + (done ? 0 : Math.round(Math.sin(t * 4) * 1)))) return;
    if (done) {
      const x = px + 5, y = py - 13;
      ctx.globalAlpha = 0.85;
      mask(DUEL_CHECK, x + 1, y + 1, '#1a1a24');
      mask(DUEL_CHECK, x, y, '#5ad06a');
      ctx.globalAlpha = 1;
      return;
    }
    const bob = Math.round(Math.sin(t * 4 + d.x * 0.9) * 1.5);
    const x = px + 2, y = py - 21 + bob;
    // pulsing crimson aura ring
    const ph = (t * 0.9 + d.x * 0.17) % 1;
    ctx.globalAlpha = (1 - ph) * 0.55;
    ctx.fillStyle = '#ff5a4a';
    const g = Math.round(ph * 3);
    ctx.fillRect(x - g, y - 1 - g, 12 + g * 2, 1); ctx.fillRect(x - g, y + 10 + g, 12 + g * 2, 1);
    ctx.fillRect(x - 1 - g, y - g, 1, 10 + g * 2); ctx.fillRect(x + 12 + g, y - g, 1, 10 + g * 2);
    ctx.globalAlpha = 1;
    // badge body: dark outline, crimson fill, gold trim
    ctx.fillStyle = '#1a1a24';
    ctx.fillRect(x + 1, y - 1, 10, 1); ctx.fillRect(x + 1, y + 10, 10, 1);
    ctx.fillRect(x, y, 1, 10); ctx.fillRect(x + 11, y, 1, 10);
    ctx.fillRect(x + 5, y + 11, 2, 1);
    ctx.fillStyle = '#c8283c';
    ctx.fillRect(x + 1, y, 10, 10);
    ctx.fillStyle = '#8c1828';
    ctx.fillRect(x + 1, y + 8, 10, 2);
    ctx.fillStyle = '#f2c23e';
    ctx.fillRect(x + 1, y, 10, 1);
    // crossed swords; the blades glint every couple of seconds
    const glint = ((t * 0.5 + d.y * 0.11) % 1) < 0.1;
    mask(DUEL_BLADES, x + 3, y + 2, glint ? '#ffffff' : '#e8eef6');
    mask(DUEL_HILTS, x + 3, y + 2, '#f2c23e');
  }

  // ── Interact prompt (midpass A/F 2): one cream speech silhouette, 2 px ink, 24 px tall,
  // stationary. Its tail tip stays on the real target; when the bubble would cover a
  // body it moves to the clear side with a 6 px gap and the tail turns to the target.
  // A registered 'prompt' / 'prompt_photo' cue (props.js) is used when no move is needed.
  // tail tip (L) above the faced actor's head, or above the faced tile's top (legacy heights)
  const PROMPT_LIFT = { npc: 1, duelist: 1, photo: 1, sign: 2, ferry: 6, building: -6 };
  const BUB = { w: 28, h: 19, r: 7, tail: 6, gap: 6 };       // CSS px
  const obst = [];                                             // reused actor rects (world L)
  for (let i = 0; i < 12; i++) obst.push({ x0: 0, y0: 0, x1: 0, y1: 0 });
  function actorRect(i, sf, wx, wy) {
    const b = sf.bounds, o = obst[i], inset = b.w * 0.2;      // the cell is wider than the body
    o.x0 = wx + b.x + inset; o.x1 = wx + b.x + b.w - inset; o.y0 = wy + b.y; o.y1 = wy + b.y + b.h;
    return o;
  }
  function drawPrompt(p, s, playerLook, figs = EMPTY_LIST) {
    const photo = p.kind === 'photo';
    // the target: the actor's head (npc, duellist, Youssef on a photo spot), else the old tip heights
    const tx = p.x * TILE + 8;
    const lift = PROMPT_LIFT[p.kind] ?? 2;
    let ty = p.y * TILE - lift;
    let n = 0, tgt = null;
    const pl = s.player;
    const plSurf = sheetFor(playerLook).cells[DIR_ROW[pl.dir] ?? 0][0];
    if (!pl.hidden) n = (actorRect(n, plSurf, pl.px + 8, pl.py + 16), n + 1);
    const near = (ax, ay) => Math.abs(ax - p.x) <= 2 && Math.abs(ay - p.y) <= 2;
    for (const a of s.npcs) if (n < obst.length && near(a.x, a.y)) {
      const sf = sheetFor(a.look).cells[DIR_ROW[a.dir] ?? 0][0];
      const r = actorRect(n++, sf, a.x * TILE + 8, a.y * TILE + 16 + (a.bob || 0));
      if (a.x === p.x && a.y === p.y) { ty = r.y0 - lift; tgt = r; }
    }
    const ds = s.duelists || EMPTY_LIST, tv = s.travellers || EMPTY_LIST;
    const nd = ds.length, nt = nd + tv.length;
    for (let i = 0; i < nt + figs.length; i++) {
      const a = i < nd ? ds[i] : i < nt ? tv[i - nd] : figs[i - nt];
      if (n >= obst.length || !a.look || !near(Math.round(a.x + (a.ox || 0)), Math.round(a.y + (a.oy || 0)))) continue;
      const sf = sheetFor(a.look).cells[DIR_ROW[a.dir] ?? 0][0];
      const r = actorRect(n++, sf, (a.x + (a.ox || 0)) * TILE + 8, (a.y + (a.oy || 0)) * TILE + 16);
      if (a.x === p.x && a.y === p.y) { ty = r.y0 - lift; tgt = r; }
    }
    if (photo && !pl.hidden) ty = obst[0].y0 - lift;
    // bubble rect in world L, tip at (tx, ty)
    const cssPerL = cam.tileCss / TILE;
    const bw = BUB.w / cssPerL, bh = BUB.h / cssPerL, tl = BUB.tail / cssPerL, gap = BUB.gap / cssPerL;
    // the bubble's rect: x0 (left) and yb (the bottom edge, where the tail leaves)
    const blocker = (x0, yb) => {
      const y0 = yb - bh, x1 = x0 + bw;
      for (let i = 0; i < n; i++) {
        const o = obst[i];
        if (x0 < o.x1 + gap && x1 > o.x0 - gap && y0 < o.y1 + gap && yb > o.y0 - gap) return o;
      }
      return null;
    };
    const overlap = (x0, yb) => {
      let a = 0;
      for (let i = 0; i < n; i++) {
        const o = obst[i];
        const w = Math.min(x0 + bw, o.x1) - Math.max(x0, o.x0), h = Math.min(yb, o.y1) - Math.max(yb - bh, o.y0);
        if (w > 0 && h > 0) a += w * h;
      }
      return a;
    };
    let bx = tx - bw / 2, by = ty - tl;
    if (blocker(bx, by)) {
      // walk out to each side past whoever is in the way, and try just above the heads;
      // the clear spot nearest the target wins, else the one covering least of anyone
      const cands = [];
      for (const dir of [1, -1]) {
        let x = bx;
        for (let step = 0; step < 4; step++) {
          const o = blocker(x, by);
          if (!o) { cands.push([x, by]); break; }
          x = dir > 0 ? o.x1 + gap + 0.01 : o.x0 - gap - bw - 0.01;
        }
      }
      let top = by;
      for (let i = 0; i < n; i++) { const o = obst[i]; if (o.x0 < tx + bw / 2 + gap && o.x1 > tx - bw / 2 - gap && o.y1 > by - bh - gap) top = Math.min(top, o.y0 - gap - 0.01); }
      if (!blocker(bx, top)) cands.push([bx, top]);
      // beside the faced person's head, the tail pointing in at it
      if (tgt) for (const x of [tgt.x1 + gap + 0.01, tgt.x0 - gap - bw - 0.01]) { const yb = tgt.y0 + bh * 0.9; if (!blocker(x, yb)) cands.push([x, yb]); }
      const cost = (c) => Math.hypot(Math.max(0, c[0] - tx, tx - (c[0] + bw)), ty - c[1]);
      if (cands.length) {
        cands.sort((p1, p2) => cost(p1) - cost(p2));
        [bx, by] = cands[0];
      } else {
        const tries = [[bx, by], [bx, top]];
        for (let i = 0; i < n; i++) { const o = obst[i]; tries.push([o.x1 + gap, by], [o.x0 - gap - bw, by]); }
        tries.sort((p1, p2) => overlap(p1[0], p1[1]) - overlap(p2[0], p2[1]) || cost(p1) - cost(p2));
        [bx, by] = tries[0];
      }
    }
    const moved = Math.abs(bx - (tx - bw / 2)) > 0.01 || Math.abs(by - (ty - tl)) > 0.01;
    if (!moved && cue(photo ? 'prompt_photo' : 'prompt', tx, ty)) return;
    // paint in backing px
    markColours();
    const u = cam.dpr || 1;
    const X = bx * tr.k + tr.e, Y = (by - bh) * tr.k + tr.f;
    const W = BUB.w * u, Hh = BUB.h * u, R = BUB.r * u;
    const TX = tx * tr.k + tr.e, TY = ty * tr.k + tr.f;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    // one silhouette: body + tail as a single path, the tail's base on the bottom edge nearest the target
    // the tail leaves the bottom edge nearest the target and points at it (≤ 9 px long)
    const half = 4 * u;
    const baseC = Math.max(X + R + half, Math.min(X + W - R - half, TX));
    let ex = TX - baseC, ey = TY - u - (Y + Hh);
    const el = Math.hypot(ex, ey), maxL = 9 * u;
    if (el > maxL) { ex *= maxL / el; ey *= maxL / el; }
    if (ey < 3 * u) ey = 3 * u;
    ctx.beginPath();
    ctx.moveTo(X + R, Y); ctx.lineTo(X + W - R, Y); ctx.arcTo(X + W, Y, X + W, Y + R, R);
    ctx.lineTo(X + W, Y + Hh - R); ctx.arcTo(X + W, Y + Hh, X + W - R, Y + Hh, R);
    ctx.lineTo(baseC + half, Y + Hh); ctx.lineTo(baseC + ex, Y + Hh + ey); ctx.lineTo(baseC - half, Y + Hh);
    ctx.lineTo(X + R, Y + Hh); ctx.arcTo(X, Y + Hh, X, Y + Hh - R, R);
    ctx.lineTo(X, Y + R); ctx.arcTo(X, Y, X + R, Y, R);
    ctx.closePath();
    ctx.fillStyle = markPaper; ctx.strokeStyle = markInk; ctx.lineWidth = 2 * u;
    ctx.fill(); ctx.stroke();
    const cx = X + W / 2, cy = Y + Hh / 2;
    if (photo) {
      ctx.lineWidth = 1.75 * u;
      cameraGlyph(ctx, cx, cy - 0.5 * u, 14 * u, u);
    } else {
      ctx.fillStyle = markInk;
      for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.arc(cx + i * 6 * u, cy, 1.7 * u, 0, Math.PI * 2); ctx.fill(); }
    }
    ctx.restore();
  }

  // ═══ ATMOSPHERE ═══

  function updateAtmosphere(s) {
    const interior = !!world.interior;
    const look = s.look || null;
    let region = typeof s.region === 'string' ? s.region : null;
    if (!region && !interior && world.regionAt && s.player) region = world.regionAt(s.player.x, s.player.y);
    if (atmoDirty || region !== atmoRegion || look !== atmoLook || interior !== atmoInterior) {
      const instant = atmoInstant || interior !== atmoInterior;
      atmoRegion = region; atmoLook = look; atmoInterior = interior; atmoDirty = false; atmoInstant = false;
      const next = resolveAtmosphere({ regionId: region, look, override: atmoOverride, interior, openAir: !!world.gradeable });
      const changed = next.gradeCss !== atmo.gradeCss || next.overlayCss !== atmo.overlayCss || next.tintCss !== atmo.tintCss;
      if (changed && !instant) {
        prevGrade = atmo.gradeCss; prevWash = atmo.overlayCss; prevTint = atmo.tintCss; gradeMix = 0;
      } else if (instant) { prevGrade = prevWash = prevTint = null; gradeMix = 1; }
      if (next.wind !== atmo.wind || !rainSprites) rainSprites = makeRainSprites(next.wind);
      if (next.sight > 0) {
        fogHole = makeFogHole(next.sight * TILE);
        if (lv.sightR <= 0) lv.sightR = next.sight * TILE;
      }
      atmo = next;
      if (instant) {
        lv.rain = atmo.rain; lv.mist = atmo.mist; lv.fog = atmo.fog; lv.wind = atmo.wind; lv.clouds = atmo.clouds;
        lv.stars = atmo.stars ? 1 : 0; lv.depth = atmo.nightDepth;
        lv.sightK = atmo.sight > 0 ? 1 : 0;
        if (atmo.sight > 0) lv.sightR = atmo.sight * TILE;
      }
    }
    // ease the weather levels (plain numbers: no allocation)
    const dt = s.dt || 0;
    const k = Math.min(1, dt * 0.9);
    lv.rain += (atmo.rain - lv.rain) * k;
    lv.mist += (atmo.mist - lv.mist) * k;
    lv.fog += (atmo.fog - lv.fog) * k;
    lv.wind += (atmo.wind - lv.wind) * k;
    lv.clouds += (atmo.clouds - lv.clouds) * k;
    lv.stars += ((atmo.stars ? 1 : 0) - lv.stars) * k;
    lv.depth += (atmo.nightDepth - lv.depth) * k;
    lv.sightK += ((atmo.sight > 0 ? 1 : 0) - lv.sightK) * Math.min(1, dt * 1.5);
    if (atmo.sight > 0) lv.sightR += (atmo.sight * TILE - lv.sightR) * k;
    if (gradeMix < 1) {
      gradeMix = Math.min(1, gradeMix + dt * 0.8);
      if (gradeMix >= 1) prevGrade = prevWash = prevTint = null;
    }
  }

  // Colour grade: a multiply pass (cool / warm / dusk) then flat washes,
  // cross-faded from the previous region's grade on a change
  function drawGrade(ox, oy) {
    const w = cam.vw, h = cam.vh;
    if (atmo.gradeCss || prevGrade) {
      ctx.globalCompositeOperation = 'multiply';
      if (prevGrade) { ctx.globalAlpha = 1 - gradeMix; ctx.fillStyle = prevGrade; ctx.fillRect(ox, oy, w, h); }
      if (atmo.gradeCss) { ctx.globalAlpha = gradeMix; ctx.fillStyle = atmo.gradeCss; ctx.fillRect(ox, oy, w, h); }
      ctx.globalCompositeOperation = 'source-over';
    }
    // wash + look.tint, pre-folded into a single flat overlay by resolveAtmosphere
    if (prevWash) { ctx.globalAlpha = 1 - gradeMix; ctx.fillStyle = prevWash; ctx.fillRect(ox, oy, w, h); }
    if (atmo.overlayCss) { ctx.globalAlpha = gradeMix; ctx.fillStyle = atmo.overlayCss; ctx.fillRect(ox, oy, w, h); }
    if (prevTint) { ctx.globalAlpha = 1 - gradeMix; ctx.fillStyle = prevTint; ctx.fillRect(ox, oy, w, h); }
    if (atmo.tintCss) { ctx.globalAlpha = gradeMix; ctx.fillStyle = atmo.tintCss; ctx.fillRect(ox, oy, w, h); }
    ctx.globalAlpha = 1;
  }

  // Slanted 1px streaks (3 lengths) for the current wind, alpha rising to the tip
  function makeRainSprites(wind) {
    const slope = wind * 0.55;
    const out = [];
    let anchor = 0;
    for (const L of RAIN_LENS) {
      const w = Math.ceil(Math.abs(slope) * L) + 1;
      const [c, cc] = makeCanvas(w, L);
      const x0 = slope < 0 ? w - 1 : 0;
      for (let i = 0; i < L; i++) {
        cc.fillStyle = `rgba(214,234,246,${(0.35 + 0.6 * (i / (L - 1))).toFixed(2)})`;
        cc.fillRect(x0 + Math.round(slope * i), i, 1, 1);
      }
      anchor = x0;
      out.push(c);
    }
    return { canvases: out, anchor };
  }

  function makeSplash() {
    const [c, cc] = makeCanvas(5, 2);
    cc.fillStyle = 'rgba(214,236,248,0.75)';
    cc.fillRect(0, 1, 1, 1); cc.fillRect(4, 1, 1, 1); cc.fillRect(2, 0, 1, 1);
    cc.fillStyle = 'rgba(214,236,248,0.35)';
    cc.fillRect(1, 1, 3, 1);
    return c;
  }

  function spawnDrop(i, anywhere) {
    const vw = cam.vw, vh = cam.vh;
    rainX[i] = Math.random() * (vw + 48) - 24;
    rainY[i] = anywhere ? Math.random() * vh : -12 - Math.random() * 40;
    rainV[i] = 170 + Math.random() * 110;
    rainLand[i] = Math.max(rainY[i] + 16, Math.random() * (vh + 8));
    rainS[i] = 0;
    rainK[i] = (Math.random() * 3) | 0;
  }

  // Rain: a fixed pool of drops anchored to the world (they shift with the
  // camera), slanted by the wind, each ending in a tiny splash
  function drawRain(ox, oy, dt) {
    const vw = cam.vw, vh = cam.vh;
    const scale = Math.min(1.25, (vw * vh) / RAIN_REF_AREA);
    const n = Math.min(RAIN_MAX, Math.round(RAIN_MAX * lv.rain * scale * (reducedMotion ? 0.35 : 1)));
    let dx = ox - lastOx, dy = oy - lastOy;
    lastOx = ox; lastOy = oy;
    if (!(Math.abs(dx) < vw && Math.abs(dy) < vh)) { dx = 0; dy = 0; for (let i = 0; i < RAIN_MAX; i++) rainV[i] = 0; }
    if (n <= 0) return;
    const drift = lv.wind * 0.55;
    const span = vw + 48;
    const sprites = rainSprites.canvases, anchor = rainSprites.anchor;
    ctx.globalAlpha = night > 0.5 ? 0.7 : 0.85;
    for (let i = 0; i < n; i++) {
      if (rainV[i] === 0) spawnDrop(i, true);
      rainX[i] -= dx; rainY[i] -= dy; rainLand[i] -= dy;
      if (rainS[i] > 0) {
        rainS[i] -= dt;
        ctx.drawImage(splashSprite, Math.round(ox + rainX[i]) - 2, Math.round(oy + rainLand[i]));
        if (rainS[i] <= 0) spawnDrop(i, false);
        continue;
      }
      const v = rainV[i] * dt;
      rainY[i] += v;
      rainX[i] += v * drift;
      if (rainX[i] < -24) rainX[i] += span; else if (rainX[i] > vw + 24) rainX[i] -= span;
      if (rainY[i] >= rainLand[i]) { rainS[i] = 0.12; continue; }
      if (rainY[i] > vh + 12 || rainY[i] < -80) { spawnDrop(i, false); continue; }
      const spr = sprites[rainK[i]];
      ctx.drawImage(spr, Math.round(ox + rainX[i]) - anchor, Math.round(oy + rainY[i]));
    }
    ctx.globalAlpha = 1;
  }

  // A soft, pixel-stepped band of low mist (painted once)
  function makeMistBand(k) {
    const w = 176, h = 18;
    const paint = (grow) => {
      const [cv, cc] = makeCanvas(w, h);
      cc.fillStyle = MIST_RGB;
      for (let i = 0; i < 7; i++) {
        const cx = Math.round(tileHash(k, i, 41) * w), rx = 14 + tileHash(k, i, 42) * 22 + grow;
        const ry = 3 + tileHash(k, i, 43) * 3 + grow * 0.4, cy = h / 2 + (tileHash(k, i, 44) - 0.5) * 4;
        for (let yy = -Math.floor(ry); yy <= ry; yy++) {
          const hw = Math.round(rx * Math.sqrt(Math.max(0, 1 - (yy / ry) * (yy / ry))) / 2) * 2;
          if (hw <= 0) continue;
          // wrap horizontally so the band tiles seamlessly
          for (const ox of [-w, 0, w]) cc.fillRect(cx - hw + ox, Math.round(cy + yy), hw * 2, 1);
        }
      }
      return cv;
    };
    const [c, cc] = makeCanvas(w, h);
    cc.globalAlpha = 0.45; cc.drawImage(paint(4), 0, 0);
    cc.globalAlpha = 1; cc.drawImage(paint(0), 0, 0);
    return c;
  }

  // Mist: world-anchored bands drifting with the wind, breathing slowly
  function drawMist(ox, oy, t) {
    const r0 = Math.floor(oy / MIST_SPACING) - 1, r1 = Math.ceil((oy + cam.vh) / MIST_SPACING);
    const dir = lv.wind < 0 ? -1 : 1;
    const speed = reducedMotion ? 2 : 4 + Math.abs(lv.wind) * 10;
    for (let r = r0; r <= r1; r++) {
      const band = mistBands[((r % 3) + 3) % 3];
      const bw = band.width;
      const a = lv.mist * (0.3 + 0.16 * Math.sin(t * 0.25 + r * 1.9));
      if (a <= 0.01) continue;
      ctx.globalAlpha = a;
      const y = r * MIST_SPACING + Math.round(Math.sin(t * 0.18 + r) * 4);
      const shift = (t * speed * (1 + (((r % 2) + 2) % 2) * 0.6) * dir + r * 61) % bw;
      let x = Math.floor((ox - shift) / bw) * bw + shift;
      for (; x < ox + cam.vw; x += bw) ctx.drawImage(band, Math.round(x), y);
    }
    ctx.globalAlpha = 1;
  }

  // Heavy fog hole: dithered ring at 2 world px per pixel, transparent inside
  function makeFogHole(radiusPx) {
    const n = Math.max(8, Math.ceil(radiusPx)); // n×n pixels → 2n world px
    const [c, cc] = makeCanvas(n, n);
    const img = cc.createImageData(n, n), d = img.data;
    const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const dx = (x + 0.5) / n * 2 - 1, dy = (y + 0.5) / n * 2 - 1;
      const r = Math.sqrt(dx * dx + dy * dy);
      let a = Math.min(1, Math.max(0, (r - 0.5) / 0.5));
      a = a * a * (3 - 2 * a);
      const q = Math.floor(a * 4 + BAYER[(y & 3) * 4 + (x & 3)] / 16) / 4; // 4 dithered steps
      const i = (y * n + x) * 4;
      d[i] = FOG_RGB[0]; d[i + 1] = FOG_RGB[1]; d[i + 2] = FOG_RGB[2]; d[i + 3] = Math.round(Math.min(1, q) * 255);
    }
    cc.putImageData(img, 0, 0);
    return c;
  }

  function drawSightFog(ox, oy, player) {
    const R = Math.round(lv.sightR + (1 - lv.sightK) * 200); // opens up as it fades
    const cx = Math.round(player.px + 8), cy = Math.round(player.py + 6);
    const x0 = cx - R, y0 = cy - R, d = R * 2;
    ctx.globalAlpha = Math.min(1, lv.sightK);
    ctx.drawImage(fogHole, x0, y0, d, d);
    ctx.fillStyle = FOG_CSS;
    const vx1 = ox + cam.vw + 1, vy1 = oy + cam.vh + 1;
    if (y0 > oy) ctx.fillRect(ox - 1, oy - 1, cam.vw + 2, y0 - oy + 1);
    if (y0 + d < vy1) ctx.fillRect(ox - 1, y0 + d, cam.vw + 2, vy1 - y0 - d);
    if (x0 > ox) ctx.fillRect(ox - 1, y0, x0 - ox + 1, d);
    if (x0 + d < vx1) ctx.fillRect(x0 + d, y0, vx1 - x0 - d, d);
    ctx.globalAlpha = 1;
  }

  // Stars reflected on the water (parallax, twinkling), forced-night scenes
  function drawStars(ox, oy, t) {
    const vw = cam.vw, vh = cam.vh;
    ctx.fillStyle = '#f4f2ff';
    for (let i = 0; i < STAR_N; i++) {
      const sx = ox + ((((starU[i] - ox * 0.4) % vw) + vw) % vw);
      const sy = oy + ((((starV[i] - oy * 0.4) % vh) + vh) % vh);
      const g = world.groundAt(Math.floor(sx / TILE), Math.floor(sy / TILE));
      if (g !== G.WATER && g !== G.DEEP) continue;
      const tw = 0.5 + 0.5 * Math.sin(t * starP[i] * 2 + i * 1.7);
      ctx.globalAlpha = Math.min(1, night) * lv.stars * (0.25 + 0.75 * tw);
      const x = Math.round(sx), y = Math.round(sy);
      ctx.fillRect(x, y, 1, 1);
      if (i % 6 === 0 && tw > 0.7) { ctx.fillRect(x - 1, y, 3, 1); ctx.fillRect(x, y - 1, 1, 3); }
    }
    ctx.globalAlpha = 1;
  }

  // Sheet lightning: a rare double flash (never with reduced motion)
  function drawLightning(ox, oy, dt) {
    flashCool -= dt;
    if (flashCool <= 0) { flash = 1; flashCool = 5 + Math.random() * 9; }
    if (flash <= 0.01) return;
    const pulse = flash > 0.7 || (flash > 0.35 && flash < 0.5) ? 1 : 0.4;
    ctx.globalAlpha = 0.28 * flash * pulse;
    ctx.fillStyle = '#eef4ff';
    ctx.fillRect(ox, oy, cam.vw, cam.vh);
    ctx.globalAlpha = 1;
    flash -= dt * 2.2;
  }

  // Night: a reusable ¼-resolution darkness mask on the shared transform, holes
  // for the nearest light pools, then warm additive glows (§10 night lights)
  function nearestLamps(px, py, max) {
    let n = 0;
    for (let i = 0; i < lamps.length; i++) {
      const l = lamps[i];
      const d = (l.x - px) * (l.x - px) + (l.y - py) * (l.y - py);
      if (n < max) { let j = n++; while (j > 0 && poolD[j - 1] > d) { poolD[j] = poolD[j - 1]; poolI[j] = poolI[j - 1]; j--; } poolD[j] = d; poolI[j] = i; }
      else if (d < poolD[n - 1]) { let j = n - 1; while (j > 0 && poolD[j - 1] > d) { poolD[j] = poolD[j - 1]; poolI[j] = poolI[j - 1]; j--; } poolD[j] = d; poolI[j] = i; }
    }
    return n;
  }
  function drawNight(ox, oy, t, s) {
    const lw = light.width, lh = light.height;
    lctx.setTransform(1, 0, 0, 1, 0, 0);
    lctx.globalCompositeOperation = 'source-over';
    lctx.clearRect(0, 0, lw, lh);
    lctx.fillStyle = 'rgba(12,16,56,' + (lv.depth * night) + ')';
    lctx.fillRect(0, 0, lw, lh);
    lctx.globalCompositeOperation = 'destination-out';
    const q = tr.k / 4;
    lctx.setTransform(q, 0, 0, q, tr.e / 4, tr.f / 4);
    const hole = (x, y, r, a = 1, sy = 1) => {
      if (x < ox - r || y < oy - r * sy || x > ox + cam.vw + r || y > oy + cam.vh + r * sy) return;
      const g = lctx.createRadialGradient(x, y / sy, 0, x, y / sy, r);
      g.addColorStop(0, 'rgba(0,0,0,' + a + ')');
      g.addColorStop(0.55, 'rgba(0,0,0,' + (a * 0.55) + ')');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      lctx.fillStyle = g;
      if (sy !== 1) { lctx.save(); lctx.scale(1, sy); lctx.fillRect(x - r, y / sy - r, r * 2, r * 2); lctx.restore(); }
      else lctx.fillRect(x - r, y - r, r * 2, r * 2);
    };
    // the nearest lamps only (8 on phones, 4 on low tiers); the rest keep their glass core
    const maxPools = Math.min(POOL_MAX, scene.touch ? Art.TIERS[scene.tier].pools : Art.TIERS[scene.tier].pools * 2);
    const np = nearestLamps(s.player.px + 8, s.player.py + 8, maxPools);
    for (let i = 0; i < np; i++) {
      const l = lamps[poolI[i]], spec = artLight(l.kind);
      if (spec && spec.pool) hole(l.x, l.y + (spec.pool.dy || 0) / A_PER_L, spec.pool.rx / A_PER_L, 0.95, spec.pool.ry / spec.pool.rx);
      else hole(l.x, l.y + 6, l.r, 0.95);
    }
    for (const w of windows) hole(w.x + w.w / 2, w.y + w.h / 2, w.lighthouse ? 70 : 16, 0.7);
    // player's own lantern glow
    hole(s.player.px + 8, s.player.py + 6, 40, 0.65);
    for (const st of world.stickers) if (!s.collected.has(st.id)) hole(st.x * TILE + 8, st.y * TILE + 6, 26, 0.9);
    // bonfires: big warm pools of light that breathe with the flames
    for (let i = 0; i < bonfires.length; i++) {
      const b = bonfires[i], spec = artLight(b.kind);
      const fl = reducedMotion ? 0 : Math.sin(t * 9 + b.seed) * 3 + Math.sin(t * 23 + b.seed * 2) * 2;
      if (spec && spec.pool) hole(b.x, b.y, spec.pool.rx / A_PER_L * (1 + fl / 100), 0.97, spec.pool.ry / spec.pool.rx);
      else hole(b.x, b.y, 54 + fl, 0.97);
    }
    // unsnapped photo spots glow faintly so they can still be found at night
    const snapped = s.snappedPhotos || EMPTY_SET;
    for (let i = 0; i < photoSpots.length; i++) {
      const ps = photoSpots[i];
      if (!snapped.has(ps.id)) hole(ps.x * TILE + 8, ps.y * TILE + 8, 14, 0.6);
    }
    // undefeated duel trainers keep a faint glow so they can be spotted at night
    const duelists = s.duelists || EMPTY_LIST;
    const defeated = s.defeatedDuelists || EMPTY_SET;
    for (let i = 0; i < duelists.length; i++) {
      const d = duelists[i];
      if (!defeated.has(d.id)) hole(d.x * TILE + 8, d.y * TILE + 2, 22, 0.7);
    }
    lctx.globalCompositeOperation = 'source-over';
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(light, 0, 0, lw * 4, lh * 4);
    ctx.restore();

    // warm additive glows
    ctx.globalCompositeOperation = 'lighter';
    const flick = reducedMotion ? 0.85 : 0.85 + Math.sin(t * 7) * 0.05;
    for (const w of windows) {
      if (w.hd || w.x > ox + cam.vw || w.x + w.w < ox || w.y > oy + cam.vh || w.y + w.h < oy) continue; // HD windows light through their emissive mask
      ctx.fillStyle = 'rgba(255,190,90,' + (0.55 * night * flick) + ')';
      ctx.fillRect(w.x, w.y, w.w, w.h);
    }
    const halo = Art.TIERS[scene.tier].halo;
    for (const l of lamps) {
      if (l.x < ox - 40 || l.x > ox + cam.vw + 40 || l.y < oy - 40 || l.y > oy + cam.vh + 40) continue;
      const spec = artLight(l.kind);
      if (spec && spec.draw) { if (halo || spec.core) spec.draw(ctx, l, scene, halo); continue; }
      if (!halo) continue;
      ctx.fillStyle = 'rgba(255,200,110,' + (0.14 * night) + ')';
      ctx.beginPath(); ctx.arc(l.x, l.y + 4, 14, 0, Math.PI * 2); ctx.fill();
    }
    for (let i = 0; i < bonfires.length; i++) {
      const b = bonfires[i];
      if (b.x < ox - 60 || b.x > ox + cam.vw + 60 || b.y < oy - 60 || b.y > oy + cam.vh + 60) continue;
      const spec = artLight(b.kind);
      if (spec && spec.draw) { spec.draw(ctx, b, scene, halo); continue; }
      const f = reducedMotion ? 0.8 : 0.8 + Math.sin(t * 11 + b.seed) * 0.12 + Math.sin(t * 29 + b.seed * 3) * 0.08;
      ctx.fillStyle = 'rgba(255,120,40,' + (0.16 * night * f) + ')';
      ctx.beginPath(); ctx.arc(b.x, b.y, 22 + f * 3, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,200,90,' + (0.2 * night * f) + ')';
      ctx.beginPath(); ctx.arc(b.x, b.y - 2, 9 + f * 2, 0, Math.PI * 2); ctx.fill();
    }
    // lighthouse beam sweep
    for (const w of windows) {
      if (!w.lighthouse) continue;
      const a = t * 1.2;
      const bx = w.x + w.w / 2, by = w.y + w.h / 2;
      ctx.fillStyle = 'rgba(255,240,170,' + (0.12 * night) + ')';
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(bx + Math.cos(a - 0.15) * 160, by + Math.sin(a - 0.15) * 70);
      ctx.lineTo(bx + Math.cos(a + 0.15) * 160, by + Math.sin(a + 0.15) * 70);
      ctx.closePath();
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  /**
   * Snapshot the last rendered frame as a small postcard image.
   * Center-crops the main canvas to the requested aspect ratio.
   * @returns {string|null} data URL (webp, or png fallback) or null on failure
   */
  function capturePostcard(width = 240, height = 160) {
    try {
      if (typeof document === 'undefined' || !canvas.width || !canvas.height) return null;
      const c = document.createElement('canvas');
      c.width = width;
      c.height = height;
      const pctx = c.getContext('2d');
      if (!pctx) return null;
      pctx.imageSmoothingEnabled = true; // downsample the sharp live composition
      if ('imageSmoothingQuality' in pctx) pctx.imageSmoothingQuality = 'high';
      const want = width / height, have = canvas.width / canvas.height;
      let sw = canvas.width, sh = canvas.height;
      if (have > want) sw = Math.round(sh * want); else sh = Math.round(sw / want);
      const sx = Math.floor((canvas.width - sw) / 2), sy = Math.floor((canvas.height - sh) / 2);
      pctx.drawImage(canvas, sx, sy, sw, sh, 0, 0, width, height);
      const webp = c.toDataURL('image/webp', 0.82);
      return webp.startsWith('data:image/webp') ? webp : c.toDataURL('image/png');
    } catch {
      return null;
    }
  }

  return {
    cam,
    resize,
    follow,
    render,
    /** Switch the map being drawn (doors, warps). Caches are kept per map. */
    setWorld(next) {
      if (next === world) return;
      loadWorld(next);
      atmoInstant = true;
      // a covered map change: apply a queued performance tier, re-frame (rooms fit whole)
      const before = tiers.tier;
      if (tiers.onCut() !== before) { applyTier(); resize(); } else computeFraming();
      aim.init = false;
      if (hdDebug.list) console.table(Art.fallbackInventory()); // eslint-disable-line no-console
    },
    /**
     * Story override for the weather / grade / time of day, on top of the
     * region's atmosphere. A preset id ('bonfire_night', 'grove_fog',
     * 'storm', 'clear_dusk', 'clear_day', 'drizzle'), a partial atmosphere
     * object (merged over the region; { preset, ...fields } tweaks a preset),
     * or null to go back to the region. Fades in over ~1s.
     */
    setAtmosphere(override = null) { atmoOverride = override || null; atmoDirty = true; },
    /** Timed terrain over the map: { covers(x, y) → bool, color? } (a set piece), or null. */
    setTerrainOverlay(o = null) { terrainOverlay = o && typeof o.covers === 'function' ? o : null; },
    /**
     * A set piece's own drawing (js/ui/setpiece.js), or null:
     * { ground(ctx, view, t) under people · figures(t) → [{ look, dir, x, y }]
     *   y-sorted with people · top(ctx, view, t) over the lighting }.
     * ctx is in world pixels; view = { x0, y0, x1, y1 (tiles), ox, oy, w, h, tile }.
     */
    setSetPieceOverlay(o = null) { spOverlay = o || null; },
    /** A story's scenery layer (Chapter 6): { ground, figures(t, mapId), air, top } or null. */
    setDecor(o = null) { decor = o || null; },
    get decor() { return decor; },
    /** The Arena crowd on every SEAT tile: 0 empty, 1 seated, 2 on its feet. */
    setBoard(b = null) { board = b && typeof b === 'object' ? { ...b } : null; },
    get board() { return board; },
    setCrowd(level = 0) { crowd = Math.max(0, Math.min(2, Number(level) || 0)); },
    get crowd() { return crowd; },
    /** Reduced visibility (js/game/visibility.js spec), or null. Times follow the engine clock. */
    setVisibility(spec = null) { vis = spec || null; },
    get visibility() { return vis; },
    /** The atmosphere currently drawn (resolved descriptor; read-only). */
    get atmosphere() { return atmo; },
    get world() { return world; },
    invalidate,
    /** Picked-up item ids (a Set the renderer only reads). */
    setFound(set) { found = set || EMPTY_SET; },
    /** Build the chunks around a world point ahead of time (idle frames). */
    prewarm() { return speculate(); },
    screenToTile,
    clientToWorld,
    worldToClient,
    /** The shared world → backing transform { k, e, f } (read-only; taps and overlays invert it exactly). */
    get transform() { return tr; },
    /**
     * Reserved CSS px on each side (safe insets + HUD + controls + speech box).
     * The hero is aimed at the middle of what remains; the change eases over 180 ms.
     */
    setPlayArea(r = {}) {
      const next = { top: r.top || 0, right: r.right || 0, bottom: r.bottom || 0, left: r.left || 0 };
      if (next.top === reserve.top && next.bottom === reserve.bottom && next.left === reserve.left && next.right === reserve.right) return;
      reserve = next;
      computeFraming();
    },
    get playArea() { return area; },
    /** Hold the travel lead (puzzles, speech). */
    setLeadFrozen(on) { leadFrozen = !!on; },
    /**
     * Scripted framing: { fit: { x0, y0, x1, y1 } tiles inclusive, margin (tiles), maxTile, minTile (CSS px),
     * center (default true: hold the rect's centre) } — or null to return to field framing.
     */
    setFraming(f = null) { framing = f && f.fit ? { minTile: Art.MIN_FIT_TILE, maxTile: Art.MAX_FIELD_TILE, ...f } : null; computeFraming(); },
    get framing() { return framing; },
    /** Engine timing per frame: interval and CPU work (ms); drives the automatic tier fallback. */
    reportFrame(intervalMs, workMs, active = true) {
      const before = tiers.tier;
      const now = tiers.feed(intervalMs, workMs, active);
      if (now !== before) {
        // tier 1 only thins decor; a far-over-budget jump to 2 / 3 changes density and raster now (one re-bake)
        const T0 = Art.TIERS[before], T1 = Art.TIERS[now];
        applyTier();
        if (T0.densityCap !== T1.densityCap || T0.groundRaster !== T1.groundRaster) resize();
      }
    },
    /** HD pipeline status for captures and tests. */
    get hd() {
      return {
        tier: scene.tier, pendingTier: tiers.pending, tierLog: tiers.log, raster: scene.raster, groundRaster: scene.groundRaster,
        tileCss: cam.tileCss, k: cam.zoom, density: cam.density, backing: [canvas.width, canvas.height], css: [cam.cssW, cam.cssH],
        room: cam.room, playArea: area, groundBytes: groundCache.bytes, groundChunks: groundCache.size, actorBytes: actorCache.bytes,
      };
    },
    setTier(n) { tiers.set(n); applyTier(); resize(); invalidate(); },
    setHdDebug(flags = {}) { Object.assign(hdDebug, flags); invalidate(); actorCache.clear(); legacyObjSurf.clear(); },
    fallbackInventory: Art.fallbackInventory,
    capturePostcard,
    get night() { return night; },
    view() { return { x: offX(), y: offY(), w: cam.vw, h: cam.vh }; },
    tallFrames,
  };
}
