// ═══════════════════════════════════════════════
// SYNTH — the little touring band, native Web Audio only (no samples, no
// files, nothing downloaded). Works on any BaseAudioContext, so the same
// code plays live and renders offline for the level checks.
//
//   P  thumbed string: triangle + 2nd harmonic, 3 ms noise pick, cutoff
//      4→1 kHz in 120 ms, ~350 ms decay (Pgut / Poud darker and shorter,
//      Pmute muted). Long notes get a quiet triangle body.
//   K  felt electric piano: sine body, 3rd harmonic dying in 90 ms, ~800 ms.
//   G  glass: sines at 1×, 2.01×, 3.98×; uppers gone in 160 ms, root ~650 ms.
//   W  breathy whistle: sine/triangle + filtered air, 22 ms onset, ±8 cent
//      vibrato only after 350 ms.
//   R  reed: low-passed narrow pulse + triangle, 40 ms swell (Racc adds a
//      second reed +5 cents, Rnasal a nasal formant).
//   O  compact organ: harmonics 1/2/3 at 1/.42/.16.
//   S  dark strings: two filtered saws ±4 cents, 100 ms in, 220 ms out.
//   bass  thumbed triangle with a soft octave.
//   drums  falling sine skin, filtered-noise brush, dry wood rim, hand taps,
//          hand-drum low, clap.
//
// Per run (one cue playing): part buses → dry + one generated dark 0.85 s
// room (return high-passed 220 Hz, low-passed 4 kHz, −18 dB) + one echo tap
// (−15 dB, tempo-synced) → the run's own gain. Stopping a run retires its
// notes and its sends together.
// ═══════════════════════════════════════════════

const dB = (x) => Math.pow(10, x / 20);
export const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);

// Per-instrument trims so one "0 dB" lead note sounds equally loud on any
// patch (measured offline: scripts in the build report's pw/music folder).
export const NORM = {
  // measured: K-weighted level of a four-note phrase per patch, matched to K
  // (plucked P / G keep ~3 dB for their attack; drums get half the correction,
  // a short hit sounds louder than its integrated level)
  P: 1.0, Pgut: 1.22, Poud: 0.97, Pmute: 1.48, K: 1.0, G: 1.0, W: 0.433, R: 0.73, Racc: 0.61, Rnasal: 0.59,
  O: 0.74, S: 0.79, bass: 1.08,
  skin: 1.53, skinLow: 1.5, doum: 1.37, brush: 1.88, rim: 2.45, rim2: 2.2, tap: 1.95, clap: 3.35,
}
/** Overall level of a 0 dB lead note (sets the field near −23 LUFS after the master). */
export const LEAD_GAIN = 0.24;

const shared = new WeakMap();
function res(ctx) {
  let r = shared.get(ctx);
  if (r) return r;
  r = {};
  // noise
  const n = Math.floor(ctx.sampleRate * 1);
  r.noise = ctx.createBuffer(1, n, ctx.sampleRate);
  const d = r.noise.getChannelData(0);
  let seed = 12345;
  for (let i = 0; i < n; i++) { seed = (seed * 1103515245 + 12345) & 0x7fffffff; d[i] = (seed / 0x3fffffff) - 1; }
  // organ & pulse waves
  r.organ = ctx.createPeriodicWave(new Float32Array([0, 0, 0, 0]), new Float32Array([0, 1, 0.42, 0.16]), { disableNormalization: false });
  const H = 24, width = 0.18;
  const re = new Float32Array(H), im = new Float32Array(H);
  for (let k = 1; k < H; k++) im[k] = (2 / (k * Math.PI)) * Math.sin(k * Math.PI * width) * Math.exp(-k / 14);
  r.pulse = ctx.createPeriodicWave(re, im);
  // the room: a dark 0.85 s stereo tail, generated
  const len = Math.floor(ctx.sampleRate * 0.85);
  r.ir = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const o = r.ir.getChannelData(ch);
    let lp = 0;
    let s = 777 + ch * 99;
    for (let i = 0; i < len; i++) {
      s = (s * 1103515245 + 12345) & 0x7fffffff;
      const w = (s / 0x3fffffff) - 1;
      const t = i / ctx.sampleRate;
      const a = 0.18 + 0.5 * (t / 0.85); // darker as it decays
      lp += (w - lp) * (1 - a > 0.05 ? 1 - a : 0.05);
      const pre = t < 0.012 ? t / 0.012 : 1;
      o[i] = lp * Math.exp(-t * 6.9 / 0.85) * pre;
    }
  }
  // unit energy per channel: a steady signal comes back from the room at its own level × send
  for (let ch = 0; ch < 2; ch++) {
    const o = r.ir.getChannelData(ch);
    let e = 0;
    for (let i = 0; i < len; i++) e += o[i] * o[i];
    const k = 1 / Math.sqrt(e || 1);
    for (let i = 0; i < len; i++) o[i] *= k;
  }
  shared.set(ctx, r);
  return r;
}

