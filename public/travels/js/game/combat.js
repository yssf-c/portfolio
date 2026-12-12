// ═══════════════════════════════════════════════
// COMBAT — Youssef's adaptive battle loadout and
// campaign guidance. Pure & deterministic: no DOM,
// no randomness, no storage. Everything is derived
// from the game state + config, so it is trivially
// testable and always in sync with the save.
//
//  buildLoadout()         → the 4 moves duel.battle()
//                           / duel.run() use, plus the
//                           first-arc passive, the
//                           order synergy and badges
//  getNextCampaignStep()  → the exact next waypoint for
//                           the HUD tracker & Prof. Atlas
//  describeDirection()    → "NORTH-WEST · 38 tiles"
// ═══════════════════════════════════════════════

// ── Fixed moves (no arc / pickup) ──
// Every slot-4 recovery move carries `pp: 2` — at most two uses per battle,
// so no duel can be stalled out by healing forever.
const STARTER_MOVES = {
  trail_dash: {
    id: 'trail_dash', label: 'TRAIL DASH', type: 'SPEED', power: 18,
    desc: 'Quick opening dash across the map.', source: 'Starter',
    line: 'Trail runners on — a quick dash straight in!',
  },
  skyline_focus: {
    id: 'skyline_focus', label: 'SKYLINE FOCUS', type: 'SPEED', power: 24, crit: 0.3,
    desc: '356m CN Tower nerve — sharp critical strike.', source: 'Tower Ace',
    line: 'EdgeWalk nerves of steel — a pinpoint strike!',
  },
  min_cut: {
    id: 'min_cut', label: 'MIN-CUT FINISHER', type: 'GRAPH', power: 30, effect: 'pierce',
    desc: 'Graph theory shortcut — shatters any guard.', source: 'Proper Triangulation',
    line: 'Find the minimum cut… and sever it. Q.E.D.!',
  },
  canal_cadence: {
    id: 'canal_cadence', label: 'CANAL CADENCE', type: 'SPEED', power: 26, effect: 'boost',
    desc: 'Amsterdam bike pace — hits and powers up next move.', source: 'Canal Racer',
    line: '*TRING TRING!* Full Jordaan cadence!',
  },
  graph_shortcut: {
    id: 'graph_shortcut', label: 'GRAPH SHORTCUT', type: 'GRAPH', power: 20, effect: 'pierce',
    desc: 'Shortest path strike — ignores guard.', source: 'uOttawa Lab',
    line: 'Dijkstra says: this is the shortest path to victory!',
  },
  golden_hour: {
    id: 'golden_hour', label: 'GOLDEN HOUR', type: 'GEAR', power: 26, effect: 'dazzle',
    desc: 'Master A7III shot — blinds foe & hits hard!', source: '3+ Postcards',
    line: 'Golden-hour backlight, f/1.8, perfect exposure — blinding!',
  },
  shutter_burst: {
    id: 'shutter_burst', label: 'SHUTTER BURST', type: 'GEAR', power: 21, effect: 'dazzle',
    desc: 'Crisp camera flash — can dazzle foe.', source: 'Sony A7III',
    line: 'Ten frames a second — click-click-click-FLASH!',
  },
  a7iii_flash: {
    id: 'a7iii_flash', label: 'A7III FLASH', type: 'GEAR', power: 16, effect: 'dazzle',
    desc: 'Quick lens flash that can dazzle the opponent.', source: 'Sony A7III',
    line: 'The A7III flash pops right in their eyes!',
  },
  larache_atay: {
    id: 'larache_atay', label: 'LARACHE ATAY', type: 'SOUL', heal: 34, effect: 'boost', pp: 2,
    desc: 'Mint tea poured high — heals 34 HP & boosts next attack!', source: 'Med & Morocco Arc',
    line: 'Nana mint tea poured from a great height. Pure focus!',
  },
  paella_feast: {
    id: 'paella_feast', label: 'PAELLA FEAST', type: 'SOUL', heal: 38, pp: 2,
    desc: 'Barcelona saffron paella — restores 38 HP!', source: 'Bag: Paella',
    line: 'A pan of saffron paella the size of a table!',
  },
  espeto_grill: {
    id: 'espeto_grill', label: 'ESPETO GRILL', type: 'SOUL', heal: 30, pp: 2,
    desc: 'Málaga olive-wood sardines — restores 30 HP!', source: 'Bag: Espeto',
    line: 'Sardines charred over olive wood, right on the beach!',
  },
  mint_tea_sip: {
    id: 'mint_tea_sip', label: 'MINT TEA SIP', type: 'SOUL', heal: 26, effect: 'boost', pp: 2,
    desc: 'Warm Larache mint tea — restores 26 HP & boosts!', source: 'Bag: Mint Tea',
    line: 'A warm glass of Larache mint tea. Sweet and sharp!',
  },
  cafe_snack: {
    id: 'cafe_snack', label: 'CAFÉ SNACK', type: 'SOUL', heal: 24, pp: 2,
    desc: 'Quick pastry bite — restores 24 HP!', source: 'Bag: Snack',
    line: 'A quick pastry bite between rounds!',
  },
  second_wind: {
    id: 'second_wind', label: 'SECOND WIND', type: 'SOUL', heal: 22, pp: 2,
    desc: 'Catch your breath — restores 22 HP.', source: 'Grit',
    line: 'Deep breath. Plant the feet. Ready for anything.',
  },
};

