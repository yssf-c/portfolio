// ═══════════════════════════════════════════════
// REGION — THE ROCKY MOUNTAINS (Route 1 pass, Lake Louise)
// No towns: the range itself is the region. Route 1 is its road.
// ═══════════════════════════════════════════════

export const region = {
  id: 'rockies',
  name: 'ROCKY MOUNTAINS',
  look: { palette: 'alpine', weather: 'wind', time: 'day', tint: 'rgba(180,200,230,0.05)' },
  gate: 'clip_in',
  towns: [],
  zones: [
    ['PACIFIC COAST', 'CANADA · WEST', 0, 0, 73, 207, 'CANADA'],
    ['ROCKY MOUNTAINS', 'ROUTE 1', 74, 0, 97, 207, 'CANADA'],
  ],
  routes: [
    { id: 'route_1', num: 1, name: 'ROUTE 1', from: 'vancouver', to: 'ottawa', width: 2,
      points: [[55, 52], [56, 82], [86, 83], [110, 77], [133, 71]],
      signs: [
        { x: 54, y: 64, title: 'SEA-TO-SKY', text: 'SEA-TO-SKY — ▲ VANCOUVER · ROCKIES ▼\nStanley Park seawall loops the north shore.' },
        { x: 70, y: 81, title: 'ROUTE 1', text: 'ROUTE 1 — ◀ VANCOUVER · OTTAWA ▶\nThe Rocky Mountain pass. Lake Louise is just up the valley.' },
        { x: 100, y: 79, title: 'ROUTE 1', text: 'ROUTE 1 — ◀ VANCOUVER · OTTAWA ▶\nYou\'re through the Rockies! Ontario farmland ahead.' },
      ] },
  ],
};
