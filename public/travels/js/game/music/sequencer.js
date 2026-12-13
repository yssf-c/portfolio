// ═══════════════════════════════════════════════
// SEQUENCER — plays arranged cues on the synth with a lookahead scheduler.
// One audio clock: positions are counted in eighths from a run's origin and
// mapped to context time through the cue's tempo (and swing) on every
// event, so loops return exactly and swing never accumulates error.
//
// A run is one cue playing on its own routing (synth.createRun). Runs loop
// their form (alternate passes thin the first eight bars), take one
// combined command (variant and/or section) on a bar line nobody has
// scheduled yet, chain to a following cue when a one-shot ends, and stay
// tracked through their whole life — live, outgoing to a boundary, tail —
// so a later silence still reaches them.
//
// One voice allocator is shared by every player on a context (the score,
// its fades, the Lantern stab and the jingles): note envelopes count until
// their release is silent, and the budget (8 phone / 12 desktop) is a
// bound. The tune, the bass, the defining third and gameplay feedback are
// reserved; doubles go first, then the room under pressure, then extra
// chord tones; an expendable note can be trimmed in 5 ms to make room for a
// reserved attack.
// ═══════════════════════════════════════════════

import { CUES } from '../../../data/music/index.js';
import { TRIM_DB } from '../../../data/music/levels.js';
import { arrange, resolveSpec, eighthSeconds, swingTime, eighthsPerBar } from './score.js';
import { playNote, createRun, RANGES } from './synth.js';

const cache = new Map();
/** The arrangement for a cue (+ variant), built once. */
export function arrangement(id, variant = null) {
  const key = `${id}|${variant || ''}`;
  if (cache.has(key)) return cache.get(key);
  const cue = CUES[id];
  if (!cue || cue.silence) return null;
  if (variant && !cue.variants?.[variant]) return null;
  const spec = resolveSpec(cue, variant);
  const a = arrange(spec);
  a.es = eighthSeconds(a.meter, a.tempo);
  a.then = spec.then || null;
  a.startAt = spec.startAt || null;
  a.stab = spec.stab || null;
  a.jingle = !!spec.jingle;
  a.hardLimit = spec.hardLimit || 0; // seconds including tails (20 · 21)
  a.key = cueKeySet(a);
  cache.set(key, a);
  return a;
}
export const hasCue = (id, variant = null) => !!CUES[id] && !CUES[id].silence && (!variant || !!CUES[id].variants?.[variant]);

/** The pitch-class collection a cue lives in (tune and chords), for key-clash checks. */
function cueKeySet(a) {
  const pcs = new Map();
  for (const e of a.passes[0]) if (e.part !== 'drum' && e.midi != null) pcs.set(e.midi % 12, (pcs.get(e.midi % 12) || 0) + (e.written || e.dur));
  return pcs;
}
// The director's named clashes, whatever the counting says
const CLASH = [['04', '05'], ['22', '08']];
/**
 * Two cues can cross-fade (compatible) unless their collections put two or
 * more pitch classes a semitone against each other (D major ↔ D minor),
 * or the music direction names the pair.
 */
export function keysClash(idA, varA, idB, varB) {
  if (!idA || !idB) return false;
  if (CLASH.some(([x, y]) => (x === idA && y === idB) || (x === idB && y === idA))) return true;
  const a = arrangement(idA, varA), b = arrangement(idB, varB);
  if (!a || !b) return false;
  const A = a.key, B = b.key;
  let n = 0;
  for (const pa of A.keys()) {
    if (B.has(pa)) continue;
    if (B.has((pa + 1) % 12) && !A.has((pa + 1) % 12)) n++;
    else if (B.has((pa + 11) % 12) && !A.has((pa + 11) % 12)) n++;
  }
  return n >= 2;
}

const firstAt = (pass, pos) => {
  let lo = 0, hi = pass.length;
  while (lo < hi) { const m = (lo + hi) >> 1; if (pass[m].at < pos) lo = m + 1; else hi = m; }
  return lo;
};
const sectionBar = (a, letter) => {
  const s = a.sections.find((x) => x.letter === letter);
  return s ? s.bar : null;
};

/**
 * One voice budget for every sounding note on a context. A note counts from
 * its attack until its release is silent.
 */
