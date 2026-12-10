// ═══════════════════════════════════════════════
// MINIMAP — pixel radar of the whole world with a
// blinking player dot, pulsing sticker dots and
// crimson-orange blips for every undefeated duelist.
// The terrain image is shared with the Town Map.
// ═══════════════════════════════════════════════

import { G, O } from '../game/tiles.js';
import { makeCanvas } from '../game/sprites.js';

export const MINI_SCALE = 2; // canvas px per tile (192×104 world → 384×208 radar)

const GROUND_COLORS = {
  [G.DEEP]: '#2a5ca8', [G.WATER]: '#3c82d2', [G.GRASS]: '#6ab84a', [G.GRASS_DARK]: '#438e46',
  [G.DRY]: '#c2b866', [G.SNOW]: '#e8eef6', [G.DESERT]: '#dcb878', [G.SAND]: '#f0dca0',
  [G.FLOWERS]: '#7cc858', [G.TULIPS]: '#e46a78', [G.TALL]: '#4a9a34', [G.PATH]: '#ecd29a',
  [G.COBBLE]: '#c4bcb2', [G.PLAZA]: '#e6a26c', [G.BRIDGE_H]: '#b87c3c', [G.BRIDGE_V]: '#b87c3c',
  [G.MOUNTAIN]: '#8a7058', [G.PEAK]: '#f4f6ff', [G.CLIFF]: '#a08060', [G.REDROCK]: '#c45c3a',
  [G.WALL]: '#d6a86a', [G.CARPET]: '#c42838', [G.WATERFALL]: '#9ad6ff', [G.PIER]: '#c08848',
};

export function renderTerrain(world, scale = MINI_SCALE) {
  const [c, ctx] = makeCanvas(world.w * scale, world.h * scale);
  for (let y = 0; y < world.h; y++) for (let x = 0; x < world.w; x++) {
    const o = world.objectAt(x, y);
    let col = GROUND_COLORS[world.groundAt(x, y)] || '#000';
    if (o === O.PINE || o === O.OAK || o === O.SNOWPINE) col = world.groundAt(x, y) === G.SNOW ? '#5a8a70' : '#2f7a3c';
    else if (o === O.PALM || o === O.OLIVE) col = '#5a9a40';
    ctx.fillStyle = col;
    ctx.fillRect(x * scale, y * scale, scale, scale);
  }
  for (const b of world.buildings) {
    ctx.fillStyle = '#7a4a3a';
    ctx.fillRect(b.x * scale, b.y * scale, b.w * scale, b.h * scale);
    ctx.fillStyle = '#c86a4a';
    ctx.fillRect(b.x * scale, b.y * scale, b.w * scale, Math.max(1, Math.floor(b.h * scale / 2)));
  }
  return c;
}

export function createMinimap(canvas, world, terrain) {
  canvas.width = terrain.width;
  canvas.height = terrain.height;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  const s = MINI_SCALE;

  return {
    draw(player, collected, t, defeatedDuelists = null) {
      ctx.drawImage(terrain, 0, 0);
      const pulse = 0.5 + 0.5 * Math.sin(t * 5);
      for (const st of world.stickers) {
        if (collected.has(st.id)) continue;
        ctx.fillStyle = st.status === 'planned' ? `rgba(76,210,228,${0.55 + pulse * 0.45})` : `rgba(242,194,62,${0.55 + pulse * 0.45})`;
        ctx.fillRect(st.x * s - 2, st.y * s - 2, s + 4, s + 4);
        ctx.fillStyle = '#1a1a24';
        ctx.fillRect(st.x * s, st.y * s, s, s);
      }
      // Duelists: a dark-rimmed 3×3 blip that throbs crimson ↔ orange
      const beat = 0.5 + 0.5 * Math.sin(t * 7);
      const beaten = Array.isArray(defeatedDuelists) ? new Set(defeatedDuelists) : defeatedDuelists;
      for (const d of world.duelists || []) {
        if (beaten?.has?.(d.id)) continue;
        const cx = d.x * s, cy = d.y * s;
        ctx.fillStyle = 'rgba(26,26,36,0.9)';
        ctx.fillRect(cx - 1, cy - 1, 5, 5);
        ctx.fillStyle = `rgb(${Math.round(212 + beat * 30)},${Math.round(52 + beat * 92)},${Math.round(44 + beat * 6)})`;
        ctx.fillRect(cx, cy, 3, 3);
      }
      if (Math.floor(t * 3) % 2 === 0) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(player.x * s - 3, player.y * s - 3, s + 6, s + 6);
        ctx.fillStyle = '#e83c3c';
        ctx.fillRect(player.x * s - 1, player.y * s - 1, s + 2, s + 2);
      }
    },
  };
}
