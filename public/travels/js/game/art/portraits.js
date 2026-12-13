// ═══════════════════════════════════════════════
// ART · PORTRAITS — Owner D (cast). Contract: contracts.md §D.
//
// registerPortrait(lookKey, { size: [w, h], draw(ctx, a), expressions? })
//   Speech-box busts (76 / 56 px leading cutouts, §7 Speech) and the case's
//   card. ctx in A, origin at the box's top-left; a = { expression, A, raster }.
//   Consumers call portraitCanvas(look, cssPx, dpr, expression) below, which
//   bakes at the target density (never a CSS upscale) and caches per size.
// ═══════════════════════════════════════════════

import { registerPortrait, artPortrait, bake } from './core.js';
import { mix } from './people.js';

const cache = new Map();
/** A portrait at cssPx × dpr device px (square box), or null when the look has none. */
export function portraitCanvas(look, cssPx = 76, dpr = 1, expression = 'neutral') {
  const spec = artPortrait(look);
  if (!spec) return null;
  const px = Math.round(cssPx * dpr);
  const key = look + '|' + px + '|' + expression;
  let c = cache.get(key);
  if (!c) {
    const s = bake({ ...spec, pivot: [spec.size[0] / 2, spec.size[1]] }, { raster: (64 * px) / spec.size[0], extra: { expression } });
    c = s.canvas;
    cache.set(key, c);
  }
  return c;
}

// ── Worked example: the hiker's bust (matches people.js's hiker) ──
registerPortrait('hiker', {
  size: [160, 160],
  draw(ctx) {
    const skin = '#E8B890', hair = '#5A3A1A';
    ctx.fillStyle = '#4A7A3A'; // jacket shoulders
    ctx.beginPath(); ctx.moveTo(14, 160); ctx.quadraticCurveTo(20, 112, 80, 108); ctx.quadraticCurveTo(140, 112, 146, 160); ctx.closePath(); ctx.fill();
    const hg = ctx.createRadialGradient(64, 52, 8, 80, 72, 56);
    hg.addColorStop(0, mix(skin, '#FFE1B5', 0.32)); hg.addColorStop(0.54, skin); hg.addColorStop(1, mix(skin, '#6E3440', 0.32));
    ctx.fillStyle = hg; ctx.beginPath(); ctx.ellipse(80, 70, 44, 46, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = hair; ctx.beginPath(); ctx.ellipse(80, 38, 46, 26, 0, Math.PI, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#7A8A4A'; ctx.fillRect(30, 30, 100, 12); // bucket hat brim
    for (const ex of [62, 98]) {
      ctx.fillStyle = '#2A1E1A'; ctx.beginPath(); ctx.ellipse(ex, 72, 4, 6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(ex - 1.2, 70, 1.6, 0, Math.PI * 2); ctx.fill();
    }
    ctx.strokeStyle = '#8E4A44'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(70, 96); ctx.quadraticCurveTo(80, 101, 90, 96); ctx.stroke();
  },
});
