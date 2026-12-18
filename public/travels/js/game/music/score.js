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
  // missing T: A3–4 with the answering player
  if (mat === 'a') return s.T ? cat(take(s.A, 1, 2), take(s.T, 1, 2)) : [...take(s.A, 1, 2), ...take(s.A, 3, 4).map((b) => ({ ...b, voice: b.voice ?? 1, missingT: true }))];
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
      // the first player's own instrument (03's second L is R only where it is written)
      bars = [...bars.slice(0, 2), ...firstAttackSustained(bars.slice(2)).map((b) => ({ ...b, voice: 0, inst: undefined, db: undefined }))];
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
// Rank by harmonic role, independent of pitch order: the third and the
// seventh are kept, a doubled root goes before either, the fifth goes first.
const ROLE_RANK = { third: 0, seventh: 1, dim5: 2, root: 3, fifth: 4, ext: 9 };
const pcOf = (m) => ((m % 12) + 12) % 12;
const rubPc = (a, b) => { const d = Math.abs(pcOf(a) - pcOf(b)); return d === 1 || d === 11; };
const toMidi = (x) => (typeof x === 'number' ? x : noteToMidi(x));

/**
 * Choose up to `n` chord voices (MIDI) for a chord under a melody: two
 * connected voices by default, G3–C5 first, down to E3 only to keep a
 * defining third (or seventh) under a low tune; common tones kept and each
 * voice's travel minimised; no inner minor second, no major second with its
 * lower note below C4; never root and major seventh together.
 * @param {string} sym chord symbol
 * @param {{ n?: number, prev?: number[], prevCentre?: number, ceiling?: number, avoid?: number[] }} o
 *   avoid = melody pitches (any octave) the voices must not rub
 */
export function voiceChord(sym, { n = 2, prev = null, prevCentre = 62, ceiling = 72, avoid = [], tune = [] } = {}) {
  const c = chordOf(sym);
  // a root the tune already sings is a doubled root: it goes before the fifth
  const sung = new Set(tune.map(pcOf));
  const rank = (t) => (t.role === 'root' && sung.has(t.pc) ? 4.5 : ROLE_RANK[t.role]);
  const ranked = c.tones.filter((t) => t.role !== 'ext').sort((a, b) => rank(a) - rank(b));
  const safe = ranked.filter((t) => !avoid.some((p) => p != null && rubPc(t.pc, p)));
  const pool = safe.length ? safe : ranked;
  const pick = [];
  for (const t of pool) {
    if (pick.length >= n) break;
    if (pick.some((x) => rubPc(x.pc, t.pc))) continue; // never root and major seventh together
    pick.push(t);
  }
  const hi = Math.max(57, Math.min(72, ceiling));
  const lowest = Math.min(...tune, 127);
  const cands = pick.map((t) => {
    const at = (lo, top = hi) => { const o = []; for (let m = lo; m <= top; m++) if (pcOf(m) === t.pc) o.push(m); return o; };
    let o = at(55);
    if (!o.length) o = at(52); // E3–F#3: keep a defining third (or a second voice) under a low tune
    if (!o.length && (t.role === 'third' || t.role === 'seventh') && pcOf(lowest) === t.pc) o = [lowest]; // the third in unison with the tune
    return o;
  }).filter((o) => o.length);
  if (!cands.length) return [];
  const ref = prev && prev.length ? prev : [prevCentre];
  const travel = (m) => Math.min(...ref.map((x) => Math.abs(m - x)));
  let best = null, bestCost = Infinity;
  const walk = (i, chosen) => {
    if (i === cands.length) {
      const v = [...chosen].sort((a, b) => a - b);
      for (let k = 1; k < v.length; k++) {
        const d = v[k] - v[k - 1];
        if (d <= 0 || d === 1 || (d === 2 && v[k - 1] < 60) || d > 12) return;
      }
      const cost = v.reduce((sum, m) => sum + travel(m), 0) + (v.length > 1 ? Math.abs(v.at(-1) - v[0] - 7) * 0.15 : 0);
      if (cost < bestCost) { bestCost = cost; best = v; }
      return;
    }
    for (const m of cands[i]) walk(i + 1, [...chosen, m]);
  };
  walk(0, []);
  if (!best) {
    // fall back: the best-ranked voice alone
    best = [cands[0].reduce((a, m) => (travel(m) < travel(a) ? m : a), cands[0][0])];
  }
  return best;
}

