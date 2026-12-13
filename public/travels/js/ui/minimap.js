// ═══════════════════════════════════════════════
// MINIMAP — pixel radar around Youssef with a blinking
// player dot, pulsing sticker dots, crimson-orange blips for
// undefeated duelists and route travellers, and (with
// TRIANGULATE) a pin on the nearest thing not found yet.
//
// The 384×208-tile world is too big to show whole in the HUD,
// so the radar is a WINDOW of VIEW_W×VIEW_H tiles (2 px each)
// that follows the player across a full-resolution terrain
// image built once per map. Interiors show whole, centred.
// ═══════════════════════════════════════════════

import { G, O } from '../game/tiles.js';
import { makeCanvas } from '../game/sprites.js';

export const MINI_SCALE = 2;   // canvas px per tile
export const VIEW_W = 192;     // radar window in tiles (→ 384×208 canvas)
export const VIEW_H = 104;

const GROUND_COLORS = {
  [G.DEEP]: '#2a5ca8', [G.WATER]: '#3c82d2', [G.GRASS]: '#6ab84a', [G.GRASS_DARK]: '#438e46',
  [G.DRY]: '#c2b866', [G.SNOW]: '#e8eef6', [G.DESERT]: '#dcb878', [G.SAND]: '#f0dca0',
  [G.FLOWERS]: '#7cc858', [G.TULIPS]: '#e46a78', [G.TALL]: '#4a9a34', [G.PATH]: '#ecd29a',
  [G.COBBLE]: '#c4bcb2', [G.PLAZA]: '#e6a26c', [G.BRIDGE_H]: '#b87c3c', [G.BRIDGE_V]: '#b87c3c',
  [G.MOUNTAIN]: '#8a7058', [G.PEAK]: '#f4f6ff', [G.CLIFF]: '#a08060', [G.REDROCK]: '#c45c3a',
  [G.WALL]: '#d6a86a', [G.CARPET]: '#c42838', [G.WATERFALL]: '#9ad6ff', [G.PIER]: '#c08848',
  [G.FLOOR]: '#c89a64', [G.INWALL]: '#e8dcc4', [G.LADDER]: '#f2a020', [G.RUG]: '#c84a4a', [G.DOORMAT]: '#6a8a3a', [G.GLASS]: '#3a4660',
  [G.SEABED]: '#946048', [G.CAVE]: '#4e4944', [G.ASPHALT]: '#5a5c64', [G.GRAVEL]: '#b4a88e',
  [G.POOL]: '#1e3a48', [G.GORGE]: '#1c1a24', [G.WHITEWASH]: '#ece6da',
  [G.HARDWOOD]: '#d8a868', [G.PAINT]: '#2a4a9a', [G.CONCRETE]: '#6a6e76', [G.GRATE]: '#5a606c', [G.VOID]: '#0a0a10', [G.STANDS]: '#3a3a46', [G.ICE]: '#bfe6f4', [G.MARBLE]: '#e8e4dc', [G.CLOUDS]: '#f4f6fa', [G.STEPS]: '#d8d0c2',
};
const rgb = (hex) => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
const RGB = Object.fromEntries(Object.entries(GROUND_COLORS).map(([k, v]) => [k, rgb(v)]));
const TREE = rgb('#2f7a3c'), SNOWTREE = rgb('#5a8a70'), PALM = rgb('#5a9a40'), GATE = rgb('#e83c3c');
const MAPLE = rgb('#d0502c'), CONE = rgb('#f07828'), LANTERN = rgb('#ffd84a'), MOOSE = rgb('#6a4024');

