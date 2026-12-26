/*
 * Gallery Glow's Live paintings: `LivingGallery.metal` from the Apple TV app,
 * ported to GLSL. It keeps the app's numbers, so the paintings here move as
 * they do on the television. The motion map gives each part of a painting to
 * the sky (red), the water (green) or the wind and falls (blue).
 *
 * The parts for paintings this page does not show are left out.
 */
export const LIVING_GALLERY = `#version 300 es
precision highp float;
uniform sampler2D painting;
uniform sampler2D flow;
uniform vec2 resolution; // canvas, in pixels
uniform vec2 crop;       // the share of the painting a 16:9 screen shows
uniform vec2 size;       // the painting, in the app's points
uniform vec4 profile;    // id, horizon, sun centre, sun travel
uniform vec4 state;      // seconds, sun phase, cloud, rain
uniform vec3 animation;  // wind, fade, map
out vec4 result;

const float PI = 3.14159265;
const float cycleSeconds = 200.0 * PI;

float saturate(float v) { return clamp(v, 0.0, 1.0); }

float hashCell(vec2 p) {
  vec3 a = fract(p.xyx * vec3(.1031, .1030, .0973));
  a += dot(a, a.yzx + 33.33);
  return fract((a.x + a.y) * a.z);
}

float columnNoise(float x, float row) {
  float cell = floor(x), f = fract(x);
  return mix(hashCell(vec2(cell, row)), hashCell(vec2(cell + 1.0, row)), f * f * (3.0 - 2.0 * f));
}

float strands(vec2 uv, float t) {
  return .6 * sin(uv.y * 70.0 - t * 4.0 + 11.0 * columnNoise(uv.x * 420.0, 3.0))
       + .4 * sin(uv.y * 118.0 - t * 7.0 + 13.0 * columnNoise(uv.x * 230.0, 7.0));
}

float pool(vec2 uv, vec2 center, vec2 radius) {
  vec2 d = (uv - center) / radius;
  return saturate(1.0 - dot(d, d));
}

float drops(vec2 uv, float t, float depth, float wind, bool snow) {
  float speed = (.32 + depth * .74) * (snow ? .13 : 1.0);
  vec2 p = uv;
  p.x -= p.y * wind * (snow ? .08 : .17);
  if (snow) p.x += .012 * sin(uv.y * 12.0 + t * .9 + depth);
  p *= vec2(156.0 - 84.0 * depth, 40.0 - depth * 18.0);
  float stride = hashCell(vec2(floor(p.x), depth));
  float turns = round(speed * (40.0 - depth * 18.0) * (.76 + stride * .42) * cycleSeconds / 64.0);
  p.y = fract(p.y / 64.0 - turns * (t / cycleSeconds)) * 64.0;
  float seed = hashCell(floor(p));
  vec2 d = fract(p) - vec2(.18 + .64 * seed, .5);
  float width = snow ? .15 : .062;
  float lengthY = snow ? .065 : .10 + .20 * stride;
  return max(0.0, 1.0 - abs(d.x) / width) * max(0.0, 1.0 - abs(d.y) / lengthY)
      * smoothstep(.47, .84, seed) * (.35 + depth * .65);
}

void main() {
  vec2 view = vec2(gl_FragCoord.x, resolution.y - gl_FragCoord.y) / resolution;
  vec2 uv = (view - .5) * crop + .5;
  float wind = animation.x, fade = animation.y;
  int art = int(profile.x);
  float horizon = profile.y, t = state.x, phase = state.y;
  float cloud = state.z, rain = state.w;
  bool printArt = art == 12;
  bool falls = art == 8;
  bool snow = art == 11;
  vec3 mask = texture(flow, uv).rgb;
  float depth = saturate((uv.y - horizon) / max(.01, 1.0 - horizon));
  float wavePhase = 33.0 * log(.13 + depth) + sin(uv.x * 25.0 + t * .5);
  float wave = sin(wavePhase - t * 2.7) + .47 * sin(wavePhase * 2.4 + uv.x * 49.0 - t * 4.1);
  vec2 current = vec2(sin(wavePhase * .78 - t * 1.6), wave * .52)
      * (.36 + depth) * (art == 16 ? .004 : .0026) * (.85 + wind);
  vec2 sky = vec2(.0038 * sin(t * .24 + uv.y * 6.0), .0007 * sin(t * .28 + uv.x * 9.0));
  vec2 foliage = vec2(.0015, .0019) * sin(t * 1.6 + uv.x * 22.0 + uv.y * 7.0);
  if (falls) {
    float stream = sin(uv.y * 118.0 - t * 7.0 + 6.0 * columnNoise(uv.x * 60.0, 5.0));
    foliage = vec2(.00023 * wave, .0012 * stream);
  }
  vec2 offset = mask.r * sky + mask.g * current + mask.b * foliage;
  offset *= printArt ? .42 : 1.0;
  vec2 delta = clamp(offset * size, vec2(-12.0), vec2(12.0));
  // Both the destination and the source must belong to the same material.
  vec3 source = texture(flow, uv + delta / size).rgb;
  delta *= saturate(dot(mask, source));
  vec3 original = texture(painting, uv).rgb;
  vec3 color = texture(painting, clamp(uv + delta / size, .5 / size, 1.0 - .5 / size)).rgb;
  float value = dot(color, vec3(.25, .6, .15));

  float edge = min(phase, 1.0 - phase);
  float day = smoothstep(-.12, .12, edge);
  float warmth = (1.0 - smoothstep(.0, .21, abs(edge - .035))) * (1.0 - cloud * .85);
  vec2 sun = vec2(profile.z + profile.w * (.5 - phase), horizon - .52 * sin(saturate(phase) * PI));
  vec3 night = mix(vec3(.34, .44, .64), vec3(.24, .34, .52), uv.y);
  color *= mix(night, vec3(1.0), day);
  color *= 1.0 - vec3(.32, .25, .17) * cloud;
  color *= 1.0 - vec3(.01, .10, .23) * warmth;

  // The maps are deliberately inset around people, trees and borders, so the
  // light in the air follows the painted values instead.
  float atmosphere = value * value * (1.0 - smoothstep(horizon - .05, horizon + .19, uv.y));
  vec2 away = (uv - sun) * vec2(size.x / size.y, 1.0);
  float r2 = dot(away, away);
  float halo = warmth * .64 / (1.0 + r2 * 18.0);
  float glow = smoothstep(-.012, .014, edge) * (1.0 - cloud);
  color += atmosphere * (vec3(1.0, .53, .23) * halo + vec3(1.0, .86, .57) * glow * .31 / (1.0 + r2 * 380.0));
  color += atmosphere * .028 * sin(uv.x * 15.0 + uv.y * 8.0 - t * .26);
  // Only draw a disc when it fits entirely in open sky.
  if (art != 5 && !printArt && r2 < .00052 && glow > 0.0) {
    vec2 ext = .025 * vec2(size.y / size.x, 1.0);
    float openSky = textureLod(flow, sun, 0.0).r;
    for (int corner = 0; corner < 4; ++corner) {
      vec2 side = vec2((corner & 1) == 1 ? 1.0 : -1.0, (corner & 2) == 2 ? 1.0 : -1.0);
      openSky = min(openSky, textureLod(flow, sun + side * ext, 0.0).r);
    }
    float disc = glow * smoothstep(.1, .95, openSky) * (1.0 - smoothstep(.00018, .00052, r2));
    color += vec3(1.0, .86, .57) * disc * (.25 + value * .55);
  }
  if (mask.g > .001) {
    float dx = (uv.x - sun.x + .008 * wave) / (.017 + .06 * depth);
    float crest = smoothstep(.3, 1.6, wave + .53 * sin(uv.x * 116.0 + uv.y * 93.0 + t));
    float light = (day * .25 + warmth * .68) / (1.0 + dx * dx);
    color += mask.g * (wave * .036 + vec3(1.0, .82, .54) * crest * light * (.31 + value * .38)) * (1.0 - cloud * .7);
    if (rain > .01 && !snow) {
      vec2 cell = uv * vec2(68.0, 108.0);
      float seed = hashCell(floor(cell));
      float age = fract(t * (1131.0 / cycleSeconds) + seed * 13.0);
      float radius = length((fract(cell) - .5) * vec2(1.0, 2.1));
      float ring = 1.0 - smoothstep(.01, .065, abs(radius - age * .43));
      color += .28 * mask.g * rain * ring * (1.0 - age) * step(.66, seed);
    }
  }
  if (falls) {
    float vertical = 1.0 - .65 * smoothstep(.88, .91, uv.y);
    color += mask.b * .052 * vertical * strands(uv, t);
    color += pool(uv, vec2(.59, .835), vec2(.032, .021)) * (.045 + .016 * sin(t * 2.0));
  }
  if (art == 6) {
    float beam = sin(uv.x * 8.0 + uv.y * 3.0 - t * .32);
    color += vec3(1.0, .81, .54) * (.064 * beam) * value;
  }
  if (art == 5) {
    vec2 p = uv * vec2(12.0, 8.0) + vec2(sin(t * .71 + uv.y * 13.0) * .21, -t * (176.0 / cycleSeconds));
    p.y = fract(p.y / 16.0) * 16.0;
    float seed = hashCell(floor(p));
    vec2 d = fract(p) - vec2(.15 + .7 * seed, .5);
    float speck = (1.0 - smoothstep(.006, .053, length(d * vec2(1.0, 2.0)))) * step(.76, seed);
    speck *= 1.0 - smoothstep(.21, .39, uv.x);
    color = mix(color, vec3(1.0, .85, .70), speck * .57);
  }
  if (rain > .001 || snow) {
    float amount = snow ? .21 + .79 * rain : rain;
    float streaks = drops(uv, t, .2, wind, snow) + drops(uv, t, .61, wind, snow) + drops(uv, t, 1.0, wind, snow);
    color = mix(color, vec3(.80, .86, .91), saturate(streaks * amount * (printArt ? .31 : .54)));
    color += amount * .085 * atmosphere;
  }

  // This page's own addition: the motion map, drawn over the live painting.
  float gray = dot(color, vec3(.3, .59, .11));
  vec3 chart = vec3(gray * .42 + .05);
  chart += mask.r * vec3(.95, .73, .17) * (.16 + gray * .62);
  chart += mask.g * vec3(.22, .66, .78) * (.18 + gray * .95);
  chart += mask.b * vec3(.90, .36, .27) * (.18 + gray * .80);
  color = mix(color, chart, animation.z);

  result = vec4(clamp(mix(original, color, fade), 0.0, 1.0), 1.0);
}`;

