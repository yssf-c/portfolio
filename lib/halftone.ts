/*
 * Mugshot's two-ink press, ported from the app's `Halftone.c`. A picture
 * becomes two plates of dots: the first ink carries colour and midtones on a
 * 75° screen, the second carries the shadows on a 45° one. On light paper the
 * inks multiply; on dark paper they are light inks, and screen.
 */

type Rgb = [number, number, number];
export type InkPair = { id: string; name: string; light: [string, string]; dark: [string, string] };

export const INK_PAIRS: InkPair[] = [
  { id: "pink-blue", name: "Pink and blue", light: ["#ff4f7f", "#2340d6"], dark: ["#ff4f7f", "#7fd4ff"] },
  { id: "orange-green", name: "Orange and green", light: ["#ff8a1f", "#006b5b"], dark: ["#ff9a3d", "#6fe0c4"] },
  { id: "yellow-magenta", name: "Yellow and magenta", light: ["#e5a800", "#d6246e"], dark: ["#ffd94a", "#ff7ab0"] },
  { id: "cyan-red", name: "Cyan and red", light: ["#4cc3e8", "#c8321e"], dark: ["#7fe0ff", "#ff7a5c"] },
];

export const inksFor = (pair: InkPair, dark: boolean) => (dark ? pair.dark : pair.light);
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Rgb;
const clamp = (value: number, low: number, high: number) => (value < low ? low : value > high ? high : value);

const TABLE = 4096;
const COSINE = Float32Array.from({ length: TABLE }, (_, i) => Math.cos((2 * Math.PI * i) / TABLE));

/** How much ink a dot screen lays down at a point, for a wanted tone. */
function screenAt(degrees: number, pitch: number) {
  const angle = (degrees * Math.PI) / 180;
  const cx = (Math.cos(angle) / (2 * pitch)) * TABLE;
  const sx = (Math.sin(angle) / (2 * pitch)) * TABLE;
  return (tone: number, x: number, y: number) => {
    const u = Math.floor(x * cx + y * sx) & (TABLE - 1);
    const q = Math.floor(y * cx - x * sx) & (TABLE - 1);
    return clamp((tone - (COSINE[u] * COSINE[q] + 1) * 0.5) * pitch * 0.9 + 0.5, 0, 1);
  };
}

/** The darkest and lightest tones worth keeping, so every photo uses the whole range. */
function levels(histogram: Uint32Array, total: number): [number, number] {
  let low = 0;
  let high = 255;
  for (let i = 0, sum = 0; i < 256; i++) if ((sum += histogram[i]) > Math.floor(total * 0.03)) { low = i; break; }
  for (let i = 0, sum = 0; i < 256; i++) if ((sum += histogram[i]) >= Math.floor(total * 0.97)) { high = i; break; }
  if (high - low < 24) {
    const middle = (low + high) >> 1;
    low = middle - 12;
    high = middle + 12;
  }
  return [low / 255, high / 255];
}

/** The size of a dot for a print this large, in device pixels. */
export const dotPitch = (width: number, height: number, density: number) =>
  Math.max(4.2, (0.9 + 0.0124 * Math.max(width, (height * 2) / 3)) * density);

/** Small prints of dark drinks would fill in solid, so they are opened up a little. */
export const liftFor = (width: number) => clamp((120 - width) / 70, 0, 1);

/** Separates a picture into its two plates, each a sheet of one ink. */
export function separate(source: ImageData, inks: [string, string], { pitch, lift = 0, dark = false }: { pitch: number; lift?: number; dark?: boolean }): [ImageData, ImageData] {
  const { width, height, data } = source;
  const count = width * height;
  const tone = new Float32Array(count);
  const chroma = new Float32Array(count);
  const histogram = new Uint32Array(256);
  let total = 0;
  for (let i = 0, p = 0; i < count; i++, p += 4) {
    if (data[p + 3] < 8) { tone[i] = -1; continue; }
    const r = data[p] / 255;
    const g = data[p + 1] / 255;
    const b = data[p + 2] / 255;
    tone[i] = Math.min(1, 0.3 * r + 0.59 * g + 0.11 * b);
    chroma[i] = Math.max(r, g, b) - Math.min(r, g, b);
    if (data[p + 3] > 128) { histogram[Math.floor(tone[i] * 255)]++; total++; }
  }

  const plates = [new ImageData(width, height), new ImageData(width, height)] as [ImageData, ImageData];
  if (!total) return plates;
  const [low, high] = levels(histogram, total);
  const first = screenAt(75, pitch);
  const second = screenAt(45, pitch);
  const [inkA, inkB] = inks.map(rgb);
  const [outA, outB] = plates.map((plate) => plate.data);
  for (let y = 0, i = 0; y < height; y++) {
    for (let x = 0; x < width; x++, i++) {
      if (tone[i] < 0) continue;
      let L = clamp((tone[i] - low) / (high - low), 0, 1);
      L += lift * (0.1 + 0.22 * L) * (1 - L);
      const a = dark
        ? clamp(0.2 + L - 1.35 * Math.max(L - 0.45, 0) + chroma[i] * 0.3, 0, 0.95)
        : clamp(0.18 + (1 - L) * 0.45 + chroma[i] * 0.7, 0, 0.95) * 0.98;
      const b = dark ? clamp(L * 1.6 - 0.6, 0, 0.97) : clamp(1 - L * 1.25, 0, 1) ** 0.9;
      const p = i * 4;
      const alpha = data[p + 3];
      outA[p] = inkA[0]; outA[p + 1] = inkA[1]; outA[p + 2] = inkA[2]; outA[p + 3] = first(a, x, y) * alpha;
      outB[p] = inkB[0]; outB[p + 1] = inkB[1]; outB[p + 2] = inkB[2]; outB[p + 3] = second(b, x, y) * alpha;
    }
  }
  return plates;
}

/** Where the first plate lands next to the second: a little off, in its own direction for every print. */
export function slipFor(seed: number, pitch: number): [number, number] {
  const angle = (((seed * 97) % 360) * Math.PI) / 180;
  return [Math.cos(angle) * pitch * 0.55, Math.sin(angle) * pitch * 0.55];
}
