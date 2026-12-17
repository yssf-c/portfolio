// ═══════════════════════════════════════════════
// SOUNDSCAPE — the quiet bed under the score, Web Audio only (no files).
//
// One node graph, built once on the first update after the audio context
// runs: two looping noise sources (white, brown) and three oscillators
// feed eleven filtered layers (wind, surf, lap, hum, rain, birds,
// crickets, cicadas, crowd, room, drips) into one bus → audio's ambience
// out → the master (so mute and the hidden-tab suspend apply for free).
//
// Nothing here runs per frame: update() is called a few times a second
// and only schedules automation ahead in the audio clock (waves, laps,
// chirps, gusts). Layer levels glide (setTargetAtTime), so a new map or
// region crossfades. When the bed is silent for a while the bus is
// disconnected, and the graph costs nothing until it is needed again.
// The only nodes made after the build are rare one-shots (a gull's cry, a
// distant tram bell: one every ~20 s at most).
// ═══════════════════════════════════════════════

import { LAYERS, BEDS, mixFor, moodLevel } from './beds.js';

// Full-scale gain per layer (×) at level 1; tuned by ear and an RMS probe
// so the whole bed sits around −40 dBFS under the score, −34 dBFS alone.
export const LAYER_GAIN = {
  wind: 0.5, surf: 0.42, lap: 0.45, hum: 0.2, rain: 0.06, birds: 0.02, crickets: 0.01,
  cicadas: 0.025, crowd: 0.07, room: 0.09, drips: 0.02,
};
const BED_LEVEL = 2;       // the bus at mood 'quiet' (≈ −34 dBFS alone, −39 under the score)
const GLIDE = 0.6;         // layer crossfade time constant (s): ~95 % in 1.8 s
const LOOK = 0.35;         // schedule this far ahead of the audio clock (s)
const SLEEP_AFTER = 5;     // s of a silent bed before the bus is disconnected

const rnd = (a, b) => a + Math.random() * (b - a);

