// ═══════════════════════════════════════════════
// MAIN — boots the overworld and wires the game
// engine to the HUD, dialogue, sticker fanfare,
// START menu, Fly transitions and saving — plus
// side quests, the A7III camera, wild encounters,
// the bag, regional music and building stories.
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
import { makeCharacterSheet, makePlane, makeRivalSprite, CHAR_W, CHAR_H } from './game/sprites.js';
import { TILE, G } from './game/tiles.js';
import { $ } from './ui/dom.js';
import { initTheme, toggleTheme, getTheme, onThemeChange } from './ui/theme.js';
import { initToast, showToast } from './ui/toast.js';
import { createDialogue } from './ui/dialogue.js';
import { createStickerModal } from './ui/stickerModal.js';
import { createMenu } from './ui/menu.js';
import { createFly } from './ui/fly.js';
import { createEncounter } from './ui/encounter.js';
import { createCamera } from './ui/camera.js';
import { createDuel } from './ui/duel.js';
import { renderTerrain, createMinimap } from './ui/minimap.js';

// ── 1. Theme first (no flash) ──
initTheme(config.site.defaultTheme);

// ── 2. World + data ──
const world = buildWorld();
const stickers = buildStickers(config.magnets);
const stickerById = new Map(stickers.map((s) => [s.id, s]));
for (const ws of world.stickers) Object.assign(ws, stickerById.get(ws.id));

const sideQuests = config.sideQuests || [];
const questById = new Map(sideQuests.map((q) => [q.id, q]));
const wildlife = config.wildlife || [];
const itemById = new Map((config.inventory || []).map((i) => [i.id, i]));

const storage = (() => { try { return window.localStorage; } catch { return null; } })();
const state = createGameState({
  storage,
  stickers,
  spawn: world.spawn,
  isWalkable: (x, y) => world.inBounds(x, y) && !world.isSolid(x, y),
  sideQuests,
  inventory: config.inventory || [],
  wildlife,
});
state.load();
audio.setMuted(!!state.setting('muted'));
audio.setMusicEnabled(state.setting('music') !== false);

// ── 3. Core systems ──
const canvas = $('#world');
const renderer = createRenderer(canvas, world);
renderer.resize();
const particles = createParticles();
const dialogue = createDialogue($('#dialogue'), audio);
const stickerModal = createStickerModal($('#sticker-modal'), audio);
const fly = createFly($('#fly'), makePlane(), audio);
const encounter = createEncounter($('#encounter'), audio);
const camera = createCamera($('#camera-fx'), audio);
const duel = createDuel($('#duel'), audio);
initToast($('#toast'));

const terrain = renderTerrain(world);
const minimap = createMinimap($('#minimap'), world, terrain);

// Overlay priority: the topmost layer owns the keyboard
function mode() {
  if (fly.busy) return 'fly';
  if (duel.open) return 'duel';
  if (camera.open) return 'camera';
  if (encounter.open) return 'encounter';
  if (stickerModal.open) return 'modal';
  if (dialogue.open) return 'dialog';
  if (menu.open) return 'menu';
  return 'play';
}
function topLayer() {
  switch (mode()) {
    case 'duel': return duel;
    case 'camera': return camera;
    case 'encounter': return encounter;
    case 'modal': return stickerModal;
    case 'dialog': return dialogue;
    case 'menu': return menu;
    default: return null;
  }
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
    camera: () => takePhoto(),
    quests: () => openMenu('quests'),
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
const pillStatus = $('#pill-status');
const playerSheet = makeCharacterSheet('youssef');
const playerBootSheet = makeCharacterSheet('youssef_boot'); // Achilles walking boot
const currentSheet = () => (state.isInjured ? playerBootSheet : playerSheet);

/** One standing frame of Youssef as a tiny 16×20 canvas (row: 0 down · 1 up · 2 left · 3 right). */
function playerFrameCanvas(sheet = playerSheet, row = 0) {
  const c = document.createElement('canvas');
  c.width = CHAR_W; c.height = CHAR_H;
  c.getContext('2d').drawImage(sheet, 0, row * CHAR_H, CHAR_W, CHAR_H, 0, 0, CHAR_W, CHAR_H);
  return c;
}
/** The duel's player sprite: Youssef's real pixel art, pre-injury, seen from behind (the `up` row). */
const makePlayerDuelCanvas = () => playerFrameCanvas(playerSheet, 1);

// Trainer pill face + BOOT badge: redrawn only when the boot goes on / off
let lastInjured = null;
function updatePillFace() {
  const injured = !!state.isInjured;
  if (injured === lastInjured) return;
  lastInjured = injured;
  const g = pillFace.getContext('2d');
  g.clearRect(0, 0, pillFace.width, pillFace.height);
  g.drawImage(currentSheet(), 0, 0, CHAR_W, CHAR_H, 0, 0, CHAR_W, CHAR_H);
  if (pillStatus) pillStatus.hidden = !injured;
  $('#trainer-pill')?.setAttribute('aria-label', injured ? 'Open Trainer Card (injured: walking boot)' : 'Open Trainer Card');
}

// Live stamina gauge: the DOM is only touched when the rounded % changes
const pillSta = $('#pill-sta');
let staShown = -1;
function updateStaminaBar() {
  if (!pillSta) return;
  const pct = Math.round((state.stamina / state.maxStamina) * 100);
  if (pct === staShown) return;
  staShown = pct;
  pillSta.style.width = `${pct}%`;
  pillSta.parentElement?.classList.toggle('is-low', pct <= 25);
}

function updateHud() {
  const lv = state.levelInfo;
  $('#pill-lv').textContent = `LV ${lv.level}`;
  $('#pill-xp').style.width = `${Math.round((lv.into / lv.need) * 100)}%`;
  $('#dex-count').textContent = `${state.collectedCount}/${state.total}`;
  $('#btn-dex').classList.toggle('is-complete', state.collectedCount === state.total);
  updateStaminaBar();
  updatePillFace();
}
state.onChange(updateHud);
updateHud();

// HUD quest tracker: active quest + its next step
const tracker = $('#quest-tracker');
function updateQuestTracker() {
  if (!tracker) return;
  const nameEl = tracker.querySelector('.qt-name');
  const stepEl = tracker.querySelector('.qt-step');
  if (state.setting('hudQuest') === false || !sideQuests.length) { tracker.hidden = true; return; }
  const id = state.activeQuestId;
  const quest = id ? questById.get(id) : null;
  let name, step, label;
  if (!quest) {
    name = 'All Quests Complete! ★';
    step = `${state.titles.length} titles earned · press Q`;
    label = 'All side quests complete — open Quests';
  } else {
    const p = state.questProgress(id);
    name = `${quest.name} ${p.done}/${p.total}`;
    step = p.nextStep ? p.nextStep.label : '★ Complete!';
    label = `Active quest: ${quest.name}, ${p.done} of ${p.total} steps. ${p.nextStep ? `Next: ${p.nextStep.label}.` : ''} Open Quests`;
  }
  if (nameEl && nameEl.textContent !== name) nameEl.textContent = name;
  if (stepEl && stepEl.textContent !== step) stepEl.textContent = step;
  tracker.setAttribute('aria-label', label);
  tracker.title = `${label} (Q)`;
  tracker.classList.toggle('is-done', !quest); // ✓ instead of ○ once every quest is cleared
  tracker.hidden = false;
}
state.onChange(updateQuestTracker);
updateQuestTracker();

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
// from aria-pressed (sound / music) and data-theme (day / night).
function paintSoundBtn() {
  const btn = $('#btn-sound');
  const label = audio.muted ? 'Unmute sound' : 'Mute sound';
  btn.setAttribute('aria-label', label);
  btn.title = label;
  btn.setAttribute('aria-pressed', audio.muted ? 'true' : 'false');
}
// Same convention as the sound button: aria-pressed="true" = music muted
function paintMusicBtn() {
  const btn = $('#btn-music');
  if (!btn) return;
  const off = !audio.musicEnabled;
  const label = off ? 'Play music' : 'Mute music';
  btn.setAttribute('aria-label', label);
  btn.title = label;
  btn.setAttribute('aria-pressed', off ? 'true' : 'false');
}
function paintThemeBtn(theme = getTheme()) {
  const btn = $('#btn-theme');
  const label = theme === 'night' ? 'Switch to Day' : 'Switch to Night';
  btn.setAttribute('aria-label', label);
  btn.title = label;
}
paintSoundBtn();
paintMusicBtn();
paintThemeBtn();
onThemeChange(paintThemeBtn);

$('#btn-sound').addEventListener('click', () => {
  audio.unlock();
  audio.setMuted(!audio.muted);
  state.setting('muted', audio.muted);
  paintSoundBtn();
  audio.play('cursor');
});
$('#btn-music')?.addEventListener('click', () => {
  audio.unlock();
  const on = !audio.musicEnabled;
  audio.setMusicEnabled(on);
  state.setting('music', on);
  paintMusicBtn();
  audio.play('cursor');
  showToast(on ? '♪' : '♫', on ? 'Music: ON' : 'Music: OFF', 1200);
});
$('#btn-theme').addEventListener('click', () => {
  const t = toggleTheme();
  audio.play('select');
  showToast(t === 'night' ? '🌙' : '☀️', t === 'night' ? 'Night falls over the world…' : 'Good morning, traveller!', 1600);
});
$('#btn-camera')?.addEventListener('click', () => { audio.unlock(); takePhoto(); });
tracker?.addEventListener('click', () => openMenu('quests'));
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
    const c = playerFrameCanvas(currentSheet()); // walking boot while injured
    c.className = 'tc-sprite';
    c.setAttribute('aria-hidden', 'true');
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
  onPreview: (s) => stickerModal.show(s, { preview: true, tripYear: state.tripYear, rebooked: state.isStepDone('the_comeback', 'rebook_2027') }),
  onUseItem: (itemId) => useBagItem(itemId),
  onViewPhoto: (photo) => camera.showPostcard(photo, { preview: true }),
  onTrackQuest: (questId) => {
    if (!state.setActiveQuest(questId)) return;
    audio.play('select');
    const q = questById.get(questId);
    if (q) showToast('❖', `Tracking: ${q.name}`, 1600);
  },
});

