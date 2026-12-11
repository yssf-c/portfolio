// ═══════════════════════════════════════════════
// REGION — THE ATLANTIC CROSSING (pier, stepping-stone isle, ferries)
// The pier is walkable end to end; the turnstile on it needs the
// FERRY PASS. The ferries sail the same crossing in one go.
// ═══════════════════════════════════════════════

import { O } from '../../tiles.js';

export const region = {
  id: 'atlantic',
  name: 'ATLANTIC CROSSING',
  look: { palette: 'ocean', weather: 'spray', time: 'day', tint: 'rgba(80,140,200,0.06)' },
  gate: 'surf',
  towns: [],
  zones: [
    ['ATLANTIC CROSSING', 'OPEN SEA', 216, 0, 247, 207, null],
    ['ATLANTIC ISLE', 'MID-ATLANTIC', 221, 124, 239, 143, null],
  ],
  signs: [
    { x: 227, y: 141, title: 'ATLANTIC ISLE', text: 'MID-ATLANTIC REST STOP.\nWest: Halifax · East: Lisbon & Europe. Mind the waves!' },
  ],
  // Moored ferries: interacting from the pier offers a crossing
  ferries: [
    { x: 216, y: 145, to: { x: 250, y: 124, dir: 'right' }, dest: 'EUROPE', prompt: 'Board the ferry and sail east to Europe?' },
    { x: 244, y: 124, to: { x: 210, y: 147, dir: 'left' }, dest: 'HALIFAX', prompt: 'Board the ferry and sail west to Halifax?' },
  ],
  routes: [
    { id: 'route_10', num: 10, name: 'ATLANTIC PIER', from: 'halifax', to: 'port', pier: true,
      points: [[211, 146], [226, 146], [226, 139], [231, 135], [236, 131], [236, 125], [247, 125]],
      // the pier turnstile: FERRY PASS holders only
      shortcut: { gate: 'ferry_pass', at: [220, 146] } },
  ],
};
void O;
