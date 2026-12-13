// ═══════════════════════════════════════════════
// SEQUENCER — plays arranged cues on the synth with a lookahead scheduler.
// One audio clock: positions are counted in eighths from a run's origin and
// mapped to context time through the cue's tempo (and swing) on every
// event, so loops return exactly and swing never accumulates error.
//
// A run is one cue playing on its own routing (synth.createRun). Runs loop
// their form (alternate passes thin the first eight bars), switch variant
// or jump to a section at the next bar line, chain to a following cue when
// a one-shot ends, and retire all their notes and sends together.
// ═══════════════════════════════════════════════

import { CUES } from '../../../data/music/index.js';
import { TRIM_DB } from '../../../data/music/levels.js';
import { arrange, resolveSpec, eighthSeconds, swingTime, eighthsPerBar } from './score.js';
import { playNote, createRun } from './synth.js';

const cache = new Map();
/** The arrangement for a cue (+ variant), built once. */
export function arrangement(id, variant = null) {
  const key = `${id}|${variant || ''}`;
  if (cache.has(key)) return cache.get(key);
  const cue = CUES[id];
  if (!cue || cue.silence) return null;
  const spec = resolveSpec(cue, variant);
  const a = arrange(spec);
  a.es = eighthSeconds(a.meter, a.tempo);
  a.then = spec.then || null;
  a.startAt = spec.startAt || null;
  a.stab = spec.stab || null;
  a.jingle = !!spec.jingle;
  cache.set(key, a);
  return a;
}
export const hasCue = (id, variant = null) => !!CUES[id] && (!variant || !!CUES[id].variants?.[variant]);

const firstAt = (pass, pos) => {
  let lo = 0, hi = pass.length;
  while (lo < hi) { const m = (lo + hi) >> 1; if (pass[m].at < pos) lo = m + 1; else hi = m; }
  return lo;
};
const sectionBar = (a, letter) => {
  const s = a.sections.find((x) => x.letter === letter);
  return s ? s.bar : 0;
};

/**
 * Create a player on a context.
 * @param {BaseAudioContext} ctx
 * @param {AudioNode} dest where runs go (the music duck gain)
 * @param {{ budget?: number }} opts budget = sounding notes allowed (12 desktop, 8 phone)
 */
