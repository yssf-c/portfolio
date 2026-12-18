// ═══════════════════════════════════════════════
// AUDIO — chiptune SFX and the score, Web Audio only (no audio files). The
// context is created lazily on the first user gesture (autoplay policies),
// and every call is a safe no-op when audio is unavailable or muted.
//
// The score (js/game/music/*: synth, score, sequencer, director,
// controller; cues in data/music/) plays one cue per moment: a chapter's
// tune, a place's, a duel's, a directed scene's or a deliberate silence.
// Each run has its own short-lived bus, so stopping retires every
// scheduled note and send, and rapid switching can never double a tune.
// The scheduler runs only while something plays; the context is
// suspended while the tab is hidden. Music never delays the game: nothing
// here awaits.
// ═══════════════════════════════════════════════

import { createMaster } from './music/synth.js';
import { createMusicController } from './music/controller.js';
import { duelCue } from './music/director.js';
import { CUES } from '../../data/music/index.js';

let ctx = null;
let master = null;
let musicOut = null;
let tuneBus = null; // pitched reward effects: a silence cuts them with the score
let ambOut = null;  // the ambience bed (js/game/ambience/soundscape.js): under everything, muted with the master
let noiseBuf = null;
let muted = false;
let hushed = false; // a directed hush (the 2026 snap): every effect is held back, in-flight tails cut
const lastPlayed = new Map();

const HAS_WINDOW = typeof window !== 'undefined';
const HAS_DOCUMENT = typeof document !== 'undefined';
const PHONE = HAS_WINDOW && (() => { try { return !!window.matchMedia?.('(pointer: coarse)').matches; } catch { return false; } })();

function ensure() {
  if (ctx) return ctx;
  if (!HAS_WINDOW) return null;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  try {
    ctx = new AC();
    // master level (unchanged) → a transparent safety limiter → speakers
    master = createMaster(ctx, muted ? 0 : MASTER_LEVEL).input;
    musicOut = ctx.createGain();
    musicOut.gain.value = 1;
    musicOut.connect(master);
    tuneBus = ctx.createGain();
    tuneBus.connect(master);
    ambOut = ctx.createGain();
    ambOut.connect(master);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  } catch {
    ctx = null;
  }
  return ctx;
}

const NOTE = (n) => 440 * Math.pow(2, (n - 69) / 12); // MIDI → Hz
const MASTER_LEVEL = 0.5;
const MASTER_RAMP = 0.015; // seconds — a click-free mute / unmute

/** Glide the master volume instead of jumping (jumps click). */
function setMasterLevel(level) {
  if (!master || !ctx) return;
  const g = master.gain, now = ctx.currentTime;
  try {
    g.cancelScheduledValues(now);
    g.setValueAtTime(g.value, now);
    g.linearRampToValueAtTime(level, now + MASTER_RAMP);
  } catch {
    g.value = level;
  }
}

/** Resume a suspended / interrupted (iOS) context, then let the music in. */
function resumeThenStart() {
  if (!ctx) return;
  if (ctx.state === 'suspended' || ctx.state === 'interrupted') {
    try {
      const p = ctx.resume();
      if (p && typeof p.then === 'function') p.then(startMusic).catch(() => {});
    } catch { /* resume unsupported */ }
  } else {
    startMusic();
  }
}

function tone(freq, start, dur, { type = 'square', vol = 0.1, slide = 0, attack = 0.005, dest = master } = {}) {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, start);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * slide), start + dur);
  g.gain.setValueAtTime(0.0001, start);
  g.gain.linearRampToValueAtTime(vol, start + attack);
  g.gain.setValueAtTime(vol, start + Math.max(attack, dur * 0.6));
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  o.connect(g).connect(dest);
  o.start(start);
  o.stop(start + dur + 0.02);
}

function noise(start, dur, { vol = 0.08, freq = 2000, q = 1, type = 'bandpass', sweep = 0, dest = master } = {}) {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  if (sweep) {
    f.frequency.setValueAtTime(freq, start);
    f.frequency.exponentialRampToValueAtTime(Math.max(40, freq * sweep), start + dur);
  }
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, start);
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  src.connect(f).connect(g).connect(dest);
  src.start(start);
  src.stop(start + dur + 0.02);
}

function melody(notes, { type = 'square', vol = 0.09, step = 0.11, bass = null } = {}) {
  const t0 = ctx.currentTime + 0.02;
  const dest = tuneBus || master;
  let t = t0;
  for (const [n, len = 1] of notes) {
    if (n) tone(NOTE(n), t, step * len * 0.95, { type, vol, dest });
    t += step * len;
  }
  if (bass) {
    let tb = t0;
    for (const [n, len = 1] of bass) {
      if (n) tone(NOTE(n), tb, step * len * 0.9, { type: 'triangle', vol: vol * 1.4, dest });
      tb += step * len;
    }
  }
  return t - t0;
}

