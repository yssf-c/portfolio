// ═══════════════════════════════════════════════
// AUDIO — 8-bit chiptune SFX with the Web Audio
// API. No audio files. The context is created
// lazily on the first user gesture (autoplay
// policies), and every call is a safe no-op
// when audio is unavailable or muted.
//
// Also plays gentle looping 8-bit overworld BGM
// per region (CANADA / EUROPE / ALPS / MOROCCO)
// via a lookahead scheduler that only runs while
// music is enabled, unmuted and the tab visible.
// Each BGM run gets its own short-lived bus, so
// stopping cuts every already-scheduled note and
// rapid toggles can never double the melody. The
// context is suspended while the tab is hidden.
// ═══════════════════════════════════════════════

let ctx = null;
let master = null;
let noiseBuf = null;
let muted = false;
const lastPlayed = new Map();

const HAS_WINDOW = typeof window !== 'undefined';
const HAS_DOCUMENT = typeof document !== 'undefined';

function ensure() {
  if (ctx) return ctx;
  if (!HAS_WINDOW) return null;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  try {
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : MASTER_LEVEL;
    master.connect(ctx.destination);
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

/** Resume a suspended / interrupted (iOS) context, then (re)start the BGM. */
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
  let t = t0;
  for (const [n, len = 1] of notes) {
    if (n) tone(NOTE(n), t, step * len * 0.95, { type, vol });
    t += step * len;
  }
  if (bass) {
    let tb = t0;
    for (const [n, len = 1] of bass) {
      if (n) tone(NOTE(n), tb, step * len * 0.9, { type: 'triangle', vol: vol * 1.4 });
      tb += step * len;
    }
  }
}

const SOUNDS = {
  step: () => noise(ctx.currentTime, 0.03, { vol: 0.035, freq: 900, q: 0.8 }),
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
  cursor: () => tone(NOTE(88), ctx.currentTime, 0.04, { type: 'square', vol: 0.05 }),
  select: () => { tone(NOTE(79), ctx.currentTime, 0.05, { vol: 0.06 }); tone(NOTE(86), ctx.currentTime + 0.05, 0.07, { vol: 0.06 }); },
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

// Long jingles briefly duck the BGM (seconds to hold it down)
const DUCK = {
  itemGet: 1.4, region: 1.8, master: 2.4, levelUp: 0.9, save: 0.6, questStart: 0.8, questDone: 1.6,
  battleStart: 1.4, faint: 2.2, heal: 1.4, victory: 2.2,
};

// ═══════════════════════════════════════════════
// BGM — tiny looping motifs per region.
// Notes are [midi, lengthInSteps]; 0 = rest.
// Lead + bass totals must equal `steps`.
// ═══════════════════════════════════════════════
const MOTIFS = {
  // Cosy C-major pentatonic hometown stroll
  CANADA: {
    step: 0.3, steps: 32, bar: 8,
    lead: { type: 'triangle', vol: 0.05, gate: 0.85 },
    bass: { vol: 0.045, gate: 0.8 },
    leadNotes: [
      [76], [79], [81, 2], [79], [76], [74, 2],
      [72], [74], [76, 2], [79, 2], [76, 2],
      [81], [79], [76, 2], [74], [76], [79, 2],
      [81], [79], [76], [74], [72, 4],
    ],
    bassNotes: [
      [48, 2], [55, 2], [48, 2], [55, 2],
      [45, 2], [52, 2], [45, 2], [52, 2],
      [41, 2], [48, 2], [41, 2], [48, 2],
      [43, 2], [50, 2], [48, 4],
    ],
  },
  // Jaunty G-major continental travel tune
  EUROPE: {
    step: 0.22, steps: 32, bar: 8,
    lead: { type: 'square', vol: 0.03, gate: 0.7, double: 'triangle' },
    bass: { vol: 0.042, gate: 0.6 },
    leadNotes: [
      [74], [71], [67], [71], [74, 2], [79, 2],
      [78], [76], [74], [72], [71, 2], [69, 2],
      [71], [72], [74], [76], [74], [71], [67, 2],
      [69], [71], [72], [69], [67, 4],
    ],
    bassNotes: [
      [43], [50], [43], [50], [43], [50], [43], [50],
      [38], [45], [38], [45], [38], [45], [38], [45],
      [36], [43], [36], [43], [36], [43], [36], [43],
      [38], [45], [38], [45], [43], [50], [43], [50],
    ],
  },
  // Crystalline D-major alpine music box
  ALPS: {
    step: 0.26, steps: 32, bar: 8,
    lead: { type: 'triangle', vol: 0.045, gate: 0.55, chime: true },
    bass: { vol: 0.04, gate: 0.95 },
    leadNotes: [
      [86], [81], [78], [81], [86], [88], [90, 2],
      [88], [86], [83], [86], [81, 2], [78, 2],
      [79], [83], [86], [91], [90], [88], [86, 2],
      [88], [90], [88], [85], [86, 4],
    ],
    bassNotes: [[50, 8], [47, 8], [43, 8], [45, 4], [50, 4]],
  },
  // E Hijaz (Phrygian dominant): E F G# A B C D E — for Larache & Rabat
  MOROCCO: {
    step: 0.24, steps: 32, bar: 8,
    lead: { type: 'square', vol: 0.03, gate: 0.8, double: 'triangle' },
    bass: { vol: 0.048, gate: 0.7 },
    perc: 'D..T.TD.', // dum / tek hand-drum pattern per bar
    leadNotes: [
      [64], [65], [68, 2], [69], [68], [65], [64],
      [68], [69], [71, 2], [72], [71], [69], [68],
      [71], [72], [74], [76], [77], [76], [74], [72],
      [71], [69], [68], [69], [65, 2], [64, 2],
    ],
    bassNotes: [
      [40, 2], [47], [40], [40, 2], [47, 2],
      [40, 2], [47], [40], [40, 2], [47, 2],
      [45, 2], [52], [45], [45, 2], [52, 2],
      [40, 2], [47], [40], [41, 2], [40, 2],
    ],
  },
  // Arena night (Chapter 5): a driving A-minor organ riff over a stomp-stomp-clap
  ARENA: {
    step: 0.15, steps: 32, bar: 8,
    lead: { type: 'square', vol: 0.03, gate: 0.6, double: 'triangle' },
    bass: { vol: 0.05, gate: 0.5 },
    perc: 'D.D.T...',
    leadNotes: [
      [69], [0], [72], [76], [0], [74], [72], [69],
      [67], [0], [69, 2], [0, 2], [64, 2],
      [69], [0], [72], [76], [0], [79], [76], [74],
      [72], [74], [76, 2], [0, 4],
    ],
    bassNotes: [
      [45, 2], [45, 2], [57, 2], [45, 2],
      [43, 2], [43, 2], [55, 2], [43, 2],
      [41, 2], [41, 2], [53, 2], [41, 2],
      [40, 2], [40, 2], [52, 2], [44, 2],
    ],
  },
};

// Flatten [note, len] lists into per-step event slots once at load
function toSlots(notes, steps) {
  const slots = new Array(steps).fill(null);
  let i = 0;
  for (const [n, len = 1] of notes) {
    if (n && i < steps) slots[i] = { n, len, hz: NOTE(n) };
    i += len;
  }
  return slots;
}
for (const m of Object.values(MOTIFS)) {
  m.leadSlots = toSlots(m.leadNotes, m.steps);
  m.bassSlots = toSlots(m.bassNotes, m.steps);
}

const MUSIC_LEVEL = 1;       // bus gain when playing (voices carry their own low vols)
const TICK_MS = 150;         // scheduler wake-up interval
const LOOKAHEAD = 0.4;       // seconds of notes scheduled ahead

let musicEnabled = true;
let region = null;
let pendingRegion = null;
let musicBus = null;     // fresh per BGM run: musicBus → musicFilter → master
let musicFilter = null;
let timer = 0;
let nextTime = 0;
let stepIdx = 0;
let duckUntil = 0;
// Story hold (audio.hold): a motif the story pins over the map's music, or
// 'SILENT' — silence as a cue. `wanted` is the map's own region meanwhile.
let held = null;
let wanted = null;

function isHidden() {
  return HAS_DOCUMENT && document.visibilityState === 'hidden';
}

function canPlayMusic() {
  return musicEnabled && !muted && held !== 'SILENT' && !!region && !!ctx && ctx.state === 'running' && !isHidden();
}

function ensureMusicBus() {
  if (musicBus || !ctx) return musicBus;
  try {
    if (!musicFilter) {
      // soft lowpass keeps squares mellow — cosy, never piercing
      musicFilter = ctx.createBiquadFilter();
      musicFilter.type = 'lowpass';
      musicFilter.frequency.value = 3200;
      musicFilter.Q.value = 0.3;
      musicFilter.connect(master);
    }
    musicBus = ctx.createGain();
    musicBus.gain.value = 0;
    musicBus.connect(musicFilter);
  } catch {
    musicBus = null;
  }
  return musicBus;
}

function rampBus(level, secs, bus = musicBus) {
  if (!bus || !ctx) return;
  const g = bus.gain, now = ctx.currentTime;
  try {
    g.cancelScheduledValues(now);
    g.setValueAtTime(g.value, now);
    g.linearRampToValueAtTime(level, now + secs);
  } catch {
    g.value = level;
  }
}

function scheduleStep(m, i, at) {
  const L = m.leadSlots[i];
  if (L) {
    const dur = m.step * L.len * m.lead.gate;
    tone(L.hz, at, dur, { type: m.lead.type, vol: m.lead.vol, attack: 0.01, dest: musicBus });
    if (m.lead.double) tone(L.hz, at, dur, { type: m.lead.double, vol: m.lead.vol * 0.8, attack: 0.01, dest: musicBus });
    if (m.lead.chime) tone(L.hz * 2, at, Math.min(dur, 0.12), { type: 'sine', vol: m.lead.vol * 0.3, dest: musicBus });
  }
  const B = m.bassSlots[i];
  if (B) tone(B.hz, at, m.step * B.len * m.bass.gate, { type: 'triangle', vol: m.bass.vol, attack: 0.01, dest: musicBus });
  if (m.perc) {
    const c = m.perc[i % m.perc.length];
    if (c === 'D') noise(at, 0.08, { vol: 0.03, freq: 220, q: 0.8, type: 'lowpass', dest: musicBus });
    else if (c === 'T') noise(at, 0.03, { vol: 0.018, freq: 3200, q: 1.2, dest: musicBus });
  }
}

function tick() {
  if (!canPlayMusic()) { stopMusic(); return; }
  const now = ctx.currentTime;
  // tab throttling / hiccups: don't machine-gun a backlog of notes
  if (nextTime < now - 0.05) nextTime = now + 0.05;
  try {
    while (nextTime < now + LOOKAHEAD) {
      let m = MOTIFS[region];
      // switch region at the next bar line for a smooth hand-off
      if (pendingRegion && stepIdx % m.bar === 0) {
        region = pendingRegion;
        pendingRegion = null;
        stepIdx = 0;
        m = MOTIFS[region];
      }
      scheduleStep(m, stepIdx, nextTime);
      nextTime += m.step;
      stepIdx = (stepIdx + 1) % m.steps;
    }
  } catch { /* ignore audio glitches */ }
  if (duckUntil && now >= duckUntil) { duckUntil = 0; rampBus(MUSIC_LEVEL, 0.5); }
}

function startMusic() {
  if (timer || !canPlayMusic() || !ensureMusicBus()) return;
  if (pendingRegion) { region = pendingRegion; pendingRegion = null; }
  stepIdx = 0;
  nextTime = ctx.currentTime + 0.1;
  duckUntil = 0;
  rampBus(MUSIC_LEVEL, 0.8);
  timer = setInterval(tick, TICK_MS);
  tick();
}

const BUS_FADE = 0.04; // seconds

function stopMusic() {
  if (timer) { clearInterval(timer); timer = 0; }
  duckUntil = 0;
  if (!musicBus || !ctx) return;
  // Retire this run's bus: a quick fade, then disconnect it so every note
  // it already scheduled goes silent. The next start builds a fresh bus.
  const bus = musicBus;
  musicBus = null;
  rampBus(0, BUS_FADE, bus);
  setTimeout(() => { try { bus.disconnect(); } catch { /* already gone */ } }, BUS_FADE * 1000 + 20);
}

function duck(secs) {
  if (!timer || !musicBus) return;
  rampBus(MUSIC_LEVEL * 0.2, 0.08);
  duckUntil = Math.max(duckUntil, ctx.currentTime + secs);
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

function applyRegion(key) {
  if (timer) {
    if (key === region) pendingRegion = null;
    else pendingRegion = key;
  } else {
    region = key;
    pendingRegion = null;
    startMusic();
  }
}

export const audio = {
  unlock() {
    if (!ensure()) return;
    resumeThenStart();
  },
  get muted() { return muted; },
  setMuted(m) {
    muted = !!m;
    setMasterLevel(muted ? 0 : MASTER_LEVEL);
    if (muted) stopMusic(); else resumeThenStart();
  },
  get musicEnabled() { return musicEnabled; },
  setMusicEnabled(enabled) {
    musicEnabled = !!enabled;
    if (musicEnabled) startMusic(); else stopMusic();
  },
  get region() { return pendingRegion || region; },
  /** @param {'CANADA'|'EUROPE'|'ALPS'|'MOROCCO'|'ARENA'} key */
  setRegion(key) {
    if (!MOTIFS[key]) return;
    if (held) { wanted = key; return; }
    applyRegion(key);
  },
  get held() { return held; },
  /**
   * Pin the music for a story beat: a motif key, 'SILENT' (the music stops,
   * sound effects still play) or null to hand back to the map's region.
   */
  hold(key) {
    const next = key === 'SILENT' || MOTIFS[key] ? key : null;
    if (next === held) return;
    const prev = held;
    if (!prev) wanted = pendingRegion || region;
    held = next;
    if (next === 'SILENT') { stopMusic(); return; }
    if (next) { applyRegion(next); if (prev === 'SILENT') startMusic(); return; }
    if (wanted) applyRegion(wanted);
    if (prev === 'SILENT') startMusic();
  },
  play(name, minGapMs = 0) {
    if (muted || !SOUNDS[name]) return;
    if (!ensure() || ctx.state !== 'running') return;
    const now = performance.now();
    if (minGapMs && now - (lastPlayed.get(name) || 0) < minGapMs) return;
    lastPlayed.set(name, now);
    try {
      SOUNDS[name]();
      if (DUCK[name]) duck(DUCK[name]);
    } catch { /* ignore audio glitches */ }
  },
};