export function createSoundscape() {
  let ctx = null, out = null;
  let n = null;            // the graph (built once)
  let connected = false, quietSince = -1;
  const mix = {};
  const target = {};       // last level scheduled per layer (so we only touch what changed)
  for (const k of LAYERS) target[k] = -1;
  let busTarget = -1;
  // next event time per scheduled voice (audio clock)
  const next = { wave: 0, lap: 0, tweet: 0, chirp1: 0, chirp2: 0, cicada: 0, gust: 0, murmur: 0, tick: 0, drip: 0, gull: 0, tram: 0 };
  let tock = 0;
  let lastCry = -99;

  function noiseBuffer(secs, brown) {
    const len = Math.floor(ctx.sampleRate * secs);
    const b = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = b.getChannelData(0);
    if (!brown) { for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1; return b; }
    let v = 0, peak = 0;
    for (let i = 0; i < len; i++) { v = (v + (Math.random() * 2 - 1) * 0.02) * 0.998; d[i] = v; }
    // detrend so the loop's ends meet (no click at the seam), then normalise
    const drift = d[len - 1] - d[0];
    for (let i = 0; i < len; i++) { d[i] -= drift * (i / (len - 1)); const a = Math.abs(d[i]); if (a > peak) peak = a; }
    const k = peak > 0 ? 0.9 / peak : 1;
    for (let i = 0; i < len; i++) d[i] *= k;
    return b;
  }
  const gain = (v = 0) => { const g = ctx.createGain(); g.gain.value = v; return g; };
  const filter = (type, freq, q = 0.7) => { const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q; return f; };
  const osc = (type, freq) => { const o = ctx.createOscillator(); o.type = type; o.frequency.value = freq; return o; };

  function build() {
    const white = ctx.createBufferSource(); white.buffer = noiseBuffer(2.6, false); white.loop = true;
    const brown = ctx.createBufferSource(); brown.buffer = noiseBuffer(3.7, true); brown.loop = true;
    const bus = gain(0);
    const lvl = {};
    for (const k of LAYERS) { lvl[k] = gain(0); lvl[k].connect(bus); }
    // wind: brown noise through a wandering band (gusts move both)
    const windBand = filter('bandpass', 380, 0.8), windEnv = gain(0.7);
    brown.connect(windBand).connect(windEnv).connect(lvl.wind);
    // surf: a low roar that swells and breaks, and the hiss of the wash after it
    const surfEnv = gain(0.25), washEnv = gain(0);
    brown.connect(filter('lowpass', 480)).connect(surfEnv).connect(lvl.surf);
    const washBand = filter('bandpass', 2200, 0.5), washLvl = gain(0.35);
    white.connect(washBand).connect(washEnv).connect(washLvl).connect(lvl.surf);
    // lap: small slaps of still water on stone
    const lapEnv = gain(0.1);
    white.connect(filter('bandpass', 520, 1.4)).connect(lapEnv).connect(lvl.lap);
    // hum: a city a few streets away
    const humEnv = gain(1);
    brown.connect(filter('lowpass', 150)).connect(humEnv).connect(lvl.hum);
    // crowd: many voices, no words
    const crowdEnv = gain(0.8);
    white.connect(filter('bandpass', 650, 0.9)).connect(crowdEnv).connect(lvl.crowd);
    // rain
    white.connect(filter('highpass', 1800)).connect(filter('lowpass', 6500)).connect(lvl.rain);
    // room tone
    brown.connect(filter('lowpass', 90)).connect(lvl.room);
    // cicadas: a narrow band, amplitude-buzzed by a 34 Hz square, swelling in waves
    const cicAm = gain(0.5), cicLfo = osc('square', 34), cicDepth = gain(0.5), cicEnv = gain(0);
    cicLfo.connect(cicDepth).connect(cicAm.gain);
    white.connect(filter('bandpass', 5200, 5)).connect(cicAm).connect(cicEnv).connect(lvl.cicadas);
    // birds: one sine, phrased by frequency ramps and a gate
    const bird = osc('sine', 3200), birdEnv = gain(0);
    bird.connect(birdEnv).connect(lvl.birds);
    // crickets: two pitches, gated into three-pulse chirps
    const cr1 = osc('sine', 4700), cr1Env = gain(0), cr2 = osc('sine', 5350), cr2Env = gain(0);
    cr1.connect(cr1Env).connect(lvl.crickets);
    cr2.connect(cr2Env).connect(lvl.crickets);
    // drips (caves) and the clock (the house): a tick of band noise, a falling plink
    const tickBand = filter('bandpass', 3000, 2.2), tickEnv = gain(0), tickLvl = gain(0);
    white.connect(tickBand).connect(tickEnv).connect(tickLvl).connect(bus);
    const drip = osc('sine', 1400), dripEnv = gain(0);
    drip.connect(dripEnv).connect(lvl.drips);
    const t0 = ctx.currentTime + 0.05;
    for (const s of [white, brown, cicLfo, bird, cr1, cr2, drip]) s.start(t0);
    n = { bus, lvl, windBand, windEnv, surfEnv, washEnv, lapEnv, humEnv, crowdEnv, cicEnv, bird, birdEnv, cr1Env, cr2Env, tickBand, tickEnv, tickLvl, drip, dripEnv };
    for (const k in next) next[k] = t0 + rnd(0.2, 1.5);
  }

  // ── scheduled voices (each adds a few automation events ahead of the clock) ──
  function wave(t) {
    const g = n.surfEnv.gain, w = n.washEnv.gain;
    const rise = rnd(1.4, 2.2);
    g.setTargetAtTime(1, t, rise / 2.5);
    g.setTargetAtTime(0.22, t + rise, rnd(0.9, 1.5));
    w.setTargetAtTime(1, t + rise - 0.25, 0.12);
    w.setTargetAtTime(0, t + rise + 0.15, rnd(0.6, 1.1));
    return t + rnd(6, 10);
  }
  function lap(t) {
    const g = n.lapEnv.gain, k = rnd(0.6, 1);
    g.setTargetAtTime(k, t, 0.07);
    g.setTargetAtTime(0.1, t + 0.16, 0.22);
    return t + (Math.random() < 0.35 ? rnd(0.35, 0.55) : rnd(1.1, 2.6));
  }
  function phrase(t) {
    const f = n.bird.frequency, g = n.birdEnv.gain;
    const notes = 2 + ((Math.random() * 4) | 0);
    const up = Math.random() < 0.6;
    const base = rnd(2600, 3600);
    let at = t;
    for (let i = 0; i < notes; i++) {
      const a = up ? base : base * 1.45, b = up ? base * 1.45 : base;
      f.setValueAtTime(a, at);
      f.exponentialRampToValueAtTime(b, at + 0.06);
      g.setValueAtTime(0, at);
      g.linearRampToValueAtTime(1, at + 0.008);
      g.linearRampToValueAtTime(0, at + 0.065);
      at += rnd(0.08, 0.14);
    }
    return at + rnd(1.8, 7);
  }
  function chirp(env, t) {
    const g = env.gain;
    for (let i = 0; i < 3; i++) {
      const a = t + i * 0.042;
      g.setValueAtTime(0, a);
      g.linearRampToValueAtTime(1, a + 0.004);
      g.setValueAtTime(1, a + 0.018);
      g.linearRampToValueAtTime(0, a + 0.024);
    }
    return t + rnd(0.55, 0.85);
  }
  function cicada(t) {
    const g = n.cicEnv.gain, hold = rnd(3, 5);
    g.setTargetAtTime(1, t, 1.1);
    g.setTargetAtTime(0.15, t + hold, 1.4);
    return t + hold + rnd(3, 6);
  }
  function gust(t, gusty) {
    n.windEnv.gain.setTargetAtTime(gusty ? rnd(0.35, 1) : rnd(0.65, 1), t, gusty ? rnd(0.5, 1.2) : 2);
    n.windBand.frequency.setTargetAtTime(gusty ? rnd(280, 640) : rnd(330, 440), t, 1.2);
    return t + (gusty ? rnd(1.8, 4.5) : rnd(4, 8));
  }
  function murmur(t) {
    n.crowdEnv.gain.setTargetAtTime(rnd(0.55, 1), t, 0.3);
    n.humEnv.gain.setTargetAtTime(rnd(0.8, 1), t, 1.5);
    return t + rnd(0.4, 1.2);
  }
  function tick(t) {
    tock ^= 1;
    n.tickBand.frequency.setValueAtTime(tock ? 3300 : 2600, t);
    const g = n.tickEnv.gain;
    g.setValueAtTime(0, t);
    g.linearRampToValueAtTime(1, t + 0.002);
    g.linearRampToValueAtTime(0, t + 0.03);
    return t + 1;
  }
  function plink(t) {
    const f = n.drip.frequency, g = n.dripEnv.gain;
    const p = rnd(1100, 1700);
    f.setValueAtTime(p, t);
    f.exponentialRampToValueAtTime(p * 0.55, t + 0.06);
    g.setValueAtTime(0, t);
    g.linearRampToValueAtTime(1, t + 0.004);
    g.linearRampToValueAtTime(0, t + 0.09);
    return t + rnd(1.2, 4.5);
  }

  // ── rare one-shots (their own short-lived nodes) ──
  function gullCry(t, level) {
    const calls = 2 + ((Math.random() * 3) | 0);
    const o = osc('sawtooth', 1500), bp = filter('bandpass', 1700, 3), g = gain(0);
    o.connect(bp).connect(g).connect(n.bus);
    const v = 0.022 * level;
    let at = t;
    for (let i = 0; i < calls; i++) {
      const p = rnd(1350, 1650);
      o.frequency.setValueAtTime(p, at);
      o.frequency.linearRampToValueAtTime(p * 1.12, at + 0.07);
      o.frequency.exponentialRampToValueAtTime(p * 0.78, at + 0.26);
      g.gain.setValueAtTime(0, at);
      g.gain.linearRampToValueAtTime(v, at + 0.03);
      g.gain.linearRampToValueAtTime(v * 0.6, at + 0.18);
      g.gain.linearRampToValueAtTime(0, at + 0.27);
      at += i === 0 ? 0.36 : rnd(0.22, 0.3);
    }
    o.start(t); o.stop(at + 0.05);
    o.onended = () => { try { g.disconnect(); } catch { /* gone */ } };
  }
  function tramBell(t, level) {
    const g = gain(0), lp = filter('lowpass', 2400);
    g.connect(lp).connect(n.bus);
    const v = 0.018 * level;
    const oscs = [osc('sine', 1568), osc('sine', 2349), osc('sine', 3136)];
    oscs[1].connect(g); oscs[2].connect(g); oscs[0].connect(g);
    for (const d of [0, 0.32]) {
      g.gain.setValueAtTime(0, t + d);
      g.gain.linearRampToValueAtTime(v, t + d + 0.005);
      g.gain.exponentialRampToValueAtTime(v * 0.02, t + d + 0.3);
    }
    g.gain.linearRampToValueAtTime(0, t + 0.9);
    for (const o of oscs) { o.start(t); o.stop(t + 0.95); }
    oscs[0].onended = () => { try { g.disconnect(); lp.disconnect(); } catch { /* gone */ } };
  }

  const api = {
    /**
     * A control step (a few times a second). env: { bed, night, rain, wind,
     * deep, shallow, mood, dialog, linger, tram }. Returns false while audio
     * is unavailable (no context yet, muted, hidden).
     */
    update(link, env) {
      if (!link) return false;
      if (!n) { ctx = link.ctx; out = link.out; build(); }
      const now = ctx.currentTime;
      const busT = BED_LEVEL * moodLevel(env.mood, env);
      if (busT <= 0.001) {
        if (quietSince < 0) quietSince = now;
        if (connected && now - quietSince > SLEEP_AFTER) { try { n.bus.disconnect(); } catch { /* not connected */ } connected = false; }
      } else {
        quietSince = -1;
        if (!connected) { n.bus.connect(out); connected = true; }
      }
      if (Math.abs(busT - busTarget) > 0.005) {
        n.bus.gain.setTargetAtTime(busT, now, env.linger ? 1.2 : env.dialog ? 0.12 : 0.35);
        busTarget = busT;
      }
      if (!connected) return true;
      // layer levels: glide only what changed
      mixFor(env.bed, env, mix);
      for (let i = 0; i < LAYERS.length; i++) {
        const k = LAYERS[i], v = mix[k] * LAYER_GAIN[k];
        if (Math.abs(v - target[k]) > 0.0005) { n.lvl[k].gain.setTargetAtTime(v, now, GLIDE); target[k] = v; }
      }
      const bed = BEDS[env.bed] || BEDS.silent;
      const clockT = bed.clock ? 0.022 : 0;
      if (Math.abs(clockT - n.tickLvl.gain.value) > 0.001) n.tickLvl.gain.setTargetAtTime(clockT, now, 0.4);
      // scheduled voices: only the audible ones add events; the rest just keep time
      const h = now + LOOK;
      while (next.wave < h) next.wave = mix.surf > 0.01 ? wave(Math.max(next.wave, now)) : now + 1;
      while (next.lap < h) next.lap = mix.lap > 0.01 ? lap(Math.max(next.lap, now)) : now + 1;
      while (next.tweet < h) next.tweet = mix.birds > 0.01 ? phrase(Math.max(next.tweet, now)) : now + 2;
      while (next.chirp1 < h) next.chirp1 = mix.crickets > 0.01 ? chirp(n.cr1Env, Math.max(next.chirp1, now)) : now + 1;
      while (next.chirp2 < h) next.chirp2 = mix.crickets > 0.01 ? chirp(n.cr2Env, Math.max(next.chirp2, now) + 0.2) : now + 1.3;
      while (next.cicada < h) next.cicada = mix.cicadas > 0.01 ? cicada(Math.max(next.cicada, now)) : now + 2;
      while (next.gust < h) next.gust = mix.wind > 0.01 ? gust(Math.max(next.gust, now), !!bed.gusty) : now + 2;
      while (next.murmur < h) next.murmur = mix.crowd > 0.01 || mix.hum > 0.01 ? murmur(Math.max(next.murmur, now)) : now + 2;
      while (next.tick < h) next.tick = clockT ? tick(Math.max(next.tick, now)) : now + 1;
      while (next.drip < h) next.drip = mix.drips > 0.01 ? plink(Math.max(next.drip, now)) : now + 2;
      // rare: gulls over a coast by day, a tram a few streets away
      if (next.gull < now) {
        if (bed.gulls && (env.night ?? 0) < 0.5 && mix.surf + mix.lap > 0.15 && now - lastCry > 8) { gullCry(now + 0.05, 1); lastCry = now; }
        next.gull = now + rnd(16, 38);
      }
      if (next.tram < now) {
        if (env.tram && busT > 0.05) tramBell(now + 0.05, (env.night ?? 0) > 0.6 ? 0.6 : 1);
        next.tram = now + rnd(28, 70);
      }
      return true;
    },
    /** A gull overhead (life.js) calls now: one cry, unless one just sounded. */
    cry() {
      if (!n || !connected) return;
      const now = ctx.currentTime;
      if (now - lastCry < 8) return; // one cried a moment ago
      gullCry(now + 0.05, 0.8);
      lastCry = now;
    },
    /** Debug: the bed's bus node (a loudness probe taps it). */
    get node() { return n ? n.bus : null; },
    /** Debug / tests: the levels last scheduled. */
    get state() { return { built: !!n, connected, bus: busTarget, levels: { ...target } }; },
  };
  return api;
}
