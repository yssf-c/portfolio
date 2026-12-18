// ═══════════════════════════════════════════════
// MAIN — boots the overworld and wires the game
// engine to the HUD, dialogue, sticker fanfare,
// START menu, Fly transitions and saving — plus
// side quests, the A7III camera, wild encounters,
// the bag, regional music and building stories.
// ═══════════════════════════════════════════════

import config from '../data/config.js';
import { buildWorld, EUROPE_MIN_X, AFRICA_MIN_Y } from './game/world.js';
import { buildStickers, REGION_LABEL } from './game/stickers.js';
import { createGameState, XP_REWARD, STORAGE_KEY, PHOTOS_STORAGE_KEY } from './game/state.js';
import { buildLoadout, getNextCampaignStep, describeDirection, mainArcs } from './game/combat.js';
import { createRenderer } from './game/renderer.js';
import { createParticles } from './game/particles.js';
import { createInput, isModifiedKey, isTypingTarget } from './game/input.js';
import { createEngine } from './game/engine.js';
import { audio } from './game/audio.js';
import { resolveField } from './game/music/director.js';
import { makeCharacterSheet, makePlane, makeRivalSprite, makeDuelistSprite, makeTrainerBattleSprite, hasDuelistSprite, CHAR_W, CHAR_H } from './game/sprites.js';
import { TILE, G, O } from './game/tiles.js';
import { buildMaps } from './game/maps/index.js';
import { createWalker, gateAbility } from './game/abilities.js';
import { nearestUnfound } from './game/triangulate.js';
import { coastStats } from './game/synergy.js';
import { createStory, REGION_STATES } from './game/story.js';
import { CHAPTER_MODULES, FRONTIER } from './story/index.js';
import * as Sprites from './game/sprites.js';
import { createLegacyTracker } from './story/legacy.js';
import { findSpotter, approachPath, opposite, DIRS as SIGHT_DIRS } from './game/travellers.js';
import { buildWarpSave, warpById, warpIds, registerWarp } from './game/warps.js';
import { scaleFoe, easierFoe, notesKey } from './game/battle.js';
import { TECH } from '../data/techniques.js';
import { withLesson, LESSON_FLAG, createKitWatch, newTechText } from './game/kit.js';
import { KIT_TEXT } from '../data/story/kit.js';
import { resolveCarryOn } from './game/carryon.js';
import { createMinigameFrame } from './minigames/frame.js';
import * as hoopGame from './minigames/hoop.js';
import { createFridge } from './ui/fridge.js';
import { foeSpec, FOES } from '../data/foes.js';
import { magnetByMoment, MAGNET_MOVES, magnetTally } from '../data/magnets.js';
import { stampByKeeper } from '../data/stamps.js';
import { abilityById } from '../data/abilities.js';
import { FRIDGE_TEXT } from '../data/story/systems.js';
import { HOUSE_TEXT, REST_TEXT, LOSS_TEXT, GATE_TEXT, FLY_TEXT, TRAVELLER_TEXT, ITEM_TEXT, STAMP_TEXT, TOWN_TEXT, LEGACY_TEXT, WARP_TEXT, STORY_RUNTIME_TEXT } from '../data/story/world.js';
import { $ } from './ui/dom.js';
import { initTheme, toggleTheme, getTheme, onThemeChange } from './ui/theme.js';
import { initToast, showToast, setToastQuiet, setToastHeld } from './ui/toast.js';
import { createVeil } from './ui/veil.js';
import { createTransitions } from './ui/transitions.js';
import { createDialogue } from './ui/dialogue.js';
import { createStickerModal } from './ui/stickerModal.js';
import { createMenu } from './ui/menu.js';
import { createFly } from './ui/fly.js';
import { createSetPieces } from './ui/setpiece.js';
import { pulseStarted } from './game/visibility.js';
import { createEncounter } from './ui/encounter.js';
import { createCamera } from './ui/camera.js';
import { createDuel } from './ui/duel.js';
import { createCutscene } from './ui/cutscene.js';
import { renderTerrain, createMinimap } from './ui/minimap.js';
import { battleExtras, seatedMoves } from './game/comeback.js';
import { learnedMoves } from './game/carryon.js';
import { DREAMS, footstep } from './game/dreams.js';
import { CH6_TEXT } from '../data/story/ch6.js';
import { createDreamDecor } from './ui/dreamdecor.js';
import { createCredits } from './ui/credits.js';
import { buildReel } from './game/credits.js';
import { MAGNET_TABLE } from '../data/magnets.js';
import { CREDITS_LINES, CREDITS_TITLE } from '../data/story/epilogue.js';
import { masteryItems, regionMastery, masteryGot, storyFeats, gameAchievements, stampList, sightFlag, masteredFlag } from './game/journal.js';
import { GREAT_SIGHT_PAGES, JOURNAL_TEXT, POSTGAME_STORY_TEXT, REGION_NAMES } from '../data/story/postgame.js';
import { CURIOSITY } from './story/curiosity.js';
import { createNotes } from './game/curiosity.js';
import { NOTES_TEXT } from '../data/story/curiosity.js';
import { createCurioDecor, composeDecor } from './ui/curiodecor.js';
import { createAmbience } from './game/ambience/index.js';

// ── 1. Theme first (no flash) ──
initTheme(config.site.defaultTheme);

// ── 2. World + data ──
const world = buildWorld();
const maps = buildMaps(world); // { world, house } — every map Youssef can stand on
const stickers = buildStickers(config.magnets);
const stickerById = new Map(stickers.map((s) => [s.id, s]));
for (const ws of world.stickers) Object.assign(ws, stickerById.get(ws.id));

const sideQuests = config.sideQuests || [];
const questById = new Map(sideQuests.map((q) => [q.id, q]));
const wildlife = config.wildlife || [];
const itemById = new Map((config.inventory || []).map((i) => [i.id, i]));
const arcs = Array.isArray(config.arcs) ? config.arcs : [];
const campaignArcs = mainArcs(config); // Acts I–III, clearable in any order
const arcById = new Map(arcs.map((a) => [a.id, a]));
const duelSpecs = config.duelists || {};

const realStorage = (() => { try { return window.localStorage; } catch { return null; } })();

// Debug warps: ?warp=<id> plays a canned save held in memory only — the real
// save is untouched until the player picks KEEP THIS SAVE (js/game/warps.js).
const params = new URLSearchParams(window.location.search);
const warpId = params.get('warp');
const warp = warpId ? warpById(warpId) : null;
function memoryStorage(seed = {}) {
  const m = new Map(Object.entries(seed));
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => { m.set(k, String(v)); },
    removeItem: (k) => { m.delete(k); },
  };
}
const storage = warp
  ? memoryStorage({ [STORAGE_KEY]: JSON.stringify(buildWarpSave(warp.id, { world, maps })) })
  : realStorage;
const mapOf = (id) => maps[id || 'world'] || null;
const state = createGameState({
  storage,
  stickers,
  spawn: world.spawn,
  isWalkable: (x, y, mapId = 'world') => { const m = mapOf(mapId); return !!m && m.inBounds(x, y) && !m.isSolid(x, y); },
  sideQuests,
  inventory: config.inventory || [],
  wildlife,
  arcs,
  duelistIds: Object.keys(duelSpecs),
});
state.load();

// ── Story engine: chapters, flags, region states, abilities (js/game/story.js).
// While the current chapter has no module the game runs in LEGACY MODE: every
// region but New York is open, the legacy kit (flash · fly · ferry pass) is on,
// and the HUD shows the pre-story campaign tracker.
const story = createStory({
  state,
  modules: CHAPTER_MODULES,
  frontier: FRONTIER,
  layers: [CURIOSITY],
  legacyTracker: createLegacyTracker({ state, config, world }),
  regions: Object.keys(world.looks || {}),
});
state.setAbilityProvider?.(story.hasAbility);
// The NOTES log: five optional mysteries (data/story/curiosity.js)
const notes = createNotes({ story });
let curioDecor = null; // set once the renderer exists (see renderer.setDecor)
// Inspectable story spots on the current map, as a tile Set rebuilt only
// when the map or a story flag changes (the prompt asks every idle frame)
let spotRev = 0, spotMap = null, spotSeen = -1, spotTiles = null;
function spotTilesFor(map) {
  if (map !== spotMap || spotSeen !== spotRev) {
    spotMap = map; spotSeen = spotRev;
    const w = map.w;
    spotTiles = new Set();
    for (const m of [CURIOSITY]) for (const sp of m.spots || []) {
      if (sp.map === map.id && story.spotAt(map.id, sp.x, sp.y)) spotTiles.add(sp.y * w + sp.x);
    }
  }
  return spotTiles;
}
// A save made while Phase 1 ran the pre-story campaign (legacy mode) meets
// the story: it starts the Prologue in Youssef's house, keeping settings,
// postcards, wildlife and titles (state.adoptLegacy). Warp saves are canned.
let adoptedLegacy = false;
if (!story.legacy && !warp && state.data.introSeen && !story.flag('story:begun')) {
  state.adoptLegacy({ pos: { x: 2, y: 3, dir: 'down', map: 'house' } });
  adoptedLegacy = true;
}
// A save made where the bare map says solid but Youssef could stand: a tile
// the story opened (inside the Cox Bay passage), water while surfing, a
// ladder, an opened gate. load() held it back; the walker the game will
// really use (abilities, story opens and blocks) vouches for it
if (!adoptedLegacy && !warp) {
  state.reclaimPos((x, y, m) => {
    const map = mapOf(m);
    if (!map || !map.inBounds(x, y)) return false;
    return !createWalker(map, story.walkerOptions(map)).isSolid(x, y);
  });
}
// Abilities, region seals, story actors (solid) and hidden world people
// (+ a set piece's timed terrain: tiles the tide covers are solid)
let setPieces = null;
const walkerFor = (w) => {
  const o = story.walkerOptions(w);
  const extra = o.extraSolid;
  return createWalker(w, { ...o, extraSolid: (x, y) => !!(extra && extra(x, y)) || !!setPieces?.solid(x, y) });
};
audio.setMuted(!!state.setting('muted'));
audio.setMusicEnabled(state.setting('music') !== false);

// ── 3. Core systems ──
const canvas = $('#world');
const startMap = mapOf(state.map) || world;
const renderer = createRenderer(canvas, startMap);
renderer.setFound?.(new Set(state.data.foundItems || []));
renderer.resize();
const particles = createParticles();
const dialogue = createDialogue($('#dialogue'), audio);
const stickerModal = createStickerModal($('#sticker-modal'), audio);
const fly = createFly($('#fly'), makePlane(), audio);
const encounter = createEncounter($('#encounter'), audio);
const camera = createCamera($('#camera-fx'), audio);
// one live MediaQueryList (read every frame by the ambience): .matches follows the OS setting
const reducedMotionQuery = window.matchMedia?.('(prefers-reduced-motion: reduce)') || null;
const reducedMotion = () => !!reducedMotionQuery?.matches;
const creditsUi = createCredits({ audio, reducedMotion });
// The one flat black layer every in-world transition passes through (js/ui/veil.js)
const veil = createVeil($('#veil'), { reducedMotion });
const cutscene = createCutscene($('#cutscene'), audio);
const duel = createDuel($('#duel'), audio, cutscene);
const minigame = createMinigameFrame($('#minigame'), audio);
// The fridge in Youssef's house: Stickerdex magnets · carry-on · passport
const fridge = createFridge($('#fridge'), {
  home: () => story?.currentId === 'epilogue' || story?.currentId === 'postgame',
  config, stickers, state, audio,
  onChangeCarryOn: () => menu.refresh(),
  // the fridge hands over { kind, id, sticker }; story-only magnets have no config sticker
  onPreview: (p) => {
    const s = p?.sticker || extraSticker(p?.id) || (p?.city ? p : null);
    if (s) stickerModal.show(s, { preview: true, tripYear: state.tripYear, rebooked: state.isStepDone('the_comeback', 'rebook_2027') });
  },
});
initToast($('#toast'));

const terrain = renderTerrain(world);
const minimap = createMinimap($('#minimap'), world, terrain);
if (startMap !== world) minimap.setWorld?.(startMap);

// A staged beat owns the keys while it plays: 'arrive' (an establishing
// shot over a town seen for the first time) or 'beat' (a chapter card).
let beatMode = null;
let beatSkip = null;
let resetting = false; // Reset Progress (story mode) is reloading the page
const SKIP_KEYS = new Set(['Space', 'Enter', 'NumpadEnter', 'KeyZ', 'KeyE', 'Escape', 'KeyX']);
const beatLayer = {
  confirm() { beatSkip?.(); },
  back() { beatSkip?.(); },
  onKey(e) {
    if (e.code === 'Tab') return false;
    e.preventDefault();
    if (!e.repeat && (SKIP_KEYS.has(e.code) || e.code.startsWith('Arrow') || /^Key[WASD]$/.test(e.code))) beatSkip?.();
    return true;
  },
};

// Overlay priority: the topmost layer owns the keyboard
function mode() {
  if (fly.busy) return 'fly';
  if (beatMode) return beatMode; // an establishing shot ('arrive') or a chapter card ('beat'): any input skips
  if (cutscene.open) return cutscene.wiping ? 'wipe' : 'cutscene';
  if (creditsUi.open) return 'credits'; // the end credits / the final card own every key
  if (minigame.open) return 'minigame';
  if (duel.open) return 'duel';
  if (camera.open) return 'camera';
  if (encounter.open) return 'encounter';
  if (stickerModal.open) return 'modal';
  if (dialogue.open) return 'dialog';
  if (fridge.open) return 'fridge';
  if (menu.open) return 'menu';
  if (cinemaOn) return 'cinema'; // the camera holds a scene without Youssef: no walking off-screen
  return 'play';
}
function topLayer() {
  switch (mode()) {
    case 'cutscene': case 'wipe': return cutscene;
    case 'minigame': return minigame;
    case 'duel': return duel;
    case 'camera': return camera;
    case 'encounter': return encounter;
    case 'modal': return stickerModal;
    case 'dialog': return dialogue;
    case 'fridge': return fridge;
    case 'menu': return menu;
    case 'arrive': case 'beat': return beatLayer;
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
  // the game input never sees this key (stopped below): a direction held
  // through the overlay still walks once play resumes
  input.notePausedKey(e);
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
      showToast('👟', on ? 'Running shoes on.' : 'Running shoes off. Walking pace.', 1800);
    },
    tap: (cx, cy) => {
      const t = renderer.screenToTile(cx, cy);
      engine.walkTo(t.x, t.y);
    },
    uiConfirm: () => topLayer()?.confirm(),
    uiHold: () => { const l = topLayer(); if (l === minigame) minigame.hold(); else l?.confirm(); },
    uiBack: () => topLayer()?.back(),
  },
});
input.bindPad($('#touch'));

// ── 4. HUD ──
const pillFace = $('#pill-face');
const pillStatus = $('#pill-status');
const playerSheet = makeCharacterSheet('youssef');
const playerBootSheet = makeCharacterSheet('youssef_boot'); // Achilles walking boot
const currentSheet = () => (state.isInjured && !engineDreaming() ? playerBootSheet : playerSheet);
const engineDreaming = () => { try { return !!engine?.dreaming; } catch { return false; } };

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
  const shown = injured && !engineDreaming(); // a dream: no boot (it comes back on waking)
  if (shown === lastInjured) return;
  lastInjured = shown;
  const g = pillFace.getContext('2d');
  g.clearRect(0, 0, pillFace.width, pillFace.height);
  g.drawImage(currentSheet(), 0, 0, CHAR_W, CHAR_H, 0, 0, CHAR_W, CHAR_H);
  if (pillStatus) pillStatus.hidden = !injured || !shown;
  $('#trainer-pill')?.setAttribute('aria-label', shown ? 'Open Travel Card (injured: walking boot)' : 'Open Travel Card');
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
  // the house fridge is drawn bare while the Collector holds magnets
  if (maps?.house) maps.house.fridgeBare = (state.stolenIds || []).length > 0;
  const lv = state.levelInfo;
  $('#pill-lv').textContent = `LV ${lv.level}`;
  $('#pill-xp').style.width = `${Math.round((lv.into / lv.need) * 100)}%`;
  // Story mode: the same magnet count as the fridge door (data/magnets.js
  // magnetTally); the legacy campaign kept its 22-sticker count
  const dex = story && !story.legacy ? magnetTally((id) => state.has(id)) : { have: state.collectedCount, total: state.total };
  $('#dex-count').textContent = story && !story.legacy ? String(dex.have) : `${dex.have}/${dex.total}`;
  $('#btn-dex').classList.toggle('is-complete', dex.have === dex.total);
  updateStaminaBar();
  updatePillFace();
}
state.onChange(updateHud);
updateHud();

