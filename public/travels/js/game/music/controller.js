// ═══════════════════════════════════════════════
// MUSIC CONTROLLER — the playback contract. Decides what sounds now and
// moves between cues:
//
//   music off / hidden / muted / no context  >  duel silence  >  scored
//   duel  >  story hold (directed scene, dream, explicit silence)  >  field
//   (local exception > active chapter > regional fallback, director.js)
//
// • Field changes must be stable for 350 ms, then cross-fade equal-power
//   over 750 ms from the old cue's next beat (compatible keys). Clashing
//   keys change on the next beat with ≥120 ms lead: the old pitched parts
//   reach zero over those 120 ms, the new tune enters in 5 ms, only the old
//   room decays (≤750 ms), no old echo. Silence (and a dream's entry) skips
//   the 350 ms wait. An unchanged cue never restarts.
// • A trip (plane, train, boat) fades the score down 350 ms in transit; the
//   arrival launches the destination's A from bar 1: the tune at once, the
//   backing rising over 500 ms.
// • A duel takes the field down in 100 ms and starts on the shutter reveal.
//   Its outcome is sent once at the start of the won/lost branch; the
//   result tune (34 win · 35 loss) follows unless the scene wants none, and
//   the field returns after closing in 450 ms from the bar it was
//   interrupted on, if it is still the field.
// • Jingles and melodic rewards follow the SFX switch, one at a time (a
//   stamp supersedes an item, never the reverse), duck the score −14 dB
//   (40 ms in, held through the tail, 450 ms back). Dialogue −5 dB, duel
//   narration −3 dB, gameplay SFX −6 dB; the deepest duck wins.
// • One scheduler: 25 ms ticks, ~120 ms lookahead, running only while
//   something plays; a stall's backlog is dropped, never played late. One
//   voice budget for score, fades, stab and jingles.
// Nothing here ever awaits: music can never delay an input, line or scene.
// ═══════════════════════════════════════════════

import { createPlayer, createAllocator, arrangement, hasCue, keysClash } from './sequencer.js';
import { keyOf } from './director.js';

const dB = (x) => Math.pow(10, x / 20);
const TICK_MS = 25;
const LOOKAHEAD = 0.12;
const STABLE_MS = 350;
const XFADE = 0.75;
const CLASH_LEAD = 0.12;

/** 'SILENT' | '07' | '15:physio' | { id, variant, at } | legacy motif names → a request (or null). */
const LEGACY = { CANADA: '01', EUROPE: '07', ALPS: '24', MOROCCO: '11', ARENA: '14' };
export function toRequest(k) {
  if (k == null || k === false) return null;
  if (k === 'SILENT') return { silent: true, fade: 0.04 };
  if (typeof k === 'string') {
    const [id, variant = null] = (LEGACY[k] || k).split(':');
    return hasCue(id) ? { id, variant } : null;
  }
  if (k.silent) return { silent: true, fade: k.fade ?? 0.04 };
  if (k.id && hasCue(k.id)) return { ...k, variant: k.variant || null };
  return null;
}
const isSilent = (r) => !!r && !!r.silent;

/** The night sights sing their local tune on glass (order 21). */
const SIGHT_CUE = { aurora: '04', orca: '02', sahara: '11' };

/**
 * @param {object} o
 * @param {() => AudioContext|null} o.ctx      the live context (or null)
 * @param {() => AudioNode|null} o.musicOut   where the score goes (feeds the master)
 * @param {() => AudioNode|null} o.jingleOut  where jingles go (the master: SFX switch)
 * @param {() => boolean} o.gate              music may sound (enabled, unmuted, visible, running)
 * @param {() => boolean} o.sfxGate           jingles may sound (unmuted, running)
 * @param {number} [o.budget]                 sounding notes (12 desktop, 8 phone)
 * @param {(fade:number) => void} [o.onSilence] a silence cut: release the melodic effects too
 */
