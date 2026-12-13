// ═══════════════════════════════════════════════
// ART · BUILDINGS — Owner C (scenery). Contract: contracts.md §C.
//
// registerBuildingStyle(style, BuildingSpec)  — every building with b.style
// registerLandmark(id, BuildingSpec)          — one named building; matched on
//   b.landmark, then b.id, before the style (Parliament, CN, château…)
// BuildingSpec:
//   draw(ctx, a)     ctx in A, origin at the box's top-left. a = { b, w, h (tiles),
//                    variant, style, size: [wA, hA], raster }. Return
//                    { windows?, anchors? } if useful (see below).
//   size(a) | size   default [b.w·64, b.h·64 + extraTop]. Never widen the base;
//   extraTop         A of room above the footprint for towers / spires.
//   pivot(a) | pivot default [0, size[1]]: the footprint's bottom-left, placed at
//                    world (b.x·16, (b.y + b.h)·16) L. The bottom row is the
//                    building's solid front; the door sits on column floor(b.w / 2).
//   windows(a)       → [{ x, y, w, h }] in A relative to the pivot (y negative).
//                    Called once per map load WITHOUT painting, for night light
//                    pools; keep it cheap and consistent with draw().
//   emissive(ctx, a) the lit windows at night (same box as draw).
//   live(ctx, a)     per-frame layer (windmill sails, flags); ctx in A, origin on
//                    the pivot; a = { t, x, y, scene, b, … }.
//   shadow           default { cast: true }: the whole silhouette is projected.
// ═══════════════════════════════════════════════

import { registerBuildingStyle, tileHash } from './core.js';

// ── Worked example: the North American gable house, style 'na' (§4 Buildings) ──
// Scaled from the 3×3 example at 192×192: baseline at the box bottom, wall
// with a 14 A darker right return, 7 A foundation, an upper roof plane with
// visible pitch, terracotta courses every 14, one chimney, a 44×72 door on
// the interaction column, 27×34 windows with deep jambs and sills.
const ROOFS = [['#FB9271', '#CB5044', '#893749'], ['#8FB3D9', '#4F79A6', '#2F4D73'], ['#9FC48A', '#5E8C59', '#3A5E44'], ['#C9A3D6', '#8A63A0', '#5A3F70']];
const WALLS = [['#FFF0CE', '#DFBD91', '#A47F70'], ['#F7E7D9', '#D9C2AE', '#9E8578'], ['#E9F0F2', '#C4D0D4', '#8E9CA3'], ['#FCE6C8', '#E1C29A', '#A88566']];

function houseLayout(a) {
  const W = a.size[0], H = a.size[1];
  const eave = Math.round(H * 0.43);              // 83 of 192
  const ridge = Math.round(H * 0.125);            // 24 of 192
  const doorCx = Math.floor(a.w / 2) * 64 + 32;   // the interaction column's centre
  const winY = Math.round(eave + (H - 4 - eave) * 0.22);
  const wins = [];
  const slots = Math.max(1, Math.floor((W - 30) / 64));
  for (let i = 0; i < slots + 1; i++) {
    const cx = 18 + (i + 0.5) * ((W - 36) / (slots + 1));
    if (Math.abs(cx - doorCx) < 44) continue;
    wins.push({ x: Math.round(cx - 13.5), y: winY, w: 27, h: 34 });
  }
  return { W, H, eave, ridge, doorCx, wins };
}

function lit(a, i) { return tileHash(a.b.x * 31 + i, a.b.y, 901) < 0.55; }

