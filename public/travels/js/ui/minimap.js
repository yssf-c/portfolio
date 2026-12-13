// ═══════════════════════════════════════════════
// MINIMAP — a small travel map in the lower right
// (desktop, outdoors): the land silhouette, the route,
// brass dots for magnets, coral dots for undefeated
// duelists and route travellers, a pin on the nearest
// thing not found yet (TRIANGULATE) and Youssef as a
// bearing arrow.
//
// The 384×208-tile world is too big to show whole, so the
// map is a WINDOW of VIEW_W×VIEW_H tiles (2 px each in the
// backing canvas, scaled down smoothly by CSS) that follows
// the player across a terrain image built once per map.
// Interiors hide the map (.minimap.is-indoor).
// ═══════════════════════════════════════════════

import { G, O } from '../game/tiles.js';
import { makeCanvas } from '../game/sprites.js';

export const MINI_SCALE = 2;   // canvas px per tile
export const VIEW_W = 192;     // map window in tiles (→ 384×208 canvas)
export const VIEW_H = 104;

// Cartographic palette from the HD ground materials: few, calm families so
// the land reads as one silhouette and paths read as the route.
const LAND = '#91CF67', LAND_DARK = '#6FB25B', DRY = '#C6C66A', SANDY = '#EDD3A0', ROCK = '#9AA3A8', SNOWY = '#EEF5FC';
const ROUTE = '#F6E3B4', PAVED = '#E4D7C2', SEA = '#2D6FA6', SHALLOW = '#49A9C4', INSIDE = '#DCC9A6';
const GROUND_COLORS = {
  [G.DEEP]: SEA, [G.WATER]: SHALLOW, [G.GRASS]: LAND, [G.GRASS_DARK]: LAND_DARK,
  [G.DRY]: DRY, [G.SNOW]: SNOWY, [G.DESERT]: SANDY, [G.SAND]: SANDY,
  [G.FLOWERS]: LAND, [G.TULIPS]: LAND, [G.TALL]: LAND_DARK, [G.PATH]: ROUTE,
  [G.COBBLE]: PAVED, [G.PLAZA]: PAVED, [G.BRIDGE_H]: ROUTE, [G.BRIDGE_V]: ROUTE,
  [G.MOUNTAIN]: ROCK, [G.PEAK]: SNOWY, [G.CLIFF]: ROCK, [G.REDROCK]: '#C98468',
  [G.WALL]: '#D9B98E', [G.CARPET]: INSIDE, [G.WATERFALL]: SHALLOW, [G.PIER]: ROUTE,
  [G.FLOOR]: INSIDE, [G.INWALL]: '#EEE3CC', [G.LADDER]: ROUTE, [G.RUG]: INSIDE, [G.DOORMAT]: INSIDE, [G.GLASS]: '#7FA6BC',
  [G.SEABED]: '#B89A82', [G.CAVE]: '#6E6E7A', [G.ASPHALT]: '#8C96A6', [G.GRAVEL]: '#C9C2B2',
  [G.POOL]: '#24506E', [G.GORGE]: '#5A4A5C', [G.WHITEWASH]: '#F2ECDE',
  [G.HARDWOOD]: '#D9AE7A', [G.PAINT]: '#A9615C', [G.CONCRETE]: '#A4ACB4', [G.GRATE]: '#8E96A2', [G.VOID]: '#1A2238', [G.STANDS]: '#6A7288', [G.ICE]: '#CDEAF4', [G.MARBLE]: '#F0E8DC', [G.CLOUDS]: '#E8F0F8', [G.STEPS]: '#E2D8C8',
};
const rgb = (hex) => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
const RGB = Object.fromEntries(Object.entries(GROUND_COLORS).map(([k, v]) => [k, rgb(v)]));
const TREES = new Set([O.PINE, O.OAK, O.SNOWPINE, O.CEDAR, O.PALM, O.OLIVE, O.MAPLE]);
const ROADS = new Set([G.PATH, G.COBBLE, G.PLAZA, G.BRIDGE_H, G.BRIDGE_V, G.PIER, G.LADDER, G.STEPS, G.ASPHALT, G.GRAVEL]);
const WATERS = new Set([G.DEEP, G.WATER, G.WATERFALL, G.POOL]);
const INK = '#142C46';
const BUILDING = '#B5664E';