export function createMusicController(o) {
  let ctx = null;
  let duckGain = null;
  let player = null;      // score
  let jPlayer = null;     // jingles
  let alloc = null;       // one voice budget for both
  let timer = 0;
  let field = null;       // the resolved field request
  let fieldTimer = 0;     // 350 ms stability
  let stableField = null;
  let parent = null;      // the last valid non-local field (an unknown road keeps it)
  let hold = null;        // story hold (request), or null
  let holdFade = null;
  let duel = null;        // { req, silent, foe, armed, outcome, saved, ... }
  let current = null;     // { key, req, run }
  let saved = null;       // the audible run when the gate closed: { key, id, variant, bar, loopIdx, then }
  const once = new Set(); // one-shot section jumps already taken (03 B, lockdown, the feather…)
  const ducks = new Map(); // name → { depth, until }
  const duckTimers = new Map();
  let jingle = null;       // { run, prio, until, result }
  let reward = null;       // { prio, until } the one melodic reward lane
  let transitOn = false;
  let arrivalUntil = 0;
  let arrivalTimer = 0;
  let physio = false;
  let sight = null;
  let phaseTimer = null;
  const log = [];

  function bind() {
    const c = o.ctx();
    if (!c) return false;
    if (c !== ctx) {
      ctx = c;
      duckGain = ctx.createGain();
      duckGain.gain.value = 1;
      duckGain.connect(o.musicOut());
      alloc = createAllocator(o.budget || 12);
      player = createPlayer(ctx, duckGain, { alloc });
      jPlayer = createPlayer(ctx, o.jingleOut(), { alloc, reserved: true });
    }
    return true;
  }
  const now = () => (ctx ? ctx.currentTime : 0);
  const note = (msg) => { log.push(`${ctx ? ctx.currentTime.toFixed(2) : '-'} ${msg}`); if (log.length > 80) log.shift(); };

  // ── what should sound ──
  function desired() {
    if (duel) return duel.silent ? { silent: true, fade: duel.fade ?? 0.04 } : duel.req;
    if (hold) return hold;
    return stableField;
  }
  /** One effective silence decision for the score, jingles and melodic effects. */
  function silentNow() {
    if (duel && duel.silent) return true;
    if (!duel && isSilent(hold)) return true;
    if (!duel && !hold && (isSilent(stableField) || isSilent(field))) return true;
    return false;
  }

  // ── the one scheduler ──
  function ensureTimer() {
    if (timer || !ctx) return;
    if (!player.runs.size && !jPlayer.runs.size) return;
    if (typeof setInterval !== 'function') return;
    timer = setInterval(tick, TICK_MS);
    timer?.unref?.(); // (Node tests) never keep a process alive
  }
  function stopTimer() { if (timer) { clearInterval(timer); timer = 0; } }
  function tick() {
    if (!ctx || ctx.state !== 'running') { stopTimer(); return; }
    const t = ctx.currentTime;
    try {
      if (o.gate()) {
        for (const r of player.schedule(t, t + LOOKAHEAD)) onEnded(r);
        phaseCheck();
      } else if (player.live.length) {
        player.stopAll(0.04);
      } else {
        player.schedule(t, t); // retire the faded
      }
      if (o.sfxGate()) {
        for (const r of jPlayer.schedule(t, t + LOOKAHEAD)) {
          jPlayer.stop(r, { at: r.endTime, fade: 0.12 });
          if (jingle?.run === r) jingle.until = r.endTime + 0.12;
        }
      } else if (jPlayer.live.length) jPlayer.stopAll(0.02);
      else jPlayer.schedule(t, t);
    } catch (e) { note(`tick error ${e?.message || e}`); }
    if (!player.runs.size && !jPlayer.runs.size) stopTimer();
  }

  function onEnded(r) {
    if (!current || current.run !== r) { player.stop(r, { at: r.endTime + 0.12, fade: 0.05 }); return; }
    const then = current.req?.then !== undefined && r.id === current.req.id ? current.req.then : r.then;
    if (then) {
      // a one-shot hands on (00 → 01, TEA → 11's A, the Lantern → its stab → 28, credits → vamp)
      const next = player.chain(r, then);
      player.stop(r, { at: r.endTime + 0.12, fade: 0.05 });
      if (next) {
        current.run = next;
        note(`chain ${r.id} → ${next.id}${next.variant ? ':' + next.variant : ''}`);
        return;
      }
    }
    player.stop(r, { at: r.endTime + 0.12, fade: 0.05 });
    current.run = null; // spent: the request stays, nothing restarts it
    current.spent = true;
    note(`end ${r.id}`);
  }

  // ── moving between cues ──
  function apply(reason = '') {
    try { applyNow(reason); } catch (e) { note(`error ${e?.message || e}`); } // music never breaks the game
  }
  function snapshot(r) {
    return { id: r.id, variant: r.variant, bar: barOf(r, 1), loopIdx: r.loopIdx, then: r.then, phaseLeft: r.phaseLeft ?? null };
  }
  function applyNow(reason) {
    if (!bind()) return;
    if (!o.gate()) {
      if (current?.run && !current.run.outgoing) saved = { key: current.key, ...snapshot(current.run) };
      player.stopAll(0.04);
      if (current) current.run = null;
      if (!o.sfxGate()) retireJingles();
      // at rest: no scheduler, and the faded runs let go of their nodes even if the context suspends first
      stopTimer();
      const faded = [...player.runs];
      setTimeout(() => { for (const r of faded) if (r.outgoing && !r.retired) player.retireNow(r); }, 80);
      if (jPlayer.runs.size && o.sfxGate()) ensureTimer();
      return;
    }
    if (transitOn && reason === 'field') { note('field change held for the arrival'); return; }
    const want = desired();
    const wantKey = keyOf(want);
    if (isSilent(want)) o.onSilence?.(want.fade ?? 0.04);
    if (current && current.key === wantKey) {
      // same cue: maybe a resume after a gate, or nothing at all
      if (!current.run && !current.spent && saved && saved.key === wantKey && !isSilent(want)) resume(want);
      ensureTimer();
      return;
    }
    // same cue id, another variant (a corridor door, the feather, lockdown): one command at the bar, keeping the place
    const live = current?.run && !current.run.outgoing ? current.run : null;
    if (live && want && !isSilent(want) && live.id === want.id && !reason.startsWith('duel')) {
      const letter = want.at && (!want.once || !once.has(want.once)) ? want.at : null;
      if (want.once && letter) once.add(want.once);
      player.command(live, { variant: want.variant, letter });
      current = { ...current, key: wantKey, req: want };
      note(`variant ${wantKey}${letter ? ` @${letter}` : ''}`);
      ensureTimer();
      return;
    }
    transition(want, reason);
    ensureTimer();
  }

  function resume(want) {
    const s = saved;
    saved = null;
    const a = arrangement(s.id, s.variant);
    if (!a) return;
    if (!a.loop && s.bar >= a.bars) {
      // a finite cue that had reached its end: its chain, never bar 1 again
      if (s.then) { const [id, v = null] = String(s.then).split(':'); current.run = player.start(id, { variant: v, at: now() + 0.08, fade: 0.3, curve: 'equal' }); }
      return;
    }
    const r = player.start(s.id, { variant: s.variant, fromBar: s.bar, at: now() + 0.08, fade: 0.3, curve: 'equal', loopIdx: s.loopIdx, then: s.then });
    if (r && s.phaseLeft != null) armPhase(r, s.phaseLeft);
    current = { key: current.key, req: want, run: r };
    note(`resume ${s.id}${s.variant ? ':' + s.variant : ''} @bar ${s.bar}`);
  }

  function barOf(r, ahead = 0) {
    try {
      const { pos } = player.position(r);
      // a run that has not reached its first downbeat yet is still on that bar (no ratchet on rapid toggles)
      return Math.floor(pos / r.a.barLen) + (ctx.currentTime < r.t0 ? 0 : ahead);
    } catch { return 0; }
  }

  function transition(want, reason) {
    const t = now();
    const old = current?.run && !current.run.retired ? current.run : null;
    const wantKey = keyOf(want);
    // A → B → A: the outgoing A is still on its way out — turn it round instead of starting a second A
    if (want && !isSilent(want)) {
      const back = [...player.runs].find((r) => r.outgoing && !r.retired && r.id === want.id && r.variant === (want.variant || null) && t < r.stopTime + 0.02);
      if (back && player.revive(back, { secs: 0.15 })) {
        if (old && old !== back) player.stop(old, { at: t, fade: 0.15 });
        current = { key: wantKey, req: want, run: back };
        note(`revive ${wantKey}`);
        return;
      }
    }
    if (!want || isSilent(want)) {
      const fade = old?.a.dream ? 0.06 : want?.fade ?? 0.04;
      if (reason === 'duel-in' && old) saveForDuel(old);
      for (const r of player.live) player.stop(r, { at: t, fade });
      current = { key: wantKey, req: want, run: null };
      note(`silence (${reason}) ${fade}s`);
      return;
    }
    let at = t + 0.06;
    let fade = 0;
    let curve = 'equal';
    let fromBar = null;
    let entrance = null;
    const wantA = arrangement(want.id, want.variant);
    const sectionOnce = want.at && (!want.once || !once.has(want.once));
    if (reason === 'duel-in') {
      if (old) { saveForDuel(old); player.stop(old, { at: t, fade: 0.1 }); }
      at = Math.max(t + 0.05, duel?.startAt || t);
    } else if (reason === 'duel-out') {
      if (old) player.stop(old, { at: t, fade: 0.1 });
      const d = lastDuel;
      fromBar = d && d.savedKey === wantKey ? d.savedBar : null;
      if (lastDuel) { lastDuel.savedKey = null; } // the saved entry is used once
      fade = 0.45;
    } else if (old && old.a.dream) {
      // waking cuts all sends in 60 ms; the field waits for the bedside
      player.stop(old, { at: t, fade: 0.06 });
      at = t + 0.6;
      fade = 0.5;
    } else if (wantA?.dream) {
      // into a dream: dissolve the waking cue over 450 ms, first note on the crossing
      if (old) player.stop(old, { at: t, fade: 0.45, curve: 'equal' });
      at = t + 0.05;
    } else if (want.immediate || (reason === 'hold' && wantA && !wantA.loop)) {
      // directed one-shots (11-tea, 16, 38…) enter at once, outside the location queue
      if (old) player.stop(old, { at: t, fade: 0.12 });
      at = t + 0.03;
      fade = 0.02;
      curve = 'linear';
    } else if (reason === 'arrival') {
      // the destination's A at the arrival: the tune at once (5 ms), the backing rising over 500 ms
      for (const r of player.live) player.stop(r, { at: t, fade: 0.05 });
      at = t + 0.05;
      fade = 0.005;
      curve = 'linear';
      fromBar = 0;
      entrance = { backing: 0.5 };
    } else if (old) {
      if (keysClash(old.id, old.variant, want.id, want.variant)) {
        // clashing keys: next beat with ≥120 ms lead; the old pitched parts reach zero there; only the room decays
        const nb = player.nextLine(old, t + CLASH_LEAD, 'beat').time;
        at = Math.max(t + CLASH_LEAD, Math.min(nb, t + 1.4));
        player.stop(old, { at, fade: XFADE, cutPitched: CLASH_LEAD });
        fade = 0.005;
        curve = 'linear';
        entrance = { backing: 0.12 };
      } else {
        // equal-power cross-fade from the old cue's next beat
        const nb = player.nextLine(old, t + 0.02, 'beat').time;
        at = Math.max(t + 0.05, Math.min(nb, t + 1.2));
        player.stop(old, { at: at + XFADE, fadeAt: at, fade: XFADE, curve: 'equal' });
        fade = reason === 'hold' && holdFade != null ? holdFade : XFADE;
      }
    } else {
      fade = reason === 'field' || reason === 'hold' ? 0.5 : 0.05; // out of a silence: a 500 ms rise (39 after the card)
    }
    if (fromBar == null && sectionOnce) {
      const s = wantA?.sections.find((x) => x.letter === want.at);
      if (s) fromBar = s.bar;
      if (want.once) once.add(want.once);
    }
    const r = player.start(want.id, { variant: want.variant, at, fade, curve, fromBar, then: want.then, entrance });
    if (r && wantA?.hardLimit) {
      // 20 · 21: one entrance at the glow, gone (tails included) by the limit
      r.then = null;
      r.hardStop = at + wantA.hardLimit;
    }
    if (r && sight && SIGHT_CUE[sight] === r.id) r.override = { inst: 'G', drums: false, from: -Infinity };
    current = { key: wantKey, req: want, run: r };
    note(`start ${wantKey} (${reason}) at +${(at - t).toFixed(2)} fade ${fade}`);
  }

  // ── duels ──
  let lastDuel = null;
  function saveForDuel(r) {
    if (!duel || duel.savedKey) return;
    duel.savedKey = current?.key || null;
    duel.savedBar = barOf(r, 1);
  }

  // ── Standby's phase: four complete bars of 30:thin from its first downbeat, back at the fifth ──
  function armPhase(r, bars = 4) {
    r.phaseLeft = bars;
    phaseTimer = { r, startAbs: null };
  }
  function phaseCheck() {
    if (!phaseTimer) return;
    const { r } = phaseTimer;
    if (r.retired || r.outgoing || current?.run !== r) { phaseTimer = null; return; }
    if (r.variant === 'thin' && phaseTimer.startAbs == null && !r.pending) {
      // the thin variant's first downbeat has been scheduled: count from there
      phaseTimer.startAbs = r.lastAbs - (((r.lastAbs - r.base) % r.a.barLen) + r.a.barLen) % r.a.barLen;
    }
    if (phaseTimer.startAbs != null) {
      const done = Math.floor((r.lastAbs - phaseTimer.startAbs) / r.a.barLen);
      r.phaseLeft = Math.max(0, 4 - done);
      if (done >= 3 && !r.pending) {
        // restore at the fifth bar line
        const back = phaseTimer.startAbs + 4 * r.a.barLen;
        player.command(r, { variant: null });
        if (r.pending) r.pending.abs = Math.max(r.pending.abs, back);
        if (r.pending && r.pending.abs === back) phaseTimer = null;
        else if (!r.pending) phaseTimer = null;
      }
    }
  }

  // ── ducks: the deepest wins; a shorter weak effect never shortens a deeper dip ──
  function setDuck(name, depthDb, { attack = 0.1, release = 0.35, seconds = 0 } = {}) {
    if (!bind() || !duckGain) return;
    const prevMin = Math.min(0, ...[...ducks.values()].map((d) => d.depth));
    const old = ducks.get(name);
    const until = seconds > 0 ? performance_now() + seconds * 1000 : Infinity;
    const d = old ? { depth: Math.min(old.depth, depthDb), until: Math.max(old.until, until) } : { depth: depthDb, until };
    ducks.set(name, d);
    const min = Math.min(0, ...[...ducks.values()].map((x) => x.depth));
    if (min < prevMin) ramp(min, attack);
    clearTimeout(duckTimers.get(name));
    if (d.until < Infinity) duckTimers.set(name, setTimeout(() => clearDuck(name, { release }), Math.max(0, d.until - performance_now())));
  }
  function clearDuck(name, { release = 0.35 } = {}) {
    if (!ducks.has(name)) return;
    ducks.delete(name);
    clearTimeout(duckTimers.get(name));
    duckTimers.delete(name);
    ramp(Math.min(0, ...[...ducks.values()].map((x) => x.depth)), release);
  }
  function ramp(depthDb, secs) {
    if (!ctx || !duckGain) return;
    const g = duckGain.gain, t = ctx.currentTime;
    try {
      g.cancelScheduledValues(t);
      g.setValueAtTime(g.value, t);
      g.linearRampToValueAtTime(depthDb <= -60 ? 0 : dB(depthDb), t + Math.max(0.01, secs));
    } catch { g.value = dB(depthDb); }
  }
  function performance_now() { return typeof performance !== 'undefined' ? performance.now() : Date.now(); }

  function retireJingles({ keepResult = false } = {}) {
    if (!jPlayer) return;
    for (const r of [...jPlayer.runs]) {
      if (keepResult && jingle?.result && jingle.run === r) continue;
      jPlayer.stop(r, { at: now(), fade: 0.02 });
      // the context may suspend before the next tick: let go of the nodes now
      setTimeout(() => { try { jPlayer.retireNow(r); } catch { /* gone */ } }, 60);
    }
    if (jingle && !(keepResult && jingle.result)) jingle = null;
  }

  const api = {
    /** The field layer (director.resolveField); changes settle for 350 ms first (silence and dream entries at once). */
    setField(req) {
      let r = req && req.silent ? { silent: true, fade: req.fade ?? 0.04 } : toRequest(req);
      if (!r) return; // no opinion: keep the last valid parent
      // an unknown road: the last valid parent (outside a local override), else 01 cold
      if (r.weak) r = parent ? { ...parent } : { ...r, weak: false };
      // Toronto keeps its 27 through the tower and the exit
      if (r.keepIf && field && !field.silent && field.id === r.keepIf) return;
      if (keyOf(r) === keyOf(field)) { field = r; return; }
      field = r;
      if (!r.silent && !r.local && !r.weak) parent = { id: r.id, variant: r.variant };
      clearTimeout(fieldTimer);
      const a = !r.silent ? arrangement(r.id, r.variant) : null;
      const now0 = performance_now();
      if (!stableField || !current || r.silent || a?.dream || now0 < arrivalUntil) {
        stableField = field;
        apply(now0 < arrivalUntil && !r.silent ? 'arrival' : 'field');
        return;
      }
      fieldTimer = setTimeout(() => { stableField = field; apply('field'); }, STABLE_MS);
    },
    get field() { return field; },
    /** Story hold: 'SILENT', a cue id / request, or null to hand back to the field. */
    hold(k, { fade = null } = {}) {
      const r = toRequest(k);
      // physio: everything but a soft S fades in 40 ms at entry, back on exit (never a bar's wait)
      if (r && r.variant === 'physio') { api.physio(true); return; }
      if (!r && physio) api.physio(false);
      if (keyOf(r) === keyOf(hold)) return;
      hold = r;
      holdFade = fade;
      if (r?.silent && fade != null) r.fade = fade;
      if (!r && stableField !== field) { clearTimeout(fieldTimer); stableField = field; }
      apply('hold');
    },
    get held() { return hold; },
    /** One section jump per token, even when the cue's key does not change (03's DELAYED board). */
    jumpOnce(token, req) {
      if (once.has(token)) return false;
      once.add(token);
      if (!bind()) return false;
      const r = current?.run;
      if (!r || r.outgoing || r.id !== req.id) return false;
      player.command(r, { letter: req.at });
      note(`once ${token} → ${req.id}@${req.at}`);
      ensureTimer();
      return true;
    },
    physio(on) {
      physio = !!on;
      if (!bind()) return;
      const r = current?.run;
      if (!r) return;
      const t = now();
      for (const p of ['lead', 'answer', 'chord', 'bass', 'drum']) r.synth.part(p, on ? 0 : 1, on ? 0.04 : 0.3, t);
      r.synth.part('pad', on ? dB(-4) : 1, on ? 0.04 : 0.3, t);
      note(`physio ${on ? 'on' : 'off'}`);
    },
    get physio_() { return physio; },
    // ── trips ──
    /** A plane, train or boat leaves (true) or lands (false). */
    transit(on) {
      if (!bind()) return;
      const t = now();
      if (on) {
        if (transitOn) return;
        transitOn = true;
        clearTimeout(arrivalTimer);
        const r = current?.run;
        if (r && !r.outgoing) r.synth.fade(0, 0.35, t);
        note('transit');
        return;
      }
      if (!transitOn) return;
      transitOn = false;
      // the arrival window: a chapter flag set as the trip lands launches the destination's A
      arrivalUntil = performance_now() + 1200;
      clearTimeout(fieldTimer);
      stableField = field;
      const want = desired();
      if (current?.run && keyOf(want) === current.key) {
        // same tune at both ends (or still the old one): wait out the window, then rise 500 ms
        const r = current.run;
        clearTimeout(arrivalTimer);
        arrivalTimer = setTimeout(() => {
          if (current?.run === r && !r.outgoing && !transitOn) { r.synth.fade(r.level, 0.5, now()); note('arrival: same tune rises'); }
        }, 1200);
        return;
      }
      if (want && !isSilent(want)) apply('arrival'); else apply('field');
    },
    get inTransit() { return transitOn; },
    // ── duels ──
    duelStart(req, { shutter = 0.5, foe = null, quietWin = false } = {}) {
      const r = req && req.silent ? null : toRequest(req);
      duel = {
        req: r, silent: !r, foe: foe != null ? String(foe) : null, armed: false, outcome: null,
        quietWin: !!quietWin, noWin: !!req?.noWinJingle, noLoss: !!req?.noLossJingle, scripted: !!req?.scripted,
        savedKey: null, savedBar: null, startAt: 0,
      };
      lastDuel = duel;
      phaseTimer = null;
      if (!bind()) return;
      duel.startAt = ctx.currentTime + shutter;
      apply('duel-in');
    },
    duelEvent(kind) {
      if (!duel) return;
      if (kind === 'snap') {
        // only a rendered snap in Fate 2027 arms the turn to major
        if (duel.foe !== 'fate_2027' || duel.outcome) return;
        duel.armed = true;
        duel.silent = true;
        duel.fade = 0.035; // cut in 35 ms, out through the drain, the pause and the lines
        apply('duel');
        return;
      }
      if (kind === 'scar') {
        // the matching scar only (an ordinary scar hold in any other fight leaves the music alone)
        if (!duel.armed || duel.outcome) return;
        duel.armed = false;
        duel.silent = false;
        duel.req = { id: '33', variant: null };
        if (ctx) duel.startAt = ctx.currentTime + 0.55; // the shield speaks first
        apply('duel-in');
        return;
      }
      if (kind === 'phase') {
        // Director Standby's phase only: four complete bars of 30:thin, back at the fifth
        if (duel.foe !== 'director_standby' || !ctx) return;
        const r = current?.run;
        if (!r || r.id !== '30' || r.variant) return;
        player.command(r, { variant: 'thin' });
        armPhase(r, 4);
      }
    },
    /** The outcome, once, at the start of the won/lost branch (muted or not): the score stops in 40 ms. */
    duelOutcome(result) {
      if (!duel || duel.outcome) return null;
      duel.outcome = result === 'won' ? 'won' : 'lost';
      duel.armed = false;
      duel.silent = true;
      duel.fade = 0.04;
      apply('duel');
      let tune = null;
      if (duel.outcome === 'won' && !duel.quietWin && !duel.noWin && !duel.scripted) tune = '34';
      if (duel.outcome === 'lost' && !duel.noLoss && !duel.scripted) tune = '35';
      if (tune) api.jingle(tune, { prio: 9, result: true });
      return tune;
    },
    get duelJingles() { return duel ? { loss: !duel.noLoss && !duel.scripted, win: !duel.scripted && !duel.quietWin && !duel.noWin } : { loss: true, win: true }; },
    get inDuel() { return !!duel; },
    get duelState() { return duel ? { foe: duel.foe, armed: duel.armed, outcome: duel.outcome, scripted: duel.scripted } : null; },
    duelEnd() {
      if (!duel) return;
      const d = duel;
      duel = null;
      phaseTimer = null;
      // a sad or quiet win: silence straight on into the buzzer (Standby); Fate's summit is silent anyway
      if (d.outcome === 'won' && d.noWin && !hold) { hold = { silent: true, fade: 0.04 }; }
      apply('duel-out');
    },
    // ── jingles and the melodic reward lane ──
    /** true = playing · 'rejected' = a higher reward holds the lane · false = cannot play here. */
    jingle(id, { prio = 1, result = false } = {}) {
      if (!bind() || !o.sfxGate() || !hasCue(id)) return false;
      if (!result && silentNow()) return 'rejected';
      const t = now();
      const busy = jingle && jingle.run && jPlayer.runs.has(jingle.run) && t < jingle.until;
      if (busy && jingle.prio >= prio && !result) return 'rejected'; // a stamp supersedes an item, never the reverse
      if (!rewardOk(prio) && !result) return 'rejected';
      if (jingle?.run) { jPlayer.stop(jingle.run, { at: t, fade: 0.02 }); }
      o.onSilence?.(0.02); // the old melodic effect gives way too
      const run = jPlayer.start(id, { at: t + 0.015, dry: true });
      if (!run) return false;
      run.synth.set(run.level, t + 0.01);
      const until = t + 0.015 + run.a.seconds + 0.12;
      jingle = { run, prio, until, result };
      reward = { prio, until };
      setDuck('jingle', -14, { attack: 0.04, release: 0.45, seconds: run.a.seconds + 0.12 + 0.04 });
      ensureTimer();
      tick();
      return true;
    },
    /** May a melodic reward of this priority sound now (one at a time, never through a silence)? */
    rewardOk,
    /** A melodic effect of `secs` took the lane. */
    rewardTaken(prio, secs) { reward = { prio, until: now() + secs }; },
    get silent() { return silentNow(); },
    duck: setDuck,
    unduck: clearDuck,
    /** Duel narration −3 dB over 100 ms, held across adjoining lines; released over 200 ms. */
    narration(on) {
      if (on) { if (!ducks.has('narration')) setDuck('narration', -3, { attack: 0.1 }); } else clearDuck('narration', { release: 0.2 });
    },
    /** The noon boom (05): the answer bus out for 1.05 s, 25 ms down, 200 ms back; the low thump stays. */
    partDip(part, secs, { id = null, down = 0.025, back = 0.2 } = {}) {
      if (!bind()) return;
      const r = current?.run;
      if (!r || r.outgoing || (id && r.id !== id)) return;
      const t = now();
      r.synth.part(part, 0, down, t);
      r.synth.part(part, 1, back, t + secs);
    },
    /** A night sight: both melody voices on G, no percussion, from the next unscheduled note; null restores. */
    sight(id) {
      sight = id || null;
      if (!bind()) return;
      const want = sight ? SIGHT_CUE[sight] : null;
      for (const r of player.runs) if (!want || r.id !== want) r.override = null;
      const r = current?.run;
      if (want && r && !r.outgoing && r.id === want) {
        r.override = { inst: 'G', drums: false, from: r.lastAbs + 1e-6 };
        r.synth.part('drum', 0, 0.05, now());
      } else if (want && r && r.id !== want) {
        api.hold(want);
        if (current?.run) current.run.override = { inst: 'G', drums: false, from: -Infinity };
        sightHeld = true;
      }
      if (!want) {
        if (r) r.synth.part('drum', 1, 0.2, now());
        if (sightHeld) { sightHeld = false; api.hold(null); }
      }
    },
    /** Re-evaluate the gate (mute, music toggle, hidden, resumed context). */
    refresh() {
      apply('gate');
      if (ctx && !o.sfxGate()) retireJingles();
    },
    /** Audition a cue now (debug): it holds the music until stop(). */
    audition(id, variant = null) {
      const r = toRequest(variant ? { id, variant } : id);
      if (!r) return false;
      hold = r;
      if (bind()) { for (const x of player.live) player.stop(x, { fade: 0.05 }); current = null; }
      apply('audition');
      return true;
    },
    stopAll() { player?.stopAll(0.04); jPlayer?.stopAll(0.02); current = null; stopTimer(); },
    get state() {
      return {
        playing: current?.run ? { id: current.run.id, variant: current.run.variant, bar: barOf(current.run) } : null,
        key: current?.key || null, field: keyOf(stableField), hold: keyOf(hold), duel: duel ? (duel.silent ? 'SILENT' : keyOf(duel.req)) : null,
        runs: player ? player.runs.size : 0, voices: player?.voices || 0, peak: alloc?.peak || 0, timer: !!timer,
        ducks: Object.fromEntries([...ducks].map(([k, v]) => [k, v.depth])), transit: transitOn, silent: silentNow(), log: log.slice(-16),
      };
    },
  };
  let sightHeld = false;
  function rewardOk(prio) {
    if (silentNow() || physio) return false;
    if (hold && !hold.silent && current?.run && !current.run.a.loop && current.run.id === hold.id) return false; // a directed one-shot (TEA) is playing
    if (reward && now() < reward.until && reward.prio >= prio) return false;
    return true;
  }
  return api;
}