/** A silence (or a new reward) releases every melodic effect still sounding: cut the bus, open a fresh one. */
function cutTunes(fade = 0.04) {
  if (!ctx || !tuneBus) return;
  const old = tuneBus, t = ctx.currentTime;
  try {
    old.gain.cancelScheduledValues(t);
    old.gain.setValueAtTime(old.gain.value, t);
    old.gain.linearRampToValueAtTime(0, t + Math.max(0.005, fade));
  } catch { old.gain.value = 0; }
  setTimeout(() => { try { old.disconnect(); } catch { /* gone */ } }, (fade + 0.1) * 1000);
  tuneBus = ctx.createGain();
  tuneBus.connect(master);
}

// ── footsteps by surface (js/game/ambience/beds.js surfaceFor) ──
let stepSurface = null; // () → 'grass' | 'stone' | … (set by the ambience)
let lastStep = 0, stepFoot = 0;
const STEP_GAP = 0.085; // seconds: never a machine-gun, even on a run
function footstep(surface) {
  const t = ctx.currentTime;
  if (t - lastStep < STEP_GAP) return;
  lastStep = t;
  stepFoot ^= 1;
  const v = (stepFoot ? 1 : 0.82) * (0.85 + Math.random() * 0.3); // left / right foot, never twice the same
  const f = 0.92 + Math.random() * 0.16;
  switch (surface) {
    case 'grass': noise(t, 0.05, { vol: 0.03 * v, freq: 2600 * f, q: 0.6, sweep: 0.7 }); break;
    case 'stone':
      noise(t, 0.022, { vol: 0.042 * v, freq: 1700 * f, q: 1.4 });
      noise(t + 0.018, 0.016, { vol: 0.014 * v, freq: 3400 * f, q: 1.6 });
      break;
    case 'wood':
      tone(170 * f, t, 0.055, { type: 'sine', vol: 0.05 * v, slide: 0.75 });
      noise(t, 0.02, { vol: 0.02 * v, freq: 1200 * f, q: 1 });
      break;
    case 'sand': noise(t, 0.07, { vol: 0.03 * v, freq: 1500 * f, q: 0.5, type: 'lowpass', sweep: 0.6 }); break;
    case 'snow':
      noise(t, 0.07, { vol: 0.034 * v, freq: 1500 * f, q: 2, sweep: 0.7 });
      noise(t + 0.03, 0.04, { vol: 0.016 * v, freq: 2600 * f, q: 3 });
      break;
    case 'ice':
      noise(t, 0.025, { vol: 0.02 * v, freq: 4200 * f, q: 1.2 });
      tone(2400 * f, t, 0.03, { type: 'sine', vol: 0.006 * v });
      break;
    case 'metal':
      noise(t, 0.03, { vol: 0.03 * v, freq: 3000 * f, q: 2.5 });
      tone(520 * f, t, 0.035, { type: 'triangle', vol: 0.016 * v, slide: 0.9 });
      break;
    case 'soft': noise(t, 0.035, { vol: 0.03 * v, freq: 520 * f, q: 0.7, type: 'lowpass' }); break;
    case 'splash':
      noise(t, 0.12, { vol: 0.05 * v, freq: 1800 * f, q: 0.6, sweep: 0.5 });
      tone(600 * f, t + 0.03, 0.05, { type: 'sine', vol: 0.012 * v, slide: 1.6 });
      break;
    case 'paddle': noise(t, 0.22, { vol: 0.035 * v, freq: 900 * f, q: 0.6, type: 'lowpass', sweep: 0.6 }); break;
    default: noise(t, 0.03, { vol: 0.035 * v, freq: 900 * f, q: 0.8 }); // the plain tick ('dirt', or no surface)
  }
}