/** Whole-map terrain image at `scale` px per tile (ImageData: one pass, no per-tile fills). */
export function renderTerrain(world, scale = MINI_SCALE) {
  const [c, ctx] = makeCanvas(world.w * scale, world.h * scale);
  const img = ctx.createImageData(world.w * scale, world.h * scale);
  const d = img.data;
  const rowW = world.w * scale;
  for (let y = 0; y < world.h; y++) for (let x = 0; x < world.w; x++) {
    const o = world.objectAt(x, y), g = world.groundAt(x, y);
    let col = RGB[g] || [0, 0, 0];
    if (o === O.PINE || o === O.OAK || o === O.SNOWPINE || o === O.CEDAR) col = g === G.SNOW ? SNOWTREE : TREE;
    else if (o === O.PALM || o === O.OLIVE) col = PALM;
    else if (o === O.REDTAPE || o === O.TURNSTILE) col = GATE;
    else if (o === O.MAPLE) col = MAPLE;
    else if (o === O.CONE) col = CONE;
    else if (o === O.LANTERN) col = LANTERN;
    else if (o === O.MOOSE) col = MOOSE;
    for (let sy = 0; sy < scale; sy++) for (let sx = 0; sx < scale; sx++) {
      const i = ((y * scale + sy) * rowW + x * scale + sx) * 4;
      d[i] = col[0]; d[i + 1] = col[1]; d[i + 2] = col[2]; d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  for (const b of world.buildings) {
    ctx.fillStyle = '#7a4a3a';
    ctx.fillRect(b.x * scale, b.y * scale, b.w * scale, b.h * scale);
    ctx.fillStyle = '#c86a4a';
    ctx.fillRect(b.x * scale, b.y * scale, b.w * scale, Math.max(1, Math.floor(b.h * scale / 2)));
  }
  return c;
}

/** Top-left tile of the radar window centred on (px,py), clamped to the map. */
export function windowOrigin(world, px, py, vw = VIEW_W, vh = VIEW_H) {
  const ox = world.w <= vw ? -Math.floor((vw - world.w) / 2) : Math.max(0, Math.min(world.w - vw, px - Math.floor(vw / 2)));
  const oy = world.h <= vh ? -Math.floor((vh - world.h) / 2) : Math.max(0, Math.min(world.h - vh, py - Math.floor(vh / 2)));
  return { ox, oy };
}

export function createMinimap(canvas, world, terrain) {
  canvas.width = VIEW_W * MINI_SCALE;
  canvas.height = VIEW_H * MINI_SCALE;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  const s = MINI_SCALE;
  const terrains = new Map([[world.id || 'world', terrain]]);
  let pin = null; // { x, y } triangulate target

  return {
    /** Switch maps; terrain images are cached per map id. */
    setWorld(next) {
      world = next;
      const id = world.id || 'world';
      if (!terrains.has(id)) terrains.set(id, renderTerrain(world));
      terrain = terrains.get(id);
    },
    terrainFor(w) { const id = w.id || 'world'; if (!terrains.has(id)) terrains.set(id, renderTerrain(w)); return terrains.get(id); },
    setPin(p) { pin = p || null; },
    draw(player, collected, t, defeatedDuelists = null, extras = null) {
      const { ox, oy } = windowOrigin(world, player.x, player.y);
      ctx.fillStyle = world.interior ? '#1c1410' : '#2a5ca8';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      const sx = Math.max(0, ox), sy = Math.max(0, oy);
      const sw = Math.min(world.w - sx, VIEW_W), sh = Math.min(world.h - sy, VIEW_H);
      ctx.drawImage(terrain, sx * s, sy * s, sw * s, sh * s, (sx - ox) * s, (sy - oy) * s, sw * s, sh * s);
      const inView = (x, y) => x >= ox && y >= oy && x < ox + VIEW_W && y < oy + VIEW_H;
      const pulse = 0.5 + 0.5 * Math.sin(t * 5);
      for (const st of world.stickers) {
        if (collected.has(st.id) || !inView(st.x, st.y)) continue;
        const x = (st.x - ox) * s, y = (st.y - oy) * s;
        ctx.fillStyle = st.status === 'planned' ? `rgba(76,210,228,${0.55 + pulse * 0.45})` : `rgba(242,194,62,${0.55 + pulse * 0.45})`;
        ctx.fillRect(x - 2, y - 2, s + 4, s + 4);
        ctx.fillStyle = '#1a1a24';
        ctx.fillRect(x, y, s, s);
      }
      // Duelists + travellers: a dark-rimmed 3×3 blip that throbs crimson ↔ orange
      const beat = 0.5 + 0.5 * Math.sin(t * 7);
      const beaten = Array.isArray(defeatedDuelists) ? new Set(defeatedDuelists) : defeatedDuelists;
      const blip = (d) => {
        if (!inView(d.x, d.y)) return;
        const cx = (d.x - ox) * s, cy = (d.y - oy) * s;
        ctx.fillStyle = 'rgba(26,26,36,0.9)';
        ctx.fillRect(cx - 1, cy - 1, 5, 5);
        ctx.fillStyle = `rgb(${Math.round(212 + beat * 30)},${Math.round(52 + beat * 92)},${Math.round(44 + beat * 6)})`;
        ctx.fillRect(cx, cy, 3, 3);
      };
      for (const d of world.duelists || []) if (!beaten?.has?.(d.id)) blip(d);
      const beatenT = extras?.travellersBeaten;
      for (const d of world.travellers || []) if (!beatenT?.(d.id)) blip(d);
      // Triangulate pin
      if (pin && inView(pin.x, pin.y)) {
        const px = (pin.x - ox) * s, py = (pin.y - oy) * s;
        ctx.fillStyle = `rgba(255,255,255,${0.6 + pulse * 0.4})`;
        ctx.fillRect(px - 1, py - 7, 4, 6);
        ctx.fillRect(px - 3, py - 9, 8, 3);
      }
      if (Math.floor(t * 3) % 2 === 0) {
        const x = (player.x - ox) * s, y = (player.y - oy) * s;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x - 3, y - 3, s + 6, s + 6);
        ctx.fillStyle = '#e83c3c';
        ctx.fillRect(x - 1, y - 1, s + 2, s + 2);
      }
    },
  };
}