export function createAllocator(budget = 12) {
  let notes = []; // { start, end, prio, kill, run }
  let peak = 0;
  const overlapAt = (x) => notes.reduce((n, k) => n + (k.start <= x + 1e-6 && k.end > x + 1e-6 ? 1 : 0), 0);
  /** The worst concurrency a note over [t, end) would see. */
  const worst = (t, end) => {
    let w = overlapAt(t);
    for (const k of notes) if (k.start > t && k.start < end) w = Math.max(w, overlapAt(k.start));
    return w;
  };
  return {
    get budget() { return budget; },
    set budget(n) { budget = n; },
    get peak() { return peak; },
    resetPeak() { peak = 0; },
    /** Sounding notes at context time t (expired ones purged). */
    count(t) { notes = notes.filter((k) => k.end > t - 0.5); return overlapAt(t); },
    /**
     * May a note (prio, [t, end)) sound? Reserved notes (prio ≤ 1) trim
     * expendable ones (prio ≥ 2, outgoing runs first) with a 5 ms ramp.
     * Returns 'ok' | 'pressure' (admit, but shed the room) | false.
     */
    admit(prio, t, end, now = t) {
      notes = notes.filter((k) => k.end > now - 0.05);
      let w = worst(t, end);
      if (w + 1 <= budget) return w + 2 > budget ? 'pressure' : 'ok';
      if (prio >= 3) return false; // extra chord tones and doubles wait
      // trim: outgoing runs first, then the most expendable, then the earliest to end
      const can = notes.filter((k) => k.prio >= (prio <= 1 ? 2 : 4) && k.end > t && k.start <= t + 1e-6 && k.kill)
        .sort((x, y) => (y.run?.outgoing ? 1 : 0) - (x.run?.outgoing ? 1 : 0) || y.prio - x.prio || x.end - y.end);
      for (const k of can) {
        if (w + 1 <= budget) break;
        try { k.kill(Math.max(now, t - 0.005)); } catch { /* gone */ }
        k.end = Math.max(now, t - 0.005) + 0.005;
        w = worst(t, end);
      }
      if (w + 1 <= budget) return 'pressure';
      return prio <= 1 ? 'pressure' : false; // the tune is never dropped
    },
    add(n) { notes.push(n); peak = Math.max(peak, overlapAt(n.start)); },
    /** Notes of a run starting at or after `t` never sound (a cancelled future). */
    cancelFrom(run, t) {
      for (const k of notes) if (k.run === run && k.start >= t - 1e-6) { try { k.mute(); } catch { /* gone */ } k.end = k.start; }
    },
    forget(run) { notes = notes.filter((k) => k.run !== run); },
    get notes() { return notes; },
  };
}

/**
 * Create a player on a context.
 * @param {BaseAudioContext} ctx
 * @param {AudioNode} dest where runs go (the music duck gain)
 * @param {{ budget?: number, parts?: string[]|null, alloc?: object, reserved?: boolean }} opts
 *   alloc = a shared allocator (createAllocator); reserved = every note of this player is reserved (jingles)
 */