/**
 * Opening the menu mid-step waits for the step to land (and halts the walk
 * there), so an encounter or sticker can never pop up hidden behind it.
 */
function openMenu(tab) {
  if (mode() !== 'play' || engine.paused) return;
  if (engine.player.moving) { engine.afterStep(() => openMenu(tab)); return; }
  input.clear();
  menu.show(tab);
  syncMode();
}

function saveGame() {
  const p = engine.player;
  state.setPos(p.x, p.y, p.dir);
  const ok = state.save({ force: true });
  audio.play(ok ? 'save' : 'back');
  showToast('💾', ok ? 'YOUSSEF saved the game!' : 'Saving is unavailable in this browser — progress lasts this session.', 2200, ok ? 'good' : '');
}

function flyTo(fp) {
  return engine.withPause(() => fly.run(`FLYING TO ${fp.name.toUpperCase()}…`, () => engine.teleport(fp.x, fp.y, 'down')))
    .then(() => state.save());
}

// ── 6. Shared feedback helpers ──
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const playerTop = () => ({ x: engine.player.px + 8, y: engine.player.py });

function levelUp(r) {
  if (!r?.leveledUp) return;
  audio.play('levelUp');
  showToast('⬆', `LEVEL UP! YOUSSEF is now LV ${r.level}!`, 2200, 'good');
}

/** Heals / refuels with a little heart burst (buildings, tea, bag items). */
function cozy(sound = 'eat') {
  audio.play(sound);
  const p = playerTop();
  particles.hearts(p.x, p.y);
}

// ── 7. Side quests ──
/**
 * Complete a quest step with the right fanfare. Idempotent and cheap,
 * so milestone checks can call it freely. `quiet` skips sound & toasts.
 */
function advanceQuest(questId, stepId, opts) {
  return announceQuest(questId, state.completeStep(questId, stepId), opts);
}

/** Sound, particles & toasts for a completeStep() result (no-op if nothing new). */
function announceQuest(questId, res, { quiet = false } = {}) {
  if (!res.stepNew || quiet) return res;
  const quest = res.quest;
  if (res.questCompleted) {
    audio.play('questDone');
    const p = playerTop();
    particles.confetti(p.x, p.y);
    engine.showEmote('music', 1.4);
    showToast('★', `QUEST COMPLETE: ${quest.name}!  +${res.xp} XP`, 3000, 'good');
    if (res.titleUnlocked) showToast('🎖', `New title unlocked: “${res.titleUnlocked}” — equip it on your Trainer Card.`, 3000, 'good');
    levelUp(res);
  } else {
    const prog = state.questProgress(questId);
    const first = prog.done === 1;
    audio.play(first ? 'questStart' : 'select');
    showToast('❖', `${first ? 'Quest started' : 'Quest updated'}: ${quest.name} — ${res.step.label} ✓ (${prog.done}/${prog.total})`, 2800);
  }
  return res;
}

