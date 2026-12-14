// ═══════════════════════════════════════════════
// STICKERS — joins config.magnets (story data)
// with the overworld placements (STICKER_SPOTS).
// Pure module.
// ═══════════════════════════════════════════════

import { STICKER_SPOTS } from './world.js';
import { FRIDGE_TEXT } from '../../data/story/systems.js';
import { magnetFor } from '../../data/magnets.js';

export const REGIONS = ['CANADA', 'EUROPE', 'AFRICA'];
export const REGION_LABEL = { CANADA: 'CANADA', EUROPE: 'EUROPE', AFRICA: 'MOROCCO' };

export function stickerId(image) {
  return String(image).replace(/\.webp$/i, '');
}

/**
 * A sticker's memory for the current point of the Achilles arc:
 * tripYear '2026' → the original plan · '2027' before the rebooking →
 * postponed (pending rebook) · '2027' once rebooked → memory2027.
 */
export function stickerMemory(sticker, { tripYear = '2026', rebooked = false } = {}) {
  if (!sticker || sticker.status !== 'planned' || tripYear !== '2027') return sticker?.memory || '';
  if (rebooked && sticker.memory2027) return sticker.memory2027;
  return String(sticker.memory || '')
    .replace(/Planned for Summer 2026/g, 'Postponed to Summer 2027 (pending rebook)')
    .replace(/2026/g, '2027 (pending rebook)');
}

/**
 * One resolver for a magnet, shared by the fridge door's detail and the
 * award sheet (gate 1, order 05): the same city, country, memory and
 * artwork id in both places. `sticker` is the config sticker when the
 * magnet has one; New York and Ottawa (story-only) come from FRIDGE_TEXT.
 */
export function magnetRecord(id, { sticker = null, tripYear = '2026', rebooked = false } = {}) {
  const extra = FRIDGE_TEXT.extraMagnets?.[id] || null;
  const row = magnetFor(id);
  return {
    id,
    row,
    sticker,
    image: sticker?.image || `${id}.webp`,
    city: sticker?.city || extra?.city || id,
    country: sticker?.country || extra?.country || '',
    planned: sticker?.status === 'planned',
    extra: !!row?.isNew,
    handmade: id === 'ottawa', // the crew made it: §9's paper exception
    memory: sticker ? stickerMemory(sticker, { tripYear, rebooked }) : extra?.memory || '',
  };
}

/** The cyan sticker tag for the current point of the arc. */
export function plannedTag(tripYear, rebooked) {
  if (tripYear !== '2027') return 'UPCOMING 2026';
  return rebooked ? 'PLANNED 2027' : 'POSTPONED 2027';
}

export function buildStickers(magnets) {
  const spots = new Map(STICKER_SPOTS.map((s) => [s.id, s]));
  return magnets.map((m, order) => {
    const id = stickerId(m.image);
    const spot = spots.get(id);
    if (!spot) throw new Error(`No overworld spot for sticker "${id}"`);
    return {
      id,
      order,
      city: m.city,
      country: m.country,
      region: m.region,
      status: m.collected ? 'visited' : 'planned',
      image: m.image,
      quest: m.quest || '',
      memory: m.memory || '',
      memory2027: m.memory2027 || '', // shown once the 2027 trip is actually rebooked
      x: spot.x,
      y: spot.y,
      area: spot.area,
      clue: spot.clue,
    };
  });
}