export function createPlayer(ctx, dest, { budget = 12, parts = null } = {}) {
  const runs = new Set();
  let active = []; // { end, prio } of sounding notes, for the budget

  function timeOf(r, abs) { return r.t0 + swingTime(abs, r.a.swing) * r.a.es; }

  /**
   * Start a cue. `at` = context time its first (or `fromBar`) downbeat lands.
   * Returns the run (or null for an unknown / silent cue).
   */
  function start(id, { variant = null, at = ctx.currentTime + 0.05, fromBar = null, fade = 0, curve = 'linear', level = 1, then = undefined, dry = undefined } = {}) {
    const a = arrangement(id, variant);
    if (!a) return null;
    level *= Math.pow(10, (TRIM_DB[id] || 0) / 20); // measured loudness trim
    const bar0 = fromBar != null ? fromBar % a.bars : a.startAt ? sectionBar(a, a.startAt) : 0;
    const pos = bar0 * a.barLen;
    const synth = createRun(ctx, dest, { echoSec: a.echo ? a.echo.eighths * a.es : 0, dream: a.dream, dry: dry ?? a.dry });
    const r = {
      id, variant, a, synth, level,
      t0: 0, base: -pos, loopIdx: 0, pass: a.passes[0], idx: firstAt(a.passes[0], pos),
      done: false, endTime: Infinity, pending: null, then: then === undefined ? a.then : then,
    };
    // abs eighths count from the start position: abs 0 = loop position `pos`, at time `at`
    r.t0 = at;
    r.swingOffset = pos; // the swing phase follows the bar position
    if (fade > 0) { synth.out.gain.setValueAtTime(0, ctx.currentTime); synth.fade(level, fade, at, curve === 'equal' ? 'in' : 'linear'); } else { synth.out.gain.setValueAtTime(level, Math.max(ctx.currentTime, at - 0.005)); }
    runs.add(r);
    return r;
  }

  /** Context time of a run's abs-eighth `x` (x counts from the run's start position). */
  function tOf(r, x) {
    const off = r.swingOffset;
    return r.t0 + (swingTime(x + off, r.a.swing) - swingTime(off, r.a.swing)) * r.a.es;
  }

  /** The current loop position (eighths) of a run at context time `now`. */
  function position(r, now = ctx.currentTime) {
    const x = Math.max(0, (now - r.t0) / r.a.es); // straight approximation is fine for bar maths
    const abs = Math.floor(x);
    return { abs, pos: ((abs - r.base) % r.a.loopLen + r.a.loopLen) % r.a.loopLen };
  }
  /** abs eighth and time of the next bar line (or beat) after `now`. */
  function nextLine(r, now = ctx.currentTime, unit = 'bar') {
    const { a } = r;
    const step = unit === 'beat' ? (a.meter === '6/8' ? 3 : 2) : a.barLen;
    const x = (now - r.t0) / a.es;
    let abs = Math.ceil(x + 0.02);
    // align to the grid in loop coordinates
    const rel = ((abs - r.base) % step + step) % step;
    if (rel) abs += step - rel;
    return { abs, time: tOf(r, abs) };
  }

  /** Switch a run's variant (same form) at the next bar, keeping its place. */
  function setVariant(r, variant) {
    if (!r || r.variant === variant) return;
    const a2 = arrangement(r.id, variant);
    if (!a2) return;
    r.pending = { kind: 'variant', variant, a: a2, abs: nextLine(r).abs };
  }
  /** Jump to the first block with this letter at the next bar line. */
  function jump(r, letter) {
    if (!r) return;
    r.pending = { kind: 'jump', letter, abs: nextLine(r).abs };
  }

  function applyPending(r) {
    const p = r.pending;
    const abs = p.abs;
    r.pending = null;
    const posNow = ((abs - r.base) % r.a.loopLen + r.a.loopLen) % r.a.loopLen;
    if (p.kind === 'variant') {
      r.a = p.a;
      r.variant = p.variant;
      r.pass = r.a.passes[r.loopIdx % 2];
      r.idx = firstAt(r.pass, posNow);
    } else if (p.kind === 'jump') {
      const target = sectionBar(r.a, p.letter) * r.a.barLen;
      r.base = abs - target;
      r.idx = firstAt(r.pass, target);
    }
  }

  function retire(r, fade = 0.04, at = ctx.currentTime) {
    if (!runs.has(r)) return;
    runs.delete(r);
    r.done = true;
    r.synth.fade(0, fade, at, fade > 0.2 ? 'out' : 'linear');
    const ms = Math.max(0, (at - ctx.currentTime + fade) * 1000) + 20;
    if (typeof setTimeout === 'function' && ctx.constructor?.name !== 'OfflineAudioContext') setTimeout(() => r.synth.retire(), ms);
  }

  /**
   * Schedule everything due before `horizon`. Stale events (backlog after a
   * stall) are dropped, never played late. Returns runs that just ended.
   */
  function schedule(now, horizon, { stale = 0.03 } = {}) {
    const ended = [];
    for (const r of runs) {
      let guard = 0;
      while (guard++ < 4000) {
        if (r.idx >= r.pass.length) {
          if (!r.a.loop) {
            const endAbs = r.a.loopLen + r.base;
            r.endTime = tOf(r, endAbs);
            if (r.endTime <= horizon) { ended.push(r); }
            break;
          }
          r.base += r.a.loopLen;
          r.loopIdx++;
          r.pass = r.a.passes[r.loopIdx % 2];
          r.idx = 0;
          continue;
        }
        const e = r.pass[r.idx];
        const abs = r.base + e.at;
        if (parts && !parts.includes(e.part)) { r.idx++; continue; }
        if (r.pending && abs >= r.pending.abs) {
          // a variant switch or a jump lands on its bar line
          applyPending(r);
          continue;
        }
        const t = tOf(r, abs);
        if (t > horizon) break;
        r.idx++;
        if (t < now - stale) continue; // backlog: discard
        const dur = Math.max(0.02, tOf(r, abs + e.dur) - t);
        // the voice budget: shed doubles and extra chord tones first, keep tune / bass / defining third
        active = active.filter((n) => n.end > t);
        if (active.length >= budget && e.prio >= 3) continue;
        if (active.length >= budget + 4 && e.prio >= 2) continue;
        let out;
        try {
          const part = e.part === 'lead' && e.voice === 1 ? 'answer' : e.part;
          out = r.synth.bus(part, !!e.echo);
          const end = playNote(ctx, out, e, t, dur);
          active.push({ end: Math.min(end, t + dur + 0.4), prio: e.prio });
        } catch { /* a node failed: skip the note, never the game */ }
      }
    }
    return ended;
  }

  return {
    runs, start, retire, schedule, setVariant, jump, position, nextLine, tOf,
    get voices() { return active.length; },
    set budget(n) { budget = n; },
    stopAll(fade = 0.04) { for (const r of [...runs]) retire(r, fade); },
  };
}

/**
 * Render a cue on an OfflineAudioContext the way it plays live: the
 * context suspends every half second and the scheduler fills the next
 * window, so only a few hundred nodes ever exist at once.
 * Call before ctx.startRendering(); returns the rendered length in seconds.
 */
export function renderOffline(ctx, dest, id, { variant = null, passes = 1, at = 0.05, budget = 12, parts = null } = {}) {
  const p = createPlayer(ctx, dest, { budget, parts });
  const r = p.start(id, { variant, at });
  if (!r) return 0;
  const len = r.a.loop ? r.a.seconds * passes : r.a.seconds;
  const total = ctx.length / ctx.sampleRate;
  const step = 0.5;
  const fill = (t) => {
    p.schedule(t, Math.min(at + len - 1e-6, t + step + 0.15), { stale: 1 });
    if (r.a.stab && !r.stabbed && t + step + 0.15 >= at + r.a.seconds) {
      // 28's preface resolves on one Em stab on the following quarter
      r.stabbed = true;
      const ts = at + r.a.seconds;
      for (const m of [52, 55, 59, 64]) playNote(ctx, r.synth.bus('chord'), { part: 'chord', inst: r.a.stab.inst, midi: m, vel: 0.35 }, ts, r.a.stab.seconds * 0.9);
    }
  };
  fill(0);
  for (let t = step; t < Math.min(total, at + len + 0.5); t += step) {
    ctx.suspend(t).then(() => { fill(t); ctx.resume(); });
  }
  return at + len;
}
export { eighthsPerBar };