function env(ctx, t, peak, attack) {
  const g = ctx.createGain();
  g.gain.value = 0; // a gain is 1 until its automation starts: a source starting a sub-sample early would click
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(peak, t + attack);
  return g;
}
function osc(ctx, type, f, t, stop) {
  const o = ctx.createOscillator();
  if (typeof type === 'string') o.type = type; else o.setPeriodicWave(type);
  o.frequency.setValueAtTime(f, t);
  o.start(t);
  o.stop(stop);
  return o;
}
function noiseSrc(ctx, t, stop) {
  const s = ctx.createBufferSource();
  s.buffer = res(ctx).noise;
  s.loop = true;
  s.start(t, Math.random() * 0.5);
  s.stop(stop);
  return s;
}
function filt(ctx, type, f, q = 0.7) {
  const b = ctx.createBiquadFilter();
  b.type = type;
  b.frequency.value = f;
  b.Q.value = q;
  return b;
}
/** Release: glide the gain to 0 from `at` (no click), return when it is silent. */
function release(g, at, tau) {
  g.gain.cancelScheduledValues(at);
  g.gain.setTargetAtTime(0, at, tau);
  return at + tau * 7;
}

// ── Pitched instruments: (ctx, out, t, midi, dur, vel) → end time ──
function pluck(ctx, out, t, m, dur, vel, o) {
  const f = hz(m);
  const end = t + Math.max(dur, 0.02);
  const natural = t + o.tau * 7;
  const stop = Math.min(natural, end + o.tau * 2) + 0.05;
  const a = env(ctx, t, vel, 0.003);
  a.gain.setTargetAtTime(0, t + 0.003, o.tau);
  if (end < natural) release(a, end, Math.min(o.tau, 0.035));
  const lp = filt(ctx, 'lowpass', o.hi, o.q || 0.8);
  lp.frequency.setValueAtTime(o.hi, t);
  lp.frequency.exponentialRampToValueAtTime(o.lo, t + 0.12);
  const o1 = osc(ctx, 'triangle', f, t, stop);
  const o2 = osc(ctx, 'sine', f * 2, t, stop);
  const g2 = ctx.createGain();
  g2.gain.value = o.h2;
  o1.connect(lp);
  o2.connect(g2).connect(lp);
  lp.connect(a).connect(out);
  // the pick
  const pk = noiseSrc(ctx, t, t + 0.01);
  const pf = filt(ctx, 'highpass', 2000, 0.7);
  const pg = ctx.createGain();
  pg.gain.value = 0;
  pg.gain.setValueAtTime(vel * o.pick, t);
  pg.gain.linearRampToValueAtTime(0, t + 0.003);
  pk.connect(pf).connect(pg).connect(out);
  let last = stop;
  // a long note keeps a quiet triangle body under it
  if (dur > 0.35 && o.body) {
    const b = env(ctx, t, vel * o.body, 0.04);
    const bo = osc(ctx, 'triangle', f, t, end + 0.3);
    last = Math.max(last, release(b, end, 0.04));
    bo.connect(b).connect(out);
  }
  return last;
}
const PLUCKS = {
  P: { tau: 0.13, hi: 4000, lo: 1000, h2: 0.35, pick: 0.35, body: 0.14 },
  Pgut: { tau: 0.095, hi: 2600, lo: 750, h2: 0.25, pick: 0.25, body: 0.12 },
  Poud: { tau: 0.11, hi: 3200, lo: 900, h2: 0.5, pick: 0.45, body: 0.1, q: 2.2 },
  Pmute: { tau: 0.06, hi: 1300, lo: 480, h2: 0.2, pick: 0.15, body: 0 },
};