const SOUNDS = {
  // a stamp's fallback when the score can't play 37 · Fresh Ink
  stamp: () => melody([[74], [81], [86, 3]], { type: 'triangle', step: 0.1, vol: 0.07, bass: [[50, 5]] }),
  // NOTES: a pencil scratch and two soft notes (a clue written down)
  note: () => { const t = ctx.currentTime; noise(t, 0.09, { vol: 0.03, freq: 2400, q: 1.4, sweep: 0.6 }); tone(880, t + 0.08, 0.14, { type: 'triangle', vol: 0.04 }); tone(1175, t + 0.2, 0.22, { type: 'triangle', vol: 0.035 }); },
  // a thread comes together: a rising four-note figure
  solve: () => melody([[69], [73], [76], [81, 3]], { type: 'triangle', step: 0.11, vol: 0.06, bass: [[45, 5]] }),
  // a bicycle bell, rung once with a beak (Amsterdam): two bright strikes
  bell: () => { const t = ctx.currentTime; for (const d of [0, 0.11]) { tone(2637, t + d, 0.32, { type: 'sine', vol: 0.045 }); tone(3951, t + d, 0.18, { type: 'sine', vol: 0.02 }); } },
  // a scored duel's entrance: a short noise swipe under the shutter
  swipe: () => noise(ctx.currentTime, 0.28, { vol: 0.07, freq: 600, q: 0.6, sweep: 6 }),
  // a footstep on whatever Youssef stands on (setStepSurface); the plain tick without one
  step: () => footstep(stepSurface ? stepSurface() : null),
  // wings: a few soft beats as birds lift off together
  flutter: () => { const t = ctx.currentTime; for (let i = 0; i < 4; i++) noise(t + i * 0.055 + Math.random() * 0.02, 0.05, { vol: 0.03 - i * 0.005, freq: 1300 + Math.random() * 500, q: 0.7 }); },
  bump: () => tone(110, ctx.currentTime, 0.08, { type: 'square', vol: 0.06, slide: 0.7 }),
  // Chapter 6: the walking boot's slow thud, and a footstep that lands heavier
  thud: () => { const t = ctx.currentTime; tone(70, t, 0.12, { type: 'sine', vol: 0.09, slide: 0.6 }); noise(t, 0.05, { vol: 0.03, freq: 300, q: 0.7 }); },
  heavy: () => { const t = ctx.currentTime; noise(t, 0.06, { vol: 0.07, freq: 420, q: 0.8 }); tone(82, t, 0.09, { type: 'sine', vol: 0.06, slide: 0.7 }); },
  // Chapter 4: the wind's whistle down the Caminito gorge, then the gust itself
  whistle: () => { const t = ctx.currentTime; tone(1180, t, 0.35, { type: 'sine', vol: 0.035, slide: 1.35 }); tone(1560, t + 0.3, 0.3, { type: 'sine', vol: 0.03, slide: 0.8 }); },
  gust: () => { const t = ctx.currentTime; noise(t, 0.5, { vol: 0.08, freq: 700, q: 0.5 }); noise(t + 0.2, 0.6, { vol: 0.06, freq: 420, q: 0.6 }); },
  rustle: () => {
    const t = ctx.currentTime;
    noise(t, 0.09, { vol: 0.07, freq: 4200, q: 0.7 });
    noise(t + 0.06, 0.08, { vol: 0.05, freq: 3200, q: 0.7 });
  },
  blip: () => tone(NOTE(84), ctx.currentTime, 0.025, { type: 'square', vol: 0.03 }),
  // the tunnel's last-five-second warning: the blip, with its own −6 dB room
  tick: () => tone(NOTE(84), ctx.currentTime, 0.025, { type: 'square', vol: 0.03 }),
  cursor: () => tone(NOTE(88), ctx.currentTime, 0.04, { type: 'square', vol: 0.05 }),
  select: () => { tone(NOTE(79), ctx.currentTime, 0.05, { vol: 0.06 }); tone(NOTE(86), ctx.currentTime + 0.05, 0.07, { vol: 0.06 }); },
  // a hit / success in a minigame, a panel opening (the select chime, softer)
  confirm: () => { tone(NOTE(84), ctx.currentTime, 0.04, { vol: 0.05 }); tone(NOTE(91), ctx.currentTime + 0.04, 0.06, { vol: 0.05 }); },
  open: () => tone(NOTE(76), ctx.currentTime, 0.06, { type: 'triangle', vol: 0.05 }),
  back: () => { tone(NOTE(81), ctx.currentTime, 0.05, { vol: 0.05 }); tone(NOTE(74), ctx.currentTime + 0.05, 0.07, { vol: 0.05 }); },
  fly: () => {
    const t = ctx.currentTime;
    tone(220, t, 0.45, { type: 'sawtooth', vol: 0.04, slide: 4 });
    noise(t, 0.5, { vol: 0.06, freq: 1200, q: 0.5, type: 'lowpass' });
  },
  land: () => noise(ctx.currentTime, 0.18, { vol: 0.08, freq: 500, q: 0.6, type: 'lowpass' }),
  encounter: () => melody([[76], [79], [83, 2]], { step: 0.06, vol: 0.05 }),
  save: () => melody([[72], [76], [79], [84, 2]], { step: 0.08, vol: 0.06 }),
  horn: () => { tone(NOTE(50), ctx.currentTime, 0.6, { type: 'sawtooth', vol: 0.05 }); tone(NOTE(57), ctx.currentTime, 0.6, { type: 'triangle', vol: 0.06 }); },
  levelUp: () => melody([[72], [76], [79], [72], [76], [79], [84, 3]], { step: 0.07, vol: 0.07 }),
  // An original "item get" jingle: rising arpeggio, a hop, and a held top note
  itemGet: () => melody(
    [[76], [79], [84], [0], [81], [84], [88, 4]],
    { step: 0.1, vol: 0.08, bass: [[48, 3], [0], [53, 2], [55, 2], [48, 1]] },
  ),
  region: () => melody(
    [[72], [76], [79], [84, 2], [83], [79], [81], [86, 2], [84], [88], [91, 5]],
    { step: 0.1, vol: 0.08, bass: [[48, 3], [55, 2], [53, 3], [50, 2], [48, 6]] },
  ),
  master: () => melody(
    [[72], [72], [79], [79], [81], [84], [83, 2], [79], [84], [88], [86], [91, 2], [88], [96, 6]],
    { step: 0.11, vol: 0.08, bass: [[48, 4], [53, 4], [55, 4], [48, 8]] },
  ),
  // Mirrorless camera: front curtain, tiny high tick, rear curtain
  shutter: () => {
    const t = ctx.currentTime;
    noise(t, 0.03, { vol: 0.1, freq: 3600, q: 1.1 });
    tone(NOTE(100), t + 0.004, 0.012, { type: 'square', vol: 0.035 });
    noise(t + 0.065, 0.035, { vol: 0.08, freq: 2400, q: 1.1 });
    tone(NOTE(96), t + 0.07, 0.01, { type: 'square', vol: 0.025 });
  },
  // Two soft munches, then a cosy three-note chime
  eat: () => {
    const t = ctx.currentTime;
    noise(t, 0.05, { vol: 0.07, freq: 700, q: 0.8, type: 'lowpass' });
    noise(t + 0.11, 0.05, { vol: 0.06, freq: 650, q: 0.8, type: 'lowpass' });
    tone(NOTE(76), t + 0.24, 0.08, { type: 'triangle', vol: 0.08 });
    tone(NOTE(79), t + 0.32, 0.08, { type: 'triangle', vol: 0.08 });
    tone(NOTE(84), t + 0.4, 0.2, { type: 'triangle', vol: 0.08 });
    tone(NOTE(96), t + 0.4, 0.12, { type: 'sine', vol: 0.02 });
  },
  // Adventurous rising brass: square lead over a marching triangle bass
  questStart: () => melody(
    [[67], [72], [76], [79], [84, 4]],
    { type: 'square', step: 0.09, vol: 0.055, bass: [[48, 2], [55, 2], [60, 4]] },
  ),
  // Warm "quest cleared" fanfare (original phrase)
  questDone: () => melody(
    [[67], [72], [76], [79, 2], [77], [76], [77], [81, 2], [79], [84, 5]],
    { type: 'square', step: 0.1, vol: 0.065, bass: [[48, 4], [53, 4], [55, 2], [48, 6]] },
  ),
  // The noon gun from the Citadel: a deep thump and a rolling echo
  boom: () => {
    const t = ctx.currentTime;
    noise(t, 0.5, { vol: 0.16, freq: 180, q: 0.5, type: 'lowpass' });
    tone(NOTE(31), t, 0.45, { type: 'sine', vol: 0.12, slide: 0.5 });
    noise(t + 0.35, 0.7, { vol: 0.05, freq: 140, q: 0.4, type: 'lowpass' });
  },
  // Plunge: falling wash of noise, then bubbly rising droplets
  splash: () => {
    const t = ctx.currentTime;
    noise(t, 0.35, { vol: 0.12, freq: 2600, q: 0.7, sweep: 0.2 });
    noise(t, 0.18, { vol: 0.07, freq: 500, q: 0.6, type: 'lowpass' });
    tone(NOTE(79), t + 0.12, 0.06, { type: 'sine', vol: 0.05, slide: 1.8 });
    tone(NOTE(86), t + 0.2, 0.05, { type: 'sine', vol: 0.045, slide: 1.8 });
    tone(NOTE(83), t + 0.27, 0.05, { type: 'sine', vol: 0.04, slide: 1.8 });
    tone(NOTE(91), t + 0.33, 0.04, { type: 'sine', vol: 0.035, slide: 1.6 });
  },
  // Scenic viewpoint discovered: sparkling high arpeggio with a soft echo
  photoSpot: () => {
    melody([[84], [88], [91], [96, 3]], { type: 'triangle', step: 0.055, vol: 0.06 });
    const t = ctx.currentTime + 0.2;
    tone(NOTE(100), t, 0.05, { type: 'sine', vol: 0.02 });
    tone(NOTE(103), t + 0.06, 0.08, { type: 'sine', vol: 0.016 });
  },
  // ── Duel (story battle) ──
  // Battle start: a frantic chromatic run, a rising minor arpeggio and a held
  // stab over a pulsing low bass — the "something's blocking your path!" cue
  battleStart: () => {
    const t = ctx.currentTime;
    noise(t, 0.28, { vol: 0.07, freq: 600, q: 0.6, sweep: 6 });
    melody(
      [[69, 0.5], [70, 0.5], [71, 0.5], [72, 0.5], [69], [72], [76], [81], [0], [80], [81, 4]],
      { type: 'square', step: 0.075, vol: 0.06, bass: [[45, 2], [45, 2], [45, 2], [44, 2], [45, 5]] },
    );
  },
  // Attack hit: a short square drop with a crunchy noise thump underneath
  hit: () => {
    const t = ctx.currentTime;
    tone(NOTE(76), t, 0.09, { type: 'square', vol: 0.08, slide: 0.35 });
    noise(t, 0.12, { vol: 0.12, freq: 900, q: 0.7, type: 'lowpass', sweep: 0.3 });
    noise(t + 0.01, 0.05, { vol: 0.06, freq: 3800, q: 1.2 });
  },
  // Critical: a sharp high snap, a heavy body blow, then a low rolling rumble
  critHit: () => {
    const t = ctx.currentTime;
    noise(t, 0.04, { vol: 0.16, freq: 5200, q: 1.6 });
    tone(NOTE(91), t, 0.03, { type: 'square', vol: 0.06, slide: 0.5 });
    tone(NOTE(64), t + 0.03, 0.18, { type: 'square', vol: 0.09, slide: 0.25 });
    noise(t + 0.03, 0.22, { vol: 0.16, freq: 700, q: 0.6, type: 'lowpass', sweep: 0.2 });
    tone(NOTE(31), t + 0.08, 0.55, { type: 'triangle', vol: 0.12, slide: 0.7 });
    noise(t + 0.12, 0.5, { vol: 0.06, freq: 180, q: 0.7, type: 'lowpass' });
  },
  // Chapter 5's push-off (js/ui/duel.js run()): a crack like a broomstick
  // breaking. Dry and short, no rumble: the sound drops out right after it
  heelSnap: () => {
    const t = ctx.currentTime;
    noise(t, 0.018, { vol: 0.2, freq: 3000, q: 0.9, type: 'highpass' });
    tone(NOTE(43), t, 0.07, { type: 'sine', vol: 0.12, slide: 0.55 });
    noise(t + 0.004, 0.05, { vol: 0.1, freq: 1100, q: 1.4, sweep: 0.45 });
    noise(t + 0.03, 0.012, { vol: 0.08, freq: 4200, q: 1.2 });
  },
  // A terminal's boarding chime, far above (two soft notes; the only sound after the snap)
  boarding: () => {
    const t = ctx.currentTime;
    tone(NOTE(76), t, 0.9, { type: 'sine', vol: 0.018, attack: 0.03 });
    tone(NOTE(72), t + 0.55, 1.3, { type: 'sine', vol: 0.016, attack: 0.03 });
    tone(NOTE(88), t, 0.5, { type: 'sine', vol: 0.004, attack: 0.03 });
  },
  // BREAK: composure shatters — a bright crack, glassy splinters falling,
  // then (after the freeze-frame) one low thud as the guard drops
  break: () => {
    const t = ctx.currentTime;
    noise(t, 0.03, { vol: 0.15, freq: 6400, q: 2 });
    tone(NOTE(96), t, 0.05, { type: 'square', vol: 0.05, slide: 0.6 });
    for (const [i, n] of [88, 84, 79, 76].entries()) {
      const d = 0.03 + i * 0.045;
      tone(NOTE(n), t + d, 0.12, { type: 'triangle', vol: 0.05 - i * 0.008 });
      noise(t + d, 0.03, { vol: 0.05, freq: 4800 - i * 700, q: 3 });
    }
    tone(NOTE(36), t + 0.14, 0.4, { type: 'triangle', vol: 0.13, slide: 0.6 });
    noise(t + 0.14, 0.3, { vol: 0.1, freq: 260, q: 0.6, type: 'lowpass', sweep: 0.3 });
  },
  // Blackout: a poignant four-note descent that settles into a low hum
  faint: () => {
    melody(
      [[76, 2], [72, 2], [69, 2], [64, 6]],
      { type: 'square', step: 0.13, vol: 0.055, bass: [[45, 6], [40, 6]] },
    );
    tone(NOTE(52), ctx.currentTime + 0.8, 0.9, { type: 'triangle', vol: 0.05, slide: 0.5 });
  },
  // Recovery: a warm, original five-note "all patched up" chime
  heal: () => {
    melody(
      [[72], [79], [77], [81], [84, 4]],
      { type: 'triangle', step: 0.13, vol: 0.075, bass: [[48, 2], [53, 2], [55, 4]] },
    );
    const t = ctx.currentTime + 0.54;
    tone(NOTE(96), t, 0.1, { type: 'sine', vol: 0.025 });
    tone(NOTE(100), t + 0.1, 0.16, { type: 'sine', vol: 0.02 });
  },
  // Power-up: a rising square sweep under a quick sparkle arpeggio (attack boost / Arc synergy)
  buff: () => {
    const t = ctx.currentTime;
    tone(NOTE(60), t, 0.32, { type: 'square', vol: 0.045, slide: 2 });
    tone(NOTE(72), t + 0.06, 0.05, { type: 'triangle', vol: 0.05 });
    tone(NOTE(76), t + 0.11, 0.05, { type: 'triangle', vol: 0.05 });
    tone(NOTE(79), t + 0.16, 0.05, { type: 'triangle', vol: 0.05 });
    tone(NOTE(84), t + 0.21, 0.12, { type: 'triangle', vol: 0.06 });
    tone(NOTE(96), t + 0.24, 0.06, { type: 'sine', vol: 0.025 });
    tone(NOTE(100), t + 0.3, 0.1, { type: 'sine', vol: 0.02 });
  },
  // Guard: a bright metallic clank, then a ringing two-partial harmonic chime
  shield: () => {
    const t = ctx.currentTime;
    noise(t, 0.05, { vol: 0.08, freq: 4800, q: 4 });
    tone(NOTE(81), t, 0.05, { type: 'square', vol: 0.04 });
    tone(NOTE(88), t + 0.03, 0.42, { type: 'triangle', vol: 0.06 });
    tone(NOTE(95), t + 0.03, 0.34, { type: 'sine', vol: 0.03 });
    tone(NOTE(100), t + 0.05, 0.22, { type: 'sine', vol: 0.015 });
  },
  // Trainer-defeated victory fanfare (original phrase): bright triplet run-up, a march, a held tonic
  victory: () => melody(
    [[67, 0.5], [67, 0.5], [67, 0.5], [72, 1.5], [0, 0.5], [71], [72], [74], [76, 2], [74], [76], [79, 2], [77], [76], [74], [72, 5]],
    { type: 'square', step: 0.1, vol: 0.065, bass: [[48, 3], [55, 2], [53, 3], [55, 3], [48, 3], [43, 2], [48, 4]] },
  ),
};