/** The map colours come from the tokens (interface-orders 13 · 18), never a local copy. */
function mapPalette() {
  const fallback = { sea: SEA, land: LAND, forest: '#4F9A57', road: '#FFFDF2' };
  if (typeof document === 'undefined' || typeof getComputedStyle === 'undefined') return fallback;
  const cs = getComputedStyle(document.documentElement);
  const v = (n, f) => { const x = cs.getPropertyValue(n).trim(); return /^#[0-9a-f]{6}$/i.test(x) ? x : f; };
  return { sea: v('--map-sea', fallback.sea), land: v('--map-land', fallback.land), forest: v('--map-forest', fallback.forest), road: v('--map-road', fallback.road) };
}
const themeKey = () => (typeof document !== 'undefined' && document.documentElement.getAttribute('data-theme')) || 'night';

/**
 * Whole-map terrain image at `scale` px per tile (ImageData: one pass, no
 * per-tile fills), reduced to what a small map should say: sea, land,
 * contiguous woodland, building masses and the real roads (paper with an
 * ink casing). No single-tree, cone or lamp flecks.
 */
export function renderTerrain(world, scale = MINI_SCALE) {
  const pal = mapPalette();
  const SEA_C = rgb(pal.sea), LAND_C = rgb(pal.land), FOREST_C = rgb(pal.forest), ROAD_C = rgb(pal.road), INK_C = rgb(INK);
  const [c, ctx] = makeCanvas(world.w * scale, world.h * scale);
  const img = ctx.createImageData(world.w * scale, world.h * scale);
  const d = img.data;
  const rowW = world.w * scale;
  const tree = (x, y) => x >= 0 && y >= 0 && x < world.w && y < world.h && TREES.has(world.objectAt(x, y));
  const road = (x, y) => x >= 0 && y >= 0 && x < world.w && y < world.h && ROADS.has(world.groundAt(x, y));
  for (let y = 0; y < world.h; y++) for (let x = 0; x < world.w; x++) {
    const o = world.objectAt(x, y), g = world.groundAt(x, y);
    let col = RGB[g] || [0, 0, 0];
    if (g === G.DEEP) col = SEA_C;
    else if (g === G.GRASS || g === G.GRASS_DARK || g === G.FLOWERS || g === G.TULIPS || g === G.TALL) col = LAND_C;
    if (ROADS.has(g)) col = ROAD_C;
    else if (TREES.has(o)) {
      // woodland only where trees stand together: a lone tree is not a forest
      let n = 0;
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if ((i || j) && tree(x + i, y + j)) n++;
      if (n >= 3) col = g === G.SNOW ? RGB[G.SNOW] : FOREST_C;
    } else if (!WATERS.has(g) && (road(x - 1, y) || road(x + 1, y) || road(x, y - 1) || road(x, y + 1))) {
      col = INK_C; // the road's 1-tile ink casing
    }
    for (let sy = 0; sy < scale; sy++) for (let sx = 0; sx < scale; sx++) {
      const i = ((y * scale + sy) * rowW + x * scale + sx) * 4;
      d[i] = col[0]; d[i + 1] = col[1]; d[i + 2] = col[2]; d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  ctx.fillStyle = BUILDING;
  for (const b of world.buildings) ctx.fillRect(b.x * scale, b.y * scale, b.w * scale, b.h * scale);
  return c;
}

/** Top-left tile of the map window centred on (px,py), clamped to the map. */
export function windowOrigin(world, px, py, vw = VIEW_W, vh = VIEW_H) {
  const ox = world.w <= vw ? -Math.floor((vw - world.w) / 2) : Math.max(0, Math.min(world.w - vw, px - Math.floor(vw / 2)));
  const oy = world.h <= vh ? -Math.floor((vh - world.h) / 2) : Math.max(0, Math.min(world.h - vh, py - Math.floor(vh / 2)));
  return { ox, oy };
}

const HEADING = { up: -Math.PI / 2, down: Math.PI / 2, left: Math.PI, right: 0 };

export function createMinimap(canvas, world, terrain) {
  const ctx = canvas.getContext('2d');
  let indoor = null;
  const s = MINI_SCALE;
  const terrains = new Map([[`${world.id || 'world'}:${themeKey()}`, terrain]]);
  let pin = null; // { x, y } triangulate target
  let dpr = 0;
  // the canvas is drawn at display density (176×96 CSS × DPR); the terrain
  // window (VIEW_W×VIEW_H tiles at MINI_SCALE) is scaled into it smoothly
  // and the marks are drawn afterwards, crisp, at their real CSS sizes
  const fit = () => {
    const d = Math.min(3, (typeof window !== 'undefined' && window.devicePixelRatio) || 1);
    if (d === dpr) return;
    dpr = d;
    canvas.width = Math.round(176 * d);
    canvas.height = Math.round(96 * d);
    ctx.imageSmoothingEnabled = true;
  };
  const seas = new Map();
  const seaOf = () => { const k = themeKey(); if (!seas.has(k)) seas.set(k, mapPalette().sea); return seas.get(k); };
  const terrainOf = (w) => {
    const id = `${w.id || 'world'}:${themeKey()}`;
    if (!terrains.has(id)) terrains.set(id, renderTerrain(w));
    return terrains.get(id);
  };

  return {
    /** Switch maps; terrain images are cached per map id and theme. */
    setWorld(next) {
      world = next;
      terrain = terrainOf(world);
    },
    terrainFor(w) { return terrainOf(w); },
    setPin(p) { pin = p || null; },
    draw(player, collected, t, defeatedDuelists = null, extras = null) {
      fit();
      terrain = terrainOf(world);
      const { ox, oy } = windowOrigin(world, player.x, player.y);
      if (indoor !== !!world.interior) {
        indoor = !!world.interior;
        canvas.parentElement?.classList.toggle('is-indoor', indoor);
      }
      const k = canvas.width / (VIEW_W * s);   // backing px per terrain px
      const u = canvas.width / 176;           // backing px per CSS px
      ctx.fillStyle = world.interior ? '#10263E' : seaOf();
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      const sx = Math.max(0, ox), sy = Math.max(0, oy);
      const sw = Math.min(world.w - sx, VIEW_W), sh = Math.min(world.h - sy, VIEW_H);
      ctx.drawImage(terrain, sx * s, sy * s, sw * s, sh * s, (sx - ox) * s * k, (sy - oy) * s * k, sw * s * k, sh * s * k);
      const inView = (x, y) => x >= ox && y >= oy && x < ox + VIEW_W && y < oy + VIEW_H;
      const at = (x, y) => [(x - ox + 0.5) * s * k, (y - oy + 0.5) * s * k];
      // 6 px marks with a 1 px ink edge, in the map's shapes: circle, square, diamond
      const mark = (x, y, shape, fill) => {
        const r = 3 * u;
        ctx.beginPath();
        if (shape === 'square') ctx.rect(x - r, y - r, 2 * r, 2 * r);
        else if (shape === 'diamond') { ctx.moveTo(x, y - r * 1.25); ctx.lineTo(x + r * 1.25, y); ctx.lineTo(x, y + r * 1.25); ctx.lineTo(x - r * 1.25, y); ctx.closePath(); }
        else ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fillStyle = fill; ctx.fill();
        ctx.lineWidth = u; ctx.strokeStyle = INK; ctx.stroke();
      };
      for (const st of world.stickers) {
        if (collected.has(st.id) || !inView(st.x, st.y)) continue;
        const [x, y] = at(st.x, st.y);
        if (st.status === 'planned') mark(x, y, 'square', '#65E2CA');
        else mark(x, y, 'circle', '#FFCE58');
      }
      // Duelists + travellers: a coral diamond with an ink edge
      const beaten = Array.isArray(defeatedDuelists) ? new Set(defeatedDuelists) : defeatedDuelists;
      const blip = (d) => {
        if (!inView(d.x, d.y)) return;
        const [x, y] = at(d.x, d.y);
        mark(x, y, 'diamond', '#EF5244');
      };
      for (const d of world.duelists || []) if (!beaten?.has?.(d.id)) blip(d);
      const beatenT = extras?.travellersBeaten;
      for (const d of world.travellers || []) if (!beatenT?.(d.id)) blip(d);
      // Triangulate pin: 12×16 paper drop, teal centre, ink contour (no pulse)
      if (pin && inView(pin.x, pin.y)) {
        const [px, py] = at(pin.x, pin.y);
        const w = 6 * u, h = 16 * u;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.bezierCurveTo(px - w * 0.35, py - h * 0.3, px - w, py - h * 0.5, px - w, py - h + w);
        ctx.arc(px, py - h + w, w, Math.PI, 0);
        ctx.bezierCurveTo(px + w, py - h * 0.5, px + w * 0.35, py - h * 0.3, px, py);
        ctx.fillStyle = '#FFFDF2'; ctx.fill();
        ctx.lineWidth = u; ctx.strokeStyle = INK; ctx.stroke();
        ctx.beginPath(); ctx.arc(px, py - h + w, 2 * u, 0, Math.PI * 2); ctx.fillStyle = '#096A68'; ctx.fill();
      }
      // Youssef: a 14 px white bearing with a 2 px ink edge, pointing where he faces
      {
        const [x, y] = at(player.x, player.y);
        const a = HEADING[player.dir] ?? HEADING.down;
        const q = 7 * u;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(a + Math.PI / 2);
        ctx.beginPath();
        ctx.moveTo(0, -q); ctx.lineTo(q * 0.78, q); ctx.lineTo(0, q * 0.45); ctx.lineTo(-q * 0.78, q); ctx.closePath();
        ctx.lineJoin = 'round'; ctx.lineWidth = 2 * u; ctx.strokeStyle = INK; ctx.stroke();
        ctx.fillStyle = '#FFFFFF'; ctx.fill();
        ctx.restore();
      }
    },
  };
}