// Which continent a zone belongs to (for Proper Triangulation)
const CONTINENT_OF_ZONE = new Map(world.zones.map((z) => {
  const cx = (z.x0 + z.x1) / 2, cy = (z.y0 + z.y1) / 2;
  const c = cx < 79 ? 'CANADA' : cx >= 85 && cy >= 60 ? 'AFRICA' : cx >= 87 ? 'EUROPE' : null;
  return [z.name, c];
}));

/** Milestone-driven quest steps; safe to call any time. */
function checkAutoQuests(opts) {
  if (!sideQuests.length) return;
  const d = state.data;
  if (state.collectedCount >= 1) advanceQuest('ottawa_launch', 'first_sticker', opts);
  if (d.discovered.includes('HOPEWELL ROCKS')) advanceQuest('maritime_road', 'see_hopewell', opts);
  const continents = new Set(d.discovered.map((n) => CONTINENT_OF_ZONE.get(n)).filter(Boolean));
  const p = engine.player;
  if (continents.has('EUROPE') || (p.x >= 87 && p.y < 60)) advanceQuest('maritime_road', 'cross_atlantic', opts);
  if (continents.has('CANADA') && continents.has('EUROPE') && continents.has('AFRICA')) advanceQuest('proper_triangulation', 'three_continents', opts);
  if (d.discovered.length >= 18) advanceQuest('proper_triangulation', 'discover_18', opts);
  if (state.sightingCount >= 5) advanceQuest('proper_triangulation', 'sightings_5', opts);
  // Every snapped viewpoint counts for its quest (heals saves cut mid-postcard)
  for (const spot of world.photoSpots) {
    if (state.snappedPhotosSet.has(spot.id)) advanceQuest(spot.questId || 'a7iii_roll', spot.id, opts);
  }
}

// ── 8. Regional music ──
const CITY_MUSIC = {
  INTERLAKEN: 'ALPS', LUCERNE: 'ALPS', 'LAKE COMO': 'EUROPE', MILANO: 'EUROPE',
  TANGIER: 'MOROCCO', LARACHE: 'MOROCCO', RABAT: 'MOROCCO',
};
const REGION_MUSIC = { 'SWISS ALPS': 'ALPS', MOROCCO: 'MOROCCO', 'WESTERN EUROPE': 'EUROPE', MEDITERRANEAN: 'EUROPE' };
function musicRegionAt(x, y) {
  const city = world.cityZoneAt(x, y)?.name;
  if (city && CITY_MUSIC[city]) return CITY_MUSIC[city];
  const region = world.regionZoneAt(x, y)?.name;
  if (region && REGION_MUSIC[region]) return REGION_MUSIC[region];
  if (city === 'ATLANTIC PORT' || city === 'STRAIT OF GIBRALTAR') return 'EUROPE';
  return 'CANADA';
}

// ── 9. Bag ──
function useBagItem(itemId) {
  const r = state.useItem(itemId);
  const item = r.item || itemById.get(itemId);
  if (r.ok) {
    cozy('eat');
    const gains = [r.hpDelta ? `+${r.hpDelta} HP` : '', r.staminaDelta ? `+${r.staminaDelta} STA` : ''].filter(Boolean).join(' · ');
    showToast(item.emoji || '🍽', `${item.useText || `YOUSSEF used the ${item.name}.`} ${gains}`, 2600, 'good');
  } else if (r.reason === 'full') {
    audio.play('bump');
    showToast(item?.emoji || '🎒', 'YOUSSEF is already full of energy! Save it for later.', 2000);
  } else if (r.reason === 'empty') {
    audio.play('bump');
    showToast(item?.emoji || '🎒', `No ${item?.name || 'items'} left — locals along the way might share some.`, 2200);
  }
  menu.refresh();
  return r;
}

/** The consumable YOUSSEF has the most of (for sharing with wildlife). */
function spareSnack() {
  let best = null;
  for (const item of itemById.values()) {
    if (!Number.isFinite(item.hp) && !Number.isFinite(item.stamina)) continue;
    const n = state.bagCount(item.id);
    if (n > 0 && (!best || n > state.bagCount(best.id))) best = item;
  }
  return best;
}

// ── 10. Sony A7III camera ──

function nearbyPhotoSpot(x, y) {
  const here = world.photoSpotAt(x, y);
  if (here) return here;
  let best = null, bestD = 3;
  for (const s of world.photoSpots) {
    const d = Math.abs(s.x - x) + Math.abs(s.y - y);
    if (d <= 2 && d < bestD) { best = s; bestD = d; }
  }
  return best;
}

/**
 * C key / camera button. Pressed mid-step, the shot fires the moment that
 * step lands and the walk halts there — even with an arrow key still held.
 */
function takePhoto() {
  if (mode() !== 'play') return;
  if (engine.player.moving) { engine.afterStep(() => takePhoto()); return; }
  if (engine.paused) return;
  engine.withPause(() => snapPhoto());
}

async function snapPhoto(forcedSpot = null) {
  const p = engine.player;
  const spot = forcedSpot || nearbyPhotoSpot(p.x, p.y);
  if (spot) p.dir = spot.dir;
  p.frame = 0;

  engine.renderCleanFrame();
  const thumb = renderer.capturePostcard(240, 160);
  audio.play('shutter');
  camera.flash();
  engine.showEmote('camera', 1);

  const zoneName = world.cityZoneAt(p.x, p.y)?.name || world.regionZoneAt(p.x, p.y)?.name || engine.zone || 'THE WILD';
  const night = getTheme() === 'night';
  const photo = spot
    ? {
      spotId: spot.id,
      title: spot.subject.replace(/^the /, 'The '),
      city: spot.city,
      zone: zoneName,
      caption: `${spot.subject.replace(/^the /, 'The ')}, ${spot.city.charAt(0)}${spot.city.slice(1).toLowerCase()} — shot on the Sony A7III${night ? ' after dark' : ''}.`,
    }
    : {
      spotId: null,
      title: `Candid · ${zoneName}`,
      city: world.cityZoneAt(p.x, p.y)?.name || '',
      zone: zoneName,
      caption: night ? `A quiet night in ${zoneName}.` : `Wandering through ${zoneName}.`,
    };
  const res = state.savePhoto({ ...photo, x: p.x, y: p.y, theme: getTheme(), at: Date.now(), thumb });

  if (spot) {
    // Record the quest step now (saved with the photo); celebrate after the card
    const questId = spot.questId || 'a7iii_roll';
    const step = state.completeStep(questId, spot.id);
    await wait(260); // let the flash land before the card slides in
    audio.play('photoSpot');
    if (res.photo) await camera.showPostcard(res.photo, { isNewSpot: res.isNewSpot, xp: res.xp });
    levelUp(res);
    announceQuest(questId, step);
  } else {
    showToast('📷', `Postcard snapped in ${zoneName}! Saved to Postcards.${res.xp ? `  +${res.xp} XP` : ''}`, 2400);
    levelUp(res);
  }
  menu.refresh();
}