/** The app's recipe for each painting: where the horizon is, and where the sun rises and sets. */
export const PAINTINGS = [
  { id: "breezing-up", art: 16, title: "Breezing Up", artist: "Winslow Homer", year: "1876", width: 1600, height: 900, recipe: [114, 219, 23], moves: "the sea and the clouds" },
  { id: "venus", art: 5, title: "The Birth of Venus", artist: "Sandro Botticelli", year: "1485", width: 1600, height: 1005, recipe: [69, 132, 8], moves: "the sea, her hair and the falling roses" },
  { id: "wheat", art: 6, title: "Stacks of Wheat", artist: "Claude Monet", year: "1891", width: 1600, height: 946, recipe: [55, 145, 142], moves: "the sky and the stubble in the field" },
  { id: "andes", art: 8, title: "Heart of the Andes", artist: "Frederic Edwin Church", year: "1859", width: 1600, height: 881, recipe: [60, 69, 44], moves: "the clouds, the falls and the pool below them" },
  { id: "skaters", art: 11, title: "Winter Landscape with Ice Skaters", artist: "Hendrick Avercamp", year: "1608", width: 1600, height: 881, recipe: [85, 173, 58], moves: "the sky, behind the snow" },
  { id: "fine-wind", art: 12, title: "Fine Wind, Clear Weather", artist: "Katsushika Hokusai", year: "1831", width: 1600, height: 900, recipe: [140, 66, 42], moves: "the clouds, a little, as in a print" },
] as const;

export const WEATHER = [
  { id: "clear", label: "Clear", cloud: 0, rain: 0, wind: 0.25 },
  { id: "overcast", label: "Overcast", cloud: 0.8, rain: 0, wind: 0.55 },
  { id: "rain", label: "Rain", cloud: 1, rain: 1, wind: 0.85 },
] as const;