/** Bass pitch for a chord: the root (or slash bass) in D2–C#3. */
export const bassRoot = (sym) => 38 + ((chordOf(sym).bass - 2 + 12) % 12);
/** The chord's real fifth above its root: a perfect fifth, or the flat fifth of a half-diminished chord. */
export const fifthInterval = (sym) => (chordOf(sym).tones.find((t) => t.role === 'fifth' || t.role === 'dim5')?.iv ?? 7);
/**
 * The fifth for a root/fifth figure: the one closest to the root that also
 * leads within an octave of the next bass downbeat (A2 over A1 before Bb2,
 * B2 or C3). From the chord's own fifth or flat fifth.
 */
export function bassFifth(sym, next = null) {
  const r = bassRoot(sym);
  const c = chordOf(sym);
  const pc5 = (c.root + fifthInterval(sym)) % 12;
  const down = r - ((r - pc5 + 120) % 12 || 12);
  const up = down + 12;
  const opts = [down, up].filter((m) => m >= 33 && m <= 55).sort((a, b) => Math.abs(a - r) - Math.abs(b - r));
  if (next != null) {
    const ok = opts.filter((m) => Math.abs(m - next) < 12);
    if (ok.length) return ok[0];
  }
  return opts[0] ?? (down >= 33 ? down : up);
}
const bassThird = (sym) => {
  const c = chordOf(sym);
  const t = c.tones.find((x) => x.role === 'third');
  const r = bassRoot(sym);
  return r + ((t.pc - (r % 12) + 12) % 12);
};
/** Bass pitch classes that belong to a chord (its tones and its slash bass). */
export const chordPcs = (sym) => { const c = chordOf(sym); return new Set([...c.tones.map((t) => t.pc), c.bass]); };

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
 *   t hand tap · T light tap · D hand-drum low · d light hand-drum low · c clap · . rest
 */
const DRUM_CHARS = { K: ['skin', 1], k: ['skin', 0.55], L: ['skinLow', 1], b: ['brush', 1], r: ['rim', 1], R: ['rim2', 1], t: ['tap', 1], T: ['tap', 0.55], D: ['doum', 1], d: ['doum', 0.55], c: ['clap', 1] };

// Lowest note each instrument can carry when it takes the bass line (an octave up if needed)
const BASS_FLOOR = { P: 43, Pgut: 43, Poud: 43, Pmute: 36, K: 36, G: 55, W: 55, R: 52, Racc: 52, Rnasal: 52, O: 36, S: 43 };

// Mix (dB relative to one perceived lead at 0 dB)
export const MIX = { lead: 0, under: -9, bass: -5, chords: -10, skin: -11, tick: -16 };
const dB = (x) => Math.pow(10, x / 20);

const layers = (pat) => String(pat).split('+');

/** Merge a cue's variant over its base spec (variants may change the band, sections or form). */
export function resolveSpec(cue, variant) {
  if (!variant || !cue.variants || !cue.variants[variant]) return { ...cue, variant: null };
  return { ...cue, ...cue.variants[variant], variant };
}

// 12's rocking P: single notes of a third, alternating, per chord (A3 instead of D4 under C#5)
const ROCK_THIRDS = { D6: [59, 62], Em7: [55, 59], 'Em7/G': [55, 59], Gmaj9: [55, 59], A7: [57, 61], Bm: [59, 62], Bm9: [59, 62], Bm7: [59, 62] };