// ── 11. Story, buildings, NPCs & encounters ──
let lastEncounter = 0;
let lastTrailBump = 0;

const REGION_DONE = {
  CANADA: ['★ CANADA COMPLETE! ★', 'From Tofino\'s surf to Halifax\'s lighthouse — all 7 Canadian stickers are in the Stickerdex!', `Bonus: +${XP_REWARD.region} XP.`],
  EUROPE: ['★ EUROPE COMPLETE! ★', 'Canals, Alps, the Riviera and Andalusia — all 13 European stickers collected!', `Bonus: +${XP_REWARD.region} XP.`],
  AFRICA: ['★ MOROCCO COMPLETE! ★', 'Larache and Rabat are both in the Stickerdex. Marhba!', `Bonus: +${XP_REWARD.region} XP.`],
};

// HP is a cozy travel stat: small knocks, never a game over (floor: 15 HP)
const PLUNGE_HP = 15;
const BUMP_HP = 5;

/** The wetsuit-free Pacific plunge (Tofino surf shack + surfer). */
async function pacificPlunge(prompt, speaker) {
  const choice = await dialogue.ask(prompt, ['YES', 'NO'], speaker);
  if (choice !== 0) {
    await dialogue.say('Smart. Probably. The crew boos you lovingly from the water.', speaker);
    return;
  }
  audio.play('splash');
  const p = playerTop();
  particles.splash(p.x, p.y + 12);
  engine.showEmote('shiver', 2.2);
  const lost = state.damageHp(PLUNGE_HP);
  await wait(700);
  await dialogue.say([
    'SPLASH! The Pacific is 11°C. Your soul briefly left your body.',
    `${lost ? `The icy chill bites: -${lost} HP.` : 'The icy chill bites — luckily you\'re already numb.'} Teeth chattering: confirmed. Legend status: also confirmed.`,
    'You sprint back to the Cox Bay bonfire to thaw out. Warm up with Mint Tea or a snack from the Bag!',
  ], speaker);
  engine.showEmote('shiver', 1.2);
  advanceQuest('pacific_crew', 'tofino_plunge');
}

// ── The Comeback (2026 → 2027): Achilles → surgery → boot → rehab → rebook ──
const REST_HP = 35;
const REST_STA = 20;
const BOOT_RUN_HINT = "Can't run in the walking boot! Clear physio at Ottawa Ortho Clinic first.";

/** Act 2a — resting at home in the walking boot. */
async function homeRecovery(name) {
  await dialogue.say([
    'Home in Ottawa with your foot propped up on pillows and an ice pack. Cancelling the 2026 flights stung…',
    'Your phone buzzes nonstop — Aya, the Pacific crew, family in Morocco, and your lab mates all checking in. Rest restored some strength!',
  ], name);
  // Stamina first (no save), then healHp() persists + emits both for the HUD.
  // The toast reports only what was really gained (the boot caps STA at 40).
  const staGain = Math.round(state.recoverStamina(REST_STA));
  const hpGain = Math.round(state.healHp(REST_HP));
  cozy('eat');
  const gains = [hpGain > 0 ? `+${hpGain} HP` : '', staGain > 0 ? `+${staGain} STA` : ''].filter(Boolean);
  showToast('🛋', gains.length ? `Rest & ice: ${gains.join(' · ')}` : 'Rest & ice: already rested up', 2200, 'good');
  const res = advanceQuest('the_comeback', 'rehab_rest');
  if (!res.stepNew) state.save({ force: true });
  menu.refresh();
}

/**
 * Act 2b — the Ottawa Ortho Clinic. Both the clinic door and DR. SAMI run
 * this, so whichever Youssef talks to clears physio.
 */
async function clinicVisit(name = 'OTTAWA ORTHO CLINIC') {
  const stage = state.injuryStage;
  if (stage === 'none') {
    await dialogue.say('Ottawa Ortho Clinic — Dr. Sami says your ankles look rock-solid. Hope you never need us!', name);
    return;
  }
  if (stage === 'boot') {
    if (!state.isStepDone('the_comeback', 'rehab_rest')) {
      await dialogue.say('Take it easy first, YOUSSEF! Head over to your house to rest and ice the Achilles, then come right back here for physio clearance.', name);
      return;
    }
    const choice = await dialogue.ask('Ready for your final physio check and to lose the walking boot?', ['YES, LET\'S GO', 'IN A MINUTE'], name);
    if (choice !== 0) {
      await dialogue.say('No rush. The boot and I will be right here when you\'re ready.', name);
      return;
    }
    audio.play('heal');
    const p = playerTop();
    particles.confetti(p.x, p.y);
    particles.hearts(p.x, p.y);
    engine.showEmote('heart', 1.4);
    // Step first: a save cut between the two still leaves Youssef in the boot
    // with physio ticked, so the next clinic visit finishes the job
    advanceQuest('the_comeback', 'rehab_physio');
    state.setInjuryStage('recovered');
    await dialogue.say([
      'Boot\'s off! Full range of motion, 100% HP, and your running shoes are back in business!',
      'Last stop: head north-east to the Ottawa Air Terminal to rebook The Grand Continental for SUMMER 2027!',
    ], name);
    menu.refresh();
    return;
  }
  // Recovered: a free Pokémon-Center-style check-up
  if (state.hp < state.maxHp || state.stamina < state.maxStamina) {
    audio.play('heal');
    state.restoreAll();
    const p = playerTop();
    particles.hearts(p.x, p.y);
    await dialogue.say('Quick check-up on the house: calf strong, tendon happy. HP and STA fully restored — go see the world!', name);
  } else {
    await dialogue.say(state.isStepDone('the_comeback', 'rebook_2027')
      ? 'The comeback is complete! Summer 2027 is booked — warm up those calves before every hike.'
      : 'You\'re in perfect shape! Now go rebook The Grand Continental at the Ottawa Air Terminal.', name);
  }
}

