// ═══════════════════════════════════════════════
// STICKERS — joins config.magnets (story data)
// with the overworld placements (STICKER_SPOTS).
// Pure module.
// ═══════════════════════════════════════════════

import { STICKER_SPOTS } from './world.js';

export const REGIONS = ['CANADA', 'EUROPE', 'AFRICA'];
export const REGION_LABEL = { CANADA: 'CANADA', EUROPE: 'EUROPE', AFRICA: 'MOROCCO' };

export function stickerId(image) {
  return String(image).replace(/\.webp$/i, '');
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
      x: spot.x,
      y: spot.y,
      area: spot.area,
      clue: spot.clue,
    };
  });
}
