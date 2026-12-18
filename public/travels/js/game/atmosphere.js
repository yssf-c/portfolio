// ═══════════════════════════════════════════════
// ATMOSPHERE — resolves the weather / colour grade /
// time of day to draw, from (in order of precedence):
//   1. a story override  (preset id, or partial object)
//   2. the region's entry in data/atmosphere.js
//   3. the region `look` ({ palette, weather, time, tint })
//   4. ATMOSPHERE_DEFAULTS
// Pure and DOM-free (Node tests import it). The renderer
// resolves only when its inputs change, never per frame.
// ═══════════════════════════════════════════════

import {
  ATMOSPHERE_DEFAULTS, REGION_ATMOSPHERE, ATMOSPHERE_PRESETS,
} from '../../data/atmosphere.js';

export { ATMOSPHERE_DEFAULTS, REGION_ATMOSPHERE, ATMOSPHERE_PRESETS };
export const PRESET_IDS = Object.keys(ATMOSPHERE_PRESETS);

// When no region id is known, a look's palette names its region
export const PALETTE_REGION = {
  rainforest: 'pacific',
  alpine: 'rockies',
  temperate: 'ontario',
  maritime: 'maritimes',
  ocean: 'atlantic',
  mediterranean: 'iberia',
  desert: 'morocco',
  city: 'newyork',
};

// Look-only fallback (a region with no atmosphere entry yet)
const WEATHER_FROM_LOOK = {
  drizzle: { rain: 0.45, mist: 0.4, wind: -0.25, clouds: 0 },
  rain: { rain: 0.7, mist: 0.3, wind: -0.3, clouds: 0 },
  fog: { fog: 0.2, mist: 0.5, clouds: 0.4 },
  spray: { mist: 0.25, wind: 0.6 },
  wind: { mist: 0.12, wind: 0.45 },
  breeze: { wind: 0.4 },
  snow: { mist: 0.15, wind: 0.2 },
};

const clamp01 = (v) => (v > 1 ? 1 : v < 0 ? 0 : v);
const num = (v, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : d);