/**
 * Arrange a cue into events. Returns { meter, tempo, swing, barLen, bars,
 * loopLen, blocks, passes: [full, second], loop, sections: [{letter, bar}] }.
 * Events (eighths from the start of the pass):
 *   { at, dur, part, inst, midi?, vel, prio, echo?, dry?, bar }
 * part: lead | chord | pad | bass | drum. prio: 0 tune, 1 bass/defining
 * third, 2 drums, 3 other chord tones, 4 pads/doubles (shed first).
 *
 * The second pass: thinned in bars 1–8 only (lead, bass, one chord
 * instrument), or — for sparse drumless loops whose passes would be
 * identical (`vary`) — a light variation in bars 5–8.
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
  // 29: the answering two bars of each B pass to alternating voices
  if (cue.answerB) {
    let n = 0;
    blocks.forEach((b) => {
      if (b.letter !== 'B') return;
      const who = cue.answerB[n++ % cue.answerB.length];
      b.bars = b.bars.map((bar, k) => (k >= 2 ? { ...bar, inst: who.inst, vel: who.vel } : bar));
    });
  }
  // Before a reveal (06, 12) b1–2 give only the final two attacks of each bar
  if (cue.bLastTwo) {
    blocks.forEach((b) => {
      if (b.letter !== 'b') return;
      b.bars = [...lastTwoPitched(b.bars.slice(0, 2)), ...b.bars.slice(2)];
    });
  }
  const flatBars = blocks.flatMap((b) => b.bars);
  const sections = [];
  let acc = 0;
  for (const b of blocks) { sections.push({ letter: b.letter, bar: acc }); acc += b.bars.length; }
  const loop = cue.loop !== false;
  const es = eighthSeconds(meter, cue.tempo);
  const passes = [build(0)];
  passes.push(loop && cue.thin !== false ? build(1) : passes[0]);
  return {
    id: cue.id, variant: cue.variant || null, meter, tempo: cue.tempo, swing: !!cue.swing, barLen, bars: acc,
    loopLen: acc * barLen, blocks, sections, passes, loop,
    seconds: acc * barLen * es,
    echo: cue.echo || null, dry: !!cue.dry, dream: cue.dream || 0,
  };

  function build(second) {
    const ev = [];
    const voices = cue.voices || ['K', 'W'];
    const drums = cue.drums || null;
    const vary = second && cue.thin === 'vary';
    const thinPass = second && !vary;
    const fadeE = 0.06 / es; // an exposed backing note clears the tune by 60 ms
    const accents = new Map(); // 15% alternate accents, independently per rhythm part
    const accent = (key) => { const n = accents.get(key) || 0; accents.set(key, n + 1); return n % 2 ? 0.85 : 1; };
    // ── pass 1: the tune (and its doubles), everywhere, so the backing can see all of it
    const mel = []; // { at, end, p } absolute eighths, written lengths
    let barIdx = 0;
    const info = [];
    blocks.forEach((block, bi) => {
      block.bars.forEach((bar, k) => {
        const len = barLength(bar);
        if (len !== barLen) throw new Error(`${cue.id}: bar ${barIdx + 1} has ${len} eighths, ${meter} needs ${barLen}`);
        const t0 = barIdx * barLen;
        const thinned = thinPass && barIdx < 8; // the first eight bars, on alternate loops
        const vi = bar.voice ?? block.voice;
        const inst = bar.inst || voices[vi] || voices[0];
        const clipped = bar.gate == null && ((cue.clipped || []).includes(inst) || !!bar.clipped);
        const lvl = dB((block.under || bar.under ? -4 : MIX.lead) + (bar.db || 0)) * (bar.vel ?? 1);
        const dryVoice = (cue.dryVoices || []).includes(vi) && !bar.wet;
        const echoOn = !!cue.echo && !bar.noEcho && !dryVoice && (cue.echoVoice == null || cue.echoVoice === vi);
        let t = 0;
        const lastIdxOf = (p) => bar.notes.map((n) => n.p).lastIndexOf(p);
        bar.notes.forEach((n, ni) => {
          if (n.p != null) {
            mel.push({ at: t0 + t, end: t0 + t + n.d, p: n.p });
            if (!cue.mute) {
              const gate = bar.gate ?? (clipped ? 0.52 : 0.9);
              ev.push({ at: t0 + t, dur: n.d * gate, written: n.d, part: 'lead', inst, midi: n.p, vel: lvl * (n.v ?? 1), prio: 0, bar: barIdx, echo: echoOn, voice: vi, ...(dryVoice || bar.dry ? { dry: true } : null) });
              const doubles = [...(bar.double || []), ...((!thinned && cue.double) || [])];
              for (const dbl of doubles) {
                if (dbl.only != null && (n.p !== dbl.only || ni !== lastIdxOf(dbl.only))) continue;
                if (dbl.voice != null && dbl.voice !== vi) continue;
                const m = n.p + (dbl.oct || 0) * 12;
                mel.push({ at: t0 + t, end: t0 + t + n.d, p: m });
                ev.push({ at: t0 + t, dur: n.d * 0.9, written: n.d, part: 'lead', inst: dbl.inst, midi: m, vel: lvl * dB(dbl.db ?? -9), prio: 4, bar: barIdx });
              }
            }
          }
          t += n.d;
        });
        info.push({ block, bi, k, bar, t0, thinned, barIdx });
        barIdx++;
      });
    });
    // the melody that sounds over [a, b): its notes
    const melIn = (a, b) => mel.filter((m) => m.at < b - 1e-9 && m.end > a + 1e-9);
    /** First rub against the tune over [a, b) for pitch p (null if none). */
    const rubAt = (p, a, b) => {
      let first = null;
      for (const m of melIn(a, b)) if (rubPc(p, m.p) && (first == null || m.at < first)) first = Math.max(a, m.at);
      return first;
    };
    const bassRubAt = (p, a, b, sym) => {
      const c = chordOf(sym);
      let first = null;
      for (const m of melIn(a, b)) {
        if (!rubPc(p, m.p)) continue;
        // a distant bass root under its written major seventh is fine
        if (pcOf(p) === c.bass && pcOf(m.p) === (c.bass + 11) % 12 && m.p - p >= 12) continue;
        if (first == null || m.at < first) first = Math.max(a, m.at);
      }
      return first;
    };

    // ── pass 2: the backing
    let prevShell = null;
    for (const { block, bi, k, bar, t0, thinned, barIdx: bIdx } of info) {
      const lastOfPhrase = k === block.bars.length - 1 && cue.phraseGap !== false && loop;
      const hole = bar.hole || null; // [from, to) eighths the backing keeps empty after the downbeat
      const bare = (cue.bareBars || []).includes(bIdx); // 16: the first double chime exposed
      const backingOk = (at) => !bare && !(lastOfPhrase && at >= barLen - 1) && !(hole && at > hole[0] && at < hole[1]);
      const inVary = vary && bIdx >= 4 && bIdx < 8; // bars 5–8 of every second pass
      const late = bar.late ? { ...bar.late, ...(cue.lateMode || {}) } : null;
      const barMel = melIn(t0, t0 + barLen);
      const leadMin = Math.min(...barMel.map((m) => m.p), 127);
      const ceil = Math.min(72, leadMin - 1);
      const nextBar = flatBars[bIdx + 1] || flatBars[0];
      // ── chords
      let comps = Array.isArray(block.comp) ? block.comp : block.comp === false || bar.noComp ? [] : (cue.comp || []);
      if (thinned) comps = comps.slice(0, 1);
      if (bar.comp) comps = bar.comp;
      // the bar's shell: one set of chord tones every comping part shares
      const shellFor = (n) => {
        if (bar.shell) return bar.shell.map(toMidi);
        const conflictEarly = (pc) => barMel.some((m) => rubPc(pc, m.p) && m.at < t0 + barLen * 0.5);
        const avoid = [...new Set(barMel.filter((m) => m.at <= t0 + 0.01 || chordOf(bar.chord).tones.some((tn) => rubPc(tn.pc, m.p) && conflictEarly(tn.pc))).map((m) => m.p))];
        let v = voiceChord(bar.chord, { n, prev: prevShell, ceiling: ceil, avoid, tune: barMel.map((m) => m.p) });
        if (cue.shells && cue.shells[bIdx + 1]) v = cue.shells[bIdx + 1].map(toMidi);
        return v;
      };
      const nMax = Math.max(2, ...comps.map((c) => c.voices || 2));
      const shell = shellFor(nMax);
      if (shell.length) prevShell = shell;
      const third = chordOf(bar.chord).tones.find((x) => x.role === 'third')?.pc;
      if (!cue.mute || comps.length) {
        comps.forEach((c, ci) => {
          if (c.only && !c.only.includes(block.letter)) return;
          let style = c.untilBar != null && bIdx >= c.untilBar ? c.then : c.style;
          const clippedHits = c.clipped || c.brittle || style === 'clipped' || (c.untilBar != null && bIdx >= c.untilBar && c.thenClipped);
          let chordDb = MIX.chords - 10 * Math.log10(Math.max(1, comps.length)) + (c.db || 0);
          let nV = c.voices || 2;
          if (inVary && c.inst === 'S' && cue.varyS !== false) { chordDb -= 3; nV = 2; }
          const per = (pitches) => dB(chordDb) / Math.sqrt(Math.max(1, pitches.length));
          const prioOf = (p) => (pcOf(p) === third ? 1 : c.pad ? 4 : 3);
          const extra = c.dry ? { dry: true } : null;
          const push = (at, dur, pitches, scale = 1, mark = null) => {
            if (!backingOk(at) || !pitches.length) return;
            const v = per(pitches) * scale;
            for (const p0 of pitches) {
              // voice for the length of the note: a later rub shortens it to clear the tune by 60 ms
              let d = Math.min(dur, barLen - at); // never across the next harmonic change
              const r = rubAt(p0, t0 + at, t0 + at + d);
              if (r != null) {
                if (r <= t0 + at + 0.01) continue; // rubs at its attack: leave it out
                d = Math.min(d, r - (t0 + at) - fadeE);
                if (d < 0.2) continue;
              }
              ev.push({ at: t0 + at, dur: d, part: c.pad ? 'pad' : 'chord', inst: c.inst, midi: p0, vel: v, prio: prioOf(p0), bar: bIdx, ...extra, ...mark });
            }
          };
          const sh = shell.slice(0, nV);
          if (late) {
            // the late D: S holds [F#3 B3] from one; P one soft F#3 (credits) or the pair then the pulse (home)
            if (c.inst === 'S' && late.s) push(0, barLen * 0.98, late.s.map(toMidi));
            else if (c.inst !== 'S' && late.p === 'one') push(0, 1.6, [toMidi(late.s?.[0] ?? 54)], 0.6);
            else if (c.inst !== 'S' && late.p === 'pulse') {
              push(0, 0.9, late.s.map(toMidi));
              for (const h of (COMP_HITS[style] || COMP_HITS.offbeats)[meter] || []) if (h >= 4) push(h, 0.9, late.s.map(toMidi), accent(`c${ci}`));
            }
            return;
          }
          if (style === 'held' || style === 'dyads') {
            let held = style === 'dyads' ? sh.slice(0, 2) : sh;
            const rocker = comps.find((x) => x.style === 'rocking' && x !== c);
            if (rocker) {
              // under 12's rocking thirds the strings carry the remaining harmony, clear of them
              const rock = ROCK_THIRDS[bar.chord] || [];
              const clash = (p) => rock.some((q) => q === p || Math.abs(q - p) === 1 || (Math.abs(q - p) === 2 && Math.min(p, q) < 60) || pcOf(q) === pcOf(p));
              held = held.map((p) => (clash(p) && p + 12 <= ceil && !clash(p + 12) ? p + 12 : p)).filter((p) => !clash(p));
              if (!held.length) {
                const rest = chordOf(bar.chord).tones.filter((tn) => tn.role !== 'ext' && !rock.some((q) => pcOf(q) === tn.pc));
                for (const tn of rest) for (let m = 60; m <= ceil; m++) if (pcOf(m) === tn.pc && !clash(m) && !barMel.some((x) => rubPc(x.p, m))) { held = [m]; break; }
              }
            }
            push(0, barLen * 0.98, held);
          } else if (style === 'moving') {
            // 38's second H: start each dyad above on 0, move one note on 4
            const [x, y] = bar.move ? bar.move.map((d) => d.map(toMidi)) : [sh, sh];
            const keep = x.filter((p) => y.includes(p));
            push(0, barLen * 0.98, keep);
            push(0, barLen / 2 * 0.98, x.filter((p) => !keep.includes(p)));
            push(barLen / 2, barLen / 2 * 0.98, y.filter((p) => !keep.includes(p)));
          } else if (style === 'lowroot') {
            // low P on 0 and 4: root then fifth around D3–C#4, omitted where it crowds S
            const r = chordOf(bar.chord).root;
            const iv = fifthInterval(bar.chord);
            const place = (pc) => { for (let m = 50; m <= 61; m++) if (pcOf(m) === pc) return m; return null; };
            const sNotes = bar.move ? bar.move.flat().map(toMidi) : shell;
            for (const [h, pc] of [[0, r], [barLen / 2, (r + iv) % 12]]) {
              const m = place(pc);
              if (m == null || sNotes.some((x) => Math.abs(x - m) <= 2)) continue;
              push(h, 0.9, [m], accent(`c${ci}`), { low: true });
            }
          } else if (style === 'broken' || style === 'alt' || style === 'rocking') {
            const rock = style === 'rocking' ? (ROCK_THIRDS[bar.chord] || sh.slice(0, 2)) : null;
            for (let e = 0; e < barLen; e++) {
              const a = accent(`c${ci}`);
              let p;
              if (rock) {
                p = rock[e % 2];
                // A3 instead of D4 under C#5
                if (pcOf(p) === 2 && barMel.some((m) => pcOf(m.p) === 1 && m.at < t0 + e + 0.85 && m.end > t0 + e)) p = 57;
                push(e, 0.85, [p], a);
                continue;
              }
              if (style === 'alt' && e % 2 === 0) p = bassRoot(bar.chord) + 12; // low / high eighths
              else p = sh.length ? sh[(style === 'alt' ? (e >> 1) : e) % sh.length] : null;
              if (p != null) push(e, 0.9, [p], a, style === 'alt' && e % 2 === 0 ? { low: true } : null); // a 0.9-eighth gate at most
            }
          } else if (style === 'roots') {
            push(0, barLen * 0.9, [bassRoot(bar.chord) + 12], undefined, { low: true });
          } else {
            const hits = (COMP_HITS[style] || COMP_HITS.offbeats)[meter] || [];
            const durOf = clippedHits ? 0.52 : style === 'short' || style === 'stabs' || style === 'punch' ? 0.7 : 0.9;
            for (const h of hits) {
              if (inVary && cue.varyP && c.inst === 'P' && h === cue.varyP) continue; // 08: beat three out there
              push(h, durOf, sh, accent(`c${ci}`));
            }
          }
        });
      }
      // ── bass
      const bassOn = cue.bass && !bar.noBass && (!cue.bass.only || cue.bass.only.includes(block.letter));
      if (bassOn) {
        const bs = late?.bass || bar.bass || (block.bass === 'held' ? 'held' : block.bass === 'rolling' ? 'rolling' : cue.bass.style);
        const bInst = cue.bass.inst || 'bass';
        const vb = dB(MIX.bass + (cue.bass.db || 0));
        const sym = bar.chord;
        const r = bassRoot(sym);
        const nextRoot = bassRoot(nextBar.chord);
        const f = bassFifth(sym, nextRoot);
        const iv5 = fifthInterval(sym);
        const floor = BASS_FLOOR[bInst] ?? 28, ceilB = bInst === 'bass' ? 55 : 127;
        let attack = 0;
        const add = (at, dur, midi, v = 1, { approach = false } = {}) => {
          while (midi < floor) midi += 12;
          while (midi > ceilB) midi -= 12;
          if (bare || !(at === 0 || backingOk(at))) return;
          const n = attack++;
          if (inVary && cue.varyBass2 && n === 1) v *= dB(-3); // 19, 27-chess/Toronto: the second attack lighter there
          let d = Math.min(dur, barLen - at);
          const rb = bassRubAt(midi, t0 + at, t0 + at + d, sym);
          if (rb != null) {
            if (rb <= t0 + at + 0.01) {
              if (!approach && pcOf(midi) !== chordOf(sym).bass) { midi = r; if (bassRubAt(midi, t0 + at, t0 + at + d, sym) != null) return; } else if (!approach) return;
            } else d = Math.max(0.25, rb - (t0 + at) - fadeE);
          }
          ev.push({ at: t0 + at, dur: d, part: 'bass', inst: bInst, midi, vel: vb * v, prio: 1, bar: bIdx, ...(approach ? { approach: true } : null) });
        };
        const half = halfBar(meter);
        switch (bs) {
          case 'held': add(0, barLen * 0.96, r); break;
          case 'single': add(0, barLen * 0.96, r, 0.9); break;
          case 'drone': {
            const c = chordOf(sym);
            if (c.root === 2 && c.tones.some((x) => x.role === 'third' && x.iv === 3)) { add(0, barLen * 0.98, 38); add(0, barLen * 0.98, 45, 0.6); } else { add(0, half * 0.9, r); add(half, (barLen - half) * 0.9, f, 0.9); }
            break;
          }
          case 'fifthroot': add(0, half * 0.92, f); add(half, (barLen - half) * 0.92, r, 0.9); break;
          case 'walk': {
            const third3 = bassThird(sym);
            const fifth = r + iv5 <= 52 ? r + iv5 : bassFifth(sym);
            const scale = cue.scale || [0, 2, 4, 5, 7, 9, 11];
            const inScale = (p) => scale.includes(pcOf(p));
            let up = nextRoot + 1;
            for (let s2 = 1; s2 <= 2; s2++) if (inScale(nextRoot + s2)) { up = nextRoot + s2; break; }
            let below = nextRoot - 1;
            for (let s2 = 1; s2 <= 2; s2++) if (inScale(nextRoot - s2)) { below = nextRoot - s2; break; }
            let approach = Math.abs(below - fifth) <= Math.abs(up - fifth) ? below : up;
            let short = false;
            if (approach === fifth) {
              // the closer neighbour repeats the fifth: take the other one, unless it rubs the tune
              const other = approach === below ? up : below;
              if (rubAt(other, t0 + 6, t0 + 8) == null) approach = other;
              else short = true; // keep it, but as a one-eighth lead-in at 70%
            }
            add(0, 1.7, r);
            add(2, 1.7, third3, 0.85);
            add(4, 1.7, fifth);
            add(6, short ? 1 : 1.7, approach, short ? 0.7 : 0.85, { approach: true });
            break;
          }
          case 'octave': { const lo = r >= 41 ? r - 12 : r; for (let e = 0; e < barLen; e++) add(e, 0.8, e % 2 ? lo + 12 : lo, e % 2 ? 0.75 : 1); break; }
          case '332': for (let e = 0; e < barLen; e++) add(e, 0.8, r, [0, 3, 6].includes(e) ? 1 : 0.6); break;
          case 'pulse': for (let e = 0; e < barLen; e++) add(e, 0.7, r, e % 2 ? 0.7 : 0.9); break;
          case 'stride': for (let e = 0; e < barLen; e += 2) add(e, 1.4, (e / 2) % 2 ? f : r, (e / 2) % 2 ? 0.85 : 1); break;
          case 'rolling': {
            // root, upper fifth, third, upper fifth (Bm: B2 F#3 D3 F#3); high roots fold down first
            const rr = r + iv5 > 55 ? r - 12 : r;
            const th = rr + ((chordOf(sym).tones.find((x) => x.role === 'third').pc - pcOf(rr) + 12) % 12);
            [rr, rr + iv5, th, rr + iv5].forEach((p, i) => add(i * 2, 1.8, p, i % 2 ? 0.8 : 1));
            break;
          }
          case 'springy': {
            // G2 G3 D3 G2 at 0/3/4/7: the high pickup comes down to the upper fifth
            const hiP = r + 12 <= 55 ? r + 12 : bassThird(sym) + (bassThird(sym) < r ? 12 : 0);
            add(0, 1.6, r); add(3, 0.8, hiP, 0.8); add(4, 1.6, r + iv5 <= 55 ? r + iv5 : f); add(7, 0.8, r, 0.7);
            break;
          }
          case 'short': add(0, 0.9, r); add(half, 0.9, f, 0.85); break;
          case 'onethree': add(0, half * 0.9, r); add(half, half * 0.9, f, 0.9); break;
          case 'waltz': add(0, 1.8, r); break;
          case 'p24': add(2, 1.6, r + 12, 0.9); add(6, 1.6, f + 12, 0.85); break; // P plays the bass on 2 and 4
          case 'pluckG3': add(0, 1.8, 55); break;
          default: add(0, half * 0.92, r); add(half, (barLen - half) * 0.92, f, 0.9);
        }
      }
      // ── drums
      const drumsHere = drums && block.drums && !thinned && !bar.noDrums && !(late && !late.drums)
        && (!drums.only || drums.only.includes(block.letter)) && !(drums.fromBar != null && bIdx < drums.fromBar);
      const pat = drumsHere && ((late && late.drums) || bar.drums || (Array.isArray(drums.pattern) ? drums.pattern[k % drums.pattern.length] : drums.pattern));
      if (pat) {
        layers(pat).forEach((lay, li) => {
          [...lay].forEach((ch, e) => {
            const d = DRUM_CHARS[ch];
            if (!d || e >= barLen || !backingOk(e)) return;
            const skin = d[0] === 'skin' || d[0] === 'skinLow' || d[0] === 'doum';
            const v = dB((skin ? MIX.skin : MIX.tick) + (drums.db || 0)) * d[1] * accent(`d${li}:${d[0]}`);
            ev.push({ at: t0 + e, dur: 1, part: 'drum', inst: d[0], vel: v, prio: 2, bar: bIdx });
          });
        });
      }
    }
    ev.sort((a, b) => a.at - b.at || a.prio - b.prio);
    return ev;
  }
}
