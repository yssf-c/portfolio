// ═══════════════════════════════════════════════
// SCORE — the music director's notation, parsed and arranged. Pure (no
// Web Audio, no DOM): every cue's notes can be expanded and checked in Node.
//
// Notation (data/music/*.js keeps it as the director wrote it):
//   "A D F#4/2 A4 B4 r A4 D5/2 | G B4/3 G4 D4/2 r/2"
//   a label, then bars split by `|`; each bar is one chord symbol then the
//   melody. A bare note or `r` lasts one eighth, `/3` three eighths.
//   C4 = MIDI 60. `H1`/`H5` lines fill bars 1–4 / 5–8 of section H.
//
// Forms (each letter is four bars):
//   W32 = A a B b | V v B a     S24 = A a B b V a     D40 = A a B b V v B b A a
//   A  first voice, the A section        a  A1–2 + T (or A3–4 if no T)
//   B  second voice, the B section       b  B1–2 by the second voice, then
//                                           the first voice sustains only
//                                           the first attack of B3 and B4
//   V  A's chords, held bass, no drums, the answering voice plays only the
//      last two pitched notes of each bar     v  the same treatment of a,
//      first voice, the bass walks again
//
// arrange(cue) turns a cue (melody sections + the band: lead → answer,
// comping instruments, bass style, drum pattern) into time-ordered note
// events in eighths. Harmony is realised from the chord symbols by the
// brief's rules: two or three voices mostly G3–C5 under the tune, thirds
// and sevenths kept, the fifth dropped first, no semitone rub against the
// sounding melody, the bass D2–C#3 with the nearest fifth halfway and the
// slash bass honoured.
// ═══════════════════════════════════════════════