/** Act 3 — the Ottawa Air Terminal's departures board & 2027 rebooking. */
async function terminalVisit(b, name) {
  const stage = state.injuryStage;
  if (stage === 'none') {
    await dialogue.say(b.info, name);
    // Legacy pre-arc saves already hold every cyan sticker, so the first-
    // sticker ambush can never fire: let them board and meet RIVAL FATE here.
    const planned = stickers.filter((s) => s.status === 'planned');
    if (planned.length && planned.every((s) => state.has(s.id))) {
      const choice = await dialogue.ask('Board the Summer 2026 Grand Continental departure?', ['BOARD FLIGHT', 'NOT YET'], 'OTTAWA AIR TERMINAL');
      if (choice === 0) await achillesDuel(stickers.find((s) => s.id === 'paris') || { city: 'PARIS' });
    }
    return;
  }
  if (stage === 'boot') {
    await dialogue.say('Departures board: SUMMER 2026 — CANCELLED (MEDICAL). Clear physio at Ottawa Ortho Clinic first, then come back to rebook for 2027!', name);
    return;
  }
  if (state.isStepDone('the_comeback', 'rebook_2027')) { await dialogue.say(b.info2027 || b.info, name); return; }
  const choice = await dialogue.ask('Swap your cancelled Summer 2026 tickets for the SUMMER 2027 Grand Continental?', ['REBOOK FOR 2027!', 'NOT YET'], 'OTTAWA AIR TERMINAL');
  if (choice !== 0) {
    await dialogue.say('The agent smiles. "Whenever you\'re ready — 2027 isn\'t going anywhere."', 'OTTAWA AIR TERMINAL');
    return;
  }
  audio.play('questDone');
  const p = playerTop();
  particles.confetti(p.x, p.y);
  await dialogue.say('✈ BOARDING PASS REISSUED: SUMMER 2027 — PARIS · ITALY · SWITZERLAND · NICE · RABAT!', 'OTTAWA AIR TERMINAL');
  advanceQuest('the_comeback', 'rebook_2027');
  // Count what's really left (legacy saves may already hold every cyan sticker)
  const left = stickers.filter((s) => s.status === 'planned' && !state.has(s.id)).length;
  await dialogue.say(left > 0 ? [
    `The Grand Continental is back on the board! ${left === 1 ? 'Your last cyan 2027 sticker is' : `${left} cyan 2027 stickers are`} unlocked — Paris, Milan, Lake Como, La Spezia, Interlaken, Lucerne and Rabat await.`,
    'Press M to FLY there, or walk east to the pier. Go collect them, YOUSSEF!',
  ] : [
    'The Grand Continental is back on the board — Paris, Milan, Lake Como, La Spezia, Interlaken, Lucerne and Rabat, Summer 2027!',
    'Every cyan sticker is already in your Stickerdex. Now go live them, YOUSSEF — one careful step at a time.',
  ], 'OTTAWA AIR TERMINAL');
  menu.refresh();
}

/** Act 1 — RIVAL FATE blocks the first 2026 sticker. Resolves after the clinic wake-up. */
async function achillesDuel(sticker) {
  // duel.run() plays the battleStart cue itself with its shutter wipe
  engine.showEmote('!', 0.6);
  await wait(350);
  await duel.run({
    playerName: config.character.name,
    level: state.level,
    city: sticker.city,
    playerCanvas: makePlayerDuelCanvas(),
    rivalCanvas: [makeRivalSprite(0), makeRivalSprite(1)], // two-frame idle
  });
  state.setInjuryStage('boot'); // HP 15, stamina ≤ 40, pins The Comeback
  const spot = world.clinicSpawn;
  engine.teleport(spot.x, spot.y, spot.dir); // facing DR. SAMI
  audio.setRegion('CANADA');
  updateHud();
  updateQuestTracker();
  menu.refresh();
  state.save({ force: true });
  await wait(300);
  const sami = world.npcs.find((n) => n.id === 'physio');
  await dialogue.say(sami?.bootLines?.length ? sami.bootLines : [
    'Surgery went cleanly, YOUSSEF — full Achilles tendon repair and a walking boot.',
    'Rest at home, clear physio here at the clinic, then rebook the flights for SUMMER 2027.',
  ], sami?.name || 'DR. SAMI');
  showToast('❖', 'New story quest: The Comeback (2026 → 2027)', 2800);
}