function rgbaCss(c) {
  if (!Array.isArray(c) || c.length < 3) return null;
  const a = c.length > 3 ? clamp01(num(c[3], 1)) : 1;
  if (a <= 0) return null;
  return `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
}

// grade [r,g,b,strength] → the colour to multiply with (white = no change)
function gradeCss(g) {
  if (!Array.isArray(g) || g.length < 3) return null;
  const k = g.length > 3 ? clamp01(num(g[3], 1)) : 1;
  if (k <= 0) return null;
  const m = (c) => Math.round(255 - (255 - num(c, 255)) * k);
  return `rgb(${m(g[0])},${m(g[1])},${m(g[2])})`;
}

// 'rgba(r,g,b,a)' / 'rgb(r,g,b)' / '#rrggbb' → [r,g,b,a] (null if unparseable)
export function parseColor(css) {
  if (typeof css !== 'string') return null;
  const m = /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*(?:,\s*([\d.]+)\s*)?\)$/.exec(css.trim());
  if (m) return [+m[1], +m[2], +m[3], m[4] === undefined ? 1 : +m[4]];
  const h = /^#([0-9a-f]{6})$/i.exec(css.trim());
  if (h) { const n = parseInt(h[1], 16); return [n >> 16, (n >> 8) & 255, n & 255, 1]; }
  return null;
}

// Two flat source-over layers → one equivalent [r,g,b,a]
function over(lo, hi) {
  if (!lo) return hi; if (!hi) return lo;
  const a1 = clamp01(num(lo[3], 1)), a2 = clamp01(num(hi[3], 1));
  const A = 1 - (1 - a1) * (1 - a2);
  if (A <= 0) return null;
  const mix = (i) => Math.round((lo[i] * a1 * (1 - a2) + hi[i] * a2) / A);
  return [mix(0), mix(1), mix(2), Math.round(A * 1000) / 1000];
}

/**
 * Normalize an override into a partial atmosphere object (or null).
 *   'storm'                         → the 'storm' preset
 *   { rain: 0 }                     → merged over the region
 *   { preset: 'storm', wind: 1 }    → preset, then those fields
 */
export function overrideLayers(override) {
  if (override == null || override === false) return null;
  if (typeof override === 'string') {
    const p = ATMOSPHERE_PRESETS[override];
    return p ? { preset: override, replace: true, fields: p } : null;
  }
  if (typeof override === 'object') {
    const { preset, ...rest } = override;
    if (typeof preset === 'string' && ATMOSPHERE_PRESETS[preset]) {
      return { preset, replace: true, fields: { ...ATMOSPHERE_PRESETS[preset], ...rest } };
    }
    return { preset: null, replace: false, fields: rest };
  }
  return null;
}

/** Region id for a look (via its palette), or null. */
export function regionFromLook(look) {
  return (look && PALETTE_REGION[look.palette]) || null;
}

/**
 * @param {object} o
 * @param {string} [o.regionId]  current region id (world.regionAt / s.region)
 * @param {object} [o.look]      region look { palette, weather, time, tint }
 * @param {string|object} [o.override] preset id | partial atmosphere | null
 * @param {boolean} [o.themeNight] site theme is night (only fills nightTarget)
 * @param {boolean} [o.interior] interiors get no weather (tint/grade dropped)
 * @param {boolean} [o.openAir] an open-air interior map (map.gradeable: the
 *   Kasbah lanes, the gorge): a story override's grade / wash / tint still
 *   applies there; weather stays off. Without an override nothing changes.
 * @returns {{ regionId, preset, weather, time, grade, gradeCss, wash, washCss,
 *   tint, overlayCss (wash + tint as one fill), tintCss (unparseable tint), rain, mist, fog, sight, wind, night, nightTarget, stars, lightning, clouds }}
 */
export function resolveAtmosphere({ regionId = null, look = null, override = null, themeNight, interior = false, openAir = false } = {}) {
  const rid = (regionId && REGION_ATMOSPHERE[regionId]) ? regionId : (regionId || regionFromLook(look));
  let base = rid && REGION_ATMOSPHERE[rid];
  if (!base && look) {
    base = { weather: look.weather || 'clear', time: look.time || 'day', ...(WEATHER_FROM_LOOK[look.weather] || {}) };
  }
  const ov = overrideLayers(override);
  const a = ov && ov.replace
    ? { ...ATMOSPHERE_DEFAULTS, ...ov.fields }
    : { ...ATMOSPHERE_DEFAULTS, ...(base || {}), ...(ov ? ov.fields : {}) };

  // look.tint keeps working: a flat wash under the grade (dropped by presets
  // that replace the scene, and by an explicit `tint: null` override)
  let tint = look && typeof look.tint === 'string' ? look.tint : null;
  if (ov && ov.replace) tint = null;
  if (ov && 'tint' in ov.fields) tint = typeof ov.fields.tint === 'string' ? ov.fields.tint : null;

  const night = a.night == null ? null : clamp01(num(a.night, 0));
  const wash = Array.isArray(a.wash) ? a.wash.slice(0, 4) : null;
  const tintRgba = parseColor(tint);
  // wash + region tint folded into one flat overlay (one fill per frame);
  // a tint the parser can't read is kept as a separate fill (tintCss)
  const overlay = over(wash && wash.length > 3 ? wash : wash ? [...wash, 1] : null, tintRgba);
  const out = {
    regionId: rid || null,
    preset: ov ? ov.preset : null,
    weather: String(a.weather || 'clear'),
    time: String(a.time || 'day'),
    grade: Array.isArray(a.grade) ? a.grade.slice(0, 4) : null,
    gradeCss: gradeCss(a.grade),
    wash,
    washCss: rgbaCss(wash),
    tint,
    overlayCss: rgbaCss(overlay),
    tintCss: tint && !tintRgba ? tint : null,
    rain: clamp01(num(a.rain)),
    mist: clamp01(num(a.mist)),
    fog: clamp01(num(a.fog)),
    sight: Math.max(0, num(a.sight)),
    wind: Math.max(-1, Math.min(1, num(a.wind))),
    night,
    nightTarget: night != null ? night : (themeNight == null ? null : (themeNight ? 1 : 0)),
    nightDepth: Math.max(0.2, Math.min(0.95, num(a.nightDepth, 0.66))),
    stars: !!a.stars,
    lightning: !!a.lightning,
    clouds: clamp01(num(a.clouds, 1)),
    leaves: clamp01(num(a.leaves)),
    snow: clamp01(num(a.snow)),
    petals: clamp01(num(a.petals)),
  };
  if (interior) {
    // indoors: no weather, no outdoor grade; forced night/day still applies
    if (!(openAir && override)) {
      out.grade = null; out.gradeCss = null; out.wash = null; out.washCss = null; out.tint = null;
      out.overlayCss = null; out.tintCss = null;
    }
    out.rain = 0; out.mist = 0; out.fog = 0; out.sight = 0; out.stars = false; out.lightning = false; out.clouds = 0; out.leaves = 0; out.snow = 0; out.petals = 0;
  }
  return out;
}