function epiano(ctx, out, t, m, dur, vel) {
  const f = hz(m);
  const end = t + Math.max(dur, 0.02);
  const a = env(ctx, t, vel, 0.004);
  a.gain.setTargetAtTime(0, t + 0.004, 0.27);
  const stopAt = release(a, end, 0.05) + 0.02;
  const o1 = osc(ctx, 'sine', f, t, stopAt);
  const o3 = osc(ctx, 'sine', f * 3, t, Math.min(stopAt, t + 0.4));
  const g3 = ctx.createGain();
  g3.gain.setValueAtTime(0.35, t);
  g3.gain.setTargetAtTime(0, t, 0.03); // the third harmonic dies in ~90 ms
  o1.connect(a);
  o3.connect(g3).connect(a);
  a.connect(out);
  let last = stopAt;
  if (dur > 0.6) {
    const b = env(ctx, t, vel * 0.09, 0.08);
    const bo = osc(ctx, 'triangle', f, t, end + 0.3);
    last = Math.max(last, release(b, end, 0.05));
    bo.connect(b).connect(out);
  }
  return last;
}

function glass(ctx, out, t, m, dur, vel) {
  const f = hz(m);
  const end = t + Math.max(dur, 0.02);
  const a = env(ctx, t, vel, 0.002);
  a.gain.setTargetAtTime(0, t + 0.002, 0.2);
  const stopAt = Math.min(t + 1.5, release(a, Math.max(end, t + 0.15), 0.08)) + 0.02;
  const o1 = osc(ctx, 'sine', f, t, stopAt);
  o1.connect(a);
  const up = ctx.createGain();
  up.gain.setValueAtTime(1, t);
  up.gain.setTargetAtTime(0, t, 0.045); // upper partials gone in ~160 ms
  for (const [r, g] of [[2.01, 0.4], [3.98, 0.22]]) {
    if (f * r > 16000) continue;
    const o = osc(ctx, 'sine', f * r, t, t + 0.35);
    const gg = ctx.createGain();
    gg.gain.value = g;
    o.connect(gg).connect(up);
  }
  up.connect(a);
  a.connect(out);
  return stopAt;
}

/** W: triangle body 0.32, air band Q 4, air 0.38 → 0.15 (the music director's review, order 20). */
export const WHISTLE = Object.freeze({ tri: 0.32, q: 4, air: [0.38, 0.15] });
function whistle(ctx, out, t, m, dur, vel) {
  const f = hz(m);
  const end = t + Math.max(dur, 0.03);
  const a = env(ctx, t, vel, 0.022);
  const stopAt = release(a, end, 0.03) + 0.02;
  const o1 = osc(ctx, 'sine', f, t, stopAt);
  const o2 = osc(ctx, 'triangle', f, t, stopAt);
  const g2 = ctx.createGain();
  g2.gain.value = WHISTLE.tri;
  o1.connect(a);
  o2.connect(g2).connect(a);
  // breath: noise through a band at the pitch (Q 4: open enough to read on short notes)
  const ns = noiseSrc(ctx, t, stopAt);
  const bp = filt(ctx, 'bandpass', Math.min(f * 1.5, 9000), WHISTLE.q);
  const ng = ctx.createGain();
  ng.gain.value = 0;
  ng.gain.setValueAtTime(WHISTLE.air[0], t);
  ng.gain.setTargetAtTime(WHISTLE.air[1], t + 0.03, 0.05); // 30 ms hold, 50 ms time constant
  ns.connect(bp).connect(ng).connect(a);
  if (dur > 0.4) {
    // ±8 cents, only after 350 ms
    const lfo = osc(ctx, 'sine', 5.4, t, stopAt);
    const depth = ctx.createGain();
    const cents = f * (Math.pow(2, 8 / 1200) - 1);
    depth.gain.setValueAtTime(0, t);
    depth.gain.setValueAtTime(0, t + 0.35);
    depth.gain.linearRampToValueAtTime(cents, t + 0.55);
    lfo.connect(depth);
    depth.connect(o1.frequency);
    depth.connect(o2.frequency);
  }
  a.connect(out);
  return stopAt;
}

