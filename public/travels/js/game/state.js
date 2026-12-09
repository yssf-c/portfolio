// ═══════════════════════════════════════════════
// STATE — Save data, XP, levels, sticker progress.
// Pure module: storage is injected, every access
// is wrapped so a throwing localStorage (Safari
// private mode, sandboxed iframes) never breaks
// the game — progress just stays in memory.
// ═══════════════════════════════════════════════

export const STORAGE_KEY = 'travels-overworld-v1';
export const SAVE_VERSION = 1;

export const XP_REWARD = {
  visited: 60,   // gold capsule
  planned: 45,   // cyan 2026 capsule
  region: 150,   // completing Canada / Europe / Morocco
  all: 500,      // Stickerdex Master
  grass: 5,      // tall-grass encounter
  zone: 10,      // discovering a new town / region
};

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

function freshData(spawn) {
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
    settings: { muted: false, autoRun: false },
  };
}

/**
 * @param {object} opts
 * @param {Storage|null} opts.storage
 * @param {Array<{id:string,region:string,status:string}>} opts.stickers
 * @param {{x:number,y:number}} opts.spawn
 * @param {(x:number,y:number)=>boolean} [opts.isWalkable] validates a loaded position
 */
export function createGameState({ storage, stickers, spawn, isWalkable, now = () => Date.now() }) {
  const store = safeStorage(storage);
  const byId = new Map(stickers.map((s) => [s.id, s]));
  let data = freshData(spawn);
  // Cached Set view of data.collected — rebuilt only when the list changes,
  // so the render loop never allocates a Set per frame.
  let collectedSet = new Set();
  const syncCollected = () => { collectedSet = new Set(data.collected); };
  const listeners = new Set();

  const emit = () => listeners.forEach((fn) => fn(api));

  function sanitize(raw) {
    const base = freshData(spawn);
    if (!raw || typeof raw !== 'object') return base;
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
    const p = raw.pos;
    if (p && Number.isInteger(p.x) && Number.isInteger(p.y) && (!isWalkable || isWalkable(p.x, p.y))) {
      out.pos = { x: p.x, y: p.y, dir: ['up', 'down', 'left', 'right'].includes(p.dir) ? p.dir : 'down' };
    }
    return out;
  }

  const regionTotal = (region) => stickers.filter((s) => s.region === region).length;
  const regionHave = (region) => data.collected.filter((id) => byId.get(id)?.region === region).length;

  const api = {
    get data() { return data; },
    get xp() { return data.xp; },
    get level() { return levelForXp(data.xp).level; },
    get levelInfo() { return levelForXp(data.xp); },
    get collectedCount() { return data.collected.length; },
    /** Read-only Set of collected sticker ids (do not mutate). */
    get collectedSet() { return collectedSet; },
    get total() { return stickers.length; },

    load() {
      const raw = store.get(STORAGE_KEY);
      if (!raw) { data = freshData(spawn); syncCollected(); return false; }
      try { data = sanitize(JSON.parse(raw)); } catch { data = freshData(spawn); syncCollected(); return false; }
      syncCollected();
      emit();
      return true;
    },

    save() {
      return store.set(STORAGE_KEY, JSON.stringify(data));
    },

    reset() {
      const settings = { ...data.settings };
      data = freshData(spawn);
      data.settings = settings;
      syncCollected();
      store.remove(STORAGE_KEY);
      api.save();
      emit();
    },

    onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },

    has(id) { return collectedSet.has(id); },

    addXp(amount) {
      const before = levelForXp(data.xp).level;
      data.xp += Math.max(0, Math.floor(amount));
      const after = levelForXp(data.xp).level;
      emit();
      return { leveledUp: after > before, level: after, from: before };
    },

    /**
     * Collect a sticker. Idempotent: a second call grants no XP.
     * Returns { isNew, xp, leveledUp, level, regionCompleted, allComplete }.
     */
    collect(id) {
      const s = byId.get(id);
      if (!s) return { isNew: false, xp: 0, leveledUp: false, level: api.level, regionCompleted: null, allComplete: false, unknown: true };
      if (api.has(id)) return { isNew: false, xp: 0, leveledUp: false, level: api.level, regionCompleted: null, allComplete: false };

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

      data.xp += xp;
      const after = levelForXp(data.xp).level;
      api.save();
      emit();
      return { isNew: true, xp, leveledUp: after > before, level: after, from: before, regionCompleted, allComplete };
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
      emit();
      return true;
    },

    /** Record a tall-grass encounter line. Returns true if it's a new one. */
    encounter(key) {
      if (data.encounters.includes(key)) return false;
      data.encounters.push(key);
      return true;
    },

    setPos(x, y, dir) {
      data.pos = { x, y, dir };
    },

    step() { data.steps++; },

    setIntroSeen() { data.introSeen = true; api.save(); },

    setting(key, value) {
      if (value === undefined) return data.settings[key];
      data.settings[key] = value;
      api.save();
      emit();
      return value;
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
        { icon: '🏆', name: 'Stickerdex Master', description: `Collect all ${stickers.length} stickers`, unlocked: data.collected.length === stickers.length },
      ];
    },
  };
  return api;
}