/** Fresh copy of a fixed move (callers may tag / mutate their copy freely). */
const fixed = (key, slot) => ({ ...STARTER_MOVES[key], slot });

const fn = (v) => typeof v === 'function';
/** Prologue Travel Style → the firstArcPassives key it grants. */
export const TRAVEL_STYLES = { water: 'pacific', road: 'atlantic', table: 'med' };
const has = (state, id) => (fn(state?.hasDefeated) ? !!state.hasDefeated(id) : false);
const arcOrderOf = (state) => (Array.isArray(state?.arcOrder) ? state.arcOrder.filter((id) => typeof id === 'string') : []);
const bag = (state, id) => (fn(state?.bagCount) ? Math.max(0, Number(state.bagCount(id)) || 0) : 0);

/** The 3 playable arcs (Acts I–III), in config order. */
export function mainArcs(config) {
  return (Array.isArray(config?.arcs) ? config.arcs : []).filter((a) => a && !a.lockedUntilAllThree);
}

/** Act IV (the arc locked until all three are cleared), or null. */
export function grandArc(config) {
  return (Array.isArray(config?.arcs) ? config.arcs : []).find((a) => a && a.lockedUntilAllThree) || null;
}

const arcById = (config, id) => (Array.isArray(config?.arcs) ? config.arcs.find((a) => a.id === id) : null) || null;

/** An arc's reward move, tagged with where it came from. */
function arcRewardMove(config, arcId, slot, rank) {
  const arc = arcById(config, arcId);
  const m = arc && config?.arcMoves?.[arc.rewardMove];
  if (!m) return null;
  return { ...m, slot, source: `Arc #${rank} (${arc.short || arc.name})`, arc: arc.id };
}

/**
 * Youssef's live battle loadout.
 * Slot 1 depends on the full clear order, slot 2 on the second arc cleared,
 * slot 3 on the A7III album and slot 4 on the Med arc / the Bag.
 * @param {{state:object, config:object}} opts
 * @returns {{moves:object[], passive:object|null, synergy:{style:string,orderKey:string,move:object}|null,
 *   order:string[], badges:{id:string,name:string,badge:string,color:string,earned:boolean,order:number|null}[]}}
 */