function reed(ctx, out, t, m, dur, vel, kind) {
  const f = hz(m);
  const end = t + Math.max(dur, 0.03);
  const a = env(ctx, t, vel, 0.04);
  const stopAt = release(a, end, 0.035) + 0.02;
  const lp = filt(ctx, 'lowpass', kind === 'Rnasal' ? 2600 : 2100, 0.6);
  const p1 = osc(ctx, res(ctx).pulse, f, t, stopAt);
  p1.connect(lp);
  if (kind === 'Racc') {
    const p2 = osc(ctx, res(ctx).pulse, f, t, stopAt);
    p2.detune.value = 5;
    p2.connect(lp);
  }
  const tri = osc(ctx, 'triangle', f, t, stopAt);
  const tg = ctx.createGain();
  tg.gain.value = 0.5;
  tri.connect(tg).connect(lp);
  let node = lp;
  if (kind === 'Rnasal') {
    const pk = ctx.createBiquadFilter();
    pk.type = 'peaking';
    pk.frequency.value = 1300;
    pk.Q.value = 2.5;
    pk.gain.value = 9;
    node = node.connect(pk);
  }
  node.connect(a).connect(out);
  return stopAt;
}

function organ(ctx, out, t, m, dur, vel) {
  const f = hz(m);
  const end = t + Math.max(dur, 0.03);
  const a = env(ctx, t, vel, 0.008);
  const stopAt = release(a, end, 0.015) + 0.02;
  const o1 = osc(ctx, res(ctx).organ, f, t, stopAt);
  const lp = filt(ctx, 'lowpass', 3200, 0.5);
  o1.connect(lp).connect(a).connect(out);
  return stopAt;
}

function strings(ctx, out, t, m, dur, vel) {
  const f = hz(m);
  const end = t + Math.max(dur, 0.05);
  const a = env(ctx, t, vel, 0.1);
  const stopAt = release(a, end, 0.055) + 0.02;
  const lp = filt(ctx, 'lowpass', Math.min(1500, f * 4.5), 0.5);
  for (const c of [-4, 4]) {
    const o = osc(ctx, 'sawtooth', f, t, stopAt);
    o.detune.value = c;
    o.connect(lp);
  }
  lp.connect(a).connect(out);
  return stopAt;
}

function bass(ctx, out, t, m, dur, vel) {
  const f = hz(m);
  const end = t + Math.max(dur, 0.03);
  const a = env(ctx, t, vel, 0.005);
  a.gain.setTargetAtTime(vel * 0.62, t + 0.005, 0.15);
  const stopAt = release(a, end, 0.018) + 0.02;
  const lp = filt(ctx, 'lowpass', 900, 0.6);
  const o1 = osc(ctx, 'triangle', f, t, stopAt);
  const o2 = osc(ctx, 'sine', f * 2, t, stopAt);
  const g2 = ctx.createGain();
  g2.gain.value = 0.22;
  o1.connect(lp);
  o2.connect(g2).connect(lp);
  lp.connect(a).connect(out);
  return stopAt;
}

