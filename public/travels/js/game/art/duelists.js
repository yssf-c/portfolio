// ═══════════════════════════════════════════════
// ART · DUELLISTS — Owner D (cast; consumed by Owner G's fight stage). Contract: contracts.md §D.
//
// registerDuelist(id, DuelistSpec) — id = a DUELIST_DRAW key (tide_warden,
//   lab_mate, …), 'rival_fate', or a LOOKS key for route travellers (used
//   by makeTrainerBattleSprite). Registered ids flow through the existing
//   factories (makeDuelistSprite / makeRivalSprite / makeTrainerBattleSprite)
//   to duel.js with no call-site change; the canvases carry
//   .hd = { pivot, bounds, pxPerA, pose } so the stage can stand them on their feet.
// DuelistSpec:
//   size: [320, 480]   A master (§8): 4.2 heads, three-quarter profile looking inward
//   pivot: [160, 480]  between the feet
//   poses: ['rest', 'gather', 'follow', 'recoil']
//   draw(ctx, a)       a = { pose, frame (0 / 1 idle), id, raster }. Paint layers
//                      (head, forearm, coat) so Owner G can re-bake per pose.
// duelistPoses(id, heightPx) in sprites.js bakes every pose at the stage's
// real device height (no CSS upscale).
// ═══════════════════════════════════════════════

import { registerDuelist } from './core.js';

// ── Worked example (contract only, not a real duellist id) ──
// A neutral mannequin so tests and Owner G can exercise every pose without
// replacing a real opponent before Owner D's figures are approved.
registerDuelist('example_duelist', {
  draw(ctx, a) {
    const lean = { rest: 0, gather: -10, follow: 14, recoil: -18 }[a.pose] || 0;
    const breathe = a.frame ? 2 : 0;
    ctx.translate(160, 480);
    ctx.rotate((lean * Math.PI) / 180 / 3);
    ctx.fillStyle = '#5C7A9E';
    ctx.beginPath(); ctx.moveTo(-60, -230 - breathe); ctx.lineTo(60, -230 - breathe); ctx.lineTo(48, -110); ctx.lineTo(-48, -110); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#293C58'; ctx.fillRect(-46, -112, 38, 108); ctx.fillRect(8, -112, 38, 108);
    ctx.fillStyle = '#D9A070'; ctx.beginPath(); ctx.ellipse(0, -300 - breathe, 52, 62, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2A1E1A'; ctx.beginPath(); ctx.ellipse(0, -340 - breathe, 54, 30, 0, Math.PI, Math.PI * 2); ctx.fill();
  },
});
