import { drawSight } from './sights.js';
// ═══════════════════════════════════════════════
// RENDERER — Crisp integer-scaled canvas renderer.
//  1. static ground layer (pre-rendered in 32×32-tile chunks on demand,
//     LRU-cached, so the 384×208 world never needs one giant canvas)
//  2. animated tiles (water glints, tall grass, falls)
//  3. y-sorted objects, buildings, characters
//  4. particles
//  5. atmosphere (mist, fog, colour grade) + day/night lighting + rain
// ═══════════════════════════════════════════════

import { G, O, TILE, TALL_OBJECTS } from './tiles.js';
import { tileHash } from './world.js';
import { resolveAtmosphere } from './atmosphere.js';
import { beamAngle, veilAt } from './visibility.js';
import * as Sprites from './sprites.js';
import {
  makeCanvas, drawGround, drawEdges, makeWaterGlints, makeObjectSprites, makeCapsule,
  makeSign, makeFerry, makeBuilding, makeCharacterSheet, CHAR_W, CHAR_H, DIRS,
} from './sprites.js';
import {
  HI, HI_TILE, HI_CHAR_W, HI_CHAR_H,
  drawGroundHi, drawEdgesHi, makeWaterGlintsHi, makeObjectSpritesHi,
  makeSignHi, makeBonfireFramesHi, makeCapsuleHi, makeFerryHi,
  makeBuildingHi, makeCharacterSheetHi,
} from './pixelart.js';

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
// Night lighting colours (alpha goes through globalAlpha: no per-frame rgba strings)
const NIGHT_RGB = 'rgb(12,16,56)';
const WINDOW_RGB = 'rgb(255,190,90)';
const TV_RGB = 'rgb(127,156,255)';
const LAMP_RGB = 'rgb(255,200,110)';
const EMBER_RGB = 'rgb(255,120,40)';
const FLAME_RGB = 'rgb(255,200,90)';
const BEAM_RGB = 'rgb(255,240,170)';
const CAPSULE_RGB = { planned: 'rgb(76,210,228)', visited: 'rgb(242,194,62)' };
// Atmosphere
const RAIN_MAX = 280;        // preallocated rain pool (scaled by density + view size)
const RAIN_REF_AREA = 400 * 230; // world px² of a desktop view at full density
const RAIN_LENS = [5, 7, 10];
const MIST_RGB = 'rgb(214,230,234)';
const FOG_RGB = [176, 194, 190];
const FOG_CSS = 'rgb(176,194,190)';
const MIST_SPACING = 38;     // world px between mist bands
const STAR_N = 64;
const CHUNK = 16;            // tiles per ground chunk side (16×32 = 512×512 hi-res pixel canvas)
const MAX_CHUNKS = 36;       // ~36 MB of 512×512 chunks at most

// Pixel glyphs (row strings, 'X' = on)
const EMOTE_QUESTION = ['.XXXX.', 'XX..XX', '....XX', '..XXX.', '..XX..', '......', '..XX..'];
const EMOTE_HEART = ['.XX.XX.', 'XXXXXXX', 'XXXXXXX', '.XXXXX.', '..XXX..', '...X...'];
const EMOTE_CAMERA = ['..XXX...', 'XXXXXXXX', 'XX....XX', 'XX....XX', 'XX....XX', 'XXXXXXXX'];
const EMOTE_CAMERA_LENS = ['........', '......X.', '..XXXX..', '..X..X..', '..XXXX..', '........'];
const EMOTE_WAVE = ['.XX...XX', 'X..X.X..', '....X...'];
const EMOTE_NOTE = ['...XX..', '...X.X.', '...X..X', '...X...', '.XXX...', 'XXXX...', '.XX....'];
const PROMPT_CAMERA = ['.XX..', 'XXXXX', 'XX.XX', 'XXXXX'];
// Duel-challenge badge: crossed swords (blades + gold hilts) and a calm ✓
const DUEL_BLADES = ['X.....X', '.X...X.', '..X.X..', '...X...', '..X.X..', '.......', '.......'];
const DUEL_HILTS = ['.......', '.......', '.......', '.......', '.......', 'XX...XX', 'X.....X'];
const DUEL_CHECK = ['.....X', '....XX', 'X..XX.', 'XXXX..', '.XX...'];

