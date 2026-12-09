// ═══════════════════════════════════════════════
// MAIN — boots the overworld and wires the game
// engine to the HUD, dialogue, sticker fanfare,
// START menu, Fly transitions and saving.
// ═══════════════════════════════════════════════

import config from '../data/config.js';
import { buildWorld } from './game/world.js';
import { buildStickers, REGION_LABEL } from './game/stickers.js';
import { createGameState, XP_REWARD } from './game/state.js';
import { createRenderer } from './game/renderer.js';
import { createParticles } from './game/particles.js';
import { createInput, isModifiedKey, isTypingTarget } from './game/input.js';
import { createEngine } from './game/engine.js';
import { audio } from './game/audio.js';
import { makeCharacterSheet, makePlane, CHAR_W, CHAR_H } from './game/sprites.js';
import { TILE } from './game/tiles.js';
import { $ } from './ui/dom.js';
import { initTheme, toggleTheme, getTheme, onThemeChange } from './ui/theme.js';
import { initToast, showToast } from './ui/toast.js';
import { createDialogue } from './ui/dialogue.js';
import { createStickerModal } from './ui/stickerModal.js';
import { createMenu } from './ui/menu.js';
import { createFly } from './ui/fly.js';
import { renderTerrain, createMinimap } from './ui/minimap.js';

// ── 1. Theme first (no flash) ──
initTheme(config.site.defaultTheme);

// ── 2. World + data ──
const world = buildWorld();
const stickers = buildStickers(config.magnets);
const stickerById = new Map(stickers.map((s) => [s.id, s]));
for (const ws of world.stickers) Object.assign(ws, stickerById.get(ws.id));

const storage = (() => { try { return window.localStorage; } catch { return null; } })();
const state = createGameState({
  storage,
  stickers,
  spawn: world.spawn,
  isWalkable: (x, y) => world.inBounds(x, y) && !world.isSolid(x, y),
});
state.load();
audio.setMuted(!!state.setting('muted'));

// ── 3. Core systems ──
const canvas = $('#world');
const renderer = createRenderer(canvas, world);
renderer.resize();
const particles = createParticles();
const dialogue = createDialogue($('#dialogue'), audio);
const stickerModal = createStickerModal($('#sticker-modal'), audio);
const fly = createFly($('#fly'), makePlane(), audio);
initToast($('#toast'));

const terrain = renderTerrain(world);
const minimap = createMinimap($('#minimap'), world, terrain);

function mode() {
  if (fly.busy) return 'fly';
  if (stickerModal.open) return 'modal';
  if (dialogue.open) return 'dialog';
  if (menu.open) return 'menu';
  return 'play';
}
function topLayer() {
  const m = mode();
  return m === 'modal' ? stickerModal : m === 'dialog' ? dialogue : m === 'menu' ? menu : null;
}

// UI layers get keys first; handled keys never reach the game input.
// (Registered before createInput so it runs first on the same event.)
window.addEventListener('keydown', (e) => {
  audio.unlock();
  if (isModifiedKey(e) || isTypingTarget(e.target)) return;
  const m = mode();
  if (m === 'play') return;
  if (m === 'fly') { if (e.code !== 'Tab') e.preventDefault(); e.stopImmediatePropagation(); return; }
  // Unhandled keys (Tab, Enter on a focused button…) keep their browser default
  topLayer()?.onKey(e);
  e.stopImmediatePropagation();
});

const input = createInput({
  canvas,
  mode,
  on: {
    gesture: () => audio.unlock(),
    action: () => engine.interact(),
    menu: () => openMenu(),
    map: () => openMenu('map'),
    runToggle: () => {
      const on = !state.setting('autoRun');
      state.setting('autoRun', on);
      showToast('👟', on ? 'Running Shoes: ON (hold Shift to walk)' : 'Running Shoes: OFF (hold Shift to run)', 1800);
    },
    tap: (cx, cy) => {
      const t = renderer.screenToTile(cx, cy);
      engine.walkTo(t.x, t.y);
    },
    uiConfirm: () => topLayer()?.confirm(),
    uiBack: () => topLayer()?.back(),
  },
});
input.bindPad($('#touch'));

// ── 4. HUD ──
const pillFace = $('#pill-face');
const playerSheet = makeCharacterSheet('youssef');
pillFace.getContext('2d').drawImage(playerSheet, 0, 0, CHAR_W, CHAR_H, 0, 0, CHAR_W, CHAR_H);