const BUILDING_ACTIONS = {
  async house(b, name) {
    await dialogue.say([
      b.info,
      'Next to the laptop: his M.Sc. thesis draft open in Querno — the local LaTeX editor he built for Mac — the Chess LLM notes, and the Sony A7III with a fresh battery.',
    ], name);
    advanceQuest('ottawa_launch', 'check_house');
    // Act 2: the comeback starts on the couch
    if (state.isInjured) {
      if (!state.isStepDone('the_comeback', 'rehab_rest')) await homeRecovery(name);
      else await dialogue.say('Pillows, ice pack, physio bands. You\'ve rested up — DR. SAMI is waiting at the Ottawa Ortho Clinic for your physio check.', name);
      return;
    }
    const choice = await dialogue.ask('Take a quick breather & restock stamina?', ['YES', 'NO'], name);
    if (choice === 0) {
      state.restoreAll();
      cozy('eat');
      await dialogue.say('YOUSSEF made tea and stretched on the couch. HP and STA fully restored!', name);
    }
  },

  async uottawa(b, name) {
    await dialogue.say([
      b.info,
      'Office-hours sign: "TA — ALGORITHMS · MACHINE LEARNING. Bring your proofs, not just your answers."',
      'A sticky note from your LAB MATE: "Find me just outside — I have a proof for you to finish."',
    ], name);
    advanceQuest('ottawa_launch', 'visit_uottawa');
  },

  async bakery(b, name) {
    const choice = await dialogue.ask([
      b.info,
      'The baker slides a fresh Nanaimo bar across the counter: coconut crumb, custard, chocolate. "Well? Rate it."',
    ], ['9/10', '10/10', '11/10'], 'NANAIMO BAKER');
    const reply = [
      '9/10?! Tough crowd. I\'ll add more custard tomorrow — come back.',
      'A perfect 10! I\'m writing that on the chalkboard.',
      '11/10! You broke the scale. You\'re the crew\'s official taster now.',
    ][choice] || 'You chewed thoughtfully. The baker takes that as an 11.';
    state.recoverStamina(15);
    cozy('eat');
    await dialogue.say([reply, 'Sugar rush! +15 STA.'], 'NANAIMO BAKER');
    advanceQuest('pacific_crew', 'rate_nanaimo');
  },

  async surfshack(b, name) {
    if (state.isStepDone('pacific_crew', 'tofino_plunge')) {
      await dialogue.say([b.info, 'The shack keeper grins: "Back for round two? Your lips are still blue from the last one."'], name);
      return;
    }
    await pacificPlunge([b.info, 'Brave the freezing Pacific plunge — no wetsuit?'], name);
  },

  async lighthouse(b, name) {
    await dialogue.say([
      b.info,
      'Below the rocks the Atlantic rolls in clean, chest-high sets. Your first Halifax session: one wipeout, one glorious ride.',
      'Keeper\'s log: "Next stop — Europe. Board the ferry on the pier, or just keep walking east."',
    ], name);
    advanceQuest('maritime_road', 'halifax_surf');
  },

  async teastall(b, name) {
    await dialogue.say([
      b.info,
      'The keeper lifts the teapot high — a long golden ribbon of nana mint tea lands in the glass with a perfect foam.',
      'Sweet, minty, scalding. Exactly like home. HP and STA fully restored, and two more glasses for the road!',
    ], 'TEA STALL');
    state.restoreAll();
    state.addItem('mint_tea', 2);
    cozy('eat');
    showToast('🫖', 'Received 2 × Mint Tea!', 2000, 'good');
    advanceQuest('mint_tea_trail', 'larache_tea');
  },

  async cave(b, name) {
    await dialogue.say([
      b.info,
      'You step into the cool dark. Through the sea opening, the Atlantic glows blue — in the exact shape of Africa.',
      'Legend says Hercules rested here after his labours. After that hike from the port, you can relate.',
    ], name);
    advanceQuest('mint_tea_trail', 'hercules_cave');
  },

  async boulangerie(b, name) {
    const topUp = state.bagCount('croissant') < 3;
    await dialogue.say([
      b.info,
      topUp
        ? '"Un croissant pour le voyageur!" The baker wraps one in paper, still warm. Received a Croissant!'
        : '"Encore?" The baker laughs. "Your bag already smells like butter, monsieur." A free café crème instead: +20 STA.',
    ], 'BOULANGER');
    if (topUp) { state.addItem('croissant', 1); audio.play('itemGet'); } else { state.recoverStamina(20); cozy('eat'); }
  },

  async clinic(b, name) {
    await clinicVisit(name);
  },

  async terminal(b, name) {
    await terminalVisit(b, name);
  },

  async bagel(b, name) {
    await dialogue.say([
      b.info,
      'One sesame, straight off the wood fire, dipped in honey water — Montréal-style. Chewy, sweet, perfect.',
      'Fuel for the road east: +40 STA!',
    ], 'BAGEL BAKERY');
    state.recoverStamina(40);
    cozy('eat');
  },
};

/** Quest-aware lines for a few key NPCs (falls back to their script). */
const RECOVERY_CHEER = {
  prof: 'And YOUSSEF — I heard about the Achilles. Surgery, a walking boot, and still you came back. Proud of you.',
  paris_barista: 'Ah, and the ankle! A whole surgery, and still you come for Sacré-Cœur. Chapeau, mon ami.',
  alpine: 'Your Achilles is healed? Good — but take the cogwheel train up. Save the tendon for the glacier walk.',
  friend_ma: 'Hamdoulilah, the leg is healed! Your mother told the whole street about the surgery. Now walk slowly and enjoy it.',
  rabat_storyteller: 'A tendon torn, a summer lost, a year of patience — and still you came. That is the best kind of story.',
};

/** Re-date "2026" → "2027" once the trip has moved (the duel onward). */
const redate2027 = (text) => (state.tripYear === '2027' && typeof text === 'string' ? text.replace(/2026/g, '2027') : text);

/**
 * Once the trip moves to Summer 2027: re-date the lines; cheer the comeback
 * only after Dr. Sami takes the boot off (never "healed" while in the boot).
 */
function lines2027(npc, lines) {
  if (state.tripYear !== '2027') return lines;
  const dated = lines.map(redate2027);
  return state.injuryStage === 'recovered' && RECOVERY_CHEER[npc.id] ? [...dated, RECOVERY_CHEER[npc.id]] : dated;
}

/** Quest-aware lines for a few key NPCs (falls back to their script). */
function npcLines(npc) {
  return lines2027(npc, baseNpcLines(npc));
}

function baseNpcLines(npc) {
  const prog = (q) => state.questProgress(q);
  switch (npc.id) {
    case 'physio':
      // The full post-surgery talk plays once, at the wake-up (achillesDuel)
      if (state.injuryStage === 'boot') {
        return state.isStepDone('the_comeback', 'rehab_rest')
          ? ['Welcome back, YOUSSEF! Rested and iced? Let\'s see that heel.']
          : ['Home first, YOUSSEF: rest, ice and elevate that Achilles at your house, then come back here for physio.'];
      }
      if (state.injuryStage === 'recovered') {
        return state.isStepDone('the_comeback', 'rebook_2027')
          ? npc.recoveredLines || npc.lines
          : ['Physio cleared! Head to the Ottawa Air Terminal to rebook 2027!'];
      }
      return npc.lines;
    case 'prof': {
      const n = state.collectedCount;
      let lines = npc.lines;
      if (n === state.total) lines = [`YOUSSEF! A complete Stickerdex — ${state.total} out of ${state.total}! I'm speechless.`, 'Every city, every memory. Now… where to next?'];
      else if (n > 0) lines = [`Ah, YOUSSEF! Your Stickerdex shows ${n}/${state.total} stickers. Splendid!`, ...npc.lines.slice(2)];
      const p = prog('ottawa_launch');
      if (!p.completed && p.nextStep && n > 0) lines = [...lines, `Your Ottawa Launchpad isn't finished yet: ${p.nextStep.label}.`];
      return lines;
    }
    case 'graph_colleague': {
      const p = prog('proper_triangulation');
      if (p.completed) return ['Q.E.D.! Three continents, every edge accounted for — your travel graph is connected.', 'I\'d frame this proof, but you\'d just take it on another trip. Where are my croissants?'];
      if (p.done > 0) {
        const d = state.data.discovered.length;
        return [
          `The proof is ${p.done}/${p.total} of the way there. Places discovered: ${Math.min(d, 18)}/18. Wild sightings: ${Math.min(state.sightingCount, 5)}/5.`,
          p.nextStep ? `Missing lemma: ${p.nextStep.label}.` : 'Almost there!',
        ];
      }
      return npc.lines;
    }
    case 'aya': {
      const p = prog('maritime_road');
      if (state.isStepDone('maritime_road', 'visit_aya') && !p.completed && p.nextStep) {
        return ['Back already? The kettle\'s still warm!', `Road trip checklist says: ${p.nextStep.label}. Five friends, one car — let\'s go!`];
      }
      if (p.completed) return ['You crossed the whole Atlantic?! The group chat is losing its mind.', 'Send me a postcard from Europe. A real one. With the A7III.'];
      return npc.lines;
    }
    case 'captain_v':
      if (state.isStepDone('pacific_crew', 'spot_orcas')) return ['Ahoy again! The pod\'s still out there by the whale rock.', 'Fish & chips are on me if you spot them breaching twice.'];
      return [...npc.lines, 'THERE — off the whale rock! A whole pod of orcas, breaching in the sunset!'];
    case 'chef':
      if (state.hasFlag('gift_chef')) return ['¡Otra vez! The espetos are still sizzling. Five plates this time?', 'The strait is just south. Tangier, then Larache — follow the mint.'];
      return npc.lines;
    case 'friend_ma':
      if (state.isQuestDone('mint_tea_trail')) return ['From Málaga espetos to Rabat\'s kasbah — you walked the whole Mint Tea Trail!', 'Sit, sit. One more glass. Larache sunsets never get old.'];
      return npc.lines;
    case 'rabat_storyteller': {
      const p = prog('mint_tea_trail');
      if (p.completed) return ['Ya Youssef! Ottawa to Rabat, sardines to mint tea — the trail is complete.', 'Now your story is one we\'ll tell here. Marhba, always.'];
      if (p.done >= 3) return [...npc.lines, 'Málaga, Hercules, Larache… and now Rabat. The trail ends with a story — yours.'];
      return npc.lines;
    }
    default:
      return npc.lines;
  }
}

