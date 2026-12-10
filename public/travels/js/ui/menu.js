// ═══════════════════════════════════════════════
// MENU — the START menu / Travel Journal overlay.
//  1. STICKERDEX (+ wildlife FIELD GUIDE)
//  2. MAP & FLY (+ A7III photo-spot markers)
//  3. QUESTS (overworld quests + travel chronicles)
//  4. POSTCARDS (Sony A7III photo album)
//  5. TRAINER CARD (titles, live HP/STA, usable bag,
//     equipment, stats, skills, feats, weather, save)
// ═══════════════════════════════════════════════

import { el, clear, ico, bidiTitle } from './dom.js';
import { REGIONS, REGION_LABEL, stickerMemory, plannedTag } from '../game/stickers.js';
import { fetchWeather, paintWeather } from './weather.js';

const TABS = [
  { id: 'dex', label: 'STICKERDEX', short: 'DEX', icon: '★' },
  { id: 'map', label: 'MAP & FLY', short: 'MAP', icon: '✈' },
  { id: 'quests', label: 'QUESTS', short: 'QUESTS', icon: '❖' },
  { id: 'photos', label: 'POSTCARDS', short: 'PHOTOS', icon: '📷' },
  { id: 'trainer', label: 'TRAINER', short: 'TRAINER', icon: '☺' },
];

const norm = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z]/g, '');

/** "1 step" / "2 steps" — counts get locale separators. */
export function plural(n, one, many = `${one}s`) {
  return `${Number(n).toLocaleString()} ${n === 1 ? one : many}`;
}

/** The fly point closest to (x, y) — where the map opens. */
export function nearestFly(flyPoints, x, y) {
  let best = flyPoints[0], bestD = Infinity;
  for (const f of flyPoints) {
    const d = (f.x - x) ** 2 + (f.y - y) ** 2;
    if (d < bestD) { bestD = d; best = f; }
  }
  return best;
}

const DOUBLE_TAP_MS = 450;

function compass(dx, dy) {
  const ang = Math.atan2(dy, dx) * 180 / Math.PI;
  const dirs = ['EAST', 'SOUTH-EAST', 'SOUTH', 'SOUTH-WEST', 'WEST', 'NORTH-WEST', 'NORTH', 'NORTH-EAST'];
  return dirs[((Math.round(ang / 45) % 8) + 8) % 8];
}

// ── Defensive readers: game state grows new systems over time, so the
//    menu degrades gracefully if a field isn't there yet. ──
function photosOf(state) {
  const p = state.photos ?? state.data?.photos;
  return Array.isArray(p) ? p : [];
}

function snappedSet(state, photos) {
  const s = state.snappedPhotosSet;
  if (s instanceof Set) return s;
  return new Set(photos.map((p) => p.spotId).filter(Boolean));
}

/** Normalises whatever `state.sighting(id)` returns into flags. */
function sightingOf(state, id) {
  const s = state.sighting?.(id);
  if (!s || s.seen === false) return null;
  if (s === true) return { photo: false, snack: false, wave: false, count: 1 };
  const acts = [].concat(s.actions || s.choices || []);
  const has = (k) => acts.includes(k) || !!s[k];
  return {
    photo: has('photo') || !!s.photographed,
    snack: has('snack') || !!s.befriended || !!s.fed,
    wave: has('wave') || !!s.waved,
    count: Number(s.count || s.times) || 1,
  };
}

// ── The Achilles / 2027 story arc (state.injuryStage: none → boot → recovered) ──
const tripYear = (state) => (state.tripYear === '2027' ? '2027' : '2026');
const isRebooked = (state) => !!state.isStepDone?.('the_comeback', 'rebook_2027');
/** Planned (cyan) stickers stay locked from the duel until the 2027 rebooking. */
const plannedLocked = (state) => !!state.injuryStage && state.injuryStage !== 'none' && (!!state.isInjured || !isRebooked(state));
/** Side quests the player may see (The Comeback hides until the duel). */
const visibleQuests = (state, list) => list.filter((q) => !state.isQuestHidden?.(q.id));

const titleName = (t) => (typeof t === 'string' ? t : t?.name || t?.title || '');

function questStepsDone(state, q) {
  return q.steps.filter((st) => !!state.isStepDone?.(q.id, st.id)).length;
}

function questCleared(state, q) {
  const v = state.isQuestDone?.(q.id);
  if (typeof v === 'boolean') return v;
  return q.steps.length > 0 && questStepsDone(state, q) === q.steps.length;
}