const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** "C#5" → 73, "Bb3" → 58, "r" → null. */
export function noteToMidi(tok) {
  const m = /^([A-G])(#|b)?(-?\d)$/.exec(tok);
  if (!m) throw new Error(`bad note "${tok}"`);
  return 12 * (Number(m[3]) + 1) + PC[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
}

const NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
export const midiName = (n) => (n == null ? 'r' : `${NAMES[((n % 12) + 12) % 12]}${Math.floor(n / 12) - 1}`);

// ── Chords ──
// role: what a voice may drop first (fifth, then root; 3rd and 7th stay)
const QUALITIES = {
  '': [[0, 'root'], [4, 'third'], [7, 'fifth']],
  m: [[0, 'root'], [3, 'third'], [7, 'fifth']],
  7: [[0, 'root'], [4, 'third'], [7, 'fifth'], [10, 'seventh']],
  maj7: [[0, 'root'], [4, 'third'], [7, 'fifth'], [11, 'seventh']],
  maj9: [[0, 'root'], [4, 'third'], [7, 'fifth'], [11, 'seventh'], [14, 'ext']],
  m7: [[0, 'root'], [3, 'third'], [7, 'fifth'], [10, 'seventh']],
  m9: [[0, 'root'], [3, 'third'], [7, 'fifth'], [10, 'seventh'], [14, 'ext']],
  6: [[0, 'root'], [4, 'third'], [7, 'fifth'], [9, 'seventh']],
  '6(add9)': [[0, 'root'], [4, 'third'], [7, 'fifth'], [9, 'seventh'], [14, 'ext']],
  'm(add9)': [[0, 'root'], [3, 'third'], [7, 'fifth'], [14, 'ext']],
  m7b5: [[0, 'root'], [3, 'third'], [6, 'dim5'], [10, 'seventh']],
  9: [[0, 'root'], [4, 'third'], [7, 'fifth'], [10, 'seventh'], [14, 'ext']],
};

/** "Bm7b5" / "Dm/A" / "D6(add9)" → { root, bass, tones:[{pc, iv, role}] } (pitch classes). */
export function parseChord(sym) {
  const m = /^([A-G])(#|b)?([^/]*)(?:\/([A-G])(#|b)?)?$/.exec(sym);
  if (!m) throw new Error(`bad chord "${sym}"`);
  const root = (PC[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + 12) % 12;
  const q = QUALITIES[m[3]];
  if (!q) throw new Error(`unknown chord quality "${m[3]}" in "${sym}"`);
  const bass = m[4] ? (PC[m[4]] + (m[5] === '#' ? 1 : m[5] === 'b' ? -1 : 0) + 12) % 12 : root;
  return { sym, root, bass, tones: q.map(([iv, role]) => ({ pc: (root + iv) % 12, iv, role })) };
}
const chordCache = new Map();
const chordOf = (sym) => {
  if (!chordCache.has(sym)) chordCache.set(sym, parseChord(sym));
  return chordCache.get(sym);
};

// ── Bars ──
/** One bar "Dm7 A4 D5/3 r/2" → { chord, notes:[{p, d}] } (p = MIDI or null, d = eighths). */
export function parseBar(src) {
  const toks = src.trim().split(/\s+/);
  const chord = toks.shift();
  chordOf(chord); // validates
  const notes = toks.map((t) => {
    const [n, d = '1'] = t.split('/');
    const dur = Number(d);
    if (!Number.isFinite(dur) || dur <= 0) throw new Error(`bad duration in "${t}"`);
    return { p: n === 'r' ? null : noteToMidi(n), d: dur };
  });
  return { chord, notes };
}

/**
 * A block of labelled lines → { LABEL: bars[] }. `H1 …` / `H5 …` fill bars
 * 1–4 / 5–8 of section H (any letter label followed by a bar number).
 */
export function parseScore(src) {
  const out = {};
  for (const raw of src.split('\n')) {
    const line = raw.trim();
    if (!line) continue;
    const sp = line.indexOf(' ');
    const label = line.slice(0, sp);
    const bars = line.slice(sp + 1).split('|').map(parseBar);
    const at = /^(H)([1-9])$/.exec(label);
    if (at) {
      const sec = (out[at[1]] = out[at[1]] || []);
      bars.forEach((b, i) => { sec[Number(at[2]) - 1 + i] = b; });
    } else {
      out[label] = bars;
    }
  }
  return out;
}

export const barLength = (bar) => bar.notes.reduce((s, n) => s + n.d, 0);

// ── Meter & time ──
const METERS = { '4/4': 8, '3/4': 6, '6/8': 6, '2/4': 4 };
export const eighthsPerBar = (meter) => {
  if (!METERS[meter]) throw new Error(`unknown meter ${meter}`);
  return METERS[meter];
};
/** Seconds per eighth: quarters per minute, except 6/8 counts dotted quarters. */
export const eighthSeconds = (meter, tempo) => (meter === '6/8' ? 60 / tempo / 3 : 60 / tempo / 2);
/** Halfway point of a bar in eighths (where the default bass plays its fifth). */
const halfBar = (meter) => (meter === '3/4' ? 3 : eighthsPerBar(meter) / 2);

/**
 * Swing: eighth offbeats land at 58% of each quarter, every part together.
 * Maps an eighth position to "straight eighths" time. Computed from the
 * absolute position, so it can never accumulate error over loops.
 */
export const SWING = 0.58;
export function swingTime(e, swing) {
  if (!swing) return e;
  const q = Math.floor(e / 2);
  const f = e - q * 2; // 0…2 within the quarter
  const off = 2 * SWING;
  return q * 2 + (f < 1 ? f * off : off + (f - 1) * (2 - off));
}

// ── Transforms (inherit notes, durations and chords unless changed) ──
const cloneBar = (b) => ({ ...b, notes: b.notes.map((n) => ({ ...n })) });
/** Bars from..to (1-based, inclusive). */
export const take = (bars, from, to = from) => bars.slice(from - 1, to).map(cloneBar);
export const cat = (...lists) => lists.flat().map(cloneBar);
/** Mirror every pitch around `axis` (MIDI): up five semitones becomes down five. */
export const reflect = (bars, axis) => bars.map((b) => ({ ...cloneBar(b), notes: b.notes.map((n) => ({ ...n, p: n.p == null ? null : 2 * axis - n.p })) }));
export const mapPitch = (bars, fn) => bars.map((b, i) => ({ ...cloneBar(b), notes: b.notes.map((n) => ({ ...n, p: n.p == null ? null : fn(n.p, i) })) }));
export const withChords = (bars, chords) => bars.map((b, i) => ({ ...cloneBar(b), chord: chords[i] ?? b.chord }));
export const mapChords = (bars, fn) => bars.map((b, i) => ({ ...cloneBar(b), chord: fn(b.chord, i) }));
/** Tag bars with an instrument / velocity / any arrangement hint. */
export const tag = (bars, props) => bars.map((b) => ({ ...cloneBar(b), ...props }));
/** Each bar keeps only its first pitched attack, sustained to the bar's end. */
export function firstAttackSustained(bars) {
  return bars.map((b) => {
    const out = [];
    let t = 0, done = false;
    for (const n of b.notes) {
      if (!done && n.p != null) { out.push({ p: n.p, d: barLength(b) - t }); done = true; break; }
      out.push({ ...n });
      t += n.d;
    }
    if (!done) return cloneBar(b);
    return { ...cloneBar(b), notes: out };
  });
}
/** Each bar keeps only its last two pitched notes, on their original beats. */
export function lastTwoPitched(bars) {
  return bars.map((b) => {
    const idx = b.notes.map((n, i) => (n.p != null ? i : -1)).filter((i) => i >= 0).slice(-2);
    return { ...cloneBar(b), notes: b.notes.map((n, i) => (idx.includes(i) ? { ...n } : { p: null, d: n.d })) };
  });
}
/** Pitched notes shorter than a quarter become rests, except each bar's first attack. */
export function shortToRests(bars) {
  return bars.map((b) => {
    let first = true;
    return {
      ...cloneBar(b),
      notes: b.notes.map((n) => {
        if (n.p == null) return { ...n };
        const keep = first || n.d >= 2;
        first = false;
        return keep ? { ...n } : { p: null, d: n.d };
      }),
    };
  });
}
/** Repeat the first `k` eighths of a bar in its second half (the snagging radio). */
export function snagFirst(bar, k, meterLen) {
  const head = [];
  let t = 0;
  for (const n of bar.notes) {
    if (t >= k) break;
    const d = Math.min(n.d, k - t);
    head.push({ p: n.p, d });
    t += d;
  }
  const half = meterLen / 2;
  const front = [];
  t = 0;
  for (const n of bar.notes) {
    if (t >= half) break;
    const d = Math.min(n.d, half - t);
    front.push({ p: n.p, d });
    t += d;
  }
  const tail = [...head];
  const tl = head.reduce((s, n) => s + n.d, 0);
  if (tl < half) tail.push({ p: null, d: half - tl });
  return { ...cloneBar(bar), notes: [...front, ...tail] };
}
/** Bars in reverse order, each keeping its chord. */
export const reverseBars = (bars) => bars.slice().reverse().map(cloneBar);

// ── Forms ──
// Each block: section letter, which bars, who plays, and the treatment.
const BLOCK = {
  A: { voice: 0, mat: 'A', treat: 'full', drums: true, bass: 'normal' },
  a: { voice: 0, mat: 'a', treat: 'full', drums: true, bass: 'normal' },
  B: { voice: 1, mat: 'B', treat: 'full', drums: true, bass: 'normal' },
  b: { voice: 1, mat: 'b', treat: 'sustain34', drums: true, bass: 'normal' },
  V: { voice: 1, mat: 'A', treat: 'lastTwo', drums: false, bass: 'held', under: true },
  v: { voice: 0, mat: 'a', treat: 'lastTwo', drums: false, bass: 'normal', under: true },
};
export const FORMS = {
  W32: 'A a B b V v B a',
  S24: 'A a B b V a',
  D40: 'A a B b V v B b A a',
  'W32 B a': 'A a B b V v B a B a',
  'A a': 'A a',
};

/** The bars a block plays, by its material. */
function material(mat, s) {
  if (mat === 'A') return take(s.A, 1, 4);
  if (mat === 'a') return s.T ? cat(take(s.A, 1, 2), take(s.T, 1, 2)) : take(s.A, 1, 4);
  if (mat === 'B' || mat === 'b') return take(s.B || s.A, 1, 4);
  throw new Error(`unknown material ${mat}`);
}

/**
 * Expand a form to blocks of bars with their treatment applied.
 * @param {string|Array} form 'W32' | 'S24' | 'D40' | 'W32 B a' | custom block list
 * @param {{A, T?, B?}} sections parsed bars
 * @param {object} [opts] { dryV: true } keeps the bass moving in V (D40)
 */
export function expandForm(form, sections, opts = {}) {
  if (Array.isArray(form)) {
    // custom: [{ bars, voice?, drums?, bass?, under? }]
    return form.map((b, i) => ({ letter: b.letter || `X${i}`, voice: b.voice ?? 0, drums: b.drums ?? true, bass: b.bass || 'normal', under: !!b.under, bars: b.bars.map(cloneBar), comp: b.comp ?? true }));
  }
  const spec = FORMS[form];
  if (!spec) throw new Error(`unknown form ${form}`);
  const letters = spec.split(' ');
  let vSeen = false; // drums stay out after V until the next B (or S24's final a)
  return letters.map((L, i) => {
    const d = BLOCK[L];
    let bars = material(d.mat, sections);
    const block = { letter: L, voice: d.voice, drums: d.drums, bass: d.bass, under: !!d.under, comp: true };
    if (d.treat === 'sustain34') {
      // B1–2 by the second voice, then the first voice holds the first attack of B3, B4
      bars = [...bars.slice(0, 2), ...firstAttackSustained(bars.slice(2)).map((b) => ({ ...b, voice: 0 }))];
    } else if (d.treat === 'lastTwo') {
      bars = lastTwoPitched(bars);
    }
    if (L === 'V') vSeen = true;
    if (vSeen && L === 'v') block.drums = false;
    if (form === 'S24' && i === letters.length - 1) block.drums = true; // "drums return on final a"
    if (vSeen && L === 'B') vSeen = false; // "Second B brings drums back"
    if (form === 'D40' && (L === 'V' || L === 'v')) block.bass = 'normal'; // keep bass moving in V/v
    if (opts.vBass && (L === 'V' || L === 'v')) block.bass = opts.vBass;
    block.bars = bars;
    return block;
  });
}

// ── Voicing ──
const ROLE_RANK = { third: 0, seventh: 1, dim5: 2, root: 3, fifth: 4, ext: 9 };
const clampOct = (pc, lo, hi, target) => {
  let best = null;
  for (let n = lo; n <= hi; n++) if (((n % 12) + 12) % 12 === pc && (best == null || Math.abs(n - target) < Math.abs(best - target))) best = n;
  return best;
};
const rub = (a, b) => { const d = Math.abs(a - b) % 12; return d === 1 || d === 11; };

/**
 * Choose up to `n` chord voices (MIDI) for a chord under a melody.
 * Keeps 3rd and 7th, omits the fifth first and leaves extensions to the
 * tune. Voices sit mostly G3–C5, under `ceiling` where possible, near the
 * previous voicing's centre (smooth voice leading).
 */
export function voiceChord(sym, { n = 3, prevCentre = 64, ceiling = 72, avoid = [] } = {}) {
  const c = chordOf(sym);
  let tones = c.tones.filter((t) => t.role !== 'ext').sort((a, b) => ROLE_RANK[a.role] - ROLE_RANK[b.role]);
  // never rub a semitone against a sounding melody note
  const safe = tones.filter((t) => !avoid.some((p) => p != null && rub(t.pc, p)));
  if (safe.length) tones = safe;
  tones = tones.slice(0, n);
  const hi = Math.max(62, Math.min(72, ceiling));
  const out = tones.map((t) => clampOct(t.pc, 55, hi, prevCentre)).filter((x) => x != null);
  return [...new Set(out)].sort((a, b) => a - b);
}

/** Bass pitch for a chord: the root (or slash bass) in D2–C#3. */
export const bassRoot = (sym) => 38 + ((chordOf(sym).bass - 2 + 12) % 12);
/** The nearest fifth to the root (a fourth below unless that drops under A1). */
export const bassFifth = (sym) => {
  const r = bassRoot(sym);
  const pc5 = (chordOf(sym).root + 7) % 12;
  const down = r - ((r - pc5 + 120) % 12 || 12);
  return down >= 33 ? down : down + 12;
};
const bassThird = (sym) => {
  const c = chordOf(sym);
  const t = c.tones.find((x) => x.role === 'third');
  const r = bassRoot(sym);
  return r + ((t.pc - (r % 12) + 12) % 12);
};

// ── Arrangement ──
/** Pattern positions (eighths) by comp style and meter. */
const COMP_HITS = {
  offbeats: { '4/4': [1, 3, 5, 7], '3/4': [1, 3, 5], '6/8': [1, 2, 4, 5], '2/4': [1, 3] },
  upstrokes: { '6/8': [2, 5], '4/4': [3, 7], '3/4': [2, 4] },
  synco: { '4/4': [2, 5], '3/4': [2, 5], '6/8': [2, 5] },
  punch: { '4/4': [3, 6], '3/4': [3], '6/8': [3] },
  stabs: { '4/4': [3, 6], '3/4': [2, 4], '6/8': [2, 5] },
  waltz: { '3/4': [2, 4], '4/4': [2, 6], '6/8': [3] },
  short: { '4/4': [0, 3, 6], '3/4': [0, 3], '6/8': [0, 3], '2/4': [0, 2] },
  clipped: { '4/4': [2, 6], '3/4': [2, 4], '6/8': [3] },
  backbeat: { '4/4': [2, 6], '3/4': [2, 4], '6/8': [3], '2/4': [2] },
  downbeat: { '4/4': [0], '3/4': [0], '6/8': [0], '2/4': [0] },
};

/**
 * Drum patterns are strings, one char per eighth:
 *   K skin · k soft skin · L low skin · b brush · r rim · R double rim ·
 *   t hand tap · T light tap · D hand-drum low · c clap · . rest
 */
const DRUM_CHARS = { K: ['skin', 1], k: ['skin', 0.55], L: ['skinLow', 1], b: ['brush', 1], r: ['rim', 1], R: ['rim2', 1], t: ['tap', 1], T: ['tap', 0.55], D: ['doum', 1], c: ['clap', 1] };

// Mix (dB relative to one perceived lead at 0 dB)
// Lowest note each instrument can carry when it takes the bass line (an octave up if needed)
const BASS_FLOOR = { P: 43, Pgut: 43, Poud: 43, Pmute: 36, K: 36, G: 55, W: 55, R: 52, Racc: 52, Rnasal: 52, O: 36, S: 43 };

export const MIX = { lead: 0, under: -9, bass: -5, chords: -10, skin: -11, tick: -16 };
const dB = (x) => Math.pow(10, x / 20);

const layers = (pat) => String(pat).split('+');

/** Merge a cue's variant over its base spec (variants may change the band, sections or form). */
export function resolveSpec(cue, variant) {
  if (!variant || !cue.variants || !cue.variants[variant]) return { ...cue, variant: null };
  return { ...cue, ...cue.variants[variant], variant };
}

/**
 * Arrange a cue into events. Returns { meter, tempo, swing, barLen, bars,
 * loopLen, blocks, passes: [full, thin], loop, sections: [{letter, bar}] }.
 * Events (eighths from the start of the pass):
 *   { at, dur, part, inst, midi?, vel, prio, echo?, bar }
 * part: lead | chord | pad | bass | drum. prio: 0 tune, 1 bass/defining
 * third, 2 drums, 3 other chord tones, 4 pads/doubles (shed first).
 */
export function arrange(cue) {
  const meter = cue.meter;
  const barLen = eighthsPerBar(meter);
  const blocks = expandForm(cue.form, cue.sections, cue.formOpts);
  // The dreams: F (chords and all) replaces given bars of the expanded form
  if (cue.replace) {
    const flat = [];
    blocks.forEach((b, bi) => b.bars.forEach((_, k) => flat.push([bi, k])));
    for (const r of cue.replace) {
      r.bars.forEach((bar, i) => {
        const pos = flat[r.at - 1 + i];
        if (pos) blocks[pos[0]].bars[pos[1]] = { ...bar, notes: bar.notes.map((n) => ({ ...n })) };
      });
    }
  }
  // 29: the answering two bars of each B pass to alternating voices at half velocity
  if (cue.answerB) {
    let n = 0;
    blocks.forEach((b) => {
      if (b.letter !== 'B') return;
      const who = cue.answerB[n++ % cue.answerB.length];
      b.bars = b.bars.map((bar, k) => (k >= 2 ? { ...bar, inst: who.inst, vel: who.vel } : bar));
    });
  }
  const sections = [];
  let acc = 0;
  for (const b of blocks) { sections.push({ letter: b.letter, bar: acc }); acc += b.bars.length; }
  const loop = cue.loop !== false;
  const passes = [build(false)];
  passes.push(loop && cue.thin !== false ? build(true) : passes[0]);
  return {
    id: cue.id, variant: cue.variant || null, meter, tempo: cue.tempo, swing: !!cue.swing, barLen, bars: acc,
    loopLen: acc * barLen, blocks, sections, passes, loop,
    seconds: acc * barLen * eighthSeconds(meter, cue.tempo),
    echo: cue.echo || null, dry: !!cue.dry, dream: cue.dream || 0,
  };

  function build(thin) {
    const ev = [];
    const voices = cue.voices || ['K', 'W'];
    const comps = (cue.comp || []).filter((c, i) => !thin || i === 0);
    const drums = cue.drums || null;
    let barIdx = 0;
    let centre = 62;
    let accent = 0;
    blocks.forEach((block, bi) => {
      const thinned = thin && bi < 2; // the first eight bars, on alternate loops
      block.bars.forEach((bar, k) => {
        const len = barLength(bar);
        if (len !== barLen) throw new Error(`${cue.id}: bar ${barIdx + 1} has ${len} eighths, ${meter} needs ${barLen}`);
        const t0 = barIdx * barLen;
        const lastOfPhrase = k === block.bars.length - 1 && cue.phraseGap !== false && loop;
        const hole = bar.hole || null; // [from, to) eighths the backing keeps empty after the downbeat
        const backingOk = (at) => !(lastOfPhrase && at >= barLen - 1) && !(hole && at > hole[0] && at < hole[1]);
        // ── melody
        const vi = bar.voice ?? block.voice;
        const inst = bar.inst || voices[vi] || voices[0];
        const clipped = (cue.clipped || []).includes(inst) || !!bar.clipped;
        const lvl = dB((block.under || bar.under ? -4 : MIX.lead) + (bar.db || 0)) * (bar.vel ?? 1);
        const mel = []; // sounding melody, for the rub check
        let t = 0;
        const lastIdxOf = (p) => bar.notes.map((n) => n.p).lastIndexOf(p);
        bar.notes.forEach((n, ni) => {
          if (n.p != null) {
            mel.push({ at: t, end: t + n.d, p: n.p });
            if (!cue.mute) {
              const gate = clipped ? 0.52 : 0.9;
              ev.push({ at: t0 + t, dur: n.d * gate, written: n.d, part: 'lead', inst, midi: n.p, vel: lvl * (n.v ?? 1), prio: 0, bar: barIdx, echo: !!cue.echo && !bar.noEcho, voice: vi });
              const doubles = [...(bar.double || []), ...((!thinned && cue.double) || [])];
              for (const dbl of doubles) {
                if (dbl.only != null && (n.p !== dbl.only || ni !== lastIdxOf(dbl.only))) continue;
                if (dbl.voice != null && dbl.voice !== vi) continue;
                ev.push({ at: t0 + t, dur: n.d * 0.9, written: n.d, part: 'lead', inst: dbl.inst, midi: n.p + (dbl.oct || 0) * 12, vel: lvl * dB(dbl.db ?? -9), prio: 4, bar: barIdx });
              }
            }
          }
          t += n.d;
        });
        const leadMin = Math.min(...mel.map((m) => m.p), 127);
        const soundingAt = (x) => mel.filter((m) => x >= m.at && x < m.end).map((m) => m.p);
        // ── chords
        if (block.comp !== false && !bar.noComp) {
          for (const c of comps) {
            if (c.only && !c.only.includes(block.letter)) continue;
            const style = c.untilBar != null && barIdx >= c.untilBar ? c.then : c.style;
            const nVoices = style === 'dyads' ? 2 : c.voices || (cue.quiet ? 2 : 3);
            const ceil = Math.min(72, leadMin - 1);
            const chordDb = MIX.chords - 10 * Math.log10(Math.max(1, comps.length)) + (c.db || 0);
            const per = (pitches) => dB(chordDb) / Math.sqrt(Math.max(1, pitches.length));
            const push = (at, dur, pitches, scale = 1, extra = null) => {
              if (!backingOk(at) || !pitches.length) return;
              const v = per(pitches) * scale;
              pitches.forEach((p, i) => ev.push({ at: t0 + at, dur, part: c.pad ? 'pad' : 'chord', inst: c.inst, midi: p, vel: v, prio: i === 0 ? 1 : c.pad ? 4 : 3, bar: barIdx, ...extra }));
            };
            const voicing = (at) => voiceChord(bar.chord, { n: nVoices, prevCentre: centre, ceiling: ceil, avoid: soundingAt(at) });
            if (style === 'held' || style === 'dyads') {
              push(0, barLen * 0.98, voicing(0));
            } else if (style === 'broken' || style === 'alt' || style === 'rocking') {
              const v = voiceChord(bar.chord, { n: 3, prevCentre: centre, ceiling: ceil });
              const order = style === 'broken' ? [0, 1, 2, 1] : [0, 2, 1, 2];
              for (let e = 0; e < barLen; e++) {
                const a = (accent++ % 2) ? 0.85 : 1;
                const okP = (p) => !soundingAt(e).some((m) => rub(m, p));
                if (style === 'rocking') push(e, 1.6, (e % 2 === 0 ? v.slice(0, 2) : v.slice(-2)).filter(okP), a);
                else {
                  let p = v[order[e % order.length] % v.length];
                  if (style === 'alt' && e % 2 === 0) p = bassRoot(bar.chord) + 12; // low / high eighths
                  if (p != null && okP(p)) push(e, style === 'broken' ? 2.5 : 0.9, [p], a, style === 'alt' && e % 2 === 0 ? { low: true } : null);
                }
              }
            } else if (style === 'roots') {
              push(0, barLen * 0.9, [bassRoot(bar.chord) + 12]);
            } else {
              const hits = (COMP_HITS[style] || COMP_HITS.offbeats)[meter] || [];
              const short = c.clipped || c.brittle || style === 'clipped';
              const durOf = short ? 0.52 : style === 'short' || style === 'stabs' || style === 'punch' ? 0.7 : 0.9;
              for (const h of hits) push(h, durOf, voicing(h), (accent++ % 2) ? 0.85 : 1);
            }
            const v0 = voiceChord(bar.chord, { n: nVoices, prevCentre: centre, ceiling: ceil });
            if (v0.length) centre = Math.round(v0.reduce((s, x) => s + x, 0) / v0.length);
          }
        }
        // ── bass
        const bassOn = cue.bass && !bar.noBass && (!cue.bass.only || cue.bass.only.includes(block.letter));
        if (bassOn) {
          const bs = bar.bass || (block.bass === 'held' ? 'held' : block.bass === 'rolling' ? 'rolling' : cue.bass.style);
          const bInst = cue.bass.inst || 'bass';
          const vb = dB(MIX.bass + (cue.bass.db || 0));
          const r = bassRoot(bar.chord), f = bassFifth(bar.chord);
          const floor = BASS_FLOOR[bInst] ?? 28, ceil = bInst === 'bass' ? 55 : 127;
          const add = (at, dur, midi, v = 1) => { while (midi < floor) midi += 12; while (midi > ceil) midi -= 12; if (at === 0 || backingOk(at)) ev.push({ at: t0 + at, dur, part: 'bass', inst: bInst, midi, vel: vb * v, prio: 1, bar: barIdx }); };
          const half = halfBar(meter);
          switch (bs) {
            case 'held': add(0, barLen * 0.96, r); break;
            case 'single': add(0, barLen * 0.96, r, 0.9); break;
            case 'drone': {
              const c = chordOf(bar.chord);
              if (c.root === 2 && c.tones.some((x) => x.role === 'third' && x.iv === 3)) { add(0, barLen * 0.98, 38); add(0, barLen * 0.98, 45, 0.6); } else { add(0, half * 0.9, r); add(half, (barLen - half) * 0.9, f, 0.9); }
              break;
            }
            case 'fifthroot': add(0, half * 0.92, f); add(half, (barLen - half) * 0.92, r, 0.9); break;
            case 'walk': {
              const next = block.bars[k + 1] || blocks[bi + 1]?.bars[0] || blocks[0].bars[0];
              const nr = bassRoot(next.chord);
              const third = bassThird(bar.chord);
              const fifth = r + 7 <= 52 ? r + 7 : f;
              const scale = cue.scale || [0, 2, 4, 5, 7, 9, 11];
              const inScale = (p) => scale.includes(((p % 12) + 12) % 12);
              let up = nr + 1;
              for (let s = 1; s <= 2; s++) if (inScale(nr + s)) { up = nr + s; break; }
              let below = nr - 1;
              for (let s = 1; s <= 2; s++) if (inScale(nr - s)) { below = nr - s; break; }
              const approach = Math.abs(below - fifth) <= Math.abs(up - fifth) ? below : up;
              [r, third, fifth, approach].forEach((p, i) => add(i * 2, 1.7, p, i % 2 ? 0.85 : 1));
              break;
            }
            case 'octave': { const lo = r >= 41 ? r - 12 : r; for (let e = 0; e < barLen; e++) add(e, 0.8, e % 2 ? lo + 12 : lo, e % 2 ? 0.75 : 1); break; }
            case '332': for (let e = 0; e < barLen; e++) add(e, 0.8, r, [0, 3, 6].includes(e) ? 1 : 0.6); break;
            case 'pulse': for (let e = 0; e < barLen; e++) add(e, 0.7, r, e % 2 ? 0.7 : 0.9); break;
            case 'stride': for (let e = 0; e < barLen; e += 2) add(e, 1.4, (e / 2) % 2 ? f : r, (e / 2) % 2 ? 0.85 : 1); break;
            case 'rolling': [r, f + 12, r + 12, f + 12].forEach((p, i) => add(i * 2, 1.8, p, i % 2 ? 0.8 : 1)); break;
            case 'springy': add(0, 1.6, r); add(3, 0.8, r + 12, 0.8); add(4, 1.6, f); add(7, 0.8, r, 0.7); break;
            case 'short': add(0, 0.9, r); add(half, 0.9, f, 0.85); break;
            case 'onethree': add(0, half * 0.9, r); add(half, half * 0.9, f, 0.9); break;
            case 'waltz': add(0, 1.8, r); break;
            case 'p24': add(2, 1.6, r + 12, 0.9); add(6, 1.6, f + 12, 0.85); break; // P plays the bass on 2 and 4
            case 'pluckG3': add(0, 1.8, 55); break;
            default: add(0, half * 0.92, r); add(half, (barLen - half) * 0.92, f, 0.9);
          }
        }
        // ── drums
        const drumsHere = drums && block.drums && !thinned && !bar.noDrums
          && (!drums.only || drums.only.includes(block.letter)) && !(drums.fromBar != null && barIdx < drums.fromBar);
        const pat = drumsHere && (bar.drums || (Array.isArray(drums.pattern) ? drums.pattern[k % drums.pattern.length] : drums.pattern));
        if (pat) {
          for (const lay of layers(pat)) {
            [...lay].forEach((ch, e) => {
              const d = DRUM_CHARS[ch];
              if (!d || e >= barLen || !backingOk(e)) return;
              const skin = d[0] === 'skin' || d[0] === 'skinLow' || d[0] === 'doum';
              const v = dB((skin ? MIX.skin : MIX.tick) + (drums.db || 0)) * d[1] * ((accent++ % 2) ? 0.85 : 1);
              ev.push({ at: t0 + e, dur: 1, part: 'drum', inst: d[0], vel: v, prio: 2, bar: barIdx });
            });
          }
        }
        barIdx++;
      });
    });
    // a cue ends with its own stab (28's Old Lantern preface resolves on one Em)
    ev.sort((a, b) => a.at - b.at || a.prio - b.prio);
    return ev;
  }
}
