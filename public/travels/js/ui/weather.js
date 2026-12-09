// ═══════════════════════════════════════════════
// WEATHER — live conditions from wttr.in.
// API data is only ever written with textContent.
// ═══════════════════════════════════════════════

export function weatherEmoji(code) {
  const c = parseInt(code, 10);
  if (c === 113) return '☀️';
  if (c === 116) return '⛅';
  if (c <= 122) return '☁️';
  if (c <= 162 || c === 248 || c === 260) return '🌫️';
  if ([176, 263, 266, 293, 296, 299, 302, 305, 308, 353, 356, 359].includes(c)) return '🌧️';
  if ([179, 227, 230, 323, 326, 329, 332, 335, 338, 368, 371, 374, 377].includes(c)) return '🌨️';
  if ([200, 386, 389, 392, 395].includes(c)) return '⛈️';
  return '🌤️';
}

let cache = null;
let inflight = null;

/** Clear cached weather (for tests). */
export function resetWeatherCache() {
  cache = null;
  inflight = null;
}

/** Resolves to { icon, temp, description, location } or null. Never throws. */
export function fetchWeather() {
  if (cache) return Promise.resolve(cache);
  if (inflight) return inflight;
  const signal = typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(5000) : undefined;
  inflight = fetch('https://wttr.in/?format=j1', { signal })
    .then((res) => (res.ok ? res.json() : null))
    .then((data) => {
      const cur = data?.current_condition?.[0];
      const area = data?.nearest_area?.[0];
      if (!cur) return null;
      cache = {
        icon: weatherEmoji(cur.weatherCode),
        temp: cur.temp_C != null ? `${String(cur.temp_C)}°C` : '',
        description: String(cur.weatherDesc?.[0]?.value ?? ''),
        location: [area?.areaName?.[0]?.value, area?.country?.[0]?.value].filter(Boolean).map(String).join(', ').toUpperCase(),
      };
      return cache;
    })
    .catch(() => null)
    .finally(() => { inflight = null; });
  return inflight;
}

/** Fill an element built by the Trainer Card (children with data-w="icon|temp|desc|loc"). */
export function paintWeather(root, w) {
  const set = (k, v) => { const n = root.querySelector(`[data-w="${k}"]`); if (n && v) n.textContent = v; };
  set('icon', w.icon);
  set('temp', w.temp);
  set('desc', w.description);
  set('loc', w.location);
}
