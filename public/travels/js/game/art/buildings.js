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

import { registerBuildingStyle, tileHash } from './core.js';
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

export function door(ctx, P, { color = ['#C9824E', '#9A5A36', '#5E3030'], glass = false, decorative = null } = {}) {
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
  // surround and lintel
  ctx.fillStyle = '#F6EBD8'; rr(ctx, dx - 6, dy - 9, dw + 12, dh + 9, 1.5); ctx.fill();
  ctx.fillStyle = formGrad(ctx, dx - 8, dy - 12, dx + dw + 8, dy - 5, ['#FFF8EA', '#E9DCC4', '#B8A88E']);
  rr(ctx, dx - 9, dy - 13, dw + 18, 6, 1.5); ctx.fill();
  ctx.fillStyle = rgba(OCC, 0.3); ctx.fillRect(dx - 7, dy - 7, dw + 14, 2);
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
  else { // a planter keeps a shut door company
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
registerBuildingStyle('na', {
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
registerBuildingStyle('stone', {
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

export { edgeOf, rimFill, cylGrad };
