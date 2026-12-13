// ═══════════════════════════════════════════════
// MUSIC CONTROLLER — the playback contract. Decides what sounds now and
// moves between cues:
//
//   music off / hidden / muted / no context  >  duel silence  >  scored
//   duel  >  story hold (directed scene, dream, explicit silence)  >  field
//   (local exception > active chapter > regional fallback, director.js)
//
// • Field changes must be stable for 350 ms, then cross-fade equal-power
//   over 750 ms from the old cue's next beat. Silence fades in 40 ms unless
//   directed. An unchanged cue never restarts (doors, menus, tile updates).
// • A duel takes the field down in 100 ms and starts on the shutter reveal;
//   afterwards the field returns in 450 ms from its saved next bar.
// • Jingles (one-shots) follow the SFX switch, duck the score −14 dB (40 ms
//   in, held through the tail, 450 ms back). Dialogue −5 dB, gameplay SFX
//   −6 dB; the deepest duck wins. One melodic reward at a time.
// • One scheduler: 25 ms ticks, ~120 ms lookahead, running only while
//   something plays; a stall's backlog is dropped, never played late.
// Nothing here ever awaits: music can never delay an input, line or scene.
// ═══════════════════════════════════════════════

import { createPlayer, arrangement, hasCue } from './sequencer.js';
import { keyOf } from './director.js';

const dB = (x) => Math.pow(10, x / 20);
const TICK_MS = 25;
const LOOKAHEAD = 0.12;
const STABLE_MS = 350;
const XFADE = 0.75;

/** 'SILENT' | '07' | { id, variant, at } | legacy motif names → a request (or null). */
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

/**
 * @param {object} o
 * @param {() => AudioContext|null} o.ctx      the live context (or null)
 * @param {() => AudioNode|null} o.musicOut   where the score goes (feeds the master)
 * @param {() => AudioNode|null} o.jingleOut  where jingles go (the master: SFX switch)
 * @param {() => boolean} o.gate              music may sound (enabled, unmuted, visible, running)
 * @param {() => boolean} o.sfxGate           jingles may sound (unmuted, running)
 * @param {number} [o.budget]                 sounding notes (12 desktop, 8 phone)
 */
