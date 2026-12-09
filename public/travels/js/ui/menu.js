// ═══════════════════════════════════════════════
// MENU — the START menu / Travel Journal overlay.
//  1. STICKERDEX   2. MAP & FLY   3. QUESTS
//  4. TRAINER CARD (equipment, inventory, stats,
//     skills, achievements, weather, save/reset)
// ═══════════════════════════════════════════════

import { el, clear, ico, bidiTitle } from './dom.js';
import { REGIONS, REGION_LABEL } from '../game/stickers.js';
import { fetchWeather, paintWeather } from './weather.js';

const TABS = [
  { id: 'dex', label: 'STICKERDEX', icon: '★' },
  { id: 'map', label: 'MAP & FLY', icon: '✈' },
  { id: 'quests', label: 'QUESTS', icon: '❖' },
  { id: 'trainer', label: 'TRAINER', icon: '☺' },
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

export function createMenu({ root, config, stickers, state, world, terrain, audio, portrait, getPlayer, onFly, onSave, onReset, onPreview }) {
  root.hidden = true;
  let tab = 'dex';
  let filter = 'ALL';
  let peek = false;
  let selected = stickers[0]?.id;
  let selectedFly = 'ottawa';
  let lastFocus = null;
  let lastPick = { id: null, at: 0 }; // double-click / double-tap to fly
  let mapObserver = null;

  const tooltip = el('div', { class: 'tip', role: 'tooltip', hidden: true },
    el('div', { class: 'tip-name' }), el('div', { class: 'tip-type' }), el('div', { class: 'tip-desc' }));

  const tabBtns = TABS.map((t, i) => el('button', {
    class: 'menu-tab', role: 'tab', type: 'button', id: `tab-${t.id}`,
    'aria-controls': 'menu-body', dataset: { tab: t.id },
    onclick: () => select(t.id),
    onkeydown: (e) => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault();
        const n = TABS[(i + (e.key === 'ArrowRight' ? 1 : TABS.length - 1)) % TABS.length];
        select(n.id);
        root.querySelector(`[data-tab="${n.id}"]`)?.focus();
      }
    },
  }, el('span', { class: 'menu-tab-ico', 'aria-hidden': 'true', text: t.icon }), el('span', { text: t.label })));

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
    if (tab === 'dex') renderDex();
    else if (tab === 'map') renderMap();
    else if (tab === 'quests') renderQuests();
    else renderTrainer();
  }

  // ═══ 1. STICKERDEX ═══
  function renderDex() {
    const visited = state.statusProgress('visited'), planned = state.statusProgress('planned');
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
      el('span', { class: 'cyan', text: `Upcoming 2026 ${planned.have}/${planned.total}` }),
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
    body.append(el('div', { class: 'dex-top' }, summary, el('div', { class: 'dex-tools' }, filters, peekBtn)),
      el('div', { class: 'dex-layout' }, grid, renderDexDetail(stickers.find((s) => s.id === selected))));
  }

  function renderDexDetail(s) {
    if (!s) return el('div');
    const got = state.has(s.id);
    const show = got || peek;
    const p = getPlayer();
    const dx = s.x - p.x, dy = s.y - p.y;
    const dist = Math.abs(dx) + Math.abs(dy);
    const planned = s.status === 'planned';
    return el('aside', { class: `dex-detail ${show ? '' : 'is-locked'}`, 'aria-live': 'polite' },
      el('div', { class: 'dex-detail-art' }, el('img', { src: `assets/${s.image}`, alt: show ? `${s.city} pixel-art sticker` : 'Sticker silhouette', class: 'dex-detail-img' })),
      el('div', { class: 'dex-detail-head' },
        el('h3', { class: 'px', text: show ? s.city.toUpperCase() : '???' }),
        el('span', { class: `tag ${planned ? 'cyan' : 'gold'}`, text: planned ? 'UPCOMING 2026' : 'VISITED' })),
      el('div', { class: 'muted', text: show ? `${s.country} · ${REGION_LABEL[s.region]} · ${s.area}` : `${REGION_LABEL[s.region]} · ${s.area}` }),
      show && s.quest ? el('div', { class: 'dex-quest', text: `☞ ${s.quest}` }) : null,
      show ? el('p', { class: 'dex-memory', text: s.memory }) : el('p', { class: 'dex-memory', text: `CLUE: ${s.clue}` }),
      got ? el('div', { class: 'gold small', text: '★ Collected — in the Stickerdex' })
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
    const info = el('div', { class: 'map-info' },
      el('div', { class: 'map-info-title' },
        el('span', { class: 'px', text: f.name.toUpperCase() }),
        el('span', { class: 'muted small', text: zone ? zone.sub : f.group })),
      el('div', { class: 'small', text: st ? (state.has(st.id) ? '★ Sticker collected' : st.status === 'planned' ? '✦ Cyan 2026 sticker waiting here' : '★ Gold sticker waiting here') : 'No sticker — but worth a visit!' }),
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
        el('span', { class: 'cyan', text: '● Cyan: 2026 trip' }),
        el('span', { class: 'green', text: '● Collected' }),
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

  function renderQuests() {
    body.append(el('div', { class: 'quest-list' }, config.quests.map((q, i) => {
      const [cls, label] = questMeta(q);
      const qs = stickers.filter((s) => s.quest === q.name);
      const have = qs.filter((s) => state.has(s.id)).length;
      const details = el('details', { class: `quest ${cls}`, open: i === 0 ? true : undefined },
        el('summary', { class: 'quest-sum' },
          el('div', { class: 'quest-title' },
            el('span', { class: `qtag ${cls}`, text: label }),
            el('span', { class: 'quest-name' }, q.name, q.nameArabic ? el('span', { class: 'arabic', lang: 'ar', dir: 'rtl', text: ` ${q.nameArabic}` }) : null),
            el('span', { class: 'quest-loc', text: `☞ ${q.location}` })),
          el('div', { class: 'quest-side' },
            el('span', { class: 'muted', text: q.date }),
            el('span', { class: cls === 'done' ? 'green' : 'gold', text: `+${q.xp} XP${cls === 'done' ? ' ✓' : ''}` }),
            qs.length ? el('span', { class: 'quest-prog', text: `★ ${have}/${qs.length}` }) : null)),
        el('div', { class: 'quest-body' },
          el('p', { text: q.narrative }),
          q.objectives?.length ? el('div', { class: 'quest-obj' },
            el('h4', { text: q.status === 'completed' ? 'OBJECTIVES (ALL COMPLETE)' : 'OBJECTIVES' }),
            q.objectives.map((o) => el('div', { class: `obj${o.done ? ' done' : ''}` }, el('span', { class: 'obj-box', 'aria-hidden': 'true', text: o.done ? '✓' : '○' }), el('span', { text: o.text })))) : null,
          q.rewards?.length ? el('div', { class: 'quest-rewards' }, q.rewards.map((r) => el('span', { class: 'reward', text: `★ ${r}` }))) : null,
          qs.length ? el('div', { class: 'quest-stickers' },
            el('h4', { text: `TRIP STICKERS · ${have}/${qs.length}` }),
            el('div', { class: 'quest-sticker-row' }, qs.map((s) => el('button', {
              type: 'button', class: `qs${state.has(s.id) ? ' got' : ''}`,
              title: state.has(s.id) ? s.city : `${s.city} — not collected`,
              onclick: () => { selected = s.id; filter = 'ALL'; select('dex'); },
            }, el('img', { src: `assets/${s.image}`, alt: '', loading: 'lazy' }), el('span', { text: s.city }))))) : null,
        ),
      );
      return details;
    })));
  }

  // ═══ 4. TRAINER CARD ═══
  function renderTrainer() {
    const c = config.character;
    const lv = state.levelInfo;
    const bar = (label, cur, max, cls) => el('div', { class: 'stat-bar' },
      el('span', { class: 'stat-lbl', text: label }),
      el('span', { class: `bar ${cls}` }, el('i', { style: { width: `${Math.round((cur / max) * 100)}%` } })),
      el('span', { class: 'stat-val', text: `${cur}/${max}` }));

    const card = el('div', { class: 'tc-card' },
      el('div', { class: 'tc-face', title: `${c.name} ${c.emoji}` }, portrait ? portrait() : el('span', { 'aria-hidden': 'true', text: c.emoji })),
      el('div', { class: 'tc-id' },
        el('div', { class: 'tc-name' }, el('span', { class: 'px', text: c.name }), c.nameArabic ? el('span', { class: 'arabic', lang: 'ar', dir: 'rtl', text: c.nameArabic }) : null),
        el('div', { class: 'muted small', text: c.class }),
        el('div', { class: 'tc-lv' }, el('span', { class: 'px gold', text: `LV ${lv.level}` }), el('span', { class: 'small muted', text: `${state.xp} XP total · ${lv.need - lv.into} to next` })),
        bar('XP', lv.into, lv.need, 'xp'),
        bar('HP', c.hp.current, c.hp.max, 'hp'),
        bar('STA', c.stamina.current, c.stamina.max, 'sta')),
      el('div', { class: 'tc-badges' },
        el('div', { class: 'tc-big px' }, ico('★'), ` ${state.collectedCount}/${state.total}`),
        el('div', { class: 'small muted', text: 'STICKERS' }),
        el('div', { class: 'small', text: `${plural(state.data.steps, 'step')} · ${plural(state.data.discovered.length, 'place')} · ${plural(state.data.encounters.length, 'encounter')}` })),
    );

    const slotLabels = { head: 'HEAD', weapon: 'MAIN', body: 'BODY', accessory: 'ACC', feet: 'FEET' };
    const equip = el('div', { class: 'equip-grid' }, config.equipment.map((it) => {
      const n = el('button', { type: 'button', class: 'slot' }, el('span', { class: 'slot-emo', 'aria-hidden': 'true', text: it.emoji }), el('span', { class: 'slot-lbl', text: slotLabels[it.slot] || it.slot.toUpperCase() }));
      bindTip(n, it.name, it.type, it.description);
      return n;
    }));

    const inv = [...config.inventory];
    while (inv.length < (config.inventoryMax || inv.length)) inv.push(null);
    const inventory = el('div', { class: 'inv-grid' }, inv.map((it) => {
      if (!it) return el('div', { class: 'slot empty', 'aria-hidden': 'true' });
      const n = el('button', { type: 'button', class: 'slot' }, el('span', { class: 'slot-emo', 'aria-hidden': 'true', text: it.emoji }), it.count ? el('span', { class: 'slot-count', text: `x${it.count}` }) : null);
      bindTip(n, it.name, it.type, it.description);
      return n;
    }));

    const citiesVisited = config.cities.filter((x) => x.status === 'visited').length;
    const stats = config.travelStats.map((s) => (s.label === 'Cities Visited' ? { ...s, value: String(citiesVisited) } : s));
    stats.push({ label: 'Stickers Collected', value: `${state.collectedCount}/${state.total}` });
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
          el('span', { class: 'small', text: 'Erase all stickers, XP and position?' }),
          el('button', { type: 'button', class: 'btn danger', text: 'YES, RESET', onclick: () => { confirming = false; onReset(); render(); } }),
          el('button', { type: 'button', class: 'btn ghost', text: 'NO', onclick: () => { confirming = false; audio.play('back'); paintSave(); } }));
      }
    };
    paintSave();

    const section = (title, ...kids) => el('section', { class: 'tc-sec' }, el('h4', { class: 'px', text: title }), ...kids);
    body.append(card, el('div', { class: 'tc-cols' },
      el('div', {},
        section('EQUIPMENT', equip),
        section(`INVENTORY (${config.inventory.length}/${config.inventoryMax || config.inventory.length})`, inventory),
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

  return {
    get open() { return !root.hidden; },
    get tab() { return tab; },
    show: open,
    close,
    refresh() { if (!root.hidden) render(); },
    selectSticker(id) { selected = id; filter = 'ALL'; },
    confirm() { /* buttons handle themselves */ },
    back() { close(); },
    onKey(e) {
      if (e.code === 'Escape' || e.code === 'KeyX') { e.preventDefault(); close(); return true; }
      if (e.code === 'KeyM') { e.preventDefault(); if (tab === 'map') close(); else select('map'); return true; }
      if (/^Digit[1-4]$/.test(e.code)) { e.preventDefault(); select(TABS[Number(e.code.slice(5)) - 1].id); return true; }
      return false;
    },
  };
}