function updateHud() {
  const lv = state.levelInfo;
  $('#pill-lv').textContent = `LV ${lv.level}`;
  $('#pill-xp').style.width = `${Math.round((lv.into / lv.need) * 100)}%`;
  $('#dex-count').textContent = `${state.collectedCount}/${state.total}`;
  $('#btn-dex').classList.toggle('is-complete', state.collectedCount === state.total);
}
state.onChange(updateHud);
updateHud();

let bannerTimer = 0;
function showBanner(zone, isNew) {
  const b = $('#zone-banner');
  b.querySelector('.zb-name').textContent = zone.name;
  b.querySelector('.zb-sub').textContent = isNew ? `${zone.sub} · NEW!` : zone.sub;
  b.classList.remove('is-on');
  void b.offsetWidth;
  b.classList.add('is-on');
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => b.classList.remove('is-on'), 2600);
}

// The pixel SVG icons live in index.html; CSS shows the right one
// from aria-pressed (sound) and data-theme (day / night).
function paintSoundBtn() {
  const btn = $('#btn-sound');
  const label = audio.muted ? 'Unmute sound' : 'Mute sound';
  btn.setAttribute('aria-label', label);
  btn.title = label;
  btn.setAttribute('aria-pressed', audio.muted ? 'true' : 'false');
}
function paintThemeBtn(theme = getTheme()) {
  const btn = $('#btn-theme');
  const label = theme === 'night' ? 'Switch to Day' : 'Switch to Night';
  btn.setAttribute('aria-label', label);
  btn.title = label;
}
paintSoundBtn();
paintThemeBtn();
onThemeChange(paintThemeBtn);

$('#btn-sound').addEventListener('click', () => {
  audio.unlock();
  audio.setMuted(!audio.muted);
  state.setting('muted', audio.muted);
  paintSoundBtn();
  audio.play('cursor');
});
$('#btn-theme').addEventListener('click', () => {
  const t = toggleTheme();
  audio.play('select');
  showToast(t === 'night' ? '🌙' : '☀️', t === 'night' ? 'Night falls over the world…' : 'Good morning, traveller!', 1600);
});
$('#btn-dex').addEventListener('click', () => openMenu('dex'));
$('#btn-map').addEventListener('click', () => openMenu('map'));
$('#btn-menu').addEventListener('click', () => openMenu());
$('#trainer-pill').addEventListener('click', () => openMenu('trainer'));
$('#minimap-btn').addEventListener('click', () => openMenu('map'));

// ── 5. Menu ──
const menu = createMenu({
  root: $('#menu'),
  config, stickers, state, world, terrain, audio,
  portrait: () => {
    const c = document.createElement('canvas');
    c.width = CHAR_W; c.height = CHAR_H;
    c.className = 'tc-sprite';
    c.setAttribute('aria-hidden', 'true');
    c.getContext('2d').drawImage(playerSheet, 0, 0, CHAR_W, CHAR_H, 0, 0, CHAR_W, CHAR_H);
    return c;
  },
  getPlayer: () => engine.player,
  onFly: (fp) => flyTo(fp),
  onSave: () => saveGame(),
  onReset: () => {
    state.reset();
    engine.teleport(world.spawn.x, world.spawn.y, 'down');
    audio.play('back');
    showToast('↺', 'Progress reset. A fresh adventure begins in Ottawa!', 2400);
  },
  onPreview: (s) => stickerModal.show(s, { preview: true }),
});

function openMenu(tab) {
  if (mode() !== 'play') return;
  input.clear();
  menu.show(tab);
  syncMode();
}

function saveGame() {
  const p = engine.player;
  state.setPos(p.x, p.y, p.dir);
  const ok = state.save();
  audio.play('save');
  showToast('💾', ok ? 'YOUSSEF saved the game!' : 'Saving is unavailable in this browser — progress lasts this session.', 2200, ok ? 'good' : '');
}

function flyTo(fp) {
  return engine.withPause(() => fly.run(`FLYING TO ${fp.name.toUpperCase()}…`, () => engine.teleport(fp.x, fp.y, 'down')))
    .then(() => state.save());
}

