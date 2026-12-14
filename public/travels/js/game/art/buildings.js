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
//
// ── Building kit (Owner C) ──
// A building is described once as a plan (`plan(a, opts)`): box, baseline,
// wall span, eave, ridge, hip inset, door column, window slots. The same plan
// drives draw(), windows() and emissive(), so the night pools always match
// the glass. Parts, each a function of (ctx, plan, …):
//   wall(ctx, P, MATERIAL, texture)   front wall + 14 A darker right return +
//                                     7 A foundation; texture 'siding' | 'block'
//                                     | 'board' | 'stucco'
//   hipRoof(ctx, P, ROOF, opts)       §4 upper plane with a visible pitch: a warm
//                                     lit left hip, the front slope with courses
//                                     every 14, the slim shaded right return, far
//                                     lip 8, ridge 6, fascia 7, 10 A eave occlusion
//   gableDormer(ctx, P, x, w, ROOF, WALL)  a front gable breaking the eave
//   chimney(ctx, P, x, …)             with its own shadow on the roof
//   drawWindow(ctx, w)                  27×34, deep jamb, 3 mullion, pale sill,
//                                     sky in the upper third, a view through
//   litWindow(ctx, w, seed)           night: upper #FFF1AD, lower #FFAF5E, one
//                                     curtain cutting a corner
//   door(ctx, P, opts)                44×72 on the interaction column. Usable
//                                     (P.usable = b.door || b.action): 5 A warm lit
//                                     reveal, 7 A sill, two worn treads, #309188 mat.
//                                     Decorative: shut, fixed transom, planter, no
//                                     mat. P.stack / P.sill place it in the footprint
// To add a style: pick materials (WALL_MATS / ROOF_MATS or new triples), call
// plan() with the storeys and roof you want, then the parts in order (wall →
// windows → door → roof → roof furniture). Register windows() from the same plan.
// ═══════════════════════════════════════════════

import { registerBuildingStyle, registerLandmark, tileHash } from './core.js';
import { rng, mix, rgba, edgeOf, rimFill, formGrad, cylGrad, INK, OCC } from './plants.js';
import { rr, MAT } from './props.js';

// ── materials (lit / middle / shade) ──
export const ROOF_MATS = {
  terracotta: ['#FB9271', '#CB5044', '#893749'],
  slate: ['#8FB3D9', '#4F79A6', '#2F4D73'],
  moss: ['#9FC48A', '#5E8C59', '#3A5E44'],
  plum: ['#C9A3D6', '#8A63A0', '#5A3F70'],
  copper: ['#9EDCC0', '#4E9A80', '#2E6A5A'],
  garnet: ['#D9737C', '#9A2A3A', '#5E1A2C'],
  teal: ['#7FD6CC', '#2E9C94', '#1D625E'],
  graphite: ['#A9B4C2', '#67748A', '#3D4658'],
};
export const WALL_MATS = {
  cream: ['#FFF0CE', '#EDD7B0', '#A47F70'],
  pearl: ['#F7E7D9', '#D9C2AE', '#9E8578'],
  mist: ['#E9F0F2', '#C4D0D4', '#8E9CA3'],
  sand: ['#FCE6C8', '#E1C29A', '#A88566'],
  limestone: ['#FFF0CE', '#DFBD91', '#A47F70'],
  sandstone: ['#F2E2BE', '#D4BC8E', '#9C8466'],
  redwood: ['#D9906A', '#9D5E45', '#5C3138'],
  clinic: ['#F4FAF6', '#D6E6DE', '#93A9A2'],
  granite: ['#D9DCD6', '#A9ADAE', '#6C747C'],
};

// ── plan ──
export function plan(a, { extraTop = 0, wallH = null, roofH = null, inset = null, doorW = 44, doorH = 72 } = {}) {
  const W = a.w * 64, H = a.h * 64 + extraTop;
  const base = H - 4;
  const rows = a.h;
  const wh = wallH ?? (rows >= 3 ? 104 : rows === 2 ? 70 : 42);
  const eave = base - wh;
  const rh = roofH ?? Math.min(59, Math.max(18, eave - extraTop - 12));
  const ridge = eave - rh;
  const x0 = 7, x1 = W - 20;              // front wall; return x1 … x1 + 14
  const doorCx = Math.floor(a.w / 2) * 64 + 32;
  const dH = rows >= 3 ? doorH : rows === 2 ? Math.min(doorH, 60) : 34;
  const dW = rows >= 3 ? doorW : rows === 2 ? Math.min(doorW, 40) : 26;
  // the step stack under the door (sill 7 + treads) lives inside the footprint
  const stack = rows >= 3 ? 26 : rows === 2 ? 13 : 8;
  const usable = !a.b || !!(a.b.door || a.b.action);
  return { W, H, base, eave, ridge, x0, x1, doorCx, doorW: dW, doorH: dH, stack, sill: H - stack, usable, inset: inset ?? Math.min(33, W * 0.17), extraTop, wins: [] };
}

/** Window slots on one storey, skipping the door column. */
export function windowRow(P, y, { w = 27, h = 34, gap = 64, skipDoor = true, margin = 18 } = {}) {
  const out = [];
  const span = P.x1 - P.x0 - margin * 2;
  const n = Math.max(1, Math.floor(span / gap) + 1);
  for (let i = 0; i < n; i++) {
    const cx = P.x0 + margin + (n === 1 ? span / 2 : (i * span) / (n - 1));
    if (skipDoor && Math.abs(cx - P.doorCx) < P.doorW / 2 + w / 2 + 8) continue;
    out.push({ x: Math.round(cx - w / 2), y: Math.round(y), w, h });
  }
  return out;
}