export function buildLoadout({ state, config } = {}) {
  const order = arcOrderOf(state);

  // ── Order synergy ──
  // Story mode: forged on "The night before" (js/game/synergy.js → story flag
  // synergy_key: the Travel Style coast, then the other two by how thoroughly
  // they were played). Until then a story save has no synergy, even once the
  // Med arc completes the clear order. Saves outside the story keep the old
  // rule (all three arcs cleared, in clear order).
  let synergy = null;
  const flags = state?.story?.flags || {};
  const forged = typeof flags.synergy_key === 'string' ? flags.synergy_key : '';
  const storyMode = !!flags['story:begun'];
  const orderKey0 = forged || (!storyMode && order.length === 3 ? order.join('>') : '');
  if (orderKey0) {
    const orderKey = orderKey0;
    const syn = config?.orderSynergies?.[orderKey];
    if (syn?.move) {
      synergy = {
        style: syn.style,
        orderKey,
        move: { ...syn.move, slot: 1, synergy: true, source: syn.style },
      };
    }
  }

  // ── Slot 1: Signature / Synergy ──
  let s1 = null;
  if (synergy) s1 = synergy.move;
  else if (order.length >= 1) s1 = arcRewardMove(config, order[0], 1, 1);
  if (!s1) s1 = has(state, 'tower_ace') ? fixed('skyline_focus', 1) : fixed('trail_dash', 1);

  // ── Slot 2: Tactical / Second arc ──
  let s2 = order.length >= 2 ? arcRewardMove(config, order[1], 2, 2) : null;
  if (!s2) {
    if (fn(state?.isQuestDone) && state.isQuestDone('proper_triangulation')) s2 = fixed('min_cut', 2);
    else if (has(state, 'canal_racer')) s2 = fixed('canal_cadence', 2);
    else if (has(state, 'tower_ace') && order.length === 1) s2 = fixed('skyline_focus', 2);
    else s2 = fixed('graph_shortcut', 2);
  }

  // ── Slot 3: Sony A7III ──
  const spots = state?.snappedPhotosSet?.size || 0;
  const album = Array.isArray(state?.photos) ? state.photos.length : 0;
  const s3 = spots >= 3 || album >= 3 ? fixed('golden_hour', 3)
    : spots >= 1 ? fixed('shutter_burst', 3)
      : fixed('a7iii_flash', 3);

  // ── Slot 4: Recovery (Med arc, else the Bag, else grit) ──
  let s4;
  if (fn(state?.isArcCleared) && state.isArcCleared('med')) s4 = fixed('larache_atay', 4);
  else if (bag(state, 'paella') > 0) s4 = fixed('paella_feast', 4);
  else if (bag(state, 'espeto') > 0) s4 = fixed('espeto_grill', 4);
  else if (bag(state, 'mint_tea') > 0) s4 = fixed('mint_tea_sip', 4);
  else if (bag(state, 'croissant') > 0 || bag(state, 'stroopwafel') > 0) s4 = fixed('cafe_snack', 4);
  else s4 = fixed('second_wind', 4);

  // The Travel Style chosen with Prof. Atlas in the Prologue picks the
  // passive (water / road / table → the three first-arc passives); saves
  // without one fall back to the first arc cleared.
  const style = TRAVEL_STYLES[state?.story?.flags?.travel_style];
  const passiveSrc = style ? config?.firstArcPassives?.[style] : order.length ? config?.firstArcPassives?.[order[0]] : null;
  const passive = passiveSrc ? { ...passiveSrc } : null;

  const grand = grandArc(config);
  const badges = (Array.isArray(config?.arcs) ? config.arcs : []).map((a) => {
    const idx = order.indexOf(a.id);
    let earned = idx >= 0;
    if (a === grand) {
      // The Continental Crown: every Act IV sticker in the Stickerdex
      const list = Array.isArray(a.stickers) ? a.stickers : [];
      earned = list.length > 0 && fn(state?.has) && list.every((id) => state.has(id));
    }
    return { id: a.id, name: a.name, badge: a.badge, color: a.color, earned, order: idx >= 0 ? idx + 1 : null };
  });

  return { moves: [s1, s2, s3, s4], passive, synergy, order, badges };
}

// ── Compass ──
const COMPASS = ['EAST', 'SOUTH-EAST', 'SOUTH', 'SOUTH-WEST', 'WEST', 'NORTH-WEST', 'NORTH', 'NORTH-EAST'];

/**
 * Screen-space compass (y grows south): { dir, dist, text }.
 * dist is the Manhattan tile distance; dir is null when already there.
 */