// HUD quest tracker: campaign arc + compass, active quest + its next step
const tracker = $('#quest-tracker');
const qtArc = tracker?.querySelector('.qt-arc');
const qtArcName = tracker?.querySelector('.qt-arc-name');
const qtDir = tracker?.querySelector('.qt-dir');
let campaignStep = null;     // cached getNextCampaignStep() (recomputed on state / zone changes)
let dirFrom = -1;            // player tile the compass text was last computed from
let engineReady = false;     // the tracker paints before the engine exists (save position until then)

/** "ARC I · PACIFIC" / "ACT IV · COMEBACK" for a campaign step. */
function arcTag(step) {
  const a = step?.arc;
  if (!a) return '';
  if (step.isAct4) return state.injuryStage !== 'none' ? 'ACT IV · COMEBACK' : `ACT IV · ${String(a.short || a.name).toUpperCase()}`;
  return `ARC ${a.num} · ${String(a.short || a.name).toUpperCase()}`;
}

/** Objectives done / total for a main arc (stickers + its duel trainers). */
function arcTally(arc) {
  const p = state.arcProgress(arc.id);
  const duels = [arc.midBossId, arc.bossId].filter(Boolean);
  return { done: p.stickersHave + duels.filter((id) => state.hasDefeated(id)).length, total: p.stickersTotal + duels.length };
}

/** Compass pill: only touches the DOM when the text changes. */
function paintCampaignDir(force = false) {
  if (!qtDir) return;
  const pos = engineReady ? engine.player : state.data.pos;
  const indoors = engineReady ? engine.world !== world : state.map !== 'world';
  const key = indoors ? -2 : pos.y * world.w + pos.x;
  if (!force && key === dirFrom) return;
  dirFrom = key;
  const st = campaignStep;
  let text = '';
  if (!indoors && st && !st.done && Number.isInteger(st.targetX) && Number.isInteger(st.targetY)) {
    const d = describeDirection(pos.x, pos.y, st.targetX, st.targetY);
    text = `➜ ${d.text}${st.targetName ? ` · ${String(st.targetName).toUpperCase()}` : ''}`;
  }
  if (qtDir.textContent !== text) qtDir.textContent = text;
  const hide = !text;
  if (qtDir.hidden !== hide) qtDir.hidden = hide;
}

function updateCampaign() {
  if (!tracker) return;
  // A built story chapter drives the tracker; legacy mode keeps the
  // pre-story campaign guide exactly as it was (story.tracker() wraps it)
  if (!story.legacy) {
    const t = story.tracker();
    campaignStep = t ? { label: t.text, targetX: t.target?.x, targetY: t.target?.y, targetName: t.target?.name, done: !t.text } : null;
    const tag = t?.title ? String(t.title).toUpperCase() : '';
    if (qtArcName && qtArcName.textContent !== tag) qtArcName.textContent = tag;
    if (qtArc && qtArc.hidden !== !tag) qtArc.hidden = !tag;
    paintCampaignDir(true);
    return;
  }
  campaignStep = campaignArcs.length ? getNextCampaignStep({ state, world, config }) : null;
  const st = campaignStep;
  let tag = arcTag(st);
  if (tag && st.arc && !st.isAct4) {
    const t = arcTally(st.arc);
    tag = `${tag} · ${t.done}/${t.total}`;
  }
  if (qtArcName && qtArcName.textContent !== tag) qtArcName.textContent = tag;
  if (qtArc && qtArc.hidden !== !tag) qtArc.hidden = !tag;
  paintCampaignDir(true);
}

function updateQuestTracker() {
  if (!tracker) return;
  updateCampaign();
  const nameEl = tracker.querySelector('.qt-name');
  const stepEl = tracker.querySelector('.qt-step');
  if (state.setting('hudQuest') === false || !sideQuests.length) { tracker.hidden = true; return; }
  const kicker = tracker.querySelector(':scope > .qt-kicker');
  tracker.classList.toggle('is-story', !story.legacy); // phones keep a compact NEXT line in story mode
  if (!story.legacy) {
    // The story owns the tracker: the chapter on the red row, what's next as the
    // headline. Phase 1 side quests stay in the Quests tab, out of the HUD.
    const t = story.tracker();
    const next = t?.text || '';
    if (kicker && kicker.textContent !== STORY_RUNTIME_TEXT.trackerKicker) kicker.textContent = STORY_RUNTIME_TEXT.trackerKicker;
    if (nameEl && nameEl.textContent !== next) nameEl.textContent = next;
    if (stepEl) { if (stepEl.textContent) stepEl.textContent = ''; stepEl.hidden = true; }
    const label = STORY_RUNTIME_TEXT.trackerAria(t?.title || '', next);
    tracker.setAttribute('aria-label', label);
    tracker.title = label;
    tracker.classList.remove('is-done');
    tracker.hidden = !next && !t?.title;
    return;
  }
  if (kicker && kicker.textContent !== 'QUEST') kicker.textContent = 'QUEST';
  if (stepEl) stepEl.hidden = false;
  const id = state.activeQuestId;
  const quest = id ? questById.get(id) : null;
  let name, step, label;
  if (!quest) {
    name = 'All Quests Complete! ★';
    step = `${state.titles.length} titles earned · open Quests`;
    label = 'All side quests complete — open Quests';
  } else {
    const p = state.questProgress(id);
    name = `${quest.name} ${p.done}/${p.total}`;
    step = p.nextStep ? p.nextStep.label : '★ Complete!';
    label = `Active quest: ${quest.name}, ${p.done} of ${p.total} steps. ${p.nextStep ? `Next: ${p.nextStep.label}.` : ''} Open Quests`;
  }
  if (nameEl && nameEl.textContent !== name) nameEl.textContent = name;
  if (stepEl && stepEl.textContent !== step) stepEl.textContent = step;
  const st = campaignStep;
  if (st && st.label) label = `${arcTag(st) || 'Campaign'}: ${st.label}. ${label}`;
  tracker.setAttribute('aria-label', label);
  tracker.title = label;
  tracker.classList.toggle('is-done', !quest); // ✓ instead of ○ once every quest is cleared
  tracker.hidden = false;
}
state.onChange(updateQuestTracker);
updateQuestTracker();

let bannerTimer = 0;
let bannerUp = false; // the zone banner / a week card is on screen (it lives in the HUD)
let pendingBanner = null; // a zone banner that lands while the frame is covered waits for the reveal
/** The frame is covered (a flight, a fade, the iris): a zone banner would play unseen. */
const bannerBlocked = () => fly.busy || veil.covered || cutscene.open;
function showBanner(zone, isNew, ms = 2600, { force = false } = {}) {
  if (!force && bannerBlocked()) { pendingBanner = [zone, isNew, ms]; return; }
  pendingBanner = null;
  const b = $('#zone-banner');
  b.querySelector('.zb-name').textContent = zone.name;
  b.querySelector('.zb-sub').textContent = isNew ? `${zone.sub} · NEW!` : (zone.sub || '');
  b.classList.toggle('is-chapter', !!zone.chapter);
  b.classList.remove('is-on');
  void b.offsetWidth;
  b.classList.add('is-on');
  bannerUp = true;
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => { b.classList.remove('is-on'); bannerUp = false; }, ms);
}
/** The reveal: a held zone banner plays now. */
function flushBanner() {
  if (!pendingBanner) return;
  const [z, n, ms] = pendingBanner;
  showBanner(z, n, ms, { force: true });
}
function hideBanner() {
  clearTimeout(bannerTimer);
  pendingBanner = null;
  bannerUp = false;
  $('#zone-banner')?.classList.remove('is-on');
}

// ── Chapter beats: letterbox in → the card → letterbox out ──
// A chapter's last step plays a short "complete" card, and the next chapter's
// title follows in the same letterbox when its opening scene asks for it at
// once (ui.banner) or never asks (CARD_AT_HANDOFF). While a beat plays, the
// story runtime's scene calls wait for it (gated below), so a new chapter's
// first line never lands on top of the card. Any input skips a card.
const CARD_AT_HANDOFF = new Set(['ch6', 'epilogue']); // their opening scenes have no title call of their own
const card = $('#chapter-card');
let storyLetterbox = false, beatLetterbox = false;
function paintLetterbox() { $('#stage')?.classList.toggle('has-letterbox', storyLetterbox || beatLetterbox); }
let titleShown = null;   // the chapter whose title card has played this session
let chapterBeat = null;  // { done: Promise, completed, next, wantTitle }
const until = (fn, max = 8000) => new Promise((r) => {
  const t0 = performance.now();
  const check = () => { if (fn() || performance.now() - t0 > max) r(); else setTimeout(check, 90); };
  check();
});
/** A skippable hold: resolves after ms, or at once on any input. */
function beatHold(ms) {
  return new Promise((r) => {
    const t = setTimeout(done, reducedMotion() ? Math.min(ms, 1400) : ms);
    function done() { clearTimeout(t); if (beatSkip === done) beatSkip = null; r(); }
    beatSkip = done;
  });
}
async function showCard(name, sub, ms, kind = '') {
  if (!card) return;
  card.querySelector('.cc-name').textContent = name;
  card.querySelector('.cc-sub').textContent = sub || '';
  card.className = `chapter-card ${kind}`;
  card.hidden = false;
  void card.offsetWidth;
  card.classList.add('is-on');
  await beatHold(ms);
  card.classList.remove('is-on');
  await wait(reducedMotion() ? 0 : 260);
  card.hidden = true;
}
/** Wait for the frame to be free, then hold the scene in a letterbox for `fn`. */
async function letterboxed(fn) {
  await until(() => !dialogue.open && !fly.busy && !cutscene.open && !stickerModal.open && !camera.open && !duel.open);
  hideBanner();
  const was = beatMode;
  beatMode = 'beat';
  beatLetterbox = true; paintLetterbox();
  await wait(reducedMotion() ? 0 : 480);
  try { await fn(); } finally {
    beatLetterbox = false; paintLetterbox();
    await wait(reducedMotion() ? 0 : 420);
    beatSkip = null;
    beatMode = was === 'beat' ? null : was;
  }
}
const titleOf = (id) => story.banner(id);
async function playTitle(id) {
  const ban = titleOf(id);
  if (!ban || titleShown === id) return;
  titleShown = id;
  await showCard(ban.name, ban.sub || '', 2500, 'is-title');
}
/** The chapter's title card on its own (ui.banner from a scene, e.g. after the flight in). */
async function titleBeat(id) {
  if (titleShown === id || !titleOf(id)) return;
  if (chapterBeat) await chapterBeat.done;
  if (titleShown === id) return;
  await letterboxed(() => playTitle(id));
}
/** A main-line chapter's last step just landed: the complete card (+ the next title). */
function startChapterBeat(completed, next) {
  const b = { completed, next, wantTitle: CARD_AT_HANDOFF.has(next), done: null };
  b.done = (async () => {
    try {
      await letterboxed(async () => {
        const ban = titleOf(completed);
        if (ban) await showCard(ban.name, 'COMPLETE', 1900, 'is-complete');
        // the next chapter's title in the same letterbox (asked for at once, or never asked)
        if (b.wantTitle && next) { await wait(reducedMotion() ? 0 : 200); await playTitle(next); }
      });
    } finally { if (chapterBeat === b) chapterBeat = null; }
  })();
  chapterBeat = b;
  return b;
}
/** Scene calls wait for a chapter beat in progress. */
const afterBeat = () => (chapterBeat ? chapterBeat.done : null);

/** Chapter title card (data/story/chapters.js `banner: { name, sub }`). */
function showChapterBanner(id) {
  // a title asked for while the last chapter's card is up joins that letterbox
  if (chapterBeat && chapterBeat.next === id) { chapterBeat.wantTitle = true; return chapterBeat.done; }
  return titleBeat(id);
}
story.onEvent((type, p) => {
  if (type === 'flag' || type === 'step' || type === 'chapter') spotRev++;
  // the main chapter's last step: stage the hand-off before the next chapter's opening scene speaks
  if (type === 'step' && p.chapter === story.currentId && !chapterBeat && engineReady) {
    const steps = story.steps(p.chapter);
    const k = story.mainLine.indexOf(p.chapter);
    const next = k >= 0 ? story.mainLine[k + 1] || null : null;
    // (the postgame has no cards: the end credits were the ending)
    if (next && next !== 'postgame' && steps.length && steps.every((st) => story.isStepDone(st.id, p.chapter))) startChapterBeat(p.chapter, next);
  }
  // a new chapter never opens its first fight on the last chapter's leftover HP
  if (type === 'chapter' && p.next) state.restoreAll();
  if (type === 'chapter' || type === 'step') { if (engineReady) engine.refreshWalker(); updateQuestTracker(); }
  if (engineReady && (type === 'flag' || type === 'step' || type === 'chapter')) audio.setRegion(musicRegionAt(engine.player.x, engine.player.y));
});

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
// a story area can depend on the theme (the postgame's night-only Great Sights)
onThemeChange(() => { if (engineReady) applyArea(true); });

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
// Keep the same controls, handlers and accessible names when the phone rotates.
const compactHud = window.matchMedia('(max-width: 700px)');
const utilities = [...document.querySelectorAll('.hud-tr #btn-music, .hud-tr #btn-sound, .hud-tr #btn-theme, .hud-tr .back')];
function placeUtilities() {
  if (compactHud.matches) $('.menu-head .menu-close').before(...utilities);
  else $('.hud-tr').append(...utilities);
}
compactHud.addEventListener?.('change', placeUtilities);

$('#btn-camera')?.addEventListener('click', () => { audio.unlock(); takePhoto(); });
tracker?.addEventListener('click', () => openMenu('quests'));
$('#btn-dex').addEventListener('click', () => openMenu('dex'));
$('#btn-map').addEventListener('click', () => openMenu('map'));
$('#btn-menu').addEventListener('click', () => openMenu());
$('#trainer-pill').addEventListener('click', () => openMenu('trainer'));
$('#minimap-btn').addEventListener('click', () => openMenu('map'));