// ── Drums: (ctx, out, t, vel) → end time ──
function skin(ctx, out, t, vel, from = 140, to = 50, tau = 0.06) {
  const o = osc(ctx, 'sine', from, t, t + tau * 8);
  o.frequency.exponentialRampToValueAtTime(to, t + 0.12);
  const a = env(ctx, t, vel, 0.002);
  a.gain.setTargetAtTime(0, t + 0.002, tau);
  o.connect(a).connect(out);
  return t + tau * 8;
}
function noiseHit(ctx, out, t, vel, type, f, q, tau, attack = 0.001) {
  const s = noiseSrc(ctx, t, t + tau * 7 + attack);
  const b = filt(ctx, type, f, q);
  const a = env(ctx, t, vel, attack);
  a.gain.setTargetAtTime(0, t + attack, tau);
  s.connect(b).connect(a).connect(out);
  return t + tau * 7 + attack;
}
function rim(ctx, out, t, vel) {
  noiseHit(ctx, out, t, vel * 0.8, 'bandpass', 2100, 5, 0.012);
  const o = osc(ctx, 'sine', 1750, t, t + 0.1);
  o.frequency.exponentialRampToValueAtTime(1450, t + 0.05);
  const a = env(ctx, t, vel * 0.5, 0.001);
  a.gain.setTargetAtTime(0, t + 0.001, 0.014);
  o.connect(a).connect(out);
  return t + 0.1;
}
const DRUMS = {
  skin: (c, o, t, v) => { noiseHit(c, o, t, v * 0.08, 'bandpass', 3000, 0.7, 0.02); return skin(c, o, t, v); },
  skinLow: (c, o, t, v) => skin(c, o, t, v, 95, 45, 0.085),
  doum: (c, o, t, v) => { noiseHit(c, o, t, v * 0.15, 'lowpass', 500, 0.7, 0.03); return skin(c, o, t, v, 120, 72, 0.09); },
  brush: (c, o, t, v) => noiseHit(c, o, t, v, 'bandpass', 4500, 0.7, 0.04, 0.006),
  rim,
  rim2: (c, o, t, v) => { rim(c, o, t, v * 0.8); return rim(c, o, t + 0.045, v); },
  tap: (c, o, t, v) => { noiseHit(c, o, t, v * 0.3, 'highpass', 3000, 0.7, 0.01); return skin(c, o, t, v * 0.7, 360, 260, 0.03); },
  clap: (c, o, t, v) => { for (const d of [0, 0.009, 0.018]) noiseHit(c, o, t + d, v * 0.7, 'bandpass', 1200, 1.2, 0.012); return noiseHit(c, o, t + 0.022, v * 0.5, 'bandpass', 1200, 1.2, 0.05); },
};

export const INSTRUMENTS = ['P', 'Pgut', 'Poud', 'Pmute', 'K', 'G', 'W', 'R', 'Racc', 'Rnasal', 'O', 'S', 'bass'];
export const DRUM_KIT = Object.keys(DRUMS);
/** Sensible written range (MIDI) per instrument, for the tests. */
export const RANGES = {
  P: [43, 89], Pgut: [43, 86], Poud: [43, 86], Pmute: [36, 81], K: [36, 96], G: [55, 100], W: [55, 98],
  R: [52, 89], Racc: [52, 89], Rnasal: [52, 89], O: [36, 91], S: [43, 84], bass: [28, 55],
};

/** Play one event. Returns the time its tail is silent (for the voice budget). */
export function playNote(ctx, out, e, t, dur) {
  const v = LEAD_GAIN * e.vel * (NORM[e.inst] ?? 1);
  if (e.part === 'drum') return (DRUMS[e.inst] || DRUMS.rim)(ctx, out, t, v);
  switch (e.inst) {
    case 'P': case 'Pgut': case 'Poud': case 'Pmute': return pluck(ctx, out, t, e.midi, dur, v, PLUCKS[e.inst]);
    case 'K': return epiano(ctx, out, t, e.midi, dur, v);
    case 'G': return glass(ctx, out, t, e.midi, dur, v);
    case 'W': return whistle(ctx, out, t, e.midi, dur, v);
    case 'R': case 'Racc': case 'Rnasal': return reed(ctx, out, t, e.midi, dur, v, e.inst);
    case 'O': return organ(ctx, out, t, e.midi, dur, v);
    case 'S': return strings(ctx, out, t, e.midi, dur, v);
    default: return bass(ctx, out, t, e.midi, dur, v);
  }
}

// Part placement: centre lead and bass, ≤20% pan elsewhere; reverb sends by part
const PARTS = {
  lead: { pan: 0, rev: 0.55, echo: true },
  answer: { pan: 0.12, rev: 0.6 },
  chord: { pan: -0.16, rev: 0.5 },
  pad: { pan: 0.14, rev: 0.7 },
  bass: { pan: 0, rev: 0.08 },
  drum: { pan: 0.06, rev: 0.22 },
};
const PITCHED = ['lead', 'answer', 'chord', 'pad', 'bass'];

/**
 * A gain whose automation we track ourselves, so an interrupted fade can
 * hold the value it actually had at that moment (never 1 for 0), in any
 * browser (cancelAndHoldAtTime is not everywhere).
 */
