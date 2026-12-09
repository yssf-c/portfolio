// ═══════════════════════════════════════════════
// RENDERER — Crisp integer-scaled canvas renderer.
//  1. static ground layer (pre-rendered once)
//  2. animated tiles (water glints, tall grass, falls)
//  3. y-sorted objects, buildings, characters
//  4. particles
//  5. day/night lighting
// ═══════════════════════════════════════════════

import { G, O, TILE, TALL_OBJECTS } from './tiles.js';
import { tileHash } from './world.js';
import {
  makeCanvas, drawGround, drawEdges, makeWaterGlints, makeObjectSprites, makeCapsule,
  makeSign, makeFerry, makeBuilding, makeCharacterSheet, CHAR_W, CHAR_H, DIRS,
} from './sprites.js';

const WATER_OBJECTS = new Set([O.BOAT, O.YACHT, O.WHALE, O.SEASTACK]);

export function createRenderer(canvas, world) {
  const ctx = canvas.getContext('2d', { alpha: false });
  const W = world.w * TILE, H = world.h * TILE;

  // ── Static ground layer ──
  const [ground, gctx] = makeCanvas(W, H);
  for (let y = 0; y < world.h; y++) for (let x = 0; x < world.w; x++) {
    drawGround(gctx, world.groundAt(x, y), x * TILE, y * TILE, (x * 73856093) ^ (y * 19349663), 0);
  }
  for (let y = 0; y < world.h; y++) for (let x = 0; x < world.w; x++) drawEdges(gctx, world, x, y);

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
  const buildingSprites = new Map(world.buildings.map((b) => [b, makeBuilding(b)]));

  // Index everything by the row it stands on (for painter's order)
  const byRow = Array.from({ length: world.h }, () => []);
  for (const b of world.buildings) byRow[b.y + b.h - 1].push({ kind: 'building', b });
  for (const s of world.signs) byRow[s.y].push({ kind: 'sign', s });
  for (const f of world.ferries) byRow[f.y].push({ kind: 'ferry', f });
  for (const s of world.stickers) byRow[s.y].push({ kind: 'sticker', s });

  // Light sources (world px)
  const lamps = [];
  for (let y = 0; y < world.h; y++) for (let x = 0; x < world.w; x++) {
    if (world.objectAt(x, y) === O.LAMP) lamps.push({ x: x * TILE + 8, y: y * TILE - 8, r: 44 });
  }
  const windows = [];
  for (const b of world.buildings) {
    const spr = buildingSprites.get(b);
    for (const w of spr.windows) windows.push({ x: b.x * TILE + w.x, y: b.y * TILE + w.y, w: w.w, h: w.h, lighthouse: b.style === 'lighthouse' });
  }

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
   * @param {object} s scene: { t, dt, player, npcs, collected:Set, particles, marker, emote, prompt }
   */
  function render(s) {
    const t = s.t;
    const targetNight = document.documentElement.getAttribute('data-theme') !== 'day' ? 1 : 0;
    night += (targetNight - night) * Math.min(1, s.dt * 3);
    if (Math.abs(targetNight - night) < 0.01) night = targetNight;

    const ox = offX(), oy = offY();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#2f74cc';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(cam.zoom, 0, 0, cam.zoom, -ox * cam.zoom, -oy * cam.zoom);
    ctx.imageSmoothingEnabled = false;

    const x0 = Math.max(0, Math.floor(ox / TILE) - 1), y0 = Math.max(0, Math.floor(oy / TILE) - 1);
    const x1 = Math.min(world.w - 1, Math.ceil((ox + cam.vw) / TILE) + 1);
    const y1 = Math.min(world.h - 1, Math.ceil((oy + cam.vh) / TILE) + 1);

    // 1. ground (one blit)
    const sx = Math.max(0, Math.floor(ox)), sy = Math.max(0, Math.floor(oy));
    const sw = Math.min(W - sx, Math.ceil(cam.vw) + 2), sh = Math.min(H - sy, Math.ceil(cam.vh) + 2);
    if (sw > 0 && sh > 0) ctx.drawImage(ground, sx, sy, sw, sh, sx, sy, sw, sh);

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
    const npcRows = new Map();
    for (const n of s.npcs) {
      if (!npcRows.has(n.y)) npcRows.set(n.y, []);
      npcRows.get(n.y).push(n);
    }
    for (let y = y0; y <= Math.min(world.h - 1, y1 + 6); y++) {
      for (let x = x0; x <= x1; x++) {
        const o = world.objectAt(x, y);
        if (!o) continue;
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
          const f = e.f, flip = f.x > 80;
          const bob = Math.round(Math.sin(t * 1.6) * 1);
          if (flip) {
            ctx.save(); ctx.translate(f.x * TILE + 16, 0); ctx.scale(-1, 1);
            ctx.drawImage(ferrySprite, 0, f.y * TILE - 8 + bob); ctx.restore();
          } else ctx.drawImage(ferrySprite, f.x * TILE, f.y * TILE - 8 + bob);
        } else if (e.kind === 'sticker') {
          const st = e.s;
          if (s.collected.has(st.id)) continue;
          drawCapsule(st, t);
        }
      }
      const ns = npcRows.get(y);
      if (ns) for (const n of ns) drawChar(n.look, n.dir, 0, n.x * TILE, n.y * TILE, n.bob || 0);
      if (y === playerRow) {
        drawChar('youssef', player.dir, player.frame, Math.round(player.px), Math.round(player.py));
        // Tall grass hides Youssef's feet
        if (!player.moving && world.groundAt(player.x, player.y) === G.TALL) {
          ctx.drawImage(tallFrames[(tallF + ((player.x + player.y) & 1)) % 2], 0, 9, 16, 7, player.x * TILE, player.y * TILE + 9, 16, 7);
        }
        if (s.emote) drawEmote(s.emote, player);
      }
    }

    // 4. particles
    s.particles.draw(ctx, { x: ox, y: oy, w: cam.vw, h: cam.vh });

    // 5. lighting
    if (night > 0.01) drawNight(ox, oy, t, s);

    // 6. interact prompt (above the lighting so it reads at night too)
    if (s.prompt) drawPrompt(s.prompt, t);

    ctx.setTransform(1, 0, 0, 1, 0, 0);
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

  function drawEmote(emote, player) {
    const x = Math.round(player.px) + 4, y = Math.round(player.py) - 16;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x - 1, y, 10, 10);
    ctx.fillStyle = '#1a1a24';
    ctx.fillRect(x - 2, y + 1, 1, 8); ctx.fillRect(x + 9, y + 1, 1, 8); ctx.fillRect(x, y - 1, 8, 1); ctx.fillRect(x, y + 10, 8, 1);
    ctx.fillRect(x + 3, y + 11, 2, 1);
    if (emote === '!') { ctx.fillStyle = '#e83c3c'; ctx.fillRect(x + 3, y + 2, 2, 4); ctx.fillRect(x + 3, y + 7, 2, 1); }
    else { ctx.fillStyle = '#f2c23e'; ctx.fillRect(x + 1, y + 4, 6, 2); ctx.fillRect(x + 3, y + 2, 2, 6); }
  }

  // Head-room above each kind of faced entity, in world px
  const PROMPT_LIFT = { npc: 15, sign: 12, ferry: 16, building: 4 };

  // Tiny bobbing speech bubble "···" — tells players Space / A will interact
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

  return {
    cam,
    resize,
    follow,
    render,
    screenToTile,
    get night() { return night; },
    view() { return { x: offX(), y: offY(), w: cam.vw, h: cam.vh }; },
    tallFrames,
  };
}