// Pitched SFX that would be a tune of their own: they never sneak through a
// directed silence (the score's quiet windows own their tails)
const TUNEFUL = new Set(['region', 'heal', 'levelUp', 'itemGet', 'victory', 'faint', 'questDone', 'master', 'questStart', 'stamp']);
// Long jingles duck the score −14 dB for their length (seconds)
const DUCK = {
  itemGet: 1.4, region: 1.8, master: 2.4, levelUp: 0.9, save: 0.6, questStart: 0.8, questDone: 1.6,
  battleStart: 0.4, faint: 2.2, heal: 1.4, victory: 2.2,
};
// Gameplay sounds that must read: −6 dB under them (25 ms in, 200 ms out)
const SFX_DUCK = { gust: 0.8, whistle: 0.7, shutter: 0.12, hit: 0.15, critHit: 0.6, break: 0.6, horn: 0.6, boom: 1.0, tick: 0.025 };
// Score one-shots that replace pitched effects (36 item · 37 stamp): one reward lane, stamp 3 > item 2 > the rest 1
const JINGLE = { itemGet: ['36', 2], stamp: ['37', 3] };
// The other melodic rewards share that lane (priority, seconds held)
const REWARD = { levelUp: [1, 0.9], questStart: [1, 0.8], questDone: [1, 1.6], heal: [1, 1.4], region: [1, 1.8], master: [1, 2.4] };

