// ═══════════════════════════════════════════════
// RIGHT PANEL — Weather, skill tree
// ═══════════════════════════════════════════════

// ── Weather code → emoji mapping ──
function weatherEmoji(code) {
  const c = parseInt(code);
  if (c === 113) return '☀️';
  if (c === 116) return '⛅';
  if (c <= 122) return '☁️';
  if (c <= 162 || c === 248 || c === 260) return '🌫️';
  if ([176,263,266,293,296,299,302,305,308,353,356,359].includes(c)) return '🌧️';
  if ([179,227,230,323,326,329,332,335,338,368,371,374,377].includes(c)) return '🌨️';
  if (c === 200 || c === 386 || c === 389 || c === 392 || c === 395) return '⛈️';
  return '🌤️';
}

// ── Weather widget (static fallback, updated by initLiveWeather) ──
function renderWeather(weather) {
  return `
    <div class="panel-section">
      <div class="panel-header">CURRENT WEATHER</div>
      <div class="weather-widget" id="weather-widget">
        <div class="weather-icon">${weather.icon}</div>
        <div class="weather-temp">${weather.temp}</div>
        <div class="weather-desc">${weather.description}</div>
        <div class="weather-location">${weather.location}</div>
      </div>
    </div>
  `;
}

// ── Skill tree ──
function renderSkillTree(skills) {
  const rows = skills.map(s => {
    const filled = '▰'.repeat(s.level);
    const empty  = '▱'.repeat(s.maxLevel - s.level);
    return `
      <div class="skill-item">
        <div class="skill-icon">${s.emoji}</div>
        <div class="skill-info">
          <div class="skill-name">${s.name} <span class="skill-level">Lv.${s.level}</span></div>
          <div class="skill-bar">${filled}${empty}</div>
          <div class="skill-desc">${s.desc}</div>
        </div>
      </div>
    `;
  }).join('');

  return `
    <div class="panel-section">
      <div class="panel-header">SKILL TREE</div>
      ${rows}
    </div>
  `;
}

// ── Main render ──
export function renderRightPanel(config, containerId) {
  const el = document.getElementById(containerId);
  el.innerHTML =
    renderWeather(config.weather) +
    renderSkillTree(config.skills);
}

// ── Live weather fetch (called after initial render) ──
export async function initLiveWeather() {
  let timeoutId;
  let signal;
  if (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function') {
    signal = AbortSignal.timeout(5000);
  } else if (typeof AbortController !== 'undefined') {
    const controller = new AbortController();
    timeoutId = setTimeout(() => controller.abort(), 5000);
    signal = controller.signal;
  }

  try {
    const res = await fetch(
      'https://wttr.in/?format=j1',
      signal ? { signal } : undefined
    );
    if (!res.ok) return;
    const data = await res.json();
    const current = data?.current_condition?.[0];
    const area = data?.nearest_area?.[0];
    if (!current || !area) return;

    const icon = weatherEmoji(current.weatherCode);
    const temp = current.temp_C != null ? `${current.temp_C}°C` : '';
    const desc = current.weatherDesc?.[0]?.value ?? '';
    const areaName = area.areaName?.[0]?.value ?? '';
    const country = area.country?.[0]?.value ?? '';
    const location = [areaName, country].filter(Boolean).join(', ').toUpperCase();

    const widget = document.getElementById('weather-widget');
    if (!widget) return;

    const fields = [
      ['.weather-icon', 'weather-icon', icon],
      ['.weather-temp', 'weather-temp', temp],
      ['.weather-desc', 'weather-desc', desc],
      ['.weather-location', 'weather-location', location],
    ];

    for (const [selector, className, value] of fields) {
      if (!value) continue; // keep the fallback for anything wttr.in left out
      let node = widget.querySelector(selector);
      if (!node) {
        node = document.createElement('div');
        node.className = className;
        widget.appendChild(node);
      }
      node.textContent = String(value);
    }
  } catch {
    // Silently keep fallback weather
  } finally {
    if (timeoutId !== undefined) clearTimeout(timeoutId);
  }
}