const hooks = {
  async collect(sticker) {
    if (sticker.status === 'planned' && !state.has(sticker.id)) {
      // Act 1: RIVAL FATE ambushes the first Summer 2026 sticker
      if (state.injuryStage === 'none') { await achillesDuel(sticker); return; }
      // Grounded until rehab is done and the trip is rebooked for 2027
      if (state.injuryStage === 'boot' || !state.isStepDone('the_comeback', 'rebook_2027')) {
        audio.play('bump');
        await dialogue.say(state.injuryStage === 'boot'
          ? 'Not yet — you\'re still in the walking boot! Finish your rehab at Ottawa Ortho Clinic and rebook The Grand Continental for 2027 first.'
          : 'Your Achilles is cleared! Head to the Ottawa Air Terminal to rebook your boarding pass for Summer 2027, then come grab this sticker!');
        return;
      }
    }
    const res = state.collect(sticker.id);
    if (!res.isNew) return;
    menu.selectSticker(sticker.id); // the Stickerdex opens on the newest sticker
    audio.play('itemGet');
    particles.burst(sticker.x * TILE + 8, sticker.y * TILE + 4, sticker.status === 'planned' ? '#9cf0fa' : '#ffe48a');
    if (res.leveledUp) setTimeout(() => audio.play('levelUp'), 1300);
    await stickerModal.show(sticker, { ...res, tripYear: state.tripYear, rebooked: state.isStepDone('the_comeback', 'rebook_2027') });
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
    checkAutoQuests();
    menu.refresh();
  },

  async npc(npc) {
    const boat = Number.isInteger(npc.ferryIndex) ? world.ferries[npc.ferryIndex] : null;
    if (boat) return hooks.ferry(boat, npc);

    if (npc.id === 'physio') {
      // Story beats first; the clinic flow handles clearance / check-ups
      await dialogue.say(npcLines(npc), npc.name);
      if (state.injuryStage === 'boot' && state.isStepDone('the_comeback', 'rehab_rest')) await clinicVisit(npc.name);
      else if (state.injuryStage === 'recovered' && (state.hp < state.maxHp || state.stamina < state.maxStamina)) await clinicVisit(npc.name);
      return;
    }

    await dialogue.say(npcLines(npc), npc.name);

    if (npc.id === 'captain_v') particles.spout(15 * TILE + 13, 46 * TILE + 6);
    if (npc.id === 'surfer' && !state.isStepDone('pacific_crew', 'tofino_plunge')) {
      await pacificPlunge('Dare you: one more plunge, no wetsuit. Right now?', npc.name);
    } else if (npc.flag && npc.questId) {
      advanceQuest(npc.questId, npc.flag);
    }

    // Regional snack gifts — once per NPC
    if (npc.giftItem && itemById.has(npc.giftItem) && state.setFlag(`gift_${npc.id}`)) {
      const item = itemById.get(npc.giftItem);
      state.addItem(npc.giftItem, 1);
      audio.play('itemGet');
      showToast(item.emoji || '🎁', `${npc.name} gave YOUSSEF a ${item.name}! (Bag)`, 2400, 'good');
    }
  },

  async sign(sign) {
    await dialogue.say(sign.text);
  },

  async building(raw) {
    // Landmarks (Eiffel Tower, Boulangerie, Duomo, Hassan Tower…) follow the trip to 2027
    const b = state.tripYear === '2027' && /2026/.test(raw.info || '') ? { ...raw, info: redate2027(raw.info) } : raw;
    const name = b.name ? b.name.toUpperCase() : undefined;
    const action = b.action && BUILDING_ACTIONS[b.action];
    if (action) { await action(b, name); return; }
    await dialogue.say(b.info, name);
    if (b.questId && b.flag) advanceQuest(b.questId, b.flag);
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

  // Standing on a photo spot and pressing A (engine already paused us)
  async photoSpot(spot) {
    await snapPhoto(spot);
  },

  zone(zone) {
    const isNew = state.discover(zone.name);
    showBanner(zone, isNew);
    audio.setRegion(musicRegionAt(engine.player.x, engine.player.y));
    if (isNew && booted) {
      const r = state.addXp(XP_REWARD.zone);
      levelUp(r);
    }
    if (booted) checkAutoQuests();
  },

  bootRun() {
    showToast('🩹', BOOT_RUN_HINT, 2600);
  },

  exhausted() {
    showToast('💦', 'Out of breath! Sip some Mint Tea from the Bag, or walk a bit to recover stamina.', 2800);
  },

  // Slogging through desert sand or snow with zero stamina occasionally stings
  terrain(x, y, g) {
    if (g !== G.DESERT && g !== G.SNOW) return;
    if (state.stamina > 0 || Math.random() > 0.2) return;
    const now = performance.now();
    if (now - lastTrailBump < 8000) return;
    lastTrailBump = now;
    const lost = state.damageHp(BUMP_HP);
    if (!lost) return;
    engine.showEmote('shiver', 1);
    showToast(g === G.SNOW ? '❄️' : '☀️', g === G.SNOW
      ? `Frozen toes on the snowy trail! -${lost} HP. A snack from the Bag restores HP & STA.`
      : `The desert sun saps you! -${lost} HP. A snack from the Bag restores HP & STA.`, 2800);
  },

  // Only called when nothing is on screen (the engine plays the rustle)
  grass(x, y) {
    const now = performance.now();
    if (now - lastEncounter < 7000 || Math.random() > 0.15) return;
    const region = world.regionZoneAt(x, y)?.name || 'EASTERN CANADA';
    let pool = wildlife.filter((w) => w.region === region);
    if (!pool.length) pool = wildlife.filter((w) => w.region === 'EASTERN CANADA');
    if (!pool.length) return;
    lastEncounter = now;
    // Favour creatures not yet in the field guide
    const fresh = pool.filter((w) => !state.sighting(w.id));
    const list = fresh.length && Math.random() < 0.7 ? fresh : pool;
    const creature = list[Math.floor(Math.random() * list.length)];
    engine.withPause(() => wildEncounter(creature));
  },
};

async function wildEncounter(creature) {
  audio.play('encounter');
  engine.showEmote('!', 0.8);
  await wait(450);
  const snack = spareSnack();
  const acceptsSnack = creature.acceptsSnack !== false;
  // Only a real snack, offered to a creature that may be fed, befriends it
  const feeds = !!snack && acceptsSnack;
  const alreadySeen = !!state.sighting(creature.id);
  const xp = state.sightingXpPreview(creature.id, { canFeed: feeds });
  const choice = (await encounter.show(creature, {
    hasSnack: !!snack, snackName: snack?.name || null, alreadySeen, xp, acceptsSnack,
  })) || 'wave';
  const p = playerTop();
  let action = choice;
  let icon = '👋', line = creature.waveLine;
  if (choice === 'photo') {
    audio.play('shutter');
    camera.flash();
    engine.showEmote('camera', 0.9);
    icon = '📷'; line = creature.photoLine;
  } else if (choice === 'snack' && feeds) {
    state.removeItem(snack.id, 1);
    audio.play('eat');
    particles.hearts(p.x, p.y);
    engine.showEmote('heart', 1);
    icon = '💛'; line = creature.snackLine;
  } else if (choice === 'snack') {
    // Declined (wild animal) or nothing but crumbs: no snack used, no
    // befriending — it counts as a friendly wave
    action = 'wave';
    icon = '🥨';
    line = acceptsSnack
      ? `Only crumbs in your pockets — it sniffs them and wanders off. Regional snacks from locals make friends!`
      : creature.snackLine;
  }
  const r = state.recordSighting(creature.id, action);
  showToast(creature.emoji || icon, `${line}  +${r.xp} XP${r.isNew ? ' · NEW in Field Guide!' : ''}`, 3000);
  levelUp(r);
  // Feisty critters (hissing geese, slippery slugs…) can sting a little
  if (creature.feisty && choice !== 'photo' && Math.random() < 0.5) {
    const lost = state.damageHp(BUMP_HP);
    if (lost) {
      engine.showEmote('shiver', 1);
      showToast('💢', `${creature.feisty} -${lost} HP. Snacks in the Bag restore HP & STA.`, 2800);
    }
  }
  checkAutoQuests();
}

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
  updateStaminaBar(); // cheap: writes the DOM only when the % changes
  if (now - mmLast < 100) return;
  mmLast = now;
  minimap.draw(engine.player, state.collectedSet, now / 1000);
}

