// ═══════════════════════════════════════════════════════════════
// ATMOSPHERE — per-region weather, colour grade and time of day.
// Pure data, read by js/game/atmosphere.js (resolveAtmosphere) and
// drawn by the renderer. Later chapters only need to edit this file.
//
// Every field is optional (missing ones fall back to ATMOSPHERE_DEFAULTS):
//   weather  label only ('clear' | 'drizzle' | 'fog' | 'snow' | 'storm' …)
//   time     label only ('day' | 'dusk' | 'golden' | 'night')
//   grade    [r, g, b, strength 0..1] colour multiplied over the world
//            (cool blue-green = rain, warm amber = golden hour …)
//   wash     [r, g, b, alpha] flat colour laid over the grade (haze)
//   rain     0..1 density of falling streaks
//   mist     0..1 low drifting mist bands
//   fog      0..1 even fog veil over everything
//   sight    tiles of clear sight around the player (0 = unlimited);
//            beyond it the fog closes in completely
//   wind     -1..1 horizontal drift (slants the rain, pushes the mist)
//   night    null = follow the site theme, 1 = force night, 0 = force day
//   nightDepth  how dark full night gets (0.66 = the standard night)
//   stars    star reflections twinkle on the water at night
//   lightning  occasional sheet lightning (skipped for reduced motion)
//   clouds   0..1 multiplier for the drifting daytime cloud shadows
//   leaves   0..1 autumn leaves drifting across the view (Québec in October)
// ═══════════════════════════════════════════════════════════════

export const ATMOSPHERE_DEFAULTS = {
  weather: 'clear',
  time: 'day',
  grade: null,
  wash: null,
  rain: 0,
  mist: 0,
  fog: 0,
  sight: 0,
  wind: 0,
  night: null,
  nightDepth: 0.66,
  stars: false,
  lightning: false,
  clouds: 1,
  leaves: 0,
};

export const REGION_ATMOSPHERE = {
  // Rain, mist and a cold dusk: cool blue-green, drizzle, low sea mist
  pacific: {
    weather: 'drizzle', time: 'dusk',
    grade: [92, 138, 150, 0.46], wash: [18, 40, 56, 0.16],
    rain: 0.6, mist: 0.65, fog: 0.1, wind: -0.28, clouds: 0,
  },
  // Crisp and cold: clean icy-blue light, a dry mountain wind
  rockies: {
    weather: 'crisp', time: 'day',
    grade: [214, 230, 255, 0.22], mist: 0.12, wind: 0.45, clouds: 0.8,
  },
  // Neutral, bright home turf
  ontario: { weather: 'clear', time: 'day' },
  // Sea fog rolling in off the Bay of Fundy
  maritimes: {
    weather: 'fog', time: 'day',
    grade: [196, 206, 214, 0.22], wash: [210, 220, 228, 0.06],
    mist: 0.5, fog: 0.22, wind: 0.2, clouds: 0.4,
  },
  // Open ocean: salt spray, a stiff breeze, bright blues
  atlantic: {
    weather: 'spray', time: 'day',
    grade: [196, 222, 255, 0.14], mist: 0.25, wind: 0.6, clouds: 0.8,
  },
  // Mediterranean golden hour
  iberia: {
    weather: 'sun', time: 'golden',
    grade: [255, 222, 176, 0.2], clouds: 0.5,
  },
  france: { weather: 'clear', time: 'day', grade: [255, 246, 232, 0.08] },
  benelux: {
    weather: 'breeze', time: 'day',
    grade: [222, 230, 246, 0.12], mist: 0.08, wind: 0.5,
  },
  alps: {
    weather: 'snow', time: 'day',
    grade: [222, 234, 255, 0.18], mist: 0.15, wind: 0.25,
  },
  // Desert heat: warm amber haze
  morocco: {
    weather: 'heat', time: 'golden',
    grade: [255, 214, 160, 0.24], wash: [255, 190, 120, 0.04], clouds: 0.3,
  },
  // City dusk: violet-blue grade, slightly darker
  newyork: {
    weather: 'clear', time: 'dusk',
    grade: [178, 168, 226, 0.3], wash: [30, 20, 60, 0.06],
  },
};

