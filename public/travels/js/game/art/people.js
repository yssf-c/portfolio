// ═══════════════════════════════════════════════
// ART · PEOPLE — Owner D (cast). Contract: contracts.md §D.
//
// registerLook(lookKey, LookSpec) for any key of LOOKS (js/game/sprites.js).
// LookSpec:
//   cell: [64, 80]     A, one frame (field model §6); pivot: [32, 80] = between
//                      the feet. It lands on world (px + 8, py + 16) L, so the
//                      16×20 L destination of the old sprite is unchanged.
//   pad: 8             A of transparent room around each cell for props / hair.
//   frames: 3 | 5      columns: 0 neutral, 1 left contact, 2 right contact;
//                      with 5, also 3 pass-after-left, 4 pass-after-right. The
//                      renderer picks reach on the first half of a step and
//                      pass on the second (four beats per two engine steps).
//                      Never change displacement or cadence: the engine owns both.
//   blink: col         optional extra column shown 100 ms every seeded 3.8–6.4 s at rest.
//   mirrorRight: bool  draw 'right' by mirroring 'left' (default false: draw it).
//   shadow             default { contact: [14, 5], cast: true } — no dark oval in the art.
//   draw(ctx, a)       ctx in A, origin at the cell's top-left. a = { dir: 'down' |
//                      'up' | 'left' | 'right', frame (column), look (the LOOKS
//                      entry: skin, hair, cap…), A: 64, raster, mirrored }.
// Sheets bake once per look and raster (64/96/128 per tile; the hero comes
// from 128 on a phone). 'youssef' and 'youssef_boot' are separate keys.
// Consumers outside the field (menu card, HUD face, duel fallback) get frames
// through lookFrameCanvas() in sprites.js, which reads this registry.
// ═══════════════════════════════════════════════

import { registerLook } from './core.js';

/** Mix two #rrggbb colours (t = 0 → a). */
export function mix(a, b, t) {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const ch = (s) => Math.round((((pa >> s) & 255) * (1 - t)) + (((pb >> s) & 255) * t));
  return 'rgb(' + ch(16) + ',' + ch(8) + ',' + ch(0) + ')';
}
const INK = '#142C46';

/**
 * A generic walker from a LOOKS entry, built to the §6 front construction.
 * Owner D replaces this per look; it exists to show the contract end to end.
 */