// ── wall ──
export function wall(ctx, P, [lt, md, sh], texture = 'siding', seed = 1) {
  const { x0, x1, eave, base } = P;
  const r = rng(seed);
  // right return: a slim darker plane
  ctx.fillStyle = formGrad(ctx, x1, eave, x1 + 14, base, [mix(sh, md, 0.35), sh, mix(sh, INK, 0.2)]);
  ctx.fillRect(x1, eave + 2, 14, base - eave - 2);
  // front plane: broad, lit from the upper left, cooler towards the foot
  const g = ctx.createLinearGradient(x0, eave, x1 * 0.7, base);
  g.addColorStop(0, lt); g.addColorStop(0.54, md); g.addColorStop(1, mix(md, sh, 0.35));
  ctx.fillStyle = g; ctx.fillRect(x0, eave, x1 - x0, base - eave);
  // warm bounce along the lower left edge
  ctx.fillStyle = 'rgba(255,211,155,0.12)'; ctx.fillRect(x0, base - 22, 30, 22);
  ctx.save(); ctx.beginPath(); ctx.rect(x0, eave, x1 - x0 + 14, base - eave); ctx.clip();
  if (texture === 'siding') { // clapboard courses: shadow line under a lit lip
    for (let y = eave + 14; y < base - 8; y += 9) {
      ctx.fillStyle = rgba(sh, 0.28); ctx.fillRect(x0, y, x1 - x0 + 14, 1.5);
      ctx.fillStyle = rgba(lt, 0.45); ctx.fillRect(x0, y + 1.5, x1 - x0, 1);
    }
    // corner boards
    ctx.fillStyle = rgba(lt, 0.8); ctx.fillRect(x0, eave, 5, base - eave);
    ctx.fillStyle = rgba(sh, 0.6); ctx.fillRect(x1 - 4, eave, 4, base - eave);
  } else if (texture === 'block') { // limestone / sandstone courses, chamfered, a few pits
    let row = 0;
    for (let y = base - 7; y > eave + 6; y -= 15, row++) {
      ctx.fillStyle = rgba(sh, 0.32); ctx.fillRect(x0, y - 1.5, x1 - x0 + 14, 1.5);
      ctx.fillStyle = rgba(lt, 0.5); ctx.fillRect(x0, y - 15 + 1.5, x1 - x0, 1.2);
      for (let x = x0 + (row % 2 ? 12 : 26); x < x1; x += 22 + r() * 16) { ctx.fillStyle = rgba(sh, 0.28); ctx.fillRect(x, y - 15, 1.5, 15); }
      if (r() < 0.5) { ctx.fillStyle = rgba(sh, 0.3); ctx.fillRect(x0 + r() * (x1 - x0 - 6), y - 9, 3, 2); }
    }
  } else if (texture === 'board') { // vertical boards and battens (shack)
    for (let x = x0 + 9; x < x1; x += 10 + r() * 2) {
      ctx.fillStyle = rgba(sh, 0.45); ctx.fillRect(x, eave, 1.5, base - eave);
      ctx.fillStyle = rgba(lt, 0.3); ctx.fillRect(x + 1.5, eave, 1, base - eave);
    }
    // damp at the foot
    const dg = ctx.createLinearGradient(0, base - 26, 0, base);
    dg.addColorStop(0, rgba(sh, 0)); dg.addColorStop(1, rgba(sh, 0.45));
    ctx.fillStyle = dg; ctx.fillRect(x0, base - 26, x1 - x0 + 14, 26);
  } else { // stucco: two quiet patches only
    ctx.fillStyle = rgba(sh, 0.06);
    ctx.beginPath(); ctx.ellipse(x0 + (x1 - x0) * 0.7, eave + 30, 30, 12, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  // foundation 7 A, chipped
  ctx.fillStyle = formGrad(ctx, x0, base - 7, x1, base, ['#B9B4AC', '#958F88', '#6C6872']);
  ctx.fillRect(x0 - 2, base - 7, x1 - x0 + 16, 7);
  ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(x0 - 2, base - 7, x1 - x0 + 16, 1.5);
  ctx.fillStyle = 'rgba(60,56,70,0.35)'; ctx.fillRect(x0 + 40 + r() * 60, base - 6, 4, 2.5);
  // eave occlusion 10 A
  const oc = ctx.createLinearGradient(0, eave, 0, eave + 10);
  oc.addColorStop(0, rgba(OCC, 0.4)); oc.addColorStop(1, rgba(OCC, 0));
  ctx.fillStyle = oc; ctx.fillRect(x0, eave, x1 - x0 + 14, 10);
}

// ── roof ──
function courseScallops(ctx, xa, xb, y, col, r) {
  ctx.fillStyle = col;
  for (let x = xa + r() * 6; x < xb - 6; x += 12 + r() * 10) {
    if (r() < 0.45) continue; // intermittent
    ctx.beginPath(); ctx.ellipse(x + 6, y, 6, 2.6, 0, 0, Math.PI); ctx.fill();
  }
}
export function hipRoof(ctx, P, [rl, rm, rd], { seed = 1, courses = 14, x0 = 0, x1 = null } = {}) {
  const r = rng(seed * 3 + 1);
  const L = x0, R = x1 ?? P.W, { eave, ridge } = P;
  const ins = P.inset;
  const rIn = R - ins, lIn = L + ins;
  const frontL = L + ins * 0.42, frontR = R - ins * 0.52; // where the hips meet the eave line
  // far lip (the back slope just showing over the ridge), sky-filled
  ctx.fillStyle = mix(rm, '#CBE9FF', 0.18);
  rr(ctx, lIn + 2, ridge - 8, rIn - lIn - 4, 10, 3); ctx.fill();
  // left hip: the warm, exposed pitch
  ctx.fillStyle = formGrad(ctx, L, ridge, frontL, eave, [mix(rl, '#FFD39B', 0.25), rl, rm]);
  ctx.beginPath(); ctx.moveTo(L, eave); ctx.lineTo(lIn, ridge); ctx.lineTo(frontL + 6, eave); ctx.closePath(); ctx.fill();
  // front slope: sky at the top, middle, a touch cooler at the eave
  const fg = ctx.createLinearGradient(0, ridge, 0, eave);
  fg.addColorStop(0, mix(rl, '#CBE9FF', 0.12)); fg.addColorStop(0.54, mix(rl, rm, 0.55)); fg.addColorStop(1, rm);
  ctx.fillStyle = fg;
  ctx.beginPath(); ctx.moveTo(lIn, ridge); ctx.lineTo(rIn, ridge); ctx.lineTo(frontR, eave); ctx.lineTo(frontL, eave); ctx.closePath(); ctx.fill();
  // right return: the slim shaded hip
  ctx.fillStyle = formGrad(ctx, rIn, ridge, R, eave, [rm, rd, mix(rd, INK, 0.2)]);
  ctx.beginPath(); ctx.moveTo(rIn, ridge); ctx.lineTo(R, eave); ctx.lineTo(frontR - 2, eave); ctx.closePath(); ctx.fill();
  // tile courses every 14 with intermittent shallow scallops (front slope + hips)
  ctx.save();
  ctx.beginPath(); ctx.moveTo(L, eave); ctx.lineTo(lIn, ridge); ctx.lineTo(rIn, ridge); ctx.lineTo(R, eave); ctx.closePath(); ctx.clip();
  for (let y = ridge + courses; y < eave + courses; y += courses) {
    // each course is a row of tiles: lit at its top lip, shaded where the next row overlaps
    const cg = ctx.createLinearGradient(0, y - courses, 0, y);
    cg.addColorStop(0, rgba(rl, 0.22)); cg.addColorStop(0.55, rgba(rl, 0)); cg.addColorStop(1, rgba(rd, 0.3));
    ctx.fillStyle = cg; ctx.fillRect(L, y - courses, R - L, courses);
    ctx.fillStyle = rgba(rd, 0.55); ctx.fillRect(L, y - 1, R - L, 1.6);
    // staggered joints
    ctx.fillStyle = rgba(rd, 0.3);
    const off = ((y / courses) % 2) * 9;
    for (let x = L + off + r() * 3; x < R; x += 18) ctx.fillRect(x, y - courses + 2, 1.3, courses - 3);
    courseScallops(ctx, L, R, y - 1, rgba(rd, 0.22), r);
  }
  // hip seams (recessed 1.5)
  ctx.strokeStyle = rgba(rd, 0.7); ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(lIn, ridge); ctx.lineTo(frontL, eave); ctx.moveTo(rIn, ridge); ctx.lineTo(frontR, eave); ctx.stroke();
  ctx.restore();
  // ridge tile 6
  ctx.fillStyle = formGrad(ctx, 0, ridge - 4, 0, ridge + 3, [rl, rm, rd]);
  rr(ctx, lIn - 2, ridge - 4, rIn - lIn + 4, 6, 3); ctx.fill();
  // fascia 7 along the eave, with its own lit top edge
  ctx.fillStyle = formGrad(ctx, L, eave - 2, R, eave + 5, [rm, rd, mix(rd, INK, 0.25)]);
  ctx.fillRect(L, eave - 2, R - L, 7);
  ctx.fillStyle = rgba(rl, 0.55); ctx.fillRect(L, eave - 2, R - L, 1.2);
}

export function chimney(ctx, P, cx, { w = 14, h = 30, brick = ['#D97A5E', '#A44E3D', '#6E3430'] } = {}) {
  const top = P.ridge - 16;
  // its own shadow on the roof, along the sun vector (lower right)
  ctx.fillStyle = rgba('#213858', 0.25);
  ctx.beginPath(); ctx.moveTo(cx + w, top + 6); ctx.lineTo(cx + w + 12, top + 14); ctx.lineTo(cx + w + 12, top + h + 6); ctx.lineTo(cx + w, top + h); ctx.closePath(); ctx.fill();
  ctx.fillStyle = cylGrad(ctx, cx, cx + w, brick); ctx.fillRect(cx, top, w, h);
  ctx.fillStyle = rgba(brick[2], 0.5); for (let y = top + 5; y < top + h; y += 5) ctx.fillRect(cx, y, w, 1);
  ctx.fillStyle = brick[2]; ctx.fillRect(cx - 2, top - 4, w + 4, 4.5);
  ctx.fillStyle = brick[0]; ctx.fillRect(cx - 2, top - 4, w + 4, 1.2);
}

export function gableDormer(ctx, P, cx, hw, [rl, rm, rd], [wl, wm, ws], { vent = true } = {}) {
  const top = P.ridge + 6, foot = P.eave + 1;
  // pediment wall (front face of the gable), lit from the left
  ctx.fillStyle = formGrad(ctx, cx - hw, top, cx + hw, foot, [wl, wm, ws]);
  ctx.beginPath(); ctx.moveTo(cx - hw + 6, foot); ctx.lineTo(cx, top + 8); ctx.lineTo(cx + hw - 6, foot); ctx.closePath(); ctx.fill();
  // siding lines inside the pediment
  ctx.save(); ctx.clip();
  for (let y = top + 18; y < foot; y += 7) { ctx.fillStyle = rgba(ws, 0.3); ctx.fillRect(cx - hw, y, hw * 2, 1.2); }
  ctx.restore();
  if (vent) { // round attic window
    const vy = (top + foot) / 2 + 6;
    ctx.fillStyle = '#4A3B3A'; ctx.beginPath(); ctx.arc(cx, vy, 7.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = formGrad(ctx, cx, vy - 6, cx, vy + 6, MAT.glass, 0.34); ctx.beginPath(); ctx.arc(cx, vy, 5.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#F6EBD8'; ctx.fillRect(cx - 0.8, vy - 5.5, 1.6, 11); ctx.fillRect(cx - 5.5, vy - 0.8, 11, 1.6);
  }
  // the gable's two roof planes: lit left rake, shaded right rake (bargeboards)
  ctx.lineCap = 'round';
  ctx.strokeStyle = mix(rl, '#FFF0CE', 0.25); ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(cx - hw, foot + 2); ctx.lineTo(cx, top); ctx.stroke();
  ctx.strokeStyle = rd; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(cx, top); ctx.lineTo(cx + hw, foot + 2); ctx.stroke();
  ctx.strokeStyle = rgba(INK, 0.25); ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(cx - hw + 5, foot + 4); ctx.lineTo(cx, top + 6); ctx.lineTo(cx + hw - 5, foot + 4); ctx.stroke();
}

// ── windows ──
export function drawWindow(ctx, w, { frame = '#F6EBD8', jamb = '#4A3B3A', arch = false } = {}) {
  const path = (c, g = 0) => {
    if (arch) { c.beginPath(); c.moveTo(w.x - g, w.y + w.h + g); c.lineTo(w.x - g, w.y + w.w / 2); c.quadraticCurveTo(w.x - g, w.y - g - w.w * 0.15, w.x + w.w / 2, w.y - g - w.w * 0.3); c.quadraticCurveTo(w.x + w.w + g, w.y - g - w.w * 0.15, w.x + w.w + g, w.y + w.w / 2); c.lineTo(w.x + w.w + g, w.y + w.h + g); c.closePath(); }
    else rr(c, w.x - g, w.y - g, w.w + g * 2, w.h + g * 2, 1.5);
  };
  // trim, deep jamb (shade on the upper/left inside), glass with sky in the upper third
  path(ctx, 4); ctx.fillStyle = frame; ctx.fill();
  path(ctx, 1.5); ctx.fillStyle = jamb; ctx.fill();
  ctx.save(); path(ctx); ctx.clip();
  ctx.fillStyle = formGrad(ctx, 0, w.y, 0, w.y + w.h, MAT.glass, 0.34);
  ctx.fillRect(w.x - 2, w.y - w.w, w.w + 4, w.h + w.w);
  // a view through: a dim interior and the far window frame
  ctx.fillStyle = 'rgba(52,87,118,0.35)'; ctx.fillRect(w.x, w.y + w.h * 0.55, w.w, w.h * 0.45);
  ctx.fillStyle = rgba(OCC, 0.4); ctx.fillRect(w.x, w.y - w.w, 3, w.h + w.w); ctx.fillRect(w.x, w.y - w.w, w.w, 3 + w.w * (arch ? 1 : 0));
  ctx.restore();
  // 3 A mullion and transom
  ctx.fillStyle = frame;
  ctx.fillRect(w.x + w.w / 2 - 1.5, w.y - (arch ? w.w * 0.25 : 0), 3, w.h + (arch ? w.w * 0.25 : 0));
  ctx.fillRect(w.x, w.y + w.h * 0.45 - 1.5, w.w, 3);
  // projecting pale sill with its shadow
  ctx.fillStyle = '#FFF8EA'; rr(ctx, w.x - 6, w.y + w.h + 3, w.w + 12, 4, 1); ctx.fill();
  ctx.fillStyle = rgba(OCC, 0.28); ctx.fillRect(w.x - 5, w.y + w.h + 7, w.w + 10, 3);
}

export function litWindow(ctx, w, seed, { arch = false } = {}) {
  const r = rng(seed);
  const panes = [[w.x, w.y, w.w / 2 - 1.5, w.h * 0.45 - 1.5], [w.x + w.w / 2 + 1.5, w.y, w.w / 2 - 1.5, w.h * 0.45 - 1.5],
    [w.x, w.y + w.h * 0.45 + 1.5, w.w / 2 - 1.5, w.h * 0.55 - 1.5], [w.x + w.w / 2 + 1.5, w.y + w.h * 0.45 + 1.5, w.w / 2 - 1.5, w.h * 0.55 - 1.5]];
  if (arch) { panes[0][1] -= w.w * 0.25; panes[0][3] += w.w * 0.25; panes[1][1] -= w.w * 0.25; panes[1][3] += w.w * 0.25; }
  panes.forEach(([x, y, pw, ph], i) => { ctx.fillStyle = i < 2 ? '#FFF1AD' : '#FFAF5E'; ctx.fillRect(x, y, pw, ph); });
  // one curtain cutting a corner (darker warm, painted as less light)
  const left = r() < 0.5;
  ctx.fillStyle = 'rgb(120,54,24)';
  ctx.beginPath();
  if (left) { ctx.moveTo(w.x, w.y); ctx.lineTo(w.x + 10, w.y); ctx.quadraticCurveTo(w.x + 4, w.y + 12, w.x, w.y + w.h * 0.7); }
  else { ctx.moveTo(w.x + w.w, w.y); ctx.lineTo(w.x + w.w - 10, w.y); ctx.quadraticCurveTo(w.x + w.w - 4, w.y + 12, w.x + w.w, w.y + w.h * 0.7); }
  ctx.closePath(); ctx.fill();
}

/** Seeded 55 % of windows lit, in groups, at least one per frontage. */
export function litSet(b, wins, salt = 901) {
  const lit = wins.map((_, i) => tileHash((b?.x || 0) * 31 + Math.floor(i / 2), b?.y || 0, salt) < 0.55);
  if (wins.length && !lit.some(Boolean)) lit[Math.floor(tileHash(b?.x || 0, b?.y || 0, salt + 1) * wins.length)] = true;
  return lit;
}

// ── door ──
// Usable vs decorative (§4, mid-pass C2): a building you can enter or press A
// on (b.door or b.action) gets the working door: a 5 A warm lit reveal, a 7 A
// sill, two distinct worn treads inside the footprint and a #309188 mat on
// the interaction column. Every other door stays shut: muted reveal, a fixed
// glass transom, no mat, one plain tread.
const STEP = ['#F6E9CF', '#DCC6A2', '#9E8770'];
function tread(ctx, cx, w, yTop, depth, riser, seed, worn = true) {
  const x = cx - w / 2;
  // riser (faces the viewer, in shade) with a slim darker right return
  ctx.fillStyle = formGrad(ctx, x, yTop + depth, x + w, yTop + depth + riser, [mix(STEP[2], STEP[1], 0.45), STEP[2], mix(STEP[2], INK, 0.3)]);
  rr(ctx, x, yTop + depth - 0.5, w, riser + 0.5, 1); ctx.fill();
  ctx.fillStyle = mix(STEP[2], INK, 0.35); ctx.fillRect(x + w - 2, yTop + 1, 2, depth + riser - 1);
  // top plane, lit from the left, a bright nose
  ctx.fillStyle = formGrad(ctx, x, yTop, x + w, yTop + depth, [STEP[0], STEP[1], mix(STEP[1], STEP[2], 0.4)]);
  rr(ctx, x, yTop, w - 2, depth, 1); ctx.fill();
  ctx.fillStyle = 'rgba(255,250,238,0.75)'; ctx.fillRect(x + 1, yTop + depth - 1.2, w - 4, 1.2);
  if (worn) { // a dished, paler hollow where feet land (left of centre), its back lip darker
    const r = rng(seed);
    const wx = cx - 4 - r() * 4, ww = w * 0.2;
    ctx.fillStyle = 'rgba(255,248,232,0.55)'; ctx.beginPath(); ctx.ellipse(wx, yTop + depth * 0.58, ww, depth * 0.3, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(120,100,82,0.35)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.ellipse(wx, yTop + depth * 0.58, ww, depth * 0.3, 0, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
    ctx.fillStyle = mix(STEP[2], INK, 0.2); ctx.beginPath(); ctx.moveTo(x + w - 9, yTop + depth); ctx.lineTo(x + w - 5, yTop + depth); ctx.lineTo(x + w - 6.5, yTop + depth + 2.2); ctx.closePath(); ctx.fill(); // a chipped nose
  }
}

export function door(ctx, P, { color = ['#C9824E', '#9A5A36', '#5E3030'], glass = false, decorative = null, plain = false } = {}) {
  const deco = decorative ?? !P.usable;
  const dw = P.doorW, dh = P.doorH, dx = P.doorCx - dw / 2, cx = P.doorCx;
  const H = P.H, stack = P.stack ?? 13;
  const sill = P.sill ?? H - stack;
  const dy = sill - dh;
  // treads from the ground up, then the 7 A sill (3 top + 4 face) under the leaf
  const seed = Math.round(cx * 13 + H);
  if (stack >= 20) {
    tread(ctx, cx, dw + 26, H - 9, 5, 4, seed, !deco);
    ctx.fillStyle = rgba(OCC, 0.38); ctx.fillRect(cx - (dw + 14) / 2, H - 9, dw + 14, 1.6); // the upper nose's shade on the lower tread
    tread(ctx, cx, dw + 16, H - 19, 6, 4, seed + 1, !deco);
  } else if (stack >= 12) tread(ctx, cx, dw + 18, H - 8, 4, 4, seed, !deco);
  ctx.fillStyle = rgba(OCC, 0.38); ctx.fillRect(cx - (dw + 8) / 2, sill + 7, dw + 8, 1.6);
  ctx.fillStyle = formGrad(ctx, dx - 5, sill + 3, dx + dw + 5, sill + 7, [mix(STEP[1], STEP[2], 0.3), STEP[2], mix(STEP[2], INK, 0.3)]);
  rr(ctx, dx - 5, sill + 3, dw + 10, 4, 0.8); ctx.fill();
  ctx.fillStyle = formGrad(ctx, dx - 5, sill, dx + dw + 5, sill + 3, STEP); rr(ctx, dx - 5, sill, dw + 10, 3.4, 0.8); ctx.fill();
  // the mat on the interaction column: on the upper tread (or the sill of a small door)
  if (!deco) {
    const my = stack >= 20 ? H - 18.2 : stack >= 12 ? H - 7.4 : sill + 0.4;
    const md = stack >= 20 ? 4.6 : stack >= 12 ? 3 : 2.6, mw = Math.min(32, dw - 6);
    ctx.fillStyle = '#1F6B66'; rr(ctx, cx - mw / 2, my + 0.8, mw, md, 0.8); ctx.fill();
    ctx.fillStyle = '#309188'; rr(ctx, cx - mw / 2, my, mw, md, 0.8); ctx.fill();
    ctx.strokeStyle = 'rgba(255,240,206,0.8)'; ctx.lineWidth = 0.8; rr(ctx, cx - mw / 2 + 1.6, my + 0.9, mw - 3.2, md - 1.8, 0.4); ctx.stroke();
  }
  // surround and lintel (a plain door keeps only a dark metal frame)
  if (plain) { ctx.fillStyle = '#2A3446'; ctx.fillRect(dx - 3, dy - 3, dw + 6, dh + 3); }
  else {
    ctx.fillStyle = '#F6EBD8'; rr(ctx, dx - 6, dy - 9, dw + 12, dh + 9, 1.5); ctx.fill();
    ctx.fillStyle = formGrad(ctx, dx - 8, dy - 12, dx + dw + 8, dy - 5, ['#FFF8EA', '#E9DCC4', '#B8A88E']);
    rr(ctx, dx - 9, dy - 13, dw + 18, 6, 1.5); ctx.fill();
    ctx.fillStyle = rgba(OCC, 0.3); ctx.fillRect(dx - 7, dy - 7, dw + 14, 2);
  }
  // opening: the 5 A reveal on the left (warm and lit on a usable door), dark jamb right, soffit shade
  ctx.fillStyle = '#3A2C30'; ctx.fillRect(dx - 1, dy - 1, dw + 2, dh + 1);
  ctx.fillStyle = deco ? '#CDBB9E' : formGrad(ctx, dx - 1, dy, dx + 4, dy + dh, ['#FFE3B0', '#F6C98C', '#D9A46E']);
  ctx.fillRect(dx - 1, dy, 5, dh);
  ctx.fillStyle = rgba(OCC, 0.45); ctx.fillRect(dx + 4, dy, dw - 4, 3);
  // leaf (a decorative door gives its top to a fixed transom)
  const lx = dx + 4, lw = dw - 5;
  const ty = deco ? 12 : 0;
  if (deco) {
    ctx.fillStyle = '#F6EBD8'; ctx.fillRect(lx, dy + 1, lw, ty);
    ctx.fillStyle = formGrad(ctx, 0, dy + 2.5, 0, dy + ty - 1.5, MAT.glass, 0.34); ctx.fillRect(lx + 2, dy + 2.5, lw - 4, ty - 4);
    ctx.fillStyle = '#F6EBD8'; ctx.fillRect(lx + lw / 2 - 1, dy + 2.5, 2, ty - 4);
  }
  ctx.fillStyle = formGrad(ctx, lx, dy + ty, lx + lw, dy + dh, color); ctx.fillRect(lx, dy + 1 + ty, lw, dh - 1 - ty);
  // panels (recessed: shade top/left, light bottom/right)
  const py = dy + ty, ph = dh - ty;
  const pan = glass ? [[lx + 6, py + 7, lw - 12, 22]] : [[lx + 5, py + 7, lw / 2 - 7, ph * 0.33], [lx + lw / 2 + 2, py + 7, lw / 2 - 7, ph * 0.33], [lx + 5, py + 13 + ph * 0.33, lw / 2 - 7, ph * 0.67 - 21], [lx + lw / 2 + 2, py + 13 + ph * 0.33, lw / 2 - 7, ph * 0.67 - 21]];
  for (const [x, y, w, h] of pan) {
    if (glass) { ctx.fillStyle = formGrad(ctx, 0, y, 0, y + h, MAT.glass, 0.34); ctx.fillRect(x, y, w, h); continue; }
    ctx.fillStyle = rgba(color[2], 0.5); ctx.fillRect(x, y, w, h);
    ctx.fillStyle = rgba(color[0], 0.35); ctx.fillRect(x + 1.5, y + 1.5, w - 1.5, h - 1.5);
    ctx.fillStyle = color[1]; ctx.fillRect(x + 2.5, y + 2.5, w - 4, h - 4);
  }
  // brass handle on the right; a usable door is polished pale where hands go
  ctx.fillStyle = MAT.brass[2]; ctx.beginPath(); ctx.arc(lx + lw - 6, dy + dh * 0.55 + 0.8, 2.6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = MAT.brass[1]; ctx.beginPath(); ctx.arc(lx + lw - 6.4, dy + dh * 0.55, 2.4, 0, Math.PI * 2); ctx.fill();
  if (!deco) { ctx.fillStyle = rgba(color[0], 0.3); ctx.fillRect(lx + lw - 12, dy + dh * 0.5, 8, 6); }
  else if (!plain) { // a planter keeps a shut door company
    const px = dx + dw + 4;
    ctx.fillStyle = formGrad(ctx, px, sill - 12, px + 12, sill, ['#F7A77E', '#D0663F', '#8E3B36']); rr(ctx, px, sill - 11, 12, 11, 1.5); ctx.fill();
    ctx.fillStyle = '#4FA956'; for (let k = 0; k < 5; k++) { ctx.beginPath(); ctx.ellipse(px + 2 + k * 2, sill - 13 - (k % 2) * 3, 3, 2.2, k, 0, Math.PI * 2); ctx.fill(); }
  }
  return { x: dx, y: dy, w: dw, h: dh };
}

// ═══ STYLE 'na': the North American house (Youssef's home is variant 0) ═══
const NA = [
  { wall: WALL_MATS.cream, roof: ROOF_MATS.terracotta, door: ['#5E9A8A', '#2F6E66', '#1D4A48'], dormer: true },   // home
  { wall: WALL_MATS.mist, roof: ROOF_MATS.slate, door: ['#C9824E', '#9A5A36', '#5E3030'], dormer: false },        // lab
  { wall: WALL_MATS.pearl, roof: ROOF_MATS.moss, door: ['#D97A5E', '#A44E3D', '#6E3430'], dormer: false },
  { wall: WALL_MATS.sand, roof: ROOF_MATS.plum, door: ['#5E7FB0', '#3D5A88', '#26385A'], dormer: false },         // terminal
];
function naPlan(a) {
  const P = plan(a);
  P.wins = windowRow(P, P.eave + Math.round((P.base - P.eave) * 0.2), { gap: 70 });
  return P;
}
const NA_OTTAWA = registerBuildingStyle('na', {
  windows(a) { const P = naPlan(a); return P.wins.map((w) => ({ x: w.x, y: w.y - P.H, w: w.w, h: w.h })); },
  draw(ctx, a) {
    const P = naPlan(a);
    const S = NA[(a.variant || 0) % NA.length];
    const seed = (a.b?.x || 1) * 7 + (a.b?.y || 1);
    wall(ctx, P, S.wall, 'siding', seed);
    for (const w of P.wins) drawWindow(ctx, w);
    door(ctx, P, { color: S.door });
    hipRoof(ctx, P, S.roof, { seed });
    if (S.dormer) {
      gableDormer(ctx, P, P.doorCx, 34, S.roof, S.wall);
      chimney(ctx, P, Math.round(P.W * 0.72), {});
      // a flower box under the left window: the home is lived in
      const w = P.wins[0];
      if (w) {
        ctx.fillStyle = formGrad(ctx, w.x - 4, w.y + w.h + 7, w.x + w.w + 4, w.y + w.h + 14, MAT.timber); ctx.fillRect(w.x - 4, w.y + w.h + 7, w.w + 8, 7);
        const r = rng(seed);
        for (let i = 0; i < 9; i++) { ctx.fillStyle = i % 3 === 0 ? '#E4434E' : i % 3 === 1 ? '#54B857' : '#2F8A55'; ctx.beginPath(); ctx.arc(w.x - 2 + i * 3.8, w.y + w.h + 6 - r() * 4, 2.6, 0, Math.PI * 2); ctx.fill(); }
      }
    } else {
      chimney(ctx, P, Math.round(P.W * 0.24), { brick: ['#B9B4AC', '#8E8A86', '#5E5A62'] });
    }
    return { windows: P.wins.map((w) => ({ x: w.x, y: w.y - P.H, w: w.w, h: w.h })) };
  },
  emissive(ctx, a) {
    const P = naPlan(a);
    const lit = litSet(a.b, P.wins);
    P.wins.forEach((w, i) => { if (lit[i]) litWindow(ctx, w, i + (a.b?.x || 0)); });
    if ((a.variant || 0) % NA.length === 0) { // the attic window at home is lit too: someone is up
      const vy = (P.ridge + 6 + P.eave + 1) / 2 + 6;
      ctx.fillStyle = '#FFD98A'; ctx.beginPath(); ctx.arc(P.doorCx, vy, 5, 0, Math.PI * 2); ctx.fill();
    }
  },
});

// ═══ STYLE 'campus': uOttawa Graph Lab — limestone hall, garnet roof, chalkboard tower ═══
function campusPlan(a) {
  const P = plan(a, { roofH: 46 });
  P.wins = windowRow(P, P.eave + 18, { w: 22, h: 34, gap: 34, margin: 14 });
  P.tower = { cx: P.W / 2 - 7, w: 66 };
  P.board = { x: P.tower.cx - 22, y: P.ridge - 10, w: 44, h: 30 };
  return P;
}
registerBuildingStyle('campus', {
  windows(a) {
    const P = campusPlan(a);
    return [...P.wins, P.board].map((w) => ({ x: w.x, y: w.y - P.H, w: w.w, h: w.h }));
  },
  draw(ctx, a) {
    const P = campusPlan(a);
    const garnet = ROOF_MATS.garnet;
    wall(ctx, P, WALL_MATS.limestone, 'block', 41);
    for (const w of P.wins) drawWindow(ctx, w, { arch: true, frame: '#EFE2C6', jamb: '#5A4A44' });
    // garnet banners between the windows
    for (const bx of [P.x0 + 6, P.x1 - 14]) {
      ctx.fillStyle = formGrad(ctx, bx, P.eave + 14, bx + 9, P.eave + 50, garnet); ctx.fillRect(bx, P.eave + 14, 9, 34);
      ctx.fillStyle = '#D6D2CC'; ctx.fillRect(bx, P.eave + 24, 9, 3);
      ctx.fillStyle = garnet[1]; ctx.beginPath(); ctx.moveTo(bx, P.eave + 48); ctx.lineTo(bx + 4.5, P.eave + 44); ctx.lineTo(bx + 9, P.eave + 48); ctx.fill();
    }
    // arched entrance
    const d = door(ctx, P, { color: ['#8A3A3A', '#5E1F28', '#3A121C'] });
    ctx.fillStyle = '#EFE2C6';
    ctx.beginPath(); ctx.moveTo(d.x - 6, d.y - 7); ctx.quadraticCurveTo(P.doorCx, d.y - 30, d.x + d.w + 6, d.y - 7); ctx.lineTo(d.x + d.w + 6, d.y - 3); ctx.quadraticCurveTo(P.doorCx, d.y - 24, d.x - 6, d.y - 3); ctx.fill();
    hipRoof(ctx, P, garnet, { seed: 43 });
    // the tower: a limestone block rising through the roof, its own hip cap
    const { cx, w } = P.tower;
    const tx = cx - w / 2, ttop = 6, tbot = P.eave - 2;
    ctx.fillStyle = WALL_MATS.limestone[2]; ctx.fillRect(tx + w, ttop + 14, 7, tbot - ttop - 14);
    ctx.fillStyle = formGrad(ctx, tx, ttop, tx + w, tbot, WALL_MATS.limestone); ctx.fillRect(tx, ttop + 10, w, tbot - ttop - 10);
    for (let y = ttop + 24; y < tbot; y += 14) { ctx.fillStyle = rgba(WALL_MATS.limestone[2], 0.3); ctx.fillRect(tx, y, w + 7, 1.5); }
    // tower cap: shallow garnet pyramid
    ctx.fillStyle = garnet[0]; ctx.beginPath(); ctx.moveTo(tx - 4, ttop + 12); ctx.lineTo(cx - 6, ttop - 4); ctx.lineTo(cx, ttop + 12); ctx.closePath(); ctx.fill();
    ctx.fillStyle = garnet[1]; ctx.beginPath(); ctx.moveTo(cx - 6, ttop - 4); ctx.lineTo(cx + 8, ttop - 4); ctx.lineTo(tx + w + 4, ttop + 12); ctx.lineTo(cx, ttop + 12); ctx.closePath(); ctx.fill();
    ctx.fillStyle = garnet[2]; ctx.beginPath(); ctx.moveTo(cx + 8, ttop - 4); ctx.lineTo(tx + w + 11, ttop + 16); ctx.lineTo(tx + w + 4, ttop + 12); ctx.closePath(); ctx.fill();
    ctx.fillStyle = garnet[2]; ctx.fillRect(tx - 4, ttop + 11, w + 15, 4);
    // the chalkboard window: graph edges in chalk, nodes in warm yellow
    const B = P.board;
    ctx.fillStyle = '#8A6A3A'; rr(ctx, B.x - 3, B.y - 3, B.w + 6, B.h + 6, 1.5); ctx.fill();
    ctx.fillStyle = formGrad(ctx, B.x, B.y, B.x + B.w, B.y + B.h, ['#2F5442', '#1F3A2C', '#152A22']); ctx.fillRect(B.x, B.y, B.w, B.h);
    const N = [[6, 7], [20, 4], [37, 9], [11, 23], [30, 23]].map(([x, y]) => [B.x + x, B.y + y]);
    ctx.strokeStyle = 'rgba(200,226,196,0.85)'; ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (const [i, j] of [[0, 1], [1, 2], [0, 3], [1, 3], [1, 4], [2, 4], [3, 4]]) { ctx.moveTo(N[i][0], N[i][1]); ctx.lineTo(N[j][0], N[j][1]); }
    ctx.stroke();
    ctx.fillStyle = '#FFE48A'; for (const [x, y] of N) { ctx.beginPath(); ctx.arc(x, y, 2.2, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = '#C8B890'; ctx.fillRect(B.x - 2, B.y + B.h, B.w + 4, 3);
    return { windows: [...P.wins, P.board].map((w) => ({ x: w.x, y: w.y - P.H, w: w.w, h: w.h })) };
  },
  emissive(ctx, a) {
    const P = campusPlan(a);
    const lit = litSet(a.b, P.wins, 913);
    P.wins.forEach((w, i) => { if (lit[i]) litWindow(ctx, w, i + 3, { arch: true }); });
    // the chalk graph glows faintly: someone left the lamp on over the board
    const B = P.board;
    ctx.fillStyle = 'rgba(255,214,140,0.35)'; ctx.fillRect(B.x, B.y, B.w, B.h);
    const N = [[6, 7], [20, 4], [37, 9], [11, 23], [30, 23]].map(([x, y]) => [B.x + x, B.y + y]);
    ctx.fillStyle = '#FFE48A'; for (const [x, y] of N) { ctx.beginPath(); ctx.arc(x, y, 2.2, 0, Math.PI * 2); ctx.fill(); }
  },
});

// ═══ STYLE 'parliament': Centre Block and the Peace Tower ═══
// Tall clock gap, green copper shoulders, sandstone Gothic front. Extends 112 A
// above the footprint for the tower; the base is the footprint.
const PARL_TOP = 112;
function parlPlan(a) {
  const P = plan(a, { extraTop: PARL_TOP, wallH: 112, roofH: 48 });
  P.tower = { cx: P.doorCx, w: 50 };
  const row1 = windowRow(P, P.eave + 22, { w: 14, h: 26, gap: 24, margin: 14 });
  const row2 = windowRow(P, P.eave + 64, { w: 14, h: 28, gap: 24, margin: 14 });
  P.wins = [...row1, ...row2].filter((w) => Math.abs(w.x + 7 - P.tower.cx) > P.tower.w / 2 + 6);
  P.clock = { x: P.tower.cx - 11, y: 46, w: 22, h: 26 };
  return P;
}
function gothicWindow(ctx, w) { drawWindow(ctx, w, { arch: true, frame: '#EADBB8', jamb: '#4E463E' }); }
registerBuildingStyle('parliament', {
  extraTop: PARL_TOP,
  windows(a) { const P = parlPlan(a); return P.wins.map((w) => ({ x: w.x, y: w.y - P.H, w: w.w, h: w.h })); },
  draw(ctx, a) {
    const P = parlPlan(a);
    const S = WALL_MATS.sandstone, CU = ROOF_MATS.copper;
    wall(ctx, P, S, 'block', 71);
    // buttresses between bays, each with a small copper cap
    for (let x = P.x0 + 30; x < P.x1 - 10; x += 48) {
      if (Math.abs(x - P.tower.cx) < P.tower.w / 2 + 8) continue;
      ctx.fillStyle = formGrad(ctx, x - 4, P.eave, x + 4, P.base, [S[0], S[1], S[2]]); ctx.fillRect(x - 4, P.eave + 4, 8, P.base - P.eave - 11);
      ctx.fillStyle = S[2]; ctx.fillRect(x + 4, P.eave + 6, 2.5, P.base - P.eave - 13);
    }
    for (const w of P.wins) gothicWindow(ctx, w);
    // string course between storeys
    ctx.fillStyle = S[0]; ctx.fillRect(P.x0, P.eave + 56, P.x1 - P.x0, 3); ctx.fillStyle = rgba(S[2], 0.5); ctx.fillRect(P.x0, P.eave + 59, P.x1 - P.x0 + 14, 2);
    // steep copper roof with dormers; green copper shoulders at both ends
    hipRoof(ctx, { ...P, inset: 22 }, CU, { seed: 73, courses: 10 });
    for (const sx of [P.x0 + 26, P.x1 - 30]) { // the shoulder towers: steep copper pyramids
      ctx.fillStyle = CU[0]; ctx.beginPath(); ctx.moveTo(sx - 14, P.eave - 2); ctx.lineTo(sx, P.ridge - 26); ctx.lineTo(sx + 1, P.eave - 2); ctx.closePath(); ctx.fill();
      ctx.fillStyle = CU[2]; ctx.beginPath(); ctx.moveTo(sx, P.ridge - 26); ctx.lineTo(sx + 14, P.eave - 2); ctx.lineTo(sx + 1, P.eave - 2); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#C9A13E'; ctx.fillRect(sx - 0.8, P.ridge - 34, 1.6, 9);
    }
    for (let x = P.x0 + 56; x < P.x1 - 40; x += 40) { // dormers
      if (Math.abs(x - P.tower.cx) < P.tower.w) continue;
      ctx.fillStyle = S[1]; ctx.fillRect(x - 5, P.eave - 22, 10, 16);
      ctx.fillStyle = '#4E463E'; ctx.fillRect(x - 2.5, P.eave - 18, 5, 10);
      ctx.fillStyle = CU[0]; ctx.beginPath(); ctx.moveTo(x - 7, P.eave - 21); ctx.lineTo(x, P.eave - 31); ctx.lineTo(x, P.eave - 21); ctx.fill();
      ctx.fillStyle = CU[2]; ctx.beginPath(); ctx.moveTo(x, P.eave - 31); ctx.lineTo(x + 7, P.eave - 21); ctx.lineTo(x, P.eave - 21); ctx.fill();
    }
    // the Peace Tower: a tall shaft, the clock gap, a copper spire with a flag mast
    const { cx, w } = P.tower;
    const tx = cx - w / 2, tb = P.base - 7, shaftTop = 40;
    ctx.fillStyle = mix(S[2], INK, 0.1); ctx.fillRect(tx + w, shaftTop + 6, 9, tb - shaftTop - 6); // the return
    ctx.fillStyle = formGrad(ctx, tx, shaftTop, tx + w, tb, S); ctx.fillRect(tx, shaftTop, w, tb - shaftTop);
    for (let y = shaftTop + 14; y < tb; y += 15) { ctx.fillStyle = rgba(S[2], 0.3); ctx.fillRect(tx, y, w + 9, 1.5); }
    // corner piers, lit left, shaded right
    ctx.fillStyle = S[0]; ctx.fillRect(tx, shaftTop, 5, tb - shaftTop); ctx.fillStyle = rgba(S[2], 0.6); ctx.fillRect(tx + w - 5, shaftTop, 5, tb - shaftTop);
    // the tall clock gap: a deep recessed bay with the face inside
    const C = P.clock;
    ctx.fillStyle = '#3E3A44'; rr(ctx, C.x - 3, C.y - 8, C.w + 6, C.h + 30, 2); ctx.fill();
    ctx.fillStyle = rgba(OCC, 0.6); ctx.fillRect(C.x - 3, C.y - 8, C.w + 6, 6);
    ctx.fillStyle = '#F4F0E0'; ctx.beginPath(); ctx.arc(cx, C.y + 9, 9, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#2A2A3A'; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(cx, C.y + 9); ctx.lineTo(cx, C.y + 3); ctx.moveTo(cx, C.y + 9); ctx.lineTo(cx + 4.5, C.y + 10.5); ctx.stroke();
    ctx.fillStyle = '#C9A13E'; ctx.beginPath(); ctx.arc(cx, C.y + 9, 1.4, 0, Math.PI * 2); ctx.fill();
    // long lancet below the clock
    gothicWindow(ctx, { x: cx - 6, y: C.y + 30, w: 12, h: 24 });
    // the copper spire with green shoulders (corner pinnacles), lit left plane, shade right
    ctx.fillStyle = CU[1]; ctx.fillRect(tx - 3, shaftTop - 5, w + 6, 6);
    ctx.fillStyle = CU[0]; ctx.beginPath(); ctx.moveTo(tx - 2, shaftTop - 4); ctx.lineTo(cx, 4); ctx.lineTo(cx + 2, shaftTop - 4); ctx.closePath(); ctx.fill();
    ctx.fillStyle = CU[2]; ctx.beginPath(); ctx.moveTo(cx, 4); ctx.lineTo(tx + w + 2, shaftTop - 4); ctx.lineTo(cx + 2, shaftTop - 4); ctx.closePath(); ctx.fill();
    for (const px of [tx + 2, tx + w - 2]) {
      ctx.fillStyle = px < cx ? CU[0] : CU[2];
      ctx.beginPath(); ctx.moveTo(px - 5, shaftTop - 4); ctx.lineTo(px, shaftTop - 24); ctx.lineTo(px + 5, shaftTop - 4); ctx.fill();
    }
    ctx.fillStyle = '#C9C9C9'; ctx.fillRect(cx - 0.7, -6, 1.4, 12);
    // the entrance arch at the tower's foot
    const dp = { ...P, doorW: 26, doorH: 40 };
    door(ctx, dp, { color: ['#8A6A4A', '#5E4430', '#3A2820'] });
    return { windows: P.wins.map((w) => ({ x: w.x, y: w.y - P.H, w: w.w, h: w.h })) };
  },
  emissive(ctx, a) {
    const P = parlPlan(a);
    const lit = litSet(a.b, P.wins, 931);
    P.wins.forEach((w, i) => { if (lit[i]) litWindow(ctx, w, i, { arch: true }); });
    const C = P.clock; // the clock face is lit from within at night
    ctx.fillStyle = '#FFF1C8'; ctx.beginPath(); ctx.arc(P.tower.cx, C.y + 9, 8.5, 0, Math.PI * 2); ctx.fill();
  },
  live(ctx, a) { // the flag on the mast, moving in the wind
    const P = { W: a.w * 64, H: a.h * 64 + PARL_TOP };
    const cx = Math.floor(a.w / 2) * 64 + 32;
    const t = a.scene && a.scene.reducedMotion ? 0 : a.t;
    const y0 = -P.H - 6;
    const wv = Math.sin(t * 3.1) * 1.5;
    ctx.fillStyle = '#E83C3C';
    ctx.beginPath(); ctx.moveTo(cx + 0.7, y0); ctx.quadraticCurveTo(cx + 7, y0 - 1 + wv, cx + 14, y0 + wv * 0.6); ctx.lineTo(cx + 14, y0 + 7 + wv * 0.6); ctx.quadraticCurveTo(cx + 7, y0 + 6 + wv, cx + 0.7, y0 + 7); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#FFFFFF'; ctx.fillRect(cx + 5, y0 + 1 + wv * 0.5, 4, 5);
  },
});

// ═══ STYLE 'surfshack': Cox Bay — damp red timber, teal roof, boards against the wall ═══
function shackPlan(a) {
  const P = plan(a, { roofH: 34 });
  P.wins = windowRow(P, P.eave + 12, { w: 24, h: 22, gap: 80, margin: 22 });
  return P;
}
registerBuildingStyle('surfshack', {
  windows(a) { const P = shackPlan(a); return P.wins.map((w) => ({ x: w.x, y: w.y - P.H, w: w.w, h: w.h })); },
  draw(ctx, a) {
    const P = shackPlan(a);
    wall(ctx, P, WALL_MATS.redwood, 'board', 51);
    for (const w of P.wins) drawWindow(ctx, w, { frame: '#E8DCC4', jamb: '#3A2C30' });
    door(ctx, P, { color: ['#7FD6CC', '#2E9C94', '#1D625E'] });
    hipRoof(ctx, P, ROOF_MATS.teal, { seed: 53, courses: 9 });
    // corrugation on the front slope instead of tile scallops
    ctx.save(); ctx.beginPath(); ctx.moveTo(P.inset, P.ridge); ctx.lineTo(P.W - P.inset, P.ridge); ctx.lineTo(P.W, P.eave); ctx.lineTo(0, P.eave); ctx.closePath(); ctx.clip();
    for (let x = 4; x < P.W; x += 6) { ctx.fillStyle = 'rgba(29,98,94,0.25)'; ctx.fillRect(x, P.ridge, 1.5, P.eave - P.ridge); }
    ctx.restore();
    // two boards leaning on the wall, one red-striped, one teal
    for (const [x, col, rot] of [[P.x1 - 18, '#EF5244', 0.12], [P.x1 - 4, '#197E82', 0.2]]) {
      ctx.save(); ctx.translate(x, P.base - 2); ctx.rotate(rot);
      ctx.fillStyle = '#C9B48E'; ctx.beginPath(); ctx.ellipse(1.2, -30, 8, 31, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = formGrad(ctx, -8, -60, 8, 0, ['#FFFDF2', '#EEE6D2', '#BFB39C']); ctx.beginPath(); ctx.ellipse(0, -30, 7.5, 30, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = col; ctx.fillRect(-0.8, -58, 1.6, 56);
      ctx.restore();
    }
    // a hand-painted sign board over the door
    ctx.fillStyle = '#F6EBD8'; rr(ctx, P.doorCx - 26, P.eave + 6, 52, 10, 2); ctx.fill();
    ctx.fillStyle = '#2E9C94'; ctx.fillRect(P.doorCx - 20, P.eave + 10, 40, 2);
    return { windows: P.wins.map((w) => ({ x: w.x, y: w.y - P.H, w: w.w, h: w.h })) };
  },
  emissive(ctx, a) {
    const P = shackPlan(a);
    P.wins.forEach((w, i) => litWindow(ctx, w, i + 5));
  },
});

// ═══ STYLE 'clinic': Ottawa Ortho — mint stucco, slate roof, a plain cross sign ═══
function clinicPlan(a) {
  const P = plan(a);
  P.wins = windowRow(P, P.eave + 20, { gap: 70 });
  return P;
}
registerBuildingStyle('clinic', {
  windows(a) { const P = clinicPlan(a); return P.wins.map((w) => ({ x: w.x, y: w.y - P.H, w: w.w, h: w.h })); },
  draw(ctx, a) {
    const P = clinicPlan(a);
    wall(ctx, P, WALL_MATS.clinic, 'stucco', 61);
    for (const w of P.wins) drawWindow(ctx, w, { frame: '#FFFFFF', jamb: '#5A6670' });
    door(ctx, P, { color: ['#D7FAFA', '#A9CCD8', '#6F94A8'], glass: true });
    hipRoof(ctx, P, ROOF_MATS.graphite, { seed: 63 });
    // a flat sign on the fascia: a red cross on white
    const cx = P.doorCx, cy = P.eave - 16;
    ctx.fillStyle = '#FFFFFF'; rr(ctx, cx - 12, cy - 12, 24, 24, 3); ctx.fill();
    ctx.fillStyle = '#D24C45'; ctx.fillRect(cx - 3, cy - 8, 6, 16); ctx.fillRect(cx - 8, cy - 3, 16, 6);
    return { windows: P.wins.map((w) => ({ x: w.x, y: w.y - P.H, w: w.w, h: w.h })) };
  },
  emissive(ctx, a) {
    const P = clinicPlan(a);
    const lit = litSet(a.b, P.wins, 941);
    P.wins.forEach((w, i) => { if (lit[i]) litWindow(ctx, w, i + 9); });
  },
});

// ═══ STYLE 'stone': a small granite market hall (ByWard) ═══
function stonePlan(a) {
  const P = plan(a, { roofH: a.h >= 3 ? 40 : 30 });
  P.wins = windowRow(P, P.eave + 12, { w: 22, h: 28, gap: 50, margin: 14 });
  return P;
}
const STONE_BYWARD = registerBuildingStyle('stone', {
  windows(a) { const P = stonePlan(a); return P.wins.map((w) => ({ x: w.x, y: w.y - P.H, w: w.w, h: w.h })); },
  draw(ctx, a) {
    const P = stonePlan(a);
    wall(ctx, P, WALL_MATS.granite, 'block', 81);
    for (const w of P.wins) drawWindow(ctx, w, { frame: '#E9E4DA', jamb: '#4A4E5E' });
    door(ctx, P, { color: ['#7FA0C8', '#4F6E98', '#2F4568'] });
    hipRoof(ctx, P, ROOF_MATS.slate, { seed: 83 });
    // a striped awning over the door
    const ax = P.doorCx - P.doorW / 2 - 8, ay = P.sill - P.doorH - 16, aw = P.doorW + 16;
    for (let i = 0; i < 6; i++) { ctx.fillStyle = i % 2 ? '#F6EBD8' : '#D24C45'; ctx.beginPath(); ctx.moveTo(ax + (i * aw) / 6, ay); ctx.lineTo(ax + ((i + 1) * aw) / 6, ay); ctx.lineTo(ax + ((i + 1) * aw) / 6 + 1, ay + 10); ctx.quadraticCurveTo(ax + ((i + 0.5) * aw) / 6, ay + 13, ax + (i * aw) / 6 - 1, ay + 10); ctx.closePath(); ctx.fill(); }
    ctx.fillStyle = rgba(OCC, 0.3); ctx.fillRect(ax, ay + 10, aw, 4);
    return { windows: P.wins.map((w) => ({ x: w.x, y: w.y - P.H, w: w.w, h: w.h })) };
  },
  emissive(ctx, a) {
    const P = stonePlan(a);
    const lit = litSet(a.b, P.wins, 951);
    P.wins.forEach((w, i) => { if (lit[i]) litWindow(ctx, w, i + 11); });
  },
});


// ═══════════════════════════════════════════════════════════════════
// PRODUCTION KIT (C2). Extends the style-key kit above; every style below
// is plan → wall → openings → roof → roof furniture, and registers its
// windows() and emissive() from the same plan.
// ═══════════════════════════════════════════════════════════════════

/** Window rects relative to the footprint's bottom-left (what windows() returns). */
const rel = (P, ws, dx = 0) => ws.map((w) => ({ x: w.x - dx, y: w.y - P.H, w: w.w, h: w.h }));

/**
 * Which of the eleven places a building stands in. The renderer passes the
 * world building; its coordinates decide (the world's region index is not
 * reachable from an art module). Interior maps never need it: only the
 * styles that appear in several regions ask (na, brick, glass, stone, terminal).
 */
export function regionOf(a) {
  if (a.region) return a.region;
  const b = a.b || {};
  if (b.region) return b.region;
  const x = b.x ?? 0, y = b.y ?? 0;
  if (x < 60) return 'pacific';
  if (x < 247) {
    if (x >= 155 && x < 193 && y >= 115) return 'newyork';
    if (x >= 183) return 'maritimes';
    return 'ontario';
  }
  if (y >= 156) return 'morocco';
  if (y >= 100 && x < 305) return 'iberia';
  if (y < 60 && x < 300) return 'france';
  if (y >= 95 && x < 355) return 'france';
  if (x < 320 && y < 25) return 'benelux';
  return 'alps';
}
/** The city inside a region (for the few styles that change street to street). */
function cityOf(a) {
  const r = regionOf(a), b = a.b || {}, x = b.x ?? 0, y = b.y ?? 0;
  if (r === 'ontario') return x >= 165 ? 'montreal' : y >= 120 ? 'toronto' : 'ottawa';
  if (r === 'maritimes') return y < 60 ? 'quebec' : y < 120 ? 'moncton' : 'halifax';
  if (r === 'pacific') return y > 100 ? 'victoria' : y > 70 ? 'tofino' : x < 25 ? 'vancouver' : 'nanaimo';
  return r;
}
const nameOf = (a) => (a.b && a.b.name) || '';
const seedOf = (a, k = 0) => ((a.b?.x || 3) * 73 + (a.b?.y || 5) * 151 + k * 17) >>> 0;

/** Window lit at night: standard four-pane, arched, a shop front, an office strip, a round light. */
function litAny(ctx, w, seed) {
  const k = w.kind || 'std';
  if (k === 'std' || k === 'arch') { litWindow(ctx, w, seed, { arch: k === 'arch' }); return; }
  if (k === 'round') { ctx.fillStyle = '#FFE39A'; ctx.beginPath(); ctx.ellipse(w.x + w.w / 2, w.y + w.h / 2, w.w / 2, w.h / 2, 0, 0, Math.PI * 2); ctx.fill(); return; }
  if (k === 'strip') { // an office floor: pale, broken by a few dark desks
    const r = rng(seed);
    ctx.fillStyle = '#FFF1AD'; ctx.fillRect(w.x, w.y, w.w, w.h);
    ctx.fillStyle = 'rgb(70,60,52)';
    for (let x = w.x + r() * 8; x < w.x + w.w - 4; x += 9 + r() * 14) if (r() < 0.45) ctx.fillRect(x, w.y, 4 + r() * 6, w.h);
    return;
  }
  // shop / plain: warm, brighter low, a blind cutting the top
  ctx.fillStyle = '#FFF1AD'; ctx.fillRect(w.x, w.y, w.w, w.h * 0.45);
  ctx.fillStyle = '#FFAF5E'; ctx.fillRect(w.x, w.y + w.h * 0.45, w.w, w.h * 0.55);
  ctx.fillStyle = 'rgb(120,54,24)'; ctx.fillRect(w.x, w.y, w.w, Math.min(5, w.h * 0.18));
}

/**
 * Register a style (or landmark) from a plan function and a painter.
 * pf(a) → P with P.wins (each { x, y, w, h, kind? }), P.dx (pivot x offset).
 * paint(ctx, P, a) draws; glow(ctx, P, a) adds non-window emissive (signs, clock faces).
 */
function defineStyle(id, { pf, paint, glow = null, salt = 977, size = null, pivot = null, live = null, landmark = false, allLit = false }) {
  const spec = {
    windows(a) { const P = pf(a); return rel(P, P.wins, P.dx || 0); },
    draw(ctx, a) { const P = pf(a); paint(ctx, P, a); return { windows: rel(P, P.wins, P.dx || 0) }; },
    emissive(ctx, a) {
      const P = pf(a);
      const lit = allLit ? P.wins.map(() => true) : litSet(a.b, P.wins, salt);
      P.wins.forEach((w, i) => { if (lit[i] || w.always) litAny(ctx, w, i * 7 + seedOf(a)); });
      if (glow) glow(ctx, P, a);
    },
  };
  if (size) spec.size = size;
  if (pivot) spec.pivot = pivot;
  if (live) spec.live = live;
  (landmark ? registerLandmark : registerBuildingStyle)(id, spec);
  return spec;
}
/** A tall art box: [w·64, h·64 + top(a)]. */
const sized = (top) => (a) => [a.w * 64, a.h * 64 + (typeof top === 'function' ? top(a) : top)];

// ── more wall textures ──
/** Shingles (cedar or Maritime): staggered courses, each shingle a slightly different tone. */
function shingles(ctx, x0, y0, x1, y1, [lt, md, sh], seed, { course = 8, wide = 9 } = {}) {
  const r = rng(seed);
  ctx.save(); ctx.beginPath(); ctx.rect(x0, y0, x1 - x0, y1 - y0); ctx.clip();
  for (let y = y0 + course, row = 0; y < y1 + course; y += course, row++) {
    for (let x = x0 - (row % 2) * wide * 0.5; x < x1; x += wide * (0.8 + r() * 0.5)) {
      const v = r();
      if (v < 0.22) { ctx.fillStyle = rgba(sh, 0.16); ctx.fillRect(x, y - course, wide * 0.9, course); }
      else if (v > 0.84) { ctx.fillStyle = rgba(lt, 0.22); ctx.fillRect(x, y - course, wide * 0.9, course); }
      ctx.fillStyle = rgba(sh, 0.3); ctx.fillRect(x, y - course + 1, 1.2, course - 1);
    }
    ctx.fillStyle = rgba(sh, 0.42); ctx.fillRect(x0, y - 1.5, x1 - x0, 1.5);
  }
  ctx.restore();
}
/** Brick: running bond with 1.5 A recessed joints and a few darker headers. */
function brickwork(ctx, x0, y0, x1, y1, [lt, md, sh], seed, { course = 6, len = 14 } = {}) {
  const r = rng(seed);
  ctx.save(); ctx.beginPath(); ctx.rect(x0, y0, x1 - x0, y1 - y0); ctx.clip();
  for (let y = y1, row = 0; y > y0 - course; y -= course, row++) {
    ctx.fillStyle = rgba(mix(sh, '#E9DCC8', 0.35), 0.55); ctx.fillRect(x0, y - 1.3, x1 - x0, 1.3);
    for (let x = x0 + (row % 2) * len * 0.5; x < x1; x += len) {
      ctx.fillStyle = rgba(mix(sh, '#E9DCC8', 0.35), 0.45); ctx.fillRect(x, y - course, 1.2, course);
      const v = r();
      if (v < 0.14) { ctx.fillStyle = rgba(sh, 0.28); ctx.fillRect(x + 1.2, y - course, len - 1.2, course - 1.3); }
      else if (v > 0.9) { ctx.fillStyle = rgba(lt, 0.22); ctx.fillRect(x + 1.2, y - course, len - 1.2, course - 1.3); }
    }
  }
  ctx.restore();
}
/** Rubble fieldstone (Québec): irregular rounded stones in a pale mortar. */
function rubble(ctx, x0, y0, x1, y1, [lt, md, sh], seed) {
  const r = rng(seed);
  ctx.save(); ctx.beginPath(); ctx.rect(x0, y0, x1 - x0, y1 - y0); ctx.clip();
  for (let y = y0 + 4; y < y1 + 6; y += 9 + r() * 3) {
    for (let x = x0 - 4 + r() * 6; x < x1 + 6; x += 11 + r() * 9) {
      const w = 8 + r() * 9, h = 6 + r() * 4, t = r();
      ctx.fillStyle = t < 0.33 ? rgba(lt, 0.35) : t < 0.66 ? rgba(sh, 0.18) : rgba(mix(md, '#C9A98A', 0.5), 0.25);
      rr(ctx, x, y, w, h, 3); ctx.fill();
      ctx.fillStyle = rgba(sh, 0.32); ctx.fillRect(x + 1.5, y + h - 1.3, w - 3, 1.3);
    }
  }
  ctx.restore();
}
/** Ashlar (large dressed blocks, Beaux-Arts / Haussmann): long courses, few joints. */
function ashlar(ctx, x0, y0, x1, y1, [lt, md, sh], seed, { course = 12, len = 34 } = {}) {
  const r = rng(seed);
  ctx.save(); ctx.beginPath(); ctx.rect(x0, y0, x1 - x0, y1 - y0); ctx.clip();
  for (let y = y1, row = 0; y > y0; y -= course, row++) {
    ctx.fillStyle = rgba(sh, 0.24); ctx.fillRect(x0, y - 1.2, x1 - x0, 1.2);
    ctx.fillStyle = rgba(lt, 0.4); ctx.fillRect(x0, y - course + 0.2, x1 - x0, 1);
    for (let x = x0 + (row % 2 ? len * 0.5 : 0) + r() * 4; x < x1; x += len + r() * 6) { ctx.fillStyle = rgba(sh, 0.18); ctx.fillRect(x, y - course, 1.2, course); }
  }
  ctx.restore();
}

/** A plain front plane with its 14 A right return, foundation and eave occlusion, for any texture painter. */
function facade(ctx, P, M, { tex = null, seed = 1, x0 = P.x0, x1 = P.x1, top = P.eave, base = P.base, ret = 14, found = true, occ = 10 } = {}) {
  const [lt, md, sh] = M;
  ctx.fillStyle = formGrad(ctx, x1, top, x1 + ret, base, [mix(sh, md, 0.35), sh, mix(sh, INK, 0.2)]);
  ctx.fillRect(x1, top + 2, ret, base - top - 2);
  const g = ctx.createLinearGradient(x0, top, x0 + (x1 - x0) * 0.7, base);
  g.addColorStop(0, lt); g.addColorStop(0.54, md); g.addColorStop(1, mix(md, sh, 0.35));
  ctx.fillStyle = g; ctx.fillRect(x0, top, x1 - x0, base - top);
  ctx.fillStyle = 'rgba(255,211,155,0.12)'; ctx.fillRect(x0, base - 22, 30, 22);
  if (tex) tex(ctx, x0, top, x1 + ret, base, M, seed);
  if (found) {
    ctx.fillStyle = formGrad(ctx, x0, base - 7, x1, base, ['#B9B4AC', '#958F88', '#6C6872']);
    ctx.fillRect(x0 - 2, base - 7, x1 - x0 + ret + 2, 7);
    ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(x0 - 2, base - 7, x1 - x0 + ret + 2, 1.5);
  }
  if (occ) {
    const oc = ctx.createLinearGradient(0, top, 0, top + occ);
    oc.addColorStop(0, rgba(OCC, 0.4)); oc.addColorStop(1, rgba(OCC, 0));
    ctx.fillStyle = oc; ctx.fillRect(x0, top, x1 - x0 + ret, occ);
  }
}

/**
 * A front-facing gable (chalets, Maritime saltboxes, Kensington bay-and-gable):
 * the triangle faces the viewer and both slopes recede upward by `depth`, the
 * left slope lit, the right one in shade; bargeboards give the rakes thickness.
 */
export function gableFront(ctx, P, [rl, rm, rd], WALLM, { L = 0, R = P.W, apex = P.ridge, eave = P.eave, depth = 20, barge = null, seams = 'tile', seed = 1, gableTex = null, bargeW = 5 } = {}) {
  const cx = (L + R) / 2, r = rng(seed);
  const left = [[L, eave], [cx, apex], [cx, apex - depth], [L, eave - depth]];
  const right = [[cx, apex], [R, eave], [R, eave - depth], [cx, apex - depth]];
  const poly = (pts) => { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); };
  poly(left); ctx.fillStyle = formGrad(ctx, L, apex - depth, cx, eave, [mix(rl, '#FFD39B', 0.18), rl, rm]); ctx.fill();
  poly(right); ctx.fillStyle = formGrad(ctx, cx, apex - depth, R, eave, [rm, rd, mix(rd, INK, 0.25)]); ctx.fill();
  // courses / seams on both slopes
  for (const [pts, col, side] of [[left, rd, -1], [right, mix(rd, INK, 0.3), 1]]) {
    ctx.save(); poly(pts); ctx.clip();
    const ex = side < 0 ? L : R;
    if (seams === 'seam') { // standing seams run down the slope: parallel to the rake
      for (let t = 0.06; t < 1; t += 0.085) {
        const oy = -depth * t;
        ctx.strokeStyle = rgba(col, 0.45); ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(cx, apex + oy); ctx.lineTo(ex, eave + oy); ctx.stroke();
      }
    } else if (seams !== 'none') { // tile / shingle courses parallel to the eave
      const step = seams === 'shingle' ? 0.07 : 0.1;
      for (let t = step; t < 1; t += step) {
        const x = cx + (ex - cx) * t, y = apex + (eave - apex) * t;
        ctx.strokeStyle = rgba(col, 0.5); ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - depth); ctx.stroke();
        if (seams === 'shingle') for (let k = 0; k < depth; k += 6 + r() * 4) { ctx.fillStyle = rgba(col, 0.22); ctx.fillRect(x - (side < 0 ? 0 : 5), y - k - 1, 5, 1.2); }
      }
    }
    ctx.restore();
  }
  // ridge cap running back from the apex
  ctx.strokeStyle = mix(rl, '#FFF0CE', 0.2); ctx.lineWidth = 3; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(cx, apex - 1); ctx.lineTo(cx, apex - depth + 1); ctx.stroke();
  // gable wall
  const gi = bargeW + 3;
  ctx.beginPath(); ctx.moveTo(L + gi, eave + 1); ctx.lineTo(cx, apex + gi); ctx.lineTo(R - gi, eave + 1); ctx.closePath();
  ctx.fillStyle = formGrad(ctx, L, apex, R, eave, WALLM); ctx.fill();
  if (gableTex) { ctx.save(); ctx.clip(); gableTex(ctx, L, apex, R, eave + 2); ctx.restore(); }
  // the soffit shade right under the rakes
  ctx.strokeStyle = rgba(OCC, 0.32); ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(L + gi + 2, eave + 2); ctx.lineTo(cx, apex + gi + 3); ctx.lineTo(R - gi - 2, eave + 2); ctx.stroke();
  // bargeboards: lit left, shaded right
  const bc = barge || [mix(rl, '#FFF0CE', 0.3), rd];
  ctx.lineWidth = bargeW; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.strokeStyle = bc[0]; ctx.beginPath(); ctx.moveTo(L + 1, eave + 1); ctx.lineTo(cx, apex + 1.5); ctx.stroke();
  ctx.strokeStyle = bc[1]; ctx.beginPath(); ctx.moveTo(cx, apex + 1.5); ctx.lineTo(R - 1, eave + 1); ctx.stroke();
}

/** Clip to a hipped roof's outline (for barrel tiles, seams, corrugation). */
function hipClip(ctx, P, L = 0, R = P.W) {
  ctx.beginPath(); ctx.moveTo(L, P.eave); ctx.lineTo(L + P.inset, P.ridge); ctx.lineTo(R - P.inset, P.ridge); ctx.lineTo(R, P.eave); ctx.closePath();
}
/** Mediterranean barrel tiles over a hip roof: rounded runs down the slope, lit left edges. */
function barrelTiles(ctx, P, [rl, rm, rd], { L = 0, R = P.W, pitch = 7 } = {}) {
  ctx.save(); hipClip(ctx, P, L, R); ctx.clip();
  const cx = (L + R) / 2;
  for (let x = L + 2; x < R; x += pitch) {
    const lean = (x - cx) / (R - L) * (P.inset * 0.8); // runs fan out towards the hips
    ctx.strokeStyle = rgba(rd, 0.42); ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(x - lean, P.ridge); ctx.lineTo(x, P.eave); ctx.stroke();
    ctx.strokeStyle = rgba(rl, 0.35); ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(x - lean + 2, P.ridge); ctx.lineTo(x + 2, P.eave); ctx.stroke();
  }
  // the tile ends along the eave: a row of round mouths
  for (let x = L + 3; x < R - 2; x += pitch) { ctx.fillStyle = rgba(rd, 0.7); ctx.beginPath(); ctx.ellipse(x + 2, P.eave - 0.5, 2.6, 1.8, 0, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
}

/** A flat roof seen from above: the top plane, a parapet lip and coping (what towers and warehouses show). */
function flatTop(ctx, x0, x1, y, { depth = 14, M = ['#D9D3C9', '#B3AA9E', '#7A7068'], coping = null, ret = 14 } = {}) {
  // the roof plane recedes upward; tar/gravel in a cool middle
  ctx.fillStyle = formGrad(ctx, x0, y - depth, x1, y, [mix(M[1], '#CBE9FF', 0.15), mix(M[1], M[2], 0.35), M[2]]);
  ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x0 + 3, y - depth); ctx.lineTo(x1 + ret - 3, y - depth); ctx.lineTo(x1 + ret, y); ctx.closePath(); ctx.fill();
  // parapet: lit coping on top, its inner face in shade
  const c = coping || [mix(M[0], '#FFFFFF', 0.3), M[0], M[1]];
  ctx.fillStyle = rgba(OCC, 0.25); ctx.fillRect(x0 + 3, y - depth, x1 + ret - x0 - 6, 3);
  ctx.fillStyle = formGrad(ctx, x0, y - 4, x1, y + 2, c); ctx.fillRect(x0 - 2, y - 4, x1 - x0 + ret + 4, 6);
  ctx.fillStyle = rgba(c[0], 0.9); ctx.fillRect(x0 - 2, y - 4, x1 - x0 + ret + 4, 1.4);
}
/** A cornice: projecting moulded band with dentils and its occlusion below. */
function cornice(ctx, x0, x1, y, [lt, md, sh], { h = 9, dentil = true, ret = 14 } = {}) {
  ctx.fillStyle = rgba(OCC, 0.32); ctx.fillRect(x0, y + h, x1 - x0 + ret, 5);
  ctx.fillStyle = formGrad(ctx, x0, y, x0, y + h, [lt, md, sh]); ctx.fillRect(x0 - 4, y, x1 - x0 + ret + 8, h);
  ctx.fillStyle = mix(lt, '#FFFFFF', 0.3); ctx.fillRect(x0 - 4, y, x1 - x0 + ret + 8, 1.6);
  if (dentil) { ctx.fillStyle = rgba(sh, 0.55); for (let x = x0; x < x1 + ret; x += 5) ctx.fillRect(x, y + h - 3.5, 2.6, 3); }
}

/** Shutters either side of a window: louvred leaves, open against the wall. */
function shutters(ctx, w, [sl, sm, sd], { closedRight = false } = {}) {
  const sw = Math.max(8, w.w * 0.45);
  for (const side of [-1, 1]) {
    const x = side < 0 ? w.x - 4 - sw : w.x + w.w + 4;
    ctx.fillStyle = rgba(OCC, 0.25); ctx.fillRect(x + (side < 0 ? -1.5 : 1.5), w.y - 2, sw, w.h + 5);
    ctx.fillStyle = formGrad(ctx, x, w.y - 3, x + sw, w.y + w.h + 2, [sl, sm, sd]); rr(ctx, x, w.y - 3, sw, w.h + 5, 1); ctx.fill();
    ctx.fillStyle = rgba(sd, 0.55); for (let y = w.y + 1; y < w.y + w.h; y += 3.2) ctx.fillRect(x + 1.5, y, sw - 3, 1.2);
    ctx.fillStyle = rgba(sl, 0.6); ctx.fillRect(x, w.y - 3, 1.2, w.h + 5);
  }
}

/** A wrought-iron balcony: stone slab, its shadow, and a railing of bars with a top rail. */
function balcony(ctx, x, y, w, { slab = ['#F4ECDC', '#D6C9B2', '#9C8E7A'], iron = '#2B3140', h = 12, scroll = true } = {}) {
  ctx.fillStyle = rgba(OCC, 0.3); ctx.fillRect(x + 2, y + 4, w, 6);
  ctx.fillStyle = formGrad(ctx, x, y, x, y + 4, slab); rr(ctx, x - 2, y, w + 4, 4, 1); ctx.fill();
  ctx.strokeStyle = iron; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(x - 1, y - h); ctx.lineTo(x + w + 1, y - h); ctx.stroke();
  ctx.lineWidth = 1;
  for (let bx = x + 1; bx < x + w; bx += 3.4) { ctx.beginPath(); ctx.moveTo(bx, y - h); ctx.lineTo(bx, y); ctx.stroke(); }
  if (scroll) { ctx.lineWidth = 1.1; for (let bx = x + 6; bx < x + w - 4; bx += 12) { ctx.beginPath(); ctx.arc(bx, y - h * 0.5, 2.6, 0, Math.PI * 2); ctx.stroke(); } }
}

/** A striped canvas awning with a scalloped valance; one corner lifts in the wind (§5 France). */
function awning(ctx, x, y, w, d, [c1, c2], { stripes = 7, lift = 0, valance = 5 } = {}) {
  ctx.fillStyle = rgba(OCC, 0.34); ctx.fillRect(x + 2, y + d + valance - 1, w - 2, 6);
  const sw = w / stripes;
  for (let i = 0; i < stripes; i++) {
    const xa = x + i * sw, xb = xa + sw;
    const la = lift * (i / stripes), lb = lift * ((i + 1) / stripes);
    ctx.fillStyle = i % 2 ? c2 : c1;
    ctx.beginPath(); ctx.moveTo(xa + 2, y); ctx.lineTo(xb + 2, y); ctx.lineTo(xb, y + d - lb); ctx.lineTo(xa, y + d - la); ctx.closePath(); ctx.fill();
    // valance scallop
    ctx.beginPath(); ctx.moveTo(xa, y + d - la); ctx.lineTo(xb, y + d - lb); ctx.lineTo(xb, y + d - lb + valance - 2); ctx.quadraticCurveTo((xa + xb) / 2, y + d - (la + lb) / 2 + valance + 1.5, xa, y + d - la + valance - 2); ctx.closePath(); ctx.fill();
  }
  // shading: the slope darkens towards the valance; a fold line where the valance hangs
  const g = ctx.createLinearGradient(0, y, 0, y + d);
  g.addColorStop(0, 'rgba(255,255,255,0.12)'); g.addColorStop(1, rgba(OCC, 0.16));
  ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x + 2, y); ctx.lineTo(x + w + 2, y); ctx.lineTo(x + w, y + d - lift); ctx.lineTo(x, y + d); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = rgba(OCC, 0.3); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, y + d); ctx.lineTo(x + w, y + d - lift); ctx.stroke();
}

/** An arched opening (portal, arcade): dark depth, lit left reveal, keystone. horseshoe = Moorish. */
function archPath(c, x, y, w, h, { horseshoe = false, pointed = false } = {}) {
  const r = w / 2, cx = x + r, spring = y + (horseshoe ? r * 1.15 : r);
  c.beginPath(); c.moveTo(x + (horseshoe ? r * 0.12 : 0), y + h);
  if (horseshoe) { c.lineTo(x + r * 0.12, spring); c.arc(cx, spring - r * 0.15, r * 1.02, Math.PI * 0.85, Math.PI * 2.15); c.lineTo(x + w - r * 0.12, y + h); }
  else if (pointed) { c.lineTo(x, spring); c.quadraticCurveTo(x, y + r * 0.1, cx, y - r * 0.25); c.quadraticCurveTo(x + w, y + r * 0.1, x + w, spring); c.lineTo(x + w, y + h); }
  else { c.lineTo(x, spring); c.arc(cx, spring, r, Math.PI, Math.PI * 2); c.lineTo(x + w, y + h); }
  c.closePath();
}
function archOpening(ctx, x, y, w, h, { surround = '#F4E8D2', depth = '#2E2630', reveal = '#E7C9A0', horseshoe = false, pointed = false, band = 4, key = true, fill = null } = {}) {
  ctx.save(); ctx.translate(-band, -band); ctx.scale(1, 1);
  archPath(ctx, x, y, w + band * 2, h + band, { horseshoe, pointed }); ctx.fillStyle = surround; ctx.fill(); ctx.restore();
  archPath(ctx, x, y, w, h, { horseshoe, pointed }); ctx.fillStyle = depth; ctx.fill();
  ctx.save(); archPath(ctx, x, y, w, h, { horseshoe, pointed }); ctx.clip();
  if (fill) fill(ctx);
  ctx.fillStyle = reveal; ctx.fillRect(x, y - w, 4, h + w);
  const sg = ctx.createLinearGradient(0, y - w * 0.3, 0, y + w * 0.5); sg.addColorStop(0, rgba(OCC, 0.5)); sg.addColorStop(1, rgba(OCC, 0));
  ctx.fillStyle = sg; ctx.fillRect(x, y - w * 0.3, w, w * 0.8);
  ctx.restore();
  if (key) { ctx.fillStyle = mix(surround, '#FFFFFF', 0.25); ctx.beginPath(); ctx.moveTo(x + w / 2 - 3, y - band - 1); ctx.lineTo(x + w / 2 + 3, y - band - 1); ctx.lineTo(x + w / 2 + 2, y + 3); ctx.lineTo(x + w / 2 - 2, y + 3); ctx.closePath(); ctx.fill(); }
}

/** Chimney pots on a brick stack (Paris, Montréal): a stack and 2–4 terracotta pots. */
function stack(ctx, x, top, w, h, { pots = 3, brick = ['#D97A5E', '#A44E3D', '#6E3430'] } = {}) {
  ctx.fillStyle = rgba('#213858', 0.22); ctx.beginPath(); ctx.moveTo(x + w, top + 4); ctx.lineTo(x + w + 9, top + 10); ctx.lineTo(x + w + 9, top + h + 4); ctx.lineTo(x + w, top + h); ctx.closePath(); ctx.fill();
  ctx.fillStyle = cylGrad(ctx, x, x + w, brick); ctx.fillRect(x, top, w, h);
  ctx.fillStyle = rgba(brick[2], 0.45); for (let y = top + 4; y < top + h; y += 4) ctx.fillRect(x, y, w, 1);
  ctx.fillStyle = brick[2]; ctx.fillRect(x - 1.5, top - 2, w + 3, 3);
  for (let i = 0; i < pots; i++) {
    const px = x + 1.5 + i * ((w - 3) / pots), pw = (w - 3) / pots - 1.2;
    ctx.fillStyle = cylGrad(ctx, px, px + pw, MAT.terracotta); ctx.fillRect(px, top - 8, pw, 6);
    ctx.fillStyle = MAT.terracotta[2]; ctx.fillRect(px - 0.4, top - 9, pw + 0.8, 1.6);
  }
}

/** Mansard (Paris): a steep zinc face with dormers, a thin flat top, chimney stacks. Returns dormer windows. */
function mansard(ctx, P, ZN, { top, x0 = P.x0, x1 = P.x1, ret = 14, dormers = 3, seed = 1, stacks = 2 } = {}) {
  const foot = P.eave, h = foot - top, inset = 7;
  // the flat top plane
  ctx.fillStyle = mix(ZN[1], '#CBE9FF', 0.12);
  ctx.beginPath(); ctx.moveTo(x0 + inset, top); ctx.lineTo(x0 + inset + 3, top - 7); ctx.lineTo(x1 + ret - inset - 3, top - 7); ctx.lineTo(x1 + ret - inset, top); ctx.closePath(); ctx.fill();
  // the steep face (front), the slim shaded return
  ctx.fillStyle = formGrad(ctx, x0, top, x0 + (x1 - x0) * 0.6, foot, [mix(ZN[0], '#CBE9FF', 0.15), ZN[1], ZN[2]]);
  ctx.beginPath(); ctx.moveTo(x0 - 3, foot); ctx.lineTo(x0 + inset, top); ctx.lineTo(x1 - inset + 4, top); ctx.lineTo(x1 + 1, foot); ctx.closePath(); ctx.fill();
  ctx.fillStyle = formGrad(ctx, x1, top, x1 + ret, foot, [ZN[1], ZN[2], mix(ZN[2], INK, 0.3)]);
  ctx.beginPath(); ctx.moveTo(x1 - inset + 4, top); ctx.lineTo(x1 + ret - inset, top); ctx.lineTo(x1 + ret + 3, foot); ctx.lineTo(x1 + 1, foot); ctx.closePath(); ctx.fill();
  // zinc standing seams
  ctx.save(); ctx.beginPath(); ctx.moveTo(x0 - 3, foot); ctx.lineTo(x0 + inset, top); ctx.lineTo(x1 + ret - inset, top); ctx.lineTo(x1 + ret + 3, foot); ctx.closePath(); ctx.clip();
  ctx.strokeStyle = rgba(ZN[2], 0.5); ctx.lineWidth = 1.2;
  for (let x = x0; x < x1 + ret; x += 6) { ctx.beginPath(); ctx.moveTo(x + (x - (x0 + x1) / 2) * 0.04, top); ctx.lineTo(x + (x - (x0 + x1) / 2) * 0.1, foot); ctx.stroke(); }
  ctx.restore();
  // stacks
  const r = rng(seed);
  for (let i = 0; i < stacks; i++) stack(ctx, x0 + 10 + i * ((x1 - x0 - 24) / Math.max(1, stacks - 1)) + r() * 4, top - 18, 14, 14, { pots: 3 });
  // dormers
  const wins = [];
  for (let i = 0; i < dormers; i++) {
    const cx = x0 + (x1 - x0) * (i + 0.5) / dormers, dw = 16, dh = h - 4;
    const dx = cx - dw / 2;
    ctx.fillStyle = rgba(OCC, 0.3); ctx.fillRect(dx + 2, top + 4, dw + 3, dh);
    ctx.fillStyle = formGrad(ctx, dx - 3, top, dx + dw + 3, foot, ['#FFF6E6', '#E8DCC6', '#B8A890']); rr(ctx, dx - 3, top + 4, dw + 6, dh - 1, 1); ctx.fill();
    // pediment
    ctx.fillStyle = '#F7EEDF'; ctx.beginPath(); ctx.moveTo(dx - 5, top + 5); ctx.lineTo(cx, top - 3); ctx.lineTo(dx + dw + 5, top + 5); ctx.closePath(); ctx.fill();
    ctx.fillStyle = rgba(OCC, 0.25); ctx.fillRect(dx - 3, top + 5, dw + 6, 2);
    const w = { x: dx + 2, y: top + 8, w: dw - 4, h: dh - 9 };
    drawWindow(ctx, w, { frame: '#F6EBD8', jamb: '#3A3A48' });
    wins.push(w);
  }
  // zinc gutter along the foot
  ctx.fillStyle = formGrad(ctx, x0, foot - 2, x0, foot + 3, ZN); ctx.fillRect(x0 - 4, foot - 2, x1 - x0 + ret + 8, 4);
  return wins;
}

/** A small flag on a mast (live layer helper). Pivot-relative coordinates. */
function flag(ctx, x, y, t, [c1, c2 = null], { w = 14, h = 8, reduced = false } = {}) {
  const tt = reduced ? 0 : t, wv = Math.sin(tt * 3.1 + x * 0.1) * 1.5;
  ctx.fillStyle = '#C9C9C9'; ctx.fillRect(x - 0.7, y - 1, 1.4, h + 14);
  ctx.fillStyle = c1;
  ctx.beginPath(); ctx.moveTo(x + 0.7, y); ctx.quadraticCurveTo(x + w / 2, y - 1 + wv, x + w, y + wv * 0.6); ctx.lineTo(x + w, y + h + wv * 0.6); ctx.quadraticCurveTo(x + w / 2, y + h - 1 + wv, x + 0.7, y + h); ctx.closePath(); ctx.fill();
  if (c2) { ctx.fillStyle = c2; ctx.fillRect(x + w * 0.36, y + 1 + wv * 0.5, w * 0.28, h - 2); }
}

/** Seeded pick. */
const pick = (arr, s) => arr[Math.abs(Math.floor(s)) % arr.length];

// ═══ CANADA ═══════════════════════════════════════════════════════

const BRICK = {
  red: ['#DE8A70', '#AE5440', '#6B2F2E'],
  dark: ['#C27A62', '#8E4436', '#552628'],
  buff: ['#F3D7A8', '#D7AF78', '#94704E'],
};
const PAINT = {
  lilac: ['#C7AEE3', '#8E70BA', '#54407E'],
  sea: ['#9FE0D2', '#46A596', '#246159'],
  mustard: ['#F8D888', '#DDA945', '#8E6A2A'],
  coral: ['#FFB39A', '#E46F55', '#93423E'],
  barn: ['#E2876E', '#B4493A', '#6E2A2E'],
  navy: ['#8EA6CF', '#45618F', '#273A5E'],
  sage: ['#C9DDB0', '#8DAA78', '#56704E'],
  white: ['#FFFDF6', '#E9E5DA', '#ABA79E'],
  cedar: ['#D9A27A', '#A8683F', '#64402F'],
};
const SHAKE = ['#9A9A72', '#6B6E4E', '#3E4636']; // mossy cedar shakes (Pacific)
const ASPHALT = ['#8C96A6', '#545E70', '#2E3646'];  // Maritime shingle roofs

// ── Pacific houses: damp red timber, board and batten, mossy shakes ──
function pacificHouse(ctx, P, a) {
  const name = nameOf(a), s = seedOf(a), city = cityOf(a);
  const bakery = /bakery/i.test(name), market = /market/i.test(name), wharf = /wharf/i.test(name);
  const WM = market ? MAT.steel : bakery ? PAINT.mustard : wharf ? pick([PAINT.sea, PAINT.coral, PAINT.mustard], s) : PAINT.cedar;
  const RM = market ? ROOF_MATS.graphite : bakery ? ROOF_MATS.teal : wharf ? ROOF_MATS.slate : SHAKE;
  if (market) wall(ctx, P, WM, 'board', s); // corrugated sheet reads as close battens
  else if (wharf || bakery) wall(ctx, P, WM, 'board', s);
  else { facade(ctx, P, WM, { seed: s, tex: (c, x0, y0, x1, y1, M, sd) => shingles(c, x0, y0, x1, y1, M, sd, { course: 10, wide: 13 }) }); }
  if (wharf) { // a floating home: the float and its dark waterline instead of a foundation
    ctx.fillStyle = formGrad(ctx, 0, P.base - 9, 0, P.base, MAT.driftwood); ctx.fillRect(P.x0 - 5, P.base - 9, P.x1 - P.x0 + 24, 9);
    ctx.fillStyle = rgba(INK, 0.35); ctx.fillRect(P.x0 - 5, P.base - 2, P.x1 - P.x0 + 24, 2);
    ctx.fillStyle = rgba(MAT.driftwood[2], 0.6); for (let x = P.x0; x < P.x1 + 14; x += 9) ctx.fillRect(x, P.base - 9, 1.2, 7);
  }
  for (const w of P.wins) drawWindow(ctx, w, { frame: market ? '#E9EEF0' : '#F6EBD8', jamb: '#3A2C30' });
  if (bakery || market) {
    const sw = P.shop;
    if (sw) {
      ctx.fillStyle = '#F6EBD8'; rr(ctx, sw.x - 4, sw.y - 4, sw.w + 8, sw.h + 8, 1.5); ctx.fill();
      ctx.fillStyle = formGrad(ctx, 0, sw.y, 0, sw.y + sw.h, MAT.glass, 0.34); ctx.fillRect(sw.x, sw.y, sw.w, sw.h);
      ctx.fillStyle = 'rgba(52,87,118,0.35)'; ctx.fillRect(sw.x, sw.y + sw.h * 0.5, sw.w, sw.h * 0.5);
      if (bakery) { // loaves on the sill inside
        for (let i = 0; i < 4; i++) { ctx.fillStyle = MAT.timber[i % 2 ? 1 : 0]; ctx.beginPath(); ctx.ellipse(sw.x + 6 + i * (sw.w - 12) / 3, sw.y + sw.h - 4, 4.5, 2.6, 0, 0, Math.PI * 2); ctx.fill(); }
      }
      ctx.fillStyle = '#F6EBD8'; ctx.fillRect(sw.x + sw.w / 2 - 1.5, sw.y, 3, sw.h);
    }
  }
  door(ctx, P, { color: bakery ? ['#7FD6CC', '#2E9C94', '#1D625E'] : market ? ['#F7A77E', '#D0663F', '#8E3B36'] : ['#8EA6CF', '#45618F', '#273A5E'], glass: bakery || market });
  if (bakery) awning(ctx, P.shop.x - 6, P.shop.y - 15, P.shop.w + 12, 10, ['#2E9C94', '#F6EBD8'], { stripes: 6, lift: 2 });
  // front gable, wide eaves: rain country
  gableFront(ctx, P, RM, mix3(WM, '#FFFFFF', 0.12), { L: 0, R: P.W, apex: P.ridge, depth: 20, seams: market ? 'seam' : 'shingle', seed: s,
    barge: market ? ['#C9D2DA', '#5E6A78'] : bakery ? ['#F6EBD8', '#B8A88E'] : ['#C99A6E', '#6E4432'] });
  // a gable vent or attic window
  const ay = (P.ridge + P.eave) / 2 + 6;
  if (market) { // the market's big sign board across the gable
    ctx.fillStyle = '#B4493A'; rr(ctx, P.W / 2 - 34, ay - 7, 68, 14, 2); ctx.fill();
    ctx.fillStyle = '#FFE8B2'; ctx.fillRect(P.W / 2 - 26, ay - 1.5, 52, 3);
  } else {
    drawWindow(ctx, { x: P.W / 2 - 8, y: ay - 8, w: 16, h: 16 }, { frame: '#F6EBD8', jamb: '#3A2C30' });
  }
  // moss on the shakes: soft clumps along the lower courses
  if (RM === SHAKE) { const r = rng(s); for (let i = 0; i < 7; i++) { ctx.fillStyle = rgba('#6FA05A', 0.35); ctx.beginPath(); ctx.ellipse(8 + r() * (P.W / 2 - 16), P.eave - 6 - r() * 16, 5 + r() * 4, 2.5, -0.5, 0, Math.PI * 2); ctx.fill(); } }
}
function mix3(M, c, t) { return M.map((x) => mix(x, c, t)); }

// ── Maritime houses: saturated clapboard, white trim, steep dark shingle gables ──
function maritimeHouse(ctx, P, a) {
  const name = nameOf(a), s = seedOf(a), city = cityOf(a);
  const farm = /magnetic/i.test(name);
  const WM = farm ? PAINT.barn : pick([PAINT.barn, PAINT.mustard, PAINT.navy, PAINT.sea, PAINT.sage], s + (a.variant || 0));
  wall(ctx, P, WM, 'siding', s);
  // white corner boards and frieze
  ctx.fillStyle = '#FFFDF6'; ctx.fillRect(P.x0, P.eave, 5, P.base - P.eave - 7); ctx.fillRect(P.x1 - 5, P.eave, 5, P.base - P.eave - 7);
  ctx.fillStyle = '#E9E5DA'; ctx.fillRect(P.x0, P.eave + 2, P.x1 - P.x0, 5);
  for (const w of P.wins) { shutters(ctx, w, farm ? PAINT.white : ['#4A5A66', '#2E3A46', '#1A222C']); drawWindow(ctx, w, { frame: '#FFFDF6', jamb: '#3A2C30' }); }
  door(ctx, P, { color: farm ? ['#FFFDF6', '#E9E5DA', '#ABA79E'] : pick([['#E4434E', '#B4313D', '#6E2030'], ['#2F6E66', '#1D4A48', '#122E2E'], ['#F8D888', '#DDA945', '#8E6A2A']], s) });
  if (farm) {
    // a gambrel barn roof: the gable steepens at the knees
    gableFront(ctx, P, ROOF_MATS.graphite, PAINT.barn, { L: 0, R: P.W, apex: P.ridge, depth: 18, seams: 'shingle', seed: s, barge: ['#FFFDF6', '#C9C5BA'] });
    const cx = P.W / 2, hy = (P.ridge + P.eave) / 2 + 8;
    ctx.fillStyle = '#FFFDF6'; rr(ctx, cx - 12, hy - 9, 24, 18, 1); ctx.fill();
    ctx.fillStyle = '#6E2A2E'; ctx.fillRect(cx - 10, hy - 7, 20, 14);
    ctx.strokeStyle = '#FFFDF6'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(cx - 10, hy - 7); ctx.lineTo(cx + 10, hy + 7); ctx.moveTo(cx + 10, hy - 7); ctx.lineTo(cx - 10, hy + 7); ctx.stroke();
  } else {
    gableFront(ctx, P, ASPHALT, mix3(WM, '#FFFFFF', 0.1), { L: 0, R: P.W, apex: P.ridge, depth: 22, seams: 'shingle', seed: s, barge: ['#FFFDF6', '#C9C5BA'],
      gableTex: (c, L, ap, R, ev) => { for (let y = ap + 8; y < ev; y += 7) { c.fillStyle = rgba(WM[2], 0.3); c.fillRect(L, y, R - L, 1.3); } } });
    const ay = (P.ridge + P.eave) / 2 + 7;
    drawWindow(ctx, { x: P.W / 2 - 7, y: ay - 9, w: 14, h: 18 }, { frame: '#FFFDF6', jamb: '#3A2C30' });
  }
}
function naRegionalPlan(a, r) {
  const P = plan(a, { roofH: a.h >= 3 ? 58 : 46 });
  const name = nameOf(a);
  P.wins = windowRow(P, P.eave + Math.round((P.base - P.eave) * (a.h >= 3 ? 0.2 : 0.16)), { gap: 70, h: a.h >= 3 ? 34 : 28 });
  if (!P.wins.length) P.wins = [{ x: P.x0 + 14, y: P.eave + 12, w: 27, h: 28 }];
  if (r === 'pacific' && /bakery|market/i.test(name)) {
    const left = P.wins.filter((w) => w.x < P.doorCx);
    P.wins = P.wins.filter((w) => w.x > P.doorCx);
    const sw = { x: P.x0 + 12, y: P.eave + 26, w: Math.max(34, P.doorCx - P.doorW / 2 - P.x0 - 30), h: 30, kind: 'shop' };
    if (left.length || a.w >= 3) { P.shop = sw; P.wins.unshift(sw); } else P.shop = null;
  }
  return P;
}

// The 'na' style: Ottawa keeps the approved style-key houses; the Pacific and
// the Maritimes get their own timber, colour and roof shape.
{
  const ottawa = NA_OTTAWA;
  const regional = (a) => { const r = regionOf(a); return r === 'pacific' || r === 'maritimes' ? r : null; };
  registerBuildingStyle('na', {
    windows(a) { const r = regional(a); if (!r) return ottawa.windows(a); const P = naRegionalPlan(a, r); return rel(P, P.wins); },
    draw(ctx, a) {
      const r = regional(a); if (!r) return ottawa.draw(ctx, a);
      const P = naRegionalPlan(a, r);
      (r === 'pacific' ? pacificHouse : maritimeHouse)(ctx, P, a);
      return { windows: rel(P, P.wins) };
    },
    emissive(ctx, a) {
      const r = regional(a); if (!r) return ottawa.emissive(ctx, a);
      const P = naRegionalPlan(a, r); const lit = litSet(a.b, P.wins, 961);
      P.wins.forEach((w, i) => { if (lit[i] || w.kind === 'shop') litAny(ctx, w, i + seedOf(a)); });
    },
  });
}

// ── 'brick': Gastown warehouses, Kensington bay-and-gables, Montréal plexes ──
function brickPlan(a) {
  const city = cityOf(a), name = nameOf(a);
  const kind = /bagel/i.test(name) ? 'bakery' : /old port/i.test(name) ? 'port' : city === 'montreal' ? 'plex' : city === 'toronto' ? 'kensington' : 'gastown';
  const tall = a.h >= 3;
  const wallH = kind === 'plex' ? (tall ? 150 : 118) : kind === 'gastown' ? (tall ? 150 : 110) : kind === 'kensington' ? (tall ? 118 : 90) : 86;
  const P = plan(a, { wallH, roofH: kind === 'kensington' ? 40 : 18 });
  P.kind = kind;
  if (kind === 'plex') {
    P.balc = P.eave + Math.round(wallH * 0.47);
    const up = windowRow(P, P.eave + 18, { w: 22, h: 32, gap: 44, skipDoor: false });
    const flip = P.doorCx > P.W / 2 + 8;
    const mid = windowRow(P, P.balc - 40, { w: 22, h: 32, gap: 44, skipDoor: false }).map((w, i, arr) => (i === (flip ? 0 : arr.length - 1) ? { ...w, door: true, h: 38, y: w.y - 2 } : w));
    const low = windowRow(P, P.balc + 16, { w: 22, h: 30, gap: 44 });
    P.wins = [...up, ...mid.filter((w) => !w.door), ...low];
    P.upDoor = mid.find((w) => w.door);
  } else if (kind === 'gastown') {
    const rows = []; for (let y = P.eave + 16; y < P.base - 70; y += 40) rows.push(...windowRow(P, y, { w: 18, h: 28, gap: 30, skipDoor: false }).map((w) => ({ ...w, kind: 'arch' })));
    P.shop = { x: P.x0 + 10, y: P.base - 58, w: P.x1 - P.x0 - 20, h: 40 };
    P.wins = [...rows];
  } else if (kind === 'kensington') {
    P.bay = { x: P.x0 + 8, w: 40 };
    P.wins = [{ x: P.bay.x + 6, y: P.eave + 16, w: 28, h: 30 }, { x: P.bay.x + 6, y: P.eave + 64, w: 28, h: 30 }];
    if (tall) P.wins.push({ x: P.x1 - 40, y: P.eave + 16, w: 24, h: 30 });
  } else {
    P.shop = { x: P.x0 + 8, y: P.eave + 26, w: P.doorCx - P.doorW / 2 - P.x0 - 22, h: 34, kind: 'shop' };
    P.wins = [P.shop, ...windowRow(P, P.eave + 22, { w: 20, h: 28, gap: 60 }).filter((w) => w.x > P.doorCx)];
  }
  return P;
}
defineStyle('brick', {
  pf: brickPlan, salt: 971,
  paint(ctx, P, a) {
    const s = seedOf(a), k = P.kind;
    const M = k === 'kensington' ? pick([PAINT.lilac, PAINT.sea, PAINT.mustard, PAINT.coral], s + (a.variant || 0))
      : k === 'port' ? WALL_MATS.granite : k === 'gastown' ? BRICK.dark : BRICK.red;
    const tex = k === 'kensington' ? (c, x0, y0, x1, y1, m, sd) => brickwork(c, x0, y0, x1, y1, m, sd, { course: 6 })
      : k === 'port' ? (c, x0, y0, x1, y1, m, sd) => ashlar(c, x0, y0, x1, y1, m, sd, { course: 14, len: 26 })
        : (c, x0, y0, x1, y1, m, sd) => brickwork(c, x0, y0, x1, y1, m, sd);
    facade(ctx, P, M, { seed: s, tex });
    if (k === 'plex') {
      for (const w of P.wins) { drawWindow(ctx, w, { frame: '#F4ECDC', jamb: '#3A2C30' }); ctx.fillStyle = '#E9DCC8'; ctx.fillRect(w.x - 4, w.y - 6, w.w + 8, 4); }
      // the second-floor gallery and its door
      const d = P.upDoor;
      if (d) { ctx.fillStyle = '#F4ECDC'; ctx.fillRect(d.x - 4, d.y - 4, d.w + 8, d.h + 4); ctx.fillStyle = formGrad(ctx, d.x, d.y, d.x + d.w, d.y + d.h, ['#8FC7A2', '#3F8A63', '#22533E']); ctx.fillRect(d.x, d.y, d.w, d.h); ctx.fillStyle = formGrad(ctx, 0, d.y + 3, 0, d.y + 14, MAT.glass, 0.34); ctx.fillRect(d.x + 4, d.y + 4, d.w - 8, 11); }
      door(ctx, P, { color: ['#8FC7A2', '#3F8A63', '#22533E'] });
      balcony(ctx, P.x0 + 2, P.balc, P.x1 - P.x0 + 10, { iron: '#25303A', h: 13 });
      // the outdoor staircase: an iron stringer curving from the pavement up to the gallery
      const flip = P.doorCx > P.W / 2 + 8; const sx0 = flip ? P.x0 + 14 : P.x1 - 4, sx1 = flip ? P.x0 + 50 : P.x1 - 40, y0 = P.base - 6, y1 = P.balc;
      const n = 11;
      for (let i = 0; i <= n; i++) { // treads, front-lit, small occlusion beneath each
        const t = i / n, x = sx0 - (sx0 - sx1) * (t * t * 0.5 + t * 0.5), y = y0 - (y0 - y1) * t;
        ctx.fillStyle = rgba(OCC, 0.25); ctx.fillRect(x - 10, y + 1.5, 20, 2);
        ctx.fillStyle = formGrad(ctx, x - 10, y - 2, x + 10, y + 1, ['#7A848E', '#4E5862', '#2A323A']); ctx.fillRect(x - 10, y - 2, 20, 3);
      }
      ctx.strokeStyle = '#25303A'; ctx.lineWidth = 2;
      for (const off of [-11, 11]) { ctx.beginPath(); ctx.moveTo(sx0 + off, y0); ctx.bezierCurveTo(sx0 + off, y0 - (y0 - y1) * 0.5, sx1 + off + 10, y1 + 12, sx1 + off, y1); ctx.stroke(); }
      ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(sx0 + 11, y0 - 14); ctx.bezierCurveTo(sx0 + 11, y0 - 14 - (y0 - y1) * 0.5, sx1 + 21, y1, sx1 + 11, y1 - 13); ctx.stroke();
      for (let i = 1; i < n; i += 2) { const t = i / n, x = sx0 - (sx0 - sx1) * (t * t * 0.5 + t * 0.5) + 11, y = y0 - (y0 - y1) * t; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 13); ctx.stroke(); }
      // pressed-tin cornice, flat roof
      cornice(ctx, P.x0, P.x1, P.eave - 2, ['#8A96A4', '#55606E', '#2E3642'], { h: 10 });
      flatTop(ctx, P.x0, P.x1, P.eave - 2, { depth: 12, M: ['#C9C3BB', '#8F8880', '#5E5852'], coping: ['#8A96A4', '#55606E', '#2E3642'] });
    } else if (k === 'gastown') {
      for (const w of P.wins) { drawWindow(ctx, w, { arch: true, frame: '#E9D8BC', jamb: '#2E2630' }); }
      // the shopfront: dark green frame, big panes, a sign board
      const sh = P.shop;
      ctx.fillStyle = '#1F4A3E'; ctx.fillRect(sh.x - 4, sh.y - 12, sh.w + 8, sh.h + 12);
      ctx.fillStyle = '#C9A13E'; ctx.fillRect(sh.x, sh.y - 9, sh.w, 1.5);
      ctx.fillStyle = formGrad(ctx, 0, sh.y, 0, sh.y + sh.h, MAT.glass, 0.34); ctx.fillRect(sh.x, sh.y, sh.w, sh.h - 8);
      ctx.fillStyle = '#1F4A3E'; for (let x = sh.x + sh.w / 4; x < sh.x + sh.w - 4; x += sh.w / 4) ctx.fillRect(x - 1.5, sh.y, 3, sh.h);
      door(ctx, P, { color: ['#5E9A7A', '#2E6A50', '#1A3E30'], glass: true });
      cornice(ctx, P.x0, P.x1, P.eave - 4, ['#B98A6E', '#7E4A3A', '#4A2828'], { h: 11 });
      flatTop(ctx, P.x0, P.x1, P.eave - 4, { depth: 12 });
    } else if (k === 'kensington') {
      // the two-storey bay on the left, then the rest
      const B = P.bay;
      ctx.fillStyle = rgba(OCC, 0.25); ctx.fillRect(B.x + B.w, P.eave + 6, 6, P.base - P.eave - 13);
      ctx.fillStyle = formGrad(ctx, B.x, P.eave, B.x + B.w, P.base, mix3(M, '#FFFFFF', 0.08)); ctx.fillRect(B.x, P.eave + 4, B.w, P.base - P.eave - 11);
      ctx.fillStyle = rgba(M[2], 0.45); ctx.fillRect(B.x + B.w - 7, P.eave + 4, 7, P.base - P.eave - 11);
      for (const w of P.wins) drawWindow(ctx, w, { frame: '#FFFDF6', jamb: '#3A2C30' });
      ctx.fillStyle = '#FFFDF6'; ctx.fillRect(B.x - 2, P.eave + 54, B.w + 4, 5);
      door(ctx, P, { color: pick([['#E4434E', '#B4313D', '#6E2030'], ['#2F6E66', '#1D4A48', '#122E2E'], ['#F8D888', '#DDA945', '#8E6A2A']], s + 1) });
      // gingerbread bargeboards: white, with drops
      gableFront(ctx, P, ROOF_MATS.slate, mix3(M, '#FFFFFF', 0.1), { L: P.x0 - 6, R: P.x1 + 20, apex: P.ridge, depth: 16, seams: 'shingle', seed: s, barge: ['#FFFDF6', '#D9D4C8'], bargeW: 6 });
      const cx = (P.x0 + P.x1 + 14) / 2, hy = (P.ridge + P.eave) / 2 + 9;
      ctx.fillStyle = '#FFFDF6'; for (let i = -3; i <= 3; i++) { if (!i) continue; const x = cx + i * 9, y = P.ridge + Math.abs(x - cx) * ((P.eave - P.ridge) / ((P.x1 + 26 - P.x0) / 2)) + 9; ctx.beginPath(); ctx.arc(x, y, 2.2, 0, Math.PI * 2); ctx.fill(); }
      drawWindow(ctx, { x: cx - 7, y: hy - 9, w: 14, h: 17, kind: 'arch' }, { arch: true, frame: '#FFFDF6', jamb: '#3A2C30' });
    } else { // the bagel bakery and the Old Port warehouse
      const sh = P.shop;
      for (const w of P.wins) if (w !== sh) drawWindow(ctx, w, { frame: '#F4ECDC', jamb: '#3A2C30', arch: k === 'port' });
      ctx.fillStyle = k === 'port' ? '#3A4A5A' : '#2A1E1A'; ctx.fillRect(sh.x - 4, sh.y - 4, sh.w + 8, sh.h + 8);
      ctx.fillStyle = formGrad(ctx, 0, sh.y, 0, sh.y + sh.h, MAT.glass, 0.34); ctx.fillRect(sh.x, sh.y, sh.w, sh.h);
      if (k === 'bakery') { // the wood oven's mouth inside, bagels on a board
        ctx.fillStyle = 'rgba(70,40,30,0.55)'; ctx.fillRect(sh.x, sh.y + sh.h * 0.45, sh.w, sh.h * 0.55);
        ctx.fillStyle = '#E8823A'; ctx.beginPath(); ctx.ellipse(sh.x + sh.w * 0.35, sh.y + sh.h * 0.72, 7, 4.5, 0, Math.PI, 0); ctx.fill();
        for (let i = 0; i < 3; i++) { ctx.strokeStyle = MAT.timber[1]; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.ellipse(sh.x + sh.w * 0.62 + i * 6, sh.y + sh.h - 5, 2.6, 1.8, 0, 0, Math.PI * 2); ctx.stroke(); }
      }
      ctx.fillStyle = k === 'port' ? '#3A4A5A' : '#2A1E1A'; ctx.fillRect(sh.x + sh.w / 2 - 1.5, sh.y, 3, sh.h);
      door(ctx, P, { color: k === 'port' ? ['#8EA6CF', '#45618F', '#273A5E'] : ['#E4434E', '#B4313D', '#6E2030'] });
      if (k === 'bakery') {
        awning(ctx, sh.x - 6, sh.y - 15, sh.w + 12, 10, ['#B4313D', '#F6EBD8'], { stripes: 5 });
        // a hanging sign: a sesame ring on a board
        const hx = P.doorCx + P.doorW / 2 + 12, hy = P.eave + 12;
        ctx.strokeStyle = '#25303A'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(hx - 8, hy - 4); ctx.lineTo(hx + 10, hy - 4); ctx.stroke();
        ctx.fillStyle = '#F6EBD8'; rr(ctx, hx - 6, hy, 16, 14, 2); ctx.fill();
        ctx.strokeStyle = '#C98A44'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(hx + 2, hy + 7, 3.6, 0, Math.PI * 2); ctx.stroke();
      }
      cornice(ctx, P.x0, P.x1, P.eave - 4, k === 'port' ? ['#E9ECEC', '#B8BEC2', '#7A848C'] : ['#B98A6E', '#7E4A3A', '#4A2828'], { h: 9 });
      flatTop(ctx, P.x0, P.x1, P.eave - 4, { depth: 11 });
      if (k === 'port') { const r = rng(s); flag(ctx, P.x1 - 6, P.eave - 40, 0, ['#2F62B8']); }
    }
  },
  glow(ctx, P) { if (P.kind === 'bakery') { const sh = P.shop; ctx.fillStyle = '#FFB15A'; ctx.beginPath(); ctx.ellipse(sh.x + sh.w * 0.35, sh.y + sh.h * 0.72, 7, 4.5, 0, Math.PI, 0); ctx.fill(); } },
});

// ── glass towers: Vancouver green glass with the North Shore snow in it,
// Toronto's cool lake glass (one gold), New York setbacks, crowns and tanks ──
const GLASS = {
  vancouver: ['#BFE9DE', '#5FA89A', '#24524E'],
  lake: ['#C9DDEE', '#6C8FB0', '#2C4766'],
  slate: ['#8C99AA', '#46546A', '#1E2836'],
  gold: ['#F6DC9E', '#C49A4A', '#6E4E26'],
  nyglass: ['#C2CEE6', '#6879A0', '#2A3454'],
};
function towerTop(a) {
  const r = regionOf(a), v = a.variant || 0, h = tileHash(a.b?.x || 0, a.b?.y || 0, 403);
  if (r === 'pacific') return a.w >= 3 ? 110 + Math.round(h * 30) : 80;
  if (r === 'newyork') return v === 1 ? 24 : 50 + Math.round(h * 50);
  return 92 + v * 18 + Math.round(h * 24);
}
function glassPlan(a) {
  const top = towerTop(a), r = regionOf(a), v = a.variant || 0;
  const P = plan(a, { extraTop: top, wallH: a.h * 64 + top - 20, roofH: 0 });
  P.region = r; P.top = top;
  P.kind = r === 'newyork' ? (v === 1 ? 'brownstone' : v === 2 ? 'deco' : 'setback') : 'glass';
  P.M = r === 'pacific' ? GLASS.vancouver : r === 'newyork' ? GLASS.nyglass : v === 2 ? GLASS.gold : v === 1 ? GLASS.slate : GLASS.lake;
  P.floor = P.kind === 'brownstone' ? 34 : 14;
  // setback tiers (NY): the front steps back twice
  P.tiers = P.kind === 'setback' || P.kind === 'deco' ? [[P.x0, P.x1, P.base, P.eave + Math.round((P.base - P.eave) * 0.42)], [P.x0 + 14, P.x1 - 12, null, P.eave + Math.round((P.base - P.eave) * 0.16)], [P.x0 + 28, P.x1 - 24, null, P.eave]] : [[P.x0, P.x1, P.base, P.eave]];
  for (let i = 1; i < P.tiers.length; i++) P.tiers[i][2] = P.tiers[i - 1][3];
  P.wins = [];
  if (P.kind === 'brownstone') {
    for (let y = P.eave + 16; y < P.base - 60; y += P.floor) P.wins.push(...windowRow(P, y, { w: 18, h: 24, gap: 30, skipDoor: false }));
  } else {
    const r2 = rng(seedOf(a));
    for (const [x0, x1, b, t] of P.tiers) for (let y = b - 24; y > t + 6; y -= P.floor) if (r2() < 0.5) P.wins.push({ x: x0 + 4, y: y - P.floor + 4, w: x1 - x0 - 8, h: P.floor - 7, kind: 'strip' });
  }
  return P;
}
/** A tower's street entrance: a glass lobby bay under a thin canopy (no house steps). */
function lobby(ctx, P, [cl, cd], { w = 46, h = 30 } = {}) {
  const x = P.doorCx - w / 2, y = P.base - 7 - h;
  ctx.fillStyle = '#2A3446'; ctx.fillRect(x - 2, y - 2, w + 4, h + 2);
  ctx.fillStyle = formGrad(ctx, 0, y, 0, y + h, MAT.glass, 0.34); ctx.fillRect(x, y, w, h);
  ctx.fillStyle = 'rgba(52,87,118,0.4)'; ctx.fillRect(x, y + h * 0.5, w, h * 0.5);
  ctx.fillStyle = '#2A3446'; for (let k = 1; k < 4; k++) ctx.fillRect(x + (w * k) / 4 - 1, y, 2, h);
  ctx.fillStyle = MAT.brass[1]; ctx.fillRect(x + w / 2 - 4, y + h * 0.55, 2, 6); ctx.fillRect(x + w / 2 + 2, y + h * 0.55, 2, 6);
  ctx.fillStyle = rgba(OCC, 0.35); ctx.fillRect(x - 6, y + 2, w + 12, 4);
  ctx.fillStyle = formGrad(ctx, x - 8, y - 6, x + w + 8, y, [mix(cl, '#FFFFFF', 0.3), cl, cd]); ctx.fillRect(x - 8, y - 6, w + 16, 5);
  ctx.fillStyle = formGrad(ctx, 0, P.base - 7, 0, P.base, ['#E9E4DA', '#C4BCAE', '#8E867A']); ctx.fillRect(x - 6, P.base - 7, w + 12, 7);
}
function curtainWall(ctx, x0, x1, top, base, M, { floor = 14, mull = 16, ret = 14, seed = 1, mountains = false, spandrel = null } = {}) {
  // the return
  ctx.fillStyle = formGrad(ctx, x1, top, x1 + ret, base, [M[1], M[2], mix(M[2], INK, 0.35)]); ctx.fillRect(x1, top + 3, ret, base - top - 3);
  // the front: sky in the upper part, the street's dark below
  const g = ctx.createLinearGradient(0, top, 0, base);
  g.addColorStop(0, mix(M[0], '#CBE9FF', 0.3)); g.addColorStop(0.42, M[0]); g.addColorStop(0.56, M[1]); g.addColorStop(1, mix(M[1], M[2], 0.55));
  ctx.fillStyle = g; ctx.fillRect(x0, top, x1 - x0, base - top);
  // a broad diagonal sky reflection, then (Vancouver) the snow ridge reflected across
  ctx.save(); ctx.beginPath(); ctx.rect(x0, top, x1 - x0, base - top); ctx.clip();
  ctx.fillStyle = 'rgba(235,248,255,0.16)'; ctx.beginPath(); ctx.moveTo(x0, top + (base - top) * 0.15); ctx.lineTo(x0 + (x1 - x0) * 0.7, top); ctx.lineTo(x1, top); ctx.lineTo(x0, top + (base - top) * 0.55); ctx.closePath(); ctx.fill();
  if (mountains) {
    const my = top + (base - top) * 0.36, r = rng(seed);
    ctx.fillStyle = rgba('#E6F2F6', 0.42); ctx.beginPath(); ctx.moveTo(x0, my + 10);
    for (let x = x0; x <= x1 + 4; x += 10) ctx.lineTo(x, my - r() * 14 + (x % 20 ? 4 : 0));
    ctx.lineTo(x1, my + 14); ctx.closePath(); ctx.fill();
    ctx.fillStyle = rgba('#3E6A66', 0.3); ctx.fillRect(x0, my + 10, x1 - x0, 6);
  }
  // floor slabs and mullions
  for (let y = base - 10; y > top; y -= floor) { ctx.fillStyle = spandrel || rgba(M[2], 0.55); ctx.fillRect(x0, y - 2, x1 - x0 + ret, 2.4); }
  ctx.fillStyle = rgba('#F4FAFA', 0.35); for (let x = x0 + mull; x < x1; x += mull) ctx.fillRect(x, top, 1.4, base - top);
  ctx.restore();
  // lit left edge, roof slab
  ctx.fillStyle = rgba('#F4FAFA', 0.5); ctx.fillRect(x0, top, 2, base - top);
}
defineStyle('glass', {
  size: sized(towerTop), pf: glassPlan, salt: 983,
  paint(ctx, P, a) {
    const s = seedOf(a);
    if (P.kind === 'brownstone') {
      // a New York brownstone: four storeys of chocolate sandstone, a high stoop, a heavy cornice, fire escape
      const M = ['#B98A72', '#7E5240', '#4A2E28'];
      facade(ctx, P, M, { seed: s, tex: (c, x0, y0, x1, y1, m, sd) => ashlar(c, x0, y0, x1, y1, m, sd, { course: 10, len: 40 }) });
      for (const w of P.wins) { drawWindow(ctx, w, { frame: '#D9BBA0', jamb: '#2E2024' }); ctx.fillStyle = '#9A6A54'; ctx.fillRect(w.x - 5, w.y - 7, w.w + 10, 4); }
      // fire escape: platforms, ladders, slatted iron, on the right bay
      const fx = P.x1 - 40;
      for (let y = P.eave + 46; y < P.base - 70; y += P.floor) {
        ctx.fillStyle = rgba(OCC, 0.25); ctx.fillRect(fx, y + 2, 40, 4);
        ctx.fillStyle = '#2A2E38'; ctx.fillRect(fx - 2, y - 1, 42, 3);
        ctx.strokeStyle = '#2A2E38'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(fx - 2, y - 11); ctx.lineTo(fx + 40, y - 11);
        for (let x = fx; x <= fx + 40; x += 4) { ctx.moveTo(x, y - 11); ctx.lineTo(x, y); }
        ctx.moveTo(fx + 6, y); ctx.lineTo(fx + 18, y + P.floor - 1); ctx.moveTo(fx + 9, y); ctx.lineTo(fx + 21, y + P.floor - 1); ctx.stroke();
      }
      door(ctx, P, { color: ['#5E4A3A', '#3A2A20', '#22160F'] });
      // the stoop's iron rails
      ctx.strokeStyle = '#2A2E38'; ctx.lineWidth = 1.5;
      for (const sx of [-1, 1]) { const x = P.doorCx + sx * (P.doorW / 2 + 12); ctx.beginPath(); ctx.moveTo(x, P.H - 2); ctx.lineTo(x, P.sill - 16); ctx.stroke(); }
      cornice(ctx, P.x0, P.x1, P.eave - 6, ['#8E6A58', '#5E3E32', '#33201C'], { h: 14 });
      flatTop(ctx, P.x0, P.x1, P.eave - 6, { depth: 10 });
      return;
    }
    const M = P.M;
    P.tiers.forEach(([x0, x1, b, t], i) => {
      if (P.kind === 'deco') {
        const SM = ['#F1DFC2', '#CDB08A', '#8A6E54'];
        facade(ctx, { ...P, x0, x1, eave: t, base: b }, SM, { seed: s + i, found: i === 0, x0, x1, top: t, base: b, occ: 6, tex: (c, xa, ya, xb, yb, m) => { for (let x = xa + 8; x < xb - 12; x += 9) { c.fillStyle = rgba(m[2], 0.35); c.fillRect(x, ya + 3, 3, yb - ya - 6); } } });
        ctx.fillStyle = rgba(GLASS.nyglass[2], 0.5); for (let y = b - 18; y > t + 6; y -= 14) for (let x = x0 + 9; x < x1 - 9; x += 9) ctx.fillRect(x + 3, y - 8, 5, 8);
      } else curtainWall(ctx, x0, x1, t, b, M, { floor: P.floor, seed: s + i, mountains: P.region === 'pacific', mull: P.region === 'newyork' ? 12 : 16 });
      // each setback's flat roof shows
      if (i < P.tiers.length - 1) { ctx.fillStyle = formGrad(ctx, x0, t - 6, x1, t, ['#C8CDD4', '#9AA2AC', '#6A727C']); ctx.fillRect(x0 - 1, t - 5, x1 - x0 + 16, 6); }
    });
    // street level: a dark lobby band and the door
    ctx.fillStyle = 'rgba(30,38,52,0.55)'; ctx.fillRect(P.x0, P.base - 26, P.x1 - P.x0, 19);
    lobby(ctx, P, P.kind === 'deco' ? ['#C9A13E', '#8A6A3A'] : ['#C9D2DA', '#5E6A78']);
    const [tx0, tx1, , tt] = P.tiers[P.tiers.length - 1];
    flatTop(ctx, tx0, tx1, tt, { depth: 10, M: ['#C8CDD4', '#9AA2AC', '#6A727C'] });
    if (P.kind === 'deco') { // a stepped crown and a needle
      const cx = (tx0 + tx1 + 14) / 2;
      for (let k = 0; k < 3; k++) { const hw = (tx1 - tx0) / 2 - 6 - k * 9; ctx.fillStyle = formGrad(ctx, cx - hw, tt - 14 - k * 12, cx + hw, tt - k * 12, ['#F6E6CC', '#D1B48E', '#8A6E54']); ctx.fillRect(cx - hw, tt - 12 - k * 12, hw * 2, 13); ctx.fillStyle = rgba('#8A6E54', 0.6); ctx.fillRect(cx + hw - 4, tt - 12 - k * 12, 4, 13); }
      ctx.fillStyle = '#C9CDD4'; ctx.beginPath(); ctx.moveTo(cx - 2, tt - 48); ctx.lineTo(cx, tt - 78); ctx.lineTo(cx + 2, tt - 48); ctx.fill();
    } else if (P.region === 'newyork') { // the rooftop water tank on its stilts
      const wx = tx0 + 14, wy = tt - 8;
      ctx.strokeStyle = '#3A3A44'; ctx.lineWidth = 1.5; ctx.beginPath(); for (const x of [wx + 2, wx + 16]) { ctx.moveTo(x, wy); ctx.lineTo(x, wy - 10); } ctx.stroke();
      ctx.fillStyle = cylGrad(ctx, wx - 2, wx + 20, MAT.timber); ctx.fillRect(wx - 2, wy - 30, 22, 20);
      ctx.fillStyle = rgba(MAT.timber[2], 0.7); for (const y of [wy - 26, wy - 19, wy - 13]) ctx.fillRect(wx - 2, y, 22, 1.2);
      ctx.fillStyle = '#5A5A62'; ctx.beginPath(); ctx.moveTo(wx - 4, wy - 30); ctx.lineTo(wx + 9, wy - 40); ctx.lineTo(wx + 22, wy - 30); ctx.closePath(); ctx.fill();
    } else { // mechanical penthouse
      ctx.fillStyle = formGrad(ctx, tx0 + 20, tt - 20, tx1 - 10, tt - 8, ['#D9DCD6', '#A9ADAE', '#6C747C']); ctx.fillRect(tx0 + 18, tt - 20, (tx1 - tx0) * 0.5, 12);
      ctx.fillStyle = rgba(INK, 0.3); for (let x = tx0 + 22; x < tx0 + 18 + (tx1 - tx0) * 0.5; x += 4) ctx.fillRect(x, tt - 18, 1.5, 8);
    }
  },
});

// ── a dome on a drum: copper ribs, lit left, lantern and finial ──
function dome(ctx, cx, base, rw, rh, CU, { drum = 16, drumM = WALL_MATS.granite, finial = '#E2B64A', ribs = 6, lantern = true, lights = null } = {}) {
  // drum with pilasters and small windows
  ctx.fillStyle = cylGrad(ctx, cx - rw * 0.82, cx + rw * 0.82, drumM); ctx.fillRect(cx - rw * 0.82, base - drum, rw * 1.64, drum);
  ctx.fillStyle = rgba(drumM[2], 0.5); for (let k = -3; k <= 3; k++) ctx.fillRect(cx + k * rw * 0.22 - 1, base - drum + 2, 2, drum - 3);
  ctx.fillStyle = drumM[0]; ctx.fillRect(cx - rw * 0.88, base - drum - 3, rw * 1.76, 3.5);
  const y0 = base - drum - 2;
  ctx.beginPath(); ctx.moveTo(cx - rw, y0); ctx.bezierCurveTo(cx - rw, y0 - rh * 0.75, cx - rw * 0.45, y0 - rh, cx, y0 - rh); ctx.bezierCurveTo(cx + rw * 0.45, y0 - rh, cx + rw, y0 - rh * 0.75, cx + rw, y0); ctx.closePath();
  const g = ctx.createRadialGradient(cx - rw * 0.42, y0 - rh * 0.78, 1, cx - rw * 0.1, y0 - rh * 0.4, rw * 1.3);
  g.addColorStop(0, CU[0]); g.addColorStop(0.54, CU[1]); g.addColorStop(1, CU[2]); ctx.fillStyle = g; ctx.fill();
  ctx.save(); ctx.clip();
  ctx.strokeStyle = rgba(CU[2], 0.55); ctx.lineWidth = 1.4;
  for (let k = 1; k < ribs; k++) { const t = k / ribs, x = cx - rw + 2 * rw * t; ctx.beginPath(); ctx.moveTo(x, y0); ctx.quadraticCurveTo(cx + (x - cx) * 0.75, y0 - rh * 0.8, cx, y0 - rh); ctx.stroke(); }
  ctx.restore();
  if (lantern) {
    const lw = rw * 0.24, ly = y0 - rh;
    ctx.fillStyle = cylGrad(ctx, cx - lw, cx + lw, drumM); ctx.fillRect(cx - lw, ly - lw * 1.4, lw * 2, lw * 1.4 + 1);
    ctx.fillStyle = CU[1]; ctx.beginPath(); ctx.moveTo(cx - lw - 1.5, ly - lw * 1.4); ctx.quadraticCurveTo(cx, ly - lw * 2.8, cx + lw + 1.5, ly - lw * 1.4); ctx.closePath(); ctx.fill();
    ctx.fillStyle = finial; ctx.fillRect(cx - 0.9, ly - lw * 2.8 - 7, 1.8, 8); ctx.beginPath(); ctx.arc(cx, ly - lw * 2.8 - 8, 2, 0, Math.PI * 2); ctx.fill();
  }
  if (lights) for (let k = 0; k <= ribs; k++) { const t = k / ribs, x = cx - rw + 2 * rw * t; for (let j = 0; j < 4; j++) { const u = j / 4; lights.push([x + (cx - x) * u * u, y0 - rh * (1 - (1 - u) * (1 - u)) * 0.98]); } }
  return y0 - rh;
}

// ── BC Legislature (Victoria): long pale stone front, copper domes, a gilt figure, outlined in bulbs at night ──
const LEG_TOP = 76;
function legPlan(a) {
  const P = plan(a, { extraTop: LEG_TOP, wallH: 82, roofH: 22 });
  P.pav = { cx: P.doorCx, w: 70 };
  const row = (y) => windowRow(P, y, { w: 14, h: 22, gap: 22, margin: 10, skipDoor: false }).filter((w) => Math.abs(w.x + 7 - P.pav.cx) > P.pav.w / 2 + 2).map((w) => ({ ...w, kind: 'arch' }));
  P.wins = [...row(P.eave + 14), ...row(P.eave + 46)];
  return P;
}
defineStyle('legislature', {
  size: sized(LEG_TOP), pf: legPlan, salt: 991,
  paint(ctx, P, a) {
    const S = ['#F1EEE6', '#CFCBC0', '#8E8A84'], CU = ROOF_MATS.copper;
    facade(ctx, P, S, { seed: 11, tex: (c, x0, y0, x1, y1, m, sd) => ashlar(c, x0, y0, x1, y1, m, sd, { course: 11, len: 30 }) });
    for (const w of P.wins) drawWindow(ctx, w, { arch: true, frame: '#F4F0E6', jamb: '#4A4650' });
    ctx.fillStyle = S[0]; ctx.fillRect(P.x0, P.eave + 39, P.x1 - P.x0, 3);
    hipRoof(ctx, { ...P, inset: 14 }, ROOF_MATS.graphite, { seed: 13, courses: 8 });
    // end pavilions with small domes
    for (const ex of [P.x0 + 22, P.x1 - 22]) {
      ctx.fillStyle = formGrad(ctx, ex - 20, P.eave - 20, ex + 20, P.base, S); ctx.fillRect(ex - 20, P.eave - 18, 40, 26);
      ctx.fillStyle = rgba(S[2], 0.5); ctx.fillRect(ex + 14, P.eave - 18, 6, 26);
      dome(ctx, ex, P.eave - 18, 15, 18, CU, { drum: 8, drumM: S, ribs: 4 });
    }
    // central pavilion: a pedimented frontispiece, the tall drum and main dome
    const { cx, w } = P.pav;
    ctx.fillStyle = mix(S[2], INK, 0.1); ctx.fillRect(cx + w / 2, P.eave - 6, 7, P.base - P.eave);
    ctx.fillStyle = formGrad(ctx, cx - w / 2, P.eave - 10, cx + w / 2, P.base, S); ctx.fillRect(cx - w / 2, P.eave - 8, w, P.base - P.eave + 1);
    ashlar(ctx, cx - w / 2, P.eave - 8, cx + w / 2, P.base - 7, S, 17, { course: 11, len: 24 });
    for (const px of [cx - w / 2 + 6, cx - w / 2 + 16, cx + w / 2 - 19, cx + w / 2 - 9]) { ctx.fillStyle = cylGrad(ctx, px, px + 5, S); ctx.fillRect(px, P.eave + 2, 5, P.base - P.eave - 30); }
    ctx.fillStyle = S[0]; ctx.beginPath(); ctx.moveTo(cx - w / 2 - 3, P.eave - 6); ctx.lineTo(cx, P.eave - 24); ctx.lineTo(cx + w / 2 + 3, P.eave - 6); ctx.closePath(); ctx.fill();
    ctx.fillStyle = rgba(OCC, 0.3); ctx.beginPath(); ctx.moveTo(cx - w / 2 + 6, P.eave - 8); ctx.lineTo(cx, P.eave - 19); ctx.lineTo(cx + w / 2 - 6, P.eave - 8); ctx.closePath(); ctx.fill();
    archOpening(ctx, cx - 9, P.eave + 6, 18, 22, { surround: S[0], depth: '#3A3A48' });
    door(ctx, { ...P, doorW: 30, doorH: 40 }, { color: ['#8A6A4A', '#5E4430', '#3A2820'] });
    const top = dome(ctx, cx, P.eave - 24, 28, 34, CU, { drum: 22, drumM: S, ribs: 6, finial: '#E8C04E' });
    // the gilt figure on the lantern
    ctx.fillStyle = '#E8C04E'; ctx.beginPath(); ctx.ellipse(cx, top - 24, 2.4, 5, 0, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.arc(cx, top - 30.5, 1.8, 0, Math.PI * 2); ctx.fill();
  },
  glow(ctx, P) { // the strings of bulbs along the roofline, pavilions and dome ribs
    ctx.fillStyle = '#FFE7A0';
    const dot = (x, y) => { ctx.beginPath(); ctx.arc(x, y, 1.3, 0, Math.PI * 2); ctx.fill(); };
    for (let x = P.x0; x <= P.x1 + 14; x += 5) dot(x, P.eave - 2);
    for (let y = P.eave; y < P.base - 8; y += 5) { dot(P.x0, y); dot(P.x1 + 13, y); }
    const pts = []; dome(new Proxy({}, { get: () => () => ({ addColorStop() {} }), set: () => true }), P.pav.cx, P.eave - 24, 28, 34, ROOF_MATS.copper, { drum: 22, lights: pts, lantern: false });
    for (const [x, y] of pts) dot(x, y);
    for (let t = 0; t <= 1; t += 0.1) { dot(P.pav.cx - 38 + 38 * t, P.eave - 6 - 18 * t); dot(P.pav.cx + 38 - 38 * t, P.eave - 6 - 18 * t); }
  },
});

// ── ferry terminals: Departure Bay (cedar and glass), Halifax (brick), Lisbon (white and azulejo) ──
function termPlan(a) {
  const P = plan(a, { wallH: 64, roofH: 20 });
  P.city = cityOf(a);
  P.hall = { x: P.x0 + 10, y: P.eave + 16, w: P.x1 - P.x0 - 20, h: 30, kind: 'shop' };
  P.wins = [P.hall];
  return P;
}
defineStyle('terminal', {
  pf: termPlan, salt: 997, allLit: true,
  paint(ctx, P, a) {
    const c = P.city, iberia = regionOf(a) === 'iberia', pac = regionOf(a) === 'pacific';
    const WM = iberia ? ['#FFFDF6', '#ECE6DA', '#A9A292'] : pac ? PAINT.cedar : BRICK.red;
    const tex = iberia ? null : pac ? (cx, x0, y0, x1, y1, M, sd) => { for (let x = x0 + 5; x < x1; x += 6) { cx.fillStyle = rgba(M[2], 0.35); cx.fillRect(x, y0, 1.2, y1 - y0); } } : (cx, x0, y0, x1, y1, M, sd) => brickwork(cx, x0, y0, x1, y1, M, sd);
    facade(ctx, P, WM, { seed: 21, tex });
    if (iberia) { // a band of blue-and-white tiles under the cornice
      for (let x = P.x0; x < P.x1 + 14; x += 8) for (let y = P.eave + 4; y < P.eave + 12; y += 8) {
        ctx.fillStyle = '#F6F4EE'; ctx.fillRect(x, y, 7.4, 7.4); ctx.fillStyle = '#2C62B0';
        ctx.beginPath(); ctx.moveTo(x + 3.7, y + 0.8); ctx.lineTo(x + 6.6, y + 3.7); ctx.lineTo(x + 3.7, y + 6.6); ctx.lineTo(x + 0.8, y + 3.7); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#F6F4EE'; ctx.beginPath(); ctx.arc(x + 3.7, y + 3.7, 1.4, 0, Math.PI * 2); ctx.fill();
      }
    }
    // the hall glazing
    const h = P.hall;
    ctx.fillStyle = '#2A3446'; ctx.fillRect(h.x - 3, h.y - 3, h.w + 6, h.h + 6);
    ctx.fillStyle = formGrad(ctx, 0, h.y, 0, h.y + h.h, MAT.glass, 0.34); ctx.fillRect(h.x, h.y, h.w, h.h);
    ctx.fillStyle = 'rgba(52,87,118,0.35)'; ctx.fillRect(h.x, h.y + h.h * 0.5, h.w, h.h * 0.5);
    ctx.fillStyle = '#E9EEF0'; for (let x = h.x + 14; x < h.x + h.w; x += 14) ctx.fillRect(x - 1, h.y, 2, h.h);
    lobby(ctx, P, pac ? ['#F6EBD8', '#B8A88E'] : ['#E9EEF0', '#7A848E'], { w: 40, h: 26 });
    // a broad wing of a roof: lit top plane and a timber or white soffit
    const y = P.eave - 2, L = -2, R = P.W + 2;
    ctx.fillStyle = formGrad(ctx, L, y - 22, R, y, pac ? [mix(SHAKE[0], '#CBE9FF', 0.2), SHAKE[1], SHAKE[2]] : iberia ? ROOF_MATS.terracotta : ROOF_MATS.slate);
    ctx.beginPath(); ctx.moveTo(L, y); ctx.quadraticCurveTo(P.W / 2, y - 12, R, y); ctx.lineTo(R - 12, y - 20); ctx.quadraticCurveTo(P.W / 2, y - 34, L + 12, y - 20); ctx.closePath(); ctx.fill();
    ctx.fillStyle = pac ? MAT.timber[1] : '#F4F2EC'; ctx.beginPath(); ctx.moveTo(L, y); ctx.quadraticCurveTo(P.W / 2, y - 12, R, y); ctx.lineTo(R, y + 4); ctx.quadraticCurveTo(P.W / 2, y - 8, L, y + 4); ctx.closePath(); ctx.fill();
    ctx.fillStyle = rgba(OCC, 0.3); ctx.fillRect(P.x0, P.eave + 1, P.x1 - P.x0 + 14, 4);
    // the ferry mark: a white hull on a blue roundel over the entrance
    const mx = P.doorCx, my = P.eave - 8;
    ctx.fillStyle = iberia ? '#2C62B0' : pac ? '#2F5E9E' : '#1F4A6E'; ctx.beginPath(); ctx.arc(mx, my, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#FFFDF6'; ctx.beginPath(); ctx.moveTo(mx - 6, my + 1); ctx.lineTo(mx + 6, my + 1); ctx.lineTo(mx + 4, my + 4); ctx.lineTo(mx - 4, my + 4); ctx.closePath(); ctx.fill(); ctx.fillRect(mx - 3, my - 3, 6, 3.4);
  },
});

// ── CN Tower: a narrow shaft, the projecting saucer, the SkyPod and the mast ──
const CN_TOP = 220, CN_W = 128, CN_DX = 32;
function cnPlan(a) {
  const H = a.h * 64 + CN_TOP, W = CN_W;
  const P = { W, H, base: H - 4, dx: CN_DX, cx: CN_DX + 32, usable: !a.b || !!(a.b.door || a.b.action) };
  P.pod = H - 350; P.sky = H - 410; P.mast = 6;
  P.wins = [{ x: P.cx - 40, y: P.pod - 4, w: 80, h: 7, kind: 'strip' }, { x: P.cx - 12, y: P.sky - 3, w: 24, h: 5, kind: 'strip' }];
  P.lobby = { x: P.cx - 24, y: P.base - 34, w: 48, h: 24, kind: 'shop' };
  P.wins.push(P.lobby);
  return P;
}
defineStyle('cntower', {
  size: (a) => [CN_W, a.h * 64 + CN_TOP], pivot: (a) => [CN_DX, a.h * 64 + CN_TOP], pf: cnPlan, salt: 1001, allLit: true,
  paint(ctx, P) {
    const C = ['#F2F2EC', '#C9CBC6', '#868B8E'], cx = P.cx;
    // the three-legged base reads as a tapering shaft with a darker centre leg
    const yTop = P.sky + 10, yb = P.base - 8;
    const hw = (y) => 6 + 22 * Math.pow((y - yTop) / (yb - yTop), 2.4);
    ctx.beginPath(); ctx.moveTo(cx - hw(yTop), yTop);
    for (let y = yTop; y <= yb; y += 8) ctx.lineTo(cx - hw(y), y);
    ctx.lineTo(cx + hw(yb), yb); for (let y = yb; y >= yTop; y -= 8) ctx.lineTo(cx + hw(y), y); ctx.closePath();
    ctx.fillStyle = cylGrad(ctx, cx - 28, cx + 28, C); ctx.fill();
    ctx.save(); ctx.clip();
    ctx.fillStyle = rgba(C[2], 0.5); ctx.beginPath(); ctx.moveTo(cx - 2, yTop); ctx.lineTo(cx + 2, yTop); ctx.lineTo(cx + 8, yb); ctx.lineTo(cx - 6, yb); ctx.closePath(); ctx.fill();
    ctx.fillStyle = rgba('#FFFFFF', 0.35); ctx.fillRect(cx - 4, yTop, 1.5, yb - yTop);
    // the glass elevator run
    ctx.fillStyle = rgba(MAT.glass[2], 0.55); ctx.fillRect(cx + 3, yTop + 30, 3, yb - yTop - 40);
    ctx.restore();
    // the main pod: a saucer with a ring of glass and a lower turret
    const py = P.pod;
    ctx.fillStyle = cylGrad(ctx, cx - 24, cx + 24, C); ctx.beginPath(); ctx.moveTo(cx - 14, py + 26); ctx.quadraticCurveTo(cx - 30, py + 12, cx - 34, py + 6); ctx.lineTo(cx + 34, py + 6); ctx.quadraticCurveTo(cx + 30, py + 12, cx + 14, py + 26); ctx.closePath(); ctx.fill();
    ctx.fillStyle = formGrad(ctx, cx - 46, py - 10, cx + 46, py + 8, C); ctx.beginPath(); ctx.ellipse(cx, py + 2, 46, 10, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = formGrad(ctx, 0, py - 5, 0, py + 3, MAT.glass, 0.34); ctx.fillRect(cx - 42, py - 5, 84, 8);
    ctx.fillStyle = rgba('#E9EEF0', 0.8); for (let x = cx - 40; x < cx + 42; x += 6) ctx.fillRect(x, py - 5, 1, 8);
    ctx.fillStyle = formGrad(ctx, cx - 44, py - 18, cx + 44, py - 4, C); ctx.beginPath(); ctx.ellipse(cx, py - 6, 42, 7, 0, Math.PI, 0); ctx.fill();
    ctx.fillStyle = mix(C[0], '#CBE9FF', 0.3); ctx.beginPath(); ctx.ellipse(cx, py - 10, 30, 6, 0, Math.PI, 0); ctx.fill();
    // upper shaft, SkyPod, mast with its red tip
    ctx.fillStyle = cylGrad(ctx, cx - 6, cx + 6, C); ctx.fillRect(cx - 6, P.sky, 12, py - 14 - P.sky);
    ctx.fillStyle = formGrad(ctx, cx - 16, P.sky - 6, cx + 16, P.sky + 6, C); ctx.beginPath(); ctx.ellipse(cx, P.sky, 15, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = formGrad(ctx, 0, P.sky - 3, 0, P.sky + 2, MAT.glass, 0.34); ctx.fillRect(cx - 12, P.sky - 3, 24, 5);
    ctx.fillStyle = cylGrad(ctx, cx - 3, cx + 3, ['#E9EEF0', '#A9B0B6', '#5E6670']); ctx.beginPath(); ctx.moveTo(cx - 4, P.sky - 4); ctx.lineTo(cx - 1, P.mast + 6); ctx.lineTo(cx + 1, P.mast + 6); ctx.lineTo(cx + 4, P.sky - 4); ctx.closePath(); ctx.fill();
    ctx.fillStyle = rgba('#5E6670', 0.6); for (let y = P.sky - 14; y > P.mast + 10; y -= 12) ctx.fillRect(cx - 2.5, y, 5, 1.2);
    ctx.fillStyle = '#D24C45'; ctx.fillRect(cx - 1, P.mast, 2, 6);
    // the entrance pavilion at the foot (usable: mat and lit reveal through door())
    const L = P.lobby;
    ctx.fillStyle = formGrad(ctx, L.x - 10, L.y - 10, L.x + L.w + 10, P.base, ['#E9ECEC', '#B8BEC2', '#7A848C']); ctx.fillRect(L.x - 12, L.y - 10, L.w + 24, P.base - L.y + 6);
    ctx.fillStyle = formGrad(ctx, 0, L.y, 0, L.y + L.h, MAT.glass, 0.34); ctx.fillRect(L.x, L.y, L.w, L.h);
    ctx.fillStyle = '#E9ECEC'; for (let x = L.x + 12; x < L.x + L.w; x += 12) ctx.fillRect(x - 1, L.y, 2, L.h);
    flatTop(ctx, L.x - 12, L.x + L.w + 12, L.y - 10, { depth: 8, ret: 0 });
    door(ctx, { ...P, doorCx: cx, doorW: 22, doorH: 22, stack: 8, sill: P.H - 8 }, { color: ['#D7FAFA', '#A9CCD8', '#6F94A8'], glass: true, plain: true });
  },
  glow(ctx, P) { ctx.fillStyle = '#FFE39A'; ctx.fillRect(P.cx - 1, P.mast, 2, 4); },
});

// ── Notre-Dame (Montréal): grey twin towers, three portals, a statue gallery ──
const ND_TOP = 84;
function ndPlan(a) {
  const P = plan(a, { extraTop: ND_TOP, wallH: 110, roofH: 30 });
  P.tw = 46;
  P.wins = [{ x: P.x0 + 15, y: P.eave - 54, w: 16, h: 30, kind: 'arch' }, { x: P.x1 - 17, y: P.eave - 54, w: 16, h: 30, kind: 'arch' }, { x: P.doorCx - 13, y: P.eave + 12, w: 26, h: 30, kind: 'arch' }];
  return P;
}
defineStyle('basilica', {
  size: sized(ND_TOP), pf: ndPlan, salt: 1009,
  paint(ctx, P) {
    const G = ['#E2E1DC', '#B4B3AE', '#6E7076'], DK = '#2E2E3A';
    // centre block between the towers, with a gable
    facade(ctx, P, G, { seed: 31, tex: (c, x0, y0, x1, y1, m, sd) => ashlar(c, x0, y0, x1, y1, m, sd, { course: 10, len: 22 }) });
    const cx = P.doorCx;
    ctx.fillStyle = formGrad(ctx, cx - 50, P.eave - 30, cx + 50, P.eave, G); ctx.beginPath(); ctx.moveTo(cx - 52, P.eave + 1); ctx.lineTo(cx, P.eave - 32); ctx.lineTo(cx + 52, P.eave + 1); ctx.closePath(); ctx.fill();
    // the statue gallery: three niches
    for (const k of [-1, 0, 1]) { const nx = cx + k * 22 - 6; archOpening(ctx, nx, P.eave + 50, 12, 18, { surround: G[0], depth: '#4A4A56', band: 2, key: false }); ctx.fillStyle = G[0]; ctx.beginPath(); ctx.ellipse(nx + 6, P.eave + 60, 3, 7, 0, 0, Math.PI * 2); ctx.fill(); }
    for (const w of P.wins) drawWindow(ctx, w, { arch: true, frame: '#EDEDE8', jamb: '#3E3E4A' });
    // three portals; the middle one is the door
    for (const k of [-1, 1]) archOpening(ctx, cx + k * 44 - 11, P.base - 50, 22, 43, { surround: G[0], depth: DK });
    door(ctx, { ...P, doorW: 30, doorH: 44 }, { color: ['#7A6A5A', '#4E4034', '#2E241E'] });
    ctx.fillStyle = G[0]; ctx.beginPath(); ctx.moveTo(cx - 22, P.sill - 44); ctx.quadraticCurveTo(cx, P.sill - 66, cx + 22, P.sill - 44); ctx.lineTo(cx + 18, P.sill - 44); ctx.quadraticCurveTo(cx, P.sill - 60, cx - 18, P.sill - 44); ctx.closePath(); ctx.fill();
    // the twin towers
    for (const tx of [P.x0, P.x1 + 14 - P.tw]) {
      const top = 22;
      ctx.fillStyle = mix(G[2], INK, 0.1); ctx.fillRect(tx + P.tw, top + 6, 6, P.base - top - 6);
      ctx.fillStyle = formGrad(ctx, tx, top, tx + P.tw, P.base, G); ctx.fillRect(tx, top, P.tw, P.base - top);
      ashlar(ctx, tx, top, tx + P.tw, P.base - 7, G, tx, { course: 10, len: 20 });
      ctx.fillStyle = G[0]; ctx.fillRect(tx, top, 4, P.base - top); ctx.fillStyle = rgba(G[2], 0.55); ctx.fillRect(tx + P.tw - 4, top, 4, P.base - top);
      // belfry louvres and the open lancets
      archOpening(ctx, tx + 10, top + 14, 10, 26, { surround: G[0], depth: DK, band: 2, key: false, pointed: true });
      archOpening(ctx, tx + 26, top + 14, 10, 26, { surround: G[0], depth: DK, band: 2, key: false, pointed: true });
      // the square crown: a parapet with four small pinnacles
      ctx.fillStyle = formGrad(ctx, tx - 2, top - 8, tx + P.tw + 2, top, G); ctx.fillRect(tx - 2, top - 6, P.tw + 4, 7);
      for (let k = 0; k < 4; k++) { const px = tx + 3 + k * ((P.tw - 6) / 3); ctx.fillStyle = k < 2 ? G[0] : G[1]; ctx.beginPath(); ctx.moveTo(px - 3, top - 6); ctx.lineTo(px, top - 18); ctx.lineTo(px + 3, top - 6); ctx.closePath(); ctx.fill(); }
      ctx.fillStyle = rgba(OCC, 0.3); ctx.fillRect(tx, top + 1, P.tw, 3);
    }
  },
});

// ── 'stone': ByWard (Ottawa, style key) · Vieux-Québec fieldstone and tin roofs ·
// Halifax's Citadel and Town Clock · Grand Central's Beaux-Arts front ──
const QC_ROOF = [['#F08A78', '#C24A3E', '#7A2A30'], ['#9EDCC0', '#4E9A80', '#2E6A5A'], ['#B9C4CE', '#7A8896', '#46525E']];
const QC_STONE = ['#EDE3D2', '#C9B9A0', '#8A7A68'];
function qcPlan(a) {
  const P = plan(a, { wallH: a.h >= 3 ? 104 : 66, roofH: a.h >= 3 ? 54 : 44, inset: 6 });
  P.wins = windowRow(P, P.eave + 12, { w: 22, h: 28, gap: 48, margin: 12 });
  if (!P.wins.length) P.wins = [{ x: P.x0 + 12, y: P.eave + 12, w: 22, h: 28 }];
  if (a.h >= 3) P.wins.push(...windowRow(P, P.eave + 56, { w: 22, h: 28, gap: 48, margin: 12 }));
  P.dorm = [P.W * 0.3, P.W * 0.66].map((x) => ({ x: Math.round(x - 8), y: P.ridge + 14, w: 16, h: 16 }));
  P.wins.push(...P.dorm);
  P.shop = /petit|rue|champlain/i.test(nameOf(a));
  return P;
}
function quebecHouse(ctx, P, a) {
  const s = seedOf(a), RM = pick(QC_ROOF, s + (a.variant || 0));
  facade(ctx, P, QC_STONE, { seed: s, tex: (c, x0, y0, x1, y1, m, sd) => rubble(c, x0, y0, x1, y1, m, sd) });
  // dressed quoins at the corners
  for (const qx of [P.x0, P.x1 - 9]) for (let y = P.eave + 4, k = 0; y < P.base - 10; y += 10, k++) { ctx.fillStyle = k % 2 ? '#F6EEE0' : '#E4D8C4'; ctx.fillRect(qx + (k % 2 ? 0 : 1), y, k % 2 ? 9 : 7, 9); }
  for (const w of P.wins) if (!P.dorm.includes(w)) { drawWindow(ctx, w, { frame: '#FFFDF6', jamb: '#3A2C30' }); ctx.fillStyle = '#F6EEE0'; ctx.fillRect(w.x - 5, w.y - 8, w.w + 10, 4); }
  door(ctx, P, { color: pick([['#E4434E', '#B4313D', '#6E2030'], ['#2F6E66', '#1D4A48', '#122E2E'], ['#5E7FB0', '#3D5A88', '#26385A']], s) });
  if (P.shop) { // a wrought-iron bracket with a hanging painted sign
    const hx = P.x0 + 10, hy = P.eave + 48;
    ctx.strokeStyle = '#25303A'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx + 22, hy); ctx.moveTo(hx, hy + 6); ctx.quadraticCurveTo(hx + 4, hy, hx + 12, hy); ctx.stroke();
    ctx.fillStyle = '#F6EBD8'; rr(ctx, hx + 8, hy + 3, 15, 12, 2); ctx.fill(); ctx.fillStyle = RM[1]; ctx.beginPath(); ctx.arc(hx + 15.5, hy + 9, 3.4, 0, Math.PI * 2); ctx.fill();
  }
  // the steep standing-seam tin roof between two stone firewalls with chimneys
  hipRoof(ctx, P, RM, { seed: s, courses: 60 });
  ctx.save(); hipClip(ctx, P); ctx.clip();
  ctx.strokeStyle = rgba(RM[2], 0.45); ctx.lineWidth = 1.3;
  for (let x = 4; x < P.W; x += 7) { ctx.beginPath(); ctx.moveTo(x + (x - P.W / 2) * -0.04, P.ridge); ctx.lineTo(x, P.eave); ctx.stroke(); }
  ctx.restore();
  for (const d of P.dorm) {
    ctx.fillStyle = rgba(OCC, 0.3); ctx.fillRect(d.x + 2, d.y + 2, d.w + 6, d.h + 6);
    ctx.fillStyle = formGrad(ctx, d.x - 4, d.y - 4, d.x + d.w + 4, d.y + d.h, WALL_MATS.cream); ctx.fillRect(d.x - 4, d.y - 2, d.w + 8, d.h + 6);
    drawWindow(ctx, d, { frame: '#FFFDF6', jamb: '#3A2C30' });
    ctx.fillStyle = RM[0]; ctx.beginPath(); ctx.moveTo(d.x - 7, d.y - 1); ctx.lineTo(d.x + d.w / 2, d.y - 13); ctx.lineTo(d.x + d.w / 2, d.y - 1); ctx.closePath(); ctx.fill();
    ctx.fillStyle = RM[2]; ctx.beginPath(); ctx.moveTo(d.x + d.w / 2, d.y - 13); ctx.lineTo(d.x + d.w + 7, d.y - 1); ctx.lineTo(d.x + d.w / 2, d.y - 1); ctx.closePath(); ctx.fill();
  }
  for (const fx of [2, P.W - 18]) { // firewall end with a chimney
    ctx.fillStyle = formGrad(ctx, fx, P.ridge - 14, fx + 16, P.eave, QC_STONE); ctx.beginPath(); ctx.moveTo(fx, P.eave); ctx.lineTo(fx + 3, P.ridge); ctx.lineTo(fx + 13, P.ridge); ctx.lineTo(fx + 16, P.eave); ctx.closePath(); ctx.fill();
    ctx.fillStyle = formGrad(ctx, fx + 2, P.ridge - 18, fx + 14, P.ridge, QC_STONE); ctx.fillRect(fx + 2, P.ridge - 18, 12, 19);
    ctx.fillStyle = '#8A7A68'; ctx.fillRect(fx + 1, P.ridge - 20, 14, 3);
  }
}
// Halifax: the Citadel's grass rampart and granite wall, the white Town Clock in front
function citadelPlan(a) {
  const P = plan(a, { extraTop: 40, wallH: 64, roofH: 0 });
  P.clock = { cx: P.doorCx, y: P.eave - 26 };
  P.wins = [{ x: P.doorCx - 10, y: P.eave + 16, w: 20, h: 24 }, { x: P.doorCx - 6, y: P.clock.y - 5, w: 12, h: 12, kind: 'round', always: true }];
  return P;
}
function citadel(ctx, P, a) {
  const GRS = ['#A6D47A', '#5FA35A', '#2F6A4A'], GR = ['#C9CBC6', '#9A9C98', '#5E6066'];
  // the glacis: a grass slope rising to the wall
  ctx.fillStyle = formGrad(ctx, 0, P.eave - 10, P.W, P.base, GRS); ctx.beginPath(); ctx.moveTo(0, P.base); ctx.lineTo(10, P.eave + 18); ctx.lineTo(P.W - 4, P.eave + 18); ctx.lineTo(P.W, P.base); ctx.closePath(); ctx.fill();
  ctx.fillStyle = rgba('#FFF5A5', 0.12); ctx.beginPath(); ctx.moveTo(10, P.eave + 18); ctx.lineTo(P.W * 0.5, P.eave + 18); ctx.lineTo(P.W * 0.3, P.base); ctx.lineTo(0, P.base); ctx.closePath(); ctx.fill();
  // the granite curtain wall with embrasures, seen over the rampart
  ctx.fillStyle = formGrad(ctx, 8, P.eave - 6, P.W - 8, P.eave + 20, GR); ctx.fillRect(8, P.eave - 6, P.W - 16, 25);
  ashlar(ctx, 8, P.eave - 6, P.W - 8, P.eave + 19, GR, 41, { course: 8, len: 18 });
  for (let x = 16; x < P.W - 16; x += 22) { ctx.fillStyle = '#3A3E48'; ctx.fillRect(x, P.eave - 6, 8, 6); }
  ctx.fillStyle = GR[0]; ctx.fillRect(6, P.eave - 9, P.W - 12, 3);
  // flagstaff
  flag(ctx, P.W - 30, P.eave - 46, 0, ['#D24C45', '#FFFDF6'], { w: 13, h: 8 });
  // the Town Clock: a white Palladian block, a clock stage, an octagonal belfry and a drum cap
  const cx = P.clock.cx, base = P.base - 2;
  const W1 = 54;
  ctx.fillStyle = formGrad(ctx, cx - W1 / 2, P.eave, cx + W1 / 2, base, PAINT.white); ctx.fillRect(cx - W1 / 2, P.eave + 6, W1, base - P.eave - 6);
  for (let y = P.eave + 12; y < base; y += 6) { ctx.fillStyle = rgba('#ABA79E', 0.3); ctx.fillRect(cx - W1 / 2, y, W1, 1.2); }
  ctx.fillStyle = '#ABA79E'; ctx.fillRect(cx + W1 / 2 - 5, P.eave + 6, 5, base - P.eave - 6);
  drawWindow(ctx, P.wins[0], { frame: '#FFFDF6', jamb: '#3A2C30' });
  ctx.fillStyle = '#FFFDF6'; ctx.beginPath(); ctx.moveTo(cx - W1 / 2 - 4, P.eave + 7); ctx.lineTo(cx, P.eave - 4); ctx.lineTo(cx + W1 / 2 + 4, P.eave + 7); ctx.closePath(); ctx.fill();
  ctx.fillStyle = formGrad(ctx, cx - 18, P.clock.y - 18, cx + 18, P.eave, PAINT.white); ctx.fillRect(cx - 17, P.clock.y - 16, 34, P.eave - P.clock.y + 14);
  ctx.fillStyle = '#ABA79E'; ctx.fillRect(cx + 13, P.clock.y - 16, 4, P.eave - P.clock.y + 14);
  ctx.fillStyle = '#FFFDF6'; ctx.beginPath(); ctx.arc(cx, P.clock.y, 8.5, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#2A2A3A'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(cx, P.clock.y, 8.5, 0, Math.PI * 2); ctx.moveTo(cx, P.clock.y); ctx.lineTo(cx, P.clock.y - 5.5); ctx.moveTo(cx, P.clock.y); ctx.lineTo(cx + 3.6, P.clock.y + 1.5); ctx.stroke();
  const by = P.clock.y - 16;
  ctx.fillStyle = formGrad(ctx, cx - 11, by - 18, cx + 11, by, PAINT.white); ctx.fillRect(cx - 11, by - 16, 22, 16);
  for (const k of [-5, 5]) { ctx.fillStyle = '#3A3E48'; ctx.fillRect(cx + k - 2, by - 13, 4, 9); }
  ctx.fillStyle = PAINT.white[1]; ctx.fillRect(cx - 13, by - 18, 26, 3);
  ctx.fillStyle = formGrad(ctx, cx - 8, by - 30, cx + 8, by - 18, ROOF_MATS.graphite); ctx.beginPath(); ctx.moveTo(cx - 9, by - 18); ctx.quadraticCurveTo(cx - 8, by - 28, cx, by - 31); ctx.quadraticCurveTo(cx + 8, by - 28, cx + 9, by - 18); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#C9A13E'; ctx.fillRect(cx - 0.8, by - 39, 1.6, 9);
}
// Grand Central: three great arched windows between paired columns, the clock and its sculpture group
function gctPlan(a) {
  const P = plan(a, { extraTop: 36, wallH: 104, roofH: 0 });
  P.arches = [-1, 0, 1].map((k) => ({ x: P.doorCx + k * 50 - 15, y: P.eave + 18, w: 30, h: 56, kind: 'arch' }));
  P.wins = [...P.arches, { x: P.doorCx - 8, y: P.eave - 24, w: 16, h: 16, kind: 'round', always: true }];
  return P;
}
function grandCentral(ctx, P) {
  const S = ['#F4E6CA', '#D3BC94', '#927A5C'];
  facade(ctx, P, S, { seed: 51, tex: (c, x0, y0, x1, y1, m, sd) => ashlar(c, x0, y0, x1, y1, m, sd, { course: 12, len: 40 }) });
  for (const w of P.arches) {
    archOpening(ctx, w.x, w.y, w.w, w.h, { surround: S[0], depth: '#3A4250', band: 3, fill: (c) => { c.fillStyle = formGrad(c, 0, w.y - 14, 0, w.y + w.h, MAT.glass, 0.34); c.fillRect(w.x, w.y - 16, w.w, w.h + 16); c.fillStyle = rgba('#3A4250', 0.85); for (let x = w.x + 5; x < w.x + w.w; x += 5) c.fillRect(x, w.y - 16, 1, w.h + 16); for (let y = w.y; y < w.y + w.h; y += 7) c.fillRect(w.x, y, w.w, 1); } });
  }
  for (const k of [-1, 0, 1, 2]) { const x = P.doorCx - 75 + k * 50; for (const o of [-6, 2]) { ctx.fillStyle = cylGrad(ctx, x + o, x + o + 5, S); ctx.fillRect(x + o, P.eave + 8, 5, P.base - P.eave - 22); } }
  // entablature, attic and the clock with its group
  ctx.fillStyle = formGrad(ctx, 0, P.eave - 2, 0, P.eave + 8, S); ctx.fillRect(P.x0 - 3, P.eave - 2, P.x1 - P.x0 + 20, 9);
  flatTop(ctx, P.x0, P.x1, P.eave - 2, { depth: 10, M: ['#9AA2A0', '#6E7674', '#454C4A'] });
  const cx = P.doorCx, cy = P.eave - 16;
  ctx.fillStyle = formGrad(ctx, cx - 30, cy - 18, cx + 30, P.eave, S); ctx.beginPath(); ctx.moveTo(cx - 34, P.eave - 2); ctx.quadraticCurveTo(cx - 30, cy - 12, cx, cy - 20); ctx.quadraticCurveTo(cx + 30, cy - 12, cx + 34, P.eave - 2); ctx.closePath(); ctx.fill();
  // three figures: draped forms in bronze-green, a broad central one with wings of drapery
  // three carved figures in the same stone: a seated pair leaning out, a standing one with a raised arm
  const V = ['#FFF4DE', '#D8C29C', '#8E7658'];
  for (const sx of [-1, 1]) { const fx = cx + sx * 21; ctx.fillStyle = formGrad(ctx, fx - 8, cy - 22, fx + 8, cy, V);
    ctx.beginPath(); ctx.moveTo(fx - 8 * sx, cy + 1); ctx.quadraticCurveTo(fx - 6 * sx, cy - 12, fx + 2 * sx, cy - 16); ctx.lineTo(fx + 6 * sx, cy - 12); ctx.quadraticCurveTo(fx + 9 * sx, cy - 6, fx + 10 * sx, cy + 1); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.arc(fx + 3 * sx, cy - 19, 3.2, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = formGrad(ctx, cx - 7, cy - 40, cx + 7, cy, V);
  ctx.beginPath(); ctx.moveTo(cx - 7, cy - 6); ctx.lineTo(cx - 5, cy - 26); ctx.lineTo(cx - 12, cy - 34); ctx.lineTo(cx - 10, cy - 36); ctx.lineTo(cx - 2, cy - 30); ctx.lineTo(cx + 4, cy - 30); ctx.lineTo(cx + 6, cy - 22); ctx.lineTo(cx + 8, cy - 6); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.arc(cx + 1, cy - 34, 3.4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = rgba(V[2], 0.5); ctx.fillRect(cx + 3, cy - 28, 4, 22);
  ctx.fillStyle = '#F6DC8E'; ctx.beginPath(); ctx.arc(cx, cy, 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#FFFDF2'; ctx.beginPath(); ctx.arc(cx, cy, 6, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#2A2A3A'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx, cy - 4); ctx.moveTo(cx, cy); ctx.lineTo(cx + 3, cy + 1); ctx.stroke();
  door(ctx, { ...P, doorW: 26, doorH: 30 }, { color: ['#D7FAFA', '#A9CCD8', '#6F94A8'], glass: true, plain: true });
}
{
  const kindOf = (a) => { const c = cityOf(a); return c === 'quebec' ? 'qc' : c === 'halifax' ? 'citadel' : regionOf(a) === 'newyork' ? 'gct' : null; };
  const pfOf = { qc: qcPlan, citadel: citadelPlan, gct: gctPlan };
  const paintOf = { qc: quebecHouse, citadel, gct: grandCentral };
  registerBuildingStyle('stone', {
    size(a) { const k = kindOf(a); return [a.w * 64, a.h * 64 + (k === 'citadel' ? 40 : k === 'gct' ? 36 : 0)]; },
    windows(a) { const k = kindOf(a); if (!k) return STONE_BYWARD.windows(a); const P = pfOf[k](a); return rel(P, P.wins); },
    draw(ctx, a) { const k = kindOf(a); if (!k) return STONE_BYWARD.draw(ctx, a); const P = pfOf[k](a); paintOf[k](ctx, P, a); return { windows: rel(P, P.wins) }; },
    emissive(ctx, a) {
      const k = kindOf(a); if (!k) return STONE_BYWARD.emissive(ctx, a);
      const P = pfOf[k](a); const lit = litSet(a.b, P.wins, 1013);
      P.wins.forEach((w, i) => { if (lit[i] || w.always) litAny(ctx, w, i + seedOf(a)); });
    },
  });
}

// ── Château Frontenac: a stepped cluster of copper roofs over brick and stone ──
const CF_TOP = 130;
function cfPlan(a) {
  const P = plan(a, { extraTop: CF_TOP, wallH: 120, roofH: 44, inset: 10 });
  P.tower = { cx: P.doorCx, w: 78, top: 64 };
  const rows = [P.eave + 14, P.eave + 50, P.eave + 84];
  P.wins = rows.flatMap((y) => windowRow(P, y, { w: 14, h: 22, gap: 24, margin: 12, skipDoor: false })).filter((w) => Math.abs(w.x + 7 - P.tower.cx) > P.tower.w / 2 + 4 && w.y + w.h < P.base - 30);
  const T = P.tower;
  for (let y = T.top + 46; y < P.eave - 10; y += 30) for (const dx of [-20, 4]) P.wins.push({ x: T.cx + dx, y, w: 14, h: 20 });
  return P;
}
defineStyle('chateau', {
  size: sized(CF_TOP), pf: cfPlan, salt: 1019,
  paint(ctx, P) {
    const BR = ['#E8A27C', '#B4633E', '#6E362C'], ST = ['#F1E6D2', '#CDBDA2', '#8C7C68'], CU = ['#A9E2C6', '#4E9A80', '#2A5E50'];
    const brick = (c, x0, y0, x1, y1, m, sd) => brickwork(c, x0, y0, x1, y1, m, sd, { course: 5, len: 12 });
    facade(ctx, P, BR, { seed: 61, tex: brick });
    ctx.fillStyle = formGrad(ctx, 0, P.base - 26, 0, P.base, ST); ctx.fillRect(P.x0, P.base - 26, P.x1 - P.x0 + 14, 19);
    for (const w of P.wins) if (w.y > P.eave) drawWindow(ctx, w, { frame: '#F1E6D2', jamb: '#3A2C30' });
    hipRoof(ctx, P, CU, { seed: 63, courses: 9 });
    for (let x = P.x0 + 30; x < P.x1 - 20; x += 36) { // dormers in the copper
      if (Math.abs(x - P.tower.cx) < P.tower.w / 2 + 10) continue;
      ctx.fillStyle = ST[1]; ctx.fillRect(x - 6, P.eave - 24, 12, 18); ctx.fillStyle = '#3E3A44'; ctx.fillRect(x - 3, P.eave - 20, 6, 11);
      ctx.fillStyle = CU[0]; ctx.beginPath(); ctx.moveTo(x - 8, P.eave - 23); ctx.lineTo(x, P.eave - 36); ctx.lineTo(x, P.eave - 23); ctx.fill();
      ctx.fillStyle = CU[2]; ctx.beginPath(); ctx.moveTo(x, P.eave - 36); ctx.lineTo(x + 8, P.eave - 23); ctx.lineTo(x, P.eave - 23); ctx.fill();
    }
    // corner turrets: round, with conical copper caps
    for (const tx of [P.x0 + 12, P.x1 + 2]) {
      const tr = 14, tb = P.base - 7, tt = P.eave - 16;
      ctx.fillStyle = cylGrad(ctx, tx - tr, tx + tr, BR); ctx.fillRect(tx - tr, tt, tr * 2, tb - tt);
      brickwork(ctx, tx - tr, tt, tx + tr, tb, BR, tx, { course: 5, len: 9 });
      drawWindow(ctx, { x: tx - 5, y: tt + 10, w: 10, h: 16 }, { frame: '#F1E6D2', jamb: '#3A2C30' });
      ctx.fillStyle = formGrad(ctx, tx - tr - 3, tt - 40, tx + tr + 3, tt, CU); ctx.beginPath(); ctx.moveTo(tx - tr - 3, tt + 1); ctx.quadraticCurveTo(tx - 4, tt - 20, tx, tt - 44); ctx.quadraticCurveTo(tx + 4, tt - 20, tx + tr + 3, tt + 1); ctx.closePath(); ctx.fill();
      ctx.fillStyle = rgba(CU[2], 0.6); ctx.beginPath(); ctx.moveTo(tx, tt - 44); ctx.quadraticCurveTo(tx + 4, tt - 20, tx + tr + 3, tt + 1); ctx.lineTo(tx + 6, tt + 1); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#C9A13E'; ctx.fillRect(tx - 0.7, tt - 52, 1.4, 9);
    }
    // the central tower: brick shaft, stone bands, a steep copper hip with tiers of dormers
    const T = P.tower, tx = T.cx - T.w / 2, tb = P.base - 7;
    ctx.fillStyle = mix(BR[2], INK, 0.1); ctx.fillRect(tx + T.w, T.top + 30, 8, tb - T.top - 30);
    ctx.fillStyle = formGrad(ctx, tx, T.top, tx + T.w, tb, BR); ctx.fillRect(tx, T.top + 30, T.w, tb - T.top - 30);
    brickwork(ctx, tx, T.top + 30, tx + T.w, tb, BR, 67, { course: 5, len: 12 });
    for (let y = T.top + 70; y < tb; y += 48) { ctx.fillStyle = ST[0]; ctx.fillRect(tx - 2, y, T.w + 10, 4); }
    for (const w of P.wins) if (w.y < P.eave) drawWindow(ctx, w, { frame: '#F1E6D2', jamb: '#3A2C30' });
    const Tp = { W: T.w + 16, eave: T.top + 32, ridge: 6, inset: 26 };
    ctx.save(); ctx.translate(tx - 8, 0); hipRoof(ctx, { ...Tp, inset: 22 }, CU, { seed: 69, courses: 10 }); ctx.restore();
    for (const [dx, dy] of [[-16, T.top + 4], [16, T.top + 4], [0, T.top - 16]]) {
      const x = T.cx + dx; ctx.fillStyle = ST[1]; ctx.fillRect(x - 5, dy, 10, 14); ctx.fillStyle = '#3E3A44'; ctx.fillRect(x - 2.5, dy + 3, 5, 9);
      ctx.fillStyle = CU[0]; ctx.beginPath(); ctx.moveTo(x - 7, dy + 1); ctx.lineTo(x, dy - 10); ctx.lineTo(x + 7, dy + 1); ctx.closePath(); ctx.fill();
    }
    for (const sx of [tx - 2, tx + T.w + 2]) { // little corner turrets on the tower
      ctx.fillStyle = cylGrad(ctx, sx - 6, sx + 6, BR); ctx.fillRect(sx - 6, T.top + 20, 12, 26);
      ctx.fillStyle = sx < T.cx ? CU[0] : CU[1]; ctx.beginPath(); ctx.moveTo(sx - 7, T.top + 21); ctx.lineTo(sx, T.top - 4); ctx.lineTo(sx + 7, T.top + 21); ctx.closePath(); ctx.fill();
    }
    door(ctx, { ...P, doorW: 32, doorH: 44 }, { color: ['#8A6A4A', '#5E4430', '#3A2820'] });
    archOpening(ctx, P.doorCx - 18, P.sill - 50, 36, 8, { surround: ST[0], depth: ST[1], band: 3 });
  },
});

// ── the lighthouse (Peggy's Cove): a white tapering tower on granite, a red lantern ──
const LH_TOP = 44;
function lhPlan(a) {
  const W = a.w * 64, H = a.h * 64 + LH_TOP;
  const P = { W, H, base: H - 4, cx: W / 2, usable: !a.b || !!(a.b.door || a.b.action) };
  P.lamp = { x: P.cx - 10, y: 26, w: 20, h: 16, kind: 'plain', always: true };
  P.wins = [P.lamp, { x: P.cx - 4, y: 90, w: 8, h: 12 }];
  return P;
}
defineStyle('lighthouse', {
  size: sized(LH_TOP), pf: lhPlan, salt: 1021, allLit: true,
  paint(ctx, P) {
    const cx = P.cx, W = ['#FFFFFF', '#E6E4DE', '#A6A49E'], RED = ['#F07A6A', '#D24C45', '#8E2E30'];
    // granite boulders it stands on
    const GR = ['#E2DDD6', '#ABA49C', '#6E6862'];
    for (const [x, y, rx, ry] of [[cx - 20, P.base - 8, 18, 10], [cx + 18, P.base - 6, 16, 9], [cx, P.base - 4, 26, 8]]) { ctx.fillStyle = formGrad(ctx, x - rx, y - ry, x + rx, y + ry, GR); ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, Math.PI, 0); ctx.lineTo(x + rx, y + 2); ctx.lineTo(x - rx, y + 2); ctx.fill(); }
    const top = 46, bot = P.base - 12, hw = (y) => 9 + 8 * (y - top) / (bot - top);
    ctx.beginPath(); ctx.moveTo(cx - hw(top), top); ctx.lineTo(cx - hw(bot), bot); ctx.lineTo(cx + hw(bot), bot); ctx.lineTo(cx + hw(top), top); ctx.closePath();
    ctx.fillStyle = cylGrad(ctx, cx - 17, cx + 17, W); ctx.fill();
    ctx.save(); ctx.clip(); ctx.fillStyle = rgba(W[2], 0.35); for (let y = top + 8; y < bot; y += 10) ctx.fillRect(cx - 20, y, 40, 1); ctx.restore();
    drawWindow(ctx, P.wins[1], { frame: '#FFFFFF', jamb: '#3A3E48' });
    door(ctx, { ...P, doorCx: cx, doorW: 14, doorH: 22, stack: 8, sill: P.H - 8 }, { color: RED });
    // gallery, lantern, red cap and vent
    ctx.fillStyle = '#2A2E38'; ctx.fillRect(cx - 15, top - 4, 30, 4);
    ctx.strokeStyle = '#2A2E38'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(cx - 15, top - 11); ctx.lineTo(cx + 15, top - 11); for (let x = cx - 15; x <= cx + 15; x += 3) { ctx.moveTo(x, top - 11); ctx.lineTo(x, top - 4); } ctx.stroke();
    const L = P.lamp;
    ctx.fillStyle = RED[1]; ctx.fillRect(L.x - 2, L.y + L.h, L.w + 4, top - 4 - L.y - L.h);
    ctx.fillStyle = formGrad(ctx, 0, L.y, 0, L.y + L.h, MAT.glass, 0.34); ctx.fillRect(L.x, L.y, L.w, L.h);
    ctx.fillStyle = '#2A2E38'; for (let x = L.x; x <= L.x + L.w; x += L.w / 3) ctx.fillRect(x - 0.6, L.y, 1.2, L.h);
    ctx.fillStyle = formGrad(ctx, cx - 14, 8, cx + 14, L.y, RED); ctx.beginPath(); ctx.moveTo(cx - 14, L.y + 1); ctx.quadraticCurveTo(cx - 8, 12, cx, 10); ctx.quadraticCurveTo(cx + 8, 12, cx + 14, L.y + 1); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#2A2E38'; ctx.beginPath(); ctx.arc(cx, 8, 3, 0, Math.PI * 2); ctx.fill(); ctx.fillRect(cx - 0.7, 0, 1.4, 6);
  },
});

// ── Hopewell Rocks: a timber stair down the red Fundy sandstone ──
defineStyle('stairs', {
  pf: (a) => { const P = plan(a, { wallH: a.h * 64 - 8, roofH: 0 }); P.wins = []; return P; },
  paint(ctx, P, a) {
    const R = ['#E08A66', '#C46244', '#723E42'], WD = ['#E8C08E', '#A8763F', '#5E3E26'];
    const W = P.W, H = P.H;
    // the cliff: strata, a grassy lip, an undercut foot
    ctx.fillStyle = formGrad(ctx, 0, 0, W, H, R); ctx.beginPath(); ctx.moveTo(0, 8); ctx.lineTo(W, 6); ctx.lineTo(W, H - 4); ctx.lineTo(0, H - 4); ctx.closePath(); ctx.fill();
    const r = rng(71);
    for (let y = 18; y < H - 8; y += 9 + r() * 6) { ctx.fillStyle = rgba(R[2], 0.35); ctx.beginPath(); ctx.moveTo(0, y); for (let x = 0; x <= W; x += 16) ctx.lineTo(x, y + Math.sin(x * 0.07 + y) * 2); ctx.lineTo(W, y + 2); ctx.lineTo(0, y + 2); ctx.fill(); ctx.fillStyle = rgba(R[0], 0.35); ctx.fillRect(0, y + 2, W, 1.5); }
    ctx.fillStyle = rgba(R[2], 0.55); ctx.fillRect(0, H - 14, W, 10);
    ctx.fillStyle = formGrad(ctx, 0, 0, 0, 14, ['#A6D47A', '#5FA35A', '#2F6A4A']); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(W, 0); ctx.lineTo(W, 7); for (let x = W; x >= 0; x -= 8) ctx.lineTo(x, 8 + (x % 16 ? 3 : 0)); ctx.closePath(); ctx.fill();
    // flights: down from the lip to a landing, then back to the gate at the bottom centre
    const flight = (x0, y0, x1, y1, n) => {
      for (let i = 0; i <= n; i++) { const t = i / n, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t; ctx.fillStyle = rgba(OCC, 0.3); ctx.fillRect(x - 11, y + 2, 22, 2); ctx.fillStyle = formGrad(ctx, x - 11, y - 2, x + 11, y + 2, WD); ctx.fillRect(x - 11, y - 2, 22, 4); }
      ctx.strokeStyle = WD[2]; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(x0 + 12, y0 - 10); ctx.lineTo(x1 + 12, y1 - 10); ctx.stroke();
      for (let i = 0; i <= n; i += 2) { const t = i / n; ctx.beginPath(); ctx.moveTo(x0 + 12 + (x1 - x0) * t, y0 + (y1 - y0) * t - 10); ctx.lineTo(x0 + 12 + (x1 - x0) * t, y0 + (y1 - y0) * t); ctx.stroke(); }
    };
    flight(W - 22, 12, 36, H * 0.48, 8);
    ctx.fillStyle = formGrad(ctx, 18, H * 0.48, 60, H * 0.48 + 8, WD); ctx.fillRect(18, H * 0.48 - 2, 46, 8);
    flight(44, H * 0.48 + 6, P.doorCx, H - 26, 6);
    // the gate at the foot: a usable opening onto the stair
    door(ctx, { ...P, doorW: 26, doorH: 26 }, { color: WD });
  },
});

// ── the Arena (New York): a drum behind a continuous elliptical fascia, a marquee ──
const AR_TOP = 40;
function arPlan(a) {
  const P = plan(a, { extraTop: AR_TOP, wallH: 150, roofH: 0 });
  P.cx = P.W / 2;
  P.marquee = { x: P.doorCx - 60, y: P.base - 74, w: 120, h: 22, kind: 'plain', always: true };
  P.wins = [P.marquee, { x: P.doorCx - 50, y: P.base - 44, w: 100, h: 30, kind: 'shop' }];
  for (let k = 0; k < 6; k++) P.wins.push({ x: 30 + k * 56, y: P.eave + 26, w: 30, h: 8, kind: 'strip' });
  return P;
}
defineStyle('arena', {
  size: sized(AR_TOP), pf: arPlan, salt: 1031, allLit: true,
  paint(ctx, P) {
    const C = ['#E9E6DE', '#B9B4AA', '#77726C'], cx = P.cx, rx = P.W / 2 - 4;
    const top = P.eave, foot = P.base - 7;
    // the drum: a cylinder lit from the left, a dark glass band and vertical precast fins
    const drum = (y0, y1, M) => { ctx.fillStyle = cylGrad(ctx, cx - rx, cx + rx, M); ctx.beginPath(); ctx.moveTo(cx - rx, y0); ctx.lineTo(cx - rx, y1); ctx.ellipse(cx, y1, rx, 16, 0, Math.PI, 0, true); ctx.lineTo(cx + rx, y0); ctx.ellipse(cx, y0, rx, 16, 0, 0, Math.PI); ctx.closePath(); ctx.fill(); };
    drum(top + 4, foot - 10, ['#D9DCD6', '#9AA0A6', '#565C66']);
    ctx.save(); ctx.beginPath(); ctx.rect(cx - rx, top, rx * 2, foot - top + 6); ctx.clip();
    ctx.fillStyle = rgba(GLASS.nyglass[2], 0.7); ctx.beginPath(); ctx.ellipse(cx, top + 40, rx, 16, 0, 0, Math.PI); ctx.lineTo(cx - rx, top + 22); ctx.ellipse(cx, top + 22, rx, 16, 0, Math.PI, 0, true); ctx.closePath(); ctx.fill();
    for (let k = -10; k <= 10; k++) { const t = k / 10.5, x = cx + Math.sin(t * Math.PI / 2) * rx, w = 6 * Math.cos(t * Math.PI / 2) + 1; ctx.fillStyle = k < 0 ? rgba(C[0], 0.85) : rgba(C[1], 0.9); ctx.fillRect(x - w / 2, top + 48 + Math.cos(t * Math.PI / 2) * 15, w, foot - top - 66); }
    ctx.restore();
    // the continuous fascia ring and the shallow roof plane
    ctx.fillStyle = formGrad(ctx, 0, top - 30, 0, top + 4, ['#C8CDD4', '#9AA2AC', '#6A727C']); ctx.beginPath(); ctx.ellipse(cx, top - 4, rx - 2, 26, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = rgba('#CBE9FF', 0.2); ctx.beginPath(); ctx.ellipse(cx - 20, top - 10, rx * 0.6, 14, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = C[0]; ctx.lineWidth = 9; ctx.beginPath(); ctx.ellipse(cx, top + 6, rx, 16, 0, 0, Math.PI); ctx.stroke();
    ctx.strokeStyle = rgba(C[2], 0.6); ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(cx, top + 11, rx, 16, 0, 0.05, Math.PI - 0.05); ctx.stroke();
    // entrance block, marquee (no lettering), glass doors with the usable mat
    const M = P.marquee;
    ctx.fillStyle = formGrad(ctx, M.x - 14, M.y - 10, M.x + M.w + 14, P.base, C); ctx.fillRect(M.x - 14, M.y - 10, M.w + 28, P.base - M.y + 6);
    ctx.fillStyle = '#1A1E2A'; ctx.fillRect(M.x - 2, M.y - 2, M.w + 4, M.h + 4);
    ctx.fillStyle = '#B4313D'; ctx.fillRect(M.x, M.y, M.w, M.h);
    ctx.fillStyle = 'rgba(255,232,178,0.8)'; for (let x = M.x + 6; x < M.x + M.w - 6; x += 10) ctx.fillRect(x, M.y + 8, 6, 6);
    const G = P.wins[1];
    ctx.fillStyle = '#1A1E2A'; ctx.fillRect(G.x - 2, G.y - 2, G.w + 4, G.h + 2);
    ctx.fillStyle = formGrad(ctx, 0, G.y, 0, G.y + G.h, MAT.glass, 0.34); ctx.fillRect(G.x, G.y, G.w, G.h);
    ctx.fillStyle = '#1A1E2A'; for (let x = G.x + 12.5; x < G.x + G.w; x += 12.5) ctx.fillRect(x - 1, G.y, 2, G.h);
    door(ctx, { ...P, doorW: 30, doorH: 28 }, { color: ['#D7FAFA', '#A9CCD8', '#6F94A8'], glass: true, plain: true });
  },
});

// ═══ EUROPE ═══════════════════════════════════════════════════════

// ── Amsterdam canal houses: narrow brick fronts, stepped / neck / bell gables,
// white sandstone trim, a crooked hoist beam with its hook ──
const DUTCH_BRICK = [['#C98466', '#8E4A35', '#55282A'], ['#E39A62', '#B4653A', '#6E3A2A'], ['#5E7A6C', '#36503F', '#1E3028'], ['#6C7A9A', '#3E4A6A', '#222A40']];
const DUTCH_TOP = 92;
function dutchPlan(a) {
  const P = plan(a, { extraTop: DUTCH_TOP, wallH: 140, roofH: 0 });
  P.S = P.base - 140; P.Y = 10; P.cx = (P.x0 + P.x1) / 2;
  const s = seedOf(a);
  P.gable = ['stepped', 'neck', 'bell', 'stepped', 'neck'][(s + (a.variant || 0)) % 5];
  const r = rng(s);
  P.lean = (r() - 0.5) * 2.4; // canal houses lean a little
  P.wins = [{ x: P.x0 + 12, y: P.S + 10, w: 22, h: 32 }, { x: P.x1 - 34, y: P.S + 10, w: 22, h: 32 }, { x: P.x0 + 12, y: P.S + 52, w: 22, h: 32 }, { x: P.x1 - 34, y: P.S + 52, w: 22, h: 32 },
    { x: P.x0 + 12, y: P.base - 50, w: 22, h: 32 }, { x: P.cx - 11, y: P.S - 36, w: 22, h: 28 }];
  P.hoist = { x: P.cx - 8, y: P.Y + 14, w: 16, h: 16 };
  P.wins.push(P.hoist);
  return P;
}
function dutchOutline(c, P) {
  const { x0, x1, S, Y, cx, base } = P, xr = x1;
  c.beginPath(); c.moveTo(x0, base); c.lineTo(x0, S);
  if (P.gable === 'stepped') {
    const st = [[x0 + 14, S - 22], [x0 + 26, S - 44], [cx - 13, Y + 2]];
    let px = x0; for (const [x, y] of st) { c.lineTo(px, y); c.lineTo(x, y); px = x; } c.lineTo(px, Y - 4); c.lineTo(2 * cx - px, Y - 4);
    for (const [x, y] of st.slice().reverse()) { c.lineTo(2 * cx - x, y); c.lineTo(2 * cx - (st[st.indexOf(st.find((q) => q[0] === x)) - 1]?.[0] ?? x0), y); }
    c.lineTo(xr, S);
  } else if (P.gable === 'neck') {
    c.bezierCurveTo(x0 + 18, S, cx - 20, S - 6, cx - 17, S - 30); c.lineTo(cx - 17, Y + 14);
    c.lineTo(cx - 21, Y + 14); c.quadraticCurveTo(cx, Y - 10, cx + 21, Y + 14); c.lineTo(cx + 17, Y + 14);
    c.lineTo(cx + 17, S - 30); c.bezierCurveTo(cx + 20, S - 6, xr - 18, S, xr, S);
  } else { // bell
    c.bezierCurveTo(x0 + 2, S - 30, cx - 30, S - 30, cx - 24, S - 56); c.bezierCurveTo(cx - 20, Y + 6, cx - 10, Y - 2, cx, Y - 2);
    c.bezierCurveTo(cx + 10, Y - 2, cx + 20, Y + 6, cx + 24, S - 56); c.bezierCurveTo(cx + 30, S - 30, xr - 2, S - 30, xr, S);
  }
  c.lineTo(xr, base); c.closePath();
}
defineStyle('dutch', {
  size: sized(DUTCH_TOP), pf: dutchPlan, salt: 1039,
  paint(ctx, P, a) {
    const s = seedOf(a), M = DUTCH_BRICK[(a.variant || 0) % 4], SAND = ['#FFF8EA', '#EDE2CC', '#B4A68E'];
    ctx.save(); ctx.translate(P.lean * 0.5, 0); ctx.transform(1, 0, P.lean / 200, 1, -P.lean * P.base / 200, 0);
    // the roof behind, seen over the right shoulder
    ctx.fillStyle = formGrad(ctx, P.cx, P.Y, P.x1 + 14, P.S, ['#6C6E7A', '#454654', '#25262F']);
    ctx.beginPath(); ctx.moveTo(P.cx, P.Y + 8); ctx.lineTo(P.x1 + 14, P.S + 4); ctx.lineTo(P.x1, P.S + 4); ctx.closePath(); ctx.fill();
    // side return
    ctx.fillStyle = formGrad(ctx, P.x1, P.S, P.x1 + 14, P.base, [M[1], M[2], mix(M[2], INK, 0.3)]); ctx.fillRect(P.x1, P.S + 2, 14, P.base - P.S - 2);
    // the front
    dutchOutline(ctx, P);
    const g = ctx.createLinearGradient(P.x0, P.Y, P.x1 * 0.8, P.base); g.addColorStop(0, M[0]); g.addColorStop(0.54, M[1]); g.addColorStop(1, mix(M[1], M[2], 0.4));
    ctx.fillStyle = g; ctx.fill();
    ctx.save(); dutchOutline(ctx, P); ctx.clip(); brickwork(ctx, P.x0, P.Y - 10, P.x1, P.base, M, s, { course: 5, len: 11 }); ctx.restore();
    // sandstone coping along the gable outline
    ctx.save(); dutchOutline(ctx, P); ctx.clip();
    ctx.strokeStyle = SAND[0]; ctx.lineWidth = 7; ctx.lineJoin = 'miter';
    ctx.beginPath(); dutchOutline(ctx, P); ctx.stroke(); ctx.restore();
    // storey bands and the white cornice at the shoulder
    ctx.fillStyle = SAND[1]; ctx.fillRect(P.x0, P.S - 2, P.x1 - P.x0, 4);
    if (P.gable === 'neck') { // claw pieces either side of the neck
      for (const sx of [-1, 1]) { ctx.fillStyle = SAND[0]; ctx.beginPath(); const x = P.cx + sx * 17; ctx.moveTo(x, P.S - 30); ctx.quadraticCurveTo(x + sx * 7, P.S - 22, x + sx * 13, P.S - 2); ctx.lineTo(x, P.S - 2); ctx.closePath(); ctx.fill(); ctx.strokeStyle = rgba(SAND[2], 0.8); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(x + sx * 5, P.S - 12, 2.6, 0, Math.PI * 1.6); ctx.stroke(); }
      ctx.fillStyle = SAND[0]; ctx.fillRect(P.cx - 21, P.Y + 12, 42, 4);
    }
    for (const w of P.wins) {
      if (w === P.hoist) continue;
      drawWindow(ctx, w, { frame: '#FFFDF6', jamb: '#2A2E38' });
      ctx.fillStyle = SAND[0]; ctx.beginPath(); ctx.moveTo(w.x - 5, w.y - 3); ctx.quadraticCurveTo(w.x + w.w / 2, w.y - 12, w.x + w.w + 5, w.y - 3); ctx.lineTo(w.x + w.w + 5, w.y); ctx.lineTo(w.x - 5, w.y); ctx.closePath(); ctx.fill();
    }
    // the hoist door and beam with its hook
    const hd = P.hoist;
    ctx.fillStyle = '#FFFDF6'; ctx.fillRect(hd.x - 3, hd.y - 3, hd.w + 6, hd.h + 5);
    ctx.fillStyle = formGrad(ctx, hd.x, hd.y, hd.x + hd.w, hd.y + hd.h, ['#5E9A7A', '#2E6A50', '#1A3E30']); ctx.fillRect(hd.x, hd.y, hd.w, hd.h);
    ctx.fillStyle = formGrad(ctx, 0, hd.y - 10, 0, hd.y - 5, MAT.timber); ctx.fillRect(P.cx - 3, hd.y - 11, 6, 6); ctx.fillRect(P.cx - 2, hd.y - 11, 12, 4);
    ctx.strokeStyle = '#2A2E38'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(P.cx + 8, hd.y - 7); ctx.lineTo(P.cx + 8, hd.y + 2); ctx.arc(P.cx + 6.5, hd.y + 2, 1.5, 0, Math.PI); ctx.stroke();
    ctx.restore();
    // the door: a stoop of three steps is the canal-house entrance
    door(ctx, { ...P, doorW: 26, doorH: 50 }, { color: pick([['#5E9A7A', '#2E6A50', '#1A3E30'], ['#2A2E38', '#1A1C24', '#0E0F14'], ['#B4313D', '#8A2230', '#5A1520']], s) });
  },
});

// ── the windmill: an octagonal thatched smock on a brick base, a gallery,
// a boat-shaped cap; the sails turn slowly in the live layer ──
const MILL_TOP = 72;
function millPlan(a) {
  const W = a.w * 64, H = a.h * 64 + MILL_TOP;
  const P = { W, H, base: H - 4, cx: W / 2 - 4, hub: { x: W / 2 - 4, y: 40 }, usable: false };
  P.wins = [{ x: P.cx - 6, y: H - 84, w: 12, h: 16 }];
  return P;
}
defineStyle('windmill', {
  size: sized(MILL_TOP), pf: millPlan, salt: 1049,
  paint(ctx, P) {
    const cx = P.cx, TH = ['#B6A276', '#7E6A48', '#4A3E2E'], BR = DUTCH_BRICK[0];
    // brick base
    const bt = P.base - 40;
    ctx.fillStyle = formGrad(ctx, cx - 40, bt, cx + 40, P.base, BR); ctx.beginPath(); ctx.moveTo(cx - 42, P.base - 4); ctx.lineTo(cx - 38, bt); ctx.lineTo(cx + 38, bt); ctx.lineTo(cx + 42, P.base - 4); ctx.closePath(); ctx.fill();
    brickwork(ctx, cx - 42, bt, cx + 42, P.base - 4, BR, 5, { course: 5, len: 11 });
    ctx.fillStyle = rgba(BR[2], 0.45); ctx.fillRect(cx + 24, bt, 18, P.base - bt - 4);
    // thatched smock: tapering octagon, three facets visible
    const tt = P.hub.y + 8, hwT = 20, hwB = 36;
    const facet = (a0, a1, col) => { ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(cx + hwB * a0, bt); ctx.lineTo(cx + hwT * a0, tt); ctx.lineTo(cx + hwT * a1, tt); ctx.lineTo(cx + hwB * a1, bt); ctx.closePath(); ctx.fill(); };
    facet(-1, -0.42, formGrad(ctx, cx - hwB, tt, cx, bt, [mix(TH[0], '#FFD39B', 0.2), TH[0], TH[1]])); facet(-0.42, 0.42, formGrad(ctx, 0, tt, 0, bt, [TH[0], TH[1], TH[1]])); facet(0.42, 1, formGrad(ctx, cx, tt, cx + hwB, bt, [TH[1], TH[2], mix(TH[2], INK, 0.2)]));
    ctx.save(); ctx.beginPath(); ctx.moveTo(cx - hwB, bt); ctx.lineTo(cx - hwT, tt); ctx.lineTo(cx + hwT, tt); ctx.lineTo(cx + hwB, bt); ctx.closePath(); ctx.clip();
    const r = rng(9); ctx.strokeStyle = rgba(TH[2], 0.45); ctx.lineWidth = 1;
    for (let k = 0; k < 60; k++) { const t = r(), y = tt + (bt - tt) * r(), hw = hwT + (hwB - hwT) * ((y - tt) / (bt - tt)), x = cx + (t * 2 - 1) * hw; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (x - cx) * 0.04, y + 9); ctx.stroke(); }
    ctx.restore();
    // the reefing stage (gallery) round the base of the smock
    ctx.fillStyle = rgba(OCC, 0.35); ctx.fillRect(cx - 48, bt + 4, 96, 5);
    ctx.fillStyle = formGrad(ctx, cx - 48, bt - 2, cx + 48, bt + 4, MAT.timber); ctx.fillRect(cx - 48, bt - 2, 96, 5);
    ctx.strokeStyle = '#3A2C24'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(cx - 48, bt - 12); ctx.lineTo(cx + 48, bt - 12); for (let x = cx - 48; x <= cx + 48; x += 8) { ctx.moveTo(x, bt - 12); ctx.lineTo(x, bt - 2); } ctx.stroke();
    drawWindow(ctx, P.wins[0], { frame: '#FFFDF6', jamb: '#2A2E38' });
    door(ctx, { ...P, doorCx: cx, doorW: 20, doorH: 28, stack: 8, sill: P.H - 8, doorCxFix: 1 }, { color: ['#5E9A7A', '#2E6A50', '#1A3E30'], decorative: true, plain: true });
    // the cap: a boat-shaped thatched hood, the windshaft pointing out
    const cy = P.hub.y;
    ctx.fillStyle = formGrad(ctx, cx - 26, cy - 22, cx + 26, cy + 10, TH); ctx.beginPath(); ctx.moveTo(cx - 25, tt + 2); ctx.quadraticCurveTo(cx - 24, cy - 20, cx, cy - 22); ctx.quadraticCurveTo(cx + 24, cy - 20, cx + 25, tt + 2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = rgba(TH[2], 0.5); ctx.beginPath(); ctx.moveTo(cx + 4, cy - 21); ctx.quadraticCurveTo(cx + 24, cy - 20, cx + 25, tt + 2); ctx.lineTo(cx + 8, tt + 2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#E9E2D0'; ctx.fillRect(cx - 26, tt, 52, 3);
  },
  live(ctx, a) { // four latticed sails round the hub, one slow turn every ~14 s
    const P = millPlan(a), H = P.H, hx = P.hub.x, hy = P.hub.y - H;
    const t = a.scene && a.scene.reducedMotion ? 0.4 : a.t * 0.45 + (a.x || 0);
    ctx.save(); ctx.translate(hx, hy);
    for (let k = 0; k < 4; k++) {
      const ang = t + k * Math.PI / 2;
      ctx.save(); ctx.rotate(ang);
      ctx.fillStyle = '#3A2C24'; ctx.fillRect(-1.6, -2, 3.2, -60 + 2);
      ctx.fillStyle = 'rgba(244,236,216,0.92)'; ctx.fillRect(2, -58, 11, 44);
      ctx.strokeStyle = '#5A4434'; ctx.lineWidth = 0.9; ctx.beginPath();
      for (let y = -58; y <= -14; y += 5.5) { ctx.moveTo(-1.5, y); ctx.lineTo(13, y); }
      ctx.moveTo(13, -58); ctx.lineTo(13, -14); ctx.stroke();
      ctx.restore();
    }
    ctx.fillStyle = '#3A2C24'; ctx.beginPath(); ctx.arc(0, 0, 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#7E6A48'; ctx.beginPath(); ctx.arc(-1, -1, 2, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  },
});

// ── Paris: Haussmann fronts — cream ashlar, iron balconies on the second and
// fifth floors, zinc mansard with dormers and pots; a boulangerie, a café ──
const HM_TOP = 52;
function hmPlan(a) {
  const P = plan(a, { extraTop: HM_TOP, wallH: a.h >= 3 ? 136 : 98, roofH: 30 });
  P.shopY = P.base - 46;
  const rows = []; for (let y = P.eave + 10; y < P.shopY - 30; y += 38) rows.push(y);
  P.rows = rows;
  P.wins = rows.flatMap((y) => windowRow(P, y, { w: 18, h: 30, gap: 34, margin: 14, skipDoor: false }));
  P.mansardTop = P.eave - 28;
  P.kind = /boulang/i.test(nameOf(a)) ? 'bakery' : (a.variant || 0) === 2 ? 'cafe' : 'porte';
  P.shop = { x: P.x0 + 8, y: P.shopY + 6, w: P.doorCx - P.doorW / 2 - P.x0 - 22, h: 30, kind: 'shop' };
  if (P.kind !== 'porte') P.wins.push(P.shop);
  P.dorms = [];
  const n = Math.max(2, Math.round((P.x1 - P.x0) / 52));
  for (let i = 0; i < n; i++) { const cx = P.x0 + (P.x1 - P.x0) * (i + 0.5) / n; P.dorms.push({ x: cx - 6, y: P.mansardTop + 8, w: 12, h: 15 }); }
  P.wins.push(...P.dorms);
  return P;
}
defineStyle('haussmann', {
  size: sized(HM_TOP), pf: hmPlan, salt: 1051,
  paint(ctx, P, a) {
    const s = seedOf(a), ST = ['#FFF6E2', '#EADBBE', '#AC9A7E'], ZN = ['#B9C9DA', '#7A8EA8', '#46566E'];
    facade(ctx, P, ST, { seed: s, tex: (c, x0, y0, x1, y1, m, sd) => ashlar(c, x0, y0, x1, y1, m, sd, { course: 10, len: 30 }) });
    // rusticated ground floor: deep horizontal joints
    ctx.fillStyle = rgba(ST[2], 0.45); for (let y = P.shopY; y < P.base - 7; y += 8) ctx.fillRect(P.x0, y, P.x1 - P.x0 + 14, 1.8);
    ctx.fillStyle = ST[0]; ctx.fillRect(P.x0 - 2, P.shopY - 4, P.x1 - P.x0 + 18, 4);
    P.rows.forEach((y, ri) => {
      for (const w of P.wins.filter((q) => q.y === y)) {
        drawWindow(ctx, w, { frame: '#FFF8EA', jamb: '#2E3040' });
        ctx.fillStyle = ST[0]; ctx.fillRect(w.x - 4, w.y - 6, w.w + 8, 3);
        if (ri !== 0 && ri !== P.rows.length - 1) balcony(ctx, w.x - 3, w.y + w.h + 2, w.w + 6, { h: 9, iron: '#22262E', scroll: false });
      }
      if (ri === 0 || ri === P.rows.length - 1) balcony(ctx, P.x0 + 2, y + 32, P.x1 - P.x0 + 8, { h: 10, iron: '#22262E' });
    });
    // ground floor
    if (P.kind === 'porte') { archOpening(ctx, P.x0 + 14, P.shopY + 8, 30, 32, { surround: ST[0], depth: '#2E3040' }); }
    else {
      const sh = P.shop, col = P.kind === 'bakery' ? ['#4E6EA8', '#2C4A80', '#1A2E54'] : ['#B4313D', '#8A2230', '#5A1520'];
      ctx.fillStyle = formGrad(ctx, sh.x - 6, sh.y - 12, sh.x + sh.w + 6, sh.y + sh.h, col); ctx.fillRect(sh.x - 6, sh.y - 12, sh.w + 12, sh.h + 14);
      ctx.fillStyle = '#E2B64A'; ctx.fillRect(sh.x - 2, sh.y - 8, sh.w + 4, 1.5);
      ctx.fillStyle = formGrad(ctx, 0, sh.y, 0, sh.y + sh.h, MAT.glass, 0.34); ctx.fillRect(sh.x, sh.y, sh.w, sh.h);
      ctx.fillStyle = 'rgba(52,87,118,0.35)'; ctx.fillRect(sh.x, sh.y + sh.h * 0.5, sh.w, sh.h * 0.5);
      if (P.kind === 'bakery') for (let i = 0; i < 5; i++) { ctx.fillStyle = MAT.timber[i % 2]; ctx.beginPath(); ctx.ellipse(sh.x + 5 + i * (sh.w - 10) / 4, sh.y + sh.h - 6, 5, 1.8, -0.3, 0, Math.PI * 2); ctx.fill(); }
      awning(ctx, sh.x - 8, sh.y - 22, sh.w + 16, 12, P.kind === 'bakery' ? ['#2C4A80', '#F6EBD8'] : ['#B4313D', '#F6EBD8'], { stripes: 7, lift: 3 });
    }
    door(ctx, { ...P, doorW: 26, doorH: 40 }, { color: ['#3E5A4A', '#26382E', '#14201A'] });
    // cornice, then the zinc mansard with dormers and chimney pots
    cornice(ctx, P.x0, P.x1, P.eave - 3, ST, { h: 7 });
    mansard(ctx, P, ZN, { top: P.mansardTop, dormers: P.dorms.length, seed: s, stacks: 2 });
  },
});

// ── the Eiffel Tower: open legs and the great arch, two cross decks, the
// tapering shaft and the top; floodlit gold at night ──
const EF_TOP = 170;
function efPlan(a) {
  const W = a.w * 64, H = a.h * 64 + EF_TOP;
  const P = { W, H, base: H - 4, cx: W / 2, usable: false };
  P.d1 = H - 150; P.d2 = H - 262; P.d3 = H - 420;
  P.wins = [{ x: P.cx - 56, y: P.d1 - 8, w: 112, h: 6, kind: 'strip', always: true }, { x: P.cx - 28, y: P.d2 - 6, w: 56, h: 5, kind: 'strip', always: true }];
  return P;
}
function efHalfWidth(P, y) { // the tower's outer profile: concave, fast at the foot, a needle at the top
  const t = (P.base - y) / (P.base - 8);
  return 8 + (P.W / 2 - 10) * Math.pow(1 - Math.min(1, t), 2.6);
}
function efLattice(ctx, P, col, lw = 1) {
  ctx.strokeStyle = col; ctx.lineWidth = lw;
  ctx.beginPath();
  for (let y = P.base - 6; y > 24; y -= 12) {
    const hw0 = efHalfWidth(P, y), hw1 = efHalfWidth(P, y - 12);
    for (const sx of [-1, 1]) { // X bracing in each leg face
      const leg = y > P.d1 ? Math.max(10, hw0 * 0.32) : hw0;
      ctx.moveTo(P.cx + sx * hw0, y); ctx.lineTo(P.cx + sx * (hw1 - (y > P.d1 ? leg : hw1 * 2)), y - 12);
      ctx.moveTo(P.cx + sx * (hw0 - (y > P.d1 ? leg : hw0 * 2)), y); ctx.lineTo(P.cx + sx * hw1, y - 12);
    }
  }
  ctx.stroke();
}
defineStyle('eiffel', {
  size: sized(EF_TOP), pf: efPlan, salt: 1061,
  paint(ctx, P) {
    const BZ = ['#D9B48A', '#9A7048', '#583E2A'], cx = P.cx;
    // the silhouette: two legs below the first deck, one shaft above
    const outline = (c) => {
      c.beginPath(); c.moveTo(cx, 8);
      for (let y = 10; y <= P.base; y += 6) c.lineTo(cx + efHalfWidth(P, y), y);
      c.lineTo(cx + efHalfWidth(P, P.base) - 26, P.base);
      // the great arch between the legs, under the first deck
      c.quadraticCurveTo(cx + 46, P.d1 + 30, cx, P.d1 + 26); c.quadraticCurveTo(cx - 46, P.d1 + 30, cx - efHalfWidth(P, P.base) + 26, P.base);
      for (let y = P.base; y >= 10; y -= 6) c.lineTo(cx - efHalfWidth(P, y), y);
      c.closePath();
    };
    outline(ctx);
    ctx.fillStyle = formGrad(ctx, cx - P.W / 2, 0, cx + P.W / 2, P.base, [BZ[1], mix(BZ[1], BZ[2], 0.5), BZ[2]]); ctx.globalAlpha = 0.5; ctx.fill(); ctx.globalAlpha = 1;
    // the open lattice: lit left, shaded right
    ctx.save(); outline(ctx); ctx.clip();
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, cx, P.H); ctx.clip(); efLattice(ctx, P, BZ[0], 1.2); ctx.restore();
    ctx.save(); ctx.beginPath(); ctx.rect(cx, 0, cx, P.H); ctx.clip(); efLattice(ctx, P, BZ[2], 1.2); ctx.restore();
    ctx.restore();
    // corner members: four thick edges
    ctx.lineWidth = 4; ctx.lineCap = 'round';
    for (const sx of [-1, 1]) {
      ctx.strokeStyle = sx < 0 ? BZ[0] : BZ[2];
      ctx.beginPath(); ctx.moveTo(cx + sx * 5, 12); for (let y = 12; y <= P.base; y += 6) ctx.lineTo(cx + sx * efHalfWidth(P, y), y); ctx.stroke();
      ctx.strokeStyle = sx < 0 ? BZ[1] : mix(BZ[2], INK, 0.2); ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(cx + sx * (efHalfWidth(P, P.d1) - 18), P.d1 + 2); ctx.quadraticCurveTo(cx + sx * (efHalfWidth(P, P.base) - 40), P.base - 60, cx + sx * (efHalfWidth(P, P.base) - 26), P.base); ctx.stroke();
      ctx.lineWidth = 4;
    }
    // the arch under the first deck
    ctx.strokeStyle = BZ[1]; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.moveTo(cx - efHalfWidth(P, P.base) + 28, P.base - 6); ctx.quadraticCurveTo(cx - 46, P.d1 + 30, cx, P.d1 + 26); ctx.quadraticCurveTo(cx + 46, P.d1 + 30, cx + efHalfWidth(P, P.base) - 28, P.base - 6); ctx.stroke();
    // decks: a lit top edge, railing, a band with arched panels and its occlusion
    for (const [y, hw, h] of [[P.d1, efHalfWidth(P, P.d1) + 8, 14], [P.d2, efHalfWidth(P, P.d2) + 7, 10], [P.d3, efHalfWidth(P, P.d3) + 5, 7]]) {
      ctx.fillStyle = rgba(OCC, 0.35); ctx.fillRect(cx - hw, y + h, hw * 2, 4);
      ctx.fillStyle = formGrad(ctx, cx - hw, y, cx + hw, y + h, BZ); ctx.fillRect(cx - hw, y, hw * 2, h);
      ctx.fillStyle = rgba(BZ[2], 0.6); for (let x = cx - hw + 4; x < cx + hw - 4; x += 7) { ctx.beginPath(); ctx.arc(x + 3, y + h - 1, 2.6, Math.PI, 0); ctx.fill(); }
      ctx.strokeStyle = BZ[2]; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(cx - hw, y - 5); ctx.lineTo(cx + hw, y - 5); for (let x = cx - hw; x <= cx + hw; x += 4) { ctx.moveTo(x, y - 5); ctx.lineTo(x, y); } ctx.stroke();
    }
    // the top: lantern and mast
    ctx.fillStyle = formGrad(ctx, cx - 7, 12, cx + 7, 30, BZ); ctx.fillRect(cx - 7, 14, 14, 14);
    ctx.fillStyle = BZ[2]; ctx.fillRect(cx - 9, 12, 18, 3);
    ctx.fillStyle = '#C9CDD4'; ctx.fillRect(cx - 1, 0, 2, 13);
  },
  glow(ctx, P) { // floodlit: the iron lights up warm gold
    ctx.save(); ctx.globalAlpha = 0.55; efLattice(ctx, P, '#FFB75A', 1.2); ctx.restore();
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,190,100,0.7)';
    for (const sx of [-1, 1]) { ctx.beginPath(); ctx.moveTo(P.cx + sx * 5, 12); for (let y = 12; y <= P.base; y += 6) ctx.lineTo(P.cx + sx * efHalfWidth(P, y), y); ctx.stroke(); }
    ctx.fillStyle = '#FFF1AD'; ctx.fillRect(P.cx - 3, 16, 6, 8);
  },
});

// ── the Riviera: pastel villas, louvred shutters, barrel-tile hips, one striped shade ──
const RIV_WALL = [['#FFD9A6', '#F0B370', '#A8744A'], ['#FFD3C6', '#EFA592', '#A46A60'], ['#FFF0B8', '#F2D27A', '#A88F4A'], ['#FFCFA8', '#EC9C6E', '#A0624A']];
const RIV_SHUT = [['#9FD0B0', '#4E9A72', '#2C5E46'], ['#B4CDE6', '#6E94BC', '#3E5E82']];
function rivPlan(a) {
  const P = plan(a, { wallH: 78, roofH: 30, inset: 26 });
  P.bell = /castle hill/i.test(nameOf(a));
  P.wins = [{ x: P.x0 + 14, y: P.eave + 14, w: 20, h: 30 }, { x: P.x0 + 14, y: P.eave + 52, w: 20, h: 18 }];
  if (a.w >= 3) P.wins.push({ x: P.x1 - 36, y: P.eave + 14, w: 20, h: 30 });
  else P.wins.push({ x: P.doorCx - 10, y: P.eave + 12, w: 20, h: 18 });
  if (P.bell) { P.wins = [{ x: P.W / 2 - 6, y: 40, w: 12, h: 18, kind: 'arch' }]; }
  return P;
}
defineStyle('riviera', {
  pf: rivPlan, salt: 1063,
  paint(ctx, P, a) {
    const s = seedOf(a), v = a.variant || 0;
    if (P.bell) { // Castle Hill: the round Bellanda tower in honey limestone, a crenellated top
      const cx = P.W / 2 - 4, rw = 40, top = 30, ST = ['#FFE9C4', '#DDBB8C', '#9C7A5C'];
      ctx.fillStyle = cylGrad(ctx, cx - rw, cx + rw, ST); ctx.fillRect(cx - rw, top, rw * 2, P.base - top);
      ctx.save(); ctx.beginPath(); ctx.rect(cx - rw, top, rw * 2, P.base - top); ctx.clip(); ashlar(ctx, cx - rw, top, cx + rw, P.base, ST, s, { course: 10, len: 18 }); ctx.restore();
      ctx.fillStyle = formGrad(ctx, 0, top - 10, 0, top + 2, ST); ctx.beginPath(); ctx.ellipse(cx, top, rw + 3, 8, 0, 0, Math.PI * 2); ctx.fill();
      for (let k = -3; k <= 3; k++) { const x = cx + Math.sin(k / 3.4 * Math.PI / 2) * (rw - 2); ctx.fillStyle = k < 0 ? ST[0] : ST[1]; ctx.fillRect(x - 4, top - 6 + Math.abs(k) * 0.8, 8, 10); }
      for (const w of P.wins) drawWindow(ctx, w, { arch: true, frame: ST[0], jamb: '#3A2C30' });
      flag(ctx, cx + 18, top - 40, 0, ['#D24C45', '#FFFDF6'], { w: 12, h: 7 });
      door(ctx, { ...P, doorCx: cx, doorW: 24, doorH: 36 }, { color: ['#C9824E', '#9A5A36', '#5E3030'] });
      return;
    }
    const WM = RIV_WALL[v % 4], SH = RIV_SHUT[(s + v) % 2];
    facade(ctx, P, WM, { seed: s, tex: (c, x0, y0, x1, y1, m) => { c.fillStyle = rgba(m[2], 0.06); c.beginPath(); c.ellipse(x0 + (x1 - x0) * 0.66, y0 + 30, 26, 10, 0, 0, Math.PI * 2); c.fill(); } });
    // pale quoins and a string course
    ctx.fillStyle = mix(WM[0], '#FFFFFF', 0.5); for (let y = P.eave + 2, k = 0; y < P.base - 10; y += 10, k++) ctx.fillRect(P.x0, y, k % 2 ? 9 : 6, 9);
    ctx.fillStyle = mix(WM[0], '#FFFFFF', 0.45); ctx.fillRect(P.x0, P.eave + 47, P.x1 - P.x0, 3);
    for (const w of P.wins) { if (w.h > 20) shutters(ctx, w, SH); drawWindow(ctx, w, { frame: '#FFF8EA', jamb: '#3A2C30' }); }
    // a striped shade over the upper window, its corner lifting
    const w0 = P.wins[0];
    awning(ctx, w0.x - 8, w0.y - 13, w0.w + 16, 9, v % 2 ? ['#2E6FB0', '#F6F0E2'] : ['#E2577A', '#F6F0E2'], { stripes: 5, lift: 2.5 });
    balcony(ctx, P.doorCx - 22, P.eave + 44, 44, { iron: '#26303A', h: 10 });
    door(ctx, P, { color: SH });
    hipRoof(ctx, P, ROOF_MATS.terracotta, { seed: s, courses: 30 });
    barrelTiles(ctx, P, ROOF_MATS.terracotta, { pitch: 7 });
    // a pot of geraniums on the sill and a sliver of climbing bougainvillea
    const r = rng(s); for (let i = 0; i < 9; i++) { ctx.fillStyle = i % 3 ? '#D9367E' : '#F27AAE'; ctx.beginPath(); ctx.arc(P.x1 - 4 - r() * 10, P.eave + 6 + i * 6 + r() * 3, 2.6, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = '#3E8A50'; for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.ellipse(P.x1 - 2 - r() * 10, P.eave + 8 + i * 9, 3, 1.6, 0.6, 0, Math.PI * 2); ctx.fill(); }
  },
});

// ── the Palais des Festivals (Cannes): pale modern block, glass, and the red-carpet steps ──
function palPlan(a) {
  const P = plan(a, { wallH: 82, roofH: 0 });
  P.glass = { x: P.x0 + 8, y: P.eave + 12, w: P.x1 - P.x0 - 16, h: 28, kind: 'strip' };
  P.wins = [P.glass];
  return P;
}
defineStyle('palais', {
  pf: palPlan, salt: 1069, allLit: true,
  paint(ctx, P) {
    const C = ['#FFFDF6', '#E7E3DA', '#A8A296'];
    facade(ctx, P, C, { seed: 3 });
    const g = P.glass;
    ctx.fillStyle = '#2A3446'; ctx.fillRect(g.x - 2, g.y - 2, g.w + 4, g.h + 4);
    curtainWall(ctx, g.x, g.x + g.w, g.y, g.y + g.h, GLASS.lake, { floor: 14, ret: 0, mull: 12 });
    // the red carpet: a cascade of cream steps with the runner up the middle
    const cx = P.doorCx, stepTop = P.base - 34;
    for (let i = 0; i < 6; i++) { const y = stepTop + i * 5, w = 56 + i * 8; ctx.fillStyle = formGrad(ctx, cx - w / 2, y, cx + w / 2, y + 5, ['#FFFDF6', '#E7E3DA', '#B8B2A6']); ctx.fillRect(cx - w / 2, y, w, 5); ctx.fillStyle = rgba(OCC, 0.25); ctx.fillRect(cx - w / 2, y + 4, w, 1.2); }
    ctx.fillStyle = formGrad(ctx, cx - 11, stepTop, cx + 11, P.base, ['#E8505E', '#C42838', '#82182A']); ctx.beginPath(); ctx.moveTo(cx - 9, stepTop); ctx.lineTo(cx + 9, stepTop); ctx.lineTo(cx + 13, P.base); ctx.lineTo(cx - 13, P.base); ctx.closePath(); ctx.fill();
    ctx.fillStyle = rgba('#5A0E1A', 0.5); for (let i = 1; i < 6; i++) ctx.fillRect(cx - 10 - i * 0.6, stepTop + i * 5 - 0.6, 20 + i * 1.2, 1);
    ctx.fillStyle = '#2A3446'; ctx.fillRect(cx - 14, stepTop - 22, 28, 22); ctx.fillStyle = formGrad(ctx, 0, stepTop - 20, 0, stepTop, MAT.glass, 0.34); ctx.fillRect(cx - 12, stepTop - 20, 24, 20);
    flatTop(ctx, P.x0, P.x1, P.eave, { depth: 12, M: ['#E9E6DE', '#C4C0B6', '#8E897E'] });
    for (const [fx, col] of [[P.x0 + 8, '#2E6FB0'], [P.x0 + 26, '#D24C45'], [P.x1 - 8, '#E2B64A']]) flag(ctx, fx, P.eave - 34, 0, [col], { w: 10, h: 7 });
  },
});

// ── the Monte-Carlo casino: Beaux-Arts cream, the clock between two towers kept well apart ──
const CAS_TOP = 70;
function casPlan(a) {
  const P = plan(a, { extraTop: CAS_TOP, wallH: 92, roofH: 26, inset: 18 });
  P.towers = [P.x0 + 16, P.x1 - 2];
  P.wins = [...windowRow(P, P.eave + 16, { w: 16, h: 30, gap: 30, margin: 40 }).map((w) => ({ ...w, kind: 'arch' })),
    { x: P.doorCx - 9, y: P.eave - 26, w: 18, h: 18, kind: 'round', always: true }];
  return P;
}
defineStyle('casino', {
  size: sized(CAS_TOP), pf: casPlan, salt: 1087,
  paint(ctx, P) {
    const ST = ['#FFF3DC', '#E9D3AE', '#A88E6A'], CU = ['#B9D9CC', '#6E9E8A', '#3E6456'], GOLD = '#D9A93E';
    facade(ctx, P, ST, { seed: 81, tex: (c, x0, y0, x1, y1, m, sd) => ashlar(c, x0, y0, x1, y1, m, sd, { course: 10, len: 26 }) });
    for (const w of P.wins) if (w.kind === 'arch') { drawWindow(ctx, w, { arch: true, frame: '#FFF8EA', jamb: '#3A2C30' }); ctx.fillStyle = GOLD; ctx.fillRect(w.x - 3, w.y + w.h + 7, w.w + 6, 1.5); }
    // a glazed marquise canopy over the entrance
    const cx = P.doorCx;
    door(ctx, { ...P, doorW: 30, doorH: 44 }, { color: ['#4E6E5E', '#2E4A3E', '#1A2A22'], glass: true });
    ctx.fillStyle = rgba(OCC, 0.3); ctx.fillRect(cx - 30, P.sill - 50, 60, 5);
    ctx.fillStyle = formGrad(ctx, 0, P.sill - 60, 0, P.sill - 50, MAT.glass, 0.34); ctx.beginPath(); ctx.moveTo(cx - 34, P.sill - 50); ctx.quadraticCurveTo(cx, P.sill - 64, cx + 34, P.sill - 50); ctx.lineTo(cx + 30, P.sill - 47); ctx.lineTo(cx - 30, P.sill - 47); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#2A2E38'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(cx - 34, P.sill - 50); ctx.quadraticCurveTo(cx, P.sill - 64, cx + 34, P.sill - 50); ctx.stroke();
    hipRoof(ctx, P, ['#A9B4C2', '#67748A', '#3D4658'], { seed: 83, courses: 8 });
    // the clock pediment with two reclining figures
    ctx.fillStyle = formGrad(ctx, cx - 38, P.eave - 40, cx + 38, P.eave, ST); ctx.beginPath(); ctx.moveTo(cx - 40, P.eave + 2); ctx.lineTo(cx - 30, P.eave - 26); ctx.quadraticCurveTo(cx, P.eave - 46, cx + 30, P.eave - 26); ctx.lineTo(cx + 40, P.eave + 2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = GOLD; ctx.beginPath(); ctx.arc(cx, P.eave - 17, 11, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#FFFDF2'; ctx.beginPath(); ctx.arc(cx, P.eave - 17, 8.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#2A2A3A'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(cx, P.eave - 17); ctx.lineTo(cx, P.eave - 23); ctx.moveTo(cx, P.eave - 17); ctx.lineTo(cx + 4, P.eave - 15); ctx.stroke();
    for (const sx of [-1, 1]) { ctx.fillStyle = formGrad(ctx, cx + sx * 30 - 8, P.eave - 30, cx + sx * 30 + 8, P.eave - 20, ST); ctx.beginPath(); ctx.ellipse(cx + sx * 24, P.eave - 25, 9, 3.5, sx * 0.4, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.arc(cx + sx * 31, P.eave - 29, 2.6, 0, Math.PI * 2); ctx.fill(); }
    // the two towers, far apart: square shafts, arched belvederes, swelling copper caps with finials
    for (const tx of P.towers) {
      const tw = 30, x = tx - tw / 2, top = 28;
      ctx.fillStyle = mix(ST[2], INK, 0.1); ctx.fillRect(x + tw, top + 6, 5, P.eave - top);
      ctx.fillStyle = formGrad(ctx, x, top, x + tw, P.eave + 20, ST); ctx.fillRect(x, top, tw, P.eave - top + 6);
      archOpening(ctx, x + 8, top + 12, 14, 22, { surround: ST[0], depth: '#3A3A48', band: 2 });
      ctx.fillStyle = ST[0]; ctx.fillRect(x - 3, top - 2, tw + 6, 4);
      ctx.fillStyle = formGrad(ctx, x - 2, 0, x + tw + 2, top, CU); ctx.beginPath(); ctx.moveTo(x - 2, top - 1); ctx.bezierCurveTo(x - 4, top - 18, tx - 6, top - 20, tx, 4); ctx.bezierCurveTo(tx + 6, top - 20, x + tw + 4, top - 18, x + tw + 2, top - 1); ctx.closePath(); ctx.fill();
      ctx.fillStyle = rgba(CU[2], 0.45); ctx.beginPath(); ctx.moveTo(tx + 2, 6); ctx.bezierCurveTo(tx + 7, top - 20, x + tw + 4, top - 18, x + tw + 2, top - 1); ctx.lineTo(tx + 6, top - 1); ctx.closePath(); ctx.fill();
      ctx.fillStyle = GOLD; ctx.fillRect(tx - 0.8, -2, 1.6, 8); ctx.beginPath(); ctx.arc(tx, -2, 1.8, 0, Math.PI * 2); ctx.fill();
    }
  },
});

// ── Iberia and Andalusia: whitewash and blue doors, fuchsia flowers; a Lisbon
// pastelaria in azulejo; a tapas bar; a beach chiringuito ──
const LIME = ['#FFFEF8', '#F2ECDE', '#B8AE9C'];
function medPlan(a) {
  const n = nameOf(a), map3 = a.w >= 3;
  const kind = /pastelaria/i.test(n) ? 'azulejo' : /chiringuito/i.test(n) ? 'beach' : /tapas/i.test(n) ? 'tapas' : 'white';
  const P = plan(a, { wallH: kind === 'beach' ? 54 : 70, roofH: kind === 'beach' ? 30 : 24, inset: 20 });
  P.kind = kind;
  P.wins = kind === 'beach' ? [] : [{ x: P.x0 + 14, y: P.eave + 14, w: 20, h: 26 }];
  if (map3) P.wins.push({ x: P.x1 - 34, y: P.eave + 14, w: 20, h: 26 });
  if (kind === 'tapas' || kind === 'azulejo') { P.shop = { x: P.x0 + 10, y: P.eave + 22, w: 34, h: 30, kind: 'shop' }; P.wins = [P.shop]; }
  return P;
}
function azulejo(ctx, x0, y0, x1, y1) {
  for (let y = y0; y < y1; y += 8) for (let x = x0; x < x1; x += 8) {
    ctx.fillStyle = '#F4F6F4'; ctx.fillRect(x, y, 7.6, 7.6);
    ctx.fillStyle = '#2B5FAE'; ctx.beginPath(); ctx.moveTo(x + 3.8, y + 0.5); ctx.quadraticCurveTo(x + 4.8, y + 2.8, x + 7.1, y + 3.8); ctx.quadraticCurveTo(x + 4.8, y + 4.8, x + 3.8, y + 7.1); ctx.quadraticCurveTo(x + 2.8, y + 4.8, x + 0.5, y + 3.8); ctx.quadraticCurveTo(x + 2.8, y + 2.8, x + 3.8, y + 0.5); ctx.fill();
    ctx.fillStyle = '#E8B23E'; ctx.beginPath(); ctx.arc(x + 3.8, y + 3.8, 1.1, 0, Math.PI * 2); ctx.fill();
  }
}
defineStyle('med', {
  pf: medPlan, salt: 1091,
  paint(ctx, P, a) {
    const s = seedOf(a), k = P.kind;
    if (k === 'beach') { // timber stilts, a reed roof, blue-white boards, a counter
      const WD = MAT.driftwood;
      facade(ctx, P, ['#F6F8FA', '#DCE6EE', '#98A8B6'], { seed: s, found: false, tex: (c, x0, y0, x1, y1, m) => { for (let y = y0 + 8; y < y1; y += 8) { c.fillStyle = y % 16 ? rgba('#2E6FB0', 0.55) : rgba(m[2], 0.3); c.fillRect(x0, y, x1 - x0, 3); } } });
      ctx.fillStyle = formGrad(ctx, P.x0, P.base - 30, P.x1, P.base - 22, MAT.timber); ctx.fillRect(P.x0 - 4, P.base - 32, P.x1 - P.x0 + 22, 8);
      ctx.fillStyle = rgba(OCC, 0.3); ctx.fillRect(P.x0, P.base - 24, P.x1 - P.x0 + 14, 3);
      door(ctx, P, { color: ['#7FB4E6', '#2E6FB0', '#1C4478'] });
      // reed thatch: a shaggy hip roof
      hipRoof(ctx, P, ['#E9D29A', '#C6A462', '#7E6438'], { seed: s, courses: 40 });
      ctx.save(); hipClip(ctx, P); ctx.clip(); const r = rng(s); ctx.strokeStyle = rgba('#7E6438', 0.5); ctx.lineWidth = 1;
      for (let i = 0; i < 120; i++) { const x = r() * P.W, y = P.ridge + r() * (P.eave - P.ridge); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (x - P.W / 2) * 0.05, y + 8); ctx.stroke(); }
      ctx.restore();
      ctx.fillStyle = '#C6A462'; for (let x = 0; x < P.W; x += 4) { ctx.beginPath(); ctx.moveTo(x, P.eave - 1); ctx.lineTo(x + 2, P.eave + 5 + (x % 8 ? 0 : 2)); ctx.lineTo(x + 4, P.eave - 1); ctx.fill(); }
      return;
    }
    const WM = k === 'tapas' ? ['#FFE6B8', '#ECC27E', '#A8844E'] : LIME;
    facade(ctx, P, WM, { seed: s, tex: k === 'azulejo' ? (c, x0, y0, x1, y1) => azulejo(c, x0, y0 + 2, x1, y1 - 7) : null });
    // the plinth band (painted ochre or blue at the foot of a white wall)
    if (k === 'white') { ctx.fillStyle = pick(['#E8B86A', '#7FA8D6', '#D9C7A6'], s); ctx.fillRect(P.x0, P.base - 16, P.x1 - P.x0 + 14, 9); }
    for (const w of P.wins) {
      if (w.kind === 'shop') continue;
      drawWindow(ctx, w, { frame: '#FFFEF8', jamb: '#2A3446' });
      // an iron reja grille over the window
      ctx.strokeStyle = '#22262E'; ctx.lineWidth = 1.2; ctx.beginPath(); for (let x = w.x + 3; x < w.x + w.w; x += 4.5) { ctx.moveTo(x, w.y - 2); ctx.lineTo(x, w.y + w.h + 2); } ctx.moveTo(w.x - 2, w.y + w.h * 0.5); ctx.lineTo(w.x + w.w + 2, w.y + w.h * 0.5); ctx.stroke();
    }
    if (P.shop) {
      const sh = P.shop;
      ctx.fillStyle = k === 'azulejo' ? '#2B5FAE' : '#6E2A2E'; ctx.fillRect(sh.x - 4, sh.y - 4, sh.w + 8, sh.h + 8);
      ctx.fillStyle = formGrad(ctx, 0, sh.y, 0, sh.y + sh.h, MAT.glass, 0.34); ctx.fillRect(sh.x, sh.y, sh.w, sh.h);
      ctx.fillStyle = 'rgba(52,87,118,0.35)'; ctx.fillRect(sh.x, sh.y + sh.h * 0.5, sh.w, sh.h * 0.5);
      if (k === 'azulejo') for (let i = 0; i < 4; i++) { const tx = sh.x + 6 + i * 7.5, ty = sh.y + sh.h - 5; ctx.fillStyle = '#E8B86A'; ctx.beginPath(); ctx.ellipse(tx, ty, 3.4, 2, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#9A5A26'; ctx.beginPath(); ctx.arc(tx + 0.6, ty - 0.6, 1.2, 0, Math.PI * 2); ctx.fill(); }
      else { for (let i = 0; i < 3; i++) { ctx.fillStyle = '#8A3A2A'; ctx.beginPath(); ctx.ellipse(sh.x + 8 + i * 9, sh.y + 6, 2, 5, 0, 0, Math.PI * 2); ctx.fill(); } }
      awning(ctx, sh.x - 6, sh.y - 15, sh.w + 12, 10, k === 'azulejo' ? ['#2B5FAE', '#F6F0E2'] : ['#B4313D', '#F2C23E'], { stripes: 5, lift: 2 });
    }
    door(ctx, P, { color: k === 'white' ? ['#7FB4E6', '#2E6FB0', '#1C4478'] : k === 'azulejo' ? ['#5E9A7A', '#2E6A50', '#1A3E30'] : ['#C9824E', '#9A5A36', '#5E3030'] });
    hipRoof(ctx, P, ROOF_MATS.terracotta, { seed: s, courses: 30 });
    barrelTiles(ctx, P, ROOF_MATS.terracotta, { pitch: 7 });
    if (k === 'white') { // bougainvillea spilling over the wall, pots on the white
      const r = rng(s + 3);
      for (let i = 0; i < 26; i++) { const x = P.x0 + 2 + r() * 26, y = P.eave + 2 + r() * 34; ctx.fillStyle = i % 4 === 0 ? '#2F7A44' : i % 2 ? '#D9367E' : '#F05A9A'; ctx.beginPath(); ctx.arc(x, y, 2.4 + r(), 0, Math.PI * 2); ctx.fill(); }
      for (let i = 0; i < 2; i++) { const x = P.x0 + 40 + i * 14, y = P.eave + 52; ctx.fillStyle = formGrad(ctx, x, y, x + 8, y + 7, MAT.terracotta); rr(ctx, x, y, 8, 7, 1); ctx.fill(); ctx.fillStyle = '#E2577A'; ctx.beginPath(); ctx.arc(x + 4, y - 1.5, 3, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#3E8A50'; ctx.beginPath(); ctx.ellipse(x + 1, y + 1, 2.4, 1.4, 0.5, 0, Math.PI * 2); ctx.fill(); }
    }
  },
});

// ── the Sagrada Família: pierced, tapering honey spires with bright finials over a sculpted portal ──
const SF_TOP = 190;
function sfPlan(a) {
  const P = plan(a, { extraTop: SF_TOP, wallH: 150, roofH: 0 });
  P.spires = [[P.x0 + 20, 90, 15], [P.x0 + 62, 20, 17], [P.x1 - 48, 20, 17], [P.x1 - 6, 90, 15]];
  P.wins = [{ x: P.doorCx - 14, y: P.base - 120, w: 28, h: 28, kind: 'round' }];
  return P;
}
defineStyle('sagrada', {
  size: sized(SF_TOP), pf: sfPlan, salt: 1093,
  paint(ctx, P) {
    const ST = ['#F6DDB0', '#D4AE76', '#8E6A44'], cx = P.doorCx;
    // the nave behind, and the great window
    ctx.fillStyle = formGrad(ctx, P.x0, P.eave, P.x1, P.base, ST); ctx.fillRect(P.x0 + 10, P.base - 160, P.x1 - P.x0 - 6, 156);
    drawWindow(ctx, P.wins[0], { frame: ST[0], jamb: '#3A2C30' });
    // spires: parabolic, a vertical slit and spiral perforations, a mosaic finial on each
    for (const [sx, top, hw] of P.spires) {
      const bot = P.base - 70;
      const path = (c) => { c.beginPath(); c.moveTo(sx - hw, bot); c.bezierCurveTo(sx - hw, bot - (bot - top) * 0.55, sx - hw * 0.4, top + 20, sx, top); c.bezierCurveTo(sx + hw * 0.4, top + 20, sx + hw, bot - (bot - top) * 0.55, sx + hw, bot); c.closePath(); };
      path(ctx); ctx.fillStyle = cylGrad(ctx, sx - hw, sx + hw, ST); ctx.fill();
      ctx.save(); path(ctx); ctx.clip();
      ctx.fillStyle = '#4A3A30'; for (let y = top + 34; y < bot - 6; y += 9) { const w = hw * 0.5 * Math.min(1, (y - top) / 80); ctx.beginPath(); ctx.ellipse(sx + Math.sin(y * 0.3) * w * 0.8, y, 1.8, 2.6, 0, 0, Math.PI * 2); ctx.fill(); }
      ctx.fillStyle = rgba('#4A3A30', 0.7); ctx.fillRect(sx - 1.2, bot - 70, 2.4, 60);
      ctx.fillStyle = rgba(ST[0], 0.5); for (let y = top + 30; y < bot; y += 14) { ctx.fillRect(sx - hw, y, hw * 2, 1.2); }
      ctx.restore();
      // the finial: a bright crown of red, gold and white pieces
      const fy = top - 4;
      for (const [dx, dy, col] of [[-4, 2, '#D24C45'], [4, 2, '#E8B23E'], [0, -4, '#FFFDF6'], [-2, -1, '#3E8A50'], [2, -1, '#D24C45']]) { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(sx + dx, fy + dy, 2.6, 0, Math.PI * 2); ctx.fill(); }
    }
    // the sculpted portal: a deep cave-like porch, dripping forms, the gable of the Nativity front
    const py = P.base - 70;
    ctx.fillStyle = formGrad(ctx, P.x0, py - 20, P.x1, P.base, ST); ctx.fillRect(P.x0, py, P.x1 - P.x0 + 6, P.base - py);
    ctx.fillStyle = rgba(ST[2], 0.5); ctx.fillRect(P.x1, py, 6, P.base - py);
    ctx.fillStyle = ST[0]; ctx.beginPath(); ctx.moveTo(cx - 40, py + 2); ctx.bezierCurveTo(cx - 30, py - 50, cx - 6, py - 64, cx, py - 70); ctx.bezierCurveTo(cx + 6, py - 64, cx + 30, py - 50, cx + 40, py + 2); ctx.closePath(); ctx.fill();
    const r = rng(17);
    for (let i = 0; i < 18; i++) { const x = cx - 34 + r() * 68, y = py - 40 + r() * 40; ctx.fillStyle = rgba(ST[2], 0.35); ctx.beginPath(); ctx.ellipse(x, y, 2 + r() * 2, 4 + r() * 4, 0, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = '#3E8A50'; ctx.beginPath(); ctx.moveTo(cx, py - 66); ctx.lineTo(cx - 6, py - 50); ctx.lineTo(cx + 6, py - 50); ctx.closePath(); ctx.fill(); // the cypress of the Nativity
    for (const k of [-1, 1]) archOpening(ctx, cx + k * 36 - 10, py + 12, 20, 40, { surround: ST[0], depth: '#3A2C30', pointed: true, band: 3, key: false });
    door(ctx, { ...P, doorW: 26, doorH: 44 }, { color: ['#8EAA6E', '#5E7A4A', '#3A4E2E'] });
  },
});

// ── the Alcazaba (Málaga): crenellated walls of stone and brick, a horseshoe gate, a square tower ──
function alcPlan(a) { const P = plan(a, { extraTop: 30, wallH: 80, roofH: 0 }); P.wins = [{ x: P.x0 + 20, y: P.eave + 8, w: 10, h: 16, kind: 'arch' }]; return P; }
function crenels(ctx, x0, x1, y, M, { w = 9, gap = 6, h = 9 } = {}) {
  for (let x = x0; x < x1 - 2; x += w + gap) { ctx.fillStyle = formGrad(ctx, x, y - h, x + w, y, M); ctx.fillRect(x, y - h, w, h + 1); ctx.fillStyle = rgba(M[0], 0.8); ctx.fillRect(x, y - h, w, 1.4); }
}
function brickBands(ctx, x0, y0, x1, y1, seed) {
  const r = rng(seed); ctx.save(); ctx.beginPath(); ctx.rect(x0, y0, x1 - x0, y1 - y0); ctx.clip();
  for (let y = y1 - 12; y > y0; y -= 16) { ctx.fillStyle = 'rgba(176,96,62,0.45)'; ctx.fillRect(x0, y, x1 - x0, 3); for (let x = x0 + r() * 10; x < x1; x += 14 + r() * 10) { ctx.fillStyle = 'rgba(176,96,62,0.35)'; ctx.fillRect(x, y - 12, 2, 12); } }
  ctx.restore();
}
defineStyle('alcazaba', {
  pf: alcPlan, salt: 1097,
  size: (a) => [a.w * 64, a.h * 64 + 30],
  paint(ctx, P) {
    const M = ['#F2D4A0', '#D2A86E', '#8E6A44'];
    facade(ctx, P, M, { seed: 91, found: false, tex: (c, x0, y0, x1, y1) => brickBands(c, x0, y0, x1, y1, 91) });
    crenels(ctx, P.x0, P.x1 + 14, P.eave, M);
    // the square tower on the left rising above the wall
    const tx = P.x0 + 6, tw = 42, tt = 14;
    ctx.fillStyle = mix(M[2], INK, 0.1); ctx.fillRect(tx + tw, tt + 4, 7, P.eave - tt);
    ctx.fillStyle = formGrad(ctx, tx, tt, tx + tw, P.base, M); ctx.fillRect(tx, tt, tw, P.eave - tt + 8);
    brickBands(ctx, tx, tt, tx + tw, P.eave + 8, 93);
    crenels(ctx, tx, tx + tw + 4, tt, M, { w: 7, gap: 5, h: 8 });
    drawWindow(ctx, { x: tx + 15, y: tt + 16, w: 12, h: 20 }, { arch: true, frame: M[0], jamb: '#3A2C30' });
    for (const w of P.wins) drawWindow(ctx, w, { arch: true, frame: M[0], jamb: '#3A2C30' });
    // the horseshoe gate, its alfiz frame
    const cx = P.doorCx, gw = 34, gy = P.base - 60;
    ctx.fillStyle = mix(M[0], '#FFFFFF', 0.25); ctx.fillRect(cx - gw / 2 - 7, gy - 8, gw + 14, P.base - gy + 1);
    archOpening(ctx, cx - gw / 2, gy, gw, P.base - gy - 4, { surround: '#C98A5A', depth: '#3A2A26', horseshoe: true, band: 3, key: false });
    door(ctx, { ...P, doorW: 22, doorH: 32 }, { color: ['#C9824E', '#9A5A36', '#5E3030'], plain: true });
  },
});

// ═══ MOROCCO ══════════════════════════════════════════════════════
const MOR_WALL = [['#FFFEF8', '#F2EEE6', '#B4AEA4'], ['#FFFEF8', '#EEE8DC', '#ADA597'], ['#F6C9A4', '#DE9E78', '#9A6248']];
const ZELLIGE = ['#197E82', '#2E6FB0', '#E8B23E', '#FFFDF6'];
/** A band of zellige: small star-and-cross tiles in teal, blue and saffron. */
function zellige(ctx, x0, y0, x1, y1) {
  for (let y = y0; y < y1; y += 6) for (let x = x0; x < x1; x += 6) {
    const k = ((x / 6) + (y / 6)) % 3 | 0;
    ctx.fillStyle = '#F4EFE4'; ctx.fillRect(x, y, 5.6, 5.6);
    ctx.fillStyle = ZELLIGE[k]; ctx.beginPath(); ctx.moveTo(x + 2.8, y + 0.4); ctx.lineTo(x + 5.2, y + 2.8); ctx.lineTo(x + 2.8, y + 5.2); ctx.lineTo(x + 0.4, y + 2.8); ctx.closePath(); ctx.fill();
  }
}
/** A stepped (merlon) parapet of rounded-top teeth. */
function stepParapet(ctx, x0, x1, y, M, { w = 8, gap = 5, h = 8 } = {}) {
  for (let x = x0; x < x1 - 2; x += w + gap) {
    ctx.fillStyle = formGrad(ctx, x, y - h, x + w, y, M); ctx.beginPath(); ctx.moveTo(x, y + 1); ctx.lineTo(x, y - h + 3); ctx.lineTo(x + 2, y - h); ctx.lineTo(x + w - 2, y - h); ctx.lineTo(x + w, y - h + 3); ctx.lineTo(x + w, y + 1); ctx.closePath(); ctx.fill();
  }
}
function morPlan(a) {
  const n = nameOf(a), v = a.variant || 0;
  const P = plan(a, { wallH: 82, roofH: 0 });
  P.kind = /tea/i.test(n) ? 'tea' : /kasbah/i.test(n) ? 'kasbah' : v === 2 ? 'pink' : 'white';
  P.wins = P.kind === 'tea' ? [{ x: P.x0 + 10, y: P.eave + 30, w: 36, h: 26, kind: 'shop' }] : [{ x: P.x0 + 16, y: P.eave + 14, w: 18, h: 24 }];
  return P;
}
defineStyle('moroccan', {
  pf: morPlan, salt: 1103,
  paint(ctx, P, a) {
    const s = seedOf(a), k = P.kind, M = MOR_WALL[k === 'pink' ? 2 : k === 'kasbah' ? 1 : 0];
    facade(ctx, P, M, { seed: s, found: false, tex: (c, x0, y0, x1, y1, m) => { const r = rng(s); for (let i = 0; i < 6; i++) { c.fillStyle = rgba(m[2], 0.08); c.beginPath(); c.ellipse(x0 + r() * (x1 - x0), y0 + r() * (y1 - y0), 10 + r() * 10, 4 + r() * 4, 0, 0, Math.PI * 2); c.fill(); } } });
    // the blue wash at the foot (Tangier) or a terracotta plinth (Rabat)
    ctx.fillStyle = k === 'pink' ? '#B9704E' : '#4F86C6'; ctx.fillRect(P.x0, P.base - 12, P.x1 - P.x0 + 14, 12);
    ctx.fillStyle = 'rgba(255,255,255,0.2)'; ctx.fillRect(P.x0, P.base - 12, P.x1 - P.x0 + 14, 1.5);
    stepParapet(ctx, P.x0 - 2, P.x1 + 16, P.eave, M, k === 'kasbah' ? { w: 9, gap: 6, h: 11 } : {});
    flatTop(ctx, P.x0, P.x1, P.eave, { depth: 10, M: [M[1], mix(M[1], M[2], 0.4), M[2]], coping: M });
    if (k === 'tea') { // an open stall: a cloth awning, a brass tray and pots on the counter
      const sh = P.wins[0];
      ctx.fillStyle = '#3A2A26'; ctx.fillRect(sh.x - 3, sh.y - 3, sh.w + 6, sh.h + 3);
      ctx.fillStyle = 'rgba(110,70,40,0.6)'; ctx.fillRect(sh.x, sh.y, sh.w, sh.h);
      ctx.fillStyle = formGrad(ctx, sh.x - 4, sh.y + sh.h - 6, sh.x + sh.w + 4, sh.y + sh.h, MAT.timber); ctx.fillRect(sh.x - 4, sh.y + sh.h - 6, sh.w + 8, 6);
      for (let i = 0; i < 3; i++) { const tx = sh.x + 7 + i * 11, ty = sh.y + sh.h - 6; ctx.fillStyle = cylGrad(ctx, tx - 3.5, tx + 3.5, MAT.brass); ctx.beginPath(); ctx.ellipse(tx, ty - 4, 3.6, 4, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillRect(tx - 0.6, ty - 11, 1.2, 4); ctx.strokeStyle = MAT.brass[2]; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(tx + 3, ty - 5); ctx.lineTo(tx + 6, ty - 8); ctx.stroke(); }
      for (let i = 0; i < 4; i++) { ctx.fillStyle = '#4FA956'; ctx.beginPath(); ctx.arc(sh.x + 5 + i * 3, sh.y + sh.h - 9, 2, 0, Math.PI * 2); ctx.fill(); } // mint
      awning(ctx, sh.x - 8, sh.y - 16, sh.w + 16, 11, ['#197E82', '#F6F0E2'], { stripes: 6 });
    } else for (const w of P.wins) { // a turned wooden mashrabiya screen over the window
      ctx.fillStyle = M[0]; rr(ctx, w.x - 4, w.y - 4, w.w + 8, w.h + 10, 3); ctx.fill();
      ctx.fillStyle = formGrad(ctx, w.x, w.y, w.x + w.w, w.y + w.h, ['#B88A5A', '#8A5E36', '#5A3A22']); ctx.fillRect(w.x, w.y, w.w, w.h);
      ctx.fillStyle = '#3A2418'; for (let y = w.y + 2; y < w.y + w.h - 1; y += 4) for (let x = w.x + 2 + ((y / 4) % 2) * 2; x < w.x + w.w - 1; x += 4) ctx.fillRect(x, y, 2, 2);
      ctx.fillStyle = rgba(OCC, 0.3); ctx.fillRect(w.x, w.y + w.h, w.w, 3);
    }
    // keyhole door in a zellige frame
    const d = { ...P, doorW: 30, doorH: 46 };
    const dx = P.doorCx - 22, dy = P.sill - 58;
    ctx.save(); ctx.beginPath(); ctx.rect(dx, dy, 44, 58); ctx.clip(); zellige(ctx, dx, dy, dx + 44, dy + 58); ctx.restore();
    archOpening(ctx, P.doorCx - 15, P.sill - 50, 30, 50, { surround: M[0], depth: '#2E4A7A', horseshoe: true, band: 3, key: false,
      fill: (c) => { c.fillStyle = formGrad(c, 0, P.sill - 56, 0, P.sill, ['#5E9AD6', '#2E6FB0', '#1C4478']); c.fillRect(P.doorCx - 15, P.sill - 60, 30, 60); c.fillStyle = '#E8B23E'; for (let y = P.sill - 34; y < P.sill - 4; y += 8) for (const x of [P.doorCx - 9, P.doorCx + 7]) { c.beginPath(); c.arc(x, y, 1.2, 0, Math.PI * 2); c.fill(); } } });
    // the blue threshold step
    ctx.fillStyle = formGrad(ctx, 0, P.sill, 0, P.H, ['#7FB4E6', '#2E6FB0', '#1C4478']); rr(ctx, P.doorCx - 20, P.sill, 40, P.H - P.sill - 2, 1); ctx.fill();
    if (P.usable && k === 'tea') { ctx.fillStyle = '#309188'; rr(ctx, P.doorCx - 14, P.sill + 1, 28, 3, 0.8); ctx.fill(); }
    if (k !== 'tea') { // the cat on the wall
      const cx = P.x1 - 10, cy = P.eave - 8;
      ctx.fillStyle = '#3A2E2A'; ctx.beginPath(); ctx.ellipse(cx, cy, 6, 3.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.arc(cx - 5, cy - 3, 2.6, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(cx - 7, cy - 5); ctx.lineTo(cx - 6.5, cy - 8); ctx.lineTo(cx - 5, cy - 5.5); ctx.moveTo(cx - 4.5, cy - 5); ctx.lineTo(cx - 3.5, cy - 8); ctx.lineTo(cx - 3, cy - 5); ctx.fill();
      ctx.strokeStyle = '#3A2E2A'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(cx + 5, cy + 1); ctx.quadraticCurveTo(cx + 9, cy + 8, cx + 7, cy + 12); ctx.stroke();
    }
  },
});

// ── medina walls and gates: ochre pisé with merlons; the Udayas gate is carved stone ──
function medPlanGate(a) { const P = plan(a, { extraTop: 26, wallH: 98, roofH: 0 }); P.udayas = (a.variant || 0) === 1 || /udaya/i.test(nameOf(a)); P.wins = []; return P; }
defineStyle('medina', {
  size: (a) => [a.w * 64, a.h * 64 + 26], pf: medPlanGate, salt: 1109,
  paint(ctx, P, a) {
    const OC = ['#EEB27E', '#D29363', '#8E5A3C'], PALE = ['#FAD8A8', '#E4B47E', '#A87A50'];
    facade(ctx, P, OC, { seed: 7, found: false, tex: (c, x0, y0, x1, y1, m) => { for (let y = y1 - 10; y > y0; y -= 11) { c.fillStyle = rgba(m[2], 0.18); c.fillRect(x0, y, x1 - x0, 1.6); } const r = rng(77); for (let i = 0; i < 14; i++) { c.fillStyle = rgba(m[2], 0.35); c.beginPath(); c.arc(x0 + r() * (x1 - x0), y0 + r() * (y1 - y0), 1.4, 0, Math.PI * 2); c.fill(); } } });
    stepParapet(ctx, P.x0 - 2, P.x1 + 16, P.eave, PALE, { w: 10, gap: 7, h: 12 });
    const cx = P.doorCx, gw = 40, gy = P.base - 74;
    if (P.udayas) { // the carved gate: a rectangular field of interlacing in pale stone around a horseshoe arch
      ctx.fillStyle = formGrad(ctx, cx - 44, gy - 26, cx + 44, P.base, PALE); ctx.fillRect(cx - 44, gy - 28, 88, P.base - gy + 28);
      ctx.fillStyle = rgba(PALE[2], 0.55);
      for (let x = cx - 40; x < cx + 40; x += 8) for (let y = gy - 24; y < gy - 2; y += 8) { ctx.beginPath(); ctx.moveTo(x + 4, y); ctx.lineTo(x + 8, y + 4); ctx.lineTo(x + 4, y + 8); ctx.lineTo(x, y + 4); ctx.closePath(); ctx.fill(); }
      ctx.strokeStyle = rgba(PALE[2], 0.8); ctx.lineWidth = 1.6; ctx.strokeRect(cx - 40, gy - 24, 80, P.base - gy + 18);
      // the lobed outer arch band
      ctx.fillStyle = mix(PALE[0], '#FFFFFF', 0.2); for (let k = -4; k <= 4; k++) { const ang = Math.PI * (1 + (k + 4) / 8), x = cx + Math.cos(ang) * 30, y = gy + 22 + Math.sin(ang) * 30; ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.fill(); }
    } else { // a plain town gate with a band of green tile under the arch
      ctx.fillStyle = mix(OC[0], '#FFFFFF', 0.2); ctx.fillRect(cx - gw / 2 - 10, gy - 12, gw + 20, P.base - gy + 6);
      zellige(ctx, cx - gw / 2 - 8, gy - 10, cx + gw / 2 + 8, gy - 4);
    }
    archOpening(ctx, cx - gw / 2, gy + 4, gw, P.base - gy - 8, { surround: P.udayas ? '#F6E4C4' : OC[0], depth: '#3A2A26', horseshoe: true, band: 4, key: false,
      fill: (c) => { c.fillStyle = 'rgba(255,214,160,0.35)'; c.fillRect(cx - gw / 2, P.base - 30, gw, 30); } });
    // two flanking towers
    for (const tx of [P.x0 - 1, P.x1 - 18]) {
      ctx.fillStyle = formGrad(ctx, tx, 10, tx + 34, P.base, OC); ctx.fillRect(tx, 14, 34, P.base - 14 - 4);
      ctx.fillStyle = rgba(OC[2], 0.5); ctx.fillRect(tx + 28, 14, 6, P.base - 18);
      stepParapet(ctx, tx - 2, tx + 36, 14, PALE, { w: 7, gap: 5, h: 9 });
      ctx.fillStyle = '#3A2A26'; ctx.fillRect(tx + 14, 32, 5, 12);
    }
  },
});

// ── the Hassan Tower: square, a broad flat unfinished crown, blind arches and a recessed diamond field ──
const HT_TOP = 96;
function htPlan(a) { const P = plan(a, { extraTop: HT_TOP, wallH: a.h * 64 + HT_TOP - 12, roofH: 0 }); P.top = 10; P.wins = []; return P; }
defineStyle('hassan', {
  size: sized(HT_TOP), pf: htPlan, salt: 1117,
  paint(ctx, P) {
    const RS = ['#F6C29A', '#DA9670', '#94583E'], x0 = P.x0 + 4, x1 = P.x1 - 2, top = P.top, base = P.base;
    // shaft and return
    ctx.fillStyle = formGrad(ctx, x1, top, x1 + 16, base, [RS[1], RS[2], mix(RS[2], INK, 0.25)]); ctx.fillRect(x1, top + 4, 16, base - top - 4);
    ctx.fillStyle = formGrad(ctx, x0, top, x1, base, RS); ctx.fillRect(x0, top, x1 - x0, base - top);
    ashlar(ctx, x0, top, x1 + 16, base, RS, 5, { course: 9, len: 22 });
    const w = x1 - x0, cx = (x0 + x1) / 2;
    const rec = (x, y, ww, hh) => { ctx.fillStyle = rgba(RS[2], 0.45); ctx.fillRect(x, y, ww, hh); ctx.fillStyle = rgba(OCC, 0.35); ctx.fillRect(x, y, ww, 3); ctx.fillRect(x, y, 3, hh); ctx.fillStyle = rgba(RS[0], 0.6); ctx.fillRect(x + ww - 1.5, y, 1.5, hh); };
    // upper zone: the recessed diamond (sebka) field under a band of small blind arches
    const fy = top + 30, fh = 120;
    rec(x0 + 12, fy, w - 24, fh);
    ctx.save(); ctx.beginPath(); ctx.rect(x0 + 14, fy + 3, w - 28, fh - 4); ctx.clip();
    ctx.strokeStyle = rgba(RS[0], 0.9); ctx.lineWidth = 2.4;
    for (let k = -10; k < 14; k++) { const x = x0 + 14 + k * 14; ctx.beginPath(); ctx.moveTo(x, fy + fh); ctx.quadraticCurveTo(x + 7, fy + fh * 0.5, x + 7 + 30, fy); ctx.moveTo(x + 14, fy + fh); ctx.quadraticCurveTo(x + 7, fy + fh * 0.5, x + 7 - 30, fy); ctx.stroke(); }
    ctx.restore();
    // a frieze of shallow blind arches above it and a band below
    for (let x = x0 + 12; x < x1 - 12; x += 14) archOpening(ctx, x + 2, top + 12, 10, 12, { surround: RS[0], depth: rgba(RS[2], 0.7), band: 1.5, key: false, horseshoe: true });
    ctx.fillStyle = RS[0]; ctx.fillRect(x0, fy + fh + 6, w + 16, 3);
    // middle zone: a tall blind horseshoe arch with a small window
    const my = fy + fh + 18;
    archOpening(ctx, cx - 18, my + 10, 36, 62, { surround: RS[0], depth: rgba(RS[2], 0.75), horseshoe: true, band: 3, key: false });
    archOpening(ctx, cx - 5, my + 30, 10, 20, { surround: RS[0], depth: '#3A2A26', horseshoe: true, band: 1.5, key: false });
    // lower zone: paired arched openings
    for (const dx of [-18, 8]) archOpening(ctx, cx + dx, base - 70, 10, 22, { surround: RS[0], depth: '#3A2A26', horseshoe: true, band: 2, key: false });
    ctx.fillStyle = RS[0]; ctx.fillRect(x0, my, w + 16, 3);
    // the flat, unfinished crown: a plain parapet, broken at one corner
    ctx.fillStyle = formGrad(ctx, x0, top - 8, x1, top + 2, [mix(RS[0], '#CBE9FF', 0.15), RS[1], RS[2]]);
    ctx.beginPath(); ctx.moveTo(x0, top + 2); ctx.lineTo(x0 + 4, top - 10); ctx.lineTo(x1 + 12, top - 10); ctx.lineTo(x1 + 16, top + 2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = RS[0]; ctx.fillRect(x0 - 2, top - 1, w + 4, 4);
    ctx.fillStyle = 'rgba(0,0,0,0)'; ctx.clearRect(x1 - 6, top - 3, 8, 4);
    ctx.fillStyle = '#3A2A26'; ctx.fillRect(cx - 7, base - 30, 14, 26);
    ctx.fillStyle = rgba(OCC, 0.3); ctx.fillRect(cx - 7, base - 30, 14, 4);
  },
});

// ── the Caves of Hercules: a sea-cut sandstone headland with the Africa-shaped mouth ──
function cavePlan(a) { const P = plan(a, { wallH: a.h * 64 - 8, roofH: 0 }); P.wins = []; return P; }
defineStyle('cave', {
  pf: cavePlan,
  paint(ctx, P) {
    const R = ['#E4C49E', '#BA9477', '#6E5446'], W = P.W, H = P.H;
    ctx.fillStyle = formGrad(ctx, 0, 0, W, H, R); ctx.beginPath(); ctx.moveTo(2, H - 4); ctx.lineTo(0, 24); ctx.quadraticCurveTo(10, 4, 40, 6); ctx.quadraticCurveTo(80, 0, 110, 10); ctx.quadraticCurveTo(W, 18, W - 2, H - 4); ctx.closePath(); ctx.fill();
    const r = rng(5); for (let y = 20; y < H - 8; y += 8 + r() * 5) { ctx.fillStyle = rgba(R[2], 0.25); ctx.fillRect(0, y, W, 1.6); ctx.fillStyle = rgba(R[0], 0.35); ctx.fillRect(0, y + 1.6, W, 1); }
    for (let i = 0; i < 20; i++) { ctx.fillStyle = rgba(R[2], 0.3); ctx.beginPath(); ctx.arc(r() * W, 14 + r() * (H - 30), 1 + r() * 2, 0, Math.PI * 2); ctx.fill(); }
    // the Africa-shaped opening onto the sea, the sea and sky through it
    const cx = W / 2 - 4, cy = H * 0.45;
    const af = (c) => { c.beginPath(); c.moveTo(cx - 26, cy - 22); c.quadraticCurveTo(cx - 6, cy - 30, cx + 18, cy - 24); c.lineTo(cx + 26, cy - 12); c.quadraticCurveTo(cx + 30, cy - 4, cx + 18, cy + 2); c.quadraticCurveTo(cx + 14, cy + 16, cx + 4, cy + 30); c.quadraticCurveTo(cx - 2, cy + 34, cx - 4, cy + 26); c.quadraticCurveTo(cx - 6, cy + 10, cx - 14, cy + 2); c.quadraticCurveTo(cx - 30, cy - 2, cx - 30, cy - 12); c.closePath(); };
    ctx.save(); af(ctx); ctx.clip();
    const g = ctx.createLinearGradient(0, cy - 30, 0, cy + 34); g.addColorStop(0, '#CDE8F6'); g.addColorStop(0.35, '#9FD0E8'); g.addColorStop(0.4, '#49D6C5'); g.addColorStop(1, '#20558E');
    ctx.fillStyle = g; ctx.fillRect(cx - 32, cy - 32, 64, 68);
    ctx.fillStyle = 'rgba(255,253,242,0.7)'; for (let k = 0; k < 4; k++) ctx.fillRect(cx - 20 + k * 9, cy - 2 + k * 4, 7, 1.2);
    ctx.restore();
    ctx.strokeStyle = R[2]; ctx.lineWidth = 2.5; af(ctx); ctx.stroke();
    // the way in at the foot: a dark rock arch
    archOpening(ctx, P.doorCx - 14, P.H - 40, 28, 34, { surround: R[1], depth: '#2A2224', band: 3, key: false, fill: (c) => { c.fillStyle = 'rgba(73,214,197,0.25)'; c.fillRect(P.doorCx - 14, P.H - 20, 28, 14); } });
    if (P.usable) { ctx.fillStyle = '#309188'; rr(ctx, P.doorCx - 12, P.H - 7, 24, 3, 0.8); ctx.fill(); }
  },
});

// ═══ ALPS AND ITALY ═══════════════════════════════════════════════

// ── Swiss chalets: white stucco ground floor, dark larch above, a wide low
// front gable, carved balcony and red geraniums; Jungfraujoch carries snow ──
function chaletPlan(a) {
  const P = plan(a, { wallH: 76, roofH: 44 });
  P.snow = /jungfrau|alpine/i.test(nameOf(a)) || (a.b && a.b.y > 60 && a.b.x > 300 && a.b.x < 330);
  P.station = /station|steamer/i.test(nameOf(a));
  P.wins = [{ x: P.x0 + 12, y: P.eave + 40, w: 22, h: 22 }];
  if (a.w >= 3) P.wins.push({ x: P.x1 - 36, y: P.eave + 40, w: 22, h: 22 });
  P.wins.push({ x: P.x0 + 14, y: P.eave + 6, w: 18, h: 18 }, { x: P.x1 - 30, y: P.eave + 6, w: 18, h: 18 });
  return P;
}
defineStyle('chalet', {
  pf: chaletPlan, salt: 1123,
  paint(ctx, P, a) {
    const s = seedOf(a), LARCH = ['#C98A56', '#8A5430', '#4E2E1E'], ST = ['#FFFDF6', '#ECE6DA', '#ABA393'];
    facade(ctx, P, ST, { seed: s });
    // the timber upper storey: horizontal log courses with notched corner ends
    const uy = P.eave, ub = P.eave + 32;
    ctx.fillStyle = formGrad(ctx, P.x0, uy, P.x1, ub, LARCH); ctx.fillRect(P.x0 - 3, uy, P.x1 - P.x0 + 20, ub - uy);
    for (let y = uy + 5; y < ub; y += 5) { ctx.fillStyle = rgba(LARCH[2], 0.45); ctx.fillRect(P.x0 - 3, y, P.x1 - P.x0 + 20, 1.2); ctx.fillStyle = rgba(LARCH[0], 0.35); ctx.fillRect(P.x0 - 3, y + 1.2, P.x1 - P.x0 + 20, 0.8); }
    for (const ex of [P.x0 - 6, P.x1 + 14]) for (let y = uy + 1; y < ub; y += 5) { ctx.fillStyle = formGrad(ctx, ex, y, ex + 6, y + 4, LARCH); rr(ctx, ex, y, 6, 4, 1.5); ctx.fill(); }
    for (const w of P.wins) { drawWindow(ctx, w, { frame: w.y < ub ? '#F6EBD8' : '#FFFDF6', jamb: '#2E2A30' }); if (w.y > ub) shutters(ctx, w, ['#F06A5A', '#C8403A', '#7E2428']); }
    // the carved balcony across the timber storey, geraniums along it
    const by = ub + 2;
    ctx.fillStyle = rgba(OCC, 0.35); ctx.fillRect(P.x0 - 4, by + 2, P.x1 - P.x0 + 22, 5);
    ctx.fillStyle = formGrad(ctx, P.x0, by - 12, P.x1, by, LARCH); ctx.fillRect(P.x0 - 6, by - 12, P.x1 - P.x0 + 26, 13);
    ctx.fillStyle = rgba(LARCH[2], 0.8); for (let x = P.x0 - 2; x < P.x1 + 18; x += 6) { ctx.beginPath(); ctx.ellipse(x + 2, by - 6, 1.6, 3.6, 0, 0, Math.PI * 2); ctx.fill(); }
    const r = rng(s); for (let x = P.x0 - 4; x < P.x1 + 18; x += 4) { ctx.fillStyle = r() < 0.7 ? '#E23B3B' : '#3E8A50'; ctx.beginPath(); ctx.arc(x + r() * 2, by - 13 - r() * 3, 2.3, 0, Math.PI * 2); ctx.fill(); }
    door(ctx, P, { color: LARCH });
    if (P.station) { const cx = P.doorCx; ctx.fillStyle = '#D52B1E'; rr(ctx, cx - 9, P.eave - 2, 18, 12, 1.5); ctx.fill(); ctx.fillStyle = '#FFFFFF'; ctx.fillRect(cx - 1.5, P.eave + 0.5, 3, 7); ctx.fillRect(cx - 4, P.eave + 2.5, 8, 3); }
    // the wide, low gable roof with deep eaves; snow on it in the high valleys
    gableFront(ctx, P, ['#8E7058', '#5E4636', '#36281E'], LARCH, { L: -2, R: P.W + 2, apex: P.ridge + 8, eave: P.eave + 2, depth: 22, seams: 'shingle', seed: s, barge: ['#D9A270', '#5E3A24'], bargeW: 6,
      gableTex: (c, L, ap, R, ev) => { for (let x = L; x < R; x += 6) { c.fillStyle = rgba(LARCH[2], 0.4); c.fillRect(x, ap, 1.2, ev - ap); } } });
    if (P.snow) {
      const cx = P.W / 2, ap = P.ridge + 8, ev = P.eave + 2;
      ctx.fillStyle = '#F8FCFC';
      for (const side of [-1, 1]) { ctx.beginPath(); ctx.moveTo(cx, ap - 22); ctx.lineTo(cx, ap - 2); for (let t = 0; t <= 1.001; t += 0.125) ctx.lineTo(cx + side * (P.W / 2 + 2) * t, ap + (ev - ap) * t - 4 + (t * 8 % 2 < 1 ? 3 : 0)); ctx.lineTo(cx + side * (P.W / 2 + 2), ev - 24); ctx.closePath(); ctx.fill(); }
      ctx.fillStyle = '#BCD8EF'; ctx.beginPath(); ctx.moveTo(cx, ap - 2); ctx.lineTo(P.W + 2, ev - 4); ctx.lineTo(P.W + 2, ev - 10); ctx.lineTo(cx, ap - 8); ctx.closePath(); ctx.fill();
    }
  },
});

// ── Lucerne: the octagonal Water Tower with its hipped cap, the covered timber
// bridge crossing at its foot with flower boxes along the rail ──
const WT_TOP = 70;
function wtPlan(a) { const W = a.w * 64, H = a.h * 64 + WT_TOP; const P = { W, H, base: H - 4, cx: W / 2 - 2, usable: false }; P.wins = [{ x: P.cx - 5, y: 96, w: 10, h: 16, kind: 'arch' }]; return P; }
defineStyle('tower', {
  size: sized(WT_TOP), pf: wtPlan, salt: 1129,
  paint(ctx, P) {
    const ST = ['#E8DCC6', '#B8A68C', '#76665A'], RF = ['#D97C5E', '#A84A36', '#6A2A26'], cx = P.cx, top = 60, bot = P.base - 30;
    const hw = 34;
    // three facets of the octagon
    const fac = (a0, a1, M) => { ctx.fillStyle = M; ctx.fillRect(cx + hw * a0, top, hw * (a1 - a0), bot - top); };
    fac(-1, -0.42, formGrad(ctx, cx - hw, top, cx, bot, [ST[0], ST[0], ST[1]])); fac(-0.42, 0.42, formGrad(ctx, 0, top, 0, bot, [ST[1], ST[1], mix(ST[1], ST[2], 0.3)])); fac(0.42, 1, formGrad(ctx, cx, top, cx + hw, bot, [ST[1], ST[2], mix(ST[2], INK, 0.2)]));
    rubble(ctx, cx - hw, top, cx + hw, bot, ST, 3);
    ctx.fillStyle = rgba(ST[2], 0.5); ctx.fillRect(cx - hw * 0.42 - 0.8, top, 1.6, bot - top); ctx.fillRect(cx + hw * 0.42 - 0.8, top, 1.6, bot - top);
    for (const w of P.wins) drawWindow(ctx, w, { arch: true, frame: ST[0], jamb: '#2E2A30' });
    for (const y of [140, 180]) { ctx.fillStyle = '#2E2A30'; ctx.fillRect(cx - 2, y, 4, 9); }
    // the cap: a low eight-sided hip of brown tiles with a small lantern
    ctx.fillStyle = rgba(OCC, 0.35); ctx.fillRect(cx - hw, top, hw * 2 + 6, 7);
    ctx.fillStyle = formGrad(ctx, cx - hw - 6, top - 46, cx + hw + 6, top, [mix(RF[0], '#FFD39B', 0.2), RF[1], RF[2]]);
    ctx.beginPath(); ctx.moveTo(cx - hw - 7, top + 2); ctx.lineTo(cx - 10, top - 44); ctx.lineTo(cx + 10, top - 44); ctx.lineTo(cx + hw + 7, top + 2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = rgba(RF[2], 0.55); ctx.beginPath(); ctx.moveTo(cx + 4, top - 44); ctx.lineTo(cx + 10, top - 44); ctx.lineTo(cx + hw + 7, top + 2); ctx.lineTo(cx + hw * 0.42, top + 2); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = rgba(RF[2], 0.5); ctx.lineWidth = 1.2; for (let y = top - 38; y < top; y += 7) { const k = (y - (top - 44)) / 46; ctx.beginPath(); ctx.moveTo(cx - 10 - (hw - 3) * k, y); ctx.lineTo(cx + 10 + (hw - 3) * k, y); ctx.stroke(); }
    ctx.fillStyle = RF[1]; ctx.fillRect(cx - 4, top - 54, 8, 10); ctx.fillStyle = '#C9A13E'; ctx.fillRect(cx - 0.7, top - 64, 1.4, 10);
    // the covered bridge across the foot: timber trusses, a shingled roof, geraniums on the rail
    const yb = P.base - 6, roofY = yb - 40;
    ctx.fillStyle = rgba(OCC, 0.4); ctx.fillRect(0, roofY + 6, P.W, 6);
    ctx.fillStyle = formGrad(ctx, 0, roofY, 0, yb, MAT.timber); ctx.fillRect(0, roofY + 6, P.W, 30);
    ctx.fillStyle = 'rgba(40,28,22,0.55)'; for (let x = 4; x < P.W; x += 16) { ctx.fillRect(x, roofY + 8, 10, 18); }
    ctx.fillStyle = formGrad(ctx, 0, roofY - 10, 0, roofY + 6, RF); ctx.beginPath(); ctx.moveTo(-2, roofY + 7); ctx.lineTo(4, roofY - 8); ctx.lineTo(P.W - 4, roofY - 8); ctx.lineTo(P.W + 2, roofY + 7); ctx.closePath(); ctx.fill();
    ctx.fillStyle = formGrad(ctx, 0, yb - 8, 0, yb, MAT.timber); ctx.fillRect(0, yb - 9, P.W, 8);
    const r = rng(13); for (let x = 2; x < P.W; x += 3.5) { ctx.fillStyle = r() < 0.75 ? '#E23B3B' : '#3E8A50'; ctx.beginPath(); ctx.arc(x, yb - 11 - r() * 2, 2, 0, Math.PI * 2); ctx.fill(); }
  },
});

// ── Italy: Ligurian stacked houses (Cinque Terre), Como villas, the Galleria, lakeside villas ──
const IT_WALL = [['#FFE79A', '#F2C04C', '#A8842E'], ['#FFB08A', '#E0683C', '#9A4026'], ['#FFD0CC', '#F0A0A0', '#A8686A'], ['#FFD49A', '#E89C48', '#A0642A']];
function itPlan(a) {
  const n = nameOf(a), v = a.variant || 0;
  const kind = /galleria/i.test(n) ? 'galleria' : /villa/i.test(n) && a.w >= 3 ? 'villa' : /village/i.test(n) ? 'ligurian' : (a.b && a.b.x > 360 && a.b.y > 100) ? 'ligurian' : 'lake';
  const tall = kind === 'ligurian';
  const P = plan(a, { extraTop: tall ? 56 : kind === 'galleria' ? 30 : 0, wallH: tall ? 120 : kind === 'villa' ? 80 : 76, roofH: tall ? 22 : 28, inset: tall ? 14 : 24 });
  P.kind = kind;
  if (kind === 'galleria') { P.wins = [{ x: P.doorCx - 22, y: P.eave + 6, w: 44, h: 24, kind: 'plain' }]; return P; }
  const rows = tall ? [P.eave + 10, P.eave + 46, P.eave + 82] : [P.eave + 12, P.eave + 46];
  P.wins = rows.flatMap((y, i) => windowRow(P, y, { w: 16, h: 26, gap: kind === 'villa' ? 30 : 34, margin: 14, skipDoor: i === rows.length - 1 }));
  return P;
}
defineStyle('italian', {
  size: (a) => { const k = itPlan(a); return [a.w * 64, k.H]; }, pf: itPlan, salt: 1151,
  paint(ctx, P, a) {
    const s = seedOf(a), v = a.variant || 0;
    if (P.kind === 'galleria') { // Milan's Galleria: a triumphal arch front, a glass barrel vault behind
      const ST = ['#FFF2DC', '#E6CFAA', '#A68E6A'];
      ctx.fillStyle = formGrad(ctx, 0, P.eave - 40, 0, P.eave, MAT.glass, 0.34); ctx.beginPath(); ctx.ellipse(P.W / 2, P.eave + 2, P.W / 2 - 18, 40, 0, Math.PI, 0); ctx.fill();
      ctx.strokeStyle = '#3A4250'; ctx.lineWidth = 1.2; for (let k = 1; k < 10; k++) { const x = 18 + (P.W - 36) * k / 10; ctx.beginPath(); ctx.moveTo(x, P.eave + 2); ctx.lineTo(P.W / 2 + (x - P.W / 2) * 0.4, P.eave - 36); ctx.stroke(); }
      facade(ctx, P, ST, { seed: s, tex: (c, x0, y0, x1, y1, m, sd) => ashlar(c, x0, y0, x1, y1, m, sd, { course: 10, len: 24 }) });
      archOpening(ctx, P.doorCx - 26, P.eave + 34, 52, P.base - P.eave - 41, { surround: ST[0], depth: '#3A3440', band: 5, fill: (c) => { c.fillStyle = 'rgba(255,214,140,0.3)'; c.fillRect(P.doorCx - 26, P.base - 30, 52, 30); } });
      for (const w of P.wins) { drawWindow(ctx, { ...w, y: w.y }, { frame: ST[0], jamb: '#3A3440' }); }
      for (const sx of [P.x0 + 8, P.x1 - 20]) { ctx.fillStyle = cylGrad(ctx, sx, sx + 10, ST); ctx.fillRect(sx, P.eave + 4, 10, P.base - P.eave - 12); }
      cornice(ctx, P.x0, P.x1, P.eave - 4, ST, { h: 7 });
      flatTop(ctx, P.x0, P.x1, P.eave - 4, { depth: 6 });
      return;
    }
    const WM = P.kind === 'villa' ? [['#FFF2DC', '#EADBBE', '#AC9A7E'], ['#FFE2C8', '#F2BE94', '#A87C5A'], ['#FFEFD0', '#F0D49A', '#A88E5A']][v % 3] : IT_WALL[(v + s) % 4];
    facade(ctx, P, WM, { seed: s, tex: (c, x0, y0, x1, y1, m) => { const r = rng(s); for (let i = 0; i < 4; i++) { c.fillStyle = rgba(m[2], 0.07); c.beginPath(); c.ellipse(x0 + r() * (x1 - x0), y0 + r() * (y1 - y0), 18, 8, 0, 0, Math.PI * 2); c.fill(); } } });
    // painted window frames (trompe-l'oeil surrounds) and green shutters
    for (const w of P.wins) { ctx.fillStyle = mix(WM[0], '#FFFFFF', 0.55); ctx.fillRect(w.x - 4, w.y - 6, w.w + 8, w.h + 9); shutters(ctx, w, ['#8FC7A2', '#3F8A63', '#22533E']); drawWindow(ctx, w, { frame: '#FFF8EA', jamb: '#2E2A30' }); }
    if (P.kind === 'villa') { // a balustrade terrace and a pedimented centre
      const by = P.base - 9;
      ctx.fillStyle = '#FFF8EA'; ctx.fillRect(P.x0 - 4, by - 12, P.x1 - P.x0 + 22, 3);
      for (let x = P.x0; x < P.x1 + 14; x += 5) { ctx.fillStyle = cylGrad(ctx, x, x + 3.4, ['#FFFFFF', '#EDE6D8', '#B4AA98']); ctx.beginPath(); ctx.ellipse(x + 1.7, by - 5, 1.8, 4, 0, 0, Math.PI * 2); ctx.fill(); }
      const cx = P.doorCx; ctx.fillStyle = mix(WM[0], '#FFFFFF', 0.4); ctx.beginPath(); ctx.moveTo(cx - 34, P.eave + 1); ctx.lineTo(cx, P.eave - 18); ctx.lineTo(cx + 34, P.eave + 1); ctx.closePath(); ctx.fill();
    }
    door(ctx, P, { color: ['#8FC7A2', '#3F8A63', '#22533E'] });
    hipRoof(ctx, P, ROOF_MATS.terracotta, { seed: s, courses: 30 });
    barrelTiles(ctx, P, ROOF_MATS.terracotta, { pitch: 7 });
    if (P.kind === 'ligurian') { // laundry on a line between the windows
      const y = P.eave + 40, r = rng(s);
      ctx.strokeStyle = '#4A4650'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(P.x0 + 4, y); ctx.quadraticCurveTo(P.W / 2, y + 4, P.x1 + 10, y); ctx.stroke();
      for (let i = 0; i < 4; i++) { const x = P.x0 + 14 + i * 22 + r() * 4; ctx.fillStyle = pick(['#FFFDF6', '#2E6FB0', '#E2577A', '#F2C04C'], s + i); ctx.fillRect(x, y + 1.5, 8, 9); }
    }
  },
});

// ── the Duomo (Milan): white marble, a forest of nested pinnacles, the gilt Madonnina ──
const DM_TOP = 120;
function dmPlan(a) { const P = plan(a, { extraTop: DM_TOP, wallH: 120, roofH: 0 }); P.wins = [{ x: P.doorCx - 12, y: P.eave + 12, w: 24, h: 24, kind: 'round' }]; return P; }
function pinnacle(ctx, x, base, h, w, M) {
  ctx.fillStyle = cylGrad(ctx, x - w / 2, x + w / 2, M); ctx.fillRect(x - w / 2, base - h * 0.55, w, h * 0.55);
  ctx.beginPath(); ctx.moveTo(x - w / 2 - 1, base - h * 0.55); ctx.lineTo(x, base - h); ctx.lineTo(x + w / 2 + 1, base - h * 0.55); ctx.closePath(); ctx.fill();
  ctx.fillStyle = rgba(M[2], 0.5); for (let y = base - h * 0.5; y < base; y += 6) ctx.fillRect(x - w / 2, y, w, 1);
  ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(x, base - h - 1.5, 1.6, 0, Math.PI * 2); ctx.fill();
}
defineStyle('duomo', {
  size: sized(DM_TOP), pf: dmPlan, salt: 1163,
  paint(ctx, P) {
    const MB = ['#FFFFFF', '#EDE7DE', '#B3A99C'], cx = P.doorCx;
    // the central spire behind, with the gilt Madonnina
    pinnacle(ctx, cx, P.eave - 30, 140, 14, MB);
    ctx.fillStyle = '#E8B23E'; ctx.beginPath(); ctx.ellipse(cx, P.eave - 178, 2.6, 6, 0, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.arc(cx, P.eave - 186, 2, 0, Math.PI * 2); ctx.fill();
    // the stepped gable front of the nave and aisles
    const frontPath = (c) => { c.beginPath(); c.moveTo(P.x0, P.base); c.lineTo(P.x0, P.eave + 10); c.lineTo(cx - 54, P.eave - 6); c.lineTo(cx - 54, P.eave - 20); c.lineTo(cx, P.eave - 48); c.lineTo(cx + 54, P.eave - 20); c.lineTo(cx + 54, P.eave - 6); c.lineTo(P.x1, P.eave + 10); c.lineTo(P.x1, P.base); c.closePath(); };
    ctx.fillStyle = formGrad(ctx, P.x1, P.eave, P.x1 + 14, P.base, [MB[1], MB[2], mix(MB[2], INK, 0.2)]); ctx.fillRect(P.x1, P.eave + 12, 14, P.base - P.eave - 12);
    frontPath(ctx); ctx.fillStyle = formGrad(ctx, P.x0, P.eave - 40, P.x1, P.base, MB); ctx.fill();
    ctx.save(); frontPath(ctx); ctx.clip(); ctx.strokeStyle = rgba('#D8A8A0', 0.22); ctx.lineWidth = 1; const r = rng(9); for (let i = 0; i < 6; i++) { const y = P.eave + r() * 100; ctx.beginPath(); ctx.moveTo(P.x0, y); ctx.bezierCurveTo(P.x0 + 60, y - 10, P.x0 + 140, y + 12, P.x1, y - 4); ctx.stroke(); } ctx.restore();
    // buttress piers, each crowned by a pinnacle, nested taller towards the centre
    const piers = [P.x0 + 4, cx - 54, cx - 22, cx + 22, cx + 54, P.x1 - 4];
    piers.forEach((x, i) => { const tall = i === 2 || i === 3 ? 74 : i === 1 || i === 4 ? 64 : 50; ctx.fillStyle = cylGrad(ctx, x - 5, x + 5, MB); ctx.fillRect(x - 5, P.eave - 10, 10, P.base - P.eave + 3); pinnacle(ctx, x, P.eave - 10 - (i === 0 || i === 5 ? -14 : i === 1 || i === 4 ? 0 : 22), tall, 8, MB); });
    for (let x = P.x0 + 14; x < P.x1 - 8; x += 12) if (!piers.some((p) => Math.abs(p - x) < 8)) pinnacle(ctx, x, P.eave + 10 - Math.max(0, 40 - Math.abs(x - cx) * 0.4), 26, 4, MB);
    drawWindow(ctx, P.wins[0], { frame: MB[0], jamb: '#4A4456' });
    for (const k of [-1, 1]) archOpening(ctx, cx + k * 38 - 9, P.base - 54, 18, 47, { surround: MB[0], depth: '#4A4456', pointed: true, band: 3 });
    for (const k of [-1, 1]) drawWindow(ctx, { x: cx + k * 38 - 7, y: P.eave + 16, w: 14, h: 30 }, { arch: true, frame: MB[0], jamb: '#4A4456' });
    door(ctx, { ...P, doorW: 28, doorH: 48 }, { color: ['#C9A06A', '#8A6A3E', '#5A4226'] });
  },
});

// ── Sacré-Cœur: a dominant white dome with smaller shoulders over a porch of arches ──
const SC_TOP = 150;
function scPlan(a) { const P = plan(a, { extraTop: SC_TOP, wallH: 104, roofH: 0 }); P.wins = windowRow(P, P.eave + 20, { w: 16, h: 30, gap: 40, margin: 40 }).map((w) => ({ ...w, kind: 'arch' })); return P; }
defineStyle('sacrecoeur', {
  size: sized(SC_TOP), pf: scPlan, salt: 1171,
  paint(ctx, P) {
    const TR = ['#FFFFFF', '#F0EBE2', '#BDB4A6'], cx = P.doorCx;
    // the campanile at the back right, then the great dome on its tall drum
    ctx.fillStyle = cylGrad(ctx, P.x1 - 40, P.x1 - 14, TR); ctx.fillRect(P.x1 - 40, P.eave - 120, 26, 120);
    dome(ctx, P.x1 - 27, P.eave - 118, 16, 22, TR, { drum: 0, drumM: TR, ribs: 4, finial: '#BDB4A6' });
    const d1 = dome(ctx, cx, P.eave - 30, 62, 92, TR, { drum: 52, drumM: TR, ribs: 8, finial: '#BDB4A6' });
    for (const sx of [-1, 1]) dome(ctx, cx + sx * 104, P.eave - 6, 26, 36, TR, { drum: 22, drumM: TR, ribs: 5, finial: '#BDB4A6' });
    // the front: a white block, a porch of three arches, two bronze riders on the terrace
    facade(ctx, P, TR, { seed: 5, tex: (c, x0, y0, x1, y1, m, sd) => ashlar(c, x0, y0, x1, y1, m, sd, { course: 12, len: 30 }) });
    for (const w of P.wins) drawWindow(ctx, w, { arch: true, frame: TR[0], jamb: '#4A4456' });
    const py = P.base - 64;
    ctx.fillStyle = formGrad(ctx, cx - 70, py - 16, cx + 70, P.base, TR); ctx.fillRect(cx - 70, py - 14, 140, P.base - py + 7);
    for (const k of [-1, 1]) archOpening(ctx, cx + k * 42 - 14, py + 8, 28, P.base - py - 15, { surround: TR[0], depth: '#3A3440', band: 3 });
    ctx.fillStyle = TR[0]; ctx.beginPath(); ctx.moveTo(cx - 74, py - 14); ctx.lineTo(cx, py - 36); ctx.lineTo(cx + 74, py - 14); ctx.closePath(); ctx.fill();
    ctx.fillStyle = rgba(OCC, 0.25); ctx.fillRect(cx - 70, py - 14, 140, 3);
    for (const sx of [-1, 1]) { const x = cx + sx * 64; ctx.fillStyle = '#4E7A66'; ctx.beginPath(); ctx.ellipse(x, py - 22, 7, 4, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillRect(x - 5, py - 20, 2, 6); ctx.fillRect(x + 3, py - 20, 2, 6); ctx.beginPath(); ctx.ellipse(x - sx * 1, py - 30, 2, 5, 0, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.arc(x + sx * 7, py - 26, 2.4, 0, Math.PI * 2); ctx.fill(); }
    door(ctx, { ...P, doorW: 30, doorH: 46 }, { color: ['#8A9AA8', '#56687A', '#34404E'] });
  },
});