let musicEnabled = true;

function isHidden() {
  return HAS_DOCUMENT && document.visibilityState === 'hidden';
}
function canPlayMusic() {
  return musicEnabled && !muted && !!ctx && ctx.state === 'running' && !isHidden();
}

const music = createMusicController({
  ctx: () => ctx,
  musicOut: () => musicOut,
  jingleOut: () => master,
  gate: canPlayMusic,
  sfxGate: () => !muted && !!ctx && ctx.state === 'running' && !isHidden(),
  budget: PHONE ? 8 : 12,
  onSilence: (fade) => { cutTunes(fade); cancelLater(); },
});

// Delayed rewards (a level-up after its card): a stamp or a quiet transition cancels them
const laterTimers = new Set();
function cancelLater() { for (const t of laterTimers) clearTimeout(t); laterTimers.clear(); }

function startMusic() { if (ctx) music.refresh(); }
function stopMusic() { if (ctx) music.refresh(); }

/** A directed silence, a silent field or the duel's own quiet holds the stage right now (the controller's one decision). */
function silentWindow() {
  return music.silent;
}

if (HAS_DOCUMENT && typeof document.addEventListener === 'function') {
  document.addEventListener('visibilitychange', () => {
    if (isHidden()) {
      stopMusic();
      // Free the audio thread (and battery) while nobody is listening
      if (ctx && ctx.state === 'running' && typeof ctx.suspend === 'function') {
        try { ctx.suspend().catch(() => {}); } catch { /* unsupported */ }
      }
    } else if (ctx && !muted) {
      resumeThenStart();
    }
  });
}

