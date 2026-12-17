// ═══════════════════════════════════════════════
// THE KIT panel — the fridge's KIT tab (js/ui/fridge.js).
// Three views, one segmented row on top:
//   PACK    six technique slots + the snack, AUTO-PACK, a
//           hand pick from what Youssef knows (the 0-cost rule
//           refused with a clear line), type coverage
//   BINDER  all 72 techniques as cards, grouped by where they
//           come from, "12 / 21" counts; unknown ones are
//           silhouettes with their hint, Secrets stay ???
//   FOES    one page per foe met: composure, weaknesses found
//           ('?' for the rest), times beaten
// Look-only (editable:false, from the START menu) still shows
// everything and says where to repack. Data: js/game/kit.js.
// Text: data/story/kit.js KIT_TEXT.
// ═══════════════════════════════════════════════

import { el } from './dom.js';
import { KIT_TEXT as K } from '../../data/story/kit.js';
import { TECH } from '../../data/techniques.js';
import { CARRY_SLOTS, carryOnOf, learnedMoves, learnedSnacks, resolveCarryOn, knownTechniques, rankLookup } from '../game/carryon.js';
import { kitBinder, techFacts, packReport, repackSlot, foeBook, usesOf } from '../game/kit.js';
import { RANK_AT } from '../game/battle.js';

export const KIT_VIEWS = ['pack', 'binder', 'foes'];
const fmt = (s, vars = {}) => String(s ?? '').replace(/\{(\w+)\}/g, (_, k) => (k in vars ? String(vars[k]) : `{${k}}`));
const typePill = (type, extra = '') => el('span', { class: `ov-type t-${String(type || 'mixed').toLowerCase()}${extra}`, text: type || K.secretType });
const rankMark = (rank) => el('span', { class: 'kit-rank px', dataset: { rank: String(rank) }, 'aria-hidden': 'true', text: K.rank[rank - 1] || 'I' });
const costText = (cost) => (cost > 0 ? fmt(K.cost, { n: cost }) : K.free);

/** The words a screen reader hears for a known technique. */
function techAria(t, f) {
  const bits = [t.name, t.type, costText(f.cost)];
  if (f.cooldown) bits.push(fmt(K.cooldown, { n: f.cooldown }));
  if (f.progress.ranks) bits.push(fmt(K.rankName, { r: K.rank[f.progress.rank - 1] }));
  return `${bits.join(', ')}. ${f.lines.join(' ')}${f.link ? ` ${f.link}` : ''}`;
}

/**
 * @param {{state:object, config:object, audio?:object, onChange?:Function,
 *          status:(msg:string)=>void, rerender:()=>void, focusKey:(key:string)=>void}} deps
 */
