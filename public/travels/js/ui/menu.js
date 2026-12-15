// ═══════════════════════════════════════════════
// MENU — the START menu / Travel Journal overlay.
//  1. STICKERDEX (+ wildlife FIELD GUIDE)
//  2. MAP & FLY — real-world Mercator map (WORLD /
//     CANADA / EUROPE & MOROCCO), arc filters, duelist
//     & lock pins, great-circle flight distances
//  3. QUESTS (main campaign arcs + adaptive battle
//     loadout, overworld quests, travel chronicles)
//  4. POSTCARDS (Sony A7III photo album)
//  5. TRAINER CARD (badge case, battle style, titles, live HP/STA, usable bag,
//     equipment, stats, skills, feats, weather, save)
// ═══════════════════════════════════════════════

import { el, clear, ico, bidiTitle } from './dom.js';
import { REGIONS, REGION_LABEL, stickerMemory, plannedTag } from '../game/stickers.js';
import { fetchWeather, paintWeather } from './weather.js';
import { buildLoadout } from '../game/combat.js';
import { DEX_STOLEN_TEXT } from '../../data/story/systems.js';
import { JOURNAL_TEXT as JT, GREAT_SIGHT_PAGES, REGION_NAMES, POSTGAME_STORY_TEXT, ACHIEVEMENT_ICONS } from '../../data/story/postgame.js';
import { withGameAchievements } from '../game/journal.js';
import { NOTES_TEXT as NT } from '../../data/story/curiosity.js';
import { KIT_TEXT as KT } from '../../data/story/kit.js';

const TABS = [
  { id: 'dex', label: 'FRIDGE', short: 'FRIDGE', icon: '★' },
  { id: 'map', label: 'MAP & FLY', short: 'MAP', icon: '✈' },
  { id: 'quests', label: 'QUESTS', short: 'QUESTS', icon: '❖' },
  { id: 'photos', label: 'POSTCARDS', short: 'PHOTOS', icon: '📷' },
  { id: 'notes', label: 'NOTES', short: 'NOTES', icon: '✎' },
  { id: 'trainer', label: 'TRAVEL CARD', short: 'CARD', icon: '☺' },
];

const norm = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z]/g, '');

/** "1 step" / "2 steps" — counts get locale separators. */
export function plural(n, one, many = `${one}s`) {
  return `${Number(n).toLocaleString()} ${n === 1 ? one : many}`;
}

/** The fly point closest to (x, y) — where the map opens. */
export function nearestFly(flyPoints, x, y) {
  let best = flyPoints[0], bestD = Infinity;
  for (const f of flyPoints) {
    const d = (f.x - x) ** 2 + (f.y - y) ** 2;
    if (d < bestD) { bestD = d; best = f; }
  }
  return best;
}

const DOUBLE_TAP_MS = 450;

function compass(dx, dy) {
  const ang = Math.atan2(dy, dx) * 180 / Math.PI;
  const dirs = ['EAST', 'SOUTH-EAST', 'SOUTH', 'SOUTH-WEST', 'WEST', 'NORTH-WEST', 'NORTH', 'NORTH-EAST'];
  return dirs[((Math.round(ang / 45) % 8) + 8) % 8];
}

// ── Defensive readers: game state grows new systems over time, so the
//    menu degrades gracefully if a field isn't there yet. ──
function photosOf(state) {
  const p = state.photos ?? state.data?.photos;
  return Array.isArray(p) ? p : [];
}

function snappedSet(state, photos) {
  const s = state.snappedPhotosSet;
  if (s instanceof Set) return s;
  return new Set(photos.map((p) => p.spotId).filter(Boolean));
}

/** Normalises whatever `state.sighting(id)` returns into flags. */
function sightingOf(state, id) {
  const s = state.sighting?.(id);
  if (!s || s.seen === false) return null;
  if (s === true) return { photo: false, snack: false, wave: false, count: 1 };
  const acts = [].concat(s.actions || s.choices || []);
  const has = (k) => acts.includes(k) || !!s[k];
  return {
    photo: has('photo') || !!s.photographed,
    snack: has('snack') || !!s.befriended || !!s.fed,
    wave: has('wave') || !!s.waved,
    count: Number(s.count || s.times) || 1,
  };
}

// ── The Achilles / 2027 story arc (state.injuryStage: none → boot → recovered) ──
const tripYear = (state) => (state.tripYear === '2027' ? '2027' : '2026');
const isRebooked = (state) => !!state.isStepDone?.('the_comeback', 'rebook_2027');
/** Planned (cyan) stickers stay locked from the duel until the 2027 rebooking. */
const plannedLocked = (state) => !!state.injuryStage && state.injuryStage !== 'none' && (!!state.isInjured || !isRebooked(state));
/** Side quests the player may see (The Comeback hides until the duel). */
const visibleQuests = (state, list) => list.filter((q) => !state.isQuestHidden?.(q.id));

const titleName = (t) => (typeof t === 'string' ? t : t?.name || t?.title || '');

function questStepsDone(state, q) {
  return q.steps.filter((st) => !!state.isStepDone?.(q.id, st.id)).length;
}

function questCleared(state, q) {
  const v = state.isQuestDone?.(q.id);
  if (typeof v === 'boolean') return v;
  return q.steps.length > 0 && questStepsDone(state, q) === q.steps.length;
}

// ═══ Real-world geography (Map & Fly) ═══
const RAD = Math.PI / 180;

/** Great-circle distance in km between two [lon, lat] points (rounded). */
export function haversineKm([lon1, lat1], [lon2, lat2]) {
  const dLat = (lat2 - lat1) * RAD, dLon = (lon2 - lon1) * RAD;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * RAD) * Math.cos(lat2 * RAD) * Math.sin(dLon / 2) ** 2;
  return Math.round(2 * 6371 * Math.asin(Math.min(1, Math.sqrt(a))));
}

// Three Mercator viewports. `w` is the canvas resolution (chunky pixels,
// upscaled with image-rendering: pixelated); the height follows the projection.
const GEO_VIEWS = [
  { key: 'world', label: 'WORLD', lon: [-138, 26], lat: [24, 64], w: 360, grid: 10, sep: 5, shift: 4, compact: true },
  { key: 'canada', label: 'CANADA', lon: [-132, -56], lat: [40, 56], w: 336, grid: 5, sep: 8, shift: 6 },
  { key: 'europe', label: 'EUROPE & MOROCCO', lon: [-14, 20], lat: [31, 56], w: 272, grid: 5, sep: 7, shift: 6, maxW: '540px' },
];
const mercY = (lat) => Math.log(Math.tan(Math.PI / 4 + (lat * RAD) / 2));
const invMercY = (y) => Math.atan(Math.sinh(y)) / RAD;

function viewGeom(v) {
  const [lon0, lon1] = v.lon, [lat0, lat1] = v.lat;
  const yTop = mercY(lat1), yBot = mercY(lat0);
  const W = v.w, H = Math.round((W * (yTop - yBot)) / ((lon1 - lon0) * RAD));
  return {
    W, H,
    project: ([lon, lat]) => ({ x: ((lon - lon0) / (lon1 - lon0)) * W, y: ((yTop - mercY(lat)) / (yTop - yBot)) * H }),
    latAt: (py) => invMercY(yTop - (py / H) * (yTop - yBot)),
    inside: ([lon, lat], pad = 0) => lon >= lon0 - pad && lon <= lon1 + pad && lat >= lat0 - pad && lat <= lat1 + pad,
  };
}

const currentTheme = () => (typeof document !== 'undefined' && document.documentElement.getAttribute('data-theme') === 'day' ? 'day' : 'night');

const GEO_PALETTE = {
  night: {
    deep: '#0d2550', mid: '#143a74', shallow: '#21579e', shore: '#3d80c4', grid: '#2a5a96', gridDeep: '#1a3a6c',
    coast: '#10141e', land: '#4e8f44', landAlt: '#447f3c', north: '#6a8e6c', northAlt: '#5e8062',
    forest: '#2b663a', forestAlt: '#21522e', jungle: '#2a7438', jungleAlt: '#1f5e2c',
    desert: '#d4b06a', desertAlt: '#c09a54', savanna: '#b4a85a', savannaAlt: '#9e944c',
    tundra: '#bcc8cc', tundraAlt: '#a6b4ba', mountain: '#856a52', mountainAlt: '#a88a6e', peak: '#e8ecf4',
  },
  day: {
    deep: '#4a8cd0', mid: '#62a2dc', shallow: '#86bee8', shore: '#a8d6f2', grid: '#9ac8ec', gridDeep: '#6aa8de',
    coast: '#2a3440', land: '#84c46a', landAlt: '#76b45e', north: '#9ec09a', northAlt: '#90b28c',
    forest: '#4a945a', forestAlt: '#3e824c', jungle: '#46a056', jungleAlt: '#3a8a48',
    desert: '#ecd08e', desertAlt: '#dcbc76', savanna: '#d0c47a', savannaAlt: '#bcb06a',
    tundra: '#dfe8ea', tundraAlt: '#ccd8dc', mountain: '#a6866a', mountainAlt: '#c4a486', peak: '#ffffff',
  },
};
const BIOMES = ['savanna', 'desert', 'jungle', 'forest', 'tundra', 'mountain']; // later = drawn on top

const hexRgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const pxHash = (x, y) => {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

const geoCache = new Map();

/**
 * Retro-cartography canvas for one viewport: dithered ocean depth bands and a
 * lat/lon graticule, land from config.continents (minus config.lakes), biome shading from
 * config.terrain, crisp dark coastlines. Cached per (view, theme).
 */
function renderGeoCanvas(config, view, theme = currentTheme()) {
  const key = `${view.key}:${theme}`;
  const hit = geoCache.get(key);
  if (hit) return hit;
  const g = viewGeom(view);
  const { W, H } = g;
  const N = W * H;
  const scratch = document.createElement('canvas');
  scratch.width = W; scratch.height = H;
  const sctx = scratch.getContext('2d', { willReadFrequently: true });

  // Rasterise polygons into a hard-edged 0/1 mask (antialiasing thresholded away)
  // (`holes` — lakes — are cut back out of the filled polygons)
  const rasterize = (polys, holes = []) => {
    sctx.clearRect(0, 0, W, H);
    sctx.fillStyle = '#fff';
    const fillAll = (list) => {
      for (const poly of list) {
        if (!Array.isArray(poly) || poly.length < 3) continue;
        sctx.beginPath();
        poly.forEach((pt, i) => { const { x, y } = g.project(pt); if (i) sctx.lineTo(x, y); else sctx.moveTo(x, y); });
        sctx.closePath();
        sctx.fill();
      }
    };
    fillAll(polys);
    if (holes.length) {
      sctx.globalCompositeOperation = 'destination-out';
      fillAll(holes);
      sctx.globalCompositeOperation = 'source-over';
    }
    const d = sctx.getImageData(0, 0, W, H).data;
    const m = new Uint8Array(N);
    for (let i = 0; i < N; i++) m[i] = d[i * 4 + 3] >= 128 ? 1 : 0;
    return m;
  };

  const land = rasterize(config.continents || [], config.lakes || []);
  const biome = new Uint8Array(N);
  BIOMES.forEach((type, bi) => {
    const polys = (config.terrain || []).filter((z) => z.type === type).map((z) => z.poly);
    if (!polys.length) return;
    const m = rasterize(polys);
    for (let i = 0; i < N; i++) if (m[i] && land[i]) biome[i] = bi + 1;
  });

  // Distance (in pixels, capped) from each water pixel to the nearest land
  const CAP = 14;
  const dist = new Uint8Array(N).fill(CAP);
  const queue = new Int32Array(N);
  let qh = 0, qt = 0;
  for (let i = 0; i < N; i++) if (land[i]) { dist[i] = 0; queue[qt++] = i; }
  // 4-neighbour BFS, no per-pixel allocation
  const relax = (j, nd) => { if (dist[j] > nd) { dist[j] = nd; queue[qt++] = j; } };
  while (qh < qt) {
    const i = queue[qh++], x = i % W, nd = dist[i] + 1;
    if (nd >= CAP) continue;
    if (x > 0) relax(i - 1, nd);
    if (x < W - 1) relax(i + 1, nd);
    if (i >= W) relax(i - W, nd);
    if (i + W < N) relax(i + W, nd);
  }

  const pal = Object.fromEntries(Object.entries(GEO_PALETTE[theme] || GEO_PALETTE.night).map(([k, v]) => [k, hexRgb(v)]));
  // Graticule lines (every `grid` degrees) — ocean only, dotted
  const gridX = new Set(), gridY = new Set();
  for (let lon = Math.ceil(view.lon[0] / view.grid) * view.grid; lon <= view.lon[1]; lon += view.grid) gridX.add(Math.round(g.project([lon, 0]).x));
  for (let lat = Math.ceil(view.lat[0] / view.grid) * view.grid; lat <= view.lat[1]; lat += view.grid) gridY.add(Math.round(g.project([0, lat]).y));
  const rowLat = Array.from({ length: H }, (_, y) => g.latAt(y + 0.5));

  const img = sctx.createImageData(W, H);
  const out = img.data;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const h = pxHash(x, y);
      const chk = (x + y) & 1;
      let col;
      if (land[i]) {
        const coast = (x > 0 && !land[i - 1]) || (x < W - 1 && !land[i + 1]) || (y > 0 && !land[i - W]) || (y < H - 1 && !land[i + W]);
        if (coast) col = pal.coast;
        else {
          const b = BIOMES[biome[i] - 1];
          if (b === 'mountain') col = h > 0.9 && rowLat[y] > 42 ? pal.peak : h > 0.55 ? pal.mountainAlt : pal.mountain;
          else if (b) col = h < 0.22 ? pal[`${b}Alt`] : pal[b];
          else if (rowLat[y] > 57) col = h < 0.22 ? pal.northAlt : pal.north;
          else col = h < 0.18 ? pal.landAlt : pal.land;
        }
      } else {
        const d = dist[i];
        // Depth bands with a checkerboard dither on each band edge
        col = d <= 1 ? pal.shore
          : d === 2 ? (chk ? pal.shore : pal.shallow)
            : d <= 4 ? pal.shallow
              : d === 5 ? (chk ? pal.shallow : pal.mid)
                : d <= 9 ? pal.mid
                  : d === 10 ? (chk ? pal.mid : pal.deep)
                    : pal.deep;
        if ((gridX.has(x) || gridY.has(y)) && chk && d > 1) col = d >= 10 ? pal.gridDeep : pal.grid;
      }
      const o = i * 4;
      out[o] = col[0]; out[o + 1] = col[1]; out[o + 2] = col[2]; out[o + 3] = 255;
    }
  }
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  c.getContext('2d').putImageData(img, 0, 0);
  geoCache.set(key, c);
  return c;
}