export function createRenderer(canvas, initialWorld) {
  const ctx = canvas.getContext('2d', { alpha: false });
  let world = initialWorld;
  let W = world.w * TILE, H = world.h * TILE;

  // ── Static ground layer: chunk cache ──
  // Each chunk is CHUNK×CHUNK tiles drawn once (ground + shore/path edges)
  // and kept in a small LRU, so only the chunks around the camera exist.
  let chunks = new Map(); // key → { canvas, used }
  let chunkClock = 0;
  let terrainOverlay = null;   // set piece: { covers(x, y), color? }
  let spOverlay = null;
  // Chapter 6: a story's own scenery layer (the dreams' skies, the fridge's
  // glow): { ground, figures, air, top } like a set piece's, never cleared by one
  let decor = null;
  let windowLife = null;        // lit windows that live at night: { glow(w, t), tv(w, t) } (js/game/ambience/life.js)
  let board = null;            // the Arena scoreboard face (setBoard), null = the sprite's own
  let crowd = 0;               // the Arena crowd on the seats: 0 empty · 1 seated · 2 on its feet        // set piece drawing: { ground(ctx, view, t), figures(t), top(ctx, view, t) }
  let vis = null;              // set piece: visibility spec (fog / dark + lights)
  // a story area's veil eases in and out (setVisibility(spec, { fade })):
  // visK is how much of it shows, visOut the spec still fading away
  let visK = 1, visGoal = 1, visRate = 0, visOut = null;
  const [tmp16, tctx16] = makeCanvas(TILE, TILE);
  // A chunk is built a row of tiles at a time (ground rows, then edge rows),
  // so prewarm() can spread one over several frames under a time budget;
  // a chunk the view needs right now is finished on the spot.
  function newChunk(cx, cy) {
    const tw = Math.min(CHUNK, world.w - cx * CHUNK), th = Math.min(CHUNK, world.h - cy * CHUNK);
    const [c, cctx] = makeCanvas(tw * HI_TILE, th * HI_TILE);
    cctx.translate(-cx * CHUNK * HI_TILE, -cy * CHUNK * HI_TILE);
    return { canvas: c, ctx: cctx, cx, cy, tw, th, row: 0, edges: false, ready: false, used: 0 };
  }
  /** Build one row of a chunk; true once the whole chunk is done. */
  function buildRow(e) {
    const cctx = e.ctx;
    const y = e.cy * CHUNK + e.row, x0 = e.cx * CHUNK, x1 = x0 + e.tw;
    if (!e.edges) {
      for (let x = x0; x < x1; x++) {
        const g = world.groundAt(x, y);
        const seed = (x * 73856093) ^ (y * 19349663);
        if (!drawGroundHi(cctx, g, x * HI_TILE, y * HI_TILE, seed, 0)) {
          tctx16.clearRect(0, 0, TILE, TILE);
          drawGround(tctx16, g, 0, 0, seed, 0);
          cctx.drawImage(tmp16, 0, 0, TILE, TILE, x * HI_TILE, y * HI_TILE, HI_TILE, HI_TILE);
        }
      }
    } else {
      for (let x = x0; x < x1; x++) {
        if (!drawEdgesHi(cctx, world, x, y)) {
          cctx.save();
          cctx.scale(HI, HI);
          drawEdges(cctx, world, x, y);
          cctx.restore();
        }
      }
    }
    if (++e.row >= e.th) {
      if (e.edges) { e.ready = true; e.ctx = null; return true; }
      e.edges = true; e.row = 0;
    }
    return false;
  }
  function chunkEntry(cx, cy) {
    const key = cy * 1024 + cx;
    let e = chunks.get(key);
    if (!e) {
      e = newChunk(cx, cy);
      chunks.set(key, e);
      if (chunks.size > MAX_CHUNKS) {
        let oldK = null, oldU = Infinity;
        for (const [k, v] of chunks) if (v.used < oldU && k !== key) { oldU = v.used; oldK = k; }
        if (oldK !== null) chunks.delete(oldK);
      }
    }
    e.used = ++chunkClock;
    return e;
  }
  function chunk(cx, cy) {
    const e = chunkEntry(cx, cy);
    while (!e.ready) buildRow(e);
    return e.canvas;
  }
  /** The chunk range the camera shows (written into `chunkView`). */
  const chunkView = { cx0: 0, cy0: 0, cx1: -1, cy1: -1 };
  function viewChunks(vx, vy) {
    const cpx = CHUNK * TILE;
    chunkView.cx0 = Math.max(0, Math.floor(vx / cpx));
    chunkView.cy0 = Math.max(0, Math.floor(vy / cpx));
    chunkView.cx1 = Math.min(Math.ceil(world.w / CHUNK) - 1, Math.floor((vx + cam.vw) / cpx));
    chunkView.cy1 = Math.min(Math.ceil(world.h / CHUNK) - 1, Math.floor((vy + cam.vh) / cpx));
    return chunkView;
  }
  const chunkExists = (x, y) => x >= 0 && y >= 0 && x * CHUNK < world.w && y * CHUNK < world.h;
  /** Work a slice of the first unfinished chunk in range; true if there was one. */
  function warmSome(cx, cy, deadline) {
    if (!chunkExists(cx, cy)) return false;
    const e = chunks.get(cy * 1024 + cx);
    if (e && e.ready) return false;
    const en = e || chunkEntry(cx, cy);
    while (!en.ready && performance.now() < deadline) buildRow(en);
    if (!en.ready && !e) en.used = chunkClock; // keep a half-built chunk warm in the LRU
    return true;
  }
  /** Drop cached ground (after a tile changes, e.g. a gate opening). */
  function invalidate(x, y) {
    if (x === undefined) { chunks.clear(); return; }
    chunks.delete(Math.floor(y / CHUNK) * 1024 + Math.floor(x / CHUNK));
  }

  // Animated tile frames (32×32 crisp pixel art)
  const tallFrames = [0, 1].map((f) => { const [c, c2] = makeCanvas(HI_TILE, HI_TILE); drawGroundHi(c2, G.TALL, 0, 0, 1, f); return c; });
  const fallFrames = [0, 1, 2, 3].map((f) => { const [c, c2] = makeCanvas(HI_TILE, HI_TILE); drawGroundHi(c2, G.WATERFALL, 0, 0, 1, f); return c; });
  const flowerFrames = new Map();
  const glints = makeWaterGlintsHi() || makeWaterGlints();

  const objects = makeObjectSprites();
  const objectsHi = makeObjectSpritesHi();
  const capsules = { visited: makeCapsuleHi('visited') || makeCapsule('visited'), planned: makeCapsuleHi('planned') || makeCapsule('planned') };
  const signSprite = makeSignHi() || makeSign();
  const ferrySprite = makeFerryHi() || makeFerry();
  const sheets = {};
  const sheet = (look) => (sheets[look] ||= (() => {
    const hi = makeCharacterSheetHi(look);
    return hi ? { canvas: hi, w: HI_CHAR_W, h: HI_CHAR_H } : { canvas: makeCharacterSheet(look), w: CHAR_W, h: CHAR_H };
  })());
  const buildingSpriteCache = new Map(); // building → sprite (kept across map switches)
  let buildingSprites = new Map();
  let bonfireFrames = makeBonfireFramesHi();
  if (!bonfireFrames && typeof Sprites.makeBonfireFrames === 'function') {
    try {
      const f = Sprites.makeBonfireFrames();
      if (Array.isArray(f) && f.length) bonfireFrames = f;
    } catch { bonfireFrames = null; }
  }
  const clouds = CLOUDS.map(makeCloudShadow);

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
  function loadWorld(next) {
    world = next;
    W = world.w * TILE; H = world.h * TILE;
    const cached = mapCache.get(world.id || 'world');
    if (cached && cached.world === world) {
      ({ photoSpots, byRow, npcRows, npcDirty, duelRows, duelDirty, lamps, bonfires, windows, buildingSprites, chunks } = cached);
      return;
    }
    buildingSprites = new Map(world.buildings.map((b) => {
      let spr = buildingSpriteCache.get(b);
      if (!spr) { spr = makeBuildingHi(b) || makeBuilding(b); buildingSpriteCache.set(b, spr); }
      return [b, spr];
    }));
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
    // Light sources (world px)
    lamps = [];
    bonfires = [];
    for (let y = 0; y < world.h; y++) for (let x = 0; x < world.w; x++) {
      const o = world.objectAt(x, y);
      if (o === O.LAMP) lamps.push({ x: x * TILE + 8, y: y * TILE - 8, r: 44 });
      else if (o === O_BONFIRE) bonfires.push({ x: x * TILE + 8, y: y * TILE + 9, seed: (x * 7 + y * 13) % 10 });
    }
    windows = [];
    for (const b of world.buildings) {
      const spr = buildingSprites.get(b);
      for (const w of spr.windows) windows.push({ x: b.x * TILE + w.x, y: b.y * TILE + w.y, w: w.w, h: w.h, lighthouse: b.style === 'lighthouse' });
    }
    chunks = new Map();
    mapCache.set(world.id || 'world', { world, photoSpots, byRow, npcRows, npcDirty, duelRows, duelDirty, lamps, bonfires, windows, buildingSprites, chunks });
  }
  loadWorld(world);
  let found = EMPTY_SET; // picked-up route items (render skips them)

  // Light buffer at world-pixel resolution (scaled up → chunky retro halos)
  let [light, lctx] = makeCanvas(64, 64);

  const cam = { x: 0, y: 0, zoom: 3, vw: 0, vh: 0, dpr: 1 };
  // Day / night theme: read once and on change, never per frame
  const readTheme = () => (document.documentElement.getAttribute('data-theme') !== 'day' ? 1 : 0);
  let themeNight = readTheme();
  if (typeof MutationObserver === 'function') {
    new MutationObserver(() => { themeNight = readTheme(); })
      .observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  }
  let night = themeNight;

  function resize() {
    // a phone's 2.75-3x screen costs ~2x the fill of 2x for 2x nearest-neighbour
    // pixel art that can't show the difference: phones cap at 2, desktops at 3
    const coarse = !!window.matchMedia?.('(pointer: coarse)').matches;
    const dpr = Math.min(window.devicePixelRatio || 1, coarse ? 2 : 3);
    const cssW = canvas.clientWidth || window.innerWidth;
    const cssH = canvas.clientHeight || window.innerHeight;
    canvas.width = Math.max(1, Math.round(cssW * dpr));
    canvas.height = Math.max(1, Math.round(cssH * dpr));
    cam.dpr = dpr;
    const target = cssW < 700 ? 12 : cssW < 1100 ? 18 : 22; // tiles across
    let pxScale = Math.max(1, Math.round(canvas.width / (HI_TILE * target)));
    pxScale = Math.max(1, Math.min(pxScale, Math.floor(canvas.height / (HI_TILE * 9))));
    cam.zoom = pxScale * HI; // exact integer square pixels per 32×32 art pixel!
    cam.vw = canvas.width / cam.zoom;
    cam.vh = canvas.height / cam.zoom;
    [light, lctx] = makeCanvas(Math.ceil(cam.vw) + 2, Math.ceil(cam.vh) + 2);
    ctx.imageSmoothingEnabled = false;
  }

  // Where the camera sits to centre world point (px, py) (a tile's top-left),
  // clamped to the map (one reused object)
  const camTgt = { x: 0, y: 0 };
  function camTarget(px, py) {
    const tx = px + 8 - cam.vw / 2, ty = py + 8 - cam.vh / 2;
    camTgt.x = W <= cam.vw ? (W - cam.vw) / 2 : Math.max(0, Math.min(W - cam.vw, tx));
    // a map's `headroom` (tiles of open sky above row 0) lets the top rows clear the HUD
    camTgt.y = H <= cam.vh ? (H - cam.vh) / 2 : Math.max(-(world.headroom || 0) * TILE, Math.min(H - cam.vh, ty));
    return camTgt;
  }
  let lastTx = NaN, lastTy = NaN; // the follow target last frame (to ride along with a walk)
  function follow(px, py, dt, snap = false, slow = false, ride = true) {
    const t = camTarget(px, py);
    const tx = t.x, ty = t.y;
    const dx = tx - lastTx, dy = ty - lastTy;
    lastTx = tx; lastTy = ty;
    if (snap) { cam.x = tx; cam.y = ty; return; }
    // The camera rides along with the target's own motion (a walk) and eases
    // off only what is left over (a new focus, a turn back): locked to
    // Youssef like a handheld camera, never trailing him with a wobble.
    // A jump (a new focus, a teleport) has no ride: it is eased all the way.
    // (`ride` false: the caller switched targets this frame — ease the change)
    if (ride && !slow && Math.abs(dx) < TILE && Math.abs(dy) < TILE) { cam.x += dx; cam.y += dy; }
    const rate = slow ? 0.045 : 0.0001; // slow: silky Steadicam dolly pan for cutscenes
    const k = 1 - Math.pow(rate, dt); // frame-rate independent smoothing
    cam.x += (tx - cam.x) * k;
    cam.y += (ty - cam.y) * k;
    if (Math.abs(tx - cam.x) < 0.05) cam.x = tx;
    if (Math.abs(ty - cam.y) < 0.05) cam.y = ty;
  }
  /** Put the camera at (x, y) directly (a directed pan); the follow picks up from here. */
  function setCam(x, y) { cam.x = x; cam.y = y; lastTx = NaN; lastTy = NaN; }

  // Impact shake: decaying, in whole art pixels, applied to the draw offset only
  let shakeS = 0, shakeMs = 0, shakeT = 0, shakeX = 0, shakeY = 0;
  function tickShake(dt) {
    shakeX = 0; shakeY = 0;
    if (shakeT >= shakeMs) return;
    shakeT += dt * 1000;
    const a = shakeS * Math.max(0, 1 - shakeT / shakeMs);
    shakeX = Math.round((Math.random() * 2 - 1) * a * HI) / HI;
    shakeY = Math.round((Math.random() * 2 - 1) * a * HI) / HI;
  }

  function screenToTile(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const sx = (clientX - rect.left) * cam.dpr / cam.zoom + offX();
    const sy = (clientY - rect.top) * cam.dpr / cam.zoom + offY();
    return { x: Math.floor(sx / TILE), y: Math.floor(sy / TILE) };
  }
  // Snap the camera to whole art pixels so 32×32 pixel art never swims
  const offX = () => Math.round(cam.x * HI) / HI;
  const offY = () => Math.round(cam.y * HI) / HI;
  // A moving figure's draw position: snapped to art pixels relative to the
  // camera, so a figure the camera follows holds perfectly still on screen
  // and everything moves in the same art-pixel steps as the ground
  let baseX = 0, baseY = 0;
  // (rounding half down, the mirror of offX's half up, so a figure standing
  // on a whole tile lands exactly where the ground puts it, ties included)
  const figX = (x) => baseX + Math.ceil((x - cam.x) * HI - 0.5) / HI;
  const figY = (y) => baseY + Math.ceil((y - cam.y) * HI - 0.5) / HI;

  function drawChar(look, dir, frame, px, py, bob = 0, alpha = 1) {
    if (alpha <= 0) return;
    const row = DIRS.indexOf(dir);
    const sh = sheet(look);
    // fading in / out in four even steps (a handheld's blend, not a smear)
    if (alpha < 1) ctx.globalAlpha = Math.ceil(alpha * 4) / 4;
    // crisp stepped pixel oval shadow
    ctx.fillStyle = 'rgba(16,22,36,0.26)';
    ctx.fillRect(px + 3, py + 13.5, 10, 2);
    ctx.fillRect(px + 4.5, py + 12.5, 7, 4);
    ctx.drawImage(sh.canvas, frame * sh.w, row * sh.h, sh.w, sh.h, px, py - 4 + bob, CHAR_W, CHAR_H);
    if (alpha < 1) ctx.globalAlpha = 1;
  }

  // Idle blink: the lids (the face's own highlight colour, sampled once per
  // look) over the top two rows of each eye, standing frame only
  const lidColor = new Map();
  function lidOf(look) {
    let c = lidColor.get(look);
    if (c === undefined) {
      c = null;
      try {
        const sh = sheet(look);
        const d = sh.canvas.getContext('2d').getImageData(15, 13, 1, 1).data; // between the eyes, facing down
        if (d[3] > 200) c = `rgb(${d[0]},${d[1]},${d[2]})`;
      } catch { c = null; }
      lidColor.set(look, c);
    }
    return c;
  }
  function drawBlink(look, dir, px, py) {
    if (dir === 'up') return;
    const c = lidOf(look);
    if (!c) return;
    ctx.fillStyle = c;
    const y = py - 4 + 6; // art row 12 of the sheet (2 art px per world px)
    if (dir === 'down') { ctx.fillRect(px + 5.5, y, 1, 1); ctx.fillRect(px + 9.5, y, 1, 1); }
    else if (dir === 'left') ctx.fillRect(px + 5, y, 1, 1);
    else ctx.fillRect(px + 10, y, 1, 1);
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
  // px, py: Youssef's drawn position (world pixels, tile corner) for decor
  // that reacts to him (a cave roof that lifts while he is under it)
  const layerView = { map: null, x0: 0, y0: 0, x1: 0, y1: 0, ox: 0, oy: 0, w: 0, h: 0, tile: TILE, px: 0, py: 0 };
  function sortFig(d) {
    const ty = Math.round(d.y);
    const row = duelRows[ty];
    if (!row) return;
    if (!row.length) duelDirty.push(ty);
    row.push(d);
  }
  function render(s) {
    const t = s.t;
    updateAtmosphere(s);
    const targetNight = atmo.night != null ? atmo.night : themeNight;
    night += (targetNight - night) * Math.min(1, s.dt * 3);
    if (Math.abs(targetNight - night) < 0.01) night = targetNight;

    tickShake(s.dt || 0);
    baseX = offX(); baseY = offY();
    const ox = baseX + shakeX, oy = baseY + shakeY;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = world.voidColor || (world.interior ? '#1c1410' : '#2f74cc');
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(cam.zoom, 0, 0, cam.zoom, -ox * cam.zoom, -oy * cam.zoom);
    ctx.imageSmoothingEnabled = false;

    const x0 = Math.max(0, Math.floor(ox / TILE) - 1), y0 = Math.max(0, Math.floor(oy / TILE) - 1);
    const x1 = Math.min(world.w - 1, Math.ceil((ox + cam.vw) / TILE) + 1);
    const y1 = Math.min(world.h - 1, Math.ceil((oy + cam.vh) / TILE) + 1);

    // 1. ground: blit the visible part of each cached chunk
    const cpx = CHUNK * TILE;
    const cv = viewChunks(ox, oy);
    const cx0 = cv.cx0, cy0 = cv.cy0, cx1 = cv.cx1, cy1 = cv.cy1;
    for (let cy = cy0; cy <= cy1; cy++) for (let cx = cx0; cx <= cx1; cx++) {
      const c = chunk(cx, cy);
      const bx = cx * cpx, by = cy * cpx;
      const sx = Math.max(0, Math.floor(ox) - bx), sy = Math.max(0, Math.floor(oy) - by);
      const sw = Math.min(c.width / HI - sx, Math.ceil(cam.vw) + 2), sh = Math.min(c.height / HI - sy, Math.ceil(cam.vh) + 2);
      if (sw > 0 && sh > 0) ctx.drawImage(c, sx * HI, sy * HI, sw * HI, sh * HI, bx + sx, by + sy, sw, sh);
    }

    // 2. animated tiles
    const tallF = Math.floor(t * 2.2) % 2;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const g = world.groundAt(x, y);
      if (g === G.WATER || g === G.DEEP) {
        const h = tileHash(x, y, 3);
        if (h < 0.55) ctx.drawImage(glints[(Math.floor(t * 2 + h * 8)) % 4], x * TILE, y * TILE, TILE, TILE);
      } else if (g === G.TALL) {
        ctx.drawImage(tallFrames[(tallF + ((x + y) & 1)) % 2], x * TILE, y * TILE, TILE, TILE);
      } else if (g === G.WATERFALL) {
        ctx.drawImage(fallFrames[Math.floor(t * 8) % 4], x * TILE, y * TILE, TILE, TILE);
      } else if (g === G.FLOWERS && Math.floor(t * 1.5 + x) % 2) {
        const key = (x * 73856093) ^ (y * 19349663);
        let fc = flowerFrames.get(key);
        if (!fc) { const [c, c2] = makeCanvas(HI_TILE, HI_TILE); drawGroundHi(c2, G.FLOWERS, 0, 0, key, 1); fc = c; flowerFrames.set(key, fc); }
        ctx.drawImage(fc, x * TILE, y * TILE, TILE, TILE);
      }
    }

    // Photo spots: viewfinder brackets on the ground
    const snapped = s.snappedPhotos || EMPTY_SET;
    for (let i = 0; i < photoSpots.length; i++) {
      const ps = photoSpots[i];
      if (ps.x < x0 || ps.x > x1 || ps.y < y0 || ps.y > y1) continue;
      drawPhotoSpot(ps, t, snapped.has(ps.id));
    }

    // Click-to-walk marker (on the ground)
    if (s.marker) {
      const m = s.marker, a = 1 - m.age / m.life;
      const bounce = Math.round(Math.abs(Math.sin(t * 8)) * 2);
      ctx.globalAlpha = Math.max(0, a);
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.fillRect(m.x * TILE + 1, m.y * TILE + 1, 14, 14);
      ctx.fillStyle = '#f2c23e';
      const cx = m.x * TILE + 8, cy = m.y * TILE + 2 - bounce;
      ctx.fillRect(cx - 3, cy, 7, 2); ctx.fillRect(cx - 2, cy + 2, 5, 1); ctx.fillRect(cx - 1, cy + 3, 3, 1); ctx.fillRect(cx, cy + 4, 1, 1);
      ctx.globalAlpha = 1;
    }

    // 2b. timed terrain (a set piece's rising tide): covered tiles + a foam front
    if (terrainOverlay) drawTerrainOverlay(x0, y0, x1, y1, t);
    // one view object for set pieces and decor, refilled per frame
    const lv0 = layerView;
    lv0.map = world.id; lv0.x0 = x0; lv0.y0 = y0; lv0.x1 = x1; lv0.y1 = y1; lv0.ox = ox; lv0.oy = oy; lv0.w = cam.vw; lv0.h = cam.vh;
    lv0.px = s.player.px; lv0.py = s.player.py;
    const spView = spOverlay ? lv0 : null;
    if (spOverlay?.ground) spOverlay.ground(ctx, spView, reducedMotion ? 0 : t);
    const dView = decor ? lv0 : null;
    if (decor?.ground) decor.ground(ctx, dView, reducedMotion ? 0 : t);

    // 3. y-sorted world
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
    for (let i = 0; i < spFigs.length; i++) sortFig(spFigs[i]);
    for (let i = 0; i < dFigs.length; i++) sortFig(dFigs[i]);
    for (let y = y0; y <= Math.min(world.h - 1, y1 + 6); y++) {
      for (let x = x0; x <= x1; x++) {
        const o = world.objectAt(x, y);
        if (!o) continue;
        if (o === O_BONFIRE) {
          if (bonfireFrames) {
            const bf = bonfireFrames[Math.floor(t * 6) % bonfireFrames.length];
            const bw = bf.width / HI, bh = bf.height / HI;
            ctx.drawImage(bf, x * TILE + (16 - bw) / 2, y * TILE + 16 - bh, bw, bh);
          } else if (objects[o]) {
            ctx.drawImage(objects[o], x * TILE + Math.floor((16 - objects[o].width) / 2), y * TILE + 16 - objects[o].height);
          } else drawBonfireFallback(x * TILE, y * TILE, t);
          continue;
        }
        const hiSpr = (o === O.FRIDGE && world.fridgeBare) ? objectsHi[O.FRIDGE_BARE] : objectsHi[o];
        const spr = hiSpr || (o === O.FRIDGE && world.fridgeBare && objects[O.FRIDGE_BARE]) || objects[o];
        if (!spr) continue;
        const sw = hiSpr ? spr.width / HI : spr.width;
        const sh = hiSpr ? spr.height / HI : spr.height;
        let dy = 0;
        if (WATER_OBJECTS.has(o)) dy = Math.round(Math.sin(t * 2 + x) * 1);
        const dx = x * TILE + (16 - sw) / 2;
        ctx.drawImage(spr, dx, y * TILE + 16 - sh + dy, sw, sh);
        if (o === O.SEAT && crowd > 0) drawFan(x, y, t);
        else if (o === O.SCOREBOARD && board) drawBoard(dx, y * TILE + 16 - sh, t);
      }
      for (const e of byRow[y]) {
        if (e.kind === 'building') {
          const b = e.b, spr = buildingSprites.get(b);
          if (b.x * TILE > ox + cam.vw || (b.x + b.w) * TILE < ox) continue;
          ctx.drawImage(spr.canvas, b.x * TILE, b.y * TILE, b.w * TILE, b.h * TILE);
          if (b.style === 'windmill') drawWindmillSails(b, t);
        } else if (e.kind === 'sign') {
          const sw = signSprite.width / HI, sh = signSprite.height / HI;
          ctx.drawImage(signSprite, e.s.x * TILE, e.s.y * TILE - 2, sw, sh);
        } else if (e.kind === 'ferry') {
          const f = e.f, flip = f.dest === 'HALIFAX'; // the westbound boat faces home
          const bob = Math.round(Math.sin(t * 1.6) * 1);
          const fw = ferrySprite.width / HI, fh = ferrySprite.height / HI;
          if (flip) {
            ctx.save(); ctx.translate(f.x * TILE + 16, 0); ctx.scale(-1, 1);
            ctx.drawImage(ferrySprite, 0, f.y * TILE - 8 + bob, fw, fh); ctx.restore();
          } else ctx.drawImage(ferrySprite, f.x * TILE, f.y * TILE - 8 + bob, fw, fh);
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
      if (ns.length) for (let i = 0; i < ns.length; i++) { const n = ns[i]; drawChar(n.look, n.dir, 0, n.x * TILE, n.y * TILE, n.bob || 0, n.alpha ?? 1); }
      const ds = duelRows[y];
      if (ds.length) for (let i = 0; i < ds.length; i++) { const d = ds[i]; drawChar(d.look, d.dir, d.frame || 0, figX((d.x + (d.ox || 0)) * TILE), figY((d.y + (d.oy || 0)) * TILE), 0, d.alpha ?? 1); }
      const pAlpha = player.alpha ?? (player.hidden ? 0 : 1);
      if (y === playerRow && pAlpha > 0) {
        const ppx = figX(player.px), ppy = figY(player.py);
        // Surf: a board under Youssef on shallow water
        if (player.surfing && world.kayak) {
          // Nerja (Chapter 4): a yellow sea kayak and a double paddle instead of the board
          const bx = ppx, by = ppy + 10;
          ctx.fillStyle = '#c89a1a'; ctx.fillRect(bx - 1, by + 3, 18, 4);
          ctx.fillStyle = '#f2c23e'; ctx.fillRect(bx, by + 2, 16, 4);
          ctx.fillStyle = '#3a3a48'; ctx.fillRect(bx + 5, by + 2, 6, 2);
          const sw = reducedMotion ? 0 : (Math.sin(t * 6) > 0 ? 1 : -1);
          ctx.fillStyle = '#5a5e6a'; ctx.fillRect(bx - 3, by + 1 + sw, 22, 1);
          ctx.fillStyle = '#e8742a'; ctx.fillRect(bx - 4, by + sw, 3, 3); ctx.fillRect(bx + 17, by + 2 - sw, 3, 3);
          ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fillRect(bx - 2, by + 7, 20, 1);
        } else if (player.surfing) {
          const bx = ppx, by = ppy + 10;
          ctx.fillStyle = '#f8f0d8'; ctx.fillRect(bx + 1, by + 2, 14, 4);
          ctx.fillStyle = '#f06848'; ctx.fillRect(bx + 2, by + 3, 12, 1);
          ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fillRect(bx - 1, by + 6, 18, 1);
        }
        // Walking boot while the Achilles heals (sheet() caches it once)
        const pLook = s.injured ? 'youssef_boot' : 'youssef';
        const pDir = player.face || player.dir; // an idle glance (render only)
        drawChar(pLook, pDir, player.frame, ppx, ppy, 0, pAlpha);
        if (player.blink && player.frame === 0 && pAlpha >= 1) drawBlink(pLook, pDir, ppx, ppy);
        // Tall grass hides Youssef's feet
        if (!player.moving && world.groundAt(player.x, player.y) === G.TALL) {
          ctx.drawImage(tallFrames[(tallF + ((player.x + player.y) & 1)) % 2], 0, 9 * HI, 16 * HI, 7 * HI, player.x * TILE, player.y * TILE + 9, 16, 7);
        }
        if (s.emote) drawEmote(s.emote, ppx, ppy, t);
      }
    }

    // 3b. soft cloud shadows drifting over the daytime world
    if (night < 0.65 && lv.clouds > 0.02) drawClouds(ox, oy, reducedMotion ? 0 : t);

    // 4. particles
    s.particles.draw(ctx, { x: ox, y: oy, w: cam.vw, h: cam.vh });
    if (decor?.air) decor.air(ctx, dView, reducedMotion ? 0 : t);

    // 5. atmosphere + lighting: mist & fog, colour grade (region tint folded
    //    in), night, then rain / lightning / stars on top
    if (!world.interior) {
      if (lv.mist > 0.01) drawMist(ox, oy, reducedMotion ? 0 : t);
      if (lv.fog > 0.01) { ctx.globalAlpha = lv.fog * 0.45; ctx.fillStyle = FOG_CSS; ctx.fillRect(ox, oy, cam.vw, cam.vh); ctx.globalAlpha = 1; }
      if (lv.sightK > 0.01 && fogHole) drawSightFog(ox, oy, s.player);
    }
    drawGrade(ox, oy);
    if (night > 0.01 && !world.interior) drawNight(ox, oy, t, s);
    if (!world.interior) {
      if (lv.stars > 0.01 && night > 0.3) drawStars(ox, oy, reducedMotion ? 0 : t);
      if (atmoOverride) drawSight(ctx, atmoOverride, ox, oy, cam.vw, cam.vh, reducedMotion ? 0 : t);
      drawRain(ox, oy, reducedMotion ? 0 : s.dt);
      if (atmo.lightning && !reducedMotion) drawLightning(ox, oy, s.dt);
    }
    if (world.dark) drawDark(ox, oy, s);
    if (vis || visOut) {
      if (visK !== visGoal) {
        const step = reducedMotion ? 1 : (s.dt || 0) * visRate;
        visK = visGoal > visK ? Math.min(visGoal, visK + step) : Math.max(visGoal, visK - step);
        if (visK <= 0) visOut = null;
      }
      const spec = vis || visOut;
      if (spec) drawVisibility(ox, oy, s, spec);
    }
    if (spOverlay?.top) spOverlay.top(ctx, spView, t);
    if (decor?.top) decor.top(ctx, dView, reducedMotion ? 0 : t);

    // 6. duel badges + interact prompt (above the lighting so they read at night too)
    const defeated = s.defeatedDuelists || EMPTY_SET;
    const p = s.prompt;
    for (let i = 0; i < duelists.length; i++) {
      const d = duelists[i];
      if (d.x < x0 || d.x > x1 || d.y < y0 || d.y > y1) continue;
      // the "···" bubble takes the badge's place while Youssef faces the trainer
      if (p && p.kind === 'duelist' && p.x === d.x && p.y === d.y) continue;
      drawDuelBadge(d, t, defeated.has(d.id));
    }
    if (p) drawPrompt(p, t, player);

    ctx.setTransform(1, 0, 0, 1, 0, 0);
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
    if (b.mode === 'static') {
      scr('#101420');
      const f = reducedMotion ? 0 : Math.floor(t * 20);
      for (let sy = 0; sy < 12; sy += 2) {
        for (let sx = 0; sx < 32; sx += 4) {
          const n = ((sx * 19 + sy * 37 + f * 53) & 7);
          ctx.fillStyle = n < 2 ? '#eef4ff' : n < 5 ? '#5c667e' : '#181c2c';
          ctx.fillRect(bx + 8 + sx, by + 12 + sy, 4, 2);
        }
      }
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
    ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.fillRect(px + 4, py + 12, 8, 2);
    ctx.fillStyle = '#c84a3a'; ctx.fillRect(px + 4, py + 6, 8, 6);
    ctx.fillStyle = '#e8b060'; ctx.fillRect(px + 4, py + 8, 8, 1);
    ctx.fillStyle = '#f8f0d8'; ctx.fillRect(px + 5, py + 6, 2, 1);
  }

  // ═══ SET PIECES: timed terrain + reduced visibility ═══

  // Covered tiles drawn as moving sea water; a foam line wherever a covered
  // tile meets a dry one (the tide's front, the edge of a flooded rock)
  function drawTerrainOverlay(x0, y0, x1, y1, t) {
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
  // Cached cut-out gradients centred on the origin (drawn under a translate),
  // so no gradient is built per frame: veil holes by radius, beams by length
  const veilHoles = new Map(), beamGrads = new Map();
  function veilHoleGrad(r) {
    let g = veilHoles.get(r);
    if (!g) {
      g = veilCtx.createRadialGradient(0, 0, r * 0.45, 0, 0, r);
      g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      veilHoles.set(r, g);
    }
    return g;
  }
  function beamGrad(len) {
    let g = beamGrads.get(len);
    if (!g) {
      g = veilCtx.createRadialGradient(0, 0, 0, 0, 0, len);
      g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.8, 'rgba(0,0,0,0.9)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      beamGrads.set(len, g);
    }
    return g;
  }
  function veilHole(cx, cy, r) {
    const ri = Math.max(1, Math.round(r));
    veilCtx.setTransform(1, 0, 0, 1, cx, cy);
    veilCtx.fillStyle = veilHoleGrad(ri);
    veilCtx.fillRect(-ri, -ri, ri * 2, ri * 2);
    veilCtx.setTransform(1, 0, 0, 1, 0, 0);
  }
  // beams this frame (pooled records: no per-frame objects)
  const beams = [];
  let beamN = 0;
  function drawVisibility(ox, oy, s, spec) {
    const tMs = (s.t || 0) * 1000;
    const vw = Math.ceil(cam.vw) + 2, vh = Math.ceil(cam.vh) + 2;
    if (!veil || veil.width !== vw || veil.height !== vh) {
      [veil, veilCtx] = makeCanvas(vw, vh);
      veilHoles.clear(); beamGrads.clear(); // gradients belong to their context
    }
    const v = veilCtx;
    const lx = Math.floor(ox), ly = Math.floor(oy);
    const dark = spec.mode === 'dark';
    v.globalCompositeOperation = 'source-over';
    v.clearRect(0, 0, vw, vh);
    v.globalAlpha = veilAt(spec, tMs) * visK;
    v.fillStyle = dark ? '#05060c' : FOG_CSS;
    v.fillRect(0, 0, vw, vh);
    v.globalAlpha = 1;
    v.globalCompositeOperation = 'destination-out';
    const sight = (spec.sight || 0) + (s.flash && dark && !spec.fixedSight ? 2 : 0);
    if (sight > 0) veilHole(s.player.px + 8 - lx, s.player.py + 8 - ly, sight * TILE + 8);
    beamN = 0;
    const lights = spec.lights || EMPTY_LIST;
    for (let i = 0; i < lights.length; i++) {
      const l = lights[i];
      const cx = l.x * TILE + 8 - lx, cy = l.y * TILE + 8 - ly;
      if (l.kind === 'point') veilHole(cx, cy, (l.r || 1) * TILE + 8);
      else if (l.kind === 'beam') {
        const a = beamAngle(l, tMs), half = (l.spread || 0.3) / 2, len = Math.round((l.length || 8) * TILE + 8);
        const b = beams[beamN] || (beams[beamN] = { cx: 0, cy: 0, a: 0, half: 0, len: 0 });
        beamN++;
        b.cx = cx; b.cy = cy; b.a = a; b.half = half; b.len = len;
        v.setTransform(1, 0, 0, 1, cx, cy);
        v.fillStyle = beamGrad(len);
        v.beginPath(); v.moveTo(0, 0); v.arc(0, 0, len, a - half, a + half); v.closePath(); v.fill();
        v.setTransform(1, 0, 0, 1, 0, 0);
        veilHole(cx, cy, TILE * 1.5);
      }
    }
    v.globalCompositeOperation = 'source-over';
    ctx.drawImage(veil, lx, ly);
    // warm glow on top: the beam itself, and the lamps
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < beamN; i++) {
      const b = beams[i];
      ctx.globalAlpha = 0.16 * visK;
      ctx.fillStyle = '#ffe9a8';
      ctx.beginPath(); ctx.moveTo(b.cx + lx, b.cy + ly); ctx.arc(b.cx + lx, b.cy + ly, b.len, b.a - b.half, b.a + b.half); ctx.closePath(); ctx.fill();
    }
    for (let i = 0; i < lights.length; i++) {
      const l = lights[i];
      if (l.kind !== 'point' || !l.glow) continue;
      const flick = reducedMotion ? 1 : 0.8 + 0.2 * Math.sin(tMs / 90 + l.x);
      ctx.globalAlpha = 0.35 * flick * visK;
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
    const color = st.status === 'planned' ? CAPSULE_RGB.planned : CAPSULE_RGB.visited;
    const px = st.x * TILE, py = st.y * TILE;
    // beacon ring expanding from the base
    const ph = (t * 0.8 + st.order * 0.13) % 1;
    ctx.strokeStyle = color;
    ctx.globalAlpha = (1 - ph) * 0.8;
    ctx.lineWidth = 1;
    const rx = 3 + ph * 10, ry = 1.5 + ph * 4;
    ctx.beginPath();
    ctx.ellipse(px + 8, py + 13, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
    // glow + shadow
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.25;
    ctx.fillRect(px + 2, py + 12, 12, 3);
    ctx.globalAlpha = 1;
    const bob = Math.round(Math.sin(t * 3 + st.order) * 1.5) - 3;
    const cap = capsules[st.status === 'planned' ? 'planned' : 'visited'];
    ctx.drawImage(cap, px, py + bob, cap.width / HI, cap.height / HI);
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

  // ── Photo spots ──
  function drawPhotoSpot(ps, t, done) {
    const px = ps.x * TILE, py = ps.y * TILE;
    if (done) {
      // quiet landmark: a small cream corner tick + film dot, bottom-right
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = '#1a1a24';
      ctx.fillRect(px + 10, py + 14, 5, 1); ctx.fillRect(px + 14, py + 10, 1, 5);
      ctx.fillStyle = '#f4ecd8';
      ctx.fillRect(px + 10, py + 13, 4, 1); ctx.fillRect(px + 13, py + 10, 1, 4);
      ctx.fillRect(px + 11, py + 11, 1, 1);
      ctx.globalAlpha = 1;
      return;
    }
    const pulse = Math.sin(t * 4 + ps.x * 0.7);
    const inset = pulse > 0.2 ? 1 : 2; // brackets "breathe" in and out by a pixel
    const L = 4;
    const a0 = px + inset, b0 = py + inset, a1 = px + 15 - inset, b1 = py + 15 - inset;
    ctx.globalAlpha = 0.45;
    bracket(a0 + 1, b0 + 1, a1 + 1, b1 + 1, L, '#1a1a24'); // drop shadow keeps it readable on sand & snow
    ctx.globalAlpha = 0.8 + 0.2 * pulse;
    bracket(a0, b0, a1, b1, L, '#f2c23e');
    // lens dot in the middle, with a glint that winks every couple of seconds
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = '#1a1a24';
    ctx.fillRect(px + 7, py + 7, 2, 2);
    const wink = ((t * 0.6 + ps.x * 0.13 + ps.y * 0.07) % 1) < 0.12;
    ctx.fillStyle = wink ? '#ffffff' : '#ffe48a';
    ctx.fillRect(px + 7, py + 7, 1, 1);
    if (wink) { ctx.fillRect(px + 6, py + 7, 1, 1); ctx.fillRect(px + 8, py + 6, 1, 1); }
    ctx.globalAlpha = 1;
  }

  // Four L-shaped viewfinder corners spanning (a0,b0)–(a1,b1)
  function bracket(a0, b0, a1, b1, L, color) {
    ctx.fillStyle = color;
    ctx.fillRect(a0, b0, L, 1); ctx.fillRect(a0, b0, 1, L);
    ctx.fillRect(a1 - L + 1, b0, L, 1); ctx.fillRect(a1, b0, 1, L);
    ctx.fillRect(a0, b1, L, 1); ctx.fillRect(a0, b1 - L + 1, 1, L);
    ctx.fillRect(a1 - L + 1, b1, L, 1); ctx.fillRect(a1, b1 - L + 1, 1, L);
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
  function drawEmote(emote, px, py, t = 0) {
    const shake = emote === 'shiver' ? (Math.floor(t * 18) % 2) : 0;
    const x = px + 4 + shake, y = py - 16;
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

  // Head-room above each kind of faced entity, in world px
  const PROMPT_LIFT = { npc: 15, duelist: 15, sign: 12, ferry: 16, building: 4, photo: 10 };

  // Tiny bobbing speech bubble "···" (or a camera at photo spots) — tells
  // players Space / A will interact
  // The bubble never sits on Youssef: over a tile below him it moves to his
  // side (level with the target), over his own tile it rises above his cap
  function drawPrompt(p, t, pl) {
    const bob = Math.round(Math.sin(t * 5) * 1);
    let x = p.x * TILE + 3, y = p.y * TILE - (PROMPT_LIFT[p.kind] ?? 12) + bob;
    if (pl) {
      const ppx = figX(pl.px), ppy = figY(pl.py);
      // the bubble's box (outline included) against the drawn sprite (16 × 20, 4 above the tile)
      if (x < ppx + 16 && x + 11 > ppx && y - 1 < ppy + 16 && y + 10 > ppy - 4) {
        if (p.y > pl.y) x = Math.round(ppx) + 15;
        else y = Math.round(ppy) - 4 - 11 + bob;
      }
    }
    ctx.fillStyle = '#1a1a24';
    ctx.fillRect(x + 1, y - 1, 9, 1); ctx.fillRect(x + 1, y + 7, 9, 1);
    ctx.fillRect(x, y, 1, 7); ctx.fillRect(x + 10, y, 1, 7);
    ctx.fillRect(x + 4, y + 8, 3, 1); ctx.fillRect(x + 5, y + 9, 1, 1);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x + 1, y, 9, 7);
    ctx.fillRect(x + 5, y + 7, 1, 1);
    if (p.kind === 'photo') {
      // 5×4 camera; the lens glints like a shutter every ~1.3s
      mask(PROMPT_CAMERA, x + 3, y + 1, '#1a1a24');
      ctx.fillStyle = (t % 1.3) < 0.15 ? '#ffffff' : '#f2c23e';
      ctx.fillRect(x + 5, y + 3, 1, 1);
      return;
    }
    if (p.kind === 'look') {
      // a small "?": something here is worth a second look
      ctx.fillStyle = '#1a1a24';
      ctx.fillRect(x + 4, y + 1, 3, 1); ctx.fillRect(x + 7, y + 2, 1, 1);
      ctx.fillRect(x + 6, y + 3, 1, 1); ctx.fillRect(x + 5, y + 4, 1, 1);
      ctx.fillRect(x + 5, y + 6, 1, 1);
      ctx.fillStyle = (t % 2.2) < 0.18 ? '#f2c23e' : '#1a1a24';
      ctx.fillRect(x + 3, y + 2, 1, 1);
      return;
    }
    // dots "type" in one by one, then hold
    const shown = Math.floor(t * 3) % 4 || 3;
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = i < shown ? '#1a1a24' : '#c4c0d0';
      ctx.fillRect(x + 3 + i * 2, y + 3, 1, 1);
    }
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

  // Night light holes: one small pre-painted radial sprite per (radius,
  // strength), cut out of the dark with destination-out — no gradient is
  // built per frame. Radii are whole world px (the light buffer's own unit).
  const holeSprites = new Map();
  function holeSprite(r, a) {
    const key = r * 128 + Math.round(a * 100);
    let c = holeSprites.get(key);
    if (!c) {
      const [cv, cc] = makeCanvas(r * 2, r * 2);
      const g = cc.createRadialGradient(r, r, 0, r, r, r);
      g.addColorStop(0, `rgba(0,0,0,${a})`);
      g.addColorStop(0.55, `rgba(0,0,0,${a * 0.55})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      cc.fillStyle = g;
      cc.fillRect(0, 0, r * 2, r * 2);
      c = cv;
      holeSprites.set(key, c);
    }
    return c;
  }
  let nightLx = 0, nightLy = 0;
  function nightHole(x, y, r, a = 1) {
    const gx = x - nightLx, gy = y - nightLy;
    const lw = light.width, lh = light.height;
    if (gx < -r || gy < -r || gx > lw + r || gy > lh + r) return;
    // (drawn at the exact size and spot: a lantern glides, a bonfire breathes)
    lctx.drawImage(holeSprite(Math.max(1, Math.round(r)), a), gx - r, gy - r, r * 2, r * 2);
  }
  // A bonfire's breathing pool: a whole-px radius from a small set of sprites
  const BONFIRE_A = 0.97;

  function drawNight(ox, oy, t, s) {
    const lw = light.width, lh = light.height;
    const lx = Math.floor(ox), ly = Math.floor(oy);
    nightLx = lx; nightLy = ly;
    lctx.imageSmoothingEnabled = true; // soft light: holes glide at sub-pixel spots
    lctx.globalCompositeOperation = 'source-over';
    lctx.clearRect(0, 0, lw, lh);
    lctx.globalAlpha = Math.max(0, Math.min(1, lv.depth * night));
    lctx.fillStyle = NIGHT_RGB;
    lctx.fillRect(0, 0, lw, lh);
    lctx.globalAlpha = 1;
    lctx.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < lamps.length; i++) { const l = lamps[i]; nightHole(l.x, l.y + 6, l.r, 0.95); }
    // a window whose light is off right now (windowLife) casts no pool either
    for (let i = 0; i < windows.length; i++) {
      const w = windows[i];
      if (windowLife && !w.lighthouse && windowLife.glow(w, t) <= 0) continue;
      nightHole(w.x + w.w / 2, w.y + w.h / 2, w.lighthouse ? 70 : 16, 0.7);
    }
    // player's own lantern glow
    nightHole(s.player.px + 8, s.player.py + 6, 40, 0.65);
    const stickers = world.stickers;
    for (let i = 0; i < stickers.length; i++) { const st = stickers[i]; if (!s.collected.has(st.id)) nightHole(st.x * TILE + 8, st.y * TILE + 6, 26, 0.9); }
    // bonfires: big warm pools of light that breathe with the flames
    for (let i = 0; i < bonfires.length; i++) {
      const b = bonfires[i];
      const r = 54 + Math.sin(t * 9 + b.seed) * 3 + Math.sin(t * 23 + b.seed * 2) * 2;
      nightHole(b.x, b.y, r, BONFIRE_A);
    }
    // unsnapped photo spots glow faintly so they can still be found at night
    const snapped = s.snappedPhotos || EMPTY_SET;
    for (let i = 0; i < photoSpots.length; i++) {
      const ps = photoSpots[i];
      if (!snapped.has(ps.id)) nightHole(ps.x * TILE + 8, ps.y * TILE + 8, 14, 0.6);
    }
    // undefeated duel trainers keep a faint glow so they can be spotted at night
    const duelists = s.duelists || EMPTY_LIST;
    const defeated = s.defeatedDuelists || EMPTY_SET;
    for (let i = 0; i < duelists.length; i++) {
      const d = duelists[i];
      if (!defeated.has(d.id)) nightHole(d.x * TILE + 8, d.y * TILE + 2, 22, 0.7);
    }
    lctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(light, lx, ly);

    // warm additive glows (flat colours at a varying alpha: no per-frame strings)
    ctx.globalCompositeOperation = 'lighter';
    const flick = 0.85 + Math.sin(t * 7) * 0.05;
    ctx.fillStyle = WINDOW_RGB;
    const glowA = Math.min(1, 0.55 * night * flick);
    ctx.globalAlpha = glowA;
    // a living window (windowLife) scales its own glow: 0 = the light is off
    // for a while, a fire flickers; then a TV's cool light, in the same pass
    const wl = windowLife;
    for (let i = 0; i < windows.length; i++) {
      const w = windows[i];
      if (w.x > ox + cam.vw || w.x + w.w < ox || w.y > oy + cam.vh || w.y + w.h < oy) continue;
      if (wl && !w.lighthouse) {
        const k = wl.glow(w, t);
        if (k <= 0) continue;
        ctx.globalAlpha = k === 1 ? glowA : Math.min(1, glowA * k);
      } else ctx.globalAlpha = glowA; // (a dimmed window before it must not dim the lighthouse)
      ctx.fillRect(w.x, w.y, w.w, w.h);
    }
    if (wl) {
      ctx.fillStyle = TV_RGB;
      for (let i = 0; i < windows.length; i++) {
        const w = windows[i];
        if (w.lighthouse || w.x > ox + cam.vw || w.x + w.w < ox || w.y > oy + cam.vh || w.y + w.h < oy) continue;
        const k = wl.tv(w, t);
        if (k <= 0) continue;
        ctx.globalAlpha = Math.min(1, k * night);
        ctx.fillRect(w.x, w.y, w.w, w.h);
      }
    }
    ctx.fillStyle = LAMP_RGB;
    ctx.globalAlpha = Math.min(1, 0.14 * night);
    for (let i = 0; i < lamps.length; i++) {
      const l = lamps[i];
      if (l.x < ox - 40 || l.x > ox + cam.vw + 40 || l.y < oy - 40 || l.y > oy + cam.vh + 40) continue;
      ctx.beginPath(); ctx.arc(l.x, l.y + 4, 14, 0, Math.PI * 2); ctx.fill();
    }
    for (let i = 0; i < bonfires.length; i++) {
      const b = bonfires[i];
      if (b.x < ox - 60 || b.x > ox + cam.vw + 60 || b.y < oy - 60 || b.y > oy + cam.vh + 60) continue;
      const f = 0.8 + Math.sin(t * 11 + b.seed) * 0.12 + Math.sin(t * 29 + b.seed * 3) * 0.08;
      ctx.fillStyle = EMBER_RGB;
      ctx.globalAlpha = Math.max(0, Math.min(1, 0.16 * night * f));
      ctx.beginPath(); ctx.arc(b.x, b.y, 22 + f * 3, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = FLAME_RGB;
      ctx.globalAlpha = Math.max(0, Math.min(1, 0.2 * night * f));
      ctx.beginPath(); ctx.arc(b.x, b.y - 2, 9 + f * 2, 0, Math.PI * 2); ctx.fill();
    }
    // lighthouse beam sweep
    ctx.fillStyle = BEAM_RGB;
    ctx.globalAlpha = Math.min(1, 0.12 * night);
    for (let i = 0; i < windows.length; i++) {
      const w = windows[i];
      if (!w.lighthouse) continue;
      const a = t * 1.2;
      const bx = w.x + w.w / 2, by = w.y + w.h / 2;
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(bx + Math.cos(a - 0.15) * 160, by + Math.sin(a - 0.15) * 70);
      ctx.lineTo(bx + Math.cos(a + 0.15) * 160, by + Math.sin(a + 0.15) * 70);
      ctx.closePath();
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  /**
   * Snapshot the last rendered frame as a small postcard image.
   * Center-crops the main canvas to the requested aspect ratio.
   * @returns {string|null} data URL (webp, or png fallback) or null on failure
   */
  const viewBox = { x: 0, y: 0, w: 0, h: 0 };
  function capturePostcard(width = 240, height = 160) {
    try {
      if (typeof document === 'undefined' || !canvas.width || !canvas.height) return null;
      const c = document.createElement('canvas');
      c.width = width;
      c.height = height;
      const pctx = c.getContext('2d');
      if (!pctx) return null;
      pctx.imageSmoothingEnabled = false;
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
    setWorld(next) { if (next !== world) { loadWorld(next); atmoInstant = true; } },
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
    /** Reduced visibility (js/game/visibility.js spec), or null. Times follow the engine clock.
     *  fade (ms): ease the veil in from clear / out to clear instead of a cut
     *  (story areas you walk into); a spec swapped for another is always a cut. */
    setVisibility(spec = null, { fade = 0 } = {}) {
      const next = spec || null;
      if (!(fade > 0) || reducedMotion) { vis = next; visOut = null; visK = visGoal = 1; return; }
      visRate = 1000 / fade;
      if (next) {
        if (!vis && !visOut) visK = 0;     // from clear: ease in
        vis = next; visOut = null; visGoal = 1;
      } else if (vis) { visOut = vis; vis = null; visGoal = 0; }
    },
    get visibility() { return vis; },
    /** The atmosphere currently drawn (resolved descriptor; read-only). */
    get atmosphere() { return atmo; },
    get world() { return world; },
    /** Lit windows that live at night: { glow(w, t) → glow ×, 0 = off; tv(w, t) → a TV's alpha } or null. */
    setWindowLife(o = null) { windowLife = o && typeof o.glow === 'function' && typeof o.tv === 'function' ? o : null; },
    invalidate,
    /** Picked-up item ids (a Set the renderer only reads). */
    setFound(set) { found = set || EMPTY_SET; },
    /**
     * Build ground ahead of time within `budgetMs` (every frame): first what
     * the camera shows, then the 3×3 chunks around (px, py), a row of tiles
     * at a time. True if it worked on something (or ran out of budget).
     */
    prewarm(px, py, budgetMs = 4) {
      const deadline = performance.now() + budgetMs;
      let did = false;
      const v = viewChunks(offX(), offY());
      for (let y = v.cy0; y <= v.cy1; y++) for (let x = v.cx0; x <= v.cx1; x++) {
        if (performance.now() >= deadline) return true;
        if (warmSome(x, y, deadline)) did = true;
      }
      const cx = Math.floor(px / (CHUNK * TILE)), cy = Math.floor(py / (CHUNK * TILE));
      for (let r = 0; r < 9; r++) {
        if (performance.now() >= deadline) return true;
        if (warmSome(cx + (r % 3) - 1, cy + ((r / 3) | 0) - 1, deadline)) did = true;
      }
      return did;
    },
    /** Finish every chunk the camera shows right now (after a teleport / a flight). */
    warmView() {
      const v = viewChunks(offX(), offY());
      for (let y = v.cy0; y <= v.cy1; y++) for (let x = v.cx0; x <= v.cx1; x++) chunk(x, y);
    },
    screenToTile,
    capturePostcard,
    get night() { return night; },
    /** The visible world rect { x, y, w, h } (one reused object: read it, don't keep it). */
    view() { viewBox.x = offX(); viewBox.y = offY(); viewBox.w = cam.vw; viewBox.h = cam.vh; return viewBox; },
    camTarget,
    setCam,
    /** Impact shake: `strength` world px, decaying over `ms` (art-pixel steps). */
    shake(strength = 2, ms = 260) {
      shakeS = Math.max(0, Number(strength) || 0); shakeMs = Math.max(1, Number(ms) || 1); shakeT = 0;
    },
    tallFrames,
  };
}
