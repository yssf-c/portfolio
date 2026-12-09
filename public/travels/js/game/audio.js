// ═══════════════════════════════════════════════
// AUDIO — 8-bit chiptune SFX with the Web Audio
// API. No audio files. The context is created
// lazily on the first user gesture (autoplay
// policies), and every call is a safe no-op
// when audio is unavailable or muted.
// ═══════════════════════════════════════════════

let ctx = null;
let master = null;
let noiseBuf = null;
let muted = false;
const lastPlayed = new Map();

function ensure() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  try {
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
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

function tone(freq, start, dur, { type = 'square', vol = 0.1, slide = 0, attack = 0.005 } = {}) {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, start);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * slide), start + dur);
  g.gain.setValueAtTime(0.0001, start);
  g.gain.linearRampToValueAtTime(vol, start + attack);
  g.gain.setValueAtTime(vol, start + Math.max(attack, dur * 0.6));
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  o.connect(g).connect(master);
  o.start(start);
  o.stop(start + dur + 0.02);
}

function noise(start, dur, { vol = 0.08, freq = 2000, q = 1, type = 'bandpass' } = {}) {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, start);
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  src.connect(f).connect(g).connect(master);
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
};

export const audio = {
  unlock() {
    const c = ensure();
    if (c && c.state === 'suspended') c.resume().catch(() => {});
  },
  get muted() { return muted; },
  setMuted(m) {
    muted = !!m;
    if (master) master.gain.value = muted ? 0 : 0.5;
  },
  play(name, minGapMs = 0) {
    if (muted || !SOUNDS[name]) return;
    if (!ensure() || ctx.state !== 'running') return;
    const now = performance.now();
    if (minGapMs && now - (lastPlayed.get(name) || 0) < minGapMs) return;
    lastPlayed.set(name, now);
    try { SOUNDS[name](); } catch { /* ignore audio glitches */ }
  },
};
