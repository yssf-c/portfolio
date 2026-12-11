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
// LEGACY MODE — while the current chapter has no module (all of them in
// Phase 1) the game runs the pre-story campaign: the HUD follows the old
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

export function createStory({ state, chapters = CHAPTERS, modules = {}, legacyTracker = null, regions = null } = {}) {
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

  const api = {
    chapters,
    mainLine,
    chapter: (id) => byId.get(id) || null,
    get currentId() { return rec().chapter; },
    get current() { return byId.get(rec().chapter); },
    isBuilt,
    /** Legacy mode: the current chapter has no module yet. */
    get legacy() { return !isBuilt(rec().chapter); },
    isComplete: (id) => rec().completed.includes(id),
    onEvent(fn) { listeners.add(fn); return () => listeners.delete(fn); },

    // ── flags ──
    flag: (k) => rec().flags[k],
    setFlag(k, v = true) { rec().flags[k] = v; state.touch?.(); emit('flag', { k, v }); },

    // ── steps ──
    steps(id = rec().chapter) { return moduleFor(id)?.steps || []; },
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
      for (const st of api.steps()) {
        if (!api.isStepDone(st.id) && typeof st.done === 'function' && st.done(ctx())) return api.completeStep(st.id);
      }
      return null;
    },
    completeChapter(id = rec().chapter) {
      const s = rec();
      if (!s.completed.includes(id)) s.completed.push(id);
      const ch = byId.get(id);
      moduleFor(id)?.onComplete?.(ctx());
      for (const a of ch?.grants || []) state.grantAbility?.(a);
      let next = null;
      if (s.chapter === id) {
        const k = mainLine.indexOf(id);
        next = k >= 0 && k + 1 < mainLine.length ? mainLine[k + 1] : null;
        if (next) { s.chapter = next; moduleFor(next)?.onStart?.(ctx()); }
      }
      state.touch?.({ now: true });
      emit('chapter', { completed: id, next });
      return { chapterDone: true, completed: id, next, banner: next ? byId.get(next)?.banner : null };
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
      return api.opened().has(regionId) ? 'open' : 'sealed';
    },
    /** Regions opened by completed chapters and the current one. */
    opened() {
      const s = rec();
      const out = new Set();
      for (const id of [...s.completed, s.chapter]) {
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
    dispatch(event, ...args) {
      if (api.legacy) return false;
      const h = moduleFor(rec().chapter)?.hooks?.[event];
      return h ? !!h(ctx(), ...args) : false;
    },

    // ── HUD ──
    /** { kind, title, text, target, chapter } — what the HUD tracker shows. */
    tracker() {
      if (api.legacy) {
        const t = legacyTracker?.() || null;
        return t ? { kind: 'legacy', chapter: null, ...t } : null;
      }
      const ch = api.current;
      const st = api.currentStep();
      if (!st) return { kind: 'chapter', chapter: ch.id, title: ch.banner?.name || ch.title, text: '', target: null };
      const target = typeof st.target === 'function' ? st.target(ctx()) : st.target || null;
      return { kind: 'chapter', chapter: ch.id, title: ch.banner?.name || ch.title, text: st.label, target };
    },
    banner: (id = rec().chapter) => byId.get(id)?.banner || null,
    /** Chapter list for menus: { id, title, num, kind, built, state: done|current|locked } */
    outline() {
      const s = rec();
      return chapters.map((c) => ({
        id: c.id, title: c.title, num: c.num, kind: c.kind, built: isBuilt(c.id), banner: c.banner,
        state: s.completed.includes(c.id) ? 'done' : c.id === s.chapter ? 'current' : 'locked',
      }));
    },
  };

  function ctx() {
    return {
      story: api, state,
      flag: api.flag, setFlag: api.setFlag,
      complete: (stepId) => api.completeStep(stepId),
      moment: api.moment,
      emit,
    };
  }
  return api;
}

export { CHAPTERS, MAIN_LINE };
