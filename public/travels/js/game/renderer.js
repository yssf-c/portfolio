// ═══════════════════════════════════════════════
// RENDERER — Crisp integer-scaled canvas renderer.
//  1. static ground layer (pre-rendered in 32×32-tile chunks on demand,
//     LRU-cached, so the 384×208 world never needs one giant canvas)
//  2. animated tiles (water glints, tall grass, falls)
//  3. y-sorted objects, buildings, characters
//  4. particles
//  5. day/night lighting
// ═══════════════════════════════════════════════

import { G, O, TILE, TALL_OBJECTS } from './tiles.js';
import { tileHash } from './world.js';
import * as Sprites from './sprites.js';
import {
  makeCanvas, drawGround, drawEdges, makeWaterGlints, makeObjectSprites, makeCapsule,
  makeSign, makeFerry, makeBuilding, makeCharacterSheet, CHAR_W, CHAR_H, DIRS,
} from './sprites.js';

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
const CHUNK = 32;            // tiles per ground chunk side
const MAX_CHUNKS = 28;       // ~28 MB of 512×512 chunks at most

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
  function buildChunk(cx, cy) {
    const tw = Math.min(CHUNK, world.w - cx * CHUNK), th = Math.min(CHUNK, world.h - cy * CHUNK);
    const [c, cctx] = makeCanvas(tw * TILE, th * TILE);
    cctx.save();
    cctx.translate(-cx * CHUNK * TILE, -cy * CHUNK * TILE);
    for (let y = cy * CHUNK; y < cy * CHUNK + th; y++) for (let x = cx * CHUNK; x < cx * CHUNK + tw; x++) {
      drawGround(cctx, world.groundAt(x, y), x * TILE, y * TILE, (x * 73856093) ^ (y * 19349663), 0);
    }
    for (let y = cy * CHUNK; y < cy * CHUNK + th; y++) for (let x = cx * CHUNK; x < cx * CHUNK + tw; x++) drawEdges(cctx, world, x, y);
    cctx.restore();
    return c;
  }
  function chunk(cx, cy) {
    const key = cy * 1024 + cx;
    let e = chunks.get(key);
    if (!e) {
      e = { canvas: buildChunk(cx, cy), used: 0 };
      chunks.set(key, e);
      if (chunks.size > MAX_CHUNKS) {
        let oldK = null, oldU = Infinity;
        for (const [k, v] of chunks) if (v.used < oldU && k !== key) { oldU = v.used; oldK = k; }
        if (oldK !== null) chunks.delete(oldK);
      }
    }
    e.used = ++chunkClock;
    return e.canvas;
  }
  /** Drop cached ground (after a tile changes, e.g. a gate opening). */
  function invalidate(x, y) {
    if (x === undefined) { chunks.clear(); return; }
    chunks.delete(Math.floor(y / CHUNK) * 1024 + Math.floor(x / CHUNK));
  }

  // Animated tile frames
  const tallFrames = [0, 1].map((f) => { const [c, c2] = makeCanvas(16, 16); drawGround(c2, G.TALL, 0, 0, 1, f); return c; });
  const fallFrames = [0, 1, 2, 3].map((f) => { const [c, c2] = makeCanvas(16, 16); drawGround(c2, G.WATERFALL, 0, 0, 1, f); return c; });
  const flowerFrames = new Map();
  const glints = makeWaterGlints();

  const objects = makeObjectSprites();
  const capsules = { visited: makeCapsule('visited'), planned: makeCapsule('planned') };
  const signSprite = makeSign();
  const ferrySprite = makeFerry();
  const sheets = {};
  const sheet = (look) => (sheets[look] ||= makeCharacterSheet(look));
  const buildingSpriteCache = new Map(); // building → sprite (kept across map switches)
  let buildingSprites = new Map();
  let bonfireFrames = null;
  if (typeof Sprites.makeBonfireFrames === 'function') {
    try {
      const f = Sprites.makeBonfireFrames();
      if (Array.isArray(f) && f.length) bonfireFrames = f;
    } catch { bonfireFrames = null; }
  }
  const clouds = CLOUDS.map(makeCloudShadow);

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
      if (!spr) { spr = makeBuilding(b); buildingSpriteCache.set(b, spr); }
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
  let night = document.documentElement.getAttribute('data-theme') !== 'day' ? 1 : 0;

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const cssW = canvas.clientWidth || window.innerWidth;
    const cssH = canvas.clientHeight || window.innerHeight;
    canvas.width = Math.max(1, Math.round(cssW * dpr));
    canvas.height = Math.max(1, Math.round(cssH * dpr));
    cam.dpr = dpr;
    const target = cssW < 700 ? 12 : cssW < 1100 ? 18 : 24; // tiles across
    let zoom = Math.max(1, Math.round(canvas.width / (TILE * target)));
    zoom = Math.max(1, Math.min(zoom, Math.floor(canvas.height / (TILE * 9))));
    cam.zoom = zoom;
    cam.vw = canvas.width / zoom;
    cam.vh = canvas.height / zoom;
    [light, lctx] = makeCanvas(Math.ceil(cam.vw) + 2, Math.ceil(cam.vh) + 2);
    ctx.imageSmoothingEnabled = false;
  }

  function follow(px, py, dt, snap = false) {
    let tx = px + 8 - cam.vw / 2;
    let ty = py + 8 - cam.vh / 2;
    tx = W <= cam.vw ? (W - cam.vw) / 2 : Math.max(0, Math.min(W - cam.vw, tx));
    ty = H <= cam.vh ? (H - cam.vh) / 2 : Math.max(0, Math.min(H - cam.vh, ty));
    if (snap) { cam.x = tx; cam.y = ty; return; }
    const k = 1 - Math.pow(0.0001, dt); // frame-rate independent smoothing
    cam.x += (tx - cam.x) * k;
    cam.y += (ty - cam.y) * k;
    if (Math.abs(tx - cam.x) < 0.05) cam.x = tx;
    if (Math.abs(ty - cam.y) < 0.05) cam.y = ty;
  }

  function screenToTile(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const sx = (clientX - rect.left) * cam.dpr / cam.zoom + offX();
    const sy = (clientY - rect.top) * cam.dpr / cam.zoom + offY();
    return { x: Math.floor(sx / TILE), y: Math.floor(sy / TILE) };
  }
  // Snap the camera to whole device pixels so tiles stay crisp
  const offX = () => Math.round(cam.x * cam.zoom) / cam.zoom;
  const offY = () => Math.round(cam.y * cam.zoom) / cam.zoom;

  function drawChar(look, dir, frame, px, py, bob = 0) {
    const row = DIRS.indexOf(dir);
    // shadow
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(px + 3, py + 13, 10, 3);
    ctx.fillRect(px + 4, py + 12, 8, 5);
    ctx.drawImage(sheet(look), frame * CHAR_W, row * CHAR_H, CHAR_W, CHAR_H, px, py - 4 + bob, CHAR_W, CHAR_H);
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
    const targetNight = document.documentElement.getAttribute('data-theme') !== 'day' ? 1 : 0;
    night += (targetNight - night) * Math.min(1, s.dt * 3);
    if (Math.abs(targetNight - night) < 0.01) night = targetNight;

    const ox = offX(), oy = offY();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = world.interior ? '#1c1410' : '#2f74cc';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(cam.zoom, 0, 0, cam.zoom, -ox * cam.zoom, -oy * cam.zoom);
    ctx.imageSmoothingEnabled = false;

    const x0 = Math.max(0, Math.floor(ox / TILE) - 1), y0 = Math.max(0, Math.floor(oy / TILE) - 1);
    const x1 = Math.min(world.w - 1, Math.ceil((ox + cam.vw) / TILE) + 1);
    const y1 = Math.min(world.h - 1, Math.ceil((oy + cam.vh) / TILE) + 1);

    // 1. ground: blit the visible part of each cached chunk
    const cpx = CHUNK * TILE;
    const cx0 = Math.max(0, Math.floor(ox / cpx)), cy0 = Math.max(0, Math.floor(oy / cpx));
    const cx1 = Math.min(Math.ceil(world.w / CHUNK) - 1, Math.floor((ox + cam.vw) / cpx));
    const cy1 = Math.min(Math.ceil(world.h / CHUNK) - 1, Math.floor((oy + cam.vh) / cpx));
    for (let cy = cy0; cy <= cy1; cy++) for (let cx = cx0; cx <= cx1; cx++) {
      const c = chunk(cx, cy);
      const bx = cx * cpx, by = cy * cpx;
      const sx = Math.max(0, Math.floor(ox) - bx), sy = Math.max(0, Math.floor(oy) - by);
      const sw = Math.min(c.width - sx, Math.ceil(cam.vw) + 2), sh = Math.min(c.height - sy, Math.ceil(cam.vh) + 2);
      if (sw > 0 && sh > 0) ctx.drawImage(c, sx, sy, sw, sh, bx + sx, by + sy, sw, sh);
    }

    // 2. animated tiles
    const tallF = Math.floor(t * 2.2) % 2;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const g = world.groundAt(x, y);
      if (g === G.WATER || g === G.DEEP) {
        const h = tileHash(x, y, 3);
        if (h < 0.55) ctx.drawImage(glints[(Math.floor(t * 2 + h * 8)) % 4], x * TILE, y * TILE);
      } else if (g === G.TALL) {
        ctx.drawImage(tallFrames[(tallF + ((x + y) & 1)) % 2], x * TILE, y * TILE);
      } else if (g === G.WATERFALL) {
        ctx.drawImage(fallFrames[Math.floor(t * 8) % 4], x * TILE, y * TILE);
      } else if (g === G.FLOWERS && Math.floor(t * 1.5 + x) % 2) {
        const key = (x * 73856093) ^ (y * 19349663);
        let fc = flowerFrames.get(key);
        if (!fc) { const [c, c2] = makeCanvas(16, 16); drawGround(c2, G.FLOWERS, 0, 0, key, 1); fc = c; flowerFrames.set(key, fc); }
        ctx.drawImage(fc, x * TILE, y * TILE);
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
    for (let y = y0; y <= Math.min(world.h - 1, y1 + 6); y++) {
      for (let x = x0; x <= x1; x++) {
        const o = world.objectAt(x, y);
        if (!o) continue;
        if (o === O_BONFIRE) {
          if (bonfireFrames) {
            const bf = bonfireFrames[Math.floor(t * 6) % bonfireFrames.length];
            ctx.drawImage(bf, x * TILE + Math.floor((16 - bf.width) / 2), y * TILE + 16 - bf.height);
          } else if (objects[o]) {
            ctx.drawImage(objects[o], x * TILE + Math.floor((16 - objects[o].width) / 2), y * TILE + 16 - objects[o].height);
          } else drawBonfireFallback(x * TILE, y * TILE, t);
          continue;
        }
        const spr = objects[o];
        if (!spr) continue;
        let dy = 0;
        if (WATER_OBJECTS.has(o)) dy = Math.round(Math.sin(t * 2 + x) * 1);
        const dx = x * TILE + Math.floor((16 - spr.width) / 2);
        ctx.drawImage(spr, dx, y * TILE + 16 - spr.height + dy + (TALL_OBJECTS.has(o) ? 0 : 0));
      }
      for (const e of byRow[y]) {
        if (e.kind === 'building') {
          const b = e.b, spr = buildingSprites.get(b);
          if (b.x * TILE > ox + cam.vw || (b.x + b.w) * TILE < ox) continue;
          ctx.drawImage(spr.canvas, b.x * TILE, b.y * TILE);
          if (b.style === 'windmill') drawWindmillSails(b, t);
        } else if (e.kind === 'sign') {
          ctx.drawImage(signSprite, e.s.x * TILE, e.s.y * TILE - 2);
        } else if (e.kind === 'ferry') {
          const f = e.f, flip = f.dest === 'HALIFAX'; // the westbound boat faces home
          const bob = Math.round(Math.sin(t * 1.6) * 1);
          if (flip) {
            ctx.save(); ctx.translate(f.x * TILE + 16, 0); ctx.scale(-1, 1);
            ctx.drawImage(ferrySprite, 0, f.y * TILE - 8 + bob); ctx.restore();
          } else ctx.drawImage(ferrySprite, f.x * TILE, f.y * TILE - 8 + bob);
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
      if (ns.length) for (const n of ns) drawChar(n.look, n.dir, 0, n.x * TILE, n.y * TILE, n.bob || 0);
      const ds = duelRows[y];
      if (ds.length) for (let i = 0; i < ds.length; i++) { const d = ds[i]; drawChar(d.look, d.dir, 0, Math.round((d.x + (d.ox || 0)) * TILE), Math.round((d.y + (d.oy || 0)) * TILE)); }
      if (y === playerRow) {
        // Surf: a board under Youssef on shallow water
        if (player.surfing) {
          const bx = Math.round(player.px), by = Math.round(player.py) + 10;
          ctx.fillStyle = '#f8f0d8'; ctx.fillRect(bx + 1, by + 2, 14, 4);
          ctx.fillStyle = '#f06848'; ctx.fillRect(bx + 2, by + 3, 12, 1);
          ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fillRect(bx - 1, by + 6, 18, 1);
        }
        // Walking boot while the Achilles heals (sheet() caches it once)
        drawChar(s.injured ? 'youssef_boot' : 'youssef', player.dir, player.frame, Math.round(player.px), Math.round(player.py));
        // Tall grass hides Youssef's feet
        if (!player.moving && world.groundAt(player.x, player.y) === G.TALL) {
          ctx.drawImage(tallFrames[(tallF + ((player.x + player.y) & 1)) % 2], 0, 9, 16, 7, player.x * TILE, player.y * TILE + 9, 16, 7);
        }
        if (s.emote) drawEmote(s.emote, player, t);
      }
    }

    // 3b. soft cloud shadows drifting over the daytime world
    if (night < 0.65) drawClouds(ox, oy, t);

    // 4. particles
    s.particles.draw(ctx, { x: ox, y: oy, w: cam.vw, h: cam.vh });

    // 5. lighting (+ the region's tint: palette / time-of-day mood)
    const look = s.look || null;
    if (look && look.tint) { ctx.fillStyle = look.tint; ctx.fillRect(ox, oy, cam.vw, cam.vh); }
    if (night > 0.01 && !world.interior) drawNight(ox, oy, t, s);
    if (world.dark) drawDark(ox, oy, s);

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
    if (p) drawPrompt(p, t);

    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  // Visible route item: a little travel-pouch on the ground
  function drawItemBall(it, t) {
    const px = it.x * TILE, py = it.y * TILE + Math.round(Math.sin(t * 3 + it.x) * 1);
    ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.fillRect(px + 4, py + 12, 8, 2);
    ctx.fillStyle = '#c84a3a'; ctx.fillRect(px + 4, py + 6, 8, 6);
    ctx.fillStyle = '#e8b060'; ctx.fillRect(px + 4, py + 8, 8, 1);
    ctx.fillStyle = '#f8f0d8'; ctx.fillRect(px + 5, py + 6, 2, 1);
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
    const a = CLOUD_ALPHA * (1 - night) * Math.min(1, (0.65 - night) / 0.15);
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
  function drawEmote(emote, player, t = 0) {
    const shake = emote === 'shiver' ? (Math.floor(t * 18) % 2) : 0;
    const x = Math.round(player.px) + 4 + shake, y = Math.round(player.py) - 16;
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
  function drawPrompt(p, t) {
    const bob = Math.round(Math.sin(t * 5) * 1);
    const x = p.x * TILE + 3, y = p.y * TILE - (PROMPT_LIFT[p.kind] ?? 12) + bob;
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
    // dots "type" in one by one, then hold
    const shown = Math.floor(t * 3) % 4 || 3;
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = i < shown ? '#1a1a24' : '#c4c0d0';
      ctx.fillRect(x + 3 + i * 2, y + 3, 1, 1);
    }
  }

  function drawNight(ox, oy, t, s) {
    const lw = light.width, lh = light.height;
    const lx = Math.floor(ox), ly = Math.floor(oy);
    lctx.globalCompositeOperation = 'source-over';
    lctx.clearRect(0, 0, lw, lh);
    lctx.fillStyle = `rgba(12,16,56,${0.66 * night})`;
    lctx.fillRect(0, 0, lw, lh);
    lctx.globalCompositeOperation = 'destination-out';
    const hole = (x, y, r, a = 1) => {
      const gx = x - lx, gy = y - ly;
      if (gx < -r || gy < -r || gx > lw + r || gy > lh + r) return;
      const g = lctx.createRadialGradient(gx, gy, 0, gx, gy, r);
      g.addColorStop(0, `rgba(0,0,0,${a})`);
      g.addColorStop(0.55, `rgba(0,0,0,${a * 0.55})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      lctx.fillStyle = g;
      lctx.fillRect(gx - r, gy - r, r * 2, r * 2);
    };
    for (const l of lamps) hole(l.x, l.y + 6, l.r, 0.95);
    for (const w of windows) hole(w.x + w.w / 2, w.y + w.h / 2, w.lighthouse ? 70 : 16, 0.7);
    // player's own lantern glow
    hole(s.player.px + 8, s.player.py + 6, 40, 0.65);
    for (const st of world.stickers) if (!s.collected.has(st.id)) hole(st.x * TILE + 8, st.y * TILE + 6, 26, 0.9);
    // bonfires: big warm pools of light that breathe with the flames
    for (let i = 0; i < bonfires.length; i++) {
      const b = bonfires[i];
      const r = 54 + Math.sin(t * 9 + b.seed) * 3 + Math.sin(t * 23 + b.seed * 2) * 2;
      hole(b.x, b.y, r, 0.97);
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
    ctx.drawImage(light, lx, ly);

    // warm additive glows
    ctx.globalCompositeOperation = 'lighter';
    const flick = 0.85 + Math.sin(t * 7) * 0.05;
    for (const w of windows) {
      if (w.x > ox + cam.vw || w.x + w.w < ox || w.y > oy + cam.vh || w.y + w.h < oy) continue;
      ctx.fillStyle = `rgba(255,190,90,${0.55 * night * flick})`;
      ctx.fillRect(w.x, w.y, w.w, w.h);
    }
    for (const l of lamps) {
      if (l.x < ox - 40 || l.x > ox + cam.vw + 40 || l.y < oy - 40 || l.y > oy + cam.vh + 40) continue;
      ctx.fillStyle = `rgba(255,200,110,${0.14 * night})`;
      ctx.beginPath(); ctx.arc(l.x, l.y + 4, 14, 0, Math.PI * 2); ctx.fill();
    }
    for (let i = 0; i < bonfires.length; i++) {
      const b = bonfires[i];
      if (b.x < ox - 60 || b.x > ox + cam.vw + 60 || b.y < oy - 60 || b.y > oy + cam.vh + 60) continue;
      const f = 0.8 + Math.sin(t * 11 + b.seed) * 0.12 + Math.sin(t * 29 + b.seed * 3) * 0.08;
      ctx.fillStyle = `rgba(255,120,40,${0.16 * night * f})`;
      ctx.beginPath(); ctx.arc(b.x, b.y, 22 + f * 3, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = `rgba(255,200,90,${0.2 * night * f})`;
      ctx.beginPath(); ctx.arc(b.x, b.y - 2, 9 + f * 2, 0, Math.PI * 2); ctx.fill();
    }
    // lighthouse beam sweep
    for (const w of windows) {
      if (!w.lighthouse) continue;
      const a = t * 1.2;
      const bx = w.x + w.w / 2, by = w.y + w.h / 2;
      ctx.fillStyle = `rgba(255,240,170,${0.12 * night})`;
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
    setWorld(next) { if (next !== world) loadWorld(next); },
    get world() { return world; },
    invalidate,
    /** Picked-up item ids (a Set the renderer only reads). */
    setFound(set) { found = set || EMPTY_SET; },
    /** Build the chunks around a world point ahead of time (idle frames). */
    prewarm(px, py) {
      const cx = Math.floor(px / (CHUNK * TILE)), cy = Math.floor(py / (CHUNK * TILE));
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const x = cx + dx, y = cy + dy;
        if (x >= 0 && y >= 0 && x * CHUNK < world.w && y * CHUNK < world.h && !chunks.has(y * 1024 + x)) { chunk(x, y); return true; }
      }
      return false;
    },
    screenToTile,
    capturePostcard,
    get night() { return night; },
    view() { return { x: offX(), y: offY(), w: cam.vw, h: cam.vh }; },
    tallFrames,
  };
}
