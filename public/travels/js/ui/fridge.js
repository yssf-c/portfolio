// ═══════════════════════════════════════════════
// THE FRIDGE (Owner H). Three tabs:
//   Magnets   24 slots: the 22 sticker magnets,
//             New York, and an unlabelled Ottawa
//             outline. Pick one to read its memory
//             and the move it teaches (one owner:
//             the fridge's own detail, gate 1 / 02).
//   Bag       the four moves taken into battle;
//             Auto-pack (default) or packed by hand
//   Passport  the eight Keeper stamps as ink
//             impressions, and the field abilities
// Overlay protocol (main.js): open / onKey / confirm
// / back. All text lives in data/story/systems.js.
// ═══════════════════════════════════════════════

import { el, clear, svgIcon, ICONS } from './dom.js';
import { disp } from './duel.js';
import * as duelUi from './duel.js';
import { magnetFace, stampNode, souvenirFontsReady } from '../game/art/souvenirs.js';
import '../game/art/souvenirs-canada.js';
import '../game/art/souvenirs-coast.js';
import '../game/art/souvenirs-strait.js';
import '../game/art/souvenirs-alps.js';
import { XP_REWARD } from '../game/state.js';
import { FRIDGE_TEXT as T } from '../../data/story/systems.js';
import { visibleMagnets, MAGNET_MOVES } from '../../data/magnets.js';
import { STAMPS } from '../../data/stamps.js';
import { ABILITIES } from '../../data/abilities.js';
import { magnetRecord } from '../game/stickers.js';
import { CARRY_SLOTS, carryOnOf, learnedMoves, resolveCarryOn, packSlot } from '../game/carryon.js';

export const FRIDGE_TABS = ['magnets', 'carryon', 'passport'];

const fmt = (s, vars = {}) => String(s ?? '').replace(/\{(\w+)\}/g, (_, k) => (k in vars ? String(vars[k]) : `{${k}}`));
// A move type: its fixed symbol (when the duel exports its set) and its word, flat (orders 16)
const typePill = (type) => {
  const d = duelUi.TYPE_ICON?.[String(type || 'MIXED').toUpperCase()];
  return el('span', { class: 'ui-chip fr-type' }, d ? svgIcon(d, { size: 16, width: 2.25 }) : null, el('span', { text: disp(type || '—') }));
};
// Director-approved screen copy (gate 1, J follow-through). J's source wins as soon as it is
// mixed case; until then the legacy all-caps strings are shown as approved here.
const COPY = { title: 'The fridge', bag: 'Bag', handmade: 'Handmade', complete: 'Passport complete', auto: 'Auto-pack', on: 'On', off: 'Off', slot: 'Slot {n}' };
const sourced = (v, approved) => (/\p{Ll}/u.test(String(v ?? '')) ? String(v) : approved);
const tabLabel = (id, short = false) => (id === 'carryon' ? sourced((short ? T.tabsShort : T.tabs).carryon, COPY.bag) : disp((short ? T.tabsShort : T.tabs)[id]));
// §9 fridge: a phone stacks the door 4×6 and opens the detail on a sheet with Back
const narrow = () => typeof matchMedia === 'function' && matchMedia('(max-width: 700px)').matches;
// Each magnet hangs a little off true: −3°…3°, the same every visit (the target never tilts)
const tiltOf = (id) => { let h = 7; for (const ch of String(id)) h = (Math.imul(h, 31) + ch.charCodeAt(0)) >>> 0; return ((h % 61) - 30) / 10; };
const magnetArt = (id, image, cssW, city) => magnetFace(id, { image, cssW, city, className: 'fr-art' });

/**
 * @param {HTMLElement} root  the #fridge.fridge overlay root
 * @param {{config:object, stickers:object[], state:object, audio?:object,
 *          onChangeCarryOn?:Function, onPreview?:Function}} deps
 *   onChangeCarryOn() — called after the carry-on is saved (state.setCarryOn)
 *   onPreview — accepted for compatibility and never called: the fridge's own detail is the one
 *   owner of selection (gate 1, order 02); awards alone open the sheet in stickerModal.js
 */
