// ═══════════════════════════════════════════════
// STORY ENGINE — ordered chapters, steps, flags, region
// gates and the HUD tracker. Pure (no DOM).
//
// Chapters are DATA (data/story/chapters.js). A chapter becomes playable
// when a chapter MODULE is registered for it (js/story/<id>.js, listed in
// js/story/index.js). A module looks like:
//
//   export default {
//     id: 'prologue',
//     steps: [{ id, label, target?: { map?, x, y } | (ctx) => …, done?: (ctx) => bool }],
//     opens?: ['ontario'],              // extra regions (else chapter data)
//     onStart?(ctx), onComplete?(ctx),
//     hooks?: { npc(ctx, npc), building(ctx, b), enterTown(ctx, town),
//               battleWon(ctx, foeId), moment(ctx, id) } // return true = handled
//   };
//
// ctx = { story, state, flag, setFlag, complete(stepId), moment(id), emit(type, payload) }
//
// Modules may also declare (all optional, all evaluated against ctx):
//   actors:   [{ id, map, x, y, dir, look, name, when?(ctx) }]  story people
//             placed on a map while when(ctx) is true (any registered module)
//   triggers: [{ id, map, x0, y0, x1, y1, tiles?(x, y), when?(ctx), once?, run(ctx) }]
//             fired when Youssef lands on a tile inside the rect (active modules);
//             `tiles` narrows the rect to some tiles (Magnetic Hill's gravel)
//   hides(ctx) → ids of world npcs / duelists / travellers to hide right now
//   tracker(ctx) → override the HUD line ({ text, target })
//   areas:    [{ id, map, x0, y0, x1, y1, when?(ctx), atmosphere?, visibility? }]
//             persistent mood over a rect while when(ctx) holds (active
//             modules): an atmosphere preset (or a partial object such as
//             { rain: 0 }, laid over the story's own) and/or a visibility spec
//             (js/game/visibility.js; a function of ctx is allowed). main.js
//             re-applies it on every step, map change, story beat and reload,
//             so fog survives a save and lifts the moment the beat is done.
//   openTiles(ctx)  → [{ map, x, y }]  tiles that are walkable right now even
//             though the map draws them solid (a rock that has swung open)
//   blockTiles(ctx) → [{ map, x, y }]  tiles that are solid right now even
//             though the map is open there (a barrier the story puts down).
//             Both are merged across every registered module and layer
//             (blocks win), and read whenever the map's walker is rebuilt
//             (after every story beat). Not to be confused with `opens`,
//             the regions a chapter opens.
//   onResume(ctx) → a scene to re-run after a reload (a set piece that was
//             in progress: the tide comes back in). Called once at boot.
//   repair(ctx) → mend a save a reload cut off mid-scene (a flag set, the
//             clue / move / sprite change that follows it never written).
//             Every module's runs once at boot, before any onResume.
//
// ctx.ui is the RUNTIME (main.js in the browser, a mock in the Node
// campaign test): async say / ask / fight / minigame / banner / magnet …
// so chapter scripts run unchanged in both.
//
// FRONTIER — once the Prologue module is registered the story is always
// on: when the story reaches a chapter that isn't built yet (Chapter 2
// in Phase 2) the game shows the FRONTIER module (js/story/frontier.js):
// an in-fiction stopping point, the world explorable, no legacy kit and
// the unbuilt chapter's regions still sealed. Registering that chapter's
// module replaces it with no other change.
//
// LEGACY MODE — while the first chapter has no module (Phase 1) the game
// runs the pre-story campaign: the HUD follows the old
// arc tracker, every region is open except those marked
// `legacyOpen: false` (New York), and Youssef holds the LEGACY KIT
// (flash, fly, ferry_pass). Stamps are earned by beating their keeper
// duelists, magnets by collecting their capsule. When a phase registers
// the Prologue module, a fresh save starts the real story instead and the
// seals/grants below take over — no other code changes.
// ═══════════════════════════════════════════════

import { CHAPTERS, MAIN_LINE } from '../../data/story/chapters.js';
import { STAMPS } from '../../data/stamps.js';
import { MAGNET_TABLE } from '../../data/magnets.js';
import { LEGACY_KIT } from './abilities.js';

export const REGION_STATES = ['sealed', 'open', 'cleared', 'mastered'];
// Regions that stay sealed even in legacy mode (content not built yet)
export const LEGACY_SEALED = ['newyork'];