// Named scenes a story beat can request with renderer.setAtmosphere(id).
// A preset replaces the region's weather wholesale (fields it leaves out
// fall back to the defaults, not to the region).
export const ATMOSPHERE_PRESETS = {
  // Deep night on the beach: stars on the water, firelight stays warm
  bonfire_night: {
    weather: 'clear', time: 'night', night: 1, nightDepth: 0.8, stars: true,
    grade: [150, 160, 220, 0.18], rain: 0, mist: 0.12, wind: -0.1, clouds: 0,
  },
  // Old-growth grove: thick fog, a few tiles of sight around Youssef
  grove_fog: {
    weather: 'fog', time: 'dusk',
    grade: [150, 178, 170, 0.3], mist: 0.9, fog: 0.35, sight: 3.5, rain: 0.12, wind: -0.1, clouds: 0,
  },
  // Pacific storm: sheets of rain, wind and lightning
  storm: {
    weather: 'storm', time: 'dusk',
    grade: [110, 132, 150, 0.45], wash: [16, 24, 36, 0.12],
    rain: 1, mist: 0.45, fog: 0.1, wind: -0.75, lightning: true, clouds: 0,
  },
  // Rain has cleared: warm, low sun
  clear_dusk: {
    weather: 'clear', time: 'dusk',
    grade: [255, 196, 170, 0.3], wash: [255, 150, 90, 0.04], clouds: 0.4,
  },
  // Plain daylight, no weather at all (also forces day)
  clear_day: { weather: 'clear', time: 'day', night: 0 },
  // Plain drizzle without the region's dusk (for indoor-to-outdoor beats)
  drizzle: {
    weather: 'drizzle', time: 'day',
    grade: [150, 186, 196, 0.22], rain: 0.45, mist: 0.35, wind: -0.25, clouds: 0,
  },
  // Québec and Montréal in October: warm amber light, maple leaves on the wind
  autumn: {
    weather: 'clear', time: 'golden',
    grade: [255, 206, 158, 0.2], wash: [255, 160, 80, 0.03], wind: 0.3, clouds: 0.6, leaves: 0.55,
  },
  // Halifax harbour: fog thick as chowder (the set piece adds the veil and the lights)
  harbour_fog: {
    weather: 'fog', time: 'day',
    grade: [176, 192, 204, 0.34], wash: [196, 208, 214, 0.08], mist: 1, fog: 0.3, wind: 0.15, clouds: 0,
  },
  // Ottawa at night, the street lamps on, something wrong at the door
  ottawa_night: {
    weather: 'clear', time: 'night', night: 1, nightDepth: 0.8,
    grade: [138, 148, 206, 0.22], mist: 0.06, clouds: 0,
  },
  // Chapter 3: the Riviera at high noon, saturated and bright, a sea breeze
  riviera_noon: {
    weather: 'clear', time: 'day', night: 0,
    grade: [255, 236, 196, 0.12], wash: [255, 220, 120, 0.03], wind: 0.2, clouds: 0.15,
  },
  // Chapter 3: the Promenade at dusk, pink and gold, nobody chasing
  promenade_dusk: {
    weather: 'clear', time: 'dusk',
    grade: [255, 170, 190, 0.32], wash: [255, 130, 120, 0.05], wind: 0.15, clouds: 0.3,
  },
  // Chapter 4: Iberia at golden hour — long amber light, a little heat shimmer
  iberia_golden: {
    weather: 'sun', time: 'golden', night: 0,
    grade: [255, 204, 150, 0.28], wash: [255, 180, 110, 0.05], wind: 0.1, clouds: 0.2,
  },
  // Chapter 4: Tangier at noon — white glare, the sun too high to look at anything
  tangier_noon: {
    weather: 'heat', time: 'day', night: 0,
    grade: [255, 246, 220, 0.18], wash: [255, 250, 230, 0.08], clouds: 0.1,
  },
  // Chapter 4: the Kasbah at dusk — rose walls, violet shadows, mint in the air
  kasbah_dusk: {
    weather: 'clear', time: 'dusk',
    grade: [236, 150, 170, 0.34], wash: [120, 70, 140, 0.06], wind: 0.1, clouds: 0.2,
  },
  // Chapter 4: the sandstorm on the road south of Larache — ochre, close, loud
  sandstorm: {
    weather: 'sand', time: 'day', night: 0,
    grade: [230, 180, 110, 0.4], wash: [210, 160, 90, 0.18], mist: 0.75, fog: 0.35, wind: 0.9, clouds: 0,
  },
  // The night before: Ottawa in early summer, a long warm evening
  ottawa_summer: {
    weather: 'clear', time: 'dusk',
    grade: [255, 210, 170, 0.22], wash: [255, 170, 120, 0.03], wind: 0.05, clouds: 0.3,
  },
};