export function createKitPanel({ state, config, audio = { play() {} }, onChange, status, rerender, focusKey }) {
  let view = 'pack';
  let filter = 'all';
  let selTech = null;   // binder card shown in the detail pane
  let selSlot = null;   // 0..5, 'snack' or null
  let newFrom = Infinity; // techSeen index from which cards wear NEW (this visit)
  let binderSeen = false; // the binder has been shown this visit (NEW marks are spent then)

  const play = (s) => audio.play?.(s);
  const save = (next) => { state?.setCarryOn?.(next); onChange?.(); };

  /** A fresh visit to the KIT tab. */
  function open({ view: v } = {}) {
    if (KIT_VIEWS.includes(v)) view = v;
    selSlot = null;
    selTech = null;
    binderSeen = false;
  }
  /** The first time the binder shows on a visit: what is new wears NEW, then it is all viewed. */
  function spendNew() {
    if (binderSeen) return;
    binderSeen = true;
    newFrom = Number.isFinite(state?.kitViewed) ? state.kitViewed : Infinity;
    state?.viewKit?.();
  }
  const isNew = (id) => {
    const seen = state?.techSeen || [];
    const i = seen.indexOf(id);
    return i >= 0 && i >= newFrom;
  };

  function setView(v) {
    if (!KIT_VIEWS.includes(v) || v === view) return;
    view = v; selSlot = null; status('');
    play('select');
    rerender();
    focusKey(`kv:${v}`);
  }

  let lastBody = null;
  function render(body, { editable = true } = {}) {
    lastBody = body;
    body.append(el('div', { class: 'kit-views', role: 'group', 'aria-label': K.viewsLabel },
      KIT_VIEWS.map((v) => el('button', {
        type: 'button', class: `kit-view px${v === view ? ' is-on' : ''}`, 'aria-pressed': v === view ? 'true' : 'false',
        dataset: { key: `kv:${v}`, nav: 'item' }, onclick: () => setView(v),
      }, K.views[v]))));
    if (view === 'pack') renderPack(body, editable);
    else if (view === 'binder') renderBinder(body);
    else renderFoes(body);
  }

  // ── PACK ──
  function renderPack(body, editable) {
    const ro = !editable;
    const choice = carryOnOf(state);
    const res = resolveCarryOn({ state, config });
    const ids = res.slots.map((m) => m.id);
    body.append(el('p', { class: 'fr-count', text: K.packTitle }));
    body.append(el('div', { class: 'fr-auto' },
      el('button', {
        type: 'button', class: `fr-toggle px ${choice.auto ? 'is-on' : ''}`, role: 'switch', 'aria-checked': choice.auto ? 'true' : 'false',
        'aria-disabled': ro ? 'true' : null, dataset: { key: 'auto', nav: 'item' },
        onclick: () => { if (ro) { refuseRo(); return; } toggleAuto(choice, ids); },
      }, `${K.autoLabel} `, el('span', { class: 'fr-toggle-val', text: choice.auto ? K.autoOn : K.autoOff })),
      el('p', { class: `fr-small ${ro ? 'kit-ro' : 'fr-dim'}`, text: ro ? K.readOnlyNote : choice.auto ? K.autoOnNote : K.autoOffNote })));

    const slots = el('div', { class: 'kit-slots', role: 'list' });
    for (let i = 0; i < CARRY_SLOTS; i++) slots.append(el('div', { role: 'listitem' }, slotButton(i, res.slots[i], ro)));
    slots.append(el('div', { role: 'listitem', class: 'kit-snack-cell' }, snackButton(res.snack, ro)));
    body.append(slots);

    const rep = packReport(ids, rankLookup(state));
    body.append(el('div', { class: 'kit-cover', 'aria-label': `${K.coverage}: ${rep.types.join(', ') || K.coverageNone}` },
      el('p', { class: 'fr-dim fr-small kit-cover-head', text: K.coverage }),
      el('div', { class: 'kit-cover-types' }, rep.types.length ? rep.types.map((t) => typePill(t)) : el('span', { class: 'fr-dim fr-small', text: K.coverageNone })),
      el('ul', { class: 'kit-checks' }, ['free', 'heal', 'breaker', 'scout'].map((k) => el('li', {
        class: `kit-check px ${rep[k] ? 'is-on' : ''}`, 'aria-label': `${K.checks[k]}: ${rep[k] ? K.checkOn : K.checkOff}`,
      }, el('span', { class: 'kit-check-box', 'aria-hidden': 'true' }), K.checks[k])))));

    if (selSlot === 'snack') body.append(snackChoices(res));
    else if (selSlot !== null) body.append(techChoices(ids, res));
  }

  function slotButton(i, m, ro) {
    const sel = selSlot === i;
    const f = m ? techFacts(TECH[m.id] || m, usesOf(state, m.id)) : null;
    return el('button', {
      type: 'button', class: `kit-slot${sel ? ' is-sel' : ''}${m && (f?.cost ?? 1) === 0 ? ' is-free' : ''}`,
      'aria-pressed': sel ? 'true' : 'false', 'aria-disabled': ro ? 'true' : null,
      'aria-label': `${fmt(K.slot, { n: i + 1 })}: ${m && f ? techAria(m, f) : K.emptySlot}`,
      dataset: { key: `slot:${i}`, nav: 'item' },
      onclick: () => {
        if (ro) { refuseRo(); return; }
        selSlot = sel ? null : i;
        status(selSlot === null ? K.pickSlot : fmt(K.pickTech, { n: i + 1 }));
        play('select'); rerender();
        if (selSlot !== null) focusKey(firstChoiceKey());
      },
    },
    el('span', { class: 'kit-slot-n px', 'aria-hidden': 'true', text: fmt(K.slot, { n: i + 1 }) }),
    m ? techLine(m, f) : el('span', { class: 'fr-dim', text: K.emptySlot }));
  }

  function snackButton(m, ro) {
    const sel = selSlot === 'snack';
    const choice = carryOnOf(state);
    return el('button', {
      type: 'button', class: `kit-slot is-snack${sel ? ' is-sel' : ''}`, 'aria-pressed': sel ? 'true' : 'false', 'aria-disabled': ro ? 'true' : null,
      'aria-label': `${K.snackSlot}: ${m ? `${m.name}. ${techFacts(TECH[m.id] || m, 0).lines.join(' ')}` : K.noSnack}`,
      dataset: { key: 'slot:snack', nav: 'item' },
      onclick: () => {
        if (ro) { refuseRo(); return; }
        selSlot = sel ? null : 'snack';
        status(selSlot === null ? K.pickSlot : K.pickSnack);
        play('select'); rerender();
        if (selSlot !== null) focusKey(firstChoiceKey());
      },
    },
    el('span', { class: 'kit-slot-n px', 'aria-hidden': 'true', text: K.snackSlot }),
    m ? el('span', { class: 'kit-line' }, el('span', { class: 'kit-name px', text: m.name }), typePill(m.type),
      el('span', { class: 'kit-meta', text: `${techFacts(TECH[m.id] || m, 0).lines[0] || ''}` }))
      : el('span', { class: 'fr-dim fr-small', text: K.noSnack }),
    m && !choice.snack ? el('span', { class: 'fr-dim fr-small', text: K.snackAuto }) : null);
  }

  /** name · rank · type · cost · cooldown, on one or two lines. */
  function techLine(m, f) {
    return el('span', { class: 'kit-line' },
      el('span', { class: 'kit-name px', text: m.name || m.label }),
      f?.progress?.ranks ? rankMark(f.progress.rank) : null,
      typePill(m.type),
      el('span', { class: `kit-cost px${f && f.cost === 0 ? ' is-free' : ''}`, text: costText(f ? f.cost : 0) }),
      f?.cooldown ? el('span', { class: 'kit-cd px', text: fmt(K.cooldown, { n: f.cooldown }) }) : null);
  }

  let choiceKeys = [];
  const firstChoiceKey = () => choiceKeys[0] || 'auto';

  function techChoices(ids) {
    const learned = learnedMoves({ state, config });
    choiceKeys = learned.map((m) => `pick:${m.id}`);
    const list = el('div', { class: 'kit-choices', role: 'list' });
    for (const m of learned) {
      const f = techFacts(TECH[m.id] || m, usesOf(state, m.id));
      const at = ids.indexOf(m.id);
      list.append(el('div', { role: 'listitem' }, el('button', {
        type: 'button', class: `kit-choice${at >= 0 ? ' is-packed' : ''}`,
        'aria-label': `${techAria(m, f)}${at >= 0 ? ` ${fmt(K.packedIn, { n: at + 1 })}` : ''}`,
        dataset: { key: `pick:${m.id}`, nav: 'item' },
        onclick: () => pickTech(m.id, ids),
      }, techLine(m, f),
      at >= 0 ? el('span', { class: 'kit-in px', 'aria-hidden': 'true', text: fmt(K.inSlot, { n: at + 1 }) }) : null,
      el('span', { class: 'kit-desc', text: m.desc || '' }))));
    }
    return el('section', { class: 'kit-choose', 'aria-label': K.choiceTitle }, el('h3', { class: 'fr-sub px', text: K.choiceTitle }), list);
  }

  function snackChoices() {
    const snacks = learnedSnacks({ state, config });
    const cur = carryOnOf(state).snack;
    choiceKeys = ['pick:snack-auto', ...snacks.map((m) => `pick:${m.id}`)];
    const list = el('div', { class: 'kit-choices', role: 'list' });
    list.append(el('div', { role: 'listitem' }, el('button', {
      type: 'button', class: `kit-choice${!cur ? ' is-packed' : ''}`, dataset: { key: 'pick:snack-auto', nav: 'item' },
      onclick: () => pickSnack(null),
    }, el('span', { class: 'kit-name px', text: K.snackAuto }))));
    for (const m of snacks) {
      const lines = techFacts(TECH[m.id] || m, 0).lines.join(' ');
      list.append(el('div', { role: 'listitem' }, el('button', {
        type: 'button', class: `kit-choice${cur === m.id ? ' is-packed' : ''}`, 'aria-label': `${m.name}. ${lines}`,
        dataset: { key: `pick:${m.id}`, nav: 'item' }, onclick: () => pickSnack(m.id),
      }, el('span', { class: 'kit-line' }, el('span', { class: 'kit-name px', text: m.name }), typePill(m.type)),
      el('span', { class: 'kit-desc', text: lines }))));
    }
    if (!snacks.length) list.append(el('p', { class: 'fr-dim', text: K.noSnack }));
    return el('section', { class: 'kit-choose', 'aria-label': K.snackTitle }, el('h3', { class: 'fr-sub px', text: K.snackTitle }), list);
  }

  function refuseRo() { status(K.readOnlyNote); play('bump'); rerender(); }

  function toggleAuto(choice, ids) {
    if (choice.auto) { save({ auto: false, slots: ids }); status(K.autoToggledOff); }
    else { save({ auto: true, slots: choice.slots }); selSlot = null; status(K.autoToggledOn); }
    play('select');
    rerender();
  }

  function pickTech(id, ids) {
    if (selSlot === null || selSlot === 'snack') { status(K.pickSlot); play('back'); rerender(); return; }
    const r = repackSlot(ids, selSlot, id, rankLookup(state));
    if (!r.ok) {
      status(r.reason === 'free' ? fmt(K.needFree, { name: TECH[r.lost]?.name || K.free }) : K.pickSlot);
      play('bump');
      rerender();
      return;
    }
    const n = selSlot + 1;
    save({ auto: false, slots: r.slots });
    status(fmt(K.packed, { name: TECH[id]?.name || id, n: r.slots.indexOf(id) + 1 || n }));
    const key = `slot:${selSlot}`;
    selSlot = null;
    play('confirm');
    rerender();
    focusKey(key);
  }

  function pickSnack(id) {
    const choice = carryOnOf(state);
    save({ auto: choice.auto, slots: choice.slots, snack: id });
    status(id ? fmt(K.snackPacked, { name: TECH[id]?.name || id }) : K.snackAutoSet);
    selSlot = null;
    play('confirm');
    rerender();
    focusKey('slot:snack');
  }

  // ── BINDER ──
  function renderBinder(body) {
    spendNew();
    const known = knownTechniques({ state, config });
    const bind = kitBinder({ state, config, known });
    const packed = resolveCarryOn({ state, config });
    const packIds = packed.slots.map((m) => m.id);
    body.append(el('p', { class: 'fr-count px', text: fmt(K.binderCount, { have: bind.have, total: bind.total }) }));
    const chips = el('div', { class: 'kit-filters', role: 'group', 'aria-label': K.views.binder });
    const chip = (id, label, have, total) => el('button', {
      type: 'button', class: `kit-filter${filter === id ? ' is-on' : ''}${have === total ? ' is-full' : ''}`, 'aria-pressed': filter === id ? 'true' : 'false',
      'aria-label': `${label}: ${have} of ${total}`, dataset: { key: `kf:${id}`, nav: 'item' },
      onclick: () => { if (filter !== id) { filter = id; selTech = null; play('select'); rerender(); focusKey(`kf:${id}`); } },
    }, el('span', { class: 'kit-filter-name', text: label }), el('span', { class: 'kit-filter-n px', text: fmt(K.groupCount, { have, total }) }));
    chips.append(chip('all', K.all, bind.have, bind.total));
    for (const g of bind.groups) chips.append(chip(g.kind, g.label, g.have, g.total));
    body.append(chips);

    const grid = el('div', { class: 'kit-cards', role: 'list' });
    const groups = filter === 'all' ? bind.groups : bind.groups.filter((g) => g.kind === filter);
    for (const g of groups) {
      if (filter === 'all') grid.append(el('p', { class: 'kit-group px', role: 'presentation', text: `${g.label} · ${fmt(K.groupCount, { have: g.have, total: g.total })}` }));
      for (const c of g.cards) grid.append(el('div', { role: 'listitem' }, cardButton(c)));
    }
    const sel = selTech ? bind.byId.get(selTech) : null;
    body.append(el('div', { class: 'fr-split kit-split' }, grid, cardDetail(sel, packIds, packed.snack?.id || null)));
  }

  function cardButton(c) {
    const fresh = c.known && isNew(c.id);
    const cls = ['kit-card', c.known ? 'is-known' : 'is-unknown', c.secret ? 'is-secret' : '', selTech === c.id ? 'is-sel' : ''].filter(Boolean).join(' ');
    const label = c.known
      ? `${c.name}, ${c.type}, ${costText(c.cost)}${c.cooldown ? `, ${fmt(K.cooldown, { n: c.cooldown })}` : ''}${c.ranks ? `, ${fmt(K.rankName, { r: K.rank[c.rank - 1] })}` : ''}${fresh ? `, ${K.newTag}` : ''}`
      : `${c.secret ? K.secretName : c.name}, ${K.unknownTag}. ${c.hint}`;
    return el('button', {
      type: 'button', class: cls, 'aria-pressed': selTech === c.id ? 'true' : 'false', 'aria-label': label,
      dataset: { key: `card:${c.id}`, nav: 'item' },
      onclick: () => {
        selTech = c.id; play('select'); rerender();
        // on a phone the detail sits above the cards: bring it into view
        if (typeof matchMedia === 'function' && matchMedia('(max-width: 640px)').matches) lastBody?.querySelector('.kit-detail')?.scrollIntoView({ block: 'nearest' });
      },
    },
    el('span', { class: 'kit-card-top' },
      el('span', { class: 'kit-name px', text: c.name }),
      c.known && c.ranks ? rankMark(c.rank) : null,
      fresh ? el('span', { class: 'kit-new px', 'aria-hidden': 'true', text: K.newTag }) : null),
    c.known
      ? el('span', { class: 'kit-card-meta' }, typePill(c.type),
        c.builtin ? el('span', { class: 'kit-tag px', text: K.builtinTag })
          : c.snack ? el('span', { class: 'kit-tag px', text: K.snackTag })
            : el('span', { class: `kit-cost px${c.cost === 0 ? ' is-free' : ''}`, text: costText(c.cost) }),
        c.cooldown ? el('span', { class: 'kit-cd px', text: fmt(K.cooldown, { n: c.cooldown }) }) : null)
      : el('span', { class: 'kit-card-meta' }, c.secret ? null : typePill(c.type, ' is-ghost'), el('span', { class: 'kit-tag px', text: K.unknownTag })),
    c.known
      ? (c.ranks ? progressBar(c) : null)
      : el('span', { class: 'kit-hint', text: c.hint }));
  }

  function progressBar(c) {
    const lo = RANK_AT[c.rank - 1] || 0;
    const share = c.need ? Math.max(0, Math.min(1, (c.uses - lo) / (c.need - lo))) : 1;
    return el('span', { class: 'kit-bar', 'aria-hidden': 'true' }, el('span', { class: 'kit-bar-fill', style: `width:${Math.round(share * 100)}%` }));
  }

  function cardDetail(c, packIds, snackId) {
    const card = el('div', { class: 'fr-detail kit-detail', 'aria-live': 'polite' });
    if (!c) { card.append(el('p', { class: 'fr-dim', text: K.selectHint })); return card; }
    const t = TECH[c.id];
    card.append(el('h3', { class: 'fr-detail-city px', text: c.name }));
    if (!c.known) {
      card.append(el('p', { class: 'kit-detail-meta' }, c.secret ? null : typePill(c.type), el('span', { class: 'kit-tag px', text: K.unknownTag })),
        el('p', { class: 'fr-detail-text', text: c.hint }),
        el('p', { class: 'fr-dim fr-small', text: c.secret ? K.secretDetail : fmt(K.whereFrom, { where: c.where }) }));
      return card;
    }
    const f = techFacts(t, c.uses);
    card.append(el('p', { class: 'kit-detail-meta' }, typePill(t.type),
      c.builtin ? el('span', { class: 'kit-tag px', text: K.builtinTag }) : el('span', { class: `kit-cost px${f.cost === 0 ? ' is-free' : ''}`, text: c.snack ? K.snackTag : costText(f.cost) }),
      f.cooldown ? el('span', { class: 'kit-cd px', text: fmt(K.cooldown, { n: f.cooldown }) }) : null,
      f.progress.ranks ? rankMark(f.progress.rank) : null));
    card.append(el('ul', { class: 'kit-facts' }, f.lines.map((line) => el('li', { text: line }))));
    if (f.link) card.append(el('p', { class: 'kit-link', text: f.link }));
    if (f.progress.ranks) {
      card.append(el('p', { class: 'kit-uses' }, f.progress.need
        ? fmt(K.usesTo, { uses: c.uses, need: f.progress.need, r: K.rank[f.progress.next - 1] })
        : fmt(K.usesTop, { uses: c.uses })));
      card.append(el('ul', { class: 'kit-perks' }, f.perks.map((p) => el('li', { class: p.reached ? 'is-on' : '', text: p.text }))));
    } else if (!c.builtin) card.append(el('p', { class: 'fr-dim fr-small', text: K.usesNone }));
    const at = packIds.indexOf(c.id);
    if (!c.builtin) card.append(el('p', { class: 'fr-small kit-packed', text: at >= 0 ? fmt(K.packedIn, { n: at + 1 }) : snackId === c.id ? K.packedSnack : K.notPacked }));
    card.append(el('p', { class: 'fr-dim fr-small', text: fmt(K.whereFrom, { where: c.where }) }));
    return card;
  }

  // ── FOES ──
  function renderFoes(body) {
    const book = foeBook({ state, config });
    if (!book.pages.length) { body.append(el('p', { class: 'fr-dim', text: K.foesNone })); return; }
    body.append(el('p', { class: 'fr-count px', text: fmt(K.foesCount, { met: book.met, found: book.found, total: book.total }) }));
    const list = el('div', { class: 'kit-foes', role: 'list' });
    for (const p of book.pages) {
      const hidden = p.weak.filter((w) => !w.revealed).length;
      const weakWords = [...p.weak.filter((w) => w.revealed).map((w) => w.type), hidden ? fmt(K.weakAriaHidden, { n: hidden }) : null].filter(Boolean).join(', ');
      const beaten = p.wins ? fmt(K.beaten, { n: p.wins }) : K.notBeaten;
      list.append(el('article', {
        role: 'listitem', tabindex: '-1', class: 'kit-foe', dataset: { key: `foe:${p.key}`, nav: 'item' },
        'aria-label': fmt(K.foeAria, { name: p.name, c: p.composure, weak: weakWords, beaten }),
      },
      el('div', { class: 'kit-foe-head', 'aria-hidden': 'true' },
        el('span', { class: 'kit-name px', text: p.name }), typePill(p.type),
        el('span', { class: `kit-foe-wins fr-small${p.wins ? ' is-on' : ''}`, text: beaten })),
      p.title ? el('p', { class: 'fr-dim fr-small kit-foe-title', 'aria-hidden': 'true', text: p.title }) : null,
      el('div', { class: 'kit-foe-row', 'aria-hidden': 'true' },
        el('span', { class: 'kit-foe-label px', text: K.composure }),
        el('span', { class: 'kit-gems' }, Array.from({ length: p.composure }, () => el('span', { class: 'kit-gem' })))),
      el('div', { class: 'kit-foe-row', 'aria-hidden': 'true' },
        el('span', { class: 'kit-foe-label px', text: K.weakTo }),
        el('span', { class: 'kit-weak' }, p.weak.map((w) => (w.revealed ? typePill(w.type) : el('span', { class: 'kit-unknown px', text: K.unknownWeak }))))),
      p.weak.filter((w) => w.why).map((w) => el('p', { class: 'kit-why fr-small', 'aria-hidden': 'true', text: `${w.type}: ${w.why}` }))));
    }
    body.append(list);
  }

  return {
    get view() { return view; },
    open,
    render,
    /** Escape inside the Kit: drop a slot pick, then a binder card; false = nothing to undo. */
    back() {
      if (selSlot !== null) { selSlot = null; status(K.pickSlot); play('back'); rerender(); return true; }
      if (view === 'binder' && selTech) { const k = `card:${selTech}`; selTech = null; play('back'); rerender(); focusKey(k); return true; }
      return false;
    },
  };
}
