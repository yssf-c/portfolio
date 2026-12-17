// ═══════════════════════════════════════════════
// STATE — Save data, XP, levels, sticker progress,
// side quests, the bag, A7III postcards, wildlife
// sightings and trainer titles.
// Pure module: storage is injected, every access
// is wrapped so a throwing localStorage (Safari
// private mode, sandboxed iframes) never breaks
// the game — progress just stays in memory.
// ═══════════════════════════════════════════════

import { MAGNET_TABLE } from '../../data/magnets.js';
import { TECH } from '../../data/techniques.js';

// Story magnets that are not config stickers (New York, Ottawa): no region,
// no arc, no Stickerdex slot of their own. They live in data.extraMagnets.
const EXTRA_MAGNETS = new Set(MAGNET_TABLE.filter((m) => m.isNew).map((m) => m.id));
const EXTRA_MAGNET_XP = 150;

export const STORAGE_KEY = 'travels-overworld-v1';
// Postcards (base64 thumbnails) live under their own key so the frequent
// progress autosave never re-serializes pictures.
export const PHOTOS_STORAGE_KEY = 'travels-overworld-v1-photos';
// v2 (Phase 1 foundations): story engine, abilities, stamps, carry-on,
// respawn point, multi-map position. v1 saves migrate (see migrateV1).
export const SAVE_VERSION = 2;
export const SECOND_STOMACH = 1.25;
export const MAP_IDS = ['world', 'house', 'cn_tower', 'magnetic_hill', 'tide_cave', 'casino', 'staff_corridor', 'yacht',
  'caminito', 'maro', 'frigiliana', 'hercules', 'kasbah', // Ch 4
  'concourse', 'arena', 'tunnels', 'catwalk', // Ch 5
  'dream_coxbay', 'dream_hopewell', 'dream_amsterdam', 'dream_tangier', // Ch 6 (the fridge dreams)
  'sacrecoeur', 'duomo', 'como', 'cinque', 'jungfrau']; // Ch 7
const ID_RE = /^[a-z0-9_:-]{1,48}$/;
const CARRY_MAX = 6;           // Duels v2 pack: technique slots (the snack slot is separate)
const MAX_TECH_USES = 9999;
const idList = (a, max = 256) => (Array.isArray(a) ? [...new Set(a.filter((v) => typeof v === 'string' && ID_RE.test(v)))].slice(0, max) : []);

export const XP_REWARD = {
  visited: 60,   // gold capsule
  planned: 45,   // cyan 2026 capsule
  region: 150,   // completing Canada / Europe / Morocco
  all: 500,      // Stickerdex Master
  grass: 5,      // tall-grass encounter (repeat sightings)
  zone: 10,      // discovering a new town / region
  photoSpot: 35,     // first A7III shot at an iconic photo spot
  photoCandid: 5,    // first candid postcard in a zone
  sightingPhoto: 10, // first photo of a wild creature
  sightingSnack: 12, // first time befriending one with a snack
  sightingWave: 5,   // first sighting greeted with a wave
  arc: 150,          // clearing a campaign arc (all its stickers + its bosses)
};

export const DEFAULT_TITLE = 'Digital Nomad';
export const MAX_STAT = 100;
export const MAX_ITEM = 9;
export const MAX_CANDID_PHOTOS = 12;
export const MIN_HP = 15; // cozy travel stat: bumps sting, nobody ever faints
// RIVAL FATE's duel → Achilles tear → walking boot → recovered (2027 trip)
export const INJURY_STAGES = ['none', 'boot', 'recovered'];
export const BOOT_MAX_STAMINA = 40; // the walking boot caps how fast you bounce back
// Chapter 6 physio raises the boot's cap (story flag 'c6:cap': 60 / 80 / 100)
export const bootStaminaCap = (flags) => {
  const n = Math.floor(Number(flags?.['c6:cap']));
  return Number.isFinite(n) ? Math.max(BOOT_MAX_STAMINA, Math.min(MAX_STAT, n)) : BOOT_MAX_STAMINA;
};
// Story flags kept per save (Phase 4b: 256 → 1024; Chapter 5 ended at ~152)
export const MAX_STORY_FLAGS = 1024;

// XP needed to go from `level` to `level + 1`
export function xpToNext(level) {
  return 80 + (level - 1) * 30;
}

export function levelForXp(xp) {
  let level = 1;
  let rest = Math.max(0, Math.floor(xp));
  while (rest >= xpToNext(level)) {
    rest -= xpToNext(level);
    level++;
  }
  return { level, into: rest, need: xpToNext(level) };
}

export function safeStorage(storage) {
  return {
    get(key) {
      try { return storage ? storage.getItem(key) : null; } catch { return null; }
    },
    set(key, value) {
      try { if (storage) { storage.setItem(key, value); return true; } } catch { /* full or blocked */ }
      return false;
    },
    remove(key) {
      try { if (storage) storage.removeItem(key); } catch { /* blocked */ }
    },
  };
}

const clampStat = (n, fallback = MAX_STAT) => (Number.isFinite(n) ? Math.max(0, Math.min(MAX_STAT, n)) : fallback);
const str = (v, max = 160) => (typeof v === 'string' ? v.slice(0, max) : '');
const uniqStrings = (a) => (Array.isArray(a) ? [...new Set(a.filter((s) => typeof s === 'string' && s))] : []);
const DUELIST_ID = /^[a-z0-9_]{1,40}$/;
// Candid-XP bookkeeping key for a postcard's zone ('' → a stable placeholder)
const candidZoneKey = (zone) => (typeof zone === 'string' && zone ? zone.slice(0, 40) : '·');

/**
 * @param {object} opts
 * @param {Storage|null} opts.storage
 * @param {Array<{id:string,region:string,status:string}>} opts.stickers
 * @param {{x:number,y:number}} opts.spawn
 * @param {(x:number,y:number)=>boolean} [opts.isWalkable] validates a loaded position
 * @param {Array<{id:string,xp:number,titleReward?:string,steps:{id:string}[]}>} [opts.sideQuests]
 * @param {Array<{id:string,count?:number,hp?:number,stamina?:number}>} [opts.inventory]
 * @param {Array<{id:string}>} [opts.wildlife]
 * @param {Array<{id:string,stickers?:string[],bossId?:string,midBossId?:string,lockedUntilAllThree?:boolean}>} [opts.arcs]
 *   config.arcs — Acts I–III are cleared by collecting every arc sticker and
 *   defeating its boss (and mid-boss); the `lockedUntilAllThree` arc is Act IV
 * @param {string[]|null} [opts.duelistIds] known duel trainer ids (config.duelists keys);
 *   null accepts any safe id
 */