registerBuildingStyle('na', {
  windows(a) {
    const size = [a.w * 64, a.h * 64];
    const L = houseLayout({ ...a, size });
    return L.wins.map((w) => ({ x: w.x, y: w.y - L.H, w: w.w, h: w.h }));
  },
  draw(ctx, a) {
    const { W, H, eave, ridge, doorCx, wins } = houseLayout(a);
    const [lt, mid, sh] = WALLS[a.variant % WALLS.length];
    const [rl, rm, rd] = ROOFS[a.variant % ROOFS.length];
    const x0 = 7, x1 = W - 20, base = H - 4;
    // wall: broad lit plane, darker right return, foundation, siding courses
    const wall = ctx.createLinearGradient(0, eave, 0, base);
    wall.addColorStop(0, mid); wall.addColorStop(0.2, lt); wall.addColorStop(1, mid);
    ctx.fillStyle = wall; ctx.fillRect(x0, eave, x1 - x0, base - eave);
    ctx.fillStyle = sh; ctx.fillRect(x1, eave + 4, 14, base - eave - 4);
    ctx.fillStyle = 'rgba(36,32,62,0.10)';
    for (let y = eave + 12; y < base - 8; y += 9) ctx.fillRect(x0, y, x1 - x0, 1.5);
    ctx.fillStyle = '#8E8A86'; ctx.fillRect(x0 - 2, base - 7, x1 - x0 + 18, 7);
    ctx.fillStyle = 'rgba(36,32,62,0.28)'; ctx.fillRect(x0, eave, x1 - x0 + 14, 10); // eave occlusion
    // roof: upper plane with pitch, far lip, ridge, front fascia
    ctx.fillStyle = rm;
    ctx.beginPath();
    ctx.moveTo(0, eave); ctx.lineTo(W * 0.17, ridge); ctx.lineTo(W * 0.83, ridge); ctx.lineTo(W, eave); ctx.closePath(); ctx.fill();
    const lightPitch = ctx.createLinearGradient(0, ridge, 0, eave);
    lightPitch.addColorStop(0, rl); lightPitch.addColorStop(1, rm);
    ctx.fillStyle = lightPitch;
    ctx.beginPath(); ctx.moveTo(0, eave); ctx.lineTo(W * 0.17, ridge); ctx.lineTo(W * 0.5, ridge); ctx.lineTo(W * 0.42, eave); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    for (let y = ridge + 14; y < eave; y += 14) {
      const f = (y - ridge) / (eave - ridge);
      ctx.fillRect(W * 0.17 * (1 - f), y, W - 2 * W * 0.17 * (1 - f), 2);
    }
    ctx.fillStyle = rd; ctx.fillRect(W * 0.17, ridge - 4, W * 0.66, 6);   // ridge tile
    ctx.fillStyle = rd; ctx.fillRect(0, eave - 2, W, 7);                   // fascia
    // chimney with its own shadow on the roof
    const cx = Math.round(W * 0.7);
    ctx.fillStyle = 'rgba(36,32,62,0.22)'; ctx.fillRect(cx + 12, ridge + 8, 10, 14);
    ctx.fillStyle = '#A44E3D'; ctx.fillRect(cx, ridge - 14, 14, 24);
    ctx.fillStyle = '#7A3A33'; ctx.fillRect(cx - 2, ridge - 17, 18, 4);
    // windows: deep jamb, 3 mullion, pale sill, one-sided reflection
    for (const w of wins) {
      ctx.fillStyle = '#4A3B3A'; ctx.fillRect(w.x - 3, w.y - 3, w.w + 6, w.h + 6);
      const g = ctx.createLinearGradient(0, w.y, 0, w.y + w.h);
      g.addColorStop(0, '#D7FAFA'); g.addColorStop(0.33, '#70B5C9'); g.addColorStop(1, '#345776');
      ctx.fillStyle = g; ctx.fillRect(w.x, w.y, w.w, w.h);
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.beginPath(); ctx.moveTo(w.x + 4, w.y + w.h); ctx.lineTo(w.x + 12, w.y + w.h); ctx.lineTo(w.x + w.w, w.y + 6); ctx.lineTo(w.x + w.w, w.y); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#F6EBD8'; ctx.fillRect(w.x + w.w / 2 - 1.5, w.y, 3, w.h); ctx.fillRect(w.x, w.y + w.h / 2 - 1.5, w.w, 3);
      ctx.fillStyle = '#FFF8EA'; ctx.fillRect(w.x - 5, w.y + w.h + 2, w.w + 10, 4);
    }
    // door: 44×72 on the interaction column, lit reveal, brass handle right, lintel, threshold
    const dx = doorCx - 22, dy = base - 72;
    ctx.fillStyle = '#4A3B3A'; ctx.fillRect(dx - 5, dy - 7, 54, 79);
    ctx.fillStyle = '#FFF0CE'; ctx.fillRect(dx - 5, dy - 2, 5, 74);
    const dg = ctx.createLinearGradient(dx, 0, dx + 44, 0);
    dg.addColorStop(0, '#BC7546'); dg.addColorStop(1, '#754039');
    ctx.fillStyle = dg; ctx.fillRect(dx, dy, 44, 72);
    ctx.fillStyle = 'rgba(0,0,0,0.14)'; ctx.fillRect(dx + 6, dy + 8, 32, 24); ctx.fillRect(dx + 6, dy + 40, 32, 26);
    ctx.fillStyle = '#FFCE58'; ctx.beginPath(); ctx.arc(dx + 36, dy + 40, 3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#DFBD91'; ctx.fillRect(dx - 8, base - 2, 60, 6);
    return { windows: wins.map((w) => ({ x: w.x, y: w.y - H, w: w.w, h: w.h })) };
  },
  emissive(ctx, a) {
    const { wins } = houseLayout(a);
    wins.forEach((w, i) => {
      if (!lit(a, i)) return;
      ctx.fillStyle = '#FFF1AD'; ctx.fillRect(w.x, w.y, w.w, w.h * 0.45);
      ctx.fillStyle = '#FFAF5E'; ctx.fillRect(w.x, w.y + w.h * 0.45, w.w, w.h * 0.55);
      ctx.fillStyle = 'rgba(160,70,50,0.55)'; // one curtain cuts a corner
      ctx.beginPath(); ctx.moveTo(w.x, w.y); ctx.lineTo(w.x + 9, w.y); ctx.lineTo(w.x, w.y + 14); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#F6EBD8'; ctx.fillRect(w.x + w.w / 2 - 1.5, w.y, 3, w.h); ctx.fillRect(w.x, w.y + w.h / 2 - 1.5, w.w, 3);
    });
  },
});