// ── 6. Story & encounters ──
const ENCOUNTERS = {
  'PACIFIC COAST': ['A wild RACCOON rummaged through your backpack!', 'A wild BANANA SLUG appeared! It is… very slow.', 'A wild BALD EAGLE circled overhead.', 'A wild SEAGULL eyed your fish & chips.'],
  'ROCKY MOUNTAINS': ['A wild MOUNTAIN GOAT watched from a ledge.', 'A wild ELK bugled across the valley!'],
  'EASTERN CANADA': ['A wild CANADA GOOSE hissed at you!', 'A wild BEAVER is busy building a dam.', 'A wild POUTINE appeared! It\'s super effective.', 'A wild CHIPMUNK stole a trail-mix almond.'],
  'THE MARITIMES': ['A wild LOBSTER clicked its claws!', 'A wild PUFFIN waddled by.', 'A wild FOG BANK rolled in off the Atlantic.'],
  'ATLANTIC CROSSING': ['A wild SEA TURTLE paddled under the pier.', 'A wild DOLPHIN leapt beside the boardwalk!'],
  'WESTERN EUROPE': ['A wild BICYCLE BELL rang! Amsterdam reflexes activated.', 'A wild BAGUETTE appeared!', 'A wild CROISSANT restored 15 HP!', 'A wild STROOPWAFEL restored 10 HP!'],
  'SWISS ALPS': ['A wild MARMOT whistled from a rock.', 'A wild COW with a bell jingled past.', 'A wild FONDUE POT bubbled invitingly.'],
  MEDITERRANEAN: ['A wild GECKO sunbathed on a warm wall.', 'A wild SARDINE ESPETO appeared! +25 HP.', 'A wild VESPA zoomed past.', 'A wild GELATO dripped on your shoe.', 'A wild CICADA chorus started up.'],
  MOROCCO: ['A wild STRAY CAT demanded a head scratch.', 'A wild MINT TEA appeared! +20 HP.', 'A wild CAMEL looked deeply unimpressed.', 'A wild STORK nested on a minaret.'],
};
let lastEncounter = 0;

const REGION_DONE = {
  CANADA: ['★ CANADA COMPLETE! ★', 'From Tofino\'s surf to Halifax\'s lighthouse — all 7 Canadian stickers are in the Stickerdex!', `Bonus: +${XP_REWARD.region} XP.`],
  EUROPE: ['★ EUROPE COMPLETE! ★', 'Canals, Alps, the Riviera and Andalusia — all 13 European stickers collected!', `Bonus: +${XP_REWARD.region} XP.`],
  AFRICA: ['★ MOROCCO COMPLETE! ★', 'Larache and Rabat are both in the Stickerdex. Marhba!', `Bonus: +${XP_REWARD.region} XP.`],
};