export function describeDirection(fromX, fromY, toX, toY) {
  const dx = toX - fromX, dy = toY - fromY;
  const dist = Math.abs(dx) + Math.abs(dy);
  if (dist <= 1) return { dir: null, dist, text: 'RIGHT HERE' };
  const oct = ((Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) % 8) + 8) % 8;
  const dir = COMPASS[oct];
  return { dir, dist, text: `${dir} · ${dist} tiles` };
}

const prettyId = (id) => String(id || '').split('_').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');

/** The overworld sticker (with coordinates) for an id. */
function stickerSpot(world, id) {
  return (Array.isArray(world?.stickers) ? world.stickers : []).find((s) => s.id === id) || null;
}

function stickerName(world, config, id) {
  const ws = stickerSpot(world, id);
  if (ws?.city) return ws.city;
  const m = (Array.isArray(config?.magnets) ? config.magnets : []).find((mg) => String(mg.image).replace(/\.webp$/i, '') === id);
  return m?.city || prettyId(id);
}

/** Where to stand to use a building (its door: the tile just below it). */
function buildingDoor(world, action) {
  const b = (Array.isArray(world?.buildings) ? world.buildings : []).find((x) => x.action === action);
  return b ? { x: b.x + Math.floor(b.w / 2), y: b.y + b.h, name: b.name || prettyId(action) } : null;
}

function duelistSpot(world, id) {
  if (fn(world?.duelistById)) return world.duelistById(id);
  return (Array.isArray(world?.duelists) ? world.duelists : []).find((d) => d.id === id) || null;
}