export function paintPerson(ctx, a) {
  const L = a.look || {};
  const dir = a.dir, f = a.frame;
  const step = f === 1 ? 1 : f === 2 ? -1 : 0;     // which foot leads
  const side = dir === 'left' || dir === 'right';
  const skin = L.skin || '#D9A070', hair = L.hair || '#2A1E1A';
  const jacket = L.vest || L.shirt || '#5C7A9E', shirt = L.shirt || '#F4F0E8', pants = L.pants || '#293C58', shoe = L.shoe || '#3A2A20';
  const rim = (c) => mix(c.startsWith('#') ? c : '#888888', INK, 0.55);
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  // shoes 14×8 at (23,75) and (41,75), far foot first
  const feet = side ? [[30 - step * 5, 75], [34 + step * 5, 75]] : [[23, 75 - Math.max(0, step) * 2], [41, 75 - Math.max(0, -step) * 2]];
  for (const [x, y] of feet) {
    ctx.fillStyle = shoe; ctx.beginPath(); ctx.ellipse(x, y, 7, 4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(x - 6, y + 2, 12, 2);
  }
  // legs 12 wide from y 54
  ctx.fillStyle = pants;
  if (side) { ctx.fillRect(25 - step * 4, 54, 12, 19); ctx.fillRect(29 + step * 4, 54, 12, 19); }
  else { ctx.fillRect(18, 54, 12, 19 - Math.max(0, step) * 2); ctx.fillRect(34, 54, 12, 19 - Math.max(0, -step) * 2); }
  // jacket: shoulders x 14–50 at y 37 tapering to 18–46 at y 59
  const jg = ctx.createLinearGradient(14, 0, 50, 0);
  jg.addColorStop(0, mix(jacket, '#FFFFFF', 0.18)); jg.addColorStop(0.54, jacket); jg.addColorStop(1, rim(jacket));
  ctx.fillStyle = jg;
  ctx.beginPath();
  if (side) { ctx.moveTo(20, 37); ctx.lineTo(44, 37); ctx.lineTo(42, 59); ctx.lineTo(22, 59); }
  else { ctx.moveTo(14, 37); ctx.lineTo(50, 37); ctx.lineTo(46, 59); ctx.lineTo(18, 59); }
  ctx.closePath(); ctx.fill();
  if (dir === 'down') { ctx.fillStyle = shirt; ctx.beginPath(); ctx.moveTo(26, 37); ctx.lineTo(38, 37); ctx.lineTo(32, 50); ctx.closePath(); ctx.fill(); }
  if (L.pack) { ctx.fillStyle = L.pack; if (dir === 'up') ctx.fillRect(20, 38, 24, 20); else ctx.fillRect(dir === 'left' ? 40 : 18, 38, 4, 18); }
  // sleeves 9 wide to y 53, hands 8×9, opposite arm swing 5
  const swing = step * 5;
  ctx.fillStyle = jacket;
  if (side) ctx.fillRect(28 + swing, 39, 9, 14);
  else { ctx.fillRect(7, 39 + swing * 0.4, 9, 14); ctx.fillRect(48, 39 - swing * 0.4, 9, 14); }
  ctx.fillStyle = skin;
  if (side) { ctx.beginPath(); ctx.ellipse(32 + swing, 56, 4, 4.5, 0, 0, Math.PI * 2); ctx.fill(); }
  else { ctx.beginPath(); ctx.ellipse(11.5, 56 + swing * 0.4, 4, 4.5, 0, 0, Math.PI * 2); ctx.ellipse(52.5, 56 - swing * 0.4, 4, 4.5, 0, 0, Math.PI * 2); ctx.fill(); }
  // head 40×36, widest near y 20, chin y 39; crown up 2 on a passing frame
  const hy = f >= 3 ? -2 : 0;
  const hg = ctx.createRadialGradient(26, 12 + hy, 4, 32, 21 + hy, 24);
  hg.addColorStop(0, mix(skin, '#FFE1B5', 0.32)); hg.addColorStop(0.54, skin); hg.addColorStop(1, mix(skin, '#6E3440', 0.32));
  ctx.fillStyle = hg;
  ctx.beginPath(); ctx.ellipse(32, 21 + hy, 20, 18, 0, 0, Math.PI * 2); ctx.fill();
  // hair: joined masses with a cool reflected arc
  ctx.fillStyle = hair;
  ctx.beginPath();
  if (dir === 'up') ctx.ellipse(32, 19 + hy, 20.5, 17, 0, 0, Math.PI * 2);
  else { ctx.ellipse(32, 11 + hy, 19, 10, 0, Math.PI, Math.PI * 2); ctx.ellipse(side ? (dir === 'left' ? 42 : 22) : 32, 13 + hy, 12, 8, 0, 0, Math.PI * 2); }
  ctx.fill();
  ctx.strokeStyle = 'rgba(203,233,255,0.35)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(32, 14 + hy, 15, Math.PI * 1.15, Math.PI * 1.45); ctx.stroke();
  if (dir === 'down' || side) {
    // eyes: lids 6×2.5, warm dark pupils 4×6, one 1.6 catchlight; brows 7×2 at y 19
    const eyes = side ? [dir === 'left' ? 22 : 42] : [24, 40];
    for (const ex of eyes) {
      ctx.fillStyle = '#2A1E1A'; ctx.beginPath(); ctx.ellipse(ex, 25 + hy, 2, 3, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(ex - 0.6, 24 + hy, 0.8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = hair; ctx.fillRect(ex - 3.5, 18 + hy, 7, 2);
    }
    ctx.fillStyle = 'rgba(239,82,68,0.12)';
    for (const ex of eyes) { ctx.beginPath(); ctx.ellipse(ex + (ex < 32 ? -2 : 2), 30 + hy, 4, 2.5, 0, 0, Math.PI * 2); ctx.fill(); }
    ctx.strokeStyle = mix(skin, '#6E3440', 0.5); ctx.lineWidth = 1.5;
    const mx = side ? (dir === 'left' ? 24 : 40) : 32;
    ctx.beginPath(); ctx.moveTo(mx - 3.5, 33 + hy); ctx.quadraticCurveTo(mx, 35 + hy, mx + 3.5, 33 + hy); ctx.stroke();
  }
  // under-chin occlusion
  ctx.fillStyle = 'rgba(36,32,62,0.28)'; ctx.fillRect(24, 38, 16, 2.5);
}

// ── Worked example: the hiker look (two route NPCs) ──
registerLook('hiker', { frames: 3, draw: paintPerson });