export function createStory({ state, chapters = CHAPTERS, modules = {}, legacyTracker = null, regions = null, frontier = null, layers = [] } = {}) {
  const byId = new Map(chapters.map((c) => [c.id, c]));
  const mainLine = chapters.filter((c) => c.kind !== 'side').map((c) => c.id);
  const listeners = new Set();
  const momentWires = new Map();

  const rec = () => {
    const s = state.story || (state.data.story = { chapter: mainLine[0], done: {}, flags: {}, completed: [] });
    if (!byId.has(s.chapter)) s.chapter = mainLine[0];
    s.done = s.done || {}; s.flags = s.flags || {}; s.completed = s.completed || [];
    return s;
  };
  const emit = (type, payload) => listeners.forEach((fn) => fn(type, payload));
  const moduleFor = (id) => modules[id] || null;
  const isBuilt = (id) => !!moduleFor(id);
  let runtime = null;
  const sideIds = chapters.filter((c) => c.kind === 'side').map((c) => c.id);
  /** Modules whose hooks / triggers / steps are live right now. */
  function activeModules() {
    if (api.legacy) return [];
    const s = rec();
    const out = [];
    const cur = moduleFor(s.chapter) || frontier;
    if (cur) out.push(cur);
    for (const id of sideIds) if (api.sideActive(id)) out.push(moduleFor(id));
    // Always-on layers (the curiosity mysteries) come last: a chapter
    // always gets first claim on an event
    for (const l of layers) out.push(l);
    return out;
  }
  const allModules = () => [...Object.values(modules), ...(frontier ? [frontier] : []), ...layers];
  const inRect = (t, x, y) => x >= t.x0 && x <= t.x1 && y >= t.y0 && y <= t.y1;

  const api = {
    chapters,
    mainLine,
    chapter: (id) => byId.get(id) || null,
    get currentId() { return rec().chapter; },
    get current() { return byId.get(rec().chapter); },
    isBuilt,
    /** Legacy mode: the story itself isn't built yet (no Prologue module). */
    get legacy() { return !isBuilt(mainLine[0]); },
    /** Frontier: the story has reached a chapter that isn't built yet. */
    get frontier() { return !api.legacy && !isBuilt(rec().chapter); },
    /** A side quest is available (its `after` chapter is done) and not finished. */
    sideActive(id) {
      const ch = byId.get(id);
      if (!ch || ch.kind !== 'side' || !isBuilt(id) || api.legacy) return false;
      const s = rec();
      return !s.completed.includes(id) && (!ch.after || s.completed.includes(ch.after));
    },
    /** The runtime chapter scripts talk through (ctx.ui). */
    setRuntime(rt) { runtime = rt; },
    get runtime() { return runtime; },
    /** Start the story on a fresh save: runs the first chapter's onStart once. */
    begin() {
      if (api.legacy || rec().flags['story:begun']) return null;
      rec().flags['story:begun'] = true;
      state.touch?.({ now: true });
      return (moduleFor(rec().chapter) || frontier)?.onStart?.(ctx()) || null;
    },
    isComplete: (id) => rec().completed.includes(id),
    onEvent(fn) { listeners.add(fn); return () => listeners.delete(fn); },

    // ── flags ──
    flag: (k) => rec().flags[k],
    setFlag(k, v = true) { rec().flags[k] = v; state.touch?.(); emit('flag', { k, v }); },

    // ── steps ──
    steps(id = rec().chapter) { return moduleFor(id)?.steps || []; },
    stepsDone(id = rec().chapter) { return [...(rec().done[id] || [])]; },
    isStepDone(stepId, id = rec().chapter) { return !!rec().done[id]?.includes(stepId); },
    currentStep(id = rec().chapter) {
      return api.steps(id).find((s) => !api.isStepDone(s.id, id)) || null;
    },
    /** Mark a step done. Completing the last step completes the chapter. */
    completeStep(stepId, id = rec().chapter) {
      const steps = api.steps(id);
      if (!steps.some((s) => s.id === stepId) || api.isStepDone(stepId, id)) return { done: false };
      const s = rec();
      (s.done[id] = s.done[id] || []).push(stepId);
      state.touch?.({ now: true });
      emit('step', { chapter: id, step: stepId });
      if (steps.every((st) => api.isStepDone(st.id, id))) return { done: true, ...api.completeChapter(id) };
      return { done: true, chapterDone: false };
    },
    /** Check every step's done(ctx) predicate (cheap; call after events). */
    poll() {
      if (api.legacy) return null;
      let out = null;
      const ids = [rec().chapter, ...sideIds.filter((id) => api.sideActive(id))];
      for (const id of ids) {
        for (const st of api.steps(id)) {
          if (!api.isStepDone(st.id, id) && typeof st.done === 'function' && st.done(ctx())) out = api.completeStep(st.id, id) || out;
        }
      }
      return out;
    },
    completeChapter(id = rec().chapter) {
      const s = rec();
      if (!s.completed.includes(id)) s.completed.push(id);
      const ch = byId.get(id);
      moduleFor(id)?.onComplete?.(ctx());
      for (const a of ch?.grants || []) state.grantAbility?.(a);
      let next = null;
      let started = null;
      if (s.chapter === id) {
        const k = mainLine.indexOf(id);
        next = k >= 0 && k + 1 < mainLine.length ? mainLine[k + 1] : null;
        if (next) { s.chapter = next; started = (moduleFor(next) || frontier)?.onStart?.(ctx()) || null; }
      }
      state.touch?.({ now: true });
      emit('chapter', { completed: id, next });
      return { chapterDone: true, completed: id, next, banner: next ? byId.get(next)?.banner : null, started };
    },
    /** Jump the story to a chapter (warps): earlier main-line chapters count as complete. */
    jumpTo(id) {
      if (!byId.has(id)) return false;
      const s = rec();
      const k = mainLine.indexOf(id);
      s.completed = k >= 0 ? mainLine.slice(0, k) : [...s.completed];
      s.chapter = byId.get(id).kind === 'side' ? s.chapter : id;
      state.touch?.();
      return true;
    },

    // ── regions ──
    /** 'sealed' | 'open' | 'cleared' | 'mastered' */
    regionState(regionId) {
      const s = rec();
      if (s.flags[`mastered:${regionId}`]) return 'mastered';
      const owners = chapters.filter((c) => c.region === regionId && c.kind !== 'side');
      if (owners.length && owners.every((c) => s.completed.includes(c.id))) return 'cleared';
      if (api.legacy) return LEGACY_SEALED.includes(regionId) && !api.opened().has(regionId) ? 'sealed' : 'open';
      if (s.flags[`open:${regionId}`]) return 'open';
      return api.opened().has(regionId) ? 'open' : 'sealed';
    },
    /** Regions opened by completed chapters and the current one. */
    opened() {
      const s = rec();
      const out = new Set();
      // an unbuilt chapter (the frontier) opens nothing until its module lands
      for (const id of [...s.completed, ...(isBuilt(s.chapter) ? [s.chapter] : [])]) {
        const ch = byId.get(id);
        for (const r of moduleFor(id)?.opens || ch?.opens || []) out.add(r);
      }
      return out;
    },
    canEnter: (regionId) => api.regionState(regionId) !== 'sealed',
    regionStates() {
      return Object.fromEntries((regions || []).map((r) => [r, api.regionState(r)]));
    },

    // ── abilities: stored grants + completed-chapter grants + stamps + legacy kit ──
    hasAbility(id) {
      if (state.data?.abilities?.includes(id)) return true;
      const s = rec();
      for (const cid of s.completed) if (byId.get(cid)?.grants?.includes(id)) return true;
      for (const st of STAMPS) if (st.ability === id && state.hasStamp?.(st.id)) return true;
      return api.legacy && LEGACY_KIT.includes(id);
    },

    // ── moments → magnets ──
    /** A chapter wires a moment id to its own handler (optional). */
    wireMoment(id, fn) { momentWires.set(id, fn); },
    /** Fire a story moment. Returns the magnet it earns (data/magnets.js), if any. */
    moment(id, payload) {
      const s = rec();
      const first = !s.flags[`moment:${id}`];
      s.flags[`moment:${id}`] = true;
      state.touch?.();
      momentWires.get(id)?.(payload, ctx());
      moduleFor(s.chapter)?.hooks?.moment?.(ctx(), id, payload);
      emit('moment', { id, first });
      const m = MAGNET_TABLE.find((x) => x.moment === id) || null;
      return first ? m : null;
    },

    // ── hooks ──
    /** Offer an event to the current chapter module. true = it handled it. */
    // Each active module (current chapter or the frontier, then live side
    // quests) may claim it. Returns the handler's result: a Promise when the
    // handler runs a script (main.js awaits it), else true / false.
    dispatch(event, ...args) {
      for (const m of activeModules()) {
        const h = m?.hooks?.[event];
        if (!h) continue;
        const r = h(ctx(), ...args);
        if (r) return r;
      }
      return false;
    },

    // ── story actors, triggers and hidden world entities ──
    /** Story people standing on `mapId` right now. */
    actors(mapId) {
      if (api.legacy) return [];
      const c = ctx();
      const out = [];
      for (const m of allModules()) for (const a of m.actors || []) {
        if (a.map === mapId && (!a.when || a.when(c))) out.push(a);
      }
      return out;
    },
    /** The first live trigger covering (x, y) on `mapId`, or null. */
    triggerAt(mapId, x, y) {
      if (api.legacy) return null;
      const c = ctx();
      const s = rec();
      for (const m of activeModules()) for (const t of m.triggers || []) {
        if (t.map !== mapId || !inRect(t, x, y)) continue;
        if (t.tiles && !t.tiles(x, y)) continue;
        if (t.once && s.flags[`trigger:${t.id}`]) continue;
        if (t.when && !t.when(c)) continue;
        return { ...t, run: () => { if (t.once) api.setFlag(`trigger:${t.id}`); return t.run(ctx()); } };
      }
      return null;
    },
    /** An inspectable story spot on the tile (x, y) of `mapId` (no entity
     *  needed: a mark on a wall, a clock, a lamp), or null.
     *  Module shape: spots:[{ id, map, x, y, when?(ctx), run(ctx) }] */
    spotAt(mapId, x, y) {
      if (api.legacy) return null;
      const c = ctx();
      for (const m of activeModules()) for (const sp of m.spots || []) {
        if (sp.map !== mapId || sp.x !== x || sp.y !== y) continue;
        if (sp.when && !sp.when(c)) continue;
        return { ...sp, run: () => sp.run(ctx()) };
      }
      return null;
    },
    /** Small world marks to draw on `mapId` right now (curiosity decals).
     *  Module shape: decals:[{ id, map, x, y, kind, when?(ctx), ...extra }] */
    decals(mapId) {
      if (api.legacy) return [];
      const c = ctx();
      const out = [];
      for (const m of allModules()) for (const d of m.decals || []) {
        if (d.map === mapId && (!d.when || d.when(c))) out.push(d);
      }
      return out;
    },
    /** The first live story area covering (x, y) on `mapId`, or null. */
    areaAt(mapId, x, y) {
      if (api.legacy) return null;
      const c = ctx();
      for (const m of activeModules()) for (const a of m.areas || []) {
        if (a.map !== mapId || !inRect(a, x, y)) continue;
        if (a.when && !a.when(c)) continue;
        const vis = typeof a.visibility === 'function' ? a.visibility(c) : a.visibility || null;
        return { id: a.id, atmosphere: a.atmosphere, visibility: vis };
      }
      return null;
    },
    /** After a reload: let the active modules pick a set piece back up. → Promise | null */
    // savedAt: where the save put Youssef ({ map, x, y }), taken before the
    // engine started; the world runs a beat before this, so a step can already
    // have moved him off a ride's exact landing tile. onResume reads it as c.savedAt.
    resume({ savedAt = null } = {}) {
      if (api.legacy || !rec().flags['story:begun']) return null;
      resumeAt = savedAt;
      try {
        // first, every module mends a save cut off mid-scene (a flag set, its
        // follow-up never written), so the set piece below sees a whole save
        for (const m of allModules()) m?.repair?.(ctx());
        for (const m of activeModules()) {
          const r = m?.onResume?.(ctx());
          if (r) return r;
        }
        return null;
      } finally { resumeAt = null; }
    },
    /** createWalker() options for a map: abilities, seals, actors, hidden entities. */
    walkerOptions(map) {
      const w = map.w;
      const solidTiles = new Set(api.actors(map.id).map((a) => a.y * w + a.x));
      for (const t of api.tilesFor('blockTiles', map.id)) solidTiles.add(t.y * w + t.x);
      const openTiles = new Set();
      for (const t of api.tilesFor('openTiles', map.id)) openTiles.add(t.y * w + t.x);
      const hid = api.hidden();
      const hiddenTiles = new Set();
      if (hid.size) for (const list of [map.npcs, map.duelists, map.travellers]) for (const e of list || []) if (hid.has(e.id)) hiddenTiles.add(e.y * w + e.x);
      return {
        // a dream (Chapter 6) borrows a region's look, never its story seal
        has: api.hasAbility, canEnter: map.dream ? () => true : api.canEnter,
        extraSolid: solidTiles.size ? (x, y) => solidTiles.has(y * w + x) : null,
        ignore: hiddenTiles.size ? (x, y) => hiddenTiles.has(y * w + x) : null,
        open: openTiles.size ? (x, y) => openTiles.has(y * w + x) : null,
      };
    },
    /** Story tiles on `mapId` from every module's openTiles(ctx) / blockTiles(ctx). */
    tilesFor(kind, mapId) {
      if (api.legacy) return [];
      const c = ctx();
      const out = [];
      for (const m of allModules()) {
        const list = typeof m[kind] === 'function' ? m[kind](c) : null;
        if (list) for (const t of list) if (t && t.map === mapId && Number.isInteger(t.x) && Number.isInteger(t.y)) out.push(t);
      }
      return out;
    },
    /** Ids of world npcs / duelists / travellers the story hides right now. */
    hidden() {
      const out = new Set();
      if (api.legacy) return out;
      const c = ctx();
      for (const m of allModules()) for (const id of m.hides?.(c) || []) out.add(id);
      return out;
    },

    // ── HUD ──
    /** { kind, title, text, target, chapter } — what the HUD tracker shows. */
    tracker() {
      if (api.legacy) {
        const t = legacyTracker?.() || null;
        return t ? { kind: 'legacy', chapter: null, ...t } : null;
      }
      const c = ctx();
      // a live side quest the player is in the middle of takes the HUD
      for (const id of sideIds) {
        const m = moduleFor(id);
        if (!api.sideActive(id) || !m.focus?.(c)) continue;
        const st = api.currentStep(id);
        if (!st) continue;
        const ch = byId.get(id);
        const target = typeof st.target === 'function' ? st.target(c) : st.target || null;
        return { kind: 'side', chapter: id, title: ch.hud || ch.banner?.name || ch.title, text: typeof st.label === 'function' ? st.label(c) : st.label, target };
      }
      const ch = api.current;
      if (api.frontier) {
        const t = frontier?.tracker?.(c) || {};
        return { kind: 'frontier', chapter: ch.id, title: t.title || ch.hud || ch.banner?.name || ch.title, text: t.text || '', target: t.target || null };
      }
      const over = moduleFor(ch.id)?.tracker?.(c);
      const st = api.currentStep();
      if (!st) return { kind: 'chapter', chapter: ch.id, title: ch.hud || ch.banner?.name || ch.title, text: over?.text || '', target: over?.target || null };
      const target = typeof st.target === 'function' ? st.target(c) : st.target || null;
      const text = typeof st.label === 'function' ? st.label(c) : st.label;
      return { kind: 'chapter', chapter: ch.id, title: ch.hud || ch.banner?.name || ch.title, text: over?.text || text, target: over?.target || target };
    },
    banner: (id = rec().chapter) => byId.get(id)?.banner || null,
    /** Chapter list for menus: { id, title, num, kind, built, state: done|current|locked } */
    outline() {
      const s = rec();
      return chapters.map((c) => ({
        id: c.id, title: c.title, num: c.num, kind: c.kind, built: isBuilt(c.id), banner: c.banner, optional: !!c.optional,
        state: s.completed.includes(c.id) ? 'done' : c.id === s.chapter ? 'current' : 'locked',
      }));
    },
  };

  let resumeAt = null; // resume(): the saved position, for onResume (c.savedAt)
  function ctx() {
    return {
      story: api, state, ui: runtime,
      savedAt: resumeAt,
      flag: api.flag, setFlag: api.setFlag,
      /** Mark a step done in the current chapter (or `chapterId`). */
      complete: (stepId, chapterId) => api.completeStep(stepId, chapterId),
      done: (stepId, chapterId) => api.isStepDone(stepId, chapterId),
      moment: api.moment,
      emit,
    };
  }
  return api;
}

export { CHAPTERS, MAIN_LINE };