/** Nudge overlapping pins apart (in canvas px), never more than `maxShift` from the truth. */
function declutter(items, minSep, maxShift) {
  for (let iter = 0; iter < 20; iter++) {
    let moved = false;
    for (let i = 0; i < items.length; i++) {
      for (let j = i + 1; j < items.length; j++) {
        const a = items[i], b = items[j];
        let dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
        if (d >= minSep) continue;
        if (d < 1e-3) { dx = Math.cos(j * 2.4); dy = Math.sin(j * 2.4); d = 1; }
        const push = (minSep - d) / 2;
        a.x -= (dx / d) * push; a.y -= (dy / d) * push;
        b.x += (dx / d) * push; b.y += (dy / d) * push;
        moved = true;
      }
    }
    for (const it of items) {
      const ox = it.x - it.x0, oy = it.y - it.y0, o = Math.hypot(ox, oy);
      if (o > maxShift) { it.x = it.x0 + (ox / o) * maxShift; it.y = it.y0 + (oy / o) * maxShift; }
    }
    if (!moved) break;
  }
  return items;
}

// ═══ Main campaign readers (state grows these in Wave 2A — degrade gracefully) ═══
const isAct = (arc) => !!arc.lockedUntilAllThree || arc.id === 'grand';
const arcLabel = (arc) => `${isAct(arc) ? 'ACT' : 'ARC'} ${arc.num}`;
const arcClass = (arc) => (isAct(arc) ? 'arc-continental' : `arc-${arc.id}`);
const badgeParts = (arc) => {
  const [emoji, ...rest] = String(arc.badge || '★ Badge').split(' ');
  return { emoji, name: rest.join(' ') || arc.name };
};
const typeClass = (type) => `t-${String(type).toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;

function defeatedOf(state) {
  const s = state.defeatedDuelistsSet;
  if (s instanceof Set) return s;
  return new Set([].concat(state.defeatedDuelists || state.data?.defeatedDuelists || []));
}
function hasBeaten(state, id) {
  if (!id) return false;
  const v = state.hasDefeated?.(id);
  return typeof v === 'boolean' ? v : defeatedOf(state).has(id);
}
function arcOrderOf(state) {
  const o = state.arcOrder ?? state.data?.arcOrder;
  return Array.isArray(o) ? o : [];
}
function activeArcOf(state) {
  return state.activeArc ?? state.data?.activeArc ?? null;
}

/** Progress of one arc: prefers state.arcProgress(), fills any gap itself. */
function arcProg(state, arc) {
  const fs = state.arcProgress?.(arc.id) || {};
  const ids = arc.stickers || [];
  const order = arcOrderOf(state);
  const have = ids.filter((id) => state.has?.(id)).length;
  const bossDefeated = typeof fs.bossDefeated === 'boolean' ? fs.bossDefeated : hasBeaten(state, arc.bossId);
  const midBossDefeated = typeof fs.midBossDefeated === 'boolean' ? fs.midBossDefeated : hasBeaten(state, arc.midBossId);
  const viaFn = state.isArcCleared?.(arc.id);
  const cleared = typeof fs.cleared === 'boolean' ? fs.cleared
    : typeof viaFn === 'boolean' ? viaFn
      : order.includes(arc.id) || (have === ids.length && ids.length > 0 && (!arc.bossId || bossDefeated));
  const idx = order.indexOf(arc.id);
  const orderIndex = idx >= 0 ? idx : Number.isInteger(fs.orderIndex) && fs.orderIndex >= 0 ? fs.orderIndex : -1;
  return {
    stickersHave: Number.isFinite(fs.stickersHave) ? fs.stickersHave : have,
    stickersTotal: Number.isFinite(fs.stickersTotal) ? fs.stickersTotal : ids.length,
    bossDefeated, midBossDefeated, cleared, orderIndex,
  };
}

function act4Open(state, config) {
  if (typeof state.act4Unlocked === 'boolean') return state.act4Unlocked;
  const main = (config.arcs || []).filter((a) => !isAct(a));
  return main.length > 0 && main.every((a) => arcProg(state, a).cleared);
}

// `terrain` (the overworld thumbnail) is still accepted for older callers.
// `canFly(flyPoint)` → true, or a short reason string when Fly can't go
// there yet (no Fly ability / town not walked into).
// `journal` (main.js, story mode): what the story-mode Quests tab, Trainer
// card, Stickerdex count and map read (js/game/journal.js). Without it, or
// while journal.active() is false, the menu is the pre-story one.
export function createMenu({ root, config, stickers, state, world, terrain, audio, portrait, getPlayer, onFly, onSave, onReset, onPreview, onUseItem, onViewPhoto, onTrackQuest, onSelectArc, canFly = () => true, journal = null }) {
  const storyOn = () => !!journal?.active?.();
  root.hidden = true;
  let tab = 'dex';
  let filter = 'ALL';
  let peek = false;
  let dexView = 'stickers'; // 'stickers' | 'guide'
  let selectedWild = null;
  let selected = stickers[0]?.id;
  let selectedFly = 'ottawa';
  let lastFocus = null;
  let lastPick = { id: null, at: 0 }; // double-click / double-tap to fly
  let mapObserver = null;
  let mapView = null; // 'world' | 'canada' | 'europe' — null: follow the selection
  let mapArc = 'ALL'; // arc highlight filter on the map

  const tooltip = el('div', { class: 'tip', role: 'tooltip', hidden: true },
    el('div', { class: 'tip-name' }), el('div', { class: 'tip-type' }), el('div', { class: 'tip-desc' }));

  const tabBtns = TABS.map((t, i) => el('button', {
    class: 'menu-tab', role: 'tab', type: 'button', id: `tab-${t.id}`,
    'aria-controls': 'menu-body', 'aria-label': `${t.label} (${i + 1})`, dataset: { tab: t.id },
    onclick: () => select(t.id),
    onkeydown: (e) => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault();
        const n = TABS[(i + (e.key === 'ArrowRight' ? 1 : TABS.length - 1)) % TABS.length];
        select(n.id);
        root.querySelector(`[data-tab="${n.id}"]`)?.focus();
      }
    },
  }, el('span', { class: 'menu-tab-ico', 'aria-hidden': 'true', text: t.icon }),
  el('span', { class: 'menu-tab-lbl', 'aria-hidden': 'true', text: t.label }),
  el('span', { class: 'menu-tab-short', 'aria-hidden': 'true', text: t.short })));

  const body = el('section', { class: 'menu-body', id: 'menu-body', role: 'tabpanel', tabindex: '-1' });
  const closeBtn = el('button', { class: 'menu-close', type: 'button', 'aria-label': 'Close menu', text: '✕', onclick: () => close() });
  const panel = el('div', { class: 'menu-panel', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Start menu' },
    el('header', { class: 'menu-head' },
      el('div', { class: 'menu-title' }, el('span', { class: 'px', text: 'START' }), bidiTitle(config.site.title, 'menu-sub')),
      closeBtn),
    el('nav', { class: 'menu-tabs', role: 'tablist', 'aria-label': 'Journal sections' }, tabBtns),
    body,
  );
  root.append(panel, tooltip);
  root.addEventListener('pointerdown', (e) => { if (e.target === root) close(); });

  // ── Tooltips (equipment & inventory) ──
  function bindTip(node, name, type, desc) {
    node.setAttribute('aria-label', `${name} — ${type}. ${desc}`);
    const show = () => {
      tooltip.children[0].textContent = name;
      tooltip.children[1].textContent = type;
      tooltip.children[2].textContent = desc;
      tooltip.hidden = false;
      const r = node.getBoundingClientRect();
      const tw = tooltip.offsetWidth, th = tooltip.offsetHeight;
      let x = r.left + r.width / 2 - tw / 2, y = r.top - th - 8;
      if (y < 8) y = r.bottom + 8;
      x = Math.max(8, Math.min(window.innerWidth - tw - 8, x));
      tooltip.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
    };
    const hide = () => { tooltip.hidden = true; };
    node.addEventListener('pointerenter', show);
    node.addEventListener('pointerleave', hide);
    node.addEventListener('focus', show);
    node.addEventListener('blur', hide);
  }

  /**
   * Switch tabs. Entering the map (or opening the menu on it) centres the
   * selection on the fly point nearest Youssef, unless `fly` picks one.
   */
  function select(id, { fly, entering = false } = {}) {
    if (id === 'map' && (fly || tab !== 'map' || entering)) {
      const p = getPlayer();
      selectedFly = fly || nearestFly(world.flyPoints, p.x, p.y)?.id || selectedFly;
      syncViewTo(selectedFly);
    }
    if (tab !== id) audio.play('cursor');
    tab = id;
    tooltip.hidden = true;
    tabBtns.forEach((b) => {
      const on = b.dataset.tab === id;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
      b.tabIndex = on ? 0 : -1;
    });
    body.setAttribute('aria-labelledby', `tab-${id}`);
    render();
  }

  function render() {
    mapObserver?.disconnect();
    mapObserver = null;
    clear(body);
    body.scrollTop = 0;
    if (tab === 'dex') { if (dexView === 'guide') renderGuide(); else renderDex(); }
    else if (tab === 'map') renderMap();
    else if (tab === 'quests') renderQuests();
    else if (tab === 'photos') renderPhotos();
    else if (tab === 'notes') renderNotes();
    else renderTrainer();
  }

  /** Re-render in place (keeps the scroll position) after a live change. */
  function rerender() {
    if (root.hidden) return;
    const scroll = body.scrollTop;
    render();
    body.scrollTop = scroll;
  }

  // STICKERS | FIELD GUIDE sub-toggle, top-right of the Stickerdex
  function dexSwitch() {
    const wild = config.wildlife || [];
    const seen = wild.filter((w) => sightingOf(state, w.id)).length;
    const btn = (id, text) => el('button', {
      type: 'button', class: `seg-btn px${dexView === id ? ' is-active' : ''}`,
      'aria-pressed': dexView === id ? 'true' : 'false', text,
      onclick: () => { if (dexView !== id) { dexView = id; audio.play('cursor'); render(); } },
    });
    return el('div', { class: 'dex-switch seg', role: 'group', 'aria-label': 'Fridge and Field Guide' },
      btn('stickers', 'STICKERS'), btn('guide', `FIELD GUIDE (${seen}/${wild.length})`));
  }

  // ═══ 1. STICKERDEX ═══
  function renderDex() {
    const visited = state.statusProgress('visited'), planned = state.statusProgress('planned');
    const yr = tripYear(state);
    const filters = el('div', { class: 'dex-filters', role: 'group', 'aria-label': 'Filter by region' },
      ['ALL', ...REGIONS].map((r) => el('button', {
        type: 'button', class: `chip${filter === r ? ' is-active' : ''}`, 'aria-pressed': filter === r ? 'true' : 'false',
        text: r === 'ALL' ? 'ALL' : r === 'AFRICA' ? 'AFRICA' : r,
        onclick: () => { filter = r; audio.play('cursor'); render(); },
      })));
    const peekBtn = el('button', {
      type: 'button', class: `chip peek${peek ? ' is-active' : ''}`, 'aria-pressed': peek ? 'true' : 'false',
      title: 'Reveal every sticker artwork without collecting it',
      text: peek ? '◉ PEEK ALL: ON' : '○ PEEK ALL',
      onclick: () => { peek = !peek; audio.play('cursor'); render(); },
    });
    const summary = el('div', { class: 'dex-summary' },
      el('span', { class: 'dex-count px' }, ico('★'), ` ${state.collectedCount}/${state.total}`),
      el('span', { class: 'gold', text: `Visited ${visited.have}/${visited.total}` }),
      el('span', { class: 'cyan', text: `${yr === '2027' ? 'Planned 2027' : 'Upcoming 2026'} ${planned.have}/${planned.total}` }),
      el('span', { class: 'muted', text: REGIONS.map((r) => { const p = state.regionProgress(r); return `${REGION_LABEL[r]} ${p.have}/${p.total}`; }).join(' · ') }),
    );
    const list = stickers.filter((s) => filter === 'ALL' || s.region === filter);
    if (!list.some((s) => s.id === selected)) selected = list[0]?.id;
    const grid = el('div', { class: 'dex-grid' }, list.map((s) => {
      const got = state.has(s.id);
      const show = got || peek;
      return el('button', {
        type: 'button',
        class: `dex-card${got ? ' is-got' : ''}${show ? '' : ' is-locked'}${selected === s.id ? ' is-sel' : ''} ${s.status}`,
        'aria-label': show ? `${s.city}${got ? '' : ' (not collected yet)'}` : `Unknown sticker #${s.order + 1}`,
        onclick: () => { selected = s.id; audio.play('cursor'); render(); },
      },
      el('span', { class: 'dex-no', text: `#${String(s.order + 1).padStart(2, '0')}` }),
      el('span', { class: 'dex-art' }, el('img', { src: `assets/${s.image}`, alt: '', loading: 'lazy', decoding: 'async', class: 'dex-img' })),
      el('span', { class: 'dex-name', text: show ? s.city.toUpperCase() : '???' }),
      el('span', { class: `dex-dot ${s.status === 'planned' ? 'cyan' : 'gold'}`, 'aria-hidden': 'true' }));
    }));
    body.append(el('div', { class: 'dex-switch-row' }, dexSwitch()),
      el('div', { class: 'dex-top' }, summary, el('div', { class: 'dex-tools' }, filters, peekBtn)),
      el('div', { class: 'dex-layout' }, grid, renderDexDetail(stickers.find((s) => s.id === selected))));
  }

  // ═══ 1b. FIELD GUIDE — wildlife sightings ═══
  function renderGuide() {
    const wild = config.wildlife || [];
    const logs = new Map(wild.map((w) => [w.id, sightingOf(state, w.id)]));
    const seen = wild.filter((w) => logs.get(w.id));
    const shot = seen.filter((w) => logs.get(w.id).photo).length;
    const friends = seen.filter((w) => logs.get(w.id).snack).length;
    if (!wild.some((w) => w.id === selectedWild)) selectedWild = (seen[0] || wild[0])?.id;

    const regions = [...new Set(wild.map((w) => w.region))];
    let no = 0;
    const sights = storyOn() ? journal.sights() : [];
    const sightSel = sights.find((g) => `sight:${g.id}` === selectedWild) || null;
    const sightGroup = sights.length ? el('section', { class: 'guide-group' },
      el('h4', { class: 'guide-region px' }, el('span', { class: 'gold', text: JT.sightsHead }), el('span', { class: 'muted', text: ` ${sights.filter((g) => g.seen).length}/${sights.length} · ${JT.sightsSub}` })),
      el('div', { class: 'guide-grid' }, sights.map((g) => el('button', {
        type: 'button',
        class: `guide-card is-gold${g.seen ? ' is-seen' : ' is-locked'}${selectedWild === `sight:${g.id}` ? ' is-sel' : ''}`,
        'aria-label': g.seen ? `${g.name}, a Great Sight` : `Unseen Great Sight, ${g.where}`,
        onclick: () => { selectedWild = `sight:${g.id}`; audio.play('cursor'); rerender(); },
      },
      el('span', { class: 'dex-no gold', text: '★' }),
      el('span', { class: 'guide-emo', 'aria-hidden': 'true', text: g.icon }),
      el('span', { class: 'dex-name', text: g.seen ? g.name : '???' }))))) : null;
    const groups = el('div', { class: 'guide-groups' }, sightGroup, regions.map((r) => {
      const list = wild.filter((w) => w.region === r);
      const have = list.filter((w) => logs.get(w.id)).length;
      return el('section', { class: 'guide-group' },
        el('h4', { class: 'guide-region px' }, el('span', { text: r }), el('span', { class: have === list.length ? 'green' : 'muted', text: ` ${have}/${list.length}` })),
        el('div', { class: 'guide-grid' }, list.map((w) => {
          const log = logs.get(w.id);
          const n = ++no;
          return el('button', {
            type: 'button',
            class: `guide-card${log ? ' is-seen' : ' is-locked'}${selectedWild === w.id ? ' is-sel' : ''}`,
            'aria-label': log ? `${w.name}${log.photo ? ', photographed' : ''}${log.snack ? ', befriended' : ''}` : `Unknown creature #${n} in ${r}`,
            onclick: () => { selectedWild = w.id; audio.play('cursor'); rerender(); },
          },
          el('span', { class: 'dex-no', text: `#${String(n).padStart(2, '0')}` }),
          el('span', { class: 'guide-emo', 'aria-hidden': 'true', text: w.emoji }),
          el('span', { class: 'dex-name', text: log ? w.name : '???' }),
          log ? el('span', { class: 'guide-marks', 'aria-hidden': 'true' },
            log.photo ? el('span', { class: 'gm photo', title: 'Photographed', text: '📷' }) : null,
            log.snack ? el('span', { class: 'gm snack', title: 'Befriended', text: '♥' }) : null) : null);
        })));
    }));

    const w = wild.find((x) => x.id === selectedWild);
    const log = w ? logs.get(w.id) : null;
    const detail = sightSel ? el('aside', { class: `dex-detail guide-detail is-gold${sightSel.seen ? '' : ' is-locked'}`, 'aria-live': 'polite' },
      el('div', { class: 'guide-detail-art' }, el('span', { class: 'guide-big', 'aria-hidden': 'true', text: sightSel.icon })),
      el('div', { class: 'dex-detail-head' },
        el('h3', { class: 'px', text: sightSel.seen ? sightSel.name : '???' }),
        el('span', { class: `tag ${sightSel.seen ? 'gold' : 'cyan'}`, text: sightSel.seen ? `★ ${JT.sightsHead.replace(/S$/, '')}` : JT.sightsSub.toUpperCase() })),
      el('div', { class: 'muted', text: sightSel.where }),
      el('p', { class: 'dex-memory', text: sightSel.seen ? String(POSTGAME_STORY_TEXT.sights[sightSel.id] || '').replace(/^NARRATOR: /, '') : `CLUE: ${sightSel.clue}` }))
      : !w ? el('div') : el('aside', { class: `dex-detail guide-detail${log ? '' : ' is-locked'}`, 'aria-live': 'polite' },
      el('div', { class: 'guide-detail-art' }, el('span', { class: 'guide-big', 'aria-hidden': 'true', text: w.emoji })),
      el('div', { class: 'dex-detail-head' },
        el('h3', { class: 'px', text: log ? w.name : '???' }),
        el('span', { class: `tag ${log ? 'gold' : 'cyan'}`, text: log ? '★ SEEN' : 'UNSEEN' })),
      el('div', { class: 'muted', text: w.region }),
      log ? el('p', { class: 'dex-memory', text: w.intro })
        : el('p', { class: 'dex-memory', text: `CLUE: Walk through the tall grass of ${w.region} to meet it.` }),
      log ? el('div', { class: 'guide-badges' },
        el('span', { class: `gb${log.photo ? ' on' : ''}`, text: log.photo ? '📷 Photographed' : '📷 Not photographed' }),
        el('span', { class: `gb${log.snack ? ' on' : ''}`, text: log.snack ? '♥ Befriended' : '♥ Not befriended' }),
        log.count > 1 ? el('span', { class: 'gb on', text: `👀 Seen ${log.count}×` }) : null) : null,
      log?.photo && w.photoLine ? el('p', { class: 'guide-line' }, el('span', { class: 'gold', text: '📷 ' }), w.photoLine) : null,
      log?.snack && w.snackLine ? el('p', { class: 'guide-line' }, el('span', { class: 'gold', text: '🥨 ' }), w.snackLine) : null,
      log?.wave && w.waveLine ? el('p', { class: 'guide-line' }, el('span', { class: 'gold', text: '👋 ' }), w.waveLine) : null,
    );

    body.append(el('div', { class: 'dex-switch-row' }, dexSwitch()),
      el('div', { class: 'dex-top' },
        el('div', { class: 'dex-summary' },
          el('span', { class: 'dex-count px', text: `🐾 ${seen.length}/${wild.length}` }),
          el('span', { class: 'gold', text: `📷 Photographed ${shot}` }),
          el('span', { class: 'cyan', text: `♥ Befriended ${friends}` }),
          el('span', { class: 'muted', text: 'Rustle through tall grass to meet regional wildlife.' }))),
      el('div', { class: 'dex-layout' }, groups, detail));
  }

  function renderDexDetail(s) {
    if (!s) return el('div');
    const got = state.has(s.id);
    const show = got || peek;
    const p = getPlayer();
    const dx = s.x - p.x, dy = s.y - p.y;
    const dist = Math.abs(dx) + Math.abs(dy);
    const planned = s.status === 'planned';
    const yr = tripYear(state);
    const rebooked = isRebooked(state);
    const memory = stickerMemory(s, { tripYear: yr, rebooked });
    const locked = planned && !got && plannedLocked(state);
    return el('aside', { class: `dex-detail ${show ? '' : 'is-locked'}`, 'aria-live': 'polite' },
      el('div', { class: 'dex-detail-art' }, el('img', { src: `assets/${s.image}`, alt: show ? `${s.city} pixel-art sticker` : 'Sticker silhouette', class: 'dex-detail-img' })),
      el('div', { class: 'dex-detail-head' },
        el('h3', { class: 'px', text: show ? s.city.toUpperCase() : '???' }),
        el('span', { class: `tag ${planned ? 'cyan' : 'gold'}`, text: planned ? plannedTag(yr, rebooked) : 'VISITED' })),
      el('div', { class: 'muted', text: show ? `${s.country} · ${REGION_LABEL[s.region]} · ${s.area}` : `${REGION_LABEL[s.region]} · ${s.area}` }),
      show && s.quest ? el('div', { class: 'dex-quest', text: `☞ ${s.quest}` }) : null,
      show ? el('p', { class: 'dex-memory', text: memory }) : el('p', { class: 'dex-memory', text: `CLUE: ${s.clue}` }),
      got ? el('div', { class: 'gold small', text: '★ On the fridge' })
        : state.isStolen?.(s.id) ? el('div', { class: 'small hint', text: DEX_STOLEN_TEXT })
        : locked ? el('div', { class: 'small hint', text: '🔒 Complete rehab & rebook for 2027 to collect this sticker' })
        : el('div', { class: 'small hint', text: dist === 0 ? 'It\'s right here!' : `Not collected yet · head ${compass(dx, dy)} · ~${plural(dist, 'tile')}` }),
      el('div', { class: 'dex-actions' },
        got ? el('button', { type: 'button', class: 'btn', onclick: () => flyTo(s.id) }, ico('✈'), ' FLY HERE') : null,
        !got && world.flyPoints.some((f) => f.id === s.id)
          ? el('button', { type: 'button', class: 'btn', onclick: () => showOnMap(s.id) }, ico('◉'), ' SHOW ON MAP') : null,
        show ? el('button', { type: 'button', class: 'btn ghost', text: 'VIEW CARD', onclick: () => onPreview(s) }) : null),
    );
  }

  function showOnMap(id) {
    select('map', { fly: id });
    root.querySelector('[data-tab="map"]')?.focus({ preventScroll: true });
  }

  function flyTo(id) {
    const fp = world.flyPoints.find((f) => f.id === id);
    if (!fp) return;
    close(false);
    onFly(fp);
  }

  // ═══ 2. WORLD MAP & FLY ═══
  // Pick a fly point; picking the same one twice in quick succession flies there.
  function pickFly(fp, focusSel) {
    const now = performance.now();
    if (lastPick.id === fp.id && now - lastPick.at < DOUBLE_TAP_MS) {
      lastPick = { id: null, at: 0 };
      close(false);
      onFly(fp);
      return;
    }
    lastPick = { id: fp.id, at: now };
    if (selectedFly !== fp.id) { selectedFly = fp.id; audio.play('cursor'); }
    const scroll = body.scrollTop;
    render();
    body.scrollTop = scroll;
    root.querySelector(focusSel)?.focus({ preventScroll: true });
  }

  // ── Real-world geography lookups ──
  const cityByName = new Map((config.cities || []).map((c) => [norm(c.name), c]));
  const flyByKey = new Map();
  for (const f of world.flyPoints) { flyByKey.set(norm(f.id), f); flyByKey.set(norm(f.name), f); }
  /** [lon, lat] for a fly point id (or a config.cities name). */
  function geoOf(idOrName) {
    const f = world.flyPoints.find((x) => x.id === idOrName) || flyByKey.get(norm(idOrName));
    const g = f && config.flyGeo?.[f.id];
    if (g) return g;
    const c = cityByName.get(norm(f?.name || idOrName));
    return c ? [c.lon, c.lat] : null;
  }
  const viewByKey = (k) => GEO_VIEWS.find((v) => v.key === k) || GEO_VIEWS[0];
  /** CANADA for anything west of mid-Atlantic, else EUROPE & MOROCCO. */
  function regionViewFor(id) {
    const g = geoOf(id);
    return g && g[0] < -40 ? 'canada' : 'europe';
  }
  function syncViewTo(id) {
    const g = geoOf(id);
    if (!mapView || (g && !viewGeom(viewByKey(mapView)).inside(g))) mapView = regionViewFor(id);
  }

  // Which campaign arc each fly point / city belongs to: arc stickers, start
  // towns and duelist towns first, then the nearest assigned town (≤ 800 km).
  // Ottawa is home base — every arc's hub, so it belongs to none.
  const duelistCity = new Map((world.duelists || []).map((d) => [d.id, nearestFly(world.flyPoints, d.x, d.y)]));
  const arcOfFly = new Map();
  for (const a of config.arcs || []) {
    for (const id of [...(a.stickers || []), a.startFly]) if (id && !arcOfFly.has(id)) arcOfFly.set(id, a.id);
  }
  for (const d of world.duelists || []) {
    const c = duelistCity.get(d.id);
    if (c && d.arc && !arcOfFly.has(c.id)) arcOfFly.set(c.id, d.arc);
  }
  function arcNear(g) {
    if (!g) return null;
    let best = null, bestKm = 800;
    for (const [id, arcId] of arcOfFly) {
      const g2 = geoOf(id);
      if (!g2) continue;
      const km = haversineKm(g, g2);
      if (km < bestKm) { bestKm = km; best = arcId; }
    }
    return best;
  }
  for (const f of world.flyPoints) if (f.id !== 'ottawa' && !arcOfFly.has(f.id)) { const a = arcNear(geoOf(f.id)); if (a) arcOfFly.set(f.id, a); }
  const arcOfPlace = (name) => {
    const f = flyByKey.get(norm(name));
    if (f) return arcOfFly.get(f.id) || null;
    return norm(name) === 'ottawa' ? null : arcNear(geoOf(name));
  };
  const arcById = (id) => (config.arcs || []).find((a) => a.id === id) || null;
  const duelistsAt = (flyId) => (world.duelists || []).filter((d) => duelistCity.get(d.id)?.id === flyId);
  const duelistName = (id) => config.duelists?.[id]?.label || config.duelists?.[id]?.name || world.duelistById?.(id)?.name || String(id).toUpperCase();

  /** Youssef's live position in [lon, lat]: inverse-distance blend of the 3 nearest towns. */
  function playerGeo(p) {
    const near = world.flyPoints
      .map((f) => ({ d: (f.x - p.x) ** 2 + (f.y - p.y) ** 2, g: geoOf(f.id) }))
      .filter((o) => o.g).sort((a, b) => a.d - b.d).slice(0, 3);
    if (!near.length) return null;
    if (near[0].d < 2) return near[0].g;
    let ws = 0, lon = 0, lat = 0;
    for (const o of near) { const w = 1 / o.d; ws += w; lon += o.g[0] * w; lat += o.g[1] * w; }
    return [lon / ws, lat / ws];
  }

  function renderMap() {
    const p = getPlayer();
    syncViewTo(selectedFly);
    const view = viewByKey(mapView);
    const geom = viewGeom(view);
    const { W, H } = geom;
    const pct = (v, max) => `${(v / max) * 100}%`;
    const stickerById = new Map(stickers.map((s) => [s.id, s]));
    const beaten = defeatedOf(state);
    const act4 = act4Open(state, config);
    const grandIds = new Set((config.arcs || []).filter(isAct).flatMap((a) => a.stickers || []));
    const isLocked = (id) => {
      const st = stickerById.get(id);
      if (!st || state.has(st.id)) return false;
      return (grandIds.has(id) && !act4) || (st.status === 'planned' && plannedLocked(state));
    };
    const dimmed = (arcId) => mapArc !== 'ALL' && arcId !== mapArc;

    // ── Canvas: real coastlines & biomes (cached per view + theme) ──
    const wrap = el('div', {
      class: 'map-wrap',
      style: { aspectRatio: `${W} / ${H}`, ...(view.maxW ? { width: '100%', maxWidth: view.maxW, justifySelf: 'center' } : {}) },
    });
    const mapImg = el('canvas', { class: 'map-canvas', width: W, height: H, role: 'img', 'aria-label': `${view.label} map` });
    const mctx = mapImg.getContext('2d');
    mctx.imageSmoothingEnabled = false;
    mctx.drawImage(renderGeoCanvas(config, view), 0, 0);

    // ── Pin positions: true [lon, lat], gently de-cluttered ──
    const placed = declutter(world.flyPoints.map((f) => {
      const g = geoOf(f.id);
      if (!g) return null;
      const { x, y } = geom.project(g);
      return { f, g, x0: x, y0: y, x, y };
    }).filter(Boolean), view.sep, view.shift);
    const pos = new Map(placed.map((it) => [it.f.id, it]));
    const pointOf = (name) => {
      const f = flyByKey.get(norm(name));
      if (f && pos.has(f.id)) return pos.get(f.id);
      const g = geoOf(name);
      return g ? geom.project(g) : null;
    };

    // ── Flight arcs: curved like a great circle bowing toward the pole ──
    const svgNS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.setAttribute('class', 'map-arcs');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('preserveAspectRatio', 'none');
    const statusOf = (name) => cityByName.get(norm(name))?.status;
    const gold = currentTheme() === 'day' ? 'rgba(176,120,12,0.95)' : 'rgba(242,194,62,0.92)';
    for (const [a, b] of config.flights || []) {
      const pa = pointOf(a), pb = pointOf(b);
      if (!pa || !pb) continue;
      const planned = statusOf(a) === 'planned' || statusOf(b) === 'planned';
      const arcs = planned ? ['grand'] : [arcOfPlace(a), arcOfPlace(b)].filter(Boolean);
      const dx = pb.x - pa.x, dy = pb.y - pa.y, len = Math.hypot(dx, dy) || 1;
      let nx = -dy / len, ny = dx / len;
      if (ny > 0) { nx = -nx; ny = -ny; }
      const lift = Math.min(len * 0.2, H * 0.3);
      const path = document.createElementNS(svgNS, 'path');
      path.setAttribute('d', `M${pa.x.toFixed(1)},${pa.y.toFixed(1)} Q${((pa.x + pb.x) / 2 + nx * lift).toFixed(1)},${((pa.y + pb.y) / 2 + ny * lift).toFixed(1)} ${pb.x.toFixed(1)},${pb.y.toFixed(1)}`);
      path.setAttribute('class', planned ? 'arc planned' : 'arc');
      if (!planned) { path.style.stroke = gold; path.style.strokeDasharray = 'none'; }
      if (mapArc !== 'ALL') {
        if (arcs.includes(mapArc)) path.style.strokeWidth = '2.6px';
        else path.style.opacity = '0.14';
      }
      svg.append(path);
    }

    // ── City pins, duelist markers, A7III photo spots, Youssef ──
    const pins = el('div', { class: 'map-pins' });
    // WORLD view: 12px visual pins with a ≥20px hit area (button.pin.is-compact::before)
    const compact = view.compact ? { width: '12px', height: '12px', margin: '-6px 0 0 -6px' } : {};
    for (const it of placed) {
      const { f } = it;
      if (!geom.inside(it.g, 0.5)) continue;
      const st = stickerById.get(f.id);
      const locked = isLocked(f.id);
      const cls = locked ? 'locked' : st ? (state.has(st.id) ? 'got' : st.status === 'planned' ? 'planned' : 'visited') : 'town';
      const foes = duelistsAt(f.id).filter((d) => !beaten.has(d.id));
      const sel = selectedFly === f.id;
      pins.append(el('button', {
        type: 'button',
        class: `pin ${cls}${sel ? ' is-sel' : ''}${view.compact ? ' is-compact' : ''}`,
        style: { left: pct(it.x, W), top: pct(it.y, H), ...compact, ...(dimmed(arcOfFly.get(f.id)) && !sel ? { opacity: '0.35' } : {}) },
        'aria-label': `${f.name}${st ? (state.has(st.id) ? ', sticker collected' : ', sticker not collected') : ''}${locked ? ', locked' : ''}${foes.length ? `, duelist ${foes.map((d) => d.name).join(' & ')} awaits` : ''}`,
        'aria-pressed': sel ? 'true' : 'false',
        title: `${f.name}${locked ? ' 🔒' : ''} — double-click to fly`,
        dataset: { pin: f.id },
        onclick: () => pickFly(f, `[data-pin="${f.id}"]`),
      }));
      for (const [k, d] of duelistsAt(f.id).entries()) {
        const done = beaten.has(d.id);
        pins.append(el('span', {
          class: `pin duelist${done ? ' is-cleared' : ''}`,
          style: {
            left: pct(it.x, W), top: pct(it.y, H), margin: `${-8 + k * 16}px 0 0 13px`, // to the right: the name tag sits above
            ...(view.compact ? { width: '11px', height: '11px', margin: `${-6 + k * 12}px 0 0 7px` } : {}),
            ...(dimmed(d.arc) ? { opacity: '0.3' } : {}),
          },
          title: `${done ? '✓ Defeated' : '⚔ Duelist'}: ${d.name} — ${d.title} (${f.name})`,
          'aria-hidden': 'true',
          onclick: () => pickFly(f, `[data-pin="${f.id}"]`),
        }));
      }
    }
    const snapped = snappedSet(state, photosOf(state));
    for (const sp of world.photoSpots || []) {
      const it = pointOf(sp.city);
      const g = geoOf(sp.city);
      if (!it || !g || !geom.inside(g, 0.5)) continue;
      const got = snapped.has(sp.id);
      pins.append(el('span', {
        class: `pin-cam${got ? ' got' : ''}`,
        style: { left: pct(it.x, W), top: pct(it.y, H), margin: view.compact ? '3px 0 0 3px' : '7px 0 0 5px' },
        title: `${got ? '✓ Snapped' : 'Photo spot'}: ${sp.subject} (${sp.city})`,
        'aria-hidden': 'true',
      }));
    }
    const youGeo = playerGeo(p);
    if (youGeo && geom.inside(youGeo, 1)) {
      const yp = geom.project(youGeo);
      pins.append(el('span', { class: 'pin-you', style: { left: pct(yp.x, W), top: pct(yp.y, H) }, 'aria-hidden': 'true', text: '▼' }));
    }

    const f = world.flyPoints.find((x) => x.id === selectedFly) || world.flyPoints[0];
    const fPos = pos.get(f.id);
    const fShown = !!fPos && geom.inside(fPos.g, 0.5);
    // Floating name tag over the selected pin, kept inside the map frame
    const pinLabel = el('span', { class: 'pin-label px', 'aria-hidden': 'true', hidden: !fShown, text: f.name.toUpperCase() });
    pins.append(pinLabel);
    wrap.append(mapImg, svg, pins);
    const placeLabel = () => {
      const MW = wrap.clientWidth, MH = wrap.clientHeight;
      if (!MW || !MH || !fShown) return;
      const lw = pinLabel.offsetWidth, lh = pinLabel.offsetHeight;
      const px = (fPos.x / W) * MW, py = (fPos.y / H) * MH;
      const x = Math.max(4, Math.min(MW - lw - 4, px - lw / 2));
      let y = py - lh - 14;
      const below = y < 4;
      if (below) y = Math.min(MH - lh - 4, py + 14);
      pinLabel.classList.toggle('is-below', below);
      pinLabel.style.setProperty('--tail', `${Math.round(Math.max(6, Math.min(lw - 6, px - x)))}px`);
      pinLabel.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
    };

    // ── Info card: sticker, arc, duelist, lock & real flight distance ──
    const st = stickerById.get(f.id);
    const zone = world.cityZoneAt(f.x, f.y);
    const yr = tripYear(state);
    const lockedHere = isLocked(f.id);
    const plannedText = lockedHere ? '🔒 Sticker locked for now' : `✦ Cyan ${yr} sticker waiting here`;
    const arc = arcById(arcOfFly.get(f.id));
    const from = nearestFly(world.flyPoints, p.x, p.y);
    const fromG = from && geoOf(from.id), toG = geoOf(f.id);
    const km = fromG && toG ? haversineKm(fromG, toG) : null;
    const dist = km === null ? null
      : from.id === f.id || km < 30 ? el('span', { class: 'map-dist', text: '📍 You are near here' })
        : el('span', { class: 'map-dist', title: 'Real-world great-circle distance' }, '✈ ', el('b', { text: `${km.toLocaleString()} km` }), ` from ${from.name}`);
    const foesHere = duelistsAt(f.id);
    const flyWhy = canFly(f);
    const mainLeft = (config.arcs || []).filter((a) => !isAct(a) && !arcProg(state, a).cleared).length;
    const info = el('div', { class: 'map-info' },
      el('div', { class: 'map-info-title' },
        el('span', { class: 'px', text: f.name.toUpperCase() }),
        el('span', { class: 'muted small', text: zone ? zone.sub : f.group })),
      dist,
      storyOn() ? (() => {
        const rid = world.regionAt?.(f.x, f.y);
        const m = journal.mastery().find((r) => r.id === rid);
        return m ? el('div', { class: `small${m.complete ? ' gold' : ''}`, text: JT.mapRegion(REGION_NAMES[rid] || rid, m.have, m.total, m.complete) }) : null;
      })()
        : arc ? el('div', { class: `small ${arcClass(arc)}`, style: { color: 'var(--arc)' }, text: `◆ ${arcLabel(arc)} · ${arc.name}${activeArcOf(state) === arc.id ? ' (active)' : ''}` })
          : f.id === 'ottawa' ? el('div', { class: 'small muted', text: '⌂ Home base — every Arc starts and ends here' }) : null,
      el('div', { class: 'small', text: st ? (state.has(st.id) ? '★ Sticker collected' : st.status === 'planned' ? plannedText : '★ Gold sticker waiting here') : 'No sticker — but worth a visit!' }),
      storyOn() ? null : foesHere.map((d) => (beaten.has(d.id)
        ? el('div', { class: 'small green', text: `✓ ${d.name} defeated` })
        : el('div', { class: 'small gold', text: `⚔ ${d.name} awaits here!${d.role === 'boss' ? ' (Arc boss)' : d.role === 'midboss' ? ' (mid-boss)' : ''}` }))),
      lockedHere && !storyOn() ? el('div', { class: 'small hint', text: grandIds.has(f.id) && !act4
        ? `🔒 Act IV — clear ${plural(mainLeft, 'more Arc')} to unlock`
        : '🔒 Complete rehab & rebook for 2027' }) : null,
      flyWhy === true
        ? el('button', { type: 'button', class: 'btn', onclick: () => { close(false); onFly(f); } }, ico('✈'), ` FLY TO ${f.name.toUpperCase()}`)
        : el('div', { class: 'small hint fly-locked', text: `🔒 ${flyWhy}` }),
    );

    const groups = el('div', { class: 'fly-list' }, ['CANADA', 'EUROPE', 'AFRICA'].map((g) => el('div', { class: 'fly-group' },
      el('div', { class: 'fly-group-title px', text: g }),
      el('div', { class: 'fly-group-btns' }, world.flyPoints.filter((x) => x.group === g).map((x) => {
        const s2 = stickerById.get(x.id);
        const foe = duelistsAt(x.id).some((d) => !beaten.has(d.id));
        return el('button', {
          type: 'button', class: `chip${x.id === selectedFly ? ' is-active' : ''}${s2 && state.has(s2.id) ? ' got' : ''}`,
          text: `${isLocked(x.id) ? '🔒 ' : s2 ? (state.has(s2.id) ? '★ ' : s2.status === 'planned' ? '✦ ' : '☆ ') : '· '}${x.name}${foe ? ' ⚔' : ''}${canFly(x) === true ? '' : ' ·'}`,
          style: dimmed(arcOfFly.get(x.id)) && x.id !== selectedFly ? { opacity: '0.5' } : undefined,
          dataset: { flyChip: x.id },
          onclick: () => pickFly(x, `[data-fly-chip="${x.id}"]`),
        });
      })),
    )));

    // ── Toolbar: region viewports + arc highlight chips ──
    const views = el('div', { class: 'map-views', role: 'group', 'aria-label': 'Map region' }, GEO_VIEWS.map((v) => el('button', {
      type: 'button', class: `map-view${v.key === view.key ? ' is-active' : ''}`,
      'aria-pressed': v.key === view.key ? 'true' : 'false', text: v.label,
      onclick: () => {
        if (mapView === v.key) return;
        mapView = v.key;
        const vg = viewGeom(v), sg = geoOf(selectedFly);
        if (!sg || !vg.inside(sg)) {
          // keep a pin selected inside the new view: the one nearest Youssef
          const inView = world.flyPoints.filter((x) => { const g2 = geoOf(x.id); return g2 && vg.inside(g2); });
          if (inView.length) selectedFly = nearestFly(inView, p.x, p.y).id;
        }
        audio.play('cursor');
        rerender();
      },
    })));
    const filterChip = (id, text, cls = '', title = '') => el('button', {
      type: 'button', class: `chip map-filter${cls ? ` ${cls}` : ''}${mapArc === id ? ' is-active' : ''}`,
      'aria-pressed': mapArc === id ? 'true' : 'false', text, title: title || undefined,
      onclick: () => {
        if (mapArc === id) return;
        mapArc = id;
        const a = arcById(id);
        if (a) {
          if (arcOfFly.get(selectedFly) !== a.id && a.startFly) selectedFly = a.startFly;
          mapView = a.region === 'CANADA' ? 'canada' : a.region === 'EUROPE' ? 'europe' : regionViewFor(selectedFly);
        }
        audio.play('cursor');
        rerender();
      },
    });
    // story mode: no arc campaign to highlight
    if (storyOn()) mapArc = 'ALL';
    const filters = storyOn() ? null : el('div', { class: 'map-filters', role: 'group', 'aria-label': 'Highlight a campaign arc' },
      filterChip('ALL', 'ALL'),
      (config.arcs || []).map((a) => filterChip(a.id, arcLabel(a), arcClass(a), a.name)));

    body.append(
      el('div', { class: 'map-toolbar' }, views, filters),
      el('div', { class: 'map-legend small' },
        el('span', { class: 'gold', text: '● Gold: visited city' }),
        el('span', { class: 'cyan', text: `● Cyan: ${yr} trip` }),
        el('span', { class: 'green', text: '● Collected' }),
        el('span', {}, el('i', { class: 'legend-duelist', 'aria-hidden': 'true' }), ' Duelist'),
        el('span', { class: 'muted' }, el('i', { class: 'legend-locked', 'aria-hidden': 'true' }), ' Locked'),
        el('span', { class: 'gold' }, el('i', { class: 'legend-cam', 'aria-hidden': 'true' }), ' A7III photo spot'),
        el('span', { class: 'muted', text: '— flown · - - planned' })),
      el('div', { class: 'map-layout' }, wrap, el('div', { class: 'map-side' }, info, groups)),
    );
    placeLabel();
    if (typeof ResizeObserver !== 'undefined') {
      mapObserver = new ResizeObserver(placeLabel);
      mapObserver.observe(wrap);
    }
  }

  // ═══ 3. QUESTS ═══
  function questMeta(q) {
    if (q.status === 'completed') return q.questTypeOverride === 'side' ? ['done', '✓ SIDE QUEST'] : ['done', '✓ COMPLETED'];
    if (q.status === 'active') return ['active', '★ ACTIVE QUEST'];
    if (q.status === 'upcoming-side') return ['side', '☆ SIDE QUEST'];
    return ['main', '☆ UPCOMING'];
  }

  // main.js owns the side effects (state, sound, toast) when it passes
  // onTrackQuest — calling both would double the save, sound and emit.
  function trackQuest(id) {
    if (onTrackQuest) onTrackQuest(id);
    else if (state.setActiveQuest?.(id) !== false) audio.play('select');
    rerender();
  }

  function renderSideQuests() {
    // The Comeback stays a surprise until the duel, then leads the list
    const list = visibleQuests(state, config.sideQuests || [])
      .sort((a, b) => (b.story ? 1 : 0) - (a.story ? 1 : 0));
    if (!list.length) return null;
    const activeId = state.activeQuestId ?? state.data?.activeQuestId ?? null;
    const cleared = list.filter((q) => questCleared(state, q)).length;
    return el('section', { class: 'quest-section' },
      el('div', { class: 'quest-section-head' },
        el('h3', { class: 'px', text: storyOn() ? JT.sideHead : 'OVERWORLD QUESTS' }),
        el('span', { class: 'small muted', text: storyOn() ? JT.sideSub(cleared, list.length) : `${cleared}/${list.length} cleared · track one to pin it on the HUD` })),
      el('div', { class: 'quest-list' }, list.map((q) => {
        const total = q.steps.length;
        const done = questStepsDone(state, q);
        const isClear = questCleared(state, q);
        const tracking = !storyOn() && activeId === q.id;
        return el('article', { class: `quest oq${q.story ? ' is-story' : ''}${isClear ? ' done' : ''}${tracking ? ' tracking' : ''}`, 'aria-label': q.name },
          el('div', { class: 'quest-sum oq-sum' },
            el('div', { class: 'quest-title' },
              el('span', { class: `qtag ${isClear ? 'done' : tracking ? 'active' : 'side'}`, text: isClear ? '✓ CLEARED' : tracking ? '★ TRACKING' : q.story ? '◆ MAIN STORY' : `◆ ${q.region}` }),
              el('span', { class: 'quest-name', text: q.name }),
              el('span', { class: 'quest-loc', text: `☞ From ${q.giver}${isClear ? '' : ` · ${q.region}`}` })),
            el('div', { class: 'quest-side' },
              el('span', { class: 'quest-prog', text: `${done}/${total}` }),
              el('span', { class: 'oq-meter', 'aria-hidden': 'true' }, el('i', { style: { width: `${total ? Math.round((done / total) * 100) : 0}%` } })))),
          el('div', { class: 'quest-body' },
            el('p', { text: q.summary }),
            el('div', { class: 'quest-obj', role: 'list', 'aria-label': `${q.name} steps` },
              q.steps.map((st) => {
                const ok = !!state.isStepDone?.(q.id, st.id);
                return el('div', { class: `obj${ok ? ' done' : ''}`, role: 'listitem' },
                  el('span', { class: 'obj-box', 'aria-hidden': 'true', text: ok ? '✓' : '○' }),
                  el('span', { text: st.label }),
                  el('span', { class: 'sr-only', text: ok ? ' (done)' : ' (to do)' }));
              })),
            el('div', { class: 'oq-foot' },
              el('div', { class: 'quest-rewards' },
                el('span', { class: 'reward', text: `+${q.xp} XP` }),
                q.titleReward ? el('span', { class: 'reward title', text: `🏆 Title: ${q.titleReward}` }) : null),
              isClear ? el('span', { class: 'green small px', text: '✓ COMPLETE' })
                : storyOn() ? null : el('button', {
                  type: 'button', class: `btn${tracking ? '' : ' ghost'} oq-track`,
                  'aria-pressed': tracking ? 'true' : 'false',
                  text: tracking ? '★ TRACKING' : 'TRACK ON HUD',
                  onclick: () => trackQuest(q.id),
                }))));
      })));
  }

  // ── NOTES: the curiosity log (js/game/curiosity.js). Found cards are
  //    written down; faint LEAD cards are things someone pointed at. ──
  function renderNotes() {
    const notes = journal?.notes?.();
    const board = notes ? notes.board() : [];
    body.append(el('p', { class: 'notes-intro small muted', text: board.length ? NT.intro : NT.empty }));
    for (const m of board) {
      body.append(el('section', { class: `notes-thread${m.solved ? ' is-solved' : ''}`, 'aria-label': m.title },
        el('header', { class: 'notes-head' },
          el('h3', { class: 'px', text: m.title }),
          m.solved ? el('span', { class: 'notes-stamp px', text: NT.solved })
            : el('span', { class: 'notes-count small', text: NT.count(m.found, m.total) })),
        m.solved ? el('p', { class: 'notes-solved', text: m.solvedText }) : el('p', { class: 'notes-teaser small muted', text: m.teaser }),
        el('ol', { class: 'notes-cards' }, m.cards.map((c) => (c.state === 'found'
          ? el('li', { class: `note-card${c.isNew ? ' is-new' : ''}` },
            el('div', { class: 'note-top' },
              el('span', { class: 'note-title', text: c.title }),
              c.isNew ? el('span', { class: 'note-new px', text: NT.newBadge }) : null),
            el('div', { class: 'note-place small', text: c.place }),
            el('p', { class: 'note-text', text: c.text }))
          : el('li', { class: 'note-card is-lead' },
            el('div', { class: 'note-top' }, el('span', { class: 'note-lead px', text: `? ${NT.lead}` })),
            el('p', { class: 'note-text', text: c.rumor })))))));
      // reading a thread clears its NEW marks (next time it opens)
      if (m.unread) notes.markRead(m.id);
    }
    syncNotesBadge();
  }
  function syncNotesBadge() {
    const n = journal?.notes?.();
    root.querySelector('[data-tab="notes"]')?.classList.toggle('has-new', !!n?.unread);
  }

  function renderQuests() {
    body.append(storyOn() ? renderStory() : renderCampaign() || '', renderSideQuests() || '', el('section', { class: 'quest-section' },
      el('div', { class: 'quest-section-head' },
        el('h3', { class: 'px', text: 'TRAVEL CHRONICLES' }),
        el('span', { class: 'small muted', text: "Youssef's real-life trips — the stories behind every sticker" })),
      renderChronicles()));
  }

  // ═══ 3s. THE STORY (story mode) — chapters, what's next, mastery stars ═══
  function renderStory() {
    const chapters = journal.chapters();
    const t = journal.tracker();
    const list = el('div', { class: 'quest-obj', role: 'list', 'aria-label': JT.storyHead },
      chapters.map((c) => el('div', { class: `obj${c.state === 'done' ? ' done' : ''}`, role: 'listitem' },
        el('span', { class: 'obj-box', 'aria-hidden': 'true', text: c.state === 'done' ? '✓' : c.state === 'current' ? '★' : '○' }),
        el('span', { class: c.state === 'current' ? 'gold' : c.state === 'done' ? '' : 'muted', text: c.title }),
        el('span', { class: 'sr-only', text: c.state === 'done' ? ` ${JT.done}` : c.state === 'current' ? ` ${JT.current}` : ` ${JT.ahead}` }))));
    const story = el('article', { class: 'quest oq is-story', 'aria-label': JT.storyHead },
      el('div', { class: 'quest-sum oq-sum' },
        el('div', { class: 'quest-title' },
          el('span', { class: 'qtag active', text: t?.title ? String(t.title).toUpperCase() : JT.current }),
          el('span', { class: 'quest-name', text: JT.storyHead }),
          t?.text ? el('span', { class: 'quest-loc', text: `${JT.next}: ${t.text}` }) : null)),
      el('div', { class: 'quest-body' }, list));
    const regions = journal.mastery();
    const stars = el('div', { class: 'quest-obj', role: 'list', 'aria-label': JT.regionsHead }, regions.map((r) => {
      const name = REGION_NAMES[r.id] || r.id.toUpperCase();
      const sealed = r.state === 'sealed';
      const text = sealed ? `${name} · ${JT.regionSealed}` : !r.total ? `${name} · ${JT.regionNone}` : r.complete ? `${name} · ${r.have}/${r.total}` : `${name} · ${r.have}/${r.total} · ${JT.left(r.missing.photos, r.missing.travellers, r.missing.wild)}`;
      return el('div', { class: `obj${r.complete ? ' done' : ''}`, role: 'listitem' },
        el('span', { class: `obj-box${r.complete ? ' gold' : ''}`, 'aria-hidden': 'true', text: r.complete ? '★' : sealed ? '🔒' : '☆' }),
        el('span', { class: sealed ? 'muted' : '', text }));
    }));
    return el('section', { class: 'quest-section' },
      el('div', { class: 'quest-section-head' },
        el('h3', { class: 'px', text: JT.storyHead }),
        el('span', { class: 'small muted', text: JT.storySub })),
      el('div', { class: 'quest-list' }, story),
      el('div', { class: 'quest-section-head' },
        el('h3', { class: 'px', text: JT.regionsHead }),
        el('span', { class: 'small muted', text: JT.regionsSub })),
      el('div', { class: 'quest-list' }, el('article', { class: 'quest oq', 'aria-label': JT.regionsHead }, el('div', { class: 'quest-body' }, stars))));
  }

  /** The carry-on (story mode): Travel Style, the forged synergy, the four packed moves. */
  function renderCarryOn() {
    const co = journal.carryOn();
    const syn = journal.synergy();
    // the pre-story campaign labelled moves by arc ("Arc #2 (Atlantic)"); the story has no arcs
    const noArc = (m) => (m && /\barc\b/i.test(String(m.src || m.source || m.from || m.origin || m.unlock || m.earned || '')) ? { ...m, src: '', source: '', from: '', origin: '', unlock: '', earned: '' } : m);
    const lo = { moves: (co?.moves || []).map(noArc), passive: co?.passive || null, synergy: null, order: [] };
    const box = renderLoadout(lo, { compact: true });
    const banner = box.querySelector('.synergy-banner');
    if (banner) {
      clear(banner);
      banner.append(
        el('span', { class: 'synergy-kicker', text: syn ? JT.synergyKicker : JT.styleKicker }),
        el('span', { class: 'synergy-name', text: syn ? syn.move : (co?.passive?.name || '') }),
        el('p', { class: 'synergy-desc', text: syn ? JT.synergyWhy(syn.style, syn.move) : JT.noSynergy }));
    }
    const head = box.querySelector('.loadout-head h4');
    if (head) head.textContent = JT.movesHead;
    // the Kit (binder, pack, foe pages) opens over the menu, look-only
    if (journal?.openKit) {
      const fresh = journal.kitNew?.() || 0;
      box.append(el('div', { class: 'kit-open-row' },
        el('button', { type: 'button', class: 'btn', text: KT.openKit, onclick: () => { audio.play('select'); journal.openKit(); } }),
        fresh ? el('span', { class: 'small gold', text: KT.menuNew.replace('{n}', String(fresh)) }) : null));
    }
    return box;
  }

  // ═══ 3a. MAIN CAMPAIGN — playable arcs, adaptive loadout, badges ═══
  function selectArc(id) {
    // main.js owns the side effects when it passes onSelectArc (no double save)
    if (onSelectArc) onSelectArc(id);
    else if (state.setActiveArc?.(id) !== false) audio.play('select');
    rerender();
  }

  function loadoutOf() {
    try {
      return buildLoadout({ state, config }) || null;
    } catch (err) {
      console.warn('[menu] buildLoadout failed', err);
      return null;
    }
  }

  const shortOf = (id) => { const a = arcById(id); return a ? (a.short || a.name) : String(id); };

  /** Order-synergy banner + the 4 live battle moves. `compact` drops the prose. */
  function renderLoadout(lo, { compact = false } = {}) {
    const mainArcs = (config.arcs || []).filter((a) => !isAct(a));
    const order = (Array.isArray(lo?.order) ? lo.order : arcOrderOf(state)).filter((id) => mainArcs.some((a) => a.id === id));
    const syn = lo?.synergy || null;
    const passive = lo?.passive || null;
    const moves = Array.isArray(lo?.moves) ? lo.moves : [];
    const trail = order.map(shortOf).join(' → ');
    const firstArc = order.length ? arcById(order[0]) : null;

    const kicker = syn ? 'ORDER SYNERGY UNLOCKED' : passive ? 'FIRST-ARC PASSIVE' : 'YOUR TRAVEL STYLE';
    const name = syn ? (syn.style || syn.name || 'Signature Style') : passive ? passive.name : 'Uncharted Traveller';
    const synMove = syn?.move?.label || syn?.move?.name;
    const desc = syn
      ? `Clearing ${trail} fuses your journey into a signature Synergy Move in Slot 1${synMove ? `: ${synMove}` : ''} — only this order unlocks it.${passive ? ` ${passive.name} (from ${shortOf(order[0])}) still applies: ${passive.desc}.` : ''}`
      : passive
        ? `${passive.desc}. Clearing ${firstArc ? firstArc.short || firstArc.name : 'your first Arc'} first set this passive — the order you clear the remaining Arcs decides your signature Order Synergy move.`
        : `Clear Arcs I–III in any order: your first Arc grants a passive trait, and your full completion order unlocks one of ${Object.keys(config.orderSynergies || {}).length || 6} signature Order Synergy moves.`;
    const steps = [
      ...order.map((id) => el('span', { class: `order-step ${arcClass(arcById(id) || { id })}`, text: shortOf(id) })),
      ...Array.from({ length: Math.max(0, mainArcs.length - order.length) }, () => el('span', { class: 'order-step', style: { opacity: '0.45' }, text: '???' })),
    ];
    const banner = el('div', { class: 'synergy-banner' },
      el('span', { class: 'synergy-kicker', text: kicker }),
      el('span', { class: 'synergy-name', text: name }),
      compact ? null : el('p', { class: 'synergy-desc', text: desc }),
      el('div', { class: 'synergy-order', 'aria-label': order.length ? `Completion order: ${trail}` : 'No Arcs cleared yet' },
        compact ? null : el('span', { text: 'ORDER:' }), steps));

    const grid = moves.length ? el('div', { class: 'loadout-grid' }, moves.map((m) => {
      const label = m.label || m.name || m.id || '???';
      const type = String(m.type || 'NORMAL');
      const src = m.src || m.source || m.from || m.origin || m.unlock || m.earned || '';
      const isSyn = !!(m.synergy || m.isSynergy || (syn?.move?.id && m.id === syn.move.id) || /synergy/i.test(String(src)));
      const hits = Number(m.hits) > 1 ? ` ×${m.hits}` : '';
      const stats = [
        Number(m.power) > 0 ? `POW ${m.power}${hits}` : null,
        Number(m.heal) > 0 ? `HEAL +${m.heal}` : null,
        Number(m.crit) > 0 ? `CRIT ${Math.round(Number(m.crit) * 100)}%` : null,
        m.effect ? String(m.effect).toUpperCase() : null,
      ].filter(Boolean).join(' · ') || 'STATUS';
      return el('div', { class: `loadout-move ${typeClass(type)}${isSyn ? ' is-synergy' : ''}`, title: m.desc || label },
        el('span', { class: 'loadout-name', text: label }),
        el('span', { class: 'loadout-type', text: type }),
        el('span', { class: 'loadout-power', text: stats }),
        !compact && m.desc ? el('p', { class: 'loadout-desc', text: m.desc }) : null,
        src ? el('span', { class: 'loadout-src', text: String(src) }) : null);
    })) : el('p', { class: 'small muted', text: 'Your battle moves appear here once the duel system loads.' });

    return el('div', { class: 'loadout-box' },
      el('div', { class: 'loadout-head' },
        el('h4', { class: 'px', text: compact ? `${moves.length || 4} LIVE MOVES` : 'ADAPTIVE BATTLE LOADOUT' }),
        passive ? el('span', { class: 'loadout-passive', title: passive.desc || passive.name, text: `✦ ${passive.name}` }) : null),
      banner, grid);
  }

  function renderArcCard(a, prog, { act4, activeId, mainLeft }) {
    const locked = isAct(a) && !act4;
    const active = activeId === a.id;
    const { emoji, name: badgeName } = badgeParts(a);
    const pctDone = prog.stickersTotal ? Math.round((prog.stickersHave / prog.stickersTotal) * 100) : 0;
    const orderText = prog.orderIndex >= 0 ? `#${prog.orderIndex + 1}` : prog.cleared ? 'CLEARED' : locked ? 'LOCKED' : 'OPEN';
    const start = world.flyPoints.find((x) => x.id === a.startFly);
    const foeLine = (id, role) => {
      if (!id) return null;
      const won = hasBeaten(state, id);
      const town = duelistCity.get(id)?.name;
      return el('div', { class: `arc-boss${won ? ' is-beaten' : ''}`, text: won ? `✓ ${duelistName(id)} defeated` : `⚔ ${role}: ${duelistName(id)}${town ? ` · ${town}` : ''}` });
    };
    return el('article', {
      class: `arc-card ${arcClass(a)}${active ? ' is-active' : ''}${prog.cleared ? ' is-cleared' : ''}${locked ? ' is-locked' : ''}`,
      'aria-label': `${arcLabel(a)}: ${a.name}${prog.cleared ? ', cleared' : locked ? ', locked' : ''}${active ? ', active' : ''}`,
    },
    el('div', { class: 'arc-head' },
      el('span', { class: 'arc-badge', 'aria-hidden': 'true', text: emoji }),
      el('div', { class: 'arc-title' },
        el('span', { class: 'arc-kicker', text: `${arcLabel(a)} · ${a.region}${active ? ' · ACTIVE' : ''}` }),
        el('span', { class: 'arc-name', text: a.name }),
        el('span', { class: 'arc-sub', text: `${prog.cleared ? '★' : '☆'} ${badgeName}` })),
      el('span', { class: `arc-order${prog.orderIndex >= 0 || prog.cleared ? '' : ' is-empty'}`, title: prog.orderIndex >= 0 ? `Cleared ${['first', 'second', 'third'][prog.orderIndex] || `#${prog.orderIndex + 1}`}` : undefined, text: orderText })),
    el('p', { class: 'arc-desc', text: a.summary }),
    el('div', { class: 'arc-prog' },
      el('span', {}, el('b', { text: `${prog.stickersHave}/${prog.stickersTotal}` }), ' stickers'),
      el('span', { text: `${pctDone}%` })),
    el('span', { class: 'arc-meter', role: 'meter', 'aria-label': `${a.name} stickers`, 'aria-valuemin': '0', 'aria-valuemax': String(prog.stickersTotal), 'aria-valuenow': String(prog.stickersHave) },
      el('i', { style: { width: `${pctDone}%` } })),
    foeLine(a.midBossId, 'Mid-boss'),
    foeLine(a.bossId, 'Boss'),
    isAct(a) ? el('div', { class: `arc-boss${prog.cleared ? ' is-beaten' : ''}`, text: prog.cleared ? `✓ ${a.badge} earned` : locked ? `🔒 Clear ${plural(mainLeft, 'more Arc')} to board` : `🏆 Collect every sticker to earn the ${badgeName}` }) : null,
    el('div', { class: 'arc-actions' },
      el('button', {
        type: 'button', class: `btn${active ? '' : ' ghost'}`,
        'aria-pressed': active ? 'true' : 'false', disabled: locked,
        text: active ? '★ ACTIVE ARC' : 'SET ACTIVE ARC',
        onclick: active || locked ? undefined : () => selectArc(a.id),
      }),
      start ? el('button', {
        type: 'button', class: 'btn', disabled: locked, title: `Fly to ${start.name}`,
        onclick: locked ? undefined : () => flyTo(start.id),
      }, ico('✈'), ' FLY TO START') : null));
  }

  function renderCampaign() {
    const arcs = config.arcs || [];
    if (!arcs.length) return null;
    const main = arcs.filter((a) => !isAct(a));
    const progs = new Map(arcs.map((a) => [a.id, arcProg(state, a)]));
    const clearedMain = main.filter((a) => progs.get(a.id).cleared);
    const act4 = act4Open(state, config);
    const grand = arcs.find(isAct);
    const rank = (a) => { const i = progs.get(a.id).orderIndex; return i < 0 ? 99 : i; };
    const pipArcs = [...clearedMain].sort((x, y) => rank(x) - rank(y));
    const unlock = el('div', { class: 'arc-unlock' },
      el('span', { class: 'arc-pips', role: 'img', 'aria-label': `${clearedMain.length} of ${main.length} Arcs cleared` },
        main.map((_, i) => {
          const a = pipArcs[i];
          return el('span', { class: `arc-pip${a ? ` on ${arcClass(a)}` : ''}`, title: a ? `#${i + 1} ${a.short || a.name}` : undefined });
        })),
      el('span', {}, el('b', { class: 'gold', text: `${clearedMain.length}/${main.length} Arcs Cleared` }),
        grand ? ` → ${arcLabel(grand)}: ${grand.name}${act4 ? ' — UNLOCKED!' : ''}` : ''));
    const ctx = { act4, activeId: activeArcOf(state), mainLeft: main.length - clearedMain.length };
    return el('section', { class: 'quest-section' },
      el('div', { class: 'quest-section-head' },
        el('h3', { class: 'px', text: 'MAIN CAMPAIGN — PLAYABLE ARCS' }),
        el('span', { class: 'small muted', text: 'Clear Arcs I–III in any order — your order shapes your battle style' })),
      unlock,
      el('div', { class: 'arc-grid' }, arcs.map((a) => renderArcCard(a, progs.get(a.id), ctx))),
      renderLoadout(loadoutOf()));
  }

  /** The eight passport stamps (story mode) in the badge case's slots. */
  function renderStampCase() {
    return el('div', { class: 'badge-case', role: 'group', 'aria-label': JT.stampsHead }, journal.stamps().map((s) => el('div', {
      class: `badge-slot${s.has ? ' got' : ''}`, role: 'img',
      'aria-label': s.has ? `${s.name}: ${s.keeper}, ${s.town}` : `Stamp ${s.n}: not earned yet`,
      title: s.has ? `${s.name} · ${s.keeper} · ${s.town}` : `#${s.n} · ???`,
    },
    el('span', { class: 'badge-ico', 'aria-hidden': 'true', text: s.has ? '🛂' : '·' }),
    el('span', { class: 'badge-name', text: s.has ? s.name : `#${s.n}` }))));
  }

  function renderBadgeCase() {
    const arcs = config.arcs || [];
    if (!arcs.length) return null;
    return el('div', { class: 'badge-case', role: 'group', 'aria-label': 'Travel badges' }, arcs.map((a) => {
      const prog = arcProg(state, a);
      // Same rule as buildLoadout().badges and celebrateArcCleared(): a badge
      // is earned when its arc clears (every sticker + every boss), not on the boss alone
      const got = prog.cleared;
      const { emoji, name } = badgeParts(a);
      const nth = prog.orderIndex >= 0 ? ` #${prog.orderIndex + 1}` : '';
      return el('button', {
        type: 'button', class: `badge-slot ${arcClass(a)}${got ? ' got' : ''}`,
        'aria-label': `${name}${got ? `, earned${nth ? `, cleared${nth}` : ''}` : ', not earned yet'}`,
        title: got ? `${a.badge} — ${a.name}${nth ? ` (cleared${nth})` : ''}` : `${arcLabel(a)}: ${a.name} — not earned yet`,
        onclick: () => select('quests'),
      },
      el('span', { class: 'badge-ico', 'aria-hidden': 'true', text: emoji }),
      el('span', { class: 'badge-name', text: `${name.toUpperCase()}${got ? nth : ''}` }));
    }));
  }

  function renderChronicles() {
    const y2027 = tripYear(state) === '2027';
    return el('div', { class: 'quest-list' }, config.quests.map((q, i) => {
      // After the duel, the Grand Continental slides to Summer 2027
      const moved = y2027 && !!q.rescheduledDate;
      const [cls, metaLabel] = questMeta(q);
      // POSTPONED while in the boot / before rebooking, RESCHEDULED once rebooked
      const label = moved ? (isRebooked(state) ? '☆ RESCHEDULED · 2027' : '☆ POSTPONED · 2027') : metaLabel;
      const qs = stickers.filter((s) => s.quest === q.name);
      const have = qs.filter((s) => state.has(s.id)).length;
      const details = el('details', { class: `quest ${cls}`, open: i === 0 ? true : undefined },
        el('summary', { class: 'quest-sum' },
          el('div', { class: 'quest-title' },
            el('span', { class: `qtag ${cls}`, text: label }),
            el('span', { class: 'quest-name' }, q.name, q.nameArabic ? el('span', { class: 'arabic', lang: 'ar', dir: 'rtl', text: ` ${q.nameArabic}` }) : null),
            el('span', { class: 'quest-loc', text: `☞ ${q.location}` })),
          el('div', { class: 'quest-side' },
            el('span', { class: 'muted', text: moved ? q.rescheduledDate : q.date }),
            el('span', { class: cls === 'done' ? 'green' : 'gold', text: `+${q.xp} XP${cls === 'done' ? ' ✓' : ''}` }),
            qs.length ? el('span', { class: 'quest-prog', text: `★ ${have}/${qs.length}` }) : null)),
        el('div', { class: 'quest-body' },
          el('p', { text: moved && q.rescheduledNarrative ? q.rescheduledNarrative : q.narrative }),
          q.objectives?.length ? el('div', { class: 'quest-obj' },
            el('h4', { text: q.status === 'completed' ? 'OBJECTIVES (ALL COMPLETE)' : 'OBJECTIVES' }),
            q.objectives.map((o) => el('div', { class: `obj${o.done ? ' done' : ''}` }, el('span', { class: 'obj-box', 'aria-hidden': 'true', text: o.done ? '✓' : '○' }), el('span', { text: o.text })))) : null,
          q.rewards?.length ? el('div', { class: 'quest-rewards' }, q.rewards.map((r) => el('span', { class: 'reward', text: `★ ${r}` }))) : null,
          qs.length ? el('div', { class: 'quest-stickers' },
            el('h4', { text: `TRIP STICKERS · ${have}/${qs.length}` }),
            el('div', { class: 'quest-sticker-row' }, qs.map((s) => el('button', {
              type: 'button', class: `qs${state.has(s.id) ? ' got' : ''}`,
              title: state.has(s.id) ? s.city : `${s.city} — not collected`,
              onclick: () => { selected = s.id; filter = 'ALL'; dexView = 'stickers'; select('dex'); },
            }, el('img', { src: `assets/${s.image}`, alt: '', loading: 'lazy' }), el('span', { text: s.city }))))) : null,
        ),
      );
      return details;
    }));
  }

  // ═══ 4. POSTCARDS — Sony A7III album ═══
  function renderPhotos() {
    const photos = photosOf(state);
    const spots = world.photoSpots || [];
    const spotIds = new Set(spots.map((s) => s.id));
    const bySpot = new Map();
    for (const p of photos) if (p.spotId && !bySpot.has(p.spotId)) bySpot.set(p.spotId, p);
    const candid = photos.filter((p) => !p.spotId || !spotIds.has(p.spotId));
    const snapped = spots.filter((s) => bySpot.has(s.id)).length;

    const thumb = (p, alt) => (p.thumb
      ? el('img', { class: 'album-img', src: p.thumb, alt, loading: 'lazy', decoding: 'async' })
      : el('span', { class: 'album-img album-ph', role: 'img', 'aria-label': alt }));

    const iconic = el('div', { class: 'album-grid' }, spots.map((s, i) => {
      const p = bySpot.get(s.id);
      if (p) {
        return el('button', {
          type: 'button', class: 'album-card is-snapped',
          'aria-label': `View postcard: ${s.subject}, ${s.city}`,
          onclick: () => { audio.play('select'); onViewPhoto?.(p); },
        },
        el('span', { class: 'album-frame' }, thumb(p, ''), el('span', { class: 'album-no px', 'aria-hidden': 'true', text: `${i + 1}/${spots.length}` })),
        el('span', { class: 'album-title px', text: String(p.title || s.subject).toUpperCase() }),
        el('span', { class: 'album-city', text: `☞ ${s.city}` }));
      }
      return el('div', { class: 'album-card is-locked', role: 'group', 'aria-label': `Unsnapped viewpoint in ${s.city}` },
        el('span', { class: 'album-frame vf', 'aria-hidden': 'true' },
          el('span', { class: 'vf-c tl' }), el('span', { class: 'vf-c tr' }), el('span', { class: 'vf-c bl' }), el('span', { class: 'vf-c br' }),
          el('span', { class: 'vf-q px', text: '???' }),
          el('span', { class: 'album-no px', text: `${i + 1}/${spots.length}` })),
        el('span', { class: 'album-title px muted', text: '???' }),
        el('span', { class: 'album-city', text: `☞ ${s.city}` }),
        el('span', { class: 'album-clue', text: `Visit ${s.city} to frame ${s.subject}` }));
    }));

    const candidGrid = candid.length
      ? el('div', { class: 'album-grid candid' }, candid.map((p) => {
        const name = p.title || 'Candid snapshot';
        return el('div', { class: 'album-card is-snapped candid' },
          el('button', {
            type: 'button', class: 'album-view', 'aria-label': `View snapshot: ${name}`,
            onclick: () => { audio.play('select'); onViewPhoto?.(p); },
          },
          el('span', { class: 'album-frame' }, thumb(p, '')),
          el('span', { class: 'album-title px', text: String(name).toUpperCase() }),
          el('span', { class: 'album-city', text: `☞ ${p.city || p.zone || 'Somewhere wild'}` })),
          state.deletePhoto ? el('button', {
            type: 'button', class: 'album-del', 'aria-label': `Delete snapshot: ${name}`, title: 'Delete snapshot', text: '✕',
            onclick: () => { state.deletePhoto(p.id); audio.play('back'); rerender(); },
          }) : null);
      }))
      : el('p', { class: 'album-empty muted small', text: 'No candid shots yet. Use the camera anywhere: a beach, a ferry, a marmot…' });

    body.append(
      el('div', { class: 'album-top' },
        el('div', { class: 'dex-summary' },
          el('span', { class: 'dex-count px', text: `★ ${snapped}/${spots.length} Iconic Spots` }),
          el('span', { class: 'cyan', text: `✦ ${plural(candid.length, 'Candid Shot')}` })),
        el('span', { class: 'small hint', text: 'Use the camera anywhere in the world to snap a postcard.' })),
      el('section', { class: 'album-sec' },
        el('h3', { class: 'album-h px', text: 'ICONIC VIEWPOINTS' }), iconic),
      el('section', { class: 'album-sec' },
        el('h3', { class: 'album-h px', text: 'CANDID SNAPSHOTS' }), candidGrid));
  }

  // ═══ 4. TRAINER CARD ═══
  function renderTrainer() {
    const c = config.character;
    const lv = state.levelInfo;
    const bar = (label, cur, max, cls) => {
      const pct = max > 0 ? Math.max(0, Math.min(100, Math.round((cur / max) * 100))) : 0;
      return el('div', { class: 'stat-bar' },
        el('span', { class: 'stat-lbl', text: label }),
        el('span', { class: `bar ${cls}${cls !== 'xp' && pct <= 25 ? ' low' : ''}`, role: 'meter', 'aria-label': label, 'aria-valuemin': '0', 'aria-valuemax': String(max), 'aria-valuenow': String(cur) },
          el('i', { style: { width: `${pct}%` } })),
        el('span', { class: 'stat-val', text: `${cur}/${max}` }));
    };
    const num = (v, fb) => (Number.isFinite(Number(v)) && v !== null && v !== undefined ? Math.round(Number(v)) : fb);
    const hp = num(state.hp, c.hp.current), maxHp = num(state.maxHp, c.hp.max);
    const sta = num(state.stamina, c.stamina.current), maxSta = num(state.maxStamina, c.stamina.max);
    const photos = photosOf(state);
    const side = visibleQuests(state, config.sideQuests || []);
    const questsCleared = side.filter((q) => questCleared(state, q)).length;

    // Titles earned from overworld quests — click a chip to equip it
    const titles = [].concat(state.titles || []).map(titleName).filter(Boolean);
    const equipped = titleName(state.equippedTitle ?? state.title ?? state.data?.title) || '';
    const titleRow = titles.length
      ? el('div', { class: 'tc-titles', role: 'group', 'aria-label': 'Equip a title' }, titles.map((t) => el('button', {
        type: 'button', class: `chip title-chip${t === equipped ? ' is-active' : ''}`,
        'aria-pressed': t === equipped ? 'true' : 'false', text: `🏆 ${t}`,
        title: t === equipped ? 'Equipped' : 'Click to equip this title',
        onclick: () => { if (t !== equipped) { state.equipTitle?.(t); audio.play('select'); rerender(); } },
      })))
      : null;

    const card = el('div', { class: 'tc-card' },
      el('div', { class: 'tc-face', title: `${c.name} ${c.emoji}` }, portrait ? portrait() : el('span', { 'aria-hidden': 'true', text: c.emoji })),
      el('div', { class: 'tc-id' },
        el('div', { class: 'tc-name' }, el('span', { class: 'px', text: c.name }), c.nameArabic ? el('span', { class: 'arabic', lang: 'ar', dir: 'rtl', text: c.nameArabic }) : null),
        el('div', { class: 'muted small', text: c.class }),
        state.isInjured ? el('div', { class: 'tc-status injured', text: '🥾 INJURED · WALKING BOOT' })
          : state.injuryStage === 'recovered' ? el('div', { class: 'tc-status recovered', text: '✨ COMEBACK · 2027 READY' }) : null,
        el('div', { class: 'tc-title-badge px', title: 'Equipped title' }, el('span', { 'aria-hidden': 'true', text: '🏆 ' }), equipped || 'Rookie Traveller'),
        el('div', { class: 'tc-lv' }, el('span', { class: 'px gold', text: `LV ${lv.level}` }), el('span', { class: 'small muted', text: `${state.xp} XP total · ${lv.need - lv.into} to next` })),
        bar('XP', lv.into, lv.need, 'xp'),
        bar('HP', hp, maxHp, 'hp'),
        bar('STA', sta, maxSta, 'sta')),
      el('div', { class: 'tc-badges' },
        el('div', { class: 'tc-big px' }, ico('★'), storyOn() ? ` ${journal.magnets().have}/${journal.magnets().total}` : ` ${state.collectedCount}/${state.total}`),
        el('div', { class: 'small muted', text: storyOn() ? JT.magnets : 'STICKERS' }),
        el('div', { class: 'small', text: `${plural(state.data.steps || 0, 'step')} · ${plural(state.data.discovered?.length || 0, 'place')} · ${plural(state.data.encounters?.length || 0, 'encounter')}` })),
    );

    const slotLabels = { head: 'HEAD', weapon: 'MAIN', body: 'BODY', accessory: 'ACC', feet: 'FEET' };
    const equip = el('div', { class: 'equip-grid' }, config.equipment.map((it) => {
      const n = el('button', { type: 'button', class: 'slot' }, el('span', { class: 'slot-emo', 'aria-hidden': 'true', text: it.emoji }), el('span', { class: 'slot-lbl', text: slotLabels[it.slot] || it.slot.toUpperCase() }));
      bindTip(n, it.name, it.type, it.description);
      return n;
    }));

    // Story-aware bag: the boarding pass follows the Achilles arc, and a
    // key item marks the walking boot / the cleared comeback
    const stage = state.injuryStage || 'none';
    const rebooked = isRebooked(state);
    const inv = config.inventory.map((it) => {
      if (it.id !== 'boarding_pass' || stage === 'none') return it;
      return {
        ...it,
        description: stage === 'recovered' && rebooked
          ? 'SUMMER 2027 — Paris · Italy · Switzerland · Nice · Rabat (Rebooked!)'
          : 'Summer 2026 cancelled (Achilles surgery) — rebook at Ottawa Air Terminal!',
      };
    });
    if (stage === 'boot') inv.push({ id: 'walking_boot', emoji: '🥾', name: 'Walking Boot', type: 'Ortho Gear', description: 'Keeps the repaired Achilles protected while it heals' });
    else if (stage === 'recovered' && rebooked) inv.push({ id: 'achilles_grit', emoji: '🩹', name: 'Achilles Grit', type: 'Key Item', description: 'Surgery, the boot and months of physio — cleared and rebooked for 2027.' });
    const bagUsed = inv.length;
    while (inv.length < (config.inventoryMax || inv.length)) inv.push(null);
    const inventory = el('div', { class: 'inv-grid' }, inv.map((it) => {
      if (!it) return el('div', { class: 'slot empty', 'aria-hidden': 'true' });
      const consumable = it.type === 'Consumable';
      // Live counts only exist for consumables (and gifted stackables); key
      // items keep their config count — or none (never a misleading "x0")
      const live = state.bagCount?.(it.id);
      const count = Number.isFinite(live) && (consumable || live > 0) ? live : it.count;
      const usable = consumable && count > 0;
      const n = el('button', {
        type: 'button',
        class: `slot${consumable ? ' consumable' : ''}${consumable && !usable ? ' is-out' : ''}`,
        'aria-disabled': consumable && !usable ? 'true' : undefined,
        onclick: usable ? () => {
          tooltip.hidden = true;
          onUseItem?.(it.id);
          rerender();
          root.querySelector(`[data-item="${it.id}"]`)?.focus({ preventScroll: true });
        } : undefined,
        dataset: { item: it.id },
      },
      el('span', { class: 'slot-emo', 'aria-hidden': 'true', text: it.emoji }),
      count !== undefined && count !== null ? el('span', { class: 'slot-count', text: `x${count}` }) : null);
      const note = !consumable ? it.description
        : usable ? `${it.description} — Click to use.`
          : `${it.description} — Empty — refill in town!`;
      bindTip(n, it.name, consumable ? `${it.type}${usable ? ' · Click to use' : ' · Empty'}` : it.type, note);
      return n;
    }));

    const citiesVisited = config.cities.filter((x) => x.status === 'visited').length;
    const stats = config.travelStats.map((s) => (s.label === 'Cities Visited' ? { ...s, value: String(citiesVisited) } : s));
    if (storyOn()) stats.push({ label: JT.magnetsStat, value: `${journal.magnets().have}/${journal.magnets().total}` });
    else stats.push({ label: 'Stickers Collected', value: `${state.collectedCount}/${state.total}` });
    stats.push({ label: 'Postcards Snapped', value: String(photos.length) });
    if (side.length) stats.push({ label: 'Quests Cleared', value: `${questsCleared}/${side.length}` });
    const statList = el('div', { class: 'tstats' }, stats.map((s) => el('div', { class: 'tstat' }, el('span', { class: 'muted', text: s.label }), el('span', { class: 'gold', text: s.value }))));

    const skills = el('div', { class: 'skills' }, config.skills.map((s) => el('div', { class: 'skill' },
      el('span', { class: 'skill-emo', 'aria-hidden': 'true', text: s.emoji }),
      el('div', { class: 'skill-info' },
        el('div', { class: 'skill-name' }, el('span', { text: s.name }), el('span', { class: 'gold small', text: `Lv.${s.level}` })),
        el('div', { class: 'skill-bar', 'aria-label': `${s.level} of ${s.maxLevel}`, text: '▰'.repeat(s.level) + '▱'.repeat(Math.max(0, s.maxLevel - s.level)) }),
        el('div', { class: 'muted small', text: s.desc })))));

    const feats = storyOn() ? journal.feats() : state.feats();
    const owner = storyOn() ? withGameAchievements(config.achievements, journal.achievements(), JT.achievementInGame, ACHIEVEMENT_ICONS) : config.achievements;
    const achList = [
      ...feats.map((f) => ({ icon: f.unlocked ? f.icon : '🔒', name: f.name, description: f.description, locked: !f.unlocked, date: f.unlocked ? 'Unlocked in-game' : '', game: true })),
      ...owner,
    ];
    const achievements = el('div', { class: 'ach-grid' }, achList.map((a) => el('div', { class: `ach${a.locked ? ' locked' : ''}${a.game ? ' game' : ''}` },
      el('span', { class: 'ach-ico', 'aria-hidden': 'true', text: a.icon }),
      el('div', {},
        el('div', { class: 'ach-name', text: a.name }),
        el('div', { class: 'muted small', text: a.description }),
        a.date ? el('div', { class: 'small green', text: a.date }) : null))));

    const w = config.weather;
    const weather = el('div', { class: 'weather' },
      el('span', { class: 'w-ico', 'data-w': 'icon', 'aria-hidden': 'true', text: w.icon }),
      el('div', {},
        el('div', { class: 'w-temp px', 'data-w': 'temp', text: w.temp }),
        el('div', { class: 'small', 'data-w': 'desc', text: w.description }),
        el('div', { class: 'small muted', 'data-w': 'loc', text: w.location })));
    fetchWeather().then((data) => { if (data && weather.isConnected) paintWeather(weather, data); });

    let confirming = false;
    const resetWrap = el('div', { class: 'save-row' });
    const paintSave = () => {
      clear(resetWrap);
      if (!confirming) {
        resetWrap.append(
          el('button', { type: 'button', class: 'btn', text: '💾 SAVE GAME', onclick: () => onSave() }),
          el('button', { type: 'button', class: 'btn danger', text: '↺ RESET PROGRESS', onclick: () => { confirming = true; audio.play('cursor'); paintSave(); } }));
      } else {
        resetWrap.append(
          el('span', { class: 'small', text: 'Erase all stickers, quests, postcards, bag, XP and position?' }),
          el('button', { type: 'button', class: 'btn danger', text: 'YES, RESET', onclick: () => { confirming = false; onReset(); render(); } }),
          el('button', { type: 'button', class: 'btn ghost', text: 'NO', onclick: () => { confirming = false; audio.play('back'); paintSave(); } }));
      }
    };
    paintSave();

    const section = (title, ...kids) => el('section', { class: 'tc-sec' }, el('h4', { class: 'px', text: title }), ...kids);
    const badgeCase = storyOn() ? renderStampCase() : renderBadgeCase();
    body.append(card,
      badgeCase ? section(storyOn() ? JT.stampsHead : 'TRAVEL BADGES', badgeCase) : null,
      storyOn() ? section(JT.movesHead, renderCarryOn())
        : (config.arcs || []).length ? section('ACTIVE BATTLE STYLE & MOVES', renderLoadout(loadoutOf(), { compact: true })) : null,
      titleRow ? section('TITLES', titleRow) : null, el('div', { class: 'tc-cols' },
      el('div', {},
        section('EQUIPMENT', equip),
        section(`BAG (${bagUsed}/${Math.max(bagUsed, config.inventoryMax || bagUsed)})`, inventory,
          el('p', { class: 'small muted bag-note', text: 'Tap a snack to eat it — restores HP & STA.' })),
        section('TRAVEL STATS', statList),
        section('LIVE WEATHER', weather)),
      el('div', {},
        section('SKILL TREE', skills),
        section('ACHIEVEMENTS', achievements),
        section('SAVE DATA', resetWrap))));
  }

  // Open / close: the panel fades in, and steps out in 140 ms (css .menu.is-closing)
  // rather than vanishing; a re-open during the exit takes the menu straight back.
  let isOpen = false;
  let closeTimer = 0;
  function open(which = tab) {
    lastFocus = document.activeElement;
    clearTimeout(closeTimer);
    root.classList.remove('is-closing');
    isOpen = true;
    root.hidden = false;
    requestAnimationFrame(() => { if (isOpen) root.classList.add('is-open'); });
    audio.play('select');
    lastPick = { id: null, at: 0 };
    select(which, { entering: true });
    root.querySelector(`[data-tab="${which}"]`)?.focus({ preventScroll: true });
    syncNotesBadge();
  }

  function close(sound = true) {
    if (!isOpen) return;
    isOpen = false;
    root.classList.remove('is-open');
    root.classList.add('is-closing');
    clearTimeout(closeTimer);
    closeTimer = setTimeout(() => { if (!isOpen) { root.hidden = true; root.classList.remove('is-closing'); } }, 140);
    mapObserver?.disconnect();
    mapObserver = null;
    tooltip.hidden = true;
    if (sound) audio.play('back');
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  }

  // Lightweight focus trap: Tab / Shift+Tab cycle inside the menu dialog
  const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
  function trapTab(e) {
    const items = [...panel.querySelectorAll(FOCUSABLE)].filter((n) => !n.closest('[hidden]') && n.getClientRects().length > 0);
    e.preventDefault();
    if (!items.length) { body.focus({ preventScroll: true }); return; }
    const i = items.indexOf(document.activeElement);
    const next = i < 0
      ? (e.shiftKey ? items[items.length - 1] : items[0])
      : items[(i + (e.shiftKey ? items.length - 1 : 1)) % items.length];
    next.focus();
  }

  return {
    get open() { return isOpen; },
    get tab() { return tab; },
    show: open,
    close,
    refresh: rerender, // keeps the scroll position (bag use, new postcards…)
    selectSticker(id) { selected = id; filter = 'ALL'; dexView = 'stickers'; },
    confirm() { /* buttons handle themselves */ },
    back() { close(); },
    onKey(e) {
      if (e.code === 'Tab') { trapTab(e); return true; }
      if (e.code === 'Escape' || e.code === 'KeyX') { e.preventDefault(); close(); return true; }
      if (e.code === 'KeyM') { e.preventDefault(); if (tab === 'map') close(); else select('map'); return true; }
      if (e.code === 'KeyQ') { e.preventDefault(); if (tab === 'quests') close(); else select('quests'); return true; }
      if (/^Digit[1-6]$/.test(e.code)) { e.preventDefault(); select(TABS[Number(e.code.slice(5)) - 1].id); return true; }
      return false;
    },
  };
}