// ── 5. Menu ──
// What the story-mode menu reads (js/game/journal.js): chapters, mastery
// stars, stamps, carry-on, feats, the owner's achievements the story earns.
let masteryCache = null;
function regionProgress() {
  masteryCache = masteryCache || masteryItems({ world, maps, wildlife });
  return regionMastery(masteryCache, masteryGot(state)).map((r) => ({ ...r, state: story.regionState(r.id) }));
}
const journal = {
  active: () => !story.legacy,
  chapters: () => story.outline()
    .filter((c) => (c.kind === 'side' || c.id === 'postgame' ? c.state !== 'locked' : true))
    .map((c) => ({ id: c.id, state: c.state, title: c.state === 'locked' ? JOURNAL_TEXT.unknown : (story.banner(c.id)?.name || c.title) })),
  tracker: () => story.tracker(),
  notes: () => (story.legacy ? null : notes),
  mastery: regionProgress,
  stamps: () => stampList(state),
  carryOn: () => resolveCarryOn({ state, config }),
  // the Kit, look-only from the START menu (repacking is for rest stops and the fridge)
  openKit: () => fridge.show('carryon', { editable: false, view: 'binder' }).then(() => menu.refresh()),
  kitNew: () => Math.max(0, (state.techSeen?.length || 0) - (state.kitViewed || 0)),
  synergy: () => {
    const s = resolveCarryOn({ state, config }).synergy;
    return s ? { style: s.style, move: s.move?.name || s.move?.label || '' } : null;
  },
  feats: () => storyFeats({ state, flag: story.flag, mastery: regionProgress() }),
  achievements: () => gameAchievements({ state, flag: story.flag }),
  sights: () => (!story.flag('ep:done') ? [] : GREAT_SIGHT_PAGES).map((p) => ({ ...p, seen: !!story.flag(sightFlag(p.id)) })),
  magnets: () => magnetTally((id) => state.has(id)),
};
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
  canFly: (fp) => flyBlock(fp),
  onSave: () => saveGame(),
  onReset: () => {
    state.reset();
    // story mode: a fresh save starts with the Prologue, which only a fresh boot runs
    // (resetting: the unload / autosave persist must not write the old map and tile back over it)
    if (!story.legacy) { resetting = true; state.save({ force: true }); audio.play('back'); setTimeout(() => location.reload(), 300); return; }
    fx.dip(() => moveTo(world, world.spawn.x, world.spawn.y, 'down'), { out: 260, hold: 120, in: 520 });
    renderer.setFound?.(new Set());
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
  journal,
  onSelectArc: (arcId) => {
    if (!state.setActiveArc(arcId)) { audio.play('bump'); return; }
    audio.play('select');
    updateQuestTracker();
    showToast('🧭', 'Active campaign arc updated!', 1600);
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
  state.setPos(p.x, p.y, p.dir, engine.world.id);
  const ok = state.save({ force: true });
  audio.play(ok ? 'save' : 'back');
  showToast('💾', ok ? 'Youssef saved the game!' : 'Saving is unavailable in this browser — progress lasts this session.', 2200, ok ? 'good' : '');
}

/** true when Fly can take Youssef to `fp`, else a short reason (menu lock chip). */
function flyBlock(fp) {
  if (!story.hasAbility('fly')) return FLY_TEXT.needAbility;
  // Chapter 6: no flying in the walking boot (story mode; the legacy campaign keeps its own rules)
  if (state.isInjured && !story.legacy) return CH6_TEXT.fly;
  if (!state.hasVisitedTown?.(fp.town || fp.id)) return FLY_TEXT.locked;
  const r = world.regionAt?.(fp.x, fp.y);
  if (r && !story.canEnter(r)) return GATE_TEXT.sealed[r] || GATE_TEXT.sealed.default;
  return true;
}

function flyTo(fp) {
  const why = flyBlock(fp);
  if (why !== true) {
    audio.play('bump');
    showToast('✈', why === FLY_TEXT.locked ? FLY_TEXT.notVisited(fp.name) : why, 2600);
    return Promise.resolve(false);
  }
  return engine.withPause(() => travel(`FLYING TO ${fp.name.toUpperCase()}…`, () => moveTo(world, fp.x, fp.y, 'down'), { town: fp.town || fp.id }))
    .then(() => state.save());
}


// ── Transitions: doors, trips, arrivals, battles (js/ui/transitions.js · js/ui/veil.js) ──
// Every map change and teleport in this file goes through one of these
// (scripts/travels-transitions.test.mjs checks): the iris for doorways and
// scene cuts, the travel theater for trips, black for losses and wakes.
let fx = null; // createTransitions(), once the engine exists

/** Move Youssef (any map) with nothing on screen to show it: only ever called under a cover. */
function moveTo(map, x, y, dir) {
  if (map && map !== engine.world) engine.setMap(map, x, y, dir);
  else engine.teleport(x, y, dir);
  engine.player.frame = 0; // standing, already facing the way he'll walk
  engine.refreshActors();
}
/** Youssef's spot on screen as fractions (the iris closes and opens on him). */
function playerOnScreen() {
  const v = renderer.view?.();
  if (!v || !v.w || !v.h) return null;
  return { x: (engine.player.px + TILE / 2 - v.x) / v.w, y: (engine.player.py + TILE / 2 - v.y) / v.h };
}
/** The doorway iris around a move (doors, story scene cuts); reduced motion: a short fade. */
function doorway(map, x, y, dir, { sound = null } = {}) {
  if (sound) audio.play(sound);
  // already black (a scene's night() / fade holds the frame): just move.
  // A wipe here would play unseen, and its reduced-motion dip would lift
  // the black the scene is still holding
  if (veil.covered) { moveTo(map, x, y, dir); return Promise.resolve(); }
  return cutscene.wipe(() => moveTo(map, x, y, dir), {
    from: playerOnScreen,
    to: playerOnScreen,
    fallback: (mid) => fx.dip(mid, { out: 140, hold: 40, in: 200 }),
  }).then(() => flushBanner());
}

const DIR_STEP = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
/**
 * Where an establishing shot opens, from (px, py): the town's tallest named
 * building (the CN Tower, Notre-Dame, the lighthouse), else what its photo
 * spot looks at, else its magnet — the first at least 5 tiles off — else a
 * crane shot from 9 tiles above him.
 */
function landmarkOf(townId, px, py) {
  const t = world.towns?.find((r) => r.id === townId);
  if (!t) return null;
  const inT = (x, y) => x >= t.x0 && x <= t.x1 && y >= t.y0 && y <= t.y1;
  const named = world.buildings.filter((b) => b.name && inT(b.x, b.y))
    .sort((a, b) => (b.h * 3 + b.w) - (a.h * 3 + a.w))
    .map((b) => ({ x: b.x + (b.w - 1) / 2, y: b.y + (b.h - 1) / 2 }));
  const views = world.photoSpots.filter((sp) => inT(sp.x, sp.y)).map((sp) => {
    const d = DIR_STEP[sp.dir] || DIR_STEP.up;
    return { x: sp.x + d[0] * 2, y: sp.y + d[1] * 2 };
  });
  const magnets = world.stickers.filter((sp) => inT(sp.x, sp.y)).map((sp) => ({ x: sp.x, y: sp.y }));
  const far = [...named, ...views, ...magnets].find((c) => Math.abs(c.x - px) + Math.abs(c.y - py) >= 5);
  return far || { x: px, y: py - 9 };
}
/** First frame of an establishing shot, set under the travel theater. false = no shot (not a town on the overworld). */
function holdEstablishing(townId) {
  if (engine.world !== world) return false;
  const p = engine.player;
  const lm = landmarkOf(townId, p.x, p.y);
  if (!lm) return false;
  let dx = lm.x - p.x, dy = lm.y - p.y;
  const d = Math.abs(dx) + Math.abs(dy);
  if (d > 30) { const k = 30 / d; dx *= k; dy *= k; } // a long way off: start part-way, the glide stays a glide
  fx.hold(p.x + dx, p.y + dy);
  return true;
}
/** The glide down to Youssef (~1.1 s after the reveal); any input lands it. */
async function establish() {
  beatMode = 'arrive';
  beatSkip = () => fx.skip();
  try { await fx.glideHome({ hold: 140, ms: 1000 }); } finally {
    beatSkip = null;
    if (beatMode === 'arrive') beatMode = null;
  }
}
/**
 * A trip (plane, boat, car, train): the travel theater, the move under it,
 * and on the first landing in a town an establishing shot — the camera
 * opens on the landmark with the zone banner and glides down to Youssef.
 */
async function travel(label, place, { sound = 'fly', vehicle = 'plane', town = null } = {}) {
  const first = !!town && !state.hasVisitedTown?.(town);
  let shot = false;
  await fly.run(label, () => {
    place();
    if (engine.player) engine.player.frame = 0;
    if (first) shot = holdEstablishing(town);
  }, { sound, vehicle, onReveal: () => { if (shot) beatMode = 'arrive'; flushBanner(); } });
  if (shot) await establish();
  else flushBanner();
}

/**
 * A story photo (ui.photo): Youssef walks the last few tiles to the spot and
 * turns to the view; from further off (or no path) a short dip to black.
 */
async function stepToSpot(spot) {
  const p = engine.player;
  const d = Math.abs(p.x - spot.x) + Math.abs(p.y - spot.y);
  const here = (engine.world || world).photoSpots?.includes(spot);
  if (d === 0) { engine.face('player', spot.dir); return; }
  if (here && d <= 5 && !reducedMotion()) {
    const ok = await engine.guideTo(spot.x, spot.y);
    if (ok && p.x === spot.x && p.y === spot.y) {
      await wait(90);
      engine.face('player', spot.dir);
      await wait(160);
      return;
    }
  }
  await fx.dip(() => { moveTo(engine.world, spot.x, spot.y, spot.dir); }, { out: 160, hold: 60, in: 240 });
}

/** Into a battle: the shutter closes under the VS card / the duel as it opens. */
function battleIn() { veil.shut(reducedMotion() ? 120 : 260); }
/** Out of a battle: the duel fades onto the closed shutter, which parts onto the world. */
function battleOut() { return veil.covered ? veil.open(reducedMotion() ? 160 : 380) : Promise.resolve(); }

// ── 6. Shared feedback helpers ──
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const playerTop = () => ({ x: engine.player.px + 8, y: engine.player.py });

function levelUp(r) {
  if (!r?.leveledUp || storyQuiet) return;
  audio.play('levelUp');
  showToast('⬆', `LEVEL UP! Youssef is now LV ${r.level}!`, 2200, 'good');
}

/** Heals / refuels with a little heart burst (buildings, tea, bag items). */
function cozy(sound = 'eat') {
  audio.play(sound);
  const p = playerTop();
  particles.hearts(p.x, p.y);
}

// ── 7. Side quests ──
let storyQuiet = false; // Chapter 5's last act: no toasts, no level-up fanfare
let quietHud = false;    // a quiet stretch that keeps the HUD up (the Epilogue after the credits)
let heldMs = 0, hudOut = false; // tick(): how long a scene has held the frame; the HUD was out last frame
const HUD_HOLD_MS = 180;

/**
 * Story mode: a side-quest or mastery toast never lands on top of a scene, a
 * flight or a panel. While one is up the announcement waits (sceneBusy) and
 * plays once Youssef is free again (flushQuestNews, from checkAutoQuests);
 * inside a quiet scene (storyQuiet) it is dropped, as before.
 */
const questNews = [];
function sceneBusy() {
  if (story.legacy || !engineReady) return false;
  return engine.paused || mode() !== 'play' || !!setPieces?.active;
}
let newsTimer = 0;
function flushQuestNews() {
  clearTimeout(newsTimer);
  if (!questNews.length) return;
  // a quiet scene swallows the news; news older than 30 s is stale (the progress is in the Quests tab)
  if (storyQuiet) { questNews.length = 0; return; }
  while (questNews.length && Date.now() - questNews[0][2] > 30000) questNews.shift();
  if (!questNews.length) return;
  if (sceneBusy()) { newsTimer = setTimeout(flushQuestNews, 700); return; } // try again once the scene ends
  const [questId, res] = questNews.shift();
  announceQuest(questId, res);
  if (questNews.length) setTimeout(flushQuestNews, 1800);
}

/** Mastery stars: a region whose every photo, traveller and sighting is in earns its star (once). */
function markMastery({ quiet = false } = {}) {
  if (story.legacy || !story.flag('story:begun')) return;
  if (!quiet && (storyQuiet || sceneBusy())) return; // the star waits for a free moment
  for (const r of regionProgress()) {
    if (!r.complete || story.flag(masteredFlag(r.id))) continue;
    story.setFlag(masteredFlag(r.id));
    if (!quiet && !storyQuiet) showToast('★', POSTGAME_STORY_TEXT.mastered(REGION_NAMES[r.id] || r.id.toUpperCase()), 2800, 'good');
  }
}

/**
 * A chapter that takes over an NPC or a building still counts the visit for
 * the owner's side quest that lives there (Aya in Moncton, the Halifax
 * lighthouse, the Larache tea stall…), quietly during a quiet scene. The
 * Comeback's steps belong to Chapter 6; the Tofino plunge to Chapter 1.
 */
function storyTouch(ref) {
  if (!ref?.questId || !ref.flag || ref.questId === 'the_comeback' || ref.flag === 'tofino_plunge') return;
  advanceQuest(ref.questId, ref.flag, { quiet: storyQuiet });
}

/**
 * Complete a quest step with the right fanfare. Idempotent and cheap,
 * so milestone checks can call it freely. `quiet` skips sound & toasts.
 */
function advanceQuest(questId, stepId, opts) {
  return announceQuest(questId, state.completeStep(questId, stepId), opts);
}

/** Sound, particles & toasts for a completeStep() result (no-op if nothing new). */
function announceQuest(questId, res, { quiet = false } = {}) {
  if (!res.stepNew || quiet || storyQuiet) return res; // a quiet scene stays quiet
  if (sceneBusy()) { if (questNews.length < 6) questNews.push([questId, res, Date.now()]); flushQuestNews(); return res; }
  const quest = res.quest;
  if (res.questCompleted) {
    audio.play('questDone');
    const p = playerTop();
    particles.confetti(p.x, p.y);
    engine.showEmote('music', 1.4);
    showToast('★', `QUEST COMPLETE: ${quest.name}!  +${res.xp} XP`, 3000, 'good');
    if (res.titleUnlocked) showToast('🎖', `New title unlocked: “${res.titleUnlocked}” — equip it on your Travel Card.`, 3000, 'good');
    levelUp(res);
  } else {
    const prog = state.questProgress(questId);
    const first = prog.done === 1;
    audio.play(first ? 'questStart' : 'select');
    showToast('❖', `${first ? 'Quest started' : 'Quest updated'}: ${quest.name} — ${res.step.label} ✓ (${prog.done}/${prog.total})`, 2800);
  }
  return res;
}

// Which continent a zone belongs to (for Proper Triangulation); null = open sea
const CONTINENT_OF_ZONE = new Map(world.zones.map((z) => [z.name, z.continent || null]));

/** Milestone-driven quest steps; safe to call any time. */
function checkAutoQuests(opts) {
  story.poll(); // built chapters complete steps from their done(ctx) predicates
  if (!sideQuests.length) return;
  const d = state.data;
  if (state.collectedCount >= 1) advanceQuest('ottawa_launch', 'first_sticker', opts);
  if (!story.legacy && story.flag('c1:plunge')) advanceQuest('pacific_crew', 'tofino_plunge', opts);
  markMastery(opts);
  flushQuestNews();
  if (d.discovered.includes('HOPEWELL ROCKS')) advanceQuest('maritime_road', 'see_hopewell', opts);
  const continents = new Set(d.discovered.map((n) => CONTINENT_OF_ZONE.get(n)).filter(Boolean));
  const p = engine.player;
  // position counts only on the overworld (an interior's or a dream's tiles are not the globe's)
  const onWorld = engine.world === world;
  const here = onWorld && world.continentAt ? world.continentAt(p.x, p.y) : null;
  if (continents.has('EUROPE') || here === 'EUROPE' || (onWorld && p.x >= EUROPE_MIN_X && p.y < AFRICA_MIN_Y)) advanceQuest('maritime_road', 'cross_atlantic', opts);
  if (continents.has('CANADA') && continents.has('EUROPE') && continents.has('AFRICA')) advanceQuest('proper_triangulation', 'three_continents', opts);
  if (d.discovered.length >= 18) advanceQuest('proper_triangulation', 'discover_18', opts);
  if (state.sightingCount >= 5) advanceQuest('proper_triangulation', 'sightings_5', opts);
  // Every snapped viewpoint counts for its quest (heals saves cut mid-postcard)
  for (const spot of world.photoSpots) {
    if (spot.questId && state.snappedPhotosSet.has(spot.id)) advanceQuest(spot.questId, spot.id, opts);
  }
}

// ── 8. Music: the cue for this moment (js/game/music/director.js) ──
// A fresh game opens on the title cue; Continue never does
const MUSIC_FRESH = !story.legacy && !warp && !story.flag('story:begun');
function musicRegionAt(x, y) {
  const inner = engineReady ? engine.world : null;
  const map = inner && inner !== world ? inner.id : 'world';
  return resolveField({
    chapter: story.currentId, flag: (k) => story.flag(k), map, x, y,
    city: map === 'world' ? world.cityZoneAt(x, y)?.name || null : null,
    region: map === 'world' ? world.regionAt?.(x, y) || null : inner?.region || null,
    fresh: MUSIC_FRESH, legacy: story.legacy, atmo: atmoPreset,
    side: story.chapters.filter((c) => c.kind === 'side' && story.sideActive(c.id)).map((c) => c.id),
  });
}

// ── 9. Bag ──
function useBagItem(itemId) {
  const r = state.useItem(itemId);
  const item = r.item || itemById.get(itemId);
  if (r.ok) {
    cozy('eat');
    const gains = [r.hpDelta ? `+${r.hpDelta} HP` : '', r.staminaDelta ? `+${r.staminaDelta} STA` : ''].filter(Boolean).join(' · ');
    showToast(item.emoji || '🍽', `${item.useText || `Youssef used the ${item.name}.`} ${gains}`, 2600, 'good');
  } else if (r.reason === 'full') {
    audio.play('bump');
    showToast(item?.emoji || '🎒', 'Youssef is already full of energy! Save it for later.', 2000);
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
  const w = engine.world || world; // an interior's own spots (Chapter 7: the Como villas)
  const here = w.photoSpotAt(x, y);
  if (here) return here;
  let best = null, bestD = 3;
  for (const s of w.photoSpots) {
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
  // a photo brief (Cannes, the Castle Hill stakeout) owns the camera
  if (setPieces?.active?.kind === 'shoot') { if (!engine.player.moving) setPieces.snap(); else engine.afterStep(() => setPieces.snap()); return; }
  // the dark cave: the camera button fires the flash
  if (setPieces?.active?.fire) { setPieces.snap(); return; }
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

  const here = engine.world || world;
  const zoneName = spot?.zone || here.cityZoneAt(p.x, p.y)?.name || here.regionZoneAt(p.x, p.y)?.name || engine.zone || 'THE WILD';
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
      city: here.cityZoneAt(p.x, p.y)?.name || '',
      zone: zoneName,
      caption: night ? `A quiet night in ${zoneName}.` : `Wandering through ${zoneName}.`,
    };
  const res = state.savePhoto({ ...photo, x: p.x, y: p.y, theme: getTheme(), at: Date.now(), thumb });

  if (spot) {
    // Record the quest step now (saved with the photo); celebrate after the card.
    // questId null: a story postcard that belongs to no quest (the Como villas)
    const questId = spot.questId === null ? null : (spot.questId || 'a7iii_roll');
    const step = questId ? state.completeStep(questId, spot.id) : null;
    await wait(260); // let the flash land before the card slides in
    if (!storyQuiet) audio.play('photoSpot'); // the calm Rabat shot: the shutter alone
    if (res.photo) await camera.showPostcard(res.photo, { isNewSpot: res.isNewSpot, xp: res.xp });
    if (!storyQuiet) levelUp(res);
    if (questId) announceQuest(questId, step);
  } else {
    showToast('📷', `Postcard snapped in ${zoneName}! Saved to Postcards.${res.xp ? `  +${res.xp} XP` : ''}`, 2400);
    levelUp(res);
  }
  menu.refresh();
  if (!story.legacy) afterStory(); // a postcard can finish a story step (Parliament Hill)
}

// ── 11. Story, buildings, NPCs & encounters ──
let lastEncounter = 0;
let lastTrailBump = 0;

const REGION_DONE = {
  CANADA: ['★ CANADA COMPLETE! ★', 'From Tofino\'s surf to Halifax\'s lighthouse: all 7 Canadian stickers are on the fridge.', `Bonus: +${XP_REWARD.region} XP.`],
  EUROPE: ['★ EUROPE COMPLETE! ★', 'Canals, Alps, the Riviera and Andalusia — all 13 European stickers collected!', `Bonus: +${XP_REWARD.region} XP.`],
  AFRICA: ['★ MOROCCO COMPLETE! ★', 'Larache and Rabat, side by side on the fridge. Marhba!', `Bonus: +${XP_REWARD.region} XP.`],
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
      await dialogue.say('Rest first, Youssef. Home to ice the Achilles, then back here for physio.', name);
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
    // Legacy campaign only — in the story RIVAL FATE waits on Chapter 5's court
    if (story.legacy && planned.length && planned.every((s) => state.has(s.id))) {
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
    'Open the map to fly there, or walk east to the pier. Go and get them, Youssef.',
  ] : [
    'The Grand Continental is back on the board — Paris, Milan, Lake Como, La Spezia, Interlaken, Lucerne and Rabat, Summer 2027!',
    'Every cyan sticker is already on your fridge. Now go and live them, Youssef.',
  ], 'OTTAWA AIR TERMINAL');
  menu.refresh();
}

/** RIVAL FATE's take on the road Youssef took through Acts I–III. */
function fateOnTheJourney(loadout) {
  const names = loadout.order.map((id) => arcById.get(id)?.short || id);
  if (names.length < 3) {
    return [
      '"So. The traveller who already holds every ticket."',
      `"Show me what your road has taught you, ${config.character.name}… before I show you mine."`,
    ];
  }
  const syn = loadout.synergy;
  return [
    `"${names.join(' → ')}. ${syn ? `The ${syn.style}.` : ''} I watched every step of it, ${config.character.name}."`,
    syn ? `"Your road even forged a move of its own: ${syn.move.label}. Impressive."` : '"Every arc you cleared is in your moveset now. Impressive."',
    '"But every journey has one road it cannot take. Let\'s find out which one is yours."',
  ];
}

/** Act 1 — RIVAL FATE blocks the first 2026 sticker. Resolves after the clinic wake-up. */
async function achillesDuel(sticker) {
  // Youssef walks in with the moveset his clear order built (synergy move included)
  const loadout = buildLoadout({ state, config });
  engine.showEmote('!', 0.6);
  await wait(350);
  await dialogue.say(fateOnTheJourney(loadout), 'RIVAL FATE');
  // duel.run() plays the battleStart cue itself with its shutter wipe
  battleIn();
  await duel.run({
    playerName: config.character.name,
    level: state.level,
    city: sticker.city,
    playerCanvas: makePlayerDuelCanvas(),
    rivalCanvas: [makeRivalSprite(0), makeRivalSprite(1)], // two-frame idle
    moves: loadout.moves,
  });
  // the shutter stays shut: the clinic is behind it when it lifts
  await fx.fade(400);
  state.setInjuryStage('boot'); // HP 15, stamina ≤ 40, pins The Comeback
  const spot = world.clinicSpawn;
  moveTo(world, spot.x, spot.y, spot.dir); // facing DR. SAMI
  audio.setRegion(musicRegionAt(engine.player.x, engine.player.y));
  updateHud();
  updateQuestTracker();
  menu.refresh();
  state.save({ force: true });
  await wait(500);
  await fx.unfade(1100);
  const sami = world.npcs.find((n) => n.id === 'physio');
  await dialogue.say(sami?.bootLines?.length ? sami.bootLines : [
    'Surgery went cleanly, Youssef — full Achilles tendon repair and a walking boot.',
    'Rest at home, clear physio here at the clinic, then rebook the flights for SUMMER 2027.',
  ], sami?.name || 'DR. SAMI');
  showToast('❖', 'New story quest: The Comeback (2026 → 2027)', 2800);
}

// ── 11b. Campaign: arcs, duel trainers, Act IV ──
const arcLabel = (a) => `ARC ${a.num}: ${String(a.short || a.name).toUpperCase()}`;
const openArcs = () => campaignArcs.filter((a) => !state.isArcCleared(a.id));

/** Where to start an arc: its first fly point + the next waypoint. */
function arcDirections(arc) {
  const fp = world.flyPoints.find((f) => f.id === arc.startFly);
  const step = getNextCampaignStep({ state, world, config });
  const lines = [];
  if (step.arc === arc && step.label) {
    const p = engine.player;
    const d = Number.isInteger(step.targetX) ? describeDirection(p.x, p.y, step.targetX, step.targetY) : null;
    lines.push(`Next waypoint: ${step.label}${d?.dir ? ` — ${d.dir.toLowerCase()}, ${d.dist} tiles from here` : ''}.`);
  }
  if (fp) lines.push(`Open the map to fly to ${fp.name}, or follow the compass on your quest tracker.`);
  return lines;
}

/** Prof. Atlas has already given his full campaign briefing (any save version). */
const atlasBriefed = () => state.hasFlag('atlas_briefed') || state.hasFlag('campaign_brief');

/**
 * Whether talking to Prof. Atlas leads to his campaign talk: always before
 * Act IV's comeback story, and afterwards only while Arcs I–III remain open
 * (older saves that reached the Achilles story without clearing every arc).
 */
const atlasHasCampaignTalk = () => campaignArcs.length > 0 && (state.injuryStage === 'none' || openArcs().length > 0);

/**
 * Prof. Atlas' campaign briefing + arc picker (any order; attacks adapt to
 * the order and gear; all three unlock Act IV). The full multi-page briefing
 * plays once (`full` = forced, first-time talk); later talks are a one-line
 * check-in + the arc picker.
 */
async function campaignBriefing({ full = false } = {}) {
  if (!atlasHasCampaignTalk()) return;
  const name = 'PROF. ATLAS';
  if (state.injuryStage === 'none' && state.act4Unlocked && state.arcOrder.length >= campaignArcs.length) {
    const lo = buildLoadout({ state, config });
    await dialogue.say([
      `All three arcs cleared — ${lo.order.map((id) => arcById.get(id)?.short || id).join(' → ')}! ${lo.synergy ? `The ${lo.synergy.style}.` : ''}`,
      `ACT IV: THE GRAND CONTINENTAL (${state.tripYear}) is open. Step onto any cyan sticker — Paris is a fine place to start.`,
      lo.synergy ? `And take ${lo.synergy.move.label} with you. Something tells me you'll need it.` : 'Something tells me you\'ll need every move you\'ve got.',
    ], name);
    return;
  }
  const cleared = state.arcOrder.length;
  if (full || !atlasBriefed()) {
    await dialogue.say([
      'Your journey has THREE PLAYABLE ARCS: ARC I · THE PACIFIC CROSSING, ARC II · THE ATLANTIC ROAD, and ARC III · MEDITERRANEAN & MOROCCO.',
      'Clear an arc by collecting its city stickers and beating its duel boss. Tackle them in ANY ORDER you like!',
      'Your battle attacks ADAPT to your order and your gear: the first arc you clear sets your Traveler Style, the second fills your tactical slot — and your postcards and Bag snacks power up the rest.',
      state.injuryStage === 'none'
        ? 'Clear all three and ACT IV: THE GRAND CONTINENTAL (2026) unlocks — with a signature Synergy Move only YOUR route can forge.'
        : 'Clear all three and your route fuses into a signature Synergy Move only YOUR journey can forge.',
    ], name);
    state.setFlag('campaign_brief');
    state.setFlag('atlas_briefed');
  } else {
    const left = openArcs().map((a) => a.short || a.name);
    await dialogue.say(`Welcome back, Youssef! ${cleared}/${campaignArcs.length} arcs cleared — still open: ${left.join(', ')}. Which route today?`, name);
  }
  const options = [...campaignArcs.map((a) => `${arcLabel(a)}${state.isArcCleared(a.id) ? ' ✓' : ''}`), 'KEEP EXPLORING'];
  const pick = await dialogue.ask('Which arc will you follow?', options, name);
  const arc = campaignArcs[pick];
  if (!arc) {
    await dialogue.say('Splendid — the world rewards wanderers. Your quest tracker will point the way whenever you need it.', name);
    return;
  }
  state.setActiveArc(arc.id);
  audio.play('select');
  updateQuestTracker();
  showToast('🧭', `Active arc: ${arc.name}`, 1800);
  await dialogue.say([
    state.isArcCleared(arc.id) ? `${arc.name} is already cleared — but the road is always open for a victory lap!` : arc.summary,
    ...arcDirections(arc),
  ], name);
}

/** Badge, reward move, order passive — and Act IV + the order synergy on the third arc. */
async function celebrateArcCleared(arc) {
  if (!arc) return;
  audio.play('region');
  const p = playerTop();
  particles.confetti(p.x, p.y);
  engine.showEmote('music', 1.4);
  const lo = buildLoadout({ state, config });
  const rank = state.arcOrder.indexOf(arc.id) + 1;
  const move = config.arcMoves?.[arc.rewardMove];
  const pages = [
    `★ ARC ${arc.num} CLEARED: ${arc.name.toUpperCase()}! ★`,
    `${arc.badge} earned!  +${XP_REWARD.arc} XP arc bonus.`,
  ];
  if (move && rank === 1) {
    pages.push(`New signature move: ${move.label} — ${move.desc} It takes your SIGNATURE slot.`);
    if (lo.passive) pages.push(`First arc cleared → Traveler Style: ${lo.passive.name}. ${lo.passive.desc}, in every battle!`);
  } else if (move && rank === 2) {
    pages.push(`New move: ${move.label} — ${move.desc} As your SECOND arc it fills your TACTICAL slot. Your clear order is shaping your moveset!`);
  } else if (move) {
    pages.push(`${move.label} mastered — and a third arc does something special to your SIGNATURE slot…`);
  }
  showToast('🏅', `${arc.badge} earned!`, 2600, 'good');
  const route = lo.order.map((id) => arcById.get(id)?.short || id).join(' → ');
  const synergyPages = lo.synergy ? [
    `Your route — ${route} — forged a one-of-six travel style: ${lo.synergy.style.toUpperCase()}!`,
    `ORDER SYNERGY MOVE: ${lo.synergy.move.label} — ${lo.synergy.move.desc} It fuses into your SIGNATURE slot (Slot 1).`,
  ] : [];
  if (state.arcOrder.length >= campaignArcs.length && state.injuryStage !== 'none') {
    // An older save that already lived through Act IV: no second unlock fanfare
    await dialogue.say([...pages, ...synergyPages], 'PROF. ATLAS');
  } else if (state.act4Unlocked && state.arcOrder.length >= campaignArcs.length) {
    await dialogue.say(pages, 'PROF. ATLAS');
    audio.play('master');
    particles.confetti(p.x, p.y);
    const act4 = [`★ ACT IV UNLOCKED: THE GRAND CONTINENTAL (${state.tripYear})! ★`, ...synergyPages];
    act4.push('Paris, Milan, Lake Como, La Spezia, Interlaken, Lucerne and Rabat await. Step onto any cyan sticker to board!');
    await dialogue.say(act4, 'PROF. ATLAS');
    showToast('★', 'ACT IV UNLOCKED: The Grand Continental!', 3000, 'good');
  } else {
    const left = openArcs();
    const goal = state.injuryStage === 'none' ? 'unlock ACT IV' : 'forge your Order Synergy Move';
    if (left.length) pages.push(`${left.length} arc${left.length === 1 ? '' : 's'} to go: ${left.map((a) => a.name).join(' & ')}. Clear ${left.length === 1 ? 'it' : 'them all'} to ${goal}!`);
    await dialogue.say(pages, 'PROF. ATLAS');
  }
  updateQuestTracker();
  menu.refresh();
}

/** The Act IV gate: cyan 2026 stickers wait until all three arcs are cleared. */
async function act4Gate() {
  audio.play('bump');
  const left = openArcs().map((a) => `${arcLabel(a)} (${a.name})`);
  await dialogue.say([
    `HOLD ON! Act IV: The Grand Continental (2026) unlocks once you clear all 3 travel arcs (${state.arcOrder.length}/3 cleared)!`,
    `Still to clear: ${left.join(' · ')}.`,
    'Open Quests to pick an arc, or talk to PROF. ATLAS in Ottawa. The compass on your quest tracker will lead the way.',
  ], 'PROF. ATLAS');
}

/** Moves in `after` that weren't in `before` (by id). */
const newMoves = (before, after) => after.moves.filter((m) => !before.moves.some((b) => b.id === m.id));

// ── Battles: carry-on, memory, losses, respawn ──
const easierFlag = (id) => `easier_${id}`;

/** Where a lost battle wakes Youssef: the last rest stop, else his own bed. */
function respawnPoint() {
  const r = state.respawn;
  if (r && mapOf(r.map)) return r;
  const bed = maps.house?.restStops?.[0];
  if (bed) return { map: 'house', x: bed.x, y: bed.y + 1, dir: 'up', town: 'ottawa' };
  return { map: 'world', ...world.spawn, dir: 'down', town: 'ottawa' };
}
const placeName = (r) => (r.map === 'house' ? HOUSE_TEXT.name
  : r.map && r.map !== 'world' && mapOf(r.map)?.name ? mapOf(r.map).name // an interior rest stop (the Arena concourse)
    : (world.flyPointById?.(r.town)?.name || world.townAt?.(r.x, r.y)?.id || 'the rest stop'));

/**
 * The one way every battle runs: the packed carry-on, the foe's memory of
 * your opener, the easier attempt after three losses, and remembering it all.
 * Returns duel.battle()'s result (null / interrupted = closed mid-battle).
 */
/** The battle pack + rules: the boot's seated pack (WAVE / GRIT / SPEED stay in the bag), LUCID, SCAR TISSUE. */
function battlePack(lo) {
  const extras = battleExtras({ injuryStage: story.legacy ? 'none' : state.injuryStage, learnedMoveIds: state.learnedMoveIds, dreaming: !!engine?.dreaming });
  const moves = extras.blockTypes.length ? seatedMoves(lo.moves, learnedMoves({ state, config }), extras.blockTypes) : lo.moves;
  return { ...lo, moves, ...extras };
}

async function fightFoe(id, spec, foeCanvas) {
  // Duels v2: auto mode packs for this foe; weaknesses found in earlier
  // fights start revealed (state.foeNotes)
  const lo = resolveCarryOn({ state, config, foe: spec });
  Object.assign(lo, battlePack(lo));
  const easier = state.hasFlag(easierFlag(id));
  const notes = state.foeNotesOf?.(notesKey(spec)) || [];
  // the first duel teaches momentum, intent and the BREAK in three lines, once per save
  const lesson = withLesson(spec, { taught: state.hasFlag(LESSON_FLAG) });
  const known = notes.length ? { ...lesson, revealed: notes } : lesson;
  const foe = easier ? easierFoe(scaleFoe(known, state.level)) : known;
  battleIn();
  const res = await duel.battle({
    playerName: config.character.name,
    level: state.level,
    hp: state.hp,
    maxHp: state.maxHp,
    moves: lo.moves,
    passive: lo.passive,
    blockTypes: lo.blockTypes,
    traits: lo.traits,
    foe,
    scale: !easier,
    memory: state.battleMemory(spec.memoryOf || id) || {}, // memoryOf: read another fight's memory (Fate '27 reads 2026)
    year: state.tripYear,
    playerCanvas: makePlayerDuelCanvas(),
    foeCanvas,
  });
  await battleOut();
  if (!res || res.interrupted) return res;
  if (lesson !== spec) state.setFlag(LESSON_FLAG);
  state.logFoe?.(notesKey(spec), res.outcome === 'won'); // the Kit's foe pages
  state.rememberBattle(id, { opener: res.opener, openerLabel: res.openerLabel || res.opener, typeUsage: res.typeUsage });
  // career uses rank techniques up; found weaknesses are remembered per foe
  const ups = state.addTechUses?.(res.uses) || [];
  state.addFoeNotes?.(res.revealed);
  // written now, not at the next autosave: a phone that drops the tab
  // must not take back a rank-up its toast already announced
  state.save?.();
  for (const u of ups) showToast('★', `${TECH[u.id]?.name || u.id} · RANK ${u.rank === 3 ? 'III' : 'II'}`, 2600, 'good');
  if (res.outcome === 'won') { state.clearLosses(id); story.dispatch('battleWon', id); story.poll(); }
  return res;
}

/**
 * A lost battle is never a game over: Youssef wakes at his last rest stop
 * with full HP and nothing lost. Three losses to one foe offer an easier try.
 */
async function battleLost(id, name, line, speaker) {
  const losses = state.recordLoss(id);
  await dialogue.say(line || `${name} won this round!`, speaker);
  // the screen drains to black, a beat, and Youssef wakes at the rest stop
  const r = respawnPoint();
  await fx.fade(reducedMotion() ? 200 : 900);
  moveTo(mapOf(r.map) || world, r.x, r.y, r.dir);
  state.restoreAll();
  await wait(reducedMotion() ? 120 : 650);
  await fx.unfade(reducedMotion() ? 260 : 1100);
  audio.play('heal');
  const p = playerTop();
  particles.hearts(p.x, p.y);
  showToast('💤', LOSS_TEXT.woke(placeName(r)), 2600, 'good');
  if (losses >= 3 && !state.hasFlag(easierFlag(id))) {
    const c = await dialogue.ask([LOSS_TEXT.easier(name)], [LOSS_TEXT.easierYes, LOSS_TEXT.easierNo]);
    if (c === 0) { state.setFlag(easierFlag(id)); showToast('🫶', LOSS_TEXT.easierOn, 2000); }
  }
  menu.refresh();
}

/** A Keeper win stamps the passport and may unlock an ability. */
async function earnStamp(keeperId) {
  const st = stampByKeeper(keeperId);
  if (!st || state.hasStamp(st.id)) return;
  state.addStamp(st.id);
  engine.refreshWalker();
  audio.play('stamp');
  await dialogue.say(STAMP_TEXT.earned(st.name, abilityById(st.ability)?.name || null), 'PASSPORT');
}

/** Bring overworld HP in line with the battle's result (cozy floor: never 0). */
function syncBattleHp(remaining) {
  const target = Math.max(0, Math.min(state.maxHp, Math.round(Number(remaining) || 0)));
  if (target > state.hp) state.healHp(target - state.hp);
  else if (target < state.hp) state.damageHp(state.hp - target);
}

/** A visible duel trainer: challenge, the real battle, and its rewards. */
async function duelistEncounter(d) {
  const spec = duelSpecs[d.id];
  const name = spec?.name || d.name || 'TRAVELLER';
  if (!spec) { await dialogue.say(`${name} is warming up. Come back later!`, name); return; }
  const speaker = spec.title ? `${name} · ${spec.title}` : name;
  const beaten = state.hasDefeated(d.id);

  if (state.isInjured) {
    await dialogue.say(beaten
      ? `${name} spots the walking boot. "Rematch when that Achilles heals. Go see DR. SAMI!"`
      : `${name} spots the walking boot. "No duels in a cast, champ. Clear physio at Ottawa Ortho Clinic, then come find me."`, speaker);
    return;
  }
  // The mid-boss opens the road to its arc's boss
  const arc = arcById.get(spec.arc);
  if (!beaten && spec.role === 'boss' && arc?.midBossId && !state.hasDefeated(arc.midBossId)) {
    const mid = duelSpecs[arc.midBossId];
    const midSpot = world.duelistById?.(arc.midBossId);
    const town = midSpot ? world.cityZoneAt(midSpot.x, midSpot.y)?.name : null;
    await dialogue.say([
      spec.intro,
      `"Not so fast. First prove you can keep your footing — beat the ${mid?.name || 'GORGE GUARDIAN'}${town ? ` in ${town.charAt(0)}${town.slice(1).toLowerCase()}` : ''}. Then we talk."`,
    ], speaker);
    return;
  }

  const choice = beaten
    ? await dialogue.ask([spec.rematchLine || `"Back for more?"`], ['REMATCH!', 'NOT NOW'], speaker)
    : await dialogue.ask([spec.intro || `${name} wants a round.`, `${name} · ${spec.title || 'TRAVELLER'} challenges you to a duel!`], ['ACCEPT DUEL!', 'NOT YET'], speaker);
  if (choice !== 0) {
    await dialogue.say(beaten ? '"Anytime. I\'ll be right here."' : `"Take your time. ${name} doesn't go anywhere."`, speaker);
    return;
  }

  const before = buildLoadout({ state, config });
  engine.showEmote('!', 0.6);
  await wait(300);
  const res = await fightFoe(d.id, spec, [makeDuelistSprite(d.id, 0), makeDuelistSprite(d.id, 1)]);
  if (!res || res.interrupted) return; // closed mid-battle: no penalty, no reward

  const p = playerTop();
  if (res.outcome === 'won') {
    syncBattleHp(res.remainingHp);
    if (beaten) {
      // duel.battle() already played the victory fanfare
      particles.confetti(p.x, p.y);
      engine.showEmote('music', 1.2);
      await dialogue.say([spec.victoryLine || `${name} was defeated!`, `Friendly rematch won in ${res.turns} turn${res.turns === 1 ? '' : 's'}. Bragging rights: renewed.`], speaker);
      return;
    }
    const r = state.defeatDuelist(d.id, spec.xp || 0);
    particles.confetti(p.x, p.y);
    engine.showEmote('music', 1.4);
    const after = buildLoadout({ state, config });
    // An arc-clearing win: celebrateArcCleared() announces the badge, the arc
    // XP bonus and the new Arc / Synergy move — don't say them twice here
    const duelXp = r.clearedArc ? Math.max(0, r.xp - XP_REWARD.arc) : r.xp;
    const pages = [spec.victoryLine || `${name} was defeated!`, `${name} defeated in ${res.turns} turn${res.turns === 1 ? '' : 's'}!  +${duelXp} XP`];
    if (!r.clearedArc) for (const m of newMoves(before, after)) pages.push(`New move learned: ${m.label}! ${m.desc || ''}`.trim());
    // A boss win whose arc still has stickers out: the badge waits for them
    if (!r.clearedArc && arc && spec.role !== 'rival' && !state.isArcCleared(arc.id)) {
      const pr = state.arcProgress(arc.id);
      const missing = pr.stickersTotal - pr.stickersHave;
      if (spec.role === 'boss' && missing > 0) {
        pages.push(`Collect the last ${missing} ${arc.short} sticker${missing === 1 ? '' : 's'} to clear ${arcLabel(arc)} and claim the ${arc.badge}!`);
      } else if (spec.role === 'midboss') {
        const boss = duelSpecs[arc.bossId];
        if (boss) pages.push(`The road to the ${boss.name} is open!`);
      }
    }
    await dialogue.say(pages, speaker);
    levelUp(r);
    await earnStamp(d.id);
    menu.refresh();
    updateQuestTracker();
    if (r.clearedArc) await celebrateArcCleared(r.clearedArc);
    return;
  }

  // Lost: never a game over — wake at the last rest stop, full HP, nothing lost
  await battleLost(d.id, name, spec.defeatLine, speaker);
}

/** A route traveller: spotted (walks up) or talked to, then a real battle. */
async function travellerEncounter(ref, { talked = false } = {}) {
  const spec = foeSpec(ref.foe) || duelSpecs[ref.foe];
  const name = spec?.name || ref.name || 'TRAVELLER';
  const speaker = spec?.title ? `${name} · ${spec.title}` : name;
  if (!spec) { await dialogue.say(`${name} is resting.`, name); return; }
  if (state.hasDefeatedTraveller(ref.id)) {
    await dialogue.say(spec.afterDefeat || TRAVELLER_TEXT.beaten(name), speaker);
    return;
  }
  if (state.isInjured) {
    await dialogue.say(`${name} spots the walking boot. "Heal up first — I'll be on this road."`, speaker);
    return;
  }
  const t = engine.travellers.find((x) => x.id === ref.id);
  if (!talked && t) {
    // "!" then they walk up to Youssef (render offset only; the post stays put)
    audio.play('encounter');
    engine.showEmote('!', 0.8);
    await wait(450);
    const d = SIGHT_DIRS[t.dir];
    const steps = approachPath(t, engine.player.x, engine.player.y);
    for (let k = 1; k <= steps.length; k++) {
      for (let f = 1; f <= 6; f++) { t.ox = d[0] * (k - 1 + f / 6); t.oy = d[1] * (k - 1 + f / 6); await wait(22); }
    }
    engine.player.dir = opposite(t.dir);
  }
  await dialogue.say(spec.introLines || [spec.intro || `${name} wants a round.`], speaker);
  const res = await fightFoe(ref.id, spec, [makeTrainerBattleSprite(ref.sprite, 0), makeTrainerBattleSprite(ref.sprite, 1)]);
  if (t) { t.ox = 0; t.oy = 0; }
  if (!res || res.interrupted) return;
  if (res.outcome === 'won') {
    syncBattleHp(res.remainingHp);
    const r = state.defeatTraveller(ref.id, spec.xp || 0);
    const p = playerTop();
    particles.confetti(p.x, p.y);
    await dialogue.say([spec.victoryLine || `${name} was defeated!`, `+${r.xp || 0} XP`], speaker);
    levelUp(r);
    menu.refresh();
    return;
  }
  await battleLost(ref.id, name, spec.defeatLine, speaker);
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
      await dialogue.say('Youssef made tea and stretched on the couch. HP and STA fully restored!', name);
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
  prof: 'And Youssef. I heard about the Achilles. Good to see you on both feet.',
  paris_barista: 'And the ankle? Good. Take the steps slowly. The view waits.',
  alpine: 'Achilles healed? Good. Take the cogwheel train up and save the tendon for the glacier.',
  friend_ma: 'Hamdoulilah, the leg is healed. Your mother told the whole street. Walk slowly anyway.',
  rabat_storyteller: 'You came back for the tower. Sit. The tea is still hot.',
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
          ? ['Welcome back, Youssef! Rested and iced? Let\'s see that heel.']
          : ['Home first, Youssef. Rest, ice, elevate. Then back here for physio.'];
      }
      if (state.injuryStage === 'recovered') {
        return state.isStepDone('the_comeback', 'rebook_2027')
          ? npc.recoveredLines || npc.lines
          : ['Physio cleared! Head to the Ottawa Air Terminal to rebook 2027!'];
      }
      return npc.lines;
    case 'prof': {
      // story mode: his pre-story welcome counts 22 stickers and names keys
      if (!story.legacy) return STORY_RUNTIME_TEXT.atlasIdle;
      const n = state.collectedCount;
      let lines = npc.lines;
      if (n === state.total) lines = [`Youssef! ${state.total} out of ${state.total}. A full fridge. I'm speechless.`, 'Every city, every memory. Now… where to next?'];
      else if (n > 0) lines = [`Ah, Youssef! ${n} of ${state.total} stickers on the fridge. Splendid.`, ...npc.lines.slice(2)];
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
      if (state.isStepDone('pacific_crew', 'spot_orcas')) return ['Back again. The pod\'s still out by the whale rock.', 'Fish & chips are on me if you spot them breaching twice.'];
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

// ── Map-system helpers used by the hooks ──
const foundSet = new Set(state.data.foundItems || []);
let lastGateHint = -Infinity;
let lastGateTile = -1;
let lastTown = null;
// TRIANGULATE (Chapter 4, Barcelona stamp): the minimap pins the nearest
// thing not found yet (js/game/triangulate.js), refreshed on every step
function pinTriangulate(w, x, y) {
  if (w !== world || !story.hasAbility('triangulate')) { minimap.setPin?.(null); return; }
  const t = nearestUnfound(world, { x, y }, {
    found: foundSet, snapped: state.snappedPhotosSet || new Set(),
    has: (id) => story.hasAbility(id), canEnter: (r) => story.canEnter(r),
  });
  minimap.setPin?.(t ? { x: t.x, y: t.y } : null);
}
const dowsed = new Set();
function dowse(w, x, y) {
  for (const it of w.items || []) {
    if (!it.hidden || dowsed.has(it.id) || state.hasFoundItem(it.id)) continue;
    if (Math.abs(it.x - x) + Math.abs(it.y - y) <= 5) {
      dowsed.add(it.id);
      engine.showEmote('!', 0.6);
      showToast('🧲', ITEM_TEXT.dowseHum, 2000);
      return;
    }
  }
}
let whaleTiles = null;
function nearestWhale(x, y) {
  if (!whaleTiles) {
    whaleTiles = [];
    for (let ty = 0; ty < world.h; ty++) for (let tx = 0; tx < world.w; tx++) if (world.objectAt(tx, ty) === O.WHALE) whaleTiles.push({ x: tx, y: ty });
  }
  let best = null, bd = Infinity;
  for (const w of whaleTiles) { const d = Math.abs(w.x - x) + Math.abs(w.y - y); if (d < bd) { bd = d; best = w; } }
  return best;
}

// ── The story runtime (ctx.ui for js/story/*.js; see js/story/kit.js) ──
/** Offer an interaction to the story first. true = a chapter handled it. */
async function storyHandles(event, ...args) {
  const r = story.dispatch(event, ...args);
  if (!r) return false;
  if (typeof r.then === 'function') await r;
  afterStory();
  return true;
}
/** After any story beat: steps, actors, walker, HUD. */
function afterStory() {
  spotRev++;
  curioDecor?.invalidate();
  story.poll();
  engine.refreshActors();
  applyArea(true);
  updateQuestTracker();
  menu.refresh();
}
async function storyTrigger(map, x, y) {
  const t = story.triggerAt(map.id, x, y);
  if (t) { await t.run(); afterStory(); }
}

// Story weather / time overrides (renderer atmosphere presets), optionally
// scoped to a rect: walking out of it lifts the override (hooks.arrived)
let atmoScope = null;
let atmoPreset = null; // the music reads the story's night (the bonfire)
// A story area may lay a partial atmosphere ({ rain: 0 }: under the Cox Bay
// rock) over whatever the story has set, without replacing it
let areaPartial = null;
const partialAtmo = (o) => !!o && typeof o === 'object' && !o.preset;
function drawAtmosphere() {
  const p = atmoPreset;
  const o = areaPartial ? (typeof p === 'string' ? { preset: p, ...areaPartial } : { ...(p || {}), ...areaPartial }) : p;
  renderer.setAtmosphere?.(o || null);
}
function setAtmosphere(preset, scope = null) {
  atmoScope = preset ? scope : null;
  atmoPreset = preset || null;
  drawAtmosphere();
  if (engineReady) audio.setRegion(musicRegionAt(engine.player.x, engine.player.y));
}

// Story areas (module `areas`): a mood + visibility that holds over a rect
// while a beat needs it (Halifax fog). Re-applied every step, map change,
// story beat and at boot, so a reload mid-fog is still foggy.
let areaKey = null, areaAtmo = false, areaVis = false;
const AREA_FADE_MS = 520;
function applyArea(force = false) {
  if (!engineReady || setPieces?.active?.kind === 'beam') return;
  const p = engine.player;
  const a = story.areaAt(engine.world.id, p.x, p.y);
  const key = a ? a.id : null;
  if (key === areaKey && !force) return;
  areaKey = key;
  if (a && partialAtmo(a.atmosphere)) { areaPartial = a.atmosphere; drawAtmosphere(); areaAtmo = 'partial'; }
  else if (a && a.atmosphere !== undefined) { if (areaPartial) areaPartial = null; setAtmosphere(a.atmosphere || null); areaAtmo = true; }
  else if (areaAtmo === 'partial') { areaPartial = null; drawAtmosphere(); areaAtmo = false; }
  else if (areaAtmo) { setAtmosphere(null); areaAtmo = false; }
  // walking in or out eases the veil (a cave going dark around you); a story
  // beat, a reload or a map change re-applies it on the spot
  const fade = force ? 0 : AREA_FADE_MS;
  if (a && a.visibility) { renderer.setVisibility(a.visibility, { fade }); areaVis = true; }
  else if (areaVis) { renderer.setVisibility(null, { fade }); areaVis = false; }
}

const MINIGAMES = { hoop: hoopGame };
async function loadMinigame(id) {
  if (MINIGAMES[id]) return MINIGAMES[id];
  try { MINIGAMES[id] = await import(`./minigames/${id}.js`); } catch (err) { console.warn('[travels] minigame', id, err); return null; }
  return MINIGAMES[id];
}

/** Lt. Final Call on the big departures screen: a canvas card over the scene. */
async function finalCallScreen(lines, who = 'final_call') {
  const make = who === 'standby' ? Sprites.makeStandbyScreen : Sprites.makeFinalCallScreen;
  let card = null;
  if (typeof make === 'function') {
    const frames = [make(0), make(1)];
    card = document.createElement('div');
    card.className = 'final-call';
    card.setAttribute('aria-hidden', 'true');
    const c = frames[0];
    c.className = 'final-call__screen';
    card.appendChild(c);
    document.body.appendChild(card);
    let k = 0;
    const id = setInterval(() => { k ^= 1; const ctx2 = c.getContext('2d'); ctx2.clearRect(0, 0, c.width, c.height); ctx2.drawImage(frames[k === 0 ? 0 : 1], 0, 0); }, 320);
    card._stop = () => clearInterval(id);
  }
  try { await sayLines(lines); } finally { card?._stop?.(); card?.remove(); }
}

/** 'SPEAKER: text' lines → dialogue pages grouped by speaker (accented capitals too: CAFÉ REGULAR). */
const SPEAKER_RE = /^(\p{Lu}[\p{Lu}0-9 .'&()\-]{1,28}): (.+)$/u;
async function sayLines(lines) {
  const list = (Array.isArray(lines) ? lines : [lines]).filter(Boolean).map(String);
  let who = undefined, pages = [];
  const flush = async () => { if (pages.length) await dialogue.say(pages, who || undefined); pages = []; };
  for (const line of list) {
    const m = line.match(SPEAKER_RE);
    const sp = m && m[1] !== 'NARRATOR' ? m[1] : null;
    const text = m ? m[2] : line;
    if (sp !== who) { await flush(); who = sp; }
    pages.push(text);
  }
  await flush();
}

/** A sticker card for a story-only magnet (New York, Ottawa): data/story/systems.js FRIDGE_TEXT.extraMagnets. */
function extraSticker(id) {
  const x = FRIDGE_TEXT.extraMagnets?.[id];
  return x ? { id, city: x.city, country: x.country, region: x.region || '', area: x.area || '', image: `${id}.webp`, status: 'visited', memory: x.memory } : null;
}

let cinemaOn = false; // ui.cinema(): the bench, the credits

function townRest(townId) {
  return world.restStops.find((r) => r.town === townId) || null;
}

function createRuntime() {
  const ui = {
    say: (lines) => sayLines(lines),
    async ask(line, choices) {
      const m = String(line).match(SPEAKER_RE);
      return dialogue.ask([m ? m[2] : line], choices, m && m[1] !== 'NARRATOR' ? m[1] : undefined);
    },
    /** The chapter's title card: letterbox in, the card, letterbox out (skippable). */
    async banner(id) { await showChapterBanner(id); },
    toast(icon, text) { showToast(icon, text, 2400, 'good'); },
    /** Curiosity: write a clue in NOTES. The first time only: a pencil
     *  sound, a NOTED toast with the card title, a lead toast when it
     *  points somewhere new, and the solve sting when a thread closes. */
    async note(id) {
      const r = notes.learn(id);
      if (!r.first) return r;
      const c = notes.clue(id);
      audio.play('note');
      engine.showEmote?.('?', 0.9);
      showToast('✎', `${NOTES_TEXT.found} · ${c.title}`, 2600, 'good');
      if (r.solved) {
        await wait(700);
        audio.play('solve');
        showToast('✦', `${NOTES_TEXT.toastSolved}: ${notes.mystery(r.mystery)?.title || ''}`, 3200, 'good');
      } else if (r.leads.length) {
        showToast('?', NOTES_TEXT.toastLead, 2000);
      }
      menu.refresh();
      return r;
    },
    passiveName: () => resolveCarryOn({ state, config }).passive?.name || '',

    /** A story battle. Lost → wake at the town's rest stop (unless soft). */
    async fight(foeId, { id = foeId, soft = false, town = null, calm = false, spec: given = null } = {}) {
      // spec: a spec finished at fight time (Chapter 7: Ace's counter-pick, Fate '27)
      const spec = given || foeSpec(foeId) || duelSpecs[foeId];
      if (!spec) return 'won';
      // a loss wakes Youssef at this town's rest stop, never back in Ottawa
      if (town && !soft && state.respawn?.town !== town) ui.respawn(town);
      engine.showEmote('!', 0.6);
      await wait(300);
      const look = spec.sprite || id;
      let canvases;
      // story foes without a dedicated battle portrait use the trainer sprite (never RIVAL FATE's)
      const own = typeof hasDuelistSprite !== 'function' || hasDuelistSprite(look) || look === 'rival_fate';
      try { canvases = own ? [makeDuelistSprite(look, 0), makeDuelistSprite(look, 1)] : [makeTrainerBattleSprite(spec.trainerLook || 'grunt', 0), makeTrainerBattleSprite(spec.trainerLook || 'grunt', 1)]; } catch { canvases = [makeTrainerBattleSprite('grunt', 0), makeTrainerBattleSprite('grunt', 1)]; }
      const res = await fightFoe(id, spec, canvases);
      if (!res || res.interrupted) return 'lost';
      if (res.outcome === 'won') {
        syncBattleHp(res.remainingHp);
        const r = state.addXp?.(spec.xp || 0);
        const p = playerTop();
        // calm: no party after a sad win (Director Standby) — no confetti, no
        // level-up fanfare (the XP and the new level still land, quietly)
        if (!calm) { particles.confetti(p.x, p.y); levelUp(r); }
        return 'won';
      }
      if (soft) { state.restoreAll(); return 'lost'; }
      await battleLost(id, spec.name, null, null); // narrator: the duel already showed the foe's defeat line
      return 'lost';
    },

    async minigame(id, opts = {}) {
      const mod = await loadMinigame(id);
      if (!mod) { await dialogue.say(STORY_RUNTIME_TEXT.minigameMissing); return { won: true, skipped: true, score: 0 }; }
      const res = await minigame.run(mod, opts);
      state.recordMinigame?.(id, res);
      return res || { won: false };
    },

    /** calm: the card only (Chapter 7's summit, the Epilogue): no burst, no fanfare, no toast. */
    async magnet(momentId, { calm = false } = {}) {
      const m = story.moment(momentId);
      const row = m || magnetByMoment(momentId);
      if (!row) return null;
      const res = state.collect(row.id);
      if (!res.isNew) return row;
      const sticker = world.stickers.find((x) => x.id === row.id) || stickers.find?.((x) => x.id === row.id) || extraSticker(row.id);
      const quiet = calm || storyQuiet;
      if (!calm && momentId !== 'hassan_tower') audio.play('itemGet'); // the calm magnets and Rabat's tower: no jingle
      if (!quiet) {
        const p = playerTop();
        particles.burst(p.x, p.y, '#ffe48a');
        if (res.leveledUp) audio.later('levelUp', 1300);
      }
      // rebooked: a planned magnet shows its 2027 memory once Summer 2027 is booked
      const rebooked = !!state.isStepDone?.('the_comeback', 'rebook_2027');
      if (sticker) { menu.selectSticker(row.id); await stickerModal.show(sticker, { ...res, tripYear: state.tripYear, rebooked, line: STORY_RUNTIME_TEXT.magnetCard(sticker.city) }); }
      const mv = MAGNET_MOVES[row.move];
      if (mv && !quiet) showToast('🧲', STORY_RUNTIME_TEXT.magnet(sticker?.name || sticker?.city?.toUpperCase() || row.id.toUpperCase(), mv.label), 3200, 'good');
      return row;
    },
    async stamp(keeperId) {
      await earnStamp(keeperId);
      state.defeatDuelist?.(keeperId, 0); // Keepers that are also duel trainers count as beaten
    },
    grant(id) { state.grantAbility(id); engine.refreshWalker(); },
    learn(moveId) {
      if (moveId === 'skyline_focus') state.defeatDuelist?.('tower_ace', 0);
      else state.learnMove(moveId);
      engine.refreshWalker();
    },
    heal(o = null) {
      state.restoreAll();
      if (o?.quiet) return;
      audio.play('heal'); const t = playerTop(); particles.hearts(t.x, t.y);
    },
    hurt(n) {
      audio.play('splash');
      const p = playerTop();
      particles.splash?.(p.x, p.y + 12);
      engine.showEmote('shiver', 1.6);
      return state.damageHp(n);
    },
    xp(n) { levelUp(state.addXp?.(n)); },
    items(list) { for (const [id, n] of list) { const have = state.bagCount(id); if (have < n) state.addItem(id, n - have); } },
    respawn(town) {
      // A story rest stop that isn't a world rest stop (Chapter 5's pizza slice)
      if (town && typeof town === 'object') {
        if (mapOf(town.map) && Number.isInteger(town.x) && Number.isInteger(town.y)) state.setRespawn({ map: town.map, x: town.x, y: town.y, dir: town.dir || 'down', town: town.town || null });
        return;
      }
      if (town === 'ottawa') { const r = maps.house.restStops[0]; state.setRespawn({ map: 'house', x: r.x, y: r.y + 1, dir: 'down', town: 'ottawa' }); return; }
      const r = townRest(town);
      if (r) state.setRespawn({ map: 'world', x: r.x, y: r.y + 1, dir: 'up', town });
    },

    /** A scene cut: the iris closes on Youssef, opens on him at (x, y). */
    async goto(mapId, x, y, dir = 'down') {
      await doorway(mapOf(mapId) || world, x, y, dir);
    },
    cutscene: (id, opts) => cutscene.play(id, opts),
    /** Walk Youssef himself to (x, y) on the current map (A*, even while a
     *  scene holds the game), then face `dir`. → Promise when he arrives. */
    async guide(x, y, { dir = null, ms } = {}) {
      const ok = await engine.guideTo(x, y, ms ? { ms } : {});
      if (dir) engine.face('player', dir);
      return ok; // false: no path there (the scene may dip instead)
    },
    async guideToHouse() {
      // Start on the normal Ottawa view, walk Youssef right up to his house's front door, then pixel-iris into the bedroom
      if (engine.world === world) {
        const houseB = world.buildings?.find((b) => b.door === 'house' || b.action === 'house');
        const doorX = houseB ? houseB.x + Math.floor(houseB.w / 2) : 133;
        const doorY = houseB ? houseB.y + houseB.h : 71;
        await wait(550);
        await engine.guideTo(doorX, doorY);
        engine.face('player', 'up');
        engine.showEmote('!', 0.45);
        await wait(320);
      }
      await doorway(mapOf('house') || world, 2, 3, 'down', { sound: 'land' });
    },
    async flight(townId, at = null) {
      const fp = world.flyPointById(townId);
      const label = STORY_RUNTIME_TEXT.flight((fp?.name || townId).toUpperCase());
      await travel(label, () => {
        if (at?.map && at.map !== 'world') moveTo(mapOf(at.map), at.x, at.y, at.dir || 'down');
        else moveTo(world, at?.x ?? fp.x, at?.y ?? fp.y, at?.dir || 'down');
      }, { town: fp && !(at?.map && at.map !== 'world') ? townId : null });
      if (fp) state.visitTown?.(townId);
      state.save();
    },
    walk: (id, steps, opts) => engine.walkActor(id, steps, opts),
    face(id, dir) { engine.face(id, dir); },
    async emote(kind) { engine.showEmote(kind, 1); await wait(500); },
    wait,
    /** The site's night theme is on (the postgame's Great Sights only show after dark). */
    night: () => getTheme() === 'night',
    /** A Great Sight (postgame): the shutter, then a night postcard of it in the album. */
    async sight(page) {
      if (!page) return;
      const p = engine.player;
      engine.renderCleanFrame();
      const thumb = renderer.capturePostcard(240, 160);
      audio.play('shutter');
      camera.flash();
      engine.showEmote('camera', 1);
      const res = state.savePhoto({ spotId: null, title: page.name, city: String(page.where || '').toUpperCase(), zone: page.where || '', caption: `${page.name} — shot on the Sony A7III after dark.`, x: p.x, y: p.y, theme: 'night', at: Date.now(), thumb });
      await wait(260);
      // no photoSpot arpeggio: the night sight sings its own tune on glass (postgame.js sightMusic)
      if (res?.photo) await camera.showPostcard(res.photo, { isNewSpot: true, xp: res.xp });
      levelUp(res);
      menu.refresh();
    },
    atmosphere: (preset, scope) => setAtmosphere(preset, scope),
    /** A face on the big screen: Lt. Final Call (default) or 'standby'. */
    screen: (lines, who) => finalCallScreen(lines, who),
    fridge: (tab = 'magnets') => fridge.show(tab),
    /** calm: the last shot (Rabat) — the postcard, no quest or level-up toasts around it. */
    async photo(spotId, { calm = false } = {}) {
      const spot = (engine.world || world).photoSpots.find((p) => p.id === spotId) || world.photoSpots.find((p) => p.id === spotId);
      if (!spot) return;
      await stepToSpot(spot);
      const was = storyQuiet;
      if (calm) { storyQuiet = true; setToastQuiet(true); }
      try { await snapPhoto(spot); } finally { if (calm) { storyQuiet = was; setToastQuiet(was); } }
    },
    refresh() { engine.refreshActors(); updateQuestTracker(); applyArea(true); },
    /** A road trip between towns: the car transition, then land at (x, y). */
    async drive(label, mapId, x, y, dir = 'down', { vehicle = 'car', town = null } = {}) {
      const m = mapOf(mapId) || world;
      const where = town || (m === world ? world.townAt(x, y)?.id : null) || null;
      await travel(label, () => moveTo(m, x, y, dir), { sound: vehicle === 'train' ? 'horn' : 'fly', vehicle, town: where });
      if (town) state.visitTown?.(town);
      state.save();
    },
    /** A timed run on the map (js/ui/setpiece.js). */
    run: (spec, text) => setPieces.run(spec, text),
    /** Steer a light and signal what it shows (js/ui/setpiece.js). */
    beam: (spec, text) => setPieces.beam(spec, text),
    /** The Euler canal ring: cross every bridge once (js/ui/setpiece.js). */
    bridges: (spec, text) => setPieces.bridges(spec, text),
    /** A photo brief judged on what is in the frame (js/ui/setpiece.js). */
    shoot: (spec, text) => setPieces.shoot(spec, text),
    /** Reduced visibility right now (a visibility spec or null), outside any story area. */
    visibility(spec) { renderer.setVisibility(spec || null); },
    /** Take magnets off the fridge (moves stay learned). → the ids taken */
    steal(ids) { const t = state.steal(ids); updateHud(); menu.refresh(); return t; },
    /** Put stolen magnets back. → the ids returned */
    restore(ids) { const t = state.restoreStolen(ids); updateHud(); menu.refresh(); return t; },
    sound: (id) => audio.play(id),
    /** What was done on each coast (js/game/synergy.js) — the synergy forge reads it. */
    coastStats: () => coastStats({
      world, travellers: state.data.defeatedTravellers || [], photos: state.data.photos || [],
      sightings: state.data.sightings || {}, wildlife: config.wildlife || [],
    }),
    /** The camera to tile (x, y) — a quick move, or the slow dolly ({ slow }); null = back to Youssef. → Promise (arrived) */
    camera: (x, y, opts) => fx.camera(x, y, opts),
    /** Glide the camera to tile (x, y) over ms (ease 'inOut' | 'out' | 'in' | 'linear'). → Promise (arrived) */
    pan: (x, y, opts) => fx.pan(x, y, opts),
    /** Glide the camera back to Youssef. → Promise */
    panBack: (opts) => fx.panBack(opts),
    /** A short stepped shake of the frame (strength in pixels). */
    shake: (strength = 2, ms = 280) => fx.shake(strength, ms),
    /** The frame to flat black over ms. → Promise (black) */
    fade: (ms = 420) => fx.fade(ms),
    /** Back from black over ms. → Promise (clear) */
    unfade: (ms = 520) => fx.unfade(ms),
    /** Slide cinema letterbox bars in/out around the live canvas for directed story scenes. */
    letterbox(on) { storyLetterbox = !!on; paintLetterbox(); },
    /** Live in-world Arena choreography (tip-off plays, blackout freeze, game-point ball, Fate aura). */
    arenaShow(spec) { dreamDecor.set({ arenaShow: spec || null }); },
    /** Glide Youssef & Tower Ace smoothly into Section 112 seats (or back into the aisle when seats is null). */
    async seatArena(seats, aisle) {
      if (seats && seats.length >= 2) {
        const [ySeat, aSeat] = seats;
        // pressed from the row above or below: walk round to the aisle first
        // (glideSteps goes in straight lines, so from there it would slide)
        const p = engine.player;
        if (aisle && (p.x !== aisle.x || p.y !== aisle.y)) await engine.guideTo(aisle.x, aisle.y, { follow: true });
        await engine.glideSteps([aSeat, ySeat], { follow: true });
        engine.face('player', 'up');
        engine.face('follower', 'up');
      } else if (aisle) {
        await engine.glideSteps([{ x: aisle.x - 1, y: aisle.y }, aisle], { follow: true });
        engine.face('player', 'down');
      }
    },

    // ── Chapter 5 ──
    /** A partner walking one tile behind Youssef (a character look id), or null. */
    follower(look) { engine.setFollower(look || null); },
    /** The Arena crowd: 0 empty · 1 seated · 2 on its feet. */
    crowd(level) { renderer.setCrowd(level); },
    /** The Arena scoreboard face: { mode, text?, me?, ace?, shot? } or null. */
    board(b) { renderer.setBoard(b || null); },
    /** Pin the music to a motif, 'SILENT', or null (back to the map's own). */
    music(key) { audio.hold(key || null); },
    musicOnce(token, req) { audio.once?.(token, req); },
    sightMusic(id) { audio.sight?.(id || null); },

    // ── Chapter 6 ──
    /** A week card: the chapter banner's two lines ({ name, sub }). */
    async card(c) { if (!c) return; showBanner({ name: c.name, sub: c.sub || '', chapter: true }, false, 2600); await wait(1200); },
    /** Every step takes `ms` (0 = normal), with an optional footstep sound (the boot's thud). */
    pace(ms, sound = null) { engine.setPace(ms); engine.setStepSound(sound); },
    /** Inside a dream (its id) or awake (null): no boot, the dream's own rules. */
    dream(id) {
      const d = id ? DREAMS[id] : null;
      const was = engine.dreaming;
      engine.setDreaming(!!d);
      engine.setNoRun(!!d?.noRun);
      if (d?.follower) { if (engine.follower?.look !== d.follower) engine.setFollower(d.follower); engine.setFollowerSteps([footstep(0), footstep(1)]); }
      else if (was || engine.follower?.look === 'fate') { engine.setFollowerSteps(null); if (engine.follower?.look === 'fate') engine.setFollower(null); }
      if (was !== !!d) { lastInjured = null; updatePillFace(); }
    },
    /** The dream scenery layer (js/ui/dreamdecor.js): { fridge, ball, reset }. */
    decor(o) { dreamDecor.set(o || {}); },
    /** Put Youssef on (x, y) of the current map through a short dip to black (the town line). → Promise */
    place(x, y, dir) { return fx.place(x, y, dir); },
    /** Sleep / waking: a short fade through black. */
    async wake() {
      await fx.fade(600);
      await wait(120);
      await fx.unfade(1400);
    },
    /** Tick a step of the owner's Comeback quest (rehab_rest · rehab_physio · rebook_2027). */
    comeback(step) { advanceQuest('the_comeback', step, { quiet: true }); menu.refresh(); },
    /** Week 10: the boot comes off (HP and stamina full, the sprite changes back). */
    bootOff() {
      if (state.injuryStage !== 'boot') return;
      advanceQuest('the_comeback', 'rehab_physio', { quiet: true });
      state.setInjuryStage('recovered');
      engine.setPace(0); engine.setStepSound(null);
      updatePillFace(); updateHud(); menu.refresh();
    },
    /**
     * No toasts or level-up fanfare while on. The HUD steps out too, unless
     * `hud` keeps it (and the week cards that live in it) on screen.
     */
    quiet(on, { hud = false } = {}) { storyQuiet = !!on; quietHud = storyQuiet && !!hud; setToastQuiet(storyQuiet); },

    // ── Chapter 7 / the Epilogue ──
    /** A field of sliding ice (js/ui/setpiece.js ice()). */
    ice: (spec, text) => setPieces.ice(spec, text),
    /** The camera holds a scene without Youssef: he and the HUD step out of frame. */
    cinema(on) {
      on = !!on;
      if (on === cinemaOn) return Promise.resolve();
      cinemaOn = on; // the keys are the scene's at once; the picture changes under a short dip
      return fx.dip(() => {
        engine.setPlayerHidden?.(on);
        document.body.classList.toggle('is-cinema', on);
        fx.settle(); // the camera is already where the scene put it when the frame comes back
      }, { out: 220, hold: 60, in: 380 });
    },
    /** The end credits over the player's own postcards, in the order taken. */
    async credits() {
      const have = new Set([...(state.data.collected || []), ...(state.data.extraMagnets || [])]);
      const magnets = MAGNET_TABLE.map((m) => m.id).filter((id) => have.has(id));
      const cityOf = (id) => {
        const st = stickers.find?.((x) => x.id === id) || extraSticker(id);
        return st ? { city: st.city, image: st.image || `${id}.webp` } : null;
      };
      let photos = state.data.photos || [];
      try { photos = photos.map((p) => ({ ...p, thumb: p.thumb || state.photoThumb?.(p) || null })); } catch { /* frames fall back to magnets */ }
      const reel = buildReel({ photos, magnets, cityOf, lines: CREDITS_LINES, min: CREDITS_LINES.length, max: Math.max(24, CREDITS_LINES.length) });
      // 38 · The Seat I Kept plays only while the credits roll; then the story's own silence again (250 ms)
      const before = audio.held ?? null;
      // 38 launches on the first actual frame, after the overlay's 700 ms fade
      try { await creditsUi.roll(reel, { title: CREDITS_TITLE, onFirstFrame: () => audio.hold?.('38') }); } finally { audio.hold?.(before, { fade: 0.25 }); }
    },
    /** One line on black; the next press closes it. */
    finalCard: (text) => creditsUi.card(text),
    /**
     * RIVAL FATE's scripted duel (Chapter 5's dark court) — the ONLY way the
     * story injures Youssef. Refuses unless the injury hasn't happened yet.
     * → { opener } or null when refused.
     */
    async fate({ opening = '' } = {}) {
      if (state.injuryStage !== 'none') return null;
      let opener = null;
      battleIn();
      await duel.run({
        playerName: config.character.name,
        level: state.level,
        city: 'PARIS',
        playerCanvas: makePlayerDuelCanvas(),
        rivalCanvas: [makeRivalSprite(0), makeRivalSprite(1)],
        opening,
        onOpener: (m) => { opener = m; },
      });
      if (opener) state.rememberBattle('rival_fate', { opener: opener.id, openerLabel: opener.label });
      // the blackout: the shutter stays shut and the court goes to black; the clinic is behind it when it lifts
      await fx.fade(700);
      state.setInjuryStage('boot'); // HP 15, stamina ≤ 40, pins The Comeback
      renderer.setVisibility(null);
      renderer.setBoard(null);
      renderer.setCrowd(0);
      engine.setFollower(null);
      const spot = world.clinicSpawn;
      moveTo(world, spot.x, spot.y, spot.dir); // facing DR. SAMI
      updateHud();
      updateQuestTracker();
      menu.refresh();
      state.save({ force: true });
      await wait(1300);
      await fx.unfade(1400);
      return { opener };
    },
  };
  // A chapter's complete / title card holds the next scene's first beats: these
  // wait for it (camera, music, mood and toasts set up underneath it at once).
  for (const k of GATED) {
    const f = ui[k];
    if (typeof f !== 'function') continue;
    ui[k] = (...a) => { const b = afterBeat(); return b ? b.then(() => f(...a)) : f(...a); };
  }
  return ui;
}
const GATED = ['say', 'ask', 'wait', 'walk', 'emote', 'goto', 'guide', 'guideToHouse', 'flight', 'drive', 'cutscene', 'fight', 'minigame',
  'magnet', 'stamp', 'photo', 'sight', 'card', 'screen', 'fridge', 'run', 'beam', 'bridges', 'shoot', 'ice', 'place', 'wake',
  'pan', 'panBack', 'fade', 'unfade', 'credits', 'finalCard', 'fate', 'seatArena'];

let lastZoneSeen = null;
// Body classes the loop sets each frame: only touch the DOM when one changes
const bodyFlags = Object.create(null);
function bodyFlag(name, on) {
  on = !!on;
  if (bodyFlags[name] === on) return;
  bodyFlags[name] = on;
  document.body.classList.toggle(name, on);
}

const hooks = {
  async collect(sticker) {
    if (sticker.status === 'planned' && !state.has(sticker.id)) {
      if (state.injuryStage === 'none') {
        // Act IV waits until all three travel arcs are cleared…
        if (!state.act4Unlocked) { await act4Gate(); return; }
        // …then RIVAL FATE ambushes the first Summer 2026 sticker (legacy
        // campaign only: in the story the injury is Chapter 5's dark court)
        if (story.legacy) await achillesDuel(sticker);
        return;
      }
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
    if (res.leveledUp) audio.later('levelUp', 1300);
    await stickerModal.show(sticker, { ...res, tripYear: state.tripYear, rebooked: state.isStepDone('the_comeback', 'rebook_2027') });
    if (res.regionCompleted) {
      audio.play('region');
      await dialogue.say(REGION_DONE[res.regionCompleted] || [`${REGION_LABEL[res.regionCompleted]} COMPLETE!`]);
    }
    if (res.allComplete) {
      audio.play('master');
      await dialogue.say([
        '🏆 A FULL FRIDGE! 🏆',
        `All ${state.total} city stickers collected. Youssef's travel journal is complete…`,
        '…until the next trip. Thanks for exploring! Open the map any time to go back.',
      ], 'PROF. ATLAS');
    }
    // The last sticker of an arc whose bosses are already beaten clears it
    if (res.clearedArc) await celebrateArcCleared(res.clearedArc);
    checkAutoQuests();
    menu.refresh();
  },

  async duelist(d) {
    if (await storyHandles('duelist', d)) return;
    await duelistEncounter(d);
  },

  async traveller(ref, opts) {
    if (await storyHandles('traveller', ref, opts)) return;
    await travellerEncounter(ref, opts);
  },

  // A story person (js/story/*.js `actors`)
  async actor(a) {
    if (await storyHandles('actor', a)) return;
    await dialogue.say(a.lines || ['…'], a.name);
  },

  // Doors: a building with door → its interior; a doormat → back outside
  async door(ref) {
    if (await storyHandles('door', ref)) return;
    const to = ref.doorTo || ref.to;
    const target = to && mapOf(to.map);
    if (!target) return;
    await doorway(target, to.x, to.y, to.dir || 'down', { sound: 'land' });
    if (target.interior) showToast('🏠', target.id === 'house' ? HOUSE_TEXT.enter : target.name, 1400);
    await wait(120);
    story.poll();
    await storyTrigger(target, to.x, to.y);
  },

  mapChanged(next) {
    spotRev++;
    curioDecor?.invalidate();
    minimap.setWorld?.(next);
    if (engineReady) queueMicrotask(() => applyArea(true));
    engine.setLook(next.look || null);
    audio.setRegion(musicRegionAt(engine.player.x, engine.player.y));
    updateCampaign();
  },

  // Curiosity: a story spot on the faced tile (engine asks every idle frame)
  inspectable(x, y) {
    if (story.legacy) return false;
    const map = engine.world;
    return !!map && spotTilesFor(map).has(y * map.w + x);
  },
  async inspect(x, y) {
    const sp = story.spotAt(engine.world.id, x, y);
    if (!sp) return;
    await sp.run();
    afterStory();
  },

  // Set pieces: clock + tide (engine loop), click-walk refused on scrambled maps
  tick(dt, busy) {
    setPieces?.tick(dt, busy);
    const layer = mode();
    const field = !!setPieces?.active;
    bodyFlag('field-camera', setPieces?.active?.kind === 'shoot' || !!setPieces?.active?.spec?.flash);
    // A scene holds the frame between its lines (the engine paused, nothing
    // open): the HUD stays out rather than popping back for a walk, a hold or
    // an unfade and out again at the next line. Hidden already → it stays
    // hidden at once; from a visible HUD it waits a beat (a door's own pause
    // never blinks it). A week card on screen keeps it (the card is in it).
    const held = !story.legacy && layer === 'play' && engine.paused && !bannerUp;
    heldMs = held ? heldMs + dt * 1000 : 0;
    const focus = field || engineDreaming() || (storyQuiet && !quietHud) || cinemaOn
      || (held && (hudOut || heldMs > HUD_HOLD_MS));
    bodyFlag('field-focus', focus);
    hudOut = focus || (layer !== 'play' && layer !== 'wipe'); // (the iris keeps the HUD up: game.css)
    const panel = layer === 'menu' || layer === 'fridge'; // toasts still show over the START menu and the fridge
    bodyFlag('overlay-focus', field || (layer !== 'play' && !panel) || storyQuiet || engineDreaming());
    // Visibility pulses (the noon gun): a boom, and the story hears it
    const v = renderer.visibility;
    if (v?.pulses?.length) {
      const t1 = engine.time * 1000;
      const id = pulseStarted(v, t1 - dt * 1000, t1);
      if (id) {
        audio.play('boom');
        if (!busy && !story.legacy) {
          const r = story.dispatch('pulse', id);
          if (r && typeof r.then === 'function') engine.withPause(() => r).then(afterStory);
        }
      }
    }
  },
  noClickWalk() {
    const now = performance.now();
    if (now - lastGateHint < 2200) return;
    lastGateHint = now;
    showToast('🧲', STORY_RUNTIME_TEXT.noClickWalk || '…', 2200);
  },

  // Bumped an ability gate or a sealed region
  blocked(x, y, why) {
    const now = performance.now();
    if (now - lastGateHint < 2200) return;
    lastGateHint = now;
    if (why.kind === 'ability') {
      const a = abilityById(why.ability);
      showToast(a?.icon || '🔒', a?.blocked || `You need ${a?.name || why.ability} to get through.`, 2600);
    } else if (why.kind === 'sealed') {
      showToast('🚧', GATE_TEXT.sealed[why.region] || GATE_TEXT.sealed.default, 2800);
    }
  },

  // Every landed step on a free moment: gates used, towns visited, hidden
  // items, Dowse, and travellers' line of sight. true = took over.
  arrived(x, y) {
    const w = engine.world;
    const k = y * w.w + x;
    const g = gateAbility(w, x, y);
    // the "Board out" style toasts never show over a set-piece or minigame panel
    const panel = !!setPieces?.active || minigame.open;
    if (g && k !== lastGateTile && GATE_TEXT.used[g] && !panel) showToast(abilityById(g)?.icon || '✓', GATE_TEXT.used[g], 1600);
    lastGateTile = g ? k : -1;
    if (w === world) {
      audio.setRegion(musicRegionAt(x, y)); // story areas (the fog, the Grove) are not zones: check each step
      const town = world.townAt(x, y);
      if (town && town.id !== lastTown) {
        lastTown = town.id;
        const r = story.dispatch('enterTown', town);
        if (r && typeof r.then === 'function') { engine.withPause(() => r).then(afterStory); return true; }
        if (r) story.poll();
      }
      else if (!town) lastTown = null;
      if (town && state.visitTown?.(town.id)) {
        const fp = world.flyPointById(town.id);
        if (fp) showToast('✈', TOWN_TEXT.firstVisit(fp.name), 2200, 'good');
        menu.refresh();
      }
    }
    const e = w.entityAt(x, y);
    if (e?.type === 'item' && !state.hasFoundItem(e.ref.id)) {
      state.findItem(e.ref.id, e.ref.item, e.ref.count || 1);
      foundSet.add(e.ref.id);
      renderer.setFound?.(foundSet);
      const it = itemById.get(e.ref.item);
      audio.play('itemGet');
      showToast(it?.emoji || '🎁', ITEM_TEXT.found(`${it?.name || e.ref.item}${(e.ref.count || 1) > 1 ? ` ×${e.ref.count}` : ''}`), 2200, 'good');
    }
    if (story.hasAbility('dowse')) dowse(w, x, y);
    pinTriangulate(w, x, y);
    // Story atmosphere scoped to an area (Cathedral Grove fog, the bonfire
    // night) lifts once Youssef walks out of it
    if (atmoScope && (w.id !== atmoScope.map || x < atmoScope.x0 || x > atmoScope.x1 || y < atmoScope.y0 || y > atmoScope.y1)) setAtmosphere(null);
    applyArea();
    // A timed set piece owns the step (checkpoints, the tide) — no scenes mid-run
    if (setPieces?.arrived(x, y)) return false;
    // Story triggers: walking into a scene
    const trig = story.triggerAt(w.id, x, y);
    if (trig) { engine.withPause(() => trig.run()).then(afterStory); return true; }
    const sp = w.travellers?.length
      ? findSpotter(engine.travellers, x, y, (tx, ty) => engine.walker.isSolid(tx, ty), (id) => state.hasDefeatedTraveller(id))
      : null;
    if (sp) { engine.withPause(() => travellerEncounter(sp.traveller)); return true; }
    return false;
  },

  // Rest stops: full heal + the respawn point (+ pack the carry-on)
  async rest(ref) {
    if (await storyHandles('rest', ref)) return;
    const name = ref.name || 'REST STOP';
    if (ref.kind === 'bed') await dialogue.say(REST_TEXT.bed, name);
    const c = await dialogue.ask([REST_TEXT.prompt(name)], [REST_TEXT.confirm, REST_TEXT.carryOn, REST_TEXT.cancel], name);
    if (c !== 0 && c !== 1) return;
    const p = engine.player;
    state.restoreAll();
    state.setRespawn({ map: engine.world.id || 'world', x: p.x, y: p.y, dir: p.dir, town: ref.town || ref.id });
    audio.play('heal');
    const t = playerTop();
    particles.hearts(t.x, t.y);
    showToast('💤', `${REST_TEXT.rested(name)} ${REST_TEXT.respawnSet}`, 2400, 'good');
    if (c === 1) await fridge.show('carryon');
  },

  // Things in a room / on the driveway: the fridge, the desk, the hoop…
  async prop(ref) {
    if (await storyHandles('prop', ref)) return;
    switch (ref.action) {
      case 'fridge':
        await fridge.show('magnets');
        break;
      case 'desk': {
        const b = world.buildings.find((x) => x.door === 'house');
        if (b) await BUILDING_ACTIONS.house(b, HOUSE_TEXT.name);
        break;
      }
      case 'hoop': {
        const res = await minigame.run(hoopGame, {});
        state.recordMinigame?.('hoop', res);
        break;
      }
      default:
        if (ref.text) await dialogue.say(ref.text, ref.name);
    }
  },

  async npc(npc) {
    if (await storyHandles('npc', npc)) { storyTouch(npc); return; } // a built chapter owns this NPC's beat
    const boat = Number.isInteger(npc.ferryIndex) ? world.ferries[npc.ferryIndex] : null;
    if (boat) return hooks.ferry(boat, npc);

    if (npc.id === 'physio') {
      // Story beats first; the clinic flow handles clearance / check-ups
      await dialogue.say(npcLines(npc), npc.name);
      if (state.injuryStage === 'boot' && state.isStepDone('the_comeback', 'rehab_rest')) await clinicVisit(npc.name);
      else if (state.injuryStage === 'recovered' && (state.hp < state.maxHp || state.stamina < state.maxStamina)) await clinicVisit(npc.name);
      return;
    }

    // Prof. Atlas: after his first briefing, a one-line check-in + arc picker
    // (campaignBriefing below) instead of repeating his whole speech
    const atlasCheckIn = story.legacy && npc.id === 'prof' && atlasBriefed() && atlasHasCampaignTalk();
    if (!atlasCheckIn) await dialogue.say(npcLines(npc), npc.name);

    if (npc.id === 'captain_v') { const wh = nearestWhale(npc.x, npc.y); if (wh) particles.spout(wh.x * TILE + 13, wh.y * TILE + 6); }
    if (npc.id === 'surfer' && story.legacy && !state.isStepDone('pacific_crew', 'tofino_plunge')) {
      await pacificPlunge('Dare you: one more plunge, no wetsuit. Right now?', npc.name);
    } else if (npc.flag && npc.questId && !(npc.id === 'surfer' && !story.legacy)) {
      // story mode: the Tofino plunge is Chapter 1's real plunge (c1:plunge), not a chat
      advanceQuest(npc.questId, npc.flag);
    }

    // Regional snack gifts — once per NPC
    if (npc.giftItem && itemById.has(npc.giftItem) && state.setFlag(`gift_${npc.id}`)) {
      const item = itemById.get(npc.giftItem);
      state.addItem(npc.giftItem, 1);
      audio.play('itemGet');
      showToast(item.emoji || '🎁', `${npc.name} gave Youssef a ${item.name}! (Bag)`, 2400, 'good');
    }

    // Prof. Atlas runs the campaign: the 3 arcs, any order, the arc picker
    if (npc.id === 'prof' && story.legacy) await campaignBriefing();
  },

  async sign(sign) {
    if (await storyHandles('sign', sign)) return;
    await dialogue.say(sign.text);
  },

  async building(raw) {
    if (await storyHandles('building', raw)) { storyTouch(raw); return; }
    // Landmarks (Eiffel Tower, Boulangerie, Duomo, Hassan Tower…) follow the trip to 2027
    const b = state.tripYear === '2027' && /2026/.test(raw.info || '') ? { ...raw, info: redate2027(raw.info) } : raw;
    const name = b.name ? b.name.toUpperCase() : undefined;
    const action = b.action && BUILDING_ACTIONS[b.action];
    if (action) { await action(b, name); return; }
    await dialogue.say(b.info, name);
    if (b.questId && b.flag) advanceQuest(b.questId, b.flag);
  },

  async ferry(f, captain) {
    if (!story.hasAbility('ferry_pass')) {
      await dialogue.say(abilityById('ferry_pass')?.blocked || 'Ferry pass holders only.', captain ? captain.name : 'FERRY');
      return;
    }
    const pages = captain ? [...captain.lines, f.prompt] : [f.prompt];
    const choice = await dialogue.ask(pages, ['YES', 'NO'], captain ? captain.name : 'FERRY');
    if (choice !== 0) {
      await dialogue.say(captain ? 'No rush. The pier walks east across the ocean too — mind the gulls!' : 'The ferry bobs gently at the pier.', captain?.name);
      return;
    }
    await travel(`SAILING TO ${f.dest}…`, () => moveTo(world, f.to.x, f.to.y, f.to.dir), { sound: 'horn', vehicle: 'boat', town: world.townAt(f.to.x, f.to.y)?.id || null });
    state.save();
  },

  // Standing on a photo spot and pressing A (engine already paused us)
  async photoSpot(spot) {
    await snapPhoto(spot);
  },

  zone(zone) {
    const w = engine.world;
    engine.setLook(w.looks?.[w.regionAt?.(engine.player.x, engine.player.y)] || w.look || null);
    // a dream (Chapter 6) is never a place visited: no discovery, no travel milestones
    const dreamt = !!w.dream || engineDreaming();
    const isNew = dreamt ? false : state.discover(zone.name);
    // a teleport re-checks the zone: a cut inside the zone he was already in doesn't re-announce it
    const repeat = zone.name === lastZoneSeen;
    lastZoneSeen = zone.name;
    if (!repeat || isNew) showBanner(zone, isNew);
    audio.setRegion(musicRegionAt(engine.player.x, engine.player.y));
    if (isNew && booted) {
      const r = state.addXp(XP_REWARD.zone);
      levelUp(r);
    }
    if (booted && !dreamt) { checkAutoQuests(); updateCampaign(); }
  },

  bootRun() {
    if (!story.legacy) { showToast('🩹', CH6_TEXT.run, 2600); return; } // Chapter 6: "The heel says no."
    showToast('🩹', BOOT_RUN_HINT, 2600);
  },
  // Chapter 6, the last dream: the run button does nothing
  noRun() {
    showToast('🌙', CH6_TEXT.dreams.newyork.run, 2200);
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
placeUtilities();

function syncMode() {
  const m = mode();
  if (document.body.dataset.mode !== m) document.body.dataset.mode = m;
}

// Runs after each engine frame on the engine's single rAF loop, which
// already stops while the tab is hidden. The minimap redraws at ~10 fps.
let mmLast = -Infinity;
const mmExtras = { travellersBeaten: (id) => state.hasDefeatedTraveller(id) };
/** Toasts wait while a scene owns the frame (the menu and the fridge still show them). */
function toastHoldNow() {
  const m = mode();
  if (m !== 'play' && m !== 'menu' && m !== 'fridge') return true;
  return storyLetterbox || beatLetterbox || cinemaOn || veil.on || !!setPieces?.active || engineDreaming();
}
function onFrame(now) {
  syncMode();
  fx.tick(); // a camera glide steps once per rendered frame (no loop of its own)
  setToastHeld(toastHoldNow()); // only a change does anything
  minigame.tick(now); // minigames animate on this one loop (no rAF of their own)
  updateStaminaBar(); // cheap: writes the DOM only when the % changes
  if (now - mmLast < 100) return;
  mmLast = now;
  if (pendingBanner && !bannerBlocked()) flushBanner(); // a zone banner held under a cover
  minimap.draw(engine.player, state.collectedSet, now / 1000, state.defeatedDuelistsSet, mmExtras);
  paintCampaignDir(); // cheap: recomputed only when Youssef's tile changes
}

let booted = false;
const dreamDecor = createDreamDecor({ crossing: () => setPieces?.active?.kind === 'bridges' ? setPieces.active.st : null });
curioDecor = createCurioDecor({ story });
// Ambience (js/game/ambience/): the bed under the score, footsteps by ground,
// birds / gulls / ripples / smoke / night windows, the linger spots
const ambience = createAmbience({
  audio, particles, renderer, reducedMotion, engine: () => engine,
  free: () => mode() === 'play' && !toastHoldNow(), held: () => !!input.anyHeld?.(),
});
renderer.setDecor(composeDecor(dreamDecor, curioDecor, ambience.decor));
story.onEvent(() => curioDecor?.invalidate());
// Duels v2: a technique learned anywhere (a magnet, a stamp, a region's
// travellers, a quest, a solved mystery…) gets one NEW TECHNIQUE card,
// after the scene that taught it; the Kit marks it NEW until opened
const kitWatch = createKitWatch({
  state, config, held: () => toastHoldNow(),
  announce: (ids) => showToast(KIT_TEXT.newIcon, newTechText(ids), 3400, 'good'),
});
state.onChange(() => kitWatch.poke());
story.onEvent(() => kitWatch.poke());
kitWatch.poke();
const engine = createEngine({
  world: startMap, state, renderer, particles, input, audio, hooks, blocked: () => mode() !== 'play', onFrame: (now, t) => { onFrame(now, t); ambience.frame(now); }, walkerFor,
  story: { actors: (mapId) => story.actors(mapId), hidden: () => story.hidden(), stickers: () => story.legacy },
});
setPieces = createSetPieces({
  engine, renderer, audio, el: $('#setpiece'),
  say: (lines) => sayLines(lines),
  ask: (line, choices) => story.runtime.ask(line, choices),
  toast: (icon, text) => showToast(icon, text, 1600, 'good'),
  flash: () => camera.flash?.(),
  held: () => input.actionHeld,
  reducedMotion,
  sweep: (fn) => veil.sweep(fn), // a retry / a skip: a short black sweep back to the start
});
/** A stepped shake of the canvas when the engine has no shake of its own (Web Animations, no loop). */
function shakeCanvas(strength, ms) {
  const k = Math.max(1, Math.round(strength));
  canvas.animate?.([
    { transform: 'translate(0, 0)' }, { transform: `translate(${k}px, ${-k}px)` }, { transform: `translate(${-k}px, ${k}px)` },
    { transform: `translate(${k}px, 0)` }, { transform: `translate(${-k}px, ${-k}px)` }, { transform: 'translate(0, 0)' },
  ], { duration: ms, easing: 'steps(1, end)' });
}
fx = createTransitions({
  engine, renderer, veil, tile: TILE, wait, reducedMotion, shakeFallback: shakeCanvas,
  afterPlace: () => { engine.refreshActors(); applyArea(true); },
});
story.setRuntime(createRuntime());
engineReady = true;
hooks.mapChanged(startMap);
{ // the town Youssef starts in counts as walked into (Fly target)
  const p = engine.player;
  const town = startMap === world ? world.townAt(p.x, p.y) : { id: startMap.town };
  if (town?.id) state.visitTown?.(town.id);
}

// ── 12. Resize / save lifecycle ──
let resizeRaf = 0;
window.addEventListener('resize', () => {
  cancelAnimationFrame(resizeRaf);
  resizeRaf = requestAnimationFrame(() => renderer.resize());
});
const persist = () => {
  if (resetting) return; // a fresh save is on disk and the page is reloading into it
  const p = engine.player; state.setPos(p.x, p.y, p.dir, engine.world.id); state.save();
};
setInterval(persist, 8000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') persist(); });
window.addEventListener('pagehide', persist);

// ── 13. Go! ──
// where the save put Youssef, before the world runs (story.resume's savedAt:
// a step during the boot fade must not move him off a ride's landing tile)
const bootAt = { map: engine.world.id, x: engine.player.x, y: engine.player.y };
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

if (!story.legacy) {
  // The story: a fresh save (or an adopted Phase 1 save) starts the Prologue
  setTimeout(() => {
    if (adoptedLegacy) showToast('📖', LEGACY_TEXT.adopted, 3400);
    if (!story.flag('story:begun')) engine.withPause(() => story.begin()).then(() => { state.setIntroSeen(); afterStory(); state.save(); });
    // resume first: a chapter in a silent stretch turns toasts off before the welcome
    else if (!warpId) { resumeStory(); setTimeout(() => showToast('📍', config.site.welcomeMessage, 1800), 0); }
  }, warpId ? 1600 : 700);
} else if (!state.data.introSeen) {
  setTimeout(() => {
    engine.withPause(() => dialogue.say(touchFirst ? [
      'Welcome to the TRAVEL JOURNAL overworld! I\'m PROF. ATLAS.',
      `Youssef has stuck 22 CITY STICKERS around the world: GOLD for places visited, CYAN for the ${state.tripYear} trip.`,
      'Walk with the D-pad or tap any tile. A talks, B toggles running. Every sticker is somewhere out there.',
      'Tap the CAMERA button to snap a postcard with the Sony A7III. Side quests and the FLY map live in MENU → Quests & Map.',
    ] : [
      'Welcome to the TRAVEL JOURNAL overworld! I\'m PROF. ATLAS.',
      `Youssef has stuck 22 CITY STICKERS around the world: GOLD for places visited, CYAN for the ${state.tripYear} trip.`,
      'Click a tile to walk there, and step up to people and signs to talk. The controls are in the chip at the bottom.',
      'Side quests are tracked top-left. Snap a postcard with the Sony A7III anywhere you like.',
    ], 'PROF. ATLAS').then(() => campaignBriefing({ full: true }))).then(() => state.setIntroSeen());
  }, 700);
} else if (!warpId) { // a debug warp shows its own banner instead
  setTimeout(() => {
    showToast('📍', config.site.welcomeMessage, 1800);
  }, 800);
}

/** After a reload: story areas (fog) come back, and a set piece in progress restarts. */
function resumeStory() {
  applyArea(true);
  engine.withPause(() => story.resume({ savedAt: bootAt })).then(afterStory);
}

// ── Debug warps (?warp=<id>): banner + KEEP THIS SAVE ──
/** Copy the in-memory warp save over the real save. */
function keepWarpSave() {
  if (!warp || !realStorage) return false;
  persist();
  state.save({ force: true });
  try {
    const prog = storage.getItem(STORAGE_KEY);
    if (prog) realStorage.setItem(STORAGE_KEY, prog);
    const photos = storage.getItem(PHOTOS_STORAGE_KEY);
    if (photos) realStorage.setItem(PHOTOS_STORAGE_KEY, photos);
  } catch { return false; }
  showToast('💾', WARP_TEXT.kept, 2400, 'good');
  return true;
}
if (warpId) {
  setTimeout(() => {
    if (!warp) { showToast('⚠️', WARP_TEXT.unknown(warpId), 3000); return; }
    engine.withPause(async () => {
      const c = await dialogue.ask([WARP_TEXT.banner(warp.label)], ['PLAY', WARP_TEXT.keep], 'DEBUG WARP');
      if (c === 1) keepWarpSave();
    }).then(() => { if (!story.legacy && story.flag('story:begun')) resumeStory(); });
  }, 900);
} else if (story.legacy && state.data.introSeen && state.setFlag('legacy_banner')) {
  setTimeout(() => showToast('📖', LEGACY_TEXT.banner, 2600), 3200);
}

// Debug handle for tests, the console and later phases — with ?debug or ?warp.
// Later chapters register canned states via __travels.registerWarp(id, spec).
if (params.has('debug') || warpId) {
  Object.defineProperty(window, '__travels', {
    value: {
      world, maps, state, story, engine, renderer, menu, encounter, camera, duel, fridge, minigame, dialogue, fly, mode, takePhoto, advanceQuest, setPieces,
      veil, fx, cutscene,
      music: audio.music,
      buildLoadout: () => buildLoadout({ state, config }),
      carryOn: () => resolveCarryOn({ state, config }),
      campaignStep: () => getNextCampaignStep({ state, world, config }),
      warps: { ids: warpIds, register: registerWarp, current: warp?.id || null, keep: keepWarpSave },
      registerWarp,
      regionStates: () => story.regionStates(),
      REGION_STATES,
    },
    configurable: true,
  });
}