const hooks = {
  async collect(sticker) {
    const res = state.collect(sticker.id);
    if (!res.isNew) return;
    menu.selectSticker(sticker.id); // the Stickerdex opens on the newest sticker
    audio.play('itemGet');
    particles.burst(sticker.x * TILE + 8, sticker.y * TILE + 4, sticker.status === 'planned' ? '#9cf0fa' : '#ffe48a');
    if (res.leveledUp) setTimeout(() => audio.play('levelUp'), 1300);
    await stickerModal.show(sticker, res);
    if (res.regionCompleted) {
      audio.play('region');
      await dialogue.say(REGION_DONE[res.regionCompleted] || [`${REGION_LABEL[res.regionCompleted]} COMPLETE!`]);
    }
    if (res.allComplete) {
      audio.play('master');
      await dialogue.say([
        '🏆 STICKERDEX MASTER! 🏆',
        `All ${state.total} city stickers collected. YOUSSEF's travel journal is complete…`,
        '…until the next trip. Thanks for exploring! Press M any time to revisit the world.',
      ], 'PROF. ATLAS');
    }
    menu.refresh();
  },

  async npc(npc) {
    const boat = Number.isInteger(npc.ferryIndex) ? world.ferries[npc.ferryIndex] : null;
    if (boat) return hooks.ferry(boat, npc);
    let lines = npc.lines;
    if (npc.id === 'prof') {
      const n = state.collectedCount;
      if (n === state.total) lines = ['YOUSSEF! A complete Stickerdex — 22 out of 22! I\'m speechless.', 'Every city, every memory. Now… where to next?'];
      else if (n > 0) lines = [`Ah, YOUSSEF! Your Stickerdex shows ${n}/${state.total} stickers. Splendid!`, ...npc.lines.slice(2)];
    }
    await dialogue.say(lines, npc.name);
  },

  async sign(sign) {
    await dialogue.say(sign.text);
  },

  async building(b) {
    await dialogue.say(b.info, b.name ? b.name.toUpperCase() : undefined);
  },

  async ferry(f, captain) {
    const pages = captain ? [...captain.lines, f.prompt] : [f.prompt];
    const choice = await dialogue.ask(pages, ['YES', 'NO'], captain ? captain.name : 'FERRY');
    if (choice !== 0) {
      await dialogue.say(captain ? 'No rush. The pier walks east across the ocean too — mind the gulls!' : 'The ferry bobs gently at the pier.', captain?.name);
      return;
    }
    await fly.run(`SAILING TO ${f.dest}…`, () => engine.teleport(f.to.x, f.to.y, f.to.dir), { sound: 'horn', vehicle: 'boat' });
    state.save();
  },

  zone(zone) {
    const isNew = state.discover(zone.name);
    showBanner(zone, isNew);
    if (isNew && booted) {
      const r = state.addXp(XP_REWARD.zone);
      if (r.leveledUp) { audio.play('levelUp'); showToast('⬆', `LEVEL UP! YOUSSEF is now LV ${r.level}!`, 2200, 'good'); }
    }
  },

  grass(x, y) {
    audio.play('rustle', 60);
    const now = performance.now();
    if (now - lastEncounter < 5000 || Math.random() > 0.16) return;
    lastEncounter = now;
    const region = world.regionZoneAt(x, y)?.name || 'EASTERN CANADA';
    const pool = ENCOUNTERS[region] || ENCOUNTERS['EASTERN CANADA'];
    const i = Math.floor(Math.random() * pool.length);
    const isNew = state.encounter(`${region}:${i}`);
    const r = state.addXp(XP_REWARD.grass);
    audio.play('encounter');
    engine.showEmote('!', 0.8);
    showToast('🌿', `${pool[i]}  +${XP_REWARD.grass} XP${isNew ? ' · NEW!' : ''}`, 2600);
    if (r.leveledUp) { audio.play('levelUp'); showToast('⬆', `LEVEL UP! YOUSSEF is now LV ${r.level}!`, 2200, 'good'); }
  },
};

// Mirrors the UI mode on <body> so CSS can hide HUD bits under overlays
function syncMode() {
  const m = mode();
  if (document.body.dataset.mode !== m) document.body.dataset.mode = m;
}

// Runs after each engine frame on the engine's single rAF loop, which
// already stops while the tab is hidden. The minimap redraws at ~10 fps.
let mmLast = -Infinity;
function onFrame(now) {
  syncMode();
  if (now - mmLast < 100) return;
  mmLast = now;
  minimap.draw(engine.player, state.collectedSet, now / 1000);
}

let booted = false;
const engine = createEngine({ world, state, renderer, particles, input, audio, hooks, blocked: () => mode() !== 'play', onFrame });

// ── 7. Resize / save lifecycle ──
let resizeRaf = 0;
window.addEventListener('resize', () => {
  cancelAnimationFrame(resizeRaf);
  resizeRaf = requestAnimationFrame(() => renderer.resize());
});
const persist = () => { const p = engine.player; state.setPos(p.x, p.y, p.dir); state.save(); };
setInterval(persist, 8000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') persist(); });
window.addEventListener('pagehide', persist);

// ── 8. Go! ──
syncMode();
engine.start();
requestAnimationFrame(() => {
  $('#boot')?.classList.add('is-done');
  setTimeout(() => $('#boot')?.remove(), 700);
});
booted = true;

if (!state.data.introSeen) {
  setTimeout(() => {
    engine.withPause(() => dialogue.say([
      'Welcome to the TRAVEL JOURNAL overworld! I\'m PROF. ATLAS.',
      'YOUSSEF has stuck 22 CITY STICKERS around the world: GOLD for places visited, CYAN for the 2026 trip.',
      'Walk with WASD / arrows (or click a tile), SPACE to talk, M for the map & FLY. Go collect them all!',
    ], 'PROF. ATLAS')).then(() => state.setIntroSeen());
  }, 700);
} else {
  setTimeout(() => showToast('📍', config.site.welcomeMessage, 1800), 800);
}

// Debug handle for tests & the console — only with ?debug in the URL
if (new URLSearchParams(window.location.search).has('debug')) {
  Object.defineProperty(window, '__travels', { value: { world, state, engine, renderer, menu }, configurable: true });
}
