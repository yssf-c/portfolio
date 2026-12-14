// ═══════════════════════════════════════════════
// HUD (shell, Owner F) — small DOM-only touches on the
// roaming chrome that main.js drives by id. Loaded by
// index.html as its own module; it never imports game
// state, so it can't change what the game does.
//
//   · Bearing: main.js writes "➜ NORTH-EAST · 14 tiles · NAME"
//     into .qt-dir; this mirrors it as a rotated arrow and a
//     distance in .qt-bearing (the text stays for screen readers).
//   · Clearance: measures the tracker (and the phone health strip)
//     and publishes --hud-tracker-b / --hud-notice-top on <html>,
//     so the place imprint and toasts sit 8 px below what is really
//     there (interface-orders 04 · 05 · 10), never a guessed offset.
//   · Chapter card: "CHAPTER 7: TITLE" → number line + title line.
//   · HP meter: accent at ≤50 %, error and a notch at ≤20 %.
//   · Focus: after a touch or click, no programmatic focus ring.
// ═══════════════════════════════════════════════

const BEARING = {
  NORTH: 0, 'NORTH-EAST': 45, EAST: 90, 'SOUTH-EAST': 135,
  SOUTH: 180, 'SOUTH-WEST': 225, WEST: 270, 'NORTH-WEST': 315,
};

/** "➜ NORTH-EAST · 14 tiles · OTTAWA" → { deg: 45, dist: 14 } · "RIGHT HERE" → { here: true } */
export function parseBearing(text) {
  const t = String(text || '');
  if (!t.trim()) return null;
  if (/RIGHT HERE/i.test(t)) return { here: true, deg: null, dist: 0 };
  const m = t.match(/\b(NORTH-EAST|NORTH-WEST|SOUTH-EAST|SOUTH-WEST|NORTH|SOUTH|EAST|WEST)\b/i);
  const d = t.match(/(\d[\d,]*)\s*tiles?/i);
  if (!m) return null;
  return { here: false, deg: BEARING[m[1].toUpperCase()], dist: d ? Number(d[1].replace(/,/g, '')) : null };
}

function initBearing(doc = document) {
  const tracker = doc.getElementById('quest-tracker');
  const dir = tracker?.querySelector('.qt-dir');
  const out = tracker?.querySelector('.qt-bearing');
  const dist = out?.querySelector('.qt-dist');
  if (!dir || !out || !dist) return;
  let last = '';
  const paint = () => {
    const text = dir.hidden ? '' : dir.textContent;
    if (text === last) return;
    last = text;
    const b = parseBearing(text);
    out.hidden = !b;
    if (!b) return;
    out.classList.toggle('is-here', !!b.here);
    if (b.deg !== null) out.style.setProperty('--bearing', `${b.deg}deg`);
    dist.textContent = b.here ? 'Here' : b.dist !== null ? `${b.dist.toLocaleString()} ${b.dist === 1 ? 'tile' : 'tiles'}` : '';
  };
  new MutationObserver(paint).observe(dir, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ['hidden'] });
  paint();
}

/** "CHAPTER 7: CONTINENTAL '27" → { num: 'CHAPTER 7', title: "CONTINENTAL '27" } (else null). */
export function splitChapter(text) {
  const m = String(text || '').match(/^\s*((?:CHAPTER|PROLOGUE|INTERLUDE|EPILOGUE|SIDE QUEST)[^:]*?)\s*:\s*(.+)$/i);
  return m ? { num: m[1], title: m[2] } : null;
}

const GAP = 8;