export function createFridge(root, { home = () => false, config, stickers = [], state, audio = { play() {} }, onChangeCarryOn } = {}) {
  root.hidden = true;
  let isOpen = false;
  let tab = 'magnets';
  let editable = true;
  let resolveShow = null;
  let lastFocus = null;
  let selMagnet = null;   // magnet id shown in the detail card
  let selSlot = null;     // 0-based carry-on slot being repacked
  let statusMsg = '';

  const stickerById = () => new Map((stickers || []).map((s) => [s.id, s]));
  const collected = (id) => (typeof state?.has === 'function' ? !!state.has(id) : !!state?.collectedSet?.has?.(id));
  const hasStamp = (id) => (typeof state?.hasStamp === 'function' ? !!state.hasStamp(id) : (state?.stamps || []).includes(id));
  const hasAbility = (id) => (typeof state?.hasAbility === 'function' ? !!state.hasAbility(id) : (state?.abilities || []).includes(id));

  // ── skeleton ──
  const titleId = 'fridge-title';
  const status = el('p', { class: 'fr-status', 'aria-live': 'polite' });
  const body = el('div', { class: 'fr-body', role: 'tabpanel', tabindex: '-1' });
  const tabBtns = FRIDGE_TABS.map((id, i) => el('button', {
    type: 'button', class: 'fr-tab', role: 'tab', id: `fridge-tab-${id}`, 'aria-controls': 'fridge-panel',
    dataset: { tab: id, nav: 'tab' }, onclick: () => setTab(id, true),
  }, el('span', { class: 'fr-tab-long', text: tabLabel(id) }), el('span', { class: 'fr-tab-short', 'aria-hidden': 'true', text: tabLabel(id, true) }),
  el('span', { class: 'fr-tab-key', 'aria-hidden': 'true', text: String(i + 1) })));
  body.id = 'fridge-panel';
  const subtitle = el('p', { class: 'fr-subtitle' });
  const closeBtn = el('button', { type: 'button', class: 'fr-close', 'aria-label': T.close, onclick: () => close() }, svgIcon(ICONS.close));
  const panel = el('div', { class: 'fr-panel', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': titleId },
    el('div', { class: 'fr-head' },
      el('div', { class: 'fr-head-text' }, el('h2', { class: 'fr-title', id: titleId, text: sourced(T.title, COPY.title) }), subtitle),
      closeBtn),
    el('div', { class: 'fr-tabs', role: 'tablist', 'aria-label': sourced(T.title, COPY.title) }, tabBtns),
    body,
    status,
    el('p', { class: 'fr-keys', 'aria-hidden': 'true', text: T.keysHelp }));
  root.append(el('div', { class: 'fr-backdrop', onclick: () => close() }), panel);

  // ── rendering ──
  function render() {
    const keep = document.activeElement?.dataset?.key;
    subtitle.textContent = editable ? T.subtitle : T.subtitleReadOnly;
    for (const b of tabBtns) {
      const on = b.dataset.tab === tab;
      b.setAttribute('aria-selected', on ? 'true' : 'false');
      b.tabIndex = on ? 0 : -1;
      b.classList.toggle('is-on', on);
    }
    body.setAttribute('aria-labelledby', `fridge-tab-${tab}`);
    body.dataset.tab = tab;
    clear(body);
    body.classList.remove('has-sheet');
    if (tab === 'magnets') renderMagnets();
    else if (tab === 'carryon') renderCarryOn();
    else renderPassport();
    status.textContent = statusMsg;
    if (keep && isOpen) {
      const again = panel.querySelector(`[data-key="${CSS.escape(keep)}"]`);
      if (again) again.focus({ preventScroll: true });
    }
  }

  function magnetInfo(row, byId) {
    const sticker = byId.get(row.id) || null;
    const extra = T.extraMagnets[row.id] || null;
    return {
      row, sticker,
      city: sticker?.city || extra?.city || row.id,
      country: sticker?.country || extra?.country || '',
      planned: sticker?.status === 'planned',
      have: collected(row.id),
      stolen: typeof state?.isStolen === 'function' && !!state.isStolen(row.id),
    };
  }

  function renderMagnets() {
    const byId = stickerById();
    const infos = visibleMagnets(collected, home()).map((r) => magnetInfo(r, byId));
    const have = infos.filter(m => m.have).length, total = infos.length;
    const phone = narrow();
    const artW = phone ? 64 : 84;
    const grid = el('div', { class: 'fr-magnets', role: 'list' });
    for (const m of infos) {
      const id = m.row.id;
      const ottawaHidden = id === 'ottawa' && !m.have;
      const taken = !m.have && m.stolen;
      const label = ottawaHidden ? T.ottawaOutline : m.have ? m.city : taken ? fmt(T.stolenOutline || '{city}', { city: m.city }) : `${m.city} · ${m.planned ? T.magnetMissingPlanned : T.notYet}`;
      const sel = selMagnet === id;
      const cls = ['fr-magnet', m.have ? 'is-have' : 'is-empty', taken ? 'is-stolen' : '', !m.have && !taken && m.planned ? 'is-planned' : '', id === 'ottawa' ? 'is-ottawa' : '', sel ? 'is-sel' : ''].filter(Boolean).join(' ');
      // An empty place is a flat recess; a stolen one keeps the clean ghost where the paint stayed
      const face = m.have
        ? el('span', { class: 'fr-hang', style: { '--tilt': `${tiltOf(id)}deg` } }, magnetArt(id, m.sticker?.image, artW, m.city))
        : el('span', { class: taken ? 'fr-ghost' : 'fr-outline', 'aria-hidden': 'true' });
      grid.append(el('div', { role: 'listitem', class: 'fr-magnet-cell' },
        el('button', {
          type: 'button', class: cls, 'aria-label': label, 'aria-pressed': sel ? 'true' : 'false',
          dataset: { key: `mag:${id}`, nav: 'item' },
          onclick: () => { selMagnet = id; audio.play?.('select'); render(); if (narrow()) panel.querySelector('.fr-back')?.focus({ preventScroll: true }); },
        }, face, el('span', { class: 'fr-magnet-name', text: ottawaHidden ? '' : m.city }),
        sel ? el('span', { class: 'fr-check', 'aria-hidden': 'true' }, svgIcon(ICONS.check, { size: 14, width: 3 })) : null)));
    }
    const door = el('div', { class: 'fr-door' },
      el('span', { class: 'fr-hinge is-top', 'aria-hidden': 'true' }), el('span', { class: 'fr-hinge is-bottom', 'aria-hidden': 'true' }),
      el('span', { class: 'fr-handle', 'aria-hidden': 'true' }), grid);
    const info = infos.find((mm) => mm.row.id === selMagnet);
    const sheet = phone && info;
    body.classList.toggle('has-sheet', !!sheet);
    body.append(
      el('p', { class: 'fr-count', text: fmt(T.magnetsCount, { have, total }) }),
      el('div', { class: 'fr-split' }, door, phone && !info ? null : magnetDetail(info, { sheet })));
  }

  function magnetDetail(m, { sheet = false } = {}) {
    const card = el('div', { class: `fr-detail${sheet ? ' is-sheet' : ''}`, 'aria-live': 'polite' });
    if (sheet) {
      card.append(el('button', {
        type: 'button', class: 'fr-back', dataset: { key: 'back', nav: 'item' },
        onclick: () => { const k = `mag:${selMagnet}`; selMagnet = null; audio.play?.('back'); render(); panel.querySelector(`[data-key="${CSS.escape(k)}"]`)?.focus({ preventScroll: true }); },
      }, svgIcon(ICONS.back, { size: 20 }), el('span', { text: tabLabel('magnets') })));
    }
    if (!m) { card.append(el('p', { class: 'fr-dim', text: T.selectHint })); return card; }
    const id = m.row.id;
    if (id === 'ottawa' && !m.have) {
      card.append(el('span', { class: 'fr-detail-art is-blank', 'aria-hidden': 'true' }), el('p', { class: 'fr-detail-text', text: T.ottawaOutlineDetail }));
      return card;
    }
    const rebooked = !!state?.isStepDone?.('the_comeback', 'rebook_2027');
    // the same resolver as the award sheet (gate 1, order 05)
    const rec = magnetRecord(id, { sticker: m.sticker, tripYear: String(state?.tripYear || '2026'), rebooked });
    const memory = rec.memory;
    const artW = sheet || narrow() ? 168 : 208;
    if (m.have) card.append(el('div', { class: 'fr-detail-art' }, magnetArt(id, m.sticker?.image, artW, m.city)));
    else card.append(el('span', { class: `fr-detail-art is-blank${m.stolen ? ' is-stolen' : ''}`, 'aria-hidden': 'true' }));
    card.append(el('h3', { class: 'fr-detail-city', text: m.city }), m.country ? el('p', { class: 'fr-detail-meta', text: [disp(m.country), rec.handmade && m.have ? COPY.handmade : ''].filter(Boolean).join(' · ') }) : null);
    if (m.have) card.append(el('p', { class: 'fr-detail-text', text: memory }));
    else if (m.stolen) card.append(el('p', { class: 'fr-detail-text', text: T.magnetStolen }));
    else card.append(el('p', { class: 'fr-detail-text fr-dim', text: m.planned ? T.magnetMissingPlanned : T.magnetMissing }));
    const mv = MAGNET_MOVES[m.row.move];
    if (mv && m.have) {
      // XP the magnet gave: stickers pay the capsule rate (extras have no fixed award)
      const xp = m.sticker ? (m.planned ? XP_REWARD.planned : XP_REWARD.visited) : 0;
      card.append(el('div', { class: 'fr-move' },
        el('p', { class: 'fr-move-kicker', text: T.teaches }),
        el('p', { class: 'fr-move-name' }, el('span', { text: disp(mv.label) }), ' ', typePill(mv.type), xp ? el('span', { class: 'fr-xp', text: `+${xp} XP` }) : null),
        el('p', { class: 'fr-move-desc', text: mv.desc || '' })));
    }
    card.append(el('p', { class: 'fr-earned', text: fmt(T.earnedBy, { how: m.row.earnedBy }) }));
    return card;
  }

  function renderCarryOn() {
    const choice = carryOnOf(state);
    const res = resolveCarryOn({ state, config });
    const learned = learnedMoves({ state, config });
    const packedIds = res.moves.map((m) => m.id);
    const ro = !editable;
    body.append(el('p', { class: 'fr-count', text: T.carryTitle }));
    body.append(el('div', { class: 'fr-auto' },
      el('button', {
        type: 'button', class: `ui-btn fr-toggle ${choice.auto ? 'is-on' : ''}`, role: 'switch', 'aria-checked': choice.auto ? 'true' : 'false',
        'aria-disabled': ro ? 'true' : null, dataset: { key: 'auto', nav: 'item' },
        onclick: () => { if (!ro) toggleAuto(choice, res); },
      }, el('span', { class: 'fr-toggle-box', 'aria-hidden': 'true' }, choice.auto ? svgIcon(ICONS.check, { size: 16, width: 3 }) : null),
      el('span', { text: sourced(T.autoLabel, COPY.auto) }), el('span', { class: 'fr-toggle-val', text: choice.auto ? sourced(T.autoOn, COPY.on) : sourced(T.autoOff, COPY.off) })),
      el('p', { class: 'fr-dim fr-small', text: ro ? T.readOnlyNote : choice.auto ? T.autoOnNote : T.autoOffNote })));

    const slots = el('div', { class: 'fr-slots', role: 'list' });
    for (let i = 0; i < CARRY_SLOTS; i++) {
      const mv = res.moves[i];
      slots.append(el('div', { role: 'listitem' }, el('button', {
        type: 'button', class: `fr-slot ${selSlot === i ? 'is-sel' : ''}`, 'aria-pressed': selSlot === i ? 'true' : 'false',
        'aria-disabled': ro ? 'true' : null, dataset: { key: `slot:${i}`, nav: 'item' },
        onclick: () => { if (ro) return; selSlot = selSlot === i ? null : i; statusMsg = selSlot === null ? T.pickSlot : fmt(T.pickMove, { n: i + 1 }); audio.play?.('select'); render(); },
      },
      el('span', { class: 'fr-slot-n', text: fmt(sourced(T.slot, COPY.slot), { n: i + 1 }) }),
      mv ? el('span', { class: 'fr-slot-move' }, el('span', { text: disp(mv.label) }), typePill(mv.type)) : el('span', { class: 'fr-dim', text: T.emptySlot }),
      mv?.desc ? el('span', { class: 'fr-slot-desc', text: mv.desc }) : null)));
    }
    body.append(slots);

    body.append(el('h3', { class: 'fr-sub', text: T.learnedTitle }));
    if (!learned.length) { body.append(el('p', { class: 'fr-dim', text: T.noLearned })); return; }
    const list = el('div', { class: 'fr-learned', role: 'list' });
    for (const mv of learned) {
      const packed = packedIds.includes(mv.id);
      list.append(el('div', { role: 'listitem' }, el('button', {
        type: 'button', class: `fr-learn ${packed ? 'is-packed' : ''}`,
        'aria-disabled': ro || selSlot === null ? 'true' : null, dataset: { key: `move:${mv.id}`, nav: 'item' },
        onclick: () => pickMove(mv, res),
      },
      el('span', { class: 'fr-learn-top' }, el('span', { class: 'fr-learn-name', text: disp(mv.label) }), typePill(mv.type), packed ? el('span', { class: 'fr-packed' }, svgIcon(ICONS.check, { size: 16, width: 2.5 }), el('span', { text: T.inSlot })) : null),
      el('span', { class: 'fr-slot-desc', text: mv.desc || '' }),
      mv.source ? el('span', { class: 'fr-dim fr-small', text: mv.source }) : null)));
    }
    body.append(list);
  }

  function save(next) {
    state?.setCarryOn?.(next);
    onChangeCarryOn?.();
  }

  function toggleAuto(choice, res) {
    if (choice.auto) {
      save({ auto: false, slots: res.moves.map((m) => m.id) });
      statusMsg = T.autoToggledOff;
    } else {
      save({ auto: true, slots: choice.slots });
      selSlot = null;
      statusMsg = T.autoToggledOn;
    }
    audio.play?.('select');
    render();
  }

  function pickMove(mv, res) {
    if (!editable) return;
    if (selSlot === null) { statusMsg = T.pickSlot; audio.play?.('back'); render(); return; }
    const n = selSlot + 1;
    save({ auto: false, slots: packSlot(res.moves.map((m) => m.id), selSlot, mv.id) });
    statusMsg = fmt(T.packed, { move: mv.label, n });
    const key = `slot:${selSlot}`;
    selSlot = null;
    audio.play?.('confirm');
    render();
    panel.querySelector(`[data-key="${key}"]`)?.focus({ preventScroll: true });
  }

  // Stamps already shown once settle without motion; one earned since the last look settles in (§9)
  const seenStamps = new Set();
  let stampsPrimed = false;
  function renderPassport() {
    const have = STAMPS.filter((s) => hasStamp(s.id)).length;
    const dpr = Math.min(3, (typeof devicePixelRatio === 'number' && devicePixelRatio) || 1);
    body.append(el('p', { class: 'fr-count', text: fmt(T.stampsCount, { have }) }), el('p', { class: 'fr-dim fr-small fr-passport-note', text: T.passportTitle }));
    const grid = el('div', { class: 'fr-stamps', role: 'list' });
    for (const s of STAMPS) {
      const got = hasStamp(s.id);
      const ability = s.ability ? ABILITIES.find((a) => a.id === s.ability) : null;
      // the field verb the stamp gave, once; the last stamp completes the passport
      const verb = !got ? '' : s.n === STAMPS.length ? COPY.complete : ability ? ability.name : '';
      const ink = stampNode(s.id, 62, { dpr, earned: got, n: s.n });
      if (got && stampsPrimed && !seenStamps.has(s.id) && ink) ink.classList.add('is-settling');
      if (got) seenStamps.add(s.id);
      grid.append(el('div', {
        role: 'listitem', tabindex: '-1', class: `fr-stamp ${got ? 'is-have' : 'is-empty'}`, dataset: { key: `stamp:${s.id}`, nav: 'item' },
        'aria-label': got ? `${disp(s.name)}. ${fmt(T.stampEarned, { keeper: s.keeper, town: s.town })}${verb ? `. ${disp(verb)}` : ''}` : fmt(T.stampEmpty, { town: s.town }),
      },
      el('span', { class: 'fr-stamp-ink', 'aria-hidden': 'true' }, ink),
      el('span', { class: 'fr-stamp-name', text: got ? disp(s.name) : fmt(T.stampEmpty, { town: s.town }) }),
      verb ? el('span', { class: 'fr-stamp-sub', text: disp(verb) }) : null));
    }
    stampsPrimed = true;
    body.append(el('div', { class: 'fr-passport-page' }, grid), el('h3', { class: 'fr-sub', text: T.abilitiesTitle }));
    const ab = el('div', { class: 'fr-abilities', role: 'list' });
    for (const a of ABILITIES) {
      const held = hasAbility(a.id);
      ab.append(el('div', {
        role: 'listitem', tabindex: '-1', class: `fr-ability ${held ? 'is-have' : 'is-empty'}`, dataset: { key: `ab:${a.id}`, nav: 'item' },
        'aria-label': `${a.name}: ${held ? T.abilityHeld : T.abilityNotHeld}. ${held ? a.desc : a.source}`,
      },
      el('span', { class: 'fr-ability-text' },
        el('span', { class: 'fr-ability-name', text: disp(a.name) }),
        el('span', { class: 'fr-small', text: held ? a.desc : a.source })),
      el('span', { class: `fr-ability-state ${held ? 'is-on' : ''}` }, held ? svgIcon(ICONS.check, { size: 16, width: 2.5 }) : null, el('span', { text: held ? T.abilityHeld : T.abilityNotHeld }))));
    }
    body.append(ab);
  }

  // ── navigation ──
  function setTab(id, focusTab = false) {
    if (!FRIDGE_TABS.includes(id)) return;
    if (id !== tab) { audio.play?.('select'); selSlot = null; statusMsg = ''; }
    tab = id;
    render();
    if (focusTab) tabBtns[FRIDGE_TABS.indexOf(id)].focus({ preventScroll: true });
  }
  const cycleTab = (d) => setTab(FRIDGE_TABS[(FRIDGE_TABS.indexOf(tab) + d + FRIDGE_TABS.length) % FRIDGE_TABS.length], true);

  const navItems = () => [...panel.querySelectorAll('[data-nav], .fr-close')].filter((n) => n.offsetParent !== null || n === document.activeElement);

  /** Move focus to the nearest item in an arrow direction (works for any grid / layout). */
  function moveFocus(dx, dy) {
    const items = navItems();
    const cur = document.activeElement;
    if (!items.includes(cur)) { (items.find((n) => n.dataset.nav === 'item') || items[0])?.focus(); return; }
    const r = cur.getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    let best = null, bestScore = Infinity;
    for (const n of items) {
      if (n === cur) continue;
      const q = n.getBoundingClientRect();
      const nx = q.left + q.width / 2, ny = q.top + q.height / 2;
      const along = (nx - cx) * dx + (ny - cy) * dy;
      if (along <= 2) continue;
      const across = Math.abs((nx - cx) * dy) + Math.abs((ny - cy) * dx);
      const score = along + across * 2.5;
      if (score < bestScore) { bestScore = score; best = n; }
    }
    if (best) { best.focus(); best.scrollIntoView?.({ block: 'nearest' }); if (best.dataset.nav === 'tab') setTab(best.dataset.tab, true); }
  }

  // ── open / close ──
  function show(which = 'magnets', { editable: ed = true } = {}) {
    if (isOpen) close();
    tab = FRIDGE_TABS.includes(which) ? which : 'magnets';
    editable = ed !== false;
    selSlot = null;
    if (narrow()) selMagnet = null; // the phone opens on the door, not on a sheet
    statusMsg = '';
    lastFocus = document.activeElement;
    isOpen = true;
    root.hidden = false;
    void root.offsetWidth;
    root.classList.add('is-open');
    render();
    const first = body.querySelector('[data-nav="item"]') || tabBtns[0];
    first.focus({ preventScroll: true });
    audio.play?.('open');
    return new Promise((res) => { resolveShow = res; });
  }

  function close() {
    if (!isOpen) return;
    isOpen = false;
    root.classList.remove('is-open');
    root.hidden = true;
    audio.play?.('back');
    if (lastFocus?.focus && lastFocus.isConnected) lastFocus.focus({ preventScroll: true });
    const r = resolveShow; resolveShow = null;
    r?.();
  }

  function back() {
    if (!isOpen) return;
    if (tab === 'magnets' && selMagnet && narrow()) { panel.querySelector('.fr-back')?.click(); return; }
    if (tab === 'carryon' && selSlot !== null) { selSlot = null; statusMsg = T.pickSlot; audio.play?.('back'); render(); return; }
    close();
  }

  function confirm() {
    if (!isOpen) return;
    const a = document.activeElement;
    if (a && panel.contains(a) && a.tagName === 'BUTTON') a.click();
    else moveFocus(0, 1);
  }

  souvenirFontsReady().then(() => { if (isOpen && tab === 'magnets') render(); });
  if (typeof matchMedia === 'function') matchMedia('(max-width: 700px)').addEventListener?.('change', () => { if (isOpen) render(); });

  // Keep focus inside the dialog
  panel.addEventListener('focusout', (e) => {
    if (isOpen && e.relatedTarget && !root.contains(e.relatedTarget)) queueMicrotask(() => tabBtns[FRIDGE_TABS.indexOf(tab)].focus());
  });

  return {
    get open() { return isOpen; },
    get tab() { return tab; },
    show,
    close,
    refresh() { if (isOpen) render(); },
    confirm,
    back,
    onKey(e) {
      if (!isOpen) return false;
      const k = e.key, c = e.code;
      if (c === 'Tab') { e.preventDefault(); cycleTab(e.shiftKey ? -1 : 1); return true; }
      if (c === 'KeyQ') { e.preventDefault(); cycleTab(-1); return true; }
      if (c === 'KeyE') { e.preventDefault(); cycleTab(1); return true; }
      if (k === '1' || k === '2' || k === '3') { e.preventDefault(); setTab(FRIDGE_TABS[Number(k) - 1], true); return true; }
      if (c === 'Escape' || c === 'KeyX') { e.preventDefault(); back(); return true; }
      if (c === 'ArrowLeft' || c === 'KeyA') { e.preventDefault(); moveFocus(-1, 0); return true; }
      if (c === 'ArrowRight' || c === 'KeyD') { e.preventDefault(); moveFocus(1, 0); return true; }
      if (c === 'ArrowUp' || c === 'KeyW') { e.preventDefault(); moveFocus(0, -1); return true; }
      if (c === 'ArrowDown' || c === 'KeyS') { e.preventDefault(); moveFocus(0, 1); return true; }
      if (c === 'Enter' || c === 'NumpadEnter' || c === 'Space' || c === 'KeyZ') { e.preventDefault(); if (!e.repeat) confirm(); return true; }
      return true; // swallow everything else while open
    },
  };
}