const townOf = (world, x, y) => (fn(world?.cityZoneAt) ? world.cityZoneAt(x, y)?.name : null) || null;
const cap = (s) => String(s || '').toLowerCase().replace(/(^|[\s\-'(])\S/g, (c) => c.toUpperCase());

/** The arc the guidance follows: the active one if still open, else the first open arc. */
export function focusArc({ state, config } = {}) {
  const arcs = mainArcs(config);
  const cleared = (id) => (fn(state?.isArcCleared) ? state.isArcCleared(id) : arcOrderOf(state).includes(id));
  const active = arcs.find((a) => a.id === state?.activeArc);
  if (active && !cleared(active.id)) return active;
  return arcs.find((a) => !cleared(a.id)) || null;
}

/**
 * The next campaign waypoint, for the HUD tracker and Prof. Atlas.
 * Remaining objectives of the focused arc (stickers + its duel trainers —
 * the mid-boss before the boss) are ordered nearest-first from the saved
 * player position. After all three arcs it is Act IV (the cyan stickers,
 * then the Achilles comeback story). Legacy saves already healed and
 * rebooked for 2027 with Arcs I–III still open are guided through those
 * arcs first (honouring the active arc), then back to Act IV.
 * @returns {{arc:object|null, label:string, targetX:number|null, targetY:number|null,
 *   targetName:string|null, isAct4:boolean, done:boolean, kind:string}}
 */
export function getNextCampaignStep({ state, world, config } = {}) {
  const pos = state?.data?.pos || world?.spawn || { x: 0, y: 0 };
  const grand = grandArc(config);
  const result = (arc, label, target, kind, extra = {}) => ({
    arc: arc || null,
    label,
    targetX: target ? target.x : null,
    targetY: target ? target.y : null,
    targetName: target ? target.name || null : null,
    isAct4: !!extra.isAct4,
    done: !!extra.done,
    kind,
  });
  const collected = (id) => (fn(state?.has) ? state.has(id) : false);
  const stepDone = (q, s) => (fn(state?.isStepDone) ? state.isStepDone(q, s) : false);
  const stage = state?.injuryStage || 'none';
  const order = arcOrderOf(state);
  const arcs = mainArcs(config);
  const rebooked = stepDone('the_comeback', 'rebook_2027');

  // ── Act IV, part 2: the comeback (surgery → boot → clinic → 2027) ──
  // Older saves reached the Achilles story before Arcs I–III existed: once
  // they're healed AND rebooked, open arcs come first — unless the player
  // picked Act IV as their active arc (SET ACTIVE ARC) or every arc is done.
  const comebackFirst = stage === 'boot'
    || (stage === 'recovered' && (!rebooked || state?.activeArc === 'grand' || order.length >= arcs.length || !focusArc({ state, config })));
  if (comebackFirst) {
    if (stage === 'boot' && !stepDone('the_comeback', 'rehab_rest')) {
      return result(grand, 'Rest & ice the Achilles at Youssef\'s House', buildingDoor(world, 'house'), 'building', { isAct4: true });
    }
    if (stage === 'boot') {
      return result(grand, 'Clear physio at Ottawa Ortho Clinic', buildingDoor(world, 'clinic'), 'building', { isAct4: true });
    }
    if (!rebooked) {
      return result(grand, 'Rebook the Grand Continental for 2027', buildingDoor(world, 'terminal'), 'building', { isAct4: true });
    }
    const left = (grand?.stickers || []).filter((id) => !collected(id));
    if (left.length) {
      const t = nearestSticker(world, config, left, pos);
      return result(grand, `Collect the ${t.name} 2027 sticker (${(grand.stickers.length - left.length)}/${grand.stickers.length})`, t, 'sticker', { isAct4: true });
    }
    return result(grand, 'The Grand Continental is complete! ★', null, 'done', { isAct4: true, done: true });
  }

  // ── Act IV, part 1: unlocked → the first cyan sticker summons RIVAL FATE ──
  const unlocked = state?.act4Unlocked ?? (arcs.length > 0 && order.length >= arcs.length);
  if (stage === 'none' && unlocked && grand) {
    const left = (grand.stickers || []).filter((id) => !collected(id));
    const t = left.length ? nearestSticker(world, config, left, pos) : buildingDoor(world, 'terminal');
    return result(grand, left.length
      ? `Act IV unlocked! Step onto the ${t.name} 2026 sticker`
      : 'Board the 2026 departure at Ottawa Air Terminal', t, left.length ? 'sticker' : 'building', { isAct4: true });
  }

  // ── Acts I–III ──
  const arc = focusArc({ state, config });
  if (!arc) return result(null, 'Explore the world!', null, 'done', { done: arcs.length > 0 });
  const targets = [];
  for (const id of arc.stickers || []) {
    if (collected(id)) continue;
    const s = stickerSpot(world, id);
    if (s) targets.push({ x: s.x, y: s.y, name: stickerName(world, config, id), kind: 'sticker', id });
  }
  const midDone = !arc.midBossId || has(state, arc.midBossId);
  const duelTarget = (id) => {
    const d = duelistSpot(world, id);
    if (!d) return null;
    const town = townOf(world, d.x, d.y);
    return { x: d.x, y: d.y, name: d.name || prettyId(id), town, kind: 'duelist', id };
  };
  if (arc.midBossId && !midDone) { const t = duelTarget(arc.midBossId); if (t) targets.push(t); }
  if (arc.bossId && midDone && !has(state, arc.bossId)) { const t = duelTarget(arc.bossId); if (t) targets.push(t); }
  if (!targets.length) {
    // Boss waiting behind the mid-boss with its tile missing, or a data gap
    return result(arc, `Finish ${arc.name}`, null, 'arc');
  }
  let best = targets[0], bestD = Infinity;
  for (const t of targets) {
    const d = Math.abs(t.x - pos.x) + Math.abs(t.y - pos.y);
    if (d < bestD) { best = t; bestD = d; }
  }
  const label = best.kind === 'duelist'
    ? `Defeat ${best.name}${best.town ? ` in ${cap(best.town)}` : ''}`
    : `Collect the ${best.name} sticker`;
  return result(arc, label, best, best.kind);
}

function nearestSticker(world, config, ids, pos) {
  let best = null, bestD = Infinity;
  for (const id of ids) {
    const s = stickerSpot(world, id);
    if (!s) continue;
    const d = Math.abs(s.x - pos.x) + Math.abs(s.y - pos.y);
    if (d < bestD) { bestD = d; best = { x: s.x, y: s.y, name: stickerName(world, config, id) }; }
  }
  return best || { x: null, y: null, name: stickerName(world, config, ids[0]) };
}