export function createMenu({ root, config, stickers, state, world, terrain, audio, portrait, getPlayer, onFly, onSave, onReset, onPreview, onUseItem, onViewPhoto, onTrackQuest }) {
  root.hidden = true;
  let tab = 'dex';
  let filter = 'ALL';
  let peek = false;
  let dexView = 'stickers'; // 'stickers' | 'guide'
  let selectedWild = null;
  let selected = stickers[0]?.id;
  let selectedFly = 'ottawa';
  let lastFocus = null;
  let lastPick = { id: null, at: 0 }; // double-click / double-tap to fly
  let mapObserver = null;

  const tooltip = el('div', { class: 'tip', role: 'tooltip', hidden: true },
    el('div', { class: 'tip-name' }), el('div', { class: 'tip-type' }), el('div', { class: 'tip-desc' }));

  const tabBtns = TABS.map((t, i) => el('button', {
    class: 'menu-tab', role: 'tab', type: 'button', id: `tab-${t.id}`,
    'aria-controls': 'menu-body', 'aria-label': `${t.label} (${i + 1})`, dataset: { tab: t.id },
    onclick: () => select(t.id),
    onkeydown: (e) => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault();
        const n = TABS[(i + (e.key === 'ArrowRight' ? 1 : TABS.length - 1)) % TABS.length];
        select(n.id);
        root.querySelector(`[data-tab="${n.id}"]`)?.focus();
      }
    },
  }, el('span', { class: 'menu-tab-ico', 'aria-hidden': 'true', text: t.icon }),
  el('span', { class: 'menu-tab-lbl', 'aria-hidden': 'true', text: t.label }),
  el('span', { class: 'menu-tab-short', 'aria-hidden': 'true', text: t.short })));

  const body = el('section', { class: 'menu-body', id: 'menu-body', role: 'tabpanel', tabindex: '-1' });
  const closeBtn = el('button', { class: 'menu-close', type: 'button', 'aria-label': 'Close menu', text: '✕', onclick: () => close() });
  const panel = el('div', { class: 'menu-panel', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Start menu' },
    el('header', { class: 'menu-head' },
      el('div', { class: 'menu-title' }, el('span', { class: 'px', text: 'START' }), bidiTitle(config.site.title, 'menu-sub')),
      closeBtn),
    el('nav', { class: 'menu-tabs', role: 'tablist', 'aria-label': 'Journal sections' }, tabBtns),
    body,
  );
  root.append(panel, tooltip);
  root.addEventListener('pointerdown', (e) => { if (e.target === root) close(); });

  // ── Tooltips (equipment & inventory) ──
  function bindTip(node, name, type, desc) {
    node.setAttribute('aria-label', `${name} — ${type}. ${desc}`);
    const show = () => {
      tooltip.children[0].textContent = name;
      tooltip.children[1].textContent = type;
      tooltip.children[2].textContent = desc;
      tooltip.hidden = false;
      const r = node.getBoundingClientRect();
      const tw = tooltip.offsetWidth, th = tooltip.offsetHeight;
      let x = r.left + r.width / 2 - tw / 2, y = r.top - th - 8;
      if (y < 8) y = r.bottom + 8;
      x = Math.max(8, Math.min(window.innerWidth - tw - 8, x));
      tooltip.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
    };
    const hide = () => { tooltip.hidden = true; };
    node.addEventListener('pointerenter', show);
    node.addEventListener('pointerleave', hide);
    node.addEventListener('focus', show);
    node.addEventListener('blur', hide);
  }

  /**
   * Switch tabs. Entering the map (or opening the menu on it) centres the
   * selection on the fly point nearest Youssef, unless `fly` picks one.
   */
  function select(id, { fly, entering = false } = {}) {
    if (id === 'map' && (fly || tab !== 'map' || entering)) {
      const p = getPlayer();
      selectedFly = fly || nearestFly(world.flyPoints, p.x, p.y)?.id || selectedFly;
    }
    if (tab !== id) audio.play('cursor');
    tab = id;
    tooltip.hidden = true;
    tabBtns.forEach((b) => {
      const on = b.dataset.tab === id;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
      b.tabIndex = on ? 0 : -1;
    });
    body.setAttribute('aria-labelledby', `tab-${id}`);
    render();
  }

  function render() {
    mapObserver?.disconnect();
    mapObserver = null;
    clear(body);
    body.scrollTop = 0;
    if (tab === 'dex') { if (dexView === 'guide') renderGuide(); else renderDex(); }
    else if (tab === 'map') renderMap();
    else if (tab === 'quests') renderQuests();
    else if (tab === 'photos') renderPhotos();
    else renderTrainer();
  }

  /** Re-render in place (keeps the scroll position) after a live change. */
  function rerender() {
    if (root.hidden) return;
    const scroll = body.scrollTop;
    render();
    body.scrollTop = scroll;
  }

  // STICKERS | FIELD GUIDE sub-toggle, top-right of the Stickerdex
  function dexSwitch() {
    const wild = config.wildlife || [];
    const seen = wild.filter((w) => sightingOf(state, w.id)).length;
    const btn = (id, text) => el('button', {
      type: 'button', class: `seg-btn px${dexView === id ? ' is-active' : ''}`,
      'aria-pressed': dexView === id ? 'true' : 'false', text,
      onclick: () => { if (dexView !== id) { dexView = id; audio.play('cursor'); render(); } },
    });
    return el('div', { class: 'dex-switch seg', role: 'group', 'aria-label': 'Stickerdex view' },
      btn('stickers', 'STICKERS'), btn('guide', `FIELD GUIDE (${seen}/${wild.length})`));
  }

  // ═══ 1. STICKERDEX ═══
  function renderDex() {
    const visited = state.statusProgress('visited'), planned = state.statusProgress('planned');
    const yr = tripYear(state);
    const filters = el('div', { class: 'dex-filters', role: 'group', 'aria-label': 'Filter by region' },
      ['ALL', ...REGIONS].map((r) => el('button', {
        type: 'button', class: `chip${filter === r ? ' is-active' : ''}`, 'aria-pressed': filter === r ? 'true' : 'false',
        text: r === 'ALL' ? 'ALL' : r === 'AFRICA' ? 'AFRICA' : r,
        onclick: () => { filter = r; audio.play('cursor'); render(); },
      })));
    const peekBtn = el('button', {
      type: 'button', class: `chip peek${peek ? ' is-active' : ''}`, 'aria-pressed': peek ? 'true' : 'false',
      title: 'Reveal every sticker artwork without collecting it',
      text: peek ? '◉ PEEK ALL: ON' : '○ PEEK ALL',
      onclick: () => { peek = !peek; audio.play('cursor'); render(); },
    });
    const summary = el('div', { class: 'dex-summary' },
      el('span', { class: 'dex-count px' }, ico('★'), ` ${state.collectedCount}/${state.total}`),
      el('span', { class: 'gold', text: `Visited ${visited.have}/${visited.total}` }),
      el('span', { class: 'cyan', text: `${yr === '2027' ? 'Planned 2027' : 'Upcoming 2026'} ${planned.have}/${planned.total}` }),
      el('span', { class: 'muted', text: REGIONS.map((r) => { const p = state.regionProgress(r); return `${REGION_LABEL[r]} ${p.have}/${p.total}`; }).join(' · ') }),
    );
    const list = stickers.filter((s) => filter === 'ALL' || s.region === filter);
    if (!list.some((s) => s.id === selected)) selected = list[0]?.id;
    const grid = el('div', { class: 'dex-grid' }, list.map((s) => {
      const got = state.has(s.id);
      const show = got || peek;
      return el('button', {
        type: 'button',
        class: `dex-card${got ? ' is-got' : ''}${show ? '' : ' is-locked'}${selected === s.id ? ' is-sel' : ''} ${s.status}`,
        'aria-label': show ? `${s.city}${got ? '' : ' (not collected yet)'}` : `Unknown sticker #${s.order + 1}`,
        onclick: () => { selected = s.id; audio.play('cursor'); render(); },
      },
      el('span', { class: 'dex-no', text: `#${String(s.order + 1).padStart(2, '0')}` }),
      el('span', { class: 'dex-art' }, el('img', { src: `assets/${s.image}`, alt: '', loading: 'lazy', decoding: 'async', class: 'dex-img' })),
      el('span', { class: 'dex-name', text: show ? s.city.toUpperCase() : '???' }),
      el('span', { class: `dex-dot ${s.status === 'planned' ? 'cyan' : 'gold'}`, 'aria-hidden': 'true' }));
    }));
    body.append(el('div', { class: 'dex-switch-row' }, dexSwitch()),
      el('div', { class: 'dex-top' }, summary, el('div', { class: 'dex-tools' }, filters, peekBtn)),
      el('div', { class: 'dex-layout' }, grid, renderDexDetail(stickers.find((s) => s.id === selected))));
  }

  // ═══ 1b. FIELD GUIDE — wildlife sightings ═══
  function renderGuide() {
    const wild = config.wildlife || [];
    const logs = new Map(wild.map((w) => [w.id, sightingOf(state, w.id)]));
    const seen = wild.filter((w) => logs.get(w.id));
    const shot = seen.filter((w) => logs.get(w.id).photo).length;
    const friends = seen.filter((w) => logs.get(w.id).snack).length;
    if (!wild.some((w) => w.id === selectedWild)) selectedWild = (seen[0] || wild[0])?.id;

    const regions = [...new Set(wild.map((w) => w.region))];
    let no = 0;
    const groups = el('div', { class: 'guide-groups' }, regions.map((r) => {
      const list = wild.filter((w) => w.region === r);
      const have = list.filter((w) => logs.get(w.id)).length;
      return el('section', { class: 'guide-group' },
        el('h4', { class: 'guide-region px' }, el('span', { text: r }), el('span', { class: have === list.length ? 'green' : 'muted', text: ` ${have}/${list.length}` })),
        el('div', { class: 'guide-grid' }, list.map((w) => {
          const log = logs.get(w.id);
          const n = ++no;
          return el('button', {
            type: 'button',
            class: `guide-card${log ? ' is-seen' : ' is-locked'}${selectedWild === w.id ? ' is-sel' : ''}`,
            'aria-label': log ? `${w.name}${log.photo ? ', photographed' : ''}${log.snack ? ', befriended' : ''}` : `Unknown creature #${n} in ${r}`,
            onclick: () => { selectedWild = w.id; audio.play('cursor'); rerender(); },
          },
          el('span', { class: 'dex-no', text: `#${String(n).padStart(2, '0')}` }),
          el('span', { class: 'guide-emo', 'aria-hidden': 'true', text: w.emoji }),
          el('span', { class: 'dex-name', text: log ? w.name : '???' }),
          log ? el('span', { class: 'guide-marks', 'aria-hidden': 'true' },
            log.photo ? el('span', { class: 'gm photo', title: 'Photographed', text: '📷' }) : null,
            log.snack ? el('span', { class: 'gm snack', title: 'Befriended', text: '♥' }) : null) : null);
        })));
    }));

    const w = wild.find((x) => x.id === selectedWild);
    const log = w ? logs.get(w.id) : null;
    const detail = !w ? el('div') : el('aside', { class: `dex-detail guide-detail${log ? '' : ' is-locked'}`, 'aria-live': 'polite' },
      el('div', { class: 'guide-detail-art' }, el('span', { class: 'guide-big', 'aria-hidden': 'true', text: w.emoji })),
      el('div', { class: 'dex-detail-head' },
        el('h3', { class: 'px', text: log ? w.name : '???' }),
        el('span', { class: `tag ${log ? 'gold' : 'cyan'}`, text: log ? '★ SEEN' : 'UNSEEN' })),
      el('div', { class: 'muted', text: w.region }),
      log ? el('p', { class: 'dex-memory', text: w.intro })
        : el('p', { class: 'dex-memory', text: `CLUE: Walk through the tall grass of ${w.region} to meet it.` }),
      log ? el('div', { class: 'guide-badges' },
        el('span', { class: `gb${log.photo ? ' on' : ''}`, text: log.photo ? '📷 Photographed' : '📷 Not photographed' }),
        el('span', { class: `gb${log.snack ? ' on' : ''}`, text: log.snack ? '♥ Befriended' : '♥ Not befriended' }),
        log.count > 1 ? el('span', { class: 'gb on', text: `👀 Seen ${log.count}×` }) : null) : null,
      log?.photo && w.photoLine ? el('p', { class: 'guide-line' }, el('span', { class: 'gold', text: '📷 ' }), w.photoLine) : null,
      log?.snack && w.snackLine ? el('p', { class: 'guide-line' }, el('span', { class: 'gold', text: '🥨 ' }), w.snackLine) : null,
      log?.wave && w.waveLine ? el('p', { class: 'guide-line' }, el('span', { class: 'gold', text: '👋 ' }), w.waveLine) : null,
    );

    body.append(el('div', { class: 'dex-switch-row' }, dexSwitch()),
      el('div', { class: 'dex-top' },
        el('div', { class: 'dex-summary' },
          el('span', { class: 'dex-count px', text: `🐾 ${seen.length}/${wild.length}` }),
          el('span', { class: 'gold', text: `📷 Photographed ${shot}` }),
          el('span', { class: 'cyan', text: `♥ Befriended ${friends}` }),
          el('span', { class: 'muted', text: 'Rustle through tall grass to meet regional wildlife.' }))),
      el('div', { class: 'dex-layout' }, groups, detail));
  }

  function renderDexDetail(s) {
    if (!s) return el('div');
    const got = state.has(s.id);
    const show = got || peek;
    const p = getPlayer();
    const dx = s.x - p.x, dy = s.y - p.y;
    const dist = Math.abs(dx) + Math.abs(dy);
    const planned = s.status === 'planned';
    const yr = tripYear(state);
    const rebooked = isRebooked(state);
    const memory = stickerMemory(s, { tripYear: yr, rebooked });
    const locked = planned && !got && plannedLocked(state);
    return el('aside', { class: `dex-detail ${show ? '' : 'is-locked'}`, 'aria-live': 'polite' },
      el('div', { class: 'dex-detail-art' }, el('img', { src: `assets/${s.image}`, alt: show ? `${s.city} pixel-art sticker` : 'Sticker silhouette', class: 'dex-detail-img' })),
      el('div', { class: 'dex-detail-head' },
        el('h3', { class: 'px', text: show ? s.city.toUpperCase() : '???' }),
        el('span', { class: `tag ${planned ? 'cyan' : 'gold'}`, text: planned ? plannedTag(yr, rebooked) : 'VISITED' })),
      el('div', { class: 'muted', text: show ? `${s.country} · ${REGION_LABEL[s.region]} · ${s.area}` : `${REGION_LABEL[s.region]} · ${s.area}` }),
      show && s.quest ? el('div', { class: 'dex-quest', text: `☞ ${s.quest}` }) : null,
      show ? el('p', { class: 'dex-memory', text: memory }) : el('p', { class: 'dex-memory', text: `CLUE: ${s.clue}` }),
      got ? el('div', { class: 'gold small', text: '★ Collected — in the Stickerdex' })
        : locked ? el('div', { class: 'small hint', text: '🔒 Complete rehab & rebook for 2027 to collect this sticker' })
        : el('div', { class: 'small hint', text: dist === 0 ? 'It\'s right here!' : `Not collected yet · head ${compass(dx, dy)} · ~${plural(dist, 'tile')}` }),
      el('div', { class: 'dex-actions' },
        got ? el('button', { type: 'button', class: 'btn', onclick: () => flyTo(s.id) }, ico('✈'), ' FLY HERE') : null,
        !got && world.flyPoints.some((f) => f.id === s.id)
          ? el('button', { type: 'button', class: 'btn', onclick: () => showOnMap(s.id) }, ico('◉'), ' SHOW ON MAP') : null,
        show ? el('button', { type: 'button', class: 'btn ghost', text: 'VIEW CARD', onclick: () => onPreview(s) }) : null),
    );
  }

  function showOnMap(id) {
    select('map', { fly: id });
    root.querySelector('[data-tab="map"]')?.focus({ preventScroll: true });
  }

  function flyTo(id) {
    const fp = world.flyPoints.find((f) => f.id === id);
    if (!fp) return;
    close(false);
    onFly(fp);
  }

  // ═══ 2. WORLD MAP & FLY ═══
  // Pick a fly point; picking the same one twice in quick succession flies there.
  function pickFly(fp, focusSel) {
    const now = performance.now();
    if (lastPick.id === fp.id && now - lastPick.at < DOUBLE_TAP_MS) {
      lastPick = { id: null, at: 0 };
      close(false);
      onFly(fp);
      return;
    }
    lastPick = { id: fp.id, at: now };
    if (selectedFly !== fp.id) { selectedFly = fp.id; audio.play('cursor'); }
    const scroll = body.scrollTop;
    render();
    body.scrollTop = scroll;
    root.querySelector(focusSel)?.focus({ preventScroll: true });
  }

  function renderMap() {
    const p = getPlayer();
    const wrap = el('div', { class: 'map-wrap' });
    const mapImg = el('canvas', { class: 'map-canvas', width: terrain.width, height: terrain.height, 'aria-hidden': 'true' });
    mapImg.getContext('2d').drawImage(terrain, 0, 0);

    // Flight arcs from config.flights
    const byName = new Map(world.flyPoints.map((f) => [norm(f.name), f]));
    const statusOf = new Map(config.cities.map((c) => [norm(c.name), c.status]));
    const svgNS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('viewBox', `0 0 ${world.w} ${world.h}`);
    svg.setAttribute('class', 'map-arcs');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('preserveAspectRatio', 'none');
    for (const [a, b] of config.flights) {
      const fa = byName.get(norm(a)), fb = byName.get(norm(b));
      if (!fa || !fb) continue;
      const planned = statusOf.get(norm(a)) === 'planned' || statusOf.get(norm(b)) === 'planned';
      const mx = (fa.x + fb.x) / 2, my = (fa.y + fb.y) / 2 - Math.max(2, Math.hypot(fb.x - fa.x, fb.y - fa.y) * 0.22);
      const path = document.createElementNS(svgNS, 'path');
      path.setAttribute('d', `M${fa.x + 0.5},${fa.y + 0.5} Q${mx},${my} ${fb.x + 0.5},${fb.y + 0.5}`);
      path.setAttribute('class', planned ? 'arc planned' : 'arc');
      svg.append(path);
    }

    const pins = el('div', { class: 'map-pins' });
    const stickerById = new Map(stickers.map((s) => [s.id, s]));
    for (const f of world.flyPoints) {
      const st = stickerById.get(f.id);
      const cls = st ? (state.has(st.id) ? 'got' : st.status === 'planned' ? 'planned' : 'visited') : 'town';
      pins.append(el('button', {
        type: 'button',
        class: `pin ${cls}${selectedFly === f.id ? ' is-sel' : ''}`,
        style: { left: `${((f.x + 0.5) / world.w) * 100}%`, top: `${((f.y + 0.5) / world.h) * 100}%` },
        'aria-label': `${f.name}${st ? (state.has(st.id) ? ', sticker collected' : ', sticker not collected') : ''}`,
        'aria-pressed': selectedFly === f.id ? 'true' : 'false',
        title: `${f.name} — double-click to fly`,
        dataset: { pin: f.id },
        onclick: () => pickFly(f, `[data-pin="${f.id}"]`),
      }));
    }
    // A7III viewpoints: gold = still to snap, green = in the album
    const snapped = snappedSet(state, photosOf(state));
    for (const sp of world.photoSpots || []) {
      const got = snapped.has(sp.id);
      pins.append(el('span', {
        class: `pin-cam${got ? ' got' : ''}`,
        style: { left: `${((sp.x + 0.5) / world.w) * 100}%`, top: `${((sp.y + 0.5) / world.h) * 100}%` },
        title: `${got ? '✓ Snapped' : 'Photo spot'}: ${sp.subject} (${sp.city})`,
        'aria-hidden': 'true',
      }));
    }
    pins.append(el('span', { class: 'pin-you', style: { left: `${((p.x + 0.5) / world.w) * 100}%`, top: `${((p.y + 0.5) / world.h) * 100}%` }, 'aria-hidden': 'true', text: '▼' }));

    const f = world.flyPoints.find((x) => x.id === selectedFly) || world.flyPoints[0];
    // Floating name tag over the selected pin, kept inside the map frame
    const pinLabel = el('span', { class: 'pin-label px', 'aria-hidden': 'true', text: f.name.toUpperCase() });
    pins.append(pinLabel);
    wrap.append(mapImg, svg, pins);
    const placeLabel = () => {
      const W = wrap.clientWidth, H = wrap.clientHeight;
      if (!W || !H) return;
      const lw = pinLabel.offsetWidth, lh = pinLabel.offsetHeight;
      const px = ((f.x + 0.5) / world.w) * W, py = ((f.y + 0.5) / world.h) * H;
      const x = Math.max(4, Math.min(W - lw - 4, px - lw / 2));
      let y = py - lh - 14;
      const below = y < 4;
      if (below) y = Math.min(H - lh - 4, py + 14);
      pinLabel.classList.toggle('is-below', below);
      pinLabel.style.setProperty('--tail', `${Math.round(Math.max(6, Math.min(lw - 6, px - x)))}px`);
      pinLabel.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
    };
    const st = stickerById.get(f.id);
    const zone = world.cityZoneAt(f.x, f.y);
    const yr = tripYear(state);
    const plannedText = plannedLocked(state) ? '🔒 Complete rehab & rebook for 2027' : `✦ Cyan ${yr} sticker waiting here`;
    const info = el('div', { class: 'map-info' },
      el('div', { class: 'map-info-title' },
        el('span', { class: 'px', text: f.name.toUpperCase() }),
        el('span', { class: 'muted small', text: zone ? zone.sub : f.group })),
      el('div', { class: 'small', text: st ? (state.has(st.id) ? '★ Sticker collected' : st.status === 'planned' ? plannedText : '★ Gold sticker waiting here') : 'No sticker — but worth a visit!' }),
      el('button', { type: 'button', class: 'btn', onclick: () => { close(false); onFly(f); } }, ico('✈'), ` FLY TO ${f.name.toUpperCase()}`),
    );

    const groups = el('div', { class: 'fly-list' }, ['CANADA', 'EUROPE', 'AFRICA'].map((g) => el('div', { class: 'fly-group' },
      el('div', { class: 'fly-group-title px', text: g }),
      el('div', { class: 'fly-group-btns' }, world.flyPoints.filter((x) => x.group === g).map((x) => {
        const s2 = stickerById.get(x.id);
        return el('button', {
          type: 'button', class: `chip${x.id === selectedFly ? ' is-active' : ''}${s2 && state.has(s2.id) ? ' got' : ''}`,
          text: `${s2 ? (state.has(s2.id) ? '★ ' : s2.status === 'planned' ? '✦ ' : '☆ ') : '· '}${x.name}`,
          dataset: { flyChip: x.id },
          onclick: () => pickFly(x, `[data-fly-chip="${x.id}"]`),
        });
      })),
    )));

    body.append(
      el('div', { class: 'map-legend small' },
        el('span', { class: 'gold', text: '● Gold: visited city' }),
        el('span', { class: 'cyan', text: `● Cyan: ${yr} trip` }),
        el('span', { class: 'green', text: '● Collected' }),
        el('span', { class: 'gold' }, el('i', { class: 'legend-cam', 'aria-hidden': 'true' }), ' A7III photo spot'),
        el('span', { class: 'muted', text: '— flights · - - planned' })),
      el('div', { class: 'map-layout' }, wrap, el('div', { class: 'map-side' }, info, groups)),
    );
    placeLabel();
    if (typeof ResizeObserver !== 'undefined') {
      mapObserver = new ResizeObserver(placeLabel);
      mapObserver.observe(wrap);
    }
  }

  // ═══ 3. QUESTS ═══
  function questMeta(q) {
    if (q.status === 'completed') return q.questTypeOverride === 'side' ? ['done', '✓ SIDE QUEST'] : ['done', '✓ COMPLETED'];
    if (q.status === 'active') return ['active', '★ ACTIVE QUEST'];
    if (q.status === 'upcoming-side') return ['side', '☆ SIDE QUEST'];
    return ['main', '☆ UPCOMING'];
  }

  // main.js owns the side effects (state, sound, toast) when it passes
  // onTrackQuest — calling both would double the save, sound and emit.
  function trackQuest(id) {
    if (onTrackQuest) onTrackQuest(id);
    else if (state.setActiveQuest?.(id) !== false) audio.play('select');
    rerender();
  }

  function renderSideQuests() {
    // The Comeback stays a surprise until the duel, then leads the list
    const list = visibleQuests(state, config.sideQuests || [])
      .sort((a, b) => (b.story ? 1 : 0) - (a.story ? 1 : 0));
    if (!list.length) return null;
    const activeId = state.activeQuestId ?? state.data?.activeQuestId ?? null;
    const cleared = list.filter((q) => questCleared(state, q)).length;
    return el('section', { class: 'quest-section' },
      el('div', { class: 'quest-section-head' },
        el('h3', { class: 'px', text: 'OVERWORLD QUESTS' }),
        el('span', { class: 'small muted', text: `${cleared}/${list.length} cleared · track one to pin it on the HUD` })),
      el('div', { class: 'quest-list' }, list.map((q) => {
        const total = q.steps.length;
        const done = questStepsDone(state, q);
        const isClear = questCleared(state, q);
        const tracking = activeId === q.id;
        return el('article', { class: `quest oq${q.story ? ' is-story' : ''}${isClear ? ' done' : ''}${tracking ? ' tracking' : ''}`, 'aria-label': q.name },
          el('div', { class: 'quest-sum oq-sum' },
            el('div', { class: 'quest-title' },
              el('span', { class: `qtag ${isClear ? 'done' : tracking ? 'active' : 'side'}`, text: isClear ? '✓ CLEARED' : tracking ? '★ TRACKING' : q.story ? '◆ MAIN STORY' : `◆ ${q.region}` }),
              el('span', { class: 'quest-name', text: q.name }),
              el('span', { class: 'quest-loc', text: `☞ From ${q.giver}${isClear ? '' : ` · ${q.region}`}` })),
            el('div', { class: 'quest-side' },
              el('span', { class: 'quest-prog', text: `${done}/${total}` }),
              el('span', { class: 'oq-meter', 'aria-hidden': 'true' }, el('i', { style: { width: `${total ? Math.round((done / total) * 100) : 0}%` } })))),
          el('div', { class: 'quest-body' },
            el('p', { text: q.summary }),
            el('div', { class: 'quest-obj', role: 'list', 'aria-label': `${q.name} steps` },
              q.steps.map((st) => {
                const ok = !!state.isStepDone?.(q.id, st.id);
                return el('div', { class: `obj${ok ? ' done' : ''}`, role: 'listitem' },
                  el('span', { class: 'obj-box', 'aria-hidden': 'true', text: ok ? '✓' : '○' }),
                  el('span', { text: st.label }),
                  el('span', { class: 'sr-only', text: ok ? ' (done)' : ' (to do)' }));
              })),
            el('div', { class: 'oq-foot' },
              el('div', { class: 'quest-rewards' },
                el('span', { class: 'reward', text: `+${q.xp} XP` }),
                q.titleReward ? el('span', { class: 'reward title', text: `🏆 Title: ${q.titleReward}` }) : null),
              isClear ? el('span', { class: 'green small px', text: '✓ COMPLETE' })
                : el('button', {
                  type: 'button', class: `btn${tracking ? '' : ' ghost'} oq-track`,
                  'aria-pressed': tracking ? 'true' : 'false',
                  text: tracking ? '★ TRACKING' : 'TRACK ON HUD',
                  onclick: () => trackQuest(q.id),
                }))));
      })));
  }

  function renderQuests() {
    body.append(renderSideQuests() || '', el('section', { class: 'quest-section' },
      el('div', { class: 'quest-section-head' },
        el('h3', { class: 'px', text: 'TRAVEL CHRONICLES' }),
        el('span', { class: 'small muted', text: "Youssef's real-life trips — the stories behind every sticker" })),
      renderChronicles()));
  }

  function renderChronicles() {
    const y2027 = tripYear(state) === '2027';
    return el('div', { class: 'quest-list' }, config.quests.map((q, i) => {
      // After the duel, the Grand Continental slides to Summer 2027
      const moved = y2027 && !!q.rescheduledDate;
      const [cls, metaLabel] = questMeta(q);
      // POSTPONED while in the boot / before rebooking, RESCHEDULED once rebooked
      const label = moved ? (isRebooked(state) ? '☆ RESCHEDULED · 2027' : '☆ POSTPONED · 2027') : metaLabel;
      const qs = stickers.filter((s) => s.quest === q.name);
      const have = qs.filter((s) => state.has(s.id)).length;
      const details = el('details', { class: `quest ${cls}`, open: i === 0 ? true : undefined },
        el('summary', { class: 'quest-sum' },
          el('div', { class: 'quest-title' },
            el('span', { class: `qtag ${cls}`, text: label }),
            el('span', { class: 'quest-name' }, q.name, q.nameArabic ? el('span', { class: 'arabic', lang: 'ar', dir: 'rtl', text: ` ${q.nameArabic}` }) : null),
            el('span', { class: 'quest-loc', text: `☞ ${q.location}` })),
          el('div', { class: 'quest-side' },
            el('span', { class: 'muted', text: moved ? q.rescheduledDate : q.date }),
            el('span', { class: cls === 'done' ? 'green' : 'gold', text: `+${q.xp} XP${cls === 'done' ? ' ✓' : ''}` }),
            qs.length ? el('span', { class: 'quest-prog', text: `★ ${have}/${qs.length}` }) : null)),
        el('div', { class: 'quest-body' },
          el('p', { text: moved && q.rescheduledNarrative ? q.rescheduledNarrative : q.narrative }),
          q.objectives?.length ? el('div', { class: 'quest-obj' },
            el('h4', { text: q.status === 'completed' ? 'OBJECTIVES (ALL COMPLETE)' : 'OBJECTIVES' }),
            q.objectives.map((o) => el('div', { class: `obj${o.done ? ' done' : ''}` }, el('span', { class: 'obj-box', 'aria-hidden': 'true', text: o.done ? '✓' : '○' }), el('span', { text: o.text })))) : null,
          q.rewards?.length ? el('div', { class: 'quest-rewards' }, q.rewards.map((r) => el('span', { class: 'reward', text: `★ ${r}` }))) : null,
          qs.length ? el('div', { class: 'quest-stickers' },
            el('h4', { text: `TRIP STICKERS · ${have}/${qs.length}` }),
            el('div', { class: 'quest-sticker-row' }, qs.map((s) => el('button', {
              type: 'button', class: `qs${state.has(s.id) ? ' got' : ''}`,
              title: state.has(s.id) ? s.city : `${s.city} — not collected`,
              onclick: () => { selected = s.id; filter = 'ALL'; dexView = 'stickers'; select('dex'); },
            }, el('img', { src: `assets/${s.image}`, alt: '', loading: 'lazy' }), el('span', { text: s.city }))))) : null,
        ),
      );
      return details;
    }));
  }

  // ═══ 4. POSTCARDS — Sony A7III album ═══
  function renderPhotos() {
    const photos = photosOf(state);
    const spots = world.photoSpots || [];
    const spotIds = new Set(spots.map((s) => s.id));
    const bySpot = new Map();
    for (const p of photos) if (p.spotId && !bySpot.has(p.spotId)) bySpot.set(p.spotId, p);
    const candid = photos.filter((p) => !p.spotId || !spotIds.has(p.spotId));
    const snapped = spots.filter((s) => bySpot.has(s.id)).length;

    const thumb = (p, alt) => (p.thumb
      ? el('img', { class: 'album-img', src: p.thumb, alt, loading: 'lazy', decoding: 'async' })
      : el('span', { class: 'album-img album-ph', role: 'img', 'aria-label': alt }));

    const iconic = el('div', { class: 'album-grid' }, spots.map((s, i) => {
      const p = bySpot.get(s.id);
      if (p) {
        return el('button', {
          type: 'button', class: 'album-card is-snapped',
          'aria-label': `View postcard: ${s.subject}, ${s.city}`,
          onclick: () => { audio.play('select'); onViewPhoto?.(p); },
        },
        el('span', { class: 'album-frame' }, thumb(p, ''), el('span', { class: 'album-no px', 'aria-hidden': 'true', text: `${i + 1}/${spots.length}` })),
        el('span', { class: 'album-title px', text: String(p.title || s.subject).toUpperCase() }),
        el('span', { class: 'album-city', text: `☞ ${s.city}` }));
      }
      return el('div', { class: 'album-card is-locked', role: 'group', 'aria-label': `Unsnapped viewpoint in ${s.city}` },
        el('span', { class: 'album-frame vf', 'aria-hidden': 'true' },
          el('span', { class: 'vf-c tl' }), el('span', { class: 'vf-c tr' }), el('span', { class: 'vf-c bl' }), el('span', { class: 'vf-c br' }),
          el('span', { class: 'vf-q px', text: '???' }),
          el('span', { class: 'album-no px', text: `${i + 1}/${spots.length}` })),
        el('span', { class: 'album-title px muted', text: '???' }),
        el('span', { class: 'album-city', text: `☞ ${s.city}` }),
        el('span', { class: 'album-clue', text: `Visit ${s.city} to frame ${s.subject}` }));
    }));

    const candidGrid = candid.length
      ? el('div', { class: 'album-grid candid' }, candid.map((p) => {
        const name = p.title || 'Candid snapshot';
        return el('div', { class: 'album-card is-snapped candid' },
          el('button', {
            type: 'button', class: 'album-view', 'aria-label': `View snapshot: ${name}`,
            onclick: () => { audio.play('select'); onViewPhoto?.(p); },
          },
          el('span', { class: 'album-frame' }, thumb(p, '')),
          el('span', { class: 'album-title px', text: String(name).toUpperCase() }),
          el('span', { class: 'album-city', text: `☞ ${p.city || p.zone || 'Somewhere wild'}` })),
          state.deletePhoto ? el('button', {
            type: 'button', class: 'album-del', 'aria-label': `Delete snapshot: ${name}`, title: 'Delete snapshot', text: '✕',
            onclick: () => { state.deletePhoto(p.id); audio.play('back'); rerender(); },
          }) : null);
      }))
      : el('p', { class: 'album-empty muted small', text: 'No candid shots yet — press C anywhere: a beach, a ferry, a wild marmot…' });

    body.append(
      el('div', { class: 'album-top' },
        el('div', { class: 'dex-summary' },
          el('span', { class: 'dex-count px', text: `★ ${snapped}/${spots.length} Iconic Spots` }),
          el('span', { class: 'cyan', text: `✦ ${plural(candid.length, 'Candid Shot')}` })),
        el('span', { class: 'small hint', text: 'Press C anywhere in the world to snap a postcard!' })),
      el('section', { class: 'album-sec' },
        el('h3', { class: 'album-h px', text: 'ICONIC VIEWPOINTS' }), iconic),
      el('section', { class: 'album-sec' },
        el('h3', { class: 'album-h px', text: 'CANDID SNAPSHOTS' }), candidGrid));
  }

  // ═══ 4. TRAINER CARD ═══
  function renderTrainer() {
    const c = config.character;
    const lv = state.levelInfo;
    const bar = (label, cur, max, cls) => {
      const pct = max > 0 ? Math.max(0, Math.min(100, Math.round((cur / max) * 100))) : 0;
      return el('div', { class: 'stat-bar' },
        el('span', { class: 'stat-lbl', text: label }),
        el('span', { class: `bar ${cls}${cls !== 'xp' && pct <= 25 ? ' low' : ''}`, role: 'meter', 'aria-label': label, 'aria-valuemin': '0', 'aria-valuemax': String(max), 'aria-valuenow': String(cur) },
          el('i', { style: { width: `${pct}%` } })),
        el('span', { class: 'stat-val', text: `${cur}/${max}` }));
    };
    const num = (v, fb) => (Number.isFinite(Number(v)) && v !== null && v !== undefined ? Math.round(Number(v)) : fb);
    const hp = num(state.hp, c.hp.current), maxHp = num(state.maxHp, c.hp.max);
    const sta = num(state.stamina, c.stamina.current), maxSta = num(state.maxStamina, c.stamina.max);
    const photos = photosOf(state);
    const side = visibleQuests(state, config.sideQuests || []);
    const questsCleared = side.filter((q) => questCleared(state, q)).length;

    // Titles earned from overworld quests — click a chip to equip it
    const titles = [].concat(state.titles || []).map(titleName).filter(Boolean);
    const equipped = titleName(state.equippedTitle ?? state.title ?? state.data?.title) || '';
    const titleRow = titles.length
      ? el('div', { class: 'tc-titles', role: 'group', 'aria-label': 'Equip a title' }, titles.map((t) => el('button', {
        type: 'button', class: `chip title-chip${t === equipped ? ' is-active' : ''}`,
        'aria-pressed': t === equipped ? 'true' : 'false', text: `🏆 ${t}`,
        title: t === equipped ? 'Equipped' : 'Click to equip this title',
        onclick: () => { if (t !== equipped) { state.equipTitle?.(t); audio.play('select'); rerender(); } },
      })))
      : null;

    const card = el('div', { class: 'tc-card' },
      el('div', { class: 'tc-face', title: `${c.name} ${c.emoji}` }, portrait ? portrait() : el('span', { 'aria-hidden': 'true', text: c.emoji })),
      el('div', { class: 'tc-id' },
        el('div', { class: 'tc-name' }, el('span', { class: 'px', text: c.name }), c.nameArabic ? el('span', { class: 'arabic', lang: 'ar', dir: 'rtl', text: c.nameArabic }) : null),
        el('div', { class: 'muted small', text: c.class }),
        state.isInjured ? el('div', { class: 'tc-status injured', text: '🥾 INJURED · WALKING BOOT' })
          : state.injuryStage === 'recovered' ? el('div', { class: 'tc-status recovered', text: '✨ COMEBACK · 2027 READY' }) : null,
        el('div', { class: 'tc-title-badge px', title: 'Equipped title' }, el('span', { 'aria-hidden': 'true', text: '🏆 ' }), equipped || 'Rookie Traveller'),
        el('div', { class: 'tc-lv' }, el('span', { class: 'px gold', text: `LV ${lv.level}` }), el('span', { class: 'small muted', text: `${state.xp} XP total · ${lv.need - lv.into} to next` })),
        bar('XP', lv.into, lv.need, 'xp'),
        bar('HP', hp, maxHp, 'hp'),
        bar('STA', sta, maxSta, 'sta')),
      el('div', { class: 'tc-badges' },
        el('div', { class: 'tc-big px' }, ico('★'), ` ${state.collectedCount}/${state.total}`),
        el('div', { class: 'small muted', text: 'STICKERS' }),
        el('div', { class: 'small', text: `${plural(state.data.steps || 0, 'step')} · ${plural(state.data.discovered?.length || 0, 'place')} · ${plural(state.data.encounters?.length || 0, 'encounter')}` })),
    );

    const slotLabels = { head: 'HEAD', weapon: 'MAIN', body: 'BODY', accessory: 'ACC', feet: 'FEET' };
    const equip = el('div', { class: 'equip-grid' }, config.equipment.map((it) => {
      const n = el('button', { type: 'button', class: 'slot' }, el('span', { class: 'slot-emo', 'aria-hidden': 'true', text: it.emoji }), el('span', { class: 'slot-lbl', text: slotLabels[it.slot] || it.slot.toUpperCase() }));
      bindTip(n, it.name, it.type, it.description);
      return n;
    }));

    // Story-aware bag: the boarding pass follows the Achilles arc, and a
    // key item marks the walking boot / the cleared comeback
    const stage = state.injuryStage || 'none';
    const rebooked = isRebooked(state);
    const inv = config.inventory.map((it) => {
      if (it.id !== 'boarding_pass' || stage === 'none') return it;
      return {
        ...it,
        description: stage === 'recovered' && rebooked
          ? 'SUMMER 2027 — Paris · Italy · Switzerland · Nice · Rabat (Rebooked!)'
          : 'Summer 2026 cancelled (Achilles surgery) — rebook at Ottawa Air Terminal!',
      };
    });
    if (stage === 'boot') inv.push({ id: 'walking_boot', emoji: '🥾', name: 'Walking Boot', type: 'Ortho Gear', description: 'Keeps the repaired Achilles protected while it heals' });
    else if (stage === 'recovered' && rebooked) inv.push({ id: 'achilles_grit', emoji: '🩹', name: 'Achilles Grit', type: 'Key Item', description: 'Surgery, the boot and months of physio — cleared and rebooked for 2027.' });
    const bagUsed = inv.length;
    while (inv.length < (config.inventoryMax || inv.length)) inv.push(null);
    const inventory = el('div', { class: 'inv-grid' }, inv.map((it) => {
      if (!it) return el('div', { class: 'slot empty', 'aria-hidden': 'true' });
      const consumable = it.type === 'Consumable';
      // Live counts only exist for consumables (and gifted stackables); key
      // items keep their config count — or none (never a misleading "x0")
      const live = state.bagCount?.(it.id);
      const count = Number.isFinite(live) && (consumable || live > 0) ? live : it.count;
      const usable = consumable && count > 0;
      const n = el('button', {
        type: 'button',
        class: `slot${consumable ? ' consumable' : ''}${consumable && !usable ? ' is-out' : ''}`,
        'aria-disabled': consumable && !usable ? 'true' : undefined,
        onclick: usable ? () => {
          tooltip.hidden = true;
          onUseItem?.(it.id);
          rerender();
          root.querySelector(`[data-item="${it.id}"]`)?.focus({ preventScroll: true });
        } : undefined,
        dataset: { item: it.id },
      },
      el('span', { class: 'slot-emo', 'aria-hidden': 'true', text: it.emoji }),
      count !== undefined && count !== null ? el('span', { class: 'slot-count', text: `x${count}` }) : null);
      const note = !consumable ? it.description
        : usable ? `${it.description} — Click to use.`
          : `${it.description} — Empty — refill in town!`;
      bindTip(n, it.name, consumable ? `${it.type}${usable ? ' · Click to use' : ' · Empty'}` : it.type, note);
      return n;
    }));

    const citiesVisited = config.cities.filter((x) => x.status === 'visited').length;
    const stats = config.travelStats.map((s) => (s.label === 'Cities Visited' ? { ...s, value: String(citiesVisited) } : s));
    stats.push({ label: 'Stickers Collected', value: `${state.collectedCount}/${state.total}` });
    stats.push({ label: 'Postcards Snapped', value: String(photos.length) });
    if (side.length) stats.push({ label: 'Quests Cleared', value: `${questsCleared}/${side.length}` });
    const statList = el('div', { class: 'tstats' }, stats.map((s) => el('div', { class: 'tstat' }, el('span', { class: 'muted', text: s.label }), el('span', { class: 'gold', text: s.value }))));

    const skills = el('div', { class: 'skills' }, config.skills.map((s) => el('div', { class: 'skill' },
      el('span', { class: 'skill-emo', 'aria-hidden': 'true', text: s.emoji }),
      el('div', { class: 'skill-info' },
        el('div', { class: 'skill-name' }, el('span', { text: s.name }), el('span', { class: 'gold small', text: `Lv.${s.level}` })),
        el('div', { class: 'skill-bar', 'aria-label': `${s.level} of ${s.maxLevel}`, text: '▰'.repeat(s.level) + '▱'.repeat(Math.max(0, s.maxLevel - s.level)) }),
        el('div', { class: 'muted small', text: s.desc })))));

    const feats = state.feats();
    const achList = [
      ...feats.map((f) => ({ icon: f.unlocked ? f.icon : '🔒', name: f.name, description: f.description, locked: !f.unlocked, date: f.unlocked ? 'Unlocked in-game' : '', game: true })),
      ...config.achievements,
    ];
    const achievements = el('div', { class: 'ach-grid' }, achList.map((a) => el('div', { class: `ach${a.locked ? ' locked' : ''}${a.game ? ' game' : ''}` },
      el('span', { class: 'ach-ico', 'aria-hidden': 'true', text: a.icon }),
      el('div', {},
        el('div', { class: 'ach-name', text: a.name }),
        el('div', { class: 'muted small', text: a.description }),
        a.date ? el('div', { class: 'small green', text: a.date }) : null))));

    const w = config.weather;
    const weather = el('div', { class: 'weather' },
      el('span', { class: 'w-ico', 'data-w': 'icon', 'aria-hidden': 'true', text: w.icon }),
      el('div', {},
        el('div', { class: 'w-temp px', 'data-w': 'temp', text: w.temp }),
        el('div', { class: 'small', 'data-w': 'desc', text: w.description }),
        el('div', { class: 'small muted', 'data-w': 'loc', text: w.location })));
    fetchWeather().then((data) => { if (data && weather.isConnected) paintWeather(weather, data); });

    let confirming = false;
    const resetWrap = el('div', { class: 'save-row' });
    const paintSave = () => {
      clear(resetWrap);
      if (!confirming) {
        resetWrap.append(
          el('button', { type: 'button', class: 'btn', text: '💾 SAVE GAME', onclick: () => onSave() }),
          el('button', { type: 'button', class: 'btn danger', text: '↺ RESET PROGRESS', onclick: () => { confirming = true; audio.play('cursor'); paintSave(); } }));
      } else {
        resetWrap.append(
          el('span', { class: 'small', text: 'Erase all stickers, quests, postcards, bag, XP and position?' }),
          el('button', { type: 'button', class: 'btn danger', text: 'YES, RESET', onclick: () => { confirming = false; onReset(); render(); } }),
          el('button', { type: 'button', class: 'btn ghost', text: 'NO', onclick: () => { confirming = false; audio.play('back'); paintSave(); } }));
      }
    };
    paintSave();

    const section = (title, ...kids) => el('section', { class: 'tc-sec' }, el('h4', { class: 'px', text: title }), ...kids);
    body.append(card, titleRow ? section('TITLES', titleRow) : null, el('div', { class: 'tc-cols' },
      el('div', {},
        section('EQUIPMENT', equip),
        section(`BAG (${bagUsed}/${Math.max(bagUsed, config.inventoryMax || bagUsed)})`, inventory,
          el('p', { class: 'small muted bag-note', text: 'Tap a snack to eat it — restores HP & STA.' })),
        section('TRAVEL STATS', statList),
        section('LIVE WEATHER', weather)),
      el('div', {},
        section('SKILL TREE', skills),
        section('ACHIEVEMENTS', achievements),
        section('SAVE DATA', resetWrap))));
  }

  function open(which = tab) {
    lastFocus = document.activeElement;
    root.hidden = false;
    requestAnimationFrame(() => root.classList.add('is-open'));
    audio.play('select');
    lastPick = { id: null, at: 0 };
    select(which, { entering: true });
    root.querySelector(`[data-tab="${which}"]`)?.focus({ preventScroll: true });
  }

  function close(sound = true) {
    if (root.hidden) return;
    root.classList.remove('is-open');
    root.hidden = true;
    mapObserver?.disconnect();
    mapObserver = null;
    tooltip.hidden = true;
    if (sound) audio.play('back');
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  }

  // Lightweight focus trap: Tab / Shift+Tab cycle inside the menu dialog
  const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
  function trapTab(e) {
    const items = [...panel.querySelectorAll(FOCUSABLE)].filter((n) => !n.closest('[hidden]') && n.getClientRects().length > 0);
    e.preventDefault();
    if (!items.length) { body.focus({ preventScroll: true }); return; }
    const i = items.indexOf(document.activeElement);
    const next = i < 0
      ? (e.shiftKey ? items[items.length - 1] : items[0])
      : items[(i + (e.shiftKey ? items.length - 1 : 1)) % items.length];
    next.focus();
  }

  return {
    get open() { return !root.hidden; },
    get tab() { return tab; },
    show: open,
    close,
    refresh: rerender, // keeps the scroll position (bag use, new postcards…)
    selectSticker(id) { selected = id; filter = 'ALL'; dexView = 'stickers'; },
    confirm() { /* buttons handle themselves */ },
    back() { close(); },
    onKey(e) {
      if (e.code === 'Tab') { trapTab(e); return true; }
      if (e.code === 'Escape' || e.code === 'KeyX') { e.preventDefault(); close(); return true; }
      if (e.code === 'KeyM') { e.preventDefault(); if (tab === 'map') close(); else select('map'); return true; }
      if (e.code === 'KeyQ') { e.preventDefault(); if (tab === 'quests') close(); else select('quests'); return true; }
      if (/^Digit[1-5]$/.test(e.code)) { e.preventDefault(); select(TABS[Number(e.code.slice(5)) - 1].id); return true; }
      return false;
    },
  };
}