export function trackedGain(ctx, value = 1) {
  const g = ctx.createGain();
  g.gain.value = value;
  let seg = { t0: 0, v0: value, t1: 0, v1: value, curve: 'linear' };
  const valueAt = (t) => {
    if (t <= seg.t0) return seg.v0;
    if (t >= seg.t1) return seg.v1;
    const x = (t - seg.t0) / Math.max(1e-6, seg.t1 - seg.t0);
    if (seg.curve === 'in') return seg.v0 + (seg.v1 - seg.v0) * Math.sin((x * Math.PI) / 2);
    if (seg.curve === 'out') return seg.v1 + (seg.v0 - seg.v1) * Math.cos((x * Math.PI) / 2);
    return seg.v0 + (seg.v1 - seg.v0) * x;
  };
  /** Ramp to `to` over `secs` from `at` (equal-power 'in' / 'out' curves when asked). */
  const ramp = (to, secs, at = ctx.currentTime, curve = 'linear') => {
    const p = g.gain;
    const from = valueAt(at);
    secs = Math.max(0.005, secs);
    try {
      p.cancelScheduledValues(at);
      p.setValueAtTime(from, at);
      if ((curve === 'in' || curve === 'out') && Math.abs(to - from) > 1e-4) {
        const n = 16;
        const vals = new Float32Array(n);
        for (let i = 0; i < n; i++) {
          const x = i / (n - 1);
          vals[i] = curve === 'in' ? from + (to - from) * Math.sin((x * Math.PI) / 2) : to + (from - to) * Math.cos((x * Math.PI) / 2);
        }
        p.setValueCurveAtTime(vals, at + 1e-4, secs);
      } else {
        p.linearRampToValueAtTime(to, at + secs);
      }
    } catch {
      p.value = to;
    }
    seg = { t0: at, v0: from, t1: at + secs, v1: to, curve };
  };
  /** Jump (no ramp) at `at`. */
  const set = (v, at = ctx.currentTime) => {
    try { g.gain.cancelScheduledValues(at); g.gain.setValueAtTime(v, at); } catch { g.gain.value = v; }
    seg = { t0: at, v0: v, t1: at, v1: v, curve: 'linear' };
  };
  return { node: g, ramp, set, valueAt };
}

/**
 * A run's routing: part buses → dry + room + echo → run gain → `dest`.
 * Every part bus has its own tracked gain, so a key-clash change can take
 * the pitched parts to zero while only the room decays, a sight can drop
 * the percussion, and an arrival can bring the backing up under a lead
 * that enters at once.
 * @param {BaseAudioContext} ctx
 * @param {AudioNode} dest
 * @param {{ echoSec?: number, dream?: number, dry?: boolean, partLevel?: object }} opts
 */