export function createPlayer(ctx, dest, { budget = 12, parts = null, alloc = null, reserved = false } = {}) {
  const runs = new Set();
  const allocator = alloc || createAllocator(budget);

  /** Context time of a run's abs-eighth `x` (x counts from the run's start position). */
  function tOf(r, x) {
    const off = r.swingOffset;
    return r.t0 + (swingTime(x + off, r.a.swing) - swingTime(off, r.a.swing)) * r.a.es;
  }

  /**
   * Start a cue. `at` = context time its first (or `fromBar`) downbeat lands.
   * Returns the run (or null for an unknown / silent cue).
   * entrance: { lead: secs, backing: secs } — the tune enters at once (5 ms), the backing rises.
   */
  function start(id, { variant = null, at = ctx.currentTime + 0.05, fromBar = null, fade = 0, curve = 'linear', level = 1, then = undefined, dry = undefined, loopIdx = 0, entrance = null, extra = null, preroll = 0 } = {}) {
    const a = arrangement(id, variant);
    if (!a) return null;
    level *= Math.pow(10, (TRIM_DB[id] || 0) / 20); // measured loudness trim
    let bar0 = fromBar != null ? fromBar : a.startAt ? sectionBar(a, a.startAt) ?? 0 : 0;
    if (bar0 >= a.bars) {
      if (!a.loop) return null; // a finite cue never wraps its last bar back to bar 1
      bar0 %= a.bars;
    }
    const pos = bar0 * a.barLen;
    const synth = createRun(ctx, dest, { echoSec: a.echo ? a.echo.eighths * a.es : 0, dream: a.dream, dry: dry ?? a.dry });
    const r = {
      id, variant, a, synth, level,
      t0: at, base: -pos, loopIdx, pass: a.passes[loopIdx % 2], idx: 0,
      done: false, endTime: Infinity, pending: null, then: then === undefined ? a.then : then,
      lastAbs: -Infinity, stopTime: Infinity, retireAt: Infinity, outgoing: false, override: null,
      extra: extra ? extra.slice() : [], startedAt: at,
    };
    r.idx = firstAt(r.pass, pos);
    r.swingOffset = pos; // the swing phase follows the bar position
    const on = Math.max(ctx.currentTime, Math.min(at, ...r.extra.map((x) => x.t)) - 0.005 - preroll);
    if (fade > 0) { synth.set(0, ctx.currentTime); synth.fade(level, fade, at, curve === 'equal' ? 'in' : 'linear'); } else { synth.set(0, ctx.currentTime); synth.set(level, on); }
    if (entrance) {
      for (const p of ['lead', 'answer']) synth.partSet(p, 1, ctx.currentTime);
      for (const p of ['chord', 'pad', 'bass', 'drum']) { synth.partSet(p, 0, ctx.currentTime); synth.part(p, 1, entrance.backing || 0.5, at); }
    }
    runs.add(r);
    return r;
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
    const rel = ((abs - r.base) % step + step) % step;
    if (rel) abs += step - rel;
    return { abs, time: tOf(r, abs) };
  }
  /** The first bar line that is both in the future and beyond everything already scheduled. */
  function freeBar(r) {
    const { a } = r;
    const x = Math.max((ctx.currentTime - r.t0) / a.es + 0.02, r.lastAbs + 1e-6);
    let abs = Math.ceil(x);
    const rel = ((abs - r.base) % a.barLen + a.barLen) % a.barLen;
    if (rel) abs += a.barLen - rel;
    return abs;
  }

  /**
   * One command for a run: switch variant and/or jump to a section, together,
   * on the next unscheduled bar line. Replaces (or cancels) any stale request.
   * Returns false when nothing changes.
   */
  function command(r, { variant, letter = null } = {}) {
    if (!r || r.done) return false;
    const v = variant === undefined ? r.variant : (variant || null);
    if (!letter && v === r.variant) { r.pending = null; return false; } // reverting: the stale request goes
    const a2 = v === r.variant ? r.a : arrangement(r.id, v);
    if (!a2) return false;
    if (letter && sectionBar(a2, letter) == null) letter = null; // resolved against the destination
    if (!letter && v === r.variant) { r.pending = null; return false; }
    const abs = freeBar(r);
    if (!a2.loop || !r.a.loop) {
      // guard the end of a finite cue: no command past its last bar
      const endAbs = r.a.loopLen + r.base;
      if (abs >= endAbs) { r.pending = null; return false; }
    }
    r.pending = { variant: v, a: a2, letter, abs };
    return true;
  }
  /** Back-compat wrappers. */
  const setVariant = (r, variant) => command(r, { variant });
  const jump = (r, letter) => command(r, { letter });

  function applyPending(r) {
    const p = r.pending;
    const abs = p.abs;
    r.pending = null;
    const posNow = ((abs - r.base) % r.a.loopLen + r.a.loopLen) % r.a.loopLen;
    if (p.a !== r.a) {
      r.a = p.a;
      r.variant = p.variant;
      r.pass = r.a.passes[r.loopIdx % 2];
    }
    if (p.letter) {
      const target = sectionBar(r.a, p.letter) * r.a.barLen;
      r.base = abs - target;
      r.idx = firstAt(r.pass, target);
    } else {
      r.idx = firstAt(r.pass, posNow);
    }
  }

  /**
   * Stop a run's attacks at `at` (nothing already scheduled after it sounds)
   * and fade it out; it stays tracked until the fade is over, so any later
   * silence still reaches it.
   */
  function stop(r, { at = ctx.currentTime, fade = 0.04, curve = 'linear', fadeAt = null, cutPitched = 0 } = {}) {
    if (!r || r.retired) return;
    r.outgoing = true;
    r.pending = null;
    const from = fadeAt ?? at;
    if (at < r.stopTime) {
      r.stopTime = at;
      allocator.cancelFrom(r, at);
    }
    if (cutPitched > 0) {
      r.synth.cutPitched(at, cutPitched);
      r.retireAt = Math.min(r.retireAt, at + Math.max(0.05, fade));
      r.synth.fade(0, Math.max(0.05, fade), at, 'out');
    } else {
      const end = from + fade;
      if (end < r.retireAt) {
        r.synth.fade(0, fade, from, curve === 'equal' ? 'out' : 'linear');
        r.retireAt = end;
      }
    }
  }
  /** Bring an outgoing run back (A → B → A): its fade turns round, its attacks continue. */
  function revive(r, { secs = 0.2, at = ctx.currentTime } = {}) {
    if (!r || r.retired || !r.outgoing) return false;
    r.outgoing = false;
    if (r.stopTime < Infinity) {
      // rewind to the first event at or after the old stop boundary that was cancelled
      const stopAbs = Math.max(0, (r.stopTime - r.t0) / r.a.es);
      const pos = ((Math.ceil(stopAbs - 1e-6) - r.base) % r.a.loopLen + r.a.loopLen) % r.a.loopLen;
      if (r.stopTime > at) r.idx = Math.min(r.idx, firstAt(r.pass, pos));
    }
    r.stopTime = Infinity;
    r.retireAt = Infinity;
    r.synth.fade(r.level, secs, at, 'in');
    for (const p of ['lead', 'answer', 'chord', 'pad', 'bass', 'drum']) r.synth.part(p, 1, secs, at);
    return true;
  }
  function retireNow(r) {
    if (r.retired) return;
    r.retired = true;
    r.done = true;
    runs.delete(r);
    allocator.forget(r);
    try { r.synth.retire(); } catch { /* gone */ }
  }
  /** Back-compat: fade out and retire (stays tracked until silent). */
  function retire(r, fade = 0.04, at = ctx.currentTime) { stop(r, { at, fade }); }

  /** A one-shot hands on (00 → 01, TEA → 11, the Lantern → stab → 28, credits → vamp). */
  function chain(r, override = undefined) {
    const nextId = override !== undefined ? override : r.then;
    if (!nextId) return null;
    const [id, variant = null] = typeof nextId === 'string' ? nextId.split(':') : [nextId.id, nextId.variant];
    if (!hasCue(id, variant)) return null;
    let at = r.endTime;
    let extra = null;
    if (r.a.stab) {
      // X ends at 120/37 s; one S [E3 G3 B3 E4] quarter at 148 (405.4 ms slot, 90% gate), then 28 A
      const slot = r.a.stab.seconds;
      extra = r.a.stab.notes.map((m) => ({ t: at, dur: slot * 0.9, e: { part: 'chord', inst: r.a.stab.inst, midi: m, vel: r.a.stab.vel, prio: m % 12 === 7 ? 1 : 3 } }));
      at += slot;
    }
    return start(id, { variant, at, extra, level: 1 });
  }

  function emit(r, e, t, dur, now) {
    const prio = reserved ? 0 : e.prio;
    // the room is shed first under pressure; a note that cannot fit waits for nobody
    let durS = dur;
    const est = t + durS + (e.inst === 'G' ? 1.5 : e.part === 'drum' ? 0.5 : 0.35);
    const ok = allocator.admit(prio, t, est, now);
    if (!ok) return;
    try {
      const part = e.part === 'lead' && e.voice === 1 ? 'answer' : e.part;
      const out = r.synth.bus(part, !!e.echo && !r.override, ok === 'pressure');
      const ng = ctx.createGain();
      ng.gain.value = 1;
      ng.connect(out);
      const end = playNote(ctx, ng, e, t, durS);
      const note = {
        start: t, end, prio, run: r,
        kill(at) { ng.gain.cancelScheduledValues(at); ng.gain.setValueAtTime(1, at); ng.gain.linearRampToValueAtTime(0, at + 0.005); },
        mute() { ng.gain.cancelScheduledValues(0); ng.gain.setValueAtTime(0, Math.max(ctx.currentTime, t - 0.002)); },
      };
      allocator.add(note);
    } catch { /* a node failed: skip the note, never the game */ }
  }

  /**
   * Schedule everything due before `horizon`. Stale events (backlog after a
   * stall) are dropped, never played late. Returns runs that just ended.
   */
  function schedule(now, horizon, { stale = 0.03 } = {}) {
    const ended = [];
    for (const r of [...runs]) {
      if (now >= r.retireAt + 0.03) { retireNow(r); continue; }
      // a hard limit (20 · 21): the whole run, tails included, is gone by then
      if (r.hardStop && !r.outgoing && horizon >= r.hardStop - 0.08) stop(r, { at: Math.max(now, r.hardStop - 0.08), fade: 0.08 });
      // directed extra notes (the Lantern's stab) through the same budget
      if (r.extra.length) {
        r.extra = r.extra.filter((x) => {
          if (x.t > horizon) return true;
          if (x.t >= now - stale && x.t < r.stopTime) emit(r, x.e, x.t, x.dur, now);
          return false;
        });
      }
      let guard = 0;
      while (guard++ < 4000) {
        if (r.idx >= r.pass.length) {
          if (!r.a.loop) {
            const endAbs = r.a.loopLen + r.base;
            r.endTime = tOf(r, endAbs);
            if (r.endTime <= horizon && !r.endedReported && !r.outgoing) { r.endedReported = true; ended.push(r); }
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
        if (r.pending && abs >= r.pending.abs) { applyPending(r); continue; }
        const t = tOf(r, abs);
        if (t > horizon) break;
        r.idx++;
        r.lastAbs = abs;
        if (parts && !parts.includes(e.part)) continue;
        if (t >= r.stopTime) continue; // outgoing: no attacks past the boundary
        if (t < now - stale) continue; // backlog: discard
        let ev = e;
        if (r.override && abs >= r.override.from) {
          if (e.part === 'drum' && r.override.drums === false) continue;
          if (e.part === 'lead' && e.prio === 0 && r.override.inst) {
            let midi = e.midi;
            const [lo] = RANGES[r.override.inst] || [0];
            while (midi < lo) midi += 12;
            ev = { ...e, inst: r.override.inst, midi, echo: false };
          }
        }
        const dur = Math.max(0.02, tOf(r, abs + e.dur) - t);
        emit(r, ev, t, dur, now);
      }
    }
    return ended;
  }

  /** Every run, live or outgoing: fade (stays tracked until silent). */
  function stopAll(fade = 0.04) {
    for (const r of [...runs]) stop(r, { at: ctx.currentTime, fade });
  }

  return {
    runs, start, stop, revive, retire, retireNow, chain, schedule, command, setVariant, jump, position, nextLine, freeBar, tOf,
    allocator,
    get voices() { return allocator.count(ctx.currentTime); },
    set budget(n) { allocator.budget = n; },
    stopAll,
    /** Live (not outgoing) runs. */
    get live() { return [...runs].filter((r) => !r.outgoing); },
  };
}

/**
 * Render a cue on an OfflineAudioContext the way it plays live: the
 * context suspends every half second and the scheduler fills the next
 * window, so only a few hundred nodes ever exist at once. One-shots chain
 * exactly as they do live (the Lantern's stab included).
 * Call before ctx.startRendering(); returns the rendered length in seconds.
 */
export function renderOffline(ctx, dest, id, { variant = null, passes = 1, at = 0.05, budget = 12, parts = null, chain = false, alloc = null, seconds = null } = {}) {
  const p = createPlayer(ctx, dest, { budget, parts, alloc });
  const r = p.start(id, { variant, at });
  if (!r) return 0;
  let len = seconds ?? (r.a.loop ? r.a.seconds * passes : r.a.seconds);
  if (r.a.stab && seconds == null) len += r.a.stab.seconds; // the stab belongs to the preface
  const total = ctx.length / ctx.sampleRate;
  const step = 0.5;
  const fill = (t) => {
    const ended = p.schedule(t, Math.min(at + len - 1e-6, t + step + 0.15), { stale: 1 });
    for (const x of ended) {
      if (x.a.stab || chain) {
        const n = p.chain(x);
        p.stop(x, { at: x.endTime + 0.15, fade: 0.05 });
        if (n && !chain) n.stopTime = x.endTime + x.a.stab.seconds; // the preface ends with its stab
      }
    }
  };
  fill(0);
  for (let t = step; t < Math.min(total, at + len + 0.5); t += step) {
    ctx.suspend(t).then(() => { fill(t); ctx.resume(); });
  }
  return at + len;
}
export { eighthsPerBar };