let booted = false;
const engine = createEngine({ world, state, renderer, particles, input, audio, hooks, blocked: () => mode() !== 'play', onFrame });

// ── 12. Resize / save lifecycle ──
let resizeRaf = 0;
window.addEventListener('resize', () => {
  cancelAnimationFrame(resizeRaf);
  resizeRaf = requestAnimationFrame(() => renderer.resize());
});
const persist = () => { const p = engine.player; state.setPos(p.x, p.y, p.dir); state.save(); };
setInterval(persist, 8000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') persist(); });
window.addEventListener('pagehide', persist);

// ── 13. Go! ──
syncMode();
engine.start();
audio.setRegion(musicRegionAt(engine.player.x, engine.player.y));
checkAutoQuests({ quiet: true }); // catch older saves up silently
requestAnimationFrame(() => {
  $('#boot')?.classList.add('is-done');
  setTimeout(() => $('#boot')?.remove(), 700);
});
booted = true;

// Phones & tablets get touch instructions instead of keyboard keys
const touchFirst = (() => {
  try { return !!window.matchMedia?.('(pointer: coarse)').matches || window.innerWidth <= 720; } catch { return window.innerWidth <= 720; }
})();

if (!state.data.introSeen) {
  setTimeout(() => {
    engine.withPause(() => dialogue.say(touchFirst ? [
      'Welcome to the TRAVEL JOURNAL overworld! I\'m PROF. ATLAS.',
      `YOUSSEF has stuck 22 CITY STICKERS around the world: GOLD for places visited, CYAN for the ${state.tripYear} trip.`,
      'Walk with the D-pad or tap any tile, press A to talk, and B to toggle running. Go collect them all!',
      'Tap the CAMERA button to snap a postcard with the Sony A7III. Side quests and the FLY map live in MENU → Quests & Map.',
    ] : [
      'Welcome to the TRAVEL JOURNAL overworld! I\'m PROF. ATLAS.',
      `YOUSSEF has stuck 22 CITY STICKERS around the world: GOLD for places visited, CYAN for the ${state.tripYear} trip.`,
      'Walk with WASD / arrows (or click a tile), SPACE to talk, M for the map & FLY. Go collect them all!',
      'Side quests are tracked top-left (Q opens them). Press C anywhere to snap a postcard with the Sony A7III!',
    ], 'PROF. ATLAS')).then(() => state.setIntroSeen());
  }, 700);
} else {
  setTimeout(() => showToast('📍', config.site.welcomeMessage, 1800), 800);
}

// Debug handle for tests & the console — only with ?debug in the URL
if (new URLSearchParams(window.location.search).has('debug')) {
  Object.defineProperty(window, '__travels', { value: { world, state, engine, renderer, menu, encounter, camera, duel, takePhoto, advanceQuest }, configurable: true });
}