export function createRun(ctx, dest, { echoSec = 0, dream = 0, dry = false } = {}) {
  const outT = trackedGain(ctx, 0);
  const out = outT.node;
  out.connect(dest);
  const nodes = [out];
  let room = null, echo = null, echoRet = null;
  if (!dry && typeof ctx.createConvolver === 'function') {
    const conv = ctx.createConvolver();
    conv.normalize = false;
    conv.buffer = res(ctx).ir;
    const hp = filt(ctx, 'highpass', 220, 0.6);
    const lp = filt(ctx, 'lowpass', 4000, 0.6);
    const ret = ctx.createGain();
    ret.gain.value = dB(-13); // × the lead's send (0.55, −5 dB): the room returns at −18 dB under the lead
    conv.connect(hp).connect(lp).connect(ret).connect(out);
    room = conv;
    nodes.push(conv, hp, lp, ret);
  }
  if (echoSec > 0 && typeof ctx.createDelay === 'function') {
    const d = ctx.createDelay(2);
    d.delayTime.value = Math.min(1.9, echoSec);
    const lp = filt(ctx, 'lowpass', dream ? Math.max(900, 2600 - dream * 380) : 3000, 0.6);
    echoRet = trackedGain(ctx, dB(dream ? -18 : -15)); // one tap; dreams a soft one
    d.connect(lp).connect(echoRet.node).connect(out);
    echo = d;
    nodes.push(d, lp, echoRet.node);
  }
  const buses = {};
  const level = {}; // part → { dry, wet, echo } tracked gains moved together
  const levelOf = (part) => {
    if (level[part]) return level[part];
    const p = PARTS[part] || PARTS.chord;
    const dryT = trackedGain(ctx, 1);
    dryT.node.connect(out);
    nodes.push(dryT.node);
    const lv = { gains: [dryT], dry: dryT, wet: null, echo: null };
    if (room) {
      const wetT = trackedGain(ctx, 1);
      const sgain = ctx.createGain();
      sgain.gain.value = p.rev;
      wetT.node.connect(sgain).connect(room);
      nodes.push(wetT.node, sgain);
      lv.wet = wetT;
      lv.gains.push(wetT);
    }
    if (echo) {
      const eT = trackedGain(ctx, 1);
      eT.node.connect(echo);
      nodes.push(eT.node);
      lv.echo = eT;
      lv.gains.push(eT);
    }
    lv.ramp = (to, secs, at) => lv.gains.forEach((x) => x.ramp(to, secs, at));
    lv.set = (v, at) => lv.gains.forEach((x) => x.set(v, at));
    level[part] = lv;
    return lv;
  };
  /** The bus for a part (`noRoom`: under voice pressure the room is the first thing shed). */
  const bus = (part, wantEcho, noRoom = false) => {
    const name = part in PARTS ? part : 'chord';
    const key = `${name}${wantEcho ? '+e' : ''}${noRoom ? '-r' : ''}`;
    if (buses[key]) return buses[key];
    const p = PARTS[name];
    const lv = levelOf(name);
    const g = ctx.createGain();
    let tail = g;
    if (p.pan && typeof ctx.createStereoPanner === 'function') {
      const pn = ctx.createStereoPanner();
      pn.pan.value = p.pan;
      g.connect(pn);
      tail = pn;
      nodes.push(pn);
    }
    // the part's level sits before the sends: a cut part feeds neither the room nor the echo
    tail.connect(lv.dry.node);
    if (lv.wet && !noRoom) tail.connect(lv.wet.node);
    if (lv.echo && wantEcho) tail.connect(lv.echo.node);
    nodes.push(g);
    buses[key] = g;
    return g;
  };
  let retired = false;
  return {
    out,
    bus,
    /** The run's own level now (as automated), and its fades. */
    valueAt: outT.valueAt,
    fade(to, secs, at = ctx.currentTime, curve = 'linear') { outT.ramp(to, secs, at, curve); },
    set(v, at) { outT.set(v, at); },
    /** One part's level (answer muted under the noon boom, drums out for a sight, the backing's rise). */
    part(name, to, secs, at = ctx.currentTime) { levelOf(name).ramp(to, secs, at); },
    partSet(name, v, at) { levelOf(name).set(v, at); },
    /** Key clash: every pitched part to zero by `at` over `secs`, the echo silenced: only the room decays. */
    cutPitched(at, secs = 0.12) {
      const from = Math.max(ctx.currentTime, at - secs);
      for (const p of [...PITCHED, 'drum']) levelOf(p).ramp(0, Math.max(0.005, at - from), from);
      if (echoRet) echoRet.ramp(0, Math.max(0.005, at - from), from);
    },
    /** Disconnect everything (after a fade): scheduled notes and sends go silent together. */
    retire() {
      if (retired) return;
      retired = true;
      for (const n of nodes) { try { n.disconnect(); } catch { /* gone */ } }
      for (const g of Object.values(buses)) { try { g.disconnect(); } catch { /* gone */ } }
    },
    get retired() { return retired; },
  };
}

/**
 * The master chain: input (the existing master level) → a transparent
 * safety limiter → destination. Levels are set so it rarely acts (no
 * pumping); it only guarantees the mix can never clip.
 */
export function createMaster(ctx, level, dest = ctx.destination) {
  const input = ctx.createGain();
  input.gain.value = level;
  let tail = input;
  if (typeof ctx.createDynamicsCompressor === 'function') {
    const lim = ctx.createDynamicsCompressor();
    lim.threshold.value = -3;
    lim.knee.value = 0;
    lim.ratio.value = 20;
    lim.attack.value = 0.002;
    lim.release.value = 0.2;
    input.connect(lim);
    tail = lim;
  }
  tail.connect(dest);
  return { input, output: tail };
}