export function createGameState({
  storage, stickers, spawn, isWalkable, now = () => Date.now(),
  sideQuests = [], inventory = [], wildlife = [], arcs = [], duelistIds = null,
}) {
  const store = safeStorage(storage);
  const byId = new Map(stickers.map((s) => [s.id, s]));
  const questById = new Map(sideQuests.map((q) => [q.id, q]));
  const itemById = new Map(inventory.map((i) => [i.id, i]));
  const consumables = inventory.filter((i) => Number.isFinite(i.count) && (Number.isFinite(i.hp) || Number.isFinite(i.stamina)));
  const wildById = new Map(wildlife.map((w) => [w.id, w]));
  // A loaded position the bare map calls solid (a rock the story has since
  // opened): held here, not dropped, until the story can vouch for it
  let heldPos = null;

  // ── Campaign arcs ──
  const arcList = Array.isArray(arcs) ? arcs.filter((a) => a && typeof a.id === 'string') : [];
  const mainArcs = arcList.filter((a) => !a.lockedUntilAllThree);
  const grandArc = arcList.find((a) => a.lockedUntilAllThree) || null;
  const arcById = new Map(arcList.map((a) => [a.id, a]));
  const mainArcIds = new Set(mainArcs.map((a) => a.id));
  const knownDuelists = Array.isArray(duelistIds) ? new Set(duelistIds) : null;
  const validDuelist = (id) => typeof id === 'string' && DUELIST_ID.test(id) && (!knownDuelists || knownDuelists.has(id));

  const defaultBag = () => Object.fromEntries(consumables.map((i) => [i.id, Math.max(0, Math.min(MAX_ITEM, Math.floor(i.count)))]));

  function freshData() {
    return {
      version: SAVE_VERSION,
      collected: [],
      collectedAt: {},
      pos: { x: spawn.x, y: spawn.y, dir: 'down' },
      discovered: [],
      encounters: [],
      xp: 0,
      steps: 0,
      introSeen: false,
      completedRegions: [],
      settings: { muted: false, music: true, autoRun: false, hudQuest: true },
      hp: MAX_STAT,
      stamina: MAX_STAT,
      bag: defaultBag(),
      questSteps: {},
      completedQuests: [],
      activeQuestId: sideQuests[0]?.id ?? null,
      photos: [],
      spotsSnapped: [],
      sightings: {},
      titles: [DEFAULT_TITLE],
      equippedTitle: DEFAULT_TITLE,
      flags: [],
      // Zones that already paid candid-photo XP. Kept apart from the album so
      // deleting / evicting a candid postcard never re-opens the reward.
      candidZones: [],
      injuryStage: 'none',
      // Campaign: the arc the HUD guides toward, the exact order Acts I–III
      // were cleared in (shapes the battle loadout) and beaten duel trainers
      activeArc: mainArcs[0]?.id ?? null,
      arcOrder: [],
      defeatedDuelists: [],
      // ── v2 ──
      // story: the chapter engine's own record (js/game/story.js owns the shape)
      story: { chapter: 'prologue', done: {}, flags: {}, completed: [] },
      abilities: [],          // granted abilities (story / stamps add more on top)
      stamps: [],             // passport stamps earned (data/stamps.js ids)
      carryOn: { auto: true, slots: [], snack: null }, // Duels v2: 6 technique slots + the snack slot
      learnedMoves: [],       // quest / moment moves learned outside magnets
      // ── Duels v2 "The Kit" ──
      techUses: {},           // technique id → career uses (Rank II at 8, III at 20)
      knownTech: [],          // techniques taught outright (on top of data/techniques.js sources)
      foeNotes: {},           // foe id → weakness types revealed in battle
      techSeen: [],           // techniques already announced (NEW TECHNIQUE card), in learning order
      kitViewed: 0,           // techSeen entries the Kit binder has shown (the rest wear NEW)
      foeLog: {},             // foe notes key → { met, won } (the Kit's foe pages)
      respawn: null,          // { map, x, y, dir, town } — last rest stop
      visitedTowns: [],       // towns walked into (Fly targets)
      defeatedTravellers: [],
      lossCounts: {},         // foe id → losses (an easier attempt after 3)
      foundItems: [],         // hidden route items picked up
      battleMemory: {},       // foe id → { opener, openerLabel }
      typeUsage: {},          // move type → times used (story reads it later)
      minigames: {},          // minigame id → { plays, wins, best }
      // Magnets the Collector took off the fridge (Interlude "The empty
      // fridge"). Still collected — their moves stay learned — but off the
      // door: has() / collectedSet / collectedCount leave them out until
      // restoreStolen() (Chapter 3) puts them back.
      stolen: [],
      // Story-only magnets (data/magnets.js isNew rows): ch5 New York, epilogue Ottawa
      extraMagnets: [],
    };
  }

  let data = freshData();
  let abilityProvider = null;
  // Cached Set views — rebuilt only when the underlying list changes,
  // so the render loop never allocates a Set per frame.
  let collectedSet = new Set();
  let snappedSet = new Set();
  let defeatedSet = new Set();
  const syncCollected = () => { const gone = new Set(data.stolen || []); collectedSet = new Set(data.collected.filter((id) => !gone.has(id))); };
  const syncDefeated = () => { defeatedSet = new Set(data.defeatedDuelists); };
  const syncSnapped = () => {
    snappedSet = new Set(data.spotsSnapped);
    for (const p of data.photos) if (p.spotId) snappedSet.add(p.spotId);
  };
  const syncAll = () => { syncCollected(); syncSnapped(); syncDefeated(); };
  const listeners = new Set();
  let photoSeq = 0;

  const emit = () => listeners.forEach((fn) => fn(api));

  const questDone = (id) => data.completedQuests.includes(id);
  // The walking boot is a real stamina cap: 40 until Dr. Sami takes it off
  const staCap = () => (data.injuryStage === 'boot' ? Math.min(MAX_STAT, bootStaminaCap(data.story?.flags)) : MAX_STAT);
  // Story quests (the_comeback) stay invisible until RIVAL FATE's duel
  const questHidden = (q, stage = data.injuryStage) => !!q?.hiddenUntilInjured && stage === 'none';
  const firstOpenQuest = (after = null) => {
    if (!sideQuests.length) return null;
    const start = after ? Math.max(0, sideQuests.findIndex((q) => q.id === after)) : 0;
    for (let k = 0; k < sideQuests.length; k++) {
      const q = sideQuests[(start + k) % sideQuests.length];
      if (!questDone(q.id) && !questHidden(q)) return q.id;
    }
    return null;
  };

  function sanitizePhoto(p) {
    if (!p || typeof p !== 'object') return null;
    const id = str(p.id, 40);
    if (!id) return null;
    const spotId = str(p.spotId, 40) || null;
    const thumb = typeof p.thumb === 'string' && /^data:image\/(webp|png|jpeg);base64,/.test(p.thumb) && p.thumb.length < 600000 ? p.thumb : null;
    return {
      id,
      spotId,
      title: str(p.title, 80),
      city: str(p.city, 40),
      zone: str(p.zone, 40),
      caption: str(p.caption, 200),
      x: Number.isInteger(p.x) ? p.x : 0,
      y: Number.isInteger(p.y) ? p.y : 0,
      theme: p.theme === 'day' ? 'day' : 'night',
      at: Number.isFinite(p.at) ? p.at : 0,
      thumb,
    };
  }

  function sanitizePhotos(list) {
    let photos = Array.isArray(list) ? list.map(sanitizePhoto).filter(Boolean) : [];
    const seenIds = new Set();
    photos = photos.filter((ph) => !seenIds.has(ph.id) && seenIds.add(ph.id));
    const candid = photos.filter((ph) => !ph.spotId);
    if (candid.length > MAX_CANDID_PHOTOS) {
      const drop = new Set(candid.slice(0, candid.length - MAX_CANDID_PHOTOS).map((ph) => ph.id));
      photos = photos.filter((ph) => !drop.has(ph.id));
    }
    return photos;
  }

  /** @param {object} raw main save · @param {Array} [rawPhotos] the separate photo album (else legacy raw.photos) */
  function sanitize(raw, rawPhotos) {
    const base = freshData();
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return base;
    // Unknown / future / corrupt versions → a fresh game (never a crash)
    if ('version' in raw && raw.version !== 1 && raw.version !== SAVE_VERSION) return base;
    if (raw.version === 1) return migrateV1(raw, rawPhotos);
    const out = { ...base };
    out.collected = Array.isArray(raw.collected) ? [...new Set(raw.collected.filter((id) => byId.has(id)))] : [];
    out.collectedAt = raw.collectedAt && typeof raw.collectedAt === 'object' ? { ...raw.collectedAt } : {};
    out.discovered = Array.isArray(raw.discovered) ? raw.discovered.filter((z) => typeof z === 'string') : [];
    out.encounters = Array.isArray(raw.encounters) ? raw.encounters.filter((z) => typeof z === 'string') : [];
    out.completedRegions = Array.isArray(raw.completedRegions) ? raw.completedRegions.filter((r) => typeof r === 'string') : [];
    out.xp = Number.isFinite(raw.xp) && raw.xp >= 0 ? Math.floor(raw.xp) : 0;
    out.steps = Number.isFinite(raw.steps) && raw.steps >= 0 ? Math.floor(raw.steps) : 0;
    out.introSeen = !!raw.introSeen;
    out.settings = { ...base.settings, ...(raw.settings && typeof raw.settings === 'object' ? raw.settings : {}) };
    for (const k of ['muted', 'music', 'autoRun', 'hudQuest']) out.settings[k] = !!out.settings[k];
    const p = raw.pos;
    heldPos = null;
    if (p && Number.isInteger(p.x) && Number.isInteger(p.y) && (!p.map || p.map === 'world')) {
      const at = { x: p.x, y: p.y, dir: ['up', 'down', 'left', 'right'].includes(p.dir) ? p.dir : 'down' };
      if (!isWalkable || isWalkable(p.x, p.y, 'world')) out.pos = at; else heldPos = at;
    }

    // ── Overworld RPG layer (absent from older v1 saves → defaults) ──
    out.hp = clampStat(raw.hp);
    out.stamina = clampStat(raw.stamina);

    out.bag = defaultBag();
    if (raw.bag && typeof raw.bag === 'object') {
      for (const id of Object.keys(out.bag)) {
        const n = raw.bag[id];
        if (Number.isFinite(n)) out.bag[id] = Math.max(0, Math.min(MAX_ITEM, Math.floor(n)));
      }
      // Non-consumable stackables that were gifted (still known items)
      for (const [id, n] of Object.entries(raw.bag)) {
        if (!(id in out.bag) && itemById.has(id) && Number.isFinite(n)) out.bag[id] = Math.max(0, Math.min(MAX_ITEM, Math.floor(n)));
      }
    }

    out.questSteps = {};
    if (raw.questSteps && typeof raw.questSteps === 'object') {
      for (const q of sideQuests) {
        const valid = new Set(q.steps.map((s) => s.id));
        const done = uniqStrings(raw.questSteps[q.id]).filter((s) => valid.has(s));
        if (done.length) out.questSteps[q.id] = done;
      }
    }
    out.completedQuests = uniqStrings(raw.completedQuests).filter((id) => questById.has(id));
    // A quest whose every step is done counts as complete (e.g. a save cut mid-celebration)
    for (const q of sideQuests) {
      if (!out.completedQuests.includes(q.id) && q.steps.length && q.steps.every((s) => out.questSteps[q.id]?.includes(s.id))) out.completedQuests.push(q.id);
    }

    out.photos = sanitizePhotos(Array.isArray(rawPhotos) ? rawPhotos : raw.photos);
    out.spotsSnapped = uniqStrings(raw.spotsSnapped);
    // Older saves only knew candid zones through the album: hydrate from it
    // so a save made before this field existed never pays a zone twice.
    out.candidZones = uniqStrings(raw.candidZones).map(candidZoneKey);
    for (const ph of out.photos) if (!ph.spotId) out.candidZones.push(candidZoneKey(ph.zone));
    out.candidZones = [...new Set(out.candidZones)];
    out.injuryStage = INJURY_STAGES.includes(raw.injuryStage) ? raw.injuryStage : 'none';
    if (out.injuryStage === 'boot') out.stamina = Math.min(out.stamina, BOOT_MAX_STAMINA);

    out.sightings = {};
    if (raw.sightings && typeof raw.sightings === 'object') {
      for (const [id, s] of Object.entries(raw.sightings)) {
        if (wildById.size && !wildById.has(id)) continue;
        if (!s || typeof s !== 'object') continue;
        out.sightings[id] = { seen: true, photographed: !!s.photographed, befriended: !!s.befriended };
      }
    }

    out.titles = uniqStrings(raw.titles);
    if (!out.titles.includes(DEFAULT_TITLE)) out.titles.unshift(DEFAULT_TITLE);
    for (const id of out.completedQuests) {
      const t = questById.get(id)?.titleReward;
      if (t && !out.titles.includes(t)) out.titles.push(t);
    }
    out.equippedTitle = typeof raw.equippedTitle === 'string' && out.titles.includes(raw.equippedTitle) ? raw.equippedTitle : DEFAULT_TITLE;
    out.flags = uniqStrings(raw.flags);

    // ── Campaign (absent from older saves → defaults) ──
    out.defeatedDuelists = uniqStrings(raw.defeatedDuelists).filter(validDuelist).slice(0, 64);
    out.arcOrder = uniqStrings(raw.arcOrder).filter((id) => mainArcIds.has(id));
    // Heal a save whose arc is complete but unrecorded (no bonus XP twice)
    for (const a of mainArcs) {
      if (!out.arcOrder.includes(a.id) && arcComplete(a, out)) out.arcOrder.push(a.id);
    }
    out.activeArc = typeof raw.activeArc === 'string' && arcById.has(raw.activeArc)
      && (raw.activeArc !== grandArc?.id || act4Open(out))
      ? raw.activeArc : nextOpenArc(out);

    const active = typeof raw.activeQuestId === 'string' && questById.has(raw.activeQuestId) && !out.completedQuests.includes(raw.activeQuestId)
      && !questHidden(questById.get(raw.activeQuestId), out.injuryStage)
      ? raw.activeQuestId : null;
    out.activeQuestId = active;
    sanitizeV2(raw, out);
    if (out.injuryStage === 'boot') out.stamina = Math.min(out.stamina, bootStaminaCap(out.story?.flags));
    return out;
  }

  // v2 fields (absent → defaults)
  function sanitizeV2(raw, out) {
    const st = raw.story && typeof raw.story === 'object' ? raw.story : {};
    const done = {};
    if (st.done && typeof st.done === 'object') for (const [k, v] of Object.entries(st.done)) if (ID_RE.test(k)) done[k] = idList(v, 64);
    const flags = {};
    if (st.flags && typeof st.flags === 'object') {
      for (const [k, v] of Object.entries(st.flags).slice(0, MAX_STORY_FLAGS)) {
        if (!ID_RE.test(k)) continue;
        if (typeof v === 'boolean' || (typeof v === 'number' && Number.isFinite(v))) flags[k] = v;
        else if (typeof v === 'string') flags[k] = v.slice(0, 80);
      }
    }
    out.story = { chapter: typeof st.chapter === 'string' && ID_RE.test(st.chapter) ? st.chapter : 'prologue', done, flags, completed: idList(st.completed, 32) };
    out.abilities = idList(raw.abilities, 32);
    out.stamps = idList(raw.stamps, 16);
    const co = raw.carryOn && typeof raw.carryOn === 'object' ? raw.carryOn : {};
    // a pre-v2 pack kept its snack among the four slots: it moves to the snack slot
    const rawSlots = idList(co.slots, 8);
    const oldSnack = !('snack' in co) ? rawSlots.find((id) => TECH[id]?.snack) || null : null;
    out.carryOn = {
      auto: co.auto !== false,
      slots: rawSlots.filter((id) => !(oldSnack && TECH[id]?.snack)).slice(0, CARRY_MAX),
      snack: oldSnack || (typeof co.snack === 'string' && ID_RE.test(co.snack) ? co.snack : null),
    };
    out.learnedMoves = idList(raw.learnedMoves, 64);
    const r = raw.respawn;
    out.respawn = r && typeof r === 'object' && MAP_IDS.includes(r.map) && Number.isInteger(r.x) && Number.isInteger(r.y)
      ? { map: r.map, x: r.x, y: r.y, dir: ['up', 'down', 'left', 'right'].includes(r.dir) ? r.dir : 'down', town: typeof r.town === 'string' && ID_RE.test(r.town) ? r.town : null }
      : null;
    out.visitedTowns = idList(raw.visitedTowns, 64);
    out.defeatedTravellers = idList(raw.defeatedTravellers, 128);
    out.foundItems = idList(raw.foundItems, 256);
    out.stolen = idList(raw.stolen, 32).filter((id) => out.collected.includes(id));
    out.extraMagnets = Array.isArray(raw.extraMagnets) ? [...new Set(raw.extraMagnets.filter((id) => EXTRA_MAGNETS.has(id)))] : [];
    out.lossCounts = {};
    if (raw.lossCounts && typeof raw.lossCounts === 'object') {
      for (const [k, v] of Object.entries(raw.lossCounts).slice(0, 128)) if (ID_RE.test(k) && Number.isFinite(v) && v > 0) out.lossCounts[k] = Math.min(99, Math.floor(v));
    }
    out.battleMemory = {};
    if (raw.battleMemory && typeof raw.battleMemory === 'object') {
      for (const [k, v] of Object.entries(raw.battleMemory).slice(0, 128)) {
        if (ID_RE.test(k) && v && typeof v === 'object') out.battleMemory[k] = { opener: str(v.opener, 48) || null, openerLabel: str(v.openerLabel, 48) || null };
      }
    }
    out.techUses = {};
    if (raw.techUses && typeof raw.techUses === 'object') {
      for (const [k, v] of Object.entries(raw.techUses).slice(0, 128)) if (ID_RE.test(k) && Number.isFinite(v) && v > 0) out.techUses[k] = Math.min(MAX_TECH_USES, Math.floor(v));
    }
    out.knownTech = idList(raw.knownTech, 128);
    out.foeNotes = {};
    if (raw.foeNotes && typeof raw.foeNotes === 'object') {
      for (const [k, v] of Object.entries(raw.foeNotes).slice(0, 160)) {
        if (!ID_RE.test(k) || !Array.isArray(v)) continue;
        const types = [...new Set(v.filter((t) => typeof t === 'string' && /^[A-Z]{2,8}$/.test(t)))].slice(0, 9);
        if (types.length) out.foeNotes[k] = types;
      }
    }
    out.techSeen = idList(raw.techSeen, 128);
    out.kitViewed = Number.isFinite(raw.kitViewed) ? Math.max(0, Math.min(out.techSeen.length, Math.floor(raw.kitViewed))) : 0;
    out.foeLog = {};
    if (raw.foeLog && typeof raw.foeLog === 'object') {
      for (const [k, v] of Object.entries(raw.foeLog).slice(0, 160)) {
        if (!ID_RE.test(k) || !v || typeof v !== 'object') continue;
        const n = (x) => (Number.isFinite(x) && x > 0 ? Math.min(999, Math.floor(x)) : 0);
        if (n(v.met) || n(v.won)) out.foeLog[k] = { met: n(v.met), won: n(v.won) };
      }
    }
    out.typeUsage = {};
    if (raw.typeUsage && typeof raw.typeUsage === 'object') {
      for (const [k, v] of Object.entries(raw.typeUsage).slice(0, 16)) if (/^[A-Z]{2,8}$/.test(k) && Number.isFinite(v) && v > 0) out.typeUsage[k] = Math.floor(v);
    }
    out.minigames = {};
    if (raw.minigames && typeof raw.minigames === 'object') {
      for (const [k, v] of Object.entries(raw.minigames).slice(0, 64)) {
        if (!ID_RE.test(k) || !v || typeof v !== 'object') continue;
        const n = (x) => (Number.isFinite(x) && x > 0 ? Math.floor(x) : 0);
        out.minigames[k] = { plays: n(v.plays), wins: n(v.wins), best: n(v.best) };
      }
    }
    const p = raw.pos;
    if (p && MAP_IDS.includes(p.map) && p.map !== 'world' && Number.isInteger(p.x) && Number.isInteger(p.y)) {
      const at = { x: p.x, y: p.y, dir: ['up', 'down', 'left', 'right'].includes(p.dir) ? p.dir : 'down', map: p.map };
      if (!isWalkable || isWalkable(p.x, p.y, p.map)) { out.pos = at; heldPos = null; } else heldPos = at;
    }
    return out;
  }

  /**
   * v1 → v2. The world and the story were rebuilt, so a v1 save keeps what
   * the player made rather than where they stood: postcards (spot and
   * candid photos + their XP bookkeeping), field-guide sightings, settings
   * and titles. Everything else starts fresh at the Prologue.
   */
  function migrateV1(raw, rawPhotos) {
    const out = freshData();
    out.settings = { ...out.settings, ...(raw.settings && typeof raw.settings === 'object' ? raw.settings : {}) };
    for (const k of ['muted', 'music', 'autoRun', 'hudQuest']) out.settings[k] = !!out.settings[k];
    out.photos = sanitizePhotos(Array.isArray(rawPhotos) ? rawPhotos : raw.photos);
    out.spotsSnapped = uniqStrings(raw.spotsSnapped);
    out.candidZones = uniqStrings(raw.candidZones).map(candidZoneKey);
    for (const ph of out.photos) if (!ph.spotId) out.candidZones.push(candidZoneKey(ph.zone));
    out.candidZones = [...new Set(out.candidZones)];
    if (raw.sightings && typeof raw.sightings === 'object') {
      for (const [id, s] of Object.entries(raw.sightings)) {
        if (wildById.size && !wildById.has(id)) continue;
        if (!s || typeof s !== 'object') continue;
        out.sightings[id] = { seen: true, photographed: !!s.photographed, befriended: !!s.befriended };
      }
    }
    out.titles = uniqStrings(raw.titles);
    if (!out.titles.includes(DEFAULT_TITLE)) out.titles.unshift(DEFAULT_TITLE);
    out.equippedTitle = typeof raw.equippedTitle === 'string' && out.titles.includes(raw.equippedTitle) ? raw.equippedTitle : DEFAULT_TITLE;
    out.introSeen = !!raw.introSeen;
    out.migratedFrom = 1;
    return out;
  }

  /** Every arc sticker collected + boss (and mid-boss) defeated, for a data snapshot. */
  function arcComplete(arc, d = data) {
    if (!arc || arc.lockedUntilAllThree) return false;
    const list = Array.isArray(arc.stickers) ? arc.stickers.filter((id) => byId.has(id)) : [];
    if (!list.every((id) => d.collected.includes(id))) return false;
    if (arc.bossId && !d.defeatedDuelists.includes(arc.bossId)) return false;
    if (arc.midBossId && !d.defeatedDuelists.includes(arc.midBossId)) return false;
    return true;
  }
  /**
   * Act IV is open once all three arcs are cleared — and never re-locks for
   * saves already in the Achilles / 2027 story, legacy saves that already
   * hold every Act IV sticker, or games with no campaign arcs at all.
   */
  function act4Open(d = data) {
    if (!mainArcs.length) return true;
    if (d.arcOrder.length >= mainArcs.length || d.injuryStage !== 'none') return true;
    const g = grandArc?.stickers;
    return Array.isArray(g) && g.length > 0 && g.every((id) => d.collected.includes(id));
  }
  /** First main arc not cleared yet (config order), else Act IV, else null. */
  function nextOpenArc(d = data) {
    const open = mainArcs.find((a) => !d.arcOrder.includes(a.id));
    if (open) return open.id;
    return grandArc && act4Open(d) ? grandArc.id : (mainArcs[0]?.id ?? null);
  }
  /**
   * Record any arc that just became complete (no save / emit). Returns the
   * cleared arc (config object) and its bonus, or { arc: null, xp: 0 }.
   */
  function checkArcs() {
    for (const a of mainArcs) {
      if (data.arcOrder.includes(a.id) || !arcComplete(a)) continue;
      data.arcOrder.push(a.id);
      // Keep guiding: move the tracker on when the followed arc closes
      if (!data.activeArc || data.activeArc === a.id || data.arcOrder.includes(data.activeArc)) data.activeArc = nextOpenArc();
      return { arc: a, xp: XP_REWARD.arc };
    }
    return { arc: null, xp: 0 };
  }

  const regionTotal = (region) => stickers.filter((s) => s.region === region).length;
  // what is on the fridge now (magnets the Collector holds do not count)
  const regionHave = (region) => [...collectedSet].filter((id) => byId.get(id)?.region === region).length;

  // Award XP without emitting (callers emit once after all their changes)
  function grant(xp) {
    const before = levelForXp(data.xp).level;
    data.xp += Math.max(0, Math.floor(xp));
    const after = levelForXp(data.xp).level;
    return { leveledUp: after > before, level: after, from: before };
  }

  // ── Persistence ──
  // `dirty` / `photosDirty` track unsaved changes, so the periodic autosave
  // is a free no-op while Youssef stands still and pictures are only
  // serialized when the album itself changes.
  let dirty = false;
  let photosDirty = false;

  // Progress only: the album lives under PHOTOS_STORAGE_KEY
  function writeMain() {
    const progress = { ...data };
    delete progress.photos;
    return store.set(STORAGE_KEY, JSON.stringify(progress));
  }

  // On quota errors drop candid thumbnails (oldest first) in the written
  // copy only — the in-memory album keeps them for this session.
  function writePhotos() {
    if (store.set(PHOTOS_STORAGE_KEY, JSON.stringify(data.photos))) return true;
    if (!data.photos.some((p) => p.thumb)) return false;
    const candid = data.photos.filter((p) => !p.spotId && p.thumb);
    const keepCandid = new Set(candid.slice(-1).map((p) => p.id)); // newest candid survives
    const slim = data.photos.map((p) => (p.spotId || keepCandid.has(p.id) ? p : { ...p, thumb: null }));
    if (store.set(PHOTOS_STORAGE_KEY, JSON.stringify(slim))) return true;
    // Last resort: keep every postcard entry, without pictures
    return store.set(PHOTOS_STORAGE_KEY, JSON.stringify(data.photos.map((p) => ({ ...p, thumb: null }))));
  }

  /** Mark progress changed and write it now (every important event). */
  function persist({ photos = false } = {}) {
    dirty = true;
    if (photos) photosDirty = true;
    return api.save();
  }

  const api = {
    get data() { return data; },
    get xp() { return data.xp; },
    get level() { return levelForXp(data.xp).level; },
    get levelInfo() { return levelForXp(data.xp); },
    get collectedCount() { return collectedSet.size; },
    /** Read-only Set of collected sticker ids (do not mutate). */
    get collectedSet() { return collectedSet; },
    get total() { return stickers.length; },

    load() {
      dirty = false; photosDirty = false;
      const raw = store.get(STORAGE_KEY);
      if (!raw) { data = freshData(); syncAll(); return false; }
      let parsed;
      try { parsed = JSON.parse(raw); } catch { data = freshData(); syncAll(); return false; }
      let rawPhotos = null;
      const photoJson = store.get(PHOTOS_STORAGE_KEY);
      if (photoJson) { try { rawPhotos = JSON.parse(photoJson); } catch { rawPhotos = null; } }
      const legacyPhotos = !Array.isArray(rawPhotos) && parsed && Array.isArray(parsed.photos);
      data = sanitize(parsed, Array.isArray(rawPhotos) ? rawPhotos : undefined);
      if (!data.activeQuestId) data.activeQuestId = firstOpenQuest();
      syncAll();
      // Older saves kept the album inside the main key: move it out once
      if (legacyPhotos || (parsed && typeof parsed === 'object' && 'photos' in parsed)) persist({ photos: legacyPhotos });
      emit();
      return true;
    },

    /**
     * A save made while the game ran the pre-story (legacy) campaign meets the
     * story for the first time: start the Prologue fresh in Youssef's house,
     * keeping what is the player's own — settings, the A7III album, wildlife
     * sightings and titles (the same rules as the v1 migration).
     */
    adoptLegacy({ pos } = {}) {
      const keep = data;
      const out = freshData();
      out.settings = { ...out.settings, ...keep.settings };
      out.photos = keep.photos;
      out.spotsSnapped = keep.spotsSnapped;
      out.candidZones = keep.candidZones;
      out.sightings = keep.sightings;
      out.titles = keep.titles;
      out.equippedTitle = keep.equippedTitle;
      out.introSeen = true;
      out.migratedFrom = 'legacy';
      if (pos) out.pos = { ...pos };
      data = out;
      if (!data.activeQuestId) data.activeQuestId = firstOpenQuest();
      syncAll();
      persist({ photos: true });
      emit();
      return true;
    },

    /** True while changes are waiting to be written. */
    get dirty() { return dirty || photosDirty; },

    /**
     * Write pending changes. A no-op (returns true) when nothing changed,
     * unless { force: true } (the SAVE GAME button). Photos are only
     * re-serialized when the album changed.
     */
    save({ force = false } = {}) {
      if (!force && !dirty && !photosDirty) return true;
      let ok = true;
      if (dirty || force) {
        if (writeMain()) dirty = false; else ok = false;
      }
      if (photosDirty) {
        if (writePhotos()) photosDirty = false; else ok = false;
      }
      return ok;
    },

    reset() {
      const settings = { ...data.settings };
      data = freshData();
      data.settings = settings;
      syncAll();
      store.remove(STORAGE_KEY);
      store.remove(PHOTOS_STORAGE_KEY);
      persist({ photos: true });
      emit();
    },

    onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },

    /** On the fridge right now (collected and not stolen). */
    has(id) { return collectedSet.has(id) || data.extraMagnets.includes(id); },
    /** Ever collected, even if the Collector has it now: its move stays learned. */
    knows(id) { return data.collected.includes(id) || data.extraMagnets.includes(id); },
    get stolenIds() { return [...(data.stolen || [])]; },
    isStolen(id) { return (data.stolen || []).includes(id); },
    /** The Collector empties the fridge: take `ids` (collected ones) off the door. Returns what was taken. */
    steal(ids) {
      const took = [];
      for (const id of Array.isArray(ids) ? ids : []) {
        if (data.collected.includes(id) && !data.stolen.includes(id)) { data.stolen.push(id); took.push(id); }
      }
      if (took.length) { syncCollected(); persist(); emit(); }
      return took;
    },
    /** Put stolen magnets back on the fridge (all of them when `ids` is omitted). Returns what came back. */
    restoreStolen(ids = null) {
      const want = ids ? new Set(ids) : null;
      const back = data.stolen.filter((id) => !want || want.has(id));
      if (!back.length) return [];
      data.stolen = data.stolen.filter((id) => !back.includes(id));
      syncCollected(); persist(); emit();
      return back;
    },

    addXp(amount) {
      const r = grant(amount);
      dirty = true;
      emit();
      return r;
    },

    /**
     * Collect a sticker. Idempotent: a second call grants no XP.
     * Returns { isNew, xp, leveledUp, level, regionCompleted, allComplete }.
     */
    collect(id) {
      const s = byId.get(id);
      if (!s && EXTRA_MAGNETS.has(id)) {
        if (data.extraMagnets.includes(id)) return { isNew: false, xp: 0, leveledUp: false, level: api.level, regionCompleted: null, allComplete: false, clearedArc: null };
        const before = levelForXp(data.xp).level;
        data.extraMagnets.push(id);
        data.collectedAt[id] = now();
        data.xp += EXTRA_MAGNET_XP;
        const after = levelForXp(data.xp).level;
        persist();
        emit();
        return { isNew: true, extra: true, xp: EXTRA_MAGNET_XP, leveledUp: after > before, level: after, from: before, regionCompleted: null, allComplete: false, clearedArc: null };
      }
      if (!s) return { isNew: false, xp: 0, leveledUp: false, level: api.level, regionCompleted: null, allComplete: false, clearedArc: null, unknown: true };
      if (api.has(id)) return { isNew: false, xp: 0, leveledUp: false, level: api.level, regionCompleted: null, allComplete: false, clearedArc: null };
      // A stolen magnet coming home: back on the door, no second reward
      if (data.collected.includes(id)) {
        api.restoreStolen([id]);
        return { isNew: true, returned: true, xp: 0, leveledUp: false, level: api.level, regionCompleted: null, allComplete: false, clearedArc: null };
      }

      const before = levelForXp(data.xp).level;
      data.collected.push(id);
      collectedSet.add(id);
      data.collectedAt[id] = now();
      let xp = s.status === 'planned' ? XP_REWARD.planned : XP_REWARD.visited;

      let regionCompleted = null;
      if (regionHave(s.region) === regionTotal(s.region) && !data.completedRegions.includes(s.region)) {
        data.completedRegions.push(s.region);
        regionCompleted = s.region;
        xp += XP_REWARD.region;
      }
      const allComplete = data.collected.length === stickers.length;
      if (allComplete) xp += XP_REWARD.all;
      // The last sticker of an arc whose bosses are already beaten clears it
      const cleared = checkArcs();
      xp += cleared.xp;

      data.xp += xp;
      const after = levelForXp(data.xp).level;
      persist();
      emit();
      return { isNew: true, xp, leveledUp: after > before, level: after, from: before, regionCompleted, allComplete, clearedArc: cleared.arc };
    },

    regionProgress(region) {
      return { have: regionHave(region), total: regionTotal(region) };
    },

    statusProgress(status) {
      const all = stickers.filter((s) => s.status === status);
      return { have: all.filter((s) => api.has(s.id)).length, total: all.length };
    },

    /** Mark a zone discovered. Returns true the first time. */
    discover(name) {
      if (data.discovered.includes(name)) return false;
      data.discovered.push(name);
      dirty = true;
      emit();
      return true;
    },

    /** Record a tall-grass encounter line. Returns true if it's a new one. */
    encounter(key) {
      if (data.encounters.includes(key)) return false;
      data.encounters.push(key);
      dirty = true;
      return true;
    },

    /** Marks the save dirty only when the position or facing really changed. */
    setPos(x, y, dir, map) {
      const p = data.pos;
      const m = map || p?.map || 'world';
      if (p && p.x === x && p.y === y && p.dir === dir && (p.map || 'world') === m) return;
      data.pos = m === 'world' ? { x, y, dir } : { x, y, dir, map: m };
      dirty = true;
    },
    /** Current map id of the saved position. */
    get map() { return data.pos?.map || 'world'; },

    step() { data.steps++; dirty = true; },

    setIntroSeen() { data.introSeen = true; persist(); },

    setting(key, value) {
      if (value === undefined) return data.settings[key];
      data.settings[key] = value;
      persist();
      emit();
      return value;
    },

    // ── HP & stamina ──
    get hp() { return data.hp; },
    get maxHp() { return MAX_STAT; },
    get stamina() { return data.stamina; },
    /** BOOT_MAX_STAMINA while in the walking boot, MAX_STAT otherwise. */
    get maxStamina() { return staCap(); },
    /** High-frequency (per step / per frame): no save, no emit. */
    drainStamina(n) {
      const next = clampStat(data.stamina - Math.max(0, n || 0), 0);
      if (next !== data.stamina) { data.stamina = next; dirty = true; }
      return data.stamina;
    },
    /**
     * High-frequency (per frame while walking / idle): no save, no emit.
     * Capped at maxStamina (BOOT_MAX_STAMINA in the walking boot).
     * Returns the stamina actually gained.
     */
    recoverStamina(n) {
      const cap = staCap();
      const before = data.stamina;
      const next = Math.max(Math.min(before, cap), Math.min(cap, clampStat(before + Math.max(0, Number.isFinite(n) ? n : 0), MAX_STAT)));
      if (next !== before) { data.stamina = next; dirty = true; }
      return Math.max(0, next - before);
    },
    /**
     * Partial heal (resting at home, check-ups). HP is clamped to
     * [0, MAX_STAT]; saves + emits only when something changed.
     * Returns the HP actually gained.
     */
    healHp(amount) {
      const n = Math.max(0, Number.isFinite(amount) ? amount : 0);
      const before = clampStat(data.hp, MAX_STAT);
      data.hp = clampStat(before + n, MAX_STAT);
      const gained = data.hp - before;
      if (gained > 0) { persist(); emit(); }
      return gained;
    },
    restoreAll() {
      data.hp = MAX_STAT;
      data.stamina = staCap();
      persist();
      emit();
    },
    /**
     * A light knock (icy plunge, feisty goose, desert slog). HP never drops
     * below MIN_HP — this is a cozy trip, not a game over. Returns the HP lost.
     */
    damageHp(amount) {
      const n = Math.max(0, Number.isFinite(amount) ? amount : 0);
      const before = data.hp;
      data.hp = Math.max(Math.min(before, MIN_HP), Math.min(MAX_STAT, before - n));
      const lost = before - data.hp;
      if (lost > 0) { persist(); emit(); }
      return lost;
    },

    // ── Bag ──
    bagCount(id) { return data.bag[id] || 0; },
    /** Add (or with negative n, remove) a known item. Returns the new count. */
    addItem(id, n = 1) {
      if (!itemById.has(id)) return 0;
      const cur = data.bag[id] || 0;
      data.bag[id] = Math.max(0, Math.min(MAX_ITEM, cur + Math.floor(n)));
      persist();
      emit();
      return data.bag[id];
    },
    removeItem(id, n = 1) { return api.addItem(id, -Math.abs(n)); },
    /**
     * Eat / use a consumable. Returns { ok, item, hpDelta, staminaDelta, reason? }
     * reason: 'unknown' | 'empty' | 'full'
     */
    useItem(id) {
      const item = itemById.get(id);
      if (!item || !(Number.isFinite(item.hp) || Number.isFinite(item.stamina))) return { ok: false, item: item || null, hpDelta: 0, staminaDelta: 0, reason: 'unknown' };
      if (api.bagCount(id) <= 0) return { ok: false, item, hpDelta: 0, staminaDelta: 0, reason: 'empty' };
      // Second Stomach (the Bar Judge's stamp): snacks heal 25% more
      const stomach = item.hp > 0 && api.hasAbility('second_stomach') ? SECOND_STOMACH : 1;
      const hpGain = Math.max(0, Math.round((item.hp || 0) * stomach)), staGain = Math.max(0, item.stamina || 0);
      const hpDelta = Math.min(MAX_STAT - data.hp, hpGain);
      const staminaDelta = Math.max(0, Math.min(staCap() - data.stamina, staGain));
      if (hpDelta <= 0 && staminaDelta <= 0) return { ok: false, item, hpDelta: 0, staminaDelta: 0, reason: 'full' };
      data.bag[id] -= 1;
      data.hp = clampStat(data.hp + hpDelta);
      data.stamina = Math.min(staCap(), clampStat(data.stamina + staminaDelta));
      persist();
      emit();
      return { ok: true, item, hpDelta: Math.round(hpDelta), staminaDelta: Math.round(staminaDelta) };
    },

    // ── A7III postcards ──
    /** Read-only cached Set of snapped photo-spot ids (do not mutate). */
    get snappedPhotosSet() { return snappedSet; },
    get photos() { return data.photos; },
    /**
     * Save a postcard. Iconic spots keep one (latest) shot each; candid
     * shots are capped at MAX_CANDID_PHOTOS (oldest dropped).
     * Returns { isNewSpot, xp, leveledUp, level, photo }.
     */
    savePhoto(photo) {
      const ph = sanitizePhoto({ ...photo, id: photo?.id || `ph${now().toString(36)}${(photoSeq++).toString(36)}`, at: Number.isFinite(photo?.at) ? photo.at : now() });
      if (!ph) return { isNewSpot: false, xp: 0, leveledUp: false, level: api.level, photo: null };
      let xp = 0;
      let isNewSpot = false;
      if (ph.spotId) {
        isNewSpot = !snappedSet.has(ph.spotId);
        if (isNewSpot) xp = XP_REWARD.photoSpot;
        data.photos = data.photos.filter((p) => p.spotId !== ph.spotId);
        if (!data.spotsSnapped.includes(ph.spotId)) data.spotsSnapped.push(ph.spotId);
      } else {
        // Candid XP only for the first postcard in each zone (no shutter
        // farming) — tracked in candidZones, so deleting or evicting the
        // postcard never makes the zone pay out again.
        const zoneKey = candidZoneKey(ph.zone);
        if (!data.candidZones.includes(zoneKey)) {
          xp = XP_REWARD.photoCandid;
          data.candidZones.push(zoneKey);
        }
      }
      data.photos.push(ph);
      const candid = data.photos.filter((p) => !p.spotId);
      if (candid.length > MAX_CANDID_PHOTOS) {
        const drop = new Set(candid.slice(0, candid.length - MAX_CANDID_PHOTOS).map((p) => p.id));
        data.photos = data.photos.filter((p) => !drop.has(p.id));
      }
      syncSnapped();
      const r = grant(xp);
      persist({ photos: true });
      emit();
      return { isNewSpot, xp, leveledUp: r.leveledUp, level: r.level, photo: ph };
    },
    /** Remove a postcard from the album (the spot stays snapped). */
    deletePhoto(id) {
      const before = data.photos.length;
      data.photos = data.photos.filter((p) => p.id !== id);
      if (data.photos.length === before) return false;
      syncSnapped();
      persist({ photos: true });
      emit();
      return true;
    },

    // ── Wildlife field guide ──
    /**
     * Log a tall-grass sighting. action: 'photo' | 'snack' | 'wave'.
     * Full XP for a first sighting / first photo / first befriending,
     * otherwise the classic grass reward. Returns { isNew, xp, leveledUp, level }.
     */
    recordSighting(id, action = 'wave') {
      if (typeof id !== 'string' || !id || (wildById.size && !wildById.has(id))) {
        return { isNew: false, xp: 0, leveledUp: false, level: api.level, unknown: true };
      }
      const prev = data.sightings[id];
      const isNew = !prev;
      const next = { seen: true, photographed: !!prev?.photographed, befriended: !!prev?.befriended };
      let xp = XP_REWARD.grass;
      if (action === 'photo') {
        if (!next.photographed) xp = XP_REWARD.sightingPhoto;
        next.photographed = true;
      } else if (action === 'snack') {
        if (!next.befriended) xp = XP_REWARD.sightingSnack;
        next.befriended = true;
      } else if (isNew) {
        xp = XP_REWARD.sightingWave;
      }
      data.sightings[id] = next;
      api.encounter(id); // keeps the legacy encounter count & Grass Whisperer in sync
      const r = grant(xp);
      persist();
      emit();
      return { isNew, xp, leveledUp: r.leveledUp, level: r.level };
    },
    /**
     * The exact XP recordSighting() would grant for each encounter choice
     * right now, so the encounter card never promises more than it pays.
     * canFeed=false: the snack choice can't befriend (no snack in the bag, or
     * wildlife that shouldn't be fed) and is recorded as a wave.
     */
    sightingXpPreview(id, { canFeed = true } = {}) {
      const prev = data.sightings[id];
      const wave = prev ? XP_REWARD.grass : XP_REWARD.sightingWave;
      return {
        photo: prev?.photographed ? XP_REWARD.grass : XP_REWARD.sightingPhoto,
        snack: canFeed ? (prev?.befriended ? XP_REWARD.grass : XP_REWARD.sightingSnack) : wave,
        wave,
      };
    },
    sighting(id) { return data.sightings[id] || null; },
    get sightingCount() { return Object.keys(data.sightings).length; },

    // ── Side quests ──
    /**
     * Mark a quest step done. Idempotent. Completing the last step awards the
     * quest XP + title and moves the tracker to the next open quest.
     * Returns { stepNew, questCompleted, xp, leveledUp, level, titleUnlocked, quest, step }.
     */
    completeStep(questId, stepId) {
      const quest = questById.get(questId);
      const step = quest?.steps.find((s) => s.id === stepId) || null;
      const none = { stepNew: false, questCompleted: false, xp: 0, leveledUp: false, level: api.level, titleUnlocked: null, quest: quest || null, step };
      if (!quest || !step || questDone(questId)) return none;
      if (questHidden(quest)) return { ...none, locked: true }; // the comeback starts after the duel
      const done = data.questSteps[questId] || (data.questSteps[questId] = []);
      if (done.includes(stepId)) return none;
      done.push(stepId);

      let xp = 0;
      let titleUnlocked = null;
      let questCompleted = false;
      if (quest.steps.every((s) => done.includes(s.id))) {
        questCompleted = true;
        data.completedQuests.push(questId);
        xp = Math.max(0, quest.xp || 0);
        if (quest.titleReward && !data.titles.includes(quest.titleReward)) {
          data.titles.push(quest.titleReward);
          titleUnlocked = quest.titleReward;
        }
        if (data.activeQuestId === questId || !data.activeQuestId || questDone(data.activeQuestId)) {
          data.activeQuestId = firstOpenQuest(questId);
        }
      } else if (!data.activeQuestId) {
        data.activeQuestId = questId;
      }
      const r = grant(xp);
      persist();
      emit();
      return { stepNew: true, questCompleted, xp, leveledUp: r.leveledUp, level: r.level, titleUnlocked, quest, step };
    },
    isStepDone(questId, stepId) { return !!data.questSteps[questId]?.includes(stepId); },
    isQuestDone(questId) { return questDone(questId); },
    /** { done, total, completed, nextStep:{id,label}|null } */
    questProgress(questId) {
      const quest = questById.get(questId);
      if (!quest) return { done: 0, total: 0, completed: false, nextStep: null };
      const have = data.questSteps[questId] || [];
      const done = quest.steps.filter((s) => have.includes(s.id)).length;
      const completed = questDone(questId);
      return { done, total: quest.steps.length, completed, nextStep: completed ? null : quest.steps.find((s) => !have.includes(s.id)) || null };
    },
    get activeQuestId() { return data.activeQuestId; },
    get completedQuestCount() { return data.completedQuests.length; },
    setActiveQuest(id) {
      if (id !== null && (!questById.has(id) || questHidden(questById.get(id)))) return false;
      data.activeQuestId = id;
      persist();
      emit();
      return true;
    },

    // ── Trainer titles ──
    get titles() { return data.titles; },
    get equippedTitle() { return data.equippedTitle; },
    equipTitle(title) {
      if (!data.titles.includes(title)) return false;
      data.equippedTitle = title;
      persist();
      emit();
      return true;
    },

    // ── Injury / 2027 story arc ──
    /** 'none' (pre-duel) | 'boot' (Achilles repaired, walking boot) | 'recovered' */
    get injuryStage() { return data.injuryStage; },
    get isInjured() { return data.injuryStage === 'boot'; },
    /** The Grand Continental's year: '2026' until RIVAL FATE's duel, then '2027'. */
    // Story mode (Phase 4a): the injury happens in Chapter 5, but the trip
    // only becomes 2027 at the Chapter 6 rebooking (story flag 'trip:2027').
    // Legacy saves (no story begun) keep the old rule.
    get tripYear() {
      const f = data.story?.flags || {};
      if (f['story:begun']) return f['trip:2027'] ? '2027' : '2026';
      return data.injuryStage === 'none' ? '2026' : '2027';
    },
    /** True while a quest is still hidden (e.g. the_comeback before the duel). */
    isQuestHidden(questId) { return questHidden(questById.get(questId)); },
    /**
     * Move the story arc. 'boot': HP drops to MIN_HP, stamina caps at
     * BOOT_MAX_STAMINA and The Comeback is pinned in the tracker.
     * 'recovered': HP & stamina fully restored. 'none': back to pre-duel
     * (debug / New Game). Saves + emits; returns false for an unknown or
     * unchanged stage.
     */
    setInjuryStage(stage) {
      if (!INJURY_STAGES.includes(stage) || stage === data.injuryStage) return false;
      data.injuryStage = stage;
      if (stage === 'boot') {
        data.hp = MIN_HP;
        data.stamina = Math.min(data.stamina, BOOT_MAX_STAMINA);
        if (questById.has('the_comeback') && !questDone('the_comeback')) data.activeQuestId = 'the_comeback';
      } else if (stage === 'recovered') {
        data.hp = MAX_STAT;
        data.stamina = MAX_STAT;
      } else if (data.activeQuestId && questHidden(questById.get(data.activeQuestId))) {
        data.activeQuestId = firstOpenQuest();
      }
      persist();
      emit();
      return true;
    },

    // ── One-off story flags (NPC gifts etc.) ──
    hasFlag(flag) { return data.flags.includes(flag); },
    /** Returns true the first time a flag is set. */
    setFlag(flag) {
      if (typeof flag !== 'string' || !flag || data.flags.includes(flag)) return false;
      data.flags.push(flag);
      persist();
      return true;
    },

    // ── Campaign arcs & duel trainers ──
    /** 'pacific' | 'atlantic' | 'med' | 'grand' | null — the arc the HUD guides toward. */
    get activeArc() { return data.activeArc; },
    /** Pick the arc to follow. Act IV only once unlocked. Returns true when set. */
    setActiveArc(id) {
      if (!arcById.has(id) || (id === grandArc?.id && !act4Open())) return false;
      if (data.activeArc !== id) { data.activeArc = id; persist(); emit(); }
      return true;
    },
    /** Read-only: main arc ids in the exact order they were cleared. */
    get arcOrder() { return data.arcOrder; },
    isArcCleared(id) { return data.arcOrder.includes(id); },
    /** True once all 3 arcs are cleared (or the save is already in the Achilles / 2027 story). */
    get act4Unlocked() { return act4Open(); },
    /** Read-only cached Set of defeated duelist ids (do not mutate). */
    get defeatedDuelistsSet() { return defeatedSet; },
    hasDefeated(id) { return defeatedSet.has(id); },
    /**
     * Record a duel win. Idempotent: XP (and any arc bonus) is paid once.
     * Returns { isNew, xp, leveledUp, level, clearedArc } — clearedArc is the
     * config arc this win just completed, else null.
     */
    defeatDuelist(id, xp = 0) {
      if (!validDuelist(id) || defeatedSet.has(id)) {
        return { isNew: false, xp: 0, leveledUp: false, level: api.level, clearedArc: null, ...(validDuelist(id) ? {} : { unknown: true }) };
      }
      data.defeatedDuelists.push(id);
      defeatedSet.add(id);
      const cleared = checkArcs();
      const gain = Math.max(0, Number.isFinite(xp) ? Math.floor(xp) : 0) + cleared.xp;
      const r = grant(gain);
      persist();
      emit();
      return { isNew: true, xp: gain, leveledUp: r.leveledUp, level: r.level, clearedArc: cleared.arc };
    },
    /**
     * { stickersHave, stickersTotal, bossDefeated, midBossDefeated, hasMidBoss, cleared, orderIndex }
     * midBossDefeated is true for arcs without a mid-boss; orderIndex is -1 until cleared.
     */
    arcProgress(arcId) {
      const arc = arcById.get(arcId);
      const list = arc && Array.isArray(arc.stickers) ? arc.stickers.filter((id) => byId.has(id)) : [];
      const orderIndex = data.arcOrder.indexOf(arcId);
      return {
        stickersHave: list.filter((id) => collectedSet.has(id)).length,
        stickersTotal: list.length,
        bossDefeated: !!arc?.bossId && defeatedSet.has(arc.bossId),
        midBossDefeated: !arc?.midBossId || defeatedSet.has(arc.midBossId),
        hasMidBoss: !!arc?.midBossId,
        cleared: arc?.lockedUntilAllThree ? list.length > 0 && list.every((id) => collectedSet.has(id)) : orderIndex >= 0,
        orderIndex,
      };
    },

    // ── v2: story record (js/game/story.js reads/writes it) ──
    get story() { return data.story; },
    /** Mark the save changed after an in-place edit; `now` writes immediately. */
    touch({ now = false } = {}) { dirty = true; if (now) api.save(); emit(); },

    // ── Abilities (stored grants; story + stamps add a provider) ──
    get abilities() { return data.abilities; },
    setAbilityProvider(fn) { abilityProvider = typeof fn === 'function' ? fn : null; },
    hasAbility(id) { return data.abilities.includes(id) || !!abilityProvider?.(id); },
    grantAbility(id) {
      if (typeof id !== 'string' || !ID_RE.test(id) || data.abilities.includes(id)) return false;
      data.abilities.push(id); persist(); emit(); return true;
    },

    // ── Passport stamps ──
    get stamps() { return data.stamps; },
    hasStamp(id) { return data.stamps.includes(id); },
    addStamp(id) {
      if (typeof id !== 'string' || !ID_RE.test(id) || data.stamps.includes(id)) return false;
      data.stamps.push(id); persist(); emit(); return true;
    },

    /** A position load() held back (solid on the bare map): restore it if
     *  `ok(x, y, mapId)` — the story's opened tiles — says it is walkable. */
    reclaimPos(ok) {
      const h = heldPos;
      heldPos = null;
      if (!h || typeof ok !== 'function' || !ok(h.x, h.y, h.map || 'world')) return false;
      data.pos = { ...h };
      return true;
    },

    // ── Carry-on & learned moves ──
    get carryOn() { return data.carryOn; },
    setCarryOn({ auto = true, slots = [], snack } = {}) {
      const keep = snack === undefined ? data.carryOn?.snack ?? null : snack;
      data.carryOn = { auto: auto !== false, slots: idList(slots, CARRY_MAX), snack: typeof keep === 'string' && ID_RE.test(keep) ? keep : null };
      persist(); emit();
      return data.carryOn;
    },

    // ── Duels v2: the Kit (ranks, taught techniques, foe notes) ──
    get techUses() { return data.techUses; },
    techUseCount(id) { return data.techUses[id] || 0; },
    /** Add a battle's uses ({ techId: n }, battleResult().uses). Returns [{ id, rank }] that ranked up. */
    addTechUses(uses) {
      const up = [];
      if (!uses || typeof uses !== 'object') return up;
      const rank = (n) => (n >= 20 ? 3 : n >= 8 ? 2 : 1);
      for (const [id, n] of Object.entries(uses).slice(0, 16)) {
        if (!ID_RE.test(id) || !Number.isFinite(n) || n <= 0) continue;
        const before = data.techUses[id] || 0;
        const after = Math.min(MAX_TECH_USES, before + Math.floor(n));
        data.techUses[id] = after;
        // snacks and CATCH BREATH never rank up: counted, never announced
        const never = !!TECH[id] && !Array.isArray(TECH[id].ranks);
        if (!never && rank(after) > rank(before)) up.push({ id, rank: rank(after) });
      }
      dirty = true;
      return up;
    },
    get knownTech() { return data.knownTech; },
    knowsTech(id) { return data.knownTech.includes(id); },
    learnTech(id) {
      if (typeof id !== 'string' || !ID_RE.test(id) || data.knownTech.includes(id) || data.knownTech.length >= 128) return false;
      data.knownTech.push(id); persist(); emit(); return true;
    },
    // ── The Kit: announced techniques, the binder's NEW marks, foe pages ──
    get techSeen() { return data.techSeen; },
    /** Mark techniques as announced (the NEW TECHNIQUE card). Returns how many were new. */
    seeTech(ids) {
      let n = 0;
      for (const id of Array.isArray(ids) ? ids : [ids]) {
        if (typeof id !== 'string' || !ID_RE.test(id) || data.techSeen.includes(id) || data.techSeen.length >= 128) continue;
        data.techSeen.push(id); n++;
      }
      if (n) persist();
      return n;
    },
    get kitViewed() { return data.kitViewed; },
    /** The binder has shown everything announced so far. */
    viewKit() { if (data.kitViewed !== data.techSeen.length) { data.kitViewed = data.techSeen.length; persist(); } },
    get foeLog() { return data.foeLog; },
    /** A duel with the foe filed under `key` ended (won or not). */
    logFoe(key, won = false) {
      if (typeof key !== 'string' || !ID_RE.test(key)) return;
      const e = data.foeLog[key] || (Object.keys(data.foeLog).length < 160 ? { met: 0, won: 0 } : null);
      if (!e) return;
      e.met = Math.min(999, e.met + 1);
      if (won) e.won = Math.min(999, e.won + 1);
      data.foeLog[key] = e;
      dirty = true;
    },
    /** Weakness types revealed for a foe (a copy; [] if none). */
    foeNotesOf(id) { return [...(data.foeNotes[id] || [])]; },
    get foeNotes() { return data.foeNotes; },
    /** Merge a battle's reveals ({ foeId: [types] }, battleResult().revealed). Returns how many were new. */
    addFoeNotes(revealed) {
      let added = 0;
      if (!revealed || typeof revealed !== 'object') return added;
      for (const [id, list] of Object.entries(revealed).slice(0, 8)) {
        if (!ID_RE.test(id) || !Array.isArray(list)) continue;
        const have = data.foeNotes[id] || [];
        for (const t of list) {
          if (typeof t !== 'string' || !/^[A-Z]{2,8}$/.test(t) || have.includes(t) || have.length >= 9) continue;
          have.push(t); added++;
        }
        if (have.length && Object.keys(data.foeNotes).length < 160) data.foeNotes[id] = have;
      }
      if (added) dirty = true;
      return added;
    },
    get learnedMoveIds() { return data.learnedMoves; },
    learnMove(id) {
      if (typeof id !== 'string' || !ID_RE.test(id) || data.learnedMoves.includes(id)) return false;
      data.learnedMoves.push(id); persist(); emit(); return true;
    },

    // ── Rest stops & respawn ──
    get respawn() { return data.respawn; },
    setRespawn(r) {
      if (!r || !MAP_IDS.includes(r.map || 'world') || !Number.isInteger(r.x) || !Number.isInteger(r.y)) return false;
      data.respawn = { map: r.map || 'world', x: r.x, y: r.y, dir: r.dir || 'down', town: r.town || null };
      persist();
      return true;
    },

    // ── Towns walked into (Fly targets) ──
    get visitedTowns() { return data.visitedTowns; },
    hasVisitedTown(id) { return data.visitedTowns.includes(id); },
    visitTown(id) {
      if (typeof id !== 'string' || !ID_RE.test(id) || data.visitedTowns.includes(id)) return false;
      data.visitedTowns.push(id); persist(); emit(); return true;
    },

    // ── Travellers, losses, battle memory ──
    hasDefeatedTraveller(id) { return data.defeatedTravellers.includes(id); },
    defeatTraveller(id, xp = 0) {
      if (typeof id !== 'string' || !ID_RE.test(id) || data.defeatedTravellers.includes(id)) return { isNew: false, xp: 0 };
      data.defeatedTravellers.push(id);
      delete data.lossCounts[id];
      const r = grant(xp);
      persist(); emit();
      return { isNew: true, xp: Math.max(0, Math.floor(xp)), ...r };
    },
    lossCount(id) { return data.lossCounts[id] || 0; },
    recordLoss(id) {
      if (typeof id !== 'string' || !ID_RE.test(id)) return 0;
      data.lossCounts[id] = Math.min(99, (data.lossCounts[id] || 0) + 1);
      persist();
      return data.lossCounts[id];
    },
    clearLosses(id) { if (data.lossCounts[id]) { delete data.lossCounts[id]; dirty = true; } },
    battleMemory(id) { return data.battleMemory[id] || null; },
    rememberBattle(id, { opener = null, openerLabel = null, typeUsage = null } = {}) {
      if (typeof id !== 'string' || !ID_RE.test(id)) return;
      if (opener) data.battleMemory[id] = { opener: str(opener, 48), openerLabel: str(openerLabel || opener, 48) };
      if (typeUsage && typeof typeUsage === 'object') {
        for (const [t, n] of Object.entries(typeUsage)) if (/^[A-Z]{2,8}$/.test(t) && Number.isFinite(n) && n > 0) data.typeUsage[t] = (data.typeUsage[t] || 0) + Math.floor(n);
      }
      dirty = true;
    },
    get typeUsage() { return data.typeUsage; },

    // ── Hidden route items ──
    hasFoundItem(id) { return data.foundItems.includes(id); },
    findItem(id, itemId, n = 1) {
      if (typeof id !== 'string' || !ID_RE.test(id) || data.foundItems.includes(id)) return false;
      data.foundItems.push(id);
      if (itemId && itemById.has(itemId)) data.bag[itemId] = Math.max(0, Math.min(MAX_ITEM, (data.bag[itemId] || 0) + Math.floor(n)));
      persist(); emit();
      return true;
    },

    // ── Minigames ──
    minigameRecord(id) { return data.minigames[id] || { plays: 0, wins: 0, best: 0 }; },
    recordMinigame(id, { won = false, score = 0 } = {}) {
      if (typeof id !== 'string' || !ID_RE.test(id)) return null;
      const m = data.minigames[id] || { plays: 0, wins: 0, best: 0 };
      m.plays++; if (won) m.wins++;
      if (Number.isFinite(score) && score > m.best) m.best = Math.floor(score);
      data.minigames[id] = m;
      persist();
      return m;
    },

    /** Live game feats for the Trainer Card. */
    feats() {
      const r = (region) => data.completedRegions.includes(region);
      return [
        { icon: '⭐', name: 'First Sticker', description: 'Collect your first city sticker', unlocked: data.collected.length >= 1 },
        { icon: '🍁', name: 'Canada Complete', description: 'Collect all 7 Canadian stickers', unlocked: r('CANADA') },
        { icon: '🏰', name: 'Europe Complete', description: 'Collect all 13 European stickers', unlocked: r('EUROPE') },
        { icon: '🕌', name: 'Morocco Complete', description: 'Collect both Moroccan stickers', unlocked: r('AFRICA') },
        { icon: '🌿', name: 'Grass Whisperer', description: 'Find 10 tall-grass encounters', unlocked: data.encounters.length >= 10 },
        { icon: '🧭', name: 'Pathfinder', description: 'Discover 20 towns & regions', unlocked: data.discovered.length >= 20 },
        { icon: '🏆', name: 'Full Fridge', description: `Collect all ${stickers.length} stickers`, unlocked: data.collected.length === stickers.length },
        { icon: '📷', name: 'A7III Shutterbug', description: 'Snap all 6 iconic photo spots', unlocked: snappedSet.size >= 6 || questDone('a7iii_roll') },
        { icon: '📜', name: 'Quest Finisher', description: 'Complete 3 overworld side quests', unlocked: data.completedQuests.length >= 3 },
        { icon: '🔺', name: 'Graph Theorist', description: 'Complete Proper Triangulation', unlocked: questDone('proper_triangulation') },
        { icon: '⚔️', name: 'Arc Champion', description: 'Clear all 3 travel arcs and defeat every arc boss', unlocked: data.arcOrder.length >= 3 },
        { icon: '🏅', name: 'Rival Slayer', description: 'Defeat all 6 duelists across the world', unlocked: data.defeatedDuelists.length >= 6 },
        // Hidden until RIVAL FATE's duel so the twist stays a surprise
        ...(data.injuryStage === 'none' ? [] : [
          { icon: '🩹', name: 'Achilles Reborn', description: 'Recover from surgery and rebook the 2027 trip', unlocked: data.injuryStage === 'recovered' && questDone('the_comeback') },
        ]),
      ];
    },
  };
  return api;
}