// Debug audition: ?cue=<id> (or <id>:<variant>) plays that cue from the first gesture
let auditionCue = null;
try { auditionCue = HAS_WINDOW ? new URLSearchParams(window.location?.search || '').get('cue') : null; } catch { auditionCue = null; }

let dialogTimer = 0;
let dialogOpen = false;
let transitOn = false;

// one reused { ctx, out } for the ambience (no object per call)
const AMB_LINK = { get ctx() { return ctx; }, get out() { return ambOut; } };

export const audio = {
  unlock() {
    if (!ensure()) return;
    resumeThenStart();
    if (auditionCue) {
      const [id, v = null] = auditionCue.split(':');
      auditionCue = null;
      music.audition(id, v);
    }
  },
  get muted() { return muted; },
  setMuted(m) {
    muted = !!m;
    setMasterLevel(muted || hushed ? 0 : MASTER_LEVEL);
    if (muted) stopMusic(); else resumeThenStart();
  },
  get musicEnabled() { return musicEnabled; },
  setMusicEnabled(enabled) {
    musicEnabled = !!enabled;
    if (musicEnabled) resumeThenStart(); else stopMusic();
  },
  /** The field cue request (js/game/music/director.js resolveField), a cue id or a legacy region name. */
  get region() { return music.field ? (music.field.silent ? 'SILENT' : music.field.id) : null; },
  setRegion(key) { music.setField(key); },
  get held() { return music.held ? (music.held.silent ? 'SILENT' : music.held.id) : null; },
  /**
   * Pin the music for a story beat: a cue id ('16', '11-tea', '38'),
   * 'SILENT' (sound effects still play) or null to hand back to the field.
   */
  hold(key, opts) { music.hold(key, opts); },
  // ── duels (js/ui/duel.js) ──
  /** A duel opens: its theme (by foe id) starts on the shutter reveal. */
  duelStart(foeId, { scripted = false, shutter = 0.5, quietWin = false } = {}) {
    ensure();
    music.duelStart(duelCue(foeId, { scripted }), { shutter, foe: foeId, quietWin });
  },
  /** The won/lost branch begins (once, muted or not): the score stops in 40 ms, then 34 · 35 unless the scene wants none. */
  duelOutcome(result) { ensure(); return music.duelOutcome(result); },
  /** Duel text on screen (true) or a decision / the close (false): −3 dB narration. */
  narration(on) { music.narration(!!on); },
  /** A plane, train or boat leaves (true) / lands (false): 350 ms down, the destination's A at the arrival. */
  transit(on) { ensure(); transitOn = !!on; music.transit(!!on); },
  /** A night sight's line (aurora · orca · sahara) sings its local tune on glass; null restores. */
  sight(id) { music.sight(id); },
  /** A one-time section jump on the running cue (03's DELAYED board). */
  once(token, req) { return music.jumpOnce(token, req); },
  /**
   * A directed hush (the 2026 snap): true takes the whole mix to nothing
   * `fade` s after `delay` s (what is already sounding is cut, not left to
   * ring) and holds every effect back; false brings the mix back over `fade`.
   * The duel releases it when it closes, so a hush never outlives its scene.
   */
  hush(on, { fade = 0.04, delay = 0 } = {}) {
    hushed = !!on;
    if (!ctx || !master) return;
    const g = master.gain, now = ctx.currentTime, at = now + Math.max(0, delay);
    const to = hushed || muted ? 0 : MASTER_LEVEL;
    try {
      g.cancelScheduledValues(now);
      g.setValueAtTime(g.value, now);
      if (at > now) g.setValueAtTime(g.value, at);
      g.linearRampToValueAtTime(to, at + Math.max(0.005, fade));
    } catch { g.value = to; }
  },
  get hushed() { return hushed; },
  /** 'snap' (cut in 35 ms) · 'scar' (33 · Still Standing) · 'phase' (Standby thins). */
  duelEvent(kind) { music.duelEvent(kind); },
  /** The duel closed (win, loss, retry or interruption): the field comes back. */
  duelEnd() { music.duelEnd(); },
  /** Dialogue box open / closed: the score dips −5 dB (100 ms in, back 350 ms after close). */
  dialog(open) {
    dialogOpen = !!open;
    clearTimeout(dialogTimer);
    if (open) music.duck('dialog', -5, { attack: 0.1 });
    else dialogTimer = setTimeout(() => music.unduck('dialog', { release: 0.35 }), 350);
  },
  // ── ambience (js/game/ambience/*) ──
  /** The bed's way out: { ctx, out } once the context runs (never creates one before a gesture), else null. */
  ambient() { return ctx && ambOut && ctx.state === 'running' ? AMB_LINK : null; },
  /** What the score is doing, for the bed's level: 'off' | 'duel' | 'transit' | 'directed' | 'quiet' | 'score'. */
  get mood() {
    if (muted || !ctx || ctx.state !== 'running' || isHidden()) return 'off';
    if (music.inDuel) return 'duel';
    if (transitOn) return 'transit';
    if (music.held?.silent) return 'directed';
    if (!musicEnabled || music.silent) return 'quiet';
    return 'score';
  },
  /** A dialogue box is open (the bed dips with the score). */
  get dialogOpen() { return dialogOpen; },
  /** Linger: the score thins to the bed (−12 dB over 2.5 s), and comes back over 1.2 s. */
  linger(on) {
    if (!ctx) return;
    if (on) music.duck('linger', -12, { attack: 2.5 });
    else music.unduck('linger', { release: 1.2 });
  },
  /** Footsteps follow the ground: fn() → a surface id (js/game/ambience/beds.js), or null for the plain tick. */
  setStepSurface(fn) { stepSurface = typeof fn === 'function' ? fn : null; },
  play(name, minGapMs = 0) {
    if (muted || hushed || !SOUNDS[name] && !JINGLE[name]) return;
    if (!ensure() || ctx.state !== 'running') return;
    const now = performance.now();
    if (minGapMs && now - (lastPlayed.get(name) || 0) < minGapMs) return;
    lastPlayed.set(name, now);
    try {
      if (music.inDuel && (name === 'victory' || name === 'faint')) {
        // the outcome (sent by the duel itself) owns the result tune: these effects never play over it
        music.duelOutcome(name === 'victory' ? 'won' : 'lost');
        return;
      }
      if (TUNEFUL.has(name) && silentWindow()) return;
      if (name === 'battleStart' && music.inDuel) {
        // scored duels enter on the shutter with a short noise swipe, not a pitched intro (31 · Not Yet: neither)
        if (!music.duelState?.scripted) SOUNDS.swipe();
        return;
      }
      if (JINGLE[name]) {
        const ok = music.jingle(JINGLE[name][0], { prio: JINGLE[name][1] });
        if (ok === true && name === 'stamp') cancelLater();
        if (ok === true || ok === 'rejected') return; // a rejected reward never falls back to the old melody
        if (!music.rewardOk(JINGLE[name][1])) return;
      }
      if (REWARD[name]) {
        if (!music.rewardOk(REWARD[name][0])) return;
        music.rewardTaken(REWARD[name][0], REWARD[name][1]);
      }
      if (!SOUNDS[name]) return;
      if (TUNEFUL.has(name)) cutTunes(0.02);
      SOUNDS[name]();
      if (name === 'boom') music.partDip('answer', 1.05, { id: '05' }); // the noon boom: 05's answer steps aside
      if (DUCK[name]) music.duck(`sfx:${name}`, -14, { attack: 0.04, release: 0.45, seconds: DUCK[name] });
      if (SFX_DUCK[name]) music.duck(`sfx:${name}`, -6, { attack: 0.025, release: 0.2, seconds: SFX_DUCK[name] + 0.025 });
    } catch { /* ignore audio glitches */ }
  },
  /** Play a reward after `ms` unless a stamp or a silence comes first. */
  later(name, ms) {
    const t = setTimeout(() => { laterTimers.delete(t); audio.play(name); }, ms);
    laterTimers.add(t);
  },
  /** Debug: audition any cue by id, see what plays and why. */
  music: {
    play(id, variant = null) { audio.unlock(); return music.audition(String(id), variant); },
    stop() { music.hold(null); },
    list() { return Object.entries(CUES).map(([id, c]) => `${id} · ${c.title}${c.variants ? ` [${Object.keys(c.variants).join(', ')}]` : ''}`); },
    get state() { return music.state; },
  },
};