export function createMusicController(o) {
  let ctx = null;
  let duckGain = null;
  let player = null;      // score
  let jPlayer = null;     // jingles
  let timer = 0;
  let field = null;       // the resolved field request
  let fieldTimer = 0;     // 350 ms stability
  let stableField = null;
  let hold = null;        // story hold (request), or null
  let holdFade = null;
  let duel = null;        // { req, silent, saved, startAt }
  let current = null;     // { key, req, run, playingKey }
  const saved = new Map(); // key → bar to resume (duels, hidden tab)
  const ducks = new Map(); // name → depth dB
  let duckTimers = new Map();
  let jingle = null;       // { run, prio }
  const log = [];

  function bind() {
    const c = o.ctx();
    if (!c) return false;
    if (c !== ctx) {
      ctx = c;
      duckGain = ctx.createGain();
      duckGain.gain.value = 1;
      duckGain.connect(o.musicOut());
      player = createPlayer(ctx, duckGain, { budget: o.budget || 12 });
      jPlayer = createPlayer(ctx, o.jingleOut(), { budget: 8 });
    }
    return true;
  }
  const note = (msg) => { log.push(`${ctx ? ctx.currentTime.toFixed(2) : '-'} ${msg}`); if (log.length > 60) log.shift(); };

  // ── what should sound ──
  function desired() {
    if (duel) return duel.silent ? { silent: true, fade: duel.fade ?? 0.04 } : duel.req;
    if (hold) return hold;
    return stableField;
  }

  // ── the one scheduler ──
  function ensureTimer() {
    if (timer || !ctx) return;
    if (!player.runs.size && !jPlayer.runs.size) return;
    timer = setInterval(tick, TICK_MS);
  }
  function stopTimer() { if (timer) { clearInterval(timer); timer = 0; } }
  function tick() {
    if (!ctx || ctx.state !== 'running') { stopTimer(); return; }
    const now = ctx.currentTime;
    try {
      if (o.gate()) {
        for (const r of player.schedule(now, now + LOOKAHEAD)) onEnded(r);
      } else if (player.runs.size) {
        player.stopAll(0.04);
      }
      if (o.sfxGate()) for (const r of jPlayer.schedule(now, now + LOOKAHEAD)) { jPlayer.retire(r, 0.12, r.endTime); if (jingle?.run === r) jingle = null; }
      else jPlayer.stopAll(0.02);
    } catch { /* never break the game */ }
    if (!player.runs.size && !jPlayer.runs.size) stopTimer();
  }

  function onEnded(r) {
    player.retire(r, 0.12, r.endTime);
    if (!current || current.run !== r) return;
    if (r.then && hasCue(r.then)) {
      // a one-shot hands on (00 → 01, TEA → 11's A, the Old Lantern preface → 28, credits → vamp)
      const next = player.start(r.then, { at: r.endTime + (r.a.stab ? r.a.stab.seconds : 0) });
      if (r.a.stab && next) stab(r);
      current.run = next;
      current.playingKey = `${r.then}|`;
      note(`chain ${r.id} → ${r.then}`);
    } else {
      current.run = null; // spent: the request stays, nothing restarts it
      note(`end ${r.id}`);
    }
  }
  function stab(r) {
    // 28's Old Lantern preface resolves on one Em stab on the following quarter at 148
    try {
      const at = r.endTime;
      const bus = r.synth.bus('chord');
      import('./synth.js').then(({ playNote }) => {
        for (const m of [52, 55, 59, 64]) playNote(ctx, bus, { part: 'chord', inst: 'S', midi: m, vel: 0.35 }, Math.max(ctx.currentTime, at), r.a.stab.seconds * 0.9);
      }).catch(() => {});
    } catch { /* ignore */ }
  }

  // ── moving between cues ──
  function apply(reason = '') {
    try { applyNow(reason); } catch (e) { note(`error ${e?.message || e}`); } // music never breaks the game
  }
  function applyNow(reason) {
    if (!bind()) return;
    if (!o.gate()) {
      if (current?.run) {
        // hidden / muted / music off: remember the bar, stop at once (resume there later)
        saved.set(current.playingKey, barOf(current.run, 1));
        current.resumeBar = barOf(current.run, 1);
      }
      player.stopAll(0.04);
      if (current) current.run = null;
      if (!jPlayer.runs.size) stopTimer();
      return;
    }
    const want = desired();
    const wantKey = keyOf(want);
    if (current && (current.key === wantKey || (current.run && current.playingKey === wantKey))) {
      // same cue: maybe a resume after a gate, a section jump or nothing at all
      if (!current.run && current.resumeBar != null && !want?.silent) {
        const r = player.start(want.id, { variant: want.variant, fromBar: current.resumeBar, at: ctx.currentTime + 0.08, fade: 0.3 });
        current = { key: wantKey, req: want, run: r, playingKey: wantKey };
        note(`resume ${wantKey} @bar ${current.resumeBar}`);
      }
      if (current.key !== wantKey) { current.key = wantKey; current.req = want; }
      ensureTimer();
      return;
    }
    // same cue id, another variant (a corridor door, the feather, lockdown): switch at the bar, keep the place
    if (current?.run && want && !want.silent && current.run.id === want.id && reason !== 'duel') {
      player.setVariant(current.run, want.variant);
      if (want.at) player.jump(current.run, want.at);
      current = { ...current, key: wantKey, req: want, playingKey: wantKey };
      note(`variant ${wantKey}`);
      ensureTimer();
      return;
    }
    transition(want, reason);
    ensureTimer();
  }

  function barOf(r, ahead = 0) {
    try {
      const { pos } = player.position(r);
      // a run that has not reached its first downbeat yet is still on that bar (no ratchet on rapid toggles)
      return Math.floor(pos / r.a.barLen) + (ctx.currentTime < r.t0 ? 0 : ahead);
    } catch { return 0; }
  }

  function transition(want, reason) {
    const now = ctx.currentTime;
    const old = current?.run || null;
    const wantKey = keyOf(want);
    if (!want || want.silent) {
      const fade = old?.a.dream ? 0.06 : want?.fade ?? 0.04;
      if (old && reason === 'duel-in') saved.set(current.playingKey, barOf(old, 1));
      if (old) player.retire(old, fade, now);
      current = { key: wantKey, req: want, run: null, playingKey: wantKey };
      note(`silence (${reason}) ${fade}s`);
      return;
    }
    let at = now + 0.06;
    let fade = 0;
    let fromBar = null;
    if (reason === 'duel-in') {
      if (old) { saved.set(current.playingKey, barOf(old, 1)); player.retire(old, 0.1, now); }
      at = Math.max(now + 0.05, duel?.startAt || now);
    } else if (reason === 'duel-out') {
      if (old) player.retire(old, 0.1, now);
      fromBar = saved.has(wantKey) ? saved.get(wantKey) : null;
      fade = 0.45;
    } else if (old && old.a.dream) {
      // waking cuts all sends in 60 ms; the field waits for the bedside
      player.retire(old, 0.06, now);
      at = now + 0.6;
      fade = 0.5;
    } else if (old && arrangement(want.id, want.variant)?.dream) {
      // into a dream: dissolve the waking cue over 450 ms, first note on the crossing
      player.retire(old, 0.45, now);
      at = now + 0.05;
    } else if (old) {
      // equal-power cross-fade from the old cue's next beat
      const nb = player.nextLine(old, now + 0.02, 'beat').time;
      at = Math.max(now + 0.05, Math.min(nb, now + 1.2));
      old.synth.fade(0, XFADE, at, 'out');
      player.runs.delete(old);
      setTimeout(() => { try { old.synth.retire(); } catch { /* gone */ } }, (at - now + XFADE) * 1000 + 80);
      fade = reason === 'hold' && holdFade != null ? holdFade : XFADE;
    } else {
      fade = reason === 'field' ? 0.5 : 0.05;
      fromBar = want.resume && saved.has(wantKey) ? saved.get(wantKey) : null;
    }
    const r = player.start(want.id, { variant: want.variant, at, fade, curve: 'equal', fromBar: fromBar ?? (want.at ? sectionBarOf(want) : null), then: want.then });
    current = { key: wantKey, req: want, run: r, playingKey: wantKey };
    note(`start ${wantKey} (${reason}) at +${(at - now).toFixed(2)} fade ${fade}`);
  }
  function sectionBarOf(want) {
    const a = arrangement(want.id, want.variant);
    const s = a?.sections.find((x) => x.letter === want.at);
    return s ? s.bar : null;
  }

  // ── ducks: the deepest wins ──
  function setDuck(name, depthDb, { attack = 0.1, release = 0.35, seconds = 0 } = {}) {
    if (!bind() || !duckGain) return;
    const prevMin = Math.min(0, ...ducks.values());
    ducks.set(name, depthDb);
    const min = Math.min(0, ...ducks.values());
    if (min < prevMin) ramp(min, attack);
    clearTimeout(duckTimers.get(name));
    if (seconds > 0) duckTimers.set(name, setTimeout(() => clearDuck(name, { release }), seconds * 1000));
  }
  function clearDuck(name, { release = 0.35 } = {}) {
    if (!ducks.has(name)) return;
    ducks.delete(name);
    clearTimeout(duckTimers.get(name));
    duckTimers.delete(name);
    ramp(Math.min(0, ...ducks.values()), release);
  }
  function ramp(depthDb, secs) {
    if (!ctx || !duckGain) return;
    const g = duckGain.gain, now = ctx.currentTime;
    try {
      g.cancelScheduledValues(now);
      g.setValueAtTime(g.value, now);
      g.linearRampToValueAtTime(depthDb <= -60 ? 0 : dB(depthDb), now + Math.max(0.01, secs));
    } catch { g.value = dB(depthDb); }
  }

  return {
    /** The field layer (director.resolveField); changes settle for 350 ms first. */
    setField(req) {
      const r = req && req.silent ? { silent: true, fade: req.fade ?? 0.04 } : toRequest(req);
      if (!r) return; // no opinion: keep the last valid parent
      if (keyOf(r) === keyOf(field)) return;
      field = r;
      clearTimeout(fieldTimer);
      if (!stableField || !current) { stableField = field; apply('field'); return; }
      fieldTimer = setTimeout(() => { stableField = field; apply('field'); }, STABLE_MS);
    },
    get field() { return field; },
    /** Story hold: 'SILENT', a cue id / request, or null to hand back to the field. */
    hold(k, { fade = null } = {}) {
      const r = toRequest(k);
      if (keyOf(r) === keyOf(hold)) return;
      hold = r;
      holdFade = fade;
      if (r?.silent && fade != null) r.fade = fade;
      if (!r && stableField !== field) { clearTimeout(fieldTimer); stableField = field; }
      apply('hold');
    },
    get held() { return hold; },
    // ── duels ──
    duelStart(req, { shutter = 0.5 } = {}) {
      if (!bind()) { duel = { req: null, silent: true }; return; }
      const r = req && req.silent ? null : toRequest(req);
      duel = { req: r, silent: !r, startAt: ctx.currentTime + shutter, noLossJingle: !!req?.noLossJingle, scripted: !!req?.scripted };
      apply('duel-in');
    },
    duelEvent(kind) {
      if (!duel || !ctx) return;
      if (kind === 'snap') { duel.silent = true; duel.fade = 0.035; apply('duel'); return; } // cut in 35 ms, out through the drain
      if (kind === 'scar') {
        // Let the shield speak, then 33 · Still Standing
        duel.silent = false;
        duel.req = { id: '33', variant: null };
        duel.startAt = ctx.currentTime + 0.55;
        apply('duel-in');
        return;
      }
      if (kind === 'phase' && current?.run && current.run.id === '30' && !current.run.variant) {
        // Standby's phase change: thin to G and bass for four bars
        const r = current.run;
        player.setVariant(r, 'thin');
        const back = r.a.es * r.a.barLen * 5 * 1000;
        setTimeout(() => { if (current?.run === r) player.setVariant(r, null); }, back);
      }
    },
    /** The outcome: the score ends here, before the result jingle. */
    duelOutcome() {
      if (!duel) return;
      duel.silent = true;
      apply('duel');
    },
    get duelJingles() { return duel ? { loss: !duel.noLossJingle && !duel.scripted, win: !duel.scripted } : { loss: true, win: true }; },
    get inDuel() { return !!duel; },
    duelEnd() {
      if (!duel) return;
      duel = null;
      apply('duel-out');
    },
    // ── jingles ──
    jingle(id, { prio = 1 } = {}) {
      if (!bind() || !o.sfxGate() || !hasCue(id)) return false;
      if (jingle && jingle.prio > prio && jingle.run && jPlayer.runs.has(jingle.run)) return false; // a stamp supersedes an item, never the reverse
      if (jingle?.run) jPlayer.retire(jingle.run, 0.02);
      const run = jPlayer.start(id, { at: ctx.currentTime + 0.01, dry: true });
      if (!run) return false;
      run.synth.out.gain.setValueAtTime(run.level, ctx.currentTime);
      jingle = { run, prio };
      setDuck('jingle', -14, { attack: 0.04, release: 0.45, seconds: run.a.seconds + 0.12 });
      ensureTimer();
      tick();
      return true;
    },
    duck: setDuck,
    unduck: clearDuck,
    /** Re-evaluate the gate (mute, music toggle, hidden, resumed context). */
    refresh() { apply('gate'); },
    /** Audition a cue now (debug): it holds the music until stop(). */
    audition(id, variant = null) {
      const r = toRequest(variant ? { id, variant } : id);
      if (!r) return false;
      hold = r;
      if (current?.run) { player.retire(current.run, 0.05); current = null; }
      apply('audition');
      return true;
    },
    stopAll() { player?.stopAll(0.04); jPlayer?.stopAll(0.02); current = null; stopTimer(); },
    get state() {
      return {
        playing: current?.run ? { id: current.run.id, variant: current.run.variant, bar: barOf(current.run) } : null,
        key: current?.key || null, field: keyOf(stableField), hold: keyOf(hold), duel: duel ? (duel.silent ? 'SILENT' : keyOf(duel.req)) : null,
        voices: player?.voices || 0, timer: !!timer, ducks: Object.fromEntries(ducks), log: log.slice(-12),
      };
    },
  };
}