function initClearance(doc = document) {
  const root = doc.documentElement;
  const tracker = doc.getElementById('quest-tracker');
  const strip = doc.querySelector('.hud-bl');
  const tl = doc.querySelector('.hud-tl');
  if (!tracker || !tl) return;
  let probe = doc.getElementById('hud-safe-probe');
  if (!probe && doc.body) {
    probe = doc.createElement('div');
    probe.id = 'hud-safe-probe';
    probe.setAttribute('aria-hidden', 'true');
    probe.style.cssText = 'position:fixed;top:0;left:0;width:0;height:var(--safe-t);padding:0;margin:0;border:0;visibility:hidden;pointer-events:none;';
    doc.body.append(probe);
  }
  let raf = 0;
  const measure = () => {
    raf = 0;
    const visible = (n) => !!n && n.offsetParent !== null && getComputedStyle(n).display !== 'none';
    const safeT = probe ? probe.getBoundingClientRect().height : 0;
    const tlTop = tl.getBoundingClientRect().top;
    const tb = visible(tracker) ? tracker.getBoundingClientRect().bottom : tlTop - GAP;
    let notice = tb + GAP;
    // the phone strip (hurt / low stamina) sits under the tracker: notices go under it
    if (strip && strip.getBoundingClientRect().top >= tb - 1) {
      const r = strip.getBoundingClientRect();
      if (r.height > 1 && visible(strip)) notice = Math.max(notice, r.bottom + GAP);
    }
    const nextTb = `calc(var(--safe-t) + ${Math.round(tb - safeT)}px)`;
    const nextNotice = `calc(var(--safe-t) + ${Math.round(notice - safeT)}px)`;
    if (root.style.getPropertyValue('--hud-tracker-b') !== nextTb) root.style.setProperty('--hud-tracker-b', nextTb);
    if (root.style.getPropertyValue('--hud-notice-top') !== nextNotice) root.style.setProperty('--hud-notice-top', nextNotice);
  };
  const soon = () => { if (!raf) raf = requestAnimationFrame(() => measure()); };
  if (typeof ResizeObserver !== 'undefined') {
    const ro = new ResizeObserver(() => measure());
    ro.observe(tracker);
    if (strip) ro.observe(strip);
    if (probe) ro.observe(probe);
  }
  new MutationObserver(soon).observe(root, { attributes: true, attributeFilter: ['style'] });
  new MutationObserver(soon).observe(tracker, { attributes: true, attributeFilter: ['hidden', 'class'] });
  if (strip) new MutationObserver(soon).observe(strip, { attributes: true, subtree: true, attributeFilter: ['class'] });
  new MutationObserver(soon).observe(doc.body, { attributes: true, attributeFilter: ['data-mode'] });
  window.addEventListener('resize', soon);
  window.visualViewport?.addEventListener('resize', soon);
  doc.fonts?.ready?.then(soon);
  measure();
}

function initChapterCard(doc = document) {
  const banner = doc.getElementById('zone-banner');
  const name = banner?.querySelector('.zb-name');
  const num = banner?.querySelector('.zb-num');
  if (!banner || !name || !num) return;
  const paint = () => {
    if (!banner.classList.contains('is-chapter')) { if (num.textContent) num.textContent = ''; return; }
    const parts = splitChapter(name.textContent);
    if (!parts) return; // already split (or no number): leave as written
    num.textContent = parts.num;
    name.textContent = parts.title;
  };
  new MutationObserver(paint).observe(banner, { attributes: true, attributeFilter: ['class'], childList: true, characterData: true, subtree: true });
  paint();
}

function initHpMeter(doc = document) {
  const fill = doc.getElementById('pill-hp');
  const bar = fill?.parentElement;
  if (!fill || !bar) return;
  const paint = () => {
    const pct = parseFloat(fill.style.width);
    if (!Number.isFinite(pct)) return;
    bar.classList.toggle('is-half', pct <= 50 && pct > 20);
    bar.classList.toggle('is-low', pct <= 20);
  };
  new MutationObserver(paint).observe(fill, { attributes: true, attributeFilter: ['style'] });
  paint();
}

function initFocusMode(doc = document) {
  const root = doc.documentElement;
  doc.addEventListener('pointerdown', () => root.classList.add('is-pointer'), true);
  doc.addEventListener('keydown', (e) => { if (!e.metaKey && !e.ctrlKey && !e.altKey) root.classList.remove('is-pointer'); }, true);
}

function init() {
  initBearing();
  initClearance();
  initChapterCard();
  initHpMeter();
  initFocusMode();
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
}
